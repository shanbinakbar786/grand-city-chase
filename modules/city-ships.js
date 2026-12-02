// ============================================================================
// Grand City Chase — FERRY / BIG SHIP + YACHT (Worker W18, Round 13)
// ----------------------------------------------------------------------------
//   import { buildShips, WATER_BOUNDS, WATER_Y, FERRY_ROUTE, PIERS,
//            YACHT_SPAWN, BOARD_FERRY_DISTANCE, BOARD_YACHT_DISTANCE,
//            registerShipGLB, getRegisteredShipGLB } from './city-ships.js';
//
//   buildShips(ctx) -> {
//     colliders, tris, meshes, ferry, yacht, piers, marina, pois,
//     waterBounds, waterY,
//     update(dt, elapsed, input),        // ferry schedule + yacht bob/wake;
//                                        // drives the yacht when input given
//     boardFerry(playerGroup, pier),     // board while docked (rider visible
//                                        // on deck) — null unless docked+near
//     exitFerry(),                       // null while sailing; lands on sand
//     getFerryState(),                   // { state, dockIndex, dockName,
//                                        //   nextDepartureIn, speedKmh, ... }
//     nearestFerryBoarding(x, z),        // { pier, dist } | null
//     enterYacht(playerGroup, yacht),    // board from the sand — null if far
//     exitYacht(),                       // lands the player back on the sand
//     getActiveYacht(), isYachting(), nearestYacht(x, z),
//   }
//
// GEOGRAPHY (surveyed 2 Dec 2026, R12 live): the sea is ONE band
// z 165..225, x -290..290, SPLIT by the dry bridge corridor |x| < 6 —
// the ferry can NEVER cross from the east basin to the west basin (it
// would beach on the bridge deck), so its route stays in the EAST basin.
// The Port district (360,0) has its own water strip x 400..430, z -60..60,
// NOT connected to the beach sea — "Port Pier" is therefore the EAST-END
// ferry terminal on the beach sea (toward the Port), not a pier at the
// Port district itself. The ferry is DOUBLE-ENDED: heading fixed east,
// it sails forward to Port Pier and REVERSES back to Beach Pier, so the
// boarding (starboard / shore) side never flips.
//
// BOARDING WITHOUT A WALKWAY PATCH: the sea AABBs block the on-foot
// player from walking onto a pier past z=165, so the ferry boarding gate
// is measured to the pier DECK SEGMENT (x = pierX, z 162..174) — the
// player boards from the pier root on the sand, and can board from the
// pier end too once the coordinator lands the walkway exemption
// (SPEC 4 in r13-w18-notes.md). Exit always lands on sand.
//
// MODELS are procedural (W0's manifest was EMPTY at survey — no ferry /
// yacht GLB delivered). Hulls are extruded profiles with bevels, never
// boxes: the ferry is a 2-deck ship (bridge, window bands, funnel,
// railings, lifeboats, radar); the yacht is a sleek clearcoat hull with
// cabin glass, flybridge, mast, sun pads and a swim platform. GLB swap
// hooks (registerShipGLB / prepareShipGLB / swapFerryModel /
// swapYachtModel) mirror W2's boat registry for when W0 delivers.
// ============================================================================

import * as THREE from 'three';

export const WATER_Y = 0.06;
export const WATER_BOUNDS = { minX: -290, maxX: 290, minZ: 166, maxZ: 224 };
export const BRIDGE_HALF_WIDTH = 7; // |x| < 7 is the dry bridge deck — no ships
export const BOARD_FERRY_DISTANCE = 6.0; // board gate, to the pier deck segment
export const BOARD_YACHT_DISTANCE = 6.0; // board gate, to the yacht stern point
export const FERRY_DOCK_SECONDS = 20; // boarding window at each pier
export const FERRY_TOP_KMH = 30; // 8.3 m/s — 129 m crossing in ~16 s
export const FERRY_LANE_Z = 180; // sailing lane (clears W2 craft bows at z <= ~171)
export const FERRY_DECK_Y = 2.35; // main-deck top, local y (rider stands here)

// Ferry dock centres (ferry is 26 m long, 6 m beam; pier at x, ferry
// centre 5.5 m east/west of it so its starboard side lies by the pier).
export const FERRY_ROUTE = {
  A: { x: 135.5, z: FERRY_LANE_Z, pier: 'beach', name: 'Beach Pier', nameUr: 'بیچ گھاٹ' },
  B: { x: 264.5, z: FERRY_LANE_Z, pier: 'port', name: 'Port Pier', nameUr: 'بندرگاہ گھاٹ' },
};
export const PIERS = [
  { id: 'beach', name: 'Beach Pier', nameUr: 'بیچ گھاٹ', x: 130, z0: 160, z1: 180, rootZ: 163.5, endZ: 178 },
  { id: 'port', name: 'Port Pier', nameUr: 'بندرگاہ گھاٹ', x: 270, z0: 160, z1: 180, rootZ: 163.5, endZ: 178 },
];
export const YACHT_SPAWN = { x: -200, z: 176, rotY: 0, name: 'Sea Pearl', nameUr: 'سی پرل یاٹ' };
export const MARINA = { x: -208, z: 168, name: 'Yacht Marina', nameUr: 'یاٹ مرینا' };

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function numIn(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }

/* ================= ROUND 13 (W18) — GLB ship swap (W0 delivery) ========
   Same pattern as W2's boat registry / W1's vehicle registry: when W0
   delivers a real ferry/yacht GLB + manifest (file path, licence, scale,
   node names, forward axis, real size), register it and the procedural
   build is replaced at the mesh level — schedule, boarding, driving and
   wake code only touch group/bodyGroup/wake, so they do not change.
   prepareShipGLB scales the scene to the manifest's real size, rotates
   it so its bow faces +z (game forward), and drops it so the waterline
   sits at WATER_Y. A missing node degrades that ONE animation
   (recorded on glbMissing) and never throws. Until a GLB registers, the
   procedural model builds — a ship is never missing. */
const _shipGLBs = new Map(); // kind ('ferry'|'yacht') -> { scene, scale, nodes, forwardAxis }
export function registerShipGLB(kind, scene, opts = {}) {
  if (!kind || !scene || (!scene.isGroup && !scene.isObject3D)) return false;
  _shipGLBs.set(kind, {
    scene,
    scale: opts.scale !== undefined ? opts.scale : 1,
    nodes: opts.nodes || {},
    forwardAxis: opts.forwardAxis || '+z',
  });
  return true;
}
export function getRegisteredShipGLB(kind) {
  return _shipGLBs.get(kind) || null;
}
export function clearShipGLB(kind) {
  if (kind) return _shipGLBs.delete(kind);
  _shipGLBs.clear();
  return true;
}
export function prepareShipGLB(gltfScene, kind) {
  if (!gltfScene) return null;
  const reg = _shipGLBs.get(kind);
  const obj = gltfScene.clone ? gltfScene.clone() : gltfScene;
  const scale = reg ? reg.scale : 1;
  obj.scale.setScalar(scale);
  const fwd = reg ? reg.forwardAxis : '+z';
  if (fwd === '+x') obj.rotation.y = -Math.PI / 2;
  else if (fwd === '-x') obj.rotation.y = Math.PI / 2;
  else if (fwd === '-z') obj.rotation.y = Math.PI;
  // Drop the model so its lowest point sits on the waterline.
  try {
    const box = new THREE.Box3().setFromObject(obj);
    obj.position.y = WATER_Y - box.min.y;
  } catch (e) { obj.position.y = WATER_Y; }
  const refs = { object: obj, nodes: {}, glbMissing: [], size: null };
  try {
    const box = new THREE.Box3().setFromObject(obj);
    const size = new THREE.Vector3();
    box.getSize(size);
    refs.size = { x: size.x, y: size.y, z: size.z };
  } catch (e) { /* size stays null */ }
  const want = kind === 'ferry'
    ? { funnel: 'funnel', radar: 'radar', bridge: 'bridge' }
    : { mast: 'mast', radar: 'radar', wheel: 'wheel' };
  for (const [key, fuzzy] of Object.entries(want)) {
    let found = null;
    obj.traverse((o) => {
      if (!found && o.name && o.name.toLowerCase().includes(fuzzy)) found = o;
    });
    if (found) refs.nodes[key] = found;
    else refs.glbMissing.push(key);
  }
  return refs;
}
function _resolveShipGLB(kind, scene) {
  if (scene) return prepareShipGLB(scene, kind);
  const reg = getRegisteredShipGLB(kind);
  return reg ? prepareShipGLB(reg.scene, kind) : null;
}

export function buildShips(ctx) {
  const T = ctx.THREE;
  const { group } = ctx;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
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
  // A mesh that belongs to a ship bodyGroup (counted, never bucketed).
  function part(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }
  // A static mesh straight into the world group (piers / marina furniture).
  function staticPart(geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }
  const unitBox = new T.BoxGeometry(1, 1, 1);
  function box(parent, mat, sx, sy, sz, x, y, z, ry = 0, rx = 0, rz = 0) {
    const g = unitBox.clone();
    g.scale(sx, sy, sz);
    return part(parent, g, mat, x, y, z, ry, rx, rz);
  }
  function cyl(parent, mat, rTop, rBot, h, seg, x, y, z, rx = 0, rz = 0, ry = 0) {
    return part(parent, new T.CylinderGeometry(rTop, rBot, h, seg), mat, x, y, z, ry, rx, rz);
  }

  /* ---------- Own materials ---------- */
  const hullNavyMat = new T.MeshPhysicalMaterial({
    color: 0x14335e, roughness: 0.3, metalness: 0.15,
    clearcoat: 0.9, clearcoatRoughness: 0.15, envMapIntensity: 1.0,
  });
  const hullWhiteMat = new T.MeshPhysicalMaterial({
    color: 0xf4f7f8, roughness: 0.22, metalness: 0.05,
    clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.1,
  });
  const stripeMat = new T.MeshPhysicalMaterial({
    color: 0xd81e2c, roughness: 0.3, metalness: 0.1,
    clearcoat: 0.8, clearcoatRoughness: 0.15,
  });
  const deckMat = new T.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.75 });
  const teakMat = new T.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.7 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0x9fd4f2, roughness: 0.08, metalness: 0.2,
    transparent: true, opacity: 0.55,
  });
  const darkGlassMat = new T.MeshStandardMaterial({
    color: 0x16222e, roughness: 0.12, metalness: 0.35,
  });
  const chromeMat = new T.MeshStandardMaterial({
    color: 0xd8dee6, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.2,
  });
  const darkMat = new T.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.7 });
  const whitePaintMat = new T.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.45 });
  const funnelYellowMat = new T.MeshStandardMaterial({ color: 0xffc400, roughness: 0.5 });
  const funnelNavyMat = new T.MeshStandardMaterial({ color: 0x14335e, roughness: 0.5 });
  const lifeboatMat = new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.55 });
  const cushionMat = new T.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.85 });
  const cushionBlueMat = new T.MeshStandardMaterial({ color: 0x2a6db0, roughness: 0.85 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const woodLightMat = new T.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.8 });
  const foamMat = new T.MeshStandardMaterial({
    color: 0xf2fbff, roughness: 0.4, transparent: true, opacity: 0,
    side: T.DoubleSide, depthWrite: false,
  });
  const navRedMat = new T.MeshStandardMaterial({
    color: 0xff2020, roughness: 0.3, emissive: 0xff2020, emissiveIntensity: 0.9,
  });
  const navGreenMat = new T.MeshStandardMaterial({
    color: 0x20ff60, roughness: 0.3, emissive: 0x20ff60, emissiveIntensity: 0.9,
  });
  const navWhiteMat = new T.MeshStandardMaterial({
    color: 0xfff6c8, roughness: 0.3, emissive: 0xfff6c8, emissiveIntensity: 0.9,
  });
  const smokeMat = new T.MeshStandardMaterial({
    color: 0xd8d8d8, roughness: 1, transparent: true, opacity: 0.5,
  });

  /* ---------- Hull builders (extruded profiles, NOT boxes) ---------- */
  // Side-profile hull: raked bow, curved keel, vertical transom.
  // Shape XY = length (x) / height (y), extruded across the beam (z),
  // bevelled so the sides flare instead of staying slab-flat.
  // rotateY(-PI/2) puts the bow (+x) at +z — the ship's forward.
  function hullGeo(len, beam, height, bowRake) {
    const h = len / 2;
    const s = new T.Shape();
    s.moveTo(-h, 0.18 * height);
    s.lineTo(h * 0.55, 0);
    s.quadraticCurveTo(h * 0.92, 0.05 * height, h, 0.5 * height);
    s.lineTo(h + bowRake, 0.95 * height);
    s.lineTo(h * 0.6, height);
    s.lineTo(-h * 0.8, 0.92 * height);
    s.lineTo(-h, 0.92 * height);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, {
      depth: beam * 0.62, steps: 1, bevelEnabled: true,
      bevelThickness: beam * 0.16, bevelSize: beam * 0.16,
      bevelSegments: 3, curveSegments: 10,
    });
    g.translate(0, 0, -beam * 0.31);
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }
  // Plan-view deck: pointed bow, rounded stern, thin extrusion laid flat.
  function deckGeo(len, beam, thick) {
    const h = len / 2;
    const s = new T.Shape();
    s.moveTo(-h * 0.96, -beam * 0.44);
    s.lineTo(h * 0.72, -beam * 0.44);
    s.quadraticCurveTo(h * 0.98, -beam * 0.2, h, 0);
    s.quadraticCurveTo(h * 0.98, beam * 0.2, h * 0.72, beam * 0.44);
    s.lineTo(-h * 0.96, beam * 0.44);
    s.quadraticCurveTo(-h, 0, -h * 0.96, -beam * 0.44);
    const g = new T.ExtrudeGeometry(s, {
      depth: thick, steps: 1, bevelEnabled: false, curveSegments: 10,
    });
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }
  // A window band: dark glass strip + chrome mullions, laid on a wall.
  function windowBand(parent, len, h, y, z, sideX) {
    box(parent, darkGlassMat, 0.06, h, len, sideX, y, z);
    const n = Math.max(2, Math.floor(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const zz = z - len / 2 + (i / n) * len;
      box(parent, chromeMat, 0.08, h + 0.06, 0.07, sideX, y, zz);
    }
  }

  /* ---------- Wake (shared) ---------- */
  function makeWake(parent, width, length, zOff) {
    const mat = foamMat.clone();
    const geo = new T.PlaneGeometry(width, length);
    geo.rotateX(-Math.PI / 2);
    const w = new T.Mesh(geo, mat);
    w.position.set(0, 0.12, zOff);
    w.castShadow = false;
    parent.add(w);
    tris += triOf(geo);
    separateMeshes++;
    return { mesh: w, mat };
  }

  /* ---------- FERRY (26 m, 2 decks — local forward +z, bow at +z) ---------- */
  function buildFerryMesh(glbScene) {
    const ferryGroup = new T.Group();
    ferryGroup.name = 'ferry-GRAND FERRY';
    const body = new T.Group();
    body.name = 'bodyGroup';
    ferryGroup.add(body);
    const glbPrep = glbScene ? prepareShipGLB(glbScene, 'ferry') : null;
    const anim = { radar: null, flag: null, smoke: [] };
    if (glbPrep) {
      body.add(glbPrep.object);
      anim.radar = glbPrep.nodes.radar || null;
    } else {
      // Hull (navy, clearcoat) + red waterline stripe + white sheer
      // stripe + main deck. Hull top sits at y ~2.3 = FERRY_DECK_Y.
      part(body, hullGeo(26, 6, 2.4, 0.5), hullNavyMat, 0, 0.1, 0);
      part(body, hullGeo(26, 6.04, 0.3, 0.5), stripeMat, 0, 0.35, 0);
      part(body, hullGeo(26, 6.06, 0.22, 0.5), hullWhiteMat, 0, 2.05, 0);
      part(body, deckGeo(25, 5.6, 0.14), deckMat, 0, FERRY_DECK_Y, 0);
      // Bulwark: low walls around the open deck (bow + stern + sides).
      box(body, hullWhiteMat, 5.6, 0.7, 0.12, 0, 2.75, -12.2);
      for (const sx of [-2.75, 2.75]) {
        box(body, hullWhiteMat, 0.12, 0.7, 18, sx, 2.75, -2.5);
      }
      // Bow anchor: dark ring + stock on the stem.
      const anchor = part(body, new T.TorusGeometry(0.45, 0.09, 8, 18), darkMat,
        0, 1.6, 12.6, 0, 0, 0);
      anchor.rotation.x = 0.3;
      // ---- Deckhouse level 1 (passenger deck, z -8..+7) ----
      box(body, whitePaintMat, 4.4, 2.6, 15, 0, 3.65, -0.5);
      box(body, hullNavyMat, 4.5, 0.18, 15.1, 0, 5.0, -0.5); // roof trim
      windowBand(body, 13.5, 1.0, 3.9, -0.5, -2.23);
      windowBand(body, 13.5, 1.0, 3.9, -0.5, 2.23);
      // Front windows of L1 (face the bow, +z).
      box(body, darkGlassMat, 3.6, 1.0, 0.06, 0, 3.9, 7.03);
      box(body, chromeMat, 0.07, 1.06, 0.08, -1.2, 3.9, 7.03);
      box(body, chromeMat, 0.07, 1.06, 0.08, 0, 3.9, 7.03);
      box(body, chromeMat, 0.07, 1.06, 0.08, 1.2, 3.9, 7.03);
      // Doors on both sides (dark recess + frame).
      for (const sx of [-2.23, 2.23]) {
        box(body, darkMat, 0.08, 1.9, 1.1, sx, 3.3, 3.5);
        box(body, chromeMat, 0.1, 0.1, 1.2, sx, 4.28, 3.5);
      }
      // ---- Bridge deck level 2 (z -3..+8, front = bridge) ----
      box(body, whitePaintMat, 4.2, 2.4, 11, 0, 6.2, 2.5);
      box(body, hullNavyMat, 4.3, 0.18, 11.1, 0, 7.45, 2.5);
      windowBand(body, 9.5, 0.9, 6.5, 2.5, -2.13);
      windowBand(body, 9.5, 0.9, 6.5, 2.5, 2.13);
      // Bridge glass: full-width, slightly sloped, across the front.
      const bridgeGlass = box(body, glassMat, 4.0, 1.1, 0.08, 0, 6.5, 8.03, 0, -0.28, 0);
      bridgeGlass.castShadow = false;
      for (const bx of [-1.33, -0.44, 0.44, 1.33]) {
        box(body, darkMat, 0.09, 1.15, 0.1, bx, 6.5, 8.03, 0, -0.28, 0);
      }
      box(body, darkMat, 4.1, 0.1, 0.12, 0, 7.08, 8.03, 0, -0.28, 0);
      // Bridge wing extensions (walk-out wings past the hull sides).
      for (const sx of [-2.6, 2.6]) {
        box(body, whitePaintMat, 0.9, 0.18, 1.6, sx, 5.15, 7.6);
        box(body, darkGlassMat, 0.9, 0.9, 0.06, sx, 5.75, 8.35);
      }
      // ---- Funnel (tapered, navy + yellow band + black cap) ----
      cyl(body, funnelNavyMat, 0.85, 1.15, 2.6, 14, 0, 8.7, -5.5);
      cyl(body, funnelYellowMat, 0.92, 0.98, 0.7, 14, 0, 9.4, -5.5);
      cyl(body, darkMat, 0.86, 0.88, 0.25, 14, 0, 10.05, -5.5);
      // Funnel smoke: 3 puffs rising + fading (animated in update).
      for (let i = 0; i < 3; i++) {
        const m = smokeMat.clone();
        const p = part(body, new T.SphereGeometry(0.45, 8, 6), m, 0, 10.4, -5.5);
        anim.smoke.push({ mesh: p, mat: m, baseY: 10.4, phase: i / 3 });
      }
      // ---- Radar mast on the bridge roof + rotating bar ----
      cyl(body, chromeMat, 0.07, 0.1, 2.6, 8, 0, 8.7, 6.2);
      const radar = new T.Group();
      radar.position.set(0, 10.1, 6.2);
      const radarBar = new T.Mesh(unitBox, chromeMat);
      radarBar.scale.set(2.2, 0.12, 0.3);
      radarBar.castShadow = true;
      radar.add(radarBar);
      const radarDome = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), whitePaintMat);
      radarDome.position.y = 0.3;
      radar.add(radarDome);
      body.add(radar);
      tris += 12 + 12 + 2; separateMeshes += 2;
      anim.radar = radar;
      // Stern flag pole + waving flag (animated in update).
      cyl(body, chromeMat, 0.04, 0.05, 1.8, 6, 0, 3.2, -12.4);
      const flag = part(body, new T.PlaneGeometry(1.1, 0.7), new T.MeshStandardMaterial({
        color: 0x21e04c, roughness: 0.8, side: T.DoubleSide,
      }), 0.58, 3.85, -12.4);
      flag.castShadow = false;
      anim.flag = flag;
      // ---- Lifeboats (4, orange capsules on davits, L1 roof sides) ----
      for (const [sx, zz] of [[-2.5, -4], [2.5, -4], [-2.5, 1.5], [2.5, 1.5]]) {
        const lb = part(body, new T.CapsuleGeometry(0.5, 2.2, 4, 10), lifeboatMat,
          sx, 5.45, zz, 0, Math.PI / 2, 0);
        void lb;
        box(body, darkMat, 0.12, 0.12, 2.6, sx, 5.15, zz); // davit cradle
        box(body, chromeMat, 0.08, 0.8, 0.08, sx, 5.0, zz - 1.2);
        box(body, chromeMat, 0.08, 0.8, 0.08, sx, 5.0, zz + 1.2);
      }
      // ---- Railings: chrome top rail + posts along both open-deck edges ----
      for (const sx of [-2.72, 2.72]) {
        cyl(body, chromeMat, 0.035, 0.035, 18, 6, sx, 3.35, -2.5, Math.PI / 2, 0, 0);
        for (let i = 0; i < 7; i++) {
          cyl(body, chromeMat, 0.03, 0.03, 0.6, 6, sx, 3.05, -11 + i * 3);
        }
      }
      cyl(body, chromeMat, 0.035, 0.035, 5.4, 6, 0, 3.35, -12.15, 0, Math.PI / 2, 0);
      // ---- Deck furniture: benches fore + aft, deck lights ----
      for (const [bx, bz] of [[-1.5, 10.5], [1.5, 10.5], [-1.5, -10.5], [1.5, -10.5]]) {
        box(body, woodMat, 1.6, 0.12, 0.5, bx, 2.6, bz);
        box(body, woodMat, 1.6, 0.5, 0.1, bx, 2.85, bz - 0.25, 0, -0.15, 0);
        box(body, darkMat, 0.1, 0.25, 0.45, bx - 0.7, 2.5, bz);
        box(body, darkMat, 0.1, 0.25, 0.45, bx + 0.7, 2.5, bz);
      }
      for (const [lx, lz] of [[-2.5, 8], [2.5, 8], [-2.5, -8], [2.5, -8]]) {
        cyl(body, darkMat, 0.06, 0.08, 0.9, 6, lx, 2.85, lz);
        part(body, new T.SphereGeometry(0.12, 8, 6), navWhiteMat, lx, 3.35, lz);
      }
      // ---- Navigation lights: red port (-x), green starboard (+x), white masthead ----
      part(body, new T.SphereGeometry(0.12, 8, 6), navRedMat, -3.05, 5.4, 7.6);
      part(body, new T.SphereGeometry(0.12, 8, 6), navGreenMat, 3.05, 5.4, 7.6);
      part(body, new T.SphereGeometry(0.12, 8, 6), navWhiteMat, 0, 10.5, 6.2);
    }
    const wake = makeWake(ferryGroup, 7.5, 16, -16);
    group.add(ferryGroup);
    return { group: ferryGroup, body, anim, wake, model: glbPrep ? 'glb' : 'placeholder' };
  }

  /* ---------- YACHT (14 m luxury — local forward +z, bow at +z) ---------- */
  function buildYachtMesh(glbScene) {
    const yachtGroup = new T.Group();
    yachtGroup.name = 'yacht-SEA PEARL';
    const body = new T.Group();
    body.name = 'bodyGroup';
    yachtGroup.add(body);
    const glbPrep = glbScene ? prepareShipGLB(glbScene, 'yacht') : null;
    const anim = { radar: null };
    if (glbPrep) {
      body.add(glbPrep.object);
      anim.radar = glbPrep.nodes.radar || null;
    } else {
      // Sleek hull (white clearcoat) + navy sheer stripe + teak deck.
      part(body, hullGeo(14, 4.2, 1.5, 0.4), hullWhiteMat, 0, 0.1, 0);
      part(body, hullGeo(14, 4.24, 0.22, 0.4), stripeMat, 0, 1.15, 0);
      part(body, deckGeo(13.4, 3.9, 0.1), teakMat, 0, 1.55, 0);
      // Rub rail: chrome strip along the sheer line.
      part(body, hullGeo(14, 4.26, 0.08, 0.4), chromeMat, 0, 1.42, 0);
      // Swim platform at the stern + chrome ladder.
      box(body, teakMat, 3.2, 0.12, 1.1, 0, 0.75, -7.3);
      for (const sx of [-1.2, 1.2]) {
        cyl(body, chromeMat, 0.03, 0.03, 1.1, 6, sx, 1.2, -7.85);
        cyl(body, chromeMat, 0.03, 0.03, 0.5, 6, sx, 1.65, -7.85, Math.PI / 2, 0, 0);
      }
      // ---- Main cabin (z -1..+5): white, curved nose, glass all round ----
      box(body, hullWhiteMat, 3.3, 1.5, 6, 0, 2.35, 2);
      // Sloped windshield (front, faces the bow).
      const shield = box(body, glassMat, 3.0, 1.0, 0.08, 0, 2.75, 5.05, 0, -0.5, 0);
      shield.castShadow = false;
      box(body, chromeMat, 3.1, 0.08, 0.1, 0, 3.28, 5.05, 0, -0.5, 0);
      box(body, chromeMat, 0.08, 1.05, 0.1, -1.5, 2.75, 5.05, 0, -0.5, 0);
      box(body, chromeMat, 0.08, 1.05, 0.1, 1.5, 2.75, 5.05, 0, -0.5, 0);
      // Cabin side glass + chrome mullions.
      windowBand(body, 4.5, 0.7, 2.6, 2, -1.68);
      windowBand(body, 4.5, 0.7, 2.6, 2, 1.68);
      // Cabin roof (white, slight overhang) + sunpad on top? No — roof is clean.
      box(body, hullWhiteMat, 3.5, 0.14, 6.2, 0, 3.18, 2);
      // ---- Flybridge (upper helm, z -4..-1, above the aft cabin) ----
      box(body, hullWhiteMat, 3.0, 0.9, 3, 0, 3.7, -2.5);
      const flyShield = box(body, glassMat, 2.7, 0.7, 0.06, 0, 4.35, -1.05, 0, -0.35, 0);
      flyShield.castShadow = false;
      // Flybridge helm: console + wheel + 2 seats.
      box(body, darkMat, 1.1, 0.7, 0.5, 0, 4.5, -1.6);
      const fWheel = part(body, new T.TorusGeometry(0.24, 0.03, 8, 20), darkMat,
        0, 4.75, -1.85, 0, -0.5, 0);
      void fWheel;
      for (const sx of [-0.6, 0.6]) {
        box(body, cushionMat, 0.6, 0.16, 0.55, sx, 4.3, -2.6);
        box(body, cushionBlueMat, 0.6, 0.5, 0.14, sx, 4.6, -2.9, 0, -0.12, 0);
      }
      // ---- Mast: chrome pole + radar dome + antenna + nav lights ----
      cyl(body, chromeMat, 0.05, 0.08, 2.4, 8, 0, 4.4, 0.5);
      const yRadar = part(body, new T.SphereGeometry(0.32, 12, 8), whitePaintMat, 0, 5.35, 0.5);
      void yRadar;
      cyl(body, chromeMat, 0.015, 0.015, 1.2, 6, 0.5, 5.9, 0.5);
      part(body, new T.SphereGeometry(0.09, 8, 6), navWhiteMat, 0, 5.7, 0.5);
      part(body, new T.SphereGeometry(0.09, 8, 6), navRedMat, -1.95, 3.3, 2);
      part(body, new T.SphereGeometry(0.09, 8, 6), navGreenMat, 1.95, 3.3, 2);
      // ---- Foredeck sun pads (2 loungers) + hatch ----
      for (const sx of [-0.9, 0.9]) {
        box(body, cushionMat, 0.85, 0.16, 1.9, sx, 1.75, 5.6);
        box(body, cushionBlueMat, 0.85, 0.5, 0.14, sx, 2.0, 6.45, 0, -0.45, 0);
        box(body, darkMat, 0.8, 0.1, 1.8, sx, 1.62, 5.6);
      }
      box(body, darkGlassMat, 1.4, 0.08, 1.0, 0, 1.62, 3.6);
      // ---- Aft cockpit: sofa + round table + 2 chairs ----
      box(body, cushionMat, 2.6, 0.18, 0.7, 0, 1.75, -5.2);
      box(body, cushionBlueMat, 2.6, 0.55, 0.16, 0, 2.05, -5.55, 0, -0.1, 0);
      cyl(body, chromeMat, 0.05, 0.05, 0.6, 8, 0, 1.9, -4.2);
      cyl(body, teakMat, 0.55, 0.55, 0.08, 16, 0, 2.22, -4.2);
      for (const sx of [-0.9, 0.9]) {
        box(body, cushionMat, 0.55, 0.16, 0.55, sx, 1.75, -4.2);
        box(body, cushionBlueMat, 0.55, 0.5, 0.14, sx, 2.0, -4.5, 0, -0.1, 0);
      }
      // ---- Chrome bow + side rails ----
      for (const sx of [-1.7, 1.7]) {
        cyl(body, chromeMat, 0.03, 0.03, 2.6, 6, sx, 2.1, 4.6, Math.PI / 2, 0, 0);
        cyl(body, chromeMat, 0.03, 0.03, 0.5, 6, sx, 1.85, 3.4);
        cyl(body, chromeMat, 0.03, 0.03, 0.5, 6, sx, 1.85, 5.9);
      }
      cyl(body, chromeMat, 0.03, 0.03, 3.4, 6, 0, 2.1, 5.95, 0, Math.PI / 2, 0);
      // Lifebuoy (orange ring) on the cabin side + anchor windlass.
      const buoy = part(body, new T.TorusGeometry(0.32, 0.09, 8, 18), lifeboatMat,
        1.72, 2.6, -0.5, 0, 0, 0);
      buoy.rotation.y = Math.PI / 2;
      cyl(body, darkMat, 0.18, 0.22, 0.3, 10, 0, 1.7, 6.4);
      // Outboard-style stern pods (twin inboard pods under the platform).
      for (const sx of [-0.9, 0.9]) {
        box(body, darkMat, 0.5, 0.5, 0.9, sx, 0.5, -7.0);
      }
    }
    const wake = makeWake(yachtGroup, 3.2, 7, -8.5);
    group.add(yachtGroup);
    return { group: yachtGroup, body, anim, wake, model: glbPrep ? 'glb' : 'placeholder' };
  }

  /* ---------- Ferry object (scheduled loop, double-ended) ---------- */
  function makeFerry(mesh) {
    const topMs = FERRY_TOP_KMH / 3.6;
    let state = 'docked'; // 'docked' | 'sailing'
    let dockIndex = 0; // 0 = Beach Pier A, 1 = Port Pier B
    let stateTimer = FERRY_DOCK_SECONDS;
    let speed = 0;
    let _elapsed = 0;
    const ferry = {
      group: mesh.group,
      bodyGroup: mesh.body,
      kind: 'ferry',
      name: 'Grand Ferry',
      nameUr: 'گرینڈ فیری',
      topSpeedKmh: FERRY_TOP_KMH,
      model: mesh.model || 'placeholder',
      get state() { return state; },
      get dockIndex() { return dockIndex; },
      get stateTimer() { return stateTimer; },
      get speed() { return speed; },
      get speedKmh() { return Math.abs(speed) * 3.6; },
      get wakeOpacity() { return mesh.wake.mat.opacity; },
      get deckY() { return FERRY_DECK_Y; },
      getPosition() {
        return { x: mesh.group.position.x, z: mesh.group.position.z, rotY: mesh.group.rotation.y };
      },
      // Harness / debug: jump the ferry to a dock or mid-route state.
      setPosition(x, z, rotY = Math.PI / 2) {
        mesh.group.position.set(x, WATER_Y, z);
        mesh.group.rotation.y = rotY;
        mesh.group.rotation.x = 0; mesh.group.rotation.z = 0;
        mesh.body.position.y = 0;
        mesh.body.rotation.x = 0; mesh.body.rotation.z = 0;
        speed = 0;
      },
      setSchedule(nextDockIndex, timer = FERRY_DOCK_SECONDS) {
        dockIndex = nextDockIndex === 1 ? 1 : 0;
        const d = dockIndex === 0 ? FERRY_ROUTE.A : FERRY_ROUTE.B;
        this.setPosition(d.x, d.z, Math.PI / 2);
        state = 'docked';
        stateTimer = timer;
      },
      // Side boarding point (starboard / shore side, midship).
      boardingPoint() {
        return {
          x: mesh.group.position.x,
          z: mesh.group.position.z - 3.6,
        };
      },
      stop() {
        speed = 0;
        mesh.body.position.y = 0;
        mesh.body.rotation.x = 0; mesh.body.rotation.z = 0;
      },
      remove() { group.remove(mesh.group); },
      update(dt, elapsed = 0) {
        if (dt <= 0) return;
        _elapsed = elapsed;
        const A = FERRY_ROUTE.A, B = FERRY_ROUTE.B;
        if (state === 'docked') {
          stateTimer -= dt;
          speed += (0 - speed) * (1 - Math.exp(-3 * dt));
          if (stateTimer <= 0) {
            state = 'sailing';
            stateTimer = 0;
          }
        } else {
          // Sail toward the OTHER dock. Heading stays east (double-ended);
          // the westbound leg is sailed in REVERSE at 85% speed.
          const target = dockIndex === 0 ? B : A;
          const dx = target.x - mesh.group.position.x;
          const dir = Math.sign(dx) || 1;
          const cruise = topMs * (dir > 0 ? 1 : 0.85);
          speed += (cruise * dir - speed) * (1 - Math.exp(-1.2 * dt));
          mesh.group.position.x += speed * dt;
          // Arrive: snap to the dock centre, switch dock, start the timer.
          if ((dir > 0 && mesh.group.position.x >= target.x)
            || (dir < 0 && mesh.group.position.x <= target.x)) {
            mesh.group.position.x = target.x;
            mesh.group.position.z = FERRY_LANE_Z;
            dockIndex = dockIndex === 0 ? 1 : 0;
            state = 'docked';
            stateTimer = FERRY_DOCK_SECONDS;
            speed = 0;
          }
        }
        mesh.group.position.y = WATER_Y;
        mesh.group.position.z = FERRY_LANE_Z;
        mesh.group.rotation.y = Math.PI / 2; // heading fixed east
        // Gentle roll + pitch on the body only; bow lifts a touch at speed.
        const speedRatio = Math.min(1, Math.abs(speed) / topMs);
        mesh.body.position.y = Math.sin(_elapsed * 0.8) * 0.07 * (1 - 0.4 * speedRatio);
        mesh.body.rotation.z = Math.sin(_elapsed * 0.6) * 0.015;
        mesh.body.rotation.x = Math.sin(_elapsed * 0.5 + 1) * 0.01 + speedRatio * 0.012;
        // Wake: bright + long at speed, faint while docked.
        mesh.wake.mat.opacity = 0.1 + 0.45 * speedRatio;
        mesh.wake.mesh.scale.set(0.7 + 0.6 * speedRatio, 0.6 + 0.9 * speedRatio, 1);
        // Radar sweeps; flag waves; funnel smoke rises + fades.
        if (mesh.anim.radar) mesh.anim.radar.rotation.y = _elapsed * 1.5;
        if (mesh.anim.flag) {
          mesh.anim.flag.rotation.y = Math.sin(_elapsed * 2.2) * 0.3;
          mesh.anim.flag.scale.x = 1 + 0.08 * Math.sin(_elapsed * 3);
        }
        for (const p of mesh.anim.smoke || []) {
          const c = (_elapsed * 0.22 + p.phase) % 1;
          p.mesh.position.y = p.baseY + c * 3.2;
          const s = 0.6 + c * 1.3;
          p.mesh.scale.set(s, s, s);
          p.mat.opacity = 0.5 * (1 - c);
        }
      },
    };
    ferry.setPosition(FERRY_ROUTE.A.x, FERRY_ROUTE.A.z, Math.PI / 2);
    return ferry;
  }

  /* ---------- Yacht craft (drive API mirrors W2 city-boat.js) ---------- */
  function makeYacht(mesh, spawn) {
    const spec = {
      topKmh: 70, accel: 7, reverseMax: 5,
      turnRate: 0.95, turnCap: 0.62, steerEase: 4.0, bobAmp: 0.07,
    };
    const topMs = spec.topKmh / 3.6;
    let speed = 0;
    let accelS = 0, brakeS = 0, steerS = 0;
    const yacht = {
      group: mesh.group,
      bodyGroup: mesh.body,
      kind: 'yacht',
      name: spawn.name,
      nameUr: spawn.nameUr,
      topSpeedKmh: spec.topKmh,
      bounds: { ...WATER_BOUNDS },
      model: mesh.model || 'placeholder',
      get speed() { return speed; },
      get speedKmh() { return Math.abs(speed) * 3.6; },
      get wakeOpacity() { return mesh.wake.mat.opacity; },
      // Post-boot GLB upgrade for THIS yacht (see swapYachtModel below).
      swapModel(gltfScene) { return swapYachtModel(yacht, gltfScene); },
      setPosition(x, z, rotY = 0) {
        mesh.group.position.set(x, WATER_Y, z);
        mesh.group.rotation.y = rotY;
        mesh.group.rotation.x = 0; mesh.group.rotation.z = 0;
        mesh.body.position.y = 0;
        mesh.body.rotation.x = 0; mesh.body.rotation.z = 0;
        speed = 0; accelS = 0; brakeS = 0; steerS = 0;
      },
      getPosition() {
        return { x: mesh.group.position.x, z: mesh.group.position.z, rotY: mesh.group.rotation.y };
      },
      stop() {
        speed = 0; accelS = 0; brakeS = 0; steerS = 0;
        mesh.body.position.y = 0;
        mesh.body.rotation.x = 0; mesh.body.rotation.z = 0;
      },
      remove() { group.remove(mesh.group); },
      // Stern boarding point (the transom faces the shore).
      boardingPoint() {
        const sin = Math.sin(mesh.group.rotation.y);
        const cos = Math.cos(mesh.group.rotation.y);
        return {
          x: mesh.group.position.x - sin * 7.5,
          z: mesh.group.position.z - cos * 7.5,
        };
      },
      update(dt, input = {}, elapsed = 0) {
        if (dt <= 0) return;
        const inp = input || {};
        const accelIn = clamp(numIn(inp.accel), 0, 1);
        const brakeIn = clamp(numIn(inp.brake), 0, 1);
        const steerIn = clamp(numIn(inp.steer), -1, 1);
        const easeK = (rate) => 1 - Math.exp(-rate * dt);
        accelS += (accelIn - accelS) * easeK(5);
        brakeS += (brakeIn - brakeS) * easeK(6);
        const steerRate = spec.steerEase * (1 - 0.5 * Math.min(1, Math.abs(speed) / topMs));
        steerS += (steerIn - steerS) * easeK(steerRate);
        if (accelS > 0.01) {
          const target = accelS * topMs;
          const pull = speed >= target ? 0 : Math.max(0.5, 1 - speed / target);
          speed += spec.accel * accelS * pull * dt;
        }
        if (brakeS > 0.01) {
          if (speed > 0.5) {
            speed -= 18 * brakeS * Math.min(1, speed / 6 + 0.35) * dt;
          } else {
            const revTarget = brakeS * spec.reverseMax;
            const revPull = -speed >= revTarget ? 0
              : Math.max(0.5, 1 - (-speed) / Math.max(revTarget, 0.01));
            speed -= spec.accel * 0.6 * brakeS * revPull * dt;
          }
        }
        if (accelS < 0.05 && brakeS < 0.05) {
          speed -= Math.sign(speed) * 4 * dt; // water drag
          if (Math.abs(speed) < 0.15) speed = 0;
        }
        speed = clamp(speed, -spec.reverseMax, topMs);
        if (Math.abs(speed) > 0.3) {
          const speedFactor = Math.min(1, 0.25 + 0.75 * Math.abs(speed) / topMs);
          let turn = -steerS * Math.sign(speed) * speedFactor * spec.turnRate;
          const cap = spec.turnCap * (1 - 0.35 * Math.min(1, Math.abs(speed) / topMs));
          turn = cap * Math.tanh(turn / cap);
          mesh.group.rotation.y += turn * dt;
        }
        const sin = Math.sin(mesh.group.rotation.y);
        const cos = Math.cos(mesh.group.rotation.y);
        mesh.group.position.x += sin * speed * dt;
        mesh.group.position.z += cos * speed * dt;
        // Water bounds: hard clamp + dead stop on a hit (W2 bug fix:
        // *= 0.5 every frame collapsed the speed to ~0 even in open
        // water once the wall was touched). Bridge corridor |x| < 7 is
        // dry deck — push the yacht back out to ±7.
        let hit = false;
        if (mesh.group.position.x < WATER_BOUNDS.minX + 2) { mesh.group.position.x = WATER_BOUNDS.minX + 2; hit = true; }
        if (mesh.group.position.x > WATER_BOUNDS.maxX - 2) { mesh.group.position.x = WATER_BOUNDS.maxX - 2; hit = true; }
        if (mesh.group.position.z < WATER_BOUNDS.minZ + 1) { mesh.group.position.z = WATER_BOUNDS.minZ + 1; hit = true; }
        if (mesh.group.position.z > WATER_BOUNDS.maxZ - 1) { mesh.group.position.z = WATER_BOUNDS.maxZ - 1; hit = true; }
        if (Math.abs(mesh.group.position.x) < BRIDGE_HALF_WIDTH
          && mesh.group.position.z > WATER_BOUNDS.minZ
          && mesh.group.position.z < WATER_BOUNDS.maxZ) {
          mesh.group.position.x = (mesh.group.position.x >= 0 ? 1 : -1) * BRIDGE_HALF_WIDTH;
          hit = true;
        }
        if (hit) speed = 0;
        mesh.group.position.y = WATER_Y;
        const speedRatio = Math.min(1, Math.abs(speed) / topMs);
        const bobAmp = spec.bobAmp * (1 - 0.45 * speedRatio);
        mesh.body.position.y = Math.sin(elapsed * 0.9 + 0.4) * bobAmp;
        mesh.body.rotation.x = Math.sin(elapsed * 0.7 + 0.4) * 0.02 + accelS * 0.025;
        mesh.body.rotation.z = Math.sin(elapsed * 0.8 + 1.4) * 0.03;
        mesh.wake.mat.opacity = 0.12 + 0.5 * speedRatio;
        mesh.wake.mesh.scale.set(0.7 + 0.6 * speedRatio, 0.6 + 0.9 * speedRatio, 1);
        mesh.wake.mesh.position.z = -(8.5 + 1.2 * speedRatio);
      },
    };
    yacht._phase = 0.4;
    return yacht;
  }

  /* ---------- Build the ships ----------
     GLB resolution: the boot registry first (registerShipGLB), then
     preloaded scenes via ctx.shipGLBs ({ ferry, yacht } — same pattern
     as ctx.characters), else the procedural build. */
  const glbScenes = ctx.shipGLBs || {};
  const ferry = makeFerry(buildFerryMesh(
    _resolveShipGLB('ferry', glbScenes.ferry)));
  const yacht = makeYacht(buildYachtMesh(
    _resolveShipGLB('yacht', glbScenes.yacht)), YACHT_SPAWN);
  yacht.setPosition(YACHT_SPAWN.x, YACHT_SPAWN.z, YACHT_SPAWN.rotY);

  /* ---------- Piers (Beach + Port) + marina dock ---------- */
  // Wooden pier: plank deck + support posts + end lamps + sign posts.
  // Deck top y 0.31 (low boardwalk — the player at y=0 reads it as a
  // small step, like the beach boardwalk). Deck has NO collider (it is
  // walkable once the SPEC 4 walkway exemption lands); only the lamp
  // posts at the pier end collide.
  function buildPier(pier) {
    const { x, z0, z1 } = pier;
    const zc = (z0 + z1) / 2, len = z1 - z0;
    // Planks across the deck (bucketed via static meshes here).
    for (let i = 0; i < 8; i++) {
      const zz = z0 + 1 + i * ((len - 2) / 7);
      const g = unitBox.clone();
      g.scale(4, 0.14, (len - 2) / 7 + 0.15);
      const m = new T.Mesh(g, woodLightMat);
      m.position.set(x, 0.24, zz);
      m.castShadow = true; m.receiveShadow = true;
      group.add(m);
      tris += triOf(g); separateMeshes++;
    }
    // Deck edge beams (long, both sides).
    for (const sx of [-1.95, 1.95]) {
      const g = unitBox.clone();
      g.scale(0.18, 0.22, len);
      const m = new T.Mesh(g, woodMat);
      m.position.set(x + sx, 0.28, zc);
      m.castShadow = true;
      group.add(m);
      tris += triOf(g); separateMeshes++;
    }
    // Support posts down into the water (visual; no colliders).
    for (const [px, pz] of [[-1.8, z0 + 1], [1.8, z0 + 1], [-1.8, z1 - 1], [1.8, z1 - 1],
      [-1.8, zc], [1.8, zc]]) {
      staticPart(new T.CylinderGeometry(0.11, 0.13, 1.4, 6), woodMat, x + px, 0.1, pz);
    }
    // End lamps (collide — thin posts the player walks around).
    for (const sx of [-1.7, 1.7]) {
      staticPart(new T.CylinderGeometry(0.07, 0.09, 2.2, 6), darkMat, x + sx, 1.1, z1 - 0.6);
      staticPart(new T.SphereGeometry(0.16, 8, 6), navWhiteMat, x + sx, 2.3, z1 - 0.6);
      addCol(x + sx - 0.15, x + sx + 0.15, z1 - 0.75, z1 - 0.45);
    }
    // Timber fenders on the ferry side of the pier end.
    for (const fz of [z1 - 4, z1 - 2]) {
      staticPart(new T.CylinderGeometry(0.16, 0.16, 1.0, 8), darkMat, x + 2.1, 0.5, fz, 0, 0, 0);
    }
  }
  buildPier(PIERS[0]);
  buildPier(PIERS[1]);
  sign('BEACH PIER', '#00e5ff', 130, 2.6, 162, Math.PI, 5, 'FERRY • فیری');
  sign('PORT PIER', '#00e5ff', 270, 2.6, 162, Math.PI, 5, 'FERRY • بندرگاہ');
  sign('GRAND FERRY', '#ffd27a', 130, 3.6, 163, Math.PI, 6, 'BEACH ↔ PORT • ساحل ↔ بندرگاہ');

  // Marina: floating dock + posts + sign (yacht moors just east of it).
  for (let i = 0; i < 4; i++) {
    const g = unitBox.clone();
    g.scale(0.85, 0.14, 4);
    const m = new T.Mesh(g, woodLightMat);
    m.position.set(-210.2 + i * 0.9, 0.18, 168);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    tris += triOf(g); separateMeshes++;
  }
  for (const [px, pz] of [[-210.4, 166.2], [-207.4, 166.2], [-210.4, 169.8], [-207.4, 169.8]]) {
    staticPart(new T.CylinderGeometry(0.09, 0.11, 1.1, 6), woodMat, px, 0.55, pz);
  }
  addCol(-210.6, -207.0, 166.0, 170.0); // marina dock platform
  staticPart(new T.CylinderGeometry(0.07, 0.09, 2.4, 6), darkMat, -208, 1.2, 165.4);
  addCol(-208.15, -207.85, 165.25, 165.55); // marina sign post
  sign('YACHT MARINA', '#00e5ff', -208, 2.6, 165.5, Math.PI, 6, 'SEA PEARL • سی پرل یاٹ');

  /* ---------- Boarding / riding API ---------- */
  // Distance from a point to a pier's deck segment (x = pierX, z 162..178).
  function distToPierSegment(px, pz, pier) {
    const dx = Math.abs(px - pier.x);
    const dz = pz < 162 ? 162 - pz : pz > 178 ? pz - 178 : 0;
    return Math.hypot(dx, dz);
  }
  let ferryRider = null; // player group standing on the ferry deck
  let activeYacht = null; // yacht currently being driven
  let yachtDriver = null; // player group hidden while yachting

  function nearestFerryBoarding(px, pz) {
    if (ferry.state !== 'docked') return null;
    const pier = PIERS[ferry.dockIndex];
    const d = distToPierSegment(px, pz, pier);
    if (d > BOARD_FERRY_DISTANCE) return null;
    return { pier, dist: d };
  }
  function boardFerry(playerGroup, pier) {
    if (!playerGroup) return null;
    if (ferryRider) return null; // already aboard
    if (ferry.state !== 'docked') return null;
    const want = PIERS[ferry.dockIndex];
    if (pier && pier.id !== want.id) return null;
    const d = distToPierSegment(playerGroup.position.x, playerGroup.position.z, want);
    if (d > BOARD_FERRY_DISTANCE) return null;
    ferryRider = playerGroup;
    syncFerryRider();
    return ferry;
  }
  function syncFerryRider() {
    if (!ferryRider) return;
    // Deck point, starboard side of the main deck (local +x = -z world
    // when the ferry heads east, i.e. the shore side).
    const local = new T.Vector3(1.0, FERRY_DECK_Y, 0);
    const world = local.clone().applyEuler(ferry.group.rotation);
    ferryRider.position.set(
      ferry.group.position.x + world.x,
      ferry.group.position.y + world.y,
      ferry.group.position.z + world.z);
    ferryRider.rotation.y = ferry.group.rotation.y;
  }
  function exitFerry() {
    if (!ferryRider) return null;
    if (ferry.state !== 'docked') return null; // wait for the next pier
    const pier = PIERS[ferry.dockIndex];
    const rider = ferryRider;
    ferryRider = null;
    rider.position.set(pier.x, 0, pier.rootZ);
    rider.rotation.y = Math.PI; // face the sea
    if (rider.visible !== undefined) rider.visible = true;
    return rider;
  }
  function getFerryState() {
    const dock = PIERS[ferry.dockIndex];
    const other = PIERS[1 - ferry.dockIndex];
    return {
      state: ferry.state,
      dockIndex: ferry.dockIndex,
      dockName: dock.name,
      dockNameUr: dock.nameUr,
      nextDockName: other.name,
      nextDockNameUr: other.nameUr,
      nextDepartureIn: ferry.state === 'docked' ? Math.max(0, Math.ceil(ferry.stateTimer)) : 0,
      speedKmh: ferry.speedKmh,
      position: ferry.getPosition(),
      riderAboard: !!ferryRider,
    };
  }

  function nearestYacht(px, pz) {
    if (activeYacht) return null;
    const bp = yacht.boardingPoint();
    const d = Math.hypot(px - bp.x, pz - bp.z);
    if (d > BOARD_YACHT_DISTANCE) return null;
    return { yacht, dist: d };
  }
  function enterYacht(playerGroup, craft) {
    if (!playerGroup || activeYacht) return null;
    const target = craft || yacht;
    if (target !== yacht) return null;
    const bp = yacht.boardingPoint();
    const d = Math.hypot(playerGroup.position.x - bp.x, playerGroup.position.z - bp.z);
    if (d > BOARD_YACHT_DISTANCE) return null;
    activeYacht = yacht;
    yachtDriver = playerGroup;
    playerGroup.visible = false;
    return yacht;
  }
  function exitYacht() {
    if (!activeYacht || !yachtDriver) return null;
    const p = yacht.getPosition();
    const driver = yachtDriver;
    activeYacht = null;
    yachtDriver = null;
    // Back on the sand: nearest shore point, never in the water.
    const ex = clamp(p.x, -288, 288);
    const ez = 163.8;
    driver.position.set(ex, 0, ez);
    driver.rotation.y = Math.PI;
    driver.visible = true;
    return driver;
  }

  const pois = [
    { name: 'Beach Pier', nameUr: 'بیچ گھاٹ', x: 130, z: 170, icon: '⛴️' },
    { name: 'Port Pier', nameUr: 'بندرگاہ گھاٹ', x: 270, z: 170, icon: '⛴️' },
    { name: 'Yacht Marina', nameUr: 'یاٹ مرینا', x: -208, z: 168, icon: '🛥️' },
  ];

  return {
    colliders,
    tris: Math.round(tris),
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    ferry,
    yacht,
    piers: PIERS.map((p) => ({ ...p })),
    marina: { ...MARINA },
    pois,
    waterBounds: { ...WATER_BOUNDS },
    waterY: WATER_Y,
    boardFerry,
    exitFerry,
    getFerryState,
    nearestFerryBoarding,
    enterYacht,
    exitYacht,
    getActiveYacht() { return activeYacht; },
    isYachting() { return !!activeYacht; },
    isRidingFerry() { return !!ferryRider; },
    nearestYacht,
    update(dt, elapsed = 0, input = null) {
      ferry.update(dt, elapsed);
      if (ferryRider) syncFerryRider();
      if (activeYacht && input) activeYacht.update(dt, input, elapsed);
      else yacht.update(dt, {}, elapsed); // parked yacht still bobs + wakes faintly
    },
  };
}

/* ---------- Post-boot GLB upgrades (W0 delivery) ----------
   swapFerryModel / swapYachtModel replace the procedural bodyGroup
   contents with a prepared GLB scene, keeping group/bodyGroup/wake and
   every API above untouched. */
export function swapFerryModel(ferry, gltfScene) {
  if (!ferry || !ferry.bodyGroup || !gltfScene) return false;
  const prep = prepareShipGLB(gltfScene, 'ferry');
  if (!prep) return false;
  while (ferry.bodyGroup.children.length) {
    ferry.bodyGroup.remove(ferry.bodyGroup.children[0]);
  }
  ferry.bodyGroup.add(prep.object);
  ferry.model = 'glb';
  ferry.glbMissing = prep.glbMissing;
  ferry.glbSize = prep.size;
  return true;
}
export function swapYachtModel(yacht, gltfScene) {
  if (!yacht || !yacht.bodyGroup || !gltfScene) return false;
  const prep = prepareShipGLB(gltfScene, 'yacht');
  if (!prep) return false;
  while (yacht.bodyGroup.children.length) {
    yacht.bodyGroup.remove(yacht.bodyGroup.children[0]);
  }
  yacht.bodyGroup.add(prep.object);
  yacht.model = 'glb';
  yacht.glbMissing = prep.glbMissing;
  yacht.glbSize = prep.size;
  return true;
}
