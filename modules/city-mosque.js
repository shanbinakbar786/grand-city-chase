// ============================================================================
// Grand City Chase — JAMIA MASJID GRAND CITY (Worker R14-W14, Round 14)
// ----------------------------------------------------------------------------
// Owner order 3 Dec 2026 ~14:53 PKT (R14 Addition 5): our game is a Muslim
// game, so it MUST have a mosque — beautiful exterior + beautiful interior,
// NPCs go inside to pray, the player can pray too.
//
//   import { buildMosque, MOSQUE, MOSQUE_POI, MOSQUE_DOOR,
//            PRAYER_CYCLE, prayerBowK, isInsideMosqueHall,
//            createPrayerCap, createTasbih } from './city-mosque.js';
//   buildMosque(ctx) -> {
//     colliders, zones, doors, pois, counts, facadeMats,
//     mosque, domeSource(), glbPlaced(), npcs, prayingNPCs, walkingNPCs,
//     update(dt, elapsed), setAnimationEnabled(on), setPlayerPosition(x, z),
//     isInsideHall(x, z) }
//
// SITE (surveyed 3 Dec 2026, headless world build — 1,837 colliders):
//   centre (65, -60), hall 22 x 22 m, door faces SOUTH (+z, toward the
//   EW avenue / city centre). The plot x 50..80, z -74..-36 is collider-
//   free (nearest: EW-frontage shops z -19..-10, a lamp post (60,-104.6),
//   downtown houses x 24..36) and road-free (nearest roads: EW avenue
//   z +/-5, NS avenue x +/-5, northern ring z -100, mall link x 130).
//   Downtown edge, 55 m east of the centre, next to the mall — where the
//   people are. terrainHeight is 0.0 here (flat city ground).
//
// EXTERIOR: the real Mint "Domed Stone Mosque" GLB (mint.gg, CC0, 19,040
//   tris, 1 mesh, 2.9 MB — see CREDITS.md) scaled x9 on the roof as the
//   dome crown: white dome + gold finial + 2 stone minarets with white
//   conical caps. It is a SOLID single mesh (no doorway, no interior),
//   so the enterable prayer hall is built procedurally underneath it:
//   cream walls, arched entrance, pointed-arch frame + gold crescent,
//   arched windows (warm-lit at night), 2 more procedural stone
//   minarets framing the entrance (4 minarets total), courtyard with
//   ablution fountain, cypress trees, lamps, and the EN+UR sign.
//   If the GLB is not preloaded (browser preload missed / harness
//   without cachedGLBs), a PROCEDURAL dome + 2 roof minarets are built
//   instead and swapped for the GLB the moment it loads in the
//   background — the mosque is never domeless.
//
// INTERIOR (enterable, walk in like the houses): prayer hall with 5
//   carpet rows (red + gold edge), mihrab (arched niche, teal + gold)
//   on the north wall, minbar (stepped pulpit) beside it, 4 hanging
//   brass lamps (swaying, warm emissive at night), arched windows,
//   shoe rack by the door. Walls are thin AABBs with a DOORWAY GAP
//   (x 63..67) — the lintel has geometry but NO collider, same pattern
//   as the hospitals (city-civic.js).
//
// PRAYER: 5 NPCs pray inside (rows facing the mihrab / north), 2 more
//   walk the path avenue -> mosque door and back. Every praying man
//   wears a white prayer cap (topi) and holds a tasbih (prayer beads)
//   in his right hand. The prayer pose is shared with the player:
//   standing with hands folded, then a bow (ruku) — one 6 s cycle,
//   prayerBowK(t) is the single source of truth (characters.js +
//   mixamo.js + this module all read it). The PLAYER prays via
//   index.html (E inside the hall / life-panel Pray button — see the
//   wiring notes in r14-w14-notes.md).
//
// MATERIALS / BUCKETS — bulk geometry uses bucketAdd (indexed boxes /
//   cylinders / cones / spheres only — ShapeGeometry + ExtrudeGeometry
//   are NON-indexed, so the arch frames + crescents stay separate
//   meshes, never bucketed, or mergeGeometries would drop the bucket).
//   Local materials add one merged mesh each (wall, gold, carpet,
//   teal, stone, wood). litWindowMat + lampGlowMat are returned in
//   facadeMats so world.js drives their night emissive, same as the
//   hospitals. NO new PointLights (the game lights streets with
//   emissive + pools, not per-building lights).
//
// COLLIDERS — wall pieces with a doorway gap (mall clothes-shop
//   pattern); furniture that blocks walking (mihrab plinth, minbar,
//   shoe rack, fountain, minaret bases, sign posts, trees, lamps)
//   gets a small AABB. Carpet rows have NO collider (walkable).
//   Praying NPCs are solid via world.checkNPCCollision (mosque.npcs,
//   same pattern as the beachgoers) — they are NOT in world.npcs, so
//   the walker loop in world.js never touches them.
//
// No real brands/logos. No ads, no sign-in. No copied assets.
// ============================================================================

import { getCachedFurnitureGLB, loadFurnitureGLB } from './city-furniture.js';

const BOX_TRIS = 12; // BoxGeometry(1,1,1): 12 triangles

// ---------------------------------------------------------------------------
// Data: site + identity (the coordinator-proposed name; the owner can
// rename it later — this name is used in-game, on the sign + map, and
// in the notes).
// ---------------------------------------------------------------------------
export const MOSQUE = {
  id: 'mosque',
  name: 'Jamia Masjid Grand City',
  nameUr: 'جامع مسجد گرینڈ سٹی',
  cx: 65, cz: -60,       // hall centre
  w: 22, d: 22, h: 6,    // hall outer size + wall height
  wallT: 0.4,
  door: { x: 65, z: -49, gapX: [63, 67], gapW: 4, doorH: 3.4 },
  zone: { x: 65, z: -60, r: 7 },
  glb: 'assets/mosque/mint-domed-stone-mosque.glb',
  glbScale: 9,
  // Mint GLB native bounds: 1.6 (x) x 1.91 (y) x 1.59 (z) m; x9 ->
  // 14.4 m wide, 17.2 m tall on the 6.3 m roof (top ~23.5 m).
  roofY: 6.3,
};
export const MOSQUE_POI = {
  id: 'mosque', name: 'Jamia Masjid Grand City',
  nameUr: 'جامع مسجد گرینڈ سٹی', x: 65, z: -60, icon: '🕌',
};
// Door registry — same shape as city-interiors.js / city-civic.js.
// `position` = on the courtyard just outside the door;
// `insidePosition` = 1.5+ m inside, on walkable floor.
export const MOSQUE_DOOR = {
  id: 'mosque', label: 'Jamia Masjid Grand City', building: 'mosque',
  position: [65, 0, -45.5], insidePosition: [65, 0, -53],
};
export const MOSQUE_ZONE = {
  id: 'mosque', x: 65, z: -60, r: 7,
  label: 'Jamia Masjid Grand City', labelUr: 'جامع مسجد گرینڈ سٹی',
  action: 'mosque', door: MOSQUE_DOOR,
};

// Prayer cycle (seconds) — ONE cycle, shared by the NPCs here, the
// player pose in characters.js, and the skinned overlay in mixamo.js:
//   0.0–2.5  standing, hands folded
//   2.5–4.0  bow (ruku) — smooth down and back up
//   4.0–6.0  standing, hands folded
export const PRAYER_CYCLE = 6;
export function prayerBowK(t) {
  const c = ((t % PRAYER_CYCLE) + PRAYER_CYCLE) % PRAYER_CYCLE;
  if (c < 2.5 || c > 4.0) return 0;
  const u = (c - 2.5) / 1.5; // 0..1 across the bow
  const s = u < 0.27 ? u / 0.27 : u > 0.73 ? (1 - u) / 0.27 : 1;
  return s * s * (3 - 2 * s); // smoothstep
}
// Bow amount for the torso (radians) — same value everywhere.
export const PRAYER_BOW_RAD = 0.55;

// Is a world point inside the prayer hall (not the courtyard)?
export function isInsideMosqueHall(x, z) {
  return x >= 54 && x <= 76 && z >= -71 && z <= -49;
}

// ---------------------------------------------------------------------------
// Prayer cap (topi) + tasbih (prayer beads) — shared builders, used by
// the mosque NPCs here AND by the player prayer in index.html.
//   cap: white hemisphere/disc that sits on the head.
//   tasbih: a small bead loop (torus) + one end bead, for the hand.
// ---------------------------------------------------------------------------
export function createPrayerCap(T) {
  const capMat = new T.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.9 });
  const cap = new T.Mesh(new T.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  cap.scale.set(1, 0.62, 1);
  cap.castShadow = true;
  return cap;
}
export function createTasbih(T) {
  const g = new T.Group();
  const beadMat = new T.MeshStandardMaterial({ color: 0x4a2e12, roughness: 0.5 });
  const loop = new T.Mesh(new T.TorusGeometry(0.055, 0.011, 6, 14), beadMat);
  g.add(loop);
  const end = new T.Mesh(new T.SphereGeometry(0.018, 6, 6), beadMat);
  end.position.set(0, -0.075, 0);
  g.add(end);
  return g;
}

// ---------------------------------------------------------------------------
// Shapes (NON-indexed — always separate meshes, never bucketAdd).
// ---------------------------------------------------------------------------
function crescentGeometry(T) {
  const s = new T.Shape();
  s.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
  const hole = new T.Path();
  hole.absarc(0.20, 0.10, 0.42, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new T.ShapeGeometry(s, 24);
}
function pointedArchShape(T, w, h) {
  const s = new T.Shape();
  const hw = w / 2, springY = h * 0.55;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, springY);
  s.quadraticCurveTo(-hw, h * 0.92, 0, h);
  s.quadraticCurveTo(hw, h * 0.92, hw, springY);
  s.lineTo(hw, 0);
  s.closePath();
  return s;
}

export function buildMosque(ctx) {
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
  const wallMat = new T.MeshStandardMaterial({ color: 0xf5efe0, roughness: 0.85, envMapIntensity: 0.3 });
  const trimMat = new T.MeshStandardMaterial({ color: 0x0f6a5f, roughness: 0.7, envMapIntensity: 0.3 }); // teal trim
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7, envMapIntensity: 0.6 });
  const carpetMat = new T.MeshStandardMaterial({ color: 0x8e1f2f, roughness: 1 });
  const stoneMat = new T.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.9 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const whiteMat = new T.MeshStandardMaterial({ color: 0xf8f8f4, roughness: 0.7 });
  const darkGreenMat = new T.MeshStandardMaterial({ color: 0x1e4d2a, roughness: 1 });
  const waterMat = new T.MeshStandardMaterial({ color: 0x2e7fa8, roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.9 });
  // Night-lit windows + lamp glow — world.js drives emissiveIntensity
  // via facadeMats (same pattern as the hospitals).
  const litWindowMat = new T.MeshStandardMaterial({
    color: 0x2a3548, emissive: 0xffd27a, emissiveIntensity: 0.1,
    roughness: 0.25, metalness: 0.3,
  });
  const lampGlowMat = new T.MeshStandardMaterial({
    color: 0x8a6a2a, emissive: 0xffc46a, emissiveIntensity: 0.4,
    roughness: 0.4,
  });
  const brassMat = new T.MeshStandardMaterial({ color: 0xb08d3e, roughness: 0.35, metalness: 0.75 });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += BOX_TRIS;
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }
  function geoTris(geo) {
    return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
  }
  // Separate (non-bucket) mesh helper — for cylinders/cones/spheres
  // that must stay individual (animated lamps) or non-indexed shapes.
  function part(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    tris += geoTris(geo);
    return m;
  }
  function sign(text, color, x, y, z, rotY, w, subText) {
    if (!addSign) return;
    addSign(text, color, x, y, z, rotY, w, subText || '');
    signs += 1;
    tris += 2;
  }

  const { cx, cz, w, d, h, wallT } = MOSQUE;
  const hw = w / 2, hd = d / 2;
  const x0 = cx - hw, x1 = cx + hw;   // 54..76
  const z0 = cz - hd, z1 = cz + hd;   // -71..-49
  const [doorX0, doorX1] = MOSQUE.door.gapX; // 63..67
  const doorH = MOSQUE.door.doorH;    // 3.4

  /* ---------- Hall: floor, walls (doorway gap in the south wall), roof ---------- */
  addBox(ctx.mats.sidewalkMat, cx, 0.06, cz, w, 0.12, d); // marble-look floor
  // South wall (z = -49) with the doorway gap x 63..67.
  addBox(wallMat, (x0 + doorX0) / 2, h / 2, z1, doorX0 - x0, h, wallT);
  addCol(x0, doorX0, z1 - wallT / 2, z1 + wallT / 2);
  addBox(wallMat, (doorX1 + x1) / 2, h / 2, z1, x1 - doorX1, h, wallT);
  addCol(doorX1, x1, z1 - wallT / 2, z1 + wallT / 2);
  // Lintel above the door — geometry but NO collider (a 2D lintel
  // collider would seal the doorway, same rule as the hospitals).
  addBox(wallMat, cx, doorH + (h - doorH) / 2, z1, doorX1 - doorX0, h - doorH, wallT);
  // North wall (z = -71), west + east walls.
  addBox(wallMat, cx, h / 2, z0, w, h, wallT);
  addCol(x0, x1, z0 - wallT / 2, z0 + wallT / 2);
  addBox(wallMat, x0, h / 2, cz, wallT, h, d);
  addCol(x0 - wallT / 2, x0 + wallT / 2, z0, z1);
  addBox(wallMat, x1, h / 2, cz, wallT, h, d);
  addCol(x1 - wallT / 2, x1 + wallT / 2, z0, z1);
  // Roof slab + parapet.
  addBox(wallMat, cx, h + 0.15, cz, w, 0.3, d);
  addBox(wallMat, cx, h + 0.55, z0 + 0.15, w, 0.5, 0.3);
  addBox(wallMat, cx, h + 0.55, z1 - 0.15, w, 0.5, 0.3);
  addBox(wallMat, x0 + 0.15, h + 0.55, cz, 0.3, 0.5, d);
  addBox(wallMat, x1 - 0.15, h + 0.55, cz, 0.3, 0.5, d);
  // Ceiling beams (seen from inside).
  for (const bz of [-66, -60, -54]) addBox(wallMat, cx, h - 0.35, bz, w - 0.8, 0.3, 0.5);

  /* ---------- Arched entrance: pointed-arch frame + open door leaves ---------- */
  // Arch frame (extruded pointed arch, white) above the door, south face.
  const archGeo = new T.ExtrudeGeometry(pointedArchShape(T, 5.4, 2.4), { depth: 0.3, bevelEnabled: false });
  const arch = part(group, archGeo, whiteMat, cx, doorH, z1 + 0.25);
  arch.castShadow = true;
  // Teal band under the arch + gold crescent above it.
  addBox(trimMat, cx, doorH + 0.15, z1 + 0.28, 5.4, 0.3, 0.12);
  const crescent = part(group, crescentGeometry(T), goldMat, cx, 6.9, z1 + 0.3);
  crescent.scale.setScalar(1.5);
  // Door leaves, swung open (static, like the houses).
  addBox(woodMat, doorX0 + 0.25, 1.6, z1 + 0.9, 0.12, 3.2, 1.9, Math.PI / 3);
  addBox(woodMat, doorX1 - 0.25, 1.6, z1 + 0.9, 0.12, 3.2, 1.9, -Math.PI / 3);
  // Entrance steps.
  addBox(stoneMat, cx, 0.08, z1 + 0.9, 5.0, 0.16, 1.0);
  addBox(stoneMat, cx, 0.2, z1 + 0.55, 4.6, 0.16, 0.7);

  /* ---------- Arched windows (warm-lit at night) ---------- */
  const winGlassGeo = new T.BoxGeometry(1.4, 2.0, 0.1);
  const winTopGeo = new T.CircleGeometry(0.7, 16, 0, Math.PI);
  function archedWindow(x, z, ry) {
    // White frame + lit glass + semicircular arch top.
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const frame = new T.Mesh(boxGeo, whiteMat);
    frame.scale.set(1.8, 2.6, 0.14);
    frame.position.set(0, 3.4, 0);
    frame.castShadow = true;
    g.add(frame);
    const glass = new T.Mesh(winGlassGeo, litWindowMat);
    glass.position.set(0, 3.3, 0.03);
    g.add(glass);
    const top = new T.Mesh(winTopGeo, litWindowMat);
    top.position.set(0, 4.3, 0.03);
    g.add(top);
    group.add(g);
    tris += BOX_TRIS + geoTris(winGlassGeo) + geoTris(winTopGeo);
  }
  // East + west walls (face outward), 3 each. Offset 0.3 m so the
  // frame sits PROUD of the 0.4 m wall's outer face (0.05 m would
  // leave it embedded inside the wall, invisible).
  for (const wz of [-66, -60, -54]) {
    archedWindow(x1 + 0.3, wz, Math.PI / 2);
    archedWindow(x0 - 0.3, wz, -Math.PI / 2);
  }
  // North wall (flank the mihrab outside) + south wall (flank the door).
  archedWindow(58, z0 - 0.3, Math.PI);
  archedWindow(72, z0 - 0.3, Math.PI);
  archedWindow(57.5, z1 + 0.3, 0);
  archedWindow(72.5, z1 + 0.3, 0);

  /* ---------- Dome crown: Mint GLB, else procedural dome ---------- */
  const GLB_FILE = MOSQUE.glb;
  let domeSource = 'procedural';
  let procDomeGroup = null;
  function placeGLBDome(scene) {
    const clone = scene.clone();
    clone.position.set(cx, MOSQUE.roofY, cz);
    clone.scale.setScalar(MOSQUE.glbScale);
    clone.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    // R14 W14 FIX (harness): the Mint GLB's origin is at its vertical
    // CENTRE (local y -0.963..+0.943), NOT at its base. Placing the
    // clone at roofY put the stone base through the roof slab and
    // hanging inside the hall down to y -2.4, and the dome only
    // reached 14.8 m instead of 23.5 m. Measure the clone (bb.min.y
    // already includes the roofY offset) and lift it so its LOWEST
    // point sits on the roof: new y = roofY - (bb.min.y - roofY).
    clone.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(clone);
    if (Number.isFinite(bb.min.y)) clone.position.y = MOSQUE.roofY - (bb.min.y - MOSQUE.roofY);
    group.add(clone);
    domeSource = 'glb';
    return clone;
  }
  // One procedural minaret (stone shaft + balcony + white cone cap +
  // gold tip). Front pair always; roof pair only in fallback mode.
  function makeMinaret(x, z, baseY, height) {
    const g = new T.Group();
    g.position.set(x, baseY, z);
    const plinth = new T.Mesh(boxGeo, stoneMat);
    plinth.scale.set(1.4, 1.0, 1.4);
    plinth.position.y = 0.5;
    plinth.castShadow = true;
    g.add(plinth);
    const shaftH = height * 0.66;
    const shaft = new T.Mesh(new T.CylinderGeometry(0.42, 0.58, shaftH, 10), stoneMat);
    shaft.position.y = 1.0 + shaftH / 2;
    shaft.castShadow = true;
    g.add(shaft);
    const balcony = new T.Mesh(new T.CylinderGeometry(0.95, 0.85, 0.3, 10), stoneMat);
    balcony.position.y = 1.0 + shaftH + 0.15;
    balcony.castShadow = true;
    g.add(balcony);
    const upperH = height * 0.14;
    const upper = new T.Mesh(new T.CylinderGeometry(0.38, 0.42, upperH, 10), stoneMat);
    upper.position.y = 1.0 + shaftH + 0.3 + upperH / 2;
    upper.castShadow = true;
    g.add(upper);
    const capH = height * 0.13;
    const cap = new T.Mesh(new T.ConeGeometry(0.55, capH, 10), whiteMat);
    cap.position.y = 1.0 + shaftH + 0.3 + upperH + capH / 2;
    cap.castShadow = true;
    g.add(cap);
    const tip = new T.Mesh(new T.SphereGeometry(0.14, 8, 8), goldMat);
    tip.position.y = 1.0 + shaftH + 0.3 + upperH + capH + 0.1;
    g.add(tip);
    group.add(g);
    tris += BOX_TRIS + geoTris(shaft.geometry) + geoTris(balcony.geometry)
      + geoTris(upper.geometry) + geoTris(cap.geometry) + geoTris(tip.geometry);
    return g;
  }
  // Front minarets (always procedural — they frame the entrance).
  makeMinaret(54.6, -49.6, 0, 13.5);
  addCol(53.9, 55.3, -50.3, -48.9);
  makeMinaret(75.4, -49.6, 0, 13.5);
  addCol(74.7, 76.1, -50.3, -48.9);
  function buildProceduralDome() {
    const g = new T.Group();
    group.add(g);
    // Drum + white hemisphere dome on the roof centre.
    const drum = new T.Mesh(new T.CylinderGeometry(5.4, 5.6, 1.0, 20), wallMat);
    drum.position.set(cx, MOSQUE.roofY + 0.5, cz);
    drum.castShadow = true;
    g.add(drum);
    const dome = new T.Mesh(new T.SphereGeometry(5.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
    dome.position.set(cx, MOSQUE.roofY + 1.0, cz);
    dome.castShadow = true;
    g.add(dome);
    // Gold crescent finial on a pole above the dome.
    const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 1.4, 6), goldMat);
    pole.position.set(cx, MOSQUE.roofY + 1.0 + 5.2 + 0.7, cz);
    g.add(pole);
    const fin = new T.Mesh(crescentGeometry(T), goldMat);
    fin.position.set(cx, MOSQUE.roofY + 1.0 + 5.2 + 1.6, cz);
    fin.scale.setScalar(1.1);
    g.add(fin);
    // 2 roof minarets (same spacing as the Mint GLB's pair, +/-6.3 m).
    for (const s of [-1, 1]) {
      const mg = makeMinaret(cx + s * 6.3, cz, MOSQUE.roofY, 11);
      group.remove(mg);
      g.add(mg);
    }
    tris += geoTris(drum.geometry) + geoTris(dome.geometry)
      + geoTris(pole.geometry) + geoTris(fin.geometry);
    return g;
  }
  const cached = (ctx.cachedGLBs && ctx.cachedGLBs[GLB_FILE])
    || (typeof getCachedFurnitureGLB === 'function' ? getCachedFurnitureGLB(GLB_FILE) : null);
  if (cached) {
    placeGLBDome(cached);
  } else {
    procDomeGroup = buildProceduralDome();
    // Background swap: if the GLB loads later (browser preload racing
    // the world build), replace the procedural dome with the real one.
    try {
      loadFurnitureGLB(GLB_FILE).then((scene) => {
        if (!scene || domeSource === 'glb') return;
        if (procDomeGroup) { group.remove(procDomeGroup); procDomeGroup = null; }
        placeGLBDome(scene);
      }).catch(() => { /* procedural dome stays — never breaks the build */ });
    } catch (e) { /* procedural dome stays */ }
  }

  /* ---------- Courtyard: slab, ablution fountain, trees, lamps, sign ---------- */
  addBox(ctx.mats.sidewalkMat, cx, 0.06, -42.5, 30, 0.12, 13); // courtyard slab
  // Ablution fountain (octagonal basin + water + centre spout).
  const basin = part(group, new T.CylinderGeometry(2.2, 2.4, 0.9, 8), stoneMat, cx, 0.45, -42);
  basin.receiveShadow = true;
  const fwater = part(group, new T.CircleGeometry(1.95, 20), waterMat, cx, 0.78, -42, 0, -Math.PI / 2);
  fwater.receiveShadow = false;
  part(group, new T.CylinderGeometry(0.22, 0.3, 1.1, 8), stoneMat, cx, 1.0, -42);
  part(group, new T.SphereGeometry(0.3, 10, 8), goldMat, cx, 1.65, -42);
  addCol(cx - 2.2, cx + 2.2, -44.2, -39.8);
  // Cypress trees (cone + trunk) at the courtyard corners.
  for (const tx of [52, 78]) {
    part(group, new T.CylinderGeometry(0.14, 0.18, 0.9, 6), woodMat, tx, 0.45, -38.5);
    part(group, new T.ConeGeometry(0.9, 3.2, 8), darkGreenMat, tx, 2.4, -38.5);
    addCol(tx - 0.4, tx + 0.4, -38.9, -38.1);
  }
  // Courtyard lamps (pole + warm glow head, no PointLight).
  for (const lx of [56, 74]) {
    part(group, new T.CylinderGeometry(0.09, 0.12, 3.0, 6), stoneMat, lx, 1.5, -38);
    part(group, new T.SphereGeometry(0.22, 10, 8), lampGlowMat, lx, 3.15, -38);
    addCol(lx - 0.15, lx + 0.15, -38.15, -37.85);
  }
  // Freestanding sign at the courtyard entrance (posts collide).
  for (const px of [62.4, 67.6]) {
    addBox(woodMat, px, 1.3, -36.8, 0.16, 2.6, 0.16);
    addCol(px - 0.15, px + 0.15, -36.95, -36.65);
  }
  sign('JAMIA MASJID GRAND CITY', '#ffd27a', 65, 2.9, -36.8, 0, 6, 'جامع مسجد گرینڈ سٹی');
  // (No wall sign above the arch — it would overlap the arch frame +
  // gold crescent. The courtyard sign + the map POI carry the name.)

  /* ---------- Interior: carpet rows, mihrab, minbar, lamps, shoe rack ---------- */
  const carpetRows = [-67, -64.8, -62.6, -60.4, -58.2];
  for (const rz of carpetRows) {
    addBox(carpetMat, cx, 0.14, rz, 16, 0.06, 1.7);
    addBox(goldMat, cx, 0.17, rz + 0.8, 16, 0.02, 0.12); // gold front edge
  }
  // Mihrab — arched niche on the north wall (teal frame + dark inner
  // arch + gold crescent), with the imam's rug in front of it.
  const mihrabFrame = part(group,
    new T.ExtrudeGeometry(pointedArchShape(T, 3.2, 4.4), { depth: 0.3, bevelEnabled: false }),
    trimMat, cx, 0.1, -70.75);
  mihrabFrame.castShadow = false;
  const mihrabInner = part(group, new T.ShapeGeometry(pointedArchShape(T, 2.4, 3.6)), new T.MeshStandardMaterial({ color: 0x123f33, roughness: 0.9 }), cx, 0.15, -70.42); // R14 W16 FIX: pointedArchShape returns a Shape, not a geometry — raw Shape as Mesh geometry crashed the world build (Mesh.updateMorphTargets: Object.keys of undefined morphAttributes); ShapeGeometry is the flat panel this needs, same as crescentGeometry above
  mihrabInner.castShadow = false;
  const mihrabCrescent = part(group, crescentGeometry(T), goldMat, cx, 4.9, -70.4);
  mihrabCrescent.scale.setScalar(0.7);
  addBox(carpetMat, cx, 0.14, -68.6, 2.2, 0.06, 1.4); // imam's rug
  addBox(goldMat, cx, 0.17, -67.95, 2.2, 0.02, 0.12);
  addCol(63.3, 66.7, -70.85, -70.25); // mihrab plinth — do not walk into the niche
  // Minbar (stepped pulpit) right of the mihrab.
  addBox(woodMat, 70.5, 0.25, -68.6, 1.4, 0.5, 1.2);
  addBox(woodMat, 70.5, 0.65, -68.8, 1.2, 0.4, 1.0);
  addBox(woodMat, 70.5, 1.0, -69.0, 1.0, 0.35, 0.9);
  addBox(goldMat, 70.5, 1.35, -69.0, 1.0, 0.1, 0.9);
  part(group, new T.ConeGeometry(0.7, 0.8, 4), goldMat, 70.5, 2.0, -69.0, Math.PI / 4);
  addCol(69.8, 71.2, -69.2, -67.9);
  // Shoe rack by the door (inside, west side).
  addBox(woodMat, 56, 0.35, -51.5, 1.6, 0.7, 0.8);
  addBox(woodMat, 56, 0.75, -51.5, 1.6, 0.08, 0.8);
  addCol(55.2, 56.8, -51.9, -51.1);

  // Hanging brass lamps (swaying groups — separate meshes, animated).
  const lamps = [];
  for (const [lx, lz, ph] of [[59, -64, 0], [71, -64, 1.7], [59, -57, 3.1], [71, -57, 4.4]]) {
    const g = new T.Group();
    g.position.set(lx, h, lz);
    const rod = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.6, 6), brassMat);
    rod.position.y = -0.8;
    g.add(rod);
    const shade = new T.Mesh(new T.ConeGeometry(0.32, 0.3, 10, 1, true), brassMat);
    shade.position.y = -1.7;
    shade.castShadow = true;
    g.add(shade);
    const glow = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), lampGlowMat);
    glow.position.y = -1.85;
    g.add(glow);
    const fin = new T.Mesh(new T.SphereGeometry(0.06, 6, 6), goldMat);
    fin.position.y = -2.1;
    g.add(fin);
    group.add(g);
    tris += geoTris(rod.geometry) + geoTris(shade.geometry) + geoTris(glow.geometry) + geoTris(fin.geometry);
    lamps.push({ group: g, phase: ph });
  }

  /* ---------- Praying NPCs (procedural figures, cap + tasbih) ---------- */
  const skinMat = new T.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.8 });
  const capWhiteMat = new T.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.9 });
  const beadMat = new T.MeshStandardMaterial({ color: 0x4a2e12, roughness: 0.5 });
  const kurtaMats = [
    new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.9 }),
    new T.MeshStandardMaterial({ color: 0xe8eef5, roughness: 0.9 }),
    new T.MeshStandardMaterial({ color: 0xe6f2e8, roughness: 0.9 }),
  ];
  const shalwarMat = new T.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.95 });
  function makePrayingFigure(kurtaIdx) {
    const g = new T.Group();
    const kurtaMat = kurtaMats[kurtaIdx % kurtaMats.length];
    // Lower body (static): two shalwar legs.
    const legGeo = new T.CapsuleGeometry(0.075, 0.6, 3, 8);
    const legL = new T.Mesh(legGeo, shalwarMat);
    legL.position.set(-0.11, 0.38, 0);
    legL.castShadow = true;
    g.add(legL);
    const legR = new T.Mesh(legGeo, shalwarMat);
    legR.position.set(0.11, 0.38, 0);
    legR.castShadow = true;
    g.add(legR);
    // Torso pivot at the waist (y 0.95) — the bow pitches this.
    const torsoPivot = new T.Group();
    torsoPivot.position.y = 0.95;
    g.add(torsoPivot);
    // Long kurta (shoulders y 1.42 down to knees y 0.72).
    const kurta = new T.Mesh(new T.CylinderGeometry(0.17, 0.26, 0.72, 10), kurtaMat);
    kurta.position.y = 0.13;
    kurta.castShadow = true;
    torsoPivot.add(kurta);
    // Arms: shoulder pivots at (+/-0.24, 1.38) — children of the torso
    // pivot so they follow the bow. Capsule hangs down from the pivot.
    const armGeo = new T.CapsuleGeometry(0.055, 0.46, 3, 8);
    function arm(side) {
      const pivot = new T.Group();
      pivot.position.set(0.24 * side, 0.43, 0);
      const m = new T.Mesh(armGeo, kurtaMat);
      m.position.y = -0.28;
      m.castShadow = true;
      pivot.add(m);
      torsoPivot.add(pivot);
      return pivot;
    }
    const armL = arm(-1);
    const armR = arm(1);
    // Head pivot + head + white prayer cap (topi).
    const headPivot = new T.Group();
    headPivot.position.y = 0.55;
    torsoPivot.add(headPivot);
    const head = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), skinMat);
    head.position.y = 0.05;
    head.castShadow = true;
    headPivot.add(head);
    const cap = createPrayerCap(T);
    cap.scale.set(0.3, 0.3, 0.3);
    cap.position.y = 0.13;
    headPivot.add(cap);
    // Tasbih (prayer beads) in the right hand.
    const tasbih = createTasbih(T);
    tasbih.position.set(0, -0.56, 0.02);
    armR.add(tasbih);
    // Blob shadow grounds the figure.
    if (ctx.makeBlobShadow) {
      const blob = ctx.makeBlobShadow(0.45, 0.45, 0.9);
      blob.position.y = 0.02;
      g.add(blob);
    }
    return { group: g, torsoPivot, headPivot, armL, armR, legL, legR, cap, tasbih };
  }
  // Hands folded (qiyam): arms forward + inward so the hands meet.
  function foldHands(fig) {
    fig.armL.rotation.set(-0.55, 0, 0.32);
    fig.armR.rotation.set(-0.55, 0, -0.32);
  }
  const prayingNPCs = [];
  const praySpots = [
    { x: 60, z: -67, kurta: 0 }, { x: 65, z: -67, kurta: 1 }, { x: 70, z: -67, kurta: 0 },
    { x: 62.5, z: -64.8, kurta: 2 }, { x: 67.5, z: -64.8, kurta: 0 },
  ];
  for (let i = 0; i < praySpots.length; i++) {
    const s = praySpots[i];
    const fig = makePrayingFigure(s.kurta);
    fig.group.position.set(s.x, 0, s.z);
    fig.group.rotation.y = Math.PI; // face the mihrab (north, -z)
    foldHands(fig);
    group.add(fig.group);
    prayingNPCs.push({
      ...fig, mode: 'pray', phase: i * 1.3, x: s.x, z: s.z,
      hasCap: true, hasTasbih: true,
    });
  }
  // Walkers: avenue -> mosque door and back (they walk TOWARD the
  // mosque; they pause at the door, turn, and walk back).
  const walkingNPCs = [];
  const walkDefs = [
    { from: { x: 65, z: -20 }, to: { x: 65, z: -46 }, start: 0 },
    { from: { x: 65, z: -20 }, to: { x: 65, z: -46 }, start: 0.5 },
  ];
  for (let i = 0; i < walkDefs.length; i++) {
    const wd = walkDefs[i];
    const fig = makePrayingFigure(i + 1);
    const t = wd.start;
    fig.group.position.set(
      wd.from.x + (wd.to.x - wd.from.x) * t,
      0,
      wd.from.z + (wd.to.z - wd.from.z) * t);
    fig.group.rotation.y = Math.PI; // walking north, toward the mosque
    // Right hand holds the tasbih; left arm swings while walking.
    fig.armR.rotation.set(-0.5, 0, -0.15);
    group.add(fig.group);
    walkingNPCs.push({
      ...fig, mode: 'walk-to-mosque', phase: i * 2.1,
      from: wd.from, to: wd.to, legT: t, dir: 1, pauseT: 0,
      hasCap: true, hasTasbih: true,
    });
  }

  /* ---------- Update + player position ---------- */
  let animEnabled = true;
  let playerPos = null;
  function setPlayerPosition(x, z) { playerPos = { x, z }; }
  function setAnimationEnabled(on) { animEnabled = !!on; }
  function update(dt, elapsed = 0) {
    if (!animEnabled) return;
    const step = Math.min(dt || 0, 0.1);
    // Hanging lamps sway gently.
    for (const l of lamps) {
      l.group.rotation.z = 0.03 * Math.sin(elapsed * 0.7 + l.phase);
      l.group.rotation.x = 0.02 * Math.sin(elapsed * 0.55 + l.phase * 1.3);
    }
    // Praying NPCs: one shared 6 s cycle (staggered phases) — hands
    // folded, then a bow (ruku), then upright again.
    for (const n of prayingNPCs) {
      const k = prayerBowK(elapsed + n.phase);
      n.torsoPivot.rotation.x = PRAYER_BOW_RAD * k;
      n.headPivot.rotation.x = 0.25 * k;
    }
    // Walkers: avenue <-> door, with a pause at each end + a pause
    // when the player is close (same 1.2 m rule as the street NPCs).
    for (const n of walkingNPCs) {
      let paused = false;
      if (playerPos) {
        const d = Math.hypot(playerPos.x - n.group.position.x, playerPos.z - n.group.position.z);
        if (d < 1.2) paused = true;
      }
      if (n.pauseT > 0) {
        n.pauseT -= step;
        paused = true;
      }
      if (!paused) {
        const speed = 1.1; // m/s, unhurried walk to prayer
        const dist = Math.hypot(n.to.x - n.from.x, n.to.z - n.from.z);
        n.legT += (n.dir * speed * step) / dist;
        if (n.legT >= 1) {
          n.legT = 1; n.dir = -1; n.pauseT = 4; // at the door — pause, then walk back
          n.group.rotation.y = 0; // face south, back toward the avenue
        } else if (n.legT <= 0) {
          n.legT = 0; n.dir = 1; n.pauseT = 2;
          n.group.rotation.y = Math.PI; // face north, toward the mosque
        }
        const px = n.from.x + (n.to.x - n.from.x) * n.legT;
        const pz = n.from.z + (n.to.z - n.from.z) * n.legT;
        n.group.position.set(px, 0, pz);
        const sw = Math.sin(elapsed * 6 + n.phase) * 0.5;
        n.legL.rotation.x = sw;
        n.legR.rotation.x = -sw;
        n.armL.rotation.x = -sw * 0.7;
        n.group.position.y = Math.abs(Math.sin(elapsed * 6 + n.phase)) * 0.02;
      } else {
        n.legL.rotation.x = 0;
        n.legR.rotation.x = 0;
        n.armL.rotation.x = 0;
        n.group.position.y = 0;
      }
    }
  }

  return {
    colliders,
    zones: [MOSQUE_ZONE],
    doors: [MOSQUE_DOOR],
    pois: [MOSQUE_POI],
    counts: {
      boxes, tris: Math.round(tris), signs, colliders: colliders.length,
      minarets: 4, domes: 1, carpetRows: carpetRows.length,
      lamps: lamps.length, prayingNPCs: prayingNPCs.length,
      walkingNPCs: walkingNPCs.length,
    },
    facadeMats: [litWindowMat, lampGlowMat],
    mosque: MOSQUE,
    domeSource: () => domeSource,
    glbPlaced: () => domeSource === 'glb',
    npcs: [...prayingNPCs, ...walkingNPCs],
    prayingNPCs,
    walkingNPCs,
    update,
    setAnimationEnabled,
    setPlayerPosition,
    isInsideHall: isInsideMosqueHall,
  };
}
