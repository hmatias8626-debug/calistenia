import { FAMILIAS, REQUIERE_BARRA } from './rutina.js';
import { avancePeso } from './peso.js';
import { mejoresMarcas } from './estadisticas.js';

const kg = n => n.toLocaleString('es-AR', { maximumFractionDigits: 1 });
const CAMINOS = {
  dominada: ['colgarse', 'remo_inclinado', 'dominada_negativa', 'dominada'],
  muscleup: ['colgarse', 'remo_inclinado', 'dominada_negativa', 'dominada', 'transicion_negativa', 'muscle_up'],
  manos: FAMILIAS.manos,
  pistol: FAMILIAS.piernas,
};
const NOMBRE_META = { dominada: 'la dominada', muscleup: 'el muscle-up', manos: 'la parada libre', pistol: 'la sentadilla a una pierna' };

/** Avance de 0 a 1 y una frase que lo explica. fraccion null = no hay nada que medir. */
export function avanceObjetivo(objetivo, { perfil, niveles, pesoActual, sesiones }) {
  if (REQUIERE_BARRA.includes(objetivo) && !perfil.barra)
    return { fraccion: null, texto: 'Para este objetivo necesitás una barra. Cuando tengas una, activala en Ajustes.' };

  if (objetivo === 'grasa' || objetivo === 'musculo') {
    const m = perfil.meta;
    const direccion = objetivo === 'grasa' ? 'bajar' : 'subir';
    if (!m || m.direccion !== direccion)
      return { fraccion: null, texto: objetivo === 'grasa' ? 'Mantené tu peso y sumá entrenamientos.' : 'Se mide con tus series: buscá sumar repeticiones cada semana.' };
    const fraccion = avancePeso(m, pesoActual);
    return { fraccion, texto: fraccion >= 1 ? `Llegaste a tu meta de ${kg(m.meta)} kg.` : `Vas por ${kg(pesoActual)} kg. Tu meta es ${kg(m.meta)} kg.` };
  }

  if (objetivo === 'fuerza') {
    const fams = ['empuje', perfil.barra ? 'traccionBarra' : 'traccionLibre', 'piernas', 'abdomen'];
    const pasos = fams.reduce((n, f) => n + niveles[f], 0);
    const total = fams.reduce((n, f) => n + FAMILIAS[f].length - 1, 0);
    return { fraccion: pasos / total, texto: `Superaste ${pasos} de ${total} niveles entre empuje, tracción, piernas y abdomen.` };
  }

  const camino = CAMINOS[objetivo];
  if (mejoresMarcas(sesiones)[camino.at(-1)]) return { fraccion: 1, texto: `¡Lograste ${NOMBRE_META[objetivo]}!` };
  const t = Math.min(niveles.traccionBarra, 3);
  const paso = { dominada: t, muscleup: t < 3 ? t : 3 + niveles.muscleup, manos: niveles.manos, pistol: niveles.piernas }[objetivo];
  const faltan = camino.length - paso;
  return { fraccion: paso / camino.length, texto: faltan === 1 ? `Estás en el último paso hacia ${NOMBRE_META[objetivo]}.` : `Te faltan ${faltan} pasos para ${NOMBRE_META[objetivo]}.` };
}
