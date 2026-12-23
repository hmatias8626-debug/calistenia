// Estimación del peso a una fecha y aporte de los ejercicios. Son aproximaciones, no promesas.
import { fechaLocal } from './estadisticas.js';
import { planPeso } from './peso.js';

const DIA = 86400000;
const KCAL_POR_KG = 7700;
const MET_EXTRA = 2.8;         // calistenia moderada (3,8 MET) menos lo que se gasta en reposo (1)
const MINUTOS_MAX = 90;        // una sesión olvidada abierta no cuenta como horas de ejercicio
export const MIN_PESADAS = 4;
export const MIN_DIAS = 21;
export const MAX_SEMANAS = 26;

const dia = f => Math.round(Date.parse(f + 'T12:00:00Z') / DIA);
export const sumarDias = (fecha, n) => new Date(Date.parse(fecha + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);

/** Promedio semanal de las últimas 4 semanas. null si no hubo entrenamientos. */
export function aporteEjercicio(sesiones, peso, hoy = fechaLocal()) {
  const d = dia(hoy);
  const ultimas = sesiones.filter(s => s.fin && s.ejercicios.some(e => e.valores.length))
    .map(s => ({ dia: dia(fechaLocal(new Date(s.inicio))), min: Math.min(MINUTOS_MAX, Math.max(0, (Date.parse(s.fin) - Date.parse(s.inicio)) / 60000)) }))
    .filter(s => s.dia <= d && d - s.dia < 28);
  if (!ultimas.length) return null;
  const semanas = Math.max(7, d - Math.min(...ultimas.map(s => s.dia)) + 1) / 7;
  const kcal = ultimas.reduce((n, s) => n + s.min, 0) / 60 * MET_EXTRA * peso / semanas;
  return { kcalSemana: kcal, kgSemana: kcal / KCAL_POR_KG };
}

/** Recta que mejor sigue las pesadas de las últimas 8 semanas. null si todavía no alcanzan. */
export function tendencia(pesos, hoy = fechaLocal()) {
  const d = dia(hoy);
  const p = pesos.map(r => [dia(r.fecha) - d, r.peso]).filter(([x]) => x <= 0 && x >= -56);
  if (p.length < MIN_PESADAS || p.at(-1)[0] - p[0][0] < MIN_DIAS || p.at(-1)[0] < -21) return null;
  const n = p.length, mx = p.reduce((s, [x]) => s + x, 0) / n, my = p.reduce((s, [, y]) => s + y, 0) / n;
  const sxx = p.reduce((s, [x]) => s + (x - mx) ** 2, 0);
  const pendiente = p.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / sxx;
  const enX = x => my + pendiente * (x - mx);
  // El peso varía al menos medio kilo de un día a otro, aunque las pesadas queden justo en la recta.
  const desvio = Math.max(0.5, Math.sqrt(p.reduce((s, [x, y]) => s + (y - enX(x)) ** 2, 0) / (n - 2)));
  return { enX, porSemana: pendiente * 7, margen: x => 2 * desvio * Math.sqrt(1 / n + (x - mx) ** 2 / sxx) };
}

/**
 * Peso estimado para una fecha futura.
 * tipo 'real': según las pesadas. tipo 'plan': orientativo, según el ritmo previsto hacia la meta.
 */
export function proyectar({ pesos, meta, secundario, fecha, hoy = fechaLocal() }) {
  const dias = dia(fecha) - dia(hoy);
  const actual = pesos.at(-1).peso;
  const real = tendencia(pesos, hoy);
  const base = real ? real.enX(0) : actual;
  const objetivo = meta?.meta ?? null;
  const plan = objetivo === null ? null : planPeso(actual, objetivo, secundario);
  const signo = { bajar: -1, subir: 1 }[meta?.direccion ?? plan?.direccion] ?? 0;
  const llego = signo !== 0 && (actual - objetivo) * signo >= 0;
  const porSemana = real ? real.porSemana : llego ? 0 : signo * (plan?.ritmo ?? 0);
  let peso = base + porSemana * dias / 7;
  let llegada = null;
  if (llego && porSemana * signo >= 0) peso = base;   // ya llegó: la idea es mantenerse, no seguir de largo
  else if (signo && porSemana * signo > 0.02) {
    const faltan = Math.max(0, Math.ceil((objetivo - base) / porSemana * 7 - 1e-6));
    if (faltan <= MAX_SEMANAS * 7) llegada = sumarDias(hoy, faltan);
    if (faltan <= dias) peso = objetivo;   // al llegar a la meta, la idea es mantenerse
  }
  const margen = real ? real.margen(dias) : null;
  return {
    tipo: real ? 'real' : 'plan', fecha, peso, porSemana, llegada, llego,
    min: margen === null ? null : peso - margen, max: margen === null ? null : peso + margen,
    rapido: !!real && porSemana < -0.01 * actual,
  };
}
