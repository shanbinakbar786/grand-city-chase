// ============================================================================
// Grand City Chase — GREATER IQBAL PARK + MINAR-E-PAKISTAN (Worker R14-W28)
// ----------------------------------------------------------------------------
// Owner order 3 Dec 2026 ~17:23 PKT, clarified ~17:26 PKT (R14 MANDATORY):
// this is a PAKISTANI game, so it MUST have Minar-e-Pakistan (the famous
// Lahore tower) with the REAL Pakistani flag flying on top — AND the park
// it stands in: the REAL Greater Iqbal Park AND the REAL Minar-e-Pakistan
// standing inside it, both looking like the real place. This is the
// game's IDENTITY (پہچان) — clearly visible and recognisable.
//
//   import { buildMinar, MINAR, PARK, MINAR_POI, PARK_POI,
//            isInsidePark, paintPakistanFlag } from './city-minar.js';
//   buildMinar(ctx) -> {
//     colliders, zones: [], doors: [], pois, counts, facadeMats,
//     minar, park, flag, update(dt, elapsed), setAnimationEnabled(on),
//     isInsidePark(x, z) }
//
// RESEARCH (3 Dec 2026, web — see r14-w28-notes.md §1):
//   Real Minar-e-Pakistan, Lahore (Wikipedia / trek.pk / letstravel.pk):
//   total ~70 m = 8 m base + 62 m tower; tower diameter ~9.75 m; base is
//   a five-pointed-star platform with FOUR platforms of increasingly
//   refined stone (uncut Taxila stone -> hammer-dressed -> chiselled ->
//   polished white marble, humble beginnings -> success); the lower
//   tower opens like a FLOWER with ten unfolding petals ~9 m high;
//   two crescent-shaped pools face each other (one red-marble lined,
//   one green-marble lined); small steel dome on top; balconies up the
//   shaft (first ~30 ft, second ~50 ft); plaques carry the Lahore
//   Resolution. Greater Iqbal Park: 125+ acres around the tower, lawns,
//   walking tracks, boating lake + musical fountain, flower beds, rose
//   garden, museum. Tower lit up at night.
//   FREE MODEL SEARCH: no usable free Minar GLB exists — Mint + Vinish
//   have none; Sketchfab search returned nothing usable; CGTrader has
//   ONE free "Menar E Pakistan" (49,089 polys, BLEND native, not GLB,
//   sign-in download) and the rest are paid ($25–$200). So the tower
//   is built PROCEDURALLY to match the real one (same as W18's Kingdom
//   Centre / CN Tower precedent: no usable free download -> procedural).
//
// SITE (surveyed 3 Dec 2026, headless world build — 1,938 colliders):
//   centre (-150, -220), park rect x -200..-100, z -280..-160
//   (100 x 120 m). ZERO existing colliders in the rect, terrainHeight
//   0.0 everywhere, roads clear (nearest: north ring z -100, 60 m
//   south of the park edge; NS avenue x 0, 100 m east; ring road x -300,
//   100 m west; river centreline x -230, 80 m west of the park centre).
//   Nearest landmarks: mosque (65,-60) 268 m, university (-280,-280)
//   143 m, village houses end x -51 (49 m east of the park edge).
//   Entrance on the SOUTH side (z -160) facing the north ring road;
//   the 62 m tower is visible from the ring road, the village and
//   downtown. Walkable to: open ground z -160..-100 from the ring road.
//
// TOWER (game scale, real proportions): 4 stepped platforms (28 -> 24
//   -> 20 -> 16 m, 0.6 m each, stone -> white marble) + 10 white-marble
//   petals (~6 m, tilted outward) + tapering shaft (r 4.9 -> 1.7 m,
//   46 m, 5 segments) + 5 balcony rings at the segment joints +
//   steel dome (r 1.9) + gold finial + 6 m flag pole. Dome tip ~50.3 m,
//   flag top ~56.3 m.
//
// PARK: one green lawn base (100 x 120 m) + paved N-S main path (south
//   gate -> tower plaza) + E-W cross path + ring path round the plaza
//   + circular tower plaza (r 20 m) + two crescent pools (red + green
//   marble rims, like the real ones) + 28 trees (game tree style:
//   trunk + sphere canopies, shared leaf greens) + 8 benches + 10 lamps
//   + 6 flower beds + fountain + 4 floodlight poles (warm glow at
//   night, like the real floodlit Minar) + entrance gate + EN+UR signs.
//
// FLAG: the REAL Pakistani flag — dark green field (#01411C), white
//   vertical stripe at the hoist (1/4 width), white crescent + star —
//   painted on a canvas texture (paintPakistanFlag, unit-tested by the
//   harness with a recording context) on a 3 x 2 m cloth (12 x 8
//   segments) that WAVES by vertex displacement in update().
//
// MATERIALS / BUCKETS — bulk geometry uses bucketAdd (indexed boxes /
//   cylinders / cones / spheres / rings / tori only — one geometry
//   family per material bucket, same rule as city-nature.js). The flag
//   cloth stays a separate mesh (animated vertices). NO new PointLights
//   (floodlights are emissive heads + pools, same as the mosque).
//   floodMat + lampGlowMat are returned in facadeMats so world.js
//   drives their night emissive (line 1349: emissiveIntensity =
//   k.windows — 0 by day, full at night).
//
// COLLIDERS — tower petal base (15 x 15 m AABB) blocks walking through
//   the tower; fountain, gate pillars, sign posts, trees, lamps,
//   benches and floodlight poles get small AABBs. Lawns, paths, plaza,
//   pools and flower beds have NO collider (walkable, like the mosque
//   carpet rows). The park is fully walkable.
//
// No real brands/logos. No ads, no sign-in. No copied assets.
// ============================================================================

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Data: site + identity
// ---------------------------------------------------------------------------
export const MINAR = {
  id: 'minar',
  name: 'Minar-e-Pakistan',
  nameUr: 'مینارِ پاکستان',
  cx: -150, cz: -220,     // tower centre (= park centre)
  // Real proportions, game scale: base 8 m + tower 62 m = 70 m total.
  platformH: 2.4,         // 4 stepped platforms x 0.6 m
  petalH: 6,              // ten unfolding petals
  shaftBaseY: 2.4, shaftH: 46, shaftR0: 4.9, shaftR1: 1.7,
  domeY: 48.4, domeR: 1.9,
  domeTipY: 50.3,
  poleTopY: 56.3,         // flag pole top (flag 3 x 2 m, centre y 54.8)
  flagW: 3, flagH: 2,
  balconies: 5,
  totalHeightWithFlag: 56.3,
};
export const PARK = {
  id: 'greater-iqbal-park',
  name: 'Greater Iqbal Park',
  nameUr: 'گریٹر اقبال پارک',
  cx: -150, cz: -220,
  x0: -200, x1: -100, z0: -280, z1: -160,   // 100 x 120 m
  entrance: { x: -150, z: -160 },            // south gate, faces the ring road
};
export const MINAR_POI = {
  id: 'minar', name: 'Minar-e-Pakistan',
  nameUr: 'مینارِ پاکستان', x: -150, z: -220, icon: '🗼',
};
export const PARK_POI = {
  id: 'greater-iqbal-park', name: 'Greater Iqbal Park',
  nameUr: 'گریٹر اقبال پارک', x: -150, z: -160, icon: '🌳',
};

export function isInsidePark(x, z) {
  return x >= PARK.x0 && x <= PARK.x1 && z >= PARK.z0 && z <= PARK.z1;
}

// ---------------------------------------------------------------------------
// The real Pakistani flag, painted on a 2D context (w x h, 3:2).
//   dark green field #01411C; white vertical stripe at the hoist
//   (1/4 of the width); white crescent (white disc, green disc carved
//   out toward the fly end) + white 5-pointed star in the green field.
// Exported so the harness can call it with a recording context and
// assert the colours / stripe / crescent / star without pixels.
// ---------------------------------------------------------------------------
export function paintPakistanFlag(g, w, h) {
  // Green field (whole flag).
  g.fillStyle = '#01411C';
  g.fillRect(0, 0, w, h);
  // White stripe at the hoist (left quarter).
  g.fillStyle = '#FFFFFF';
  g.fillRect(0, 0, w * 0.25, h);
  // Crescent: white disc, then a green disc offset toward the fly end
  // carves the crescent out of it (opening toward the fly).
  const ccx = w * 0.56, ccy = h * 0.5, cr = h * 0.30;
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.arc(ccx, ccy, cr, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#01411C';
  g.beginPath();
  g.arc(ccx + cr * 0.28, ccy - cr * 0.06, cr * 0.86, 0, Math.PI * 2);
  g.fill();
  // Star: 5 points, one point up, just fly-ward of the crescent.
  const scx = w * 0.72, scy = h * 0.5, sr = h * 0.115, ir = sr * 0.42;
  g.fillStyle = '#FFFFFF';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? sr : ir;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = scx + r * Math.cos(a), py = scy + r * Math.sin(a);
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

export function buildMinar(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const group = ctx.group;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  let boxes = 0;
  let tris = 0;
  let signs = 0;

  // Local materials (one merged mesh each).
  const marbleMat = new T.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.55, envMapIntensity: 0.35 }); // polished white marble
  const stoneMat1 = new T.MeshStandardMaterial({ color: 0x8a7a63, roughness: 1 });       // uncut Taxila stone (platform 1)
  const stoneMat2 = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });    // hammer-dressed (platform 2)
  const stoneMat3 = new T.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.9 });     // chiselled (platform 3)
  const grassMat = new T.MeshStandardMaterial({ color: 0x3e8a3f, roughness: 1 });        // lawns
  const pathMat = ctx.mats.sidewalkMat;                                                  // paths + plaza (shared)
  const trimMat = new T.MeshStandardMaterial({ color: 0xc8b060, roughness: 0.5, metalness: 0.35 }); // balcony trim (pale gold)
  const steelMat = new T.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.35, metalness: 0.6 }); // steel dome
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7 });
  const darkMetalMat = new T.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.4 }); // lamp / floodlight poles
  const woodMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });       // benches + sign posts
  const trunkMat = new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });        // tree trunks (game tree brown)
  const leafMatA = new T.MeshStandardMaterial({ color: 0x2f7a33, roughness: 0.9 });      // canopies, green A
  const leafMatB = new T.MeshStandardMaterial({ color: 0x4a8a2f, roughness: 0.9 });      // canopies, green B
  const soilMat = new T.MeshStandardMaterial({ color: 0x4a3220, roughness: 1 });         // flower beds
  const flowerRedMat = new T.MeshStandardMaterial({ color: 0xd23c4e, roughness: 0.7 });
  const flowerPinkMat = new T.MeshStandardMaterial({ color: 0xe88bb0, roughness: 0.7 });
  const flowerYellowMat = new T.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.7 });
  const waterMat = new T.MeshStandardMaterial({ color: 0x2e7fa8, roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.9 });
  const redMarbleMat = new T.MeshStandardMaterial({ color: 0x8e2f35, roughness: 0.6 });  // crescent-pool rim (red)
  const greenMarbleMat = new T.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.6 }); // crescent-pool rim (green)
  // Night-lit: world.js drives emissiveIntensity = k.windows (0 day, full night).
  const lampGlowMat = new T.MeshStandardMaterial({
    color: 0x8a6a2a, emissive: 0xffc46a, emissiveIntensity: 0.4, roughness: 0.4,
  });
  const floodMat = new T.MeshStandardMaterial({
    color: 0x8a6a2a, emissive: 0xffd27a, emissiveIntensity: 0.4, roughness: 0.4,
  });

  function triOf(geo) {
    return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
  }
  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += 12;
  }
  function addPart(mat, geo, matrix) {
    bucketAdd(mat, geo, matrix);
    tris += triOf(geo);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function sign(text, color, x, y, z, rotY, w, subText) {
    if (!addSign) return;
    addSign(text, color, x, y, z, rotY, w, subText || '');
    signs += 1;
    tris += 2;
  }
  // Translation-only matrix helper (avoids the shared _e3/_q4 scratch).
  function matAt(x, y, z) {
    return new T.Matrix4().makeTranslation(x, y, z);
  }

  const { cx, cz } = MINAR;

  /* ---------- Park ground: lawn base, paths, plaza, ring path ---------- */
  // Lawn base covers the whole 100 x 120 m rect; paths + plaza sit on top.
  addBox(grassMat, cx, 0.04, cz, 100, 0.08, 120);
  // N-S main path: south gate (z -160) -> tower plaza, 6 m wide.
  addBox(pathMat, cx, 0.07, -220, 6, 0.06, 120);
  // E-W cross path, 6 m wide.
  addBox(pathMat, cx, 0.07, cz, 100, 0.06, 6);
  // Tower plaza: paved disc r 20 m.
  addPart(pathMat, new T.CylinderGeometry(20, 20, 0.12, 36), matAt(cx, 0.06, cz));
  // Ring path round the plaza (flat ring, inner r 20, outer r 23.5).
  {
    const ring = new T.RingGeometry(20, 23.5, 36);
    const m = new T.Matrix4().makeRotationX(-Math.PI / 2);
    m.setPosition(cx, 0.08, cz);
    addPart(pathMat, ring, m);
  }
  // South entrance plaza (small paved circle where the main path starts).
  addPart(pathMat, new T.CylinderGeometry(8, 8, 0.12, 24), matAt(cx, 0.06, -170));

  /* ---------- Minar: 4 stepped platforms (stone -> white marble) ---------- */
  const platformSizes = [28, 24, 20, 16];
  const platformMats = [stoneMat1, stoneMat2, stoneMat3, marbleMat];
  for (let i = 0; i < 4; i++) {
    addBox(platformMats[i], cx, 0.3 + i * 0.6, cz, platformSizes[i], 0.6, platformSizes[i]);
  }

  /* ---------- Minar: ten unfolding petals (white marble, tilted out) ---------- */
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 6.0;
    const px = cx + r * Math.sin(a), pz = cz + r * Math.cos(a);
    const m = new T.Matrix4().makeRotationY(a);
    m.multiply(new T.Matrix4().makeRotationX(0.32)); // tip leans outward
    // Scale the unit box to petal size, then place: M = T * R * S.
    const s = new T.Matrix4().makeScale(2.4, 6, 0.7);
    m.multiply(s);
    m.setPosition(px, 5.0, pz);
    addPart(marbleMat, boxGeo, m);
    boxes += 1; // counted as a box (addPart above does not count boxes)
  }
  // Petal ring base (short cylinder the petals rise from).
  addPart(marbleMat, new T.CylinderGeometry(5.6, 6.4, 1.2, 20), matAt(cx, 3.0, cz));

  /* ---------- Minar: tapering shaft (5 segments) + 5 balcony rings ---------- */
  const shaftRadii = [4.9, 4.26, 3.62, 2.98, 2.34, 1.7]; // bottom -> top
  const segH = MINAR.shaftH / 5; // 9.2 m each
  for (let i = 0; i < 5; i++) {
    const y0 = MINAR.shaftBaseY + i * segH;
    addPart(marbleMat,
      new T.CylinderGeometry(shaftRadii[i + 1], shaftRadii[i], segH, 20),
      matAt(cx, y0 + segH / 2, cz));
    // Balcony ring at the segment joint (disc + pale-gold rim).
    const jy = y0 + segH;
    const jr = shaftRadii[i + 1];
    addPart(marbleMat, new T.CylinderGeometry(jr + 1.1, jr + 1.1, 0.5, 20), matAt(cx, jy, cz));
    addPart(trimMat, new T.TorusGeometry(jr + 1.1, 0.09, 6, 24),
      (() => { const m = new T.Matrix4().makeRotationX(Math.PI / 2); m.setPosition(cx, jy + 0.28, cz); return m; })());
  }

  /* ---------- Minar: steel dome + gold finial + flag pole ---------- */
  {
    const dome = new T.SphereGeometry(MINAR.domeR, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    addPart(steelMat, dome, matAt(cx, MINAR.domeY, cz));
  }
  addPart(goldMat, new T.ConeGeometry(0.28, 1.0, 8), matAt(cx, MINAR.domeY + MINAR.domeR + 0.5, cz));
  // Flag pole: slim steel pole from the dome to y 56.3.
  addPart(steelMat,
    new T.CylinderGeometry(0.09, 0.12, MINAR.poleTopY - MINAR.domeY, 8),
    matAt(cx, (MINAR.domeY + MINAR.poleTopY) / 2, cz));
  addPart(goldMat, new T.SphereGeometry(0.16, 8, 8), matAt(cx, MINAR.poleTopY + 0.1, cz));

  /* ---------- Pakistani flag (real flag, waving cloth, separate mesh) ---------- */
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 300; flagCanvas.height = 200;
  paintPakistanFlag(flagCanvas.getContext('2d'), 300, 200);
  const flagTex = new T.CanvasTexture(flagCanvas);
  flagTex.colorSpace = T.SRGBColorSpace;
  const flagMat = new T.MeshStandardMaterial({
    map: flagTex, side: T.DoubleSide, roughness: 0.85, metalness: 0,
  });
  const flagGeo = new T.PlaneGeometry(MINAR.flagW, MINAR.flagH, 12, 8);
  const flagMesh = new T.Mesh(flagGeo, flagMat);
  flagMesh.position.set(cx + MINAR.flagW / 2, 54.8, cz); // hoist edge at the pole
  flagMesh.castShadow = true;
  group.add(flagMesh);
  tris += triOf(flagGeo);
  const flagBase = flagGeo.attributes.position.array.slice(); // base positions for the wave
  const flagPos = flagGeo.attributes.position;

  /* ---------- Crescent pools (real Minar: red + green marble rims) ---------- */
  function crescentPool(px, pz, facing, rimMat) {
    // Water arc (200 deg) + slightly larger rim arc underneath.
    const mk = (inner, outer, mat, y) => {
      const ring = new T.RingGeometry(inner, outer, 24, 1, facing, Math.PI * 1.11);
      const m = new T.Matrix4().makeRotationX(-Math.PI / 2);
      m.setPosition(px, y, pz);
      addPart(mat, ring, m);
    };
    mk(3.0, 5.6, rimMat, 0.085);   // marble rim
    mk(3.2, 5.4, waterMat, 0.095); // water
  }
  crescentPool(cx + 16, cz, Math.PI * 0.5, redMarbleMat);   // east pool, red rim
  crescentPool(cx - 16, cz, Math.PI * 1.5, greenMarbleMat); // west pool, green rim

  /* ---------- Fountain (south-east lawn, off the main path) ---------- */
  const fx = -132, fz = -175;
  addPart(pathMat, new T.CylinderGeometry(4.5, 4.5, 0.12, 20), matAt(fx, 0.06, fz));
  addPart(stoneMat3, new T.CylinderGeometry(2.2, 2.4, 0.9, 8), matAt(fx, 0.45, fz));
  {
    const w = new T.CircleGeometry(1.95, 20);
    const m = new T.Matrix4().makeRotationX(-Math.PI / 2);
    m.setPosition(fx, 0.78, fz);
    addPart(waterMat, w, m);
  }
  addPart(stoneMat3, new T.CylinderGeometry(0.22, 0.3, 1.1, 8), matAt(fx, 1.0, fz));
  addPart(goldMat, new T.SphereGeometry(0.3, 10, 8), matAt(fx, 1.65, fz));
  addCol(fx - 2.2, fx + 2.2, fz - 2.2, fz + 2.2);

  /* ---------- Trees (game tree style: trunk + sphere canopies) ---------- */
  const treeSpots = [];
  // Perimeter ring (inside the park edge, clear of paths + plaza).
  for (const tz of [-272, -256, -240, -208, -192, -176]) {
    treeSpots.push([-196, tz]); treeSpots.push([-104, tz]);
  }
  for (const tx of [-188, -172, -128, -112]) {
    treeSpots.push([tx, -274]); treeSpots.push([tx, -166]);
  }
  // Quadrant clusters (clear of the N-S path |x+150|<=3 and E-W path |z+220|<=3).
  treeSpots.push([-180, -252], [-168, -240], [-132, -248], [-118, -236]);
  treeSpots.push([-182, -196], [-170, -184], [-130, -192], [-116, -182]);
  let trees = 0;
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz] = treeSpots[i];
    const leaf = i % 2 === 0 ? leafMatA : leafMatB;
    addPart(trunkMat, new T.CylinderGeometry(0.16, 0.24, 2.2, 7), matAt(tx, 1.1, tz));
    addPart(leaf, new T.SphereGeometry(1.6, 10, 8), matAt(tx, 3.1, tz));
    addPart(leaf, new T.SphereGeometry(1.05, 8, 6), matAt(tx + 0.5, 4.1, tz + 0.3));
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
    trees += 1;
  }

  /* ---------- Benches (along the paths, facing the path) ---------- */
  const benchSpots = [
    // [x, z, rotY] — beside the N-S path (east + west sides).
    [-145.5, -190, -Math.PI / 2], [-154.5, -205, Math.PI / 2],
    [-145.5, -235, -Math.PI / 2], [-154.5, -250, Math.PI / 2],
    // Beside the E-W path (north + south sides).
    [-180, -216.5, Math.PI], [-120, -216.5, Math.PI],
    [-180, -223.5, 0], [-120, -223.5, 0],
  ];
  let benches = 0;
  for (const [bx, bz, ry] of benchSpots) {
    addBox(woodMat, bx, 0.5, bz, 1.8, 0.12, 0.55, ry);
    addBox(woodMat, bx, 0.95, bz, 1.8, 0.5, 0.1, ry);
    // Legs (rotated with the bench — small boxes at the seat ends).
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const e of [-0.75, 0.75]) {
      const lx = bx + e * c, lz = bz - e * s;
      addBox(woodMat, lx, 0.22, lz, 0.12, 0.44, 0.5, ry);
    }
    addCol(bx - 1.0, bx + 1.0, bz - 0.4, bz + 0.4);
    benches += 1;
  }

  /* ---------- Lamps (along the paths, warm glow at night) ---------- */
  const lampSpots = [
    [-154.5, -170], [-145.5, -185], [-154.5, -200], [-145.5, -215],
    [-154.5, -230], [-145.5, -245], [-154.5, -260], [-145.5, -272],
    [-175, -223.5], [-125, -223.5],
  ];
  let lamps = 0;
  for (const [lx, lz] of lampSpots) {
    addPart(darkMetalMat, new T.CylinderGeometry(0.09, 0.12, 3.2, 6), matAt(lx, 1.6, lz));
    addPart(lampGlowMat, new T.SphereGeometry(0.22, 10, 8), matAt(lx, 3.35, lz));
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    lamps += 1;
  }

  /* ---------- Flower beds (soil + red/pink/yellow dots) ---------- */
  const bedSpots = [
    [-168, -175], [-132, -175], [-168, -265], [-132, -265],
    [-190, -220], [-110, -220],
  ];
  let flowerBeds = 0;
  for (let i = 0; i < bedSpots.length; i++) {
    const [bx, bz] = bedSpots[i];
    addBox(soilMat, bx, 0.14, bz, 3.0, 0.28, 1.2);
    const mats = [flowerRedMat, flowerPinkMat, flowerYellowMat];
    for (let j = 0; j < 8; j++) {
      const ox = -1.2 + (j % 4) * 0.8, oz = j < 4 ? -0.3 : 0.3;
      addPart(mats[(i + j) % 3], new T.SphereGeometry(0.11, 6, 5), matAt(bx + ox, 0.36, bz + oz));
    }
    flowerBeds += 1;
  }

  /* ---------- Floodlights (4 poles round the plaza, aimed at the tower) ---------- */
  const floodSpots = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    floodSpots.push([cx + 26 * Math.sin(a), cz + 26 * Math.cos(a)]);
  }
  let floodlights = 0;
  for (const [px, pz] of floodSpots) {
    addPart(darkMetalMat, new T.CylinderGeometry(0.12, 0.16, 5.0, 6), matAt(px, 2.5, pz));
    // Glowing head (warm emissive panel box, tilted toward the tower).
    const dx = cx - px, dz = cz - pz;
    const ry = Math.atan2(dx, dz);
    addBox(floodMat, px, 5.2, pz, 1.0, 0.7, 0.35, ry);
    addCol(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3);
    floodlights += 1;
  }

  /* ---------- Entrance gate + signs ---------- */
  // Gate pillars flanking the south entrance (main path start).
  addBox(marbleMat, -154.5, 2.0, -160, 1.0, 4.0, 1.0);
  addCol(-155.0, -154.0, -160.5, -159.5);
  addBox(marbleMat, -145.5, 2.0, -160, 1.0, 4.0, 1.0);
  addCol(-146.0, -145.0, -160.5, -159.5);
  addBox(goldMat, -154.5, 4.15, -160, 1.2, 0.3, 1.2);
  addBox(goldMat, -145.5, 4.15, -160, 1.2, 0.3, 1.2);
  // Sign posts (collide) + EN+UR sign between the pillars.
  for (const px of [-153.4, -146.6]) {
    addBox(woodMat, px, 1.3, -162.5, 0.16, 2.6, 0.16);
    addCol(px - 0.15, px + 0.15, -162.65, -162.35);
  }
  sign('GREATER IQBAL PARK', '#ffd27a', -150, 2.9, -162.5, 0, 7, 'گریٹر اقبال پارک');
  // Tower sign on the plaza, south of the tower, facing the entrance.
  for (const px of [-141.4, -138.6]) {
    addBox(woodMat, px, 1.3, -200, 0.16, 2.6, 0.16);
    addCol(px - 0.15, px + 0.15, -200.15, -199.85);
  }
  sign('MINAR-E-PAKISTAN', '#ffd27a', -140, 2.9, -200, 0, 5, 'مینارِ پاکستان');

  /* ---------- Tower collider (petal base blocks walking through) ---------- */
  addCol(cx - 7.5, cx + 7.5, cz - 7.5, cz + 7.5);

  /* ---------- Update + animation toggle ---------- */
  let animEnabled = true;
  function setAnimationEnabled(on) { animEnabled = !!on; }
  // Wave the flag cloth: amplitude grows from the hoist (fixed at the
  // pole) to the fly end, two travelling sines. Cheap: 13 x 9 verts.
  function waveFlag(t) {
    const arr = flagPos.array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = flagBase[i], by = flagBase[i + 1];
      const u = (bx + MINAR.flagW / 2) / MINAR.flagW; // 0 hoist -> 1 fly end
      arr[i + 2] = 0.22 * u * Math.sin(2.0 * bx - t * 5.5)
        + 0.08 * u * Math.sin(4.0 * bx - t * 8.0 + 1.0);
      arr[i + 1] = by + 0.03 * u * Math.sin(3.0 * bx - t * 6.5);
    }
    flagPos.needsUpdate = true;
    flagGeo.computeVertexNormals();
  }
  function update(dt, elapsed = 0) {
    if (!animEnabled) return;
    waveFlag(elapsed);
  }

  return {
    colliders,
    zones: [],
    doors: [],
    pois: [MINAR_POI, PARK_POI],
    counts: {
      boxes, tris: Math.round(tris), signs, colliders: colliders.length,
      trees, benches, lamps, flowerBeds, floodlights,
      balconies: 5, petals: 10, platforms: 4,
      towerHeight: MINAR.totalHeightWithFlag, domeTipY: MINAR.domeTipY,
      flagW: MINAR.flagW, flagH: MINAR.flagH,
    },
    facadeMats: [floodMat, lampGlowMat],
    minar: MINAR,
    park: PARK,
    flag: { mesh: flagMesh, geometry: flagGeo, material: flagMat, texture: flagTex },
    flagWave: waveFlag,
    update,
    setAnimationEnabled,
    isInsidePark,
  };
}
