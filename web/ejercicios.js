// Ejercicios para afinar: cada uno se arma como una "canción" chiquita con su
// melodía, una nota de referencia y un colchón suave de fondo, adaptada a tu voz.
import { nombreNotaLargo } from './afinacion.js';

// pasos: [semitonos desde la nota base, duración en tiempos]; null = silencio
export const CATEGORIAS = [
  { id: 'empezar', nombre: 'Para empezar', emoji: '🌱' },
  { id: 'afinacion', nombre: 'Afinación', emoji: '🎯' },
  { id: 'ritmo', nombre: 'Ritmo', emoji: '⏱️' },
  { id: 'escalas', nombre: 'Escalas y arpegios', emoji: '🎼' },
  { id: 'agilidad', nombre: 'Agilidad', emoji: '⚡' },
  { id: 'dosvoces', nombre: 'Canciones a dos voces', emoji: '👯' },
];
const rep = (pasos, n) => Array.from({ length: n }, () => pasos).flat();
const ochos = (lista, dur = 0.5) => lista.map((s) => [s, dur]);

export const EJERCICIOS = [
  // ---------- Para empezar
  { id: 'sostener', cat: 'empezar', nivel: 1, titulo: 'Sostené una nota', emoji: '🎯', bpm: 70,
    consejo: 'Cantá "aaa" y quedate dentro de la barra hasta que termine.',
    aprende: 'Ver tu voz sobre la barra', pasos: [[0, 4], [null, 2], [0, 4], [null, 2], [0, 4], [null, 2], [0, 4]] },
  { id: 'dos', cat: 'empezar', nivel: 1, titulo: 'Dos notas vecinas', emoji: '👣', bpm: 72,
    consejo: 'Vas y volvés entre dos notas que están al lado, sin apuro.',
    aprende: 'Moverte un pasito', pasos: [[0, 2], [2, 2], [0, 2], [2, 2], [0, 3], [null, 1], [0, 2], [2, 2], [0, 4]] },
  { id: 'tiempo', cat: 'empezar', nivel: 1, titulo: 'Entrá a tiempo', emoji: '👏', bpm: 80,
    consejo: 'Una nota corta en cada golpe del metrónomo. Entrá justo cuando empieza la barra.',
    aprende: 'Darte cuenta si llegás tarde', pasos: [[0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [null, 1], [0, 1], [0, 1], [0, 1], [0, 1], [null, 2], [0, 2], [0, 2]] },
  { id: 'sirena', cat: 'empezar', nivel: 1, titulo: 'La escalerita lenta', emoji: '🐢', bpm: 66,
    consejo: 'Cinco notas para arriba y para abajo, muy despacio.',
    aprende: 'Subir y bajar con calma', pasos: [[0, 2], [2, 2], [4, 2], [5, 2], [7, 3], [5, 2], [4, 2], [2, 2], [0, 4]] },
  // ---------- Afinación
  { id: 'medio', cat: 'afinacion', nivel: 2, titulo: 'Medio tono arriba y abajo', emoji: '↕️', bpm: 70,
    consejo: 'Del centro subís apenitas y volvés; después bajás apenitas y volvés.',
    aprende: 'Notar si cantás un poco alto o bajo', pasos: [[0, 2], [1, 2], [0, 2], [null, 1], [0, 2], [-1, 2], [0, 2], [null, 1], [0, 2], [1, 2], [0, 2], [-1, 2], [0, 3]] },
  { id: 'larga', cat: 'afinacion', nivel: 2, titulo: 'Notas largas con control', emoji: '🌬️', bpm: 70,
    consejo: 'Tomá aire antes y sostené cada nota 8 tiempos, sin que se caiga al final.',
    aprende: 'Aire y afinación al final de la nota', pasos: [[0, 8], [null, 2], [4, 8], [null, 2], [7, 8], [null, 2], [0, 8]] },
  { id: 'tres', cat: 'afinacion', nivel: 2, titulo: 'Tres notas', emoji: '🪜', bpm: 76,
    consejo: 'Do, re, mi… y volvés. Como subir y bajar una escalerita.',
    aprende: 'Pasar de una nota a otra', pasos: [[0, 2], [2, 2], [4, 2], [2, 2], [0, 3], [null, 1], [0, 1], [2, 1], [4, 1], [2, 1], [0, 3]] },
  { id: 'menor3', cat: 'afinacion', nivel: 2, titulo: 'Tres notas tristes', emoji: '🌧️', bpm: 72,
    consejo: 'Igual que el anterior pero en menor: la tercera nota es medio tono más baja.',
    aprende: 'Escuchar mayor y menor', pasos: [[0, 2], [2, 2], [3, 2], [2, 2], [0, 3], [null, 1], [0, 2], [2, 2], [4, 2], [2, 2], [0, 2], [2, 2], [3, 2], [2, 2], [0, 4]] },
  { id: 'terceras', cat: 'afinacion', nivel: 3, titulo: 'Saltos de tercera', emoji: '🐸', bpm: 72,
    consejo: 'Saltás dos notas para arriba. Imaginá la nota antes de cantarla.',
    aprende: 'Llegar a una nota sin pasar por el medio', pasos: [[0, 2], [4, 2], [0, 2], [4, 2], [2, 2], [5, 2], [4, 2], [7, 2], [5, 2], [9, 2], [7, 4]] },
  { id: 'quintas', cat: 'afinacion', nivel: 3, titulo: 'La quinta', emoji: '🏔️', bpm: 70,
    consejo: 'El salto de "Estrellita": de la primera nota a la quinta y de vuelta.',
    aprende: 'Saltos más grandes', pasos: [[0, 2], [7, 2], [0, 2], [7, 2], [5, 2], [4, 2], [2, 2], [0, 4], [null, 1], [7, 2], [0, 2], [7, 4]] },
  { id: 'saltos', cat: 'afinacion', nivel: 3, titulo: 'Saltitos', emoji: '🦘', bpm: 72,
    consejo: 'Saltos de la nota base a otras más altas.',
    aprende: 'Volver siempre a tu nota base', pasos: [[0, 2], [4, 2], [0, 2], [7, 2], [0, 2], [4, 2], [7, 2], [4, 2], [0, 3]] },
  { id: 'octava', cat: 'afinacion', nivel: 5, titulo: 'Salto de octava', emoji: '🚀', bpm: 66,
    consejo: 'El salto más grande: la misma nota, una vuelta más arriba. Liviano, sin gritar.',
    aprende: 'Saltos grandes sin perder la nota', pasos: [[0, 2], [12, 2], [0, 2], [12, 2], [7, 2], [12, 2], [7, 2], [0, 4]] },
  // ---------- Ritmo
  { id: 'corcheas', cat: 'ritmo', nivel: 2, titulo: 'Dos por golpe', emoji: '🥁', bpm: 76,
    consejo: 'Dos notas cortitas en cada golpe del metrónomo, parejitas.',
    aprende: 'Notas cortas y parejas', pasos: [...ochos([0, 0, 0, 0, 0, 0, 0, 0]), [null, 2], ...ochos([0, 0, 2, 2, 4, 4, 2, 2]), [0, 2]] },
  { id: 'silencios', cat: 'ritmo', nivel: 3, titulo: 'Entre golpes', emoji: '🎈', bpm: 72,
    consejo: 'La nota entra justo entre dos golpes del metrónomo: contá "1 y 2 y" y cantá en la "y".',
    aprende: 'Entrar a contratiempo', pasos: [...rep([[null, 0.5], [0, 0.5]], 4), [null, 1], ...rep([[null, 0.5], [2, 0.5]], 2), ...rep([[null, 0.5], [4, 0.5]], 2), [0, 2]] },
  { id: 'sincopa', cat: 'ritmo', nivel: 3, titulo: 'Corto-largo-corto', emoji: '💃', bpm: 80,
    consejo: 'El ritmo de la cumbia y del pop: una corta, una larga, una corta.',
    aprende: 'Síncopas', pasos: [...rep([[0, 0.5], [0, 1], [0, 0.5], [null, 1], [0, 1]], 2), ...rep([[2, 0.5], [4, 1], [2, 0.5], [null, 1], [0, 1]], 2), [0, 2]] },
  { id: 'galope', cat: 'ritmo', nivel: 4, titulo: 'Galope', emoji: '🐎', bpm: 76,
    consejo: 'Larga-cortita, larga-cortita, como un caballo.',
    aprende: 'Ritmos con puntillo', pasos: [...rep([[0, 0.75], [0, 0.25]], 4), ...rep([[2, 0.75], [4, 0.25]], 2), ...rep([[5, 0.75], [4, 0.25]], 2), [0, 2]] },
  // ---------- Escalas y arpegios
  { id: 'cinco', cat: 'escalas', nivel: 3, titulo: 'Escala de cinco notas', emoji: '🎼', bpm: 80,
    consejo: 'Subís cinco notas y bajás. Si alguna se te escapa, la voz guía te ayuda.',
    aprende: 'Escalas cortas', pasos: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 1], [0, 2], [null, 1], [0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 3]] },
  { id: 'arpegio', cat: 'escalas', nivel: 3, titulo: 'Arpegio mayor', emoji: '🌈', bpm: 76,
    consejo: 'Las notas de un acorde: primera, tercera, quinta y octava.',
    aprende: 'Arpegios', pasos: [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 2], [null, 1], [0, 1], [4, 1], [7, 1], [12, 1], [7, 1], [4, 1], [0, 3]] },
  { id: 'arpegioMenor', cat: 'escalas', nivel: 3, titulo: 'Arpegio menor', emoji: '🌙', bpm: 76,
    consejo: 'Como el mayor, pero la segunda nota es medio tono más baja.',
    aprende: 'Arpegios en menor', pasos: [[0, 1], [3, 1], [7, 1], [12, 2], [7, 1], [3, 1], [0, 2], [null, 1], [0, 1], [3, 1], [7, 1], [12, 1], [7, 1], [3, 1], [0, 3]] },
  { id: 'escalera', cat: 'escalas', nivel: 4, titulo: 'Escala completa', emoji: '🪂', bpm: 88,
    consejo: 'Ocho notas para arriba y para abajo, al ritmo del metrónomo.',
    aprende: 'Afinación y ritmo juntos', pasos: [[0, 1], [2, 1], [4, 1], [5, 1], [7, 1], [9, 1], [11, 1], [12, 2], [11, 1], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 3]] },
  { id: 'escalaMenor', cat: 'escalas', nivel: 4, titulo: 'Escala menor', emoji: '🖤', bpm: 84,
    consejo: 'La escala completa en menor, la de los tangos y las baladas tristes.',
    aprende: 'Escalas en menor', pasos: [[0, 1], [2, 1], [3, 1], [5, 1], [7, 1], [8, 1], [10, 1], [12, 2], [10, 1], [8, 1], [7, 1], [5, 1], [3, 1], [2, 1], [0, 3]] },
  { id: 'cromatica', cat: 'escalas', nivel: 5, titulo: 'Escala cromática', emoji: '🔬', bpm: 66,
    consejo: 'Todas las notas de a medio tono. Es la más difícil de afinar: andá despacio.',
    aprende: 'Distinguir medios tonos', pasos: [...[0, 1, 2, 3, 4, 5, 6, 7].map((x) => [x, 1]), [7, 1], ...[6, 5, 4, 3, 2, 1].map((x) => [x, 1]), [0, 3]] },
  // ---------- Agilidad
  { id: 'giro', cat: 'agilidad', nivel: 4, titulo: 'Giritos', emoji: '🌀', bpm: 72,
    consejo: 'Cuatro notas rápidas que dan una vuelta y vuelven. Liviano, como un adorno.',
    aprende: 'Adornos cortos', pasos: [...rep([...ochos([0, 2, 4, 2]), [0, 1]], 2), ...rep([...ochos([2, 4, 5, 4]), [2, 1]], 2), [0, 2]] },
  { id: 'agil5', cat: 'agilidad', nivel: 4, titulo: 'Cinco rápidas', emoji: '⚡', bpm: 88,
    consejo: 'La escala de cinco notas, pero dos por golpe.',
    aprende: 'Velocidad sin perder afinación', pasos: [...rep(ochos([0, 2, 4, 5, 7, 5, 4, 2]), 2), [0, 2], [null, 1], ...ochos([0, 2, 4, 5, 7, 5, 4, 2]), [0, 3]] },
  { id: 'novena', cat: 'agilidad', nivel: 5, titulo: 'Escala de nueve', emoji: '🏁', bpm: 84,
    consejo: 'Nueve notas para arriba y para abajo, dos por golpe. Respirá antes de empezar.',
    aprende: 'Agilidad en todo tu rango', pasos: [...ochos([0, 2, 4, 5, 7, 9, 11, 12, 14, 12, 11, 9, 7, 5, 4, 2]), [0, 3]] },
  { id: 'trino', cat: 'agilidad', nivel: 5, titulo: 'Notas que bailan', emoji: '🎻', bpm: 66,
    consejo: 'Cuatro notas por golpe entre dos vecinas. Si se te traba, bajá la velocidad.',
    aprende: 'Agilidad máxima', pasos: [...ochos([0, 2, 0, 2, 0, 2, 0, 2], 0.25), [0, 1], ...ochos([2, 4, 2, 4, 2, 4, 2, 4], 0.25), [2, 1], ...ochos([4, 5, 4, 5, 4, 5, 4, 5], 0.25), [4, 1], [0, 2]] },
];

// Canciones tradicionales o de dominio público, con una segunda voz armada para cantar a dúo.
// Cada nota: [semitonos desde la tónica, tiempos, sílaba]. Las sílabas que terminan en "-" siguen la palabra.
const L = (...notas) => notas;
export const CANCIONES = [
  { id: 'estrellita', cat: 'dosvoces', nivel: 1, titulo: 'Estrellita, ¿dónde estás?', emoji: '⭐', bpm: 92, segunda: 'abajo',
    consejo: 'Vos cantás la melodía; la segunda voz va por debajo. No te dejes llevar por ella.',
    aprende: 'Canción infantil tradicional', lineas: [
      L([0, 1, 'Es-'], [0, 1, 'tre-'], [7, 1, 'lli-'], [7, 1, 'ta,'], [9, 1, '¿dón-'], [9, 1, 'de es-'], [7, 2, 'tás?']),
      L([5, 1, 'Me'], [5, 1, 'pre-'], [4, 1, 'gun-'], [4, 1, 'to'], [2, 1, 'qué'], [2, 1, 'se-'], [0, 2, 'rás']),
      L([7, 1, 'En'], [7, 1, 'el'], [5, 1, 'cie-'], [5, 1, 'lo y'], [4, 1, 'en'], [4, 1, 'el'], [2, 2, 'mar,']),
      L([7, 1, 'un'], [7, 1, 'dia-'], [5, 1, 'man-'], [5, 1, 'te'], [4, 1, 'de'], [4, 1, 'ver-'], [2, 2, 'dad.']),
      L([0, 1, 'Es-'], [0, 1, 'tre-'], [7, 1, 'lli-'], [7, 1, 'ta,'], [9, 1, '¿dón-'], [9, 1, 'de es-'], [7, 2, 'tás?']),
      L([5, 1, 'Me'], [5, 1, 'pre-'], [4, 1, 'gun-'], [4, 1, 'to'], [2, 1, 'qué'], [2, 1, 'se-'], [0, 2, 'rás.'])] },
  { id: 'fray', cat: 'dosvoces', nivel: 2, titulo: 'Fray Santiago (en canon)', emoji: '🔔', bpm: 96, segunda: 'canon', canon: 8,
    consejo: 'Es un canon: la segunda voz canta lo mismo que vos, pero dos compases después. ¡Agarrate fuerte de tu parte!',
    aprende: 'Canción tradicional en canon', lineas: [
      L([0, 1, 'Fray'], [2, 1, 'San-'], [4, 1, 'tia-'], [0, 1, 'go,'], [0, 1, 'Fray'], [2, 1, 'San-'], [4, 1, 'tia-'], [0, 1, 'go,']),
      L([4, 1, '¿duer-'], [5, 1, 'mes'], [7, 2, 'ya?'], [4, 1, '¿duer-'], [5, 1, 'mes'], [7, 2, 'ya?']),
      L([7, 0.5, 'To-'], [9, 0.5, 'ca'], [7, 0.5, 'la'], [5, 0.5, 'cam-'], [4, 1, 'pa-'], [0, 1, 'na,'], [7, 0.5, 'to-'], [9, 0.5, 'ca'], [7, 0.5, 'la'], [5, 0.5, 'cam-'], [4, 1, 'pa-'], [0, 1, 'na,']),
      L([0, 1, 'din,'], [-5, 1, 'don,'], [0, 2, 'dan.'], [0, 1, 'Din,'], [-5, 1, 'don,'], [0, 2, 'dan.'])] },
  { id: 'cumple', cat: 'dosvoces', nivel: 2, titulo: 'Cumpleaños feliz', emoji: '🎂', bpm: 100, segunda: 'abajo',
    consejo: 'La de siempre, con una segunda voz por debajo como en las fiestas.',
    aprende: 'Canción tradicional', lineas: [
      L([-5, 0.75, 'Cum-'], [-5, 0.25, 'ple-'], [-3, 1, 'a-'], [-5, 1, 'ños'], [0, 1, 'fe-'], [-1, 2, 'liz,']),
      L([-5, 0.75, 'te'], [-5, 0.25, 'de-'], [-3, 1, 'sea-'], [-5, 1, 'mos'], [2, 1, 'a'], [0, 2, 'ti,']),
      L([-5, 0.75, 'cum-'], [-5, 0.25, 'ple-'], [7, 1, 'a-'], [4, 1, 'ños'], [0, 1, 'pa-'], [-1, 1, 'ra'], [-3, 2, 'ti,']),
      L([5, 0.75, 'cum-'], [5, 0.25, 'ple-'], [4, 1, 'a-'], [0, 1, 'ños'], [2, 1, 'fe-'], [0, 3, 'liz.'])] },
  { id: 'cucaracha', cat: 'dosvoces', nivel: 3, titulo: 'La cucaracha', emoji: '🪳', bpm: 116, segunda: 'abajo',
    consejo: 'Rápida y con ritmo. Las sílabas cortas del principio van ligeritas.',
    aprende: 'Canción tradicional mexicana', lineas: [
      L([-5, 0.5, 'La'], [-5, 0.5, 'cu-'], [-5, 0.5, 'ca-'], [0, 1.5, 'ra-'], [4, 1, 'cha,'], [-5, 0.5, 'la'], [-5, 0.5, 'cu-'], [-5, 0.5, 'ca-'], [0, 1.5, 'ra-'], [4, 1, 'cha,']),
      L([0, 0.5, 'ya'], [0, 0.5, 'no'], [-1, 0.5, 'pue-'], [-1, 0.5, 'de'], [-3, 0.5, 'ca-'], [-3, 0.5, 'mi-'], [-5, 3, 'nar,']),
      L([-5, 0.5, 'por-'], [-5, 0.5, 'que'], [-5, 0.5, 'no'], [-1, 1.5, 'tie-'], [2, 1, 'ne,'], [-5, 0.5, 'por-'], [-5, 0.5, 'que'], [-5, 0.5, 'le'], [-1, 1.5, 'fal-'], [2, 1, 'tan']),
      L([7, 0.5, 'las'], [9, 0.5, 'dos'], [7, 0.5, 'pa-'], [5, 0.5, 'ti-'], [4, 0.5, 'tas'], [2, 0.5, 'de a-'], [0, 3, 'trás.'])] },
  { id: 'alegria', cat: 'dosvoces', nivel: 3, titulo: 'Himno de la alegría (con "la")', emoji: '🎺', bpm: 96, segunda: 'abajo',
    consejo: 'La melodía de Beethoven cantada con "la". La segunda voz va una tercera abajo.',
    aprende: 'Melodía clásica de dominio público', lineas: [
      L(...[4, 4, 5, 7, 7, 5, 4, 2].map((x) => [x, 1, 'la'])),
      L(...[0, 0, 2, 4].map((x) => [x, 1, 'la']), [4, 1.5, 'la'], [2, 0.5, 'la'], [2, 2, 'la']),
      L(...[4, 4, 5, 7, 7, 5, 4, 2].map((x) => [x, 1, 'la'])),
      L(...[0, 0, 2, 4].map((x) => [x, 1, 'la']), [2, 1.5, 'la'], [0, 0.5, 'la'], [0, 2, 'la.'])] },
  { id: 'noche', cat: 'dosvoces', nivel: 4, titulo: 'Noche de paz', emoji: '🌟', bpm: 168, segunda: 'abajo',
    consejo: 'Lenta y suave, de a tres. La segunda voz va por debajo, como en los coros de Navidad.',
    aprende: 'Villancico de dominio público', lineas: [
      L([7, 3, 'No-'], [9, 1, 'che'], [7, 2, 'de'], [4, 6, 'paz,']),
      L([7, 3, 'no-'], [9, 1, 'che'], [7, 2, 'de a-'], [4, 6, 'mor,']),
      L([14, 4, 'to-'], [14, 2, 'do'], [11, 4, 'duer-'], [11, 2, 'me en'], [12, 4, 'de-'], [12, 2, 'rre-'], [7, 6, 'dor.'])] },
];
const PASO = 0.02;

// Arma el análisis (lo mismo que tiene una canción) para un ejercicio.
// Segunda voz: una tercera de la escala (arriba o abajo) de cada nota.
export function terceraDiatonica(m, tonica, modo = 'mayor', dir = -1) {
  const escala = modo === 'menor' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const rel = (((m - tonica) % 12) + 12) % 12;
  let grado = 0, dist = 99;
  escala.forEach((s, i) => { const d = Math.abs(s - rel); if (d < dist) { dist = d; grado = i; } });
  const base = m - rel;                        // la tónica justo debajo (o en) la nota
  const idx = grado + 2 * dir;
  const oct = Math.floor(idx / 7), g2 = ((idx % 7) + 7) % 7;
  return base + oct * 12 + escala[g2] + (rel - escala[grado]);
}
export function segundaVoz(notas, tonica, modo, tipo) {
  if (tipo === 'arriba') return notas.map(([a, b, m]) => [a, b, terceraDiatonica(m, tonica, modo, +1)]);
  return notas.map(([a, b, m]) => [a, b, terceraDiatonica(m, tonica, modo, -1)]);
}

export function armarEjercicio(ej, base, bpm = ej.bpm) {
  const tiempo = 60 / bpm;
  const entrada = 4 * tiempo;            // un compás de cuenta antes de empezar
  const notas = [], silabas = [], inicioLinea = [];
  const pasos = ej.lineas ? ej.lineas.flat() : ej.pasos;
  if (ej.lineas) { let k = 0; for (const l of ej.lineas) { inicioLinea.push(k); k += l.length; } }
  let t = entrada;
  for (const [s, dur, sil] of pasos) {
    if (s != null) {
      const corte = ej.lineas ? Math.min(0.06, tiempo * 0.1) : Math.min(0.12, tiempo * 0.18);
      notas.push([+t.toFixed(3), +(t + dur * tiempo - corte).toFixed(3), base + s]);
      silabas.push(sil);
    }
    t += dur * tiempo;
  }
  let segunda = null, fin = t;
  if (ej.segunda === 'canon') {
    const d = (ej.canon || 8) * tiempo;
    segunda = notas.map(([a, b, m]) => [+(a + d).toFixed(3), +(b + d).toFixed(3), m]);
    fin = t + d;
  } else if (ej.segunda) segunda = segundaVoz(notas, base, 'mayor', ej.segunda);
  const duracion = fin + 2 * tiempo;
  const n = Math.ceil(duracion / PASO);
  const nota = new Array(n).fill(null);
  for (const [a, b, m] of notas) for (let i = Math.floor(a / PASO); i < Math.min(n, Math.ceil(b / PASO)); i++) nota[i] = m;
  const ms = notas.map((x) => x[2]);
  const lineas = [];
  if (ej.lineas) {
    // la letra de la canción, sílaba por sílaba
    inicioLinea.forEach((k0, li) => {
      const k1 = li + 1 < inicioLinea.length ? inicioLinea[li + 1] : notas.length;
      const pal = [];
      for (let k = k0; k < k1; k++) {
        const sil = silabas[k] || '';
        pal.push({ txt: sil.replace(/-$/, ''), pegada: sil.endsWith('-'), a: notas[k][0], b: notas[k][1] });
      }
      lineas.push([notas[k0][0] - 0.3, pal.map((p) => p.txt + (p.pegada ? '' : ' ')).join('').trim(), pal]);
    });
  } else {
    for (let i = 0; i < notas.length; i += 6) {
      const grupo = notas.slice(i, i + 6);
      lineas.push([grupo[0][0] - 0.3, grupo.map((x) => nombreNotaLargo(x[2])).join(' · '),
        grupo.map((x) => ({ txt: nombreNotaLargo(x[2]), a: x[0], b: x[1] }))]);
    }
  }
  return {
    analisis: {
      paso: PASO, duracion, nota, volumen: [], notas, notas2: segunda, inicios: notas.map((x) => x[0]),
      rango: [Math.min(...ms), Math.max(...ms)], tonalidad: { tonica: ((base % 12) + 12) % 12, modo: 'mayor', confianza: 1 },
    },
    letra: { estado: 'ok', fuente: 'ejercicio', lineas, desfase: 0 },
    bpm, entrada, base, conAcompanamiento: !ej.lineas,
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
  const segunda = analisis.notas2 ? await sintetizarVoz(analisis.notas2, analisis.duracion, sr, 'segunda') : null;
  const musica = await hacer((oc) => {
    // nota de referencia durante la cuenta (para saber dónde empezar)
    const primera = analisis.notas[0]?.[2] ?? base;
    const r = oc.createOscillator(); r.type = 'triangle'; r.frequency.value = hz(primera);
    const rg = oc.createGain();
    rg.gain.setValueAtTime(0, 0.05); rg.gain.linearRampToValueAtTime(0.28, 0.1); rg.gain.exponentialRampToValueAtTime(0.01, entrada - 0.1);
    r.connect(rg).connect(oc.destination); r.start(0.05); r.stop(entrada);
    // colchón suave: nota base y su quinta, una octava abajo (solo en los ejercicios)
    for (const [m, v] of ej.conAcompanamiento ? [[base - 12, 0.07], [base - 5, 0.04]] : []) {
      const o = oc.createOscillator(); o.type = 'sine'; o.frequency.value = hz(m);
      const g = oc.createGain();
      g.gain.setValueAtTime(0, entrada - 0.2); g.gain.linearRampToValueAtTime(v, entrada + 0.3);
      g.gain.setValueAtTime(v, analisis.duracion - 1); g.gain.linearRampToValueAtTime(0, analisis.duracion - 0.1);
      o.connect(g).connect(oc.destination); o.start(entrada - 0.2); o.stop(analisis.duracion);
    }
  });
  return { musica, voz, segunda };
}

// Una voz sintética para cualquier lista de notas (se usa para la segunda voz de tus canciones).
export async function sintetizarVoz(notas, duracion, sr = 44100, color = 'segunda') {
  const oc = new OfflineAudioContext(2, Math.ceil(duracion * sr), sr);
  const reales = color === 'segunda' ? [0, 1, 0.25, 0.5, 0.08, 0.12, 0.03] : [0, 1, 0.45, 0.25, 0.12, 0.06];
  const onda = oc.createPeriodicWave(new Float32Array(reales), new Float32Array(reales.length));
  const salida = oc.createGain(); salida.gain.value = 0.9;
  const filtro = oc.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 2200;
  salida.connect(filtro).connect(oc.destination);
  for (const [a, b, m] of notas) {
    if (b - a < 0.04) continue;
    const o = oc.createOscillator(); o.setPeriodicWave(onda); o.frequency.value = hz(m);
    const vib = oc.createOscillator(); vib.frequency.value = 4.6;
    const vg = oc.createGain(); vg.gain.value = hz(m) * 0.005;
    vib.connect(vg).connect(o.frequency);
    const g = oc.createGain();
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.26, a + 0.06);
    g.gain.setValueAtTime(0.26, Math.max(a + 0.06, b - 0.08)); g.gain.linearRampToValueAtTime(0, b);
    o.connect(g).connect(salida);
    o.start(a); o.stop(b + 0.02); vib.start(a); vib.stop(b + 0.02);
  }
  return oc.startRendering();
}
