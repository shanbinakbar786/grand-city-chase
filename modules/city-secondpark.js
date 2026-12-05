/**
 * Grand City Chase — SECOND PARK near South Airport (Worker W28A, R28)
 * =====================================================================
 * Owner order 5 Dec 21:11 PKT (second far-apart park, NO Minar) +
 * 21:15 addition (near an airport, a little away from it).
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
 * DESIGN (owner swing/playground references 5 Dec 20:59 PKT: colourful
 * modern multi-slide play structures, swing frame, blue/red rubber
 * safety surface, lawns, trees, lamps — no reference logo/text used):
 *   - East play zone on blue rubber mat with red border: real Vinish
 *     playground.glb (tower + slides + swing frame + seesaw, scale
 *     0.8, rotated PI so it does not read as a clone of City Park /
 *     Greater Iqbal), plus decimated Vinish pieces (CC BY 4.0):
 *     merry-go-round, seesaw, spring rider, monkey bars — each
 *     decimated to 3.3k-5.0k tris, textures 256 px, moving nodes
 *     (Turntable / Beam / Whale / Trapeze) gently animated.
 *   - West/centre: mowing-striped lawns, crossing + perimeter-loop
 *     brick paths, centre plaza with stone fountain GLB, canopy
 *     swing, picnic tables, park kiosk, patterned circular flower
 *     beds, hedge perimeter with 4 entrance gaps, real decimated
 *     maple/oak trees, park benches, lamps on the shared lamp
 *     materials (auto-on at night via world.js day/night lerp).
 *   - Colliders on equipment/hedges/benches/trees/lamps only —
 *     never on the play mat or paths; every entrance gap walkable.
 *   - No new point lights, no per-frame allocation; static geometry
 *     in buckets (one material per bucket), GLBs lazy-loaded in the
 *     background via placeFurniture (colliders registered at build).
 *
 *   export function buildSecondPark(ctx) -> {
 *     colliders, tris, meshes, counts, park, poi, npcSpots,
 *     update(dt, elapsed), setAnimationEnabled(on) }
 *   export const SECOND_PARK / SECOND_PARK_POI / SECOND_PARK_NPC_SPOTS
 *
 * Wiring is coordinator-serialized (world.js / sw.js / CREDITS.md /
 * index.html POI) — exact proposal in r28a-second-park-notes.md.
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

// [x, z, y, rotY, role] — every spot outside every collider below.
export const SECOND_PARK_NPC_SPOTS = [
  [-180, 326, 0.45, 0, 'bench-sitter'], // faces EW path (south)
  [-164, 332, 0.45, Math.PI, 'bench-sitter'], // faces EW path (north)
  [-142, 334, 0.45, Math.PI / 2, 'bench-sitter'], // faces play zone (east)
  [-150, 320, 0, 0, 'path-walker'], // NS path
  [-172, 329, 0, Math.PI / 2, 'path-walker'], // EW path
  [-130, 334, 0, Math.PI, 'playground-kid'], // by merry-go-round, clear of it
  [-121, 334.5, 0, Math.PI, 'playground-kid'], // by seesaw, clear of it
  [-118, 332, 0, 0, 'playground-kid'], // play mat south edge
];

export function buildSecondPark(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const M = ctx.mats;
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = SECOND_PARK;
  const CX = -150, CZ = 329;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();
  const counts = {
    playgrounds: 1, playPieces: 4, benches: 0, trees: 0, lamps: 0,
    flowerBeds: 0, picnicTables: 0, canopySwings: 1, kiosks: 1,
    fountains: 1, entrances: 4, signs: 0, glbTris: 0,
  };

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

  /* ---------- Paths: perimeter loop + crossing + entrance aprons ---------- */
  function path(cx, cz, w, d) {
    add(pavingMat, boxGeo, xform(cx, 0.08, cz, 0, w, 0.06, d), { receiveShadow: true });
  }
  path(CX, 316, 74, 2); path(CX, 342, 74, 2); // loop north / south
  path(-186, CZ, 2, 24); path(-114, CZ, 2, 24); // loop west / east
  path(CX, CZ, X1 - X0, 3); // EW main path
  path(CX, CZ, 3, Z1 - Z0); // NS main path
  path(CX, 310, 6, 4); // north apron to ring-road verge (z 308..312)
  path(CX, 348, 6, 4); // south apron (z 346..350)
  path(-107, CZ, 6, 4); // east apron toward airport (x -110..-104)
  path(-193, CZ, 6, 4); // west apron (x -196..-190)
  // Centre plaza: red ring disc under a paving disc.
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

  /* ---------- Play zone (east): rubber safety surface ---------- */
  add(rubberRedMat, boxGeo, xform(-126, 0.07, CZ, 0, 28, 0.08, 28), { receiveShadow: true });
  add(rubberBlueMat, boxGeo, xform(-126, 0.1, CZ, 0, 26, 0.06, 26), { receiveShadow: true });

  // Moving play-piece nodes, captured when each GLB lands.
  const movers = { turntable: null, beam: null, whale: null, trapeze1: null, trapeze2: null };
  function capture(name) {
    return (clone) => {
      clone.traverse((o) => {
        if (o.name === 'Turntable') movers.turntable = o;
        else if (o.name === 'Beam') movers.beam = o;
        else if (o.name === 'Whale') movers.whale = o;
        else if (o.name === 'Trapeze_1') movers.trapeze1 = o;
        else if (o.name === 'Trapeze_2') movers.trapeze2 = o;
      });
      void name;
    };
  }

  // Hero play structure: tower + slides + swing frame (real GLB).
  glb('assets/props/playground.glb', -124, 323.5, Math.PI, 0.8, 16.1, 13.0, 13379);
  // Decimated Vinish pieces (see header; files in assets/props/play-*.glb).
  glb('assets/props/play-monkey-bars.glb', -136.5, 320, 0, 1, 1.4, 3.6, 5044, capture('monkey'));
  glb('assets/props/play-merry-go-round.glb', -133, 336.5, 0, 1, 2.4, 2.4, 3404, capture('merry'));
  glb('assets/props/play-seesaw.glb', -124, 337, Math.PI / 2, 1, 0.9, 3.5, 3289, capture('seesaw'));
  glb('assets/props/play-spring-rider.glb', -116.5, 336.5, Math.PI / 2, 1, 0.9, 1.4, 3632, capture('spring'));

  /* ---------- Centre + west lawn GLBs (existing credited assets) ---------- */
  glb('assets/props/fountain-stone.glb', CX, CZ, 0, 0.9, 2.5, 2.5, 7336);
  glb('assets/props/seat-canopy-swing.glb', -172, 320, 0, 1, 2.4, 1.8, 7838);
  glb('assets/props/kiosk-park.glb', -158, 319, Math.PI, 1, 2.9, 2.5, 3146);
  for (const [tx, tz, ry] of [[-178, 336, 0.3], [-164, 338, -0.2]]) {
    glb('assets/props/table-picnic.glb', tx, tz, ry, 1, 2.0, 1.7, 2240);
    counts.picnicTables++;
  }

  /* ---------- Benches (real GLB) ---------- */
  for (const [bx, bz, br] of [
    [-180, 326, 0], [-164, 326, 0], // north of EW path, face south
    [-180, 332, Math.PI], [-164, 332, Math.PI], // south, face north
    [-142, 334, Math.PI / 2], // face play zone (east)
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

  /* ---------- Lamps: shared mats = auto-on at night ---------- */
  for (const [lx, lz] of [[-184, 325], [-160, 325], [-142, 325], [-184, 333], [-160, 333], [-142, 333]]) {
    add(M.lampPoleMat, poleGeo, xform(lx, 2.6, lz), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(lx, 5.15, lz));
    add(M.poolMat, M.poolGeo, xform(lx, 0.14, lz, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(lx - 0.3, lx + 0.3, lz - 0.3, lz + 0.3);
    counts.lamps++;
  }

  /* ---------- Patterned circular flower beds ---------- */
  const bedSpots = [
    [-182, 322], [-170, 323], [-182, 336], [-170, 335],
    [-156, 322], [-156, 336], [-144, 322], [-144, 336],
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

  /* ---------- Gentle play-piece animation (no allocation) ---------- */
  let animEnabled = true;
  function update(dt, elapsed) {
    if (!animEnabled) return;
    const t = elapsed || 0;
    if (movers.turntable) movers.turntable.rotation.y = t * 0.35;
    if (movers.beam) movers.beam.rotation.x = Math.sin(t * 0.9) * 0.14;
    if (movers.whale) movers.whale.rotation.x = Math.sin(t * 1.6) * 0.12;
    if (movers.trapeze1) movers.trapeze1.rotation.x = Math.sin(t * 1.1) * 0.18;
    if (movers.trapeze2) movers.trapeze2.rotation.x = Math.sin(t * 1.1 + 1.4) * 0.18;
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
