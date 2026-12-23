// Al publicar cambios, subir este número para que los teléfonos bajen la versión nueva.
const CACHE = 'calistenia-v1';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'manifest.webmanifest',
  'js/app.js', 'js/ui.js', 'js/db.js', 'js/peso.js', 'js/rutina.js', 'js/progresion.js', 'js/estadisticas.js', 'js/objetivos.js', 'js/copia.js',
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
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
