// Grand City Chase — service worker (mobile research item 12).
// Network-first for EVERYTHING, so a redeploy always reaches the player
// on the next load; the cache is only the offline fallback after the
// first successful load. No versioned cache-busting needed.
const CACHE = 'gcc-v1';
const CORE = [
  './',
  './index.html',
  './modules/world.js',
  './modules/characters.js',
  './modules/vehicles.js',
  './modules/missions.js',
  './modules/police.js',
  './assets/logo.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Cache a copy for offline use (opaque CDN responses are fine).
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
