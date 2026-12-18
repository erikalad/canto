// Compara YIN y MPM con una voz grabada (.f32 mono 48 kHz) + música que se cuela + ruido.
// Uso: node pruebas/deteccion.mjs voz.f32 musica.f32
import { readFileSync } from 'node:fs';
import { detectarTono, detectarTonoYIN, hzAMidi } from '../web/afinacion.js';
const leer = (p) => { const b = readFileSync(p); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const voz = leer(process.argv[2]), mus = leer(process.argv[3]);
const sr = 48000;
for (const [nombre, nivelMus, ruido, susurro] of [['limpia', 0, 0.001, 1], ['con música por parlantes', 0.35, 0.003, 1], ['voz suave + música', 0.35, 0.003, 0.35]]) {
  const res = { yin: [0, 0], mpm: [0, 0] };
  let total = 0;
  for (let fin = 4096; fin < voz.length; fin += 1440) {
    const buf = new Float32Array(2048);
    let energia = 0;
    for (let i = 0; i < 2048; i++) { const v = voz[fin - 2048 + i]; energia += v * v; buf[i] = v * susurro + mus[fin - 2048 + i] * nivelMus + (Math.random() - 0.5) * ruido; }
    if (energia / 2048 < 1e-3) continue;   // solo donde hay voz
    // nota verdadera: con la voz limpia
    const ref = detectarTonoYIN(voz.subarray(fin - 2048, fin), sr);
    if (!ref.hz) continue;
    const verdad = hzAMidi(ref.hz);
    total++;
    for (const [k, f] of [['yin', detectarTonoYIN], ['mpm', detectarTono]]) {
      const { hz } = f(buf, sr);
      if (hz > 65 && hz < 1100) { res[k][0]++; if (Math.abs(hzAMidi(hz) - verdad) < 0.5) res[k][1]++; }
    }
  }
  const pct = (x) => Math.round((100 * x) / total);
  console.log(`${nombre.padEnd(26)} YIN: detecta ${pct(res.yin[0])}%, correcta ${pct(res.yin[1])}%   MPM: detecta ${pct(res.mpm[0])}%, correcta ${pct(res.mpm[1])}%`);
}
