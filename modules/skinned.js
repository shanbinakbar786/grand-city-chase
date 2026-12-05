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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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

const _loader = new GLTFLoader();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();

// Load ONE character GLB into `out[key]`; a missing file leaves its
// slot null and the caller falls back to procedural; never throws.
async function loadOneCharacter(out, key, file, base, onEach) {
  try {
    try { out[key] = await _loader.loadAsync(base + file); }
    catch (e1) { out[key] = await _loader.loadAsync(base + file); } // R29: one retry — a transient slow-net failure must not leave a robot human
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

// NPC variety: NPCs share 2-4 models. Male NPCs (Arslan / Danish)
// get varied shirt / trouser / shoe tints + varied hair tints; female
// NPCs (Sara / Ayesha) share one body atlas (tinting it would tint
// the skin), so they get scale jitter (applied at clone) + a subtle
// brightness jitter only. Called after cloneCharacter with the
// instance's materials. Tinting is by material NAME and no-ops when
// a name is absent, so a future Danish/Ayesha GLB with different
// material names simply keeps its own colours.
// R15F W2 — the name sets below are per-RIG, measured from the GLBs
// (not assumed): Arslan (Remy) has Topmat/Bottommat/Shoesmat/Hairmat,
// but Danish (Adam) has Ch08_body (skin) / Ch08_body1 (shirt +
// trousers + shoes in ONE atlas) / Ch08_hair, and Sara/Ayesha
// (Megan/Jody) have Ch22_body/Ch38_body (skin + dress + leggings +
// shoes in one atlas) + Ch22_hair/Ch37_hair. The old code tinted
// only Arslan's names, so Danish/Sara/Ayesha got ZERO variety (W1:
// "no material changed" for all three) — every Danish looked
// identical, every Sara identical. Fixed per rig:
//   arslan: unchanged (7 shirts x 4 trousers x 4 shoes + hair).
//   danish: the clothes atlas gets ONE muted whole-outfit shade
//     (a monochrome outfit, as shalwar kameez is worn) + hair tint
//     + a skin-tone jitter on the skin atlas.
//   sara/ayesha: hair tint (separate hair material) + a DARKEN-ONLY
//     atlas jitter (0.82-1.0): the atlas base colour is white, so the
//     old 0.85-1.15 range no-opped whenever it rolled above 1.0 —
//     darkening always reads, as a different skin tone + dress shade.
export function varyNPCAppearance(instance, rand) {
  if (!instance || !instance.materials) return;
  const r = rand || Math.random;
  const darkHair = r() < 0.7 ? ARSLAN_HAIR_COLOR : 0x2a1a0e;
  if (instance.name === 'arslan') {
    const shirtHex = [0x2e5fa3, 0x3a7d44, 0x8c2f2f, 0x222222,
      0x6b4fa3, 0x1f6f6f, 0xb0701f][Math.floor(r() * 7)]; // R13 W27 P-TINT: near-white 0xd8d8d8 removed (Danish washout)
    const pantsHex = [0x3a3f4a, 0x5a4a35, 0x2a2f38, 0x33404d][Math.floor(r() * 4)]; // R13 W27 P-TINT: pale 0x4a3a4a/0x6b6b52 removed
    tintMaterials(instance.materials, ['Topmat'], shirtHex);
    tintMaterials(instance.materials, ['Bottommat'], pantsHex);
    tintMaterials(instance.materials, ['Shoesmat'],
      [0x222222, 0x6b4a2f, 0xd8d8d8, 0x3a3f4a][Math.floor(r() * 4)]);
    // Hair: mostly near-black (Arslan's locked look), some dark brown.
    tintMaterials(instance.materials, ['Hairmat', 'Hair'], darkHair);
    return;
  }
  if (instance.name === 'danish') {
    // Whole-outfit shade on the clothes atlas (shirt + trousers +
    // shoes share it — one muted colour reads as a monochrome outfit).
    const outfitHex = [0x2e5fa3, 0x3a7d44, 0x8c2f2f, 0x6b4fa3,
      0x1f6f6f, 0xb0701f, 0x5a5a5a, 0x2c4a6b][Math.floor(r() * 8)];
    tintMaterials(instance.materials, ['Ch08_body1'], outfitHex);
    tintMaterials(instance.materials, ['Ch08_hair'], darkHair);
    // Skin tone: darken-only jitter on the skin atlas (always visible).
    const b = 0.88 + r() * 0.12;
    for (const m of (instance.materials.get('Ch08_body') || [])) {
      if (m && m.color) m.color.multiplyScalar(b);
    }
    return;
  }
  // Sara / Ayesha: brightness jitter (±10%) — never a hue shift, the
  // atlas holds skin + dress + hair together.
  // ROUND 15 (W7 — NO ROBOTS, finding d): the atlas still limits
  // variety, but a whisper of hue/saturation jitter (±0.02 hue,
  // ±0.06 saturation — skin stays plausible, dresses stop reading
  // as one flat colour) plus a wider brightness range (0.85–1.15)
  // separates two Sara walkers at a glance. Never more: a bigger
  // shift would tint the skin itself.
  // R15F W2: hair is a SEPARATE material (Ch22_hair / Ch37_hair) —
  // tint it dark like the men's. The atlas jitter is DARKEN-ONLY
  // (0.82–1.0, never above 1.0 — see the header note) and skips the
  // hair materials, which are already tinted above.
  tintMaterials(instance.materials, ['Hairmat', 'Hair', 'Ch22_hair', 'Ch37_hair'], darkHair);
  const b = 0.82 + r() * 0.18;
  const dh = (r() - 0.5) * 0.04;
  const ds = (r() - 0.5) * 0.12;
  const hairNames = new Set(['Hairmat', 'Hair', 'Ch22_hair', 'Ch37_hair']);
  for (const [matName, list] of instance.materials) {
    if (hairNames.has(matName)) continue;
    for (const m of list) {
      if (m && m.color) {
        m.color.multiplyScalar(b);
        if (m.color.offsetHSL) m.color.offsetHSL(dh, ds, 0);
      }
    }
  }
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
