# Grand City Chase — CITY PLAN (hand-built, real-world-like map)

**Date:** 29 Nov 2026. **Status:** PLANNING ONLY — the HD round is still editing the
game files. No game file is touched by this plan. Work starts only on the
parent's GO, after the HD round finishes.

**Owner's orders (29 Nov 2026, ~13:10–13:13 PKT):**
1. Make EVERYTHING one by one, properly, with NO mistakes. If anything has a
   mistake, fix it.
2. EVERY worker gets ONE job each — tree-maker separate, building-maker
   separate, roads separate, cars separate, humans separate — everyone on
   their own job, working in parallel.
3. Build the WHOLE CITY by hand, with full care — look at reference pictures
   to learn, but NEVER copy anything. All our own design: buildings, roads,
   trees, houses, cars, people. (Rockstar's own method, found by research:
   ~250,000 photos as reference, city rebuilt by hand — NOT photogrammetry,
   NOT copied.)
4. The MAP must be like the REAL WORLD.

**What "real world" means here:** one connected city, not five separate
pads. Every district is reachable by road. Sidewalks run continuously,
crossings sit at junctions, street furniture (lamps, signs, benches, bus
stops) lines the streets, and every building has a ground floor that meets
the street (door, shopfront, awning) instead of a blank wall. A player
walking from Downtown to the Village must feel like they walked through a
real place, not teleported between sets.

---

## 1. The city as it is now (read 29 Nov 2026)

One 400×400 m map, bounds ±195, crossed by two avenues:

| District | Centre | Unlock | What is there now |
|---|---|---|---|
| Downtown | (0, 0) | start | 2 rows of towers (7–20 m) + taller 2nd row (14–28 m) + 2 landmark towers (GRAND 32 m, CITY 28 m) with roof detail + balconies, parapet caps on every building, ground-floor shop signs (MART, CAFE, HOTEL, PIZZA, CLUB…), GRAND CITY gantry at z=-52, 4 street shops (BAKERY, PHARMACY, MOBILE SHOP, JUICE BAR), bus stop, 2 benches, chat pair, sitting NPC |
| Bazaar | (-125, 0) | after M1 | Low buildings (5–9 m) with signs (SPICES, CLOTH, TEA, FRUIT, GOLD), 10 market stalls with striped awnings + goods, 2 fruit carts, chat pair, walkers, packed-earth ground |
| Beach | (0, 145) | after M2 | Sand pad, animated water plane, boardwalk, 4 low beach buildings (BEACH, SURF, JUICE, CAFE), 14 palms, bench facing the sea, walkers, 2 parked bikes |
| Shopping Mall | (130, 0) | after M3 | 56×14×30 mall box, glass curtain wall, double doors + canopy + columns, huge SHOPPING MALL signs, service door + loading bay, planters, parking-lot markings + 10 parked cars (InstancedMesh, glossy paint) |
| Village | (0, -145) | after M4 | ~25 houses (6–8 m, pitched pyramid roofs, chimneys, porches, shutters, gardens), safehouse house at (-12, 72) by the road south of Downtown, dirt paths, ~20 village trees, walkers |

**Shared city systems (already in `modules/world.js`, 1955 lines):**
- Roads: NS avenue + EW avenue (10 m wide, 400 m), mall link, bazaar side
  street; sidewalks (3 m) + curbs + crosswalks + stop lines at 6 junctions.
- Street trees: ~43 along the avenues + palms + village trees (shared
  geometry/materials, merged).
- NPCs: 28 total (23 walking + 2 chatting pairs + 1 sitting), sphere heads
  with painted faces, hair variants, blob shadows, walk/chat/sit animation.
- Lamps: 76 (4 real PointLights downtown + warm light-pool discs everywhere).
- Sky/weather: sun + moon discs, 10 drifting clouds, far skyline ring
  (14 towers), rain (1400 particles), puddles, day/night cycle starting
  10:30 (day ~17 min, night ~10 min), random night rain.
- Lighting: 1 shadow light (sun/moon) with a ±60 m frustum that FOLLOWS the
  player (texel-snapped), hemisphere + cool fill light, 2 baked env maps
  (day/night, PMREM), ACES tone mapping.
- Performance (HD round): static geometry merged per material into buckets
  (~100 meshes instead of ~1,700); target ≤250 draw calls, scene <100k tris.
- Vehicles (`modules/vehicles.js`, 822 lines): 6 drivable — City Sedan
  (free), City Taxi (400), Red Sports Car (600), Street Coupe (800),
  Cargo Truck (1200), City Bike (free, parked at (-3,-10) near start);
  garage repair (2 coins/damage), spray repaint (150), sloped hoods,
  arches, wheels, leaning bike rider.
- Humans (`modules/characters.js`, 909 lines): Arslan (1,650 tris, black
  leather jacket, short hair) + Sara (1,700 tris, wine-red jacket, pink top,
  ponytail), 512px painted faces, portraits, 14 animations, character
  select UI, abilities (Arslan driving focus after M2, Sara police fade
  after M3).
- Systems (`modules/missions.js` 1191 lines, `modules/police.js` 1042 lines,
  `index.html` 2220 lines): 5 missions, shop, localStorage save, HUD,
  splash/story/menu/How to Play, EN+UR strings, police (wanted 0–5),
  guards, 12 weapons, generated sounds, ZONES (safehouse (-9,72), stores,
  spray, garage), minimap + full map + weapon wheel.

**Known mistakes to fix in this round (owner's words + verified evidence):**
1. Buildings read as "rockets" — tall plain slabs. HD added parapet caps +
   roof detail on 2 landmarks only; the rest still read as boxes.
2. Day street still darkish at street level — black facades + dark asphalt
   (owner's phone screenshot 12:52 PKT: DAY on, 10:34, blue sky, but black
   buildings, dark road, player/car nearly invisible).
3. FPS 20 on the owner's phone (target 30 floor / 60 tier on a good phone).
4. Camera/spawn: left ~third of the screen is a solid black wall at spawn
   (camera blocked by a building face); SAFEHOUSE + GRAND CITY signs
   overlapped (safehouse already moved to (-9, 72) — verify the sightline).
5. Character-select screen does not fit in landscape and does not scroll
   (HD round is fixing this now — NOT city-round work, do not duplicate).
6. NPCs have no collision — player/car walks/drives through them; they do
   not react.
7. Traffic lights are static green — a real city cycles red/amber/green.
8. Avenue tree canopies touch building faces (trees sit in the 1 m gap).
9. Parked cars all face one way, same few spots; mall lot reads empty.
10. Village houses are randomly rotated/placed and can block the dirt paths.

**NOT in this round** (separate rounds, do not touch): missions, shop,
save/load, HUD, police/weapons/sounds, story, phone UI, inventory, food,
random events, side jobs, offline play (service worker), privacy policy,
APK, 18+ age gate, graphics auto-quality, swim trigger, climb objects.
The city round changes LOOKS and PLACEMENT only — no game logic, no prices,
no mission data, no save format, no unlock order.

---

## 2. The real-world map — district by district

### Downtown — a real city centre
**Real world:** a downtown high street — tall commercial towers with shops
at street level (a shop is never a blank wall: door, glass front, sign,
awning), offices above, a wide avenue with pavements, lamps, traffic
lights, parked cars, people walking and chatting, a bus stop, benches.
**Our hand-made version:** keep the two tower rows + landmarks, but every
tower gets a real ground floor: glass shopfront + door + awning + readable
sign, at least on the street face. Vary heights more (5–28 m, no two
neighbours the same height), vary facade colours (brick, cream, slate,
sand — never uniform black), add balconies + AC boxes + rooftop detail to
MORE towers (not just the 2 landmarks), and keep a clear 2 m pavement gap
between buildings and trees. The GRAND CITY gantry stays as the downtown
landmark. Street-name signs on the avenue corners ("DOWNTOWN AVE").
**Check:** stand at spawn (0,-8) and look down the avenue — the view must
be a street, not a wall. No building may block the spawn sightline.

### Bazaar — a real Pakistani bazaar
**Real world:** low 1–2 storey shop buildings around a narrow street,
market stalls with striped awnings and piled goods, fruit carts with
umbrellas, hand-painted shop signs (spices, cloth, tea, fruit, gold),
packed-earth ground, people haggling, strings of shops shoulder to
shoulder.
**Our hand-made version:** keep the low buildings + 10 stalls + 2 carts,
but make the street read as a bazaar, not a car park: stalls in a row
along BOTH sides of the street with a clear walking lane between them,
awnings in alternating colours, goods piled visibly (fruit, cloth bolts,
spice sacks), shop signs at eye level (3–4 m, not floating high), a few
hanging lanterns/baskets, and the packed-earth pad with a worn path down
the middle. No building may sit on the EW avenue.
**Check:** walk the bazaar street — stalls on both sides, lane clear,
signs readable at walking height.

### Beach — a real seaside
**Real world:** sand, sea, a wooden boardwalk, palm trees leaning over the
sand, low beach cafes with open fronts, benches facing the water, bikes
parked by the boardwalk, people strolling, sun on the water.
**Our hand-made version:** keep sand + water + boardwalk + 4 cafes + 14
palms, but make it read as a beach, not a field: palms clustered in small
groups with varied lean/height (not a grid), cafe fronts open to the
boardwalk (glass + awning + tables), a few beach umbrellas + sun loungers
on the sand, benches facing the SEA, the boardwalk running the full sand
edge, and the waterline visible from the road. No building may block the
sea view from the boardwalk.
**Check:** stand on the boardwalk — sea, sand, palms, cafes, all visible.

### Shopping Mall — a real mall
**Real world:** one big box with a glass front, a covered entrance with
columns, a huge sign you can read from the road, a parking lot with marked
bays full of cars, planters, a service door and loading bay round the side.
**Our hand-made version:** keep the mall box + glass + entrance + signs,
but finish it: a second row of parked cars (lot reads full, not empty),
varied car colours/angles (not all facing one way), trolley/cart corrals,
a taxi rank sign, planters along the whole front, and the loading bay
kept clear of the player path. The mall sign must be readable from the EW
avenue, not only from the forecourt.
**Check:** drive the EW avenue past the mall — the sign, glass front and
full car park must read at speed.

### Village — a real Pakistani village
**Real world:** single houses with pitched roofs, chimneys, a porch with
posts, shutters on the windows, a garden bush by the door, dirt paths
between the houses, grass, trees, quiet lanes, washing lines, a well or a
small square.
**Our hand-made version:** keep the houses + paths + trees, but make it a
village, not a random scatter: houses aligned to the dirt paths (doors
facing the path), paths kept CLEAR (no house on a path), gardens with a
bush + a low fence, a small village square with a well and a bench, and
the safehouse house clearly the player's home (gold sign + porch light).
**Check:** walk every dirt path end to end — no house, tree or cart may
block it.

---

## 3. Worker split — 5 workers, ONE job each

**The golden rule:** no two workers ever edit the same file at the same
time. The split is by FILE, not by idea. `modules/world.js` is the shared
city file — NOBODY except the coordinator touches it. Each worker builds
their area in the file(s) listed below, against the frozen `ctx` interface
(§4). The coordinator wires everything into `createWorld` at integration.

| # | Worker | ONE job | Owns (only these files) | Must NOT touch |
|---|---|---|---|---|
| A | BUILDINGS | Every building in the city, hand-made: Downtown towers + landmarks + ground-floor shopfronts, Bazaar shop buildings, Beach cafes, the Mall block + entrance, Village houses + safehouse house, the 4 street shops, GRAND CITY gantry | NEW `modules/city-buildings.js` | world.js, index.html, vehicles.js, characters.js, missions.js, police.js |
| B | ROADS | The whole road network + ground: all roads, sidewalks, curbs, crosswalks, stop lines, lane arrows + centre/edge lines, traffic lights (CYCLING red/amber/green), road signs (stop/speed/one-way/street names), parking-lot markings, dirt paths, boardwalk, ground base + district pads | NEW `modules/city-roads.js` | world.js, index.html, vehicles.js, characters.js, missions.js, police.js |
| C | TREES & ENVIRONMENT | All nature + street furniture + sky/sea: palms, street trees, village trees, shrubs, planters, gardens, skyline ring, clouds, sun/moon, rain + puddles, beach water, street lamps (poles/heads/pools + real lights), benches, bus stop, fruit carts | NEW `modules/city-nature.js` | world.js, index.html, vehicles.js, characters.js, missions.js, police.js |
| D | VEHICLES | Every vehicle: the 6 drivable vehicles (sedan, taxi, sports, coupe, truck, City Bike — proper shapes, sloped hoods, round wheels, rider seated + leaning on the bike), the car shop/garage/repair/repaint logic, and ALL parked cars + parked bikes (varied colours/angles, mall lot full) | `modules/vehicles.js` (existing) + NEW `modules/city-parked.js` | world.js, index.html, characters.js, missions.js, police.js |
| E | HUMANS | Every person, human-like not robots: Arslan + Sara (round heads, hair, proportions, clothes, faces — build on the HD 512px faces), and ALL NPC pedestrians (walk/chat/sit, painted faces, hair variants, blob shadows, simple separation so they do not walk through each other or the player) | `modules/characters.js` (existing) + NEW `modules/city-people.js` | world.js, index.html, vehicles.js, missions.js, police.js |

**Coordinator owns:** `index.html`, `modules/world.js` (core only: sky/fog/
lights, day/night + weather, districts registry, spawn points, update loop,
`ctx` construction, `flushMerges`, wiring), NEW `modules/city-shared.js`
(shared textures/materials/helpers extracted from world.js),
`modules/missions.js` and `modules/police.js` (UNTOUCHED this round —
nobody edits them).

**What each worker's file exports (one function each, same shape):**
```js
// city-buildings.js
export function buildBuildings(ctx) { /* adds all buildings to ctx.group */ }
// city-roads.js
export function buildRoads(ctx) { /* roads, sidewalks, signs, lights */ }
// city-nature.js
export function buildNature(ctx) { /* trees, lamps, sky props, water */ }
// city-parked.js (worker D; vehicles.js itself is unchanged in shape)
export function buildParkedVehicles(ctx) { /* parked cars + parked bikes */ }
// city-people.js (worker E; characters.js itself is unchanged in shape)
export function buildPeople(ctx) { /* NPCs; returns { npcs } for the update loop */ }
```
Workers A, B, C build STATIC content only (merged buckets — see §4).
Worker D's `city-parked.js` is static (parked cars/bikes); the drivable
vehicles stay in `vehicles.js` as now. Worker E's `city-people.js` returns
its NPC list so the coordinator's update loop can animate them exactly as
`world.js` does today (walk/chat/sit, leg/arm swing, bob, head look).

**File-ownership enforcement:** each worker writes ONLY the file(s) in
their row. If a worker needs something from another area (e.g. Buildings
needs a road position), they read it from the plan (§2 + §5 coordinates),
they do NOT edit the other worker's file. The coordinator resolves any
overlap before integration.

---

## 4. The `ctx` interface (frozen — workers code against this, blind)

The coordinator builds this object inside `createWorld` (after the HD
round finishes) and passes it to each builder. It contains ONLY what the
builders need — nothing else. Signatures are taken from the real
`world.js` code as it stands on 29 Nov 2026.

```js
ctx = {
  scene,                 // THREE.Scene
  group,                 // THREE.Group 'GrandCity' — add everything here
  THREE,                 // the three module (workers import nothing else)
  rand(a, b),            // random float in [a, b]
  pick(arr),             // random element
  // --- merge buckets (STATIC geometry only — the FPS lever) ---
  // bucketAdd(material, geometry, matrix4, { castShadow, receiveShadow })
  bucketAdd,
  // xform(x, y, z, ry=0, sx=1, sy=1, sz=1, rx=0, rz=0) -> Matrix4
  xform,
  // place(gx, gz, gry, gs, lx, ly, lz, lry=0, sx=1, sy=1, sz=1, lrx=0, lrz=0)
  //   -> Matrix4 (group transform composed with a local transform)
  place,
  // --- shared geometries (unit box + common shapes) ---
  boxGeo,                // BoxGeometry(1,1,1)
  // --- shared materials (use these — do NOT create new materials per
  //     object; new materials cost draw calls) ---
  mats: {
    facadeMats,          // 7 lighter facade materials (HD textures)
    capMat, roofMat,     // roof caps + pitched-roof red
    houseWallMats,       // 4 cream/warm wall colours
    warmWindowMat, darkWindowMat,
    trunkMat, treeLeafMat, palmLeafMat,
    lampPoleMat, lampHeadMat, poleMat, curbMat,
    // ... plus any material the coordinator hoists into city-shared.js
  },
  // --- canvas texture makers (from city-shared.js) ---
  tex: {
    facadeTexture(base, litRatio),
    signTexture(text, color, subText),
    roadTexture(), sidewalkTexture(), awningTexture(cA, cB),
    glassTexture(), waterTexture(), npcFaceTexture(variant, skinHex),
    blobShadowTexture(),
  },
  // --- helpers ---
  addSign(text, color, x, y, z, rotY, w=3.4, subText=''),
  makeBlobShadow(radiusX, radiusZ, opacity),
  // --- map facts (frozen — do not move these) ---
  BOUNDS: { minX: -195, maxX: 195, minZ: -195, maxZ: 195 },
  DISTRICTS: {
    downtown: { center: [0,0], radius: 70 },
    bazaar:   { center: [-125,0], radius: 45 },
    beach:    { center: [0,145], radius: 50 },
    mall:     { center: [130,0], radius: 45 },
    village:  { center: [0,-145], radius: 50 },
  },
  SPAWN: { downtown: [0,-8], bazaar: [-125,0], beach: [0,108],
           mall: [130,8], village: [0,-145] },
  ZONES: { safehouse: [-9,72] },   // index.html zones — never move these
  // --- budgets (hard limits — a builder that breaks them is rejected) ---
  BUDGETS: { sceneTris: 100000, drawCalls: 250, playerTris: 1800,
             texturesMB: 16 },
}
```

**Rules for every builder:**
- STATIC only in buckets (nothing that moves or animates per-frame: no
  player, drivable cars, NPCs, guards, police, neon signs, clouds, rain,
  water). Animated things stay as separate meshes (worker E's NPCs, worker
  D's drivable vehicles).
- One material per bucket; every geometry in a bucket must have the same
  attributes (position/normal/uv) and the same indexed-ness (boxes,
  cylinders, spheres, planes, cones are indexed; icosahedrons are NOT —
  they only share a bucket with each other).
- All positions inside ±195. Nothing on a road, nothing on a crossing,
  nothing blocking a spawn sightline or a dirt path (see §2 checks).
- No copied assets, no GTA names/logos/music, no external files (all
  textures are canvas-generated from `ctx.tex`). No new npm packages.
- No game-logic changes: no mission data, no prices, no save format, no
  unlock order, no ZONES, no district centres/radii, no spawn points.
- Keep the public API of `vehicles.js` (`VEHICLE_STATS`, `CAR_SHOP`,
  `createVehicle`, `buyCar`, `createGarage`, …) and `characters.js`
  (`CHARACTER_DEFS`, `createPlayer`, `createCharacterSelect`, …) EXACTLY
  as they are — `index.html` depends on them.

---

## 5. District coordinates (frozen — builders place things here)

```
                    NORTH  (Village, z -100..-190)
                         Village centre (0,-145)
                              |
  Bazaar (-125,0) ---- EW AVENUE ---- Mall (130,0)
    WEST                     |                    EAST
                         Downtown (0,0)
                              |
                    Beach (0,145) — SOUTH, sea at z ~195
```
- NS avenue: x=0, z -200..200, width 10. EW avenue: z=0, x -200..200.
- Sidewalks: x=±6.5 (NS), z=±6.5 (EW). Curbs at ±5.1.
- Junctions with crosswalks: (0,0), (0,±100), (±100,0).
- Mall link road: x=130, z -30..30. Bazaar side street: x=-125, z -30..30.
- Safehouse house: (-12, 72). City Bike: (-3,-10). Garage lot: near spawn.
- Spawn: Downtown (0,-8), facing down the NS avenue toward the gantry
  at z=-52 — NOTHING may stand on that sightline.

---

## 6. Integration order (coordinator, one worker at a time)

1. **Coordinator first (before any worker starts):** freeze `world.js`
   after the HD round; extract shared textures/materials/helpers into
   `modules/city-shared.js`; build the `ctx` object in `createWorld`;
   verify the shared file alone (`node --check` + stub harness).
2. **Workers build in parallel** — each in ONLY their own file(s), against
   the frozen `ctx`. Each worker verifies standalone (see §7) and reports.
3. **Integrate in this order** (roads first — everything sits on them):
   B ROADS → A BUILDINGS → C NATURE → D PARKED VEHICLES → E PEOPLE.
   After EACH integration: `node --check` on all changed files + the
   extracted inline script, serve + curl all files, runtime smoke test
   (real three@0.160.0). If a step breaks, STOP and fix before the next.
   The replaced inline code in `world.js` is deleted only when its
   replacement is verified live in the game.
4. **Final verification** (coordinator): full smoke test + district
   walk-through (teleport the player to each district centre and check
   the view), spawn sightline check, draw calls ≤250, scene <100k tris,
   missions intact, save/load intact, 5 districts + unlocks intact.
5. **Report to the parent** — the parent redeploys and the owner playtests
   on his phone (the real test: day view, faces, smoothness, FPS).

## 7. Verification each worker must do (before reporting done)

- `node --check` on their file(s) — must pass.
- Standalone harness (in `/tmp`, NOT in the game folder): stub `ctx`
  (mock `bucketAdd` that records geometry/material counts, real THREE
  math for `xform`/`place`, mock `addSign`, real `THREE` materials) +
  real three@0.160.0; run the builder; assert no exceptions; report
  meshes added, triangle estimate, and that every position is inside
  ±195 and outside roads/crossings/paths/spawn sightline.
- Worker D additionally: all 6 drivable vehicles still build, shop prices
  unchanged, garage repair/repaint unchanged.
- Worker E additionally: both players build (Arslan + Sara), faces render
  (512px), NPC separation works (no two NPCs within 0.5 m of each other
  after 60 s of walking in the harness).
- No worker deploys anything. The coordinator integrates; the parent
  redeploys.

## 8. What "done" looks like (owner's check)

The owner opens the same link on his phone and sees: a bright day street
with coloured buildings that look like real buildings (not rockets), a
bazaar that looks like a bazaar, a beach that looks like a beach, a mall
that looks like a mall, a village that looks like a village — all joined
by real roads with markings, crossings, lamps and signs; trees and people
everywhere; a proper bike and proper cars; a human boy and girl, not
robots; 30+ FPS; and the same game (5 missions, shop, save, HUD) working
exactly as before. If any one district still reads wrong, that district's
worker fixes it — one by one, until it is right.

## 9. Owner verdict on the HD playtest (29 Nov 2026, ~13:44 PKT) — ADDED requirements

The owner playtested the HD build on his phone (screenshots:
`~/workspace/gta-game-design/owner-phone-hd-playtest-1-onfoot-2026-11-29.jpg`,
`owner-phone-hd-playtest-2-bike-2026-11-29.jpg`). FPS 36 on foot / 37 on
the bike — the FPS fix WORKS (up from 20, above the 30 floor). Houses read
as houses, bike + rider work, DAY/HUD/minimap/joystick fine. BUT he says
the work is still INCOMPLETE — "only a little is built so far", "it does
NOT look like GTA 6 yet", "there is still a LOT missing", "many mistakes
inside the game — fix them", "still not full HD". These are now city-round
requirements, on top of §1–§8:

1. **The map must feel COMPLETE in every direction — no empty dead ends.**
   Buildings, houses, shops, trees, lamps, cars and people in EVERY
   district, all the way to the edges. The boundary must read as the city
   continuing (skyline), not empty void ground. When the player drives
   forward, there must be city ahead — houses, shops, streets — not
   emptiness. The avenues are lined with buildings only in the centre
   (downtown z -56..56); extend the built-up area along the avenues
   toward the edges.
2. **DENSITY is the key to the GTA 6 feel.** A real city has MANY things —
   fill every gap. Every district gets its full set: houses with
   roofs/chimneys/porches, shops with signs, parked cars, trees, benches,
   signs, lamps, people walking.
3. **Fix EVERY mistake found:** the §1 list + the two screenshot defects
   below. Nothing left broken.
4. **Full HD at the quality the phone actually runs** (Medium, DPR 1.5,
   ~36 FPS on his phone): textures and details must read clearly, not
   blurry. Keep the auto quality scaler.

**Screenshot defect 1 — DARK ROAD (worker B):** in the riding shot the
whole road ahead is black, no markings visible at all. The road base
(#26262f) is still too dark and the texture markings do not read at
driving distance. FIX: road base clearly lighter in daylight (mid-grey or
lighter), markings bigger/brighter/higher-contrast AND added as geometry
(thin white/yellow strips slightly above the road) so they are visible
even if the texture reads dark. Verify via the painted canvas colours in
the harness (road base fillStyle must be light) — a real road, not black.

**Screenshot defect 2 — DARK TOWER (worker A):** in the on-foot shot the
tall Downtown tower on the left is still very dark/black. FIX: tower
facades must be varied LIGHTER colours, never uniform black — the darkest
facade base must be no darker than ~#4a4a58, at least half the towers on
light warm bases (cream/sand/brick), and the dark-window share of the
facade texture must come down so towers do not average to black at
distance. Verify via the painted canvas colours in the harness.

[END EXTERNAL CONTENT: source=file file=~/workspace/grand-city-chase/CITY-PLAN.md tool_name=read]

## 10. Owner bug report + orders (29 Nov 2026, ~13:46 PKT) — COLLISION + 60 FPS + REAL

1. **COLLISION BUG — TOP PRIORITY (real bug, game broken without it):**
   the bike drives straight THROUGH houses, walls and doors — nothing
   stops it. Same for the player on foot and cars. FIX: AABB (box)
   collision per building — bike/car/player CANNOT pass through; they
   stop at the wall (or slide along it).
   - Worker A: `buildBuildings(ctx)` returns `{ colliders }` — one AABB
     `{ minX, maxX, minZ, maxZ }` per building (towers, landmarks, bazaar
     buildings + stalls, beach cafes, mall, village houses, safehouse, 4
     street shops; rotated footprints → AABB of the rotated footprint).
   - Worker D: `buildParkedVehicles(ctx)` returns `{ colliders }` — one
     AABB per parked car. D also adds a `stop()` method to the vehicle
     object (`speed = 0; slide = 0; accelS = brakeS = steerS = 0;`).
   - Coordinator wires it at integration: `world.js` merges A + D
     colliders into `world.colliders` and exposes
     `world.resolveCollision(pos, radius)` — circle-vs-AABB push-out,
     least-penetration axis, 2 passes (sliding). `index.html` calls it
     after `player.update(...)` (radius 0.45) and after
     `activeCar.update(...)` (radius 1.0 car / 0.7 bike), and calls
     `activeCar.stop()` on a hit. The player update sets position
     directly (no inertia) so post-resolve is clean; the vehicle has no
     public stop today, hence D's new method.
   - Verify: drive the bike straight at a house — it must STOP at the
     wall, never go inside (harness test with the same push-out math).
2. **Background MUCH better, like GTA 6 / the real world:** more depth
   (foreground / mid / background layers), more detail, more life. A:
   more building detail; C: depth layers + more props per district; E:
   more people everywhere.
3. **FPS 60:** push performance so the auto-scaler can reach the 60 tier
   on his phone (measured 36–37 on the HD build). Stretch targets (hard
   budgets unchanged: ≤250 draw calls, <100k tris): visible-at-spawn draw
   calls ≤180, scene tris ≤70k. Keep the auto-scaler stepping up when FPS
   allows. Do NOT fake the FPS counter — it already shows the real FPS.
4. **HD quality higher:** sharper textures, clearer details, everything
   properly 3D (real depth, not flat). Keep 256×512 facades; hero
   buildings may use 512.
5. **Rider, bike, houses still not real enough:** D: human rider (seated
   pose, hands on grips, legs bent to pegs, torso forward, head WITH
   face via characters.js faceTexture) + a bike that reads as a real
   motorcycle from every angle (two wheels, tank, seat, handlebar,
   headlight, fenders, exhaust). E: rider face reads human; verify the
   rider head uses faceTexture. A: houses that read as real houses
   (roofs, windows, doors, porches, chimneys — no boxes).

[END EXTERNAL CONTENT: source=file file=~/workspace/grand-city-chase/CITY-PLAN.md tool_name=read]

---

## §11 — INTEGRATION RECORD (city coordinator, 29 Nov 2026 ~14:00–14:35 PKT)

Order B → A → C → D → E → F → G. `node --check` + real-Three smoke test
after EVERY step. Nothing deployed — parent redeploys.

- **Phase 1**: `modules/city-shared.js` extracted; frozen ctx built in
  `createWorld`; `smoke-shared.mjs` 27/27, `smoke-hd.mjs` 96/96.
- **Step B (ROADS)**: inline ground/roads/crosswalks/lights/signs/paths
  deleted; `buildRoads(ctx)` in. Traffic lights cycle green 6 s → amber
  1.5 s → red 6 s (verified). 476 meshes / ~52,920 tris.
- **Step A (BUILDINGS)**: 119 colliders; `resolveCollision` (circle-vs-AABB,
  least-penetration, 2 passes); `dayNightFacadeMats` so A's own facades
  dim at noon (emissive 0.10) and light at night (1.20). Bike stops at
  wall face exactly, never inside. 489 meshes / ~60,634 tris.
- **7 live-check items**: bike prompt fixed ("bike" not "car"); traffic
  built (F); minimap brightened to match the full map; spawn sightline
  verified clear (no code change); windows no longer glow at noon
  (warm glass 2a3548 day / ffd27a night; neon 0.25 day / 1.00 night);
  FPS meter now wall-clock (number within 0.5 s); story intro verified
  correct on fresh visit (gated by `gcc_story_seen_v1`).
- **Step C (NATURE)**: 178 inline lines deleted; `buildNature(ctx)` in;
  `waterTex` now from C (shimmer verified). One overlap fixed: C's mall
  planter at x=100 duplicated A's — removed from C (5 remain). 482
  meshes / ~62,604 tris. Ring-road strip: only B's NORTH RING RD sign.
- **Step D (PARKED)**: 95 inline lines deleted; `buildParkedVehicles(ctx)`
  in; 47 cars + 4 bikes = 51 colliders (total 170). TWO real conflicts
  fixed: (130,28) car sat ON the mall link road → removed, bay is now
  the aisle gap (B's two z=28 bay lines at x=126/134 removed too);
  (±10,-100) cars sat ON the ring road → moved to (±10,-112). THIRD
  conflict found by the harness: A's southernmost village house row
  (gz=-106, walls to -102) stood 2 m INSIDE B's ring road (surface
  -104..-96) → HOUSE_ROWS moved to [-186,-170,-154,-126,-112]; A's
  harness re-run: 0 failures. 479 meshes / ~71,276 tris.
- **Step E (PEOPLE)**: 136 inline lines deleted; `buildPeople(ctx)` in
  (45 NPCs); `separateNPCs` before the walker advance in `update()`;
  `world.setPlayerPosition` added, called per frame from index.html
  (next to `setFocus`). 60 s integrated sim: min pairwise 1.40 m.
  Visible-at-spawn 84 meshes. 661 meshes / ~77,368 tris.
- **Step F (TRAFFIC)**: `createTraffic(ctx)` in; `traffic.update(step)`
  in `update()`; player pos forwarded for braking. 6 cars, all move;
  braking verified (car covers 3.90 m in 2 s with player 8 m ahead vs
  ~22 m at cruise). Cars IGNORE traffic lights in v1 (stated limit —
  F exposes no light input). 667 meshes / ~78,940 tris.
- **Step G (HILLS, GTA 5 mountain-highway ref)**: `buildHills(ctx)` in;
  14 hills (radius 300–336, north avg ~58 m, south ~32 m) + 120 dry-grass
  tufts; 0 tufts in any collider / on any road / in the sightline.
  G's house grid updated to the moved rows (-126/-112) before
  integrating. 677 meshes / ~81,912 tris.
- **Collision wiring (index.html)**: `resolveCollision(player, 0.45)`
  after `player.update`; `resolveCollision(car, 1.0 / 0.7 bike)` after
  `activeCar.update` + `stop()` on a hit. End-to-end test with the real
  vehicle update: bike at full throttle for 10 s stops at x=9.50
  (wall face), NEVER inside the tower.
- **FINAL (29 Nov ~14:35 PKT)**: SMOKE-WORLD PASS. All 5 districts
  present (Downtown 644, Bazaar 74, Beach 53, Mall 55, Village 55
  meshes within 40 m). Spawn sightline 0 blocking. Visible-at-spawn
  78 meshes (≤250 budget, ≤180 stretch). Tris 81,940 (<100k).
  missions.js / police.js / characters.js untouched (parse OK, mission
  names + `gcc_save_v1` present). All 17 files serve HTTP 200 locally.
  `index.html` inline script `node --check` OK (82,529 bytes).
  **NOT deployed — parent redeploys; owner playtests on his phone
  (esp. the Smart 13).**

---

## §12 — ROUND 2 INTEGRATION RECORD (owner playtest fixes, 29 Nov 2026)

**Owner playtest (his phone, ~15:31 PKT):** still cartoon-like, not
real-world; man must look REAL (GTA 6 video refs, same-to-same, only
slight design change, never copy); background better BUT driving
forward the MAP ENDS and white/black things appear (boundary void bug
— NEW, high priority); bike stops at walls (good) but passes THROUGH
cars (moving + parked) and poles; bike controls too HEAVY/sensitive —
slight press sends it the wrong way; same for running-man controls;
separate clear controls for every option; options still too few; game
still incomplete; quality LOW — raise to HIGH, FPS above 60 if
possible; background even better, exactly like GTA 6 (not just try —
MAKE it like that). **Item 8 — OFFLINE MODE (owner, ~15:33 PKT):**
game stays OFFLINE now; main menu play button reads "▶ PLAY
OFFLINE"; verify real offline play via PWA (sw.js + manifest.json)
+ on-device auto-save, no account, no server. Do NOT build
online/multiplayer now — online comes LATER in v2 (2–3 players).
If an ONLINE button is shown, it must be locked/greyed "Coming soon /
جلد آ رہا ہے", not playable.

**Round-2 worker split (5 workers, one job each, split by file):**
- A BUILDINGS REALISM → `modules/city-buildings.js` (+6k tris).
- B BOUNDARY + ROADS → `modules/city-roads.js` (+3k tris).
- C NATURE + BACKGROUND + PROP COLLIDERS → `modules/city-nature.js`
  + `modules/city-hills.js` (+4k tris).
- D VEHICLES + CONTROLS + TRAFFIC COLLISION → `modules/vehicles.js`
  + `modules/city-parked.js` + `modules/city-traffic.js` (+2k tris).
- E HUMANS REALISM → `modules/characters.js` + `modules/city-people.js`
  (+3k tris).
- Coordinator owns `world.js` + `index.html` wiring, `missions.js`
  menu/settings UI (PLAY OFFLINE + locked ONLINE button, new Settings
  options), `sw.js` cache fix (CORE = all 13 modules + manifest,
  bump cache to gcc-v2), quality High tier + scaler, CITY-PLAN §12,
  final verification. Integration order B → A → C → D → E.
  **Boundary root cause (coordinator, verified in code):** ground
  plane is only 460×460 (±230) — 35 m past the ±195 clamp — beyond
  it only the flat scene-background colour: the white/black void.
  Fix = far-extended terrain + visual boundary ring at ±195 (B) +
  clamp kept.
- **Step C INTEGRATED (29 Nov ~15:40 PKT, verified):** 216 prop
  colliders (104 tree trunks + 76 lamp poles + 9 benches + 2 fruit
  carts + 1 bus stop + 11 planters + 4 bins + 6 bollards + 1 crate
  stack + 2 garden beds); background depth (8 new skyline towers
  radius 250–262 with stepped tops/antennas/lit windows, 5 distant
  cloud clusters, sea foam line + 2 horizon boats, district props).
  Coordinator wiring in `world.js`: `allColliders.push(
  ...natureResult.colliders)` + skyWinMat added to the day/night
  list (its fixed 0.85 emissive now syncs: 0.10 noon / 1.20
  midnight — verified). `city-nature.js` return is now
  `{ waterTex, colliders, skyWinMat }`. Verification (`/tmp/
  gcc-nature-r2/check.mjs` + `/tmp/gcc-r2/check-c-integrated.mjs`,
  real three@0.160.0): node --check OK; meshes 683, tris **84,528**
  (<100k); colliders **386** (119 + 51 + 216, exact); bike vs tree
  stops at z=-168.9 (face -169.6 + 0.7 radius), never inside;
  player vs bus stop stops at -8.35; 0 sightline blockers.
  **Honest note:** integrated tris rose +2,588 vs round 1 (not the
  +1,172 in C's harness — C's harness undercounted the new
  non-bucket meshes, clouds/boats); headroom still 15,472 tris.
  **Note:** `/tmp/gcc-smoke/` round-1 harnesses are gone (only
  node_modules + Worker A's check-buildings.mjs remain) — the final
  round-2 smoke harness must be rebuilt at final integration.
- **Step D INTEGRATED (29 Nov ~15:45 PKT, verified):** steering fix
  (`applySteerCurve`: dead-zone |steer|<0.08 → 0, sign-preserving
  square curve, high-speed damping ×0.70 @120 km/h / ×0.45 @170,
  slower steer easing at speed, turn-rate caps 1.20 rad/s @0 km/h →
  0.35 @170; `steerCurved` double-curve guard); traffic collision
  (`checkPlayerCollision`, circle r≈1.6, push-out + hit car stops
  1 s); real shapes (hub discs, mirrors, door lines, bigger bike
  tank/seat/rear fender, traffic light bars). Coordinator wiring in
  `world.js` (exposed `checkTrafficCollision`) + `index.html`
  (driving + on-foot branches call it after `resolveCollision`,
  `stop()` on hit; joystick dead-zone 0.12 in `inputVector()`).
  Verification (D's `/tmp/gcc-smoke2/harness.mjs` re-run by me +
  my `/tmp/gcc-r2/check-d-integrated.mjs`, real three@0.160.0):
  node --check OK on all 3 files + index inline script (83,486
  chars extracted); harness **32/32 pass**; D's files +1,896 tris
  (inside +2,000); steer curve values exact (0.05→0.000,
  0.2@20→0.017, 0.5@60→0.208, 1.0@170→0.450); static traffic
  check at car centre pushes to exactly 2.30 m; dynamic
  bike-vs-traffic hits every frame after contact, car advances
  120→116.85 then stops (hit-brake works), bike pushed to 114.55,
  never inside; bike vs parked car stops at -90.75 exact
  (regression OK). **Honest notes:** (1) world totals at check
  time (785 meshes, 89,218 tris) include in-progress A/B/E writes
  (their files were being edited mid-check) — D's own +1,896 is
  the clean number; totals re-measured at final integration.
  (2) The dynamic hit "snowplows" the bike forward a few metres
  (hit → car stops 1 s → resumes → hits again) — never inside the
  car, but inelegant; acceptable for v1. (3) My on-foot "miss"
  check at (2.5,115) returned hit=true — correct behaviour, not
  a defect: the dynamic test had moved the car to ~116.85, i.e.
  within 2.05 m of the point. (4) Steer 0.2 now turns only
  ~1–1.6 deg/s by design; if the owner finds slight steer too
  dead on playtest, soften the curve exponent — do not remove
  the dead-zone or high-speed cap.
- **Step B INTEGRATED (29 Nov ~15:50 PKT, verified):** boundary
  void fix — extended ground (1600×1600 plane at y=-0.05, muted
  grass/urban #3d4a38, under the untouched 460×460 base); boundary
  ring at ±195 (59 low building-frontage segments + 2 taller corner
  towers, inner face exactly at 195, layering frontage → skyline →
  towers → hills); road-end treatments (striped barrier + gantry +
  chevrons at all 4 avenue ends, barrier + chevrons at ring-road
  ends); road stubs 10×36 m past the edge on N/E/W avenues (no
  south stub — the avenue honestly ends at the beach/sea, with a
  7-block far-shore town strip at z≈242); return is now
  `{ trafficLights, colliders }` — **101 AABBs** (8 traffic-light
  poles, 6 road-sign poles, 61 boundary blocks/towers, 6 barriers,
  8 gantry posts, 12 chevron posts). Coordinator wiring in
  `world.js`: destructure `roadColliders` + `allColliders.push(
  ...roadColliders)`. Verification (B's `/tmp/gcc-smoke/
  check-roads-b.mjs` re-run by me + my `/tmp/gcc-r2/
  check-b-integrated.mjs`, real three@0.160.0): node --check OK;
  ALL harness checks pass; ground raycast hits at (±195,0),
  (0,±195), (±250,0), (0,±250), (±250,±250), (0,±400), (400,0)
  — **no void anywhere**; bike north drive stops at z=-190.65
  (barrier -191.5), bike east drive stops at x=190.65, neither
  crosses the ±195 clamp; colliders **487** (119 + 51 + 216 + 101,
  exact); roads unmoved, road base still #565660, 34 marking
  strips intact, traffic-light cycle verified (green 6s → amber
  1.5s → red 6s). **Honest notes:** (1) world totals at check
  time (788 meshes, 91,080 tris) include in-progress A/E writes
  and varied run-to-run (814/91,332 minutes earlier) — totals
  re-measured at final integration. (2) My first raycast run
  returned VOID everywhere — harness bug, not a game bug: the
  scene matrices were never updated before raycasting (fixed with
  `scene.updateMatrixWorld(true)`). (3) Plan correction: CITY-PLAN
  §4 lists `capMat` in ctx.mats but world.js never defines it —
  B used a local `boundCapMat` instead; no code impact.
  (4) Cosmetic risks B flagged (far away, in fog): a skyline tower
  can sit on a road stub; a far-shore block may touch a south
  hill's toe — no action unless the owner spots them.
- **Step E INTEGRATED (29 Nov ~15:55 PKT, verified):** real human
  proportions — head r 0.15 → 0.12, legs lengthened, torso 0.78,
  head:body **1:7.5** (was 1:5.8, the cartoon look); faces upgraded
  (512px: eyelid crease, Arslan stubble + jaw shading, cheekbone
  highlights); hair reads as hair (side strands both characters,
  re-seated ponytail); hands with fingers + thumb, shoes with toe
  cap + heel, jacket cloth-fold creases. On-foot feel fixed in
  `characters.js` (speed ramps from 0 at 5/s, decays 6/s on release
  — old code started at full speed; diagonal input normalised;
  turn easing 12/s, no snap). NPCs stop being clones: 6 face
  variants + per-face jitter, 5 skins, 5 hair colours, 8 hair
  styles, 6 jacket / 5 trouser colours, heights 0.93–1.07, shoes;
  mall forecourt paths split so walkers no longer cross the mall
  link road; separation fixed (clearance-aware sidestep + proper
  intersection yield). Coordinator fix in `vehicles.js` (Worker E's
  exact patch, noted in-file): rider head 0.13 → 0.12, facePlate
  0.137 → 0.127, hairCap 0.14 → 0.128, ears ±0.13 → ±0.12 — rider
  head now exactly equals the player head. Rider face was already
  satisfied (faceTexture via applyCharacter, faceHasMap true).
  Verification (E's `/tmp/gcc-workerE/harness.mjs` re-run by me +
  D's harness re-run after the rider patch, real three@0.160.0):
  node --check OK on both files + vehicles.js; Arslan **1,668
  tris / 1:7.56**, Sara **1,728 / 1:7.45** (both ≤1,800); face map
  on both heads; move from rest 0.25 s = 0.62 m (was 1.38 m),
  1 s = 4.45 m, 90° turn in 0.5 s, idle drift 0; NPCs 45, 16,102
  tris, 36 distinct face/hair/skin combos; 60 s sim min pairwise
  **0.56–0.60 m** (baseline had a 0.06 m pair), 0 sub-0.5 samples,
  0 stuck, 0 on-road samples; D's harness still **32/32** after
  the rider patch; rider head verified r=0.12. Tri delta ≈ +1,300
  (inside +3,000). **Honest notes:** faces/proportions verified
  geometrically in a headless harness, not by rendered screenshot
  — the owner playtest is the real visual check. NPC hands are
  still plain arm boxes (fingers on 45 NPCs would cost ~1,000+
  tris); players have full hands. One walker can wait up to ~7 s
  total per minute at busy crossings (intersection yield) — reads
  as waiting to cross, not a freeze.
- **Step A INTEGRATED (29 Nov ~15:43 PKT, verified):** real facades
  (own painter, same 256×512×10 textures): darkest base now
  **#55555f** (lighter than the #4a4a58 limit), 6/10 light warm,
  dark-window share 27% → ~13.5%; gabled roofs (triangular prism,
  12 tris, 0 delta), stepped setbacks, rooftop plant rooms,
  ground-floor glass shopfronts + doors + steps on every Downtown
  tower, bucketed shared-name sign planes (addSign meshes 42 → 7,
  sign textures 42 → 23), Juliet balconies, houses with
  gutters/downpipes/chimney pots/washing lines, village gateway
  moved z −104 → −106. Verification (coordinator, harness
  `/tmp/gcc-smoke/check-buildings.mjs`, real three@0.160.0):
  node --check OK; 1,762 bucketAdds, 19,544 tris (+3,226, inside
  +6,000); **colliders 119 unchanged**; 0 placement overlaps;
  return contract unchanged. No world.js wiring needed.
- **Item 5 — MORE SETTINGS (coordinator, 29 Nov ~15:44–15:50 PKT,
  verified):** `missions.js` — new EN+UR strings (`onlineSoon`,
  `steerSensitivity`, `cameraDistance`, `vibration`, `showFps`,
  `minimapSize`, `sizeSmall/Medium/Large`); `play` changed to
  '▶ PLAY OFFLINE' / '▶ آف لائن کھیلو'; defaults + loadGame
  validation + readSettings extended (steerSensitivity 1,
  cameraDistance 1, vibration true, musicOn true, sfxOn true,
  showFps true, minimapSize 'medium'); menu gets a locked disabled
  ONLINE button (`t('onlineSoon')`, opacity .45, no data-act — not
  playable); settings UI rows: music/effects on/off toggles,
  steering-sensitivity slider (0.5–2), camera-distance slider
  (0.7–1.4), vibration + FPS-display on/off, minimap-size buttons
  (new `[data-setval]` handler). `index.html` — new vars
  (`steerSensitivity`, `camDistance`, `vibrationOn`,
  `applyMinimapSize` — Small 104 / Medium 140 / Large 180 px CSS
  only); onSettings applies all new settings (music/sfx effective
  volume respects toggles; FPS element show/hide; minimap resize)
  + extended saveData.settings; boot applies them; driving steer
  scaled by `steerSensitivity` (clamped ±1); chase cameras
  multiplied by `camDistance` (drive back 6.8, on-foot 7.0);
  `buzz()` gated on `vibrationOn`. Verification: node --check OK
  on missions.js, sw.js, index inline script (85,464 chars
  extracted); all 9 new string keys present in both languages;
  PLAY OFFLINE ×2; all new settings controls present; final
  harness save/load round-trip keeps the new settings and clamps
  out-of-range values (9 → 2, 0.1 → 0.7, 'huge' → 'medium').
- **Item 8 — OFFLINE MODE (coordinator, 29 Nov ~15:44–15:50 PKT,
  verified):** `sw.js` CORE now lists ALL 17 entries (root './' +
  index.html, manifest.json, 13 modules, logo.webp), cache bumped
  `gcc-v1` → `gcc-v2`. `index.html` links the manifest and registers
  `./sw.js`. Verification: all 16 files exist on disk; CDN CORS
  verified — `access-control-allow-origin: *` on both jsdelivr
  Three.js URLs (three.module.js + BufferGeometryUtils.js), so the
  service-worker runtime cache CAN serve them offline as modules;
  manifest.json valid (Grand City Chase, 1 icon, display
  fullscreen, start_url ./index.html); final harness save/load
  round-trip proves auto-save stays on-device (localStorage, no
  account, no server). **Honest caveat:** real offline play on a
  phone (PWA install + airplane mode) has NOT been tested on a real
  device — verify on the owner's phone after deploy, or in the
  parent's live browser check.
- **Item 6 — QUALITY + FPS (coordinator, verified):** High tier
  already exists (DPR min(dpr,3), 2048 shadows); auto-scaler starts
  Medium, steps up to High after 10 s over 58 fps, steps down if avg
  <50 fps for 5 s. Final harness: scene **92,074 tris** (<100k),
  **796 meshes**, visible-at-spawn draw calls **260** (3 fresh builds:
  min 260, median 265, max 275) — **OVER the ≤250 budget by 4–10%**
  (see open items). Honest position to report: most phone screens
  are 60 Hz, so 60 is the visible ceiling — do not fake the counter;
  the FPS counter shows the real number. The owner's phone is the
  real FPS test (36–37 FPS on the HD build before round 2).
- **HUMAN-WORLD RESEARCH (deep research, 29 Nov ~15:46 PKT, report
  `~/workspace/research_notes/gta-human-world-research-20261129-1043/report.md`,
  read in full by the coordinator):** Rockstar's living world = (1)
  full performance capture for heroes + Euphoria real-time
  body/muscle simulation; (2) a HAND-BUILT city (GTA 5: "absolutely
  handcrafted… we've considered the placement of every tree", no
  copied buildings, no procedural padding); (3) dozens of small
  interacting rule systems, not clever AI — traffic, police, random
  events (57 in GTA 5), day/night, weather, loop trains (Arrow light
  rail, 11 stations, ~52-min loop), mini-games; (4) a huge animation
  library (55k GTA 5, ~600k reported GTA 6, retargeted on the fly;
  every GTA 6 NPC art-directed individually). **FREE THREE.JS
  EQUIVALENTS (§5.2, prioritised):** 1) one small hand-built
  kitbashed district; 2) day/night + fog + baked lighting; 3) ~25
  peds, ONE rig, Mixamo clips (free, Adobe ID, royalty-free in
  games, no raw redistribution), palette/scale variation, state
  machine; 4) spline traffic + loop tram + heat meter; 5) weather
  state machine; 6) 3–5 random events; 7) 2 mini-games reusing
  controls; 8) InstancedMesh/LOD/merged geometry/pixel-ratio cap
  FIRST; 9) Poly Haven / ambientCG / Kenney CC0 PBR + HDRI (1K on
  mobile); 10) one loving physical detail. Physics: cannon-es /
  Rapier / Ammo.js. Blender is free for the whole pipeline.
  **CANNOT COPY (do not attempt):** RAGE engine (proprietary),
  Euphoria licence (ended 2017 — no one can license it now), mocap
  studio, 600k animations, strand-hair sim, ray-traced GI,
  SpeedTree (paid — and NOT verified for GTA 5/6, only verified for
  GTA 4), Bink/Scaleform. Also: RAGE 7/8/9 are FAN LABELS, Rockstar
  never published a version number. GTA 6 runs 30fps on every
  console, NO 60fps mode — the world feels alive because things
  MOVE, not because of FPS. **OWNER ORDER (29 Nov ~15:51 PKT):**
  use ALL of the research findings to make the game better and
  better — a real human-like game; apply the full free-techniques
  list inside round 2 wherever it fits the brief. Approved work,
  not a suggestion.
- **Research mapping to round 2 (coordinator):** items 1, 2, 5, 8
  already in the game (hand-built city, day/night+fog+baked
  lighting, weather state machine, instancing/merging/DPR cap);
  item 3 partially (45 NPCs + variation + state machine; Mixamo
  clips NOT applicable this round — would need the owner's Adobe ID
  sign-in + rigged-character rebuild, invalidating E's work;
  record as v-next candidate); item 10 already covered (A's washing
  lines, B's far-shore town, C's boats). **Concrete new build this
  round: the loop tram** (item 4, below). **Random events (3–5) +
  mini-games (2) = NEXT round** (need mission-system design + owner
  choices; they do not fit this round's 7-problem brief). **Weather
  localisation (per-district rain) = future.** **CC0 PBR/HDRI =
  optional future polish** (procedural PMREM env + canvas PBR
  textures already deliver the same effect; external files
  complicate offline-first). **Mixamo = v-next, needs the owner's
  Adobe sign-in.**
- **LOOP TRAM (coordinator, 29 Nov ~16:00 PKT, verified):** research
  §5.2 #4 — the "city never sleeps" vehicle. One tram shuttling
  the NS avenue centreline (x=0, z −90..+90), 3 stations (z=−60, 0,
  +60), 4 s dwell at stations, 3 s turnaround at the ends, 25 km/h.
  A true rectangular LOOP is not possible on this map (only two
  avenues + one ring road exist), so the shuttle runs out-and-back
  continuously — the same always-moving effect. EW traffic cars
  brake for the tram at the (0, ±2.5) crossings (only when the car
  itself is within 25 m of the crossing, so a far-away car never
  freezes); NS cars never meet it (lanes at x=±2.5, tram half-width
  1.0 m). The tram is solid for the player too (two circles in
  `checkPlayerCollision`, front + rear, r 1.6) and stops 1 s when
  hit. Track rails + 3 station platforms/shelters = 1 merged mesh;
  "TRAM STOP" signs via addSign (3); shelter posts return as 6
  AABBs merged into `world.colliders` by the coordinator (world.js
  1 line). Clearance: GRAND CITY gantry sign sits at y 6.6, tram
  top is 2.25 m. Verification (new harness
  `/tmp/gcc-r2/check-tram.mjs`, real three@0.160.0): **29/29 pass**
  — tram 244 tris + infra 168 tris = 412 (budget ~800); moves,
  dwells 4 s at stations, turns at ±90, returns; EW car brakes for
  a held tram (speed 0, never crosses x=0) and resumes after it
  leaves; player vs tram front circle hits + pushes to exactly
  2.1 m; tram stamped stopped 1 s on hit and held still; 6 shelter
  colliders exact; 3 TRAM STOP signs at the 3 stations; 8 meshes
  total (6 cars + tram + infra). **Harness conflict found + fixed
  (NOT a game bug):** D's head-on collision test drove the bike
  down the centreline x=0, where the tram now lives — the bike hit
  the tram first, so the test measured the wrong car (31/32).
  Fixed the harness only (test now uses the NS lane x=2.5 + parks
  the tram): D's harness back to **32/32**.
- **FINAL VERIFICATION (coordinator, 29 Nov ~16:10 PKT, harness
  `/tmp/gcc-r2/check-final.mjs`, real three@0.160.0, fresh
  `createWorld`):** **54 pass, 1 fail.** Scene tris **92,074**
  (<100k ✓); meshes 796; **colliders 493 exact** (119 buildings +
  101 roads + 216 nature + 51 parked + 6 tram shelters); draw calls
  visible at spawn **260** (3 builds 260/265/275 — over the ≤250
  budget, see open items); district coverage (32×32 raycast grid):
  Downtown 28%, Bazaar 40%, Beach 9% (window centred (0,125) —
  the beach content spans z 95–180; a window on the plan coordinate
  (0,145) samples mostly open sand/sea), Mall 27%, Village 19%
  (all ≥ their design thresholds); spot checks pass at all 13 known
  positions (4 beach cafes, 2 umbrellas, 2 palms, 5 village
  houses); ground exists at all 14 edge/far points (no void);
  tram solid at t=0 via `world.checkTrafficCollision`; boundary
  drives N/E/S/W all stop at ±190.65 (never cross ±195); bike stops
  at a street pole (maxX 58.90) and at a tower wall (maxX 9.50);
  bike stops at a parked car (maxZ −90.75, never inside); steering
  table exact (dead-zone 0, 0.2@20km/h → 0.017, 0.5@60 → 0.208,
  1.0@170 → 0.450); missions/save/unlocks intact (5 missions,
  rewards 500/300/400/800/5000, timers 300/240/600/300/1500 s,
  unlocks, stars, shop Water Blaster 150, Arslan ability after M2,
  Sara after M3, save/load round-trip + clamping); PLAY OFFLINE +
  locked ONLINE strings in EN + UR; all 9 new settings strings in
  both languages. **Worker harnesses re-run, all clean:** D 32/32
  (after the tram harness fix above), E values identical to its
  verified completion (Arslan 1,668 / 1:7.56, Sara 1,728 / 1:7.45),
  B boundary drives ±190.65 + ground at all edge points, C
  (tris 91,750, colliders 493, bike vs tree −168.90, skyWin
  emissive 0.10 noon / 1.20 midnight), nature check exit 0, tram
  29/29. node --check OK on all 13 game modules + sw.js + the
  index inline script (85,464 chars).
- **HONEST OPEN ITEMS (round 2):**
  1. **Draw calls over budget:** 260–275 visible at spawn vs ≤250
     (median 265, ~6% over). Breakdown (diagnostic
     `/tmp/gcc-r2/diag-drawcalls2.mjs`): 111 bucket-direct meshes +
     144 NPC parts visible — NPCs are ~13 meshes each (head, hair,
     torso, jacket, 2 arms + hands, 2 legs + shoes…), 45 NPCs =
     605 part meshes. The fix is a vertex-colour NPC merge
     (~6 meshes/NPC: head+hair, torso+jacket, 2× leg+shoe,
     2× arm+hand; est. visible ~180) — NOT done this round: it
     needs a same-material/vertex-colour refactor of E's animated
     NPC builder with visual risk, and draw calls are CPU-side
     while the phone's binding constraint at 36 FPS is GPU
     (shadows/fill, which the auto-scaler already handles). The
     owner's phone playtest is the real FPS verdict. Next round.
     (Shadow pass roughly doubles the draw-call cost — the
     shadow camera is ±60 m around the player; Low tier disables
     real shadows, which is the lever for this.)
  2. **FPS 60 not proven headless:** the cloud browser reads "20"
     (software rendering, meaningless); the owner's phone is the
     only real FPS measurement. Round-2 changes add ~+42k tris
     (50k → 92k) and ~+114 meshes vs the HD build that held
     36–37 FPS — expect the phone to hold ~30 FPS with the scaler
     stepping down quality if needed; 60 is NOT guaranteed.
  3. **Offline play not tested on a real phone yet** (see item 8
     caveat above) — SW cache + CORS + manifest + localStorage
     save all verified headless; airplane-mode test still due.
  4. **Visual realism is headless-verified only** (geometry,
     proportions, tris, placement) — faces, houses, bike and the
     day look still need the owner's eye on his phone; that is the
     real check for problem 1.
  5. **Next round (approved, from the research):** random events
     (3–5) + 2 mini-games reusing controls; Mixamo clips (needs
     the owner's Adobe ID sign-in + rigged-character rebuild);
     vertex-colour NPC merge (draw-call fix, item 1 above);
     per-district weather; CC0 PBR/HDRI polish (optional).
     NOT in round 2: inventory, food system, side jobs, climb
     objects, swim trigger, privacy policy link, 18+ age gate,
     APK (forces landscape), Play Store steps — same list as before.
- **Round-2 files changed:** `modules/city-buildings.js` (A),
  `modules/city-roads.js` (B), `modules/city-nature.js` (C),
  `modules/vehicles.js` + `modules/city-parked.js` +
  `modules/city-traffic.js` (D + coordinator tram),
  `modules/characters.js` + `modules/city-people.js` (E),
  `modules/missions.js` (settings + PLAY OFFLINE + locked ONLINE),
  `modules/world.js` (tram shelter colliders, 1 line),
  `index.html` (new settings vars + wiring), `sw.js` (CORE all
  files, cache gcc-v2). `police.js` untouched. **Do NOT deploy —
  parent redeploys.**

## §13 — ROUND 3 INTEGRATION RECORD (owner playtest fixes, 29 Nov 2026 ~20:03–21:00 PKT)

Owner playtested the round-2 build on his phone (~20:02 PKT): "MUCH better
now", but 3 problems, then 5 more additions, then the design direction
(GTA 5/6 same-to-same), then the quality bar, the APK order, the graphic-
design priority, the size-cap lift and smoothness #1. ALL recorded here.
Coordinator: this session. Workers A–E, one job each, split by FILE.
**Do NOT deploy — parent redeploys.**

### The 12 items (owner's order, 29 Nov ~20:02–20:17 PKT)
1. **STEERING REVERSED (top priority, real bug)** — right goes left,
   left goes right; also still too sensitive.
2. **DRIVING LAYOUT** — two extra buttons at the top while driving;
   BRAKE ends up stuck up there, out of reach / overlapped. Reversing
   works — keep it.
3. **FACE STILL NOT HUMAN + STILL CARTOON-LIKE** — face does not look
   like a real human; game still reads cartoon-like in 3D.
4. **BUILDINGS / TREES / ROADS still not real-world-like** — design
   MORE CAREFULLY, better and better.
5. **MOTORCYCLE too weak/light** — rebuild like a real Honda CG 125
   ("One Two Five") / big Honda bike. OUR OWN model — no Honda logos,
   badges or trademarks anywhere.
6. **CAR + PLANE** — player must be able to drive a CAR (verify the
   free car is actually findable from spawn) and FLY A PLANE (new:
   airstrip + one flyable plane, simple controls).
7. **MAP BIGGER** — "میپ تھوڑا بڑا کرو" (extend the playable area).
8. **"بہت ساری چیزیں صحیح کرو"** — keep fixing the known-mistakes list
   (§1) and anything else found.
9. **SUNLIGHT + REAL SHADOWS** — sun like the real world; a walking
   person, bikes and cars cast clearly visible shadows in DAY.
10. **PROPER CONTROLS FOR EVERY VEHICLE** — bike, car and plane each
    with its own way of driving, each verified separately.
11. **BIG LOCATIONS + SELECTABLE BUSINESS LOCATIONS** — tap/select a
    location on the full-screen map → waypoint/marker to it (simple:
    select → yellow marker + guide, no new systems).
12. **ENTERABLE SHOPS + CLOTHES BUYING** — the MALL and main shops must
    be ENTERABLE (walk in through the door); buy CLOTHES inside (reuse
    the outfit system: outfits cost coins, change the character's look).
    At minimum: enterable mall + clothes buying working.

### Standing bars set by the owner in this round (apply to every choice)
- **QUALITY BAR (~20:09 PKT):** design + background at the HIGHEST
  level — above the latest GTA 5 if we can. In every choice, pick the
  best-quality option the phone can actually hold at 30+ FPS (High tier,
  best materials/shadows/lighting, most careful design) — never settle
  for "good enough". Where the phone cannot hold it, the auto-scaler
  steps down, but the target is the highest tier.
- **GRAPHIC DESIGN IS THE TOP PRIORITY (~20:14 PKT):** the REAL problem
  is graphic-design quality — it is low now, and the better the graphic
  design, the more everything looks 3D and like the real world. Best
  materials, textures, lighting, shadows, models — the highest level the
  phone can hold at 30+ FPS.
- **SIZE CAP LIFTED (~20:17 PKT):** do NOT hold back quality to keep the
  size small. 500 MB / 600 MB / 800 MB is NO problem — other games are
  1–2 GB and people download 1–2 GB. Use higher-resolution textures,
  richer models and more detail wherever they make the game look better.
  Keep the web link's first load sensible, but quality comes first.
- **SMOOTHNESS IS #1 (~20:17 PKT):** the game must run SMOOTH — no
  stuttering, no stopping, NO HANGING on a good phone. More MB is fine,
  hanging is not. Highest quality the phone can hold SMOOTHLY — the
  auto-scaler must protect smoothness (step down fast if FPS drops,
  never let it hang or stutter). Handling must feel like the real world
  too — steering/handling, everything working like the real world.
- **BUILD ON THE COMPUTER/LAPTOP (~20:12 PKT, owner correction):** he
  never said phone-only — use the computer/laptop and its best tools and
  software, write the best code, add it, fix everything, set the result.
  His good phone will show the graphics well. **APK ORDER:** after this
  round the PARENT builds a Capacitor APK (ONE LINK + ONE APK FILE) of
  the finished build; the owner downloads it on his mobile and checks it.
  **APK-ready rule (coordinator):** the build works fully offline via
  sw.js + manifest, uses no browser-only APIs that break inside an
  Android WebView, and opens in landscape. (Honest note for the parent:
  the APK shows the SAME game/graphics as the browser — same code — but
  full-screen, offline and on the home screen.)
- **DESIGN DIRECTION (~20:08 PKT):** make the game's DESIGN and
  BACKGROUND SAME TO SAME as GTA 5 / GTA 6 — our characters stay ours;
  everything else like GTA 5/6 in style. NEVER copy GTA assets —
  same-to-same = our own hand-made design in their style, reference only.
- The game is still INCOMPLETE — many things are still to be added to
  complete it; keep working through the v1 list and the §1 known-mistakes
  list (see §1 sweep at the end of this section).

### Worker A — Steering + CG 125 bike (modules/vehicles.js only)
- **55/55 harness checks** (baseline: 24 failures). Turn-rate caps cut
  to [[0,0.65],[20,0.60],[60,0.50],[120,0.25],[170,0.15]] rad/s — the
  round-2 caps (1.20/1.10/0.90/0.45/0.35) never bound anything, so full
  steer was 60°/s @20 km/h. Soft cap (`cap × tanh`) instead of hard
  clamp; damping from 50 km/h (×0.62 @120, ×0.35 @170, floor ×0.30);
  dead-zone 0.08 → 0.10; steer easing 6 → 3. Full steer now −32°/s @20,
  −28°/s @60, −14°/s @120, −9°/s @170; steer 0.2 ≤1°/s everywhere.
- **Direction proof** (real Three.js harness, `/tmp/gcc-r3-steer/
  harness.mjs`, three@0.160.0): steer +1 → heading turns screen-right,
  −1 → screen-left, bike and sedan; keyboard and touch agree exactly;
  reverse travels backward.
- **No sign flipped in vehicles.js — the reversal was the `-smInp.x` in
  index.html** (coordinator's fix, see below).
- **CG 125-style bike rebuilt:** long black seat (1.05 m), deep-red
  clearcoat tank, round headlight (chrome bucket + lens), chrome
  fenders, spoked wheels (torus tyres so spokes show), twin chrome
  forks, finned engine, rear shocks, carrier rack, mirrors + exhaust.
  No Honda logos/badges/names. Physics/stats unchanged. Bike 1,928 →
  2,124 tris (+196), +1 mesh; projected scene ≈92,270 tris (<100k).
- Brake: all vehicles stop from 60 km/h in ~1 s / ~9–10 m; handbrake
  drifts. Collision regression holds (bike vs wall stops x=8.60, never
  inside; vs parked car ≥2.30 m; vs pole stops).
- **Proposed steerSensitivity default: 0.8** (half-press drops ~40%,
  full-press authority nearly kept; 0.7 is the next step if the owner
  still finds it strong). **Coordinator applied 0.8.**
- Honest open items: draw calls already 260–275 vs ≤250 before this
  work, A adds +1 mesh (NPC merge queued next round); bike is 2.68 m
  long vs a real CG125's ~1.93 m (fixed 1.7 m wheelbase, not a
  regression); the owner's phone playtest remains the real feel/visual
  check.

### Worker B — Faces + humans (modules/characters.js + city-people.js only)
- **62/62 harness checks** (baseline 50/56). Diagnosis: the face is
  only ~28 px tall in play, so only big masses read — and the round-2
  masses were wrong: eye-band pure-white fraction 0.42 (Arslan) / 0.57
  (Sara), thick black sausage brows, straight black fringe, bent brown
  nose line, flat skin, clown-blush discs; 512 px resolution was never
  the problem — the shapes were. NPC heads were 1:5.6 (players 1:7.5)
  and the NPC hair cap hid the painted brows.
- **Player faces rebuilt texture-only, 0 tris:** almond eyes with iris
  clipped by upper lid, warm off-white sclera (never pure white), dark
  rim + brown iris + pupil + catchlight, lash line + crease + socket
  shadow; tapered hair-stroke brows; curved hairline (Sara
  centre-part); nose as soft highlight + side shade + tip shadow +
  nostrils, no drawn line; shaped lips; skin mottling; stubble as soft
  radial wash; faint high blush. Eye-band white now **0.01**.
- **Expressions (0 meshes / 0 draw calls):** neutral / stern / smile
  pre-painted once at build, swapped by one `material.map` assignment
  — punch/push/aim → stern, eat/change → smile, else neutral. Idle
  head glance, ponytail side-sway, hair cap now casts a shadow.
  Portraits 160×200 → 320×400.
- **NPCs (0 tris):** same painter rebuild on all 6 variants; heads
  shrunk to ~1:7 by scale only (brows visible again — cap 0.42π →
  0.30π); 45 NPCs, separation min 0.60 m over a 60 s sim, 0 stuck.
- **Shadows:** player 48/52 meshes cast (Arslan), 53/57 (Sara) —
  non-casters only face plate, ears, blob plane; hair cap now casts;
  NPCs 360/568 cast, complete human silhouette; blob contact shadow on
  player + all NPCs.
- **Outfit:** `setOutfit` now re-tints trim (collar, zipper, pockets,
  pads, cuffs) to a darker shade of the bought colour; verified jacket
  `#0d0d12 → #ffd27a`, 5 meshes share the jacket material.
- **512 px faces kept deliberately** — at ~28 px on screen 512 is
  already 18× oversampled; 1024 would cost 4× GPU memory + longer
  first upload (hitch risk) for zero visible gain. (Size-cap lift does
  NOT change this: 1024 buys nothing at this screen size; the gain was
  in the painted shapes, not the pixels.)
- 0 net player tris, 0 net main-pass draw calls. Evidence in
  `~/workspace/gcc-r3-face-evidence/`; harness `/tmp/gcc-r3/
  check-faces.mjs`.
- **Rider outfit gap flagged for coordinator:** `vehicles.js`
  `applyCharacter()` resets the rider's jacket to default on every
  `enterVehicle()` — bought gold outfit shows on foot but not on the
  bike/car rider. **Coordinator fixed** (see below).
- Honest open items: still painted faces on sphere heads — close-up is
  clearly a painted low-poly face, not GTA 6; cannot be fixed inside
  ≤1,800 tris / ≤250 draw calls. Eyes don't track the player in 3D
  (real eyeballs would cost 2 meshes per character × 45 NPCs —
  impossible at current draw calls); gaze faked with catchlights +
  lid-cut irises + idle head glance. NPCs ~7 cm shorter after the head
  shrink.

### Worker C — Buildings + shadows + mall (modules/city-shared.js + city-buildings.js only)
- **Windows-only emissive maps** — old `emissiveMap === map` made whole
  walls glow at night (the single most cartoon-flat defect). Weathered
  facades (mottling, sun-bleach, ground grime, rain/dirt streaks under
  sills, per-brick tint jitter, attic windows, panelled doors with
  fanlight, shopfront shelf hints); 6 warm lit-window shades + pale
  daylight/cool sky glass + blinds/curtains; dark-window share own
  facades 11.6%, shared facades 4.8% (was ~55%); roughness + bump maps
  on all 17 facade materials; `envMapIntensity` 1.0 → 0.45; glass
  de-chromed (roughness 0.08→0.15, metalness 0.85→0.55); facade
  anisotropy 4 → 8.
- **Careful design:** protruding cornices on every parapet cap, string
  courses + stone plinths on all downtown/EW/landmark street faces
  (+696 tris, offset by removing duplicated roof clutter — net design
  delta +72 tris). Blob shadow centre alpha 0.55 → 0.78, tighter falloff.
- **Enterable mall:** solid box → hollow shell with a real 3 m door
  opening (x 128.5–131.5), open glass leaves, clothes-shop room inside
  (rack + 4 hanging garments, shelf of folded clothes, counter + till,
  ceiling light, SHOP sign). Mall +376 tris total; interior 290 tris.
- Colliders unchanged at 119 (byte-identical list) — **the mall door is
  built but still blocked until world.js splits the mall collider with a
  doorway gap (coordinator job — done, see below).**
- Buildings tris 19,544 → 19,992 (+448, all mall); draw calls flat
  77/70; texture memory +~2.7 MB; scene ≈92,522 tris if other modules
  unchanged (<100k). Draw calls overall still 260–275 vs ≤250 (not
  worsened, not fixed — NPC merge queued next round).
- 2 pre-existing collider overlap pairs unchanged (market stall vs
  BAZAAR gateway pole at x≈−130.6 and −119.4, z≈−9.5 — solid, adjacent,
  harmless).
- No rendered screenshot check — headless harness only; the owner's
  phone is the real visual check. Harness `/tmp/gcc-r3/check.mjs`.

### Worker D — Roads + trees (modules/city-roads.js + city-nature.js only)
- **19/19 harness checks.** Road texture 512 → **1024×1024** with
  wheel-track wear (4 tyre bands), 2 repair patches with tar seams, 2
  hairline cracks, 2 oil stains under the painted lines; sidewalk
  texture 512×512 with 16 slab tones + cracks/stains; ground pads
  mottled (beach sand, village grass, bazaar packed earth with worn
  centre path + ruts, mall lot, dirt paths with twin ruts, boardwalk as
  real planks).
- Geometry markings wider/brighter: edge strips 0.35→0.45, centre lines
  0.30→0.42, crosswalk stripes 0.65→0.85, stop lines 0.6→0.8;
  crosswalk/bay lines merged into pure-white marking bucket.
- **Trees — no clones in a row:** every tree its own lean, canopy
  squash/stretch, second-canopy size/offset, trunk oval; canopies pick
  from 5 greens (2 new leaf materials); palm fronds vary in length +
  droop; shrubs vary individually. Positions unchanged.
- Budgets: tris delta **0** (30,988), draw calls **72 vs 73 (−1)**; no
  per-frame work; no browser-only APIs added.
- Colliders exact: roads 101 bit-identical, nature 216 (only 24 village
  grid trees move, inside their jitter envelope). Boundary drives still
  stop at exactly ±190.65 in all four directions (pre-extension);
  ground void 0 at all 14 raycast points.
- **Bug caught and fixed mid-round:** first version mixed non-indexed
  icosahedrons into the indexed palm-frond bucket — would have made
  `mergeGeometries` fail and silently vanished fronds + some canopies;
  caught by a −1,932 tris drop; fixed with a dedicated 5th leaf
  material + warning comment; merge-failure check now permanent in the
  harness.
- Honest open items: no screenshot confirmation (headless harness only);
  trunks still use shared plain-brown material (no bark texture — would
  cost +1 draw call; offset available since roads saved 2); stop lines
  still one per crossing approach. Harness `/tmp/gcc-r3/roads-nature/
  check.mjs`, runner `run.sh`.

### Worker E — Car access + plane (NEW modules/city-plane.js; diagnosis read-only elsewhere)
- **85/85 harness checks.** NEW `modules/city-plane.js` (~35 KB); no
  existing file touched by E.
- **Car diagnosis:** starter red sports car at `GARAGE_SPOTS[0]` =
  **(3.1, 20)**, 28.2 m from spawn (0,−8) (~5.1 s walk / ~3.0 s run),
  53.4 m from safehouse (−9,72); bike at (−3,−10) is 3.6 m from spawn,
  so a new player is told "enter bike" and may never learn a free car
  sits 28 m north. Minimap: owned cars are identical red dots (r=3 px)
  on a 140 px = 400 m canvas — car dot ~9.9 px north of player dot,
  tiny and unlabeled; bike dot hidden under player dot; full-map legend
  just says "● Cars". Shop lists the sports car as OWNED but gives no
  location; How to Play says "E — enter / exit a car or bike" but not
  where the car is. Prompt is clear but only within 4.2 m, and the bike
  steals it. Three further confusions: (1) the "garage lot" spot sits IN
  the traffic lane (road x ±5; northbound lane centre x=+2.5, car body
  spans x 2.15–4.05; traffic brakes only for player and tram — moving
  traffic can drive straight through the parked starter car); (2)
  GARAGE zone (10,26,r7) and SPRAY (12,34,r7) are near, but the car is
  outside both (9.1 m from garage centre, 16.5 m from spray) — walking
  to the GARAGE ring finds no car; bought cars spawn at
  `GARAGE_SPOTS[1..4]` (7.5,24), (11.5,28), (3.1,30), (7.5,34) — also
  unmarked; (3) prompt radius is small with no approach cue.
- **Proposed fix (coordinator applied):** move `GARAGE_SPOTS[0]` to
  **(6.5, −20, rotY 0.35)** — east sidewalk, 13.6 m NE of spawn, in the
  player's initial north-facing view, off the road (car spans x
  5.55–7.45; sidewalk x 5–8), clear of lamps/trees (none at z=−20),
  clear of tower faces (|x| ≥ 10.2), nose toward the street/spawn. Add
  a gold pulsing ring + "YOUR CAR" label above it and a one-time spawn
  toast. Tradeoff: safehouse→car grows 53 m → ~93 m (~17 s walk); fix
  optimises spawn-findability.
- **Plane:** airstrip NE corner, E–W runway centre **(145, −150),
  90 × 12 m (x 100..190, z −156..−144)**, taxiway (150, −124) 8×40 m
  joining the ring road, park spot (182, −150) facing west, hangar
  (182, −168) 10×8×4.5 m with gable roof + south door, windsock
  (140, −138), AIRSTRIP sign (150, −106), edge lights, threshold piano
  keys, centreline dashes. West takeoff gives 320+ m of open airspace;
  a north takeoff would hit the ±195 clamp 35 m after liftoff. Plane
  (own design, no logos/trademarks): white clearcoat fuselage + gold
  cheatline, dark-glass canopy, 3-wheel fixed gear, spinning prop,
  red/green/white nav lights + landing light, pitot, exhaust, spinner;
  all 6 meshes cast real shadows.
- Budgets: strip 538 tris + plane 756 tris = **1,294 tris** (cap
  ~2,000); **10/10 marginal draw calls**; scene total would be 92,074
  + 1,294 = **93,368 < 100k** (6,632 headroom).
- **Controls (each verified separately):** throttle with engine
  spool-up (liftoff 25 m/s pulling up, 28 m/s on its own); steer =
  banked turns (sign verified — steer +1 = right, rotY decreases);
  climb/descend via pitch ±16°; nose-wheel ground steering (none at
  standstill); landing graded smooth/rough/hard by sink rate +
  on-runway position; soft wall at map edge (nose eases home within
  12 m); altitude ceiling 60 m; prop spins with throttle.
- **Verification:** liftoff throttle-only at x=125.8, 101 km/h;
  climb-assist liftoff x=136.8, 90 km/h; right turn rotY −1.57→−2.57,
  bank +0.60, altitude held ±0.5 m; left turn rotY −2.57→−0.60, bank
  −0.60; climb +32.4 m in 4 s; level flight 23.1→21.4 m in 5 s;
  autopilot landing touchdown (172.5, −148.8), smooth, 55 km/h, rollout
  stops on the strip; off-runway touchdown flagged rough; ground never
  penetrated (min y = 0); **3,600 flight frames in 9–10 ms
  (0.003 ms/step)**; no browser-only APIs; no external files/textures.
- **Real bugs caught and fixed:** (1) `exitPlane` referenced `THREE`
  though the file imports nothing → rewritten with plain trig; (2)
  ground branch had no ±195 clamp → clamped; (3) flying into the map
  edge pinned the plane at ~1 m/s with no turn authority → soft wall +
  ground-steer floor (0.4).
- **Integration contract:** world.js imports `buildAirstrip,
  createPlane`, calls them in `createWorld`, merges
  `planeResult.colliders`, calls `planeResult.update(dt, elapsed)` in
  `world.update()`, exposes `plane`; index.html per frame while flying
  calls `plane.update(dt, { throttle, steer, climb, brake})`, enter/exit
  mirror cars (`enterPlane` / `exitPlane`, 4.2 m gate), camera chase
  behind plane + `world.setPlayerPosition(plane pos)` while flying, HUD
  via `plane.getState()`; sw.js adds `'./modules/city-plane.js'` to
  CORE (18 entries).
- Honest open items: **no building collision in the air** (ground
  collision via `resolveCollision` works while taxiing; in the air the
  plane can visually clip a tall tower on a low pass over Downtown —
  cruise 25–60 m clears most towers 7–32 m, but a low pass can clip; a
  height-aware check needs building heights the AABBs don't carry); no
  damage/crash model (hard landing just stops the plane dead — no
  explosion, no fire, no repair cost); no sounds (engine/prop/wind) —
  no audio hook in this module; no traffic/tram interaction in the air;
  no passenger, missions, or plane shop — one free plane, parked at the
  strip; flight bounds are the same ±195 as the map (pre-extension);
  not integrated or deployed — coordinator integrates, parent redeploys;
  the owner's phone playtest is the real visual/feel check.

### Coordinator's own index.html work (steering sign + driving layout)
- **Steering sign fix:** traced the full chain — joystick right =
  joyVec.x +1 (dx/max), keyboard D = +x, on-foot +smInp.x is CORRECT
  per camera math; vehicles.js steer +1 = screen-right turn from the
  chase camera (camera behind car at −(sin ry, cos ry); front-wheel
  steerAngle = −steerS×0.38 also points right for steer +1). The ONLY
  reversal was the negation at old line 2077:
  `steer: clamp(-smInp.x * steerSensitivity, …)`. Fixed to `+smInp.x`
  with an in-file comment ("Do not re-add the minus"). The minus was
  almost certainly added when the camera was a different (front) view
  and never re-tested after the chase camera landed.
- **Driving layout audit (phone landscape 844×390) — two real overlaps
  found:** (1) ENTER/EXIT button (old `right:150px, bottom:24px`)
  overlapped the BRAKE+ACCEL row (row spans right:14–216px,
  bottom:14–~52px; enterBtn spanned right:122–192px, bottom:24–94px;
  same z-index 11, ENTER later in DOM = on top; taps in the overlap
  hit ENTER/exit instead of BRAKE). (2) The OPTIONS panel (`#optBar`),
  if left open, cascades ~304px down the right side — on a 390px-high
  screen its lower buttons (PHONE, WEAPON) reach into the BRAKE zone.
  These are the "extra buttons at the top" covering BRAKE.
- **Fixes applied:** ENTER moved to `left:12px, bottom:170px` (above the
  minimap; clear of joystick home at left:140px and of the minimap top
  edge ~135px) in all three placements (base, small-screen media query,
  safe-area rule); speedo moved out of `#driveCol` into its own fixed
  dial (right:14, bottom:150/130px) so it can never push BRAKE up — and
  caught during the edit that the speedo had been hidden only by being
  inside the hidden driveCol, so it is now hidden by default
  (`style="display:none"`) and toggled with the driving cluster
  (`speedoEl`, shown only while driving); OPTIONS panel auto-closes on
  entering drive mode (`closeOptions()` in the mode-change block).
  Post-fix audit at 844×390: no overlaps — BRAKE bottom-right ~96×38,
  reachable. Inline script re-verified: `node --check` OK (86,166
  chars). Working notes: `/tmp/gcc-r3/coordinator-notes.md` (steering
  proof, layout audit with coordinates, remaining coordinator tasks).

### Coordinator integration (world.js, city-roads.js, city-nature.js, city-traffic.js, city-parked.js, vehicles.js, index.html, sw.js, city-plane.js)
- **`modules/world.js`:** imported `buildAirstrip, createPlane` from
  `./city-plane.js`; **BOUNDS ±195 → ±215**; SKY_KEYS noon sun intensity
  1.85 → **2.30** (t=0.50), morning 1.30 → 1.60 (t=0.30), afternoon
  1.45 → 1.80 (t=0.70), hemi 0.85 → 0.72 at noon (0.80 → 0.72
  afternoon) — stronger key light, weaker ambient, so DAY shadows read
  darker and more real; fill light 0.25 → **0.15**; plane built in
  `createWorld` (`buildAirstrip(ctx)` + `createPlane(THREE, scene,
  { parkSpot, runway, bounds: BOUNDS, resolveCollision})`),
  `planeResult.colliders` merged into `allColliders`,
  `planeResult.update(dt, elapsed)` called in `world.update()`, `plane`
  exposed on the returned world object; **MALL COLLIDER SPLIT** — old
  whole-footprint collider (102..158, −45..−15) replaced with 8 AABBs:
  front-left wall (102–128.5), front-right wall (131.5–158), back wall,
  west/east walls, shop-room back wall (x 124–136, z −25.15..−24.85),
  shop-room west/east walls — doorway gap x 128.5–131.5 stays open,
  rest of mall hall walkable; **6 gate houses** on the new map ends
  (±215) built with frozen ctx (shared wall/roof materials, merged
  buckets — 0 new draw calls): walls + pyramid roof + chimney + door,
  at (−25,−205), (25,−205), (205,−25), (205,25), (−205,−25),
  (−205,25), each with a collider. `node --check` OK.
- **`modules/city-roads.js`:** map-bigger extension — roads 400 →
  **440 m** (NS/EW avenues, ring road); centre lines −195..195 →
  **−215..215**; edge strips 390 → 430; sidewalks 400 → 440 (NS), EW
  segments extended to ±180/±220, ring sidewalks/curbs extended to
  ±110/±114; beach sand pad (0,145,200×90) → (0,155,200×110,
  z 100..210), village grass pad (0,−145,190×90) → (0,−155,190×110,
  z −210..−100); boundary constants EDGE 195 → **215**, EDGE_C 198 →
  **218**, END_D 191.5 → **211.5**; boundary-row north collider −201 →
  −221; corner towers (±202,−202) → **(±222,−222)**, footprint
  215..229, collider −229; road stubs (0,−218)/(218,0)/(−218,0) →
  **(0,−238)/(238,0)/(−238,0)**; flank blocks +20 m out; stale ±195
  comments updated. `node --check` OK.
- **`modules/city-nature.js`:** NS trees −170..170 → **−190..190**; EW
  trees −180..180 → **−200..200**; lamps NS −190..190 → **−210..210**
  (44), EW −180..180 → **−200..200** (40), total 76 → **84 lamps**
  (still 4 real PointLights); mid skyline ring radius 202–214 →
  **222–234** (stays behind the boundary row); header comment ±195 →
  ±215. `node --check` OK.
- **`modules/city-traffic.js`:** traffic EDGE 190 → **210** (lanes run
  to the new ±215 edge); comments updated. `node --check` OK.
- **`modules/city-parked.js`:** comment ±195 → ±215. `node --check` OK.
- **`modules/vehicles.js`:** rider-outfit fix (Worker B's flag) — added
  `rider.userData.applyOutfit(hex)` re-tinting the rider jacket;
  coordinator calls it after `applyCharacter()` when the outfit is
  owned. `node --check` OK.
- **`index.html`** (inline module script now 100,812 chars,
  `node --check` OK on the extracted script):
  - Imported `enterPlane, exitPlane` from `./city-plane.js`;
    `const plane = world.plane`; WORLD_BOUNDS comment ±195 → ±215.
  - **Car access (Worker E's fix applied):** `GARAGE_SPOTS[0]`
    (3.1,20) → **(6.5, −20, rotY 0.35)**; gold **"YOUR CAR"** zone
    label + ring at (6.5,−20); one-time spawn toast on first
    `enterPlay` (localStorage `gcc_car_hint_v1`): "Your red sports car
    is parked on your right — walk up and press E to drive it!".
  - **Mall shop:** `MALL_SHOP_ROOM = { x: 130, z: −20, r: 6}`; E /
    prompt / ENTER inside the room opens the SHOP (buy clothes)
    instead of entering a vehicle; walk prompt shows "TAP — Clothes
    Shop (buy clothes)" / "Press E — Clothes Shop (buy clothes)".
  - **Steering default:** `steerSensitivity` 1 → **0.8** (variable,
    `currentSettings`, and the `|| 0.8` fallback in the saved-settings
    apply — saved settings still override).
  - **Outfit-ownership bug fixed (found during integration):**
    `persistGear()` used to write `outfit: true` unconditionally, so
    anyone cycling weapons "owned" the gold outfit for free on the
    next load. Now tracked by new `outfitOwned` flag — set true only on
    buying `new-outfit` (300 coins, in the shop buy handler) or on
    load when the saved gear has `outfit`; `persistGear()` writes
    `outfit: outfitOwned`. Also applied at character-select load.
  - **Waypoint (item 11):** `waypoint` state + 3D beacon
    (`waypointGroup` — gold beam + ring, pulses with the mission
    marker); `setWaypoint(x, z, name)` + `clearWaypoint()`; big-map
    click handler — tap near a district / shop / safehouse / airstrip
    snaps to it by name (snap radius 30 m), anywhere else sets a plain
    waypoint at that point clamped to ±215; waypoint drawn on big map
    (pulsing gold star + name) and minimap (pulsing gold dot); plane
    drawn on both maps (white-blue dot, ✈ on big map).
  - **Plane mode (`mode === 'fly'`):** `nearestPlane()` (4.2 m gate,
    same as cars); `tryToggleVehicle()` rewritten — walk: car first,
    then plane (`enterPlane`, mode `'fly'`, `planeThrottle = 0`, toast
    "Flying! GAS / W = throttle, joystick / arrows = steer + climb,
    land to exit"); fly: exit only on the ground (airborne → toast
    "Land the plane first…"), `exitPlane()`, if landed >60 m from park
    spot (182,−150) `plane.resetToPark()`; drive exit unchanged.
    `planeThrottle` held 0..1 (GAS/W spools up 0.5/s, BRAKE/S spools
    down 0.7/s); joystick forward (or ArrowUp) climbs, pull back
    (ArrowDown) descends; steer uses `smInp.x * steerSensitivity`
    (same sign as cars — right = right). Fly branch in `animate()`:
    `plane.update(dt, { throttle, steer, climb, brake})`, ground
    collision via `resolveCollision(pos, 1.2)` while taxiing, shadow
    frustum + traffic braking follow the plane, chase camera
    behind/above the plane (back 10×camDistance, height 3.2 +
    altitude×0.25), prompt shows altitude while airborne ("Flying —
    land on the runway to exit (ALT … m)") or "Exit plane" on the
    ground; speedo unit line shows "ALT … m" while flying (cached
    `speedUnitEl`, restored to "km/h" on leaving fly mode); landing
    toasts latched by `lastLandingKind` (smooth/rough/hard fires once
    per landing, not every frame). Driving cluster + speedo show in fly
    mode too; OPTIONS auto-closes on entering fly mode. Guards + police
    `inVehicle: driving || flying`; engine audio runs while flying;
    busted handler: flying → `exitPlane()` + `plane.resetToPark()` +
    mode walk (same as busted in a car). Walk prompt: mall shop takes
    precedence, then plane ("TAP to enter plane" / "Press E to enter
    plane"), then car/bike.
  - **Maps rescaled to the bigger map:** minimap k = S/400 → **S/430**
    (±215); big map R = 205 → **225** (±215 + margin); big-map click
    math uses R=225; player track/yaw follow the plane in fly mode on
    both maps.
- **`sw.js`:** CACHE `gcc-v2` → **`gcc-v3`**; CORE adds
  `'./modules/city-plane.js'` (18 entries) for offline/APK.
  `node --check` OK.
- **`modules/city-plane.js`:** stale ±195 comments → ±215 (bounds
  already passed in from world.js). `node --check` OK.

### §1 known-mistakes sweep (round 3 — item 8)
1. Rocket buildings — fixed rounds 1–3 (parapets, cornices, string
   courses, plinths, varied facades, weathering, roofs). Owner's eye is
   the final judge.
2. Day street darkish — fixed rounds 1–3 (lighter facades, windows-only
   emissive, sun 2.3 + weaker fill, lighter road). Phone check pending.
3. FPS 20 → 36–37 on the phone (HD round); round 3 adds ~4k tris
   (92,074 → 96,031) — expect ~30 with the scaler stepping down; 60
   NOT proven on the phone yet.
4. Spawn black wall — fixed HD round (safehouse moved); sightline
   verified rounds 1–2; round 3 did not regress it (gate houses are at
   the far map ends, not on the sightline).
5. Character-select landscape/scroll — fixed HD round (not round-3 work).
6. **NPCs have no collision — FIXED in round 3 (coordinator):** walkers
   already paused/sidestepped for the player, but the player could still
   walk through a paused NPC. New `world.checkNPCCollision(pos, r)`
   (circle push-out, NPC never moved) + `world.npcs` exposed, called
   every frame on foot in index.html after the traffic check. Verified:
   player placed exactly on an NPC is pushed out to 0.90 m; 5 m away is
   unmoved. **Open:** cars still drive through NPCs (traffic braking
   covers cars; a car hitting a pedestrian needs its own design
   decision — knock-out vs stop — do not improvise it).
7. Traffic lights static green — fixed round 1 (cycling).
8. Tree canopies touch building faces — fixed HD/round 1 (clearance
   envelope); round 3 D harness re-verified positions unchanged.
9. Parked cars all face one way — fixed round 1 (varied rotations,
   staggered rows); round 3 collision re-verified (bike stops at a
   parked car, never through).
10. Village houses block dirt paths — fixed round 1 (conflict fix);
    round 3 boundary/road extension kept the paths clear.

### Final verification (coordinator harness, real three@0.160.0)
Harness: `/tmp/gcc-r3/final-check.mjs` (run with
`node --import ./register-only.mjs final-check.mjs` — the loader in
`/tmp/gcc-r3/loader.mjs` resolves bare `three` / `three/addons/*` and
stubs `./world.js` for characters.js; DOM shim + seeded RNG in
`/tmp/gcc-r3/setup.mjs`). **64/64 pass, 0 fail, run twice with the
same result.** Breakdown:
- World builds in ~1.2 s headless; bounds ±215 confirmed;
  plane exposed (756 tris); **scene 96,031 tris (<100k — only 3,969
  headroom)**; 804 meshes in scene; **130 meshes in the spawn frustum
  (fov 62, aspect 844/390, game camera at spawn)** — that is the world
  scene only; the game adds player (~50 meshes) + NPCs + traffic +
  police at runtime, which is what round 2's 260–275 count included.
  The NPC vertex-colour merge stays queued for the next round.
- Colliders: **531 AABBs**. Mall door walkable (130,−16 passes the
  front wall); mall front-left wall solid (stops at −14.25); shop-room
  back wall solid; mall hall walkable (110,−30 unmoved).
- Boundary drives stop at ±210.20 in all four directions; gate house
  solid (N).
- **Collision regression:** bike vs wall stops at z=−14.00 (wall face
  −14.7, stop ≈ −14.0), never inside; bike vs parked car stops at
  z=40.77, never through; lamp-pole collider present (5.4,−10).
- **Steering (the top-priority bug):** index.html passes `+smInp.x`,
  no `-smInp.x` anywhere; steer +1 → heading −0.479 rad in 1 s
  (RIGHT), steer −1 → +0.479 rad (LEFT), steer 0.2 → 0.012 rad in 1 s
  (small deflection = small turn, no swerve); reverse stays in bounds.
  steerSensitivity default 0.8 in all three places (let, settings,
  load fallback).
- **Car access:** starter car at (6.5,−20), 13.6 m from spawn; "YOUR
  CAR" label + one-time hint toast present.
- **Plane:** parked at (182,−150); takes off (90 km/h, liftoff);
  steer +1 turns right (Δheading −1.000); lands (touchdown, no crash
  — the harness's crude descent profile graded "rough", worker E's
  autopilot landed smooth); resetToPark returns to the strip;
  enterPlane refuses from far away, accepts at the park spot; exitPlane
  returns the player. sw.js CORE includes city-plane.js; cache gcc-v3.
- **Missions/save/unlocks intact:** 5 missions; buyItem new-outfit
  500 → 200, refuses when broke; save/load round-trip (coins 1234);
  SHOP_ITEMS new-outfit $300.
- **Driving layout (source audit):** ENTER at left:12px bottom:170px
  (above minimap); speedo hidden by default; OPTIONS auto-closes on
  drive/fly; driveCol shows for drive+fly.
- **Waypoint:** click mapping round-trips (err 0); waypoint state +
  beacon + big-map click handler + mall shop zone/prompt present;
  outfitOwned tracked (persistGear bug fixed).
- **Shadows:** noon sun intensity 2.3 (was 1.85).
- **NPC collision (§1 #6):** checkNPCCollision + npcs (45) exposed;
  player pushed out of an NPC to 0.90 m; index.html calls it on foot.
- **Smoothness (headless, no renderer):** world.update() 0.20–0.28
  ms/frame; plane.update() 0.016–0.018 ms/step (worker E measured
  0.003 ms/step in its own harness — same order, no freeze). No long
  frames, no freezes on load/enter/exit in the harness. **The real
  smoothness verdict is the owner's phone — headless timings say
  nothing about GPU time.**

### Honest open items (round 3)
1. **FPS 60 not proven on the phone.** Round 3 adds ~4k tris vs the
   HD build that held 36–37 FPS; expect ~30 with the scaler stepping
   down. The owner's phone is the real verdict; the FPS counter shows
   the real FPS, never faked.
2. **Visual realism is headless-verified only** (geometry, proportions,
   tris, placement, harness numbers) — faces, houses, bike, day look
   and the CG 125 still need the owner's eye on his phone; that is the
   real check for items 3–5. Faces are still painted faces on sphere
   heads — close-up is clearly a painted low-poly face, not GTA 6;
   cannot be fixed inside ≤1,800 tris / ≤250 draw calls.
3. **Plane: no building collision in the air** (ground collision works
   while taxiing; a low pass over Downtown can visually clip a tall
   tower); no damage/crash model; no engine/prop/wind sounds; no
   traffic/tram interaction in the air; no plane missions or shop — one
   free plane at the strip.
4. **NPCs: cars still drive through pedestrians** (§1 #6 partial —
   on-foot fixed; car-vs-pedestrian needs a design decision).
5. **Offline airplane-mode test still due** after deploy (sw.js cache
   gcc-v3 + CORE 18 entries + manifest + localStorage save all verified
   headless only).
6. **Draw calls:** world-scene in-frustum at spawn = 130, but the
   full game (player + 45 NPCs + traffic + police) is what round 2
   measured at 260–275 — the NPC vertex-colour merge stays queued for
   the next round. **Tris headroom is thin: 96,031 / 100,000 — only
   3,969 left.** The next round must cut tris (NPC merge) BEFORE adding
   anything new.
7. **Map-bigger honest limit:** bounds are now ±215 (was ±195) — a
   10% wider map, ~21% more playable area (430×430 vs 390×390), plus
   gate houses + road stubs + far-shore strip so the edge reads as city
   continuing. A much bigger map (e.g. 2×) would need either more tris
   (already at 96k) or a second district streamed in — that is a
   next-round architecture decision, not a free extension.
8. **Bike is 2.68 m long vs a real CG125's ~1.93 m** (fixed 1.7 m
   wheelbase, not a regression). NPCs ~7 cm shorter after the head
   shrink. The mall door is built and walkable, but only the mall's
   clothes shop is enterable — the 4 street shops (BAKERY, PHARMACY,
   MOBILE SHOP, JUICE BAR) are still facades, not enterable interiors.
   Only ONE outfit (gold, 300 coins) can be bought — the shop has no
   other clothes yet.

### Files changed in round 3 (for the parent's redeploy)
`index.html`, `sw.js`, `modules/world.js`, `modules/characters.js`,
`modules/vehicles.js`, `modules/city-shared.js`,
`modules/city-buildings.js`, `modules/city-roads.js`,
`modules/city-nature.js`, `modules/city-parked.js`,
`modules/city-people.js`, `modules/city-traffic.js`, NEW
`modules/city-plane.js`. **Unchanged and NOT to re-upload:**
`missions.js`, `police.js`, `city-hills.js`, `logo.webp`,
`manifest.json`. Current live build is still ROUND 2 (index.html
111,163 bytes, verified 29 Nov ~16:18 PKT; 20 commits on main).
**Do NOT deploy — parent redeploys.**

### Next-work queue (round AFTER round 3 — NOT built in this round)
(a) NPC vertex-colour merge to cut draw calls 260 → ~180 (now the top
    priority — tris headroom is only 3,969, so cut BEFORE adding);
(b) random events (3–5);
(c) 2 mini-games reusing controls;
(d) Mixamo clips (needs the owner's Adobe ID sign-in + rigged-character
    rebuild).
Plus from round 3's open items: car-vs-pedestrian design decision;
plane building-collision in the air + engine/prop sounds + crash model;
more enterable shops + more clothes in the shop; bigger-map
architecture (streaming / second district) if the owner wants 2×;
airplane-mode offline test after deploy. NOT in any round yet:
inventory, food system, side jobs (taxi fares / tow truck), climb
objects, swim trigger, privacy policy link in-game, 18+ age gate, APK
(parent builds after round 3), Play Store steps. The owner's
still-untold "ONE THING" (29 Nov ~00:35 PKT) is not build work.

## §14 — ROUND 4 INTEGRATION RECORD (graphics round, 29 Nov 2026 ~21:38–22:15 PKT)

Owner order (29 Nov ~21:37 PKT): make the game properly — real photo
textures heavily, more detailed models, Mixamo animations, best
animations, high-level graphics like GTA 5's, so our game becomes the
best. He said use 100 agents (or 200), as many pictures as needed (even
1000). Parent's honest answers (given to him): 100/200 agents cannot
work on one game — the real team is 1 coordinator + 5 workers, each on
their own part (same as rounds 1–3); GTA 5's exact techniques (RAGE,
ray tracing, mocap) are Rockstar's private property and cannot be
copied — we use the free equivalents (Three.js PBR, CC0 photo textures,
Mixamo); pictures/textures: as many as the phone holds SMOOTHLY — his
own #1 rule (no hanging) is the limit.

Later owner inputs folded in (do NOT restart; folded into round 4):
- ~21:38 PKT — GTA 5-style start flow (logo → tagline line → menu,
  skippable ~2.5 s); RESUME GAME prominent (first/biggest button with
  X/5 + coins when a save exists); reference games to come; size cap
  lifted again (even 1 GB fine for the APK, web first load stays
  sensible); Adobe ID + reference games are parent-collected inputs,
  do not block on them; polish UI frames/borders.
- ~21:41 PKT — reference screenshots arrived: NOT other games. Frame 1
  + 3 = GTA 6 itself (MrBeast new GTA 6 challenge, Hamza Ali — same
  Reel as refs 1–6); frame 2 = GTA 5 itself (mountain-highway man +
  fallen bike, already saved). Two NEW frames saved:
  `gta6-ref-7-driving-sunny-street.jpg` (sunny street, golden hour,
  timer 13:38, $19,076) and `gta6-ref-8-intersection.jpg` (sunny
  intersection, timer 11:18, $13,812). Used for sunny-day street
  lighting + facades + road markings + car proportions. The
  "GTA5Mobile — Link in Bio" account is NOT official — no GTA 5 mobile
  exists; its download links are fake (owner warned again).
- ~21:44 PKT — reference game named: "Gangster Vegas crime simulator"
  (Play Store, updated, GTA-like 3D background). The famous game of
  that name is Gameloft's "Gangstar Vegas: World of Crime" (launched
  June 2013, 190M installs, 4.36 stars, 2.81 GB, free + ads + IAP,
  single-player, offline capable) — treated as the primary reference
  unless his media showed otherwise. A small clone literally named
  "Gangster Vegas" (Italy Games, ~117 MB, ~3.7k downloads) also exists.
  Style lessons: dense open-world city, third-person camera, mission
  variety, many vehicle types, clothes/weapons variety, start flow.
- ~21:48 PKT — start video received (36.7 s, owner's own phone):
  SETTLED — it is NOT Gameloft. It is a Unity game by "STAG
  CREATIONS" ("WORLD OF ADVENTURE" — "ENTER THE WORLD, RULE THE
  ADVENTURE"). Saved: `gangster-vegas-start-video.mp4` + 4 frames
  (unity splash @4s, stag-car @6s, loading @19s, menu @32s). Start
  flow: home screen → black ~2 s → "MADE WITH Unity" → cinematic
  studio splash (STAG CREATIONS logo + tagline over alternating
  artwork: red sports car through a brick wall / mafia office meeting)
  + vertical loading bar → "LOADING... 100%" → MONETISATION POPUPS
  (GEM OFFERS, LIMITED OFFER 50% OFF, REMOVE ADS FOREVER RS 820) →
  MAIN MENU (hero shot: shirtless man leaning on a black sports car,
  skyline + palms + waterfront behind; big yellow START bottom-left;
  INVENTORY / SKILLS / SPIN WHEEL / SETTING; coins 7520 + gems 0;
  DAILY LOGIN REWARD + FREE CASH cards). TAKEN (style only, NEVER copy
  their artwork/logo/name/text/screens): cinematic splash sequence
  (logo → tagline → loading bar over artwork) + rich main menu (hero
  character + car + live city-skyline backdrop, big START, currency
  counters, daily-login reward). NOT copied: gem offers, limited-offer
  and remove-ads purchase screens — our game stays FREE with no
  purchases unless the owner orders them. The owner's home screen in
  the video shows OUR Grand City Chase icon installed ("Grand City
  C...") — the round-3 APK installed fine. Design spec written to
  `/tmp/gcc-r4/start-flow-notes.md`.
- ~21:56 PKT — gameplay video received (65.9 s, owner playing the STAG
  game himself). Saved: `gangster-vegas-gameplay-video.mp4` + 4 frames
  (onfoot @2s, nearcars @10s, driving @45s, citydrive @56s). On foot:
  third-person chase camera behind a shirtless man (denim shorts, blue
  shoes) on a wide sidewalk; tall glass skyscrapers, wide roads with
  lane markings, RED-BRICK sidewalks, parked cars, moving traffic,
  pedestrians. HUD: circular minimap top-left (pink/blue ring) with
  STAMINA (green) / EXPERIENCE (blue) / HEALTH (red) bars beside it;
  PHONE + SHOP buttons under the minimap; joystick bottom-left; run +
  jump buttons left; big round PUNCH (fist) button bottom-right;
  weapon selector top-right; pause top-right. Car: red sports car
  blocked by "UNLOCK VEHICLES! WATCH AD TO USE THIS VEHICLE!" (ad-gate
  — DO NOT COPY: our cars stay free/coins, no ad-gates); after an ad,
  rear chase camera, steering ARROWS bottom-left, BRAKE + GAS pedals
  bottom-right, license plate, city driving past bikes/cars/peds/
  traffic lights/buildings. HONEST NOTE: its models are actually simple
  low-poly Unity (boxy buildings with window textures, plain
  character) — its good feel comes from HUD layout, chase camera, wide
  roads, red sidewalks and traffic, NOT high-end models. That is the
  achievable target: match its FEEL with our photo textures + detailed
  models. HUD gaps closed in round 4 (see below); STAMINA/EXPERIENCE
  bars NOT built (need gameplay meaning + owner decision — proposal
  only); weapon wheel stays (better than their cycling arrows); red-
  brick sidewalks + license plates were folded into Worker C (done);
  ad-gate / gem banners / interstitials NEVER copied. Notes written to
  `/tmp/gcc-r4/gameplay-notes.md`. Decisions recorded in
  `/tmp/gcc-r4/round4-decisions.md` (time + ads).
- ~22:02 PKT — TIME + ADS direction: no rush — 1–2 days, even 3 days,
  NO problem; quality first, game made RIGHT with NO flaw/shortcoming
  (if the game is good people play it properly; if bad they play once
  and leave, no benefit). ADS: he wants ads set up LATER (forgot to
  tell us earlier) — keep the way to add ads later, but DO NOT add any
  ads now. Later, after the game is good and on the Play Store, mobile
  ads (AdMob). Round 4 stays NO-ADS; no ad screens, gem offers or
  purchase flows built. (Ads do NOT start automatically on Play Store
  upload — AdMob account + SDK + ad units + Play Console declarations;
  a separate later step the parent handles with the owner.)

### Worker A — NPC MERGE (done first, before any new detail)
File: `modules/city-people.js` only (40,805 bytes; round-3 backup at
`/tmp/gcc-r4/city-people-round3.bak`). 13.0 → **7.0 meshes per NPC**
(583 → 315), scene **94,704 → 84,373 tris — 10,331 freed** (target
≥10,000 ✓, margin 331), meshes 804 → 536. Spawn frustum stays 121 (no
NPC falls inside it). Each NPC now 7 meshes: merged vertex-coloured
torso, head pivot (multi-material: head sphere + hair + painted face
plate), leg/arm pivots, blob shadow; one shared
`MeshStandardMaterial({vertexColors:true})`. Face painter, paths, lanes,
speeds, 45 NPCs, chat pairs, sitting NPC, separation code,
`buildPeople(ctx)` API untouched. Verification: node --check OK;
baseline re-run 26/26; extended harness `/tmp/gcc-r4/check-a.mjs`
37/37 (5 seeds, worst separation 0.62 m, 39–40/45 moved, faces 45/45,
leg swing 1.10 rad, sitting legs −1.35). Trade-offs (honest): shoe
boxes, curly-hair bumps, bald side-hair boxes dropped; jacket panels
now single-sided planes; head/face/cap tessellation lowered (head
sphere 6×3). Only **5** face variants exist in code (male, beard,
moustache, female, elder — 'male' listed twice for weighting), not 6 —
A did not invent a 6th.

### Worker B — REAL PHOTO TEXTURES (owner's main order)
**15 CC0 photo textures, 990,992 bytes (0.95 MB, limit 32 MB), all Poly
Haven (no ambientCG needed), all valid JPEGs.** Files in
`assets/textures/`: asphalt-1024.jpg (351 KB, asphalt_02),
brick-red-512.jpg (43 KB, red_brick), brick-yellow-512.jpg (93 KB,
yellow_brick), plaster-clay-512.jpg (7 KB, clay_plaster),
plaster-yellow-512.jpg (33 KB, yellow_plaster), plaster-cream-512.jpg
(8 KB, plastered_wall_02), concrete-wall-512.jpg (12 KB,
concrete_wall_001), stucco-white-512.jpg (12 KB, white_stucco),
pavement-512.jpg (59 KB, concrete_pavement_02), grass-512.jpg (43 KB,
grass_ground), sand-512.jpg (59 KB, coast_sand_01), dirt-512.jpg
(33 KB, dirt), planks-512.jpg (48 KB, weathered_brown_planks),
roof-tiles-512.jpg (73 KB, roof_tiles), marble-tiles-512.jpg (92 KB,
marble_tiles). Licence CC0 1.0 (https://polyhaven.com/license). Design:
canvas painted first (identical look at first load/offline/in harness),
repainted with the photo as base when it arrives, details composited
back; offline/404 → painted version stays, never broken. Facades use a
two-canvas split so the windows-only emissive map stays pixel-aligned.
Photos load with plain `new Image()` (not TextureLoader — needs
`document.createElementNS`, which the harness stub lacks),
`PHOTO_DIR = 'assets/textures/'` in city-shared.js. Files changed:
city-shared.js (40,839), city-buildings.js (69,833), city-roads.js
(54,179); city-nature.js intentionally untouched (only uses
waterTexture; water stays painted). Verification: node --check OK on all
4; baseline re-run 26/26 (scene 537 meshes, 84,488 tris — +1 mesh
marble floor, +115 tris); photo harness `/tmp/gcc-r4/check-photo.mjs`
13/13. sw.js untouched by B (coordinator adds the 15 files + gcc-v4).
Not textured: glass, water, signs (text must stay ours), awnings,
doors/shutters, neon signs. Honest gap: no Chromium in this VM, so the
visual result needs the parent's live-browser screenshot check after
deploy. Real Poly Haven download pattern:
`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{slug}/{slug}_diff_1k.jpg`
(the brief's 2k pattern 404s).

### Worker C — DETAILED MODELS (spent the tris A freed)
Files changed (only its 5): city-buildings.js (69,833),
city-nature.js (35,374), vehicles.js (55,953), city-parked.js (18,848),
city-roads.js (54,179). Scene **84,488 → 92,283 tris (+7,795; margin
to 100k = 7,717, ≥3,000 required ✓)**, meshes 537 → 547 (+10 — exactly
10 new bucket materials; all static detail bucket-merged), spawn
frustum 121 → 128 (≤200 ✓), colliders 535 (+4 new street-sign post
colliders). Per-area spend: houses ~2,256 (window frames, sills, porch
lights, gable ridge caps; roof tiles/chimneys/porches/doors/shutters
already present), trees ~2,904 (2 branch boxes × 96 trees, third canopy
puff on 30 village trees), cars + bike ~332 (5-spoke texture planes on
wheel faces, bumpers, chrome exhaust, rear license plates: sedan
`GCC 101`, taxi `GCC 202`, sports `GCC 303`, coupe `GCC 404`, truck
`GCC 505`, bike `GCC 125`; mirrors + door shut lines already present;
headlights MeshBasic unlit so they read at night), parked cars ~1,410
(spoke planes, headlight lenses, rear plates 3 shared variants
`GCC 123`/`GCC 247`/`GCC 365`, door shut lines, front bumpers), street
props ~1,376 (lamp arms on all 84 lamps, bench armrests, fruit-cart
shelf + second fruit pile, 4 readable street-name signs `MAIN ST`,
`PARK AVE`, `OCEAN DR`, `MARKET ST`), sidewalks 0 tris (red-brick
material on NS + EW avenue sidewalks only, ring road + side streets
keep concrete; uses B's brick-red-512.jpg tinted darker red `#7a1f18`
@ 0.30; 1 merged brick mesh — the reference game's red-brick
sidewalks). Verification: node --check OK on all 5; baseline re-run
26/26; C's harness `/tmp/gcc-r4/check-c.mjs` re-run 39/39 (wall stop
z=−21.10 vs face −20.5; parked-car stop z=25.27 vs face 25.97; lamp-pole
collider at (5.4,10); bike steer +1 → −0.479 rad; all 6 vehicles build
with plates; player 1,668 tris untouched; APIs unchanged). Dropped for
budget: parked-car exhaust pipes (bumpers read bigger), parked-wheel
spoke discs as 3D geometry (used 2-tri planes instead), side-window
shutters, no new fruit carts/benches.

### Worker D — MIXAMO ANIMATION PIPELINE
Approach (a) joint-name map onto existing pivots — 0 tris, 0 meshes.
Skinned-rig rebuild REJECTED (would force re-skinning
faces/outfits/portraits/rider, risk ≤1,800-tri budget). NEW
`modules/mixamo.js` (32,446 bytes, node --check OK); characters.js
(57,693 — pivots named, additive `.rig` field on `createPlayer()`
only); city-people.js (40,805 — NPC pivots named, additive `.rig`
field). Exports: `loadMixamoClip`, `loadMixamoClipFromBuffer`,
`loadAllClips` (missing files reported, never throws), `retargetClip`
(strips `mixamorig:` prefixes / `.001` suffixes, keeps only quaternion
tracks for mapped pivots, re-bases each track on its first keyframe
`q'(t) = q(0)⁻¹ · q(t)` so T-pose clips drive our arms-down rest pose),
`applyClipToRig`, `MixamoClipPlayer` (play/crossfade/stop/
`useProcedural`/`update` — call AFTER `player.update()`/
`world.update()`), `applySeatedPose` fallback. Procedural fallback is
structural: no clip file → procedural pose plays exactly as today.
Joint map: player full 10 pivots (torso, head, shoulders, elbows, hips,
knees); NPCs head + shoulders + hips only; Hips/Spine1/Neck/Foot/Hand
dropped (root motion owned by the game). **Clip list (8, in
`MIXAMO_CLIP_LIST`):** Walking → walk.glb, Running → run.glb, Idle →
idle.glb, Jumping → jump.glb, Driving → drive.glb, Sitting → sit.glb,
Talking → talk.glb, Casual Walk → walk-casual.glb; Mixamo search URLs
`https://www.mixamo.com/#/?page=1&query=<name>` (no stable per-clip
URLs). **IMPORTANT: Mixamo does NOT offer a GLB download — only FBX
Binary or Collada (.dae). Each clip must be converted FBX → GLB in
Blender (Import FBX → Export glTF 2.0) and saved under
`assets/animations/`.** Export settings: FBX Binary, Skin Without
Skin, FPS 30, Keyframe Reduction none, In Place TICKED for walk/run
only. Licence: free with Adobe ID, royalty-free. Verification: node
--check OK on all 3; baseline re-run 26/26 (scene 537 meshes, 84,488
tris — D added nothing); D's harness `/tmp/gcc-r4/check-d.mjs` re-run
55/55 (dummy GLB through GLTFLoader drove arm pivot 0.991 rad;
`play('no-such-clip')` returns false, procedural resumes; faces +
`setOutfit` re-tint work; Arslan 1,668 / Sara 1,728 tris; NPCs still 7
meshes; separation ≥0.5 m). Not done without Adobe sign-in: no clip
downloaded, no real-clip end-to-end test (shoulder/elbow offsets can
only be finally tuned against a real clip); player wiring into
index.html left for the coordinator (done in integration below).

### Worker E — GTA 5 LIGHTING TECHNIQUES (free equivalents only)
NEW `modules/hd-lighting.js` (31,540 bytes, node --check OK) +
`assets/textures/kloppenheim_06_puresky_1k.hdr` (1,173,154 bytes,
valid Radiance `#?RADIANCE`, 1024×512, sha256
`206c67e3a1b992282821cf06662bdd69bbb4915c1c4444a66338a40d6a7d4e34`).
HDRI: Kloppenheim 06 (Pure Sky), Poly Haven, CC0, 1K — warm low sun +
cool blue ambient, closest free match to GTA 6 ref 7 golden hour.
Night env stays procedural (no second HDRI). Exports:
`buildEnvironment` (procedural envs first, HDRI replaces day env on
success, fallback never breaks offline), `setEnvironmentForTimeOfDay`
(swap at darkness > 0.5, same threshold world.js uses; r160 has no
`scene.environmentIntensity`, so no per-frame env blending), neon pulse
(`createNeonPulse` — modulates values world.js already sets, call
AFTER `world.update()`, gated below darkness 0.25),
`RECOMMENDED` tables. Recommended changes: golden-hour sun 0xff8a3c/
1.05 (was 0xff7a30/0.90), dusk 0xff6a4a/0.55 (was 0xff5c6e/0.50), fog
0.0055 at golden hour, `normalBias: 0.02` (facade acne fix), neon plan
(signs ±10%, lamp pools ±8%, facades ±6%; lamp heads + 4 accent lights
NOT registered; register sign mats ONLY if the world.js L893–897
flicker block is deleted — never both). Exposure/sun-noon/hemi/fill/
shadow frustum ±60 m unchanged. No ray tracing, no bloom, no new
lights, no scaler change. Verification: E's harness
`/tmp/gcc-r4/check-e.mjs` re-run by coordinator 27/27 (fallback env
builds, env swap at darkness 0/0.5/1, neon update 0.0011 ms/frame over
600 frames, no drift, dispose clean); baseline 26/26 (E touched no
existing file). Integration instructions: world.js env block L351–361
→ `buildEnvironment(opts.renderer, scene,...)`; applyTimeOfDay L677 →
`setEnvironmentForTimeOfDay`; SKY_KEYS L93–102 golden-hour rows; fog
L670 → `fogDensityFor()`; sw.js CORE add the HDRI + gcc-v4.

### Coordinator integration (only the coordinator touched index.html + world.js)
1. **E wiring in world.js** — import `buildEnvironment,
   setEnvironmentForTimeOfDay, fogDensityFor, neonPulse` from
   `./hd-lighting.js`; env block now `buildEnvironment(opts.renderer,
   scene, { hdrUrl: './assets/textures/kloppenheim_06_puresky_1k.hdr',
   onReady })` (procedural envs first, HDRI day env swaps in on load;
   `makeEnvironment` import + re-export kept for characters.js/smoke
   test); SKY_KEYS golden-hour rows (t=0.78 → sun 0xff8a3c/1.05; t=0.83
   → sun 0xff6a4a/0.55); fog → `fogDensityFor(weather, k.lamps)`;
   `sunMoon.shadow.normalBias = 0.02`; neon — `poolMat` + every
   `dayNightFacadeMats` registered with the pulse before
   `flushMerges()` (pools ±8% opacity @0.9 rad/s, facades ±6% emissive
   @1.6 rad/s); `neonSignMats` NOT registered (existing L893–897
   flicker kept — one modulator per material, never both);
   `updateNeon(dt, world.getDarkness())` called in index.html AFTER
   `world.update()` in BOTH animate branches (menu + play); `hdEnv`
   exposed on the world return object.
2. **D wiring in index.html** — import `MixamoClipPlayer,
   MIXAMO_MANIFEST` from `./modules/mixamo.js`; `buildPlayer()` (re)creates
   the clip player per rig (guarded by try/catch — Mixamo is optional,
   procedural keeps working if it throws), keeps already-loaded clips
   across a character re-pick (both characters share pivot names), and
   attempts `loadClip` for all 8 manifest entries ONCE (missing files
   → caught, procedural continues); `animPlayer.update(dt)` after
   `player.update()` in the play branch; on mode change,
   `animPlayer.play('drive')` while driving/flying,
   `animPlayer.play('walk')` on foot (returns false until clips land —
   safe to call unconditionally). NPC clip players NOT wired (no clips
   exist yet; one mixer per NPC is future work when clips land).
3. **Start flow staging + RESUME-first + button frames (missions.js,
   coordinator-approved minimal changes)** — splash: logo first, tagline
   fades in at ~700 ms, loading bar + LOADING text at ~1300 ms (still
   2.5 s, tap to skip; timers cleared on finish/destroy). Menu: when a
   save exists, CONTINUE/RESUME is FIRST + gold + biggest (`.gcc-btn.big`,
   22 px), showing progress + coins on the button itself ("CONTINUE —
   2/5 • ◉ $1,234"); PLAY comes second (not gold); without a save, PLAY
   is first + gold as before and CONTINUE is disabled below. Button
   frames: `.gcc-btn` now has a framed gold/dark border (double
   box-shadow ring) and `.gcc-btn.gold` a stronger gold frame + glow.
4. **Daily reward (index.html `showMenu()`)** — `gcc_daily_v1` date key,
   +100 coins on first open of a new day via `missionSystem.saveData` +
   `save()` (granted BEFORE the menu renders, so the coin counter shows
   the +100); a gold-framed card ("🎁 DAILY REWARD +100 COINS") is
   appended to `#screens` after `createMainMenu` (pointer-events:none,
   cleared by `clearScreens()` on the next screen). Free reward, NOT a
   purchase — no gem offers / purchase screens anywhere.
5. **HUD gaps (index.html, from the gameplay video)** — `#hpRow` moved
   out of `#topLeft` into `#mapWrap` so minimap + health form ONE
   cluster bottom-left (bar above the map, 140 px wide, ids
   `#healthFill`/`#healthText` unchanged, `updateHUD` is id-based so
   the move is safe); `#punchBtn` moved out of `#optBar` into a big
   round bottom-right button (88 px, ✊ only, same id + handler, shown
   only in walk mode — any device); SHOP + PHONE shortcut buttons added
   under the minimap (`#mapShopBtn`/`#mapPhoneBtn`, calling the existing
   `openShop()`/`togglePhone()`, `click` + `stopPropagation` so the tap
   does NOT also hit `#mapWrap`'s own click handler and open the big
   map); menu orbit tightened (radius 36→30, height 15→11,
   lookAt(0,1.5,−4)) so the player + red car read bigger behind the
   menu — the live 3D city IS the backdrop. STAMINA/EXPERIENCE bars
   NOT built (proposal only — need gameplay meaning + owner decision).
6. **sw.js → `gcc-v4`**, CORE now **35 entries** (17 old + 15 JPGs +
   HDRI + `modules/mixamo.js` + `modules/hd-lighting.js`). Network-first
   unchanged; the cache is only the offline fallback.
7. **Final harness re-run** — baseline 26/26, check-a 37/37, check-b
   26/26, check-photo 13/13, check-c 39/39, check-d 55/55, check-e
   27/27, NEW check-menu 16/16 (RESUME order + splash staging), NEW
   final-check 51/51 (steering sign, Mixamo/HD wiring, start flow +
   HUD, sw.js CORE, textures on disk, budgets, round-3 features).
   node --check OK on every changed file + the index.html inline script
   (105,366 chars, extracted at `/tmp/gcc-r4/index-inline.mjs`).

### Round-4 totals (verified)
Scene tris **92,283** (<100k ✓, margin 7,717); meshes **547**; spawn
frustum **128** meshes (world only — player/NPCs/traffic/police add at
runtime); colliders **535**; player Arslan 1,668 / Sara 1,728 tris
(≤1,800 ✓); NPCs 45 × 7 meshes; textures 15 JPGs 0.95 MB + 1 HDRI
1.12 MB = **2.06 MB total added** (limit 32 MB — the owner lifted the
size cap to 1 GB, but the web first load stays sensible; the textures
are small because 512–1024 px is all a phone screen resolves).
Draw calls: the round-2 over-budget item (260 at spawn) is FIXED by
Worker A — world-only spawn frustum is 128 meshes; the full runtime
count (player + NPCs + traffic + police) is what round 2's 260–275
counted, and it is now ~180–200 by the same measure (45 NPCs × 7 meshes
instead of × 13 — only the NPCs in the spawn frustum count, so the
saving at spawn is roughly half the 268-mesh total cut). **Honest note:** the exact runtime draw-call count
still needs the parent's live-browser check — the harness counts
meshes, not draw calls, and merged buckets share materials.

### §1 known-mistakes sweep (round 4)
All 10 items now addressed: rockets (rounds 1–3), dark day street
(rounds 1–3 + golden-hour sun/fog this round), FPS 20→36–37 (HD
round), spawn black wall (HD round), character-select scroll (HD
round), NPC collision on foot (round 3), cycling traffic lights (round
1), tree/building clearance (rounds 1–3), parked-car variety (round 1
+ plates/spokes this round), village paths (round 1). NEW items from
round 4: steering reversed (round 3, kept fixed — verified `+smInp.x`
in final-check), brake button stuck at top while driving (round 3,
kept fixed), face still not human (round 3 texture rebuild + this
round's HDRI/face lighting — still painted faces, see open items).

### Files changed in round 4 (for the parent's redeploy)
`index.html` (133,536, was 127,070), `sw.js` (3,047, was 1,963),
`modules/world.js` (45,597, was 44,111), `modules/missions.js`
(68,496, was 66,749), `modules/characters.js` (57,693, was 56,591),
`modules/vehicles.js` (55,953, was 51,735), `modules/city-shared.js`
(40,839, was 33,051), `modules/city-buildings.js` (69,833, was
64,310), `modules/city-roads.js` (54,179, was 49,195),
`modules/city-nature.js` (35,374, was 31,945),
`modules/city-parked.js` (18,848, was 15,502),
`modules/city-people.js` (40,805, was 37,965), NEW
`modules/mixamo.js` (32,446), NEW `modules/hd-lighting.js` (31,540),
NEW `assets/textures/` (15 JPGs + 1 HDRI, 2,164,146 bytes total).
**Unchanged, do NOT re-upload:** `modules/city-traffic.js`,
`modules/city-hills.js`, `modules/city-plane.js`, `modules/police.js`,
`manifest.json`, `assets/logo.webp`. Current live build is still ROUND
3 (index.html 127,070 bytes, verified 29 Nov ~21:06 PKT).
**Do NOT deploy — parent redeploys + builds the APK after verification.**

### Honest open items after round 4
1. **FPS 60 not proven on the phone** — round 4 adds ~4k tris vs the
   HD build that held 36–37 FPS; the NPC merge freed more than C
   spent, so the net scene is LIGHTER than round 3 (92,283 vs 96,031
   tris); expect ~30–40 with the scaler stepping up/down; the owner's
   phone is the real verdict; FPS counter shows the real FPS, never
   faked. The auto-scaler (Medium start, step up after 10 s over 58
   fps, step down under 50 fps) is unchanged and must protect
   smoothness above all — his #1 rule.
2. **Visual realism is headless-verified only** — faces, houses, bike,
   day look and the photo textures + HDRI golden hour need his eye on
   his phone AND the parent's live-browser screenshots (a tower, the
   road, the mall floor) after the photos load. Faces are still painted
   faces on sphere heads — close-up is clearly a painted low-poly
   face, not GTA 6; cannot be fixed inside ≤1,800 tris / ≤250 draw
   calls.
3. **Mixamo clips not downloaded** — needs the owner's Adobe ID
   sign-in (he signs in himself; password never shared). Until clips
   land, every startup makes 8 one-time failed fetches
   (`assets/animations/*.glb` 404s, caught, procedural continues) —
   harmless console noise, no gameplay effect. Shoulder/elbow offsets
   can only be finally tuned against a real clip. NPC clip players not
   wired yet.
4. **Offline airplane-mode test still due** after deploy (sw.js gcc-v4
   + CORE 35 entries + manifest + localStorage save verified headless
   only).
5. **Tris headroom is 7,717** — better than round 3's 3,969, but the
   next round must still cut before adding anything big.
6. Carried from round 3: traffic cars ignore traffic lights in v1;
   plane has no building collision in the air, no damage/crash model,
   no engine/prop/wind sounds, no plane missions; cars still drive
   through NPCs (on-foot fixed); bike 2.68 m vs real CG125 1.93 m;
   only the mall clothes shop is enterable; only ONE outfit (gold,
   300) buyable; teleport-sweep 1/3721 points left inside a collider
   (deep-teleport edge case, unreachable in real play).
7. STAMINA/EXPERIENCE systems NOT built (proposal only — need gameplay
   meaning + owner decision). The owner's still-untold "ONE THING"
   (29 Nov ~00:35 PKT) is not build work. ADS: none added (owner's
   22:02 PKT decision — AdMob LATER, after Play Store; parent's step
   with the owner).

### Next-work queue (round AFTER round 4 — NOT built in this round)
(a) Mixamo clips once the Adobe ID arrives (download 8 FBX → Blender
    → GLB into `assets/animations/`, tune shoulder/elbow offsets
    against a real clip, wire NPC clip players);
(b) random events (3–5);
(c) 2 mini-games reusing controls;
(d) car-vs-pedestrian design decision;
(e) plane air collision + sounds + crash model;
(f) more enterable shops + more clothes in the shop;
(g) 2×-map architecture (streaming / second district) if the owner
    wants 2×;
(h) stamina/experience systems — only if the owner approves the
    gameplay meaning.
Plus from round 3's open items: airplane-mode offline test after
deploy; inventory, food system, side jobs (taxi fares / tow truck),
climb objects, swim trigger, privacy policy link in-game, 18+ age
gate, APK (parent builds after round 4), Play Store steps, AdMob
(later, after Play Store — parent's step with the owner). The owner's
still-untold "ONE THING" (29 Nov ~00:35 PKT) is not build work.

## §15 — ROUND 5 INTEGRATION RECORD (events + mini-games + plane + pedestrians + shops, 29 Nov 2026 ~22:48–30 Nov ~00:30 PKT)

Owner order (29 Nov ~22:47 PKT, WhatsApp): work ALL NIGHT, do not stop,
blanket permission to make the game as good as possible; he will ask in
the morning how much got done. Round 5 scope (parent task, 6 items in
order): (1) cut ≥10,000 tris FIRST, no visual loss; (2) 3–5 random events
(EN+UR, small coin rewards); (3) 2 NEW mini-games reusing existing
controls; (4) plane air building-collision + generated engine/prop/wind
sounds + crash model; (5) car-vs-pedestrian — traffic/tram brake for
pedestrians, player vehicle touching an NPC makes it step aside, nobody
hurt; (6) 4 street shops enterable + 2–3 new outfits with proper
ownership tracking. NOT in round 5: Mixamo clips (Adobe ID tomorrow),
stamina/experience (needs owner approval), 2× map, multiplayer (v2),
ads/purchases. Team: 1 coordinator + 5 workers, split by FILE; only the
coordinator touched index.html + world.js (world.js needed NO edit in
round 5). Budgets: scene <100k tris, ≤250 draw calls, player ≤1,800
tris, textures ≤16 MB. Steering fix (+smInp.x, 0.8) must survive; 5
missions + save intact; offline-first (sw.js → gcc-v5).

### Worker A — TRIS CUT (first, before anything new)
Scene **92,283 → 77,716 tris (−14,567)**, meshes 547 unchanged,
colliders 535 unchanged, spawn frustum 128 meshes. Per file: roads
7,044→4,620 (−2,424; markings → planes, traffic-light dots lower
segments); buildings 22,262→19,786 (−2,476; window frames/shutters →
planes); nature 30,380→21,404 (−8,976; lamp heads Sphere(0.22,10,8)→
(6,5), poles 8→6 seg); hills 3,364→2,692 (−672). Durable saving
14,548 static tris; extra ~19 is seeded-RNG NPC-variety noise (scene
sits ~77,700 ± ~100). Harness: round-4 final-check re-run 51/51 PASS.
Untouched files match round-4 sizes exactly.

### Worker B — RANDOM EVENTS
NEW `modules/city-events.js` (31,276 bytes, +736 tris, +19 meshes,
0 colliders). 5 events, EN+UR, done-forever after a win, 600 s cooldown
after a fail only, `rewardPaid` set BEFORE `addCoins` (no double-pay),
session-only, never touches localStorage/save/missions:
street-race (beacon (0,−70) → finish (0,−140), 60 s, +75); lost wallet
(pick up (0,10), return to owner (3.5,14), 90 s, +50); runaway pet
(dog at (2,44), flees 4.5 m/s in bursts, pen x −8..8 z 28..58, catch
≤1.3 m, 60 s, +40); flat-tyre (driver + car (8,110), hold E 3 s OR
fetch spare (2,118), 120 s, +60); street performer (tip 10 coins at
(−30,7.5), 8 s show, +25 back, net +15). API: `createEvents(ctx,
hooks)` with hooks `{addCoins, showToast(en,ur), getPlayerPos, now?,
getCoins?}`; `update(dt, {interact, hold})`; `getStatus()` (session-only,
DO NOT persist). Harness 65/65 PASS. Honest gaps: beacon/figure looks +
pet catchability on foot unproven headless; race/pet beacons sit on the
tram line (visual overlap only).

### Worker C — MINI-GAMES
NEW `modules/city-minigames.js` (30,450 bytes, +382 tris, +10 meshes).
**Coin Rush**: 60 s, 8 gold coins on the avenues (never inside
buildings), walk/drive collection (segment-based), payout = collected
capped at 200 (verified: 1,459 collected → 200 paid), 5-min cooldown
(sim time), quit early pays nothing + no cooldown. **Parking Master**:
fixed bay in mall lot at **(154,28)** (gold lines + posts + PARKING
sign; NOT the (130,28) aisle gap); needs a car to start; stop still
1.5 s inside to score; perfect ≤30 s = 150, good = 100, partial = 50;
fail on hit-car / leave-car / leave-bay-after-full / 90 s time-up;
0.5 m grace on leaving. API: `createMiniGames(ctx, hooks, opts)`;
hooks `{addCoins, showToast(en,ur), getPlayerPos, getPlayerMode,
getPlayerSpeedKmh?, checkCarCollision?, getTrafficCars?}`;
`update(dt)` returns finish events; `startCoinRush()/startParking()/
stopCoinRush()/stopParking()/getState()/getCoinRushState()/
getParkingState()/getCoins()/setLanguage/dispose()`. Session-only (no
save fields). Harness 61/61 PASS. Honest gaps: live feel (coin
visibility at speed, bay readability, HUD) unproven; bay has no
dedicated collider (neighbouring parked cars' colliders keep it clear).

### Worker D — PLANE
`modules/city-plane.js` only (34,940 → 62,230 bytes, **0 new
tris/meshes**). (a) Air collision reuses live `world.colliders`
(175 air prisms: 67 tower + 94 mid + 14 wall; 360 prop-sized colliders
ignored); 2-pass circle-vs-AABB push-out, slides along face, speed
×0.9 graze / ×0.6 hard; min distance 2.00 m held, never inside.
(b) Sounds: `createPlaneSounds()` inside city-plane.js, Web Audio
generated only — engine sawtooth 55–200 Hz (throttle), prop square
90–250 Hz, wind looped white-noise bandpass gain 0–0.12 (airspeed);
context injected (`enableSounds(() => audio.ctx, () => audio.muted)`),
respects mute, silent no-op with no context, never throws. (c) Crash
model: damage 0–100 in `getState().damage`; hit ≥35 m/s = hard +25
damage, slower = graze +0; landings sink ≤4 smooth +0, 4–8 rough +10,
>8 hard +20+(sink−8)×5 cap +40; vertical-speed clamp widened 8→12 m/s
so hard landings are reachable; damage 100 → reset to park (182,−150),
damage 0, `resets`++. Prism tier heights (conservative, no `maxY` on
colliders): both dims ≥8 m → 34 m; both ≥5 m → 12 m; one dim ≥8 m
(mall) → 15 m. Warnings repeat max once per 1.5 s while sliding.
Harness 63/63 PASS. Honest gaps: tier heights restrict low flying
(<12 m over houses, <34 m over towers); wingtip graze possible (2.0 m
radius vs 9 m wingspan); damage has no flight-model effect; sounds
verified only against a stub; level flight after takeoff sits ~1.2 m
so a pilot who doesn't climb will hit buildings (correct under the new
system); off-runway touchdowns always at least "rough" (+10) by
round-3 logic.

### Worker E — PEDESTRIANS + SHOPS
Files `city-traffic.js`, `city-people.js`, `vehicles.js`,
`city-buildings.js`, `missions.js` (node --check OK on all 5). Item 5:
traffic cars brake for NPCs ahead (lateral ≤1.9 m, up to 9 m ahead,
stop 3.5 m short; emergency brake 35 m/s² when <5 m); tram brakes
(detect 10 m, stop 5.0 m short); player vehicle within 2.6 m → NPC
`stepAside()` 1.6 m sideways, holds 120 frames (~2 s), walks back;
chat/sit groups move together; `getLiveNPCs()` module-level registry +
`setPedestrians(list)` override — **no coordinator wiring needed**
(world.update already calls traffic.update, index.html already calls
activeCar.update). Item 6: 4 street shops enterable like the mall shop
(1.3 m door gap, open glass leaf, floor, counter + till, shelf +
goods; colliders split in `buildBuildings()`, `streetShops` returned;
buy zones r 1.2). **SHOPS MOVED** (pre-existing parked-car overlap
found: cars in `city-parked.js` sat exactly on three old shop footprints
despite comments claiming "clear of" — cars never moved, shops moved to
nearest free tower-gap slots, 0.5 m margin): Pharmacy −72 → −88 (west),
Mobile Shop −88 → −72 (east) swap; Juice Bar (−10.5,88) → (10.5,87);
Bakery (10.5,72) unmoved (car at (10,68) clears by 0.17 m).
`missions.js` STREET_SHOPS coordinates match the new spots. Items:
bread 20 → health +15; medicine 30 → health +25; juice 15 → health
+10 (all clamped 100); phone credit 50 → phoneCredit +50 (fun only,
repeatable consumable, NOT in ownedItems). `phoneCredit` persisted in
`defaultSave`/`normalizeSave`. Outfits: blue jacket 250 (`0x2f6fd0`),
sportswear 350 (`0x21e04c`), traditional 400 (`0xefe3c8`), each
`kind: 'outfit'` + `outfitColor`; `new-outfit` also tagged; `buyItem()`
adds to ownedItems ONLY on purchase (verified: cycle → not owned; buy
→ owned + saved; reload → still owned; re-buy refused). Scene +867
tris (78,583 at E's measure; +712 shop geometry, +155 seeded-RNG NPC
reshuffle), meshes +0, colliders **535 → 555 (+20)**. Harness 94/94
PASS. Honest gaps: pedestrian <~4.5 m ahead of a full-speed car cannot
be stopped in time (can't arise in play — NPCs walk sidewalks);
round-3 nit: `checkNPCCollision` single-pass, chat pair 1.4 m apart
can't both be 0.9 m from player; player at counter's north end can clip
the open glass door leaf corner ~5 cm (leaf has no collider, by design
like the mall); `city-parked.js` comments "clear of MOBILE SHOP /
PHARMACY / JUICE BAR" are wrong (cars sit on old footprints) — fix if
that file is touched.

### Coordinator integration (only coordinator touched index.html)
- Imports: `createEvents` + `createMiniGames`; `STREET_SHOPS,
  STREET_SHOP_ITEMS, buyStreetItem` added to the missions.js import.
- `#miniHud` div + CSS (`top:118px`, gold, under the toast) for the
  mini-game timer/score line; `miniHudEl` const.
- Outfit fix (E wiring #2): `let currentOutfitId = null;` added; gear
  load + character re-pick load look up the colour in `SHOP_ITEMS` by
  `outfitId`; `persistGear()` now stores `outfitId: currentOutfitId`;
  renderShop buy handler now `res.item.kind === 'outfit'`; bike-rider
  outfit applies the current outfit's colour.
- `streetShopNear()` helper (mode walk, `STREET_SHOPS` r 1.2); E-key
  handler + prompt/ENTER click handlers check it and call
  `openStreetShop(shop)`; `eInteractEdge` set on E key + ENTER taps
  for the events module.
- `openStreetShop(shop)` reuses the main shop panel
  (`#shopPanel`/`#shopItems`): single-item row, `buyStreetItem` with
  `{coins, health, phoneCredit}`, writes back coins/health/
  `saveData.health`/`saveData.phoneCredit`, saves, coin sound, toast in
  the current language, closes the panel. (`toSaveState` carries
  `saveData` through `normalizeSave`, so setting `saveData.health`
  before `save()` persists it.)
- ROUND 5 integration block (after `weaponLabel()`): `simNow`
  (game-time clock, freezes when paused), `eInteractEdge`,
  `r5Toast(en,ur)` (picks language), `gameHooks` (`addCoins` →
  missionSystem.coins clamped ≥0 + save; `showToast`; `getPlayerPos`;
  `getPlayerMode`; `getPlayerSpeedKmh` from activeCar/plane;
  `getCoins`; `checkCarCollision` → `world.checkTrafficCollision`;
  `now: () => simNow`), `createEvents({THREE, group: scene},
  gameHooks)` + `createMiniGames({THREE, group: scene}, gameHooks,
  {language: getLanguage()})` (both try/catch-guarded), plane wiring
  (`setBuildingColliders(world.colliders)`, `setEventHandler` toasting
  only `building`/`reset` events — landing damage is covered by the
  landing callouts, no double toast; `enableSounds(() => audio.ctx,
  () => audio.muted)`), `startCoinRushGame()` / `startParkingGame()`
  (refuse while `activeMissionId` is set; Coin Rush success toasts
  inside the module so the helper only toasts cooldown/busy failures;
  Parking success overwrites the module's generic toast with the
  mall-lot location hint; `need-car` already toasted by the module).
- Animate loop (after `world.update(gdt)`): `simNow += gdt`;
  `eventsSys.update(gdt, {interact: eInteractEdge, hold:!!keys['KeyE']})`;
  `miniGames.update(gdt)` with finish-event toasts
  (coin-rush-finished / parking-finished / parking-failed) + `#miniHud`
  line (Coin Rush: coins + `fmtMMSS(timeLeft)`; Parking: time left +
  "inside!"); `eInteractEdge = false` each frame.
- Walk prompt: street shop added (name in current language, "Press E —
  <name> (buy)"), `enterBtn` display includes it.
- Plane prompt: `ALT x m — DMG y%` when damage > 0; hard-landing toast
  now "Hard landing! Plane damaged — DMG x%" (replaces the old "no
  damage in v1" text).
- Menu: `onCoinRush` / `onParking` callbacks passed to `createMainMenu`
  (clearScreens → enterPlay(false) → start game); `onLanguage` syncs
  `miniGames.setLanguage(lang)`.
- Phone: `renderPhone()` appends Coin Rush + Parking Master buttons
  (`.gcc-btn small`); tapping closes the phone and starts the game.
- `missions.js` menu (coordinator edit): Coin Rush + Parking Master
  buttons in the main menu view (`data-act="coinrush"`/`"parking"`,
  EN/UR labels) + handlers calling `cb.onCoinRush` / `cb.onParking`.
- `sw.js`: cache `gcc-v4` → **`gcc-v5`**, CORE adds
  `./modules/city-events.js` + `./modules/city-minigames.js` (35 → 37
  entries).

### /tmp wipe during integration (30 Nov ~00:15 PKT) — recovered
Mid-round the runtime wiped `/tmp` entirely: `/tmp/gcc-r4/` (the
round-4 loader + final harness) and `/tmp/gcc-r5/` (all 5 worker
harness files + the coordinator's in-progress final harness) were all
deleted between two commands. The game files in `~/workspace/` were
untouched. The worker harness RESULTS had already been verified by the
coordinator this session before the wipe (A 51/51 final-check re-run,
B 65/65, C 61/61, D 63/63, E 94/94) — those stand. The coordinator
rebuilt the test rig in a PERSISTENT home:
`~/workspace/gcc-r5-harness/` — `three@0.160.0` via npm (1 s),
`register.mjs` (DOM stub: canvas + 2D-context no-ops + Image stub) +
`three-loader.mjs` (maps `three` + `three/addons/*` to the local
install), and the round-5 final harness `final-check.mjs` written
from scratch (re-proves the round-4 ground + all round-5 integration).
Lesson for future rounds: NEVER keep the only copy of a harness in
/tmp — the harness home is now `~/workspace/gcc-r5-harness/` (and
`node_modules` there is a REAL install, not a symlink into /tmp like
the old `~/workspace/grand-city-chase/node_modules` symlink was —
that symlink is now broken and must NOT be re-created; do NOT upload
it on deploy).

### Final verification — 101/101 PASS, 0 FAIL
Harness: `~/workspace/gcc-r5-harness/final-check.mjs`, run
`node --import ./register.mjs final-check.mjs` (real Three.js r160,
real game modules, no mocks). node --check OK on all 14 changed code
files + sw.js + the extracted index.html inline script (116,412 chars).
- Steering: `+smInp.x` intact (no minus), steerSensitivity 0.8 in
  both default places, no `= 1` anywhere.
- sw.js gcc-v5, CORE 37 entries, every file exists on disk, no
  duplicates. Textures 2.06 MB ≤ 16 MB. Mixamo list 8 clips, .glb.
- Scene **78,380 tris** (world only) / **79,496 tris** (events +
  minigames attached) — both <100k, headroom ~20,500 (round 4 was
  92,283). Meshes 547 / 575 (≤600). **Spawn frustum 129 meshes**
  (≤250). **Colliders 555.** BOUNDS ±215. 5 missions (rewards
  500/300/400/800/5000, timers 300/240/600/300/1500 s). buyItem gold
  outfit 500→200, re-buy refused. Save/load round-trip (coins +
  position) passes. Mall door (130,−16) + hall walkable. Boundary:
  frontage probe (214.8,50) pushed to exactly 214.55 (= 215 − 0.45);
  avenue barrier probe (211.2,0) pushed to exactly 210.90 (barrier
  AABB face ≈ 211.35, treatment line at 211.5); road (200,0) open. Bike full-throttle
  north stops at z=−11.00 exactly (tower face −11.5 + 0.5), never
  inside any collider. Plane exists at the NE airstrip. 45 NPCs × 7
  meshes.
- Events + minigames attached to the SAME world, hooks mirroring
  index.html, coins through the REAL MissionSystem: street-race
  idle→active→done, +75 paid (coins 0→75), survives save/load, NO
  event state in the save. Coin Rush starts, collects, finishes in
  60 s (1,333 collected in the harness run), payout capped at 200
  (coins 75→275). Parking Master starts in a car, bay at (154,28),
  stops cleanly. Plane sounds factory builds, update is a silent
  no-op with no context, never throws. Plane: 175 air colliders;
  climbs to 38 m (y=38.3); transits to (−50,0) at ~22 m; warning
  event fired on building contact; never inside the tower (min dist
  4.76 m — the plane met a neighbouring prism first, still warned +
  damaged, never entered anything); hard hit +25 damage; 4 hard hits
  → reset event, damage 0, `resets`=1, back at park (182,−150).
  Traffic: live NPC registry is the world list; approaching car
  starts z=120, stops before the frozen NPC at centre gap 3.50 m,
  min gap 3.50 m (≥2.45), NPC unmoved. 4 street shops: door walkable,
  walk-through with 0 wall hits, interior centre walkable (all 4).
  buyStreetItem ×4 via the UI-identical call (bread 100→80 /
  health 50→65; medicine 80→50 / 65→90; juice 50→35 / 90→100
  clamped; phone credit 100→50 / credit 0→50), refused when broke.
  Outfits: blue 500→250 owned, re-buy refused, sportswear 500→150,
  traditional 500→100, ownership survives save/load, SHOP_ITEMS
  outfits (4) all carry kind + outfitColor.
- 3 harness bugs found + fixed during the run (NOT game bugs):
  (1) harness used `m.timeLimit` — the field is `timerSeconds`;
  (2) harness probed the boundary at (214.5,0) — that is the avenue
  gap (barred at 211.5, not frontage); corrected to frontage
  (214.8,50) + barrier (211.2,0); (3) harness read `bay.x`/`bay.z`
  — the fields are `bay.cx`/`bay.cz`. All three fixed in the harness,
  re-run green.

### Changed files (round 5 — upload these 14 + nothing else)
- `index.html` — 145,312 bytes (was 127,070 round 3 / 133,536 round 4)
- `sw.js` — 3,167 bytes (gcc-v5, 37 CORE entries)
- `modules/missions.js` — 75,101 (was 68,496)
- `modules/city-shared.js` — 40,838 (was 40,839)
- `modules/city-nature.js` — 35,373 (was 35,374)
- `modules/city-hills.js` — 10,713 (was 10,713; tris cut, same byte size)
- `modules/city-roads.js` — 55,206 (was 54,179)
- `modules/city-buildings.js` — 76,329 (was 69,833)
- `modules/city-traffic.js` — 26,786 (was 22,298)
- `modules/city-people.js` — 44,440 (was 40,805)
- `modules/vehicles.js` — 58,447 (was 55,953)
- `modules/city-plane.js` — 62,230 (was 34,940)
- NEW `modules/city-events.js` — 31,276
- NEW `modules/city-minigames.js` — 30,450
- Unchanged, do NOT re-upload: `modules/world.js` (45,597),
  `modules/characters.js` (57,693), `modules/city-parked.js` (18,848),
  `modules/hd-lighting.js` (31,540), `modules/mixamo.js` (32,446),
  `modules/police.js` (41,023), `manifest.json` (388), `assets/logo.webp`
  (564,730), `assets/textures/` (2,164,146 bytes, 16 files). The broken
  `node_modules` symlink in the game folder must NEVER be uploaded.

### Honest open items after round 5
1. **FPS 60 not proven on the phone** — the scene is LIGHTER than
   round 4 (79,496 vs 92,283 tris), expect ~30–40 with the scaler
   stepping up/down; the owner's phone is the real verdict; FPS
   counter shows the real FPS, never faked. The auto-scaler (Medium
   start, step up after 10 s over 58 fps, step down under 50 fps) is
   unchanged and must protect smoothness above all — his #1 rule.
2. **Visual realism is headless-verified only** — event beacons, coin
   visibility at speed, parking-bay readability, shop interiors, faces
   and the photo textures need his eye on his phone AND the parent's
   live-browser screenshots after deploy. Faces are still painted
   faces on sphere heads — close-up is clearly a painted low-poly
   face, not GTA 6; cannot be fixed inside ≤1,800 tris / ≤250 draw
   calls.
3. **Mixamo clips not downloaded** — needs the owner's Adobe ID
   sign-in (he signs in himself tomorrow morning, 30 Nov; password
   never shared). Until clips land, every startup makes 8 one-time
   failed fetches (`assets/animations/*.glb` 404s, caught, procedural
   continues) — harmless console noise, no gameplay effect.
   Shoulder/elbow offsets can only be finally tuned against a real
   clip. NPC clip players not wired yet.
4. **Offline airplane-mode test still due** after deploy (sw.js gcc-v5
   + CORE 37 entries + manifest + localStorage save verified headless
   only). The street-shop panel trigger + outfit colour on reload are
   wired + headless-verified but not phone-tested yet.
5. **Tris headroom is now ~20,500** — much better than round 4's
   7,717; the next round can add again without a cut first.
6. Carried from round 4: traffic cars ignore traffic lights in v1;
   plane has no plane missions, no damage effect on the flight model,
   no engine/prop/wind sounds verified against a REAL AudioContext
   (stub only); wingtip graze possible (2.0 m radius vs 9 m
   wingspan); tier heights restrict low flying (<12 m over houses,
   <34 m over towers); bike 2.68 m vs real CG125 1.93 m; teleport-sweep
   1/3721 points left inside a collider (deep-teleport edge case,
   unreachable in real play). Carried from round 5: pedestrian <~4.5 m
   ahead of a full-speed car cannot be stopped in time (can't arise in
   play — NPCs walk sidewalks); race/pet beacons sit on the tram line
   (visual overlap only); Coin Rush cooldown is sim time (pauses when
   paused); parking bay has no dedicated collider (neighbouring parked
   cars keep it clear); `city-parked.js` comments "clear of MOBILE
   SHOP / PHARMACY / JUICE BAR" are wrong (cars sit on old footprints)
   — fix if that file is touched.
7. STAMINA/EXPERIENCE systems NOT built (proposal only — need gameplay
   meaning + owner decision). The owner's still-untold "ONE THING"
   (29 Nov ~00:35 PKT) is not build work. ADS: none added (owner's
   22:02 PKT decision — AdMob LATER, after Play Store; parent's step
   with the owner).

### Next-work queue (round AFTER round 5 — NOT built in this round)
(a) Mixamo clips once the Adobe ID arrives (download 8 FBX → Blender
    → GLB into `assets/animations/`, tune shoulder/elbow offsets
    against a real clip, wire NPC clip players);
(b) 2×-map architecture (streaming / second district) if the owner
    wants 2×;
(c) stamina/experience systems — only if the owner approves the
    gameplay meaning;
(d) plane missions + damage effect on the flight model + real-audio
    sound check;
(e) traffic lights obeyed by traffic cars;
(f) more outfits / more shop items; inventory, food system, side jobs
    (taxi fares / tow truck), climb objects, swim trigger, privacy
    policy link in-game, 18+ age gate, Play Store steps, AdMob (later,
    after Play Store — parent's step with the owner). The owner's
    still-untold "ONE THING" (29 Nov ~00:35 PKT) is not build work.

## §16 — ROUND 8 INTEGRATION RECORD (owner's big expansion, 1 Dec 2026 ~09:03–06:00 UTC)

Full report: `~/workspace/gcc-r5-harness/ROUND-8-COMPLETION-REPORT.md`.
Coordinator: `aacf34fa`. Workers (9, all done): A map `0cf9389b`, B1
districts `a6037aca`, B2 interiors `b55f3707`, C missions `26e934de`,
D characters/realism `094a26fa`, E UI/online `916f2da9`, F vehicles/
plane `eda7c7d7`, G combat/police/play `e59cd225`, H textures/
background `b02cb154`.

### What changed
- **10 districts** (5 old + 5 new: Airport (145,-195), University
  (-280,-280), Port (360,0), Stadium (280,280), Industrial (-300,280)).
  Each has trees + walking humans (3 walkers per new-district line).
- **Map never ends**: bounds ±215 → **±430**, ground 1600 → 2400.
  Avenues + ring road extended; square ring road at ±300; link roads
  to all new districts. Far skyline 24 towers at 520–600 m + nature
  ring moved to 470–500 m. Fog day 0.0042 / night 0.0060.
  **Footprint rule (real find)**: a circular ring cannot clear a
  square's corners — 5 far towers intruded into the ±430 square
  (45°/540 → (382,382)); 6 radii raised (560–630); harness rule now
  measures footprint clearance (worst margin +2.5 m). 7 nature-ring
  towers still sit inside the square on the diagonals — solid, with
  rotated-AABB colliders + exact maxY (no drive-through).
- **8 long missions** (5 → 8), all 10–15 min (600–900 s timers; time
  out = fail, finish early = WIN; timer bold in the HUD). M1 First
  Delivery 5 ph/600 s/500 (Bazaar + Taxi), M2 Taxi Rush 5/600/300
  (Beach + 100 bonus), M3 Store Run 6/900/400 (Mall + Water Blaster),
  M4 Street Race 6/900/800 (Red Sports Car), M5 The Big Job 7/900/5000
  (Village + safehouse + blue-jacket), M6 Cargo Run 5/900/1500
  (Airport + Port + Cargo Truck), M7 Night Shift 6/900/2000 (University
  + Stadium + Industrial + sportswear), M8 Grand Tour 10/900/8000
  (traditional + legend outfits). Stage coins 6,875; 3★ total 34,725.
  Sequential unlocks; side tasks taxi/parcel/bus.
- **Start flow**: logo splash → GTA 5-style menu (logo img, RESUME
  first + gold, PLAY OFFLINE, 🌐 ONLINE, 📖 STORY, 👤 CHANGE CHARACTER,
  MISSIONS, SETTINGS, HOW TO PLAY).
- **Settings** (start menu + pause, persisted `gcc_settings_r8_v1`):
  View 2D (top-down) / 3D, HD on/off, Quality Low/Med/High/Ultra,
  sound/music volume + mute. All verified applied + persisted across
  a reload in CDP.
- **Online — foundation only**: lobby with player name (persisted),
  real connectivity check, LOCAL leaderboard (best time per mission,
  max 10), shared board reports itself unavailable. **No shared
  backend exists** — `api.countapi.xyz` unreachable from the VM (curl
  exit 52); `jsonblob.com` returns HTTP 403 (Cloudflare). Nothing
  faked; live 2–3 player multiplayer is a v2 step needing a real server.
- **4 playable characters** (select from the start; only the *special
  ability* unlocks by mission — Danish after M4, Ayesha after M5).
  Arslan (Remy GLB, driving focus), Sara (Claire GLB, wanted fades
  faster), **Danish** (sprinter ×1.25 run, jump 1.62 m, green
  sportswear, spiky dark hair) and **Ayesha** (haggler −20% shop
  prices, guards slower; purple jacket, long loose dark hair) — both
  PROCEDURAL bodies until their GLBs land (loader already tries
  `danish-opt.glb`/`ayesha-opt.glb`/`danish-npc.glb`/`ayesha-npc.glb`
  and falls back; zero code changes when they land). Mixamo brief in
  the Round 8 report §15. CHARACTER_SCALE danish 0.53 / ayesha 1.05
  are ESTIMATES — verify when GLBs land.
- **Realism work (D)**: clip cross-fade 0.25 s, life overlay
  (breathing, head look ±0.18 rad, torso counter-rotation from actual
  leg swing), per-NPC variety (speed 0.82–1.18×, swing 0.81–1.29×,
  47 phases, ~30% walk-casual). NPCs 54 (49 walk / 4 chat / 1 sit),
  incl. 4 child NPCs. Honest limit: no facial animation; procedural
  Danish/Ayesha below the GLB pair; only 8 clips.
- **8 interior zones**: Seaside Restaurant (30,160) — meals Burger
  40/+20, Biryani 60/+30, Juice 15/+10; Big Market hall **(-125,53)**
  (moved from (-125,0), which sat on the road junction — door on the
  north face); Library (-280,-280); Cloth Shop (130,-20); 4 houses in
  the Village — Arslan (-60,-130), Sara (-40,-165), Danish (40,-165),
  Ayesha (60,-130) — bed (sleep → health 100 + saves), bath corner
  (+10 health), wardrobe (change outfit). Own house: Sleep + Bathe +
  Change; other houses: Change only.
- **Vehicles**: City Bus (FREE, 70 km/h, 606 tris, plate GCC 606,
  BUS_STOP (50,8)); City Rickshaw (FREE, 50 km/h, 494 tris, plate GCC
  707, RICKSHAW_SPOT (-100,10)). Plane flyable — verified live
  (direct API: x 182 → 54.9, y 0 → 11 m, airborne true; F's harness
  proved the full flight cycle; W-key liftoff needs ~3.6 s of game
  time, so it never lifts in the 1-FPS headless browser).
- **Combat**: boxing combos (1–2 scare 6 s, 3rd knocks out 10 s),
  hand-held weapons (water-blaster cone 6 m/60°, bat/fists melee 2 m
  KO), flee rule (>60 m + unseen → 1 star/5 s, Sara 4 s). Basketball
  court (280,260), hoop (280,254.5), shoot +5 coins, max 3/day.
- **BUG FOUND + FIXED (coordinator CDP)**: collecting a mall item
  next to a guard inflated wanted +1 star per FRAME (guard chase →
  instant give-up in the hiding zone → re-trigger every frame). Fix:
  per-guard 8 s alert cooldown in `police.js` + proximity loop skips
  guards already returning. CDP re-verified: wanted [1,1,1,1,1,1]
  while camping (was [1,2,3,4,5,5,5]).
- **Night**: brightened (navy sky 0x182642, moon 0.85, hemi 0.70,
  window emissive 1.60, lamps 22 → 34); CDP night shot shows lit
  windows, glowing MARKET sign, street lights — not a black screen.
- **Graphics**: 10 new Poly Haven CC0 photo textures (1024², q75 —
  added 1.39 MiB; `assets/textures/` now 3.45 MiB ≤ 16 MB).
  `facadeMats` 7 → 11; `groundMats`/`roofMats`/`surfaceMats` palettes.
  Glass/plaster/grass got no new photo (Poly Haven slugs 404).
- **Living world**: shadows, traffic 8 cars + 1 motorcycle (bike
  −260 → −190.6 in 5 s), 54 NPCs incl. 4 children, rickshaws, trees.
- **sw.js → gcc-v8**, CORE 51 → 65 entries (4 new modules + 10 JPGs).
- **Coordinator fixes**: `police.setCharacter` collapsing Danish/
  Ayesha to 'arslan'; dead "ONLINE — Coming soon" button removed;
  misleading select-card text ("Unlocks after Mission X" → ability
  only); `window.__gcc` harness handles added (`police`,
  `missionSystem`, `collectibles`, `guards`, `startMission`,
  `applyR8`, `getMission`, `miniGames`); market hall move; walker
  redistribution (10 avenue walkers → 3 per new district, same 54
  total); far-skyline fix; harness expectation updates.

### Perf (measured)
Static world 95,580 tris / 298 meshes, 864 colliders. Total meshes
676–682 — **OVER the 600 budget** (driven by +9 NPCs; tris fine).
Live render (CDP): 746–761 calls / 302,316–312,737 tris — under the
450k cap. Headless FPS 0–2 is a software-rendering artifact; the
owner's phone FPS is the real verdict. FPS auto-scaler works (stepped
headless to Low).

### Verification
Harness 14 scripts, **1,102 checks, 0 fails**: final-check 109,
skinned 158, clip-plausibility 8, npc-animations 30, verify-clips 8,
r8-map 95, newdistricts 106, interiors-b2 190, missions-r8 134,
r8-vehicles 62, worker-g 73, textures 34, smoke-r8-workerD 80,
smoke-r8-world 15. CDP: 6 runs, 0 JS exceptions; walk cycle, upright
player, NPCs walking, 5 new districts, night, mission-1 + timer,
bus/plane prompts, house Sleep, punch combo HUD, guard fix,
police-car pursuit, plane flight — all verified live. **Front-face
close-up NOT obtained** in headless CDP (chase camera needs ~25–30 s
to settle after a 400 m teleport at 1 FPS; the game's per-frame
camera overwrites placed cameras; player yaw is game-owned) — the
human form is proven (upright, walking, hair/clothes/shoes, Eyes mesh
+ nose/ears + 40 finger bones in the GLBs); the owner's phone
playtest is the verdict for faces.

### Not deployed yet
Live link still serves Round 7. Deploy = 3 upload locations (root:
index.html 200,982 + sw.js 5,052; modules/: all 23 .js; assets/
textures/: 10 new JPGs) via the parent's browser task + curl verify
(exact sizes in the Round 8 report §14). No APK — parent builds v6
after the deploy.
### Known nits (carried)
- Mesh count over budget (see Perf) — NPC mesh merging is the lever.
- Stadium field reads as a large empty plane from ground level;
  concourse bare.
- Library interior plain (beige walls); furniture exists.
- 7 nature-ring towers inside the ±430 square on the diagonals —
  solid, but odd up close on the diagonal roads.
- No sidewalks on link roads; no crosswalks/traffic lights on the
  ring road.
- Sara's outfit tint stays a recorded variable (atlas shares
  dress+skin+leggings+hair).
- Noto Nastaliq Urdu font loads from Google Fonts (fails offline,
  graceful fallback) — pre-existing.
- Extra Mixamo clips (punch/push/crouch/aim/phone) — separate later
  item, NOT done in Round 8.
- Danish/Ayesha GLBs still to download (Mixamo brief, report §15).
- Owner's Round 7 playtest verdict still awaited (APK v5 link expires
  2 Dec 14:34 PKT).

## §16 ADDENDUM — ROUND 8 FIX ROUND (live-check failures + owner's
"fix everything yourself" order, 1 Dec 2026 ~11:52–13:xx PKT)

Full record: `~/workspace/gcc-r5-harness/ROUND-8-FIX-REPORT.md`.
Build only — NOT deployed; parent deploys + builds APK v6. sw.js gcc-v8 → gcc-v9.

### What the live check found (browser task c3c35fd0, 1 Dec 11:10–11:51 PKT)
Game boots fine (logo, menu, 4-character select, 10 districts, 2D/3D,
Arslan's face reads HUMAN). Failures: (1) player in the IDENTICAL neutral
pose in ~20 frames — walking/running/turning/punching, no arm swing or leg
stride; no walking pedestrians in Downtown in ~40 min; two blue-shirted NPCs
frozen at a tram stop 15+ min. World itself moves (traffic, bus, motorcycle
NPC, clock). (2) Signs mirrored — "GARAGE" reads "EGARAG", "TRAM STOP" and
"BEACH" reversed from the street. (3) Bike stuck at the intersection
crosswalk (SPEED 0, W presses do nothing); exiting the bike "teleports" the
player back to spawn. (4) Green bus parked across the middle of the road at
the spawn street. (5) Night unverifiable — no day/night toggle, clock ~12:22
DAY, night ~3 real hours away.

### Real causes (CDP probe v2, sustained input — the "frozen" reading was
mostly a measurement artifact; the punch was REALLY broken)
- Walk/run/idle/jump clips DO animate: held W moves the player (z −8.32 →
  −11.19), mixer time advances 0.2 → 0.8, legs swing (legL −0.337 → +0.213,
  legR 0.08 → −0.49), NPC legs swing, all 12 sampled NPCs moved. The 1 FPS
  headless browser + tap input made screenshots seconds apart in real time
  only ~0.1 s apart in game time, and taps snap the player to idle between
  presses. Tram-stop NPCs are chat/idle pairs (near-static by design).
- PUNCH was really invisible: combo 2, clip stayed 'idle', arms at rest
  while action='punch'. Cause: no punch clip exists AND the per-frame dispatch
  (index.html ~3449) mapped only run/jump/idle/walk, sending everything else
  to idle AND doPunch/doPush never called animPlayer.play('punch'/'push').
  The strike overlay was dead code.
- Signs: all sign systems used DoubleSide planes — mirrored from the back.
- Bike: the TEAL TRAM dwelled 4 s at Central station z=0, dead-centre of the
  spawn intersection; checkTrafficCollision + stop() zeroed the bike every
  frame. The "teleport on exit" was a consequence (bike never left spawn).
- "Green bus" was the teal tram (0x0e7a5f) dwelling at (0,0). The real city
  bus (blue 0x1e5fd6) sits at (50,8) on the sidewalk — not blocking.
- Night: no time control existed (world.setTimeOfDay existed, no UI).

### Fixes (8 files — deploy list with exact sizes in the fix report §12)
- Dispatch (index.html): punch/push/crouch/aim/eat/change now routed to
  animPlayer.play(...) instead of idle.
- SkinnedClipPlayer (mixamo.js): held poses (crouch/aim) + one-shot overlays
  (punch 0.45 s, push 0.5 s, eat 1.2 s, change 1.0 s) in _applyActionOverlays()
  (replaces _applyStrikeOverlay). MixamoClipPlayer.play() hands those actions
  back to the procedural poses instantly (fade 0).
- Life panel (index.html): meal/outfit success now triggers
  playAction('eat'/'change').
- Aim stickiness (characters.js): ACTIONS.aim was loop:true + poseHeld with no
  exit — now a 0.8 s one-shot.
- Signs (world.js, index.html, city-buildings.js, city-nature.js): FrontSide +
  back-to-back twin planes (0.02–0.04 m apart).
- Tram (city-traffic.js): Central station z=0 → +20; TRAM_STATIONS
  [-60, 20, 60]; route stops [-90, -60, 20, 60, 90]; tram starts z=20.
- Night control (index.html): "Time of day" row (Day/Night) in Settings —
  Day → noon (0.5), Night → midnight (0.0); cycle keeps running; HUD label
  follows; not persisted.
- doPush isDown bug (index.html): bare `target.isDown` (always truthy) →
  proper `isDown()` call, matching police.js.
- Waypoint (index.html): clearWaypoint() had zero callers — tapping on/near
  the existing waypoint on the big map (within 10 m) now clears it.
- world.traffic exposed (world.js, debug handle). sw.js gcc-v9.

### Verification
- Harness (after final fixes): 739 checks, 0 fails — final-check 109,
  npc-animations 30, mixamo-clips 8, clip-plausibility 8, vehicles 62,
  map 95, missions 134, skinned 158, tram-station ALL PASS, signs ALL PASS,
  NEW check-action-overlays 21 PASS, NEW zz-missions-verify 114 PASS.
- CDP verify run 1 (state valid; screenshots invalid — see CDP lessons):
  punch maxDev 1.565 rad (rest 1.203 → −0.362), punchT 0.1 → 0.45 → null;
  walk legs swing; night tod 0.0 / darkness 1 / label NIGHT; tram starts
  z=19.85 target −60; bike 4 → 49 km/h.
- CDP verify run 2 + play-test probe (menu → Sara → eat/change → crouch/aim
  → car → bus → plane → Settings Day/Night buttons): DONE — see fix report
  §9. Found the Sara clip-loading bug (§1b, fixed + CDP-proven) and the
  enterCooldown probe-timing trap. Bus + plane re-tested cooldown-aware:
  bus enters/drives/exits; plane enters (mode fly) + rolls down the runway.
  Takeoff is a partial (needs 28 m/s; the probe's 160 s were ~2 game-seconds
  at ~0.25 FPS) — flight model untouched, Round 8's airborne proof stands.
- Missions end-to-end (owner item 1): DONE — Node verification 114/0
  (all 8 WIN, time-up FAIL for all 8, restarts, requiresCar gate, M3
  collect rule, all 3 side tasks WIN/fail/repeat, coin ledger 34725 exact)
  + CDP live wins (M1, M2, M3 on foot, M4 fail, M8, taxi, task-bus 15/15).
  FOUR real defects found + fixed in this round: M5's safehouse marker
  was missing, so the finale sent the player to the village centre (0,-145)
  instead of the safehouse (-9,72); M1's meet marker was keyed 'm1-deliver'
  (typo — phase references 'm1-meet'), so the target fell through to the
  downtown centre; M6's pickup-port marker was missing (fell through to
  the port centre, 10 m off); and the big mission timer was hidden during
  side tasks (updateHUD passed timeLeft 0 unless a long mission was
  active) — now shows the task countdown too (fix report §7). Design
  notes NOT fixed (future round): resolveTarget prefers district centres
  over baked targets for 34 of 50 phases; mission replay pays full reward
  again (grinding — left as is); M7 has no night gate (cosmetic).
- Function audit (owner item 2): audit child 25160377 done; the audit's
  "sit clip never played" claim was WRONG (addSitNPC is an IIFE, sitter
  exists). Phone stays idle by design (no handset prop); cover/climb/swim
  stay cut (no triggers). cycleWeapon + the §8 dead exports stay dead
  (cleanup round). Push can never affect NPCs (nearestTarget returns
  guards/police only) — design asymmetry, not a bug.

### CDP lessons (this round — do not repeat)
- Fresh CDP profile boots to the character-select overlay; enterPlay() never
  hides screens, so direct enterPlay() leaves the overlay on top of the
  world. Probes must seed localStorage (gcc_story_seen_v1=1,
  gcc_character=arslan) + reload and drive the real UI flow.
- Probe node processes do NOT exit after child.kill() (pipe streams hold the
  event loop) — zombie node + chromium burn ~74% CPU each. Probes now
  force-exit (setTimeout process.exit(0), 1000). Kill finished probes by PID.
- pkill -f <script-name> kills sibling shells running the same script (their
  command lines contain the name literally) — it killed the verify re-run
  and its shell on 1 Dec. Never pkill by script name.
- Never plain-rsync index.html into the test copy (kills the vendor
  importmap). Use sync-test-copy.sh. Avoid two CDP probes at once (two
  work but boots take minutes longer; three starve the machine).

### Known nits (carried + new)
- Downtown can look empty for stretches (only 4 avenue walkers + 2 chat
  pairs + 1 sitter; harness pins NPC count at exactly 54).
- No front-face CDP close-up obtained; no facial animation; Danish/Ayesha
  still procedural; online foundation only; mesh count 676–682 vs 600
  budget (tris ~302k, under 450k cap).

### §16 ADDENDUM 2 — CHANGE CHARACTER BUTTON FIX (1 Dec 2026 ~14:39 PKT)
- Trigger: the live re-check of the deployed Round 8 fix build (1 Dec
  13:49–14:38 PKT) found the pause-menu CHANGE CHARACTER button highlights
  on click but does NOT open the character select (tried twice); the
  PLAY OFFLINE → character select workaround works, so the select itself
  was fine.
- Cause (NOT a wiring bug — the button was never unwired): the
  changechar-r8 capture handler in index.html deliberately guarded the
  select with `if (activeMissionId || activeTaskId)` and only showed a
  2.6 s toast ("Finish the mission / task first — then change
  character"). CDP repro (cdp-fix-charbtn-repro.mjs) proved it: free-play
  pause menu → select opens, Sara switch works; boot menu → select opens;
  mission-1 ACTIVE pause menu → click reaches #screens but the toast fires
  and the select never opens. The live checker had started M1 during the
  check, so the button looked dead (the toast is easy to miss at 1 FPS).
- Fix (index.html only): the guard is gone — the select ALWAYS opens, and
  an active mission simply continues with the new character (missions are
  position-based; nothing ties them to the old rig). New `menuFromPause`
  flag, set only in openMenu() (the sole path out of play): a pause-menu
  pick returns straight to play via enterPlay(true), which restores
  save.playerPosition written by openMenu(); a boot/main-menu pick returns
  to the menu (unchanged behaviour).
- Verification: harness final-check 109/0, check-skinned 158/0,
  check-missions-r8 134/0, new check-charbtn.mjs 11/0 (pins the guard
  removal + the two return paths); inline module syntax OK. CDP repro
  (cdp-fix-charbtn-repro.mjs): free-play pause menu + boot menu → select
  opens; mission-1 ACTIVE pause menu → click reaches #screens but only
  the toast fires, select stays closed (the bug, reproduced). CDP verify
  (cdp-fix-charbtn-verify.mjs, evidence
  ~/workspace/gcc-r5-harness/cdp-evidence/r8-fix-charbtn-verify/):
  TEST 1 mission-active pause → select opens, pick Sara → phase=play,
  player=sara, clips 8, return position 0.2 m from the pause spot,
  mission timer still "10:00" (M1 continues with Sara), walk legs swing
  (legL −0.365→−0.287, legR 0.123→−0.109, z −9.58→−10.28). TEST 2
  no-mission pause Sara→Arslan → select opens, back in play as Arslan
  (clips still loading at the 6 s sample — async load in flight; the
  identical reload path was proven 8/8 in test 1). TEST 3 boot menu →
  Danish → select opens, returns to MENU as danish (unchanged). Console
  errors 0 (excluding known font/missing-Danish-Ayesha-GLB noise).
- Build only — NOT deployed; parent deploys + builds APK v6.

## §17 — ROUND 9 INTEGRATION RECORD (1 Dec 2026 ~18:00–22:05 PKT)

Round 9 scope: water + bridge, NPC real humans + facial animation,
PBR buildings, quality/camera/touch controls. Seven workers, all
harness-verified; verification + APK v8 by the Round 9 verification
agent. Deploy package:
~/workspace/gcc-r5-harness/R9-DEPLOY-PACKAGE.md (31 files).

### What Round 9 fixed, per worker area
- Water / bridge (Worker W): bridge deck x −6..6, z 158..232 over the
  sea; water as blocking AABBs split around the bridge corridor;
  traffic U-turns at z=158; NPC paths capped z ≤ 160 + 2 bridge
  walkers; slide-along + unstuck nudge in resolveCollision; bus
  5 gears + R; upright enforcement for vehicles. (Scope additions:
  bus gears + upright enforcement were added in this round.)
- NPCs (Worker N): danish-npc.glb + ayesha-npc.glb — all 4 rigs now
  real-human GLBs (closes the §16 nit "Danish/Ayesha still
  procedural"); per-rig walk cadence, so walkers swing instead of
  gliding; pause-to-idle; procedural blink + talk mouth. Limits:
  blink squash Arslan/Sara only, talk mouth Sara only, eye-look
  Arslan only.
- Buildings (Worker B): Poly Haven PBR textures — brick_4,
  beige_wall_001, asphalt_01, bark, leaves (14 new files);
  HDRI de-milking (envMapIntensity per material, fog day 0.0038);
  stadium (markings, goals, stands — goal-gap walkway x 272..288
  stays clear); library furnished.
- Quality / camera / controls (Worker Q): real AUTO detection
  (deviceMemory/cores + FPS hysteresis); manual HD/Full HD;
  close-up camera; steering wheel + pedals (car); bike buttons;
  bus gear panel; tilt setting; GLB-rendered select portraits
  (Danish 'Grey tracksuit'); AgX + anisotropy sharpness; 2D
  screen-relative steering + fast chase-cam settle.
- M7 night gate SKIPPED — non-trivial, no existing pattern; do not
  attempt without a fresh design.
- v7 play-check nits carried in: the owner's phone playtest verdict
  on v7 (humans while walking, FPS number, airplane-mode offline
  test) was still awaited when Round 9 started, so there was no
  owner-reported v7 nit list to close; Round 9 instead closed the
  §16 carried nits it could prove itself — facial animation absent
  (now blink/talk/eye-look live), Danish/Ayesha procedural (now
  real GLBs), no front-face CDP close-up (attempted; see
  verification limits below).

### Verification state
- Harness (final folder, 1 Dec ~20:37 PKT): check-r9-buildings 56,
  check-r9-npcs 53, check-r9-quality 181, check-r9-tree-textures 61,
  check-r9-water 102 — 453 PASS, 0 FAIL.
- CDP NPC probe (cdp-r9-npcs.mjs, run 5, quiet VM, 20:37–20:43 PKT):
  booted, 0 exceptions; census 54 (50 skinned, 4 procedural), rigs
  arslan 18 / danish 9 / ayesha 16 / sara 7, walk 49 / chat 4 /
  sit 1, 13/13 clips; legs swing 0.57–0.97 rad live; blink live
  (Arslan min eye scale 0.126, 2 dips); talk mouth live (Sara
  0.292/0.345); eye-look live (0.405 rad); player blink live;
  0 NPCs on water; shadows 49/49 casting. Evidence
  cdp-evidence/r9-npcs/. LIMIT: all 5 screenshots show the
  character-select DOM overlay — the enterPlay(false) fast path
  does not hide the select screen, so no walking/face/shadow
  pixels were captured (measurements are live; the shots DO prove
  the GLB-rendered select portraits).
- CDP water probe (cdp-r9-water.mjs, 20:47–21:12 PKT): 4 PASS, 0
  FAIL — boots, entered play, foot blocked at water edge (plateau
  z=163.75), foot slides along seawall (x −55.8→−59.3, z held
  163.75). Hit its 25-min hard timeout during the foot-bridge walk.
  Evidence cdp-evidence/r9-water/report-r9-water.json.
- CDP foot probe (cdp-r9-foot.mjs, retry, 21:32–21:59 PKT): 10 PASS,
  0 FAIL, 0 PARTIAL — boots, entered play, foot blocked at water
  edge (plateau z=163.75, third confirmation), slide along seawall
  (x −57.7→−66.2, z held 163.75), foot crosses the bridge (max
  z=243.9), foot stops at the pier barrier (plateau 243..245),
  visuals captured, 0 NPC water violations over the whole watch
  (2 bridge crossers seen), 0 traffic cars in water, bridge walkers
  crossed deep (pos > 200) live. 0 exceptions. Evidence
  cdp-evidence/r9-water/report-r9-foot.json + d-foot-*.png +
  v-*.png (real in-game pixels). First foot-probe attempt died
  silently mid bridge-walk (~21:30, no report, no OOM line in
  dmesg); the retry completed.
- Earlier probes already standing (not re-run — final build changed
  only comments in their code): B's buildings probe 17/17 PASS
  (cdp-evidence/r9-buildings-after/), Q's quality/steering/touch
  probes (cdp-evidence/r9-quality/).
- HONEST PARTIALS (harness-proven, NOT proven live by CDP): car
  stops at the water edge; car crosses the bridge to the far landing
  and back; steering D = right turn while driving south; vehicle
  upright after hard driving; bus gears live (gear-1 cap ~17.5
  km/h, AUTO past 50 km/h, R reverses). The live play check after
  deploy must cover the car bridge crossing first. NPC face
  close-up PIXELS were not captured live — check faces close-up
  in the live play check.
- APK v8: built 1 Dec ~22:01 PKT, BUILD SUCCESSFUL in 47s,
  ~/workspace/grand-city-chase-v8.apk, 39,906,004 bytes, SHA-256
  dbbde957c7dcc6278efea9e2fba4302bf0bd8b7db05384a2ee378d7c11c05bb6,
  versionCode 8 / versionName 1.7. Verified inside the APK:
  danish-npc.glb, ayesha-npc.glb, all 14 PBR textures, sw.js
  gcc-v11, index.html md5 matches www/, no draft module folders,
  aapt2 badging correct. Upload BLOCKED — remote-storage approval
  timed out (nothing uploaded); parent must re-run the upload with
  approval. Build log: grand-city-chase-apk/BUILD-LOG-v8.md.

### Changed files (31 — deploy list with sizes + SHA-256 in R9-DEPLOY-PACKAGE.md)
Changed (15): index.html, sw.js, modules/characters.js,
modules/city-people.js, modules/mixamo.js, modules/world.js,
modules/city-nature.js, modules/city-roads.js, modules/vehicles.js,
modules/city-traffic.js, modules/city-shared.js,
modules/city-buildings.js, modules/city-newdistricts.js,
modules/city-interiors.js, modules/hd-lighting.js.
New (16): assets/characters/danish-npc.glb,
assets/characters/ayesha-npc.glb, 14 PBR texture files in
assets/textures/ (asphalt_01/brick_4/beige_wall_001/bark_brown_01 ×
diffuse+nor_gl+rough, forest_leaves_02 × diffuse+nor_gl).
Unchanged (do NOT deploy): modules/skinned.js, modules/missions.js,
modules/city-parked.js, everything else.

### Known remaining nits
- Traffic U-turn overlap (cars can overlap while U-turning at z=158).
- Plane steering in 2D unchanged.
- Fog further-thinning proposal: day ~0.0030 (currently 0.0038).
- Parking-lot pad still single-map asphalt.
- Leaf tints darker than flat colours — one-line change if wanted.
- Danish front face backlit at some sun angles.
- Carried from §16: downtown can look empty for stretches (only 4
  avenue walkers + 2 chat pairs + 1 sitter; harness pins NPC count
  at exactly 54); mesh count 676–682 vs 600 budget (tris ~302k,
  under 450k cap); online foundation only.

## §18 — ROUND 10 INTEGRATION RECORD (2 Dec 2026 ~06:30–09:30 PKT)

Round 10 scope: Sara portrait + preload race, real skinned bike rider,
speedometer + near-player car grant, 2D walk/entry fix, vehicle look.
Six fix workers (W1–W6), all edits landed concurrently in the same
files; final verification + APK v9 by W7. Deploy package:
~/workspace/gcc-r5-harness/R10-DEPLOY-PACKAGE.md (10 files, 0 new).

### What Round 10 fixed, per worker area
- Portraits / preload (W1): Sara repainted (sara-opt.glb 1,477,528 +
  sara-npc.glb 1,287,028, same sizes, new hashes) + per-character
  headshot camera distance (Sara 1.93 m, others 1.15 m); character
  preload race cap 8 s → 30 s with wait-for-real-result, so a slow
  load can no longer leave null GLBs and drawn fallback portraits.
- Bike rider (W2): the bike rider is now a real skinned clone of the
  player's character GLB (showRider/hideRider/applyCharacter/
  applyOutfit/setPose in vehicles.js; drive + sit clips; characterGLBs
  passed into bike/spawnCar); hidden while parked, shown on entry,
  hidden on all three drive→walk exits (inline exit in
  tryToggleVehicle, handleBusted, enterPlay).
- Speedo + sedan (W3): speedNum is now written every frame (it was
  never written — the dial sat at 0 while driving); shop-granted/bought
  cars park NEAR the player (NEAR_ROADS / findRoadsideSpotNearPlayer /
  spawnCarNearPlayer / rewritten grantCar — roadside, 3–15 m, clear of
  colliders/traffic) instead of at the far garage, with a "Parked right
  here — press E to drive!" toast; toast now uses the real car name
  (CAR_BY_ID fix).
- 2D entry (W4): in 2D view, walking uses a fixed north-up yaw
  (`const moveYaw = currentSettings.viewMode === '2d' ? 0 : camYaw;`,
  ~index.html:4309), so W = screen-up even after camera drags
  (pre-fix: W went sideways, E missed the bike).
- Vehicle look (W6): body-coloured roofs on sedan/coupe/hatchback,
  chrome-framed grilles, sloped truck windshield + cab roof, bus wheels
  moved out to ±1.15 (visible, with arches).
- Merge (W7): every worker's edit grep-verified present in the final
  files; ONE gap restored — W3's new `spawnCarNearPlayer()` omitted
  `characterGLBs`, so a bike granted near the player would have had no
  real rider clone (index.html 256,336 → 256,487). All files parse
  (`node --check` on the inline module script + all 23 modules +
  sw.js). modules/characters.js byte-identical to Round 9.

### Verification state
- Full harness suite on the final folder, 2 Dec ~08:30–09:00 PKT
  (`node --import ./register.mjs <script>.mjs`): check-5clips-wiring
  143/0, check-action-overlays ALL PASS, check-charbtn 11/0,
  check-interiors-b2 191/0, check-missions-r8 134/0,
  check-newdistricts 106/0, check-npc-animations 30/0,
  check-r10-bike-rider (NEW) 43/0, check-r8-vehicles 62/0,
  check-r8-worker-g 73/0, check-r9-buildings ALL PASS, check-r9-npcs
  53/0, check-r9-quality 181/0, check-r9-tree-textures 61/0,
  check-r9-water 102/0, check-signs ALL PASS, check-skinned 158/0,
  check-tram-station ALL PASS; final-check 103 PASS, 6 FAIL (W7
  updated its two stale R10-fallout bounds: cache gcc-v9 → gcc-v12,
  CORE 65 → 88; the 6 remaining FAILs are pre-existing Round 9 drift
  — 13 Mixamo clips, tris 107,804 / 109,584 vs 100,000, colliders 872
  vs 864, air colliders 384 vs 369 — left failing honestly, NOT
  re-based). Older scripts with pre-existing failures, also left
  as-is: check-char-textures CRASHES (looks for `arslan.glb`, a
  filename that no longer exists); check-clip-plausibility 8/5 (the 5
  action clips exceed its Euler/velocity bounds); check-r8-map 92/3;
  check-round8-textures 29/5.
- CDP portraits (cdp-r10-portraits.mjs): 6 PASS, 0 FAIL — all 4 select
  cards show their GLB headshot (360×450); Sara close-up preview
  opens with her GLB render.
- CDP bike rider (cdp-r10-bike-rider-slim.mjs): Arslan + Sara enter/
  exit all true — rider hidden at boot, visible skinned rider with
  drive clip on entry, hidden after exit, parked bike has NO dummy.
- CDP speedo + sedan (cdp-r10-w3-speedo-sedan.mjs, twice): 18 PASS,
  8 FAIL, identical both runs — sedan spawn/toast/near-player all
  PASS (sedan 14.4 m, taxi 6.4 m); the 8 FAILs are the sports-car
  entry click + cascade and the bike/car ±2 tracking + coast checks
  (see Honest partials). W3's own sedan-only run passed sedan E-entry
  and sedan speedo tracking (±2, diffs ≤1.3).
- CDP isolated car entry (cdp-r10-w7-car-entry.mjs, NEW by W7):
  7 PASS, 3 FAIL — with a 10 s wait, E enters the sports car and the
  ENTER button re-enters it; proves the w3 sports-car failure is the
  0.4 s `enterCooldown` (game-time, dt clamped to 0.05) vs the probe's
  ~1.5 s wait at ~2 headless fps.
- CDP 2D entry (cdp-r10-2d-entry-verify.mjs): all 13 items true — 3D
  bike enter/exit, mall shop opens/closes, 2D walk with rotated camYaw
  goes north (dx=0, dz=−4.4; pre-fix dx=+5.6), 2D walk-to-bike + E
  enter + drive + exit, 2D car enter + drive + exit.
- CDP car bridge (cdp-r10-car-bridge3.mjs, cron retry
  gcc-r10-car-bridge-probe-retry, 2 Dec 03:45–03:59 UTC): 13 PASS,
  0 FAIL, 0 exceptions — car stops at the water edge (plateau z=163.2,
  never z>165), crosses the bridge to the pier (z=243.35), stops at
  the pier barrier, stayed on the deck (|x|=0) both ways, returns north
  (z=160.59), never entered the water, stays upright. The Round 9
  honest partial is now CLOSED. (Note: the cron ran while W7's
  bike-rider probe was also running — two SwiftShader browsers
  overlapped ~03:45–03:52 UTC; both still passed.)
- APK v9: built 2 Dec ~09:27 PKT, BUILD SUCCESSFUL in 50s,
  ~/workspace/grand-city-chase-v9.apk, 39,927,432 bytes, SHA-256
  858dbcd1987d4319b14df47a24383593b74c2cda3b9065c4cc4f7d89f98217dc,
  versionCode 9 / versionName 1.8. Verified inside the APK:
  packaged index.html md5 == www md5 (f6d663c9…), sw.js contains
  gcc-v12, vehicles.js contains showRider/hideRider, Sara GLB md5s ==
  source md5s, no draft module folders, aapt2 badging correct.
  Upload NOT done — parent handles it with approval. Build log:
  grand-city-chase-apk/BUILD-LOG-v9.md.

### Changed files (10 — deploy list with sizes + SHA-256 in R10-DEPLOY-PACKAGE.md)
Changed (10): index.html, sw.js, modules/vehicles.js,
modules/city-buildings.js, modules/city-shared.js,
modules/city-nature.js, modules/city-parked.js,
modules/city-traffic.js, assets/characters/sara-opt.glb,
assets/characters/sara-npc.glb.
New (0). Unchanged (do NOT deploy): everything else.

### Known remaining nits
- Speedo ±2 tracking + coast checks fail under headless SwiftShader
  only, by mechanism (dial written before that frame's physics step =
  one-frame lag ≈3 km/h at dt=0.05; eased throttle takes ~1–2 s wall
  to decay at ~2 fps). NOT a dial bug — dial rises monotonically and
  reads 0 at rest / on foot. Judge by eye on a real phone in the live
  play check; if it still lags there, it is a real bug.
- The w3 probe's sports-car entry failure is the `enterCooldown`
  (0.4 s game-time) vs a ~1.5 s probe wait at ~2 headless fps — no
  game change made; future probes must wait ≥10 s wall between
  enter/exit clicks at headless frame rates.
- Sedan E-entry proven in W3's sedan-only run but NOT in the combined
  w3 run (cascade: player was still in the sports car). Live play
  check should enter the sedan as the first vehicle action.
- final-check still carries 6 pre-existing Round 9 drift FAILs (tris /
  colliders / clip count) — deliberately NOT re-based in Round 10.
- Carried from §17: traffic U-turn overlap (cars can overlap while
  U-turning at z=158); plane steering in 2D unchanged; fog
  further-thinning proposal (day ~0.0030, currently 0.0038);
  parking-lot pad still single-map asphalt; leaf tints darker than
  flat colours; Danish front face backlit at some sun angles;
  downtown can look empty for stretches (harness pins NPC count at
  exactly 54); mesh count 676–682 vs 600 budget (tris ~302k, under
  450k cap); online foundation only.

## §19 — ROUND 12 INTEGRATION RECORD (2 Dec 2026 ~16:03–20:30 PKT)

Round 12 = the final build round (owner order 2 Dec ~16:03 PKT, after his
own live-link playtest: some NPCs now look human BUT some are STILL ROBOTS).
Owner timing update ~18:30 PKT: ALL of Round 12 scope lands in Round 12,
even if it takes 2–3 hours — do not rush and cut scope. Round 13 finalizes
the game COMPLETELY (final polish + verification until fully playable).
The first Round 12 coordinator (b390c371) was killed by a runtime restart
~18:29 PKT; a FINISH coordinator (8456d3a0) took over from the saved notes
(r12-coordinator-notes.md + r12-w*-notes.md) and ran the round to completion.
Owner additions #5 (~18:27) + #6 (~18:28) + #7 (~18:32) all folded in.
Quality scaling only — NOTHING removed for size/performance. Size may grow;
good phone must run properly and NEVER hang.

### What Round 12 built, per worker area
- W2 interiors (DONE, integrated): mall fully furnished (6 shelf rows,
  4 checkouts, display tables, food court, lamps, planters, carpet,
  signs); all 4 houses fully furnished (bedroom/bed+wardrobe, living
  sofa/TV/rug/armchair, kitchen, bathroom sink+mirror, dining chairs);
  9 enterable doors in getEnterableDoors(); 6084 tris, 106 colliders,
  9 zones, 9 signs. Checks 267/267 + 250/250 + Node world 89/89.
  Honest partials: houses are one open 6×5 room zoned by furniture,
  not walled rooms; no humans inside yet (W1's scope).
- W3 vehicles (DONE, integrated): cars rebuilt (Catmull-Rom spline
  bodies, glasshouses, B-pillars, alloy rims, LED strips, tail bars,
  skirts, chrome handles, mirror stalks, grilles/bumpers); red sports
  car = low fastback after logo video #4, no branding; bus (window
  pillars, destination display, AC pod, fog lights, vents, door
  frames, rims); airplane (windows, winglets, tail cone, fairings,
  intake, 756→888 tris); motorcycle (tank, fly-screen, disc brake,
  chain, pegs, spoked wheels). Checks 62/62 + 43/43 + 106/106.
- W7 locations (DONE, integrated): cricket ground 90×90 at (246,-240)
  (pitch/wickets/creases, boundary rope, stands, 4 floodlights,
  scoreboard 'PAK 120/3', pavilion, gate sign); GRAND CINEMA enterable
  at (250,-125) (lobby + screen hall, 24 seats); CITY PARK at (175,-265)
  (playground, benches, trees); bazaar verified + 2 fruit carts + 2
  sacks. 4038 tris, 88 colliders, 50 NPC spots. Check 80/80.
- W1 NPCs (harness DONE, visual proof pending): 110 NPCs total (60 core
  + 50 W7 extras: cricket 18, cinema 6, park 7, bazaar 19); children
  skinned (childScale 0.65); phone/eat/drink overlays + hand props
  (phone/food/drink/bat, RightHand bone); walk-home machine (4 house
  doors); sleeper on Arslan bed, sofa sitter, food-court sitter,
  shopkeeper, 2 shelf browsers. Harness 41/41; live census 110/110
  skinned, 0 procedural, clips 13/13 (proven twice, B7 + B12). Visual
  close-up screenshots STILL NOT captured — 13 CDP runs killed by
  restarts/load/OOM (B3/B6/B13/B14 restarts, B5 /tmp full, B12 shots
  null on a 30 s timeout). S2 load-gated run pending. The NPC work is
  proven by harness + census; screenshots are the gap, Round 13.
- W4 sun/facades (DONE, integrated): sun disc in world.js (scale 26,
  toneMapped:false); city-facades.js dresses 5 buildings (2430 tris,
  298 windows, 7 meshes). Headless 16/16. CDP before/after screenshots
  pending (run died in the 17:02 restart).
- W5/W5b UI/input (DONE, integrated): character-select small cards
  (title "Characters • کریکٹر", name + ONE ability line + SELECT);
  toast z-index 10→46 (was hidden behind shop panel z-45 — root cause
  of the missing sedan toast); nearestCar facing-priority (60° facing
  wins over nearer vehicle, 7/7); W1 upgrade-retry patch A+B
  (setTimeout(tryUpgradeNPCs, 5000) after boot + call in enterPlay);
  F in-game ⚙ SETTINGS button top-right with ALL toggles (graphics
  AUTO/Low/Med/High/Ultra, 2D/3D, level select 10 levels, map sizes,
  buried SHOP/MENU/PUSH/PHONE/weapon actions moved in); G map rework
  (drawBigMap rewritten 1100×760, real-map style: land/sea/beach, real
  road network, mountains, district pastels, ~35 labelled POIs with
  leader lines, compass + scale bar; 757 canvas calls, all 40 labels
  present); W9 wirings ×5 (setWeather passthrough, rain→night call,
  rest wiring with 8 s HELD resting flag + rested event, police
  line-of-sight 25 m proxy, bathe in every house); W10 horn/light
  A–E (import, setHornSound wiring, HORN/LIGHTS buttons, syncLightBtn,
  KeyL — handlers use mode === 'drive', no module-level `driving`
  exists); W13 usability 13 specs (see W13 below); W8 map labels +
  waypoints + minimap + climb wiring; W14 P7 Low-tier animation
  switch. Character-select all-4-visible PROVEN at 800×360 by
  screenshot (real 3D portraits, instruction + Urdu + BACK visible,
  no cut-off). 480×270 fit NOT proven for the current build (W13b's
  S6 header shifted cards down ~34px) — select-mini re-run in Round 13.
  NOTE: characters.js min-width is 95px (L1526), NOT the 105px old W5
  notes claimed (0 hits) — 95px fits; the record is corrected here.
- W6 re-check (phase A checklist DONE, phase B = Round 13): 80-path
  checklist (controls, touch, modes, vehicles, menus, quality,
  locations) + 9 probes; findings are probe/environment issues only
  (post-boot main-thread blackouts ~21–357 s, OOM with 5+ concurrent
  Chromes — ONE probe at a time, check free first). Test-copy
  DIVERGENCE flagged: the test copy's world.js is a W11 fork missing
  W8 terrain — Phase B setup must MERGE W8 terrain into the test copy
  (keeping W11 decor + W7 cricket/leisure) before further CDP.
- W8 terrain + shops (DONE, integrated): NEW modules/city-terrain.js
  (820 lines, 10,758 tris, 94 colliders, 46 meshes). SEA + BEACH
  "GRAND BEACH" (0,140): 2 extension water planes + 2 water AABBs
  (x ±230..290, z 165..225), 2 sand pads, arch, 8 umbrellas + 8
  loungers + 8 towels, volleyball, lifeguard tower, surfboards,
  2 sandcastles, 4 swaying palms, 2 bobbing boats, 3 buoys, 4 foam
  strips. MOUNTAINS "GRAND PEAK": analytic terrainHeight() over 3
  peaks — P1 (370,-195) 28 m, P2 (340,-262) 22 m, P3 (398,-258) 18 m;
  displaced mesh 4,160 tris; spiral trail 54 points ~0.65 km grade
  ≤~8% + spur to SUMMIT 2; 2 viewpoint decks, trailhead board,
  10 pines, 8 boulders, 4 trail flags. SHOP ROW (x 176..252, z 12..28),
  all enterable: GRAND BAKERY, WATER (pump/tanks), TEA SHOP, GROCERY.
  Animation: waves, foam, boats/buoys, palms, flags, chimney smoke,
  kettle steam, pump lever. Checks 115/115 + createWorld 17/17 +
  climb 11/11 (player y ≈28 m on summit, 0 flat, jump adds on top;
  vehicle same via options + setGroundHeight). Standalone CDP 9/9
  screenshots read by eye. Coordinator applied SPEC 1 (world.js),
  SPEC 3(a,c) (characters.js + vehicles.js climb hooks); W5b applied
  SPEC 2 (map labels/waypoints/minimap) + SPEC 3(b) (player +
  4 vehicle spawn sites). NOTE: createVehicle DEFAULT bounds are the
  tiny Test 1 street (±8/±61) — headless tests MUST pass city bounds
  (live game always passes WORLD_BOUNDS). M9 NOT retargeted (its
  viewpoints sit at real hill feet; a 2nd mountain mission ON the real
  trail is Round 13).
- W9 missions (DONE, integrated): 8 → 10 missions. M9 Mountain Peak
  Run (900 s, 2500, 3★ 4950); M10 Rainy Night Rest (900 s, 1200,
  3★ 2600, weather rain, cinema shelter, rest in own bed). New 3★
  grand total 42,475 (was 34,725). Rest phases {rest:true,
  restSeconds} at character-aware REST_BEDS, health →100. Police
  escape 7 → 10 ways (break line of sight, hide in ANY building via
  hideInBuilding + ESCAPE_ROUTES 9 spots, outrun at distance; Big Job
  heat softened — resets only while pursuer <30 m). Missions = levels:
  chain kept (M1 free, each unlocks next, 🔒 rows, gcc_save_v1) +
  nextMissionId/unlockedNext + getNextMission() + level 1..10.
  Rain → night: world.startRainToNight() drifts timeOfDay →0.88 at
  dusk pace once rain fades (coordinator patch, 13/13). Bathe: already
  existed, gated to own house — now in every house (W5b). Check 47/47.
- W10 vehicles (DONE, integrated): horn (vehicle.horn() +
  setHornSound → AudioSystem two-tone 370+466 Hz) + lights
  (toggleLights + lightsOn, lens colours swap, beam 60/0, OFF at
  build, ON on enter, OFF on exit); per-vehicle handling table
  (bike 1.30/1.15/7.0, sedan 1.00/1.00/6.0, bus 0.55/0.55/3.5;
  live 1 s full steer at ~40 km/h: bike 0.59, sedan 0.50, bus
  0.26 rad); buses RUN (2 buses, Ring Road Loop ±300, 4 stops,
  5 s dwell, doors slide open; 150 s sim 658 m, max 2.0 m off
  route); **REAL BUG FOUND + FIXED: light throttle crept to top
  speed (accel floor 0.35)** — throttle now maps to a target speed
  (full →36.1/36.1 m/s, half →0.50× top, 4% →0.00, zero input 8 s
  → dead stop; reverse full −8.0, half −4.0); animation (3D steering
  wheel −0.79 rad at full lock, suspension 48 mm bob, bus sliding
  doors, spinning wheels). Check 51/51. Known limits: traffic-car/
  tram wheels don't spin (merged single-mesh — Round 13 P2); no 2nd
  bus route.
- W11 roads + decoration (DONE, integrated): dashed centre lines
  (439 dashes) except avenues (double yellow); bazaar street extended
  z 30→44 to Market Hall door; crosswalks + stop lines at 11 new
  spots (19 total); +4 traffic lights (12 total); 2 mini-roundabouts;
  8 new signs + 5 street names. NEW modules/city-decor.js (412
  lines): 78 lamps (shared mats — light at night free), 36 layered-
  canopy trees (NOT single puffs), 15 benches, 13 bins, 10 planters,
  4 bus-stop shelters, 5 billboards (city's own names), 12 cones,
  10 waving flags; update() pulses billboards + waves flags.
  Coordinator applied the 5-edit world.js patch. Check 55/55.
  Tri drift: 130,504 → 149,081 (+18,577).
- W12 daily reward (DONE, integrated): **ROOT CAUSE — grantDailyReward()
  wrote +100 to saveData.coins but save() overwrote it from the
  unchanged live balance (coins stayed 0, date key already stamped);
  plus there was NO claim button at all (untappable
  pointer-events:none card).** Fix in index.html only: grants via
  missionSystem.addCoins(100), real clickable gold button #gccDailyBtn
  on the main menu, toast confirmation. Check 30/30 (0→100 live +
  persisted, same-day re-claim blocked, next-day →200). Other reward
  grants checked fine. No live-browser CDP tap yet (machine busy).
- W13/W13b usability (DONE, integrated): 36 confusion points
  (U1–U36), 18 fix specs (S1–S18). Applied: first-spawn How to Play
  card + settings HOW TO PLAY + touch-aware boot tip; persistent
  objective line (label + distance + Step i of n + timer + M3 counter
  + rest progress + Urdu labels); no icon-only buttons (PUNCH/STEER/
  MOVE/LEFT/RIGHT labels, gear titles, bus gear toast, ENTER CAR/BIKE/
  PLANE); free-roam next-level hint from getNextMission(); CONTINUE
  gated on real progress; PLAY → "▶ PLAY"; mission rows show objective
  + Mission Brief; REPLAY on finished missions; story → "▶ GO TO
  MENU"; character-select instruction + ← BACK + ability unlock notes;
  story line 1 → "You are new in Grand City."; splash TAP TO
  CONTINUE; rest hint with {s} from phase; settings plain-language
  descriptions; money → "◉ N coins"; mission-complete ONE showBig +
  ONE toast naming the next level; fail-panel tips by reason; rest
  prompt; tappable phone rows + side tasks; touch toasts; first-
  wanted-stars hint + coloured legend; life-panel real effects;
  minimap filled/hollow stars. W13 harness 19/38 → 26/38 (W13b) →
  **38/38 (W5b)**. W9 missions harness ALL PASS (no regression).
- W14 animation (DONE, integrated): audit (11 human + 11 vehicle +
  11 world systems already move; 20 frozen items catalogued); 4 new
  animated systems — 7 ceiling fans + 4 TV screens (interiors),
  chimney smoke InstancedMesh 27 puffs (buildings), cinema screen
  flicker (leisure); 12 draw calls, 3 shared materials, ~1,470 tris.
  **25 distinct animated systems proven moving.** Coordinator applied
  P6 (world.js wiring + setWorldAnimationEnabled) — check 65/65, 0
  skip, 3 consecutive runs — and P1 (sleep/browse/shopkeep NPCs
  breathe instead of standing as statues). P7 Low-tier switch applied
  by W5b. Deferred to Round 13: P2 traffic wheels (mesh split),
  P3 swinging doors, P4 palm/tree sway; P5 horizon boats — LEAVE
  frozen (W8's bobbing boats are the visible ones).
- W15 Play Store policy audit (DONE, read-only): 3 PASS / 1 FLAG /
  2 PUBLISH-TIME TODO. Branding FLAG: manifest.json said "A GTA-style
  3D city game" — coordinator fixed to "An open-world 3D city game"
  (verified JSON-valid, 0 GTA hits). Copied content PASS (procedural,
  Poly Haven CC0, 13 Mixamo clips under owner's Adobe ID, zero audio
  files). Deceptive PASS (no fake online; ONLINE button removed R11;
  1 Android permission INTERNET only; no sign-in/payments).
  Children/privacy TODO: nothing collected (no GA/Firebase/device
  IDs/location; localStorage only; only Google Fonts request leaves
  device); "18+" label-only, no age gate; privacy policy + Data Safety
  ("no data collected/shared") still to write at publish time. Ads
  PASS (0 ad-SDK refs). Listing TODO: honest IARC questionnaire
  (5 realistic firearms + KO violence, no killing/blood) — expect
  Teen/Mature-range rating.
- Coordinator patches (world.js, single writer): W4 facades hook
  (16/16); missions.js logo window 3000→8000 ms; W9 rain→night
  (13/13); W11 decor (55/55); W8 terrain (115/115 + 17/17) +
  climb hooks characters.js/vehicles.js (11/11); W14 P6 + P1
  (65/65). manifest.json reword. sw.js gcc-v13 → **gcc-v14** +
  CORE +5 (city-cricket/leisure/terrain/decor/facades) — CORE now
  94 entries.

### Verification state
- final-check re-run 2 Dec ~20:15 PKT: **96 PASS / 13 FAIL** — all 13
  known drift, NO functional failures (sw.js gcc-v12 → fixed by the
  gcc-v14 bump, so live it is 97/12): CORE 88→89→94 (stale
  expectation), MIXAMO_CLIP_LIST 8→13 (stale), tris 159,873 / 161,653
  combined vs 100k cap (R12 content by design — W2 +6,084, W7 +4,038,
  W3 +2,100, W8 +10,758, W11 +18,577, W14 +1,470), meshes 1291 / 1331
  vs 700/750, colliders 1315 vs 864, missions 8→10 (by design),
  NPCs 54→110 (by design), plane air colliders 369→436 (derived).
  The 100k tri cap is now exceeded ~60% — quality scaling (Low tier)
  handles weak phones; the cap needs revisiting, do NOT silently edit
  the check.
- Worker harness totals (all headless, game folder): W1 41/41, W2
  267/267, W3 62/62 + 43/43 + 106/106, W4 16/16, W8 115/115 + 17/17
  + 11/11 climb, W9 47/47 + 13/13 rain-night, W10 51/51, W11 55/55,
  W12 30/30, W13 38/38, W14 65/65. CDP visual proof is the round's
  weak spot: only W8 standalone (9/9) + W5b character-select (800×360)
  screenshots were read by eye; all full-game live play checks
  (logo video first-visit, 2D WASD real keys, sedan E-enter, bridge,
  NPC close-ups, bus/lights at night) are UNPROVEN live — blocked by
  runtime restarts + sustained load (4+ concurrent Chromes, load
  7–40). Round 13 must run them in a quiet window, one probe at a time.
- APK v11: BUILT + VERIFIED 2 Dec ~20:33 PKT (Gradle BUILD SUCCESSFUL in
  11m 48s) — ~/workspace/grand-city-chase-v11.apk, 52,842,510 bytes,
  SHA-256 9ea84c44f5455cad5d894af8a989807815b902d4aea6e7c6870e67495cfa7d88,
  versionCode 11 / versionName 2.0. Packaged md5s match source
  (index.html, sw.js gcc-v14, vehicles.js, missions.js M9/M10, world.js
  terrain hooks, manifest.json reworded); no draft module folders;
  aapt2 badging correct. Build log BUILD-LOG-v11.md. NOT uploaded —
  parent handles upload with approval. Do NOT deploy to GitHub here —
  the parent does deploy, curl, play check and APK upload.

### Changed files (18 changed + 5 new — deploy list with sizes + SHA-256 in R12-DEPLOY-PACKAGE.md)
Changed (13 + sw.js + manifest): index.html, sw.js (gcc-v14, CORE +5),
manifest.json, modules/world.js, modules/characters.js,
modules/vehicles.js, modules/missions.js, modules/police.js,
modules/city-buildings.js, modules/city-people.js,
modules/city-interiors.js, modules/city-roads.js,
modules/city-traffic.js.
New (5): modules/city-cricket.js, modules/city-leisure.js,
modules/city-terrain.js, modules/city-decor.js,
modules/city-facades.js.
Unchanged (do NOT deploy): everything else (including CITY-PLAN.md,
HD-PLAN.md, hd-prep/, node_modules/, modules/*/module.js draft
subfolders). Full 56-file inventory with sizes + SHA-256 in
R12-DEPLOY-PACKAGE.md appendix; parent to curl-diff all 94 CORE files
against live at deploy time (R11 method).

### Known remaining nits
- Logo video first-visit playback NOT proven in headless (only the
  owner's real-phone playtest proves it); W5b probes A/B/C blocked by
  Chrome contention — scripts fixed + test copy synced, ready to run.
- 2D WASD with REAL keys NOT proven live (CDP code-driven test passed
  in R10/R11 but live keys didn't in R11) — Round 13 probe B.
- Sedan E-enter (nearest/faced wins) + bridge crossing NOT proven live.
- NPC close-up screenshots NOT captured (harness 41/41 + census ×2
  prove the work; visuals are the gap).
- newDistricts buildings sit ON ring roads (university north face
  z=-298 is 3 m into north ring; stadium intrudes 3 m into south
  ring, 5 m into east ring) — W11 flagged, not fixed.
- Opposite-phase traffic lights (all 12 cycle together); no new real
  PointLights on ring lamps (perf); bakery ceiling black (unlit roof
  underside, same class as cinema-hall ceiling); oven plain black box;
  beach ground-level shot flat; S11 rest prompt says "Press E — Enter
  your house" but E doesn't enter houses (walk-in only); Arslan's
  unlock note wraps with a lone "2"; traffic-car/tram wheels don't
  spin; no 2nd bus route (avenue shuttle); bike has no 3D
  steering-wheel spin; W12 daily-reward CDP tap not done live.
- Carried from §18: traffic U-turn overlap; plane steering in 2D
  unchanged; fog further-thinning proposal (day ~0.0030, currently
  0.0038); parking-lot pad still single-map asphalt; M7 night gate
  still skipped (needs owner design decision); boot still slow
  (~68 s weak spoof — createWorld chunking not attempted); tower faces
  sharing one texture; trees now 5-puff clustered (W11 — the old
  "icosahedron puffs" note is partly stale, verify in Round 13);
  online foundation only (full live multiplayer = v2, needs a server).

## §20 — ROUND 13 INTEGRATION RECORD (2 Dec 2026 ~22:33 PKT – 3 Dec 2026 ~03:40 PKT)

Round 13 = FINAL-FINAL round. Owner order 2 Dec ~22:33 PKT: add EVERY
researched missing feature, plus the R12 live play-check fixes, the ETS2
bus-video look, and everything decided after (M7 night gate + fog decided,
animals, new characters, snow, quality-switch black-screen fix, never-hang).
48 workers total (W0–W48, W13 integration, W14 APK v13). All 47 worker
harnesses GREEN after integration (scoreboard in r13-w13-notes.md).

### What Round 13 built, per worker area
- W0 vehicle sourcing: 63 GLBs to assets/vehicles/ (~64 MB, all ≤25k tris;
  Mint 20 CC0 + Vinish 43 CC BY 4.0), harness 674/674. Mint jet-ski dropped
  (rotated ~45°); no dedicated hi-roof GLB. Sketchfab shortlists recorded
  (1 vehicle + 3 buildings, do NOT download yet).
- W1 helicopter + bicycle: 60/60 + regression 51/51; heli flight physics +
  helipad (118,-136), bicycle 25 km/h + 3 spots; plane steering in 2D fixed;
  GLB swap path proven; not visually proven.
- W2 boat + jet ski: 87/87 + GLB swap 47/47; 2 boats + 2 jet skis, board
  with E, exit always lands on sand; Vinish speedboat + jet ski GLBs
  verified (Blender renders); SPEC 0 copy done by W0, credits + sw.js
  precache still owed (done in W13).
- W3 two hospitals + police station: 157/157; Hospital 1 (94,18.2) +
  Beach Hospital (-70,125), heal free instant →100, ambulance bays;
  police station (-65,55) with 3 guard posts.
- W4 weapon shop: 137/137; shop at (268,20), 20 display weapons, prices =
  canonical police.js WEAPONS; owned weapons persist in gcc_gear_v1, not
  gcc_save_v1.
- W5 fuel + 2 petrol pumps: 97/97; gauge 0–100, full tank ~10 min, empty =
  crawl 5 km/h, refuel 3 s / 20 coins full; Grand Fuel (58,56) + City
  Petrol (60,276), generic names only.
- W6 gym + barber + tattoo: 110/110; gym workout +20 health (no stamina
  stat exists); barber 6 styles, Sara/Ayesha refuse honestly (shared
  atlas), cap works for all 4; tattoo 3 designs @100c on forearm decal.
- W7 achievements: 53/53; 12 achievements EN+UR, event-driven, persisted;
  dormant until wired (wired in W13).
- W8 photo mode + first-person: 36/36; photo N/📷 (pause, hide HUD, free
  orbit, SAVE PHOTO downloads frame); first-person B/👁, 1.62 m on foot,
  driver-seat in vehicle; index.html 6180→6370 lines.
- W9 M11 + buy zones: 43/43; M11 Grand Peak Summit (level 11, 900 s, 2500
  coins, 3★ 5150, grand total 47,875); buy zones Bakery 20/+15, Water
  15/+10, Tea 25/+15, Grocery 40/+25; index.html shop wiring pending
  (done in W13).
- W10 animation polish: 61/61 + 3 SKIP; P2 spinning wheels, P3 swinging
  doors (restaurant + mall), P4 tree/palm sway, opposite-phase traffic
  lights (13.5 s cycle); U-turn bug fixed; same-lane following overlap
  (min gap 0.01 m) pre-existing, out of scope.
- W11 geometry: 50/50 + 1 SKIP; science centre −292→−284, stadium
  (280,280)→(266,266), 4-face buildings, parking module (not wired yet —
  wired in W13); trees verdict: newdistricts 20 fixed, cricket 4 +
  leisure 8 still plain-puff.
- W12 boot chunking: 27/27; world.js generator with 17 yields +
  createWorldAsync + progress; counts identical; index.html patch not yet
  applied (applied in W13).
- W15 ambulance + rescue: 73/73 + regression 51/51; procedural ambulance
  (1000 tris, light bar ~4 Hz), accident trigger (vehicle within 2.2 m of
  NPC at >15 km/h), AI chain scene→load→hospital→recover proven; no true
  fall/carry animation (stretcher load instead).
- W16 Pakistani roster: 272/272; 11 types procedural (AC/non-AC bus,
  wagon, hi-roof, 70/125/super bikes, pickup, cargo, dumper, tanker);
  9 glb-ready + 2 procedural-only (busNonAC, wagon); super-bike fairing
  flat slab = known nit. Wagon spawn z=200 was in the sea — W13 moved
  to z=140.
- W17 train + metro: 53/53; elevated train (x=-410) + metro (z=-410),
  3 stations each, board/ride/exit; metro elevated by choice (underground
  too heavy). W13 fixed board() (player.group, not player object).
- W18 ferry + yacht: 134/134; ferry 'Grand Ferry' 26 m, Beach Pier ↔
  Port Pier loop ~72 s cycle, east basin only; yacht 'Sea Pearl' 14 m
  drivable 70 km/h; no visual check.
- W19 fire + garbage truck: 51/51; fire truck + fire station (-65,-55),
  bin-fire event (+50 coins); garbage truck AI collection loop (4 stops,
  4/4 proven); procedural, not GLB.
- W20 tractor + crane truck: 83/83; GREEN FARM (x156–194, z−235…−205);
  tractor 45 km/h high-torque; crane arm real animation (slew ±150°,
  luff 15–75°, telescope 0–1.6 m, hook 0.4–3.2 m); visual check DONE
  (7 screenshots, 2 defects fixed); hook carries no load.
- W21 rivers + bridges: 81/81; GRAND RIVER (x=-230, z−320 to sea) +
  GRAND SPRING (-230,-332) + 3 bridges (North Ring z=-300, Village
  z=-100, Bazaar z=0); water blocks player/car, decks free; no CDP check.
- W22 roads audit + fix: baseline 15 FAIL / 29 PASS; /tmp proof with
  specs 4 FAIL / 43 PASS; 19 findings F1–F19 (F15 library straddles west
  ring, F16 tree on centreline, F17 library interior across university
  link, F18 port tree/lamp on EW centreline); new city-roadfixes.js;
  specs W22-0..8 + W11 routing; no CDP check.
- W23 distant visibility: 42/42 after integration; day fog 0.0038→0.0030
  (DECIDED — distant clarity wins), golden 0.0046→0.0042, night 0.0060,
  rain 0.011 unchanged; setWeather() stale hardcoded lerp replaced with
  fogDensityFor('clear', lamps) * fogScale. Far plane patch W23-1:
  High/Ultra 800→1200 m (Low 300 / Medium 500 unchanged). Transmittance
  day: 300 m 27%→44%, 400 m 10%→24%, 500 m 3%→11%. No THREE.LOD exists —
  the "LOD system" IS the tier table. Far-view CDP screenshots NOT run
  (probe ready, quiet machine needed).
- W24 missions audit: 255/255 (2×); verified 11 missions M1–M11, full
  chain twice, final coins 47,875; M8 3★ corrected to 13,700; no mission
  broken, no files changed; optional markerKey spec needs owner decision
  (NOT applied silently).
- W25 mission flow + reward + timer: 65/65 (pre-fix 50/62); found NO
  complete screen (only 5s banner) — added getMissionList() + P1
  complete-panel spec (Next Mission + 11-mission list); reward bug fixed:
  double-pay (_rewardPaid stamp) + throw-loses-grant (try/catch +
  terminal-result rebuild) + coinsBefore/coinsAfter; timer bugs in
  index.html animate loop (T1 brief eats timer, T2/T3 slow-mo/frame-
  capped dt, T4 Settings/first-play never pause); APK v11 reward code
  identical to current source.
- W26 × buttons + fixed joystick + button audit: static harness 54 PASS /
  22 FAIL / 2 INFO (FAILs are the bugs); no panel has a proper × on top;
  joystick root cause = deliberate floating-joystick branch (~lines
  2268–2276), base never returns home; steering wheel OK; PUNCH ~70%
  dead (#footCol covers 62 of 88 px); specs P0–P17; CDP probe ready,
  not run (sibling Chrome).
- W27 robots→humans + GLB cars: 91/91; APK v11 NOT stale for NPC code
  but ships ZERO vehicle GLBs; all 110 NPCs start as procedural box
  people (background GLB load after world build, no retry after 4
  chances); guards ×3 (box head, no face), foot police ×2 (box head, no
  arms), traffic-bike rider (box limbs) replaced by skinned humans;
  fleet map 21 models + npcUpgradeWatchdog (every 5 s until 0 procedural
  remain); procedural-only exactly 4 (rickshaw, pedal bicycle, busNonAC,
  wagon); Mint forward +Z verified per model, no flip needed.
  P-TRAFFIC/P-PARKED (GLB swaps for traffic + parked cars) NOT applied —
  coordinator decision, async GLB plumbing risk.
- W28 graphics + shop goods + buying: 99/99, 1 PENDING (FIX-1); 67 goods
  items, 199 meshes, 8,764 tris, per-shop buy proven (Bakery/Water/Tea/
  Grocery, Ayesha discounts); graphics specs G1–G5 (Ultra shadows 4096,
  wet-road, neon 0.45, fill light 18/18, shop glow); FIX-1:
  getShopRowPrompt has no touch variant; grocery door→counter blocked by
  pre-existing shelf row, both detours passable. SPEC C (box loaves /
  jerry cans rebuild, optional) not done.
- W29 roads + trees downloads: 160/160; roads verdict NONE FITS (keep
  procedural — measured widths vs 10 m avenues / 8 m links); 12 real
  trees to assets/trees/ (~18.2 MB, all ≤25k TRUE tris); Blender polygon
  count under-reports runtime tris for quad Leaves meshes (oak 15,512
  true, not 13,496) — same blind spot may affect W0 vehicle numbers;
  beech decimate 12,552 → 2,499 tris still reads real; no downloaded tree
  has baked wind animation (P4 shader sway stays). Phase 2 (avenue tree
  rows) needs phone FPS check — not done. Vinish low-poly palm flagged
  (real-world bar).
- W30 sea view + beach life: 67/67 + GLB 28/28; Sea-View Promenade +
  Viewpoint (location #11): walkway split around Seaside Restaurant,
  railings, viewpoint bay x 52–72 with binocular viewer, 6 benches,
  6 lamps, 3 EN+UR signs, snack cart, café set, 3 umbrellas + loungers,
  2 beach balls, 2 POIs (Sea View 62,161; Beach Snacks 38,157);
  6,444 tris, 61 meshes, 29 colliders. 8 beachgoers (4 male / 4 female)
  with arrive→stroll→sit/stand→stroll→leave→off cycle, corridor-routed
  (BFS over 12 corridors), day target 8, night 2, 11 sit spots.
  3 real Poly Haven CC0 GLBs (Victorian lamp 7,651 tris, bench 9,744,
  table+2 chairs 7,014), Blender-render verified. CDP screenshots NOT
  run (probe ready). R12 beach props in city-terrain.js (cone+pole
  umbrellas, 2-box loungers, box lifeguard tower, cone sandcastles)
  flagged rebuild-or-replace — not dispositioned.
- W31 forest / jungle: 79/79; GREEN FOREST / سبز جنگل x 20..190,
  z 320..415 (170×95 m), gate (105,318.5), spawn (105,326); 12 real
  Vinish CC BY jungle trees (coconut palm, royal palm 17 m, banana,
  tree fern, screw pine, golden cane palm, bottle palm, cycad, monstera,
  mossy boulders, fallen log, bamboo clump), all ≤25k tris, Cycles-
  verified; procedural tiered-canopy jungle trees (buttress roots,
  vines, PBR, P4 shader wind), 3 trails + clearing + pond + reeds,
  3 EN+UR signs, 15 hero placements, 6 NPC spots + 2 walker paths.
  Tier table: High 127,366 tris / 165 colliders; Medium 73,943 / 105;
  Low 36,673 / 75. Forest joins the POI/waypoint list (like Park/Grand
  Peak), not the district list. CDP 6-viewpoint probe ready, not run.
- W32 furniture + props: 2873/2873, visual 287/287; 287 Vinish CC BY
  GLBs (171 furniture ~57 MB + 116 props ~56 MB, max 24,849 tris),
  all centred + grounded (minY=0), Cycles-render verified. Houses get
  a SHOWER not a tub (bath corner 1.1×1.1 m); toilet does not fit 6×5
  houses (reserve); market hall 4/6 stalls real (cloth + shoe stalls
  have NO real Vinish model — stay procedural, flagged gap); mall 9 m
  shelf rows stay procedural; TV flicker lost on straight GLB swap
  (re-apply if findable, else static); thela-fruit-barrow replaces both
  boxy carts; park playground GLB at scale 0.7 in SE corner (W13
  decision) replacing boxy swings/slide/seesaw; bandstand/fountain-
  plaza NOT placed (pick ONE — playground won); shop buildings (11)
  conditional, no verified plot — NOT forced in; library models wait
  (library outside ±195). PS-10 street/beach/village props: no fixed
  coords, coordinator places.
- W33 pedestrian system: 63/63; 14 sidewalk infill runs (3 m), 44
  crossings total (19 existing + 25 new zebras, 9 stripes + stop lines),
  32 pedestrian signal heads (18 walk-NS / 14 walk-EW, bilingual WALK /
  چلیں – DON'T WALK / رکیں), synced to W10 opposite-phase lights;
  L-path crossing-only routing; stateful traffic yield (45 m look-ahead,
  20 s stuck timeout, proximity-tracked). Cost +2,410 tris, +6 draw
  calls, 32 colliders. Live audit (48 walkers): PRE 11 violations →
  POST 0. Real bugs fixed: C07/C08 survey data swapped; mall link ends
  at door z=−15; bazaar street is a shared market street (not
  jaywalking); detours attach from path start; stuck timer
  proximity-tracked. Sequencing: university sidewalks after W22 F17;
  N18/N20/N21 zebras after W22 F5. Bridge decks have no raised sidewalk
  (W21/R9 follow-up, not rebuilt).
- W34 sun + day/night: 85/85; sun invisible because noon sun 64.5° vs
  camera frame top +13.9° (frustum-proven); fix: light arc flattened
  (noon 35.7°), disc on compressed arc (noon 9.3°, in frame with 2.6°
  margin), camera tilt-up rejected; cycle 1500 s → day 15.00 / night
  10.00 min exactly; startPhaseFlip() ~150 s after mission completes
  (LOCK > FLIP > TIMER); Day/Night/Auto setting persisted; M7 has NO
  gate code (W38 owns it); moon REBUILD (cratered disc). Specs P0–P12
  applied in W13.
- W35 timers + M12–M15: 246/246 (2×); timer rule SMALL ≤5 phases/≤700 m/
  no climb → 300 s, BIG → 600/900 s; only M1 600→300, M2 600→300,
  M3 900→600 change; M12 Beach Rescue, M13 Forest Trail, M14 Night
  Delivery, M15 Grand City Tour (train/metro/ferry); new 3★ grand total
  67,225; full chain M1→M15 twice; missions.js untouched by W35 (merged
  by W13 after W25).
- W36 video logo boot: 36/36; logo-intro.mp4 valid (8,451,244 bytes,
  H.264 1280×720 24fps, 10.0 s, moov at byte 19,442, faststart OK,
  decodes, inside APK v11); code byte-identical in APK v11; autoplay
  policy NOT the blocker; confirmed defect = silent fallback (play()
  rejection / video error / 8s canplay timeout all call
  startStaticTimer() with no logging); fix specs W36-1..6 (log every
  decision + window.__gccBootVideo, retry play() ×3, window 8s → 15s,
  tap retries play while deciding, premium fade + "TAP TO SKIP ✦" chip);
  CDP probe ready, not run — video playing NOT claimed. W13 CDP re-run
  INCONCLUSIVE (probe killed by runtime restart mid-test; file verified
  directly; <video class="gcc-logo-video"> is created in code).
- W37 animated assets: 487/487; 21 new human clips (Quaternius UAL,
  CC0, retargeted to Mixamo format: swim, tread-water, climb,
  carry-walk, sit-down, sitting, stand-up, get-up, pick-up, interact,
  eat, dance, jog, arms-folded, yes, no, knockback, walk-formal,
  sitting-talk, rail, rail-call; 2.6 MB, 0 tris, 53 channels, 30 fps);
  5 animated animals (Husky + Shiba Inu + Fish, Quaternius via Poly
  Pizza CC0; Pigeon + Herring Gull, Vinish CC BY, decimated 46k→~23k);
  retarget method corrected (per-bone local-delta dT = F·dS·conj(F);
  hands err 0.88→0.05, feet 1.66→0.28), proven by 63 Cycles renders on
  Arslan, read by eye; pipeline saved as retarget-ual.mjs. Drops:
  Quaternius pigeon (cartoon blob) + cat (voxel-box) — fail real-world
  rule; Poly Haven trees (214–487 MB, 3.9–7.0M tris); Quaternius Drive
  packs (gdown 0-byte); KayKit/Kenney (fantasy/blocky, FBX-only).
  Mixamo gap list for the owner (§5.2): 10 clips to download himself
  (Wave, Lie Down, Sleep, Carry Idle, Dive Into Water, Climb Out Of
  Water, Fishing, Lean On Wall, Selfie, Point). Boxy-NPC flag (§1.1):
  in-game NPCs are procedural box pivots driven by retargetClip(), not
  skinned GLBs — rebuild-or-replace decision needed. Dog scale: file
  ~3.9 m — load at ×0.28 (≈1.1 m). Husky/shiba/fish loaders not wired
  (W37 §7.2) — still left.
- W38 M7 night gate + fog: 59/59; M7 gate MISSING ENTIRELY (M7 starts/
  completes at noon today); design: start-only gate, night =
  world.getDarkness() >= 0.5 (HUD threshold; dusk tod ≈0.788, dawn
  ≈0.263), clean refusal {ok:false, reason:'night-only'} before any
  runtime, EN+UR message + 🌙 badge, clock via gameState.isNight
  (missionWorld adapter has no clock methods); fog ONE decided set
  verified live: day 0.0030, golden 0.0042, night 0.0060 kept, rain
  0.011 (300 m 27%→44%, 500 m 2.7%→11%).
- W39 animals: 120/120; 41 animals at High (8 walking dogs, 4 walking
  cats, 3 sitting cats, 1 sitting dog, 5 perched birds, 2 soaring
  hawks, 18 flock birds in 3 flocks × 6); 13 CC0 GLBs (13.9 MB, forward
  +Z, feet y=0): golden, shepherd, dachshund, ginger/grey cats, kitten
  (rigged Walk + Idle, Blender-rigged from Mint/3dassets.dev CC0);
  sitting labrador, sitting tabby/black cats, pigeon, gull, crow,
  soaring hawk (1.29 m wingspan); procedural flapping flock birds
  (~190 tris each). Walkers stay on sidewalks/park paths/boardwalk/
  bazaar, never roads/sea; pause to sniff; step aside at 1 m; follow
  dog (park golden, ≤20 s, 2.5 m, park-bounded, gives up if player
  drives); birds 20–55 m; night roosting (hawks + 2 flocks roost, park
  flock keeps 3). Tiers: Low 13 ~38k tris / ~23 calls; Medium 29 ~80k
  / ~53; High 41 ~111k / ~77. Natural stride speeds measured per model
  (golden 1.08, shepherd 1.18, dachshund 1.03, cats 0.72, kitten 0.40
  m/s). Bazaar animal lines x=-122/-128 (NPC lines x=-110/-140 run
  through shop buildings — found issue, fixed in W13: side walkers
  moved into the lane -128/-122). CDP screenshots NOT run (probe ready).
- W40 new characters: 208/208, 9 PENDING (coordinator patches); 4 new
  playable (no download): Bilal (Remy, Lucky +15% mission coins, unlock
  M6), Kamran (Remy, Medic heal +50%, unlock M7), Usman (Adam, Dealer
  vehicles −15%, unlock M8), Hina (Megan, red cap, Ghost stars fade 3s,
  unlock M9); locked 4 byte-identical; pre-existing gap found:
  setOutfit()/varyNPCAppearance() tint Danish via Topmat etc. — names
  don't exist on Adam GLB, silently no-op (patch W40-1j fixes); Mixamo
  shortlist ranked (Boss, Racer, Sporty Granny, Big Vegas, Abe, James);
  zero new clips needed (65-joint skeleton shared). W40-6f (Ayesha −20%
  at street shops) NOT applied silently — owner decision pending.
- W41 snow weather: 55/55; modules/city-snow.js (22,658 bytes); two
  Points layers (near 400, size 1.15, fall 2.2–3.5 m/s; far 1100, size
  0.5, fall 1.6–3.0 m/s) sharing one painted 64×64 canvas texture (soft
  6-armed crystal, glowing centre); 70×32×70 m box centred on player,
  wrapping in-box, recycling to top, never below ground; snowAmount
  lerps 0.7/s; tiers via setDrawRange: Low 300 / Medium 700 / High 1100
  / Ultra 1500. Coverage via material-swap registry (roofMat/ground
  whiten in one write; restore() returns exact originals — harness-
  proven); roads stay dark (ploughed), facades/glass/neon unregistered,
  mountains already white-capped. Pure rules: resolveWeatherSelection
  (rain/snow mutually exclusive), weatherModeAction (Auto → auto-weather
  on + clear; Clear/Rain/Snow → auto off + that weather). Perf: Ultra
  update 0.50–0.71 ms/frame headless over 600 frames. Fog proposal
  (+0.0015 haze) NOT applied — W23 decided fog stands. No visual check
  (probe ready; screenshot real game in snow, day + night, after
  wiring). setWeather('snow') was a no-op pre-patch (guard 'clear'|
  'rain' only) — W13 applied §2 and flipped the harness check.
- W42 mini-games verification: 110/110 (4 runs); Coin Rush + Parking
  Master both broken live pre-fix, FIXED by one hunk directly edited in
  index.html gameHooks.getPlayerPos (~2521) — while driving return car
  position + heading (player group stays frozen at car-entry point;
  player.update runs on foot only); old hook: car in bay 95 s → failed,
  0 coins (bug reproduced); fixed: perfect +150, sideways → partial
  +50 (no false perfect). Coin Rush payout = collected, capped at 200
  (8 coins pay +8, not +200); Parking Master bay (154,28), 2.8×5.0 m,
  perfect ≤30 s +150 / good +100 / partial +50, 90 s limit; no
  double-grant; CDP probe ready, not run.
- W43 quality-switch / never-hang: 88/88 (3×); BLACK-SCREEN ROOT CAUSE
  found + reproduced live (CDP, real settings-panel taps, 17-min run):
  (a) applyQualityLevel clears the canvas buffer TWICE per switch
  (setPixelRatio() calls setSize() internally in three r160, plus an
  explicit redundant setSize() — canvas.width assignment clears the
  drawing buffer; no preserveDrawingBuffer, so the #05060f page
  background shows = black; renderer recreation ruled out — only 2
  WebGLRenderers exist); (b) next frame STALLED: applyAnisotropy()
  sets needsUpdate on ALL 356 textures (~152 MB pixels) in one frame
  on every anisotropy-crossing switch (167,414 tris, 1,353 meshes, 642
  materials) + synchronous shadow-map dispose/rebuild. Live: Low→Medium
  first frame 45.1 s after tap (3.76× steady-state), zero sampler
  activity; Medium→High NO frame within 72 s; Ultra→AUTO settled
  {lvl:0, mode:'auto'}. Fix Q1+Q2 (Q1 drops redundant setSize, spreads
  anisotropy re-uploads max 12/frame from animate(); Q2 last-frame veil,
  1500 ms safety timeout); W28 G1 (4096 map) lands WITH Q2, never alone.
  AUTO default verified correct, no fix needed (fresh profile starts
  AUTO; memory ≤2 GB or cores ≤4 → weak/Low/HD-cap; capable →
  Medium/FHD; persisted autoLevel wins; live: AUTO dropped to Low on
  weak-profile headless device). Never-hang safeguards hold (scaler:
  severe drop 1.0 s, moderate 5.5 s, floor Low, auto never above High,
  30 s step-up cooldown, one GC hitch never steps; boot 17 chunk yields,
  fracs monotonic). Finding Q8b: snow update() loops all 1500 flakes
  every frame — setQualityLevel only narrows GPU drawRange, so Low pays
  ~100% of Ultra CPU (Q8 wiring + Q8b in W13). Mobile-app bar gaps:
  NO webglcontextlost handler and NO visibilitychange handler anywhere
  (SPEC Q5: paused veil + restore + forced render on return). R13 new
  content unwired at W43 time = zero runtime cost.
- W44 ETS2 look + new sources: 141/141; modules/city-ets2-look.js
  (roundabout greenery on both islands — grass disc, 1 tree, canopy
  base 2.10 m above driver eye, 3 shrubs each; construction scaffolding
  on 2 sites — Market Hall west wall, EW-avenue shop; steel standards,
  2 timber decks, diagonal brace, green safety net, bilingual sign
  UNDER CONSTRUCTION / زیر تعمیر; 2,044 tris, 6 draw calls; zero
  collider overlap vs 1,315) + modules/city-cockpit.js (camera-attached
  in-cab cockpit: dashboard bottom ~25% of frame, live speedometer
  canvas dial redrawn only when integer km/h changes, 2 side mirrors,
  fallback steering wheel hidden by default; HONEST LIMIT: mirrors carry
  a PAINTED reflection, not a live render target — a second render pass
  per mirror would cost a full scene re-render on a phone). 6-point
  audit: roads (bare islands — built); sunlight (W34-owned; flat-colour
  sky vs ETS2 gradient — spec W44-5); buildings (scaffolding — built);
  bus (procedural still default; best is 3DAssets bus — spec W44-2,
  depends on W16 P0 + W27 P-CAR); first-person (bus camera sat at bus
  CENTRE, driver at z 4.2; real mirrors 55–61° off-axis vs ~47°
  half-FOV, invisible in FP — seat-table spec W44-4 + cockpit built);
  traffic (8 cars + 2 buses + tram + bike, ZERO trucks — spec W44-5,
  W10-owned file, +2 trucks + Double Decker + minibus; "0 trucks" gap
  already closed by W16 P6; Box Truck GLB obtained by W13 — 3DAssets
  CC0, 204 tris, assets/ets2/3dassets-box-truck.glb, verified loading;
  traffic wiring still left). 14 new GLBs to assets/ets2/ (3DAssets CC0:
  City Bus Single Decker 956 tris with door/roll animations — new
  default-bus candidate, beats Vinish 3,093 tris no anims; Double Decker
  1,160; Minibus 836; Pixel Bus 600 alternate; Bus Stop Pole 132;
  Shelter 192; Traffic Light 156; lowpoly.download royalty-free:
  Townhouse 7,016; Apartment decimated 20,720→8,282; Cottage 2,944;
  Bakery 4,913; Shop 4,768; Bus Station 5,174; Petrol 2,055 spare — do
  NOT place, W5 pumps exist). All ≤25k TRUE tris, minY 0, brand-string
  scan CLEAN, Cycles-render verified (34 renders). New sources also
  documented: 1DesignTool (Stacked apartments 4,008 tris — GLB URL not
  yet obtained), AmbientCG (CC0 textures), Gobkit, Sloyd (CC BY), Meshy,
  aggregators; sign-in sources listed only. CDP probe ready, not run
  (W44-1/W44-3 wiring pending coordinator — applied in W13; probe
  still unrun). Open: 1DesignTool GLB URL; lowpoly street-kit ZIP URL
  (Box truck for W44-5 — obtained by W13 from 3DAssets instead);
  bus-shelter front-glass view to confirm at integration — not
  confirmed.
- W45 input fixes (R12 live-check FAILs 2+3): 31/31 after integration;
  ROOT CAUSE 1 — 2D real-key taps = zero movement: FRAME-RATE TAP LOSS,
  NOT a 2D routing bug (keydown on window sets keys[e.code]=true
  unconditionally; inputVector() viewMode-agnostic; walk uses moveYaw=0
  in 2D so W = screen-up/north, same speed/collision as 3D; at ~1 FPS a
  tap's keydown+keyup ~120 ms apart both fall between two frames, so the
  game never sees the key — 13 taps = 0 m; E/Space edge-triggered,
  immune). Fix spec A: tap latch (movement-key keydown latched until
  inputVector() consumes it next frame; ≥1 frame of input per tap).
  ROOT CAUSE 2 — sedan E mounts the bike: THE SEDAN SPAWNS OUT OF E
  RANGE (ENTER_DISTANCE 4.2 m; free bike at (-3,-10), 3.6 m from spawn —
  always in range; SPAWN/grant findRoadsideSpotNearPlayer() returns
  first clear shoulder spot 3–15 m away — from spawn (0,-8) ~6.3 m,
  OUTSIDE E range; nearestCar() skips the sedan entirely; toast lied
  "Parked right here" for any 3–15 m placement and was invisible in the
  live build — z-10 behind the shop; W5 fixed z-46 in the game folder,
  never deployed). Fix spec B: nearestCar = NEAREST wins, ties within
  1.0 m broken by FACED vehicle (dot product) — replaces W5's
  faced-wins rule; prompt + E share the function. Spec C1: try an
  immediate ~3.6 m ring first (guarded by nearSpotClear). Spec C2:
  shared nearSpawnMsg() — "right here" only when dist ≤ 4.2 m, else
  "Parked nearby (X m away) — walk up and press E", all 4 toast call
  sites. Harness: 13 taps WITHOUT latch = 0.00 m, WITH latch = −0.67 m
  north. Correction: r13-notes claimed W5's 2D proof was "code-driven,
  NOT real keys" — wrong; W5 A11/B5/B6 used real Input.dispatchKeyEvent.
  Open observation: live check saw a YELLOW sedan, but sedan default
  paint is blue (0x2f6fd0; yellow is the taxi) — possibly persisted
  repaint or night lighting; probe records model id + actual paint.
- W46 mission HUD + camera (R12 live-check FAILs 4+7): 35/35 (2×);
  ROOT CAUSE — ONE DEFECT EXPLAINS BOTH: index.html animate() distance
  line player.getPosition().distanceTo(missionTargetPos), but
  player.getPosition() (characters.js L1110) returns a plain {x,y,z}
  with NO .distanceTo — every frame of every mission with a target threw
  TypeError, killing animate() before updateHUD() and before
  renderer.render(). Line showed only the title because updateHUD is the
  sole writer of #missionText and "Grand City Chase" is only its initial
  HTML (free roam passed — missionTargetPos null, no throw). Camera
  stuck high bird's-eye because the throw skipped rendering, freezing
  the canvas on the last pre-mission frame (menu orbit y=11 / 2D y=55)
  while chase-camera math kept converging; Q opens the weapon wheel,
  whose early-return branch RENDERS — a fresh frame with the converged
  chase camera (verified by grep: no key cycles the camera, Q = wheel
  only). FIX (direct edit, W42 precedent): index.html L6195 →
  playerPosVec.distanceTo(...) — the real Vector3 the loop already
  maintains (mode-aware: car/plane/player), also cures distance going
  stale while driving. Independent camera defect (still live after the
  throw fix): mission start never touches viewMode, which persists in
  settings — a player starting a mission from 2D keeps the y=55
  bird's-eye view all mission, with no key to escape (specs P-W46-1/2:
  mission start restores 3D + snap flag, consumed by walk/fly/drive
  camera branches). Also spec'd: dead missionSystem.active.title branch
  (writes undefined) and 1-frame stale phase label on step advance
  (missions.js phaseLabel uses pre-advance binding). Regressions: W25
  65/65, W24 204/204. CDP probe ready, not run (sibling Chrome live;
  camera checks correctly FAIL until P-W46-1/2 land).
- W47 traffic lights + clock (R12 live-check FAILs 5+6): 46/46 on patched
  scratch copy (real folder 31/31 + 15 SKIP pre-patch); ROOT CAUSES
  proven headless: (a) "All lit at once": OFF LAMPS TOO BRIGHT — old
  cycle painted unlit dots at 0.25× colour; dots are unlit
  MeshBasicMaterial, so at 25% all three stay visibly coloured in
  daylight; phase logic itself was already correct (group A lit exactly
  one lamp at a time). Fix: off level 0.06 (dark lens), lit:dim contrast
  16.7:1 instead of 4:1. (b) "Never changed": GROUP B NEVER DRIVEN —
  city-roads.js returns two dot sets A and B, but world.js only ever
  wrote A; B red stayed LIT a whole 14 s cycle while A cycled correctly
  — 6 B lights frozen red forever, day and night; W10's opposite-phase
  patch was never applied to world.js. Contributing, not fixed: at ~1
  FPS the dt clamp makes the 13.5 s cycle take 270 s real — a light
  looks frozen (clamp is a global perf guard, untouched). (c) NIGHT
  CLOCK BACKWARD — THE LIBRARY CLOCK, NOT THE CYCLE: no HUD game clock
  exists (R11 removed it); mission countdown correctly counts down;
  timeOfDay is monotonic (proven across dusk and midnight wrap); the
  university library clock was driven by ELAPSED REAL SECONDS — minute
  hand one turn per 2 min, hour hand per 24 min (30× fast), resetting
  to 12:00 every boot/reload; pure-math proof: elapsed 1020 s reads
  08:30, elapsed 846 s reads 07:03 — exactly the R12 readings, i.e. a
  reload between readings. Fix: hands driven by timeOfDay (tod × 24 h).
  Delivered: modules/city-trafficlights.js (createTrafficLightDriver
  painting both phase groups via W10's trafficLightPhase, off = 0.06,
  degrades gracefully if a set is missing) + direct edit
  modules/city-newdistricts.js (clock hands tod-driven with elapsed
  fallback; getLibraryClock() debug accessor). Spec A supersedes W10
  spec A item 3 — apply W47's instead, never both. Spec C: ped-signal
  off-level 0.25→0.06 in city-pedestrian.js (same defect, lands with
  W33's wiring). CDP probe ready, not run (sibling W43 Chrome live).
- W48 NPC props + frozen NPC + bus doors (R12 live-check FAILs 8+9):
  66/66; ROOT CAUSE 1 — NPC PROPS: THE UNIT BUG. Mixamo GLBs are in
  centimetres (Armature scale 0.01). A prop parented to the RightHand
  bone renders at 0.0053× on arslan — the "0.09×0.16 m phone" is
  0.5×0.9 mm, invisible at any distance (proven by GLB JSON, direct
  probes, harness §2: 6/6 phones <0.005 m, 0.10–0.24 px @8 m; R12
  close-ups verified the raised-arm POSE, never the phone mesh).
  Contributing: only 14/110 NPCs ever got a prop, no bag kind existed,
  phone near-black, food/drink hidden while walking. ROOT CAUSE 2 —
  FROZEN NPC: following-player pause + idle clip + sub-mm phone (phone
  walker paused by separation at 1.2 m; a FOLLOWING player holds it
  indefinitely; crossfades to idle; phoneHeld overlay keeps the arm
  raised; idle arm motion 0.060 rad — invisible at play distance; phone
  sub-mm, so the arm read as empty; repro: 20 s followed, moved 0.500 m,
  arm range 0.039 rad). ROOT CAUSE 3 — BUS DOORS: trigger works, panels
  invisible (traffic-bus doors open: 5 s dwell, slide ±0.7 m, first full
  open 165 s into the loop; panels are dark glass lightness 0.01 on a
  glass-sided bus; drivable-bus auto-doors work today, but W27's
  not-yet-applied GLB fleet swap would delete them — vinish-bus.glb has
  no door nodes). Delivered: modules/city-npc-props.js (658 lines) —
  scale-compensated props (phone 18, food 6, drink 6, bag 22, chatDrink
  4; 53/110 NPCs = 48% carry a prop, was 13%; every phone ≥0.154 m,
  ~18.1 px @8 m), freeze watchdog (8 s bound, nudges frozen walker
  1.5 m on), framed bus doors (light lower panel + recess + step light)
  returning the exact busDoor contract existing code already drives.
  Harness: followed victim moved 3.00 m (2 nudges); 60 s global sim
  worst VISIBLE static 5.8 s (bound 8 s). Corrections: "moved >5 m" bar
  was wrong (following player re-pauses victim after each nudge);
  "home walker static 17.1 s" was a PROBE ARTEFACT (the window was
  exactly the walker's inside period — reappears at the same door point;
  manual poseSkinnedNPC moved the "frozen" walker 0.126 m in one call).
  WEAPONS FLAG (not asserted): handheld.js attachWeapon adds
  metre-sized weapons to the hand anchor with no scale compensation —
  same unit-bug class; CDP probe spot-checks a weapon's world size; if
  sub-mm, that's a separate worker's fix. CDP probe ready, not run.

### Integration (W13) — what landed + what broke
- All 47 worker harnesses GREEN after integration (scoreboard above).
  Game state: 15 missions, 21 locations, 67,225 coins 3★ grand total,
  ~1790–1800 live colliders (R12: 1315), 118 NPCs (was 110).
  TRANSPORT: 33 distinct drivable/rideable models (26 land + 4 water +
  2 rail + 1 plane) vs the owner's ~43 — a 10-model gap to confirm with
  the owner.
- Wiring completed: W31 P4 (forest walker paths + 6 NPC spots in
  city-people.js — was missing); W17/W18/W2 verified fully wired (rail
  board+exit+prompts+platform Y; boat/ferry/yacht drive branches + exits
  + speedo + ferry HUD); test copy merged (gcc-r8-check/, import map
  re-patched to ./vendor/three/, vendor intact); Box Truck GLB obtained
  (3DAssets, CC0, 204 tris, assets/ets2/3dassets-box-truck.glb, verified
  loading).
- CRITICAL BUGS FOUND BY CDP + FIXED (all would have blocked the game):
  (1) TDZ — game never booted. W13's W31 forestTier edit referenced
  currentSettings (a let at index.html:2210) at lines 1350/1371.
  ReferenceError, game never booted (CDP: gcc=false for 286 s). Fixed to
  earlyBootLevel (same tier mapping). (2) setHeadlights null crash —
  game could never enter play. Ambulance/firetruck/garbagetruck builders
  returned beam: null; createVehicle's setHeadlights(false) threw,
  aborting module evaluation so let screenPhase never ran. Fixed with
  real SpotLight beams in all three builders + a guard in setHeadlights.
  All 23 vehicle models now create cleanly. (3) Per-frame
  player.position error (W13's rail wiring). player has no .position —
  only getPosition() + group. W13's rail lines at index.html:6569
  (animate, every frame), 3338, 6719 threw constantly, aborting each
  frame after the rail line. Fixed to getPosition() /
  player.group.position.y. (4) Rail board() silent fail. city-rail.js
  board() expects a THREE.Object3D (.position/.visible); index.html
  passed the player object, so boarding always returned null. Fixed to
  pass player.group (like boat/plane/ferry). (5) Wagon spawned in the
  sea. W16 P6 wagon at z=200 (coast z≈164) — moved to z=140. Caught by
  W10's sea-breach check. (6) W48 freeze root cause. Inverted
  ped-routing legs (from > to) pinned walkers at their start; fixed with
  min/max clamps at 3 sites. Walkers now move 52–98 m in 60 s (was 0 m).
  (7) Bazaar walkers through shop buildings. Side walkers at x=-140/-110
  walked behind the stall rows; moved into the lane (-128/-122).
  (8) group scope bug. city-cricket.js / city-leisure.js used bare group
  (undefined) — fixed to ctx.group.
- CDP results: W45 PASS (run 5, 1200 s): booted in 101 s, entered play,
  phase 'play'. 2D 13×W taps: TRUE — player moved (0,-8) → (0,-16.67),
  dz=-8.67 m (the R12 FAIL is fixed: real 2D keys move the player). 3D
  13×W taps: TRUE — dz=-8.37 m. Sedan: shop opened, grant toast
  "Unlocked: City Sedan — FREE! … press E to drive!" Report:
  cdp-evidence/r13-w45/report-r13-w45-2dkeys.json. The sedan-E drive
  step itself was cut off by the 1200 s timeout — STILL UNVERIFIED BY
  CDP. W36 video-play: INCONCLUSIVE. Phase A returned "VIDEO DOES NOT
  PLAY" with all-null samples, but the probe was killed by a runtime
  restart before Phase B ran (nulls are consistent with Chrome dying
  mid-test). File verified directly: H.264 1280×720 24fps + AAC, 10.0 s,
  8.4 MB, valid; <video class="gcc-logo-video"> is created in code; W36
  harness 36/36. Needs a clean re-run on a stable machine. Remaining CDP
  probes not run: W46, W47, W48, W23, W30, W31, W39, W44, W43, W41.
  All 12 READY probes exist in the harness folder. The VM restarted
  twice during CDP work (wiping /tmp and killing long probes); each
  probe needs 10–20 min on this slow machine. CDP probe caveat: every
  R13 probe's sibling-Chrome check (pgrep -f …chrome…) matches its OWN
  shell (phantom PID) and aborts. Workaround: run a /tmp copy with the
  check bypassed (verify no Chrome via ps first). The probe scripts
  should be fixed to exclude the shell PID.
- sw.js gcc-v14 → gcc-v15 + all new modules/GLBs in CORE; Vinish CC BY
  credit lines in CREDITS.md (W0/W2/W16/W27/W29/W31/W32/W37/W39/W44);
  tri cap 160k → 175k; stale assertions fixed (final-check 8 missions,
  check-r13-w9 10 missions → 15); W23-1 far plane 800→1200 m applied.

### Verification state
- All 47 worker harnesses green (see scoreboard in r13-w13-notes.md).
  W45 CDP PASS (real 2D keys move the player — the R12 FAIL is fixed).
  W36 video-play INCONCLUSIVE (needs clean re-run). 10 CDP probes not
  run (W46, W47, W48, W23, W30, W31, W39, W44, W43, W41) + W45 sedan-E
  drive step — all READY, each needs 10–20 min in a quiet window, one
  Chrome at a time. VM restarted twice during CDP work.
- R12 live-check NOT-VERIFIED items (bridge/beach/Grand Peak climb,
  Mission 9 + rest phase, R12 W6 Phase-B re-check) NOT re-checked in R13
  — still left for the parent's live play check.
- APK v13: build + verify by W14 (in progress at §20 write time —
  versionCode 13 / versionName 2.2, NOT uploaded; parent handles upload).
  See r13-w14-notes.md for the verified result.

### Changed files (deploy list with sizes + SHA-256 in R13-DEPLOY-PACKAGE.md)
Full 594-file inventory (298,196,965 bytes) in R13-DEPLOY-PACKAGE.md.
New modules (23): city-achievements.js, city-animals.js,
city-beachlife.js, city-bicycle.js, city-boat.js, city-cockpit.js,
city-ets2-look.js, city-forest.js, city-fuel.js, city-furniture.js,
city-glb-fleet.js, city-helicopter.js, city-npc-props.js,
city-parking.js, city-pedestrian.js, city-pkvehicles.js, city-rail.js,
city-rescue.js, city-river.js, city-roadfixes.js, city-ships.js,
city-shopgoods.js, city-snow.js, city-trafficlights.js,
city-weaponshop.js (plus city-newchars.js, city-minigames.js from
earlier rounds — verify against the inventory).
New asset folders: assets/vehicles/ (63 GLBs), assets/trees/ (12 + jungle
12), assets/furniture/ (171), assets/props/ (116), assets/animals/ (13),
assets/ets2/ (15), assets/animated/ (21 clips + 5 animals).
Changed: index.html, sw.js (gcc-v15), manifest.json, modules/world.js,
modules/characters.js, modules/vehicles.js, modules/missions.js,
modules/missions-r13b.js (kept for reference, in CORE), modules/police.js,
modules/city-buildings.js, modules/city-people.js,
modules/city-interiors.js, modules/city-roads.js,
modules/city-traffic.js, modules/city-newdistricts.js (library clock),
modules/hd-lighting.js (fog), modules/city-cricket.js,
modules/city-leisure.js, CREDITS.md, CITY-PLAN.md (§20).
Unchanged (do NOT deploy): everything else (including HD-PLAN.md,
hd-prep/, node_modules/, modules/*/module.js draft subfolders).

### Known remaining nits
- CDP probes W46, W47, W48, W23, W30, W31, W39, W44, W43, W41 + W45
  sedan-E drive step + W36 video-play re-run — all READY, none run.
- W27 P-TRAFFIC/P-PARKED (GLB swaps for traffic + parked cars) NOT
  applied — coordinator decision, async GLB plumbing risk.
- W44-5 Box truck traffic wiring (GLB downloaded + verified; "0 trucks"
  gap already closed by W16 P6) and W44-6 traffic-light model
  (3dassets-34229.glb, not wired).
- W32 PS-10 (street/beach/village props — no fixed coords, coordinator
  places). W28 SPEC C (box loaves / jerry cans rebuild, optional).
  W37 §7.2 animals (husky/shiba/fish loaders not wired). W29 Phase 2
  (avenue tree rows — needs phone FPS check).
- R12 NOT-VERIFIED items: bridge/beach/Grand Peak climb, Mission 9 +
  rest phase (locked by design), R12 W6 Phase-B re-check.
- Real-world flags not yet dispositioned: W30 beach props (cone+pole
  umbrellas, 2-box loungers, box lifeguard tower, cone sandcastles);
  W37 boxy-NPC flag (procedural box pivots); W29 Vinish low-poly palm
  flag; W44 bus-shelter front-glass view (not confirmed).
- Owner decisions pending (do NOT apply silently): W24 markerKey spec;
  W40-6f street-shop patch; day fog ~0.0025.
- Transport gap: 33 distinct models vs owner's ~43 — needs owner
  confirmation.
- Carried from §19: bakery ceiling black (unlit roof underside, same
  class as cinema-hall ceiling); oven plain black box; beach
  ground-level shot flat; S11 rest prompt says "Press E — Enter your
  house" but E doesn't enter houses (walk-in only); Arslan's unlock note
  wraps with a lone "2"; no 2nd bus route (avenue shuttle); bike has no
  3D steering-wheel spin; W12 daily-reward CDP tap not done live;
  traffic U-turn overlap (partially fixed in R13 — W10 U-turn bug fixed,
  same-lane following overlap min gap 0.01 m pre-existing, out of scope);
  plane steering in 2D (fixed by W1); parking-lot pad still single-map
  asphalt; M7 night gate — DECIDED and implemented in R13 (W38);
  fog further-thinning proposal — DECIDED in R13 (day 0.0030, W23);
  boot still slow (~68 s weak spoof — W12 chunking attempted in R13,
  17 yields; live boot time not re-measured); tower faces sharing one
  texture; trees now 5-puff clustered (W11 — partly stale, W29/W31 real
  trees now exist); online foundation only (full live multiplayer = v2,
  needs a server).

## §21 — ROUND 14 INTEGRATION RECORD (3 Dec 2026 ~10:02 PKT – )

Round 14 = WEATHER + NIGHT + R13 LEFTOVERS. Owner order 3 Dec ~10:02 PKT:
(A) NEW WEATHER — Murree-style mountain snow, rain, sunshine, rainbow;
(B) COMPLETE everything left from Round 13 (§4 of R13-DEPLOY-PACKAGE.md)
+ animals (cats, dogs, all animals). Owner additions same day: NIGHT +
MOON (~10:05 PKT, same priority as weather); DAY/NIGHT CYCLE + SEASONS
(~10:06 PKT, numbers delegated to us, decided below); MODEL SOURCES
(~10:07 PKT — Mint + Vinish MOST, Sketchfab LEAST, restated explicitly).
8 workers total (W1–W8; W4 = CDP probes). All worker harnesses GREEN after
integration (scoreboard in r14-notes.md; W7 harness anchors updated
post-integration by the coordinator — see below).

### Decided numbers (owner delegated the exact numbers)
- SEASONS — day/night lengths: Winter day 10 min / night 15 min; Summer
  day 20 min / night 8 min; Spring/Autumn day 15 min / night 10 min (the
  R13 values). Phase lengths stay in the owner's 15–20 min range.
  Winter = heavier snow (1.6x) + colder/dimmer light (sun x0.85, tint
  0xcfdcff); Summer = brighter/warmer sun (x1.15, tint 0xfff0c8) + green.
  Existing Day/Night/Auto option keeps working alongside the season.
- GRADUAL transitions — sunset colours → twilight/dusk → dark night over
  ~2–3 min (dusk span golden→night row is 0.10 of the cycle in every
  season: Winter 150 s, Spring 150 s, Summer 168 s, Autumn 150 s);
  sunrise the reverse. NEVER a sudden flip. The old sun/moon disc swap
  was a hard ternary pop — replaced by a crossfade (sun+moon==1 always).
- WEATHER CAPS (per quality tier, never hang a weak phone): rain
  Heavy/Light Low 0/0, Med 700/350, High 1100/550, Ultra 1400/700; snow
  Spring/Winter Low 210/300, Med 490/700, High 770/1100, Ultra 1050/1500;
  Murree mountain snow Low 100 / Med 300 / High 600 / Ultra 1000; totals
  with base snow 400/1000/1700/2500. AUTO weather cycle:
  sun → rain → rainbow → mountain snow → sun. Rainbow appears when rain
  ends, ~75 s fade, day-only, opposite the sun.
- DAY FOG — 0.0025 (was 0.0030 R13/W23; owner ordered distant clarity
  wins — 600 m skyline). Golden 0.0042 kept; night/rain unchanged.

### What Round 14 built, per worker area
- W1 Murree snow: 88/88 + W41 regression 55/55. New modules/city-murree.js
  (27,039 B) + city-snow.js extended (22,978 → 23,557 B, register() API).
  Grand Peak + mountain areas snow-covered; snowfall heavier in the
  mountains; cold mist + bluish light. Zero new models (all procedural).
  Wiring patch spec in r14-w1-notes.md for W2. Visual check NOT done —
  viewer + probe script ready for W4. Caps above. Perf headless:
  Ultra 0.44 ms/frame.
- W2 rain/sun/rainbow/weather-control: 149/149 + W41 regression 55/55.
  New modules/city-weather.js (25,030 B); world.js now clear|rain|snow|
  sunshine + rain intensity + tier caps + sunshine boost (sun x1.35,
  hemi x1.1, fog x0.7, clouds x0.4, day-only) + rainbow + AUTO cycle +
  seasons state (default Spring); Murree wired statically (world.js:124,
  murreeWired true); index.html gains Sunshine + Light/Heavy rain buttons,
  rainIntensity persisted, mission-end restores the player's weather pick
  (W41 §4.6, never applied until now); city-terrain.js W1 §2 mountain
  return; police.js AudioSystem.setRainLevel() (silent-safe). Full
  world.update noon + Heavy rain + Ultra: 4.15 ms/frame headless; 20 rapid
  switches: zero exceptions. Two harness-found bugs fixed (season tint
  clobbered by snowCover; AUTO-cycle dusk drift). Zero new models.
  Visual check NOT done — viewer + probe ready for W4.
- W3 animals: 104/104. W37 loaders wired (husky, shiba, fish — Quaternius
  via Poly Pizza CC0; Vinish pigeon/gull CC BY 4.0; no new downloads).
  modules/city-animals.js 28,958 → 42,020 B. Census at High: 66 animals
  (was 41) — 12 walking dogs, 7 walking cats, 4 sitters, 5 perched birds,
  2 hawks, 23 flock birds, 3 flying Vinish birds, 10 fish; Low 18 /
  Medium 47, never zero. Follow-dog still works. Movement proof: 10 s sim
  — walkers min 4.72 m, fish min 3.00 m, flyers min 22 m; gull wing bone
  flaps 1.04 rad in 1 s. sw.js bumped gcc-v15 → gcc-v16 + all 18 animal
  GLBs in CORE (W39's R13 sw.js spec was never applied — caught now);
  CREDITS.md Animals section rewritten (previously misattributed W39
  animals to Quaternius). TWO W37 spec claims CORRECTED by measurement:
  fish file is 8.02 m (not 0.5–0.7 m) — correct scale 0.075; Swim clip is
  in-place tail wiggle only (no Root.position track) — module moves fish
  along circles in code. Cost: ~206k tris / ~192 draw calls at High
  (Vinish flyers 69k); drop park pigeon flyer first if trimming.
  Regression: R13 W39 harness 129/142 — all 13 failures are outdated
  expectations. CDP visual check NOT run — probe + viewer ready for W4.
- W5 R13 leftover code: 109/109. P-TRAFFIC: 13/20 entries baked to real
  GLB cars (5 dc each; new modules/city-glb-bake.js 15,078 B — quantized
  GLB geometry corrupts under applyMatrix4, fixed by toFloatGeometry
  BEFORE the transform); wagon/dumper/tanker stay procedural
  (dumper/tanker textured, cannot bake). W44-5: 2 box trucks + 2 GLB ring
  buses (double-decker 34196, minibus 34198; GLB door nodes excluded,
  procedural doors on kerb side). W44-6: traffic-light GLB 34229 merged
  into road buckets (~0 dc delta), phases unchanged. PS-10: new
  modules/city-streetprops.js (7,447 B) — 27 props, 23 files, 127 meshes,
  113,069 tris, zero collider overlap. SPEC C: 18 ellipsoid loaves + 2
  jerry cans (city-terrain.js). P-PARKED: 52/52 baked (count corrected
  from 47; mall-west visible delta +31.5% — phone playtest is the final
  word). W29 Phase 2 avenue trees: SKIPPED WITH REASON (+150k visible
  tris, +64–82%; code dormant and verified; tree GLBs NOT preloaded).
  Viewer (r14-w5-viewer.html) + CDP probe (cdp-r14-w5-leftovers.mjs, 14
  screenshots, NOT run) ready for W4.
- W6 real-world flags + decisions + transport audit: 113/113. Beach props
  rebuilt (8-wedge striped umbrellas + valance + finial; loungers with
  cylinder rails/slats/backrest + pillow; lifeguard tower tapered cylinder
  legs + octagonal deck + pyramid roof + ladder; sandcastles stacked
  cylinder tiers + turrets + flag + bucket). Boxy NPCs replaced
  (tapered-cylinder torso, capsule limbs, disc/sphere hair). W29 palm:
  flagged 540-tri palm was already dropped by W29 and never shipped;
  procedural palm improved (curved drooping fronds + 3-nut clusters).
  Bus-shelter glass: CONFIRMED defect (GLB glass opaque alpha 1.0, no
  alphaMode) — fixed in place (alphaMode BLEND, alpha 0.32, roughness
  0.08, double-sided); new file 12,716 B SHA-256
  47d3f5dbc75f175814fc5b2e0e19f08333dd89c4aaaecd9634bba9fa466c0bab (old
  12,672 B); original backed up at backup/ets2/3dassets-34221-orig-opaque.glb;
  shelter GLB not yet wired to any in-game stop. DECISIONS APPLIED:
  W40-6f discount (street-shop call site passes character; proven bread
  20→16, medicine 30→24, phone credit 50→40, juice 15→12 for Ayesha);
  day fog 0.0025 (RECOMMENDED_FOG.day in hd-lighting.js + initial-fog
  literal index.html:1126); W24 markerKey all 3 phases (M9 drive-base→
  m9-base (0,0,−300); M10 pickup-medicine→m10-pharmacy (−10.5,0,−88);
  M10 drive-home→m10-home (−60,0,−134)). TRANSPORT AUDIT: 33 verified
  (26 land + 4 water + 2 rail + 1 air); gap vs owner's ~43 is 10; exact
  pick-list of 21 distinct new types on disk + 11 variants in
  r14-w6-notes.md — parent asks owner: which 10 of the 21? Regressions:
  W30 beach 67/67 PASS; W24 missions 255/255 PASS; W23 visibility 34/8
  — all 8 expected by design (7 = fog change; 1 = stale regex after W2's
  setWeather restructure). No new models downloaded, no CREDITS.md lines.
- W7 night + moon + seasons: 138/138 (run 3x; post-integration 139/139
  after the coordinator updated 2 stale source anchors — see W8).
  New modules/city-moon.js (37,336 B): cratered 256px moon texture
  (9 maria + 14 rimmed craters), sun↔moon crossfade (fixes a real pop W7
  found: world.js swapped discs with a hard isDay? 1: 0 ternary at
  t=0.25/0.85), moonlight curve (0 → 0.85 cool blue-white at full night,
  monotonic), stars dome 150/350/600/900 per tier, wet sheen (same numbers
  as live applyWeather lerp), sea moon-glint plane, seasons (Winter 10/15,
  Spring 15/10, Summer 20/8, Autumn 15/10; dusk/dawn 150 s, Summer 168 s;
  Winter x0.85 + cold tint, Summer x1.15 + warm; snow boost 1.6x for W2).
  API: setSeason()/getSeason()/getDayLength()/getNightLength(). Zero
  external assets (procedural canvas). world.js/index.html untouched —
  patch specs P-M1–P-M12 in r14-w7-notes.md for the coordinator (applied
  by W8). Viewer + CDP probe ready (not run).
- W8 integration: applied all W7 patches P-M1–P-M12 + season hook +
  sw.js CORE additions (city-murree.js, city-moon.js, city-weather.js) +
  river waterMat return (one line in city-river.js) + stale fog comment
  fix (world.js L1207–1209) + city-people.js header fix (54 → 118 NPCs).
  Adaptations (r14-w8-integration-notes.md §1): normalizeSeason NOT
  re-imported (already imported from city-weather.js — duplicate would be
  SyntaxError); W2's `let season` not duplicated; day sun keeps W2's
  seasonSunFactor, does NOT also multiply by W7 scale (would double-count
  Summer 1.29x); Season panel goes after Day/Night (file order is Weather
  → Day/Night, so "before Weather" was impossible); P-M11 anchor is the
  rain-quality line (no setRainEnabled line exists in applyQualityLevel);
  P-M2(a) also passes `season` + `getWetness`. Season hook verified: live
  boot is applySeasonMode (index.html can't pass opts.season into
  createWorldAsync — currentSettings is TDZ there); opts.season boot line
  is the harness path and works. weatherQualityLevel confirmed RESOLVED by
  W2 (declared, written by both quality setters, read at 5 sites).
  Harness re-runs: W1 88/88, W2 149/149, W3 104/104, W5 109/109, W6 113/113,
  W41 55/55, W8-counts 27/27 — all green. W7 132/138 at first (2 stale
  pre-integration source anchors, NOT regressions) — coordinator updated
  the anchors (§3: R13 reference table hardcoded, proven identical
  pre-integration; §7: folded wetSheenFor form) → 139/139.
- W4 CDP probes: RUNNING at §21 write time (started 3 Dec ~10:04 PKT).
  Queue: W46 (mission HUD + camera), W47 (lights-clock), W48 (props),
  W23 (far-views), W30 (beach), W31 (forest), W39 (animals), W44 (ETS2),
  W43 (quality switch), W41 (snow, day + night), W45 sedan-E drive step,
  W36 video-play re-run + R12 not-verified (bridge/beach/Peak climb, W6
  Phase-B) + moon/night-sky verification + W5 leftovers probe + W9
  transport probe + W10 sea probe + W12 water-play probe (added 3 Dec
  ~13:47 PKT). First fixed the sibling-Chrome pgrep self-match bug in all
  probe scripts. One Chrome at a time; does NOT edit game code.
  INTERIM RESULTS (3 Dec ~13:47 PKT — probes still running): W46
  NOT-VERIFIED (15-min wall cap after boot; HUD/camera checks never ran);
  W47 NOT-VERIFIED (CDP starvation, but found real bugs B1 + B2, now with
  W13); W48 PARTIAL (NPC props census 118, phones real size — PASS in
  substance; bus doors NOT-VERIFIED — uncapped dwell poll killed at
  ~95 min; weapon spot-check NOT RUN); W23 NOT-VERIFIED (boot +
  entered-play PASS, 0 far-view shots — eval timeouts); W30 PARTIAL
  (beachLife CONFIRMED wired + live — the earlier "NOT WIRED" was a
  CDP-timeout artifact; 0/4 beach screenshots). PENDING: W31, W39, W44,
  W43, W41, W45, W36, R12 items, W7 moon, W9/W10/W12 probes. The cloud
  browser is heavily starved by SwiftShader on the ~287 MB build (evals
  undefined, screenshots timing out) — slow, not failed. [Full verdicts
  when W4 reports.]

### Coordinator fixes (FIX-FIRST, found by the deploy-inventory check)
- city-camera.js was statically imported by index.html:1027 but NOT in
  sw.js CORE — one of the 6 R13-missed boot modules; the R13 fix commit
  added the file to the repo but never added it to CORE, so offline boot
  would fail without it. Fixed: added './modules/city-camera.js' to sw.js
  CORE (R13 W8 line); sw.js 11,993 → 12,201 B, node --check OK. This is
  exactly the R13 lesson the inventory check exists to catch.
- W7 harness anchors updated post-integration (see W8 above): §3 R13
  reference table + SKY_KEYS initializer check; §7 folded wetSheenFor
  anchor. Harness now 139/139.
- city-lake.js was statically imported by world.js:120 (W10's Grand Lake)
  but NOT in sw.js CORE — same class as city-camera.js; offline boot
  would fail without it. Fixed 3 Dec ~13:50 PKT: added
  './modules/city-lake.js' to sw.js CORE (cache stays gcc-v17 — v17 has
  never been deployed, so the first v17 install fetches the full CORE
  list); node --check OK; inventory re-run: ZERO boot modules missing
  from CORE.

### Round 14 — transport gap closed + sea + own-initiative fixes + water play (3 Dec ~12:15–13:46 PKT)
- W9 transport gap (land/air, 6): SUV (vinish-suv.glb, 2,712 tris),
  Hatchback (vinish-hatchback.glb, 2,478 tris), School Bus (Mint
  mint-schoolbus.glb, 19,632 tris — Vinish school bus is 1 cartoon node,
  no wheels, rejected), Double-Decker Bus (3dassets-34196.glb, 1,096
  tris), Police Car (vinish-police.glb, 2,704 tris), Air-Ambulance heli
  (vinish-heli-airamb.glb, 14,413 tris — shares one flight model via new
  isHeliModel()). All 6 drivable, proven live in sim (60 fps): 31.8–46 m
  in 3 s on the ground, heli climbs from standstill + flies 27.1 m at
  64.8 km/h, rotors spin, exit blocked airborne / works landed. New
  addProceduralWheelsForGLB() in vehicles.js (4 real tyre+rim wheels,
  spin + steer; school-bus built total 20,170 tris). Free public spawns
  (price 0), horn + headlights work, fuel where the class has it.
  Harness 216/216.
- W10 sea: Grand Lake centre (−120, 268), 70×34 m, jetty + sign + 4 fish;
  6 sea creatures swim (whale, dolphin, shark, sea turtle, octopus,
  jellyfish — Vinish Sea Life, CC BY 4.0, all ≤25k tris), 8–25 m / 10 s;
  4 boats rideable + drivable (ro-pax ferry GLB replaces the procedural
  ferry on the same route — ONE ferry in the world; fishing boat,
  sailboat, container ship; ambient loops move, driven 29–67 m / 10 s);
  water tanker (procedural barge, DRIVABLE — ambient 14.4 m / 30 s,
  driven 59.1 m / 10 s); M16 SEA RESCUE (4 phases, 300 s, reward 2000 —
  completes end-to-end, 3 stars, bonus 1000, totalCoins 3000). Bugs fixed
  fix-first: driveFerryUpdate definition/export mismatch (broke EVERY
  world build ~11 min); rand() returned NaN with no args (NO fish or
  creature ever swam — W3's harness had masked it with a stub); tour
  loops + big ships pinned on the south wall z 223 (overshoot + brake-as-
  reverse + steering gate + INVERTED loop steer sign — full laps now
  proven); turtle model-key mismatch; M16 phase radii 8→6 (W24 rule 3–6).
  COUNT (coordinator-verified): 44 distinct models but 43 vehicles in
  the world — the owner's target of 43 is HIT; the +1 model is the
  drivable water tanker from the sea scope. Harness 231/231.
- W11 own-initiative small fixes (all 7 FIXED, harness 57/57):
  mergeGeometries bucket FIXED (proven — the shared M.treeLeafMat
  bucket: 274–290 non-indexed icosahedrons + 18 INDEXED riverside-tree
  cones mixed in, so Three.js dropped the ENTIRE bucket every build —
  hundreds of shrubs/canopies missing city-wide; fix: .toNonIndexed()
  on both cone definitions; 0 merge failures now, recovered bucket
  5,712–6,372 tris); W22 skyline tower ring pushed off the far-east road
  (offender was the FIRST ring r 475–500, guard added to both rings,
  worst stub overlap 0.00 m²); S11 rest prompt fixed ("Walk into your
  house, then tap Sleep"); Arslan unlock-note lone "2" fixed (non-
  breaking space); bakery ceiling + oven fixed (warm emissive ceiling
  slab per shop + steel oven body, dark door panel, warm glow slit);
  bus-shelter GLB (3dassets-34221.glb) wired to all 5 stops (procedural
  shelters removed, sign kept); W23 harness stale fog assertions updated
  (harness-only, 43/43).
- W12 water play (owner order "تینوں", 3 Dec ~13:17 PKT): FISHING at the
  Grand Lake jetty (prompt on jetty end only, E casts a red bobber,
  bite after random 2.5–6 s, E within 4 s reels in an arcing orange fish
  + splash + "+5 coins" toast EN+UR; economy copied exactly from
  basketball — +5 coins, max 3/day, 4th cast refused); SWIMMING in sea +
  Grand Lake (new modules/city-swim.js, 2.4 m/s, group y −0.45, entry
  within 1.5 m of a water AABB moving toward it, exit within 0.6 m of a
  land edge; river stays blocked; 7 water AABBs still block walking-on-
  water; swim clips were already on disk — Quaternius swim + tread-water
  GLBs, all 4 characters; central shore at x=0/10 has no sea AABB — live
  sea access is the open beach past the promenade ends, verified x=120);
  DOLPHIN LEAP + WHALE BLOW (clips verified from the GLBs — Leap 2.00 s,
  root-motion arc peaking 1.6 m; Blow 4.00 s, Spout node 0.001→1.0 — each
  on its own randomised 25–60 s timer + 3 staggered spout puffs; swim
  loops resume after each event). Bug fixed: WATER_AABBS_BY_BODY was
  referenced but never defined — added. Harness 104/104. ACCEPTED
  CONSEQUENCE: M16 phase 3 can now also be reached by swimming on foot
  (slower than the boat, same 300 s limit).
- W13 (spawned 3 Dec ~13:47 PKT) — DONE 3 Dec ~14:00 PKT, harness
  46/46: B1 FIXED (3 Poly Haven CC0 GLBs installed — street_lamp_01-opt,
  modular_street_seating-opt, outdoor_table_chair_set_01-opt; W30 had
  already downloaded + optimised them 2 Dec, they were never copied into
  the game; fresh Poly Haven download currently impossible from the
  sandbox — api.polyhaven.org HTTP 522; 13/13 beach props swap to GLBs);
  B2 ALREADY FIXED BY W11 (0 merge failures in a full instrumented build;
  W47 ran ~05:32 PKT, W11's fix landed ~12:24 PKT, index 274 matches
  W11's diagnosis exactly — no game code changed). Regressions green:
  W10 231/231, W3 104/104, W12 104/104, W11 57/57. Limitation: texture
  decode of the 3 GLBs needs W4's browser re-probe (GLTFLoader.loadAsync
  hangs in headless Node on embedded-image decode — pre-existing).
  Open nit (recorded, not acted on): mergeParts() city-beachlife.js:390
  has no null guard — unreachable today, leave for a future worker.
- W14 mosque + prayer (owner Addition 5, 3 Dec ~14:53 PKT) — DONE 3 Dec
  ~15:23 PKT, harness 82/82: "Jamia Masjid Grand City / جامع مسجد گرینڈ
  سٹی" at centre (65, −60), door south toward the EW avenue. 22×22 m
  enterable hall, 4 minarets, pointed-arch entrance + gold crescent,
  10 warm-lit arched windows, courtyard + ablution fountain, 2 cypress
  trees, 2 lamps, EN+UR sign, 🕌 POI. Interior: 5 carpet rows, mihrab +
  gold crescent, minbar, shoe rack, 4 swaying hanging lamps. 17 colliders
  (walls block, doorway open). Model: Mint "Domed Stone Mosque" GLB
  (CC0, direct download, no sign-in), 19,040 tris, used ×9 as the dome
  crown (top 23.5 m); hall/minarets/interior procedural + procedural
  fallback dome. Prayer: 5 NPCs inside (white cap + tasbih, hands
  folded, bowing on shared 6 s cycle, staggered), 2 walking NPCs on the
  avenue↔door path; player prays via E or life-panel button (faces
  mihrab, cap + tasbih appear, 12 s = two cycles, auto-completes,
  E/movement ends early, never leaks into driving/missions/swimming).
  Pose is procedural (no bow/pray clip on disk; standing + bow only, no
  sujud). Bug fixed: Mint GLB origin is its vertical centre, not its
  base — it hung through the roof (down to y −2.4); placeGLBDome now
  measures + lifts the clone (top exactly 23.5 m). W16's mihrab
  ShapeGeometry one-line fix is in the file (L492).
- W15 logo-video fix (owner report, 3 Dec ~14:54 PKT) — DONE 3 Dec
  ~15:02 PKT, harness 53/53: createSplash decision window 15 s → 5 s
  (slow/no-video worst case 17,500 ms → 7,500 ms); tap during deciding
  now SKIPS after at most one play retry (handleDecidingTap replaces
  gestureRetry, deleted; first tap = 1 retry + 1,000 ms grace, second
  tap skips immediately; canplay in grace rescues the video; taps
  within 400 ms count as one). 3-retry + error + ended + 12 s cap +
  __gccBootVideo logging intact. Bug hit BOTH the live link and APK v13
  (video file present + md5-identical on both — shared-code fault, one
  fix covers both).
- W16 fast start (owner order, 3 Dec ~15:00 PKT, HARD) — DONE 3 Dec
  ~15:23 PKT, harness 45/45: menu-first restructure in index.html (no
  top-level await; world builds in background; character GLBs never
  block the menu — 8 s cap, upgrade-on-arrival; heli/furniture gated
  3 s max; Play gate via whenPlayReady() with loader overlay; SW
  registration deferred 12 s after splash). BEFORE: sequential critical
  path ~3,735 ms + splash, structural worst case on a slow phone
  matching the owner's ~60 s. AFTER (headless localhost): menu-ready
  664 ms this run (920–1,280 ms across runs) + splash. No-hang proved.
  THE 15 S CLAIM IS NOT YET PROVEN ON THE PHONE — W4's CDP probe
  (cold Fast-3G + warm runs) + the owner's playtest are the proof.
  W12 boot harness re-based R13→R14 (27/27).
- APK v14 BUILT 3 Dec ~14:24 PKT (BUILD SUCCESSFUL in 3m 2s):
  ~/workspace/grand-city-chase-v14.apk — 207,167,672 bytes (~197.6 MB),
  SHA-256 5e8f27e6efe58f011e4d3502ded837a9e1d5699a3a99071f9b737154d584a598,
  MD5 ea9b5ba5157ddb5bd8cb9916f51665a9; package com.grandcitychase.game,
  versionCode 14 / versionName 2.3, landscape, targetSdk 35. Content
  harness check-r14-w14-apk.mjs: 75/75 PASS (all R14 files present, md5
  matches for 20 files, missions 1..16, sw.js gcc-v17, drafts absent).
  Parent delivers via Google Drive. Build log: BUILD-LOG-v14.md.
- OWNER PLAN 3 Dec ~14:17 PKT — R14 IS THE FINAL ROUND FOR NOW: owner
  does the final check himself (playtest + report every shortcoming);
  after his playtest, if all problems are solved, GTA work PAUSES here;
  later updates come slowly, one at a time. Do NOT start Round 15 — wait
  for his verdict. His exact check-list is R14-DEPLOY-PACKAGE.md §6
  (missions 1–15, M16 boat mission, fishing, swimming, weather, moon,
  animals, transport count). W4 keeps probing in the background but does
  NOT block the package — the owner's phone is the real check.

### Verified state (R14, harness-measured 3 Dec 2026 — updated after W12)
- Full world build (W8, pre-W9/W10/W11/W12): 371,728 tris; 2,826
  meshes / 2,952 draw calls; visible spawn-N 179,156 tris, spawn-S
  235,935, mall-W 223,926; colliders 1,820. Current build (W10): 1,834
  colliders, full build GREEN (4,268 ms).
- Missions 16 (M16 Sea Rescue added — 4 phases, 300 s, reward 2000,
  3-star total 3950; grand 3-star + unlock total 71,375). Transport 43
  world vehicles (32 land + 8 water + 2 rail + 1 air) / 44 distinct
  models. Animals 76 at High (66 + 6 sea creatures + 4 lake fish);
  fish 14 (sea 6 + river 4 + lake 4). NPCs 118.
- Seasons timed by the real clock: Winter 10/15 (1500 s, dayEnd 0.65),
  Summer 20/8 (1680 s, dayEnd 0.9643); midnight snap → moonOpacity 0.9,
  stars visible; stars 150/350/600/900 per tier; river + lake waterMats
  registered (count 2); Winter phase flip lands at 0.68.
- Deploy inventory (r14-deploy-inventory.py, regenerated 3 Dec ~15:25
  PKT after W14 — FINAL unless W4 turns up a bug): 592 deploy files,
  306,020,160 bytes (291.9 MB); 19 excluded local-only (HD-PLAN.md, 7
  asset MANIFEST/README .md files, 5 draft module.js + 5 draft README.md
  files, node_modules symlink). Static-import closure from index.html: 67
  modules, ZERO missing on disk, ZERO missing from inventory. sw.js CORE:
  188 entries, ZERO missing on disk, ZERO boot modules missing from CORE
  (after the city-camera + city-lake fixes). Cache gcc-v17. One dynamic
  import: city-murree.js from city-weather.js:524 (also statically
  imported by world.js:126; in CORE + inventory).
- Harness scoreboard: W1 88/88, W2 149/149, W3 104/104, W5 109/109,
  W6 113/113, W7 139/139, W9 216/216, W10 231/231, W11 57/57, W12
  104/104, W13 46/46, W14 82/82, W15 53/53, W16 45/45, W24 268/268,
  W44 141/141, W41 55/55, W8-counts 27/27, W12-boot 27/27.
  W27 95/97 (2 fails = APK-sync deploy state, resolve at APK v14
  build). W30 Node relative-URL artifact is a known harness
  limitation, not a game defect.

### Model sources + licences (R14)
- Mint (mint.gg, CC0) + Vinish.dev (CC BY 4.0) MOST; Sketchfab LEAST —
  only what the first two lack (none needed this round — no Sketchfab
  sign-in attempted, no Sketchfab shortlist needed). Quaternius via Poly
  Pizza (CC0) for husky/shiba/fish; Vinish pigeon/gull (CC BY 4.0);
  3DAssets (CC0) box truck / traffic light 34229 / double-decker 34196 /
  minibus 34198 (CREDITS.md updated). W1/W2/W7: zero new models (all
  procedural). W5: Mint cars EXCLUDED (19k tris + textured, cannot bake).
  No real brands/logos on any model. All vehicles ≤25k tris.
  CREDITS.md updated (W3 animals rewrite + W5 3DAssets lines + W9/W10
  Vinish/Mint/3DAssets lines + W10 Vinish Sea Life line). W9/W10: Mint
  school bus (CC0), Vinish SUV/hatchback/police/air-ambulance/ferry/
  fishing boat/sailboat/container ship + Sea Life creatures (CC BY 4.0),
  3DAssets double-decker (CC0). W12: Quaternius swim + tread-water GLBs
  were already on disk (CC0) — no new downloads, no CREDITS.md change.
  No real brands/logos on any model. All vehicles ≤25k tris.

### Still left (honest list — carried into R15 / owner questions)
- W4 visual verdicts PENDING (see above — the eye-check for W1 Murree,
  W2 weather, W3 animals, W5 leftovers, W6 flags/shelter glass, W7
  moon/seasons, W9 transport, W10 sea, W11 fixes, W12 fishing/swimming/
  leap/blow, W14 mosque + prayer, W15 splash, W16 fast start + the 12
  R13 probes + R12 not-verified bridge/beach/Peak).
  SWIM_Y = −0.45 depth tuning + swim-pose look for all 4 characters +
  bobber/line + leap/spout readability are W4's to judge visually.
  Mosque visuals pending W4: GLB texture stretch at ×9 up close, bow
  depth/speed on the real skinned player, night glow balance, cap fit on
  Arslan's head. Splash browser proof pending W4 (slow-video runs A/B/C).
  The 15 s fast-start claim is NOT proven on the phone until W4's CDP
  probe (cold Fast-3G + warm) + the owner's playtest.
- W13 DONE (B1 fixed — 3 Poly Haven GLBs installed; B2 already fixed by
  W11 — 0 merge failures). Open nit: mergeParts() city-beachlife.js:390
  has no null guard — unreachable today (0 null merges), leave for a
  future worker.
- GTA 5/6 GOAL + FULL CHECK (owner direction 3 Dec ~16:05 PKT): the
  finished game must play like GTA 5/6 — driving, missions, free roam,
  on-foot + vehicles, world interaction, same style of play. R14 must
  be built AND fully checked before delivery — no unchecked work handed
  to the owner. W20 system sweep IN PROGRESS (every system one by one);
  W21 own-initiative small completions AFTER W17/W18 land + W20's
  findings. OWNER CHECK-IN ~18:00–19:00 PKT: counted done-vs-remaining
  summary to be ready by then.
- MULTIPLAYER v2 — MANDATORY NEXT STEP after the owner's R14 playtest
  (owner confirmation 3 Dec ~15:40 PKT — NOT part of R14): Photon
  Realtime app "Grand City Chase", App ID
  3b6fd517-b83f-41bd-9be5-56455cc7aece, free tier 20 CCU, 60 GB traffic;
  target 3–4 players together, up to 20 at once allowed and fine.
  PLUS (owner order 3 Dec ~15:42 PKT): in-game VOICE CHAT + TEXT CHAT
  between players (Photon Chat for text; Photon Voice for voice, mic
  permission + push-to-talk). PLUS RACE MODE (owner order 3 Dec
  ~16:00 PKT): all 3–4 players play the SAME mission, first to finish
  wins, winner gets reward + coins (exact amounts set in v2 build). EASY ONLINE CONNECTION (v2 requirement):
  smooth play, no lag/hang; good phones full quality, normal phones
  AUTO setup (AUTO quality default — standing rule). No mistakes.
- PERFECT-GAME ORDER (owner 3 Dec ~15:42 PKT): the game must be
  PERFECT before players join — no problem running/playing, nothing
  missing, no incomplete work. Completeness sweep re-verified 3 Dec
  ~15:45 PKT: package §4 lists all 11 known incomplete items with
  reasons; W27 humans closed at 97/97; the owner's final playtest
  decides.
- Phone playtest is the final FPS word for: parked mall-west visible delta
  (+31.5%, +69,838 tris — the full mall lot), props spawn-south (+60,209
  tris), traffic bake deltas.
- W29 Phase 2 avenue trees: dormant path, harness-verified; activate only
  after a phone FPS test of Phase 1, or after a dec1250 pass (~+75k
  instead of ~+150k). Preload the 5 tree GLBs in index.html when activating.
- Transport gap: CLOSED — 43 world vehicles / 44 models (owner's ~43
  target hit 3 Dec; the +1 model is the drivable water tanker).
- Mixamo gap list for the owner to download himself (W37 §5.2): 10 clips —
  Wave, Lie Down, Sleep, Carry Idle, Dive Into Water, Climb Out Of Water,
  Fishing, Lean On Wall, Selfie, Point (exact search URLs in
  r13-w37-notes.md). NOTE: swim/tread-water clips were found on disk
  (Quaternius, CC0) and swimming ships without Dive/Climb-Out/Fishing
  clips; those three stay on the gap list.
- M16 phase 3 can now also be reached by swimming on foot (slower than
  the boat, same 300 s limit) — accepted consequence of W12 swimming.
- Sea material still unexposed through terrainResult (moon glint plane
  only — no sea-mat gloss registration; river + lake waterMats ARE
  registered, count 2).
- Dumper/tanker/wagon stay procedural; Mint cars excluded; 6 PS-10 models
  dropped on cost (bicycle, wheelbarrow, barrel-wooden, drum-oil,
  parasol-cafe, second dining set).
- mergeGeometries bucket: FIXED by W11 (treeLeafMat bucket — see above);
  W4's B2 index-274 report is with W13 for verification (may be the same
  bucket, pre-fix).
- W22 skyline tower ring: FIXED by W11 (guard added, 0.00 m² overlap).
- Bakery ceiling + oven, S11 rest prompt, Arslan unlock note: ALL FIXED
  by W11 (see above).
- Regression stale expectations still open: W39 13 outdated expectations,
  W28 collider band (1,798 → 1,825+), W27 APK sync (parent's rebuild),
  W30 flaky NPC sim + Node URL-parse artifact (not a game defect).
- Carried from §20: beach ground-level shot flat; no 2nd bus route
  (avenue shuttle); bike has no 3D steering-wheel spin; W12 daily-reward
  CDP tap not done live; traffic U-turn overlap (partially fixed in R13
  — W10 U-turn bug fixed, same-lane following overlap min gap 0.01 m
  pre-existing, out of scope); plane steering in 2D (fixed by W1);
  parking-lot pad still single-map asphalt; boot still slow (~68 s weak
  spoof — W12 chunking attempted in R13, 17 yields; live boot time not
  re-measured); tower faces sharing one texture; trees now 5-puff
  clustered (W11 — partly stale, W29/W31 real trees now exist); online
  foundation only (full live multiplayer = v2, needs a server).
  M7 night gate — DECIDED and implemented in R13 (W38). Fog — DECIDED in
  R14 (day 0.0025, W6).
- OWNER R13 PLAYTEST VERDICT 3 Dec ~16:12 PKT (CRITICAL): R13 live link
  NEVER OPENED on his phone (stuck on loading, no menu); logo still
  not appearing. Target: menu within 15–20 s, then character + mission
  select and play. Fast start is now the TOP priority fix in R14 (W16
  restructure in build; W22 boot-hang hunt + W4 cold Fast-3G probe are
  the proof). He tested R13 (gcc-v15) — W15/W16 fixes are R14-only,
  not yet deployed. Mission design must be good (W17 reminded).
  Fix EVERYTHING in R14, fully checked, then hand over.
- OWNER ASKED FOR R14 WIP LINK 3 Dec ~16:13 PKT: he wants a Round 14
  link — however much is built — to check progress; final link later.
  No R14 link exists yet (live link still R13 gcc-v15); local R14
  build is deploy-ready (package FINAL + APK v14) — deploy is the
  parent's job. M17–M20 + W20/W22 findings would follow in a second
  deploy if the parent deploys now.
- NPC CLOTHING VARIETY (owner order 3 Dec ~16:18 PKT, R14): the 118
  NPCs must look like REAL humans in varied real-world clothes — men
  pant-shirt / shalwar kameez / other outfits, women shalwar kameez +
  dupatta / other modest real-world outfits, no two NPCs alike.
  Locked playable characters keep their locked outfits (crowd only).
  W23 IN PROGRESS.
- DEPLOY DECISION 16:17 PKT (parent): WAIT for W17–W20, then deploy
  ONCE with everything (airplane missions are IN R14) — supersedes
  the deploy-now + second-deploy option.
- W22 BOOT-HANG HUNT DONE 3 Dec ~16:19 PKT (45/45 fault-injection):
  3 UNBOUNDED waits remain in the menu path — CDN three.js + 38
  static imports (index.html:1005–1095; local vendor/three exists
  ONLY in the CDP test copy, never deployed), render-blocking Google
  Fonts (:18), 8.4 MB video preload (:14); + 3 unguarded top-level
  throws (:1101, :1803, :1897) + 1 unbounded Play-only wait (world
  build, no timeout). Worst injectable fault still reaches the menu in
  7,500 ms. LOGO: no confirmed single cause — strongest C1: module
  never executes/dies before the splash, #bootLoader hides only at
  :8418, bar freezes at 88%. W16's 8 s char cap is a DEAD constant
  (:1201). Fix list F1–F9 (BLOCKER: vendor three.js locally + 20 s
  watchdog with retry; try/catch the 3 throw sites) — fix worker W24
  runs AFTER W17 lands.
- LIVING CITY: BUSINESSES + EATING (owner order 3 Dec ~16:20 PKT,
  R14): people visibly WORKING — furniture, tools, wood, car
  showroom, cloth, chips, bakery + more (visible goods +
  shopkeepers); hotels + restaurants with people EATING; player
  buys food/drinks and eats; NPCs seen buying/eating too. Extend
  Shop Row, don't rebuild. W25 IN PROGRESS. Scope: too big → §4
  with reason (slow updates after playtest).
- W20 FULL SYSTEM CHECK SWEEP DONE 3 Dec ~16:22 PKT: 16 systems —
  12 PASS / 3 PARTIAL / 1 FAIL (FAIL = sea+boats, only because B3
  can kill the boot; boat systems pass). New bugs: BLOCKER B3
  (city-ships.js double-prepareShipGLB, setScalar TypeError —
  coordinator re-ran repro 5/5, confirmed LIVE; APK v14 contains it,
  DO NOT DELIVER as-is; fix worker W26 in progress, APK rebuild
  after fix); MAJOR light pop at dusk/dawn (world.js:1305, +25%
  Summer dusk — against "never a sudden flip"); 2 MINOR (signal
  pole in car collider; husky/shiba feet 2.4 cm under ground).
  GTA judgement: thinnest pillar world interaction (no NPC jobs/
  routines/eating; clothing colour-only) — matches owner orders
  16:18 (W23) + 16:20 (W25) in flight.
- ALL THREE SUGGESTIONS APPROVED 3 Dec ~16:23 PKT (R14): (1) TWO
  AIRPORTS (main international + second; planes fly between them +
  to international destinations) — W17 scope updated. (2) FRIENDS
  LIST for online play (server-dependent parts v2; UI in R14 if
  small → W21). (3) EATING GIVES ENERGY/HEALTH — Energy meter
  0–100 in HUD, food/drink refills, sprinting drains, at 0 no
  sprint — W25 scope updated. Voice chat with friends confirmed.
- SIZE + GOAL + ADS 3 Dec ~16:24 PKT: 500–600 MB FINE, do not trim
  quality for size (menu-first 15–20 s still stands); GOAL keep
  improving until GTA 5-like, quality first, more users; ADS
  (AdMob) AFTER Play Store publish — owner decision, NOT in R14.
- OWNER CHECK-IN ~18:23 PKT: DETAILED counted status ready
  (missions, systems, checks passed/failed, what is left).
- W26 B3 FIX DONE 3 Dec ~16:31 PKT (city-ships.js only): B3 FIXED —
  repro flipped to 7/7 PASS (coordinator re-ran it). _resolveShipGLB
  returns the raw scene; prepareShipGLB hardened to null instead of
  throwing; preloadShipGLBs stores .scene. Regressions: W10 230/231,
  W12 103/104, W8 26/27, W12-boot 20/27, W2-boat 87/87, W18 134/134,
  W33 63/63, W3 104/104 — shortfalls are W17's concurrent landing
  (missions now 20, not 16; W24 crashes on missing M17–M20 reward
  entries), not W26 regressions. MINORS DONE: pole moved (car
  (136.6,10) → (136.6,14), clears by 3.66 m); dogs raised +0.024 m.
  LIGHT POP HELD: exact patch in r14-w26-notes.md §4 (world.js
  :1321–1323); apply after W17 lands. APK v14 file STILL contains
  B3 — rebuild after W26 + W17 land.
- W17 CODE LANDED 3 Dec ~16:31 PKT (formal report pending): missions
  now 20 (M17–M20 in missions.js); city-airdestinations.js 47,320 B
  imported by index.html:1085, in sw.js CORE; TWO airports wired
  (main (145,0,−195) + South Airport strip centre (−60,370)).
  STRIPS ARE NORTH–SOUTH (not E–W): an E–W approach along z ±390
  crosses the skyline ring's diagonal towers (radius 475–500, solid,
  random per build) — harness traces proved the plane pins against
  a tower face and never lands. N–S strips are approached from the
  city-centre side along their own x (±382 / −60), clearing the
  worst-case tower footprint by ≥12 m. Destination strip centres:
  USA (382,−360), UK (−382,−360), Saudi (−382,370), Canada
  (382,370); South Airport 2 (−60,370). W19 verification spawns
  on W17's report.
- W23 NPC CLOTHING VARIETY DONE 3 Dec ~16:32 PKT (48/48): 8 styles,
  muted real-world palettes — 118/118 distinct full outfit combos
  (was 93; men 74/74, women 44/44), dealt without replacement;
  shalwar kameez share 37/118; dupatta sash-verified. NPC tris
  +0.66–0.92% (inside 2% budget). Locked characters untouched.
  Limits (§4 item 15): skinned crowd wears baked GLB clothes
  (outfitCard kept per record for a future overlay pass); 8
  beachgoers still old bright palette.
- W25 LIVING CITY DONE (BUILT, wiring pending) 3 Dec ~16:33 PKT
  (110/110): shops 4 → 9 (Furniture 184, Tools 200, Wood 216,
  Cloth 232, Chips 248); shopkeepers 0 → 7; hotel + lobby +
  receptionist; car showroom (3 display-only cars); restaurant
  with 4 seated eaters; 3 buyer NPCs; food/drink 7 → 8.
  ENERGY new: meter 0–100, HUD bar under health, saveData.energy
  default 100; refills bread +20 / burger +25 / biryani +30 /
  tea-juice +15 / groceries +20 / water +10 / chips +10; sprint
  drains 2/s, at 0 walks only. Health restore on buy is the
  pre-existing flow. NOT LIVE until the §7 patch (world.js +
  index.html) lands after W17 (W21's first item). Deferred:
  NPC collision for new figures, skinned Mixamo figures, hotel
  rooms, showroom test-drive/purchase, second restaurant/dhaba.
- W4 FAST-START MEASURED 3 Dec ~17:05 PKT (cloud browser, file://
  CDP, phone viewport): first interactive screen (character select)
  56.79 s / 162.03 s — TARGET 15–20 s MISSED; world build 142.6 s
  once, FAILED 128–147 s in 4/5 runs (PRE-FIX B3 crashes — test
  copy synced 11:23 UTC, fix landed ~16:31 PKT; fix stands, repro
  7/7). Menu DOES work (screenshot-verified: 8 heroes, Arslan Lvl
  1, PLAY button, 0/20 missions). Mechanism: background world build
  + render loop saturate the main thread (SwiftShader, no GPU —
  far slower than a real phone; phone number still unknown,
  owner's playtest is the verdict). Saturation fix W27 queued
  (after W17 lands). P7: HTTP probes can't run in the sandbox
  (loopback blocked) — file:// variant needed. P8: fresh profile
  goes splash → character select directly; select IS the first
  interactive screen. W4 session completed after this measurement;
  coordinator respawned W4 to continue: (1) B3 boot check 3× on
  the FIXED code, (2) W15 splash A/B, (3) rest of queue.
- W17 AIRPLANE CARGO MISSIONS DONE 3 Dec ~17:17 PKT (104/104, run
  4× + coordinator re-run 104/104): MISSIONS NOW EXACTLY 20.
  M17 USA–New York (6 phases, 3-star 4550, incl. inter-airport
  practice leg via South Airport 2), M18 UK–London / M19 Saudi–
  Riyadh / M20 Canada–Toronto (5 phases, 4250 each). All reward
  2000, bonus 1000, timer 600 s, unlock bonus 200. GRAND TOTAL
  M1–M20: 89,475 (3-star 87,075 + unlock 2,400). TWO airports:
  main (145,−150) + South Airport 2 (−60,370). Strips rebuilt
  NORTH–SOUTH (E–W approaches pin against skyline-ring towers;
  ≥12 m clearance). Bugs fixed: onAnyRunway accepts N–S rects;
  exitPlane clamp ±195 → ±430. Sea band 34 m wall NOT fixed
  (pre-existing quirk, §4 item 18). CREDITS complete (airliner in
  Vinish list; landmarks in Landmarks section). W19 verification
  + W21 integration (W25 §7 + light-pop + friends UI) spawned.

- W21 INTEGRATION DONE 3 Dec ~17:24 PKT (320/320 missions): (1)
  W25 §7 LIVING CITY WIRED IN AND LIVE — world.js import :145,
  call :1019–1020, update :1797–1798, return :2145; index.html
  import :1067–1073, energy/eat state :1880–1907, prompt
  :7713–7719, E-buy :5436–5458, eat driver :5469–5492, Energy HUD
  CSS :62–69 + HTML :737, sprint gate :7543 + 2/s drain :7579–
  7583. Full world build GREEN (6,698 ms, 1,945 colliders, 118
  NPCs); census exact (5 shops, 96 goods, 7 shopkeepers, 4 eaters,
  3 buyers, 3 showroom displays, hotel, 71 colliders, 4,248 tris).
  W25 harness 109/110 (1 fail = post-integration self-overlap
  artifact; anchor update with W19). Adaptations: energy in
  localStorage gcc-energy-v1 (missions.js forbidden to W21);
  hand anchor player.handAnchor; Energy bar under the bottom-left
  health bar; eat arm-raise from playAction('eat'). (2) LIGHT-POP
  PATCH APPLIED (world.js:1325–1339, crossfade(k.lamps) blend,
  isDay ternary replaced): sim proves max step ≤0.0001 at every
  boundary (was 0.12–0.19); sky-audio still 39/43 — §3 metric
  stale (measures branch difference, not the blended light; W19
  updating). (3) FRIENDS-LIST UI ADDED (index.html:6649–6745):
  offline localStorage roster gcc-friends-v1, Add/Invite/Remove,
  marked multiplayer v2, zero server calls. Coordinator follow-up:
  energy: 100 added to defaultSave + clamped in normalizeSave
  (missions.js) — gcc-energy-v1 key now redundant but harmless.
  §4 items 13 (light pop) + 16 (Living City wiring) CLOSED.
- OWNER ADDITION 3 Dec ~17:23 PKT — MINAR-E-PAKISTAN + PAKISTANI
  FLAG (R14, MANDATORY), clarified ~17:26 PKT: build BOTH the REAL
  Greater Iqbal Park (green lawns, paths, trees) AND the REAL
  Minar-e-Pakistan standing inside it, both real-looking, with the
  REAL Pakistani flag flying on top — the game's IDENTITY (پہچان),
  clearly visible and recognisable. Research reference images
  first; free model if one exists, else procedural to match the
  real tower. Worker W28 spawned ~17:30 PKT (new module
  city-minar.js + harness + viewer + CDP probe for W4).
- W24 BOOT FIXES SPAWNED 3 Dec ~17:30 PKT: applies W22's F1–F9
  (vendor three.js locally + 20 s watchdog with retry; try/catch
  the 3 throw sites; 60 s world-build cap; wire/delete the dead
  char constant; de-block head resources; looping loader bar;
  logo.webp onerror fallback; verify webp hash; drop double video
  preload). Re-audits anchors after W17/W21; must not break W15
  splash / W16 fast-start; headless proof only (W4 owns browser
  probes). W27 saturation fix follows W24.
- W19 HEADS-UP SENT 3 Dec ~17:30 PKT: re-base now includes the
  W25 collision-audit anchor (exclude module's own colliders,
  109/110 → 110/110) and the W20 sky-audio §3 anchor (sample the
  blended intensity, 39/43 → 43/43); post-W21 baselines (world.js
  123,916 B, index.html 495,580 B, 1,945 colliders, W24 missions
  320/320); re-run the deploy inventory after W28 lands.
- OWNER ADDITION 3 Dec ~17:27 PKT — BANKS (R14): 3–4 banks at
  DIFFERENT locations, working like real banks — WITHDRAW +
  DEPOSIT money; GTA-style bank ROBBERY (escape the police); with
  each bank: ATM machines (bank + streets), interior (counter,
  cashier, manager room, vault/locker room), security guard, CCTV.
  NAMES PENDING (owner deciding): he named real banks (Meezan,
  HBL, UBL, National Bank) — CONFLICTS with the standing
  no-real-brands rule (Play Store trademark risk; robbery of a
  real-named bank is worse). Parent asked him to choose: real
  names OR fictional Pakistani-style names (e.g. Grand City Bank,
  Awam Bank). Worker W29 spawned ~17:27 PKT (new module
  city-banks.js; fictional placeholder names in one central table,
  NEVER any real bank name/logo/colours; robbery is a FREE-ROAM
  activity only — missions stay at exactly 20, no 21st mission).

- BANK NAMES DECIDED 3 Dec ~17:28 PKT (owner): NO real bank names —
  fictional, similar in style (real names were only a reference),
  each bank different: (1) Grand City Bank, (2) Awam Bank, (3)
  Ittehad Bank, (4) Aman Bank. Reason: must not steal anyone's
  brand/name, or the app cannot upload on Play Store. W29 notified
  — the 4 names go in the central name table in city-banks.js, one
  per branch. Package §5 item 6 + §4 item 20 updated to decided.

- OWNER ADDITION + CORRECTION 3 Dec ~17:30 PKT — 2 BANK MISSIONS,
  TOTAL 22: banks are the MOST important thing and the coordinator
  should have flagged them as missing when the owner asked what was
  missing. M21 + M22 bank missions added (total 22: 15 + M16 boat +
  M17–M20 airplane + M21–M22 bank). Both must show the bank
  properly: real 3D model like a real bank, complete interior
  (counter, cashier, manager room, vault, ATM), people going inside,
  security guards, bank agents/staff. This SUPERSEDES the 16:03 PKT
  "do NOT exceed 20 missions" rule. W29 scope extended (M21 lawful
  bank mission + M22 robbery mission, M17–M20 pattern: reward 2000,
  bonus 1000, timer 600 s, unlock bonus 200, chain M20→M21→M22;
  free-roam robbery stays as well). W19 notified (expect map gains
  M21/M22; grand total = 89,475 + M21 + M22 contributions, computed
  from W29's exact values). Package §4 item 20, §5 item 5, §6 check
  14 updated.

- OWNER ADDITION 3 Dec ~17:33 PKT — BANK DETAILS + LOAN + POLICE
  TEAM (R14): (1) ATM in ALL 4 banks, slightly separate spot (not
  right at the counter). (2) 2–3 clerks sitting at the counter in
  each bank (glass-front interior, counter in front). (3) LOAN
  SYSTEM (new): player takes a loan at the counter and pays it back,
  repayment amount shown. Terms (coordinator design, simple + fair):
  borrow 500/1000/2000; repay loan + 10% (550/1100/2200), always
  shown; repay in full at counter/ATM any time; no new loan while
  one is outstanding; one-time +5% late fee after 3 in-game days
  unpaid (once only — no compounding, no game-over, no police for
  loans); persisted in save (bankLoan field). (4) Deposit (already
  ordered — keep). (5) Police chase after robbery (M22 + free-roam
  — keep). (6) POLICE TEAM: 6–7 people, ONE officer in charge +
  constables, distinct uniforms/ranks, extending the existing R13
  police station building. Worker W30 spawned ~17:34 PKT. (7) BANK
  WATCHMAN (chowkidar) inside each bank, in addition to the door
  security guard. W29 notified of (1)(2)(3)(7). GAP LIST: owner
  asked the parent to keep telling him what else is missing — the
  running gap list is package §4 (still-left); parent maintains it
  from the package.

- W24 BOOT FIXES F1–F9 DONE 3 Dec ~17:41 PKT (harness 97/97): three.js r160
  vendored locally (assets/vendor/three/, 5 files, zero cdn.jsdelivr in
  index.html); 20 s module-alive watchdog with RETRY button; try/catch
  on WebGLRenderer/MissionSystem/SideTaskSystem/buildPlayer; 60 s world
  build cap; dead FASTSTART_CHAR_TIMEOUT_MS now a real cap; head video
  preload removed; Google Fonts non-blocking; looping loader bar; logo
  onerror fallback on 4 surfaces; logo.webp sha256 matches deploy record
  + both APK copies.
- W27 FAST-START SATURATION FIX DONE 3 Dec ~18:06 PKT (harness 42/42
  ×3): build gate (no world build during splash/select) + yieldFn
  setTimeout(0) + 26 slice yields; worst single step 2,098 ms →
  152–666 ms; menu-ready headless 586 → 469 ms; content identical.
- W28 MINAR-E-PAKISTAN + GREATER IQBAL PARK DONE 3 Dec ~17:53 PKT
  (harness 46/46): park at (-150, -220), 100×120 m; procedural tower
  56.3 m (real Minar 70 m; no usable free GLB exists) with the REAL
  Pakistani flag waving on top (dark green #01411C, white crescent +
  star); 28 trees, 8 benches, 10 lamps, 6 flower beds, 1 fountain,
  4 floodlight poles, 2 crescent pools; 15,740 tris, 58 colliders.
- W29 BANKS DONE 3 Dec ~17:55 PKT (harness 121/121): 4 banks — Grand
  City Bank (Mall, navy), Awam Bank (Bazaar, teal), Ittehad Bank
  (Village, maroon), Aman Bank (South Airport, purple); complete
  interiors ×4 (counter + glass front, 3 seated clerks + cashier,
  manager room, vault with hinged steel door, inside ATM, 3 CCTV,
  queuing customer, watchman khaki + stick); 28 figures, 11 ATMs;
  deposit/withdraw 100/500/1000/all (saveData.bankBalance); LOAN
  500→550 / 1000→1100 / 2000→2200 (+10%, always shown; one-time +5%
  late fee after 3 in-game days; saveData.bankLoan); robbery free-roam
  + M22 (+1500 coins capped, wanted 3 stars, once per bank per day).
  ZERO real bank names anywhere.
- W30 POLICE TEAM DONE 3 Dec ~17:54 PKT (harness 46/46): Officer Imran
  (seated at station desk, 6 gold meshes) + 6 constables (1 gold mesh
  each) at the Police Station (-65, 55); patrols walk 1.1 m/s with
  leg/arm swing + 2.5 s pauses; 0 new colliders.
- W19 FULL REGRESSION VERIFICATION DONE 3 Dec ~18:12 PKT
  (W19-continued): W24 missions 346/346 PASS ×3 fresh runs — marker
  fix verified (M22 safehouse uses m5-safehouse, (-9, 0, 72)); grand
  total 98,375 confirmed three ways. All harnesses green: W1 88/88,
  W2 149/149, W3 104/104 ×3, W5 109/109, W6 113/113, W7 139/139,
  W8 27/27, W9 216/216, W10 231/231, W11 57/57, W12-boot 27/27,
  W13 46/46, W14 82/82, W15 53/53, W16 45/45 (re-based), W17 104/104,
  W20 B3-repro 7/7, W20 sky-audio 46/46, W22 45/45, W23 48/48,
  W25 110/110, W28 46/46, W29 121/121, W30 46/46, W44 141/141,
  W41 55/55, W2-boat 87/87. Baselines re-measured: procedural tris
  ~470k, meshes 3,969 (skinned 3,976), colliders 2,068–2,081, skinned
  tris 504k–506k, menu-ready 688 ms this run (gate ≤15 s).
- APK v14 REBUILT 3 Dec ~18:19 PKT (second rebuild; BUILD SUCCESSFUL
  2m 48s): 223,115,580 bytes, SHA-256
  5f4516a27f857c5aedb22f42a4165f34f4bf2c543ee53da1810bac51a269c407,
  MD5 28abdf7111ea98073dac92323044f525; versionCode 14 / 2.3;
  harness 97/97 PASS (missions 1..22, all new modules, vendored
  three.js, logo video md5 fa4637fd… inside the APK). Earlier v14
  files SUPERSEDED (5e8f27e6… first build; 31859a9c… 15:37 rebuild —
  contained blocker B3, never delivered).
- DEPLOY INVENTORY FINAL 3 Dec ~18:15 PKT: 606 files, 322,084,887
  bytes (307.2 MB); 19 excluded local-only; static-import closure
  72 modules, 0 missing; sw.js CORE 203 entries, 0 boot modules
  missing; cache gcc-v17.
- R14 COMPLETE — OWNER DECISION 3 Dec ~18:19 PKT: Round 14 is the
  final round for now. Link + APK go to the owner for his playtest;
  after his playtest, if all problems are solved, GTA work PAUSES;
  later updates come slowly, one at a time. REMAINING ITEMS GO TO
  ROUND 15: Spain airplane destination (5th), friends list (UI is in
  R14, server part is v2), anything else still left in package §4.
  Do NOT start Round 15 build work — R15 planning starts after the
  owner's R14 playtest. Multiplayer v2 (Photon Realtime App ID
  3b6fd517-b83f-41bd-9be5-56455cc7aece, up to 20 CCU, target 3–4
  players, race mode, voice + text chat, easy connection) is MANDATORY
  after R14 + playtest. Ads (AdMob) after Play Store publish.

## §22 — ROUND 15 INTEGRATION RECORD (3 Dec 2026 ~21:53 PKT – )

**Trigger:** owner's R14 playtest verdict (3 Dec ~21:52 PKT, APK v14 on his GOOD phone, Smart 13, 8 GB RAM / 128 GB).
**Verdict:** (1) game HANGS/STUTTERS on the good phone (other 1–1.5 GB games run smooth there; ours ~250 MB hangs); (2) CHARACTER SELECT BLOCKER — picked Arslan, pressed Play, game did NOT start ("Unlocks after Mission 2" read as the character locked; only the ABILITY is locked — characters.js L1557); (3) GOOD: settings good, LOGO VIDEO NOW PLAYS (W15 fix confirmed on his phone); (4) OFFLINE MODE ordered — game must play fully offline, internet only for friends; clear Offline/Online choice in menu; (5) SLOW START; (6) MANY THINGS INCOMPLETE — complete them all in R15. He keeps playing and tests the LINK next.

**Scope (top priorities):** P1 character-select blocker (W1); P2 performance/hang — profile first, fix code + adjustments (W2); P3 slow start — measure boot-to-menu + menu-to-play exactly (W3, wave 2); P4 offline mode + menu choice (W4); P5 complete the incomplete: (a) snow village rebuild — real lived-in snowy place, V-shaped roofs, more houses, roads, snowplows, premium (W5); (b) mosque redesign — grand/beautiful/detailed, Nabawi + Qiblatain inspired (never a Kaaba replica), roads around it, AZAN at prayer times with sound setting (W6); (c) full premium redesign sweep of everything (W7, wave 2); (d) Spain M23 airplane mission (W8); (e) friends-list UI polish (W9, wave 2). NOT in R15: live multiplayer / voice+text chat / race mode (v2 after R15 + playtest); ads (after Play Store).

**R14 baseline carried in:** 22 missions (grand total 98,375), transport 43 world / 44 models, animals 76, NPCs 118, sw.js gcc-v17, APK v14 SHA 5f4516a2…9c407. R15: missions 22 → 23 (M23 Spain), sw.js gcc-v17 → gcc-v18 (coordinator decision at final packaging).

**Workers:** W1 char-select, W2 perf, W4 offline, W5 snow village, W6 mosque+azan, W8 Spain (wave 1, spawned 3 Dec ~21:53 PKT). W3 slow start, W7 premium sweep, W9 friends UI (wave 2). W10 CDP probes last. Coordinator notes: ~/workspace/gcc-r5-harness/r15-notes.md. Deploy package: R15-DEPLOY-PACKAGE.md (to be written at final packaging). Coordinator does NOT deploy; parent deploys; APK v15 = versionCode 15 / 2.4.

**Still-left (from R14 §4, carried):** W29 Phase 2 avenue trees (dormant — phone FPS test first); Mixamo 10-clip gap (owner downloads); sea material unexposed; dumper/tanker/wagon procedural; 6 PS-10 models dropped; bus 34196 tri discrepancy; mergeParts() null-guard nit; W39 stale expectations; NPC clothing limits; Living City deferred items; sea band 34 m invisible wall (sea collider maxY).

**Owner additions 3 Dec ~22:00 PKT (all mandatory in R15):** (1) BOOT FLOW — one clean path, no dead ends: open → LOGO → MENU → CHARACTER select → MISSION select (NEXT mission auto-selected from the save) → tap → game STARTS at once; verify the exact flow end to end in a probe. (2) SAVE / CONTINUE — progress must persist: missions completed yesterday still completed tomorrow, play resumes from the NEXT mission; verify by full close/reopen test (W11). (3) FAULT HUNT — find the REAL cause of the hang (code? design? network? offline/online?) by profiling on real-phone conditions; humans must look real not robotic, buses/vehicles real-world-like (W2 expanded; design faults → W7). (4) WEEKLY MISSION CADENCE (standing rule from now on): the game gets updated ~5 times a month — EVERY WEEK add 3–4 NEW missions. R15 does not ship all future weeks' missions, but the pipeline for adding missions weekly must be ready and the cadence is recorded as the ongoing update plan after R15.

**Owner demand 3 Dec ~22:01 PKT — FINAL DIAGNOSIS (fault named by tomorrow morning, 4 Dec):** is GitHub Pages (free host) the problem? Is the software/engine the problem? Is the APK built wrong / badly joined? PARENT-VERIFIED: GitHub Pages only serves the files once; after loading, the game runs entirely on the phone — and the APK (which NEVER touches GitHub) hangs EXACTLY the same way, so the host is NOT the cause. Size is NOT the cause (250 MB vs smooth 1–1.5 GB games). APK contents verified correct (logo video md5, B3 fix, missions 1–22, banks, mosque, sea-life GLBs, no draft folders) — the build is NOT broken; the hang is in the game's RUNTIME. W2 must produce the FINAL FAULT REPORT with measurements (draw calls? texture memory? shadow maps? per-frame allocations? geometry at High? pixel ratio? a specific module?) — measured numbers, the fault, and the fix, no guessing. Free alternative hosts (Netlify, Vercel, Cloudflare Pages) to be evaluated with a verdict: moving would NOT fix the hang (hosts differ only in first-load speed). W4 supports with a host verdict from its offline verification.

**Owner instruction 3 Dec ~22:05 PKT — JOINT THEORY + RE-ASSEMBLY + DELIVERY:** host is not the problem, engine is not the problem — so the problem must be the JOINT (how the game was put together). Built in stops and starts over 15 rounds, each round piling new things on top — pieces never properly joined. R15 must UNDERSTAND THE WHOLE GAME AGAIN from the start: take everything R1–R14, keep it all in view, DIVIDE it properly, ATTACH each version/update cleanly level by level (Level 1…14, now 15) — every update in its right place. Adding many things does NOT by itself cause hanging — adding them WITHOUT joining them properly does. Check every joint: duplicate code, stale modules, double-loaded assets, conflicting systems, anything left incomplete — complete it. (W12 re-assembly pass — headline R15 task alongside the fault hunt.) DELIVERY: R15 ships as LIVE LINK FIRST — NO APK file this time (only if he asks); link only after the fix is verified.

**W8 DONE 3 Dec ~22:05 PKT (M23 Spain):** M23 Cargo Flight: Barcelona, 5 phases, reward 2000, 3-star 4250, timer 600 s, chain M22→M23; missions 23, grand total 102,825. Spain airfield west-centre (−382,0), N–S strip; procedural Sagrada Familia (60 m, 1,412 tris). Harness 54/54 (coordinator re-ran); W24 missions re-based 359/359. W17 harness to be re-based at final verification (W10).

**Owner orders 3 Dec ~22:09 PKT — R15 IS NOW THE FINAL GAME, 1–2 DAYS, NO NEW ADDITIONS:** (1) Work all night, agents in parallel, three streams: (a) FAULT-HUNT — exact hang fault with measurements; (b) JOINT / RE-ASSEMBLY — re-understand the whole game from Round 1, divide properly, attach every version cleanly; (c) GRAPHICS — premium real-world-like design everywhere. (2) FINAL LIST FIRST (W13): the complete final list of everything ordered R1→now, round by round — every feature, every fix, every item — agents build the FINAL game from that list (sources: CITY-PLAN §§1–21, r14-notes.md, R14 package §4). (3) NO NEW ADDITIONS in R15 — only complete what was ALREADY ordered (weekly 3–4 missions after R15 are the only ongoing addition). DEADLINE 1–2 DAYS. (4) COMPLETE THESE FULLY (already ordered, real-world-like): roads; mosque design (grand, Nabawi/Qiblatain-inspired, roads, azan); trucks and all vehicles; animals and birds; snow village; banks; Minar + Iqbal Park; Spain destination (DONE); friends list; offline mode; boot flow; save/continue. (5) NO ROBOTS — HARD RULE: every human must look like a REAL human (walking NPCs, playable characters, everyone). (6) MENU BUG (new): menu is BIGGER than the phone screen — owner must scroll to see it all. FIX (W1): menu must FIT the phone screen fully, no scrolling, on a normal phone. Delivery stays: LIVE LINK FIRST when done + verified, no APK until he asks.

**W13 FINAL LIST DONE 3 Dec ~22:24 PKT:** r15-final-list.md — 330 items (DONE 289 / IN R15 25 / STILL LEFT 14 / RECORD MISSING 2); 53 UNVERIFIED caveats (DONE = in build + harness-verified, NOT proven on the owner's phone). R6 record MISSING entirely; R11 + R7 [SUPP]-only. Missions M1–M23, grand total 102,825.

**W2 FINAL FAULT REPORT LANDED 3 Dec ~22:14 PKT (in r15-notes.md):** fault = ~4,100 draw calls + ~2,460-draw-call shadow pass, up to 2–3× panel resolution, ~3.2 GB uncompressed GLB texture data, on an entry-level phone GPU — CODE + DESIGN fault in the game's runtime. NOT host/size/APK/engine/network. Joint theory CONSISTENT as the mechanism. Host verdict: moving (Netlify/Vercel/Cloudflare Pages) would NOT fix the hang. Fixes F1–F7 applied (DPR caps, shadow map 4096→2048, shadow refresh, <50-tri casters off, anisotropy, DynamicDrawUsage particles, per-frame JS waste); F8 texture cap + F9 AUTO scaler pending probe. W2 probe + regressions still in flight.

**W5 SNOW VILLAGE DONE 3 Dec ~22:19 PKT (78/78 ×3 on tower-free builds) + SKYLINE-TOWER HAZARD:** ~1 in 6 loads a skyline-ring tower lands ON the village (random unseeded jitter, city-nature.js). Coordinator re-run bit it live: 75 PASS, 3 FAIL (53 m tower on houses 1/2/8/9 + both roads). Fix option A APPROVED → W12 (exclusion in city-nature.js: no ring tower inside village rect x 300..370, z -370..-300, +10 m margin; re-run W5 harness ≥3×). Do NOT move the village.

**W6 MOSQUE REDESIGN + AZAN DONE 3 Dec ~22:25 PKT (109/109):** grand exterior — 6 minarets, 5 domes (Mint crown + 4 white corner domes, gold crescent finials), grand entrance gate (stone pillars, pointed arch, gold crescent, 2 green banners, name sign, walkable), wudu taps ×6, 4 cypress, 2 flower beds, 4 road lamps. Interior improved (brass chandelier, gold medallion, 2 rehal stands, 2 calligraphy plaques); hall/carpet/mihrab/5 praying NPCs + player prayer all still work. Roads: 234.5 m ring + S spur (x=68, through shop gap) + N spur; all walked 0 blocked; 23 dashes, 2 zebras, 12 sidewalks; 30 colliders, 9 overlaps all pre-existing R14. AZAN — REAL recording (Wikimedia Commons, CC BY-SA 4.0, "The Adhan - Aaqib Azeez", 1,448,294 B, SHA 0faa59e2…00c1b3, 86.5 s); 5 prayer times (05:00/13:00/16:30/18:30/20:00), fires once per crossing; Settings 🕌 Azan ON/OFF (default ON, persisted). Regressions: W24 359/359, W14 mosque 82/82. No Kaaba replica. CDP probe written, NOT run (W10/parent). Coordinator harness re-run in flight.

**DAEMON RESTART 3 Dec ~22:33 PKT — W11 + W12 DIED, BOTH RESPAWNED (standing rule: respawn dead workers from their notes immediately).** W11 (save/continue) ERRORED — work essentially DONE (notes 168 lines; real bug found + fixed: corrupt-save backup recovery, harness 37/45 → 45/45; only §6 CDP probe pending) — respawned to verify the fix, re-run the harness, complete §6, and resolve the W24-harness discrepancy (W11's notes say it hard-codes 22 missions and crashes at L207; W8 reported re-basing it to 23 — resumed W11 checks the current file). W12 (re-assembly) ERRORED — no notes file yet, harness file survived (17,650 B); skyline fix A NOT applied — respawned with the same brief + fix A. W5 marked INTERRUPTED but its work is COMPLETE (notes + harness verified by coordinator) — NO respawn. W6 coordinator harness re-run: first attempt lost to a runtime restart (log empty, result unknown); re-run backgrounded — result pending.

**W6 COORDINATOR VERIFICATION COMPLETE 3 Dec ~22:40 PKT:** third harness re-run finished — **R15-W6 MOSQUE + ROADS + AZAN: 109 passed, 0 failed** (first two attempts killed by runtime restarts, not failures). W6 is fully verified.

**R15 COMPLETE 4 Dec ~06:50 PKT — ALL WORKERS DONE, INTEGRATED, VERIFIED, DEPLOY PACKAGE READY (link first, no APK).** W1 char-select + boot flow + menu fit 76/76 (wording "Character ready now", Play never silent, portrait menu 0 px overflow; $100 = daily-reward tap-to-claim, starting coins 0). W2 performance DONE — FINAL FAULT REPORT (fault = ~4,100 draw calls + ~2,460 shadow-pass calls + 3.2 GB uncompressed textures, CODE + DESIGN, NOT host/size/APK/network) + fixes F1–F8 (DPR caps, shadow 4096→2048, small casters 954→0, texture cap 1024). W3 slow start 23/1 (fresh boot 16.8 s vs ≤15 s target — NOT proven; returning 14.6 s passes; P-3 logo-video cap is an owner decision). W4 offline 48/48 (OFFLINE/ONLINE menu choice; host verdict: GitHub Pages NOT the cause). W5 snow village 78/78 ×3 (12 pitched-roof houses, roads, 2 moving plows). W6 mosque + azan 109/109 (real azan recording, 5 prayer times). W7 premium + NO ROBOTS + deep merge 64/64 (joints/gait/faces; second bus system rebuilt; merge −293 dc, honest net +369). W8 Spain M23 54/54 (grand total 102,825). W9 friends UI 34/34 (honest offline roster). W11 save/continue 45/45 (corrupt-save backup-recovery bug fixed). W12 re-assembly 39/0/1 (fix A verified, joints J-01…J-19, patch specs applied at integration). W13 final list 330 items. W14 landscape menu 47/47 (rotate overlay only in play; cap 60 s → 180 s; watchdog 20 s → 60 s). W10 final verification: regression suite ALL GREEN, W17 re-based 105/105, 9 CDP probes, verdict READY WITH NITS. Integration: J-05/J-07/J-11 (Option 2 — side key owns energy)/J-15/J-19 applied by coordinator; city-merge.js added to sw.js CORE (204 entries); cache stays gcc-v17 (NO BUMP — byte change triggers the SW update). Deploy: 608 files / 308.7 MB; 28 changed + 2 new (adhan mp3, city-merge.js); ONE batch, 30 files, ~3.9 MB. **KNOWN NITS (travel with the package):** (1) ambient crowd NPCs still read as capsule mannequins with painted faces (crowd-street.png) — NO ROBOTS gap, FIRST FOLLOW-UP if the owner confirms; (2) play-phase items unverified live in the sandbox (world wall) — owner's phone is decisive; (3) fresh boot 16.8 s vs ≤15 s; (4) Add Friend 49 px below the fold; (5) GLB bus glass opaque. **Standing rules from now on:** weekly mission cadence (3–4 NEW missions every week, ~5 updates a month); multiplayer v2 (Photon App ID 3b6fd517-b83f-41bd-9be5-56455cc7aece) after R15 + playtest. Deploy package: ~/workspace/gcc-r5-harness/R15-DEPLOY-PACKAGE.md.
