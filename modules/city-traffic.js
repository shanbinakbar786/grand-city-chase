import { getLiveNPCs } from './city-people.js';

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
// Exports: createTraffic(ctx) -> { update, setPlayerPosition, setPedestrians,
//   checkPlayerCollision, cars, tram, colliders } — `cars` and
//   `tram` are exposed for the harness/coordinator to inspect (each car:
//   { mesh, lane, kind ('car'|'bike'), radius, x, z, speed, cruiseSpeed, stoppedUntil }; tram:
//   { mesh, x, z, dir, speed, target, dwellUntil, stoppedUntil }).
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
export function createTraffic(ctx) {
  const { THREE, group } = ctx;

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

  // --- one shared paint material (vertex colours carry the per-car paint)
  const trafficMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.35, metalness: 0.6,
  });

  const TYRE = 0x0c0c10;   // parked palette: tyre black
  const GLASS = 0x11151c;  // dark glass

  // Build one car mesh: body + sloped hood + dark-glass roof + 4 wheels,
  // merged into a single geometry. Local forward is +z (nose south),
  // matching the parked cars (rotY 0 = nose +z).
  function buildCarMesh(paintHex) {
    const parts = [];
    // Body 1.8 x 0.55 x 4.0, centre y 0.5.
    parts.push(part(new THREE.BoxGeometry(1.8, 0.55, 4.0), paintHex, xlate(0, 0.5, 0)));
    // Sloped hood at the nose: 1.6 x 0.08 x 0.9 at (0, 0.72, 1.6), tilted -0.21.
    parts.push(part(new THREE.BoxGeometry(1.6, 0.08, 0.9), paintHex, tiltX(-0.21, 0, 0.72, 1.6)));
    // Roof top, dark glass: 1.4 x 0.32 x 1.7 at (0, 0.93, -0.2).
    // ROUND 10 (W6): shorter glasshouse + a body-coloured roof panel
    // over it (same fix as the drivable + parked cars) — the tall
    // black glass box was the "black box cabin" read from the street.
    parts.push(part(new THREE.BoxGeometry(1.4, 0.32, 1.7), GLASS, xlate(0, 0.93, -0.2)));
    parts.push(part(new THREE.BoxGeometry(1.45, 0.08, 1.8), paintHex, xlate(0, 1.13, -0.2)));
    // Headlight bar (front, pale) + taillight bar (rear, red) — one wide
    // box each, merged into the car (round-2 detail, 24 tris per car).
    parts.push(part(new THREE.BoxGeometry(1.5, 0.12, 0.06), 0xfff6c8, xlate(0, 0.52, 2.02)));
    parts.push(part(new THREE.BoxGeometry(1.5, 0.12, 0.06), 0xff2020, xlate(0, 0.55, -2.02)));
    // 4 wheels r 0.34 at x +/-0.85, z +/-1.4, y 0.34; cylinder axis
    // rotated to X (axle direction).
    for (const [wx, wz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
      const m = new THREE.Matrix4().makeTranslation(wx, 0.34, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      parts.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 12), TYRE, m));
    }
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }

  // --- car specs ----------------------------------------------------------
  // lane: 'NS' | 'EW'. dir: unit driving direction. rotY: nose heading
  // (local +z rotated to the driving direction). cruiseKmh: 30-45.
  // Start positions staggered per lane so same-lane cars never overlap.
  const EDGE = 425; // ROUND 8: traffic lanes run to the new +/-430 edge (was 210);
  const specs = [
    // NS northbound (x = +2.5, toward -z / Village), nose -z => rotY PI.
    { lane: 'NS-north', x: 2.5, z: 120, dx: 0, dz: -1, rotY: Math.PI, paint: 0xc40000, cruiseKmh: 41 },
    { lane: 'NS-north', x: 2.5, z: -40, dx: 0, dz: -1, rotY: Math.PI, paint: 0x1a5cff, cruiseKmh: 32 },
    { lane: 'NS-north', x: 2.5, z: -260, dx: 0, dz: -1, rotY: Math.PI, paint: 0xe8e8e8, cruiseKmh: 36 }, // ROUND 8: 7th car
    // NS southbound (x = -2.5, toward +z / Beach), nose +z => rotY 0.
    { lane: 'NS-south', x: -2.5, z: -120, dx: 0, dz: 1, rotY: 0, paint: 0xffc400, cruiseKmh: 43 },
    { lane: 'NS-south', x: -2.5, z: 30, dx: 0, dz: 1, rotY: 0, paint: 0x00e5ff, cruiseKmh: 31 },
    { lane: 'NS-south', x: -2.5, z: 260, dx: 0, dz: 1, rotY: 0, paint: 0x7a4a21, cruiseKmh: 39 }, // ROUND 8: 8th car
    // EW eastbound (z = +2.5, toward +x / Mall), nose +x => rotY PI/2.
    { lane: 'EW-east', x: -80, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2, paint: 0xff2d95, cruiseKmh: 38 },
    // EW westbound (z = -2.5, toward -x / Bazaar), nose -x => rotY -PI/2.
    { lane: 'EW-west', x: 60, z: -2.5, dx: -1, dz: 0, rotY: -Math.PI / 2, paint: 0x21e04c, cruiseKmh: 34 },
  ];

  const cars = specs.map((s) => {
    const mesh = buildCarMesh(s.paint);
    mesh.rotation.y = s.rotY;
    mesh.position.set(s.x, 0, s.z);
    group.add(mesh);
    const cruiseSpeed = s.cruiseKmh / 3.6; // km/h -> m/s
    return {
      mesh, lane: s.lane, paint: s.paint, kind: 'car', radius: 1.6,
      x: s.x, z: s.z, dx: s.dx, dz: s.dz, rotY: s.rotY,
      cruiseSpeed, speed: cruiseSpeed,
      stoppedUntil: 0, // sim-seconds; car brakes to a stop while now < this
    };
  });

  // --- traffic motorcycle (ROUND 8) --------------------------------------
  // One bike + seated rider on the EW eastbound lane, faster than the
  // cars (50 km/h). Same merged-mesh pattern (one material, vertex
  // colours), same lane/braking/collision code path as the cars — it
  // IS an entry in `cars` (kind 'bike', radius 1.2 m). Local forward
  // is +z (nose south), same as the cars.
  function buildBikeMesh() {
    const parts = [];
    const FRAME = 0x22242c, TANK = 0xc40000, RIDER_JACKET = 0x1a3a5c,
      RIDER_SKIN = 0xc98e6a, HELMET = 0xf2f2f2, DENIM = 0x2a4a6a;
    // Two wheels r 0.34 at z +/-0.85, y 0.34; cylinder axis to X.
    for (const wz of [0.85, -0.85]) {
      const m = new THREE.Matrix4().makeTranslation(0, 0.34, wz)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      parts.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12), TYRE, m));
    }
    // Frame spine + tank + seat + handlebar + headlight.
    parts.push(part(new THREE.BoxGeometry(0.1, 0.1, 1.7), FRAME, xlate(0, 0.72, 0)));
    parts.push(part(new THREE.BoxGeometry(0.34, 0.22, 0.5), TANK, xlate(0, 0.86, 0.25)));
    parts.push(part(new THREE.BoxGeometry(0.3, 0.09, 0.5), 0x111111, xlate(0, 0.82, -0.45)));
    parts.push(part(new THREE.BoxGeometry(0.62, 0.06, 0.06), FRAME, xlate(0, 1.02, 0.78)));
    parts.push(part(new THREE.BoxGeometry(0.2, 0.12, 0.06), 0xfff6c8, xlate(0, 0.78, 0.92)));
    parts.push(part(new THREE.BoxGeometry(0.2, 0.1, 0.06), 0xff2020, xlate(0, 0.72, -0.92)));
    // Rider, seated and leaning forward to the bars: legs bent to the
    // pegs, torso forward, arms to the grips, helmeted head.
    const legL = new THREE.Matrix4().makeTranslation(-0.14, 0.62, 0.05)
      .multiply(new THREE.Matrix4().makeRotationX(0.9));
    parts.push(part(new THREE.BoxGeometry(0.13, 0.55, 0.13), DENIM, legL));
    const legR = new THREE.Matrix4().makeTranslation(0.14, 0.62, 0.05)
      .multiply(new THREE.Matrix4().makeRotationX(0.9));
    parts.push(part(new THREE.BoxGeometry(0.13, 0.55, 0.13), DENIM, legR));
    const torso = new THREE.Matrix4().makeTranslation(0, 1.08, -0.28)
      .multiply(new THREE.Matrix4().makeRotationX(0.55));
    parts.push(part(new THREE.BoxGeometry(0.42, 0.55, 0.24), RIDER_JACKET, torso));
    for (const ax of [-0.2, 0.2]) {
      const arm = new THREE.Matrix4().makeTranslation(ax, 1.12, 0.42)
        .multiply(new THREE.Matrix4().makeRotationX(1.0));
      parts.push(part(new THREE.BoxGeometry(0.09, 0.5, 0.09), RIDER_JACKET, arm));
      parts.push(part(new THREE.SphereGeometry(0.05, 6, 5), RIDER_SKIN, xlate(ax, 1.02, 0.72)));
    }
    parts.push(part(new THREE.SphereGeometry(0.14, 10, 8), HELMET, xlate(0, 1.42, -0.05)));
    const geo = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, trafficMat);
    mesh.castShadow = true;
    return mesh;
  }
  {
    const bikeMesh = buildBikeMesh();
    bikeMesh.rotation.y = Math.PI / 2; // nose +x (EW eastbound)
    bikeMesh.position.set(-260, 0, 2.5);
    group.add(bikeMesh);
    cars.push({
      mesh: bikeMesh, lane: 'EW-east', paint: 0xc40000, kind: 'bike', radius: 1.2,
      x: -260, z: 2.5, dx: 1, dz: 0, rotY: Math.PI / 2,
      cruiseSpeed: 50 / 3.6, speed: 50 / 3.6, stoppedUntil: 0,
    });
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
  function buildTramMesh() {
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
  const tramMesh = buildTramMesh();
  tramMesh.position.set(0, 0, 20);
  group.add(tramMesh);
  // Tram state: starts at Central station (z=20), heading north (dir -1).
  // dir: -1 north (toward -z), +1 south. rotY: PI = nose -z, 0 = nose +z.
  const tram = {
    mesh: tramMesh, x: 0, z: 20, dir: -1, dx: 0, dz: -1,
    cruiseSpeed: TRAM_CRUISE, speed: 0,
    dwellUntil: 0, stoppedUntil: 0, target: -60, // next station z
  };
  tramMesh.rotation.y = Math.PI;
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

  function update(dt) {
    if (!dt || dt <= 0) return;
    if (dt > 0.05) dt = 0.05; // clamp a hitch so cars never jump
    now += dt;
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
        if (ahead > 0 && ahead < DETECT_RANGE && lateral <= LANE_HALF_WIDTH) {
          desired = car.cruiseSpeed * Math.max(0, Math.min(1, (ahead - STOP_GAP) / 8));
        }
      }
      // ROUND 5: NEVER drive through a pedestrian — brake for any NPC
      // ahead in this lane (min with the player braking above, and
      // never overriding the 1 s collision stop).
      if (now >= car.stoppedUntil) {
        desired = Math.min(desired,
          npcDesiredSpeed(car.x, car.z, car.dx, car.dz, car.cruiseSpeed));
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
      car.x += car.dx * car.speed * dt;
      car.z += car.dz * car.speed * dt;
      // ROUND 9 (W): NS cars NEVER enter the sea. A southbound car
      // turns around at the beach (z 158, just before the water at
      // 165) onto the northbound lane, and a northbound car turns at
      // the north end (z -425) onto the southbound lane — the avenues
      // are a loop, not a teleport through the water (the old code
      // teleported a northbound car to z +425, south of the sea, so it
      // drove back north straight through the water and the far-shore
      // buildings). EW cars still teleport at the map edge (land at
      // both ends). NOTE: a U-turning car joins the opposite lane at
      // the same speed — like every other car pair here, two cars in
      // one lane never avoid each other, so a U-turn can briefly
      // overlap a car already in that lane (same pre-existing
      // limitation as same-lane following).
      if (car.lane.startsWith('NS')) {
        if (car.dz > 0 && car.z > 158) {
          car.z = 158; car.x = 2.5; car.dx = 0; car.dz = -1;
          car.rotY = Math.PI; car.mesh.rotation.y = Math.PI; car.lane = 'NS-north';
        } else if (car.dz < 0 && car.z < -EDGE) {
          car.z = -EDGE; car.x = -2.5; car.dx = 0; car.dz = 1;
          car.rotY = 0; car.mesh.rotation.y = 0; car.lane = 'NS-south';
        }
      } else if (car.dx > 0 && car.x > EDGE) car.x = -EDGE;
      else if (car.dx < 0 && car.x < -EDGE) car.x = EDGE;
      car.mesh.position.set(car.x, 0, car.z);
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
      }
      if (tramDesired < tram.speed) {
        tram.speed = Math.max(tramDesired, tram.speed - BRAKE * dt);
      } else if (tramDesired > tram.speed) {
        tram.speed = Math.min(tramDesired, tram.speed + ACCEL * dt);
      }
      tram.z += tram.dir * tram.speed * dt;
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
      const minDist = (car.radius || TRAFFIC_RADIUS) + r;
      const hit = circlePush(px, pz, car.x, car.z, car.dx, car.dz, minDist);
      if (hit) {
        car.stoppedUntil = now + 1;
        return { hit: true, car, x: hit.x, z: hit.z };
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

  return { update, setPlayerPosition, setPedestrians, cars, checkPlayerCollision, tram, colliders: shelterColliders };
}
