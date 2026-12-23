import test from 'node:test';
import assert from 'node:assert/strict';
import { EJERCICIOS, FAMILIAS, OBJETIVOS, nivelesIniciales, armarDia, siguienteDia } from '../js/rutina.js';

const perfil = (o = {}) => ({ principal: 'grasa', secundario: null, nivel: 'principiante', barra: true, paralelas: false, ...o });
const armar = (dia, p) => armarDia(dia, p, nivelesIniciales(p.nivel));

test('el catálogo está completo', () => {
  for (const [f, ids] of Object.entries(FAMILIAS)) for (const id of ids) {
    assert.ok(EJERCICIOS[id], `${f}: ${id}`);
    assert.ok(EJERCICIOS[id].desc.length > 20, id);
  }
});
test('toda combinación arma un día válido', () => {
  const objs = Object.keys(OBJETIVOS);
  for (const principal of objs) for (const secundario of [null, ...objs.filter(o => o !== principal)])
    for (const nivel of ['principiante', 'intermedio', 'avanzado'])
      for (const barra of [true, false]) for (const paralelas of [true, false])
        for (const dia of ['A', 'B', 'C']) {
          const r = armar(dia, perfil({ principal, secundario, nivel, barra, paralelas }));
          const ids = r.map(e => e.id);
          assert.equal(new Set(ids).size, ids.length, 'sin repetidos');
          assert.ok(r.length >= 4 && r.length <= 7, `${r.length}`);
          for (const e of r) {
            assert.ok(e.min > 0 && e.max >= e.min && e.series >= 2);
            if (!barra) assert.notEqual(EJERCICIOS[e.id].equipo, 'barra', e.id);
            if (!paralelas) assert.notEqual(EJERCICIOS[e.id].equipo, 'paralelas', e.id);
          }
        }
});
test('esquema según el objetivo principal', () => {
  const flex = o => armar('A', perfil({ principal: o })).find(e => e.familia === 'empuje');
  const s = e => [e.series, e.min, e.max, e.descanso];
  assert.deepEqual(s(flex('grasa')), [3, 10, 15, 60]);
  assert.deepEqual(s(flex('musculo')), [4, 8, 12, 90]);
  assert.deepEqual(s(flex('fuerza')), [4, 4, 8, 150]);
});
test('las dominadas usan su propio rango', () => {
  const d = armar('A', perfil({ nivel: 'avanzado' })).find(e => e.id === 'dominada');
  assert.deepEqual([d.min, d.max], [3, 8]);
});
test('el secundario suma ejercicios', () => {
  const solo = armar('A', perfil()).length;
  const con = armar('A', perfil({ secundario: 'dominada' })).length;
  assert.ok(con > solo && con <= solo + 2);
});
test('muscle-up no aparece si todavía no hay dominadas', () => {
  const ids = armar('A', perfil({ principal: 'muscleup' })).map(e => e.familia);
  assert.ok(!ids.includes('muscleup'));
  assert.ok(armar('A', perfil({ principal: 'muscleup', nivel: 'avanzado' })).some(e => e.familia === 'muscleup'));
});
test('rota por orden', () => {
  assert.equal(siguienteDia(null), 'A'); assert.equal(siguienteDia('A'), 'B');
  assert.equal(siguienteDia('B'), 'C'); assert.equal(siguienteDia('C'), 'A');
});
