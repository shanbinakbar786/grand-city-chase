// ============================================================================
// Grand City Chase — CITY UTILITY (ROUND 13, W19)
// Fire truck + garbage truck: drivable emergency/utility vehicles, an AI
// garbage truck that runs a collection route, a fire station, and a
// bin-fire event the player extinguishes with the fire truck's hose.
//
// PATTERN (same as W15 city-rescue.js): this module NEVER touches
// AudioSystem, toasts, coins or the page — sirens go through
// setSirenCallback(fn), toasts/coins through setEventCallback(ev).
// The coordinator wires audio.siren / showToast / missionSystem.addCoins.
// Vehicles.js registration + index.html spawn/E-enter/HUD are PATCH
// SPECS in r13-w19-notes.md — this module does not edit those files.
//
// SCOPE NOTES
// - W0 has sourced NO fire/garbage GLB yet (manifest empty), so both
//   trucks are PROCEDURAL. Curved cab noses (CatmullRom profile prism,
//   same technique as vehicles.js profilePrism, own code), a rounded
//   compactor body, roof ladder, lift arms and EN+UR decals push the
//   realism bar as far as a phone browser holds smoothly.
// - Garbage route: ring-road OUTER lane (±302.5) counter-clockwise.
//   Traffic cars run ONLY the avenues (never the ring); buses run the
//   INNER lane (±297.5) clockwise — so the AI truck never shares a
//   lane with a bus or a traffic car, and dwelling at a bin stop
//   blocks nobody. It also yields if a bus / the player is ahead.
// - Fire event: ONE bin fire at a time on a pavement bin (3 spots,
//   cycles). No collider, NPCs ignore it, missions never blocked.
// - NEVER touches traffic/missions/police, M7 night gate or fog.
// ============================================================================

export const FIRE_STATION = {
  id: 'fire-station',
  name: 'Fire Station',
  nameUr: 'فائر اسٹیشن',
  center: { x: -65, z: -55 },
  // Mirrors the police station (-65,55): footprint x -75..-55,
  // z -62..-48, door SOUTH face (z=-48) onto the forecourt.
  minX: -75, maxX: -55, minZ: -62, maxZ: -48,
  doorPos: { x: -65, z: -48 },
  forecourt: { minX: -75, maxX: -55, minZ: -48, maxZ: -40 },
};

export const FIRE_TRUCK_SPOT = { x: -65, z: -42, rotY: 0 }; // forecourt, nose south (+z) to the EW avenue
export const GARBAGE_DEPOT_SPOT = { x: -280, z: 270, rotY: 0 }; // industrial main road (clear z 260..300), nose south

// Ring-road collection route: outer lane, counter-clockwise
// (south side eastbound -> east side northbound -> north side
// westbound -> west side southbound). Bins sit on the verge 5.5 m
// outside the lane, off the asphalt (road edge is ±305).
export const GARBAGE_STOPS = [
  { name: 'South Ring', nameUr: 'جنوبی رنگ روڈ', x: 0, z: 302.5, bin: { x: 0, z: 308 } },
  { name: 'East Ring', nameUr: 'مشرقی رنگ روڈ', x: 302.5, z: 0, bin: { x: 308, z: 0 } },
  { name: 'North Ring', nameUr: 'شمالی رنگ روڈ', x: 0, z: -302.5, bin: { x: 0, z: -308 } },
  { name: 'West Ring', nameUr: 'مغربی رنگ روڈ', x: -302.5, z: 0, bin: { x: -308, z: 0 } },
];
export const GARBAGE_ROUTE = { name: 'Ring Road Collection', lane: 302.5, cruiseKmh: 26, dwellSeconds: 4 };

// Pavement bin-fire spots (clear of avenue trees at ±8.2 and of
// tower faces at |x| 10.2). One fire active at a time, cycles A->B->C.
export const FIRE_SPOTS = [
  { x: 6.5, z: 40, label: 'Downtown — NS avenue' },
  { x: -6.5, z: -40, label: 'Downtown — NS avenue' },
  { x: 40, z: 6.5, label: 'Downtown — EW avenue' },
];
export const FIRE_REWARD_COINS = 50;
export const FIRE_HOSE_RANGE = 14; // m — hose sprays inside this range
export const FIRE_RESPAWN_SECONDS = 90;

export const UTILITY_LABELS = {
  fireTruck: { en: 'Fire Truck', ur: 'فائر ٹرک' },
  garbageTruck: { en: 'Garbage Truck', ur: 'کوڑا ٹرک' },
  fireStation: { en: 'Fire Station', ur: 'فائر اسٹیشن' },
  garbageDepot: { en: 'Garbage Depot', ur: 'کوڑا ڈپو' },
  fireReported: { en: 'Fire reported downtown — take the fire truck!', ur: 'شہر میں آگ لگی ہے — فائر ٹرک لے کر جائیں!' },
  fireOut: { en: 'Fire out! Well done, firefighter! +50 coins', ur: 'آگ بجھ گئی! شاباش! +50 سکے' },
  hoseSpraying: { en: 'Hose spraying — keep it on the fire!', ur: 'پانی چل رہا ہے — آگ پر رکھیں!' },
  driveCloser: { en: 'Fire ahead — drive the fire truck closer!', ur: 'آگ آگے ہے — فائر ٹرک قریب لے جائیں!' },
  collecting: { en: 'Collecting bins on the ring road', ur: 'رنگ روڈ پر کوڑا اٹھایا جا رہا ہے' },
};

// ---------------------------------------------------------------------------
// Small helpers (local — no dependency on vehicles.js internals)
// ---------------------------------------------------------------------------
// Materials are made inline by the builders below with the passed-in THREE.

// Curved side silhouette: CatmullRom through (z, y) control points,
// extruded across the width. Same technique as vehicles.js
// profilePrism, written fresh here (own code, no import).
function profilePrism(THREE, group, points, width, mat, samples = 16) {
  const v3 = points.map(([z, y]) => new THREE.Vector3(z, y, 0));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal');
  let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [z, y] of points) {
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const pts = curve.getPoints(samples).map((p) => new THREE.Vector2(
    THREE.MathUtils.clamp(p.x, minZ, maxZ),
    THREE.MathUtils.clamp(p.y, minY, maxY)));
  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, steps: 1 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2, 0, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  group.add(m);
  return m;
}

// EN + UR side decal on a canvas texture. Guarded: if the canvas is
// unavailable (headless stub without a real 2D context) the decal is
// simply skipped — the truck still builds.
function textDecal(THREE, lines, w = 512, h = 128) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = 'bold 64px sans-serif';
    g.fillText(lines[0] || '', w / 2, h * 0.32);
    if (lines[1]) {
      g.font = 'bold 44px sans-serif';
      g.fillText(lines[1], w / 2, h * 0.74);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  } catch (e) { return null; }
}

function addDecal(THREE, group, tex, x, y, z, ry, w = 2.2, h = 0.55) {
  if (!tex) return null;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  group.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// Shared truck parts: wheels (6: front axle + dual rear axle), steering
// wheel, mirrors with stalks, head/tail light mats.
// ---------------------------------------------------------------------------
function buildWheels(THREE, group, opts) {
  const { radius = 0.45, frontZ = 2.6, rearZ1 = -1.9, rearZ2 = -2.9, halfW = 1.05 } = opts || {};
  const wheelPivots = [];
  const frontPivots = [];
  const wheels = [];
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  for (const [wx, wz, front] of [
    [-halfW, frontZ, true], [halfW, frontZ, true],
    [-halfW, rearZ1, false], [halfW, rearZ1, false],
    [-halfW, rearZ2, false], [halfW, rearZ2, false],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, radius, wz);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.32, 16), tyreMat);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    pivot.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.34, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    pivot.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, 0.36, 8), tyreMat);
    hub.rotation.z = Math.PI / 2;
    pivot.add(hub);
    group.add(pivot);
    wheelPivots.push(pivot);
    wheels.push(pivot);
    if (front) frontPivots.push(pivot);
  }
  return { wheelPivots, frontPivots, wheels };
}

function addSteeringWheel(THREE, group, darkMat, x, y, z) {
  const mount = new THREE.Group();
  mount.position.set(x, y, z);
  mount.rotation.x = -0.45;
  const spin = new THREE.Group();
  mount.add(spin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18), darkMat);
  spin.add(rim);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), darkMat);
    spoke.position.set(Math.sin(a) * 0.1, -Math.cos(a) * 0.1, 0);
    spoke.rotation.z = a;
    spin.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), darkMat);
  hub.rotation.x = Math.PI / 2;
  spin.add(hub);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), darkMat);
  column.rotation.x = 1.1;
  column.position.set(0, -0.12, -0.12);
  mount.add(column);
  group.add(mount);
  group.userData.steerWheelSpin = spin;
  return spin;
}

function addMirrors(THREE, group, darkMat, x, y, z) {
  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.05), darkMat);
    stalk.position.set(s * (x - 0.1), y, z);
    group.add(stalk);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.3), darkMat);
    mir.position.set(s * x, y, z);
    mir.castShadow = true;
    group.add(mir);
  }
}

// Roof light bar: dark base + 4 lenses (red/blue/red/blue). Returns
// { red: [mats], blue: [mats] } — the flashing pair.
function addLightBar(THREE, group, x, y, z) {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.45), baseMat);
  base.position.set(x, y, z);
  base.castShadow = true;
  group.add(base);
  const red = [], blue = [];
  const cols = [0xff2020, 0x2060ff, 0xff2020, 0x2060ff];
  for (let i = 0; i < 4; i++) {
    const isRed = i % 2 === 0;
    const lm = new THREE.MeshStandardMaterial({
      color: isRed ? 0x7a0d0d : 0x0d1a7a,
      emissive: cols[i], emissiveIntensity: 0.4, roughness: 0.3,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.4), lm);
    lens.position.set(x - 0.63 + i * 0.42, y + 0.12, z);
    group.add(lens);
    (isRed ? red : blue).push(lm);
  }
  return { red, blue };
}

// ---------------------------------------------------------------------------
// FIRE TRUCK — buildFireTruckMeshes(THREE, mats)
// 2.5 wide (2.8 incl. mirrors) x 3.27 high (ladder) x 7.8 long
// (bumpers). Returns the exact shape
// buildCarMeshes returns, so W1 can call it from buildCarMeshes.
// Local forward is +z (nose +z), like every other vehicle.
// ---------------------------------------------------------------------------
export function buildFireTruckMeshes(THREE, mats = {}) {
  const group = new THREE.Group();
  group.name = 'FireTruck';
  const bodyMat = mats.bodyMat || new THREE.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.3, metalness: 0.5 });
  const glassMat = mats.glassMat || new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 });
  const darkMat = mats.darkMat || new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4, metalness: 0.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.45 });
  const lightMats = { head: [], tail: [] };
  function box(mat, x, y, z, sx, sy, sz, rx = 0, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    m.castShadow = true;
    group.add(m);
    return m;
  }
  // --- Chassis / body: curved cab nose + tall rear body -------------------
  // Curved cab profile (rear -> roof -> sloped nose -> underside):
  // the sloped nose is what makes it read as a real truck, not a box.
  profilePrism(THREE, group, [
    [1.9, 0.35], [1.9, 2.55], [2.35, 2.55], [3.35, 2.35],
    [3.75, 1.15], [3.8, 0.35],
  ], 2.4, bodyMat);
  box(bodyMat, 0, 0.75, 0, 2.4, 0.8, 7.6); // lower chassis skirt, full length
  box(bodyMat, 0, 1.85, -1.6, 2.45, 1.9, 4.4); // rear body (z -3.8..0.6)
  box(bodyMat, 0, 2.9, -1.6, 2.3, 0.3, 4.2); // roof cap over the body
  // --- Glass: sloped windshield + cab side windows ------------------------
  box(glassMat, 0, 2.05, 3.28, 2.0, 0.75, 0.06, -0.32); // windshield, sloped with the nose
  box(glassMat, -1.22, 1.95, 2.35, 0.04, 0.6, 0.9); // cab window L
  box(glassMat, 1.22, 1.95, 2.35, 0.04, 0.6, 0.9); // cab window R
  box(glassMat, -1.24, 2.1, -1.6, 0.04, 0.6, 1.8); // body window L
  box(glassMat, 1.24, 2.1, -1.6, 0.04, 0.6, 1.8); // body window R
  // --- White stripe + side decals (no real logos) -------------------------
  box(stripeMat, -1.24, 1.05, -1.6, 0.03, 0.25, 4.4);
  box(stripeMat, 1.24, 1.05, -1.6, 0.03, 0.25, 4.4);
  box(stripeMat, 0, 1.05, -3.82, 2.45, 0.25, 0.03);
  const decalTex = textDecal(THREE, ['FIRE', 'فائر بریگیڈ']);
  addDecal(THREE, group, decalTex, -1.26, 1.6, -1.6, -Math.PI / 2, 2.4, 0.6);
  addDecal(THREE, group, decalTex, 1.26, 1.6, -1.6, Math.PI / 2, 2.4, 0.6);
  // --- Compartment doors: seams + handles down both sides -----------------
  for (const s of [-1, 1]) {
    for (const dz of [-3.0, -1.9, -0.8]) {
      box(darkMat, s * 1.24, 1.7, dz, 0.03, 1.15, 0.02); // door seam
      box(chromeMat, s * 1.26, 1.7, dz + 0.42, 0.03, 0.05, 0.3); // handle
    }
  }
  // --- Roof ladder on a turntable (the fire-truck read) --------------------
  box(darkMat, 0, 2.98, -1.6, 1.2, 0.12, 1.2); // turntable base
  const ladderMat = new THREE.MeshStandardMaterial({ color: 0xc8c8ce, roughness: 0.3, metalness: 0.85 });
  for (const s of [-1, 1]) {
    box(ladderMat, s * 0.45, 3.2, -1.6, 0.08, 0.14, 4.0); // rails
  }
  for (let i = 0; i < 12; i++) {
    box(ladderMat, 0, 3.2, -3.45 + i * 0.34, 0.82, 0.06, 0.07); // rungs
  }
  // --- Light bar + corner beacons ------------------------------------------
  const emergencyMats = addLightBar(THREE, group, 0, 2.72, 2.2);
  // --- Grille, bumper, mirrors, exhaust stack ------------------------------
  box(chromeMat, 0, 0.62, 3.82, 1.4, 0.3, 0.06); // grille
  box(darkMat, 0, 0.62, 3.84, 0.9, 0.16, 0.04);
  box(chromeMat, 0, 0.42, 3.82, 2.4, 0.22, 0.12); // front bumper
  box(chromeMat, 0, 0.42, -3.82, 2.4, 0.22, 0.12); // rear bumper
  addMirrors(THREE, group, darkMat, 1.35, 2.15, 2.5);
  // Vertical chrome exhaust stack behind the cab (right side).
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), chromeMat);
  stack.position.set(1.15, 2.2, 1.55);
  stack.castShadow = true;
  group.add(stack);
  // Rear hose bed: dark opening + coiled hose (torus) at the back.
  box(darkMat, 0, 2.45, -3.78, 1.8, 0.7, 0.06);
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xe8c84a, roughness: 0.7 }));
  hose.position.set(0, 2.45, -3.82);
  hose.castShadow = true;
  group.add(hose);
  // --- Headlights (pale) + taillights (red) --------------------------------
  for (const sx of [-0.85, 0.85]) {
    const hm = new THREE.MeshBasicMaterial({ color: 0x555548 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.06), hm);
    head.position.set(sx, 0.78, 3.83);
    group.add(head);
    lightMats.head.push(hm);
    const tm = new THREE.MeshBasicMaterial({ color: 0x4a0d0d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.06), tm);
    tail.position.set(sx, 1.5, -3.83);
    group.add(tail);
    lightMats.tail.push(tm);
  }
  // --- Wheels (6) + steering wheel ------------------------------------------
  const { wheelPivots, frontPivots, wheels } = buildWheels(THREE, group, {
    radius: 0.45, frontZ: 2.6, rearZ1: -1.9, rearZ2: -2.9, halfW: 1.05,
  });
  const steerWheelSpin = addSteeringWheel(THREE, group, darkMat, -0.6, 1.85, 2.3);
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = wheelPivots;
  group.userData.emergencyMats = emergencyMats;
  group.userData.steerWheelSpin = steerWheelSpin;
  // ROUND 13 (W13 FIX): real headlight beam (was beam: null — same crash as the ambulance).
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.9, 2.8);
  beam.target.position.set(0, 0, 14.8);
  group.add(beam);
  group.add(beam.target);
  return {
    group, wheels, frontPivots, wheelRadius: 0.45,
    beam, leanGroup: null, rider: null,
    mainRotor: null, tailRotor: null, beaconMat: null, crankGroup: null,
    glbMissing: [],
    lightMats, emergencyMats, steerWheelSpin,
  };
}

// ---------------------------------------------------------------------------
// GARBAGE TRUCK — buildGarbageTruckMeshes(THREE, mats)
// 2.5 wide (2.8 incl. mirrors) x 3.8 high (rounded compactor roof)
// x 7.7 long (bumpers + lift claws). Compactor body with a ROUNDED top
// (half-cylinder along the length). Rear tailgate + lift arms are
// separate pivots so the AI collection animation can move them.
// ---------------------------------------------------------------------------
export function buildGarbageTruckMeshes(THREE, mats = {}) {
  const group = new THREE.Group();
  group.name = 'GarbageTruck';
  const bodyMat = mats.bodyMat || new THREE.MeshStandardMaterial({ color: 0x0e7a5f, roughness: 0.35, metalness: 0.5 });
  const glassMat = mats.glassMat || new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 });
  const darkMat = mats.darkMat || new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4, metalness: 0.3 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.45 });
  const lightMats = { head: [], tail: [] };
  function box(mat, x, y, z, sx, sy, sz, rx = 0, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    m.castShadow = true;
    group.add(m);
    return m;
  }
  // --- Cab: curved nose (same profile technique as the fire truck) --------
  profilePrism(THREE, group, [
    [1.9, 0.35], [1.9, 2.4], [2.3, 2.4], [3.2, 2.2],
    [3.55, 1.15], [3.6, 0.35],
  ], 2.4, whiteMat);
  box(whiteMat, 0, 0.75, 0, 2.4, 0.8, 7.2); // lower chassis skirt
  box(whiteMat, 0, 1.55, 2.2, 2.3, 1.1, 1.3); // cab block behind the nose
  // --- Glass ----------------------------------------------------------------
  box(glassMat, 0, 1.95, 3.08, 2.0, 0.7, 0.06, -0.3); // windshield, sloped
  box(glassMat, -1.22, 1.85, 2.2, 0.04, 0.55, 0.8); // cab window L
  box(glassMat, 1.22, 1.85, 2.2, 0.04, 0.55, 0.8); // cab window R
  // --- Compactor body: box + ROUNDED roof (half-cylinder, lengthwise) ------
  box(bodyMat, 0, 1.6, -1.55, 2.5, 1.9, 4.5); // main compactor box (z -3.8..0.7)
  const roofGeo = new THREE.CylinderGeometry(1.25, 1.25, 4.5, 12, 1, false, 0, Math.PI);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.rotation.z = Math.PI / 2; // axis -> along z (length)
  roof.rotation.y = Math.PI / 2; // half-cylinder opening faces down
  roof.position.set(0, 2.55, -1.55);
  roof.castShadow = true;
  group.add(roof);
  // Top hopper rails along the roof.
  box(darkMat, -0.9, 3.15, -1.55, 0.12, 0.12, 4.3);
  box(darkMat, 0.9, 3.15, -1.55, 0.12, 0.12, 4.3);
  // --- Yellow stripe + decals ----------------------------------------------
  box(stripeMat, -1.26, 1.05, -1.55, 0.03, 0.22, 4.5);
  box(stripeMat, 1.26, 1.05, -1.55, 0.03, 0.22, 4.5);
  box(stripeMat, 0, 1.05, -3.82, 2.5, 0.22, 0.03);
  const decalTex = textDecal(THREE, ['CITY CLEAN', 'صفائی']);
  addDecal(THREE, group, decalTex, -1.28, 1.75, -1.55, -Math.PI / 2, 2.4, 0.6);
  addDecal(THREE, group, decalTex, 1.28, 1.75, -1.55, Math.PI / 2, 2.4, 0.6);
  // --- Rear tailgate + lift arms (pivots — animated during collection) -----
  const tailgate = new THREE.Group();
  tailgate.position.set(0, 1.6, -3.8);
  const tg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.9, 0.18), bodyMat);
  tg.castShadow = true;
  tailgate.add(tg);
  const tgStripe = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.2), stripeMat);
  tgStripe.position.set(0, 0.6, 0);
  tailgate.add(tgStripe);
  group.add(tailgate);
  const liftArms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.9, 1.0, -3.75);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), darkMat);
    bar.position.set(0, -0.4, -0.05);
    bar.castShadow = true;
    arm.add(bar);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.4), chromeMat);
    claw.position.set(0, -0.85, -0.05);
    arm.add(claw);
    group.add(arm);
    liftArms.push(arm);
  }
  // --- Grille, bumpers, mirrors, steps --------------------------------------
  box(chromeMat, 0, 0.62, 3.62, 1.4, 0.3, 0.06);
  box(darkMat, 0, 0.62, 3.64, 0.9, 0.16, 0.04);
  box(chromeMat, 0, 0.42, 3.62, 2.4, 0.22, 0.12);
  box(darkMat, 0, 0.42, -3.85, 2.4, 0.22, 0.12);
  addMirrors(THREE, group, darkMat, 1.35, 2.05, 2.4);
  box(darkMat, -1.0, 0.35, 2.4, 0.5, 0.08, 0.4); // cab step L
  box(darkMat, 1.0, 0.35, 2.4, 0.5, 0.08, 0.4); // cab step R
  // --- Headlights + taillights ----------------------------------------------
  for (const sx of [-0.85, 0.85]) {
    const hm = new THREE.MeshBasicMaterial({ color: 0x555548 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.06), hm);
    head.position.set(sx, 0.78, 3.63);
    group.add(head);
    lightMats.head.push(hm);
    const tm = new THREE.MeshBasicMaterial({ color: 0x4a0d0d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.06), tm);
    tail.position.set(sx, 1.5, -3.95);
    group.add(tail);
    lightMats.tail.push(tm);
  }
  // --- Wheels (6) + steering wheel -------------------------------------------
  const { wheelPivots, frontPivots, wheels } = buildWheels(THREE, group, {
    radius: 0.45, frontZ: 2.5, rearZ1: -1.8, rearZ2: -2.8, halfW: 1.05,
  });
  const steerWheelSpin = addSteeringWheel(THREE, group, darkMat, -0.6, 1.8, 2.2);
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = wheelPivots;
  group.userData.steerWheelSpin = steerWheelSpin;
  group.userData.liftArms = liftArms;
  group.userData.tailgate = tailgate;
  // ROUND 13 (W13 FIX): real headlight beam (was beam: null — same crash as the ambulance).
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.9, 2.7);
  beam.target.position.set(0, 0, 14.7);
  group.add(beam);
  group.add(beam.target);
  return {
    group, wheels, frontPivots, wheelRadius: 0.45,
    beam, leanGroup: null, rider: null,
    mainRotor: null, tailRotor: null, beaconMat: null, crankGroup: null,
    glbMissing: [],
    lightMats, emergencyMats: null, steerWheelSpin,
    liftArms, tailgate,
  };
}

// ---------------------------------------------------------------------------
// Standalone Group versions (AI truck + station display + harness):
// setEmergency(on) / updateFlash(dt) / spinWheels(dist), same shape as
// W15 buildAmbulanceGroup.
// ---------------------------------------------------------------------------
export function buildFireTruckGroup(THREE, opts = {}) {
  const built = buildFireTruckMeshes(THREE, opts.mats || {});
  const { group, wheels } = built;
  let emergencyOn = false;
  let flashT = 0;
  function setEmergency(on) {
    emergencyOn = !!on;
    if (!emergencyOn) {
      for (const m of built.emergencyMats.red) m.emissiveIntensity = 0.4;
      for (const m of built.emergencyMats.blue) m.emissiveIntensity = 0.4;
    }
  }
  function updateFlash(dt) {
    if (!emergencyOn) return;
    flashT += dt || 0;
    const redOn = Math.floor(flashT * 4) % 2 === 0; // ~4 Hz alternate
    for (const m of built.emergencyMats.red) m.emissiveIntensity = redOn ? 2.2 : 0.15;
    for (const m of built.emergencyMats.blue) m.emissiveIntensity = redOn ? 0.15 : 2.2;
  }
  function spinWheels(dist) {
    const a = dist / 0.45;
    for (const p of wheels) p.rotation.x += a;
  }
  return {
    ...built, setEmergency, updateFlash, spinWheels,
    get emergencyOn() { return emergencyOn; },
  };
}

export function buildGarbageTruckGroup(THREE, opts = {}) {
  const built = buildGarbageTruckMeshes(THREE, opts.mats || {});
  const { group, wheels } = built;
  function spinWheels(dist) {
    const a = dist / 0.45;
    for (const p of wheels) p.rotation.x += a;
  }
  // Lift arms swing out + tailgate tips during a bin collection.
  // liftT 0..1: 0 = parked, 1 = fully raised (bin tipped).
  function setLift(liftT) {
    const t = THREE.MathUtils.clamp(liftT, 0, 1);
    for (const arm of built.liftArms) arm.rotation.x = -t * 1.1;
    if (built.tailgate) built.tailgate.rotation.x = t * 0.25;
  }
  return { ...built, spinWheels, setLift };
}

// ---------------------------------------------------------------------------
// Wheelie bin (route bins + the fire bin). Dark green, lidded, 2 wheels.
// ---------------------------------------------------------------------------
export function buildWheelieBin(THREE) {
  const group = new THREE.Group();
  group.name = 'WheelieBin';
  const green = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.7 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x0f3d22, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
  function box(mat, x, y, z, sx, sy, sz, rx = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    m.castShadow = true;
    group.add(m);
    return m;
  }
  box(green, 0, 0.55, 0, 0.6, 1.0, 0.6); // body
  box(green, 0, 0.62, 0, 0.64, 0.06, 0.64); // rim band
  const lid = box(lidMat, 0, 1.08, 0, 0.62, 0.07, 0.62, -0.12); // lid, slightly ajar
  lid.position.z = -0.02;
  box(dark, 0, 0.45, -0.32, 0.5, 0.08, 0.05); // handle bar
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), dark);
    w.rotation.z = Math.PI / 2;
    w.position.set(s * 0.32, 0.09, -0.28);
    group.add(w);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Ring route (counter-clockwise, outer lane). Same dense-polyline +
// pure-pursuit pattern as city-traffic.js buildRingRoute, mirrored:
// south side eastbound -> east side northbound -> north side westbound
// -> west side southbound. ~4 m spacing, corner radius 20 m.
// ---------------------------------------------------------------------------
function buildRingRouteCCW() {
  const H = GARBAGE_ROUTE.lane, R = 20;
  const pts = [];
  const push = (x, z) => pts.push({ x, z });
  for (let x = -H + R; x <= H - R; x += 4) push(x, H); // south straight, eastbound
  push(H - R, H);
  for (let a = 90; a >= 0; a -= 10) { // SE arc
    const r = (a * Math.PI) / 180;
    push(H - R + R * Math.cos(r), H - R + R * Math.sin(r));
  }
  for (let z = H - R - 4; z >= -H + R; z -= 4) push(H, z); // east straight, northbound
  push(H, -H + R);
  for (let a = 0; a >= -90; a -= 10) { // NE arc
    const r = (a * Math.PI) / 180;
    push(H - R + R * Math.cos(r), -H + R + R * Math.sin(r));
  }
  for (let x = H - R - 4; x >= -H + R; x -= 4) push(x, -H); // north straight, westbound
  push(-H + R, -H);
  for (let a = -90; a >= -180; a -= 10) { // NW arc
    const r = (a * Math.PI) / 180;
    push(-H + R + R * Math.cos(r), -H + R + R * Math.sin(r));
  }
  for (let z = -H + R + 4; z <= H - R; z += 4) push(-H, z); // west straight, southbound
  push(-H, H - R);
  for (let a = 180; a >= 90; a -= 10) { // SW arc
    const r = (a * Math.PI) / 180;
    push(-H + R + R * Math.cos(r), H - R + R * Math.sin(r));
  }
  return pts;
}

// ---------------------------------------------------------------------------
// createUtilitySystem(ctx, opts)
// ctx: { THREE, group, addSign?, makeBlobShadow? }
// opts: { playerTruckProvided? (default false), onEvent?, onSiren?,
//   fireRespawnSeconds?, cruiseKmh? }
// Returns { update, getState, setSirenCallback, setEventCallback,
//   getHudPrompt, aiTruck, stationTruck, fire, bins, colliders,
//   stats, counts }.
// The coordinator calls update(dt, env) AFTER world.update() every
// frame, env = { playerVehicle, trafficCars, buses }.
// playerVehicle: { pos:{x,z}, speedKmh, model, vehicle } | null.
// ---------------------------------------------------------------------------
export function createUtilitySystem(ctx, opts = {}) {
  const THREE = ctx.THREE;
  const group = ctx.group;
  const stats = {
    loopsCompleted: 0, stopsVisited: 0, binsCollected: 0,
    firesExtinguished: 0, firesReported: 0, hoseSeconds: 0,
  };
  let sirenCallback = typeof opts.onSiren === 'function' ? opts.onSiren : null;
  let eventCallback = typeof opts.onEvent === 'function' ? opts.onEvent : null;
  let sirenOn = false;
  function setSiren(on) {
    if (on === sirenOn) return;
    sirenOn = !!on;
    try { if (sirenCallback) sirenCallback(sirenOn); } catch (e) { /* sound never breaks the game */ }
  }
  function emit(ev) {
    try { if (eventCallback) eventCallback(ev); } catch (e) { /* toast never breaks the game */ }
  }

  // --- Fire station ---------------------------------------------------------
  const colliders = [{ minX: FIRE_STATION.minX, maxX: FIRE_STATION.maxX, minZ: FIRE_STATION.minZ, maxZ: FIRE_STATION.maxZ }];
  const station = new THREE.Group();
  station.name = 'FireStation';
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c3a2a, roughness: 0.85 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d8, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.7 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.5, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.7 });
  function sbox(mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    station.add(m);
    return m;
  }
  sbox(brickMat, 0, 4, 0, 20, 8, 14); // main hall
  sbox(creamMat, 0, 0.6, 0, 20.4, 1.2, 14.4); // plinth
  sbox(roofMat, 0, 8.3, 0, 20.6, 0.6, 14.6); // roof slab
  sbox(roofMat, 0, 8.9, 0, 20.6, 0.5, 1.2); // parapet front
  // Two garage doors on the SOUTH face (z=-48 world), with panel seams.
  for (const dx of [-5, 5]) {
    sbox(doorMat, dx, 2.6, 7.05, 7.5, 5.2, 0.15);
    for (let i = 1; i < 5; i++) {
      sbox(darkMat, dx, 0.6 + i * 1.0, 7.14, 7.4, 0.06, 0.04);
    }
  }
  // Windows on the upper floor + door on the south face.
  for (const dx of [-8.5, -2.5, 2.5, 8.5]) {
    sbox(glassMat, dx, 6.4, 7.05, 1.6, 1.2, 0.1);
  }
  sbox(darkMat, 0, 1.5, 7.05, 1.4, 3.0, 0.15); // personnel door
  // Hose tower (tall thin box, west end) + white sign band.
  sbox(brickMat, -8.5, 7.5, -5, 3, 7, 3);
  sbox(roofMat, -8.5, 11.2, -5, 3.4, 0.5, 3.4);
  sbox(glassMat, -8.5, 9.5, -3.4, 1.4, 1.0, 0.1);
  sbox(creamMat, 0, 7.6, 7.08, 12, 0.9, 0.08); // sign band
  station.position.set(FIRE_STATION.center.x, 0, FIRE_STATION.center.z);
  group.add(station);
  if (typeof ctx.addSign === 'function') {
    try { ctx.addSign('FIRE STATION', '#ff4040', FIRE_STATION.center.x, 3.1, FIRE_STATION.center.z + 8.5, 0, 2.6); } catch (e) {}
    try { ctx.addSign('فائر اسٹیشن', '#ffd27a', FIRE_STATION.center.x, 2.2, FIRE_STATION.center.z + 8.5, 0, 2.2); } catch (e) {}
  }

  // --- Station fire truck (visual placeholder; skipped when the
  // coordinator spawns the drivable one via createVehicle, SPEC 3e) ---
  let stationTruck = null;
  if (!opts.playerTruckProvided) {
    stationTruck = buildFireTruckGroup(THREE, {});
    stationTruck.group.position.set(FIRE_TRUCK_SPOT.x, 0, FIRE_TRUCK_SPOT.z);
    stationTruck.group.rotation.y = FIRE_TRUCK_SPOT.rotY;
    group.add(stationTruck.group);
  }

  // --- AI garbage truck + route bins -----------------------------------------
  const ringRoute = buildRingRouteCCW();
  const aiTruck = buildGarbageTruckGroup(THREE, {});
  const aiStart = GARBAGE_STOPS[0]; // South stop, heading east
  aiTruck.group.position.set(aiStart.x, 0, aiStart.z);
  aiTruck.group.rotation.y = Math.PI / 2; // nose east (+x)
  group.add(aiTruck.group);
  if (typeof ctx.addSign === 'function') {
    try { ctx.addSign('GARBAGE DEPOT', '#7dff5e', GARBAGE_DEPOT_SPOT.x, 3.1, GARBAGE_DEPOT_SPOT.z, 0, 2.6); } catch (e) {}
  }
  function nearestRouteIndex(x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < ringRoute.length; i++) {
      const dx = ringRoute[i].x - x, dz = ringRoute[i].z - z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  const aiDrive = {
    x: aiStart.x, z: aiStart.z, rotY: Math.PI / 2,
    dx: 1, dz: 0, speed: 0,
    routeIdx: (nearestRouteIndex(aiStart.x, aiStart.z) + 1) % ringRoute.length,
    nextStop: 1, // South stop is the start; East is next
    dwellUntil: 0, dwellStop: -1,
    cruise: (opts.cruiseKmh || GARBAGE_ROUTE.cruiseKmh) / 3.6,
  };
  // Route bins: one per stop, on the verge. binState drives the
  // collect animation (slide -> tip -> return) during the dwell.
  const bins = GARBAGE_STOPS.map((s, i) => {
    const mesh = buildWheelieBin(THREE);
    mesh.position.set(s.bin.x, 0, s.bin.z);
    // Face the road (toward the stop point).
    mesh.rotation.y = Math.atan2(s.x - s.bin.x, s.z - s.bin.z);
    group.add(mesh);
    return { mesh, stop: s, stopIdx: i, home: { x: s.bin.x, z: s.bin.z }, homeRotY: mesh.rotation.y, phase: 0, animating: false, collected: false };
  });

  // --- Fire event -------------------------------------------------------------
  const fireRespawnSeconds = opts.fireRespawnSeconds || FIRE_RESPAWN_SECONDS;
  const fireGroup = new THREE.Group();
  fireGroup.name = 'BinFire';
  const fireBin = buildWheelieBin(THREE);
  fireGroup.add(fireBin);
  const flameMats = [];
  const flameCones = [];
  const flameCols = [0xff6a00, 0xffc400, 0xff3d00];
  for (let i = 0; i < 3; i++) {
    const fm = new THREE.MeshStandardMaterial({
      color: flameCols[i], emissive: flameCols[i], emissiveIntensity: 2.0,
      transparent: true, opacity: 0.9, roughness: 0.6,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42 - i * 0.09, 1.3 - i * 0.22, 8), fm);
    cone.position.set((i - 1) * 0.12, 1.55 - i * 0.08, (i % 2 ? 0.08 : -0.08));
    fireGroup.add(cone);
    flameCones.push(cone);
    flameMats.push(fm);
  }
  // Glow disc under the fire (reads at night too — emissive, not a light).
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0.35 });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 12), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  fireGroup.add(glow);
  // Smoke: 5 grey puffs rising in a loop.
  const smokePuffs = [];
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0x555555, transparent: true, opacity: 0.4, roughness: 1 });
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), smokeMat.clone());
    puff.position.set(0, 2 + i * 0.5, 0);
    fireGroup.add(puff);
    smokePuffs.push(puff);
  }
  // Water jet: stretched cone from the truck nose to the fire + splash disc.
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0x4db2ff, transparent: true, opacity: 0.75, roughness: 0.2, emissive: 0x1a66cc, emissiveIntensity: 0.6,
  });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.3, 1, 8), jetMat);
  jet.visible = false;
  group.add(jet);
  const splashMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.6 });
  const splash = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), splashMat);
  splash.rotation.x = -Math.PI / 2;
  splash.visible = false;
  group.add(splash);
  const fire = {
    group: fireGroup, spotIdx: 0, intensity: 1, active: true,
    respawnAt: 0, extinguishedAt: 0, reported: false,
  };
  function placeFire(spotIdx) {
    const s = FIRE_SPOTS[spotIdx];
    fireGroup.position.set(s.x, 0, s.z);
    fire.spotIdx = spotIdx;
    fire.intensity = 1;
    fire.active = true;
    fire.reported = false;
    fireGroup.visible = true;
    for (const c of flameCones) c.visible = true;
    glow.visible = true;
  }
  placeFire(0);
  group.add(fireGroup);
  stats.firesReported = 1;

  // --- Update ------------------------------------------------------------------
  let now = 0;
  let lastPlayerVehicle = null; // vehicle object the player is driving (for siren edge)
  const _v = { x: 0, z: 0 };

  function update(dt, env = {}) {
    if (!dt || dt <= 0) return;
    dt = Math.min(dt, 0.25); // clamp tab-switch spikes
    now += dt;
    try { updateGarbage(dt, env); } catch (e) { /* one bad step never breaks the frame */ }
    try { updateFire(dt, env); } catch (e) { /* one bad step never breaks the frame */ }
    try { updateSirenAndLights(dt, env); } catch (e) { /* sound/lights never break the game */ }
  }

  function updateGarbage(dt, env) {
    const truck = aiDrive;
    const cruise = truck.cruise;
    let desired = cruise;
    // Dwelling at a bin stop: hold still, run the collect animation.
    if (now < truck.dwellUntil) {
      desired = 0;
      const stopIdx = truck.dwellStop;
      const bin = bins[stopIdx];
      const elapsed = truck.dwellSeconds - (truck.dwellUntil - now); // 0..dwell
      if (bin) {
        // Phase 0-1 s: slide bin from the kerb to the truck rear.
        // Phase 1-2.5 s: lift arms raise + bin tips into the hopper.
        // Phase 2.5-3.8 s: bin returns to the kerb (finishes BEFORE
        // the dwell ends, so the count can never be lost to the
        // dwell/driving branch switch).
        bin.animating = true;
        const rearX = truck.x - truck.dx * 4.4, rearZ = truck.z - truck.dz * 4.4;
        if (elapsed < 1) {
          const k = elapsed / 1;
          bin.mesh.position.set(
            bin.home.x + (rearX - bin.home.x) * k, 0,
            bin.home.z + (rearZ - bin.home.z) * k);
          bin.mesh.rotation.x = 0;
        } else if (elapsed < 2.5) {
          const k = (elapsed - 1) / 1.5;
          bin.mesh.position.set(rearX, 0.4 + k * 0.9, rearZ);
          bin.mesh.rotation.x = -k * 2.0; // tip into the hopper
          aiTruck.setLift(k);
        } else {
          const k = Math.min(1, (elapsed - 2.5) / 1.3);
          bin.mesh.position.set(
            rearX + (bin.home.x - rearX) * k, 1.3 * (1 - k),
            rearZ + (bin.home.z - rearZ) * k);
          bin.mesh.rotation.x = -2.0 * (1 - k);
          aiTruck.setLift(1 - k);
          if (k >= 1 && !bin.collected) {
            bin.collected = true;
            bin.animating = false;
            stats.binsCollected++;
          }
        }
      }
    } else {
      // Dwell over (or never started): any bin left mid-animation is
      // snapped home and counted — the collection can never be lost.
      for (const bin of bins) {
        if (bin.animating) {
          bin.mesh.position.set(bin.home.x, 0, bin.home.z);
          bin.mesh.rotation.x = 0;
          bin.mesh.rotation.y = bin.homeRotY;
          bin.animating = false;
          if (!bin.collected) {
            bin.collected = true;
            stats.binsCollected++;
          }
        }
      }
      aiTruck.setLift(0);
      // Stop approach: ease to a halt at the next stop — only while
      // the stop is AHEAD (the one behind is the stop just left).
      const stop = GARBAGE_STOPS[truck.nextStop];
      const sdx = stop.x - truck.x, sdz = stop.z - truck.z;
      const stopDist = Math.hypot(sdx, sdz);
      const aheadStop = sdx * truck.dx + sdz * truck.dz;
      if (aheadStop > 0 && stopDist < 30) {
        desired = Math.min(desired, cruise * Math.max(0, (stopDist - 2) / 22));
      }
      if (stopDist < 2.5 && aheadStop > 0) {
        truck.dwellUntil = now + GARBAGE_ROUTE.dwellSeconds;
        truck.dwellStop = truck.nextStop;
        truck.dwellSeconds = GARBAGE_ROUTE.dwellSeconds;
        const bin = bins[truck.nextStop];
        if (bin) bin.collected = false;
        stats.stopsVisited++;
        if (truck.nextStop === 0) stats.loopsCompleted++;
        truck.nextStop = (truck.nextStop + 1) % GARBAGE_STOPS.length;
        desired = 0;
      }
      // Yield: hold if a bus is ahead (safety net — buses use the
      // inner lane, so this should almost never trigger) or if the
      // player vehicle is ahead. The truck NEVER blocks: it waits
      // in its own outer lane, it never stops on an avenue.
      const blockers = [];
      if (env.buses) for (const b of env.buses) blockers.push(b);
      if (env.playerVehicle && env.playerVehicle.pos) {
        blockers.push({ x: env.playerVehicle.pos.x, z: env.playerVehicle.pos.z });
      }
      for (const b of blockers) {
        const bx = (b.x !== undefined ? b.x : (b.mesh ? b.mesh.position.x : 0));
        const bz = (b.z !== undefined ? b.z : (b.mesh ? b.mesh.position.z : 0));
        const relX = bx - truck.x, relZ = bz - truck.z;
        const ahead = relX * truck.dx + relZ * truck.dz;
        const lateral = Math.abs(relX * -truck.dz + relZ * truck.dx);
        if (ahead > 0 && ahead < 10 && lateral <= 3) { desired = 0; break; }
      }
      // Corner slowing: ease off when the route ahead bends away.
      const tp0 = ringRoute[truck.routeIdx];
      if (tp0) {
        const wantRot0 = Math.atan2(tp0.x - truck.x, tp0.z - truck.z);
        let dRot0 = wantRot0 - truck.rotY;
        while (dRot0 > Math.PI) dRot0 -= 2 * Math.PI;
        while (dRot0 < -Math.PI) dRot0 += 2 * Math.PI;
        desired = Math.min(desired, cruise * THREE.MathUtils.clamp(1 - Math.abs(dRot0), 0.35, 1));
      }
    }
    if (desired < truck.speed) truck.speed = Math.max(desired, truck.speed - 6 * dt);
    else if (desired > truck.speed) truck.speed = Math.min(desired, truck.speed + 2.5 * dt);
    // Pure pursuit: steer toward the next route point, truck-slow 0.45 rad/s max.
    const tp = ringRoute[truck.routeIdx];
    if (tp) {
      const tdx = tp.x - truck.x, tdz = tp.z - truck.z;
      if (Math.hypot(tdx, tdz) < 5) truck.routeIdx = (truck.routeIdx + 1) % ringRoute.length;
      const wantRot = Math.atan2(tdx, tdz);
      let dRot = wantRot - truck.rotY;
      while (dRot > Math.PI) dRot -= 2 * Math.PI;
      while (dRot < -Math.PI) dRot += 2 * Math.PI;
      truck.rotY += THREE.MathUtils.clamp(dRot, -0.45 * dt, 0.45 * dt);
    }
    truck.dx = Math.sin(truck.rotY); truck.dz = Math.cos(truck.rotY);
    const step = truck.speed * dt;
    truck.x += truck.dx * step;
    truck.z += truck.dz * step;
    aiTruck.group.position.set(truck.x, 0, truck.z);
    aiTruck.group.rotation.y = truck.rotY;
    aiTruck.spinWheels(step);
  }

  function updateFire(dt, env) {
    // Respawn: next spot after the delay.
    if (!fire.active && fire.respawnAt > 0 && now >= fire.respawnAt) {
      fire.respawnAt = 0;
      placeFire((fire.spotIdx + 1) % FIRE_SPOTS.length);
      stats.firesReported++;
      emit({ type: 'fire-reported', toast: `${UTILITY_LABELS.fireReported.en} / ${UTILITY_LABELS.fireReported.ur}` });
    }
    // Flame flicker + smoke rise while the fire burns.
    if (fire.active) {
      for (let i = 0; i < flameCones.length; i++) {
        const c = flameCones[i];
        const f = fire.intensity * (0.9 + 0.25 * Math.sin(now * 9 + i * 2.1));
        c.scale.set(Math.max(0.05, f), Math.max(0.05, f), Math.max(0.05, f));
        flameMats[i].opacity = 0.55 + 0.35 * fire.intensity;
      }
      glowMat.opacity = 0.35 * fire.intensity;
      for (let i = 0; i < smokePuffs.length; i++) {
        const p = smokePuffs[i];
        const rise = ((now * 0.7 + i * 0.55) % 1.6);
        p.position.set(Math.sin(i * 2.4) * 0.15, 2.0 + rise * 2.2, Math.cos(i * 1.7) * 0.15);
        const s = 0.5 + rise * 0.7;
        p.scale.set(s, s, s);
        p.material.opacity = 0.45 * (1 - rise / 1.6) * fire.intensity;
      }
    } else {
      // Smoke keeps drifting briefly after the fire is out.
      if (now - fire.extinguishedAt < 3) {
        for (let i = 0; i < smokePuffs.length; i++) {
          const p = smokePuffs[i];
          const rise = ((now * 0.7 + i * 0.55) % 1.6);
          p.position.set(0, 2.0 + rise * 2.2, 0);
          p.material.opacity = 0.3 * (1 - rise / 1.6);
        }
      } else {
        for (const p of smokePuffs) p.material.opacity = 0;
      }
    }
    // Hose: sprays only when the player drives the fire truck in range.
    const pv = env.playerVehicle;
    const drivingFire = !!(pv && pv.model === 'firetruck' && pv.pos);
    let spraying = false;
    if (fire.active && drivingFire) {
      const s = FIRE_SPOTS[fire.spotIdx];
      const d = Math.hypot(pv.pos.x - s.x, pv.pos.z - s.z);
      if (d < FIRE_HOSE_RANGE) {
        spraying = true;
        stats.hoseSeconds += dt;
        fire.intensity = Math.max(0, fire.intensity - 0.25 * dt);
        // Aim the jet from the truck nose to the fire.
        const v = pv.vehicle && pv.vehicle.group ? pv.vehicle.group : null;
        const tx = v ? v.position.x : pv.pos.x;
        const tz = v ? v.position.z : pv.pos.z;
        const ty = v ? v.rotation.y : 0;
        const nx = tx + Math.sin(ty) * 4.0, nz = tz + Math.cos(ty) * 4.0;
        const ax = nx, ay = 1.1, az = nz;
        const bx = s.x, by = 0.8, bz = s.z;
        const dx = bx - ax, dy = by - ay, dz = bz - az;
        const len = Math.hypot(dx, dy, dz) || 1;
        jet.visible = true;
        jet.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
        jet.scale.set(1, len, 1);
        jet.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(dx / len, dy / len, dz / len));
        splash.visible = true;
        splash.position.set(bx, 0.05, bz);
        const ss = 0.7 + 0.3 * Math.sin(now * 12);
        splash.scale.set(ss, ss, 1);
        if (fire.intensity <= 0) {
          fire.active = false;
          fire.extinguishedAt = now;
          fire.respawnAt = now + fireRespawnSeconds;
          fireGroup.visible = false;
          for (const c of flameCones) c.visible = false;
          glow.visible = false;
          jet.visible = false;
          splash.visible = false;
          stats.firesExtinguished++;
          emit({
            type: 'fire-extinguished', coins: FIRE_REWARD_COINS,
            toast: `${UTILITY_LABELS.fireOut.en} / ${UTILITY_LABELS.fireOut.ur}`,
          });
        }
      }
    }
    if (!spraying && fire.active) {
      jet.visible = false;
      splash.visible = false;
    }
  }

  function updateSirenAndLights(dt, env) {
    const pv = env.playerVehicle;
    const drivingFire = !!(pv && pv.model === 'firetruck' && pv.vehicle);
    // Siren on while the player drives the fire truck, off otherwise.
    setSiren(drivingFire);
    // Flash the player truck's light bar (~4 Hz, red/blue alternate).
    // vehicles.js does not flash emergencyMats — this module does it.
    const mats = drivingFire
      ? (pv.vehicle.group && pv.vehicle.group.userData && pv.vehicle.group.userData.emergencyMats)
      : null;
    if (mats && mats.red && mats.blue) {
      const redOn = Math.floor(now * 4) % 2 === 0;
      for (const m of mats.red) m.emissiveIntensity = redOn ? 2.2 : 0.15;
      for (const m of mats.blue) m.emissiveIntensity = redOn ? 0.15 : 2.2;
    }
    // If the player left the truck, restore its lenses to idle.
    if (!drivingFire && lastPlayerVehicle && lastPlayerVehicle.group
      && lastPlayerVehicle.group.userData && lastPlayerVehicle.group.userData.emergencyMats) {
      const em = lastPlayerVehicle.group.userData.emergencyMats;
      if (em.red) for (const m of em.red) m.emissiveIntensity = 0.4;
      if (em.blue) for (const m of em.blue) m.emissiveIntensity = 0.4;
    }
    lastPlayerVehicle = drivingFire ? pv.vehicle : null;
  }

  function getHudPrompt() {
    if (!fire.active) return null;
    const s = FIRE_SPOTS[fire.spotIdx];
    if (lastPlayerVehicle) {
      const p = lastPlayerVehicle.group.position;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < FIRE_HOSE_RANGE) return `${UTILITY_LABELS.hoseSpraying.en} / ${UTILITY_LABELS.hoseSpraying.ur}`;
      return `${UTILITY_LABELS.driveCloser.en} (${Math.round(d)} m) / ${UTILITY_LABELS.driveCloser.ur} (${Math.round(d)} میٹر)`;
    }
    return `${UTILITY_LABELS.fireReported.en} / ${UTILITY_LABELS.fireReported.ur}`;
  }

  function getState() {
    return {
      now,
      aiTruck: { x: aiDrive.x, z: aiDrive.z, rotY: aiDrive.rotY, speed: aiDrive.speed, nextStop: aiDrive.nextStop, dwelling: now < aiDrive.dwellUntil },
      fire: { active: fire.active, spotIdx: fire.spotIdx, intensity: fire.intensity, respawnAt: fire.respawnAt },
      sirenOn,
      stats: { ...stats },
    };
  }

  return {
    update, getState, getHudPrompt,
    setSirenCallback(fn) { sirenCallback = typeof fn === 'function' ? fn : null; },
    setEventCallback(fn) { eventCallback = typeof fn === 'function' ? fn : null; },
    aiTruck, stationTruck, fire, bins, colliders,
    ringRoute, aiDrive, stats,
    counts: {
      stationParts: station.children.length,
      ringRoutePoints: ringRoute.length,
      routeBins: bins.length,
      fireSpots: FIRE_SPOTS.length,
    },
  };
}
