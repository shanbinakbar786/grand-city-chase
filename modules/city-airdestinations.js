// Grand City Chase — INTERNATIONAL AIR DESTINATIONS (Round 14, W17;
// Round 15, W8 adds Spain / Barcelona as the 5th destination).
// Five compact airfields, one per airplane cargo mission (M17 USA,
// M18 UK, M19 Saudi Arabia, M20 Canada, M23 Spain). Each has a
// landing strip + a small terminal + a recognizable landmark
// cluster, so it reads as the real place from the air.
//
//   USA New York    (382,-365)  Statue of Liberty (real GLB) +
//                               Art Deco skyscrapers (real GLB ×2)
//   UK London       (-382,-365) Big Ben (real GLB) + Tower Bridge
//                               (real GLB) + London Eye + townhouse
//   Saudi Riyadh    (-382,375)  Kingdom Centre Tower (procedural
//                               to W18 spec — no free download exists)
//   Canada Toronto  (382,375)   CN Tower (procedural to W18 spec —
//                               no free download exists)
//   Spain Barcelona (-382,0)    Sagrada Familia (procedural to
//                               W8 spec — no free no-sign-in download
//                               exists; see below) + Gaudi-style
//                               townhouse + palms
//
// WHY THE CORNERS (M17–M20): the world is ±430; the city, sea band
// (z 165..225), Grand Peak massif (370,-195 r55 + (340,-262) r28 +
// (398,-258) r26), rail viaducts (train x=-410, metro z=-410) and the
// other districts leave the four corners as the only large flat free
// areas. SPAIN (R15 W8) breaks the corner pattern because all four
// corners are taken: its airfield sits at the WEST-EDGE CENTRE
// (-382,0), the only other large flat free area — a real-world
// probe (r15-w8-notes.md §2) found 0 colliders in the strip rect,
// 0 in the terminal/landmark rect, and 0 within 20 m of the
// N–S approach line (from the south, heading north). The west ring
// road (x=-300) stands 76 m east of the strip; the train viaduct
// (x=-410, deck 6.4 m) runs 22 m west of the strip's west edge,
// parallel to it, never crossing the approach. The EW avenue (z=0,
// 10 m wide) runs UNDER the strip: its road slab (y 0.022),
// sidewalks (y 0.015) and curbs (top 0.15) have no colliders, and
// the runway slab (top 0.08) covers the road/sidewalks; the two
// 0.3 m curb ridges poke 0.07 m above the runway surface — a
// cosmetic ridge only, no gameplay effect. The terminal + Sagrada
// Familia sit EAST of the strip (terminal x -356, Sagrada x -345),
// on the far side from the train, clear of the ring road.
//
// WHY THE STRIPS RUN NORTH–SOUTH (reworked 3 Dec 2026 — the skyline
// tower conflict): the strips were first built EAST–WEST with the
// approach along z ±390 from the city centre. That approach crosses
// city-nature.js's skyline ring: 14 tall towers at radius 475–500,
// one per ~26°, and the diagonal ones (51°/129°/231°/309°) land
// INSIDE the ±430 square right on the approach line (e.g. the NE
// tower sits at x ~296–311, z ~−371..−391, top 30–66 m, SOLID
// collider by design — "no tower is drive-through or fly-through").
// The harness proved it: a plane on final at 10–15 m gets pinned
// against the tower's west face and never lands (trace: frozen at
// x 278.6, contact=true, hits=1). The tower positions are RANDOM
// per world build (west face measured 264.75 one run, 271.88 the
// next), so no E–W approach latitude is safe — the tower patch
// spans z −321..−440 on the approach. The fix is geometric, not
// luck: every strip now runs NORTH–SOUTH and is approached from
// the city-centre side along its own x (±382 / −60). That line
// clears the worst-case diagonal-tower footprint by ≥12 m on all
// four corners (tower east face max 369/−370 vs approach x ±382),
// and the terminals + landmarks all sit on the FAR side of the
// strip from the approach (east for USA/Canada, west for UK/Saudi),
// so nothing tall stands on the landing path. The plane lands
// heading north (northern strips) or south (southern strips) and
// rolls toward the map edge — the strip centre is 48–65 m inside
// it. The Grand Peak (28 m) sits beside the USA final at x 382
// (terrain ~25 m at z −195); the harness flight controller holds
// a terrain floor (terrainHeight + 3 m) on final so the plane
// clears the mountainside, then descends at ≤3.6 m/s for a smooth
// touchdown. The 100/120 m towers are taller than the plane's
// 60 m ceiling — the plane flies AROUND them, never over them
// (they stand clear of every landing path).
//
// REAL GLBs (W18, Mint CC0, all ≤25k tris, in assets/landmarks/):
// statue-of-liberty, big-ben, tower-bridge, nyc-art-deco-skyscraper.
// They load in the BACKGROUND (preloadLandmarkGLBs, same streaming
// pattern as the boats/ships/beach props — never a boot block) and
// each swaps its procedural stand-in the moment it lands
// (buildAirDestinations returns swapGLB(); world.js exposes it as
// world.swapLandmarkGLB; index.html wires the callback). A slow or
// failed load leaves the stand-in — nothing is ever missing. The
// GLBs are ~1.9 m tall as delivered with the base ~0.95 m below the
// origin, so placement normalizes by bounding box (uniform scale to
// the slot's target height, base lifted to the ground) — a
// wrong-scale file can never come in giant. Display heights follow
// W18's suggestions (statue 60, Big Ben 60, Art Deco 80/55,
// bridge 14 — the bridge's real 73×63 m footprint at 45 m towers
// does not fit the corner, so it flies smaller as a bonus piece).
// Kingdom Centre (~100 m) + CN Tower (~120 m) are procedural to
// W18's specs (§3.1/§3.2 in r14-w18-notes.md): no free no-login
// download exists for either (CGTrader $10 / 3dcadbrowser $49.95+,
// Sketchfab sign-in, Mini Skyline in-browser only). Both stay ≤5k
// tris. Sagrada Familia (~60 m display, real 172.5 m) is procedural
// to the R15 W8 spec (§4 in r15-w8-notes.md): no free no-sign-in
// download exists for it either — Sketchfab / Brian Trepanier
// (CC-BY) needs sign-in (never attempted), MiniWorld3D is CC
// BY-NC-ND (no commercial use, no derivatives), Mini Skyline offers
// no separate download and warns the design may still be
// copyright-protected, Cults3D is €2 paid / personal use only
// (re-checked 3 Dec 2026; Mint full Buildings catalogue has no
// Sagrada Familia, Vinish has no landmark churches). It stays ≤5k
// tris. The Art Deco tower is GENERIC skyline dressing — it is
// NEVER labelled "Empire State Building". The Gaudi-style townhouse
// beside the Sagrada Familia is likewise generic Barcelona dressing
// and is NEVER labelled with a real building's name.
//
// PLANE NOTES (city-plane.js): the cargo plane is the Vinish
// airliner GLB (W18 verified flyable as-is; createPlane uses it
// when cached, procedural light plane otherwise). Destination
// strips are passed to createPlane as extraRunways, so a gentle
// touchdown on one counts as a SMOOTH landing, not a rough one.
// Landmark colliders carry maxY, so the plane's air collision uses
// the real landmark height.
//
// Budgets: 5 strips + 5 terminals + 5 landmark clusters + the
// SECOND AIRPORT (South Airport: runway + terminal + tower + apron
// + link road) + 4 static parked planes (2 per airport). Strips,
// terminals and procedural-only landmarks are bucketed (shared
// materials, ~0 marginal draw calls); the five swappable landmarks
// are built as small merged groups (1 mesh per material, ~25 meshes
// total pre-swap, ~5 after) so the late GLB swap can replace them —
// the same swap pattern the boats/ships/beach props use. No new
// boot preloads: the airliner (0.5 MB, 0 textures) rides the
// existing 3 s furniture gate; the landmarks (14 MB) stream in
// after the menu. Nothing animated per-frame here (the plane's
// fans/wheels/gears and the airstrip windsock already move).

/* ================= Destination data (frozen) ================= */

import { loadFurnitureGLB, getCachedFurnitureGLB } from './city-furniture.js';

// One entry per mission. strip/terminal/deliver are the mission
// geometry; M17–M20 phases in missions.js point at exactly these
// coordinates (also pinned by MISSION_MARKERS in index.html).
// STRIPS RUN NORTH–SOUTH (see header: the skyline-tower conflict):
// strip.length runs along Z, strip.width along X. Terminals sit on
// the FAR side of the strip from the approach (east for USA/Canada,
// west for UK/Saudi) with the door + sign facing the strip
// (signRotY −π/2 = faces west, +π/2 = faces east). Landmarks all
// sit on the terminal side, ≥18 m off the approach line x = ±382.
export const AIR_DESTINATIONS = [
  {
    id: 'usa-newyork', missionId: 'mission-17',
    country: 'USA', countryUr: 'امریکہ', city: 'New York', cityUr: 'نیو یارک',
    center: [382, -360],
    strip: { cx: 382, cz: -360, length: 85, width: 12, xMin: 376, xMax: 388, zMin: -402.5, zMax: -317.5 },
    terminal: { x: 408, z: -360, w: 10, d: 16, h: 6 },
    deliver: [400, -360],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: 'usa-statue', kind: 'statue-liberty', x: 415, z: -330, h: 60 },
      { slot: 'usa-artdeco-a', kind: 'skyscraper', x: 415, z: -390, w: 15, d: 13, h: 80 },
      { slot: 'usa-artdeco-b', kind: 'skyscraper', x: 408, z: -315, w: 10, d: 9, h: 55 },
    ],
  },
  {
    id: 'uk-london', missionId: 'mission-18',
    country: 'UK', countryUr: 'برطانیہ', city: 'London', cityUr: 'لندن',
    center: [-382, -360],
    strip: { cx: -382, cz: -360, length: 85, width: 12, xMin: -388, xMax: -376, zMin: -402.5, zMax: -317.5 },
    terminal: { x: -408, z: -360, w: 10, d: 16, h: 6 },
    deliver: [-400, -360],
    signRotY: Math.PI / 2, // terminal WEST of the strip: sign faces east
    landmarks: [
      { slot: 'uk-bigben', kind: 'big-ben', x: -415, z: -330, h: 60 },
      { slot: 'uk-bridge', kind: 'tower-bridge', x: -340, z: -305, h: 14 },
      { slot: null, kind: 'london-eye', x: -415, z: -390, r: 11 },
      { slot: null, kind: 'townhouse', x: -350, z: -375, w: 8, d: 6, h: 7 },
    ],
  },
  {
    id: 'saudi-riyadh', missionId: 'mission-19',
    country: 'Saudi Arabia', countryUr: 'سعودی عرب', city: 'Riyadh', cityUr: 'ریاض',
    center: [-382, 370],
    strip: { cx: -382, cz: 370, length: 85, width: 12, xMin: -388, xMax: -376, zMin: 327.5, zMax: 412.5 },
    terminal: { x: -408, z: 370, w: 10, d: 16, h: 6 },
    deliver: [-400, 370],
    signRotY: Math.PI / 2, // terminal WEST of the strip: sign faces east
    landmarks: [
      { slot: null, kind: 'kingdom-tower', x: -415, z: 335, h: 100 },
      { slot: null, kind: 'sand-block', x: -350, z: 345, w: 8, d: 6, h: 6 },
      { slot: null, kind: 'palm', x: -345, z: 385 },
      { slot: null, kind: 'palm', x: -355, z: 405 },
      { slot: null, kind: 'palm', x: -340, z: 325 },
    ],
  },
  {
    id: 'canada-toronto', missionId: 'mission-20',
    country: 'Canada', countryUr: 'کینیڈا', city: 'Toronto', cityUr: 'ٹورنٹو',
    center: [382, 370],
    strip: { cx: 382, cz: 370, length: 85, width: 12, xMin: 376, xMax: 388, zMin: 327.5, zMax: 412.5 },
    terminal: { x: 408, z: 370, w: 10, d: 16, h: 6 },
    deliver: [400, 370],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: null, kind: 'cn-tower', x: 415, z: 335, h: 120 },
      { slot: null, kind: 'glass-tower', x: 410, z: 395, w: 10, d: 10, h: 26 },
      { slot: null, kind: 'glass-tower', x: 405, z: 315, w: 8, d: 8, h: 20 },
    ],
  },
  {
    // ROUND 15 (W8) — SPAIN / Barcelona, mission-23. The 5th airfield
    // is NOT a corner (all four are taken): west-edge centre
    // (-382,0), N–S strip, approached from the south heading north
    // along x=-382 (probe: 0 colliders within 20 m of the approach).
    // Terminal EAST of the strip (train viaduct x=-410 forbids the
    // west side), sign faces west; Sagrada Familia + Gaudi-style
    // townhouse + palms all east, ≥22 m off the approach line.
    // The EW avenue (z=0) runs under the strip — runway slab covers
    // it (see header). The plane lands heading north and rolls
    // toward the map's north edge; the strip centre is 48 m inside
    // the west edge, same margin as the corner strips.
    id: 'spain-barcelona', missionId: 'mission-23',
    country: 'Spain', countryUr: 'سپین', city: 'Barcelona', cityUr: 'بارسلونا',
    center: [-382, 0],
    strip: { cx: -382, cz: 0, length: 85, width: 12, xMin: -388, xMax: -376, zMin: -42.5, zMax: 42.5 },
    terminal: { x: -356, z: 0, w: 10, d: 16, h: 6 },
    deliver: [-364, 0],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: null, kind: 'sagrada-familia', x: -345, z: -30, h: 60 },
      { slot: null, kind: 'gaudi-house', x: -350, z: 32, w: 8, d: 6, h: 8 },
      { slot: null, kind: 'palm', x: -340, z: 14 },
      { slot: null, kind: 'palm', x: -344, z: -48 },
    ],
  },
];

export function getDestination(id) {
  return AIR_DESTINATIONS.find((d) => d.id === id) || null;
}

export function getDestinationForMission(missionId) {
  return AIR_DESTINATIONS.find((d) => d.missionId === missionId) || null;
}

// Runway rects in AIRSTRIP.runway shape — world.js passes these to
// createPlane as extraRunways so destination touchdowns count smooth.
export const DESTINATION_RUNWAYS = AIR_DESTINATIONS.map((d) => ({ ...d.strip }));

// ---- SECOND AIRPORT (owner order 3 Dec ~16:23 PKT) --------------------
// TWO airports, not one: main international (NE, the existing
// airstrip + terminal at (145,−195)) + this second one, "South
// Airport", so planes fly from one airport to the other AND to the
// international destinations. Site (south-middle, x −60, z 375):
// clear of the forest loop (starts x 40), the lake (−120,268),
// the sea band (z 165..225) and the south ring road (z 300) — a
// link road joins the ring road to the apron. M17 flies Airport 1
// → Airport 2 and lands there before the New York leg. The runway
// runs NORTH–SOUTH like the destination strips (same skyline-tower
// reason: an E–W approach along z 390 crosses the 231° tower);
// the apron + terminal sit EAST of it and the link road meets the
// apron's north edge, so nothing crosses the runway.
export const AIRPORT_2 = {
  id: 'airport2',
  name: 'South Airport',
  strip: { cx: -60, cz: 370, length: 90, width: 12, xMin: -66, xMax: -54, zMin: 325, zMax: 415 },
  terminal: { x: -28, z: 370, w: 30, d: 10, h: 9 },
  tower: { x: -100, z: 366, w: 6, d: 6, h: 12 },
  apron: { x: -28, z: 370, w: 50, d: 40 },
  linkRoad: { x: -28, zMin: 308, zMax: 350, width: 8 },
  parkedPlanes: [
    { x: -35, z: 357, rotY: Math.PI / 2 }, // nose east
    { x: -15, z: 385, rotY: -Math.PI / 2 }, // nose west
  ],
};
export const AIRPORT_2_RUNWAY = { ...AIRPORT_2.strip };
// Static parked planes at the MAIN airport too (apron in front of
// the terminal, clear of the taxiway x 146..154, the flyable plane's
// park spot (182,−150) and the hangar x 177..187, z −172..−164).
// Owner order: planes on the ground at EACH airport.
export const AIRPORT_1_PARKED_PLANES = [
  { x: 165, z: -170, rotY: Math.PI / 2 },
  { x: 120, z: -170, rotY: -Math.PI / 2 },
];

// ---- Real-GLB swap slots (W18, Mint CC0) -------------------------------
// file = the delivered path in assets/landmarks/. targetHeight =
// the display height the GLB is normalized to; position = the
// landmark's ground point; rotationY faces it at the strip.
// Slots WITHOUT a real landmark GLB (Kingdom, CN Tower, Eye, Sagrada
// Familia, Gaudi-house — no free download exists) keep their
// procedural build forever.
export const LANDMARK_GLB_SLOTS = {
  'usa-statue': { file: 'assets/landmarks/statue-of-liberty.glb', position: [415, 0, -330], targetHeight: 60, rotationY: -Math.PI / 2, fallbackKind: 'statue-liberty' },
  'usa-artdeco-a': { file: 'assets/landmarks/nyc-art-deco-skyscraper.glb', position: [415, 0, -390], targetHeight: 80, rotationY: 0, fallbackKind: 'skyscraper' },
  'usa-artdeco-b': { file: 'assets/landmarks/nyc-art-deco-skyscraper.glb', position: [408, 0, -315], targetHeight: 55, rotationY: 0, fallbackKind: 'skyscraper' },
  'uk-bigben': { file: 'assets/landmarks/big-ben.glb', position: [-415, 0, -330], targetHeight: 60, rotationY: 0, fallbackKind: 'big-ben' },
  'uk-bridge': { file: 'assets/landmarks/tower-bridge.glb', position: [-340, 0, -305], targetHeight: 14, rotationY: 0, fallbackKind: 'tower-bridge' },
};

// Which slots are swappable (procedural fallback built as a separate
// merged group, so swapGLB can replace it). The rest are bucketed.
export const SWAPPABLE_SLOTS = new Set(Object.keys(LANDMARK_GLB_SLOTS));

/* ================= Small helpers ================= */

function triCount(geo) {
  const n = geo.index ? geo.index.count : geo.attributes.position.count;
  return n / 3;
}

function countSceneTris(scene) {
  let tris = 0;
  scene.traverse((o) => {
    if (o.isMesh && o.geometry) tris += triCount(o.geometry);
  });
  return Math.round(tris);
}

/* ================= Background GLB streaming ================= */


// Stream the landmark GLBs in the background (same pattern as
// preloadBoatGLBs / preloadShipGLBs): each file loads once via the
// shared furniture cache, and onLoad(slotId, scene) fires as it
// lands. Fire-and-forget — a failed/slow load leaves the procedural
// stand-in. The coordinator's index.html hook calls
// world.swapLandmarkGLB(slotId, scene) from onLoad.
export function preloadLandmarkGLBs(onLoad) {
  const cb = typeof onLoad === 'function' ? onLoad : null;
  const loads = [];
  for (const slotId of Object.keys(LANDMARK_GLB_SLOTS)) {
    const slot = LANDMARK_GLB_SLOTS[slotId];
    const p = loadFurnitureGLB(slot.file).then((scene) => {
      if (scene && cb) {
        try { cb(slotId, scene); } catch (e) { /* never break boot */ }
      }
      return scene;
    }).catch(() => null);
    loads.push(p);
  }
  return Promise.all(loads);
}

/* ================= Builder ================= */

/**
 * Build the four destination airfields into the frozen world context
 * (same shape as buildAirstrip: buildRoads / buildBuildings / ...).
 * @param {Object} ctx — frozen ctx (CITY-PLAN.md §4)
 * @returns {{ colliders, destinations, runways, tris, drawCalls,
 *            drawCallsMarginal, meshes, swapGLB, swappedSlots }}
 *   colliders: AABBs { minX, maxX, minZ, maxZ, maxY } — terminal +
 *     every landmark (maxY = real height, for the plane's air
 *     collision). Strips have NO collider (the plane must land on
 *     them; the player walks on them). Palms have none (prop-sized).
 *   swapGLB(slotId, scene): replace a swappable slot's procedural
 *     stand-in with the real GLB (cloned + normalized). Returns
 *     true when it swapped, false when the slot is unknown, already
 *     swapped, or the scene is unusable. Safe to call before the
 *     world builds (no-op) or twice (second call no-ops).
 *   tris / drawCalls: standalone counts; drawCallsMarginal is the
 *     in-game cost (shared-bucket materials cost 0).
 */
export function buildAirDestinations(ctx) {
  const { THREE, group, bucketAdd, xform } = ctx;
  const mats = ctx.mats;
  let tris = 0;
  const bucketMats = new Set();
  const marginalMats = new Set();
  let separateMeshes = 0;
  const colliders = [];
  const cachedGLBs = ctx.cachedGLBs || null;
  // Per-slot live groups (swappable slots only): { holder, swapped }
  const slotGroups = {};
  const swapped = new Set();

  function add(material, geo, matrix, opts, isNewMaterial) {
    bucketAdd(material, geo, matrix, opts || {});
    tris += triCount(geo);
    bucketMats.add(material);
    if (isNewMaterial) marginalMats.add(material);
  }

  // --- New materials (one bucket each = one marginal draw call) ---
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x5a9a8a, roughness: 0.6, metalness: 0.4 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.85, metalness: 0.0 });
  const sandDoubleMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide });
  const glassBlueMat = new THREE.MeshStandardMaterial({ color: 0x7fb2d9, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.0 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9a4a3a, roughness: 0.85, metalness: 0.0 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8, metalness: 0.0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.8 });
  const mosaicGreenMat = new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.4, metalness: 0.3 }); // R15 W8: Sagrada spire tips (Gaudi mosaic green)
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc02020, roughness: 0.5, metalness: 0.2, emissive: 0x600000 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: 0.75, metalness: 0.3 });

  const runwayMat = mats.roadMaterial();
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });

  // Static parked plane (light-plane look, same proportions as the
  // procedural flyable plane, nose +z before rotY). Built into the
  // shared buckets (white paint + dark), so 0 marginal draw calls.
  // Parts are placed by composing each part's local matrix with the
  // yaw + ground translation — no merged geometry needed.
  function buildStaticPlane(x, z, rotY) {
    const base = new THREE.Matrix4().makeRotationY(rotY);
    base.setPosition(x, 0, z);
    const parts = [
      { mat: paintMat, geo: new THREE.CylinderGeometry(0.42, 0.28, 5.6, 10).rotateX(Math.PI / 2), pos: [0, 1.05, 0.1], rot: [0, 0, 0] },
      { mat: paintMat, geo: new THREE.ConeGeometry(0.42, 1.0, 10).rotateX(Math.PI / 2), pos: [0, 1.05, 3.4], rot: [0, 0, 0] },
      { mat: paintMat, geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [-2.25, 0.98, 0.6], rot: [0, 0, 0.07] },
      { mat: paintMat, geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [2.25, 0.98, 0.6], rot: [0, 0, -0.07] },
      { mat: paintMat, geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [-0.8, 1.15, -2.6], rot: [0, 0, 0] },
      { mat: paintMat, geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [0.8, 1.15, -2.6], rot: [0, 0, 0] },
      { mat: paintMat, geo: new THREE.BoxGeometry(0.1, 1.1, 1.2), pos: [0, 1.7, -2.6], rot: [-0.25, 0, 0] },
      { mat: darkMat, geo: new THREE.BoxGeometry(0.7, 0.5, 1.4), pos: [0, 1.35, 1.2], rot: [0, 0, 0] },
      { mat: darkMat, geo: new THREE.BoxGeometry(0.1, 1.7, 0.05), pos: [0, 1.05, 4.15], rot: [0, 0, 0] },
      { mat: darkMat, geo: new THREE.BoxGeometry(0.18, 0.7, 0.18), pos: [-0.55, 0.35, 1.2], rot: [0, 0, 0] },
      { mat: darkMat, geo: new THREE.BoxGeometry(0.18, 0.7, 0.18), pos: [0.55, 0.35, 1.2], rot: [0, 0, 0] },
      { mat: darkMat, geo: new THREE.BoxGeometry(0.18, 0.7, 0.18), pos: [0, 0.35, 2.55], rot: [0, 0, 0] },
    ];
    for (const p of parts) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rot[0], p.rot[1], p.rot[2])),
        new THREE.Vector3(1, 1, 1));
      m.premultiply(base);
      add(p.mat, p.geo, m, { castShadow: true }, false);
    }
  }
  // Parked-plane solid: long axis along the nose (rotY ±π/2 → nose
  // along X, so the long half-extent is X; rotY 0/π → long axis Z).
  function parkedPlaneCollider(p) {
    const alongX = Math.abs(Math.sin(p.rotY)) > 0.5;
    const hx = alongX ? 3.6 : 4.6, hz = alongX ? 4.6 : 3.6;
    return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, maxY: 2.5 };
  }

  // Resolve one cached GLB scene: the harness passes ctx.cachedGLBs;
  // the live game reads the shared furniture cache (same fallback
  // pattern as city-roads / city-parked / city-mosque).
  function cachedScene(file) {
    if (cachedGLBs && cachedGLBs[file]) return cachedGLBs[file];
    try { return getCachedFurnitureGLB(file); } catch (e) { return null; }
  }

  // --- GLB placement: normalize by bounding box ---------------------
  // Returns a holder Group with the CLONED scene inside (shared
  // cache is never mutated), scaled uniformly so its height ==
  // the slot's targetHeight, base on the ground at the slot
  // position, or null when the scene is unusable. The Mint files
  // are ~1.9 m tall with the base ~0.95 m below the origin — the
  // bbox math lifts the base to y=0 whatever the file does.
  function makeGLBHolder(slotId, scene) {
    const slot = LANDMARK_GLB_SLOTS[slotId];
    if (!slot || !scene) return null;
    try {
      const src = scene.scene ? scene.scene : scene;
      const clone = src.clone(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (!(size.y > 0)) return null;
      const s = slot.targetHeight / size.y;
      const center = new THREE.Vector3();
      box.getCenter(center);
      const holder = new THREE.Group();
      holder.position.set(slot.position[0], 0, slot.position[2]);
      holder.rotation.y = slot.rotationY || 0;
      clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      clone.scale.setScalar(s);
      clone.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      holder.add(clone);
      return { holder, tris: countSceneTris(clone) };
    } catch (e) { return null; }
  }

  // A sink collects (material, geo, matrix) parts; the bucket sink
  // merges them into the world buckets at once, the group sink
  // merges them per material into one mesh each (so a swappable
  // landmark is a few meshes that swapGLB can remove wholesale).
  function bucketSink() {
    return {
      add(material, geo, matrix, opts, isNew) { add(material, geo, matrix, opts, isNew); },
      finish() {},
    };
  }
  function groupSink(ox, oz) {
    const byMat = new Map(); // material -> parts[]
    // Parts arrive in WORLD coords (xform); re-base each matrix to
    // landmark-local coords so the holder can sit at (ox, 0, oz)
    // and scale about the landmark's ground point.
    const toLocal = new THREE.Matrix4().makeTranslation(-ox, 0, -oz);
    return {
      add(material, geo, matrix) {
        if (!byMat.has(material)) byMat.set(material, []);
        byMat.get(material).push({ geo, m: toLocal.clone().multiply(matrix) });
      },
      finish(parent) {
        for (const [material, parts] of byMat) {
          const geos = [];
          let vCount = 0, iCount = 0;
          for (const p of parts) {
            const g = p.geo.clone();
            g.applyMatrix4(p.m);
            geos.push(g);
            vCount += g.attributes.position.count;
            iCount += g.index.count;
          }
          const pos = new Float32Array(vCount * 3);
          const nor = new Float32Array(vCount * 3);
          const uv = new Float32Array(vCount * 2);
          const idx = new Uint32Array(iCount);
          let vOff = 0, iOff = 0;
          for (const g of geos) {
            pos.set(g.attributes.position.array, vOff * 3);
            nor.set(g.attributes.normal.array, vOff * 3);
            uv.set(g.attributes.uv.array, vOff * 2);
            const src = g.index.array;
            for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
            vOff += g.attributes.position.count;
            iOff += src.length;
            g.dispose();
          }
          const merged = new THREE.BufferGeometry();
          merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
          merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          merged.setIndex(new THREE.BufferAttribute(idx, 1));
          const mesh = new THREE.Mesh(merged, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          separateMeshes += 1;
          tris += Math.round(iCount / 3);
        }
      },
    };
  }

  // --- Procedural landmark builders (one per kind) ---
  // sink.add(material, geo, matrix, opts?, isNew?) — the bucket sink
  // uses opts/isNew, the group sink ignores them. Heights are the
  // landmark's display height so the collider maxY matches.
  function buildLandmark(lm, sink) {
    const { x, z } = lm;
    const A = (mat, geo, mtx, opts, isNew) => sink.add(mat, geo, mtx, opts, isNew);
    switch (lm.kind) {
      case 'statue-liberty': {
        // Stand-in for the Mint GLB: pedestal + robed figure +
        // crown spikes + torch + tablet. Built at ~20 m natural
        // height; the GROUPED path scales the group to lm.h.
        A(mats.houseWallMats[0], ctx.boxGeo, xform(x, 3, z, 0, 5, 6, 5), { castShadow: true, receiveShadow: true }, false);
        const bodyGeo = new THREE.CylinderGeometry(0.8, 1.4, 7, 10);
        A(copperMat, bodyGeo, xform(x, 6 + 3.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(copperMat, new THREE.SphereGeometry(0.9, 10, 8), xform(x, 6 + 7.6, z, 0, 1, 1, 1), { castShadow: true }, true);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          A(goldMat, new THREE.ConeGeometry(0.14, 0.9, 6),
            xform(x + Math.cos(a) * 0.95, 6 + 8.4, z + Math.sin(a) * 0.95, 0, 1, 1, 1), { castShadow: true }, true);
        }
        A(copperMat, ctx.boxGeo, xform(x + 1.6, 6 + 9.5, z, 0, 0.35, 4.5, 0.35), { castShadow: true }, true);
        A(goldMat, new THREE.ConeGeometry(0.45, 1.4, 8), xform(x + 1.6, 6 + 12.4, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(copperMat, ctx.boxGeo, xform(x - 1.7, 6 + 8.2, z, 0, 0.35, 2.6, 0.35), { castShadow: true }, true);
        A(copperMat, ctx.boxGeo, xform(x - 1.9, 6 + 9.2, z, 0, 0.15, 1.4, 1.0), { castShadow: true }, true);
        break;
      }
      case 'skyscraper': {
        // Stand-in for the Art Deco GLB: stepped tower + setback +
        // roof plant + antenna + lit window strips. Built at lm.h.
        const w = lm.w || 10, d = lm.d || 10, h = lm.h || 24;
        const facade0 = (mats.facadeMats && mats.facadeMats[0]) || mats.houseWallMats[0];
        const facade1 = (mats.facadeMats && mats.facadeMats[1]) || mats.houseWallMats[1];
        A(facade0, ctx.boxGeo, xform(x, h * 0.4, z, 0, w, h * 0.8, d), { castShadow: true, receiveShadow: true }, false);
        A(facade1, ctx.boxGeo, xform(x, h * 0.8 + h * 0.1, z, 0, w * 0.7, h * 0.2, d * 0.7), { castShadow: true }, false);
        A(mats.roofMat, ctx.boxGeo, xform(x, h + 0.4, z, 0, w * 0.5, 0.8, d * 0.5), { castShadow: true }, false);
        A(mats.poleMat, new THREE.CylinderGeometry(0.08, 0.08, 3, 6), xform(x, h + 2.2, z, 0, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 3; i++) {
          A(mats.warmWindowMat, ctx.boxGeo, xform(x, h * (0.25 + i * 0.22), z + d / 2 + 0.06, 0, w * 0.7, 0.5, 0.1), {}, false);
        }
        break;
      }
      case 'big-ben': {
        // Stand-in for the Mint GLB: square clock tower + white
        // clock faces + hands + spire. Built at ~22 m natural
        // height; the GROUPED path scales the group to lm.h.
        const h = 22;
        A(brickMat, ctx.boxGeo, xform(x, h * 0.42, z, 0, 4.5, h * 0.84, 4.5), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, ctx.boxGeo, xform(x, h * 0.84 + 0.9, z, 0, 4.7, 1.8, 4.7), { castShadow: true }, true);
        for (const [dx, dz, ry] of [[0, 2.36, 0], [0, -2.36, Math.PI], [2.36, 0, Math.PI / 2], [-2.36, 0, -Math.PI / 2]]) {
          A(whiteMat, ctx.boxGeo, xform(x + dx, h * 0.72, z + dz, ry, 3.0, 3.0, 0.12), { castShadow: true }, true);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + dx * 1.04, h * 0.72 + 0.5, z + dz * 1.04, ry, 0.12, 0.9, 0.12), {}, false);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + dx * 1.04, h * 0.72, z + dz * 1.04, ry, 0.9, 0.12, 0.12), {}, false);
        }
        A(mats.roofMat, new THREE.ConeGeometry(3.2, 4, 4), xform(x, h * 0.84 + 1.8 + 2, z, Math.PI / 4, 1, 1, 1), { castShadow: true }, false);
        break;
      }
      case 'tower-bridge': {
        // Stand-in for the Mint GLB: two towers + deck + suspension
        // chains. Built at ~14 m natural height (same as the slot).
        const h = 14;
        for (const s of [-1, 1]) {
          const tx = x + s * 7;
          A(brickMat, ctx.boxGeo, xform(tx, h * 0.4, z, 0, 4, h * 0.8, 4), { castShadow: true, receiveShadow: true }, true);
          A(whiteMat, ctx.boxGeo, xform(tx, h * 0.8 + 0.8, z, 0, 4.4, 1.6, 4.4), { castShadow: true }, true);
          A(mats.roofMat, new THREE.ConeGeometry(2.8, 3, 4), xform(tx, h * 0.8 + 1.6 + 1.5, z, Math.PI / 4, 1, 1, 1), { castShadow: true }, false);
        }
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.2, z, 0, 18, 1.2, 5), { castShadow: true }, false);
        A(whiteMat, ctx.boxGeo, xform(x, 2.6, z, 0, 18, 0.5, 5.4), { castShadow: true }, true);
        for (const s of [-1, 1]) {
          const chainGeo = new THREE.CylinderGeometry(0.09, 0.09, 9.5, 6);
          chainGeo.rotateZ(0.5 * s);
          A(darkMat, chainGeo, xform(x + s * 4.5, h * 0.55, z + 2.6, 0, 1, 1, 1), { castShadow: true }, true);
          const chainGeo2 = new THREE.CylinderGeometry(0.09, 0.09, 9.5, 6);
          chainGeo2.rotateZ(0.5 * s);
          A(darkMat, chainGeo2, xform(x + s * 4.5, h * 0.55, z - 2.6, 0, 1, 1, 1), { castShadow: true }, true);
        }
        break;
      }
      case 'london-eye': {
        const r = lm.r || 11;
        const rimGeo = new THREE.TorusGeometry(r, 0.35, 8, 28);
        A(whiteMat, rimGeo, xform(x, r + 1.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.poleMat, new THREE.CylinderGeometry(0.5, 0.5, 1.2, 10), xform(x, r + 1.5, z, Math.PI / 2, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          A(mats.poleMat, ctx.boxGeo, xform(x + Math.cos(a) * (r / 2), r + 1.5 + Math.sin(a) * (r / 2), z, 0, 0.18, r, 0.18), {}, false);
          A(glassBlueMat, ctx.boxGeo, xform(x + Math.cos(a) * r, r + 1.5 + Math.sin(a) * r, z + 0.6, 0, 0.9, 0.9, 0.9), { castShadow: true }, true);
        }
        for (const s of [-1, 1]) {
          A(mats.poleMat, ctx.boxGeo, xform(x + s * 3.2, (r + 1.5) / 2, z, 0, 0.4, r + 1.5, 0.4), { castShadow: true }, false);
        }
        break;
      }
      case 'townhouse': {
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 7;
        A(brickMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        const roofGeo = new THREE.CylinderGeometry(3.6, 3.6, w + 0.6, 3, 1);
        roofGeo.rotateZ(Math.PI / 2);
        roofGeo.rotateX(-Math.PI / 2);
        A(mats.roofMat, roofGeo, xform(x, h + 0.67, z, 0, 1, 0.226, 1), { castShadow: true }, false);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.4, z + d / 2 + 0.05, 0, 1.1, 2.2, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 4, h * 0.62, z + d / 2 + 0.05, 0, 1.4, 1.2, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x + w / 4, h * 0.62, z + d / 2 + 0.05, 0, 1.4, 1.2, 0.1), {}, false);
        break;
      }
      case 'kingdom-tower': {
        // W18 §3.1 spec (no free download exists): real Kingdom
        // Centre, Riyadh — 302.3 m, two wings + podium; the
        // signature is the top: a giant inverted-catenary arch
        // opening through the UPPER third, spanned near the top by
        // a 56 m glass skybridge. Display ~100 m (1:3 scale):
        // solid slab to 65 m, two legs 65..100 m with a 7 m void
        // between them, half-cylinder arch vault over the void,
        // glass skybridge across at ~90 m, podium at the foot.
        // Blue glass curtain wall, pale stone frame + podium.
        const h = lm.h || 100;
        const legW = 6, gapW = 7, depth = 12, totalW = legW * 2 + gapW; // 19
        const slabTop = h * 0.65;
        A(sandMat, ctx.boxGeo, xform(x, slabTop / 2, z, 0, totalW, slabTop, depth), { castShadow: true, receiveShadow: true }, true);
        for (const s of [-1, 1]) {
          A(sandMat, ctx.boxGeo, xform(x + s * (gapW / 2 + legW / 2), slabTop + (h - slabTop) / 2, z, 0, legW, h - slabTop, depth), { castShadow: true }, true);
        }
        // Arch vault: half-cylinder shell over the void, axis along z.
        // thetaStart π/2, length π = the TOP half after rotateX(π/2),
        // so the opening faces down over the void. Double-sided so
        // the arch reads from below as well as from the air.
        const vaultGeo = new THREE.CylinderGeometry(gapW / 2 + 0.4, gapW / 2 + 0.4, depth, 12, 1, true, Math.PI / 2, Math.PI);
        vaultGeo.rotateX(Math.PI / 2);
        A(sandDoubleMat, vaultGeo, xform(x, h - 4, z, 0, 1, 1, 1), { castShadow: true }, true);
        // Skybridge: glass box spanning the void near the top, white frame.
        const bridgeY = slabTop + (h - slabTop) * 0.72;
        A(whiteMat, ctx.boxGeo, xform(x, bridgeY, z, 0, gapW + 2.4, 3.0, 0.6), { castShadow: true }, true);
        A(glassBlueMat, ctx.boxGeo, xform(x, bridgeY, z + 0.4, 0, gapW + 1.2, 2.2, 0.3), {}, true);
        // Blue glass strips on the slab face + podium base.
        A(glassBlueMat, ctx.boxGeo, xform(x, slabTop * 0.5, z + depth / 2 + 0.06, 0, totalW * 0.7, slabTop * 0.8, 0.12), {}, true);
        A(sandMat, ctx.boxGeo, xform(x, 2, z, 0, totalW + 6, 4, depth + 6), { castShadow: true, receiveShadow: true }, true);
        break;
      }
      case 'sand-block': {
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 6;
        A(sandMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        A(mats.roofMat, ctx.boxGeo, xform(x, h + 0.3, z, 0, w + 0.4, 0.6, d + 0.4), { castShadow: true }, false);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.4, z + d / 2 + 0.05, 0, 1.1, 2.4, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 4, h * 0.6, z + d / 2 + 0.05, 0, 1.2, 1.0, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x + w / 4, h * 0.6, z + d / 2 + 0.05, 0, 1.2, 1.0, 0.1), {}, false);
        break;
      }
      case 'cn-tower': {
        // W18 §3.2 spec (no free download exists): real CN Tower,
        // Toronto — 553.33 m. Three flared legs + tapering shaft +
        // main pod with dark glass band + SkyPod + needle antenna
        // with red beacon. Display ~120 m (1:4.6 scale).
        const h = lm.h || 120;
        // Legs: tapered cylinders, tilted 12° so the foot splays
        // out to r≈9 and the top meets the shaft at y≈28. The
        // tilt is baked into the geometry (rotateZ), then the
        // geometry is spun to the leg's azimuth — geometry-level
        // rotations compose predictably, unlike Euler guesses.
        for (let i = 0; i < 3; i++) {
          const az = (i / 3) * Math.PI * 2;
          const legGeo = new THREE.CylinderGeometry(1.3, 2.1, 32, 8);
          legGeo.rotateZ(0.21); // top leans toward -x (the centre)
          legGeo.rotateY(az);
          A(whiteMat, legGeo, xform(x + Math.cos(az) * 5.2, 15, z + Math.sin(az) * 5.2, 0, 1, 1, 1), { castShadow: true }, true);
        }
        // Shaft: tapered, y 20..92. Pod: disc y 92..101 + dark
        // glass band. SkyPod y 106..111. Antenna 111..120 + beacon.
        A(whiteMat, new THREE.CylinderGeometry(2.8, 4.5, 72, 12), xform(x, 56, z, 0, 1, 1, 1), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, new THREE.CylinderGeometry(7.5, 6.8, 9, 14), xform(x, 96.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.darkWindowMat, new THREE.CylinderGeometry(7.7, 7.7, 3, 14), xform(x, 97, z, 0, 1, 1, 1), {}, false);
        A(whiteMat, new THREE.CylinderGeometry(3.8, 3.4, 5, 12), xform(x, 108.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(darkMat, new THREE.CylinderGeometry(0.15, 0.5, 9, 8), xform(x, 115.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(redMat, new THREE.SphereGeometry(0.6, 8, 6), xform(x, 120, z, 0, 1, 1, 1), { castShadow: true }, true);
        void h;
        break;
      }
      case 'sagrada-familia': {
        // R15 W8 spec (§4 in r15-w8-notes.md — no free no-sign-in
        // download exists): the real Sagrada Familia, Barcelona —
        // Gaudi's basilica, Latin-cross plan, 18 spires: 12 apostle
        // bell towers (4 per facade), 4 Evangelist towers, the
        // Virgin Mary tower (star) over the apse, and the central
        // Jesus Christ tower, 172.5 m — the world's tallest church.
        // Display ~60 m (1:2.9 scale) so it reads beside the 60 m
        // Statue/Big Ben: the silhouette is the spire forest — a
        // tall central tower with a gold cross, the Mary star, and
        // 12+4 tapering spires with coloured mosaic tips rising
        // from a sandstone nave + transept + rounded apse. Warm
        // sandstone + white + gold + mosaic green/blue/red tips.
        // Built at lm.h directly (like Kingdom/CN), ~1.2k tris.
        const h = lm.h || 60;
        const tipMats = [goldMat, redMat, glassBlueMat, mosaicGreenMat];
        // Plinth + nave (long axis X, Passion facade west toward
        // the strip) + transept + rounded apse (east end).
        A(sandMat, ctx.boxGeo, xform(x, 1, z, 0, 30, 2, 20), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, ctx.boxGeo, xform(x, 8, z, 0, 24, 12, 12), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, ctx.boxGeo, xform(x + 4, 7, z, 0, 10, 10, 20), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, new THREE.CylinderGeometry(5, 5, 10, 12), xform(x + 13, 7, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.roofMat, ctx.boxGeo, xform(x, 14.5, z, 0, 25, 1, 13), { castShadow: true }, false);
        A(mats.roofMat, ctx.boxGeo, xform(x + 4, 12.5, z, 0, 11, 1, 21), { castShadow: true }, false);
        // Rose window on the west (Passion) facade + nave windows.
        const roseGeo = new THREE.CylinderGeometry(2, 2, 0.12, 12);
        roseGeo.rotateZ(Math.PI / 2);
        A(glassBlueMat, roseGeo, xform(x - 12.05, 9, z, 0, 1, 1, 1), {}, true);
        for (const sx of [-8, -3, 3, 8]) {
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + sx, 8, z + 6.05, 0, 1, 4, 0.1), {}, false);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + sx, 8, z - 6.05, 0, 1, 4, 0.1), {}, false);
        }
        // 12 apostle spires: 4 west (Passion, h 40) + 4 east
        // (Nativity, h 44), tapering cylinders + cone tips +
        // coloured mosaic finials, one colour per spire.
        let tip = 0;
        for (const [ex, eh] of [[-12, 40], [12, 44]]) {
          for (const ez of [-4.5, -1.5, 1.5, 4.5]) {
            A(sandMat, new THREE.CylinderGeometry(0.7, 1.1, eh, 8), xform(x + ex, 2 + eh / 2, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            A(whiteMat, new THREE.ConeGeometry(1.0, 6, 8), xform(x + ex, 2 + eh + 3, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            A(tipMats[tip % 4], new THREE.ConeGeometry(0.5, 2, 6), xform(x + ex, 2 + eh + 7, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            tip++;
          }
        }
        // 4 Evangelist towers around the crossing (h 40 + tip → 48.5).
        for (const [ex, ez] of [[-2, -6], [-2, 6], [6, -6], [6, 6]]) {
          A(sandMat, new THREE.CylinderGeometry(1.0, 1.5, 40, 10), xform(x + ex, 22, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
          A(whiteMat, new THREE.ConeGeometry(1.4, 5, 10), xform(x + ex, 44.5, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
          A(goldMat, new THREE.ConeGeometry(0.6, 1.5, 6), xform(x + ex, 47.75, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
        }
        // Virgin Mary tower over the apse (h 50 + star → ~54.4).
        A(sandMat, new THREE.CylinderGeometry(1.2, 1.7, 50, 10), xform(x + 13, 27, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(goldMat, new THREE.SphereGeometry(0.9, 8, 6), xform(x + 13, 53.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x + 13, 53.5, z, 0, 2.6, 0.25, 0.25), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x + 13, 53.5, z, 0, 0.25, 2.6, 0.25), { castShadow: true }, true);
        // Jesus Christ tower, centre: tapered shaft to 56 + gold
        // 4-armed cross to exactly lm.h (60) — the tallest spire,
        // so the silhouette peaks in the middle like the real one.
        A(whiteMat, new THREE.CylinderGeometry(1.2, 2.0, 54, 12), xform(x, 29, z, 0, 1, 1, 1), { castShadow: true, receiveShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x, 58, z, 0, 0.5, 4, 0.5), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x, 58.5, z, 0, 2.4, 0.5, 0.5), { castShadow: true }, true);
        void h;
        break;
      }
      case 'gaudi-house': {
        // Generic Gaudi-STYLE Barcelona townhouse (dressing only —
        // never labelled with a real building's name): warm
        // sandstone walls, mosaic-blue roof band, wavy roof, gold
        // finial, arched door + warm windows facing the strip.
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 8;
        A(sandMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        A(glassBlueMat, ctx.boxGeo, xform(x, h + 0.4, z, 0, w + 0.4, 0.8, d + 0.4), { castShadow: true }, true);
        const roofGeo = new THREE.CylinderGeometry(3.6, 3.6, w + 0.6, 3, 1);
        roofGeo.rotateZ(Math.PI / 2);
        roofGeo.rotateX(-Math.PI / 2);
        A(brickMat, roofGeo, xform(x, h + 1.47, z, 0, 1, 0.226, 1), { castShadow: true }, true);
        A(goldMat, new THREE.SphereGeometry(0.5, 8, 6), xform(x, h + 2.4, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, 1.4, z, 0, 0.1, 2.4, 1.2), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, h * 0.62, z - d / 4, 0, 0.1, 1.2, 1.2), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, h * 0.62, z + d / 4, 0, 0.1, 1.2, 1.2), {}, false);
        break;
      }
      case 'glass-tower': {
        const w = lm.w || 10, d = lm.d || 10, h = lm.h || 24;
        A(glassBlueMat, ctx.boxGeo, xform(x, h * 0.45, z, 0, w, h * 0.9, d), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, ctx.boxGeo, xform(x, h * 0.9 + 0.5, z, 0, w * 0.7, 1.0, d * 0.7), { castShadow: true }, true);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, h * 0.15, z + d / 2 + 0.06, 0, w * 0.6, 1.6, 0.1), {}, false);
        break;
      }
      case 'palm': {
        A(mats.trunkMat, new THREE.CylinderGeometry(0.16, 0.24, 3.4, 8), xform(x, 1.7, z, 0, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          A(mats.palmLeafMat, ctx.boxGeo, xform(x + Math.cos(a) * 1.1, 3.9, z + Math.sin(a) * 1.1, a, 2.2, 0.08, 0.5), { castShadow: true }, false);
        }
        break;
      }
      default:
        break;
    }
  }

  // Natural (unscaled) height of a procedural stand-in, for the
  // GROUPED path: the group is scaled by lm.h / naturalH so the
  // stand-in matches the slot's display height.
  function naturalHeight(lm) {
    switch (lm.kind) {
      case 'statue-liberty': return 20;
      case 'big-ben': return 22;
      case 'tower-bridge': return 14;
      default: return lm.h || 20; // skyscraper builds at lm.h already
    }
  }

  // Footprint + height of one landmark, for its collider (maxY = the
  // real display height, so the plane's air collision uses it, not
  // a tier default). Palms are prop-sized: no collider.
  function landmarkCollider(lm) {
    switch (lm.kind) {
      case 'statue-liberty': {
        const s = (lm.h || 60) / 20; // built at 20 m, scaled to lm.h
        return { minX: lm.x - 2.5 * s, maxX: lm.x + 2.5 * s, minZ: lm.z - 2.5 * s, maxZ: lm.z + 2.5 * s, maxY: lm.h || 60 };
      }
      case 'skyscraper':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'big-ben': {
        const s = (lm.h || 60) / 22;
        return { minX: lm.x - 2.5 * s, maxX: lm.x + 2.5 * s, minZ: lm.z - 2.5 * s, maxZ: lm.z + 2.5 * s, maxY: lm.h || 60 };
      }
      case 'tower-bridge': {
        const w = 23, d = 20; // 2 towers 18 m apart + deck; GLB at 14 m is 23×20
        return { minX: lm.x - w / 2, maxX: lm.x + w / 2, minZ: lm.z - d / 2, maxZ: lm.z + d / 2, maxY: lm.h || 14 };
      }
      case 'london-eye': {
        const r = lm.r || 11;
        return { minX: lm.x - r, maxX: lm.x + r, minZ: lm.z - 2, maxZ: lm.z + 2, maxY: r * 2 + 1.5 };
      }
      case 'townhouse': case 'sand-block':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'sagrada-familia':
        // Footprint covers the plinth (30×20) + the apse bulge
        // (east to x+18); maxY = the Jesus cross tip (lm.h = 60).
        return { minX: lm.x - 15, maxX: lm.x + 18, minZ: lm.z - 11, maxZ: lm.z + 11, maxY: lm.h || 60 };
      case 'gaudi-house':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'kingdom-tower':
        return { minX: lm.x - 12.5, maxX: lm.x + 12.5, minZ: lm.z - 9, maxZ: lm.z + 9, maxY: lm.h || 100 };
      case 'cn-tower':
        return { minX: lm.x - 10, maxX: lm.x + 10, minZ: lm.z - 10, maxZ: lm.z + 10, maxY: lm.h || 120 };
      default: return null; // palm and friends: no collider
    }
  }

  // --- Build all five destinations ---
  for (const dest of AIR_DESTINATIONS) {
    const S = dest.strip;
    const T = dest.terminal;

    // Runway slab (shared road asphalt, same as the airstrip) + white
    // markings: centreline dashes, threshold keys, edge lines.
    // NORTH–SOUTH strip: length runs along Z, width along X.
    add(runwayMat, ctx.boxGeo, xform(S.cx, 0.04, S.cz, 0, S.width, 0.08, S.length),
      { receiveShadow: true }, true);
    for (let i = 0; i < 8; i++) {
      const zz = S.zMin + 8 + i * 9.5;
      add(paintMat, ctx.boxGeo, xform(S.cx, 0.09, zz, 0, 0.5, 0.02, 4), { receiveShadow: true }, true);
    }
    for (const zz of [S.zMin + 2.5, S.zMax - 2.5]) {
      for (const xx of [S.cx - 3.5, S.cx - 1.2, S.cx + 1.2, S.cx + 3.5]) {
        add(paintMat, ctx.boxGeo, xform(xx, 0.09, zz, 0, 1.5, 0.02, 4), { receiveShadow: true }, true);
      }
    }
    for (const xx of [S.xMin + 0.6, S.xMax - 0.6]) {
      add(paintMat, ctx.boxGeo, xform(xx, 0.09, S.cz, 0, 0.3, 0.02, S.length - 2), { receiveShadow: true }, true);
    }
    // Runway edge lights (warm boxes, same as the airstrip).
    const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    for (let i = 0; i < 5; i++) {
      const zz = S.zMin + 6 + i * ((S.length - 12) / 4);
      for (const xx of [S.xMin + 0.5, S.xMax - 0.5]) {
        add(mats.lampHeadMat, lightGeo, xform(xx, 0.15, zz, 0, 1, 1, 1), {}, false);
      }
    }

    // Terminal: cream walls + roof + dark door facing the strip +
    // city sign (faces the strip so the pilot reads it on approach).
    // Terminals sit EAST (USA/Canada) or WEST (UK/Saudi) of the
    // strip, so the door + sign are on the strip-facing X face:
    // signRotY −π/2 = faces west (door on the west face),
    // +π/2 = faces east (door on the east face).
    const facesWest = dest.signRotY < 0;
    add(mats.houseWallMats[1], ctx.boxGeo,
      xform(T.x, T.h / 2, T.z, 0, T.w, T.h, T.d), { castShadow: true, receiveShadow: true }, false);
    add(mats.roofMat, ctx.boxGeo, xform(T.x, T.h + 0.3, T.z, 0, T.w + 0.6, 0.6, T.d + 0.6), { castShadow: true }, false);
    const doorX = facesWest ? T.x - T.w / 2 - 0.05 : T.x + T.w / 2 + 0.05;
    add(mats.darkWindowMat, ctx.boxGeo, xform(doorX, 1.6, T.z, 0, 0.1, 3.2, 2.4), { castShadow: true }, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX, 3.2, T.z - 4.5, 0, 0.1, 1.4, 2.2), {}, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX, 3.2, T.z + 4.5, 0, 0.1, 1.4, 2.2), {}, false);
    if (ctx.addSign) ctx.addSign(dest.city.toUpperCase(), '#ffd27a', doorX + (facesWest ? -0.1 : 0.1), T.h + 1.6, T.z, dest.signRotY, 7);
    tris += 2; // the sign plane (addSign's own mesh)
    separateMeshes += 1;
    colliders.push({
      minX: T.x - T.w / 2, maxX: T.x + T.w / 2,
      minZ: T.z - T.d / 2, maxZ: T.z + T.d / 2, maxY: T.h + 0.6,
    });

    // Landmarks: real GLB when cached at build time, else the
    // procedural stand-in. Swappable slots build their stand-in
    // as a separate merged group (so swapGLB can replace it);
    // the rest go straight into the shared buckets.
    for (const lm of dest.landmarks) {
      const slotId = lm.slot || null;
      const swappable = !!(slotId && SWAPPABLE_SLOTS.has(slotId));
      let placedGLB = null;
      if (slotId) {
        const scene = cachedScene(LANDMARK_GLB_SLOTS[slotId].file);
        if (scene) placedGLB = makeGLBHolder(slotId, scene);
      }
      if (placedGLB) {
        group.add(placedGLB.holder);
        separateMeshes += 1;
        tris += placedGLB.tris;
        slotGroups[slotId] = { holder: placedGLB.holder, swapped: true };
        swapped.add(slotId);
      } else if (swappable) {
        const holder = new THREE.Group();
        const sink = groupSink(lm.x, lm.z);
        buildLandmark(lm, sink);
        sink.finish(holder);
        // Scale the stand-in to the slot's display height. Parts
        // are landmark-local now, so the holder scales about the
        // landmark's ground point (lm.x, 0, lm.z).
        const nh = naturalHeight(lm);
        const sc = nh > 0 ? (lm.h || nh) / nh : 1;
        holder.position.set(lm.x, 0, lm.z);
        holder.scale.setScalar(sc);
        group.add(holder);
        slotGroups[slotId] = { holder, swapped: false };
      } else {
        buildLandmark(lm, bucketSink());
      }
      const c = landmarkCollider(lm);
      if (c) colliders.push(c);
    }
  }

  // --- SECOND AIRPORT (South Airport) + parked planes -----------------
  // Owner order 3 Dec ~16:23 PKT: TWO airports — main international
  // (NE, existing) + this one, so planes fly airport-to-airport AND
  // to the international destinations. M17 lands here before New York.
  {
    const A2 = AIRPORT_2;
    const S2 = A2.strip;
    const T2 = A2.terminal;
    // Runway slab + markings + edge lights (same N–S pattern as above).
    add(runwayMat, ctx.boxGeo, xform(S2.cx, 0.04, S2.cz, 0, S2.width, 0.08, S2.length),
      { receiveShadow: true }, true);
    for (let i = 0; i < 8; i++) {
      const zz = S2.zMin + 8 + i * 9.5;
      add(paintMat, ctx.boxGeo, xform(S2.cx, 0.09, zz, 0, 0.5, 0.02, 4), { receiveShadow: true }, true);
    }
    for (const zz of [S2.zMin + 2.5, S2.zMax - 2.5]) {
      for (const xx of [S2.cx - 3.5, S2.cx - 1.2, S2.cx + 1.2, S2.cx + 3.5]) {
        add(paintMat, ctx.boxGeo, xform(xx, 0.09, zz, 0, 1.5, 0.02, 4), { receiveShadow: true }, true);
      }
    }
    for (const xx of [S2.xMin + 0.6, S2.xMax - 0.6]) {
      add(paintMat, ctx.boxGeo, xform(xx, 0.09, S2.cz, 0, 0.3, 0.02, S2.length - 2), { receiveShadow: true }, true);
    }
    const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    for (let i = 0; i < 5; i++) {
      const zz = S2.zMin + 6 + i * ((S2.length - 12) / 4);
      for (const xx of [S2.xMin + 0.5, S2.xMax - 0.5]) {
        add(mats.lampHeadMat, lightGeo, xform(xx, 0.15, zz, 0, 1, 1, 1), {}, false);
      }
    }
    // Apron (asphalt, EAST of the runway) + link road (asphalt)
    // from the south ring road (z 308) to the apron's north edge —
    // the road ends where the apron starts, so no slab overlaps
    // the runway.
    add(runwayMat, ctx.boxGeo, xform(A2.apron.x, 0.03, A2.apron.z, 0, A2.apron.w, 0.06, A2.apron.d), { receiveShadow: true }, true);
    const linkLen = A2.linkRoad.zMax - A2.linkRoad.zMin;
    add(runwayMat, ctx.boxGeo, xform(A2.linkRoad.x, 0.03, (A2.linkRoad.zMin + A2.linkRoad.zMax) / 2, 0, A2.linkRoad.width, 0.06, linkLen), { receiveShadow: true }, true);
    // Terminal: bigger than the destination terminals (30 x 9 x 10),
    // door + glass front facing the runway (west, −x), city sign.
    add(mats.houseWallMats[1], ctx.boxGeo,
      xform(T2.x, T2.h / 2, T2.z, 0, T2.w, T2.h, T2.d), { castShadow: true, receiveShadow: true }, false);
    add(mats.roofMat, ctx.boxGeo, xform(T2.x, T2.h + 0.3, T2.z, 0, T2.w + 0.6, 0.6, T2.d + 0.6), { castShadow: true }, false);
    const doorX2 = T2.x - T2.w / 2 - 0.05;
    add(mats.darkWindowMat, ctx.boxGeo, xform(doorX2, 1.6, T2.z, 0, 0.1, 3.2, 2.4), { castShadow: true }, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX2, 3.2, T2.z - 8, 0, 0.1, 1.4, 2.2), {}, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX2, 3.2, T2.z + 8, 0, 0.1, 1.4, 2.2), {}, false);
    if (ctx.addSign) ctx.addSign('SOUTH AIRPORT', '#ffd27a', doorX2 - 0.1, T2.h + 1.6, T2.z, -Math.PI / 2, 7);
    tris += 2; // the sign plane (addSign's own mesh)
    separateMeshes += 1;
    colliders.push({
      minX: T2.x - T2.w / 2, maxX: T2.x + T2.w / 2,
      minZ: T2.z - T2.d / 2, maxZ: T2.z + T2.d / 2, maxY: T2.h + 0.6,
    });
    // Control tower at the apron's west end: shaft + glass cab + cap.
    const TW2 = A2.tower;
    add(mats.houseWallMats[0], ctx.boxGeo, xform(TW2.x, TW2.h / 2, TW2.z, 0, TW2.w, TW2.h, TW2.d), { castShadow: true, receiveShadow: true }, false);
    add(mats.darkWindowMat, ctx.boxGeo, xform(TW2.x, TW2.h + 1, TW2.z, 0, TW2.w + 1, 2, TW2.d + 1), { castShadow: true }, false);
    add(mats.roofMat, ctx.boxGeo, xform(TW2.x, TW2.h + 2.3, TW2.z, 0, TW2.w + 1.4, 0.6, TW2.d + 1.4), { castShadow: true }, false);
    colliders.push({
      minX: TW2.x - TW2.w / 2, maxX: TW2.x + TW2.w / 2,
      minZ: TW2.z - TW2.d / 2, maxZ: TW2.z + TW2.d / 2, maxY: TW2.h + 2.6,
    });
    // Parked planes on the apron (both airports) — planes on the
    // ground at each airport, per the owner order.
    for (const p of A2.parkedPlanes) { buildStaticPlane(p.x, p.z, p.rotY); colliders.push(parkedPlaneCollider(p)); }
    for (const p of AIRPORT_1_PARKED_PLANES) { buildStaticPlane(p.x, p.z, p.rotY); colliders.push(parkedPlaneCollider(p)); }
  }

  // Replace one swappable slot's stand-in with the real GLB.
  // Safe any time after buildAirDestinations returns; no-ops when
  // the slot is unknown, already swapped, or the scene is bad.
  function swapGLB(slotId, scene) {
    if (!slotId || !SWAPPABLE_SLOTS.has(slotId)) return false;
    if (swapped.has(slotId)) return false;
    const rec = slotGroups[slotId];
    if (!rec || rec.swapped) return false;
    const placed = makeGLBHolder(slotId, scene);
    if (!placed) return false;
    try { group.remove(rec.holder); } catch (e) { /* already gone */ }
    group.add(placed.holder);
    separateMeshes += 1;
    tris += placed.tris;
    slotGroups[slotId] = { holder: placed.holder, swapped: true };
    swapped.add(slotId);
    return true;
  }

  return {
    colliders,
    destinations: AIR_DESTINATIONS,
    airport2: AIRPORT_2,
    airport1ParkedPlanes: AIRPORT_1_PARKED_PLANES,
    runways: [...DESTINATION_RUNWAYS, AIRPORT_2_RUNWAY],
    tris: Math.round(tris),
    drawCalls: bucketMats.size + separateMeshes,
    drawCallsMarginal: marginalMats.size + separateMeshes,
    meshes: separateMeshes,
    swapGLB,
    swappedSlots: () => Array.from(swapped),
  };
}
