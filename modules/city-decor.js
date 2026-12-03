/**
 * Grand City Chase — CITY DECOR (Worker W11, Round 12)
 * =====================================================
 * Street decoration the avenues never got: lamps + trees along the
 * ring roads and link roads, benches / bins / planters, bus stops,
 * billboards with the city's own names, traffic cones, waving flags.
 *
 *   export function buildDecor(ctx) -> { colliders, counts, update,
 *     lampHeadMat, poolMat, billboards, flags }
 *
 * OWNERSHIP: this file owns ONLY decoration. It does NOT touch nature
 * (city-nature.js owns the avenue lamps/trees/benches/bus stop), roads
 * (city-roads.js), vehicles, NPCs or buildings. Where nature already
 * covers something (avenue lamps, avenue trees, downtown benches, the
 * downtown bus stop, beach umbrellas/loungers, boardwalk benches) this
 * module adds NOTHING — it fills the gaps on the ring roads, the link
 * roads and at the W7 locations (cricket gate, cinema front, park
 * entrances, beach promenade).
 *
 * LAMPS LIGHT AT NIGHT — for free: lamps reuse the SHARED materials
 * (ctx.mats lampPoleMat / lampHeadMat / poolMat). world.js
 * applyTimeOfDay lerps lampHeadMat colour and poolMat opacity with
 * k.lamps, so every lamp in this module turns on at dusk exactly like
 * nature's avenue lamps. No new real PointLights (nature's budget is
 * 4 downtown — pools + lit heads read as lit at night).
 *
 * TREES ARE NOT PLAIN PUFFS: nature's Round 9 trees are already a
 * 5-puff clustered canopy. The trees here are a different species —
 * tapered trunk + root flare + TWO stacked squashed-sphere tiers (wide
 * flat lower tier, smaller offset upper tier + top tuft) — so they read
 * as layered foliage, never one balloon. Own leaf/trunk materials
 * (indexed SphereGeometry) — never mixed into nature's non-indexed
 * icosahedron leaf buckets.
 *
 * ANIMATION (owner addition #7): buildDecor returns update(step,
 * elapsed) — billboard faces pulse their emissive glow, flags wave.
 * Traffic lights are NOT animated here (city-roads.js shares the dot
 * mats; world.js already cycles them). Static geometry goes through
 * bucketAdd (merged at flushMerges); ONLY billboard faces + flags are
 * separate meshes (they must move).
 *
 * All positions surveyed against city-buildings / city-nature /
 * city-cricket / city-leisure (2 Dec 2026): lamps/trees stand on
 * sidewalks/verges, never on a road, crossing, path or building; the
 * cricket trees/flags sit on the 4 m verge between the east wall
 * (x=291) and the east ring road (x=295); beach items stay clear of
 * the cafes (z<=105), tables (z=107.5), boardwalk benches and the
 * umbrellas/loungers (z>=138).
 */

// Tri counts: box 12, plane 2, cylinder(n) 4n, sphere(w,h) ~2wh,
// cone(n) 2n, ring(n) 2n.

import { placeFurniture } from './city-furniture.js'; // ROUND 14 (W11): bus-shelter GLB (3dassets-34221) at the 4 ring/cricket stops

function makeBillboardTexture(THREE, line1, line2, bg, fg, accent) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = accent; g.lineWidth = 10;
  g.strokeRect(8, 8, 496, 240);
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 64px Arial, sans-serif';
  g.fillText(line1, 256, line2 ? 100 : 128);
  if (line2) {
    g.font = 'bold 44px Arial, sans-serif';
    g.fillStyle = accent;
    g.fillText(line2, 256, 180);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBusStopTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a4da6'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 44px Arial, sans-serif';
  g.fillText('BUS STOP', 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildDecor(ctx) {
  const THREE = ctx.THREE;
  const { group, bucketAdd, xform, place, boxGeo, rand, pick } = ctx;
  const M = ctx.mats;

  const colliders = [];
  let tris = 0;
  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }

  /* ---------------- Own materials (decor-only buckets) ---------------- */
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x3f7a2e, roughness: 1 });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x4c8a35, roughness: 1 });
  const leafMatC = new THREE.MeshStandardMaterial({ color: 0x6aa84f, roughness: 1 });
  const leafMats = [leafMatA, leafMatB, leafMatC];
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0x2e4a3a, roughness: 0.7, metalness: 0.2 });
  const planterMat = new THREE.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 1 });
  const boardBackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a20, roughness: 0.8 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.7 });
  const coneBandMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.7 });
  const flagMats = [0x00b3a0, 0xffc400, 0xd21f26].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }));

  /* ---------------- Shared geometries ---------------- */
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.6, 8);
  const flareGeo = new THREE.CylinderGeometry(0.28, 0.5, 0.6, 8);
  const canopyLowGeo = new THREE.SphereGeometry(1.7, 7, 5);
  const canopyHighGeo = new THREE.SphereGeometry(1.25, 7, 5);
  const tuftGeo = new THREE.SphereGeometry(0.7, 7, 5);
  const shrubGeo = new THREE.SphereGeometry(0.55, 7, 5);
  const binGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.9, 8);
  const binRimGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.12, 8);
  const coneGeo = new THREE.ConeGeometry(0.28, 0.7, 8);
  const coneBandGeo = new THREE.CylinderGeometry(0.19, 0.23, 0.15, 8);
  const flagPoleGeo = new THREE.CylinderGeometry(0.07, 0.09, 4.2, 6);
  const flagGeo = new THREE.PlaneGeometry(1.2, 0.8);
  flagGeo.translate(0.6, 0, 0); // pivot at the pole edge

  const counts = {
    lamps: 0, trees: 0, benches: 0, bins: 0, planters: 0,
    busStops: 0, billboards: 0, cones: 0, flags: 0,
  };
  const billboards = []; // { mesh, mat, phase } — glow pulse
  const flags = [];      // { mesh, baseRot, phase } — wave

  /* ---------------- LAMPS (shared mats -> light at night) ---------------- */
  // Mirror of nature's avenue lamp: pole + arm reaching ~1 m toward the
  // road + head over the road + light-pool disc. axis 'ns' = road runs
  // north-south (arm reaches in x); 'ew' = road runs east-west.
  // `centre` is the road centreline the arm reaches toward (0 for the
  // avenues, the ring/link centreline otherwise).
  function addLamp(x, z, axis, centre = 0) {
    const p = axis === 'ns' ? x : z;
    const dir = -Math.sign(p - centre) || 1;
    const ax = axis === 'ns' ? x + dir * 0.5 : x;
    const az = axis === 'ns' ? z : z + dir * 0.5;
    const hx = axis === 'ns' ? x + dir * 0.95 : x;
    const hz = axis === 'ns' ? z : z + dir * 0.95;
    add(M.lampPoleMat, M.lampPoleGeo, xform(x, 2.6, z), { castShadow: true });
    add(M.lampPoleMat, boxGeo,
      xform(ax, 5.15, az, 0, axis === 'ns' ? 1.0 : 0.1, 0.1, axis === 'ns' ? 0.1 : 1.0),
      { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(hx, 5.15, hz));
    add(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole
    counts.lamps++;
  }
  // A run of lamps along one road: `fixed` is the centreline, `vertical`
  // true = road runs along Z. Lamps alternate sides at `off` from the
  // centreline, every 40 m, skipping the junction gaps in `skips`.
  function lampRun(fixed, vertical, from, to, off, skips) {
    let side = 1;
    for (let d = from; d <= to; d += 40) {
      if (skips.some(([c, r]) => Math.abs(d - c) < r)) continue;
      const p = fixed + side * off;
      if (vertical) addLamp(p, d, 'ns', fixed);
      else addLamp(d, p, 'ew', fixed);
      side = -side;
    }
  }
  // Ring roads (10 m wide, lamps at +/-5.4 — same offset as the avenues).
  // ROUND 12 (W11) note: the university building's north face sits at
  // z=-298, 3 m INTO the north ring road — the lamp at (-250,-294.6)
  // is skipped so it does not stand against that wall (pre-existing
  // newDistricts placement; flagged to the coordinator, not fixed here).
  lampRun(-300, false, -290, 290, 5.4, [[0, 12], [145, 12], [-280, 12]]); // north ring — ROUND 13 (W11): [-250,12] skip dropped, Science north face moved to -290 so the (-250,-294.6) lamp stands clear
  lampRun(300, false, -290, 290, 5.4, [[0, 12], [280, 12]]);              // south ring
  lampRun(-300, true, -290, 290, 5.4, [[0, 12], [-100, 12]]);             // west ring
  lampRun(300, true, -290, 290, 5.4, [[0, 12]]);                          // east ring
  // Old ring road (8 m wide, lamps at +/-4.6).
  lampRun(-100, false, -420, 420, 4.6, [[0, 12], [-300, 12], [300, 12], [-125, 12]]);
  // Link roads (8 m wide, lamps at +/-4.6).
  lampRun(145, true, -280, -180, 4.6, []); // airport link
  addLamp(-284.6, -280, 'ns', -280);            // university link (short — one lamp)
  addLamp(270.6, 266, 'ns', 266);                // stadium link (short — one lamp) — ROUND 13 (W11): link moved to x=266
  // Mall link lamps: both NORTH of the EW avenue (z=-8, on the north
  // sidewalk flanking the link). The lot side (z>=5) is parked cars —
  // a lamp or flag there lands on a car (found by the harness). The
  // west lamp sits at x=115, not 124.4: a parked forecourt car stands
  // at (124,-10), and x=120 is an EW-avenue tree (120,-8.2).
  addLamp(115, -8, 'ns', 130); addLamp(135.6, -8, 'ns', 130); // mall link

  /* ---------------- TREES (layered canopy, own species) ---------------- */
  function addTree(x, z) {
    const s = rand(0.9, 1.15);
    const gry = rand(0, Math.PI * 2);
    const lm = pick(leafMats);
    add(trunkMat, trunkGeo, xform(x, 1.3 * s, z, gry, s, s, s), { castShadow: true });
    add(trunkMat, flareGeo, xform(x, 0.3 * s, z, gry, s, s, s));
    // Wide flat lower tier + smaller offset upper tier + top tuft.
    add(lm, canopyLowGeo, xform(x, 3.1 * s, z, gry, s * 1.25, s * 0.75, s * 1.25), { castShadow: true });
    add(pick(leafMats), canopyHighGeo, xform(x + 0.35 * s, 4.1 * s, z, gry, s, s * 0.8, s), { castShadow: true });
    add(leafMatC, tuftGeo, xform(x - 0.2 * s, 4.9 * s, z, gry, s, s * 0.9, s), { castShadow: true });
    addCol(x - 0.4, x + 0.4, z - 0.4, z + 0.4); // trunk
    counts.trees++;
  }
  // Along the ring roads at +/-8.4 (just outside the sidewalk, like
  // nature's avenue trees at 8.2), every 60 m, alternating sides,
  // skipping junctions.
  function treeRun(fixed, vertical, from, to, skips) {
    let side = 1;
    for (let d = from; d <= to; d += 60) {
      if (skips.some(([c, r]) => Math.abs(d - c) < r)) continue;
      const p = fixed + side * 8.4;
      if (vertical) addTree(p, d);
      else addTree(d, p);
      side = -side;
    }
  }
  treeRun(-300, false, -280, 280, [[0, 15], [145, 15], [-280, 15]]);
  treeRun(300, false, -280, 280, [[0, 15], [266, 15]]); // ROUND 13 (W11): link moved to 266; [260,15] skip was the old bowl wall
  treeRun(-300, true, -280, 280, [[0, 15], [-100, 15], [260, 15]]); // 260: industrial wall
  treeRun(300, true, -280, 280, [[0, 15], [-100, 15], [260, 15], [-220, 15]]); // 260: stadium wall; -220: cricket east wall
  addTree(137.5, -220); addTree(152.5, -260); // airport link verge (park side)
  // Cricket approach trees: the west verge is only 4 m wide (wall 291 ..
  // road 295) with a footpath on it, so the trees stand on the EAST side
  // of the east ring road, just outside its east sidewalk (x 305..308).
  addTree(308.4, -226); addTree(308.4, -254);

  /* ---------------- BENCHES / BINS / PLANTERS ---------------- */
  function addBench(x, z, rotY, withCollider = true) {
    add(benchWoodMat, boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5), { castShadow: true });
    add(benchWoodMat, boxGeo, place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0), { castShadow: true });
    for (const s of [-1, 1]) {
      add(M.poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
    }
    if (withCollider) {
      const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
      addCol(x - (0.95 * c + 0.3 * s), x + (0.95 * c + 0.3 * s),
        z - (0.95 * s + 0.3 * c), z + (0.95 * s + 0.3 * c));
    }
    counts.benches++;
  }
  function addBin(x, z) {
    add(binMat, binGeo, xform(x, 0.45, z), { castShadow: true });
    add(binMat, binRimGeo, xform(x, 0.92, z));
    addCol(x - 0.35, x + 0.35, z - 0.35, z + 0.35);
    counts.bins++;
  }
  function addPlanter(x, z) {
    add(planterMat, boxGeo, xform(x, 0.3, z, 0, 1.2, 0.6, 1.2), { castShadow: true, receiveShadow: true });
    add(shrubMat, shrubGeo, xform(x, 0.85, z, 0, 1, 0.7, 1), { castShadow: true });
    addCol(x - 0.6, x + 0.6, z - 0.6, z + 0.6);
    counts.planters++;
  }
  // Ring-road benches (on the sidewalks, facing the road) + a bin beside each.
  const benchSpots = [
    [60, -293.5, 0], [-60, -306.5, Math.PI], [200, -293.5, 0],
    [-60, 293.5, Math.PI], [60, 306.5, 0], [-200, 293.5, Math.PI],
    [-293.5, -60, Math.PI / 2], [-306.5, 60, -Math.PI / 2],
    [306.5, -60, -Math.PI / 2], [293.5, 60, Math.PI / 2],
  ];
  for (const [bx, bz, br] of benchSpots) {
    addBench(bx, bz, br);
    // Bin 1.6 m along the sidewalk from the bench.
    const along = Math.abs(Math.cos(br)) > 0.5 ? [1.6, 0] : [0, 1.6];
    addBin(bx + along[0], bz + along[1]);
  }
  // Cricket gate bench + bin on the verge (clear of the gate gap z -244..-236
  // and of the gate flags/trees below).
  addBench(293.5, -234, Math.PI / 2);
  addBin(293.5, -231.5);
  // Beach promenade bins (boardwalk benches already exist — bins only).
  addBin(-12, 116.5); addBin(12, 116.5);
  // Planters: park north entrance, cinema front, ring corners.
  addPlanter(162, -288); addPlanter(188, -288); // park entrance flanks
  addPlanter(236, -108); addPlanter(264, -108); // cinema front flanks
  addPlanter(-8.2, -293.5); addPlanter(8.2, 293.5);
  addPlanter(-293.5, 8.2); addPlanter(293.5, -8.2);
  addPlanter(-293.5, -8.2); addPlanter(293.5, 8.2);

  /* ---------------- BUS STOPS (shelter + bench + sign) ---------------- */
  const busStopTex = makeBusStopTexture(THREE);
  const busStopMat = new THREE.MeshBasicMaterial({ map: busStopTex, side: THREE.DoubleSide });
  const busStopGeo = new THREE.PlaneGeometry(1.6, 0.8);
  function addBusStop(x, z, rotY) {
    // ROUND 14 (W11): the shelter is the real 3DAssets bus-shelter GLB
    // (assets/ets2/3dassets-34221.glb — glass back wall made see-through
    // by R14 W6), placed at the same spot/rotation as the old procedural
    // shelter. The GLB is 4.0 m wide x 1.6 m deep x 2.53 m tall, grounded
    // (minY 0), open front facing local +Z — the same convention as the
    // old shelter ("local +z faces the road"), so rotY is unchanged.
    // The GLB carries its own seat bar, so the procedural bench inside
    // is dropped too (it would double up with the GLB seat). The BUS
    // STOP board + pole stay (the GLB has no sign). If the GLB fails to
    // load (offline, not precached) the stop keeps its bench-less spot
    // + sign, solid via the collider below — same pattern as PS-10.
    placeFurniture(group, 'assets/ets2/3dassets-34221.glb', x, 0, z, rotY);
    // BUS STOP board on a pole at the shelter's road-side end (2.1 m out
    // so its collider clears the shelter collider).
    const sx = x + Math.sin(rotY) * 0 + Math.cos(rotY) * 2.1;
    const sz = z + Math.cos(rotY) * 0 - Math.sin(rotY) * 2.1;
    add(M.poleMat, boxGeo, xform(sx, 1.3, sz, 0, 0.12, 2.6, 0.12), { castShadow: true });
    add(busStopMat, busStopGeo, place(sx, sz, rotY, 1, 0, 2.9, 0));
    addCol(sx - 0.25, sx + 0.25, sz - 0.25, sz + 0.25);
    // Shelter collider = GLB footprint (half 2.0 x 0.8, rotated), not
    // the old 1.6 x 0.7 — the GLB is wider than the procedural shelter.
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    addCol(x - (2.0 * c + 0.8 * s), x + (2.0 * c + 0.8 * s),
      z - (2.0 * s + 0.8 * c), z + (2.0 * s + 0.8 * c));
    counts.busStops++;
  }
  addBusStop(-20, -293.5, Math.PI);      // north ring (road to the north)
  addBusStop(293.5, -20, Math.PI / 2);   // east ring (road to the east)
  addBusStop(-293.5, 20, -Math.PI / 2);  // west ring (road to the west)
  addBusStop(306.5, -240, -Math.PI / 2); // cricket gate (across the road)

  /* ---------------- BILLBOARDS (city's own names, glow pulse) ---------------- */
  const billboardDefs = [
    // [x, z, rotY, line1, line2, bg, fg, accent]
    [-60, -308, 0, 'GRAND CITY', 'WELCOME', '#12264d', '#ffffff', '#ffd21f'],
    [190, -12, -Math.PI / 2, 'GRAND MALL', 'SHOP & EAT', '#3a0a2e', '#ffffff', '#ff5b6e'],
    [215, -91, Math.PI, 'GRAND CINEMA', 'NOW SHOWING', '#0d2b12', '#ffffff', '#21e04c'],
    [308, -200, -Math.PI / 2, 'CRICKET', 'GROUND', '#123f2a', '#ffffff', '#ffd21f'],
    [-30, 130, Math.PI, 'CITY BEACH', 'SUN & SAND', '#0a3a4d', '#ffffff', '#00e5ff'],
  ];
  for (const [bx, bz, br, l1, l2, bg, fg, ac] of billboardDefs) {
    const nx = Math.sin(br), nz = Math.cos(br); // face normal
    // Posts + backing panel (static, bucket-merged).
    for (const s of [-1, 1]) {
      const px = bx + Math.cos(br) * s * 2.5;
      const pz = bz - Math.sin(br) * s * 2.5;
      add(M.poleMat, boxGeo, xform(px, 2.25, pz, 0, 0.3, 4.5, 0.3), { castShadow: true });
      addCol(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2);
    }
    const backX = bx - nx * 0.08, backZ = bz - nz * 0.08;
    add(boardBackMat, boxGeo, xform(backX, 4.6, backZ, br, 6.4, 3.4, 0.15), { castShadow: true });
    // Face: separate mesh (animated glow), slightly in front of the backing.
    const tex = makeBillboardTexture(THREE, l1, l2, bg, fg, ac);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff,
      emissiveIntensity: 0.5, roughness: 0.6,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), faceMat);
    face.position.set(bx + nx * 0.02, 4.6, bz + nz * 0.02);
    face.rotation.y = br;
    face.userData.isBillboard = true;
    group.add(face);
    billboards.push({ mesh: face, mat: faceMat, phase: counts.billboards * 1.3 });
    counts.billboards++;
  }

  /* ---------------- TRAFFIC CONES ---------------- */
  function addCone(x, z) {
    add(coneMat, coneGeo, xform(x, 0.35, z), { castShadow: true });
    add(coneBandMat, coneBandGeo, xform(x, 0.45, z));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
    counts.cones++;
  }
  // Roundabout approaches + bridge approach + hall approach.
  for (const [cx, cz] of [[-304.6, -112], [-295.4, -114], [-304.6, -116]]) addCone(cx, cz);
  for (const [cx, cz] of [[141.5, -288], [148.5, -286], [141.5, -284]]) addCone(cx, cz);
  for (const [cx, cz] of [[4.2, 148], [-4.2, 152], [4.2, 156]]) addCone(cx, cz);
  for (const [cx, cz] of [[-128.7, 40], [-121.3, 42], [-128.7, 43]]) addCone(cx, cz);

  /* ---------------- FLAGS (waving) ---------------- */
  function addFlag(x, z, baseRot, colorIdx) {
    add(M.poleMat, flagPoleGeo, xform(x, 2.1, z), { castShadow: true });
    addCol(x - 0.15, x + 0.15, z - 0.15, z + 0.15);
    const flag = new THREE.Mesh(flagGeo, flagMats[colorIdx % flagMats.length]);
    flag.position.set(x, 3.6, z);
    flag.rotation.y = baseRot;
    flag.userData.isFlag = true;
    group.add(flag);
    flags.push({ mesh: flag, baseRot, phase: counts.flags * 0.9 });
    counts.flags++;
  }
  addFlag(242, -108, 0, 0); addFlag(258, -108, 0, 1);          // cinema front
  addFlag(293.5, -230, Math.PI / 2, 2); addFlag(293.5, -250, Math.PI / 2, 0); // cricket gate verge
  addFlag(168, -288, 0, 1); addFlag(182, -288, 0, 2);          // park entrance
  addFlag(-8, 116, 0, 0); addFlag(8, 116, 0, 1);               // beach boardwalk
  addFlag(122, -8, 0, 2); addFlag(138, -8, 0, 0);              // mall forecourt (north of the avenue — the lot side is parked cars; clear of the link lamps at 115/135.6 and the avenue trees at 120/140)

  /* ---------------- Animation ---------------- */
  function update(step, elapsed) {
    for (const b of billboards) {
      b.mat.emissiveIntensity = 0.45 + 0.28 * Math.sin(elapsed * 1.4 + b.phase);
    }
    for (const f of flags) {
      f.mesh.rotation.y = f.baseRot + Math.sin(elapsed * 2.2 + f.phase) * 0.22;
      f.mesh.rotation.z = Math.sin(elapsed * 1.7 + f.phase) * 0.06;
    }
  }

  return {
    colliders,
    counts,
    tris,
    update,
    lampHeadMat: M.lampHeadMat, // shared — proves lamps use the day/night mats
    poolMat: M.poolMat,
    billboards,
    flags,
  };
}
