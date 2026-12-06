/**
 * Grand City Chase — CITY HILLS + ROADSIDE GRASS (Worker G)
 * ==========================================================
 * Horizon hills + dry-grass tufts, hand-made, no copied assets.
 * Reference only: a GTA 5 highway frame (man + fallen bike on a
 * roadside, dry grass/gravel shoulder, big rocky green hills rising
 * on both sides) — the LOOK is hills on the horizon + dry grass at
 * the roadside; nothing is copied from it.
 *
 *   export function buildHills(ctx) { ... }  ->  { counts }
 *   counts: { hills, tufts, skylineTowers }
 *
 * (a) HORIZON HILLS — 14 large low-poly hills in a ring OUTSIDE the
 *     playable map. ROUND 8: radii moved out to 500–670 (was 300–336)
 *     so every hill footprint clears the new +/-430 square (worst-case
 *     inner edge >= ~433, checked in the harness with max width +
 *     max squash + min radius). Taller + denser on the NORTH side
 *     (Village direction, z < 0) and on the west/east flanks; lower +
 *     fewer toward the SOUTH (beach/sea, z > 0 — the sea stays open).
 *     Heights 28–68 m (north tallest, avg ~58 m; south avg ~32 m),
 *     base widths 70–135 m. Two-tone per hill: grassy green-brown
 *     lower slope + grey rock summit (2 shared materials). Shape:
 *     lathe-turned domes with a convex hill profile (wide base,
 *     rounded summit) + a rock cap shell that emerges from the
 *     upper slope — they read as HILLS/MOUNTAINS, not pyramids or
 *     towers. Slight random rotation, anisotropic scale and tilt.
 *     All static, merged into 2 buckets. NO collision: every hill
 *     footprint lies entirely outside the +/-430 playable square, so
 *     the player/bike can never reach one.
 *     HONEST NOTE (round 8): at the unchanged day fog density
 *     (0.0045) hills at 500–670 m are heavily fog-hazed — the visible
 *     horizon is now the boundary frontage + the far skyline below.
 *     Lowering day fog would bring them back, but that changes the
 *     day look, which this round must not do.
 *
 * (a2) FAR SKYLINE (ROUND 8) — 24 towers at radius 520–630, the
 *     distant-city layer behind the boundary ring: the edge reads as
 *     the city continuing, hazed by fog, never a void. Angles sit in
 *     the GAPS between hill angles (checked: every tower is >= ~8 deg
 *     from the nearest hill centre, so no tower is buried in a hill).
 *     Facade materials shared with the boundary rows (no new material
 *     except one cap material), merged into buckets — 2 draw calls.
 *     NOTE: this is the FAR ring only. The nature module's own skyline
 *     (30 towers at radius 215–262) now sits INSIDE the playable map
 *     and must be moved outward by its owner/coordinator — see the
 *     round-8 report.
 *
 * (b) DRY-GRASS TUFTS — 120 small dry-grass tufts (crossed planes,
 *     tan/dry-green, 0.3–0.6 m tall), the roadside feel from the
 *     reference. Placed ONLY where they cannot block anything:
 *       - Village grass: 60 (x ±12..±90, z -190..-106, clear of
 *         houses, dirt paths and the NS path by rejection sampling
 *         against the frozen house grid).
 *       - Ring-road verges: 30, hugging the northern ring road
 *         (z=-100). NOTE: the band z -108..-92 is FULLY paved —
 *         8 m road (z -104..-96) + 3 m sidewalks (-108..-105 and
 *         -95..-92) — so there is no grass inside it. The verges
 *         sit immediately BEYOND the sidewalk outer edges:
 *         z -111..-108.6 (village side) and z -91.4..-89 (city
 *         side), clear of road, sidewalks, crosswalk and lamps.
 *       - Beach sand edge: 30 (z 100..120, clear of the boardwalk,
 *         beach cafes, tables and palm trunks).
 *     NEVER on a road, crossing, sidewalk, dirt path, or the spawn
 *     sightline (spawn (0,-8) looking down the NS avenue to the
 *     gantry at z=-52). Merged into 1 bucket. No collision: tufts
 *     are 0.3–0.6 m ground-level decoration.
 *
 * Materials (3 total, all MeshStandardMaterial, flat-shaded low-poly,
 * no emissive — they read sunlit in DAY and do not glow at night):
 *   slopeMat (grassy green-brown), rockMat (grey), tuftMat (dry tan).
 * Budgets: hills + tufts ~3,400 tris, 3 draw calls (limits 8,000 / 6).
 *
 * @param {object} ctx — frozen coordinator context (CITY-PLAN.md §4)
 * @returns {{ counts: { hills: number, tufts: number, skylineTowers: number } }}
 */
export function buildHills(ctx) {
  const { THREE, rand, bucketAdd, xform, boxGeo, mats } = ctx;
  const counts = { hills: 0, tufts: 0, skylineTowers: 0 };

  /* ---------- Own materials (one instance each, shared) ---------- */
  const slopeMat = new THREE.MeshStandardMaterial({
    color: 0x64813f, roughness: 0.95, flatShading: true,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8a8a86, roughness: 1.0, flatShading: true,
  });
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0xbfa15a, roughness: 0.95, flatShading: true,
    side: THREE.DoubleSide,
  });

  /* ---------- (a) Horizon hills ---------- */
  // Lathe profiles as (radius fraction of w/2, height fraction of h).
  // Lower slope: wide base, convex taper, rounded summit.
  const slopeProfile = [
    [1.00, 0.00], [0.97, 0.06], [0.88, 0.22], [0.72, 0.45],
    [0.52, 0.68], [0.30, 0.86], [0.12, 0.96], [0.00, 1.00],
  ];
  // Rock cap: a shell whose base sits just inside the slope and
  // whose body sits just OUTSIDE it from ~0.65h up, so the grey
  // summit reads over the grassy lower slope.
  const rockProfile = [
    [0.58, 0.58], [0.54, 0.68], [0.46, 0.80],
    [0.34, 0.90], [0.18, 0.97], [0.00, 1.00],
  ];
  function latheGeo(profile, w, h, segments) {
    const pts = profile.map(([rf, hf]) =>
      new THREE.Vector2((rf * w) / 2, hf * h));
    return new THREE.LatheGeometry(pts, segments);
  }

  // [angleDeg, radius, height, baseWidth]
  // Angles: 270° = north (z<0), 90° = south (z>0), 0°/180° = flanks.
  // ROUND 8: radii chosen per hill so the whole footprint stays outside
  // the +/-430 square (worst case: radius -3, width +5, squash 1.15):
  // axis hills need r - w/2*1.15 > 430; diagonal hills clear on their
  // nearer axis (e.g. 205° clears on |x|, 125° clears on |z|).
  const HILLS = [
    // North — tallest + densest (Village direction).
    [205, 575, 62, 120], [228, 670, 55, 90], [250, 560, 68, 135],
    [270, 510, 58, 110], [292, 565, 64, 125], [325, 615, 50, 90],
    [338, 545, 46, 90],
    // West / east flanks.
    [180, 515, 48, 105], [0, 510, 44, 100],
    // South — lower + fewer (beach/sea stays open).
    [25, 550, 34, 85], [65, 545, 30, 75], [90, 510, 38, 95],
    [125, 595, 28, 70], [155, 550, 32, 80],
  ];
  for (const [angDeg, r0, h0, w0] of HILLS) {
    const a = ((angDeg + rand(-1.5, 1.5)) * Math.PI) / 180;
    const r = r0 + rand(-3, 3);
    const h = h0 + rand(-2, 2);
    const w = w0 + rand(-5, 5);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    const ax = rand(0.9, 1.15); // anisotropic squash — no two hills alike
    const az = rand(0.85, 1.15);
    const ry = rand(0, Math.PI * 2);
    const rx = rand(-0.03, 0.03);
    const rz = rand(-0.03, 0.03);
    // Lathe base sits at y=0; sink 0.5 m so the foot never floats.
    bucketAdd(slopeMat, latheGeo(slopeProfile, w, h, 7),
      xform(cx, -0.5, cz, ry, ax, 1, az, rx, rz),
      { castShadow: false, receiveShadow: true });
    bucketAdd(rockMat, latheGeo(rockProfile, w, h, 6),
      xform(cx, -0.5, cz, ry, ax, 1, az, rx, rz),
      { castShadow: false, receiveShadow: true });
    counts.hills++;
  }

  /* ---------- (a2) Far skyline ring (ROUND 8) ---------- */
  // 24 towers at radius 520–630 — the distant city behind the boundary
  // ring, hazed by fog. COORDINATOR FIX: radii were raised for the 4
  // diagonal towers (37/45/137/313 deg) + 42/57 deg so every tower's
  // FOOTPRINT clears the ±430 square (a circular ring cannot clear a
  // square's corners — the old 520–600 band left 5 towers intruding).
  // Angles sit in the gaps between hill angles
  // (hills at 0, 25, 65, 90, 125, 155, 180, 205, 228, 250, 270, 292,
  // 325, 338 — every tower below is >= ~8 deg from the nearest hill
  // centre, so no tower is buried in a hill). Deterministic table (no
  // rand: stable counts every run). Shared facade materials + one cap
  // material, merged — 2 draw calls, 24 x 24 = 576 tris.
  const skyCapMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9 });
  const SKYLINE = [
    // [angleDeg, radius, height, width]
    [12, 560, 52, 22], [37, 560, 34, 18], [42, 610, 62, 26], [45, 630, 44, 20],
    [52, 580, 30, 16], [57, 540, 48, 22], [77, 560, 58, 24], [100, 600, 40, 18],
    [105, 540, 66, 26], [112, 580, 32, 16], [137, 610, 54, 22], [142, 600, 38, 18],
    [147, 560, 46, 20], [167, 520, 60, 24], [192, 580, 36, 18], [197, 540, 50, 22],
    [216, 600, 42, 20], [239, 560, 64, 26], [260, 520, 30, 16], [281, 580, 56, 24],
    [302, 540, 44, 20], [307, 600, 34, 18], [313, 620, 68, 26], [349, 520, 48, 22],
  ];
  for (let i = 0; i < SKYLINE.length; i++) {
    const [deg, r, h, w] = SKYLINE[i];
    const a = (deg * Math.PI) / 180;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const mat = mats.facadeMats[i % mats.facadeMats.length];
    bucketAdd(mat, boxGeo, xform(cx, h / 2 - 2, cz, 0, w, h, w),
      { castShadow: false, receiveShadow: true });
    bucketAdd(skyCapMat, boxGeo, xform(cx, h - 2 + 0.15, cz, 0, w + 0.4, 0.3, w + 0.4));
    counts.skylineTowers++;
  }

  /* ---------- (b) Dry-grass tufts ---------- */
  const tuftGeo = new THREE.PlaneGeometry(1, 1); // unit, scaled per tuft
  function addTuft(x, z) {
    const h = rand(0.3, 0.6);
    const w = rand(0.25, 0.45);
    const ry = rand(0, Math.PI);
    // Two crossed vertical planes — reads as a grass tuft from
    // every side, 4 tris total.
    bucketAdd(tuftMat, tuftGeo, xform(x, h / 2, z, ry, w, h, 1),
      { castShadow: false });
    bucketAdd(tuftMat, tuftGeo, xform(x, h / 2, z, ry + Math.PI / 2, w, h, 1),
      { castShadow: false });
    counts.tufts++;
  }
  // Rejection sampler: keep drawing until `target` spots pass every
  // clearance test (or attempts run out — the zones are roomy, so
  // every target is met in practice).
  function scatter(target, draw, ok, maxAttempts = 600) {
    let placed = 0;
    for (let i = 0; i < maxAttempts && placed < target; i++) {
      const [x, z] = draw();
      if (ok(x, z)) { addTuft(x, z); placed++; }
    }
    return placed;
  }

  // --- Village grass (60): x ±12..±90, z -190..-106.
  // Frozen house grid (city-buildings.js): cols -48,-32,-16,16,32,48,
  // rows -186,-170,-154,-126,-112, skipping (ci+ri)%5==0. Houses are
  // <=8 m wide/deep + porch/fence to ~+2 m, so keep 6.5 m Chebyshev
  // clearance from every house centre. Dirt paths: NS |x|<4 (kept
  // clear by |x|>=12 alone, plus a 6 m guard) and EW z -148..-142
  // (guard -150..-140). Well at (7,-153), bench at (6.5,-160).
  const HOUSE_COLS = [-48, -32, -16, 16, 32, 48];
  const HOUSE_ROWS = [-186, -170, -154, -126, -112]; // coordinator: rows moved at Step D (ring-road clearance)
  const houseCentres = [];
  for (let ri = 0; ri < HOUSE_ROWS.length; ri++) {
    for (let ci = 0; ci < HOUSE_COLS.length; ci++) {
      if ((ci + ri) % 5 === 0) continue;
      houseCentres.push([HOUSE_COLS[ci], HOUSE_ROWS[ri]]);
    }
  }
  scatter(60,
    () => [(rand(12, 90) * (Math.random() < 0.5 ? -1 : 1)), rand(-190, -106)],
    (x, z) => {
      if (Math.abs(x) < 6) return false; // NS dirt path guard
      if (z > -150 && z < -140) return false; // EW dirt path guard
      for (const [hx, hz] of houseCentres) {
        if (Math.abs(x - hx) < 6.5 && Math.abs(z - hz) < 6.5) return false;
      }
      if (Math.hypot(x - 7, z + 153) < 3) return false; // well
      if (Math.hypot(x - 6.5, z + 160) < 2) return false; // bench
      return true;
    });

  // --- Ring-road verges (30): grass strips immediately beyond the
  // ring-road sidewalks — north z -111..-108.6, south z -91.4..-89.
  // |x|>=8 clears the NS avenue, its crosswalk at (0,-100) and the
  // lamp poles at x=±5.4; 1.5 m clearance from the avenue trees at
  // (±8.2,-110) and (±8.2,-90). The north strip also keeps the same
  // 6.5 m clearance from the village house row at z=-112.
  scatter(30,
    () => [rand(-180, 180),
      Math.random() < 0.5 ? rand(-111, -108.6) : rand(-91.4, -89)],
    (x, z) => {
      if (Math.abs(x) < 8) return false;
      for (const [tx, tz] of [[-8.2, -110], [8.2, -110], [-8.2, -90], [8.2, -90]]) {
        if (Math.hypot(x - tx, z - tz) < 1.5) return false;
      }
      for (const [hx, hz] of houseCentres) {
        if (Math.abs(x - hx) < 6.5 && Math.abs(z - hz) < 6.5) return false;
      }
      return true;
    });

  // --- Beach sand edge (30): z 100..120, clear of the boardwalk
  // (x -60..60, z 109..115), the 4 beach cafes (centres x -45,-15,
  // 15,45, z 95..105, w 12–15), their tables (z 107.5), the NS
  // avenue (|x|<8 guard), the BEACH gateway poles (±5.6,108) and
  // the boardwalk palm trunks (±12,118).
  const CAFE_X = [-45, -15, 15, 45];
  scatter(30,
    () => [rand(-90, 90), rand(100, 120)],
    (x, z) => {
      if (Math.abs(x) < 8) return false; // NS avenue guard
      if (x > -60.6 && x < 60.6 && z > 108.4 && z < 115.6) return false; // boardwalk
      for (const bx of CAFE_X) {
        if (Math.abs(x - bx) < 8.5 && z > 94 && z < 106) return false; // cafe
        if (Math.hypot(x - (bx - 2), z - 107.5) < 2) return false; // table
      }
      if (Math.hypot(x - 12, z - 118) < 1.5) return false; // palm
      if (Math.hypot(x + 12, z - 118) < 1.5) return false; // palm
      return true;
    });

  return { counts };
}

/* ==================================================================
 * R31 — MARGALLA HILLS (Worker 13, 6 Dec 2026, owner refs 00:46 PKT)
 * ------------------------------------------------------------------
 * Green mountain area in the NORTH STRIP (z -410..-300), the real
 * Margalla Hills behind Islamabad: Faisal Mosque sits at their foot,
 * a winding road climbs them, viewpoints look back over the city.
 *
 *   export const MARGALLA_PEAKS
 *   export function margallaHeight(x, z) -> metres (0 outside massifs)
 *   export function combinedTerrainHeight(x, z) -> Grand Peak + Margalla
 *   export const MARGALLA_PASS (43 [x,z,h] road points, west->east)
 *   export function margallaPassWaypoints() -> [{x,z}...] road line
 *   export function margallaPassHeightAt(x, z) -> { h, dist } road height + distance
 *   export function roadGradeStats(points) -> { lengthM, maxGrade, ... }
 *   export function buildMargallaHills(ctx) -> { colliders, counts, tris,
 *     roadLengthM, roads, viewpoints, peaks }
 *
 * SITES (surveyed 6 Dec 2026 against every module that touches the
 * north strip — see r31-mountains-mosques-notes.md §2):
 *   WEST massif  peaks (-165,-368,h36,r36) + (-243,-370,h24,r24)
 *   EAST massif  peaks (195,-368,h34,r36) + (271,-368,h24,r24)
 *   (Raised 6 Dec 01:14 R32 — owner wants BIG Margalla mountains;
 *   the pass profile was retuned with them: /tmp/pass-retune-big-peaks.mjs.)
 *   (The 2nd peaks sit 76-78 m from the main peaks — outside the
 *   main peak discs (r36) + their own radius, so the pass road never
 *   cuts a 2nd peak's flank: the profile stays above the natural
 *   height everywhere, zero cuts.)
 *   CENTRAL ridge (70,-385,h12,r18) — low backdrop behind the town.
 *   Every footprint keeps >= 5 m clear of the metro viaduct (z=-410,
 *   deck ~z -412..-408, pillars every 25 m): northmost massif edge
 *   z=-404, northmost road point z=-396.1. The west foot stays east of
 *   the Grand Spring pond (pond circle r14 at (-230,-332)): the
 *   nearest 2nd-peak height over the pond circle is 0.0, and the
 *   Grand River channel (x -236..-224) is flat 0.0. The north ring
 *   road (z=-300) is the southern boundary: the pass entries sit
 *   at z=-312 and flat connectors join the ring road.
 *   Infill-A houses (x 38..98, z=-322), the snow village (x>=300)
 *   and the Minar north road (x -202..-98, z -310..-303) are all
 *   clear of every peak, road and viewpoint (harness-checked).
 *
 * ROADS — ONE continuous through-road, the MARGALLA PASS (owner
 * order 6 Dec 01:14 PKT: the spiral roads were REJECTED — a car
 * cannot drive them — rebuild as a continuous drivable road through
 * the mountains to the other side). West ring-road entry (-280,-312)
 * wraps the west peak's flank (a long contour climb, no switchback),
 * crosses the saddle north of Margalla Town and the central ridge,
 * wraps the east peak's flank down, exits east (282,-312) to the
 * ring road. 724 m, max grade 7.6% (harness asserts <= 8% on every
 * segment), ZERO cuts into the peaks (the profile never goes below
 * the natural height — the road sits on a benched embankment, max
 * 5.9 m fill on the east flank). The ribbon is built from
 * margallaHeight itself (same function the vehicles use for
 * groundHeight), so the car sits ON the road, never floating or
 * sunk. margallaHeight blends the peak field to the road profile
 * inside a 5..14 m corridor, so the displaced massif meshes grow
 * the bench themselves; a 4th saddle mesh covers the valley floor
 * between the massif rects. Guard posts line both edges; a
 * viewpoint deck sits beside the summit shoulder (7 m), with deck
 * + rails + flag + sign. The old spiral roads are GONE — do not
 * re-add them (margallaSpiralWaypoints was removed with them).
 *
 * HEIGHT — margallaHeight is the same cosine-falloff analytic as
 * terrainHeight (city-terrain.js), so the two fields add cleanly:
 * combinedTerrainHeight = terrainHeight + margallaHeight (the two
 * massifs are >300 m apart, so the sum equals the max everywhere
 * in practice). The coordinator patch (notes §6) swaps world.js's
 * exposed terrainHeight for combinedTerrainHeight — that one line
 * is what makes cars/players ride the Margalla roads; until it
 * lands the hills are visual + the roads are visual.
 *
 * MODELS: none. Everything procedural (displaced planes, cones,
 * ribbon BufferGeometry, boxes). No download, no CREDITS line owed.
 * Perf: 3 displaced meshes + 2 ribbon meshes + 2 dash ribbons +
 * merged buckets only — see counts/tris in the return + harness.
 * ================================================================== */
import { terrainHeight as grandPeakHeight } from './city-terrain.js';

export const MARGALLA_PEAKS = Object.freeze([
  Object.freeze({ x: -165, z: -368, h: 36, r: 36, name: 'MARGALLA WEST' }),
  Object.freeze({ x: -243, z: -370, h: 24, r: 24, name: 'MARGALLA WEST 2' }),
  Object.freeze({ x: 195, z: -368, h: 34, r: 36, name: 'MARGALLA EAST' }),
  Object.freeze({ x: 271, z: -368, h: 24, r: 24, name: 'MARGALLA EAST 2' }),
  Object.freeze({ x: 70, z: -370, h: 12, r: 18, name: 'MARGALLA RIDGE' }),
]);

/** Analytic Margalla height — cosine falloff per peak, pure + deterministic. */
export function margallaHeight(x, z) {
  if (typeof x !== 'number' || typeof z !== 'number' || !isFinite(x) || !isFinite(z)) return 0;
  let h = 0;
  for (const p of MARGALLA_PEAKS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) {
      const t = d / p.r;
      h += p.h * (Math.cos(Math.PI * t) + 1) / 2;
    }
  }
  // R31 (W10, owner 6 Dec 01:14): the Margalla Pass corridor — inside
  // 5 m of the centreline the ground IS the road (the car drives the
  // profile); 5..14 m it blends to the peak field, so the displaced
  // massif meshes grow a benched embankment, never a floating ribbon.
  // The profile never cuts below the natural height (max fill 5.5 m).
  const road = margallaPassHeightAt(x, z);
  if (road.dist < 14) {
    if (road.dist <= 5) return road.h;
    const t = (road.dist - 5) / 9; // smoothstep 0..1 over 5..14 m
    const s = t * t * (3 - 2 * t);
    return road.h + (h - road.h) * s;
  }
  return h;
}

/** Grand Peak + Margalla in one ground function (coordinator patch target). */
export function combinedTerrainHeight(x, z) {
  return grandPeakHeight(x, z) + margallaHeight(x, z);
}

/** MARGALLA PASS — the through-road (owner order 6 Dec 01:14 PKT).
 * 43 points west->east, [x, z, h] where h is the road profile height.
 * Designed numerically (harness /tmp/pass-design4.mjs): 724 m, max
 * grade 6.7%, zero cuts (h >= natural height everywhere), max fill
 * 5.5 m in the saddle. West entry east of the Grand Spring pond,
 * wraps the west peak's flank, crosses the saddle north of the town
 * and the central ridge, wraps the east peak down, exits east.
 * FROZEN — any change re-runs the grade/cut/clearance audit. */
export const MARGALLA_PASS = Object.freeze(
  [[-280,-312,0],[-252,-318,0],[-215,-320,0],[-185,-330,0],[-165,-332,0],[-174.8,-334.1,0.5],[-183.4,-338.7,1],[-190.2,-345.4,1.5],[-194.9,-353.6,2],[-197,-362.6,2.5],[-196.5,-371.6,3],[-193.6,-379.9,3.5],[-188.7,-386.9,4],[-182.1,-392.1,4.5],[-174.5,-395.2,5],[-166.6,-396.1,5.5],[-158.9,-394.7,6],[-152.1,-391.4,6.5],[-146.6,-386.4,7],[-110,-394,5.5],[-60,-396,4],[-10,-394,3],[40,-392,3],[90,-392,4],[130,-396,4.5],[165,-395,5.93],[199.5,-394.3,5.93],[204.1,-393.9,5.58],[208.6,-392.6,5.23],[213,-390.6,4.86],[217,-387.7,4.49],[220.6,-384.1,4.1],[223.6,-379.9,3.71],[225.9,-375.1,3.3],[227.4,-369.8,2.88],[227.9,-364.3,2.47],[227.5,-358.6,2.23],[226.1,-353,1.99],[223.8,-347.6,1.74],[220.5,-342.5,1.5],[245,-330,0.8],[265,-320,0.3],[282,-312,0]].map((p) => Object.freeze({ x: p[0], z: p[1], h: p[2] })),
);

/** Pass road line as [{x, z}] (heights via margallaHeight). */
export function margallaPassWaypoints() {
  return MARGALLA_PASS.map((p) => ({ x: p.x, z: p.z }));
}

/**
 * Road profile height + distance to the pass centreline at (x, z):
 * linear interpolation along the nearest segment. Pure.
 */
export function margallaPassHeightAt(x, z) {
  let best = Infinity, bestH = 0;
  for (let i = 1; i < MARGALLA_PASS.length; i++) {
    const a = MARGALLA_PASS[i - 1], b = MARGALLA_PASS[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - a.x) * dx + (z - a.z) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t, pz = a.z + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; bestH = a.h + (b.h - a.h) * t; }
  }
  return { h: bestH, dist: best };
}

/** Grade/length audit of a waypoint polyline (pure). Heights from margallaHeight. */
export function roadGradeStats(points) {
  let lengthM = 0, maxGrade = 0, maxGradeAt = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    if (run <= 0) continue;
    const rise = Math.abs(margallaHeight(b.x, b.z) - margallaHeight(a.x, a.z));
    const g = rise / run;
    lengthM += run;
    if (g > maxGrade) { maxGrade = g; maxGradeAt = i; }
  }
  return { lengthM: Math.round(lengthM * 10) / 10, maxGrade: Math.round(maxGrade * 1000) / 1000, maxGradeAt, points: points.length };
}

/** Shortest distance (m) from a point to a waypoint polyline. */
export function distanceToRoad(x, z, points) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1].x, az = points[i - 1].z;
    const bx = points[i].x, bz = points[i].z;
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

/* Deterministic 0..1 hash for pine/rock scatter (no ctx.rand dependence). */
function margallaHash(i, salt) {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function buildMargallaHills(ctx) {
  const { THREE, bucketAdd, xform, boxGeo, group } = ctx;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;
  const colliders = [];
  const counts = { peaks: MARGALLA_PEAKS.length, pines: 0, boulders: 0, roadPosts: 0, viewpoints: 0, signs: 0, roadDashes: 0 };
  let tris = 0;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketAdd(mat, geo, matrix, opts);
  }
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo);
    return m;
  }

  const slopeMat = new THREE.MeshStandardMaterial({ color: 0x4d7a35, roughness: 0.95, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8a86, roughness: 1.0, flatShading: true });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x245c26, roughness: 0.95, flatShading: true });
  // DoubleSide: the ribbon triangles wind downward (same index order
  // as the Grand Peak trail ribbon, whose material is DoubleSide) —
  // FrontSide would cull the road from above and only the dashes show.
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.95, side: THREE.DoubleSide });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf2f2e8, roughness: 0.9, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x7a7a74, roughness: 1, flatShading: true });
  const trunkMat = ctx.mats && ctx.mats.trunkMat
    ? ctx.mats.trunkMat
    : new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });

  /* ---------- Displaced massif meshes (same pattern as Grand Peak) ---------- */
  // West: plane 162x108 centred (-189,-358) covers x -270..-108, z -412..-304.
  // East: same size centred (216,-358) covers x 135..297. Ridge: 56x56 centred (70,-385).
  // Vertices sit at margallaHeight - 0.3 (skirt below y=0 so no floating edge);
  // the mesh is a separate mesh (unique displaced geometry, never bucketed).
  const MASSIFS = [
    { cx: -189, cz: -358, w: 162, h: 108, sx: 40, sz: 27 },
    { cx: 216, cz: -358, w: 162, h: 108, sx: 40, sz: 27 },
    { cx: 70, cz: -378, w: 56, h: 70, sx: 14, sz: 17 }, // ridge peak moved to (70,-370)
    // R31 (W10): saddle strip under the Margalla Pass — the valley
    // floor between the massif rects, displaced by margallaHeight so
    // the pass embankment is real ground, not a floating ribbon.
    // Skirt -0.35 (5 cm below the -0.3 meshes where it overlaps the
    // ridge rect) so the two never z-fight.
    { cx: 16, cz: -392, w: 248, h: 36, sx: 62, sz: 9, skirt: -0.35 },
  ];
  for (const mf of MASSIFS) {
    const g = new THREE.PlaneGeometry(mf.w, mf.h, mf.sx, mf.sz);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + mf.cx, wz = pos.getZ(i) + mf.cz;
      pos.setX(i, wx); pos.setZ(i, wz);
      pos.setY(i, margallaHeight(wx, wz) + (mf.skirt !== undefined ? mf.skirt : -0.3));
    }
    g.computeVertexNormals();
    const mesh = separate(g, slopeMat);
    mesh.receiveShadow = true;
  }
  // Rock caps on the two main summits (cones sit on the slope, Grand Peak pattern).
  add(rockMat, new THREE.ConeGeometry(13, 7, 8), xform(-165, 36 - 2, -368, 0, 1, 1, 1), { castShadow: true });
  add(rockMat, new THREE.ConeGeometry(12, 6, 8), xform(195, 34 - 2, -368, 0, 1, 1, 1), { castShadow: true });
  add(rockMat, new THREE.ConeGeometry(8, 4, 8), xform(-243, 24 - 1.5, -370, 0, 1, 1, 1), { castShadow: true });
  add(rockMat, new THREE.ConeGeometry(8, 4, 8), xform(271, 24 - 1.5, -368, 0, 1, 1, 1), { castShadow: true });

  /* ---------- Margalla Pass through-road (ribbon from margallaHeight) ---------- */
  // ONE continuous road west->east (owner order 6 Dec 01:14 — the
  // spirals were rejected as undrivable). Ribbon + dashes follow
  // margallaHeight, which IS the road profile inside the corridor.
  function ribbon(points, width, yOff, mat) {
    const n = points.length;
    const verts = new Float32Array(n * 2 * 3);
    const idx = [];
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const q = points[Math.min(i + 1, n - 1)];
      const r = points[Math.max(i - 1, 0)];
      let dx = q.x - r.x, dz = q.z - r.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const px = -dz * width / 2, pz = dx * width / 2;
      const y = margallaHeight(p.x, p.z) + yOff;
      verts.set([p.x + px, y, p.z + pz, p.x - px, y, p.z - pz], i * 6);
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = separate(g, mat);
    mesh.receiveShadow = true;
    return mesh;
  }
  // Dashed centre line: short white quads every ~6 m along the road.
  function dashes(points, width, yOff) {
    const quads = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i], b = points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (segLen < 3) continue;
      // One 2.5 m dash centred on every second sample (~every 12 m of road).
      if (i % 2 !== 0) continue;
      const dx = (b.x - a.x) / segLen, dz = (b.z - a.z) / segLen;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const hx = dx * 1.25, hz = dz * 1.25;
      const px = -dz * width / 2, pz = dx * width / 2;
      const y = margallaHeight(mx, mz) + yOff;
      quads.push([mx - hx + px, y, mz - hz + pz, mx - hx - px, y, mz - hz - pz,
        mx + hx + px, y, mz + hz + pz, mx + hx - px, y, mz + hz - pz]);
      counts.roadDashes++;
    }
    if (!quads.length) return;
    const verts = new Float32Array(quads.length * 4 * 3);
    const idx = [];
    quads.forEach((q, i) => {
      verts.set(q, i * 12);
      const a = i * 4;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    separate(g, dashMat);
  }
  const passPts = margallaPassWaypoints();
  const passStats = roadGradeStats(passPts);
  const roadLengthM = passStats.lengthM;
  const roadPoints = { 'margalla-pass': passPts };
  ribbon(passPts, 6, 0.06, asphaltMat);
  dashes(passPts, 0.3, 0.09);
  // Guard posts on BOTH edges, every ~24 m of road: 1.1 m posts,
  // 3.9 m from the centreline (0.9 m outside the 6 m road). Skipped
  // where a post would stand in the metro-viaduct band (z -414..-406).
  const postGeo = boxGeo;
  for (let i = 0; i < passPts.length; i += 2) {
    if (i === 0 || i === passPts.length - 1) continue; // no posts at the entries — they would stand on the entry connectors
    const p = passPts[i];
    const q = passPts[Math.min(i + 1, passPts.length - 1)];
    const r = passPts[Math.max(i - 1, 0)];
    let dx = q.x - r.x, dz = q.z - r.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    for (const side of [-1, 1]) {
      const gx = p.x + (-dz * 3.9) * side, gz = p.z + (dx * 3.9) * side;
      if (gz < -403.5) continue; // never a post in the viaduct band
      if (distanceToRoad(gx, gz, passPts) < 3.5) continue; // on the road itself
      const gy = margallaHeight(gx, gz);
      add(concreteMat, postGeo, xform(gx, gy + 0.55, gz, 0, 0.18, 1.1, 0.18), { castShadow: true });
      addCol(gx - 0.12, gx + 0.12, gz - 0.12, gz + 0.12);
      counts.roadPosts++;
    }
  }
  // Flat entry/exit connectors: ring road (z=-300) -> pass ends (z=-312).
  for (const ex of [-280, 282]) {
    add(asphaltMat, boxGeo, xform(ex, 0.015, -306, 0, 7, 0.03, 12));
  }
  if (addSign) {
    addSign('MARGALLA PASS • WEST', '#7dffce', -280 + 4.5, 3.0, -306, 0, 6, 'MOUNTAIN ROAD • 724 m');
    addSign('MARGALLA PASS • EAST', '#7dffce', 282 - 4.5, 3.0, -306, 0, 6, 'MOUNTAIN ROAD • 724 m');
    counts.signs += 2;
  }

  /* ---------- Viewpoint beside the pass summit (7 m shoulder) ---------- */
  // Deck 9.5 m north of the summit point (-146.6,-386.4) — off the
  // road, looking back south over the city. Deck y from margallaHeight
  // (inside the blend, so it sits on the embankment shoulder).
  const VIEWPOINTS = [
    // South of the summit point, on the hillside above the road
    // (10.4 m off the centreline, clear of the road + posts) — the
    // deck looks back south over the city from 10 m up.
    { id: 'margalla-pass-view', name: 'MARGALLA PASS VIEW', sub: 'VIEWPOINT', x: -146, z: -376 },
  ];
  for (const vp of VIEWPOINTS) {
    const y = margallaHeight(vp.x, vp.z);
    const deckGeo = new THREE.CylinderGeometry(4.5, 4.5, 0.3, 12);
    add(concreteMat, deckGeo, xform(vp.x, y + 0.15, vp.z, 0, 1, 1, 1), { castShadow: true, receiveShadow: true });
    const ringGeo = new THREE.TorusGeometry(4.2, 0.05, 6, 24);
    ringGeo.rotateX(Math.PI / 2);
    add(steelMat, ringGeo, xform(vp.x, y + 1.35, vp.z, 0, 1, 1, 1));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(steelMat, boxGeo, xform(vp.x + Math.cos(a) * 4.2, y + 0.85, vp.z + Math.sin(a) * 4.2, 0, 0.1, 1.1, 0.1));
    }
    // Bench + flagpole on the deck.
    add(woodMat, boxGeo, xform(vp.x + 2, y + 0.75, vp.z, Math.PI / 2, 1.8, 0.5, 0.6), { castShadow: true });
    add(steelMat, boxGeo, xform(vp.x - 3, y + 1.8, vp.z, 0, 0.12, 3.6, 0.12), { castShadow: true });
    if (addSign) {
      addSign(vp.name, '#ffd27a', vp.x, y + 4.2, vp.z, 0, 7, `${vp.sub} • ${Math.round(y)} m`);
      counts.signs++;
    }
    counts.viewpoints++;
    vp.y = Math.round(y * 100) / 100;
  }

  /* ---------- Pines + boulders on the lower slopes (fixed hash scatter) ---------- */
  const allRoadPts = [...roadPoints['margalla-pass']];
  function clearOfRoad(x, z, d) { return distanceToRoad(x, z, allRoadPts) >= d; }
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6);
  const coneGeo = new THREE.ConeGeometry(1.5, 3.2, 8);
  const boulderGeo = new THREE.IcosahedronGeometry(1, 0);
  let pines = 0, boulders = 0, tries = 0;
  while (pines < 48 && tries < 900) {
    tries++;
    const i = tries;
    // Sample the two massif rects alternately.
    const west = i % 2 === 0;
    const x = west ? -270 + margallaHash(i, 1) * 162 : 135 + margallaHash(i, 2) * 162;
    const z = -404 + margallaHash(i, 3) * 96; // never into the viaduct band
    const h = margallaHeight(x, z);
    if (h < 1.5 || h > 16 || !clearOfRoad(x, z, 5)) continue;
    const s = 0.8 + margallaHash(i, 4) * 0.5;
    add(trunkMat, trunkGeo, xform(x, h + 1.1 * s, z, 0, s, s, s), { castShadow: true });
    add(pineMat, coneGeo, xform(x, h + 3.4 * s, z, 0, s, s, s), { castShadow: true });
    add(pineMat, coneGeo, xform(x, h + 5.2 * s, z, 0, s * 0.7, s * 0.7, s * 0.7), { castShadow: true });
    addCol(x - 0.4, x + 0.4, z - 0.4, z + 0.4);
    pines++;
  }
  counts.pines = pines;
  tries = 0;
  while (boulders < 16 && tries < 600) {
    tries++;
    const i = tries + 5000;
    const west = i % 2 === 0;
    const x = west ? -270 + margallaHash(i, 5) * 162 : 135 + margallaHash(i, 6) * 162;
    const z = -404 + margallaHash(i, 7) * 96; // never into the viaduct band
    const h = margallaHeight(x, z);
    if (h < 2 || h > 22 || !clearOfRoad(x, z, 4.5)) continue;
    const s = 0.8 + margallaHash(i, 8) * 0.8;
    add(boulderMat, boulderGeo, xform(x, h + 0.4 * s, z, margallaHash(i, 9) * 3, s, s * 0.8, s), { castShadow: true });
    addCol(x - s, x + s, z - s, z + s);
    boulders++;
  }
  counts.boulders = boulders;

  return {
    colliders,
    counts,
    tris: Math.round(tris),
    roadLengthM: Math.round(roadLengthM * 10) / 10,
    roads: [{
      id: 'margalla-pass', points: roadPoints['margalla-pass'].length,
      ...passStats,
    }],
    roadPoints,
    viewpoints: VIEWPOINTS,
    peaks: MARGALLA_PEAKS,
  };
}
