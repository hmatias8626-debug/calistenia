// Base de datos dentro del teléfono (IndexedDB). Nada de esto sale a la red.
import { VERSION_COPIA } from './copia.js';

const NOMBRE = 'calistenia';
const VERSION = 1;
const ALMACENES = ['datos', 'pesos', 'sesiones'];
let conexion;

function abrir() {
  conexion ??= new Promise((ok, mal) => {
    const r = indexedDB.open(NOMBRE, VERSION);
    r.onupgradeneeded = ({ oldVersion }) => {
      // Las versiones futuras agregan pasos acá, sin borrar lo que ya existe.
      if (oldVersion < 1) {
        r.result.createObjectStore('datos');
        r.result.createObjectStore('pesos', { keyPath: 'fecha' });
        r.result.createObjectStore('sesiones', { keyPath: 'id' });
      }
    };
    r.onsuccess = () => {
      r.result.onversionchange = () => { r.result.close(); conexion = undefined; };
      ok(r.result);
    };
    r.onerror = () => { conexion = undefined; mal(r.error); };
  });
  return conexion;
}

/** Ejecuta los cambios en una sola transacción: se guarda todo o nada. */
async function transaccion(modo, trabajo) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const tx = db.transaction(ALMACENES, modo);
    const resultado = trabajo(nombre => tx.objectStore(nombre));
    tx.oncomplete = () => ok(resultado);
    tx.onerror = tx.onabort = () => mal(tx.error ?? new Error('No se pudo guardar'));
  });
}

export async function leerTodo() {
  const p = await transaccion('readonly', a => ({
    claves: a('datos').getAllKeys(), valores: a('datos').getAll(),
    pesos: a('pesos').getAll(), sesiones: a('sesiones').getAll(),
  }));
  const datos = Object.fromEntries(p.claves.result.map((k, i) => [k, p.valores.result[i]]));
  return { datos, pesos: p.pesos.result, sesiones: p.sesiones.result };
}

export const guardarDatos = objeto => transaccion('readwrite', a => {
  for (const [k, v] of Object.entries(objeto)) a('datos').put(v, k);
});
export const guardarInicio = (datos, peso) => transaccion('readwrite', a => {
  for (const [k, v] of Object.entries(datos)) a('datos').put(v, k);
  a('pesos').put(peso);
});
export const guardarPeso = registro => transaccion('readwrite', a => { a('pesos').put(registro); });
export const guardarSesion = sesion => transaccion('readwrite', a => { a('sesiones').put(sesion); });
export const borrarSesion = id => transaccion('readwrite', a => { a('sesiones').delete(id); });

export async function exportar() {
  const { datos, pesos, sesiones } = await leerTodo();
  return {
    app: 'calistenia', version: VERSION_COPIA, fecha: new Date().toISOString(),
    datos: { perfil: datos.perfil, niveles: datos.niveles }, pesos, sesiones,
  };
}

export const restaurar = copia => transaccion('readwrite', a => {
  ALMACENES.forEach(n => a(n).clear());
  a('datos').put(copia.datos.perfil, 'perfil');
  a('datos').put(copia.datos.niveles, 'niveles');
  a('datos').put({ ultimaCopia: copia.fecha, omitidas: {} }, 'ajustes');
  copia.pesos.forEach(p => a('pesos').put(p));
  copia.sesiones.forEach(s => a('sesiones').put(s));
});
