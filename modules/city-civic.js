/**
 * Grand City Chase — Round 13, Worker W3: CIVIC BUILDINGS
 * =======================================================
 * NEW module (Round 13). Owns ONLY this file. The coordinator wires it into
 * world.js (import + buildCivic(ctx) call + collider merge + update call)
 * and wires the zones / heal action / guards / map POIs into index.html
 * (see the patch specs in r13-w3-notes.md — this file only builds geometry
 * and exports pure logic).
 *
 * What it builds (all static, merged buckets, a few local materials):
 *   1. HOSPITAL (94,18.2), EW avenue south side — real street frontage on
 *      the avenue, 2 m clear of the EW-frontage shop at x<=82, clear of
 *      the mall box (x>=102, z -45..-15), the mall-row parked cars (z=48)
 *      and W4's weapon-shop strip (x 259..277, z 12..28).
 *   2. BEACH HOSPITAL (-70,125), beach side — north face toward the
 *      boardwalk / beach cafes (z=100), clear of the cafes (z<=105),
 *      the boardwalk palms (±12,118), the palm clusters (nearest
 *      (-62,148) is 15 m south), the restaurant (30,160) and all W8
 *      beach props (|x|>=125). Same builder as hospital 1 (one
 *      parametrized builder, instantiated twice — same layout, different
 *      wall colour + sign), door faces north.
 *   Both hospitals are TWO storeys (ground 5 m + set-back upper 4 m),
 *   recessed glass windows with frames + mullions (NOT a flat window-grid
 *   texture), plinth + string course + cornice, parapet, plant room,
 *   AC boxes, water tank, rotating red roof beacon, entrance canopy +
 *   steps + double glass doors swung inward, red-cross emblem, signs
 *   HOSPITAL / ہسپتال and BEACH HOSPITAL / ساحل ہسپتال, ambulance bay
 *   (canopy + marked pad + sign) on the east side. Interior each:
 *   reception desk + computer + phone, 6 waiting chairs, 3 beds + IV
 *   stands, medical cabinet, wall clock, light panels, ceiling fan.
 *   HEAL POINT: standing inside EITHER hospital restores health to 100,
 *   FREE (healAtHospital — mirrors sleep()).
 *   3. POLICE STATION (-65,55), SW block — forecourt plaza in front,
 *      clear of the EW frontage (z<=21), bazaar (x<=-89, z<=37) and the
 *      safehouse (-12,72). Navy band + cream walls, barred front windows,
 *      parapet, antenna, entrance canopy + steps + double navy doors,
 *      police badge disc, signs POLICE STATION / پولیس سٹیشن, flagpole
 *      with a waving flag. Interior: front desk + chair, 2 waiting
 *      chairs, notice board, 3 lockers, 2 barred cells (bench + bed).
 *      3 police guards on duty outside (POLICE_GUARD_POSTS — the
 *      coordinator adds them to index.html GUARD_POSTS, which uses the
 *      existing Guard class + makeGuardMesh).
 *
 * MATERIALS / BUCKETS — bulk geometry uses the shared ctx.mats buckets
 * (houseWallMats, sidewalkMat, roofMat, curbMat, poleMat, trunkMat,
 * darkWindowMat, warmWindowMat). FIVE local materials add one merged
 * mesh each: whiteFrameMat (window frames / steps), redCrossMat,
 * policeBlueMat (band / doors / lockers), goldMat (badge centre),
 * litWindowMat (night-lit windows, registered in facadeMats so world.js
 * drives emissiveIntensity with day/night — same pattern as
 * city-interiors.js). No leaf materials are ever used for boxes (the
 * treeLeafMat bucket holds NON-indexed icosahedrons — mixing indexed
 * boxes into it would make mergeGeometries fail).
 *
 * COLLIDERS — wall colliders follow the mall clothes-shop pattern
 * (thin AABBs per wall piece with a DOORWAY GAP, no collider for the
 * lintel above it — the lintel is above head height but the AABB is 2D,
 * so giving it a collider would seal the door). Furniture that should
 * block walking (beds, desks, cabinet, lockers, cell fronts) gets a
 * small AABB. Waiting chairs have NO collider (against the wall, the
 * player walks past them).
 *
 * ANIMATION — ceiling fans (3, blade groups rotating), police flag
 * (wave), hospital roof beacons (2, rotating + emissive pulse).
 * update(dt, elapsed) + setAnimationEnabled() (Low-tier switch, default ON).
 *
 * PURE LOGIC — healAtHospital(state) mirrors sleep(): health -> 100,
 * free, no coins. visitPolice() is fun only — no coins, no health.
 *
 * Knock-out only, never kill, no blood. No ads, offline, no sign-in.
 * No copied assets, no real brands.
 */

const BOX_TRIS = 12; // BoxGeometry(1,1,1): 12 triangles

// ---------------------------------------------------------------------------
// Data: positions (verified clear — see r13-w3-notes.md + harness)
// ---------------------------------------------------------------------------
// TWO hospitals (owner order 2 Dec ~22:45 PKT). One parametrized builder,
// instantiated twice — same layout, different wall colour + sign.
//   hospital 1: (94,18.2) EW avenue south side, cream walls.
//   hospital 2: (-70,125) beach side, pale-green walls, door faces north
//     toward the boardwalk / beach cafes.
export const HOSPITALS = [
  {
    id: 'hospital', name: 'Hospital', nameUr: 'ہسپتال', sign: 'HOSPITAL',
    x: 94, z: 18.2, w: 20, d: 16, h: 10, doorSide: 'N', wallIdx: 0, zoneR: 9,
    door: { x: 94, z: 10.2, gapX: [92.5, 95.5] },
  },
  {
    id: 'hospital-beach', name: 'Beach Hospital', nameUr: 'ساحل ہسپتال', sign: 'BEACH HOSPITAL',
    x: -70, z: 125, w: 20, d: 16, h: 10, doorSide: 'N', wallIdx: 2, zoneR: 9,
    door: { x: -70, z: 117, gapX: [-71.5, -68.5] },
  },
];
export const HOSPITAL = HOSPITALS[0];
export const HOSPITAL_BEACH = HOSPITALS[1];
export const POLICE_STATION = {
  id: 'police', name: 'Police Station', nameUr: 'پولیس سٹیشن',
  x: -65, z: 55, center: [-65, 55], w: 20, d: 14, h: 8,
  door: { x: -65, z: 48, gapX: [-66.5, -63.5] },
  zone: { x: -65, z: 55, r: 9 },
};

// Map POIs (coordinator: index.html waypoint targets + drawBigMap poi()).
export const CIVIC_POI = [
  { id: 'hospital', name: 'Hospital', nameUr: 'ہسپتال', x: 94, z: 18 },
  { id: 'hospital-beach', name: 'Beach Hospital', nameUr: 'ساحل ہسپتال', x: -70, z: 125 },
  { id: 'police', name: 'Police Station', nameUr: 'پولیس سٹیشن', x: -65, z: 55 },
];

// Door registry — same shape as city-interiors.js ENTERABLE_DOORS.
// `position` = on the forecourt/sidewalk just outside the door;
// `insidePosition` = 1.5+ m inside, on walkable floor.
export const CIVIC_DOORS = [
  { id: 'hospital', label: 'Hospital', building: 'hospital', position: [94, 0, 7], insidePosition: [94, 0, 13] },
  { id: 'hospital-beach', label: 'Beach Hospital', building: 'hospital-beach', position: [-70, 0, 113], insidePosition: [-70, 0, 120] },
  { id: 'police', label: 'Police Station', building: 'police', position: [-65, 0, 44], insidePosition: [-65, 0, 51] },
];
export function getCivicDoors() {
  return CIVIC_DOORS.map((d) => ({
    ...d, position: [...d.position], insidePosition: [...d.insidePosition],
  }));
}

// Police guards on duty outside the station (coordinator adds these to
// index.html GUARD_POSTS — existing Guard class + makeGuardMesh).
// rotY: PI = facing north (-z), toward the EW avenue / approaching visitors.
export const POLICE_GUARD_POSTS = [
  { x: -71, z: 44.5, rotY: Math.PI, name: 'Guard (Police Station)' },
  { x: -65, z: 44, rotY: Math.PI, name: 'Guard (Police Station)' },
  { x: -59, z: 44.5, rotY: Math.PI, name: 'Guard (Police Station)' },
];

// Interior NPC spots, per hospital (W1 places people here). rotY: 0 = facing
// +z (south), PI = facing -z (north), PI/2 = facing +x (east),
// -PI/2 = facing -x (west). Computed from the hospital def so both
// hospitals get the same layout.
export function hospitalNpcSpots(def) {
  const cx = def.x, cz = def.z;
  return {
    receptionist: { x: cx + 7.5, z: cz - 5.2, rotY: -Math.PI / 2 }, // behind desk, facing the room
    seatedPatients: [
      { x: cx - 8, z: cz - 3.2, rotY: Math.PI / 2 }, // waiting chairs, facing east
      { x: cx - 8, z: cz + 2.8, rotY: Math.PI / 2 },
    ],
    lyingPatient: { x: cx, z: cz + 6.3, rotY: 0 }, // on the middle bed
  };
}
export const HOSPITAL_NPC_SPOTS = hospitalNpcSpots(HOSPITALS[0]);
export const HOSPITAL_BEACH_NPC_SPOTS = hospitalNpcSpots(HOSPITALS[1]);
export const POLICE_NPC_SPOTS = {
  deskOfficer: { x: -56.2, z: 53.5, rotY: -Math.PI / 2 }, // behind desk, facing the room
  cellGuard: { x: -66, z: 56.5, rotY: Math.PI }, // facing the cells (north)
  visitor: { x: -73, z: 52, rotY: Math.PI / 2 }, // waiting chair, facing east
};

// ---------------------------------------------------------------------------
// Pure logic (no THREE, no DOM — unit-testable like sleep()/bathe())
// ---------------------------------------------------------------------------
/**
 * Get treated at a hospital: health to 100, FREE. Mirrors sleep()
 * (city-interiors.js) — the CALLER saves the game after this returns.
 * Works for BOTH hospitals (same heal point).
 * @returns {{ok:true, health, healthRestored, toast, toastUr}}
 */
export function healAtHospital(state) {
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  const healthRestored = 100 - health0;
  if (state) state.health = 100;
  return {
    ok: true, health: 100, healthRestored,
    toast: 'Treated at the hospital — health fully restored! (FREE)',
    toastUr: 'ہسپتال میں علاج — صحت پوری بحال! (مفت)',
  };
}

/**
 * Visit the police station: fun only — no coins, no health.
 * @returns {{ok:true, toast, toastUr}}
 */
export function visitPolice(/* state */) {
  return {
    ok: true,
    toast: 'The police are on duty. Stay safe, citizen!',
    toastUr: 'پولیس ڈیوٹی پر ہے۔ محفوظ رہیں!',
  };
}

// ---------------------------------------------------------------------------
// Geometry — buildCivic(ctx)
// ---------------------------------------------------------------------------
export function buildCivic(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const group = ctx.group;
  const M = ctx.mats;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  const zones = [];
  let boxes = 0;
  let tris = 0;
  let signs = 0;
  const counts = {
    hospitalBeds: 0, hospitalChairs: 0, hospitalWindows: 0,
    policeCells: 0, policeChairs: 0, policeWindows: 0, policeLockers: 0,
  };

  // Local materials (one merged mesh each — see header).
  const whiteFrameMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.6, envMapIntensity: 0.4 });
  const redCrossMat = new T.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.5, envMapIntensity: 0.4 });
  const policeBlueMat = new T.MeshStandardMaterial({ color: 0x1a2a55, roughness: 0.6, envMapIntensity: 0.4 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7, envMapIntensity: 0.6 });
  // Night-lit windows — world.js drives emissiveIntensity via facadeMats.
  const litWindowMat = new T.MeshStandardMaterial({
    color: 0x2a3548, emissive: 0xffd27a, emissiveIntensity: 0.1,
    roughness: 0.25, metalness: 0.3,
  });
  // Rotating roof beacons (hospitals) — one shared material so update()
  // can pulse both at once.
  const beaconMat = new T.MeshStandardMaterial({
    color: 0x7a0d0d, emissive: 0xff2020, emissiveIntensity: 1.2,
    roughness: 0.3,
  });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += BOX_TRIS;
  }
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }
  function geoTris(geo) {
    return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
  }
  function sign(text, color, x, y, z, rotY, w, subText) {
    if (!addSign) return;
    addSign(text, color, x, y, z, rotY, w, subText || '');
    signs += 1;
    tris += 2; // the sign plane
  }

  /**
   * One axis-aligned room: floor, ceiling, 4 walls (thickness 0.2)
   * with a doorway gap (doorW wide, doorH high) on one side.
   * The lintel above the door gets geometry but NO collider (the
   * collider is 2D — a lintel collider would seal the doorway).
   * Same pattern as city-interiors.js buildRoom.
   */
  function buildRoom(cx, cz, w, d, h, wallMat, doorSide, doorW = 3, doorH = 2.6) {
    const t = 0.2;
    const hw = w / 2, hd = d / 2;
    addBox(M.sidewalkMat, cx, 0.06, cz, w, 0.12, d); // floor
    addBox(wallMat, cx, h + 0.05, cz, w, 0.1, d); // ceiling slab
    function wallN(x0, x1) {
      if (x1 <= x0) return;
      const mx = (x0 + x1) / 2;
      addBox(wallMat, mx, h / 2, cz - hd, x1 - x0, h, t);
      addCollider(x0, x1, cz - hd - t / 2, cz - hd + t / 2);
    }
    function wallS(x0, x1) {
      if (x1 <= x0) return;
      const mx = (x0 + x1) / 2;
      addBox(wallMat, mx, h / 2, cz + hd, x1 - x0, h, t);
      addCollider(x0, x1, cz + hd - t / 2, cz + hd + t / 2);
    }
    function wallW(z0, z1) {
      if (z1 <= z0) return;
      const mz = (z0 + z1) / 2;
      addBox(wallMat, cx - hw, h / 2, mz, t, h, z1 - z0);
      addCollider(cx - hw - t / 2, cx - hw + t / 2, z0, z1);
    }
    function wallE(z0, z1) {
      if (z1 <= z0) return;
      const mz = (z0 + z1) / 2;
      addBox(wallMat, cx + hw, h / 2, mz, t, h, z1 - z0);
      addCollider(cx + hw - t / 2, cx + hw + t / 2, z0, z1);
    }
    let door = { x: cx, z: cz };
    if (doorSide === 'N') {
      wallN(cx - hw, cx - doorW / 2);
      wallN(cx + doorW / 2, cx + hw);
      addBox(wallMat, cx, doorH + (h - doorH) / 2, cz - hd, doorW, h - doorH, t); // lintel, no collider
      wallS(cx - hw, cx + hw); wallW(cz - hd, cz + hd); wallE(cz - hd, cz + hd);
      door = { x: cx, z: cz - hd };
    } else if (doorSide === 'S') {
      wallS(cx - hw, cx - doorW / 2);
      wallS(cx + doorW / 2, cx + hw);
      addBox(wallMat, cx, doorH + (h - doorH) / 2, cz + hd, doorW, h - doorH, t);
      wallN(cx - hw, cx + hw); wallW(cz - hd, cz + hd); wallE(cz - hd, cz + hd);
      door = { x: cx, z: cz + hd };
    } else if (doorSide === 'W') {
      wallW(cz - hd, cz - doorW / 2);
      wallW(cz + doorW / 2, cz + hd);
      addBox(wallMat, cx - hw, doorH + (h - doorH) / 2, cz, t, h - doorH, doorW);
      wallE(cz - hd, cz + hd); wallN(cx - hw, cx + hw); wallS(cx - hw, cx + hw);
      door = { x: cx + hw, z: cz };
    } else { // 'E'
      wallE(cz - hd, cz - doorW / 2);
      wallE(cz + doorW / 2, cz + hd);
      addBox(wallMat, cx + hw, doorH + (h - doorH) / 2, cz, t, h - doorH, doorW);
      wallW(cz - hd, cz + hd); wallN(cx - hw, cx + hw); wallS(cx - hw, cx + hw);
      door = { x: cx + hw, z: cz };
    }
    return door;
  }

  /**
   * A real window: recessed dark-glass pane + white frame bars + a
   * centre mullion (vertical + horizontal). NOT a flat texture — the
   * glass sits 2 cm inside the wall face and the frame stands proud,
   * so it reads as a punched opening from the street.
   * `side`: 'N'/'S' = thin in z (front/back wall), 'E'/'W' = thin in x.
   * `lit`: use the night-lit window material instead of dark glass.
   */
  function glassWindow(x, y, z, w, h, side, lit = false) {
    const glassMat = lit ? litWindowMat : M.darkWindowMat;
    const ns = side === 'N' || side === 'S';
    const faceOff = side === 'N' ? -0.09 : side === 'S' ? 0.09 : side === 'W' ? -0.09 : 0.09;
    const gx = ns ? x : x + faceOff;
    const gz = ns ? z + faceOff : z;
    // Glass pane (recessed 2 cm inside the outer wall face).
    if (ns) addBox(glassMat, gx, y, gz, w, h, 0.06);
    else addBox(glassMat, gx, y, gz, 0.06, h, w);
    // Frame: top + bottom + side bars, proud of the wall face.
    const px = ns ? x : x + faceOff * 1.6;
    const pz = ns ? z + faceOff * 1.6 : z;
    const f = 0.12; // frame bar width
    if (ns) {
      addBox(whiteFrameMat, x, y + h / 2 + f / 2, pz, w + f * 2, f, 0.08);
      addBox(whiteFrameMat, x, y - h / 2 - f / 2, pz, w + f * 2, f, 0.08);
      addBox(whiteFrameMat, x - w / 2 - f / 2, y, pz, f, h, 0.08);
      addBox(whiteFrameMat, x + w / 2 + f / 2, y, pz, f, h, 0.08);
      addBox(whiteFrameMat, x, y, pz, 0.07, h, 0.07); // mullion vertical
      addBox(whiteFrameMat, x, y, pz, w, 0.07, 0.07); // mullion horizontal
    } else {
      addBox(whiteFrameMat, px, y + h / 2 + f / 2, z, 0.08, f, w + f * 2);
      addBox(whiteFrameMat, px, y - h / 2 - f / 2, z, 0.08, f, w + f * 2);
      addBox(whiteFrameMat, px, y, z - w / 2 - f / 2, 0.08, h, f);
      addBox(whiteFrameMat, px, y, z + w / 2 + f / 2, 0.08, h, f);
      addBox(whiteFrameMat, px, y, z, 0.07, h, 0.07);
      addBox(whiteFrameMat, px, y, z, 0.07, 0.07, w);
    }
  }

  /** Two door leaves swung inward (mall front-door pattern): each leaf
   *  doorW/2 wide, centred doorW/4 off the door centre, rotated ~69 deg
   *  so it angles into the room. Leaves have NO collider. */
  function addDoorLeaves(cx, cz, doorSide, doorW, doorH, leafMat) {
    const leafW = doorW / 2 - 0.05;
    const leafH = doorH - 0.1;
    const off = doorW / 2 - leafW / 2;
    const inZ = doorSide === 'N' ? 0.9 : -0.9;
    const ryW = doorSide === 'N' ? 1.2 : -1.2;
    addBox(leafMat, cx - off, leafH / 2, cz + inZ, leafW, leafH, 0.08, ryW);
    addBox(leafMat, cx + off, leafH / 2, cz + inZ, leafW, leafH, 0.08, -ryW);
  }

  /** Door frame: two jambs + a lintel trim, proud of the outer face. */
  function addDoorFrame(cx, cz, doorSide, doorW, doorH, frameMat) {
    const fz = doorSide === 'N' ? -0.12 : 0.12;
    for (const s of [-1, 1]) {
      addBox(frameMat, cx + s * (doorW / 2 + 0.075), doorH / 2, cz + fz, 0.15, doorH, 0.25);
    }
    addBox(frameMat, cx, doorH + 0.075, cz + fz, doorW + 0.3, 0.15, 0.25);
  }

  /** Warm ceiling light panel (shared warmWindowMat — world.js syncs it). */
  function lightPanel(x, z, y, w = 2, d = 1.2) {
    addBox(M.warmWindowMat, x, y, z, w, 0.08, d);
  }

  /** Plinth band around the base + cornice slab at the top. */
  function plinthAndCornice(cx, cz, w, d, h, topY) {
    addBox(M.curbMat, cx, 0.25, cz, w + 0.3, 0.5, d + 0.3); // plinth
    addBox(whiteFrameMat, cx, topY, cz, w + 0.6, 0.25, d + 0.6); // cornice
  }

  /** Parapet: 4 thin walls around the roof edge. */
  function parapet(cx, cz, w, d, y, ph = 0.6) {
    addBox(M.houseWallMats[0], cx, y + ph / 2, cz - d / 2, w, ph, 0.15);
    addBox(M.houseWallMats[0], cx, y + ph / 2, cz + d / 2, w, ph, 0.15);
    addBox(M.houseWallMats[0], cx - w / 2, y + ph / 2, cz, 0.15, ph, d);
    addBox(M.houseWallMats[0], cx + w / 2, y + ph / 2, cz, 0.15, ph, d);
  }

  // Animation state: ceiling fans + police flag + hospital beacons.
  const fans = []; // { group, speed, phase }
  const beaconGroups = [];
  let flagMesh = null;
  let animEnabled = true;
  function addCeilingFan(x, z, y) {
    // Down-rod (bucketed, static) + a 3-blade group (separate meshes,
    // one shared material via the group children).
    addBox(M.poleMat, x, y + 0.25, z, 0.06, 0.5, 0.06);
    const g = new T.Group();
    const bladeMat = new T.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const blade = new T.Mesh(new T.BoxGeometry(0.85, 0.04, 0.22), bladeMat);
      blade.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.45, 0, Math.sin((i * Math.PI * 2) / 3) * 0.45);
      blade.rotation.y = -(i * Math.PI * 2) / 3;
      blade.userData.isFanBlade = true;
      g.add(blade);
    }
    const hub = new T.Mesh(new T.BoxGeometry(0.22, 0.1, 0.22), bladeMat);
    hub.userData.isFanBlade = true;
    g.add(hub);
    g.position.set(x, y, z);
    group.add(g);
    fans.push({ group: g, speed: 4.2 + (fans.length % 2) * 0.6, phase: fans.length * 1.9 });
  }
  function addBeacon(x, y, z) {
    addBox(M.poleMat, x, y - 1.3, z, 0.1, 2.4, 0.1);
    const g = new T.Group();
    for (const s of [-1, 1]) {
      const b = new T.Mesh(new T.BoxGeometry(0.5, 0.3, 0.3), beaconMat);
      b.position.set(s * 0.28, 0, 0);
      b.userData.isBeacon = true;
      g.add(b);
    }
    g.position.set(x, y, z);
    group.add(g);
    beaconGroups.push(g);
  }
  function update(dt, elapsed) {
    if (!animEnabled) return;
    const t = elapsed || 0;
    for (const f of fans) f.group.rotation.y = t * f.speed + f.phase;
    if (flagMesh) {
      flagMesh.rotation.z = Math.sin(t * 1.7 + 0.6) * 0.07;
      flagMesh.rotation.y = Math.sin(t * 0.9) * 0.12;
    }
    for (const b of beaconGroups) b.rotation.y = t * 2.4;
    beaconMat.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.8;
  }
  function setAnimationEnabled(on) {
    animEnabled = !!on;
    if (!animEnabled) beaconMat.emissiveIntensity = 0.2;
  }

  // -------------------------------------------------------------------------
  // 1. HOSPITALS x2 — one parametrized builder, instantiated twice.
  //    20 x 16, ground 5 m + set-back upper 4 m. Door faces north (-z).
  //    All interior coordinates are offsets from (cx, cz) so both
  //    hospitals share the exact same layout.
  // -------------------------------------------------------------------------
  function buildHospital(def) {
    const cx = def.x, cz = def.z, w = def.w, d = def.d, h = 5;
    const wallMat = M.houseWallMats[def.wallIdx];
    const door = buildRoom(cx, cz, w, d, h, wallMat, def.doorSide, 3, 2.6);
    plinthAndCornice(cx, cz, w, d, h, h + 0.1);
    // Entrance: frame + double GLASS doors swung inward + canopy + steps.
    addDoorFrame(cx, cz - d / 2, 'N', 3, 2.6, whiteFrameMat);
    addDoorLeaves(cx, cz - d / 2, 'N', 3, 2.6, M.darkWindowMat);
    // Canopy slab over the door on two poles + 2 steps up to the door.
    addBox(whiteFrameMat, cx, 3.2, cz - d / 2 - 1.4, 5.5, 0.18, 3.0);
    for (const px of [cx - 2.4, cx + 2.4]) {
      addBox(M.poleMat, px, 1.6, cz - d / 2 - 2.6, 0.12, 3.2, 0.12);
      addCollider(px - 0.1, px + 0.1, cz - d / 2 - 2.7, cz - d / 2 - 2.5);
    }
    addBox(M.sidewalkMat, cx, 0.09, cz - d / 2 - 0.9, 4.2, 0.18, 1.8); // step 1
    addBox(M.sidewalkMat, cx, 0.24, cz - d / 2 - 0.45, 3.6, 0.18, 0.9); // step 2
    // Red-cross emblem above the canopy: white backing + red cross.
    addBox(whiteFrameMat, cx, 4.4, cz - d / 2 - 0.08, 1.7, 1.7, 0.1);
    addBox(redCrossMat, cx, 4.4, cz - d / 2 - 0.16, 0.45, 1.3, 0.08);
    addBox(redCrossMat, cx, 4.4, cz - d / 2 - 0.16, 1.3, 0.45, 0.08);
    // Ground-floor windows (front: 2 west of the door, 2 east; the bay
    // takes the far-east side). cx-7 + cx+7 are lit at night.
    glassWindow(cx - 7, 2.2, cz - d / 2, 1.8, 1.6, 'N', true); counts.hospitalWindows++;
    glassWindow(cx - 3.5, 2.2, cz - d / 2, 1.8, 1.6, 'N'); counts.hospitalWindows++;
    glassWindow(cx + 4, 2.2, cz - d / 2, 1.8, 1.6, 'N'); counts.hospitalWindows++;
    glassWindow(cx + 7, 2.2, cz - d / 2, 1.8, 1.6, 'N', true); counts.hospitalWindows++;
    // Side + back windows.
    glassWindow(cx - w / 2, 2.2, cz - 4.2, 1.8, 1.6, 'W'); counts.hospitalWindows++;
    glassWindow(cx - w / 2, 2.2, cz + 3.8, 1.8, 1.6, 'W'); counts.hospitalWindows++;
    glassWindow(cx + w / 2, 2.2, cz - 5.2, 1.8, 1.6, 'E'); counts.hospitalWindows++;
    glassWindow(cx + w / 2, 2.2, cz + 5.3, 1.8, 1.6, 'E'); counts.hospitalWindows++;
    glassWindow(cx - 6, 2.2, cz + d / 2, 1.8, 1.6, 'S'); counts.hospitalWindows++;
    glassWindow(cx, 2.2, cz + d / 2, 1.8, 1.6, 'S'); counts.hospitalWindows++;
    glassWindow(cx + 6, 2.2, cz + d / 2, 1.8, 1.6, 'S'); counts.hospitalWindows++;
    // Upper floor: set-back box (x cx±7, z cz±6) + parapet +
    // 4 front windows + roof plant room + AC + water tank + beacon.
    addBox(wallMat, cx, 7.05, cz, 14, 3.9, 12);
    addBox(M.roofMat, cx, 9.05, cz, 14.6, 0.15, 12.6); // upper roof slab
    parapet(cx, cz, w, d, 5.1);
    for (const wx of [cx - 5.5, cx - 2, cx + 2, cx + 5.5]) {
      glassWindow(wx, 7.0, cz - 6, 1.6, 1.4, 'N'); counts.hospitalWindows++;
    }
    addBox(M.curbMat, cx - 4, 10, cz + 1.8, 3, 2, 2.5); // plant room
    addBox(M.darkWindowMat, cx - 4, 11.1, cz + 0.55, 1.2, 0.25, 0.06); // plant-room vent
    addBox(M.curbMat, cx + 4, 9.7, cz + 3.8, 1.2, 0.8, 0.8); // AC box 1
    addBox(M.curbMat, cx - 6, 9.7, cz + 4.3, 1.2, 0.8, 0.8); // AC box 2
    { // water tank (cylinder) on the roof
      const tankGeo = new T.CylinderGeometry(0.9, 0.9, 1.8, 12);
      bucketAdd(M.curbMat, tankGeo, xform(cx + 5, 10, cz - 4.2));
      tris += geoTris(tankGeo);
      boxes += 1;
      addBox(M.roofMat, cx + 5, 11, cz - 4.2, 2.0, 0.15, 2.0); // tank lid
    }
    // Rotating red beacon on a pole, NW roof corner.
    addBeacon(cx - 6, 11.5, cz - 5.2);
    // AMBULANCE BAY (east side): canopy + marked pad + sign.
    addBox(whiteFrameMat, cx + w / 2 + 3, 3.0, cz - 0.2, 6, 0.18, 7);
    for (const [px, pz] of [[cx + w / 2 + 0.6, cz - 3.2], [cx + w / 2 + 0.6, cz + 2.8], [cx + w / 2 + 5.4, cz - 3.2], [cx + w / 2 + 5.4, cz + 2.8]]) {
      addBox(M.poleMat, px, 1.5, pz, 0.12, 3.0, 0.12);
      addCollider(px - 0.1, px + 0.1, pz - 0.1, pz + 0.1);
    }
    // Red pad outline on the ground (thin strips, y 0.03 — no z-fight).
    for (const [ox, oz, ow, od] of [[0, -3.4, 5.6, 0.25], [0, 3.4, 5.6, 0.25], [-2.7, 0, 0.25, 7], [2.7, 0, 0.25, 7]]) {
      addBox(redCrossMat, cx + w / 2 + 3 + ox, 0.03, cz - 0.2 + oz, ow, 0.02, od);
    }
    sign('AMBULANCE', '#ff4040', cx + w / 2 + 0.08, 3.6, cz - 0.2, Math.PI / 2, 3.5, 'ایمبولینس');
    // Main sign above the entrance (front faces north = -z, rotY PI).
    sign(def.sign, '#ff4040', cx, 5.9, cz - d / 2 - 0.08, Math.PI, def.id === 'hospital-beach' ? 9 : 7, def.nameUr);

    // ---- Interior (ground floor) ----
    // Reception desk (east, near the entrance) + computer + phone + chair.
    addBox(M.trunkMat, cx + 6.5, 0.55, cz - 4.2, 2.4, 1.1, 0.8);
    addCollider(cx + 5.3, cx + 7.7, cz - 4.6, cz - 3.8);
    addBox(M.darkWindowMat, cx + 6.5, 1.35, cz - 4.3, 0.9, 0.6, 0.06); // computer screen
    addBox(M.trunkMat, cx + 6.5, 1.15, cz - 4.3, 0.2, 0.1, 0.15); // screen neck
    addBox(M.warmWindowMat, cx + 7.3, 1.18, cz - 4.2, 0.3, 0.12, 0.25); // phone
    addBox(M.trunkMat, cx + 7.5, 0.45, cz - 5.2, 0.5, 0.08, 0.5); // chair seat
    addBox(M.trunkMat, cx + 7.75, 0.75, cz - 5.2, 0.08, 0.6, 0.5); // chair back
    // Waiting chairs: 6 along the west wall, facing east.
    for (const wz of [cz - 4.2, cz - 2.2, cz - 0.2, cz + 1.8, cz + 3.8, cz + 5.8]) {
      addBox(M.curbMat, cx - 8, 0.45, wz, 0.55, 0.08, 0.55); // seat
      addBox(M.curbMat, cx - 8.3, 0.75, wz, 0.08, 0.6, 0.55); // back
      counts.hospitalChairs++;
    }
    // Low table + magazines between the chair rows.
    addBox(M.trunkMat, cx - 5.5, 0.4, cz + 0.8, 1.2, 0.08, 0.7);
    addBox(M.trunkMat, cx - 5.5, 0.2, cz + 0.8, 0.12, 0.4, 0.12);
    addBox(M.roofMat, cx - 5.8, 0.5, cz + 0.8, 0.4, 0.06, 0.3); // magazine 1
    addBox(M.warmWindowMat, cx - 5.2, 0.5, cz + 0.8, 0.4, 0.06, 0.3); // magazine 2
    addCollider(cx - 6.1, cx - 4.9, cz + 0.45, cz + 1.15);
    // 3 beds along the south wall + IV stand each.
    for (const bx of [cx - 6, cx, cx + 6]) {
      addBox(M.trunkMat, bx, 0.18, cz + 6.3, 1.1, 0.35, 2.1); // frame
      addBox(M.houseWallMats[1], bx, 0.45, cz + 6.3, 1.0, 0.2, 2.0); // mattress
      addBox(M.houseWallMats[3], bx, 0.58, cz + 7, 0.9, 0.15, 0.5); // pillow (south end)
      addBox(M.houseWallMats[2], bx, 0.58, cz + 5.8, 0.95, 0.12, 1.0); // blanket
      addCollider(bx - 0.55, bx + 0.55, cz + 5.25, cz + 7.35);
      // IV stand: pole + bag beside the bed head.
      addBox(M.poleMat, bx + 0.75, 0.9, cz + 7, 0.06, 1.8, 0.06);
      addBox(whiteFrameMat, bx + 0.75, 1.75, cz + 7, 0.3, 0.4, 0.1); // IV bag
      counts.hospitalBeds++;
    }
    // Medical cabinet (east wall) with a glass front.
    addBox(M.trunkMat, cx + 9.3, 1.1, cz + 1.8, 0.6, 2.2, 1.2);
    addBox(M.darkWindowMat, cx + 9, 1.1, cz + 1.8, 0.06, 1.6, 0.9); // glass front
    addCollider(cx + 9, cx + 9.6, cz + 1.2, cz + 2.4);
    // Wall clock on the north wall (inside), above the waiting chairs.
    {
      const clockGeo = new T.CylinderGeometry(0.4, 0.4, 0.06, 20);
      bucketAdd(whiteFrameMat, clockGeo, xform(cx - 4, 3.5, cz - 7.85, Math.PI / 2, 1, 1, 1));
      tris += geoTris(clockGeo);
      boxes += 1;
      addBox(M.poleMat, cx - 4, 3.5, cz - 7.88, 0.05, 0.3, 0.04); // minute hand
      addBox(M.poleMat, cx - 4, 3.42, cz - 7.88, 0.2, 0.05, 0.04); // hour hand
    }
    lightPanel(cx - 4, cz, h - 0.1, 2.5, 1.2);
    lightPanel(cx + 4, cz, h - 0.1, 2.5, 1.2);
    addCeilingFan(cx, cz, h - 0.45);
    // Both hospitals share the 'hospital' zone action so the SAME heal
    // button + healAtHospital() wiring serves both (index.html SPEC 2).
    zones.push({
      id: def.id, x: def.x, z: def.z, r: def.zoneR,
      label: def.name, labelUr: def.nameUr, action: 'hospital', door,
    });
  }
  for (const def of HOSPITALS) buildHospital(def);

  // -------------------------------------------------------------------------
  // 2. POLICE STATION (-65, 55) — 20 x 14, one tall storey (8 m) + parapet.
  //    Door faces north (-z) onto the forecourt / EW avenue.
  // -------------------------------------------------------------------------
  {
    const cx = -65, cz = 55, w = 20, d = 14, h = 8;
    const wallMat = M.houseWallMats[0]; // cream plaster
    const door = buildRoom(cx, cz, w, d, h, wallMat, 'N', 3, 2.6);
    plinthAndCornice(cx, cz, w, d, h, h + 0.1);
    parapet(cx, cz, w, d, h + 0.2);
    // Navy band around the building at y 3.2..4.0 (proud of the walls).
    addBox(policeBlueMat, cx, 3.6, cz - d / 2 - 0.08, w + 0.1, 0.8, 0.16);
    addBox(policeBlueMat, cx, 3.6, cz + d / 2 + 0.08, w + 0.1, 0.8, 0.16);
    addBox(policeBlueMat, cx - w / 2 - 0.08, 3.6, cz, 0.16, 0.8, d + 0.1);
    addBox(policeBlueMat, cx + w / 2 + 0.08, 3.6, cz, 0.16, 0.8, d + 0.1);
    // Entrance: frame + double NAVY doors swung inward + canopy + steps.
    addDoorFrame(cx, cz - d / 2, 'N', 3, 2.6, whiteFrameMat);
    addDoorLeaves(cx, cz - d / 2, 'N', 3, 2.6, policeBlueMat);
    addBox(whiteFrameMat, cx, 3.2, cz - d / 2 - 1.4, 5.5, 0.18, 3.0); // canopy
    for (const px of [cx - 2.4, cx + 2.4]) {
      addBox(M.poleMat, px, 1.6, cz - d / 2 - 2.6, 0.12, 3.2, 0.12);
      addCollider(px - 0.1, px + 0.1, cz - d / 2 - 2.7, cz - d / 2 - 2.5);
    }
    addBox(M.sidewalkMat, cx, 0.09, cz - d / 2 - 0.9, 4.2, 0.18, 1.8); // step 1
    addBox(M.sidewalkMat, cx, 0.24, cz - d / 2 - 0.45, 3.6, 0.18, 0.9); // step 2
    // Police badge disc above the canopy: navy disc + gold centre.
    {
      const discGeo = new T.CylinderGeometry(0.9, 0.9, 0.08, 24);
      bucketAdd(policeBlueMat, discGeo, xform(cx, 5.5, cz - d / 2 - 0.12, Math.PI / 2, 1, 1, 1));
      tris += geoTris(discGeo);
      boxes += 1;
      const goldGeo = new T.CylinderGeometry(0.5, 0.5, 0.1, 24);
      bucketAdd(goldMat, goldGeo, xform(cx, 5.5, cz - d / 2 - 0.14, Math.PI / 2, 1, 1, 1));
      tris += geoTris(goldGeo);
      boxes += 1;
    }
    // Front windows with BARS (3 vertical poles each) — 2 lit at night.
    for (const [wx, lit] of [[-72, true], [-69, false], [-61, false], [-58, true]]) {
      glassWindow(wx, 2.2, cz - d / 2, 1.6, 1.5, 'N', lit); counts.policeWindows++;
      for (const bx of [wx - 0.5, wx, wx + 0.5]) {
        addBox(M.poleMat, bx, 2.2, cz - d / 2 - 0.18, 0.06, 1.5, 0.06); // bar
      }
    }
    // Side + back windows (no bars).
    glassWindow(cx - w / 2, 2.2, 52, 1.6, 1.5, 'W'); counts.policeWindows++;
    glassWindow(cx - w / 2, 2.2, 58, 1.6, 1.5, 'W'); counts.policeWindows++;
    glassWindow(cx + w / 2, 2.2, 52, 1.6, 1.5, 'E'); counts.policeWindows++;
    glassWindow(cx + w / 2, 2.2, 58, 1.6, 1.5, 'E'); counts.policeWindows++;
    glassWindow(-71, 2.2, cz + d / 2, 1.6, 1.5, 'S'); counts.policeWindows++;
    glassWindow(-65, 2.2, cz + d / 2, 1.6, 1.5, 'S'); counts.policeWindows++;
    glassWindow(-59, 2.2, cz + d / 2, 1.6, 1.5, 'S'); counts.policeWindows++;
    // Roof: antenna + AC box + small red/blue beacon (static).
    addBox(M.poleMat, -58, 9.8, 60, 0.1, 3.2, 0.1); // antenna
    addBox(M.poleMat, -58, 11.2, 60, 1.2, 0.08, 0.08); // antenna crossbar
    addBox(M.curbMat, -72, 8.7, 59, 1.2, 0.8, 0.8); // AC box
    addBox(redCrossMat, -72, 9.25, 50.5, 0.4, 0.25, 0.25); // roof beacon (red)
    addBox(policeBlueMat, -71.2, 9.25, 50.5, 0.4, 0.25, 0.25); // roof beacon (blue)
    // Main sign above the entrance (front faces north = -z, rotY PI).
    sign('POLICE STATION', '#2060ff', cx, 6.8, cz - d / 2 - 0.08, Math.PI, 8, 'پولیس سٹیشن');
    // Forecourt plaza (paved pad in front of the station) + planters + bench.
    addBox(M.sidewalkMat, cx, 0.06, 44, 20, 0.12, 8);
    for (const px of [-73, -57]) {
      addBox(M.curbMat, px, 0.3, 42, 1.2, 0.6, 1.2); // planter
      addBox(M.houseWallMats[2], px, 0.85, 42, 0.9, 0.5, 0.9); // shrub
    }
    addBox(M.trunkMat, -65, 0.45, 41.5, 1.8, 0.08, 0.5); // bench seat
    addBox(M.trunkMat, -65, 0.75, 41.25, 1.8, 0.6, 0.08); // bench back
    addBox(M.trunkMat, -65.7, 0.22, 41.5, 0.1, 0.45, 0.45); // bench leg
    addBox(M.trunkMat, -64.3, 0.22, 41.5, 0.1, 0.45, 0.45); // bench leg
    // Flagpole + waving flag in the forecourt (west side, clear of the door lane).
    addBox(M.poleMat, -71, 3.5, 44, 0.12, 7, 0.12);
    {
      flagMesh = new T.Group();
      const blueMat = new T.MeshStandardMaterial({ color: 0x1a2a55, roughness: 0.7, side: T.DoubleSide });
      const whiteMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.7, side: T.DoubleSide });
      const stripe = new T.Mesh(new T.BoxGeometry(1.6, 0.55, 0.04), blueMat);
      stripe.position.set(0.85, 0.28, 0);
      stripe.userData.isFlag = true;
      flagMesh.add(stripe);
      const stripe2 = new T.Mesh(new T.BoxGeometry(1.6, 0.55, 0.04), whiteMat);
      stripe2.position.set(0.85, -0.28, 0);
      stripe2.userData.isFlag = true;
      flagMesh.add(stripe2);
      flagMesh.position.set(-71, 6.6, 44);
      group.add(flagMesh);
    }

    // ---- Interior ----
    // Front desk (east wall) + chair.
    addBox(M.trunkMat, -57.5, 0.55, 52, 0.8, 1.1, 2.4);
    addCollider(-57.9, -57.1, 50.8, 53.2);
    addBox(M.darkWindowMat, -57.9, 1.35, 52, 0.06, 0.6, 0.9); // computer screen
    addBox(M.trunkMat, -57, 0.45, 53.5, 0.5, 0.08, 0.5); // chair seat
    addBox(M.trunkMat, -56.75, 0.75, 53.5, 0.08, 0.6, 0.5); // chair back
    // Waiting chairs: 2 on the west wall, facing east.
    for (const wz of [52, 54]) {
      addBox(M.curbMat, -73, 0.45, wz, 0.55, 0.08, 0.55);
      addBox(M.curbMat, -73.3, 0.75, wz, 0.08, 0.6, 0.55);
      counts.policeChairs++;
    }
    // Notice board (west wall) + paper notes.
    addBox(M.trunkMat, -74.8, 1.8, 56, 0.1, 1.2, 1.6);
    addBox(whiteFrameMat, -74.74, 1.9, 55.6, 0.04, 0.4, 0.3);
    addBox(whiteFrameMat, -74.74, 1.6, 56.2, 0.04, 0.4, 0.3);
    addBox(whiteFrameMat, -74.74, 2.1, 56.1, 0.04, 0.3, 0.3);
    // Lockers: 3 tall boxes along the south wall (east end).
    for (const lx of [-57.5, -58.8, -60.1]) {
      addBox(policeBlueMat, lx, 1.1, 60.8, 0.6, 2.2, 0.6);
      addBox(goldMat, lx, 1.1, 60.45, 0.08, 0.08, 0.06); // locker handle
      counts.policeLockers++;
    }
    addCollider(-60.4, -57.2, 60.5, 61.1);
    // 2 cells at the back (south) west end: side walls + barred fronts.
    for (const [cx0, cx1] of [[-73, -69], [-68, -64]]) {
      const cz0 = 58, cz1 = 61.5;
      // Side walls (thin, full height 2.6) + back is the room's south wall.
      addBox(M.curbMat, cx0, 1.3, (cz0 + cz1) / 2, 0.12, 2.6, cz1 - cz0);
      addBox(M.curbMat, cx1, 1.3, (cz0 + cz1) / 2, 0.12, 2.6, cz1 - cz0);
      // Barred front at z=58: top/bottom rails + 5 vertical bars.
      const cmx = (cx0 + cx1) / 2;
      addBox(M.poleMat, cmx, 2.5, cz0, cx1 - cx0, 0.12, 0.12);
      addBox(M.poleMat, cmx, 0.15, cz0, cx1 - cx0, 0.12, 0.12);
      for (let i = 0; i <= 4; i++) {
        const bx = cx0 + 0.2 + (i * (cx1 - cx0 - 0.4)) / 4;
        addBox(M.poleMat, bx, 1.3, cz0, 0.08, 2.4, 0.08);
      }
      addCollider(cx0, cx1, cz0 - 0.1, cz0 + 0.1); // barred front blocks entry
      addCollider(cx0 - 0.06, cx0 + 0.06, cz0, cz1);
      addCollider(cx1 - 0.06, cx1 + 0.06, cz0, cz1);
      // Bench + bed inside the cell.
      addBox(M.trunkMat, cmx, 0.25, cz1 - 0.5, 2.2, 0.5, 0.6); // bench
      addBox(M.trunkMat, cx0 + 0.8, 0.18, cz1 - 1.6, 0.9, 0.35, 1.6); // bed frame
      addBox(M.houseWallMats[1], cx0 + 0.8, 0.42, cz1 - 1.6, 0.85, 0.18, 1.5); // mattress
      counts.policeCells++;
    }
    lightPanel(-68, 55, h - 0.1, 2.5, 1.2);
    lightPanel(-62, 55, h - 0.1, 2.5, 1.2);
    addCeilingFan(-65, 55, h - 0.45);
    zones.push({
      id: 'police', x: POLICE_STATION.zone.x, z: POLICE_STATION.zone.z, r: POLICE_STATION.zone.r,
      label: 'Police Station', labelUr: 'پولیس سٹیشن', action: 'police', door,
    });
  }

  return {
    colliders,
    zones,
    doors: getCivicDoors(),
    counts: { boxes, tris, signs, colliders: colliders.length, ...counts },
    facadeMats: [litWindowMat],
    update,
    setAnimationEnabled,
    civic: {
      hospitals: HOSPITALS.map((d) => ({
        id: d.id, name: d.name, nameUr: d.nameUr,
        center: [d.x, d.z], door: d.door, zone: { x: d.x, z: d.z, r: d.zoneR },
      })),
      hospital: { center: [HOSPITAL.x, HOSPITAL.z], door: HOSPITAL.door, zone: { x: HOSPITAL.x, z: HOSPITAL.z, r: HOSPITAL.zoneR } },
      hospitalBeach: { center: [HOSPITAL_BEACH.x, HOSPITAL_BEACH.z], door: HOSPITAL_BEACH.door, zone: { x: HOSPITAL_BEACH.x, z: HOSPITAL_BEACH.z, r: HOSPITAL_BEACH.zoneR } },
      police: { center: POLICE_STATION.center, door: POLICE_STATION.door, zone: POLICE_STATION.zone },
      doors: getCivicDoors(),
      npcSpots: { hospital: HOSPITAL_NPC_SPOTS, hospitalBeach: HOSPITAL_BEACH_NPC_SPOTS, police: POLICE_NPC_SPOTS },
      guardPosts: POLICE_GUARD_POSTS,
    },
  };
}
