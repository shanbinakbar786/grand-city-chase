/**
 * Grand City Chase — TERRAIN + EVERYDAY SHOPS (Worker W8, Round 12)
 * ==================================================================
 * Sea/beach extension ("GRAND BEACH") + climbable mountains
 * ("GRAND PEAK" massif) + a 4-shop row on the EW avenue
 * (GRAND BAKERY / WATER / TEA SHOP / GROCERY) + animation for
 * everything built here (waves, palms, flags, smoke, pump, boats).
 *
 *   export function buildTerrain(ctx) -> {
 *     colliders, tris, meshes, facadeMats, terrain, terrainHeight, update }
 *   export function terrainHeight(x, z) -> metres above y=0 (0 outside
 *     the mountain massif; pure + deterministic, no THREE, no rand)
 *   export function computeTrailPoints() -> spiral trail waypoints
 *   export const MOUNTAIN_PEAKS / SHOP_NPC_SPOTS / BEACH_NPC_SPOTS /
 *     MOUNTAIN_NPC_SPOTS
 *
 * SITES (verified empty in code before building; harness re-checks
 * against every existing collider):
 *   SEA: extension water x 230..290 / -290..-230, z 165..225 — stops
 *     short of the east/west ring roads (x ±295..305), which cross the
 *     water band on dry ground. Existing central water (x ±230) and the
 *     bridge corridor |x|<6 are UNTOUCHED.
 *   SAND: extension pads x 100..290 / -290..-100, z 100..165 (no
 *     seawall here — the player can walk right to the water at z 165).
 *   MOUNTAINS: massif x 312..425, z -290..-227 — 21 m east of the
 *     cricket east wall (x 291), 5 m south of the north ring road
 *     (z -295), 4 m east of the ring-road sidewalk (x 308).
 *   SHOPS: EW avenue south side, x 176..252, z 12..28 — clear of the
 *     avenue trees/lamps (stop at x 200), parked cars (stop at x 84
 *     east, mall lot ends x 150) and Port (x 300).
 *
 * NAMES: a small BAKERY street shop already exists at (10.5,72) with a
 * buy zone, and a PHARMACY at (-10.5,-88) — so the new full-size
 * bakery is "GRAND BAKERY" (distinct label + door), and the extra
 * shops are WATER / TEA SHOP / GROCERY (no clashes anywhere).
 *
 * CLIMBING: the player/vehicles sit at y=0 in this engine (no
 * groundHeight API exists). terrainHeight() is the analytic ground
 * truth — the mountain mesh is displaced from the SAME function, so
 * geometry and height agree exactly. The groundHeight hook that lifts
 * the player/car onto it lives in PATCH SPEC 3 (r12-w8-notes.md):
 * world.js exposes terrainHeight, characters.js adds it to the
 * player y, index.html passes it, vehicles.js adds it to cars.
 * Until that patch lands the mountain is visual + the trail is
 * visual. Slope colliders are deliberately ABSENT (a slope collider
 * would block the climb once the hook exists); boulders, trees, deck
 * posts and signs do have colliders.
 *
 * ANIMATION: buildTerrain returns update(dt, elapsed), wired into
 * world.update() by PATCH SPEC 1. All animated parts are separate
 * meshes in ctx.group (never bucketed — buckets are merged/static).
 */

// ---- Analytic terrain (pure) ----
export const MOUNTAIN_PEAKS = [
  { x: 370, z: -195, h: 28, r: 55, name: 'GRAND PEAK' }, // main summit
  { x: 340, z: -262, h: 22, r: 28, name: 'SUMMIT 2' },
  { x: 398, z: -258, h: 18, r: 26, name: 'SUMMIT 3' },
];
export function terrainHeight(x, z) {
  let h = 0;
  for (const p of MOUNTAIN_PEAKS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) {
      const t = d / p.r;
      h += p.h * (Math.cos(Math.PI * t) + 1) / 2;
    }
  }
  return h;
}

// Spiral trail: trailhead (312,-195) -> summit (370,-195). Fixed ~12 m
// chords so the grade stays gentle (~6%) even as the radius shrinks;
// radius falls 0.9 m per step, ~51 steps, ~0.65 km. The trail crosses
// SUMMIT 2's northern shoulder, so the height profile has one small
// dip (<= ~2 m) after the shoulder — the overall climb is 0 -> 28 m.
export function computeTrailPoints() {
  const pts = [{ x: 312, z: -195 }];
  let ang = Math.PI, r = 52;
  while (r > 6) {
    ang += 12 / r;
    r -= 0.9;
    pts.push({ x: 370 + Math.cos(ang) * r, z: -195 + Math.sin(ang) * r });
  }
  pts.push({ x: 370, z: -195 });
  return pts;
}
export const TRAIL_POINTS = computeTrailPoints();

import { placeFurniture } from './city-furniture.js'; // ROUND 13 (W29 Phase 1): real Mint palms

export function buildTerrain(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo, group } = ctx;
  // ROUND 14 (W6): place() is new here (lounger local parts) — the live
  // world ctx provides it, but older stub ctxes (W30/W12 harnesses) do
  // not, so fall back to the same math world.js uses instead of throwing.
  const place = ctx.place || function (gx, gz, gry, gs, lx, ly, lz, lry = 0, sx = 1, sy = 1, sz = 1, lrx = 0, lrz = 0) {
    const g = new T.Matrix4().compose(
      new T.Vector3(gx, 0, gz),
      new T.Quaternion().setFromEuler(new T.Euler(0, gry, 0)),
      new T.Vector3(gs, gs, gs));
    const l = new T.Matrix4().compose(
      new T.Vector3(lx, ly, lz),
      new T.Quaternion().setFromEuler(new T.Euler(lrx, lry, lrz)),
      new T.Vector3(sx, sy, sz));
    return g.multiply(l);
  };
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
  function addCol(minX, maxX, minZ, maxZ, extra) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
      ...(extra || {}),
    });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2;
    separateMeshes++;
  }
  // A separate (animated / unique-geometry) mesh in ctx.group.
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }

  /* ---------- Own materials ---------- */
  const sandMat = new T.MeshStandardMaterial({ color: 0xc2a878, roughness: 1 });
  const foamMat = new T.MeshStandardMaterial({
    color: 0xeaf6ff, roughness: 0.4, transparent: true, opacity: 0.6,
    side: T.DoubleSide, // also the volleyball net + boat sails
  });
  const slopeMat = new T.MeshStandardMaterial({
    color: 0x5a7a3a, roughness: 0.95, flatShading: true,
  });
  const rockMat = new T.MeshStandardMaterial({
    color: 0x8a8a86, roughness: 1.0, flatShading: true,
  });
  const snowMat = new T.MeshStandardMaterial({ color: 0xf2f5f7, roughness: 0.9 });
  const trailMat = new T.MeshStandardMaterial({ color: 0x9a7a52, roughness: 1, side: T.DoubleSide });
  const pineMat = new T.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95, flatShading: true });
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const roofMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const tankBlueMat = new T.MeshStandardMaterial({ color: 0x1a5cff, roughness: 0.5, metalness: 0.2 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0xbfe8ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.45,
  });
  const umbrellaRedMat = new T.MeshStandardMaterial({ color: 0xff5b6e, roughness: 0.8 });
  const umbrellaBlueMat = new T.MeshStandardMaterial({ color: 0x00b8d9, roughness: 0.8 });
  const towelMats = [0xffd27a, 0x21e04c, 0xff2d95].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const cakeMats = [0xff6fa5, 0x7a4a21, 0xfff2cc].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const goodsMats = [0xc40000, 0x21e04c, 0xff7a00, 0xffd27a].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const smokeMat = new T.MeshStandardMaterial({
    color: 0xe8e8e8, roughness: 1, transparent: true, opacity: 0.5,
  });

  // Merge indexed geometries with identical attributes (position /
  // normal / uv) into one — used to keep animated palms + boats at
  // 2 meshes each instead of 9 / 3. Local helper, no new dependency.
  function mergeGeos(geos) {
    let vCount = 0, iCount = 0;
    for (const g of geos) { vCount += g.attributes.position.count; iCount += g.index.count; }
    const pos = new Float32Array(vCount * 3);
    const nor = new Float32Array(vCount * 3);
    const uv = new Float32Array(vCount * 2);
    const idx = new Uint32Array(iCount);
    let vo = 0, io = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, vo * 3);
      nor.set(g.attributes.normal.array, vo * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += g.attributes.position.count; io += gi.length;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    out.setIndex(new T.BufferAttribute(idx, 1));
    return out;
  }

  /* ================= SEA + BEACH ("GRAND BEACH") ================= */
  const SAND_Y = 0.05; // top of the new sand pads
  // Sand extension pads (abut the existing x ±100 pad, no overlap).
  add(sandMat, boxGeo, xform(195, 0, 132.5, 0, 190, 0.1, 65), { receiveShadow: true });
  add(sandMat, boxGeo, xform(-195, 0, 132.5, 0, 190, 0.1, 65), { receiveShadow: true });
  // Sea extension water (own texture instances — animated in update()).
  const waterTexE = ctx.tex.waterTexture();
  const waterTexW = ctx.tex.waterTexture();
  function waterMat(tex) {
    return new T.MeshStandardMaterial({
      map: tex, color: 0x2f7fb8, transparent: true, opacity: 0.92,
      roughness: 0.15, metalness: 0.35,
    });
  }
  const waterGeo = new T.PlaneGeometry(60, 60);
  waterGeo.rotateX(-Math.PI / 2);
  // ROUND 15 (W12 — R14 §4-6): keep the two sea materials so the result
  // can expose them (seaWaterMats) for the moon's night-gloss register.
  const seaWaterMatE = waterMat(waterTexE);
  const seaWaterMatW = waterMat(waterTexW);
  separate(waterGeo, seaWaterMatE, 260, 0.06, 195);
  separate(waterGeo, seaWaterMatW, -260, 0.06, 195);
  animFns.push((dt, t) => {
    waterTexE.offset.x = (t * 0.008) % 1; waterTexE.offset.y = (t * 0.005) % 1;
    waterTexW.offset.x = (t * 0.008) % 1; waterTexW.offset.y = (t * 0.005) % 1;
  });
  // The extension sea is solid (same rule as the central sea).
  // ROUND 15 (W12 — R14 §4-18): water:true tags these as flat water, so
  // the plane's air collision (city-plane.js airTopFor) reads top 0
  // instead of the 34 m tower tier — no more invisible wall over the sea.
  addCol(230, 290, 165, 225, { water: true });
  addCol(-290, -230, 165, 225, { water: true });
  // Animated foam strips: shoreline + one wave line further out.
  const foamGeo = new T.PlaneGeometry(60, 1.6);
  foamGeo.rotateX(-Math.PI / 2);
  const foamStrips = [];
  for (const [fx, fz, ph] of [[260, 166.5, 0], [-260, 166.5, 1.6], [260, 180, 3.1], [-260, 178, 4.4]]) {
    const f = separate(foamGeo, foamMat.clone(), fx, 0.09, fz);
    foamStrips.push({ mesh: f, baseX: fx, phase: ph, mat: f.material });
  }
  animFns.push((dt, t) => {
    for (const s of foamStrips) {
      s.mesh.position.x = s.baseX + Math.sin(t * 0.5 + s.phase) * 1.2;
      s.mat.opacity = 0.55 + 0.2 * Math.sin(t * 0.7 + s.phase);
    }
  });
  // Bobbing boats (hull + mast merged, one mesh; sail second mesh) +
  // buoys in the extension sea.
  const boats = [];
  function addBoat(x, z, phase) {
    // REMOVE-FIRST (R34): boxy scenery boat removed — no real boat GLB wired for these spots.
    return;
    const g = new T.Group();
    const hullGeo = boxGeo.clone();
    hullGeo.applyMatrix4(new T.Matrix4().makeScale(6, 1.2, 2));
    hullGeo.translate(0, 0.6, 0);
    const mastGeo = boxGeo.clone();
    mastGeo.applyMatrix4(new T.Matrix4().makeScale(0.15, 5, 0.15));
    mastGeo.translate(0, 3.5, 0);
    const hull = new T.Mesh(mergeGeos([hullGeo, mastGeo]), darkMat);
    g.add(hull);
    const sail = new T.Mesh(new T.PlaneGeometry(2.5, 3.5), foamMat);
    sail.position.set(0, 3.2, 0.6); g.add(sail);
    g.position.set(x, 0.06, z);
    group.add(g);
    tris += 12 + 12 + 2; separateMeshes += 2;
    boats.push({ g, phase });
  }
  addBoat(-258, 208, 0); addBoat(262, 215, 2.1);
  const buoys = [];
  const buoyGeo = new T.SphereGeometry(0.5, 8, 6);
  const buoyMat = new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.6 });
  for (const [bx, bz, ph] of [[-275, 180, 0.7], [275, 190, 1.9], [240, 185, 3.3]]) {
    const b = separate(buoyGeo, buoyMat, bx, 0.25, bz);
    buoys.push({ mesh: b, phase: ph });
  }
  animFns.push((dt, t) => {
    for (const b of boats) {
      b.g.position.y = 0.06 + Math.sin(t * 0.8 + b.phase) * 0.12;
      b.g.rotation.z = Math.sin(t * 0.6 + b.phase) * 0.04;
    }
    for (const b of buoys) {
      b.mesh.position.y = 0.25 + Math.sin(t * 1.1 + b.phase) * 0.1;
    }
  });

  // 'GRAND BEACH' arch over the boardwalk entrance (posts on the
  // boardwalk, clear of the lamp at (5.4,110); no tree at z=110).
  for (const px of [-7.5, 7.5]) {
    add(M.poleMat, boxGeo, xform(px, 2.1, 112, 0, 0.3, 4.2, 0.3), { castShadow: true });
    addCol(px - 0.15, px + 0.15, 111.85, 112.15);
  }
  add(darkMat, boxGeo, xform(0, 4.55, 112, 0, 15.6, 0.9, 0.4), { castShadow: true });
  sign('GRAND BEACH', '#00e5ff', 0, 4.55, 111.75, Math.PI, 9, 'SEA • SAND • SUN');

  /* ----- Beach props on the new sand ----- */
  // ROUND 14 (W6): W30 real-world flag — the R12 beach props were bare
  // primitives (cone+pole umbrellas, 2-box loungers, box lifeguard
  // tower, cone sandcastles). Rebuilt here to the same pattern W30
  // used for the promenade (striped canvas + valance + finial,
  // slatted lounger + pillow, real tower/castle shapes). No positions
  // or colliders changed — only the shapes.
  const umbrellaWhiteMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const poleGeo = new T.CylinderGeometry(0.05, 0.05, 2.2, 6);
  const finialGeo = new T.SphereGeometry(0.07, 6, 5);
  // Striped canopy: 8 wedge panels alternating colour/white (each a
  // 45° open cylinder segment — a real striped beach umbrella, not a
  // single flat cone) + a matching scalloped valance ring.
  const canopyWedges = [], valanceWedges = [];
  for (let i = 0; i < 8; i++) {
    canopyWedges.push(new T.CylinderGeometry(0.06, 1.5, 0.55, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4));
    valanceWedges.push(new T.CylinderGeometry(1.5, 1.42, 0.18, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4));
  }
  function addBeachUmbrella(x, z, mat) {
    add(M.poleMat, poleGeo, xform(x, SAND_Y + 1.1, z), { castShadow: true });
    for (let i = 0; i < 8; i++) {
      const m = i % 2 === 0 ? mat : umbrellaWhiteMat;
      add(m, canopyWedges[i], xform(x, SAND_Y + 2.5, z), { castShadow: true });
      add(m, valanceWedges[i], xform(x, SAND_Y + 2.28, z), { castShadow: true });
    }
    add(M.poleMat, finialGeo, xform(x, SAND_Y + 2.82, z), { castShadow: true });
    addCol(x - 0.15, x + 0.15, z - 0.15, z + 0.15);
  }
  // Slatted sun lounger: cylinder side rails + legs, fabric slats,
  // tilted backrest + pillow — reads as a real lounger, not 2 boxes.
  const loungerRailGeo = new T.CylinderGeometry(0.04, 0.04, 1.9, 6);
  const loungerLegGeo = new T.CylinderGeometry(0.035, 0.035, 0.28, 6);
  const loungerBackRailGeo = new T.CylinderGeometry(0.04, 0.04, 0.9, 6);
  const pillowGeo = new T.SphereGeometry(0.25, 8, 6);
  function addLounger(x, z, rotY) {
    const fabric = towelMats[Math.abs(Math.round(x)) % 3];
    for (const s of [-1, 1]) {
      add(woodMat, loungerRailGeo, place(x, z, rotY, 1, s * 0.32, 0.28, 0, 0, 1, 1, 1, Math.PI / 2, 0), { castShadow: true });
      for (const lz of [-0.8, 0.8]) {
        add(woodMat, loungerLegGeo, place(x, z, rotY, 1, s * 0.32, 0.14, lz), { castShadow: true });
      }
      add(woodMat, loungerBackRailGeo, place(x, z, rotY, 1, s * 0.32, 0.55, -1.05, 0, 1, 1, 1, -0.6, 0), { castShadow: true });
    }
    for (const sz of [-0.6, 0, 0.6]) {
      add(fabric, boxGeo, place(x, z, rotY, 1, 0, 0.32, sz, 0, 0.6, 0.04, 0.55), { castShadow: true });
    }
    for (const [sy, sz] of [[0.55, -1.05], [0.72, -1.18]]) {
      add(fabric, boxGeo, place(x, z, rotY, 1, 0, sy, sz, 0, 0.6, 0.04, 0.4, -0.6, 0), { castShadow: true });
    }
    add(foamMat, pillowGeo, place(x, z, rotY, 1, 0, 0.62, -1.12, 0, 1, 0.35, 0.7, -0.6, 0), { castShadow: true });
    addCol(x - 0.4, x + 0.4, z - 0.9, z + 0.9);
  }
  const towelGeo = new T.PlaneGeometry(0.9, 1.9);
  towelGeo.rotateX(-Math.PI / 2);
  function addTowel(x, z, i) {
    add(towelMats[i % 3], towelGeo, xform(x, SAND_Y + 0.06, z, 0, 1, 1, 1));
  }
  addBeachUmbrella(150, 140, umbrellaRedMat); addLounger(152, 143, 0.2); addTowel(148, 144, 0);
  addBeachUmbrella(185, 152, umbrellaBlueMat); addLounger(187, 155, -0.15); addTowel(183, 148, 1);
  addBeachUmbrella(225, 138, umbrellaRedMat); addLounger(227, 141, 0.1); addTowel(223, 142, 2);
  addBeachUmbrella(255, 155, umbrellaBlueMat); addLounger(253, 152, -0.2); addTowel(257, 150, 0);
  addBeachUmbrella(-150, 145, umbrellaBlueMat); addLounger(-152, 148, 0.15); addTowel(-148, 141, 1);
  addBeachUmbrella(-185, 135, umbrellaRedMat); addLounger(-187, 138, -0.1); addTowel(-183, 140, 2);
  addBeachUmbrella(-225, 150, umbrellaBlueMat); addLounger(-227, 153, 0.2); addTowel(-223, 146, 0);
  addBeachUmbrella(-255, 140, umbrellaRedMat); addLounger(-253, 143, -0.15); addTowel(-257, 145, 1);
  // Volleyball court (170,120): net posts + net + ball.
  for (const px of [164, 176]) {
    add(M.poleMat, boxGeo, xform(px, SAND_Y + 1.1, 120, 0, 0.15, 2.2, 0.15), { castShadow: true });
    addCol(px - 0.15, px + 0.15, 119.85, 120.15);
  }
  add(foamMat, new T.PlaneGeometry(12, 1.0), xform(170, SAND_Y + 1.7, 120, 0));
  const ballGeo = new T.SphereGeometry(0.35, 10, 8);
  add(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    ballGeo, xform(170, SAND_Y + 0.35, 124, 0));
  add(new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.5 }),
    ballGeo, xform(190, SAND_Y + 0.35, 145, 0));
  add(new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.5 }),
    ballGeo, xform(-200, SAND_Y + 0.35, 140, 0));
  // Lifeguard tower (-170,150) — rebuilt (W30 flag): tapered cylinder
  // legs + side rails, octagonal deck, railed platform, disc chair
  // with slatted backrest, pyramid roof + finial, ladder with rungs.
  // (Was: 4 box legs + box platform + box chair + box roof.)
  const towerLegGeo = new T.CylinderGeometry(0.09, 0.13, 2.2, 6);
  const towerRailGeo = new T.CylinderGeometry(0.05, 0.05, 2.4, 6);
  const towerDeckGeo = new T.CylinderGeometry(1.7, 1.7, 0.15, 8);
  const towerPostGeo = new T.CylinderGeometry(0.04, 0.04, 0.9, 6);
  const towerTopRailGeo = new T.CylinderGeometry(0.035, 0.035, 2.9, 6);
  const towerSeatGeo = new T.CylinderGeometry(0.55, 0.55, 0.08, 8);
  const towerRoofGeo = new T.ConeGeometry(2.1, 0.7, 4);
  const towerLadderGeo = new T.CylinderGeometry(0.035, 0.035, 2.2, 6);
  const towerRungGeo = new T.CylinderGeometry(0.025, 0.025, 0.6, 6);
  for (const [lx, lz] of [[-171.2, 148.8], [-168.8, 148.8], [-171.2, 151.2], [-168.8, 151.2]]) {
    add(woodMat, towerLegGeo, xform(lx, SAND_Y + 1.1, lz), { castShadow: true });
  }
  for (const rz of [148.8, 151.2]) {
    add(woodMat, towerRailGeo, xform(-170, SAND_Y + 1.6, rz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
  }
  add(woodMat, towerDeckGeo, xform(-170, SAND_Y + 2.3, 150), { castShadow: true });
  for (const [px, pz] of [[-171.45, 148.55], [-168.55, 148.55], [-171.45, 151.45], [-168.55, 151.45]]) {
    add(woodMat, towerPostGeo, xform(px, SAND_Y + 2.8, pz), { castShadow: true });
  }
  for (const rz of [148.55, 151.45]) {
    add(woodMat, towerTopRailGeo, xform(-170, SAND_Y + 3.25, rz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
  }
  for (const rx of [-171.45, -168.55]) {
    add(woodMat, towerTopRailGeo, xform(rx, SAND_Y + 3.25, 150, 0, 1, 1, 1, Math.PI / 2, 0), { castShadow: true });
  }
  add(umbrellaRedMat, towerSeatGeo, xform(-170, SAND_Y + 2.75, 150), { castShadow: true });
  for (const [sy, sz] of [[3.05, 149.5], [3.25, 149.45]]) {
    add(umbrellaRedMat, boxGeo, xform(-170, SAND_Y + sy, sz, 0, 0.9, 0.06, 0.25, -0.25, 0), { castShadow: true });
  }
  add(umbrellaRedMat, towerRoofGeo, xform(-170, SAND_Y + 4.3, 150, Math.PI / 4), { castShadow: true });
  add(M.poleMat, finialGeo, xform(-170, SAND_Y + 4.7, 150), { castShadow: true });
  for (const s of [-0.3, 0.3]) {
    add(woodMat, towerLadderGeo, xform(-170 + s, SAND_Y + 1.1, 151.35), { castShadow: true });
  }
  for (const ry of [0.5, 1.0, 1.5, 2.0]) {
    add(woodMat, towerRungGeo, xform(-170, SAND_Y + ry, 151.35, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
  }
  addCol(-171.4, -168.6, 148.6, 151.4); // tower legs
  sign('LIFEGUARD', '#ff2d95', -170, SAND_Y + 3.6, 148.4, Math.PI, 3);
  // Surfboards + sandcastles.
  for (const [sx, sz, ry] of [[125, 155, 0.5], [127, 156, 0.45]]) {
    add(tankBlueMat, boxGeo, xform(sx, SAND_Y + 0.9, sz, ry, 0.5, 2.2, 0.08, 0.35, 0), { castShadow: true });
  }
  add(tankBlueMat, boxGeo, xform(-125, SAND_Y + 0.15, 156, 0.3, 0.5, 0.12, 2.2), { castShadow: true });
  // Sandcastles — rebuilt (W30 flag): three stacked tiers + 4 turrets
  // with cone roofs + flag pole/flag + bucket. (Was: a single cone.)
  const castleFlagMat = new T.MeshStandardMaterial({ color: 0xff2d55, roughness: 0.8, side: T.DoubleSide });
  const castleTier1Geo = new T.CylinderGeometry(0.9, 1.0, 0.5, 10);
  const castleTier2Geo = new T.CylinderGeometry(0.6, 0.7, 0.45, 10);
  const castleTier3Geo = new T.CylinderGeometry(0.35, 0.45, 0.4, 10);
  const castleTurretGeo = new T.CylinderGeometry(0.16, 0.18, 0.5, 6);
  const castleRoofGeo = new T.ConeGeometry(0.2, 0.25, 6);
  const castlePoleGeo = new T.CylinderGeometry(0.02, 0.02, 0.7, 6);
  const castleFlagGeo = new T.PlaneGeometry(0.35, 0.22);
  const castleBucketGeo = new T.CylinderGeometry(0.22, 0.16, 0.3, 8);
  function addSandcastle(x, z) {
    add(sandMat, castleTier1Geo, xform(x, SAND_Y + 0.3, z), { castShadow: true });
    add(sandMat, castleTier2Geo, xform(x, SAND_Y + 0.75, z), { castShadow: true });
    add(sandMat, castleTier3Geo, xform(x, SAND_Y + 1.15, z), { castShadow: true });
    for (const [tx, tz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
      add(sandMat, castleTurretGeo, xform(x + tx, SAND_Y + 1.2, z + tz), { castShadow: true });
      add(sandMat, castleRoofGeo, xform(x + tx, SAND_Y + 1.58, z + tz), { castShadow: true });
    }
    add(M.poleMat, castlePoleGeo, xform(x, SAND_Y + 1.6, z), { castShadow: true });
    add(castleFlagMat, castleFlagGeo, xform(x + 0.19, SAND_Y + 1.85, z), { castShadow: true });
    add(umbrellaRedMat, castleBucketGeo, xform(x + 1.15, SAND_Y + 0.2, z + 0.5), { castShadow: true });
  }
  addSandcastle(140, 160);
  addSandcastle(-140, 158);
  // ROUND 13 (W29 Phase 1): addSwayPalm retired — the beach palms are
  // real Mint GLBs now (see below). swayPalms stays as an empty list so
  // the update loop below is a no-op.
  const swayPalms = [];
  // ROUND 13 (W29 Phase 1): real Mint palms replace the procedural
  // 8-cone-frond palms, alternating @1.0 (7.0-7.5 m tall, 3.9-4.7 m wide
  // — sand has room). NOTE: the GLB palms are static (no sway yet — the
  // sway wiring is W29 §5.2 / W10's city-nature.js work). Only 4 palms
  // exist in the terrain (the spec's "16" counts palms elsewhere).
  for (const [px, pz, pf] of [[120, 158, 'mint-palm'], [210, 140, 'mint-coconut-palm'], [-120, 155, 'mint-palm'], [-210, 145, 'mint-coconut-palm']]) {
    placeFurniture(group, 'assets/trees/' + pf + '.glb', px, SAND_Y, pz, 0, 1.0);
    addCol(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4); // trunk
  }
  animFns.push((dt, t) => {
    for (const p of swayPalms) {
      const rz = Math.sin(t * 0.9 + p.phase) * 0.035;
      const rx = Math.cos(t * 0.7 + p.phase) * 0.02;
      p.trunk.rotation.z = rz; p.trunk.rotation.x = rx;
      p.fronds.rotation.z = rz; p.fronds.rotation.x = rx;
    }
  });

  /* ================= MOUNTAINS ("GRAND PEAK" massif) ================= */
  // Displaced mesh — vertices from the SAME terrainHeight() the patch
  // spec exposes, so geometry and height agree exactly. Separate mesh
  // (unique displaced geometry, never bucketed).
  const mGeo = new T.PlaneGeometry(122, 158, 40, 52);
  mGeo.rotateX(-Math.PI / 2);
  {
    const pos = mGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + 367, wz = pos.getZ(i) - 213;
      pos.setX(i, wx); pos.setZ(i, wz);
      pos.setY(i, terrainHeight(wx, wz) - 0.3);
    }
    mGeo.computeVertexNormals();
  }
  const mountainMesh = separate(mGeo, slopeMat, 0, 0, 0);
  mountainMesh.receiveShadow = true;
  // Rock caps + snow tip on the main summit (cones sit on the slope).
  const capGeo1 = new T.ConeGeometry(16, 9, 8);
  add(rockMat, capGeo1, xform(370, 28 - 2.5, -195, 0, 1, 1, 1), { castShadow: true });
  add(snowMat, new T.ConeGeometry(3, 2, 8), xform(370, 30.2, -195, 0, 1, 1, 1));
  add(rockMat, new T.ConeGeometry(11, 6, 8), xform(340, 22 - 2, -262, 0, 1, 1, 1), { castShadow: true });
  add(rockMat, new T.ConeGeometry(10, 5, 8), xform(398, 18 - 1.5, -258, 0, 1, 1, 1), { castShadow: true });

  // Trail ribbon (dirt strip following the terrain, 3 m wide).
  function trailRibbon(points, width, yOff) {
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
      const y = terrainHeight(p.x, p.z) + yOff;
      verts.set([p.x + px, y, p.z + pz, p.x - px, y, p.z - pz], i * 6);
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  separate(trailRibbon(TRAIL_POINTS, 3, 0.07), trailMat, 0, 0, 0);
  // Spur trail to SUMMIT 2, from the nearest spiral point.
  let spurStart = TRAIL_POINTS[0], spurD = 1e9;
  for (const p of TRAIL_POINTS) {
    const d = Math.hypot(p.x - 340, p.z + 262);
    if (d < spurD) { spurD = d; spurStart = p; }
  }
  const spurPoints = [
    spurStart,
    { x: (spurStart.x + 340) / 2, z: (spurStart.z - 262) / 2 },
    { x: 340, z: -262 },
  ];
  separate(trailRibbon(spurPoints, 2.5, 0.07), trailMat, 0, 0, 0);
  // Trail marker posts (every 3rd point) + waving flags (4 points).
  const flags = [];
  function addFlag(x, yBase, z, phase, color) {
    add(M.poleMat, boxGeo, xform(x, yBase + 1.5, z, 0, 0.12, 3, 0.12), { castShadow: true });
    const fmat = new T.MeshStandardMaterial({ color, roughness: 0.8, side: T.DoubleSide });
    const f = separate(new T.PlaneGeometry(1.2, 0.8), fmat, x + 0.65, yBase + 2.6, z);
    flags.push({ mesh: f, phase });
    addCol(x - 0.15, x + 0.15, z - 0.15, z + 0.15);
  }
  TRAIL_POINTS.forEach((p, i) => {
    if (i % 3 === 0 && i > 0 && i < TRAIL_POINTS.length - 1) {
      const y = terrainHeight(p.x, p.z);
      add(woodMat, boxGeo, xform(p.x, y + 0.5, p.z, 0, 0.15, 1.0, 0.15), { castShadow: true });
    }
  });
  for (const [fi, color] of [[3, 0xffd27a], [12, 0xff2d95], [24, 0x00e5ff], [36, 0x21e04c]]) {
    const p = TRAIL_POINTS[Math.min(fi, TRAIL_POINTS.length - 2)];
    addFlag(p.x, terrainHeight(p.x, p.z), p.z, fi * 0.7, color);
  }
  animFns.push((dt, t) => {
    for (const f of flags) {
      f.mesh.rotation.y = Math.sin(t * 2 + f.phase) * 0.35;
      f.mesh.scale.x = 1 + 0.08 * Math.sin(t * 3 + f.phase);
    }
  });
  // Viewpoint decks: V1 summit + V2 summit (cylinder deck + railing
  // ring + posts + flagpole + waving flag + sign).
  const deckGeo = new T.CylinderGeometry(5, 5, 0.3, 12);
  add(concreteMat, deckGeo, xform(370, 27.85, -195, 0, 1, 1, 1), { castShadow: true, receiveShadow: true });
  const ringGeo = new T.TorusGeometry(4.7, 0.05, 6, 24);
  ringGeo.rotateX(Math.PI / 2);
  add(steelMat, ringGeo, xform(370, 29.0, -195, 0, 1, 1, 1));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    add(M.poleMat, boxGeo,
      xform(370 + Math.cos(a) * 4.7, 28.55, -195 + Math.sin(a) * 4.7, 0, 0.1, 1.1, 0.1));
  }
  addFlag(370, 28, -195, 0.5, 0xffd27a);
  sign('GRAND PEAK', '#ffd27a', 370, 31.5, -195, -Math.PI / 2, 8, 'VIEWPOINT • 28 m');
  const deck2Geo = new T.CylinderGeometry(3.5, 3.5, 0.3, 10);
  add(concreteMat, deck2Geo, xform(340, 21.85, -262, 0, 1, 1, 1), { castShadow: true, receiveShadow: true });
  const ring2Geo = new T.TorusGeometry(3.2, 0.05, 6, 20);
  ring2Geo.rotateX(Math.PI / 2);
  add(steelMat, ring2Geo, xform(340, 23.0, -262, 0, 1, 1, 1));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    add(M.poleMat, boxGeo,
      xform(340 + Math.cos(a) * 3.2, 22.55, -262 + Math.sin(a) * 3.2, 0, 0.1, 1.1, 0.1));
  }
  addFlag(340, 22, -262, 1.8, 0x00e5ff);
  sign('SUMMIT 2', '#00e5ff', 340, 25.5, -262, Math.PI, 6, 'VIEWPOINT • 22 m');
  // Trailhead board (thin in x, wide in z — faces west to the ring road).
  add(darkMat, boxGeo, xform(312, 1.4, -192, 0, 0.2, 2.8, 3.4), { castShadow: true });
  sign('GRAND PEAK TRAIL', '#ffd27a', 311.85, 2.6, -192, -Math.PI / 2, 3.2, 'SUMMIT 28 m');
  addCol(311.9, 312.1, -193.7, -190.3);
  // Pines + boulders on the lower slopes (rejection-sampled, >5 m off
  // the trail, height 1.5..20 m). Boulders use their OWN material:
  // icosahedrons are non-indexed and must never share a bucket with
  // indexed geometry.
  const boulderMat = new T.MeshStandardMaterial({ color: 0x7a7a74, roughness: 1, flatShading: true });
  const boulderGeo = new T.IcosahedronGeometry(1, 0);
  const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.2, 6);
  const coneGeo = new T.ConeGeometry(1.5, 3.2, 8);
  function nearTrail(x, z, d) {
    for (const p of TRAIL_POINTS) if (Math.hypot(x - p.x, z - p.z) < d) return true;
    for (const p of spurPoints) if (Math.hypot(x - p.x, z - p.z) < d) return true;
    return false;
  }
  let pines = 0, boulders = 0, tries = 0;
  while (pines < 10 && tries < 300) {
    tries++;
    const x = ctx.rand(312, 424), z = ctx.rand(-288, -136);
    const h = terrainHeight(x, z);
    if (h < 1.5 || h > 12 || nearTrail(x, z, 5)) continue;
    const s = ctx.rand(0.8, 1.3);
    add(M.trunkMat, trunkGeo, xform(x, h + 1.1 * s, z, 0, s, s, s), { castShadow: true });
    add(pineMat, coneGeo, xform(x, h + 3.4 * s, z, 0, s, s, s), { castShadow: true });
    add(pineMat, coneGeo, xform(x, h + 5.2 * s, z, 0, s * 0.7, s * 0.7, s * 0.7), { castShadow: true });
    addCol(x - 0.4, x + 0.4, z - 0.4, z + 0.4);
    pines++;
  }
  tries = 0;
  while (boulders < 8 && tries < 300) {
    tries++;
    const x = ctx.rand(312, 424), z = ctx.rand(-288, -136);
    const h = terrainHeight(x, z);
    if (h < 2 || h > 20 || nearTrail(x, z, 4)) continue;
    const s = ctx.rand(0.8, 1.6);
    add(boulderMat, boulderGeo, xform(x, h + 0.4 * s, z, ctx.rand(0, 3), s, s * 0.8, s), { castShadow: true });
    addCol(x - s, x + s, z - s, z + s);
    boulders++;
  }

  /* ================= SHOPS (Shop Row, EW avenue south side) ================= */
  // Shop walls are PLAIN plaster in one colour per shop — NOT the
  // brick tower facade: the tower texture repeats a 5-floor lit-window
  // grid, which made a 6 m shop read as an office block inside and
  // out (seen in the first standalone renders). Plain walls + glass
  // shopfront windows read as shops. No facadeMats to day/night-sync.
  const facadeMats = [];
  const bakeryFacadeMat = new T.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.95 });
  const waterFacadeMat = new T.MeshStandardMaterial({ color: 0x7fb8d8, roughness: 0.95 });
  const teaFacadeMat = new T.MeshStandardMaterial({ color: 0xa87848, roughness: 0.95 });
  const groceryFacadeMat = new T.MeshStandardMaterial({ color: 0x7aa85a, roughness: 0.95 });
  const breadMat = new T.MeshStandardMaterial({ color: 0xd8a85e, roughness: 0.9 });
  // ROUND 14 (W5, W28 SPEC C): ellipsoid-loaf crust + jerry-can red.
  // The spec gives the crust colour; the can colour is mine (the spec
  // is silent) — classic jerry-can red, so the cans read against the
  // water shop's blue tanks instead of blending into them.
  const crustMat = new T.MeshStandardMaterial({ color: 0xc98d4a, roughness: 0.9 });
  const jerryMat = new T.MeshStandardMaterial({ color: 0xc03028, roughness: 0.6, metalness: 0.2 });
  // ROUND 14 (W11): warm-plaster ceiling slab (slight emissive lift —
  // the dark roofMat underside, lit from above only, read as a black
  // ceiling from inside every shop) + bakery-oven steel/glow mats.
  const ceilingMat = new T.MeshStandardMaterial({ color: 0xe6d9bd, roughness: 0.95, emissive: 0x8a6f3f, emissiveIntensity: 0.3 });
  const ovenMat = new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.35 });
  const ovenGlowMat = new T.MeshBasicMaterial({ color: 0xff7a1a });

  // Generic fronted shop: front wall (z=frontZ) with a 4 m door gap,
  // back + side walls, floor, roof + parapet, sign facing the avenue
  // (rotY PI = faces -z, north). `interior` builds the inside.
  function buildShop(o) {
    const { cx, w, d, h, frontZ, signText, signColor, sub, signW, signY, facadeMat } = o;
    const backZ = frontZ + d;
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const g0 = cx - 2, g1 = cx + 2; // door gap
    add(facadeMat, boxGeo, xform((x0 + g0) / 2, h / 2, frontZ, 0, g0 - x0, h, 0.6), { castShadow: true });
    addCol(x0, g0, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform((g1 + x1) / 2, h / 2, frontZ, 0, x1 - g1, h, 0.6), { castShadow: true });
    addCol(g1, x1, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform(cx, (3.5 + h) / 2, frontZ, 0, 4, h - 3.5, 0.6), { castShadow: true }); // lintel
    add(facadeMat, boxGeo, xform(cx, h / 2, backZ, 0, w, h, 0.6), { castShadow: true });
    addCol(x0, x1, backZ - 0.3, backZ + 0.3);
    add(facadeMat, boxGeo, xform(x0, h / 2, frontZ + d / 2, 0, 0.6, h, d), { castShadow: true });
    addCol(x0 - 0.3, x0 + 0.3, frontZ, backZ);
    add(facadeMat, boxGeo, xform(x1, h / 2, frontZ + d / 2, 0, 0.6, h, d), { castShadow: true });
    addCol(x1 - 0.3, x1 + 0.3, frontZ, backZ);
    add(concreteMat, boxGeo, xform(cx, 0.05, frontZ + d / 2, 0, w, 0.1, d), { receiveShadow: true }); // floor
    add(roofMat, boxGeo, xform(cx, h + 0.2, frontZ + d / 2, 0, w + 0.6, 0.4, d + 0.6), { castShadow: true });
    // ROUND 14 (W11): ceiling slab just under the roof (3 cm gap, no
    // coplanar contact) — warm plaster, never black. One shared bucket
    // for all 4 shops; the chimney/tank pass through it like a real flue.
    add(ceilingMat, boxGeo, xform(cx, h - 0.08, frontZ + d / 2, 0, w, 0.1, d));
    add(roofMat, boxGeo, xform(cx, h + 0.9, frontZ, 0, w + 0.6, 1.0, 0.6), { castShadow: true }); // parapet
    for (const jx of [g0 - 0.1, g1 + 0.1]) {
      add(darkMat, boxGeo, xform(jx, 1.75, frontZ, 0, 0.25, 3.5, 0.7), { castShadow: true });
    }
    // Awning over the door.
    add(umbrellaRedMat, boxGeo, xform(cx, 3.7, frontZ - 0.8, 0, 6, 0.1, 2, 0.25, 0), { castShadow: true });
    // Glass shopfront windows flanking the door (face the avenue).
    for (const wx of [cx - 5, cx + 5]) {
      add(glassMat, new T.PlaneGeometry(3, 2.2), xform(wx, 1.9, frontZ - 0.32, Math.PI));
    }
    sign(signText, signColor, cx, signY, frontZ - 0.35, Math.PI, signW, sub);
    o.interior(cx, frontZ, backZ);
  }
  function addCounter(cx, z) {
    add(woodMat, boxGeo, xform(cx, 0.55, z, 0, 5, 1.1, 1), { castShadow: true });
    addCol(cx - 2.5, cx + 2.5, z - 0.5, z + 0.5);
    add(darkMat, boxGeo, xform(cx, 1.25, z, 0, 0.5, 0.3, 0.4));
  }

  /* ----- GRAND BAKERY (176..194, h 7) ----- */
  const smokePuffs = [];
  function addSmoke(x, yBase, z, count, size, mat) {
    for (let i = 0; i < count; i++) {
      const m = mat.clone();
      const p = separate(new T.SphereGeometry(size, 8, 6), m, x, yBase, z);
      smokePuffs.push({ mesh: p, mat: m, baseY: yBase, phase: i / count, size });
    }
  }
  buildShop({
    cx: 185, w: 18, d: 16, h: 7, frontZ: 12,
    signText: 'GRAND BAKERY', signColor: '#ffd27a', sub: 'FRESH BREAD • CAKES',
    signW: 9, signY: 5.5, facadeMat: bakeryFacadeMat,
    interior(cx, frontZ, backZ) {
      addCounter(cx, 21);
      // Bread shelves along the west wall (loaves facing east).
      // ROUND 14 (W5, W28 SPEC C): box loaves -> ellipsoid loaves
      // (SphereGeometry(1,10,6) scaled (0.30,0.22,0.55), crust
      // 0xc98d4a), same positions. The loaves are 1.1 m long in z on a
      // 1 m spacing, so neighbours touch by 0.1 m — packed tight, as
      // loaves sit on a real bakery shelf. No collider change.
      for (const sz of [16, 20, 24]) {
        add(woodMat, boxGeo, xform(177.2, 1.2, sz, 0, 1, 2.4, 3), { castShadow: true });
        addCol(176.7, 177.7, sz - 1.5, sz + 1.5);
        for (let lvl = 0; lvl < 2; lvl++) {
          for (let k = 0; k < 3; k++) {
            add(crustMat, new T.SphereGeometry(1, 10, 6),
              xform(177.9, 0.8 + lvl * 0.8, sz - 1 + k, 0, 0.30, 0.22, 0.55));
          }
        }
      }
      // Cake display case (glass) with 3 cakes, east side.
      add(woodMat, boxGeo, xform(190, 0.45, 24, 0, 2.5, 0.9, 1.2), { castShadow: true });
      addCol(188.75, 191.25, 23.4, 24.6);
      add(glassMat, boxGeo, xform(190, 1.2, 24, 0, 2.5, 0.7, 1.2));
      for (let k = 0; k < 3; k++) {
        add(cakeMats[k], new T.CylinderGeometry(0.35, 0.35, 0.3, 10),
          xform(189.2 + k * 0.8, 1.05, 24, 0, 1, 1, 1));
      }
      // Oven at the back + chimney through the roof + smoke.
      // ROUND 14 (W11): the oven was one plain black box (darkMat).
      // Steel body + dark door on the shop-facing side + a warm glowing
      // mouth slit, so it reads as a working bakery oven. The collider
      // moves 0.2 m forward to cover the proud door.
      add(ovenMat, boxGeo, xform(185, 1.0, 26.8, 0, 3, 2, 1.2), { castShadow: true });
      add(darkMat, boxGeo, xform(185, 1.0, 26.14, 0, 2.2, 1.4, 0.12), { castShadow: true });
      add(ovenGlowMat, boxGeo, xform(185, 1.45, 26.07, 0, 1.6, 0.18, 0.06));
      addCol(183.5, 186.5, 26.0, 27.4);
      add(concreteMat, new T.CylinderGeometry(0.35, 0.35, 2.5, 8),
        xform(188, 8.25, 26, 0, 1, 1, 1), { castShadow: true });
      addSmoke(188, 9.6, 26, 4, 0.3, smokeMat);
      // Bread baskets on the counter.
      add(breadMat, boxGeo, xform(183, 1.3, 21, 0, 0.8, 0.3, 0.6));
      add(breadMat, boxGeo, xform(187, 1.3, 21, 0, 0.8, 0.3, 0.6));
    },
  });

  /* ----- WATER (198..214, h 6) ----- */
  let pumpLever = null;
  buildShop({
    cx: 206, w: 16, d: 16, h: 6, frontZ: 12,
    signText: 'WATER', signColor: '#00e5ff', sub: 'TANK FILLING • PUMP',
    signW: 7, signY: 5, facadeMat: waterFacadeMat,
    interior(cx, frontZ, backZ) {
      addCounter(cx, 21);
      // Roof tank + yard tank (blue cylinders).
      add(tankBlueMat, new T.CylinderGeometry(1.6, 1.6, 2.6, 12),
        xform(202, 7.3, 24, 0, 1, 1, 1), { castShadow: true });
      add(tankBlueMat, new T.CylinderGeometry(1.8, 1.8, 3, 12),
        xform(211, 1.5, 25, 0, 1, 1, 1), { castShadow: true });
      addCol(209.2, 212.8, 23.2, 26.8);
      // Bottle crates + jerry cans.
      for (const [bx, bz] of [[200, 16], [200, 19], [201.5, 17.5]]) {
        add(tankBlueMat, boxGeo, xform(bx, 0.4, bz, 0, 0.9, 0.8, 0.9), { castShadow: true });
        addCol(bx - 0.45, bx + 0.45, bz - 0.45, bz + 0.45);
      }
      // ROUND 14 (W5, W28 SPEC C): box cans -> real jerry cans (box
      // body 0.4x0.6x0.4 + torus handle on top + short spout cylinder),
      // same positions, no collider change. All three parts are indexed
      // and share jerryMat, so they merge into one bucket cleanly.
      for (const [jx, jz] of [[203, 16.5], [203.8, 16.5]]) {
        add(jerryMat, boxGeo, xform(jx, 0.3, jz, 0, 0.4, 0.6, 0.4));
        add(jerryMat, new T.TorusGeometry(0.12, 0.035, 6, 12), xform(jx, 0.62, jz, 0, 1, 1, 1));
        add(jerryMat, new T.CylinderGeometry(0.05, 0.05, 0.2, 8), xform(jx + 0.13, 0.68, jz, 0, 1, 1, 1));
      }
    },
  });
  // Hand pump on the forecourt (211,10.8): base + pipe (static) +
  // lever group (animated — the pumping motion).
  add(concreteMat, boxGeo, xform(211, 0.3, 10.8, 0, 0.8, 0.6, 0.8), { castShadow: true });
  add(steelMat, new T.CylinderGeometry(0.09, 0.09, 1.6, 8),
    xform(211, 1.1, 10.8, 0, 1, 1, 1), { castShadow: true });
  addCol(210.6, 211.4, 10.4, 11.2);
  {
    pumpLever = new T.Group();
    const handle = new T.Mesh(boxGeo, steelMat);
    handle.scale.set(0.15, 0.15, 1.6);
    handle.position.set(0, 0, 0.6);
    pumpLever.add(handle);
    pumpLever.position.set(211, 1.9, 10.8);
    group.add(pumpLever);
    tris += 12; separateMeshes++;
    animFns.push((dt, t) => {
      pumpLever.rotation.x = -0.2 + Math.sin(t * 2.2) * 0.35;
    });
  }

  /* ----- TEA SHOP (218..232, h 6) ----- */
  buildShop({
    cx: 225, w: 14, d: 16, h: 6, frontZ: 12,
    signText: 'TEA SHOP', signColor: '#ffd27a', sub: 'CHAI • SNACKS',
    signW: 7, signY: 5, facadeMat: teaFacadeMat,
    interior(cx, frontZ, backZ) {
      addCounter(cx, 21);
      // Kettle on the counter + steam.
      add(steelMat, new T.CylinderGeometry(0.25, 0.3, 0.4, 10),
        xform(224, 1.3, 21, 0, 1, 1, 1));
      add(steelMat, boxGeo, xform(224.4, 1.35, 21, 0, 0.4, 0.08, 0.08, 0, 0.5));
      addSmoke(224, 1.7, 21, 2, 0.16, smokeMat);
      // Cups on the counter.
      for (const [ux] of [[226], [226.6], [227.2]]) {
        add(cakeMats[2], new T.CylinderGeometry(0.09, 0.07, 0.18, 8),
          xform(ux, 1.2, 21, 0, 1, 1, 1));
      }
      // Jar shelf on the east wall.
      add(woodMat, boxGeo, xform(230.8, 1.2, 20, 0, 1, 2.4, 3), { castShadow: true });
      addCol(230.3, 231.3, 18.5, 21.5);
      for (let k = 0; k < 3; k++) {
        add(goodsMats[k], new T.CylinderGeometry(0.25, 0.25, 0.5, 8),
          xform(230.8, 1.6, 19 + k, 0, 1, 1, 1));
      }
    },
  });
  // Outdoor table + benches in front of the tea shop.
  add(woodMat, boxGeo, xform(224, 0.4, 10.6, 0, 1.4, 0.8, 0.9), { castShadow: true });
  addCol(223.3, 224.7, 10.15, 11.05);
  for (const bx of [222.3, 225.7]) {
    add(woodMat, boxGeo, xform(bx, 0.25, 10.6, Math.PI / 2, 1.2, 0.5, 0.4), { castShadow: true });
    addCol(bx - 0.25, bx + 0.25, 10.3, 10.9);
  }

  /* ----- GROCERY (236..252, h 7) ----- */
  buildShop({
    cx: 244, w: 16, d: 16, h: 7, frontZ: 12,
    signText: 'GROCERY', signColor: '#7dff5e', sub: 'DAILY NEEDS',
    signW: 8, signY: 5.5, facadeMat: groceryFacadeMat,
    interior(cx, frontZ, backZ) {
      addCounter(cx, 21);
      // 2 shelf rows with goods boxes on top.
      for (const sz of [17, 24.5]) {
        add(woodMat, boxGeo, xform(244, 1.0, sz, 0, 10, 2, 1), { castShadow: true });
        addCol(239, 249, sz - 0.5, sz + 0.5);
        for (let k = 0; k < 6; k++) {
          add(goodsMats[k % 4], boxGeo,
            xform(240.2 + k * 1.5, 2.25, sz, 0, 0.9, 0.5, 0.8));
        }
      }
    },
  });
  // Crates outside the grocery.
  for (const [cx2, cz2] of [[240, 10.8], [248, 10.8]]) {
    add(woodMat, boxGeo, xform(cx2, 0.35, cz2, 0, 0.9, 0.7, 0.9), { castShadow: true });
    addCol(cx2 - 0.45, cx2 + 0.45, cz2 - 0.45, cz2 + 0.45);
  }

  // Smoke / steam loop (bakery chimney + tea kettle): rise, grow, fade.
  animFns.push((dt, t) => {
    for (const p of smokePuffs) {
      const c = (t * 0.25 + p.phase) % 1;
      p.mesh.position.y = p.baseY + c * 3;
      const s = 0.5 + c * 1.2;
      p.mesh.scale.set(s, s, s);
      p.mat.opacity = 0.55 * (1 - c);
    }
  });

  /* ---------- Return contract ---------- */
  const terrain = {
    beach: {
      center: [0, 140],
      arch: { x: 0, z: 112 },
      shoreline: [[150, 164], [-150, 164]],
      volleyball: [170, 120],
      lifeguard: [-170, 150],
      npcSpots: BEACH_NPC_SPOTS,
    },
    sea: {
      extension: [
        { minX: 230, maxX: 290, minZ: 165, maxZ: 225 },
        { minX: -290, maxX: -230, minZ: 165, maxZ: 225 },
      ],
    },
    mountains: {
      peaks: MOUNTAIN_PEAKS,
      trailhead: [312, -195],
      trail: TRAIL_POINTS,
      spur: spurPoints,
      viewpoints: [
        { name: 'GRAND PEAK', x: 370, z: -195, h: 28 },
        { name: 'SUMMIT 2', x: 340, z: -262, h: 22 },
        { name: 'SUMMIT 3', x: 398, z: -258, h: 18 },
      ],
      npcSpots: MOUNTAIN_NPC_SPOTS,
    },
    shops: {
      bakery: { name: 'GRAND BAKERY', door: { x: 185, z: 12 }, interior: [185, 20] },
      water: { name: 'WATER', door: { x: 206, z: 12 }, interior: [206, 20], pump: [211, 10.8] },
      tea: { name: 'TEA SHOP', door: { x: 225, z: 12 }, interior: [225, 20] },
      grocery: { name: 'GROCERY', door: { x: 244, z: 12 }, interior: [244, 20] },
      npcSpots: SHOP_NPC_SPOTS,
    },
  };
  return {
    colliders,
    tris: Math.round(tris),
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    facadeMats, // [] — shop walls are plain plaster, nothing to day/night-sync
    terrain,
    terrainHeight, // analytic ground height for PATCH SPEC 3
    seaWaterMats: [seaWaterMatE, seaWaterMatW], // ROUND 15 (W12 — R14 §4-6): extension-sea materials for the moon register (world.js patch spec)
    mountain: { // ROUND 14 (W1 Murree): the displaced peak mesh + its OWN materials
      mesh: mountainMesh, // slopeMat belongs to this mesh alone — vertex snow is safe
      mats: { pine: pineMat, rock: rockMat, boulder: boulderMat, trail: trailMat },
    },
    update(dt, elapsed) {
      for (const f of animFns) f(dt, elapsed);
    },
  };
}

/**
 * NPC spots for W1 (city-people.js). [x, z, y, rotY, role].
 * Mountain y values ARE terrainHeight at that spot (hikers stand on
 * the slope once the PATCH SPEC 3 ground hook lands; beach/shop
 * spots are y=0 ground). Every spot is outside every collider
 * (verified in the harness).
 */
export const BEACH_NPC_SPOTS = [
  [148, 144, 0, 0, 'sunbather'],
  [-148, 141, 0, 0, 'sunbather'],
  [168, 118, 0, Math.PI, 'volleyball-player'],
  [172, 124, 0, 0, 'volleyball-player'],
  [-170, 147, 0, Math.PI, 'lifeguard'],
  [190, 148, 0, Math.PI / 2, 'beach-walker'],
];

export const SHOP_NPC_SPOTS = [
  [185, 22.5, 0, 0, 'baker'],
  [206, 22.5, 0, 0, 'water-seller'],
  [225, 22.5, 0, 0, 'tea-seller'],
  [244, 22.5, 0, 0, 'grocer'],
  [185, 15, 0, Math.PI, 'shopper'],
  [206, 15, 0, Math.PI, 'shopper'],
  [225, 15, 0, Math.PI, 'shopper'],
  [244, 15, 0, Math.PI, 'shopper'],
];

export const MOUNTAIN_NPC_SPOTS = [
  [TRAIL_POINTS[8].x, TRAIL_POINTS[8].z, Math.round(terrainHeight(TRAIL_POINTS[8].x, TRAIL_POINTS[8].z) * 100) / 100, 0, 'hiker'],
  [TRAIL_POINTS[20].x, TRAIL_POINTS[20].z, Math.round(terrainHeight(TRAIL_POINTS[20].x, TRAIL_POINTS[20].z) * 100) / 100, 0, 'hiker'],
  [TRAIL_POINTS[35].x, TRAIL_POINTS[35].z, Math.round(terrainHeight(TRAIL_POINTS[35].x, TRAIL_POINTS[35].z) * 100) / 100, 0, 'hiker'],
  [368, -193, Math.round(terrainHeight(368, -193) * 100) / 100, 0, 'viewpoint-visitor'],
  [342, -260, Math.round(terrainHeight(342, -260) * 100) / 100, 0, 'viewpoint-visitor'],
];
