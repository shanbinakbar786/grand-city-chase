/**
 * Grand City Chase — POLICE TEAM (Round 14, W30)
 * =================================================
 * Owner order 3 Dec ~17:33 PKT: a police team of 6–7 people — ONE
 * officer in charge + the rest constables — at the police station.
 *
 * THE STATION ALREADY EXISTS (Round 13, W3 — city-civic.js, NOT rebuilt
 * here): Police Station (-65,55), 20 x 14 m, door faces north (-z) onto
 * the forecourt plaza (z 40..48). This module EXTENDS it with the team
 * only. Station facts (from city-civic.js POLICE_STATION /
 * POLICE_NPC_SPOTS — read, not re-derived):
 *   centre (-65,55), door (-65,48, gap x -66.5..-63.5), zone r 9.
 *   Interior: front desk east wall (collider x -57.9..-57.1,
 *   z 50.8..53.2) + chair (-57,53.5); 2 cells south-west (barred fronts
 *   z 58, x -73..-69 and -68..-64); waiting chairs west wall (-73,52/54).
 *   Forecourt: planters (-73,42) + (-57,42), bench (-65,41.5),
 *   flagpole (-71,44), canopy posts (-67.4,45.4) + (-62.6,45.4).
 *   The 3 existing forecourt Guards (index.html GUARD_POSTS, skinned
 *   Danish rig, chase-capable — police.js Guard) stay EXACTLY as they
 *   are: this team is station STAFF, not a second chase system. The
 *   wanted / police-chase logic (police.js PoliceSystem) is untouched.
 *
 * THE TEAM — 7 members: 1 officer + 6 constables.
 *   1. Officer Imran — SEATED at the front desk (-56.8,53.6), facing
 *      west into the room (rotY -PI/2). (The desk chair is at
 *      (-57,53.5); the officer sits 0.8 m east of the chair centre so
 *      his seated footprint clears the desk collider at r 0.35 —
 *      probed 0 hits, see r14-w30-notes.md §2.)
 *   2. Constable Bilal — cell block (-66,56.5), facing north into the
 *      room (city-civic.js POLICE_NPC_SPOTS.cellGuard spot).
 *   3. Constable Usman — forecourt gate, west (-74.5,44), facing north.
 *   4. Constable Farhan — forecourt gate, east (-55.5,44), facing north.
 *   5. Constable Naveed — PATROL, station west side
 *      (-76.5,50) <-> (-76.5,60), 1.5 m clear of the west wall.
 *   6. Constable Asif — PATROL, station east side
 *      (-53.5,50) <-> (-53.5,60), 1.5 m clear of the east wall.
 *   7. Constable Tariq — PATROL, forecourt north edge
 *      (-72,40.5) <-> (-58,40.5), 1 m north of the bench, 3.5 m south
 *      of the 3 existing forecourt Guards (z 44).
 *   Every post + every patrol sample (0.5 m steps) was probed FREE of
 *   the live R14 world colliders (2065) before placement.
 *
 * UNIFORMS — the game's EXISTING police look (city-glb-fleet.js:
 * GUARD_TOP 0x1a2a55 navy, GUARD_BOTTOM 0x111116 near-black; capped
 * guards, foot police uncapped). No real-world force's exact insignia,
 * no real rank badges, no logos: generic gold rank markers only.
 *   Constables: navy tunic 0x1a2a55, dark trousers 0x111116, white
 *   shirt panel, navy peaked cap (dark brim), small gold chest badge,
 *   dark belt.
 *   Officer: SAME navy base, but THREE rank markers a player can read
 *   up close — (a) GOLD shoulder boards on both shoulders,
 *   (b) GOLD band on the peaked cap, (c) GOLD belt + buckle.
 *   The harness proves the officer carries all three markers and no
 *   constable carries any of them (badge alone does not count).
 *
 * FIGURES — procedural, same visual language as city-banks.js
 * makeBankFigure / city-livingcity.js makeLivingFigure (tapered-cylinder
 * torso, capsule limbs, sphere head + painted face via
 * ctx.tex.npcFaceTexture when present, blob shadow, pivot names
 * legL/legR/armL/armR/head, forward = +z). No external model was
 * needed, so no Mint / Vinish / Sketchfab download — nothing to
 * attribute beyond this procedural note (see CREDITS.md).
 * Animated by this module's own update() — NOT a second NPC system:
 * static members idle-sway + slow head look; the officer writes at the
 * desk (right-arm dip); patrol members walk A<->B with leg/arm swing
 * and pause 2.5 s at each end. setAnimationEnabled() freezes them
 * (Low-tier switch, default ON).
 *
 * WIRING: world.js import + call + update + animation toggle + return
 * field (civic pattern); sw.js CORE line (cache stays gcc-v17). The
 * station already has its map POI (index.html poi(-65,55,'👮 Police
 * Station')) — NO second POI is added. No colliders are added (figures
 * are NPCs, not walls — the player walks past/through them like other
 * station visitors; the desk / cells / walls keep their civic
 * colliders). No missions, no chase logic, no bank/Minar/boot changes.
 *
 *   export function buildPoliceTeam(ctx) -> {
 *     colliders: [], tris, meshes, counts, team, station,
 *     update, setAnimationEnabled }
 *   export const POLICE_TEAM / POLICE_TEAM_STATION
 */
import * as THREE from 'three';

/* Station facts — copied from city-civic.js POLICE_STATION (the module
   that owns the building). Duplicated here as frozen data so the team
   posts stay put even if the civic module is refactored; the harness
   cross-checks centre/door against city-civic.js. */
export const POLICE_TEAM_STATION = Object.freeze({
  id: 'police', name: 'Police Station', nameUr: 'پولیس سٹیشن',
  center: [-65, 55], x: -65, z: 55, w: 20, d: 14, h: 8,
  door: { x: -65, z: 48, gapX: [-66.5, -63.5] },
  zone: { x: -65, z: 55, r: 9 },
});

/* Team roster — ONE central table (same pattern as BANKS_LAYOUT).
   kind: 'seated' (officer at the desk) | 'static' (standing post) |
   'patrol' (walks a<->b). rotY: 0 = facing +z (south), PI = facing -z
   (north), -PI/2 = facing -x (west). */
export const POLICE_TEAM = Object.freeze([
  { id: 'officer-imran', rank: 'officer', name: 'Officer Imran', nameUr: 'آفیسر عمران',
    post: 'Station desk', postUr: 'سٹیشن ڈیسک',
    x: -56.8, z: 53.6, rotY: -Math.PI / 2, kind: 'seated', seated: true },
  { id: 'constable-bilal', rank: 'constable', name: 'Constable Bilal', nameUr: 'کانسٹیبل بلال',
    post: 'Cell block', postUr: 'سیل بلاک',
    x: -66, z: 56.5, rotY: Math.PI, kind: 'static' },
  { id: 'constable-usman', rank: 'constable', name: 'Constable Usman', nameUr: 'کانسٹیبل عثمان',
    post: 'Forecourt gate (west)', postUr: 'فورکورٹ گیٹ (مغرب)',
    x: -74.5, z: 44, rotY: Math.PI, kind: 'static' },
  { id: 'constable-farhan', rank: 'constable', name: 'Constable Farhan', nameUr: 'کانسٹیبل فرحان',
    post: 'Forecourt gate (east)', postUr: 'فورکورٹ گیٹ (مشرق)',
    x: -55.5, z: 44, rotY: Math.PI, kind: 'static' },
  { id: 'constable-naveed', rank: 'constable', name: 'Constable Naveed', nameUr: 'کانسٹیبل نوید',
    post: 'West-side patrol', postUr: 'مغربی گشت',
    x: -76.5, z: 50, rotY: 0, kind: 'patrol',
    patrol: { a: [-76.5, 50], b: [-76.5, 60] } },
  { id: 'constable-asif', rank: 'constable', name: 'Constable Asif', nameUr: 'کانسٹیبل آصف',
    post: 'East-side patrol', postUr: 'مشرقی گشت',
    x: -53.5, z: 50, rotY: 0, kind: 'patrol',
    patrol: { a: [-53.5, 50], b: [-53.5, 60] } },
  { id: 'constable-tariq', rank: 'constable', name: 'Constable Tariq', nameUr: 'کانسٹیبل طارق',
    post: 'Forecourt patrol', postUr: 'فورکورٹ گشت',
    x: -72, z: 40.5, rotY: Math.PI / 2, kind: 'patrol',
    patrol: { a: [-72, 40.5], b: [-58, 40.5] } },
]);

/* Uniform colours — the game's existing police look (GUARD_TOP /
   GUARD_BOTTOM in city-glb-fleet.js; policeBlueMat in city-civic.js). */
export const POLICE_UNIFORM = Object.freeze({
  tunic: 0x1a2a55, trousers: 0x111116, shirt: 0xecf0f1,
  cap: 0x1a2a55, brim: 0x0c0c10, gold: 0xc9a227, beltDark: 0x111116,
});

const FIG_SKINS = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226, 0xc98d64, 0xd9a077];
const _matCache = new Map();
function sharedMat(T, color, rough = 0.85) {
  const key = color + '/' + rough;
  let m = _matCache.get(key);
  if (!m) { m = new T.MeshStandardMaterial({ color, roughness: rough }); _matCache.set(key, m); }
  return m;
}

/* One team figure. Same contract as city-banks.js makeBankFigure:
   pivot names legL/legR/armL/armR/head, forward = +z, head at y 1.51.
   Rank markers are real meshes on the figure (the harness counts them):
   officer -> shoulderBoards (2 gold boxes) + gold cap band + gold belt
   with buckle; constable -> gold chest badge + dark belt, no boards,
   navy cap band. Returns the figure record the module animates. */
function makePoliceFigure(ctx, def, skin) {
  const T = ctx.THREE || THREE;
  const group = new T.Group();
  const isOfficer = def.rank === 'officer';
  const mat = (c, r = 0.85) => sharedMat(T, c, r);
  const tunicMat = mat(POLICE_UNIFORM.tunic);
  const shirtMat = mat(POLICE_UNIFORM.shirt);
  const trouserMat = mat(POLICE_UNIFORM.trousers);
  const skinMat = mat(skin);
  const hairMat = mat(0x1a1a1a, 0.95);
  const goldMat = mat(POLICE_UNIFORM.gold, 0.4);
  // Torso: navy tunic + white shirt panel on the chest.
  const torso = new T.Mesh(new T.CylinderGeometry(0.16, 0.20, 0.62, 10), tunicMat);
  torso.position.y = 1.42 - 0.62 / 2 + 0.06;
  torso.castShadow = true;
  group.add(torso);
  const panel = new T.Mesh(new T.BoxGeometry(0.16, 0.4, 0.05), shirtMat);
  panel.position.set(0, 1.18, 0.17);
  group.add(panel);
  // Chest badge: every member wears one (officer's is larger).
  const badge = new T.Mesh(
    new T.BoxGeometry(isOfficer ? 0.09 : 0.07, isOfficer ? 0.09 : 0.07, 0.02), goldMat);
  badge.position.set(-0.07, 1.25, 0.19);
  group.add(badge);
  // Belt: officer GOLD + buckle, constable dark.
  const belt = new T.Mesh(new T.BoxGeometry(0.44, 0.06, 0.44),
    isOfficer ? goldMat : mat(POLICE_UNIFORM.beltDark, 0.7));
  belt.position.set(0, 1.06, 0);
  group.add(belt);
  if (isOfficer) {
    const buckle = new T.Mesh(new T.BoxGeometry(0.09, 0.05, 0.02), goldMat);
    buckle.position.set(0, 1.06, 0.23);
    group.add(buckle);
  }
  // OFFICER ONLY — gold shoulder boards (the rank marker a player
  // reads first at close range). Fixed to the torso, not the arms.
  let shoulderBoards = 0;
  if (isOfficer) {
    for (const sx of [-0.20, 0.20]) {
      const board = new T.Mesh(new T.BoxGeometry(0.09, 0.02, 0.16), goldMat);
      board.position.set(sx, 1.47, 0);
      group.add(board);
      shoulderBoards++;
    }
  }
  // Head pivot at y 1.51.
  const head = new T.Group();
  head.position.y = 1.51;
  const skull = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), skinMat);
  skull.scale.set(0.9, 1, 0.95);
  skull.castShadow = true;
  head.add(skull);
  try {
    const paint = ctx.tex && ctx.tex.npcFaceTexture;
    if (typeof paint === 'function') {
      const tex = paint('male', skin);
      if (tex) {
        const face = new T.Mesh(
          new T.SphereGeometry(0.125, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62),
          new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
        head.add(face);
      }
    }
  } catch (e) { /* plain skin head — never break the build */ }
  const hairCap = new T.Mesh(new T.SphereGeometry(0.125, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.32), hairMat);
  hairCap.position.y = 0.035;
  head.add(hairCap);
  // Peaked cap: navy crown + dark brim. OFFICER ONLY — gold band under
  // the crown (second rank marker).
  const cap = new T.Mesh(new T.CylinderGeometry(0.13, 0.135, 0.06, 10), mat(POLICE_UNIFORM.cap, 0.7));
  cap.position.y = 0.10;
  head.add(cap);
  if (isOfficer) {
    const band = new T.Mesh(new T.CylinderGeometry(0.132, 0.132, 0.02, 10), goldMat);
    band.position.y = 0.065;
    head.add(band);
  }
  const brim = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 0.08), mat(POLICE_UNIFORM.brim, 0.5));
  brim.position.set(0, 0.07, 0.12);
  head.add(brim);
  group.add(head);
  // Limb pivots — capsule meshes hang DOWN from the pivot (mesh y -len/2).
  const limbGeo = new T.CapsuleGeometry(0.05, 0.5, 2, 6);
  function limb(x, y, length, material) {
    const pivot = new T.Group();
    pivot.position.set(x, y, 0);
    const m = new T.Mesh(limbGeo, material);
    m.scale.set(1, length / 0.6, 1);
    m.position.y = -length / 2;
    m.castShadow = true;
    pivot.add(m);
    group.add(pivot);
    return pivot;
  }
  const legL = limb(-0.09, 0.78, 0.72, trouserMat);
  const legR = limb(0.09, 0.78, 0.72, trouserMat);
  const armL = limb(-0.24, 1.42, 0.58, tunicMat);
  const armR = limb(0.24, 1.42, 0.58, tunicMat);
  for (const leg of [legL, legR]) {
    const shoe = new T.Mesh(new T.BoxGeometry(0.09, 0.05, 0.18), mat(0x1a1a1a, 0.7));
    shoe.position.set(0, -0.72, 0.04);
    leg.add(shoe);
  }
  // Seated (officer at the desk): legs folded forward, body lowered
  // onto the chair — same pose as the seated bank clerks.
  if (def.seated) {
    legL.rotation.x = -1.45;
    legR.rotation.x = -1.45;
    group.position.y = -0.30;
  }
  try { if (typeof ctx.makeBlobShadow === 'function') group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9)); } catch (e) { /* no shadow — cosmetic */ }
  group.position.set(def.x, def.seated ? -0.30 : 0, def.z);
  group.rotation.y = def.rotY || 0;
  return {
    group, legL, legR, armL, armR, head,
    role: def.rank, phase: def.x * 0.7 + def.z * 0.3,
    rankMarkers: {
      shoulderBoards,
      capBand: isOfficer ? 'gold' : 'navy',
      belt: isOfficer ? 'gold' : 'dark',
      badge: true,
    },
  };
}

/* ================= BUILD ============================= */
export function buildPoliceTeam(ctx) {
  const T = ctx.THREE || THREE;
  const group = ctx.group;
  const team = [];
  let meshes = 0;
  let tris = 0;
  let animEnabled = true;
  let elapsed = 0;

  for (let i = 0; i < POLICE_TEAM.length; i++) {
    const def = POLICE_TEAM[i];
    const fig = makePoliceFigure(ctx, def, FIG_SKINS[i % FIG_SKINS.length]);
    group.add(fig.group);
    // Census: meshes + tris of this figure (same method as the W28
    // harness scene census — index-count / 3 per mesh geometry).
    fig.group.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      if (g) tris += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);
    });
    const rec = {
      id: def.id, rank: def.rank, name: def.name, nameUr: def.nameUr,
      post: def.post, postUr: def.postUr, kind: def.kind,
      x: def.x, z: def.z, rotY: def.rotY,
      home: { x: def.x, z: def.z },
      patrol: def.patrol ? { a: [...def.patrol.a], b: [...def.patrol.b] } : null,
      seated: !!def.seated,
      rankMarkers: { ...fig.rankMarkers },
      group: fig.group, legL: fig.legL, legR: fig.legR,
      armL: fig.armL, armR: fig.armR, head: fig.head,
      phase: fig.phase,
      // Patrol state (living-city buyer pattern): walk -> pause -> walk.
      _patrol: def.patrol ? {
        target: [...def.patrol.b], state: 'walk', timer: 0,
        speed: 1.1, walkPhase: 0,
      } : null,
    };
    team.push(rec);
  }

  function update(dt, elapsedIn) {
    if (!animEnabled) return;
    const step = (typeof dt === 'number' && dt > 0) ? Math.min(dt, 0.1) : 0.016;
    elapsed = (typeof elapsedIn === 'number') ? elapsedIn : elapsed + step;
    for (const m of team) {
      if (m._patrol) {
        const s = m._patrol;
        if (s.state === 'pause') {
          s.timer -= step;
          // Standing at the end of the beat: idle sway only.
          m.legL.rotation.x = 0;
          m.legR.rotation.x = 0;
          m.armL.rotation.x = 0;
          m.armR.rotation.x = -0.1 * Math.sin(elapsed * 0.8 + m.phase);
          if (s.timer <= 0) {
            s.state = 'walk';
            // Turn around: head for the other end of the beat.
            const other = (s.target[0] === m.patrol.a[0] && s.target[1] === m.patrol.a[1])
              ? m.patrol.b : m.patrol.a;
            s.target = [...other];
          }
          continue;
        }
        // Walking toward the current target.
        const dx = s.target[0] - m.group.position.x;
        const dz = s.target[1] - m.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          s.state = 'pause';
          s.timer = 2.5;
          m.legL.rotation.x = 0;
          m.legR.rotation.x = 0;
          m.armL.rotation.x = 0;
          m.armR.rotation.x = 0;
          continue;
        }
        const vx = dx / dist, vz = dz / dist;
        m.group.position.x += vx * s.speed * step;
        m.group.position.z += vz * s.speed * step;
        m.group.rotation.y = Math.atan2(vx, vz);
        s.walkPhase += step * 6;
        const swing = Math.sin(s.walkPhase) * 0.5;
        m.legL.rotation.x = swing;
        m.legR.rotation.x = -swing;
        m.armL.rotation.x = -swing * 0.7;
        m.armR.rotation.x = swing * 0.7;
        continue;
      }
      if (m.seated) {
        // Officer at the desk: writing — right arm dips to the desk
        // on a slow loop, head looks up across the room now and then.
        const pulse = Math.max(0, Math.sin(elapsed * 1.1 + m.phase));
        m.armR.rotation.x = -0.35 - 0.45 * pulse * pulse;
        m.head.rotation.y = 0.25 * Math.sin(elapsed * 0.3 + m.phase);
        continue;
      }
      // Standing post: idle sway + slow look around.
      m.armR.rotation.x = -0.15 - 0.1 * Math.sin(elapsed * 0.8 + m.phase);
      m.head.rotation.y = 0.3 * Math.sin(elapsed * 0.35 + m.phase);
    }
  }

  function setAnimationEnabled(on) { animEnabled = !!on; }

  const counts = {
    team: team.length,
    officers: team.filter((m) => m.rank === 'officer').length,
    constables: team.filter((m) => m.rank === 'constable').length,
    seated: team.filter((m) => m.seated).length,
    staticPosts: team.filter((m) => m.kind === 'static').length,
    patrols: team.filter((m) => m.kind === 'patrol').length,
    meshes, tris: Math.round(tris),
  };

  return {
    colliders: [], // figures are NPCs, not walls — no new colliders
    tris: Math.round(tris),
    meshes,
    counts,
    team,
    station: { ...POLICE_TEAM_STATION, center: [...POLICE_TEAM_STATION.center] },
    update,
    setAnimationEnabled,
  };
}
