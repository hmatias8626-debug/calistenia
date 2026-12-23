export const META_SEMANAL = 3;

export function fechaLocal(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const lunes = (d, semanas = 0) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + semanas * 7);

function porSemana(sesiones) {
  const cuenta = {};
  for (const s of sesiones) {
    if (!s.fin) continue;
    const k = fechaLocal(lunes(new Date(s.inicio)));
    cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  return cuenta;
}

export const estaSemana = (sesiones, hoy = new Date()) => porSemana(sesiones)[fechaLocal(lunes(hoy))] ?? 0;

/** Semanas seguidas con la meta cumplida. La semana en curso suma si ya llegó, y si no, no corta. */
export function rachaSemanal(sesiones, hoy = new Date()) {
  const cuenta = porSemana(sesiones);
  const cumple = n => (cuenta[fechaLocal(lunes(hoy, n))] ?? 0) >= META_SEMANAL;
  let racha = cumple(0) ? 1 : 0;
  for (let n = -1; cumple(n); n--) racha++;
  return racha;
}

export function mejoresMarcas(sesiones) {
  const marcas = {};
  for (const s of sesiones) {
    if (!s.fin) continue;
    for (const e of s.ejercicios) for (const valor of e.valores)
      if (valor > (marcas[e.id]?.valor ?? 0)) marcas[e.id] = { valor, fecha: s.inicio, tipo: e.tipo };
  }
  return marcas;
}
