/**
 * Grand City Chase — LEISURE LOCATIONS (Worker W7, Round 12)
 * ==========================================================
 * Cinema + park + bazaar extras. All three sites were verified empty
 * in code (and by aerial CDP survey) before building.
 *
 *   CINEMA 'Grand Cinema' — x 230..270, z -140..-110 (40x30). Front
 *     faces south (+z) onto the z=-100 ring road (2 m gap to the
 *     sidewalk). ENTERABLE: lobby (ticket counter, concession stand,
 *     posters, red carpet) + screen hall (big screen on the north wall,
 *     4 rows x 6 red seats, centre aisle). Marquee 'CINEMA' sign +
 *     poster boards on the front face. Clear of the runway (ends x 190)
 *     + terminal (145,-186) + plane park spot (182,-150).
 *   PARK 'City Park' — x 155..195, z -285..-245 (40x40). West edge
 *     6 m from the airport link road (x 141..149); north edge 10 m
 *     from the north ring road; east edge 6 m from the cricket west
 *     wall (x 201). Grass + crossing paths + centre plaza + hedge fence
 *     with west + north entrances + playground (swings, slide, seesaw)
 *     + benches + trees + lamps + flower beds + 'CITY PARK' arch sign.
 *   BAZAAR EXTRAS — the bazaar itself already exists (Rounds 3/8:
 *     12 stalls with awnings + goods, 'BAZAAR' gantry, BIG MARKET HALL
 *     at (-125,53)). Extras here are only 2 fruit carts in the walking
 *     lane + 2 goods sacks by the hall door, to make the street feel
 *     busier. Keeper/shopper spots are EXPORTED for W1.
 *
 *   export function buildLeisure(ctx) -> {
 *     colliders, tris, meshes, facadeMats,
 *     leisure: { cinema, park, bazaar } }
 *   export const CINEMA_NPC_SPOTS / PARK_NPC_SPOTS / BAZAAR_NPC_SPOTS
 *
 * NPC spots are EXPORTED for W1 — this module places NO people
 * (city-people.js is not ours). All spots were checked walkable (not
 * inside any collider) in the harness. No new lights. Static geometry
 * in buckets; signs via ctx.addSign. Offline, no sign-in.
 */

import { brickFacadeTexture } from './city-shared.js';
import { placeFurniture } from './city-furniture.js'; // ROUND 13 (W32): real park / cart GLBs

// Tri counts: box 12, plane 2, cylinder(n seg) 4n, circle(n) n,
// icosahedron(0) 20.
export function buildLeisure(ctx) {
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

  /* ---------- Own materials ---------- */
  function ownFacade(painter, base, litRatio) {
    const t = painter(base, litRatio);
    return new T.MeshStandardMaterial({
      map: t, emissiveMap: t.userData.emissiveMap || t, emissive: 0xffffff,
      emissiveIntensity: 0.85, roughness: 1.0, envMapIntensity: 0.45, metalness: 0,
      normalMap: t.userData.normalMap || null,
      roughnessMap: t.userData.roughnessMap || null,
    });
  }
  const cinemaFacadeMat = ownFacade(brickFacadeTexture, '#8a5a48', 0.6); // warm brick cinema
  const facadeMats = [cinemaFacadeMat];
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const roofMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
  const carpetMat = new T.MeshStandardMaterial({ color: 0x5a1a1a, roughness: 0.95 });
  const seatRedMat = new T.MeshStandardMaterial({ color: 0xa01818, roughness: 0.7 });
  const screenMat = new T.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4, emissive: 0x666666 });
  // ROUND 12 (W14 — ANIMATION EVERYWHERE): cinema screen flicker.
  // screenMat is used ONLY by the screen plane in the screen hall
  // below, so pulsing its emissiveIntensity pulses just the screen —
  // (material-level animation on the existing bucketed mesh).
  let screenEnabled = true;
  function update(dt, elapsed) {
    if (!screenEnabled) return;
    const t = elapsed || 0;
    screenMat.emissiveIntensity =
      0.85 + 0.15 * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 13.1 + 0.6);
  }
  function setAnimationEnabled(on) {
    screenEnabled = !!on;
    if (!screenEnabled) screenMat.emissiveIntensity = 0.85;
  }
  const counterMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.7 });
  const grassMat = new T.MeshStandardMaterial({ color: 0x4a8f3f, roughness: 0.95 });
  const pavingMat = new T.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 0.9 });
  const hedgeMat = new T.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95 });
  const slideMat = new T.MeshStandardMaterial({ color: 0x1a5cff, roughness: 0.5, metalness: 0.2 });
  const swingMat = new T.MeshStandardMaterial({ color: 0xffc400, roughness: 0.6 });
  const flowerMats = [0xff6fa5, 0xffc400, 0x9a6aff].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const goodsMats = [0xc40000, 0x21e04c, 0xff7a00].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7 }));

  /* ---------- Shared local geometries ---------- */
  const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.4, 6);
  const leafGeo = new T.IcosahedronGeometry(1.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket.
  const poleGeo = new T.CylinderGeometry(0.09, 0.12, 5.2, 6);

  // ROUND 13 (W29 Phase 1): addTree retired — the park/cricket trees are real GLBs now (see below).
  function addLamp(x, z) {
    add(M.lampPoleMat, poleGeo, xform(x, 2.6, z), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(x, 5.15, z));
    add(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole
  }
  // Bench: seat + backrest + legs, facing rotY (backrest on local -z).
  function addBench(x, z, rotY) {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    add(M.houseWallMats[0], boxGeo, xform(x, 0.45, z, rotY, 1.8, 0.12, 0.5), { castShadow: true });
    add(M.houseWallMats[0], boxGeo, xform(x - Math.sin(rotY) * -0.22, 0.8, z - Math.cos(rotY) * 0.22, rotY, 1.8, 0.6, 0.1), { castShadow: true });
    for (const o of [-0.75, 0.75]) {
      add(M.poleMat, boxGeo, xform(x + Math.cos(rotY) * o, 0.22, z - Math.sin(rotY) * o, rotY, 0.1, 0.45, 0.45));
    }
    addCol(x - (c * 0.95 + s * 0.3), x + (c * 0.95 + s * 0.3),
      z - (s * 0.95 + c * 0.3), z + (s * 0.95 + c * 0.3));
  }

  /* ================= CINEMA (230..270, -140..-110) ================= */
  // Outer walls h 9, 0.6 thick. Front (z=-110) has the 3 m door gap
  // (x 248.5..251.5) with a lintel above it (y 3.5..9 — NO collider:
  // colliders are 2D, the player walks UNDER the lintel).
  add(cinemaFacadeMat, boxGeo, xform(239.25, 4.5, -110, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(230, 248.5, -110.3, -109.7); // front wall, west of the door
  add(cinemaFacadeMat, boxGeo, xform(260.75, 4.5, -110, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(251.5, 270, -110.3, -109.7); // front wall, east of the door
  add(cinemaFacadeMat, boxGeo, xform(250, 6.25, -110, 0, 3, 5.5, 0.6), { castShadow: true }); // lintel
  add(cinemaFacadeMat, boxGeo, xform(250, 4.5, -140, 0, 40, 9, 0.6), { castShadow: true });
  addCol(230, 270, -140.3, -139.7); // back wall
  add(cinemaFacadeMat, boxGeo, xform(230, 4.5, -125, 0, 0.6, 9, 30), { castShadow: true });
  addCol(229.7, 230.3, -140, -110); // west wall
  add(cinemaFacadeMat, boxGeo, xform(270, 4.5, -125, 0, 0.6, 9, 30), { castShadow: true });
  addCol(269.7, 270.3, -140, -110); // east wall
  // Roof slab + front parapet.
  add(roofMat, boxGeo, xform(250, 9.2, -125, 0, 40.6, 0.4, 30.6), { castShadow: true });
  add(roofMat, boxGeo, xform(250, 9.9, -110, 0, 40.6, 1.0, 0.6), { castShadow: true });
  // Floor (dark red carpet throughout).
  add(carpetMat, boxGeo, xform(250, 0.05, -125, 0, 40, 0.1, 30), { receiveShadow: true });
  // Door frame: jambs + canopy over the entrance.
  for (const jx of [248.4, 251.6]) {
    add(darkMat, boxGeo, xform(jx, 1.75, -110, 0, 0.25, 3.5, 0.7), { castShadow: true });
  }
  add(darkMat, boxGeo, xform(250, 3.6, -108.6, 0, 6, 0.3, 2.5), { castShadow: true }); // canopy
  for (const px of [247.5, 252.5]) {
    add(M.poleMat, boxGeo, xform(px, 1.75, -107.6, 0, 0.2, 3.5, 0.2), { castShadow: true });
    addCol(px - 0.15, px + 0.15, -107.75, -107.45);
  }
  // Marquee board + 'CINEMA' sign over the front (faces the road).
  add(darkMat, boxGeo, xform(250, 10.5, -109.9, 0, 18, 5, 0.4), { castShadow: true });
  sign('CINEMA', '#ffd27a', 250, 10.5, -109.65, 0, 14, 'GRAND CINEMA');
  // Poster boards on the front face, flanking the door.
  sign('GRAND CITY NIGHTS', '#00e5ff', 238, 3.2, -109.65, 0, 3.6, 'NOW SHOWING');
  sign('THE BIG CHASE', '#ffd27a', 262, 3.2, -109.65, 0, 3.6, 'NOW SHOWING');
  // Warm windows on the side faces (lit gold at night, shared mat).
  for (const wz of [-118, -132]) {
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(229.65, 5, wz, -Math.PI / 2));
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(270.35, 5, wz, Math.PI / 2));
  }
  /* ----- Lobby (z -110..-122) ----- */
  // Ticket counter + till (counter faces the door, seller behind it).
  add(counterMat, boxGeo, xform(250, 0.55, -118, 0, 4, 1.1, 1), { castShadow: true });
  addCol(248, 252, -118.5, -117.5);
  add(darkMat, boxGeo, xform(250, 1.25, -118, 0, 0.5, 0.3, 0.4));
  // Counter fascia sign, mounted on the counter's front (door side).
  sign('TICKETS', '#ffd27a', 250, 1.6, -117.45, 0, 4);
  // Concession stand along the west wall (sign on the wall above it).
  add(counterMat, boxGeo, xform(231.2, 0.55, -116, 0, 1.2, 1.1, 6), { castShadow: true });
  addCol(230.6, 231.8, -119, -113);
  sign('SNACKS', '#ff2d95', 230.35, 2.2, -116, Math.PI / 2, 3.4);
  // Poster on the east wall of the lobby.
  sign('SPACE RACE', '#ff2d95', 269.65, 2.5, -116, -Math.PI / 2, 3.6, 'NOW SHOWING');
  // Red carpet runner from the door to the hall doorway.
  add(seatRedMat, boxGeo, xform(250, 0.12, -116, 0, 3, 0.04, 12), { receiveShadow: true });
  /* ----- Divider wall (z=-122) with 3 m doorway ----- */
  add(M.houseWallMats[0], boxGeo, xform(239.25, 4.5, -122, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(230, 248.5, -122.3, -121.7);
  add(M.houseWallMats[0], boxGeo, xform(260.75, 4.5, -122, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(251.5, 270, -122.3, -121.7);
  add(M.houseWallMats[0], boxGeo, xform(250, 6.25, -122, 0, 3, 5.5, 0.6), { castShadow: true }); // lintel
  /* ----- Screen hall (z -122..-140) ----- */
  // Big screen on the north wall (faces south, toward the seats).
  add(darkMat, boxGeo, xform(250, 4.2, -139.7, 0, 12.6, 7, 0.2), { castShadow: true });
  add(screenMat, new T.PlaneGeometry(12, 6.5), xform(250, 4.2, -139.55, 0));
  // Dark interior liners (hall only, z -140..-122): the outer walls use
  // the brick facade with painted windows — inside the hall that reads
  // as a lit building facade, so the hall faces get plain dark panels.
  // (The lobby keeps the facade on its side walls; the counter, stand
  // and posters cover most of it there.)
  add(darkMat, new T.PlaneGeometry(40, 9), xform(250, 4.5, -139.65, 0));
  add(darkMat, new T.PlaneGeometry(18, 9), xform(230.35, 4.5, -131, Math.PI / 2));
  add(darkMat, new T.PlaneGeometry(18, 9), xform(269.65, 4.5, -131, -Math.PI / 2));
  // Seats: 4 rows x 6 (two blocks of 3, centre aisle x 248.5..251.5
  // clear). Seat = base + backrest. Colliders per row per block.
  const seatXs = [241.25, 243.75, 246.25, 253.75, 256.25, 258.75];
  for (const rz of [-126.5, -129.5, -132.5, -135.5]) {
    for (const sx of seatXs) {
      add(seatRedMat, boxGeo, xform(sx, 0.22, rz, 0, 1.1, 0.45, 1.0), { castShadow: true });
      // Backrest on the SOUTH side (sitters face north, toward the screen).
      add(seatRedMat, boxGeo, xform(sx, 0.7, rz + 0.45, 0, 1.1, 0.8, 0.15), { castShadow: true });
    }
    addCol(240.7, 247.3, rz - 0.6, rz + 0.6); // left block
    addCol(252.7, 259.3, rz - 0.6, rz + 0.6); // right block
  }
  // Lamps by the cinema door (on the sidewalk edge, like street lamps).
  addLamp(244, -107); addLamp(256, -107);

  /* ================= PARK (155..195, -285..-245) ================= */
  // Grass slab + crossing paths + centre plaza.
  add(grassMat, boxGeo, xform(175, 0.05, -265, 0, 40, 0.1, 40), { receiveShadow: true });
  add(pavingMat, boxGeo, xform(175, 0.07, -265, 0, 40, 0.04, 3), { receiveShadow: true }); // EW path
  add(pavingMat, boxGeo, xform(175, 0.07, -265, 0, 3, 0.04, 40), { receiveShadow: true }); // NS path
  const plazaGeo = new T.CircleGeometry(4, 32);
  plazaGeo.rotateX(-Math.PI / 2);
  add(pavingMat, plazaGeo, xform(175, 0.11, -265, 0)); // 0.02 above the paths — no z-fight at the crossing
  // Hedge fence h 1.0 with TWO entrance gaps: west (z -267..-263,
  // faces the airport link road) + north (x 173..177, faces the ring road).
  function hedge(cx, cz, w, d) {
    add(hedgeMat, boxGeo, xform(cx, 0.5, cz, 0, w, 1.0, d), { castShadow: true });
  }
  hedge(155, -276, 0.4, 18); addCol(154.8, 155.2, -285, -267); // west, north of gap
  hedge(155, -254, 0.4, 18); addCol(154.8, 155.2, -263, -245); // west, south of gap
  hedge(195, -265, 0.4, 40); addCol(194.8, 195.2, -285, -245); // east
  hedge(164, -285, 18, 0.4); addCol(155, 173, -285.2, -284.8); // north, west of gap
  hedge(186, -285, 18, 0.4); addCol(177, 195, -285.2, -284.8); // north, east of gap
  hedge(175, -245, 40, 0.4); addCol(155, 195, -245.2, -244.8); // south
  // 'CITY PARK' arch sign over the west entrance (faces west, the road).
  for (const pz of [-267.5, -262.5]) {
    add(steelMat, boxGeo, xform(155, 1.5, pz, 0, 0.3, 3, 0.3), { castShadow: true });
    addCol(154.85, 155.15, pz - 0.15, pz + 0.15);
  }
  add(darkMat, boxGeo, xform(155, 3.1, -265, 0, 0.3, 0.6, 5.6), { castShadow: true });
  sign('CITY PARK', '#7dff5e', 154.8, 3.1, -265, -Math.PI / 2, 5);
  // Small 'PARK' sign over the north entrance (faces the ring road).
  for (const px of [172.8, 177.2]) {
    add(steelMat, boxGeo, xform(px, 1.25, -285.2, 0, 0.2, 2.5, 0.2));
    addCol(px - 0.1, px + 0.1, -285.3, -285.1);
  }
  add(darkMat, boxGeo, xform(175, 2.5, -285.2, 0, 5, 1.2, 0.2), { castShadow: true });
  sign('PARK', '#7dff5e', 175, 2.5, -285.35, Math.PI, 4);
  /* ----- Playground (SE corner) ----- */
  // ROUND 13 (W32 PS-9, decision (a)): the real playground.glb at
  // scale 0.7 (14.1 x 11.4 m) replaces the boxy swings/slide/seesaw.
  // Centre (186.5,-254) — shifted 1 m west so the tree at (192,-248)
  // stands clear of the set's SE corner. Bandstand / fountain-plaza:
  // NEITHER (one plaza only, playground wins). Clock-tower: SKIP.
  placeFurniture(ctx.group, 'assets/props/playground.glb', 186.5, 0, -254, 0, 0.7);
  addCol(179.45, 193.55, -259.7, -248.3); // playground AABB 14.1 x 11.4
  /* ----- Benches, trees, lamps, flower beds ----- */
  // ROUND 13 (W32 PS-9): real park benches at the same spots/rotations.
  // (The boxy addBench is retired — bench-park.glb replaces it.)
  for (const [bx, bz, br] of [[168, -262, 0], [182, -262, 0], [168, -268, Math.PI], [182, -268, Math.PI], [190, -256, Math.PI / 2], [190, -274, Math.PI / 2]]) {
    placeFurniture(ctx.group, 'assets/props/bench-park.glb', bx, 0, bz, br);
    const c = Math.abs(Math.cos(br)), sn = Math.abs(Math.sin(br));
    addCol(bx - (c * 0.95 + sn * 0.3), bx + (c * 0.95 + sn * 0.3),
      bz - (sn * 0.95 + c * 0.3), bz + (sn * 0.95 + c * 0.3));
  }
  // ROUND 13 (W32 PS-9): picnic table, stone fountain, canopy swing,
  // park kiosk, birdbath, terracotta pots (all verified clear).
  placeFurniture(ctx.group, 'assets/props/table-picnic.glb', 165, 0, -275, 0);
  placeFurniture(ctx.group, 'assets/props/fountain-stone.glb', 185, 0, -275, 0);
  placeFurniture(ctx.group, 'assets/props/seat-canopy-swing.glb', 165, 0, -255, 0);
  placeFurniture(ctx.group, 'assets/props/kiosk-park.glb', 185, 0, -248, 0);
  placeFurniture(ctx.group, 'assets/props/birdbath.glb', 170, 0, -280, 0);
  placeFurniture(ctx.group, 'assets/props/pots-terracotta.glb', 157, 0, -262.5, 0);
  placeFurniture(ctx.group, 'assets/props/pots-terracotta.glb', 157, 0, -267.5, 0);
  // ROUND 13 (W29 Phase 1): real decimated maple/oak trees replace the
  // plain puffs @0.5-0.6 (5-8 m wide; nearest road is the airport link
  // x=145, >=13 m away — clear). Trunk collider 0.4.
  for (const [tx, tz, tf, ts] of [[158, -282, 'vinish-maple-dec2500', 0.55], [192, -282, 'vinish-oak-dec2500', 0.55], [158, -248, 'vinish-maple-dec2500', 0.5], [192, -248, 'vinish-oak-dec2500', 0.5], [163, -280, 'vinish-maple-dec2500', 0.6], [187, -280, 'vinish-oak-dec2500', 0.6], [163, -250, 'vinish-maple-dec2500', 0.5], [192, -258, 'vinish-oak-dec2500', 0.55]]) {
    placeFurniture(ctx.group, 'assets/trees/' + tf + '.glb', tx, 0, tz, 0, ts);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4); // trunk
  }
  addLamp(171.5, -275); addLamp(178.5, -255);
  // Flower beds along the EW path (low, no colliders).
  const bedGeo = boxGeo;
  for (let i = 0; i < 4; i++) {
    const bx = i < 2 ? 165 : 185;
    const bz = i % 2 === 0 ? -263.2 : -266.8;
    add(flowerMats[i % 3], bedGeo, xform(bx, 0.15, bz, 0, 3, 0.3, 0.8), { castShadow: true });
  }

  /* ================= BAZAAR EXTRAS ================= */
  // The bazaar street already has 12 stalls + hall (Rounds 3/8).
  // Two fruit carts in the walking lane (10.6 m wide — carts narrow it,
  // never block it) + two goods sacks by the hall door.
  // ROUND 13 (W32 PS-4): real fruit thela + food cart replace the boxy
  // carts (box counter + goods + pole + umbrella canopy). The 10.6 m lane
  // stays open — verified.
  placeFurniture(ctx.group, 'assets/props/thela-fruit-barrow.glb', -125, 0, -17, 0);
  addCol(-126.17, -123.83, -17.84, -16.16); // thela footprint
  placeFurniture(ctx.group, 'assets/props/food-cart.glb', -125, 0, 17, Math.PI);
  addCol(-126.2, -123.8, 15.79, 18.21); // food-cart 2.4 x 2.42 AABB
  for (const [sx, sz] of [[-133, 43], [-117, 43]]) {
    add(goodsMats[0], boxGeo, xform(sx, 0.35, sz, 0, 0.7, 0.7, 0.7), { castShadow: true });
    addCol(sx - 0.35, sx + 0.35, sz - 0.35, sz + 0.35);
  }

  const meshCount = bucketMats.size;
  const leisure = {
    cinema: {
      center: [250, -125], door: { x: 250, z: -110, gapX: [248.5, 251.5] },
      screen: { x: 250, z: -139.55 }, npcSpots: CINEMA_NPC_SPOTS,
    },
    park: {
      center: [175, -265],
      entrances: [{ x: 155, z: -265 }, { x: 175, z: -285 }],
      npcSpots: PARK_NPC_SPOTS,
    },
    bazaar: {
      center: [-125, 0], hall: { x: -125, z: 53 },
      npcSpots: BAZAAR_NPC_SPOTS,
    },
  };
  return {
    colliders,
    tris,
    meshes: { bucketMaterials: meshCount, separate: separateMeshes },
    facadeMats, // cinema brick facade (lit windows at night)
    leisure,
    // ROUND 12 (W14): cinema screen flicker (world.js update loop
    // calls update(); setAnimationEnabled() is the Low-tier switch).
    update,
    setAnimationEnabled,
    screenMat, // harness/debug — proves the screen material is the animated one
  };
}

/**
 * NPC spots for W1 (city-people.js). [x, z, y, rotY, role].
 * Every spot is outside every collider (verified in the harness).
 */
export const CINEMA_NPC_SPOTS = [
  [250, -119.2, 0, Math.PI, 'ticket-seller'], // behind the counter, faces the door
  [250, -123.5, 0, 0, 'usher'], // in the hall doorway, faces the screen
  [243.75, -129.5, 0.45, 0, 'moviegoer'], // row 2, left block, sits facing the screen
  [256.25, -129.5, 0.45, 0, 'moviegoer'],
  [241.25, -135.5, 0.45, 0, 'moviegoer'], // row 4, left block
  [258.75, -135.5, 0.45, 0, 'moviegoer'], // row 4, right block
];

export const PARK_NPC_SPOTS = [
  [168, -262, 0.45, 0, 'bench-sitter'], // on the bench, faces the path (south)
  [182, -268, 0.45, Math.PI, 'bench-sitter'], // faces the path (north)
  [190, -256, 0.45, -Math.PI / 2, 'bench-sitter'], // by the playground, faces west
  [175, -275, 0, 0, 'path-walker'],
  [165, -265, 0, Math.PI / 2, 'path-walker'],
  [188, -255.5, 0, 0, 'playground-kid'], // by the swings (clear of the frame)
  [186, -258, 0, Math.PI, 'playground-kid'], // by the slide
];

export const BAZAAR_NPC_SPOTS = [
  // Shopkeepers behind the 12 EXISTING stall counters (stall counter
  // 3 x 1.6 at (sx, sz); keeper stands on the outer side, faces the lane).
  // West row (sx=-132): keeper at x -134, faces east (+x, rotY PI/2).
  // East row (sx=-118): keeper at x -116, faces west (rotY -PI/2).
  [-134, -40, 0, Math.PI / 2, 'shopkeeper'],
  [-134, -24, 0, Math.PI / 2, 'shopkeeper'],
  [-134, -10, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 10, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 24, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 40, 0, Math.PI / 2, 'shopkeeper'],
  [-116, -40, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, -24, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, -10, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 10, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 24, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 40, 0, -Math.PI / 2, 'shopkeeper'],
  // Shoppers in the walking lane between the stall rows.
  [-125, -32, 0, 0, 'shopper'],
  [-125, -20, 0, Math.PI, 'shopper'],
  [-125, 2, 0, 0, 'shopper'],
  [-125, 20, 0, Math.PI, 'shopper'],
  [-125, 32, 0, 0, 'shopper'],
  // Fruit-cart sellers (carts added by this module at (-125,±17)).
  [-126.5, -17, 0, Math.PI / 2, 'cart-seller'],
  [-123.5, 17, 0, -Math.PI / 2, 'cart-seller'],
];
