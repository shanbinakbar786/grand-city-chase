import { getLiveNPCs } from './city-people.js';
import { bakeGLBVehicle, buildBakedVehicleGroup, makeBakedMaterial } from './city-glb-bake.js'; // ROUND 14 (W5): GLB bake for P-TRAFFIC
import { loadFurnitureGLB } from './city-furniture.js'; // ROUND 14 (W5): shared GLB loader cache
import { PK_TRAFFIC } from './city-pkvehicles.js'; // ROUND 13 (W16 P6): PK traffic variants
import { attachBusDoors, BUS_DOOR_PRESETS } from './city-npc-props.js';
import { createPedestrianYield } from './city-pedestrian.js'; // ROUND 13 (W33): traffic yields to pedestrians on crossings
import { buildTrafficBikeRider, syncTrafficBikeRider } from './city-glb-fleet.js'; // ROUND 13 (W27 P-RIDER): skinned traffic-bike rider

// ============================================================================
// Grand City Chase — MOVING TRAFFIC (Worker F)
// ----------------------------------------------------------------------------
// createTraffic(ctx) — 8 moving traffic cars + 1 traffic MOTORCYCLE
// (bike + rider) on the two avenues.
//
// v1, deliberately small and self-contained:
//   - 8 cars, each ONE merged mesh (body + hood + roof + 4 wheels merged
//     at build into a single geometry with per-part vertex colours, one
//     shared MeshStandardMaterial) — 1 draw call per car, 8 total.
//   - 1 motorcycle (bike + seated rider, same merged-mesh pattern) —
//     1 draw call. It uses the same lane system, braking and collision
//     as the cars, with a smaller collision radius (1.2 m vs 1.6 m).
//   - Same look/proportions as the parked cars in modules/city-parked.js
//     (body 1.8 x 0.55 x 4.0, sloped hood at the nose, dark-glass roof
//     top, 4 wheels r 0.34) and colours from the same parked palette —
//     no new car style invented.
//   - Right-hand traffic. NS avenue: northbound lane x = +2.5 (drives
//     toward -z, the Village), southbound lane x = -2.5 (toward +z, the
//     Beach). EW avenue: eastbound lane z = +2.5 (toward +x, the Mall),
//     westbound lane z = -2.5 (toward -x, the Bazaar).
//     3 NS northbound + 3 NS southbound + 1 EW eastbound + 1 EW westbound
//     + 1 EW eastbound motorcycle (ROUND 8: 6 cars -> 8 cars + 1 bike).
//   - Speed 30-45 km/h, steady, slight per-car variation.
//   - Loop: EW cars reaching the map edge (+/-425) teleport back to
//     the far start of their lane. NS cars do NOT teleport: a
//     southbound car turns around at the beach (z 158, just before
//     the water at 165) onto the northbound lane, and a northbound
//     car turns at the north end (z -425) onto the southbound lane
//     (ROUND 9 (W) — the old teleport sent a northbound car to
//     z +425, south of the sea, so it drove back north straight
//     through the water and the far-shore buildings). Start
//     positions are staggered so cars in the same lane never overlap;
//     cars do NOT avoid each other (lanes are separate).
//   - Player-aware braking: setPlayerPosition(x, z) tells the cars where
//     the player is. If the player is in the same lane and ahead of a
//     car, the car brakes and stops ~4 m (centre to player) behind them
//     — it never drives through the player — and resumes when the lane
//     clears.
//   - PLAYER COLLISION (round 2, owner problem 3): checkPlayerCollision
//     (px, pz, r) treats each car as a circle (radius 1.6 m) and pushes
//     the player circle out to the edge, returning { hit, car, x, z }.
//     The hit car brakes to a stop for 1 s (stoppedUntil) so it does not
//     keep pushing through the player. The coordinator calls it per frame
//     from index.html next to world.resolveCollision and calls
//     vehicle.stop() on a hit. A player driving INTO a moving car from
//     the side/front no longer passes through it.
//   - Headlight/taillight bars (round 2 detail): one wide pale bar at
//     the nose + one red bar at the tail, merged into each car's mesh.
//   - LOOP TRAM (round 2, research §5.2 #4 — the "city never sleeps"
//     vehicle): one tram shuttling the NS avenue centreline (x=0,
//     z -90..+90), 3 stations (z=-60, 0, +60), 4 s dwell at stations,
//     3 s turnaround at the ends. A true rectangular LOOP is not
//     possible on this map (only two avenues + one ring road exist),
//     so the shuttle runs out-and-back continuously — the same
//     always-moving effect. EW traffic cars brake for the tram at
//     the (0, +/-2.5) crossings; NS cars never meet it (lanes at
//     x=+/-2.5, tram half-width 1.0 m). The tram is solid for the
//     player too (two circles in checkPlayerCollision) and stops
//     1 s when hit. Track rails + 3 station platforms/shelters are
//     one merged mesh (1 draw call); "TRAM STOP" signs via addSign.
//     Tram tri budget ~800 (mesh + infrastructure), inside round 2.
//   - KNOWN LIMITATION (v1, stated plainly): cars IGNORE traffic
//     lights. Worker B's roads module owns the cycling red/amber/green
//     lights; the coordinator wires them in world.js. These cars do not
//     stop at lights and must not be presented as doing so.
//   - ROUND 5 (Worker E) — PEDESTRIAN BRAKING: cars and the tram NEVER
//     drive through people. Before moving, each car / the tram checks
//     for NPCs ahead in its path (live list from city-people.js via
//     getLiveNPCs(), overridable per-instance with setPedestrians());
//     a pedestrian within ~9 m ahead slows it to a stop ~3.5 m short
//     (cars) / ~5 m short (tram, whose nose is 3.5 m ahead of its
//     centre), and it resumes when the path is clear. No world.js or
//     index.html change is needed: world.update() already calls
//     traffic.update() every frame, and the NPC list is registered by
//     buildPeople() before createTraffic() runs.
//   - Parked-car clearance (verified against city-parked.js): parked
//     rows sit on the shoulders at x/z = +/-10 (and the mall lot /
//     village lanes, all off the avenues), while traffic lanes run at
//     x/z = +/-2.5 with a car half-width of 0.9 m — a ~6.6 m gap, so no
//     lane point ever meets a parked car. No lane offset was needed.
//   - All cars stay inside +/-430 (lanes run to +/-425, car half-length
//     2.0 m => +/-427 max). Lanes cross crosswalks along their length —
//     that is correct, as real traffic does.
//
//   - ROUND 12 (W10) — CITY BUSES THAT ACTUALLY RUN: 2 buses on the
//     square RING ROAD loop (±300, right-hand-traffic lanes at ±297.5),
//     rounded corners, 4 stops (North/East/South/West mid-side), 5 s
//     dwell with the doors sliding open, then on. Pure-pursuit waypoint
//     following (dense polyline, ~4 m spacing), cruise ~29 km/h, slow
//     on corners and into stops. Buses brake for the player + NPCs
//     ahead (same lane test as the cars) and are solid for the player
//     (three circles, r 2.0 m at 0 / ±3.3 m along the heading). Wheels spin
//     (separate pivots, not merged) and the door panels slide.
//   - ROUND 13 (W10) — SPINNING WHEELS (P2): the traffic cars, the bike
//     and the tram now have SPLIT wheels too (one merged mesh per wheel
//     on a pivot, spinning at distance/radius — no sliding) on Medium+
//     quality, +38 draw calls; Low keeps the old merged mesh (1 draw
//     call each) via setWheelDetail(false) — quality scaling only, the
//     vehicles are never removed. U-TURNS (P5) are real semicircles
//     now (r 2.5 m) with a target-lane clearance hold + a 5 m queue gap,
//     so U-turning cars no longer overlap each other; same-lane
//     following on the open straight is still out of scope
//     (pre-existing: cars never avoid each other there).
// Exports: createTraffic(ctx) -> { update, setPlayerPosition, setPedestrians,
//   setWheelDetail, getWheelsSplit, checkPlayerCollision, cars, tram, buses,
//   busRoutes, colliders } — `cars` and
//   `tram` are exposed for the harness/coordinator to inspect (each car:
//   { mesh, lane, kind ('car'|'bike'), radius, x, z, speed, cruiseSpeed, stoppedUntil }; tram:
//   { mesh, x, z, dir, speed, target, dwellUntil, stoppedUntil }).
//   `buses`: { mesh, kind 'bus', x, z, rotY, speed, cruiseSpeed, doorOpen,
//   nextStop, dwellUntil, stoppedUntil }; `busRoutes`: [{ name, stops }].
//   `colliders` = 6 shelter-post AABBs for world.js to merge.
//   ctx needs only THREE + group (the frozen
//   interface from CITY-PLAN.md §4); nothing else is touched. This file
//   imports nothing.
// ============================================================================

/**
 * Build the moving-traffic system.
 * @param {Object} ctx — the frozen world-build context (THREE, group)
 * @returns {{ update: function(number): void,
 *             setPlayerPosition: function(number, number): void,
 *             cars: Array, tram: Object, colliders: Array }}
 */
//   ROUND 14 (W5): R13 leftover P-TRAFFIC — the GLB fleet swap, done as a
//   BAKE, not a raw clone (see modules/city-glb-bake.js for why: a Vinish
//   car loads as 18–21 draw calls, a bake is 5). Each car keeps its
//   procedural body as a fallback: the bake lands async after build, and
//   on any load/bake failure the procedural car stays forever — a vehicle
//   is never missing. Box trucks (W44-5) and two GLB ring buses
//   (double-decker 34196, minibus 34198) ride the same bake. ROUND 33
//   (W02): the dumper no longer stays procedural — the Mint dump truck
//   (assets/r33/mint-dump-truck.glb, 1 mesh, 3 textures) cannot bake to
//   vertex colours either, so it rides the RAW-CLONE path below
//   (swapCarToRaw) instead of the bake. The tanker is REMOVED: no tanker
//   model exists, and the NS lane cannot take the baked semiTanker (a
//   14 m rig cannot take the 2.5 m NS U-turn arc). Bikes stay
//   procedural (the Vinish bikes are ~22k tris each).
// ---------------------------------------------------------------------------
const TRAFFIC_GLB_FILES = {
  sedan: 'assets/vehicles/vinish-sedan.glb',
  taxi: 'assets/vehicles/vinish-taxi.glb',
  sports: 'assets/vehicles/vinish-car-gt-red-traffic.glb', // R31: GT red traffic variant (no textures)
  suv: 'assets/vehicles/vinish-car-ev-suv-blue-traffic.glb', // R31: EV SUV blue traffic variant
  coupe: 'assets/vehicles/vinish-car-gt-teal-traffic.glb', // R31: coupe rides the GT red body
  evWhite: 'assets/vehicles/vinish-car-ev-white-traffic.glb', // R31: white futuristic sports
  evBlue: 'assets/vehicles/vinish-car-ev-blue-traffic.glb', // R31: blue futuristic sports
  boxySuv: 'assets/vehicles/vinish-car-boxy-orange-traffic.glb', // R31: orange off-road SUV (owner-approved 6 Dec 01:09)
  semiContainer: 'assets/vehicles/vinish-semi-container-traffic.glb', // R31: container semi traffic
  semiTanker: 'assets/vehicles/vinish-semi-tanker-traffic.glb', // R31: tanker semi traffic
  semiCurtain: 'assets/vehicles/vinish-semi-curtain-traffic.glb', // R31: curtainside semi traffic
  semiDryVan: 'assets/vehicles/vinish-semi-dryvan-traffic.glb', // R31: dry-van semi traffic
  busSchool: 'assets/vehicles/vinish-bus-schoolbus-traffic.glb', // R31: school bus traffic variant
  hiRoof: 'assets/vehicles/vinish-van.glb',
  pickup: 'assets/vehicles/vinish-pickup.glb',
  cargoTruck: 'assets/vehicles/vinish-boxtruck.glb',
  boxtruck3d: 'assets/ets2/3dassets-box-truck.glb',
  busCity: 'assets/vehicles/vinish-bus-city-traffic.glb',
  busElectric: 'assets/vehicles/vinish-bus-electric-traffic.glb',
  busCoach: 'assets/vehicles/vinish-bus-coach-traffic.glb',
  busDD: 'assets/vehicles/vinish-bus-doubledecker-traffic.glb',
  busMini: 'assets/vehicles/vinish-bus-minibus-traffic.glb',
  mintDumper: 'assets/r33/mint-dump-truck.glb', // ROUND 33 (W02): Mint CC0 dump truck — RAW clone, never baked (textured)
};
const TRAFFIC_GLB_WHEELS = {
  sedan: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  taxi: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  sports: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  suv: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  coupe: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], // R31: coupe wheels
  evWhite: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], // R31: EV white wheels
  evBlue: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], // R31: EV blue wheels
  boxySuv: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], // R31: boxy SUV wheels
  semiContainer: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right', 'Trailer_Wheel_1_Left', 'Trailer_Wheel_1_Right', 'Trailer_Wheel_2_Left', 'Trailer_Wheel_2_Right'], // R31: semi 6 tractor + 4 trailer wheels
  semiTanker: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right', 'Trailer_Wheel_1_Left', 'Trailer_Wheel_1_Right', 'Trailer_Wheel_2_Left', 'Trailer_Wheel_2_Right'],
  semiCurtain: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right', 'Trailer_Wheel_1_Left', 'Trailer_Wheel_1_Right', 'Trailer_Wheel_2_Left', 'Trailer_Wheel_2_Right'],
  semiDryVan: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right', 'Trailer_Wheel_1_Left', 'Trailer_Wheel_1_Right', 'Trailer_Wheel_2_Left', 'Trailer_Wheel_2_Right'],
  busSchool: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'], // R31: school bus wheels
  hiRoof: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  pickup: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  cargoTruck: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
  boxtruck3d: ['wheel-left-front', 'wheel-right-front', 'wheel-left-rear', 'wheel-right-rear'],
  busCity: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'],
  busElectric: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'],
  busCoach: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R', 'Wheel_Drive_L', 'Wheel_Drive_R', 'Wheel_Tag_L', 'Wheel_Tag_R'],
  busDD: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'],
  busMini: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'],
};
const TRAFFIC_GLB_SCALE = { boxtruck3d: 1, busCity: 1, busElectric: 1, busCoach: 1, busDD: 1, busMini: 1, busSchool: 0.95, semiContainer: 0.85, semiTanker: 0.80, semiCurtain: 0.80, semiDryVan: 0.70 }; // R31: school bus fleet scale 0.95; semi fleet scales // R31 bus traffic GLBs are pre-scaled in file // Vinish traffic cars bake at scale 1 (their GLB is already car-sized)

export function createTraffic(ctx, opts = {}) {
  const { THREE, group } = ctx;

  // --- R14 W5 bake plumbing -------------------------------------------------
  // opts.loadGLB injects the loader (the Node harness passes a file-based
  // loader; the browser uses the shared furniture cache,
  // loadFurnitureGLB). One shared vertex-colour material for every baked
  // vehicle. Bakes are cached per (species, tint): the same sedan in two
  // paints is two bakes, because the tint is baked into the vertex
  // colours. A species that fails to load or bake resolves null and the
  // procedural vehicle simply stays — never a gap.
  const loadGLB = opts.loadGLB || loadFurnitureGLB;
  const bakedMat = makeBakedMaterial(THREE);
  const bakedCache = new Map(); // key `${species}|${tintHex||''}` -> Promise<baked|null>
  const _bakedJobs = [];
  function getBakedSpecies(species, tintHex, excludeNames) {
    const key = species + '|' + (tintHex === undefined || tintHex === null ? '' : tintHex);
    if (bakedCache.has(key)) return bakedCache.get(key);
    const job = Promise.resolve()
      .then(() => loadGLB(TRAFFIC_GLB_FILES[species]))
      .then((scene) => {
        if (!scene) return null;
        const clone = scene.clone();
        const s = TRAFFIC_GLB_SCALE[species] || 1;
        if (s !== 1) clone.scale.setScalar(s);
        return bakeGLBVehicle(THREE, clone, {
          wheelNames: TRAFFIC_GLB_WHEELS[species] || [],
          excludeNames: excludeNames || [],
          tintHex,
        });
      })
      .catch(() => null);
    bakedCache.set(key, job);
    _bakedJobs.push(job);
    return job;
  }
  // Swap one car from its procedural meshes to the baked GLB group. The
  // procedural meshes stay in the scene, hidden, as the fallback (they
  // are what the player sees until the bake lands, and what stays if it
  // never does — nothing is ever removed).
  function swapCarToBaked(car, species, tintHex) {
    return getBakedSpecies(species, tintHex).then((baked) => {
      if (!baked || !car || !car.mesh) return false;
      const built = buildBakedVehicleGroup(THREE, baked, bakedMat);
      if (!built) return false;
      car.mesh.add(built.group);
      car.bakedGroup = built.group;
      car.bakedPivots = built.wheelPivots;
      car.bakedRadius = built.wheelRadius;
      car.baked = true;
      car.procWheelPivots = car.wheelPivots; // procedural pivots, hidden now
      car.wheelPivots = built.wheelPivots; // the update loop spins these
      car.wheelRadius = built.wheelRadius;
      applyWheelDetail(car);
      car.mesh.visible = true; // REMOVE-FIRST: real baked car now visible
      return true;
    }).catch(() => false);
  }
  // ROUND 33 (W02) — RAW-CLONE swap for textured GLBs that CANNOT bake.
  // bakeGLBVehicle returns null for textured models (it bakes to vertex
  // colours), so the Mint dump truck (1 mesh, 3 textures, 19,692 tris,
  // bbox 0.82 x 0.97 x 1.89 m, minY -0.49) rides this path instead: the
  // GLB scene is cloned as-is (1 draw call) and added to the car mesh;
  // the procedural body is hidden by applyWheelDetail via
  // car.bakedGroup, exactly like the baked path. Wheels do NOT spin (the
  // truck is a single mesh — no wheel pivots exist) and the GLB's forward
  // axis is UNVERIFIED (single node named "Mesh") — flag for visual check.
  const TRAFFIC_GLB_RAW_SCALE = { mintDumper: 3.2 }; // 0.82 x 1.89 m -> 2.6 x 6.0 m truck
  const rawCache = new Map(); // species -> Promise<scene|null>
  function getRawSpecies(species) {
    if (rawCache.has(species)) return rawCache.get(species);
    const job = Promise.resolve()
      .then(() => loadGLB(TRAFFIC_GLB_FILES[species]))
      .then((scene) => scene || null)
      .catch(() => null);
    rawCache.set(species, job);
    return job;
  }
  function swapCarToRaw(car, species, scale) {
    // Tracked in _bakedJobs like the bakes, so traffic.bakedPromise only
    // settles once the raw clone has landed too.
    const job = getRawSpecies(species).then((scene) => {
      if (!scene || !car || !car.mesh) return false;
      const clone = scene.clone();
      clone.scale.setScalar(scale);
      clone.position.y = 0.49 * scale; // Mint truck minY -0.49 m — ground the wheels
      clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      car.mesh.add(clone);
      car.bakedGroup = clone; // applyWheelDetail hides the procedural body
      car.rawClone = true;
      car.procWheelPivots = car.wheelPivots;
      car.wheelPivots = []; // single mesh — no pivots to spin
      applyWheelDetail(car);
      car.mesh.visible = true; // REMOVE-FIRST: real raw-clone truck now visible
      return true;
    }).catch(() => false);
    _bakedJobs.push(job);
    return job;
  }
  // Same for a ring bus: only the body + wheel pivots swap; the doors
  // (attached by attachBusDoors at the bus's own doorway centres) stay.
  function swapBusToBaked(bus, species, excludeNames) {
    return getBakedSpecies(species, null, excludeNames).then((baked) => {
      if (!baked || !bus || !bus.group) return false;
      const built = buildBakedVehicleGroup(THREE, baked, bakedMat);
      if (!built) return false;
      bus.group.add(built.group);
      bus.bakedGroup = built.group;
      bus.bakedPivots = built.wheelPivots;
      bus.bakedRadius = built.wheelRadius;
      bus.baked = true;
      if (bus.procBody) bus.procBody.visible = false;
      bus.group.traverse((o) => { if (/^bus-(glass|seats|handrails|ceiling-light|passenger|driver)$/.test(o.name)) o.visible = false; });
      if (bus.wheelPivots) bus.wheelPivots.forEach((p) => { p.visible = false; });
      bus.wheelPivots = built.wheelPivots;
      bus.wheelRadius = built.wheelRadius;
      bus.group.visible = true; // REMOVE-FIRST: real baked bus now visible
      return true;
    }).catch(() => false);
  }

  // --- merge helper -------------------------------------------------------
  // Merge indexed geometries that all carry position/normal/uv (+ the
  // per-part 'color' attribute added below) into one geometry. Box and
  // Cylinder geometries are indexed and share these attributes, so a
  // plain concatenation with an index offset is exact. (BufferGeometryUtils
  // is not part of core THREE, so this is done by hand.)
  function mergeGeometries(geoms) {
    let vertCount = 0;
    let indexCount = 0;
    for (const g of geoms) {
      vertCount += g.attributes.position.count;
      indexCount += g.index.count;
    }
    const position = new Float32Array(vertCount * 3);
    const normal = new Float32Array(vertCount * 3);
    const uv = new Float32Array(vertCount * 2);
    const color = new Float32Array(vertCount * 3);
    const index = new Uint32Array(indexCount);
    let vOff = 0;
    let iOff = 0;
    for (const g of geoms) {
      const n = g.attributes.position.count;
      position.set(g.attributes.position.array, vOff * 3);
      normal.set(g.attributes.normal.array, vOff * 3);
      uv.set(g.attributes.uv.array, vOff * 2);
      color.set(g.attributes.color.array, vOff * 3);
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) index[iOff + i] = src[i] + vOff;
      vOff += n;
      iOff += src.length;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
    merged.setIndex(new THREE.BufferAttribute(index, 1));
    return merged;
  }

  // Paint one part geometry a solid colour (vertex colours) and place it.
  const _col = new THREE.Color();
  function part(geo, hex, matrix) {
    geo.applyMatrix4(matrix);
    _col.set(hex);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r;
      arr[i * 3 + 1] = _col.g;
      arr[i * 3 + 2] = _col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }
  function xlate(x, y, z) {
    return new THREE.Matrix4().makeTranslation(x, y, z);
  }
  function tiltX(angle, x, y, z) {
    return new THREE.Matrix4().makeTranslation(x, y, z)
      .multiply(new THREE.Matrix4().makeRotationX(angle));
  }
  // ROUND 15 (W7): translate + scale (for the bus interior's scaled
  // head/hair spheres — xlate cannot scale).
  function xform(x, y, z, sx, sy, sz) {
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz));
  }

  // --- one shared paint material (vertex colours carry the per-car paint)
  const trafficMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.35, metalness: 0.6,
  });

  // ROUND 15 (W7 — PREMIUM BUS): clear bus glass. The merged body used
  // opaque dark GLASS for the whole window band — a bus with opaque
  // sides can never show its cabin. The band is separate clear meshes
  // now (see buildBusMesh); cars keep their dark GLASS.
  const BUS_GLASS = new THREE.MeshStandardMaterial({
    color: 0xbfd9e8, roughness: 0.06, metalness: 0.1,
    transparent: true, opacity: 0.32, side: THREE.DoubleSide,
  });

  const TYRE = 0x0c0c10;   // parked palette: tyre black
  const GLASS = 0x11151c;  // dark glass

  // ROUND 12 (W3 — real look, ZERO extra tris on the body): reshape a
  // box in place — tapered top + hood slope — a pure function of
  // vertex position, so the merged mesh stays watertight and the tri
  // count is unchanged.
  function reshapeCarBody(geo, hoodDrop = 0.08, tailDrop = 0.04, halfLen = 2.0) {
    const p = geo.attributes.position;
    const mid = halfLen * 0.5;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0) {
        p.setX(i, x * 0.91);
        if (z > mid) p.setY(i, y - hoodDrop * ((z - mid) / mid));
        else if (z < -mid) p.setY(i, y - tailDrop * ((-z - mid) / mid));
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  // ROUND 13 (W10) — SPLIT WHEELS (P2). One wheel = ONE merged mesh
  // (tyre + rim disc + spoke cross, vertex colours on the shared
  // trafficMat) inside a pivot Group whose local X axis is the axle:
  // spinning = pivot.rotation.x += (speed * dt) / radius. The spoke
  // cross is what makes the spin READABLE at street distance — a
  // plain 12-gon tyre barely changes silhouette as it turns. 1 draw
  // call per wheel: 8 cars x 4 + bike x 2 + tram x 4 = 38 extra draw
  // calls on Medium+; Low keeps the old merged mesh (see
  // setWheelDetail). `outerSign` = +1/-1: the visible outer face
  // (+x / -x side); 0 = both faces (bike wheels are thin and seen
  // from both sides).
  function buildWheelPivot(r, w, rimR, outerSign) {
    const parts = [];
    parts.push(part(new THREE.CylinderGeometry(r, r, w, 12), TYRE,
      new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
    const faces = outerSign === 0 ? [-1, 1] : [outerSign];
    for (const s of faces) {
      parts.push(part(new THREE.CircleGeometry(rimR, 10), 0x9a9aa2,
        new THREE.Matrix4().makeTranslation(s * (w / 2 + 0.005), 0, 0)
          .multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2))));
      // Spoke cross on the outer face (dark on silver — reads as it turns).
      parts.push(part(new THREE.BoxGeometry(0.02, rimR * 1.7, 0.08), 0x2a2a30,
        new THREE.Matrix4().makeTranslation(s * (w / 2 + 0.015), 0, 0)));
      parts.push(part(new THREE.BoxGeometry(0.02, 0.08, rimR * 1.7), 0x2a2a30,
        new THREE.Matrix4().makeTranslation(s * (w / 2 + 0.015), 0, 0)));
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    const pivot = new THREE.Group();
    pivot.add(mesh);
    return pivot;
  }

  // Build one car mesh: body + sloped hood + dark-glass roof + 4 wheels,
  // merged into a single geometry. Local forward is +z (nose south),
  // matching the parked cars (rotY 0 = nose +z).
  // ROUND 13 (W10): the body parts alone (no wheels) — shared by the
  // merged Low mesh and the split Medium+ body mesh, so the two can
  // never drift apart visually.
  function carBodyParts(paintHex) {
    const parts = [];
    // Body 1.8 x 0.55 x 4.0, centre y 0.5.
    parts.push(part(reshapeCarBody(new THREE.BoxGeometry(1.8, 0.55, 4.0)), paintHex, xlate(0, 0.5, 0)));
    // Sloped hood at the nose: 1.6 x 0.08 x 0.9 at (0, 0.72, 1.6), tilted -0.21.
    parts.push(part(new THREE.BoxGeometry(1.6, 0.08, 0.9), paintHex, tiltX(-0.21, 0, 0.72, 1.6)));
    // Roof top, dark glass: 1.4 x 0.32 x 1.7 at (0, 0.93, -0.2).
    // ROUND 10 (W6): shorter glasshouse + a body-coloured roof panel
    // over it (same fix as the drivable + parked cars) — the tall
    // black glass box was the "black box cabin" read from the street.
    // ROUND 12 (W3): the glass is sloped too (windshield + rear glass).
    parts.push(part(reshapeCarBody(new THREE.BoxGeometry(1.4, 0.32, 1.7), 0.05, 0.02, 0.85), GLASS, xlate(0, 0.93, -0.2)));
    parts.push(part(new THREE.BoxGeometry(1.45, 0.08, 1.8), paintHex, xlate(0, 1.13, -0.2)));
    // Headlight bar (front, pale) + taillight bar (rear, red) — one wide
    // box each, merged into the car (round-2 detail, 24 tris per car).
    parts.push(part(new THREE.BoxGeometry(1.5, 0.12, 0.06), 0xfff6c8, xlate(0, 0.52, 2.02)));
    parts.push(part(new THREE.BoxGeometry(1.5, 0.12, 0.06), 0xff2020, xlate(0, 0.55, -2.02)));
    return parts;
  }
  function buildCarMesh(paintHex) {
    const parts = carBodyParts(paintHex);
    // 4 wheels r 0.34 at x +/-0.85, z +/-1.4, y 0.34; cylinder axis
    // rotated to X (axle direction).
    // ROUND 12 (W3): silver rim disc on each wheel's OUTER face
    // (CircleGeometry, 10 tris each) — no more black-disc wheels.
    for (const [wx, wz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
      const m = new THREE.Matrix4().makeTranslation(wx, 0.34, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      parts.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 12), TYRE, m));
      const rimM = new THREE.Matrix4().makeTranslation(wx + Math.sign(wx) * 0.16, 0.34, wz)
        .multiply(new THREE.Matrix4().makeRotationY(Math.sign(wx) * Math.PI / 2));
      parts.push(part(new THREE.CircleGeometry(0.21, 10), 0x9a9aa2, rimM));
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }
  // ROUND 13 (W10): the split (Medium+) body — same parts, no wheels.
  function buildCarBodyMesh(paintHex) {
    const parts = carBodyParts(paintHex);
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }
  // ROUND 13 (W10): one car as a Group — merged mesh (Low) + split
  // body + 4 spinning wheel pivots (Medium+). Both meshes are built
  // from the same body parts, so the car looks identical either way;
  // only the wheels differ (frozen merged vs spinning split).
  // Wheel positions match the merged mesh exactly (x +/-0.85, z +/-1.4,
  // y 0.34, r 0.34) so swapping versions never moves a wheel.
  const CAR_WHEELS = [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]];
  function buildCar(paintHex) {
    const group = new THREE.Group();
    const mergedMesh = buildCarMesh(paintHex);
    const bodyMesh = buildCarBodyMesh(paintHex);
    group.add(mergedMesh);
    group.add(bodyMesh);
    const wheelPivots = [];
    for (const [wx, wz] of CAR_WHEELS) {
      const pivot = buildWheelPivot(0.34, 0.3, 0.21, Math.sign(wx));
      pivot.position.set(wx, 0.34, wz);
      group.add(pivot);
      wheelPivots.push(pivot);
    }
    return { group, mergedMesh, bodyMesh, wheelPivots, wheelRadius: 0.34 };
  }

  // --- car specs ----------------------------------------------------------
  // lane: 'NS' | 'EW'. dir: unit driving direction. rotY: nose heading
  // (local +z rotated to the driving direction). cruiseKmh: 30-45.
  // Start positions staggered per lane so same-lane cars never overlap.
  const EDGE = 425; // ROUND 8: traffic lanes run to the new +/-430 edge (was 210);
  const specs = [
    // NS northbound (x = +2.5, toward -z / Village), nose -z => rotY PI.
    { lane: 'NS-north', x: 2.5, z: 120, dx: 0, dz: -1, rotY: Math.PI, paint: 0xc40000, cruiseKmh: 41, glb: 'sedan', tint: true },
    { lane: 'NS-north', x: 2.5, z: -40, dx: 0, dz: -1, rotY: Math.PI, paint: 0x1a5cff, cruiseKmh: 32, glb: 'taxi', tint: true },
    { lane: 'NS-north', x: 2.5, z: -260, dx: 0, dz: -1, rotY: Math.PI, paint: 0xe8e8e8, cruiseKmh: 36, glb: 'sports', tint: true }, // ROUND 8: 7th car
    // NS southbound (x = -2.5, toward +z / Beach), nose +z => rotY 0.
    { lane: 'NS-south', x: -2.5, z: -120, dx: 0, dz: 1, rotY: 0, paint: 0xffc400, cruiseKmh: 43, glb: 'suv', tint: true },
    { lane: 'NS-south', x: -2.5, z: 30, dx: 0, dz: 1, rotY: 0, paint: 0x1a5cff, cruiseKmh: 31, glb: 'evBlue', tint: true }, // R31: blue futuristic sports on NS-south
    { lane: 'NS-south', x: -2.5, z: 260, dx: 0, dz: 1, rotY: 0, paint: 0x7a4a21, cruiseKmh: 39, glb: 'taxi', tint: true }, // ROUND 8: 8th car
    // EW eastbound (z = +2.5, toward +x / Mall), nose +x => rotY PI/2.
    { lane: 'EW-east', x: -80, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0xe86a10, cruiseKmh: 38, glb: 'boxySuv', tint: true }, // R31: orange off-road SUV on EW-east (owner-approved 6 Dec 01:09)
    // EW westbound (z = -2.5, toward -x / Bazaar), nose -x => rotY -PI/2.
    { lane: 'EW-west', x: 60, z: -2.5, dx: -1, dz: 0, rotY: -Math.PI / 2, paint: 0x21e04c, cruiseKmh: 34, glb: 'suv', tint: true },
    // ROUND 13 (W16 P6): Pakistani traffic variants — same merged-mesh
    // pattern as the existing cars (colours + cruiseKmh + radius from PK_TRAFFIC).
    { lane: 'NS-north', x: 2.5, z: 140, dx: 0, dz: -1, rotY: Math.PI, paint: 0xf2f2ee, cruiseKmh: 38, radius: 1.6, glb: 'hiRoof', tint: true }, // wagon (ROUND 13 W13: was z=200 — in the sea, coast at z~164) — ROUND 33 (W02): hi-roof van GLB, was procedural
    { lane: 'NS-south', x: -2.5, z: -200, dx: 0, dz: 1, rotY: 0, paint: 0x2f6fd0, cruiseKmh: 36, radius: 1.6, glb: 'hiRoof', tint: true }, // hi-roof
    { lane: 'EW-east', x: -200, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0x8a5a44, cruiseKmh: 40, radius: 1.6, glb: 'pickup', tint: true }, // pickup
    { lane: 'EW-west', x: 200, z: -2.5, dx: -1, dz: 0, rotY: -Math.PI / 2, paint: 0x2e8b57, cruiseKmh: 32, radius: 2.0, glb: 'cargoTruck', tint: true }, // cargo truck
    { lane: 'NS-north', x: 2.5, z: -160, dx: 0, dz: -1, rotY: Math.PI, paint: 0xff7a00, cruiseKmh: 30, radius: 2.0, glb: 'mintDumper', rawGlb: true }, // dumper — ROUND 33 (W02): Mint dump truck, RAW clone (textured, cannot bake); wheels do not spin; forward axis unverified
    // ROUND 33 (W02): tanker spec REMOVED — no tanker model exists, and the NS lane cannot take the baked semiTanker (14 m rig vs 2.5 m U-turn arc).
    // ROUND 14 (W5, W44-5): 2 box trucks (3DAssets CC0 box truck, baked,
    // no tint — the GLB keeps its own livery). Starts in the mid-gaps so
    // same-lane spacing holds (a pre-existing limitation: cars never
    // avoid each other, lanes are separate).
    { lane: 'NS-north', x: 2.5, z: -100, dx: 0, dz: -1, rotY: Math.PI, paint: 0xf2f2ee, cruiseKmh: 32, radius: 2.0, glb: 'boxtruck3d' },
    { lane: 'EW-east', x: -140, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0xf2f2ee, cruiseKmh: 32, radius: 2.0, glb: 'boxtruck3d' },
    // R31 (W10): 4 semi-trailer trucks on the EW lanes ONLY — they
    // teleport at the map edge like the bikes (never NS U-turns: a
    // 14 m rig cannot take the 2.5 m U-turn arc). circleOffsets /
    // halfLen drive the multi-circle player collision + the nose-aware
    // player brake below (a single small circle would let the 7 m nose
    // reach the player before anything triggers). No tint — the traffic
    // variants keep their own paint. Total cars: 20.
    { lane: 'EW-east', x: -320, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0xf2f2ee, cruiseKmh: 32, radius: 2.5, glb: 'semiContainer', circleOffsets: [-5, 0, 5], halfLen: 6.86 },
    { lane: 'EW-east', x: 100, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0xf2f2ee, cruiseKmh: 32, radius: 2.5, glb: 'semiCurtain', circleOffsets: [-5, 0, 5], halfLen: 7.19 },
    { lane: 'EW-west', x: -160, z: -2.5, dx: -1, dz: 0, rotY: -Math.PI / 2, paint: 0xf2f2ee, cruiseKmh: 30, radius: 2.5, glb: 'semiTanker', circleOffsets: [-5, 0, 5], halfLen: 6.93 },
    { lane: 'EW-west', x: 320, z: -2.5, dx: -1, dz: 0, rotY: -Math.PI / 2, paint: 0xf2f2ee, cruiseKmh: 30, radius: 2.5, glb: 'semiDryVan', circleOffsets: [-5, 0, 5], halfLen: 7.62 },
  ];

  // ROUND 13 (W10) — wheel-detail gate (P2): `wheelsSplit` is the
  // live state (default ON = Medium+); setWheelDetail(false) restores
  // the old merged mesh on Low. Quality scaling only — the vehicles
  // themselves are never removed, and the merged mesh is always
  // built, so toggling costs no rebuild.
  let wheelsSplit = true;
  function applyWheelDetail(car) {
    if (!car.mergedMesh) return; // buses keep their own pivots
    if (car.bakedGroup) {
      // Baked car: the procedural body/wheels are hidden for good, the
      // baked body is always shown, and the baked wheel pivots follow
      // the same Low/Medium+ gate as the procedural ones.
      car.mergedMesh.visible = false;
      car.bodyMesh.visible = false;
      for (const p of (car.procWheelPivots || [])) p.visible = false;
      car.bakedGroup.visible = true;
      for (const p of car.wheelPivots) p.visible = wheelsSplit;
      return;
    }
    car.mergedMesh.visible = !wheelsSplit;
    car.bodyMesh.visible = wheelsSplit;
    for (const p of car.wheelPivots) p.visible = wheelsSplit;
  }
  function setWheelDetail(on) {
    wheelsSplit = !!on;
    for (const car of cars) applyWheelDetail(car);
    applyWheelDetail(tram);
  }

  const cars = specs.map((s) => {
    const { group: mesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius } = buildCar(s.paint);
    mesh.rotation.y = s.rotY;
    mesh.position.set(s.x, 0, s.z);
    group.add(mesh);
    const cruiseSpeed = s.cruiseKmh / 3.6; // km/h -> m/s
    const car = {
      mesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius,
      lane: s.lane, paint: s.paint, kind: 'car', radius: s.radius || 1.6, // ROUND 13 (W16 P6): PK trucks radius 2.0
      circleOffsets: s.circleOffsets || null, halfLen: s.halfLen || 0, // R31: semis — multi-circle collision + nose-aware brake
      x: s.x, z: s.z, dx: s.dx, dz: s.dz, rotY: s.rotY,
      cruiseSpeed, speed: cruiseSpeed,
      stoppedUntil: 0, // sim-seconds; car brakes to a stop while now < this
      turning: null, // ROUND 13 (W10): U-turn arc state, or null
    };
    applyWheelDetail(car);
    // REMOVE-FIRST (R34): hide the procedural body until its real GLB bake/raw clone lands (swapCarToBaked/swapCarToRaw unhide it).
    if (s.glb) car.mesh.visible = false;
    // R14 W5: swap the procedural car for its baked GLB when the bake
    // lands (async, cached per species+tint; failure keeps procedural).
    // ROUND 33 (W02): rawGlb species ride the raw-clone path instead.
    if (s.glb) {
      if (s.rawGlb) swapCarToRaw(car, s.glb, TRAFFIC_GLB_RAW_SCALE[s.glb] || 1);
      else swapCarToBaked(car, s.glb, s.tint ? s.paint : null);
    }
    return car;
  });

  // --- traffic motorcycle (ROUND 8) --------------------------------------
  // One bike + seated rider on the EW eastbound lane, faster than the
  // cars (50 km/h). Same merged-mesh pattern (one material, vertex
  // colours), same lane/braking/collision code path as the cars — it
  // IS an entry in `cars` (kind 'bike', radius 1.2 m). Local forward
  // is +z (nose south), same as the cars.
  // ROUND 13 (W10): body parts alone (no wheels) — same split as the cars.
  function bikeBodyParts(tankHex) { // ROUND 13 (W16 P6): tank colour param for PK bikes
    const parts = [];
    const FRAME = 0x22242c, TANK = tankHex || 0xc40000; // ROUND 13 (W27 P-RIDER): rider colours removed with the box rider
    // Frame spine + tank + seat + handlebar + headlight.
    parts.push(part(new THREE.BoxGeometry(0.1, 0.1, 1.7), FRAME, xlate(0, 0.72, 0)));
    parts.push(part(new THREE.BoxGeometry(0.34, 0.22, 0.5), TANK, xlate(0, 0.86, 0.25)));
    parts.push(part(new THREE.BoxGeometry(0.3, 0.09, 0.5), 0x111111, xlate(0, 0.82, -0.45)));
    parts.push(part(new THREE.BoxGeometry(0.62, 0.06, 0.06), FRAME, xlate(0, 1.02, 0.78)));
    parts.push(part(new THREE.BoxGeometry(0.2, 0.12, 0.06), 0xfff6c8, xlate(0, 0.78, 0.92)));
    parts.push(part(new THREE.BoxGeometry(0.2, 0.1, 0.06), 0xff2020, xlate(0, 0.72, -0.92)));
    // ROUND 13 (W27 P-RIDER): no box rider — the rider is a real skinned
    // human (buildTrafficBikeRider), added to the world group below. If
    // ctx.characters is null, the rider stays missing — never a box rider.
    return parts;
  }
  function buildBikeMesh(tankHex) {
    const parts = bikeBodyParts(tankHex);
    // Two wheels r 0.34 at z +/-0.85, y 0.34; cylinder axis to X.
    // ROUND 12 (W3): silver hub discs on both outer faces.
    for (const wz of [0.85, -0.85]) {
      const m = new THREE.Matrix4().makeTranslation(0, 0.34, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      parts.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12), TYRE, m));
      for (const s of [-1, 1]) {
        const rm = new THREE.Matrix4().makeTranslation(s * 0.07, 0.34, wz)
          .multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2));
        parts.push(part(new THREE.CircleGeometry(0.14, 8), 0x9a9aa2, rm));
      }
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }
  // ROUND 13 (W10): split bike — merged mesh (Low) + body + 2 spinning
  // wheel pivots (Medium+). Wheels at (0, 0.34, +/-0.85), r 0.34.
  function buildBike(tankHex) {
    const group = new THREE.Group();
    const mergedMesh = buildBikeMesh(tankHex);
    const bodyParts = bikeBodyParts(tankHex);
    const bodyGeo = mergeGeometries(bodyParts);
    for (const g of bodyParts) g.dispose();
    const bodyMesh = new THREE.Mesh(bodyGeo, trafficMat);
    bodyMesh.castShadow = true;
    group.add(mergedMesh);
    group.add(bodyMesh);
    const wheelPivots = [];
    for (const wz of [0.85, -0.85]) {
      const pivot = buildWheelPivot(0.34, 0.12, 0.14, 0);
      pivot.position.set(0, 0.34, wz);
      group.add(pivot);
      wheelPivots.push(pivot);
    }
    return { group, mergedMesh, bodyMesh, wheelPivots, wheelRadius: 0.34 };
  }
  // ROUND 13 (W16 P6): traffic motorcycles — the existing red bike plus
  // bike70 / bike125 / superbike (cruise 40/50/65 km/h from PK_TRAFFIC).
  // R30: EVERY traffic bike gets a real rider. The old code gave only
  // the first bike one, built once at world-build time — when the
  // character GLB had usually not landed yet on slow net, so even that
  // bike rode riderless all session and the other three always did.
  // Riders now lazy-build in update() the moment a human GLB exists
  // (ctx.characters is the live characterGLBs object from index.html).
  const _riderBikes = [];
  let _riderRetryT = 0;
  function tryBuildTrafficRiders() {
    for (const b of _riderBikes) {
      if (b.rider) continue;
      const r = ctx.characters ? buildTrafficBikeRider(ctx.characters, b.riderRig) : null;
      if (r) { group.add(r.group); b.rider = r; }
    }
  }
  // R31 (W10): traffic SCOOTER — step-through silhouette (legshield +
  // floorboard + low seat) matching the approved blue scooter design.
  // Same merged-mesh / split-wheel pattern as buildBike, same lane and
  // rider plumbing (the skinned rider sits upright on the low seat).
  function scooterBodyParts(bodyHex) {
    const parts = [];
    const FRAME = 0x22242c, BODY = bodyHex || 0x2563eb;
    // Floorboard (low, flat) + legshield (vertical, front) + front cowl.
    parts.push(part(new THREE.BoxGeometry(0.34, 0.05, 0.7), FRAME, xlate(0, 0.18, -0.05)));
    parts.push(part(new THREE.BoxGeometry(0.34, 0.5, 0.08), BODY, xlate(0, 0.45, 0.55)));
    parts.push(part(new THREE.BoxGeometry(0.3, 0.28, 0.3), BODY, xlate(0, 0.55, 0.78)));
    // Rear body + long seat + handlebar + lights.
    parts.push(part(new THREE.BoxGeometry(0.3, 0.22, 0.5), BODY, xlate(0, 0.55, -0.45)));
    parts.push(part(new THREE.BoxGeometry(0.3, 0.08, 0.55), 0x111111, xlate(0, 0.7, -0.35)));
    parts.push(part(new THREE.BoxGeometry(0.56, 0.05, 0.05), FRAME, xlate(0, 0.95, 0.72)));
    parts.push(part(new THREE.BoxGeometry(0.16, 0.12, 0.06), 0xfff6c8, xlate(0, 0.62, 0.95)));
    parts.push(part(new THREE.BoxGeometry(0.2, 0.1, 0.06), 0xff2020, xlate(0, 0.55, -0.72)));
    return parts;
  }
  function buildScooter(bodyHex) {
    const group = new THREE.Group();
    const bodyParts = scooterBodyParts(bodyHex);
    const bodyGeo = mergeGeometries(bodyParts);
    for (const g of bodyParts) g.dispose();
    const bodyMesh = new THREE.Mesh(bodyGeo, trafficMat);
    bodyMesh.castShadow = true;
    // Merged mesh (Low) = body + wheels merged, like buildBikeMesh.
    const mergedParts = scooterBodyParts(bodyHex);
    for (const wz of [0.75, -0.75]) {
      const m = new THREE.Matrix4().makeTranslation(0, 0.3, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      mergedParts.push(part(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), TYRE, m));
    }
    const mergedGeo = mergeGeometries(mergedParts);
    for (const g of mergedParts) g.dispose();
    const mergedMesh = new THREE.Mesh(mergedGeo, trafficMat);
    mergedMesh.castShadow = true;
    group.add(mergedMesh);
    group.add(bodyMesh);
    const wheelPivots = [];
    for (const wz of [0.75, -0.75]) {
      const pivot = buildWheelPivot(0.3, 0.1, 0.12, 0);
      pivot.position.set(0, 0.3, wz);
      group.add(pivot);
      wheelPivots.push(pivot);
    }
    return { group, mergedMesh, bodyMesh, wheelPivots, wheelRadius: 0.3 };
  }
  function addScooter(x, z, cruiseKmh, bodyHex, riderRig) {
    // REMOVE-FIRST (R34): procedural scooter silhouette removed — no real traffic-scooter GLB wired yet.
    return null;
    const { group: scooterMesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius } = buildScooter(bodyHex);
    scooterMesh.rotation.y = Math.PI / 2; // nose +x (EW eastbound)
    scooterMesh.position.set(x, 0, z);
    group.add(scooterMesh);
    const scooter = {
      mesh: scooterMesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius,
      lane: 'EW-east', paint: bodyHex || 0x2563eb, kind: 'scooter', radius: 1.2,
      x, z, dx: 1, dz: 0, rotY: Math.PI / 2,
      cruiseSpeed: cruiseKmh / 3.6, speed: cruiseKmh / 3.6, stoppedUntil: 0,
      turning: null, // scooters never U-turn (EW lane teleports at the edge)
    };
    applyWheelDetail(scooter);
    cars.push(scooter);
    scooter.riderRig = riderRig || 'arslan';
    _riderBikes.push(scooter); // same lazy skinned-rider plumbing as the bikes
    tryBuildTrafficRiders();
    return scooter;
  }
  function addBike(x, z, cruiseKmh, tankHex, riderRig) {
    // REMOVE-FIRST (R34): procedural bike silhouette removed — no real traffic-bike GLB wired yet. (The rider would be a real character GLB, but the bike itself is procedural.)
    return null;
    const { group: bikeMesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius } = buildBike(tankHex);
    bikeMesh.rotation.y = Math.PI / 2; // nose +x (EW eastbound)
    bikeMesh.position.set(x, 0, z);
    group.add(bikeMesh);
    const bike = {
      mesh: bikeMesh, mergedMesh, bodyMesh, wheelPivots, wheelRadius,
      lane: 'EW-east', paint: tankHex || 0xc40000, kind: 'bike', radius: 1.2,
      x, z, dx: 1, dz: 0, rotY: Math.PI / 2,
      cruiseSpeed: cruiseKmh / 3.6, speed: cruiseKmh / 3.6, stoppedUntil: 0,
      turning: null, // bikes never U-turn (EW lane teleports at the edge)
    };
    applyWheelDetail(bike);
    cars.push(bike);
    bike.riderRig = riderRig || 'arslan';
    _riderBikes.push(bike);
    tryBuildTrafficRiders(); // builds now if the GLB is already here
    return bike;
  }
  addBike(-260, 2.5, 50, 0xc40000, 'arslan');
  addBike(-120, 2.5, PK_TRAFFIC.bike70.cruiseKmh, 0x1a1a1a, 'danish'); // bike70
  addBike(40, 2.5, PK_TRAFFIC.bike125.cruiseKmh, 0x8f0f0f, 'arslan'); // bike125
  addBike(180, 2.5, PK_TRAFFIC.superbike.cruiseKmh, 0xc40000, 'danish'); // superbike
  // R31 (W10, P-TRAFFIC): the new drivable bikes also ride the EW lane.
  // bike70Red was REMOVED 6 Dec 01:09 PKT (owner: reads as a bicycle).
  addBike(100, 2.5, PK_TRAFFIC.bike125Black.cruiseKmh, 0x1a1a1a, 'ayesha'); // black 125
  addBike(-60, 2.5, PK_TRAFFIC.eBikeRed.cruiseKmh, 0xc40000, 'danish'); // red e-bike
  addBike(220, 2.5, PK_TRAFFIC.eBikeBlack.cruiseKmh, 0x1a1a1a, 'sara'); // black e-bike
  // R31 APPROVED bikes (owner 6 Dec 01:14) — same procedural traffic
  // silhouette, right colour + cruise speed (red 125 / black sport /
  // blue electric enduro). x per r31-approved-bikes-notes.md P-TRAFFIC
  // (-200/140/260 — free: bikes use -260/-120/40/180/100/-60/220,
  // scooters -320/-180/20/300; no two traffic bikes share an x).
  addBike(-200, 2.5, PK_TRAFFIC.bike125Red.cruiseKmh, 0xc40000, 'sara'); // red 125
  addBike(140, 2.5, PK_TRAFFIC.sportBlack.cruiseKmh, 0x1a1a1a, 'ayesha'); // black sport
  addBike(260, 2.5, PK_TRAFFIC.eBikeEnduroBlue.cruiseKmh, 0x2563eb, 'danish'); // blue electric
  // R31 (W10, owner 6 Dec 01:09): 4 road scooters of the APPROVED blue
  // scooter design (3 blue + 1 red, same design) — a real step-through
  // scooter mesh (legshield + floorboard), not a motorcycle silhouette.
  addScooter(-320, 2.5, PK_TRAFFIC.scooterBlue.cruiseKmh, 0x2563eb, 'sara');
  addScooter(-180, 2.5, PK_TRAFFIC.scooterBlue.cruiseKmh, 0x2563eb, 'ayesha');
  addScooter(20, 2.5, PK_TRAFFIC.scooterBlue.cruiseKmh, 0x2563eb, 'danish');
  addScooter(300, 2.5, PK_TRAFFIC.scooterRed.cruiseKmh, 0xc40000, 'sara');

  // --- city buses (ROUND 12, W10) --------------------------------------
  // Two buses that ACTUALLY RUN, on the square ring-road loop (±300):
  // right-hand-traffic lanes at ±297.5, rounded corners (r 20 m), 4
  // stops (one mid-side), 5 s dwell with the doors sliding open.
  // Pure-pursuit waypoint following on a dense polyline (~4 m spacing);
  // cruise ~29 km/h, slower on corners (heading error) and into stops.
  // The route is land-locked (the ring road never meets the sea), so
  // buses can never drive into the water. Bus A starts on the north
  // side heading east; bus B on the south side heading west (staggered,
  // same clockwise direction, so they never meet head-on).
  const RING_H = 297.5; // ring-road lane centre (road centre ±300, lane ±2.5)
  const RING_R = 20;    // corner radius (m)
  const BUS_STOPS = [
    { name: 'North Ring', x: 0, z: -RING_H },
    { name: 'East Ring', x: RING_H, z: 0 },
    { name: 'South Ring', x: 0, z: RING_H },
    { name: 'West Ring', x: -RING_H, z: 0 },
  ];
  const busRoutes = [{ name: 'Ring Road Loop', stops: BUS_STOPS }];

  // Dense route polyline, clockwise: north side eastbound, east side
  // southbound, south side westbound, west side northbound.
  function buildRingRoute() {
    const pts = [];
    const H = RING_H, R = RING_R;
    const push = (x, z) => pts.push({ x, z });
    for (let x = -H + R; x <= H - R; x += 4) push(x, -H); // north straight
    push(H - R, -H);
    for (let a = -80; a <= 0; a += 10) { // NE arc
      const r = (a * Math.PI) / 180;
      push(H - R + R * Math.cos(r), -H + R + R * Math.sin(r));
    }
    for (let z = -H + R + 4; z <= H - R; z += 4) push(H, z); // east straight
    push(H, H - R);
    for (let a = 10; a <= 90; a += 10) { // SE arc
      const r = (a * Math.PI) / 180;
      push(H - R + R * Math.cos(r), H - R + R * Math.sin(r));
    }
    for (let x = H - R - 4; x >= -H + R; x -= 4) push(x, H); // south straight
    push(-H + R, H);
    for (let a = 100; a <= 180; a += 10) { // SW arc
      const r = (a * Math.PI) / 180;
      push(-H + R + R * Math.cos(r), H - R + R * Math.sin(r));
    }
    for (let z = H - R - 4; z >= -H + R; z -= 4) push(-H, z); // west straight
    push(-H, -H + R);
    for (let a = 190; a <= 270; a += 10) { // NW arc
      const r = (a * Math.PI) / 180;
      push(-H + R + R * Math.cos(r), -H + R + R * Math.sin(r));
    }
    return pts;
  }
  const ringRoute = buildRingRoute();
  busRoutes[0].waypoints = ringRoute; // ROUND 12 (W10): harness/coordinator route check

  // Bus mesh: merged body (same pattern as the cars) + 4 SEPARATE wheel
  // pivots (they spin) + 2 sliding door panels on the kerb (right)
  // side, local -x. Local forward is +z (nose south), like the cars.
  // ROUND 15 (W7 — PREMIUM BUS, traffic fleet): the ring-road buses are
  // the ones the player actually sees all the time, so they get the same
  // premium treatment as the PK buses (city-pkvehicles.js): CLEAR side
  // glass (separate meshes, NOT part of the merged body), waist rail +
  // curved roof rails, and — for the 4 procedural buses — the full
  // interior (12 seats, handrails, ceiling light, driver + 6 seated
  // passengers). Non-AC buses get REAL open panes (gaps at z ±1.5)
  // instead of the old black gap boxes. GLB ring buses (busDD/busMini)
  // keep their baked bodies and get no procedural interior (wrong
  // size/decks for a 10 m single-deck cabin).
  const TRAFFIC_BUS_SEAT_ROWS = [-3.6, -2.5, -1.4, -0.3, 0.8, 1.9];
  const TRAFFIC_BUS_PASSENGERS = [
    { x: -0.72, z: -3.6, shirt: 0x8c2f2f, skin: 0xc98d64, hair: 0x1a1a1a },
    { x: 0.72, z: -2.5, shirt: 0x2c4a6b, skin: 0xd9a077, hair: 0x3a2418 },
    { x: -0.72, z: -1.4, shirt: 0x3a7d44, skin: 0x8a5a3b, hair: 0x1a1a1a, longHair: true },
    { x: 0.72, z: -0.3, shirt: 0xd9c9a8, skin: 0xe8b48a, hair: 0x5a3a22 },
    { x: -0.72, z: 0.8, shirt: 0x6b4fa3, skin: 0xc98d64, hair: 0x1a1a1a },
    { x: 0.72, z: 1.9, shirt: 0x1f1f1f, skin: 0xa06b42, hair: 0xdddddd, longHair: true },
  ];
  function trafficColoredMesh(list) { // [geo, hex, matrix][] -> one mesh
    const geos = list.map(([geo, hex, matrix]) => part(geo, hex, matrix));
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(merged, trafficMat);
    mesh.castShadow = false;
    return mesh;
  }
  function trafficBusPerson(x, z, shirt, skin, hair, longHair) {
    const B = (sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz);
    const H = new THREE.SphereGeometry(0.11, 8, 5);
    const list = [
      [B(0.36, 0.5, 0.22), shirt, xlate(x, 1.78, z)], // torso
      [B(0.08, 0.4, 0.1), shirt, xlate(x - 0.22, 1.75, z)], // arm L
      [B(0.08, 0.4, 0.1), shirt, xlate(x + 0.22, 1.75, z)], // arm R
      [H, skin, xlate(x, 2.14, z)], // head
      [H, hair, xform(x, 2.18, z - 0.02, 1.05, 0.75, 1.05)], // hair cap
      [B(0.36, 0.12, 0.42), 0x2a2a30, xlate(x, 1.52, z + 0.18)], // seated legs
    ];
    if (longHair) list.push([B(0.2, 0.35, 0.08), hair, xlate(x, 1.95, z - 0.12)]); // hair down the back
    const mesh = trafficColoredMesh(list);
    mesh.name = 'bus-passenger';
    return mesh;
  }
  function addTrafficBusInterior(busGroup) {
    // Seats: 12 (6 rows x 2 sides) + driver seat — ONE merged mesh.
    const seatList = [];
    const seatBox = (x, y, z, w, h, d) => seatList.push([new THREE.BoxGeometry(w, h, d), 0x2c4a6b, xlate(x, y, z)]);
    for (const z of TRAFFIC_BUS_SEAT_ROWS) {
      for (const s of [-1, 1]) {
        seatBox(s * 0.72, 1.45, z, 0.55, 0.1, 0.5); // base
        seatBox(s * 0.72, 1.75, z - 0.24, 0.55, 0.55, 0.08); // backrest
      }
    }
    seatBox(-0.72, 1.45, 3.85, 0.55, 0.1, 0.5); // driver seat base
    seatBox(-0.72, 1.75, 3.61, 0.55, 0.55, 0.08); // driver seat back
    const seats = trafficColoredMesh(seatList);
    seats.name = 'bus-seats';
    busGroup.add(seats);
    // Handrails: 4 upright poles + 1 centre ceiling rail — ONE merged mesh.
    const railList = [];
    for (const [x, z] of [[-1.15, -2.0], [1.15, -2.0], [1.15, 2.6], [1.15, 4.2]]) {
      railList.push([new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), 0x9a9aa2, xlate(x, 1.95, z)]);
    }
    const railBar = new THREE.CylinderGeometry(0.025, 0.025, 7.5, 6);
    railBar.rotateX(Math.PI / 2);
    railList.push([railBar, 0x9a9aa2, xlate(0, 2.38, -0.6)]);
    const rails = trafficColoredMesh(railList);
    rails.name = 'bus-handrails';
    busGroup.add(rails);
    // Ceiling light strip (warm) — hangs just below the roof underside
    // (roof slab bottom is y 2.41; the first pkvehicles version sat at
    // 2.44, inside the slab, and was invisible — fixed to 2.39 there too).
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.03, 7.5),
      new THREE.MeshBasicMaterial({ color: 0xfff2cc }));
    light.position.set(0, 2.39, -0.5);
    light.name = 'bus-ceiling-light';
    busGroup.add(light);
    // Driver + 6 seated passengers.
    const driver = trafficBusPerson(-0.72, 3.85, 0x2c5fa3, 0xc98d64, 0x1a1a1a, false);
    driver.name = 'bus-driver';
    busGroup.add(driver);
    for (const p of TRAFFIC_BUS_PASSENGERS) {
      busGroup.add(trafficBusPerson(p.x, p.z, p.shirt, p.skin, p.hair, !!p.longHair));
    }
  }
  function busGlassMesh(w, h, d, x, y, z, tilt) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), BUS_GLASS);
    m.position.set(x, y, z);
    if (tilt) m.rotation.x = tilt;
    m.name = 'bus-glass';
    return m;
  }
  function buildBusMesh(paintHex, kind, doorPreset, withInterior) { // ROUND 13 (W16 P6): kind 'ac' (default) / 'nonac'; ROUND 14 (W5): doorPreset overrides the doorway centres for GLB buses
    const busGroup = new THREE.Group();
    const parts = [];
    parts.push(part(new THREE.BoxGeometry(2.5, 1.1, 10), paintHex, xlate(0, 0.85, 0)));
    // ROUND 15 (W7): the glass band / windshield / rear window are NO
    // LONGER part of the merged body — opaque dark glass could never
    // show the cabin. They are separate clear BUS_GLASS meshes below.
    parts.push(part(new THREE.BoxGeometry(2.5, 0.18, 10), 0xf2f2ee, xlate(0, 2.5, 0)));
    parts.push(part(new THREE.BoxGeometry(1.6, 0.12, 0.06), 0xfff6c8, xlate(0, 0.75, 5.02)));
    parts.push(part(new THREE.BoxGeometry(1.6, 0.12, 0.06), 0xff2020, xlate(0, 0.78, -5.02)));
    parts.push(part(new THREE.BoxGeometry(1.7, 0.42, 0.06), 0xffb400, xlate(0, 2.42, 5.03)));
    // Waist rail: closes the 1.4..1.5 slit between the lower body and
    // the window band (same fix as the PK buses).
    parts.push(part(new THREE.BoxGeometry(2.54, 0.1, 8.8), 0x9a9aa2, xlate(0, 1.45, -0.3)));
    // Curved roofline: two cylinder rails along the roof's top side
    // edges, so the flat slab reads as a curved bus roof.
    for (const s of [-1, 1]) {
      const rail = new THREE.CylinderGeometry(0.06, 0.06, 9.6, 8);
      rail.rotateX(Math.PI / 2);
      parts.push(part(rail, 0xf2f2ee, xlate(s * 1.2, 2.56, 0)));
    }
    if (kind === 'nonac') {
      // Non-AC bus: roof vent bumps instead of the AC pod. The old black
      // gap boxes (fake open windows) are GONE — the side glass is real
      // panes with open gaps at z ±1.5 (see below), showing the interior.
      for (const vz of [-2.5, 0, 2.5]) parts.push(part(new THREE.BoxGeometry(0.5, 0.14, 0.5), 0x8a8a8a, xlate(0, 2.62, vz)));
    } else {
      parts.push(part(new THREE.BoxGeometry(1.6, 0.22, 3.2), 0xf2f2ee, xlate(0, 2.68, -0.5))); // AC pod
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const body = new THREE.Mesh(geo, trafficMat);
    body.castShadow = true;
    busGroup.add(body);
    // Clear glass (separate meshes, not merged): windshield + rear +
    // side panes. AC: one sealed band per side. Non-AC: three panes per
    // side with real open gaps at z ±1.5 (band spans z -4.7..4.1).
    busGroup.add(busGlassMesh(2.2, 1.0, 0.08, 0, 1.95, 4.96, -0.12)); // windshield
    busGroup.add(busGlassMesh(2.2, 0.9, 0.08, 0, 1.95, -4.96, 0)); // rear window
    for (const s of [-1, 1]) {
      if (kind === 'nonac') {
        busGroup.add(busGlassMesh(0.06, 0.9, 2.1, s * 1.26, 1.95, 3.05, 0)); // front pane
        busGroup.add(busGlassMesh(0.06, 0.9, 2.0, s * 1.26, 1.95, 0, 0)); // middle pane
        busGroup.add(busGlassMesh(0.06, 0.9, 2.7, s * 1.26, 1.95, -3.35, 0)); // rear pane
      } else {
        busGroup.add(busGlassMesh(0.06, 0.9, 8.8, s * 1.26, 1.95, -0.3, 0)); // sealed band
      }
    }
    if (withInterior) addTrafficBusInterior(busGroup);
    const wheelPivots = [];
    for (const [wx, wz] of [[-1.15, 3.2], [1.15, 3.2], [-1.15, -3.2], [1.15, -3.2]]) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.45, wz);
      const tyre = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12),
        new THREE.MeshStandardMaterial({ color: TYRE, roughness: 0.9 }));
      tyre.rotation.z = Math.PI / 2;
      tyre.castShadow = true;
      pivot.add(tyre);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.32, 10),
        new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 }));
      rim.rotation.z = Math.PI / 2;
      pivot.add(rim);
      busGroup.add(pivot);
      wheelPivots.push(pivot);
    }
    // Sliding door panels (kerb side, local -x): closed centres z 3.025
    // / 3.775 (door spans 2.65..4.15); open they slide ±0.7 m along z.
    // ROUND 13 (W48): framed doors with a LIGHT lower panel + recess +
    // step light — the old bare glass panels were invisible against the
    // glass bus side. Same closed centres / slide, so the bus loop
    // (doorOpen, ±0.7 m) drives them unchanged.
    const busDoor = attachBusDoors(busGroup, doorPreset || { ...BUS_DOOR_PRESETS.traffic });
    const doorA = busDoor.doorA, doorB = busDoor.doorB;
    return { busGroup, body, wheelPivots, doorA, doorB };
  }

  const BUS_CRUISE = 29 / 3.6; // ~8 m/s
  function nearestRouteIndex(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < ringRoute.length; i++) {
      const dx = ringRoute[i].x - x, dz = ringRoute[i].z - z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const buses = [];
  // glbSpec (ROUND 14 W5, W44-5): { key, doorZ0, doorZ1, doorX,
  // circleOffsets } — a ring bus whose body is the baked GLB. The GLB's
  // own doors sit on local +x (the OUTER side for the clockwise ring
  // route) and are EXCLUDED from the bake; attachBusDoors puts the
  // working doors on local -x (kerb/platform side) at the GLB's own
  // doorway centres. doorZ0/doorZ1 are the CLOSED centres; the loop
  // slides them ±0.7 m from there. circleOffsets are the collision
  // circles along the heading (half-length aware: the 11.14 m
  // double-decker needs ±4 m, the 7.14 m minibus ±2 m).
  function addBus(paintHex, startX, startZ, startRotY, nextStop, kind, glbSpec) {
    const doorPreset = glbSpec ? {
      ...BUS_DOOR_PRESETS.traffic,
      x: glbSpec.doorX, doorZ0: glbSpec.doorZ0, doorZ1: glbSpec.doorZ1,
    } : null;
    const { busGroup, body, wheelPivots, doorA, doorB } = buildBusMesh(paintHex, kind, doorPreset, !glbSpec); // ROUND 15 (W7): procedural buses get the interior; GLB buses keep their baked bodies
    busGroup.position.set(startX, 0, startZ);
    busGroup.rotation.y = startRotY;
    group.add(busGroup);
    const idx = nearestRouteIndex(startX, startZ);
    const bus = {
      mesh: busGroup, group: busGroup, procBody: body, kind: 'bus', radius: 2.5,
      glb: !!glbSpec, // ROUND 15 (W7): GLB ring buses (busDD/busMini) keep their baked bodies and get no procedural interior
      x: startX, z: startZ, rotY: startRotY,
      dx: Math.sin(startRotY), dz: Math.cos(startRotY),
      cruiseSpeed: BUS_CRUISE, speed: 0,
      routeIdx: (idx + 1) % ringRoute.length,
      nextStop, dwellUntil: 0, stoppedUntil: 0,
      doorOpen: 0, wheelPivots, wheelRadius: 0.45, doorA, doorB,
      doorClosedA: glbSpec ? glbSpec.doorZ0 : 3.025,
      doorClosedB: glbSpec ? glbSpec.doorZ1 : 3.775,
      circleOffsets: glbSpec ? glbSpec.circleOffsets : [3.3, 0, -3.3],
    };
    buses.push(bus);
    if (glbSpec) swapBusToBaked(bus, glbSpec.key, glbSpec.exclude || ['door-1', 'door-2']);
    // REMOVE-FIRST (R34): hide the procedural bus body + box passengers until the real GLB bake lands.
    if (glbSpec) bus.group.visible = false;
    return bus;
  }
  addBus(0x1e5fd6, 0, -RING_H, Math.PI / 2, 1, 'ac',
    { key: 'busCity', doorZ0: 4.08, doorZ1: 4.68, doorX: -1.18, circleOffsets: [4.2, 0, -4.2], exclude: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b'] });
  addBus(0x0e7a5f, 0, RING_H, -Math.PI / 2, 3, 'nonac',
    { key: 'busElectric', doorZ0: 3.82, doorZ1: 4.38, doorX: -1.09, circleOffsets: [3.9, 0, -3.9], exclude: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b', 'Door_3a', 'Door_3b'] });
  // ROUND 13 (W16 P6): 2 more PK buses on the loop — AC (blue, north side)
  // + non-AC (green, south side). 4 buses total on the ring road.
  addBus(0x1e5fd6, 100, -RING_H, Math.PI / 2, 1, 'ac',
    { key: 'busCoach', doorZ0: 4.05, doorZ1: 4.61, doorX: -1.06, circleOffsets: [4.1, 0, -4.1], exclude: ['Door_1'] });
  addBus(0x0e7a5f, -100, RING_H, -Math.PI / 2, 3, 'nonac',
    { key: 'busCity', doorZ0: 4.08, doorZ1: 4.68, doorX: -1.18, circleOffsets: [4.2, 0, -4.2], exclude: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b'] });
  // ROUND 14 (W5, W44-5): 2 GLB ring buses — double-decker (3DAssets
  // 34196, 11.14 m, door-1 centre z 3.00) and minibus (3DAssets 34198,
  // 7.14 m, door-1 centre z 1.10). 6 buses total on the ring road.
  addBus(0x1e5fd6, -150, -RING_H, Math.PI / 2, 1, 'ac',
    { key: 'busDD', doorZ0: 3.80, doorZ1: 4.36, doorX: -1.20, circleOffsets: [4, 0, -4], exclude: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b'] });
  addBus(0x0e7a5f, 150, RING_H, -Math.PI / 2, 3, 'nonac',
    { key: 'busMini', doorZ0: 0.10, doorZ1: 0.66, doorX: -1.00, circleOffsets: [2.2, 0, -2.2], exclude: ['Sliding_Door'] });
  // R31 (W10, owner 6 Dec 01:02): 7th ring bus — the SCHOOL bus drives
  // too (Vinish school bus, 9.46 m, door leaves centre z 1.33/1.73).
  // Yellow paint so the procedural fallback matches the GLB livery.
  addBus(0xf2c200, -250, -RING_H, Math.PI / 2, 1, 'ac',
    { key: 'busSchool', doorZ0: 1.33, doorZ1: 1.73, doorX: -1.18, circleOffsets: [3.5, 0, -3.5], exclude: ['Door_a', 'Door_b'] });
  // "BUS STOP" signs at the 4 stops, on the kerb (inner) side of the road.
  if (typeof ctx.addSign === 'function') {
    for (const s of BUS_STOPS) {
      const k = 3.5 / Math.hypot(s.x, s.z);
      ctx.addSign('BUS STOP', '#00e5ff', s.x * (1 - k), 3.1, s.z * (1 - k), 0, 2.6);
    }
  }

  // --- loop tram (round 2, research §5.2 #4) ---------------------------
  // One tram, 2.0 m wide x 7.0 m long, shuttling the NS avenue
  // centreline (x=0) between z=-90 and z=+90. Stations at z=-60, +20,
  // +60 (ROUND 8 FIX: Central was z=0 — dwelling ON the spawn crossing);
  // 4 s dwell at stations, 3 s turnaround at the ends. A true
  // rectangular LOOP is not possible on this map (only two avenues +
  // one ring road exist), so the shuttle runs out-and-back
  // continuously — the same always-moving effect. Clearance: the
  // GRAND CITY gantry sign sits at y 6.6, tram top is 2.25 m.
  const TRAM_CRUISE = 25 / 3.6; // 25 km/h -> m/s
  // ROUND 8 FIX (green bus blocking the spawn road): the middle station
  // was z=0 — the tram DWELLED 4 s dead-centre of the spawn intersection
  // (0,0), across the EW avenue, reading as a green bus parked in the
  // middle of the road (and trapping bikes/cars behind it at the
  // crosswalk). Central station moves to z=+20, clear of the crossing;
  // the tram still passes through the intersection, it just never parks
  // on it. The route-stop list below MUST match (it is a separate
  // literal) and the tram now starts at the new Central station.
  const TRAM_STATIONS = [-60, 20, 60];
  // ROUND 13 (W10): body parts alone (no wheels) — same split as the cars.
  function tramBodyParts() {
    const parts = [];
    const TEAL = 0x0e7a5f, GOLD = 0xffc400, ROOF = 0x22303a;
    // Body 2.0 x 1.0 x 7.0, centre y 1.15.
    parts.push(part(new THREE.BoxGeometry(2.0, 1.0, 7.0), TEAL, xlate(0, 1.15, 0)));
    // Window band, dark glass: 2.02 x 0.55 x 6.4 at y 1.45.
    parts.push(part(new THREE.BoxGeometry(2.02, 0.55, 6.4), GLASS, xlate(0, 1.45, 0)));
    // Gold stripe along the side.
    parts.push(part(new THREE.BoxGeometry(2.04, 0.12, 7.0), GOLD, xlate(0, 0.85, 0)));
    // Roof + pantograph (thin box on top, total height 2.25 m).
    parts.push(part(new THREE.BoxGeometry(2.0, 0.12, 7.0), ROOF, xlate(0, 1.72, 0)));
    parts.push(part(new THREE.BoxGeometry(0.08, 0.5, 1.6), ROOF, xlate(0, 2.0, 0)));
    // Headlight bar (front, pale) + taillight bar (rear, red).
    parts.push(part(new THREE.BoxGeometry(1.6, 0.12, 0.06), 0xfff6c8, xlate(0, 0.9, 3.52)));
    parts.push(part(new THREE.BoxGeometry(1.6, 0.12, 0.06), 0xff2020, xlate(0, 0.9, -3.52)));
    return parts;
  }
  function buildTramMesh() {
    const parts = tramBodyParts();
    // 4 small wheels r 0.3 (mostly hidden under the skirt).
    for (const [wx, wz] of [[-0.85, 2.2], [0.85, 2.2], [-0.85, -2.2], [0.85, -2.2]]) {
      const m = new THREE.Matrix4().makeTranslation(wx, 0.3, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      parts.push(part(new THREE.CylinderGeometry(0.3, 0.3, 0.25, 10), TYRE, m));
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }
  // ROUND 13 (W10): split tram — merged mesh (Low) + body + 4 spinning
  // wheel pivots (Medium+). Wheels at (+/-0.85, 0.3, +/-2.2), r 0.3.
  const TRAM_WHEELS = [[-0.85, 2.2], [0.85, 2.2], [-0.85, -2.2], [0.85, -2.2]];
  function buildTram() {
    const group = new THREE.Group();
    const mergedMesh = buildTramMesh();
    const bodyParts = tramBodyParts();
    const bodyGeo = mergeGeometries(bodyParts);
    for (const g of bodyParts) g.dispose();
    const bodyMesh = new THREE.Mesh(bodyGeo, trafficMat);
    bodyMesh.castShadow = true;
    group.add(mergedMesh);
    group.add(bodyMesh);
    const wheelPivots = [];
    for (const [wx, wz] of TRAM_WHEELS) {
      const pivot = buildWheelPivot(0.3, 0.25, 0.18, Math.sign(wx));
      pivot.position.set(wx, 0.3, wz);
      group.add(pivot);
      wheelPivots.push(pivot);
    }
    return { group, mergedMesh, bodyMesh, wheelPivots, wheelRadius: 0.3 };
  }
  const { group: tramMesh, mergedMesh: tramMergedMesh, bodyMesh: tramBodyMesh,
    wheelPivots: tramWheelPivots, wheelRadius: tramWheelRadius } = buildTram();
  tramMesh.position.set(0, 0, 20);
  group.add(tramMesh);
  // Tram state: starts at Central station (z=20), heading north (dir -1).
  // dir: -1 north (toward -z), +1 south. rotY: PI = nose -z, 0 = nose +z.
  const tram = {
    mesh: tramMesh, mergedMesh: tramMergedMesh, bodyMesh: tramBodyMesh,
    wheelPivots: tramWheelPivots, wheelRadius: tramWheelRadius,
    x: 0, z: 20, dir: -1, dx: 0, dz: -1,
    cruiseSpeed: TRAM_CRUISE, speed: 0,
    dwellUntil: 0, stoppedUntil: 0, target: -60, // next station z
  };
  tramMesh.rotation.y = Math.PI;
  applyWheelDetail(tram);
  // REMOVE-FIRST (R34): procedural tram vehicle removed — no real tram GLB exists. Parked 10 km off-map, stopped, hidden (rails/platforms/shelters stay as street furniture). EW cars never brake for it (tramGap huge).
  tramMesh.visible = false;
  tram.z = 10000; tram.target = 10000; tram.cruiseSpeed = 0; tram.speed = 0; tram.dwellUntil = Infinity;
  // Tram infrastructure (one merged mesh, 1 draw call): two steel rails
  // along x=+/-0.9 (z -90..90), 3 station platforms on the east sidewalk
  // (x 5.75..7.25, 8 m long, 0.25 high — a step, no collider) + shelter
  // roofs + posts (posts DO get colliders, merged into world.colliders).
  const infraParts = [];
  for (const rx of [-0.9, 0.9]) {
    infraParts.push(part(new THREE.BoxGeometry(0.08, 0.05, 180), 0x8a8f96, xlate(rx, 0.035, 0)));
  }
  const shelterColliders = [];
  for (const sz of TRAM_STATIONS) {
    infraParts.push(part(new THREE.BoxGeometry(1.5, 0.25, 8), 0x9a9a92, xlate(6.5, 0.125, sz)));
    infraParts.push(part(new THREE.BoxGeometry(1.6, 0.08, 3.0), 0x22303a, xlate(6.5, 2.4, sz)));
    for (const pz of [sz - 1.3, sz + 1.3]) {
      infraParts.push(part(new THREE.BoxGeometry(0.12, 2.4, 0.12), 0x3a3a40, xlate(7.1, 1.2, pz)));
      shelterColliders.push({ minX: 7.04, maxX: 7.16, minZ: pz - 0.06, maxZ: pz + 0.06 });
    }
    if (typeof ctx.addSign === 'function') ctx.addSign('TRAM STOP', '#ffd27a', 6.5, 3.1, sz, Math.PI / 2, 2.6);
  }
  const infraGeo = mergeGeometries(infraParts);
  for (const g of infraParts) g.dispose();
  const infraMesh = new THREE.Mesh(infraGeo, trafficMat);
  infraMesh.receiveShadow = true;
  group.add(infraMesh);

  // --- player position (null until the coordinator reports it) ------------
  let player = null;

  // --- pedestrians (ROUND 5) ------------------------------------------------
  // The NPC list to brake for. Null = use the live registry from
  // city-people.js (buildPeople() registers it; world.js builds people
  // before traffic, so it is filled before the first update). An
  // explicit list overrides the registry — the harness and the
  // coordinator use setPedestrians(); the game never needs to call it.
  let pedestrianOverride = null;
  function setPedestrians(list) {
    pedestrianOverride = Array.isArray(list) ? list : null;
  }
  function pedestrians() {
    return pedestrianOverride || getLiveNPCs() || [];
  }
  // Sim clock (seconds), advanced by update(dt) — checkPlayerCollision
  // stamps stoppedUntil against this same clock.
  let now = 0;
  const pedYield = createPedestrianYield(); // ROUND 13 (W33): yield to pedestrians on crossings
  function setPlayerPosition(x, z) {
    player = { x, z };
  }

  // Braking constants: stop with the car centre ~4 m behind the player
  // (car nose is 2 m ahead of its centre, so ~2 m of clear gap); brake
  // hard (20 m/s^2) so a car at full speed still stops in time, resume
  // gently (6 m/s^2). Detection: same lane (lateral <= 1.9 m — car
  // half-width 0.9 + player radius 0.45 + margin) and up to 14 m ahead.
  const STOP_GAP = 4.0;
  const DETECT_RANGE = 14;
  const LANE_HALF_WIDTH = 1.9;
  const BRAKE = 20;
  const ACCEL = 6;

  // ROUND 5 — pedestrian braking: the fastest speed that still stops
  // `stopGap` metres short of the nearest NPC ahead in the lane
  // (same proportional slowdown shape as the player braking above).
  // Returns cruiseSpeed when no NPC is ahead in the lane.
  // stopGap / detectRange are the car's defaults (3.5 m / 9 m); the
  // tram passes its own (5.0 m / 10 m — its nose is 3.5 m ahead of
  // its centre, so 5 m centre-to-NPC still leaves ~1.5 m of clear gap).
  function npcDesiredSpeed(x, z, dx, dz, cruiseSpeed, stopGap = 3.5, detectRange = 9) {
    let desired = cruiseSpeed;
    for (const n of pedestrians()) {
      if (!n || !n.group || !n.group.position) continue;
      const relX = n.group.position.x - x;
      const relZ = n.group.position.z - z;
      const ahead = relX * dx + relZ * dz;
      if (ahead <= 0 || ahead >= detectRange) continue;
      const lateral = Math.abs(relX * -dz + relZ * dx);
      if (lateral > LANE_HALF_WIDTH) continue;
      const d = cruiseSpeed * Math.max(0, Math.min(1, (ahead - stopGap) / 5.5));
      if (d < desired) desired = d;
    }
    return desired;
  }

  // Nearest NPC ahead in the lane (m), or Infinity when none — used
  // for emergency braking (below). Same lane test as npcDesiredSpeed.
  function npcNearestAhead(x, z, dx, dz) {
    let nearest = Infinity;
    for (const n of pedestrians()) {
      if (!n || !n.group || !n.group.position) continue;
      const relX = n.group.position.x - x;
      const relZ = n.group.position.z - z;
      const ahead = relX * dx + relZ * dz;
      if (ahead <= 0 || ahead >= 9) continue;
      const lateral = Math.abs(relX * -dz + relZ * dx);
      if (lateral > LANE_HALF_WIDTH) continue;
      if (ahead < nearest) nearest = ahead;
    }
    return nearest;
  }

  // ROUND 13 (W10) — REAL U-TURNS (P5). The old code snapped a car
  // across the avenue (x -2.5 -> +2.5, heading flipped in one frame)
  // and admitted a U-turn could overlap a car already in the target
  // lane. Now the car drives a real semicircle (radius 2.5 m, centre
  // on the avenue centreline at the turn point) at a slowed turn
  // speed, and it WAITS at the turn point while the target lane is
  // occupied. Turn state: { end, cz, theta, thetaEnd } — theta
  // decreases from theta0 to thetaEnd; position =
  // (2.5 cos theta, cz + 2.5 sin theta); heading rotY =
  // atan2(sin theta, -cos theta). South end: theta PI -> 0, cz 158
  // (bulge to z 160.5, clear of the water at 165); north end: theta
  // 0 -> -PI, cz -425 (bulge to z -427.5, inside the +/-430 edge).
  const TURN_RADIUS = 2.5;
  const TURN_SPEED = 5.5; // m/s max on the arc — a car slows for a U-turn
  const TURN_CLEAR = 20; // m of clear target lane each side of the point
  // (a fast follower at 12 m/s closes ~8.5 m during the 1.3 s arc, so
  // 20 m leaves a safe gap when the turning car pulls out; 14 m let
  // the gap shrink to ~3.5 m — too tight for a 4 m car).
  const TURN_SOUTH_Z = 158;
  function turnClear(car, end) {
    const targetLane = end === 'south' ? 'NS-north' : 'NS-south';
    const tz = end === 'south' ? TURN_SOUTH_Z : -EDGE;
    for (const other of cars) {
      if (other === car) continue;
      if (other.turning) {
        if (other.turning.end === end) return false; // mid-turn at this end
        continue;
      }
      if (other.lane !== targetLane) continue;
      if (Math.abs(other.z - tz) < TURN_CLEAR) return false;
    }
    return true;
  }
  function startTurn(car, end) {
    const cz = end === 'south' ? TURN_SOUTH_Z : -EDGE;
    car.turning = {
      end, cz,
      theta: end === 'south' ? Math.PI : 0,
      thetaEnd: end === 'south' ? 0 : -Math.PI,
    };
    // Snap onto the arc start (the car is already at the point).
    car.x = end === 'south' ? -2.5 : 2.5;
    car.z = cz;
  }

  function update(dt) {
    if (!dt || dt <= 0) return;
    if (dt > 0.05) dt = 0.05; // clamp a hitch so cars never jump
    now += dt;
    // R30: riderless traffic bikes retry once a second until the
    // human GLB lands (cheap null-check while it has not).
    if (_riderBikes.some((b) => !b.rider)) {
      _riderRetryT += dt;
      if (_riderRetryT >= 1) { _riderRetryT = 0; tryBuildTrafficRiders(); }
    }
    for (const car of cars) {
      let desired = car.cruiseSpeed;
      // Collision brake: a car hit by the player stops for 1 s — the
      // lane-ahead braking below must not override that stop.
      if (now < car.stoppedUntil) desired = 0;
      if (player && now >= car.stoppedUntil) {
        const relX = player.x - car.x;
        const relZ = player.z - car.z;
        const ahead = relX * car.dx + relZ * car.dz;
        const lateral = Math.abs(relX * -car.dz + relZ * car.dx);
        // R31: nose-aware — a semi's nose is halfLen ahead of its
        // centre, so brake on the nose distance (ordinary cars:
        // halfLen 0, behaviour unchanged).
        const noseAhead = ahead - (car.halfLen || 0);
        if (noseAhead > 0 && noseAhead < DETECT_RANGE && lateral <= LANE_HALF_WIDTH) {
          desired = car.cruiseSpeed * Math.max(0, Math.min(1, (noseAhead - STOP_GAP) / 8));
        }
      }
      // ROUND 5: NEVER drive through a pedestrian — brake for any NPC
      // ahead in this lane (min with the player braking above, and
      // never overriding the 1 s collision stop).
      if (now >= car.stoppedUntil) {
        desired = Math.min(desired,
          npcDesiredSpeed(car.x, car.z, car.dx, car.dz, car.cruiseSpeed));
        desired = Math.min(desired, pedYield.forVehicle(car, pedestrians(), now, { nose: 2 + (car.halfLen || 0) })); // ROUND 13 (W33); R31: semis yield from their nose
      }
      // Tram crossing: EW cars brake for the tram at the (0, +/-2.5)
      // crossings — but only when the car itself is near the crossing
      // (|x| < 25), so a far-away car never freezes for a tram it will
      // never meet. Stop ~3 m short of the crossing while the tram is near.
      if (car.lane.startsWith('EW') && Math.abs(car.x) < 25) {
        const tramGap = Math.abs(tram.z - car.z);
        if (tramGap < 10) {
          const tramDesired = car.cruiseSpeed * Math.max(0, Math.min(1, (tramGap - 3) / 7));
          desired = Math.min(desired, tramDesired);
        }
      }
      if (desired < car.speed) {
        // ROUND 5: emergency stop — an NPC less than 5 m ahead gets a
        // harder brake (35 m/s^2) than normal traffic braking, so the
        // car still stops short even if the pedestrian only just
        // stepped into view. (A pedestrian appearing < ~4 m ahead of
        // a full-speed car cannot be avoided by any braking — in play
        // that cannot happen: NPCs walk on sidewalks and never
        // teleport into a lane.)
        const npcNear = npcNearestAhead(car.x, car.z, car.dx, car.dz);
        const brakeRate = npcNear < 5 ? 35 : BRAKE;
        car.speed = Math.max(desired, car.speed - brakeRate * dt);
      } else if (desired > car.speed) {
        car.speed = Math.min(desired, car.speed + ACCEL * dt);
      }
      // ROUND 13 (W10): U-turn hold + arc speed cap, applied AFTER the
      // braking above (so a held car still stops for a pedestrian)
      // and BEFORE the speed adjustment below — the hold sets the
      // desired speed, the adjustment below enforces it. A car about
      // to reach its turn point waits there (desired 0) while the
      // target lane is occupied; the trigger distance is the full
      // stopping distance from cruise + 1 m, so the car stops ~1 m
      // SHORT of the point (never past it, never in the arc zone);
      // a car mid-turn never exceeds TURN_SPEED.
      if (car.turning) {
        desired = Math.min(desired, TURN_SPEED);
      } else if (car.lane === 'NS-south' && car.dz > 0) {
        // Hold line: the turn point, pulled back 5 m behind any car
        // ahead in this lane that is itself waiting/turning at the
        // point — so a queue forms with 5 m gaps instead of piling
        // onto the car ahead. (Same-lane following on the open
        // straight is still out of scope — pre-existing; this only
        // guards the turn-point queue the hold itself creates.)
        let holdZ = TURN_SOUTH_Z;
        for (const other of cars) {
          if (other === car || other.lane !== 'NS-south') continue;
          if (other.z > car.z && other.z > TURN_SOUTH_Z - 25) {
            holdZ = Math.min(holdZ, other.z - 5);
          }
        }
        const stopDist = (car.cruiseSpeed * car.cruiseSpeed) / (2 * BRAKE) + 1;
        if (car.z >= holdZ - stopDist && (holdZ < TURN_SOUTH_Z || !turnClear(car, 'south'))) desired = 0;
      } else if (car.lane === 'NS-north' && car.dz < 0) {
        let holdZ = -EDGE;
        for (const other of cars) {
          if (other === car || other.lane !== 'NS-north') continue;
          if (other.z < car.z && other.z < -EDGE + 25) {
            holdZ = Math.max(holdZ, other.z + 5);
          }
        }
        const stopDist = (car.cruiseSpeed * car.cruiseSpeed) / (2 * BRAKE) + 1;
        if (car.z <= holdZ + stopDist && (holdZ > -EDGE || !turnClear(car, 'north'))) desired = 0;
      }
      if (desired < car.speed) {
        car.speed = Math.max(desired, car.speed - BRAKE * dt);
      } else if (desired > car.speed) {
        car.speed = Math.min(desired, car.speed + ACCEL * dt);
      }
      if (car.turning) {
        // Advance along the U-turn arc at the (capped) road speed.
        const dTheta = (car.speed * dt) / TURN_RADIUS;
        car.turning.theta -= dTheta;
        const th = car.turning.theta;
        car.x = TURN_RADIUS * Math.cos(th);
        car.z = car.turning.cz + TURN_RADIUS * Math.sin(th);
        car.rotY = Math.atan2(Math.sin(th), -Math.cos(th));
        car.dx = Math.sin(car.rotY);
        car.dz = Math.cos(car.rotY);
        car.mesh.rotation.y = car.rotY;
        if (car.turning.theta <= car.turning.thetaEnd) {
          // Arc complete: snap onto the target lane and drive on.
          const south = car.turning.end === 'south';
          car.turning = null;
          car.x = south ? 2.5 : -2.5; car.z = south ? TURN_SOUTH_Z : -EDGE;
          car.dx = 0; car.dz = south ? -1 : 1;
          car.rotY = south ? Math.PI : 0;
          car.mesh.rotation.y = car.rotY;
          car.lane = south ? 'NS-north' : 'NS-south';
        }
      } else {
        car.x += car.dx * car.speed * dt;
        car.z += car.dz * car.speed * dt;
      }
      // ROUND 13 (W10) — U-turns are real arcs now (see turnClear /
      // startTurn above): a car reaching the end of an NS lane drives
      // the semicircle onto the opposite lane instead of snapping
      // across, and it waits at the point while the target lane is
      // occupied. EW cars still teleport at the map edge (land at
      // both ends). NS cars NEVER enter the sea.
      if (!car.turning && car.lane.startsWith('NS')) {
        if (car.dz > 0 && car.z > TURN_SOUTH_Z) {
          if (turnClear(car, 'south')) startTurn(car, 'south');
          else { car.z = TURN_SOUTH_Z; car.speed = 0; } // held at the point
        } else if (car.dz < 0 && car.z < -EDGE) {
          if (turnClear(car, 'north')) startTurn(car, 'north');
          else { car.z = -EDGE; car.speed = 0; } // held at the point
        }
      } else if (car.dx > 0 && car.x > EDGE) car.x = -EDGE;
      else if (car.dx < 0 && car.x < -EDGE) car.x = EDGE;
      // ROUND 13 (W10): wheels spin at road speed — no sliding:
      // angle = distance / radius, so a wheel rolling 10 m at r 0.34
      // turns 10/0.34 rad. (Low tier: pivots are hidden, nothing to spin.)
      if (wheelsSplit && car.wheelPivots) {
        const wSpin = (car.speed * dt) / car.wheelRadius;
        for (const p of car.wheelPivots) p.rotation.x += wSpin;
      }
      car.mesh.position.set(car.x, 0, car.z);
      if (car.kind === 'bike' && car.rider) syncTrafficBikeRider(car.rider, car.mesh); // ROUND 13 (W27 P-RIDER)
    }

    // --- buses: ring-road loop, stops with doors, braking (ROUND 12 W10)
    for (const bus of buses) {
      let desired = bus.cruiseSpeed;
      if (now < bus.stoppedUntil || now < bus.dwellUntil) desired = 0;
      else {
        // Stop approach: ease to a halt at the next stop — but only
        // while the stop is AHEAD (the one behind is the stop just left).
        const stop = BUS_STOPS[bus.nextStop];
        const sdx = stop.x - bus.x, sdz = stop.z - bus.z;
        const stopDist = Math.hypot(sdx, sdz);
        const aheadStop = sdx * bus.dx + sdz * bus.dz;
        if (aheadStop > 0 && stopDist < 30) {
          desired = Math.min(desired, bus.cruiseSpeed * Math.max(0, (stopDist - 2) / 22));
        }
        if (stopDist < 2.5 && aheadStop > 0) {
          bus.dwellUntil = now + 5; // 5 s at the stop, doors open
          bus.nextStop = (bus.nextStop + 1) % BUS_STOPS.length;
          desired = 0;
        }
      }
      // Player / NPC ahead in the heading frame: brake, stop ~4 m short.
      if (player && now >= bus.stoppedUntil && now >= bus.dwellUntil) {
        const relX = player.x - bus.x;
        const relZ = player.z - bus.z;
        const ahead = relX * bus.dx + relZ * bus.dz;
        const lateral = Math.abs(relX * -bus.dz + relZ * bus.dx);
        if (ahead > 0 && ahead < DETECT_RANGE && lateral <= 2.2) {
          desired = Math.min(desired, bus.cruiseSpeed * Math.max(0, Math.min(1, (ahead - STOP_GAP) / 8)));
        }
        desired = Math.min(desired,
          npcDesiredSpeed(bus.x, bus.z, bus.dx, bus.dz, bus.cruiseSpeed, 4.0, 9));
        desired = Math.min(desired, pedYield.forVehicle(bus, pedestrians(), now, { nose: 5 })); // ROUND 13 (W33)
      }
      // Ease speed toward desired (slow pull-off 2.5, firm brake 6).
      // Corner slowing: the bus eases off whenever the route ahead
      // bends away from its heading, so it never takes a corner at
      // full cruise (a bus slows for corners).
      {
        const tp0 = ringRoute[bus.routeIdx];
        const wantRot0 = Math.atan2(tp0.x - bus.x, tp0.z - bus.z);
        let dRot0 = wantRot0 - bus.rotY;
        while (dRot0 > Math.PI) dRot0 -= 2 * Math.PI;
        while (dRot0 < -Math.PI) dRot0 += 2 * Math.PI;
        desired = Math.min(desired,
          bus.cruiseSpeed * THREE.MathUtils.clamp(1 - Math.abs(dRot0), 0.35, 1));
      }
      if (desired < bus.speed) bus.speed = Math.max(desired, bus.speed - 6 * dt);
      else if (desired > bus.speed) bus.speed = Math.min(desired, bus.speed + 2.5 * dt);
      // Pure pursuit: steer toward the next route point, turning at a
      // bus-slow 0.45 rad/s max (a bus never whips round a corner).
      const tp = ringRoute[bus.routeIdx];
      const tdx = tp.x - bus.x, tdz = tp.z - bus.z;
      if (Math.hypot(tdx, tdz) < 5) bus.routeIdx = (bus.routeIdx + 1) % ringRoute.length;
      const wantRot = Math.atan2(tdx, tdz);
      let dRot = wantRot - bus.rotY;
      while (dRot > Math.PI) dRot -= 2 * Math.PI;
      while (dRot < -Math.PI) dRot += 2 * Math.PI;
      bus.rotY += THREE.MathUtils.clamp(dRot, -0.45 * dt, 0.45 * dt);
      bus.dx = Math.sin(bus.rotY); bus.dz = Math.cos(bus.rotY);
      bus.x += bus.dx * bus.speed * dt;
      bus.z += bus.dz * bus.speed * dt;
      bus.mesh.position.set(bus.x, 0, bus.z);
      bus.mesh.rotation.y = bus.rotY;
      // Wheels spin with road speed; doors slide open while dwelling.
      // ROUND 14 (W5): the spin divisor is the bus's own wheel radius
      // (0.45 procedural, 0.52 double-decker, 0.40 minibus) and the door
      // slide is from each bus's own closed centres (the GLB buses'
      // doorways sit at different z than the procedural 3.025/3.775).
      const wSpin = (bus.speed * dt) / (bus.wheelRadius || 0.45);
      for (const w of bus.wheelPivots) w.rotation.x += wSpin;
      const doorTarget = now < bus.dwellUntil ? 1 : 0;
      bus.doorOpen += (doorTarget - bus.doorOpen) * (1 - Math.exp(-2.5 * dt));
      if (Math.abs(doorTarget - bus.doorOpen) < 0.005) bus.doorOpen = doorTarget;
      bus.doorA.position.z = (bus.doorClosedA ?? 3.025) - 0.7 * bus.doorOpen;
      bus.doorB.position.z = (bus.doorClosedB ?? 3.775) + 0.7 * bus.doorOpen;
    }

    // --- tram: shuttle the NS centreline, dwell at stations, turn
    // around at the ends. Movement is toward tram.target; on arrival
    // (within 1.0 m — snapped, so the asymptotic approach can never
    // strand it just short of the station) it dwells, then picks the
    // next stop in the direction of travel (flipping at the ends).
    {
      let tramDesired = tram.cruiseSpeed;
      if (now < tram.stoppedUntil) tramDesired = 0;
      else if (now < tram.dwellUntil) tramDesired = 0;
      else {
        const toTarget = tram.target - tram.z;
        const dist = Math.abs(toTarget);
        // Slow for arrival in the last 6 m so it stops on the mark.
        tramDesired = tram.cruiseSpeed * Math.max(0, Math.min(1, (dist - 0.5) / 6));
        if (dist < 1.0) {
          tram.z = tram.target;
          tram.speed = 0;
          const isEnd = tram.target === -90 || tram.target === 90;
          tram.dwellUntil = now + (isEnd ? 3 : 4);
          if (isEnd) {
            tram.dir *= -1;
            tram.dz = tram.dir;
            tramMesh.rotation.y = tram.dir < 0 ? Math.PI : 0;
          }
          // Next stop in the direction of travel. (ROUND 8 FIX: keep
          // in sync with TRAM_STATIONS — the middle station is z=20,
          // NOT 0, so the tram never dwells on the spawn crossing.)
          const stops = [-90, -60, 20, 60, 90];
          for (const s of stops) {
            if ((s - tram.z) * tram.dir > 0.5) { tram.target = s; break; }
          }
          tramDesired = 0;
        }
      }
      // ROUND 5: the tram brakes for a pedestrian on the tracks (only
      // while it is actually running — not while dwelling / stopped).
      // Stop gap 5 m, detection 10 m (see npcDesiredSpeed).
      if (now >= tram.stoppedUntil && now >= tram.dwellUntil) {
        tramDesired = Math.min(tramDesired,
          npcDesiredSpeed(0, tram.z, 0, tram.dz, tram.cruiseSpeed, 5.0, 10));
        tramDesired = Math.min(tramDesired, pedYield.forVehicle({ x: 0, z: tram.z, dx: 0, dz: tram.dz, cruiseSpeed: tram.cruiseSpeed }, pedestrians(), now, { nose: 3.5 })); // ROUND 13 (W33)
      }
      if (tramDesired < tram.speed) {
        tram.speed = Math.max(tramDesired, tram.speed - BRAKE * dt);
      } else if (tramDesired > tram.speed) {
        tram.speed = Math.min(tramDesired, tram.speed + ACCEL * dt);
      }
      tram.z += tram.dir * tram.speed * dt;
      // ROUND 13 (W10): tram wheels spin at road speed (r 0.3), same
      // no-sliding rule as the cars. (Low tier: pivots hidden.)
      if (wheelsSplit && tram.wheelPivots) {
        const wSpin = (tram.speed * dt) / tram.wheelRadius;
        for (const p of tram.wheelPivots) p.rotation.x += wSpin;
      }
      tramMesh.position.set(0, 0, tram.z);
    }
  }

  // --- player collision (round 2, owner problem 3) -----------------------
  // Each car is a circle of radius 1.6 m (a compromise for a 1.8 x 4.0 m
  // car: generous at the sides, slightly short at nose/tail). If the
  // player circle (radius r, centre px/pz) overlaps, the player is
  // pushed out to the circle edge along the push-out direction and the
  // hit car is stamped to brake to a stop for 1 s (stoppedUntil, on the
  // same sim clock update() advances), so it cannot keep pushing
  // through the player. The coordinator calls this per frame from
  // index.html next to world.resolveCollision, sets the player position
  // to the returned x/z, and calls vehicle.stop() on a hit.
  // Returns { hit, car, x, z } — x/z are the (possibly pushed-out)
  // player position; on a miss they are the input px/pz unchanged.
  const TRAFFIC_RADIUS = 1.6; // default (cars); each entry may carry its own `radius` (bike 1.2)
  // Push-out for one solid circle: null on a miss, else the pushed-out
  // player position. Dead centre (d2 ~ 0) pushes along the solid's rear
  // (away from its nose) so the direction is still defined.
  function circlePush(px, pz, cx, cz, dx, dz, minDist) {
    const ddx = px - cx, ddz = pz - cz;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 >= minDist * minDist) return null;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      return { x: cx + (ddx / d) * minDist, z: cz + (ddz / d) * minDist };
    }
    return { x: cx - dx * minDist, z: cz - dz * minDist };
  }
  function checkPlayerCollision(px, pz, r) {
    for (const car of cars) {
      // R31: semis use the bus-style multi-circle test along their
      // heading (a single circle lets the 7 m nose/tail ghost through).
      if (car.circleOffsets) {
        for (const off of car.circleOffsets) {
          const cx = car.x + car.dx * off, cz = car.z + car.dz * off;
          const hit = circlePush(px, pz, cx, cz, car.dx, car.dz, 2.0 + r);
          if (hit) {
            car.stoppedUntil = now + 1;
            return { hit: true, car, x: hit.x, z: hit.z };
          }
        }
        continue;
      }
      const minDist = (car.radius || TRAFFIC_RADIUS) + r;
      const hit = circlePush(px, pz, car.x, car.z, car.dx, car.dz, minDist);
      if (hit) {
        car.stoppedUntil = now + 1;
        return { hit: true, car, x: hit.x, z: hit.z };
      }
    }
    // Buses (ROUND 12 W10): three circles along the heading (0, ±3.3 m),
    // r 2.0 m — a 10 m bus is long; two circles left the exact centre
    // uncovered (2.5 m from each circle > r 2.0). ROUND 14 (W5): the
    // GLB buses carry their own offsets (double-decker ±4 m, minibus
    // ±2 m) so the circles match the body length.
    for (const bus of buses) {
      for (const off of (bus.circleOffsets || [3.3, 0, -3.3])) {
        const cx = bus.x + bus.dx * off;
        const cz = bus.z + bus.dz * off;
        const hit = circlePush(px, pz, cx, cz, bus.dx, bus.dz, 2.0 + r);
        if (hit) {
          bus.stoppedUntil = now + 1;
          return { hit: true, car: bus, x: hit.x, z: hit.z };
        }
      }
    }
    // Tram: two circles (front + rear) along its heading, same radius.
    // The tram is 7 m long, circles at +/-2 m cover -3.6..+3.6 m.
    // A hit stamps the tram stopped for 1 s, like a car.
    const tramMinDist = TRAFFIC_RADIUS + r;
    for (const off of [2, -2]) {
      const cx = tram.x + tram.dx * off;
      const cz = tram.z + tram.dz * off;
      const hit = circlePush(px, pz, cx, cz, tram.dx, tram.dz, tramMinDist);
      if (hit) {
        tram.stoppedUntil = now + 1;
        return { hit: true, car: tram, x: hit.x, z: hit.z };
      }
    }
    return { hit: false, car: null, x: px, z: pz };
  }

  return { update, setPlayerPosition, setPedestrians, setWheelDetail,
    getWheelsSplit: () => wheelsSplit, // ROUND 13 (W10): harness/debug
    // ROUND 14 (W5): resolves when every traffic bake has settled
    // (resolved or failed-and-stayed-procedural); the harness awaits it
    // before counting baked cars. The browser never awaits it.
    bakedPromise: Promise.allSettled(_bakedJobs),
    cars, checkPlayerCollision, tram, buses, busRoutes, colliders: shelterColliders };
}
