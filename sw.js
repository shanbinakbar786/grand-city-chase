// Grand City Chase — service worker (mobile research item 12).
// Network-first for EVERYTHING, so a redeploy always reaches the player
// on the next load; the cache is only the offline fallback after the
// first successful load. No versioned cache-busting needed.
// ROUND 2 (offline mode): CORE lists EVERY file the game needs, so the
// first install caches the whole game (the old list had only the 5
// original modules — the 8 city modules were cached only by the runtime
// fetch handler). Cache name bumped so the new install replaces the old.
const CACHE = 'gcc-v15'; // ROUND 13: R13 modules + vehicle/boat GLBs added to CORE — new install replaces the gcc-v14 cache
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './CREDITS.md', // ROUND 13 (W13): third-party model attributions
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
  './modules/city-newdistricts.js', // ROUND 8 (B1): airport / university / port / stadium / industrial
  './modules/city-interiors.js', // ROUND 8 (B2): restaurant / 4 houses / market / library
  './modules/city-cricket.js', // ROUND 12 (W7): cricket ground
  './modules/city-leisure.js', // ROUND 12 (W7): cinema + park + bazaar
  './modules/city-terrain.js', // ROUND 12 (W8): sea/beach extension + mountains + shop row
  './modules/city-decor.js', // ROUND 12 (W11): ring-road lamps/trees, benches, bus stops, billboards, cones, flags
  './modules/city-facades.js', // ROUND 12 (W4): facade dressing (windows/awnings/signage)
  // ROUND 13 (W13 integration): every new R13 module.
  './modules/city-achievements.js', // W7: achievements
  './modules/city-animals.js', // W39: dogs/cats/birds
  './modules/city-beachlife.js', // W30: promenade + beachgoers
  './modules/city-boat.js', // W2: speedboat + jet ski
  './modules/city-bicycle.js', // W1: pedal bicycle (helper)
  './modules/city-civic.js', // W3: hospitals + police station
  './modules/city-cockpit.js', // W44: in-cab dashboard
  './modules/city-ets2-look.js', // W44: roundabout greenery + scaffolding
  './modules/city-forest.js', // W31: Green Forest
  './modules/city-fuel.js', // W5: fuel + pumps
  './modules/city-furniture.js', // W32/W29: furniture + tree GLB placer
  './modules/city-glb-fleet.js', // W27: fleet GLB map + skinned humans
  './modules/city-helicopter.js', // W1: helipad + helicopter
  './modules/city-newchars.js', // W40: Bilal/Kamran/Usman/Hina
  './modules/city-npc-props.js', // W48: NPC props + bus doors
  './modules/city-parking.js', // W11: parking lots
  './modules/city-pedestrian.js', // W33: sidewalks + crossings + routing
  './modules/city-pkvehicles.js', // W16: Pakistani vehicles
  './modules/city-rail.js', // W17: train + metro
  './modules/city-rescue.js', // W15: ambulances + injured NPCs
  './modules/city-river.js', // W21: Grand River + bridges
  './modules/city-roadfixes.js', // W22: road fixes
  './modules/city-ships.js', // W18: ferry + yacht
  './modules/city-shopgoods.js', // W28: visible shop goods
  './modules/city-snow.js', // W41: snow
  './modules/city-special.js', // W20: farm + tractor + crane
  './modules/city-style.js', // W6: gym/barber/tattoo
  './modules/city-trafficlights.js', // W47: traffic-light driver
  './modules/city-utility.js', // W19: fire truck + garbage truck
  './modules/city-weaponshop.js', // W4: weapon shop
  './modules/missions-r13b.js', // W35: M12-M15 (merged into missions.js at build; kept for reference)
  './modules/handheld.js', // ROUND 8 (G): weapons/tools held + used in hand
  './modules/online.js', // ROUND 8 (E): online lobby + leaderboards (local + shared)
  './assets/logo.webp',
  './assets/logo-intro.mp4', // ROUND 11 (W6): owner-selected boot logo video (boy + girl + red car, neon night city) — precached so it plays offline on first load too
  // ROUND 13 (W2 SPEC 0 + W0/W27): drivable-vehicle GLBs precached so
  // offline play includes them. Furniture/trees stay lazy-loaded
  // (113 MB total) and are NOT precached.
  './assets/vehicles/vinish-speedboat.glb', // W2
  './assets/vehicles/vinish-jet-ski.glb', // W2
  './assets/vehicles/vinish-heli.glb', // W1 helicopter (if present)
  './assets/vehicles/vinish-bus.glb', // W16 busAC
  './assets/vehicles/vinish-sedan.glb',
  './assets/vehicles/vinish-taxi.glb',
  './assets/vehicles/vinish-sports.glb',
  './assets/vehicles/vinish-suv.glb',
  './assets/vehicles/vinish-police.glb',
  './assets/vehicles/vinish-bike-125.glb',
  './assets/ets2/3dassets-34194.glb', // W44-2: default drivable bus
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
  // 5 ACTION CLIPS (Danish/Ayesha deploy): punch / push / crouch /
  // aim / phone — loaded by the player + NPC manifests (mixamo.js).
  './assets/animations/punch.glb',
  './assets/animations/push.glb',
  './assets/animations/crouch.glb',
  './assets/animations/aim.glb',
  './assets/animations/phone.glb',
  // ROUND 8 (H): 10 more CC0 photo textures (Poly Haven), 1024x1024,
  // re-encoded q75 — 1,454,726 bytes total. Files carry the _1k suffix
  // (see modules/city-shared.js photoSurfaceTexture calls).
  './assets/textures/brick_pavement_1k.jpg',
  './assets/textures/painted_brick_1k.jpg',
  './assets/textures/concrete_floor_1k.jpg',
  './assets/textures/patterned_cobblestone_1k.jpg',
  './assets/textures/asphalt_01_1k.jpg',
  './assets/textures/clay_roof_tiles_1k.jpg',
  './assets/textures/metal_plate_1k.jpg',
  './assets/textures/wood_planks_1k.jpg',
  './assets/textures/white_marble_1k.jpg',
  './assets/textures/stone_wall_1k.jpg',
  // ROUND 7: 4 real human character GLBs (Remy/Claire, Blender GLB,
  // texture-optimised) — the player uses the full-res -opt files, the
  // NPCs the decimated -npc files (see modules/skinned.js).
  './assets/characters/arslan-opt.glb',
  './assets/characters/sara-opt.glb',
  './assets/characters/arslan-npc.glb',
  './assets/characters/sara-npc.glb',
  // DANISH/AYESHA DEPLOY: real human Danish (Adam) + Ayesha (Jody) GLBs.
  './assets/characters/danish-opt.glb',
  './assets/characters/ayesha-opt.glb',
  // ROUND 9 (N): decimated Danish/Ayesha NPC GLBs (real-human pedestrians).
  './assets/characters/danish-npc.glb',
  './assets/characters/ayesha-npc.glb',
  // ROUND 9 (B/W/T/R): Poly Haven 1k PBR sets (CC0) — asphalt, brick,
  // plaster, bark, leaves (diffuse + normal + roughness where present).
  './assets/textures/asphalt_01_diffuse_1k.jpg',
  './assets/textures/asphalt_01_nor_gl_1k.jpg',
  './assets/textures/asphalt_01_rough_1k.jpg',
  './assets/textures/brick_4_diffuse_1k.jpg',
  './assets/textures/brick_4_nor_gl_1k.jpg',
  './assets/textures/brick_4_rough_1k.jpg',
  './assets/textures/beige_wall_001_diffuse_1k.jpg',
  './assets/textures/beige_wall_001_nor_gl_1k.jpg',
  './assets/textures/beige_wall_001_rough_1k.jpg',
  './assets/textures/bark_brown_01_diffuse_1k.jpg',
  './assets/textures/bark_brown_01_nor_gl_1k.jpg',
  './assets/textures/bark_brown_01_rough_1k.jpg',
  './assets/textures/forest_leaves_02_diffuse_1k.jpg',
  './assets/textures/forest_leaves_02_nor_gl_1k.jpg',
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
