// Offline shell. Scope is this folder only. Network first, so an update is never stuck behind the cache.
const V = 'glowmotion-app-3';
const SHELL = ['./', './css/app.css', './manifest.webmanifest', './fonts/Unbounded.woff2', './fonts/PlusJakartaSans.woff2',
  './icons/icon.svg', './icons/mark.svg', './icons/icon-192.png', './vendor/three.module.min.js',
  ...['main', 'store', 'data', 'light', 'stick', 'charts', 'assistant', 'art', 'demo', 'gmfx', 'juice', 'full'].map((f) => `./js/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('glowmotion-app-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((k) => k.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
