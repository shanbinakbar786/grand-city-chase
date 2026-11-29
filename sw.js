// Grand City Chase — service worker (mobile research item 12).
// Network-first for EVERYTHING, so a redeploy always reaches the player
// on the next load; the cache is only the offline fallback after the
// first successful load. No versioned cache-busting needed.
// ROUND 2 (offline mode): CORE lists EVERY file the game needs, so the
// first install caches the whole game (the old list had only the 5
// original modules — the 8 city modules were cached only by the runtime
// fetch handler). Cache name bumped so the new install replaces the old.
const CACHE = 'gcc-v3'; // ROUND 3: city-plane.js joined CORE, so the cache name bumps
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './modules/world.js',
  './modules/characters.js',
  './modules/vehicles.js',
  './modules/missions.js',
  './modules/police.js',
  './modules/city-shared.js',
  './modules/city-buildings.js',
  './modules/city-roads.js',
  './modules/city-nature.js',
  './modules/city-parked.js',
  './modules/city-people.js',
  './modules/city-traffic.js',
  './modules/city-hills.js',
  './modules/city-plane.js', // ROUND 3: flyable plane (offline/APK)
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
