const CACHE = 'dog-sticker-shell-v8';
const SHELL = [
  './',
  './index.html',
  './style.css?v=2',
  './fonts/PretendardVariable.woff2',
  './manifest.webmanifest',
  './js/app.js?v=2',
  './js/i18n.js?v=2',
  './js/segment.js?v=2',
  './js/stamps.js?v=2',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && !k.startsWith('dog-sticker-model')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page and its code are always asked for from the network first, so a new
// version shows up on the next load; the cache is the offline fallback. Images
// stay cache-first.
function isShell(url, request) {
  if (request.mode === 'navigate') return true;
  return /\.(html|css|js|webmanifest)$/.test(url.pathname);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // the model and the wasm engine are cached by the app itself
  if (/\/(models|vendor)\//.test(url.pathname)) return;

  if (isShell(url, req)) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html'))),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});
