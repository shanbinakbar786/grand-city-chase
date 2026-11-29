// ============================================================================
// Grand City Chase — modules/mixamo.js (Worker D — MIXAMO ANIMATION PIPELINE)
// ----------------------------------------------------------------------------
// WHAT THIS IS
//   The ONE place where a Mixamo clip file is taken and retargeted onto
//   our rigs. The game never talks to mixamo.com at runtime: clips are
//   downloaded once by the owner (Adobe ID sign-in, browser — see the
//   clip list at the bottom of this file), converted FBX -> GLB in
//   Blender, and placed under assets/animations/. The game then loads
//   only local .glb files, so offline play (sw.js) is unaffected.
//
// RIG APPROACH — (a) JOINT-NAME MAP ONTO THE EXISTING PIVOTS (chosen)
//   Our player/NPCs are built from boxes/spheres hung on pivot Groups,
//   NOT skinned meshes. Rebuilding them as a Mixamo-compatible skinned
//   rig (option b) was REJECTED for this round: it would have meant
//   re-skinning the painted faces, the outfit system (setOutfit /
//   applyOutfit re-tints shared materials), the character-select
//   portraits and the rider in vehicles.js, for no gain the owner can
//   see — and it would have blown the player ≤1,800-tri budget with
//   skinning weights. Option (a) costs 0 tris and 0 meshes: Mixamo
//   bone rotations are retargeted onto the pivots world.js /
//   characters.js already rotate for the procedural walk/run/idle.
//   Faces, outfits, abilities and the whole public API of
//   characters.js are untouched (characters.js only NAMES its pivots
//   and exposes them as player.rig; city-people.js does the same for
//   NPCs). If a skinned rebuild is ever wanted, it is a future step —
//   this file's retargetClip() is the seam it would plug into.
//
// JOINT MAP (Mixamo bone -> our pivot)
//   Mixamo bone          Our pivot                     Notes
//   -------------------  ----------------------------  ----------------------
//   Hips                 — (dropped)                   Root motion (where the
//                                                      character WALKS to) is
//                                                      owned by the game:
//                                                      player.update() moves
//                                                      the group, world.js
//                                                      moves NPCs. A clip's
//                                                      Hips POSITION is never
//                                                      applied, or the clip
//                                                      would fight the game
//                                                      movement and double
//                                                      the bob.
//   Spine                player torsoPivot ('Spine')   Spine1/Spine2 fold
//                                                      into this one pivot —
//                                                      only the Spine track
//                                                      is kept (see below).
//   Spine1 / Spine2      — (dropped, folded in)
//   Neck                 — (dropped, folded in)      No neck pivot; the
//                                                      head carries it.
//   Head                 player/NPC headPivot ('Head')
//   LeftArm              player/NPC shoulder pivot     LeftShoulder (the
//   RightArm             player/NPC shoulder pivot     clavicle) is dropped —
//   LeftShoulder /       — (dropped)                   our shoulder pivot IS
//   RightShoulder                                  the upper arm.
//   LeftForeArm          player elbow pivot            NPCs have NO elbow
//   RightForeArm         player elbow pivot            pivot (single-segment
//                                                      arms) — dropped for NPCs.
//   LeftUpLeg            player/NPC hip pivot
//   RightUpLeg           player/NPC hip pivot
//   LeftLeg              player knee pivot             NPCs have NO knee
//   RightLeg             player knee pivot             pivot — dropped for NPCs.
//   LeftFoot / RightFoot — (dropped)                   No foot pivot; the shoe
//   LeftToeBase /        — (dropped)                   rides with the shin.
//   RightToeBase
//   LeftHand / RightHand — (dropped)                   The hand rides with the
//                                                      forearm.
//
//   In short, the PLAYER gets the full map (torso, head, shoulders,
//   elbows, hips, knees); an NPC gets head + shoulders + hips only —
//   its walk still reads, because the swing IS the shoulder/hip swing.
//
// HOW RETARGETING WORKS (retargetClip)
//   1. Every track in the clip is parsed (THREE.PropertyBinding).
//      Node names are normalised: a 'mixamorig:' prefix (Blender keeps
//      it on FBX imports) and any '.001' suffix are stripped.
//   2. Only quaternion tracks whose bone is in the map AND whose pivot
//      exists on THIS rig are kept. Position/scale tracks are dropped
//      (root motion belongs to the game — see Hips above). Unmapped
//      bones (Spine1, Neck, Foot, Hand, Shoulder, ToeBase) are dropped
//      with a count, not an error — a Mixamo clip has ~65 bones and our
//      rig has 10 pivots, so dropping is the normal case.
//   3. RELATIVE ROTATION: a Mixamo clip is authored on a T-pose bind
//      (arms out sideways); our rig's rest pose is arms DOWN. Copying
//      the clip's quaternions verbatim would hold the arms out sideways
//      at rest. So each kept track is re-based on its OWN first
//      keyframe: q'(t) = q(0)^-1 * q(t). The first frame becomes our
//      rest pose (identity) and every later frame is the motion
//      RELATIVE to the clip's start — the walk swing, the run pump,
//      the jump tuck — which is exactly what our pivots need. Loop
//      continuity is preserved (a seamless source loop stays seamless:
//      q'(end) == q'(start) whenever q(end) == q(0)). This also means a
//      clip authored directly in OUR rig space (the harness dummy clip)
//      is unaffected: its first frame is already identity, so the
//      re-base is a no-op.
//   4. The result is a NEW THREE.AnimationClip with the same name and
//      duration, whose tracks are named after our pivots — so a plain
//      THREE.AnimationMixer bound to the rig root plays it with no
//      further translation. applyClipToRig() is that one call.
//
// PROCEDURAL FALLBACK (never break the current animations)
//   The game does NOT depend on any clip file existing. The normal
//   flow is: player.update(dt, input) [procedural pose] runs first,
//   then MixamoClipPlayer.update(dt) [mixer] runs AFTER it and
//   overwrites the pivots with the clip pose. If no clip is loaded
//   (file missing, load failed, clip not requested) the player has
//   nothing to overwrite with, so the procedural pose stands — the
//   game plays exactly as it does today. MixamoClipPlayer.play()
//   returns false when the clip is not loaded, so the caller can keep
//   the procedural animation; .stop() / .useProcedural() fades the
//   mixer out and the next frame is procedural again. Nothing in this
//   file is called by index.html / world.js yet — wiring is a later,
//   coordinator-owned step (see INTEGRATION below), deliberately, so
//   this round cannot regress the shipped game.
//
// INTEGRATION (for the coordinator, NOT done here — index.html and
// world.js are not Worker D's files):
//   import { MixamoClipPlayer, loadMixamoClip } from './modules/mixamo.js';
//   const anim = new MixamoClipPlayer(player);          // player.rig
//   await anim.loadClip('assets/animations/walk.glb', 'walk');
//   // ... in the animate loop, AFTER player.update(dt, input):
//   anim.update(dt);
//   // NPCs: const npcAnim = new MixamoClipPlayer(npc); // npc.rig
//   // ... AFTER world.update(dt) each frame: npcAnim.update(dt).
//   // Drive pose: anim.play('drive') while driving, anim.play('walk')
//   // on foot; anim.useProcedural() restores the current animation.
//
// PERFORMANCE
//   One AnimationMixer per animated rig; clips are small (a 1 s walk
//   at 30 fps is ~30 keyframes x ~10 tracks). No new meshes, no new
//   materials, no new textures, 0 extra triangles. The mixer only
//   writes the 10 pivots it owns.
//
// CLIP LIST — see MIXAMO_CLIP_LIST at the bottom of this file.
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Local clip folder (offline game — never a remote URL at runtime).
export const ANIMATIONS_DIR = 'assets/animations/';

// ---------------------------------------------------------------------------
// Joint map
// ---------------------------------------------------------------------------
// Mixamo bone -> pivot key in a rig map. A rig map is a flat object:
//   { root: THREE.Group, Spine?: Object3D, Head?: Object3D,
//     LeftArm?: Object3D, LeftForeArm?: Object3D, RightArm?: ...,
//     LeftUpLeg?: Object3D, LeftLeg?: Object3D, ... }
// characters.js exposes it as player.rig; city-people.js as npc.rig.
// Keys not present on a rig (NPC elbows/knees/torso) simply drop
// those tracks in retargetClip().
export const JOINT_MAP = Object.freeze({
  Spine: 'Spine',
  Head: 'Head',
  LeftArm: 'LeftArm',
  RightArm: 'RightArm',
  LeftForeArm: 'LeftForeArm',
  RightForeArm: 'RightForeArm',
  LeftUpLeg: 'LeftUpLeg',
  RightUpLeg: 'RightUpLeg',
  LeftLeg: 'LeftLeg',
  RightLeg: 'RightLeg',
});

// Bones that exist in a Mixamo clip but are deliberately NOT mapped
// (folded into a mapped pivot, or owned by the game). Listed so a
// reader can see the drop is a decision, not an oversight.
export const DROPPED_BONES = Object.freeze([
  'Hips', // root motion — owned by player.update() / world.js, not the clip
  'Spine1', 'Spine2', // folded into Spine (one torso pivot)
  'Neck', // folded into Head (no neck pivot)
  'LeftShoulder', 'RightShoulder', // clavicle — our shoulder pivot IS the arm
  'LeftHand', 'RightHand', // ride with the forearm
  'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', // no foot pivot
]);

// ---------------------------------------------------------------------------
// Rig maps
// ---------------------------------------------------------------------------
// Build a rig map from a player object (createPlayer() return value —
// it carries .rig since this round) or from its raw parts.
export function buildRigMapFromPlayer(player) {
  if (!player) return null;
  if (player.rig) return player.rig;
  if (player.parts) return buildRigMapFromParts(player.parts, player.group);
  return buildRigMapFromGroup(player.group || player);
}

// Build a rig map from a buildCharacter() parts object.
export function buildRigMapFromParts(parts, root) {
  if (!parts) return null;
  const rig = { root: root || null };
  if (parts.torsoPivot) rig.Spine = parts.torsoPivot;
  if (parts.headPivot) rig.Head = parts.headPivot;
  for (const side of ['L', 'R']) {
    const pre = side === 'L' ? 'Left' : 'Right';
    if (parts.legs && parts.legs[side]) {
      if (parts.legs[side].hip) rig[pre + 'UpLeg'] = parts.legs[side].hip;
      if (parts.legs[side].knee) rig[pre + 'Leg'] = parts.legs[side].knee;
    }
    if (parts.arms && parts.arms[side]) {
      if (parts.arms[side].shoulder) rig[pre + 'Arm'] = parts.arms[side].shoulder;
      if (parts.arms[side].elbow) rig[pre + 'ForeArm'] = parts.arms[side].elbow;
    }
  }
  return rig;
}

// Build a rig map from an NPC record (buildPeople() — it carries .rig
// since this round, and .legL/.legR/.armL/.armR/.head as fallback).
export function buildRigMapFromNPC(npc) {
  if (!npc) return null;
  if (npc.rig) return npc.rig;
  const rig = { root: npc.group || null };
  if (npc.head) rig.Head = npc.head;
  if (npc.legL) rig.LeftUpLeg = npc.legL;
  if (npc.legR) rig.RightUpLeg = npc.legR;
  if (npc.armL) rig.LeftArm = npc.armL;
  if (npc.armR) rig.RightArm = npc.armR;
  return rig;
}

// Build a rig map by name from any group: walk the group and pick up
// every descendant whose .name is a mapped Mixamo bone. This is how a
// future skinned-rig rebuild (or the bike rider) would plug in with no
// code change here — name the pivots, get a rig.
export function buildRigMapFromGroup(root) {
  if (!root || !root.traverse) return null;
  const rig = { root };
  root.traverse((obj) => {
    if (obj.name && JOINT_MAP[obj.name] && !rig[obj.name]) rig[obj.name] = obj;
  });
  return rig;
}

// Resolve "anything that can be a rig" to a rig map: player, NPC
// record, parts object, or a bare group. Returns null when nothing
// usable was passed (caller keeps the procedural animation).
export function getRigMap(owner) {
  if (!owner) return null;
  if (owner.rig) return owner.rig;
  if (owner.parts) return buildRigMapFromParts(owner.parts, owner.group);
  if (owner.legL || owner.armL || owner.head) return buildRigMapFromNPC(owner);
  if (owner.traverse) return buildRigMapFromGroup(owner);
  return null;
}

// ---------------------------------------------------------------------------
// Clip retargeting
// ---------------------------------------------------------------------------
function normaliseBoneName(rawName) {
  if (!rawName) return '';
  let name = String(rawName);
  // Blender keeps the Mixamo 'mixamorig:' prefix on FBX imports.
  const colon = name.lastIndexOf(':');
  if (colon >= 0) name = name.slice(colon + 1);
  // Blender de-duplication suffixes: 'LeftArm.001' -> 'LeftArm'.
  name = name.replace(/\.\d+$/, '');
  return name;
}

// Retarget a clip onto a rig map. Returns a NEW AnimationClip (the
// input clip is never mutated) whose tracks are named after our pivots
// and re-based on each track's first keyframe (see the header note on
// T-pose vs arms-down). Also returns a report of what was kept/dropped
// on clip.userData.retarget — useful in the harness and in the console
// the first time a real clip loads.
export function retargetClip(clip, rigMap, options = {}) {
  const relative = options.relative !== false; // re-base on first frame
  const kept = [];
  const dropped = [];
  const tracks = [];
  for (const track of clip.tracks || []) {
    let parsed = null;
    try { parsed = THREE.PropertyBinding.parseTrackName(track.name); } catch (e) { /* fall through */ }
    const bone = normaliseBoneName(parsed ? parsed.nodeName : track.name.split('.')[0]);
    const property = parsed ? parsed.propertyName : (track.name.split('.').pop() || '');
    const pivotKey = JOINT_MAP[bone];
    if (!pivotKey || !rigMap || !rigMap[pivotKey]) {
      dropped.push(track.name);
      continue;
    }
    if (property !== 'quaternion') {
      // Position/scale tracks are root motion — the game owns movement.
      dropped.push(track.name + ' (' + property + ')');
      continue;
    }
    // Clone the track and rename it to the pivot it drives. Our pivots
    // are named with the Mixamo bone name, so the name is usually
    // unchanged — the rename matters when the source bone was e.g.
    // 'mixamorig:LeftArm'.
    const values = track.values.slice();
    if (relative && track.values.length >= 4) {
      const q0 = new THREE.Quaternion(
        track.values[0], track.values[1], track.values[2], track.values[3]);
      q0.invert();
      const q = new THREE.Quaternion();
      for (let i = 0; i < values.length; i += 4) {
        q.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
        q.premultiply(q0);
        values[i] = q.x; values[i + 1] = q.y; values[i + 2] = q.z; values[i + 3] = q.w;
      }
    }
    const TrackCtor = track.constructor;
    const renamed = pivotKey + '.quaternion';
    const next = new TrackCtor(renamed, track.times.slice(), values);
    tracks.push(next);
    kept.push(renamed);
  }
  const out = new THREE.AnimationClip(clip.name || 'mixamo', clip.duration, tracks);
  // three r160's AnimationClip has no userData object yet — create it.
  out.userData = out.userData || {};
  out.userData.retarget = {
    sourceTracks: (clip.tracks || []).length,
    keptTracks: tracks.length,
    kept,
    dropped,
  };
  return out;
}

// ---------------------------------------------------------------------------
// Loading (local .glb files only — offline game, no external URLs)
// ---------------------------------------------------------------------------
const _loader = new GLTFLoader();

// Load one clip file and retarget it onto a rig. `url` may be a full
// path ('assets/animations/walk.glb') or a bare file name ('walk.glb',
// resolved under ANIMATIONS_DIR). Returns { clip, gltf, name } where
// clip is the RETARGETED clip (ready for a mixer) and gltf is the raw
// load result. `onReady` is called with the same object when the load
// succeeds; a failed load rejects (caller keeps procedural — see
// loadAllClips, which swallows failures per clip).
// The GLB is expected to carry exactly one animation (the Mixamo clip,
// converted FBX -> GLB in Blender — see MIXAMO_CLIP_LIST). If it
// carries several, the first is used and the rest are reported.
export async function loadMixamoClip(url, { targetRig = null, onReady = null, onError = null } = {}) {
  const resolved = url && url.includes('/') ? url : ANIMATIONS_DIR + url;
  let gltf;
  try {
    gltf = await _loader.loadAsync(resolved);
  } catch (err) {
    if (typeof onError === 'function') onError(err);
    throw err;
  }
  const result = useLoadedClip(gltf, targetRig);
  if (typeof onReady === 'function') onReady(result);
  return result;
}

// Parse a GLB from an ArrayBuffer (the harness path, and the path a
// future file-picker / drag-drop import would use). Same return shape
// as loadMixamoClip.
export async function loadMixamoClipFromBuffer(buffer, { targetRig = null, onReady = null } = {}) {
  const gltf = await _loader.parseAsync(buffer, '');
  const result = useLoadedClip(gltf, targetRig);
  if (typeof onReady === 'function') onReady(result);
  return result;
}

// Shared tail of the two loaders: pick the clip, retarget it.
export function useLoadedClip(gltf, targetRig) {
  const animations = (gltf && gltf.animations) || [];
  if (!animations.length) throw new Error('mixamo: GLB has no animations');
  const source = animations[0];
  const rigMap = targetRig ? getRigMap(targetRig) : null;
  const clip = rigMap ? retargetClip(source, rigMap) : source;
  return {
    clip,
    gltf,
    name: source.name || 'mixamo',
    sourceTrackCount: source.tracks.length,
    extraAnimations: animations.slice(1).map((a) => a.name),
  };
}

// Load a whole manifest — [{ name, file }] — skipping any file that
// fails (missing file, bad GLB) and reporting it, so one missing clip
// never takes the game down. Returns { clips: Map<name, clip>, missing: [] }.
export async function loadAllClips(manifest, { targetRig = null } = {}) {
  const clips = new Map();
  const missing = [];
  for (const entry of manifest || []) {
    try {
      const { clip } = await loadMixamoClip(entry.file, { targetRig });
      clips.set(entry.name, clip);
    } catch (err) {
      missing.push({ name: entry.name, file: entry.file, error: String(err && err.message || err) });
    }
  }
  return { clips, missing };
}

// One-shot helper matching the task's swap-in shape:
//   applyClipToRig(mixer, clip, rigMap) -> THREE.AnimationAction
// Retargets the clip onto the rig, creates the action on the given
// mixer (or on a fresh mixer over the rig root when mixer is null),
// starts it, and returns the action. The caller owns crossfading
// (see MixamoClipPlayer, which wraps this with fade in/out).
export function applyClipToRig(mixer, clip, rigMap) {
  const rig = rigMap && rigMap.root ? rigMap : getRigMap(rigMap);
  if (!rig || !rig.root) throw new Error('mixamo: applyClipToRig needs a rig with a root group');
  const useMixer = mixer || new THREE.AnimationMixer(rig.root);
  const retargeted = retargetClip(clip, rig);
  const action = useMixer.clipAction(retargeted);
  action.play();
  return action;
}

// ---------------------------------------------------------------------------
// Player — one mixer per rig, crossfades, procedural fallback
// ---------------------------------------------------------------------------
export class MixamoClipPlayer {
  // owner: a player object (createPlayer), an NPC record, a parts
  // object, or a bare group — anything getRigMap() accepts.
  constructor(owner, options = {}) {
    this.rigMap = getRigMap(owner);
    if (!this.rigMap || !this.rigMap.root) {
      throw new Error('mixamo: MixamoClipPlayer needs a rig (player.rig / npc.rig / group)');
    }
    this.mixer = new THREE.AnimationMixer(this.rigMap.root);
    this.clips = new Map(); // name -> retargeted AnimationClip
    this.current = null; // { name, action }
    this.fadeDuration = options.fadeDuration ?? 0.3;
    this.procedural = true; // true while no clip is driving the pivots
  }

  // Add an already-loaded clip (AnimationClip) under a name.
  addClip(clip, name) {
    const key = name || clip.name || 'clip';
    const retargeted = retargetClip(clip, this.rigMap);
    this.clips.set(key, retargeted);
    return retargeted;
  }

  // Load one local .glb file and register it under `name`.
  async loadClip(url, name) {
    const { clip } = await loadMixamoClip(url, { targetRig: this.rigMap });
    this.clips.set(name || clip.name, clip);
    return clip;
  }

  // Load one GLB from an ArrayBuffer (harness / import path).
  async loadClipFromBuffer(buffer, name) {
    const { clip } = await loadMixamoClipFromBuffer(buffer, { targetRig: this.rigMap });
    this.clips.set(name || clip.name, clip);
    return clip;
  }

  hasClip(name) { return this.clips.has(name); }
  get currentClipName() { return this.current ? this.current.name : null; }
  isMixamoActive() { return !this.procedural && !!this.current; }

  // Play a loaded clip, crossfading from whatever is playing.
  // Returns false (and leaves the procedural animation running) when
  // the clip is not loaded — the caller does NOT need to check first.
  play(name, { fadeDuration = this.fadeDuration, loop = true } = {}) {
    const clip = this.clips.get(name);
    if (!clip) return false;
    if (this.current && this.current.name === name && this.current.action.isRunning()) return true;
    const next = this.mixer.clipAction(clip);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.fadeIn(fadeDuration).play();
    if (this.current && this.current.action !== next) {
      this.current.action.fadeOut(fadeDuration);
    }
    this.current = { name, action: next };
    this.procedural = false;
    return true;
  }

  // Crossfade to another loaded clip. Same false-when-missing contract.
  crossfadeTo(name, fadeDuration = this.fadeDuration) {
    return this.play(name, { fadeDuration });
  }

  // Stop the clip (faded) and hand the pivots back to the procedural
  // animation. The next game frame's player.update() / world.update()
  // re-poses the pivots procedurally — nothing else to clean up.
  // The faded-out action is deactivated once its weight reaches ~0
  // (see update()): a weight-0 action left active would keep its
  // binding on the pivots and fight the procedural pose.
  stop({ fadeDuration = this.fadeDuration } = {}) {
    if (this.current) {
      this.current.action.fadeOut(fadeDuration);
      this._stopping = this.current.action;
      this.current = null;
    }
    this.procedural = true;
    return true;
  }

  // Alias that reads as intent at the call site.
  useProcedural(options) { return this.stop(options); }

  // Call ONCE per frame, AFTER the game's own update for this rig
  // (player.update / world.update), so the clip pose overwrites the
  // procedural pose instead of the other way round.
  update(dt) {
    this.mixer.update(dt || 0);
    // Deactivate a faded-out action once its weight is ~0, so the
    // procedural pose owns the pivots again (see stop()).
    if (this._stopping) {
      try {
        if (this._stopping.getEffectiveWeight() <= 0.01) {
          this._stopping.stop();
          this._stopping = null;
        }
      } catch (e) { this._stopping = null; }
    }
    return this.currentClipName;
  }
}

// ---------------------------------------------------------------------------
// Procedural seated / drive pose (fallback when no drive clip is loaded)
// ---------------------------------------------------------------------------
// The bike rider in vehicles.js is a separate static build, so this
// pose is for the PLAYER rig (cutscenes, or the moment before the
// rider swap). Values match the pose language characters.js already
// uses (jump/crouch): hips folded, knees bent, arms forward to the
// grips, torso leaning in. Call it once per frame while driving if no
// 'drive' clip is playing, or once to hold the pose.
export function applySeatedPose(rigMap, { gripReach = 1.0 } = {}) {
  const rig = rigMap && rigMap.root ? rigMap : getRigMap(rigMap);
  if (!rig) return false;
  const set = (key, x, y = 0, z = 0) => {
    const p = rig[key];
    if (p) p.rotation.set(x, y, z);
  };
  set('Spine', 0.28 * gripReach);
  set('LeftUpLeg', -1.25); set('RightUpLeg', -1.25);
  set('LeftLeg', 1.35); set('RightLeg', 1.35);
  set('LeftArm', -1.05 * gripReach); set('RightArm', -1.05 * gripReach);
  set('LeftForeArm', -0.45); set('RightForeArm', -0.45);
  set('Head', 0.12);
  return true;
}

// ---------------------------------------------------------------------------
// Test helper — a clip authored in OUR rig space (first frame identity,
// so retargetClip's re-base is a no-op). Used by the harness only; the
// game never calls it. It proves load -> retarget -> play without any
// downloaded file.
// ---------------------------------------------------------------------------
export function createTestClip(name = 'test-walk', duration = 1) {
  const q = (x, y, z, w) => [x, y, z, w];
  const armSwing = (amp) => {
    // LeftArm swings forward/back about X: identity -> -amp -> identity.
    const s = Math.sin(amp);
    return q(s * 0.5, 0, 0, Math.cos(amp * 0.5));
  };
  return new THREE.AnimationClip(name, duration, [
    new THREE.QuaternionKeyframeTrack('LeftArm.quaternion',
      [0, duration / 2, duration],
      [...q(0, 0, 0, 1), ...armSwing(0.6), ...q(0, 0, 0, 1)]),
    new THREE.QuaternionKeyframeTrack('RightArm.quaternion',
      [0, duration / 2, duration],
      [...q(0, 0, 0, 1), ...armSwing(-0.6), ...q(0, 0, 0, 1)]),
    new THREE.QuaternionKeyframeTrack('LeftUpLeg.quaternion',
      [0, duration / 2, duration],
      [...q(0, 0, 0, 1), ...armSwing(-0.55), ...q(0, 0, 0, 1)]),
    new THREE.QuaternionKeyframeTrack('Spine.quaternion',
      [0, duration / 2, duration],
      [...q(0, 0, 0, 1), ...q(0.05, 0, 0, 0.99875), ...q(0, 0, 0, 1)]),
  ]);
}

// ---------------------------------------------------------------------------
// MIXAMO CLIP LIST — what the owner downloads once he signs in
// ---------------------------------------------------------------------------
// HOW TO DOWNLOAD (owner, in the browser — no agent can do this step):
//   1. Go to https://www.mixamo.com/ and sign in with his own Adobe ID
//      (free Adobe ID; no Creative Cloud plan needed). Do NOT share the
//      password with anyone — he types it himself in the browser.
//   2. Characters tab -> use one of the Mixamo starter characters to
//      preview (our own Arslan/Sara models are NOT uploaded — the clips
//      are retargeted onto our pivot rig by this file, so no upload of
//      our characters is needed).
//   3. Animations tab -> open each search link below, click the clip
//      with the exact name in the "Pick this" column, preview it.
//   4. Download button, with THESE settings every time:
//        Format: FBX Binary (.fbx) — Mixamo does NOT offer a GLB
//          download (only FBX Binary and Collada .dae). GLB comes
//          from the Blender step below; do not pick Collada.
//        Skin: Without Skin (animation only — much smaller; the one
//          exception is none here, we never need the Mixamo mesh).
//        Frames Per Second: 30.  Keyframe Reduction: none.
//        In Place: TICKED for walk / run (so the character moves on
//          the spot and the GAME moves it — otherwise the clip's root
//          motion fights player.update()). Unticked for idle / jump /
//          sit / talk (they do not travel).
//        Overdrive / Character Arm-Space: leave at default.
//   5. Convert each .fbx to .glb in Blender (free): File > Import >
//      FBX, then File > Export > glTF 2.0 (.glb), Format: GLB. Keep
//      the file name in the "Save as" column. No other change — the
//      bone names (mixamorig:Hips etc.) are kept, and retargetClip()
//      strips the prefix.
//   6. Put the .glb files in grand-city-chase/assets/animations/ and
//      tell the parent agent — the wiring step (index.html / world.js)
//      then loads them with loadMixamoClip().
//   Licence (Adobe/Mixamo FAQ, checked 29 Nov 2026): the animations
//   are free with an Adobe ID and royalty-free for personal and
//   commercial projects. The downloaded .fbx/.glb files live in OUR
//   repo (assets/animations/) and are NOT re-shared or re-sold.
//
//   8 clips total. Walk / run / idle / jump are the player core;
//   drive is the seated bike pose; sit + talk are the NPC variations
//   (chat pairs + the sitting NPC), and the 8th is a second walk so
//   NPCs do not all walk identically.
export const MIXAMO_CLIP_LIST = Object.freeze([
  {
    id: 'walk', file: 'walk.glb', pick: 'Walking',
    url: 'https://www.mixamo.com/#/?page=1&query=walking',
    usedBy: 'Player Arslan + Sara (on foot, walk speed); NPC walkers (same clip, different speed/phase)',
    inPlace: true, notes: 'The main walk loop. Loop: yes.',
  },
  {
    id: 'run', file: 'run.glb', pick: 'Running',
    url: 'https://www.mixamo.com/#/?page=1&query=running',
    usedBy: 'Player Arslan + Sara (sprint)',
    inPlace: true, notes: 'Sprint loop. Loop: yes.',
  },
  {
    id: 'idle', file: 'idle.glb', pick: 'Idle',
    url: 'https://www.mixamo.com/#/?page=1&query=idle',
    usedBy: 'Player Arslan + Sara (standing still); NPCs standing',
    inPlace: false, notes: 'Standing idle loop. Loop: yes.',
  },
  {
    id: 'jump', file: 'jump.glb', pick: 'Jumping',
    url: 'https://www.mixamo.com/#/?page=1&query=jumping',
    usedBy: 'Player Arslan + Sara (jump action)',
    inPlace: false, notes: 'One-shot (not a loop). Play once per jump.',
  },
  {
    id: 'drive', file: 'drive.glb', pick: 'Driving (seated, hands forward)',
    url: 'https://www.mixamo.com/#/?page=1&query=driving',
    usedBy: 'Player rig seated pose on the bike (hands on grips); bike rider reference',
    inPlace: false,
    notes: 'Search "driving" and pick the seated clip with hands forward (if the library shows a motorcycle/driving clip, take that one; otherwise take the seated "Sitting" clip and use the procedural applySeatedPose() fallback in this file). Loop: yes (hold pose).',
  },
  {
    id: 'sit', file: 'sit.glb', pick: 'Sitting',
    url: 'https://www.mixamo.com/#/?page=1&query=sitting',
    usedBy: 'NPC sitting on the downtown bench (and chat-pair sitters later)',
    inPlace: false, notes: 'Seated idle. Loop: yes.',
  },
  {
    id: 'talk', file: 'talk.glb', pick: 'Talking',
    url: 'https://www.mixamo.com/#/?page=1&query=talking',
    usedBy: 'NPC chat pairs (downtown + bazaar) — replaces the procedural arm-gesture chat',
    inPlace: false, notes: 'Talking/gesturing idle. Loop: yes.',
  },
  {
    id: 'walk2', file: 'walk-casual.glb', pick: 'Casual Walk (second walk)',
    url: 'https://www.mixamo.com/#/?page=1&query=walk',
    usedBy: 'NPC walkers — second walk variant so not all 40 walkers move identically',
    inPlace: true,
    notes: 'On the search page pick a DIFFERENT walk from clip 1 (e.g. one listed as a casual / relaxed walk). If no second walk reads well, skip this clip — the game works with 7. Loop: yes.',
  },
]);

// Default manifest for loadAllClips(): name + file per clip above.
export const MIXAMO_MANIFEST = Object.freeze(
  MIXAMO_CLIP_LIST.map((c) => ({ name: c.id, file: c.file })),
);
