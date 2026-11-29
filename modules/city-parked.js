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
//     + village lanes (4) — 47 parked cars total, so driving forward
//     there are always cars ahead;
//   - 2 more parked bikes (village path edge, bazaar edge) — 4 total.
// The glossy clearcoat PBR paint is kept on the InstancedMesh bodies/
// hoods so the paint reads crisp at Medium/DPR 1.5, not blurry.
//
// STATIC geometry only. Parked-car bodies + sloped hoods share ONE body
// geometry + ONE hood geometry in two InstancedMeshes with per-instance
// paint colour (2 draw calls for 47 cars); roof tops + wheels merge into
// shared buckets. Parked bikes merge into buckets, matching the rebuilt
// City Bike (round torus wheels + rim discs + headlight).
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
// { minX, maxX, minZ, maxZ } per parked car (48) + per parked bike (4),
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

  /* ================= Parked cars =================
     Proportions match the drivable cars in modules/vehicles.js:
     body 1.8 x 0.55 x 4.0 (centre y 0.5), sloped hood at the nose,
     dark-glass roof top, 4 wheels r 0.34 at x +/-0.85, z +/-1.4. */

  const parkedTyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const parkedCarBodyGeo = new THREE.BoxGeometry(1.8, 0.55, 4.0);
  const parkedCarTopGeo = new THREE.BoxGeometry(1.5, 0.45, 1.9);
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
    g.strokeStyle = '#c8c8d0'; g.lineWidth = 5; g.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.beginPath(); g.moveTo(32, 32);
      g.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); g.stroke();
    }
    g.fillStyle = '#9a9aa2';
    g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide });
  })();

  // { x, z, rotY, color } — rotY 0 = nose (+z, hood) pointing south,
  // rotY ~PI = reversed, nose pointing north. Angles vary a little per
  // car, as in a real lot — never all facing exactly one way.
  const parkedCarSpecs = []; // { x, z, rotY, color } — bodies/hoods instanced below
  function addParkedCar(x, z, color, rotY = 0) {
    const carIdx = parkedCarSpecs.length;
    parkedCarSpecs.push({ x, z, rotY, color });
    // Roof top (dark glass, shared material) + 4 wheels merge into buckets.
    bucketAdd(darkWindowMat, parkedCarTopGeo, place(x, z, rotY, 1, 0, 0.95, -0.2),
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
  // --- Mall link road shoulders (x = 130 road, cars just off it). ---
  addParkedCar(124, -10, 0x8a5a44, 0);
  addParkedCar(136, 10, 0x2f6fd0, 0.1);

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
  addParkedCar(6, -160, 0x8a5a44, 0.10);
  addParkedCar(-6, -160, 0x7a1fa2, -0.08);
  addParkedCar(30, -136, 0x2f6fd0, Math.PI / 2 + 0.06);
  addParkedCar(-30, -136, 0xff2d95, Math.PI / 2 - 0.10);

  // Bodies + hoods: ONE body geometry + ONE hood geometry, per-instance
  // paint colour — 2 draw calls for all 48 cars (was 2 for 10 in world.js).
  (function buildParkedCars() {
    const n = parkedCarSpecs.length;
    const instBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.28, metalness: 0.85,
      clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
    });
    const bodies = new THREE.InstancedMesh(parkedCarBodyGeo, instBodyMat, n);
    const hoods = new THREE.InstancedMesh(parkedHoodGeo, instBodyMat, n);
    const col = new THREE.Color();
    parkedCarSpecs.forEach((spec, i) => {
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
      col.set(spec.color);
      bodies.setColorAt(i, col);
      hoods.setColorAt(i, col);
    });
    bodies.castShadow = true; hoods.castShadow = true;
    bodies.instanceMatrix.needsUpdate = true;
    hoods.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    if (hoods.instanceColor) hoods.instanceColor.needsUpdate = true;
    group.add(bodies);
    group.add(hoods);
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

  function addParkedBike(x, z, rotY) {
    parkedBikeSpecs.push({ x, z, rotY });
    for (const wz of [-0.85, 0.85]) {
      bucketAdd(parkedBikeTyreMat, parkedBikeWheelGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, Math.PI / 2), { castShadow: true });
      bucketAdd(parkedBikeRimMat, parkedBikeRimGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    bucketAdd(parkedBikeBodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.62, 0, 0, 0.12, 0.12, 1.5),
      { castShadow: true });
    bucketAdd(parkedBikeTyreMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, -0.45, 0, 0.3, 0.08, 0.55));
    bucketAdd(parkedBikeBodyMat, ctx.boxGeo, place(x, z, rotY, 1, 0, 0.78, 0.15, 0, 0.34, 0.22, 0.5));
    bucketAdd(parkedBikeTyreMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 0.95, 0.8, 0, 1, 1, 1, 0, Math.PI / 2));
    bucketAdd(parkedBikeLightMat, parkedBikeLightGeo, place(x, z, rotY, 1, 0, 0.78, 1.0));
  }

  addParkedBike(-20, 110, 0.4);   // beach boardwalk (as in world.js)
  addParkedBike(112, 34, -0.3);   // mall parking lot aisle, between the rows
  // NEW: village dirt-path edge — east of the NS path (x -4..4), clear of
  // it, in the gap before the house column at x = 16.
  addParkedBike(6, -132, 0.5);
  // NEW: bazaar edge — between the bazaar side street (road edge x = -121)
  // and the shop-building column at x = -110, clear of the stalls (z = 13).
  addParkedBike(-118, 20, 0.5);

  /* ================= Colliders (D2, CITY-PLAN §10.1) =================
     One AABB { minX, maxX, minZ, maxZ } per parked vehicle, for the
     coordinator's world.colliders + resolveCollision() (circle-vs-AABB
     push-out in world.js/index.html). Footprint of the ROTATED vehicle:
     local half-width hw (across) and half-length hl (along the nose)
     rotated by rotY — halfX = |cos|*hw + |sin|*hl,
     halfZ = |sin|*hw + |cos|*hl (conservative AABB of the rotated
     footprint, exact for axis-aligned cars, slightly padded on the
     diagonal). Cars: body 1.8 x 4.0 → hw 0.9, hl 2.0. Bikes: narrow,
     ~0.5 wide x 2.1 long → hw 0.25, hl 1.05. */
  function aabbFor(x, z, rotY, hw, hl) {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const halfX = c * hw + s * hl;
    const halfZ = s * hw + c * hl;
    return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ };
  }
  const colliders = [];
  for (const spec of parkedCarSpecs) colliders.push(aabbFor(spec.x, spec.z, spec.rotY, 0.9, 2.0));
  for (const spec of parkedBikeSpecs) colliders.push(aabbFor(spec.x, spec.z, spec.rotY, 0.25, 1.05));
  return { colliders };
}
