// ============================================================================
// Grand City Chase — city-animals.js (R13 W39 — DOGS, CATS, BIRDS)
// ----------------------------------------------------------------------------
// Every animal in the city: rigged GLB dogs + cats that walk the
// sidewalks, static GLB sitters (dog / cats / perched birds), a soaring
// hawk, and procedural flapping-bird flocks. Built to the same shape as
// city-people.js so the coordinator wires it the same way:
//
//   import { buildAnimals } from './city-animals.js';
//   const animalsResult = buildAnimals(ctx);          // in buildWorldChunks
//   animalsResult.update(step, elapsed, darkness);    // in world.update
//   world.setAnimalDensity(level);                    // quality wiring
//   (player pos reaches the animals through world.setPlayerPosition,
//    which the coordinator forwards to animalsResult.setPlayerPosition)
//
// ANIMALS (all GLBs forward +Z, feet on y=0 unless noted; verified in
// the R13 W39 harness — see r13-w39-notes.md for the manifest):
//   Rigged walkers (skinned, Walk + Idle clips, envelope-weighted in
//   Blender from Mint CC0 / 3dassets.dev CC0 sources):
//     dog-golden    6,222 tris — pet dog (golden retriever)
//     dog-shepherd  6,193 tris — street / guard dog (german shepherd)
//     dog-dachshund 6,354 tris — small long dog
//     cat-ginger    3,840 tris — walking cat (ginger tabby)
//     cat-grey      3,840 tris — walking cat (grey tabby)
//     cat-kitten    3,840 tris — walking kitten
//   Static (single mesh, decimated once):
//     dog-labrador-sit 6,310 tris — sitting black labrador
//     cat-tabby-sit    6,252 tris — sitting orange tabby (green eyes)
//     cat-black-sit    6,387 tris — sitting black cat (yellow eyes)
//     bird-pigeon 2,389 tris — perched / pecking pigeon
//     bird-gull   2,258 tris — perched / standing gull
//     bird-crow   2,351 tris — perched / pecking crow
//     bird-hawk   2,839 tris — soaring hawk (CENTRED, no ground)
//   Procedural (built here, vertex-coloured, 3 meshes per bird):
//     flock birds — pigeon-grey / gull-white flapping birds.
//
// BEHAVIOUR (same robustness rules as the NPCs):
//   - Walkers stay ON sidewalks / park paths / boardwalk / bazaar street
//     — they never cross a road and never stand in one. Their path lines
//     are the NPC sidewalk lines (city-people.js), so they are clear of
//     traffic by construction; the R13 W39 harness probes every spawn
//     point against world.colliders.
//   - A walker that finds the player within 1.0 m pauses and sidesteps
//     0.5 m (same as NPC separation) — animals never block the player.
//   - Walkers never enter the sea (same z>160 clamp as the NPCs).
//   - Walkers pause now and then (sniff / look around: Idle clip, tail
//     wag, head look) instead of marching forever.
//   - ONE park dog (the golden on the park EW path) follows the player
//     on foot briefly (<= 20 s, within the park, never onto a road) and
//     then trots back to its path. It is a follower, not a blocker: it
//     keeps 2.5 m from the player and never collides.
//   - Birds fly ABOVE everything (18-55 m) — they can never collide with
//     the player or a vehicle. At night most flocks + the hawks roost
//     (hidden); perched birds and sitters stay.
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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Model manifest: file, tris, natural stride speed (m/s at 1.0x
// timeScale), kind. Natural speeds are the harness-measured values
// (foot-excursion method, check-r13-w39-animals.mjs) — the walk clip
// is 1 s, so speed = 2 x step length per cycle; a walker driven at
// its natural speed plants its feet instead of gliding (same rule as
// the NPCs, city-people.js NPC_WALK_NATURAL).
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
});

// --- Counts per quality tier (animals visible at that tier) ---
//   Low:    3 dogs, 2 walk cats, 1 sit cat, 0 sit dog, 2 perched, 0 hawks, 1 flock x 5
//   Medium: 5 dogs, 4 walk cats, 2 sit cats, 1 sit dog, 4 perched, 1 hawk, 2 flocks x 6
//   High:   8 dogs, 4 walk cats, 3 sit cats, 1 sit dog, 5 perched, 2 hawks, 3 flocks x 6
export const ANIMAL_TIER_COUNTS = Object.freeze({
  0: { dogs: 3, walkCats: 2, sitCats: 1, sitDogs: 0, perched: 2, hawks: 0, flocks: 1, flockBirds: 5 },
  1: { dogs: 5, walkCats: 4, sitCats: 2, sitDogs: 1, perched: 4, hawks: 1, flocks: 2, flockBirds: 6 },
  2: { dogs: 8, walkCats: 4, sitCats: 3, sitDogs: 1, perched: 5, hawks: 2, flocks: 3, flockBirds: 6 },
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
];
const CAT_PATHS = [
  ['z', 6.5, -40, 40, 'cat-ginger', 0, false],       // downtown NS east
  ['z', -122, -28, 28, 'cat-grey', 1, false],        // bazaar street (east sub-lane)
  ['z', 24, -178, -112, 'cat-kitten', 0, false],     // village path
  ['x', 18, 100, 122, 'cat-ginger', 1, false],       // mall forecourt (clear of the link road x=130)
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
// Flocks: [centreX, centreZ, radius, altitude, colour, tier]
// Procedural birds — body merged (vertex-coloured) + 2 wing pivots.
const FLOCKS = [
  [175, -265, 22, 24, 0x5a5a66, 0], // park pigeons
  [0, 150, 28, 20, 0xe8e8e8, 1],    // beach gulls
  [0, 0, 32, 34, 0x5a5a66, 2],      // downtown pigeons
];

// --- Lazy GLB loading (fleet pattern: one loader, one cache entry) ---
// Cache value: { scene, animations } — GLTFLoader puts the clips on
// the gltf object, not on the scene, so both are kept.
const _loader = new GLTFLoader();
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
  function spawnGLB(model, x, y, z, rotY) {
    const cached = _cache.get(model);
    if (!cached || !cached.scene) return null;
    const entry = ANIMAL_GLB_MAP[model];
    let g;
    try {
      g = entry.walk ? cloneSkinned(cached.scene) : cached.scene.clone();
    } catch (e) { return null; }
    g.position.set(x, y, z);
    g.rotation.set(0, rotY, 0);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    group.add(g);
    return g;
  }
  // Attach Walk (+Idle) to a rigged walker clone; returns the mixer set.
  function attachWalk(g, model) {
    const entry = ANIMAL_GLB_MAP[model];
    const cached = _cache.get(model);
    const clips = (cached && cached.animations) || [];
    let mixer = null, walk = null, idle = null;
    try {
      mixer = new THREE.AnimationMixer(g);
      for (const c of clips) {
        if (c.name === 'Walk') walk = mixer.clipAction(c);
        if (c.name === 'Idle') idle = mixer.clipAction(c);
      }
      if (walk) walk.play();
    } catch (e) { mixer = null; walk = null; idle = null; }
    return { mixer, walk, idle, natural: entry.natural || 0.6 };
  }
  // Place every record that uses `model` once its GLB has arrived.
  function placeModel(model) {
    for (const a of animals) {
      if (a.model !== model || a.group) continue;
      const g = spawnGLB(model, a.x, a.y, a.z, a.rotY || 0);
      if (!g) continue;
      a.group = g;
      if (a.mode === 'walk') {
        const att = attachWalk(g, model);
        a.mixer = att.mixer; a.walkAction = att.walk; a.idleAction = att.idle;
        a.natural = att.natural;
        if (a.mixer) a.mixer._animal = a;
        if (a.walkAction) a.walkAction.timeScale = Math.min(1.8, Math.max(0.6, a.speed / (a.natural || 0.6)));
        const b = blob(a.kind === 'dog' ? 0.45 : 0.3);
        if (b) g.add(b);
      } else if (a.mode === 'sit') {
        const b = blob(a.kind === 'dog' ? 0.4 : 0.25);
        if (b) g.add(b);
      }
      applyDensity(a);
    }
  }
  // Kick off background loads for every model we use.
  function preloadAll() {
    for (const k of Object.keys(ANIMAL_GLB_MAP)) {
      loadAnimalGLB(k, base).then(() => { try { placeModel(k); } catch (e) { /* never break boot */ } });
    }
  }

  // --- Walkers (dogs + walking cats) ---
  function addWalker(kind, path) {
    const [axis, fixed, from, to, model, tier, follow] = path;
    const lane = [-0.5, 0, 0.5][walkers.length % 3];
    const speed = kind === 'dog'
      ? (model === 'dog-dachshund' ? 0.7 + rand() * 0.2 : 0.9 + rand() * 0.3)
      : (model === 'cat-kitten' ? 0.4 + rand() * 0.15 : 0.6 + rand() * 0.25);
    const rec = {
      kind, model, tier, mode: 'walk', axis,
      baseFixed: fixed + lane, lane,
      from, to, speed, dir: rand() < 0.5 ? 1 : -1,
      pos: from + rand() * (to - from),
      phase: rand() * Math.PI * 2,
      group: null, mixer: null, walkAction: null, idleAction: null,
      natural: (ANIMAL_GLB_MAP[model] && ANIMAL_GLB_MAP[model].natural) || 0.6,
      state: 'walk', pauseT: 0, nextPause: 8 + rand() * 12,
      follow: !!follow, followT: 0,
      _shift: 0, _clip: null,
      x: 0, y: 0, z: 0, rotY: 0,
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
  for (const [cx, cz, r, alt, colour, tier] of FLOCKS) {
    const flock = { cx, cz, r, alt, colour, tier, birds: [] };
    const count = ANIMAL_TIER_COUNTS[2].flockBirds;
    for (let i = 0; i < count; i++) {
      const b = makeFlockBird(colour);
      const rec = {
        kind: 'bird', model: null, tier, mode: 'flock',
        group: b.group, wingL: b.wingL, wingR: b.wingR,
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

  // --- Density (quality tiers) + night roosting ---
  function nightOk(a) {
    if (a.mode === 'hawk') return false;                 // hawks roost
    if (a.mode === 'flock') return a.tier === 0 && a.flockIndex < 3; // 3 park birds only
    return true;
  }
  function applyDensity(a) {
    let vis = a.tier <= densityLevel;
    // Flock birds are capped per flock by the tier table (Low: 5, else 6).
    if (a.mode === 'flock') vis = vis && a.flockIndex < ANIMAL_TIER_COUNTS[densityLevel].flockBirds;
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
  function update(step, elapsed, darkness = 0) {
    if (!step || step <= 0) step = 0.016;
    const night = darkness > 0.7;
    // Night roosting (with hysteresis: re-appear below 0.6).
    const nightNow = night || (darkness > 0.6 && animals._wasNight);
    animals._wasNight = night;
    for (const a of animals) {
      if (a.mode === 'hawk' || a.mode === 'flock') {
        const shouldHide = nightNow && !nightOk(a);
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
        } else {
          w.pos += w.dir * w.speed * step;
          if (w.pos > w.to) { w.pos = w.to; w.dir = -1; }
          if (w.pos < w.from) { w.pos = w.from; w.dir = 1; }
          if (w.axis === 'z' && Math.abs(w.baseFixed) > 5.7 && w.pos > WATER_Z) { w.pos = WATER_Z; w.dir = -1; }
          w.rotY = w.axis === 'z' ? (w.dir > 0 ? 0 : Math.PI) : (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        }
      } else if (w.state === 'pause') {
        w.pauseT -= step;
        if (w.pauseT <= 0) { w.state = 'walk'; w.nextPause = 8 + Math.random() * 12; }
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
      g.position.set(w.x, 0, w.z);
      g.rotation.y = w.rotY;

      // Clip: Walk while moving (cadence-matched), Idle while paused.
      if (w.mixer) {
        const want = (w.state === 'walk' || w.state === 'follow' || w.state === 'return') ? 'walk' : 'idle';
        if (w._clip !== want) {
          w._clip = want;
          const to = want === 'walk' ? w.walkAction : w.idleAction;
          const from = want === 'walk' ? w.idleAction : w.walkAction;
          try {
            if (from) from.fadeOut(0.2);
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
      b.wingL.rotation.z = f;
      b.wingR.rotation.z = f;
    }
  }

  liveAnimals = animals;
  preloadAll();
  for (const a of animals) applyDensity(a);

  return {
    animals, walkers, hawks, flocks, flockBirds,
    setDensity, setPlayerPosition, update,
    getDensity: () => densityLevel,
    getLoadStatus: getAnimalLoadStatus,
  };
}
