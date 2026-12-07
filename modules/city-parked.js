// ============================================================================
// Grand City Chase — PARKED VEHICLES (Worker D)
// ----------------------------------------------------------------------------
// buildParkedVehicles(ctx) — ALL parked cars + parked bikes in the city.
//
// Moved out of modules/world.js (the "Parking-lot markings + parked cars"
// part of the Mall section, and the "DAY VIEW: parked bikes as street
// props" section) and improved per CITY-PLAN.md §2 (Mall) + §1 mistake #9
// + §9 DENSITY (owner playtest 29 Nov 2026: the map must feel COMPLETE,
// cars lining the streets in every district, not empty roads):
//   - the mall lot reads FULL: a SECOND row of parked cars (lot total 12),
//     the second row reversed (nose-to-nose with the first row, as in a
//     real lot) and staggered, with varied colours and angles;
//   - street parking in EVERY district: Downtown NS avenue (10) + EW
//     avenue (10), bazaar edge (2), beach road (6), village approach (2)
//     + village lanes (4) — 52 parked cars total, so driving forward
//     there are always cars ahead;
//   - 2 more parked bikes (village path edge, bazaar edge) — 4 total.
// The glossy clearcoat PBR paint is kept on the InstancedMesh bodies/
// hoods so the paint reads crisp at Medium/DPR 1.5, not blurry.
//
// ROUND 14 (W5, P-PARKED): a parked car is a REAL Vinish GLB car when
// its file is already cached at build time (preloaded at boot in
// index.html, or passed in via ctx.cachedGLBs in the harness) — the
// bake is SYNCHRONOUS and the baked car is ONE merged mesh (1 draw
// call, ~2.6k tris, wheels merged in — a parked car never spins them).
// Sync-only ON PURPOSE: the procedural car's detail parts merge into
// shared buckets at build time and cannot be hidden per-car afterwards,
// so a car that is not baked HERE stays procedural forever — never a
// half-swapped car with procedural wheels poking through a GLB body.
// When the GLB is not cached (slow network, failed preload, offline),
// the car stays procedural (the pre-R14 behaviour) — nothing is ever
// missing. The 6 species cycle round-robin (sedan/taxi/sports/suv/van/
// pickup) with the spec's own colour as the paint tint; the collider
// is the baked footprint (up to 4.812 m long, 1.92 m wide — the Vinish
// cars are longer than the old 4.0 m procedural box).
import { bakeGLBVehicle, buildParkedBakedMesh, makeBakedMaterial } from './city-glb-bake.js';
import { getCachedFurnitureGLB } from './city-furniture.js';
//
// STATIC geometry only. Parked-car bodies + sloped hoods + roof panels
// share ONE body geometry + ONE hood geometry + ONE roof geometry in
// three InstancedMeshes with per-instance paint colour (3 draw calls
// for 52 cars); roof tops + wheels merge into shared buckets. Parked
// bikes merge into buckets, matching the rebuilt City Bike (round torus
// wheels + rim discs + headlight).
//
// No parked vehicle sits on a road, crossing, path or spawn sightline:
//   - mall lot rows sit on the mall parking-lot pad (x 75..185, z 5..51);
//   - street cars sit on the shoulder just outside the road edge
//     (x = +/-10 on the NS avenue, z = +/-10 on the EW avenue, +/-18 on
//     the beach sand south of the boardwalk, x = 124 / 136 beside the mall
//     link road at x = 130, x = +/-6 / +/-30 on the village lane edges);
//   - bikes sit on the boardwalk / lot aisle / path edge / street edge,
//     never in the middle of a path or road.
// All positions are inside ±215 (ROUND 3: bounds extended).
//
// Exports: buildParkedVehicles(ctx) → { colliders } — one AABB
// { minX, maxX, minZ, maxZ } per parked car (52) + per parked bike (4),
// for the coordinator's collision resolver (CITY-PLAN §10.1). ctx is the
// frozen interface from CITY-PLAN.md §4 (scene, group, THREE, rand, pick,
// bucketAdd, xform, place, boxGeo, mats, tex, addSign, makeBlobShadow,
// lampLights, BOUNDS, DISTRICTS, SPAWN, ZONES, BUDGETS). This file imports
// nothing.
// ============================================================================

/**
 * Add every parked car + parked bike to ctx.group.
 * @param {Object} ctx — the frozen world-build context (see header)
 */
export function buildParkedVehicles(ctx) {
  const { THREE, group, bucketAdd, place } = ctx;
  const darkWindowMat = ctx.mats.darkWindowMat;

  // ROUND 14 (W5, P-PARKED): real-GLB bake (see header). One bake per
  // (species, tint); the GEOMETRY is shared across cars of the same
  // species+tint, each placement getting its own Mesh (1 dc each).
  const PARKED_SPECIES = ['sedan', 'taxi', 'sports', 'suv', 'van', 'pickup', 'coupe', 'evWhite', 'evBlue', 'boxySuv']; // R31: + 4 new cars (P-PARKED)
  const PARKED_GLB_FILES = {
    sedan: 'assets/vehicles/vinish-sedan.glb',
    taxi: 'assets/vehicles/vinish-taxi.glb',
    sports: 'assets/vehicles/vinish-car-gt-red-traffic.glb', // R31: GT red traffic variant
    suv: 'assets/vehicles/vinish-car-ev-suv-blue-traffic.glb', // R31: EV SUV blue traffic variant
    coupe: 'assets/vehicles/vinish-car-gt-teal-traffic.glb', // R31: coupe rides the GT red body
    evWhite: 'assets/vehicles/vinish-car-ev-white-traffic.glb', // R31: white futuristic sports
    evBlue: 'assets/vehicles/vinish-car-ev-blue-traffic.glb', // R31: blue futuristic sports
    boxySuv: 'assets/vehicles/vinish-car-boxy-orange-traffic.glb', // R31: orange off-road SUV (owner-approved 6 Dec 01:09)
    van: 'assets/vehicles/vinish-van.glb',
    pickup: 'assets/vehicles/vinish-pickup.glb',
  };
  const PARKED_WHEELS = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'];
  const _parkedBakeCache = new Map(); // `${species}|${tint}` -> baked geometry | null
  const _parkedBakedMat = makeBakedMaterial(THREE);
  let bakedCount = 0;
  function tryBakeParkedCar(species, tint) {
    const key = species + '|' + tint;
    if (_parkedBakeCache.has(key)) {
      const geo = _parkedBakeCache.get(key);
      return geo ? new THREE.Mesh(geo, _parkedBakedMat) : null;
    }
    const file = PARKED_GLB_FILES[species];
    const scene = (ctx.cachedGLBs && ctx.cachedGLBs[file]) || getCachedFurnitureGLB(file);
    if (!scene) { _parkedBakeCache.set(key, null); return null; }
    const baked = bakeGLBVehicle(THREE, scene.clone(), { wheelNames: PARKED_WHEELS, tintHex: tint });
    if (!baked) { _parkedBakeCache.set(key, null); return null; }
    const mesh = buildParkedBakedMesh(THREE, baked, _parkedBakedMat);
    if (!mesh) { _parkedBakeCache.set(key, null); return null; }
    _parkedBakeCache.set(key, mesh.geometry);
    return mesh;
  }

  /* ROUND 8 tri accounting for the NEW items only (row-3 cars counted
     analytically — see ROW3_CAR_TRIS below; district bikes + the
     rickshaw counted live via pAdd). The harness verifies these
     numbers independently by summing bucketAdd tris by position. */
  let addedTris = 0;
  function triOfG(g) { return (g.index ? g.index.count : g.attributes.position.count) / 3; }
  function pAdd(mat, geo, matrix, opts) { addedTris += triOfG(geo); bucketAdd(mat, geo, matrix, opts); }

  /* ================= Parked cars =================
     Proportions match the drivable cars in modules/vehicles.js:
     body 1.8 x 0.55 x 4.0 (centre y 0.5), sloped hood at the nose,
     dark-glass roof top, 4 wheels r 0.34 at x +/-0.85, z +/-1.4. */

  const parkedTyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const parkedCarBodyGeo = new THREE.BoxGeometry(1.8, 0.55, 4.0);
  // ROUND 12 (W3 — real look, ZERO extra tris): reshape the body box
  // in place — tapered top (tumblehome) + a hood slope at the nose +
  // a slight tail slope. The transform is a pure function of vertex
  // position, so the 24 duplicated box vertices stay watertight, and
  // the tri count (12) is unchanged — check-newdistricts' exact
  // 5 x 296 = 1480 / addedTris 2196 accounting still holds.
  (function reshapeParkedBody() {
    const p = parkedCarBodyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) {
        p.setX(i, x * 0.91); // narrower roof than sills
        if (z > 1.0) p.setY(i, y - 0.08 * ((z - 1.0) / 1.0)); // hood slope
        else if (z < -1.0) p.setY(i, y - 0.04 * ((-z - 1.0) / 1.0)); // tail slope
      }
    }
    parkedCarBodyGeo.computeVertexNormals();
  })();
  // ROUND 10 (W6): the roof glass is shorter now and a body-coloured
  // roof panel sits over it (same fix as the drivable cars) — parked
  // cars read as black glass boxes otherwise. The panel is a second
  // InstancedMesh sharing the body material + per-instance colours.
  const parkedCarTopGeo = new THREE.BoxGeometry(1.4, 0.32, 1.7);
  // ROUND 12 (W3 — real look, ZERO extra tris): slope the glasshouse
  // top (windshield + rear glass) so the cabin reads curved, not a
  // slab. Drops are small (0.05 / 0.02) so the roof panel above it
  // never floats visibly.
  (function reshapeParkedGlass() {
    const p = parkedCarTopGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) {
        p.setX(i, x * 0.93);
        if (z > 0) p.setY(i, y - 0.05 * (z / 0.85));
        else p.setY(i, y - 0.02 * (-z / 0.85));
      }
    }
    parkedCarTopGeo.computeVertexNormals();
  })();
  const parkedRoofGeo = new THREE.BoxGeometry(1.45, 0.08, 1.8);
  const parkedGrilleGeo = new THREE.PlaneGeometry(0.7, 0.12);
  const parkedWheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 12);
  const parkedHoodGeo = new THREE.BoxGeometry(1.6, 0.08, 0.9);
  // ROUND 4 (Worker C): parked-car detail, all cheap planes/boxes in
  // shared buckets — spokes (2 tris/wheel), headlights + plate + door
  // lines (2 tris each), one front bumper box (12 tris). Own plate
  // texts, 3 shared variants; spoke texture painted once here.
  const _parkedPlateCache = new Map();
  function parkedPlateTexture(text) {
    let t = _parkedPlateCache.get(text);
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 128, 32);
    g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 28);
    g.fillStyle = '#111111'; g.font = 'bold 20px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 17);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    _parkedPlateCache.set(text, t);
    return t;
  }
  const PARKED_PLATES = ['GCC 123', 'GCC 247', 'GCC 365'];
  const parkedPlateMats = PARKED_PLATES.map((t) => {
    const m = new THREE.MeshBasicMaterial({ map: parkedPlateTexture(t) });
    m.userData.isPlate = true; // harness: plate material present
    return m;
  });
  const parkedPlateGeo = new THREE.PlaneGeometry(0.55, 0.14);
  const parkedHeadGeo = new THREE.PlaneGeometry(0.42, 0.14);
  // Headlights: unlit warm-white (MeshBasic) so parked cars' lights read
  // at night exactly like the drivable cars' headlight lenses.
  const parkedHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const parkedDoorLineGeo = new THREE.PlaneGeometry(1.7, 0.06);
  const parkedSpokeGeo = new THREE.PlaneGeometry(0.55, 0.55);
  const parkedSpokeMat = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 64);
    // ROUND 12 (W3): a real ALLOY rim, not just spokes — bright outer
    // ring + dark inner barrel + 5 spokes + hub + lug nuts. Same
    // 2-tri plane, same texture slot: 0 tris added.
    g.strokeStyle = '#d8d8de'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.stroke(); // rim ring
    g.fillStyle = '#26262e';
    g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();   // barrel
    g.strokeStyle = '#c8c8d0'; g.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.beginPath(); g.moveTo(32, 32);
      g.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke();
    }
    g.fillStyle = '#9a9aa2';
    g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();    // hub
    g.fillStyle = '#3a3a42';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.63;
      g.beginPath(); g.arc(32 + Math.cos(a) * 5, 32 + Math.sin(a) * 5, 1.6, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide });
  })();

  // { x, z, rotY, color } — rotY 0 = nose (+z, hood) pointing south,
  // rotY ~PI = reversed, nose pointing north. Angles vary a little per
  // car, as in a real lot — never all facing exactly one way.
  const parkedCarSpecs = []; // { x, z, rotY, color, species, baked } — bodies/hoods instanced below (procedural cars only)
  function addParkedCar(x, z, color, rotY = 0) {
    const carIdx = parkedCarSpecs.length;
    const species = PARKED_SPECIES[carIdx % PARKED_SPECIES.length];
    // ROUND 14 (W5, P-PARKED): real GLB car when cached (see header).
    // A baked car gets NO procedural parts at all — no bucketed detail,
    // no instanced body/hood/roof — so there is nothing to hide later.
    const bakedMesh = tryBakeParkedCar(species, color);
    parkedCarSpecs.push({ x, z, rotY, color, species, baked: !!bakedMesh });
    if (bakedMesh) {
      bakedMesh.position.set(x, 0, z);
      bakedMesh.rotation.y = rotY;
      group.add(bakedMesh);
      bakedCount++;
      return;
    }
    // REMOVE-FIRST (R34): no procedural box car when the real GLB bake is unavailable. Mark the bay baked so buildParkedCars() adds no instanced body/hood/roof; the spec stays pushed so the bay keeps its collider.
    parkedCarSpecs[carIdx].baked = true;
    return;
    // Roof top (dark glass, shared material) + 4 wheels merge into buckets.
    // ROUND 10 (W6): glasshouse is shorter (0.32 vs 0.45) — the roof
    // panel (instanced, body colour) goes on in buildParkedCars below.
    bucketAdd(darkWindowMat, parkedCarTopGeo, place(x, z, rotY, 1, 0, 0.93, -0.2),
      { castShadow: true });
    for (const [wx, wz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
      bucketAdd(parkedTyreMat, parkedWheelGeo,
        place(x, z, rotY, 1, wx, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2),
        { castShadow: true });
      // Round-4: spoked-wheel face on the OUTER side of each wheel
      // (plane just proud of the tyre cap, facing sideways).
      bucketAdd(parkedSpokeMat, parkedSpokeGeo,
        place(x, z, rotY, 1, wx + Math.sign(wx) * 0.17, 0.34, wz, Math.PI / 2, 1, 1, 1));
    }
    // Round-2 detail: side mirrors (both sides, at the cabin front) —
    // small dark boxes on the shared tyre-material bucket, 12 tris each.
    // (Hub discs + door lines were left OFF the parked cars to stay
    // inside the +2,000-tri round-2 budget; the drivable cars have them.)
    for (const s of [-1, 1]) {
      bucketAdd(parkedTyreMat, ctx.boxGeo,
        place(x, z, rotY, 1, s * 0.98, 0.98, 0.85, 0, 0.1, 0.14, 0.2),
        { castShadow: true });
      // Round-4: headlight lens (warm, unlit — reads at night) at the
      // nose, door shut-line plane down each side, front bumper box.
      bucketAdd(parkedHeadMat, parkedHeadGeo,
        place(x, z, rotY, 1, s * 0.6, 0.52, 2.02));
      bucketAdd(parkedTyreMat, parkedDoorLineGeo,
        place(x, z, rotY, 1, s * 0.92, 0.55, -0.1, s > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
    bucketAdd(parkedPlateMats[carIdx % parkedPlateMats.length], parkedPlateGeo,
      place(x, z, rotY, 1, 0, 0.45, -2.02, Math.PI));
    bucketAdd(parkedTyreMat, ctx.boxGeo,
      place(x, z, rotY, 1, 0, 0.42, 2.05, 0, 1.75, 0.16, 0.2),
      { castShadow: true });
    // ROUND 10 (W6): dark grille plane between the headlights, as on
    // the drivable cars — the nose was a blank painted slab.
    bucketAdd(parkedTyreMat, parkedGrilleGeo,
      place(x, z, rotY, 1, 0, 0.52, 2.03));
  }

  // --- Mall lot, row 1 (z = 28, nose south) — 5 cars; the 130 bay is
  // the link-road aisle gap (see note below). ---
  addParkedCar(106, 28, 0xc40000, -0.04);
  addParkedCar(114, 28, 0x1a5cff, 0.04);
  addParkedCar(122, 28, 0xffd27a, -0.04);
  // (130, 28) REMOVED by coordinator: that bay is the mall link road's
  // entrance aisle (link road x 125..135, z -30..30) — a parked car
  // there would block the driving lane. The gap reads as the aisle.
  addParkedCar(138, 28, 0x21e04c, -0.04);
  addParkedCar(146, 28, 0xff2d95, 0.04);
  // --- Mall lot, row 2 (z = 38, REVERSED, nose north). ---
  // Staggered +4 m against row 1, so the lot reads full, not gridded.
  addParkedCar(110, 38, 0x2f6fd0, Math.PI + 0.10);
  addParkedCar(118, 38, 0xff7a00, Math.PI - 0.12);
  addParkedCar(126, 38, 0x8a5a44, Math.PI + 0.06);
  addParkedCar(134, 38, 0x7a1fa2, Math.PI - 0.08);
  addParkedCar(142, 38, 0xffc400, Math.PI + 0.12);
  addParkedCar(150, 38, 0x00e5ff, Math.PI - 0.05);
  // --- ROUND 8: mall lot, row 3 (z = 48, nose south) — the lot now
  // reads FULL at a glance (row 1 z 28 + row 2 z 38 already existed;
  // this is the extra row the Round-8 mall upgrade asked for).
  // z 48 + car half-length 2.0 = 46..50, inside the lot pad (z 5..51);
  // the 130 bay stays the link-road aisle gap, as in row 1.
  // Per car: roof 12 + 4 wheels x48 + 4 spokes x2 + 2 mirrors x12 +
  // 2 headlights x2 + 2 door lines x2 + plate 2 + bumper 12 + grille 2
  // = 260 bucketed + 36 instanced (body 12 + hood 12 + roof panel 12)
  // = 296 tris. (ROUND 10 (W6): grille + roof panel added 14/car.)
  addParkedCar(106, 48, 0xff2d95, 0.05);
  addParkedCar(114, 48, 0x21e04c, -0.06);
  addParkedCar(122, 48, 0x1a5cff, 0.04);
  addParkedCar(138, 48, 0xffd27a, -0.05);
  addParkedCar(146, 48, 0x8a5a44, 0.06);
  addedTris += 5 * 296; // 5 row-3 cars (see arithmetic above)
  // --- Mall link road shoulders (x = 130 road, cars just off it). ---
  addParkedCar(124, -10, 0x8a5a44, 0);
  // ROUND 14 (W26): moved z 10 -> 14 — the old spot put the car's
  // AABB (135.40-137.80, 7.51-12.49) over the pedestrian signal pole
  // at (137.6, 7.6) (W20-3). New AABB z 11.51-16.49 clears the pole's
  // 0.5x0.5 collider (137.35-137.85, 7.35-7.85) by 3.66 m. x unchanged
  // (still clear of the mall link road edge); W5's PARKED_POS mirror
  // updated to [136.6, 14] in the same round.
  addParkedCar(136.6, 14, 0x2f6fd0, 0.1); // ROUND 13 (W22 F19): was 0.1 m into the mall link east edge

  // --- Downtown, NS avenue shoulders (x = +/-10) — §9 DENSITY. ---
  // Parallel-parked between the sidewalk edge (x = +/-8) and the tower
  // faces (x = +/-9, car inner edge 9.1). Clear of the junctions (z = 0,
  // +/-100), the garage spots (x 3..12, z 28..34), the street-shop
  // kiosks (BAKERY z 73..77, MOBILE SHOP z -82..-78, PHARMACY z -77..-73,
  // JUICE BAR z 78..82, all at x = +/-9.5), the benches at (+/-9, -/+30)
  // and the safehouse house (-12, 72). Spawn sightline (x = 0) stays open.
  addParkedCar(10, -88, 0xff7a00, 0.06);   // east, clear of MOBILE SHOP
  addParkedCar(10, -56, 0x3a3a44, -0.08);
  addParkedCar(10, -24, 0x00e5ff, 0.05);   // east, clear of bench (9, -30)
  addParkedCar(10, 48, 0xff2d95, -0.06);
  addParkedCar(10, 68, 0x7a1fa2, 0.10);    // east, clear of BAKERY (z 73+)
  addParkedCar(-10, -70, 0x21e04c, -0.05); // west, clear of PHARMACY
  addParkedCar(-10, -42, 0xdddddd, 0.08);
  addParkedCar(-10, -14, 0xc40000, -0.10);
  addParkedCar(-10, 62, 0x1a5cff, 0.06);   // west, clear of safehouse (z 68+)
  addParkedCar(-10, 88, 0xffc400, -0.07);  // west, clear of JUICE BAR (z 82-)

  // --- Downtown, EW avenue shoulders (z = +/-10) — §9 DENSITY. ---
  // Nose east on the north side (rotY ~ +PI/2), nose west on the south
  // side (rotY ~ -PI/2). Clear of the junctions (x = 0, +/-100), the bus
  // stop shelter (x 18..22, z -10..-9) and the tower faces (z = +/-6).
  addParkedCar(-84, -10, 0x8a5a44, Math.PI / 2 + 0.05);
  addParkedCar(-56, -10, 0x00e5ff, Math.PI / 2 - 0.06);
  addParkedCar(-28, -10, 0xffd27a, Math.PI / 2 + 0.04);
  addParkedCar(28, -10, 0x21e04c, Math.PI / 2 - 0.05); // clear of bus stop
  addParkedCar(56, -10, 0xc40000, Math.PI / 2 + 0.07);
  addParkedCar(84, -10, 0x7a1fa2, Math.PI / 2 - 0.04);
  addParkedCar(-70, 10, 0x2f6fd0, -Math.PI / 2 + 0.06);
  addParkedCar(-42, 10, 0xff7a00, -Math.PI / 2 - 0.05);
  addParkedCar(42, 10, 0xdddddd, -Math.PI / 2 + 0.04);
  addParkedCar(70, 10, 0xff2d95, -Math.PI / 2 - 0.07);

  // --- Bazaar edge (EW avenue, far west end of the bazaar) — §9 DENSITY. ---
  // Past the last bazaar building column (x = -155, faces to -161), on
  // the avenue shoulders at the district's western edge.
  addParkedCar(-168, -10, 0xffc400, Math.PI / 2 + 0.08);
  addParkedCar(-168, 10, 0x1a5cff, -Math.PI / 2 - 0.06);

  // --- Beach road (NS avenue shoulders + sand) — §9 DENSITY. ---
  // Approach cars north of the beach buildings (z = 92, clear of the
  // buildings at z 95..105); sand cars south of the boardwalk (z 109..115),
  // clear of the fixed palms at (+/-12, 118) and of the beach spawn
  // sightline down the middle of the avenue (x = 0).
  addParkedCar(-10, 92, 0x00e5ff, 0.08);
  addParkedCar(10, 92, 0xff7a00, -0.06);
  addParkedCar(-18, 124, 0xc40000, 0.12);
  addParkedCar(18, 124, 0x1a5cff, -0.10);
  addParkedCar(-18, 132, 0x21e04c, -0.08);
  addParkedCar(18, 132, 0xffd27a, 0.10);

  // --- Village approach (NS avenue shoulders, village entrance). ---
  // z = -112, NOT -100: -100 is the northern ring road (z -105..-95) —
  // a car there would sit ON the ring road. -112 is clear of the road,
  // the houses (nearest x 12) and the NS dirt path (|x| < 4).
  addParkedCar(-10, -112, 0xffc400, 0.2);
  addParkedCar(10, -112, 0x21e04c, -0.15);
  // --- Village lanes (dirt-path edges) — §9 DENSITY. ---
  // (6/-6, -160): just off the NS dirt path (x -4..4), clear of the
  // house columns at x = +/-16. (+/-30, -136): just north of the EW dirt
  // path (z -148..-142), clear of the houses at gz = -146 and of the
  // village bench at (-26, -140).
  addParkedCar(6.6, -160, 0x8a5a44, 0.10); // ROUND 13 (W22 F19): was 0.1 m into the NS avenue edge
  addParkedCar(-6.6, -160, 0x7a1fa2, -0.08); // ROUND 13 (W22 F19): was 0.1 m into the NS avenue edge
  addParkedCar(30, -136, 0x2f6fd0, Math.PI / 2 + 0.06);
  addParkedCar(-30, -136, 0xff2d95, Math.PI / 2 - 0.10);

  // Bodies + hoods + roof panels: ONE body geometry + ONE hood geometry
  // + ONE roof-panel geometry, per-instance paint colour — 3 draw calls
  // for all 52 cars (was 2 for 10 in world.js).
  (function buildParkedCars() {
    // ROUND 14 (W5, P-PARKED): only the cars that did NOT bake get
    // instanced bodies/hoods/roofs. When every car baked (the normal
    // browser path — the 6 species are preloaded), there are no
    // InstancedMeshes at all.
    const procSpecs = parkedCarSpecs.filter((s) => !s.baked);
    const n = procSpecs.length;
    if (!n) return;
    const instBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.28, metalness: 0.85,
      clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
    });
    const bodies = new THREE.InstancedMesh(parkedCarBodyGeo, instBodyMat, n);
    const hoods = new THREE.InstancedMesh(parkedHoodGeo, instBodyMat, n);
    // ROUND 10 (W6): body-coloured roof panels over the shorter
    // glasshouse — one more InstancedMesh, same colours as the bodies.
    const roofs = new THREE.InstancedMesh(parkedRoofGeo, instBodyMat, n);
    const col = new THREE.Color();
    procSpecs.forEach((spec, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spec.rotY, 0));
      bodies.setMatrixAt(i, new THREE.Matrix4().compose(
        new THREE.Vector3(spec.x, 0.5, spec.z), q, new THREE.Vector3(1, 1, 1)));
      // Sloped hood at the nose: local (0, 0.72, 1.6), tilted down -0.21 —
      // the compose-then-multiply keeps it at the nose even for reversed
      // cars (rotY ~ PI flips the local +z to world -z).
      const hoodLocal = new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.72, 1.6),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.21, 0, 0)),
        new THREE.Vector3(1, 1, 1));
      hoods.setMatrixAt(i, new THREE.Matrix4().compose(
        new THREE.Vector3(spec.x, 0, spec.z), q, new THREE.Vector3(1, 1, 1)).multiply(hoodLocal));
      // Roof panel over the glasshouse (local (0, 1.13, -0.2) — the
      // glass top is 1.09, the panel spans 1.09..1.17). No local
      // rotation on the panel itself, so the plain compose is enough.
      roofs.setMatrixAt(i, new THREE.Matrix4().compose(
        new THREE.Vector3(spec.x, 1.13, spec.z), q, new THREE.Vector3(1, 1, 1))
        .multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.2)));
      col.set(spec.color);
      bodies.setColorAt(i, col);
      hoods.setColorAt(i, col);
      roofs.setColorAt(i, col);
    });
    bodies.castShadow = true; hoods.castShadow = true; roofs.castShadow = true;
    bodies.instanceMatrix.needsUpdate = true;
    hoods.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    if (hoods.instanceColor) hoods.instanceColor.needsUpdate = true;
    if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    group.add(bodies);
    group.add(hoods);
    group.add(roofs);
  })();

  /* ================= Parked bikes =================
     Decorative, matching the rebuilt City Bike in modules/vehicles.js:
     round torus wheels with rim discs, frame + tank, handlebar, round
     headlight. Merged into buckets (static). */

  const parkedBikeSpecs = []; // { x, z, rotY } — colliders built below
  const parkedBikeTyreMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const parkedBikeBodyMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.35, metalness: 0.5 });
  const parkedBikeRimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  const parkedBikeWheelGeo = new THREE.TorusGeometry(0.34, 0.09, 8, 14);
  const parkedBikeRimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10);
  const parkedBikeBarGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6);
  const parkedBikeLightGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const parkedBikeLightMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });

  // R31 (P-PARKED): optional body colour — one cached material per hex.
  const parkedBikeBodyMats = new Map();
  function parkedBikeBodyMatFor(hex) {
    if (!hex) return parkedBikeBodyMat;
    let m = parkedBikeBodyMats.get(hex);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.35, metalness: 0.5 });
      parkedBikeBodyMats.set(hex, m);
    }
    return m;
  }
  function addParkedBike(x, z, rotY, bodyHex) {
    // REMOVE-FIRST (R34): purely procedural bike — removed until a real bike GLB is wired for parking.
    return;
    const bodyMat = parkedBikeBodyMatFor(bodyHex);
    parkedBikeSpecs.push({ x, z, rotY });
    for (const wz of [-0.85, 0.85]) {
      bucketAdd(parkedBikeTyreMat, parkedBikeWheelGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, Math.PI / 2), { castShadow: true });
      bucketAdd(parkedBikeRimMat, parkedBikeRimGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    bucketAdd(bodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.62, 0, 0, 0.12, 0.12, 1.5),
      { castShadow: true });
    bucketAdd(parkedBikeTyreMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, -0.45, 0, 0.3, 0.08, 0.55));
    bucketAdd(bodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, 0.15, 0, 0.34, 0.22, 0.5));
    bucketAdd(parkedBikeTyreMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 0.95, 0.8, 0, 1, 1, 1, 0, Math.PI / 2));
    bucketAdd(parkedBikeLightMat, parkedBikeLightGeo, place(x, z, rotY, 1, 0, 0.78, 1.0));
  }
  // R31 (W10, owner 6 Dec 01:09): parked SCOOTER — step-through
  // silhouette (floorboard + legshield + low seat) in the approved blue,
  // not a motorcycle shape. Same footprint/collider as a parked bike.
  const parkedScooterWheelGeo = new THREE.TorusGeometry(0.3, 0.08, 8, 14);
  function addParkedScooter(x, z, rotY, bodyHex) {
    // REMOVE-FIRST (R34): purely procedural scooter — removed until a real scooter GLB is wired for parking.
    return;
    const bodyMat = parkedBikeBodyMatFor(bodyHex || 0x2563eb);
    parkedBikeSpecs.push({ x, z, rotY });
    for (const wz of [-0.75, 0.75]) {
      bucketAdd(parkedBikeTyreMat, parkedScooterWheelGeo,
        place(x, z, rotY, 1, 0, 0.3, wz, Math.PI / 2), { castShadow: true });
      bucketAdd(parkedBikeRimMat, parkedBikeRimGeo,
        place(x, z, rotY, 1, 0, 0.3, wz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    bucketAdd(parkedBikeTyreMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.18, -0.05, 0, 0.34, 0.05, 0.7)); // floorboard
    bucketAdd(bodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.45, 0.55, 0, 0.34, 0.5, 0.08)); // legshield
    bucketAdd(bodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.55, 0.78, 0, 0.3, 0.28, 0.3)); // front cowl
    bucketAdd(bodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.55, -0.45, 0, 0.3, 0.22, 0.5)); // rear body
    bucketAdd(parkedBikeTyreMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.7, -0.35, 0, 0.3, 0.08, 0.55)); // seat
    bucketAdd(parkedBikeTyreMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 0.95, 0.72, 0, 1, 1, 1, 0, Math.PI / 2)); // handlebar
    bucketAdd(parkedBikeLightMat, parkedBikeLightGeo, place(x, z, rotY, 1, 0, 0.62, 0.95)); // headlight
  }

  addParkedBike(-20, 110, 0.4);   // beach boardwalk (as in world.js)
  addParkedBike(112, 34, -0.3);   // mall parking lot aisle, between the rows
  // NEW: village dirt-path edge — east of the NS path (x -4..4), clear of
  // it, in the gap before the house column at x = 16.
  addParkedBike(6, -132, 0.5);
  // NEW: bazaar edge — between the bazaar side street (road edge x = -121)
  // and the shop-building column at x = -110, clear of the stalls (z = 13).
  addParkedBike(-118, 20, 0.5);
  // R31 (P-PARKED): red e-bike on the boardwalk + blue scooters of the
  // approved design in the mall lot and on the village path. All spots
  // collider-checked headless (probe-r31-semi-spots.mjs): (124,30) was
  // BLOCKED, so the second mall scooter sits at (128,30) instead.
  addParkedBike(-24, 106, 0.4, 0xc40000); // red e-bike, boardwalk
  addParkedScooter(118, 30, -0.3); // blue scooter, mall lot aisle
  addParkedScooter(128, 30, -0.3); // blue scooter, mall lot aisle
  addParkedScooter(-30, 106, 0.4); // blue scooter, boardwalk
  addParkedScooter(12, -132, 0.5); // blue scooter, village dirt path
  // R31 APPROVED bikes (owner 6 Dec 01:14, P-PARKED per
  // r31-approved-bikes-notes.md): the notes' red-125 spot (118,30) is
  // already the blue scooter above — one bike per rect — so the red 125
  // sits at (133,30), the next free aisle gap; (108,30), (112,30) and
  // (138,30) were all BLOCKED by parked-car colliders (probe
  // probe-r31-approved-parked.mjs / probe-r31-red125-parked.mjs).
  addParkedBike(133, 30, -0.3, 0xc40000); // red 125, mall lot aisle
  addParkedBike(-34, 106, -0.4, 0x2563eb); // blue e-enduro, boardwalk (CLEAR)

  /* ================= ROUND 8 — district motorcycles + rickshaw ================
     LIVING WORLD (expansion 4): 2–3 parked MOTORCYCLES in the new
     districts + 1 static parked RICKSHAW prop near the Bazaar.
     The bikes are a CHEAPER build than addParkedBike above (cylinder
     wheels, 32 tris each, instead of torus wheels, 224 each — ~136
     tris per bike instead of ~590), because 3 of them are pure street
     props. The rickshaw is a STATIC prop only — another worker builds
     the DRIVABLE rickshaw; this one never moves and has no logic. */
  const distBikeWheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 8);
  const districtBikeSpecs = []; // { x, z, rotY } — colliders added below
  let rickshawSpec = null; // { x, z, rotY } — collider added below
  function addDistrictBike(x, z, rotY) {
    districtBikeSpecs.push({ x, z, rotY });
    for (const wz of [-0.85, 0.85]) {
      pAdd(parkedBikeTyreMat, distBikeWheelGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    pAdd(parkedBikeBodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.62, 0, 0, 0.12, 0.12, 1.5),
      { castShadow: true });
    pAdd(parkedBikeTyreMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, -0.45, 0, 0.3, 0.08, 0.55));
    pAdd(parkedBikeBodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, 0.15, 0, 0.34, 0.22, 0.5));
    pAdd(parkedBikeTyreMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 0.95, 0.8, 0, 1, 1, 1, 0, Math.PI / 2));
    pAdd(parkedBikeBodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, 1.0, 0, 0.16, 0.16, 0.16));
  }
  addDistrictBike(118, -180, 0.4);   // airport, west of the terminal
  addDistrictBike(268, 318, -0.3);   // stadium parking lot
  addDistrictBike(-272, -262, 0.5);  // university, by the walk's north end
  // Static RICKSHAW prop (yellow/black auto-rickshaw): body + canopy
  // roof on 4 posts + front cowl + windshield + seat + 3 wheels.
  // Parked on the EW avenue south shoulder at (-100,-10), nose east,
  // like the parked cars there — clear of the road (z -5..5), the bus
  // stop (x 18..22), the bazaar building at (-110,-16) and every tree.
  // R26: when the Mint rickshaw GLB (the drivable one's model,
  // assets/vehicles/mint-rickshaw.glb, CC0) is already cached at build
  // time — same sync-cache rule as the baked parked cars above — the
  // static prop is a clone of that real model (1 draw call, 10,101
  // tris, shared geometry/material with the drivable rickshaw; a
  // parked rickshaw never spins its wheels, so the baked wheels are
  // correct here). Textured models cannot vertex-colour bake
  // (city-glb-bake.js returns null for them), hence the direct clone.
  // Not cached (slow network / offline / harness) -> the procedural
  // prop below, unchanged; never a missing rickshaw. Collider is the
  // same either way (hw 0.75 / hl 1.3 covers the GLB's 1.214 x 2.474 m).
  const rickYellowMat = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.6 });
  const rickBlackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.7 });
  const rickWheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 8);
  (function addRickshaw(x, z, rotY) {
    const glbFile = 'assets/vehicles/mint-rickshaw.glb';
    const glbScene = (ctx.cachedGLBs && ctx.cachedGLBs[glbFile]) || getCachedFurnitureGLB(glbFile);
    if (glbScene) {
      const mesh = glbScene.clone(true);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = rotY;
      mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      group.add(mesh);
      rickshawSpec = { x, z, rotY };
      return;
    }
    pAdd(rickYellowMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.75, 0, 0, 1.4, 0.9, 2.2),
      { castShadow: true });
    pAdd(rickBlackMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 1.7, 0, 0, 1.5, 0.1, 2.0),
      { castShadow: true });
    for (const [px, pz] of [[-0.65, 0.9], [0.65, 0.9], [-0.65, -0.9], [0.65, -0.9]]) {
      pAdd(rickBlackMat, ctx.boxGeo, place(x, z, rotY, 1, px, 1.3, pz, 0, 0.08, 0.8, 0.08));
    }
    pAdd(rickYellowMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.65, 1.25, 0, 0.9, 0.7, 0.8),
      { castShadow: true });
    pAdd(darkWindowMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 1.25, 0.95, 0, 1.1, 0.6, 0.08));
    pAdd(rickBlackMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.95, -0.4, 0, 1.2, 0.25, 0.9));
    pAdd(rickBlackMat, rickWheelGeo,
      place(x, z, rotY, 1, 0, 0.3, 1.0, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    for (const s of [-1, 1]) {
      pAdd(rickBlackMat, rickWheelGeo,
        place(x, z, rotY, 1, s * 0.65, 0.3, -0.8, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    pAdd(rickBlackMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 1.15, 0.6, 0, 1, 1, 1, 0, Math.PI / 2));
    pAdd(parkedBikeLightMat, parkedBikeLightGeo, place(x, z, rotY, 1, 0, 0.85, 1.68));
    rickshawSpec = { x, z, rotY };
  })(-100, -10, Math.PI / 2);

  /* ================= Colliders (D2, CITY-PLAN §10.1) =================
     One AABB { minX, maxX, minZ, maxZ } per parked vehicle, for the
     coordinator's world.colliders + resolveCollision() (circle-vs-AABB
     push-out in world.js/index.html). Footprint of the ROTATED vehicle:
     local half-width hw (across) and half-length hl (along the nose)
     rotated by rotY — halfX = |cos|*hw + |sin|*hl,
     halfZ = |sin|*hw + |cos|*hl (conservative AABB of the rotated
     footprint, exact for axis-aligned cars, slightly padded on the
     diagonal). ROUND 14 (W5, P-PARKED): cars use the BAKED footprint
     (1.92 x 4.812 m — the longest/widest Vinish car) instead of the old
     1.8 x 4.0 m procedural box, so the player can never clip a baked
     car's nose; a procedural car (bake failed) just gets a slightly
     padded collider. Bikes: narrow,
     ~0.5 wide x 2.1 long → hw 0.25, hl 1.05. */
  function aabbFor(x, z, rotY, hw, hl) {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const halfX = c * hw + s * hl;
    const halfZ = s * hw + c * hl;
    return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
  }
  const colliders = [];
  for (const spec of parkedCarSpecs) colliders.push(aabbFor(spec.x, spec.z, spec.rotY, 0.96, 2.41));
  for (const spec of parkedBikeSpecs) colliders.push(aabbFor(spec.x, spec.z, spec.rotY, 0.25, 1.05));
  // ROUND 8: district motorcycles + static rickshaw colliders.
  for (const spec of districtBikeSpecs) colliders.push(aabbFor(spec.x, spec.z, spec.rotY, 0.25, 1.05));
  if (rickshawSpec) colliders.push(aabbFor(rickshawSpec.x, rickshawSpec.z, rickshawSpec.rotY, 0.75, 1.3));
  return {
    colliders,
    addedTris: Math.round(addedTris),
    // ROUND 14 (W5, P-PARKED): harness/debug — how many of the 52 cars
    // baked to real GLB cars vs stayed procedural (see header).
    counts: { cars: parkedCarSpecs.length, baked: bakedCount, procedural: parkedCarSpecs.filter((s) => !s.baked).length }, // REMOVE-FIRST (R34): hidden bays are marked baked, so they no longer count as procedural
  };
}
