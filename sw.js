// Grand City Chase — service worker.
// Navigations are network-first (3.5 s race to the cached index); game
// subresources are cache-first with runtime refill, and the background
// precache fills the rest by tier. The cache is the offline fallback
// after the first successful load. Bump CACHE on every deploy that
// changes any cached file, or players keep the old build.
// R32 (Dec 6 — first-load fix): activate keeps the newest previous
// cache as a FALLBACK (the old code deleted every old cache, so after a
// deploy the game had no offline copy of the 206 MB world until the
// background precache finished). A stalled subresource fetch now times
// out after 20 s and falls back to that cache instead of hanging the
// loader forever. The old char/anim migration loop is gone — it froze
// old-build GLBs into the new cache, where they were never revalidated.
const CACHE = 'gcc-v28'; // R34.2 orientation fix // R34.1 kamran portrait fix // R34 remove-first // R33 W03+W04: W04 +22 runtime files into CORE (airport interior, Minar parked cars, market food/stalls, beach palm) + logo-intro.mp4 promoted to ESSENTIAL + offline.html fallback; W03 LAZY tier (landmarks/animals/animated/adhan leave the background precache). CACHE-FIRST RULE: bump this on EVERY deploy that changes any cached file, or players keep the old build (code also revalidates after a fresh navigation, see fetch handler).
const CORE = [
  './', // ROUND 14 (W24 — F1): vendored three.js r160 — boot no longer
  // depends on the jsDelivr CDN; these files MUST stay in CORE or an
  // offline boot fails at the import map. Cache stays gcc-v17 (sw.js
  // byte change alone triggers the update, so existing installs pick
  // the new entries up on the next load).
  './assets/vendor/three/build/three.module.js',
  './assets/vendor/three/examples/jsm/loaders/GLTFLoader.js',
  './assets/vendor/three/examples/jsm/loaders/DRACOLoader.js', // R32: Draco decoder loader (three r160) — compressed GLBs need it
  './assets/vendor/three/examples/jsm/libs/draco/draco_decoder.js', // R32: Draco decoder (JS fallback, loaded by DRACOLoader)
  './assets/vendor/three/examples/jsm/libs/draco/draco_decoder.wasm', // R32: Draco decoder (WASM)
  './assets/vendor/three/examples/jsm/libs/draco/draco_wasm_wrapper.js', // R32: Draco WASM wrapper (loaded by DRACOLoader)
  './assets/vendor/three/examples/jsm/loaders/RGBELoader.js',
  './assets/vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
  './assets/vendor/three/examples/jsm/utils/SkeletonUtils.js',
  './index.html',
  './offline.html', // R33 W04 (PWA): offline fallback page — served when a first visit happens with no net and no cached index (was: browser error page)
  './manifest.json',
  './assets/icon-192.png', // R33 W04 (PWA): manifest icon 192x192 — must be in CORE or installability check fails offline
  './assets/icon-512.png', // R33 W04 (PWA): manifest icon 512x512
  './assets/icon-maskable-512.png', // R33 W04 (PWA): maskable icon 512x512
  './CREDITS.md', // ROUND 13 (W13): third-party model attributions
  './modules/world.js',
  './modules/characters.js',
  './modules/skinned.js', // ROUND 7: real human character loading/cloning
  './modules/glb-loader.js', // R32: shared Draco-capable GLTFLoader (all 10 loader sites use it)
  './modules/vehicles.js',
  './modules/missions.js',
  './modules/police.js',
  './modules/city-shared.js',
  './modules/city-buildings.js',
  './modules/city-roads.js',
  './modules/city-route.js', // R30: red route line logic (statically imported by index.html)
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
  // ROUND 33 (W02): real Vinish people / houses / towers / shops + the
  // Mint dump truck — all wired in (city-people.js, city-buildings.js,
  // city-traffic.js) and preloaded at boot, so they must be in CORE for
  // offline first load. 27 files, ~28 MB.
  './assets/r33/vinish-lowpoly-people-child.glb',
  './assets/r33/vinish-lowpoly-people-shopkeeper.glb',
  './assets/r33/vinish-lowpoly-people-old-man.glb',
  './assets/r33/vinish-casual-man-in-hoodie.glb',
  './assets/r33/vinish-casual-woman-in-summer-dress.glb',
  './assets/r33/vinish-business-businessman-briefcase.glb',
  './assets/r33/vinish-older-grandmother-glasses.glb',
  './assets/r33/vinish-workers-security-guard.glb',
  './assets/r33/vinish-houses-stone-cottage.glb',
  './assets/r33/vinish-houses-modern-house.glb',
  './assets/r33/vinish-houses-bungalow.glb',
  './assets/r33/vinish-houses-family-house.glb',
  './assets/r33/vinish-houses-townhouses.glb',
  './assets/r33/vinish-suburban-ranch-house.glb',
  './assets/r33/vinish-suburban-colonial-house.glb',
  './assets/r33/vinish-houses-mediterranean-villa-dec.glb',
  './assets/r33/vinish-lowpolycity-apartment-block.glb',
  './assets/r33/vinish-citykit-apartment-block-01.glb',
  './assets/r33/vinish-citykit-apartment-block-02.glb',
  './assets/r33/vinish-lowpolycity-corner-shop.glb',
  './assets/r33/vinish-colorful-corner-cafe.glb',
  './assets/r33/vinish-colorful-pastel-townhouses-dec.glb',
  './assets/r33/vinish-colorful-balcony-apartments-dec.glb',
  './assets/r33/mint-dump-truck.glb',
  './assets/r33/3dassets-road-module-centre-line.glb', // R33 W06: avenue road tile (CC0)
  './assets/r33/sketchfab-hotel-tower.glb', // R33 W33 (Sketchfab): blue-glass hotel tower at (90,64), CC BY 4.0
  './assets/r33/sketchfab-modern-villa-1k.glb', // R33 W33 (Sketchfab): modern brick villa, village rotation, CC BY 4.0 (textures PNG -> JPEG q82, 8.7 -> 1.45 MB)
  './assets/props/playground.glb', // R27: Greater Iqbal Park children's play area
  './assets/props/seat-canopy-swing.glb', // R27: park canopy swing
  './assets/props/bench-park.glb', // R27: park benches
  './assets/props/table-picnic.glb', // R27: park picnic tables
  './assets/props/kiosk-park.glb', // R27: park kiosk
  './assets/props/play-seesaw.glb', // R28 W28A: decimated Vinish seesaw
  './assets/props/play-merry-go-round.glb', // R28 W28A
  './assets/props/play-monkey-bars.glb', // R28 W28A
  './assets/props/play-spring-rider.glb', // R28 W28A
  './assets/props/play-swing-set.glb', './assets/props/play-nest-swing.glb', './assets/props/play-wave-slide.glb', './assets/props/play-tower.glb', // R31 Design 2 second park (Vinish, decimated)
  './assets/props/fountain-stone.glb', // R28 W28A: park plaza fountain
  './assets/trees/vinish-maple-dec2500.glb', // R27: park trees
  './assets/trees/vinish-oak-dec2500.glb', // R27: park trees
  './assets/trees/mint-palm.glb', // R27: Greater Iqbal Park palms
  './assets/ets2/lowpoly-townhouse.glb', // R27: houses around Greater Iqbal Park
  './assets/ets2/lowpoly-apartment-dec8000.glb', // R27: buildings around Greater Iqbal Park
  './assets/ets2/lowpoly-villa.glb', // R27 Building Design 1: modern houses around Greater Iqbal Park
  './assets/mosque/mint-domed-stone-mosque.glb', // ROUND 14 (W14): Mint mosque dome crown (cache stays gcc-v17)
  './assets/mosque/adhan-aqib-azeez.mp3', // ROUND 15 (W6): azan recording, Wikimedia Commons CC BY-SA 4.0 (cache stays gcc-v17)
  './modules/city-airdestinations.js', // ROUND 14 (W17): airplane cargo destinations M17–M20 (cache stays gcc-v17)
  './assets/vehicles/vinish-airliner.glb', // ROUND 14 (W17): cargo plane (cache stays gcc-v17)
  './assets/vehicles/vinish-jet-narrow-dec.glb', // R31: parked narrow-body jet
  './assets/vehicles/vinish-jet-regional-dec.glb', // R31: parked regional jet
  './assets/vehicles/vinish-jet-business-dec.glb', // R31: parked business jet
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
  './modules/city-infill.js', // R28B: empty-place infill (cache stays gcc-v17)
  './modules/city-secondpark.js', // R28 W28A: Airport Family Park near South Airport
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
  './assets/vehicles/mint-yacht.glb', // R28C yacht (Mint CC0)
  './assets/vehicles/vinish-heli.glb', // W1 helicopter (if present)
  './assets/vehicles/vinish-sedan.glb',
  './assets/vehicles/vinish-taxi.glb',
  './assets/vehicles/vinish-police.glb',
  './assets/vehicles/vinish-hatchback.glb', // R14 W9: drivable hatchback
  './assets/vehicles/vinish-heli-airamb.glb', // R14 W9: drivable air ambulance
  './assets/vehicles/vinish-heli-white.glb', // R31 white heli
  './assets/vehicles/vinish-heli-red.glb', // R31 red rescue heli
  './assets/vehicles/vinish-snowplow.glb', // R31 winter: city snowplow (Vinish, decimated)
  './assets/airport/mall-escalator-nosteps.glb', './assets/airport/passenger-elevator-car.glb', // R31 airport interior mall (Vinish, escalator steps stripped)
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
  './assets/vehicles/mint-rickshaw.glb', // R26: Mint Auto Rickshaw CC0, decimated 10,101 tris
  './assets/vehicles/vinish-crane.glb', // R26: Vinish articulated crane truck, decimated 9,771 tris
  './assets/vehicles/vinish-bus-city.glb', // R31: real city bus (replaces 34194)
  './assets/vehicles/vinish-bus-coach.glb', // R31: yellow luxury coach / busAC
  './assets/vehicles/vinish-bus-electric.glb', // R31: electric city bus / busNonAC
  './assets/vehicles/vinish-bus-schoolbus.glb', // R31: school bus
  './assets/vehicles/vinish-bus-doubledecker.glb', // R31: blue double-decker
  './assets/vehicles/vinish-bus-city-traffic.glb', // R31: ring traffic city bus
  './assets/vehicles/vinish-bus-electric-traffic.glb', // R31: ring traffic electric bus
  './assets/vehicles/vinish-bus-coach-traffic.glb', // R31: ring traffic coach
  './assets/vehicles/vinish-bus-doubledecker-traffic.glb', // R31: ring traffic double-decker
  './assets/vehicles/vinish-bus-minibus-traffic.glb', // R31: ring traffic minibus
  // R31 (W10): 27 new GLBs — 12 cars (6 heroes + 6 traffic), 5 bikes/
  // scooters (red 70 REMOVED 6 Dec 01:09 — owner: reads as a bicycle),
  // 9 semis (4 heroes + 4 traffic + tractor cab), 1 school-bus traffic.
  './assets/vehicles/vinish-car-gt-red.glb', // R31: GT red hero (sports)
  './assets/vehicles/vinish-car-gt-teal.glb', // R31: GT teal hero (coupe)
  './assets/vehicles/vinish-car-ev-suv-blue.glb', // R31: EV SUV blue hero
  './assets/vehicles/vinish-car-ev-white.glb', // R31: white futuristic sports hero
  './assets/vehicles/vinish-car-ev-blue.glb', // R31: blue futuristic sports hero
  './assets/vehicles/vinish-car-boxy-orange.glb', // R31: orange off-road SUV hero (owner-approved 6 Dec 01:09)
  './assets/vehicles/vinish-car-gt-red-traffic.glb', // R31: GT red traffic
  './assets/vehicles/vinish-car-gt-teal-traffic.glb', // R31: GT teal traffic (coupe)
  './assets/vehicles/vinish-car-ev-suv-blue-traffic.glb', // R31: EV SUV blue traffic
  './assets/vehicles/vinish-car-ev-white-traffic.glb', // R31: white sports traffic
  './assets/vehicles/vinish-car-ev-blue-traffic.glb', // R31: blue sports traffic
  './assets/vehicles/vinish-car-boxy-orange-traffic.glb', // R31: orange SUV traffic
  './assets/vehicles/vinish-bike-125-black.glb', // R31: black 125 bike
  './assets/vehicles/vinish-ebike-moped-red.glb', // R31: red e-bike
  './assets/vehicles/vinish-ebike-moped-black.glb', // R31: black e-bike
  './assets/vehicles/vinish-scooter-blue.glb', // R31: blue scooter (approved 6 Dec 01:09)
  './assets/vehicles/vinish-scooter-red.glb', // R31: red scooter
  './assets/vehicles/vinish-vintage-motorcycle-red.glb', // R31 APPROVED: red 125 bike (owner 6 Dec 01:14)
  './assets/vehicles/vinish-sport-motorcycle-black.glb', // R31 APPROVED: black sport bike (owner 6 Dec 01:14)
  './assets/vehicles/innerscene-electric-enduro-blue.glb', // R31 APPROVED: blue electric bike (owner 6 Dec 01:14)
  './assets/vehicles/vinish-semi-container.glb', // R31: container semi hero
  './assets/vehicles/vinish-semi-tanker.glb', // R31: tanker semi hero
  './assets/vehicles/vinish-semi-curtain.glb', // R31: curtainside semi hero
  './assets/vehicles/vinish-semi-dryvan.glb', // R31: dry-van semi hero
  './assets/vehicles/vinish-tractor-cab.glb', // R31: day-cab tractor hero
  './assets/vehicles/vinish-semi-container-traffic.glb', // R31: container semi traffic
  './assets/vehicles/vinish-semi-tanker-traffic.glb', // R31: tanker semi traffic
  './assets/vehicles/vinish-semi-curtain-traffic.glb', // R31: curtainside semi traffic
  './assets/vehicles/vinish-semi-dryvan-traffic.glb', // R31: dry-van semi traffic
  './assets/vehicles/vinish-bus-schoolbus-traffic.glb', // R31: school bus traffic (7th ring bus)
  // ROUND 14 (W5): the R14 traffic/parked/light GLBs precached so the
  // sync bakes at build time (parked cars, traffic lights) and the
  // async traffic bakes work offline too (~0.7 MB total).
  './modules/city-glb-bake.js', // W5: GLB -> merged vertex-colour bake
  './modules/city-streetprops.js', // W5 (W32 PS-10): real prop GLBs
  './assets/vehicles/vinish-van.glb', // W5: parked species + traffic hiRoof
  './assets/vehicles/vinish-pickup.glb', // W5: parked species + traffic pickup
  './assets/vehicles/vinish-boxtruck.glb', // W5: traffic cargoTruck
  './assets/ets2/3dassets-box-truck.glb', // W5 (W44-5): box-truck traffic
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
  './assets/animals/bird-pigeon-flock.glb', './assets/animals/bird-gull-flock.glb', // R26 flock birds (Vinish, decimated, Fly/Glide)
  './assets/animals/bird-owl-flock.glb', './assets/animals/bird-parrot-flock.glb', './assets/animals/bird-eagle-flock.glb', './assets/animals/bird-crow-flock.glb', './assets/animals/bird-sparrow-flock.glb', // R31 birds Set 3 + sparrow/crow/koel (Vinish, decimated)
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
  // R30 offline audit: runtime assets that were referenced by the game
  // but missing from CORE (21 Quaternius UAL clips, 7 Mint fleet GLBs,
  // furniture/props/trees) — offline they fell back to procedural or
  // vanished unless a previous online session had runtime-cached them.
  './assets/animated/quaternius-ual/arms-folded.glb',
  './assets/animated/quaternius-ual/carry-walk.glb',
  './assets/animated/quaternius-ual/climb.glb',
  './assets/animated/quaternius-ual/dance.glb',
  './assets/animated/quaternius-ual/eat.glb',
  './assets/animated/quaternius-ual/get-up.glb',
  './assets/animated/quaternius-ual/interact.glb',
  './assets/animated/quaternius-ual/jog.glb',
  './assets/animated/quaternius-ual/knockback.glb',
  './assets/animated/quaternius-ual/no.glb',
  './assets/animated/quaternius-ual/pick-up.glb',
  './assets/animated/quaternius-ual/rail-call.glb',
  './assets/animated/quaternius-ual/rail.glb',
  './assets/animated/quaternius-ual/sit-down.glb',
  './assets/animated/quaternius-ual/sitting-talk.glb',
  './assets/animated/quaternius-ual/sitting.glb',
  './assets/animated/quaternius-ual/stand-up.glb',
  './assets/animated/quaternius-ual/swim.glb',
  './assets/animated/quaternius-ual/tread-water.glb',
  './assets/animated/quaternius-ual/walk-formal.glb',
  './assets/animated/quaternius-ual/yes.glb',
  './assets/furniture/armchair.glb',
  './assets/furniture/bag-grocery.glb',
  './assets/furniture/basin-pedestal.glb',
  './assets/furniture/basket-shopping.glb',
  './assets/furniture/basket-stack.glb',
  './assets/furniture/bath-laundry-basket.glb',
  './assets/furniture/bath-scale.glb',
  './assets/furniture/bath-soap-set.glb',
  './assets/furniture/bay-hanging.glb',
  './assets/furniture/bed-double.glb',
  './assets/furniture/bookshelf.glb',
  './assets/furniture/cafe-barista-tools.glb',
  './assets/furniture/cafe-grinder.glb',
  './assets/furniture/cafe-pour-over.glb',
  './assets/furniture/cart-shopping.glb',
  './assets/furniture/case-meat-display.glb',
  './assets/furniture/chair-dining.glb',
  './assets/furniture/checkout-counter.glb',
  './assets/furniture/checkout-self.glb',
  './assets/furniture/counter-deli.glb',
  './assets/furniture/desk-cash.glb',
  './assets/furniture/desk-writing.glb',
  './assets/furniture/display-cake-case.glb',
  './assets/furniture/display-jewellery.glb',
  './assets/furniture/display-pallet.glb',
  './assets/furniture/display-scarf.glb',
  './assets/furniture/display-slatwall.glb',
  './assets/furniture/fitting-room-row.glb',
  './assets/furniture/form-dress.glb',
  './assets/furniture/freezer-chest.glb',
  './assets/furniture/fridge-drinks.glb',
  './assets/furniture/garage-tool-chest.glb',
  './assets/furniture/garage-workbench.glb',
  './assets/furniture/gate-entrance.glb',
  './assets/furniture/gate-security.glb',
  './assets/furniture/kitchen-blender.glb',
  './assets/furniture/kitchen-cookware.glb',
  './assets/furniture/kitchen-cutting-board.glb',
  './assets/furniture/kitchen-espresso.glb',
  './assets/furniture/kitchen-fridge.glb',
  './assets/furniture/kitchen-hood.glb',
  './assets/furniture/kitchen-kettle.glb',
  './assets/furniture/kitchen-toaster.glb',
  './assets/furniture/kitchen-unit.glb',
  './assets/furniture/kitchen-wall-cabinet.glb',
  './assets/furniture/lamp-floor.glb',
  './assets/furniture/menu-board.glb',
  './assets/furniture/mirror-cabinet.glb',
  './assets/furniture/mirror-fitting.glb',
  './assets/furniture/rack-bread.glb',
  './assets/furniture/rack-clothing.glb',
  './assets/furniture/rack-garment-round.glb',
  './assets/furniture/register-cash.glb',
  './assets/furniture/rug-area.glb',
  './assets/furniture/shelf-grocery.glb',
  './assets/furniture/shelving-cubby.glb',
  './assets/furniture/shower-enclosure.glb',
  './assets/furniture/sign-aisle.glb',
  './assets/furniture/sofa.glb',
  './assets/furniture/spinner-card.glb',
  './assets/furniture/spinner-sunglasses.glb',
  './assets/furniture/stand-shoe-display.glb',
  './assets/furniture/stool-bar-swivel.glb',
  './assets/furniture/table-butcher-block.glb',
  './assets/furniture/table-coffee.glb',
  './assets/furniture/table-dining.glb',
  './assets/furniture/table-folded-clothes.glb',
  './assets/furniture/table-jeans-display.glb',
  './assets/furniture/table-side.glb',
  './assets/furniture/towel-rail.glb',
  './assets/furniture/tv-console-modern.glb',
  './assets/furniture/tv-flat.glb',
  './assets/furniture/wall-shoe.glb',
  './assets/furniture/wardrobe.glb',
  './assets/props/bike-rack.glb',
  './assets/props/birdbath.glb',
  './assets/props/bollard.glb',
  './assets/props/bus-stop.glb',
  './assets/props/chair-egg-hanging.glb',
  './assets/props/churn-milk.glb',
  './assets/props/container-shipping.glb',
  './assets/props/coop-chicken.glb',
  './assets/props/crate-wooden.glb',
  './assets/props/fence-farm.glb',
  './assets/props/fire-hydrant.glb',
  './assets/props/food-bread.glb',
  './assets/props/food-cart.glb',
  './assets/props/food-fruit-set.glb',
  './assets/props/food-ice-cream.glb',
  './assets/props/gate-farm.glb',
  './assets/props/goal-soccer.glb',
  './assets/props/hoop-basketball.glb',
  './assets/props/kiosk-coffee.glb',
  './assets/props/kiosk-phone-accessory.glb',
  './assets/props/litter-bin.glb',
  './assets/props/lounger-sun.glb',
  './assets/props/parasol-cantilever.glb',
  './assets/props/parking-meter.glb',
  './assets/props/planter-box.glb',
  './assets/props/pots-terracotta.glb',
  './assets/props/set-patio-dining.glb',
  './assets/props/sign-stop.glb',
  './assets/props/street-light.glb',
  './assets/props/thela-fruit-barrow.glb',
  './assets/props/trough-farm.glb',
  './assets/props/vending-machine.glb',
  './assets/trees/vinish-beech-dec2500.glb',
  './assets/trees/vinish-jungle-bamboo-clump.glb',
  './assets/trees/vinish-jungle-banana-plant.glb',
  './assets/trees/vinish-jungle-coconut-palm.glb',
  './assets/trees/vinish-jungle-fallen-log.glb',
  './assets/trees/vinish-jungle-monstera.glb',
  './assets/trees/vinish-jungle-mossy-boulders.glb',
  './assets/trees/vinish-lime-dec2500.glb',
  './assets/trees/vinish-palms-bottle-palm.glb',
  './assets/trees/vinish-palms-cycad.glb',
  './assets/trees/vinish-palms-golden-cane-palm.glb',
  './assets/trees/vinish-palms-royal-palm.glb',
  './assets/trees/vinish-palms-screw-pine.glb',
  './assets/trees/vinish-palms-tree-fern.glb',
  './assets/trees/vinish-planetree-dec2500.glb',
  './assets/trees/vinish-willow-dec2500.glb',
  './assets/vehicles/mint-muscle.glb',
  './assets/vehicles/mint-police.glb',
  './assets/vehicles/mint-sedan.glb',
  './assets/vehicles/mint-sports.glb',
  './assets/vehicles/mint-suv.glb',
  './assets/vehicles/mint-taxi.glb',
  // R33 W04 (PWA/offline audit): 22 runtime-loaded files that were
  // referenced by game code but missing from CORE — offline they fell
  // back to procedural or vanished unless a previous online session had
  // runtime-cached them. (+8.4 MB CORE, 88.7 MB total.)
  // Airport terminal interior (modules/city-airdestinations.js manifest,
  // loaded via loadFurnitureGLB):
  './assets/airport/airport-check-in-desk.glb',
  './assets/airport/self-check-in-kiosk.glb',
  './assets/airport/airport-gate-podium.glb',
  './assets/airport/airport-gate-seating-row.glb',
  './assets/airport/baggage-carousel.glb',
  './assets/airport/bag-x-ray-scanner.glb',
  './assets/airport/walk-through-metal-detector.glb',
  './assets/airport/automatic-boarding-gate.glb',
  './assets/airport/queue-stanchion-set.glb',
  './assets/airport/flight-information-board.glb',
  './assets/airport/passenger-boarding-bridge.glb',
  // Minar-e-Pakistan parked cars (modules/city-minar.js:866,870 — still
  // placed even though the index.html preloads were replaced by R31 GT/EV):
  './assets/vehicles/vinish-sports.glb',
  './assets/vehicles/vinish-suv.glb',
  // Market food + stalls (modules/city-interiors.js:723 restFoods,
  // :880 marketStalls — dynamically built 'assets/props/<name>.glb' /
  // 'assets/furniture/<name>.glb' paths):
  './assets/props/food-burger.glb',
  './assets/props/food-pizza.glb',
  './assets/props/food-fries.glb',
  './assets/props/food-hot-dog.glb',
  './assets/furniture/stall-fruit.glb',
  './assets/furniture/stall-spice.glb',
  './assets/furniture/stall-craft.glb',
  './assets/furniture/stall-bread.glb',
  // Beach palm (modules/city-terrain.js:464 — dynamically built
  // 'assets/trees/mint-coconut-palm.glb'):
  './assets/trees/mint-coconut-palm.glb',
 ];

// R33 W03 — LAZY tier: files the game already fetches ON DEMAND with a
// procedural/placeholder fallback, so they must NOT be in the background
// precache that competes with play on a slow link. They still download
// the first time they are needed and the fetch handler's runtime refill
// caches them afterwards, so offline play gains them over time.
//   landmarks 4 files, animals 20 files, animated 32 files, adhan mp3 1 file
//   = 57 files / ~17.0 MB kept out of the background fill (CORE 491 ->
//   PRECACHE 434). NOTE: logo-intro.mp4 is NOT lazy — R33 W04 made it
//   ESSENTIAL so the first offline load shows the splash video.
// MERGE NOTE (R33): W03's draft listed 58 lazy files / 18.6 MB; the
// shipped CORE holds 57 (the adhan mp3 is the 57th — the 20 animal
// files ARE in CORE, the earlier "9 animals" count was a regex miscount
// that also swallowed comment fragments). Counts re-measured 7 Dec 2026
// by evaluating the CORE array in node (490 entries, 0 duplicates, all
// on disk); the 25 assets/r33/* files added this round are NOT lazy.
const LAZY_URLS = new Set([
  './assets/mosque/adhan-aqib-azeez.mp3',
  ...CORE.filter((u) => u.startsWith('./assets/landmarks/')),
  ...CORE.filter((u) => u.startsWith('./assets/animals/')),
  ...CORE.filter((u) => u.startsWith('./assets/animated/')),
]);
// PRECACHE is what the background fill actually downloads: CORE minus
// the LAZY tier. ESSENTIAL (install) is unchanged — none of the LAZY
// files are in it.
const PRECACHE = CORE.filter((u) => !LAZY_URLS.has(u));

// R29 (owner phone verdict: slow/hanging on slow net): install precaches
// ONLY essentials (code + vendor + logo, ~5.9 MB). The old install addAll'd
// 238 files / 134 MB, saturating a slow connection during play, and the
// fetch handler was network-first for EVERYTHING, so even cached assets
// waited on the slow net every load.
// R30 (owner 5 Dec 22:38 PKT: offline also hangs/not proper): audit fixes —
//  * navigation network-first had NO timeout: on slow/flaky net the page
//    waited on the network forever instead of using the cached index.
//    Now 3.5 s timeout -> cached index, network still updates cache behind.
//  * install swallowed failures (allSettled) and activate then DELETED the
//    old working cache even if essentials were incomplete -> offline dead.
//    Now any essential failure fails install; old SW + cache stay intact.
//  * precache ran in CORE order (props/vehicles first, human characters
//    near the END), started only ~57 s after load, once, and could never
//    resume in the same SW lifetime -> short/slow first session = robots
//    offline. Now priority order (humans/animations/vehicles first),
//    resumable, page re-asks periodically; quota/offline stops cleanly.
//  * cache-first + same cache name across deploys would serve the OLD
//    build forever. CACHE bumped to gcc-v19 (bump EVERY deploy) AND code
//    files revalidate in background after a fresh navigation.
//  * caches.match() searched ALL caches (stale old-version hits during an
//    update); now scoped to the current CACHE only.
//  * no-store requests (online.js connectivity check) were answered from
//    cache, reporting "online" while offline; now passed through.
//  * Range requests (logo video / adhan audio) got a full 200 from cache;
//    now served as a proper 206 slice. Partial 206s are never cached.
//  * a non-ok navigation response (e.g. transient 404) was cached as the
//    index page; now only ok responses are stored.
const ESSENTIAL = CORE.filter((u) => u === './' || u === './index.html' ||
  u === './offline.html' || u === './manifest.json' || u === './assets/logo.webp' ||
  u === './assets/logo-intro.mp4' || // R33 W04: intro video is the splash — install it so the first offline load shows the video, not the static logo (was tier 9, last in the background fill; +1.62 MB install)
  u.startsWith('./modules/') || u.startsWith('./assets/vendor/') ||
  // R30 human/perf: core human clips (~0.9 MB) install with essentials
  // so an offline start never has stiff/robot-animated humans.
  ['./assets/animations/walk.glb', './assets/animations/run.glb',
   './assets/animations/idle.glb', './assets/animations/drive.glb',
   './assets/animations/sit.glb'].includes(u));

async function fetchAndPut(cache, url) {
  // no-cache: revalidate with the server so a stale HTTP-cache copy of an
  // old build is never baked into the new cache (304 when unchanged).
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res || !res.ok) throw new Error('fetch failed: ' + url);
  await cache.put(url, res.clone());
  return res;
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = ESSENTIAL.filter((u) => u !== './');
    let i = 0;
    // Concurrency-limited (4): the old parallel add of ~84 files saturated
    // a slow connection. Any failure throws -> install fails -> the old
    // service worker and its complete cache keep serving offline play.
    async function worker() {
      while (i < urls.length) {
        const u = urls[i++];
        const res = await fetchAndPut(cache, u);
        if (u === './index.html') await cache.put('./', res.clone());
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    await self.skipWaiting();
  })());
});

// Fallback cache: the newest pre-update cache, kept by activate (see
// below). Serves a cache miss when the network stalls or fails, so a
// post-update refill window never leaves the game with nothing.
let FALLBACK_CACHE = null;
async function fallbackMatch(req) {
  try {
    if (!FALLBACK_CACHE) {
      const keys = (await caches.keys()).filter((k) => k !== CACHE).sort();
      FALLBACK_CACHE = keys.length ? keys[keys.length - 1] : null;
    }
    if (!FALLBACK_CACHE) return null;
    return await (await caches.open(FALLBACK_CACHE)).match(req);
  } catch (e) { return null; }
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // R32 (Dec 6 — first-load fix): keep the NEWEST old cache as the
    // fallback and delete only older ones. Deleting every old cache
    // outright meant updating then going offline left NO world GLBs
    // cached (robots / empty city) until a full online precache
    // finished. The fallback serves misses until the new cache refills,
    // and the old char/anim migration loop is gone (it froze old-build
    // GLBs into the new cache forever — they were never revalidated).
    try {
      const keys = await caches.keys();
      const olds = keys.filter((k) => k !== CACHE).sort();
      FALLBACK_CACHE = olds.length ? olds[olds.length - 1] : null;
      for (const key of olds) {
        if (key === FALLBACK_CACHE) continue;
        await caches.delete(key);
      }
    } catch (err) { /* best-effort; precache/runtime refill */ }
    await self.clients.claim();
  })());
});

// Background precache of the full CORE list, most important first, so an
// interrupted fill still leaves humans/animations/vehicles available
// offline. Sequential with a pause so it does not saturate a slow link;
// resumable — the page re-sends 'gcc-precache' periodically and already
// cached files are skipped.
function precacheTier(u) {
  if (u.startsWith('./assets/characters/')) return 1;
  if (u.startsWith('./assets/animations/') || u.startsWith('./assets/animated/quaternius-ual/')) return 2;
  if (u.startsWith('./assets/vehicles/') || u.startsWith('./assets/ets2/')) return 3;
  if (u.startsWith('./assets/mosque/')) return 4;
  if (u.startsWith('./assets/textures/')) return 5;
  if (u.startsWith('./assets/animals/') || u.startsWith('./assets/animated/')) return 6;
  if (u.startsWith('./assets/landmarks/')) return 7;
  if (u === './CREDITS.md') return 9; // R33 W04: logo-intro.mp4 was tier 9 here — it is ESSENTIAL now, so it installs instead of waiting for the background fill
  return 8; // trees / props / furniture
}
let precacheRunning = false;
// R32: report background-precache progress to the page (a tiny
// non-blocking "Downloading city… NN%" line in Settings). Best-effort
// only: the offline sim's mocked `self.clients` has no matchAll, so
// guard everything — progress must never break the fill.
async function postPrecacheProgress(done, total) {
  try {
    if (!self.clients || typeof self.clients.matchAll !== 'function') return;
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    const msg = { type: 'gcc-precache-progress', done, total, percent: total ? Math.round((done / total) * 100) : 100 };
    for (const c of clients) { try { c.postMessage(msg); } catch (e) {} }
  } catch (e) { /* progress is cosmetic; never break the fill */ }
}
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'gcc-precache' || precacheRunning) return;
  precacheRunning = true;
  e.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const queue = PRECACHE.filter((u) => u !== './')
        .sort((a, b) => precacheTier(a) - precacheTier(b));
      const total = queue.length;
      let done = 0;
      let consecutiveFailures = 0;
      for (const u of queue) {
        if (await cache.match(u)) { done++; continue; }
        try {
          await fetchAndPut(cache, u);
          consecutiveFailures = 0;
          done++;
        } catch (err) {
          if (err && err.name === 'QuotaExceededError') break; // cache full: keep what we have
          if (++consecutiveFailures >= 20) break; // offline: stop, resume next ask
          continue;
        }
        if (done % 10 === 0 || done === total) await postPrecacheProgress(done, total);
        await new Promise((r) => setTimeout(r, 500)); // R33 W03: 150 -> 500 ms — the background fill must not starve play traffic on a slow link
      }
      await postPrecacheProgress(done, total);
    } finally {
      precacheRunning = false;
    }
  })());
});

// Set when a navigation fetched a fresh index from the network: code files
// then revalidate once each in the background (stale-while-revalidate), so
// a deploy reaches the player on the NEXT load even if CACHE was not bumped.
let navFresh = false;
const revalidated = new Set();
const CODE_RE = /\.(?:js|json|html|css)(?:\?.*)?$/;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Explicit no-store/no-cache (connectivity check, shared leaderboard)
  // must hit the real network, never the cache.
  if (req.cache === 'no-store' || req.cache === 'no-cache') return;
  const url = new URL(req.url);
  const isNav = req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/');
  if (isNav) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = (await cache.match(req)) || (await cache.match('./index.html'));
      const network = fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
        if (res && res.ok) {
          navFresh = true;
          revalidated.clear();
          await cache.put('./index.html', res.clone()).catch(() => {});
          await cache.put('./', res.clone()).catch(() => {});
        }
        return res;
      });
      e.waitUntil(network.catch(() => {}));
      if (!cached) {
        // R33 W04 (PWA): first visit with no net and nothing cached yet.
        // The old code returned the network promise -> the browser's own
        // error page (or an endless hang on a stalled connection). Serve
        // the cached offline page instead so the player sees what happened
        // (and that one online load fixes it); a stalled first load shows
        // it after 8 s instead of hanging forever. If even offline.html is
        // missing, fall through to the network promise as a last resort.
        const first = await Promise.race([
          network.then((r) => ({ ok: !!(r && r.ok), res: r })).catch(() => ({ ok: false, res: null })),
          new Promise((r) => setTimeout(() => r({ ok: false, res: null, timedOut: true }), 8000)),
        ]);
        if (first.ok) return first.res;
        const off = await cache.match('./offline.html');
        if (off) return off;
        return network;
      }
      // Slow/flaky network must not hang the boot: serve the cached index
      // after 3.5 s; the network copy still lands in cache for next load.
      return Promise.race([
        network.catch(() => cached),
        new Promise((r) => setTimeout(() => r(cached), 3500)),
      ]);
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const range = req.headers.get('range');
    if (hit && range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const buf = await hit.arrayBuffer();
      const start = m && m[1] ? parseInt(m[1], 10) : 0;
      const end = m && m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
      if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
      return new Response(buf.slice(start, end + 1), {
        status: 206,
        headers: {
          'Content-Type': hit.headers.get('Content-Type') || 'application/octet-stream',
          'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength,
          'Accept-Ranges': 'bytes',
        },
      });
    }
    if (hit) {
      if (navFresh && CODE_RE.test(url.pathname) && !revalidated.has(url.pathname)) {
        revalidated.add(url.pathname);
        e.waitUntil(fetch(req.url, { cache: 'no-cache' }).then(async (res) => {
          if (res && res.ok) await cache.put(req, res.clone()).catch(() => {});
        }).catch(() => {}));
      }
      return hit;
    }
    // R32 (Dec 6 — first-load fix): the old `await fetch(req)` had no
    // timeout and no fallback — a stalled (not failed) fetch hung the
    // game's loader forever, because GLTFLoader only falls back to
    // procedural on *rejection*, never on a stall. Now: 20 s timeout,
    // then the pre-update fallback cache, then rethrow.
    let res;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      try { res = await fetch(req, { signal: ctrl.signal }); }
      finally { clearTimeout(timer); }
    } catch (e) {
      res = await fallbackMatch(req);
      if (!res) throw e;
    }
    // Never cache partial (206) or error responses.
    if (res && (res.ok || res.type === 'opaque') && res.status !== 206) {
      const copy = res.clone();
      e.waitUntil(cache.put(req, copy).catch(() => {}));
    }
    return res;
  })());
});
