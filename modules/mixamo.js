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
//   LeftForeArm          player elbow pivot            NPC elbow pivot (R15
//   RightForeArm         player elbow pivot            W7: two-segment arms
//                                                      — kept for NPCs).
//   LeftUpLeg            player/NPC hip pivot
//   RightUpLeg           player/NPC hip pivot
//   LeftLeg              player knee pivot             NPC knee pivot (R15
//   RightLeg             player knee pivot             W7: two-segment legs
//                                                      — kept for NPCs).
//   LeftFoot / RightFoot — (dropped)                   No foot pivot; the shoe
//   LeftToeBase /        — (dropped)                   rides with the shin.
//   RightToeBase
//   LeftHand / RightHand — (dropped)                   The hand rides with the
//                                                      forearm.
//
//   In short, the PLAYER gets the full map (torso, head, shoulders,
//   elbows, hips, knees); an NPC gets the same joint map (head,
//   shoulders, ELBOWS, hips, KNEES, spine — R15 W7: the procedural rig
//   is two-segment now, so no joint track is dropped for NPCs).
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
//   3. RELATIVE ROTATION (locomotion clips) / ABSOLUTE POSE (pose
//      clips): a Mixamo clip is authored on a T-pose bind (arms out
//      sideways); our rig's rest pose is arms DOWN. Copying the clip's
//      quaternions verbatim would hold the arms out sideways at rest.
//      So each kept track is re-based on a REFERENCE pose and the
//      result is conjugated into our rig's frame — the exact reference
//      and conjugation per track are the ROUND 6 frame maps (see the
//      note above retargetClip): frame 0 for spine/head/arms and the
//      STRAIGHTEST keyframe for the four leg tracks, conjugated by
//      RotY(+90) for arms and RotZ(180) for legs. Loop continuity is
//      preserved (a seamless source loop stays seamless: q'(end) ==
//      q'(start) whenever q(end) == q(0)). A clip authored directly in
//      OUR rig space (the harness dummy clip) is unaffected: its thigh
//      quaternions sit at identity, so isMixamoClip() reads it as
//      rig-space and it gets the old behaviour — frame-0 re-base, no
//      conjugation — and its first frame is already identity, so the
//      re-base is a no-op. POSE clips (drive, sit —
//      relative:false in MIXAMO_CLIP_LIST) are NOT re-based on frame 0:
//      they are re-based on the SKELETON REST pose, so their absolute
//      seated pose survives, with the pose-mode frame maps.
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
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { rakatBowK, rakatSujudK, RAKAT_DURATION, PRAYER_BOW_RAD } from './city-mosque.js'; // ROUND 14 (W14): shared prayer-cycle timing — ROUND 15 FOLLOW-UP (W15): the 9 s rakat (stand -> bow -> stand -> prostration); the older 6 s prayerBowK is kept by city-mosque.js for its other callers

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
// Keys not present on a rig simply drop those tracks in
// retargetClip(). ROUND 15 (W7): the procedural NPC rig now HAS
// Spine / LeftLeg / RightLeg / LeftForeArm / RightForeArm (knee,
// elbow, torso pivots), so those tracks survive on the fallback too.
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
// ROUND 15 (W7 — NO ROBOTS, finding f): the fallback branch maps the
// knee / elbow / torso pivots too (LeftLeg / LeftForeArm / Spine) —
// the procedural rig HAS them now, so a clip retargeted onto a
// procedural NPC keeps its knee/elbow/torso tracks instead of
// dropping them and reading stiff.
export function buildRigMapFromNPC(npc) {
  if (!npc) return null;
  if (npc.rig) return npc.rig;
  const rig = { root: npc.group || null };
  if (npc.head) rig.Head = npc.head;
  if (npc.torso) rig.Spine = npc.torso;
  if (npc.legL) rig.LeftUpLeg = npc.legL;
  if (npc.legR) rig.RightUpLeg = npc.legR;
  if (npc.armL) rig.LeftArm = npc.armL;
  if (npc.armR) rig.RightArm = npc.armR;
  if (npc.legLShin) rig.LeftLeg = npc.legLShin;
  if (npc.legRShin) rig.RightLeg = npc.legRShin;
  if (npc.armLFore) rig.LeftForeArm = npc.armLFore;
  if (npc.armRFore) rig.RightForeArm = npc.armRFore;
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
// ROUND 7 (Job 1 fix — the round-6 frozen player): an ALREADY-BUILT
// rig map ({ root, Spine, Head, LeftUpLeg, ... }) must be recognised
// as one. Before this, getRigMap(rigMap) fell through every branch
// (a rig map has no .rig/.parts/.legL and no .traverse) and returned
// null — so useLoadedClip stored the RAW Mixamo clip for the player,
// the round-6 retargeter was bypassed entirely, and the player played
// Mixamo bind-frame quaternions verbatim (arms stuck ~70 deg forward,
// elbows/knees never flexing on X — the "robot" look the owner
// reported). Proved by the console: PropertyBinding "No target node
// found" warnings for Hips/Spine1/Neck/Hand tracks that retargetClip
// would have dropped.
export function getRigMap(owner) {
  if (!owner) return null;
  if (owner.root && (owner.Spine || owner.Head || owner.LeftUpLeg || owner.LeftArm)) return owner;
  if (owner.rig) return owner.rig;
  if (owner.parts) return buildRigMapFromParts(owner.parts, owner.group);
  if (owner.legL || owner.armL || owner.head) return buildRigMapFromNPC(owner);
  if (owner.traverse) return buildRigMapFromGroup(owner);
  return null;
}

// ---------------------------------------------------------------------------
// ROUND 6 (Worker E) — RETARGET FRAME MAPS (why the conjugations exist)
// ---------------------------------------------------------------------------
// Worker B measured (harness check-clip-plausibility, round 6) that the
// round-4 retargeter played 6 of the 8 clips wrong on the player rig.
// The causes are all frame mismatches between the Mixamo skeleton and
// our pivot rig, and the fixes are conjugations / re-base choices in
// retargetClip() below — no per-clip constants, no re-downloads:
//   * ARMS flap sideways (wrist X-span >> Z-span), elbows never flex
//     forward — the Mixamo arm-bone flexion axis is the bone's LOCAL Z,
//     our pivots flex about X. FIX (locomotion clips): conjugate the
//     four arm-track relative quaternions by RotY(+90 deg):
//     q' = Ry(+90) . q . Ry(-90). B verified on walk: wrist Z-span
//     0.50-0.56 vs X-span 0.09, LeftArm.x [-0.42, +0.37],
//     contralateral phase corr +0.85, elbows flex forward to -0.34.
//     RotY(-90) is WRONG (mirrored phase) — never use it.
//   * KNEES invert (one leg's shin forward) — per-track first-frame
//     re-basing shifts each leg's zero apart: at t=0 the two knees sit
//     in different poses. FIX: re-base each LEG track on its
//     STRAIGHTEST keyframe (straightestKeyframeIndex: the keyframe
//     where the limb points straightest — a shin closest to the thigh
//     direction, a thigh closest to straight down), AND conjugate the
//     leg relative quaternions by RotZ(180 deg). The conjugation is the
//     frame map: the Mixamo thigh's rest orientation IS a 180 deg
//     rotation about Z (measured from the GLB skeleton), so the Mixamo
//     leg-local X axis points opposite our pivot X — without it the
//     re-based knee reads backwards (verified: straightest re-base
//     alone gives knee ranges [-1.04, 0] — fully inverted; with the
//     conjugation they read [0, +1.04]). NOTE on B's prescription: B
//     wrote "straightest = quaternion closest to identity", but that
//     does NOT measure straightness for the thighs — a thigh's absolute
//     quaternion sits ~pi from identity at EVERY keyframe (its rest IS
//     a pi rotation), so "closest to identity" picks an arbitrary
//     keyframe (verified: it leaves the jump thigh max at 0.646 rad,
//     failing the harness's 0.5 tuck check, and its keyframe sits
//     0.27-1.47 rad off straight). The implementation measures
//     straightness directly as limb-axis deflection. For the shins
//     both rules pick the same keyframe, so nothing changes there.
//   * POSE clips (drive, sit) lose their pose — re-basing on frame 0
//     zeroes a seated pose (sit hips/knees max 0.073 rad: the NPC
//     "sits" standing up). FIX: relative:false (see MIXAMO_CLIP_LIST)
//     keeps the ABSOLUTE pose: each track is re-based on the SKELETON
//     REST pose (q_rest^-1 . q(t), rest quaternions read from the GLB
//     by useLoadedClip) instead of frame 0. A verbatim copy of the
//     absolute quaternions is WRONG (thigh Euler z ~ +/-3.0 rad — the
//     pi rest flip — trips the range check and points the leg
//     backwards); the rest-relative rotation plus the frame maps below
//     reproduces the true seated pose on the rig (verified in the
//     harness: sit thighs forward, knees 1.55/1.60 rad, arms in the
//     lap, elbows -1.09/-0.72).
//   * ELBOWS in locomotion clips: frame-0 re-basing erases the elbow's
//     base bend, because the elbow's zero is STRAIGHT and in a run the
//     elbow never straightens — the source run elbow stays bent
//     1.32-2.13 rad for the whole clip (unsigned segment angle,
//     measured on the raw GLB). Frame-0 re-basing plays only the
//     deviation from frame 0 (played run elbow max 0.39 rad vs source
//     1.84, and the residual reads as hyperextension to +0.38). FIX:
//     the FOREARMS (only) re-base on the SKELETON REST pose in
//     locomotion clips too — rest is straight, so the true bend
//     survives — with the same mirror conjugation as the pose clips
//     (Ry(-90) left / Ry(+90) right), because the reference is the
//     same. The SHOULDERS stay on frame 0 + Ry+90: a shoulder swing
//     is a relative rotation, so any fixed reference preserves it,
//     and frame 0 of a clip IS the natural stance (arms down — the
//     T-pose is only the bind, not frame 0). Without a rest pose the
//     forearms fall back to frame 0 + Ry+90 and the report says so
//     ('rest-missing-frame0').
//     relative rotation is expressed in the bone's local frame AT THE
//     REFERENCE POSE. Locomotion clips re-base on a frame-0 /
//     straightest pose, whose local frame needs only the axis remap
//     (arms Ry+90 both sides, legs Rz180). Pose clips re-base on the
//     T-pose rest, whose local frame is 90 deg off ours: the SHOULDERS
//     need the T-pose -> arms-down map (RotZ(-90) left / RotZ(+90)
//     right) and the ELBOWS need the mirror flexion-axis map
//     (RotY(-90) left / RotY(+90) right — the two forearms' local Z
//     axes are mirrored, so one conjugation cannot flex both forward;
//     verified: Ry+90 on both leaves the left elbow hyperextended at
//     +1.09). Spine/Head need no conjugation in either mode (their
//     accumulated rest is ~0.15 rad).
//   * Clips NOT from Mixamo (their thigh quaternions sit at identity
//     — e.g. the harness dummy createTestClip, authored in OUR rig
//     space) get the old behaviour: frame-0 re-base, no conjugation.
//     The frame maps above are Mixamo-skeleton facts, not general ones.
//     Detection is by DATA (isMixamoClip, below), not by track name:
//     the GLB track names carry no 'mixamorig:' prefix — Blender
//     strips it on FBX -> GLB conversion — so a prefix check reads
//     every Mixamo clip as rig-authored and silently skips all maps.
// ---------------------------------------------------------------------------

// Frame-map conjugations (see the ROUND 6 note above). Created once.
const _RY90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const _RYM90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
const _RZ180 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
const _RZM90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
const _RZP90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);

const LEG_PIVOTS = new Set(['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']);
const ARM_PIVOTS = new Set(['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm']);
const SHOULDER_PIVOTS = new Set(['LeftArm', 'RightArm']);
const ELBOW_PIVOTS = new Set(['LeftForeArm', 'RightForeArm']);
const _UP = new THREE.Vector3(0, 1, 0);
const _DOWN = new THREE.Vector3(0, -1, 0);

// Straightest keyframe for a leg track: the keyframe where the limb
// points straightest. The limb direction at keyframe i is q_i . (+Y)
// (the child joint sits at +Y in the bone's local frame — verified
// from the GLB skeleton). A shin is straight when that direction
// aligns with the thigh direction (+Y in the thigh frame); a thigh is
// straight when it points straight down (-Y in the hips frame).
// Returns the keyframe index (0 when the track is too short to choose).
function straightestKeyframeIndex(values, isThigh) {
  const n = Math.floor(values.length / 4);
  if (n < 2) return 0;
  const target = isThigh ? _DOWN : _UP;
  const q = new THREE.Quaternion();
  const d = new THREE.Vector3();
  let best = 0, bestScore = Infinity;
  for (let i = 0; i < n; i++) {
    q.set(values[i * 4], values[i * 4 + 1], values[i * 4 + 2], values[i * 4 + 3]);
    d.copy(_UP).applyQuaternion(q);
    const score = Math.acos(THREE.MathUtils.clamp(d.dot(target), -1, 1));
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return best;
}

// Is this clip authored in Mixamo's bind frame? The GLB track names
// carry NO 'mixamorig:' prefix — Blender strips it on the FBX -> GLB
// conversion, so the prefix cannot answer this (a prefix check reads
// every one of our 8 GLBs as rig-authored and silently skips every
// frame map — which is exactly what the first ROUND 6 run did: walk/
// run/jump numbers came back byte-identical to the broken retargeter
// while only the pose clips changed). The DATA can: a Mixamo thigh's
// quaternions sit ~pi from identity at EVERY keyframe, because its
// bind orientation is RotZ(pi) relative to our rig (measured on all
// 8 GLBs: UpLeg min angle-to-identity 2.46–3.14 rad — jump's right
// thigh is the lowest, still far above pi/2). A clip authored in our
// rig space starts at its rest pose, so its thigh passes through
// identity (min angle ~0), and an already-retargeted clip does too
// (its straightest keyframe maps to identity) — so this test is also
// safe against double-retargeting: a second pass reads rig-space and
// skips the maps. The SHINS cannot decide this (a Mixamo shin's bind
// is only ~0.08 rad from identity), and neither can the arms
// (~0.21 rad) — the THIGHS are the signal. Threshold pi/2 sits
// halfway between the two populations (0 and ~2.5+), so it is not a
// tuned constant.
const _IDENTITY_Q = new THREE.Quaternion();
function isMixamoClip(clip) {
  const q = new THREE.Quaternion();
  for (const track of clip.tracks || []) {
    let parsed = null;
    try { parsed = THREE.PropertyBinding.parseTrackName(track.name); } catch (e) { /* fall through */ }
    const bone = normaliseBoneName(parsed ? parsed.nodeName : track.name.split('.')[0]);
    if (!bone.includes('UpLeg')) continue; // thighs only — see above
    if (!track.values || track.values.length < 4) continue;
    let minAngle = Infinity;
    for (let i = 0; i < track.values.length; i += 4) {
      q.set(track.values[i], track.values[i + 1], track.values[i + 2], track.values[i + 3]);
      const a = q.angleTo(_IDENTITY_Q);
      if (a < minAngle) minAngle = a;
    }
    if (minAngle > Math.PI / 2) return true;
  }
  return false;
}

// Read the skeleton rest pose (bone node local quaternions) out of a
// loaded GLB. Only the mapped pivots are kept. Returns null when the
// GLB has no usable skeleton (the pose-clip fallback in retargetClip
// then applies). The rest pose is what a relative:false clip is
// re-based on: q_rest^-1 . q(t) is the pose relative to the T-pose
// bind, which is the absolute seated pose in our rig's terms once the
// frame conjugations in retargetClip are applied.
export function extractRestPose(gltf) {
  if (!gltf || !gltf.scene || !gltf.scene.traverse) return null;
  const rest = {};
  gltf.scene.traverse((obj) => {
    if (!obj || !obj.name || !obj.quaternion) return;
    const bone = normaliseBoneName(obj.name);
    if (JOINT_MAP[bone] && !rest[bone]) rest[bone] = obj.quaternion.clone();
  });
  return Object.keys(rest).length ? rest : null;
}

// Resolve the `relative` flag for a clip: an explicit option wins, then
// the manifest entry for the clip name (drive/sit are absolute poses —
// the manifest is the source of truth for the 8 known ids), then the
// flag stashed on the clip by useLoadedClip (covers a custom clip
// whose load knew the flag), then the default (relative). The manifest
// MUST come before the stash: a clip loaded without a name (the NPC
// harness path) is stashed as relative by default, and only the
// manifest entry for its name at addClip time knows it is a pose clip.
export function resolveClipRelative(name, options = {}, clip = null) {
  if (options && options.relative !== undefined) return options.relative !== false;
  if (name) {
    const entry = MIXAMO_CLIP_LIST.find((c) => c.id === name);
    if (entry && entry.relative !== undefined) return entry.relative !== false;
  }
  if (clip && clip.userData && clip.userData.clipRelative !== undefined) return clip.userData.clipRelative !== false;
  return true;
}

function manifestEntryForFile(url) {
  if (!url) return null;
  const base = String(url).split('/').pop();
  return MIXAMO_CLIP_LIST.find((c) => c.file === base) || null;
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
// input clip is never mutated) whose tracks are named after our pivots.
// See the ROUND 6 note above for the frame maps. In short:
//   * RELATIVE clips (walk/run/idle/jump/talk, the default): each kept
//     track is re-based on a reference pose — frame 0 for spine/head/
//     arms, the STRAIGHTEST keyframe for the four leg tracks — and the
//     relative rotation is conjugated into our rig's frame (arms
//     Ry+90, legs Rz180). A clip authored directly in OUR rig space
//     (no pi-bound thigh, e.g. the harness dummy clip) skips the
//     Mixamo frame maps: its first frame is already identity, so the
//     frame-0 re-base is a no-op and it plays unchanged.
//   * POSE clips (drive/sit, relative:false): each track is re-based
//     on the SKELETON REST pose (options.restPose, read from the GLB
//     by useLoadedClip), so the absolute seated pose is kept, with the
//     pose-mode frame maps (shoulders Rz-/+90, elbows mirror Ry-/+90,
//     legs Rz180). Without a rest pose the clip falls back to a frame-0
//     re-base (the pose is lost, and the report below says so) rather
//     than copying absolute quaternions verbatim, which would point
//     the legs backwards (thigh Euler z ~ +/-3.0 rad).
// The report on clip.userData.retarget records what was kept/dropped,
// which reference each track was re-based on, and whether the clip is
// relative — useful in the harness and in the console the first time a
// real clip loads.
export function retargetClip(clip, rigMap, options = {}) {
  const relative = options.relative !== false; // re-base on first frame
  // ROUND 6 (Worker A — NPC sit clip): pivot keys to skip entirely
  // (e.g. the sitter's legs — the procedural -1.35 fold in world.js
  // must survive, or the clip would hang the legs straight down and
  // the feet would clip under the ground).
  const exclude = new Set(Array.isArray(options.exclude) ? options.exclude : []);
  const restPose = options.restPose || null; // { bone: Quaternion } from the GLB skeleton
  // A Mixamo clip is detected by DATA (isMixamoClip, above): its
  // thigh quaternions sit ~pi from identity. Clips authored in OUR
  // rig space (no pi-bound thigh) skip the Mixamo frame maps.
  const isMixamo = isMixamoClip(clip);
  const kept = [];
  const dropped = [];
  const tracks = [];
  const rebase = {};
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
    if (exclude.has(pivotKey)) {
      dropped.push(track.name + ' (excluded)');
      continue;
    }
    if (property !== 'quaternion') {
      // Position/scale tracks are root motion — the game owns movement.
      dropped.push(track.name + ' (' + property + ')');
      continue;
    }
    const values = track.values.slice();
    const isLeg = LEG_PIVOTS.has(pivotKey);
    const isArm = ARM_PIVOTS.has(pivotKey);
    const isLeft = pivotKey.startsWith('Left');
    // --- reference pose for this track (see the ROUND 6 note) ---
    // A malformed track (< 1 keyframe) keeps identity as its reference
    // and is copied unchanged below.
    const hasKeyframe = track.values.length >= 4;
    let qRef = new THREE.Quaternion();
    let rebaseKind = 'frame0';
    let elbowRestRef = false; // forearm re-based on the skeleton rest pose
    if (!relative) {
      // POSE CLIP: absolute pose, re-based on the skeleton rest pose.
      if (restPose && restPose[bone]) {
        qRef = restPose[bone];
        rebaseKind = 'rest';
      } else if (hasKeyframe) {
        // No skeleton rest available (raw clip, no GLB) — fall back to
        // frame 0 so the clip still plays instead of exploding; the
        // pose is lost, and the report says so (see below).
        qRef = new THREE.Quaternion(track.values[0], track.values[1], track.values[2], track.values[3]);
        rebaseKind = 'rest-missing-frame0';
      } else {
        rebaseKind = 'rest-missing-empty';
      }
    } else if (isMixamo && isLeg) {
      // LOCOMOTION, leg track: re-base on the straightest keyframe.
      const idx = straightestKeyframeIndex(track.values, bone.includes('UpLeg'));
      if (hasKeyframe) {
        qRef = new THREE.Quaternion(
          track.values[idx * 4], track.values[idx * 4 + 1], track.values[idx * 4 + 2], track.values[idx * 4 + 3]);
      }
      rebaseKind = 'straightest:' + idx;
    } else if (isMixamo && ELBOW_PIVOTS.has(pivotKey)) {
      // LOCOMOTION, ELBOW: the elbow's zero is STRAIGHT, and in a run
      // the elbow never straightens — the source run elbow stays bent
      // 1.32–2.13 rad for the whole clip — so NO keyframe in the clip
      // can serve as the zero. Re-basing on frame 0 erases the base
      // bend (played run elbow max 0.39 rad vs source 1.84, and the
      // residual reads as hyperextension to +0.38). Re-base on the
      // skeleton rest pose instead (straight, like the pose clips);
      // fall back to frame 0 when no rest pose is available, flagged
      // in the report ('rest-missing-frame0').
      if (restPose && restPose[bone]) {
        qRef = restPose[bone];
        rebaseKind = 'rest';
        elbowRestRef = true;
      } else if (hasKeyframe) {
        qRef = new THREE.Quaternion(track.values[0], track.values[1], track.values[2], track.values[3]);
        rebaseKind = 'rest-missing-frame0';
      } else {
        rebaseKind = 'rest-missing-empty';
      }
    } else if (hasKeyframe) {
      qRef = new THREE.Quaternion(track.values[0], track.values[1], track.values[2], track.values[3]);
    }
    rebase[pivotKey] = rebaseKind;
    // --- frame map for this track (Mixamo only, see ROUND 6 note) ---
    let K = null;
    if (isMixamo) {
      if (!relative) {
        if (SHOULDER_PIVOTS.has(pivotKey)) K = isLeft ? _RZM90 : _RZP90;
        else if (ELBOW_PIVOTS.has(pivotKey)) K = isLeft ? _RYM90 : _RY90;
        else if (isLeg) K = _RZ180;
      } else if (ELBOW_PIVOTS.has(pivotKey) && elbowRestRef) {
        // Elbow re-based on the rest pose: same reference as the pose
        // clips, so the same mirror conjugation (Ry-/+90).
        K = isLeft ? _RYM90 : _RY90;
      } else {
        if (isArm) K = _RY90;
        else if (isLeg) K = _RZ180;
      }
    }
    // --- apply: q'(t) = K . (qRef^-1 . q(t)) . K^-1 ---
    // A malformed track (< 1 keyframe) is copied unchanged.
    if (hasKeyframe) {
      const qRefInv = qRef.clone().invert();
      const Kinv = K ? K.clone().invert() : null;
      const q = new THREE.Quaternion();
      for (let i = 0; i < values.length; i += 4) {
        q.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
        q.premultiply(qRefInv);
        if (K) { q.premultiply(K); q.multiply(Kinv); }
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
    relative,
    isMixamo,
    rebase,
  };
  return out;
}

// ---------------------------------------------------------------------------
// Loading (local .glb files only — offline game, no external URLs)
// ---------------------------------------------------------------------------
const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _v3 = new THREE.Vector3(); // scratch for scaleHipsPositionTrack
// Scratch objects for the Round-8 life overlay in SkinnedClipPlayer
// (idle sway / head look / torso counter-rotation / swing scaling).
// Module-level so the per-frame overlay allocates nothing.
const _ovQ = new THREE.Quaternion();
const _ovQ2 = new THREE.Quaternion();
const _ovE = new THREE.Euler();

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
// `name` / `relative`: the clip's manifest id and its relative flag.
// When omitted they are resolved from the file name against
// MIXAMO_CLIP_LIST (so drive/sit load as absolute poses); pass them
// explicitly when the caller knows the clip (loadAllClips does).
export async function loadMixamoClip(url, { targetRig = null, onReady = null, onError = null, name = null, relative = undefined, exclude = null } = {}) {
  const resolved = url && url.includes('/') ? url : ANIMATIONS_DIR + url;
  let gltf;
  try {
    // R32 (Dec 6 — first-load fix): loadAsync has no timeout — a stalled
    // fetch hung the clip loader forever. 20 s, then fail like any other
    // load error (loadAllClips swallows per-clip failures).
    gltf = await Promise.race([
      _loader.loadAsync(resolved),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Mixamo clip load timed out: ' + resolved)), 20000)),
    ]);
  } catch (err) {
    if (typeof onError === 'function') onError(err);
    throw err;
  }
  const entry = manifestEntryForFile(url);
  const clipName = name || (entry ? entry.id : null);
  const result = useLoadedClip(gltf, targetRig, { name: clipName, relative, exclude });
  if (typeof onReady === 'function') onReady(result);
  return result;
}

// Parse a GLB from an ArrayBuffer (the harness path, and the path a
// future file-picker / drag-drop import would use). Same return shape
// as loadMixamoClip. Pass `name` (the manifest id) when the caller
// knows it — that is how a pose clip (drive/sit) is recognised as
// absolute; without it the clip loads as relative motion.
export async function loadMixamoClipFromBuffer(buffer, { targetRig = null, onReady = null, name = null, relative = undefined, exclude = null } = {}) {
  const gltf = await _loader.parseAsync(buffer, '');
  const result = useLoadedClip(gltf, targetRig, { name, relative, exclude });
  if (typeof onReady === 'function') onReady(result);
  return result;
}

// Shared tail of the two loaders: pick the clip, retarget it.
// The skeleton rest pose is read out of the GLB here (extractRestPose)
// and passed to retargetClip — it is what a relative:false clip is
// re-based on — and stashed on the returned clip's userData, so a
// later addClip() (NPC path: clips are loaded once without a rig and
// retargeted per NPC) can retarget the absolute pose clips without
// re-reading the GLB.
export function useLoadedClip(gltf, targetRig, options = {}) {
  const animations = (gltf && gltf.animations) || [];
  if (!animations.length) throw new Error('mixamo: GLB has no animations');
  const source = animations[0];
  const restPose = extractRestPose(gltf);
  const relative = resolveClipRelative(options.name || null, options);
  const rigMap = targetRig ? getRigMap(targetRig) : null;
  const clip = rigMap ? retargetClip(source, rigMap, { relative, restPose, exclude: options.exclude }) : source;
  clip.userData = clip.userData || {};
  if (restPose) clip.userData.restPose = restPose;
  clip.userData.clipRelative = relative;
  // ROUND 7 — the clip skeleton's STANDING Hips height (clip units),
  // read off the GLB's Hips node: the skinned player needs it to scale
  // the Hips position track (the track's first keyframe is NOT the
  // standing height for sit/jump, which start posed). Same for all 8
  // clips (one Mixamo skeleton, 104.3 cm) — measured, not assumed.
  if (gltf && gltf.scene) {
    let hipsNode = null;
    gltf.scene.traverse((o) => { if (!hipsNode && o.name === 'Hips') hipsNode = o; });
    if (hipsNode) clip.userData.hipsRestY = hipsNode.position.y;
    // ROUND 7 (lying-flat fix): the clip skeleton's bind quaternions,
    // so a skinned player can re-base the rotation tracks into the
    // character's bone frame (convertClipRotations).
    const bind = extractClipBind(gltf);
    if (bind) clip.userData.clipBind = bind;
  }
  return {
    clip,
    gltf,
    name: source.name || 'mixamo',
    sourceTrackCount: source.tracks.length,
    extraAnimations: animations.slice(1).map((a) => a.name),
    restPose,
    relative,
  };
}

// Load a whole manifest — [{ name, file }] — skipping any file that
// fails (missing file, bad GLB) and reporting it, so one missing clip
// never takes the game down. Returns { clips: Map<name, clip>, missing: [] }.
// Each entry's `relative` flag (when present) is passed through, so a
// pose clip loads as an absolute pose even without a target rig — the
// flag is stashed on the clip for the later per-NPC retarget.
export async function loadAllClips(manifest, { targetRig = null } = {}) {
  const clips = new Map();
  const missing = [];
  for (const entry of manifest || []) {
    try {
      const { clip } = await loadMixamoClip(entry.file, { targetRig, name: entry.name, relative: entry.relative });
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
// `options` passes through to retargetClip (e.g. { relative: false }
// for a pose clip, with `restPose` from the clip's userData when the
// clip came from useLoadedClip).
export function applyClipToRig(mixer, clip, rigMap, options = {}) {
  const rig = rigMap && rigMap.root ? rigMap : getRigMap(rigMap);
  if (!rig || !rig.root) throw new Error('mixamo: applyClipToRig needs a rig with a root group');
  const useMixer = mixer || new THREE.AnimationMixer(rig.root);
  const opts = { ...options };
  if (opts.relative === undefined && clip && clip.userData && clip.userData.clipRelative !== undefined) {
    opts.relative = clip.userData.clipRelative;
  }
  if (!opts.restPose && clip && clip.userData && clip.userData.restPose) {
    opts.restPose = clip.userData.restPose;
  }
  const retargeted = retargetClip(clip, rig, opts);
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
  // options passes through to retargetClip — e.g. { exclude:
  // ['LeftUpLeg', 'RightUpLeg'] } keeps the sitter's procedural leg
  // fold (see retargetClip). The input clip is never mutated.
  // `relative` resolves from options, then the flag stashed on the
  // clip by useLoadedClip, then the manifest entry for `name` (so a
  // 'sit'/'drive' clip added by name retargets as an absolute pose),
  // then the default (relative). `restPose` resolves from options,
  // then the clip's userData (stashed by useLoadedClip).
  addClip(clip, name, options = {}) {
    const key = name || clip.name || 'clip';
    const relative = resolveClipRelative(key, options, clip);
    const restPose = options.restPose || (clip.userData && clip.userData.restPose) || null;
    const retargeted = retargetClip(clip, this.rigMap, { ...options, relative, restPose });
    this.clips.set(key, retargeted);
    return retargeted;
  }

  // Load one local .glb file and register it under `name`. The name
  // is passed through so a pose clip (drive/sit) loads as absolute.
  async loadClip(url, name) {
    const { clip } = await loadMixamoClip(url, { targetRig: this.rigMap, name });
    this.clips.set(name || clip.name, clip);
    return clip;
  }

  // Load one GLB from an ArrayBuffer (harness / import path).
  async loadClipFromBuffer(buffer, name) {
    const { clip } = await loadMixamoClipFromBuffer(buffer, { targetRig: this.rigMap, name });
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
    // ROUND 8 FIX — actions with no clip: hand the pivots back to
    // the procedural pose INSTANTLY (fade 0 — a 0.25 s fade would mask
    // most of a 0.45 s punch), so characters.js's punch/push/crouch/
    // aim/eat/change poses show. The next play('walk'/'idle') fades
    // the clip back in. (Audit: the dispatch used to send all of
    // these to 'idle', so the procedural poses were overwritten by
    // the mixer every frame.)
    if (name === 'punch' || name === 'push' || name === 'crouch' ||
        name === 'aim' || name === 'eat' || name === 'drink' || name === 'change' ||
        name === 'pray') { // ROUND 14 (W14): prayer has no clip — hand the pivots to the procedural 'pray' pose in characters.js
      this.stop({ fadeDuration: 0 });
      return true;
    }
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
// ROUND 7 — SKINNED RIGS: play a Mixamo clip VERBATIM on a Mixamo
// character GLB (Remy / Claire). The procedural pivot rig needed
// retargetClip (its rest pose is arms-down, its frame maps are the
// round-6 conjugations); a skinned Mixamo character IS the Mixamo
// skeleton (same bone names, same T-pose bind), so the clip tracks
// already live in the skeleton's own frame and retargeting them would
// MANGLE the pose. SkinnedClipPlayer therefore stores clips raw and
// plays them with a plain mixer — with ONE correction, the Hips
// POSITION track (see scaleHipsPositionTrack below): the clip GLBs
// carry Hips positions in CENTIMETRES (Hips rest Y ~104) while the
// character GLBs are in metres, and the two characters are different
// heights (Remy ~2x the clip rig). Applied verbatim, the Hips track
// would park the hips at Y=104 m. The track is re-based on its first
// keyframe and scaled into the model's own units, so only the bob /
// sway survives, at the right size. ROTATION tracks DO need a frame
// conversion (found 30 Nov, the round-7 "lying flat" fault — see
// convertClipRotations below): the Blender character GLBs carry the
// Mixamo Y-up -> Z-up axis conversion in the Hips bone's REST rotation
// (Arslan Hips rest [-0.707, 0, 0, 0.707] = RotX(-90 deg); the clip's
// Hips bind is ~identity). Applying a clip's absolute quaternions
// verbatim OVERWRITES that rest rotation, so the whole body pitches
// 90 deg and lies flat on the road while the limbs still swing (the
// harness missed it: it measured leg swing + Hips HEIGHT, and the Hips
// stays at ~0.85 m when the body rotates about it).
// convertClipRotations re-bases every rotation track rest-relative
// (q' = qRestChar x qBind^-1 x q), which preserves the Hips rest.
// Same public surface as MixamoClipPlayer (loadClip/addClip/play/
// stop/useProcedural/update/hasClip/currentClipName/isMixamoActive/
// procedural) so index.html / city-people.js call either player the
// same way; the player is chosen by rig type (skinned vs procedural).
// ---------------------------------------------------------------------------

// Re-base + scale a clip's Hips translation track into a skinned
// model's own units — VERTICAL (Y) COMPONENT ONLY. Why Y-only, and
// why the conversion is not a plain scale (measured 30 Nov):
//   * The clip GLBs carry Hips positions in CENTIMETRES (clip Hips
//     rest Y = 104.3, node translation (0, 104.3, 0), Y-up, parent
//     unscaled). The character GLBs (Blender export) carry the Hips
//     bone at local (-0.04, -1.42, -209.15) under an Armature node
//     scaled 0.01 — the bone's local axes are PERMUTED relative to
//     the clip's (local +Y moves the hips sideways, not up; measured:
//     Arslan local +0.5 Y -> world delta -0.002). Applying the clip's
//     X/Y/Z deltas to the model's local axes would bob the character
//     sideways. The vertical is the only component that matters
//     (walk bob ±2.4 cm, sit drop 46.8 cm, jump rise — game-owned);
//     the X/Z sway (±3 cm) is dropped, the game owns root motion.
//   * The vertical delta is therefore converted in WORLD space:
//     clipDeltaY (cm) -> metres (unit) -> scaled to the model's
//     proportions (ratio = rendered Hips height / clip standing
//     height) -> a world-space Y offset -> into the bone's local
//     space via the Hips parent's world quaternion + scale (both
//     measured from the loaded model at clone time — no constants;
//     the mapping is facing-independent because the group only ever
//     rotates about Y, which leaves the Y axis fixed).
//   * The reference height is the clip SKELETON's standing Hips
//     height (clip.userData.hipsRestY, stashed by useLoadedClip from
//     the GLB's Hips node — 104.3 cm for all 8 clips), NOT the
//     track's first keyframe: the sit clip's first keyframe is
//     already seated (57.5 cm), so re-basing on it would lose the
//     47 cm drop and the sitter would crouch in mid-air. Fallback
//     when hipsRestY is absent: the track's first keyframe Y.
// `modelHips` = { rest: {x,y,z}, worldY (rendered Hips height, m),
// parentQuat: {x,y,z,w}, parentScale } from skinned.js measureHips.
// Returns a NEW clip (input never mutated). A clip with no Hips
// translation track is returned unchanged.
export function scaleHipsPositionTrack(clip, modelHips) {
  if (!clip || !clip.tracks || !modelHips) return clip;
  const tracks = [];
  let fixed = false;
  const pq = modelHips.parentQuat || { x: 0, y: 0, z: 0, w: 1 };
  const parentQuat = new THREE.Quaternion(pq.x, pq.y, pq.z, pq.w).invert();
  const parentScale = modelHips.parentScale || 1;
  const rest = modelHips.rest || { x: 0, y: 0, z: 0 };
  for (const track of clip.tracks) {
    let parsed = null;
    try { parsed = THREE.PropertyBinding.parseTrackName(track.name); } catch (e) { /* fall through */ }
    const bone = normaliseBoneName(parsed ? parsed.nodeName : track.name.split('.')[0]);
    const property = parsed ? parsed.propertyName : (track.name.split('.').pop() || '');
    if (bone !== 'Hips' || property !== 'position' || !track.values || track.values.length < 3) {
      tracks.push(track);
      continue;
    }
    // Standing reference: the skeleton's Hips height, not the first
    // keyframe (sit/jump start posed, not standing).
    const standingY = (clip.userData && Number.isFinite(clip.userData.hipsRestY))
      ? clip.userData.hipsRestY : track.values[1];
    const unit = Math.abs(standingY) > 10 ? 0.01 : 1; // cm (104) vs m (1.04)
    const clipStandingM = standingY * unit;
    const ratio = (modelHips.worldY && clipStandingM) ? modelHips.worldY / clipStandingM : 1;
    const values = track.values.slice();
    for (let i = 0; i < values.length; i += 3) {
      // Vertical delta from standing, in world metres.
      const dYworld = (track.values[i + 1] - standingY) * unit * ratio;
      // World Y offset -> bone-local offset (parent frame permutation
      // + armature scale handled by the measured parent transform).
      _v3.set(0, dYworld, 0).applyQuaternion(parentQuat).divideScalar(parentScale);
      values[i] = rest.x + _v3.x;
      values[i + 1] = rest.y + _v3.y;
      values[i + 2] = rest.z + _v3.z;
    }
    const TrackCtor = track.constructor;
    tracks.push(new TrackCtor(track.name, track.times.slice(), values));
    fixed = true;
  }
  if (!fixed) return clip;
  const out = new THREE.AnimationClip(clip.name || 'mixamo', clip.duration, tracks);
  out.userData = { ...(clip.userData || {}), hipsPositionScaled: true };
  return out;
}

// Strip the Hips position track from a clip (rotations untouched).
// Used for jump/drive on skinned rigs: the game owns the jump height
// (physics) and the driver's seat position, so a clip rise would
// double-count. Returns a NEW clip; a clip with no such track is
// returned unchanged.
export function stripHipsPositionTrack(clip) {
  if (!clip || !clip.tracks) return clip;
  const tracks = [];
  let stripped = false;
  for (const track of clip.tracks) {
    let parsed = null;
    try { parsed = THREE.PropertyBinding.parseTrackName(track.name); } catch (e) { /* fall through */ }
    const bone = normaliseBoneName(parsed ? parsed.nodeName : track.name.split('.')[0]);
    const property = parsed ? parsed.propertyName : (track.name.split('.').pop() || '');
    if (bone === 'Hips' && property === 'position') { stripped = true; continue; }
    tracks.push(track);
  }
  if (!stripped) return clip;
  const out = new THREE.AnimationClip(clip.name || 'mixamo', clip.duration, tracks);
  out.userData = { ...(clip.userData || {}), hipsPositionStripped: true };
  return out;
}

// Read the clip skeleton's BIND quaternions out of a loaded clip GLB
// (every named node — NOT filtered by JOINT_MAP, because the Hips
// bind is what the rotation conversion needs and JOINT_MAP has no
// Hips). Returns { boneName: Quaternion } or null. Stashed on the
// clip's userData as `clipBind` by useLoadedClip and by
// SkinnedClipPlayer._stashHipsRestY, so addClip can convert the
// rotation tracks without re-reading the GLB.
export function extractClipBind(gltf) {
  if (!gltf || !gltf.scene || !gltf.scene.traverse) return null;
  const bind = {};
  gltf.scene.traverse((obj) => {
    if (!obj || !obj.name || !obj.quaternion) return;
    const bone = normaliseBoneName(obj.name);
    if (bone && !bind[bone]) bind[bone] = obj.quaternion.clone();
  });
  return Object.keys(bind).length ? bind : null;
}

// Accept a Quaternion or a plain {x,y,z,w} (a clip cloned via
// AnimationClip.clone() JSON-round-trips userData, so stashed
// quaternions may arrive as plain objects). Returns a Quaternion or
// null.
function toQuat(v) {
  if (!v) return null;
  if (v.isQuaternion) return v;
  if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z) && Number.isFinite(v.w)) {
    return new THREE.Quaternion(v.x, v.y, v.z, v.w);
  }
  return null;
}

// Re-base a clip's ROTATION tracks into a skinned character's bone
// frame, rest-relative: q' = qRestChar x qBind^-1 x q, per keyframe.
//   * qRestChar — the character bone's rest quaternion (this rig's
//     restPose, from cloneCharacter — includes Hips).
//   * qBind — the clip skeleton's bind quaternion for that bone
//     (clip.userData.clipBind, stashed at load time).
//   * q — the track's keyframe value (absolute, clip frame).
// The product qBind^-1 x q is the clip's rotation RELATIVE to its
// bind; composing it on the character's rest reproduces the same
// physical motion in the character's frame. Without this, the Hips
// track (~identity in the clip) overwrites the character's Hips rest
// (RotX(-90 deg)) and the whole body pitches 90 deg and lies flat.
// For every bone except Hips the two rests agree to a few degrees,
// so those tracks come out near-verbatim. Bones missing either side
// are left unchanged. Returns a NEW clip (input never mutated — the
// NPC path shares one source clip across 45 players).
export function convertClipRotations(clip, restPose) {
  if (!clip || !clip.tracks || !restPose) return clip;
  const clipBind = (clip.userData && clip.userData.clipBind) || null;
  if (!clipBind) return clip;
  const tracks = [];
  let fixed = false;
  for (const track of clip.tracks) {
    let parsed = null;
    try { parsed = THREE.PropertyBinding.parseTrackName(track.name); } catch (e) { /* fall through */ }
    const bone = normaliseBoneName(parsed ? parsed.nodeName : track.name.split('.')[0]);
    const property = parsed ? parsed.propertyName : (track.name.split('.').pop() || '');
    if (property !== 'quaternion' || !track.values || track.values.length < 4) {
      tracks.push(track);
      continue;
    }
    const qRest = toQuat(restPose[bone]);
    const qBind = toQuat(clipBind[bone]);
    if (!qRest || !qBind) { tracks.push(track); continue; }
    // T = qRest x qBind^-1 (constant per bone) — then q' = T x q.
    const T = qRest.clone().multiply(qBind.clone().invert());
    // Skip the work when T is ~identity (rests agree — most bones).
    if (Math.abs(T.x) < 1e-4 && Math.abs(T.y) < 1e-4 && Math.abs(T.z) < 1e-4 && Math.abs(Math.abs(T.w) - 1) < 1e-4) {
      tracks.push(track);
      continue;
    }
    const values = track.values.slice();
    const q = new THREE.Quaternion();
    for (let i = 0; i < values.length; i += 4) {
      q.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
      q.premultiply(T);
      values[i] = q.x; values[i + 1] = q.y; values[i + 2] = q.z; values[i + 3] = q.w;
    }
    const TrackCtor = track.constructor;
    tracks.push(new TrackCtor(track.name, track.times.slice(), values));
    fixed = true;
  }
  if (!fixed) return clip;
  const out = new THREE.AnimationClip(clip.name || 'mixamo', clip.duration, tracks);
  out.userData = { ...(clip.userData || {}), rotationsConverted: true };
  return out;
}

// ---------------------------------------------------------------------------
// ROUND 9 (Worker N) — PROCEDURAL FACIAL ANIMATION (blink + talk mouth
// + eye look). Mixamo ships no facial clips and the GLBs carry no morph
// targets and no jaw bone, so the face moves procedurally:
//   * BLINK: the eye meshes are separate skinned meshes (Arslan 'Eyes',
//     Sara 'Girl_Eyes_Geo'). A blink briefly squashes the eye mesh
//     vertically about the eye line (scale + pivot-compensating
//     position, so the eyes stay put while they flatten — a plain node
//     scale would plunge them to the ground, because the mesh node's
//     origin is the armature origin). The eyelash meshes squash with
//     the eyes. Danish/Ayesha have NO separate eye mesh (eyes baked
//     into the body mesh), so their blink is a lash sweep: the eyelash
//     mesh drops ~8 mm over the eye — weaker, reported honestly.
//   * TALK MOUTH: Sara's mouth is a separate mesh ('Girl_Mouth_Geo'):
//     while the talk clip plays it drops/opens on a pseudo-syllable
//     envelope. Arslan/Danish/Ayesha have no separable mouth (baked
//     into the body mesh) — their talk stays head-nod + arms (the life
//     overlay's talk nod), reported honestly.
//   * EYE LOOK: Arslan has LeftEye/RightEye bones (no other rig does):
//     the eyeballs drift to a new look target every 1.5-4 s.
// Discovery runs once per SkinnedClipPlayer (constructor) off the rig
// root group, by object name — the player and the NPCs share this path,
// so no index.html / city-people.js change is needed. All writes are
// node transforms (per-instance — geometries are shared across clones
// but never touched), a few per frame. Nothing here touches clip wiring,
// dispatch, or the manifest. A rig with no face parts gets face=null
// and _applyFacial is a no-op (procedural fallback players included).
// ---------------------------------------------------------------------------
const _fq = new THREE.Quaternion();
const _fv = new THREE.Vector3();

// Calibrate one face mesh for the squash/drop math: which node-local
// axis is world-up, the geometry bbox centre along it (the squash
// pivot), and the world metres per local unit along it (for converting
// a rendered drop in metres into a local position delta). Null when
// the mesh has no usable geometry.
function calibrateFaceMesh(mesh) {
  try {
    if (!mesh || !mesh.geometry) return null;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb) return null;
    mesh.updateWorldMatrix(true, false);
    mesh.getWorldQuaternion(_fq);
    _fv.set(0, 1, 0).applyQuaternion(_fq.clone().invert());
    const ax = Math.abs(_fv.x), ay = Math.abs(_fv.y), az = Math.abs(_fv.z);
    let axis = 0, sign = _fv.x >= 0 ? 1 : -1, comp = ax;
    if (ay > comp) { axis = 1; sign = _fv.y >= 0 ? 1 : -1; comp = ay; }
    if (az > comp) { axis = 2; sign = _fv.z >= 0 ? 1 : -1; comp = az; }
    const e = mesh.matrixWorld.elements;
    const localPerMetre = Math.hypot(e[axis], e[4 + axis], e[8 + axis]) || 1;
    const c = new THREE.Vector3();
    bb.getCenter(c);
    return {
      mesh, axis, sign,
      center: c.getComponent(axis),
      localPerMetre,
      basePos: mesh.position.clone(),
      baseScale: mesh.scale.clone(),
    };
  } catch (e) { return null; }
}

// Find the drivable face parts under a rig root group, by object name
// (GLTFLoader keeps the node names on the objects). Returns null when
// the rig has no face parts. blinkMode: 'squash' (separate eye mesh)
// or 'lashDrop' (eyes baked in, lashes only) or null (no blink parts).
export function discoverFaceParts(root) {
  if (!root || !root.traverse) return null;
  const face = { eyeMeshes: [], lashMeshes: [], mouthMesh: null, eyeBones: [], blinkMode: null };
  try {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isBone) {
        if (o.name === 'LeftEye' || o.name === 'RightEye') face.eyeBones.push(o);
        return;
      }
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const nm = String(o.name || '').toLowerCase();
      if (/eyes/.test(nm)) {
        const cal = calibrateFaceMesh(o);
        if (cal) face.eyeMeshes.push(cal);
      } else if (/lash|leash/.test(nm)) {
        // 'Eyelashes' (Danish) and the typo'd 'Eyeleashes' (Ayesha).
        const cal = calibrateFaceMesh(o);
        if (cal) face.lashMeshes.push(cal);
      } else if (/mouth/.test(nm) && !face.mouthMesh) {
        face.mouthMesh = calibrateFaceMesh(o);
      }
    });
  } catch (e) { return null; }
  if (!face.eyeMeshes.length && !face.lashMeshes.length && !face.mouthMesh && !face.eyeBones.length) return null;
  face.blinkMode = face.eyeMeshes.length ? 'squash' : (face.lashMeshes.length ? 'lashDrop' : null);
  return face;
}

export class SkinnedClipPlayer {
  // owner: a player object (createPlayer, skinned), an NPC record with
  // .rig of bones, a rig map, or a bare group — anything getRigMap()
  // accepts. The mixer is bound to the rig root; the skeleton bones
  // are found by name under it.
  //
  // ROUND 8 — NATURAL ANIMATION (owner: humans still look like
  // robots). Two additions, both cheap (weight lerps + a few
  // quaternion multiplies per frame, no extra mixers per NPC):
  //   (a) CROSS-FADE: play() already used THREE's fadeIn/fadeOut;
  //       the default fade is now 0.25 s, and EVERY superseded action
  //       is tracked in _fadingOut and deactivated once its weight
  //       reaches ~0 — the old single _stopping slot lost actions on
  //       rapid switches, leaving weight-0 actions bound to the
  //       pivots. getBlendWeights() exposes the live weights for the
  //       harness (new weight 0 -> 1, old 1 -> 0, smoothly).
  //   (b) LIFE OVERLAY (_applyLifeOverlay, run after mixer.update):
  //       idle = gentle breathing (Spine) + slow head look-around
  //       (Head Y +/-0.18 rad) + small nods; talk = head nods;
  //       walk/run = torso counter-rotation driven by the ACTUAL leg
  //       swing + a small head bob. The overlay is a post-multiply of
  //       small delta quaternions AFTER the mixer wrote the clip pose,
  //       so it never accumulates and never touches the bind pose.
  //       swingScale (per character / per NPC, 0.8-1.3) scales limb
  //       swing rest-relative (slerp toward the rest pose); 1.0 is a
  //       no-op and is skipped entirely. getRigMap,
  //       convertClipRotations, clipBind handling and the retargeter
  //       are NOT touched by any of this (Round 7 proved them).
  //   (c) ACTION OVERLAYS (ROUND 8 FIX — the punch had no visual,
  //       audit: crouch/aim/eat/change were invisible too): 'punch' /
  //       'push' / 'eat' / 'change' have NO Mixamo clip and 'crouch' /
  //       'aim' are held poses with no clip, so play() used to return
  //       false and the base clip kept playing — the combo HUD counted
  //       while the arm never moved. play() now starts a procedural
  //       overlay (one-shot timers, or a held flag) applied AFTER the
  //       mixer each frame like the life overlay. Idempotent: play()
  //       is called every frame while the action lasts, and a strike
  //       already in flight is never restarted mid-swing.
  //   (d) PROCEDURAL FACE (ROUND 9 — owner: faces should move):
  //       blink (eye-mesh squash about the eye line, or a lash sweep
  //       where the eyes are baked in) + talk mouth (Sara's separate
  //       mouth mesh on a syllable envelope) + eye-look (Arslan's eye
  //       bones). See discoverFaceParts / _applyFacial. No morphs, no
  //       jaw bone exist in the GLBs, so Danish/Ayesha cannot truly
  //       blink and only Sara has a moving mouth — reported honestly.
  constructor(owner, options = {}) {
    this.rigMap = getRigMap(owner);
    if (!this.rigMap || !this.rigMap.root) {
      throw new Error('mixamo: SkinnedClipPlayer needs a rig (player.rig / npc.rig / group)');
    }
    this.mixer = new THREE.AnimationMixer(this.rigMap.root);
    this.clips = new Map();
    this.current = null;
    this.fadeDuration = options.fadeDuration ?? 0.25;
    this.procedural = true;
    this.punchT = null; // seconds since the punch started (null = none)
    this.pushT = null; // seconds since the shove started (null = none)
    this.eatT = null; // seconds since eating started (null = none)
    this.drinkT = null; // ROUND 12 (W1): seconds since drinking started (null = none)
    this.phoneHeld = false; // ROUND 12 (W1): held-phone overlay (see setPhoneHeld)
    this.changeT = null; // seconds since changing clothes started (null = none)
    this.heldPose = null; // 'crouch' | 'aim' while that action lasts
    this.praying = false; // ROUND 14 (W14): prayer overlay held while the player prays
    this.prayStart = 0; // elapsed time when the current prayer began
    // Round 8 life overlay (see header above). idleLife off only when
    // a caller explicitly passes idleLife: false.
    this.idleLife = options.idleLife !== false;
    this.idlePhase = options.idlePhase || 0;
    this.swingScale = options.swingScale ?? options.armSwingScale ?? 1;
    this.elapsed = 0;
    this._fadingOut = []; // actions fading to weight 0 (deactivated on arrival)
    // Hips measurements for the Hips position track — { rest, worldY
    // (rendered Hips height, m), parentQuat, parentScale } from the
    // loaded model (skinned.js measureHips); used to scale the track.
    // Null = leave position tracks alone.
    this.modelHips = options.modelHips || null;
    // The character's bone rest quaternions (from cloneCharacter —
    // includes Hips). Used to re-base the clip's rotation tracks
    // into this rig's bone frame (convertClipRotations — the
    // lying-flat fix). Null = leave rotation tracks alone.
    this.restPose = options.restPose || null;
    // ROUND 9 (Worker N) — procedural face: blink + talk mouth + eye
    // look (see discoverFaceParts). Discovered off the rig root group
    // by mesh/bone name — the player and the NPCs share this path, so
    // no caller change is needed. Null when the rig has no face parts
    // (procedural fallback) — _applyFacial then no-ops. Never throws:
    // a failed discovery leaves face null and the character still plays.
    this.face = null;
    try { this.face = discoverFaceParts(this.rigMap.root); } catch (e) { this.face = null; }
    this._blinkNext = 1.5 + Math.random() * 3; // seconds (elapsed) of the next blink
    this._blinkT = null; // seconds into the current blink (null = not blinking)
    this._lookNext = 1; // seconds (elapsed) of the next eye-look retarget
    this._lookYaw = 0; this._lookPitch = 0; // current eye-look angles
    this._lookYawT = 0; this._lookPitchT = 0; // eye-look targets
    this._mouthOpen = 0; // current talk-mouth openness (0-1)
    this._mouthTarget = 0; // talk-mouth syllable target
    this._mouthNext = 0; // seconds (elapsed) of the next syllable pick
  }

  // Add an already-loaded clip (AnimationClip) under a name. The clip
  // is stored VERBATIM except for two frame conversions (neither is a
  // retarget — the skeleton IS the Mixamo skeleton, but the Blender
  // character GLBs carry the axis conversion in the bone rests):
  //   (1) rotation tracks are re-based rest-relative
  //       (convertClipRotations — q' = qRest x qBind^-1 x q), which
  //       preserves the Hips rest (RotX(-90 deg)); without it the
  //       body pitches 90 deg and lies flat while the limbs swing.
  //   (2) the Hips position track: options.hipsMode 'y' (default)
  //       converts the track's vertical component into model units
  //       (scaleHipsPositionTrack — the walk bob, the sit drop);
  //       'drop' strips the track entirely (jump/drive — the game
  //       owns the jump height and the seat, so a clip rise would
  //       double-count). The input clip is never mutated.
  addClip(clip, name, options = {}) {
    const key = name || clip.name || 'clip';
    const hips = options.modelHips || this.modelHips || null;
    let stored = clip;
    const rest = options.restPose || this.restPose || null;
    if (rest) stored = convertClipRotations(stored, rest);
    if (options.hipsMode === 'drop') stored = stripHipsPositionTrack(stored);
    else if (hips) stored = scaleHipsPositionTrack(stored, hips);
    this.clips.set(key, stored);
    return stored;
  }

  // The clip skeleton's standing Hips height (clip units) is read off
  // the loaded GLB's Hips node and stashed on the clip, so
  // scaleHipsPositionTrack can re-base the Hips track on the STANDING
  // height (sit/jump start posed — their first keyframe is not it).
  // The clip skeleton's bind quaternions are stashed alongside
  // (clipBind), so addClip can convert the rotation tracks.
  _stashHipsRestY(gltf, clip) {
    if (!gltf || !gltf.scene || !clip) return;
    let hipsNode = null;
    gltf.scene.traverse((o) => { if (!hipsNode && o.name === 'Hips') hipsNode = o; });
    if (hipsNode) {
      clip.userData = clip.userData || {};
      clip.userData.hipsRestY = hipsNode.position.y;
    }
    const bind = extractClipBind(gltf);
    if (bind) {
      clip.userData = clip.userData || {};
      clip.userData.clipBind = bind;
    }
  }

  async loadClip(url, name, options = {}) {
    const resolved = url && url.includes('/') ? url : ANIMATIONS_DIR + url;
    const gltf = await _loader.loadAsync(resolved);
    const animations = (gltf && gltf.animations) || [];
    if (!animations.length) throw new Error('mixamo: GLB has no animations');
    this._stashHipsRestY(gltf, animations[0]);
    const clip = this.addClip(animations[0], name || animations[0].name, options);
    return clip;
  }

  async loadClipFromBuffer(buffer, name, options = {}) {
    const gltf = await _loader.parseAsync(buffer, '');
    const animations = (gltf && gltf.animations) || [];
    if (!animations.length) throw new Error('mixamo: GLB has no animations');
    this._stashHipsRestY(gltf, animations[0]);
    return this.addClip(animations[0], name || animations[0].name, options);
  }

  hasClip(name) { return this.clips.has(name); }
  get currentClipName() { return this.current ? this.current.name : null; }
  isMixamoActive() { return !this.procedural && !!this.current; }

  // Live cross-fade weights (harness / debug): the current action's
  // weight (0 -> 1 during a fade-in) and every fading-out action's
  // weight (1 -> 0). Returns { current: { name, weight } | null,
  // fading: [weights] }.
  getBlendWeights() {
    const out = { current: null, fading: [] };
    if (this.current) {
      try { out.current = { name: this.current.name, weight: this.current.action.getEffectiveWeight() }; } catch (e) { /* action gone */ }
    }
    for (const a of this._fadingOut) {
      try { out.fading.push(a.getEffectiveWeight()); } catch (e) { /* action gone */ }
    }
    return out;
  }

  play(name, { fadeDuration = this.fadeDuration, loop = true } = {}) {
    // 5 ACTION CLIPS (Danish/Ayesha deploy): when the real clip is
    // loaded, play it INSTEAD of the procedural overlay — the overlay
    // branches below only run when the clip file is missing (hasClip
    // false), so a missing file never breaks the action. One-shot
    // actions (punch/push/aim) play once and hold the final pose
    // (clampWhenFinished); crouch/phone loop while held. The generic
    // clip path below already guards re-triggering (a running clip is
    // never restarted by the per-frame play() calls from the dispatch).
    if (name === 'punch' && this.hasClip('punch')) { loop = false; }
    else if (name === 'push' && this.hasClip('push')) { loop = false; }
    else if (name === 'aim' && this.hasClip('aim')) { loop = false; }
    else if (name === 'crouch' && this.hasClip('crouch')) { /* looped clip */ }
    else if (name === 'phone' && this.hasClip('phone')) { /* looped clip */ }
    // ROUND 8 FIX — strikes have no clip: start the procedural
    // strike overlay and report handled, so the base clip keeps
    // playing underneath and the arm visibly extends. A strike
    // already in flight is NOT restarted (play() runs every frame
    // while state.action is 'punch' / 'push').
    if (name === 'punch' && !this.hasClip('punch')) {
      if (this.punchT === null) this.punchT = 0;
      return true;
    }
    if (name === 'push' && !this.hasClip('push')) {
      if (this.pushT === null) this.pushT = 0;
      return true;
    }
    // ROUND 8 FIX (audit): held poses + life one-shots also have no
    // clip. Held poses set a flag the overlay reads every frame
    // (cleared as soon as a locomotion clip is requested); eat/change
    // are one-shot timers like punch/push. Routing them to 'idle'
    // made crouch/aim/eat/change invisible on skinned players.
    // (5 action clips: crouch/aim use the real clip when loaded —
    // the heldPose flag is only the fallback when the file is missing.)
    if (name === 'crouch' && !this.hasClip('crouch')) { this.heldPose = 'crouch'; return true; }
    if (name === 'aim' && !this.hasClip('aim')) { this.heldPose = 'aim'; return true; }
    if (name === 'eat') {
      if (this.eatT === null) this.eatT = 0;
      return true;
    }
    // ROUND 12 (W1 — NPC drink): same one-shot overlay shape as eat
    // (hand-to-mouth, cup instead of food). Falls back to the
    // procedural overlay when the clip file is missing, like eat.
    if (name === 'drink') {
      if (this.drinkT === null) this.drinkT = 0;
      return true;
    }
    if (name === 'change') {
      if (this.changeT === null) this.changeT = 0;
      return true;
    }
    // ROUND 14 (W14): prayer — no Mixamo clip exists, so this is a
    // held procedural overlay (folded hands + bow cycle) on top of
    // the idle clip, like the 'crouch'/'aim' held poses. Idempotent:
    // play() runs every frame while the action lasts, and the overlay
    // clock (prayStart) is set only on the transition into prayer.
    if (name === 'pray') {
      if (!this.praying) { this.praying = true; this.prayStart = this.elapsed; }
      return true;
    }
    const clip = this.clips.get(name);
    if (!clip) return false;
    this.heldPose = null; // a locomotion clip ends any held pose
    this.praying = false; // ... and ends the prayer overlay too
    if (this.current && this.current.name === name && this.current.action.isRunning()) return true;
    const next = this.mixer.clipAction(clip);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.fadeIn(fadeDuration).play();
    if (this.current && this.current.action !== next) {
      // ROUND 8: the superseded action fades out over the same
      // ~0.25 s (a hard cut is what read as robotic) and is tracked
      // so update() deactivates it at weight ~0 — no weight-0 action
      // is left bound to the pivots.
      const old = this.current.action;
      old.fadeOut(fadeDuration);
      if (!this._fadingOut.includes(old)) this._fadingOut.push(old);
    }
    this.current = { name, action: next };
    this.procedural = false;
    return true;
  }

  crossfadeTo(name, fadeDuration = this.fadeDuration) {
    return this.play(name, { fadeDuration });
  }

  // ROUND 12 (W1 — NPC phone walkers): hold a phone while walking.
  // A held (not one-shot) overlay: the right arm stays raised with
  // the phone in front of the face and the head stays tilted down at
  // it, on top of whatever locomotion clip is playing (walk/walk2).
  // The phone CLIP itself cannot do this — it is a standing clip, so
  // playing it while the NPC walks would freeze the legs (gliding).
  // Set once at attach (city-people.js); cleared by setPhoneHeld(false).
  setPhoneHeld(on) { this.phoneHeld = !!on; return this.phoneHeld; }

  stop({ fadeDuration = this.fadeDuration } = {}) {
    if (this.current) {
      const old = this.current.action;
      old.fadeOut(fadeDuration);
      if (!this._fadingOut.includes(old)) this._fadingOut.push(old);
      this._stopping = old; // legacy field (kept for any reader of it)
      this.current = null;
    }
    this.procedural = true;
    this.praying = false; // ROUND 14 (W14): stopping the player ends any prayer overlay
    this._resetFace(); // ROUND 9: never keep a half-blink / open mouth
    return true;
  }

  useProcedural(options) { return this.stop(options); }

  update(dt) {
    dt = dt || 0;
    this.elapsed += dt;
    this.mixer.update(dt);
    // Deactivate faded-out actions once their weight is ~0, so the
    // procedural pose (or the next clip) owns the pivots again.
    if (this._fadingOut.length) {
      this._fadingOut = this._fadingOut.filter((a) => {
        try {
          if (a.getEffectiveWeight() <= 0.01) {
            a.stop();
            if (this._stopping === a) this._stopping = null;
            return false;
          }
        } catch (e) { return false; }
        return true;
      });
    }
    // ROUND 8 life overlay (idle sway / head look / torso
    // counter-rotation / head bob / swing scaling) — see
    // _applyLifeOverlay. Runs after the mixer so it composes on top
    // of the clip pose for exactly one frame.
    this._applyLifeOverlay();
    // ROUND 8 FIX — action overlays (punch / push / eat / change /
    // held crouch / aim): same one-frame post-mixer composition as
    // the life overlay.
    this._applyActionOverlays(dt);
    // ROUND 9 (Worker N) — procedural face (blink + talk mouth + eye
    // look): same one-frame post-mixer composition. No-op when the rig
    // has no face parts.
    this._applyFacial(dt);
    return this.currentClipName;
  }

  // ROUND 9 — PROCEDURAL FACE (see discoverFaceParts). Blink: every
  // 2.5-6 s the eyes squash shut for ~0.14 s (smoothstep envelope,
  // ~12% double-blink); eye look: Arslan's eye bones drift to a new
  // target every 1.5-4 s; talk mouth: while the talk clip plays, the
  // mouth opens on a pseudo-syllable envelope (new openness target
  // every 0.10-0.22 s). All writes are per-instance node transforms;
  // nothing here touches the clip, the mixer, or the bind pose.
  _applyFacial(dt) {
    const face = this.face;
    if (!face) return;
    const t = this.elapsed;
    // --- Blink ---
    if (face.blinkMode) {
      if (this._blinkT === null && t >= this._blinkNext) this._blinkT = 0;
      let k = 1; // eye squash factor (1 = open, 0.12 = shut)
      let drop = 0; // lash drop in rendered metres (lashDrop mode)
      if (this._blinkT !== null) {
        this._blinkT += dt || 0;
        const p = this._blinkT / 0.14;
        if (p >= 1) {
          this._blinkT = null;
          // Next blink in 2.5-6 s; ~12% double-blink 0.18 s later.
          this._blinkNext = t + (Math.random() < 0.12 ? 0.18 : 2.5 + Math.random() * 3.5);
        } else {
          const s = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55;
          const e = s * s * (3 - 2 * s); // smoothstep
          k = 1 - 0.88 * e;
          drop = 0.008 * e;
        }
      }
      if (face.blinkMode === 'squash') {
        for (const cal of face.eyeMeshes) {
          cal.mesh.scale.setComponent(cal.axis, cal.baseScale.getComponent(cal.axis) * k);
          cal.mesh.position.setComponent(cal.axis, cal.basePos.getComponent(cal.axis) + cal.center * (1 - k));
        }
        for (const cal of face.lashMeshes) {
          cal.mesh.scale.setComponent(cal.axis, cal.baseScale.getComponent(cal.axis) * k);
          cal.mesh.position.setComponent(cal.axis, cal.basePos.getComponent(cal.axis) + cal.center * (1 - k));
        }
      } else {
        // Lash-drop rigs (Danish/Ayesha — no eye mesh): the lash line
        // sweeps down over the eye. Weaker than a real blink; honest.
        for (const cal of face.lashMeshes) {
          cal.mesh.position.setComponent(cal.axis,
            cal.basePos.getComponent(cal.axis) - cal.sign * drop / cal.localPerMetre);
        }
      }
    }
    // --- Eye look (Arslan eye bones) ---
    if (face.eyeBones.length === 2) {
      if (t >= this._lookNext) {
        this._lookNext = t + 1.5 + Math.random() * 2.5;
        this._lookYawT = (Math.random() * 2 - 1) * 0.3;
        this._lookPitchT = (Math.random() * 2 - 1) * 0.12;
      }
      const rate = Math.min(1, (dt || 0) * 4);
      this._lookYaw += (this._lookYawT - this._lookYaw) * rate;
      this._lookPitch += (this._lookPitchT - this._lookPitch) * rate;
      for (const b of face.eyeBones) {
        const rest = this.restPose && this.restPose[b.name];
        _ovE.set(this._lookPitch, this._lookYaw, 0);
        _ovQ.setFromEuler(_ovE);
        if (rest) b.quaternion.copy(rest).multiply(_ovQ);
        else b.quaternion.copy(_ovQ);
      }
    }
    // --- Talk mouth (Sara mouth mesh) ---
    if (face.mouthMesh) {
      const talking = !!(this.current && this.current.name === 'talk');
      if (talking) {
        if (t >= this._mouthNext) {
          this._mouthNext = t + 0.10 + Math.random() * 0.12;
          this._mouthTarget = 0.15 + Math.random() * 0.85;
        }
      } else {
        this._mouthTarget = 0;
      }
      const rate = Math.min(1, (dt || 0) * 14);
      this._mouthOpen += (this._mouthTarget - this._mouthOpen) * rate;
      const cal = face.mouthMesh;
      const open = this._mouthOpen;
      const s = 1 + open * 0.45;
      const drop = open * 0.005; // rendered metres of jaw drop
      cal.mesh.scale.setComponent(cal.axis, cal.baseScale.getComponent(cal.axis) * s);
      cal.mesh.position.setComponent(cal.axis,
        cal.basePos.getComponent(cal.axis)
        + cal.center * (1 - s)
        - cal.sign * drop / cal.localPerMetre);
    }
  }

  // Return every face mesh to its base transform (called from stop(),
  // so a character that goes procedural never keeps a half-blink or an
  // open mouth). The eye bones are rest-relative poses, not clip poses,
  // so they need no reset — the next _applyFacial re-aims them.
  _resetFace() {
    const face = this.face;
    if (!face) return;
    const reset = (cal) => {
      cal.mesh.scale.copy(cal.baseScale);
      cal.mesh.position.copy(cal.basePos);
    };
    for (const cal of face.eyeMeshes) reset(cal);
    for (const cal of face.lashMeshes) reset(cal);
    if (face.mouthMesh) reset(face.mouthMesh);
    this._blinkT = null;
    this._mouthOpen = 0;
    this._mouthTarget = 0;
  }

  // ROUND 8 FIX — ACTION OVERLAYS (skinned rigs). 'punch' / 'push' /
  // 'eat' / 'change' have no Mixamo clip, and 'crouch' / 'aim' are
  // held poses with no clip either — so without this the arm never
  // moved while the combo HUD counted, and crouch/aim/eat/change were
  // invisible on Arslan/Sara. Every overlay drives its pose
  // procedurally on top of the base clip for exactly one frame per
  // update (post-multiplied delta quaternions, like _applyLifeOverlay
  // — never accumulates). Pose language matches the procedural
  // poses in characters.js. One-shots use a sin envelope (punch
  // 0.45 s, push 0.5 s, eat 1.2 s, change 1.0 s); held poses apply
  // their bend every frame while heldPose is set.
  _applyActionOverlays(dt) {
    if (!this.rigMap || !this.current) return;
    const armR = this.rigMap.RightArm, armL = this.rigMap.LeftArm;
    const foreR = this.rigMap.RightForeArm, foreL = this.rigMap.LeftForeArm;
    const spine = this.rigMap.Spine, head = this.rigMap.Head;
    const upLegL = this.rigMap.LeftUpLeg, upLegR = this.rigMap.RightUpLeg;
    const legL = this.rigMap.LeftLeg, legR = this.rigMap.RightLeg;
    if (this.punchT !== null) {
      this.punchT += dt || 0;
      const dur = 0.45;
      const k = Math.sin(Math.min(1, this.punchT / dur) * Math.PI);
      // One straight punch with the right arm, torso twists with it.
      if (armR) { _ovE.set(-1.5 * k, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-0.1 * k, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armL) { _ovE.set(-0.4 * k, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreL) { _ovE.set(-1.1 * k, 0, 0); foreL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (spine) { _ovE.set(0, -0.25 * k, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (this.punchT >= dur) this.punchT = null;
    }
    if (this.pushT !== null) {
      this.pushT += dt || 0;
      const dur = 0.5;
      const k = Math.sin(Math.min(1, this.pushT / dur) * Math.PI);
      // Two-handed shove, then step back.
      if (armL) { _ovE.set(-1.3 * k, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armR) { _ovE.set(-1.3 * k, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreL) { _ovE.set(-0.15 * k, 0, 0); foreL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-0.15 * k, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (spine) { _ovE.set(0.18 * k, 0, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (this.pushT >= dur) this.pushT = null;
    }
    if (this.eatT !== null) {
      this.eatT += dt || 0;
      const dur = 1.2;
      const k = Math.sin(Math.min(1, this.eatT / dur) * Math.PI * 2);
      // Raise food to the mouth twice, chew (head bob).
      if (armR) { _ovE.set(-1.1 - Math.max(0, k) * 0.4, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-1.5, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armL) { _ovE.set(-0.2, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (head) { _ovE.set(0.12 + Math.max(0, -k) * 0.08, 0, 0); head.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (this.eatT >= dur) this.eatT = null;
    }
    if (this.drinkT !== null) {
      this.drinkT += dt || 0;
      const dur = 1.2;
      const k = Math.sin(Math.min(1, this.drinkT / dur) * Math.PI * 2);
      // Raise the cup to the mouth twice, head tilts back to sip.
      if (armR) { _ovE.set(-1.0 - Math.max(0, k) * 0.4, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-1.6, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armL) { _ovE.set(-0.2, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (head) { _ovE.set(-0.10 - Math.max(0, -k) * 0.06, 0, 0); head.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (this.drinkT >= dur) this.drinkT = null;
    }
    if (this.phoneHeld) {
      // ROUND 12 (W1): walking while looking at a phone — right hand
      // holds the phone up in front of the face, head tilted down at
      // it. Held every frame (not a one-shot), on top of the walk
      // clip; the LEFT arm keeps its normal walk swing.
      if (armR) { _ovE.set(-0.95, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-1.25, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (head) { _ovE.set(0.30, 0, 0); head.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
    }
    if (this.changeT !== null) {
      this.changeT += dt || 0;
      const dur = 1.0;
      const k = Math.min(1, this.changeT / dur);
      // Change clothes: arms out, quick spin of the torso.
      if (armL) { _ovE.set(0, 0, 1.2); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armR) { _ovE.set(0, 0, -1.2); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (spine) { _ovE.set(0, k * Math.PI * 2, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (this.changeT >= dur) this.changeT = null;
    }
    if (this.heldPose === 'crouch') {
      // Stealth: low, knees bent, arms tucked (same values as the
      // procedural crouch in characters.js; the vertical drop of the
      // hips is clip-owned, the bend is what reads).
      if (spine) { _ovE.set(0.35, 0, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (upLegL) { _ovE.set(-1.1, 0, 0); upLegL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (upLegR) { _ovE.set(-1.1, 0, 0); upLegR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (legL) { _ovE.set(1.5, 0, 0); legL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (legR) { _ovE.set(1.5, 0, 0); legR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armL) { _ovE.set(-0.5, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armR) { _ovE.set(-0.5, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreL) { _ovE.set(-0.9, 0, 0); foreL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-0.9, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
    } else if (this.heldPose === 'aim') {
      // Aim pose: weapon held with both hands, torso slightly turned.
      if (armR) { _ovE.set(-1.5, 0, 0); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-0.15, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armL) { _ovE.set(-1.4, 0, 0); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreL) { _ovE.set(-0.7, 0, 0); foreL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (spine) { _ovE.set(0, -0.15, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (head) { _ovE.set(0, 0.1, 0); head.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
    }
    if (this.praying) {
      // ROUND 14 (W14): prayer — standing with hands folded (qiyam),
      // then a bow (ruku), on the shared cycle. Same numbers as the
      // procedural 'pray' pose in characters.js. Held every frame
      // while praying, on top of the idle clip underneath.
      // ROUND 15 FOLLOW-UP (W15): the full farz rakat — one 9 s rakat:
      // standing, bow 2.5-4 s, standing, prostration (sujud) 6-9 s.
      // The bow window is unchanged; the sujud bends the hips + knees
      // (crouch-overlay precedent — the bend is what reads, no root
      // drop on the skinned rig) and reaches the arms forward to the
      // ground. A full floor prostration would need a root-height
      // animation pass — not attempted here.
      const _pr = (((this.elapsed - this.prayStart) % RAKAT_DURATION) + RAKAT_DURATION) % RAKAT_DURATION;
      const bowK = rakatBowK(_pr);
      const sujK = rakatSujudK(_pr);
      if (armL) { _ovE.set(-0.55 - 0.75 * sujK, 0, 0.32 * (1 - sujK)); armL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (armR) { _ovE.set(-0.55 - 0.75 * sujK, 0, -0.32 * (1 - sujK)); armR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreL) { _ovE.set(-0.15 - 0.25 * sujK, 0, 0); foreL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (foreR) { _ovE.set(-0.15 - 0.25 * sujK, 0, 0); foreR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (spine) { _ovE.set(PRAYER_BOW_RAD * bowK + 0.95 * sujK, 0, 0); spine.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (head) { _ovE.set(0.25 * bowK + 0.55 * sujK, 0, 0); head.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (upLegL) { _ovE.set(-1.15 * sujK, 0, 0); upLegL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (upLegR) { _ovE.set(-1.15 * sujK, 0, 0); upLegR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (legL) { _ovE.set(1.5 * sujK, 0, 0); legL.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
      if (legR) { _ovE.set(1.5 * sujK, 0, 0); legR.quaternion.multiply(_ovQ.setFromEuler(_ovE)); }
    }
  }

  // ROUND 8 — IDLE LIFE + WALK REALISM (skinned rigs). Only runs while
  // a clip is playing (no clip = the procedural pose path in
  // characters.js / city-people.js already sways the body). Every
  // delta is a small post-multiplied quaternion applied AFTER the
  // mixer wrote the clip pose, so it never accumulates frame to frame
  // and never touches the bind pose. Cost: a few quaternion
  // multiplies per rig per frame — no extra mixers, no allocations
  // (module-level scratch _ovQ/_ovQ2/_ovE).
  _applyLifeOverlay() {
    if (!this.idleLife || !this.rigMap || !this.current) return;
    const t = this.elapsed;
    const ph = this.idlePhase;
    const head = this.rigMap.Head;
    const spine = this.rigMap.Spine;
    const mode = this.current.name;
    if (mode === 'idle') {
      // Gentle idle sway + slow head look-around + breathing.
      if (head) {
        _ovE.set(0.04 * Math.sin(t * 0.9 + ph * 1.7), 0.18 * Math.sin(t * 0.45 + ph), 0);
        head.quaternion.multiply(_ovQ.setFromEuler(_ovE));
      }
      if (spine) {
        _ovE.set(0.015 * Math.sin(t * 1.8 + ph), 0, 0);
        spine.quaternion.multiply(_ovQ.setFromEuler(_ovE));
      }
    } else if (mode === 'talk') {
      // Chatting NPCs: head nods (the talk clip already gestures the
      // arms; the nod is what sells "listening"). Verified playing in
      // the Round-8 smoke test (chat NPC head moves, talk clip active).
      if (head) {
        _ovE.set(0.06 * Math.sin(t * 2.4 + ph), 0.05 * Math.sin(t * 1.1 + ph), 0);
        head.quaternion.multiply(_ovQ.setFromEuler(_ovE));
      }
    } else if (mode === 'walk' || mode === 'walk2' || mode === 'run') {
      // Natural walk: torso counter-rotates against the ACTUAL leg
      // swing (read off the LeftUpLeg bone — no clock of our own, so
      // it can never drift out of phase with the legs), plus a small
      // head bob that grows with the stride.
      let legX = 0;
      const leg = this.rigMap.LeftUpLeg;
      if (leg) {
        _ovE.setFromQuaternion(leg.quaternion);
        legX = _ovE.x;
      }
      if (spine) {
        const yaw = THREE.MathUtils.clamp(-0.10 * legX, -0.06, 0.06);
        _ovE.set(0, yaw, 0);
        spine.quaternion.multiply(_ovQ.setFromEuler(_ovE));
      }
      if (head) {
        _ovE.set(0.02 * Math.abs(legX), 0, 0);
        head.quaternion.multiply(_ovQ.setFromEuler(_ovE));
      }
    }
    // Per-character / per-NPC swing amplitude (0.8-1.3): scales the
    // limb swing rest-relative. 1.0 (the default) skips the work.
    if (this.swingScale !== 1 && this.restPose) this._applySwingScale();
  }

  // Scale every limb's clip rotation rest-relative:
  //   q' = qRest * slerp(identity, qRest^-1 * qClip, scale)
  // A scale of 1.15 swings the arms/legs 15% wider, 0.85 15%
  // narrower — the walk still reads as the same clip, just with that
  // character's / NPC's own amplitude. Needs the rest pose; without
  // one it does nothing (never guesses a frame).
  _applySwingScale() {
    const s = this.swingScale;
    const limbs = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm',
      'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'];
    for (const key of limbs) {
      const bone = this.rigMap[key];
      const rest = this.restPose[key];
      if (!bone || !rest) continue;
      // qRel = rest^-1 * qClip
      _ovQ.copy(rest).invert().multiply(bone.quaternion);
      // scaled = slerp(identity, qRel, s)
      _ovQ2.identity().slerp(_ovQ, s);
      bone.quaternion.copy(rest).multiply(_ovQ2);
    }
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
//   13 clips total (8 original + 5 action clips added 1 Dec 2026:
//   punch / push / crouch / aim / phone — see the entries at the end
//   of MIXAMO_CLIP_LIST). Walk / run / idle / jump are the player core;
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
    relative: false, // ROUND 6 (Worker E): a seated pose, not a motion —
    // re-basing on frame 0 would zero it (arms at rest, legs straight).
    // Loaded as an absolute pose (re-based on the skeleton rest pose).
    notes: 'Search "driving" and pick the seated clip with hands forward (if the library shows a motorcycle/driving clip, take that one; otherwise take the seated "Sitting" clip and use the procedural applySeatedPose() fallback in this file). Loop: yes (hold pose).',
  },
  {
    id: 'sit', file: 'sit.glb', pick: 'Sitting',
    url: 'https://www.mixamo.com/#/?page=1&query=sitting',
    usedBy: 'NPC sitting on the downtown bench (and chat-pair sitters later)',
    inPlace: false,
    relative: false, // ROUND 6 (Worker E): absolute seated pose — see drive.
    notes: 'Seated idle. Loop: yes.',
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
  // --- 5 ACTION CLIPS (Danish/Ayesha deploy, 1 Dec 2026) ---
  // Downloaded against the Jody rig (all 5 share the Mixamo skeleton,
  // so they retarget onto all 4 characters — verified 0 missing nodes
  // on every skeleton). Converted FBX -> GLB with the Node converter
  // (gcc-r5-harness/convert-5clips.mjs — NOT Blender): the old
  // converter's /^mixamorig/ strip left "6Hips" (these clips use the
  // "mixamorig6:" prefix), so the strip is /^mixamorig\d*/ on bones
  // AND tracks. push + aim are TRIMMED to the action phase (see notes)
  // because the game's punch/push/aim actions last 0.45/0.5/0.8 s and
  // the raw clips only move late. SkinnedClipPlayer.play() routes
  // these 5 to the real clips when loaded and falls back to the
  // procedural overlays when a file is missing — a missing file never
  // breaks the action.
  {
    id: 'punch', file: 'punch.glb', pick: 'Hook Punch With The Rear Hand',
    url: 'https://www.mixamo.com/#/?page=1&query=punch',
    usedBy: 'Player punch (C key / PUNCH button) — replaces the procedural arm swing',
    inPlace: false, notes: '1.00 s, 31 frames. Motion is in the first 0.45 s (arm + 92deg torso twist), so the 0.45 s action window shows the strike. Loop: no — one-shot, holds the final pose.',
  },
  {
    id: 'push', file: 'push.glb', pick: 'Pushing An Object Forward',
    url: 'https://www.mixamo.com/#/?page=1&query=pushing',
    usedBy: 'Player push / shove (V key / PUSH button) — replaces the procedural shove',
    inPlace: false, notes: 'TRIMMED at conversion: raw clip is 3.97 s but the shove only happens at 2.0-3.97 s (arms surge 32deg->97deg); the first 2 s is walking up + placing hands. Trimmed to 1.93 s starting at the shove — the 0.5 s action window shows arms extending to full push. Loop: no — one-shot.',
  },
  {
    id: 'crouch', file: 'crouch.glb', pick: 'Crouch Walk Forward',
    url: 'https://www.mixamo.com/#/?page=1&query=crouch',
    usedBy: 'Player crouch / stealth (Ctrl held / CROUCH button) — replaces the static procedural bend while moving',
    inPlace: true, notes: '1.13 s crouch-walk cycle. Loop: yes — plays looped while crouched (a still crouch reads as shifting weight, never frozen).',
  },
  {
    id: 'aim', file: 'aim.glb', pick: 'Turning Around To Aim Gun',
    url: 'https://www.mixamo.com/#/?page=1&query=aim',
    usedBy: 'Player aim / use weapon (USE button) — replaces the procedural aim pose',
    inPlace: false, notes: 'TRIMMED at conversion: raw clip is 2.00 s; the arms only rise in the second half while the Hips turn peaks at 178deg (the character spins around). Trimmed to 1.0-1.8 s (0.80 s = the 0.8 s aim action) AND the Hips rotation track stripped — the body stays facing the target while the arms hold the raised aim pose. Loop: no — one-shot, holds the final pose.',
  },
  {
    id: 'phone', file: 'phone.glb', pick: 'Female Standing Talking On Phone',
    url: 'https://www.mixamo.com/#/?page=1&query=talking+on+phone',
    usedBy: 'Player phone pose (P key / PHONE button opens the panel) — the character talks on the phone while the panel is open',
    inPlace: false, notes: '38.83 s, 1166 frames — the arm stays raised (phone to ear) for most of the clip, so it loops cleanly as a held phone call. Loop: yes.',
  },
  // ROUND 13 (W37): 21 Quaternius UAL human clips (assets/animated/
  // quaternius-ual/). All Mixamo-clip GLB format (66 nodes, 53 channels,
  // 30 fps) so loadMixamoClip() + retargetClip() need no changes.
  // `file` carries the full path (loadMixamoClip uses it as-is when it
  // contains '/'); `relative` from the W37 §3.3 table — loops are
  // relative:true (blend from any pose), one-shots + held poses are
  // relative:false (absolute rotations are the correct motion).
  { id: 'swim', file: 'assets/animated/quaternius-ual/swim.glb', pick: 'Swim_Fwd_Loop', url: 'https://quaternius.com/', usedBy: 'Beach/sea swimming (front crawl) — THE key R13 clip, no Mixamo swim existed', inPlace: true, relative: true, notes: 'UAL Swim_Fwd_Loop, 1.33 s, 53 channels. Loop: yes.' },
  { id: 'tread-water', file: 'assets/animated/quaternius-ual/tread-water.glb', pick: 'Swim_Idle_Loop', url: 'https://quaternius.com/', usedBy: 'Treading water (idle in the sea)', inPlace: true, relative: true, notes: 'UAL Swim_Idle_Loop, 3.33 s, 53 channels. Loop: yes.' },
  { id: 'climb', file: 'assets/animated/quaternius-ual/climb.glb', pick: 'ClimbUp_1m', url: 'https://quaternius.com/', usedBy: 'Grand Peak climb (28 m) — one 1 m pull-up step; chain/loop it per metre', inPlace: false, relative: false, notes: 'UAL ClimbUp_1m, 0.67 s, 53 channels. One-shot.' },
  { id: 'carry-walk', file: 'assets/animated/quaternius-ual/carry-walk.glb', pick: 'Walk_Carry_Loop', url: 'https://quaternius.com/', usedBy: 'Rescue: carrying a person/stretcher while walking', inPlace: true, relative: true, notes: 'UAL Walk_Carry_Loop, 2.00 s, 53 channels. Loop: yes.' },
  { id: 'sit-down', file: 'assets/animated/quaternius-ual/sit-down.glb', pick: 'Sitting_Enter', url: 'https://quaternius.com/', usedBy: 'Sit onto bench/chair/beach (pairs with sitting)', inPlace: false, relative: false, notes: 'UAL Sitting_Enter, 1.30 s, 53 channels. One-shot.' },
  { id: 'sitting', file: 'assets/animated/quaternius-ual/sitting.glb', pick: 'Sitting_Idle_Loop', url: 'https://quaternius.com/', usedBy: 'Seated idle — 2nd seated idle alongside existing sit.glb (different pose)', inPlace: false, relative: false, notes: 'UAL Sitting_Idle_Loop, 1.67 s, 53 channels. Loop (held pose).' },
  { id: 'stand-up', file: 'assets/animated/quaternius-ual/stand-up.glb', pick: 'Sitting_Exit', url: 'https://quaternius.com/', usedBy: 'Stand up from bench/chair (pairs with sit-down)', inPlace: false, relative: false, notes: 'UAL Sitting_Exit, 1.03 s, 53 channels. One-shot.' },
  { id: 'get-up', file: 'assets/animated/quaternius-ual/get-up.glb', pick: 'LayToIdle', url: 'https://quaternius.com/', usedBy: 'Lying flat → standing. Rescue recovery; frame 0 IS the lying pose', inPlace: false, relative: false, notes: 'UAL LayToIdle, 1.53 s, 53 channels. One-shot.' },
  { id: 'pick-up', file: 'assets/animated/quaternius-ual/pick-up.glb', pick: 'PickUp_Table', url: 'https://quaternius.com/', usedBy: 'Pick up an item (missions, shops)', inPlace: false, relative: false, notes: 'UAL PickUp_Table, 0.83 s, 53 channels. One-shot.' },
  { id: 'interact', file: 'assets/animated/quaternius-ual/interact.glb', pick: 'Interact', url: 'https://quaternius.com/', usedBy: 'Reach/press/use (shop counter, door, machine)', inPlace: false, relative: false, notes: 'UAL Interact, 2.00 s, 53 channels. One-shot.' },
  { id: 'eat', file: 'assets/animated/quaternius-ual/eat.glb', pick: 'Consume', url: 'https://quaternius.com/', usedBy: 'Eating/drinking at food stalls, bakery, dhaba', inPlace: false, relative: false, notes: 'UAL Consume, 1.33 s, 53 channels. One-shot.' },
  { id: 'dance', file: 'assets/animated/quaternius-ual/dance.glb', pick: 'Dance_Loop', url: 'https://quaternius.com/', usedBy: 'Beach/park NPC dancing, celebrations', inPlace: true, relative: true, notes: 'UAL Dance_Loop, 1.00 s, 53 channels. Loop: yes.' },
  { id: 'jog', file: 'assets/animated/quaternius-ual/jog.glb', pick: 'Jog_Fwd_Loop', url: 'https://quaternius.com/', usedBy: 'NPC jog (slower than run.glb) — walker variety', inPlace: true, relative: true, notes: 'UAL Jog_Fwd_Loop, 0.93 s, 53 channels. Loop: yes.' },
  { id: 'arms-folded', file: 'assets/animated/quaternius-ual/arms-folded.glb', pick: 'Idle_FoldArms_Loop', url: 'https://quaternius.com/', usedBy: 'Guard/shopkeeper standing idle, arms folded', inPlace: false, relative: true, notes: 'UAL Idle_FoldArms_Loop, 2.50 s, 53 channels. Loop (held pose).' },
  { id: 'yes', file: 'assets/animated/quaternius-ual/yes.glb', pick: 'Yes', url: 'https://quaternius.com/', usedBy: 'THUMBS UP gesture (not a head nod). NPC agreement', inPlace: false, relative: false, notes: 'UAL Yes, 2.50 s, 53 channels. One-shot.' },
  { id: 'no', file: 'assets/animated/quaternius-ual/no.glb', pick: 'No', url: 'https://quaternius.com/', usedBy: 'Head-shake "no" gesture. NPC refusal', inPlace: false, relative: false, notes: 'UAL No, 2.50 s, 53 channels. One-shot.' },
  { id: 'knockback', file: 'assets/animated/quaternius-ual/knockback.glb', pick: 'Hit_Knockback', url: 'https://quaternius.com/', usedBy: 'Scare/knockout reaction (thrown back). Game has scare + knockout, no killing', inPlace: false, relative: false, notes: 'UAL Hit_Knockback, 0.83 s, 53 channels. One-shot.' },
  { id: 'walk-formal', file: 'assets/animated/quaternius-ual/walk-formal.glb', pick: 'Walk (formal)', url: 'https://quaternius.com/', usedBy: '3rd walk variant (formal/upright) — NPC walker variety', inPlace: true, relative: true, notes: 'UAL Walk (formal), 1.33 s, 53 channels. Loop: yes.' },
  { id: 'sitting-talk', file: 'assets/animated/quaternius-ual/sitting-talk.glb', pick: 'Sitting_Talk', url: 'https://quaternius.com/', usedBy: 'Seated talking with hand gestures — bench chats', inPlace: false, relative: false, notes: 'UAL Sitting_Talk, 2.93 s, 53 channels. Loop (held pose).' },
  { id: 'rail', file: 'assets/animated/quaternius-ual/rail.glb', pick: 'Rail (lean)', url: 'https://quaternius.com/', usedBy: 'Leaning on a rail — beach promenade / bridge NPCs', inPlace: false, relative: false, notes: 'UAL Rail (lean), 2.50 s, 53 channels. Loop (held pose).' },
  { id: 'rail-call', file: 'assets/animated/quaternius-ual/rail-call.glb', pick: 'Rail_Call', url: 'https://quaternius.com/', usedBy: 'Leaning on a rail while on the phone — promenade life', inPlace: false, relative: false, notes: 'UAL Rail_Call, 2.50 s, 53 channels. Loop (held pose).' },
]);

// Default manifest for loadAllClips(): name + file per clip above.
// `relative` is true except for the pose clips (drive/sit), which are
// absolute poses — loadAllClips passes it through, and useLoadedClip
// stashes it on the clip for the later per-NPC retarget.
export const MIXAMO_MANIFEST = Object.freeze(
  MIXAMO_CLIP_LIST.map((c) => ({ name: c.id, file: c.file, relative: c.relative !== false })),
);
