// ============================================================================
// Grand City Chase — modules/skinned.js (ROUND 7 — real human characters)
// ----------------------------------------------------------------------------
// The procedural box/sphere characters (modules/characters.js) read as
// robots — the owner said so, and the live check proved it. Round 7
// replaces them with real Mixamo humans: Remy (young man, short hair,
// black t-shirt, grey shorts) as Arslan, Claire (long dark ponytail,
// red dress, black leggings) as Sara. Both were downloaded from Mixamo
// (FBX Binary, T-pose), converted FBX -> GLB in Blender 4.0.2 with
// textures (convert-fbx-to-glb-blender.py), then texture-optimised
// (optimize-character-glb.py: >1024px -> 1024, opaque -> JPEG q85).
//
// FILES (assets/characters/ — measured 4 Dec 2026):
//   arslan-opt.glb  5,324,312 B  35,196 tris — PLAYER Arslan (full res)
//   sara-opt.glb    4,327,204 B  54,961 tris — PLAYER Sara (full res, Megan — replaced Claire R11)
//   danish-opt.glb  4,454,956 B  56,258 tris — PLAYER Danish (full res, Adam)
//   ayesha-opt.glb  3,951,524 B  52,126 tris — PLAYER Ayesha (full res, Jody)
//   arslan-npc.glb  4,326,872 B   7,035 tris — NPC Arslan (decimated 0.2)
//   sara-npc.glb    2,571,932 B   6,918 tris — NPC Sara (decimated 0.21, R15F W2 — was 32,972, never decimated)
//   danish-npc.glb  2,631,812 B   6,747 tris — NPC Danish (decimated)
//   ayesha-npc.glb  2,348,232 B   6,249 tris — NPC Ayesha (decimated)
// The player keeps full resolution (one instance, always on screen);
// NPCs get decimated variants — 118 NPCs at full res would be ~6.5M
// tris; decimated they are ~800k total, and frustum culling means
// only the ~15 on screen are rendered (~100k). Decimation preserves
// the skeleton + bone names, so the SAME 34 clips play on all
// eight files (verified: 0 missing nodes in every clip, all rigs).
//
// SCALE (measured from the mesh POSITION bounds, not guessed):
//   Remy is 3.78 m tall in the file (FBX unit difference between the
//   two downloads), Claire 1.81 m, Megan 1.75 m. Rendered heights target the old
//   procedural sizes (Arslan ~1.99 m, Sara ~1.90 m), so the group
//   scales are arslan 0.53, sara 1.08 (ROUND 11 — Megan replaces
//   Claire; 1.752 m local x 1.08 = 1.89 m). Feet sit at y=0 in both files,
//   so nothing floats or sinks.
//
// HAIR (Arslan's locked look is BLACK hair; Remy's is blond): the
// Hair mesh has its own material (Hairmat), tinted near-black at
// clone time (0x17110c) — no new character download. Verified by
// screenshot in the round-7 check. Sara's hair lives inside her
// single body texture atlas, so it cannot be tinted separately.
//
// OUTFITS: the 3-outfit system tints CLONED materials per instance
// (SkeletonUtils shares materials across clones — materials are
// re-cloned per instance here, or one tint would tint all 45 NPCs).
// Arslan's Topmat/Bottommat/Shoesmat tint visibly (grey shorts and
// shoes show colour; the black t-shirt texture barely does). Sara's
// dress + skin + leggings + hair share ONE atlas, so tinting it would
// tint her skin too — Sara's outfit stays a recorded variable only
// (known limitation; a future step could split the atlas). See
// setOutfit in characters.js.
//
// CLIPS: the 8 Mixamo clips play on these skeletons (the skeleton IS
// the Mixamo skeleton — same bone names, same T-pose bind). NO
// retargeting: the round-6 retargeter would mangle them. TWO frame
// corrections only, both in SkinnedClipPlayer (modules/mixamo.js):
// (1) the Hips POSITION track is in centimetres in the clip GLBs
// while the character GLBs are in metres: it is re-based + scaled
// from the model's measured Hips rest; (2) the ROTATION tracks are
// re-based rest-relative (q' = qRest x qBind^-1 x q) — the Blender
// export carries the axis conversion in the Hips REST rotation
// (RotX(-90 deg)), and applying the clip's quaternions verbatim
// overwrites it and lays the whole body flat (round-7 fault, found
// 30 Nov in the close-up screenshots: the player rendered, the limbs
// swung, but the body lay horizontal on the road).
//
// FALLBACK: if a GLB fails to load, the caller keeps the procedural
// buildCharacter() mesh — buildCharacter is never deleted.
// ============================================================================
import * as THREE from 'three';
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { SkinnedClipPlayer } from './mixamo.js';

// Player (full-res) and NPC (decimated) character files.
// ROUND 8: Danish + Ayesha GLBs are NOT downloaded yet (the parent
// downloads them via a browser task — see the Mixamo brief in the
// Round-8 report). Their paths are wired here NOW, so the loader
// ATTEMPTS them and falls back to procedural when the file is
// missing (same pattern as Round 7: a null slot -> procedural). When
// the parent drops danish-opt.glb / ayesha-opt.glb (+ -npc variants)
// into assets/characters/, they just work with zero code changes.
export const CHARACTER_GLBS = Object.freeze({
  arslan: 'assets/characters/arslan-opt.glb',
  sara: 'assets/characters/sara-opt.glb',
  danish: 'assets/characters/danish-opt.glb',
  ayesha: 'assets/characters/ayesha-opt.glb',
  bilal: 'assets/characters/arslan-opt.glb', // ROUND 13 (W40): reuses Arslan rig
  kamran: 'assets/characters/arslan-opt.glb', // ROUND 13 (W40): reuses Arslan rig
  usman: 'assets/characters/danish-opt.glb', // ROUND 13 (W40): reuses Danish rig
  hina: 'assets/characters/sara-opt.glb', // ROUND 13 (W40): reuses Sara rig
});
export const NPC_CHARACTER_GLBS = Object.freeze({
  arslan: 'assets/characters/arslan-npc.glb',
  sara: 'assets/characters/sara-npc.glb',
  danish: 'assets/characters/danish-npc.glb',
  ayesha: 'assets/characters/ayesha-npc.glb',
  bilal: 'assets/characters/arslan-npc.glb', // ROUND 13 (W40)
  kamran: 'assets/characters/arslan-npc.glb', // ROUND 13 (W40)
  usman: 'assets/characters/danish-npc.glb', // ROUND 13 (W40)
  hina: 'assets/characters/sara-npc.glb', // ROUND 13 (W40)
});

// Group scale so the rendered height matches the old procedural size.
// VERIFIED 1 Dec 2026 (conversion report): Adam is natively ~1.78 m
// (Remy is 3.785 units, ~2.1x larger — the old 0.53 estimate would have
// rendered Danish at HALF height). danish 1.12 -> ~1.99 m, ayesha 1.09
// -> ~1.90 m, matching Arslan (~1.99 m) and Sara (~1.90 m).
export const CHARACTER_SCALE = Object.freeze({ arslan: 0.53, sara: 1.08, danish: 1.12, ayesha: 1.09, bilal: 0.53, kamran: 0.53, usman: 1.12, hina: 1.08 }); // ROUND 13 (W40)

// Arslan's locked hair is BLACK; Remy's model hair is blond.
export const ARSLAN_HAIR_COLOR = 0x17110c;

// The 10 pivots the game drives (player + NPC pose code). Bone names
// are the Mixamo names (Blender stripped the `mixamorig:` prefix).
export const SKINNED_PIVOTS = Object.freeze([
  'Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm',
  'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg',
]);

const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();

// R32 (Dec 6 — first-load fix): GLTFLoader.loadAsync has no timeout —
// a fetch that stalls (never settles, never rejects) hung the caller
// forever, and _priorityLoaded only resolves when a character load
// settles. A timeout turns a stall into a failure, which the existing
// retry / null / procedural-fallback paths already handle.
function loadWithTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('GLB load timed out after ' + ms + ' ms')), ms); });
  return Promise.race([promise, timeout]).finally(() => { if (timer) clearTimeout(timer); });
}

// Load ONE character GLB into `out[key]`; a missing file leaves its
// slot null and the caller falls back to procedural; never throws.
async function loadOneCharacter(out, key, file, base, onEach) {
  try {
    try { out[key] = await loadWithTimeout(_loader.loadAsync(base + file), 30000); }
    catch (e1) { out[key] = await loadWithTimeout(_loader.loadAsync(base + file), 30000); } // R29: one retry — a transient slow-net failure must not leave a robot human
    console.log('[skinned] loaded', file);
    if (typeof onEach === 'function') { try { onEach(key, out[key]); } catch (e) { /* never break the load */ } }
  } catch (e) {
    console.warn('[skinned] FAILED to load', file, e && e.message);
    out[key] = null;
    if (typeof onEach === 'function') { try { onEach(key, null); } catch (err) {} } // R29: never deadlock deferred loads
  }
}

// ROUND 11 (W1 — split preload): the PLAYER GLBs are needed before the
// world builds (the player + the select portraits); the NPC GLBs are
// NOT — NPCs fall back to procedural and upgrade to skinned when their
// GLB arrives (world.upgradeNPCs). The boot used to wait for ~25 MB
// (8 GLBs); now it waits for ~15 MB (4 player GLBs) and the ~10 MB of
// NPC GLBs stream in behind the splash. Same '[skinned] loaded' lines,
// same null-on-missing contract.
export async function preloadPlayerCharacters(base = '', priority = 'arslan', onEach) {
  const out = { arslan: null, sara: null, danish: null, ayesha: null };
  const rigOf = { bilal: 'arslan', kamran: 'arslan', usman: 'danish', hina: 'sara' };
  const first = rigOf[priority] || priority;
  const order = [first, 'arslan', 'sara', 'danish', 'ayesha'].filter((k, i, a) => out.hasOwnProperty(k) && a.indexOf(k) === i);
  // R29 (owner: robot player + hang on slow net): the SELECTED character
  // loads FIRST and alone (~4-5 MB), onEach fires so the player upgrades
  // immediately; the other three follow sequentially instead of four
  // parallel downloads saturating a slow connection.
  for (const key of order) await loadOneCharacter(out, key, CHARACTER_GLBS[key], base, onEach);
  return out;
}

// NPC GLBs in the background. `onEach(key, gltf)` fires per GLB as it
// lands (key is arslanNpc/saraNpc/danishNpc/ayeshaNpc) so the caller can
// upgrade that rig's NPCs immediately instead of waiting for all four.
export async function preloadNPCCharacters(base = '', onEach) {
  const out = { arslanNpc: null, saraNpc: null, danishNpc: null, ayeshaNpc: null };
  const jobs = [
    ['arslanNpc', NPC_CHARACTER_GLBS.arslan], ['saraNpc', NPC_CHARACTER_GLBS.sara],
    ['danishNpc', NPC_CHARACTER_GLBS.danish], ['ayeshaNpc', NPC_CHARACTER_GLBS.ayesha],
  ];
  for (const [key, file] of jobs) await loadOneCharacter(out, key, file, base, onEach); // R29: sequential, never saturate slow net
  return out;
}

// Load all character GLBs once (player + NPC variants). Returns
// { arslan, sara, danish, ayesha, arslanNpc, saraNpc, danishNpc,
// ayeshaNpc } — a missing file leaves its slot null and the caller
// falls back to procedural; never throws. (Round 8: danish / ayesha
// GLBs do not exist yet, so their slots are null until the parent
// downloads them — the game plays on with procedural Danish/Ayesha.)
export async function preloadCharacters(base = '') {
  const [players, npcs] = await Promise.all([
    preloadPlayerCharacters(base),
    preloadNPCCharacters(base),
  ]);
  return { ...players, ...npcs };
}

// Measure the Hips bone of a freshly cloned model, AFTER the group
// scale is applied (worldY is the RENDERED Hips height in metres)
// and BEFORE any clip plays. `rest` is the Hips bone's LOCAL rest
// position (its parent frame is offset in the Blender export — the
// track must be re-expressed around it, not around the clip's
// absolute values). `parentQuat` / `parentScale` are the Hips parent
// node's WORLD orientation + uniform scale (Armature node, 0.01):
// the clip's vertical Hips delta is converted into the bone's local
// space through them (scaleHipsPositionTrack). The mapping is
// facing-independent (the group only rotates about Y).
export function measureHips(group, bones) {
  const hips = bones && bones.Hips;
  if (!hips) return null;
  group.updateMatrixWorld(true);
  const rest = { x: hips.position.x, y: hips.position.y, z: hips.position.z };
  const worldY = hips.getWorldPosition(_v).y;
  let parentQuat = { x: 0, y: 0, z: 0, w: 1 };
  let parentScale = 1;
  if (hips.parent) {
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    hips.parent.matrixWorld.decompose(p, q, s);
    parentQuat = { x: q.x, y: q.y, z: q.z, w: q.w };
    parentScale = s.x;
  }
  return { rest, worldY, parentQuat, parentScale };
}

// Clone one material and register it by name for tinting.
function cloneMat(m, materials) {
  const c = m.clone();
  if (m.name) {
    if (!materials.has(m.name)) materials.set(m.name, []);
    materials.get(m.name).push(c);
  }
  return c;
}

// Clone a preloaded character GLTF into an independent instance:
// own skeleton (SkeletonUtils.clone), own materials (cloned per
// instance, or one tint would tint every clone), own blob shadow.
// Returns null if gltf is null (caller falls back to procedural).
// opts: { npc (bool — NPC variant scale + no blob), hairColor,
//        outfitTint (hex, Arslan top/bottom tint), scaleJitter }.
export function cloneCharacter(gltf, name, opts = {}) {
  if (!gltf || !gltf.scene) return null;
  const group = cloneSkinned(gltf.scene);
  const bones = {};
  const meshes = [];
  const materials = new Map(); // material name -> [cloned materials]
  group.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh || o.isSkinnedMesh) {
      meshes.push(o);
      // Clone materials per instance (SkeletonUtils shares materials
      // across clones — one tint would tint every clone). CRITICAL:
      // preserve single-material-ness. A mesh whose geometry has NO
      // groups but whose .material is an ARRAY draws NOTHING:
      // WebGLRenderer.projectObject only pushes draws for an array
      // material inside `for (group of geometry.groups)` — zero
      // groups = zero draws. The Blender GLBs have one material per
      // mesh and no groups, so wrapping it in [m] made the whole
      // character invisible while every other check passed (poses,
      // skeleton, textures, geometry all fine). This was the
      // round-7 render fault (found 30 Nov, exp6).
      if (Array.isArray(o.material)) {
        o.material = o.material.map((m) => cloneMat(m, materials));
      } else if (o.material) {
        o.material = cloneMat(o.material, materials);
      }
      o.castShadow = true;
    }
  });
  // R15F W4d (female face fix, 4 Dec 2026): Sara/Ayesha/Danish GLBs
  // carry metallicFactor 0.5 (effective ~0.25 via the MR map) while
  // Arslan's is 0.04. Runtime evidence (run #6, f3): a sun-facing
  // Sara face renders at RGB ~(56,52,51) vs Arslan skin ~(96-137) in
  // the same shot — the metal takes 25% of the diffuse, and with
  // three.js's /PI Lambert + the bowed head + Low-tier env 0, shaded
  // female faces read near-black with no visible eyes/nose/mouth.
  // Clamp mapped character materials to Arslan's proven 0.04: +28%
  // diffuse, no hue change (metalness is not a colour), load-time
  // only, zero draw calls / zero tris. Unmapped materials (metal
  // accessories, metalness 0.7, no map) are left alone.
  for (const list of materials.values()) {
    for (const m of list) {
      if (m && m.map && typeof m.metalness === 'number' && m.metalness > 0.04) m.metalness = 0.04;
    }
  }
  // Rest pose of the driven pivots, captured BEFORE any clip plays.
  // Captured for EVERY bone, not just the driven pivots: the clip
  // rotation conversion (convertClipRotations in mixamo.js) needs the
  // Hips rest above all — the Blender export carries the Mixamo Y-up
  // -> Z-up axis conversion there (Arslan Hips rest RotX(-90 deg)),
  // and without it a playing clip overwrites the rest and the whole
  // body pitches 90 deg and lies flat (round-7 fault, found 30 Nov).
  const restPose = {};
  for (const bname of Object.keys(bones)) {
    restPose[bname] = bones[bname].quaternion.clone();
  }
  // Group scale: measured render height (see header). Applied BEFORE
  // measureHips so worldY is the RENDERED Hips height in metres.
  const scale = CHARACTER_SCALE[name] || 1;
  const jitter = opts.scaleJitter || 1;
  group.scale.setScalar(scale * jitter);
  const modelHips = measureHips(group, bones);
  // Arslan: black hair (Remy's is blond). The Hair material is
  // separate, so only the hair darkens — the face is untouched.
  // R15F W2: Danish (Adam) gets the same treatment — his Ch08_hair
  // texture is already near-black, so this is a no-op in practice,
  // but it keeps the locked dark-hair look if the texture ever changes
  // (and matches varyNPCAppearance, which tints Danish hair too).
  if (name === 'arslan' || name === 'danish') {
    const hairCol = opts.hairColor !== undefined ? opts.hairColor : ARSLAN_HAIR_COLOR;
    tintMaterials(materials, ['Hairmat', 'Hair', 'Ch08_hair'], hairCol);
  }
  if (opts.outfitTint !== undefined && name === 'arslan') {
    tintMaterials(materials, ['Topmat', 'Bottommat', 'Shoesmat'], opts.outfitTint);
  }
  // Blob contact shadow (player only — NPCs add their own in
  // city-people.js, and two blobs z-fight).
  let blob = null;
  if (!opts.npc) {
    blob = makeSkinnedBlob();
    group.add(blob);
  }
  const rig = { root: group };
  for (const key of SKINNED_PIVOTS) if (bones[key]) rig[key] = bones[key];
  if (bones.Head) rig.Head = bones.Head;
  // Initial pose: arms DOWN. The Mixamo rest is a T-pose (arms out
  // horizontal), which looks wrong in the ~1 s before the idle clip
  // loads. The clip player overwrites the pose as soon as a clip
  // plays, and restPose above stays the T-pose bind (the fallback +
  // the clip player both re-base on it). Procedural 0 = arms down —
  // applySkinnedProceduralPose converts the procedural pair onto the
  // bone-local pair (R15F W2 arm-frame fix), so 0 here means straight
  // down, not the T-pose. Legs need nothing — they already point down
  // in the T-pose.
  applySkinnedProceduralPose(rig, restPose, { armL: 0, armR: 0 });
  return {
    group, bones, rig, restPose, modelHips, materials, meshes,
    name, scale: scale * jitter, skinned: true, blob,
  };
}

// Set .color on every cloned material whose name is in `names`.
// (material.color multiplies the texture map, so a dark tint darkens
// blond hair / grey shorts; a black t-shirt texture barely shows it.)
export function tintMaterials(materials, names, hex) {
  if (!materials || hex === undefined || hex === null) return;
  for (const n of names) {
    const list = materials.get(n);
    if (!list) continue;
    for (const m of list) {
      if (m && m.color) m.color.setHex(hex);
    }
  }
}

// ============================================================================
// R31 — NPC CLOTHING VARIETY (owner 6 Dec 2026: "many people identical,
// all same clothes"). ROOT CAUSE of the old look, measured from the GLBs:
// only 4 NPC rigs exist (arslan/danish/sara/ayesha), and the old
// varyNPCAppearance tinted by MATERIAL NAME via material.color, which
// MULTIPLIES the texture map. Arslan's Topmat map is a near-black
// t-shirt, so his 7 "shirt colours" all rendered near-black; Danish's
// hoodie+pants+sneakers share ONE material (Ch08_body1), so he got one
// whole-outfit shade; Sara/Ayesha's shirt+pants+sneakers share the body
// atlas with their skin, so they got only a darken-only brightness
// jitter — every woman wore the same baked outfit. Random picks also
// let neighbours collide.
//
// FIX: the GARMENTS are separate MESHES even where they share a material
// (verified in the loader: Tops/Bottoms/Shoes, Ch08_Hoodie/Pants/
// Sneakers, Ch22/Ch37_Shirt/Pants/Sneakers + Ch37_Zipper), and
// cloneCharacter already clones the material per mesh. So each garment
// mesh is recoloured individually: material.color = the outfit colour
// and a tiny onBeforeCompile patch replaces the map's RGB with the
// map's LUMINANCE (folds/shading survive, hue comes from the outfit —
// a black tee can become a white kurta, which a multiply tint can
// never do). Skin/eyes/eyelash meshes are never recoloured; the body
// mesh gets only a warm skin-tone multiplier. One shared shader
// program (customProgramCacheKey), no new textures, materials were
// already per-instance clones — zero extra texture/program cost.
// Accessories (men's topi, women's dupatta/hijab dome + back drape)
// share ONE geometry set and a per-colour material cache.
//
// DEALING: 48 outfit cards per sex (16 tops x 12 bottoms combined by
// coprime strides, + shoes/accent/accessory/hair/skin), dealt
// SEQUENTIALLY without replacement — consecutive spawns (neighbours)
// always differ in top AND bottom colour, and no card repeats until
// all 48 are dealt. The first call's rand() only chooses the starting
// offset, so each load starts at a different card but the neighbour
// guarantee holds. Player characters never pass through here, so the
// 8 locked playable outfits are untouched. Mosque figures still call
// this, then dressMosqueFigure overrides to cream (its map-drop still
// works: with no map the recolour patch compiles out and the cream
// diffuse renders truly); the men's topi dome is sized to hide under
// the mosque's white prayer cap.
// ============================================================================
export const NPC_SKINNED_PALETTES = Object.freeze({
  menTop: [0xf5f2ea, 0xe8dcc3, 0x9db8d2, 0x2c4a6b, 0x1f6f6f, 0x3a7d44,
    0x7a2e2e, 0xb05a2e, 0xc9a227, 0x6b7a4a, 0x8a8f98, 0x3c4148,
    0x1f1f1f, 0x6b4a2f, 0x5e2438, 0x3a6ea8],
  menBottom: [0x2c3e50, 0x1f1f1f, 0x3c4148, 0x6e7278, 0xa89878, 0x5a4230,
    0x55603e, 0xf0ead8, 0x33506e, 0x4a2430, 0x24484a, 0xc9b896],
  menShoes: [0x222222, 0x6b4a2f, 0xe8e8e8, 0x3a3f4a, 0x7a2e2e, 0x2c4a6b],
  menAccent: [0xf8f6ef, 0x2c4a6b, 0x1f1f1f, 0x3a5a3a, 0x7a2e2e, 0xc9a227,
    0x6b4a2f, 0x8a8f98],
  womenTop: [0xe8a0b4, 0xd96a8a, 0x8c2f3e, 0x1f7a7a, 0x2e7d4f, 0x2c5fa3,
    0x6b4fa3, 0xd9a441, 0xe07856, 0xa8d0b8, 0xc9b8d9, 0xf5efe0,
    0x8ab6d9, 0xa85a38, 0x6e2438, 0x77824e],
  womenBottom: [0xf0ead8, 0x1f1f1f, 0x2c3e50, 0x5e2438, 0x24484a, 0x6b4fa3,
    0xa89878, 0x8c2f3e, 0x3c4148, 0xd9c9a8, 0x33506e, 0x55603e],
  womenShoes: [0x222222, 0xe8e8e8, 0x8c2f3e, 0x6b4a2f, 0x2c4a6b, 0xc97a9a],
  womenAccent: [0xa83232, 0x7a2e2e, 0x3a7d44, 0x2c5fa3, 0xc97a9a, 0xc98a2e,
    0x6b4fa3, 0xc9a227, 0xf5efe0, 0x1f7a7a, 0xd96a8a, 0x2c4a6b],
  hair: [0x17110c, 0x241610, 0x33200f, 0x4a3220, 0x6e625a],
  skin: [0xffffff, 0xf6e3d3, 0xecc9ab, 0xdbaf8a, 0xc8946c],
});

// Build the 48 cards for one sex. Coprime strides over the palettes
// make every (top, bottom) pair unique across the 48 and guarantee
// adjacent cards differ in top, bottom, shoes and accent.
function buildSkinnedOutfitCards(sex) {
  const P = NPC_SKINNED_PALETTES;
  const tops = sex === 'f' ? P.womenTop : P.menTop;
  const bottoms = sex === 'f' ? P.womenBottom : P.menBottom;
  const shoes = sex === 'f' ? P.womenShoes : P.menShoes;
  const accents = sex === 'f' ? P.womenAccent : P.menAccent;
  // Accessory rhythm: men — topi on 1 in 3; women — dupatta/hijab on
  // half (dupatta 1/3, hijab 1/6), bare hair on the rest.
  const accCycle = sex === 'f'
    ? ['dupatta', 'none', 'hijab', 'none', 'dupatta', 'none']
    : ['topi', 'none', 'none', 'topi', 'none', 'none'];
  const cards = [];
  for (let i = 0; i < 48; i++) {
    cards.push(Object.freeze({
      sex,
      top: tops[(i * 5) % tops.length],
      bottom: bottoms[(i * 7 + 3) % bottoms.length],
      shoes: shoes[(i * 5 + 1) % shoes.length],
      accent: accents[(i * 5 + 1) % accents.length],
      accessory: accCycle[i % accCycle.length],
      hair: P.hair[(i * 2 + 1) % P.hair.length],
      skin: P.skin[(i * 3) % P.skin.length],
    }));
  }
  return Object.freeze(cards);
}
export const NPC_SKINNED_OUTFITS = Object.freeze({
  male: buildSkinnedOutfitCards('m'),
  female: buildSkinnedOutfitCards('f'),
});
export function npcSkinnedOutfitKey(card, rig) {
  if (!card) return 'none';
  const h = (v) => (v || 0).toString(16).padStart(6, '0');
  return `skinned:${rig || '?'}|${h(card.top)}|${h(card.bottom)}|${h(card.shoes)}|${h(card.accent)}|${card.accessory}`;
}
// Deal state: one sequential pointer per sex (null until the first
// call seeds the offset from the caller's rand).
const _outfitDeal = { m: null, f: null };
export function resetNPCOutfitDeck() { _outfitDeal.m = null; _outfitDeal.f = null; }
function dealSkinnedOutfit(sex, rand) {
  const deck = sex === 'f' ? NPC_SKINNED_OUTFITS.female : NPC_SKINNED_OUTFITS.male;
  if (_outfitDeal[sex] === null) {
    const r = typeof rand === 'function' ? rand() : Math.random();
    _outfitDeal[sex] = Math.floor(Math.min(0.999999, Math.max(0, r)) * deck.length);
  }
  const card = deck[_outfitDeal[sex] % deck.length];
  _outfitDeal[sex]++;
  return card;
}

// Recolour ONE garment material to a true outfit colour (see header).
// Idempotent: the shader patch is installed once per material clone.
function recolorGarmentMaterial(mat, hex) {
  if (!mat || !mat.color) return;
  mat.color.setHex(hex);
  if (mat.map && !(mat.userData && mat.userData.gccRecolor)) {
    mat.userData = mat.userData || {};
    mat.userData.gccRecolor = true;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 gccTexel = texture2D( map, vMapUv );
          float gccLum = dot( gccTexel.rgb, vec3( 0.299, 0.587, 0.114 ) );
          diffuseColor.rgb *= clamp( 0.55 + 0.85 * gccLum, 0.55, 1.18 );
          diffuseColor.a *= gccTexel.a;
        #endif`);
    };
    // One program for every recoloured garment in the game.
    mat.customProgramCacheKey = () => 'gcc-npc-garment-recolor-v1';
    mat.needsUpdate = true;
  }
}

// Shared accessory geometry/materials (created lazily, once).
let _accDomeGeo = null;
let _accDrapeGeo = null;
const _accMats = new Map();
function accessoryMaterial(hex) {
  let m = _accMats.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.9, side: THREE.DoubleSide,
    });
    _accMats.set(hex, m);
  }
  return m;
}
// Topi (men) / dupatta / hijab (women): a dome on the Head bone,
// fitted from the bone's real world scale (Mixamo bones carry ~0.01
// world scale — metre numbers would render millimetres; same fit as
// city-mosque.js fitPrayerCapToHead). Head local +Y is up and +Z is
// forward on all four rigs (measured), so the drape's theta gap can
// leave the face open. Never throws — cosmetic only.
function addOutfitAccessory(instance, card) {
  try {
    const head = instance.bones && instance.bones.Head;
    if (!head || !card || card.accessory === 'none') return;
    if (!_accDomeGeo) {
      _accDomeGeo = new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      // Back/side drape: theta gap of ±0.7 rad around +Z (the face).
      _accDrapeGeo = new THREE.CylinderGeometry(0.115, 0.17, 1, 12, 1, true,
        0.7, Math.PI * 2 - 1.4);
    }
    instance.group.updateMatrixWorld(true);
    const hs = head.getWorldScale(_v).y;
    if (!hs || !Number.isFinite(hs)) return;
    const mat = accessoryMaterial(card.accent);
    // radius / centre height above Head bone / flatten, in metres.
    const fit = card.accessory === 'topi'
      ? { r: 0.102, up: 0.215, flat: 0.55, drape: 0 }
      : card.accessory === 'hijab'
        ? { r: 0.128, up: 0.195, flat: 0.9, drape: 0.30 }
        : { r: 0.122, up: 0.205, flat: 0.8, drape: 0.20 }; // dupatta
    const dome = new THREE.Mesh(_accDomeGeo, mat);
    dome.name = 'gccOutfitAccessory';
    dome.scale.set((fit.r * 2) / hs, (fit.r * 2 * fit.flat) / hs, (fit.r * 2) / hs);
    dome.position.set(0, fit.up / hs, 0);
    dome.castShadow = true;
    head.add(dome);
    if (fit.drape > 0) {
      const drape = new THREE.Mesh(_accDrapeGeo, mat);
      drape.name = 'gccOutfitAccessory';
      drape.scale.set(1 / hs, fit.drape / hs, 1 / hs);
      drape.position.set(0, (fit.up - 0.04 - fit.drape / 2) / hs, 0);
      drape.castShadow = true;
      head.add(drape);
    }
  } catch (e) { /* accessory is cosmetic — never break the NPC */ }
}

// Garment role by mesh NAME (measured from the four NPC GLBs).
function garmentRole(meshName) {
  const n = meshName || '';
  if (/(^|_)(Tops|Shirt|Hoodie)$/.test(n)) return 'top';
  if (/(^|_)(Bottoms|Pants)$/.test(n)) return 'bottom';
  if (/(^|_)(Shoes|Sneakers)$/.test(n)) return 'shoes';
  if (/(^|_)Zipper$/.test(n)) return 'accent';
  if (/(^|_)(Hair|Beard)$/.test(n)) return 'hair';
  if (/(^|_)Body$/.test(n)) return 'skin';
  return null; // Eyes / Eyelashes / unknown: never touched
}

// NPC variety entry point (signature unchanged for all callers).
// Deals the next outfit card for the rig's sex and applies it per
// garment mesh. Records instance.outfit / instance.outfitKey so
// callers (city-people.js) can report the ACTUAL worn outfit.
// Idempotent per instance: a second call never re-deals.
export function varyNPCAppearance(instance, rand) {
  if (!instance || !instance.materials) return;
  if (instance._gccOutfitApplied) return;
  const female = instance.name === 'sara' || instance.name === 'ayesha'
    || instance.name === 'hina';
  const card = dealSkinnedOutfit(female ? 'f' : 'm', rand);
  instance._gccOutfitApplied = true;
  instance.outfit = card;
  instance.outfitKey = npcSkinnedOutfitKey(card, instance.name);
  let garments = 0;
  for (const mesh of (instance.meshes || [])) {
    const role = garmentRole(mesh.name);
    if (!role) continue;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || !mat.color) continue;
      if (role === 'skin') {
        // Warm skin-tone multiplier only — the atlas (face included)
        // keeps its painted detail, just a different tone.
        mat.color.setHex(card.skin);
      } else if (role === 'hair') {
        mat.color.setHex(card.hair);
      } else {
        recolorGarmentMaterial(mat, card[role]);
        garments++;
      }
    }
  }
  if (garments === 0) {
    // Unknown future rig with no recognised garment meshes: fall back
    // to the known clothes-only material names (never the female
    // body atlas — that would tint skin).
    tintMaterials(instance.materials, ['Topmat'], card.top);
    tintMaterials(instance.materials, ['Bottommat'], card.bottom);
    tintMaterials(instance.materials, ['Shoesmat'], card.shoes);
    tintMaterials(instance.materials, ['Ch08_body1'], card.top);
    tintMaterials(instance.materials,
      ['Hairmat', 'Hair', 'Ch08_hair', 'Ch22_hair', 'Ch37_hair'], card.hair);
  }
  addOutfitAccessory(instance, card);
}

// Rest-relative procedural pose for a skinned rig. Direct
// `bone.rotation.x = v` would DESTROY the bind pose (the rest
// orientation is not identity); every angle is applied as
// restQuaternion x RotX(angle), exactly like the retargeter's
// rest-relative handling. spec: { legL, legR, armL, armR, headY,
// headX, spineX } in radians. R15F W2: armLZ / armRZ roll the arms
// (the mosque prayer fold brings the hands together inward).
// ROUND 15 (W7 — NO ROBOTS): knee / elbow / torso-twist keys —
// legLShin -> LeftLeg, legRShin -> RightLeg, armLFore ->
// LeftForeArm, armRFore -> RightForeArm, spineY -> Spine twist.
// The procedural fallback walk (city-people.js / world.js) and the
// skinned fallback pose both drive them, so a clip-less NPC still
// bends knees and elbows instead of swinging stiff limbs.
export function applySkinnedProceduralPose(rig, restPose, spec = {}) {
  if (!rig || !restPose) return;
  const setX = (key, angle) => {
    const bone = rig[key];
    const rest = restPose[key];
    if (!bone || !rest || angle === undefined || angle === null) return;
    _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
    bone.quaternion.copy(rest).multiply(_q);
  };
  const setY = (key, angle) => {
    const bone = rig[key];
    const rest = restPose[key];
    if (!bone || !rest || angle === undefined || angle === null) return;
    _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    bone.quaternion.copy(rest).multiply(_q);
  };
  // R15F W2: arms can pitch AND roll in one spec (the mosque prayer
  // fold pitches the arms forward and rolls them inward). One
  // rest x RotX x RotZ composition — two separate setX/setZ calls
  // would overwrite each other, since each starts from rest. Both
  // angles undefined leaves the bone alone; a missing one counts as 0.
  const setXZ = (key, xAngle, zAngle) => {
    const bone = rig[key];
    const rest = restPose[key];
    if (!bone || !rest) return;
    if ((xAngle === undefined || xAngle === null) && (zAngle === undefined || zAngle === null)) return;
    const xa = (xAngle === undefined || xAngle === null) ? 0 : xAngle;
    const za = (zAngle === undefined || zAngle === null) ? 0 : zAngle;
    _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), xa);
    bone.quaternion.copy(rest).multiply(_q);
    if (za !== 0) {
      _q2.setFromAxisAngle(new THREE.Vector3(0, 0, 1), za);
      bone.quaternion.multiply(_q2);
    }
  };
  // R15F W2 — ARM FRAME FIX: the Mixamo rest is a T-pose (arms out
  // horizontal), so a procedural pitch/roll pair (xp, zp) does NOT map
  // onto the arm bones by post-multiplying the same angles — the old
  // code raised the praying figures' arms instead of folding them
  // (measured: fold spec (-0.55, +0.32) put the left arm at
  // (0.81, +0.50, 0.31), up-and-out, vs the procedural (0.31, -0.81,
  // 0.50), down-forward). The exact conversion below (verified in the
  // harness to <1 deg on the fold, walk swing and arms-down, both
  // sides) maps the procedural pair onto the bone-local pair.
  // Forearms: the elbow bend is a bone-local ROLL, mirrored per side
  // (verified at fold + walk: left (0, -xp), right (0, +xp)).
  // Legs/spine/head keep plain post-multiply — their bone frames are
  // aligned with the figure frame (verified: leg +0.5 swings forward,
  // spine bow 0.55 rad pitches forward). Unspecified arm keys leave
  // the bone alone, as before.
  const convArm = (xp, zp, side) => {
    const za = Math.asin(Math.max(-1, Math.min(1, -Math.cos(zp) * Math.sin(xp))));
    const xa = Math.atan2(Math.cos(zp) * Math.cos(xp), side === 'L' ? Math.sin(zp) : -Math.sin(zp));
    return { xa, za: side === 'L' ? za : -za };
  };
  const setArm = (key, xp, zp, side) => {
    if (xp === undefined || xp === null) return;
    const z = (zp === undefined || zp === null) ? 0 : zp;
    const c = convArm(xp, z, side);
    setXZ(key, c.xa, c.za);
  };
  const setFore = (key, xp, side) => {
    if (xp === undefined || xp === null) return;
    setXZ(key, 0, side === 'L' ? -xp : xp);
  };
  setX('LeftUpLeg', spec.legL);
  setX('RightUpLeg', spec.legR);
  setArm('LeftArm', spec.armL, spec.armLZ, 'L');
  setArm('RightArm', spec.armR, spec.armRZ, 'R');
  setX('Spine', spec.spineX);
  setX('Head', spec.headX);
  setY('Head', spec.headY);
  setX('LeftLeg', spec.legLShin);
  setX('RightLeg', spec.legRShin);
  setFore('LeftForeArm', spec.armLFore, 'L');
  setFore('RightForeArm', spec.armRFore, 'R');
  setY('Spine', spec.spineY);
}

// Build a SkinnedClipPlayer for an instance (player or NPC). The
// player carries the model's measured Hips so the Hips position track
// is scaled into model units (mixamo.js scaleHipsPositionTrack).
// opts (Round 8, all optional, passed through to SkinnedClipPlayer):
// swingScale (per-NPC walk amplitude 0.8-1.3), idlePhase (per-NPC
// idle look-around offset), idleLife, fadeDuration.
export function makeSkinnedPlayer(instance, opts = {}) {
  if (!instance || !instance.rig) return null;
  return new SkinnedClipPlayer(instance.rig, {
    modelHips: instance.modelHips || null,
    // The instance's bone rest pose (cloneCharacter — ALL bones incl.
    // Hips). The rotation conversion needs it; without it a playing
    // clip lays the body flat (round-7 fault). NPC records carry it
    // as _restPose, the player as restPose.
    restPose: instance.restPose || instance._restPose || null,
    swingScale: opts.swingScale ?? 1,
    idlePhase: opts.idlePhase || 0,
    idleLife: opts.idleLife,
    fadeDuration: opts.fadeDuration,
  });
}

// Blob contact shadow for the skinned player (same look as the NPC
// blobs in city-people.js: a soft dark disc under the feet).
function makeSkinnedBlob() {
  const geo = new THREE.CircleGeometry(0.45, 20);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  mesh.name = 'blobShadow';
  return mesh;
}
