// Simula a alguien cantando en el micrófono (archivo .f32 mono 48 kHz) y
// corre la detección de tono + el entrenador como lo hace la página.
// Uso: node pruebas/simulacion.mjs analisis.json cantante.f32
import { readFileSync } from 'node:fs';
import { detectarTono, volumenDb, hzAMidi } from '../web/afinacion.js';
import { Entrenador } from '../web/guia.js';

const analisis = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const crudo = readFileSync(process.argv[3]);
const audio = new Float32Array(crudo.buffer, crudo.byteOffset, crudo.length / 4);
const sr = 48000, dt = 0.03, umbral = -72 + 45 * 0.5;
const e = new Entrenador(analisis);
const hist = [];
const salida = [];
for (let t = 0.05; t < audio.length / sr - 0.05; t += dt) {
  const fin = Math.floor(t * sr), ini = fin - 2048;
  if (ini < 0) continue;
  const buf = audio.subarray(ini, fin);
  let midi = null;
  if (volumenDb(buf) > umbral) { const { hz } = detectarTono(buf, sr); if (hz > 70 && hz < 1100) midi = hzAMidi(hz); }
  hist.push(midi); if (hist.length > 3) hist.shift();
  const v = hist.filter((m) => m != null).sort((a, b) => a - b);
  const suave = midi == null ? null : v[Math.floor(v.length / 2)];
  // el centro de la ventana del micrófono está ~21 ms atrás
  const r = e.actualizar(t - 0.021, dt, { midi: suave, canta: suave != null });
  salida.push({ t, ...r });
}
for (let s = 0; s < 30; s += 1) {
  const r = salida.find((x) => x.t >= s);
  if (r) console.log(`${String(s).padStart(2)} s p=${r.perdida.toFixed(2)} ${r.ritmo}  guía ${'█'.repeat(Math.round(r.guia * 20)).padEnd(20, '·')}  ${r.estado}${r.error != null ? ` (${r.error.toFixed(2)})` : ''}`);
}
console.log('afinado', e.stats.afinados, 'de', e.stats.comparados, '· ayudas', e.stats.ayudas);
