// ============================================================================
// Grand City Chase — AIRSTRIP + FLYABLE PLANE (Worker E, round 3)
// ----------------------------------------------------------------------------
// ONE flyable plane + a small airstrip at the map edge. Our own design —
// no real-aircraft logos, trademarks or copied assets. Simple arcade
// flight: throttle to take off, steer to bank/turn, climb/descend, land
// back on the strip. No flight sim.
//
// LOCATION (chosen from the frozen map facts, CITY-PLAN.md §4-§5):
//   NE corner, runway EAST-WEST at z = -150, x 100..190 — the only
//   flat, empty stretch that breaks nothing AND gives the plane room
//   to fly:
//   - village houses end at x <= 52 (cols +/-48, half-size <= 4) and
//     the EW village dirt path ends at x = 46 — the strip clears both
//     by 48+ m; village trees / grass tufts end at x <= 90;
//   - street trees + lamps run along the avenues only (x/z = +/-5.4..8.2);
//   - ring road surface is z -104..-96: the taxiway meets it at
//     (150, -104) and the strip itself is 40 m north of it;
//   - mall box (x 102..158, z -15..15) + mall lot (x 75..185, z 5..51)
//     are 130+ m south; beach sand (x +/-100, z 100..190) is far south;
//   - boundary frontage inner faces sit exactly at +/-195: the strip
//     clears the east face by 5 m (runway ends 190) and the north face
//     by 39 m (runway north edge -156);
//   - no district covers it (village centre (0,-145) is 150 m away;
//     downtown (0,0) is ~208 m; mall (130,0) is ~150 m); spawn
//     sightline (x = 0) untouched; tram (x = 0, z -90..90) and traffic
//     lanes are far away.
//   Runway axis E-W, centre (145, -150), 90 m long (x 100..190),
//   12 m wide (z -156..-144). The plane parks at the EAST end
//   (182, -150) facing WEST (rotY = -PI/2) — take-off runs west, so
//   after liftoff (~x 126) there are 320+ m of open airspace west
//   over the village and downtown. (A north take-off was tried first
//   on paper and REJECTED: from the NE corner the plane would hit
//   the +/-195 clamp 35 m after liftoff on every single take-off.)
//   Landing is into either direction; the long final comes from the
//   WEST, heading east (approach over the village at 20 m, touchdown
//   ~x 120, rollout east to ~160). A taxiway (150, -124) joins the
//   strip to the ring road so the player can walk — or drive a car —
//   from the road to the plane. Hangar north of the strip (182, -168),
//   windsock south (140, -138), AIRSTRIP sign at the taxiway's south
//   end, facing the ring road.
//
// QUALITY BAR (owner, 29 Nov 2026): graphic design is THE top priority,
// balanced against SMOOTHNESS (#1 — no stutter, no hang). So: High-tier
// materials the phone can actually hold — glossy clearcoat paint like
// the cars (MeshPhysicalMaterial, envMapIntensity 1.2), real cast
// shadows on every plane mesh (the sun light does the work, owner
// item 9), nav lights + landing light, gold cheatline, spinner +
// prop, pitot, wheel fairings — but NO per-frame allocation (all temp
// vectors pre-allocated), no new geometry/materials in update(), no
// canvas textures (shared road texture + plain PBR colours: zero new
// texture memory, offline-safe). Detail that would cost smoothness
// was left out (no interior, no animated flaps/gear, no per-part
// damage model). Size cap is lifted (APK may reach ~800 MB) but the
// scene tris budget (<100k) still stands — this file stays far inside
// it (see BUDGETS below).
//
// APK-READY: this file uses NO browser-only APIs (no document, window,
// navigator, localStorage, fetch). Pure Three.js math + the frozen ctx.
// The coordinator must add it to sw.js CORE so it works offline.
//
// BUDGETS (measured by the harness, /tmp/gcc-r3/check-plane.mjs):
//   plane + strip together: ~1,270 tris (cap ~2,000), 10 draw calls
//   marginal in-game (cap 10) — 6 plane meshes + runway/taxiway slab
//   bucket + markings bucket + AIRSTRIP sign + windsock sock. Hangar
//   walls/roof/door, sign posts, windsock pole and runway edge lights
//   merge into buckets whose materials already exist (0 marginal
//   draw calls). Scene total stays <100k: round-2 final was 92,074,
//   so +~1,270 leaves ~6,650 headroom.
//
// INTEGRATION CONTRACT (coordinator — see the bottom of this file):
//   world.js:   const planeResult = buildAirstrip(ctx);
//               const plane = createPlane(THREE, scene, {
//                 parkSpot: planeResult.parkSpot, runway: planeResult.runway,
//                 bounds: BOUNDS, resolveCollision });
//               allColliders.push(...planeResult.colliders);
//               planeResult.update(dt, elapsed) in world.update()
//   index.html: plane.update(dt, { throttle, steer, climb, brake })
//               per frame while flying (same input shape as the cars,
//               plus climb); enterPlane(player.group, plane) /
//               exitPlane() mirror enterVehicle/exitVehicle; while the
//               player is on foot the plane is simply not updated and
//               sits parked on the strip (call plane.resetToPark() to
//               put it back after a rough landing far from the strip).
//   sw.js:      add './modules/city-plane.js' to CORE (18 entries).
//
// This file imports NOTHING (THREE comes from ctx / the caller), so it
// runs in the node harness with real three@0.160.0 and in the game.
// ============================================================================

/* ================= Constants ================= */

// Runway + park spot + hangar + windsock (frozen once integrated).
export const AIRSTRIP = {
  runway: {
    cx: 145, cz: -150, length: 90, width: 12,
    xMin: 100, xMax: 190, zMin: -156, zMax: -144,
  },
  // East end, facing west (-x). Take-off west, land east or west.
  parkSpot: { x: 182, z: -150, rotY: -Math.PI / 2 },
  // Taxiway from the ring road (z -104) north to the runway (z -144).
  taxiway: { x: 150, cz: -124, length: 40, width: 8 },
  hangar: { x: 182, z: -168, w: 10, d: 8, h: 4.5 },
  windsock: { x: 140, z: -138, h: 4.2 },
  sign: { x: 150, z: -106 }, // AIRSTRIP sign at the taxiway's south end
};

// Same "near vehicle" distance as the cars (vehicles.js ENTER_DISTANCE).
export const PLANE_ENTER_DISTANCE = 4.2;

// Flight tuning (arcade — feels like flying, not a sim).
export const PLANE_TUNING = {
  maxSpeed: 55,       // m/s (~198 km/h) at full throttle
  accel: 7,           // m/s^2 toward the throttle target speed
  decel: 10,          // m/s^2 when throttling back (drag)
  brakeDecel: 14,     // m/s^2 with the brake held (ground only)
  liftoffSpeed: 25,   // m/s — lifts off if the pilot is pulling up
  autoLiftoffSpeed: 28, // m/s — lifts off on its own at full throttle
  stallSpeed: 15,     // m/s — below this the plane sinks gently
  maxAlt: 60,         // m ceiling (soft clamp)
  turnRate: 0.5,      // rad/s max turn in the air
  bankMax: 0.6,       // rad (~35 deg) max bank
  pitchMax: 0.28,     // rad (~16 deg) max pitch up/down
  groundTurnRate: 0.6, // rad/s nose-wheel steering on the ground
  maxSinkSmooth: 4,   // m/s sink at touchdown for a smooth landing
  maxSinkRough: 8,    // m/s sink above this = hard landing (stops dead)
};

/* ================= Small helpers ================= */

function triCount(geo) {
  const n = geo.index ? geo.index.count : geo.attributes.position.count;
  return n / 3;
}

// Merge same-material parts into ONE geometry (one draw call per
// material). All primitives here are indexed with position/normal/uv.
// parts: [{ geo, pos:[x,y,z], rot:[rx,ry,rz], scl:[sx,sy,sz], color? }]
// If every part has a color, a 'color' attribute is added (vertex
// colours — used for the red/green/white nav lights in one mesh).
function mergeParts(THREE, parts) {
  let vCount = 0, iCount = 0;
  const hasColor = parts.length > 0 && parts.every((p) => p.color);
  const geos = [];
  for (const p of parts) {
    const g = p.geo.clone();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(p.rot[0], p.rot[1], p.rot[2])),
      new THREE.Vector3(p.scl[0], p.scl[1], p.scl[2]));
    g.applyMatrix4(m);
    geos.push(g);
    vCount += g.attributes.position.count;
    iCount += g.index.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const col = hasColor ? new Float32Array(vCount * 3) : null;
  const idx = new Uint32Array(iCount);
  let vOff = 0, iOff = 0;
  for (let pi = 0; pi < geos.length; pi++) {
    const g = geos[pi];
    pos.set(g.attributes.position.array, vOff * 3);
    nor.set(g.attributes.normal.array, vOff * 3);
    uv.set(g.attributes.uv.array, vOff * 2);
    if (col) {
      const c = parts[pi].color;
      for (let v = 0; v < g.attributes.position.count; v++) {
        col[(vOff + v) * 3] = c.r;
        col[(vOff + v) * 3 + 1] = c.g;
        col[(vOff + v) * 3 + 2] = c.b;
      }
    }
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
    vOff += g.attributes.position.count;
    iOff += src.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/* ================= Airstrip (static) ================= */

/**
 * Build the airstrip into the frozen world context (same shape as the
 * other city builders: buildRoads / buildBuildings / ...).
 * @param {Object} ctx — frozen ctx (CITY-PLAN.md §4)
 * @returns {{ colliders, runway, parkSpot, hangar, windsock, sockGroup,
 *            update(dt, t), tris, drawCalls, drawCallsMarginal, meshes }}
 *   colliders: [{ minX, maxX, minZ, maxZ }] — hangar + windsock pole.
 *   update(dt, t): animate the windsock (call from world.update()).
 *   tris: total triangles added by the strip. drawCalls: standalone
 *   count (distinct bucket materials + separate meshes). Marginal is
 *   the in-game cost — materials whose bucket already exists cost 0.
 */
export function buildAirstrip(ctx) {
  const { THREE, group, bucketAdd, xform } = ctx;
  const mats = ctx.mats;
  let tris = 0;
  const bucketMats = new Set(); // distinct materials sent to bucketAdd
  const marginalMats = new Set(); // materials NEW to the scene (cost a draw call)
  let separateMeshes = 0;
  const colliders = [];

  function add(material, geo, matrix, opts, isNewMaterial) {
    bucketAdd(material, geo, matrix, opts || {});
    tris += triCount(geo);
    bucketMats.add(material);
    if (isNewMaterial) marginalMats.add(material);
  }

  const R = AIRSTRIP.runway;
  const TW = AIRSTRIP.taxiway;
  const H = AIRSTRIP.hangar;
  const W = AIRSTRIP.windsock;
  const S = AIRSTRIP.sign;

  // --- Runway + taxiway slabs: shared road asphalt (wet-look
  // registered, same as the avenues — reads as a real runway, not a
  // grey box). Both slabs share ONE material = one bucket.
  const runwayMat = mats.roadMaterial();
  add(runwayMat, ctx.boxGeo, xform(R.cx, 0.04, R.cz, 0, R.length, 0.08, R.width),
    { receiveShadow: true }, true);
  add(runwayMat, ctx.boxGeo, xform(TW.x, 0.04, TW.cz, 0, TW.width, 0.08, TW.length),
    { receiveShadow: true }, true);

  // --- Markings: white paint, one bucket (centreline dashes, threshold
  // piano keys at both ends, edge lines, taxiway dashes). Thin boxes
  // just above the slab (top 0.10 vs slab top 0.08) so they never z-fight.
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const markY = 0.09, markH = 0.02;
  for (let i = 0; i < 9; i++) {
    const x = 108 + i * 9;
    add(paintMat, ctx.boxGeo, xform(x, markY, R.cz, 0, 4, markH, 0.5),
      { receiveShadow: true }, true);
  }
  for (const x of [102.5, 187.5]) {
    for (const z of [-153.5, -151, -149, -146.5]) {
      add(paintMat, ctx.boxGeo, xform(x, markY, z, 0, 4, markH, 1.5),
        { receiveShadow: true }, true);
    }
  }
  for (const z of [-155.4, -144.6]) {
    add(paintMat, ctx.boxGeo, xform(R.cx, markY, z, 0, 88, markH, 0.3),
      { receiveShadow: true }, true);
  }
  for (const z of [-112, -122, -132, -142]) {
    add(paintMat, ctx.boxGeo, xform(TW.x, markY, z, 0, 0.5, markH, 4),
      { receiveShadow: true }, true);
  }

  // --- Hangar: cream walls + red gable roof (ridge along x) + dark
  // south door facing the runway, all in shared buckets (0 marginal
  // draw calls).
  add(mats.houseWallMats[0], ctx.boxGeo,
    xform(H.x, H.h / 2, H.z, 0, H.w, H.h, H.d), { castShadow: true, receiveShadow: true }, false);
  const roofGeo = new THREE.CylinderGeometry(5.9, 5.9, H.w + 0.6, 3, 1);
  roofGeo.rotateZ(Math.PI / 2);  // prism axis -> along x (ridge along x)
  roofGeo.rotateX(-Math.PI / 2); // apex up
  add(mats.roofMat, roofGeo, xform(H.x, H.h + 0.67, H.z, 0, 1, 0.226, 1),
    { castShadow: true }, false);
  add(mats.darkWindowMat, ctx.boxGeo,
    xform(H.x, 1.75, H.z + H.d / 2 + 0.05, 0, 6, 3.5, 0.1),
    { castShadow: true }, false);
  colliders.push({
    minX: H.x - H.w / 2, maxX: H.x + H.w / 2,
    minZ: H.z - H.d / 2, maxZ: H.z + H.d / 2,
  });

  // --- Windsock pole (shared pole bucket) + sock (own orange mesh —
  // it has to swing, so it cannot merge into a static bucket).
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, W.h, 8);
  add(mats.poleMat, poleGeo, xform(W.x, W.h / 2, W.z, 0, 1, 1, 1),
    { castShadow: true }, false);
  colliders.push({
    minX: W.x - 0.3, maxX: W.x + 0.3, minZ: W.z - 0.3, maxZ: W.z + 0.3,
  });
  const sockGroup = new THREE.Group();
  sockGroup.position.set(W.x, W.h, W.z);
  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xff6a1a, roughness: 0.7, side: THREE.DoubleSide,
  });
  const sockGeo = new THREE.ConeGeometry(0.35, 1.6, 8);
  sockGeo.rotateZ(-Math.PI / 2 - 0.1); // streams horizontally, slight droop
  const sock = new THREE.Mesh(sockGeo, sockMat);
  sock.position.set(0.85, -0.08, 0);
  sock.castShadow = true;
  sockGroup.add(sock);
  group.add(sockGroup);
  separateMeshes += 1;
  tris += triCount(sockGeo);

  // --- Runway edge lights: tiny warm boxes in the shared lamp bucket
  // (0 marginal draw calls) — they read as lights at night.
  const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  for (const x of [105, 125, 145, 165, 185]) {
    for (const z of [-155.5, -144.5]) {
      add(mats.lampHeadMat, lightGeo, xform(x, 0.15, z, 0, 1, 1, 1), {}, false);
    }
  }

  // --- AIRSTRIP sign at the taxiway's south end, facing the ring road
  // (rotY 0 = faces +z, south), on two posts. A driving player sees
  // it from the road — it advertises the strip.
  for (const x of [S.x - 1.5, S.x + 1.5]) {
    add(mats.poleMat, ctx.boxGeo, xform(x, 1.6, S.z, 0, 0.15, 3.2, 0.15),
      { castShadow: true }, false);
  }
  if (ctx.addSign) ctx.addSign('AIRSTRIP', '#ffd27a', S.x, 3.4, S.z, 0, 5);
  tris += 2; // the sign plane (addSign's own mesh)
  separateMeshes += 1;

  // Windsock wander: slow, smooth, never snapping (smoothness is #1).
  function update(dt, t) {
    if (sockGroup) sockGroup.rotation.y = 0.6 + Math.sin((t || 0) * 0.4) * 0.5;
  }

  return {
    colliders,
    runway: { ...R },
    taxiway: { ...TW },
    parkSpot: { ...AIRSTRIP.parkSpot },
    hangar: { ...H },
    windsock: { ...W },
    sign: { ...S },
    sockGroup,
    update,
    tris: Math.round(tris),
    drawCalls: bucketMats.size + separateMeshes,
    drawCallsMarginal: marginalMats.size + separateMeshes,
    meshes: separateMeshes,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/* ================= Flyable plane (dynamic) ================= */

/**
 * Create the ONE flyable plane. Our own low-poly single-prop design:
 * white clearcoat fuselage + gold cheatline, dark-glass canopy,
 * 3-wheel fixed gear, spinning prop, red/green/white nav lights.
 * @param {Object} THREE — the three module (index.html already imports it)
 * @param {THREE.Scene} scene
 * @param {Object} [opts]
 * @param {Object} [opts.parkSpot] — { x, z, rotY } (default AIRSTRIP.parkSpot)
 * @param {Object} [opts.runway] — AIRSTRIP.runway (for landing checks)
 * @param {Object} [opts.bounds] — { minX, maxX, minZ, maxZ } (default +/-195)
 * @param {Function} [opts.resolveCollision] — world.resolveCollision(pos, r)
 *   (ground only: the plane stops at walls while taxiing, like the cars)
 * @returns {Object} plane — { group, update(dt, input), setPosition,
 *   getPosition, getState, resetToPark, stop, remove, tris, drawCalls,
 *   airborne, speed, ... } (see the header contract)
 */
export function createPlane(THREE, scene, opts = {}) {
  const T = PLANE_TUNING;
  const parkSpot = opts.parkSpot || AIRSTRIP.parkSpot;
  const runway = opts.runway || AIRSTRIP.runway;
  const bounds = opts.bounds || { minX: -195, maxX: 195, minZ: -195, maxZ: 195 };
  const resolveCollision = opts.resolveCollision || null;

  // --- High-tier materials (same treatment as the drivable cars:
  // clearcoat paint + env reflections + dark glass). One material per
  // merged mesh = 6 draw calls for the whole plane.
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f2ea, roughness: 0.32, metalness: 0.15,
    clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x14141a, roughness: 0.75, metalness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd8a928, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2,
  });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // heading, then pitch, then bank
  scene.add(group);

  let tris = 0;
  function addMesh(geo, mat) {
    tris += triCount(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; // real shadows (owner item 9) — sun light only
    group.add(m);
    return m;
  }

  // Airframe (nose toward +z, like the cars): tapered fuselage, nose
  // cone, dihedral wing halves, tailplane, fin.
  const fusGeo = new THREE.CylinderGeometry(0.42, 0.28, 5.6, 12);
  fusGeo.rotateX(Math.PI / 2); // axis -> z; wide end (nose) toward +z
  const noseGeo = new THREE.ConeGeometry(0.42, 1.0, 12);
  noseGeo.rotateX(Math.PI / 2); // apex toward +z
  const airframeGeo = mergeParts(THREE, [
    { geo: fusGeo, pos: [0, 1.05, 0.1], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: noseGeo, pos: [0, 1.05, 3.4], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [-2.25, 0.98, 0.6], rot: [0, 0, 0.07], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [2.25, 0.98, 0.6], rot: [0, 0, -0.07], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [-0.8, 1.15, -2.6], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [0.8, 1.15, -2.6], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.1, 1.1, 1.2), pos: [0, 1.7, -2.6], rot: [-0.25, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(airframeGeo, paintMat);

  // Glass: bubble canopy + sloped windshield.
  const canopyGeo = new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const glassGeo = mergeParts(THREE, [
    { geo: canopyGeo, pos: [0, 1.35, 0.9], rot: [0, 0, 0], scl: [1, 0.75, 1.9] },
    { geo: new THREE.BoxGeometry(0.9, 0.5, 0.08), pos: [0, 1.35, 1.95], rot: [-0.5, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(glassGeo, glassMat);

  // Dark parts: 3 wheels + struts, spinner, exhaust, pitot tube.
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2); // axle across x
  const tailWheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8);
  tailWheelGeo.rotateZ(Math.PI / 2);
  const spinnerGeo = new THREE.ConeGeometry(0.18, 0.5, 8);
  spinnerGeo.rotateX(Math.PI / 2);
  const exhaustGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 6);
  exhaustGeo.rotateX(Math.PI / 2);
  const pitotGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
  pitotGeo.rotateX(Math.PI / 2);
  const darkGeo = mergeParts(THREE, [
    { geo: wheelGeo, pos: [-0.55, 0.32, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: wheelGeo, pos: [0.55, 0.32, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: tailWheelGeo, pos: [0, 0.22, -2.5], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.7, 0.08), pos: [-0.55, 0.65, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.7, 0.08), pos: [0.55, 0.65, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.5, 0.08), pos: [0, 0.55, -2.5], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: spinnerGeo, pos: [0, 1.05, 3.95], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: exhaustGeo, pos: [0.45, 0.85, 2.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: pitotGeo, pos: [-2.5, 0.85, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(darkGeo, darkMat);

  // Propeller: spins around the nose (local z). Blades 1.9 m tip to
  // tip — the bottom tip stays 0.1 m above the ground while parked.
  const propGroup = new THREE.Group();
  propGroup.position.set(0, 1.05, 4.15);
  group.add(propGroup);
  const propGeo = mergeParts(THREE, [
    { geo: new THREE.BoxGeometry(0.16, 1.9, 0.05), pos: [0, 0, 0], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8).rotateX(Math.PI / 2), pos: [0, 0, 0], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  tris += triCount(propGeo);
  const propMesh = new THREE.Mesh(propGeo, darkMat);
  propMesh.castShadow = true;
  propGroup.add(propMesh);

  // Nav lights (vertex colours, one mesh): red left, green right,
  // white tail + white landing light under the left wing.
  const red = new THREE.Color(0xff2020);
  const green = new THREE.Color(0x20ff40);
  const white = new THREE.Color(0xffffff);
  const lightsGeo = mergeParts(THREE, [
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [-4.5, 0.98, 0.6], rot: [0, 0, 0], scl: [1, 1, 1], color: red },
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [4.5, 0.98, 0.6], rot: [0, 0, 0], scl: [1, 1, 1], color: green },
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [0, 1.3, -2.95], rot: [0, 0, 0], scl: [1, 1, 1], color: white },
    { geo: new THREE.BoxGeometry(0.2, 0.06, 0.3), pos: [-1.5, 0.9, 1.35], rot: [0, 0, 0], scl: [1, 1, 1], color: white },
  ]);
  addMesh(lightsGeo, lightMat);

  // Gold cheatline along both fuselage sides + tail band.
  const goldGeo = mergeParts(THREE, [
    { geo: new THREE.BoxGeometry(0.06, 0.1, 4.6), pos: [-0.52, 1.0, 0.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.06, 0.1, 4.6), pos: [0.52, 1.0, 0.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.72, 0.1, 0.14), pos: [0, 1.05, -2.7], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(goldGeo, goldMat);

  // --- Flight state (pre-allocated temps: update() allocates nothing —
  // smoothness is #1, no per-frame garbage, no freezes).
  const pos = { x: parkSpot.x, y: 0, z: parkSpot.z };
  let heading = parkSpot.rotY;
  let speed = 0;       // m/s forward
  let vy = 0;          // m/s vertical
  let pitch = 0;       // rad, >0 = nose up
  let bank = 0;        // rad, >0 = banked right
  let throttle = 0;    // 0..1, eased (engine spool-up)
  let propSpeed = 0;   // rad/s, eased
  let airborne = false;
  let roughLanding = false;
  let hardLanding = false;
  let smoothLanding = false;
  let hitBounds = false;

  function applyTransform() {
    group.position.set(pos.x, pos.y, pos.z);
    group.rotation.y = heading;
    group.rotation.x = -pitch; // +pitch (nose up) = negative rotation.x
    group.rotation.z = -bank;  // +bank (right) = right wing down
  }
  applyTransform();

  const plane = {
    group,
    model: 'plane',
    name: 'Grand City Plane',
    tris: Math.round(tris),
    drawCalls: 6, // airframe, glass, dark, prop, lights, gold

    get airborne() { return airborne; },
    get speed() { return speed; },
    get speedKmh() { return Math.abs(speed) * 3.6; },
    get altitude() { return pos.y; },
    get throttle() { return throttle; },
    get bank() { return bank; },
    get pitch() { return pitch; },
    get roughLanding() { return roughLanding; },
    get hardLanding() { return hardLanding; },
    get smoothLanding() { return smoothLanding; },
    get hitBounds() { return hitBounds; },

    setPosition(x, z, rotY = parkSpot.rotY) {
      pos.x = THREE.MathUtils.clamp(x, bounds.minX, bounds.maxX);
      pos.y = 0;
      pos.z = THREE.MathUtils.clamp(z, bounds.minZ, bounds.maxZ);
      heading = rotY;
      speed = 0; vy = 0; pitch = 0; bank = 0; throttle = 0; propSpeed = 0;
      airborne = false;
      roughLanding = false; hardLanding = false; smoothLanding = false;
      applyTransform();
    },

    // Park the plane back on the strip (used when the player gets out
    // far from the strip, or after a rough landing off the runway).
    resetToPark() {
      plane.setPosition(parkSpot.x, parkSpot.z, parkSpot.rotY);
    },

    // Dead stop in place (collision hit while taxiing) — mirrors
    // vehicles.js stop().
    stop() {
      speed = 0; vy = 0; throttle = 0;
      pitch = 0; bank = 0;
    },

    getPosition() {
      return { x: pos.x, y: pos.y, z: pos.z, rotY: heading };
    },

    getState() {
      return {
        x: pos.x, y: pos.y, z: pos.z, heading,
        speedKmh: plane.speedKmh, altitude: pos.y,
        airborne, throttle, bank, pitch,
        roughLanding, hardLanding, smoothLanding, hitBounds,
      };
    },

    remove() {
      scene.remove(group);
    },

    /**
     * Fly the plane one frame. Input (same shape as the cars, plus
     * climb): { throttle 0..1, steer -1 (left)..1 (right),
     * climb -1 (descend)..1 (climb), brake bool }.
     * STEER SIGN (verified in the harness — this is the round-3
     * steering bug, so it is tested, not assumed): steer +1 (right)
     * DECREASES rotY, which turns the nose toward the pilot's right
     * from any heading. Bank follows the steer (right = right wing
     * down). Climb +1 pitches the nose up and gains altitude;
     * climb -1 pitches down and loses altitude; climb 0 levels off.
     * The coordinator should clamp dt <= 0.05, as with the cars.
     */
    update(dt, input = {}) {
      if (dt <= 0) return;
      if (dt > 0.05) dt = 0.05; // stable steps — never a jump on a hitch
      const thrIn = THREE.MathUtils.clamp(
        typeof input.throttle === 'number' ? input.throttle : (input.throttle ? 1 : 0), 0, 1);
      const steer = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
      const climb = THREE.MathUtils.clamp(input.climb || 0, -1, 1);
      const brake = !!input.brake;

      // Engine spool-up: throttle eases (a real engine spools, and a
      // stepped throttle would jerk the take-off roll).
      const thrRate = thrIn > throttle ? 0.9 : 1.2;
      throttle += THREE.MathUtils.clamp(thrIn - throttle, -thrRate * dt, thrRate * dt);

      // Speed chases the throttle target; drag bleeds it when backing off.
      let targetSpeed = throttle * T.maxSpeed;
      if (brake && !airborne) targetSpeed = 0;
      const rate = speed < targetSpeed ? T.accel : (brake && !airborne ? T.brakeDecel : T.decel);
      speed += THREE.MathUtils.clamp(targetSpeed - speed, -rate * dt, rate * dt);
      if (speed < 0.01 && targetSpeed === 0) speed = 0;

      const ease = (cur, tgt, k) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));

      if (!airborne) {
        // --- On the ground: nose-wheel steering, take-off roll. ---
        // The steer floor (0.4) keeps the plane turnable at taxi speed:
        // a real plane turns tightly on its nose wheel, and a pilot
        // stuck against the boundary must be able to turn away.
        if (speed > 0.3) {
          heading -= steer * T.groundTurnRate * (0.4 + 0.6 * Math.min(1, speed / 8)) * dt;
        }
        pitch = ease(pitch, (speed > 20 && climb > 0) ? 0.12 : 0, 3);
        bank = ease(bank, 0, 4);
        pos.x += Math.sin(heading) * speed * dt;
        pos.z += Math.cos(heading) * speed * dt;
        pos.y = 0;
        // Liftoff: pulling up at 25 m/s, or on its own at 28 m/s.
        if ((speed >= T.liftoffSpeed && climb > 0.2) || speed >= T.autoLiftoffSpeed) {
          airborne = true;
          vy = 2.5;
          roughLanding = false; hardLanding = false; smoothLanding = false;
        }
        // Taxiing into a wall stops the plane (same as the cars).
        if (resolveCollision) {
          const hit = resolveCollision(pos, 1.2);
          if (hit && speed > 3) speed = 0;
        }
        // Playable bounds on the ground too (same +/-215 — the air
        // branch had this, the ground branch did not, and a taxiing
        // plane could drive straight past the edge into the void).
        hitBounds = false;
        if (pos.x < bounds.minX) { pos.x = bounds.minX; speed *= 0.9; hitBounds = true; }
        if (pos.x > bounds.maxX) { pos.x = bounds.maxX; speed *= 0.9; hitBounds = true; }
        if (pos.z < bounds.minZ) { pos.z = bounds.minZ; speed *= 0.9; hitBounds = true; }
        if (pos.z > bounds.maxZ) { pos.z = bounds.maxZ; speed *= 0.9; hitBounds = true; }
      } else {
        // --- In the air: bank to turn, pitch to climb/descend. ---
        bank = ease(bank, steer * T.bankMax, 3);
        heading -= steer * T.turnRate * THREE.MathUtils.clamp(speed / 25, 0.35, 1) * dt;
        pitch = ease(pitch, climb * T.pitchMax, 2.5);
        vy = Math.sin(pitch) * speed;
        // Gentle sink below stall speed — the plane descends, it never
        // spins or drops out of the sky (arcade, not a sim).
        if (speed < T.stallSpeed) vy -= (T.stallSpeed - speed) * 0.25;
        vy = THREE.MathUtils.clamp(vy, -8, 9);
        pos.y += vy * dt;
        if (pos.y > T.maxAlt) { pos.y = T.maxAlt; if (vy > 0) vy = 0; }
        pos.x += Math.sin(heading) * speed * dt;
        pos.z += Math.cos(heading) * speed * dt;
        // Soft boundary (arcade soft wall): within 12 m of the edge
        // the nose eases back toward the city centre, so the plane
        // arcs away instead of grinding along the wall at 1 m/s and
        // never being able to turn (the old behaviour — the pilot
        // could only turn at the stall-speed turn rate). Pilot steer
        // still adds on top; the hard clamp below is only a backstop.
        const edgeDist = Math.min(pos.x - bounds.minX, bounds.maxX - pos.x,
          pos.z - bounds.minZ, bounds.maxZ - pos.z);
        if (edgeDist < 12) {
          const w = (12 - edgeDist) / 12;
          const toCentre = Math.atan2(-pos.x, -pos.z);
          heading += THREE.MathUtils.clamp(wrapAngle(toCentre - heading), -1, 1) * 0.3 * w * dt;
        }
        // Playable bounds (same +/-215 as everything else): soft stop,
        // never a crash, never the void.
        hitBounds = false;
        if (pos.x < bounds.minX) { pos.x = bounds.minX; speed *= 0.9; hitBounds = true; }
        if (pos.x > bounds.maxX) { pos.x = bounds.maxX; speed *= 0.9; hitBounds = true; }
        if (pos.z < bounds.minZ) { pos.z = bounds.minZ; speed *= 0.9; hitBounds = true; }
        if (pos.z > bounds.maxZ) { pos.z = bounds.maxZ; speed *= 0.9; hitBounds = true; }
        // --- Touchdown. ---
        if (pos.y <= 0) {
          pos.y = 0;
          const sink = -vy;
          // Runway is E-W: x along its length, z across its width.
          const onRunway = pos.x >= runway.xMin - 5 && pos.x <= runway.xMax + 5
            && Math.abs(pos.z - runway.cz) <= runway.width / 2 + 2;
          vy = 0;
          pitch = 0;
          bank = 0;
          if (sink <= T.maxSinkSmooth && onRunway) {
            airborne = false;
            smoothLanding = true;
            roughLanding = false; hardLanding = false;
          } else if (sink <= T.maxSinkRough) {
            airborne = false;
            speed *= 0.3; // rough landing: abrupt stop, plane stays put
            roughLanding = true;
            smoothLanding = false; hardLanding = false;
          } else {
            airborne = false;
            speed = 0; // hard landing: stops dead, no explosion, no damage model in v1
            hardLanding = true;
            smoothLanding = false; roughLanding = false;
          }
        }
      }

      // Propeller spins with the (eased) throttle — still at idle on
      // the ground, a blur at full throttle.
      propSpeed += (throttle * 45 - propSpeed) * (1 - Math.exp(-2 * dt));
      propGroup.rotation.z += propSpeed * dt;

      applyTransform();
    },
  };

  return plane;
}

/* ================= Enter / exit (mirrors vehicles.js) ================= */

let activePlane = null;
let activePlayer = null;

/**
 * Put the player in the pilot's seat (within PLANE_ENTER_DISTANCE,
 * same 4.2 m as the cars). Hides the player. Returns the plane, or
 * null if too far away.
 */
export function enterPlane(player, plane) {
  if (!player || !plane || !plane.group) return null;
  if (player.position && plane.group.position) {
    if (player.position.distanceTo(plane.group.position) > PLANE_ENTER_DISTANCE) {
      return null;
    }
  }
  activePlane = plane;
  activePlayer = player;
  player.visible = false;
  return plane;
}

/**
 * Step the pilot out on the left side (-2.2 m, as with the cars),
 * clamped to the full city bounds. Returns the player, or null if
 * nobody is flying.
 */
export function exitPlane() {
  if (!activePlane || !activePlayer) return null;
  const plane = activePlane;
  const player = activePlayer;
  activePlane = null;
  activePlayer = null;
  // Step out on the left side (-2.2 m, as with the cars). Plain trig —
  // this file imports nothing, so no THREE here: offset (-2.2, 0, 0)
  // rotated by the plane's heading is (-2.2 cos h, 0, +2.2 sin h).
  const st = plane.getPosition();
  player.position.x = st.x - 2.2 * Math.cos(st.rotY);
  player.position.y = 0;
  player.position.z = st.z + 2.2 * Math.sin(st.rotY);
  player.position.x = Math.max(-195, Math.min(195, player.position.x));
  player.position.z = Math.max(-195, Math.min(195, player.position.z));
  player.visible = true;
  return player;
}

/** True while a player is flying the plane. */
export function isFlying() {
  return activePlane !== null;
}

/** The plane currently being flown, or null. */
export function getActivePlane() {
  return activePlane;
}
