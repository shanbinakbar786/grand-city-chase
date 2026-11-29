// ============================================================================
// Grand City Chase — MOVING TRAFFIC (Worker F)
// ----------------------------------------------------------------------------
// createTraffic(ctx) — 6 moving traffic cars on the two avenues.
//
// v1, deliberately small and self-contained:
//   - 6 cars, each ONE merged mesh (body + hood + roof + 4 wheels merged
//     at build into a single geometry with per-part vertex colours, one
//     shared MeshStandardMaterial) — 1 draw call per car, 6 total.
//   - Same look/proportions as the parked cars in modules/city-parked.js
//     (body 1.8 x 0.55 x 4.0, sloped hood at the nose, dark-glass roof
//     top, 4 wheels r 0.34) and colours from the same parked palette —
//     no new car style invented.
//   - Right-hand traffic. NS avenue: northbound lane x = +2.5 (drives
//     toward -z, the Village), southbound lane x = -2.5 (toward +z, the
//     Beach). EW avenue: eastbound lane z = +2.5 (toward +x, the Mall),
//     westbound lane z = -2.5 (toward -x, the Bazaar).
//     2 NS northbound + 2 NS southbound + 1 EW eastbound + 1 EW westbound.
//   - Speed 30-45 km/h, steady, slight per-car variation.
//   - Loop: a car reaching the map edge (+/-190) teleports back to the
//     far start of its lane. Start positions are staggered so cars in
//     the same lane never overlap; cars do NOT avoid each other (lanes
//     are separate).
//   - Player-aware braking: setPlayerPosition(x, z) tells the cars where
//     the player is. If the player is in the same lane and ahead of a
//     car, the car brakes and stops ~4 m (centre to player) behind them
//     — it never drives through the player — and resumes when the lane
//     clears. No other collision handling.
//   - KNOWN LIMITATION (v1, stated plainly): cars IGNORE traffic
//     lights. Worker B's roads module owns the cycling red/amber/green
//     lights; the coordinator wires them in world.js. These cars do not
//     stop at lights and must not be presented as doing so.
//   - Parked-car clearance (verified against city-parked.js): parked
//     rows sit on the shoulders at x/z = +/-10 (and the mall lot /
//     village lanes, all off the avenues), while traffic lanes run at
//     x/z = +/-2.5 with a car half-width of 0.9 m — a ~6.6 m gap, so no
//     lane point ever meets a parked car. No lane offset was needed.
//   - All cars stay inside +/-195 (lanes run to +/-190, car half-length
//     2.0 m => +/-192 max). Lanes cross crosswalks along their length —
//     that is correct, as real traffic does.
//
// Exports: createTraffic(ctx) -> { update(dt), setPlayerPosition(x, z),
//   cars } — `cars` is exposed for the harness/coordinator to inspect
//   (each car: { mesh, lane, x, z, speed, cruiseSpeed }). ctx needs only
//   THREE + group (the frozen interface from CITY-PLAN.md §4); nothing
//   else is touched. This file imports nothing.
// ============================================================================

/**
 * Build the moving-traffic system.
 * @param {Object} ctx — the frozen world-build context (THREE, group)
 * @returns {{ update: function(number): void,
 *             setPlayerPosition: function(number, number): void,
 *             cars: Array }}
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
    // Roof top, dark glass: 1.5 x 0.45 x 1.9 at (0, 0.95, -0.2).
    parts.push(part(new THREE.BoxGeometry(1.5, 0.45, 1.9), GLASS, xlate(0, 0.95, -0.2)));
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
  const EDGE = 190;
  const specs = [
    // NS northbound (x = +2.5, toward -z / Village), nose -z => rotY PI.
    { lane: 'NS-north', x: 2.5, z: 120, dx: 0, dz: -1, rotY: Math.PI, paint: 0xc40000, cruiseKmh: 41 },
    { lane: 'NS-north', x: 2.5, z: -40, dx: 0, dz: -1, rotY: Math.PI, paint: 0x1a5cff, cruiseKmh: 32 },
    // NS southbound (x = -2.5, toward +z / Beach), nose +z => rotY 0.
    { lane: 'NS-south', x: -2.5, z: -120, dx: 0, dz: 1, rotY: 0, paint: 0xffc400, cruiseKmh: 43 },
    { lane: 'NS-south', x: -2.5, z: 30, dx: 0, dz: 1, rotY: 0, paint: 0x00e5ff, cruiseKmh: 31 },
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
      mesh, lane: s.lane, paint: s.paint,
      x: s.x, z: s.z, dx: s.dx, dz: s.dz, rotY: s.rotY,
      cruiseSpeed, speed: cruiseSpeed,
    };
  });

  // --- player position (null until the coordinator reports it) ------------
  let player = null;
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

  function update(dt) {
    if (!dt || dt <= 0) return;
    if (dt > 0.05) dt = 0.05; // clamp a hitch so cars never jump
    for (const car of cars) {
      let desired = car.cruiseSpeed;
      if (player) {
        const relX = player.x - car.x;
        const relZ = player.z - car.z;
        const ahead = relX * car.dx + relZ * car.dz;
        const lateral = Math.abs(relX * -car.dz + relZ * car.dx);
        if (ahead > 0 && ahead < DETECT_RANGE && lateral <= LANE_HALF_WIDTH) {
          desired = car.cruiseSpeed * Math.max(0, Math.min(1, (ahead - STOP_GAP) / 8));
        }
      }
      if (desired < car.speed) {
        car.speed = Math.max(desired, car.speed - BRAKE * dt);
      } else if (desired > car.speed) {
        car.speed = Math.min(desired, car.speed + ACCEL * dt);
      }
      car.x += car.dx * car.speed * dt;
      car.z += car.dz * car.speed * dt;
      // Loop at the map edge: teleport back to the far start of the lane.
      if (car.dz < 0 && car.z < -EDGE) car.z = EDGE;
      else if (car.dz > 0 && car.z > EDGE) car.z = -EDGE;
      else if (car.dx > 0 && car.x > EDGE) car.x = -EDGE;
      else if (car.dx < 0 && car.x < -EDGE) car.x = EDGE;
      car.mesh.position.set(car.x, 0, car.z);
    }
  }

  return { update, setPlayerPosition, cars };
}
