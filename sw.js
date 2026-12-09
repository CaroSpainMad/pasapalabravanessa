/* Service worker: la app funciona sin conexión.
   Estrategia: primero red y, si no hay internet, la copia guardada.
   Si cambias archivos, sube el número de VERSION. */
const PREFIJO = 'supertia-';
const VERSION = PREFIJO + 'v3';
const ASSETS = [
  './', 'index.html', 'style.css', 'app.js', 'preguntas.js', 'manifest.webmanifest',
  'fonts/baloo-700.woff2', 'fonts/baloo-800.woff2', 'fonts/dm-500.woff2', 'fonts/dm-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

/* solo borra copias antiguas de ESTA app: en el mismo dominio viven otras */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIJO) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.open(VERSION).then(c => c.match(req).then(r => r || c.match('index.html'))))
  );
});
