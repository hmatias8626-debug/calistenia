import { FAMILIAS } from './rutina.js';

const alMaximo = e => e.valores.length >= e.series && e.valores.every(v => v >= e.max);
const bajoMinimo = e => e.valores.some(v => v < e.min);

/** Mira las dos últimas sesiones con ese ejercicio. Devuelve 'subir', 'bajar' o null. */
export function proponerCambio(sesiones, familia, id) {
  const ultimas = sesiones
    .filter(s => s.fin)
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .flatMap(s => s.ejercicios.filter(e => e.id === id && e.valores.length))
    .slice(-2);
  if (ultimas.length < 2) return null;
  const nivel = FAMILIAS[familia].indexOf(id);
  if (ultimas.every(alMaximo) && nivel < FAMILIAS[familia].length - 1) return 'subir';
  if (ultimas.every(bajoMinimo) && nivel > 0) return 'bajar';
  return null;
}
