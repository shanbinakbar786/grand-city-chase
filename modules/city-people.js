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
// NPCs (45 total — DENSITY, CITY-PLAN.md §9: the 28-NPC count is the
// floor; 17 more walkers were added so every district and the outer
// avenue stretches have people in them, not just the centre avenues):
//   40 walking — NS avenue sidewalks x = ±6.5 (incl. outer stretches
//     z ±100..190), EW avenue sidewalks z = ±6.5 (incl. outer stretches
//     x ±100..190), bazaar street, beach boardwalk, mall forecourt,
//     village paths (same from/to ranges as world.js, plus the outer
//     stretches, which are the same sidewalks extended to the edges).
//    2 chatting pairs — downtown (-20, 40) and bazaar (-135, -20).
//    1 sitting — downtown bench (-9, 30), facing the road.
// Look (round 2 — owner: "must look like REAL humans, not clones"):
// sphere heads with painted faces via a LOCAL 6-variant painter
// (paintNpcFace: male / beard / moustache / female / elder + per-face
// jitter in eye size, brow angle, blush, freckles), 5 skin tones,
// 5 hair colours, 8 hair styles, 6 jacket / 5 trouser / 10 shirt
// colours, heights 0.93..1.07, shoes, blob contact shadows via
// ctx.makeBlobShadow. NPCs stay as separate animated meshes/groups —
// NOTHING here goes in a merge bucket.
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

// Lateral lane offsets (m) off a path centre. The sidewalk is 3 m wide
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
  // NS avenue sidewalks (x = ±6.5).
  ['z', -6.5, -170, 170], ['z', 6.5, -170, 170],
  ['z', -6.5, -160, 160], ['z', 6.5, -160, 160],
  // EW avenue sidewalks (z = ±6.5).
  ['x', -6.5, -170, 170], ['x', 6.5, -170, 170],
  ['x', -6.5, -160, 160], ['x', 6.5, -160, 160],
  // One each: bazaar street, beach boardwalk, mall forecourt, village path.
  ['z', -125, -28, 28],   // bazaar street
  ['x', 112, -50, 50],    // beach boardwalk
  ['x', 10, 100, 122],    // mall forecourt, WEST of the mall link road
  ['z', -24, -178, -112], // village path
  // 11 more walkers so the streets feel full (23 walking total).
  ['z', -6.5, -150, 150], ['z', 6.5, -150, 150],
  ['x', -6.5, -150, 150], ['x', 6.5, -150, 150],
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
  // NS avenue outer stretches (x = ±6.5, z ±100..190).
  ['z', -6.5, -190, -100], ['z', 6.5, 100, 190],
  ['z', -6.5, 100, 190], ['z', 6.5, -190, -100],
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
  g.fillStyle = 'rgba(0,0,0,0.15)';
  g.beginPath(); g.ellipse(64, 118, 16, 6, 0, 0, Math.PI * 2); g.fill();
  // Hair fringe + side strands (female).
  g.fillStyle = hairCol;
  g.fillRect(0, 0, 128, female ? 20 : 14);
  if (female) { g.fillRect(0, 0, 8, 60); g.fillRect(120, 0, 8, 60); }
  // Freckles (about a third of NPCs).
  if (Math.random() < 0.3) {
    g.fillStyle = 'rgba(120,60,20,0.35)';
    for (let i = 0; i < 10; i++) {
      g.fillRect(38 + Math.random() * 16, 78 + Math.random() * 8, 1.6, 1.6);
      g.fillRect(74 + Math.random() * 16, 78 + Math.random() * 8, 1.6, 1.6);
    }
  }
  // Blush (female, some males faintly).
  g.fillStyle = female ? 'rgba(255,120,150,0.4)' : 'rgba(255,120,120,0.10)';
  g.beginPath(); g.ellipse(30, 88, 11, 7, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(98, 88, 11, 7, 0, 0, Math.PI * 2); g.fill();
  // Eyes — white, brown iris, pupil, glint; brows with jittered angle.
  for (const s of [-1, 1]) {
    const ex = 64 + s * 23, ey = 54;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ex, ey, eyeR + 1, eyeR - 1, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3a1a';
    g.beginPath(); g.arc(ex, ey, eyeR * 0.55, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a12';
    g.beginPath(); g.arc(ex, ey, eyeR * 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 1.5, ey - 1.5, 1.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = female ? 2.5 : 3;
    g.beginPath();
    g.moveTo(ex - 9, ey - 12 + browTilt);
    g.quadraticCurveTo(ex, ey - 16, ex + 9, ey - 11 - browTilt);
    g.stroke();
    if (female) { // lashes
      g.lineWidth = 1.8;
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(ex + i * 5, ey - 7);
        g.lineTo(ex + i * 6.5, ey - 12);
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
  // Nose.
  g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(64, 62); g.lineTo(62, 75); g.stroke();
  // Beard: dark shape around the jaw and mouth (not over the lips).
  if (beard) {
    g.fillStyle = 'rgba(26,26,26,0.85)';
    g.beginPath(); g.ellipse(64, 104, 22, 14, 0, 0, Math.PI); g.fill();
    g.fillRect(42, 92, 44, 6);
  }
  // Moustache.
  if (moustache) {
    g.fillStyle = elder ? '#dddddd' : '#1a1a1a';
    g.beginPath(); g.ellipse(64, 92, 13, 4, 0, 0, Math.PI * 2); g.fill();
  }
  // Mouth.
  if (female) {
    g.fillStyle = '#e85f8a';
    g.beginPath(); g.ellipse(64, 101, 10, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c23a68';
    g.beginPath(); g.ellipse(64, 101, 8, 2, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = '#7a2a20';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(56, 100); g.quadraticCurveTo(64, 103, 72, 100); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildPeople(ctx) {
  const THREE = ctx.THREE;
  const { rand, pick, boxGeo, group } = ctx;
  const makeBlobShadow = ctx.makeBlobShadow;

  // --- Shared materials + geometries (one set for all 45 NPCs) ---
  // VARIETY (owner round 2): 5 skin tones, 5 hair colours, 6 jacket
  // colours, 5 trouser colours, 10 shirt colours, 6 face variants,
  // 8 hair styles and per-NPC heights — so the crowd does not read as
  // clones. Only the face material stays per-NPC (its texture is painted
  // per NPC); everything else is shared.
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226];
  const npcSkinMats = npcSkinColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const npcPantsMats = [0x2c3e50, 0x3a2c22, 0x1a2a3a, 0x4a4a55, 0x2a1f1a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const npcJacketMats = [0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a, 0x5a3a1a, 0x24382e].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHairMats = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const npcHairGreyMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.9 });
  const npcShoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
  const npcShirtMats = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6,
    0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHeadGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const npcFaceGeo = new THREE.SphereGeometry(
    0.147, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62);
  const npcHairCapGeo = new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const npcBunGeo = new THREE.SphereGeometry(0.07, 8, 6);

  const npcs = [];

  // --- One NPC, exactly as world.js built them (plus variety + shoes) ---
  function makeNPC(shirtMat) {
    const npc = new THREE.Group();
    const variant = pick(['male', 'male', 'beard', 'female', 'female', 'elder', 'moustache']);
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinMat = npcSkinMats[skinIdx];
    const pantsMat = pick(npcPantsMats);
    const torso = new THREE.Mesh(boxGeo, shirtMat);
    torso.scale.set(0.5, 0.62, 0.28); torso.position.y = 1.06; torso.castShadow = true;
    npc.add(torso);
    // Open-jacket variant: two front panels over the shirt.
    if (Math.random() < 0.5) {
      const jm = pick(npcJacketMats);
      for (const s of [-1, 1]) {
        const panel = new THREE.Mesh(boxGeo, jm);
        panel.scale.set(0.14, 0.5, 0.03);
        panel.position.set(s * 0.15, 1.08, 0.15);
        npc.add(panel);
      }
    }
    // Sphere head + curved face plate (painted face, same skin tone).
    const head = new THREE.Mesh(npcHeadGeo, skinMat);
    head.scale.y = 1.1; head.position.y = 1.55; head.castShadow = true;
    npc.add(head);
    // Per-NPC face material: each face texture is painted per NPC, so the
    // material cannot be shared — everything else on the NPC is shared.
    // Six local variants (see paintNpcFace) instead of the shared three,
    // so the crowd does not read as clones.
    const faceMat = new THREE.MeshStandardMaterial({
      map: paintNpcFace(THREE, variant, npcSkinColors[skinIdx]), roughness: 0.8,
    });
    const face = new THREE.Mesh(npcFaceGeo, faceMat);
    face.scale.y = 1.1; face.position.y = 1.55;
    npc.add(face);
    // Hair variants: short cap / cap with brim / long / bun / side-part
    // sweep / curly bumps / bald (male/elder only — a bald female falls
    // back to a bun).
    let hairStyle = pick(['short', 'short', 'cap', 'long', 'bun', 'sidepart', 'curly', 'bald']);
    if (hairStyle === 'bald' && variant === 'female') hairStyle = 'bun';
    const hairMat = variant === 'elder' ? npcHairGreyMat : pick(npcHairMats);
    if (hairStyle !== 'bald') {
      const cap = new THREE.Mesh(npcHairCapGeo, hairMat);
      cap.scale.y = 1.1; cap.position.y = 1.55;
      npc.add(cap);
    }
    if (hairStyle === 'cap') {
      const brim = new THREE.Mesh(boxGeo, hairMat);
      brim.scale.set(0.3, 0.04, 0.18); brim.position.set(0, 1.68, 0.14);
      npc.add(brim);
    } else if (hairStyle === 'long') {
      const back = new THREE.Mesh(boxGeo, hairMat);
      back.scale.set(0.3, 0.5, 0.08); back.position.set(0, 1.3, -0.15);
      npc.add(back);
    } else if (hairStyle === 'bun') {
      const bun = new THREE.Mesh(npcBunGeo, hairMat);
      bun.position.set(0, 1.74, -0.1);
      npc.add(bun);
    } else if (hairStyle === 'sidepart') {
      const sweep = new THREE.Mesh(boxGeo, hairMat);
      sweep.scale.set(0.2, 0.05, 0.16); sweep.position.set(0.06, 1.7, 0.06);
      npc.add(sweep);
    } else if (hairStyle === 'curly') {
      for (const s of [-1, 1]) {
        const curl = new THREE.Mesh(boxGeo, hairMat);
        curl.scale.set(0.12, 0.08, 0.12); curl.position.set(s * 0.07, 1.72, 0.02);
        npc.add(curl);
      }
    } else if (hairStyle === 'bald') {
      // Side hair only, above the ears.
      for (const s of [-1, 1]) {
        const side = new THREE.Mesh(boxGeo, hairMat);
        side.scale.set(0.04, 0.1, 0.12); side.position.set(s * 0.14, 1.56, 0);
        npc.add(side);
      }
    }
    function limb(w, h, d, mat, px, py) {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d); m.position.y = -h / 2; m.castShadow = true;
      pivot.add(m);
      npc.add(pivot);
      return pivot;
    }
    const legL = limb(0.18, 0.75, 0.2, pantsMat, -0.13, 0.75);
    const legR = limb(0.18, 0.75, 0.2, pantsMat, 0.13, 0.75);
    // Shoes — the old NPCs' legs ended in bare trouser bottoms.
    for (const leg of [legL, legR]) {
      const shoe = new THREE.Mesh(boxGeo, npcShoeMat);
      shoe.scale.set(0.17, 0.08, 0.3);
      shoe.position.set(0, -0.72, 0.04);
      shoe.castShadow = true;
      leg.add(shoe);
    }
    const armL = limb(0.13, 0.58, 0.15, shirtMat, -0.32, 1.32);
    const armR = limb(0.13, 0.58, 0.15, shirtMat, 0.32, 1.32);
    // Blob contact shadow grounds the NPC even off the shadow map.
    npc.add(makeBlobShadow(0.45, 0.45, 0.9));
    // Heights: real crowds are not all the same height — 0.93..1.07 in
    // height (≈1.63..1.87 m on the 1.75 m base), shoulders 0.96..1.04.
    const heightScale = rand(0.93, 1.07);
    npc.scale.set(rand(0.96, 1.04), heightScale, rand(0.96, 1.04));
    return { group: npc, legL, legR, armL, armR, head, phase: rand(0, Math.PI * 2),
             variant, hairStyle, skinHex: npcSkinColors[skinIdx], heightScale };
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

  function addNPC(axis, pathFixed, from, to) {
    const npc = makeNPC(pick(npcShirtMats));
    const lane = nextLane(axis, pathFixed);
    const speed = rand(0.8, 1.5);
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

  for (const [axis, fixed, from, to] of WALKER_PATHS) addNPC(axis, fixed, from, to);

  // Chatting pairs — two NPCs standing face-to-face, idle sway.
  function addChatPair(x, z, alongX) {
    for (const s of [-1, 1]) {
      const npc = makeNPC(pick(npcShirtMats));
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
    const npc = makeNPC(pick(npcShirtMats));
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

  return { npcs, setPlayerPosition, separateNPCs };
}
