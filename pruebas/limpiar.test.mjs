import { limpiarNotas } from '../web/guia.js';
let mal = 0;
const ok = (c, txt) => { console.log((c ? '✓ ' : '✗ ') + txt); if (!c) mal++; };
// Melodía real: Do (1 s), Re (1 s), Re (0.5 s), Si (1 s), pero detectada "sucia"
const sucia = [
  [0, 0.3, 60], [0.32, 0.38, 61], [0.4, 1.0, 60],   // temblor dentro del Do
  [1.0, 1.06, 63],                                   // pedacito de ruido pegado
  [1.08, 1.6, 62], [1.65, 2.0, 62],                  // Re partido en dos
  [2.1, 2.6, 62],                                    // Re repetido (nota nueva de verdad)
  [2.9, 2.95, 70],                                   // ruido suelto
  [3.0, 4.0, 59],
];
const l = limpiarNotas(sucia);
console.log(JSON.stringify(l));
ok(l.length === 4, 'quedan 4 notas (Do, Re, Re, Si)');
ok(l[0][2] === 60 && l[0][1] >= 1.0, 'el Do sale entero, sin el temblor');
ok(l[1][2] === 62 && l[1][0] <= 1.08 && l[1][1] === 2.0, 'el Re partido queda unido');
ok(l[2][2] === 62 && l[2][0] === 2.1, 'el Re repetido sigue siendo otra nota');
ok(l[3][2] === 59, 'el ruido suelto desaparece y queda el Si');
const limpia = [[0, 0.5, 60], [0.5, 1, 62], [1, 1.5, 64], [1.5, 2, 65]];
ok(JSON.stringify(limpiarNotas(limpia)) === JSON.stringify(limpia), 'una melodía limpia no se toca');
console.log(mal ? `${mal} fallas` : 'Todo bien');
process.exit(mal ? 1 : 0);
