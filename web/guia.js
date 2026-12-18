// El "entrenador": compara lo que canta la persona con la voz original y
// decide cuánto subir la voz guía.
import { diferenciaOctava } from './afinacion.js';

const EXIGENCIA = { facil: 0.85, normal: 0.6, exigente: 0.4 }; // medios tonos

export class Entrenador {
  constructor(analisis, opciones = {}) {
    this.a = analisis;
    this.paso = analisis.paso;
    this.notas = analisis.nota;
    this.vol = analisis.volumen;
    this.inicios = analisis.inicios || [];
    this.tono = 0;
    this.opc = { exigencia: 'normal', parlantes: false, ...opciones };
    this.reiniciar();
  }

  reiniciar() {
    this.perdida = 0;          // 0 = va bien, 1 = perdida
    this.guia = 0;             // 0..1 nivel de la voz guía
    this.sostener = 0;         // segundos que la guía se queda arriba
    this.silencioConVoz = 0;   // segundos callada cuando el artista canta
    this.cantandoSinVoz = 0;   // segundos cantando cuando el artista no canta
    this.callada = 1;
    this.ultimaNota = null;
    this.desfases = [];        // diferencias de tiempo en los comienzos de nota
    this.historial = [];       // [t, objetivo, error] para sugerir tonalidad
    this.ultimaSugerencia = -999;
    this.rechazos = 0;
    this.stats = { comparados: 0, afinados: 0, ayudas: 0 };
    this.guiaSubida = false;
  }

  setTono(n) { this.tono = n; this.historial = []; }
  setOpciones(o) { Object.assign(this.opc, o); }
  get tolerancia() { return EXIGENCIA[this.opc.exigencia] ?? 0.6; }

  objetivo(t) {
    const i = Math.round(t / this.paso);
    if (i < 0 || i >= this.notas.length) return null;
    const m = this.notas[i];
    return m == null ? null : m + this.tono;
  }

  artistaCanta(t0, t1) {
    const a = Math.max(0, Math.floor(t0 / this.paso));
    const b = Math.min(this.notas.length - 1, Math.ceil(t1 / this.paso));
    for (let i = a; i <= b; i++) if (this.notas[i] != null) return true;
    return false;
  }

  // Mejor coincidencia en una ventana corta (la gente reacciona con un poquito de demora).
  mejorError(midi, t) {
    let mejor = null, objetivoMejor = null;
    for (let dt = -0.4; dt <= 0.15; dt += this.paso) {
      const o = this.objetivo(t + dt);
      if (o == null) continue;
      const e = diferenciaOctava(midi, o);
      if (mejor == null || Math.abs(e) < Math.abs(mejor)) { mejor = e; objetivoMejor = o; }
    }
    return mejor == null ? null : { error: mejor, objetivo: objetivoMejor };
  }

  inicioCercano(t) {
    let mejor = null;
    for (const s of this.inicios) {
      const d = t - s;
      if (Math.abs(d) <= 0.45 && (mejor == null || Math.abs(d) < Math.abs(mejor))) mejor = d;
      if (s > t + 0.5) break;
    }
    return mejor;
  }

  // t: segundo de la canción (ya corregido por la demora del audio)
  // dt: segundos desde el último paso
  // voz: { midi: número o null, canta: bool }
  actualizar(t, dt, voz) {
    const tol = this.tolerancia;
    const canta = voz.canta && voz.midi != null;
    const artista = this.artistaCanta(t - 0.3, t + 0.1);
    let malo = null;   // 0 = bien, 1 = muy mal, null = no hay con qué comparar
    let estado = 'espera';
    let error = null, objetivo = null;

    // --- comienzos de nota (ritmo)
    let nuevaNota = false;
    if (canta) {
      if (this.callada >= 0.1) nuevaNota = true;
      else if (this.ultimaNota != null && Math.abs(voz.midi - this.ultimaNota) > 1.5) nuevaNota = true;
      this.ultimaNota = voz.midi;
      this.callada = 0;
    } else {
      this.callada += dt;
    }
    if (nuevaNota) {
      const d = this.inicioCercano(t);
      if (d != null) {
        this.desfases.push(d);
        if (this.desfases.length > 6) this.desfases.shift();
      }
    }

    if (canta && artista) {
      const r = this.mejorError(voz.midi, t);
      if (r) {
        error = r.error; objetivo = r.objetivo;
        const abs = Math.abs(error);
        malo = Math.max(0, Math.min(1, (abs - tol) / 1.2));
        estado = abs <= tol ? 'bien' : error < 0 ? 'arriba' : 'abajo';
        this.stats.comparados++;
        if (abs <= tol) this.stats.afinados++;
        const actual = this.objetivo(t);
        if (actual != null) this.historial.push([t, actual, error]);
      }
      this.silencioConVoz = 0;
      this.cantandoSinVoz = 0;
    } else if (!canta && artista) {
      this.silencioConVoz += dt;
      this.cantandoSinVoz = 0;
      if (this.silencioConVoz > 0.7) { malo = 1; estado = 'entra'; }
      else estado = 'espera';
      const o = this.objetivo(t);
      if (o != null) this.historial.push([t, o, null]);
    } else if (canta && !artista) {
      this.silencioConVoz = 0;
      this.cantandoSinVoz += dt;
      // Con parlantes el micrófono escucha la música: no lo tomamos como error.
      if (!this.opc.parlantes && this.cantandoSinVoz > 0.8) { malo = 0.7; estado = 'fuera'; }
    } else {
      this.silencioConVoz = 0;
      this.cantandoSinVoz = 0;
    }

    // --- ritmo: si las notas empiezan siempre antes o después
    let ritmo = null;
    if (this.desfases.length >= 4) {
      const ord = [...this.desfases].sort((a, b) => a - b);
      const med = ord[Math.floor(ord.length / 2)];
      if (med > 0.22) ritmo = 'atrasada';
      else if (med < -0.22) ritmo = 'adelantada';
      if (ritmo && malo != null) malo = Math.max(malo, 0.6);
      if (ritmo && (estado === 'bien' || estado === 'espera')) estado = ritmo;
    }

    // --- "qué tan perdida está", sube rápido y baja despacio
    if (malo != null) {
      const k = malo > this.perdida ? 1 - Math.exp(-dt / 0.35) : 1 - Math.exp(-dt / 1.4);
      this.perdida += (malo - this.perdida) * k;
    } else {
      this.perdida *= Math.exp(-dt / 4);
    }

    // --- nivel de la voz guía
    const umbralSubir = 0.45, umbralBajar = 0.2;
    if (this.perdida > umbralSubir) {
      if (!this.guiaSubida) { this.stats.ayudas++; this.guiaSubida = true; }
      this.guia = Math.min(1, this.guia + dt * 2.5);   // en ~0,4 s llega arriba
      this.sostener = 1.5;
    } else if (this.sostener > 0) {
      this.sostener -= dt;
    } else if (this.perdida < umbralBajar) {
      this.guia = Math.max(0, this.guia - dt / 6);     // tarda ~6 s en irse del todo
      if (this.guia === 0) this.guiaSubida = false;
    }

    // --- historial para la sugerencia de tonalidad (últimos 40 s)
    while (this.historial.length && this.historial[0][0] < t - 40) this.historial.shift();
    const sugerencia = this.sugerirTono(t);

    return { guia: this.guia, perdida: this.perdida, estado, error, objetivo, sugerencia, ritmo };
  }

  // Si las notas altas cuestan (se canta abajo o no se llega), sugiere bajar.
  // Si las bajas cuestan, sugiere subir.
  sugerirTono(t) {
    if (t - this.ultimaSugerencia < 45 + this.rechazos * 30) return null;
    if (this.historial.length < 200) return null;
    const [lo, hi] = this.a.rango;
    const alto = hi + this.tono - 1.5, bajo = lo + this.tono + 1.5;
    const errAlto = [], errBajo = [], errMedio = [];
    let faltaAlto = 0, totAlto = 0, faltaBajo = 0, totBajo = 0;
    for (const [, o, e] of this.historial) {
      if (o >= alto) { totAlto++; if (e == null) faltaAlto++; else errAlto.push(e); }
      else if (o <= bajo) { totBajo++; if (e == null) faltaBajo++; else errBajo.push(e); }
      else if (e != null) errMedio.push(e);
    }
    const med = (v) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
    const mAlto = med(errAlto), mMedio = med(errMedio), mBajo = med(errBajo);
    const tol = this.tolerancia;
    if (totAlto >= 40 && mMedio > -tol) {
      const noLlega = errAlto.length >= 20 && mAlto < -tol - 0.2;
      const seCalla = faltaAlto / totAlto > 0.6 && errMedio.length > 50;
      if (noLlega || seCalla) {
        const n = noLlega ? Math.min(4, Math.max(1, Math.round(-mAlto))) : 2;
        if (this.tono - n >= -7) { this.ultimaSugerencia = t; return { semitonos: -n, motivo: 'altas' }; }
      }
    }
    if (totBajo >= 40 && mMedio < tol) {
      const noLlega = errBajo.length >= 20 && mBajo > tol + 0.2;
      if (noLlega) {
        const n = Math.min(4, Math.max(1, Math.round(mBajo)));
        if (this.tono + n <= 7) { this.ultimaSugerencia = t; return { semitonos: n, motivo: 'bajas' }; }
      }
    }
    return null;
  }

  rechazarSugerencia() { this.rechazos++; }
}

// Puntaje por nota, como en los juegos de karaoke: cada barra se marca como
// perfecta, bien o fallada según cuánto tiempo estuviste en la nota.
export class Puntaje {
  constructor(notas) {
    this.notas = (notas || []).map(([a, b, m]) => ({ a, b, m, total: 0, hit: 0, res: null, relleno: [], primero: null, antes: false }));
    this.tono = 0;
    this.reiniciar(0);
  }

  reiniciar(desde = 0) {
    for (const n of this.notas) {
      if (n.b > desde) { n.total = 0; n.hit = 0; n.res = null; n.relleno = []; n.primero = null; n.antes = false; }
    }
    this.racha = 0;
    this.mejorRacha = this.mejorRacha || 0;
    this.i = Math.max(0, this.notas.findIndex((n) => n.b > desde));
    if (this.i < 0) this.i = this.notas.length;
    this.recontar();
  }

  recontar() {
    this.ok = 0; this.mal = 0; this.perfectas = 0;
    for (const n of this.notas) {
      if (n.res === 'perfecta' || n.res === 'bien') this.ok++;
      if (n.res === 'perfecta') this.perfectas++;
      if (n.res === 'mal') this.mal++;
    }
  }

  get porcentaje() { const t = this.ok + this.mal; return t ? Math.round((100 * this.ok) / t) : null; }

  // Devuelve las notas que se acaban de juzgar.
  actualizar(t, dt, voz, tol) {
    const eventos = [];
    const N = this.notas;
    while (this.i < N.length && N[this.i].b + 0.4 < t) {
      const n = N[this.i];
      if (n.res == null) {
        const largo = n.b - n.a;
        if (n.total >= 0.6 * largo) {
          const r = n.hit / Math.max(n.total, 0.05);
          n.res = r >= 0.8 ? 'perfecta' : r >= 0.45 ? 'bien' : 'mal';
          if (n.res === 'mal') this.racha = 0; else { this.racha++; this.mejorRacha = Math.max(this.mejorRacha, this.racha); }
          const tarde = n.res !== 'mal' && n.primero != null && n.primero - n.a > 0.3 && n.b - n.a > 0.5;
          eventos.push({ tipo: n.res, nota: n, tarde, temprano: n.antes });
        } else n.res = 'saltada';
      }
      this.i++;
    }
    for (let k = this.i; k < N.length && N[k].a - 0.2 <= t; k++) {
      const n = N[k];
      if (n.a <= t && t < n.b) n.total += dt;
    }
    if (voz.canta && voz.midi != null) {
      // la nota que suena ahora, y la de hace un instante (la gente reacciona un poquito tarde)
      const candidatas = [];
      for (let k = Math.max(0, this.i - 1); k < N.length && N[k].a <= t + 0.05; k++) {
        const n = N[k];
        if (!n.res && ((n.a - 0.08 <= t && t < n.b) || (n.a <= t - 0.2 && t - 0.2 < n.b))) candidatas.push(n);
      }
      // ¿ya está cantando la nota que viene antes de que empiece? (se adelantó)
      for (let k = this.i; k < N.length && N[k].a - 0.45 <= t; k++) {
        const n = N[k];
        if (t < n.a - 0.15 && !n.antes) {
          const prev = N[k - 1];
          const sigueAnterior = prev && t < prev.b + 0.05;
          const d = voz.midi - (n.m + this.tono), e = d - 12 * Math.round(d / 12);
          if (!sigueAnterior && Math.abs(e) <= tol) n.antes = true;
        }
      }
      for (const n of candidatas) {
        const d = voz.midi - (n.m + this.tono);
        const e = d - 12 * Math.round(d / 12);
        if (Math.abs(e) <= tol + 0.2) {
          if (n.primero == null) n.primero = t;
          n.hit = Math.min(n.hit + dt, Math.max(n.total, dt));
          const ta = Math.max(n.a, Math.min(t, n.b));
          const ult = n.relleno[n.relleno.length - 1];
          if (ult && ta - ult[1] < dt + 0.06) ult[1] = ta;
          else n.relleno.push([Math.max(n.a, ta - dt), ta]);
          break;
        }
      }
    }
    if (eventos.length) this.recontar();
    return eventos;
  }
}

// Ordena la melodía detectada para que se lea fácil: une pedacitos de la misma nota,
// absorbe notas cortitas (temblores de la voz) en la vecina y saca el ruido suelto.
// Entra y sale como [[inicio, fin, midi]] con alturas exactas en medios tonos.
export function limpiarNotas(notas, { corta = 0.16, hueco = 0.15, repetida = 0.08 } = {}) {
  let ns = notas.map(([a, b, m]) => [a, b, Math.round(m)]).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  // una nota que salta una octava respecto de las de alrededor casi siempre es un error de detección
  ns = ns.map((n, i) => {
    const cerca = ns.filter((o, j) => j !== i && Math.abs(o[0] - n[0]) < 4).map((o) => o[2]).sort((x, y) => x - y);
    if (cerca.length < 3) return n;
    const med = cerca[Math.floor(cerca.length / 2)];
    let m = n[2];
    while (m - med >= 10) m -= 12;
    while (med - m >= 10) m += 12;
    return [n[0], n[1], m];
  });
  const unirIguales = () => {
    const r = [];
    for (const n of ns) {
      const p = r[r.length - 1];
      if (p && p[2] === n[2] && n[0] - p[1] < repetida) p[1] = Math.max(p[1], n[1]);
      else r.push([...n]);
    }
    ns = r;
  };
  unirIguales();
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    let cambio = false;
    // un "rebote" corto entre dos notas iguales (60, 61, 60) es la misma nota
    for (let i = 1; i < ns.length - 1; i++) {
      const [p, n, s] = [ns[i - 1], ns[i], ns[i + 1]];
      if (p[2] === s[2] && Math.abs(n[2] - p[2]) <= 2 && n[1] - n[0] < 0.3 && n[0] - p[1] < hueco && s[0] - n[1] < hueco) {
        p[1] = s[1]; ns.splice(i, 2); i--; cambio = true;
      }
    }
    const r = [];
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i], d = n[1] - n[0];
      if (d >= corta) { r.push(n); continue; }
      const p = r[r.length - 1], s = ns[i + 1];
      const pegadaP = p && n[0] - p[1] < hueco && Math.abs(n[2] - p[2]) <= 2;
      const pegadaS = s && s[0] - n[1] < hueco && Math.abs(n[2] - s[2]) <= 2;
      if (pegadaP && (!pegadaS || p[1] - p[0] >= s[1] - s[0])) { p[1] = n[1]; cambio = true; }
      else if (pegadaS) { s[0] = n[0]; cambio = true; }
      else if (d >= corta * 0.75 && ((p && n[0] - p[1] < hueco) || (s && s[0] - n[1] < hueco))) r.push(n);   // salto real, cortito pero claro
      else cambio = true;                                                       // ruido suelto: afuera
    }
    ns = r;
    unirIguales();
    if (!cambio) break;
  }
  return ns;
}

// Nota más grave y más aguda de la melodía, sin contar notas sueltas rarísimas (cuenta el tiempo de cada nota).
export function rangoMelodia(notas, borde = 0.02) {
  const ns = (notas || []).filter(([a, b]) => b > a).map(([a, b, m]) => [Math.round(m), b - a]).sort((x, y) => x[0] - y[0]);
  if (!ns.length) return null;
  const total = ns.reduce((s, n) => s + n[1], 0);
  const cuantil = (q) => { let acc = 0; for (const [m, d] of ns) { acc += d; if (acc >= q * total) return m; } return ns[ns.length - 1][0]; };
  return { grave: cuantil(borde), aguda: cuantil(1 - borde) };
}

// Mira cómo te fue en la prueba de rango y dice cuántos medios tonos mover la canción.
// grave/aguda: { objetivo, muestras: [midi…] } con lo que cantaste mientras intentabas cada nota.
export function evaluarRango(grave, aguda, tol = 0.75, minimo = 12) {
  const medir = (p, cual) => {
    const ok = p.muestras.filter((m) => Math.abs(m - p.objetivo) <= tol).length;
    if (p.muestras.length < 8) return { llego: false, oido: false, falta: null };
    if (ok >= minimo) return { llego: true, oido: true, falta: 0 };
    const ord = [...p.muestras].sort((x, y) => x - y);
    const mejor = cual === 'grave' ? ord[Math.floor(ord.length * 0.1)] : ord[Math.floor(ord.length * 0.9)];
    const falta = cual === 'grave' ? mejor - p.objetivo : p.objetivo - mejor;
    return { llego: falta <= tol, oido: true, falta: Math.max(0, falta), mejor };
  };
  const g = medir(grave, 'grave'), a = medir(aguda, 'aguda');
  let semitonos = 0, caso;
  if (!g.oido || !a.oido) caso = 'sinOir';
  else if (g.llego && a.llego) caso = 'todo';
  else if (!a.llego && g.llego) { semitonos = -Math.ceil(a.falta - 0.25); caso = 'bajar'; }
  else if (!g.llego && a.llego) { semitonos = Math.ceil(g.falta - 0.25); caso = 'subir'; }
  else { semitonos = Math.round((g.falta - a.falta) / 2); caso = 'ancha'; }
  semitonos = Math.max(-7, Math.min(7, semitonos));
  return { grave: g, aguda: a, semitonos, caso };
}
