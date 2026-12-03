/**
 * Grand City Chase — GRAND RIVER + 3 BRIDGES (Worker W21, Round 13)
 * ==================================================================
 * A real river flowing through the west of the city into the sea,
 * with a proper bridge wherever a road crosses it.
 *
 *   export function buildRiver(ctx) -> {
 *     colliders, waterAABBs, tris, meshes, counts, river, bridges,
 *     npcSpots, update }
 *   export const RIVER / BRIDGES / WATER_AABBS / RIVER_NPC_SPOTS
 *
 * ROUTE (surveyed against every existing collider — 1293 in the R12
 * city; probe ~/workspace/gcc-r5-harness/r13-w21-notes.md):
 *   "GRAND RIVER" (گرینڈ دریا): straight NS channel, centre x=-230,
 *   half-width 6 (x -236..-224), z -320..~120, then a gentle bend east
 *   through the beach gap (umbrella (-225,150) 0.85 m west of the
 *   channel, sway palm (-210,145) 1.6 m east of it) to centre x=-218
 *   at the mouth, flowing into the sea (z 165..195 estuary). Source:
 *   spring pond "GRAND SPRING" (گرینڈ چشمہ) centre (-230,-332).
 *   Straight channel + source pond = 0 existing-collider hits.
 *   terrainHeight is 0 along the whole route (flat low ground, never
 *   up the Grand Peak). No district building is flooded; the river
 *   passes 26 m clear of the nearest University building (library
 *   x -266..-250) and ≥60 m clear of every other district centre.
 *
 * CHANNEL PROFILE (engine constraint: the ground plane is flat at
 * y=0 — a dug bed is impossible without cutting it, so this is an
 * engineered city river with levees, like the LA river): water
 * y 0.07 (1 cm above the sea plane, so no z-fight where the estuary
 * overlaps the sea); concrete retaining walls at both channel edges
 * (y -0.05..0.35); grass levee slopes from the wall top (0.35) down
 * to the ground (0.05) over 3.5 m each side. The water sits 0.29 m
 * below the bank crest — a real channel, not a flat blue strip.
 *
 * BRIDGES (one at EVERY road crossing — the river crosses exactly
 * three roads; verified against city-roads.js):
 *   B1 NORTH RING BRIDGE (z=-300, north ring road, 10 m)
 *   B2 VILLAGE BRIDGE     (z=-100, old ring road, 8 m)
 *   B3 BAZAAR BRIDGE      (z=0, EW avenue, 10 m)
 *   Each: asphalt deck (24 m along the road, top y 0.12 — same as the
 *   sea bridge) + approach ramps + steel edge girders + railings with
 *   colliders + a central pier + abutments + shallow arch ribs on both
 *   river faces + 2 deck lamps + EN/UR name sign + the road's own
 *   markings continuing across the deck (double yellow on B3, dashed
 *   centre on B1/B2). The levees stop at each deck edge; the deck +
 *   abutments carry the road across.
 *
 * WATER BLOCKING (same pattern as the sea): the river water is 7
 * AABBs in world.colliders, SPLIT at every deck, so cars/people stop
 * at the riverbank but cross freely on a bridge deck. The player on
 * foot (r 0.45) and the player car (r 1.0) both go through
 * world.resolveCollision (index.html), so no change is needed in
 * characters.js / vehicles.js. No existing walker path crosses the
 * river (EW sidewalks end at x ±170/±190), so no walker-clamp change
 * is needed either — see PATCH SPEC P5 in r13-w21-notes.md.
 * Boats (R13 W2) can never enter the river: their WATER_BOUNDS clamp
 * is z >= 166 and the river mouth water is z < 165.
 *
 * BANK-SIDE FURNITURE (pre-existing, left as-is — reads as riverside
 * furniture, clear of every car lane): north-ring tree (-220,-291.6)
 * at bridge-1's deck north edge; old-ring lamp (-220,-95.4) on
 * bridge-2's deck sidewalk; north-ring lamp (-210,-294.6) 8 m east of
 * bridge-1's deck end.
 *
 * REALISM (owner order): proper 3D, real-world-like — NO boxy/low-poly
 * shortcuts. Water is a rippled ribbon with a scrolling texture, bed,
 * foam at the waterline and at the sea mouth; banks are walled +
 * grassed levees with reeds, rocks and riverside trees; bridges have
 * deck, girders, railings, piers, abutments, arches, lamps and
 * markings. Honest limit: full GTA 5 rendered-video realism is
 * impossible in a phone browser game — quality is pushed as high as
 * the phone holds smoothly.
 *
 * ANIMATION: buildRiver returns update(dt, elapsed) — water texture
 * scroll (downstream, +z), foam shimmer, drifting leaves. Wired into
 * world.update() by PATCH SPEC P3.
 */

export const RIVER_CENTRE_X = -230; // straight-section centreline
export const RIVER_HALF_WIDTH = 6; // channel half-width (x -236..-224)
export const RIVER_WATER_Y = 0.07; // 1 cm above the sea plane (0.06)
export const RIVER_SOURCE = { x: -230, z: -332, r: 14, name: 'GRAND SPRING', nameUr: 'گرینڈ چشمہ' };
export const RIVER_MOUTH = { x: -218, z: 165, name: 'GRAND RIVER', nameUr: 'گرینڈ دریا' };

// Centreline x(z): straight -230 to z=110, cosine ease to -218 by
// z=150 (through the beach gap), then -218 to the sea.
export function riverCentreX(z) {
  if (z <= 110) return -230;
  if (z >= 150) return -218;
  const t = (z - 110) / 40;
  return -230 + 12 * (1 - Math.cos(Math.PI * t)) / 2;
}
// Channel half-width: 6 up the river, widening to 9 in the estuary
// (z 165..195) where the river fans into the sea.
export function riverHalfWidth(z) {
  if (z <= 165) return 6;
  if (z >= 195) return 9;
  const t = (z - 165) / 30;
  return 6 + 3 * (1 - Math.cos(Math.PI * t)) / 2;
}

export const BRIDGES = [
  {
    id: 'north-ring', name: 'NORTH RING BRIDGE', nameUr: 'نارتھ رنگ برج',
    road: 'North ring road (z=-300)', cx: -230, cz: -300,
    deckX: [-242, -218], deckZ: [-308, -292], marking: 'dashed',
  },
  {
    id: 'village', name: 'VILLAGE BRIDGE', nameUr: 'گاؤں برج',
    road: 'Old ring road (z=-100, village approach)', cx: -230, cz: -100,
    deckX: [-242, -218], deckZ: [-107, -93], marking: 'dashed',
  },
  {
    id: 'bazaar', name: 'BAZAAR BRIDGE', nameUr: 'بازار برج',
    road: 'EW avenue (z=0)', cx: -230, cz: 0,
    deckX: [-242, -218], deckZ: [-9, 9], marking: 'double-yellow',
  },
];

// River water blocking AABBs — SPLIT at every bridge deck (the deck
// itself is the dry exemption, exactly like the sea's |x|<6 split).
// Sea AABBs already cover the mouth (z 165..225), so none is needed
// past z=166.
export const WATER_AABBS = [
  { minX: -244, maxX: -216, minZ: -346, maxZ: -318 }, // source pond
  { minX: -236, maxX: -224, minZ: -320, maxZ: -308 }, // S1: pond -> B1
  { minX: -236, maxX: -224, minZ: -292, maxZ: -107 }, // S2: B1 -> B2
  { minX: -236, maxX: -224, minZ: -93, maxZ: -9 },    // S3: B2 -> B3
  { minX: -236, maxX: -224, minZ: 9, maxZ: 118 },     // S4: B3 -> bend
  { minX: -236, maxX: -220, minZ: 118, maxZ: 140 },   // bend, west part
  { minX: -224, maxX: -212, minZ: 140, maxZ: 166 },   // bend -> mouth
];

// Angler spots on the east bank (exported for the coordinator — NOT
// wired into city-people.js by this module; see PATCH SPEC P7).
// [x, z, y, rotY, role]. Both stand on the east levee crest, clear of
// every collider (verified in the harness).
export const RIVER_NPC_SPOTS = [
  [-221.5, 60, 0, -Math.PI / 2, 'angler'],
  [-221.5, -60, 0, -Math.PI / 2, 'angler'],
];

export function buildRiver(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo, group } = ctx;
  const M = ctx.mats;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();
  const animFns = [];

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
    tris += 2;
    separateMeshes++;
  }
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }

  /* ---------- Own materials ---------- */
  const waterTex = ctx.tex.waterTexture();
  waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
  const waterMat = new T.MeshStandardMaterial({
    map: waterTex, color: 0x2e7fa8, transparent: true, opacity: 0.92,
    roughness: 0.15, metalness: 0.35, side: T.DoubleSide,
  });
  const bedMat = new T.MeshStandardMaterial({ color: 0x1a2e22, roughness: 1 });
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const stoneMat = new T.MeshStandardMaterial({ color: 0x8a8a86, roughness: 1, flatShading: true });
  const grassMat = new T.MeshStandardMaterial({ color: 0x5a7a3a, roughness: 0.95 });
  const deckMat = new T.MeshStandardMaterial({ color: 0x7d7d88, roughness: 0.95 });
  const girderMat = new T.MeshStandardMaterial({ color: 0x2e4a66, roughness: 0.6, metalness: 0.4 });
  const foamMat = new T.MeshStandardMaterial({
    color: 0xeaf6ff, roughness: 0.4, transparent: true, opacity: 0.6, side: T.DoubleSide,
  });
  const reedMat = new T.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.95, side: T.DoubleSide });
  const rockMat = new T.MeshStandardMaterial({ color: 0x7a7a74, roughness: 1, flatShading: true });
  const leafMat = new T.MeshStandardMaterial({ color: 0x6a8a2a, roughness: 0.9, side: T.DoubleSide });
  const markWhiteMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const markYellowMat = new T.MeshBasicMaterial({ color: 0xffd21f });

  /* ---------- Centreline stations ---------- */
  // Stations every 10 m, 5 m through the bend (z 110..170) so the
  // curve is smooth. Each station: centre x, half-width, z.
  const stations = [];
  for (let z = -320; z <= 195; z += 10) stations.push({ x: riverCentreX(z), z, hw: riverHalfWidth(z) });
  for (let z = 115; z <= 165; z += 5) stations.push({ x: riverCentreX(z), z, hw: riverHalfWidth(z) });
  stations.sort((a, b) => a.z - b.z);
  function stationsIn(z0, z1) {
    // Stations strictly inside the stretch, plus interpolated
    // endpoints exactly on the stretch bounds.
    const out = [];
    const at = (z) => ({ x: riverCentreX(z), z, hw: riverHalfWidth(z) });
    out.push(at(z0));
    for (const s of stations) if (s.z > z0 && s.z < z1) out.push(s);
    out.push(at(z1));
    return out;
  }
  // Ribbon geometry from per-station [left, right] Vector3 pairs.
  // UVs: u across (0..1), v along (z/8) so the water texture tiles.
  function stripGeo(pairs, uvVScale = 1 / 8) {
    const n = pairs.length;
    const pos = new Float32Array(n * 2 * 3);
    const uv = new Float32Array(n * 2 * 2);
    const idx = [];
    for (let i = 0; i < n; i++) {
      const [l, r] = pairs[i];
      pos.set([l.x, l.y, l.z, r.x, r.y, r.z], i * 6);
      uv.set([0, pairs[i][2] * uvVScale, 1, pairs[i][2] * uvVScale], i * 4);
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // pairs entries are [leftVec3, rightVec3, vCoord].
  function waterPairs(sts, yFn) {
    return sts.map((s) => {
      const yl = yFn(s.x - s.hw, s.z);
      const yr = yFn(s.x + s.hw, s.z);
      return [
        { x: s.x - s.hw, y: yl, z: s.z },
        { x: s.x + s.hw, y: yr, z: s.z },
        s.z,
      ];
    });
  }

  /* ---------- Water surface + bed (continuous, under the bridges) ---------- */
  const allSts = stationsIn(-320, 195);
  // Gentle baked ripples so the surface is never a dead-flat sheet.
  const rippleY = (x, z) => RIVER_WATER_Y + 0.03 * Math.sin(x * 0.9 + z * 0.35) + 0.015 * Math.sin(z * 0.9 - x * 0.4);
  separate(stripGeo(waterPairs(allSts, rippleY)), waterMat, 0, 0, 0).receiveShadow = true;
  separate(stripGeo(waterPairs(allSts, () => 0.015)), bedMat, 0, 0, 0);
  animFns.push((dt, t) => {
    // Flow downstream (+z, toward the sea) — same scroll rates as the sea.
    waterTex.offset.x = (t * 0.008) % 1;
    waterTex.offset.y = (t * 0.005) % 1;
  });

  /* ---------- Source pond (spring pool) ---------- */
  {
    const pondGeo = new T.CircleGeometry(RIVER_SOURCE.r, 24);
    pondGeo.rotateX(-Math.PI / 2);
    separate(pondGeo, waterMat, RIVER_SOURCE.x, RIVER_WATER_Y, RIVER_SOURCE.z);
    const bedGeo = new T.CircleGeometry(RIVER_SOURCE.r + 0.5, 24);
    bedGeo.rotateX(-Math.PI / 2);
    separate(bedGeo, bedMat, RIVER_SOURCE.x, 0.015, RIVER_SOURCE.z);
    // Grass ring around the pond + a ring of rocks at the north edge
    // (the spring bubbles up between the rocks).
    const ringGeo = new T.RingGeometry(RIVER_SOURCE.r, RIVER_SOURCE.r + 4, 24);
    ringGeo.rotateX(-Math.PI / 2);
    separate(ringGeo, grassMat, RIVER_SOURCE.x, 0.05, RIVER_SOURCE.z);
    const boulderGeo = new T.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.65 + (i / 6) * 0.7); // north arc
      const bx = RIVER_SOURCE.x + Math.cos(a) * (RIVER_SOURCE.r + 0.5);
      const bz = RIVER_SOURCE.z + Math.sin(a) * (RIVER_SOURCE.r + 0.5);
      const s = 0.7 + (i % 3) * 0.25;
      add(rockMat, boulderGeo, xform(bx, 0.3 * s, bz, i, s, s * 0.7, s), { castShadow: true });
      addCol(bx - s, bx + s, bz - s, bz + s);
    }
    sign('GRAND SPRING', '#7dffce', RIVER_SOURCE.x, 3.0, RIVER_SOURCE.z - RIVER_SOURCE.r - 3.5, 0, 5, 'گرینڈ چشمہ • RIVER SOURCE');
  }

  /* ---------- Banks: concrete walls + grass levees (stop at decks) ---------- */
  // Stretches between the bridge decks (walls/levees never cross a deck).
  const BANK_STRETCHES = [
    [-320, -309], [-291, -108], [-92, -10], [8, 118], [118, 195],
  ];
  for (const [z0, z1] of BANK_STRETCHES) {
    const sts = stationsIn(z0, z1);
    for (const side of [-1, 1]) {
      // Retaining wall: vertical ribbon at the channel edge.
      const wallPairs = sts.map((s) => {
        const ex = s.x + side * s.hw;
        return [{ x: ex, y: -0.05, z: s.z }, { x: ex, y: 0.35, z: s.z }, s.z];
      });
      separate(stripGeo(wallPairs), concreteMat, 0, 0, 0);
      // Stone cap on the wall top.
      const capPairs = sts.map((s) => {
        const ex = s.x + side * s.hw;
        return [{ x: ex - 0.3, y: 0.36, z: s.z }, { x: ex + 0.3, y: 0.36, z: s.z }, s.z];
      });
      separate(stripGeo(capPairs), stoneMat, 0, 0, 0);
      // Grass levee: slope from the wall top down to the ground, 3.5 m out.
      const leveePairs = sts.map((s) => {
        const ex = s.x + side * s.hw;
        return [{ x: ex, y: 0.35, z: s.z }, { x: ex + side * 3.5, y: 0.05, z: s.z }, s.z];
      });
      const levee = separate(stripGeo(leveePairs), grassMat, 0, 0, 0);
      levee.receiveShadow = true;
    }
  }

  /* ---------- Foam at the waterline + at the sea mouth ---------- */
  const foamStrips = [];
  {
    const foamGeo = new T.PlaneGeometry(1, 1);
    foamGeo.rotateX(-Math.PI / 2);
    function foamStrip(cx, cz, w, len, rotY = 0) {
      const f = separate(foamGeo, foamMat.clone(), cx, 0.08, cz);
      f.rotation.y = rotY;
      f.scale.set(w, 1, len);
      foamStrips.push({ mesh: f, mat: f.material, phase: cz * 0.13 });
    }
    // Waterline foam along the straight stretches (both banks).
    for (const fz of [-280, -220, -160, -60, -20, 40, 80]) {
      foamStrip(-236 + 0.4, fz, 0.9, 6);
      foamStrip(-224 - 0.4, fz, 0.9, 6);
    }
    // Mouth foam: widening arcs where the river meets the sea.
    foamStrip(-218, 168, 13, 1.2);
    foamStrip(-217.5, 176, 16, 1.2);
    foamStrip(-217, 184, 18, 1.2);
  }
  animFns.push((dt, t) => {
    for (const s of foamStrips) s.mat.opacity = 0.5 + 0.18 * Math.sin(t * 0.7 + s.phase);
  });

  /* ---------- Reeds, rocks, riverside trees on the levees ---------- */
  const reedGeo = new T.PlaneGeometry(1, 1);
  function addReeds(x, z) {
    for (let k = 0; k < 3; k++) {
      const h = 0.9 + k * 0.15, w = 0.5 + k * 0.08;
      const ry = (k * Math.PI) / 3;
      add(reedMat, reedGeo, xform(x + (k - 1) * 0.35, 0.06 + h / 2, z, ry, w, h, 1));
    }
  }
  for (const [rx, rz] of [
    [-235.6, -290], [-235.6, -200], [-235.6, -150], [-235.6, -90], [-235.6, -20],
    [-235.6, 20], [-235.6, 90], [-224.4, -280], [-224.4, -220], [-224.4, -160],
    [-224.4, -60], [-224.4, -20], [-224.4, 40], [-224.4, 80],
  ]) addReeds(rx, rz);
  // Boulders on the levee crests (surveyed clear of every collider).
  {
    const boulderGeo = new T.IcosahedronGeometry(1, 0);
    for (const [bx, bz, s] of [
      [-221, -200, 1.0], [-221, -100, 0.8], [-221, 10, 1.1], [-221, 110, 0.9],
      [-239, -280, 1.0], [-239, -160, 0.8], [-239, -20, 1.1], [-239, 60, 0.9],
    ]) {
      add(rockMat, boulderGeo, xform(bx, 0.35 * s, bz, bz, s, s * 0.7, s), { castShadow: true });
      addCol(bx - s, bx + s, bz - s, bz + s);
    }
  }
  // Riverside trees: trunk + two canopy tiers (same species language as
  // the decor trees). Trunk colliders only.
  // ROUND 14 (W11 — mergeGeometries bucket fix): the two canopy cones
  // are INDEXED, but leafMat is the shared M.treeLeafMat bucket, which
  // holds NON-indexed icosahedrons only — mixing the indexed cones in
  // made mergeGeometries() fail and the WHOLE treeLeafMat bucket
  // (274–290 shrubs/canopies city-wide) silently vanish on every world
  // build. De-indexing the cones keeps the exact same shape/positions
  // (same vertices, same triangles) and the bucket merges again.
  {
    const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.2, 6);
    const canopyLowGeo = new T.ConeGeometry(1.6, 2.2, 8).toNonIndexed();
    const canopyHighGeo = new T.ConeGeometry(1.1, 1.8, 8).toNonIndexed();
    const leafMat = M.treeLeafMat;
    for (const [tx, tz] of [
      [-221.5, -260], [-221.5, -180], [-221.5, -80], [-221.5, 40], [-221.5, 90],
      [-238.5, -240], [-238.5, -140], [-238.5, -40], [-238.5, 80],
    ]) {
      const s = 0.9 + ((tz % 7) + 7) % 7 * 0.04;
      add(M.trunkMat, trunkGeo, xform(tx, 1.1 * s, tz, 0, s, s, s), { castShadow: true });
      add(leafMat, canopyLowGeo, xform(tx, 3.1 * s, tz, 0, s * 1.25, s * 0.75, s * 1.25), { castShadow: true });
      add(leafMat, canopyHighGeo, xform(tx + 0.3 * s, 4.1 * s, tz, 0, s, s * 0.8, s), { castShadow: true });
      addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
    }
  }

  /* ---------- Bridges ---------- */
  let bridgeCount = 0;
  const bridgeData = [];
  for (const b of BRIDGES) {
    const [dx0, dx1] = b.deckX;
    const [dz0, dz1] = b.deckZ;
    const deckLen = dx1 - dx0; // along the road (x)
    const deckWid = dz1 - dz0; // road width + sidewalks (z)
    const dcx = (dx0 + dx1) / 2, dcz = (dz0 + dz1) / 2;
    // Deck slab (top y 0.12, same as the sea bridge) + approach ramps.
    add(deckMat, boxGeo, xform(dcx, 0.05, dcz, 0, deckLen, 0.14, deckWid), { receiveShadow: true });
    for (const s of [-1, 1]) {
      const rx = s < 0 ? dx0 - 2.25 : dx1 + 2.25;
      add(deckMat, boxGeo, xform(rx, 0.055, dcz, 0, 4.5, 0.11, deckWid, 0, 0, -s * 0.022), { receiveShadow: true });
    }
    // Steel edge girders on both river faces (north/south faces of the
    // deck — the faces a person on the riverbank sees).
    for (const s of [-1, 1]) {
      const gz = s < 0 ? dz0 + 0.2 : dz1 - 0.2;
      add(girderMat, boxGeo, xform(dcx, -0.25, gz, 0, deckLen, 0.9, 0.4), { castShadow: true });
    }
    // Railings: posts every ~4 m + top + mid rails, both river faces.
    // Collider strips on the inner faces keep cars/walkers on the deck.
    for (const s of [-1, 1]) {
      const rz = s < 0 ? dz0 + 0.15 : dz1 - 0.15;
      for (let x = dx0 + 1; x <= dx1 - 1; x += 4) {
        add(M.poleMat, boxGeo, xform(x, 0.65, rz, 0, 0.12, 1.0, 0.12), { castShadow: true });
      }
      add(M.poleMat, boxGeo, xform(dcx, 1.17, rz, 0, deckLen, 0.12, 0.12), { castShadow: true });
      add(M.poleMat, boxGeo, xform(dcx, 0.67, rz, 0, deckLen, 0.08, 0.08));
    }
    addCol(dx0, dx1, dz0, dz0 + 0.45); // north railing
    addCol(dx0, dx1, dz1 - 0.45, dz1); // south railing
    // Central pier: two columns in the channel + cap slab under the deck.
    for (const pz of [dcz - 4, dcz + 4]) {
      add(concreteMat, boxGeo, xform(-230, -0.6, pz, 0, 1.2, 1.2, 1.2), { receiveShadow: true });
    }
    add(concreteMat, boxGeo, xform(-230, -0.15, dcz, 0, 3, 0.3, 10), { castShadow: true });
    // Abutments where the deck meets each bank (under the deck ends).
    for (const ax of [dx0 + 1.5, dx1 - 1.5]) {
      add(concreteMat, boxGeo, xform(ax, -0.25, dcz, 0, 3, 0.5, deckWid), { castShadow: true });
    }
    // Shallow arch ribs on both river faces: a flattened half-torus
    // springing from the water and peaking at the deck underside.
    {
      const archGeo = new T.TorusGeometry(6, 0.4, 6, 14, Math.PI);
      for (const s of [-1, 1]) {
        const az = s < 0 ? dz0 + 0.45 : dz1 - 0.45;
        add(concreteMat, archGeo, xform(-230, -1.5, az, 0, 1, 0.25, 1), { castShadow: true });
      }
    }
    // Deck lamps (2, alternating sides) + their colliders.
    for (const [lx, lz] of [[dx0 + 3, dz0 + 1.2], [dx1 - 3, dz1 - 1.2]]) {
      add(M.lampPoleMat, boxGeo, xform(lx, 2.22, lz, 0, 0.15, 4.2, 0.15), { castShadow: true });
      add(M.lampHeadMat, boxGeo, xform(lx, 4.35, lz, 0, 0.5, 0.15, 0.3));
      addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    }
    // Road markings continuing across the deck.
    {
      const markGeo = new T.PlaneGeometry(1, 1);
      markGeo.rotateX(-Math.PI / 2);
      const y = 0.125;
      if (b.marking === 'double-yellow') {
        for (const s of [-1, 1]) {
          add(markYellowMat, markGeo, xform(dcx, y, dcz + s * 0.2, 0, deckLen, 1, 0.42));
        }
      } else {
        // Dashed white centre (3 m dash / 5 m gap, like the ring roads).
        for (let x = dx0 + 2; x <= dx1 - 2; x += 8) {
          add(markWhiteMat, markGeo, xform(x + 1.5, y, dcz, 0, 3, 1, 0.3));
        }
      }
      for (const s of [-1, 1]) {
        const ez = dcz + s * (deckWid / 2 - 0.6);
        add(markWhiteMat, markGeo, xform(dcx, y, ez, 0, deckLen - 1, 1, 0.45));
      }
    }
    // Name sign at the east approach (clear of every walker lane —
    // EW walkers reach x=-190 at most; ring roads have no walkers).
    sign(b.name, '#00e5ff', dx1 + 4, 3.4, dcz, Math.PI / 2, 5, b.nameUr);
    add(M.poleMat, boxGeo, xform(dx1 + 4, 1.5, dcz, 0, 0.15, 3.0, 0.15), { castShadow: true });
    addCol(dx1 + 3.85, dx1 + 4.15, dcz - 0.15, dcz + 0.15);
    bridgeCount++;
    bridgeData.push({
      ...b,
      deckTopY: 0.12,
      deck: { x: b.deckX, z: b.deckZ },
      railings: 2, piers: 2, lamps: 2,
    });
  }

  /* ---------- 'GRAND RIVER' sign at the Bazaar Bridge south approach ---------- */
  sign('GRAND RIVER', '#00e5ff', -214, 3.4, 14, Math.PI / 2, 5.5, 'گرینڈ دریا • FLOWS TO THE SEA');
  add(M.poleMat, boxGeo, xform(-214, 1.5, 14, 0, 0.15, 3.0, 0.15), { castShadow: true });
  addCol(-214.15, -213.85, 13.85, 14.15);

  /* ---------- Drifting leaves (flow downstream, wrap at the sea) ---------- */
  const leaves = [];
  {
    const leafGeo = new T.PlaneGeometry(0.5, 0.35);
    for (let i = 0; i < 3; i++) {
      const m = separate(leafGeo, leafMat, -230 + (i - 1) * 2.5, 0.09, -280 + i * 90);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = i * 1.1;
      leaves.push({ mesh: m, speed: 1.2 + i * 0.35, phase: i * 2.1 });
    }
  }
  animFns.push((dt, t) => {
    for (const l of leaves) {
      const m = l.mesh;
      m.position.z += l.speed * dt;
      m.position.x = riverCentreX(m.position.z) + Math.sin(t * 0.8 + l.phase) * 2.5;
      m.rotation.z += dt * 0.3;
      if (m.position.z > 190) m.position.z = -315;
    }
  });

  /* ---------- Water blocking AABBs (merged into colliders) ---------- */
  for (const a of WATER_AABBS) addCol(a.minX, a.maxX, a.minZ, a.maxZ);

  const river = {
    waterMat, // ROUND 14 (W8): returned so world.js P-M2(a) can register it for the night moon-gloss lerp
    name: 'GRAND RIVER',
    nameUr: 'گرینڈ دریا',
    source: { ...RIVER_SOURCE, center: [RIVER_SOURCE.x, RIVER_SOURCE.z] },
    mouth: { ...RIVER_MOUTH, center: [RIVER_MOUTH.x, RIVER_MOUTH.z] },
    centreX: RIVER_CENTRE_X,
    halfWidth: RIVER_HALF_WIDTH,
    waterY: RIVER_WATER_Y,
    centreline: allSts.map((s) => [s.x, s.z]),
    waterAABBs: WATER_AABBS.map((a) => ({ ...a })),
    bridges: bridgeData,
    npcSpots: RIVER_NPC_SPOTS.map((s) => [...s]),
  };

  return {
    colliders,
    waterAABBs: WATER_AABBS.map((a) => ({ ...a })),
    tris: Math.round(tris),
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    counts: {
      bridges: bridgeCount,
      bridgeLamps: bridgeCount * 2,
      railingStrips: bridgeCount * 2,
      piers: bridgeCount * 2,
      archRibs: bridgeCount * 2,
      reeds: 14,
      trees: 9,
      boulders: 8 + 7,
      leaves: leaves.length,
      foamStrips: foamStrips.length,
      signs: 5,
    },
    river,
    bridges: bridgeData,
    npcSpots: RIVER_NPC_SPOTS.map((s) => [...s]),
    update(dt, elapsed) {
      for (const f of animFns) f(dt, elapsed);
    },
  };
}
