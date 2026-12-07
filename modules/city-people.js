import * as THREE from 'three'; // ROUND 33 (W02): Vinish people need AnimationMixer (module-level code below)
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as cloneSkinnedGLB } from 'three/addons/utils/SkeletonUtils.js'; // ROUND 33 (W02): Vinish skinned clone
import { glbLoader } from './glb-loader.js'; // ROUND 33 (W02): shared Draco-capable loader
import { MixamoClipPlayer, SkinnedClipPlayer } from './mixamo.js';
import { cloneCharacter, varyNPCAppearance, applySkinnedProceduralPose, makeSkinnedPlayer } from './skinned.js';
import { applyPedestrianRouting, nextPedLeg } from './city-pedestrian.js'; // ROUND 13 (W33): sidewalk routing + detour legs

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
// NPCs (118 total — headless build count, R15F W2 verified; was 54 in ROUND 8: 45 + 5 new-district adults + 4 children.
// DENSITY, CITY-PLAN.md §9: the 28-NPC count is the floor; 17 more
// walkers were added so every district and the outer avenue stretches
// have people in them, not just the centre avenues):
//   53 walking — NS avenue sidewalks x = ±6.5 (z ±160, ROUND 9 cap —
//     the old ±190 south stretch walked into the sea), EW avenue
//     sidewalks z = ±6.5 (incl. outer stretches x ±100..190), bazaar
//     street, beach boardwalk, mall forecourt, village paths (same
//     from/to ranges as world.js, plus the outer stretches, which are
//     the same sidewalks extended to the edges), + 5 new-district lines
//     (Airport / University / Port / Stadium / Industrial, one walker
//     each) + 4 child walkers (University 2, Village 2) + 2 bridge walkers
//     (ROUND 9: x=±4.5, z 162..228 — repurposed NS outer stretches)
//     + 2 park path walkers (R12 W1).
//    2 chatting pairs — downtown (-20, 40) and bazaar (-135, -20).
//    1 sitting — downtown bench (-9, 30), facing the road.
//    1 sleeper (Arslan's bed) + 5 interior placed (sofa, food-court,
//    shopkeep, 2 browsers) + 48 W7 placed (cricket 18, cinema 6,
//    park 5, forest 6, bazaar 19 — incl. 2 park kids, so 6 children
//    total): 12 sit, 16 shopkeep, 32 browse, 1 sleep.
//    R15F W2: all 118 are SKINNED Mixamo humans once the 4 NPC GLBs
//    land (see upgradeNPCToSkinned); the procedural figure below is
//    only the fallback while they load.
// Look (round 2 — owner: "must look like REAL humans, not clones"):
// sphere heads with painted faces via a LOCAL 6-variant painter
// (paintNpcFace: male / beard / moustache / female / elder + per-face
// jitter in eye size, brow angle, blush, freckles), 5 skin tones,
// 5 hair colours, 8 hair styles, heights 0.93..1.07, blob contact
// shadows via ctx.makeBlobShadow. ROUND 14 (W23): clothes are now a
// dealt outfit card per NPC — 9 styles (men: pant-shirt, pant-shirt
// + jacket, shalwar kameez, kurta + waistcoat, jacket/hoodie; women:
// shalwar kameez + dupatta, long dress, kurta + trousers, shalwar
// kameez plain) in muted real-world palettes, dealt without
// replacement from a 276/230-card deck, so no two NPCs share a full
// outfit combination. NPCs stay as separate animated meshes/groups —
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
  //   sara   walk 1.21 / walk2 1.26; ayesha 1.10 / 1.14.
  // ROUND 12 (W1): Sara's constants were WRONG (0.93/0.97 — measured
  // 1.21/1.26 in the R12 harness, same foot-excursion method as R9):
  // her walkers were driven ~30% slower than their legs stepped, so
  // their feet slid backwards (direct slide ratio 0.72 — the R9 FAIL
  // nobody fixed). All four rigs are now measured values.
  // A walker's ground speed is derived from its own rig's + clip's
  // natural speed (see addNPC), so its feet plant instead of sliding;
  // the action timeScale (see applyWalkCadence) corrects the residual
  // ±15% so cadence always matches ground speed.
  arslan: { walk: 1.17, walk2: 1.22 },
  danish: { walk: 1.16, walk2: 1.21 },
  sara: { walk: 1.21, walk2: 1.26 },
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

// ============================================================================
// ROUND 14 (W23 — NPC CLOTHING VARIETY, owner 3 Dec 2026 ~16:18 PKT):
// the crowd must look like REAL people in real-world clothes — men in
// pant-shirt, shalwar kameez, kurta + waistcoat and jacket/hoodie;
// women in shalwar kameez + dupatta, modest long dress / frock and
// kurta + trousers. All modest, all in the game's Pakistani-city
// style, NO real brands or logos anywhere (Google Play policy).
//
// HOW IT WORKS: an outfit is one card — { sex, style, top, bottom,
// accent, sleeve } — dealt WITHOUT REPLACEMENT from a shuffled deck
// (one deck per sex), so no two NPCs in a build can share a full
// outfit combination (style + every colour). The deck is the whole
// catalogue: 276 male cards + 230 female cards for 118 NPCs, so a
// build never exhausts a deck (the deal falls back to modulo on the
// same deck if it ever did — a repeat, never a crash).
//
// PALETTES are real-world and muted on purpose: the old shirt palette
// (bright red / green / yellow / pink) was the crowd's cartoon tell.
// Top = shirt / kurta / dress colour, bottom = trouser / shalwar /
// legging colour, accent = jacket / waistcoat / dupatta colour (0 =
// none), sleeve = 'long' or 'short' (short = shirt upper arm + bare
// forearm, pant-shirt styles only — kurtas and dresses stay long-
// sleeved, as in real life).
//
// The procedural fallback builds outfits from the decks above; a
// skinned NPC wears its Mixamo GLB recoloured per garment mesh by
// varyNPCAppearance (R31: 48 dealt cards per sex — top/bottom/shoes/
// accent/accessory — dealt without replacement so neighbours differ).
// A skinned record carries its procedural card as `outfitCard` and
// the ACTUAL worn outfit as `outfit` (inst.outfitKey).
// The mosque prayer cap + tasbih (city-mosque.js) is an OVERLAY added
// on top of a praying NPC's base outfit — it never replaces clothing,
// so nothing here conflicts with it.
// ============================================================================
export const NPC_OUTFIT_PALETTES = Object.freeze({
  menShirt: [0xf5f5f0, 0xdfe9f2, 0x9db8d2, 0x2c4a6b, 0x5a5a5a, 0x1f1f1f, 0x7a2e2e, 0x6b7a4a, 0x8a6b45, 0xd9c9a8],
  menTrouser: [0x2c3e50, 0x1f1f1f, 0x4a4a55, 0x3a2c22, 0x6b6b5a, 0x5a5a5a],
  menKurta: [0xf8f6ef, 0xf2ead8, 0xdfe9f2, 0x9db8d2, 0x2c4a6b, 0x1f1f1f, 0x7a2e2e, 0x3a5a3a, 0xc9a227, 0xd9c9a8],
  menShalwar: [0xf8f6ef, 0xf2ead8, 0x1f1f1f, 0x2c4a6b, 0x5a5a5a, 0x3a2c22],
  menWaistcoat: [0x2c4a6b, 0x1f1f1f, 0x3a2c22, 0x4a4a55, 0x7a2e2e, 0x5a5a5a],
  menJacket: [0x2c4a6b, 0x1f1f1f, 0x3a5a3a, 0x7a2e2e, 0x4a4a55, 0x6b4a2f],
  womenKurta: [0xe8b4b8, 0xc9b8d9, 0x9db8d2, 0xf2d8a8, 0xa8d0b8, 0x7a2e2e, 0x2c4a6b, 0x3a7d7d, 0xf8f6ef, 0xd9c9a8],
  womenShalwar: [0xf8f6ef, 0xf2ead8, 0x1f1f1f, 0x2c4a6b, 0x5a5a5a, 0x3a2c22],
  womenDupatta: [0xa83232, 0x7a2e2e, 0x3a7d44, 0x2c5fa3, 0xc97a9a, 0xc98a2e, 0x6b4fa3, 0xc9a227],
  womenDress: [0xe8b4b8, 0xc9b8d9, 0x9db8d2, 0xf2d8a8, 0xa8d0b8, 0x7a2e2e, 0x2c4a6b, 0x3a7d7d, 0x8a4a6b, 0xf8f6ef],
  womenLegging: [0x1f1f1f, 0x2c3e50, 0x4a4a55, 0x5a5a5a, 0xf8f6ef],
  womenTrouser: [0x2c3e50, 0x1f1f1f, 0x4a4a55, 0x3a2c22, 0x5a5a5a, 0xf2ead8],
});

// Full outfit key: sex + style + every colour + sleeve. Two NPCs
// share a key only if they wear the exact same outfit — a man's kurta
// and a woman's kurta are different garments even in the same colour
// (different cut — see the torso switch in makeNPC), so the sex is
// part of the key, not a fudge: without it a white-kurta man and a
// white-kurta woman would collide across the two decks.
export function npcOutfitKey(card) {
  if (!card) return 'none';
  const h = (v) => (v || 0).toString(16).padStart(6, '0');
  return `${card.sex || '?'}|${card.style}|${h(card.top)}|${h(card.bottom)}|${h(card.accent)}|${card.sleeve || 'long'}`;
}

// Build the two shuffled decks (male 276 cards, female 230 cards).
// rand01 is () => [0,1) — the caller's RNG (seeded in harnesses, so a
// harness build is deterministic; Math.random live, so a live build
// varies). Accent colours that would need a full cross product are
// paired by index ((i + j) % n) — every card is still a distinct
// (style, top, bottom, accent, sleeve) tuple, which is what the key
// counts.
export function buildNpcOutfitDecks(rand01) {
  const r = typeof rand01 === 'function' ? rand01 : Math.random;
  const P = NPC_OUTFIT_PALETTES;
  const male = [];
  const female = [];
  // MEN — pant-shirt (60: 10 shirts x 6 trousers, sleeves alternate).
  let i = 0;
  for (const top of P.menShirt) for (const bottom of P.menTrouser) {
    male.push({ sex: 'm', style: 'pant-shirt', top, bottom, accent: 0, sleeve: (i++ % 2 === 0) ? 'long' : 'short' });
  }
  // MEN — pant-shirt + open jacket (60: shirt + trouser + jacket colour).
  i = 0;
  for (const top of P.menShirt) for (const bottom of P.menTrouser) {
    male.push({ sex: 'm', style: 'pant-shirt-jacket', top, bottom, accent: P.menJacket[i % P.menJacket.length], sleeve: (i++ % 2 === 0) ? 'long' : 'short' });
  }
  // MEN — shalwar kameez (60: 10 kurtas x 6 shalwars, long sleeves).
  for (const top of P.menKurta) for (const bottom of P.menShalwar) {
    male.push({ sex: 'm', style: 'shalwar-kameez', top, bottom, accent: 0, sleeve: 'long' });
  }
  // MEN — kurta + waistcoat (60: kurta x shalwar, waistcoat by index).
  for (let ki = 0; ki < P.menKurta.length; ki++) for (let si = 0; si < P.menShalwar.length; si++) {
    male.push({ sex: 'm', style: 'kurta-waistcoat', top: P.menKurta[ki], bottom: P.menShalwar[si], accent: P.menWaistcoat[(ki + si) % P.menWaistcoat.length], sleeve: 'long' });
  }
  // MEN — jacket / hoodie (60: jacket colour + trouser, sleeves alternate).
  i = 0;
  for (const accent of P.menJacket) for (const bottom of P.menTrouser) {
    male.push({ sex: 'm', style: 'jacket', top: P.menShirt[i % P.menShirt.length], bottom, accent, sleeve: (i++ % 2 === 0) ? 'long' : 'short' });
  }
  // WOMEN — shalwar kameez + dupatta (60: kurta x shalwar, dupatta by index).
  for (let ki = 0; ki < P.womenKurta.length; ki++) for (let si = 0; si < P.womenShalwar.length; si++) {
    female.push({ sex: 'f', style: 'shalwar-kameez-dupatta', top: P.womenKurta[ki], bottom: P.womenShalwar[si], accent: P.womenDupatta[(ki + si) % P.womenDupatta.length], sleeve: 'long' });
  }
  // WOMEN — modest long dress / frock (50: 10 dresses x 5 leggings).
  for (const top of P.womenDress) for (const bottom of P.womenLegging) {
    female.push({ sex: 'f', style: 'long-dress', top, bottom, accent: 0, sleeve: 'long' });
  }
  // WOMEN — kurta + trousers (60: 10 kurtas x 6 trousers).
  for (const top of P.womenKurta) for (const bottom of P.womenTrouser) {
    female.push({ sex: 'f', style: 'kurta-trousers', top, bottom, accent: 0, sleeve: 'long' });
  }
  // WOMEN — shalwar kameez, plain (60: 10 kurtas x 6 shalwars).
  for (const top of P.womenKurta) for (const bottom of P.womenShalwar) {
    female.push({ sex: 'f', style: 'shalwar-kameez', top, bottom, accent: 0, sleeve: 'long' });
  }
  // Fisher-Yates shuffle, in place, with the caller's RNG.
  for (const deck of [male, female]) {
    for (let k = deck.length - 1; k > 0; k--) {
      const j = Math.floor(r() * (k + 1));
      const tmp = deck[k]; deck[k] = deck[j]; deck[j] = tmp;
    }
  }
  return { male, female };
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
  ['x', -30, 106, 154],    // ROUND 12 (W1): MALL SHOPPER — inside the mall hall,
  // walking its length south of the clothes-shop room (room back wall
  // z=-25; this line at z=-30 stays 5 m clear of it). Was a forecourt
  // walker (z=10); the forecourt keeps one walker (line below, density).
  ['z', -60, -178, -132.5], // ROUND 12 (W1): WALK-HOME lane — Arslan's
  // house door (-60,-132.5, W2 registry). Was a plain village path
  // (x=-24); the lane runs in the gap between the village house rows
  // (cols -48/-32 are 8+ m clear) and ends AT the front door.
  // 11 more walkers so the streets feel full (23 walking total).
  ['z', -128, -28, 28], ['z', -122, -28, 28], // bazaar (ROUND 13 W13/W39: was -140/-110 — walked through the shop buildings behind the stall rows; lane is x -130..-120)
  ['z', 105, 324, 406], // ROUND 13 (W31): Green Forest main trail
  ['x', 368, 44, 166],  // ROUND 13 (W31): Green Forest loop trail
  ['x', 118, -50, 50], ['x', 106, -50, 50],   // beach
  ['x', -40, 106, 154],                          // ROUND 12 (W1): MALL SHOPPER — hall lengthwise near the
  // back wall (z=-40; back wall z=-45). Was a forecourt walker.
  ['z', 40, -178, -162.5], ['z', -40, -178, -162.5], // ROUND 12 (W1): WALK-HOME
  // lanes — Danish's door (40,-162.5) + Sara's door (-40,-162.5, W2
  // registry). Both lanes run in the gaps between the village house
  // rows and end AT the front door. Were plain village paths.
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
  ['z', -125, -28, 28], ['z', -128, -28, 28], // bazaar (ROUND 13 W13/W39: was -140 — see above)
  ['x', 112, -50, 50], ['x', 106, -50, 50],   // beach
  ['z', 130, -24, -10], ['x', 18, 100, 122],   // ROUND 12 (W1): MALL SHOPPER
  // through the front door — walks x=130 from the hall (z=-24, just
  // outside the shop-room front) out through the door gap (x 128.5..
  // 131.5 at z=-15) to the forecourt (z=-10) and back, so shoppers
  // visibly ENTER/EXIT the mall. The second entry stays a forecourt
  // walker (split by the link road).
  ['z', -24, -178, -112], ['z', 60, -178, -132.5], ['z', -40, -178, -112], // village
  // ROUND 12 (W1): the middle entry is Ayesha's WALK-HOME lane — her
  // door (60,-132.5, W2 registry), same gap-between-rows reasoning as
  // the other home lanes. The other two stay plain village paths.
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
  // ROUND 12 (W1 — W7 extras): 2 park path walkers (PARK_NPC_SPOTS).
  // NS path x=175 (z -282..-248) + EW path z=-265 (x 158..192), both
  // inside the park (x 155..195, z -285..-245), clear of the hedges
  // and the playground. Appended last so the activity caps (phone 6 /
  // eat 3 / drink 3 / shop 3 / home 4) are already filled — these two
  // walk with activity 'none'. W7 spots (175,-275) + (165,-265) lie
  // on these lines.
  ['z', 175, -282, -248], // Park NS path
  ['x', -265, 158, 192],  // Park EW path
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
    if (n.vinish) continue; // ROUND 33 (W02): Vinish NPCs play their own in-file clips via VinishClipPlayer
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
      } else if (n.mode === 'browse' || n.mode === 'shopkeep') {
        // ROUND 12 (W1): placed interior NPCs stand with the idle clip
        // (breathing + head look-around) — never a walk clip.
        clipName = 'idle';
      } else {
        continue; // 'sleep' has no clip — breathing is procedural (updateNPCClips)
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
        // ROUND 12 (W1): phone walkers hold the phone while walking
        // (held overlay in SkinnedClipPlayer — the standing phone clip
        // itself would freeze the legs).
        if (n.activity === 'phone' && typeof sp.setPhoneHeld === 'function') sp.setPhoneHeld(true);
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
// ROUND 12 (W1) — SLEEPER BREATHING (no clip player at all): a slow
// spine rise + a tiny y bob on a ~4 s breath cycle, so the lying body
// is visibly alive, never frozen. Rest-relative (applySkinnedProceduralPose
// only touches the Spine), so the lying pose is never disturbed.
function applySleepBreathing(n, dt) {
  if (!n.skinned || !n.rig || !n._restPose) return;
  n._sleepT = (n._sleepT || 0) + (dt || 0);
  const s = Math.sin((n._sleepT * Math.PI * 2) / 4); // ~4 s breath
  applySkinnedProceduralPose(n.rig, n._restPose, { spineX: 0.03 * s });
  if (n.group) n.group.position.y = (n._sleepBaseY || 0.67) + 0.008 * s;
}

// ROUND 12 (W1) — HUMAN ACTIVITY CYCLES. Walkers with activity eat /
// drink / shop walk for walkDur, then PAUSE (their _baseSpeed is set
// to 0, which separateNPCs turns into speed 0 next frame, and the
// pause-to-idle logic below crossfades them to the idle clip), eat /
// drink (hand-to-mouth overlay + prop in hand) or browse (idle +
// head look), then walk on. The food-court sitter (mode 'sit',
// activity 'eat') eats on a 4.5 s timer instead. Overlays are only
// triggered once the idle clip is current — triggering them on the
// walk clip would raise the arm while the legs still step.
function updateNPCActivity(n, dt) {
  if (n.mode === 'sit' && n.activity === 'eat') {
    const a = n._act;
    if (!a) return;
    a.t += dt || 0;
    const eating = a.t < 1.2;
    if (n._prop) n._prop.visible = eating;
    if (eating && n.skinned && n._clipPlayer) {
      try { n._clipPlayer.play('eat'); } catch (e) {}
    }
    if (a.t >= 4.5) a.t = 0;
    return;
  }
  if (n.mode !== 'walk' || !n._act) return;
  const a = n._act;
  a.t += dt || 0;
  if (a.phase === 'walk') {
    if (a.t >= a.walkDur) {
      a.phase = 'pause'; a.t = 0;
      a.pauseDur = n.activity === 'shop' ? 3 + Math.random() * 2 : 4 + Math.random() * 2;
      n._baseSpeed = 0; // separateNPCs turns this into speed 0 next frame
    }
    return;
  }
  // Paused: show the prop; trigger the hand-to-mouth overlay once the
  // idle clip has taken over (shoppers just browse — no overlay).
  if (n._prop) n._prop.visible = (n.activity === 'eat' || n.activity === 'drink');
  if (n.skinned && n._clipPlayer && n._clipPlayer.currentClipName === 'idle') {
    try {
      if (n.activity === 'eat') n._clipPlayer.play('eat');
      else if (n.activity === 'drink') n._clipPlayer.play('drink');
    } catch (e) {}
  }
  if (a.t >= a.pauseDur) {
    a.phase = 'walk'; a.t = 0; a.walkDur = 6 + Math.random() * 6;
    n._baseSpeed = n._actBaseSpeed || n._baseSpeed;
    if (n._prop) n._prop.visible = false;
  }
}

export function updateNPCClips(npcs, dt, playerPos) {
  for (const n of npcs || []) {
    // R31 perf: NPC shadow casters only within 35 m of the player
    // (792+ shadow calls map-wide was the biggest shadow-pass cost).
    // Original casters are collected once per group (blob shadows and
    // other non-casters stay off); toggles only on threshold crossing.
    if (playerPos && n.group) {
      const sdx = n.group.position.x - playerPos.x, sdz = n.group.position.z - playerPos.z;
      const shadowNear = (sdx * sdx + sdz * sdz) < 1225; // 35 m
      if (n._shadowGroup !== n.group) {
        n._shadowGroup = n.group; n._shadowMeshes = []; n._shadowNear = true;
        n.group.traverse((o) => { if (o.isMesh && o.castShadow) n._shadowMeshes.push(o); });
      }
      if (n._shadowNear !== shadowNear) {
        n._shadowNear = shadowNear;
        for (const m of n._shadowMeshes) m.castShadow = shadowNear;
      }
    }
    let edt = dt;
    // R29: distance-throttle far NPC mixers (122/frame -> near only).
    // Far NPCs accumulate dt and update at half/quarter rate with the
    // accumulated dt, so animation speed is unchanged.
    if (playerPos && n.group && n._clipPlayer && n.mode !== 'sleep') {
      const dx = n.group.position.x - playerPos.x, dz = n.group.position.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      const skip = d2 > 8100 ? 3 : d2 > 1600 ? 1 : 0; // >90m quarter, >40m half
      if (skip) {
        n._clipAcc = (n._clipAcc || 0) + dt;
        n._clipSkip = (n._clipSkip || 0) + 1;
        if (n._clipSkip <= skip) continue;
        edt = n._clipAcc; n._clipAcc = 0; n._clipSkip = 0;
      }
    }
    // Sleeper breathing (no clip player — handled here, not skipped).
    if (n.mode === 'sleep') {
      try { applySleepBreathing(n, edt); } catch (e) {}
      continue;
    }
    if (!n._clipPlayer) continue;
    try {
      // Activity cycles BEFORE the pause-to-idle check (they set
      // _baseSpeed) and BEFORE p.update(dt) (overlays apply there).
      updateNPCActivity(n, edt);
      if (n.mode === 'walk' && n._walkClipName) {
        const p = n._clipPlayer;
        if (n.speed === 0) {
          n._pauseT = (n._pauseT || 0) + (edt || 0);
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
      n._clipPlayer.update(edt);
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

// ---- ROUND 33 (W02 — real Vinish humans) ----
// Vinish people (CC BY 4.0, see CREDITS.md): SKINNED humans with their
// OWN Idle / Walk / Run clips on a 17-joint rig (Hips/Spine/Chest/
// Neck/Head + UpperArm/LowerArm/Hand + UpperLeg/LowerLeg/Foot per
// side). The rig is NOT Mixamo-compatible, so these NPCs NEVER take
// the game's 13 Mixamo clips — they walk/idle/run on their in-file
// clips only. Roles: walkers, standing shopkeepers/browsers, children
// (a REAL 1.32 m child — ends the scaled-adult kids); NEVER sit /
// chat / drive / cricket roles, which need Mixamo clips. Files in
// assets/r33/ (copied from the W02 verified set; only the 8 used here
// are shipped). The child model is 1.32 m at scale 1 — no 0.65 factor.
export const VINISH_PEOPLE_FILES = Object.freeze({
  child: 'assets/r33/vinish-lowpoly-people-child.glb',
  shopkeeper: 'assets/r33/vinish-lowpoly-people-shopkeeper.glb',
  oldMan: 'assets/r33/vinish-lowpoly-people-old-man.glb',
  hoodie: 'assets/r33/vinish-casual-man-in-hoodie.glb',
  summerDress: 'assets/r33/vinish-casual-woman-in-summer-dress.glb',
  businessman: 'assets/r33/vinish-business-businessman-briefcase.glb',
  grandmother: 'assets/r33/vinish-older-grandmother-glasses.glb',
  guard: 'assets/r33/vinish-workers-security-guard.glb',
});
// Roles handed to plain walkers, rotating (every 4th walker).
export const VINISH_WALK_ROLES = Object.freeze(['hoodie', 'summerDress', 'businessman', 'oldMan', 'grandmother']);
// Roles handed to standing browsers, rotating (every 2nd browser).
export const VINISH_BROWSE_ROLES = Object.freeze(['oldMan', 'grandmother', 'hoodie', 'summerDress', 'businessman']);
// Natural ground speed (m/s) the in-file Walk clip was authored for.
// The clip is IN-PLACE (34 frames, Hips Z range 0.000 — measured from
// the GLB), no root motion: the game drives the group and the adapter
// below only matches cadence. Adults ~1.3 m/s, child ~0.9 m/s.
function vinishNaturalSpeed(role) { return role === 'child' ? 0.9 : 1.3; }
function _vinishLoadWithTimeout(promise, ms) {
  let timer = null;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Vinish GLB load timed out after ' + ms + ' ms')), ms); });
  return Promise.race([promise, timeout]).finally(() => { if (timer) clearTimeout(timer); });
}
// Background load (mirrors preloadNPCCharacters: sequential, one
// retry, never throws — a missing file leaves its slot null and the
// NPC keeps its Mixamo/procedural path). onEach(key, gltf) fires per
// GLB as it lands so the caller can upgrade that role's NPCs at once.
export async function preloadVinishPeople(base = '', onEach) {
  const out = {};
  for (const key of Object.keys(VINISH_PEOPLE_FILES)) {
    const file = VINISH_PEOPLE_FILES[key];
    try {
      try { out[key] = await _vinishLoadWithTimeout(glbLoader.loadAsync(base + file), 30000); }
      catch (e1) { out[key] = await _vinishLoadWithTimeout(glbLoader.loadAsync(base + file), 30000); }
      if (typeof onEach === 'function') { try { onEach(key, out[key]); } catch (e) {} }
    } catch (e) {
      out[key] = null;
      if (typeof onEach === 'function') { try { onEach(key, null); } catch (e2) {} }
    }
  }
  return out;
}
// Clip-player adapter so a Vinish NPC slots into the existing
// updateNPCClips loop unchanged: it implements the same surface
// updateNPCClips uses (update / hasClip / play / currentClipName)
// and reports procedural:false, so poseSkinnedNPC treats the clip
// as owning the limbs (its pose() becomes a no-op) while the walk
// advance (group position/rotation) still runs there. Clip names are
// matched case-insensitively ('idle' from the pause-to-idle logic
// maps to the file's 'Idle'); currentClipName is lowercase so the
// loop's === 'idle' comparisons work.
class VinishClipPlayer {
  constructor(npc, mixer, actions) {
    this._npc = npc; this._mixer = mixer; this._actions = actions;
    this._current = null;
    this._natural = vinishNaturalSpeed(npc.vinishRole);
  }
  get procedural() { return false; }
  get currentClipName() { return this._current ? this._current.toLowerCase() : null; }
  _key(name) {
    if (!name) return null;
    const low = String(name).toLowerCase();
    for (const k of Object.keys(this._actions)) if (k.toLowerCase() === low) return k;
    return null;
  }
  hasClip(name) { return !!this._key(name); }
  play(name) {
    const key = this._key(name);
    if (!key) return false;
    const next = this._actions[key];
    const cur = this._current ? this._actions[this._current] : null;
    if (cur === next) return true;
    try {
      if (cur) cur.fadeOut(0.25);
      next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(0.25).play();
    } catch (e) { return false; }
    this._current = key;
    return true;
  }
  update(dt) {
    // Cadence: the Walk clip is in-place, so match its step rate to
    // the ground speed the game is actually moving this NPC at.
    try {
      const n = this._npc;
      if (n && this._current === 'Walk' && this._actions.Walk) {
        const s = Math.max(0.6, Math.min(1.6, (n.speed || 0) / this._natural));
        this._actions.Walk.setEffectiveTimeScale(s);
      }
      this._mixer.update(dt || 0);
    } catch (e) { /* never break a frame */ }
  }
}
// Upgrade ONE procedural NPC to its Vinish human (same contract as
// upgradeNPCToSkinned: same record mutated, walk state untouched,
// returns true when upgraded). Only NPCs marked with a vinishRole at
// build time are eligible; Mixamo upgrades skip them (see the guard
// in upgradeNPCToSkinned), so the two systems never fight over one NPC.
export function upgradeNPCToVinish(npc, vinishGLBs, makeBlobShadow) {
  if (!npc || npc.skinned || npc.vinish || !npc.vinishRole) return false;
  const gltf = vinishGLBs && vinishGLBs[npc.vinishRole];
  if (!gltf || !gltf.scene || !Array.isArray(gltf.animations)) return false;
  const byName = {};
  for (const c of gltf.animations) byName[c.name] = c;
  if (!byName.Idle || !byName.Walk) return false; // the clips are the point
  let clone = null;
  try { clone = cloneSkinnedGLB(gltf.scene); } catch (e) { return false; }
  if (!clone) return false;
  let mixer = null;
  const actions = {};
  try {
    mixer = new THREE.AnimationMixer(clone);
    for (const k of ['Idle', 'Walk', 'Run']) if (byName[k]) actions[k] = mixer.clipAction(byName[k], clone);
    if (!actions.Idle || !actions.Walk) return false;
  } catch (e) { return false; }
  try {
    clone.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const oldGroup = npc.group;
    const parent = oldGroup ? oldGroup.parent : null;
    // The Vinish models are real scale (child 1.32 m) — do NOT copy
    // the procedural group's 0.65 child scale; position/rotation only.
    clone.position.copy(oldGroup.position);
    clone.rotation.copy(oldGroup.rotation);
    clone.quaternion.copy(oldGroup.quaternion);
    const blobR = npc.vinishRole === 'child' ? 0.3 : 0.45;
    if (typeof makeBlobShadow === 'function') clone.add(makeBlobShadow(blobR, blobR, 0.9));
    if (parent) { parent.remove(oldGroup); parent.add(clone); }
    disposeProceduralNPCGroup(oldGroup);
    // Bone handles for any future reader (Vinish joint names).
    const bones = {};
    clone.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    npc.group = clone;
    npc.legL = bones.UpperLeg_L || null; npc.legR = bones.UpperLeg_R || null;
    npc.armL = bones.UpperArm_L || null; npc.armR = bones.UpperArm_R || null;
    npc.head = bones.Head || null;
    npc.skinned = true;
    npc.vinish = { mixer, actions };
    npc._clipPlayer = new VinishClipPlayer(npc, mixer, actions);
    npc._walkClipName = 'Walk';
    npc.rigName = 'vinish:' + npc.vinishRole;
    npc.outfitCard = npc.outfit;
    npc.outfit = 'vinish:' + npc.vinishRole;
    npc._clipPlayer.play('Idle');
    if (npc._prop) {
      try {
        if (npc._prop.parent) npc._prop.parent.remove(npc._prop);
        const hand = bones.Hand_R || bones.LowerArm_R;
        if (hand) { hand.add(npc._prop); npc._prop.position.set(0, 0.07, 0.03); }
      } catch (e) { /* prop is cosmetic */ }
    }
    if (npc._place) {
      try {
        clone.position.set(npc._place.x, npc._place.y, npc._place.z);
        if (npc._place.quat) clone.quaternion.set(npc._place.quat[0], npc._place.quat[1], npc._place.quat[2], npc._place.quat[3]);
        else clone.rotation.set(0, npc._place.rotY || 0, 0);
      } catch (e) { /* placed transform is best-effort */ }
    }
    return true;
  } catch (e) { return false; }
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
  // ROUND 12 (W1): children upgrade too (no `npc.child` block — a
  // scaled skinned rig replaces the box child, same as adults).
  // ROUND 33 (W02): a Vinish-role NPC waits for its real Vinish human
  // (upgradeNPCToVinish) — never a Mixamo clone.
  if (!npc || npc.skinned || !npc.pendingRig || npc.vinishRole) return false;
  const chars = characters || {};
  // R15F W2 — SAME-SEX FALLBACK (mirror of the makeNPC build-time
  // branch above): a rig whose GLB never arrives (slow/failed fetch)
  // must NOT strand its NPCs as robots forever — the watchdog would
  // retry for 10 minutes and never succeed, because this function
  // used to return false whenever exactly that rig's slot was null.
  // Fall back to the same-sex rig that DID arrive (danish -> arslan,
  // ayesha -> sara), and only to the other sex when no same-sex rig
  // exists at all. rigName is the rig ACTUALLY used (not pendingRig),
  // so npcNaturalSpeed / cadence read the right stride table.
  const pendingRig = npc.pendingRig;
  const female = pendingRig === 'sara' || pendingRig === 'ayesha';
  // R30: fall through to ANY arrived human rig (same-sex first). The
  // old chain stopped at sara/arslan, so if arslanNpc+saraNpc failed
  // but danishNpc/ayeshaNpc arrived, those NPCs stayed robots forever
  // despite real humans being loaded.
  const gltf = chars[pendingRig + 'Npc']
    || (female ? (chars.saraNpc || chars.ayeshaNpc || chars.arslanNpc || chars.danishNpc)
               : (chars.arslanNpc || chars.danishNpc || chars.saraNpc || chars.ayeshaNpc));
  if (!gltf) return false; // no NPC GLB has arrived at all (yet)
  const rigName = (gltf === chars.saraNpc) ? 'sara'
    : (gltf === chars.ayeshaNpc) ? 'ayesha'
    : (gltf === chars.danishNpc) ? 'danish' : 'arslan';
  const childScale = npc.childScale || (npc.child ? 0.65 : 1);
  let inst = null;
  try {
    inst = cloneCharacter(gltf, rigName, { npc: true, scaleJitter: (npc.heightScale || 1) * childScale });
  } catch (e) { inst = null; }
  if (!inst) return false;
  try {
    // Preserve the live transform: same spot, same facing.
    const oldGroup = npc.group;
    const parent = oldGroup ? oldGroup.parent : null;
    inst.group.position.copy(oldGroup.position);
    inst.group.rotation.copy(oldGroup.rotation);
    inst.group.quaternion.copy(oldGroup.quaternion);
    const blobR = npc.child ? 0.3 : 0.45;
    if (typeof makeBlobShadow === 'function') inst.group.add(makeBlobShadow(blobR, blobR, 0.9));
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
    // R31: the visible clothes are now the GLB recoloured per garment
    // by varyNPCAppearance — record the ACTUAL worn outfit key, keep
    // the dealt procedural card as outfitCard.
    npc.outfitCard = npc.outfit; // the dealt procedural key, before overwrite
    npc.outfit = inst.outfitKey || ('skinned:' + rigName);
    // ROUND 12 (W1): move the hand prop to the new rig's hand (the old
    // procedural arm pivot is disposed with the old group), and
    // re-apply a placed NPC's intended transform (sleeper lying pose,
    // sitters' seat height) — the swap above copied the standing
    // procedural transform, which is wrong for those modes.
    if (npc._prop) {
      try {
        if (npc._prop.parent) npc._prop.parent.remove(npc._prop);
        const hand = inst.bones.RightHand || inst.bones.RightForeArm;
        if (hand) { hand.add(npc._prop); npc._prop.position.set(0, 0.07, 0.03); }
      } catch (e) { /* prop is cosmetic — never break the upgrade */ }
    }
    if (npc._place) {
      try {
        inst.group.position.set(npc._place.x, npc._place.y, npc._place.z);
        if (npc._place.quat) {
          inst.group.quaternion.set(npc._place.quat[0], npc._place.quat[1], npc._place.quat[2], npc._place.quat[3]);
        } else {
          inst.group.rotation.set(0, npc._place.rotY || 0, 0);
        }
      } catch (e) { /* placed transform is best-effort */ }
    }
    // Re-derive speed from the new rig's natural stride (same relative
    // factor as before — speedMult already carries swingAmp + the
    // ±15% roll + the child factor, so it is NOT multiplied again).
    if (npc.mode === 'walk' && npc.walkStyle) {
      try {
        const natural = npcNaturalSpeed(npc, npc.walkStyle);
        if (natural > 0) {
          npc.speed = natural * (npc.speedMult || 1);
          npc._baseSpeed = npc.speed;
          npc._actBaseSpeed = npc.speed;
          // ROUND 12 (W1): a walker mid-eat/drink/shop pause stays
          // paused after the upgrade (its _act phase says so).
          if (npc._act && npc._act.phase === 'pause') npc._baseSpeed = 0;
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
// ROUND 12 (W1) — WALK HOME phase machine (see _home on the record).
// walk: normal lane walking (returns false = let the caller advance).
// enter: walk from the door point into the house centre. inside: the
// NPC is home — invisible for insideDur. exit: walk back out to the
// door point, then resume the lane walking AWAY (dir is set to -1 on
// exit, so the arrival trigger cannot re-fire on the next frame).
// Returns true when the machine owned this frame (caller must skip
// the normal advance); false when the caller should advance normally.
function updateHomeNPC(n, step) {
  const h = n._home;
  if (!h) return false;
  if (h.phase === 'walk') {
    if (n.dir > 0 && n.pos >= n.to - 0.3) h.phase = 'enter';
    return false;
  }
  const speed = Math.max(0.3, n._actBaseSpeed || n._baseSpeed || 1);
  const moveToward = (tx, tz) => {
    const p = n.group.position;
    const dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.12) return true;
    const s = Math.min(d, speed * step);
    p.x += (dx / d) * s;
    p.z += (dz / d) * s;
    n.group.rotation.y = Math.atan2(dx, dz);
    return false;
  };
  if (h.phase === 'enter') {
    if (moveToward(h.doorX, h.doorZ + h.doorIn)) {
      h.phase = 'inside'; h.t = 0;
      n.group.visible = false;
    }
    return true;
  }
  if (h.phase === 'inside') {
    h.t += step;
    if (h.t >= h.insideDur) { h.phase = 'exit'; if (!n.group.userData._procHidden) n.group.visible = true; }
    return true;
  }
  if (h.phase === 'exit') {
    if (moveToward(h.doorX, h.doorZ)) {
      h.phase = 'walk';
      n.dir = -1; // walk away — never re-trigger on the next frame
      n.pos = n.to;
    }
    return true;
  }
  return false;
}

// ROUND 15 (W7 — NO ROBOTS): blink driver for a PROCEDURAL NPC.
// Called once per frame from world.js (procedural branch only —
// skinned NPCs have no eyelids). blink.next counts down to the next
// blink; a blink lasts 0.14 s (lids shut ~0.07 s in the middle).
// Eyelid scaleY: 0.12 at rest -> 1.0 shut -> 0.12. Never throws.
export function updateNpcBlink(n, step) {
  if (!n || !n.eyelids || !n.blink) return;
  const b = n.blink;
  if (b.t > 0) {
    b.t -= step;
    const k = 1 - Math.abs(b.t - 0.07) / 0.07; // 0..1..0 over the blink
    n.eyelids.scale.y = 0.12 + 0.88 * Math.max(0, Math.min(1, k));
    if (b.t <= 0) { n.eyelids.scale.y = 0.12; b.next = 2 + Math.random() * 5; }
  } else {
    b.next -= step;
    if (b.next <= 0) b.t = 0.14;
  }
}

export function poseSkinnedNPC(n, step, elapsed) {
  if (!n || !n.skinned) return;
  const clipActive = !!(n._clipPlayer && !n._clipPlayer.procedural);
  const pose = (spec) => {
    if (!clipActive) applySkinnedProceduralPose(n.rig, n._restPose, spec);
  };
  // ROUND 12 (W1): placed interior NPCs + the sleeper never walk —
  // their transform is fixed at build (idle/sit clips + life overlay
  // animate them; sleep breathing runs in updateNPCClips).
  if (n.mode === 'sleep' || n.mode === 'browse' || n.mode === 'shopkeep' || n.mode === 'injured') return; // ROUND 13 (W15): injured NPCs stay lying
  if (n.mode === 'sit') {
    // Sitting on a bench: legs folded, gentle idle sway. ROUND 15
    // (W7): thighs folded AND shins dropped (knee bent ~72°), so the
    // sitter's lower legs hang vertical instead of jutting straight.
    const sway = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
    pose({ legL: -1.35, legR: -1.35, legLShin: 1.25, legRShin: 1.25,
           armL: sway, armR: -sway, armLFore: -0.2, armRFore: -0.2 });
    return;
  }
  if (n.mode === 'chat') {
    // Standing face-to-face, chatting: small arm gestures + head nods.
    // ROUND 15 (W7): elbows bent while gesturing (arms never hang
    // straight like a mannequin's).
    const ch = Math.sin(elapsed * 1.5 + n.phase);
    pose({ armL: -0.3 + ch * 0.25, armR: -0.3 - ch * 0.25,
           armLFore: -0.4, armRFore: -0.4,
           headY: Math.sin(elapsed * 0.7 + n.phase) * 0.2 });
    return;
  }
  // ROUND 12 (W1): walk-home machine owns the frame while the NPC is
  // entering / inside / leaving its house (see updateHomeNPC).
  if (n.activity === 'home' && n._home && updateHomeNPC(n, step)) return;
  n.pos += n.dir * n.speed * step;
  // ROUND 13 (W13): ped-routing legs can be INVERTED (from > to when the
  // route runs in the negative direction — attachRoute sets from/to from
  // the route points, not sorted). Clamp to the leg's min/max ends, not
  // to from/to directly, or an inverted leg pins the walker at `from`
  // forever (both clamps fire every frame). Normal legs are unaffected
  // (lo === from, hi === to).
  const _lo = Math.min(n.from, n.to), _hi = Math.max(n.from, n.to);
  if (n.pos > _hi) { n.pos = _hi; if (!nextPedLeg(n)) n.dir = -1; }
  if (n.pos < _lo) { n.pos = _lo; if (!nextPedLeg(n)) n.dir = 1; } // ROUND 13 (W33): crossing detour legs
  if (n.axis === 'z') {
    n.group.position.set(n.fixed, 0, n.pos);
    n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
  } else {
    n.group.position.set(n.pos, 0, n.fixed);
    n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  n.phase += step * n.speed * 4.2 / (n.swingAmp || 1); // ROUND 15 (W7): stride length scales with swingAmp, so the phase rate must divide by it or feet slide
  // ROUND 9: this NPC's own swing amplitude (0.9-1.35) scales the
  // fallback walk swing, so the crowd does not march in lockstep.
  // ROUND 15 (W7 — NO ROBOTS, finding b): the fallback walk is a
  // full gait now — knees flex as each leg swings through
  // (peak mid-swing, extended at foot strike), elbows carry a rest
  // bend, the spine counter-twists against the legs and leans
  // slightly forward. Same formulas as the procedural path in
  // world.js — one gait, two rigs.
  const sw = n.swingAmp || 1;
  const swing = Math.sin(n.phase) * 0.55 * sw;
  const kneeL = Math.max(0, -Math.cos(n.phase)) * (n.kneeBend || 0.45);
  const kneeR = Math.max(0, Math.cos(n.phase)) * (n.kneeBend || 0.45);
  const armSw = n.armSwing || 0.8;
  pose({ legL: swing, legR: -swing, armL: -swing * armSw, armR: swing * armSw,
         legLShin: kneeL, legRShin: kneeR,
         armLFore: -(n.elbowBend || 0.3), armRFore: -(n.elbowBend || 0.3),
         spineY: -swing * (n.torsoTwist || 0.22), spineX: 0.05,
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
  // ROUND 15 (W7 — NO ROBOTS, findings c+d): 10 variants (was 6) —
  // 'young' (bigger eyes, no facial hair), 'fullbeard' (beard +
  // moustache), 'male-glasses' / 'female-glasses'. female covers
  // 'female' + 'female-glasses'; glasses is a flag, not a sex.
  const female = variant === 'female' || variant === 'female-glasses';
  const elder = variant === 'elder';
  const young = variant === 'young';
  const beard = variant === 'beard' || variant === 'fullbeard';
  const moustache = variant === 'moustache' || elder || variant === 'fullbeard';
  const glasses = variant === 'male-glasses' || variant === 'female-glasses';
  const hairCol = elder ? '#dddddd' : '#1a1a1a';
  const eyeR = (young ? 8.5 : 7.5) + Math.random() * 2; // eye-size jitter (young: bigger eyes)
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
  // Glasses (about half of elders; always on the glasses variants).
  if (glasses || (elder && Math.random() < 0.5)) {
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
  // ROUND 14 (W23): the outfit palettes moved to the module-level
  // NPC_OUTFIT_PALETTES (real-world muted colours — the old bright
  // shirt palette is gone); only skin + hair stay local, unchanged.
  // ROUND 15 (W7 — NO ROBOTS, finding d): 7 skin tones (was 5).
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226, 0xa06b42, 0xf0c39a];
  const npcHairHex = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227];
  // ROUND 14 (W23): outfit decks — one shuffled deck per sex, dealt
  // without replacement (see buildNpcOutfitDecks). The deal pointer
  // only moves forward; a deck holds 276 / 230 cards for 118 NPCs,
  // so the modulo fallback below is unreachable in a real build.
  let outfitDecks = buildNpcOutfitDecks(() => ctx.rand(0, 1));
  let outfitDealM = 0, outfitDealF = 0;
  function dealOutfit(female) {
    const deck = female ? outfitDecks.female : outfitDecks.male;
    const idx = female ? outfitDealF++ : outfitDealM++;
    if (idx < deck.length) return deck[idx];
    return deck[idx % deck.length]; // unreachable safety — never a crash
  }
  const npcPlaneGeo = new THREE.PlaneGeometry(1, 1);
  // ROUND 4: low-segment spheres — the face texture is sampled
  // per-fragment and the sphere normals stay smooth, so the lower
  // tessellation costs almost no visible detail at NPC distances.
  // Head 80 -> 24 tris, face plate 96 -> 24, hair cap 72 -> 15.
  const npcHeadGeo = new THREE.SphereGeometry(0.14, 6, 3);
  // ROUND 14 (W6): W37 boxy-NPC flag — the procedural fallback was
  // box pivots (box torso, box limbs, box hair). Rounded shapes now:
  // tapered-cylinder torso, capsule limbs, disc/sphere hair pieces.
  // Pivot names, positions and sizes are UNCHANGED, so clip retarget
  // (mixamo.js, by pivot name) and the walk/sit swing math are
  // untouched; only the inner mesh geometry changes. The skinned rigs
  // (real Mixamo GLBs) are still the primary path — this is the
  // fallback when a GLB has not loaded.
  const npcTorsoGeo = new THREE.CylinderGeometry(0.9, 1, 1, 10);
  const npcLimbGeo = new THREE.CapsuleGeometry(1, 1, 2, 6);
  // ROUND 14 (W23): low-segment capsule for short-sleeve forearms
  // only (radius ~0.065 m — 4 radial segments read identically at
  // NPC distance, and it keeps the split-sleeve tri cost down).
  const npcLimbLowGeo = new THREE.CapsuleGeometry(1, 1, 2, 4);
  const npcDiscGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  // ROUND 15 (W7 — NO ROBOTS): shoe box, shared by every procedural
  // NPC foot (R4 dropped shoes; feet in trouser bottoms read as
  // stumps at close range — the owner judges by close-up).
  const npcShoeGeo = new THREE.BoxGeometry(1, 1, 1);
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
  // ROUND 14 (W23): same, with Euler rotation — for the dupatta sash
  // (diagonal across the chest). Rotation is in radians, XYZ order.
  function mat4r(x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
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

  // ROUND 12 (W1) — HAND PROPS (phone / food / drink / cricket bat).
  // One shared material + geometry per kind (no per-NPC material cost);
  // the mesh is parented to the NPC's right hand so it follows the
  // walk/eat/drink arm poses exactly. Food/drink start HIDDEN and are
  // shown only while the NPC is eating/drinking (updateNPCClips);
  // phone/bat are always in hand. attachProp(rec, handObj, kind,
  // skinned): handObj is the RightHand bone (skinned) or the armR
  // pivot (procedural fallback). The skinned offset (0, 0.07, 0.03)
  // puts the prop in the palm (the hand bone's +Y runs toward the
  // fingers); verified visually in the R12 CDP close-ups.
  const propPhoneMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
  const propFoodMat = new THREE.MeshStandardMaterial({ color: 0xc98d4a, roughness: 0.8 });
  const propDrinkMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 });
  const propBatMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.7 });
  const propDrinkGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.13, 10);
  function attachProp(rec, handObj, kind, skinned) {
    if (!kind || !handObj || !rec) return null;
    let mesh = null;
    if (kind === 'phone') { mesh = new THREE.Mesh(boxGeo, propPhoneMat); mesh.scale.set(0.09, 0.16, 0.02); }
    else if (kind === 'food') { mesh = new THREE.Mesh(boxGeo, propFoodMat); mesh.scale.set(0.16, 0.1, 0.12); }
    else if (kind === 'drink') { mesh = new THREE.Mesh(propDrinkGeo, propDrinkMat); }
    else if (kind === 'bat') { mesh = new THREE.Mesh(boxGeo, propBatMat); mesh.scale.set(0.11, 0.7, 0.04); }
    if (!mesh) return null;
    mesh.castShadow = false;
    mesh.visible = (kind === 'phone' || kind === 'bat');
    if (skinned) mesh.position.set(0, 0.07, 0.03);
    else mesh.position.set(0, -0.58, 0.04);
    handObj.add(mesh);
    rec._prop = mesh;
    rec._propKind = kind;
    return mesh;
  }

  const npcs = [];

  // --- One NPC: same silhouette / colours / variety as round 3, but
  // merged into 7 meshes (see the ROUND 4 header note). Pivots are
  // the same Groups world.js animates; only the meshes inside them
  // changed. Head scale 0.78 x / 0.86 y (round 3 proportions) is baked
  // into the part matrices, and the head pivot sits at y 1.51 so the
  // head-look rotation in world.js turns about the head centre.
  function makeNPC(opts = {}) {
    const variant = opts.variant || pick(['male', 'male', 'beard', 'fullbeard', 'young', 'female', 'female', 'female-glasses', 'elder', 'moustache', 'male-glasses']);
    // ROUND 15 (W7): 'female-glasses' is a female variant (face
    // painter + outfit deck + rig all key off this flag).
    const female = variant === 'female' || variant === 'female-glasses';
    // ROUND 14 (W23): deal this NPC's outfit card FIRST — the card is
    // the outfit for the procedural build below, and the recorded
    // intent (`outfitCard`) for a skinned NPC, whose visible clothes
    // are its GLB + varyNPCAppearance tints (see the module header).
    const outfit = dealOutfit(female);
    const outfitKey = npcOutfitKey(outfit);
    // ROUND 7 — real humans: when the preloaded character GLBs are
    // available (ctx.characters, preloaded in index.html), NPCs are
    // skinned Mixamo models (the decimated -npc variants) instead of
    // the procedural boxes. Female variants use Sara, the rest Arslan.
    // The record keeps the procedural shape (legL/armL/head are now
    // BONES) plus the skinned flag + rest pose, so world.js and the
    // clip code can tell the two rigs apart. The procedural build
    // below stays as the fallback when the GLBs failed to load.
    const chars = ctx.characters;
    // ROUND 12 (W1 — robots out): children are SKINNED too. There is
    // still no child GLB, but a decimated adult rig scaled to ~0.65
    // (≈1.2 m tall, child walk speed + cadence) reads as a small human
    // with a real face, hair and clothes — the old box/sphere child
    // with a painted face was one of the four guaranteed robots the
    // owner saw. A small adult face is the known limit (honest: no
    // distinct child model exists to download — see the report); it
    // is still far more human than the mannequin. Children get a
    // pendingRig like adults (boy: arslan/danish, girl: sara/ayesha)
    // and upgrade the same way when their GLB lands.
    // ROUND 11 (W1 — split preload): the rig alternation is decided
    // for EVERY NPC up front, and the intended rig is remembered as
    // pendingRig on the procedural record — when that rig's NPC GLB
    // arrives in the background, upgradeNPCToSkinned swaps this NPC
    // to its rig. ROUND 12: SEPARATE counters per sex (the old single
    // counter alternated across sexes, so a run of male variants
    // starved Sara — the live census was arslan 18 / sara 5).
    // ROUND 9 — 4 NPC rigs: male variants alternate Arslan/Danish,
    // female variants alternate Sara/Ayesha (danish-npc / ayesha-npc
    // are decimated Adam/Jody, ~6.5k tris each). A missing file
    // falls back to the Arslan/Sara rig of the same sex, as before.
    const pendingRig = female
      ? ((npcRigCounterFemale++ % 2 === 0) ? 'sara' : 'ayesha')
      : ((npcRigCounterMale++ % 2 === 0) ? 'arslan' : 'danish');
    const childScale = opts.child ? 0.65 : 1;
    // ROUND 33 (W02): a Vinish-role NPC stays procedural here and waits
    // for its real Vinish human (upgradeNPCToVinish) — never a Mixamo
    // clone at build time either.
    if (!opts.vinishRole && pendingRig && chars && (chars.arslanNpc || chars.saraNpc || chars.danishNpc || chars.ayeshaNpc)) {
      const rigName = pendingRig;
      const npcKey = rigName + 'Npc';
      const gltf = (chars[npcKey]) // R30: any arrived rig, same-sex first
        || (female ? (chars.saraNpc || chars.ayeshaNpc || chars.arslanNpc || chars.danishNpc)
                   : (chars.arslanNpc || chars.danishNpc || chars.saraNpc || chars.ayeshaNpc));
      const charName = (gltf === chars.saraNpc) ? 'sara'
        : (gltf === chars.ayeshaNpc) ? 'ayesha'
        : (gltf === chars.danishNpc) ? 'danish' : 'arslan';
      const heightScale = rand(0.93, 1.07);
      const inst = cloneCharacter(gltf, charName, { npc: true, scaleJitter: heightScale * childScale });
      if (inst) {
        const blobR = opts.child ? 0.3 : 0.45;
        inst.group.add(makeBlobShadow(blobR, blobR, 0.9));
        varyNPCAppearance(inst, Math.random);
        const rec = {
          group: inst.group,
          legL: inst.bones.LeftUpLeg, legR: inst.bones.RightUpLeg,
          armL: inst.bones.LeftArm, armR: inst.bones.RightArm,
          head: inst.bones.Head,
          phase: rand(0, Math.PI * 2),
          variant, hairStyle: female ? 'long' : 'short',
          skinHex: 0xc98d64, heightScale, childScale,
          rig: inst.rig, skinned: true, _restPose: inst.restPose,
          modelHips: inst.modelHips, _clipPlayer: null,
          rigName: charName, // ROUND 9: which NPC GLB this walker uses
          pendingRig,
          // R31: outfit = the ACTUAL worn skinned outfit key
          // (varyNPCAppearance dealt card); outfitCard = the dealt
          // procedural card, kept for the fallback/upgrade paths.
          outfit: inst.outfitKey || ('skinned:' + charName), outfitCard: outfitKey,
          outfitStyle: outfit.style,
        };
        attachProp(rec, inst.bones.RightHand || inst.bones.RightForeArm, opts.prop, true);
        return rec;
      }
      // clone failed — fall through to the procedural build below.
    }
    const npc = new THREE.Group();
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinHex = npcSkinColors[skinIdx];
    // ROUND 14 (W23): torso silhouette per outfit style — the SAME
    // tapered-cylinder geometry, re-scaled (0 extra tris for length
    // and flare; only the panels / sash / hood below add parts, 2-36
    // tris each, and only on the NPCs wearing that style). Panels are
    // single-sided planes on the chest front (identical from the
    // front; their 0.03 m box edge was invisible at NPC distance).
    //   pant-shirt: short shirt (as before) | pant-shirt-jacket:
    //     shirt + open-jacket panels | shalwar-kameez / kurta-
    //     waistcoat: LONG kurta, hem mid-thigh | long-dress: flared
    //     frock, hem below the knee | kurta-trousers: hip-length
    //     kurta | jacket: jacket/hoodie colour over the shirt, with
    //     a hood bump behind the neck.
    const o = outfit;
    let torsoHex = o.top;
    let torsoMat = mat4(0, 1.06, 0, 0.25, 0.62, 0.14); // pant-shirt
    if (o.style === 'shalwar-kameez' || o.style === 'kurta-waistcoat'
      || o.style === 'shalwar-kameez-dupatta') {
      // Long kurta — and the women's cut is a touch wider / more
      // flared at the hem than the men's (see npcOutfitKey: the sex
      // is part of the key because the cut differs).
      torsoMat = o.sex === 'f'
        ? mat4(0, 0.98, 0, 0.28, 0.98, 0.16)
        : mat4(0, 0.98, 0, 0.27, 0.98, 0.15);
    } else if (o.style === 'long-dress') {
      torsoMat = mat4(0, 0.92, 0, 0.30, 1.05, 0.17); // flared frock
    } else if (o.style === 'kurta-trousers') {
      torsoMat = mat4(0, 1.02, 0, 0.26, 0.78, 0.15); // hip-length kurta
    } else if (o.style === 'jacket') {
      torsoHex = o.accent; // jacket/hoodie colour covers the shirt
      torsoMat = mat4(0, 1.06, 0, 0.26, 0.64, 0.15);
    }
    const torsoParts = [paintPart(npcTorsoGeo, torsoHex, torsoMat)];
    if (o.style === 'kurta-waistcoat') {
      // Waistcoat: two front panels in the waistcoat colour.
      for (const s of [-1, 1]) {
        torsoParts.push(paintPart(npcPlaneGeo, o.accent,
          mat4(s * 0.15, 1.12, 0.165, 0.14, 0.42, 1)));
      }
    } else if (o.style === 'pant-shirt-jacket') {
      // Open jacket over the shirt: two front panels.
      for (const s of [-1, 1]) {
        torsoParts.push(paintPart(npcPlaneGeo, o.accent,
          mat4(s * 0.15, 1.08, 0.165, 0.14, 0.5, 1)));
      }
    } else if (o.style === 'jacket') {
      // Hoodie: a hood bump resting behind the neck.
      torsoParts.push(paintPart(npcHeadGeo, o.accent, mat4(0, 1.44, -0.14, 0.17, 0.11, 0.12)));
    } else if (o.style === 'shalwar-kameez-dupatta') {
      // Dupatta: a diagonal sash across the chest — the classic drape
      // (over one shoulder, across the chest). It stays on the chest
      // (half-extent ~0.15 m vs torso half-width ~0.26 m) and floats
      // 1-2 cm proud of the chest front (z 0.16 vs surface ~0.147).
      // (A second shoulder-top drape was tried and dropped: at the
      // shoulder height it sits INSIDE the torso cylinder — invisible.)
      torsoParts.push(paintPart(npcPlaneGeo, o.accent,
        mat4r(0.02, 1.12, 0.16, 0.14, 0.42, 1, 0, 0, 0.45)));
    }
    // ROUND 15 (W7 — NO ROBOTS, findings a+f): the torso lives in
    // its OWN pivot (hip height, y 0.75) so the walk can twist it
    // against the legs and the Mixamo Spine track has a pivot to
    // land on. The merged torso geometry keeps its absolute y
    // positions, so the mesh sits at -0.75 inside the pivot. The
    // pivot is also what city-mosque.js rotates for the prayer bow.
    const torsoPivot = new THREE.Group();
    torsoPivot.name = 'Spine'; // Mixamo bone name — see modules/mixamo.js
    torsoPivot.position.y = 0.75;
    const torsoMesh = mergedMesh(torsoParts, true);
    torsoMesh.position.y = -0.75;
    torsoPivot.add(torsoMesh);
    npc.add(torsoPivot);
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
    // ROUND 15 (W7 — NO ROBOTS, finding c): a REAL nose and ears —
    // the face is no longer a flat painting on a ball. Nose: a small
    // skin sphere proud of the face plate (tip ~2.5 cm out); ears:
    // small skin spheres at the sides. Same vertex-colour material,
    // 0 extra meshes.
    headVcParts.push(paintPart(npcHeadGeo, skinHex, mat4(0, -0.015, 0.095, 0.16, 0.22, 0.28)));
    for (const s of [-1, 1]) {
      headVcParts.push(paintPart(npcHeadGeo, skinHex, mat4(s * 0.105, 0, 0, 0.12, 0.2, 0.14)));
    }
    if (hairStyle !== 'bald') {
      headVcParts.push(paintPart(npcHairCapGeo, hairMatHex, mat4(0, 0, 0, 0.78, 0.86, 0.78)));
    }
    if (hairStyle === 'cap') {
      headVcParts.push(paintPart(npcDiscGeo, hairMatHex, mat4(0, 0.12, 0.12, 0.12, 0.04, 0.08)));
    } else if (hairStyle === 'long') {
      headVcParts.push(paintPart(npcHeadGeo, hairMatHex, mat4(0, -0.21, -0.14, 0.86, 1.79, 0.29)));
    } else if (hairStyle === 'bun') {
      // ROUND 4: bun sphere (80 tris) -> box (12 tris).
      // ROUND 14 (W6): box -> sphere again (rounded, same envelope).
      headVcParts.push(paintPart(npcHeadGeo, hairMatHex, mat4(0, 0.13, -0.09, 0.46, 0.46, 0.46)));
    } else if (hairStyle === 'sidepart') {
      headVcParts.push(paintPart(npcHeadGeo, hairMatHex, mat4(0.05, 0.13, 0.05, 0.61, 0.18, 0.5)));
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
    // ROUND 15 (W7 — NO ROBOTS, finding c): blinking eyelids — ONE
    // merged mesh holding both lids (0 extra draw calls beyond the
    // one mesh), skin-coloured, sitting just proud of the painted
    // eyes. The lids are built centred on y 0 in mesh-local space
    // and the mesh sits at eye height, so scaling mesh.scale.y
    // grows them over the eyes in place: rest 0.12 (a thin strip
    // above the eye, nearly invisible), blink 1.0 for ~0.12 s.
    // world.js drives n.eyelids.scale.y from n.blink; skinned GLB
    // faces are real geometry and carry no eyelids.
    const eyelidParts = [];
    for (const s of [-1, 1]) {
      eyelidParts.push(paintPart(npcShoeGeo, skinHex, mat4(s * 0.038, 0, 0, 0.042, 0.024, 0.006)));
    }
    const eyelids = mergedMesh(eyelidParts, false);
    eyelids.position.set(0, 0.025, 0.102);
    eyelids.scale.y = 0.12;
    eyelids.name = 'Eyelids';
    headPivot.add(eyelids);
    npc.add(headPivot);
    // Limbs: one vertex-coloured mesh per SEGMENT (thigh/shin,
    // upper-arm/forearm — ROUND 14 (W6): capsules, not boxes; the
    // capsule is unit radius/length 1+2, so scale y by h/3 for total
    // height h and x/z by w/2, d/2 for the limb's width/depth).
    // ROUND 15 (W7 — NO ROBOTS, findings a+b+f): TWO-SEGMENT limbs
    // with real joints. A leg is a hip pivot (thigh capsule) + a
    // KNEE pivot (shin capsule + shoe); an arm is a shoulder pivot
    // (upper-arm capsule) + an ELBOW pivot (forearm capsule + hand).
    // Knee/elbow pivots are named Mixamo bones (LeftLeg /
    // LeftForeArm ...) so retargetClip keeps those clip tracks
    // instead of dropping them (mixamo.js JOINT_MAP already maps
    // them; the old rig simply had no pivot to land on). Segment
    // lengths keep the old totals — leg 0.75 (thigh 0.38 + shin
    // 0.37), arm 0.58 (upper 0.30 + forearm 0.28) — so feet still
    // reach the ground, hands still reach the hip, and the walk /
    // sit fold angles are unchanged. Short sleeves still show a
    // bare forearm (splitHex on the forearm). Shoes are BACK (R4
    // dropped them; feet in trouser bottoms read as stumps in
    // close-up) — a small dark box at each shin bottom, toe forward.
    // The pivots keep their round-3 positions, so swing/fold
    // rotations are unchanged.
    function limb(w, h, d, hex, px, py, name = '', splitHex = null, jointName = '', isLeg = false) {
      const pivot = new THREE.Group();
      if (name) pivot.name = name; // Mixamo bone name — see modules/mixamo.js
      pivot.position.set(px, py, 0);
      const uh = isLeg ? h * 0.51 : h * 0.52; // thigh / upper arm
      const lh = h - uh;                       // shin / forearm
      const upperParts = [paintPart(npcLimbGeo, hex, mat4(0, -uh / 2, 0, w / 2, uh / 3, d / 2))];
      pivot.add(mergedMesh(upperParts, true));
      const joint = new THREE.Group();
      if (jointName) joint.name = jointName; // Mixamo bone name
      joint.position.set(0, -uh, 0);
      const lowerHex = (splitHex !== null && !isLeg) ? splitHex : hex;
      // ROUND 15 (W7): lower segments use the 4-segment capsule
      // (npcLimbLowGeo) — ~1/3 fewer tris than the 6-segment upper,
      // identical at NPC distance. A shin/forearm is 4-5 cm across;
      // nobody sees the 5th and 6th facet.
      const lowerGeo = npcLimbLowGeo;
      const lowerParts = [paintPart(lowerGeo, lowerHex, mat4(0, -lh / 2, 0, w / 2, lh / 3, d / 2))];
      if (isLeg) {
        // Shoe: dark box at the shin bottom, toe forward (+z).
        lowerParts.push(paintPart(npcShoeGeo, 0x1f1f1f, mat4(0, -lh + 0.02, 0.03, w * 0.75, 0.07, 0.3)));
      } else {
        // Hand: small skin box at the forearm bottom (12 tris — a
        // sphere hand costs 3x and reads the same at NPC distance).
        lowerParts.push(paintPart(npcShoeGeo, skinHex, mat4(0, -lh - 0.01, 0, 0.09, 0.11, 0.05)));
      }
      joint.add(mergedMesh(lowerParts, true));
      pivot.add(joint);
      npc.add(pivot);
      return { pivot, joint };
    }
    // ROUND 14 (W23): shalwar legs are looser (wider capsules) than
    // trousers; the frock's leggings and the kurta's trousers keep the
    // straight cut. Arms wear the top colour (kurta / dress / shirt),
    // the jacket colour on jacket styles; short sleeves (pant-shirt
    // styles only) show the forearm skin.
    const legW = (o.style === 'shalwar-kameez' || o.style === 'shalwar-kameez-dupatta'
      || o.style === 'kurta-waistcoat') ? 0.22 : 0.18;
    const legLBuilt = limb(legW, 0.75, 0.2, o.bottom, -0.13, 0.75, 'LeftUpLeg', null, 'LeftLeg', true);
    const legRBuilt = limb(legW, 0.75, 0.2, o.bottom, 0.13, 0.75, 'RightUpLeg', null, 'RightLeg', true);
    const legL = legLBuilt.pivot, legR = legRBuilt.pivot;
    const legLShin = legLBuilt.joint, legRShin = legRBuilt.joint;
    const armHex = o.style === 'jacket' ? o.accent : o.top;
    const armSplit = o.sleeve === 'short' ? skinHex : null;
    const armLBuilt = limb(0.13, 0.58, 0.15, armHex, -0.32, 1.32, 'LeftArm', armSplit, 'LeftForeArm', false);
    const armRBuilt = limb(0.13, 0.58, 0.15, armHex, 0.32, 1.32, 'RightArm', armSplit, 'RightForeArm', false);
    const armL = armLBuilt.pivot, armR = armRBuilt.pivot;
    const armLFore = armLBuilt.joint, armRFore = armRBuilt.joint;
    // Blob contact shadow grounds the NPC even off the shadow map.
    npc.add(makeBlobShadow(0.45, 0.45, 0.9));
    // Heights: real crowds are not all the same height — 0.93..1.07 in
    // height (≈1.63..1.87 m on the 1.75 m base), shoulders 0.96..1.04.
    // ROUND 8 — children: the whole NPC scaled ~0.65 (≈1.14 m tall).
    // (childScale is declared at the top of makeNPC — shared with the
    // skinned branch above, so it is not re-declared here.)
    const heightScale = rand(0.93, 1.07);
    npc.scale.set(rand(0.96, 1.04) * childScale, heightScale * childScale, rand(0.96, 1.04) * childScale);
    // Mixamo rig map (modules/mixamo.js): ROUND 15 (W7) — the
    // procedural rig NOW has torso, elbow and knee pivots (Spine /
    // LeftForeArm / LeftLeg ...), so those clip tracks SURVIVE
    // retarget instead of dropping. The old "head + shoulders + hips
    // only" rig is gone.
    const rig = {
      root: npc, Head: headPivot, Spine: torsoPivot,
      LeftUpLeg: legL, RightUpLeg: legR, LeftArm: armL, RightArm: armR,
      LeftLeg: legLShin, RightLeg: legRShin,
      LeftForeArm: armLFore, RightForeArm: armRFore,
    };
    const rec = { group: npc, legL, legR, armL, armR, head: headPivot, phase: rand(0, Math.PI * 2),
             variant, hairStyle, skinHex, heightScale, childScale, rig, pendingRig,
             vinishRole: opts.vinishRole || null, // ROUND 33 (W02): real Vinish human role, or null
             legLShin, legRShin, armLFore, armRFore, torso: torsoPivot, eyelids,
             // ROUND 15 (W7 — NO ROBOTS, finding b): per-NPC gait —
             // no two walkers share a stride. hipSway = side-to-side
             // weight shift (roll), torsoTwist = shoulder counter-
             // rotation, armSwing = arm amplitude, elbowBend = rest
             // forearm bend, kneeBend = peak knee flex. world.js and
             // poseSkinnedNPC read these; the skinned clip path uses
             // swingAmp only (the clip owns the rest).
             hipSway: rand(0.02, 0.05), torsoTwist: rand(0.15, 0.3),
             armSwing: rand(0.6, 1.0), elbowBend: rand(0.2, 0.45),
             kneeBend: rand(0.35, 0.6),
             // Blink state: next = seconds until the next blink,
             // t = 0 at rest, > 0 while a blink is in progress.
             blink: { next: rand(2, 6), t: 0 },
             // ROUND 14 (W23): the full outfit key — the harness census
             // counts distinct keys (style + top + bottom + accent +
             // sleeve); the deck deal guarantees no two share one.
             outfit: outfitKey, outfitStyle: outfit.style,
             outfitTop: outfit.top, outfitBottom: outfit.bottom,
             outfitAccent: outfit.accent, outfitSleeve: outfit.sleeve };
    attachProp(rec, armR, opts.prop, false);
    // REMOVE-FIRST (R34): procedural figure stays HIDDEN until a real skinned (Mixamo/Vinish) upgrade replaces the group — never show a robot human.
    npc.visible = false;
    npc.userData._procHidden = true;
    return rec;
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
  let browseVinishIdx = 0; // ROUND 33 (W02): every 2nd browser gets a Vinish role
  let walkerIndex = 0;
  // ROUND 9 — NPC rig alternation counters (male Arslan/Danish, female
  // Sara/Ayesha — see the skinned branch of makeNPC above). ROUND 12:
  // separate counters per sex, so each sex alternates evenly (the old
  // single counter starved Sara: live census arslan 18 / sara 5).
  let npcRigCounterMale = 0;
  let npcRigCounterFemale = 0;
  // ROUND 12 (W1) — activity counters: how many walkers have been
  // given each human activity (caps keep the crowd varied, not uniform).
  let phoneCount = 0, eatCount = 0, drinkCount = 0;
  function addNPC(axis, pathFixed, from, to, opts = {}) {
    // ROUND 12 (W1) — HUMAN ACTIVITIES, decided BEFORE the NPC is
    // built (makeNPC needs the prop kind up front). Shoppers walk the
    // mall interior lines (see WALKER_PATHS); home walkers walk the
    // door lanes (their door is the `to` end — see _home below).
    // Phone/eat/drink walkers are picked from the avenue / bazaar /
    // beach lines; children never get an activity (they just walk).
    const isShopper = (axis === 'x' && (pathFixed === -30 || pathFixed === -40))
      || (axis === 'z' && pathFixed === 130 && from === -24);
    const isHomeLane = axis === 'z' && [-60, -40, 40, 60].includes(pathFixed)
      && (to === -132.5 || to === -162.5);
    const isAvenue = (axis === 'z' && (pathFixed === -6.5 || pathFixed === 6.5))
      || (axis === 'x' && (pathFixed === -6.5 || pathFixed === 6.5));
    const isBeachBazaar = (axis === 'x' && [106, 112, 118].includes(pathFixed))
      || (axis === 'z' && [-125, -140, -110].includes(pathFixed));
    let activity = null, prop = null;
    if (isShopper) activity = 'shop';
    else if (isHomeLane) activity = 'home';
    else if (!opts.child && phoneCount < 6 && isAvenue) { activity = 'phone'; prop = 'phone'; phoneCount++; }
    else if (!opts.child && eatCount < 3 && isBeachBazaar) { activity = 'eat'; prop = 'food'; eatCount++; }
    else if (!opts.child && drinkCount < 3 && isBeachBazaar) { activity = 'drink'; prop = 'drink'; drinkCount++; }
    // ROUND 33 (W02): Vinish roles — every child gets the REAL child
    // model; every 4th plain walker (no activity: phone/eat/drink/shop/
    // home walkers keep their Mixamo clips) rotates through the 5 adult
    // Vinish humans. Assigned here, upgraded when the GLB lands.
    let _vinishRole = null;
    if (opts.child) _vinishRole = 'child';
    else if (!activity && walkerIndex % 4 === 1) _vinishRole = VINISH_WALK_ROLES[Math.floor(walkerIndex / 4) % VINISH_WALK_ROLES.length];
    const npc = makeNPC({ ...opts, prop, vinishRole: _vinishRole });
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
      * rand(0.85, 1.15) * (opts.child ? 0.65 : 1)
      * (activity === 'shop' ? 0.6 : 1); // ROUND 12: shoppers browse slowly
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
      child: !!opts.child, // ROUND 8: child NPC (skinned since R12, scale ~0.65)
      activity, // ROUND 12 (W1): null | 'phone' | 'eat' | 'drink' | 'shop' | 'home'
      // Activity state (eat/drink/shop pause cycle): walk for walkDur,
      // then pause (speed 0 -> idle clip + eat/drink overlay) for
      // pauseDur, then walk on. _actBaseSpeed is the walking speed the
      // pause restores (separateNPCs owns _baseSpeed every frame).
      _act: (activity === 'eat' || activity === 'drink' || activity === 'shop')
        ? { phase: 'walk', t: 0, walkDur: 6 + rand(0, 6), pauseDur: 0 } : null,
      _actBaseSpeed: speed,
      // Walk-home state (activity 'home'): the door is the `to` end of
      // the lane (W2 registry: door at (fixed, to)); doorIn steps from
      // the door into the house centre (+2.5 door on the north wall,
      // -2.5 door on the south wall). Phase machine runs in
      // poseSkinnedNPC (walk -> enter -> inside -> exit -> walk).
      _home: activity === 'home'
        ? { phase: 'walk', t: 0, doorX: pathFixed, doorZ: to,
            doorIn: (to === -132.5 ? 2.5 : -2.5), insideDur: 8 + rand(0, 12) } : null,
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
  // ROUND 13 (W33): sidewalk routing — moves university walkers onto
  // sidewalks, attaches the 6 detour routes. (Sequencing: the university
  // move reads clean only after W22 F17 moves the reading hall; until
  // then the university walkers cross the hall walls, as they do today.)
  const pedRouting = applyPedestrianRouting(npcs);

  // Chatting pairs — two NPCs standing face-to-face, idle sway.
  function addChatPair(x, z, alongX) {
    for (const s of [-1, 1]) {
      const npc = makeNPC();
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

  // Sitting NPC — on the downtown bench. Group Y is calibrated from
  // the sit clip's measured seated hips (0.587 m above the group
  // origin): bench seat top 0.51 + 0.10 buttock offset - 0.587 = 0.02,
  // so the hips rest ON the seat instead of sinking into it (the old
  // -0.28 put the hips 0.20 m below the seat — same bug fixed for the
  // sofa + food-court sitters below, R12 W1 resumed, probe-sit-seat).
  (function addSitNPC(x, z, rotY) {
    const npc = makeNPC();
    npc.group.position.set(x, 0.02, z);
    npc.group.rotation.y = rotY;
    npcs.push({ ...npc, mode: 'sit' });
    group.add(npc.group);
  })(SIT_SPOT[0], SIT_SPOT[1], SIT_SPOT[2]);

  // ROUND 12 (W1) — INTERIOR NPCs at W2's published spots
  // (r12-w2-notes.md: mall spots + Arslan's sofa). These are ADDED
  // NPCs (+6: 54 -> 60); no existing NPC is removed or moved for them.
  // Every placed NPC carries walker-shaped fallback fields
  // (axis/fixed/from/to/pos/dir/speed 0) so world.js's procedural
  // branch — which assumes any non-sit / non-chat NPC walks — can
  // never NaN before the skinned upgrade lands (speed 0 = it stands
  // still; the skinned pose path in poseSkinnedNPC owns these modes
  // and returns early). _place records the intended transform so
  // upgradeNPCToSkinned can re-apply it after swapping the group
  // (the swap otherwise copies the standing procedural transform).
  function addPlacedNPC(mode, x, y, z, rotY, opts = {}) {
    // ROUND 33 (W02): Vinish roles — park kids get the REAL child;
    // every shopkeeper gets the real shopkeeper; every 2nd standing
    // browser (no prop — the batsman keeps his Mixamo clip) rotates
    // through the 5 adult Vinish humans. Sitters / chatters / sleepers
    // keep Mixamo (they need sit/talk clips Vinish models don't have).
    let _vinishRole = null;
    if (opts.child) _vinishRole = 'child';
    else if (mode === 'shopkeep') _vinishRole = 'shopkeeper';
    else if (mode === 'browse' && !opts.prop) {
      if (browseVinishIdx % 2 === 0) _vinishRole = VINISH_BROWSE_ROLES[Math.floor(browseVinishIdx / 2) % VINISH_BROWSE_ROLES.length];
      browseVinishIdx++;
    }
    const npc = makeNPC({ ...opts, vinishRole: _vinishRole });
    npc.group.position.set(x, y, z);
    npc.group.rotation.y = rotY;
    const rec = {
      ...npc,
      mode,
      activity: opts.activity || null,
      axis: 'z', fixed: x, from: z, to: z, pos: z, dir: 1,
      speed: 0, _baseSpeed: 0, speedMult: 0, walkStyle: 'walk',
      swingAmp: 1, child: !!opts.child, _act: null, _actBaseSpeed: 0, _home: null,
      _place: { x, y, z, rotY, quat: null },
    };
    if (opts.activity === 'eat') {
      // Food-court sitter eats on a timer (see updateNPCClips).
      rec._act = { phase: 'eat', t: 2 + Math.random() * 2, walkDur: 0, pauseDur: 0 };
    }
    npcs.push(rec);
    group.add(npc.group);
    return rec;
  }

  // SLEEPER — lying asleep on Arslan's bed (R8 bed: centre (-61.6,
  // -128.45), pillow at the south end z≈-127.65, mattress top y≈0.55).
  // The group origin is at the FEET; the lying quaternion turns the
  // body's head axis (+Y) to +Z (south, toward the pillow) and the
  // face (+Z) up: q = RotY(180°) * RotX(-90°). Group y 0.67 rests the
  // back on the mattress (0.55 top + ~0.12 body half-thickness).
  // Breathing (slow spine rise + y bob) runs in updateNPCClips — the
  // sleeper has NO walk clip, so it can never read as frozen mid-walk.
  // VERIFIED 2 Dec (R12 W1 resumed): W2's BED_SPOTS publish matches —
  // Arslan bed (-61.6,-128.45), head (-61.6,-127.6), feet (-61.6,-129.3);
  // this sleeper's feet-origin at z=-129.45 puts the head at ≈-127.65.
  (function addSleeper() {
    const npc = makeNPC({ variant: 'male' });
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    npc.group.quaternion.copy(qy).multiply(qx);
    npc.group.position.set(-61.6, 0.67, -129.45);
    const rec = {
      ...npc,
      mode: 'sleep',
      activity: null,
      axis: 'z', fixed: -61.6, from: -129.45, to: -129.45, pos: -129.45, dir: 1,
      speed: 0, _baseSpeed: 0, speedMult: 0, walkStyle: 'walk',
      swingAmp: 1, child: false, _act: null, _actBaseSpeed: 0, _home: null,
      _sleepBaseY: 0.67, _sleepT: 0,
      _place: { x: -61.6, y: 0.67, z: -129.45, rotY: 0,
        quat: [npc.group.quaternion.x, npc.group.quaternion.y,
               npc.group.quaternion.z, npc.group.quaternion.w] },
    };
    npcs.push(rec);
    group.add(npc.group);
  })();
  // SOFA SITTER — Arslan's sofa (W2 spot, faces the TV on the north
  // wall). FOOD-COURT SITTER — mall table (136,-42.8), eats on a timer.
  // SHOPKEEPER + SHELF BROWSERS — W2 mall spots (see the notes file).
  // VERIFIED 2 Dec (R12 W1 resumed): W2's sofa + mall shelves/counters
  // geometry HAS landed in city-interiors.js — the "at a shelf / on a
  // sofa" context is verified visually in the R12 CDP run.
  // SEAT HEIGHTS (probe-sit-seat.mjs, measured sit-clip hips 0.58-0.61
  // above the group origin; groupY = seatTop + 0.10 - hipsAboveOrigin):
  // sofa seat 0.70 -> y 0.19 (old -0.28 sank the hips 0.37 m INTO the
  // sofa); food-court stool top 0.445 -> y -0.04. The food-court sitter
  // also MOVED off the table: the old (136,-42.8) sat inside the table
  // collider (x 135.2..136.8, z -43.8..-42.6); it now sits on the east
  // stool of table 136 (137.15,-43.2), facing the table (rotY -PI/2).
  addPlacedNPC('sit', -59.65, 0.19, -128.2, Math.PI, { variant: 'male' });
  addPlacedNPC('sit', 137.15, -0.04, -43.2, -Math.PI / 2, { variant: 'female', activity: 'eat', prop: 'food' });
  addPlacedNPC('shopkeep', 122.5, 0, -27.3, Math.PI, { variant: 'male' });
  addPlacedNPC('browse', 111, 0, -35.5, Math.PI / 2, { variant: 'female' });
  addPlacedNPC('browse', 149, 0, -39, Math.PI / 2, { variant: 'male' });

  // ROUND 12 (W1 — W7 EXTRAS, lowest priority): 48 placed NPCs at
  // W7's published spots (CRICKET_NPC_SPOTS in modules/city-cricket.js,
  // CINEMA/PARK/BAZAAR_NPC_SPOTS in modules/city-leisure.js — every
  // POSITION kept exactly as published). FACINGS corrected where W7's
  // rotY contradicted the game's convention (rotY 0 = +z = south,
  // PI = -z = north, verified against W2's shopkeeper/sofa spots and
  // the walk direction in poseSkinnedNPC): W7 wrote PI for south and
  // 0 for north on the pitch players, spectators, ticket seller, usher
  // and moviegoers, which would face them AWAY from the game / screen
  // / field — those are flipped below, each marked (flip). Fielders,
  // bazaar keepers, cart sellers and park bench sitters were verified
  // correct against the geometry and kept as published. Total
  // 60 -> 110 (48 placed here + 2 park walkers in WALKER_PATHS).
  // Modes: 'browse' = standing idle (players, spectators, shoppers,
  // usher, kids); 'shopkeep' = standing idle behind a counter
  // (keepers, ticket seller, cart sellers); 'sit' = seated (cinema
  // seats 0.45 -> y -0.04; park benches seat 0.51 -> y 0.02 — same
  // calibration as the sofa/bench sitters, probe-sit-seat.mjs).
  // --- CRICKET (18): players + fielders + stand spectators ---
  // Batsman faces the bowler (south, 0); bowler faces the batsman
  // (north, PI); keeper behind the north stumps faces the bowler.
  addPlacedNPC('browse', 246, 0, -247.5, 0, { variant: 'male', prop: 'bat' }); // batsman (flip: W7 PI) + bat
  addPlacedNPC('browse', 246, 0, -234, Math.PI, { variant: 'male' }); // bowler (flip: W7 0)
  addPlacedNPC('browse', 246, 0, -251.5, 0, { variant: 'male' }); // wicket-keeper (flip: W7 PI)
  addPlacedNPC('browse', 243.5, 0, -232.5, Math.PI, { variant: 'male' }); // umpire (flip: W7 0)
  addPlacedNPC('browse', 222, 0, -240, Math.PI / 2, { variant: 'male' }); // fielder W
  addPlacedNPC('browse', 270, 0, -240, -Math.PI / 2, { variant: 'female' }); // fielder E
  addPlacedNPC('browse', 246, 0, -268, 0, { variant: 'male' }); // fielder N
  addPlacedNPC('browse', 246, 0, -212, Math.PI, { variant: 'female' }); // fielder S
  addPlacedNPC('browse', 228, 0, -258, Math.PI / 4, { variant: 'male' }); // fielder NW
  addPlacedNPC('browse', 264, 0, -258, -Math.PI / 4, { variant: 'female' }); // fielder NE
  addPlacedNPC('browse', 228, 0, -222, (3 * Math.PI) / 4, { variant: 'male' }); // fielder SW
  addPlacedNPC('browse', 264, 0, -222, (-3 * Math.PI) / 4, { variant: 'female' }); // fielder SE
  // Spectators STAND on the stand rows (y = row top 1.8), facing the
  // field (W7's facings were all 180 deg off — flipped below).
  addPlacedNPC('browse', 206.7, 1.8, -262, Math.PI / 2, { variant: 'male' }); // west stand (flip: W7 -PI/2)
  addPlacedNPC('browse', 206.7, 1.8, -218, Math.PI / 2, { variant: 'female' }); // west stand (flip)
  addPlacedNPC('browse', 230, 1.8, -281.3, 0, { variant: 'male' }); // north stand (flip: W7 PI)
  addPlacedNPC('browse', 262, 1.8, -281.3, 0, { variant: 'female' }); // north stand (flip)
  addPlacedNPC('browse', 230, 1.8, -198.7, Math.PI, { variant: 'male' }); // south stand (flip: W7 0)
  addPlacedNPC('browse', 262, 1.8, -198.7, Math.PI, { variant: 'female' }); // south stand (flip)
  // --- CINEMA (6): seller + usher + 4 moviegoers in seats ---
  // Seller behind the counter faces the door (south, 0 — flip: W7 PI);
  // usher in the hall doorway faces the screen (north, PI — flip: W7 0);
  // moviegoers face the north screen (PI — flip: W7 0), seated y -0.04.
  addPlacedNPC('shopkeep', 250, 0, -119.2, 0, { variant: 'male' }); // ticket seller (flip)
  addPlacedNPC('browse', 250, 0, -123.5, Math.PI, { variant: 'female' }); // usher (flip)
  addPlacedNPC('sit', 243.75, -0.04, -129.5, Math.PI, { variant: 'male' }); // moviegoer row 2 (flip)
  addPlacedNPC('sit', 256.25, -0.04, -129.5, Math.PI, { variant: 'female' }); // moviegoer row 2 (flip)
  addPlacedNPC('sit', 241.25, -0.04, -135.5, Math.PI, { variant: 'male' }); // moviegoer row 4 (flip)
  addPlacedNPC('sit', 258.75, -0.04, -135.5, Math.PI, { variant: 'female' }); // moviegoer row 4 (flip)
  // R15F W19 — live audience: 4 more moviegoers (row 2 outer + row 3
  // middle). Matches TAKEN_SEATS in city-leisure.js; the front-row
  // centre (VIP) seats stay free for the player.
  addPlacedNPC('sit', 241.25, -0.04, -129.5, Math.PI, { variant: 'female' }); // moviegoer row 2 outer (flip)
  addPlacedNPC('sit', 258.75, -0.04, -129.5, Math.PI, { variant: 'male' }); // moviegoer row 2 outer (flip)
  addPlacedNPC('sit', 243.75, -0.04, -132.5, Math.PI, { variant: 'female' }); // moviegoer row 3 (flip)
  addPlacedNPC('sit', 256.25, -0.04, -132.5, Math.PI, { variant: 'male' }); // moviegoer row 3 (flip)
  // --- PARK (5 placed + 2 walkers): bench sitters + playground kids ---
  // Bench sitters keep W7's facings (verified against the bench
  // backrests in city-leisure.js). Kids face the equipment they play
  // on (swings north of the swings kid, slide east of the slide kid).
  addPlacedNPC('sit', 168, 0.02, -262, 0, { variant: 'male' }); // bench sitter
  addPlacedNPC('sit', 182, 0.02, -268, Math.PI, { variant: 'female' }); // bench sitter
  addPlacedNPC('sit', 190, 0.02, -256, -Math.PI / 2, { variant: 'male' }); // bench sitter
  addPlacedNPC('browse', 188, 0, -255.5, Math.PI, { variant: 'male', child: true }); // kid by the swings (flip: W7 0)
  addPlacedNPC('browse', 186, 0, -258, Math.PI / 2, { variant: 'female', child: true }); // kid by the slide (flip: W7 PI)
  // --- GREEN FOREST (6, ROUND 13 W31 P4): 4 trail-walkers + 2 clearing-log sitters ---
  // Spots from FOREST_NPC_SPOTS (modules/city-forest.js) — harness-verified:
  // inside the forest, not in any collider, not in the pond. Sitters use the
  // existing 'sit' mode (same y 0.02 calibration as the park bench sitters).
  addPlacedNPC('browse', 105, 0, 340, 0, { variant: 'male' }); // trail-walker, main trail S
  addPlacedNPC('browse', 105, 0, 390, Math.PI, { variant: 'female' }); // trail-walker, main trail N
  addPlacedNPC('browse', 60, 0, 368, Math.PI / 2, { variant: 'male' }); // trail-walker, loop W
  addPlacedNPC('browse', 150, 0, 368, -Math.PI / 2, { variant: 'female' }); // trail-walker, loop E
  addPlacedNPC('sit', 99, 0.02, 362, 0.35, { variant: 'male' }); // sitter, clearing log W
  addPlacedNPC('sit', 112, 0.02, 360, 0.35, { variant: 'female' }); // sitter, clearing log E
  // --- BAZAAR (19): 12 stall keepers + 5 lane shoppers + 2 cart sellers ---
  // Keepers stand behind their stall counters facing the lane (W7's
  // facings verified: west row faces east, east row faces west).
  // Lane shoppers stand in the lane browsing (the bazaar already has
  // 2 walking shoppers on this street; 5 more walkers on one line
  // would jam the 3 lanes, so these stand at their exact spots).
  // Cart sellers stand beside their carts (carts at (-125,+-17)).
  addPlacedNPC('shopkeep', -134, 0, -40, Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -134, 0, -24, Math.PI / 2, { variant: 'female' });
  addPlacedNPC('shopkeep', -134, 0, -10, Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -134, 0, 10, Math.PI / 2, { variant: 'female' });
  addPlacedNPC('shopkeep', -134, 0, 24, Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -134, 0, 40, Math.PI / 2, { variant: 'female' });
  addPlacedNPC('shopkeep', -116, 0, -40, -Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -116, 0, -24, -Math.PI / 2, { variant: 'female' });
  addPlacedNPC('shopkeep', -116, 0, -10, -Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -116, 0, 10, -Math.PI / 2, { variant: 'female' });
  addPlacedNPC('shopkeep', -116, 0, 24, -Math.PI / 2, { variant: 'male' });
  addPlacedNPC('shopkeep', -116, 0, 40, -Math.PI / 2, { variant: 'female' });
  addPlacedNPC('browse', -125, 0, -32, 0, { variant: 'male' }); // lane shopper
  addPlacedNPC('browse', -125, 0, -20, Math.PI, { variant: 'female' }); // lane shopper
  addPlacedNPC('browse', -125, 0, 2, 0, { variant: 'male' }); // lane shopper
  addPlacedNPC('browse', -125, 0, 20, Math.PI, { variant: 'female' }); // lane shopper
  addPlacedNPC('browse', -125, 0, 32, 0, { variant: 'male' }); // lane shopper
  addPlacedNPC('shopkeep', -126.5, 0, -17, Math.PI / 2, { variant: 'male' }); // cart seller
  addPlacedNPC('shopkeep', -123.5, 0, 17, -Math.PI / 2, { variant: 'female' }); // cart seller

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
        // R13 W48 P-FREEZE-1: time-bound the player pause — after ~4 s of
        // continuous player pause, exempt the NPC for ~3 s so it steps
        // aside and walks on instead of standing frozen while the player
        // follows. NPC-vs-NPC pauses are untouched.
        if ((n._playerPauseExempt || 0) > 0) n._playerPauseExempt = Math.max(0, n._playerPauseExempt - (dt || 0));
        if (d < PLAYER_NEAR) {
          if ((n._playerPauseExempt || 0) > 0) {
            // Exempt: keep walking (sidestep still applies so it passes the player).
            const away = n.axis === 'z'
              ? (dx >= 0 ? 1 : -1)
              : (dz >= 0 ? 1 : -1);
            shift.set(n, away * PLAYER_SHIFT);
            n._shiftPeer = 'player';
          } else {
            n._playerPauseT = (n._playerPauseT || 0) + (dt || 0);
            if (n._playerPauseT > 4) {
              n._playerPauseExempt = 3; // walk on for the next ~3 s
              n._playerPauseT = 0;
              const away = n.axis === 'z'
                ? (dx >= 0 ? 1 : -1)
                : (dz >= 0 ? 1 : -1);
              shift.set(n, away * PLAYER_SHIFT);
              n._shiftPeer = 'player';
            } else {
              paused.add(n);
              // Sidestep sideways (perpendicular to the walker's path), away
              // from the player; if dead-centre, step to the walker's left.
              const away = n.axis === 'z'
                ? (dx >= 0 ? 1 : -1)
                : (dz >= 0 ? 1 : -1);
              shift.set(n, away * PLAYER_SHIFT);
              n._shiftPeer = 'player';
            }
          }
        } else if (n._shiftPeer === 'player' && d < PLAYER_CLEAR) {
          // Player just left: hold the sidestep a moment, keep walking.
          n._playerPauseT = 0;
          shift.set(n, n._shift || 0);
        } else if (n._shiftPeer === 'player') {
          n._playerPauseT = 0;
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

  return { npcs, setPlayerPosition, separateNPCs, poseSkinnedNPC, nextPedLeg, pedRouting }; // ROUND 13 (W33): nextPedLeg for world.js
}
