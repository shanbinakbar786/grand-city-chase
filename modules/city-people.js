import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MixamoClipPlayer, SkinnedClipPlayer } from './mixamo.js';
import { cloneCharacter, varyNPCAppearance, applySkinnedProceduralPose, makeSkinnedPlayer } from './skinned.js';

// ============================================================================
// Grand City Chase — city-people.js (Worker E — HUMANS)
// ----------------------------------------------------------------------------
// Every person that is NOT the player: all 28 NPC pedestrians, moved
// verbatim out of modules/world.js (DAY VIEW section) and improved with
// simple separation so they no longer walk through each other or the
// player (CITY-PLAN.md §1 mistake #6).
//
//   export function buildPeople(ctx) → { npcs, setPlayerPosition,
//                                        separateNPCs }
//
// NPCs (54 total — ROUND 8: 45 + 5 new-district adults + 4 children.
// DENSITY, CITY-PLAN.md §9: the 28-NPC count is the floor; 17 more
// walkers were added so every district and the outer avenue stretches
// have people in them, not just the centre avenues):
//   49 walking — NS avenue sidewalks x = ±6.5 (z ±160, ROUND 9 cap —
//     the old ±190 south stretch walked into the sea), EW avenue
//     sidewalks z = ±6.5 (incl. outer stretches x ±100..190), bazaar
//     street, beach boardwalk, mall forecourt, village paths (same
//     from/to ranges as world.js, plus the outer stretches, which are
//     the same sidewalks extended to the edges), + 5 new-district lines
//     (Airport / University / Port / Stadium / Industrial, one walker
//     each) + 4 children (University 2, Village 2) + 2 bridge walkers
//     (ROUND 9: x=±4.5, z 162..228 — repurposed NS outer stretches).
//    2 chatting pairs — downtown (-20, 40) and bazaar (-135, -20).
//    1 sitting — downtown bench (-9, 30), facing the road.
// Look (round 2 — owner: "must look like REAL humans, not clones"):
// sphere heads with painted faces via a LOCAL 6-variant painter
// (paintNpcFace: male / beard / moustache / female / elder + per-face
// jitter in eye size, brow angle, blush, freckles), 5 skin tones,
// 5 hair colours, 8 hair styles, 6 jacket / 5 trouser / 10 shirt
// colours, heights 0.93..1.07, blob contact shadows via
// ctx.makeBlobShadow. NPCs stay as separate animated meshes/groups —
// NOTHING here goes in a merge bucket.
//
// ROUND 3 (owner 29 Nov 2026: face still not human, game still
// cartoon-like): the NPC faces get the same painter rebuild as the
// players (almond lid-cut eyes, tapered brows, curved hairline, soft
// nose, shaped lips, mottled skin, jaw-hugging beard); the NPC HEADS
// shrink to real proportions (1:5.6 -> ~1:7, scale only, 0 tris) and
// the hair cap is shallowed (0.42π -> 0.30π) so the brows are visible
// again. NPC count/variety/separation untouched.
//
// ROUND 4 — NPC MERGE (Worker A, draw-call + tri budget): each NPC's
// parts are merged into vertex-coloured geometry, ~7 meshes per NPC
// instead of ~13 (45 NPCs: 583 -> ~315 part meshes). Per NPC, exactly
// 7 meshes: torso (torso box + jacket panels, one vertex-coloured
// mesh); head pivot (ONE multi-material mesh: head sphere + hair parts
// in a vertex-coloured group + the painted face plate in its own group
// with the per-NPC face material — the face painter is untouched and
// the face still renders from its own texture); legL / legR pivots
// (one vertex-coloured leg mesh each); armL / armR pivots (one
// vertex-coloured arm mesh each); blob shadow (unchanged). The pivots
// are the same Groups world.js rotates (leg/arm swing, head look,
// sitting fold), so the walk/chat/sit animation code in world.js is
// untouched and the npc record shape is unchanged. Merging alone saves
// no triangles, so the merge also cuts sphere segment counts where the
// face texture (per-fragment) and smooth normals carry the detail, not
// the tessellation: head 8x6 -> 6x3, face plate 8x6 -> 4x3, hair cap
// 8x5 -> 5x2, bun sphere -> box. Small parts dropped to meet the hard
// 10,000-tri saving (12-24 tris each on every NPC, reading only at
// arm's length): shoe boxes (legs end in trouser bottoms again),
// curly hair bumps (curly reads as the plain cap), bald side-hair
// boxes (bald is now fully bald). Jacket panels survive as
// single-sided planes (identical from the front, where they are seen).
// Faces, 6 face variants, chat pairs, sitting NPC, paths/lanes/
// speeds, counts (45) and the public API are all unchanged.
//
// SEPARATION (the big fix) — two parts, both cheap and local:
//   (a) LANES: every walker gets a lateral lane offset off its path
//       centre (cycling -0.6 / 0 / +0.6 m), baked into `fixed` at build
//       time, so no two walkers on the same path share the exact same
//       line. `lane` (the offset) and `pathFixed` (the path centre) are
//       kept on the npc record; `fixed` is the line actually walked.
//       The coordinator's update loop needs NO change for lanes: it
//       already positions walkers from `n.fixed` / `n.pos`.
//   (b) separateNPCs(npcs, dt) — call ONCE per frame, BEFORE the
//       coordinator's walker advance (the loop in world.js that does
//       `n.pos += n.dir * n.speed * step`). It only does separation
//       bookkeeping, it does NOT move anyone itself:
//         - same direction, same axis + same line, gap < 0.5 m: the
//           TRAILING walker pauses (its `speed` is set to 0 for the
//           frame; its original speed is kept in `_baseSpeed` and
//           restored as soon as the gap reopens, so it walks on).
//         - head-on, same axis + same line, gap < 0.5 m: one walker
//           sidesteps to a parallel line (`fixed` shifted ±0.8 m) and
//           the shift is held until the pair is > 1.2 m apart, so the
//           two can pass each other instead of deadlocking nose to nose.
//           The side is picked by clearance (fewest walkers already
//           near that line) — a blind step could land 0.2 m from a
//           walker on the neighbouring lane.
//         - crossing / neighbouring-lane pairs (different axis, or a
//           different line) inside 0.6 m: the slower walker yields
//           (pauses) until the other has passed.
//         - player within 1.2 m of a walker (see setPlayerPosition):
//           that walker pauses and sidesteps 0.5 m away from the
//           player, and walks on once the player is > 1.6 m away.
//       Pauses/shifts are recomputed from the live positions every
//       frame, so nothing can get stuck paused: a walker only stays
//       paused while the gap / the player is actually too close.
//   Chat / sit NPCs are never paused or shifted (they are not walking).
//
// PLAYER: setPlayerPosition(x, z) tells the separation step where the
// player is (call it every frame from the coordinator loop, or whenever
// the player moves). Call setPlayerPosition(null) / () to clear it
// (e.g. when the player is driving — the car, not the walker, is the
// thing to avoid then, and that is vehicles.js / police.js territory,
// not this file).
//
// NPC record shape (same as world.js, plus the lane/separation fields):
//   { group, legL, legR, armL, armR, head, phase,
//     mode: 'walk' | 'chat' | 'sit',
//     axis, fixed, from, to, speed, dir, pos,        // walkers only
//     lane, pathFixed, _baseSpeed, _baseFixed }      // separation
// Walkers also carry _shift (current lateral sidestep, 0 normally) and
// _shiftPeer (the npc they stepped aside for, or null).
//
// Materials: skin / pants / jacket / hair / shirt mats are created ONCE
// here and shared across all 28 NPCs. The ONLY per-NPC material is the
// face material — unavoidable, because every NPC gets its own painted
// face texture (same as world.js). Geometries are shared too.
// No game logic: no missions, prices, saves, unlocks, zones or spawns.
// ============================================================================

// ROUND 9 (Worker N — NPC real humans): the owner said the walking
// people are still frozen/cartoon while the 4 players are real humans.
// Diagnosis (harness check-r9-npcs.mjs, Node + CDP): the clip machinery
// itself works — 45/45 adult walkers are skinned GLBs, their walk clips
// play with 0.6-1.0 rad leg swing — but THREE things read as gliding /
// cartoon at phone distance:
//   (a) CADENCE: walk speed was random (0.64-1.8 m/s) while the clips'
//       natural stride speeds are walk 1.07 m/s and walk-casual
//       1.50 m/s (foot-excursion measurement) — so most walkers moved
//       up to 1.4x faster than their legs stepped (feet sliding
//       forward = "gliding"), and slow walk-casual walkers moonwalked
//       at 0.5x. FIX: each walker's speed is now derived from its own
//       clip's natural speed x swing amplitude (±15%), and the action
//       timeScale is set so cadence always matches ground speed.
//   (b) PAUSE-STEPPING: a walker paused by separation kept playing its
//       walk clip — legs stepping while the body stood still. FIX:
//       a walker paused > 0.4 s crossfades to the idle clip (added per
//       walker at attach) and back to its walk clip when it moves on.
//   (c) VARIETY: only 2 rigs (Arslan/Sara). FIX: decimated
//       danish-npc.glb / ayesha-npc.glb (Adam/Jody, ~6.5k tris each)
//       join the rotation — male variants alternate Arslan/Danish,
//       female alternate Sara/Ayesha; a missing file falls back to
//       the Arslan/Sara rig as before. NOTE for the coordinator: the
//       two new files must be added to sw.js CORE (this worker may
//       not touch sw.js) or they only load over the network, not
//       from the offline cache.
//   (d) PATHS: the NS avenue sidewalks ran to z ±190 — straight into
//       the sea (water z 165..225). FIX: capped at z ±160; the two
//       outer-stretch entries are repurposed as bridge walkers
//       (x=±4.5, z 162..228) so NPCs visibly use the bridge (deck
//       x=0 width ~12, z 158→232; corridor x -6..6). Total stays 54.
const NPC_WALK_NATURAL = Object.freeze({
  // Clip natural stride speeds (m/s), measured in the harness
  // (check-r9-npcs.mjs, foot-excursion method on a standalone skinned
  // NPC clone at swingScale exactly 1). They differ PER RIG — Sara's
  // stride is ~21% shorter than Arslan's (shorter legs / dress rig),
  // so one global constant made every Sara walker slide ~1.26x:
  //   arslan walk 1.17 / walk2 1.22; danish 1.16 / 1.21;
  //   sara   walk 0.93 / walk2 0.97; ayesha 1.10 / 1.14.
  // A walker's ground speed is derived from its own rig's + clip's
  // natural speed (see addNPC), so its feet plant instead of sliding;
  // the action timeScale (see applyWalkCadence) corrects the residual
  // ±15% so cadence always matches ground speed.
  arslan: { walk: 1.17, walk2: 1.22 },
  danish: { walk: 1.16, walk2: 1.21 },
  sara: { walk: 0.93, walk2: 0.97 },
  ayesha: { walk: 1.10, walk2: 1.14 },
});
// Natural stride speed for one NPC: its rig's table (above), falling
// back to Arslan's when the rig is unknown (e.g. a procedural child,
// which has no rigName — children use the 0.65 leg scale instead).
function npcNaturalSpeed(n, clipName) {
  const table = (n && n.rigName && NPC_WALK_NATURAL[n.rigName])
    || NPC_WALK_NATURAL.arslan;
  return table[clipName] || table.walk;
}
// centred on the path line, so ±0.6 m stays well on the pavement, and
// 0.6 m between neighbouring lanes keeps shoulders from overlapping.
const LANES = [-0.6, 0, 0.6];
// Sidestep used to pass a head-on walker, and to step away from the player.
const PASS_SHIFT = 0.8;
const PLAYER_SHIFT = 0.5;
// Separation distances (m).
// Pause / sidestep engage at 0.6 m — a 0.1 m safety margin over the
// 0.5 m floor, so a walker that is braking never actually gets within
// 0.5 m of the one ahead (at most ~0.05 m is covered per frame).
const MIN_GAP = 0.6;      // trailing walker pauses inside this gap
const CLEAR_GAP = 1.2;    // sidestep is held until the pair is this far apart
const PLAYER_NEAR = 1.2;  // walker pauses when the player is this close
const PLAYER_CLEAR = 1.6; // ... and walks on once the player is this far

// The 40 walker paths: the 23 world.js paths in their exact order and
// with their exact from/to ranges, then the 17 §9 density additions.
// axis 'z' = walks along z, fixed x (NS avenue sidewalks, bazaar street,
// village path); axis 'x' = walks along x, fixed z (EW avenue sidewalks,
// beach boardwalk, mall forecourt).
const WALKER_PATHS = [
  // NS avenue sidewalks (x = ±6.5). ROUND 9: capped at z ±160 — the
  // old ±170 range walked to the water's edge and the outer stretches
  // (±190) walked straight INTO the sea (water z 165..225).
  ['z', -6.5, -160, 160], ['z', 6.5, -160, 160],
  // EW avenue sidewalks (z = ±6.5).
  ['x', -6.5, -170, 170], ['x', 6.5, -170, 170],
  // One each: bazaar street, beach boardwalk, mall forecourt, village path.
  ['z', -125, -28, 28],   // bazaar street
  ['x', 112, -50, 50],    // beach boardwalk
  ['x', 10, 100, 122],    // mall forecourt, WEST of the mall link road
  ['z', -24, -178, -112], // village path
  // 11 more walkers so the streets feel full (23 walking total).
  ['z', -140, -28, 28], ['z', -110, -28, 28], // bazaar
  ['x', 118, -50, 50], ['x', 106, -50, 50],   // beach
  ['x', 18, 138, 160],                          // mall forecourt, EAST of the link road
  ['z', 24, -178, -112], ['z', -40, -178, -112], // village
  // DENSITY (§9, owner playtest 29 Nov 2026): 17 more walkers so the
  // streets are full wherever the player goes — the outer stretches of
  // both avenues (same sidewalks, extended to the map edges) and second
  // walkers on the bazaar street, beach boardwalk, mall forecourt and
  // village paths. No new path lines: outer stretches use the avenue
  // sidewalks, the rest reuse the existing district lines (a second
  // walker on a line takes the next lane; if all three lanes are taken
  // the lane repeats and separateNPCs handles the pair — see below).
  // ROUND 9 — BRIDGE walkers: these two entries REPLACE the old NS
  // avenue outer stretches (x = ±6.5, z ±100..190 — the south one
  // walked straight into the sea). Same NPC total, 54; the main
  // sidewalks above still cover z ±160 on both sides. The bridge deck
  // runs along x=0, width ~12, z 158→232 (the parallel bridge worker's
  // contract); these walkers stay inside its corridor (x -6..6) on
  // lanes x=±4.5, z 162..228, so NPCs visibly USE the bridge instead
  // of the avenue walkers turning back at the shore.
  ['z', -4.5, 162, 228], ['z', 4.5, 162, 228],
  // EW avenue outer stretches (z = ±6.5, x ±100..190).
  ['x', -6.5, -190, -100], ['x', 6.5, 100, 190],
  ['x', -6.5, 100, 190], ['x', 6.5, -190, -100],
  // Second walkers: bazaar street (2), beach boardwalk (2),
  // mall forecourt (2), village paths (3). Forecourt walkers stay on
  // their side of the mall link road (x=130) — the old 100..160 range
  // walked straight ACROSS the link road, which is a road, not a path.
  ['z', -125, -28, 28], ['z', -140, -28, 28], // bazaar
  ['x', 112, -50, 50], ['x', 106, -50, 50],   // beach
  ['x', 10, 138, 160], ['x', 18, 100, 122],   // mall forecourt (split by the link road)
  ['z', -24, -178, -112], ['z', 24, -178, -112], ['z', -40, -178, -112], // village
  // ROUND 8 — 5 NEW DISTRICTS (one walker each, 45 -> 50 adults).
  // FIXED walk lines from the round-8 brief — another worker builds
  // the streets there, these lines must match. The 5th element is
  // the skinned-model variant, ALTERNATING male/female so the new
  // districts show both Arslan and Sara GLBs. NOTE: these lines sit
  // outside the old ±195 map (the round-8 map is bigger) — the
  // coordinator / roads worker owns the expanded bounds.
  ['x', -175, 120, 170, 'male'],    // Airport: z=-175, x 120..170
  ['z', -280, -300, -260, 'female'], // University: x=-280, z -300..-260
  ['z', 340, -20, 20, 'male'],      // Port: x=340, z -20..20
  ['x', 260, 260, 300, 'female'],   // Stadium: z=260, x 260..300
  ['z', -280, 260, 300, 'male'],    // Industrial: x=-280, z 260..300
  // COORDINATOR (Round 8 integration): 2 MORE walkers per new district
  // (3 per district, 10 total) — repurposed from 10 near-duplicate
  // avenue-sidewalk entries above (same NPC total, 54; no tri cost).
  // Variants alternate so each district shows both Arslan and Sara GLBs.
  ['x', -175, 120, 170, 'female'], ['x', -175, 120, 170, 'male'],   // Airport 2nd + 3rd
  ['z', -280, -300, -260, 'male'], ['z', -280, -300, -260, 'female'], // University 2nd + 3rd
  ['z', 340, -20, 20, 'female'], ['z', 340, -20, 20, 'male'],       // Port 2nd + 3rd
  ['x', 260, 260, 300, 'male'], ['x', 260, 260, 300, 'female'],     // Stadium 2nd + 3rd
  ['z', -280, 260, 300, 'female'], ['z', -280, 260, 300, 'male'],   // Industrial 2nd + 3rd
];

// ROUND 8 — 4 CHILD NPCs (procedural, scale ~0.65, 2 boys + 2 girls).
// Same [axis, fixed, from, to, variant] shape as WALKER_PATHS. They
// walk the University line (2) and the Village paths (2) on the
// existing procedural pose path (mode 'walk', child: true — see
// addNPC). Tri cost is tiny (a child is a scaled procedural NPC).
const CHILD_WALKERS = [
  ['z', -280, -295, -265, 'male'],   // University boy
  ['z', -280, -290, -260, 'female'], // University girl
  ['z', -24, -178, -112, 'male'],    // Village boy
  ['z', 24, -178, -112, 'female'],   // Village girl
];

// Chat pairs: [x, z, alongX] — same spots as world.js.
const CHAT_PAIRS = [
  [-20, 40, true],    // downtown, between the tower rows
  [-135, -20, false], // bazaar, by the stalls
];

// Sitting NPC: [x, z, rotY] — downtown bench, faces the road (world.js
// placed the bench at (-9, 30) and the sitter on it).
const SIT_SPOT = [-9, 30, Math.PI / 2];

// 2D position of a walker from its along-path coordinate and its line.
function walkerXZ(n) {
  return n.axis === 'z' ? { x: n.fixed, z: n.pos } : { x: n.pos, z: n.fixed };
}

// ------------------------------------------------------------------
// ROUND 5 (Worker E) — LIVE NPC REGISTRY + STEP-ASIDE.
// world.js builds people BEFORE traffic and never passes the NPC list
// to traffic or vehicles, and world.js is not ours to touch — so the
// built list is registered here, at module level, where both
// city-traffic.js (car/tram braking) and vehicles.js (player-vehicle
// step-aside) can read it with getLiveNPCs(). buildPeople() refreshes
// it on every build, so the registry always matches the live world.
// An explicit list passed to a module's setPedestrians() overrides
// the registry for that module (harness / coordinator use).
// ------------------------------------------------------------------
let liveNPCs = null;
export function getLiveNPCs() {
  return liveNPCs;
}

// How far an NPC steps sideways when a player vehicle comes at them,
// and how long (in world.update frames, ~2 s at 60 fps) they hold the
// stepped-aside line before walking back to their base lane.
export const STEP_ASIDE_DIST = 1.6;
export const STEP_ASIDE_FRAMES = 120;

/**
 * Step an NPC aside, away from a vehicle — nobody is hurt, no damage,
 * no knockdown. Walkers step sideways (perpendicular to their path),
 * 1.6 m — clear of a car's half-width (0.95 m) + the NPC's own radius
 * (0.45 m) = 1.4 m — and hold the shifted line for STEP_ASIDE_FRAMES
 * frames (separateNPCs releases them; see step 1 below). Chat / sit
 * NPCs have no path, so the group itself moves 1.6 m along awayDir.
 * @param {Object} npc — an npc record from buildPeople()
 * @param {Object} awayDir — { x, z } pointing away from the vehicle
 * @returns {boolean} true if the NPC stepped aside
 */
export function stepAside(npc, awayDir) {
  if (!npc || !npc.group || !npc.group.position) return false;
  const ax = (awayDir && typeof awayDir.x === 'number') ? awayDir.x : 0;
  const az = (awayDir && typeof awayDir.z === 'number') ? awayDir.z : 0;
  const len = Math.hypot(ax, az);
  const ux = len > 1e-6 ? ax / len : 1;
  const uz = len > 1e-6 ? az / len : 0;
  npc._stepAsideFrames = STEP_ASIDE_FRAMES;
  if (npc.mode === 'walk' && typeof npc.fixed === 'number' && npc.axis
    && typeof npc._baseFixed === 'number') {
    // Lateral component of awayDir picks the side; if the vehicle is
    // dead ahead/behind (no lateral component), step to the + side.
    const lateral = npc.axis === 'z' ? ux : uz;
    const side = lateral >= 0 ? 1 : -1;
    npc._shift = side * STEP_ASIDE_DIST;
    npc._shiftPeer = 'vehicle';
    npc.fixed = npc._baseFixed + npc._shift;
    if (npc.axis === 'z') npc.group.position.x = npc.fixed;
    else npc.group.position.z = npc.fixed;
    return true;
  }
  npc._shiftPeer = 'vehicle';
  npc.group.position.x += ux * STEP_ASIDE_DIST;
  npc.group.position.z += uz * STEP_ASIDE_DIST;
  return true;
}

// ------------------------------------------------------------------
// ROUND 6 (Worker A) — MIXAMO CLIP WIRING FOR NPCs.
// One MixamoClipPlayer per NPC, one clip per NPC; the source clips are
// loaded ONCE by the caller (index.html: loadAllClips with no targetRig)
// and shared — addClip retargets each clip onto that NPC's rig, a
// one-time cost per NPC. Assignment is deterministic (walker index
// parity, not random), so the same NPC always gets the same walk:
//   walkers alternate 'walk' / 'walk2' (walk-casual) by walker index;
//   chat pairs get 'talk'; the sitter gets 'sit' — with the leg tracks
//   EXCLUDED, so the clip drives Head + arms only and the procedural
//   -1.35 leg fold from world.js survives (the sit clip's straight
//   legs would hang 0.75 m from a hip 0.47 m above the ground and clip
//   under the floor). A clip missing from the map skips that NPC
//   silently — it keeps its procedural animation. Each NPC is wrapped
//   in its own try/catch, so one bad NPC never breaks the rest.
// The player is wired separately (index.html buildPlayer); this only
// touches NPC records. 0 tris / 0 meshes / 0 draw calls — clips only.
// ------------------------------------------------------------------
// ROUND 9 — walk cadence: set the playing walk action's timeScale so
// the legs step at the cadence the NPC's ground speed needs:
//   timeScale = groundSpeed / (clip natural speed x swingAmp x childScale)
// The speed is already derived from the natural speed (addNPC), so
// this is normally 0.85-1.15; it is clamped to [0.6, 1.8] so a
// pathological combination can never make a walker sprint in place or
// crawl. Call after every play() of a walk clip — play() creates a
// fresh action, so a timeScale set on the previous action is lost.
// NPC-side only (city-people.js); the player clip wiring is untouched.
function applyWalkCadence(n, clipName) {
  try {
    const p = n._clipPlayer;
    if (!p || !p.current || !p.current.action) return;
    const natural = npcNaturalSpeed(n, clipName);
    const scale = (n.swingAmp || 1) * (n.child ? 0.65 : 1);
    const ground = n._baseSpeed || n.speed || natural;
    const ts = Math.min(1.8, Math.max(0.6, ground / (natural * scale)));
    p.current.action.timeScale = ts;
    n._walkTimeScale = ts;
  } catch (e) { /* cadence is cosmetic — never break attach */ }
}

// ROUND 9 — idle clip for walkers: a walker paused by separation
// (speed 0) must not keep stepping in place. Walkers also get the
// 'idle' clip at attach time (when it loaded), so updateNPCClips can
// crossfade a long-paused walker to idle and back to its walk clip.
// The idle clip is never the counted attachment — a walker without it
// just keeps its walk clip while paused, as before.
function addIdleClipForWalker(n, get) {
  try {
    const idle = get('idle');
    if (!idle || !n._clipPlayer) return;
    if (typeof n._clipPlayer.hasClip === 'function' && n._clipPlayer.hasClip('idle')) return;
    n._clipPlayer.addClip(idle, 'idle', { hipsMode: 'y' });
  } catch (e) { /* idle is optional — never break attach */ }
}

export function attachNPCClips(npcs, clips) {
  const get = (name) => {
    if (!clips) return null;
    if (typeof clips.get === 'function') return clips.get(name) || null;
    return clips[name] || null;
  };
  let attached = 0;
  let walkIndex = 0;
  for (const n of npcs || []) {
    try {
      let clipName = null;
      let exclude = null;
      if (n.mode === 'walk') {
        // ROUND 8 — per-NPC walk style: 'walk' for most, 'walk2'
        // (walk-casual) for ~30% (n.walkStyle, assigned at build).
        // Falls back to the old walker-index parity when a record
        // has no walkStyle (e.g. a record built before Round 8).
        clipName = n.walkStyle || ((walkIndex % 2 === 0) ? 'walk' : 'walk2');
        walkIndex++;
      } else if (n.mode === 'chat') {
        clipName = 'talk';
      } else if (n.mode === 'sit') {
        clipName = 'sit';
        exclude = ['LeftUpLeg', 'RightUpLeg'];
      } else {
        continue;
      }
      const clip = get(clipName);
      if (!clip) continue; // clip missing — NPC stays procedural
      if (n.skinned) {
        // ROUND 7: a skinned NPC plays the clip on its own skeleton
        // (no retarget — the skeleton IS the Mixamo skeleton), with
        // the frame conversions in SkinnedClipPlayer.addClip: the
        // rotation tracks are re-based rest-relative (the Hips rest
        // carries the axis conversion — without it the body lies
        // flat) and the Hips position track is scaled into model
        // units. No leg exclusion for sit: the sit clip's full seated
        // pose is correct on a real skeleton; the exclusion was only
        // for the procedural rig's -1.35 fold.
        const sp = makeSkinnedPlayer(n, {
          // ROUND 8: this NPC's own swing amplitude (0.8-1.3) and
          // idle phase offset (so 50 NPCs never sway in lockstep).
          swingScale: n.swingAmp || 1,
          idlePhase: n.phase || 0,
        });
        if (!sp) continue;
        sp.addClip(clip, clipName, { hipsMode: 'y' });
        if (!sp.play(clipName)) continue;
        n._clipPlayer = sp;
        if (n.mode === 'walk') {
          n._walkClipName = clipName;
          applyWalkCadence(n, clipName);
          addIdleClipForWalker(n, get);
        }
        attached++;
        continue;
      }
      const player = new MixamoClipPlayer(n);
      player.addClip(clip, clipName, exclude ? { exclude } : undefined);
      if (!player.play(clipName)) continue;
      n._clipPlayer = player;
      if (n.mode === 'walk') {
        n._walkClipName = clipName;
        applyWalkCadence(n, clipName);
        addIdleClipForWalker(n, get);
      }
      attached++;
    } catch (e) { /* one bad NPC never breaks the rest */ }
  }
  return attached;
}

// Advance every attached NPC clip ONE frame. Call AFTER world.update()
// each frame, so the clip pose overwrites the procedural pose (same
// order as the player: player.update() then animPlayer.update()).
// Never throws — a broken player is skipped, the frame goes on.
// ROUND 9 — pause-to-idle: a walker whose speed is 0 (paused by
// separation) would otherwise keep stepping in place — legs moving
// while the body stands still reads as gliding. After 0.4 s paused
// it crossfades to its idle clip; the moment it moves again it
// crossfades back to its walk clip (cadence re-applied). The 0.4 s
// hysteresis keeps brief separation flickers from churning fades.
export function updateNPCClips(npcs, dt) {
  for (const n of npcs || []) {
    if (!n._clipPlayer) continue;
    try {
      if (n.mode === 'walk' && n._walkClipName) {
        const p = n._clipPlayer;
        if (n.speed === 0) {
          n._pauseT = (n._pauseT || 0) + (dt || 0);
          if (n._pauseT > 0.4 && p.currentClipName !== 'idle'
            && typeof p.hasClip === 'function' && p.hasClip('idle')) {
            p.play('idle');
          }
        } else {
          n._pauseT = 0;
          if (p.currentClipName === 'idle' && p.play(n._walkClipName)) {
            applyWalkCadence(n, n._walkClipName);
          }
        }
      }
      n._clipPlayer.update(dt);
    } catch (e) { /* never break a frame */ }
  }
}

// Dispose a procedural NPC group that is being replaced by its skinned
// rig (upgradeNPCToSkinned): the merged part geometries are per-NPC,
// the face material + its painted texture are per-NPC, the blob-shadow
// material is per-mesh — all three are disposed. The shared
// vertex-colour material (npcVcMat, one for every NPC) and the shared
// blob-shadow texture are NEVER disposed here. Never throws.
function disposeProceduralNPCGroup(group) {
  if (!group) return;
  try {
    group.traverse((o) => {
      if (!o.isMesh) return;
      try { if (o.geometry) o.geometry.dispose(); } catch (e) {}
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        try {
          if (m.userData && m.userData.isNpcFace) {
            if (m.map) m.map.dispose(); // per-NPC painted face texture
            m.dispose();
          } else if (m.isMeshBasicMaterial) {
            m.dispose(); // blob contact shadow: per-mesh material, SHARED texture — map untouched
          }
        } catch (e) {}
      }
    });
  } catch (e) { /* disposal is best-effort — never break the upgrade */ }
}

// ROUND 11 (W1 — split preload): upgrade ONE procedural NPC to its
// skinned rig once that rig's NPC GLB arrives in the background.
// The SAME record object is mutated — walk state (mode/pos/dir/speed/
// phase/path) is untouched; only the group and its pivots are swapped,
// so world.js (which holds the records) needs no update. The walker
// keeps its exact spot + facing; its speed is re-derived from the new
// rig's natural stride with the same relative factor, so cadence still
// matches ground speed. Clips are attached immediately when `clips`
// is provided (same call as the boot attach). Children are never
// upgraded (no child GLB exists); already-skinned NPCs are a no-op.
// Returns true when the NPC was upgraded.
export function upgradeNPCToSkinned(npc, characters, clips, makeBlobShadow) {
  if (!npc || npc.skinned || npc.child || !npc.pendingRig) return false;
  const chars = characters || {};
  const rigName = npc.pendingRig;
  const gltf = chars[rigName + 'Npc'];
  if (!gltf) return false; // this rig's GLB has not arrived (yet)
  let inst = null;
  try {
    inst = cloneCharacter(gltf, rigName, { npc: true, scaleJitter: npc.heightScale || 1 });
  } catch (e) { inst = null; }
  if (!inst) return false;
  try {
    // Preserve the live transform: same spot, same facing.
    const oldGroup = npc.group;
    const parent = oldGroup ? oldGroup.parent : null;
    inst.group.position.copy(oldGroup.position);
    inst.group.rotation.copy(oldGroup.rotation);
    if (typeof makeBlobShadow === 'function') inst.group.add(makeBlobShadow(0.45, 0.45, 0.9));
    varyNPCAppearance(inst, Math.random);
    if (parent) { parent.remove(oldGroup); parent.add(inst.group); }
    disposeProceduralNPCGroup(oldGroup);
    npc.group = inst.group;
    npc.legL = inst.bones.LeftUpLeg; npc.legR = inst.bones.RightUpLeg;
    npc.armL = inst.bones.LeftArm; npc.armR = inst.bones.RightArm;
    npc.head = inst.bones.Head;
    npc.rig = inst.rig; npc.skinned = true; npc._restPose = inst.restPose;
    npc.modelHips = inst.modelHips; npc._clipPlayer = null;
    npc.rigName = rigName;
    // Re-derive speed from the new rig's natural stride (same relative
    // factor as before — speedMult already carries swingAmp + the
    // ±15% roll + the child factor, so it is NOT multiplied again).
    if (npc.mode === 'walk' && npc.walkStyle) {
      try {
        const natural = npcNaturalSpeed(npc, npc.walkStyle);
        if (natural > 0) {
          npc.speed = natural * (npc.speedMult || 1);
          npc._baseSpeed = npc.speed;
        }
      } catch (e) { /* speed stays as built — cadence absorbs the rest */ }
    }
    if (clips) { try { attachNPCClips([npc], clips); } catch (e) { /* clip attach is optional */ } }
    return true;
  } catch (e) { return false; }
}

// ROUND 7 — the per-frame update for a SKINNED NPC (real human GLB).
// Called from world.js instead of the procedural pose writes: direct
// `bone.rotation.x = v` would DESTROY the bind pose, so the fallback
// pose is applied rest-relative (applySkinnedProceduralPose) and only
// when no clip is playing — a playing clip owns the limbs (the mixer
// overwrites them after this, same order as the procedural path).
// The walk advance (position / direction / facing) is identical to
// the procedural loop. The group bob is skipped while a clip plays
// (the clip's Hips track already bobs); the fallback keeps it.
export function poseSkinnedNPC(n, step, elapsed) {
  if (!n || !n.skinned) return;
  const clipActive = !!(n._clipPlayer && !n._clipPlayer.procedural);
  const pose = (spec) => {
    if (!clipActive) applySkinnedProceduralPose(n.rig, n._restPose, spec);
  };
  if (n.mode === 'sit') {
    // Sitting on a bench: legs folded, gentle idle sway.
    const sway = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
    pose({ legL: -1.35, legR: -1.35, armL: sway, armR: -sway });
    return;
  }
  if (n.mode === 'chat') {
    // Standing face-to-face, chatting: small arm gestures + head nods.
    const ch = Math.sin(elapsed * 1.5 + n.phase);
    pose({ armL: -0.3 + ch * 0.25, armR: -0.3 - ch * 0.25,
           headY: Math.sin(elapsed * 0.7 + n.phase) * 0.2 });
    return;
  }
  n.pos += n.dir * n.speed * step;
  if (n.pos > n.to) { n.pos = n.to; n.dir = -1; }
  if (n.pos < n.from) { n.pos = n.from; n.dir = 1; }
  if (n.axis === 'z') {
    n.group.position.set(n.fixed, 0, n.pos);
    n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
  } else {
    n.group.position.set(n.pos, 0, n.fixed);
    n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  n.phase += step * n.speed * 4.2;
  // ROUND 9: this NPC's own swing amplitude (0.9-1.35) scales the
  // fallback walk swing, so the crowd does not march in lockstep.
  const sw = n.swingAmp || 1;
  const swing = Math.sin(n.phase) * 0.55 * sw;
  pose({ legL: swing, legR: -swing, armL: -swing * 0.8, armR: swing * 0.8,
         headY: Math.sin(n.phase * 0.5) * 0.12 });
  if (!clipActive) n.group.position.y = Math.abs(Math.sin(n.phase)) * 0.03;
}

// ------------------------------------------------------------------
// NPC face painter (local to this file — city-shared.js only offers 3
// face variants and is the coordinator's file, not ours to touch).
// Six variants so 45 NPCs do not read as clones: 'male', 'beard'
// (full beard), 'moustache', 'female', 'elder' (grey + glasses some
// of the time), plus per-face jitter — eye size, brow angle, blush,
// freckles, lip colour — so even two 'male' faces are not identical.
// 128x128, painted on the front of the NPC head, same mapping as the
// shared npcFaceTexture.
// ------------------------------------------------------------------
function paintNpcFace(THREE, variant, skinHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const skin = '#' + skinHex.toString(16).padStart(6, '0');
  const female = variant === 'female';
  const elder = variant === 'elder';
  const beard = variant === 'beard';
  const moustache = variant === 'moustache' || elder;
  const hairCol = elder ? '#dddddd' : '#1a1a1a';
  const eyeR = 7.5 + Math.random() * 2;      // eye-size jitter
  const browTilt = (Math.random() - 0.5) * 4; // brow-angle jitter
  g.fillStyle = skin;
  g.fillRect(0, 0, 128, 128);
  // ROUND 3: skin tone variation (same language as the player face) +
  // a curved hairline. The old straight fringe + big pink blush discs
  // were the crowd's cartoon tell at phone size.
  const blotchCols = ['rgba(255,170,110,0.03)', 'rgba(140,90,60,0.025)',
    'rgba(120,140,180,0.02)'];
  for (let i = 0; i < 10; i++) {
    g.fillStyle = blotchCols[Math.floor(Math.random() * blotchCols.length)];
    g.beginPath();
    g.ellipse(8 + Math.random() * 112, 14 + Math.random() * 108,
      4 + Math.random() * 8, 3 + Math.random() * 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.beginPath(); g.ellipse(64, 118, 16, 6, 0, 0, Math.PI * 2); g.fill();
  // Curved hairline (hair down furthest at the front centre, higher at
  // the temples) + tapered side wedges for women.
  g.fillStyle = hairCol;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, female ? 13 : 14);
  g.bezierCurveTo(112, 9, 96, 15, 64, female ? 17 : 16);
  g.bezierCurveTo(32, 15, 16, 9, 0, female ? 13 : 14);
  g.closePath(); g.fill();
  if (female) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(8, 0); g.lineTo(7, 55);
    g.quadraticCurveTo(3.5, 62, 0, 56); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(128, 0); g.lineTo(120, 0); g.lineTo(121, 55);
    g.quadraticCurveTo(124.5, 62, 128, 56); g.closePath(); g.fill();
  }
  // Freckles (about a third of NPCs).
  if (Math.random() < 0.3) {
    g.fillStyle = 'rgba(120,60,20,0.30)';
    for (let i = 0; i < 10; i++) {
      g.fillRect(38 + Math.random() * 16, 78 + Math.random() * 8, 1.6, 1.6);
      g.fillRect(74 + Math.random() * 16, 78 + Math.random() * 8, 1.6, 1.6);
    }
  }
  // Blush — faint and high on the cheekbone, never a pink disc.
  g.fillStyle = female ? 'rgba(255,120,150,0.15)' : 'rgba(255,120,120,0.05)';
  g.beginPath(); g.ellipse(30, 86, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(98, 86, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
  // Eyes — ROUND 3: almond openings, lid-clipped irises, warm off-white
  // sclera (never pure white); tapered hair-stroke brows close to the
  // eye. The old white ovals with a brown dot were doll eyes.
  for (const s of [-1, 1]) {
    const ex = 64 + s * 23, ey = 54;
    const rx = female ? 11 : 10;
    // Socket shadow.
    g.fillStyle = 'rgba(90,50,30,0.10)';
    g.beginPath(); g.ellipse(ex, ey - 6, 12, 6, 0, 0, Math.PI * 2); g.fill();
    // Almond clip -> off-white -> iris (rim/iris/pupil/catchlight).
    g.beginPath();
    g.moveTo(ex - rx, ey);
    g.quadraticCurveTo(ex, ey - 6, ex + rx, ey);
    g.quadraticCurveTo(ex, ey + 6, ex - rx, ey);
    g.closePath();
    g.save();
    g.clip();
    g.fillStyle = '#ece5d8';
    g.fillRect(ex - rx, ey - 6, rx * 2, 12);
    const irisR = eyeR * 0.55;
    g.fillStyle = '#241505';
    g.beginPath(); g.arc(ex, ey + 1, irisR, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3a1a';
    g.beginPath(); g.arc(ex, ey + 1, irisR * 0.82, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#050202';
    g.beginPath(); g.arc(ex, ey + 1, irisR * 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 1.5, ey - 0.8, 1.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath(); g.ellipse(ex, ey - irisR + 2, irisR, 2, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    // Lower lid (faint) + upper lash line + crease.
    g.strokeStyle = 'rgba(60,30,20,0.30)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ex - rx + 1, ey + 1);
    g.quadraticCurveTo(ex, ey + 5.5, ex + rx - 1, ey + 1);
    g.stroke();
    g.strokeStyle = '#17110c';
    g.lineWidth = female ? 2.6 : 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - rx, ey - 0.5);
    g.quadraticCurveTo(ex, ey - 6, ex + rx, ey - 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(ex - 8, ey - 8);
    g.quadraticCurveTo(ex, ey - 11.5, ex + 8, ey - 8);
    g.stroke();
    // Brow: tapered strokes, thick inner, pointed outer, jittered angle.
    const innerY = ey - 11 + browTilt;
    const peakY = ey - (female ? 15 : 14);
    const outerY = ey - 10 - browTilt;
    const bx = [ex - 9, ex - 4.5, ex, ex + 4.5, ex + 9];
    const by = [innerY, (innerY + peakY) / 2 - 1, peakY, (peakY + outerY) / 2, outerY];
    const bw = female ? [2.8, 2.3, 1.7, 1.0] : [3.6, 3, 2.2, 1.3];
    g.strokeStyle = '#1a1a1a';
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.lineWidth = bw[i];
      g.beginPath(); g.moveTo(bx[i], by[i]); g.lineTo(bx[i + 1], by[i + 1]); g.stroke();
    }
    if (female) { // lashes on the outer upper edge
      g.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const lx = ex + 2 + i * 3;
        g.beginPath();
        g.moveTo(lx, ey - 4);
        g.lineTo(lx + 1.5, ey - 8.5);
        g.stroke();
      }
    }
  }
  // Glasses (about half of elders).
  if (elder && Math.random() < 0.5) {
    g.strokeStyle = '#222222'; g.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      g.beginPath(); g.arc(64 + s * 23, 54, 11, 0, Math.PI * 2); g.stroke();
    }
    g.beginPath(); g.moveTo(52, 54); g.lineTo(76, 54); g.stroke();
  }
  // Wrinkles (elder): two forehead lines.
  if (elder) {
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(44, 26); g.lineTo(84, 26); g.stroke();
    g.beginPath(); g.moveTo(46, 32); g.lineTo(82, 32); g.stroke();
  }
  // Nose — soft shadow + highlight, no drawn line.
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath(); g.ellipse(64, 70, 2, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.beginPath(); g.ellipse(60, 71, 1.8, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.beginPath(); g.ellipse(64, 80, 4.5, 2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath(); g.ellipse(61, 80, 1.5, 1, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(67, 80, 1.5, 1, 0, 0, Math.PI * 2); g.fill();
  // Beard: a band hugging the jaw below the mouth (not a bib over it).
  if (beard) {
    g.fillStyle = 'rgba(26,26,26,0.85)';
    g.beginPath();
    g.moveTo(44, 88);
    g.quadraticCurveTo(42, 104, 52, 112);
    g.quadraticCurveTo(64, 118, 76, 112);
    g.quadraticCurveTo(86, 104, 84, 88);
    g.quadraticCurveTo(78, 96, 64, 96);
    g.quadraticCurveTo(50, 96, 44, 88);
    g.closePath(); g.fill();
  }
  // Moustache.
  if (moustache) {
    g.fillStyle = elder ? '#dddddd' : '#1a1a1a';
    g.beginPath(); g.ellipse(64, 92, 11, 3.2, 0, 0, Math.PI * 2); g.fill();
  }
  // Mouth — shaped lips for women, a soft centre line for men.
  if (female) {
    g.fillStyle = '#b8355f';
    g.beginPath();
    g.moveTo(56, 100);
    g.quadraticCurveTo(60, 96.5, 64, 98.5);
    g.quadraticCurveTo(68, 96.5, 72, 100);
    g.quadraticCurveTo(64, 101.5, 56, 100);
    g.closePath(); g.fill();
    g.fillStyle = '#e85f8a';
    g.beginPath(); g.ellipse(64, 102.5, 7.5, 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(64, 101.8, 3.5, 1.1, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = 'rgba(96,42,32,0.75)';
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(56, 100); g.quadraticCurveTo(64, 102.5, 72, 100); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.ellipse(64, 103, 5.5, 1.5, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildPeople(ctx) {
  const THREE = ctx.THREE;
  const { rand, pick, boxGeo, group } = ctx;
  const makeBlobShadow = ctx.makeBlobShadow;

  // --- Shared materials + geometries (ROUND 4 merge) ---
  // ONE vertex-colour material serves every merged NPC part (torso,
  // head sphere + hair, limbs): the per-part colour lives in the
  // geometry's 'color' attribute, so skin / shirt / jacket / pants /
  // hair colours still vary per NPC without a material per NPC.
  // The ONLY per-NPC material is the face material — unavoidable,
  // because every NPC gets its own painted face texture.
  const npcVcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // ROUND 4: colours are hex values now (vertex colours carry them),
  // not shared materials — one vc material serves every NPC.
  // Same palettes as round 3: 5 skins, 5 trousers, 6 jackets, 5 hair,
  // 10 shirts.
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226];
  const npcPantsHex = [0x2c3e50, 0x3a2c22, 0x1a2a3a, 0x4a4a55, 0x2a1f1a];
  const npcJacketHex = [0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a, 0x5a3a1a, 0x24382e];
  const npcHairHex = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227];
  const npcShirtHex = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6,
    0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9];
  const npcPlaneGeo = new THREE.PlaneGeometry(1, 1);
  // ROUND 4: low-segment spheres — the face texture is sampled
  // per-fragment and the sphere normals stay smooth, so the lower
  // tessellation costs almost no visible detail at NPC distances.
  // Head 80 -> 24 tris, face plate 96 -> 24, hair cap 72 -> 15.
  const npcHeadGeo = new THREE.SphereGeometry(0.14, 6, 3);
  const npcFaceGeo = new THREE.SphereGeometry(
    0.147, 4, 3, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62);
  const npcHairCapGeo = new THREE.SphereGeometry(0.15, 5, 2, 0, Math.PI * 2, 0, Math.PI * 0.30);

  // Paint one part geometry a solid colour (vertex colours) and place
  // it. Clones the source geometry — the shared sources are never
  // mutated — and adds the 'color' attribute mergeGeometries needs.
  const _col = new THREE.Color();
  function paintPart(geo, hex, matrix) {
    const g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    _col.set(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  // Translation + scale matrix (no rotation: every NPC part is
  // axis-aligned; the pivots do the rotating).
  function mat4(x, y, z, sx, sy, sz) {
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz));
  }
  // Merge painted parts into one mesh. Parts painted by paintPart are
  // consumed (disposed) — mergeGeometries copies their data.
  function mergedMesh(parts, castShadow) {
    const geo = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    const mesh = new THREE.Mesh(geo, npcVcMat);
    mesh.castShadow = !!castShadow;
    return mesh;
  }

  const npcs = [];

  // --- One NPC: same silhouette / colours / variety as round 3, but
  // merged into 7 meshes (see the ROUND 4 header note). Pivots are
  // the same Groups world.js animates; only the meshes inside them
  // changed. Head scale 0.78 x / 0.86 y (round 3 proportions) is baked
  // into the part matrices, and the head pivot sits at y 1.51 so the
  // head-look rotation in world.js turns about the head centre.
  function makeNPC(shirtHex, opts = {}) {
    const variant = opts.variant || pick(['male', 'male', 'beard', 'female', 'female', 'elder', 'moustache']);
    // ROUND 7 — real humans: when the preloaded character GLBs are
    // available (ctx.characters, preloaded in index.html), NPCs are
    // skinned Mixamo models (the decimated -npc variants) instead of
    // the procedural boxes. Female variants use Sara, the rest Arslan.
    // The record keeps the procedural shape (legL/armL/head are now
    // BONES) plus the skinned flag + rest pose, so world.js and the
    // clip code can tell the two rigs apart. The procedural build
    // below stays as the fallback when the GLBs failed to load.
    const chars = ctx.characters;
    // ROUND 8 — children are ALWAYS procedural (small, scale ~0.65),
    // never a skinned GLB: a decimated adult model scaled to 0.65
    // would read as a shrunken adult, and there is no child GLB.
    // ROUND 11 (W1 — split preload): the rig alternation is decided
    // for EVERY non-child NPC up front (the same sequence as before
    // when the GLBs are present), and the intended rig is remembered
    // as pendingRig on the procedural record — when that rig's NPC
    // GLB arrives in the background, upgradeNPCToSkinned swaps this
    // walker to its rig. The counter increments per NPC either way,
    // so the rig sequence is identical with or without GLBs.
    // ROUND 9 — 4 NPC rigs: male variants alternate Arslan/Danish,
    // female variants alternate Sara/Ayesha (danish-npc / ayesha-npc
    // are decimated Adam/Jody, ~6.5k tris each). A missing file
    // falls back to the Arslan/Sara rig of the same sex, as before.
    let pendingRig = null;
    const female = variant === 'female';
    if (!opts.child) {
      pendingRig = female
        ? ((npcRigCounter % 2 === 0) ? 'sara' : 'ayesha')
        : ((npcRigCounter % 2 === 0) ? 'arslan' : 'danish');
      npcRigCounter++;
    }
    if (pendingRig && chars && (chars.arslanNpc || chars.saraNpc || chars.danishNpc || chars.ayeshaNpc)) {
      const rigName = pendingRig;
      const npcKey = rigName + 'Npc';
      const gltf = (chars[npcKey])
        || (female ? (chars.saraNpc || chars.arslanNpc) : (chars.arslanNpc || chars.saraNpc));
      const charName = (gltf === chars.saraNpc) ? 'sara'
        : (gltf === chars.ayeshaNpc) ? 'ayesha'
        : (gltf === chars.danishNpc) ? 'danish' : 'arslan';
      const heightScale = rand(0.93, 1.07);
      const inst = cloneCharacter(gltf, charName, { npc: true, scaleJitter: heightScale });
      if (inst) {
        inst.group.add(makeBlobShadow(0.45, 0.45, 0.9));
        varyNPCAppearance(inst, Math.random);
        return {
          group: inst.group,
          legL: inst.bones.LeftUpLeg, legR: inst.bones.RightUpLeg,
          armL: inst.bones.LeftArm, armR: inst.bones.RightArm,
          head: inst.bones.Head,
          phase: rand(0, Math.PI * 2),
          variant, hairStyle: female ? 'long' : 'short',
          skinHex: 0xc98d64, heightScale,
          rig: inst.rig, skinned: true, _restPose: inst.restPose,
          modelHips: inst.modelHips, _clipPlayer: null,
          rigName: charName, // ROUND 9: which NPC GLB this walker uses
        };
      }
      // clone failed — fall through to the procedural build below.
    }
    const npc = new THREE.Group();
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinHex = npcSkinColors[skinIdx];
    const pantsHex = pick(npcPantsHex);
    // Torso + open-jacket panels, one vertex-coloured mesh. Panels
    // are single-sided planes on the chest front (identical from the
    // front; their 0.03 m box edge was invisible at NPC distance).
    const torsoParts = [paintPart(boxGeo, shirtHex, mat4(0, 1.06, 0, 0.5, 0.62, 0.28))];
    if (Math.random() < 0.5) {
      const jmHex = pick(npcJacketHex);
      for (const s of [-1, 1]) {
        torsoParts.push(paintPart(npcPlaneGeo, jmHex,
          mat4(s * 0.15, 1.08, 0.165, 0.14, 0.5, 1)));
      }
    }
    npc.add(mergedMesh(torsoParts, true));
    // Head pivot (n.head): ONE multi-material mesh. Group 0 is the
    // vertex-coloured head sphere + hair; group 1 is the painted face
    // plate with its per-NPC face material. The face painter, the
    // plate's angles and the head scale are exactly as round 3.
    const headPivot = new THREE.Group();
    headPivot.name = 'Head'; // Mixamo bone name — see modules/mixamo.js
    headPivot.position.y = 1.51;
    const hairMatHex = variant === 'elder' ? 0xdddddd : pick(npcHairHex);
    let hairStyle = pick(['short', 'short', 'cap', 'long', 'bun', 'sidepart', 'curly', 'bald']);
    if (hairStyle === 'bald' && variant === 'female') hairStyle = 'bun';
    const headVcParts = [paintPart(npcHeadGeo, skinHex, mat4(0, 0, 0, 0.78, 0.86, 0.78))];
    if (hairStyle !== 'bald') {
      headVcParts.push(paintPart(npcHairCapGeo, hairMatHex, mat4(0, 0, 0, 0.78, 0.86, 0.78)));
    }
    if (hairStyle === 'cap') {
      headVcParts.push(paintPart(boxGeo, hairMatHex, mat4(0, 0.12, 0.12, 0.24, 0.04, 0.16)));
    } else if (hairStyle === 'long') {
      headVcParts.push(paintPart(boxGeo, hairMatHex, mat4(0, -0.21, -0.14, 0.24, 0.5, 0.08)));
    } else if (hairStyle === 'bun') {
      // ROUND 4: bun sphere (80 tris) -> box (12 tris).
      headVcParts.push(paintPart(boxGeo, hairMatHex, mat4(0, 0.13, -0.09, 0.13, 0.13, 0.13)));
    } else if (hairStyle === 'sidepart') {
      headVcParts.push(paintPart(boxGeo, hairMatHex, mat4(0.05, 0.13, 0.05, 0.17, 0.05, 0.14)));
    }
    // ROUND 4 dropped: curly bumps + bald side-hair boxes (see header).
    const faceMat = new THREE.MeshStandardMaterial({
      map: paintNpcFace(THREE, variant, skinHex), roughness: 0.8,
    });
    faceMat.userData.isNpcFace = true; // ROUND 11 (W1): the upgrade path disposes this per-NPC material + its texture (the shared vertex-colour material is never disposed)
    const headVcGeo = mergeGeometries(headVcParts, false);
    for (const g of headVcParts) g.dispose();
    // The face plate needs a 'color' attribute too, so the two groups
    // merge (the face material ignores it — it is painted white).
    const faceGeo = paintPart(npcFaceGeo, 0xffffff, mat4(0, 0, 0, 0.78, 0.86, 0.78));
    const headGeo = mergeGeometries([headVcGeo, faceGeo], true);
    headVcGeo.dispose(); faceGeo.dispose();
    const headMesh = new THREE.Mesh(headGeo, [npcVcMat, faceMat]);
    headMesh.castShadow = true;
    headPivot.add(headMesh);
    npc.add(headPivot);
    // Limbs: one vertex-coloured mesh per pivot (leg = trouser box;
    // ROUND 4: the shoe boxes are dropped, see header). The pivots
    // keep their round-3 positions, so swing/fold rotations are
    // unchanged.
    function limb(w, h, d, hex, px, py, name = '') {
      const pivot = new THREE.Group();
      if (name) pivot.name = name; // Mixamo bone name — see modules/mixamo.js
      pivot.position.set(px, py, 0);
      pivot.add(mergedMesh(
        [paintPart(boxGeo, hex, mat4(0, -h / 2, 0, w, h, d))], true));
      npc.add(pivot);
      return pivot;
    }
    const legL = limb(0.18, 0.75, 0.2, pantsHex, -0.13, 0.75, 'LeftUpLeg');
    const legR = limb(0.18, 0.75, 0.2, pantsHex, 0.13, 0.75, 'RightUpLeg');
    const armL = limb(0.13, 0.58, 0.15, shirtHex, -0.32, 1.32, 'LeftArm');
    const armR = limb(0.13, 0.58, 0.15, shirtHex, 0.32, 1.32, 'RightArm');
    // Blob contact shadow grounds the NPC even off the shadow map.
    npc.add(makeBlobShadow(0.45, 0.45, 0.9));
    // Heights: real crowds are not all the same height — 0.93..1.07 in
    // height (≈1.63..1.87 m on the 1.75 m base), shoulders 0.96..1.04.
    // ROUND 8 — children: the whole NPC scaled ~0.65 (≈1.14 m tall).
    const heightScale = rand(0.93, 1.07);
    const childScale = opts.child ? 0.65 : 1;
    npc.scale.set(rand(0.96, 1.04) * childScale, heightScale * childScale, rand(0.96, 1.04) * childScale);
    // Mixamo rig map (modules/mixamo.js): NPCs have head + shoulders +
    // hips only — no torso, elbow or knee pivots, so those clip tracks
    // are dropped for NPCs. Additive only.
    const rig = {
      root: npc, Head: headPivot,
      LeftUpLeg: legL, RightUpLeg: legR, LeftArm: armL, RightArm: armR,
    };
    return { group: npc, legL, legR, armL, armR, head: headPivot, phase: rand(0, Math.PI * 2),
             variant, hairStyle, skinHex, heightScale, rig, pendingRig };
  }

  // Lane counters, one per path line, so walkers sharing a path centre get
  // different lanes (-0.6 / 0 / +0.6 in turn) instead of the same line.
  const laneCount = new Map();
  function nextLane(axis, pathFixed) {
    const key = axis + ':' + pathFixed;
    const n = laneCount.get(key) || 0;
    laneCount.set(key, n + 1);
    return LANES[n % LANES.length];
  }

  // ROUND 8 — deterministic walker counter: walkStyle is 'walk2'
  // (walk-casual) for walker indices % 10 in {2, 5, 8} — 30% of
  // walkers (15 of every 50) — so the crowd's walk mix is stable run
  // to run instead of re-rolled per build.
  let walkerIndex = 0;
  // ROUND 9 — NPC rig alternation counter (male Arslan/Danish, female
  // Sara/Ayesha — see the skinned branch of makeNPC above).
  let npcRigCounter = 0;
  function addNPC(axis, pathFixed, from, to, opts = {}) {
    const npc = makeNPC(pick(npcShirtHex), opts);
    const lane = nextLane(axis, pathFixed);
    // ROUND 8 — per-NPC variety: swing amplitude 0.8-1.3x, phase offset
    // (n.phase, already random per NPC). Children walk a little slower.
    // ROUND 9 — speed is DERIVED from the walk clip's natural stride
    // speed (NPC_WALK_NATURAL — PER RIG: Sara's stride is ~21% shorter
    // than Arslan's), not rolled independently: the old rand(0.8,1.5) x
    // (0.64-1.8 m/s) made most walkers slide their feet up to 1.4x
    // faster than their legs stepped, and slow walk-casual walkers
    // moonwalked at ~0.5x. Speed = natural x swingAmp x ±15% (x0.65
    // for children, whose legs are 0.65x), so cadence matches ground
    // speed by construction; attachNPCClips still sets the action
    // timeScale to absorb the residual ±15%.
    const walkStyle = ([2, 5, 8].includes(walkerIndex % 10)) ? 'walk2' : 'walk';
    const swingAmp = rand(0.9, 1.35);
    const speed = npcNaturalSpeed(npc, walkStyle) * swingAmp
      * rand(0.85, 1.15) * (opts.child ? 0.65 : 1);
    const speedMult = speed / npcNaturalSpeed(npc, walkStyle);
    walkerIndex++;
    const dir = Math.random() < 0.5 ? 1 : -1;
    let pos = rand(from, to);
    // DENSITY: with 40 walkers, two on the same line + lane must not
    // START on top of each other — nudge the start along the path until
    // it is at least 1.2 m from any walker already on that line + lane.
    // (Separation would sort it out anyway; this just avoids a paused
    // pair standing nose-to-tail on the very first frame.)
    const fixed = pathFixed + lane;
    for (let tries = 0; tries < 40; tries++) {
      const clash = npcs.some((o) => o.mode === 'walk' && o.axis === axis
        && Math.abs(o.fixed - fixed) < 0.01 && Math.abs(o.pos - pos) < 1.2);
      if (!clash) break;
      pos += 2.4;
      if (pos > to) pos = from + (pos - to);
    }
    const rec = {
      ...npc,
      mode: 'walk',
      axis,
      pathFixed,
      lane,
      fixed: pathFixed + lane, // the line actually walked (lane baked in)
      from, to,
      speed,
      speedMult, // ROUND 9: speed / clip natural speed (0.77-1.55x)
      walkStyle, // ROUND 8: 'walk' (~70%) or 'walk2' walk-casual (~30%)
      swingAmp, // ROUND 9: walk swing amplitude (0.9-1.35x)
      child: !!opts.child, // ROUND 8: child NPC (procedural, scale ~0.65)
      dir,
      pos,
      _baseSpeed: speed,
      _baseFixed: pathFixed + lane,
      _shift: 0,       // current lateral sidestep (head-on pass / player)
      _shiftPeer: null, // the npc stepped aside for (head-on), or 'player'
    };
    // Initial position + facing, as the update loop would set them.
    if (axis === 'z') {
      rec.group.position.set(rec.fixed, 0, pos);
      rec.group.rotation.y = dir > 0 ? 0 : Math.PI;
    } else {
      rec.group.position.set(pos, 0, rec.fixed);
      rec.group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    npcs.push(rec);
    group.add(npc.group);
    return rec;
  }

  for (const [axis, fixed, from, to, variant] of WALKER_PATHS) {
    addNPC(axis, fixed, from, to, variant ? { variant } : undefined);
  }
  // ROUND 8 — 4 child NPCs (University 2, Village 2 — see CHILD_WALKERS).
  for (const [axis, fixed, from, to, variant] of CHILD_WALKERS) {
    addNPC(axis, fixed, from, to, { child: true, variant });
  }

  // Chatting pairs — two NPCs standing face-to-face, idle sway.
  function addChatPair(x, z, alongX) {
    for (const s of [-1, 1]) {
      const npc = makeNPC(pick(npcShirtHex));
      const px = alongX ? x + s * 0.7 : x;
      const pz = alongX ? z : z + s * 0.7;
      npc.group.position.set(px, 0, pz);
      npc.group.rotation.y = alongX
        ? (s > 0 ? -Math.PI / 2 : Math.PI / 2)
        : (s > 0 ? Math.PI : 0);
      npcs.push({ ...npc, mode: 'chat' });
      group.add(npc.group);
    }
  }
  for (const [x, z, alongX] of CHAT_PAIRS) addChatPair(x, z, alongX);

  // Sitting NPC — on the downtown bench.
  (function addSitNPC(x, z, rotY) {
    const npc = makeNPC(pick(npcShirtHex));
    npc.group.position.set(x, -0.28, z);
    npc.group.rotation.y = rotY;
    npcs.push({ ...npc, mode: 'sit' });
    group.add(npc.group);
  })(SIT_SPOT[0], SIT_SPOT[1], SIT_SPOT[2]);

  // --- Player position (for the player-avoidance part of separation) ---
  let playerPos = null;
  function setPlayerPosition(x, z) {
    if (x === null || x === undefined || z === null || z === undefined) {
      playerPos = null;
    } else {
      playerPos = { x, z };
    }
  }

  // --- Separation step -------------------------------------------------
  // Call once per frame, BEFORE the coordinator's walker advance.
  // Only touches walkers; chat/sit NPCs are left alone. Recomputes from
  // the live positions every frame, so a pause/shift only lasts while
  // the crowding that caused it is real — except a head-on sidestep,
  // which is held (via _shiftPeer) until the pair is CLEAR_GAP apart,
  // so the two can finish passing instead of snapping back mid-pass.
  function separateNPCs(list, dt) {
    const walkers = (list || npcs).filter((n) => n.mode === 'walk');
    void dt; // separation is positional; the caller owns the time step.

    // 1) Release a held head-on sidestep once the pair has cleared.
    for (const n of walkers) {
      if (n._shiftPeer === 'vehicle') {
        // ROUND 5: a walker that stepped aside for a vehicle holds the
        // shifted line for STEP_ASIDE_FRAMES frames, then walks back to
        // its base lane. (The generic release below expects _shiftPeer
        // to be an NPC object — a 'vehicle' string peer would crash
        // walkerXZ — so the vehicle peer is handled here, first.)
        if (typeof n._stepAsideFrames === 'number') n._stepAsideFrames -= 1;
        if ((n._stepAsideFrames || 0) <= 0) {
          n._shift = 0;
          n._shiftPeer = null;
          n.fixed = n._baseFixed;
        }
        continue;
      }
      if (n._shiftPeer && n._shiftPeer !== 'player') {
        const peer = n._shiftPeer;
        const a = walkerXZ(n);
        const b = walkerXZ(peer);
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (gap >= CLEAR_GAP) {
          n._shift = 0;
          n._shiftPeer = null;
          n.fixed = n._baseFixed;
        }
      }
    }

    // 2) Decide this frame's pause / shift for every walker.
    const paused = new Set();
    const shift = new Map(); // npc -> lateral shift to apply this frame

    // Player avoidance: pause + sidestep away from the player.
    if (playerPos) {
      for (const n of walkers) {
        const p = walkerXZ(n);
        const dx = p.x - playerPos.x;
        const dz = p.z - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < PLAYER_NEAR) {
          paused.add(n);
          // Sidestep sideways (perpendicular to the walker's path), away
          // from the player; if dead-centre, step to the walker's left.
          const away = n.axis === 'z'
            ? (dx >= 0 ? 1 : -1)
            : (dz >= 0 ? 1 : -1);
          shift.set(n, away * PLAYER_SHIFT);
          n._shiftPeer = 'player';
        } else if (n._shiftPeer === 'player' && d < PLAYER_CLEAR) {
          // Player just left: hold the sidestep a moment, keep walking.
          shift.set(n, n._shift || 0);
        } else if (n._shiftPeer === 'player') {
          n._shiftPeer = null;
        }
      }
    }

    // Walker-vs-walker: same axis + same line only (crossing paths at a
    // junction are two pedestrians passing, not a collision).
    for (let i = 0; i < walkers.length; i++) {
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i];
        const b = walkers[j];
        if (a.axis !== b.axis) continue;
        if (Math.abs(a.fixed - b.fixed) > 0.01) continue;
        const gap = Math.abs(a.pos - b.pos);
        if (gap >= MIN_GAP) continue;
        // Is each walker moving toward the other?
        const aTowardB = (b.pos - a.pos) * a.dir > 0;
        const bTowardA = (a.pos - b.pos) * b.dir > 0;
        if (aTowardB && bTowardA) {
          // Head-on: one of them steps aside (the one not already
          // shifted, else the first) and both keep walking past.
          // CLEARANCE-AWARE (owner round 2): the old blind ±0.8 m step
          // could land 0.2 m from a third walker on the neighbouring
          // lane — that was the sub-0.5 m pair the 60 s sim caught.
          // Now each side is scored by how many other walkers are
          // already near that line, and the clearer side wins.
          const stepper = !a._shiftPeer ? a : (!b._shiftPeer ? b : a);
          const other = stepper === a ? b : a;
          if (!stepper._shiftPeer || stepper._shiftPeer === 'player') {
            const blockers = (candFixed) => walkers.filter((o) =>
              o !== stepper && o !== other
              && Math.abs(o.fixed - candFixed) < 0.45
              && Math.abs(o.pos - stepper.pos) < 1.5).length;
            const minusSide = blockers(stepper._baseFixed - PASS_SHIFT);
            const plusSide = blockers(stepper._baseFixed + PASS_SHIFT);
            const side = minusSide !== plusSide
              ? (minusSide < plusSide ? -PASS_SHIFT : PASS_SHIFT)
              : (stepper.lane >= 0 ? -PASS_SHIFT : PASS_SHIFT);
            stepper._shift = side;
            stepper._shiftPeer = other;
            stepper.fixed = stepper._baseFixed + side;
          }
        } else if (aTowardB) {
          paused.add(a); // a is trailing b
        } else if (bTowardA) {
          paused.add(b); // b is trailing a
        }
        // Moving apart: no pause — the gap is already reopening.
      }
    }

    // Walker-vs-walker, GENERAL pass (owner round 2): the same-line pass
    // above only covers walkers sharing a line. Two walkers on crossing
    // paths (a corner, a junction, the boardwalk meeting the avenue) or
    // on neighbouring lanes can still brush shoulders.
    //   (a) Same axis, different line (parallel lanes): if the pair is
    //       inside MIN_GAP, the slower one yields (pauses) until the
    //       other has passed — a brief yield, never a deadlock, because
    //       the other keeps walking and the gap reopens within a second.
    //   (b) Crossing paths (different axes): an INTERSECTION YIELD.
    //       The old blind rule (pause the slower one inside 0.6 m) did
    //       not help here — the faster walker kept walking INTO the
    //       paused one at the crossing point (the 60 s sim caught one
    //       pair at 0.16 m). Now, when both walkers are heading for
    //       their crossing point and both are within 2.5 m of it, the
    //       one who would arrive LATER waits — but only if it is still
    //       >= 0.6 m from the point; a walker already closer than that
    //       is committed and clears the point first. The same yield
    //       applies when one walker has just crossed and the other is
    //       still approaching.
    for (let i = 0; i < walkers.length; i++) {
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i];
        const b = walkers[j];
        if (paused.has(a) || paused.has(b)) continue;
        const pa = walkerXZ(a);
        const pb = walkerXZ(b);
        if (a.axis === b.axis) {
          if (Math.abs(a.fixed - b.fixed) <= 0.01) continue; // same line: handled above
          if (Math.hypot(pa.x - pb.x, pa.z - pb.z) >= MIN_GAP) continue;
          paused.add(a._baseSpeed <= b._baseSpeed ? a : b);
          continue;
        }
        // Crossing paths: the crossing point is (a.fixed, b.fixed) —
        // a walks along its axis at its fixed line, b at its own, so
        // the point's coordinate along a's axis is b.fixed, and along
        // b's axis it is a.fixed.
        const cAlongA = b.fixed;
        const cAlongB = a.fixed;
        const dA = cAlongA - a.pos; // signed distance to the point, along a's axis
        const dB = cAlongB - b.pos;
        const apprA = dA * a.dir > 0; // a is still heading for the point
        const apprB = dB * b.dir > 0;
        const adA = Math.abs(dA), adB = Math.abs(dB);
        if (apprA && apprB && adA < 2.5 && adB < 2.5) {
          const tA = adA / Math.max(a._baseSpeed, 0.1);
          const tB = adB / Math.max(b._baseSpeed, 0.1);
          const later = tA > tB ? a : b;
          const laterD = later === a ? adA : adB;
          if (laterD >= MIN_GAP) paused.add(later);
        } else if (!apprA && adA < 0.8 && apprB && adB < 2.5 && adB >= MIN_GAP) {
          paused.add(b); // a just crossed; b waits for it to clear
        } else if (!apprB && adB < 0.8 && apprA && adA < 2.5 && adA >= MIN_GAP) {
          paused.add(a);
        }
      }
    }

    // 3) Apply: paused walkers get speed 0 this frame (base speed kept
    // in _baseSpeed); everyone else gets their base speed back.
    for (const n of walkers) {
      n.speed = paused.has(n) ? 0 : n._baseSpeed;
      if (shift.has(n)) {
        n._shift = shift.get(n);
        n.fixed = n._baseFixed + n._shift;
      } else if (n._shiftPeer !== 'player' && !n._shiftPeer) {
        // No player shift and no held head-on shift: back on base line.
        if (n._shift !== 0) {
          n._shift = 0;
          n.fixed = n._baseFixed;
        }
      }
      // A walker holding a head-on sidestep keeps its shifted fixed
      // (set in step 1/2); nothing to do here.
    }
  }

  // ROUND 5: register the built list for traffic + vehicles (see the
  // live-registry note at the top of this file).
  liveNPCs = npcs;

  return { npcs, setPlayerPosition, separateNPCs, poseSkinnedNPC };
}
