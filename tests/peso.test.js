import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularIMC, rangoSaludable, clasificar, sugerirPeso, avancePeso, leerNumero } from '../js/peso.js';

const base = { edad: 35, altura: 175, principal: 'grasa', secundario: null };

test('IMC, rango y clasificación', () => {
  assert.equal(calcularIMC(82, 175), 26.8);
  assert.deepEqual(rangoSaludable(175), { min: 57, max: 76 });
  assert.equal(clasificar(26.8, 35), 'sobrepeso');
  assert.equal(clasificar(24.9, 35), 'saludable');
  assert.equal(clasificar(18.4, 35), 'bajo peso');
  assert.equal(clasificar(30, 35), 'obesidad');
});
test('menor de 18: sin clasificación ni peso sugerido', () => {
  assert.equal(clasificar(26.8, 17), null);
  assert.equal(sugerirPeso({ ...base, edad: 17, peso: 82 }), null);
});
test('bajar grasa encima del rango: máximo saludable', () => {
  const s = sugerirPeso({ ...base, peso: 82 });
  assert.equal(s.meta, 76); assert.equal(s.direccion, 'bajar');
  assert.equal(s.semanas, 15); assert.equal(s.etapa, false);
});
test('si falta más del 10%, propone una etapa', () => {
  const s = sugerirPeso({ ...base, peso: 100 });
  assert.equal(s.meta, 90); assert.equal(s.etapa, true);
});
test('bajar grasa en rango: 5% y piso de IMC 20', () => {
  assert.equal(sugerirPeso({ ...base, peso: 74 }).meta, 70.3);
  assert.equal(sugerirPeso({ ...base, peso: 62 }).meta, 61.3);
  assert.equal(sugerirPeso({ ...base, peso: 60 }).direccion, 'mantener');
});
test('debajo del rango nunca sugiere bajar', () => {
  for (const principal of ['grasa', 'musculo', 'fuerza', 'dominada']) {
    const s = sugerirPeso({ ...base, principal, peso: 50 });
    assert.equal(s.direccion, 'subir'); assert.ok(s.meta >= 57, principal);
  }
});
test('ganar músculo', () => {
  const s = sugerirPeso({ ...base, principal: 'musculo', peso: 70 });
  assert.equal(s.meta, 72.8); assert.equal(s.direccion, 'subir');
  assert.equal(sugerirPeso({ ...base, principal: 'musculo', peso: 90 }).direccion, 'mantener');
});
test('habilidad: mantiene en rango, baja encima', () => {
  assert.equal(sugerirPeso({ ...base, principal: 'dominada', peso: 70 }).direccion, 'mantener');
  assert.equal(sugerirPeso({ ...base, principal: 'dominada', peso: 82 }).meta, 76);
});
test('el secundario modera el ritmo', () => {
  assert.equal(sugerirPeso({ ...base, secundario: 'musculo', peso: 82 }).ritmo, 0.29);
  assert.equal(sugerirPeso({ ...base, peso: 82 }).ritmo, 0.41);
  const lento = sugerirPeso({ ...base, principal: 'musculo', secundario: 'grasa', peso: 70 });
  assert.equal(lento.ritmo, 0.11);
});
test('recorriendo todos los pesos: la sugerencia nunca queda bajo lo saludable', () => {
  for (let altura = 140; altura <= 210; altura += 5)
    for (let peso = 35; peso <= 200; peso++)
      for (const principal of ['grasa', 'musculo', 'fuerza']) {
        const s = sugerirPeso({ ...base, altura, peso, principal });
        if (s.direccion !== 'mantener') assert.ok(calcularIMC(s.meta, altura) >= 18.5, `${altura} ${peso} ${principal}`);
        if (s.direccion === 'bajar') assert.ok(s.meta < peso);
        if (s.direccion === 'subir') assert.ok(s.meta > peso);
      }
});
test('avance hacia la meta', () => {
  assert.equal(avancePeso({ inicial: 82, meta: 76 }, 79), 0.5);
  assert.equal(avancePeso({ inicial: 82, meta: 76 }, 84), 0);
  assert.equal(avancePeso({ inicial: 82, meta: 76 }, 75), 1);
  assert.equal(avancePeso({ inicial: 70, meta: 72.8 }, 72.8), 1);
  assert.equal(avancePeso({ inicial: 70, meta: 70 }, 70), 1);
});
test('lee números con coma y rechaza basura', () => {
  assert.equal(leerNumero('82,5', 30, 300), 82.5);
  assert.equal(leerNumero(' 82.5 ', 30, 300), 82.5);
  for (const malo of ['', 'abc', '8 2', '1e2', '-80', '500', '8,2,5']) assert.equal(leerNumero(malo, 30, 300), null, malo);
});
