/**
 * Grand City Chase — SECOND PARK near South Airport (Worker W28A, R28;
 * rebuilt to owner-selected Design 2, R31, 6 Dec 01:31 PKT)
 * =====================================================================
 * Owner order 5 Dec 21:11 PKT (second far-apart park, NO Minar) +
 * 21:15 addition (near an airport, a little away from it).
 * OWNER SELECTED Design 2, 6 Dec 01:31 PKT: family park with pond /
 * fountain, colourful playground (swings + slides, CLEARLY VISIBLE),
 * palms, benches, paths, flowers — see ref image
 * ~/workspace/imagine_media/media-generation-park-design-2-family-lake-0-325da5b7-b666-400c-95f5-842332a28f8a.webp
 * (stone-edged pond with tiered fountain + lily pads, yellow/blue slide
 * tower, red/yellow-canopy swing frames, palms, benches, winding paths,
 * dense flower borders; no reference logo/text used).
 * R31 POOL REBUILD, owner feedback 6 Dec 11:10 PKT: the pond layout
 * read as swings in/near the water — WRONG. Pond + fountain REMOVED,
 * replaced by a rectangular swimming pool on the WEST side only, with
 * the playground kept EAST and separated by lawn + NS path (see
 * DESIGN 2 LAYOUT below). Pool refs (no watermark/text copied):
 * ~/workspace/user/media_library/image/60/60368d46f0067c7738bc3fb310ca96b66290ad107caee047f61dd0eaa2dd880e.jpg
 * (tiled pool, blue mosaic border, metal ladder) and
 * ~/workspace/user/media_library/image/8c/8ccd84f288e072d99ec6c2f8add419a2f5ead497e58399ae19e54bea6152ba66.jpg
 * (lap pool, clear blue water, dark lane lines, metal ladder).
 *
 * This is a NEW park. It does NOT re-label the existing parks:
 *   - Greater Iqbal Park + Minar-e-Pakistan (-150,-220), city-minar.js
 *   - City Park (175,-265), city-leisure.js — near Airport 1, existing
 * Both are in the north band. This park is in the SOUTH half, near
 * South Airport (A2), a little away from it:
 *
 *   SITE  x -190..-110, z 312..346 (80 x 34 m), centre (-150, 329)
 *   - 44 m west of the A2 runway west edge (runway x -66..-54,
 *     z 325..415); park east edge x=-110 is OUTSIDE the approach
 *     keep-clear rect x -78..-42, z 280..430 (32 m clear of it).
 *   - 57 m west of the apron (x -53..-3, z 350..390), 78 m west of
 *     the link road (x -32..-24, z 308..350), clear of Aman Bank
 *     (x -90..-70, z 340..356), the tower (-100,366), Green Forest
 *     (x 20..190, z 320..415) and its entrance (x 103..107).
 *   - North edge z=312 is 7 m south of the south ring road
 *     (z 295..305): road access + north entrance apron to the verge.
 *     East entrance faces the airport across open ground; no route
 *     crosses runway/apron.
 *   - 549 m from Greater Iqbal Park centre, ~645 m from City Park.
 *   - Headless collider probe (full world build): 0 existing
 *     colliders in the rect, terrainHeight 0 throughout.
 *     See gcc-r5-harness/r28a-second-park-notes.md.
 *
 * R31 AUDIT — why the owner saw an empty park (6 Dec 01:29 PKT):
 *   1. LAZY LOAD, not placement. Every play/fountain/bench/kiosk GLB
 *      is placed by placeFurniture(), which is async fire-and-forget
 *      (city-furniture.js): the GLB lands in the background some time
 *      AFTER the world build. W09's screenshots were taken ~1 s after
 *      the build, so the blue mat, fountain plaza and benches were all
 *      still empty in the stills — the equipment exists in code
 *      (counts prove it) but had not landed yet. The Design 2 retake
 *      probe MUST wait for the GLBs (poll scene children / wait +
 *      re-render) before capturing; see cdp-r31-secondpark-design2.mjs.
 *   2. CAMERA AIM. W09 shot 02 was taken from (-124,7,350) looking at
 *      (-142,1,330) — i.e. looking NORTH-WEST, away from the east play
 *      zone; the mat filled the foreground empty. The retake camera
 *      sits WEST of the park looking EAST at the play zone, so swings /
 *      slides face the lens.
 *   3. DENSITY. The old layout read sparse from above: one merged
 *      playground.glb + 4 small pieces on a 28 m mat, plain lawns.
 *      Design 2 fixes this with 4 extra colourful structures, a pool,
 *      6 palms, 12 flower beds and a pool deck ring path.
 *
 * DESIGN 2 LAYOUT (all inside the same 80 x 34 m rect, no site change):
 *   - WEST — SWIMMING POOL (R31 pool rebuild, owner feedback 6 Dec
 *     11:10 PKT: the old pond layout read as swings-in-the-water, so
 *     the pond/fountain is GONE): rectangular pool 20 x 10 m, water
 *     x -178..-158, z 324..334, centred (-168,329), on a pale tiled
 *     deck (24 x 14 m, x -180..-156, z 322..336) with a low hedge
 *     ring (gaps at the path entries) so the pool reads as its own
 *     zone. Raised mosaic-tile rim (alternating blue/white tiles),
 *     clear bright-blue water (fresh scrolling texture per call, so
 *     scrolling it never moves the lake/river) over a dark-blue floor
 *     with 3 darker lane lines along the length, metal ladder at the
 *     west short end. The old EW main path through the pond is
 *     REMOVED; EW now runs west stub -> deck ring -> NS path. NS path
 *     (x -150) stays 6.5 m clear of the pool's east edge. Pool water
 *     is a plain collider (player cannot walk on water) that IS
 *     swim-tagged R32 (world.js tags the pool rect alongside the
 *     sea/lake rects, so a swimmer is exempt while swimming, exactly
 *     like sea/lake; a walker is still blocked). Entry is via the
 *     west ladder or the east steps only (city-swim.js
 *     POOL_ENTER_ZONES).
 *   - EAST — PLAYGROUND on the blue/red rubber mat: hero
 *     playground.glb + 4 R28A pieces + 4 NEW decimated Vinish pieces
 *     (CC BY 4.0): swing-set (green frame, big + toddler swings),
 *     nest-swing (wood frame, blue nest), wave-slide (blue slide,
 *     red/yellow frame), play-tower (red roof, green slide, rope
 *     bridge, steering wheel). Swings sit on the EAST edge facing
 *     west, so the east-aimed shot sees them head-on. ALL 8 pieces
 *     stay on the east mat (centres x >= -132), >= 26 m from the
 *     pool's east edge — lawn + NS path between pool and play, so no
 *     play piece can ever read as in/near the water.
 *   - PALMS: 4 royal palms (17 m, scale 0.5) + 2 bottle palms,
 *     benches 6 (2 facing the pool from the west lawn, 1 north + 1
 *     south of the pool, 2 facing the playground), 12 flower beds,
 *     8 maple/oak trees, 6 lamps (2 moved off the pond), kiosk +
 *     canopy swing moved to the NW/SW lawn, 2 picnic tables.
 *   - Colliders on equipment/pool/hedges/benches/trees/lamps only —
 *     never on the play mat, ring path or paths; every entrance gap
 *     walkable. No new point lights, no per-frame allocation; static
 *     geometry in buckets (one material per bucket), GLBs lazy-loaded
 *     in the background via placeFurniture (colliders registered at
 *     build).
 *
 *   export function buildSecondPark(ctx) -> {
 *     colliders, tris, meshes, counts, park, poi, npcSpots,
 *     update(dt, elapsed), setAnimationEnabled(on) }
 *   export const SECOND_PARK / SECOND_PARK_POI / SECOND_PARK_NPC_SPOTS
 *
 * Shared edits needed (coordinator-serialized — this worker edits ONLY
 * this module + the 4 new GLB files; sw.js / CREDITS.md are NOT edited
 * here because parallel R31 workers share them): sw.js CORE add the 4
 * new GLBs (see r31-secondpark-design2-notes.md for exact lines) and
 * CREDITS.md add the 4 Vinish lines. No world.js change — the module
 * is already wired (R28I).
 * NPC spots are exported only; this module places NO people.
 */

import { placeFurniture } from './city-furniture.js';

export const SECOND_PARK = {
  id: 'airport-family-park',
  name: 'Airport Family Park',
  center: [-150, 329],
  x0: -190, x1: -110, z0: 312, z1: 346,
  entrances: [
    { x: -150, z: 312, side: 'north' }, // from south ring road verge
    { x: -150, z: 346, side: 'south' },
    { x: -190, z: 329, side: 'west' },
    { x: -110, z: 329, side: 'east' }, // toward South Airport
  ],
};

// Map POI for the coordinator's index.html edit (big map + minimap):
//   poi(-150, 329, '#7dff5e', '🌳 Airport Family Park', 0, -26, 'center');
export const SECOND_PARK_POI = {
  id: 'airport-family-park', name: 'Airport Family Park',
  x: -150, z: 329, icon: '🌳',
};

// [x, z, y, rotY, role] — every spot outside every collider below
// (bench sitters sit ON benches, as in City Park).
export const SECOND_PARK_NPC_SPOTS = [
  [-182, 326, 0.45, Math.PI / 2, 'bench-sitter'], // west lawn, faces pool (east)
  [-144, 334, 0.45, Math.PI / 2, 'bench-sitter'], // faces play zone (east)
  [-158, 340, 0.45, Math.PI, 'bench-sitter'], // south of pool, faces pool (north)
  [-158, 318, 0.45, 0, 'bench-sitter'], // north of pool, faces pool (south)
  [-150, 320, 0, 0, 'path-walker'], // NS path
  [-136, 329, 0, Math.PI / 2, 'path-walker'], // east EW path, play zone edge
  [-127, 334, 0, Math.PI, 'playground-kid'], // by merry-go-round, clear of it
  [-118, 332, 0, Math.PI, 'playground-kid'], // by nest swing / wave slide, clear
];

export function buildSecondPark(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const M = ctx.mats;
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = SECOND_PARK;
  const CX = -150, CZ = 329;
  // Pool centre (R31 pool rebuild): west side only, clear of NS path (x -150) by 6.5 m.
  const PX = -168, PZ = 329;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();
  const counts = {
    playgrounds: 1, playPieces: 8, benches: 0, trees: 0, palms: 0, lamps: 0,
    flowerBeds: 0, picnicTables: 0, canopySwings: 1, kiosks: 1,
    fountains: 0, entrances: 4, signs: 0, glbTris: 0, pool: 1, ladder: 1,
    laneLines: 3, mosaicTiles: 0, steps: 0,
  };

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketMats.add(mat);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ, extra) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
      ...(extra || {}),
    });
  }
  // Axis-aligned collider for a w x d footprint centred (x,z), yaw rotY.
  function addColRot(x, z, w, d, rotY) {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    const hw = (c * w + s * d) / 2, hd = (s * w + c * d) / 2;
    addCol(x - hw, x + hw, z - hd, z + hd);
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 4; // addSign merged double plane
    separateMeshes++;
    counts.signs++;
  }
  // Place a GLB (async, background) + register its collider now, so a
  // failed/slow load still leaves the spot solid. glbTris is the
  // measured triangle count of the file (perf accounting).
  function glb(file, x, z, rotY, scale, colW, colD, glbTris, onPlaced) {
    placeFurniture(ctx.group, file, x, 0, z, rotY, scale, onPlaced);
    if (colW > 0) addColRot(x, z, colW, colD, rotY);
    counts.glbTris += glbTris;
  }

  /* ---------- Own materials (one bucket each) ---------- */
  const lawnMat = new T.MeshStandardMaterial({ color: 0x4a8f3f, roughness: 0.95 });
  const lawnLightMat = new T.MeshStandardMaterial({ color: 0x57a34a, roughness: 0.95 });
  const pavingMat = new T.MeshStandardMaterial({ color: 0xb8a888, roughness: 0.9 });
  const hedgeMat = new T.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95 });
  const rubberBlueMat = new T.MeshStandardMaterial({ color: 0x2456c8, roughness: 0.85 });
  const rubberRedMat = new T.MeshStandardMaterial({ color: 0xc83a3a, roughness: 0.85 });
  const soilMat = new T.MeshStandardMaterial({ color: 0x4a3520, roughness: 1 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const deckMat = new T.MeshStandardMaterial({ color: 0xe6dcc3, roughness: 0.85 });
  const rimMat = new T.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.7 });
  const poolFloorMat = new T.MeshStandardMaterial({ color: 0x0b4f8a, roughness: 0.6 });
  const laneMat = new T.MeshStandardMaterial({ color: 0x062a52, roughness: 0.6 });
  const mosaicBlueMat = new T.MeshStandardMaterial({ color: 0x1a5fb0, roughness: 0.7 });
  const mosaicLightMat = new T.MeshStandardMaterial({ color: 0x7ec8e8, roughness: 0.7 });
  const mosaicWhiteMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const silverMat = new T.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.85 });
  // Pool water: same look as Grand Lake (city-lake.js). waterTexture()
  // returns a FRESH canvas texture per call, so scrolling this copy
  // never moves the lake/river water. Kept fairly transparent (0.7)
  // so the dark floor + lane lines read through the clear blue water,
  // as in the lap-pool reference.
  const waterTex = ctx.tex.waterTexture();
  waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
  const waterMat = new T.MeshStandardMaterial({
    map: waterTex, color: 0x35a0d8, transparent: true, opacity: 0.7,
    roughness: 0.1, metalness: 0.2, side: T.DoubleSide,
  });
  const flowerMats = [0xff6fa5, 0xffc400, 0xffffff, 0xff5533].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));

  const poleGeo = new T.CylinderGeometry(0.09, 0.12, 5.2, 6);
  const bedGeo = new T.CylinderGeometry(1.5, 1.6, 0.28, 18);
  const blossomGeo = new T.SphereGeometry(0.17, 6, 5);

  /* ---------- Lawns: mowing stripes over the whole rect ---------- */
  for (let i = 0, x = X0; x < X1; i++, x += 8) {
    const w = Math.min(8, X1 - x);
    add(i % 2 ? lawnLightMat : lawnMat, boxGeo,
      xform(x + w / 2, 0.05, CZ, 0, w, 0.1, Z1 - Z0), { receiveShadow: true });
  }

  /* ---------- Paths: perimeter loop + crossing + entrance aprons ----------
     R31 pool rebuild: the old EW main path through the pond is GONE. EW
     now runs west stub (west entrance -> pool deck west edge) -> deck
     ring around the pool -> deck link -> NS path -> east stretch. No
     path crosses the water; the deck itself (no collider) is the ring. */
  function path(cx, cz, w, d) {
    add(pavingMat, boxGeo, xform(cx, 0.08, cz, 0, w, 0.06, d), { receiveShadow: true });
  }
  path(CX, 316, 74, 2); path(CX, 342, 74, 2); // loop north / south
  path(-186, CZ, 2, 24); path(-114, CZ, 2, 24); // loop west / east
  path(-185, CZ, 10, 3); // EW west stub: west entrance -> pool deck west edge
  path(-152.25, CZ, 7.5, 3); // deck link: pool deck east edge -> NS path
  path(-130, CZ, 40, 3); // EW east stretch: NS path -> east entrance
  path(CX, CZ, 3, Z1 - Z0); // NS main path
  path(CX, 310, 6, 4); // north apron to ring-road verge (z 308..312)
  path(CX, 348, 6, 4); // south apron (z 346..350)
  path(-107, CZ, 6, 4); // east apron toward airport (x -110..-104)
  path(-193, CZ, 6, 4); // west apron (x -196..-190)
  // Centre plaza: red ring disc under a paving disc (path junction east of pool).
  const ringGeo = new T.CircleGeometry(5.9, 36); ringGeo.rotateX(-Math.PI / 2);
  add(rubberRedMat, ringGeo, xform(CX, 0.1, CZ, 0), { receiveShadow: true });
  const plazaGeo = new T.CircleGeometry(5.5, 36); plazaGeo.rotateX(-Math.PI / 2);
  add(pavingMat, plazaGeo, xform(CX, 0.12, CZ, 0), { receiveShadow: true });

  /* ---------- Hedge perimeter with 4 entrance gaps ---------- */
  function hedge(cx, cz, w, d) {
    add(hedgeMat, boxGeo, xform(cx, 0.45, cz, 0, w, 0.9, d), { castShadow: true });
    addCol(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
  }
  hedge(-172, Z0, 36, 0.5); hedge(-128, Z0, 36, 0.5); // north, gap x -154..-146
  hedge(-172, Z1, 36, 0.5); hedge(-128, Z1, 36, 0.5); // south, gap x -154..-146
  hedge(X0, 319, 0.5, 14); hedge(X0, 339, 0.5, 14); // west, gap z 326..332
  hedge(X1, 319, 0.5, 14); hedge(X1, 339, 0.5, 14); // east, gap z 326..332

  /* ---------- Entrance signs ---------- */
  for (const px of [-154.5, -145.5]) {
    add(steelMat, boxGeo, xform(px, 1.6, Z0, 0, 0.3, 3.2, 0.3), { castShadow: true });
    addCol(px - 0.15, px + 0.15, Z0 - 0.15, Z0 + 0.15);
  }
  add(darkMat, boxGeo, xform(CX, 3.3, Z0, 0, 10, 0.7, 0.3), { castShadow: true });
  sign('AIRPORT FAMILY PARK', '#7dff5e', CX, 3.3, Z0 - 0.2, Math.PI, 9, 'فیملی پارک');
  for (const pz of [325.5, 332.5]) {
    add(steelMat, boxGeo, xform(X1, 1.4, pz, 0, 0.25, 2.8, 0.25), { castShadow: true });
    addCol(X1 - 0.13, X1 + 0.13, pz - 0.13, pz + 0.13);
  }
  add(darkMat, boxGeo, xform(X1, 2.9, CZ, 0, 0.3, 0.6, 8), { castShadow: true });
  sign('FAMILY PARK', '#7dff5e', X1 + 0.2, 2.9, CZ, Math.PI / 2, 7);

  /* ---------- SWIMMING POOL (R31 pool rebuild, west side only) ----------
     Rectangular pool, water 20 x 10 m (x -178..-158, z 324..334),
     centred (-168,329), on a pale tiled deck 24 x 14 m
     (x -180..-156, z 322..336). Lawn slabs top out at y 0.10, so the
     pool sits ABOVE them as a raised rimmed pool, as in the reference:
     deck 0.11 (top 0.14), floor 0.13 (top 0.15), lane lines 0.155,
     water 0.20, rim 0.11..0.25 with mosaic tiles on top at 0.26.
     NO fountain, NO lily pads, NO reeds — a fountain does not belong
     in a swimming pool. A low hedge ring (0.5 m, gaps at the path
     entries) marks the pool as its own zone; the deck strips between
     rim and hedge (1.0-1.8 m) are the walkable ring around the water.
     Pool east edge (-158) is 6.5 m clear of the NS path (x -151.5)
     and >= 26 m clear of the nearest play piece. */
  // Pale tiled deck surround.
  add(deckMat, boxGeo, xform(PX, 0.11, PZ, 0, 24, 0.06, 14), { receiveShadow: true });
  // Dark-blue pool floor.
  add(poolFloorMat, boxGeo, xform(PX, 0.13, PZ, 0, 20, 0.04, 10), { receiveShadow: true });
  // 3 darker lane lines along the length (x), on the floor.
  for (const lz of [326.7, 329, 331.3]) {
    add(laneMat, boxGeo, xform(PX, 0.155, lz, 0, 19, 0.02, 0.3));
  }
  // Clear bright-blue water surface (scrolls in update()).
  const poolWaterGeo = new T.PlaneGeometry(20, 10); poolWaterGeo.rotateX(-Math.PI / 2);
  add(waterMat, poolWaterGeo, xform(PX, 0.2, PZ, 0), { receiveShadow: true });
  // Raised rim frame around the water.
  add(rimMat, boxGeo, xform(PX, 0.18, 334.4, 0, 21.6, 0.14, 0.8), { receiveShadow: true });
  add(rimMat, boxGeo, xform(PX, 0.18, 323.6, 0, 21.6, 0.14, 0.8), { receiveShadow: true });
  add(rimMat, boxGeo, xform(-178.4, 0.18, PZ, 0, 0.8, 0.14, 10), { receiveShadow: true });
  add(rimMat, boxGeo, xform(-157.6, 0.18, PZ, 0, 0.8, 0.14, 10), { receiveShadow: true });
  // Mosaic tile border: alternating blue / light-blue / white 0.4 m
  // tiles in a single row along the top of the rim — reads as mosaic
  // tiling, not plain blue (cf. ref 1 Greek-key mosaic border).
  const mosaicMats = [mosaicBlueMat, mosaicLightMat, mosaicWhiteMat];
  let tileI = 0;
  function mosaicTile(tx, tz) {
    add(mosaicMats[tileI % 3], boxGeo, xform(tx, 0.26, tz, 0, 0.4, 0.02, 0.4));
    tileI++; counts.mosaicTiles++;
  }
  for (let i = 0; i < 54; i++) { const tx = -178.6 + i * 0.4; mosaicTile(tx, 334.4); mosaicTile(tx, 323.6); }
  for (let j = 0; j < 25; j++) { const tz = 324.2 + j * 0.4; mosaicTile(-178.4, tz); mosaicTile(-157.6, tz); }
  // Pool water blocks walking (plain collider, water-tagged; R32 it
  // IS swim-tagged — world.js tags this exact rect for the swim
  // exemption, so a walker is blocked but a swimmer is not).
  addCol(PX - 10, PX + 10, PZ - 5, PZ + 5, { water: true });
  // Metal ladder at the west short end (procedural: 2 silver rails +
  // 5 rungs). R32: rails run 0.0..1.3 (down to the floor, up over
  // the rim as a handrail) and the lowest rung sits at the waterline
  // (y 0.25, water 0.20) so a swimmer can grip it and climb out.
  // NO collider on the ladder any more (R31's addCol(-178,-177.2,
  // 328,330) blocked the very entry it marked): the ladder zone is
  // the swim entry (city-swim.js POOL_ENTER_ZONES), and the 0.07 m
  // rails need no solidity. A walker on the deck is still stopped
  // by the water collider itself.
  for (const rz of [328.3, 329.7]) {
    add(silverMat, boxGeo, xform(-177.6, 0.65, rz, 0, 0.07, 1.3, 0.07), { castShadow: true });
  }
  for (const ry of [0.25, 0.5, 0.75, 1.0, 1.2]) {
    add(silverMat, boxGeo, xform(-177.6, ry, 329, 0, 0.06, 0.06, 1.4), { castShadow: true });
  }
  // Entry steps at the east short end (R32 pool swim): 3 pale-tile
  // treads descending westward from the east rim into the water,
  // 3 m wide (z 327.5..330.5, centred z 329), matching POOL_STEPS.
  // No collider (they sit inside the water collider; a swimmer
  // passes over them, a walker never reaches them). NOTE: the R31
  // pool is a RAISED pool — floor top y 0.15, water y 0.20, only
  // 5 cm deep — so these are shallow entry treads (tops 0.24 /
  // 0.20 / 0.16), not a deep stair. A deep basin (sunk floor, split
  // lawn/deck) is a separate R33 job; the swim state, entry/exit
  // and climb-out in this patch do not depend on it.
  for (let i = 0; i < 3; i++) {
    const sx = -158.35 - i * 0.7; // tread centres -158.35 / -159.05 / -159.75
    const topY = 0.24 - i * 0.04; // tread tops 0.24 / 0.20 / 0.16
    add(deckMat, boxGeo, xform(sx, topY - 0.05, 329, 0, 0.7, 0.1, 3.0), { receiveShadow: true });
    counts.steps++;
  }
  // Low hedge ring around the deck (0.5 m), with gaps at the path
  // entries (west stub z 327..331, deck link z 327..331, north/south
  // x -170..-166) so the pool zone stays walkable around the water.
  function lowHedge(cx, cz, w, d) {
    add(hedgeMat, boxGeo, xform(cx, 0.25, cz, 0, w, 0.5, d), { castShadow: true });
    addCol(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
  }
  lowHedge(-174, 322, 8, 0.4); lowHedge(-162, 322, 8, 0.4); // north, gap x -170..-166
  lowHedge(-174, 336, 8, 0.4); lowHedge(-162, 336, 8, 0.4); // south, gap x -170..-166
  lowHedge(-180, 325.5, 0.4, 3); lowHedge(-180, 332.5, 0.4, 3); // west, gap z 327..331
  lowHedge(-156, 325.5, 0.4, 3); lowHedge(-156, 332.5, 0.4, 3); // east, gap z 327..331

  /* ---------- Play zone (east): rubber safety surface ---------- */
  add(rubberRedMat, boxGeo, xform(-126, 0.07, CZ, 0, 28, 0.08, 28), { receiveShadow: true });
  add(rubberBlueMat, boxGeo, xform(-126, 0.1, CZ, 0, 26, 0.06, 26), { receiveShadow: true });

  // Moving play-piece nodes, captured when each GLB lands.
  const movers = {
    turntable: null, beam: null, whale: null, trapeze1: null, trapeze2: null,
    swing: null, toddler: null, nest: null, wheel: null,
  };
  function capture(name) {
    return (clone) => {
      clone.traverse((o) => {
        if (o.name === 'Turntable') movers.turntable = o;
        else if (o.name === 'Beam') movers.beam = o;
        else if (o.name === 'Whale') movers.whale = o;
        else if (o.name === 'Trapeze_1') movers.trapeze1 = o;
        else if (o.name === 'Trapeze_2') movers.trapeze2 = o;
        else if (o.name === 'Swing') movers.swing = o;
        else if (o.name === 'Toddler_Swing') movers.toddler = o;
        else if (o.name === 'Nest') movers.nest = o;
        else if (o.name === 'Steering_Wheel') movers.wheel = o;
      });
      void name;
    };
  }

  // Hero play structure: tower + slides + swing frame (real GLB).
  glb('assets/props/playground.glb', -130, 320.5, Math.PI, 0.8, 16.1, 13.0, 13379);
  // Design 2 NEW pieces (decimated Vinish, CC BY 4.0 — see header):
  // play-tower (red roof, green slide) faces west toward the pool/camera.
  glb('assets/props/play-tower.glb', -118, 320, -Math.PI / 2, 1, 4.4, 3.9, 11873, capture('tower'));
  // Swing-set on the EAST side, just north of the EW path (frame along
  // z, swings facing west/east) so the east-aimed shot sees it head-on
  // without blocking the path.
  glb('assets/props/play-swing-set.glb', -118, 324.5, Math.PI / 2, 1, 1.6, 3.7, 9434, capture('swingset'));
  // Nest swing (wood frame, blue nest) beside the swing-set.
  glb('assets/props/play-nest-swing.glb', -117, 326.5, Math.PI / 2, 1, 1.8, 3.2, 10320, capture('nestswing'));
  // Wave slide (blue slide, red/yellow frame), slide facing north.
  glb('assets/props/play-wave-slide.glb', -114.5, 334.5, Math.PI, 1, 0.9, 4.4, 9892, capture('waveslide'));
  // R28A decimated Vinish pieces (kept). Monkey bars + merry-go-round
  // moved east in the R31 pool rebuild (were (-136.5,320) / (-133,336.5))
  // so EVERY play piece centre is east of x -132, >= 26 m from the pool.
  glb('assets/props/play-monkey-bars.glb', -131, 320, 0, 1, 1.4, 3.6, 5044, capture('monkey'));
  glb('assets/props/play-merry-go-round.glb', -131, 334, 0, 1, 2.4, 2.4, 3404, capture('merry'));
  glb('assets/props/play-seesaw.glb', -128.5, 337, Math.PI / 2, 1, 0.9, 3.5, 3289, capture('seesaw'));
  glb('assets/props/play-spring-rider.glb', -120, 337.5, Math.PI / 2, 1, 0.9, 1.4, 3632, capture('spring'));

  /* ---------- Centre + west lawn GLBs (existing credited assets) ----------
     Kiosk + canopy swing moved off the pond (were (-158,319) / (-172,320)).
     Canopy swing (-186,338) is 8 m west of the pool's west edge — clear.
     Picnic table 1 moved in the R31 pool rebuild (was (-178,336), 2 m
     from the pool's south edge) to the NW lawn, clear of the deck. */
  glb('assets/props/seat-canopy-swing.glb', -186, 338, 0, 1, 2.4, 1.8, 7838);
  glb('assets/props/kiosk-park.glb', -184, 318, 0, 1, 2.9, 2.5, 3146);
  for (const [tx, tz, ry] of [[-186, 322, 0.3], [-164, 338, -0.2]]) {
    glb('assets/props/table-picnic.glb', tx, tz, ry, 1, 2.0, 1.7, 2240);
    counts.picnicTables++;
  }

  /* ---------- Benches (real GLB) — 2 face the pool from the west lawn,
     1 north + 1 south of the pool, 2 face the playground. West-lawn
     benches are 4 m from the water's west edge; north/south benches
     6 m from the water — all >= 2 m from the water edge. ---------- */
  for (const [bx, bz, br] of [
    [-182, 326, Math.PI / 2], [-182, 332, Math.PI / 2], // west lawn, face pool (east)
    [-144, 334, Math.PI / 2], [-144, 322, Math.PI / 2], // face play zone (east)
    [-158, 340, Math.PI], // south of pool, face pool (north)
    [-158, 318, 0], // north of pool, face pool (south)
  ]) {
    glb('assets/props/bench-park.glb', bx, bz, br, 1, 1.9, 0.8, 5912);
    counts.benches++;
  }

  /* ---------- Trees (real decimated GLBs, CORE maple/oak) ---------- */
  for (const [tx, tz, file, s] of [
    [-186, 318, 'vinish-maple-dec2500', 0.55], [-186, 340, 'vinish-oak-dec2500', 0.55],
    [-176, 342.5, 'vinish-maple-dec2500', 0.5], [-162, 342.5, 'vinish-oak-dec2500', 0.5],
    [-168, 318.5, 'vinish-oak-dec2500', 0.45], [-144, 318, 'vinish-maple-dec2500', 0.5],
    [-132, 344, 'vinish-oak-dec2500', 0.45], [-114, 344, 'vinish-maple-dec2500', 0.45],
  ]) {
    glb('assets/trees/' + file + '.glb', tx, tz, 0, s, 0.8, 0.8, 2499);
    counts.trees++;
  }

  /* ---------- Palms (Design 2 — real Vinish/Mint GLBs, already in sw CORE) ---------- */
  for (const [px, pz, file, s, col] of [
    [-178, 318, 'vinish-palms-royal-palm', 0.5, 1.0],
    [-144, 318.5, 'vinish-palms-royal-palm', 0.5, 1.0],
    [-178, 340, 'vinish-palms-royal-palm', 0.5, 1.0],
    [-144, 344.5, 'vinish-palms-royal-palm', 0.5, 1.0],
    [-188, 332, 'vinish-palms-bottle-palm', 0.8, 0.8],
    [-146, 343.5, 'vinish-palms-bottle-palm', 0.8, 0.8],
  ]) {
    glb('assets/trees/' + file + '.glb', px, pz, 0, s, col, col, file.includes('royal') ? 3384 : 1488);
    counts.palms++;
  }

  /* ---------- Lamps: shared mats = auto-on at night ----------
     2 moved off the pond (were (-160,325) / (-160,333), in the water);
     the 2 pool-side lamps (-160,318.2) / (-160,340) are 5.8-6 m from
     the water edge — clear of the pool and deck. */
  for (const [lx, lz] of [[-184, 325], [-160, 318.2], [-142, 325], [-184, 333], [-160, 340], [-142, 333]]) {
    add(M.lampPoleMat, poleGeo, xform(lx, 2.6, lz), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(lx, 5.15, lz));
    add(M.poolMat, M.poolGeo, xform(lx, 0.14, lz, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(lx - 0.3, lx + 0.3, lz - 0.3, lz + 0.3);
    counts.lamps++;
  }

  /* ---------- Patterned circular flower beds (12 — 4 old spots were
     inside the pond, so beds moved to the rim / lawn strips; all 12
     re-checked clear of the R31 pool deck x -180..-156, z 322..336) ---------- */
  const bedSpots = [
    [-182, 322], [-182, 336], [-186, 329],
    [-170, 339.5], [-147, 339.5],
    [-144, 322], [-144, 336],
    [-174, 318.5], [-152, 318.5], [-174, 339.5], [-152, 339.5],
    [-170, 319],
  ];
  bedSpots.forEach(([bx, bz], i) => {
    add(soilMat, bedGeo, xform(bx, 0.2, bz), { castShadow: true });
    const discGeo = new T.CircleGeometry(1.35, 18); discGeo.rotateX(-Math.PI / 2);
    add(flowerMats[i % flowerMats.length], discGeo, xform(bx, 0.36, bz));
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + i;
      add(flowerMats[(i + k) % flowerMats.length], blossomGeo,
        xform(bx + Math.cos(a) * 0.85, 0.48, bz + Math.sin(a) * 0.85));
    }
    counts.flowerBeds++;
  });

  /* ---------- Gentle play-piece + water animation (no allocation) ---------- */
  let animEnabled = true;
  function update(dt, elapsed) {
    if (!animEnabled) return;
    const t = elapsed || 0;
    if (movers.turntable) movers.turntable.rotation.y = t * 0.35;
    if (movers.beam) movers.beam.rotation.x = Math.sin(t * 0.9) * 0.14;
    if (movers.whale) movers.whale.rotation.x = Math.sin(t * 1.6) * 0.12;
    if (movers.trapeze1) movers.trapeze1.rotation.x = Math.sin(t * 1.1) * 0.18;
    if (movers.trapeze2) movers.trapeze2.rotation.x = Math.sin(t * 1.1 + 1.4) * 0.18;
    if (movers.swing) movers.swing.rotation.x = Math.sin(t * 1.1) * 0.12;
    if (movers.toddler) movers.toddler.rotation.x = Math.sin(t * 1.1 + 1.2) * 0.12;
    if (movers.nest) movers.nest.rotation.x = Math.sin(t * 0.9) * 0.1;
    if (movers.wheel) movers.wheel.rotation.z = Math.sin(t * 0.5) * 0.6;
    waterTex.offset.x = (t * 0.008) % 1;
    void dt;
  }
  function setAnimationEnabled(on) { animEnabled = !!on; }

  return {
    colliders,
    tris: tris + counts.glbTris,
    bucketTris: tris,
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    counts,
    park: SECOND_PARK,
    poi: SECOND_PARK_POI,
    npcSpots: SECOND_PARK_NPC_SPOTS,
    update,
    setAnimationEnabled,
  };
}
