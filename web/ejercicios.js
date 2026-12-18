// Ejercicios para afinar: cada uno se arma como una "canción" chiquita con su
// melodía, una nota de referencia y un colchón suave de fondo, adaptada a tu voz.
import { nombreNotaLargo } from './afinacion.js';

// pasos: [semitonos desde la nota base, duración en tiempos]; null = silencio
export const EJERCICIOS = [
  { id: 'sostener', nivel: 1, titulo: 'Sostené una nota', emoji: '🎯', bpm: 70,
    consejo: 'Cantá "aaa" y quedate dentro de la barra hasta que termine.',
    aprende: 'Ver tu voz sobre la barra', pasos: [[0, 4], [null, 2], [0, 4], [null, 2], [0, 4], [null, 2], [0, 4]] },
  { id: 'tiempo', nivel: 1, titulo: 'Entrá a tiempo', emoji: '⏱️', bpm: 80,
    consejo: 'Una nota corta en cada golpe del metrónomo. Entrá justo cuando empieza la barra.',
    aprende: 'Darte cuenta si llegás tarde', pasos: [[0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [0, 1], [0, 1], [0, 1], [null, 2], [0, 2], [0, 2]] },
  { id: 'medio', nivel: 2, titulo: 'Medio tono arriba y abajo', emoji: '↕️', bpm: 70,
    consejo: 'Del centro subís apenitas y volvés; después bajás apenitas y volvés.',
    aprende: 'Notar si cantás un poco alto o bajo', pasos: [[0, 2], [1, 2], [0, 2], [null, 1], [0, 2], [-1, 2], [0, 2], [null, 1], [0, 2], [1, 2], [0, 2], [-1, 2], [0, 3]] },
  { id: 'tres', nivel: 2, titulo: 'Tres notas', emoji: '🪜', bpm: 76,
    consejo: 'Do, re, mi… y volvés. Como subir y bajar una escalerita.',
    aprende: 'Pasar de una nota a otra', pasos: [[0, 2], [2, 2], [4, 2], [2, 2], [0, 3], [null, 1], [0, 1], [2, 1], [4, 1], [2, 1], [0, 3]] },
  { id: 'cinco', nivel: 3, titulo: 'Escala de cinco notas', emoji: '🎼', bpm: 80,
    consejo: 'Subís cinco notas y bajás. Si alguna se te escapa, la voz guía te ayuda.',
    aprende: 'Escalas cortas', pasos: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 2], [null, 1], [0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 3]] },
  { id: 'saltos', nivel: 3, titulo: 'Saltitos', emoji: '🐸', bpm: 72,
    consejo: 'Saltos de la nota base a otras más altas. Imaginá la nota antes de cantarla.',
    aprende: 'Llegar a una nota sin pasar por el medio', pasos: [[0, 2], [4, 2], [0, 2], [7, 2], [0, 2], [4, 2], [7, 2], [4, 2], [0, 3]] },
  { id: 'escalera', nivel: 4, titulo: 'Escalera completa', emoji: '🚀', bpm: 88,
    consejo: 'Ocho notas para arriba y para abajo, al ritmo del metrónomo.',
    aprende: 'Afinación y ritmo juntos', pasos: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [11, 1], [12, 2], [11, 1], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 3]] },
];

const PASO = 0.02;

// Arma el análisis (lo mismo que tiene una canción) para un ejercicio.
export function armarEjercicio(ej, base, bpm = ej.bpm) {
  const tiempo = 60 / bpm;
  const entrada = 4 * tiempo;            // un compás de cuenta antes de empezar
  const notas = [];
  let t = entrada;
  for (const [s, dur] of ej.pasos) {
    if (s != null) notas.push([+(t).toFixed(3), +(t + dur * tiempo - Math.min(0.12, tiempo * 0.18)).toFixed(3), base + s]);
    t += dur * tiempo;
  }
  const duracion = t + 2 * tiempo;
  const n = Math.ceil(duracion / PASO);
  const nota = new Array(n).fill(null);
  for (const [a, b, m] of notas) for (let i = Math.floor(a / PASO); i < Math.min(n, Math.ceil(b / PASO)); i++) nota[i] = m;
  const ms = notas.map((x) => x[2]);
  // la "letra": los nombres de las notas, renglones de hasta 6
  const lineas = [];
  for (let i = 0; i < notas.length; i += 6) {
    const grupo = notas.slice(i, i + 6);
    lineas.push([grupo[0][0] - 0.3, grupo.map((x) => nombreNotaLargo(x[2])).join(' · '),
      grupo.map((x) => ({ txt: nombreNotaLargo(x[2]), a: x[0], b: x[1] }))]);
  }
  return {
    analisis: {
      paso: PASO, duracion, nota, volumen: [], notas, inicios: notas.map((x) => x[0]),
      rango: [Math.min(...ms), Math.max(...ms)], tonalidad: { tonica: ((base % 12) + 12) % 12, modo: 'mayor', confianza: 1 },
    },
    letra: { estado: 'ok', fuente: 'ejercicio', lineas, desfase: 0 },
    bpm, entrada, base,
  };
}

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Fabrica el audio del ejercicio: "voz" = la melodía cantada por un tono suave,
// "musica" = nota de referencia en la cuenta + colchón suave de la nota base.
export async function sintetizar(ej, sr = 44100) {
  const { analisis, entrada, base } = ej;
  const largo = Math.ceil(analisis.duracion * sr);
  const hacer = async (dibujar) => {
    const oc = new OfflineAudioContext(2, largo, sr);
    dibujar(oc);
    return oc.startRendering();
  };
  const ondaVoz = (oc) => oc.createPeriodicWave(new Float32Array([0, 1, 0.45, 0.25, 0.12, 0.06]), new Float32Array(6));
  const voz = await hacer((oc) => {
    const onda = ondaVoz(oc);
    for (const [a, b, m] of analisis.notas) {
      const o = oc.createOscillator(); o.setPeriodicWave(onda); o.frequency.value = hz(m);
      const vib = oc.createOscillator(); vib.frequency.value = 5.2;
      const vibG = oc.createGain(); vibG.gain.value = hz(m) * 0.004;
      vib.connect(vibG).connect(o.frequency);
      const g = oc.createGain();
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.32, a + 0.05);
      g.gain.setValueAtTime(0.32, Math.max(a + 0.05, b - 0.08)); g.gain.linearRampToValueAtTime(0, b);
      o.connect(g).connect(oc.destination);
      o.start(a); o.stop(b + 0.02); vib.start(a); vib.stop(b + 0.02);
    }
  });
  const musica = await hacer((oc) => {
    // nota de referencia durante la cuenta (para saber dónde empezar)
    const primera = analisis.notas[0]?.[2] ?? base;
    const r = oc.createOscillator(); r.type = 'triangle'; r.frequency.value = hz(primera);
    const rg = oc.createGain();
    rg.gain.setValueAtTime(0, 0.05); rg.gain.linearRampToValueAtTime(0.28, 0.1); rg.gain.exponentialRampToValueAtTime(0.01, entrada - 0.1);
    r.connect(rg).connect(oc.destination); r.start(0.05); r.stop(entrada);
    // colchón suave: nota base y su quinta, una octava abajo
    for (const [m, v] of [[base - 12, 0.07], [base - 5, 0.04]]) {
      const o = oc.createOscillator(); o.type = 'sine'; o.frequency.value = hz(m);
      const g = oc.createGain();
      g.gain.setValueAtTime(0, entrada - 0.2); g.gain.linearRampToValueAtTime(v, entrada + 0.3);
      g.gain.setValueAtTime(v, analisis.duracion - 1); g.gain.linearRampToValueAtTime(0, analisis.duracion - 0.1);
      o.connect(g).connect(oc.destination); o.start(entrada - 0.2); o.stop(analisis.duracion);
    }
  });
  return { musica, voz };
}
