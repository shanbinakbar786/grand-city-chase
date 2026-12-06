/**
 * Grand City Chase — DRIVABLE BOAT + JET SKI (Worker W2, Round 13)
 * ==================================================================
 * Two moored cabin boats + two jet skis at Grand Beach, boardable from
 * the shoreline (E prompt within 5 m) and drivable on the sea.
 *
 *   export function buildBoat(ctx) -> {
 *     colliders, tris, meshes, boats, jetSkis, craft, dock, pois,
 *     waterBounds, waterY, update, enterBoat, exitBoat,
 *     getActiveCraft, isBoating, nearestCraft }
 *   export const WATER_BOUNDS / WATER_Y / BOAT_SPAWNS / JETSKI_SPAWNS /
 *     ENTER_BOAT_DISTANCE
 *
 * SITES (checked against city-terrain.js before building):
 *   SEA: extension water x 230..290 / -290..-230, z 165..225 (water AABBs)
 *     + central sea x ±230, same z band. Drivable water = x -290..290,
 *     z 166..224, EXCEPT the bridge corridor |x| < 7 (dry bridge deck
 *     crosses the sea there — a boat cannot pass under it, it is pushed
 *     back to x = ±7). Water surface y = 0.06 (same as the terrain planes).
 *   SHORE: sand pads end at z 165; the player walks to the water's edge
 *     (z ≈ 164) and boards from there — craft are moored ~3 m off the
 *     sand (boat z 168, jet ski z 167), inside the 5.0 m board gate.
 *   MOORED CRAFT: boat (252,168) + jet ski (238,167) east,
 *     boat (-252,168) + jet ski (-238,167) west. All clear of the R12
 *     scenery bobbing boats (-258,208) / (262,215), beach props (z ≤ 155),
 *     lifeguard tower (-170,150) and volleyball court (170,120).
 *   DOCK: wooden floating dock + sign at the east mooring (244,166),
 *     sign post at the west mooring (-244,166).
 *
 * REALISM (owner order): proper 3D, real-world-like — NO boxy/low-poly
 * shortcuts. Hulls are extruded side-profiles with a bevel (raked bow,
 * curved keel, flared sides), not boxes: deck, centre console +
 * windshield, helm seats + rear bench, outboard motor, chrome bow rail,
 * steering wheel, nav light. Jet ski: extruded hull, two-tier seat,
 * handlebars, foot wells, jet nozzle, nose hatch. PBR materials
 * (clearcoat hulls, glass windshields, chrome rails). Honest limit:
 * full GTA 5 rendered-video realism is impossible in a phone browser
 * game — quality is pushed as high as the phone holds smoothly.
 *
 * PHYSICS: same throttle→target-speed shape as the W10 car audit fix
 * (half throttle ≈ half top speed, easing off brings the craft to a
 * stop). Boat: 55 km/h, slow wide turns. Jet ski: 85 km/h, nimble.
 * Craft stay on the water plane (y = WATER_Y, bob on an inner bodyGroup
 * so the heading never tilts) and inside WATER_BOUNDS.
 *
 * EXIT: exitBoat() always puts the player back ON SAND (z ≤ 163.8,
 * y = 0) — never in the water collider, never teleported across town.
 *
 * WIRING: world.js / index.html are NOT edited by this module — see
 * PATCH SPECS in ~/workspace/gcc-r5-harness/r13-w2-notes.md.
 * Animation: buildBoat returns update(dt, elapsed, input) — drives the
 * active craft with `input` ({accel, brake, steer}, same shape as cars)
 * and bobs every parked craft + the dock flag + mooring buoys.
 *
 * REAL GLBs (Round 13 pivot): the procedural builders below are
 * PLACEHOLDERS. The final models are real Vinish.dev GLBs (see BOAT_GLB),
 * wired through the same registry pattern as vehicles.js
 * (registerVehicleGLB): registerBoatGLB(kind, gltf.scene) once at boot,
 * buildBoat() checks the registry FIRST and clones the GLB scene —
 * clone() shares geometry, so the two boats cost no extra geometry
 * memory. A missing node degrades that ONE animation (recorded on
 * craft.glbMissing) and never throws. A failed GLB load simply never
 * registers, and the placeholder builds instead — a craft is never
 * missing. swapCraftModel() is the post-boot upgrade path (same idea as
 * the NPC GLB upgrade): build with the placeholder, swap when the GLB
 * arrives, without touching physics, enter/exit, bob or wake.
 */
import * as THREE from 'three';
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)

// ---- Water + spawn constants (pure data — harness + index.html) ----
export const WATER_Y = 0.06;
export const WATER_BOUNDS = { minX: -290, maxX: 290, minZ: 166, maxZ: 224 };
export const BRIDGE_HALF_WIDTH = 7; // |x| < 7 is the dry bridge deck — no boats
export const ENTER_BOAT_DISTANCE = 5.0; // board gate from the shoreline
export const BOAT_SPAWNS = [
  { x: 252, z: 168, rotY: 0, name: 'Sea Rider', nameUr: 'سمندری کشتی', accent: 0x1a5cff },
  { x: -252, z: 168, rotY: 0, name: 'Sea Star', nameUr: 'سمندری کشتی', accent: 0xd21f2b },
];
export const JETSKI_SPAWNS = [
  { x: 238, z: 167, rotY: 0, name: 'Jet Ski', nameUr: 'جیٹ اسکی', accent: 0xd21f2b },
  { x: -238, z: 167, rotY: 0, name: 'Jet Ski', nameUr: 'جیٹ اسکی', accent: 0xff7a00 },
];
export const DOCK = { x: 244, z: 166, name: 'Boat Dock', nameUr: 'کشتی گھاٹ' };
// ROUND 14 (W10) — tour boats: ride as a passenger (E), take the helm
// to drive (E while sailing), exit to the sand (E). They cruise an
// ambient waypoint loop when nobody is aboard (dock 20 s at the
// mooring each lap) so the sea always has boats MOVING on it.
//   Fishing boat loop (west basin): mooring (-180,168) -> (-180,205)
//     -> (-60,205) -> (-60,190) -> (-180,190) -> mooring.
//   Sailboat loop (east basin, R28C DECONFLICT): mooring (210,168)
//     -> (205,172) -> (155,172) -> (155,168) -> mooring. The old
//     z 190/205 rectangle crossed the ferry lane (z 180) and the
//     container lane — 600 s probe: ferry/sail 2.1 m, container/sail
//     2.5 m centre separation (hulls through each other). The new
//     along-shore lane stays south of the ferry hull (z >= 177),
//     east of Beach Pier (x 130) and west of the moored craft
//     (x >= 238). Fishing loop unchanged (tanker moved far-west in
//     city-ships.js R28C, so their lanes no longer cross).
export const BOARD_TOUR_DISTANCE = 7.0; // board gate, to the craft centre (12 m boats)
export const FISHING_SPAWNS = [
  { x: -180, z: 168, rotY: 0, name: 'Fishing Boat', nameUr: 'ماہی گیری کشتی', accent: 0x2a6db0 },
];
export const SAIL_SPAWNS = [
  { x: 210, z: 168, rotY: 0, name: 'Sailboat', nameUr: 'بادبانی کشتی', accent: 0xf4f7f8 },
];
export const FISHING_LOOP = [
  { x: -180, z: 168, dock: true }, // mooring — dock 20 s each lap
  { x: -180, z: 205 },
  { x: -60, z: 205 },
  { x: -60, z: 190 },
  { x: -180, z: 190 },
];
export const SAIL_LOOP = [
  { x: 210, z: 168, dock: true }, // mooring — dock 20 s each lap
  { x: 200, z: 171.5 },
  { x: 165, z: 171.5 },
  { x: 152, z: 170.5 },
  { x: 165, z: 169 },
  { x: 195, z: 169 },
];
// Rider deck points (group-local, after the GLB yOffset): the open
// aft deck, where the player stands visible while riding. Fishing
// boat deck top ~1.5 m in file - 0.5 offset = 1.0; sailboat deck
// top ~1.6 m - 0.4 offset = 1.2. W4's CDP visual check confirms the
// rider's feet sit on the deck (see r14-w10-notes.md).
export const TOUR_DECK_LOCAL = {
  fishingboat: { x: 0, y: 1.0, z: -3.5 },
  sailboat: { x: 0, y: 1.2, z: -1.5 },
};

// ---- Real GLB models (Round 13 pivot, owner order 2 Dec ~22:40 PKT) ----
// W0 sourced these from Vinish.dev (CC BY 4.0, no login, original designs,
// no brands). VERIFIED by W2 from the files (see r13-w2-notes.md):
//   speedboat 14,038 tris, 2.30 x 6.82 m, nodes Speedboat/Motor/Propeller,
//     front +Z (Motor at z -2.9, Propeller at z -3.62), keel at y 0.
//   jet ski  10,994 tris, 1.20 x 3.37 m, nodes Jet_Ski/Handlebar,
//     front +Z (Handlebar at z +0.4), keel at y 0.
// Both under the 25k tri target, real metres, front +Z like the game.
// Mint's red speedboat was REJECTED (1 mesh, no separate nodes, 1.9 m
// scale, 1.5 MB). Sailboat (14.8 m mast) + fishing boat (11.9 m) were
// rejected for the SMALL speedboat role — ROUND 14 (W10) revives them
// as their OWN craft kinds (tour boats: ride as a passenger, take the
// helm to drive, ambient waypoint loops). VERIFIED by W10 from the
// files (probe-r14-w10-glb.mjs, 3 Dec 2026):
//   fishing boat 18,222 tris, 4.55 x 11.90 m, nodes Propeller/Radar/Rudder,
//     front +Z (Propeller at z -4.81), keel at y 0.
//   sailboat 19,554 tris, 2.80 x 8.45 m (mast 13.48), nodes Boom/Rudder,
//     front +Z, keel at y 0.
// Credit (already in CREDITS.md — the 43-model Vinish list names both):
//   "Fishing Boat" + "Sailboat" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0
export const BOAT_GLB = {
  speedboat: {
    url: 'assets/vehicles/vinish-speedboat.glb',
    file: 'vinish-speedboat.glb',
    credit: '"Speedboat" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0',
    tris: 14038, yOffset: -0.3, // keel 0.3 m under the waterline at rest
    nodes: { motor: 'Motor', propeller: 'Propeller' },
  },
  jetski: {
    url: 'assets/vehicles/vinish-jet-ski.glb',
    file: 'vinish-jet-ski.glb',
    credit: '"Jet Ski" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0',
    tris: 10994, yOffset: -0.08, // jet ski floats shallow
    nodes: { handlebar: 'Handlebar' },
  },
  // ROUND 14 (W10) — tour boats (ride + drive + ambient loops).
  fishingboat: {
    url: 'assets/vehicles/vinish-fishingboat.glb',
    file: 'vinish-fishingboat.glb',
    credit: '"Fishing Boat" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0',
    tris: 18222, yOffset: -0.5, // trawler draft ~0.5 m
    nodes: { propeller: 'Propeller', radar: 'Radar', rudder: 'Rudder' },
  },
  sailboat: {
    url: 'assets/vehicles/vinish-sailboat.glb',
    file: 'vinish-sailboat.glb',
    credit: '"Sailboat" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0',
    tris: 19554, yOffset: -0.4, // keel 0.4 m under the waterline at rest
    nodes: { boom: 'Boom', rudder: 'Rudder' },
  },
};

/**
 * Prepare a loaded GLB scene for use as a craft model. Clones the scene
 * (one loaded GLB serves both boats), enables shadows, applies the
 * per-model waterline offset, and resolves the animatable nodes by name
 * (Motor / Propeller / Handlebar). Returns { object, nodes, size } —
 * `object` goes inside the craft's bodyGroup, so bob/pitch/roll and the
 * wake keep working exactly as with the placeholder. The GLB's own
 * forward is +Z, matching the game's forward, so no rotation is needed.
 * @param {Object} gltfScene — a loaded gltf.scene (THREE.Object3D)
 * @param {string} kind — 'boat' | 'jetski' | 'fishingboat' | 'sailboat'
 *   ('boat' is the speedboat kind key in BOAT_GLB).
 */
export function prepareBoatGLB(gltfScene, kind) {
  const spec = BOAT_GLB[kind === 'boat' ? 'speedboat' : kind] || BOAT_GLB.speedboat;
  const object = gltfScene.clone(true);
  object.position.set(0, spec.yOffset, 0);
  object.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const wired = wireBoatGLBNodes(kind, object, spec.nodes);
  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);
  return { object, nodes: wired, glbMissing: wired.glbMissing, size: { x: size.x, y: size.y, z: size.z } };
}

// Find one node by exact name, then by fuzzy substring (case-insensitive).
function _findGLBNode(root, exact, fuzzy) {
  if (!root) return null;
  if (exact) {
    let found = null;
    root.traverse((o) => { if (!found && o.name === exact) found = o; });
    if (found) return found;
  }
  if (fuzzy) {
    const hits = [];
    root.traverse((o) => {
      if (o.name && o.name.toLowerCase().includes(fuzzy)) hits.push(o);
    });
    return hits.length ? hits[0] : null;
  }
  return null;
}

// Wire the animation nodes of a cloned GLB scene. Exact manifest names
// win; fuzzy fallback matches names containing the part word. Returns
// refs + glbMissing[] (names of animations that could not be wired —
// recorded, never fatal).
export function wireBoatGLBNodes(kind, root, nodeSpec = {}) {
  const refs = { motor: null, propeller: null, handlebar: null, rudder: null, radar: null, boom: null, glbMissing: [] };
  if (kind === 'boat') {
    refs.motor = _findGLBNode(root, nodeSpec.motor, 'motor');
    refs.propeller = _findGLBNode(root, nodeSpec.propeller, 'propeller')
      || _findGLBNode(root, nodeSpec.propeller, 'prop');
    if (!refs.motor) refs.glbMissing.push('motor');
    if (!refs.propeller) refs.glbMissing.push('propeller');
  } else if (kind === 'fishingboat') {
    // ROUND 14 (W10): trawler — propeller spins with speed, rudder
    // steers, radar is recorded (spun by the craft update if present).
    refs.propeller = _findGLBNode(root, nodeSpec.propeller, 'propeller')
      || _findGLBNode(root, nodeSpec.propeller, 'prop');
    refs.rudder = _findGLBNode(root, nodeSpec.rudder, 'rudder');
    refs.radar = _findGLBNode(root, nodeSpec.radar, 'radar');
    if (!refs.propeller) refs.glbMissing.push('propeller');
    if (!refs.rudder) refs.glbMissing.push('rudder');
    if (!refs.radar) refs.glbMissing.push('radar');
  } else if (kind === 'sailboat') {
    // ROUND 14 (W10): sailboat — rudder steers; the boom is recorded
    // but stays fixed (no sail trim simulation).
    refs.rudder = _findGLBNode(root, nodeSpec.rudder, 'rudder');
    refs.boom = _findGLBNode(root, nodeSpec.boom, 'boom');
    if (!refs.rudder) refs.glbMissing.push('rudder');
    if (!refs.boom) refs.glbMissing.push('boom');
  } else {
    refs.handlebar = _findGLBNode(root, nodeSpec.handlebar, 'handlebar')
      || _findGLBNode(root, nodeSpec.handlebar, 'handle');
    if (!refs.handlebar) refs.glbMissing.push('handlebar');
  }
  return refs;
}

// Registry (same shape as vehicles.js registerVehicleGLB): kind ->
// { scene, yOffset, nodes, forwardAxis }. buildBoat() checks this FIRST.
const _boatGLBs = new Map();
export function registerBoatGLB(kind, scene, opts = {}) {
  if (!kind || !scene || (!scene.isGroup && !scene.isObject3D)) return false;
  const spec = BOAT_GLB[kind === 'boat' ? 'speedboat' : kind] || BOAT_GLB.speedboat;
  _boatGLBs.set(kind, {
    scene,
    yOffset: opts.yOffset !== undefined ? opts.yOffset : spec.yOffset,
    nodes: opts.nodes || spec.nodes,
    forwardAxis: opts.forwardAxis || '+z',
  });
  return true;
}
export function getRegisteredBoatGLB(kind) {
  return _boatGLBs.get(kind) || null;
}
export function clearBoatGLB(kind) {
  if (kind) return _boatGLBs.delete(kind);
  _boatGLBs.clear();
  return true;
}
// Resolve the GLB scene for a kind: registry first, then a one-off scene
// passed in (ctx.boatGLBs / options), else null = placeholder builds.
function _resolveBoatGLB(kind, oneOff) {
  const reg = _boatGLBs.get(kind);
  if (reg) return reg.scene;
  if (oneOff && (oneOff.isGroup || oneOff.isObject3D)) return oneOff;
  return null;
}

const _boatLoader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
// Load the real boat + jet-ski GLBs (same pattern as skinned.js
// preloadNPCCharacters: background, null-on-missing, never throws).
// Each GLB registers itself as it lands, so buildBoat() uses it when the
// world builds AFTER the load — and `onEach(kind, gltf)` lets index.html
// swap already-built craft (craft.swapModel) when the world builds FIRST.
// A failed load simply never registers: the placeholder builds instead.
export async function preloadBoatGLBs(base = '', onEach) {
  const out = { boat: null, jetski: null, fishingboat: null, sailboat: null };
  const jobs = [
    ['boat', BOAT_GLB.speedboat.url],
    ['jetski', BOAT_GLB.jetski.url],
    // ROUND 14 (W10): tour boats — same background pattern.
    ['fishingboat', BOAT_GLB.fishingboat.url],
    ['sailboat', BOAT_GLB.sailboat.url],
  ];
  await Promise.all(jobs.map(async ([kind, file]) => {
    try {
      out[kind] = await _boatLoader.loadAsync(base + file);
      registerBoatGLB(kind, out[kind].scene);
      if (typeof onEach === 'function') { try { onEach(kind, out[kind]); } catch (e) { /* never break the load */ } }
    } catch (e) {
      console.warn('[boat] FAILED to load', file, e && e.message);
      out[kind] = null;
    }
  }));
  return out;
}

/**
 * Swap a craft's model to a loaded GLB (post-boot upgrade, same pattern
 * as the NPC GLB upgrade: build with the placeholder, swap when the GLB
 * arrives). The craft's group / bodyGroup / wake / physics are untouched
 * — only the visible model inside bodyGroup changes. Returns true on
 * success, false when the craft or GLB is missing. Safe to call twice
 * (re-swap replaces the previous GLB).
 */
export function swapCraftModel(craft, gltfScene) {
  if (!craft || !craft.bodyGroup || !gltfScene) return false;
  const kind = craft.kind === 'jetski' ? 'jetski'
    : craft.kind === 'fishingboat' ? 'fishingboat'
    : craft.kind === 'sailboat' ? 'sailboat' : 'boat';
  const prep = prepareBoatGLB(gltfScene, kind);
  while (craft.bodyGroup.children.length) {
    craft.bodyGroup.remove(craft.bodyGroup.children[0]);
  }
  craft.bodyGroup.add(prep.object);
  craft.bodyGroup.position.y = 0;
  craft.bodyGroup.rotation.x = 0;
  craft.bodyGroup.rotation.z = 0;
  craft.nodes = prep.nodes;
  craft.glbMissing = prep.glbMissing;
  craft.model = 'glb';
  craft.glbSize = prep.size;
  return true;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const numIn = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function buildBoat(ctx) {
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
  // A mesh that belongs to a craft bodyGroup (counted, never bucketed —
  // bucketed geometry is merged static and could never bob or drive).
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

  /* ---------- Own materials ---------- */
  const hullWhiteMat = new T.MeshPhysicalMaterial({
    color: 0xf4f7f8, roughness: 0.22, metalness: 0.05,
    clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.1,
  });
  const deckMat = new T.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.7 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0xbfe8ff, roughness: 0.08, metalness: 0.15,
    transparent: true, opacity: 0.5,
  });
  const chromeMat = new T.MeshStandardMaterial({
    color: 0xd8dee6, roughness: 0.22, metalness: 0.9, envMapIntensity: 1.2,
  });
  const darkMat = new T.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.7 });
  const consoleMat = new T.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.55 });
  const cushionMat = new T.MeshStandardMaterial({ color: 0xcfd8e2, roughness: 0.85 });
  const cushionBlueMat = new T.MeshStandardMaterial({ color: 0x2a6db0, roughness: 0.85 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const woodLightMat = new T.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.8 });
  const foamMat = new T.MeshStandardMaterial({
    color: 0xf2fbff, roughness: 0.4, transparent: true, opacity: 0,
    side: T.DoubleSide, depthWrite: false,
  });
  const buoyMat = new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.6 });
  const navLightMat = new T.MeshStandardMaterial({
    color: 0xff2020, roughness: 0.3, emissive: 0xff2020, emissiveIntensity: 0.9,
  });
  function accentMat(hex) {
    return new T.MeshPhysicalMaterial({
      color: hex, roughness: 0.25, metalness: 0.1,
      clearcoat: 1.0, clearcoatRoughness: 0.1, envMapIntensity: 1.1,
    });
  }

  /* ---------- Hull builders (extruded profiles, NOT boxes) ---------- */
  // Side-profile hull: raked bow, curved keel, vertical transom.
  // Shape XY = length (x) / height (y), extruded across the beam (z),
  // bevelled so the sides flare out instead of staying slab-flat.
  // rotateY(-PI/2) puts the bow (+x) at +z — the craft's forward.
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

  const boxGeo = new T.BoxGeometry(1, 1, 1);
  function box(parent, mat, sx, sy, sz, x, y, z, ry = 0, rx = 0, rz = 0) {
    const g = boxGeo.clone();
    g.scale(sx, sy, sz);
    return part(parent, g, mat, x, y, z, ry, rx, rz);
  }
  function cyl(parent, mat, rTop, rBot, h, seg, x, y, z, rx = 0, rz = 0, ry = 0) {
    return part(parent, new T.CylinderGeometry(rTop, rBot, h, seg), mat, x, y, z, ry, rx, rz);
  }

  /* ---------- Boat (cabin boat, ~6.4 m) ---------- */
  function buildBoatMesh(spawn, glbScene) {
    const craftGroup = new T.Group();
    craftGroup.name = `boat-${spawn.name}`;
    const body = new T.Group();
    body.name = 'bodyGroup';
    craftGroup.add(body);
    // REAL GLB (registry / ctx.boatGLBs): the prepared scene replaces
    // the whole procedural build below — wake + spawn code is shared.
    const glbPrep = glbScene ? prepareBoatGLB(glbScene, 'boat') : null;
    if (glbPrep) body.add(glbPrep.object);
    else {
    const accent = accentMat(spawn.accent);

    // Hull (white clearcoat) + accent stripe along the topsides + deck.
    part(body, hullGeo(6.4, 2.3, 1.1, 0.15), hullWhiteMat, 0, 0.1, 0);
    part(body, hullGeo(6.4, 2.34, 0.22, 0.15), accent, 0, 0.82, 0); // sheer stripe
    part(body, deckGeo(6.2, 2.1, 0.09), deckMat, 0, 1.0, 0);
    // Cockpit coaming (low walls around the open cockpit, aft of console).
    box(body, deckMat, 0.08, 0.35, 2.6, -1.05, 1.2, -1.2);
    box(body, deckMat, 0.08, 0.35, 2.6, 1.05, 1.2, -1.2);
    box(body, deckMat, 2.1, 0.35, 0.08, 0, 1.2, -2.5);
    // Centre console + windshield + steering wheel + nav light.
    box(body, consoleMat, 1.05, 0.8, 0.55, 0, 1.45, 0.85);
    box(body, darkMat, 1.1, 0.08, 0.6, 0, 1.88, 0.85); // console top
    const shield = box(body, glassMat, 1.0, 0.55, 0.05, 0, 2.15, 1.12, 0, -0.38, 0);
    shield.castShadow = false;
    box(body, chromeMat, 0.05, 0.6, 0.05, -0.52, 2.1, 1.12, 0, -0.38, 0);
    box(body, chromeMat, 0.05, 0.6, 0.05, 0.52, 2.1, 1.12, 0, -0.38, 0);
    const wheel = part(body, new T.TorusGeometry(0.22, 0.03, 8, 20), darkMat,
      -0.45, 1.75, 0.62, 0, -0.55, 0);
    void wheel;
    cyl(body, darkMat, 0.035, 0.035, 0.35, 8, -0.45, 1.6, 0.7, 0.9, 0, 0);
    part(body, new T.SphereGeometry(0.06, 8, 6), navLightMat, 0, 2.32, 1.12);
    // Helm seats (2, with backrests) + rear bench (cushions + backs).
    for (const sx of [-0.5, 0.5]) {
      box(body, cushionMat, 0.55, 0.18, 0.55, sx, 1.18, -0.15);
      box(body, cushionBlueMat, 0.55, 0.55, 0.14, sx, 1.5, -0.48, 0, -0.12, 0);
      box(body, darkMat, 0.5, 0.12, 0.5, sx, 1.05, -0.15);
    }
    box(body, cushionMat, 1.9, 0.18, 0.6, 0, 1.18, -1.85);
    box(body, cushionBlueMat, 1.9, 0.55, 0.14, 0, 1.5, -2.18, 0, -0.1, 0);
    // Outboard motor on the transom: cowling + shaft + fin + tiller.
    box(body, darkMat, 0.55, 0.7, 0.42, 0, 0.95, -3.35);
    box(body, accent, 0.58, 0.22, 0.44, 0, 1.32, -3.35);
    cyl(body, darkMat, 0.09, 0.11, 0.7, 8, 0, 0.35, -3.4);
    box(body, darkMat, 0.08, 0.35, 0.5, 0, 0.05, -3.5);
    box(body, darkMat, 0.4, 0.06, 0.06, 0.25, 1.1, -3.2, 0, 0, 0.2);
    // Chrome bow rail: side rails + front cross bar + 4 posts.
    for (const sx of [-0.95, 0.95]) {
      cyl(body, chromeMat, 0.03, 0.03, 1.9, 6, sx, 1.55, 1.95, Math.PI / 2, 0, 0);
      cyl(body, chromeMat, 0.03, 0.03, 0.55, 6, sx, 1.3, 1.15);
      cyl(body, chromeMat, 0.03, 0.03, 0.55, 6, sx, 1.3, 2.8);
    }
    cyl(body, chromeMat, 0.03, 0.03, 1.9, 6, 0, 1.55, 2.85, 0, Math.PI / 2, 0);
    // Cleats + anchor locker hatch on the foredeck.
    box(body, darkMat, 0.22, 0.06, 0.08, -0.7, 1.12, 1.9);
    box(body, darkMat, 0.22, 0.06, 0.08, 0.7, 1.12, 1.9);
    box(body, deckMat, 0.9, 0.06, 0.7, 0, 1.1, 2.3);
    } // end procedural placeholder (skipped when a real GLB is present)

    // Wake: flat foam plane trailing behind (child of the craft group,
    // NOT the bobbing body — it stays on the water surface).
    const wakeGeo = new T.PlaneGeometry(2.6, 7);
    wakeGeo.rotateX(-Math.PI / 2);
    const wake = new T.Mesh(wakeGeo, foamMat.clone());
    wake.position.set(0, 0.03, -4.4);
    craftGroup.add(wake);
    tris += triOf(wakeGeo);
    separateMeshes++;

    craftGroup.position.set(spawn.x, WATER_Y, spawn.z);
    craftGroup.rotation.y = spawn.rotY;
    group.add(craftGroup);
    return {
      group: craftGroup, body, wake, wakeMat: wake.material,
      model: glbPrep ? 'glb' : 'placeholder',
      nodes: glbPrep ? glbPrep.nodes : {},
      glbMissing: glbPrep ? glbPrep.glbMissing : [],
      glbSize: glbPrep ? glbPrep.size : null,
    };
  }

  /* ---------- Jet ski (~3.4 m) ---------- */
  function buildJetSkiMesh(spawn, glbScene) {
    const craftGroup = new T.Group();
    craftGroup.name = `jetski-${spawn.name}`;
    const body = new T.Group();
    body.name = 'bodyGroup';
    craftGroup.add(body);
    // REAL GLB (registry / ctx.boatGLBs) — see buildBoatMesh.
    const glbPrep = glbScene ? prepareBoatGLB(glbScene, 'jetski') : null;
    if (glbPrep) body.add(glbPrep.object);
    else {
    const accent = accentMat(spawn.accent);

    // Hull (accent clearcoat) + white deck + black bumper strip.
    part(body, hullGeo(3.4, 1.15, 0.8, 0.1), accent, 0, 0.08, 0);
    part(body, deckGeo(3.2, 1.0, 0.08), hullWhiteMat, 0, 0.78, 0);
    part(body, hullGeo(3.4, 1.19, 0.14, 0.1), darkMat, 0, 0.62, 0); // rub strake
    // Nose storage hatch + foot-well mats.
    box(body, hullWhiteMat, 0.7, 0.1, 0.9, 0, 0.88, 0.95);
    box(body, darkMat, 0.28, 0.04, 1.3, -0.36, 0.86, 0.0);
    box(body, darkMat, 0.28, 0.04, 1.3, 0.36, 0.86, 0.0);
    // Two-tier seat: rider saddle + passenger pad (dark grips, light top).
    box(body, darkMat, 0.55, 0.22, 1.5, 0, 0.98, -0.35);
    box(body, cushionMat, 0.5, 0.1, 1.4, 0, 1.12, -0.35);
    box(body, darkMat, 0.5, 0.2, 0.75, 0, 1.12, -1.05);
    box(body, cushionMat, 0.46, 0.09, 0.7, 0, 1.25, -1.05);
    // Handlebars: steering column + bar + grips + tiny windshield.
    cyl(body, darkMat, 0.04, 0.05, 0.45, 8, 0, 1.05, 0.72, 0.5, 0, 0);
    cyl(body, chromeMat, 0.03, 0.03, 0.72, 8, 0, 1.28, 0.62, 0, Math.PI / 2, 0);
    cyl(body, darkMat, 0.045, 0.045, 0.16, 8, -0.36, 1.28, 0.62, 0, Math.PI / 2, 0);
    cyl(body, darkMat, 0.045, 0.045, 0.16, 8, 0.36, 1.28, 0.62, 0, Math.PI / 2, 0);
    const shield = box(body, glassMat, 0.5, 0.3, 0.04, 0, 1.18, 0.95, 0, -0.45, 0);
    shield.castShadow = false;
    // Jet nozzle at the stern + reverse bucket bar.
    cyl(body, darkMat, 0.09, 0.11, 0.3, 10, 0, 0.32, -1.78, Math.PI / 2, 0, 0);
    box(body, chromeMat, 0.2, 0.05, 0.05, 0, 0.5, -1.72);
    } // end procedural placeholder (skipped when a real GLB is present)

    const wakeGeo = new T.PlaneGeometry(1.5, 5);
    wakeGeo.rotateX(-Math.PI / 2);
    const wake = new T.Mesh(wakeGeo, foamMat.clone());
    wake.position.set(0, 0.03, -3.3);
    craftGroup.add(wake);
    tris += triOf(wakeGeo);
    separateMeshes++;

    craftGroup.position.set(spawn.x, WATER_Y, spawn.z);
    craftGroup.rotation.y = spawn.rotY;
    group.add(craftGroup);
    return {
      group: craftGroup, body, wake, wakeMat: wake.material,
      model: glbPrep ? 'glb' : 'placeholder',
      nodes: glbPrep ? glbPrep.nodes : {},
      glbMissing: glbPrep ? glbPrep.glbMissing : [],
      glbSize: glbPrep ? glbPrep.size : null,
    };
  }

  /* ---------- Tour boats (ROUND 14 W10 — fishing boat + sailboat) ----------
     Real Vinish GLBs (registry / ctx.boatGLBs) with a simple procedural
     fallback (hull + cabin + mast) so a failed GLB load never leaves a
     missing craft. The fallback is deliberately plain: it only shows
     when the real model failed to load. */
  function buildTourBoatMesh(spawn, glbScene, kind) {
    const craftGroup = new T.Group();
    craftGroup.name = `${kind}-${spawn.name}`;
    const body = new T.Group();
    body.name = 'bodyGroup';
    craftGroup.add(body);
    const glbPrep = glbScene ? prepareBoatGLB(glbScene, kind) : null;
    if (glbPrep) body.add(glbPrep.object);
    else {
      const accent = accentMat(spawn.accent);
      if (kind === 'fishingboat') {
        // Trawler fallback: hull + deck + wheelhouse + mast + net drum.
        part(body, hullGeo(11.9, 4.5, 1.6, 0.3), hullWhiteMat, 0, 0.1, 0);
        part(body, hullGeo(11.9, 4.54, 0.22, 0.3), accent, 0, 1.35, 0);
        part(body, deckGeo(11.5, 4.1, 0.09), deckMat, 0, 1.55, 0);
        box(body, hullWhiteMat, 3.2, 2.0, 3.0, 0, 2.6, 1.2); // wheelhouse
        box(body, glassMat, 3.0, 0.7, 0.06, 0, 3.1, 2.72, 0, -0.15, 0);
        cyl(body, darkMat, 0.07, 0.09, 4.5, 8, 0, 4.5, 0.5); // mast
        cyl(body, darkMat, 0.5, 0.5, 1.6, 12, 0, 2.0, -3.2, 0, 0, Math.PI / 2); // net drum
        box(body, darkMat, 0.5, 0.5, 0.5, 0, 1.0, -3.4); // stern post
      } else {
        // Sailboat fallback: hull + deck + cabin + mast + boom.
        part(body, hullGeo(8.5, 2.8, 1.4, 0.2), hullWhiteMat, 0, 0.1, 0);
        part(body, hullGeo(8.5, 2.84, 0.18, 0.2), accent, 0, 1.15, 0);
        part(body, deckGeo(8.2, 2.5, 0.09), deckMat, 0, 1.3, 0);
        box(body, hullWhiteMat, 1.6, 0.7, 2.6, 0, 1.75, 0.6); // cabin
        box(body, glassMat, 1.4, 0.4, 0.06, 0, 1.95, 1.92, 0, -0.2, 0);
        cyl(body, darkMat, 0.05, 0.07, 9.5, 8, 0, 6.2, 0.5); // mast
        cyl(body, woodMat, 0.05, 0.05, 3.2, 8, 0, 2.6, -1.2, Math.PI / 2, 0, 0); // boom
      }
    }
    const wakeGeo = new T.PlaneGeometry(kind === 'fishingboat' ? 3.5 : 2.6, kind === 'fishingboat' ? 10 : 8);
    wakeGeo.rotateX(-Math.PI / 2);
    const wake = new T.Mesh(wakeGeo, foamMat.clone());
    wake.position.set(0, 0.03, kind === 'fishingboat' ? -6 : -5);
    craftGroup.add(wake);
    tris += triOf(wakeGeo);
    separateMeshes++;
    craftGroup.position.set(spawn.x, WATER_Y, spawn.z);
    craftGroup.rotation.y = spawn.rotY;
    group.add(craftGroup);
    return {
      group: craftGroup, body, wake, wakeMat: wake.material,
      model: glbPrep ? 'glb' : 'placeholder',
      nodes: glbPrep ? glbPrep.nodes : {},
      glbMissing: glbPrep ? glbPrep.glbMissing : [],
      glbSize: glbPrep ? glbPrep.size : null,
    };
  }

  /* ---------- Craft objects (drive API mirrors vehicles.js) ---------- */
  // ROUND 14 (W10): ambient loop input for tour boats. Synthesises the
  // same { accel, brake, steer } shape the drive physics understands
  // (throttle maps to a target speed, so cruise = fractional throttle).
  // Dock approach: brake from 15 m out so the craft stops within ~2 m
  // of the mooring (drag alone would carry it ~6 m past — out of the
  // 7 m boarding gate). While docked, returns {} — drag holds the
  // craft still at the mooring for the 20 s boarding window.
  function loopInput(dt, craft, mesh, spec) {
    const wp = spec.loop[craft._loopIndex];
    if (!wp) return {};
    if (craft._loopState === 'dock') {
      // R28C: moor stern-to-shore — ease heading back to bow-north
      // (rotY 0) while docked, so boarding point/deck stay as
      // designed and the next departure does not loop across lanes.
      let hd = -mesh.group.rotation.y;
      while (hd > Math.PI) hd -= Math.PI * 2;
      while (hd < -Math.PI) hd += Math.PI * 2;
      mesh.group.rotation.y += clamp(hd, -0.6 * dt, 0.6 * dt);
      craft._dockTimer -= dt;
      if (craft._dockTimer <= 0) {
        craft._loopState = 'sail';
        craft._loopIndex = (craft._loopIndex + 1) % spec.loop.length;
      }
      return {};
    }
    const dx = wp.x - mesh.group.position.x;
    const dz = wp.z - mesh.group.position.z;
    const d = Math.hypot(dx, dz);
    // ROUND 14 (W10 — WALL-PIN FIX): the old 3 m arrival radius made
    // the boat drive straight at the waypoint at full cruise speed and
    // only start turning once on top of it — at 6.75 m/s the turning
    // circle (~17 m) carried it 14 m past the waypoint into the north
    // wall (z 223), where the clamp zeroed its speed every frame and
    // the steering gate (|speed| > 0.3) never opened, so the loop died
    // pinned forever. Non-dock waypoints now arrive at 8 m (the dock
    // waypoint stays at 3 m, so the boat still reaches the mooring the
    // player boards from), and the boat brakes on the approach so the
    // turn fits inside the waypoint area.
    const arriveR = wp.dock ? 3 : 8;
    if (d < arriveR) {
      if (wp.dock) {
        craft._loopState = 'dock';
        craft._dockTimer = spec.dockSeconds || 20;
      } else {
        craft._loopIndex = (craft._loopIndex + 1) % spec.loop.length;
      }
      return {};
    }
    const targetAngle = Math.atan2(dx, dz);
    let diff = targetAngle - mesh.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    // ROUND 14 (W10 — STEER-SIGN FIX): the physics turns RIGHT on
    // steer +1 (rotY decreases — D key), so a target at HIGHER rotY
    // is a LEFT turn (steer -1). The old +diff steered AWAY from the
    // waypoint: the boats turned west, pinned on the south wall (z 223)
    // and never completed a lap. Negated here; the physics is untouched.
    const steer = clamp(-diff * 1.5, -1, 1);
    // Speed-aware braking (ROUND 14 W10 — FIX): the physics treats
    // brake as REVERSE below 0.5 m/s, so commanding brake at low speed
    // drove the boat BACKWARDS away from the waypoint (the container
    // ship crept south at -0.07 m/s forever). Brake only while faster
    // than the approach speed; creep forward once slow.
    const spd = Math.abs(craft.speed || 0);
    if (wp.dock && d < 15) {
      if (spd > 0.8) return { accel: 0, brake: 0.7, steer };
      return { accel: 0.15, brake: 0, steer }; // creep the last metres
    }
    // Approach brake (non-dock only): ease to ~2 m/s inside 20 m so
    // the turn fits; plain accel scaling cannot slow the boat (the
    // physics only stops accelerating above the target — it never
    // brakes), so a real brake is needed, but only while fast.
    // R28C: turn-aware slowdown (same fix as city-ships.js) — the
    // 600 s probe showed tour boats overshooting corners into the
    // north wall (z 223). Brake earlier + on large heading error.
    if (spec.loopMaxMs && spd > spec.loopMaxMs) return { accel: 0, brake: 0.5, steer };
    if (Math.abs(diff) > 0.55 && spd > 1.6) return { accel: 0, brake: 0.5, steer };
    if (d < 32) {
      const target = Math.max(1.3, d / 14);
      if (spd > target) return { accel: 0, brake: 0.5, steer };
      return { accel: 0.18, brake: 0, steer };
    }
    const cruise = (spec.cruiseKmh || spec.topKmh * 0.6) / 3.6;
    return { accel: cruise / (spec.topKmh / 3.6), brake: 0, steer };
  }

  function makeCraft(mesh, spawn, kind, spec) {
    const topMs = spec.topKmh / 3.6;
    let speed = 0; // m/s, negative = reversing
    let accelS = 0, brakeS = 0, steerS = 0;
    const craft = {
      group: mesh.group,
      bodyGroup: mesh.body,
      kind,
      name: spawn.name,
      nameUr: spawn.nameUr,
      accent: spawn.accent,
      topSpeedKmh: spec.topKmh,
      bounds: { ...WATER_BOUNDS },
      model: mesh.model || 'placeholder', // 'glb' | 'placeholder'
      nodes: mesh.nodes || {}, // GLB animation nodes (motor/propeller/handlebar)
      glbMissing: mesh.glbMissing || [],
      glbSize: mesh.glbSize || null,
      passenger: null, // ROUND 14 (W10): player group riding on deck (visible), or null
      get speed() { return speed; },
      get speedKmh() { return Math.abs(speed) * 3.6; },
      get wakeOpacity() { return mesh.wakeMat.opacity; },

      // Post-boot GLB upgrade for THIS craft (see swapCraftModel).
      swapModel(gltfScene) { return swapCraftModel(craft, gltfScene); },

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
      remove() {
        group.remove(mesh.group);
      },

      /**
       * Drive one frame. input: { accel, brake, steer } — same shape as
       * vehicles.js update(). No input (parked) = drag to a stop + idle bob.
       * elapsed: world clock seconds (bob phase); pass-through from
       * buildBoat().update() — defaults to 0 in standalone harness calls.
       */
      update(dt, input = {}, elapsed = 0) {
        if (dt <= 0) return;
        // ROUND 14 (W10): an EMPTY input object means "nobody is at
        // the helm" — the module passes {} for every craft it is not
        // driving, while index.html passes {accel, brake, steer} for
        // the driven one. A loop craft with no helm follows its route.
        let inp = input || {};
        if (spec.loop && Object.keys(inp).length === 0) {
          inp = loopInput(dt, craft, mesh, spec);
        }
        const accelIn = clamp(numIn(inp.accel), 0, 1);
        const brakeIn = clamp(numIn(inp.brake), 0, 1);
        const steerIn = clamp(numIn(inp.steer), -1, 1);
        const easeK = (rate) => 1 - Math.exp(-rate * dt);
        accelS += (accelIn - accelS) * easeK(5);
        brakeS += (brakeIn - brakeS) * easeK(6);
        const steerRate = spec.steerEase * (1 - 0.5 * Math.min(1, Math.abs(speed) / topMs));
        steerS += (steerIn - steerS) * easeK(steerRate);

        // Throttle maps to a TARGET speed (W10 car-audit shape): half
        // throttle ≈ half top speed, easing off brings the craft to a stop.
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

        // Steering: slower + wider than cars; soft cap at speed.
        // ROUND 14 (W10 — WALL-PIN FIX): a boat pressed against a wall
        // had its speed zeroed by the clamp every frame, so |speed|
        // never reached 0.3 and the rudder NEVER turned — the boat was
        // pinned forever (the tour loops died on the north wall, and a
        // player driving into a wall was stuck the same way). Holding
        // the throttle now lets the rudder swing the bow away: at ~0
        // speed the direction is forward, like prop wash.
        if (Math.abs(speed) > 0.3 || accelS > 0.1) {
          const dir = Math.abs(speed) > 0.05 ? Math.sign(speed) : 1;
          const speedFactor = Math.min(1, 0.25 + 0.75 * Math.abs(speed) / topMs);
          let turn = -steerS * dir * speedFactor * spec.turnRate;
          const cap = spec.turnCap * (1 - 0.35 * Math.min(1, Math.abs(speed) / topMs));
          turn = cap * Math.tanh(turn / cap);
          mesh.group.rotation.y += turn * dt;
        }

        // Move along the heading.
        const sin = Math.sin(mesh.group.rotation.y);
        const cos = Math.cos(mesh.group.rotation.y);
        mesh.group.position.x += sin * speed * dt;
        mesh.group.position.z += cos * speed * dt;

        // Water bounds: hard clamp + dead stop on a hit (a boat pinned
        // against the edge stays pinned while the throttle is held —
        // the old *= 0.5 every frame collapsed the speed to ~0 even in
        // open water once the wall was touched). The bridge corridor
        // |x| < 7 is dry deck — push the craft back out to ±7.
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

        // Stay on the water plane; gentle bob + pitch/roll on the body
        // only (the heading group never tilts). Bow lifts a touch under
        // throttle; bob eases off at speed so the ride reads as planing.
        mesh.group.position.y = WATER_Y;
        const speedRatio = Math.min(1, Math.abs(speed) / topMs);
        const bobAmp = spec.bobAmp * (1 - 0.45 * speedRatio);
        const t = elapsed;
        mesh.body.position.y = Math.sin(t * 0.9 + craft._phase) * bobAmp;
        mesh.body.rotation.x = Math.sin(t * 0.7 + craft._phase) * 0.02 + accelS * 0.025;
        mesh.body.rotation.z = Math.sin(t * 0.8 + craft._phase + 1) * 0.03;

        // Wake: grows + brightens with speed, fades to nothing parked.
        // (The wake plane is rotated flat, so its LENGTH is local Y.)
        mesh.wakeMat.opacity = 0.12 + 0.5 * speedRatio;
        mesh.wake.scale.set(0.7 + 0.6 * speedRatio, 0.6 + 0.9 * speedRatio, 1);
        mesh.wake.position.z = kind === 'boat' ? -(4.4 + 1.2 * speedRatio)
          : kind === 'fishingboat' ? -(6 + 1.2 * speedRatio)
          : kind === 'sailboat' ? -(5 + 1.0 * speedRatio)
          : -(3.3 + 1.0 * speedRatio);

        // GLB animation nodes (no-ops on the placeholder — it has none):
        // the propeller spins with speed, the jet-ski handlebar steers.
        // The propeller disc is thin in Z, so it spins around local Z.
        if (craft.nodes.propeller) craft.nodes.propeller.rotation.z += speed * dt * 2.5;
        if (craft.nodes.handlebar) craft.nodes.handlebar.rotation.y = -steerS * 0.35;
        // ROUND 14 (W10): the tour-boat rudder steers, the trawler radar sweeps.
        if (craft.nodes.rudder) craft.nodes.rudder.rotation.y = -steerS * 0.3;
        if (craft.nodes.radar) craft.nodes.radar.rotation.y = elapsed * 1.5;
        // ROUND 14 (W10): a passenger riding on deck moves WITH the craft.
        if (craft.passenger) {
          const dl = spec.deckLocal || { x: 0, y: 1, z: 0 };
          const local = new T.Vector3(dl.x, dl.y, dl.z);
          const w = local.clone().applyEuler(mesh.group.rotation);
          craft.passenger.position.set(
            mesh.group.position.x + w.x,
            mesh.group.position.y + w.y,
            mesh.group.position.z + w.z);
          craft.passenger.rotation.y = mesh.group.rotation.y;
        }
      },
    };
    craft._phase = spawn.x > 0 ? 1.3 : 0.4; // east/west craft bob out of phase
    // ROUND 14 (W10): tour-boat loop state (only used when spec.loop exists).
    craft._loopIndex = 0;
    craft._loopState = 'sail';
    craft._dockTimer = 0;
    // After the player drives a tour boat away, resume the loop from
    // the NEAREST waypoint instead of cutting back across the sea.
    craft.resumeLoop = () => {
      if (!spec.loop) return;
      let best = 0, bestD = Infinity;
      for (let i = 0; i < spec.loop.length; i++) {
        const d = Math.hypot(spec.loop[i].x - mesh.group.position.x, spec.loop[i].z - mesh.group.position.z);
        if (d < bestD) { bestD = d; best = i; }
      }
      craft._loopIndex = best;
      craft._loopState = 'sail';
      craft._dockTimer = 0;
    };
    craft.isSailing = () => craft._loopState === 'sail';
    return craft;
  }

  /* ---------- Build the fleet ----------
     GLB resolution per kind: the boot registry first (registerBoatGLB),
     then preloaded scenes passed via ctx.boatGLBs ({ speedboat, jetski }
     — same pattern as ctx.characters), else the procedural placeholder. */
  const glbScenes = ctx.boatGLBs || {};
  const boats = BOAT_SPAWNS.map((s) => makeCraft(
    buildBoatMesh(s, _resolveBoatGLB('boat', glbScenes.speedboat)), s, 'boat', {
      topKmh: 55, accel: 6, reverseMax: 4,
      turnRate: 0.85, turnCap: 0.55, steerEase: 3.5, bobAmp: 0.08,
    }));
  const jetSkis = JETSKI_SPAWNS.map((s) => makeCraft(
    buildJetSkiMesh(s, _resolveBoatGLB('jetski', glbScenes.jetski)), s, 'jetski', {
      topKmh: 85, accel: 9, reverseMax: 5,
      turnRate: 1.35, turnCap: 0.95, steerEase: 5, bobAmp: 0.06,
    }));
  // ROUND 14 (W10): tour boats — slower, wide turns, ambient loops,
  // cruise at ~60% of top speed on the loop (24 / 16 km/h).
  const fishingBoats = FISHING_SPAWNS.map((s) => makeCraft(
    buildTourBoatMesh(s, _resolveBoatGLB('fishingboat', glbScenes.fishingboat), 'fishingboat'), s, 'fishingboat', {
      topKmh: 40, accel: 4, reverseMax: 3,
      turnRate: 0.5, turnCap: 0.3, steerEase: 2.5, bobAmp: 0.09,
      loop: FISHING_LOOP, dockSeconds: 20, cruiseKmh: 24,
      deckLocal: TOUR_DECK_LOCAL.fishingboat,
    }));
  const sailboats = SAIL_SPAWNS.map((s) => makeCraft(
    buildTourBoatMesh(s, _resolveBoatGLB('sailboat', glbScenes.sailboat), 'sailboat'), s, 'sailboat', {
      topKmh: 25, accel: 3, reverseMax: 2.5,
      // R28C: tighter turn + slower cruise so the along-shore oval
      // (z 167.5..173) fits south of the ferry hull (z >= 177).
      turnRate: 0.6, turnCap: 0.45, steerEase: 2.5, bobAmp: 0.1,
      loop: SAIL_LOOP, dockSeconds: 20, cruiseKmh: 9, loopMaxMs: 1.9,
      deckLocal: TOUR_DECK_LOCAL.sailboat,
    }));
  const tourCraft = [...fishingBoats, ...sailboats];
  const craft = [...boats, ...jetSkis];

  /* ---------- Dock (east mooring) + signs ---------- */
  // Floating wooden dock: planks + corner posts + gangway to the sand.
  for (let i = 0; i < 5; i++) {
    const g = boxGeo.clone();
    g.scale(0.85, 0.14, 3.2);
    part(group, g, woodLightMat, 242.2 + i * 0.9, 0.18, 166, 0, 0, 0).receiveShadow = true;
  }
  for (const [px, pz] of [[241.9, 164.6], [245.9, 164.6], [241.9, 167.4], [245.9, 167.4]]) {
    cyl(group, woodMat, 0.09, 0.11, 1.1, 6, px, 0.55, pz);
  }
  // Gangway plank from the sand (z 163.5) down to the dock.
  {
    const g = boxGeo.clone();
    g.scale(1.1, 0.1, 3.0);
    part(group, g, woodMat, 244, 0.22, 163.2, 0, -0.18, 0);
  }
  addCol(242.2 - 0.45, 245.9 + 0.45, 164.5, 167.5); // dock platform
  // Sign posts (colliders) + signs facing the beach (rotY PI = faces -z).
  for (const px of [242.6, 245.4]) {
    const g = boxGeo.clone();
    g.scale(0.16, 2.6, 0.16);
    part(group, g, woodMat, px, 1.3, 163.4);
    addCol(px - 0.15, px + 0.15, 163.25, 163.55);
  }
  sign('BOAT DOCK', '#00e5ff', 244, 2.9, 163.3, Math.PI, 5, 'کشتی گھاٹ • JET SKI');
  for (const px of [-245.2, -242.8]) {
    const g = boxGeo.clone();
    g.scale(0.16, 2.4, 0.16);
    part(group, g, woodMat, px, 1.2, 163.4);
    addCol(px - 0.15, px + 0.15, 163.25, 163.55);
  }
  sign('JET SKI', '#ff7a00', -244, 2.7, 163.3, Math.PI, 4.4, 'جیٹ اسکی');

  // Mooring buoys beside the dock (bob in update()).
  const buoys = [];
  for (const [bx, bz, ph] of [[248, 171, 0.7], [240, 170, 2.2]]) {
    const b = part(group, new T.SphereGeometry(0.45, 10, 8), buoyMat, bx, 0.22, bz);
    buoys.push({ mesh: b, phase: ph });
  }

  // Dock flag on the east sign post (waves in update()).
  const flagMat = new T.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.8, side: T.DoubleSide });
  const flag = part(group, new T.PlaneGeometry(1.1, 0.7), flagMat, 246.1, 2.9, 163.4);

  /* ---------- Board / exit (module-level active craft, like vehicles.js) ---------- */
  let activeCraft = null;
  let activePlayer = null;

  function enterBoat(player, boatCraft) {
    if (!player || !boatCraft || !boatCraft.group) return null;
    if (activeCraft) return null; // one driver at a time
    if (player.position && boatCraft.group.position) {
      const dx = player.position.x - boatCraft.group.position.x;
      const dz = player.position.z - boatCraft.group.position.z;
      if (Math.hypot(dx, dz) > ENTER_BOAT_DISTANCE) return null;
    }
    activeCraft = boatCraft;
    activePlayer = player;
    player.visible = false;
    return boatCraft;
  }

  function exitBoat() {
    if (!activeCraft || !activePlayer) return null;
    const boatCraft = activeCraft;
    const player = activePlayer;
    activeCraft = null;
    activePlayer = null;
    // Step out on the driver side, then ALWAYS back onto the sand:
    // the craft floats in the sea, so an unclamped exit would drop the
    // player into the water collider. z ≤ 163.8 is dry sand (water
    // starts at z 165); x stays inside the beach strip.
    const off = new T.Vector3(-2.2, 0, 0)
      .applyAxisAngle(new T.Vector3(0, 1, 0), boatCraft.group.rotation.y);
    player.position.copy(boatCraft.group.position).add(off);
    player.position.y = 0;
    if (player.position.z >= 164.5) player.position.z = 163.8;
    player.position.x = clamp(player.position.x, -288, 288);
    player.position.z = clamp(player.position.z, -430, 164);
    player.visible = true;
    boatCraft.stop();
    if (boatCraft.resumeLoop) boatCraft.resumeLoop(); // tour boat: back on its route
    return player;
  }

  function nearestCraft(px, pz) {
    let best = null, bestD = ENTER_BOAT_DISTANCE;
    for (const c of craft) {
      const p = c.getPosition();
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best ? { craft: best, dist: bestD } : null;
  }

  /* ---------- Tour-boat ride / helm (ROUND 14 W10) ---------- */
  // E boards as a PASSENGER (player stays visible on deck, the boat
  // keeps its loop); E while sailing takes the HELM (player hidden,
  // drives like any boat); E while docked steps off to the sand.
  let passengerCraft = null; // tour craft currently being ridden (passenger)

  function nearestTourCraft(px, pz) {
    let best = null, bestD = BOARD_TOUR_DISTANCE;
    for (const c of tourCraft) {
      const p = c.getPosition();
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best ? { craft: best, dist: bestD } : null;
  }
  function boardAsPassenger(player, tourBoat) {
    if (!player || !tourBoat || !tourBoat.group) return null;
    if (passengerCraft || activeCraft) return null; // one ride at a time
    const d = Math.hypot(player.position.x - tourBoat.group.position.x,
      player.position.z - tourBoat.group.position.z);
    if (d > BOARD_TOUR_DISTANCE) return null;
    passengerCraft = tourBoat;
    tourBoat.passenger = player;
    return tourBoat;
  }
  function takeHelm(player) {
    if (!passengerCraft || !player) return null;
    if (passengerCraft.passenger !== player) return null;
    if (passengerCraft._loopState !== 'sail') return null; // docked: E exits instead
    if (activeCraft) return null;
    const tourBoat = passengerCraft;
    passengerCraft = null;
    tourBoat.passenger = null;
    activeCraft = tourBoat;
    activePlayer = player;
    player.visible = false;
    return tourBoat;
  }
  function exitPassenger() {
    if (!passengerCraft || !passengerCraft.passenger) return null;
    const tourBoat = passengerCraft;
    const player = tourBoat.passenger;
    passengerCraft = null;
    tourBoat.passenger = null;
    // Same sand landing as exitBoat (only reachable while docked).
    const off = new T.Vector3(-2.2, 0, 0)
      .applyAxisAngle(new T.Vector3(0, 1, 0), tourBoat.group.rotation.y);
    player.position.copy(tourBoat.group.position).add(off);
    player.position.y = 0;
    if (player.position.z >= 164.5) player.position.z = 163.8;
    player.position.x = clamp(player.position.x, -288, 288);
    player.position.z = clamp(player.position.z, -430, 164);
    player.visible = true;
    return player;
  }

  /* ---------- Return contract ---------- */
  return {
    colliders,
    tris: Math.round(tris),
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    boats,
    jetSkis,
    craft,
    fishingBoats, // ROUND 14 (W10): tour boats
    sailboats,
    tourCraft,
    dock: { ...DOCK },
    pois: [
      { name: 'Boat Dock', nameUr: 'کشتی گھاٹ', x: 244, z: 166, icon: '⛵' },
      { name: 'Jet Ski', nameUr: 'جیٹ اسکی', x: 238, z: 167, icon: '🛥️' },
      { name: 'Grand Beach', nameUr: 'گرینڈ بیچ', x: 0, z: 140, icon: '🏖️' },
      { name: 'Fishing Boat', nameUr: 'ماہی گیری کشتی', x: -180, z: 168, icon: '🎣' },
      { name: 'Sailboat', nameUr: 'بادبانی کشتی', x: 210, z: 168, icon: '⛵' },
    ],
    waterBounds: { ...WATER_BOUNDS },
    waterY: WATER_Y,
    enterBoat,
    exitBoat,
    nearestCraft,
    boardAsPassenger, // ROUND 14 (W10): ride a tour boat (passenger)
    takeHelm, // ROUND 14 (W10): passenger -> driver (sailing only)
    exitPassenger, // ROUND 14 (W10): step off a tour boat (docked)
    getPassengerCraft() { return passengerCraft; },
    isRidingTourBoat() { return passengerCraft !== null; },
    nearestTourCraft,
    updateAmbient(dt, elapsed) {
      // ROUND 14 (W10): ambient-only update — called from index.html's
      // 'boat' branch, where the full update() is skipped so the driven
      // craft is not moved twice. Every craft EXCEPT the driven one
      // keeps running (tour loops + passenger sync + parked bob).
      if (dt <= 0) return;
      for (const c of [...craft, ...tourCraft]) {
        if (c === activeCraft) continue;
        c.update(dt, {}, elapsed);
      }
    },
    swapCraftModel, // ROUND 13 (W2): post-boot GLB upgrade for one craft
    registerBoatGLB, // ROUND 13 (W2): boot-time GLB registry (same as vehicles.js)
    getRegisteredBoatGLB,
    getActiveCraft() { return activeCraft; },
    isBoating() { return activeCraft !== null; },

    update(dt, elapsed, input = null) {
      if (dt <= 0) return;
      for (const c of craft) {
        if (c === activeCraft && input) c.update(dt, input, elapsed);
        else c.update(dt, {}, elapsed); // parked: drag to stop + idle bob
      }
      // ROUND 14 (W10): tour boats — loop / dock / passenger sync when
      // nobody is driving them (an empty input runs the ambient loop).
      for (const c of tourCraft) {
        if (c === activeCraft && input) c.update(dt, input, elapsed);
        else c.update(dt, {}, elapsed);
      }
      for (const b of buoys) {
        b.mesh.position.y = 0.22 + Math.sin(elapsed * 1.1 + b.phase) * 0.09;
      }
      flag.rotation.y = Math.sin(elapsed * 2 + 0.5) * 0.35;
      flag.scale.x = 1 + 0.08 * Math.sin(elapsed * 3 + 0.5);
    },
  };
}
