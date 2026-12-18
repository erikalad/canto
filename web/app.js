import { detectarTono, volumenDb, hzAMidi, nombreNota, diferenciaOctava } from './afinacion.js';
import { Entrenador } from './guia.js';

const $ = (s) => document.querySelector(s);
const api = async (ruta, opciones = {}) => {
  const r = await fetch(ruta, opciones);
  if (!r.ok) {
    let msj = 'Algo falló';
    try { msj = (await r.json()).detail || msj; } catch {}
    throw new Error(msj);
  }
  return r;
};
const mmss = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ------------------------------------------------------------ biblioteca
let canciones = [];
let temporizadorLista = null;

async function cargarLista() {
  try {
    canciones = await (await api('/api/canciones')).json();
  } catch { return programarLista(5000); }
  dibujarLista();
  const ocupada = canciones.some((c) => !['lista', 'error'].includes(c.estado));
  programarLista(ocupada ? 1500 : 10000);
}
function programarLista(ms) { clearTimeout(temporizadorLista); temporizadorLista = setTimeout(cargarLista, ms); }

const ETAPAS = {
  'en espera': 'En la fila…', 'bajando el audio': 'Bajando el audio', 'preparando': 'Preparando',
  'separando la voz': 'Separando la voz de la música', 'analizando tu guía': 'Estudiando la melodía',
  'guardando': 'Guardando', 'lista': 'Lista para cantar',
};

function dibujarLista() {
  const ul = $('#lista');
  ul.innerHTML = '';
  $('#vacia').hidden = canciones.length > 0;
  for (const c of canciones) {
    const li = document.createElement('li');
    const nombre = document.createElement('div');
    nombre.className = 'nombre';
    const t = document.createElement('strong');
    t.textContent = c.titulo;
    const e = document.createElement('div');
    e.className = 'estado' + (c.estado === 'error' ? ' error' : '');
    if (c.estado === 'error') e.textContent = c.error || 'Algo falló';
    else if (c.estado === 'lista') e.textContent = `${ETAPAS.lista} · ${mmss(c.duracion || 0)}`;
    else e.textContent = `${ETAPAS[c.estado] || c.estado}${c.progreso ? ` · ${c.progreso} %` : ''}`;
    nombre.append(t, e);
    if (!['lista', 'error'].includes(c.estado)) {
      const p = document.createElement('div'); p.className = 'progreso';
      const b = document.createElement('div'); b.style.width = `${c.progreso || 3}%`;
      p.append(b); nombre.append(p);
    }
    li.append(nombre);
    if (c.estado === 'lista') li.append(boton('Cantar', () => abrir(c), 'primario chico'));
    if (c.estado === 'error' && (c.origen || '').startsWith('http')) li.append(boton('Reintentar', () => reintentar(c), 'chico'));
    if (['lista', 'error'].includes(c.estado)) li.append(boton('Borrar', () => borrar(c), 'chico'));
    ul.append(li);
  }
}
function boton(texto, fn, clase) { const b = document.createElement('button'); b.textContent = texto; b.className = clase; b.onclick = fn; return b; }

async function reintentar(c) { await api(`/api/canciones/${c.id}/reintentar`, { method: 'POST' }); cargarLista(); }
async function borrar(c) {
  if (!confirm(`¿Borrar "${c.titulo}"?`)) return;
  await api(`/api/canciones/${c.id}`, { method: 'DELETE' });
  cargarLista();
}

function avisar(texto) { const p = $('#avisoAgregar'); p.textContent = texto || ''; p.hidden = !texto; }

$('#formLink').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  avisar('');
  try {
    await api('/api/canciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: $('#link').value }) });
    $('#link').value = '';
    cargarLista();
  } catch (e) { avisar(e.message); }
});
$('#archivo').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  if (!f) return;
  avisar('');
  const datos = new FormData(); datos.append('archivo', f);
  try { await api('/api/canciones/archivo', { method: 'POST', body: datos }); cargarLista(); }
  catch (e) { avisar(e.message); }
  ev.target.value = '';
});

// ------------------------------------------------------------ audio
let ctx = null, gMusica = null, gGuia = null;
let fuentes = null, inicioCtx = 0, posicionPausa = 0, sonando = false;
let buffers = null;     // { musica, voz } del tono actual
let cancion = null, analisis = null, entrenador = null, tono = 0;
let mic = null, analizador = null, muestraMic = null;
const cfg = { modo: 'auto', maxGuia: 0.8, volMusica: 0.85, parlantes: false, exigencia: 'normal', sensibilidad: 55 };

function asegurarAudio() {
  if (ctx) return;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  gMusica = ctx.createGain(); gMusica.gain.value = cfg.volMusica; gMusica.connect(ctx.destination);
  gGuia = ctx.createGain(); gGuia.gain.value = 0; gGuia.connect(ctx.destination);
}

async function cargarTono(n) {
  const [m, v] = await Promise.all(['musica', 'voz'].map(async (p) => {
    const datos = await (await api(`/api/canciones/${cancion.id}/audio/${p}/${n}`)).arrayBuffer();
    return ctx.decodeAudioData(datos);
  }));
  return { musica: m, voz: v };
}

function posicion() { return sonando ? posicionPausa + (ctx.currentTime - inicioCtx) : posicionPausa; }

function arrancar(desde) {
  pararFuentes();
  const dur = buffers.musica.duration;
  if (desde >= dur - 0.2) desde = 0;
  const m = ctx.createBufferSource(); m.buffer = buffers.musica; m.connect(gMusica);
  const v = ctx.createBufferSource(); v.buffer = buffers.voz; v.connect(gGuia);
  const cuando = ctx.currentTime + 0.05;
  m.start(cuando, desde); v.start(cuando, desde);
  m.onended = () => { if (fuentes && fuentes.m === m && sonando && posicion() >= dur - 0.3) terminar(); };
  fuentes = { m, v };
  inicioCtx = cuando; posicionPausa = desde; sonando = true;
  $('#play').textContent = '⏸';
}
function pararFuentes() {
  if (!fuentes) return;
  try { fuentes.m.stop(); fuentes.v.stop(); } catch {}
  fuentes = null;
}
function pausar() {
  posicionPausa = posicion();
  sonando = false; pararFuentes();
  $('#play').textContent = '▶';
  mostrarMensaje('En pausa', '');
}
function terminar() {
  sonando = false; pararFuentes(); posicionPausa = 0;
  $('#play').textContent = '▶';
  const s = entrenador.stats;
  const pct = s.comparados ? Math.round((100 * s.afinados) / s.comparados) : null;
  mostrarMensaje('¡Terminaste! 👏', 'bien');
  $('#resumen').textContent = pct == null ? '' :
    `Afinación: ${pct} % del tiempo en la nota. La voz guía te acompañó ${s.ayudas} ${s.ayudas === 1 ? 'vez' : 'veces'}.`;
}

async function abrirMicrofono() {
  if (mic) { mic.getTracks().forEach((t) => t.stop()); mic = null; }
  try {
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: cfg.parlantes, noiseSuppression: false, autoGainControl: false },
    });
  } catch {
    mostrarMensaje('Necesito permiso para usar el micrófono', 'mal');
    return false;
  }
  const src = ctx.createMediaStreamSource(mic);
  analizador = ctx.createAnalyser();
  analizador.fftSize = 2048;
  src.connect(analizador);
  muestraMic = new Float32Array(analizador.fftSize);
  return true;
}

// ------------------------------------------------------------ escenario
async function abrir(c) {
  asegurarAudio();
  if (ctx.state === 'suspended') await ctx.resume();
  cancion = c; tono = 0; posicionPausa = 0; sonando = false; pararFuentes();
  $('#biblioteca').hidden = true; $('#agregar').hidden = true; $('#escenario').hidden = false;
  $('#titulo').textContent = c.titulo;
  $('#resumen').textContent = '';
  $('#sugerencia').hidden = true;
  mostrarMensaje('Cargando la canción…', '');
  $('#play').disabled = true;
  try {
    analisis = await (await api(`/api/canciones/${c.id}/analisis`)).json();
    buffers = await cargarTono(0);
  } catch (e) { mostrarMensaje('No pude cargar la canción: ' + e.message, 'mal'); return; }
  entrenador = new Entrenador(analisis, { exigencia: cfg.exigencia, parlantes: cfg.parlantes });
  trazo = [];
  actualizarTono();
  $('#total').textContent = mmss(buffers.musica.duration);
  $('#play').disabled = false;
  mostrarMensaje('Tocá ▶ para empezar', '');
}

$('#cerrar').onclick = () => {
  if (sonando) pausar();
  $('#escenario').hidden = true; $('#biblioteca').hidden = false; $('#agregar').hidden = false;
  buffers = null; cancion = null;
  cargarLista();
};

$('#play').onclick = async () => {
  if (!buffers) return;
  if (ctx.state === 'suspended') await ctx.resume();
  if (sonando) return pausar();
  if (!analizador && !(await abrirMicrofono())) return;
  $('#resumen').textContent = '';
  if (posicionPausa === 0) entrenador.reiniciar();
  arrancar(posicionPausa);
};
$('#atras').onclick = () => { if (!buffers) return; const p = Math.max(0, posicion() - 10); sonando ? arrancar(p) : (posicionPausa = p); };
$('#barra').addEventListener('input', (e) => {
  if (!buffers) return;
  const p = (e.target.value / 1000) * buffers.musica.duration;
  sonando ? arrancar(p) : (posicionPausa = p);
});
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !$('#escenario').hidden && e.target.tagName !== 'INPUT') { e.preventDefault(); $('#play').click(); }
});

// ------------------------------------------------------------ tonalidad
function textoTono(n) {
  if (n === 0) return 'Original';
  const a = Math.abs(n);
  return `${n > 0 ? '+' : '−'}${a} ${a === 1 ? 'medio tono' : 'medios tonos'}`;
}
function actualizarTono() {
  $('#tono').textContent = textoTono(tono);
  $('#tonoOriginal').hidden = tono === 0;
  $('#bajarTono').disabled = tono <= -7; $('#subirTono').disabled = tono >= 7;
}
let cambiandoTono = false;
async function cambiarTono(n) {
  if (!buffers || cambiandoTono || n === tono || n < -7 || n > 7) return;
  cambiandoTono = true;
  ['#bajarTono', '#subirTono', '#tonoOriginal'].forEach((s) => ($(s).disabled = true));
  const estabaSonando = sonando;
  const pos = posicion();
  if (estabaSonando) pausar();
  mostrarMensaje(`Pasando a ${textoTono(n).toLowerCase()}… la primera vez tarda unos segundos`, '');
  try {
    const nuevos = await cargarTono(n);
    buffers = nuevos; tono = n;
    entrenador.setTono(n);
    trazo = [];
    mostrarMensaje(`Listo: ${textoTono(n).toLowerCase()}`, 'bien');
    if (estabaSonando) arrancar(pos);
  } catch (e) {
    mostrarMensaje('No pude cambiar el tono: ' + e.message, 'mal');
    if (estabaSonando) arrancar(pos);
  }
  cambiandoTono = false;
  $('#tonoOriginal').disabled = false;
  actualizarTono();
}
$('#bajarTono').onclick = () => cambiarTono(tono - 1);
$('#subirTono').onclick = () => cambiarTono(tono + 1);
$('#tonoOriginal').onclick = () => cambiarTono(0);

let sugerenciaActual = null;
function mostrarSugerencia(s) {
  sugerenciaActual = s;
  const n = Math.abs(s.semitonos);
  const cuanto = `${n} ${n === 1 ? 'medio tono' : 'medios tonos'}`;
  $('#textoSugerencia').textContent = s.motivo === 'altas'
    ? `Las notas más altas te están costando. ¿Probamos ${cuanto} más abajo?`
    : `Las notas más bajas te están costando. ¿Probamos ${cuanto} más arriba?`;
  $('#aceptarSugerencia').textContent = s.semitonos < 0 ? `Bajar ${cuanto}` : `Subir ${cuanto}`;
  $('#sugerencia').hidden = false;
}
$('#aceptarSugerencia').onclick = () => { $('#sugerencia').hidden = true; if (sugerenciaActual) cambiarTono(Math.max(-7, Math.min(7, tono + sugerenciaActual.semitonos))); };
$('#rechazarSugerencia').onclick = () => { $('#sugerencia').hidden = true; entrenador?.rechazarSugerencia(); };

// ------------------------------------------------------------ ajustes
function segmentado(id, fn) {
  $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $(id).querySelectorAll('button').forEach((x) => x.classList.toggle('activo', x === b));
    fn(b.dataset.v);
  });
}
segmentado('#modoGuia', (v) => (cfg.modo = v));
segmentado('#exigencia', (v) => { cfg.exigencia = v; entrenador?.setOpciones({ exigencia: v }); });
segmentado('#salida', async (v) => {
  cfg.parlantes = v === 'parlantes';
  entrenador?.setOpciones({ parlantes: cfg.parlantes });
  if (analizador) await abrirMicrofono();   // con parlantes activamos el cancelador de eco
});
$('#maxGuia').oninput = (e) => (cfg.maxGuia = e.target.value / 100);
$('#volMusica').oninput = (e) => { cfg.volMusica = e.target.value / 100; if (gMusica) gMusica.gain.setTargetAtTime(cfg.volMusica, ctx.currentTime, 0.05); };
$('#sensibilidad').oninput = (e) => (cfg.sensibilidad = +e.target.value);
const umbralDb = () => -72 + (100 - cfg.sensibilidad) * 0.5;

// ------------------------------------------------------------ escuchar y comparar
const MENSAJES = {
  bien: ['¡Muy bien! 🎯', 'bien'],
  arriba: ['Un poquito más arriba ↑', 'mal'],
  abajo: ['Un poquito más abajo ↓', 'mal'],
  entra: ['¡Entrá! Ahora va la voz 🎶', 'mal'],
  fuera: ['Acá no va voz, esperá', 'mal'],
  adelantada: ['Vas un poquito antes del tiempo, esperá', 'mal'],
  atrasada: ['Vas un poquito después del tiempo, entrá antes', 'mal'],
};
let ultimoMensaje = '';
function mostrarMensaje(texto, clase) {
  if (texto === ultimoMensaje) return;
  ultimoMensaje = texto;
  const m = $('#mensaje'); m.textContent = texto; m.className = 'mensaje ' + (clase || '');
}

let trazo = [];      // [t, midi, bien]
let ultimoPaso = 0, historialMidi = [], vozActual = null, ultimoResultado = null;
let mensajeHasta = 0;

function escuchar() {
  if (!analizador || !ctx) return { midi: null, canta: false, db: -100 };
  analizador.getFloatTimeDomainData(muestraMic);
  const db = volumenDb(muestraMic);
  let midi = null;
  if (db > umbralDb()) {
    const { hz } = detectarTono(muestraMic, ctx.sampleRate);
    if (hz > 70 && hz < 1100) midi = hzAMidi(hz);
  }
  historialMidi.push(midi);
  if (historialMidi.length > 3) historialMidi.shift();
  const validos = historialMidi.filter((m) => m != null).sort((a, b) => a - b);
  const suave = midi == null ? null : validos[Math.floor(validos.length / 2)];
  return { midi: suave, canta: suave != null, db };
}

function bucle() {
  const ahora = performance.now() / 1000;
  const dt = Math.min(0.2, ahora - (ultimoPaso || ahora));
  ultimoPaso = ahora;
  const voz = escuchar();
  // nivel del micrófono
  $('#nivelMic').style.width = `${Math.max(0, Math.min(100, (voz.db + 80) * 1.25))}%`;
  $('#umbralMic').style.left = `${Math.max(0, Math.min(100, (umbralDb() + 80) * 1.25))}%`;

  if (sonando && entrenador && buffers) {
    // Lo que la persona escucha llega un poquito después de lo que se manda a los parlantes.
    const demora = (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.03;
    const t = posicion() - demora;
    const r = entrenador.actualizar(t, dt, voz);
    ultimoResultado = r;
    let guia = cfg.modo === 'siempre' ? 1 : cfg.modo === 'nunca' ? 0 : r.guia;
    gGuia.gain.setTargetAtTime(guia * cfg.maxGuia, ctx.currentTime, 0.08);
    $('#nivelGuia').style.width = `${guia * 100}%`;
    if (voz.canta) {
      const o = entrenador.objetivo(t);
      const bien = r.error != null && Math.abs(r.error) <= entrenador.tolerancia;
      // dibujamos la voz en la misma octava que la nota del artista
      const ref = o ?? r.objetivo;
      const m = ref == null ? voz.midi : ref + diferenciaOctava(voz.midi, ref);
      trazo.push([t, m, r.error == null ? null : bien]);
    }
    while (trazo.length && trazo[0][0] < t - 4) trazo.shift();
    if (ahora > mensajeHasta) {
      const [txt, clase] = MENSAJES[r.estado] || (guia > 0.3 && cfg.modo === 'auto' ? ['Te acompaño con la voz original 🎧', 'guia'] : ['🎵', '']);
      mostrarMensaje(txt, clase);
      mensajeHasta = ahora + 0.35;
    }
    if (r.sugerencia && cfg.modo !== 'nunca') mostrarSugerencia(r.sugerencia);
    $('#tiempo').textContent = mmss(posicion());
    $('#barra').value = Math.round((1000 * posicion()) / buffers.musica.duration);
  }
}
setInterval(bucle, 30);

// ------------------------------------------------------------ dibujo
const lienzo = $('#lienzo');
const g = lienzo.getContext('2d');
function dibujar() {
  requestAnimationFrame(dibujar);
  if ($('#escenario').hidden || !analisis) return;
  const dpr = window.devicePixelRatio || 1;
  const W = lienzo.clientWidth, H = lienzo.clientHeight;
  if (lienzo.width !== W * dpr) { lienzo.width = W * dpr; lienzo.height = H * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const demora = ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + 0.03 : 0;
  const t = posicion() - (sonando ? demora : 0);
  const antes = 3, despues = 5;
  const xDe = (s) => ((s - (t - antes)) / (antes + despues)) * W;
  const lo = Math.floor(analisis.rango[0] + tono - 4), hi = Math.ceil(analisis.rango[1] + tono + 4);
  const yDe = (m) => H - 16 - ((m - lo) / (hi - lo)) * (H - 32);

  // líneas de cada nota
  g.font = '11px system-ui'; g.fillStyle = '#6f6890';
  for (let m = lo; m <= hi; m++) {
    const y = yDe(m);
    const esDo = ((m % 12) + 12) % 12 === 0;
    g.strokeStyle = esDo ? '#3a3356' : '#221d33';
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    if (esDo || m === lo) g.fillText(nombreNota(m), 4, y - 2);
  }
  // notas del artista
  const paso = analisis.paso;
  const i0 = Math.max(0, Math.floor((t - antes) / paso)), i1 = Math.min(analisis.nota.length - 1, Math.ceil((t + despues) / paso));
  g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(255,111,168,.55)';
  g.beginPath();
  let abierto = false;
  for (let i = i0; i <= i1; i++) {
    const m = analisis.nota[i];
    if (m == null) { abierto = false; continue; }
    const x = xDe(i * paso), y = yDe(m + tono);
    if (!abierto) { g.moveTo(x, y); abierto = true; } else g.lineTo(x, y);
  }
  g.stroke();
  // ahora
  const xa = xDe(t);
  g.lineWidth = 2; g.strokeStyle = '#ffffff55';
  g.beginPath(); g.moveTo(xa, 0); g.lineTo(xa, H); g.stroke();
  // voz de quien canta
  for (const [s, m, bien] of trazo) {
    g.fillStyle = bien == null ? '#9d95b8' : bien ? '#4fd1a5' : '#ff8a5c';
    g.beginPath(); g.arc(xDe(s), yDe(m), 4, 0, Math.PI * 2); g.fill();
  }
  // voz guía activa
  const nivel = sonando && ultimoResultado ? (cfg.modo === 'auto' ? ultimoResultado.guia : cfg.modo === 'siempre' ? 1 : 0) : 0;
  if (nivel > 0.05) {
    g.fillStyle = `rgba(143,180,255,${0.12 * nivel})`;
    g.fillRect(0, 0, W, H);
  }
}
requestAnimationFrame(dibujar);

cargarLista();
