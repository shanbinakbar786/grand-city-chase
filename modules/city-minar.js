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
import { placeFurniture } from './city-furniture.js'; // R27: real GLB playground/benches/trees/houses

// ---------------------------------------------------------------------------
// Data: site + identity
// ---------------------------------------------------------------------------
export const MINAR = {
  id: 'minar',
  name: 'Minar-e-Pakistan',
  nameUr: 'مینارِ پاکستان',
  cx: -150, cz: -220,     // tower centre (= park centre)
  // Real proportions, game scale: base 8 m + tower 62 m = 70 m total.
  platformH: 3.2,         // R27: raised star base + 4 stone/marble platforms
  petalH: 9,              // ten large unfolding flower petals
  shaftBaseY: 3.2, shaftH: 52, shaftR0: 4.65, shaftR1: 1.45,
  domeY: 55.2, domeR: 1.8,
  domeTipY: 57,
  poleTopY: 66,           // R27: taller pole for a clearly visible flag
  flagW: 7.5, flagH: 5,   // R27: substantially bigger 3D waving flag
  balconies: 3,
  totalHeightWithFlag: 66,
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
  const marbleDoubleMat = marbleMat.clone();
  marbleDoubleMat.side = T.DoubleSide;
  marbleDoubleMat.emissive = new T.Color(0x24211b);
  marbleDoubleMat.emissiveIntensity = 0.28;
  const inscriptionMat = new T.MeshStandardMaterial({ color: 0x35413a, roughness: 0.75 });
  // Pale cream shaft body: the real tower reads white/pale marble from
  // distance. A whisper of emissive keeps the shaded side from crushing
  // to black under the game's day lighting without looking self-lit.
  const shaftMat = new T.MeshStandardMaterial({
    color: 0xece4d3, roughness: 0.62, metalness: 0,
    emissive: 0x211e18, emissiveIntensity: 0.3, envMapIntensity: 0.3,
  });
  // Recessed patterned panels only — narrow, muted grey-brown strips
  // between the marble ribs, never the whole shaft surface.
  const darkPanelMat = new T.MeshStandardMaterial({ color: 0x4b4a44, roughness: 0.72, metalness: 0.05 });
  const darkDomeMat = new T.MeshStandardMaterial({ color: 0x20262d, roughness: 0.38, metalness: 0.55 });
  const hedgeMat = new T.MeshStandardMaterial({ color: 0x1f6b35, roughness: 1 });
  const playSurfaceMat = new T.MeshStandardMaterial({ color: 0xb7654d, roughness: 1 });
  const sandMat = new T.MeshStandardMaterial({ color: 0xd8bd87, roughness: 1 });
  const brickMat = new T.MeshStandardMaterial({ color: 0xa9715a, roughness: 1 }); // Design 1 brick paths
  const asphaltMat = new T.MeshStandardMaterial({ color: 0x33373d, roughness: 1 }); // bungalow roads

  // Indexed five-pointed-star prism for the real Minar base. Custom
  // geometry keeps position/normal/uv + an index so it can safely share
  // the world's merged-geometry buckets.
  function starPrismGeometry(outerR, innerR, height) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const pos = [], uv = [], idx = [];
    // bottom centre, top centre, bottom ring, top ring
    pos.push(0, 0, 0, 0, height, 0); uv.push(0.5, 0.5, 0.5, 0.5);
    for (const [x, z] of pts) { pos.push(x, 0, z); uv.push(x / outerR / 2 + 0.5, z / outerR / 2 + 0.5); }
    for (const [x, z] of pts) { pos.push(x, height, z); uv.push(x / outerR / 2 + 0.5, z / outerR / 2 + 0.5); }
    for (let i = 0; i < 10; i++) {
      const n = (i + 1) % 10;
      idx.push(0, 2 + n, 2 + i);                 // bottom
      idx.push(1, 12 + i, 12 + n);               // top
      idx.push(2 + i, 2 + n, 12 + n, 2 + i, 12 + n, 12 + i); // side
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // Petal centre-line radius at height fraction v (shared by the petal
  // sheet and its raised rib so the rib always sits on the sheet).
  // R31 refine: feet spread wide, waist pinches in, then the upper lip
  // curls outward much more strongly (tip r ~8.15) like the reference.
  function petalBow(v) {
    return 7.2 - 3.0 * Math.sin(Math.PI * Math.min(1, v * 0.92)) + 1.7 * v * v * v;
  }
  // Curved, tapered flower petal: narrow at the foot, broad through the
  // middle, pointed at the tip and bowed outward like the real base.
  function petalGeometry() {
    const rows = 13, cols = 7, pos = [], uv = [], idx = [];
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1);
      const halfW = 0.5 + 2.1 * Math.sin(Math.PI * Math.min(1, 0.08 + v * 0.86));
      const y = v * MINAR.petalH;
      // Owner reference: broad arched calyx — feet spread wide, waist
      // curves inward, upper lip flares out again.
      const bow = petalBow(v);
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1) * 2 - 1;
        pos.push(u * halfW, y, bow - Math.abs(u) * Math.abs(u) * 0.85);
        uv.push(i / (cols - 1), v);
      }
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const { cx, cz } = MINAR;

  /* ---------- Park ground: lawn base, paths, plaza, ring path ---------- */
  // Lawn base covers the whole 100 x 120 m rect; paths + plaza sit on top.
  addBox(grassMat, cx, 0.04, cz, 100, 0.08, 120);
  // N-S main path north of the tower plaza, 6 m wide. South of the
  // plaza the owner-selected Design 1 layout takes over: a central
  // red/white star flower-bed axis flanked by twin brick paths, pond
  // + palms on the west (left from the gate), playground on the east.
  addBox(pathMat, cx, 0.07, -250, 6, 0.06, 60);
  addBox(brickMat, cx, 0.07, -163.5, 6, 0.06, 7); // gate stub -> entrance plaza
  addBox(brickMat, -161, 0.075, -184, 4.5, 0.055, 36); // west brick path
  addBox(brickMat, -139, 0.075, -184, 4.5, 0.055, 36); // east brick path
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
  addPart(brickMat, new T.CylinderGeometry(6.5, 6.5, 0.12, 24), matAt(cx, 0.06, -168.5));
  // R27: perimeter + diagonal garden paths so the lawns read as a real
  // designed park rather than four empty green rectangles.
  addBox(pathMat, cx, 0.075, -276, 92, 0.05, 3.2);
  addBox(pathMat, cx, 0.075, -164, 92, 0.05, 3.2);
  addBox(pathMat, -196, 0.075, cz, 3.2, 0.05, 112);
  addBox(pathMat, -104, 0.075, cz, 3.2, 0.05, 112);
  for (const [px, pz, ry] of [[-176, -246, 0.72], [-124, -246, -0.72]]) { // north diagonals only; south is Design 1 axis
    addBox(pathMat, px, 0.072, pz, 3, 0.045, 48, ry);
  }

  /* ---------- Minar: five-pointed-star base + 4 platforms ---------- */
  // The real monument stands on a five-pointed-star platform between
  // crescent pools; the four platform levels progress from rough stone
  // to polished white marble.
  addPart(stoneMat1, starPrismGeometry(19, 12.5, 0.8), matAt(cx, 0.05, cz));
  addPart(stoneMat2, starPrismGeometry(16.5, 11, 0.75), matAt(cx, 0.85, cz));
  addPart(stoneMat3, starPrismGeometry(14, 9.6, 0.75), matAt(cx, 1.6, cz));
  addPart(marbleMat, starPrismGeometry(11.8, 8.4, 0.85), matAt(cx, 2.35, cz));
  // Broad entrance stair on the south face, aligned with the main path.
  for (let i = 0; i < 5; i++) {
    addBox(i < 2 ? stoneMat2 : marbleMat, cx, 0.28 + i * 0.58, cz + 15.8 - i * 1.15,
      7.5 - i * 0.35, 0.56, 1.25);
  }
  // Ten commemorative plaques around the base, with dark inscription lines.
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + Math.PI / 10;
    const px = cx + Math.sin(a) * 8.15, pz = cz + Math.cos(a) * 8.15;
    addBox(marbleMat, px, 4.25, pz, 1.35, 2.15, 0.22, a);
    for (let line = 0; line < 4; line++) {
      const lx = px + Math.sin(a) * 0.14, lz = pz + Math.cos(a) * 0.14;
      addBox(inscriptionMat, lx, 4.85 - line * 0.38, lz, 0.92, 0.07, 0.035, a);
    }
  }

  /* ---------- Minar: ten large unfolding flower petals ---------- */
  const petalGeo = petalGeometry();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const m = new T.Matrix4().makeRotationY(a);
    m.setPosition(cx, 3.05, cz);
    addPart(marbleDoubleMat, petalGeo, m);
    // Raised central rib on each petal, in 4 segments that follow the
    // petalBow curve exactly (foot -> waist -> flared lip).
    for (let s = 0; s < 4; s++) {
      const v0 = s / 4, v1 = (s + 1) / 4;
      const dy = (v1 - v0) * MINAR.petalH;
      const dr = petalBow(v1) - petalBow(v0);
      const rMid = (petalBow(v0) + petalBow(v1)) / 2 + 0.05;
      const rib = new T.Matrix4().makeRotationY(a);
      rib.multiply(new T.Matrix4().makeRotationX(Math.atan2(dr, dy)));
      rib.multiply(new T.Matrix4().makeScale(0.17, Math.hypot(dy, dr) + 0.18, 0.17));
      rib.setPosition(cx + Math.sin(a) * rMid,
        3.05 + (v0 + v1) / 2 * MINAR.petalH, cz + Math.cos(a) * rMid);
      addPart(marbleMat, boxGeo, rib);
    }
  }
  addPart(marbleMat, new T.CylinderGeometry(4.9, 6.1, 1.5, 20), matAt(cx, 3.65, cz));

  /* ---------- Minar: fluted tapering shaft + restrained balconies ---------- */
  // Lathe profile gives the real tower's concave, flower-to-shaft taper
  // instead of a plain traffic-cone silhouette.
  // R31 refine: slightly slimmer concave taper, and the shaft now ends
  // at the big upper ring (y ~50.2) so the narrower lantern above it
  // is actually visible, as in the reference (it was buried inside
  // the lathe before).
  const shaftProfile = [
    [4.65, 0], [4.38, 3], [3.92, 9], [3.48, 17], [3.05, 26],
    [2.64, 35], [2.24, 43], [1.98, 47],
  ].map(([r, y]) => new T.Vector2(r, y));
  // Owner reference shows an OPEN ribbed shaft, but the tower still
  // reads WHITE/pale marble overall: pale shaft body + broad marble
  // ribs, with only narrow muted patterned panels recessed between.
  addPart(shaftMat, new T.LatheGeometry(shaftProfile, 36), matAt(cx, MINAR.shaftBaseY, cz));
  // Segmented strips follow the lathe taper exactly (the old straight
  // ribs were buried at the base and floated proud at the top).
  const shaftPts = [
    [4.65, 0], [4.38, 3], [3.92, 9], [3.48, 17], [3.05, 26],
    [2.64, 35], [2.24, 43], [1.98, 47],
  ];
  function shaftStrip(mat, a, widthScale, minW, depth, radialOff) {
    const ux = Math.sin(a), uz = Math.cos(a);       // radial
    const tx = Math.cos(a), tz = -Math.sin(a);      // tangent
    for (let s = 0; s < shaftPts.length - 1; s++) {
      const [r0, y0] = shaftPts[s];
      const [r1, y1] = shaftPts[s + 1];
      const rMid = (r0 + r1) / 2;
      const dy = y1 - y0, dr = r1 - r0;
      const len = Math.hypot(dy, dr);
      // Basis: x = tangent*width, y = along-slope*(len+overlap),
      // z = surface normal*depth.
      const yx = ux * dr / len, yy = dy / len, yz = uz * dr / len;
      let zx = yy * tz - yz * 0, zy = yz * tx - yx * tz, zz = yx * 0 - yy * tx;
      const zl = Math.hypot(zx, zy, zz) || 1;
      zx /= zl; zy /= zl; zz /= zl;
      if (zx * ux + zz * uz < 0) { zx = -zx; zy = -zy; zz = -zz; }
      const w = Math.max(minW, rMid * widthScale);
      const m = new T.Matrix4().makeBasis(
        new T.Vector3(tx * w, 0, tz * w),
        new T.Vector3(yx * (len + 0.1), yy * (len + 0.1), yz * (len + 0.1)),
        new T.Vector3(zx * depth, zy * depth, zz * depth));
      m.setPosition(cx + ux * (rMid + radialOff),
        MINAR.shaftBaseY + (y0 + y1) / 2, cz + uz * (rMid + radialOff));
      addPart(mat, boxGeo, m);
    }
  }
  for (let i = 0; i < 10; i++) {
    // Narrow muted panel strip centred between each pair of ribs.
    shaftStrip(darkPanelMat, i / 10 * Math.PI * 2, 0.11, 0.3, 0.1, 0.035);
    // Broad pale marble rib/fin (reference: wide white fins dominate).
    shaftStrip(marbleMat, i / 10 * Math.PI * 2 + Math.PI / 10, 0.19, 0.42, 0.34, 0.1);
  }
  // Circular balcony/ring levels visible in the owner reference.
  // R31 refine: radii follow the slimmer shaft; the top ring is the
  // prominent balcony the lantern rises from (thicker, caps the lathe);
  // ring trim is marble now — the real tower has no gold rings.
  for (const [by, br, th] of [[22.5, 3.62, 0.34], [34, 2.98, 0.34], [50.45, 2.3, 0.52]]) {
    addPart(marbleMat, new T.CylinderGeometry(br, br - 0.24, th, 36), matAt(cx, by, cz));
    addPart(marbleMat, new T.TorusGeometry(br, 0.05, 6, 36),
      (() => { const m = new T.Matrix4().makeRotationX(Math.PI / 2); m.setPosition(cx, by + th / 2, cz); return m; })());
  }
  for (const [by, br] of [[12.4, 4.85], [16.4, 4.2], [44, 2.8]]) {
    addPart(marbleMat, new T.CylinderGeometry(br, br - 0.28, 0.42, 36), matAt(cx, by, cz));
    addPart(steelMat, new T.TorusGeometry(br - 0.08, 0.045, 6, 36),
      (() => { const m = new T.Matrix4().makeRotationX(Math.PI / 2); m.setPosition(cx, by + 0.78, cz); return m; })());
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      addBox(steelMat, cx + Math.sin(a) * (br - 0.08), by + 0.45,
        cz + Math.cos(a) * (br - 0.08), 0.055, 0.68, 0.055, a);
    }
  }

  /* ---------- Minar: upper lantern + dark dome/finial + flag pole ---------- */
  // Lantern: near-vertical narrow section above the big ring, pale
  // columns round muted panels, crown ring under the dome.
  addPart(darkPanelMat, new T.CylinderGeometry(1.22, 1.32, 4.7, 24), matAt(cx, 52.85, cz));
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    addBox(marbleMat, cx + Math.sin(a) * 1.4, 52.85, cz + Math.cos(a) * 1.4,
      0.34, 4.7, 0.34, a);
  }
  addPart(marbleMat, new T.CylinderGeometry(1.56, 1.48, 0.3, 28), matAt(cx, 54.62, cz));
  addPart(marbleMat, new T.CylinderGeometry(1.66, 1.52, 0.42, 28), matAt(cx, 55.15, cz));
  {
    // Dome narrowed to lantern width (x/z scale 0.82, height kept so
    // domeTipY is unchanged) — no more mushroom cap wider than lantern.
    const dome = new T.SphereGeometry(MINAR.domeR, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const dm = new T.Matrix4().makeScale(0.82, 1, 0.82);
    dm.setPosition(cx, MINAR.domeY, cz);
    addPart(darkDomeMat, dome, dm);
  }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const m = new T.Matrix4().makeRotationY(a);
    m.multiply(new T.Matrix4().makeRotationX(0.62));
    m.multiply(new T.Matrix4().makeScale(0.07, 1.75, 0.07));
    m.setPosition(cx + Math.sin(a) * 0.88, MINAR.domeY + 0.82, cz + Math.cos(a) * 0.88);
    addPart(darkDomeMat, boxGeo, m);
  }
  // Slim finial spike (reference: thin pinnacle, not a chunky cone).
  addPart(darkDomeMat, new T.ConeGeometry(0.13, 1.35, 8), matAt(cx, MINAR.domeY + MINAR.domeR + 0.62, cz));
  // Flag pole: slim steel pole from the dome to y 56.3.
  addPart(steelMat,
    new T.CylinderGeometry(0.09, 0.12, MINAR.poleTopY - MINAR.domeY, 8),
    matAt(cx, (MINAR.domeY + MINAR.poleTopY) / 2, cz));
  addPart(goldMat, new T.SphereGeometry(0.16, 8, 8), matAt(cx, MINAR.poleTopY + 0.1, cz));

  /* ---------- Pakistani flag (real flag, waving cloth, separate mesh) ---------- */
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 600; flagCanvas.height = 400;
  paintPakistanFlag(flagCanvas.getContext('2d'), 600, 400);
  const flagTex = new T.CanvasTexture(flagCanvas);
  flagTex.colorSpace = T.SRGBColorSpace;
  const flagMat = new T.MeshStandardMaterial({
    map: flagTex, side: T.DoubleSide, roughness: 0.85, metalness: 0,
  });
  const flagGeo = new T.PlaneGeometry(MINAR.flagW, MINAR.flagH, 24, 16);
  const flagMesh = new T.Mesh(flagGeo, flagMat);
  flagMesh.position.set(cx + MINAR.flagW / 2, 63.25, cz); // hoist edge at the pole
  flagMesh.castShadow = true;
  group.add(flagMesh);
  tris += triOf(flagGeo);
  const flagBase = flagGeo.attributes.position.array.slice(); // base positions for the wave
  const flagPos = flagGeo.attributes.position;

  /* ---------- Crescent pools (real Minar: red + green marble rims) ---------- */
  function crescentPool(startAngle, rimMat) {
    // Large facing crescent bands hugging the star platform (R27).
    const mk = (inner, outer, mat, y) => {
      const ring = new T.RingGeometry(inner, outer, 40, 1, startAngle, 2.25);
      const m = new T.Matrix4().makeRotationX(-Math.PI / 2);
      m.setPosition(cx, y, cz);
      addPart(mat, ring, m);
    };
    mk(18.4, 24.4, rimMat, 0.14);  // raised coloured-marble coping
    mk(19.1, 23.7, waterMat, 0.17); // water
  }
  crescentPool(-1.125, redMarbleMat);              // east pool, red marble
  crescentPool(Math.PI - 1.125, greenMarbleMat);   // west pool, green marble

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

  /* ---------- R27 park amenities: lake, play area, real GLB props ---------- */
  let playgrounds = 0, picnicTables = 0, parkKiosks = 0, lakeFountains = 0;
  // Artificial lake + musical fountain in the south-west quadrant,
  // echoing Greater Iqbal Park's lake/fountain without blocking paths.
  {
    const lakeX = -178, lakeZ = -188;
    const rim = new T.CylinderGeometry(11.6, 12.1, 0.34, 36);
    const rimM = new T.Matrix4().makeScale(1.32, 1, 0.78); rimM.setPosition(lakeX, 0.17, lakeZ);
    addPart(stoneMat3, rim, rimM);
    const water = new T.CylinderGeometry(11.1, 11.1, 0.12, 36);
    const waterM = new T.Matrix4().makeScale(1.32, 1, 0.78); waterM.setPosition(lakeX, 0.36, lakeZ);
    addPart(waterMat, water, waterM);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const jx = lakeX + Math.cos(a) * 5.8, jz = lakeZ + Math.sin(a) * 3.4;
      addPart(waterMat, new T.CylinderGeometry(0.07, 0.16, 2.4 + (i % 3) * 0.55, 6),
        matAt(jx, 1.55 + (i % 3) * 0.27, jz));
      addPart(waterMat, new T.SphereGeometry(0.24, 8, 6), matAt(jx, 2.85 + (i % 3) * 0.55, jz));
    }
    addPart(waterMat, new T.CylinderGeometry(0.1, 0.22, 4.4, 8), matAt(lakeX, 2.55, lakeZ));
    addPart(waterMat, new T.SphereGeometry(0.38, 10, 8), matAt(lakeX, 4.85, lakeZ));
    // Pond railing like the owner reference.
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2;
      const px = lakeX + Math.cos(a) * 15.7, pz = lakeZ + Math.sin(a) * 9.7;
      addBox(darkMetalMat, px, 0.62, pz, 0.09, 1.05, 0.09, -a);
      const a2 = (i + 1) / 36 * Math.PI * 2;
      const qx = lakeX + Math.cos(a2) * 15.7, qz = lakeZ + Math.sin(a2) * 9.7;
      const len = Math.hypot(qx - px, qz - pz);
      addBox(darkMetalMat, (px + qx) / 2, 1.08, (pz + qz) / 2,
        len, 0.07, 0.07, -Math.atan2(qz - pz, qx - px));
    }
    addCol(lakeX - 15.2, lakeX + 15.2, lakeZ - 9.2, lakeZ + 9.2);
    lakeFountains = 1;
  }
  // Children's play area in the south-east quadrant: real Vinish
  // playground GLB (swings/slides/play structure) + canopy swing.
  addBox(sandMat, -124, 0.1, -188, 32, 0.12, 25);
  addBox(playSurfaceMat, -124, 0.17, -188, 29, 0.08, 22);
  placeFurniture(group, 'assets/props/playground.glb', -121, 0.2, -190, 0, 0.72);
  addCol(-131.2, -110.8, -196.2, -183.8);
  placeFurniture(group, 'assets/props/seat-canopy-swing.glb', -137, 0.2, -179, Math.PI / 2);
  addCol(-138.4, -135.6, -180.6, -177.4);
  playgrounds = 1;
  // Picnic tables + park kiosk (real GLBs already credited in CREDITS.md).
  for (const [tx, tz, ry] of [[-176, -246, 0], [-164, -258, Math.PI / 2], [-124, -252, 0], [-112, -238, Math.PI / 2]]) {
    placeFurniture(group, 'assets/props/table-picnic.glb', tx, 0, tz, ry);
    addCol(tx - 1.1, tx + 1.1, tz - 1.1, tz + 1.1);
    picnicTables += 1;
  }
  placeFurniture(group, 'assets/props/kiosk-park.glb', -166, 0, -172, 0);
  addCol(-167.6, -164.4, -173.6, -170.4);
  parkKiosks = 1;
  // Low hedges define garden rooms while leaving path entrances open.
  for (const [hx, hz, hw, hd] of [
    [-178, -207, 34, 0.55], [-124, -207, 34, 0.55],
    [-178, -233, 34, 0.55], [-124, -233, 34, 0.55],
    [-193, -188, 0.55, 30], [-107, -188, 0.55, 30],
  ]) addBox(hedgeMat, hx, 0.42, hz, hw, 0.84, hd);

  /* ---------- Trees (real decimated Vinish GLBs, R27) ---------- */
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
  treeSpots.push([-188, -206], [-162, -202], [-142, -204], [-110, -204]);
  treeSpots.push([-188, -238], [-160, -262], [-140, -262], [-112, -262]);
  let trees = 0;
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz] = treeSpots[i];
    const file = i % 2 === 0 ? 'vinish-maple-dec2500' : 'vinish-oak-dec2500';
    placeFurniture(group, 'assets/trees/' + file + '.glb', tx, 0, tz, (i % 5) * 0.63, 0.52 + (i % 3) * 0.05);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
    trees += 1;
  }

  /* ---------- Benches (along the paths, facing the path) ---------- */
  const benchSpots = [
    [-160, -180, Math.PI / 2], [-140, -190, -Math.PI / 2],
    [-160, -196, Math.PI / 2], [-154.5, -238, Math.PI / 2],
    [-145.5, -250, -Math.PI / 2], [-154.5, -262, Math.PI / 2],
    [-188, -216.5, Math.PI], [-168, -216.5, Math.PI],
    [-132, -216.5, Math.PI], [-112, -216.5, Math.PI],
    [-188, -223.5, 0], [-168, -223.5, 0],
    [-132, -223.5, 0], [-112, -223.5, 0],
    [-178, -202.5, 0], [-124, -202.5, 0],
    [-178, -173.5, Math.PI], [-124, -173.5, Math.PI],
  ];
  let benches = 0;
  for (const [bx, bz, ry] of benchSpots) {
    placeFurniture(group, 'assets/props/bench-park.glb', bx, 0, bz, ry);
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    addCol(bx - (c * 0.95 + s * 0.3), bx + (c * 0.95 + s * 0.3),
      bz - (s * 0.95 + c * 0.3), bz + (s * 0.95 + c * 0.3));
    benches += 1;
  }

  /* ---------- Lamps (along the paths, warm glow at night) ---------- */
  const lampSpots = [
    [-163.5, -172], [-141.8, -172], [-163.5, -198], [-141.8, -198], [-145.5, -215],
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
  // Owner references: large circular red/pink/white patterned beds.
  const flowerWhiteMat = new T.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.7 });
  for (const [bx, bz] of [[-184, -258], [-116, -258], [-184, -170], [-116, -170]]) {
    addPart(soilMat, new T.CylinderGeometry(4.8, 5.0, 0.28, 28), matAt(bx, 0.14, bz));
    const ringMats = [flowerRedMat, flowerPinkMat, flowerWhiteMat, flowerRedMat];
    for (let ring = 0; ring < 4; ring++) {
      const rr = 1.0 + ring * 1.05, n = 10 + ring * 7;
      for (let j = 0; j < n; j++) {
        const a = j / n * Math.PI * 2 + ring * 0.24;
        addPart(ringMats[(ring + j) % ringMats.length],
          new T.SphereGeometry(0.17, 6, 5),
          matAt(bx + Math.cos(a) * rr, 0.42, bz + Math.sin(a) * rr));
      }
    }
    flowerBeds += 1;
  }
  // Owner-selected Design 1: central axis of red/white star-pattern
  // flower beds with hedge borders between the twin brick paths,
  // running from the entrance plaza toward the Minar.
  let starFlowerBeds = 0;
  for (const bz of [-195.5, -187, -178.5]) {
    addBox(grassMat, cx, 0.1, bz, 14.5, 0.1, 7.6); // lawn panel
    // Hedge border (four low boxes, entrances at the path sides).
    addBox(hedgeMat, cx, 0.34, bz - 3.65, 14.5, 0.55, 0.5);
    addBox(hedgeMat, cx, 0.34, bz + 3.65, 14.5, 0.55, 0.5);
    addBox(hedgeMat, cx - 7.0, 0.34, bz, 0.5, 0.55, 7.6);
    addBox(hedgeMat, cx + 7.0, 0.34, bz, 0.5, 0.55, 7.6);
    // White star underlay, red star on top, red centre — flattened
    // five-pointed stars like the Design 1 flower pattern.
    const whiteStar = new T.Matrix4().makeScale(1, 1, 0.5);
    whiteStar.setPosition(cx, 0.16, bz);
    addPart(flowerWhiteMat, starPrismGeometry(6.6, 3.5, 0.16), whiteStar);
    const redStar = new T.Matrix4().makeScale(1, 1, 0.5);
    redStar.setPosition(cx, 0.3, bz);
    addPart(flowerRedMat, starPrismGeometry(5.4, 2.8, 0.16), redStar);
    addPart(flowerRedMat, new T.CylinderGeometry(0.85, 0.85, 0.2, 12), matAt(cx, 0.42, bz));
    // Flower dots along the white star points for texture.
    for (let j = 0; j < 10; j++) {
      const a = -Math.PI / 2 + j * Math.PI / 5;
      const r = j % 2 === 0 ? 6.1 : 3.3;
      addPart(j % 2 === 0 ? flowerWhiteMat : flowerRedMat,
        new T.SphereGeometry(0.2, 6, 5),
        matAt(cx + Math.cos(a) * r, 0.42, bz + Math.sin(a) * r * 0.5));
    }
    flowerBeds += 1;
    starFlowerBeds += 1;
  }
  // Palm trees around lake/entrance, as in owner park references.
  for (const [px, pz] of [[-194, -202], [-162, -202], [-162, -174], [-138, -166]]) {
    placeFurniture(group, 'assets/trees/mint-palm.glb', px, 0, pz, px * 0.01, 0.48);
    addCol(px - 0.35, px + 0.35, pz - 0.35, pz + 0.35);
    trees += 1;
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

  /* ---------- Surrounding houses/buildings (R27) ---------- */
  // Building Design 1: modern two/three-storey Pakistani houses
  // (townhouse/villa/apartment GLBs, boundary walls + gates + trees).
  // Fill the empty plots east and south of the park with real GLB
  // houses/buildings already licence-recorded in CREDITS.md. They sit
  // outside the park, clear of the z=-100 road and village houses.
  let surroundingBuildings = 0;
  const surroundingSpots = [
    // East frontage (audit-safe; E-W park exit gap z -228..-212 open).
    ['assets/ets2/lowpoly-townhouse.glb', -88, -264, -Math.PI / 2, 0.62, 5, 6],
    ['assets/ets2/lowpoly-apartment-dec8000.glb', -88, -244, -Math.PI / 2, 0.58, 5, 6],
    ['assets/ets2/lowpoly-villa.glb', -88, -196, -Math.PI / 2, 0.8, 5, 6],
    ['assets/ets2/lowpoly-townhouse.glb', -88, -176, -Math.PI / 2, 0.62, 5, 6],
    // South frontage; gate vista x -158..-142 stays open.
    ['assets/ets2/lowpoly-villa.glb', -188, -138, Math.PI, 0.8, 6, 5],
    ['assets/ets2/lowpoly-townhouse.glb', -168, -138, Math.PI, 0.62, 6, 5],
    ['assets/ets2/lowpoly-apartment-dec8000.glb', -132, -138, Math.PI, 0.58, 6, 5],
    ['assets/ets2/lowpoly-townhouse.glb', -112, -138, Math.PI, 0.62, 6, 5],
    // North of ring road, facing park.
    ['assets/ets2/lowpoly-townhouse.glb', -188, -320, 0, 0.62, 6, 5],
    ['assets/ets2/lowpoly-townhouse.glb', -168, -320, 0, 0.62, 6, 5],
    ['assets/ets2/lowpoly-apartment-dec8000.glb', -148, -320, 0, 0.58, 6, 5],
    ['assets/ets2/lowpoly-townhouse.glb', -128, -320, 0, 0.62, 6, 5],
    ['assets/ets2/lowpoly-villa.glb', -108, -320, 0, 0.8, 6, 5],
  ];
  for (const [file, bx, bz, ry, scale, halfW, halfD] of surroundingSpots) {
    placeFurniture(group, file, bx, 0, bz, ry, scale);
    const rotated = Math.abs(Math.sin(ry)) > 0.5;
    const hw = rotated ? halfD : halfW, hd = rotated ? halfW : halfD;
    addCol(bx - hw, bx + hw, bz - hd, bz + hd);
    surroundingBuildings += 1;
    // Building Design 1 (modern Pakistani houses): boundary wall +
    // dark metal gate + pillars on the park-facing frontage, tree beside.
    const fx = Math.sin(ry), fz = Math.cos(ry); // facing dir (toward park/road)
    const wx = bx + fx * (hd + 1.6), wz = bz + fz * (hd + 1.6);
    const wallLen = (rotated ? hd : hw) * 2 + 2;
    addBox(stoneMat3, wx, 0.85, wz, rotated ? 0.35 : wallLen, 1.7, rotated ? wallLen : 0.35);
    addBox(darkMetalMat, wx, 0.95, wz, rotated ? 0.42 : 3.4, 1.9, rotated ? 3.4 : 0.42);
    for (const sgn of [-1, 1]) {
      const px = rotated ? wx : wx + sgn * 2.0, pz = rotated ? wz + sgn * 2.0 : wz;
      addBox(marbleMat, px, 1.05, pz, 0.55, 2.1, 0.55);
    }
    const tx = bx + (rotated ? 0 : hw + 2.2), tz = bz + (rotated ? hd + 2.2 : 0);
    placeFurniture(group, 'assets/trees/vinish-maple-dec2500.glb', tx, 0, tz, bx * 0.01, 0.5);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
    trees += 1;
  }

  /* ---------- Bungalow roads, street lights, parked vehicles ---------- */
  // Owner expanded order 21:09: roads in front of the bungalows with
  // street lights that turn on automatically at night (lampGlowMat is
  // in facadeMats, driven by world day/night), and parked real 3D
  // vehicles in the driveways — unbranded sports car, 125-style and
  // CD70-style bikes, sedan, SUV, hatchback (all licence-recorded GLBs,
  // already in SW CORE). Boundary walls/gates have no collider, so the
  // player can walk through the gate into the front yard and around
  // each bungalow (GLBs are exterior shells, no interior).
  let streetLights = 0, parkedVehicles = 0;
  addBox(asphaltMat, -96.5, 0.05, -220, 7, 0.06, 112);   // east road
  addBox(asphaltMat, -150, 0.05, -150.5, 104, 0.06, 7);  // south road
  addBox(asphaltMat, -150, 0.05, -306.5, 104, 0.06, 7);  // north road
  const streetLightSpots = [];
  for (const lz of [-268, -244, -220, -196, -172]) streetLightSpots.push([-93.5, lz]);
  for (const lx of [-190, -166, -142, -118]) streetLightSpots.push([lx, -153.5]);
  for (const lx of [-190, -166, -142, -118]) streetLightSpots.push([lx, -303.5]);
  for (const [lx, lz] of streetLightSpots) {
    addPart(darkMetalMat, new T.CylinderGeometry(0.09, 0.13, 5.2, 6), matAt(lx, 2.6, lz));
    addPart(lampGlowMat, new T.SphereGeometry(0.26, 10, 8), matAt(lx, 5.35, lz));
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    streetLights += 1;
  }
  const parkedSpots = [
    // [file, x, z, ry] — driveway aprons in front of bungalow gates
    ['assets/vehicles/vinish-sports.glb', -96.8, -264, -Math.PI / 2], // unbranded sports car
    ['assets/vehicles/vinish-bike-125.glb', -95.2, -196, -Math.PI / 2], // 125-style bike
    ['assets/vehicles/vinish-bike-70.glb', -168, -146.8, Math.PI], // CD70-style bike
    ['assets/vehicles/vinish-sedan.glb', -132, -148.6, Math.PI],
    ['assets/vehicles/vinish-suv.glb', -148, -308.4, 0],
    ['assets/vehicles/vinish-hatchback.glb', -128, -308.4, 0],
  ];
  for (const [file, vx, vz, ry] of parkedSpots) {
    placeFurniture(group, file, vx, 0.08, vz, ry);
    const rotated = Math.abs(Math.sin(ry)) > 0.5;
    addCol(vx - (rotated ? 2.3 : 1.0), vx + (rotated ? 2.3 : 1.0),
      vz - (rotated ? 1.0 : 2.3), vz + (rotated ? 1.0 : 2.3));
    parkedVehicles += 1;
  }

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
      arr[i + 2] = 0.52 * u * Math.sin(1.35 * bx - t * 5.5)
        + 0.18 * u * Math.sin(2.7 * bx - t * 8.0 + 1.0);
      arr[i + 1] = by + 0.09 * u * Math.sin(1.8 * bx - t * 6.5);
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
      trees, benches, lamps, flowerBeds, starFlowerBeds, floodlights,
      playgrounds, picnicTables, parkKiosks, lakeFountains,
      surroundingBuildings, streetLights, parkedVehicles,
      balconies: MINAR.balconies, petals: 10, platforms: 4,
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
