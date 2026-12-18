// Prueba del entrenador con una cantante simulada: node pruebas/entrenador.test.mjs
import { Entrenador } from '../web/guia.js';
import assert from 'node:assert/strict';

// Canción de prueba: notas de 0,5 s, voz continua 60 s, rango 60-74
const paso = 0.02, dur = 60;
const nota = [], inicios = [];
const melodia = [60, 62, 64, 65, 67, 69, 71, 72, 74, 72, 71, 69, 67, 65, 64, 62];
for (let i = 0; i < dur / paso; i++) {
  const t = i * paso, k = Math.floor(t / 0.5);
  if (t % 0.5 < 0.001) inicios.push(t);
  nota.push(melodia[k % melodia.length]);
}
const analisis = { paso, duracion: dur, nota, volumen: nota.map(() => 1), inicios, rango: [60, 74] };

function correr(cantante, desde = 0, hasta = dur) {
  const e = new Entrenador(analisis);
  const log = [];
  for (let t = desde; t < hasta; t += 0.05) {
    const r = e.actualizar(t, 0.05, cantante(t, e));
    log.push({ t, ...r });
  }
  return { e, log };
}
const objetivoEn = (t) => nota[Math.round(t / paso)];

// 1) Afinada todo el tiempo: la guía no aparece
{
  const { log } = correr((t) => ({ midi: objetivoEn(t - 0.1) + 0.1, canta: true }));
  const max = Math.max(...log.map((l) => l.guia));
  assert.ok(max < 0.05, 'afinada: guía debería quedar baja, quedó ' + max);
  console.log('✓ afinada: la guía no sube (máx ' + max.toFixed(2) + ')');
}
// 1b) Una octava más abajo también cuenta como afinada
{
  const { log } = correr((t) => ({ midi: objetivoEn(t) - 12, canta: true }));
  assert.ok(Math.max(...log.map((l) => l.guia)) < 0.05);
  console.log('✓ una octava abajo cuenta como bien');
}
// 2) Desafina entre 10 y 20 s: la guía sube rápido y después baja despacio
{
  const { log } = correr((t) => ({ midi: objetivoEn(t) + (t > 10 && t < 20 ? 2.5 : 0), canta: true }));
  const en = (s) => log.find((l) => l.t >= s);
  assert.ok(en(11.5).guia > 0.8, 'guía arriba a los 11,5 s: ' + en(11.5).guia);
  assert.equal(en(15).estado, 'abajo');
  assert.ok(en(22).guia > 0.5, 'todavía sostiene a los 22 s');
  assert.ok(en(30).guia < 0.05, 'se fue a los 30 s: ' + en(30).guia);
  console.log('✓ desafinada: sube en ' + (log.find((l) => l.t > 10 && l.guia > 0.8).t - 10).toFixed(2) + ' s y se va de a poco');
}
// 3) Se calla cuando el artista canta: "entra" y sube la guía
{
  const { log } = correr((t) => ({ midi: t > 10 && t < 16 ? null : objetivoEn(t), canta: !(t > 10 && t < 16) }));
  const en = (s) => log.find((l) => l.t >= s);
  assert.equal(en(12).estado, 'entra');
  assert.ok(en(12.5).guia > 0.8);
  console.log('✓ perdida (callada): pide entrar y sube la guía');
}
// 4) Canta siempre 0,3 s tarde (notas de 1 s): avisa "atrasada"
{
  const nota1 = [], ini1 = [];
  for (let i = 0; i < dur / paso; i++) { if (i % 50 === 0) ini1.push(i * paso); nota1.push(melodia[Math.floor(i / 50) % melodia.length]); }
  const e = new Entrenador({ ...analisis, nota: nota1, inicios: ini1 });
  let atr = 0;
  for (let t = 0; t < 30; t += 0.05) {
    const tc = t - 0.3;
    const r = e.actualizar(t, 0.05, { midi: nota1[Math.max(0, Math.round(tc / paso))], canta: ((tc % 1) + 1) % 1 < 0.85 });
    if (t > 8 && r.ritmo === 'atrasada') atr++;
  }
  assert.ok(atr > 100, 'debería avisar atrasada: ' + atr);
  console.log('✓ ritmo atrasado detectado');
}
// 5) No llega a las notas altas: sugiere bajar
{
  const { log } = correr((t) => {
    const o = objetivoEn(t);
    return { midi: o >= 72 ? 70 : o, canta: true };
  });
  const s = log.find((l) => l.sugerencia);
  assert.ok(s && s.sugerencia.semitonos < 0, 'debería sugerir bajar');
  console.log('✓ sugiere bajar ' + -s.sugerencia.semitonos + ' medios tonos a los ' + s.t.toFixed(0) + ' s');
}
// 6) Con tono -2 aplicado y cantando en el tono nuevo: no hay sugerencia ni guía
{
  const e = new Entrenador(analisis); e.setTono(-2);
  let max = 0, sug = 0;
  for (let t = 0; t < dur; t += 0.05) {
    const r = e.actualizar(t, 0.05, { midi: objetivoEn(t) - 2, canta: true });
    max = Math.max(max, r.guia); if (r.sugerencia) sug++;
  }
  assert.ok(max < 0.05 && sug === 0);
  console.log('✓ con la tonalidad cambiada compara contra el tono nuevo');
}

// 7) Puntaje por nota
import { Puntaje } from '../web/guia.js';
{
  const notas = [];
  for (let k = 0; k < 20; k++) notas.push([k * 0.5, k * 0.5 + 0.45, melodia[k % melodia.length]]);
  const p = new Puntaje(notas);
  for (let t = 0; t < 11; t += 0.03) {
    const k = Math.floor(t / 0.5);
    const malo = k >= 10 && k < 14;  // 4 notas desafinadas
    p.actualizar(t, 0.03, { midi: melodia[k % melodia.length] + (malo ? 2 : 0), canta: true }, 0.6);
  }
  assert.equal(p.ok, 16); assert.equal(p.mal, 4); assert.equal(p.porcentaje, 80);
  console.log('✓ puntaje: 16 acertadas, 4 falladas, 80 %');
  p.reiniciar(5);
  assert.equal(p.ok, 10); assert.equal(p.mal, 0);
  console.log('✓ volver atrás borra lo que viene después');
}
console.log('Todo bien');
