// Grand City Chase — service worker (mobile research item 12).
// Network-first for EVERYTHING, so a redeploy always reaches the player
// on the next load; the cache is only the offline fallback after the
// first successful load. No versioned cache-busting needed.
// ROUND 2 (offline mode): CORE lists EVERY file the game needs, so the
// first install caches the whole game (the old list had only the 5
// original modules — the 8 city modules were cached only by the runtime
// fetch handler). Cache name bumped so the new install replaces the old.
const CACHE = 'gcc-v7'; // ROUND 7: real human characters joined CORE
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './modules/world.js',
  './modules/characters.js',
  './modules/skinned.js', // ROUND 7: real human character loading/cloning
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
  './modules/mixamo.js', // ROUND 4 (D): Mixamo animation pipeline
  './modules/hd-lighting.js', // ROUND 4 (E): HDRI env + neon pulse
  './modules/city-events.js', // ROUND 5 (B): random events
  './modules/city-minigames.js', // ROUND 5 (C): Coin Rush + Parking Master
  './assets/logo.webp',
  // ROUND 4 (B): 15 CC0 photo textures (Poly Haven) — the game paints
  // first and repaints with the photo when it arrives, so offline play
  // never breaks even before these are cached.
  './assets/textures/asphalt-1024.jpg',
  './assets/textures/brick-red-512.jpg',
  './assets/textures/brick-yellow-512.jpg',
  './assets/textures/plaster-clay-512.jpg',
  './assets/textures/plaster-yellow-512.jpg',
  './assets/textures/plaster-cream-512.jpg',
  './assets/textures/concrete-wall-512.jpg',
  './assets/textures/stucco-white-512.jpg',
  './assets/textures/pavement-512.jpg',
  './assets/textures/grass-512.jpg',
  './assets/textures/sand-512.jpg',
  './assets/textures/dirt-512.jpg',
  './assets/textures/planks-512.jpg',
  './assets/textures/roof-tiles-512.jpg',
  './assets/textures/marble-tiles-512.jpg',
  // ROUND 4 (E): 1K CC0 HDRI (Poly Haven, Kloppenheim 06 Pure Sky).
  './assets/textures/kloppenheim_06_puresky_1k.hdr',
  // ROUND 6: 8 Mixamo animation clips (GLB) — the game loads these at
  // runtime for the character animation pipeline (see modules/mixamo.js).
  './assets/animations/walk.glb',
  './assets/animations/run.glb',
  './assets/animations/idle.glb',
  './assets/animations/jump.glb',
  './assets/animations/drive.glb',
  './assets/animations/sit.glb',
  './assets/animations/talk.glb',
  './assets/animations/walk-casual.glb',
  // ROUND 7: 4 real human character GLBs (Remy/Claire, Blender GLB,
  // texture-optimised) — the player uses the full-res -opt files, the
  // NPCs the decimated -npc files (see modules/skinned.js).
  './assets/characters/arslan-opt.glb',
  './assets/characters/sara-opt.glb',
  './assets/characters/arslan-npc.glb',
  './assets/characters/sara-npc.glb',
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
