// Detección de tono en el navegador (algoritmo YIN) y utilidades de notas.

export function detectarTonoYIN(buf, sr, { fmin = 70, fmax = 1100, umbral = 0.15 } = {}) {
  const n = buf.length;
  const tauMax = Math.min(Math.floor(sr / fmin) + 2, Math.floor(n / 2));
  const tauMin = Math.max(2, Math.floor(sr / fmax));
  const w = n - tauMax;
  const d = new Float32Array(tauMax);
  for (let tau = 1; tau < tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) {
      const x = buf[i] - buf[i + tau];
      s += x * x;
    }
    d[tau] = s;
  }
  const c = new Float32Array(tauMax);
  c[0] = 1;
  let acum = 0;
  for (let tau = 1; tau < tauMax; tau++) {
    acum += d[tau];
    c[tau] = acum > 0 ? (d[tau] * tau) / acum : 1;
  }
  let tau = -1;
  for (let t = tauMin; t < tauMax; t++) {
    if (c[t] < umbral) {
      while (t + 1 < tauMax && c[t + 1] < c[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return { hz: 0, claridad: 0 };
  let mejor = tau;
  if (tau > 0 && tau < tauMax - 1) {
    const a = c[tau - 1], b = c[tau], e = c[tau + 1];
    const den = a - 2 * b + e;
    if (Math.abs(den) > 1e-9) mejor = tau + (0.5 * (a - e)) / den;
  }
  return { hz: sr / mejor, claridad: 1 - c[tau] };
}

export function volumenDb(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return 10 * Math.log10(s / buf.length + 1e-12);
}

export const hzAMidi = (hz) => 69 + 12 * Math.log2(hz / 440);

const NOMBRES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export function nombreNota(midi) {
  const m = Math.round(midi);
  return NOMBRES[((m % 12) + 12) % 12];
}

// Diferencia en medios tonos llevada a la octava más cercana (-6 a 6):
// si alguien canta una octava más abajo que el artista, cuenta como bien.
export function diferenciaOctava(cantado, objetivo) {
  const d = cantado - objetivo;
  return d - 12 * Math.round(d / 12);
}

// Método de McLeod (MPM), el mismo que usan muchas apps de afinación:
// más estable que YIN con voces suaves, con aire o con algo de música de fondo.
// Trabaja a ~16 kHz para ser liviano.
let _tmp = null;
export function detectarTono(buf, sr, { fmin = 65, fmax = 1100, k = 0.88, minClaridad = 0.6 } = {}) {
  const fac = Math.max(1, Math.round(sr / 16000));
  const srd = sr / fac;
  const n = Math.floor(buf.length / fac);
  if (!_tmp || _tmp.length !== n) _tmp = new Float32Array(n);
  const x = _tmp;
  let media = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < fac; j++) s += buf[i * fac + j];
    x[i] = s / fac; media += x[i];
  }
  media /= n;
  for (let i = 0; i < n; i++) x[i] -= media;
  const tauMax = Math.min(Math.floor(srd / fmin), Math.floor(n / 2));
  const tauMin = Math.max(2, Math.floor(srd / fmax));
  const nsdf = new Float32Array(tauMax + 1);
  for (let tau = 0; tau <= tauMax; tau++) {
    let r = 0, m = 0;
    for (let i = 0; i < n - tau; i++) { const a = x[i], b = x[i + tau]; r += a * b; m += a * a + b * b; }
    nsdf[tau] = m > 0 ? (2 * r) / m : 0;
  }
  // picos de cada lóbulo positivo
  const picos = [];
  let tau = 1;
  while (tau < tauMax && nsdf[tau] > 0) tau++;          // saltar el primer lóbulo
  while (tau < tauMax) {
    while (tau < tauMax && nsdf[tau] <= 0) tau++;
    let mejor = -1;
    while (tau < tauMax && nsdf[tau] > 0) { if (mejor < 0 || nsdf[tau] > nsdf[mejor]) mejor = tau; tau++; }
    if (mejor > 0 && mejor >= tauMin) picos.push(mejor);
  }
  if (!picos.length) return { hz: 0, claridad: 0 };
  let max = 0;
  for (const p of picos) max = Math.max(max, nsdf[p]);
  const elegido = picos.find((p) => nsdf[p] >= k * max);
  const a = nsdf[elegido - 1], b = nsdf[elegido], c = nsdf[elegido + 1] ?? b;
  const den = a - 2 * b + c;
  const desp = Math.abs(den) > 1e-9 ? (0.5 * (a - c)) / den : 0;
  const claridad = b - 0.25 * (a - c) * desp;
  if (claridad < minClaridad) return { hz: 0, claridad };
  return { hz: srd / (elegido + desp), claridad };
}

const NOTAS_LARGAS = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
export function nombreNotaLargo(midi) {
  const m = Math.round(midi);
  return NOTAS_LARGAS[((m % 12) + 12) % 12];
}

// Sigue la voz entre mediciones: corrige saltos de octava sueltos, rellena
// cortes de menos de 100 ms y suaviza con la mediana de las últimas 5.
export class SeguidorDeVoz {
  constructor() { this.hist = []; this.ultima = null; this.sinVoz = 0; }
  paso(midi, dt) {
    if (midi != null && this.ultima != null) {
      const d = midi - this.ultima;
      if (Math.abs(Math.abs(d) - 12) < 1.2 || Math.abs(Math.abs(d) - 24) < 1.2) midi -= 12 * Math.round(d / 12);
    }
    if (midi == null) {
      this.sinVoz += dt;
      if (this.sinVoz > 0.1) { this.hist = []; this.ultima = null; return null; }
      return this.ultima;                 // corte cortito: mantenemos la nota
    }
    this.sinVoz = 0;
    this.hist.push(midi); if (this.hist.length > 5) this.hist.shift();
    const o = [...this.hist].sort((a, b) => a - b);
    this.ultima = o[Math.floor(o.length / 2)];
    return this.ultima;
  }
}

// Nivel de ruido de fondo: el volumen más bajo de los últimos segundos.
export class PisoDeRuido {
  constructor(segundos = 4) { this.vals = []; this.max = Math.round(segundos * 33); this.piso = -60; }
  paso(db) {
    this.vals.push(db); if (this.vals.length > this.max) this.vals.shift();
    const o = [...this.vals].sort((a, b) => a - b);
    this.piso = o[Math.floor(o.length * 0.15)];
    return this.piso;
  }
}
