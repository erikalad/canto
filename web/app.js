import { detectarTono, volumenDb, hzAMidi, diferenciaOctava, nombreNotaLargo, SeguidorDeVoz, PisoDeRuido } from './afinacion.js';
import { Entrenador, Puntaje, limpiarNotas, rangoMelodia, evaluarRango } from './guia.js';
import { EJERCICIOS, CANCIONES, CATEGORIAS, armarEjercicio, sintetizar, sintetizarVoz, segundaVoz } from './ejercicios.js';
import { Metronomo } from './metronomo.js';

const $ = (s) => document.querySelector(s);
const SIN_CONEXION = 'Se cortó la conexión con el programa de Canto en esta compu. Si no vuelve solo en unos segundos, cerrá esta ventana y abrí Canto de nuevo con el ícono.';
const api = async (ruta, opciones = {}) => {
  let r;
  try { r = await fetch(ruta, opciones); } catch { marcarConexion(false); throw new Error(SIN_CONEXION); }
  marcarConexion(true);
  if (!r.ok) {
    let msj = 'Algo falló';
    try { msj = (await r.json()).detail || msj; } catch {}
    throw new Error(msj);
  }
  return r;
};
const json = (ruta, cuerpo) => api(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).then((r) => r.json());
const mmss = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const limitar = (x, a, b) => Math.max(a, Math.min(b, x));

// Avisamos al programa que la página sigue abierta (si se cierra, se apaga solo) y vigilamos la conexión.
let conectado = true, desdeCorte = 0;
function marcarConexion(ok) {
  if (ok === conectado) return;
  conectado = ok;
  const b = document.querySelector('#conexion');
  if (!b) return;
  if (!ok) { desdeCorte = performance.now(); b.querySelector('b').textContent = 'Reconectando con Canto…'; b.querySelector('span').textContent = 'El programa de Canto no responde en esta compu. Estoy probando de nuevo.'; }
  b.hidden = ok;
  if (ok) { cargarLista?.(); revisarSalud(); }
}
async function latir() {
  try { const r = await fetch('/api/latido', { cache: 'no-store' }); marcarConexion(r.ok); } catch { marcarConexion(false); }
  if (!conectado && performance.now() - desdeCorte > 12000) {
    const b = document.querySelector('#conexion');
    b.querySelector('b').textContent = 'Canto se cerró en esta compu';
    b.querySelector('span').textContent = 'Cerrá esta ventana y abrí Canto de nuevo con el ícono. Si vuelve a pasar, mandame el archivo canto.log que está en la carpeta canto.';
  }
  setTimeout(latir, conectado ? 15000 : 2000);
}
latir();
document.addEventListener('visibilitychange', () => { if (!document.hidden) fetch('/api/latido').then((r) => marcarConexion(r.ok)).catch(() => marcarConexion(false)); });

// Al abrir, el programa revisa si en esta compu está todo instalado; si falta algo, lo decimos claro.
async function revisarSalud(vuelta = 0) {
  let s;
  try { s = await (await fetch('/api/salud', { cache: 'no-store' })).json(); } catch { return; }
  if (s.estado !== 'listo') { if (vuelta < 120) setTimeout(() => revisarSalud(vuelta + 1), 3000); return; }
  const caja = document.querySelector('#salud');
  if (!caja) return;
  caja.hidden = !s.problemas.length;
  if (!s.problemas.length) return;
  const lista = caja.querySelector('ul'); lista.innerHTML = '';
  for (const p of s.problemas) { const li = document.createElement('li'); li.textContent = `${p.nombre}: ${p.detalle}`; lista.append(li); }
}
revisarSalud();

// ================================================================ biblioteca
let canciones = [];
let temporizadorLista = null;
const ETAPAS = {
  'en espera': 'En la fila…', 'bajando el audio': 'Bajando el audio', 'preparando': 'Preparando',
  'separando la voz': 'Separando la voz de la música', 'analizando tu guía': 'Estudiando la melodía',
  'buscando la letra': 'Buscando la letra', 'guardando': 'Guardando',
};

async function cargarLista() {
  try { canciones = await (await api('/api/canciones')).json(); } catch { return programarLista(5000); }
  dibujarLista();
  programarLista(canciones.some((c) => !['lista', 'error'].includes(c.estado)) ? 1500 : 10000);
}
function programarLista(ms) { clearTimeout(temporizadorLista); temporizadorLista = setTimeout(cargarLista, ms); }

function el(tag, clase, texto) { const e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; }
function boton(texto, fn, clase = 'boton chico') { const b = el('button', clase, texto); b.onclick = fn; return b; }

const PASOS = [
  { nombre: 'Bajando la canción', estados: ['en espera', 'bajando el audio'] },
  { nombre: 'Separando la voz de la música', estados: ['preparando', 'separando la voz'] },
  { nombre: 'Estudiando la melodía', estados: ['analizando tu guía', 'guardando'] },
  { nombre: 'Buscando la letra', estados: ['buscando la letra'] },
];
const mejorDe = (c) => { const vs = Object.values(c.versiones || {}).map((v) => v.mejor).filter((x) => x != null); return vs.length ? Math.max(...vs) : null; };
const vecesDe = (c) => Object.values(c.versiones || {}).reduce((a, v) => a + (v.veces || 0), 0);
const sinAcentos = (x) => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function ordenar(lista) {
  const modo = $('#orden').value;
  const filtro = sinAcentos($('#filtro').value.trim());
  let r = lista.filter((c) => !filtro || sinAcentos(`${c.titulo} ${c.artista || ''}`).includes(filtro));
  const texto = (x) => sinAcentos(x || 'zzz');
  if (modo === 'nombre') r.sort((a, b) => texto(a.titulo).localeCompare(texto(b.titulo)));
  else if (modo === 'artista') r.sort((a, b) => texto(a.artista).localeCompare(texto(b.artista)) || texto(a.titulo).localeCompare(texto(b.titulo)));
  else if (modo === 'mejor') r.sort((a, b) => (mejorDe(b) ?? -1) - (mejorDe(a) ?? -1));
  else if (modo === 'cantadas') r.sort((a, b) => vecesDe(b) - vecesDe(a));
  else r.sort((a, b) => (b.creada || 0) - (a.creada || 0));
  // las que se están preparando siempre arriba
  return r.sort((a, b) => (['lista', 'error'].includes(a.estado) ? 1 : 0) - (['lista', 'error'].includes(b.estado) ? 1 : 0));
}

function dibujarLista() {
  const cont = $('#lista');
  cont.innerHTML = '';
  const visibles = ordenar(canciones);
  $('#vacia').hidden = visibles.length > 0;
  $('#vacia').textContent = canciones.length ? 'Ninguna canción coincide con la búsqueda.' : 'Todavía no hay canciones. Buscá una arriba para empezar.';
  for (const c of visibles) {
    const trabajando = !['lista', 'error'].includes(c.estado);
    const t = el('article', 'tarjeta vidrio');
    const portada = el('div', 'portada' + (trabajando ? ' trabajando' : ''), trabajando ? '' : '🎵');
    if (c.miniatura) { const img = el('img'); img.src = c.miniatura; img.alt = ''; img.onerror = () => img.remove(); portada.append(img); }
    const cuerpo = el('div', 'cuerpo');
    cuerpo.append(el('strong', null, c.titulo));
    if (c.artista) cuerpo.append(el('span', 'estado', c.artista));
    if (trabajando) {
      const paso = Math.max(0, PASOS.findIndex((p) => p.estados.includes(c.estado)));
      const centro = el('div', 'centro-carga');
      const eq = el('div', 'ecualizador'); for (let i = 0; i < 7; i++) eq.append(el('i'));
      centro.append(eq, el('span', 'pct', `Paso ${paso + 1} de ${PASOS.length}`));
      portada.append(centro);
      const ul = el('ul', 'pasos');
      PASOS.forEach((p, i) => {
        const li = el('li', i < paso ? 'hecho' : i === paso ? 'actual' : '');
        const nombre = i === 0 && c.origen === 'archivo' ? 'Subiendo el archivo' : p.nombre;
        li.append(el('span', 'marca', i < paso ? '✓' : ''), el('span', null, i === paso && c.progreso ? `${nombre} · ${c.progreso}%` : nombre));
        ul.append(li);
      });
      cuerpo.append(ul);
    } else {
      if (c.estado === 'lista') {
        const b = el('button', 'cantar', '▶'); b.title = 'Cantar'; b.onclick = () => abrir(c); portada.append(b);
        if (c.duracion) portada.append(el('span', 'duracion', mmss(c.duracion)));
        const m = mejorDe(c); if (m != null) { const x = el('span', 'mejor', `★ ${m}%`); x.title = 'Tu mejor resultado'; portada.append(x); }
      }
      cuerpo.append(c.estado === 'error' ? el('span', 'estado mal', c.error || 'Algo falló') : el('span', 'estado bien', 'Lista para cantar'));
      const acc = el('div', 'acciones-tarjeta');
      if (c.estado === 'lista') acc.append(boton('Cantar', () => abrir(c), 'boton primario chico'));
      if (c.estado === 'error' && (c.origen || '').startsWith('http')) acc.append(boton('Reintentar', () => reintentar(c)));
      acc.append(boton('Borrar', () => borrar(c), 'boton fantasma chico'));
      cuerpo.append(acc);
    }
    t.append(portada, cuerpo);
    cont.append(t);
  }
}
$('#filtro').addEventListener('input', dibujarLista);
$('#orden').addEventListener('change', () => { localStorage.setItem('canto-orden', $('#orden').value); dibujarLista(); });
$('#orden').value = localStorage.getItem('canto-orden') || 'recientes';

// Buscar en YouTube por nombre
const esLink = (x) => /^https?:\/\//i.test(x.trim()) || /^(www\.)?(youtube\.com|youtu\.be)\//i.test(x.trim());
async function buscarEnYoutube(q) {
  const cont = $('#listaResultados');
  $('#resultados').hidden = false;
  cont.innerHTML = '';
  const b = el('div', 'buscando'); const eq = el('div', 'ecualizador'); for (let i = 0; i < 7; i++) eq.append(el('i'));
  b.append(eq, el('span', null, `Buscando "${q}" en YouTube…`)); cont.append(b);
  let res = [];
  try { res = await (await api(`/api/buscar?q=${encodeURIComponent(q)}`)).json(); }
  catch (e) { cont.innerHTML = ''; cont.append(el('p', 'error', e.message)); return; }
  cont.innerHTML = '';
  if (!res.length) { cont.append(el('p', 'tenue', 'No encontré nada con ese nombre. Probá con el artista y la canción.')); return; }
  for (const r of res) {
    const t = el('article', 'tarjeta vidrio');
    const portada = el('div', 'portada');
    const img = el('img'); img.src = r.miniatura; img.alt = ''; img.onerror = () => img.remove(); portada.append(img); portada.append(document.createTextNode('🎵'));
    if (r.duracion) portada.append(el('span', 'duracion', mmss(r.duracion)));
    const cuerpo = el('div', 'cuerpo');
    cuerpo.append(el('strong', null, r.titulo), el('span', 'estado', r.canal));
    const ya = canciones.find((c) => (c.origen || '').includes(r.id));
    const acc = el('div', 'acciones-tarjeta');
    acc.append(ya ? boton('Ya la tenés', () => {}, 'boton fantasma chico') : boton('Preparar', async (ev) => {
      ev.target.disabled = true; ev.target.textContent = 'Preparando…';
      try { await json('/api/canciones', { url: r.url }); $('#resultados').hidden = true; cargarLista(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      catch (e) { ev.target.textContent = e.message; }
    }, 'boton primario chico'));
    cuerpo.append(acc);
    t.append(portada, cuerpo);
    cont.append(t);
  }
}
$('#cerrarResultados').onclick = () => ($('#resultados').hidden = true);
$('#link').addEventListener('input', () => { $('#botonBuscar').textContent = esLink($('#link').value) ? 'Preparar' : 'Buscar'; });

async function reintentar(c) { await api(`/api/canciones/${c.id}/reintentar`, { method: 'POST' }); cargarLista(); }
async function borrar(c) { if (!confirm(`¿Borrar "${c.titulo}"?`)) return; await api(`/api/canciones/${c.id}`, { method: 'DELETE' }); cargarLista(); }
function avisar(texto) { const p = $('#avisoAgregar'); p.textContent = texto || ''; p.hidden = !texto; }

$('#formLink').addEventListener('submit', async (ev) => {
  ev.preventDefault(); avisar('');
  const valor = $('#link').value.trim();
  if (!valor) return;
  if (!esLink(valor)) { buscarEnYoutube(valor); return; }
  try {
    await json('/api/canciones', { url: valor.startsWith('http') ? valor : 'https://' + valor });
    $('#link').value = ''; $('#botonBuscar').textContent = 'Buscar'; cargarLista();
  } catch (e) { avisar(e.message); }
});
$('#archivo').addEventListener('change', async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  avisar('');
  const datos = new FormData(); datos.append('archivo', f);
  try { await api('/api/canciones/archivo', { method: 'POST', body: datos }); cargarLista(); }
  catch (e) { avisar(e.message); }
  ev.target.value = '';
});

// ================================================================ pestañas y ejercicios
document.querySelector('.pestanas').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('.pestanas button').forEach((x) => x.classList.toggle('activa', x === b));
  $('#vistaCanciones').hidden = b.dataset.v !== 'canciones';
  $('#vistaEjercicios').hidden = b.dataset.v !== 'ejercicios';
  localStorage.setItem('canto-pestana', b.dataset.v);
  if (b.dataset.v === 'ejercicios') dibujarEjercicios();
});
let perfilVoz = { base: 57, tipo: 'aguda' };
try { Object.assign(perfilVoz, JSON.parse(localStorage.getItem('canto-voz') || '{}')); } catch {}
const guardarVoz = () => { localStorage.setItem('canto-voz', JSON.stringify(perfilVoz)); dibujarEjercicios(); };
const mejoresEj = () => { try { return JSON.parse(localStorage.getItem('canto-ejercicios') || '{}'); } catch { return {}; } };
let categoria = localStorage.getItem('canto-categoria') || 'todos';
function tarjetaEjercicio(ej, mejores) {
  const t = el('article', 'tarjeta vidrio ejercicio' + (ej.lineas ? ' cancion-ej' : ''));
  const portada = el('div', 'portada', ej.emoji);
  portada.append(el('span', 'nivel', '●'.repeat(ej.nivel) + '○'.repeat(5 - ej.nivel)));
  if (mejores[ej.id] != null) portada.append(Object.assign(el('span', 'mejor', `★ ${mejores[ej.id]}%`), { style: 'left:auto;right:8px' }));
  const b = el('button', 'cantar', '▶'); b.onclick = () => abrirEjercicio(ej); portada.append(b);
  const cuerpo = el('div', 'cuerpo');
  cuerpo.append(el('strong', null, ej.titulo), el('span', 'aprende', ej.aprende), el('p', null, ej.consejo));
  const acc = el('div', 'acciones-tarjeta'); acc.append(boton(ej.lineas ? 'Cantar a dúo' : 'Empezar', () => abrirEjercicio(ej), 'boton primario chico'));
  cuerpo.append(acc);
  t.append(portada, cuerpo);
  return t;
}
function dibujarEjercicios() {
  perfilVoz.base = limitar(Math.round(perfilVoz.base), 40, 69);
  $('#baseNombre').textContent = nombreNotaLargo(perfilVoz.base);
  document.querySelectorAll('#tipoVoz button').forEach((b) => b.classList.toggle('activo', b.dataset.v === perfilVoz.tipo));
  // chips de categorías
  const chips = $('#categorias'); chips.innerHTML = '';
  for (const c of [{ id: 'todos', nombre: 'Todos', emoji: '✨' }, ...CATEGORIAS]) {
    const b = el('button', 'chip-cat' + (c.id === categoria ? ' activa' : ''), `${c.emoji} ${c.nombre}`);
    b.onclick = () => { categoria = c.id; localStorage.setItem('canto-categoria', c.id); dibujarEjercicios(); };
    chips.append(b);
  }
  const cont = $('#listaEjercicios'); cont.innerHTML = '';
  const mejores = mejoresEj();
  const todos = [...EJERCICIOS, ...CANCIONES];
  for (const c of CATEGORIAS) {
    if (categoria !== 'todos' && categoria !== c.id) continue;
    const lista = todos.filter((e) => e.cat === c.id).sort((a, b) => a.nivel - b.nivel);
    if (!lista.length) continue;
    const titulo = el('h3', 'titulo-grupo', `${c.emoji} ${c.nombre}`);
    if (c.id === 'dosvoces') titulo.append(el('span', 'ayuda', ' · vos cantás la melodía y la segunda voz suena junto a vos. También podés ponerle segunda voz a tus canciones desde la pantalla de canto.'));
    cont.append(titulo);
    const grilla = el('div', 'grilla');
    for (const ej of lista) grilla.append(tarjetaEjercicio(ej, mejores));
    cont.append(grilla);
  }
}
document.querySelector('#tipoVoz').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  perfilVoz.tipo = b.dataset.v; perfilVoz.base = b.dataset.v === 'grave' ? 45 : 57; guardarVoz();
});
$('#baseMenos').onclick = () => { perfilVoz.base--; guardarVoz(); };
$('#baseMas').onclick = () => { perfilVoz.base++; guardarVoz(); };
function abrirEjercicio(ej) {
  abrir({ id: 'ej-' + ej.id, titulo: `${ej.emoji} ${ej.titulo}`, artista: ej.consejo, ejercicio: ej });
}

// ================================================================ audio
let ctx = null, gMusica = null, gGuia = null;
let fuentes = null, inicioCtx = 0, posicionPausa = 0, sonando = false;
let buffers = null;
let cancion = null, analisis = null, entrenador = null, puntaje = null, tono = 0;
let letra = null, lineas = [];
let mic = null, analizador = null, muestraMic = null, latenciaMic = 0.02;
const seguidor = new SeguidorDeVoz(), piso = new PisoDeRuido();
const metro = new Metronomo();
let gMetro = null, armado = null, gSegunda = null;
let modoSegunda = 'no', bufferSegunda = null, notasSegunda = null, claveSegunda = '';
const cfg = { volSegunda: 0.7, modo: 'auto', maxGuia: 0.8, volMusica: 0.85, parlantes: false, exigencia: 'normal', sensibilidad: 55 };

function asegurarAudio() {
  if (ctx) return;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  gMusica = ctx.createGain(); gMusica.gain.value = cfg.volMusica; gMusica.connect(ctx.destination);
  gGuia = ctx.createGain(); gGuia.gain.value = 0; gGuia.connect(ctx.destination);
  gMetro = ctx.createGain(); gMetro.gain.value = 1; gMetro.connect(ctx.destination);
  gSegunda = ctx.createGain(); gSegunda.gain.value = cfg.volSegunda; gSegunda.connect(ctx.destination);
}
async function cargarTono(n) {
  if (cancion?.ejercicio) {
    armado = armarEjercicio(cancion.ejercicio, perfilVoz.base + n, metro.bpm);
    analisis = armado.analisis;
    return sintetizar(armado, ctx.sampleRate);
  }
  const [m, v] = await Promise.all(['musica', 'voz'].map(async (p) => ctx.decodeAudioData(await (await api(`/api/canciones/${cancion.id}/audio/${p}/${n}`)).arrayBuffer())));
  return { musica: m, voz: v };
}
// Lo que escuchás llega tarde (parlantes/auriculares) y tu voz también (micrófono + ventana de análisis)
const demora = () => (ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + latenciaMic + 0.025 : 0);
function posicion() { return sonando ? posicionPausa + (ctx.currentTime - inicioCtx) : posicionPausa; }
function tiempoCancion() { return posicion() - (sonando ? demora() : 0); }

function arrancar(desde) {
  pararFuentes();
  const dur = buffers.musica.duration;
  if (desde >= dur - 0.2) desde = 0;
  const m = ctx.createBufferSource(); m.buffer = buffers.musica; m.connect(gMusica);
  const v = ctx.createBufferSource(); v.buffer = buffers.voz; v.connect(gGuia);
  const cuando = ctx.currentTime + 0.05;
  m.start(cuando, desde); v.start(cuando, desde);
  const segBuf = buffers.segunda || (modoSegunda !== 'no' ? bufferSegunda : null);
  let sg = null;
  if (segBuf && desde < segBuf.duration) { sg = ctx.createBufferSource(); sg.buffer = segBuf; sg.connect(gSegunda); sg.start(cuando, desde); }
  m.onended = () => { if (fuentes && fuentes.m === m && sonando && posicion() >= dur - 0.3) terminar(); };
  fuentes = { m, v, sg };
  inicioCtx = cuando; posicionPausa = desde; sonando = true;
  metro.reiniciar(desde);
  $('#play').textContent = '❚❚';
}
function pararFuentes() { if (!fuentes) return; try { fuentes.m.stop(); fuentes.v.stop(); fuentes.sg?.stop(); } catch {} fuentes = null; }
function pausar() { posicionPausa = posicion(); sonando = false; pararFuentes(); $('#play').textContent = '▶'; mostrarAviso('En pausa', ''); }
function saltar(p) {
  p = limitar(p, 0, buffers.musica.duration - 0.5);
  puntaje.reiniciar(p); trazo = []; popups = []; actualizarMarcador();
  sonando ? arrancar(p) : (posicionPausa = p);
}

async function abrirMicrofono() {
  if (mic) { mic.getTracks().forEach((t) => t.stop()); mic = null; }
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: cfg.parlantes, noiseSuppression: false, autoGainControl: false } });
  } catch { mostrarAviso('Necesito permiso para usar el micrófono', 'mal', 6); return false; }
  const src = ctx.createMediaStreamSource(mic);
  // Filtramos lo que no es voz: retumbe grave y siseo agudo
  const pasaAltos = ctx.createBiquadFilter(); pasaAltos.type = 'highpass'; pasaAltos.frequency.value = 75;
  const pasaBajos = ctx.createBiquadFilter(); pasaBajos.type = 'lowpass'; pasaBajos.frequency.value = 2000;
  analizador = ctx.createAnalyser(); analizador.fftSize = 2048;
  src.connect(pasaAltos).connect(pasaBajos).connect(analizador);
  muestraMic = new Float32Array(analizador.fftSize);
  const ajustes = mic.getAudioTracks()[0]?.getSettings?.() || {};
  latenciaMic = typeof ajustes.latency === 'number' ? ajustes.latency : 0.02;
  return true;
}

// ================================================================ escenario
function cargando(texto) { $('#cargando').hidden = !texto; $('#textoCargando').textContent = texto || ''; }

async function abrir(c) {
  asegurarAudio();
  if (ctx.state === 'suspended') await ctx.resume();
  cancion = c; tono = 0; posicionPausa = 0; sonando = false; pararFuentes();
  $('#inicio').hidden = true; $('#escenario').hidden = false; document.body.classList.add('cantando'); $('#resultado').hidden = true;
  $('#titulo').textContent = c.titulo;
  $('#artista').textContent = c.artista || '';
  $('#sugerencia').hidden = true;
  $('#play').disabled = true;
  cargando('Cargando la canción…');
  window.scrollTo(0, 0);
  $('#consejo').hidden = !c.ejercicio;
  modoSegunda = 'no'; bufferSegunda = null; notasSegunda = null; claveSegunda = '';
  document.querySelectorAll('#segundaVoz button').forEach((b) => b.classList.toggle('activo', b.dataset.v === 'no'));
  $('#grupoSegunda').hidden = !!c.ejercicio;
  $('#marcar').hidden = !!c.ejercicio;
  try {
    if (c.ejercicio) {
      metro.bpm = c.ejercicio.bpm; metro.activo = true; metro.ultimo = null;
      buffers = await cargarTono(0);
      metro.fase = 0;
      $('#consejo').textContent = c.ejercicio.consejo;
    } else {
      const guardado = JSON.parse(localStorage.getItem('canto-metro-' + c.id) || 'null');
      metro.activo = false; metro.ultimo = null;
      if (guardado) { metro.bpm = guardado.bpm; metro.fase = guardado.fase; }
      [analisis, buffers] = await Promise.all([api(`/api/canciones/${c.id}/analisis`).then((r) => r.json()), cargarTono(0)]);
      if (analisis.notas?.length) analisis.notas = limpiarNotas(analisis.notas);
    }
  } catch (e) { cargando(''); mostrarAviso('No pude cargar: ' + e.message, 'mal', 8); return; }
  dibujarMetro();
  entrenador = new Entrenador(analisis, { exigencia: cfg.exigencia, parlantes: cfg.parlantes });
  puntaje = new Puntaje(analisis.notas);
  rangoNotas();
  trazo = []; popups = [];
  actualizarTono(); actualizarMarcador();
  $('#total').textContent = mmss(buffers.musica.duration);
  $('#play').disabled = false;
  cargando('');
  mostrarAviso(c.ejercicio ? 'Tocá ▶: primero suenan 4 golpes y la nota de inicio' : 'Tocá ▶ para empezar', '', 5);
  if (c.ejercicio) { letra = armado.letra; prepararLineas(); } else cargarLetra();
}

$('#cerrar').onclick = () => {
  if (sonando) pausar();
  $('#escenario').hidden = true; document.body.classList.remove('cantando'); $('#inicio').hidden = false; $('#panel').hidden = true;
  const eraEjercicio = !!cancion?.ejercicio;
  buffers = null; cancion = null; analisis = null; metro.activo = false;
  if (eraEjercicio) dibujarEjercicios(); else cargarLista();
};
$('#play').onclick = async () => {
  if (!buffers) return;
  if (ctx.state === 'suspended') await ctx.resume();
  if (sonando) return pausar();
  if (!analizador && !(await abrirMicrofono())) return;
  if (!localStorage.getItem('canto-mic')) { abrirCalibracion(true); return; }
  if (posicionPausa === 0) { entrenador.reiniciar(); puntaje.reiniciar(0); trazo = []; actualizarMarcador(); }
  arrancar(posicionPausa);
};
$('#atras').onclick = () => { if (buffers) saltar(posicion() - 10); };
$('#barra').addEventListener('input', (e) => { if (buffers) saltar((e.target.value / 1000) * buffers.musica.duration); });
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !$('#escenario').hidden && !['INPUT', 'BUTTON'].includes(e.target.tagName)) { e.preventDefault(); $('#play').click(); }
});

function terminar() {
  sonando = false; pararFuentes(); posicionPausa = 0;
  $('#play').textContent = '▶';
  const pct = puntaje.porcentaje ?? 0;
  const estrellas = Math.round(pct / 20);
  $('#estrellas').innerHTML = '★★★★★'.split('').map((s, i) => `<span class="${i < estrellas ? '' : 'apagada'}">★</span>`).join('');
  $('#rPorcentaje').textContent = pct;
  $('#rFrase').textContent = pct >= 85 ? '¡Sos una estrella! 🌟' : pct >= 65 ? '¡Muy bien cantado!' : pct >= 40 ? '¡Vas mejorando!' : '¡A seguir practicando!';
  $('#rOk').textContent = puntaje.ok; $('#rMal').textContent = puntaje.mal;
  $('#rRacha').textContent = puntaje.mejorRacha || 0; $('#rAyudas').textContent = entrenador.stats.ayudas;
  $('#rTono').textContent = `Versión: ${textoTono(tono).replace('medios', 'medios tonos')}${nombreTonalidad(tono) ? ` · ${nombreTonalidad(tono)}` : ''}`;
  if (cancion.ejercicio) {
    $('#rTono').textContent = pct >= 80 ? '¡Listo para el siguiente ejercicio!' : 'Probalo otra vez: cada vuelta sale mejor.';
    const m = mejoresEj(); m[cancion.ejercicio.id] = Math.max(m[cancion.ejercicio.id] || 0, pct);
    localStorage.setItem('canto-ejercicios', JSON.stringify(m));
  } else if (puntaje.porcentaje != null) guardarVersion(puntaje.porcentaje);
  actualizarBotonOtra();
  $('#resultado').hidden = false;
}
$('#otraVez').onclick = () => { $('#resultado').hidden = true; $('#play').click(); };
$('#elegirOtra').onclick = () => { $('#resultado').hidden = true; $('#cerrar').click(); };
const actualizarBotonOtra = () => ($('#elegirOtra').textContent = cancion?.ejercicio ? 'Elegir otro ejercicio' : 'Elegir otra canción');

function actualizarMarcador() {
  if (!puntaje) return;
  const pct = puntaje.porcentaje;
  $('#porcentaje').textContent = pct == null ? '–' : `${pct}%`;
  const arco = $('#arco');
  arco.style.strokeDashoffset = 169.6 * (1 - (pct ?? 0) / 100);
  arco.style.stroke = pct == null ? 'transparent' : pct >= 70 ? 'var(--verde)' : pct >= 45 ? 'var(--oro)' : 'var(--rojo)';
  $('#cOk').textContent = puntaje.ok; $('#cMal').textContent = puntaje.mal; $('#cRacha').textContent = puntaje.racha;
}

// ================================================================ tonalidad
const NOMBRES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
function nombreTonalidad(n) {
  const k = analisis?.tonalidad;
  return k ? `${NOMBRES[(((k.tonica + n) % 12) + 12) % 12]} ${k.modo}` : '';
}
function textoCorto(n) { return n === 0 ? 'Original' : `${n > 0 ? '+' : '−'}${Math.abs(n)}`; }
function dibujarVersiones() {
  if (cancion?.ejercicio) { $('#versiones').hidden = true; return; }
  const vs = cancion?.versiones || {};
  const tonos = Object.keys(vs).map(Number);
  if (!tonos.includes(tono)) tonos.push(tono);
  if (!tonos.includes(0)) tonos.push(0);
  tonos.sort((a, b) => a - b);
  $('#versiones').hidden = tonos.length < 2;
  const cont = $('#listaVersiones'); cont.innerHTML = '';
  for (const n of tonos) {
    const b = el('button', 'version' + (n === tono ? ' activa' : ''), `${textoCorto(n)} · ${nombreTonalidad(n)}`);
    const mejor = vs[String(n)]?.mejor;
    if (mejor != null) { const sm = el('small', null, `${mejor}%`); sm.title = 'Tu mejor resultado en esta versión'; b.append(sm); }
    b.title = n === 0 ? 'Tonalidad original de la canción' : `${textoTono(n)} desde el original`;
    b.onclick = () => cambiarTono(n);
    cont.append(b);
  }
}
async function guardarVersion(porcentaje = null) {
  if (!cancion || cancion.ejercicio) return;
  try { const info = await json(`/api/canciones/${cancion.id}/version`, { tono, porcentaje }); cancion.versiones = info.versiones; } catch {}
  dibujarVersiones();
}
function textoTono(n) { if (n === 0) return 'Original'; const a = Math.abs(n); return `${n > 0 ? '+' : '−'}${a} ${a === 1 ? 'medio tono' : 'medios'}`; }
function actualizarTono() {
  if (cancion?.ejercicio) {
    $('#tono').textContent = nombreNotaLargo(perfilVoz.base);
    $('#tonalidad').textContent = 'nota de inicio';
    $('#bajarTono').disabled = perfilVoz.base <= 40; $('#subirTono').disabled = perfilVoz.base >= 69;
    $('#chipTono').hidden = true; $('#chipRango').hidden = true; dibujarVersiones();
    return;
  }
  $('#tono').textContent = textoTono(tono);
  $('#bajarTono').disabled = tono <= -7; $('#subirTono').disabled = tono >= 7;
  const nombre = nombreTonalidad(tono);
  $('#tonalidad').textContent = nombre ? (tono === 0 ? `${nombre} (original)` : `en ${nombre}`) : '';
  $('#chipTono').hidden = !nombre;
  $('#chipTono').textContent = tono === 0 ? `🎼 ${nombre}` : `🎼 ${nombre} · original ${nombreTonalidad(0)}`;
  $('#chipTono').title = 'Tonalidad detectada';
  const rg = rangoMelodia(analisis?.notas);
  $('#chipRango').hidden = !rg;
  if (rg) $('#chipRango').textContent = `🎯 Rango ${conOctava(rg.grave + tono)} a ${conOctava(rg.aguda + tono)}`;
  dibujarVersiones();
}
let cambiandoTono = false;
async function cambiarTono(n) {
  if (cancion?.ejercicio) {                       // en los ejercicios se mueve la nota de inicio
    if (!buffers || cambiandoTono) return;
    cambiandoTono = true;
    perfilVoz.base = limitar(perfilVoz.base + (n - tono), 40, 69); localStorage.setItem('canto-voz', JSON.stringify(perfilVoz));
    await cambiarBpm(0);
    cambiandoTono = false; actualizarTono();
    return;
  }
  if (!buffers || cambiandoTono || n === tono || n < -7 || n > 7) return;
  cambiandoTono = true;
  $('#bajarTono').disabled = $('#subirTono').disabled = true;
  const estabaSonando = sonando, pos = posicion();
  if (estabaSonando) pausar();
  cargando('Cambiando el tono… la primera vez tarda unos segundos');
  try {
    buffers = await cargarTono(n); tono = n;
    entrenador.setTono(n); puntaje.tono = n; trazo = [];
    if (modoSegunda !== 'no') await prepararSegunda();
    guardarVersion();
    mostrarAviso(n === 0 ? 'Tono original' : `Listo: ${textoTono(n).replace('medios', 'medios tonos')}`, 'bien', 3);
  } catch (e) { mostrarAviso('No pude cambiar el tono: ' + e.message, 'mal', 6); }
  cargando('');
  if (estabaSonando) arrancar(pos);
  cambiandoTono = false;
  rangoNotas(); actualizarTono();
}
// ---------- Rango de la canción: solo corre si lo pedís ----------
const conOctava = (m) => `${nombreNotaLargo(m)}${Math.floor(Math.round(m) / 12) - 1}`;
function distancia(n) {
  const o = Math.floor(n / 12), r = n % 12;
  const partes = [];
  if (o) partes.push(`${o} ${o === 1 ? 'octava' : 'octavas'}`);
  if (r) partes.push(`${r} ${r === 1 ? 'medio tono' : 'medios tonos'}`);
  return partes.join(' y ') || 'una sola nota';
}
let probandoRango = false, sugerenciaRango = 0;
function abrirRango() {
  const rg = rangoMelodia(analisis?.notas);
  if (!rg) return;
  if (sonando) pausar();
  const g = rg.grave + tono, a = rg.aguda + tono;
  $('#rGrave').textContent = conOctava(g); $('#rAguda').textContent = conOctava(a);
  $('#rGrave').className = $('#rAguda').className = '';
  $('#rAncho').textContent = `La melodía abarca ${distancia(a - g)}${tono ? ` (con el tono que elegiste, ${textoTono(tono).toLowerCase()})` : ''}.`;
  $('#rPaso').textContent = 'Te hago cantar las dos puntas para ver si llegás. Primero escuchás la nota y después la sostenés 3 segundos.';
  $('#rEnVivo').hidden = $('#rBarraTiempo').hidden = true;
  $('#rEmpezar').hidden = false; $('#rEmpezar').textContent = 'Probar si llego'; $('#rEmpezar').className = 'boton primario';
  $('#rAplicar').hidden = true;
  $('#rango').hidden = false;
}
async function tocarNota(m, seg = 1.6) {
  const b = await sintetizarVoz([[0.05, seg, m]], seg + 0.2, ctx.sampleRate, 'guia');
  const f = ctx.createBufferSource(); f.buffer = b;
  const gn = ctx.createGain(); gn.gain.value = 0.9; f.connect(gn).connect(ctx.destination); f.start();
  await esperar((seg + 0.25) * 1000);
}
async function probarPunta(objetivo, cual) {
  $('#rObjetivo').textContent = conOctava(objetivo); $('#rCantas').textContent = '–'; $('#rCantas').className = '';
  $('#rEnVivo').hidden = false; $('#rBarraTiempo').hidden = true;
  $('#rPaso').textContent = `🎧 Escuchá la nota ${cual === 'grave' ? 'más grave' : 'más aguda'}…`;
  await tocarNota(objetivo);
  $('#rPaso').textContent = '🎤 Ahora cantala y sostenela';
  $('#rBarraTiempo').hidden = false;
  const muestras = [], dur = 3.2, t0 = performance.now();
  await medir(dur, (v) => {
    $('#rTiempo').style.width = `${limitar((performance.now() - t0) / (dur * 10), 0, 100)}%`;
    if (!v.canta || v.midi == null || v.claridad < 0.5) return;
    muestras.push(v.midi);
    $('#rCantas').textContent = conOctava(v.midi);
    $('#rCantas').className = Math.abs(v.midi - objetivo) <= 0.75 ? 'bien' : '';
  });
  return { objetivo, muestras };
}
async function probarRango() {
  if (probandoRango) return;
  const rg = rangoMelodia(analisis?.notas);
  if (!rg) return;
  asegurarAudio();
  if (ctx.state === 'suspended') await ctx.resume();
  if (!analizador && !(await abrirMicrofono())) { $('#rPaso').textContent = 'Necesito permiso para usar el micrófono.'; return; }
  probandoRango = true;
  $('#rEmpezar').hidden = true; $('#rAplicar').hidden = true;
  // si tu voz natural está una octava más abajo o más arriba que la canción, se prueba en tu octava
  const centro = (rg.grave + rg.aguda) / 2 + tono;
  const octava = perfilVoz?.base ? 12 * Math.round((perfilVoz.base + 3 - centro) / 12) : 0;
  const g = rg.grave + tono + octava, a = rg.aguda + tono + octava;
  $('#rGrave').textContent = conOctava(g); $('#rAguda').textContent = conOctava(a);
  const pg = await probarPunta(g, 'grave');
  await esperar(500);
  const pa = await probarPunta(a, 'aguda');
  probandoRango = false;
  const r = evaluarRango(pg, pa);
  $('#rEnVivo').hidden = $('#rBarraTiempo').hidden = true;
  $('#rGrave').className = r.grave.llego ? 'ok' : 'no';
  $('#rAguda').className = r.aguda.llego ? 'ok' : 'no';
  const cuanto = (n) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'medio tono' : 'medios tonos'}`;
  const nuevo = limitar(tono + r.semitonos, -7, 7);
  sugerenciaRango = nuevo;
  const textos = {
    sinOir: 'No te escuché bien en alguna de las dos notas. Acercate al micrófono y probá de nuevo.',
    todo: '¡Llegás a las dos puntas! La canción te queda bien en este tono.',
    bajar: `La nota más aguda te cuesta (te faltó ${cuanto(Math.max(1, Math.ceil(r.aguda.falta - 0.25)))}). Te conviene bajar la canción ${cuanto(r.semitonos)}.`,
    subir: `La nota más grave te cuesta (te faltó ${cuanto(Math.max(1, Math.ceil(r.grave.falta - 0.25)))}). Te conviene subir la canción ${cuanto(r.semitonos)}.`,
    ancha: r.semitonos === 0
      ? 'La canción es un poco más amplia que tu voz de hoy: te cuestan las dos puntas. Este tono es el más parejo; podés probar con la voz guía en "Siempre".'
      : `La canción es un poco más amplia que tu voz de hoy. Lo más parejo es ${r.semitonos < 0 ? 'bajarla' : 'subirla'} ${cuanto(r.semitonos)}.`,
  };
  $('#rPaso').textContent = textos[r.caso];
  if (r.semitonos !== 0 && nuevo !== tono) {
    $('#rAplicar').hidden = false;
    $('#rAplicar').textContent = `${r.semitonos < 0 ? 'Bajar' : 'Subir'} ${cuanto(nuevo - tono)}`;
  }
  $('#rEmpezar').hidden = false; $('#rEmpezar').textContent = 'Probar otra vez';
  $('#rEmpezar').className = $('#rAplicar').hidden ? 'boton primario' : 'boton fantasma';
}
$('#chipRango').onclick = abrirRango;
$('#rEmpezar').onclick = probarRango;
$('#rCerrar').onclick = () => { if (!probandoRango) $('#rango').hidden = true; };
$('#rAplicar').onclick = async () => { $('#rango').hidden = true; await cambiarTono(sugerenciaRango); };

$('#bajarTono').onclick = () => cambiarTono(tono - 1);
$('#subirTono').onclick = () => cambiarTono(tono + 1);

let sugerenciaActual = null;
function mostrarSugerencia(s) {
  sugerenciaActual = s;
  const n = Math.abs(s.semitonos), cuanto = `${n} ${n === 1 ? 'medio tono' : 'medios tonos'}`;
  $('#textoSugerencia').textContent = s.motivo === 'altas' ? `Las notas más altas te están costando. ¿Probamos ${cuanto} más abajo?` : `Las notas más bajas te están costando. ¿Probamos ${cuanto} más arriba?`;
  $('#aceptarSugerencia').textContent = s.semitonos < 0 ? `Bajar ${cuanto}` : `Subir ${cuanto}`;
  $('#sugerencia').hidden = false;
}
$('#aceptarSugerencia').onclick = () => { $('#sugerencia').hidden = true; if (sugerenciaActual) cambiarTono(limitar(tono + sugerenciaActual.semitonos, -7, 7)); };
$('#rechazarSugerencia').onclick = () => { $('#sugerencia').hidden = true; entrenador?.rechazarSugerencia(); };

// ================================================================ ajustes
$('#abrirAjustes').onclick = () => ($('#panel').hidden = !$('#panel').hidden);
$('#cerrarAjustes').onclick = () => ($('#panel').hidden = true);
function segmentado(id, fn) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('activo', x === b));
    fn(b.dataset.v);
  });
}
segmentado('#modoGuia', (v) => (cfg.modo = v));
segmentado('#exigencia', (v) => { cfg.exigencia = v; entrenador?.setOpciones({ exigencia: v }); });
segmentado('#salida', async (v) => { cfg.parlantes = v === 'parlantes'; entrenador?.setOpciones({ parlantes: cfg.parlantes }); if (analizador) await abrirMicrofono(); });
$('#maxGuia').oninput = (e) => (cfg.maxGuia = e.target.value / 100);
$('#volMusica').oninput = (e) => { cfg.volMusica = e.target.value / 100; if (gMusica) gMusica.gain.setTargetAtTime(cfg.volMusica, ctx.currentTime, 0.05); };
$('#sensibilidad').oninput = (e) => (cfg.sensibilidad = +e.target.value);
// El umbral se acomoda solo al ruido de fondo (y a la música que se cuela); la sensibilidad mueve el margen.
const margenDb = () => 4 + (100 - cfg.sensibilidad) * 0.16;
const umbralDb = () => Math.max(-75, Math.min(-18, piso.piso + margenDb()));

// ================================================================ segunda voz en tus canciones
async function prepararSegunda() {
  if (!cancion || cancion.ejercicio || modoSegunda === 'no' || !analisis?.notas?.length) { notasSegunda = null; bufferSegunda = null; return; }
  const clave = `${cancion.id}|${tono}|${modoSegunda}`;
  if (clave === claveSegunda && bufferSegunda) return;
  const k = analisis.tonalidad || { tonica: 0, modo: 'mayor' };
  const notas = analisis.notas.map(([a, b, m]) => [a, b, m + tono]);
  notasSegunda = segundaVoz(notas, k.tonica + tono, k.modo, modoSegunda);
  bufferSegunda = await sintetizarVoz(notasSegunda, buffers.musica.duration, ctx.sampleRate);
  claveSegunda = clave;
}
async function cambiarSegunda(modo) {
  modoSegunda = modo;
  document.querySelectorAll('#segundaVoz button').forEach((b) => b.classList.toggle('activo', b.dataset.v === modo));
  const estaba = sonando, pos = posicion();
  if (estaba) pausar();
  if (modo !== 'no') { cargando('Armando la segunda voz…'); await prepararSegunda(); cargando(''); }
  rangoNotas();
  mostrarAviso(modo === 'no' ? 'Sin segunda voz' : `Segunda voz una tercera ${modo === 'abajo' ? 'abajo' : 'arriba'}: vos cantá la melodía`, 'bien', 3);
  if (estaba) arrancar(pos);
}
document.querySelector('#segundaVoz').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && buffers) cambiarSegunda(b.dataset.v); });
$('#volSegunda').oninput = (e) => { cfg.volSegunda = e.target.value / 100; if (gSegunda) gSegunda.gain.setTargetAtTime(cfg.volSegunda, ctx.currentTime, 0.05); };

// ================================================================ metrónomo
function dibujarMetro() {
  $('#bpm').textContent = `${metro.bpm}`;
  $('#metroOnOff').classList.toggle('prendido', metro.activo);
  $('#metroOnOff').title = metro.activo ? 'Apagar el metrónomo' : 'Prender el metrónomo';
}
async function cambiarBpm(d) {
  metro.bpm = limitar(metro.bpm + d, 40, 200); metro.ultimo = null;
  dibujarMetro(); guardarMetro();
  if (cancion?.ejercicio && buffers) {          // el ejercicio se vuelve a armar a la nueva velocidad
    if (sonando) pausar();
    posicionPausa = 0;
    buffers = await cargarTono(tono);
    entrenador = new Entrenador(analisis, { exigencia: cfg.exigencia, parlantes: cfg.parlantes }); entrenador.setTono(0);
    puntaje = new Puntaje(analisis.notas); actualizarMarcador(); rangoNotas(); trazo = [];
    letra = armado.letra; prepararLineas();
    $('#total').textContent = mmss(buffers.musica.duration);
    mostrarAviso(d ? `Velocidad: ${metro.bpm} golpes por minuto` : `Empieza en ${nombreNotaLargo(perfilVoz.base)}`, 'bien', 2.5);
  }
}
const guardarMetro = () => { if (cancion && !cancion.ejercicio) localStorage.setItem('canto-metro-' + cancion.id, JSON.stringify({ bpm: metro.bpm, fase: metro.fase })); };
$('#metroOnOff').onclick = () => { metro.activo = !metro.activo; metro.ultimo = null; dibujarMetro(); };
$('#bpmMenos').onclick = () => cambiarBpm(-4);
$('#bpmMas').onclick = () => cambiarBpm(4);
$('#marcar').onclick = () => {
  if (!sonando) { mostrarAviso('Dale ▶ y tocá "Marcar" 4 veces al ritmo de la canción', '', 4); return; }
  if (metro.marcar(tiempoCancion())) { metro.activo = true; dibujarMetro(); guardarMetro(); mostrarAviso(`Metrónomo a ${metro.bpm} golpes por minuto`, 'bien', 2.5); }
  else mostrarAviso('Seguí tocando al ritmo…', '', 1.5);
};
function dibujarPulso() {
  const pul = $('#pulso');
  if (!metro.activo || !sonando) { pul.className = 'pulso'; return; }
  const s = tiempoCancion(), k = Math.floor((s - metro.fase) / metro.periodo);
  const dentro = (s - metro.fase) / metro.periodo - k;
  pul.className = 'pulso' + (dentro < 0.18 ? ' golpe' + (((k % 4) + 4) % 4 === 0 ? ' fuerte' : '') : '');
}

// ================================================================ prueba del micrófono
let calibrando = false, tocarAlTerminar = false;
function abrirCalibracion(despuesTocar = false) {
  tocarAlTerminar = despuesTocar;
  $('#pasoCalib').textContent = 'Son 6 segundos: primero silencio y después cantás un "aaa" largo.';
  $('#notaCalib').innerHTML = '&nbsp;';
  $('#empezarCalib').textContent = 'Empezar';
  $('#empezarCalib').hidden = false;
  $('#calibrar').hidden = false;
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function medir(segundos, alMedir) {
  const fin = performance.now() + segundos * 1000;
  while (performance.now() < fin) { await esperar(20); if (vozMic) alMedir(vozMic); }
}
async function calibrar() {
  if (calibrando) return;
  asegurarAudio();
  if (ctx.state === 'suspended') await ctx.resume();
  if (!analizador && !(await abrirMicrofono())) { $('#pasoCalib').textContent = 'Necesito permiso para usar el micrófono.'; return; }
  calibrando = true;
  $('#empezarCalib').hidden = true;
  $('#pasoCalib').textContent = '🤫 Silencio… estoy escuchando el ruido de fondo';
  const silencio = [];
  await medir(2, (v) => silencio.push(v.db));
  silencio.sort((a, b) => a - b);
  const fondo = silencio[Math.floor(silencio.length * 0.5)] ?? -60;
  piso.vals = silencio.slice(); piso.piso = fondo;
  $('#pasoCalib').textContent = '🎵 Ahora cantá un "aaa" largo, como cuando cantás la canción';
  const vozDb = [], notas = [];
  await medir(4, (v) => { if (v.claridad > 0.6 && v.midi != null) { vozDb.push(v.db); notas.push(v.midi); } });
  calibrando = false;
  if (notas.length < 25) {
    $('#pasoCalib').textContent = 'No te escuché bien. Acercate al micrófono (o subí su volumen en la compu) y probá de nuevo.';
    $('#empezarCalib').textContent = 'Probar de nuevo'; $('#empezarCalib').hidden = false;
    return;
  }
  vozDb.sort((a, b) => a - b);
  const voz = vozDb[Math.floor(vozDb.length * 0.3)];
  const margen = limitar(0.4 * (voz - fondo), 4, 20);
  cfg.sensibilidad = Math.round(limitar(100 - (margen - 4) / 0.16, 0, 100));
  $('#sensibilidad').value = cfg.sensibilidad;
  localStorage.setItem('canto-mic', JSON.stringify({ sensibilidad: cfg.sensibilidad, fecha: Date.now() }));
  notas.sort((a, b) => a - b);
  const notaMedia = notas[Math.floor(notas.length / 2)];
  $('#notaCalib').textContent = nombreNotaLargo(notaMedia);
  // los ejercicios arrancan un poquito más abajo de tu nota cómoda
  perfilVoz.base = limitar(Math.round(notaMedia) - 2, 40, 69); perfilVoz.tipo = notaMedia < 52 ? 'grave' : 'aguda';
  localStorage.setItem('canto-voz', JSON.stringify(perfilVoz));
  $('#pasoCalib').textContent = '¡Te escucho bien! Esa es la nota que cantaste.';
  $('#empezarCalib').textContent = tocarAlTerminar ? 'A cantar' : 'Listo'; $('#empezarCalib').hidden = false;
  $('#empezarCalib').dataset.listo = '1';
}
$('#empezarCalib').onclick = () => {
  if ($('#empezarCalib').dataset.listo) {
    delete $('#empezarCalib').dataset.listo;
    $('#calibrar').hidden = true;
    if (tocarAlTerminar) $('#play').click();
    return;
  }
  calibrar();
};
$('#saltarCalib').onclick = () => {
  localStorage.setItem('canto-mic', JSON.stringify({ sensibilidad: cfg.sensibilidad, salteado: true }));
  $('#calibrar').hidden = true;
  if (tocarAlTerminar) $('#play').click();
};
$('#probarMic').onclick = () => { $('#panel').hidden = true; abrirCalibracion(false); };
try { const g = JSON.parse(localStorage.getItem('canto-mic') || 'null'); if (g?.sensibilidad != null) { cfg.sensibilidad = g.sensibilidad; $('#sensibilidad').value = g.sensibilidad; } } catch {}

// ================================================================ letra
async function cargarLetra(consulta) {
  letra = null; lineas = []; dibujarLetra(true);
  $('#estadoLetra').textContent = 'Buscando la letra…';
  try {
    letra = consulta ? await json(`/api/canciones/${cancion.id}/letra`, { consulta }) : await (await api(`/api/canciones/${cancion.id}/letra`)).json();
  } catch { letra = { estado: 'sin_conexion', lineas: [] }; }
  prepararLineas();
}
function prepararLineas() {
  const d = letra?.desfase || 0;
  const crudas = (letra?.lineas || []).map(([t, txt, pal]) => ({ t: t + d, txt, pal }));
  lineas = [];
  for (let i = 0; i < crudas.length; i++) {
    const l = crudas[i];
    if (!l.txt) continue;
    const fin = i + 1 < crudas.length ? crudas[i + 1].t : l.t + 6;
    lineas.push({ t: l.t, txt: l.txt, fin: Math.min(fin, l.t + 12), palabras: l.pal ? l.pal.map((p) => ({ ...p, a: p.a + d, b: p.b + d })) : null });
  }
  $('#desfaseLetra').textContent = `${(letra?.desfase || 0) >= 0 ? '+' : ''}${(letra?.desfase || 0).toFixed(2).replace('.', ',')} s`;
  if (letra?.fuente === 'ejercicio') { $('#estadoLetra').textContent = 'En los ejercicios, abajo ves el nombre de cada nota.'; lineaMostrada = -2; dibujarLetra(true); return; }
  $('#estadoLetra').textContent = letra?.estado === 'ok' ? `Letra de LRCLIB${letra.cancion ? `: ${letra.artista || ''} – ${letra.cancion}` : ''}.`
    : letra?.estado === 'sin_conexion' ? 'No pude buscar la letra (¿hay internet?).' : 'No encontré la letra. Probá buscarla con otro nombre.';
  lineaMostrada = -2;
  dibujarLetra(true);
}
// Reparte las palabras de un renglón según cuándo canta de verdad la voz,
// así el color avanza con el canto y no a velocidad pareja.
function tiemposPalabras(l) {
  if (l.palabras) return l.palabras;
  const textos = l.txt.split(/\s+/).filter(Boolean);
  const paso = analisis.paso, cantados = [];
  for (let i = Math.floor(l.t / paso); i < Math.min(analisis.nota.length, Math.ceil(l.fin / paso)); i++) if (i >= 0 && analisis.nota[i] != null) cantados.push(i * paso);
  const pesos = textos.map((w) => w.length + 1), totalPeso = pesos.reduce((a, b) => a + b, 0);
  let acum = 0;
  l.palabras = textos.map((txt, k) => {
    const q0 = acum / totalPeso, q1 = (acum + pesos[k]) / totalPeso; acum += pesos[k];
    const at = (q) => cantados.length > 4 ? cantados[Math.min(cantados.length - 1, Math.floor(q * (cantados.length - 1)))] : l.t + q * (l.fin - l.t);
    return { txt, a: at(q0), b: Math.max(at(q1), at(q0) + 0.08) };
  });
  return l.palabras;
}
let lineaMostrada = -2;
function dibujarLetra(forzar = false) {
  const actual = $('#lineaActual'), sig = $('#lineaSiguiente');
  if (!lineas.length) {
    if (forzar) {
      actual.className = 'linea-actual sin-letra';
      actual.textContent = letra ? (letra.estado === 'ok' ? 'Esta canción no tiene letra' : 'Sin letra para esta canción · podés buscarla en Ajustes') : 'Buscando la letra…';
      sig.textContent = '';
    }
    return;
  }
  const t = tiempoCancion();
  let i = -1;
  for (let k = 0; k < lineas.length; k++) if (lineas[k].t - 0.4 <= t) i = k; else break;
  // Si el renglón ya terminó y falta para el próximo, mostramos el próximo de antemano
  if (i >= 0 && t > lineas[i].fin + 0.3 && i + 1 < lineas.length) i = i + 1;
  if (i < 0) i = 0;
  if (i !== lineaMostrada || forzar) {
    lineaMostrada = i;
    actual.className = 'linea-actual';
    actual.innerHTML = '';
    for (const p of tiemposPalabras(lineas[i])) { const s = el('span', 'palabra', p.txt); actual.append(s); if (!p.pegada) actual.append(document.createTextNode(' ')); }
    sig.textContent = lineas[i + 1]?.txt || '';
  }
  const ps = tiemposPalabras(lineas[i]);
  actual.querySelectorAll('.palabra').forEach((s, k) => {
    const p = ps[k]; const f = limitar((t - p.a) / (p.b - p.a), 0, 1);
    s.style.setProperty('--p', `${Math.round(f * 100)}%`);
  });
}
async function moverLetra(d) {
  if (!letra || letra.estado !== 'ok') return;
  letra = await json(`/api/canciones/${cancion.id}/letra`, { desfase: (letra.desfase || 0) + d });
  prepararLineas();
}
$('#letraAntes').onclick = () => moverLetra(-0.25);
$('#letraDespues').onclick = () => moverLetra(0.25);
$('#formLetra').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#consultaLetra').value.trim(); if (q && cancion) cargarLetra(q); });

// ================================================================ escuchar y comparar
const MENSAJES = {
  bien: ['¡Muy bien!', 'bien'], arriba: ['Estás bajo: subí un poquito ↑', 'mal'], abajo: ['Estás alto: bajá un poquito ↓', 'mal'],
  entra: ['¡Entrá! Ahora va la voz', 'mal'], fuera: ['Acá no va voz', 'mal'],
  adelantada: ['Vas antes del tiempo', 'mal'], atrasada: ['Vas después del tiempo', 'mal'],
};
let avisoHasta = 0, avisoTexto = '';
function mostrarAviso(texto, clase, segundos = 0) {
  const a = $('#aviso');
  if (segundos) avisoHasta = performance.now() / 1000 + segundos;
  if (texto === avisoTexto && a.classList.contains(clase || 'x')) return;
  avisoTexto = texto;
  if (texto) a.textContent = texto;   // al esconderse conserva el texto mientras se desvanece (sin cápsula vacía)
  a.className = 'aviso' + (texto ? ' visible ' + (clase || '') : '');
}

let trazo = [];   // [t, midi] de la voz de quien canta
let popups = [];  // textos que suben y se desvanecen
let ultimoPaso = 0, ultimoResultado = null, vozAhora = null, vozMic = null;

function escuchar(dt = 0.02) {
  if (!analizador || !ctx) return { midi: null, canta: false, db: -100 };
  analizador.getFloatTimeDomainData(muestraMic);
  const db = volumenDb(muestraMic);
  let midi = null, claridad = 0;
  if (db > umbralDb()) {
    const r = detectarTono(muestraMic, ctx.sampleRate);
    claridad = r.claridad;
    if (r.hz > 65 && r.hz < 1100) midi = hzAMidi(r.hz);
  }
  if (midi == null) piso.paso(db);
  const suave = seguidor.paso(midi, dt);
  return { midi: suave, canta: suave != null, db, claridad };
}

const TOL = { facil: 0.85, normal: 0.6, exigente: 0.4 };
function bucle() {
  const ahora = performance.now() / 1000;
  const dt = Math.min(0.2, ahora - (ultimoPaso || ahora));
  ultimoPaso = ahora;
  const voz = escuchar(dt);
  vozMic = voz;
  if (!$('#panel').hidden || !$('#calibrar').hidden) {
    $('#nivelMic').style.width = `${limitar((voz.db + 80) * 1.25, 0, 100)}%`;
    $('#umbralMic').style.left = `${limitar((umbralDb() + 80) * 1.25, 0, 100)}%`;
    $('#vuCalib').style.width = `${limitar((voz.db + 80) * 1.25, 0, 100)}%`;
    $('#umbralCalib').style.left = `${limitar((umbralDb() + 80) * 1.25, 0, 100)}%`;
    if (calibrando && voz.canta) $('#notaCalib').textContent = nombreNotaLargo(voz.midi);
  }
  dibujarEscucha(voz);
  dibujarPulso();
  vozAhora = null;
  if (sonando && entrenador && buffers) {
    const t = tiempoCancion();
    const r = entrenador.actualizar(t, dt, voz);
    ultimoResultado = r;
    const guia = cfg.modo === 'siempre' ? 1 : cfg.modo === 'nunca' ? 0 : r.guia;
    gGuia.gain.setTargetAtTime(guia * cfg.maxGuia, ctx.currentTime, 0.08);
    $('#nivelGuia').style.width = `${guia * 100}%`;
    $('#pildoraGuia').hidden = !(cfg.modo === 'auto' && guia > 0.25);

    for (const ev of puntaje.actualizar(t, dt, voz, TOL[cfg.exigencia])) {
      popups.push({ t0: ahora, nota: ev.nota, tipo: ev.tipo, extra: ev.tarde ? 'tarde' : ev.temprano ? 'antes' : '' });
      if (ev.tarde) mostrarAviso('Llegaste tarde: entrá cuando empieza la barra', 'mal', 2.2);
      else if (ev.temprano) mostrarAviso('Te adelantaste: esperá a que llegue la barra', 'mal', 2.2);
      actualizarMarcador();
    }
    if (metro.activo) metro.programar(ctx, gMetro, posicion(), (s) => inicioCtx + (s - posicionPausa));
    if (voz.canta) {
      const ref = notaCerca(t) ?? r.objetivo;
      const m = ref == null ? voz.midi : ref + diferenciaOctava(voz.midi, ref);
      trazo.push([t, m]);
      vozAhora = m;
    } else if (trazo.length && trazo[trazo.length - 1][1] != null) trazo.push([t, null]);
    while (trazo.length && trazo[0][0] < t - 4) trazo.shift();
    if (ahora > avisoHasta) {
      const msg = MENSAJES[r.estado];
      if (msg && r.estado !== 'bien') mostrarAviso(msg[0], msg[1]);
      else mostrarAviso('', '');
    }
    if (r.sugerencia && cfg.modo !== 'nunca') mostrarSugerencia(r.sugerencia);
    const pos = posicion();
    $('#tiempo').textContent = mmss(pos);
    const avance = (1000 * pos) / buffers.musica.duration;
    $('#barra').value = Math.round(avance);
    $('#barra').style.setProperty('--avance', `${avance / 10}%`);
  }
}
setInterval(bucle, 20);

const barritas = () => document.querySelectorAll('#escucha .onda i');
function dibujarEscucha(voz) {
  const caja = $('#escucha');
  if (!analizador) { $('#escuchaTexto').textContent = 'Micrófono apagado'; caja.classList.remove('activa'); return; }
  const nivel = limitar((voz.db - umbralDb() + 12) / 30, 0, 1);
  barritas().forEach((b, i) => { const k = [0.6, 0.85, 1, 0.85, 0.6][i]; b.style.height = `${4 + 14 * nivel * k * (voz.canta ? 1 : 0.4)}px`; });
  caja.classList.toggle('activa', !!voz.canta);
  $('#escuchaTexto').textContent = voz.canta ? `Cantás ${nombreNotaLargo(voz.midi)}` : 'Te escucho…';
  const t = tiempoCancion();
  const o = sonando && puntaje ? puntaje.notas.find((n) => n.a - 0.1 <= t && t < n.b) : null;
  $('#escuchaVa').textContent = o ? `· va ${nombreNotaLargo(o.m + tono)}` : '';
}

function notaCerca(t) {
  if (!puntaje) return null;
  let mejor = null, d = 1e9;
  for (let k = Math.max(0, puntaje.i - 2); k < puntaje.notas.length; k++) {
    const n = puntaje.notas[k];
    if (n.a > t + 1) break;
    const dist = t < n.a ? n.a - t : t > n.b ? t - n.b : 0;
    if (dist < d) { d = dist; mejor = n.m + tono; }
  }
  return d < 1.5 ? mejor : null;
}

// ================================================================ dibujo (estilo karaoke)
const lienzo = $('#lienzo'), g = lienzo.getContext('2d');
let lo = 55, hi = 75;
// Alto fijo para toda la canción: una fila por medio tono, solo el rango de la melodía (más un margen).
function rangoNotas() {
  const segunda = cancion?.ejercicio ? analisis.notas2 : (modoSegunda !== 'no' ? notasSegunda : null);
  const desplazar2 = cancion?.ejercicio ? tono : 0;
  const todas = [...(analisis?.notas || []).map(([a, b, m]) => [a, b, m + tono]), ...(segunda || []).map(([a, b, m]) => [a, b, m + desplazar2])];
  const r = rangoMelodia(todas, 0.015);
  if (!r) { lo = Math.round(analisis.rango[0] + tono - 2); hi = Math.round(analisis.rango[1] + tono + 2); return; }
  lo = r.grave - 1; hi = r.aguda + 1;
  if (hi - lo < 11) { const c = Math.round((hi + lo) / 2); lo = c - 5; hi = c + 6; }
}
function redondeado(x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const COLORES = { perfecta: '#ffd166', bien: '#3ee6a0', mal: '#ff6b7a', saltada: '#ffffff' };
const TEXTOS = { perfecta: '¡Perfecto!', bien: '¡Bien!', mal: 'Uy' };

const NEGRAS = new Set([1, 3, 6, 8, 10]);
// La grilla y el teclado no cambian durante la canción: se dibujan una sola vez en una imagen aparte.
let fondoCache = null, claveFondo = '';
function dibujarTecla(c, m, y, fila, TECLADO, color = null) {
  const pc = ((m % 12) + 12) % 12, negra = NEGRAS.has(pc);
  const base = negra ? '#211a35' : '#efeaf9';
  color = color || base;
  c.fillStyle = color;
  c.fillRect(4, y + 0.5, negra && color === base ? TECLADO * 0.6 : TECLADO - 8, fila - 1);   // la tecla marcada se ve entera, con su nombre
  if ((!negra || color !== base) && fila >= 8) {
    c.fillStyle = color === '#efeaf9' ? '#2a1f47' : '#1b0d16';
    c.font = `800 ${Math.round(limitar(fila * 0.62, 10, 17))}px Inter, system-ui, sans-serif`;
    c.textAlign = 'right'; c.textBaseline = 'middle';
    c.fillText(pc === 0 ? `Do${octava(m)}` : nombreNotaLargo(m), TECLADO - 10, y + fila / 2 + 0.5);
  }
}
function fondoFijo(W, H, dpr, TECLADO, yDe, fila) {
  const clave = [W, H, dpr, lo, hi].join(',');
  if (fondoCache && clave === claveFondo) return fondoCache;
  claveFondo = clave;
  fondoCache = fondoCache || document.createElement('canvas');
  fondoCache.width = Math.round(W * dpr); fondoCache.height = Math.round(H * dpr);
  const c = fondoCache.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let m = lo; m <= hi; m++) {           // filas tipo piano: negras más oscuras, línea marcada en cada Do
    const y = yDe(m) - fila / 2, pc = ((m % 12) + 12) % 12;
    c.fillStyle = NEGRAS.has(pc) ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.025)';
    c.fillRect(TECLADO, y, W - TECLADO, fila);
    c.fillStyle = pc === 0 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.05)';
    c.fillRect(TECLADO, y + fila - 1, W - TECLADO, 1);
  }
  c.fillStyle = 'rgba(10,6,20,.6)'; c.fillRect(0, 0, TECLADO, H);
  for (let m = lo; m <= hi; m++) dibujarTecla(c, m, yDe(m) - fila / 2, fila, TECLADO);
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(TECLADO - 1, 0, 1, H);
  return fondoCache;
}
const octava = (m) => Math.floor(Math.round(m) / 12) - 1;

function dibujar() {
  requestAnimationFrame(dibujar);
  if ($('#escenario').hidden || !analisis || !puntaje) return;
  const dpr = window.devicePixelRatio || 1;
  const W = lienzo.clientWidth, H = lienzo.clientHeight;
  if (lienzo.width !== Math.round(W * dpr) || lienzo.height !== Math.round(H * dpr)) { lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  dibujarLetra();

  const t = tiempoCancion();
  const TECLADO = 84;                                   // teclado de piano a la izquierda
  const xAhora = TECLADO + (W - TECLADO) * 0.24, pxSeg = (W - xAhora) / 4.5;   // velocidad constante, notas anchas
  const xDe = (s) => xAhora + (s - t) * pxSeg;
  const arriba = 58, abajo = 56;   // abajo queda lugar para el cartel de "Te escucho"
  const filas = hi - lo + 1;
  const fila = (H - arriba - abajo) / filas;            // cada medio tono, siempre la misma altura
  const yDe = (m) => H - abajo - (limitar(m, lo - 0.5, hi + 0.5) - lo + 0.5) * fila;
  const alto = Math.max(10, fila * 0.86);
  const actual = puntaje.notas.find((n) => n.a - 0.05 <= t && t < n.b);
  const objetivoAhora = actual ? actual.m + tono : null;

  g.drawImage(fondoFijo(W, H, dpr, TECLADO, yDe, fila), 0, 0, W, H);
  if (objetivoAhora != null) { g.fillStyle = 'rgba(255,77,157,.07)'; g.fillRect(TECLADO, yDe(Math.round(objetivoAhora)) - fila / 2, W - TECLADO, fila); }
  // zona pasada levemente más oscura
  const sombra = g.createLinearGradient(TECLADO, 0, xAhora, 0);
  sombra.addColorStop(0, 'rgba(10,6,20,.55)'); sombra.addColorStop(1, 'rgba(10,6,20,0)');
  g.fillStyle = sombra; g.fillRect(TECLADO, 0, xAhora - TECLADO, H);

  g.save(); g.beginPath(); g.rect(TECLADO, 0, W - TECLADO, H); g.clip();

  // segunda voz (de fondo, violeta punteada)
  const ns2 = cancion?.ejercicio ? analisis.notas2 : (modoSegunda !== 'no' ? notasSegunda : null);
  if (ns2) {
    const desplazar = cancion?.ejercicio ? tono : 0;
    for (const [a, b, m] of ns2) {
      const x0 = xDe(a), x1 = xDe(b);
      if (x1 < TECLADO - 10) continue;
      if (x0 > W + 10) break;
      const y = yDe(m + desplazar) - alto * 0.38;
      redondeado(x0, y, Math.max(8, x1 - x0 - 2), alto * 0.76, alto * 0.3);
      g.fillStyle = 'rgba(168,130,255,.14)'; g.fill();
      g.strokeStyle = 'rgba(168,130,255,.5)'; g.lineWidth = 1; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]);
    }
  }

  // notas de la melodía + líneas que muestran si la próxima sube, baja o se mantiene
  const ns = puntaje.notas;
  const grad = g.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#ff4d9d'); grad.addColorStop(1, '#ffb054');
  let inicio = Math.max(0, puntaje.i - 30);
  for (let k = inicio; k < ns.length; k++) {
    const n = ns[k], sig = ns[k + 1];
    const x0 = xDe(n.a), x1 = xDe(n.b);
    if (x0 > W + 10) break;
    if (sig && x1 < W + 10 && sig.a - n.b < 0.9) {
      const xs = xDe(sig.a), y0 = yDe(n.m + tono), y1 = yDe(sig.m + tono);
      if (xs > TECLADO) {
        g.strokeStyle = sig.m > n.m ? 'rgba(62,230,160,.85)' : sig.m < n.m ? 'rgba(255,176,84,.85)' : 'rgba(255,255,255,.4)';
        g.lineWidth = 3.5; g.setLineDash(sig.m === n.m ? [4, 5] : []);
        g.beginPath(); g.moveTo(x1 - 4, y0);
        const xm = (x1 + xs) / 2;
        g.bezierCurveTo(xm, y0, xm, y1, xs + 4, y1); g.stroke(); g.setLineDash([]);
      }
    }
  }
  for (let k = inicio; k < ns.length; k++) {
    const n = ns[k];
    const x0 = xDe(n.a), x1 = xDe(n.b);
    if (x1 < TECLADO - 10) continue;
    if (x0 > W + 10) break;
    const y = yDe(n.m + tono) - alto / 2, w = Math.max(10, x1 - x0 - 2);
    const activa = n === actual;
    redondeado(x0, y, w, alto, Math.min(8, alto / 2));
    g.fillStyle = n.res === 'mal' ? 'rgba(255,107,122,.12)' : activa ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.13)';
    g.fill();
    g.lineWidth = activa ? 2.2 : 1.2;
    g.strokeStyle = n.res === 'perfecta' ? 'rgba(255,209,102,.9)' : n.res === 'mal' ? 'rgba(255,107,122,.5)' : activa ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.38)';
    if (activa) { const lw = g.lineWidth, ss = g.strokeStyle; g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke(); g.lineWidth = lw; g.strokeStyle = ss; }   // brillo sin sombras (las sombras traban)
    g.stroke();
    if (n.relleno.length) {
      g.save(); redondeado(x0, y, w, alto, Math.min(8, alto / 2)); g.clip();
      g.fillStyle = n.res === 'perfecta' ? '#ffd166' : grad;
      for (const [a, b] of n.relleno) g.fillRect(xDe(a), y, Math.max(2, xDe(b) - xDe(a) + 1), alto);
      g.restore();
    }
    // nombre de la nota y flecha (sube / baja respecto de la anterior)
    const prev = ns[k - 1];
    const flecha = prev && n.a - prev.b < 1.5 ? (n.m > prev.m ? '↑' : n.m < prev.m ? '↓' : '') : '';
    const texto = `${flecha}${flecha ? ' ' : ''}${nombreNotaLargo(n.m + tono)}`;
    const fuente = Math.round(limitar(alto * 0.62, 13, 19));
    g.font = `800 ${fuente}px Inter, system-ui, sans-serif`;
    g.textBaseline = 'middle';
    const anchoTexto = g.measureText(texto).width;
    const colorFlecha = flecha === '↑' ? '#3ee6a0' : flecha === '↓' ? '#ffb054' : 'rgba(255,255,255,.9)';
    if (w > anchoTexto + 14) {                         // entra adentro de la barra
      g.textAlign = 'left';
      if (flecha) { g.fillStyle = colorFlecha; g.fillText(flecha, x0 + 8, y + alto / 2 + 1); }
      g.fillStyle = activa ? '#fff' : 'rgba(255,255,255,.8)';
      g.fillText(nombreNotaLargo(n.m + tono), x0 + 8 + (flecha ? g.measureText(flecha + ' ').width : 0), y + alto / 2 + 1);
    } else {                                           // nota cortita: el nombre arriba, en un cartelito
      const tx = x0 + w / 2, ty = y - fuente * 0.75 - 3;
      g.fillStyle = 'rgba(12,8,26,.78)';
      redondeado(tx - anchoTexto / 2 - 6, ty - fuente * 0.65, anchoTexto + 12, fuente * 1.3, 6); g.fill();
      g.textAlign = 'center';
      g.fillStyle = flecha ? colorFlecha : 'rgba(255,255,255,.85)';
      g.fillText(texto, tx, ty + 1);
    }
  }

  // línea de "ahora"
  const lg = g.createLinearGradient(0, 0, 0, H);
  lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.6)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg; g.fillRect(xAhora - 1, 0, 2, H);

  // tu voz: una estela celeste en la altura exacta que cantás
  g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  let previa = null;
  for (const [s2, m] of trazo) {
    if (m == null || m < lo - 0.5 || m > hi + 0.5) { previa = null; continue; }
    const x = xDe(s2), y = yDe(m);
    if (previa == null || Math.abs(m - previa) > 3.5) g.moveTo(x, y); else g.lineTo(x, y);
    previa = m;
  }
  g.strokeStyle = 'rgba(73,227,255,.22)'; g.lineWidth = 11; g.stroke();     // halo
  g.strokeStyle = '#49e3ff'; g.lineWidth = 4; g.stroke();
  if (vozAhora != null) {
    const y = yDe(vozAhora);
    g.beginPath(); g.arc(xAhora, y, 18, 0, Math.PI * 2); g.fillStyle = 'rgba(73,227,255,.22)'; g.fill();
    g.beginPath(); g.arc(xAhora, y, 10, 0, Math.PI * 2);
    g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(xAhora, y, 4, 0, Math.PI * 2); g.fillStyle = '#49e3ff'; g.fill();
  }

  // carteles de cada nota juzgada
  const ahora = performance.now() / 1000;
  popups = popups.filter((p) => ahora - p.t0 < 1.1);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '800 18px Inter, system-ui, sans-serif';
  for (const p of popups) {
    if (p.tipo === 'saltada') continue;
    const k = (ahora - p.t0) / 1.1;
    g.globalAlpha = 1 - k;
    g.fillStyle = COLORES[p.tipo];
    const texto = TEXTOS[p.tipo] + (p.extra === 'tarde' ? ' · tarde' : p.extra === 'antes' ? ' · antes' : '');
    g.fillText(texto, limitar(xDe(p.nota.b), TECLADO + 60, W - 60), Math.max(24, yDe(p.nota.m + tono) - alto - 6 - k * 26));
  }
  g.globalAlpha = 1;
  g.restore();

  // teclado: solo se repintan las dos teclas marcadas (la que va y la que cantás)
  const cantada = vozAhora != null ? Math.round(vozAhora) : null;
  if (objetivoAhora != null && Math.round(objetivoAhora) >= lo && Math.round(objetivoAhora) <= hi) { const m = Math.round(objetivoAhora); g.clearRect(0, yDe(m) - fila / 2, TECLADO - 1, fila); g.fillStyle = 'rgba(10,6,20,.6)'; g.fillRect(0, yDe(m) - fila / 2, TECLADO - 1, fila); dibujarTecla(g, m, yDe(m) - fila / 2, fila, TECLADO, '#ff4d9d'); }
  if (cantada != null && cantada >= lo && cantada <= hi) { g.clearRect(0, yDe(cantada) - fila / 2, TECLADO - 1, fila); g.fillStyle = 'rgba(10,6,20,.6)'; g.fillRect(0, yDe(cantada) - fila / 2, TECLADO - 1, fila); dibujarTecla(g, cantada, yDe(cantada) - fila / 2, fila, TECLADO, '#49e3ff'); }
}
requestAnimationFrame(dibujar);

cargarLista();
if (localStorage.getItem('canto-pestana') === 'ejercicios') document.querySelector('.pestanas [data-v=ejercicios]').click(); else dibujarEjercicios();
