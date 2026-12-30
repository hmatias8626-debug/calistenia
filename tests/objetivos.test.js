import test from 'node:test';
import assert from 'node:assert/strict';
import { avanceObjetivo } from '../js/objetivos.js';
import { nivelesIniciales, OBJETIVOS, EJERCICIOS } from '../js/rutina.js';
import { GUIAS } from '../js/guias.js';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const datos = (o = {}) => ({ perfil: { barra: true, meta: { inicial: 82, meta: 76, direccion: 'bajar' } }, niveles: nivelesIniciales('principiante'), pesoActual: 79, sesiones: [], ...o });

test('avance por objetivo', () => {
  assert.equal(avanceObjetivo('grasa', datos()).fraccion, 0.5);
  assert.equal(avanceObjetivo('musculo', datos()).fraccion, null);
  assert.equal(avanceObjetivo('dominada', datos()).fraccion, 0);
  assert.equal(avanceObjetivo('dominada', datos({ perfil: { barra: false } })).fraccion, null);
  const hecha = [{ fin: 'x', inicio: '2026-12-01', ejercicios: [{ id: 'dominada', valores: [1] }] }];
  assert.equal(avanceObjetivo('dominada', datos({ sesiones: hecha })).fraccion, 1);
});
test('siempre entre 0 y 1, incluso sin meta de peso', () => {
  for (const o of Object.keys(OBJETIVOS)) for (const n of ['principiante', 'intermedio', 'avanzado']) {
    const a = avanceObjetivo(o, datos({ niveles: nivelesIniciales(n), perfil: { barra: true, meta: null } }));
    assert.ok(a.texto); assert.ok(a.fraccion === null || (a.fraccion >= 0 && a.fraccion <= 1), o);
  }
});
test('la versión que muestra Ajustes es la publicada', () => {
  const n = (f, re) => readFileSync(f, 'utf8').match(re)[1];
  assert.equal(n('js/app.js', /const VERSION = (\d+)/), n('sw.js', /calistenia-v(\d+)/));
});
test('el modo sin internet incluye todos los archivos', () => {
  const sw = readFileSync('sw.js', 'utf8');
  for (const f of readdirSync('js')) assert.ok(sw.includes(`'js/${f}'`), f);
  for (const f of readdirSync('medios')) assert.ok(sw.includes(`'medios/${f}'`), f);
  for (const [id, g] of Object.entries(GUIAS)) { assert.ok(EJERCICIOS[id], id); assert.ok(!g.video || existsSync(g.video), g.video); assert.ok(g.pasos.length && g.errores.length && g.ayuda, id); }
  for (const [, f] of sw.matchAll(/'((?:js|iconos|medios)\/[^']+)'/g)) assert.ok(existsSync(f), f);
});
