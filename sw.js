// Grand City Chase — service worker (mobile research item 12).
// Network-first for EVERYTHING, so a redeploy always reaches the player
// on the next load; the cache is only the offline fallback after the
// first successful load. No versioned cache-busting needed.
// ROUND 2 (offline mode): CORE lists EVERY file the game needs, so the
// first install caches the whole game (the old list had only the 5
// original modules — the 8 city modules were cached only by the runtime
// fetch handler). Cache name bumped so the new install replaces the old.
const CACHE = 'gcc-v17'; // ROUND 14 (W10): sea GLBs added to CORE — new install replaces the gcc-v16 cache (W9's files ride along: W9 added CORE entries without a bump)
const CORE = [
  './', // ROUND 14 (W24 — F1): vendored three.js r160 — boot no longer
  // depends on the jsDelivr CDN; these files MUST stay in CORE or an
  // offline boot fails at the import map. Cache stays gcc-v17 (sw.js
  // byte change alone triggers the update, so existing installs pick
  // the new entries up on the next load).
  './assets/vendor/three/build/three.module.js',
  './assets/vendor/three/examples/jsm/loaders/GLTFLoader.js',
  './assets/vendor/three/examples/jsm/loaders/RGBELoader.js',
  './assets/vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  './assets/vendor/three/examples/jsm/utils/SkeletonUtils.js',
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
  './modules/city-merge.js', // ROUND 15 (W7): deep geometry merge — statically imported by world.js, must be in CORE for offline first load (coordinator, W10 nit #4)
  './modules/city-traffic.js',
  './modules/city-hills.js',
  './modules/city-plane.js', // ROUND 3: flyable plane (offline/APK)
  './modules/mixamo.js', // ROUND 4 (D): Mixamo animation pipeline
  './modules/hd-lighting.js', // ROUND 4 (E): HDRI env + neon pulse
  './modules/city-events.js', // ROUND 5 (B): random events
  './modules/city-minigames.js', // ROUND 5 (C): Coin Rush + Parking Master
  './modules/city-swim.js', // ROUND 14 (W12): swimming — sea + Grand Lake (cache stays gcc-v17)
  './modules/city-mosque.js', // ROUND 14 (W14): Jamia Masjid Grand City + prayer (cache stays gcc-v17)
  './modules/city-minar.js', // ROUND 14 (W28): Greater Iqbal Park + Minar-e-Pakistan + Pakistani flag (cache stays gcc-v17)
  './assets/mosque/mint-domed-stone-mosque.glb', // ROUND 14 (W14): Mint mosque dome crown (cache stays gcc-v17)
  './assets/mosque/adhan-aqib-azeez.mp3', // ROUND 15 (W6): azan recording, Wikimedia Commons CC BY-SA 4.0 (cache stays gcc-v17)
  './modules/city-airdestinations.js', // ROUND 14 (W17): airplane cargo destinations M17–M20 (cache stays gcc-v17)
  './assets/vehicles/vinish-airliner.glb', // ROUND 14 (W17): cargo plane (cache stays gcc-v17)
  './assets/landmarks/statue-of-liberty.glb', // ROUND 14 (W17/W18): New York (cache stays gcc-v17)
  './assets/landmarks/big-ben.glb', // ROUND 14 (W17/W18): London (cache stays gcc-v17)
  './assets/landmarks/tower-bridge.glb', // ROUND 14 (W17/W18): London bonus (cache stays gcc-v17)
  './assets/landmarks/nyc-art-deco-skyscraper.glb', // ROUND 14 (W17/W18): NYC skyline dressing (cache stays gcc-v17)
  './modules/city-newdistricts.js', // ROUND 8 (B1): airport / university / port / stadium / industrial
  './modules/city-interiors.js', // ROUND 8 (B2): restaurant / 4 houses / market / library
  './modules/city-cricket.js', // ROUND 12 (W7): cricket ground
  './modules/city-cricket-match.js', // R15F W18: playable cricket match + tickets + spectating
  './modules/city-leisure.js', // ROUND 12 (W7): cinema + park + bazaar
  './modules/city-terrain.js', // ROUND 12 (W8): sea/beach extension + mountains + shop row
  './modules/city-decor.js', // ROUND 12 (W11): ring-road lamps/trees, benches, bus stops, billboards, cones, flags
  './modules/city-facades.js', // ROUND 12 (W4): facade dressing (windows/awnings/signage)
  // ROUND 13 (W13 integration): every new R13 module.
  './modules/city-camera.js', // ROUND 13 (W8): photo mode + first-person camera — R14 coordinator fix: statically imported by index.html:1027 but was missing from CORE (offline boot would fail without it)
  './modules/city-achievements.js', // W7: achievements
  './modules/city-animals.js', // W39: dogs/cats/birds
  './modules/city-beachlife.js', // W30: promenade + beachgoers
  './modules/city-boat.js', // W2: speedboat + jet ski
  './modules/city-bicycle.js', // W1: pedal bicycle (helper)
  './modules/city-civic.js', // W3: hospitals + police station
  './modules/city-policeteam.js', // ROUND 14 (W30): police team — 1 officer + 6 constables at the police station (cache stays gcc-v17)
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
  './modules/city-livingcity.js', // ROUND 14 (W25): living city — 5 new shops + hotel + showroom + eaters (cache stays gcc-v17)
  './modules/city-banks.js', // ROUND 14 (W29): banks — 4 branches + ATMs + banking + robbery + loans (cache stays gcc-v17)
  './modules/city-snow.js', // W41: snow
  './modules/city-murree.js', // ROUND 14 (W1): Murree mountain snow — statically imported by world.js
  './modules/city-moon.js', // ROUND 14 (W7): moon + night sky + seasons — statically imported by world.js (R14 W8)
  './modules/city-weather.js', // ROUND 14 (W2): rain / sunshine / rainbow / AUTO cycle — statically imported by world.js
  './modules/city-lake.js', // ROUND 14 (W10): Grand Lake — R14 coordinator fix: statically imported by world.js:120 but was missing from CORE (offline boot would fail without it; same class as city-camera.js)
  './modules/city-special.js', // W20: farm + tractor + crane
  './modules/city-style.js', // W6: gym/barber/tattoo
  './modules/city-trafficlights.js', // W47: traffic-light driver
  './modules/city-utility.js', // W19: fire truck + garbage truck
  './modules/city-weaponshop.js', // W4: weapon shop
  './modules/handheld.js', // ROUND 8 (G): weapons/tools held + used in hand
  './modules/online.js', // ROUND 8 (E): online lobby + leaderboards (local + shared)
  './assets/logo.webp',
  './assets/logo-intro.mp4', // ROUND 11 (W6): owner-selected boot logo video (boy + girl + red car, neon night city) — precached so it plays offline on first load too
  // ROUND 13 (W2 SPEC 0 + W0/W27): drivable-vehicle GLBs precached so
  // offline play includes them. Furniture/trees stay lazy-loaded
  // (113 MB total) and are NOT precached.
  './assets/vehicles/vinish-speedboat.glb', // W2
  './assets/vehicles/vinish-jet-ski.glb', // W2
  './assets/vehicles/vinish-ferry-ropax.glb', // ROUND 14 (W10): ro-pax ferry GLB
  './assets/vehicles/vinish-fishingboat.glb', // ROUND 14 (W10): fishing boat GLB
  './assets/vehicles/vinish-sailboat.glb', // ROUND 14 (W10): sailboat GLB
  './assets/vehicles/vinish-containership.glb', // ROUND 14 (W10): container ship GLB
  './assets/vehicles/vinish-heli.glb', // W1 helicopter (if present)
  './assets/vehicles/vinish-bus.glb', // W16 busAC
  './assets/vehicles/vinish-sedan.glb',
  './assets/vehicles/vinish-taxi.glb',
  './assets/vehicles/vinish-sports.glb',
  './assets/vehicles/vinish-suv.glb',
  './assets/vehicles/vinish-police.glb',
  './assets/vehicles/vinish-hatchback.glb', // R14 W9: drivable hatchback
  './assets/vehicles/vinish-heli-airamb.glb', // R14 W9: drivable air ambulance
  './assets/vehicles/mint-schoolbus.glb', // R14 W9: drivable school bus
  './assets/vehicles/vinish-bike-125.glb',
  // R15F W25 integration: W5's 13 real-GLB vehicle swaps precached so
  // offline play keeps them (without CORE they fall back to the
  // toy-like procedural versions offline). Cache stays gcc-v17 —
  // sw.js byte change triggers install, addAll overwrites same-named
  // entries and fetches these new ones; fetch stays network-first.
  './assets/vehicles/vinish-ambulance.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-firetruck.glb', // R15F W5/W16/W17 (decimated ~7k)
  './assets/vehicles/vinish-garbage.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-tractor.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-dumper.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-tanker.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-bike-70.glb', // R15F W5/W16 (decimated ~10k)
  './assets/vehicles/vinish-bike-super.glb', // R15F W5/W16 (decimated ~10k)
  './assets/props/bicycle.glb', // R15F W5: real bicycle GLB (already live, now precached)
  './assets/ets2/3dassets-34194.glb', // W44-2: default drivable bus
  // ROUND 14 (W5): the R14 traffic/parked/light GLBs precached so the
  // sync bakes at build time (parked cars, traffic lights) and the
  // async traffic bakes work offline too (~0.7 MB total).
  './modules/city-glb-bake.js', // W5: GLB -> merged vertex-colour bake
  './modules/city-streetprops.js', // W5 (W32 PS-10): real prop GLBs
  './assets/vehicles/vinish-van.glb', // W5: parked species + traffic hiRoof
  './assets/vehicles/vinish-pickup.glb', // W5: parked species + traffic pickup
  './assets/vehicles/vinish-boxtruck.glb', // W5: traffic cargoTruck
  './assets/ets2/3dassets-box-truck.glb', // W5 (W44-5): box-truck traffic
  './assets/ets2/3dassets-34196.glb', // W5 (W44-5): double-decker ring bus
  './assets/ets2/3dassets-34198.glb', // W5 (W44-5): minibus ring bus
  './assets/ets2/3dassets-34229.glb', // W5 (W44-6): traffic-light model
  './assets/ets2/3dassets-34221.glb', // ROUND 14 (W11): bus-shelter GLB (5 stops use it, preloaded in index.html)
  './assets/props/street_lamp_01-opt.glb', // ROUND 14 (W13, B1): Poly Haven CC0 beach lamp (preloadBeachGLBs)
  './assets/props/modular_street_seating-opt.glb', // ROUND 14 (W13, B1): Poly Haven CC0 beach bench (preloadBeachGLBs)
  './assets/props/outdoor_table_chair_set_01-opt.glb', // ROUND 14 (W13, B1): Poly Haven CC0 beach café set (preloadBeachGLBs)
  // ROUND 14 (W3): animal GLBs precached so offline play includes
  // them (W39 spec, applied here: the 13 R13 animals + the 5 R14
  // husky/shiba/fish/Vinish-bird GLBs, ~18.8 MB total).
  './assets/animals/dog-golden.glb', './assets/animals/dog-shepherd.glb',
  './assets/animals/dog-dachshund.glb', './assets/animals/cat-ginger.glb',
  './assets/animals/cat-grey.glb', './assets/animals/cat-kitten.glb',
  './assets/animals/dog-labrador-sit.glb', './assets/animals/cat-tabby-sit.glb',
  './assets/animals/cat-black-sit.glb', './assets/animals/bird-pigeon.glb',
  './assets/animals/bird-gull.glb', './assets/animals/bird-crow.glb',
  './assets/animals/bird-hawk.glb',
  './assets/animated/poly-pizza-quaternius/husky.glb',
  './assets/animated/poly-pizza-quaternius/shiba.glb',
  './assets/animated/poly-pizza-quaternius/fish.glb',
  './assets/animated/vinish/vinish-pigeon-dec.glb',
  './assets/animated/vinish/vinish-gull-dec.glb',
  // ROUND 14 (W10): Vinish Sea Life GLBs (whale, dolphin, shark, sea
  // turtle, octopus, jellyfish — ~2.5 MB total) so offline play
  // includes the swimming sea creatures.
  './assets/animated/vinish/vinish-whale.glb',
  './assets/animated/vinish/vinish-dolphin.glb',
  './assets/animated/vinish/vinish-shark.glb',
  './assets/animated/vinish/vinish-sea-turtle.glb',
  './assets/animated/vinish/vinish-octopus.glb',
  './assets/animated/vinish/vinish-jellyfish.glb',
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
  // ROUND 6: Mixamo animation clips (GLB) — the game loads these at
  // runtime for the character animation pipeline (see modules/mixamo.js).
  // 13 Mixamo clips below + 5 action clips (punch/push/crouch/aim/phone)
  // + 21 Quaternius UAL clips = 34 in MIXAMO_MANIFEST.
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
