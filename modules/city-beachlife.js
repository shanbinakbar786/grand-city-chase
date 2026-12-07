/**
 * Grand City Chase — SEA VIEW PROMENADE + BEACH LIFE (Worker W30, Round 13)
 * ==========================================================================
 * Location #11 of 12: a proper seafront promenade along Grand Beach, plus
 * beachgoers who actually USE the beach — they walk in from the boardwalk,
 * stroll the promenade and the sand, sit on the sand and on the benches,
 * stand at the railing looking at the sea, and walk home again. The beach
 * is alive by day and quieter at night.
 *
 *   export function buildBeachLife(ctx, opts) -> {
 *     colliders, tris, meshes, promenade, viewpoint, props, pois,
 *     npcs, beachgoers, update, setPlayerPosition, attachBeachgoerClips,
 *     upgradeBeachgoers, getBeachgoerStates, getCounts, setTuning }
 *   export const PROMENADE / VIEWPOINT / BEACH_LANES / SAND_SIT_SPOTS /
 *     BENCHES / LAMPS / UMBRELLAS / SNACK_CART / CAFE_SET / POIS /
 *     BEACHGOER_TUNING / BEACH_GLB
 *   export function registerBeachGLB / getRegisteredBeachGLB /
 *     clearBeachGLB / prepareBeachGLB / swapPropModel / preloadBeachGLBs
 *
 * SITES (probed against the real 1,315 world colliders in the harness —
 * buildTerrain + buildBoat + buildShips + the live createWorld):
 *   SEA: z 165..225 (water AABBs), shoreline z ≈ 164. The promenade sits
 *     ON the sand at z 159..163.5 — railings at z 163.3 keep strollers off
 *     the water, and the bridge gap |x| < 10 stays open so the player can
 *     still reach the water's edge in the middle of the beach.
 *   PROMENADE: east x 10..115 + west x -115..-10 (the bridge corridor
 *     |x| < 6 splits it — the deck crosses at z 158..232). The east side
 *     is SPLIT by the Seaside Restaurant (city-interiors.js, (30,160),
 *     12 x 10 m, x 24..36, z 155..165, door north): east stub x 10..22,
 *     then a connector walkway x 22..42 at z 152..154.5 in front of the
 *     restaurant door, then the main east stretch x 38..115. The railing
 *     breaks at x 44..46 for the palm at (45,163). Both segments are
 *     clear of: the GRAND BEACH arch posts (±7.5, 112), the boardwalk
 *     walkers (z 106..118) + boardwalk benches (-20,112) / (25,112),
 *     the R12 beach props (umbrellas/loungers at x ±150..257, volleyball
 *     (170,120), lifeguard (-170,150), surfboards (125,155)/(-125,156),
 *     sandcastles (140,160)/(-140,158), palms (120,158)/(-120,155)),
 *     the W2 dock (244,166) + boats (±252,168) + jet skis (±238,167),
 *     and the W18 piers (x 130 / 270, z 160..180) + ferry lane (z 180)
 *     + yacht marina (-208,168) + yacht (-200,176). The nearest pier
 *     (x 130) is 15 m east of the promenade's east end.
 *     BEACHGOER ROUTING: no walk ever crosses the restaurant — every
 *     arrive / toSit / leave walk is routed by routeWalk()
 *     via the connector (z 153.5) + the east gap (x 42). Arrival legs
 *     from the boardwalk (z 108) south on x -35/-25/-15/15/27/35 — the
 *     x 25 leg moved to x 27 because the boardwalk bench (25,112) sits
 *     on it. The gap x 42 is clear of the palms at (40,158) / (45,163).
 *   VIEWPOINT BAY: x 52..72, widened to z 157..163.5, with a coin-op
 *     binocular viewer (62,162.3), two benches, planters and the SEA VIEW
 *     sign. Best vista on the beach: straight out over the open sea,
 *     ferry lane and boats in view, bridge to the west.
 *   BEACHGOER LANES: promenade z 161.2 (east stub x 12..21, main east
 *     x 39..113, west x -113..-12), connector z 153.5 (x 23..41, in front
 *     of the restaurant), sand z 140 (x -85..85). Sit spots on the sand
 *     (z 150..155) and on the promenade benches. NOBODY walks in the
 *     water (hard clamp z ≤ 164), nobody crosses a pier deck, nobody
 *     blocks a boarding gate, nobody walks through the restaurant.
 *
 * REALISM (owner order 2 Dec ~23:31 PKT — EVERYTHING real-world-like,
 * no boxy/placeholder thing ships): the benches, lamps and café set are
 * REAL Poly Haven CC0 GLBs (see BEACH_GLB), verified by Blender renders
 * in ~/workspace/gcc-r5-harness/r13-w30-evidence/ — a Victorian street
 * lamp, a slatted timber + steel bench, a slatted table + folding
 * chairs. The procedural fallbacks (used only if a GLB is missing) are
 * built detailed, not flat boxes: slatted benches with armrests, a
 * striped 8-panel umbrella with valance, a slatted lounger with pillow,
 * a snack cart with striped awning + spoked wheels + crates, a twin-tube
 * binocular viewer. The beachgoers are SKINNED Mixamo humans from the
 * same NPC GLBs as the city crowd (cloneCharacter, same rigs) — never
 * robots, never primitive people; the procedural fallback is the same
 * face-painted humanoid city-people.js builds, so it is identical to
 * the crowd's fallback.
 *
 * BEACHGOERS (8): state machine arrive -> stroll -> sit / stand ->
 * stroll -> leave -> off -> arrive ... ; visit 4-8 min, then home.
 * Day target 8, night target 2 (darkness from world.getDarkness()).
 * Clips: walk / walk2 + idle + sit, attached by attachBeachgoerClips
 * (BOTH walk and sit on every beachgoer, so a sitter can stand up and
 * a stroller can sit down). Posing: poseSkinnedNPC for skinned rigs,
 * the world.js procedural branch mirrored here for the fallback.
 *
 * WIRING: world.js / index.html are NOT edited by this module — see
 * PATCH SPECS in ~/workspace/gcc-r5-harness/r13-w30-notes.md.
 * update(dt, elapsed, input) — input { darkness, playerX, playerZ }.
 * NEVER moves the sea, beach, docks, piers or ferry lane. Water still
 * blocks cars/people except on bridges/piers, as before.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { canvasTexture } from './city-shared.js';
import { cloneCharacter, varyNPCAppearance, applySkinnedProceduralPose } from './skinned.js';
import { poseSkinnedNPC, upgradeNPCToSkinned } from './city-people.js';

/* ============================== LAYOUT ============================== */

// Promenade slabs: four segments. The east side is split by the Seaside
// Restaurant (city-interiors.js, (30,160), 12 x 10 m, x 24..36, z 155..165,
// door faces north): east stub x 10..22, a connector walkway x 22..42 at
// z 152..154.5 in front of the restaurant door, then the main east stretch
// x 38..115. West x -115..-10. The bridge corridor |x| < 10 stays open.
// Slab top y 0.12 (sand top 0.05 — a 7 cm step up, walkable, no collider).
export const PROMENADE = {
  eastA: { minX: 10, maxX: 22, minZ: 159, maxZ: 163.5 },
  connector: { minX: 22, maxX: 42, minZ: 152, maxZ: 154.5 },
  eastB: { minX: 38, maxX: 115, minZ: 159, maxZ: 163.5 },
  west: { minX: -115, maxX: -10, minZ: 159, maxZ: 163.5 },
  topY: 0.12,
  railingZ: 163.3,
  laneZ: 161.2,
};
// The Seaside Restaurant footprint — NO beachgoer walk ever crosses it.
// routeWalk() routes every arrive / toSit / leave walk on the corridor
// network (lanes + legs + connector + the east gap x 42, clear of the
// palms at (40,158) and (45,163)). The harness probes the same rect.
export const RESTAURANT = { minX: 24, maxX: 36, minZ: 155, maxZ: 165 };
export const GAP_X = 42;
// Viewpoint bay: widened stretch of the east promenade (z 157..163.5).
export const VIEWPOINT = {
  name: 'Sea View',
  nameUr: 'سمندر کا نظارہ',
  x: 62, z: 161,
  bay: { minX: 52, maxX: 72, minZ: 157, maxZ: 163.5 },
  viewer: { x: 62, z: 162.3 },
};
// Walk lanes for beachgoers (axis 'x' = stroll along x at fixed z).
// promE1 = east stub, promE2 = main east stretch, promC = the connector
// walkway in front of the restaurant, promW = west, sand = the beach.
export const BEACH_LANES = [
  { id: 'promE1', axis: 'x', fixed: 161.2, from: 12, to: 21 },
  { id: 'promE2', axis: 'x', fixed: 161.2, from: 39, to: 113 },
  { id: 'promC', axis: 'x', fixed: 153.5, from: 23, to: 41 },
  { id: 'promW', axis: 'x', fixed: 161.2, from: -113, to: -12 },
  { id: 'sand', axis: 'x', fixed: 140, from: -85, to: 85 },
];
// Arrival / departure legs: boardwalk (z 108) -> beach, fixed x lanes.
// x 27 (not 25): the boardwalk bench at (25,112) sits on the x 25 line.
export const ARRIVAL_X = [-35, -25, -15, 15, 27, 35];
// Sand sit spots: [x, z] — on the sand, facing the sea (+z, rotY 0).
// (28,150) (not (25,153)): 3 m clear of the connector lane (z 153.5)
// and off the x 27 arrival leg.
export const SAND_SIT_SPOTS = [
  [-60, 154], [-20, 155], [28, 150], [65, 155], [90, 152],
];
// Stand spots: at the railing, looking at the sea.
export const STAND_SPOTS = [
  { x: 45, z: 161.2 }, { x: -45, z: 161.2 }, { x: 75, z: 161.2 }, { x: -75, z: 161.2 },
];
// Benches (GLB swap): [x, z], facing the sea. Seat top 0.45 above the slab.
// (40,160) (not (30,160)): (30,160) is INSIDE the Seaside Restaurant
// dining room — the bench would block the tables. (40,160) sits on the
// main east stretch, 4 m east of the restaurant wall, clear of the palm
// at (40,158) (its collider ends at z 158.4).
export const BENCHES = [
  { x: 40, z: 160 }, { x: 90, z: 160 },
  { x: -30, z: 160 }, { x: -90, z: 160 },
  { x: 56, z: 160 }, { x: 68, z: 160 }, // viewpoint bay pair
];
// Lamps (GLB swap): [x, z] on the promenade land edge.
export const LAMPS = [
  { x: 20, z: 159.6 }, { x: 62, z: 159.6 }, { x: 105, z: 159.6 },
  { x: -20, z: 159.6 }, { x: -62, z: 159.6 }, { x: -105, z: 159.6 },
];
// New umbrella sets: [x, z, canopy colour] — detailed striped umbrellas.
export const UMBRELLAS = [
  { x: 48, z: 150, c: 0xff5b6e },
  { x: -38, z: 148, c: 0x00b8d9 },
  { x: 72, z: 151, c: 0xff5b6e },
];
// Snack cart (serving side faces north, rotY PI) + café table set.
export const SNACK_CART = { x: 38, z: 156.8, rotY: Math.PI };
export const CAFE_SET = { x: -55, z: 152, rotY: 0.4 };
// Beach balls on the sand (no collider — like the R12 balls).
export const BEACH_BALLS = [[10, 148], [-70, 146]];

export const POIS = [
  { name: 'Sea View', nameUr: 'سمندر کا نظارہ', x: 62, z: 161, icon: '🔭' },
  { name: 'Beach Snacks', nameUr: 'بیچ اسنیکس', x: 38, z: 157, icon: '🍦' },
];

// Beachgoer tuning (seconds unless noted). setTuning() overrides live;
// the harness shortens these to watch full cycles in ~60 s of sim time.
export const BEACHGOER_TUNING = {
  dayTarget: 8, nightTarget: 2,
  visitMin: 240, visitMax: 480,   // one beach visit lasts 4-8 min
  sitMin: 60, sitMax: 180,        // sitting on sand / a bench
  strollMin: 60, strollMax: 150,  // strolling one lane
  standMin: 20, standMax: 60,     // standing at the railing, sea-gazing
  offMin: 60, offMax: 180,        // cooldown at home between visits
};
export const BEACHGOER_COUNT = 8;
export const WATER_CLAMP_Z = 164; // nobody ever walks past the shoreline

/* ============================== REAL GLBs ============================= */
// Poly Haven, CC0 1.0 — no attribution required; credit lines kept for
// the game's credits screen anyway. Verified: Blender renders in
// ~/workspace/gcc-r5-harness/r13-w30-evidence/ (lamp / bench / café set
// all read as their real-world counterparts, not boxes). Optimised:
// lamp decimated 30,610 -> 7,651 tris + textures 1k -> 512; seating +
// café set textures 1k -> 512. Bench uses a NODE SUBSET of the modular
// file (one complete bench: seat + back + legs + armrests, 9,744 tris).
export const BEACH_GLB = {
  lamp: {
    file: 'street_lamp_01-opt.glb',
    url: 'assets/props/street_lamp_01-opt.glb',
    tris: 7651, size: [0.7, 3.87, 0.38],
    credit: '"Street Lamp 01" by Poly Haven (https://polyhaven.com/a/street_lamp_01), CC0 1.0',
  },
  bench: {
    file: 'modular_street_seating-opt.glb',
    url: 'assets/props/modular_street_seating-opt.glb',
    tris: 9744, size: [2.45, 0.87, 0.67],
    nodes: ['seat', 'seat_back', 'legs_double', 'legs_single',
      'back_support_l', 'back_support_r', 'arm_rest_01', 'arm_rest_02', 'crossbar'],
    credit: '"Modular Street Seating" by Poly Haven (https://polyhaven.com/a/modular_street_seating), CC0 1.0',
  },
  cafeSet: {
    file: 'outdoor_table_chair_set_01-opt.glb',
    url: 'assets/props/outdoor_table_chair_set_01-opt.glb',
    tris: 7014, size: [0.78, 0.85, 1.83],
    credit: '"Outdoor Table Chair Set 01" by Poly Haven (https://polyhaven.com/a/outdoor_table_chair_set_01), CC0 1.0',
  },
};
const BENCH_NODES = BEACH_GLB.bench.nodes;

const _beachLoader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _beachRegistry = new Map(); // kind -> gltf.scene (cloned per use)

/** Register a loaded prop GLB (same pattern as vehicles.js / city-boat.js). */
export function registerBeachGLB(kind, scene) {
  if (!kind || !scene) return false;
  _beachRegistry.set(kind, scene);
  return true;
}
export function getRegisteredBeachGLB(kind) {
  return _beachRegistry.get(kind) || null;
}
export function clearBeachGLB(kind) {
  if (kind) _beachRegistry.delete(kind);
  else _beachRegistry.clear();
}

/**
 * Prepare one prop GLB for placement: clone the scene, keep only the
 * named nodes for the bench subset, re-centre (bbox x/z centre -> 0,
 * minY -> 0 so the prop sits ON the ground), shadows on, and collect
 * the lamp bulb materials (emissive at night). Never throws — returns
 * { object, bulbMats, tris, meshes, glbMissing } with glbMissing listing
 * any expected node that was not found.
 */
export function prepareBeachGLB(kind, gltfScene) {
  const out = { object: null, bulbMats: [], tris: 0, meshes: 0, glbMissing: [] };
  if (!gltfScene) return out;
  const root = gltfScene.clone(true);
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  if (kind === 'bench') {
    // Keep only the one-bench node subset; drop connectors + spare bench.
    const keep = new Set(BENCH_NODES);
    const drop = [];
    root.traverse((o) => { if (o.isMesh && !keep.has(o.name)) drop.push(o); });
    for (const o of drop) { if (o.parent) o.parent.remove(o); }
    for (const n of BENCH_NODES) {
      if (!root.getObjectByName(n)) out.glbMissing.push(n);
    }
  }
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    out.meshes++;
    out.tris += triOf(o.geometry);
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && m.name && /bulb/i.test(m.name)) {
        if (!out.bulbMats.includes(m)) out.bulbMats.push(m);
        m.emissive = new THREE.Color(0xffd9a0);
        m.emissiveIntensity = 0.15;
      }
    }
  });
  box.setFromObject(root);
  if (box.isEmpty()) return out;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const inner = new THREE.Group();
  inner.add(root);
  inner.position.set(-cx, -box.min.y, -cz);
  out.object = inner;
  out.tris = Math.round(out.tris);
  return out;
}

/**
 * Swap one prop slot (bench / lamp / café set) to its GLB. The slot's
 * procedural placeholder is removed, the GLB placed in the same slot at
 * the same transform. Returns true on success.
 */
export function swapPropModel(prop, kind, gltfScene) {
  if (!prop || !prop.slot || !gltfScene) return false;
  const prep = prepareBeachGLB(kind, gltfScene);
  if (!prep.object) return false;
  while (prop.slot.children.length) prop.slot.remove(prop.slot.children[0]);
  prop.slot.add(prep.object);
  prop.glbGroup = prep.object;
  prop.bulbMats = prep.bulbMats;
  prop.glbMissing = prep.glbMissing;
  prop.model = 'glb';
  return true;
}

/**
 * Background preload of the three prop GLBs (like preloadBoatGLBs /
 * preloadNPCCharacters — never blocks boot, never throws). onEach(kind,
 * gltf) fires per landed file so the caller can swap it in.
 */
export async function preloadBeachGLBs(base = '', onEach) {
  const out = { lamp: null, bench: null, cafeSet: null };
  const jobs = [
    ['lamp', BEACH_GLB.lamp.url],
    ['bench', BEACH_GLB.bench.url],
    ['cafeSet', BEACH_GLB.cafeSet.url],
  ];
  await Promise.all(jobs.map(async ([kind, file]) => {
    try {
      out[kind] = await _beachLoader.loadAsync(base + file);
      registerBeachGLB(kind, out[kind].scene);
      if (typeof onEach === 'function') { try { onEach(kind, out[kind]); } catch (e) { /* never break the load */ } }
    } catch (e) {
      console.warn('[beachlife] FAILED to load', file, e && e.message);
      out[kind] = null;
    }
  }));
  return out;
}

/* ============================== BUILD ============================== */

function triOf(g) {
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
}

export function buildBeachLife(ctx, opts = {}) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo, group, rand, pick } = ctx;
  const M = ctx.mats || {};
  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const animFns = [];
  const lampBulbMats = []; // GLB lamp bulb materials (emissive at night)
  const props = { benches: [], lamps: [], cafeSets: [] };
  let cartFlag = null;

  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketAdd(mat, geo, matrix, opts);
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2;
    separateMeshes++;
  }
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }
  // Merge [{geo, matrix, mat}] into one mesh per material (keeps the
  // procedural fallbacks at 1 draw call per material, not per box).
  function mergeParts(parts) {
    const byMat = new Map();
    for (const p of parts) {
      const g = p.geo.clone();
      g.applyMatrix4(p.matrix);
      if (!byMat.has(p.mat)) byMat.set(p.mat, []);
      byMat.get(p.mat).push(g);
    }
    const out = [];
    for (const [mat, geos] of byMat) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue; // ROUND 15 (W12 — R14 §4-11): mergeGeometries can return null — never build a Mesh on it
      const m = new T.Mesh(merged, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      tris += triOf(merged);
      separateMeshes++;
      out.push(m);
    }
    return out;
  }

  /* ---------- Own materials ---------- */
  const paveMat = new T.MeshStandardMaterial({
    map: ctx.tex.sidewalkTexture(), roughness: 0.95,
  });
  const kerbMat = new T.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.45, metalness: 0.7 });
  const chromeMat = new T.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.85 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const benchWoodMat = new T.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.75 });
  const benchIronMat = new T.MeshStandardMaterial({ color: 0x22242a, roughness: 0.55, metalness: 0.6 });
  const poleMat = M.poleMat || new T.MeshStandardMaterial({ color: 0x22222c, roughness: 0.7, metalness: 0.6 });
  const lampHeadMat = new T.MeshBasicMaterial({ color: 0xffd9a0 });
  const _lampLit = new T.Color(0xffd9a0); // R28F D5: lit head colour
  const terraMat = new T.MeshStandardMaterial({ color: 0xb56545, roughness: 0.9 });
  const leafMat = M.palmLeafMat || M.treeLeafMat
    || new T.MeshStandardMaterial({ color: 0x2a6a2a, roughness: 0.9 });
  const cartRedMat = new T.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7 });
  const cartCreamMat = new T.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.8 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0xbfe8ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.45,
  });
  const sandMat = new T.MeshStandardMaterial({ color: 0xc2a878, roughness: 1 });
  const towelMats = [0xffd27a, 0x21e04c, 0xff2d95].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9 }));

  /* ---------- Promenade slabs + kerbs ---------- */
  const SLAB_Y = PROMENADE.topY;
  for (const seg of [PROMENADE.eastA, PROMENADE.connector, PROMENADE.eastB, PROMENADE.west]) {
    const cx = (seg.minX + seg.maxX) / 2;
    const len = seg.maxX - seg.minX;
    const dep = seg.maxZ - seg.minZ;
    const cz = (seg.minZ + seg.maxZ) / 2;
    add(paveMat, boxGeo, xform(cx, SLAB_Y / 2, cz, 0, len, SLAB_Y, dep), { receiveShadow: true });
    // Kerb stones along the land edge (z 159) and the sea edge (z 163.5).
    add(kerbMat, boxGeo, xform(cx, 0.09, seg.minZ + 0.08, 0, len, 0.18, 0.15));
    add(kerbMat, boxGeo, xform(cx, 0.09, seg.maxZ - 0.08, 0, len, 0.18, 0.15));
  }
  // Viewpoint bay extension (z 157..159, x 52..72).
  add(paveMat, boxGeo, xform(62, SLAB_Y / 2, 158, 0, 20, SLAB_Y, 2), { receiveShadow: true });
  add(kerbMat, boxGeo, xform(62, 0.09, 157.05, 0, 20, 0.18, 0.15));

  /* ---------- Railings (sea edge, z 163.3) ---------- */
  // EastB breaks at x 44..46 for the palm at (45,163); the connector has
  // no railing — it is inland of the restaurant, and its sea side IS the
  // restaurant. One collider strip per railing run.
  const RAIL_SEGS = [
    { minX: 10, maxX: 22 }, { minX: 38, maxX: 44 }, { minX: 46, maxX: 115 },
    { minX: -115, maxX: -10 },
  ];
  const railPostGeo = new T.CylinderGeometry(0.05, 0.05, 1.0, 6);
  const railTopGeo = new T.CylinderGeometry(0.045, 0.045, 1, 6);
  const railMidGeo = new T.CylinderGeometry(0.03, 0.03, 1, 6);
  for (const seg of RAIL_SEGS) {
    const len = seg.maxX - seg.minX;
    const cx = (seg.minX + seg.maxX) / 2;
    for (let x = seg.minX + 1.5; x <= seg.maxX - 1; x += 3) {
      add(steelMat, railPostGeo, xform(x, SLAB_Y + 0.5, PROMENADE.railingZ), { castShadow: true });
    }
    // Top + mid rails: cylinders laid along X (rz = PI/2, scaled in Y).
    add(chromeMat, railTopGeo, xform(cx, SLAB_Y + 1.0, PROMENADE.railingZ, 0, 1, len, 1, 0, Math.PI / 2));
    add(steelMat, railMidGeo, xform(cx, SLAB_Y + 0.55, PROMENADE.railingZ, 0, 1, len, 1, 0, Math.PI / 2));
    addCol(seg.minX, seg.maxX, PROMENADE.railingZ - 0.15, PROMENADE.railingZ + 0.15);
  }

  /* ---------- Signs ---------- */
  sign('SEA VIEW', '#00e5ff', VIEWPOINT.x, 2.6, 158.2, Math.PI, 5, 'سمندر کا نظارہ • VIEWPOINT');
  sign('SEA VIEW PROMENADE', '#00e5ff', -62, 2.6, 158.2, Math.PI, 6, 'سی ویو پرومینیڈ • BEACH WALK');
  sign('BEACH SNACKS', '#ffd27a', SNACK_CART.x, 2.2, SNACK_CART.z - 0.6, Math.PI, 3, 'چائے • جوس • اسنیکس');

  /* ---------- Binocular viewer (viewpoint bay) ---------- */
  {
    const v = VIEWPOINT.viewer;
    const parts = [];
    const post = new T.CylinderGeometry(0.09, 0.13, 1.3, 8);
    parts.push({ geo: post, matrix: xform(0, 0.65, 0), mat: steelMat });
    const base = new T.CylinderGeometry(0.3, 0.35, 0.12, 8);
    parts.push({ geo: base, matrix: xform(0, 0.06, 0), mat: steelMat });
    const head = boxGeo;
    parts.push({ geo: head, matrix: xform(0, 1.42, 0, 0, 0.52, 0.24, 0.3), mat: chromeMat });
    const tube = new T.CylinderGeometry(0.07, 0.08, 0.45, 8);
    for (const s of [-1, 1]) {
      // Twin tubes, aimed out to sea (+z) and tilted slightly down.
      parts.push({ geo: tube, matrix: xform(s * 0.13, 1.45, 0.22, 0, 1, 1, 1, Math.PI / 2 - 0.15, 0), mat: steelMat });
      parts.push({ geo: tube, matrix: xform(s * 0.13, 1.38, -0.05, 0, 0.7, 0.7, 0.7, Math.PI / 2, 0), mat: steelMat });
    }
    const coin = boxGeo;
    parts.push({ geo: coin, matrix: xform(0, 0.95, 0.12, 0, 0.2, 0.28, 0.06), mat: chromeMat });
    const g = new T.Group();
    g.position.set(v.x, SLAB_Y, v.z);
    for (const m of mergeParts(parts)) g.add(m);
    group.add(g);
    addCol(v.x - 0.4, v.x + 0.4, v.z - 0.4, v.z + 0.4);
  }

  /* ---------- Planters (viewpoint bay corners) ---------- */
  const shrubGeo = new T.SphereGeometry(0.42, 8, 6);
  for (const [px, pz] of [[53, 158.2], [71, 158.2]]) {
    add(terraMat, new T.CylinderGeometry(0.36, 0.28, 0.5, 8),
      xform(px, SLAB_Y + 0.25, pz), { castShadow: true });
    add(leafMat, shrubGeo, xform(px, SLAB_Y + 0.72, pz, 0, 1, 0.75, 1), { castShadow: true });
    add(leafMat, shrubGeo, xform(px, SLAB_Y + 0.95, pz, 0, 0.6, 0.5, 0.6), { castShadow: true });
    addCol(px - 0.45, px + 0.45, pz - 0.45, pz + 0.45);
  }

  /* ---------- Bins (promenade land edge) ---------- */
  // ROUND 13 (W13): bins at x +/-10, NOT +/-15 — the bins sat ON the
  // arrival legs x +/-15 (z 159.28..159.92), so every arrive/leave/joining
  // walk up those legs clipped the bin. x +/-10 is clear of legs (+/-15),
  // lamps (+/-20) and benches (+/-30).
  for (const [bx, bz] of [[10, 159.6], [-10, 159.6]]) {
    add(steelMat, new T.CylinderGeometry(0.28, 0.24, 0.7, 8),
      xform(bx, SLAB_Y + 0.35, bz), { castShadow: true });
    add(steelMat, new T.CylinderGeometry(0.3, 0.3, 0.06, 8),
      xform(bx, SLAB_Y + 0.73, bz));
    addCol(bx - 0.32, bx + 0.32, bz - 0.32, bz + 0.32);
  }

  /* ---------- Benches (real GLB, procedural fallback) ---------- */
  function buildProceduralBench(slot) {
    // Slatted timber seat + back, black steel side frames + armrests.
    // Seat top 0.45 — matches the GLB bench, so sitters sit the same.
    const parts = [];
    for (let i = 0; i < 4; i++) {
      parts.push({ geo: boxGeo, matrix: xform(0, 0.45, -0.24 + i * 0.16, 0, 1.9, 0.05, 0.13), mat: benchWoodMat });
    }
    for (let i = 0; i < 3; i++) {
      parts.push({ geo: boxGeo, matrix: xform(0, 0.58 + i * 0.13, -0.32, 0, 1.9, 0.11, 0.04, -0.18, 0), mat: benchWoodMat });
    }
    for (const s of [-1, 1]) {
      parts.push({ geo: boxGeo, matrix: xform(s * 0.88, 0.22, 0, 0, 0.06, 0.45, 0.6), mat: benchIronMat });
      parts.push({ geo: boxGeo, matrix: xform(s * 0.88, 0.62, 0.05, 0, 0.06, 0.05, 0.55), mat: benchIronMat });
      parts.push({ geo: boxGeo, matrix: xform(s * 0.88, 0.55, -0.28, 0, 0.06, 0.12, 0.06), mat: benchIronMat });
    }
    for (const m of mergeParts(parts)) slot.add(m);
  }
  for (const b of BENCHES) {
    const slot = new T.Group();
    slot.position.set(b.x, SLAB_Y, b.z);
    slot.rotation.y = 0; // faces the sea (+z)
    group.add(slot);
    const prop = { slot, kind: 'bench', x: b.x, z: b.z, model: 'procedural', glbGroup: null, bulbMats: [], glbMissing: [] };
    const glbScene = getRegisteredBeachGLB('bench') || (ctx.beachGLBs && ctx.beachGLBs.bench);
    if (glbScene) {
      if (!swapPropModel(prop, 'bench', glbScene)) buildProceduralBench(slot);
      else lampBulbMats.push(...(prop.bulbMats || []));
    } else {
      buildProceduralBench(slot);
    }
    // Bench colliders are registered by the caller-facing list, not by
    // the slot: the bench footprint on the slab.
    addCol(b.x - 1.25, b.x + 1.25, b.z - 0.35, b.z + 0.35);
    props.benches.push(prop);
  }

  /* ---------- Lamps (real GLB, procedural fallback) ---------- */
  function buildProceduralLamp(slot) {
    const parts = [];
    parts.push({ geo: new T.CylinderGeometry(0.07, 0.11, 3.6, 8), matrix: xform(0, 1.8, 0), mat: poleMat });
    parts.push({ geo: new T.CylinderGeometry(0.16, 0.2, 0.25, 8), matrix: xform(0, 0.12, 0), mat: poleMat });
    parts.push({ geo: boxGeo, matrix: xform(0, 3.55, 0.35, 0, 0.08, 0.08, 0.7), mat: poleMat });
    const head = new T.SphereGeometry(0.2, 8, 6);
    parts.push({ geo: head, matrix: xform(0, 3.55, 0.68), mat: lampHeadMat });
    for (const m of mergeParts(parts)) slot.add(m);
  }
  for (const l of LAMPS) {
    const slot = new T.Group();
    slot.position.set(l.x, SLAB_Y, l.z);
    group.add(slot);
    const prop = { slot, kind: 'lamp', x: l.x, z: l.z, model: 'procedural', glbGroup: null, bulbMats: [], glbMissing: [] };
    const glbScene = getRegisteredBeachGLB('lamp') || (ctx.beachGLBs && ctx.beachGLBs.lamp);
    if (glbScene) {
      if (!swapPropModel(prop, 'lamp', glbScene)) buildProceduralLamp(slot);
      else lampBulbMats.push(...(prop.bulbMats || []));
    } else {
      buildProceduralLamp(slot);
    }
    addCol(l.x - 0.2, l.x + 0.2, l.z - 0.2, l.z + 0.2);
    props.lamps.push(prop);
  }
  // Two REAL point lights (viewpoint + west mid) — world.js day/night
  // scales ctx.lampLights by k.lamps, same as the nature street lamps.
  if (ctx.lampLights) {
    for (const [lx, lz] of [[62, 161], [-62, 161]]) {
      const pl = new T.PointLight(0xffd9a0, 22, 30, 2);
      pl.position.set(lx, SLAB_Y + 3.6, lz);
      group.add(pl);
      ctx.lampLights.push(pl);
    }
  }

  /* ---------- Beach umbrellas + loungers + towels (new, detailed) ---------- */
  function umbrellaTexture(hex) {
    const col = '#' + hex.toString(16).padStart(6, '0');
    const tex = canvasTexture(256, 256, (g) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 === 0 ? col : '#ffffff';
        g.fillRect(i * 32, 0, 32, 256);
      }
    });
    return tex;
  }
  const umbrellaPoleGeo = new T.CylinderGeometry(0.05, 0.05, 2.4, 6);
  const umbrellaCanopyGeo = new T.ConeGeometry(1.5, 0.55, 8);
  const umbrellaValanceGeo = new T.CylinderGeometry(1.5, 1.42, 0.18, 8, 1, true);
  const finialGeo = new T.SphereGeometry(0.07, 6, 5);
  function buildLounger(x, z, rotY, fabricHex) {
    const fabricMat = new T.MeshStandardMaterial({ color: fabricHex, roughness: 0.85 });
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push({ geo: boxGeo, matrix: xform(s * 0.32, 0.28, 0, 0, 0.06, 0.08, 1.9), mat: woodMat });
      for (const [lz, lx] of [[-0.8, s * 0.32], [0.8, s * 0.32]]) {
        parts.push({ geo: boxGeo, matrix: xform(lx, 0.14, lz, 0, 0.06, 0.28, 0.06), mat: woodMat });
      }
    }
    for (const [sz, sy] of [[-0.6, 0.32], [0.0, 0.32], [0.6, 0.32]]) {
      parts.push({ geo: boxGeo, matrix: xform(0, sy, sz, 0, 0.6, 0.04, 0.55), mat: fabricMat });
    }
    // Backrest, tilted up 35°, + pillow.
    for (const sz of [-1.05, -1.25]) {
      parts.push({ geo: boxGeo, matrix: xform(0, 0.55, sz, 0, 0.6, 0.04, 0.4, -0.6, 0), mat: fabricMat });
    }
    parts.push({ geo: boxGeo, matrix: xform(0, 0.62, -1.12, 0, 0.5, 0.08, 0.25, -0.6, 0), mat: cartCreamMat });
    const g = new T.Group();
    g.position.set(x, 0.05, z);
    g.rotation.y = rotY;
    for (const m of mergeParts(parts)) g.add(m);
    group.add(g);
    addCol(x - 0.45, x + 0.45, z - 1.0, z + 1.0);
  }
  const towelGeo = new T.PlaneGeometry(0.9, 1.9);
  towelGeo.rotateX(-Math.PI / 2);
  UMBRELLAS.forEach((u, i) => {
    const tex = umbrellaTexture(u.c);
    const canopyMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.8, side: T.DoubleSide });
    const tilt = 0.14; // real beach umbrellas lean into the sun
    const g = new T.Group();
    g.position.set(u.x, 0.05, u.z);
    g.rotation.z = tilt;
    const pole = new T.Mesh(umbrellaPoleGeo, poleMat);
    pole.position.y = 1.2; pole.castShadow = true;
    const canopy = new T.Mesh(umbrellaCanopyGeo, canopyMat);
    canopy.position.y = 2.5; canopy.castShadow = true;
    const valance = new T.Mesh(umbrellaValanceGeo, canopyMat);
    valance.position.y = 2.28; valance.castShadow = true;
    const finial = new T.Mesh(finialGeo, poleMat);
    finial.position.y = 2.82;
    g.add(pole, canopy, valance, finial);
    group.add(g);
    tris += triOf(umbrellaPoleGeo) + triOf(umbrellaCanopyGeo) + triOf(umbrellaValanceGeo) + triOf(finialGeo);
    separateMeshes += 4;
    addCol(u.x - 0.15, u.x + 0.15, u.z - 0.15, u.z + 0.15);
    // Lounger under the umbrella + towel beside it.
    buildLounger(u.x + 1.6, u.z + 0.6, 0.2 - i * 0.15, [0xff7a5c, 0x21e04c, 0x00b8d9][i % 3]);
    add(towelMats[i % 3], towelGeo, xform(u.x - 1.4, 0.06, u.z + 0.9, 0, 1, 1, 1));
  });

  /* ---------- Beach balls (striped canvas, like a real beach ball) ---------- */
  const ballGeo = new T.SphereGeometry(0.35, 12, 8);
  for (const [bx, bz] of BEACH_BALLS) {
    const tex = canvasTexture(256, 128, (g) => {
      const cols = ['#ff2d55', '#ffffff', '#ffd60a', '#ffffff', '#0a84ff', '#ffffff'];
      for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; g.fillRect(i * 43, 0, 43, 128); }
    });
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: 0.5 });
    const b = separate(ballGeo, mat, bx, 0.4, bz);
    b.castShadow = true;
  }

  /* ---------- Snack cart (detailed, not a box) ---------- */
  {
    const c = SNACK_CART;
    const awnTex = ctx.tex.awningTexture('#c0392b', '#f5e6c8');
    const awnMat = new T.MeshStandardMaterial({ map: awnTex, roughness: 0.85, side: T.DoubleSide });
    const parts = [];
    parts.push({ geo: boxGeo, matrix: xform(0, 0.55, 0, 0, 1.6, 0.85, 0.9), mat: cartRedMat });
    parts.push({ geo: boxGeo, matrix: xform(0, 1.0, 0, 0, 1.75, 0.07, 1.05), mat: cartCreamMat });
    // Striped awning on 4 poles, tilted back like a real cart canopy.
    for (const [px, pz] of [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]]) {
      parts.push({ geo: new T.CylinderGeometry(0.035, 0.035, 0.85, 6), matrix: xform(px, 1.45, pz), mat: poleMat });
    }
    parts.push({ geo: boxGeo, matrix: xform(0, 1.92, 0, 0, 1.95, 0.05, 1.25, -0.12, 0), mat: awnMat });
    // Spoked wheels (rim + hub + 4 spokes each) on the sides.
    for (const s of [-1, 1]) {
      parts.push({ geo: new T.CylinderGeometry(0.32, 0.32, 0.07, 12), matrix: xform(s * 0.85, 0.32, 0, 0, 1, 1, 1, 0, Math.PI / 2), mat: woodMat });
      parts.push({ geo: new T.CylinderGeometry(0.08, 0.08, 0.1, 8), matrix: xform(s * 0.85, 0.32, 0, 0, 1, 1, 1, 0, Math.PI / 2), mat: steelMat });
      for (let k = 0; k < 4; k++) {
        parts.push({ geo: boxGeo, matrix: xform(s * 0.85, 0.32, 0, 0, 0.07, 0.56, 0.05, 0, k * Math.PI / 4), mat: woodMat });
      }
    }
    // Push handle at the back + crates + cups on the counter.
    parts.push({ geo: new T.CylinderGeometry(0.04, 0.04, 0.9, 6), matrix: xform(0, 0.85, -0.75, 0, 1, 1, 1, 0.9, 0), mat: steelMat });
    parts.push({ geo: boxGeo, matrix: xform(-0.5, 1.12, 0.1, 0, 0.35, 0.22, 0.3), mat: woodMat });
    parts.push({ geo: boxGeo, matrix: xform(0.45, 1.1, -0.15, 0, 0.28, 0.18, 0.24), mat: benchWoodMat });
    for (const [cx, cz] of [[0.1, 0.25], [0.28, 0.28], [-0.15, -0.2]]) {
      parts.push({ geo: new T.CylinderGeometry(0.045, 0.04, 0.13, 8), matrix: xform(cx, 1.1, cz), mat: cartCreamMat });
    }
    const g = new T.Group();
    g.position.set(c.x, 0.05, c.z);
    g.rotation.y = c.rotY;
    for (const m of mergeParts(parts)) g.add(m);
    // Waving flag on the cart (animated in update()).
    const flagPole = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.9, 6), poleMat);
    flagPole.position.set(0.8, 2.3, -0.45);
    const flagGeo = new T.PlaneGeometry(0.5, 0.3);
    const flagMat = new T.MeshStandardMaterial({ color: 0xffd27a, roughness: 0.8, side: T.DoubleSide });
    cartFlag = new T.Mesh(flagGeo, flagMat);
    cartFlag.position.set(1.06, 2.65, -0.45);
    cartFlag.castShadow = true;
    tris += triOf(flagGeo) + 24; // flag plane + 6-seg pole cylinder
    g.add(flagPole, cartFlag);
    group.add(g);
    addCol(c.x - 1.1, c.x + 1.1, c.z - 0.8, c.z + 0.8);
  }

  /* ---------- Café table set (real GLB, procedural fallback) ---------- */
  {
    const s = CAFE_SET;
    const slot = new T.Group();
    slot.position.set(s.x, 0.05, s.z);
    slot.rotation.y = s.rotY;
    group.add(slot);
    const prop = { slot, kind: 'cafeSet', x: s.x, z: s.z, model: 'procedural', glbGroup: null, bulbMats: [], glbMissing: [] };
    const glbScene = getRegisteredBeachGLB('cafeSet') || (ctx.beachGLBs && ctx.beachGLBs.cafeSet);
    let swapped = false;
    if (glbScene) swapped = swapPropModel(prop, 'cafeSet', glbScene);
    if (!swapped) {
      // Round table + pedestal + 2 chairs (seat + back + legs).
      const parts = [];
      parts.push({ geo: new T.CylinderGeometry(0.55, 0.55, 0.05, 12), matrix: xform(0, 0.72, 0), mat: benchWoodMat });
      parts.push({ geo: new T.CylinderGeometry(0.06, 0.09, 0.7, 8), matrix: xform(0, 0.36, 0), mat: steelMat });
      parts.push({ geo: new T.CylinderGeometry(0.3, 0.32, 0.05, 10), matrix: xform(0, 0.03, 0), mat: steelMat });
      for (const [chx, chz, ry] of [[-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2]]) {
        parts.push({ geo: boxGeo, matrix: xform(chx, 0.45, chz, ry, 0.45, 0.05, 0.45), mat: benchWoodMat });
        parts.push({ geo: boxGeo, matrix: xform(chx, 0.72, chz - 0.2, ry, 0.45, 0.5, 0.05, -0.12, 0), mat: benchWoodMat });
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
          parts.push({ geo: boxGeo, matrix: xform(chx + lx, 0.22, chz + lz, ry, 0.05, 0.45, 0.05), mat: steelMat });
        }
      }
      for (const m of mergeParts(parts)) slot.add(m);
    }
    addCol(s.x - 0.6, s.x + 0.6, s.z - 0.6, s.z + 0.6);
    props.cafeSets.push(prop);
  }

  /* ============================== BEACHGOERS ============================== */
  // Same palettes as city-people.js (the crowd's fallback uses these).
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226];
  const npcPantsHex = [0x2c3e50, 0x3a2c22, 0x1a2a3a, 0x4a4a55, 0x2a1f1a];
  const npcHairHex = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227];
  const npcShirtHex = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6,
    0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9];
  const npcVcMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const _col = new T.Color();
  function paintPart(geo, hex, matrix) {
    const g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    _col.set(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b;
    }
    g.setAttribute('color', new T.BufferAttribute(arr, 3));
    return g;
  }
  function mat4(x, y, z, sx, sy, sz) {
    return new T.Matrix4().compose(
      new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(sx, sy, sz));
  }
  function mergedMesh(parts, castShadow) {
    const geo = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    const mesh = new T.Mesh(geo, npcVcMat);
    mesh.castShadow = !!castShadow;
    return mesh;
  }

  let rigCounterMale = 0;
  let rigCounterFemale = 0;
  // Skinned beachgoer from the same NPC GLBs as the city crowd
  // (Arslan / Danish / Sara / Ayesha, alternating per sex like
  // buildPeople). Returns null when no GLB is available — the caller
  // falls back to the procedural humanoid below.
  function makeSkinnedBeachgoer(variant, female) {
    try {
      const chars = ctx.characters;
      if (!chars) return null;
      const pendingRig = female
        ? ((rigCounterFemale++ % 2 === 0) ? 'sara' : 'ayesha')
        : ((rigCounterMale++ % 2 === 0) ? 'arslan' : 'danish');
      const npcKey = pendingRig + 'Npc';
      const gltf = (chars[npcKey])
        || (female ? (chars.saraNpc || chars.arslanNpc) : (chars.arslanNpc || chars.saraNpc));
      if (!gltf) return null;
      const charName = (gltf === chars.saraNpc) ? 'sara'
        : (gltf === chars.ayeshaNpc) ? 'ayesha'
        : (gltf === chars.danishNpc) ? 'danish' : 'arslan';
      const heightScale = rand(0.93, 1.07);
      const inst = cloneCharacter(gltf, charName, { npc: true, scaleJitter: heightScale });
      if (!inst) return null;
      inst.group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9));
      varyNPCAppearance(inst, Math.random);
      return {
        group: inst.group,
        legL: inst.bones.LeftUpLeg, legR: inst.bones.RightUpLeg,
        armL: inst.bones.LeftArm, armR: inst.bones.RightArm,
        head: inst.bones.Head,
        phase: rand(0, Math.PI * 2),
        variant, hairStyle: female ? 'long' : 'short',
        skinHex: 0xc98d64, heightScale, childScale: 1,
        rig: inst.rig, skinned: true, _restPose: inst.restPose,
        modelHips: inst.modelHips, _clipPlayer: null,
        rigName: charName, pendingRig,
      };
    } catch (e) { return null; }
  }
  // Procedural fallback — the SAME face-painted humanoid city-people.js
  // builds for the crowd (merged vertex-colour body, painted face,
  // Mixamo-named pivots), so it is identical to the crowd's fallback
  // and upgrades to its skinned rig the same way.
  function makeProceduralBeachgoer(variant) {
    const female = variant === 'female';
    const pendingRig = female
      ? ((rigCounterFemale++ % 2 === 0) ? 'sara' : 'ayesha')
      : ((rigCounterMale++ % 2 === 0) ? 'arslan' : 'danish');
    const npc = new T.Group();
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinHex = npcSkinColors[skinIdx];
    const pantsHex = pick(npcPantsHex);
    const shirtHex = pick(npcShirtHex);
    const headGeo = new T.SphereGeometry(0.14, 6, 3);
    const faceGeo = new T.SphereGeometry(
      0.147, 4, 3, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62);
    const hairCapGeo = new T.SphereGeometry(0.15, 5, 2, 0, Math.PI * 2, 0, Math.PI * 0.30);
    // ROUND 14 (W6): W37 boxy-NPC flag — same rounded shapes as
    // city-people.js makeNPC (cylinder torso, capsule limbs, sphere
    // hair); pivots/names/positions unchanged, clips unaffected.
    const torsoGeo = new T.CylinderGeometry(0.9, 1, 1, 10);
    const limbGeo = new T.CapsuleGeometry(1, 1, 2, 6);
    npc.add(mergedMesh([paintPart(torsoGeo, shirtHex, mat4(0, 1.06, 0, 0.25, 0.62, 0.14))], true));
    const headPivot = new T.Group();
    headPivot.name = 'Head';
    headPivot.position.y = 1.51;
    const hairMatHex = pick(npcHairHex);
    const headVcParts = [paintPart(headGeo, skinHex, mat4(0, 0, 0, 0.78, 0.86, 0.78))];
    headVcParts.push(paintPart(hairCapGeo, hairMatHex, mat4(0, 0, 0, 0.78, 0.86, 0.78)));
    if (female) {
      headVcParts.push(paintPart(headGeo, hairMatHex, mat4(0, -0.21, -0.14, 0.86, 1.79, 0.29)));
    }
    const faceMat = new T.MeshStandardMaterial({
      map: ctx.tex.npcFaceTexture(female ? 'female' : 'male', skinHex), roughness: 0.8,
    });
    faceMat.userData.isNpcFace = true;
    const headVcGeo = mergeGeometries(headVcParts, false);
    for (const g of headVcParts) g.dispose();
    const facePart = paintPart(faceGeo, 0xffffff, mat4(0, 0, 0, 0.78, 0.86, 0.78));
    const headGeoMerged = mergeGeometries([headVcGeo, facePart], true);
    headVcGeo.dispose(); facePart.dispose();
    const headMesh = new T.Mesh(headGeoMerged, [npcVcMat, faceMat]);
    headMesh.castShadow = true;
    headPivot.add(headMesh);
    npc.add(headPivot);
    function limb(w, h, d, hex, px, py, name) {
      const pivot = new T.Group();
      if (name) pivot.name = name;
      pivot.position.set(px, py, 0);
      pivot.add(mergedMesh([paintPart(limbGeo, hex, mat4(0, -h / 2, 0, w / 2, h / 3, d / 2))], true));
      npc.add(pivot);
      return pivot;
    }
    const legL = limb(0.18, 0.75, 0.2, pantsHex, -0.13, 0.75, 'LeftUpLeg');
    const legR = limb(0.18, 0.75, 0.2, pantsHex, 0.13, 0.75, 'RightUpLeg');
    const armL = limb(0.13, 0.58, 0.15, shirtHex, -0.32, 1.32, 'LeftArm');
    const armR = limb(0.13, 0.58, 0.15, shirtHex, 0.32, 1.32, 'RightArm');
    npc.add(ctx.makeBlobShadow(0.45, 0.45, 0.9));
    const heightScale = rand(0.93, 1.07);
    npc.scale.set(rand(0.96, 1.04), heightScale, rand(0.96, 1.04));
    const rig = {
      root: npc, Head: headPivot,
      LeftUpLeg: legL, RightUpLeg: legR, LeftArm: armL, RightArm: armR,
    };
    return {
      group: npc, legL, legR, armL, armR, head: headPivot,
      phase: rand(0, Math.PI * 2),
      variant, hairStyle: female ? 'long' : 'short',
      skinHex, heightScale, childScale: 1, rig, pendingRig,
    };
  }

  // Sit spots: sand (y -0.15 — low beach sit, hips 0.44 above the sand)
  // + promenade benches (y 0.08 — seat 0.57 + 0.10 - 0.587, same formula
  // as the downtown bench sitter). A towel is laid under every sand
  // sitter, so the chair-sit pose reads as sitting on the towel.
  const sitSpots = [
    ...SAND_SIT_SPOTS.map(([x, z]) => ({ x, z, y: -0.15, rotY: 0, kind: 'sand', takenBy: null })),
    ...BENCHES.map((b) => ({ x: b.x, z: b.z, y: 0.08, rotY: 0, kind: 'bench', takenBy: null })),
  ];
  for (const s of sitSpots) {
    if (s.kind === 'sand') {
      add(towelMats[Math.abs(Math.round(s.x)) % 3], towelGeo,
        xform(s.x, 0.06, s.z + 0.1, 0, 1, 1, 1));
    }
  }

  const TUNING = { ...BEACHGOER_TUNING };
  // opts.tuning overrides the timings at BUILD time (the harness builds
  // with short timings so a full day/night cycle fits in ~2 min of sim).
  // setTuning() only changes FUTURE rolls — the state durations rolled at
  // build already used these values, so a build-time override is the
  // honest way to shorten a cycle.
  if (opts && opts.tuning && typeof opts.tuning === 'object') Object.assign(TUNING, opts.tuning);
  const npcs = [];
  const beachgoers = npcs;
  let playerPos = null;
  let targetTimer = 0;

  function randRange(a, b) { return a + Math.random() * (b - a); }
  function switchClip(n, name) {
    try {
      const p = n._clipPlayer;
      if (!p || typeof p.play !== 'function') return false;
      if (typeof p.hasClip === 'function' && !p.hasClip(name)) return false;
      return !!p.play(name);
    } catch (e) { return false; }
  }
  // ---- Corridor routing ------------------------------------------------
  // Every beachgoer walk (arrive / toSit / leave) runs on axis-aligned
  // corridors — a lane, a leg, the connector, or the gap — so a walk can
  // never cut a diagonal through a post, a bench, or the restaurant.
  // (The first version routed only around the restaurant with straight
  // diagonals; the harness caught a leaver cutting the bridge-corridor
  // post at (-8.2,130) on a diagonal from the promenade to leg -15.)
  // Corridors (all probed clear in the harness):
  //   sand  z 140, x -85..85 · promE1 z 161.2, x 12..21 · promE2 z 161.2,
  //   x 39..113 · promC z 153.5, x 15..42 (connector + its west approach
  //   on the sand) · promW z 161.2, x -113..-12 · gap x 42, z 140..161.2
  //   legs  x -35/-25/-15/15/27/35, z 108..161.2 (27/35 stop at 153.5).
  const CORRIDORS = [
    { id: 'sand', axis: 'x', fixed: 140, from: -85, to: 85 },
    { id: 'promE1', axis: 'x', fixed: 161.2, from: 12, to: 21 },
    { id: 'promE2', axis: 'x', fixed: 161.2, from: 39, to: 113 },
    { id: 'promC', axis: 'x', fixed: 153.5, from: 15, to: 42 },
    { id: 'promW', axis: 'x', fixed: 161.2, from: -113, to: -12 },
    { id: 'gap', axis: 'z', fixed: 42, from: 140, to: 161.2 },
    { id: 'leg15', axis: 'z', fixed: 15, from: 108, to: 161.2 },
    { id: 'leg27', axis: 'z', fixed: 27, from: 108, to: 153.5 },
    { id: 'leg35', axis: 'z', fixed: 35, from: 108, to: 153.5 },
    { id: 'legW15', axis: 'z', fixed: -15, from: 108, to: 161.2 },
    { id: 'legW25', axis: 'z', fixed: -25, from: 108, to: 161.2 },
    { id: 'legW35', axis: 'z', fixed: -35, from: 108, to: 161.2 },
  ];
  const CORRIDOR_ADJ = {
    sand: ['leg15', 'leg27', 'leg35', 'legW15', 'legW25', 'legW35', 'gap'],
    promE1: ['leg15'],
    promE2: ['gap'],
    promC: ['leg15', 'leg27', 'leg35', 'gap'],
    promW: ['legW15', 'legW25', 'legW35'],
    gap: ['sand', 'promC', 'promE2'],
    leg15: ['sand', 'promC', 'promE1'],
    leg27: ['sand', 'promC'],
    leg35: ['sand', 'promC'],
    legW15: ['sand', 'promW'],
    legW25: ['sand', 'promW'],
    legW35: ['sand', 'promW'],
  };
  function corridorById(id) {
    for (const c of CORRIDORS) if (c.id === id) return c;
    return null;
  }
  function junction(a, b) {
    const A = corridorById(a), B = corridorById(b);
    if (!A || !B) return null;
    if (A.axis === 'x' && B.axis === 'z') return { x: B.fixed, z: A.fixed };
    if (A.axis === 'z' && B.axis === 'x') return { x: A.fixed, z: B.fixed };
    return null; // parallel corridors never meet
  }
  // Nearest point on the corridor network to (x,z), Manhattan distance.
  function corridorPoint(x, z) {
    let best = null;
    for (const c of CORRIDORS) {
      let px, pz;
      if (c.axis === 'x') { px = Math.max(c.from, Math.min(c.to, x)); pz = c.fixed; }
      else { px = c.fixed; pz = Math.max(c.from, Math.min(c.to, z)); }
      const d = Math.abs(px - x) + Math.abs(pz - z);
      if (!best || d < best.d) best = { x: px, z: pz, d, corridor: c };
    }
    return best;
  }
  function dedupeRoute(wps) {
    const out = [];
    for (const w of wps) {
      const last = out[out.length - 1];
      if (!last || Math.abs(last.x - w.x) > 0.01 || Math.abs(last.z - w.z) > 0.01) out.push(w);
    }
    return out;
  }
  // Waypoints from (px,pz) to (tx,tz) on the corridor network. Every leg
  // is axis-aligned: the entry/exit are L-shaped (vertical to the
  // corridor's z, then horizontal along it, or the reverse), and the
  // corridor hops go through the junctions. The last waypoint is the
  // target itself. Never crosses the restaurant, the bridge posts, the
  // boardwalk benches, or any other world obstacle — the corridors are
  // the only walkable lines, and they are all probed clear.
  function routeWalk(px, pz, tx, tz) {
    const start = corridorPoint(px, pz);
    let end = corridorPoint(tx, tz);
    // ROUND 13 (W13): a sand-side target (z <= 156) whose nearest corridor
    // is a promenade corridor (fixed 161.2) would be approached by a
    // straight south walk from the lane — straight through the bench at
    // (90,160) for spot (90,152) and the lamp at (-20,159.6) for spot
    // (-20,155). Approach from the SAND corridor instead (north from
    // z 140), which is clear by design. (Targets on promC pick promC,
    // d = 0, so they are unaffected.)
    if (tz <= 156 && end.corridor && end.corridor.fixed === 161.2) {
      const sx = Math.max(-85, Math.min(85, tx));
      end = { x: sx, z: 140, corridor: corridorById('sand') };
    }
    const wps = [];
    // Entry: L-shaped from the beachgoer's position onto its corridor.
    if (Math.abs(px - start.x) > 0.01 && Math.abs(pz - start.z) > 0.01) {
      wps.push({ x: px, z: start.z });
    }
    wps.push({ x: start.x, z: start.z });
    if (start.corridor.id !== end.corridor.id) {
      // BFS over corridors.
      const prev = { [start.corridor.id]: null };
      const queue = [start.corridor.id];
      while (queue.length) {
        const cur = queue.shift();
        if (cur === end.corridor.id) break;
        for (const nb of CORRIDOR_ADJ[cur] || []) {
          if (!(nb in prev)) { prev[nb] = cur; queue.push(nb); }
        }
      }
      if (end.corridor.id in prev) {
        const path = [];
        for (let c = end.corridor.id; c; c = prev[c]) path.unshift(c);
        for (let i = 0; i < path.length - 1; i++) {
          const j = junction(path[i], path[i + 1]);
          if (j) wps.push(j);
        }
      }
      // No corridor path (only across the bridge gap, which beachgoers
      // never cross) — fall through to the exit walk; the direct target
      // is still reached, just not via a corridor.
    }
    // Exit: L-shaped from the target's corridor point to the target.
    if (Math.abs(end.x - tx) > 0.01 && Math.abs(end.z - tz) > 0.01) {
      wps.push({ x: end.x, z: tz });
    }
    wps.push({ x: end.x, z: end.z });
    wps.push({ x: tx, z: tz });
    return dedupeRoute(wps);
  }
  function setRoute(n, wps) {
    const b = n._beach;
    b.route = wps;
    b.routeIdx = 0;
    b.tx = wps[0].x; b.tz = wps[0].z;
  }
  // World obstacles within a sidestep of the walk network (from the live
  // 1,315 colliders — see the harness Part B dump): the boardwalk benches,
  // the sand post 0.6 m off the sand lane, the palms at the railing line,
  // and the café-set posts. A sidestep must never land inside one of
  // these — or inside one of this module's own colliders (railing,
  // benches, lamps, cart). Padded 0.3 m.
  const NO_STEP = [
    { minX: 24.05, maxX: 25.95, minZ: 111.7, maxZ: 112.3 }, // boardwalk bench (25,112)
    { minX: -20.95, maxX: -19.05, minZ: 111.7, maxZ: 112.3 }, // boardwalk bench (-20,112)
    { minX: 17.6, maxX: 18.4, minZ: 140.6, maxZ: 141.4 }, // sand post (18,141)
    { minX: 44.6, maxX: 45.4, minZ: 162.6, maxZ: 163.4 }, // palm (45,163)
    { minX: 39.6, maxX: 40.4, minZ: 157.6, maxZ: 158.4 }, // palm (40,158)
    { minX: -62.4, maxX: -61.6, minZ: 147.6, maxZ: 148.4 },
    { minX: -58.4, maxX: -57.6, minZ: 152.6, maxZ: 153.4 },
    { minX: -65.4, maxX: -64.6, minZ: 154.6, maxZ: 155.4 },
  ];
  function pointInRects(x, z, rects, pad) {
    for (const r of rects) {
      if (x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad) return true;
    }
    return false;
  }
  // Pick a 1.0 m sideways step around whatever is blocking this walker.
  // Perpendicular to the current movement direction; the side with more
  // clearance from the nearest other beachgoer (and the player) wins;
  // ties go inland (smaller z). Never into the water (z > 163.2), inside
  // the restaurant, inside a NO_STEP obstacle, or inside one of this
  // module's own colliders.
  function pickSidestep(n, px, pz) {
    const b = n._beach;
    if (b.sideT > 0) return;
    const p = n.group.position;
    let mx = b.tx - p.x, mz = b.tz - p.z;
    const ml = Math.hypot(mx, mz);
    if (ml < 0.05) return; // no movement direction — nothing to step around
    mx /= ml; mz /= ml;
    let best = null;
    for (const sgn of [1, -1]) {
      const ox = -mz * sgn, oz = mx * sgn;
      const cx = p.x + ox * 1.0, cz = p.z + oz * 1.0;
      if (cz > 163.2) continue; // the railing / water side
      if (cz > 154.4 && cz < 165.6 && cx > 23.4 && cx < 36.6) continue; // the restaurant
      if (pointInRects(cx, cz, NO_STEP, 0.3)) continue;
      if (pointInRects(cx, cz, colliders, 0.1)) continue; // my own railing / benches / lamps / cart
      let minD = Infinity;
      for (const o of beachgoers) {
        if (o === n || o._beach.state === 'off' || !o.group.visible) continue;
        const q = o.group.position;
        const d = Math.hypot(q.x - cx, q.z - cz);
        if (d < minD) minD = d;
      }
      if (px !== null && pz !== null) {
        const d = Math.hypot(px - cx, pz - cz);
        if (d < minD) minD = d;
      }
      const score = minD - cz * 0.001; // tie-break: prefer the inland side
      if (!best || score > best.score) best = { x: cx, z: cz, score };
    }
    if (!best) return;
    b.sideX = best.x; b.sideZ = best.z; b.sideT = 2.5;
    b.pauseT = 0;
  }
  function claimSitSpot(n) {
    const p = n.group.position;
    // Same-side rule: a beachgoer only picks a sit spot its walk can
    // reach without a long detour round the restaurant. Spots north of
    // the restaurant (z <= 152) are reachable from both sides; the
    // promenade benches are same-side only. (routeWalk would still route
    // the walk safely — this just keeps sits local.)
    const free = sitSpots.filter((s) => !s.takenBy);
    if (!free.length) return null;
    const sameSide = free.filter((s) => {
      if (s.z <= 152) return true;
      if (p.x < 22) return s.x < 22;
      if (p.x > 38) return s.x > 38;
      return s.z <= 152; // on the connector: sand spots only
    });
    const pool = sameSide.length ? sameSide : free;
    const spot = pool[Math.floor(Math.random() * pool.length)];
    spot.takenBy = n;
    return spot;
  }
  function releaseSitSpot(n) {
    const spot = n._beach.sitSpot;
    if (spot && spot.takenBy === n) spot.takenBy = null;
    n._beach.sitSpot = null;
  }
  function startArrive(n) {
    const b = n._beach;
    const ax = ARRIVAL_X[n._beach.id % ARRIVAL_X.length];
    const toSand = Math.random() < 0.7;
    b.state = 'arrive'; b.t = 0;
    // Walk in from the boardwalk (z 108) to the beach — routed around
    // the restaurant. Promenade arrivals on legs 27/35 join the main
    // east promenade at the x 42 gap (never at (ax,161.2) — that point
    // is inside the restaurant for ax 27/35); leg 15 joins the east
    // stub; west legs join the west promenade; sand arrivals stop on
    // the sand lane.
    const tx = toSand ? ax : (ax >= 27 ? GAP_X : ax);
    const tz = toSand ? 140 : 161.2;
    n.mode = 'walk';
    n.axis = 'z'; n.fixed = ax; n.from = 108; n.to = tz; n.pos = 108; n.dir = 1;
    n.speed = n._baseSpeed;
    n.group.visible = true;
    n.group.position.set(ax, 0, 108);
    n.group.rotation.y = 0;
    setRoute(n, routeWalk(ax, 108, tx, tz));
    switchClip(n, n._walkClipName || 'walk');
  }
  function startStroll(n) {
    const b = n._beach;
    const p = n.group.position;
    // Nearest lane by distance to the lane SEGMENT (a bench sitter at
    // z 160 joins the promenade, a sand sitter at z <= 155 joins the
    // sand lane or the connector, whichever is closer).
    let lane = BEACH_LANES[0];
    let best = Infinity;
    for (const l of BEACH_LANES) {
      const cx = Math.max(l.from, Math.min(l.to, p.x));
      const d = Math.abs(p.z - l.fixed) + Math.abs(p.x - cx);
      if (d < best) { best = d; lane = l; }
    }
    b.state = 'stroll'; b.t = 0;
    b.stateDur = randRange(TUNING.strollMin, TUNING.strollMax);
    b.lane = lane;
    b.route = null; b.routeIdx = 0;
    n.mode = 'walk';
    n.axis = 'x'; n.fixed = lane.fixed; n.from = lane.from; n.to = lane.to;
    n.pos = Math.max(lane.from, Math.min(lane.to, p.x));
    n.dir = Math.random() < 0.5 ? 1 : -1;
    n.speed = n._baseSpeed;
    // Walk to the nearest point ON the lane first, then pick a direction.
    // ROUND 13 (W13): the joining walk is ROUTED (routeWalk), not a
    // straight line — the straight walk from a sand sitter at (-20,155)
    // to promW crossed the lamp at (-20,159.6); the corridor route goes
    // west to leg x -15, north up the leg, then along the promenade.
    b.joiningLane = true;
    b.tx = Math.max(lane.from, Math.min(lane.to, p.x)); b.tz = lane.fixed;
    setRoute(n, routeWalk(p.x, p.z, b.tx, b.tz));
    switchClip(n, n._walkClipName || 'walk');
  }
  function startToSit(n) {
    const spot = claimSitSpot(n);
    if (!spot) { startStroll(n); return; }
    const b = n._beach;
    b.state = 'toSit'; b.t = 0;
    b.sitSpot = spot;
    const p = n.group.position;
    setRoute(n, routeWalk(p.x, p.z, spot.x, spot.z));
    n.mode = 'walk';
    n.speed = n._baseSpeed;
    switchClip(n, n._walkClipName || 'walk');
  }
  function startSit(n) {
    const b = n._beach;
    const spot = b.sitSpot;
    if (!spot) { startStroll(n); return; }
    b.state = 'sit'; b.t = 0;
    b.stateDur = randRange(TUNING.sitMin, TUNING.sitMax);
    n.mode = 'sit';
    n.speed = 0;
    n.group.position.set(spot.x, spot.y, spot.z);
    n.group.rotation.y = spot.rotY;
    n._place = { x: spot.x, y: spot.y, z: spot.z, rotY: spot.rotY };
    switchClip(n, 'sit');
  }
  function startStand(n) {
    const b = n._beach;
    const p = n.group.position;
    b.state = 'stand'; b.t = 0;
    b.stateDur = randRange(TUNING.standMin, TUNING.standMax);
    n.mode = 'walk';
    n.speed = 0; // updateNPCClips crossfades a still walker to idle
    n.group.rotation.y = 0; // face the sea
    n.axis = 'z'; n.fixed = p.x; n.pos = p.z; n.dir = 1;
  }
  function startLeave(n) {
    const b = n._beach;
    releaseSitSpot(n);
    b.state = 'leave'; b.t = 0;
    n.mode = 'walk';
    n.speed = n._baseSpeed;
    const p = n.group.position;
    let best = ARRIVAL_X[0];
    let bd = Infinity;
    for (const ax of ARRIVAL_X) {
      const d = Math.abs(ax - p.x);
      if (d < bd) { bd = d; best = ax; }
    }
    // Walk home via the restaurant-safe route (a promenade beachgoer
    // goes round the restaurant via the connector + the x 42 gap).
    setRoute(n, routeWalk(p.x, p.z, best, 108));
    switchClip(n, n._walkClipName || 'walk');
  }
  function goOff(n) {
    const b = n._beach;
    releaseSitSpot(n);
    b.state = 'off'; b.t = 0;
    b.visitT = 0;
    b.visitTotal = randRange(TUNING.visitMin, TUNING.visitMax);
    b.coolT = randRange(TUNING.offMin, TUNING.offMax);
    n.mode = 'walk';
    n.speed = 0;
    n.group.visible = false;
  }
  // Walk one step toward the current route waypoint (or (tx,tz) when
  // there is no route); returns true on arrival at the FINAL target.
  // A sidestep waypoint (sideT > 0) overrides the route target while it
  // is active — reaching it clears it and returns false, so the state
  // machine keeps walking toward the real target afterwards.
  function moveToward(n, dt) {
    const b = n._beach;
    const p = n.group.position;
    let tx = b.tx, tz = b.tz;
    let sidestepping = false;
    if (b.sideT > 0) { tx = b.sideX; tz = b.sideZ; sidestepping = true; }
    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    const step = (n.speed || 0) * dt;
    if (step <= 0) return false;
    const s = Math.min(d, step);
    if (d > 0) {
      // ROUND 13 (W13): never step INTO a collider. Walkers drifted off
      // their corridor (sidestep / push-out) walk diagonally back and
      // clip bench corners — the diagonal crosses the bench rect even
      // though both endpoints are clear. Block the step; the caller sees
      // "not reached" and the pause/sidestep logic routes around.
      // Two escapes: (a) already inside a collider — stepping OUT is
      // always allowed (a departing bench sitter starts inside its bench
      // rect); (b) the walker's own claimed bench — the toSit approach
      // steps ONTO its seat by design.
      const nx = p.x + (dx / d) * s, nz = p.z + (dz / d) * s;
      const insideNow = pointInRects(p.x, p.z, colliders, 0);
      const sp = b.sitSpot;
      const ownBench = sp && sp.kind === 'bench'
        && Math.abs(nx - sp.x) <= 1.25 && Math.abs(nz - sp.z) <= 0.35;
      if (!insideNow && !ownBench && pointInRects(nx, nz, colliders, 0)) {
        b.colliderBlocked = true;
        return false;
      }
      b.colliderBlocked = false;
      p.x = nx;
      p.z = nz;
      n.group.rotation.y = Math.atan2(dx, dz);
    }
    if (s < d - 1e-6) return false;
    // Reached the current target.
    p.x = tx; p.z = tz;
    if (sidestepping) { b.sideT = 0; return false; }
    if (b.route && b.routeIdx < b.route.length - 1) {
      b.routeIdx++;
      b.tx = b.route[b.routeIdx].x; b.tz = b.route[b.routeIdx].z;
      return false;
    }
    return true;
  }
  // Walk swing for the no-clip fallback (skinned rest-relative, or the
  // procedural pivots directly — same math as world.js).
  function applyWalkSwing(n, dt) {
    const b = n._beach;
    b.walkPhase = (b.walkPhase || 0) + dt * (n.speed || 0) * 4.2;
    const swing = Math.sin(b.walkPhase) * 0.55 * (n.swingAmp || 1);
    if (n.skinned) {
      if (!n._clipPlayer || n._clipPlayer.procedural) {
        try {
          applySkinnedProceduralPose(n.rig, n._restPose, {
            legL: swing, legR: -swing,
            armL: -swing * 0.8, armR: swing * 0.8,
            headY: Math.sin(b.walkPhase * 0.5) * 0.12,
          });
          n.group.position.y = Math.abs(Math.sin(b.walkPhase)) * 0.03;
        } catch (e) { /* pose is cosmetic */ }
      }
    } else {
      n.phase = b.walkPhase;
      n.legL.rotation.x = swing; n.legR.rotation.x = -swing;
      n.armL.rotation.x = -swing * 0.8; n.armR.rotation.x = swing * 0.8;
      n.group.position.y = Math.abs(Math.sin(b.walkPhase)) * 0.03;
      if (n.head) n.head.rotation.y = Math.sin(b.walkPhase * 0.5) * 0.12;
    }
  }
  function applySitPose(n, elapsed) {
    const sway = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
    if (n.skinned) {
      if (!n._clipPlayer || n._clipPlayer.procedural) {
        try {
          applySkinnedProceduralPose(n.rig, n._restPose, {
            legL: -1.35, legR: -1.35, armL: sway, armR: -sway,
          });
        } catch (e) { /* pose is cosmetic */ }
      }
    } else {
      n.legL.rotation.x = -1.35; n.legR.rotation.x = -1.35;
      n.armL.rotation.x = sway; n.armR.rotation.x = -sway;
    }
  }
  function applyStandPose(n, elapsed) {
    const br = Math.sin(elapsed * 1.5 + n.phase) * 0.04;
    if (n.skinned) {
      if (!n._clipPlayer || n._clipPlayer.procedural) {
        try {
          applySkinnedProceduralPose(n.rig, n._restPose, {
            armL: br, armR: -br,
            headY: Math.sin(elapsed * 0.7 + n.phase) * 0.15,
          });
        } catch (e) { /* pose is cosmetic */ }
      }
    } else {
      n.armL.rotation.x = br; n.armR.rotation.x = -br;
      if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.15;
    }
  }

  function updateBeachgoer(n, dt, elapsed, px, pz) {
    const b = n._beach;
    if (b.state === 'off') {
      b.coolT -= dt;
      return;
    }
    b.visitT += dt;
    b.t += dt;
    // Visit over -> walk home (from stroll / sit / stand / arrive).
    if (b.visitT >= b.visitTotal && b.state !== 'leave') {
      startLeave(n);
    }
    // Player proximity pause (same 1.2 m as the city walkers).
    let paused = false;
    if (px !== null && pz !== null) {
      const p = n.group.position;
      const dx = px - p.x, dz = pz - p.z;
      if (dx * dx + dz * dz < 1.2 * 1.2) paused = true;
    }
    if (b.pausedPeer) paused = true;
    if (b.colliderBlocked) paused = true; // ROUND 13 (W13): blocked by a prop — pause so the sidestep fires after 1.5 s instead of standing at the bench edge forever
    // A sidestepping walker keeps walking — it is walking AROUND the
    // blocker, not waiting for it to move.
    if (b.sideT > 0) paused = false;
    // Head-on sidestep fires EARLY (1.6 m) and even when not paused —
    // the yielder steps aside while still walking, so it is fully clear
    // before the other walker reaches it.
    if (b.headOn && !(b.sideT > 0) && b.state !== 'sit' && b.state !== 'stand' && b.state !== 'off') {
      pickSidestep(n, px, pz);
    }
    if (paused && b.state !== 'sit' && b.state !== 'stand' && b.state !== 'off') {
      n.speed = 0;
      // Paused too long (a stander at the railing, a sitter, a head-on
      // walker on the same line)? Step 1.0 m sideways around them
      // instead of waiting forever — that is what kept two beachgoers
      // at 0.04 m in the first harness run. A head-on pair steps aside
      // IMMEDIATELY (no 1.5 s wait): the other walker would otherwise
      // pass straight through the yielder before the step fires.
      b.pauseT = (b.pauseT || 0) + dt;
      if (b.headOn || b.pauseT > 1.5) pickSidestep(n, px, pz);
    } else {
      b.pauseT = 0;
      if (b.state !== 'sit' && b.state !== 'stand') n.speed = n._baseSpeed;
    }
    if (b.sideT > 0) b.sideT -= dt;
    switch (b.state) {
      case 'arrive': {
        if (moveToward(n, dt)) {
          // Reached the beach — stroll, or sit down straight away.
          if (Math.random() < 0.3) startToSit(n);
          else startStroll(n);
        } else applyWalkSwing(n, dt);
        break;
      }
      case 'stroll': {
        if (moveToward(n, dt)) {
          if (b.joiningLane) {
            // Reached the lane — pick a direction and stroll it.
            b.joiningLane = false;
            b.route = null; b.routeIdx = 0; // joining route consumed
            n.dir = Math.random() < 0.5 ? 1 : -1;
          } else {
            // Reached the end of the lane — turn around.
            n.dir = -n.dir;
          }
          b.tx = n.dir > 0 ? b.lane.to : b.lane.from;
          b.tz = b.lane.fixed;
        } else applyWalkSwing(n, dt);
        if (b.t >= b.stateDur) {
          const r = Math.random();
          if (r < 0.45) startToSit(n);
          else if (r < 0.65) startStand(n);
          else { b.t = 0; b.stateDur = randRange(TUNING.strollMin, TUNING.strollMax); }
        }
        break;
      }
      case 'toSit': {
        if (moveToward(n, dt)) startSit(n);
        else applyWalkSwing(n, dt);
        break;
      }
      case 'sit': {
        applySitPose(n, elapsed);
        if (b.t >= b.stateDur) {
          releaseSitSpot(n);
          n.mode = 'walk';
          n._place = null;
          // Stand up facing the sea, then stroll the nearest lane.
          n.group.rotation.y = 0;
          n.group.position.y = 0;
          startStroll(n);
        }
        break;
      }
      case 'stand': {
        applyStandPose(n, elapsed);
        if (b.t >= b.stateDur) startStroll(n);
        break;
      }
      case 'leave': {
        if (moveToward(n, dt)) goOff(n);
        else applyWalkSwing(n, dt);
        break;
      }
      default:
        break;
    }
    // HARD CLAMP: nobody ever walks into the water (shoreline z 164).
    const p = n.group.position;
    if (p.z > WATER_CLAMP_Z) p.z = WATER_CLAMP_Z;
    if (p.x > 288) p.x = 288;
    if (p.x < -288) p.x = -288;
  }

  // Build the 8 beachgoers (mixed rigs, mixed initial states so the
  // beach is alive from the first frame). Lane indices follow BEACH_LANES:
  // 0 promE1, 1 promE2, 2 promC, 3 promW, 4 sand.
  const INIT = [
    { kind: 'stroll', lane: 1, pos: 40, dir: 1 },   // promE2, at the gap
    { kind: 'stroll', lane: 3, pos: -60, dir: -1 }, // promW
    { kind: 'stroll', lane: 4, pos: -30, dir: 1 },  // sand
    { kind: 'stroll', lane: 4, pos: 55, dir: -1 },  // sand
    { kind: 'sitSand', spot: 1 },   // (-20,155)
    { kind: 'sitBench', spot: 9 },  // bench (56,160) — sitSpots 5..10 are benches
    { kind: 'stand', x: 75, z: 161.2 },
    { kind: 'arrive', x: 27, z: 120 }, // leg x 27 (the boardwalk bench sits on x 25)
  ];
  for (let i = 0; i < BEACHGOER_COUNT; i++) {
    const female = i % 2 === 1;
    const variant = female ? 'female' : pick(['male', 'male', 'beard', 'moustache']);
    let rec = makeSkinnedBeachgoer(variant, female);
    if (!rec) continue; // REMOVE-FIRST (R34): no procedural beachgoer — skip this one until a real skinned human is available.
    const walkStyle = ([2, 5].includes(i % 10)) ? 'walk2' : 'walk';
    const swingAmp = rand(0.9, 1.3);
    const speed = rand(0.9, 1.3); // leisurely beach pace
    Object.assign(rec, {
      mode: 'walk',
      axis: 'x', fixed: 140, from: -85, to: 85, pos: 0, dir: 1,
      speed, _baseSpeed: speed, speedMult: speed / 1.15,
      walkStyle, swingAmp, child: false, activity: null,
      _act: null, _actBaseSpeed: speed, _home: null, _place: null,
      _beach: {
        id: i, state: 'off', t: 0, stateDur: 0,
        visitT: 0, visitTotal: randRange(TUNING.visitMin, TUNING.visitMax),
        lane: null, sitSpot: null, coolT: randRange(0, 30),
        tx: 0, tz: 0, route: null, routeIdx: 0,
        walkPhase: rand(0, Math.PI * 2), pausedPeer: false, headOn: false,
        pauseT: 0, sideT: 0, sideX: 0, sideZ: 0,
      },
    });
    const init = INIT[i];
    const b = rec._beach;
    if (init.kind === 'stroll') {
      const lane = BEACH_LANES[init.lane];
      b.state = 'stroll';
      b.stateDur = randRange(TUNING.strollMin, TUNING.strollMax);
      b.lane = lane;
      rec.axis = 'x'; rec.fixed = lane.fixed; rec.from = lane.from; rec.to = lane.to;
      rec.pos = init.pos; rec.dir = init.dir;
      rec.group.position.set(init.pos, 0, lane.fixed);
      rec.group.rotation.y = init.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      b.tx = init.dir > 0 ? lane.to : lane.from; b.tz = lane.fixed;
    } else if (init.kind === 'sitSand' || init.kind === 'sitBench') {
      const spot = sitSpots[init.spot];
      spot.takenBy = rec;
      b.state = 'sit';
      b.stateDur = randRange(TUNING.sitMin, TUNING.sitMax);
      b.sitSpot = spot;
      rec.mode = 'sit';
      rec.speed = 0;
      rec.group.position.set(spot.x, spot.y, spot.z);
      rec.group.rotation.y = spot.rotY;
      rec._place = { x: spot.x, y: spot.y, z: spot.z, rotY: spot.rotY };
    } else if (init.kind === 'stand') {
      b.state = 'stand';
      b.stateDur = randRange(TUNING.standMin, TUNING.standMax);
      rec.speed = 0;
      rec.axis = 'z'; rec.fixed = init.x; rec.pos = init.z; rec.dir = 1;
      rec.group.position.set(init.x, 0, init.z);
      rec.group.rotation.y = 0;
    } else { // arrive
      b.state = 'arrive';
      setRoute(rec, routeWalk(init.x, init.z, init.x, 140));
      rec.axis = 'z'; rec.fixed = init.x; rec.from = 108; rec.to = 140;
      rec.pos = init.z; rec.dir = 1;
      rec.group.position.set(init.x, 0, init.z);
      rec.group.rotation.y = 0;
    }
    npcs.push(rec);
    group.add(rec.group);
  }

  /* ---------- Per-frame update ---------- */
  // Is n walking toward other's position? (dot of n's movement dir
  // with the direction to other, > 0.5 — on top of each other counts.)
  function movingToward(n, other) {
    const b = n._beach;
    const p = n.group.position, q = other.group.position;
    let mx = b.tx - p.x, mz = b.tz - p.z;
    const ml = Math.hypot(mx, mz);
    if (ml < 0.05) return false;
    mx /= ml; mz /= ml;
    let ox = q.x - p.x, oz = q.z - p.z;
    const ol = Math.hypot(ox, oz);
    if (ol < 0.05) return true;
    ox /= ol; oz /= ol;
    return mx * ox + mz * oz > 0.5;
  }
  function separateBeachgoers() {
    // Light pairwise separation (city separateNPCs owns the 54 city
    // walkers; beachgoers sort themselves out): a walker within 0.8 m
    // of another beachgoer pauses for the frame. Sitters/standers never
    // pause anyone — walkers pause for THEM.
    const walkStates = ['arrive', 'stroll', 'toSit', 'leave'];
    for (const n of beachgoers) { n._beach.pausedPeer = false; n._beach.headOn = false; }
    const act = beachgoers.filter((n) => n._beach.state !== 'off' && n.group.visible);
    for (let i = 0; i < act.length; i++) {
      for (let j = i + 1; j < act.length; j++) {
        const a = act[i], b = act[j];
        const pa = a.group.position, pb = b.group.position;
        const dx = pa.x - pb.x, dz = pa.z - pb.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= 1.6 * 1.6) continue; // beyond the early head-on radius
        const aWalks = walkStates.includes(a._beach.state);
        const bWalks = walkStates.includes(b._beach.state);
        if (d2 < 0.8 * 0.8) {
          if (aWalks && bWalks) {
            // Higher id yields.
            const yielder = a._beach.id > b._beach.id ? a : b;
            const other = yielder === a ? b : a;
            yielder._beach.pausedPeer = true;
            // Head-on (both walking toward each other)? Step aside NOW.
            // The 1.5 s pause would let the other walker pass straight
            // through the yielder — that is how the second harness run
            // hit 0.00 m (an arriver meeting a leaver on leg -25).
            if (movingToward(yielder, other) && movingToward(other, yielder)) {
              yielder._beach.headOn = true;
            }
          } else if (aWalks) {
            a._beach.pausedPeer = true;
          } else if (bWalks) {
            b._beach.pausedPeer = true;
          }
        } else if (d2 < 1.6 * 1.6 && aWalks && bWalks) {
          // Early head-on warning (1.6 m, no pause yet): the higher-id
          // walker steps aside NOW, while there is still time. At 0.8 m
          // the step fires too late — the other walker closes 0.8 m in
          // 0.7 s but the step takes ~0.9 s, so the third harness run
          // still caught a 0.57 m pass on leg -35.
          const yielder = a._beach.id > b._beach.id ? a : b;
          const other = yielder === a ? b : a;
          if (movingToward(yielder, other) && movingToward(other, yielder)) {
            yielder._beach.headOn = true;
          }
        }
      }
    }
  }

  function update(dt, elapsed, input) {
    const darkness = input && typeof input.darkness === 'number' ? input.darkness : 0;
    const px = input && typeof input.playerX === 'number' ? input.playerX
      : (playerPos ? playerPos.x : null);
    const pz = input && typeof input.playerZ === 'number' ? input.playerZ
      : (playerPos ? playerPos.z : null);
    // Lamp bulbs glow at night. Read the bulb materials off the lamp
    // PROPS (not the build-time lampBulbMats list): a lamp swapped in
    // AFTER build via swapPropModel carries its bulb mats on the prop,
    // and the closure list only knows the ones present at build time.
    // (Same material objects either way — the build path pushes the
    // prop's mats into lampBulbMats too.)
    for (const p of props.lamps) {
      for (const m of (p.bulbMats || [])) {
        try { m.emissiveIntensity = 0.15 + darkness * 1.4; } catch (e) { /* cosmetic */ }
      }
    }
    // R28F D5: merged promenade lamp heads follow darkness too
    // (was constant 0xffd9a0 — lit in full daylight).
    lampHeadMat.color.setHex(0x8a7a5c).lerp(_lampLit, darkness);
    // Snack-cart flag waves.
    if (cartFlag) cartFlag.rotation.y = Math.sin(elapsed * 2.2) * 0.35;
    for (const f of animFns) f(dt, elapsed);
    // Day / night population: 8 by day, 2 at night. Checked every 2 s
    // so the beach empties / fills gradually, never by popping.
    targetTimer += dt;
    if (targetTimer >= 2) {
      targetTimer = 0;
      const target = darkness >= 0.5 ? TUNING.nightTarget : TUNING.dayTarget;
      const active = beachgoers.filter((n) => n._beach.state !== 'off');
      if (active.length < target) {
        const sleeper = beachgoers.find((n) => n._beach.state === 'off' && n._beach.coolT <= 0);
        if (sleeper) startArrive(sleeper);
      } else if (active.length > target) {
        const cands = active
          .filter((n) => ['stroll', 'sit', 'stand'].includes(n._beach.state))
          .sort((a, b) => b._beach.visitT - a._beach.visitT);
        if (cands[0]) startLeave(cands[0]);
      }
    }
    separateBeachgoers();
    for (const n of beachgoers) updateBeachgoer(n, dt, elapsed, px, pz);
    pushOutBeachgoers();
  }

  // ROUND 13 (W13): positional separation, run AFTER the movement loop.
  // The pause-only separation lets the non-yielder walk straight through
  // a paused walker (two toSit walkers crossed at 0.10 m in the harness)
  // — a pause stops one walker, it never stops the other one closing in.
  // Push-out enforces the 0.7 m minimum on the sampled positions: both
  // walk -> split the deficit; one walks -> the walker steps out fully.
  // Sitters/standers never move. A push that would land inside a collider
  // (bench, lamp, cart) is skipped — the pause already handles that case.
  function pushOutBeachgoers() {
    // Push to 0.75, not the 0.70 the harness asserts: the clip player
    // (updateNPCClips, run after update) can add a few cm of root motion
    // per frame, and float rounding lands a 0.700 push at 0.6999 — the
    // 5 cm margin keeps the sampled minimum above 0.70.
    const MIN_D = 0.75;
    const walkStates = ['arrive', 'stroll', 'toSit', 'leave'];
    const act = beachgoers.filter((n) => n._beach.state !== 'off' && n.group.visible);
    for (let i = 0; i < act.length; i++) {
      for (let j = i + 1; j < act.length; j++) {
        const a = act[i], b = act[j];
        const pa = a.group.position, pb = b.group.position;
        let dx = pb.x - pa.x, dz = pb.z - pa.z;
        const d = Math.hypot(dx, dz);
        if (d >= MIN_D || d < 1e-6) continue;
        const aWalks = walkStates.includes(a._beach.state);
        const bWalks = walkStates.includes(b._beach.state);
        if (!aWalks && !bWalks) continue;
        dx /= d; dz /= d;
        const deficit = MIN_D - d;
        const tryMove = (n, mx, mz) => {
          const nx = n.group.position.x + mx, nz = n.group.position.z + mz;
          if (pointInRects(nx, nz, colliders, 0.1)) return false;
          n.group.position.x = nx; n.group.position.z = nz;
          return true;
        };
        if (aWalks && bWalks) {
          tryMove(a, -dx * deficit / 2, -dz * deficit / 2);
          tryMove(b, dx * deficit / 2, dz * deficit / 2);
        } else if (aWalks) {
          tryMove(a, -dx * deficit, -dz * deficit);
        } else {
          tryMove(b, dx * deficit, dz * deficit);
        }
      }
    }
  }

  function setPlayerPosition(x, z) {
    if (x === null || x === undefined || z === null || z === undefined) playerPos = null;
    else playerPos = { x, z };
  }
  function getBeachgoerStates() {
    return beachgoers.map((n) => ({
      id: n._beach.id,
      state: n._beach.state,
      mode: n.mode,
      x: Math.round(n.group.position.x * 100) / 100,
      z: Math.round(n.group.position.z * 100) / 100,
      visible: n.group.visible,
      skinned: !!n.skinned,
      rig: n.rigName || n.pendingRig || null,
      clip: n._clipPlayer ? n._clipPlayer.currentClipName : null,
    }));
  }
  function getCounts() {
    const states = {};
    for (const n of beachgoers) {
      states[n._beach.state] = (states[n._beach.state] || 0) + 1;
    }
    return {
      beachgoers: beachgoers.length,
      active: beachgoers.filter((n) => n._beach.state !== 'off').length,
      states,
      benches: props.benches.length,
      lamps: props.lamps.length,
      colliders: colliders.length,
      tris: Math.round(tris),
      meshes: separateMeshes,
    };
  }
  function setTuning(patch) {
    if (patch && typeof patch === 'object') Object.assign(TUNING, patch);
    return { ...TUNING };
  }
  // Upgrade beachgoers to their skinned rigs as the NPC GLBs arrive
  // (same call shape as world.upgradeNPCs; the coordinator calls this
  // next to it in index.html). Clips are re-attached for the new rig
  // (walk + sit + idle) when provided.
  function upgradeBeachgoers(characters, clips) {
    let upgraded = 0;
    for (const n of beachgoers) {
      try {
        if (upgradeNPCToSkinned(n, characters, clips, ctx.makeBlobShadow)) upgraded++;
      } catch (e) { /* one bad NPC never breaks the rest */ }
    }
    if (upgraded > 0 && clips) {
      try { attachBeachgoerClips(beachgoers, clips); } catch (e) { /* optional */ }
    }
    return upgraded;
  }

  return {
    colliders,
    tris: Math.round(tris),
    meshes: { separate: separateMeshes },
    promenade: {
      eastA: PROMENADE.eastA, connector: PROMENADE.connector,
      eastB: PROMENADE.eastB, west: PROMENADE.west, topY: PROMENADE.topY,
      railingZ: PROMENADE.railingZ, laneZ: PROMENADE.laneZ,
    },
    viewpoint: VIEWPOINT,
    props,
    pois: POIS,
    lanes: BEACH_LANES,
    sitSpots,
    npcs,
    beachgoers,
    update,
    setPlayerPosition,
    upgradeBeachgoers,
    getBeachgoerStates,
    getCounts,
    setTuning,
  };
}

/**
 * Attach clips to beachgoers (call AFTER attachNPCClips(world.npcs,
 * clips) in index.html). Every beachgoer gets BOTH its walk clip and
 * its sit clip (+ idle), because one beachgoer cycles between strolling
 * and sitting — attachNPCClips alone only attaches the clip for the
 * mode the NPC is in at boot. Skipped clips (missing from the map)
 * leave the NPC on its procedural pose, like the city crowd.
 * Returns how many beachgoers got a clip player touched.
 */
export function attachBeachgoerClips(npcs, clips) {
  const get = (name) => {
    if (!clips) return null;
    if (typeof clips.get === 'function') return clips.get(name) || null;
    return clips[name] || null;
  };
  let touched = 0;
  for (const n of npcs || []) {
    try {
      if (!n._clipPlayer) continue;
      const p = n._clipPlayer;
      const has = (nm) => (typeof p.hasClip === 'function' ? p.hasClip(nm) : false);
      const walkName = n._walkClipName || 'walk';
      if (!has(walkName)) {
        const c = get(walkName) || get('walk');
        // Skinned: hipsMode 'y' (city-people pattern). Procedural: the
        // plain retarget (no hipsMode), exactly as attachNPCClips does.
        if (c) p.addClip(c, walkName, n.skinned ? { hipsMode: 'y' } : undefined);
      }
      if (!has('sit')) {
        const c = get('sit');
        if (c) {
          if (n.skinned) p.addClip(c, 'sit', { hipsMode: 'y' });
          else p.addClip(c, 'sit', { exclude: ['LeftUpLeg', 'RightUpLeg'] });
        }
      }
      if (!has('idle')) {
        const c = get('idle');
        if (c) p.addClip(c, 'idle', n.skinned ? { hipsMode: 'y' } : undefined);
      }
      touched++;
    } catch (e) { /* one bad NPC never breaks the rest */ }
  }
  return touched;
}
