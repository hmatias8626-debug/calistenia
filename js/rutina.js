export const OBJETIVOS = {
  grasa: 'Bajar grasa',
  musculo: 'Ganar músculo',
  fuerza: 'Fuerza general',
  dominada: 'Primera dominada',
  muscleup: 'Muscle-up',
  manos: 'Parada de manos',
  pistol: 'Sentadilla a una pierna',
};
export const REQUIERE_BARRA = ['dominada', 'muscleup'];
export const NIVELES = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' };

const E = (nombre, desc, extra = {}) => ({ nombre, desc, tipo: 'reps', ...extra });
const seg = { tipo: 'tiempo' };
const rango = (min, max) => ({ rango: [min, max] });
const barra = { equipo: 'barra' };
const paralelas = { equipo: 'paralelas' };
const lado = { porLado: true };

export const EJERCICIOS = {
  flexion_pared: E('Flexión en pared', 'Manos en la pared a la altura del pecho. Bajá con el cuerpo recto y empujá.'),
  flexion_inclinada: E('Flexión inclinada', 'Manos en un banco o mesa firme. Llevá el pecho al borde sin hundir la cadera.'),
  flexion_rodillas: E('Flexión con rodillas', 'Rodillas apoyadas y línea recta hasta los hombros. Codos a unos 45 grados.'),
  flexion: E('Flexión', 'Cuerpo recto de talones a cabeza. Bajá hasta casi tocar el piso y empujá.'),
  flexion_diamante: E('Flexión diamante', 'Manos juntas debajo del pecho. Bajá con los codos cerca del cuerpo.'),
  flexion_arquera: E('Flexión arquera', 'Manos bien abiertas. Bajá hacia un lado mientras el otro brazo queda estirado.', { ...rango(4, 8), ...lado }),

  fondos_apoyo: E('Apoyo en paralelas', 'Brazos estirados y hombros lejos de las orejas. Sostené la posición.', { ...seg, ...paralelas }),
  fondos_negativos: E('Fondos negativos', 'Empezá arriba y bajá en 3 a 5 segundos. Volvé a subir con ayuda de los pies.', { ...paralelas, ...rango(3, 5) }),
  fondos: E('Fondos', 'Bajá hasta que los codos queden a 90 grados y empujá sin balancearte.', { ...paralelas, ...rango(5, 10) }),

  colgarse: E('Colgarse de la barra', 'Agarre firme, hombros activos y cuerpo quieto. Sostené la posición.', { ...seg, ...barra }),
  remo_inclinado: E('Remo inclinado', 'Con una barra baja, cuerpo recto y talones en el piso. Llevá el pecho a la barra.', barra),
  dominada_negativa: E('Dominada negativa', 'Subí con un salto o un banco y bajá lo más lento que puedas.', { ...barra, ...rango(3, 5) }),
  dominada: E('Dominada', 'Desde los brazos estirados, subí hasta pasar el mentón por la barra. Bajá con control.', { ...barra, ...rango(3, 8) }),
  dominada_arquera: E('Dominada arquera', 'Agarre ancho. Subí hacia una mano mientras el otro brazo se estira.', { ...barra, ...rango(2, 5), ...lado }),
  escapulares: E('Dominada escapular', 'Colgado y con los brazos estirados, bajá los hombros para subir apenas el cuerpo.', { ...barra, ...rango(5, 10) }),
  dominada_asistida: E('Dominada asistida', 'Ayudate con una banda o con los pies en un banco. Usá la menor ayuda posible.', { ...barra, ...rango(4, 8) }),

  remo_toalla: E('Remo con toalla', 'Toalla alrededor de una columna o poste firme. Inclinate hacia atrás y tirá con la espalda.'),
  remo_mesa: E('Remo bajo mesa', 'Debajo de una mesa pesada que no se mueva: probala antes. Llevá el pecho al borde.', rango(5, 12)),

  sentadilla_silla: E('Sentadilla a silla', 'Bajá hasta tocar la silla y subí sin impulso, con las rodillas en línea con los pies.'),
  sentadilla: E('Sentadilla', 'Pies al ancho de los hombros. Bajá con la espalda firme y los talones apoyados.'),
  zancada: E('Zancada', 'Dá un paso atrás y bajá hasta que la rodilla casi toque el piso.', lado),
  bulgara: E('Sentadilla búlgara', 'Pie de atrás sobre un banco. Bajá derecho y cargá la pierna de adelante.', { ...lado, ...rango(6, 12) }),
  pistol_asistida: E('Sentadilla a una pierna asistida', 'Sostenete de un marco o poste. Bajá en una pierna con la menor ayuda posible.', { ...lado, ...rango(4, 8) }),
  pistol: E('Sentadilla a una pierna', 'Una pierna estirada al frente. Bajá con control y subí sin apoyar el otro pie.', { ...lado, ...rango(2, 6) }),
  subida_escalon: E('Subida al escalón', 'Subí a un escalón o banco firme empujando solo con la pierna de arriba.', { ...lado, ...rango(6, 12) }),
  pistol_silla: E('Una pierna a la silla', 'Sentate y parate de una silla usando una sola pierna.', { ...lado, ...rango(4, 8) }),

  plancha_rodillas: E('Plancha con rodillas', 'Antebrazos y rodillas apoyados. Abdomen firme y línea recta.', seg),
  plancha: E('Plancha', 'Antebrazos y pies apoyados. No dejes caer la cadera.', seg),
  hueco: E('Hueco sostenido', 'Boca arriba, zona lumbar pegada al piso. Levantá hombros y piernas estiradas.', seg),
  elevacion_rodillas: E('Elevación de rodillas', 'Acostado, llevá las rodillas al pecho sin despegar la zona lumbar al bajar.'),
  elevacion_piernas: E('Elevación de piernas', 'Acostado, subí las piernas estiradas y bajalas lento sin arquear la espalda.', rango(6, 12)),

  pica: E('Flexión en pica', 'Cadera alta, en forma de V invertida. Bajá la cabeza hacia el piso y empujá.', rango(5, 10)),
  pica_elevada: E('Pica elevada', 'Igual que la pica, con los pies sobre un banco firme.', rango(4, 8)),
  manos_pared: E('Parada contra la pared', 'Panza hacia la pared, manos cerca y cuerpo recto. Salí caminando con las manos.', seg),
  manos_libre: E('Parada de manos libre', 'Buscá el equilibrio con los dedos. Practicá en un lugar despejado y aprendé a salir de costado.', { ...seg, ...rango(5, 20) }),

  dominada_explosiva: E('Dominada explosiva', 'Subí lo más rápido que puedas y buscá que la barra llegue al pecho.', { ...barra, ...rango(3, 5) }),
  transicion_negativa: E('Transición negativa', 'Desde arriba de la barra, bajá lento pasando de fondo a dominada.', { ...barra, ...rango(2, 4) }),
  muscle_up: E('Muscle-up', 'Tirón explosivo, inclinate sobre la barra y terminá con los brazos estirados.', { ...barra, ...rango(1, 3) }),

  marcha: E('Marcha con rodillas altas', 'En el lugar, a ritmo ágil. Llevá cada rodilla a la altura de la cadera.', seg),
  escaladores: E('Escaladores', 'En posición de flexión, llevá las rodillas al pecho de forma alternada.', seg),
  burpees: E('Burpees', 'Bajá a posición de flexión, volvé y terminá con un salto. Mantené un ritmo parejo.', rango(6, 12)),
  puente: E('Puente de glúteos', 'Boca arriba y pies apoyados. Subí la cadera y apretá arriba un segundo.'),
  puente_una: E('Puente a una pierna', 'Igual que el puente, con una sola pierna apoyada.', { ...lado, ...rango(6, 12) }),
  superman: E('Superman', 'Boca abajo, levantá brazos y piernas a la vez y sostené un segundo.'),
};

export const FAMILIAS = {
  empuje: ['flexion_pared', 'flexion_inclinada', 'flexion_rodillas', 'flexion', 'flexion_diamante', 'flexion_arquera'],
  fondos: ['fondos_apoyo', 'fondos_negativos', 'fondos'],
  traccionBarra: ['colgarse', 'remo_inclinado', 'dominada_negativa', 'dominada', 'dominada_arquera'],
  traccionLibre: ['remo_toalla', 'remo_mesa'],
  piernas: ['sentadilla_silla', 'sentadilla', 'zancada', 'bulgara', 'pistol_asistida', 'pistol'],
  abdomen: ['plancha_rodillas', 'plancha', 'hueco', 'elevacion_rodillas', 'elevacion_piernas'],
  manos: ['pica', 'pica_elevada', 'manos_pared', 'manos_libre'],
  muscleup: ['dominada_explosiva', 'transicion_negativa', 'muscle_up'],
  dominadaExtra: ['escapulares', 'dominada_asistida'],
  pistolExtra: ['subida_escalon', 'pistol_silla'],
  cardio: ['marcha', 'escaladores', 'burpees'],
  gluteos: ['puente', 'puente_una'],
  espalda: ['superman'],
};

const INICIALES = {
  empuje: [1, 3, 4], fondos: [0, 1, 2], traccionBarra: [0, 2, 3], traccionLibre: [0, 1, 1],
  piernas: [0, 2, 3], abdomen: [0, 1, 3], manos: [0, 1, 2], muscleup: [0, 0, 1], dominadaExtra: [0, 1, 1],
  pistolExtra: [0, 1, 1], cardio: [0, 1, 2], gluteos: [0, 0, 1], espalda: [0, 0, 0],
};

export function nivelesIniciales(nivel) {
  const i = Object.keys(NIVELES).indexOf(nivel);
  return Object.fromEntries(Object.entries(INICIALES).map(([f, v]) => [f, v[i]]));
}

const BASE = {
  A: ['empuje', 'traccion', 'piernas', 'abdomen'],
  B: ['traccion', 'piernas', 'fondos', 'abdomen'],
  C: ['piernas', 'empuje', 'traccion', 'abdomen'],
};
const NIVEL_DOMINADA = FAMILIAS.traccionBarra.indexOf('dominada');

function esquema(principal) {
  if (principal === 'grasa') return { series: 3, min: 10, max: 15, descanso: 60 };
  if (principal === 'musculo') return { series: 4, min: 8, max: 12, descanso: 90 };
  return { series: 4, min: 4, max: 8, descanso: 150 };
}

/** Familias que aporta un objetivo, además de la base. */
function extras(objetivo, dia, perfil, niveles) {
  switch (objetivo) {
    case 'grasa': return ['cardio'];
    case 'musculo': return { A: ['gluteos'], B: ['espalda'], C: ['gluteos', 'espalda'] }[dia];
    case 'fuerza': return dia === 'B' ? ['gluteos'] : ['manos'];
    case 'dominada': return perfil.barra ? ['dominadaExtra'] : [];
    case 'muscleup':
      if (!perfil.barra) return [];
      return niveles.traccionBarra >= NIVEL_DOMINADA ? ['muscleup'] : ['dominadaExtra'];
    case 'manos': return ['manos'];
    case 'pistol': return ['pistolExtra'];
    default: return [];
  }
}

export function armarDia(dia, perfil, niveles) {
  const base = BASE[dia].map(f => {
    if (f === 'traccion') return perfil.barra ? 'traccionBarra' : 'traccionLibre';
    if (f === 'fondos') return perfil.paralelas ? 'fondos' : 'empuje';
    return f;
  });
  const delPrincipal = extras(perfil.principal, dia, perfil, niveles);
  const delSecundario = extras(perfil.secundario, dia, perfil, niveles);
  // Las habilidades van primero, sin cansancio. El resto de los extras va al final.
  const esHabilidad = ['dominada', 'muscleup', 'manos', 'pistol'].includes(perfil.principal);
  const orden = esHabilidad
    ? [...delPrincipal, ...base, ...delSecundario]
    : [...base, ...delPrincipal, ...delSecundario];
  return [...new Set(orden)].map(familia => planificar(familia, niveles, perfil.principal));
}

function planificar(familia, niveles, principal) {
  const id = FAMILIAS[familia][niveles[familia]];
  const e = EJERCICIOS[id];
  const plan = esquema(principal);
  if (e.tipo === 'tiempo') Object.assign(plan, { series: 3, min: 20, max: 40 });
  if (e.rango) [plan.min, plan.max] = e.rango;
  return { familia, id, tipo: e.tipo, ...plan };
}

export const siguienteDia = ultimo => ({ A: 'B', B: 'C', C: 'A' })[ultimo] ?? 'A';
