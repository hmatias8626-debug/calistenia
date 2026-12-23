// Cálculos de IMC y peso sugerido. Los rangos son para adultos.
const IMC_MIN = 18.5;
const IMC_MAX = 24.9;
const IMC_PISO_BAJADA = 20;

const redondear = (n, d = 1) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
const haciaArriba = n => Math.ceil(n * 10 - 1e-9) / 10;
const m2 = altura => (altura / 100) ** 2;

export const calcularIMC = (peso, altura) => redondear(peso / m2(altura));

/** Rango en kilos enteros, redondeado hacia adentro. */
export const rangoSaludable = altura => ({
  min: Math.ceil(IMC_MIN * m2(altura)),
  max: Math.floor(IMC_MAX * m2(altura)),
});

export function clasificar(imc, edad) {
  if (edad < 18) return null;
  if (imc < IMC_MIN) return 'bajo peso';
  if (imc <= IMC_MAX) return 'saludable';
  return imc < 30 ? 'sobrepeso' : 'obesidad';
}

/** Devuelve null para menores de 18. */
export function sugerirPeso({ edad, peso, altura, principal, secundario }) {
  if (edad < 18) return null;
  const imc = calcularIMC(peso, altura);
  const { min, max } = rangoSaludable(altura);
  const debajo = imc < IMC_MIN;
  const encima = imc > IMC_MAX;
  let meta = peso;
  let etapa = false;

  if (debajo) {
    meta = principal === 'musculo' ? Math.max(min, redondear(peso * 1.04)) : min;
  } else if (principal === 'musculo') {
    if (!encima) meta = redondear(peso * 1.04);
  } else if (encima) {
    etapa = (peso - max) / peso > 0.1;
    meta = etapa ? redondear(peso * 0.9) : max;
  } else if (principal === 'grasa') {
    const piso = haciaArriba(IMC_PISO_BAJADA * m2(altura));
    meta = Math.min(peso, Math.max(piso, redondear(peso * 0.95)));
  }
  return { meta, etapa, ...planPeso(peso, meta, secundario) };
}

/** Dirección, ritmo semanal y semanas para ir de un peso a otro. */
export function planPeso(peso, meta, secundario) {
  if (meta === peso) return { direccion: 'mantener', ritmo: 0, semanas: 0 };
  const direccion = meta < peso ? 'bajar' : 'subir';
  const pct = direccion === 'bajar'
    ? (secundario === 'musculo' ? 0.0035 : 0.005)
    : (secundario === 'grasa' ? 0.0015 : 0.0025);
  const ritmo = peso * pct;
  return { direccion, ritmo: redondear(ritmo, 2), semanas: Math.ceil(Math.abs(peso - meta) / ritmo) };
}

export function avancePeso({ inicial, meta }, actual) {
  if (inicial === meta) return 1;
  return Math.min(1, Math.max(0, (actual - inicial) / (meta - inicial)));
}

/** Acepta coma o punto decimal. Devuelve null si no es un número dentro del rango. */
export function leerNumero(texto, min, max) {
  const t = String(texto).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}
