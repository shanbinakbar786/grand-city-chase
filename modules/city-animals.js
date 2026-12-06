// ============================================================================
// Grand City Chase — city-animals.js (R13 W39 — DOGS, CATS, BIRDS;
//   R14 W3 — husky/shiba strays, forest + beach roamers, flying Vinish
//   pigeons/gulls, surface-swimming fish, bazaar crow flock)
// ----------------------------------------------------------------------------
// Every animal in the city: rigged GLB dogs + cats that walk the
// sidewalks, static GLB sitters (dog / cats / perched birds), a soaring
// hawk, procedural flapping-bird flocks, Vinish GLB birds that fly with
// a real Fly-clip wing flap, and Quaternius fish that swim at the
// surface of the sea + river (backs/fins breaking the water so they are
// visible through the 0.92-opacity water — fully submerged fish would
// be invisible from above). Built to the same shape as city-people.js
// so the coordinator wires it the same way:
//
//   import { buildAnimals } from './city-animals.js';
//   const animalsResult = buildAnimals(ctx);          // in buildWorldChunks
//   animalsResult.update(step, elapsed, darkness);    // in world.update
//   world.setAnimalDensity(level);                    // quality wiring
//   (player pos reaches the animals through world.setPlayerPosition,
//    which the coordinator forwards to animalsResult.setPlayerPosition)
//
// ANIMALS (all GLBs forward +Z, feet on y=0 unless noted; verified in
// the R13 W39 harness + the R14 W3 harness — see r13-w39-notes.md and
// r14-w3-notes.md for the manifests):
//   Rigged walkers (skinned, Walk + Idle clips, envelope-weighted in
//   Blender from Mint CC0 / 3dassets.dev CC0 sources):
//     dog-golden    6,222 tris — pet dog (golden retriever)
//     dog-shepherd  6,193 tris — street / guard dog (german shepherd)
//     dog-dachshund 6,354 tris — small long dog
//     cat-ginger    3,840 tris — walking cat (ginger tabby)
//     cat-grey      3,840 tris — walking cat (grey tabby)
//     cat-kitten    3,840 tris — walking kitten
//   Rigged walkers (R14 W3 — Quaternius via Poly Pizza, CC0; 5 meshes
//   each, scale 0.28 -> ~1.1 m long, Walk + Idle + Eating clips,
//   natural stride 0.56 m/s measured by the R14 W3 harness):
//     dog-husky     1,920 tris — stray husky (upright neck, alert)
//     dog-shiba     1,950 tris — stray shiba inu
//   Static (single mesh, decimated once):
//     dog-labrador-sit 6,310 tris — sitting black labrador
//     cat-tabby-sit    6,252 tris — sitting orange tabby (green eyes)
//     cat-black-sit    6,387 tris — sitting black cat (yellow eyes)
//     bird-pigeon 2,389 tris — perched / pecking pigeon
//     bird-gull   2,258 tris — perched / standing gull
//     bird-crow   2,351 tris — perched / pecking crow
//     bird-hawk   2,839 tris — soaring hawk (CENTRED, no ground)
//   Flying GLBs (R14 W3 — Vinish, CC BY 4.0, real metres, Fly + Glide
//   clips, 7 meshes each; gulls alternate flap/glide, pigeon flaps):
//     bird-gull-fly   23,104 tris — herring gull over the sea
//     bird-pigeon-fly 23,030 tris — pigeon over the park
//   Swimming GLB (R14 W3 — Quaternius via Poly Pizza, CC0; 3 meshes,
//   scale 0.075 -> ~0.6 m body, Swim clip tail wiggle):
//     fish 544 tris — sea + river fish, cruising at the surface
//   Flock GLBs (R26 W26B — Vinish sources decimated to ~1.8k tris,
//   1 primitive each, Fly + Glide clips; crows = dark-tinted pigeon):
//     bird-pigeon-flock 1,821 tris — park + downtown pigeons, bazaar crows
//     bird-gull-flock   1,827 tris — beach gulls (flap/glide)
//   Flock GLBs (R31 — owner-selected Set 3 + sparrow/crow/koel, 6 Dec:
//   Vinish "Birds" pack sources decimated 0.04 in Blender, Fly + Glide
//   only, 1 primitive / 1 material / 1 texture each; myna + koel are
//   PROXIES — no exact Vinish/Mint model exists, so myna = sparrow
//   model under a shared brown tint, koel = crow model under a shared
//   blue-black tint at 0.8x scale):
//     bird-owl-flock     2,070 tris — park owls, NIGHT ONLY, glide
//     bird-parrot-flock  2,176 tris — park parrots (scarlet macaw)
//     bird-eagle-flock   2,412 tris — high eagles (bald eagle), glide
//     bird-crow-flock    2,079 tris — bazaar + city crows (real crow)
//     bird-sparrow-flock 1,871 tris — downtown roof sparrows (+ myna proxy)
//   Procedural (built here, vertex-coloured, 3 meshes per bird):
//     flock fallback birds — shown until the flock GLB loads, and kept
//     if that load fails (the game never breaks).
//
// BEHAVIOUR (same robustness rules as the NPCs):
//   - Walkers stay ON sidewalks / park paths / boardwalk / bazaar street
//     / beach sand / forest trails — they never cross a road and never
//     stand in one. Their path lines are the NPC sidewalk lines
//     (city-people.js), the beach sand line (z=158, open sand, clear of
//     the water) or the forest trails (FOREST_WALKER_PATHS); the R14 W3
//     harness probes every spawn point against world.colliders.
//   - A walker that finds the player within 1.0 m pauses and sidesteps
//     0.5 m (same as NPC separation) — animals never block the player.
//   - Walkers never enter the sea (same z>160 clamp as the NPCs —
//     forest walkers are exempt: their trails run z 326..404, south of
//     the sea strip z 165..225, on dry land).
//   - Walkers pause now and then (sniff / look around: Idle clip, tail
//     wag, head look) instead of marching forever. Husky/shiba strays
//     sometimes eat during a pause (Eating clip — scraps, no food model).
//   - ONE park dog (the golden on the park EW path) follows the player
//     on foot briefly (<= 20 s, within the park, never onto a road) and
//     then trots back to its path. It is a follower, not a blocker: it
//     keeps 2.5 m from the player and never collides.
//   - Birds fly ABOVE everything (18-55 m) — they can never collide with
//     the player or a vehicle. At night most flocks + the hawks + the
//     Vinish flyers roost (hidden); perched birds and sitters stay.
//     EXCEPTION (R31): owls are nightOnly — hidden by day, flying at night.
//   - Fish swim at the surface of the sea (z 165..225) and the river
//     (channel x -236..-224) in slow circles, tails wiggling; they stay
//     at night (underwater, out of sight in the dark anyway).
//   - No animal has a collider and no animal blocks a mission: they are
//     scenery that steps aside, like the NPC walkers.
// QUALITY SCALING: every animal carries a `tier` (0 Low / 1 Medium /
// 2 High = the lowest tier it appears on). setDensity(level) shows only
// animals with tier <= level; hidden animals cost nothing (their
// mixers are not stepped). Default level is 2 (High).
// LOADING: GLBs load lazily in the background (same pattern as
// city-glb-fleet.js: one GLTFLoader, one cache entry per model). The
// world builds instantly; each animal's group appears when its model
// arrives. A failed load only drops that animal (console.warn) — the
// game never breaks. Procedural flock birds exist from the first frame.
// ============================================================================
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { capGLBTextures } from './city-furniture.js'; // R15 W2 (F8): animal GLBs are the worst 2048^2 offenders — cap on load
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Model manifest: file, tris, natural stride speed (m/s at 1.0x
// timeScale), kind. Natural speeds are the harness-measured values
// (foot-excursion method, check-r13-w39-animals.mjs /
// check-r14-w3-animals.mjs) — the walk clip is 1 s, so speed = 2 x step
// length per cycle; a walker driven at its natural speed plants its
// feet instead of gliding (same rule as the NPCs, city-people.js
// NPC_WALK_NATURAL). `scale` is applied to the whole clone at spawn:
// the Quaternius dogs are authored ~3.9 m long (scale 0.28 -> ~1.1 m),
// the Quaternius fish ~8 m long (scale 0.075 -> ~0.6 m body); the
// Vinish birds are already real metres (scale 1). `natural` is the
// WORLD speed (after scale) — husky/shiba 0.56 m/s is the measured
// file stride 2.00 m/s x 0.28. `skinned` forces SkeletonUtils.clone
// (plain Object3D.clone shares the skeleton, so every clone would
// animate identically — wrong for fish / Vinish flyers, each with its
// own mixer). Clips are matched by SUFFIX: the Quaternius GLBs carry
// every clip twice (bare + `AnimalArmature|`-prefixed); the fish Swim
// clip is `Armature|Swim`.
export const ANIMAL_GLB_MAP = Object.freeze({
  'dog-golden':    { file: 'assets/animals/dog-golden.glb',    tris: 6222, natural: 1.08, kind: 'dog',  walk: true },
  'dog-shepherd':  { file: 'assets/animals/dog-shepherd.glb',  tris: 6193, natural: 1.18, kind: 'dog',  walk: true },
  'dog-dachshund': { file: 'assets/animals/dog-dachshund.glb', tris: 6354, natural: 1.03, kind: 'dog',  walk: true },
  'cat-ginger':    { file: 'assets/animals/cat-ginger.glb',    tris: 3840, natural: 0.72, kind: 'cat',  walk: true },
  'cat-grey':      { file: 'assets/animals/cat-grey.glb',      tris: 3840, natural: 0.72, kind: 'cat',  walk: true },
  'cat-kitten':    { file: 'assets/animals/cat-kitten.glb',    tris: 3840, natural: 0.40, kind: 'cat',  walk: true },
  'dog-labrador-sit': { file: 'assets/animals/dog-labrador-sit.glb', tris: 6310, kind: 'dog', walk: false },
  'cat-tabby-sit': { file: 'assets/animals/cat-tabby-sit.glb', tris: 6252, kind: 'cat', walk: false },
  'cat-black-sit': { file: 'assets/animals/cat-black-sit.glb', tris: 6387, kind: 'cat', walk: false },
  'bird-pigeon':   { file: 'assets/animals/bird-pigeon.glb',   tris: 2389, kind: 'bird', walk: false },
  'bird-gull':     { file: 'assets/animals/bird-gull.glb',     tris: 2258, kind: 'bird', walk: false },
  'bird-crow':     { file: 'assets/animals/bird-crow.glb',     tris: 2351, kind: 'bird', walk: false },
  'bird-hawk':     { file: 'assets/animals/bird-hawk.glb',     tris: 2839, kind: 'bird', walk: false },
  // R14 W3 — Quaternius via Poly Pizza (CC0) + Vinish (CC BY 4.0).
  // Attack/Death clips exist on the dogs: NEVER played (no killing).
  'dog-husky':     { file: 'assets/animated/poly-pizza-quaternius/husky.glb', tris: 1920, natural: 0.56, kind: 'dog', walk: true, scale: 0.28, eat: true, skinned: true },
  'dog-shiba':     { file: 'assets/animated/poly-pizza-quaternius/shiba.glb', tris: 1950, natural: 0.56, kind: 'dog', walk: true, scale: 0.28, eat: true, skinned: true },
  'fish':          { file: 'assets/animated/poly-pizza-quaternius/fish.glb',  tris: 544, kind: 'fish', walk: false, scale: 0.075, swim: true, skinned: true },
  'bird-pigeon-fly': { file: 'assets/animated/vinish/vinish-pigeon-dec.glb', tris: 23030, kind: 'bird', walk: false, scale: 1, fly: true, skinned: true },
  'bird-gull-fly': { file: 'assets/animated/vinish/vinish-gull-dec.glb',   tris: 23104, kind: 'bird', walk: false, scale: 1, fly: true, skinned: true },
  // R26 W26B — flock-grade Vinish birds (same CC BY 4.0 sources as the
  // flyers above, decimated 0.08 in Blender: 23k -> ~1.8k tris, Fly +
  // Glide clips only, tiny materials merged into Plumage = 1 primitive /
  // 1 material / 1 texture per bird, wingspan preserved: pigeon 0.79 m,
  // gull 1.38 m). The bazaar crow flock reuses the pigeon model with a
  // shared near-black tinted material. Procedural birds remain the
  // first-frame / load-failure fallback (see flock spawn below).
  'bird-pigeon-flock': { file: 'assets/animals/bird-pigeon-flock.glb', tris: 1821, kind: 'bird', walk: false, scale: 1.15, fly: true, skinned: true },
  'bird-gull-flock': { file: 'assets/animals/bird-gull-flock.glb', tris: 1827, kind: 'bird', walk: false, scale: 0.85, fly: true, skinned: true },
  // R31 — owner-selected Set 3 + sparrow/crow/koel (6 Dec 2026):
  // Vinish "Birds" pack (https://vinish.dev/free-3d-models/birds),
  // CC BY 4.0, sources 47,279–60,783 tris decimated 0.04 in Blender
  // (make-r26-flock-bird.py, Fly + Glide only, 1 prim / 1 mat / 1 tex).
  // Sparrow scale 1.8 is a VISIBILITY scale: the real model is 0.22 m
  // and would be invisible at 20–30 m altitude. Myna reuses the
  // sparrow model (brown tint, code-side); koel reuses the crow model
  // (blue-black tint, 0.8x — see FLOCKS). No exact myna/koel model
  // exists on Vinish or Mint (checked 6 Dec 2026).
  'bird-owl-flock': { file: 'assets/animals/bird-owl-flock.glb', tris: 2070, kind: 'bird', walk: false, scale: 1, fly: true, skinned: true },
  'bird-parrot-flock': { file: 'assets/animals/bird-parrot-flock.glb', tris: 2176, kind: 'bird', walk: false, scale: 1.1, fly: true, skinned: true },
  'bird-eagle-flock': { file: 'assets/animals/bird-eagle-flock.glb', tris: 2412, kind: 'bird', walk: false, scale: 1, fly: true, skinned: true },
  'bird-crow-flock': { file: 'assets/animals/bird-crow-flock.glb', tris: 2079, kind: 'bird', walk: false, scale: 1, fly: true, skinned: true },
  'bird-sparrow-flock': { file: 'assets/animals/bird-sparrow-flock.glb', tris: 1871, kind: 'bird', walk: false, scale: 1.8, fly: true, skinned: true },
  // ROUND 14 (W10) — Vinish Sea Life (https://vinish.dev/free-3d-models/sea-life),
  // CC BY 4.0. Node-animated (no skinning — plain clone, each with its
  // own mixer), real metres, nose +Z, lowest point y 0, all <=25k tris
  // (measured 3 Dec 2026, probe-r14-w10-glb.mjs — no decimation needed).
  // `clip` is the swim clip attached by placeModel (mode 'sea').
  'whale':      { file: 'assets/animated/vinish/vinish-whale.glb',      tris: 12564, kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Swim' },
  'dolphin':    { file: 'assets/animated/vinish/vinish-dolphin.glb',    tris: 8696,  kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Swim' },
  'shark':      { file: 'assets/animated/vinish/vinish-shark.glb',      tris: 11012, kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Swim' },
  'sea-turtle': { file: 'assets/animated/vinish/vinish-sea-turtle.glb', tris: 6512,  kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Swim' },
  'octopus':    { file: 'assets/animated/vinish/vinish-octopus.glb',    tris: 13192, kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Swim' },
  'jellyfish':  { file: 'assets/animated/vinish/vinish-jellyfish.glb',  tris: 5672,  kind: 'sea', walk: false, scale: 1, swim: true, clip: 'Pulse' },
});

// --- Counts per quality tier (animals visible at that tier) ---
//   Low:    4 dogs, 3 walk cats, 1 sit cat, 0 sit dog, 2 perched, 0 hawks,
//           2 flock centres (park pigeons + beach gulls = 6 birds),
//           0 Vinish flyers, 2 sea + 1 river + 2 lake fish,
//           2 sea creatures (dolphin, shark)
//   Medium: 8 dogs, 6 walk cats, 2 sit cats, 1 sit dog, 4 perched, 1 hawk,
//           4 flock centres (Low + downtown sparrows + bazaar crows;
//           parrots share the park centre = 15 birds),
//           2 Vinish gulls, 4 sea + 2 river + 3 lake fish,
//           4 sea creatures (+ turtle, whale)
//   High:   12 dogs, 7 walk cats, 3 sit cats, 1 sit dog, 5 perched, 2 hawks,
//           7 flock centres (9 flocks; parrots + owls share the park
//           centre = 24 birds, 22 by day as owls roost),
//           2 gulls + 1 pigeon, 6 sea + 4 river + 4 lake fish,
//           6 sea creatures (+ octopus, jellyfish)
// NOTE: `flocks` counts DISTINCT FLOCK CENTRES (the R14 harness
// counts centres, not flocks), while `flockBirds` caps birds per flock.
export const ANIMAL_TIER_COUNTS = Object.freeze({
  0: { dogs: 4, walkCats: 3, sitCats: 1, sitDogs: 0, perched: 2, hawks: 0, flocks: 2, flockBirds: 3, crowBirds: 0, vinish: 0, fishSea: 2, fishRiver: 1, fishLake: 2 },
  1: { dogs: 8, walkCats: 6, sitCats: 2, sitDogs: 1, perched: 4, hawks: 1, flocks: 4, flockBirds: 3, crowBirds: 3, vinish: 2, fishSea: 4, fishRiver: 2, fishLake: 3 },
  2: { dogs: 12, walkCats: 7, sitCats: 3, sitDogs: 1, perched: 5, hawks: 2, flocks: 7, flockBirds: 3, crowBirds: 3, vinish: 3, fishSea: 6, fishRiver: 4, fishLake: 4 },
});

// Walker paths: [axis, fixed, from, to, model, tier, follow?]
// axis 'z' = walks along z on a fixed x (NS sidewalks, bazaar street,
// park NS path, village paths); axis 'x' = walks along x on a fixed z
// (EW sidewalks, boardwalk, park EW path, mall forecourt).
// BAZAAR LINES (x=-122 / -128, NOT the NPC lines x=-110 / -140):
// the NPC side lines run straight through the bazaar shop buildings
// (city-buildings.js: east shops x -116.8..-104.8, west shops
// x -145.4..-134.4, rows z -32/-16/+16/+32 — the NPCs clip through
// them, a pre-existing NPC nit). The animal lines are the clear
// sub-lanes between the stall rows (stalls x -133.7..-130.3 /
// -119.7..-116.3) and the centre carts (x -126..-124): -122 and -128
// stay 1.8+ m clear of every stall, cart, sack and gantry pole —
// verified against world.colliders by the R13 W39 harness.
const DOG_PATHS = [
  ['z', -6.5, -60, 60, 'dog-golden', 0, false],      // downtown NS west
  ['x', -6.5, -70, 70, 'dog-shepherd', 2, false],    // downtown EW north
  ['z', -122, -28, 28, 'dog-golden', 1, false],      // bazaar street (east sub-lane)
  ['z', -128, -28, 28, 'dog-dachshund', 0, false],   // bazaar street (west sub-lane)
  ['x', 112, -50, 50, 'dog-shepherd', 0, false],     // beach boardwalk
  ['z', 175, -282, -248, 'dog-dachshund', 2, false], // park NS path
  ['x', -265, 158, 192, 'dog-golden', 1, true],      // park EW path — FOLLOW dog
  ['z', -24, -178, -112, 'dog-shepherd', 2, false],  // village path
  // R14 W3 — stray dogs, visible in the open (beach / forest / downtown).
  ['x', 158, -60, 60, 'dog-husky', 0, false],        // beach sand (z=158, clear of the water at z>=165)
  ['z', 105, 326, 404, 'dog-shiba', 1, false, 'forest'], // forest main trail (FOREST trails.main)
  ['x', 6.5, -70, 70, 'dog-husky', 1, false],        // downtown EW south sidewalk
  ['z', -128, -28, 28, 'dog-shiba', 2, false],       // bazaar street (west sub-lane)
];
const CAT_PATHS = [
  ['z', 6.5, -40, 40, 'cat-ginger', 0, false],       // downtown NS east
  ['z', -122, -28, 28, 'cat-grey', 1, false],        // bazaar street (east sub-lane)
  ['z', 24, -178, -112, 'cat-kitten', 0, false],     // village path
  ['x', 18, 100, 122, 'cat-ginger', 1, false],       // mall forecourt (clear of the link road x=130)
  // R14 W3 — more street cats, beach + forest + downtown.
  ['x', 112, -50, 50, 'cat-ginger', 0, false],       // beach boardwalk (with the shepherd)
  ['x', 368, 48, 164, 'cat-grey', 1, false, 'forest'], // forest loop trail (FOREST trails.loop)
  ['z', -6.5, -60, 60, 'cat-kitten', 2, false],      // downtown NS west sidewalk
];
// Sitters: [model, x, y, z, rotY, tier] — y is the seat / ground height.
// Bench seats are y=0.51 (seat box top, city-leisure.js addBench);
// the bazaar labrador sits on the ground by the hall door.
const SITTERS = [
  ['cat-tabby-sit', 168, 0.51, -262, 0, 0],             // park bench, faces the path (south)
  ['cat-tabby-sit', 182, 0.51, -268, Math.PI, 1],       // park bench, faces the path (north)
  ['cat-black-sit', 190, 0.51, -256, -Math.PI / 2, 2],  // park bench by the playground, faces west
  ['dog-labrador-sit', -121, 0, 50, Math.PI / 2, 1],    // bazaar, by the hall door, faces the street
];
// Perched birds: [model, x, y, z, rotY, tier, peck?]
// Lamp heads are y=5.15 (city-leisure.js addLamp); ground birds peck.
const PERCHED = [
  ['bird-pigeon', 171.5, 5.15, -275, 0.6, 0, false],  // park lamp
  ['bird-pigeon', 178.5, 5.15, -255, -0.8, 0, false], // park lamp
  ['bird-pigeon', 172, 0, -262, 2.2, 1, true],        // park plaza, pecking
  ['bird-gull', 30, 0, 155, -1.2, 1, true],           // beach sand, pecking
  ['bird-crow', -130, 0, 10, 0.4, 2, true],           // bazaar ground, pecking
];
// Soaring hawks: [centreX, centreZ, radius, altitude, angularSpeed, tier]
const HAWKS = [
  [175, -265, 30, 48, 0.10, 1], // park
  [0, 145, 35, 52, 0.08, 2],    // beach
];
// Flocks: [centreX, centreZ, radius, altitude, colour, tier, count,
// model, tint?, glide?, nightOnly?, flockScale?]
// R26 W26B: real flock GLBs (bird-*-flock, Fly/Glide flap) swap in when
// loaded; `colour` is only the procedural fallback bird's body colour.
// R31 (owner-selected Set 3 + sparrow/crow/koel, 6 Dec): 9 flocks,
// 24 birds at High, 7 new types + the R26 pigeon/gull flocks kept
// (owner never asked to remove them). Habitats — owl: park trees,
// NIGHT ONLY (roosts by day, flies at night); parrot: Park 1;
// myna: Second Park (-150, 329); eagle: high sky over downtown-north
// (alt 55, glide); sparrow: downtown roofs; crow: bazaar (REAL crow
// model now, replaces the R14 pigeon-tint crows); koel: forest trees
// (crow model, blue-black tint, 0.8x — proxy, see map comment).
// `tint` is a shared material tint (one material per tint hex, geometry
// + texture stay shared); `flockScale` overrides the map scale.
const FLOCKS = [
  [175, -265, 22, 24, 0x5a5a66, 0, 3, 'bird-pigeon-flock'], // park pigeons
  [0, 150, 28, 20, 0xe8e8e8, 0, 3, 'bird-gull-flock', null, true], // beach gulls (flap/glide)
  [0, 0, 32, 30, 0x8a6a4a, 1, 3, 'bird-sparrow-flock'], // downtown roof sparrows
  [-125, 0, 18, 26, 0x1a1a22, 1, 3, 'bird-crow-flock'], // bazaar crows (real crow)
  [175, -265, 24, 30, 0xd23c2a, 1, 3, 'bird-parrot-flock'], // park parrots (macaw)
  [-150, 329, 18, 20, 0x4a3527, 2, 3, 'bird-sparrow-flock', 0x7a5230], // 2nd-park mynas (sparrow proxy, brown tint)
  [105, 367, 30, 22, 0x1e2233, 2, 2, 'bird-crow-flock', 0x232838, false, false, 0.8], // forest koels (crow proxy, blue-black tint)
  [175, -265, 20, 18, 0x8a7a5a, 2, 2, 'bird-owl-flock', null, true, true], // park owls — NIGHT ONLY (glide)
  [0, -60, 45, 55, 0x3a2e22, 2, 2, 'bird-eagle-flock', null, true], // high eagles (glide)
];

// --- Flying GLB birds (R14 W3 — Vinish Fly/Glide clips, real flap) ---
// [model, centreX, centreZ, radius, altitude, angularSpeed, tier, glide?]
// Gulls circle over the open sea (plane x -230..230, z 165..225); the
// park pigeon circles above the park flock (alt 27, clear of it at 24).
const FLYERS = [
  ['bird-gull-fly', 0, 195, 30, 25, 0.10, 1, true],   // sea gull 1
  ['bird-gull-fly', 60, 200, 25, 28, -0.09, 1, true], // sea gull 2
  ['bird-pigeon-fly', 175, -265, 22, 27, 0.12, 2, false], // park pigeon
];

// --- Fish (R14 W3 — Quaternius Swim clip, surface cruising) ---
// [centreX, centreZ, radius, depthY, tier, angularSpeed, group]
// depthY is the group origin: the fish back (+0.089 m) and dorsal fin
// (+0.115 m) break the 0.06/0.07 water surface, the belly stays under —
// that is what makes them VISIBLE through the 0.92-opacity water.
// Sea fish stay inside the sea plane (x -230..230, z 165..225); river
// fish stay inside the channel (half-width 6, centre x -230, widening
// to -218 at the mouth — the z=120 fish sits on the bend at x=-228).
const FISH = [
  [30, 190, 12, 0.0, 0, 0.18, 'sea'],     // sea school 1
  [-30, 205, 12, 0.0, 0, -0.16, 'sea'],   // sea school 2
  [70, 185, 10, -0.02, 1, 0.20, 'sea'],
  [-70, 195, 10, -0.02, 1, -0.18, 'sea'],
  [0, 215, 12, 0.0, 2, 0.15, 'sea'],
  [110, 200, 10, -0.02, 2, -0.17, 'sea'],
  [-230, -200, 3, 0.01, 0, 0.25, 'river'], // river, north reach
  [-230, -60, 3, 0.01, 1, -0.22, 'river'], // river, mid (clear of bridges)
  [-230, 60, 3, 0.01, 1, 0.24, 'river'],   // river, south reach
  [-228, 120, 3, 0.01, 2, -0.21, 'river'], // river bend (centre x -228)
  // ROUND 14 (W10) — Grand Lake fish (lake x -155..-85, z 251..285):
  // same Quaternius fish, circling the lake centre (-120,268).
  [-120, 268, 12, 0.0, 0, 0.18, 'lake'],   // lake school 1
  [-120, 268, 8, -0.02, 1, -0.16, 'lake'], // lake school 2
  [-132, 268, 8, -0.02, 2, 0.20, 'lake'],  // lake, west end
  [-108, 268, 8, 0.0, 2, -0.18, 'lake'],   // lake, east end
];

// --- Sea creatures (ROUND 14 W10 — Vinish Sea Life, node-animated) ---
// [model, centreX, centreZ, radius, depthY, tier, angularSpeed]
// depthY is the group origin = the model's LOWEST point (minY 0 in
// file): the back / dorsal fin / bell top breaks the 0.06/0.07 water
// surface while the body stays under — visible through the
// 0.92-opacity water, like the W3 fish. Circles fit the sea band
// (x -290..290, z 166..224) and stay clear of the ferry lane (z 180,
// x 115..285), the piers, the moored boats and the yacht.
// Speeds are circle speed (radius x angular): dolphin 2.4 m/s and
// shark 2.0 m/s sit inside Vinish's suggested 1.2-3.5; turtle 0.6,
// octopus 0.4 and whale 1.25 are slow cruisers, as in life.
const SEA_CREATURES = [
  ['dolphin', 60, 200, 20, -0.75, 0, 0.12],    // dolphin — fast cruiser (Swim clip; Leap clip exists in file, not played)
  ['shark', -60, 200, 20, -1.35, 0, -0.10],    // shark — patrols the west basin
  ['sea-turtle', -120, 190, 12, -0.15, 1, 0.05],   // sea turtle — slow, near the surface
  ['whale', 0, 195, 25, -4.3, 1, 0.05],        // whale — 12 m, deep, back + spout break the surface
  ['octopus', 120, 190, 10, -0.4, 2, 0.04],    // octopus — east basin, near the fishing boat
  ['jellyfish', 0, 210, 8, -0.85, 2, 0.04],    // jellyfish — pulsing bell, far north of the lane
];

// --- Lazy GLB loading (fleet pattern: one loader, one cache entry) ---
// Cache value: { scene, animations } — GLTFLoader puts the clips on
// the gltf object, not on the scene, so both are kept.
const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _cache = new Map();   // model -> { scene, animations } | null (failed)
const _loading = new Map(); // model -> in-flight promise
export function getAnimalLoadStatus() {
  const out = {};
  for (const k of Object.keys(ANIMAL_GLB_MAP)) {
    out[k] = _cache.has(k)
      ? (_cache.get(k) ? 'loaded' : 'failed')
      : (_loading.has(k) ? 'loading' : 'not-started');
  }
  return out;
}
// Put an already-loaded GLB into the cache (harness + optional
// index.html preload: the coordinator may load the animal GLBs up
// front and hand them over here so animals appear on the first frame
// instead of after the background load). `gltf` is the object the
// GLTFLoader returns ({ scene, animations }); returns the cached entry.
export function preloadAnimalModel(model, gltf) {
  if (!ANIMAL_GLB_MAP[model] || !gltf || !gltf.scene) return null;
  const cached = { scene: gltf.scene, animations: gltf.animations || [] };
  _cache.set(model, cached);
  return cached;
}
export async function loadAnimalGLB(model, base = 'assets/animals/') {
  const entry = ANIMAL_GLB_MAP[model];
  if (!entry) return null;
  if (_cache.has(model)) return _cache.get(model);
  if (_loading.has(model)) return _loading.get(model);
  const job = (async () => {
    try {
      const gltf = await _loader.loadAsync(entry.file);
      if (gltf.scene) capGLBTextures(gltf.scene); // R15 W2 (F8): 2048^2 animal textures -> 1024 max
      const cached = { scene: gltf.scene || null, animations: gltf.animations || [] };
      _cache.set(model, cached.scene ? cached : null);
      return _cache.get(model);
    } catch (e) {
      console.warn('[animals] FAILED to load', entry.file, e && e.message);
      _cache.set(model, null);
      return null;
    } finally {
      _loading.delete(model);
    }
  })();
  _loading.set(model, job);
  return job;
}

// --- Live registry (same role as city-people.js getLiveNPCs) ---
let liveAnimals = null;
export function getLiveAnimals() { return liveAnimals; }

// Separation / follow constants (mirroring the NPC values).
const PLAYER_NEAR = 1.0;   // walker pauses + sidesteps inside this
const PLAYER_CLEAR = 1.6;  // ... and walks on once the player is this far
const SIDESTEP = 0.5;
const FOLLOW_RANGE = 7;    // follow dog notices the player inside this
const FOLLOW_KEEP = 2.5;   // ... and keeps this far away
const FOLLOW_MAX = 20;     // ... for at most this many seconds
const FOLLOW_SPEED = 1.6;  // trot
const WATER_Z = 160;       // same water clamp as the NPCs

export function buildAnimals(ctx) {
  const THREE = ctx.THREE;
  const group = ctx.group;
  const rand = ctx.rand || Math.random;
  const makeBlobShadow = ctx.makeBlobShadow;
  const base = (ctx && ctx.animalsBase) || 'assets/animals/';

  const animals = [];   // every record (walkers, sitters, perched, hawks, flock birds)
  const walkers = [];
  let densityLevel = 2; // High until the coordinator sets the tier
  let playerPos = null; // { x, z } — set by setPlayerPosition; null = driving / unknown

  function blob(r) {
    try { return (typeof makeBlobShadow === 'function') ? makeBlobShadow(r, r, 0.9) : null; } catch (e) { return null; }
  }

  // --- Spawn a loaded GLB model as a clone at (x, y, z, rotY) ---
  // The model's `scale` (Quaternius dogs 0.28, fish 0.075) is applied
  // to the clone; blob shadows added later are sized in pre-scale
  // units so they come out right (see placeModel).
  function spawnGLB(model, x, y, z, rotY, scaleOverride) {
    const cached = _cache.get(model);
    if (!cached || !cached.scene) return null;
    const entry = ANIMAL_GLB_MAP[model];
    let g;
    try {
      // Skinned models MUST use SkeletonUtils.clone: a plain clone
      // shares the skeleton, so every instance would animate as one.
      g = (entry.walk || entry.skinned) ? cloneSkinned(cached.scene) : cached.scene.clone();
    } catch (e) { return null; }
    const sc = scaleOverride || entry.scale;
    if (sc && sc !== 1) g.scale.setScalar(sc);
    g.position.set(x, y, z);
    g.rotation.set(0, rotY, 0);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    group.add(g);
    return g;
  }
  // Find a clip by suffix (Quaternius GLBs carry each clip twice:
  // bare + `AnimalArmature|`-prefixed; the fish Swim is `Armature|Swim`).
  // First match wins — the two copies are identical.
  function findClip(clips, suffix) {
    for (const c of clips || []) {
      if (c.name === suffix || c.name.endsWith('|' + suffix)) return c;
    }
    return null;
  }
  // Attach Walk (+Idle, +Eating for strays) to a rigged walker clone.
  function attachWalk(g, model) {
    const entry = ANIMAL_GLB_MAP[model];
    const cached = _cache.get(model);
    const clips = (cached && cached.animations) || [];
    let mixer = null, walk = null, idle = null, eat = null;
    try {
      mixer = new THREE.AnimationMixer(g);
      const walkClip = findClip(clips, 'Walk');
      const idleClip = findClip(clips, 'Idle');
      const eatClip = entry.eat ? findClip(clips, 'Eating') : null;
      if (walkClip) walk = mixer.clipAction(walkClip);
      if (idleClip) idle = mixer.clipAction(idleClip);
      if (eatClip) eat = mixer.clipAction(eatClip);
      if (walk) walk.play();
    } catch (e) { mixer = null; walk = null; idle = null; eat = null; }
    return { mixer, walk, idle, eat, natural: entry.natural || 0.6 };
  }
  // Attach one clip (fish Swim / flyer Fly+Glide) to a clone.
  function attachClip(g, model, suffixes) {
    const cached = _cache.get(model);
    const clips = (cached && cached.animations) || [];
    let mixer = null;
    const actions = {};
    try {
      mixer = new THREE.AnimationMixer(g);
      for (const s of suffixes) {
        const c = findClip(clips, s);
        if (c) actions[s] = mixer.clipAction(c);
      }
      const first = actions[suffixes[0]];
      if (first) first.play();
    } catch (e) { mixer = null; }
    return { mixer, actions };
  }
  // R26 W26B / R31: one shared tinted material PER TINT HEX (cloned
  // once from the flock model's material, colour multiplied by the
  // tint; geometry + texture stay shared). R26 used a single
  // near-black crow tint; R31 adds the myna brown + koel blue-black
  // proxy tints, so the cache is a Map keyed by tint hex.
  const tintFlockMats = new Map();
  // Place every record that uses `model` once its GLB has arrived.
  function placeModel(model) {
    for (const a of animals) {
      if (a.model !== model) continue;
      if (a.mode === 'flock') {
        // Flock birds already have a procedural group (first-frame /
        // fallback). Swap in the real GLB once it arrives; if the load
        // failed, placeModel never runs and the procedural bird stays.
        if (a.glbGroup) continue;
        const g = spawnGLB(model, a.x, a.y, a.z, a.rotY || 0, a.flockScale);
        if (!g) continue;
        // High-altitude scenery: no shadow casting (the procedural
        // birds never cast either) — saves a skinned shadow pass.
        g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
        if (a.tint) {
          let tintMat = tintFlockMats.get(a.tint);
          if (!tintMat) {
            g.traverse((o) => {
              if (!tintMat && o.isMesh && o.material && o.material.clone) {
                tintMat = o.material.clone();
                if (tintMat.color) tintMat.color.setHex(a.tint);
                tintFlockMats.set(a.tint, tintMat);
              }
            });
          }
          if (tintMat) g.traverse((o) => { if (o.isMesh) o.material = tintMat; });
        }
        const att = attachClip(g, model, ['Fly', 'Glide']);
        a.mixer = att.mixer; a.flyAction = att.actions.Fly || null; a.glideAction = att.actions.Glide || null;
        if (a.flyAction) {
          // Desync the flock: per-bird phase + slight cadence spread.
          const dur = (a.flyAction.getClip && a.flyAction.getClip().duration) || 0.42;
          a.flyAction.time = (a.phase % 1) * dur;
          a.flyAction.timeScale = 1.1 + 0.12 * (a.flockIndex % 3);
          a.flyAction.play();
        }
        // Retire the procedural fallback bird (dispose its unique
        // geometries; wingL/wingR refs stay for API compatibility).
        if (a.group && a.group !== g) {
          group.remove(a.group);
          a.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
        }
        a.glbGroup = g;
        a.group = g;
        applyDensity(a);
        continue;
      }
      if (a.group) continue;
      const g = spawnGLB(model, a.x, a.y, a.z, a.rotY || 0);
      if (!g) continue;
      a.group = g;
      const entry = ANIMAL_GLB_MAP[model];
      const sc = entry.scale || 1;
      if (a.mode === 'walk') {
        const att = attachWalk(g, model);
        a.mixer = att.mixer; a.walkAction = att.walk; a.idleAction = att.idle; a.eatAction = att.eat;
        a.natural = att.natural;
        if (a.mixer) a.mixer._animal = a;
        if (a.walkAction) a.walkAction.timeScale = Math.min(1.8, Math.max(0.6, a.speed / (a.natural || 0.6)));
        // Blob radius is divided by the model scale: the blob is a
        // child of the scaled group, so it shrinks back to full size.
        const b = blob((a.kind === 'dog' ? 0.45 : 0.3) / sc);
        if (b) g.add(b);
      } else if (a.mode === 'sit') {
        const b = blob(a.kind === 'dog' ? 0.4 : 0.25);
        if (b) g.add(b);
      } else if (a.mode === 'fish') {
        const att = attachClip(g, model, ['Swim']);
        a.mixer = att.mixer; a.swimAction = att.actions.Swim || null;
      } else if (a.mode === 'sea') {
        // ROUND 14 (W10): sea creature — one clip from the map entry
        // (Swim, or Pulse for the jellyfish). Node-animated: plain
        // clone + its own mixer, like the fish.
        const att = attachClip(g, model, [entry.clip || 'Swim']);
        a.mixer = att.mixer; a.swimAction = att.actions[entry.clip || 'Swim'] || null;
        // ROUND 14 (W12): the event clip (dolphin Leap / whale Blow)
        // rides the SAME mixer — crossfaded in for its duration, then
        // the swim loop fades back. LoopOnce + clamp: it plays once.
        if (a.eventClip && a.mixer) {
          const c = findClip(((_cache.get(model) || {}).animations) || [], a.eventClip);
          if (c) {
            try {
              a.eventAction = a.mixer.clipAction(c);
              a.eventAction.loop = THREE.LoopOnce;
              a.eventAction.clampWhenFinished = true;
              a.eventDur = c.duration || 2;
            } catch (e) { a.eventAction = null; }
          }
        }
      } else if (a.mode === 'fly') {
        const att = attachClip(g, model, ['Fly', 'Glide']);
        a.mixer = att.mixer; a.flyAction = att.actions.Fly || null; a.glideAction = att.actions.Glide || null;
        if (a.flyAction) a.flyAction.play();
      }
      applyDensity(a);
    }
  }
  // Kick off background loads for every model we use.
  async function preloadAll() {
    // R29: sequential — 26 parallel animal GLBs saturated slow net at boot.
    // R26 W26F: flock birds load FIRST. They are the visible flock
    // (placeModel already swaps each procedural bird for its GLB the
    // moment it lands), but they sat at keys 20-21 of the map, behind
    // the ~600 KB Vinish flyers and every dog/cat — a slow or stalled
    // earlier load left the flock procedural all session (W26E: 0/24
    // GLB after boot+10 min, pigeon/gull 'not-started'). Flock files
    // are ~150 KB each, so they land in the first seconds now; the
    // remaining models keep their map order after them.
    const FLOCK_FIRST = ['bird-pigeon-flock', 'bird-gull-flock', 'bird-owl-flock',
      'bird-parrot-flock', 'bird-eagle-flock', 'bird-crow-flock', 'bird-sparrow-flock'];
    const _order = [...FLOCK_FIRST.filter((k) => ANIMAL_GLB_MAP[k]),
      ...Object.keys(ANIMAL_GLB_MAP).filter((k) => !FLOCK_FIRST.includes(k))];
    for (const k of _order) {
      try { await loadAnimalGLB(k, base); placeModel(k); } catch (e) { /* never break boot */ }
    }
  }

  // --- Walkers (dogs + walking cats) ---
  function addWalker(kind, path) {
    const [axis, fixed, from, to, model, tier, follow, area] = path;
    const lane = [-0.5, 0, 0.5][walkers.length % 3];
    // Husky/shiba natural stride is 0.56 m/s (measured) — they amble
    // at 0.5-0.7 m/s so their feet plant; faster would make them glide.
    const speed = kind === 'dog'
      ? (model === 'dog-dachshund' ? 0.7 + rand() * 0.2
        : model === 'dog-husky' ? 0.55 + rand() * 0.15
        : model === 'dog-shiba' ? 0.5 + rand() * 0.15
        : 0.9 + rand() * 0.3)
      : (model === 'cat-kitten' ? 0.4 + rand() * 0.15 : 0.6 + rand() * 0.25);
    const rec = {
      kind, model, tier, mode: 'walk', axis,
      baseFixed: fixed + lane, lane,
      from, to, speed, dir: rand() < 0.5 ? 1 : -1,
      pos: from + rand() * (to - from),
      phase: rand() * Math.PI * 2,
      group: null, mixer: null, walkAction: null, idleAction: null, eatAction: null,
      natural: (ANIMAL_GLB_MAP[model] && ANIMAL_GLB_MAP[model].natural) || 0.6,
      state: 'walk', pauseT: 0, nextPause: 8 + rand() * 12,
      follow: !!follow, followT: 0, forest: area === 'forest',
      _shift: 0, _clip: null, eatT: 0,
      // ROUND 14 (W26 — W20-4): husky/shiba paws dip to minY -0.026 m
      // mid-Walk (measured on the skinned mesh at game scale 0.28;
      // bind pose is +0.001, so the file itself is fine). Raise the
      // walker group 0.024 m so the planted paw stays on the ground.
      x: 0, y: (model === 'dog-husky' || model === 'dog-shiba') ? 0.024 : 0, z: 0, rotY: 0,
    };
    rec.x = axis === 'z' ? rec.baseFixed : rec.pos;
    rec.z = axis === 'z' ? rec.pos : rec.baseFixed;
    walkers.push(rec);
    animals.push(rec);
    return rec;
  }
  for (const p of DOG_PATHS) addWalker('dog', p);
  for (const p of CAT_PATHS) addWalker('cat', p);

  // --- Sitters + perched birds (static GLBs, alive by a slow yaw / peck) ---
  for (const [model, x, y, z, rotY, tier] of SITTERS) {
    animals.push({ kind: ANIMAL_GLB_MAP[model].kind, model, tier, mode: 'sit', x, y, z, rotY, group: null, phase: rand() * Math.PI * 2 });
  }
  for (const [model, x, y, z, rotY, tier, peck] of PERCHED) {
    animals.push({ kind: 'bird', model, tier, mode: 'perch', x, y, z, rotY, group: null, phase: rand() * Math.PI * 2, peck: !!peck });
  }

  // --- Soaring hawks (static GLB, centred — no ground) ---
  const hawks = [];
  for (const [cx, cz, r, alt, ang, tier] of HAWKS) {
    const rec = {
      kind: 'bird', model: 'bird-hawk', tier, mode: 'hawk',
      x: cx, y: alt, z: cz, rotY: 0, group: null,
      cx, cz, r, alt, ang, angle: rand() * Math.PI * 2, phase: rand() * Math.PI * 2,
    };
    hawks.push(rec);
    animals.push(rec);
  }

  // --- Procedural flock birds (built here — no GLB needed) ---
  const flockBirds = [];
  const birdVcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const birdWingMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.9 });
  function paintPart(geo, hex, matrix) {
    const g = geo.clone();
    if (matrix) g.applyMatrix4(matrix);
    const col = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }
  // One bird = merged body (vertex-coloured) + 2 wing pivots.
  // Bird faces +Z; left wing extends +X, right wing -X (mirrored mesh,
  // scale.x = -1 — so the SAME rotation.z value lifts both wingtips).
  function makeFlockBird(colour) {
    const m4 = new THREE.Matrix4();
    const parts = [];
    m4.makeScale(1.6, 0.85, 0.85);
    parts.push(paintPart(new THREE.SphereGeometry(0.11, 8, 6), colour, m4));
    m4.makeTranslation(0, 0.055, 0.17);
    parts.push(paintPart(new THREE.SphereGeometry(0.05, 7, 5), 0x2e2e36, m4));
    m4.makeRotationX(Math.PI / 2);
    m4.setPosition(0, 0.05, 0.235);
    parts.push(paintPart(new THREE.ConeGeometry(0.016, 0.06, 6), 0xd8a03c, m4));
    m4.makeTranslation(0, 0.01, -0.19);
    m4.multiply(new THREE.Matrix4().makeRotationX(-0.25));
    parts.push(paintPart(new THREE.BoxGeometry(0.09, 0.008, 0.15), 0x2e2e36, m4));
    const bodyGeo = mergeGeometries(parts, false);
    const body = new THREE.Mesh(bodyGeo, birdVcMat);
    body.castShadow = false;
    const wingGeo = new THREE.BoxGeometry(0.30, 0.008, 0.17);
    wingGeo.translate(0.15, 0, 0); // extends +X from the pivot
    const wingL = new THREE.Mesh(wingGeo, birdWingMat);
    const wingR = new THREE.Mesh(wingGeo, birdWingMat);
    wingL.position.set(0.04, 0.03, 0.02);
    wingR.position.set(-0.04, 0.03, 0.02);
    wingR.scale.x = -1; // mirror: extends -X, same rotation.z lifts it
    const g = new THREE.Group();
    g.add(body); g.add(wingL); g.add(wingR);
    group.add(g);
    return { group: g, wingL, wingR };
  }
  const flocks = [];
  for (const [cx, cz, r, alt, colour, tier, count, model, tint, glide, nightOnly, flockScale] of FLOCKS) {
    const flock = { cx, cz, r, alt, colour, tier, model, birds: [] };
    for (let i = 0; i < count; i++) {
      const b = makeFlockBird(colour);
      const rec = {
        kind: 'bird', model: model || null, tier, mode: 'flock',
        group: b.group, wingL: b.wingL, wingR: b.wingR,
        // R26 W26B: GLB swap state (procedural group above is the
        // fallback until placeModel swaps glbGroup in).
        glbGroup: null, mixer: null, flyAction: null, glideAction: null,
        tint: tint || null, glide: !!glide, flyT: 4 + rand() * 4, _clip: 'fly',
        nightOnly: !!nightOnly, flockScale: flockScale || null,
        flockSeq: flockBirds.length,
        cx, cz,
        r: r * (0.75 + 0.25 * ((i * 37) % 10) / 10),
        alt: alt + ((i % 3) - 1) * 2.5,
        angle: (i / count) * Math.PI * 2,
        angSpeed: 0.12 + 0.03 * (i % 3),
        flapFreq: 3.5 + (i % 3) * 0.7,
        flapAmp: 0.55 + 0.1 * (i % 2),
        phase: rand() * Math.PI * 2,
        flockIndex: i,
        x: cx, y: alt, z: cz, rotY: 0,
      };
      flock.birds.push(rec);
      flockBirds.push(rec);
      animals.push(rec);
    }
    flocks.push(flock);
  }

  // --- Flying GLB birds (R14 W3 — Vinish Fly/Glide clips, real flap) ---
  const flyers = [];
  let vIndex = 0;
  for (const [model, cx, cz, r, alt, ang, tier, glide] of FLYERS) {
    const rec = {
      kind: 'bird', model, tier, mode: 'fly',
      x: cx, y: alt, z: cz, rotY: 0, group: null, mixer: null,
      flyAction: null, glideAction: null,
      cx, cz, r, alt, ang, angle: rand() * Math.PI * 2, phase: rand() * Math.PI * 2,
      glide: !!glide, vIndex: vIndex++, flyT: 4 + rand() * 4, _clip: 'fly',
    };
    flyers.push(rec);
    animals.push(rec);
  }

  // --- Fish (R14 W3 — Quaternius Swim clip, surface cruising) ---
  const fishes = [];
  let seaIndex = 0, riverIndex = 0, lakeIndex = 0;
  for (const [cx, cz, r, depth, tier, ang, grp] of FISH) {
    const rec = {
      kind: 'fish', model: 'fish', tier, mode: 'fish', groupName: grp,
      x: cx, y: depth, z: cz, rotY: 0, group: null, mixer: null,
      swimAction: null,
      cx, cz, r, depth, ang, angle: rand() * Math.PI * 2, phase: rand() * Math.PI * 2,
      fishIndex: grp === 'sea' ? seaIndex++ : grp === 'lake' ? lakeIndex++ : riverIndex++,
    };
    fishes.push(rec);
    animals.push(rec);
  }

  // --- Sea creatures (ROUND 14 W10 — Vinish Sea Life, surface swimming) ---
  // ROUND 14 (W12): the dolphin's Leap + the whale's Blow clips exist
  // in the files — each creature fires its event on a NATURAL TIMER
  // (randomised 25–60 s, staggered per creature, never all at once).
  // The Leap clip carries its own root motion (Dolphin_1.position Y
  // -0.03..1.57 over 2.00 s — the dolphin arcs out of the water); the
  // Blow clip scales the authored Spout node (0.001 -> visible over
  // 4.00 s) AND this module spawns a particle puff above the whale at
  // the surface, so the spout reads even from far away.
  const seaCreatures = [];
  for (const [model, cx, cz, r, depth, tier, ang] of SEA_CREATURES) {
    const rec = {
      kind: 'sea', model, tier, mode: 'sea',
      x: cx, y: depth, z: cz, rotY: 0, group: null, mixer: null,
      swimAction: null,
      eventClip: model === 'dolphin' ? 'Leap' : model === 'whale' ? 'Blow' : null,
      eventAction: null, eventDur: 0,
      eventNext: 25 + Math.random() * 35, // first event 25–60 s after spawn
      eventT: -1, // >= 0 while the event clip is playing
      cx, cz, r, depth, ang, angle: rand() * Math.PI * 2, phase: rand() * Math.PI * 2,
    };
    seaCreatures.push(rec);
    animals.push(rec);
  }

  // --- Whale-blow spout puffs (ROUND 14 W12) ---
  // 4 reusable sprites (soft radial mist): a blow spawns 3 staggered
  // puffs above the whale's blowhole at the surface (y 0.5, rising
  // 2.2 m and fading over 1.5 s). 3 draw calls, only while a blow is
  // actually happening — a rare event, never a standing cost.
  const spoutTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.5, 'rgba(235,245,255,0.55)');
    grad.addColorStop(1, 'rgba(235,245,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const spouts = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.SpriteMaterial({
      map: spoutTex, transparent: true, opacity: 0, depthWrite: false,
    });
    const s = new THREE.Sprite(mat);
    s.visible = false;
    s.scale.setScalar(0.5);
    group.add(s);
    spouts.push({ sprite: s, mat, t: -1, delay: 0, x: 0, y: 0.5, z: 0 });
  }
  // Spawn 3 staggered puffs at the whale's blowhole: the authored
  // Spout node sits ~3.3 m forward of the group origin (file space),
  // so the puff starts at the whale's head, just above the surface.
  function spawnSpout(c) {
    let n = 0;
    for (const sp of spouts) {
      if (sp.t >= 0 || sp.delay > 0) continue;
      sp.delay = n * 0.25;
      sp.t = 0;
      sp.x = c.x + Math.sin(c.rotY) * 3.3;
      sp.z = c.z + Math.cos(c.rotY) * 3.3;
      sp.y = 0.5;
      n++;
      if (n >= 3) break;
    }
    return n;
  }

  // --- Density (quality tiers) + night roosting ---
  function nightOk(a) {
    if (a.mode === 'hawk') return false;                 // hawks roost
    if (a.mode === 'fly') return false;                  // Vinish flyers roost
    // R31: owls are nightOnly — they FLY at night (nightOk true) and
    // are hidden by day by the update loop below. Only the Park 1
    // pigeon flock stays out at night (3 birds) — checked by model +
    // centre, NOT by tier, because the beach gulls are tier 0 too
    // (Low shows pigeons + gulls) and must still roost at night.
    if (a.mode === 'flock') return a.nightOnly ? true : (a.model === 'bird-pigeon-flock' && a.cx === 175 && a.cz === -265 && a.flockIndex < 3);
    return true; // sitters, perched, walkers and fish stay
  }
  function applyDensity(a) {
    let vis = a.tier <= densityLevel;
    // Flock birds are capped per flock by the tier table (Low: 5, else 6).
    if (a.mode === 'flock') vis = vis && a.flockIndex < ANIMAL_TIER_COUNTS[densityLevel].flockBirds;
    // Vinish flyers are capped by the tier table (Low 0, Med 2, High 3).
    if (a.mode === 'fly') vis = vis && a.vIndex < ANIMAL_TIER_COUNTS[densityLevel].vinish;
    // Fish are capped per group (sea / river / lake) by the tier table.
    if (a.mode === 'fish') {
      const cap = a.groupName === 'sea' ? ANIMAL_TIER_COUNTS[densityLevel].fishSea
        : a.groupName === 'lake' ? ANIMAL_TIER_COUNTS[densityLevel].fishLake
        : ANIMAL_TIER_COUNTS[densityLevel].fishRiver;
      vis = vis && a.fishIndex < cap;
    }
    // Sea creatures are gated by their own tier alone (dolphin/shark 0,
    // turtle/whale 1, octopus/jellyfish 2) — Low 2, Medium 4, High 6.
    a._densityVisible = vis;
    if (a.group) a.group.visible = a._densityVisible && !a._nightHidden;
  }
  function setDensity(level) {
    densityLevel = Math.max(0, Math.min(2, level | 0));
    for (const a of animals) applyDensity(a);
    return densityLevel;
  }
  function setPlayerPosition(x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') { playerPos = null; return; }
    playerPos = { x, z };
  }

  // --- The per-frame update (called from world.update) ---
  let simElapsed = 0; // ROUND 14 (W12): current elapsed, for triggerSeaEvent()
  let flockFrame = 0; // R26 W26B: stagger flock mixer updates (half rate)
  function update(step, elapsed, darkness = 0) {
    if (!step || step <= 0) step = 0.016;
    simElapsed = elapsed;
    const night = darkness > 0.7;
    // Night roosting (with hysteresis: re-appear below 0.6).
    const nightNow = night || (darkness > 0.6 && animals._wasNight);
    animals._wasNight = night;
    for (const a of animals) {
      if (a.mode === 'hawk' || a.mode === 'flock' || a.mode === 'fly') {
        // R31: nightOnly (owls) also hide by DAY — they roost in the
        // trees while the sun is up and only fly after dark.
        const shouldHide = (nightNow && !nightOk(a)) || (!!a.nightOnly && !nightNow);
        if (shouldHide !== !!a._nightHidden) {
          a._nightHidden = shouldHide;
          if (a.group) a.group.visible = a._densityVisible && !shouldHide;
        }
      }
    }

    // --- Walkers ---
    for (const w of walkers) {
      if (!w.group || !w._densityVisible) continue;
      const g = w.group;
      const px = playerPos ? playerPos.x : null;
      const pz = playerPos ? playerPos.z : null;
      const distP = (px === null) ? 1e9 : Math.hypot(px - w.x, pz - w.z);

      // FOLLOW DOG: park golden trots after the player on foot, briefly.
      // (If the player drives away, the dog trots home.)
      if (w.follow && w.state === 'follow' && px === null) w.state = 'return';
      if (w.follow && px !== null) {
        if (w.state === 'follow') {
          w.followT += step;
          const dx = px - w.x, dz = pz - w.z, d = Math.hypot(dx, dz) || 1;
          if (d > FOLLOW_KEEP) {
            w.x += (dx / d) * FOLLOW_SPEED * step;
            w.z += (dz / d) * FOLLOW_SPEED * step;
            w.rotY = Math.atan2(dx, dz);
            w.pos = w.axis === 'z' ? w.z : w.x;
          }
          if (w.followT > FOLLOW_MAX || d > FOLLOW_RANGE + 6 || w.z < -292 || w.z > -238 || w.x < 150 || w.x > 200) {
            w.state = 'return';
          }
        } else if (w.state === 'return') {
          const hx = Math.max(158, Math.min(192, w.x)), hz = -265;
          const dx = hx - w.x, dz = hz - w.z, d = Math.hypot(dx, dz);
          if (d < 0.6) {
            w.state = 'walk';
            w.pos = w.x; w.dir = w.x > 175 ? -1 : 1;
          } else {
            w.x += (dx / d) * 1.2 * step;
            w.z += (dz / d) * 1.2 * step;
            w.rotY = Math.atan2(dx, dz);
            w.pos = w.x;
          }
        } else if (w.state === 'walk' && distP < FOLLOW_RANGE && w.z > -292 && w.z < -238 && w.x > 150 && w.x < 200) {
          w.state = 'follow';
          w.followT = 0;
        }
      }

      // WALK / PAUSE (sniff) cycle.
      if (w.state === 'walk') {
        w.nextPause -= step;
        if (w.nextPause <= 0) {
          w.state = 'pause';
          w.pauseT = 2 + Math.random() * 3;
          // R14 W3: stray dogs sometimes eat scraps during a pause.
          w.eatT = (w.eatAction && Math.random() < 0.35) ? 2.67 : 0;
        } else {
          w.pos += w.dir * w.speed * step;
          if (w.pos > w.to) { w.pos = w.to; w.dir = -1; }
          if (w.pos < w.from) { w.pos = w.from; w.dir = 1; }
          // Forest walkers are exempt: their trails (z 326..404) run
          // south of the sea strip (z 165..225) on dry land — the clamp
          // would otherwise yank them back to the beach.
          if (!w.forest && w.axis === 'z' && Math.abs(w.baseFixed) > 5.7 && w.pos > WATER_Z) { w.pos = WATER_Z; w.dir = -1; }
          w.rotY = w.axis === 'z' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        }
      } else if (w.state === 'pause') {
        w.pauseT -= step;
        if (w.eatT > 0) w.eatT -= step;
        if (w.pauseT <= 0) { w.state = 'walk'; w.nextPause = 8 + Math.random() * 12; w.eatT = 0; }
      }

      // Player separation: pause + sidestep, never block.
      if (w.state === 'walk' && distP < PLAYER_NEAR) {
        w.state = 'pause';
        w.pauseT = 1.5;
        if (w.axis === 'z') w._shift = (px - w.x) >= 0 ? -SIDESTEP : SIDESTEP;
        else w._shift = (pz - w.z) >= 0 ? -SIDESTEP : SIDESTEP;
      } else if (distP > PLAYER_CLEAR) {
        w._shift = 0;
      }

      // Place the group.
      const fixed = w.baseFixed + w._shift;
      if (w.state !== 'follow' && w.state !== 'return') {
        w.x = w.axis === 'z' ? fixed : w.pos;
        w.z = w.axis === 'z' ? w.pos : fixed;
      }
      g.position.set(w.x, w.y || 0, w.z);
      g.rotation.y = w.rotY;

      // Clip: Walk while moving (cadence-matched), Idle while paused,
      // Eating while a stray eats scraps (R14 W3).
      if (w.mixer) {
        const moving = (w.state === 'walk' || w.state === 'follow' || w.state === 'return');
        const want = moving ? 'walk' : (w.eatT > 0 && w.eatAction ? 'eat' : 'idle');
        if (w._clip !== want) {
          const prev = w._clip === 'walk' ? w.walkAction : w._clip === 'eat' ? w.eatAction : w.idleAction;
          w._clip = want;
          const to = want === 'walk' ? w.walkAction : want === 'eat' ? w.eatAction : w.idleAction;
          try {
            if (prev && prev !== to) prev.fadeOut(0.2);
            if (to) {
              if (want === 'walk') to.timeScale = Math.min(1.8, Math.max(0.6, (w.state === 'follow' || w.state === 'return' ? FOLLOW_SPEED : w.speed) / (w.natural || 0.6)));
              to.reset().fadeIn(0.2).play();
            }
          } catch (e) { /* a missing clip never breaks the frame */ }
        }
        w.mixer.update(step);
      }
    }

    // --- Sitters: slow head-turn (whole-body yaw sway) ---
    for (const a of animals) {
      if (a.mode !== 'sit' || !a.group || !a._densityVisible) continue;
      a.group.rotation.y = (a.rotY || 0) + 0.22 * Math.sin(elapsed * 0.25 + a.phase);
    }

    // --- Perched birds: peck (ground) or slow yaw drift (lamp) ---
    for (const a of animals) {
      if (a.mode !== 'perch' || !a.group || !a._densityVisible) continue;
      if (a.peck) {
        a.group.rotation.x = 0.30 * Math.max(0, Math.sin(elapsed * 1.8 + a.phase));
      } else {
        a.group.rotation.y = (a.rotY || 0) + 0.35 * Math.sin(elapsed * 0.12 + a.phase);
      }
    }

    // --- Soaring hawks: wide slow circles, banked into the turn ---
    for (const h of hawks) {
      if (!h.group || !h._densityVisible || h._nightHidden) continue;
      h.angle += h.ang * step;
      h.x = h.cx + h.r * Math.cos(h.angle);
      h.z = h.cz + h.r * Math.sin(h.angle);
      h.y = h.alt + 2 * Math.sin(elapsed * 0.3 + h.phase);
      h.rotY = Math.atan2(-Math.sin(h.angle), Math.cos(h.angle));
      h.group.position.set(h.x, h.y, h.z);
      h.group.rotation.set(0, h.rotY, 0.25);
    }

    // --- Flocks: circling + wing flap ---
    // R26 W26B: GLB birds flap with the real Fly clip (gulls alternate
    // Fly/Glide like the Vinish flyers); procedural fallback birds flap
    // their wing pivots. Mixers step at half rate, staggered by bird
    // (dt doubled) — 24 skinned birds never all update in one frame,
    // and at flock distance 30 Hz flap is indistinguishable.
    flockFrame++;
    for (const b of flockBirds) {
      if (!b.group || !b._densityVisible || b._nightHidden) continue;
      b.angle += b.angSpeed * step;
      b.x = b.cx + b.r * Math.cos(b.angle);
      b.z = b.cz + b.r * Math.sin(b.angle);
      b.y = b.alt + 1.5 * Math.sin(elapsed * 0.5 + b.phase);
      b.rotY = Math.atan2(-Math.sin(b.angle), Math.cos(b.angle));
      b.group.position.set(b.x, b.y, b.z);
      b.group.rotation.set(0, b.rotY, 0.2);
      const f = b.flapAmp * Math.sin(elapsed * b.flapFreq * Math.PI * 2 + b.phase);
      if (b.wingL) b.wingL.rotation.z = f;
      if (b.wingR) b.wingR.rotation.z = f;
      if (b.mixer) {
        if (b.glide && b.glideAction && b.flyAction) {
          b.flyT -= step;
          if (b.flyT <= 0) {
            const want = b._clip;
            if (want === 'fly') { b._clip = 'glide'; b.flyT = 3 + Math.random() * 2; }
            else { b._clip = 'fly'; b.flyT = 5 + Math.random() * 3; }
            try {
              const from = want === 'fly' ? b.flyAction : b.glideAction;
              const to = b._clip === 'fly' ? b.flyAction : b.glideAction;
              if (from) from.fadeOut(0.3);
              if (to) to.reset().fadeIn(0.3).play();
            } catch (e) { /* a missing clip never breaks the frame */ }
          }
        }
        if (((flockFrame + (b.flockSeq || 0)) & 1) === 0) b.mixer.update(step * 2);
      }
    }

    // --- Flying GLB birds (R14 W3): wide circles, real Fly-clip flap;
    // gulls alternate flap (Fly) and glide (Glide), pigeons flap on.
    for (const f of flyers) {
      if (!f.group || !f._densityVisible || f._nightHidden) continue;
      f.angle += f.ang * step;
      f.x = f.cx + f.r * Math.cos(f.angle);
      f.z = f.cz + f.r * Math.sin(f.angle);
      f.y = f.alt + 1.5 * Math.sin(elapsed * 0.5 + f.phase);
      f.rotY = Math.atan2(-Math.sin(f.angle), Math.cos(f.angle));
      f.group.position.set(f.x, f.y, f.z);
      f.group.rotation.set(0, f.rotY, 0.2);
      if (f.mixer) {
        if (f.glide && f.glideAction && f.flyAction) {
          f.flyT -= step;
          const want = f._clip;
          if (f.flyT <= 0) {
            if (want === 'fly') { f._clip = 'glide'; f.flyT = 3 + Math.random() * 2; }
            else { f._clip = 'fly'; f.flyT = 5 + Math.random() * 3; }
            try {
              const from = want === 'fly' ? f.flyAction : f.glideAction;
              const to = f._clip === 'fly' ? f.flyAction : f.glideAction;
              if (from) from.fadeOut(0.3);
              if (to) to.reset().fadeIn(0.3).play();
            } catch (e) { /* a missing clip never breaks the frame */ }
          }
        }
        f.mixer.update(step);
      }
    }

    // --- Fish (R14 W3): slow surface circles, tail wiggling (Swim).
    for (const f of fishes) {
      if (!f.group || !f._densityVisible) continue;
      f.angle += f.ang * step;
      f.x = f.cx + f.r * Math.cos(f.angle);
      f.z = f.cz + f.r * Math.sin(f.angle);
      f.y = f.depth + 0.03 * Math.sin(elapsed * 0.8 + f.phase);
      f.rotY = Math.atan2(-Math.sin(f.angle), Math.cos(f.angle));
      f.group.position.set(f.x, f.y, f.z);
      f.group.rotation.set(0, f.rotY, 0);
      if (f.mixer) f.mixer.update(step);
    }

    // --- Sea creatures (ROUND 14 W10): slow surface circles, node
    // swim (Swim / Pulse). Same shape as the fish loop; the whale's
    // back, the dolphin's dorsal fin and the turtle's shell break the
    // surface as they cruise, so they read as swimming, not floating.
    // ROUND 14 (W12): the event timer — dolphin Leap / whale Blow on
    // a natural 25–60 s randomised timer per creature (staggered, so
    // they never all fire at once). The event clip crossfades in for
    // its own duration, then the swim loop fades back; the whale's
    // blow also spawns the spout particle puff at the surface.
    for (const c of seaCreatures) {
      if (!c.group || !c._densityVisible) continue;
      c.angle += c.ang * step;
      c.x = c.cx + c.r * Math.cos(c.angle);
      c.z = c.cz + c.r * Math.sin(c.angle);
      c.y = c.depth + 0.03 * Math.sin(elapsed * 0.8 + c.phase);
      c.rotY = Math.atan2(-Math.sin(c.angle), Math.cos(c.angle));
      c.group.position.set(c.x, c.y, c.z);
      c.group.rotation.set(0, c.rotY, 0);
      if (c.eventAction && c.mixer) {
        if (c.eventT >= 0) {
          c.eventT += step;
          if (c.eventT >= c.eventDur) {
            try {
              c.eventAction.fadeOut(0.3);
              if (c.swimAction) c.swimAction.reset().fadeIn(0.3).play();
            } catch (e) { /* a missing clip never breaks the frame */ }
            c.eventT = -1;
            c.eventNext = elapsed + 25 + Math.random() * 35;
          }
        } else if (elapsed >= c.eventNext) {
          try {
            if (c.swimAction) c.swimAction.fadeOut(0.3);
            c.eventAction.reset().fadeIn(0.3).play();
          } catch (e) { /* a missing clip never breaks the frame */ }
          c.eventT = 0;
          if (c.model === 'whale') spawnSpout(c);
        }
      }
      if (c.mixer) c.mixer.update(step);
    }

    // --- Whale-blow spout puffs (ROUND 14 W12): staggered starts,
    // rise 2.2 m and fade over 1.5 s, then back in the pool.
    for (const sp of spouts) {
      if (sp.t < 0 && sp.delay <= 0) continue;
      if (sp.delay > 0) { sp.delay -= step; continue; }
      sp.t += step;
      const k = sp.t / 1.5;
      if (k >= 1) {
        sp.t = -1;
        sp.sprite.visible = false;
        sp.mat.opacity = 0;
        continue;
      }
      sp.sprite.visible = true;
      sp.sprite.position.set(sp.x, sp.y + k * 2.2, sp.z);
      sp.sprite.scale.setScalar(0.8 + k * 2.2);
      sp.mat.opacity = 0.85 * (1 - k);
    }
  }

  liveAnimals = animals;
  preloadAll();
  for (const a of animals) applyDensity(a);

  // ROUND 14 (W12): force-fire a sea event (harness / CDP probe) —
  // the creature's next event becomes NOW, so the probe does not
  // have to wait 25–60 s for a natural timer. Returns false when the
  // model has no event clip (only dolphin + whale do) or is not placed.
  function triggerSeaEvent(model) {
    const c = seaCreatures.find((s) => s.model === model);
    if (!c || !c.eventAction) return false;
    c.eventNext = simElapsed;
    if (c.eventT >= 0) return true; // already playing — stays playing
    return true;
  }
  function getSeaEventState() {
    return seaCreatures.map((c) => ({
      model: c.model,
      eventClip: c.eventClip,
      hasEventAction: !!c.eventAction,
      eventDur: c.eventDur,
      eventNext: c.eventNext,
      eventActive: c.eventT >= 0,
      visible: !!c._densityVisible,
    }));
  }
  function getSpoutState() {
    return {
      pool: spouts.length,
      visible: spouts.filter((s) => s.sprite.visible).length,
      active: spouts.filter((s) => s.t >= 0 || s.delay > 0).length,
    };
  }

  return {
    animals, walkers, hawks, flocks, flockBirds, flyers, fishes, seaCreatures,
    setDensity, setPlayerPosition, update,
    getDensity: () => densityLevel,
    getLoadStatus: getAnimalLoadStatus,
    spouts, spawnSpout, triggerSeaEvent, getSeaEventState, getSpoutState,
  };
}
