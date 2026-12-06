/**
 * Grand City Chase — GREEN FOREST / JUNGLE (Round 13, W31)
 * ========================================================
 * Location #12 of 12: a dedicated forest / jungle area on the empty
 * flat south strip, south of the south ring road.
 *
 *   export function buildForest(ctx, tier) { ... }
 *   export async function loadForestHeroes(base) -> { key: scene|null }
 *   export function addForestHeroes(group, templates, tier) -> {...}
 *
 * SITE (probed 2 Dec 2026, /tmp/probe-w31-site*.mjs — 1,426 colliders:
 *   every world builder + R13 river/farm/rail/airstrip/traffic):
 *   FOREST_RECT x 20..190, z 320..415 (170 x 95 m), terrainHeight 0,
 *   ZERO existing colliders, ZERO roads, 98 m clear of the nearest
 *   district (Stadium (280,280) r55), clear of the river (x -236..-224),
 *   the farm (x 156..194, z -235..-205), Grand Peak (x 312..425,
 *   z -290..-227) and both rail lines (train x -410, metro z -410).
 *   Entrance path runs north off the south ring road (z 295..305) at
 *   x 103..107. REJECTED alternatives (see notes): SE-central B3
 *   (only ~120x100 clear, sea AABB + scattered lamps), east strip G1
 *   (0 colliders but only 95 m wide, touches Port's nominal circle),
 *   SW-central A1 (sea band + bazaar hall), north strip F (metro
 *   pillars at z -410 + river source pond).
 *
 * WHAT'S IN IT
 *   - Forest floor (mottled moss-green canvas pad) + dirt trails:
 *     main NS trail x=105 (z 320..408), EW loop trail z=368
 *     (x 40..170), spur trail clearing -> pond.
 *   - Clearing at (105,368) r 11 m with log seats + a royal-palm
 *     emergent; small pond at (152,394) with reeds + boulders.
 *   - Dense procedural jungle broadleaf trees (NEW shape, not the
 *     city street-tree puff: taller trunks, wider 3-tier flattened
 *     canopies, buttress roots, hanging vines, PBR bark + leaves,
 *     P4 shader wind sway) + shrub understory + a procedural
 *     bamboo grove (SW corner) + fern tufts.
 *   - REAL downloaded jungle trees (Vinish.dev, CC BY 4.0 — see
 *     FOREST_GLB_FILES for the per-file credit lines): coconut palm,
 *     royal palm, banana plant, tree fern, screw pine, golden cane
 *     palm, bottle palm, cycad, monstera, mossy boulders, fallen log,
 *     bamboo clump. All 12 visually verified by Cycles render
 *     (render-delivered.py, /tmp/w31-renders/); all <= 25k tris as
 *     delivered, so NO decimation was needed. They load LAZILY
 *     (loadForestHeroes, fleet pattern): a failed / offline load
 *     resolves null per file and the procedural forest still stands.
 *   - Sway: procedural trees use the P4 vertex-shader wind (same
 *     formula as city-nature.js); GLB heroes rock — palms-pack
 *     models have separate Crown/Fronds/Leaves nodes (rocked),
 *     jungle-pack single-mesh models rock whole (tiny rotation,
 *     pivot at the ground origin). No downloaded tree has bones or
 *     animation clips (verified: 0 anims / 0 skins in every GLB).
 *   - Signs (lightbox style, EN + UR): GREEN FOREST / سبز جنگل gate
 *     sign, FOREST TRAIL / جنگل کا راستہ, POND / تالاب.
 *   - NPCs: 2 trail walker paths (exported for city-people.js) + 2
 *     sitters on the clearing logs + 2 trail-walker spots
 *     (FOREST_NPC_SPOTS, terrain spot shape).
 *
 * QUALITY TIERS (never remove content for size — scale counts only):
 *   high:   full hero set, tree step 9 m, 120 shrubs
 *   medium: heroes minus screw-pine / golden-cane / bamboo-GLB /
 *           1 monstera / 1 log, tree step 11 m, 70 shrubs
 *   low:    entrance heroes only (coconut x2 + bottle + 1 log),
 *           tree step 14 m, 36 shrubs, sway off (P4 pattern)
 *
 * @param {object} ctx — frozen coordinator context (CITY-PLAN.md §4)
 * @param {string} tier — 'high' | 'medium' | 'low' (default 'high')
 * @returns {{ forest, colliders, tris, counts, update,
 *             setAnimationEnabled, wind, loadHeroes, addHeroes }}
 */
import { leavesPBR, barkTrunkTextures, canvasTexture, signTexture } from './city-shared.js';
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)

export const FOREST = {
  name: 'GREEN FOREST',
  nameUr: 'سبز جنگل',
  center: [105, 367],
  spawn: [105, 326],
  rect: { minX: 20, maxX: 190, minZ: 320, maxZ: 415 },
  entrance: { x: 105, z: 318.5 },
  clearing: { x: 105, z: 368, r: 11 },
  pond: { x: 152, z: 394, rx: 7, rz: 5 },
  trails: {
    main: { x: 105, z0: 320, z1: 408, w: 3 },
    loop: { z: 368, x0: 40, x1: 170, w: 3 },
    spur: { x0: 105, z0: 368, x1: 145, z1: 391, w: 2.5 },
  },
};
export const FOREST_RECT = FOREST.rect;

/* ---- Downloaded heroes: verified on their own pages, 2 Dec 2026 ----
   Vinish jungle pack: https://vinish.dev/free-3d-models/jungle
   Vinish palms pack:  https://vinish.dev/free-3d-models/palms
   Licence CC BY 4.0, no login; credit line is also embedded in each
   GLB's asset.copyright field (verified by parsing the files).
   Tris / sizes measured with Blender inspect-fast.py (three.js coords:
   size = [X, height, depth], minY = ground offset). All <= 25k tris
   as delivered — NO decimation applied. `placed` = High-tier count. */
export const FOREST_GLB_FILES = [
  { key: 'coconut', file: 'assets/trees/vinish-jungle-coconut-palm.glb', name: 'Coconut Palm', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Coconut Palm" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 6884, bytes: 506464, size: [6.926, 9.341, 6.572], minY: 0, nodes: ['Coconut_Palm'], sway: 'whole-rock', placedHigh: 2 },
  { key: 'royal', file: 'assets/trees/vinish-palms-royal-palm.glb', name: 'Royal Palm', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Royal Palm" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 3384, bytes: 199484, size: [6.527, 16.95, 6.731], minY: 0, nodes: ['RoyalPalm', 'Crown', 'Trunk'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'banana', file: 'assets/trees/vinish-jungle-banana-plant.glb', name: 'Banana Plant', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Banana Plant" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 6817, bytes: 363412, size: [4.277, 4.116, 4.234], minY: 0, nodes: ['Banana_Plant'], sway: 'whole-rock', placedHigh: 1 },
  { key: 'treefern', file: 'assets/trees/vinish-palms-tree-fern.glb', name: 'Tree Fern', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Tree Fern" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 5496, bytes: 373220, size: [5.561, 5.584, 5.307], minY: 0, nodes: ['TreeFern', 'Fronds', 'Trunk'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'screwpine', file: 'assets/trees/vinish-palms-screw-pine.glb', name: 'Screw Pine', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Screw Pine" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 7995, bytes: 330716, size: [4.938, 7.109, 5.381], minY: 0, nodes: ['ScrewPine', 'Fruit', 'Leaves', 'Trunk'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'goldencane', file: 'assets/trees/vinish-palms-golden-cane-palm.glb', name: 'Golden Cane Palm', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Golden Cane Palm" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 8575, bytes: 366440, size: [4.23, 4.845, 3.978], minY: 0, nodes: ['GoldenCanePalm', 'Fronds', 'Stems'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'bottle', file: 'assets/trees/vinish-palms-bottle-palm.glb', name: 'Bottle Palm', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Bottle Palm" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 1488, bytes: 142344, size: [4.687, 5.708, 4.992], minY: 0, nodes: ['BottlePalm', 'Crown', 'Trunk'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'cycad', file: 'assets/trees/vinish-palms-cycad.glb', name: 'Cycad', source: 'https://vinish.dev/free-3d-models/palms', licence: 'CC BY 4.0', credit: '"Cycad" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 3304, bytes: 167404, size: [3.32, 2.202, 3.202], minY: 0, nodes: ['Cycad', 'Leaves', 'Trunk'], sway: 'crown-rock', placedHigh: 1 },
  { key: 'monstera', file: 'assets/trees/vinish-jungle-monstera.glb', name: 'Monstera', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Monstera" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 4581, bytes: 214892, size: [2.274, 0.965, 2.231], minY: -0.04, nodes: ['Monstera'], sway: 'whole-rock', placedHigh: 2 },
  { key: 'boulders', file: 'assets/trees/vinish-jungle-mossy-boulders.glb', name: 'Mossy Boulders', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Mossy Boulders" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 7416, bytes: 635996, size: [3.414, 1.219, 2.887], minY: -0.02, nodes: ['Mossy_Boulders'], sway: 'none', placedHigh: 1 },
  { key: 'log', file: 'assets/trees/vinish-jungle-fallen-log.glb', name: 'Fallen Log', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Fallen Log" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 2410, bytes: 456600, size: [1.099, 0.741, 4.653], minY: 0.002, nodes: ['Fallen_Log'], sway: 'none', placedHigh: 2 },
  { key: 'bamboo', file: 'assets/trees/vinish-jungle-bamboo-clump.glb', name: 'Bamboo Clump', source: 'https://vinish.dev/free-3d-models/jungle', licence: 'CC BY 4.0', credit: '"Bamboo Clump" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0', tris: 15534, bytes: 669924, size: [2.58, 7.828, 3.281], minY: -0.075, nodes: ['Bamboo_Clump'], sway: 'whole-rock', placedHigh: 1 },
];

/* Hero placements: [key, x, z, rotY, scale, trunkHalfX, trunkHalfZ]
   (trunkHalf 0 = soft plant, no collider). All inside FOREST_RECT,
   all >= 3 m off every trail centreline except the two entrance
   palms (flanking the path, 5 m off centreline) and the clearing
   pieces (clearing is open ground, trails cross it by design).
   Log long axis is the model's Z (4.65 m); rotY turns it across the
   sitting direction. Bamboo GLB stands at the pond's west bank. */
export const FOREST_HERO_PLACEMENTS = [
  ['coconut', 100, 322, 0.4, 1, 0.6, 0.6],
  ['coconut', 110, 322, 2.4, 1, 0.6, 0.6],
  ['bottle', 97, 330, 1.2, 1, 0.7, 0.7],
  ['cycad', 113, 335, 0.0, 1, 0.6, 0.6],
  ['royal', 98, 357, 0.8, 1, 0.6, 0.6],
  ['banana', 98, 360, 2.0, 1, 0.8, 0.8],
  ['goldencane', 114, 362, 0.5, 1, 0.8, 0.8],
  ['treefern', 100, 380, 1.8, 1, 0.6, 0.6],
  ['screwpine', 148, 384, 0.3, 1, 0.7, 0.7],
  ['monstera', 108, 372, 0.9, 1, 0, 0],
  ['monstera', 100, 376, 2.2, 1, 0, 0],
  ['boulders', 162, 398, 0.7, 1, 1.6, 1.4],
  ['log', 99, 362, 0.35, 1, 1.32, 2.38],
  ['log', 112, 360, 0.35, 1, 1.32, 2.38],
  ['bamboo', 143, 400, 0.9, 1, 1.2, 1.2],
];
/* Medium drops the heavy / duplicate heroes; Low keeps the entrance. */
const HERO_TIER_DROP = {
  high: [],
  medium: ['screwpine', 'goldencane', 'bamboo'],
  low: ['screwpine', 'goldencane', 'bamboo', 'royal', 'banana', 'treefern', 'cycad', 'monstera', 'boulders'],
};

/* NPC spots [x, z, y, rotY, role] (terrain spot shape) + walker paths
   [axis, fixed, from, to] (city-people.js WALKER_PATHS shape). The two
   sitters sit on the clearing logs; the walkers stay on the trails. */
export const FOREST_NPC_SPOTS = [
  [105, 340, 0, 0, 'trail-walker'],
  [105, 390, 0, Math.PI, 'trail-walker'],
  [60, 368, 0, Math.PI / 2, 'trail-walker'],
  [150, 368, 0, -Math.PI / 2, 'trail-walker'],
  [99, 362, 0, 0.35, 'sitter'],
  [112, 360, 0, 0.35, 'sitter'],
];
export const FOREST_WALKER_PATHS = [
  ['z', 105, 324, 406],
  ['x', 368, 44, 166],
];

const TIERS = {
  high: { treeStep: 9, shrubs: 120, bambooClusters: 3 },
  medium: { treeStep: 11, shrubs: 70, bambooClusters: 2 },
  low: { treeStep: 14, shrubs: 36, bambooClusters: 1 },
};

/* ---------------- Lazy GLB loading (fleet pattern) ---------------- */
const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _heroCache = new Map();
const _heroLoading = new Map();

export async function loadForestHeroes(base = '') {
  const out = {};
  for (const entry of FOREST_GLB_FILES) {
    if (_heroCache.has(entry.key)) { out[entry.key] = _heroCache.get(entry.key); continue; }
    if (_heroLoading.has(entry.key)) { out[entry.key] = await _heroLoading.get(entry.key); continue; }
    const job = (async () => {
      try {
        const gltf = await _loader.loadAsync(base + entry.file);
        const scene = gltf.scene || null;
        if (scene) {
          scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        }
        _heroCache.set(entry.key, scene);
        return scene;
      } catch (e) {
        console.warn('[forest] FAILED to load', entry.file, e && e.message);
        _heroCache.set(entry.key, null);
        return null;
      } finally { _heroLoading.delete(entry.key); }
    })();
    _heroLoading.set(entry.key, job);
    out[entry.key] = await job;
  }
  return out;
}

/* Place hero clones into `group` (or any Object3D). `templates` is the
   map from loadForestHeroes — or fake groups in the harness. Returns
   { placed, tris, colliders, rockers } where rockers is the list the
   module's update() rocks for sway. Colliders are AABBs the coordinator
   merges into world.colliders. A null template is skipped (offline). */
export function addForestHeroes(group, templates, tier = 'high') {
  const t = TIERS[tier] ? tier : 'high';
  const drop = new Set(HERO_TIER_DROP[t] || []);
  const placed = [];
  const colliders = [];
  const rockers = [];
  let tris = 0;
  const seenPerKey = {};
  for (const [key, x, z, rotY, scale, hx, hz] of FOREST_HERO_PLACEMENTS) {
    if (drop.has(key)) continue;
    if (t === 'low' && key === 'log' && (seenPerKey[key] || 0) >= 1) continue;
    if (t === 'medium' && key === 'log' && (seenPerKey[key] || 0) >= 1) continue;
    if (t === 'medium' && key === 'monstera' && (seenPerKey[key] || 0) >= 1) continue;
    const entry = FOREST_GLB_FILES.find((e) => e.key === key);
    const template = templates && templates[key];
    if (!template) continue; // offline / not loaded yet — forest stands without it
    const clone = template.clone(true);
    clone.position.set(x, (entry.minY < 0 ? -entry.minY : 0) + 0, z);
    clone.rotation.y = rotY;
    clone.scale.setScalar(scale);
    group.add(clone);
    seenPerKey[key] = (seenPerKey[key] || 0) + 1;
    placed.push({ key, x, z, rotY, scale, hx, hz });
    tris += entry.tris;
    if (hx > 0 && hz > 0) {
      colliders.push({
        minX: Math.round((x - hx) * 100) / 100, maxX: Math.round((x + hx) * 100) / 100,
        minZ: Math.round((z - hz) * 100) / 100, maxZ: Math.round((z + hz) * 100) / 100,
      });
    }
    // Sway rockers: crown-node models rock the crown (pivot at the
    // trunk top is approximated by rocking the node itself — the node
    // origin is the trunk base, so the rock is tiny, +/-0.008 rad);
    // single-mesh models rock whole, +/-0.006 rad.
    if (entry.sway === 'crown-rock') {
      const crown = clone.getObjectByName('Crown') || clone.getObjectByName('Fronds') ||
        clone.getObjectByName('Leaves');
      if (crown) rockers.push({ obj: crown, amp: 0.008, speed: 1.3, phase: x * 0.05 + z * 0.07, baseZ: crown.rotation.z });
    } else if (entry.sway === 'whole-rock') {
      rockers.push({ obj: clone, amp: 0.006, speed: 1.1, phase: x * 0.05 + z * 0.07, baseZ: clone.rotation.z });
    }
  }
  return { placed, tris, colliders, rockers };
}

export function buildForest(ctx, tier = 'high') {
  const { THREE, group, rand, pick, bucketAdd, xform, place, boxGeo } = ctx;
  const M = ctx.mats;
  const tierName = TIERS[tier] ? tier : 'high';
  const t = TIERS[tierName];
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  let tris = 0;
  const colliders = [];
  const signs = [];
  const treeList = [];
  const counts = { trees: 0, shrubs: 0, bambooCanes: 0, vines: 0, ferns: 0, heroes: 0 };
  function addCollider(cx, cz, hx, hz) {
    colliders.push({
      minX: Math.round((cx - hx) * 100) / 100, maxX: Math.round((cx + hx) * 100) / 100,
      minZ: Math.round((cz - hz) * 100) / 100, maxZ: Math.round((cz + hz) * 100) / 100,
    });
  }
  function addTris(geo) { tris += triOf(geo); }
  function add(mat, geo, matrix, opts = {}) { addTris(geo); bucketAdd(mat, geo, matrix, opts); }

  /* ---------- Materials (own instances; PBR leaf/bark sets) ---------- */
  const _leaves = leavesPBR();
  const _bark = barkTrunkTextures();
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2f6b2a, roughness: 0.9, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.3 });
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x3f7d33, roughness: 0.9, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.3 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x5a9a3f, roughness: 0.9, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.3 });
  const leafDeep = new THREE.MeshStandardMaterial({ color: 0x245c26, roughness: 0.9, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.3 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: _bark.map, normalMap: _bark.normalMap, roughnessMap: _bark.roughnessMap, roughness: 1.0, envMapIntensity: 0.3 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x7fae4a, roughness: 0.85 });
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x3a6b2f, roughness: 1 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x5a7d3a, roughness: 1 });
  const floorTex = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#3d5c2a'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const c = pick(['#2f4a20', '#4a6b32', '#557a38', '#334d24', '#6b7d3f']);
      g.fillStyle = c; g.globalAlpha = rand(0.25, 0.7);
      const s = rand(2, 9);
      g.fillRect(rand(0, 512), rand(0, 512), s, s);
    }
    g.globalAlpha = 1;
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(9, 5);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1, envMapIntensity: 0.25 });
  const dirtTex = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#6b4f2e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = pick(['#54401f', '#7a5e3a', '#5d4527', '#8a6b45']);
      g.globalAlpha = rand(0.3, 0.7);
      g.fillRect(rand(0, 256), rand(0, 256), rand(2, 7), rand(2, 7));
    }
    g.globalAlpha = 0.5; g.fillStyle = '#4a3519';
    for (let i = 0; i < 8; i++) g.fillRect(rand(0, 256), 0, rand(2, 4), 256); // ruts along the strip
    g.globalAlpha = 1;
  });
  dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping;
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1, envMapIntensity: 0.25 });

  /* ---------- P4 wind sway (same formula as city-nature.js) ---------- */
  const windTime = { value: 0 };
  const windAmp = { value: 1 };
  let swayEnabled = true;
  function addWindSway(mat, amp) {
    mat.userData.windSway = amp;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTime;
      shader.uniforms.uWindAmp = windAmp;
      shader.uniforms.uWindLeafAmp = { value: amp };
      shader.vertexShader =
        'uniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindLeafAmp;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          {
            float swayH = smoothstep(0.0, 5.0, position.y);
            float swayPh = position.x * 0.05 + position.z * 0.07;
            float swayAmt = sin(uWindTime * 1.1 + swayPh) * uWindLeafAmp * swayH * uWindAmp;
            transformed.x += swayAmt;
            transformed.z += swayAmt * 0.6;
          }`
        );
    };
    mat.customProgramCacheKey = () => 'gcc-wind-sway';
  }
  addWindSway(leafDark, 0.09);
  addWindSway(leafMid, 0.09);
  addWindSway(leafLight, 0.09);
  addWindSway(leafDeep, 0.09);
  addWindSway(trunkMat, 0.02);
  addWindSway(bambooMat, 0.12);

  /* ---------- Forest floor + trails (separate meshes, not buckets) ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(170, 95), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(105, 0.02, 367.5);
  floor.receiveShadow = true;
  group.add(floor);
  tris += 2;
  function trailStrip(cx, cz, w, len, rotY, repX, repY) {
    const tex = dirtTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(repX, repY);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1, envMapIntensity: 0.25 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY;
    m.position.set(cx, 0.035, cz);
    m.receiveShadow = true;
    group.add(m);
    tris += 2;
  }
  trailStrip(105, 364, 3, 88, 0, 1, 22); // main NS trail
  trailStrip(105, 368, 3, 130, Math.PI / 2, 1, 32); // EW loop trail
  { // spur trail clearing -> pond bank (diagonal; ends at the bank, x=145)
    const dx = 145 - 105, dz = 391 - 368;
    const len = Math.hypot(dx, dz);
    // Plane length axis is local Y; after rotX(-90) + rotZ(theta) it
    // points (-sin theta, 0, -cos theta) — theta = atan2(-dx, -dz)
    // aims it along (dx, dz).
    trailStrip((105 + 148) / 2, (368 + 392) / 2, 2.5, len, Math.atan2(-dx, -dz), 1, Math.round(len / 4));
  }
  // Entrance path: south ring road (z ~306) -> gate (z 318.5).
  trailStrip(105, 312, 4, 13, 0, 1, 3);

  /* ---------- Pond (own water disc + mud bank + reeds) ---------- */
  const waterTex = ctx.tex.waterTexture();
  const pondBank = new THREE.Mesh(new THREE.CircleGeometry(1, 24),
    new THREE.MeshStandardMaterial({ color: 0x4a3519, roughness: 1 }));
  pondBank.rotation.x = -Math.PI / 2;
  pondBank.position.set(152, 0.03, 394);
  pondBank.scale.set(8.2, 6.2, 1);
  group.add(pondBank);
  tris += 22;
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 24),
    new THREE.MeshStandardMaterial({ map: waterTex, color: 0x2f7fb8, transparent: true, opacity: 0.92, roughness: 0.15, metalness: 0.35 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(152, 0.05, 394);
  pond.scale.set(7, 5, 1);
  group.add(pond);
  tris += 22;
  addCollider(152, 394, 7, 5); // pond water blocks walking in (sea/river pattern)
  const reedGeo = new THREE.ConeGeometry(0.09, 1.6, 5);
  for (let i = 0; i < 14; i++) {
    const a = rand(0, Math.PI * 2);
    const rx = 7.6, rz = 5.6;
    const px = 152 + Math.cos(a) * rx * rand(0.92, 1.05);
    const pz = 394 + Math.sin(a) * rz * rand(0.92, 1.05);
    if (Math.abs(px - 145) < 2.5 && pz > 388) continue; // keep the spur-trail mouth open
    add(reedMat, reedGeo, xform(px, 0.8, pz, rand(0, Math.PI * 2), 1, rand(0.8, 1.2), 1, rand(-0.12, 0.12), 0));
  }

  /* ---------- Jungle broadleaf trees (procedural, NOT puffs) ----------
     Taller trunks (3.5-5.5 m), 3 flattened canopy tiers + side puffs,
     buttress roots, 1-2 hanging vines, per-tree lean / squash / tint.
     Canopy radius up to ~3.2 m; trunks get colliders. */
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 4.2, 8);
  const flareGeo = new THREE.ConeGeometry(0.55, 0.7, 8);
  const tierGeo = new THREE.IcosahedronGeometry(1.9, 0); // non-indexed!
  const puffGeo = new THREE.IcosahedronGeometry(1.2, 0); // non-indexed!
  const shrubGeo = new THREE.IcosahedronGeometry(0.9, 0); // non-indexed!
  const vineGeo = new THREE.CylinderGeometry(0.035, 0.05, 2.6, 5);
  const leafSets = { dark: [leafDeep, leafDark], mid: [leafMid, leafDark], light: [leafLight, leafMid] };
  function distToSpur(x, z) {
    const ax = 105, az = 368, bx = 145, bz = 391;
    const dx = bx - ax, dz = bz - az;
    const tt = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (ax + tt * dx), z - (az + tt * dz));
  }
  function clearOfTrails(x, z, margin) {
    if (Math.abs(x - 105) < 1.5 + margin) return false; // main NS trail
    if (Math.abs(z - 368) < 1.5 + margin) return false; // EW loop trail
    if (distToSpur(x, z) < 1.25 + margin) return false; // spur trail
    const dc = Math.hypot(x - 105, z - 368);
    if (dc < 11 + margin) return false; // clearing
    const pe = ((x - 152) / 9) ** 2 + ((z - 394) / 7) ** 2;
    if (pe < 1.15) return false; // pond + bank
    if (x >= 100 && x <= 110 && z >= 320 && z <= 332) return false; // entrance sightline
    return true;
  }
  function addJungleTree(x, z) {
    const species = pick(['emergent', 'mid', 'slender']);
    const s = species === 'emergent' ? rand(1.15, 1.4) : species === 'slender' ? rand(0.9, 1.1) : rand(1.0, 1.25);
    const gry = rand(0, Math.PI * 2);
    const leanRx = rand(-0.05, 0.05), leanRz = rand(-0.05, 0.05);
    const trunkH = species === 'emergent' ? 5.2 : species === 'slender' ? 4.6 : 4.0;
    const sy = trunkH / 4.2;
    add(trunkMat, trunkGeo, place(x, z, gry, s, 0, 2.1 * sy, 0, 0, 1, sy, 1, leanRx, leanRz), { castShadow: true });
    add(trunkMat, flareGeo, place(x, z, gry, s, 0, 0.3, 0, 0, 1, 1, 1, leanRx, leanRz), { castShadow: true });
    // Buttress roots: 3 angled boxes fanning from the trunk base.
    for (let i = 0; i < 3; i++) {
      const a = gry + (i / 3) * Math.PI * 2;
      add(trunkMat, boxGeo, place(x, z, gry, s, Math.cos(a) * 0.55, 0.55, Math.sin(a) * 0.55, a, 1, 1, 0.5, -0.5, 0), { castShadow: true });
    }
    // Branches into the canopy.
    add(trunkMat, boxGeo, place(x, z, gry, s, 0.6, trunkH - 0.4, 0, 0, 1.3, 0.1, 0.1, leanRx, leanRz + 0.5), { castShadow: true });
    add(trunkMat, boxGeo, place(x, z, gry, s, -0.6, trunkH - 0.2, 0.2, 0, 1.2, 0.1, 0.1, leanRx, leanRz - 0.45), { castShadow: true });
    const lm = species === 'emergent' ? leafSets.light : species === 'slender' ? leafSets.mid : leafSets.dark;
    const lmTop = leafSets.light;
    const cy = trunkH + 0.6;
    const wide = species === 'slender' ? 0.8 : species === 'emergent' ? 1.35 : 1.1;
    add(pick(lm), tierGeo, place(x, z, gry, s, 0, cy, 0, 0, wide, 0.42, wide, leanRx, leanRz), { castShadow: true });
    add(pick(lm), tierGeo, place(x, z, gry, s, 0.3, cy + 0.9, -0.2, 0, wide * 0.85, 0.45, wide * 0.85, leanRx, leanRz), { castShadow: true });
    add(pick(lmTop), tierGeo, place(x, z, gry, s, -0.2, cy + 1.7, 0.2, 0, wide * 0.6, 0.45, wide * 0.6, leanRx, leanRz), { castShadow: true });
    add(pick(lm), puffGeo, place(x, z, gry, s, 1.4 * wide, cy + 0.4, -0.6, 0, 0.55, 0.45, 0.55, leanRx, leanRz), { castShadow: true });
    add(pick(lm), puffGeo, place(x, z, gry, s, -1.3 * wide, cy + 0.5, 0.6, 0, 0.5, 0.42, 0.5, leanRx, leanRz), { castShadow: true });
    // Hanging vines on ~1 in 3 trees.
    if (rand(0, 1) < 0.35) {
      const vx = rand(-1.2, 1.2), vz = rand(-1.2, 1.2);
      add(vineMat, vineGeo, place(x, z, gry, s, vx, cy - 0.6, vz, 0, 1, rand(0.9, 1.3), 1, rand(-0.08, 0.08), 0), { castShadow: false });
      counts.vines++;
    }
    if (rand(0, 1) < 0.3) {
      const vx = rand(-1.2, 1.2), vz = rand(-1.2, 1.2);
      add(vineMat, vineGeo, place(x, z, gry, s, vx, cy - 0.8, vz, 0, 1, rand(0.8, 1.1), 1, rand(-0.08, 0.08), 0), { castShadow: false });
      counts.vines++;
    }
    addCollider(x, z, 0.5, 0.5);
    counts.trees++;
    treeList.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, species, s: Math.round(s * 100) / 100 });
  }
  const step = t.treeStep;
  for (let gx = 24; gx <= 186; gx += step) {
    for (let gz = 324; gz <= 411; gz += step) {
      const x = gx + rand(-2.5, 2.5);
      const z = gz + rand(-2.5, 2.5);
      if (x < 23 || x > 187 || z < 323 || z > 412) continue;
      if (!clearOfTrails(x, z, 1.7)) continue;
      let nearHero = false;
      for (const [k, hx, hz] of FOREST_HERO_PLACEMENTS) {
        if (k === 'monstera') continue;
        if (Math.hypot(x - hx, z - hz) < 3.2) { nearHero = true; break; }
      }
      if (nearHero) continue;
      addJungleTree(x, z);
    }
  }

  /* ---------- Understory shrubs + fern tufts ---------- */
  for (let i = 0; i < t.shrubs; i++) {
    const x = rand(24, 186), z = rand(324, 411);
    if (!clearOfTrails(x, z, 0.8)) continue;
    const s = rand(0.7, 1.4);
    add(pick([leafDeep, leafDark, leafMid]), shrubGeo,
      xform(x, 0.55 * s, z, rand(0, Math.PI * 2), s * rand(0.9, 1.2), s * rand(0.5, 0.75), s * rand(0.9, 1.2)), { castShadow: true });
    counts.shrubs++;
  }
  for (let i = 0; i < 40; i++) { // fern tufts: 3 crossed flat puffs
    const x = rand(24, 186), z = rand(324, 411);
    if (!clearOfTrails(x, z, 0.8)) continue;
    const s = rand(0.6, 1.0);
    for (let k = 0; k < 3; k++) {
      add(leafDeep, puffGeo, xform(x, 0.35 * s, z, (k / 3) * Math.PI, s * 0.9, s * 0.28, s * 0.45), { castShadow: false });
    }
    counts.ferns++;
  }

  /* ---------- Procedural bamboo grove (SW corner, off the trails) ---------- */
  const caneGeo = new THREE.CylinderGeometry(0.09, 0.11, 7, 6);
  const caneTopGeo = new THREE.IcosahedronGeometry(0.7, 0); // non-indexed!
  const bambooClusters = [[62, 392], [70, 398], [55, 400]].slice(0, t.bambooClusters);
  for (const [bcx, bcz] of bambooClusters) {
    for (let i = 0; i < 12; i++) {
      const a = rand(0, Math.PI * 2), r = rand(0, 2.2);
      const x = bcx + Math.cos(a) * r, z = bcz + Math.sin(a) * r;
      const h = rand(5.5, 7.5);
      add(bambooMat, caneGeo, xform(x, h / 2, z, rand(0, Math.PI * 2), 1, h / 7, 1, rand(-0.06, 0.06), rand(-0.06, 0.06)), { castShadow: true });
      add(leafLight, caneTopGeo, xform(x, h + 0.2, z, rand(0, Math.PI * 2), 1.1, 0.5, 1.1), { castShadow: true });
      counts.bambooCanes++;
    }
    addCollider(bcx, bcz, 1.6, 1.6); // dense cane clump blocks walking through
  }

  /* ---------- Entrance gate (log posts + beam) + signs ---------- */
  const postGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.6, 8);
  add(woodMat, postGeo, xform(100.5, 1.8, 318.5), { castShadow: true });
  add(woodMat, postGeo, xform(109.5, 1.8, 318.5), { castShadow: true });
  add(woodMat, new THREE.CylinderGeometry(0.22, 0.22, 9.6, 8),
    xform(105, 3.5, 318.5, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
  addCollider(100.5, 318.5, 0.3, 0.3);
  addCollider(109.5, 318.5, 0.3, 0.3);
  function addLightboxSign(text, color, x, y, z, rotY, w, subText) {
    const mat = new THREE.MeshBasicMaterial({
      map: signTexture(text, color, subText, 'lightbox'), transparent: true,
      side: THREE.FrontSide, toneMapped: false,
    });
    const h = (w * 192) / 512;
    const gA = new THREE.PlaneGeometry(w, h);
    const mA = new THREE.Mesh(gA, mat);
    mA.position.set(x, y, z);
    mA.rotation.y = rotY;
    group.add(mA);
    const gB = new THREE.PlaneGeometry(w, h);
    gB.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
    const mB = new THREE.Mesh(gB, mat);
    mB.position.set(x, y, z - 0.02 * Math.cos(rotY));
    mB.rotation.y = rotY;
    group.add(mB);
    tris += 4;
    signs.push({ text, color, x, y, z, rotY, w, subText });
  }
  addLightboxSign('GREEN FOREST', '#2fae4e', 105, 2.45, 318.5, Math.PI, 5.5, 'سبز جنگل');
  addLightboxSign('FOREST TRAIL', '#2fae4e', 105, 2.35, 330, Math.PI, 3.4, 'جنگل کا راستہ');
  addLightboxSign('POND', '#00b8c9', 146, 2.0, 390, -2.36, 2.4, 'تالاب');

  /* ---------- Hero rockers (filled by addHeroes) + update ---------- */
  const heroRockers = [];
  function updateForest(dt, elapsed) {
    windTime.value = elapsed || 0;
    if (waterTex) { waterTex.offset.y = ((elapsed || 0) * 0.01) % 1; }
    if (swayEnabled) {
      for (const r of heroRockers) {
        r.obj.rotation.z = (r.baseZ || 0) + Math.sin((elapsed || 0) * r.speed + r.phase) * r.amp;
      }
    }
  }
  function setForestSwayEnabled(on) {
    swayEnabled = !!on;
    windAmp.value = swayEnabled ? 1 : 0;
    if (!swayEnabled) for (const r of heroRockers) r.obj.rotation.z = r.baseZ || 0;
  }
  function addHeroes(templates, heroTier = tierName) {
    const res = addForestHeroes(group, templates, heroTier);
    counts.heroes = res.placed.length;
    colliders.push(...res.colliders);
    heroRockers.push(...res.rockers);
    tris += res.tris;
    return res;
  }

  const forest = {
    name: FOREST.name, nameUr: FOREST.nameUr,
    center: FOREST.center, spawn: FOREST.spawn, rect: FOREST.rect,
    entrance: FOREST.entrance, clearing: FOREST.clearing, pond: FOREST.pond,
    trails: FOREST.trails, signs, npcSpots: FOREST_NPC_SPOTS,
    walkerPaths: FOREST_WALKER_PATHS, tier: tierName, trees: treeList,
  };
  return {
    forest, colliders,
    get tris() { return tris; }, // live: addHeroes() adds hero tris later
    counts,
    update: updateForest, setAnimationEnabled: setForestSwayEnabled,
    wind: { time: windTime, amp: windAmp, enabled: () => swayEnabled },
    swayMaterials: [leafDark, leafMid, leafLight, leafDeep, trunkMat, bambooMat]
      .map((mat) => ({ mat, amp: mat.userData.windSway })),
    loadHeroes: loadForestHeroes, addHeroes,
  };
}
