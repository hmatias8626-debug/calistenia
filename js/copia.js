import { EJERCICIOS, FAMILIAS, OBJETIVOS, NIVELES } from './rutina.js';

export const VERSION_COPIA = 1;

const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const oNulo = (v, ok) => v === null || v === undefined || ok(v);
const fechaISO = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));
const pesoOk = v => num(v, 30, 300);
const tiene = (objeto, clave) => typeof clave === 'string' && Object.hasOwn(objeto, clave);

const perfilOk = p => p && typeof p === 'object'
  && num(p.edad, 10, 100) && num(p.altura, 120, 230)
  && tiene(OBJETIVOS, p.principal) && oNulo(p.secundario, v => tiene(OBJETIVOS, v)) && tiene(NIVELES, p.nivel)
  && typeof p.barra === 'boolean' && typeof p.paralelas === 'boolean'
  && oNulo(p.meta, m => pesoOk(m.inicial) && pesoOk(m.meta));

const nivelesOk = n => n && typeof n === 'object' && Object.entries(n).every(([f, i]) =>
  tiene(FAMILIAS, f) && Number.isInteger(i) && i >= 0 && i < FAMILIAS[f].length);

const registroOk = r => r && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) && pesoOk(r.peso) && oNulo(r.cintura, v => num(v, 40, 250));

const ejercicioOk = e => e && tiene(FAMILIAS, e.familia) && tiene(EJERCICIOS, e.id) && FAMILIAS[e.familia].includes(e.id)
  && num(e.series, 1, 20) && num(e.min, 1, 1000) && num(e.max, 1, 1000) && num(e.descanso, 0, 3600)
  && ['reps', 'tiempo'].includes(e.tipo) && Array.isArray(e.valores) && e.valores.every(v => num(v, 0, 9999));

const sesionOk = s => s && typeof s.id === 'string' && ['A', 'B', 'C'].includes(s.dia)
  && fechaISO(s.inicio) && oNulo(s.fin, fechaISO)
  && Array.isArray(s.ejercicios) && s.ejercicios.length > 0 && s.ejercicios.every(ejercicioOk)
  && Number.isInteger(s.indice) && s.indice >= 0 && s.indice < s.ejercicios.length;

/** Revisa el archivo completo antes de tocar la base. */
export function validarCopia(texto) {
  const mal = error => ({ ok: false, error });
  let c;
  try { c = JSON.parse(texto); } catch { return mal('El archivo no es una copia de seguridad válida.'); }
  if (!c || c.app !== 'calistenia') return mal('Este archivo no es una copia de esta app.');
  if (c.version !== VERSION_COPIA) return mal('La copia es de otra versión de la app. Actualizá la app y probá de nuevo.');
  const completa = perfilOk(c.datos?.perfil) && nivelesOk(c.datos?.niveles)
    && Array.isArray(c.pesos) && c.pesos.length > 0 && c.pesos.every(registroOk)
    && Array.isArray(c.sesiones) && c.sesiones.every(sesionOk);
  return completa ? { ok: true, copia: c } : mal('La copia está incompleta o dañada. Tus datos actuales no cambiaron.');
}
