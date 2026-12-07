/**
 * Grand City Chase — NEW DISTRICTS (Worker B1, Round 8)
 * ======================================================
 * 5 NEW districts (10 total) + the district-level props for them.
 * Owns ONLY this file (plus the Round-8 additions in
 * city-buildings.js — mall upgrade + bazaar hall shell — and
 * city-parked.js — mall row 3, district motorcycles, rickshaw).
 *
 *   export function buildNewDistricts(ctx) -> {
 *     districts: { airport, university, port, stadium, industrial },
 *     colliders, tris, meshes, facadeMats, update }
 *
 * districts: each { center: [x, z], radius } — the FIXED centres/radii
 * the coordinator registers in world.js. Geometry matches them exactly.
 * colliders: one AABB { minX, maxX, minZ, maxZ } per building / solid
 * prop (same shape as buildBuildings / buildParkedVehicles). Doorways
 * and the walkways listed below stay OPEN (no collider covers them).
 * tris: exact per-district triangle counts (counted as geometry is
 * added — see triOf). meshes: separate (non-bucket) meshes added.
 * facadeMats: this module's own facade materials (windows-only
 * emissive maps via ctx.tex.facadeTexture) — the coordinator MUST
 * register them in dayNightFacadeMats, exactly like buildBuildings'
 * facadeMats, or the new buildings stay dark at night.
 * update(dt, t, tod?): per-frame animation hook (material/rotation only —
 * no new lights, no particles). The coordinator calls it from
 * world.update() as update(step, elapsed, timeOfDay) — the 3rd arg is
 * the game clock (0.00 midnight, 0.25 sunrise, 0.50 noon) and drives
 * the library clock hands (ROUND 13 W47). With no tod the clock falls
 * back to the old elapsed-seconds drive. Also exposed as
 * districts.update (same function).
 *
 * ROUND 13 (W11, 2 Dec 2026 — geometry fixes): the university SCIENCE
 *   building moved 8 m south (its north face was 3 m INTO the north ring
 *   road) and the whole stadium bowl moved 14 m NW (centre 280,280 ->
 *   266,266 — its south + east walls sat inside the ring roads). The
 *   district centres/radii above are UNCHANGED; the link road + spawn /
 *   facade / decor constants that tracked the old bowl must move too —
 *   see r13-w11-notes.md "PATCH SPECS FOR COORDINATOR". District trees
 *   are now 5-puff layered canopies (was one puff each).
 *
 * FIXED centres/radii (do NOT move):
 *   airport    (145,-195) r55 — around the EXISTING airstrip
 *   university (-280,-280) r60
 *   port       (360,0)    r60
 *   stadium    (280,280)  r55
 *   industrial (-300,280) r60
 * NOTE: 4 of these centres lie OUTSIDE the Round-7 playable bounds
 * (±215) — the coordinator must expand BOUNDS / the player clamp /
 * the boundary ring in Round 8, or the new districts are unreachable.
 * This module builds the geometry at the briefed coordinates anyway.
 *
 * KEPT CLEAR (verified in the harness):
 *   airport: runway x 100..190, z -156..-144 and taxiway x 146..154,
 *     z -104..-144 untouched; terminal walkway z -175, x 120..170 clear.
 *   university: main walk x -280, z -300..-260 clear.
 *   port: promenade x 340, z -20..20 clear; water strip x 400..430.
 *   stadium: goal-gap walkway x 272..288 at z 260 clear; the Round 9
 *     stands occupy the rest of the old concourse line (seating, not a walkway).
 *   industrial: main road x -280, z 260..300 clear.
 *   every district centre: no collider covers the centre point.
 *
 * NIGHT (Round-8 expansion 4): every new building carries lit
 * windows at night — own facade materials with windows-only
 * emissive maps (returned as facadeMats) + warmWindowMat window
 * planes (world.js already syncs that shared material day/night:
 * dark glass by day, lit gold at night). Lamp posts + warm
 * light-pool discs (shared lampPole/lampHead/pool materials, same
 * pattern as city-nature.js) in EVERY new district. No new
 * PointLights — the pools + emissive windows carry the night look.
 *
 * ANIMATION (Round-8 expansion 4): one cheap element per district,
 * material/rotation only:
 *   airport: control-tower radar rotates + red beacon blinks.
 *   university: library clock hands turn (stylised: minute hand one
 *     turn per 2 min, hour hand one per 24 min — visible, not real-time).
 *   port: crane beacons blink (one shared material, both cranes).
 *   stadium: floodlight glow pulse (one shared material, 4 heads).
 *   industrial: chimney beacons blink (same shared beacon material).
 *
 * TREES in every district: yes — 4 airport, 6 university, 3 port,
 * 4 stadium, 3 industrial (trunk colliders included).
 * No ads, offline, no sign-in. All our own design, never copied.
 * Static geometry goes in merge buckets (no per-building meshes),
 * except the radar dish + clock hands, which must move.
 */

import { brickFacadeTexture, glassFacadeTexture, concreteFacadeTexture } from './city-shared.js';
// R15F W18 (premium stadium rebuild): shared seated-crowd figures
// (same crowd bucket set as the cricket ground — one bucket set for
// both stadiums, not two).
// R31 (football crowd rebuild): the OLD addCrowdFigure (torso+arms+
// head only, no legs) is NO LONGER used here — same two defects as
// the cricket crowd had (notes r31-stadium-crowd-notes.md): no hips /
// thighs / shins / shoes, AND its neck box + head icosahedra shared
// the skin buckets, so world.js flushMerges dropped the whole skin
// bucket (mergeGeometries -> null on mixed indexed-ness) and the crowd
// rendered HEADLESS. The full seated figure now comes from
// city-cricket.js (addFullSeatedCrowdFigure: 13 parts, 180 tris,
// icosahedra ONLY in the skin/hair buckets). This module owns ONLY
// the football crowd rows + the deck-A variant below.
import { crowdRand, getCrowdMats } from './city-shared.js';
import {
  addFullSeatedCrowdFigure, getSeatedCrowdParts,
  SEATED_CROWD_TRIS_PER_FIGURE, SEATED_CROWD_BUCKETS,
} from './city-cricket.js';

/* ------------------------------------------------------------------ */
/* R31 — DECK-A SEATED FIGURE (football only). The cricket builder   */
/* cannot be used verbatim on the football deck-A rows: the football  */
/* deck slab (y 3.6..3.95) sticks 0.85 m toward the pitch from the    */
/* deck-A row, while the cricket slab sticks only 0.25 m — so a      */
/* full-length leg dangles INTO the slab (proven headless: both      */
/* shoes y 3.66..3.76 sit fully inside the slab, shins buried to     */
/* y 3.95). Deck-A spectators instead rest their feet ON the slab    */
/* top, 0.58 m below the seat: same 13 parts, same shared geometries */
/* and materials (same 15 buckets, same 180 tris), only the shins    */
/* are shorter (ly -0.25, sy 0.48: span -0.49..-0.01) and the shoes   */
/* sit on the slab (ly -0.535: span -0.58..-0.49). Thigh bottom      */
/* (-0.01) meets shin top (-0.01), shin bottom (-0.49) meets shoe    */
/* top (-0.49) — one continuous leg, feet visibly on the deck.      */
/* Lower rows + deck-B rows use the cricket builder unchanged:       */
/* their feet hover ~0.11 m over the step / deck-A block below and   */
/* clear every block face (verified in check-r31-football-crowd).    */
/* ------------------------------------------------------------------ */
export function addDeckASeatedFigure(ctx, x, seatY, z, ry, shirtIdx, skinIdx, bottomIdx, hairIdx) {
  const T = ctx.THREE;
  const parts = getSeatedCrowdParts(T);
  const cm = getCrowdMats();
  const shirt = cm.shirt[shirtIdx % cm.shirt.length];
  const skin = cm.skin[skinIdx % cm.skin.length];
  const bottom = parts.bottoms[bottomIdx % parts.bottoms.length];
  const hair = parts.hairs[hairIdx % parts.hairs.length];
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const rx = Math.cos(ry), rz = -Math.sin(ry);
  const hx = x + fx * 0.20, hz = z + fz * 0.20;
  const part = (mat, geo, lx, ly, lz, sx, sy, sz) => {
    ctx.bucketAdd(mat, geo, ctx.xform(
      hx + rx * lx + fx * lz, seatY + ly, hz + rz * lx + fz * lz,
      ry, sx, sy, sz));
  };
  const B = ctx.boxGeo, H = parts.headGeo;
  part(bottom, B, 0, 0.10, 0, 0.42, 0.18, 0.34);          // hips / seat
  part(shirt, B, 0, 0.38, -0.03, 0.44, 0.46, 0.28);       // torso (chest)
  part(shirt, B, -0.28, 0.32, 0.02, 0.12, 0.44, 0.14);    // left arm
  part(shirt, B, 0.28, 0.32, 0.02, 0.12, 0.44, 0.14);     // right arm
  part(skin, H, 0, 0.66, 0, 0.55, 0.55, 0.55);            // neck (icosa — same bucket as head)
  part(skin, H, 0, 0.82, 0, 0.92, 1.08, 0.98);            // head
  part(hair, H, 0, 0.88, -0.01, 0.98, 0.72, 1.02);        // hair cap
  part(bottom, B, -0.11, 0.06, 0.23, 0.13, 0.14, 0.46);   // left thigh
  part(bottom, B, 0.11, 0.06, 0.23, 0.13, 0.14, 0.46);   // right thigh
  part(bottom, B, -0.11, -0.25, 0.46, 0.12, 0.48, 0.13);  // left shin (short: feet on slab)
  part(bottom, B, 0.11, -0.25, 0.46, 0.12, 0.48, 0.13);   // right shin (short: feet on slab)
  part(parts.shoes, B, -0.11, -0.535, 0.51, 0.13, 0.09, 0.28); // left shoe (on slab top)
  part(parts.shoes, B, 0.11, -0.535, 0.51, 0.13, 0.09, 0.28);  // right shoe (on slab top)
  return {
    shirt: shirtIdx % cm.shirt.length, skin: skinIdx % cm.skin.length,
    bottom: bottomIdx % parts.bottoms.length, hair: hairIdx % parts.hairs.length,
  };
}

// Tri counts: box 12, plane 2, cylinder(n seg) 4n, cone(n) 2n,
// sphere(w,h) ~2*w*h, icosahedron(0) 20, prism (3-seg cyl) 12.
export function buildNewDistricts(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, place, boxGeo } = ctx;
  const M = ctx.mats;

  const districts = {
    airport: { center: [145, -195], radius: 55 },
    university: { center: [-280, -280], radius: 60 },
    port: { center: [360, 0], radius: 60 },
    stadium: { center: [280, 280], radius: 55 },
    industrial: { center: [-300, 280], radius: 60 },
  };
  const tris = { airport: 0, university: 0, port: 0, stadium: 0, industrial: 0 };
  const bucketMats = {
    airport: new Set(), university: new Set(), port: new Set(),
    stadium: new Set(), industrial: new Set(),
  };
  const colliders = [];
  const colCount = { airport: 0, university: 0, port: 0, stadium: 0, industrial: 0 };
  let separateMeshes = 0;
  let cur = 'airport';

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris[cur] += triOf(geo);
    bucketMats[cur].add(mat);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
    colCount[cur]++;
  }
  // AABB of a w x d rectangle centred (cx, cz) rotated by ry.
  function rotAABB(cx, cz, w, d, ry) {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const hx = (c * w + s * d) / 2, hz = (s * w + c * d) / 2;
    addCol(cx - hx, cx + hx, cz - hz, cz + hz);
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris[cur] += 2; // the addSign plane
    separateMeshes++;
  }

  /* ---------- Own materials (one instance each, shared in-bucket) ---------- */
  function ownFacade(painter, base, litRatio) {
    const t = painter(base, litRatio);
    return new T.MeshStandardMaterial({
      map: t, emissiveMap: t.userData.emissiveMap || t, emissive: 0xffffff,
      emissiveIntensity: 0.85, roughness: 1.0, envMapIntensity: 0.45, metalness: 0,
      // ROUND 9 PBR: the brick painter carries the brick_4 normal +
      // roughness companions in userData (university campus); glass /
      // concrete painters have none and keep the defaults.
      normalMap: t.userData.normalMap || null,
      roughnessMap: t.userData.roughnessMap || null,
    });
  }
  // Lit windows at night, walls that stay walls: the emissiveMap is
  // windows-only (black elsewhere), so dayNightFacadeMats can drive
  // these exactly like buildBuildings' facades (dim at noon, lit gold
  // at night). Bases are light on purpose — no black buildings.
  // ROUND 9: one painter per building TYPE, not one generic facade —
  // the terminal is a glass curtain wall, the campus is warm brick,
  // the works are precast concrete with ribbon windows.
  const terminalFacadeMat = ownFacade(glassFacadeTexture, '#8a9ab0', 0.7); // blue-grey glass terminal
  const universityFacadeMat = ownFacade(brickFacadeTexture, '#b0704f', 0.65); // warm brick campus
  const industrialFacadeMat = ownFacade(concreteFacadeTexture, '#9a938a', 0.55); // pale concrete works
  const facadeMats = [terminalFacadeMat, universityFacadeMat, industrialFacadeMat];
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const whiteMat = new T.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6 });
  const blueMat = new T.MeshStandardMaterial({ color: 0x1a5cff, roughness: 0.5, metalness: 0.3 });
  const glassMat = new T.MeshStandardMaterial({
    map: ctx.tex.glassTexture(), roughness: 0.15, metalness: 0.55, envMapIntensity: 1.0,
  });
  const paintMat = new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const fieldMat = new T.MeshStandardMaterial({ color: 0x3a7d3a, roughness: 0.95 });
  const waterMat = new T.MeshStandardMaterial({ color: 0x2f7fb8, roughness: 0.2, metalness: 0.3 });
  const containerMats = [0xc40000, 0x1a5cff, 0x21e04c, 0xff7a00, 0xffc400].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.2 }));
  const clockFaceMat = new T.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.5 });
  const clockHandMat = new T.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.6 });
  // Animated materials (ONE shared instance each — the update hook
  // animates the material, every mesh using it follows for free).
  const beaconMat = new T.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 1 });
  const floodMat = new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.8, side: T.DoubleSide });

  /* ---------- Shared local geometries ---------- */
  const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.4, 6);
  const leafGeo = new T.IcosahedronGeometry(1.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket.
  // ROUND 13 (W11): root-flare cone for the layered trees below
  // (indexed — safe in the trunk bucket with the cylinders).
  const flareGeo = new T.ConeGeometry(0.38, 0.5, 8);
  const poleGeo = new T.CylinderGeometry(0.09, 0.12, 5.2, 6);
  const beaconGeo = new T.SphereGeometry(0.25, 6, 5);
  const winGeo = new T.PlaneGeometry(0.9, 1.2);
  const doorGeo = new T.PlaneGeometry(1.4, 2.6);
  const prismGeo = new T.CylinderGeometry(1, 1, 1, 3, 1);
  prismGeo.rotateX(-Math.PI / 2); // gable prism, ridge along local Z

  /* ---------- Shared helpers ---------- */
  // ROUND 13 (W11): LAYERED canopy — the single puff is gone. 5
  // flattened tiers (dark skirt / main / sunlit top + 2 dark side
  // puffs), the same style as city-nature.js Round 10 / city-decor.js:
  // a tree reads as layered foliage from the street AND top-down, not
  // one big balloon. Same leafGeo + treeLeafMat bucket (icosahedrons
  // only — the bucket rule is unchanged), same envelope (widest r 1.7,
  // top ≈5.2 m) and the same trunk collider, so no clearance changes
  // anywhere. Variation is deterministic (a hash of x/z) — this module
  // uses no RNG. A root-flare cone seats the trunk on the ground.
  function treeHash(x, z) {
    let h = (Math.round(x * 10) * 374761393 + Math.round(z * 10) * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function addTree(x, z, s = 1) {
    const r1 = treeHash(x, z), r2 = treeHash(z, x + 7.3);
    const lean = (r1 - 0.5) * 0.06; // tiny lean, canopy stays on the trunk
    const cSx = 0.9 + r1 * 0.15, cSz = 0.9 + r2 * 0.15;
    add(M.trunkMat, trunkGeo, xform(x, 1.2 * s, z, 0, s, s, s), { castShadow: true });
    add(M.trunkMat, flareGeo, xform(x, 0.25 * s, z, 0, s, s, s), { castShadow: true });
    add(M.treeLeafMat, leafGeo, xform(x, 2.9 * s, z, 0, s * 0.85, s * 0.45, s * 0.85, lean, 0), { castShadow: true });
    add(M.treeLeafMat, leafGeo, xform(x, 3.7 * s, z, 0, s * cSx, s * 0.55, s * cSz, lean, 0), { castShadow: true });
    add(M.treeLeafMat, leafGeo, xform(x + 0.3 * s, 4.35 * s, z, 0, s * 0.6, s * 0.4, s * 0.6, lean, 0), { castShadow: true });
    add(M.treeLeafMat, leafGeo, xform(x + 0.5 * s, 3.5 * s, z - 0.45 * s, 0, s * 0.5, s * 0.45, s * 0.5, lean, 0), { castShadow: true });
    add(M.treeLeafMat, leafGeo, xform(x - 0.45 * s, 3.6 * s, z + 0.5 * s, 0, s * 0.48, s * 0.42, s * 0.48, lean, 0), { castShadow: true });
    addCol(x - 0.4, x + 0.4, z - 0.4, z + 0.4); // trunk
  }
  // Lamp post + head + warm light-pool disc (city-nature.js pattern).
  // No real PointLight — pools + emissive windows carry the night look.
  function addLamp(x, z) {
    add(M.lampPoleMat, poleGeo, xform(x, 2.6, z), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(x, 5.15, z));
    add(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole
  }
  function addBench(x, z, rotY) {
    add(M.houseWallMats[0], boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5),
      { castShadow: true });
    add(M.houseWallMats[0], boxGeo,
      place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0));
    for (const s of [-1, 1]) {
      add(M.poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
    }
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    addCol(x - (c * 0.95 + s * 0.3), x + (c * 0.95 + s * 0.3),
      z - (s * 0.95 + c * 0.3), z + (s * 0.95 + c * 0.3));
  }
  // Warm lit window plane on a wall face (warmWindowMat: dark glass by
  // day, lit gold at night via world.js — the shared night mechanism).
  // ROUND 9: every window gets a stone FRAME plane behind it (0.015 m
  // proud of the wall, 0.24 m larger all round, so the border reads as
  // a fitted frame) and a stone SILL box under it (12 tris, bucketed
  // into the existing concreteMat mesh — 0 new meshes). The window
  // reads as fitted into the wall, not pasted on.
  function addWindow(x, y, z, rotY, w = 0.9, h = 1.2) {
    const g = w === 0.9 && h === 1.2 ? winGeo : new T.PlaneGeometry(w, h);
    const nx = Math.sin(rotY), nz = Math.cos(rotY);
    const frameGeo = new T.PlaneGeometry(w + 0.24, h + 0.24);
    add(concreteMat, frameGeo, xform(x - nx * 0.015, y, z - nz * 0.015, rotY));
    add(M.warmWindowMat, g, xform(x, y, z, rotY));
    add(concreteMat, boxGeo,
      xform(x + nx * 0.06, y - h / 2 - 0.06, z + nz * 0.06, rotY, w + 0.3, 0.08, 0.16));
  }
  // Gable-roof prism for a w x d footprint at wall-top `top`, `rise` high.
  function addGable(x, z, w, d, top, rise, mat) {
    if (w >= d) {
      add(mat, prismGeo, xform(x, top + rise / 3, z, Math.PI / 2, (d + 0.6) / 1.732, rise / 1.5, w + 0.6),
        { castShadow: true });
    } else {
      add(mat, prismGeo, xform(x, top + rise / 3, z, 0, (w + 0.6) / 1.732, rise / 1.5, d + 0.6),
        { castShadow: true });
    }
  }

  /* ---------- Animated parts (separate meshes / shared materials) ---------- */
  const anim = { radar: null, clockMin: null, clockHour: null };
  // ROUND 13 (W47): last game-time the library clock was driven from
  // (null until a tod-driven update runs) — read by getLibraryClock().
  let lastClockTod = null;
  function update(dt, t, tod) {
    if (anim.radar) anim.radar.rotation.y = t * 0.9; // tower radar sweep
    // Beacons blink together (airport tower + 2 port cranes + 2 chimneys).
    beaconMat.opacity = (t % 1.0) < 0.55 ? 1 : 0.12;
    // Stadium floodlights breathe gently.
    floodMat.opacity = 0.65 + 0.35 * Math.sin(t * 1.6);
    // Library clock — ROUND 13 (W47): driven by GAME TIME (timeOfDay),
    // not by elapsed seconds. The old drive (minute hand one turn per
    // 2 min of play, hour hand one turn per 24 min) raced 30x fast,
    // started at 12:00 on every boot whatever the sky showed, and reset
    // on every reload — so across a session it read 08:30 and later
    // 07:03 (R12: elapsed 1020 s reads 08:30, elapsed 846 s reads
    // 07:03). tod 0.00 = midnight, 0.25 = sunrise, 0.50 = noon
    // (world.js docs): displayed time = tod * 24 h, so the clock
    // advances exactly with the day/night cycle, forward, in day and
    // night. When no tod is passed (old callers / harness), keep the
    // old stylised drive so nothing else breaks.
    if (typeof tod === 'number' && Number.isFinite(tod)) {
      lastClockTod = (((tod % 1) + 1) % 1);
      const gameHours = lastClockTod * 24;
      const minuteFrac = gameHours % 1; // 0..1 of the current hour
      const hourFrac = (gameHours % 12) / 12; // 0..1 of the 12 h dial
      if (anim.clockMin) anim.clockMin.rotation.x = -minuteFrac * Math.PI * 2;
      if (anim.clockHour) anim.clockHour.rotation.x = -hourFrac * Math.PI * 2;
    } else {
      if (anim.clockMin) anim.clockMin.rotation.x = -((t / 120) % 1) * Math.PI * 2;
      if (anim.clockHour) anim.clockHour.rotation.x = -((t / 1440) % 1) * Math.PI * 2;
    }
  }

  // ROUND 13 (W47 — harness/debug): the time the library clock face is
  // currently showing, from the last tod-driven update. null until a
  // tod-driven update has run (old callers pass no tod). hours is the
  // 12-hour dial value (0..12), minutes 0..60, tod the game clock.
  function getLibraryClock() {
    if (lastClockTod === null) return null;
    const gameHours = lastClockTod * 24;
    const h12 = gameHours % 12;
    return {
      tod: lastClockTod,
      hours: h12 === 0 ? 12 : h12,
      minutes: (gameHours % 1) * 60,
      display: `${h12 === 0 ? 12 : Math.floor(h12)}:${String(Math.floor((gameHours % 1) * 60)).padStart(2, '0')}`,
    };
  }

  /* ================= AIRPORT (145,-195) r55 ================= */
  // Terminal sits SOUTH of the runway, front (glass, +z) facing the
  // walkway at z=-175. Runway (z -156..-144) and taxiway (x 146..154,
  // z -104..-144) are untouched; parked planes sit on the apron
  // between runway and terminal, clear of both.
  cur = 'airport';
  // Apron slab (under terminal forecourt + planes + lot; no collider).
  add(concreteMat, boxGeo, xform(125.5, 0.05, -182, 0, 31, 0.1, 50), { receiveShadow: true }); // ROUND 13 (W22 F5a): apron split — west piece x 110..141
  add(concreteMat, boxGeo, xform(164.5, 0.05, -182, 0, 31, 0.1, 50), { receiveShadow: true }); // east piece x 149..180; gap over the airport link 141..149
  // Terminal walkway (z -175, x 120..170) — slab only, kept CLEAR.
  add(M.sidewalkMat, boxGeo, xform(145, 0.07, -175, 0, 50, 0.1, 4), { receiveShadow: true });
  // Terminal building (145,-186): 44 x 9 x 8, glass front on +z.
  add(terminalFacadeMat, boxGeo, xform(145, 4.5, -186, 0, 44, 9, 8),
    { castShadow: true, receiveShadow: true });
  add(glassMat, new T.PlaneGeometry(40, 6.5), xform(145, 3.6, -181.9, 0));
  for (const mx of [130, 138, 146, 154, 160]) {
    add(steelMat, boxGeo, xform(mx, 3.6, -181.95, 0, 0.3, 6.5, 0.2), { castShadow: true });
  }
  add(concreteMat, boxGeo, xform(145, 9.2, -186, 0, 45, 0.5, 9), { castShadow: true });
  for (const cx of [128, 140, 150, 162]) {
    add(concreteMat, new T.CylinderGeometry(0.35, 0.35, 9, 6),
      xform(cx, 4.5, -181.2), { castShadow: true });
  }
  add(concreteMat, boxGeo, xform(145, 4.6, -180.4, 0, 10, 0.4, 3), { castShadow: true });
  // ROUND 9: entrance canopy over the terminal doors + 2 support posts,
  // so the entrance reads as a real airport entrance, not a glass slab.
  add(concreteMat, boxGeo, xform(145, 3.4, -180.6, 0, 12, 0.3, 2.5), { castShadow: true });
  for (const px of [140, 150]) {
    add(concreteMat, boxGeo, xform(px, 1.7, -179.6, 0, 0.25, 3.4, 0.25), { castShadow: true });
  }
  add(M.darkWindowMat, doorGeo, xform(143.2, 1.3, -181.85, 0));
  add(M.darkWindowMat, doorGeo, xform(146.8, 1.3, -181.85, 0));
  // Lit windows on the terminal side faces (warm at night).
  for (const s of [-1, 1]) {
    addWindow(145 + s * 10, 6.5, -181.85, 0, 1.6, 1.2);
    addWindow(123.05, 5, -186 + s * 2, -Math.PI / 2);
    addWindow(166.95, 5, -186 + s * 2, Math.PI / 2);
  }
  sign('AIRPORT', '#00e5ff', 145, 10.8, -181.8, 0, 12, 'TERMINAL 1');
  addCol(123, 167, -190, -182); // terminal walls
  // Control tower (172,-186): 6x6 shaft, 22 m + glass cab + radar.
  add(concreteMat, boxGeo, xform(172, 11, -186, 0, 6, 22, 6),
    { castShadow: true, receiveShadow: true });
  add(M.darkWindowMat, new T.CylinderGeometry(4, 4, 2.6, 10),
    xform(172, 23.3, -186), { castShadow: true });
  add(concreteMat, new T.CylinderGeometry(4.4, 4.4, 0.4, 10), xform(172, 24.8, -186),
    { castShadow: true });
  addWindow(172, 18, -182.9, 0, 1.2, 1.6);
  addWindow(172, 12, -182.9, 0, 1.2, 1.6);
  add(beaconMat, beaconGeo, xform(172, 25.4, -186));
  addCol(169, 175, -189, -183); // tower shaft
  // Rotating radar dish on the tower roof (separate group — it moves).
  {
    const g = new T.Group();
    g.position.set(172, 25.2, -186);
    const dishGeo = new T.ConeGeometry(1.0, 0.4, 8);
    const dish = new T.Mesh(dishGeo, whiteMat);
    dish.rotation.x = 0.5;
    dish.position.y = 0.5;
    dish.castShadow = true;
    g.add(dish);
    ctx.group.add(g);
    tris.airport += triOf(dishGeo);
    separateMeshes++;
    anim.radar = g;
  }
  // R28D P1: the 2 procedural parked planes that stood here were
  // deleted — city-airdestinations.js now parks exactly 3 real GLB
  // light planes at this airport (stands (118/133/163,-165)); the old
  // pair overlapped them and violated the real-3D-model rule.
  // Parking lot (east, x 156..176, z -206..-194) — bay lines only.
  for (let i = 0; i < 6; i++) {
    add(paintMat, boxGeo, xform(158 + i * 3.4, 0.12, -200, 0, 0.15, 0.02, 10));
  }
  // Trees (4) + lamps (3) + benches (2) — all clear of the walkway.
  addTree(112, -180); addTree(178, -180); addTree(112, -200); addTree(178, -200);
  addLamp(125, -178); addLamp(145, -178); addLamp(165, -178);
  addBench(135, -179.5, 0); addBench(155, -179.5, 0);

  /* ================= UNIVERSITY (-280,-280) r60 ================= */
  // Library west of the walk, 2 campus buildings east of it, quad +
  // paths in the middle. Main walk x -280, z -300..-260 stays CLEAR.
  cur = 'university';
  // Quad paths (slabs only, no colliders): main walk + cross path.
  add(M.sidewalkMat, boxGeo, xform(-280, -0.02, -280, 0, 4, 0.1, 44), { receiveShadow: true }); // ROUND 13 (W22 F5b): lowered, top y 0.03 — was a 0.12 raised median burying the link
  add(M.sidewalkMat, boxGeo, xform(-280, -0.02, -280, 0, 40, 0.1, 4), { receiveShadow: true }); // ROUND 13 (W22 F5b): lowered, top y 0.03
  // LIBRARY landmark (-322,-282): 20 x 12 x 14, columns + steps +
  // gable roof + clock on the east (road-facing) wall.
  // ROUND 13 (W22 F15 / W13): re-sited 20 m WEST — the old hall at
  // (-302,-282) straddled the west ring road (x -305..-295) for 140 m2.
  // New east face -312 is 7 m clear of the road edge; entrance still
  // faces east (toward the road/quad across it). Reading hall (F17)
  // moved with it to (-322,-282) in city-interiors.js.
  add(universityFacadeMat, boxGeo, xform(-322, 6, -282, 0, 20, 12, 14),
    { castShadow: true, receiveShadow: true });
  addGable(-322, -282, 20, 14, 12, 1.8, M.roofMat);
  for (const cz of [-288, -284, -280, -276]) {
    add(concreteMat, new T.CylinderGeometry(0.4, 0.4, 10, 6),
      xform(-311.4, 5, cz), { castShadow: true });
  }
  // ROUND 9: portico slab across the column tops (bottom at y 10.0,
  // exactly on the 10 m columns — no floating slab).
  add(concreteMat, boxGeo, xform(-311.4, 10.15, -282, 0, 1.6, 0.3, 13), { castShadow: true });
  for (let s = 0; s < 3; s++) {
    add(concreteMat, boxGeo, xform(-309.5 + s * 0.9, 0.15 + s * 0.15, -282, 0, 1.8, 0.3, 12),
      { receiveShadow: true });
  }
  add(M.darkWindowMat, doorGeo, xform(-311.9, 1.3, -282, Math.PI / 2));
  // Lit windows: east face (quad side) + west face.
  for (const wz of [-286, -278]) {
    addWindow(-311.9, 6, wz, Math.PI / 2, 1.2, 1.8);
    addWindow(-332.05, 6, wz, -Math.PI / 2, 1.2, 1.8);
  }
  addWindow(-322, 6, -274.9, 0, 1.2, 1.8);
  addWindow(-322, 6, -289.1, Math.PI, 1.2, 1.8);
  sign('LIBRARY', '#ffd27a', -311.8, 10.8, -282, Math.PI / 2, 8, 'EST 1962');
  addCol(-332, -312, -289, -275); // library walls
  // Clock face on the east wall + 2 moving hands (separate meshes).
  {
    const faceGeo = new T.CylinderGeometry(1.6, 1.6, 0.2, 16);
    faceGeo.rotateZ(Math.PI / 2); // axis -> X, faces the quad
    add(clockFaceMat, faceGeo, xform(-311.8, 8.5, -282));
    const minGeo = new T.BoxGeometry(0.07, 1.2, 0.05);
    minGeo.translate(0, 0.55, 0);
    const hourGeo = new T.BoxGeometry(0.09, 0.8, 0.05);
    hourGeo.translate(0, 0.35, 0);
    const min = new T.Mesh(minGeo, clockHandMat);
    min.position.set(-311.55, 8.5, -282);
    const hour = new T.Mesh(hourGeo, clockHandMat);
    hour.position.set(-311.55, 8.5, -282);
    ctx.group.add(min);
    ctx.group.add(hour);
    tris.university += triOf(minGeo) + triOf(hourGeo);
    separateMeshes += 2;
    anim.clockMin = min;
    anim.clockHour = hour;
  }
  // Campus building 2 — SCIENCE (-258,-284), front faces the quad (-x).
  // ROUND 13 (W11): moved 8 m SOUTH (was -292). Its north face sat at
  // z=-298 — 3 m INTO the north ring road (surface 295..305). The new
  // north face is z=-290: 5 m clear of the road surface, 2.3 m clear
  // of the ring sidewalk (outer edge ≈-292.3). Door, windows, sign and
  // collider all move with it; the quad gap to ARTS stays 6 m.
  add(universityFacadeMat, boxGeo, xform(-258, 4.5, -284, 0, 16, 9, 12),
    { castShadow: true, receiveShadow: true });
  addGable(-258, -284, 16, 12, 9, 1.5, M.roofMat);
  add(M.darkWindowMat, doorGeo, xform(-266.05, 1.3, -284, -Math.PI / 2));
  for (const wz of [-288, -280]) {
    addWindow(-266.05, 5, wz, -Math.PI / 2, 1.2, 1.8);
    addWindow(-249.95, 5, wz, Math.PI / 2, 1.2, 1.8);
  }
  sign('SCIENCE', '#00e5ff', -266.1, 7.2, -284, -Math.PI / 2, 5);
  addCol(-266, -250, -290, -278);
  // Campus building 3 — ARTS (-258,-268), front faces the quad (-x).
  add(universityFacadeMat, boxGeo, xform(-258, 4, -268, 0, 16, 8, 12),
    { castShadow: true, receiveShadow: true });
  addGable(-258, -268, 16, 12, 8, 1.5, M.roofMat);
  add(M.darkWindowMat, doorGeo, xform(-266.05, 1.3, -268, -Math.PI / 2));
  for (const wz of [-272, -264]) {
    addWindow(-266.05, 4.5, wz, -Math.PI / 2, 1.2, 1.8);
    addWindow(-249.95, 4.5, wz, Math.PI / 2, 1.2, 1.8);
  }
  sign('ARTS', '#ff2d95', -266.1, 6.4, -268, -Math.PI / 2, 4);
  addCol(-266, -250, -274, -262);
  // Trees (6, quad corners + edges) + lamps (4, off the walk) + benches (2).
  // ROUND 13 (W11): the two north-edge trees stood ON the ring road
  // (z=-298) and (-246,-296) was 1 m into it — all three moved inside
  // the quad (clear of the walk, the cross path and every wall).
  addTree(-292, -262); addTree(-308, -260); addTree(-268, -262); addTree(-264, -258); // ROUND 13 (W22 F16): (-300,-260) was ON the west ring centreline — now west of the road
  addTree(-310, -268); addTree(-246, -288);
  // ROUND 13 (W11): the two north lamps sat on the ring-sidewalk outer
  // edge (z=-292) — moved 2 m south, still flanking the link road.
  addLamp(-275.4, -290); addLamp(-275.4, -268); addLamp(-284.6, -290); addLamp(-284.6, -268); // ROUND 13 (W22 F16b): 0.6 m outward, off the link edge lines
  addBench(-290, -272, Math.PI / 2); addBench(-270, -288, -Math.PI / 2);

  /* ================= PORT (360,0) r60 ================= */
  // Quay east of the promenade, water strip at the far east edge
  // (x 400..430). Promenade x 340, z -20..20 stays CLEAR.
  cur = 'port';
  add(concreteMat, boxGeo, xform(375, 0.07, -32.5, 0, 60, 0.15, 55), { receiveShadow: true }); // ROUND 13 (W22 F5d): quay split — north piece z -60..-5
  add(concreteMat, boxGeo, xform(375, 0.07, 32.5, 0, 60, 0.15, 55), { receiveShadow: true }); // south piece z 5..60; avenue corridor |z| < 5 stays open
  add(M.sidewalkMat, boxGeo, xform(340, 0.07, -13.5, 0, 8, 0.1, 17), { receiveShadow: true }); // ROUND 13 (W22 F5d): entrance sidewalk split z -22..-5
  add(M.sidewalkMat, boxGeo, xform(340, 0.07, 13.5, 0, 8, 0.1, 17), { receiveShadow: true }); // z 5..22
  // ROUND 13 (W22 F6): water split around the EW avenue corridor —
  // the old single plane (z -60..60) flooded the avenue's last 30 m.
  for (const wz of [-33, 33]) {
    const waterGeo = new T.PlaneGeometry(30, 54);
    add(waterMat, waterGeo, xform(415, 0.06, wz, 0, 1, 1, 1, -Math.PI / 2, 0));
  }
  // Dock office (348,-28), front faces +z (toward the promenade).
  add(M.houseWallMats[0], boxGeo, xform(348, 2.5, -28, 0, 10, 5, 8),
    { castShadow: true, receiveShadow: true });
  addGable(348, -28, 10, 8, 5, 1.2, M.roofMat);
  add(M.darkWindowMat, doorGeo, xform(348, 1.3, -23.9, 0));
  // ROUND 9: small canopy over the office door.
  add(concreteMat, boxGeo, xform(348, 2.9, -23.3, 0, 3.5, 0.2, 1.4), { castShadow: true });
  addWindow(345, 2.5, -23.9, 0); addWindow(351, 2.5, -23.9, 0);
  sign('HARBOUR OFFICE', '#00e5ff', 348, 4.2, -23.9, 0, 6);
  addCol(343, 353, -32, -24);
  // 2 cranes (375,±25): legs + top + jib + cable + hook + cab.
  const legGeo = boxGeo; // legs are plain boxes via xform scale
  function addCrane(cx, cz) {
    for (const [lx, lz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
      add(steelMat, legGeo, xform(cx + lx, 7, cz + lz, 0, 0.8, 14, 0.8), { castShadow: true });
    }
    add(steelMat, boxGeo, xform(cx, 14.5, cz, 0, 6.5, 2, 6.5), { castShadow: true });
    add(steelMat, boxGeo, xform(cx, 15.8, cz, 0, 22, 1.2, 1.2), { castShadow: true }); // jib
    add(steelMat, boxGeo, xform(cx - 13, 12, cz, 0, 0.15, 8, 0.15), { castShadow: true }); // cable
    add(steelMat, boxGeo, xform(cx - 13, 7.6, cz, 0, 1, 1, 1), { castShadow: true }); // hook
    add(M.darkWindowMat, boxGeo, xform(cx + 2, 13.2, cz + 3.6, 0, 3, 2.5, 0.3));
    add(beaconMat, beaconGeo, xform(cx, 16.6, cz));
    addCol(cx - 3, cx + 3, cz - 3, cz + 3); // crane base only (jib is 15 m up)
  }
  addCrane(375, -25);
  addCrane(375, 25);
  // Container stacks (coloured boxes, 2–3 high), clear of the promenade.
  let ci = 0;
  function addStack(cx, cz, n, rotY) {
    for (let k = 0; k < n; k++) {
      const m = containerMats[(ci + k) % containerMats.length];
      add(m, boxGeo, place(cx, cz, rotY, 1, 0, 1.3 + k * 2.6, 0, 0, 6, 2.6, 2.6),
        { castShadow: true });
    }
    rotAABB(cx, cz, 6, 2.6, rotY);
    ci++;
  }
  addStack(355, -48, 3, 0); addStack(355, -38, 2, 0);
  addStack(355, 38, 2, Math.PI / 2); addStack(355, 48, 3, Math.PI / 2);
  addStack(388, -40, 2, 0); addStack(388, 40, 3, 0);
  addStack(388, -15, 2, Math.PI / 2); addStack(388, 15, 2, Math.PI / 2);
  // Bollards along the quay edge.
  for (const bz of [-40, -15, 15, 40]) {
    add(steelMat, boxGeo, xform(398, 0.5, bz, 0, 0.5, 1, 0.5), { castShadow: true });
    addCol(397.7, 398.3, bz - 0.3, bz + 0.3);
  }
  // Lamps (west of the promenade slab) + trees (west of the lamps).
  addLamp(334, -15); addLamp(334, 8); addLamp(334, 15); // ROUND 13 (W22 F18): middle lamp was ON the EW avenue centreline — now south of it
  addTree(330, -30); addTree(330, 30); addTree(330, 8); // ROUND 13 (W22 F18): middle tree was ON the EW avenue centreline — now south of it

  /* ================= STADIUM (280,280) r55 ================= */
  // Square bowl ring (48x48, walls 10 m) with a 12 m entrance gap in
  // the south wall; the field in the middle is open and walkable.
  // R15F W18 (premium rebuild, owner order 5 Dec): GRAND CITY FOOTBALL
  // STADIUM — the R9 bowl now has a second-tier deck over the lower
  // stands on all four sides (slab y 3.6..3.95, so the lower rows'
  // crowd heads clear it), a seated crowd on every row (merged full
  // figures, 180 tris each, R31 — was 32-tris legless/headless figures),
  // a big scoreboard on the north wall, a grandstand roof over the west
  // stand, and the two missing corner towers (SW/SE). Design model:
  // National Stadium Karachi / Islamabad (inspiration ONLY — no real
  // names, logos or branding). NOTHING moves: pitch, goals, entrance
  // gap, goal-gap walkway and mission targets (280,280)/(270,270) stay
  // exactly where they were.
  // ROUND 13 (W11): the WHOLE bowl moved 14 m NW — centre (280,280)
  // -> (266,266). The old south wall (z 302..304) and east wall
  // (x 302..304) sat INSIDE the ring roads (surface 295..305); the new
  // walls (z/x 288..290) stand 5 m clear of the road surface and 2.3 m
  // clear of the ring sidewalks (outer edge ≈292.3). The district
  // centre (280,280) is UNCHANGED — only the bowl content moved, and
  // the mission targets (280,280)/(270,270) stay on the pitch.
  // Concourse z 246, x 246..286: slab only — Round 9 stands sit on it
  // except the goal gap (x 258..274), which stays CLEAR as the walkway.
  // The stadium link road (city-roads.js, W10) must move with the bowl:
  // x 280 -> 266, z 260..300 -> 246..300 — see r13-w11-notes.md SPEC.
  cur = 'stadium';
  const CX = 266, CZ = 266; // ROUND 13 bowl centre (was 280,280)
  add(fieldMat, boxGeo, xform(CX, 0.06, CZ, 0, 44, 0.1, 44), { receiveShadow: true });
  add(paintMat, boxGeo, xform(CX, 0.12, CZ, 0, 0.4, 0.02, 30));
  add(paintMat, boxGeo, xform(CX, 0.12, CZ, 0, 30, 0.02, 0.4));
  // ROUND 9 — the field read empty from ground level. Pitch markings
  // (30x30 pitch, x/z 251..281), goals at both ends, stepped stands
  // on all four sides so the bowl does not look empty. Markings sit at
  // y 0.145 — just above the 0.12 halfway lines (tops at 0.13), so
  // nothing z-fights. Goals and markings have NO colliders (the ball
  // / player walks through); stands DO (6 new colliders below).
  // Centre circle + corner arcs: ONE ring geometry each, flat
  // (rotateX baked in), so all 4 arcs share one merged mesh.
  const circleGeo = new T.RingGeometry(4.5, 4.9, 40);
  circleGeo.rotateX(-Math.PI / 2);
  add(paintMat, circleGeo, xform(CX, 0.145, CZ, 0));
  const arcGeo = new T.RingGeometry(1, 1.4, 12, 1, 0, Math.PI / 2);
  arcGeo.rotateX(-Math.PI / 2); // baked arc spans world +X -> -Z
  add(paintMat, arcGeo, xform(251, 0.145, 281, 0)); // SW corner
  add(paintMat, arcGeo, xform(281, 0.145, 281, Math.PI / 2)); // SE
  add(paintMat, arcGeo, xform(281, 0.145, 251, Math.PI)); // NE
  add(paintMat, arcGeo, xform(251, 0.145, 251, -Math.PI / 2)); // NW
  // Penalty + goal boxes, both ends (goal lines z 251 north / 281 south).
  for (const s of [1, -1]) { // s=+1 north end, s=-1 south end
    const gl = CZ - s * 15; // goal line z (251 / 281)
    const dir = s; // penalty box extends into the pitch from the line
    add(paintMat, boxGeo, xform(258, 0.145, gl + dir * 3.5, 0, 0.4, 0.02, 7));
    add(paintMat, boxGeo, xform(274, 0.145, gl + dir * 3.5, 0, 0.4, 0.02, 7));
    add(paintMat, boxGeo, xform(CX, 0.145, gl + dir * 7, 0, 16.4, 0.02, 0.4));
    add(paintMat, boxGeo, xform(261, 0.145, gl + dir * 1.5, 0, 0.4, 0.02, 3));
    add(paintMat, boxGeo, xform(271, 0.145, gl + dir * 1.5, 0, 0.4, 0.02, 3));
    add(paintMat, boxGeo, xform(CX, 0.145, gl + dir * 3, 0, 10.4, 0.02, 0.4));
    add(paintMat, boxGeo, xform(CX, 0.145, gl + dir * 4.5, 0, 0.3, 0.02, 0.3)); // penalty spot
  }
  // Goals (7.5 m wide, 2.44 m high) on the goal lines.
  for (const gz of [251, 281]) {
    add(paintMat, boxGeo, xform(262.25, 1.22, gz, 0, 0.12, 2.44, 0.12));
    add(paintMat, boxGeo, xform(269.75, 1.22, gz, 0, 0.12, 2.44, 0.12));
    add(paintMat, boxGeo, xform(CX, 2.5, gz, 0, 7.62, 0.12, 0.12));
  }
  // Stepped stands: 3 rows rising toward the walls, concrete steps +
  // alternating white / grey seat strips. East + west run the full
  // 36 m; north + south run in two 12 m segments, leaving the gap
  // behind each goal (x 258..274) clear — and the south gap doubles
  // as the walkway from the entrance (x 260..272) to the field.
  function addStandRow(cx, cz, w, d, h, stripMat, sw, sd) {
    add(concreteMat, boxGeo, xform(cx, h / 2, cz, 0, w, h, d), { castShadow: true });
    add(stripMat, boxGeo, xform(cx, h + 0.04, cz, 0, sw, 0.08, sd), { castShadow: true });
  }
  const seatMats = [paintMat, steelMat, paintMat];
  for (let k = 0; k < 3; k++) {
    const h = 0.9 * (k + 1);
    addStandRow(282.6 + k * 1.8, CZ, 1.6, 36, h, seatMats[k], 1.2, 35); // east
    addStandRow(249.4 - k * 1.8, CZ, 1.6, 36, h, seatMats[k], 1.2, 35); // west
    for (const sx of [252, 280]) {
      addStandRow(sx, 249.4 - k * 1.8, 12, 1.6, h, seatMats[k], 11, 1.2); // north
      addStandRow(sx, 282.6 + k * 1.8, 12, 1.6, h, seatMats[k], 11, 1.2); // south
    }
  }
  addCol(281.8, 287.0, 248, 284); // east stands
  addCol(245.0, 250.2, 248, 284); // west stands
  addCol(246, 258, 245.0, 250.2); // north stands, west segment
  addCol(274, 286, 245.0, 250.2); // north stands, east segment
  addCol(246, 258, 281.8, 287.0); // south stands, west segment
  addCol(274, 286, 281.8, 287.0); // south stands, east segment
  // R15F W18 — UPPER TIER: a deck over the lower rows' back half on
  // all four sides (slab y 3.6..3.95 + 2 seat rows at 4.45 / 5.35, on
  // back columns; the lower rows' crowd heads top out at 3.53, so they
  // clear the slab). Deck rows sit ON the deck (baseY 3.95).
  function addDeckRow(cx, cz, w, d, baseY, h, stripMat, sw, sd) {
    add(concreteMat, boxGeo, xform(cx, baseY + h / 2, cz, 0, w, h, d), { castShadow: true });
    add(stripMat, boxGeo, xform(cx, baseY + h + 0.04, cz, 0, sw, 0.08, sd), { castShadow: true });
  }
  // East deck.
  add(concreteMat, boxGeo, xform(285.4, 3.775, CZ, 0, 3.6, 0.35, 36), { castShadow: true });
  add(steelMat, boxGeo, xform(283.6, 3.775, CZ, 0, 0.12, 0.35, 36)); // fascia
  addDeckRow(284.8, CZ, 1.6, 36, 3.95, 0.5, paintMat, 1.2, 35);
  addDeckRow(286.4, CZ, 1.6, 36, 3.95, 1.4, steelMat, 1.2, 35);
  for (const colZ of [250, 259, 268, 277, 284]) {
    add(concreteMat, boxGeo, xform(287.4, 1.8, colZ, 0, 0.4, 3.6, 0.4), { castShadow: true });
  }
  // West deck.
  add(concreteMat, boxGeo, xform(246.6, 3.775, CZ, 0, 3.6, 0.35, 36), { castShadow: true });
  add(steelMat, boxGeo, xform(248.4, 3.775, CZ, 0, 0.12, 0.35, 36)); // fascia
  addDeckRow(247.2, CZ, 1.6, 36, 3.95, 0.5, paintMat, 1.2, 35);
  addDeckRow(245.6, CZ, 1.6, 36, 3.95, 1.4, steelMat, 1.2, 35);
  for (const colZ of [250, 259, 268, 277, 284]) {
    add(concreteMat, boxGeo, xform(244.6, 1.8, colZ, 0, 0.4, 3.6, 0.4), { castShadow: true });
  }
  // North + south deck segments.
  for (const sx of [252, 280]) {
    add(concreteMat, boxGeo, xform(sx, 3.775, 246.8, 0, 12, 0.35, 3.6), { castShadow: true });
    add(steelMat, boxGeo, xform(sx, 3.775, 248.6, 0, 12, 0.35, 0.12)); // fascia
    addDeckRow(sx, 247.6, 12, 1.6, 3.95, 0.5, paintMat, 11, 1.2);
    addDeckRow(sx, 246.0, 12, 1.6, 3.95, 1.4, steelMat, 11, 1.2);
    for (const colX of [sx - 5, sx + 5]) {
      add(concreteMat, boxGeo, xform(colX, 1.8, 245.4, 0, 0.4, 3.6, 0.4), { castShadow: true });
    }
    add(concreteMat, boxGeo, xform(sx, 3.775, 285.2, 0, 12, 0.35, 3.6), { castShadow: true });
    add(steelMat, boxGeo, xform(sx, 3.775, 283.6, 0, 12, 0.35, 0.12)); // fascia
    addDeckRow(sx, 284.8, 12, 1.6, 3.95, 0.5, paintMat, 11, 1.2);
    addDeckRow(sx, 286.4, 12, 1.6, 3.95, 1.4, steelMat, 11, 1.2);
    for (const colX of [sx - 5, sx + 5]) {
      add(concreteMat, boxGeo, xform(colX, 1.8, 286.6, 0, 0.4, 3.6, 0.4), { castShadow: true });
    }
  }
  // R31 — CROWD: FULL seated figures on every stand row (lower +
  // deck), same builder as the cricket ground (see
  // r31-stadium-crowd-notes.md): hips, torso, arms, neck, head, hair,
  // thighs, shins, shoes — 13 parts, 180 tris each, 15 shared buckets.
  // Facing is toward the pitch: east rows face west (-PI/2), west
  // rows east (PI/2), north rows south (0), south rows north (PI), so
  // legs project toward the pitch. Deck-A rows use
  // addDeckASeatedFigure (same parts, feet resting on the deck-slab
  // top — the full-length leg would bury both shoes in the slab, see
  // the note above that builder). Spacing 1.4 m, ~65% fill (seeded
  // rand, stable layout — same seed 9876 as the old crowd).
  const crowdStats = { count: 0, deckA: 0, shirts: new Set(), skins: new Set(), bottoms: new Set(), hairs: new Set(), combos: new Set() };
  {
    const rnd = crowdRand(9876);
    let crowdCount = 0;
    const crowdRow = (x0, z0, x1, z1, seatY, ry, deckA = false) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / 1.4);
      for (let i = 0; i <= n; i++) {
        const t = n === 0 ? 0 : i / n;
        continue; // REMOVE-FIRST (R34): no robot crowd figures — every seat stays empty until real seated humans exist.
        const build = deckA ? addDeckASeatedFigure : addFullSeatedCrowdFigure;
        const v = build(ctx, x0 + (x1 - x0) * t, seatY, z0 + (z1 - z0) * t, ry,
          Math.floor(rnd() * 6), Math.floor(rnd() * 2),
          Math.floor(rnd() * 4), Math.floor(rnd() * 2));
        crowdStats.shirts.add(v.shirt); crowdStats.skins.add(v.skin);
        crowdStats.bottoms.add(v.bottom); crowdStats.hairs.add(v.hair);
        crowdStats.combos.add(`${v.shirt}/${v.skin}/${v.bottom}/${v.hair}`);
        if (deckA) crowdStats.deckA++;
        crowdCount++;
      }
    };
    for (let k = 0; k < 3; k++) {
      crowdRow(282.25 + k * 1.8, 249, 282.25 + k * 1.8, 283, 0.9 * (k + 1) + 0.08, -Math.PI / 2); // east lower
      crowdRow(249.75 - k * 1.8, 249, 249.75 - k * 1.8, 283, 0.9 * (k + 1) + 0.08, Math.PI / 2); // west lower
      for (const sx of [247, 275]) {
        crowdRow(sx, 249.75 - k * 1.8, sx + 10, 249.75 - k * 1.8, 0.9 * (k + 1) + 0.08, 0); // north lower
        crowdRow(sx, 282.25 + k * 1.8, sx + 10, 282.25 + k * 1.8, 0.9 * (k + 1) + 0.08, Math.PI); // south lower
      }
    }
    crowdRow(284.45, 249, 284.45, 283, 4.53, -Math.PI / 2, true); // east deck A (feet on slab)
    crowdRow(286.05, 249, 286.05, 283, 5.43, -Math.PI / 2); // east deck B
    crowdRow(247.55, 249, 247.55, 283, 4.53, Math.PI / 2, true); // west deck A (feet on slab)
    crowdRow(245.95, 249, 245.95, 283, 5.43, Math.PI / 2); // west deck B
    for (const sx of [247, 275]) {
      crowdRow(sx, 247.95, sx + 10, 247.95, 4.53, 0, true); // north deck A (feet on slab)
      crowdRow(sx, 246.35, sx + 10, 246.35, 5.43, 0); // north deck B
      crowdRow(sx, 284.45, sx + 10, 284.45, 4.53, Math.PI, true); // south deck A (feet on slab)
      crowdRow(sx, 286.05, sx + 10, 286.05, 5.43, Math.PI); // south deck B
    }
    tris.stadium += crowdCount * SEATED_CROWD_TRIS_PER_FIGURE; // crowd figures bypass add()
    const cm = getCrowdMats();
    for (const m of [...cm.shirt, ...cm.skin, cm.hair]) bucketMats.stadium.add(m);
    const parts = getSeatedCrowdParts(T);
    for (const m of [...parts.bottoms, parts.shoes, ...parts.hairs]) bucketMats.stadium.add(m);
    crowdStats.count = crowdCount;
  }
  // R15F W18 — GRANDSTAND ROOF over the west stand (cantilevered from
  // columns at the back, x 244.5, so no post stands in the field).
  add(steelMat, boxGeo, xform(247.5, 7.5, CZ, 0, 8, 0.3, 38, 0, 0, -0.1), { castShadow: true });
  for (const colZ of [250, 259, 268, 277, 284]) {
    add(steelMat, boxGeo, xform(244.5, 3.75, colZ, 0, 0.35, 7.5, 0.35), { castShadow: true });
  }
  // Bowl walls.
  add(concreteMat, boxGeo, xform(CX, 5, 243, 0, 48, 10, 2), { castShadow: true });
  addCol(242, 290, 242, 244); // north wall
  add(concreteMat, boxGeo, xform(251, 5, 289, 0, 18, 10, 2), { castShadow: true });
  addCol(242, 260, 288, 290); // south wall, west of the entrance
  add(concreteMat, boxGeo, xform(281, 5, 289, 0, 18, 10, 2), { castShadow: true });
  addCol(272, 290, 288, 290); // south wall, east of the entrance
  add(concreteMat, boxGeo, xform(243, 5, CZ, 0, 2, 10, 44), { castShadow: true });
  addCol(242, 244, 242, 290); // west wall
  add(concreteMat, boxGeo, xform(289, 5, CZ, 0, 2, 10, 44), { castShadow: true });
  addCol(288, 290, 242, 290); // east wall
  // Wall caps + corner towers (silhouette, no extra colliders needed
  // beyond the walls — the towers sit on the wall corners).
  // R15F W18: all four corners now (SW/SE added — was NW/NE only).
  add(steelMat, boxGeo, xform(CX, 10.2, 243, 0, 48, 0.4, 2.4), { castShadow: true });
  add(steelMat, boxGeo, xform(CX, 10.2, 289, 0, 48, 0.4, 2.4), { castShadow: true });
  for (const [tx, tz] of [[243, 243], [289, 243], [243, 289], [289, 289]]) {
    add(concreteMat, boxGeo, xform(tx, 7, tz, 0, 4, 14, 4), { castShadow: true });
  }
  // R15F W18: the stadium's name — GRAND CITY FOOTBALL STADIUM
  // (fictional, no real names/brands). Short form on the plates (the
  // full 27-letter name overflows the sign texture's minimum size).
  sign('FOOTBALL STADIUM', '#ffd27a', CX, 12.5, 290.2, 0, 14, 'GRAND CITY');
  sign('FOOTBALL STADIUM', '#00e5ff', CX, 12.5, 241.8, Math.PI, 10, 'GRAND CITY');
  // R15F W18 — BIG SCOREBOARD on the north wall (inside face), above
  // the goal-gap walkway: dark panel + a static score sign.
  add(steelMat, boxGeo, xform(CX, 8, 244.2, 0, 12, 6, 0.3), { castShadow: true });
  sign('GC 2 - 1 RS', '#ffd27a', CX, 8, 244.45, 0, 10, 'GRAND CITY STADIUM');
  // 4 floodlight TOWERS (outside the bowl) + glowing head clusters.
  // R15F W18: 24 m poles (was 18 m) with a crossarm and a 3x2 cluster
  // of glow heads facing the field. The shared floodMat still pulses
  // in the district update(), so the new heads pulse too.
  // ROUND 13 (W11): re-sited with the bowl — the old SE/SW poles stood
  // on the ring roads' far side and the NE pole on the east sidewalk.
  // Each new pole is ≥0.6 m clear of the walls and ≥0.9 m clear of the
  // ring sidewalks, and clear of the corner towers.
  const floodPoleGeo = new T.CylinderGeometry(0.3, 0.45, 24, 8);
  const floodHeadGeo = new T.PlaneGeometry(1.3, 0.9);
  for (const [fx, fz] of [[238, 238], [289, 238], [238, 289], [291, 291]]) {
    add(steelMat, floodPoleGeo, xform(fx, 12, fz), { castShadow: true });
    const ry = Math.atan2(CX - fx, CZ - fz);
    add(steelMat, boxGeo, xform(fx + Math.sin(ry) * 0.4, 23.5, fz + Math.cos(ry) * 0.4, ry, 3.6, 0.8, 0.6), { castShadow: true }); // crossarm
    const px = Math.cos(ry), pz = -Math.sin(ry); // crossarm axis
    for (const off of [-1.2, 0, 1.2]) {
      for (const hy of [23.3, 24.1]) {
        add(floodMat, floodHeadGeo,
          xform(fx + Math.sin(ry) * 0.75 + px * off, hy, fz + Math.cos(ry) * 0.75 + pz * off, ry));
      }
    }
    addCol(fx - 0.45, fx + 0.45, fz - 0.45, fz + 0.45); // pole
  }
  // Parking lot (south, x 246..286, z 310..326) — slab + bay lines.
  // ROUND 13 (W11): moved with the bowl (was x 260..300). It sits
  // across the south ring road from the stadium, 5 m clear of it.
  // The asphalt pad + curbs for this lot live in modules/city-parking.js.
  add(concreteMat, boxGeo, xform(CX, 0.05, 318, 0, 40, 0.1, 16), { receiveShadow: true });
  for (let i = 0; i < 8; i++) {
    add(paintMat, boxGeo, xform(248 + i * 5, 0.12, 318, 0, 0.15, 0.02, 12));
  }
  // Concourse slab (z 246, x 246..286) — Round 9 stands sit on it except
  // the goal gap (x 258..274), which stays CLEAR as the walkway.
  add(M.sidewalkMat, boxGeo, xform(CX, 0.07, 246, 0, 40, 0.1, 4), { receiveShadow: true });
  // Trees (4, outside the bowl) + lamps (3, off the concourse).
  // ROUND 13 (W11): the old trees/lamp stood INSIDE the new field —
  // re-sited west + north of the bowl, clear of the walls and the link.
  addTree(236, 258); addTree(236, 278); addTree(252, 236); addTree(280, 236);
  addLamp(266, 236); addLamp(310, 260); addLamp(280, 310);

  /* ================= INDUSTRIAL (-300,280) r60 ================= */
  // 3 factory halls west of the road, silos between halls and road,
  // containers east of the road. Main road x -280, z 260..300 clear.
  cur = 'industrial';
  add(concreteMat, boxGeo, xform(-320, 0.05, 280, 0, 30, 0.1, 60), { receiveShadow: true }); // ROUND 13 (W22 F5c): yard split — west of ring x -335..-305
  add(concreteMat, boxGeo, xform(-280, 0.05, 263, 0, 30, 0.1, 26), { receiveShadow: true }); // east piece z 250..276
  add(concreteMat, boxGeo, xform(-280, 0.05, 289.5, 0, 30, 0.1, 11), { receiveShadow: true }); // east piece z 284..295 — ROUND 13 (W13): the 284..310 piece still buried the SOUTH ring (295..305); split again
  add(concreteMat, boxGeo, xform(-280, 0.05, 307.5, 0, 30, 0.1, 5), { receiveShadow: true }); // east piece z 305..310, south of the ring; stub corridor 276..284 + ring corridors stay open
  function addHall(hx, hz, w, d, h, label, color) {
    add(industrialFacadeMat, boxGeo, xform(hx, h / 2, hz, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    addGable(hx, hz, w, d, h, 1.6, M.roofMat);
    // Big loading door + lit windows on the east (road-facing) face.
    add(M.darkWindowMat, new T.PlaneGeometry(4, 4.5), xform(hx + w / 2 + 0.05, 2.25, hz, Math.PI / 2));
    // ROUND 9: canopy over the loading door (steel, 0.4 m above the
    // 4.5 m door top), so the entrance reads as a real loading bay.
    add(steelMat, boxGeo, xform(hx + w / 2 + 1.3, 4.9, hz, 0, 2.5, 0.25, 6), { castShadow: true });
    for (const wz of [-4, 4]) {
      addWindow(hx + w / 2 + 0.05, h * 0.65, hz + wz, Math.PI / 2, 1.4, 1.6);
      addWindow(hx - w / 2 - 0.05, h * 0.65, hz + wz, -Math.PI / 2, 1.4, 1.6);
    }
    // Roof vents.
    for (const vx of [-6, 0, 6]) {
      add(steelMat, boxGeo, xform(hx + vx, h + 0.8, hz, 0, 1.6, 1.2, 1.6), { castShadow: true });
    }
    sign(label, color, hx + w / 2 + 0.06, h - 1.5, hz, Math.PI / 2, 7);
    addCol(hx - w / 2, hx + w / 2, hz - d / 2, hz + d / 2);
  }
  addHall(-317, 268, 22, 14, 9, 'FACTORY', '#ffd27a'); // ROUND 13 (W22 F4): 2 m west — east face -306, 1 m clear of the west ring edge -305
  addHall(-317, 296, 22, 14, 9, 'WORKS', '#00e5ff');
  addHall(-317, 282, 22, 10, 7, 'DEPOT', '#ff2d95');
  // Chimneys (2) with blinking beacons.
  const chimGeo = new T.CylinderGeometry(1.2, 1.5, 18, 10);
  for (const [chx, chz] of [[-330, 268], [-330, 296]]) {
    add(concreteMat, chimGeo, xform(chx, 9, chz), { castShadow: true });
    add(steelMat, boxGeo, xform(chx, 18.3, chz, 0, 3, 0.6, 3), { castShadow: true });
    add(beaconMat, beaconGeo, xform(chx, 19, chz));
    addCol(chx - 1.5, chx + 1.5, chz - 1.5, chz + 1.5);
  }
  // Silos (3) between the halls and the road.
  const siloGeo = new T.CylinderGeometry(2, 2, 10, 10);
  const siloRoofGeo = new T.ConeGeometry(2.2, 1.5, 10);
  for (const sz of [262, 270, 288]) { // ROUND 13 (W22 F3): 280 was ON the stub, 298 ON the south ring — gap 284..295 fits both
    add(steelMat, siloGeo, xform(-292, 5, sz), { castShadow: true });
    add(steelMat, siloRoofGeo, xform(-292, 10.75, sz), { castShadow: true });
    addCol(-294, -290, sz - 2, sz + 2);
  }
  // Container stacks: east of the road + 2 west of the halls.
  ci = 0;
  function addIndStack(cx, cz, n, rotY) {
    for (let k = 0; k < n; k++) {
      const m = containerMats[(ci + k) % containerMats.length];
      add(m, boxGeo, place(cx, cz, rotY, 1, 0, 1.3 + k * 2.6, 0, 0, 6, 2.6, 2.6),
        { castShadow: true });
    }
    rotAABB(cx, cz, 6, 2.6, rotY);
    ci++;
  }
  addIndStack(-265, 268, 2, 0); addIndStack(-265, 282, 3, Math.PI / 2); addIndStack(-265, 286, 2, 0); // ROUND 13 (W22 F3c): stack was ON the south ring — now z 286..291, 3.8 m clear
  addIndStack(-340, 268, 2, 0); addIndStack(-340, 296, 2, Math.PI / 2);
  // Lamps (west edge of the road) + trees (3, district corners).
  addLamp(-288, 265); addLamp(-272, 280); addLamp(-288, 290); // ROUND 13 (W22 F3): lamps off the stub / ring edge
  addTree(-340, 310); addTree(-262, 310); addTree(-262, 252);

  const meshCount = new Set([...bucketMats.airport, ...bucketMats.university, ...bucketMats.port,
    ...bucketMats.stadium, ...bucketMats.industrial]).size;
  const result = {
    districts,
    colliders,
    tris,
    meshes: { bucketMaterials: meshCount, separate: separateMeshes },
    facadeMats,
    update,
    getLibraryClock, // ROUND 13 (W47): library-clock reading (harness/debug)
    // R31: full seated football crowd — count / tris / variety (harness check).
    crowd: {
      count: crowdStats.count,
      deckA: crowdStats.deckA,
      trisPerFigure: SEATED_CROWD_TRIS_PER_FIGURE,
      buckets: SEATED_CROWD_BUCKETS,
      shirts: crowdStats.shirts.size, skins: crowdStats.skins.size,
      bottoms: crowdStats.bottoms.size, hairs: crowdStats.hairs.size,
      combos: crowdStats.combos.size,
    },
  };
  // Same function, reachable as districts.update for the coordinator.
  districts.update = update;
  return result;
}
