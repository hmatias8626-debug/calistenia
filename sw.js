// Al publicar cambios, subir este número (y VERSION en js/app.js) para que los teléfonos bajen la versión nueva.
const CACHE = 'calistenia-v5';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'manifest.webmanifest',
  'js/app.js', 'js/ui.js', 'js/db.js', 'js/peso.js', 'js/rutina.js', 'js/progresion.js', 'js/estadisticas.js', 'js/objetivos.js', 'js/copia.js', 'js/proyeccion.js', 'js/guias.js', 'js/musica.js',
  'medios/musica.m4a', 'medios/flexion_inclinada.mp4', 'medios/colgarse.mp4',
  'medios/sentadilla_silla.mp4', 'medios/plancha_rodillas.mp4', 'medios/marcha.mp4', 'medios/escapulares.mp4', 'medios/remo_toalla.mp4', 'medios/pica.mp4',
  'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('calistenia-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(r => r ? parte(r, e.request.headers.get('range')) : fetch(e.request)));
});

/** Los iPhone piden los videos por partes: hay que responder solo el tramo pedido. */
async function parte(respuesta, rango) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(rango ?? '');
  if (!m) return respuesta;
  const datos = await respuesta.blob();
  const desde = Number(m[1]);
  const hasta = Math.min(m[2] ? Number(m[2]) : Infinity, datos.size - 1);
  if (desde > hasta) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${datos.size}` } });
  return new Response(datos.slice(desde, hasta + 1), { status: 206, headers: {
    'Content-Type': respuesta.headers.get('Content-Type'), 'Accept-Ranges': 'bytes',
    'Content-Length': String(hasta - desde + 1), 'Content-Range': `bytes ${desde}-${hasta}/${datos.size}` } });
}
