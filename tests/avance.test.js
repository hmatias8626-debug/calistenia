import test from 'node:test';
import assert from 'node:assert/strict';
import { proponerCambio } from '../js/progresion.js';
import { rachaSemanal, mejoresMarcas, fechaLocal } from '../js/estadisticas.js';
import { validarCopia } from '../js/copia.js';

const ej = (valores, id = 'flexion', familia = 'empuje') => ({ familia, id, series: 3, min: 10, max: 15, tipo: 'reps', descanso: 60, valores });
const ses = (inicio, ...ejercicios) => ({ id: inicio, dia: 'A', inicio, fin: inicio, indice: 0, descansoHasta: null, ejercicios });
const dos = (a, b, id, f) => [ses('2026-12-01T10:00:00', ej(a, id, f)), ses('2026-12-03T10:00:00', ej(b, id, f))];

test('sube con dos sesiones seguidas al máximo', () => {
  assert.equal(proponerCambio(dos([15, 15, 15], [15, 16, 15]), 'empuje', 'flexion'), 'subir');
  assert.equal(proponerCambio(dos([15, 15, 14], [15, 15, 15]), 'empuje', 'flexion'), null);
  assert.equal(proponerCambio(dos([15, 15], [15, 15, 15]), 'empuje', 'flexion'), null);
  assert.equal(proponerCambio(dos([15, 15, 15], [15, 15, 15]).slice(1), 'empuje', 'flexion'), null);
});
test('baja con dos sesiones bajo el mínimo', () => {
  assert.equal(proponerCambio(dos([9, 8, 7], [10, 9, 8]), 'empuje', 'flexion'), 'bajar');
  assert.equal(proponerCambio(dos([12, 12, 12], [10, 9, 8]), 'empuje', 'flexion'), null);
});
test('una serie sin hacer no cuenta como fallo', () => {
  assert.equal(proponerCambio(dos([12], [12]), 'empuje', 'flexion'), null);
});
test('no propone más allá de los extremos', () => {
  assert.equal(proponerCambio(dos([15, 15, 15], [15, 15, 15], 'flexion_arquera'), 'empuje', 'flexion_arquera'), null);
  assert.equal(proponerCambio(dos([1, 1, 1], [1, 1, 1], 'flexion_pared'), 'empuje', 'flexion_pared'), null);
});
test('racha: la semana en curso no la corta', () => {
  const s = ['2026-12-07', '2026-12-09', '2026-12-13', '2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21'].map(d => ses(d + 'T10:00:00'));
  assert.equal(rachaSemanal(s, new Date(2026, 11, 23)), 2);
  assert.equal(rachaSemanal([...s, ses('2026-12-22T10:00:00'), ses('2026-12-23T10:00:00')], new Date(2026, 11, 23)), 3);
  assert.equal(rachaSemanal(s, new Date(2027, 0, 5)), 0);
  assert.equal(rachaSemanal([], new Date()), 0);
});
test('mejores marcas y fecha local', () => {
  assert.equal(mejoresMarcas(dos([8, 12, 10], [9, 11, 7])).flexion.valor, 12);
  assert.equal(fechaLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

const copia = () => ({
  app: 'calistenia', version: 1, fecha: '2026-12-23T10:00:00.000Z',
  datos: { perfil: { edad: 35, altura: 175, cintura: null, principal: 'grasa', secundario: null, nivel: 'principiante', barra: true, paralelas: false, meta: { inicial: 82, meta: 76, direccion: 'bajar' } }, niveles: { empuje: 1 } },
  pesos: [{ fecha: '2026-12-23', peso: 82, cintura: null }], sesiones: dos([8, 9, 10], [9, 9, 9]),
});
test('acepta una copia válida', () => assert.equal(validarCopia(JSON.stringify(copia())).ok, true));
test('rechaza copias inválidas', () => {
  const mal = f => { const c = copia(); f(c); return JSON.stringify(c); };
  const casos = ['', 'hola', 'null', '[]', '{}',
    mal(c => { c.app = 'otra'; }), mal(c => { c.version = 99; }), mal(c => { c.datos.perfil = null; }),
    mal(c => { c.datos.perfil.principal = 'volar'; }), mal(c => { c.pesos[0].peso = 'x'; }),
    mal(c => { c.sesiones[0].ejercicios[0].id = 'inventado'; }), mal(c => { c.sesiones[0].ejercicios[0].valores = ['a']; }),
    mal(c => { delete c.sesiones; }), mal(c => { c.datos.niveles.empuje = 40; }), mal(c => { c.sesiones[0].inicio = 'ayer'; })];
  casos.forEach((t, i) => { const r = validarCopia(t); assert.equal(r.ok, false, `caso ${i}`); assert.ok(r.error); });
});
