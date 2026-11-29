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
// Look (unchanged from world.js): sphere heads with painted faces via
// ctx.tex.npcFaceTexture (male / female / elder), hair variants
// (short / cap / long / bun), open-jacket variants, varied trousers and
// shirts, blob contact shadows via ctx.makeBlobShadow. NPCs stay as
// separate animated meshes/groups — NOTHING here goes in a merge bucket.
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
  ['x', 10, 100, 160],    // mall forecourt
  ['z', -24, -178, -112], // village path
  // 11 more walkers so the streets feel full (23 walking total).
  ['z', -6.5, -150, 150], ['z', 6.5, -150, 150],
  ['x', -6.5, -150, 150], ['x', 6.5, -150, 150],
  ['z', -140, -28, 28], ['z', -110, -28, 28], // bazaar
  ['x', 118, -50, 50], ['x', 106, -50, 50],   // beach
  ['x', 18, 100, 160],                          // mall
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
  // mall forecourt (2), village paths (3).
  ['z', -125, -28, 28], ['z', -140, -28, 28], // bazaar
  ['x', 112, -50, 50], ['x', 106, -50, 50],   // beach
  ['x', 10, 100, 160], ['x', 18, 100, 160],   // mall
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

export function buildPeople(ctx) {
  const THREE = ctx.THREE;
  const { rand, pick, boxGeo, group } = ctx;
  const npcFaceTexture = ctx.tex.npcFaceTexture;
  const makeBlobShadow = ctx.makeBlobShadow;

  // --- Shared materials + geometries (one set for all 28 NPCs) ---
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b];
  const npcSkinMats = npcSkinColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const npcPantsMats = [0x2c3e50, 0x3a2c22, 0x1a2a3a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const npcJacketMats = [0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHairMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const npcHairGreyMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.9 });
  const npcShirtMats = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6,
    0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHeadGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const npcFaceGeo = new THREE.SphereGeometry(
    0.147, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62);
  const npcHairCapGeo = new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const npcBunGeo = new THREE.SphereGeometry(0.07, 8, 6);

  const npcs = [];

  // --- One NPC, exactly as world.js built them ---
  function makeNPC(shirtMat) {
    const npc = new THREE.Group();
    const variant = pick(['male', 'male', 'female', 'elder']);
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinMat = npcSkinMats[skinIdx];
    const pantsMat = pick(npcPantsMats);
    const torso = new THREE.Mesh(boxGeo, shirtMat);
    torso.scale.set(0.5, 0.62, 0.28); torso.position.y = 1.06; torso.castShadow = true;
    npc.add(torso);
    // Open-jacket variant: two front panels over the shirt.
    if (Math.random() < 0.4) {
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
    const faceMat = new THREE.MeshStandardMaterial({
      map: npcFaceTexture(variant, npcSkinColors[skinIdx]), roughness: 0.8,
    });
    const face = new THREE.Mesh(npcFaceGeo, faceMat);
    face.scale.y = 1.1; face.position.y = 1.55;
    npc.add(face);
    // Hair variants: short cap / cap with brim / long / bun.
    const hairStyle = pick(['short', 'short', 'cap', 'long', 'bun']);
    const hairMat = variant === 'elder' ? npcHairGreyMat : npcHairMat;
    const cap = new THREE.Mesh(npcHairCapGeo, hairMat);
    cap.scale.y = 1.1; cap.position.y = 1.55;
    npc.add(cap);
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
    const armL = limb(0.13, 0.58, 0.15, shirtMat, -0.32, 1.32);
    const armR = limb(0.13, 0.58, 0.15, shirtMat, 0.32, 1.32);
    // Blob contact shadow grounds the NPC even off the shadow map.
    npc.add(makeBlobShadow(0.45, 0.45, 0.9));
    return { group: npc, legL, legR, armL, armR, head, phase: rand(0, Math.PI * 2) };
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
          const stepper = !a._shiftPeer ? a : (!b._shiftPeer ? b : a);
          const other = stepper === a ? b : a;
          if (!stepper._shiftPeer || stepper._shiftPeer === 'player') {
            const side = stepper.lane >= 0 ? -PASS_SHIFT : PASS_SHIFT;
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
