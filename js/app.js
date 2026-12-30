import * as db from './db.js';
import { h, fmt, fmtFecha, reloj, plural, aviso, confirmar } from './ui.js';
import { calcularIMC, rangoSaludable, clasificar, sugerirPeso, planPeso, leerNumero } from './peso.js';
import { EJERCICIOS, FAMILIAS, OBJETIVOS, NIVELES, REQUIERE_BARRA, nivelesIniciales, armarDia, siguienteDia } from './rutina.js';
import { proponerCambio } from './progresion.js';
import { META_SEMANAL, fechaLocal, estaSemana, rachaSemanal, mejoresMarcas } from './estadisticas.js';
import { aporteEjercicio, proyectar, sumarDias, MIN_PESADAS, MIN_DIAS, MAX_SEMANAS } from './proyeccion.js';
import { avanceObjetivo } from './objetivos.js';
import { validarCopia } from './copia.js';
import { GUIAS } from './guias.js';
import { sonarMusica, pararMusica, atenuar } from './musica.js';

const VERSION = 5; // el mismo número que CACHE en sw.js
const raiz = document.getElementById('app');
const nav = document.getElementById('nav');
const estado = { perfil: null, niveles: null, ajustes: null, pesos: [], sesiones: [] };
let tic = null;          // intervalo de la pantalla actual
let cronometro = null;   // hora de inicio del ejercicio por tiempo
let bloqueo = null;      // mantiene la pantalla encendida
let audio = null;
let fechaEstimada = null; // fecha elegida en Progreso
let versionNueva = false; // ya se bajó otra versión: falta recargar
let guiaAbierta = null;  // ejercicio con la explicación desplegada

// ---------- Estado ----------
async function cargar() {
  const { datos, pesos, sesiones } = await db.leerTodo();
  Object.assign(estado, {
    perfil: datos.perfil ?? null, niveles: datos.niveles ?? null,
    ajustes: datos.ajustes ?? { ultimaCopia: null, omitidas: {} }, pesos, sesiones,
  });
}
/** Guarda y avisa si falla. Devuelve si se pudo. */
async function guardar(promesa) {
  try { await promesa; return true; } catch (e) {
    console.error(e);
    aviso('No se pudo guardar en el teléfono. Revisá que haya espacio libre y probá de nuevo.', true);
    return false;
  }
}
const pesoActual = () => estado.pesos.at(-1).peso;
const terminadas = () => estado.sesiones.filter(s => s.fin).sort((a, b) => a.inicio.localeCompare(b.inicio));
const abierta = () => estado.sesiones.find(s => !s.fin);

function mostrar(pantalla, ...hijos) {
  clearInterval(tic); tic = null;
  nav.hidden = !['hoy', 'progreso', 'ajustes'].includes(pantalla);
  nav.querySelectorAll('button').forEach(b => b.dataset.ir === pantalla ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  raiz.className = pantalla;
  raiz.replaceChildren(...hijos.flat(2).filter(Boolean));
  if (pantalla !== 'entreno') { soltarPantalla(); pararMusica(); }
  window.scrollTo(0, 0);
}

// ---------- Perfil ----------
const campo = (nombre, etiqueta, valor, unidad, ayuda) => h('label', { class: 'campo' },
  h('span', {}, etiqueta),
  h('span', { class: 'entrada' },
    h('input', { name: nombre, inputmode: 'decimal', autocomplete: 'off', value: valor ?? '' }), h('span', {}, unidad)),
  ayuda && h('small', {}, ayuda));
const lista = (nombre, etiqueta, opciones, valor) => h('label', { class: 'campo' }, h('span', {}, etiqueta),
  h('select', { name: nombre }, Object.entries(opciones).map(([v, t]) => h('option', { value: v, selected: v === (valor ?? '') }, t))));
const casilla = (nombre, etiqueta, valor) => h('label', { class: 'casilla' },
  h('input', { type: 'checkbox', name: nombre, checked: valor }), h('span', {}, etiqueta));

function pantallaPerfil(borrador = estado.perfil ?? {}, editando = Boolean(estado.perfil)) {
  const error = h('p', { class: 'error', role: 'alert' });
  const texto = v => v === null || v === undefined ? '' : String(v).replace('.', ',');
  const form = h('form', { novalidate: true, onsubmit: enviar },
    h('div', { class: 'par' }, campo('edad', 'Edad', borrador.edad, 'años'), campo('altura', 'Altura', texto(borrador.altura), 'cm')),
    !editando && h('div', { class: 'par' }, campo('peso', 'Peso', texto(borrador.peso), 'kg'), campo('cintura', 'Cintura (opcional)', texto(borrador.cintura), 'cm')),
    lista('principal', 'Objetivo principal', OBJETIVOS, borrador.principal),
    lista('secundario', 'Objetivo secundario', { '': 'Ninguno', ...OBJETIVOS }, borrador.secundario),
    lista('nivel', 'Tu nivel hoy', NIVELES, borrador.nivel),
    editando && h('small', {}, 'Si cambiás el nivel, los ejercicios vuelven a empezar desde ese punto.'),
    h('fieldset', {}, h('legend', {}, '¿Qué tenés para entrenar?'),
      casilla('barra', 'Barra de dominadas', borrador.barra), casilla('paralelas', 'Paralelas', borrador.paralelas)),
    error,
    h('button', { class: 'principal' }, editando ? 'Guardar cambios' : 'Ver mi punto de partida'),
    editando && h('button', { type: 'button', class: 'suave', onclick: pantallaAjustes }, 'Cancelar'));

  async function enviar(ev) {
    ev.preventDefault();
    const f = form.elements;
    const falla = (nombre, t) => { error.textContent = t; f[nombre].focus(); };
    const edad = leerNumero(f.edad.value, 10, 100);
    if (edad === null) return falla('edad', 'Revisá la edad: tiene que estar entre 10 y 100 años.');
    const altura = leerNumero(f.altura.value, 120, 230);
    if (altura === null) return falla('altura', 'Escribí la altura en centímetros, por ejemplo 175.');
    let peso = null, cintura = null;
    if (!editando) {
      peso = leerNumero(f.peso.value, 30, 300);
      if (peso === null) return falla('peso', 'Revisá el peso: tiene que estar entre 30 y 300 kg.');
      if (f.cintura.value.trim() && (cintura = leerNumero(f.cintura.value, 40, 250)) === null)
        return falla('cintura', 'Revisá la cintura o dejala vacía.');
    }
    const principal = f.principal.value;
    const secundario = f.secundario.value || null;
    if (principal === secundario) return falla('secundario', 'El objetivo secundario tiene que ser distinto del principal.');
    const barra = f.barra.checked;
    if (!barra && [principal, secundario].some(o => REQUIERE_BARRA.includes(o))
      && !await confirmar('La dominada y el muscle-up necesitan una barra. Podés seguir, pero hasta tenerla vas a entrenar tracción con toalla o mesa.', 'Seguir sin barra')) return;
    const p = { ...borrador, edad: Math.floor(edad), altura, principal, secundario, nivel: f.nivel.value, barra, paralelas: f.paralelas.checked };
    if (!editando) return pantallaMeta({ ...p, peso, cintura }, false);

    const antes = estado.perfil;
    const cambiaMeta = ['edad', 'altura', 'principal', 'secundario'].some(k => p[k] !== antes[k]);
    const niveles = p.nivel !== antes.nivel ? nivelesIniciales(p.nivel) : estado.niveles;
    if (cambiaMeta) return pantallaMeta({ ...p, peso: pesoActual(), niveles }, true);
    if (await guardar(db.guardarDatos({ perfil: p, niveles }))) {
      Object.assign(estado, { perfil: p, niveles }); aviso('Cambios guardados.'); pantallaAjustes();
    }
  }
  mostrar('perfil',
    h('h1', {}, editando ? 'Tus datos' : 'Empecemos por vos'),
    !editando && h('p', {}, 'Con esto armo tu rutina y tu peso de referencia. Todo queda guardado solo en este teléfono.'),
    form,
    !editando && h('p', { class: 'nota' }, 'Si tenés una lesión o una condición médica, consultá a un profesional antes de empezar.'),
    !editando && botonRestaurar());
}

/** Resultado del IMC y elección del peso meta. */
function pantallaMeta(p, editando) {
  const imc = calcularIMC(p.peso, p.altura);
  const tipo = clasificar(imc, p.edad);
  const s = sugerirPeso(p);
  const r = rangoSaludable(p.altura);
  const detalle = h('p', { 'aria-live': 'polite' });
  const entrada = s && campo('meta', 'Peso meta', String(s.meta).replace('.', ','), 'kg');
  const input = entrada?.querySelector('input');
  const leer = () => leerNumero(input.value, 30, 300);

  function explicar() {
    const meta = leer();
    if (meta === null) { detalle.textContent = 'Escribí un peso entre 30 y 300 kg.'; return; }
    const plan = planPeso(p.peso, meta, p.secundario);
    const partes = plan.direccion === 'mantener' ? ['Mantener tu peso actual está bien para este objetivo.']
      : [`Para ${plan.direccion} ${fmt(Math.abs(meta - p.peso))} kg a unos ${fmt(plan.ritmo, 2)} kg por semana, calculá ${plural(plan.semanas, 'semana', 'semanas')}.`];
    if (s.etapa && meta === s.meta) partes.push('Es una primera etapa. Cuando llegues, definís la siguiente.');
    detalle.textContent = partes.join(' ');
    detalle.className = '';
    if (calcularIMC(meta, p.altura) < 18.5) {
      detalle.textContent = `Ese peso queda por debajo de lo saludable para tu altura (${r.min} a ${r.max} kg). Te conviene elegir uno más alto.`;
      detalle.className = 'error';
    }
  }
  if (input) { input.addEventListener('input', explicar); explicar(); }

  async function confirmarMeta() {
    let meta = null;
    if (s) {
      const m = leer();
      if (m === null) return input.focus();
      meta = { inicial: p.peso, meta: m, direccion: planPeso(p.peso, m, null).direccion };
    }
    const { peso, cintura, niveles: nuevos, ...perfil } = p;
    perfil.meta = meta;
    const niveles = nuevos ?? estado.niveles ?? nivelesIniciales(p.nivel);
    if (editando) {
      if (!await guardar(db.guardarDatos({ perfil, niveles }))) return;
      Object.assign(estado, { perfil, niveles });
      aviso('Meta guardada.');
    } else {
      perfil.creado = new Date().toISOString();
      const registro = { fecha: fechaLocal(), peso, cintura };
      if (!await guardar(db.guardarInicio({ perfil, niveles, ajustes: estado.ajustes }, registro))) return;
      Object.assign(estado, { perfil, niveles, pesos: [registro] });
      navigator.storage?.persist?.().catch(() => {});
    }
    pantallaHoy();
  }

  mostrar('meta',
    h('h1', {}, 'Tu punto de partida'),
    h('dl', { class: 'datos' },
      h('div', {}, h('dt', {}, 'IMC'), h('dd', {}, fmt(imc), tipo && h('small', {}, tipo))),
      s && h('div', {}, h('dt', {}, 'Rango saludable'), h('dd', {}, `${r.min} a ${r.max}`, h('small', {}, 'kg')))),
    s ? h('p', { class: 'nota' }, 'El IMC es una referencia: no distingue músculo de grasa. Si ganás músculo puede subir aunque estés mejor.')
      : h('p', {}, 'Los rangos de IMC de esta app son para adultos, así que no te sugiero un peso. Tu avance se mide con el entrenamiento.'),
    s && h('p', {}, 'Objetivo: ', h('strong', {}, OBJETIVOS[p.principal]), p.secundario && ` y ${OBJETIVOS[p.secundario].toLowerCase()}`),
    entrada, s && detalle,
    h('button', { class: 'principal', onclick: confirmarMeta }, editando ? 'Guardar meta' : 'Armar mi rutina'),
    h('button', { class: 'suave', onclick: () => editando ? pantallaAjustes() : pantallaPerfil(p, false) }, editando ? 'Cancelar' : 'Volver a mis datos'));
}

// ---------- Hoy ----------
const objetivoSerie = e => `${e.series} × ${e.min === e.max ? e.min : `${e.min} a ${e.max}`}${e.tipo === 'tiempo' ? ' s' : ''}`;

/** La barra: cada serie cuelga de ella y su largo muestra cuánto hiciste. */
function dibujoBarra(e) {
  return h('div', { class: 'barra', role: 'img', 'aria-label': `${e.valores.length} de ${e.series} series hechas${e.valores.length ? ': ' + e.valores.join(', ') : ''}` },
    Array.from({ length: Math.max(e.series, e.valores.length) }, (_, i) => {
      const v = e.valores[i];
      return h('div', { class: v === undefined ? 'serie' : 'serie hecha', style: v === undefined ? null : `height:${28 + Math.min(1, v / e.max) * 72}%` }, v === undefined ? '' : String(v));
    }));
}

function medidor(objetivo, secundario) {
  const a = avanceObjetivo(objetivo, { ...estado, pesoActual: pesoActual() });
  return h('section', { class: secundario ? 'objetivo menor' : 'objetivo' },
    h('h2', {}, OBJETIVOS[objetivo]),
    a.fraccion !== null && h('div', { class: 'medidor', role: 'img', 'aria-label': `${Math.round(a.fraccion * 100)} por ciento` }, h('span', { style: `width:${a.fraccion * 100}%` })),
    h('p', {}, a.texto));
}

function propuestas() {
  return Object.entries(estado.niveles).map(([familia, nivel]) => {
    const id = FAMILIAS[familia][nivel];
    const cambio = proponerCambio(estado.sesiones, familia, id);
    const ultima = terminadas().filter(s => s.ejercicios.some(e => e.id === id)).at(-1)?.id;
    if (!cambio || estado.ajustes.omitidas?.[id] === ultima) return null;
    const nuevo = nivel + (cambio === 'subir' ? 1 : -1);
    const caja = h('section', { class: 'propuesta' },
      h('p', {}, cambio === 'subir'
        ? `Completaste ${EJERCICIOS[id].nombre.toLowerCase()} al máximo dos veces seguidas. ¿Pasás a ${EJERCICIOS[FAMILIAS[familia][nuevo]].nombre.toLowerCase()}?`
        : `${EJERCICIOS[id].nombre} viene costando. Con ${EJERCICIOS[FAMILIAS[familia][nuevo]].nombre.toLowerCase()} vas a sumar más series buenas. ¿Cambiás?`),
      h('div', { class: 'fila' },
        h('button', { class: 'suave', onclick: async () => {
          const ajustes = { ...estado.ajustes, omitidas: { ...estado.ajustes.omitidas, [id]: ultima } };
          if (await guardar(db.guardarDatos({ ajustes }))) { estado.ajustes = ajustes; caja.remove(); }
        } }, 'Seguir igual'),
        h('button', { class: 'secundario', onclick: async () => {
          const niveles = { ...estado.niveles, [familia]: nuevo };
          if (await guardar(db.guardarDatos({ niveles }))) { estado.niveles = niveles; aviso('Rutina actualizada.'); pantallaHoy(); }
        } }, cambio === 'subir' ? 'Subir de nivel' : 'Bajar un nivel')));
    return caja;
  }).filter(Boolean);
}

function pantallaHoy() {
  if (versionNueva) return location.reload();
  const { perfil } = estado;
  const enCurso = abierta();
  const dia = enCurso?.dia ?? siguienteDia(terminadas().at(-1)?.dia);
  const ejercicios = enCurso?.ejercicios ?? armarDia(dia, perfil, estado.niveles);
  const semana = estaSemana(estado.sesiones);
  const desde = estado.ajustes.ultimaCopia ?? perfil.creado;
  const copiaVieja = terminadas().length > 0 && (!desde || Date.now() - Date.parse(desde) > 30 * 864e5);
  const m = perfil.meta;
  const llego = m && m.direccion !== 'mantener' && (m.direccion === 'bajar' ? pesoActual() <= m.meta : pesoActual() >= m.meta);

  mostrar('hoy',
    h('header', {}, h('h1', {}, `Día ${dia}`),
      h('p', {}, semana >= META_SEMANAL ? `Ya hiciste ${semana} entrenamientos esta semana. Si estás cansado, descansá.` : `Llevás ${semana} de ${META_SEMANAL} entrenamientos esta semana.`)),
    h('section', { class: 'rutina' },
      h('ul', {}, ejercicios.map(e => h('li', { class: enCurso && e.valores.length >= e.series ? 'lista' : null }, h('span', {}, EJERCICIOS[e.id].nombre), h('span', { class: 'num' }, objetivoSerie(e))))),
      h('button', { class: 'principal', onclick: enCurso ? () => { prepararAudio(); pantallaEntreno(enCurso); } : () => empezar(dia, ejercicios) }, enCurso ? 'Continuar entrenamiento' : 'Empezar entrenamiento'),
      enCurso && h('button', { class: 'suave', onclick: () => descartar(enCurso) }, 'Descartar entrenamiento')),
    !enCurso && propuestas(),
    medidor(perfil.principal, false),
    perfil.secundario && medidor(perfil.secundario, true),
    llego && h('button', { class: 'secundario', onclick: () => pantallaMeta({ ...perfil, peso: pesoActual() }, true) }, 'Definir la próxima meta de peso'),
    copiaVieja && h('section', { class: 'propuesta' }, h('p', {}, 'Hace más de un mes que no guardás una copia. Si perdés el teléfono, perdés el historial.'),
      h('button', { class: 'secundario', onclick: hacerCopia }, 'Guardar copia')));
}

async function empezar(dia, plan) {
  prepararAudio();
  const inicio = new Date().toISOString();
  const sesion = { id: inicio, dia, inicio, fin: null, indice: 0, descansoHasta: null, ejercicios: plan.map(e => ({ ...e, valores: [] })) };
  if (!await guardar(db.guardarSesion(sesion))) return;
  estado.sesiones.push(sesion);
  pantallaEntreno(sesion);
}
async function descartar(sesion) {
  if (!await confirmar('Se borran las series de este entrenamiento. No se puede deshacer.', 'Descartar')) return;
  if (!await guardar(db.borrarSesion(sesion.id))) return;
  estado.sesiones = estado.sesiones.filter(s => s !== sesion);
  pantallaHoy();
}

// ---------- Entrenamiento ----------
function prepararAudio() {
  try { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume(); } catch { /* sin sonido */ }
}
function sonar() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  atenuar(audio, 0.5);
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 880; g.gain.value = 0.35;
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.35);
}
async function retenerPantalla() {
  try { if (!bloqueo || bloqueo.released) bloqueo = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ }
}
function soltarPantalla() { bloqueo?.release?.().catch(() => {}); bloqueo = null; }
document.addEventListener('visibilitychange', () => {
  if (raiz.className !== 'entreno') return;
  if (document.hidden) pararMusica(); else { retenerPantalla(); ponerMusica(); }
});

const musicaActiva = () => estado.ajustes.musica !== false;
function ponerMusica() {
  if (!musicaActiva() || !audio) return;
  audio.resume();
  sonarMusica(audio).catch(e => { console.error(e); aviso('No se pudo cargar la música.', true); });
}
function botonMusica() {
  const texto = () => musicaActiva() ? 'Apagar música' : 'Poner música';
  const b = h('button', { class: 'enlace', onclick: async () => {
    prepararAudio();
    const ajustes = { ...estado.ajustes, musica: !musicaActiva() };
    if (!await guardar(db.guardarDatos({ ajustes }))) return;
    estado.ajustes = ajustes;
    b.textContent = texto();
    if (musicaActiva()) ponerMusica(); else pararMusica();
  } }, texto());
  return b;
}

function videoDe(id, src) {
  const video = h('video', { src, playsinline: true, loop: true, controls: true, preload: 'auto', 'aria-label': `Video: ${EJERCICIOS[id].nombre}` });
  video.muted = true;
  video.addEventListener('error', () => video.replaceWith(h('p', { class: 'error' }, 'No se pudo abrir el video. Conectate a internet y probá de nuevo.')));
  return video;
}

/** Botón que despliega el video y los pasos de un ejercicio. */
function verComoSeHace(id) {
  const g = GUIAS[id];
  if (!g) return null;
  const caja = h('section', { class: 'guia-ejercicio' });
  const boton = h('button', { class: 'suave', onclick: () => { guiaAbierta = guiaAbierta === id ? null : id; pintar(); } });
  function pintar() {
    const abierta = guiaAbierta === id;
    boton.textContent = abierta ? 'Cerrar explicación' : 'Ver cómo se hace';
    boton.setAttribute('aria-expanded', abierta);
    caja.hidden = !abierta;
    if (!abierta) return caja.replaceChildren();
    caja.replaceChildren(...(g.video ? [videoDe(id, g.video), h('small', {}, g.tipo ?? 'Video generado con IA.')] : []),
      h('ol', {}, g.pasos.map(p => h('li', {}, p))),
      h('h2', {}, 'Evitá'), h('ul', {}, g.errores.map(p => h('li', {}, p))),
      h('p', {}, g.ayuda));
    caja.querySelector('video')?.play().catch(() => {});
  }
  pintar();
  return [boton, caja];
}

function valorInicial(sesion, e) {
  if (e.valores.length) return e.valores.at(-1);
  const previo = terminadas().filter(s => s !== sesion).flatMap(s => s.ejercicios).filter(x => x.id === e.id && x.valores.length).at(-1);
  return previo ? previo.valores[0] : e.min;
}

function pantallaEntreno(sesion) {
  const e = sesion.ejercicios[sesion.indice];
  const info = EJERCICIOS[e.id];
  const ultimo = sesion.indice === sesion.ejercicios.length - 1;
  const completo = e.valores.length >= e.series;
  const descansando = Number.isFinite(sesion.descansoHasta) && sesion.descansoHasta > Date.now();
  const unidad = e.tipo === 'tiempo' ? 'segundos' : 'repeticiones';
  let cambiando = false;

  /** Aplica un cambio y lo guarda; si falla, lo deshace. */
  async function cambiar(aplicar) {
    if (cambiando) return;
    cambiando = true;
    const antes = structuredClone(sesion);
    aplicar();
    if (!await guardar(db.guardarSesion(sesion))) Object.assign(sesion, antes);
    cronometro = null;
    pantallaEntreno(sesion);
  }
  const irA = i => cambiar(() => { sesion.indice = i; });

  let zona;
  if (descansando) {
    const falta = () => Math.max(0, Math.ceil((sesion.descansoHasta - Date.now()) / 1000));
    const cuenta = h('p', { class: 'cuenta', role: 'timer' }, reloj(falta()));
    zona = h('section', { class: 'descanso' }, h('h2', {}, 'Descansá'), cuenta,
      h('div', { class: 'fila' },
        h('button', { class: 'suave', onclick: () => cambiar(() => { sesion.descansoHasta += 15000; }) }, 'Sumar 15 s'),
        h('button', { class: 'secundario', onclick: () => cambiar(() => { sesion.descansoHasta = null; }) }, 'Saltear descanso')));
    setTimeout(() => {
      tic = setInterval(() => {
        cuenta.textContent = reloj(falta());
        if (falta() === 0) { clearInterval(tic); sonar(); cambiar(() => { sesion.descansoHasta = null; }); }
      }, 250);
    });
  } else if (!completo) {
    const input = h('input', { inputmode: 'numeric', 'aria-label': unidad, value: String(valorInicial(sesion, e)) });
    const sumar = n => { input.value = String(Math.min(999, Math.max(0, (leerNumero(input.value, 0, 999) ?? 0) + n))); };
    const paso = e.tipo === 'tiempo' ? 5 : 1;
    const botonCrono = e.tipo === 'tiempo' && h('button', { class: 'suave', onclick: () => {
      prepararAudio();
      if (cronometro) { cronometro = null; clearInterval(tic); botonCrono.textContent = 'Iniciar cronómetro'; return; }
      cronometro = Date.now(); input.value = '0'; botonCrono.textContent = 'Parar cronómetro';
      let sono = false;
      tic = setInterval(() => {
        const s = Math.floor((Date.now() - cronometro) / 1000);
        input.value = String(s);
        if (s >= e.max && !sono) { sono = true; sonar(); }
      }, 200);
    } }, 'Iniciar cronómetro');
    zona = h('section', { class: 'anotar' },
      h('h2', {}, `Serie ${e.valores.length + 1} de ${e.series}`),
      h('div', { class: 'contador' },
        h('button', { class: 'suave', 'aria-label': `Restar ${paso}`, onclick: () => sumar(-paso) }, '−'),
        h('div', {}, input, h('span', {}, unidad)),
        h('button', { class: 'suave', 'aria-label': `Sumar ${paso}`, onclick: () => sumar(paso) }, '+')),
      botonCrono,
      h('button', { class: 'principal', onclick: () => {
        prepararAudio();
        const v = leerNumero(input.value, 0, 999);
        if (v === null || !Number.isInteger(v)) return aviso(`Escribí las ${unidad} con un número entero.`, true);
        cambiar(() => {
          e.valores.push(v);
          const fin = ultimo && e.valores.length >= e.series;
          sesion.descansoHasta = fin ? null : Date.now() + e.descanso * 1000;
        });
      } }, 'Guardar serie'));
  } else {
    zona = h('section', {}, h('p', {}, 'Ejercicio completo.'));
  }

  mostrar('entreno',
    h('header', {},
      h('button', { class: 'enlace', onclick: () => { cronometro = null; pantallaHoy(); } }, 'Salir'),
      botonMusica(),
      h('span', {}, `Ejercicio ${sesion.indice + 1} de ${sesion.ejercicios.length}`)),
    h('h1', {}, info.nombre),
    h('p', {}, info.desc),
    h('p', { class: 'num' }, `${objetivoSerie(e)}${e.tipo === 'tiempo' ? '' : ' repeticiones'}${info.porLado ? ' de cada lado' : ''}`),
    verComoSeHace(e.id),
    dibujoBarra(e),
    zona,
    e.valores.length > 0 && h('button', { class: 'enlace', onclick: () => cambiar(() => { e.valores.pop(); sesion.descansoHasta = null; }) }, 'Borrar la última serie'),
    h('div', { class: 'fila pie' },
      sesion.indice > 0 && h('button', { class: 'suave', onclick: () => irA(sesion.indice - 1) }, 'Anterior'),
      ultimo ? h('button', { class: completo ? 'principal' : 'suave', onclick: () => terminar(sesion) }, 'Terminar entrenamiento')
        : h('button', { class: completo && !descansando ? 'principal' : 'suave', onclick: () => irA(sesion.indice + 1) }, 'Siguiente ejercicio')),
    h('p', { class: 'nota' }, 'Si algo te duele, frená.'));
  retenerPantalla();
  ponerMusica();
}

async function terminar(sesion) {
  const hechas = sesion.ejercicios.reduce((n, e) => n + e.valores.length, 0);
  const total = sesion.ejercicios.reduce((n, e) => n + e.series, 0);
  if (hechas === 0) return descartar(sesion);
  if (hechas < total && !await confirmar(`Hiciste ${hechas} de ${total} series. Lo que falta no se va a poder completar después.`, 'Terminar igual')) return;
  const antes = { ...sesion };
  Object.assign(sesion, { fin: new Date().toISOString(), descansoHasta: null });
  if (!await guardar(db.guardarSesion(sesion))) return Object.assign(sesion, antes);
  cronometro = null;
  const previas = mejoresMarcas(estado.sesiones.filter(s => s !== sesion));
  const nuevas = Object.entries(mejoresMarcas([sesion])).filter(([id, m]) => previas[id] && m.valor > previas[id].valor);
  mostrar('final',
    h('h1', {}, 'Entrenamiento guardado'),
    h('p', {}, `${plural(hechas, 'serie', 'series')} en ${plural(Math.max(1, Math.round((Date.parse(sesion.fin) - Date.parse(sesion.inicio)) / 60000)), 'minuto', 'minutos')}.`),
    nuevas.length > 0 && h('section', {}, h('h2', {}, 'Nuevas marcas'), h('ul', { class: 'filas' }, nuevas.map(([id, m]) => h('li', {}, h('span', {}, EJERCICIOS[id].nombre), h('span', { class: 'num' }, m.valor + (m.tipo === 'tiempo' ? ' s' : '')))))),
    propuestas(),
    h('button', { class: 'principal', onclick: pantallaHoy }, 'Volver a Hoy'));
}

// ---------- Progreso ----------
function grafico(pesos, meta, est) {
  const [W, H, izq, der, sup, inf] = [340, 190, 36, 14, 16, 24];
  const t = pesos.map(p => Date.parse(p.fecha + 'T12:00:00'));
  const valores = [...pesos.map(p => p.peso), ...(meta ? [meta] : []), ...(est ? [est.peso, est.min ?? est.peso, est.max ?? est.peso] : [])];
  const fin = est ? Date.parse(est.fecha + 'T12:00:00') : t.at(-1);
  const lo = Math.floor(Math.min(...valores) - 1), hi = Math.ceil(Math.max(...valores) + 1);
  const x = ms => izq + (W - izq - der) * (fin === t[0] ? 0.5 : (ms - t[0]) / (fin - t[0]));
  const y = v => sup + (H - sup - inf) * (hi - v) / (hi - lo);
  const lectura = h('p', { class: 'num', 'aria-live': 'polite' });
  const punto = h('circle', { r: 5, class: 'punto' });
  const guia = h('line', { y1: sup, y2: H - inf, class: 'guia' });
  const elegir = i => {
    punto.setAttribute('cx', x(t[i])); punto.setAttribute('cy', y(pesos[i].peso));
    guia.setAttribute('x1', x(t[i])); guia.setAttribute('x2', x(t[i]));
    lectura.textContent = `${fmtFecha(pesos[i].fecha)}: ${fmt(pesos[i].peso)} kg`;
  };
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Peso de ${fmt(pesos[0].peso)} a ${fmt(pesos.at(-1).peso)} kg${meta ? `, meta ${fmt(meta)} kg` : ''}${est ? `, estimado ${fmt(est.peso)} kg para el ${fmtFecha(est.fecha)}` : ''}` },
    [lo, Math.round((lo + hi) / 2), hi].map(v => [h('line', { x1: izq, x2: W - der, y1: y(v), y2: y(v), class: 'grilla' }), h('text', { x: izq - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v))]),
    meta && [h('line', { x1: izq, x2: W - der, y1: y(meta), y2: y(meta), class: 'meta-linea' }), h('text', { x: izq + 4, y: y(meta) - 5 }, `Meta ${fmt(meta)}`)],
    est?.min != null && h('path', { class: 'abanico', d: `M${x(t.at(-1))} ${y(pesos.at(-1).peso)}L${x(fin)} ${y(est.max)}V${y(est.min)}Z` }),
    est && h('path', { class: 'estimada', d: `M${x(t.at(-1))} ${y(pesos.at(-1).peso)}L${x(fin)} ${y(est.peso)}` }),
    guia,
    h('path', { d: pesos.map((p, i) => `${i ? 'L' : 'M'}${x(t[i]).toFixed(1)} ${y(p.peso).toFixed(1)}`).join(''), class: 'linea' }),
    punto,
    h('text', { x: izq, y: H - 6 }, fmtFecha(pesos[0].fecha)),
    fin > t[0] && h('text', { x: W - der, y: H - 6, 'text-anchor': 'end' }, fmtFecha(est?.fecha ?? pesos.at(-1).fecha)));
  const mover = ev => {
    const caja = svg.getBoundingClientRect();
    const px = (ev.clientX - caja.left) * W / caja.width;
    elegir(t.reduce((mejor, ms, i) => Math.abs(x(ms) - px) < Math.abs(x(t[mejor]) - px) ? i : mejor, 0));
  };
  svg.addEventListener('pointermove', mover); svg.addEventListener('pointerdown', mover);
  elegir(pesos.length - 1);
  return [lectura, svg];
}

/** Gráfico y estimación a la fecha elegida. Se redibuja solo este bloque al cambiarla. */
function bloqueEstimacion() {
  const { perfil, pesos } = estado;
  if (perfil.edad < 18) return h('div', { class: 'estimacion' }, grafico(pesos, perfil.meta?.meta));
  const hoy = fechaLocal(), desde = sumarDias(hoy, 7), hasta = sumarDias(hoy, MAX_SEMANAS * 7);
  if (!fechaEstimada || fechaEstimada < desde || fechaEstimada > hasta) fechaEstimada = sumarDias(hoy, 56);
  const caja = h('div', { class: 'estimacion' });
  const entrada = h('input', { type: 'date', name: 'fecha', min: desde, max: hasta, value: fechaEstimada, onchange: () => {
    if (!entrada.value) return;
    if (entrada.value < desde || entrada.value > hasta) { entrada.value = fechaEstimada; return aviso(`Elegí una fecha entre el ${fmtFecha(desde)} y el ${fmtFecha(hasta)}.`, true); }
    fechaEstimada = entrada.value; pintar();
  } });
  const control = h('label', { class: 'campo' }, h('span', {}, 'Estimar mi peso para el'), entrada);
  function pintar() {
    const e = proyectar({ pesos, meta: perfil.meta, secundario: perfil.secundario, fecha: fechaEstimada });
    const a = aporteEjercicio(estado.sesiones, pesoActual());
    const semanas = (Date.parse(fechaEstimada) - Date.parse(hoy)) / (7 * 86400000);
    const real = e.tipo === 'real';
    const ritmo = Math.abs(e.porSemana) < 0.05 ? 'Tu peso viene estable.' : `Venís ${e.porSemana < 0 ? 'bajando' : 'subiendo'} ${fmt(Math.abs(e.porSemana))} kg por semana.`;
    const kg = a && a.kgSemana * semanas;
    caja.replaceChildren(...grafico(pesos, perfil.meta?.meta, e), control,
      h('p', { class: 'resultado' }, h('strong', {}, `${fmt(e.peso)} kg`), real ? ` entre ${fmt(e.min)} y ${fmt(e.max)}` : ' estimación orientativa'),
      h('p', {}, real ? `${ritmo} La cuenta sale de tus pesadas, así que ya incluye la comida y los ejercicios.`
        : `${e.llego ? 'Supone que mantenés tu peso.' : 'Supone que seguís el ritmo previsto en tu plan.'} Para calcularla con tu peso real hacen falta ${MIN_PESADAS} pesadas repartidas en ${MIN_DIAS / 7} semanas o más: pesate una vez por semana.`),
      ...(e.llegada && e.llegada > hoy ? [h('p', {}, `A ese ritmo llegarías a tu meta de ${fmt(perfil.meta.meta)} kg cerca del ${fmtFecha(e.llegada)}.`)] : []),
      ...(e.llego ? [h('p', {}, `Ya llegaste a tu meta de ${fmt(perfil.meta.meta)} kg. Ahora la idea es mantenerte.`)] : []),
      ...(e.rapido ? [h('p', { class: 'error' }, 'Estás bajando más rápido de lo recomendable. Comé un poco más y, si sigue así, consultá con un médico.')] : []),
      h('p', {}, !a ? 'Cuando termines entrenamientos, acá vas a ver cuánto aportan.'
        : `Tus ejercicios suman unas ${fmt(Math.round(a.kcalSemana / 10) * 10, 0)} calorías por semana${perfil.principal === 'musculo' ? '.' : `. Si seguís así, hasta esa fecha equivalen a ${kg < 0.1 ? 'menos de 0,1' : `unos ${fmt(kg)}`} kg.`}`),
      ...(a && real && perfil.principal !== 'musculo' ? [h('small', {}, 'Ese aporte ya está dentro de la estimación, no se suma aparte.')] : []));
  }
  pintar();
  return caja;
}

function pantallaProgreso() {
  const { perfil, pesos } = estado;
  const hechas = terminadas();
  const racha = rachaSemanal(estado.sesiones);
  const marcas = Object.entries(mejoresMarcas(estado.sesiones));
  const cinturas = pesos.filter(p => p.cintura);
  const form = h('form', { novalidate: true, class: 'registrar', onsubmit: async ev => {
    ev.preventDefault();
    const peso = leerNumero(form.elements.peso.value, 30, 300);
    if (peso === null) return aviso('Revisá el peso: tiene que estar entre 30 y 300 kg.', true);
    const t = form.elements.cintura.value.trim();
    const cintura = t ? leerNumero(t, 40, 250) : null;
    if (t && cintura === null) return aviso('Revisá la cintura o dejala vacía.', true);
    const fecha = fechaLocal();
    const registro = { fecha, peso, cintura: cintura ?? pesos.find(p => p.fecha === fecha)?.cintura ?? null };
    if (!await guardar(db.guardarPeso(registro))) return;
    estado.pesos = [...pesos.filter(p => p.fecha !== fecha), registro].sort((a, b) => a.fecha.localeCompare(b.fecha));
    aviso('Peso guardado.'); pantallaProgreso();
  } },
  h('div', { class: 'par' }, campo('peso', 'Peso de hoy', '', 'kg'), campo('cintura', 'Cintura (opcional)', '', 'cm')),
  h('button', { class: 'secundario' }, 'Guardar peso'));

  mostrar('progreso', h('h1', {}, 'Progreso'),
    h('p', {}, racha ? `Llevás ${plural(racha, 'semana seguida', 'semanas seguidas')} con ${META_SEMANAL} entrenamientos o más.` : `Con ${META_SEMANAL} entrenamientos en una semana empieza tu racha.`),
    h('section', {}, h('h2', {}, 'Peso'), bloqueEstimacion(),
      h('p', { class: 'nota' }, `IMC actual: ${fmt(calcularIMC(pesoActual(), perfil.altura))}.`, cinturas.length > 0 && ` Cintura: ${fmt(cinturas.at(-1).cintura)} cm${cinturas.length > 1 ? ` (al empezar, ${fmt(cinturas[0].cintura)})` : ''}.`),
      form,
      h('details', {}, h('summary', {}, 'Ver todos los registros'),
        h('ul', { class: 'filas' }, [...pesos].reverse().map(p => h('li', {}, h('span', {}, fmtFecha(p.fecha)), h('span', { class: 'num' }, `${fmt(p.peso)} kg${p.cintura ? `, ${fmt(p.cintura)} cm` : ''}`)))))),
    h('section', {}, h('h2', {}, 'Mejores marcas'),
      marcas.length ? h('ul', { class: 'filas' }, marcas.map(([id, m]) => h('li', {}, h('span', {}, EJERCICIOS[id].nombre), h('span', { class: 'num' }, m.valor + (m.tipo === 'tiempo' ? ' s' : '')))))
        : h('p', {}, 'Terminá tu primer entrenamiento y tus marcas aparecen acá.')),
    hechas.length > 0 && h('section', {}, h('h2', {}, 'Entrenamientos'),
      [...hechas].reverse().map(s => h('details', {},
        h('summary', {}, `${fmtFecha(s.inicio)}, día ${s.dia}`),
        h('ul', { class: 'filas' }, s.ejercicios.filter(e => e.valores.length).map(e => h('li', {}, h('span', {}, EJERCICIOS[e.id].nombre), h('span', { class: 'num' }, e.valores.join(', ') + (e.tipo === 'tiempo' ? ' s' : '')))))))));
}

// ---------- Ajustes y copias ----------
async function hacerCopia() {
  try {
    const copia = await db.exportar();
    const archivo = new File([JSON.stringify(copia, null, 2)], `calistenia-${fechaLocal()}.json`, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
      await navigator.share({ files: [archivo] });
    } else {
      const url = URL.createObjectURL(archivo);
      const a = h('a', { href: url, download: archivo.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    const ajustes = { ...estado.ajustes, ultimaCopia: copia.fecha };
    if (await guardar(db.guardarDatos({ ajustes }))) { estado.ajustes = ajustes; aviso('Copia lista. Guardala fuera del teléfono.'); }
    if (raiz.className === 'hoy') pantallaHoy(); else if (raiz.className === 'ajustes') pantallaAjustes();
  } catch (e) {
    if (e.name === 'AbortError') return;
    console.error(e);
    aviso('No se pudo crear la copia. Probá de nuevo.', true);
  }
}

function botonRestaurar() {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
    const archivo = input.files[0];
    input.value = '';
    if (!archivo) return;
    const r = validarCopia(await archivo.text());
    if (!r.ok) return aviso(r.error, true);
    const { copia } = r;
    const n = copia.sesiones.filter(s => s.fin).length;
    const texto = `Copia del ${fmtFecha(copia.fecha)}: ${plural(n, 'entrenamiento', 'entrenamientos')} y ${plural(copia.pesos.length, 'registro de peso', 'registros de peso')}.`;
    if (!await confirmar(estado.perfil ? `${texto} Reemplaza todo lo que hay en este teléfono.` : texto, 'Restaurar copia')) return;
    if (!await guardar(db.restaurar(copia))) return;
    await cargar(); aviso('Copia restaurada.'); pantallaHoy();
  } });
  return h('div', {}, input, h('button', { type: 'button', class: 'suave', onclick: () => input.click() }, 'Restaurar una copia'));
}

function pantallaAjustes() {
  const { perfil, ajustes } = estado;
  const equipo = [perfil.barra && 'barra', perfil.paralelas && 'paralelas'].filter(Boolean).join(' y ') || 'sin equipo';
  mostrar('ajustes', h('h1', {}, 'Ajustes'),
    h('section', {}, h('h2', {}, 'Tus datos'),
      h('ul', { class: 'filas' }, [['Edad', `${perfil.edad} años`], ['Altura', `${fmt(perfil.altura)} cm`], ['Objetivo principal', OBJETIVOS[perfil.principal]],
        ['Objetivo secundario', perfil.secundario ? OBJETIVOS[perfil.secundario] : 'Ninguno'], ['Nivel elegido', NIVELES[perfil.nivel]], ['Equipo', equipo],
        ...(perfil.meta ? [['Peso meta', `${fmt(perfil.meta.meta)} kg`]] : [])].map(([k, v]) => h('li', {}, h('span', {}, k), h('span', {}, v)))),
      h('button', { class: 'secundario', onclick: () => pantallaPerfil() }, 'Editar mis datos'),
      perfil.meta && h('button', { class: 'suave', onclick: () => pantallaMeta({ ...perfil, peso: pesoActual() }, true) }, 'Cambiar peso meta')),
    h('section', {}, h('h2', {}, 'Copia de seguridad'),
      h('p', {}, 'Tus datos están solo en este teléfono. Guardá una copia en Drive o en tu correo para no perderlos.'),
      h('p', { class: 'nota' }, ajustes.ultimaCopia ? `Última copia: ${fmtFecha(ajustes.ultimaCopia)}.` : 'Todavía no guardaste ninguna copia.'),
      h('button', { class: 'secundario', onclick: hacerCopia }, 'Guardar copia'), botonRestaurar()),
    h('p', { class: 'nota' }, `Versión ${VERSION} de la app. Se actualiza sola cuando hay internet.`));
}

// ---------- Inicio ----------
nav.addEventListener('click', ev => {
  const ir = ev.target.closest('button')?.dataset.ir;
  if (ir) ({ hoy: pantallaHoy, progreso: pantallaProgreso, ajustes: pantallaAjustes })[ir]();
});
try {
  await cargar();
  if (!estado.perfil) pantallaPerfil(); else pantallaHoy();
} catch (e) {
  console.error(e);
  mostrar('fallo', h('h1', {}, 'No se pudo abrir la base de datos'),
    h('p', {}, 'Si estás en modo incógnito, abrí la app en una ventana normal. Si no, cerrala y volvé a abrirla.'));
}
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  // La primera instalación también avisa, pero ahí no hay nada que recargar.
  let habiaVersion = Boolean(sw.controller);
  sw.addEventListener('controllerchange', () => {
    if (!habiaVersion) { habiaVersion = true; return; }
    versionNueva = true;
    // En otra pantalla se espera a volver a Hoy, para no cortar un entrenamiento.
    if (raiz.className === 'hoy' && !document.querySelector('dialog[open]')) location.reload();
  });
  sw.register('sw.js').then(reg => {
    // El celular suele traer la app de segundo plano sin volver a cargarla.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {}); // sin internet: se busca la próxima vez
    });
  }).catch(e => console.error('Sin modo offline:', e));
}
