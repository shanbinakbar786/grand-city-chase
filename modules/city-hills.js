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
