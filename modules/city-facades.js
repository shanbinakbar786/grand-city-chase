/**
 * Grand City Chase — CITY FACADES (Round 12, Worker W4)
 * ======================================================
 * Post-process dressing for the existing buildings: window frames with
 * lit glass + sills, plinth bands, roofline cornice/fascia, rooftop
 * clutter (water tank, AC boxes, antenna) and trim-colour variation —
 * so the plain walls read as real buildings, not flat boxes.
 *
 * WHY A POST-PROCESS: modules/city-buildings.js is owned by another
 * worker (doors) and must not be edited. This module reads ONLY the
 * game's existing data — the building registry (the collider AABBs
 * buildBuildings / buildNewDistricts return) and the merged meshes
 * world.js already built — and adds its own merged meshes on top.
 *
 * WHAT IT DRESSES (and what it deliberately does NOT):
 *   - PLAIN buildings only: walls with NO facade texture (no painted
 *     windows). Textured buildings (downtown towers, terminal, library,
 *     halls, beach cafes, bazaar rows) are already dressed by their
 *     builders and are SKIPPED — dressing them again would double up
 *     signs / awnings / balconies and z-fight the painted windows.
 *   - Village houses + safehouse are skipped too (already fully dressed:
 *     framed windows, shutters, sills, porch, chimney) — detected by
 *     district (ctx.DISTRICTS.village) and the safehouse zone.
 *   - The plain set in practice: the big market hall (bazaar), the
 *     shopping-mall shell (stone walls, no windows on N/E/W), the
 *     stadium bowl (bare concrete), the port office. The mall + stadium
 *     need their materials for an exact height read — see the height
 *     scan below; they are dressed from the same registry data.
 *
 * HOW HEIGHTS ARE MEASURED (no registry height exists — colliders are
 * 2D AABBs): after world.js flushMerges(), this module scans the
 * merged meshes' vertices once (spatial grid, ~one pass) and, per
 * building footprint, records:
 *   - roofTop: max vertex y inside the footprint (rooftop clutter base).
 *   - wallTop: the MEDIAN of per-face-segment max heights — a 3 m
 *     segment of each face, 0.7 m deep. The median (not the max) is what
 *     makes this exact: corner towers, gable ridges, plant rooms and
 *     roof slabs only pollute a few segments; the wall top is what most
 *     segments agree on. Verified in the harness against known heights
 *     (landmark towers 32 / 28 m, terminal 9 m, market hall 8 m).
 *   - texturedTop: max vertex y from the facade-texture materials only
 *     (opts.facadeMats) — a building WITH a textured wall is skipped.
 *
 * COST: own merged meshes only — 1 mesh per shared material (trim x3,
 * glass, tank, AC, pole) — ~7 draw calls for the whole city, ~0 per
 * building. No new lights, no new textures per building (glass reuses
 * the shared warmWindowMat, so dressed windows go dark by day / lit
 * gold at night exactly like every other window). No per-frame work.
 *
 * HOOK (coordinator — see r12-w4-notes.md PATCH SPEC): one call in
 * world.js createWorld(), AFTER flushMerges(), BEFORE applyTimeOfDay():
 *   import { buildFacades } from './city-facades.js';
 *   const facadesResult = buildFacades(ctx, {
 *     buildings: [...bResult.colliders, ...newDistrictsResult.colliders],
 *     facadeMats: dayNightFacadeMats,
 *   });
 * Safe to call any time after flushMerges; a failure in one building
 * never breaks the world (per-building try/catch) and a total failure
 * returns { dressed: 0 } instead of throwing.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ------------------------------------------------------------------ */
/* Small deterministic helpers                                         */
/* ------------------------------------------------------------------ */

function hash2(x, z) {
  // Deterministic 0..1 from a position (no Math.random — the dressing
  // must be identical every load, or screenshots / saves would drift).
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/* ------------------------------------------------------------------ */
/* 1. Cluster the registry AABBs into building footprints              */
/* ------------------------------------------------------------------ */

// Two AABBs belong to one building when they touch or overlap (wall
// pieces of one shell share edges; a doorway gap does NOT join them —
// the gap is what the canopy rule reads later). Expansion 0.3 m.
function clusterFootprints(boxes) {
  const n = boxes.length;
  const parent = new Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  const EXP = 0.3;
  for (let i = 0; i < n; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < n; j++) {
      const b = boxes[j];
      if (a.minX - EXP <= b.maxX && b.minX - EXP <= a.maxX &&
          a.minZ - EXP <= b.maxZ && b.minZ - EXP <= a.maxZ) union(i, j);
    }
  }
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(boxes[i]);
  }
  const out = [];
  for (const members of groups.values()) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const m of members) {
      minX = Math.min(minX, m.minX); maxX = Math.max(maxX, m.maxX);
      minZ = Math.min(minZ, m.minZ); maxZ = Math.max(maxZ, m.maxZ);
    }
    out.push({ minX, maxX, minZ, maxZ, w: maxX - minX, d: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 2. Height scan over the merged meshes                               */
/* ------------------------------------------------------------------ */

// Scan every baked merged mesh (parent === group, identity transform)
// once. A spatial grid (20 m cells) maps vertices to the clusters they
// can belong to, so the scan is ~one pass, not clusters x vertices.
function scanHeights(group, clusters, facadeMats) {
  const CELL = 20;
  const grid = new Map(); // "cx,cz" -> [clusterIdx...]
  const key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
  clusters.forEach((c, i) => {
    for (let gx = Math.floor(c.minX / CELL); gx <= Math.floor(c.maxX / CELL); gx++) {
      for (let gz = Math.floor(c.minZ / CELL); gz <= Math.floor(c.maxZ / CELL); gz++) {
        const k = gx + ',' + gz;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(i);
      }
    }
  });
  const facadeSet = new Set(facadeMats || []);
  // Per cluster: roofTop, texturedTop, face segments (4 faces x segs).
  const data = clusters.map((c) => ({
    roofTop: 0, texturedTop: 0,
    // segments: { N: [], S: [], E: [], W: [] } — max y per 3 m segment.
    segs: { N: [], S: [], E: [], W: [] },
  }));
  // Segment count per face (3 m segments, at least 1).
  const segCount = (c, face) => Math.max(1, Math.round(((face === 'N' || face === 'S') ? c.w : c.d) / 3));
  for (const c of clusters) {
    const d = data[clusters.indexOf(c)];
    for (const f of ['N', 'S', 'E', 'W']) {
      const n = segCount(c, f);
      for (let i = 0; i < n; i++) d.segs[f].push(0);
    }
  }
  const meshes = [];
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    if (o.parent !== group) return; // only top-level baked meshes
    if (Math.abs(o.position.x) > 0.001 || Math.abs(o.position.y) > 0.001 || Math.abs(o.position.z) > 0.001) return;
    if (o.rotation.x !== 0 || o.rotation.y !== 0 || o.rotation.z !== 0) return;
    if (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1) return;
    meshes.push(o);
  });
  // NOTE: the footprint test EXPANDS the box by EPS (boundary vertices
  // are INCLUDED). A wall box's vertices lie EXACTLY on its footprint
  // edges — shrinking the test by any inset excludes every wall vertex
  // and the scan finds nothing (found the hard way: 86/112 buildings
  // measured no height with a 0.15 inset). A vertex on a shared edge
  // counts for both neighbours; the median wall-top discards that.
  const EPS = 0.01;
  const STRIP = 0.7;  // face strip depth for the wall-top segments
  // Flat per-cluster bounds (no property lookups in the hot loop).
  const cb = clusters.map((c) => [c.minX, c.maxX, c.minZ, c.maxZ, c.w, c.d]);
  for (const mesh of meshes) {
    const arr = mesh.geometry.attributes.position.array;
    const isFacade = facadeSet.has(mesh.material);
    for (let v = 0; v < arr.length; v += 3) {
      const x = arr[v], y = arr[v + 1], z = arr[v + 2];
      if (y < 0.5) continue; // ground / roads / slabs — never a wall top
      const cell = grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
      if (!cell) continue;
      for (let k = 0; k < cell.length; k++) {
        const ci = cell[k];
        const b = cb[ci];
        if (x < b[0] - EPS || x > b[1] + EPS || z < b[2] - EPS || z > b[3] + EPS) continue;
        const d = data[ci];
        if (y > d.roofTop) d.roofTop = y;
        if (isFacade && y > d.texturedTop) d.texturedTop = y;
        // Face segments: vertex within STRIP of a face plane.
        // N face: z = minZ (north, -z). S: z = maxZ. W: x = minX. E: x = maxX.
        // The strip test is the early-out: most vertices are interior.
        if (z - b[2] < STRIP) {
          const seg = d.segs.N, n = seg.length;
          const s = Math.min(n - 1, Math.max(0, ((x - b[0]) / b[4] * n) | 0));
          if (y > seg[s]) seg[s] = y;
        } else if (b[3] - z < STRIP) {
          const seg = d.segs.S, n = seg.length;
          const s = Math.min(n - 1, Math.max(0, ((x - b[0]) / b[4] * n) | 0));
          if (y > seg[s]) seg[s] = y;
        }
        if (x - b[0] < STRIP) {
          const seg = d.segs.W, n = seg.length;
          const s = Math.min(n - 1, Math.max(0, ((z - b[2]) / b[5] * n) | 0));
          if (y > seg[s]) seg[s] = y;
        } else if (b[1] - x < STRIP) {
          const seg = d.segs.E, n = seg.length;
          const s = Math.min(n - 1, Math.max(0, ((z - b[2]) / b[5] * n) | 0));
          if (y > seg[s]) seg[s] = y;
        }
      }
    }
  }
  // wallTop = median of all segment maxes that have data (> 1 m).
  // coverage = share of segments with data: a solid wall scores ~100%,
  // a skeletal frame (crane legs, gantry posts) only ~25% — those are
  // NOT buildings and must never get windows.
  for (let i = 0; i < clusters.length; i++) {
    const d = data[i];
    const vals = [];
    let total = 0;
    for (const f of ['N', 'S', 'E', 'W']) {
      for (const v of d.segs[f]) { total++; if (v > 1) vals.push(v); }
    }
    vals.sort((a, b) => a - b);
    d.wallTop = vals.length ? vals[Math.floor(vals.length / 2)] : 0;
    d.segCount = vals.length;
    d.segTotal = total;
    d.coverage = total ? vals.length / total : 0;
  }
  return { data, meshesScanned: meshes.length };
}

/* ------------------------------------------------------------------ */
/* 3. Dressing                                                         */
/* ------------------------------------------------------------------ */

// Faces to skip, by building centre (frozen facts — these faces already
// carry glass / a door / a sign that windows would cover):
//   - mall (130,-30): south face is the glass curtain wall + door.
//   - market hall (-125,53): north face keeps its door gap + MARKET
//     sign — windows ARE allowed on its side segments, so it is a
//     keep-out interval, not a skipped face (see KEEP_OUTS).
// Keep-outs: [cx, cz, face, from, to] — window columns whose centre
// falls inside [from, to] (metres along the face, from the face start)
// are skipped. from/to are in FACE coordinates (x for N/S, z for E/W).
const SKIP_FACES = [
  { cx: 130, cz: -30, face: 'S' }, // mall glass front
];
const KEEP_OUTS = [
  { cx: -125, cz: 53, face: 'N', from: 12, to: 20 }, // hall entrance gap x -129..-121
  { cx: 266, cz: 266, face: 'S', from: 18, to: 30 }, // stadium south entrance x 260..272 — ROUND 13 (W11): bowl moved to (266,266)
  { cx: 130, cz: -30, face: 'S', from: 26.5, to: 29.5 }, // mall door (face skipped anyway — belt & braces)
];

function faceSkipped(cx, cz, face) {
  for (const s of SKIP_FACES) {
    if (Math.abs(s.cx - cx) < 1.5 && Math.abs(s.cz - cz) < 1.5 && s.face === face) return true;
  }
  return false;
}
// Keep-out intervals for one face (metres along the face), for the
// plinth / cornice bands: the bands are SEGMENTED around entrance gaps
// (a 0.9 m plinth across a doorway would read as a wall blocking it).
function faceRuns(cx, cz, face, len) {
  const cuts = [];
  for (const k of KEEP_OUTS) {
    if (Math.abs(k.cx - cx) < 1.5 && Math.abs(k.cz - cz) < 1.5 && k.face === face) {
      cuts.push([Math.max(0, k.from - 0.3), Math.min(len, k.to + 0.3)]);
    }
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const runs = [];
  let at = 0;
  for (const [s, e] of cuts) {
    if (s > at + 0.5) runs.push([at, s]);
    at = Math.max(at, e);
  }
  if (len - at > 0.5) runs.push([at, len]);
  return runs.length ? runs : [[0, len]];
}
function inKeepOut(cx, cz, face, along) {
  for (const k of KEEP_OUTS) {
    if (Math.abs(k.cx - cx) < 1.5 && Math.abs(k.cz - cz) < 1.5 && k.face === face &&
        along >= k.from - 0.8 && along <= k.to + 0.8) return true;
  }
  return false;
}

// Props that are NOT buildings (frozen positions from the builders):
//   - beach cafes (x -60..60, z 90..115): already have shopfronts,
//     awnings + signs — a second window grid would z-fight the glass.
//   - port cranes (375,±25): open legs, no wall — windows would float.
//   - silos (-292, 262/280/298): round tanks, no windows on a silo.
function isSkippedProp(c) {
  if (c.cx >= -60 && c.cx <= 60 && c.cz >= 90 && c.cz <= 115) return true; // beach cafes
  for (const [px, pz, r] of [[375, -25, 8], [375, 25, 8], [-292, 262, 5], [-292, 280, 5], [-292, 298, 5]]) {
    const dx = c.cx - px, dz = c.cz - pz;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

// Village district (frozen ctx.DISTRICTS) + safehouse zone (frozen
// ctx.ZONES): houses there are already fully dressed — never touch them.
// NOTE: the village radius in ctx is 50, but the house rows reach 63 m
// from the centre (cols ±48, rows -186..-112) — the exclusion uses 65.
function isDressedHouse(c, ctx) {
  try {
    const v = ctx.DISTRICTS && ctx.DISTRICTS.village;
    if (v) {
      const dx = c.cx - v.center[0], dz = c.cz - v.center[1];
      if (dx * dx + dz * dz < 65 * 65) return true;
    }
    const sh = ctx.ZONES && ctx.ZONES.safehouse;
    if (sh) {
      const dx = c.cx - sh[0], dz = c.cz - sh[1];
      if (dx * dx + dz * dz < 12 * 12) return true;
    }
  } catch (e) { /* fall through — dress it */ }
  return false;
}

/* ------------------------------------------------------------------ */
/* buildFacades                                                        */
/* ------------------------------------------------------------------ */

export function buildFacades(ctx, opts = {}) {
  const T = ctx.THREE || THREE;
  const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
  const result = {
    clusters: 0, candidates: 0, dressed: 0, skippedTextured: 0,
    skippedHouse: 0, skippedNoHeight: 0, meshes: 0, tris: 0,
    heights: {}, scanMs: 0, meshesScanned: 0,
  };
  try {
    const boxes = (opts.buildings || []).filter((b) => b && isFinite(b.minX) && isFinite(b.maxX) && isFinite(b.minZ) && isFinite(b.maxZ));
    const clusters = clusterFootprints(boxes);
    result.clusters = clusters.length;
    // Keep building-sized clusters only (drops poles, trees, benches,
    // stalls, counters, bollards, signs — anything under ~3.5 m wide).
    const kept = clusters.filter((c) => Math.min(c.w, c.d) >= 3.5 && c.w * c.d >= 16);
    result.candidates = kept.length;
    const { data, meshesScanned } = scanHeights(ctx.group, kept, opts.facadeMats || []);
    result.meshesScanned = meshesScanned;

    // Shared dressing materials (3 trim colours — deterministic per
    // building, so neighbours never match; glass reuses the shared
    // warmWindowMat so dressed windows follow day/night for free).
    const trimCols = [0xcfc4ae, 0xb8a88e, 0x9aa0a8];
    const trimMats = trimCols.map((col) => new T.MeshStandardMaterial({
      color: col, roughness: 0.9, metalness: 0, side: T.DoubleSide,
      // DoubleSide: the flat sill ledges + plinth strips must read from
      // below as well as above (a FrontSide ledge is invisible from the
      // street for every window above the ground floor).
    }));
    const tankMat = new T.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.6, metalness: 0.5 });
    const acMat = new T.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.7, metalness: 0.3 });
    const glassMat = ctx.mats.warmWindowMat; // shared — dark day / lit gold night
    const poleMat = ctx.mats.poleMat; // shared lamp-pole material, for antennas

    // Geometry buckets: material -> [geometries] (own merge, like the
    // world.js streaks — this runs AFTER flushMerges, so ctx.bucketAdd
    // is already flushed and must not be reused).
    const buckets = new Map();
    const boxGeo = new T.BoxGeometry(1, 1, 1);
    const planeGeo = new T.PlaneGeometry(1, 1);
    const cylGeo = new T.CylinderGeometry(1, 1, 1, 10);
    const coneGeo = new T.ConeGeometry(1, 1, 8);
    function add(mat, geo, x, y, z, ry, sx, sy, sz, rx = 0, order = 'XYZ') {
      let b = buckets.get(mat);
      if (!b) { b = []; buckets.set(mat, b); }
      const g = geo.clone();
      const m = new T.Matrix4().compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0, order)),
        new T.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      b.push(g);
    }
    const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

    for (let i = 0; i < kept.length; i++) {
      const c = kept[i];
      const d = data[i];
      try {
        // Known-height samples for the harness (landmarks + terminal).
        if (Math.abs(c.cx - -24) < 1 && Math.abs(c.cz - -24) < 1) result.heights.landmarkWest = +d.texturedTop.toFixed(1);
        if (Math.abs(c.cx - 24) < 1 && Math.abs(c.cz - 24) < 1) result.heights.landmarkEast = +d.texturedTop.toFixed(1);
        if (Math.abs(c.cx - 145) < 1 && Math.abs(c.cz - -186) < 1) result.heights.terminal = +d.texturedTop.toFixed(1);
        if (Math.abs(c.cx - -125) < 1 && Math.abs(c.cz - 53) < 1) result.heights.marketHall = +d.wallTop.toFixed(1);
        if (Math.abs(c.cx - 130) < 1 && Math.abs(c.cz - -30) < 1) result.heights.mall = { wall: +d.wallTop.toFixed(1), roof: +d.roofTop.toFixed(1) };
        if (Math.abs(c.cx - 266) < 1 && Math.abs(c.cz - 266) < 1) result.heights.stadium = { wall: +d.wallTop.toFixed(1), roof: +d.roofTop.toFixed(1) }; // ROUND 13 (W11): bowl moved

        if (d.texturedTop > 1) { result.skippedTextured++; continue; } // already dressed
        if (isDressedHouse(c, ctx)) { result.skippedHouse++; continue; }
        if (isSkippedProp(c)) { result.skippedProp = (result.skippedProp || 0) + 1; continue; }
        // Solid-wall sanity only (segCount >= 2). NOTE: a coverage %
        // gate does NOT work here — box walls only carry vertices at
        // their ends, so long solid walls score ~20% while a crane's
        // corner legs score ~100%. The skeletal props are excluded by
        // position instead (isSkippedProp, frozen facts).
        if (!d.wallTop || d.wallTop < 3 || d.segCount < 2) { result.skippedNoHeight++; continue; }
        const wallTop = d.wallTop;
        const roofTop = Math.max(d.roofTop, wallTop);
        const trim = trimMats[Math.floor(hash2(c.cx, c.cz) * trimMats.length) % trimMats.length];

        // --- Per-face dressing (N = -z, S = +z, W = -x, E = +x) ---
        const faces = [
          { f: 'N', len: c.w, at: c.minZ, fixed: c.cz, horizontal: true },
          { f: 'S', len: c.w, at: c.maxZ, fixed: c.cz, horizontal: true },
          { f: 'W', len: c.d, at: c.minX, fixed: c.cx, horizontal: false },
          { f: 'E', len: c.d, at: c.maxX, fixed: c.cx, horizontal: false },
        ];
        for (const face of faces) {
          if (faceSkipped(c.cx, c.cz, face.f)) continue;
          const ry = face.f === 'N' ? Math.PI : face.f === 'S' ? 0
            : face.f === 'W' ? -Math.PI / 2 : Math.PI / 2;
          // Outward normal offset: face plane + 0.03 (frame) / 0.05 (glass).
          const nOut = face.f === 'N' ? -1 : face.f === 'S' ? 1 : face.f === 'W' ? -1 : 1;
          // Plinth band along this face (stone base, y 0..0.9, flat
          // plane strip — 2 tris) — segmented around entrance gaps.
          // Cornice / fascia band just under the wall top (box — the
          // roofline is the hero, its 3D edge casts the shadow line).
          const cy = wallTop - 0.35;
          for (const [r0, r1] of faceRuns(c.cx, c.cz, face.f, face.len)) {
            const mid = (r0 + r1) / 2, runLen = r1 - r0;
            if (face.horizontal) {
              add(trim, planeGeo, c.minX + mid, 0.45, face.at + nOut * 0.06, ry, runLen, 0.9, 1);
              add(trim, boxGeo, c.minX + mid, cy, face.at + nOut * 0.07, 0, runLen + 0.28, 0.35, 0.28);
            } else {
              add(trim, planeGeo, face.at + nOut * 0.06, 0.45, c.minZ + mid, ry, runLen, 0.9, 1);
              add(trim, boxGeo, face.at + nOut * 0.07, cy, c.minZ + mid, 0, 0.28, 0.35, runLen + 0.28);
            }
          }
          // Windows: columns every 4.8 m from 2.4 m off the corner,
          // rows every 3.6 m while under wallTop - 1.4. Each window is
          // 3D (R15F W6): a protruding frame BOX (trim, 0.12 deep — its
          // edges stick out around the glass and catch light/shadow;
          // the box's protruding bottom edge also reads as the sill,
          // so there is no separate sill box) + glass plane (shared
          // warm window, 0.01 proud of the frame). 14 tris/window
          // (was 6 flat). The old flat planes read as white stickers
          // on the wall (the market hall front in the day shots); the
          // boxes read as real windows. Still merged into one mesh per
          // material, so no new draw calls. Spacing is 4.8 m (was 3.6)
          // so the window count stays ~200 (was 320) — the 3D depth
          // costs tris, and the downtown-visible tri budget (11,068
          // headroom) is thin; fewer, deeper windows look more real
          // than dense flat ones. Textured downtown towers are skipped
          // here, so most dressed windows are not downtown-visible.
          const cols = [];
          for (let a = 2.4; a <= face.len - 1.2; a += 4.8) cols.push(a);
          if (!cols.length) cols.push(face.len / 2); // narrow face: one centred column
          for (const a of cols) {
            if (inKeepOut(c.cx, c.cz, face.f, a)) continue;
            for (let wy = 2.6; wy <= wallTop - 1.4; wy += 3.6) {
              const along = face.horizontal ? c.minX + a : c.minZ + a;
              // The add() rotation ry orients local +x along the face
              // and local +z along the outward normal on EVERY face,
              // so the frame scale is the same for all faces: frame
              // box 1.34 wide (along face) x 1.74 tall x 0.12 deep
              // (outward), centred 0.06 out; glass plane 0.13 out
              // (0.01 proud of the frame front).
              const fx = face.horizontal ? along : face.at + nOut * 0.06;
              const fz = face.horizontal ? face.at + nOut * 0.06 : along;
              const wx = face.horizontal ? along : face.at + nOut * 0.13;
              const wz = face.horizontal ? face.at + nOut * 0.13 : along;
              add(trim, boxGeo, fx, wy, fz, ry, 1.34, 1.74, 0.12);
              add(glassMat, planeGeo, wx, wy, wz, ry, 1.1, 1.5, 1);
              result.windows = (result.windows || 0) + 1;
            }
          }
        }

        // --- Rooftop clutter on flat roofs (big plain buildings) ---
        // Flat = roof slab sits ~on the wall top (diff < 0.7 m). A gable
        // ridge (~0.8+ above the wall top) or corner towers (stadium)
        // fail the test, so no tank ever floats on a slope or in air.
        if (c.w * c.d >= 60 && roofTop - wallTop < 0.7) {
          const inset = 2.2;
          const tx = c.cx + (hash2(c.cx + 1, c.cz) - 0.5) * Math.max(0, c.w - inset * 2 - 2);
          const tz = c.cz + (hash2(c.cx, c.cz + 1) - 0.5) * Math.max(0, c.d - inset * 2 - 2);
          // Water tank: cylinder + cone cap, on legs (reads at a glance).
          add(tankMat, cylGeo, tx, roofTop + 1.0, tz, 0, 0.9, 1.6, 0.9);
          add(tankMat, coneGeo, tx, roofTop + 2.0, tz, 0, 1.0, 0.7, 1.0);
          add(tankMat, boxGeo, tx, roofTop + 0.15, tz, 0, 1.4, 0.3, 1.4);
          // AC boxes (1-2, opposite corner from the tank).
          const ax = c.cx - (tx - c.cx) * 0.6;
          const az = c.cz - (tz - c.cz) * 0.6;
          add(acMat, boxGeo, ax, roofTop + 0.35, az, 0, 0.9, 0.7, 0.5);
          if (c.w * c.d >= 150) add(acMat, boxGeo, ax + 1.4, roofTop + 0.3, az, 0, 0.7, 0.6, 0.5);
          // Antenna mast on the far corner.
          const px = c.cx + (c.w / 2 - 1.2) * (hash2(c.cx, c.cz) < 0.5 ? -1 : 1);
          const pz = c.cz + (c.d / 2 - 1.2) * (hash2(c.cx + 7, c.cz) < 0.5 ? -1 : 1);
          add(poleMat, cylGeo, px, roofTop + 1.1, pz, 0, 0.06, 2.2, 0.06);
          add(poleMat, cylGeo, px, roofTop + 2.3, pz, 0, 0.02, 0.4, 0.02);
        }
        result.dressed++;
        result.dressedList = result.dressedList || [];
        if (result.dressedList.length < 40) {
          result.dressedList.push({
            cx: +c.cx.toFixed(1), cz: +c.cz.toFixed(1),
            w: +c.w.toFixed(1), d: +c.d.toFixed(1), wallTop: +wallTop.toFixed(1),
          });
        }
      } catch (e) { /* one bad building never breaks the rest */ }
    }

    // --- Flush buckets into one merged mesh per material ---
    for (const [mat, geos] of buckets) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new T.Mesh(merged, mat);
      mesh.castShadow = (mat !== glassMat);
      mesh.receiveShadow = true;
      ctx.group.add(mesh);
      result.meshes++;
      result.tris += Math.round(geos.reduce((s, g) => s + triOf(g), 0));
      for (const g of geos) g.dispose();
    }
    if (t0) result.scanMs = Math.round(performance.now() - t0);
  } catch (e) {
    result.error = String((e && e.message) || e);
  }
  return result;
}
