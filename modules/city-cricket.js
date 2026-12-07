/**
 * Grand City Chase — CRICKET GROUND (Worker W7, Round 12)
 * =======================================================
 * A DEDICATED cricket ground in the NE quadrant — the existing Stadium
 * (280,280) is a FOOTBALL stadium (goals, penalty boxes, mission
 * targets) and stays untouched. This ground is its own named location:
 *   centre (246,-240), square walls x 201..291, z -285..-195 (90x90).
 *   East wall (x=291) sits 4 m from the east ring road (surface
 *   x 295..305); the entrance gap in the east wall (z -244..-236)
 *   opens straight onto that road (sidewalk/curb in between have no
 *   colliders, same as every road crossing in the city).
 *   West edge x=201 is 21 m east of the airport apron (ends x 180);
 *   north edge z=-285 is 10 m from the north ring road (z -305..-295).
 *
 *   export function buildCricketGround(ctx) -> {
 *     colliders, tris, meshes, facadeMats,
 *     cricket: { center, gate, pitch, npcSpots }, npcSpots }
 *
 * R15F W18 (premium rebuild, owner order 5 Dec): the plain R12 ground
 * is now GRAND CITY CRICKET STADIUM — stands RING the field (new east
 * stands flanking the gate + a second-tier deck on all four sides),
 * a seated crowd in the stands (R31: FULL seated figures — torso,
 * arms, head + hair, hips, thighs, shins, shoes; 180 tris each,
 * 15 shared buckets), 24 m floodlight towers with head clusters, a big scoreboard
 * on the north side (structure here; the LIVE score is painted by
 * modules/city-cricket-match.js), a two-storey pavilion with a balcony,
 * a grandstand roof over the west stand, flags on the walls, and a
 * TICKETS booth outside the east gate (entry is gated on a ticket —
 * the barrier itself lives in the match module, not here).
 * Design model: National Stadium Karachi / Islamabad (inspiration
 * ONLY — no real names, logos or branding anywhere).
 *
 * Contents: ground slab + outfield oval (r 40) + boundary rope ring
 * (r 36) + pitch (20.12 x 3.05, N-S) with crease lines + wickets
 * (3 stumps + bails each end) + low boundary walls with an east gate
 * (posts + lintel + 'CRICKET STADIUM / GRAND CITY' sign) + stepped stands on the
 * west / north / south sides + sight screens behind both wickets +
 * scoreboard ('PAK 120/3') + pavilion + 4 floodlights + 4 trees +
 * 2 lamps + entrance apron to the ring road.
 *
 * NPC spots are EXPORTED (CRICKET_NPC_SPOTS) for W1 — this module
 * places NO people (city-people.js is not ours). All spots were
 * checked walkable (not inside any collider) in the harness.
 * No new lights, no new facade materials (warm windows use the shared
 * warmWindowMat, already day/night synced by world.js). Static
 * geometry in buckets; signs via ctx.addSign. Offline, no sign-in.
 */

// Tri counts: box 12, plane 2, cylinder(n seg) 4n, circle(n) n,
// ring(n) 2n, icosahedron(0) 20.
import { placeFurniture } from './city-furniture.js'; // ROUND 13 (W29 Phase 1): real GLB trees
// R15F W18 (premium stadium rebuild): deterministic crowd random
// (city-shared.js) + the shared shirt/skin mats, so the crowd shares
// buckets with the football stadium. The seated FIGURE itself is built
// HERE (addFullSeatedCrowdFigure, R31) — NOT by city-shared.js
// addCrowdFigure, which is torso+arms+head only (no legs/feet) AND
// mixes an indexed neck box with non-indexed head icosahedra in the
// skin buckets, so world.js flushMerges drops the whole skin bucket
// (mergeGeometries returns null on mixed indexed-ness) and the crowd
// renders HEADLESS. The R31 builder keeps every bucket single
// indexed-ness (boxes in box buckets, icosahedra in icosa buckets).
import { crowdRand, getCrowdMats } from './city-shared.js';

/* ------------------------------------------------------------------ */
/* R31 — FULL SEATED CROWD FIGURE (owner verdict 6 Dec 01:07 PKT:    */
/* street NPCs approved, stadium crowd NOT — seated figures looked    */
/* incomplete/cropped). A seated person must show chest, legs,       */
/* varied colours, all parts distinct. One figure, all parts:        */
/*   hips + torso + 2 arms (shirt) | neck + head (skin, ICOSAHEDRA   */
/*   only — never a box in a skin bucket, see above) | hair cap       */
/*   (icosahedron) | 2 thighs + 2 shins (bottoms) | 2 shoes.          */
/* 180 tris / figure (boxes 120 + icosahedra 60), shared unit-box +   */
/* shared head geometry, 15 shared material buckets TOTAL for the    */
/* whole stand (6 shirt + 2 skin + 4 bottoms + 1 shoe + 2 hair).     */
/* No skinned Mixamo humans: ~450 of those would cost ~700 draw      */
/* calls + ~1M tris (122 street NPCs already cost ~830k tris) — the  */
/* simple articulated figure is the perf-safe form, and every part   */
/* is a real 3D volume, not a cropped torso. Per-figure LOD is not   */
/* possible inside merged buckets; the perf lever is shared geo/mats */
/* + city-merge.js 128 m spatial cells (frustum-culled per cell).    */
/*                                                                     */
/* SEAT GEOMETRY — why the figure sits 0.20 m forward of the row     */
/* centre: stand blocks are 1.6 m deep, spaced 1.8 m, riser 0.9 m.    */
/* Hips sit near the front edge of the seat strip (strip is 1.2 m     */
/* deep, hips at +0.55 from the block centre, inside it); thighs run  */
/* forward 0.46 m so the knees clear the block's front face (+0.80);  */
/* shins drop 0.84 m to shoes that rest just above the step below     */
/* (front-row feet touch the ground, upper rows hover ~0.1 m over    */
/* the tread — invisible at stand-viewing distance). Shins/feet      */
/* NEVER intersect the block they sit on or the row in front.        */
/*   addFullSeatedCrowdFigure(ctx, x, seatY, z, ry, shirtIdx,        */
/*   skinIdx, bottomIdx, hairIdx) — (x, z) is the ROW position (as    */
/*   passed by crowdRow), seatY the seat-strip top, ry the facing     */
/*   (rotY 0 = +z/south, PI/2 = +x/east, PI = -z/north, -PI/2 =       */
/*   -x/west). Returns the resolved variety indices.                  */
/* ------------------------------------------------------------------ */
let _seatedCrowdParts = null;
export function getSeatedCrowdParts(T) {
  if (_seatedCrowdParts) return _seatedCrowdParts;
  const cm = getCrowdMats();
  _seatedCrowdParts = {
    headGeo: new T.IcosahedronGeometry(0.13, 0), // non-indexed: ONLY icosahedra share its buckets
    // Bottoms (trousers / shalwar): navy, charcoal, brown, cream.
    bottoms: [0x22304f, 0x3a3a3a, 0x5a3a22, 0xe6ddc8].map(
      (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9 })),
    shoes: new T.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 }),
    // Hair: shared black (same bucket as the football crowd's hair) +
    // grey (older spectators). Both buckets hold icosahedra only.
    hairs: [cm.hair, new T.MeshStandardMaterial({ color: 0x8f8f8f, roughness: 0.9 })],
  };
  return _seatedCrowdParts;
}
export function addFullSeatedCrowdFigure(ctx, x, seatY, z, ry, shirtIdx, skinIdx, bottomIdx, hairIdx) {
  const T = ctx.THREE;
  const parts = getSeatedCrowdParts(T);
  const cm = getCrowdMats();
  const shirt = cm.shirt[shirtIdx % cm.shirt.length];
  const skin = cm.skin[skinIdx % cm.skin.length];
  const bottom = parts.bottoms[bottomIdx % parts.bottoms.length];
  const hair = parts.hairs[hairIdx % parts.hairs.length];
  // Local frame: +Z forward (toward the pitch), +X right.
  const fx = Math.sin(ry), fz = Math.cos(ry);
  const rx = Math.cos(ry), rz = -Math.sin(ry);
  // Hips sit 0.20 m forward of the row position (see SEAT GEOMETRY).
  const hx = x + fx * 0.20, hz = z + fz * 0.20;
  // part(mat, geo, localX, localY, localZ, sx, sy, sz): local offsets
  // are rotated into world space by the facing (ry).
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
  part(bottom, B, 0.11, 0.06, 0.23, 0.13, 0.14, 0.46);    // right thigh
  part(bottom, B, -0.11, -0.40, 0.46, 0.12, 0.88, 0.13);  // left shin
  part(bottom, B, 0.11, -0.40, 0.46, 0.12, 0.88, 0.13);   // right shin
  part(parts.shoes, B, -0.11, -0.82, 0.51, 0.13, 0.09, 0.28); // left shoe
  part(parts.shoes, B, 0.11, -0.82, 0.51, 0.13, 0.09, 0.28);  // right shoe
  return {
    shirt: shirtIdx % cm.shirt.length, skin: skinIdx % cm.skin.length,
    bottom: bottomIdx % parts.bottoms.length, hair: hairIdx % parts.hairs.length,
  };
}
export const SEATED_CROWD_TRIS_PER_FIGURE = 180; // 10 boxes x 12 + 3 icosahedra x 20
export const SEATED_CROWD_BUCKETS = 15; // 6 shirt + 2 skin + 4 bottoms + 1 shoes + 2 hair

export function buildCricketGround(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const M = ctx.mats;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketMats.add(mat);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2; // the addSign plane
    separateMeshes++;
  }

  /* ---------- Own materials (one instance each, shared in-bucket) ---------- */
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const whiteMat = new T.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.6 });
  const paintMat = new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const groundMat = new T.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.95 });
  const outfieldMat = new T.MeshStandardMaterial({ color: 0x3f9140, roughness: 0.95 });
  const pitchMat = new T.MeshStandardMaterial({ color: 0xc2a878, roughness: 0.9 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x9a7b4f, roughness: 0.8 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x1a2a1a, roughness: 0.9 });
  const boardMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const seatRedMat = new T.MeshStandardMaterial({ color: 0xc02020, roughness: 0.7 });
  const floodMat = new T.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.8, side: T.DoubleSide });

  /* ---------- Shared local geometries ---------- */
  const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.4, 6);
  const leafGeo = new T.IcosahedronGeometry(1.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket.
  const poleGeo = new T.CylinderGeometry(0.09, 0.12, 5.2, 6);
  const ovalGeo = new T.CircleGeometry(40, 48);
  ovalGeo.rotateX(-Math.PI / 2);
  const ropeGeo = new T.RingGeometry(35.8, 36.2, 64);
  ropeGeo.rotateX(-Math.PI / 2);
  const stumpGeo = new T.CylinderGeometry(0.035, 0.035, 0.71, 6);

  // ROUND 13 (W29 Phase 1): addTree retired — the park/cricket trees are real GLBs now (see below).
  function addLamp(x, z) {
    add(M.lampPoleMat, poleGeo, xform(x, 2.6, z), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(x, 5.15, z));
    add(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole
  }
  // Stepped stand row: concrete step + seat strip on top.
  function addStandRow(cx, cz, w, d, h, stripMat) {
    add(concreteMat, boxGeo, xform(cx, h / 2, cz, 0, w, h, d), { castShadow: true });
    add(stripMat, boxGeo, xform(cx, h + 0.04, cz, 0, w === 1.6 ? 1.2 : w - 1, 0.08, d === 1.6 ? 1.2 : d - 1), { castShadow: true });
  }

  const CX = 246, CZ = -240; // ground centre

  /* ================= GROUND + OUTFIELD + BOUNDARY ================= */
  add(groundMat, boxGeo, xform(CX, 0.05, CZ, 0, 90, 0.1, 90), { receiveShadow: true });
  add(outfieldMat, ovalGeo, xform(CX, 0.12, CZ, 0));
  add(paintMat, ropeGeo, xform(CX, 0.14, CZ, 0)); // boundary rope line (r 36)

  /* ================= PITCH + CREASES + WICKETS ================= */
  // Pitch: 20.12 x 3.05, along z, ends z -250 (north) / -230 (south).
  add(pitchMat, boxGeo, xform(CX, 0.12, CZ, 0, 3.05, 0.04, 20.12), { receiveShadow: true });
  // Crease lines (white, y 0.15): popping crease 3.66 m, 1.22 m in
  // front of the stumps; bowling crease 2.64 m through the stumps;
  // return creases 1.32 m either side of middle stump.
  for (const s of [1, -1]) { // s=+1 north end (stumps z -249), s=-1 south end (stumps z -231)
    const sz = CZ + s * -9; // -249 / -231
    const popZ = sz + s * 1.22; // popping crease, toward the other end
    add(paintMat, boxGeo, xform(CX, 0.15, popZ, 0, 3.66, 0.02, 0.05));
    add(paintMat, boxGeo, xform(CX, 0.15, sz, 0, 2.64, 0.02, 0.05)); // bowling crease
    for (const rx of [-1.32, 1.32]) {
      // Return crease: from the popping crease back 2.64 m behind it.
      add(paintMat, boxGeo, xform(CX + rx, 0.15, popZ - s * 1.32, 0, 0.05, 0.02, 2.64));
    }
    // Wickets: 3 stumps + 2 bails each end. NO colliders (like the
    // stadium goals — the player walks through).
    for (const sx of [-0.68, 0, 0.68]) {
      add(woodMat, stumpGeo, xform(CX + sx, 0.45, sz), { castShadow: true });
    }
    for (const bx of [-0.34, 0.34]) {
      add(woodMat, boxGeo, xform(CX + bx, 0.82, sz, 0, 0.34, 0.03, 0.03));
    }
  }

  /* ================= BOUNDARY WALLS + EAST GATE ================= */
  // Low walls h 1.5, 0.6 thick. East wall has the 8 m entrance gap
  // (z -244..-236) opening onto the east ring road.
  add(concreteMat, boxGeo, xform(CX, 0.75, -285, 0, 90, 1.5, 0.6), { castShadow: true });
  addCol(201, 291, -285.3, -284.7); // north wall
  add(concreteMat, boxGeo, xform(CX, 0.75, -195, 0, 90, 1.5, 0.6), { castShadow: true });
  addCol(201, 291, -195.3, -194.7); // south wall
  add(concreteMat, boxGeo, xform(201, 0.75, CZ, 0, 0.6, 1.5, 90), { castShadow: true });
  addCol(200.7, 201.3, -285, -195); // west wall
  add(concreteMat, boxGeo, xform(291, 0.75, -264.5, 0, 0.6, 1.5, 41), { castShadow: true });
  addCol(290.7, 291.3, -285, -244); // east wall, north of the gate
  add(concreteMat, boxGeo, xform(291, 0.75, -215.5, 0, 0.6, 1.5, 41), { castShadow: true });
  addCol(290.7, 291.3, -236, -195); // east wall, south of the gate
  // Gate posts (tall, carry the sign board) + lintel over the gap.
  for (const gz of [-244, -236]) {
    add(steelMat, boxGeo, xform(291, 3, gz, 0, 0.6, 6, 0.6), { castShadow: true });
    addCol(290.7, 291.3, gz - 0.3, gz + 0.3);
  }
  add(steelMat, boxGeo, xform(291, 4, CZ, 0, 0.6, 0.5, 8.5), { castShadow: true });
  // Sign board + 'CRICKET STADIUM / GRAND CITY' sign facing east (the
  // ring road). R15F W18: the stadium's full name is GRAND CITY
  // CRICKET STADIUM (fictional — no real names/brands); it is painted
  // in full on the big north scoreboard by the match module, and the
  // gate sign carries the short form (the full 25-letter name overflows
  // the 10 m plate at the sign texture's minimum size).
  add(boardMat, boxGeo, xform(291.35, 5.4, CZ, 0, 0.4, 3.6, 11), { castShadow: true });
  sign('CRICKET STADIUM', '#ffd27a', 291.6, 5.4, CZ, Math.PI / 2, 10, 'GRAND CITY');
  // Entrance apron: paved slab bridging the gate to the ring road
  // (over the sidewalk/curb, which have no colliders).
  add(M.sidewalkMat, boxGeo, xform(293, 0.03, CZ, 0, 4, 0.06, 8), { receiveShadow: true });

  /* ================= STANDS ================= */
  // R15F W18 (premium rebuild): the R12 lower tier (3 rows) stays, and
  // TWO things are added — (a) an UPPER TIER deck on all four sides
  // (slab y 3.0..3.35 + 2 seat rows at 3.85 / 4.75, on columns, with a
  // steel fascia on the front edge), and (b) NEW east stands flanking
  // the gate (two 18 m segments, z -264..-246 and -234..-216 — the
  // 12 m gate walkway z -246..-234 stays CLEAR). The stands now RING
  // the field like a real stadium. Deck rows sit ON the deck (baseY
  // 3.35), so addDeckRow builds a block from baseY, not from the
  // ground like addStandRow. Colliders: the lower-tier colliders below
  // already cover each stand footprint in 2D, and the deck shares the
  // footprint — no extra colliders needed for the deck.
  const seatMats = [paintMat, steelMat, paintMat];
  function addDeckRow(cx, cz, w, d, baseY, h, stripMat) {
    add(concreteMat, boxGeo, xform(cx, baseY + h / 2, cz, 0, w, h, d), { castShadow: true });
    add(stripMat, boxGeo, xform(cx, baseY + h + 0.04, cz, 0, w === 1.6 ? 1.2 : w - 1, 0.08, d === 1.6 ? 1.2 : d - 1), { castShadow: true });
  }
  for (let k = 0; k < 3; k++) {
    const h = 0.9 * (k + 1);
    const wx = 208.5 - k * 1.8; // west rows rise toward the west wall
    for (const cz of [-264, -216]) { // west segments (20 m each)
      addStandRow(wx, cz, 1.6, 20, h, seatMats[k]);
      addCol(wx - 0.8, wx + 0.8, cz - 10, cz + 10);
    }
    const nz = -279.6 - k * 1.7; // north rows rise toward the north wall
    addStandRow(CX, nz, 64, 1.6, h, seatMats[k]);
    addCol(214, 278, nz - 0.8, nz + 0.8);
    const sz2 = -200.4 + k * 1.7; // south rows rise toward the south wall
    addStandRow(CX, sz2, 64, 1.6, h, seatMats[k]);
    addCol(214, 278, sz2 - 0.8, sz2 + 0.8);
    // East lower tier (new): rows rise toward the east wall.
    const ex = 283.5 + k * 1.8;
    for (const cz of [-255, -225]) { // east segments (18 m each)
      addStandRow(ex, cz, 1.6, 18, h, seatMats[k]);
      addCol(ex - 0.8, ex + 0.8, cz - 9, cz + 9);
    }
  }
  // Upper-tier decks (slab + 2 rows + columns + fascia), one per side.
  // West deck: slab x 201.8..204.6; north/south slabs z -284.4..-281.8 /
  // 195.6..198.2; east deck x 287.8..290.3. All slabs y 3.0..3.35.
  for (const cz of [-264, -216]) { // west deck segments
    add(concreteMat, boxGeo, xform(203.2, 3.175, cz, 0, 2.8, 0.35, 20), { castShadow: true });
    add(steelMat, boxGeo, xform(204.6, 3.175, cz, 0, 0.12, 0.35, 20)); // fascia
    addDeckRow(204.0, cz, 1.6, 20, 3.35, 0.5, paintMat);
    addDeckRow(202.4, cz, 1.6, 20, 3.35, 1.4, steelMat);
    for (const colZ of [cz - 9.5, cz, cz + 9.5]) {
      add(concreteMat, boxGeo, xform(202.2, 1.5, colZ, 0, 0.4, 3.0, 0.4), { castShadow: true });
    }
  }
  add(concreteMat, boxGeo, xform(CX, 3.175, -283.1, 0, 64, 0.35, 2.6), { castShadow: true }); // north deck slab
  add(steelMat, boxGeo, xform(CX, 3.175, -281.8, 0, 64, 0.35, 0.12)); // north fascia
  addDeckRow(CX, -282.3, 64, 1.6, 3.35, 0.5, paintMat);
  addDeckRow(CX, -283.9, 64, 1.6, 3.35, 1.4, steelMat);
  for (let colX = 218; colX <= 274; colX += 8) {
    add(concreteMat, boxGeo, xform(colX, 1.5, -284.0, 0, 0.4, 3.0, 0.4), { castShadow: true });
  }
  add(concreteMat, boxGeo, xform(CX, 3.175, 196.9, 0, 64, 0.35, 2.6), { castShadow: true }); // south deck slab
  add(steelMat, boxGeo, xform(CX, 3.175, 198.2, 0, 64, 0.35, 0.12)); // south fascia
  addDeckRow(CX, 197.5, 64, 1.6, 3.35, 0.5, paintMat);
  addDeckRow(CX, 196.1, 64, 1.6, 3.35, 1.4, steelMat);
  for (let colX = 218; colX <= 274; colX += 8) {
    add(concreteMat, boxGeo, xform(colX, 1.5, 196.0, 0, 0.4, 3.0, 0.4), { castShadow: true });
  }
  for (const cz of [-255, -225]) { // east deck segments
    add(concreteMat, boxGeo, xform(289.05, 3.175, cz, 0, 2.5, 0.35, 18), { castShadow: true });
    add(steelMat, boxGeo, xform(287.8, 3.175, cz, 0, 0.12, 0.35, 18)); // fascia
    addDeckRow(289.6, cz, 1.6, 18, 3.35, 0.5, paintMat);
    addDeckRow(288.0, cz, 1.6, 18, 3.35, 1.4, steelMat);
    for (const colZ of [cz - 8.5, cz, cz + 8.5]) {
      add(concreteMat, boxGeo, xform(290.0, 1.5, colZ, 0, 0.4, 3.0, 0.4), { castShadow: true });
    }
  }

  /* ================= CROWD (R15F W18, figures rebuilt R31) ================= */
  // FULL seated figures on every stand row (lower + deck) — see
  // addFullSeatedCrowdFigure above: hips, torso, arms, neck, head,
  // hair, thighs, shins, shoes, all distinct 3D parts. Spacing 1.4 m,
  // ~65% fill (seeded rand, stable layout). Figures sit on the
  // seat-strip top (row h + 0.08) at the row's front edge (toward the
  // pitch) — crowdRow passes the row position + the facing toward the
  // pitch (west rows face east, east rows west, north rows south,
  // south rows north). The west deck's back row skips the 4
  // grandstand-roof columns (x 202.5, z -268/-252/-228/-212) so no
  // figure is swallowed by a column.
  const crowdStats = { count: 0, shirts: new Set(), skins: new Set(), bottoms: new Set(), hairs: new Set(), combos: new Set() };
  {
    const rnd = crowdRand(1234);
    let crowdCount = 0;
    const crowdRow = (x0, z0, x1, z1, seatY, ry, skipZs) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / 1.4);
      for (let i = 0; i <= n; i++) {
        const t = n === 0 ? 0 : i / n;
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        if (skipZs && skipZs.some((sz) => Math.abs(z - sz) < 0.7)) continue;
        continue; // REMOVE-FIRST (R34): no robot crowd figures — every seat stays empty until real seated humans exist.
        const v = addFullSeatedCrowdFigure(ctx, x, seatY, z, ry,
          Math.floor(rnd() * 6), Math.floor(rnd() * 2),
          Math.floor(rnd() * 4), Math.floor(rnd() * 2));
        crowdStats.shirts.add(v.shirt); crowdStats.skins.add(v.skin);
        crowdStats.bottoms.add(v.bottom); crowdStats.hairs.add(v.hair);
        crowdStats.combos.add(`${v.shirt}/${v.skin}/${v.bottom}/${v.hair}`);
        crowdCount++;
      }
    };
    for (const cz of [-264, -216]) {
      for (let k = 0; k < 3; k++) crowdRow(208.85 - k * 1.8, cz - 9.5, 208.85 - k * 1.8, cz + 9.5, 0.9 * (k + 1) + 0.08, Math.PI / 2);
      crowdRow(204.35, cz - 9.5, 204.35, cz + 9.5, 3.93, Math.PI / 2);
      crowdRow(202.75, cz - 9.5, 202.75, cz + 9.5, 4.83, Math.PI / 2, [-268, -252, -228, -212]);
    }
    for (let k = 0; k < 3; k++) {
      crowdRow(215, -279.25 - k * 1.7, 277, -279.25 - k * 1.7, 0.9 * (k + 1) + 0.08, 0);
      crowdRow(215, -200.75 + k * 1.7, 277, -200.75 + k * 1.7, 0.9 * (k + 1) + 0.08, Math.PI);
    }
    crowdRow(215, -281.95, 277, -281.95, 3.93, 0);
    crowdRow(215, -283.55, 277, -283.55, 4.83, 0);
    crowdRow(215, 197.15, 277, 197.15, 3.93, Math.PI);
    crowdRow(215, 195.75, 277, 195.75, 4.83, Math.PI);
    for (const cz of [-255, -225]) {
      for (let k = 0; k < 3; k++) crowdRow(283.15 + k * 1.8, cz - 8.5, 283.15 + k * 1.8, cz + 8.5, 0.9 * (k + 1) + 0.08, -Math.PI / 2);
      crowdRow(289.25, cz - 8.5, 289.25, cz + 8.5, 3.93, -Math.PI / 2);
      crowdRow(287.65, cz - 8.5, 287.65, cz + 8.5, 4.83, -Math.PI / 2);
    }
    tris += crowdCount * SEATED_CROWD_TRIS_PER_FIGURE; // crowd figures are bucket-merged, not counted by add()
    const cm = getCrowdMats(); // the shared crowd materials are real buckets too
    for (const m of [...cm.shirt, ...cm.skin, cm.hair]) bucketMats.add(m);
    const parts = getSeatedCrowdParts(T);
    for (const m of [...parts.bottoms, parts.shoes, ...parts.hairs]) bucketMats.add(m);
    crowdStats.count = crowdCount;
  }

  /* ================= GRANDSTAND ROOF (R15F W18) ================= */
  // Sloped roof over the west (main) stand, cantilevered from columns
  // at the back (x 202.5) so no post stands in the field of play.
  add(steelMat, boxGeo, xform(206, 7.5, CZ, 0, 8, 0.3, 68, 0, 0, -0.1), { castShadow: true });
  for (const colZ of [-268, -252, -228, -212]) {
    add(steelMat, boxGeo, xform(202.5, 3.75, colZ, 0, 0.35, 7.5, 0.35), { castShadow: true });
  }

  /* ================= SIGHT SCREENS ================= */
  // Dark screens behind each wicket, just inside the boundary rope.
  for (const sz of [-272, -208]) {
    add(darkMat, boxGeo, xform(CX, 2.5, sz, 0, 6, 4, 0.2), { castShadow: true });
    for (const px of [-2.5, 2.5]) {
      add(steelMat, boxGeo, xform(CX + px, 2.25, sz, 0, 0.2, 4.5, 0.2));
    }
    addCol(CX - 3, CX + 3, sz - 0.15, sz + 0.15);
  }

  /* ================= SCOREBOARD ================= */
  // R15F W18: the big board moved to the NORTH side, outside the wall
  // (z -286, clear of the north deck + the ring-road sidewalk), on two
  // 11 m posts — visible from the whole ground above the north stand.
  // The board panel is built here; the LIVE score + the stadium's full
  // name are painted on it by modules/city-cricket-match.js (dynamic
  // canvas plane on the south face, at z -285.8 — see the exported
  // cricket.scoreboard below). The old east board (288,-262) is gone:
  // the new east stands stand there now.
  for (const px of [240, 252]) {
    add(steelMat, boxGeo, xform(px, 5.5, -286, 0, 0.4, 11, 0.4), { castShadow: true });
    addCol(px - 0.2, px + 0.2, -286.2, -285.8);
  }
  add(boardMat, boxGeo, xform(CX, 8, -286, 0, 12, 6, 0.3), { castShadow: true });

  /* ================= PAVILION ================= */
  // NE corner: small clubhouse, warm windows + door on the west
  // (field-facing) side, 'PAVILION' sign above the door.
  // R15F W18: now TWO storeys — first floor + a balcony over the west
  // face (the VIP spectator seat) + the roof moved up to y 9.7.
  add(concreteMat, boxGeo, xform(280, 3, -272, 0, 12, 6, 8), { castShadow: true, receiveShadow: true });
  add(concreteMat, boxGeo, xform(280, 7.75, -272, 0, 12, 3.5, 8), { castShadow: true, receiveShadow: true }); // first floor (y 6..9.5)
  add(steelMat, boxGeo, xform(280, 9.7, -272, 0, 12.6, 0.4, 8.6), { castShadow: true }); // roof
  add(concreteMat, boxGeo, xform(273.0, 6.15, -272, 0, 2.0, 0.3, 8), { castShadow: true }); // balcony slab (x 272..274)
  add(steelMat, boxGeo, xform(272.1, 6.7, -272, 0, 0.08, 0.8, 8), { castShadow: true }); // balcony railing
  for (const colZ of [-275.5, -268.5]) {
    add(concreteMat, boxGeo, xform(272.6, 3.1, colZ, 0, 0.35, 6.2, 0.35), { castShadow: true }); // balcony columns
  }
  for (const wz of [-275, -272, -269]) {
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(273.95, 3.5, wz, -Math.PI / 2));
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(273.95, 7.75, wz, -Math.PI / 2)); // first-floor windows
  }
  add(M.darkWindowMat, new T.PlaneGeometry(1.4, 2.6), xform(273.95, 1.3, -272, -Math.PI / 2));
  sign('PAVILION', '#00e5ff', 273.9, 5, -272, -Math.PI / 2, 6);
  addCol(274, 286, -276, -268); // pavilion walls

  /* ================= FLOODLIGHTS ================= */
  // R15F W18: 4 real floodlight TOWERS — 24 m poles (was 18 m) with a
  // crossarm and a 3x2 cluster of glow heads facing the field, like a
  // proper stadium. Poles stay OUTSIDE the walls (in the strip to the
  // ring roads). Static glow (no animation hook needed).
  const floodTowerPoleGeo = new T.CylinderGeometry(0.3, 0.45, 24, 8);
  const floodHeadSmallGeo = new T.PlaneGeometry(1.3, 0.9);
  for (const [fx, fz] of [[203, -287], [289, -287], [203, -193], [289, -193]]) {
    add(steelMat, floodTowerPoleGeo, xform(fx, 12, fz), { castShadow: true });
    const ry = Math.atan2(CX - fx, CZ - fz);
    add(steelMat, boxGeo, xform(fx + Math.sin(ry) * 0.4, 23.5, fz + Math.cos(ry) * 0.4, ry, 3.6, 0.8, 0.6), { castShadow: true }); // crossarm
    // 3 columns x 2 rows of glow heads, on the field-facing side.
    const px = Math.cos(ry), pz = -Math.sin(ry); // crossarm axis
    for (const off of [-1.2, 0, 1.2]) {
      for (const hy of [23.3, 24.1]) {
        add(floodMat, floodHeadSmallGeo,
          xform(fx + Math.sin(ry) * 0.75 + px * off, hy, fz + Math.cos(ry) * 0.75 + pz * off, ry));
      }
    }
    addCol(fx - 0.45, fx + 0.45, fz - 0.45, fz + 0.45); // pole
  }

  /* ================= FLAGS (R15F W18) ================= */
  // Plain coloured pennants on the north + south wall tops (no logos,
  // no text — just colour). Poles steel, pennants reuse the shared
  // crowd shirt materials (zero new draw calls).
  {
    const cm = getCrowdMats();
    const flagPoleGeo = new T.CylinderGeometry(0.04, 0.05, 5, 6);
    let fi = 0;
    for (const [flx, flz] of [[220, -285], [246, -285], [272, -285], [220, -195], [246, -195], [272, -195]]) {
      add(steelMat, flagPoleGeo, xform(flx, 4.0, flz));
      add(cm.shirt[fi % cm.shirt.length], boxGeo, xform(flx + 0.48, 6.1, flz, 0, 0.9, 0.55, 0.03));
      fi++;
    }
  }

  /* ================= TICKETS BOOTH (R15F W18) ================= */
  // Ticket counter OUTSIDE the east gate, on the apron/sidewalk strip
  // (x 291.5..294.5 — clear of the ring-road surface at x 295+).
  // Counter window faces west (toward the gate). Entry is GATED on a
  // ticket: modules/city-cricket-match.js owns the gate barrier
  // collider + the purchase flow (Normal 50 / VIP 120 coins).
  add(concreteMat, boxGeo, xform(293, 1.5, -247.5, 0, 3, 3, 2.5), { castShadow: true, receiveShadow: true });
  add(steelMat, boxGeo, xform(293, 3.15, -247.5, 0, 3.6, 0.3, 3.1), { castShadow: true }); // roof slab
  add(M.darkWindowMat, new T.PlaneGeometry(1.6, 1.0), xform(291.45, 1.5, -247.5, -Math.PI / 2)); // counter window
  add(woodMat, boxGeo, xform(291.3, 1.0, -247.5, 0, 0.5, 0.08, 2.0)); // counter shelf
  sign('TICKETS', '#ffd27a', 291.4, 2.6, -247.5, -Math.PI / 2, 2.6, '');
  addCol(291.5, 294.5, -248.75, -246.25); // booth

  /* ================= TREES + LAMPS ================= */
  // ROUND 13 (W29 Phase 1): real decimated beech/lime trees replace the
  // plain puffs, alternating @0.5 (4.7 m wide, 6.6-7.6 m tall; canopy edge
  // <=284.4 < 292.3 sidewalk edge — clear of the east ring). Trunk collider 0.4.
  for (const [tx, tz, tf] of [[210, -280, 'vinish-beech-dec2500'], [282, -280, 'vinish-lime-dec2500'], [210, -200, 'vinish-beech-dec2500'], [282, -200, 'vinish-lime-dec2500']]) {
    placeFurniture(ctx.group, 'assets/trees/' + tf + '.glb', tx, 0, tz, 0, 0.5);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4); // trunk
  }
  addLamp(283, -266); addLamp(283, -214); // R15F W18: moved off the new east stands (were 287,-246 / 287,-234, inside the stand footprint)

  const meshCount = bucketMats.size;
  const cricket = {
    name: 'Grand City Cricket Stadium', // R15F W18: fictional name (no real names/brands)
    center: [CX, CZ],
    gate: { x: 291, z: -240, gapZ: [-244, -236] },
    pitch: { center: [CX, CZ], ends: [[CX, -249], [CX, -231]] },
    npcSpots: CRICKET_NPC_SPOTS,
    // R15F W18: big north scoreboard — the match module paints the live
    // score + 'GRAND CITY CRICKET STADIUM' on a canvas plane here
    // (south face, facing the pitch; rotY 0 = facing +z / south).
    scoreboard: { x: CX, y: 8, z: -285.8, w: 11.4, h: 5.4, rotY: 0 },
    // R15F W18: ticket booth outside the east gate (counter window
    // faces west). The gate barrier + purchase flow live in the match
    // module; the barrier AABB (when up) is x 290.7..291.3, z -244..-236.
    ticketBooth: { x: 293, z: -247.5, window: { x: 291.5, z: -247.5 } },
    // R15F W18: spectator seats — Normal = north stand row 2 (facing
    // south, the pitch); VIP = pavilion balcony (facing west).
    // { x, y, z, rotY } — y is the seat-top height (player stands on it).
    seats: {
      normal: { x: 240, y: 1.88, z: -281.3, rotY: 0 },
      vip: { x: 273, y: 6.3, z: -272, rotY: -Math.PI / 2 },
    },
    // R15F W18: where the player stands to bat / bowl (match module).
    // Batting crease: south-end batsman spot, facing the bowler (north).
    // Bowling mark: bowler's spot, facing the batsman (south).
    battingCrease: { x: CX, z: -247.5, rotY: 0 },
    bowlingMark: { x: CX, z: -234, rotY: Math.PI },
  };
  return {
    colliders,
    tris,
    meshes: { bucketMaterials: meshCount, separate: separateMeshes },
    facadeMats: [], // no own emissive facades (shared warmWindowMat only)
    // R31: full seated crowd — count / tris / variety (harness check).
    crowd: {
      count: crowdStats.count,
      trisPerFigure: SEATED_CROWD_TRIS_PER_FIGURE,
      buckets: SEATED_CROWD_BUCKETS,
      shirts: crowdStats.shirts.size, skins: crowdStats.skins.size,
      bottoms: crowdStats.bottoms.size, hairs: crowdStats.hairs.size,
      combos: crowdStats.combos.size,
    },
    cricket,
    npcSpots: CRICKET_NPC_SPOTS,
  };
}

/**
 * NPC spots for W1 (city-people.js). [x, z, y, rotY, role].
 * Batsman faces south (PI) toward the bowler; bowler faces north (0);
 * keeper behind the north stumps; umpire behind the bowler's stumps;
 * fielders around the rope; spectators ON the stand rows (y = row top).
 * Every spot is outside every collider (verified in the harness).
 */
export const CRICKET_NPC_SPOTS = [
  // Players on the field (y 0).
  [246, -247.5, 0, Math.PI, 'batsman'],
  [246, -234, 0, 0, 'bowler'],
  [246, -251.5, 0, Math.PI, 'wicket-keeper'],
  [243.5, -232.5, 0, 0, 'umpire'],
  [222, -240, 0, Math.PI / 2, 'fielder'],
  [270, -240, 0, -Math.PI / 2, 'fielder'],
  [246, -268, 0, 0, 'fielder'],
  [246, -212, 0, Math.PI, 'fielder'],
  [228, -258, 0, Math.PI / 4, 'fielder'],
  [264, -258, 0, -Math.PI / 4, 'fielder'],
  [228, -222, 0, (3 * Math.PI) / 4, 'fielder'],
  [264, -222, 0, (-3 * Math.PI) / 4, 'fielder'],
  // Spectators on the stands (y = row height: row 2 top is 1.8).
  [206.7, -262, 1.8, -Math.PI / 2, 'spectator'],
  [206.7, -218, 1.8, -Math.PI / 2, 'spectator'],
  [230, -281.3, 1.8, Math.PI, 'spectator'],
  [262, -281.3, 1.8, Math.PI, 'spectator'],
  [230, -198.7, 1.8, 0, 'spectator'],
  [262, -198.7, 1.8, 0, 'spectator'],
];
