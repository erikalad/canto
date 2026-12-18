// Detección de tono en el navegador (algoritmo YIN) y utilidades de notas.

export function detectarTono(buf, sr, { fmin = 70, fmax = 1100, umbral = 0.15 } = {}) {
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
