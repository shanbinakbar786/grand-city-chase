// ============================================================================
// Grand City Chase — SPECIAL VEHICLES (Round 13, W20)
// ----------------------------------------------------------------------------
// Tractor (drivable farm vehicle) + Crane Truck (drivable, ANIMATED crane
// arm) + their home: a small farm patch ("GREEN FARM") south of City Park.
//
// Own designs — no brands, no copied parts, no logos. Procedural builders
// to the 3D realism bar (NOT boxy shortcuts): the tractor has big treaded
// rear wheels + small front wheels, sloped hood, grille slats, round
// headlights, exhaust stack with rain cap, a glazed cab with seat and
// steering wheel, curved rear fenders and a rear 3-point hitch; the crane
// truck has a proper cab, flatbed, outriggers and a sectional telescopic
// crane boom with a hook on a cable that stays vertical.
//
// W0's manifest (r13-w0-notes.md) lists NO tractor and NO crane-truck GLB
// (its backup/ has tipper/dump/box trucks only), so these procedural
// models are the real models, not placeholders — if W0 later delivers
// GLBs, vehicles.js registerVehicleGLB can swap them in and these builders
// stay as the fallback (same pattern as the W1 helicopter/bicycle).
//
// Public API (ES module, Three.js r160 via import map 'three'):
//   buildFarm(ctx) -> { colliders, tris, meshes, farm }
//     ctx is the world.js build context (bucketAdd, xform, boxGeo, addSign,
//     mats, THREE). Static geometry goes in the merge buckets; the farm
//     sign goes through ctx.addSign. No new lights.
//   buildTractor(mats) / buildCraneTruck(mats)
//     mats: { bodyMat, glassMat, darkMat } — same shape buildCarMeshes
//     receives in vehicles.js. Returns the buildCarMeshes shape:
//     { group, wheels, frontPivots, wheelRadius, beam, crane? } plus
//     group.userData.wheelPivots / lightMats / steerWheelSpin, so
//     vehicles.js createVehicle() can drive either model unchanged
//     (see PATCH SPECS at the bottom of this file).
//   createSpecialVehicle(scene, { model, color, bounds })
//     Drivable wrapper (harness + standalone use) mirroring the
//     vehicles.js ground-vehicle physics: throttle-target mapping,
//     steer curve (dead-zone + square + speed damping), per-model
//     handling, reverse cap, drag, bounds bounce, wheel spin, front
//     steer, suspension bob. Crane-truck vehicles also expose
//     setCranePose / getCraneState, and update(dt, input) accepts
//     input.crane = { slew, luff, extend, hook } (-1..1 rates).
//   TRACTOR_STATS / CRANE_TRUCK_STATS / TRACTOR_HANDLING /
//   CRANE_TRUCK_HANDLING / TRACTOR_SPOT / CRANE_TRUCK_SPOT /
//   FARM_RECT / FARM — data the vehicles.js + world.js + index.html
//   patch specs copy verbatim (same values, same shape as the
//   VEHICLE_STATS / VEHICLE_HANDLING / HELI_PAD tables in vehicles.js).
//
// SITES (verified CLEAR against the real world colliders — createWorld,
// 1315 colliders, probe /tmp/probe-w20-farm.mjs, 2 Dec 2026):
//   FARM field x156..194, z-235..-205 (38x30), directly south of City
//     Park (x155..195, z-285..-245), 6 m west of the cricket west wall
//     (x201), flat (terrainHeight 0 — NOT on Grand Peak, x312..425).
//     The only nearby collider sits at (177.6..178.4, -200.4..-199.6),
//     4.6 m south of the field's south edge.
//   TRACTOR_SPOT (168,-220.1) — in the gap between crop rows 4 and 5,
//     nose east along the rows. CRANE_TRUCK_SPOT (188,-201) — on the
//     concrete yard pad just south of the field, nose west.
// ============================================================================

import * as THREE from 'three';

/* ================= Sites + stats (patch-spec source of truth) ============ */

// Farm field rectangle (flat ground, clear of roads/buildings/park/cricket).
export const FARM_RECT = { minX: 156, maxX: 194, minZ: -235, maxZ: -205 };
export const FARM = {
  center: [175, -220],
  gate: { x: 175, z: -235, gapX: [172, 178] }, // north gate faces City Park
  field: FARM_RECT,
  tractorSpot: { x: 168, z: -220.1, rotY: Math.PI / 2 },
  craneSpot: { x: 188, z: -201, rotY: -Math.PI / 2 },
  yardPad: { x: 188, z: -200.5, w: 12, d: 7 },
};
// Verified-clear spawn spots (probe vs 1315 world colliders, 2 Dec 2026).
export const TRACTOR_SPOT = { x: 168, z: -220.1, rotY: Math.PI / 2 };
export const CRANE_TRUCK_SPOT = { x: 188, z: -201, rotY: -Math.PI / 2 };

// Tractor: SLOW, HIGH-TORQUE. Top speed only 45 km/h, but accel 12 —
// the strongest low-speed pull of any ground vehicle (0-20 km/h
// quicker than the crane truck): a tractor pulls, it does not race.
// Free — parked at its farm, like the bus/rickshaw (NOT a shop car).
export const TRACTOR_STATS = {
  name: 'Farm Tractor', model: 'tractor',
  color: 0x2a7a2a, // farm green (own colour, no brand)
  topSpeed: 45, accel: 12, handling: 0.5, price: 0,
};
// Crane truck: heavy, slow-turning, 80 km/h top. Free — farm yard.
export const CRANE_TRUCK_STATS = {
  name: 'Crane Truck', model: 'craneTruck',
  color: 0xff8c00, // safety orange
  topSpeed: 80, accel: 6, handling: 0.35, price: 0,
};
// Per-model handling (same shape as VEHICLE_HANDLING in vehicles.js):
// the tractor turns slower than a car but steers easily at field speed;
// the crane truck is the heaviest-steering road vehicle in the game.
export const TRACTOR_HANDLING = {
  turnScale: 0.7, capScale: 0.7, steerEase: 4.0, suspension: 0.05, steerWheelMax: 1.1,
};
export const CRANE_TRUCK_HANDLING = {
  turnScale: 0.6, capScale: 0.6, steerEase: 3.5, suspension: 0.04, steerWheelMax: 1.1,
};
// Crane arm limits (radians / metres). Slew ±150 deg, luff 15..75 deg,
// telescope 0..1.6 m out, hook cable 0.4..3.2 m below the boom tip.
export const CRANE_LIMITS = {
  slewMin: -2.62, slewMax: 2.62,
  luffMin: 0.26, luffMax: 1.31,
  extendMin: 0, extendMax: 1.6,
  cableMin: 0.4, cableMax: 3.2,
};
// Crane control rates (per second at full input).
export const CRANE_RATES = { slew: 0.9, luff: 0.5, extend: 0.8, cable: 1.0 };

// Headlight lens colours (same values as vehicles.js HEAD_ON/HEAD_OFF).
export const HEAD_ON = 0xfff6c8, HEAD_OFF = 0x555548;
export const TAIL_ON = 0xff2020, TAIL_OFF = 0x4a0d0d;

/* ================= Shared local builders (three only) =================== */

function _std(color, roughness = 0.7, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Treaded wheel: tyre cylinder (axis X) + tread blocks around the rim +
// coloured rim + hub + lug bolts. pivot = steering/axle group (a direct
// child of the vehicle group — vehicles.js excludes wheel pivots from
// the suspension bodyGroup); spinner = the part that rotates with road
// speed (rotation.x, the axle axis). Returns { pivot, spinner }.
function makeTreadWheel(radius, width, treadCount, rimColor) {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.add(spinner);
  const tyreMat = _std(0x141416, 0.95, 0);
  const rimMat = _std(rimColor, 0.4, 0.6);
  const steelMat = _std(0x8a8a92, 0.35, 0.8);
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tyreMat);
  tyre.rotation.z = Math.PI / 2; // cylinder axis Y -> X (the axle)
  tyre.castShadow = true;
  spinner.add(tyre);
  // Tread blocks: chevron-ish lugs around the tyre (never a smooth disc).
  const lugGeo = new THREE.BoxGeometry(width + 0.05, 0.07, radius * 0.28);
  for (let i = 0; i < treadCount; i++) {
    const a = (i / treadCount) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeo, tyreMat);
    lug.position.set(0, Math.cos(a) * (radius + 0.01), Math.sin(a) * (radius + 0.01));
    lug.rotation.x = a;
    // Alternate lugs angle slightly, like a real tractor chevron tread.
    lug.rotation.y = (i % 2 === 0 ? 0.35 : -0.35);
    lug.castShadow = true;
    spinner.add(lug);
  }
  const rimR = radius * 0.55;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, width + 0.04, 14), rimMat);
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  spinner.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.35, rimR * 0.35, width + 0.12, 8), steelMat);
  hub.rotation.z = Math.PI / 2;
  spinner.add(hub);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, width + 0.14, 6), steelMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, Math.cos(a) * rimR * 0.62, Math.sin(a) * rimR * 0.62);
    spinner.add(bolt);
  }
  return { pivot, spinner };
}

// Road wheel (crane truck): smooth-ish tyre + rim + hub, no field lugs.
function makeRoadWheel(radius, width, rimColor) {
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.add(spinner);
  const tyreMat = _std(0x141416, 0.9, 0);
  const rimMat = _std(rimColor, 0.35, 0.7);
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 18), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  spinner.add(tyre);
  // Sidewall ring so the tyre reads as rubber, not a black disc.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, 0.03, 6, 20), _std(0x2a2a2e, 0.9, 0));
  ring.rotation.y = Math.PI / 2;
  spinner.add(ring);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.04, 12), rimMat);
  rim.rotation.z = Math.PI / 2;
  rim.castShadow = true;
  spinner.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.1, 8), _std(0x8a8a92, 0.35, 0.8));
  hub.rotation.z = Math.PI / 2;
  spinner.add(hub);
  return { pivot, spinner };
}

// Cylinder tube between two points (frame members, exhaust, linkages).
const _up = new THREE.Vector3(0, 1, 0);
function tube(parent, a, b, r, mat, seg = 8) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(va).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(_up, dir.normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}

/* ================= FARM (buildFarm — world ctx pattern) =================
   Field x156..194, z-235..-205: soil slab + 8 crop rows (ridge + green
   crop strip + tuft cones) + wooden post-and-rail fence with a north
   gate (x172..178, faces the park) + GREEN FARM sign + dirt path to the
   park + hay bales + scarecrow + concrete yard pad for the crane truck.
   Static bucketed geometry (like buildLeisure); colliders for the fence
   runs, bales and scarecrow only — the field itself is drivable (the
   tractor drives ON the field; crop rows are low enough to drive over
   visually, same as the park flower beds). */
const FARM_ROW_Z = [];
for (let i = 0; i < 8; i++) FARM_ROW_Z.push(-232 + i * 3.4); // -232 .. -208.2
export function buildFarm(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();
  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketMats.add(mat);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2;
    separateMeshes++;
  }

  const soilMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 1 });
  const ridgeMat = new T.MeshStandardMaterial({ color: 0x54371e, roughness: 1 });
  const cropMat = new T.MeshStandardMaterial({ color: 0x3f8f2f, roughness: 0.9 });
  const cropMat2 = new T.MeshStandardMaterial({ color: 0x55a83a, roughness: 0.9 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x7a5a34, roughness: 0.9 });
  const dirtMat = new T.MeshStandardMaterial({ color: 0x9a7a52, roughness: 1 });
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const hayMat = new T.MeshStandardMaterial({ color: 0xd8b858, roughness: 1 });
  const strawMat = new T.MeshStandardMaterial({ color: 0xe8d28a, roughness: 1 });
  const shirtMat = new T.MeshStandardMaterial({ color: 0xc02020, roughness: 0.9 });
  const tuftGeo = new T.ConeGeometry(0.22, 0.55, 6);

  // Soil slab (the field) + dirt path north to the park hedge.
  add(soilMat, boxGeo, xform(175, 0.06, -220, 0, 38, 0.12, 30), { receiveShadow: true });
  add(dirtMat, boxGeo, xform(175, 0.03, -239.75, 0, 4, 0.06, 9.5), { receiveShadow: true });
  // Concrete yard pad for the crane truck (south of the field).
  add(concreteMat, boxGeo, xform(188, 0.05, -200.5, 0, 12, 0.1, 7), { receiveShadow: true });

  // Crop rows: ridge + green crop strip + tuft cones (run along x).
  for (let i = 0; i < 8; i++) {
    const z = FARM_ROW_Z[i];
    add(ridgeMat, boxGeo, xform(175, 0.2, z, 0, 36, 0.3, 1.8), { receiveShadow: true });
    add(i % 2 === 0 ? cropMat : cropMat2, boxGeo,
      xform(175, 0.42, z, 0, 36, 0.22, 1.2), { receiveShadow: true });
    for (let x = 159; x <= 191; x += 4) {
      add(i % 2 === 0 ? cropMat : cropMat2, tuftGeo, xform(x, 0.75, z + ((x / 4) % 2 === 0 ? 0.3 : -0.3), 0, 1, 1, 1), { castShadow: true });
    }
  }

  // Wooden fence: posts every ~3 m + 2 rails per run. Gate gap on the
  // north run (x172..178) facing the park; the other three runs are solid.
  const postGeo = boxGeo;
  function fenceRun(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const n = Math.max(2, Math.round(len / 3));
    const horiz = Math.abs(dz) < 0.01;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      add(woodMat, postGeo, xform(x0 + dx * t, 0.6, z0 + dz * t, 0, 0.18, 1.2, 0.18), { castShadow: true });
    }
    for (const ry of [0.45, 0.9]) {
      if (horiz) add(woodMat, boxGeo, xform((x0 + x1) / 2, ry, z0, 0, len, 0.12, 0.08), { castShadow: true });
      else add(woodMat, boxGeo, xform(x0, ry, (z0 + z1) / 2, 0, 0.08, 0.12, len), { castShadow: true });
    }
    // Collider: thin AABB along the run (0.3 thick).
    if (horiz) addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.15, z0 + 0.15);
    else addCol(x0 - 0.15, x0 + 0.15, Math.min(z0, z1), Math.max(z0, z1));
  }
  fenceRun(156, -235, 172, -235); // north, west of gate
  fenceRun(178, -235, 194, -235); // north, east of gate
  fenceRun(156, -205, 194, -205); // south
  fenceRun(156, -235, 156, -205); // west
  fenceRun(194, -235, 194, -205); // east
  // Gate posts (taller, with caps) at the gap ends.
  for (const gx of [172, 178]) {
    add(woodMat, boxGeo, xform(gx, 0.8, -235, 0, 0.25, 1.6, 0.25), { castShadow: true });
    addCol(gx - 0.15, gx + 0.15, -235.15, -234.85);
  }

  // 'GREEN FARM' sign over the gate, facing north toward the park.
  // (rotY PI = faces -z, like the shop signs facing the avenue.)
  add(woodMat, boxGeo, xform(175, 2.7, -235, 0, 7, 0.5, 0.25), { castShadow: true });
  sign('GREEN FARM', '#7dff5e', 175, 2.7, -235.2, Math.PI, 6.5, 'FRESH CROPS • تازہ فصل');

  // Hay bales along the south headland (clear of the crop rows).
  const baleGeo = new T.CylinderGeometry(0.7, 0.7, 1.4, 10);
  for (const [bx, bz] of [[160, -206.8], [162.5, -206.8], [190, -206.8]]) {
    add(hayMat, baleGeo, xform(bx, 0.7, bz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    addCol(bx - 0.75, bx + 0.75, bz - 0.75, bz + 0.75);
  }
  // Scarecrow in the SW corner (post + crossbar + shirt + straw hat).
  add(woodMat, boxGeo, xform(158, 0.9, -206.5, 0, 0.15, 1.8, 0.15), { castShadow: true });
  add(woodMat, boxGeo, xform(158, 1.35, -206.5, 0, 1.2, 0.12, 0.12), { castShadow: true });
  add(shirtMat, boxGeo, xform(158, 1.3, -206.5, 0, 0.9, 0.6, 0.3), { castShadow: true });
  add(strawMat, new T.ConeGeometry(0.35, 0.3, 8), xform(158, 1.8, -206.5, 0, 1, 1, 1), { castShadow: true });
  addCol(157.7, 158.3, -206.8, -206.2);

  const farm = {
    center: [175, -220],
    gate: { x: 175, z: -235, gapX: [172, 178] },
    field: FARM_RECT,
    rows: [...FARM_ROW_Z],
    tractorSpot: { ...TRACTOR_SPOT },
    craneSpot: { ...CRANE_TRUCK_SPOT },
  };
  return {
    colliders,
    tris,
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    facadeMats: [],
    farm,
  };
}

/* ================= TRACTOR (procedural, nose +z) ========================
   Footprint 2.0 wide x 4.4 long, 2.6 tall with cab. Rear wheels r0.62
   (the big drivers, treaded), front wheels r0.38. Engine hood up front,
   glazed cab over the rear axle, curved fenders over the rear wheels,
   exhaust stack, 3-point hitch + drawbar at the rear. */
export function buildTractor(mats) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  group.name = 'tractor';
  const wheels = [];
  const frontPivots = [];
  const pivots = [];
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = pivots;

  const steelMat = _std(0x8a8a92, 0.35, 0.8);
  const yellowMat = _std(0xf7c948, 0.45, 0.4); // rim yellow
  const blackMat = _std(0x141416, 0.9, 0);
  const seatMat = _std(0x3a2a1a, 0.95, 0);
  const chromeMat = _std(0xd8d8de, 0.15, 0.9);
  // Cab glazing: the shared glassMat (0x0a0e1a, metalness 0.9) renders as
  // a near-black slab on the cab (seen in the CDP viewer 2 Dec 2026) —
  // the cab read as a black box. Own light blue-grey semi-transparent
  // glass instead, so the seat + steering wheel show through it.
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9fc8e8, roughness: 0.08, metalness: 0.1,
    transparent: true, opacity: 0.55, envMapIntensity: 1.2,
  });

  function box(w, h, d, mat, x, y, z, ry = 0, rx = 0, rz = 0, name = '') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    if (name) m.name = name;
    group.add(m);
    return m;
  }

  // --- Wheels: big treaded rears (r0.62) + small fronts (r0.38) ---
  const wheelRadius = 0.62;
  for (const [sx, z, r, w, tread, front, name] of [
    [-0.85, -1.15, 0.62, 0.5, 14, false, 'rearWheelL'],
    [0.85, -1.15, 0.62, 0.5, 14, false, 'rearWheelR'],
    [-0.72, 1.35, 0.38, 0.28, 10, true, 'frontWheelL'],
    [0.72, 1.35, 0.38, 0.28, 10, true, 'frontWheelR'],
  ]) {
    const { pivot, spinner } = makeTreadWheel(r, w, tread, 0xf7c948);
    pivot.position.set(sx, r, z);
    pivot.name = name + 'Pivot';
    spinner.name = name;
    group.add(pivot);
    pivots.push(pivot);
    wheels.push(spinner);
    if (front) frontPivots.push(pivot);
  }

  // --- Chassis + engine hood (sloped nose) + front ballast ---
  box(1.1, 0.25, 3.6, darkMat, 0, 0.72, 0.1, 0, 0, 0, 'chassis');
  box(1.0, 0.55, 1.5, bodyMat, 0, 1.12, 1.15, 0, 0, 0, 'hood'); // hood
  const hoodTop = box(0.96, 0.1, 1.45, bodyMat, 0, 1.42, 1.12, 0, -0.06, 0, 'hoodTop');
  hoodTop.castShadow = true;
  box(0.95, 0.35, 0.5, bodyMat, 0, 0.55, 2.0, 0, 0, 0, 'frontBallast'); // front weight
  // Grille: dark face + 5 vertical chrome slats + round headlights.
  box(0.92, 0.5, 0.08, darkMat, 0, 1.12, 1.93, 0, 0, 0, 'grille');
  for (let i = 0; i < 5; i++) {
    box(0.06, 0.44, 0.03, chromeMat, -0.32 + i * 0.16, 1.12, 1.98);
  }
  for (const s of [-1, 1]) {
    const lensMat = new THREE.MeshBasicMaterial({ color: HEAD_OFF });
    lightMats.head.push(lensMat);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), steelMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(s * 0.62, 1.15, 1.92);
    lamp.castShadow = true;
    group.add(lamp);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), lensMat);
    lens.position.set(s * 0.62, 1.15, 1.97);
    group.add(lens);
  }

  // --- Exhaust stack (vertical, with angled tip + rain cap) + air intake ---
  tube(group, [-0.35, 1.35, 0.95], [-0.35, 2.45, 0.95], 0.06, blackMat);
  tube(group, [-0.35, 2.45, 0.95], [-0.35, 2.62, 1.08], 0.055, blackMat);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10), steelMat);
  cap.position.set(-0.35, 2.64, 1.09);
  cap.rotation.x = 0.6;
  group.add(cap);
  tube(group, [0.38, 1.4, 0.9], [0.38, 1.75, 0.9], 0.09, darkMat); // air filter canister
  const filterTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), steelMat);
  filterTop.position.set(0.38, 1.78, 0.9);
  group.add(filterTop);

  // --- Cab: 4 posts + glazed panels + roof + seat + steering wheel ---
  for (const [px, pz] of [[-0.72, -0.35], [0.72, -0.35], [-0.72, -1.65], [0.72, -1.65]]) {
    box(0.09, 1.15, 0.09, bodyMat, px, 1.85, pz);
  }
  box(1.7, 0.09, 1.55, bodyMat, 0, 2.45, -1.0, 0, 0, 0, 'cabRoof'); // roof
  box(1.55, 0.06, 1.4, darkMat, 0, 2.38, -1.0); // roof liner shadow line
  // Windshield (slightly raked) + side glass + rear glass.
  const shield = box(1.35, 0.95, 0.04, cabGlassMat, 0, 1.9, -0.32, 0, -0.1, 0, 'windshield');
  shield.castShadow = false;
  for (const s of [-1, 1]) {
    const side = box(0.04, 0.95, 1.15, cabGlassMat, s * 0.74, 1.9, -1.0, 0, 0, 0, 'cabGlassSide');
    side.castShadow = false;
  }
  const rear = box(1.35, 0.95, 0.04, cabGlassMat, 0, 1.9, -1.68, 0, 0, 0, 'cabGlassRear');
  rear.castShadow = false;
  // Seat + steering column + steering wheel (spins with steer input).
  box(0.55, 0.12, 0.5, seatMat, 0, 1.35, -1.25, 0, 0, 0, 'seat');
  box(0.55, 0.55, 0.12, seatMat, 0, 1.65, -1.5, 0, -0.12, 0, 'seatBack');
  tube(group, [0, 1.35, -0.55], [0, 1.75, -0.45], 0.04, darkMat);
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 16), darkMat);
  steerWheel.position.set(0, 1.78, -0.44);
  steerWheel.rotation.x = -0.9;
  steerWheel.castShadow = true;
  steerWheel.name = 'steeringWheel';
  group.add(steerWheel);
  group.userData.steerWheelSpin = steerWheel;
  // Mirrors on stalks at the cab front corners.
  for (const s of [-1, 1]) {
    tube(group, [s * 0.72, 2.2, -0.35], [s * 0.95, 2.25, -0.3], 0.02, steelMat);
    box(0.05, 0.22, 0.14, darkMat, s * 0.97, 2.22, -0.3);
  }
  // Steps each side + fuel tank under the cab + rear work light.
  for (const s of [-1, 1]) {
    box(0.35, 0.06, 0.4, steelMat, s * 0.95, 0.55, -0.9, 0, 0, 0, 'step');
    box(0.3, 0.45, 0.9, bodyMat, s * 0.62, 1.0, -1.0, 0, 0, 0, 'fuelTank');
  }
  const tailMat = new THREE.MeshBasicMaterial({ color: TAIL_OFF });
  lightMats.tail.push(tailMat);
  box(0.18, 0.12, 0.04, tailMat, -0.5, 1.6, -1.72, 0, 0, 0, 'tailLight');
  const tailMat2 = new THREE.MeshBasicMaterial({ color: TAIL_OFF });
  lightMats.tail.push(tailMat2);
  box(0.18, 0.12, 0.04, tailMat2, 0.5, 1.6, -1.72, 0, 0, 0, 'tailLightR');

  // --- Curved rear fenders (half-cylinder shells over the big wheels) ---
  for (const s of [-1, 1]) {
    const fenderMat = bodyMat.clone();
    fenderMat.side = THREE.DoubleSide;
    const fenderGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.58, 12, 1, true, 0, Math.PI);
    const fender = new THREE.Mesh(fenderGeo, fenderMat);
    fender.rotation.z = Math.PI / 2; // shell over the top of the wheel
    fender.position.set(s * 0.85, 0.62, -1.15);
    fender.castShadow = true;
    fender.name = s < 0 ? 'fenderL' : 'fenderR';
    group.add(fender);
  }

  // --- Rear 3-point hitch + drawbar + PTO stub ---
  box(0.5, 0.08, 0.7, steelMat, 0, 0.55, -2.05, 0, 0, 0, 'hitchDrawbar'); // drawbar
  tube(group, [-0.25, 0.75, -1.95], [-0.4, 0.45, -2.25], 0.035, steelMat); // lower link L
  tube(group, [0.25, 0.75, -1.95], [0.4, 0.45, -2.25], 0.035, steelMat);  // lower link R
  tube(group, [0, 1.05, -1.95], [0, 0.7, -2.3], 0.03, steelMat);          // top link
  const pto = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8), steelMat);
  pto.rotation.x = Math.PI / 2;
  pto.position.set(0, 0.72, -2.12);
  pto.name = 'ptoStub';
  group.add(pto);

  // --- Headlight beam (off by default; createVehicle switches it on) ---
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 1.15, 1.95);
  beam.target.position.set(0, 0, 13.95);
  group.add(beam);
  group.add(beam.target);

  return { group, wheels, frontPivots, wheelRadius, beam, lightMats };
}

/* ================= CRANE TRUCK (procedural, nose +z) =====================
   Footprint 2.2 wide x 7.4 long. Cab up front, flatbed behind, dual rear
   axle (6 wheels), outriggers, pedestal + slewing telescopic crane.
   The crane is FULLY ANIMATED: slewGroup yaws ±150 deg, boomGroup luffs
   15..75 deg, innerBoom telescopes 0..1.6 m, and the hook hangs from a
   cable (0.4..3.2 m) that stays VERTICAL via a counter-rotation on the
   cable group. updateCrane(dt, input) drives it; setCranePose() /
   getCraneState() are the inspection API. */
export function buildCraneTruck(mats) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  group.name = 'craneTruck';
  const wheels = [];
  const frontPivots = [];
  const pivots = [];
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = pivots;

  const steelMat = _std(0x8a8a92, 0.35, 0.8);
  const chromeMat = _std(0xd8d8de, 0.15, 0.9);
  const bedMat = _std(0x3a3a40, 0.8, 0.2);
  const craneYellowMat = _std(0xffc400, 0.45, 0.4); // crane yellow
  // Cab glazing (same fix as the tractor: the shared glassMat reads as
  // a black slab on the cab — own light blue-grey semi-transparent glass).
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9fc8e8, roughness: 0.08, metalness: 0.1,
    transparent: true, opacity: 0.55, envMapIntensity: 1.2,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff8c00, roughness: 0.3, emissive: 0xff8c00, emissiveIntensity: 0.6,
  });

  function box(w, h, d, mat, x, y, z, ry = 0, rx = 0, rz = 0, name = '') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    if (name) m.name = name;
    group.add(m);
    return m;
  }

  // --- 6 wheels: front axle + dual rear axle ---
  const wheelRadius = 0.45;
  for (const [sx, z, front, name] of [
    [-0.95, 2.4, true, 'frontWheelL'], [0.95, 2.4, true, 'frontWheelR'],
    [-0.95, -1.2, false, 'rearWheelL1'], [0.95, -1.2, false, 'rearWheelR1'],
    [-0.95, -2.4, false, 'rearWheelL2'], [0.95, -2.4, false, 'rearWheelR2'],
  ]) {
    const { pivot, spinner } = makeRoadWheel(wheelRadius, 0.32, 0xd8d8de);
    pivot.position.set(sx, wheelRadius, z);
    pivot.name = name + 'Pivot';
    spinner.name = name;
    group.add(pivot);
    pivots.push(pivot);
    wheels.push(spinner);
    if (front) frontPivots.push(pivot);
  }

  // --- Chassis rails + flatbed + headboard ---
  box(0.25, 0.25, 6.4, darkMat, -0.7, 0.62, -0.4, 0, 0, 0, 'chassisL');
  box(0.25, 0.25, 6.4, darkMat, 0.7, 0.62, -0.4, 0, 0, 0, 'chassisR');
  box(2.2, 0.15, 4.4, bedMat, 0, 0.95, -1.2, 0, 0, 0, 'flatbed');
  for (const s of [-1, 1]) {
    box(0.08, 0.35, 4.4, bedMat, s * 1.06, 1.15, -1.2, 0, 0, 0, 'bedRail');
  }
  box(2.2, 0.9, 0.1, bodyMat, 0, 1.4, 1.05, 0, 0, 0, 'headboard'); // behind cab
  // Outriggers (stabiliser legs, deployed look) — 2 pairs. Feet reach
  // the ground (y 0..0.9) and meet the arms (y 0.79..0.91): no float gap.
  for (const z of [-0.2, -2.6]) {
    for (const s of [-1, 1]) {
      box(0.7, 0.12, 0.18, steelMat, s * 1.25, 0.85, z, 0, 0, 0, 'outrigger');
      box(0.25, 0.9, 0.25, darkMat, s * 1.55, 0.45, z, 0, 0, 0, 'outriggerFoot');
    }
  }

  // --- Cab: box + sloped windshield + grille + bumper + mirrors ---
  box(2.1, 1.3, 1.6, bodyMat, 0, 1.45, 2.6, 0, 0, 0, 'truckCab'); // cab body
  box(2.0, 0.5, 1.5, bodyMat, 0, 0.65, 2.6, 0, 0, 0, 'cabLower');
  const shield = box(1.8, 0.7, 0.06, cabGlassMat, 0, 1.75, 3.38, 0, -0.18, 0, 'windshield');
  shield.castShadow = false;
  box(1.9, 0.08, 1.5, bodyMat, 0, 2.18, 2.6, 0, 0, 0, 'cabRoof');
  box(1.9, 0.35, 0.06, darkMat, 0, 1.0, 3.42, 0, 0, 0, 'grille');
  for (let i = 0; i < 4; i++) {
    box(1.7, 0.05, 0.03, chromeMat, 0, 0.88 + i * 0.09, 3.46);
  }
  box(2.15, 0.25, 0.2, steelMat, 0, 0.45, 3.45, 0, 0, 0, 'bumper');
  for (const s of [-1, 1]) {
    const lensMat = new THREE.MeshBasicMaterial({ color: HEAD_OFF });
    lightMats.head.push(lensMat);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), steelMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(s * 0.7, 0.95, 3.44);
    group.add(lamp);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), lensMat);
    lens.position.set(s * 0.7, 0.95, 3.49);
    group.add(lens);
    // Side mirrors on stalks.
    tube(group, [s * 1.05, 2.0, 3.1], [s * 1.25, 2.0, 3.05], 0.02, steelMat);
    box(0.06, 0.28, 0.18, darkMat, s * 1.27, 1.95, 3.05);
    // Tail lights on the bed rear.
    const tailMat = new THREE.MeshBasicMaterial({ color: TAIL_OFF });
    lightMats.tail.push(tailMat);
    box(0.2, 0.12, 0.04, tailMat, s * 0.9, 0.95, -3.42, 0, 0, 0, 'tailLight');
  }
  // Roof marker lights (3 amber) + rotating beacon.
  for (const mx of [-0.6, 0, 0.6]) {
    box(0.14, 0.07, 0.06, new THREE.MeshBasicMaterial({ color: 0xffb400 }), mx, 2.26, 3.35);
  }
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 10), darkMat);
  beaconBase.position.set(0, 2.26, 2.2);
  group.add(beaconBase);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 10), beaconMat);
  beacon.position.set(0, 2.36, 2.2);
  beacon.name = 'craneBeacon';
  group.add(beacon);
  // Steering wheel inside the cab (visible through the windshield).
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 16), darkMat);
  steerWheel.position.set(-0.55, 1.65, 2.9);
  steerWheel.rotation.x = -0.9;
  steerWheel.name = 'steeringWheel';
  group.add(steerWheel);
  group.userData.steerWheelSpin = steerWheel;

  // --- Crane: pedestal + slew group + luffing telescopic boom + hook ---
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 12), craneYellowMat);
  pedestal.position.set(0, 1.2, 0.7);
  pedestal.castShadow = true;
  pedestal.name = 'cranePedestal';
  group.add(pedestal);
  const slewGroup = new THREE.Group();
  slewGroup.name = 'slewGroup';
  slewGroup.position.set(0, 1.45, 0.7);
  group.add(slewGroup);
  const slewBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), craneYellowMat);
  slewBase.position.y = 0.11;
  slewBase.castShadow = true;
  slewGroup.add(slewBase);
  // Operator cab on the slew platform (small, glazed).
  const opCab = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.6), craneYellowMat);
  opCab.position.set(-0.55, 0.5, -0.1);
  opCab.castShadow = true;
  opCab.name = 'craneOpCab';
  slewGroup.add(opCab);
  const opGlass = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.05), cabGlassMat);
  opGlass.position.set(-0.55, 0.55, 0.22);
  slewGroup.add(opGlass);

  const boomGroup = new THREE.Group();
  boomGroup.name = 'boomGroup';
  boomGroup.position.set(0, 0.45, 0.1); // boom pivot on the slew platform
  slewGroup.add(boomGroup);
  // Base boom section (0..3.2 m along local +Z) + pivot pin.
  const baseBoom = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 3.2), craneYellowMat);
  baseBoom.position.set(0, 0, 1.6);
  baseBoom.castShadow = true;
  baseBoom.name = 'baseBoom';
  boomGroup.add(baseBoom);
  // Boom lattice stripes (darker bands) so the sections read as steel.
  for (const bz of [0.8, 1.6, 2.4]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.08), _std(0x8a6d00, 0.6, 0.3));
    band.position.set(0, 0, bz);
    boomGroup.add(band);
  }
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 10), steelMat);
  pin.rotation.z = Math.PI / 2;
  pin.position.set(0, 0, 0);
  boomGroup.add(pin);
  // Hydraulic luff ram (pedestal -> boom underside), static pose.
  tube(slewGroup, [0, 0.3, -0.35], [0, 0.62, 0.75], 0.07, steelMat);

  // Telescopic inner boom (slides along local +Z; tip at 3.6 + extend).
  const innerBoom = new THREE.Group();
  innerBoom.name = 'innerBoom';
  boomGroup.add(innerBoom);
  const innerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 2.6), craneYellowMat);
  innerMesh.castShadow = true;
  innerMesh.name = 'innerBoomMesh';
  innerBoom.add(innerMesh);
  // Tip sheave (the pulley the cable runs over).
  const sheave = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 10), steelMat);
  sheave.rotation.z = Math.PI / 2;
  sheave.position.set(0, -0.05, 1.28);
  innerBoom.add(sheave);

  // Cable group at the boom tip: counter-rotates the luff so the cable
  // hangs straight down in the slew frame (vertical in the world).
  const cableGroup = new THREE.Group();
  cableGroup.name = 'cableGroup';
  cableGroup.position.set(0, -0.08, 1.3);
  innerBoom.add(cableGroup);
  const cableMat = _std(0x222226, 0.6, 0.7);
  const cableGeo = new THREE.CylinderGeometry(0.02, 0.02, 1, 6);
  const cableMesh = new THREE.Mesh(cableGeo, cableMat);
  cableMesh.name = 'cableMesh';
  cableGroup.add(cableMesh);
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.14), steelMat);
  hookBlock.castShadow = true;
  hookBlock.name = 'hookBlock';
  cableGroup.add(hookBlock);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 10, Math.PI * 1.4), steelMat);
  hook.position.y = -0.24;
  hook.rotation.z = Math.PI * 0.7;
  hook.name = 'hook';
  cableGroup.add(hook);

  // Crane state (current pose). Defaults: stowed — boom low, slewed
  // back over the bed (slew ~PI, pointing rearward), hook up.
  const crane = {
    slew: Math.PI, luff: 0.26, extend: 0, cable: 0.4,
    slewGroup, boomGroup, innerBoom, cableGroup, cableMesh, hookBlock, hook,
    beacon, beaconMat,
  };
  function applyCranePose() {
    slewGroup.rotation.y = crane.slew;
    boomGroup.rotation.x = -crane.luff; // -luff lifts +Z toward +Y
    innerBoom.position.z = 2.3 + crane.extend;
    cableGroup.rotation.x = crane.luff; // counter-rotate: cable vertical
    cableMesh.scale.y = crane.cable;
    cableMesh.position.y = -crane.cable / 2;
    hookBlock.position.y = -crane.cable;
    hook.position.y = -crane.cable - 0.24;
  }
  crane.applyPose = applyCranePose;
  // Velocity inputs (-1..1 each): slew/luff/extend/hook move the pose at
  // CRANE_RATES. Hook +1 reels the cable IN (hook up), -1 pays it out.
  crane.update = (dt, input = {}) => {
    const c = input.crane || input;
    const slewIn = THREE.MathUtils.clamp(c.slew || 0, -1, 1);
    const luffIn = THREE.MathUtils.clamp(c.luff || 0, -1, 1);
    const extIn = THREE.MathUtils.clamp(c.extend || 0, -1, 1);
    const hookIn = THREE.MathUtils.clamp(c.hook || 0, -1, 1);
    crane.slew = THREE.MathUtils.clamp(crane.slew + slewIn * CRANE_RATES.slew * dt,
      CRANE_LIMITS.slewMin, CRANE_LIMITS.slewMax);
    crane.luff = THREE.MathUtils.clamp(crane.luff + luffIn * CRANE_RATES.luff * dt,
      CRANE_LIMITS.luffMin, CRANE_LIMITS.luffMax);
    crane.extend = THREE.MathUtils.clamp(crane.extend + extIn * CRANE_RATES.extend * dt,
      CRANE_LIMITS.extendMin, CRANE_LIMITS.extendMax);
    crane.cable = THREE.MathUtils.clamp(crane.cable - hookIn * CRANE_RATES.cable * dt,
      CRANE_LIMITS.cableMin, CRANE_LIMITS.cableMax);
    applyCranePose();
    // Beacon spins + pulses while the truck is being driven/operated.
    beacon.rotation.y += dt * 6;
    beaconMat.emissiveIntensity = 0.6 + 0.5 * Math.sin(Date.now() * 0.008);
  };
  crane.setPose = (pose = {}) => {
    if (typeof pose.slew === 'number') crane.slew = THREE.MathUtils.clamp(pose.slew, CRANE_LIMITS.slewMin, CRANE_LIMITS.slewMax);
    if (typeof pose.luff === 'number') crane.luff = THREE.MathUtils.clamp(pose.luff, CRANE_LIMITS.luffMin, CRANE_LIMITS.luffMax);
    if (typeof pose.extend === 'number') crane.extend = THREE.MathUtils.clamp(pose.extend, CRANE_LIMITS.extendMin, CRANE_LIMITS.extendMax);
    if (typeof pose.cable === 'number') crane.cable = THREE.MathUtils.clamp(pose.cable, CRANE_LIMITS.cableMin, CRANE_LIMITS.cableMax);
    applyCranePose();
    return crane.getState();
  };
  crane.getState = () => {
    // Hook world height (proves the hook really lowers/raises).
    const hw = new THREE.Vector3();
    hook.getWorldPosition(hw);
    return {
      slew: crane.slew, luff: crane.luff, extend: crane.extend, cable: crane.cable,
      hookWorldY: hw.y,
    };
  };
  applyCranePose();
  group.userData.crane = crane;

  // --- Headlight beam (off by default; createVehicle switches it on) ---
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.95, 3.45);
  beam.target.position.set(0, 0, 15.45);
  group.add(beam);
  group.add(beam.target);

  return { group, wheels, frontPivots, wheelRadius, beam, lightMats, crane };
}

/* ================= CRANE GLB ADAPTER (R26, owner order 5 Dec 19:21) ====
   The real Vinish "Crane Truck" GLB (assets/vehicles/vinish-crane.glb,
   CC BY 4.0, already credited in CREDITS.md) replaces the procedural
   truck above when the fleet loader registers it; buildCraneTruck stays
   the fallback when the GLB has not loaded. Measured from the GLB
   (R31 Design 1, owner-selected 6 Dec 01:36 PKT — yellow mobile
   knuckle-boom crane truck): the current Vinish Trucks-pack release
   of the SAME model, 146,772 tris -> decimated 17,470, 112 prims,
   6,054,436 B source -> 1,343,372 B installed. Same 15-node tree,
   same rest pose and same bounds as the R26 file it replaces
   (R26 file backed up harness/backup/vinish-crane-r26.glb;
   original 21,989-tri source in backup/vinish-crane-orig.glb).
   Design 1 change: the boom was ORANGE in the Vinish model — recoloured
   to the cab yellow (Crane_Orange material -> Crane_Yellow, same
   linear base colour as Paint_Yellow; Vinish licence explicitly
   allows recolouring, credit notes it). Plate/Plate_Back faces
   removed (owner: no plates) and invisible Bolt/Nut/Drum/Disc
   detail removed; images downscaled to <=512. A knuckle-boom loader
   crane behind the cab — Crane_Column (0,1.5,1.95) -> Boom_1 (pivot
   y 2.86, rest rot.x +0.802) -> Boom_2 (rest rot.x -1.082, net
   -0.280) -> Boom_Extension -> Hook, 6 road wheels (Wheel_1/2/3 L/R,
   r 0.52, front axle z +3.0), Steering_Wheel, Stabiliser_Left/Right.
   Size 3.092 x 5.002 x 8.897 m (mirrors widest; cab top 3.21, boom top
   5.00), nose +z. No cable mesh and no separate beacon node in the
   GLB (beacon geometry is baked into Body) — the adapter adds the
   cable and reports beacon: null.
   API preserved exactly: crane.{getState,setPose,update,applyPose},
   state {slew,luff,extend,cable,hookWorldY}, CRANE_LIMITS/RATES,
   input.crane {slew,luff,extend,hook} (telescope accepted as an
   extend alias — index.html's craneInput carries that field).
   Zero references differ from the procedural truck, by design:
   slew 0 = boom stowed over the bed (the GLB rest pose; procedural
   slew PI meant the same thing and sat OUTSIDE its own ±2.62 clamp,
   snapping 30 deg on first update), luff = Boom_1 elevation in
   radians (rest 0.802, limits unchanged 0.26..1.31). Boom_2
   counter-rotates so the outer boom keeps its rest net pitch
   (-0.280 rad) while Boom_1 luffs — the knuckle opens/closes like
   the real hydraulics and the hook stays high across the range.
   Telescope slides Boom_Extension at 0.6x the state metres (full
   1.6 m would pull the extension clean out of Boom_2: only ~1.55 m
   of overlap exists). Hook lowers VERTICALLY on the added cable
   (counter-rotated, hook kept upright) and rests on the bed / cab
   roof / ground instead of clipping through them (drop clamp).
   Wheels are wrapped in pivots (all 6 planted outside the
   suspension bodyGroup; front pair steers, wheel nodes spin) and
   the GLB Steering_Wheel is wired as steerWheelSpin. */
export function attachCraneGLB(group) {
  if (!group) return null;
  if (group.userData.craneGLBRefs) return group.userData.craneGLBRefs;
  const byName = (name) => {
    let found = null;
    group.traverse((o) => { if (!found && o.name === name) found = o; });
    return found;
  };
  const column = byName('Crane_Column');
  const boom1 = byName('Boom_1');
  const boom2 = byName('Boom_2');
  const extension = byName('Boom_Extension');
  const hook = byName('Hook');
  const wheelNames = ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left',
    'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'];
  const wheelNodes = wheelNames.map(byName);
  if (!column || !boom1 || !boom2 || !extension || !hook
      || wheelNodes.some((w) => !w)) return null;

  // Rest pose read from the model itself (never hard-coded angles).
  const boom1RestX = boom1.rotation.x;
  const netPitch = boom1RestX + boom2.rotation.x; // outer-boom pitch
  const extRestZ = extension.position.z;
  const hookRest = hook.position.clone();
  const columnZ = column.position.z;
  const boomPivotY = column.position.y + boom1.position.y;
  const boom1Len = Math.abs(boom2.position.z);
  const extBase = Math.abs(extRestZ);
  const EXT_SLIDE = 0.6; // state metres -> model slide (see header)

  // Cable the GLB does not ship: thin dark-steel cylinder in
  // extension space, re-aimed every pose along world-down.
  const cableMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1, 6),
    _std(0x222226, 0.6, 0.7));
  cableMesh.name = 'cableMesh';
  extension.add(cableMesh);

  const crane = {
    slew: 0, luff: boom1RestX, extend: 0, cable: CRANE_LIMITS.cableMin,
    slewGroup: column, boomGroup: boom1, boom2, innerBoom: extension,
    cableGroup: null, cableMesh, hookBlock: hook, hook,
    beacon: null, beaconMat: null, isGLB: true,
  };
  function applyCranePose() {
    column.rotation.y = crane.slew;
    boom1.rotation.x = crane.luff;
    boom2.rotation.x = netPitch - crane.luff;
    const slide = crane.extend * EXT_SLIDE;
    extension.position.z = extRestZ - slide;
    // Hook rest height / radial reach in vehicle-local space, for the
    // rest-on-bed/cab/ground drop clamp (analytic; group pitch is 0).
    const q = netPitch;
    const radial = boom1Len * Math.cos(crane.luff)
      + (extBase + slide) * Math.cos(q)
      - (hookRest.y * Math.sin(q) + hookRest.z * Math.cos(q));
    const hookRestY = boomPivotY + boom1Len * Math.sin(crane.luff)
      + (extBase + slide) * Math.sin(q)
      + (hookRest.y * Math.cos(q) - hookRest.z * Math.sin(q));
    const hookX = -Math.sin(crane.slew) * radial;
    const hookZ = columnZ - Math.cos(crane.slew) * radial;
    let floorY = 0.55; // ground (hook origin; hook bottom ~0.51 below)
    if (Math.abs(hookX) <= 1.3 && hookZ >= -4.45 && hookZ <= 1.55) {
      floorY = 1.78; // flatbed top 1.22 + hook half-height
    } else if (Math.abs(hookX) <= 1.3 && hookZ > 2.55) {
      floorY = 3.78; // cab roof 3.21 + hook half-height
    }
    const drop = THREE.MathUtils.clamp(crane.cable - CRANE_LIMITS.cableMin,
      0, Math.max(0, hookRestY - floorY));
    crane.hookDrop = drop;
    // World-down in extension-local space (pitch q, yaw irrelevant).
    const down = new THREE.Vector3(0, -Math.cos(q), Math.sin(q));
    hook.position.copy(hookRest).addScaledVector(down, drop);
    hook.rotation.x = -q; // hook hangs upright at every pose
    const len = drop + 0.12;
    cableMesh.scale.y = len;
    cableMesh.position.copy(hookRest).addScaledVector(down, drop / 2);
    cableMesh.position.y += 0.06;
    cableMesh.quaternion.setFromUnitVectors(_up, down.clone().negate());
  }
  crane.applyPose = applyCranePose;
  crane.update = (dt, input = {}) => {
    const c = input.crane || input;
    const slewIn = THREE.MathUtils.clamp(c.slew || 0, -1, 1);
    const luffIn = THREE.MathUtils.clamp(c.luff || 0, -1, 1);
    const extRaw = typeof c.extend === 'number' ? c.extend : c.telescope;
    const extIn = THREE.MathUtils.clamp(extRaw || 0, -1, 1);
    const hookIn = THREE.MathUtils.clamp(c.hook || 0, -1, 1);
    crane.slew = THREE.MathUtils.clamp(crane.slew + slewIn * CRANE_RATES.slew * dt,
      CRANE_LIMITS.slewMin, CRANE_LIMITS.slewMax);
    crane.luff = THREE.MathUtils.clamp(crane.luff + luffIn * CRANE_RATES.luff * dt,
      CRANE_LIMITS.luffMin, CRANE_LIMITS.luffMax);
    crane.extend = THREE.MathUtils.clamp(crane.extend + extIn * CRANE_RATES.extend * dt,
      CRANE_LIMITS.extendMin, CRANE_LIMITS.extendMax);
    crane.cable = THREE.MathUtils.clamp(crane.cable - hookIn * CRANE_RATES.cable * dt,
      CRANE_LIMITS.cableMin, CRANE_LIMITS.cableMax);
    applyCranePose();
  };
  crane.setPose = (pose = {}) => {
    if (typeof pose.slew === 'number') crane.slew = THREE.MathUtils.clamp(pose.slew, CRANE_LIMITS.slewMin, CRANE_LIMITS.slewMax);
    if (typeof pose.luff === 'number') crane.luff = THREE.MathUtils.clamp(pose.luff, CRANE_LIMITS.luffMin, CRANE_LIMITS.luffMax);
    if (typeof pose.extend === 'number') crane.extend = THREE.MathUtils.clamp(pose.extend, CRANE_LIMITS.extendMin, CRANE_LIMITS.extendMax);
    if (typeof pose.cable === 'number') crane.cable = THREE.MathUtils.clamp(pose.cable, CRANE_LIMITS.cableMin, CRANE_LIMITS.cableMax);
    applyCranePose();
    return crane.getState();
  };
  crane.getState = () => {
    const hw = new THREE.Vector3();
    hook.getWorldPosition(hw);
    return {
      slew: crane.slew, luff: crane.luff, extend: crane.extend,
      cable: crane.cable, hookWorldY: hw.y, hookDrop: crane.hookDrop || 0,
    };
  };
  applyCranePose();

  // Wheels: wrap each GLB wheel node in a pivot at its axle centre so
  // steering (pivot yaw) and spin (node rotation.x) never fight in
  // one Euler, and all 6 stay planted outside the suspension group.
  const wheels = [];
  const frontPivots = [];
  const pivots = [];
  wheelNodes.forEach((wheel, i) => {
    const pivot = new THREE.Group();
    pivot.name = wheelNames[i] + 'Pivot';
    pivot.position.copy(wheel.position);
    wheel.parent.add(pivot);
    pivot.add(wheel);
    wheel.position.set(0, 0, 0);
    wheels.push(wheel);
    pivots.push(pivot);
    if (i < 2) frontPivots.push(pivot);
  });
  group.userData.wheelPivots = pivots;
  const steering = byName('Steering_Wheel');
  if (steering) group.userData.steerWheelSpin = steering;
  group.userData.crane = crane;
  const refs = {
    crane, wheels, frontPivots, wheelRadius: 0.52, steering: steering || null,
  };
  group.userData.craneGLBRefs = refs;
  return refs;
}

/* ================= Drivable wrapper (harness + standalone use) ==========
   Mirrors the vehicles.js ground-vehicle physics (throttle-target
   mapping, steer curve, per-model handling, reverse cap, drag, bounds
   bounce, wheel spin, front steer, suspension bob) so the harness can
   prove both vehicles drive with their DISTINCT profiles before the
   vehicles.js patch lands. The game path (patch spec P1) wires the
   same builders into vehicles.js createVehicle, so the shipped game
   uses ONE physics path — this wrapper is the verification twin. */
const _BIG_BOUNDS = { minX: -430, maxX: 430, minZ: -430, maxZ: 430 };

function _easeK(rate, dt) { return 1 - Math.exp(-rate * dt); }
// Steer curve (mirrors vehicles.js applySteerCurve): dead-zone 0.10,
// sign-preserving square, damped above 50 km/h (floor x0.30 at top).
function _steerCurve(raw, speedKmh, topKmh) {
  if (Math.abs(raw) < 0.10) return 0;
  const s = Math.sign(raw);
  const v = s * Math.pow((Math.abs(raw) - 0.10) / 0.9, 2);
  if (speedKmh <= 50) return v;
  const damp = Math.max(0.30, 1 - 0.7 * (speedKmh - 50) / Math.max(1, topKmh - 50));
  return v * damp;
}
// Speed-sensitive max turn rate (mirrors vehicles.js maxTurnRateRad,
// round-3 caps): 0.60 @20, 0.50 @60, 0.25 @120, 0.15 @170 km/h.
function _maxTurnRateRad(speedKmh) {
  const pts = [[0, 0.7], [20, 0.6], [60, 0.5], [120, 0.25], [170, 0.15], [220, 0.12]];
  if (speedKmh <= 0) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (speedKmh <= x1) return y0 + (y1 - y0) * (speedKmh - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}

export function createSpecialVehicle(scene, options = {}) {
  const model = options.model === 'craneTruck' ? 'craneTruck' : 'tractor';
  const def = model === 'craneTruck' ? CRANE_TRUCK_STATS : TRACTOR_STATS;
  const prof = model === 'craneTruck' ? CRANE_TRUCK_HANDLING : TRACTOR_HANDLING;
  const bounds = { ..._BIG_BOUNDS, ...(options.bounds || {}) };

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: options.color !== undefined ? options.color : def.color,
    roughness: 0.28, metalness: 0.85,
    clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const built = model === 'craneTruck'
    ? buildCraneTruck({ bodyMat, glassMat, darkMat })
    : buildTractor({ bodyMat, glassMat, darkMat });
  const { group, wheels, frontPivots, wheelRadius, beam } = built;
  const crane = built.crane || null;
  const lightMats = group.userData.lightMats || { head: [], tail: [] };
  scene.add(group);

  // Suspension bodyGroup (same pattern as vehicles.js createVehicle):
  // everything except the wheel pivots bobs/pitches; wheels stay planted.
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'bodyGroup';
  const _pivots = new Set(group.userData.wheelPivots || []);
  group.add(bodyGroup);
  for (const child of [...group.children]) {
    if (child !== bodyGroup && !_pivots.has(child)) bodyGroup.add(child);
  }
  const steerWheelSpin = group.userData.steerWheelSpin || null;
  // Blob contact shadow (local — this module never imports world.js,
  // so there is no import cycle when world.js imports buildFarm).
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(1, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(model === 'craneTruck' ? 1.2 : 1.1, model === 'craneTruck' ? 3.8 : 2.3, 1);
  blob.position.y = 0.02;
  group.add(blob);

  const topSpeedMs = def.topSpeed / 3.6;
  const reverseMaxMs = Math.min(8, topSpeedMs * 0.3);
  let speed = 0, slide = 0, drifting = false, lightsOn = false, tAnim = 0;
  let accelS = 0, brakeS = 0, steerS = 0;

  const vehicle = {
    group,
    model,
    name: def.name,
    stats: { topSpeed: def.topSpeed, accel: def.accel, handling: def.handling, price: def.price },
    bounds,
    damage: 0,
    drifting: false,
    crane: crane || null,
    get speed() { return speed; },
    get speedKmh() { return Math.abs(speed) * 3.6; },
    get lightsOn() { return lightsOn; },
    get bodyGroup() { return bodyGroup; },
    get steerWheel() { return steerWheelSpin; },
    get handlingProfile() { return prof; },
    getCraneState() { return crane ? crane.getState() : null; },
    setCranePose(pose) { return crane ? crane.setPose(pose) : null; },

    setPosition(x, z, rotY = 0) {
      group.position.set(x, 0, z);
      group.rotation.y = rotY;
      group.rotation.x = 0; group.rotation.z = 0;
      speed = 0; slide = 0; accelS = 0; brakeS = 0; steerS = 0;
      drifting = false; vehicle.drifting = false;
      bodyGroup.position.y = 0; bodyGroup.rotation.x = 0; bodyGroup.rotation.z = 0;
      if (steerWheelSpin) steerWheelSpin.rotation.z = 0;
    },
    stop() {
      speed = 0; slide = 0; accelS = 0; brakeS = 0; steerS = 0;
      drifting = false; vehicle.drifting = false;
      group.rotation.x = 0; group.rotation.z = 0;
      bodyGroup.position.y = 0; bodyGroup.rotation.x = 0; bodyGroup.rotation.z = 0;
      if (steerWheelSpin) steerWheelSpin.rotation.z = 0;
    },
    getPosition() {
      return { x: group.position.x, z: group.position.z, rotY: group.rotation.y };
    },
    setHeadlights(on) {
      lightsOn = !!on;
      beam.intensity = lightsOn ? 60 : 0;
      for (const m of lightMats.head) m.color.setHex(lightsOn ? HEAD_ON : HEAD_OFF);
      for (const m of lightMats.tail) m.color.setHex(lightsOn ? TAIL_ON : TAIL_OFF);
    },
    toggleLights() { vehicle.setHeadlights(!lightsOn); return lightsOn; },
    horn() { return false; }, // no AudioSystem in this module; vehicles.js wires setHornSound
    applyDamage(amount) {
      vehicle.damage = THREE.MathUtils.clamp(vehicle.damage + amount, 0, 100);
      return vehicle.damage;
    },
    repair() {
      const cost = Math.ceil(vehicle.damage * 2);
      vehicle.damage = 0;
      return cost;
    },
    repaint(color) {
      bodyMat.color.set(color);
      return `#${bodyMat.color.getHexString()}`;
    },
    remove() { scene.remove(group); },

    update(dt, input = {}) {
      if (dt <= 0) return;
      tAnim += dt;
      const accelIn = THREE.MathUtils.clamp(typeof input.accel === 'number' ? input.accel : (input.accel ? 1 : 0), 0, 1);
      const brakeIn = THREE.MathUtils.clamp(typeof input.brake === 'number' ? input.brake : (input.brake ? 1 : 0), 0, 1);
      const steerIn = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
      const handbrake = !!input.handbrake;
      // Smooth inputs (no jerky starts/stops).
      accelS += (accelIn - accelS) * _easeK(6, dt);
      brakeS += (brakeIn - brakeS) * _easeK(6, dt);
      const steerTarget = _steerCurve(steerIn, Math.abs(speed) * 3.6, def.topSpeed);
      const steerEaseRate = prof.steerEase * (1 - 0.5 * Math.min(1, Math.abs(speed) / topSpeedMs));
      steerS += (steerTarget - steerS) * _easeK(steerEaseRate, dt);
      // Throttle-target mapping (same rule as vehicles.js): full throttle
      // = top speed, half = half top, pull falls to zero AT the target.
      const top = topSpeedMs;
      if (accelS > 0.01) {
        const target = accelS * top;
        const pull = speed >= target ? 0 : Math.max(0.5, 1 - speed / target);
        speed += def.accel * accelS * pull * dt;
      }
      if (brakeS > 0.01) {
        if (speed > 0.5) {
          speed -= 24 * brakeS * Math.min(1, speed / 6 + 0.35) * dt;
        } else {
          const revTarget = brakeS * reverseMaxMs;
          const revPull = -speed >= revTarget ? 0
            : Math.max(0.5, 1 - (-speed) / Math.max(revTarget, 0.01));
          speed -= def.accel * 0.6 * brakeS * revPull * dt;
        }
      }
      if (accelS < 0.05 && brakeS < 0.05) {
        speed -= Math.sign(speed) * 6 * dt;
        if (Math.abs(speed) < 0.15) speed = 0;
      }
      if (handbrake && Math.abs(speed) > 0.5) speed -= Math.sign(speed) * 8 * dt;
      speed = THREE.MathUtils.clamp(speed, -reverseMaxMs, top);
      // Steering (per-model turn rate + speed-sensitive soft cap).
      drifting = handbrake && Math.abs(speed) > 5;
      vehicle.drifting = drifting;
      const turnBoost = drifting ? 1.9 : 1;
      const turnRate = 2.6 * (0.7 + def.handling * 0.5) * turnBoost * prof.turnScale;
      if (Math.abs(speed) > 0.3) {
        const speedFactor = Math.min(1, 0.25 + 0.75 * Math.abs(speed) / topSpeedMs);
        let turn = -steerS * Math.sign(speed) * speedFactor * turnRate;
        const cap = _maxTurnRateRad(Math.abs(speed) * 3.6) * prof.capScale;
        turn = cap * Math.tanh(turn / cap);
        group.rotation.y += turn * dt;
      }
      if (drifting) slide += steerS * speed * dt * 0.32;
      slide *= Math.exp(-3.0 * dt);
      const slideCap = Math.min(6, Math.abs(speed) * 0.35 + 1);
      slide = THREE.MathUtils.clamp(slide, -slideCap, slideCap);
      const sin = Math.sin(group.rotation.y);
      const cos = Math.cos(group.rotation.y);
      group.position.x += (sin * speed + cos * slide) * dt;
      group.position.z += (cos * speed - sin * slide) * dt;
      // Bounds: soft bounce, hard hits cause damage (same as vehicles.js).
      const hitX = group.position.x < bounds.minX || group.position.x > bounds.maxX;
      const hitZ = group.position.z < bounds.minZ || group.position.z > bounds.maxZ;
      if (hitX || hitZ) {
        const impact = Math.abs(speed);
        if (impact > 6) vehicle.applyDamage((impact - 6) * 3);
        group.position.x = THREE.MathUtils.clamp(group.position.x, bounds.minX, bounds.maxX);
        group.position.z = THREE.MathUtils.clamp(group.position.z, bounds.minZ, bounds.maxZ);
        speed *= 0.4;
        slide *= 0.4;
      }
      // Wheels: spin with road speed; front wheels visibly steer.
      const spin = (speed * dt) / wheelRadius;
      for (const w of wheels) w.rotation.x += spin;
      const steerAngle = -steerS * 0.38;
      for (const p of frontPivots) p.rotation.y = steerAngle;
      if (steerWheelSpin) steerWheelSpin.rotation.z = -steerS * prof.steerWheelMax;
      // Suspension: gentle bob/pitch with speed + throttle.
      const spdF = Math.min(1, Math.abs(speed) / topSpeedMs);
      bodyGroup.position.y = Math.sin(tAnim * 7) * prof.suspension * spdF;
      bodyGroup.rotation.x = THREE.MathUtils.clamp(-accelS * 0.02 + brakeS * 0.015, -0.03, 0.03);
      bodyGroup.rotation.z = THREE.MathUtils.clamp(-steerS * spdF * 0.02, -0.03, 0.03);
      // Crane arm (crane truck only) + beacon.
      if (crane) crane.update(dt, input);
    },
  };
  return vehicle;
}

/* ================= PATCH SPECS (coordinator applies — W20 must NOT ======
   edit vehicles.js / world.js / index.html / sw.js directly) ==============
   STATUS — ALL APPLIED (ROUND 15 W12, 3 Dec 2026): P1 is live in
   vehicles.js (tractor/craneTruck in VEHICLE_STATS L376-378, HANDLING
   L520-521, buildCarMeshes L2032-2037, blob sizes L2327-2328); P2 is live
   in world.js (buildFarm import L121); P3 is live in index.html
   (TRACTOR_SPOT import L1140). Do NOT re-apply — the specs below are a
   historical record only.

P1 — vehicles.js (W1 owns the file; apply against the post-W1 file):
  (a) Import (top, next to the city-helicopter.js / city-bicycle.js imports):
        import { buildTractor, buildCraneTruck, TRACTOR_STATS,
                 CRANE_TRUCK_STATS, TRACTOR_HANDLING, CRANE_TRUCK_HANDLING }
          from './city-special.js';
  (b) VEHICLE_STATS — add after the bicycle entry (vehicles.js ~L341):
        tractor: { ...TRACTOR_STATS }, craneTruck: { ...CRANE_TRUCK_STATS },
      (CAR_SHOP is derived from VEHICLE_STATS, but index.html L3627 already
      filters CAR_SHOP by PUBLIC_VEHICLES — adding both models to
      PUBLIC_VEHICLES in index.html patch P3 keeps them OUT of the shop
      automatically. They are free public vehicles like bus/rickshaw.)
  (c) VEHICLE_HANDLING — add:
        tractor: { ...TRACTOR_HANDLING }, craneTruck: { ...CRANE_TRUCK_HANDLING },
  (d) buildCarMeshes() — add BEFORE the final fallback return (next to the
      'truck' branch, same shape):
        if (model === 'tractor') {
          const built = buildTractor({ bodyMat, glassMat, darkMat });
          return { ...built, beam: built.beam };
        }
        if (model === 'craneTruck') {
          const built = buildCraneTruck({ bodyMat, glassMat, darkMat });
          return { ...built, beam: built.beam, crane: built.crane };
        }
      (buildTractor/buildCraneTruck already return { group, wheels,
      frontPivots, wheelRadius, beam, lightMats } and set
      group.userData.wheelPivots / lightMats / steerWheelSpin, exactly
      what createVehicle() reads. group.userData.crane is also set.)
  (e) createVehicle() — after `const glbMissing = built.glbMissing || [];` add:
        const crane = built.crane || null; // ROUND 13 (W20): crane truck arm
      and on the vehicle object add:
        get crane() { return crane; },
        getCraneState() { return crane ? crane.getState() : null; },
        setCranePose(pose) { return crane ? crane.setPose(pose) : null; },
  (f) update() ground branch — after the wheels block
      ("// --- Wheels: spin with road speed ..."), add:
        // ROUND 13 (W20): crane arm (crane truck only).
        if (crane) crane.update(dt, input);
      (input.crane is fed by index.html patch P4; the arm also works
      parked — the crane is operated while stationary, like a real one.)
  (g) Blob shadow sizes in createVehicle(): add
        : model === 'tractor' ? [1.2, 2.3]
        : model === 'craneTruck' ? [1.2, 3.8]
      to the blobSize ternary (after the 'truck' line).
  (h) VEHICLE_GEARS: no change — both models use the default 5-gear table
      (tractor low gears are its field gears; top gear = 45 km/h).

P2 — world.js (import + call, in buildWorldChunks, after the leisure chunk
    ~L771-776, before the nature chunk; same pattern as cricket/leisure):
        import { buildFarm } from './city-special.js';
        const specialResult = buildFarm(ctx);
        allColliders.push(...specialResult.colliders);
        yield { frac: 0.44, label: 'Farm' }; // renumber later chunks if needed
    and in the return object (near `cricket: cricketResult.cricket` ~L1427) add:
        special: specialResult.farm, // ROUND 13 (W20): farm data — centre, gate, spots

P3 — index.html (spawn, next to the bus/rickshaw public-vehicle block
    ~L1694-1701; import the spots from city-special.js directly):
        import { TRACTOR_SPOT, CRANE_TRUCK_SPOT } from './modules/city-special.js';
        const PUBLIC_VEHICLES = ['bus', 'rickshaw', 'tractor', 'craneTruck'];
        spawnPublicVehicle('tractor', TRACTOR_SPOT);
        spawnPublicVehicle('craneTruck', CRANE_TRUCK_SPOT);
        addZoneLabel('TRACTOR 🚜', TRACTOR_SPOT.x, TRACTOR_SPOT.z, '#7dff5e');
        addZoneLabel('CRANE TRUCK', CRANE_TRUCK_SPOT.x, CRANE_TRUCK_SPOT.z, '#ffb400');
    (Adding them to PUBLIC_VEHICLES also excludes them from the shop
    (L3627 filter) and includes them in the L2754 vehicle loop.
    spawnPublicVehicle already sets bounds + groundHeight and registers
    in cars[]; enter/exit, nearestCar and HUD pick them up unchanged.)

P4 — index.html (crane controls; HUD panel + keys):
    Keys (keydown handler, next to the KeyL lights block ~L2222; J/K/I/O/U/Y
    are FREE — KeyH horn, KeyL lights, KeyC punch, KeyM map, KeyN photo):
        if (mode === 'drive' && activeCar && activeCar.model === 'craneTruck') {
          if (e.code === 'KeyJ') craneInput.slew = -1;
          if (e.code === 'KeyK') craneInput.slew = 1;
          if (e.code === 'KeyI') craneInput.luff = 1;
          if (e.code === 'KeyO') craneInput.luff = -1;
          if (e.code === 'KeyU') craneInput.hook = 1;   // hook up
          if (e.code === 'KeyY') craneInput.hook = -1;  // hook down
        }
    and on keyup clear the matching craneInput field to 0. Telescope:
    hold Shift+J/K? — NO, keep it simple: telescope is the 6th HUD button
    pair (see below); keys cover slew/luff/hook only. Feed into the drive
    input each frame: input.crane = craneInput (next to where input.steer
    is built for the drive branch).
    HUD: a #cranePanel div (6 buttons: ⟲ SLEW / SLEW ⟳ / BOOM ▲ / BOOM ▼ /
    HOOK ▲ / HOOK ▼, each with English + Urdu label, e.g. 'BOOM ▲ / بوم اوپر'),
    shown ONLY when mode === 'drive' && activeCar.model === 'craneTruck'
    (same show/hide pattern as the bus gear panel). Buttons set
    craneInput fields on touchstart/mousedown and clear on end.
    The arm works while PARKED too (crane.update runs in update() either
    way) — the panel shows whenever the player is IN the crane truck.

P5 — index.html (map POIs, next to the Park poi() ~L4418):
        poi(175, -220, '#7dff5e', '🚜 Farm', 0, -26, 'center');
        poi(168, -220.1, '#7dff5e', '🚜 Tractor', 0, -26, 'center');
        poi(188, -201, '#ffb400', '🏗️ Crane Truck', 0, -26, 'center');
    (Use the same poi() signature as the Park line; adjust the label
    offsets if they collide with the Park/Cricket labels on the map.)

P6 — sw.js (coordinator only, at deploy): add 'modules/city-special.js'
    to the CORE cache list; bump cache gcc-v14 -> gcc-v15.

P7 — No shop change: tractor + craneTruck are FREE public vehicles
    (price 0, like bus/rickshaw). Do NOT add them to CAR_SHOP for sale.
    Do NOT add a mission for them in R13 (W13 audit may add one later).

HONEST LIMITS (recorded, not faked):
  - The crane arm is REAL animation (slew/luff/telescope/hook all move
    and are verified in the harness) — but the hook carries NO load: no
    cargo pickup/drop physics in R13 (no load attachment, no weight
    simulation). A lift-a-crate interaction is future work.
  - Full GTA 5 rendered-video realism is impossible in a phone browser
    game; the models push the procedural bar (treaded wheels, glazed cab,
    sectional boom) as high as the phone holds smoothly. Visual proof is
    by CDP screenshot where machine load allows — see harness notes.
========================================================================== */
