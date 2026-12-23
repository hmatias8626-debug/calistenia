/** Crea un elemento. Los textos entran como texto, nunca como HTML. */
export function h(etiqueta, props = {}, ...hijos) {
  const svg = ['svg', 'path', 'line', 'circle', 'text', 'rect', 'g', 'title'].includes(etiqueta) && props.svg !== false;
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', etiqueta) : document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false || k === 'svg') continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return el;
}

export const fmt = (n, d = 1) => n.toLocaleString('es-AR', { maximumFractionDigits: d });
export const fmtFecha = iso => {
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso);
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
};
export const reloj = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function aviso(texto, error = false) {
  const zona = document.getElementById('avisos');
  const n = h('p', { class: error ? 'aviso error' : 'aviso' }, texto);
  zona.replaceChildren(n);
  setTimeout(() => n.remove(), error ? 8000 : 3500);
}

export function confirmar(texto, accion) {
  return new Promise(ok => {
    // Responde al toque, sin esperar el evento "close": llega recién con el próximo cuadro.
    const responder = valor => { d.close(); d.remove(); ok(valor); };
    const d = h('dialog', { 'aria-label': accion, oncancel: () => responder(false) },
      h('p', {}, texto),
      h('div', { class: 'fila' },
        h('button', { class: 'suave', onclick: () => responder(false) }, 'Cancelar'),
        h('button', { class: 'principal', onclick: () => responder(true) }, accion)));
    document.body.append(d);
    d.showModal();
  });
}
