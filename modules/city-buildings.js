/**
 * Grand City Chase — CITY BUILDINGS (Worker A)
 * =====================================================
 * Every building in the city, hand-made, no copied assets.
 * Static geometry only, merged per material via ctx.bucketAdd.
 *
 *   export function buildBuildings(ctx) -> { colliders, counts,
 *     facadeBases, lightWarmShare }
 *
 * colliders: one AABB { minX, maxX, minZ, maxZ } per building
 * (towers, landmarks, bazaar buildings + stalls, beach cafes, the
 * mall box, village houses, safehouse, 4 street shops, plus the
 * gantry / gateway sign poles and the village well). Rotated
 * footprints (village houses, safehouse) return the AABB of the
 * ROTATED footprint (conservative). The coordinator wires these
 * into world.resolveCollision(); player radius 0.45, car 1.0,
 * bike 0.7.
 *
 * FIXES vs the world.js baseline (CITY-PLAN.md §1, §9, §10):
 *  - DARK TOWER: own lighter facade palette — darkest base
 *    #4a4a58, 6 of 10 bases light warm (cream/sand/brick), lit
 *    window ratio 0.66 so towers never average to black.
 *  - TREE GAP: tower faces sit at |x| >= 10.2 (centre = 10.2+w/2),
 *    a clear 2 m pavement gap to the street trees at x = +/-8.2.
 *    Same 10.2 rule on the EW avenue faces.
 *  - SPAWN SIGHTLINE (0,-8) -> gantry z=-52 stays clear; no
 *    building on it, no front-row tower on the EW avenue (the
 *    baseline put towers at z=0 ON the EW road).
 *  - BAZAAR: no building on the side street (baseline column at
 *    x=-125 sat on it); stalls in rows on BOTH sides with a clear
 *    walking lane between them.
 *  - VILLAGE: houses aligned to the dirt paths, doors facing the
 *    path, NO house on a path (baseline row gz=-146 sat on the EW
 *    path); real houses — pitched roof with overhang + eave slab,
 *    lit windows front/back/sides with shutters + sills, framed
 *    door + step, porch with posts, chimney + cap, garden bush +
 *    low fences.
 *  - DENSITY (§9): built-up area extended along both avenues —
 *    downtown rows to z +/-80, EW frontage to x +/-76, bazaar to
 *    x -155, mall to x 158, village to z -186, beach cafes at
 *    z=100 — so driving forward there is always city ahead.
 *  - DETAIL (§10): balconies + AC boxes + roof tanks on MORE
 *    towers, ground-floor awnings + readable signs on every
 *    street-facing tower, cafe tables, mall planters, gateway
 *    poles under the overhead district signs (no more floating
 *    signs).
 *
 * Own materials are defined ONLY for things no other worker uses
 * (facades, caps, AC/balcony, awnings, stall goods, house door/
 * chimney/porch/shutter/step/fence, beach, mall, shop kiosk/glass/
 * awning). Shared ctx.mats are used everywhere else. Never one
 * material per object.
 */

export function buildBuildings(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, place, boxGeo } = ctx;
  const M = ctx.mats;
  const tex = ctx.tex;

  const counts = {
    downtownFront: 0, downtownSecond: 0, landmarks: 0, ewFrontage: 0,
    bazaarBuildings: 0, stalls: 0, beachCafes: 0, mall: 0,
    villageHouses: 0, safehouse: 0, streetShops: 0, signs: 0,
    colliders: 0,
  };
  const colliders = [];
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
    counts.colliders = colliders.length;
  }
  // AABB of a w x d rectangle centred (cx, cz) rotated by ry.
  function rotAABB(cx, cz, w, d, ry) {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const hx = (c * w + s * d) / 2, hz = (s * w + c * d) / 2;
    addCollider(cx - hx, cx + hx, cz - hz, cz + hz);
  }
  function mySign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    counts.signs++;
  }

  /* ---------- Own materials (buildings only) ---------- */
  // Facade palette, lightest -> darkest. Darkest base #4a4a58 (the
  // §9 limit); 6 of 10 are light warm (cream / sand / brick) so at
  // least half the towers read light warm in daylight. litRatio
  // 0.66 -> dark-window share only ~0.26 (was ~0.50), so towers
  // do not average to black at distance. 256x512 texture kept
  // crisp; hero landmarks use the same texture at full size.
  const FACADE_BASES = [
    '#e8dcc0', '#d9c49a', '#c8a878', '#d9b48a', '#b5765a', '#a86a4a',
    '#7a8a9a', '#6a7a8a', '#5a5a6a', '#4a4a58',
  ];
  const LIGHT_WARM = 6; // first 6 bases are light warm
  const facadeMats = FACADE_BASES.map((base) => {
    const t = tex.facadeTexture(base, 0.66);
    return new T.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: 0xffffff,
      emissiveIntensity: 0.85, roughness: 0.85,
    });
  });
  let facadeIdx = 0;
  function nextFacade() {
    // Step 3 mod 10 cycles evenly through all 10 bases (gcd 3,10 = 1),
    // so over the whole city 60% of towers are light warm.
    const m = facadeMats[(facadeIdx * 3) % facadeMats.length];
    facadeIdx++;
    return m;
  }

  const capMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9 });
  const acMat = new T.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.8 });
  const balcMat = new T.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.9 });
  const awningPinkMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ff2d95', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });
  const awningGoldMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ffd27a', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });
  const stallCounterMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  const stallGoodsMats = [0xff5b6e, 0x7dff5e, 0xffa94d, 0x00e5ff, 0xc77dff].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const houseDoorMat = new T.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.9 });
  const houseChimneyMat = new T.MeshStandardMaterial({ color: 0x7a4a3a, roughness: 0.95 });
  const housePorchMat = new T.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 });
  const houseShutterMat = new T.MeshStandardMaterial({ color: 0x2c4a2c, roughness: 0.9 });
  const houseStepMat = new T.MeshStandardMaterial({ color: 0x77777f, roughness: 0.95 });
  const fenceMat = new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 });
  const beachMat = new T.MeshStandardMaterial({ color: 0xe8ddc8, roughness: 0.9 });
  const mallMat = new T.MeshStandardMaterial({ color: 0x3a4058, roughness: 0.4, metalness: 0.4 });
  const mallGlassMat = new T.MeshStandardMaterial({
    map: tex.glassTexture(), roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5,
  });
  const mallDoorMat = new T.MeshStandardMaterial({ color: 0x0e2233, roughness: 0.05, metalness: 0.9 });
  const mallCanopyMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.7 });
  const mallServiceMat = new T.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.8 });
  const shopKioskMat = new T.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.85 });
  const shopGlassMat = new T.MeshStandardMaterial({
    map: tex.glassTexture(), roughness: 0.08, metalness: 0.85,
  });
  const shopAwningMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ff2d95', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });

  /* ---------- Shared local geometries ---------- */
  const winGeo = new T.PlaneGeometry(0.9, 0.9);
  const doorGeo = new T.PlaneGeometry(1.1, 2);
  const bushGeo = new T.IcosahedronGeometry(0.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket (same as baseline).
  const postGeo = new T.CylinderGeometry(0.09, 0.09, 2.2, 6);
  const stallPostGeo = new T.CylinderGeometry(0.05, 0.05, 2.4, 6);
  const tankGeo = new T.CylinderGeometry(0.9, 0.9, 1.6, 8);
  const tableTopGeo = new T.CylinderGeometry(0.7, 0.7, 0.08, 10);
  const tablePostGeo = new T.CylinderGeometry(0.06, 0.06, 0.75, 6);
  const gantryPoleGeo = new T.CylinderGeometry(0.18, 0.18, 7.5, 8);
  const mallColGeo = new T.CylinderGeometry(0.25, 0.25, 5.2, 8);
  const wellCurbGeo = new T.CylinderGeometry(1.1, 1.1, 1.0, 8);
  const wellRoofGeo = new T.ConeGeometry(1.7, 1.0, 4);
  const shopFrontGeo = new T.PlaneGeometry(3, 1.8);
  const shopAwningGeo = new T.PlaneGeometry(2.8, 1.2);

  // Deterministic varied heights: neighbours never share a height.
  const SEQ = [0.92, 0.45, 0.78, 0.32, 1.0, 0.58, 0.85, 0.4, 0.95, 0.5, 0.8, 0.3];
  function variedHeight(i, min, max) {
    return min + SEQ[((i % SEQ.length) + SEQ.length) % SEQ.length] * (max - min);
  }
  // Height band by distance from the centre: tall in the middle,
  // lower further out so the city reads as continuing, not ending.
  function bandHeights(absPos, tall, mid, low) {
    return absPos <= 32 ? tall : absPos <= 64 ? mid : low;
  }

  const shopSigns = [
    { t: 'MART', c: '#ff2d95' }, { t: 'CAFE', c: '#00e5ff' },
    { t: 'HOTEL', c: '#ffd27a' }, { t: '24 HRS', c: '#00e5ff' },
    { t: 'BAR', c: '#ff2d95' }, { t: 'SHOP', c: '#ffd27a' },
    { t: 'PIZZA', c: '#ff2d95' }, { t: 'CLUB', c: '#00e5ff' },
  ];
  let shopSignIdx = 0;
  function nextShopSign() { return shopSigns[shopSignIdx++ % shopSigns.length]; }

  /* ---------- Generic tower / shop building ----------
     face: '-x' | '+x' | '-z' | '+z' — the street face (sign +
     awning + balconies + AC boxes all go on it). */
  function addBuilding(x, z, w, h, d, mat, opts = {}) {
    bucketAdd(mat, boxGeo, xform(x, h / 2, z, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    // Parapet cap on EVERY building (breaks the rocket silhouette).
    bucketAdd(capMat, boxGeo, xform(x, h + 0.25, z, 0, w + 0.6, 0.5, d + 0.6),
      { castShadow: true });
    const face = opts.face || (x > 0 ? '-x' : '+x');
    const fx = face === '-x' ? x - w / 2 : face === '+x' ? x + w / 2 : x;
    const fz = face === '-z' ? z - d / 2 : face === '+z' ? z + d / 2 : z;
    const alongX = face === '-x' || face === '+x';
    if (opts.awning) {
      // Sloping awning slab over the ground-floor shopfront.
      const awnMat = opts.awningMat || (Math.abs(x + z) % 2 < 1 ? awningPinkMat : awningGoldMat);
      const ax = alongX ? fx + (face === '-x' ? -0.7 : 0.7) : fx;
      const az = alongX ? fz : fz + (face === '-z' ? -0.7 : 0.7);
      bucketAdd(awnMat, boxGeo,
        xform(ax, 3.2, az, 0,
          alongX ? 1.4 : Math.min(w, d) * 0.7, 0.18,
          alongX ? Math.min(w, d) * 0.7 : 1.4,
          alongX ? 0 : (face === '-z' ? 0.22 : -0.22),
          alongX ? (face === '-x' ? 0.22 : -0.22) : 0),
        { castShadow: true });
    }
    if (opts.sign) {
      const sx = face === '-x' ? fx - 0.15 : face === '+x' ? fx + 0.15 : x;
      const sz = face === '-z' ? fz - 0.15 : face === '+z' ? fz + 0.15 : z;
      const rotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2
        : face === '-z' ? Math.PI : 0;
      mySign(opts.sign.text, opts.sign.color, sx, opts.sign.y || 4.8, sz,
        rotY, opts.sign.w || 3.4, opts.sign.sub || '');
    }
    if (opts.balconies && h >= 12) {
      // Balcony slab + railing on the street face, every ~9 m up.
      for (let by = 8; by < h - 4; by += 9) {
        const bx = alongX ? fx + (face === '-x' ? -0.5 : 0.5) : fx;
        const bz = alongX ? fz : fz + (face === '-z' ? -0.5 : 0.5);
        bucketAdd(balcMat, boxGeo,
          xform(bx, by, bz, 0, alongX ? 1.0 : 3.6, 0.25, alongX ? 3.6 : 1.0),
          { castShadow: true });
        bucketAdd(balcMat, boxGeo,
          xform(bx + (alongX ? (face === '-x' ? -0.95 : 0.95) : 0), by + 0.45,
            bz + (alongX ? 0 : (face === '-z' ? -0.95 : 0.95)), 0,
            alongX ? 0.08 : 3.6, 0.7, alongX ? 3.6 : 0.08));
      }
    }
    if (opts.ac) {
      // AC boxes on the street face (1-2) + on the roof.
      const ay = h * 0.45;
      const ax = alongX ? fx + (face === '-x' ? -0.35 : 0.35) : fx - w / 4;
      const az = alongX ? fz - d / 4 : fz + (face === '-z' ? -0.35 : 0.35);
      bucketAdd(acMat, boxGeo, xform(ax, ay, az, 0, 0.9, 0.7, 0.5),
        { castShadow: true });
      if (h >= 14) {
        bucketAdd(acMat, boxGeo,
          xform(x - w / 4, h + 1, z - d / 4, 0, 1.6, 1, 1.2), { castShadow: true });
        bucketAdd(acMat, boxGeo,
          xform(x + w / 4, h + 1, z + d / 4, 0, 1.6, 1, 1.2), { castShadow: true });
      }
      if (h >= 20) {
        // Rooftop water tank — roof clutter so tall towers read built.
        bucketAdd(acMat, tankGeo, xform(x + w / 4, h + 1.3, z - d / 4),
          { castShadow: true });
      }
    }
    if (opts.collider !== false) addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    return { fx, fz, face };
  }

  /* ================= DOWNTOWN ================= */
  // Front rows along the NS avenue. Faces at |x| >= 10.2 (centre =
  // 10.2 + w/2) — the 2 m pavement gap to the trees at x = +/-8.2.
  // z grid skips 0 (the EW avenue) and the landmark corners, so no
  // tower ever sits on a road. Rows run to z +/-80; beach cafes
  // (z=100) and village houses (z<=-106) carry the view beyond.
  const ROW_Z = [16, 32, 48, 64, 80];
  let towerIdx = 0;
  for (const zAbs of ROW_Z) {
    for (const zs of [-1, 1]) {
      const z = zs * zAbs;
      for (const side of [-1, 1]) {
        // Landmark corners: GRAND (-24,-24) and CITY (24,24).
        if (side === -1 && zAbs <= 32 && zs === -1) continue;
        if (side === 1 && zAbs <= 32 && zs === 1) continue;
        const w = 9 + (towerIdx % 4);
        // West towers at z=64/80 sit next to the frozen safehouse
        // (-12,72): shallow depth (7 m) leaves a clear gap to its
        // walls and roof overhang instead of touching them.
        const d = (side === -1 && zs === 1 && (zAbs === 64 || zAbs === 80))
          ? 7 : 9 + ((towerIdx * 5) % 3);
        const band = bandHeights(zAbs, [9, 20], [7, 16], [5, 13]);
        const h = variedHeight(towerIdx, band[0], band[1]);
        const shop = nextShopSign();
        addBuilding(side * (10.2 + w / 2), z, w, h, d, nextFacade(), {
          face: side > 0 ? '-x' : '+x',
          awning: true,
          balconies: true,
          ac: true,
          sign: towerIdx % 2 === 0
            ? { text: shop.t, color: shop.c, y: 4.8 } : null,
        });
        counts.downtownFront++;
        towerIdx++;
      }
    }
  }
  // Second row of taller towers behind the frontage (x = +/-30,
  // clear of the front row and of the landmarks).
  for (const zAbs of ROW_Z) {
    for (const zs of [-1, 1]) {
      const z = zs * zAbs;
      for (const side of [-1, 1]) {
        if (side === -1 && zAbs <= 32 && zs === -1) continue;
        if (side === 1 && zAbs <= 32 && zs === 1) continue;
        const w = 10 + (towerIdx % 3);
        const d = 9 + ((towerIdx * 7) % 3);
        const band = bandHeights(zAbs, [14, 28], [10, 20], [7, 14]);
        const h = variedHeight(towerIdx, band[0], band[1]);
        addBuilding(side * 30, z, w, h, d, nextFacade(), {
          face: side > 0 ? '-x' : '+x', balconies: true, ac: true,
        });
        counts.downtownSecond++;
        towerIdx++;
      }
    }
  }
  // Landmark towers (kept from the baseline, same spots/sizes).
  addBuilding(-24, -24, 16, 32, 16, facadeMats[1], {
    face: '+x', balconies: true, ac: true,
    sign: { text: 'GRAND', color: '#ffd27a', y: 12, w: 5 },
  });
  addBuilding(24, 24, 14, 28, 14, facadeMats[2], {
    face: '-x', balconies: true, ac: true,
    sign: { text: 'CITY', color: '#00e5ff', y: 10, w: 4 },
  });
  counts.landmarks = 2;

  // "GRAND CITY" gantry across the road at z = -52 (as in Test 1).
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(s * 5.6, 3.75, -52),
      { castShadow: true });
    addCollider(s * 5.6 - 0.3, s * 5.6 + 0.3, -52.3, -51.7);
  }
  mySign('GRAND CITY', '#ffd27a', 0, 6.6, -52, 0, 11);

  /* ----- EW avenue frontage (downtown -> bazaar / mall) ----- */
  // Low shops lining the EW avenue, faces at |z| >= 10.2. x starts
  // at +/-44 so they never touch the downtown second row (x +/-30)
  // or the bazaar buildings (x -95) / mall box (x 102).
  const EW_X = [44, 60, 76];
  let ewIdx = 0;
  for (const xAbs of EW_X) {
    for (const xs of [-1, 1]) {
      const x = xs * xAbs;
      for (const zs of [-1, 1]) {
        const w = 9 + (ewIdx % 4);
        const d = 9 + ((ewIdx * 5) % 3);
        const z = zs * (10.2 + d / 2);
        const h = variedHeight(ewIdx, 5, xAbs >= 76 ? 9 : 13);
        const shop = nextShopSign();
        addBuilding(x, z, w, h, d, nextFacade(), {
          face: zs > 0 ? '-z' : '+z', awning: true, ac: true,
          sign: ewIdx % 2 === 0 ? { text: shop.t, color: shop.c, y: 4.2 } : null,
        });
        counts.ewFrontage++;
        ewIdx++;
      }
    }
  }

  /* ================= BAZAAR ================= */
  const bazaarSigns = [
    { t: 'BAZAAR', c: '#ffd27a' }, { t: 'SPICES', c: '#ff2d95' },
    { t: 'CLOTH', c: '#00e5ff' }, { t: 'TEA', c: '#ffd27a' },
    { t: 'FRUIT', c: '#ff2d95' }, { t: 'GOLD', c: '#ffd27a' },
  ];
  let bazaarSignIdx = 0;
  // Columns skip x=-125 (the side street) and rows skip |gz|<10
  // (the EW avenue). Faces at |z| >= 10.2 on the avenue side.
  for (const gx of [-155, -140, -110, -95]) {
    for (const gz of [-32, -16, 16, 32]) {
      const w = 10 + (bazaarSignIdx % 3);
      const d = 9 + ((bazaarSignIdx * 5) % 3);
      const h = variedHeight(bazaarSignIdx, 5, 9);
      const s = bazaarSigns[bazaarSignIdx % bazaarSigns.length];
      addBuilding(gx + ctx.rand(-1, 1), gz + ctx.rand(-1, 1), w, h, d,
        nextFacade(), {
          face: gx > -125 ? '-x' : '+x', awning: true, ac: true,
          sign: bazaarSignIdx % 3 !== 2
            ? { text: s.t, color: s.c, y: 3.6, w: 3.0 } : null,
        });
      counts.bazaarBuildings++;
      bazaarSignIdx++;
    }
  }
  // Market stalls: rows on BOTH sides of the bazaar side street
  // (x=-125), a clear ~11 m walking lane between them. No stall on
  // the EW avenue (|z|<10) or on the side-street road (|x+125|<4).
  // z rows sit in the gaps between bazaar building rows (-32/-16/
  // +16/+32) and clear of the EW avenue, so no stall touches a wall.
  const stallZ = [-40, -24, -10, 10, 24, 40];
  let stallIdx = 0;
  for (const sx of [-132, -118]) {
    for (const sz of stallZ) {
      const awnMat = stallIdx % 2 ? awningPinkMat : awningGoldMat;
      bucketAdd(stallCounterMat, boxGeo, xform(sx, 0.5, sz, 0, 3, 1, 1.6),
        { castShadow: true });
      // Sloping striped awning.
      bucketAdd(awnMat, boxGeo, xform(sx, 2.4, sz, 0, 3.4, 0.15, 2.0, 0.25, 0),
        { castShadow: true });
      for (let p = 0; p < 4; p++) {
        bucketAdd(M.poleMat, stallPostGeo,
          xform(sx + (p % 2 ? 1.5 : -1.5), 1.2, sz + (p < 2 ? 0.8 : -0.8)));
      }
      // Goods piled visibly on the counter (fruit / cloth / spice).
      for (let k = 0; k < 3; k++) {
        bucketAdd(stallGoodsMats[(stallIdx + k) % stallGoodsMats.length],
          boxGeo, xform(sx + (-0.9 + k * 0.9), 1.25, sz, 0, 0.7, 0.5, 0.6));
      }
      // A sack of goods beside the counter + a hanging basket.
      bucketAdd(stallGoodsMats[(stallIdx + 3) % stallGoodsMats.length],
        boxGeo, xform(sx + 1.9, 0.35, sz + 0.9, 0, 0.7, 0.7, 0.7),
        { castShadow: true });
      addCollider(sx - 1.7, sx + 1.7, sz - 1.0, sz + 1.0);
      counts.stalls++;
      stallIdx++;
    }
  }
  // Overhead BAZAAR gateway sign across the side street, on poles
  // (not floating): poles clear of the road on both sides.
  for (const px of [-130.6, -119.4]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, -9.5), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, -9.8, -9.2);
  }
  mySign('BAZAAR', '#ffd27a', -125, 7.5, -9.5, 0, 8);

  /* ================= BEACH ================= */
  const beachSigns = [
    { t: 'BEACH', c: '#00e5ff' }, { t: 'SURF', c: '#ff2d95' },
    { t: 'JUICE', c: '#ffd27a' }, { t: 'CAFE', c: '#00e5ff' },
  ];
  for (let i = 0; i < 4; i++) {
    const bx = -45 + i * 30;
    const s = beachSigns[i];
    const w = 12 + (i % 2) * 3;
    const h = 5 + (i % 3);
    // Open front to the boardwalk: glass + awning + tables.
    addBuilding(bx, 100, w, h, 10, beachMat, {
      face: '+z', awning: true, awningMat: shopAwningMat,
      sign: { text: s.t, color: s.c, y: 4.2, w: 3.2 },
    });
    bucketAdd(shopGlassMat, shopFrontGeo, xform(bx, 1.4, 105.15, 0));
    // Cafe table + chairs on the boardwalk side.
    bucketAdd(stallCounterMat, tableTopGeo, xform(bx - 2, 0.75, 107.5),
      { castShadow: true });
    bucketAdd(stallCounterMat, tablePostGeo, xform(bx - 2, 0.38, 107.5));
    for (const cs of [-1, 1]) {
      bucketAdd(stallCounterMat, boxGeo,
        xform(bx - 2 + cs * 1.1, 0.22, 107.5, 0, 0.45, 0.45, 0.45));
    }
    counts.beachCafes++;
  }
  // Overhead BEACH gateway sign across the NS avenue, on poles.
  for (const px of [-5.6, 5.6]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, 108), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, 107.7, 108.3);
  }
  mySign('BEACH', '#00e5ff', 0, 8, 108, 0, 8);

  /* ================= SHOPPING MALL ================= */
  bucketAdd(mallMat, boxGeo, xform(130, 7, -30, 0, 56, 14, 30),
    { castShadow: true, receiveShadow: true });
  addCollider(102, 158, -45, -15);
  counts.mall = 1;
  // Glass curtain wall + gold window strip above it.
  bucketAdd(mallGlassMat, new T.PlaneGeometry(50, 9), xform(130, 6, -14.8));
  bucketAdd(M.warmWindowMat, new T.PlaneGeometry(50, 2), xform(130, 11.5, -14.8));
  // Main entrance: double glass doors + canopy slab + 2 columns.
  bucketAdd(mallDoorMat, new T.PlaneGeometry(5, 4.5), xform(130, 2.4, -14.75));
  bucketAdd(mallCanopyMat, boxGeo, xform(130, 5.2, -13.6, 0, 9, 0.4, 3),
    { castShadow: true });
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, mallColGeo, xform(130 + s * 4, 2.6, -12.6),
      { castShadow: true });
  }
  // Huge front sign readable from the EW avenue + back sign over the
  // mall link road, carried on poles (not floating).
  mySign('SHOPPING MALL', '#00e5ff', 130, 15.5, -14.6, 0, 12, 'OPEN 24 HRS');
  for (const px of [124.5, 135.5]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, 9.5), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, 9.2, 9.8);
  }
  mySign('SHOPPING MALL', '#ffd27a', 130, 7.5, 9.5, Math.PI, 8);
  // Side service door + loading bay slab on the west face.
  bucketAdd(mallServiceMat, new T.PlaneGeometry(3, 3.5),
    xform(101.8, 1.8, -30, -Math.PI / 2));
  bucketAdd(M.curbMat, boxGeo, xform(100, 0.15, -30, 0, 6, 0.3, 8));
  // Planters (concrete box + shrub) along the whole front.
  const shrubGeo = new T.IcosahedronGeometry(0.9, 0); // icosahedron only
  for (const px of [100, 108, 122, 138, 152]) {
    bucketAdd(M.curbMat, boxGeo, xform(px, 0.35, -11.5, 0, 2.2, 0.7, 1.2),
      { castShadow: true });
    bucketAdd(M.treeLeafMat, shrubGeo, xform(px, 1.2, -11.5, 0, 1, 0.75, 1),
      { castShadow: true });
  }

  /* ================= VILLAGE ================= */
  // Real houses: pitched pyramid roof WITH overhang + eave slab,
  // lit windows front/back/sides with shutters + sills, framed
  // door + step, porch slab + roof + posts, chimney + cap, garden
  // bush + low fences with a gap at the door walkway.
  function addHouse(x, z, rotY, idx) {
    const gry = rotY;
    const w = 6 + (idx % 3);
    const d = 6 + ((idx + 1) % 3);
    const h = 3.4 + (idx % 4) * 0.3;
    const roofH = 1.8 + (idx % 3) * 0.4;
    bucketAdd(ctx.pick(M.houseWallMats), boxGeo,
      place(x, z, gry, 1, 0, h / 2, 0, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    // Pitched roof (4-sided pyramid) overhanging the walls + eave slab.
    bucketAdd(M.roofMat, new T.ConeGeometry((w + 0.8) * 0.72, roofH, 4),
      place(x, z, gry, 1, 0, h + roofH / 2, 0, Math.PI / 4, 1, 1, (d + 0.8) / (w + 0.8)),
      { castShadow: true });
    bucketAdd(M.roofMat, boxGeo,
      place(x, z, gry, 1, 0, h + 0.05, 0, 0, w + 0.9, 0.18, d + 0.9),
      { castShadow: true });
    // Lit windows: front (with shutters + sills), back, and one each side.
    for (const wx of [-1.2, 1.2]) {
      bucketAdd(M.warmWindowMat, winGeo, place(x, z, gry, 1, wx, 1.8, d / 2 + 0.02));
      bucketAdd(M.warmWindowMat, winGeo, place(x, z, gry, 1, wx, 1.8, -d / 2 - 0.02, Math.PI));
      for (const s of [-1, 1]) {
        bucketAdd(houseShutterMat, boxGeo,
          place(x, z, gry, 1, wx + s * 0.62, 1.8, d / 2 + 0.03, 0, 0.28, 1.0, 0.06));
      }
      bucketAdd(houseStepMat, boxGeo,
        place(x, z, gry, 1, wx, 1.25, d / 2 + 0.05, 0, 1.1, 0.12, 0.1));
    }
    for (const s of [-1, 1]) {
      bucketAdd(M.warmWindowMat, winGeo,
        place(x, z, gry, 1, s * (w / 2 + 0.02), 1.8, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
    // Real door: framed (posts + lintel) with a step.
    bucketAdd(houseDoorMat, doorGeo, place(x, z, gry, 1, 0, 1, d / 2 + 0.02));
    for (const s of [-1, 1]) {
      bucketAdd(housePorchMat, boxGeo,
        place(x, z, gry, 1, s * 0.65, 1.1, d / 2 + 0.04, 0, 0.15, 2.2, 0.12));
    }
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, gry, 1, 0, 2.15, d / 2 + 0.04, 0, 1.45, 0.18, 0.12));
    bucketAdd(houseStepMat, boxGeo,
      place(x, z, gry, 1, 0, 0.09, d / 2 + 1.45, 0, 1.6, 0.18, 0.5));
    // Chimney + cap, clear of the roof peak.
    bucketAdd(houseChimneyMat, boxGeo,
      place(x, z, gry, 1, w / 4, h + 1.6, -d / 5, 0, 0.7, 1.6, 0.7),
      { castShadow: true });
    bucketAdd(houseChimneyMat, boxGeo,
      place(x, z, gry, 1, w / 4, h + 2.45, -d / 5, 0, 0.9, 0.15, 0.9));
    // Porch: slab + roof + posts.
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, gry, 1, 0, 0.09, d / 2 + 0.7, 0, 2.6, 0.18, 1.4),
      { castShadow: true, receiveShadow: true });
    bucketAdd(M.roofMat, boxGeo,
      place(x, z, gry, 1, 0, 2.3, d / 2 + 0.7, 0, 2.8, 0.15, 1.6),
      { castShadow: true });
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, postGeo, place(x, z, gry, 1, s * 1.1, 1.1, d / 2 + 1.2),
        { castShadow: true });
    }
    // Garden bush + low fences (gap at the door walkway).
    bucketAdd(M.treeLeafMat, bushGeo,
      place(x, z, gry, 1, -w / 2 - 0.6, 0.6, d / 2 - 1, 0, 1, 0.8, 1),
      { castShadow: true });
    bucketAdd(M.treeLeafMat, bushGeo,
      place(x, z, gry, 1, w / 2 + 0.5, 0.55, -d / 2 + 1, 0, 0.8, 0.65, 0.8),
      { castShadow: true });
    // Front fence just beyond the porch (d/2+1.6): for the north
    // row (gz=-154) that keeps it clear of the EW path (z -148..-142).
    const fz = d / 2 + 1.6;
    const fw = w / 2 + 0.8;
    for (const s of [-1, 1]) {
      // Front fence segments, either side of the door walkway.
      bucketAdd(fenceMat, boxGeo,
        place(x, z, gry, 1, s * (1.0 + (fw - 1.0) / 2), 0.45, fz, 0, fw - 1.0, 0.9, 0.12));
      // Side fence run, meeting the front fence at the corner.
      bucketAdd(fenceMat, boxGeo,
        place(x, z, gry, 1, s * fw, 0.45, 0, 0, 0.12, 0.9, d + 3.2));
    }
    rotAABB(x, z, w, d, gry);
    return { w, d, h };
  }

  // Houses aligned to the dirt paths, doors facing the path.
  // Rows skip gz=-146 (that row sat ON the EW path z -148..-142)
  // and columns skip |gx|<11 (the NS path x +/-4). No jitter on
  // the path-facing axes — alignment is the point.
  const HOUSE_COLS = [-48, -32, -16, 16, 32, 48];
  const HOUSE_ROWS = [-186, -170, -154, -126, -112];
  // Rows -126/-112 (moved by coordinator, Step D): the -106 row's south
  // wall sat at z=-102, 2 m INSIDE B's ring road (surface z -104..-96).
  // -112 clears the road by 4 m; -126 keeps the 14 m row gap clean
  // (no fence overlap with the -112 row).
  let houseIdx = 0;
  for (let ri = 0; ri < HOUSE_ROWS.length; ri++) {
    for (let ci = 0; ci < HOUSE_COLS.length; ci++) {
      if ((ci + ri) % 5 === 0) continue; // gaps = yards / gardens
      // North of the EW path: door faces south (+z, ry=0).
      // South of it: door faces north (ry=PI).
      const ry = HOUSE_ROWS[ri] < -145 ? 0 : Math.PI;
      addHouse(HOUSE_COLS[ci], HOUSE_ROWS[ri], ry, houseIdx);
      counts.villageHouses++;
      houseIdx++;
    }
  }
  // Village square: well + bench near (0,-145), OFF both paths
  // (well at (7,-153) — clear of the NS avenue/path edge at x=5 —
  // bench at (-7,-137)).
  bucketAdd(M.curbMat, wellCurbGeo, xform(7, 0.5, -153), { castShadow: true });
  bucketAdd(M.roofMat, wellRoofGeo, xform(7, 3.1, -153, Math.PI / 4), { castShadow: true });
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, postGeo, place(7, -153, 0, 1, s * 0.9, 1.4, 0),
      { castShadow: true });
  }
  addCollider(5.9, 8.1, -154.1, -151.9);
  (function addBench(x, z, rotY) {
    bucketAdd(housePorchMat, boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5),
      { castShadow: true });
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0));
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
    }
  })(-7, -137, Math.PI / 2);
  // Overhead VILLAGE gateway sign across the NS avenue, on poles.
  for (const px of [-5.6, 5.6]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, -104), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, -104.3, -103.7);
  }
  mySign('VILLAGE', '#ffd27a', 0, 7.5, -104, 0, 8);

  // SAFEHOUSE — the player's home at (-12, 72), door facing the
  // road (ry = PI/2, door local +z -> world +x toward the avenue),
  // gold sign + porch light so it reads as home.
  const sh = addHouse(-12, 72, Math.PI / 2, 99);
  counts.safehouse = 1;
  mySign('SAFEHOUSE', '#ffd27a', -12 + sh.d / 2 + 0.35, 3.4, 72, Math.PI / 2, 3.4);
  // Porch light: warm glow box above the door (east face).
  bucketAdd(M.warmWindowMat, boxGeo,
    place(-12, 72, Math.PI / 2, 1, 0, 2.6, sh.d / 2 + 0.1, 0, 0.3, 0.4, 0.12));

  /* ================= 4 STREET SHOPS ================= */
  // Kiosks in the gaps between front-row towers (z=72 / 88, clear
  // of tower faces at 69 / 75 / 85), faces 1 m clear of the trees.
  const shopDefs = [
    { x: 10.5, z: 72, face: '-x', text: 'BAKERY', color: '#ffd27a', sub: 'FRESH BREAD' },
    { x: -10.5, z: -72, face: '+x', text: 'PHARMACY', color: '#00e5ff', sub: 'OPEN 24 HRS' },
    { x: 10.5, z: -88, face: '-x', text: 'MOBILE SHOP', color: '#ff2d95', sub: 'REPAIR' },
    { x: -10.5, z: 88, face: '+x', text: 'JUICE BAR', color: '#21e04c', sub: 'FRESH JUICE' },
  ];
  for (const s of shopDefs) {
    const fx = s.face === '-x' ? -1.28 : 1.28;
    const fry = s.face === '-x' ? -Math.PI / 2 : Math.PI / 2;
    bucketAdd(shopKioskMat, boxGeo, xform(s.x, 1.5, s.z, 0, 2.5, 3, 3.5),
      { castShadow: true, receiveShadow: true });
    bucketAdd(shopGlassMat, shopFrontGeo, xform(s.x + fx, 1.4, s.z, fry));
    bucketAdd(shopAwningMat, shopAwningGeo,
      xform(s.x + (s.face === '-x' ? -1.4 : 1.4), 3.1, s.z, 0, 1, 1, 1, -Math.PI / 2 + 0.3, 0));
    const sx = s.face === '-x' ? s.x - 1.45 : s.x + 1.45;
    mySign(s.text, s.color, sx, 3.9, s.z, fry, 3.2, s.sub);
    addCollider(s.x - 1.25, s.x + 1.25, s.z - 1.75, s.z + 1.75);
    counts.streetShops++;
  }

  return {
    colliders,
    counts,
    facadeBases: FACADE_BASES,
    facadeMats, // Step A integration: world.js drives these with day/night
    lightWarmShare: LIGHT_WARM / FACADE_BASES.length,
  };
}
