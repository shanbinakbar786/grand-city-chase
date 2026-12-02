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
 * Contents: ground slab + outfield oval (r 40) + boundary rope ring
 * (r 36) + pitch (20.12 x 3.05, N-S) with crease lines + wickets
 * (3 stumps + bails each end) + low boundary walls with an east gate
 * (posts + lintel + 'CRICKET GROUND' sign) + stepped stands on the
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
  const floodPoleGeo = new T.CylinderGeometry(0.3, 0.4, 18, 8);
  const floodHeadGeo = new T.PlaneGeometry(3, 2);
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
  // Sign board + 'CRICKET GROUND' sign facing east (the ring road).
  add(boardMat, boxGeo, xform(291.35, 5.4, CZ, 0, 0.4, 3.6, 11), { castShadow: true });
  sign('CRICKET GROUND', '#ffd27a', 291.6, 5.4, CZ, Math.PI / 2, 10, 'GRAND CITY');
  // Entrance apron: paved slab bridging the gate to the ring road
  // (over the sidewalk/curb, which have no colliders).
  add(M.sidewalkMat, boxGeo, xform(293, 0.03, CZ, 0, 4, 0.06, 8), { receiveShadow: true });

  /* ================= STANDS ================= */
  // Stepped, stadium pattern: 3 rows h 0.9/1.8/2.7, concrete steps +
  // alternating white / steel seat strips. West runs in two segments
  // (middle left clear at the boundary rope); north + south run the
  // full width between the corners.
  const seatMats = [paintMat, steelMat, paintMat];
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
  // East side, north of the gate, facing west (toward the pitch).
  for (const px of [286.5, 289.5]) {
    add(steelMat, boxGeo, xform(px, 2.5, -262, 0, 0.3, 5, 0.3), { castShadow: true });
    addCol(px - 0.15, px + 0.15, -262.15, -261.85);
  }
  add(boardMat, boxGeo, xform(288, 6, -262, 0, 7, 4, 0.3), { castShadow: true });
  sign('PAK 120/3', '#ffd27a', 287.8, 6, -262, -Math.PI / 2, 6, 'CRICKET GROUND');

  /* ================= PAVILION ================= */
  // NE corner: small clubhouse, warm windows + door on the west
  // (field-facing) side, 'PAVILION' sign above the door.
  add(concreteMat, boxGeo, xform(280, 3, -272, 0, 12, 6, 8), { castShadow: true, receiveShadow: true });
  add(steelMat, boxGeo, xform(280, 6.2, -272, 0, 12.6, 0.4, 8.6), { castShadow: true });
  for (const wz of [-275, -272, -269]) {
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(273.95, 3.5, wz, -Math.PI / 2));
  }
  add(M.darkWindowMat, new T.PlaneGeometry(1.4, 2.6), xform(273.95, 1.3, -272, -Math.PI / 2));
  sign('PAVILION', '#00e5ff', 273.9, 5, -272, -Math.PI / 2, 6);
  addCol(274, 286, -276, -268); // pavilion walls

  /* ================= FLOODLIGHTS ================= */
  // 4 poles OUTSIDE the walls (in the strip to the ring roads), glow
  // heads facing the field. Static glow (no animation hook needed).
  for (const [fx, fz] of [[203, -287], [289, -287], [203, -193], [289, -193]]) {
    add(steelMat, floodPoleGeo, xform(fx, 9, fz), { castShadow: true });
    add(steelMat, boxGeo, xform(fx, 18.2, fz, 0, 3.4, 1.2, 0.6), { castShadow: true });
    const ry = Math.atan2(CX - fx, CZ - fz);
    add(floodMat, floodHeadGeo,
      xform(fx + Math.sin(ry) * 0.5, 18.2, fz + Math.cos(ry) * 0.5, ry));
    addCol(fx - 0.4, fx + 0.4, fz - 0.4, fz + 0.4); // pole
  }

  /* ================= TREES + LAMPS ================= */
  // ROUND 13 (W29 Phase 1): real decimated beech/lime trees replace the
  // plain puffs, alternating @0.5 (4.7 m wide, 6.6-7.6 m tall; canopy edge
  // <=284.4 < 292.3 sidewalk edge — clear of the east ring). Trunk collider 0.4.
  for (const [tx, tz, tf] of [[210, -280, 'vinish-beech-dec2500'], [282, -280, 'vinish-lime-dec2500'], [210, -200, 'vinish-beech-dec2500'], [282, -200, 'vinish-lime-dec2500']]) {
    placeFurniture(ctx.group, 'assets/trees/' + tf + '.glb', tx, 0, tz, 0, 0.5);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4); // trunk
  }
  addLamp(287, -246); addLamp(287, -234);

  const meshCount = bucketMats.size;
  const cricket = {
    center: [CX, CZ],
    gate: { x: 291, z: -240, gapZ: [-244, -236] },
    pitch: { center: [CX, CZ], ends: [[CX, -249], [CX, -231]] },
    npcSpots: CRICKET_NPC_SPOTS,
  };
  return {
    colliders,
    tris,
    meshes: { bucketMaterials: meshCount, separate: separateMeshes },
    facadeMats: [], // no own emissive facades (shared warmWindowMat only)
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
