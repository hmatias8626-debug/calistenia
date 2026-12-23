import test from 'node:test';
import assert from 'node:assert/strict';
import { aporteEjercicio, tendencia, proyectar, sumarDias } from '../js/proyeccion.js';

const hoy = '2026-12-23';
const cerca = (a, b, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} no es ${b}`);
const serie = (inicio, porSemana, n = 5) => Array.from({ length: n }, (_, i) => ({ fecha: sumarDias(hoy, (i - n + 1) * 7), peso: inicio + porSemana * i }));
const sesion = (haceDias, min) => { const i = new Date(sumarDias(hoy, -haceDias) + 'T18:00:00'); return { inicio: i.toISOString(), fin: new Date(+i + min * 60000).toISOString(), ejercicios: [{ valores: [10] }] }; };
const meta = { meta: 76 };

test('aporte: 80 kg, 3 sesiones semanales de 40 minutos', () => {
  const s = [0, 1, 2, 3].flatMap(k => [27 - k * 7, 25 - k * 7, 23 - k * 7].map(d => sesion(d, 40)));
  const a = aporteEjercicio(s, 80, hoy);
  cerca(a.kcalSemana, 448, 1); cerca(a.kgSemana, 0.058, 0.001);
});
test('aporte: ignora sesiones viejas, vacías o abiertas y recorta las olvidadas', () => {
  assert.equal(aporteEjercicio([sesion(40, 40), { ...sesion(1, 40), fin: null }, { ...sesion(1, 40), ejercicios: [{ valores: [] }] }], 80, hoy), null);
  cerca(aporteEjercicio([sesion(1, 600)], 80, hoy).kcalSemana, 336, 1);
});
test('sin 4 pesadas en 3 semanas no hay tendencia', () => {
  assert.equal(tendencia(serie(82, -0.5, 3), hoy), null);
  assert.equal(tendencia([0, 1, 2, 3, 4].map(d => ({ fecha: sumarDias(hoy, d - 4), peso: 82 })), hoy), null);
  assert.equal(tendencia(serie(82, -0.5).map(p => ({ ...p, fecha: sumarDias(p.fecha, -25) })), hoy), null);
});
test('real: sigue las pesadas y el margen crece con la distancia', () => {
  const a = proyectar({ pesos: serie(82, -0.4), meta, fecha: sumarDias(hoy, 28), hoy });
  const b = proyectar({ pesos: serie(82, -0.4), meta, fecha: sumarDias(hoy, 56), hoy });
  assert.equal(a.tipo, 'real'); cerca(a.peso, 78.8); cerca(b.peso, 77.2);
  assert.ok(b.max - b.min > a.max - a.min); assert.equal(a.rapido, false);
  assert.equal(a.llegada, sumarDias(hoy, 77));
});
test('no proyecta más allá de la meta', () => {
  const r = proyectar({ pesos: serie(82, -0.4), meta: { meta: 80 }, fecha: sumarDias(hoy, 90), hoy });
  assert.equal(r.peso, 80); assert.equal(r.llegada, sumarDias(hoy, 7));
});
test('si el peso va para el otro lado, lo muestra y no inventa llegada', () => {
  const r = proyectar({ pesos: serie(80, 0.3), meta, fecha: sumarDias(hoy, 28), hoy });
  cerca(r.peso, 82.4); assert.equal(r.llegada, null);
});
test('avisa si baja más del 1% por semana', () => {
  assert.equal(proyectar({ pesos: serie(90, -1.2), meta, fecha: sumarDias(hoy, 14), hoy }).rapido, true);
});
test('orientativa: usa el ritmo del plan y no da margen', () => {
  const r = proyectar({ pesos: [{ fecha: hoy, peso: 82 }], meta, fecha: sumarDias(hoy, 28), hoy });
  assert.equal(r.tipo, 'plan'); cerca(r.peso, 80.36); assert.equal(r.min, null);
  assert.equal(proyectar({ pesos: [{ fecha: hoy, peso: 82 }], meta: { meta: 82 }, fecha: sumarDias(hoy, 28), hoy }).peso, 82);
});
test('con la meta alcanzada no sigue bajando', () => {
  const m = { meta: 76, direccion: 'bajar' };
  const r = proyectar({ pesos: serie(82, -1.5), meta: m, fecha: sumarDias(hoy, 56), hoy });
  cerca(r.peso, 76); assert.equal(r.llego, true); assert.equal(r.llegada, null); assert.equal(r.rapido, true);
  assert.equal(proyectar({ pesos: [{ fecha: hoy, peso: 75 }], meta: m, fecha: sumarDias(hoy, 56), hoy }).peso, 75);
});
