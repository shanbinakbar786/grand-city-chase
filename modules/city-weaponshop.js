// ============================================================================
// Grand City Chase — WEAPON SHOP (Round 13, Worker W4)
// ----------------------------------------------------------------------------
// An enterable weapon shop at the east end of the Shop Row (Downtown):
// centre (268, 20), footprint x 259..277, z 12..28, front wall on z=12
// facing the EW avenue — the same frontage pattern as the Bakery / Water /
// Tea / Grocery shops in modules/city-terrain.js (4 m door gap, lintel,
// glass shopfront, sign over the door, furnished interior).
//
// WHAT IT IS: a shop that sells the game's 12 weapons for coins.
// Scare + knock-out ONLY — never kill, no blood, no gore (Play Store
// policy). No real brands, no copied assets.
//
// PRICES: NOT re-priced here. The 12 prices come from modules/police.js
// WEAPONS (the canonical price list — the existing shop panel in
// index.html already sells these same 12 at these prices). This module
// re-exports them with English + Urdu names so the shop UI and the
// harness read one source of truth.
//
// BUY LOGIC: buyWeapon(id, coins, ownedIds) mirrors vehicles.js buyCar
// exactly — pure data, no DOM, no storage:
//   { ok: true, coins, weapon } on success
//   { ok: false, error: 'unknown-weapon' | 'already-owned' |
//     'not-enough-coins', coins, price? } on failure.
// buyWeapon does NOT mutate the owned list (like buyCar): the caller
// (index.html, PATCH SPEC 5) pushes res.weapon.id into ownedWeapons,
// sets currentWeapon, and calls persistGear() — owned weapons persist in
// localStorage key 'gcc_gear_v1' { weapons, current, ... }, NOT in
// gcc_save_v1 (missions.js has no weapons field).
//
// GEOMETRY: follows modules/city-interiors.js buildInteriors — bucketAdd
// via ctx, shared ctx.mats where possible, local materials only for
// shop-specific surfaces (9 new merged meshes). Walls carry AABBs with a
// DOORWAY GAP (no collider x 266..270 at z=12, no lintel collider).
// Display weapons are recognisable primitive-built shapes (12-segment
// cylinders + boxes, PBR gunmetal / wood) — stylised, non-gory. Full
// GTA 5 rendered-video realism is impossible in a phone browser game;
// these are the best primitive-built models the phone holds smoothly.
// ============================================================================

import * as THREE from 'three';
import { WEAPONS } from './police.js';

// ---------------------------------------------------------------------------
// Position (LOCKED — verified clear, see r13-w4-notes.md)
//   East end of Shop Row: Grocery ends x=252 (7 m gap); east ring road
//   x=300 (295..305) — 18 m clear; cinema x 230..270 z -140..-110 (far
//   north); port promenade x=340 clear; avenue lamps stop at |x|=210.
//   NOT on any road: EW avenue z -5..5, NS avenue x -5..5, ring x 295..305.
// ---------------------------------------------------------------------------
export const WEAPON_SHOP = {
  id: 'weapon-shop',
  name: 'Weapon Shop',
  nameUr: 'ہتھیاروں کی دکان',
  cx: 268,
  frontZ: 12,
  backZ: 28,
  x0: 259,
  x1: 277,
  w: 18,
  d: 16,
  h: 7,
  door: { x: 268, z: 12 },
  interior: { x: 268, z: 20 },
  zone: { x: 268, z: 20, r: 6 },
};

// Door-registry entry (same shape as city-interiors.js ENTERABLE_DOORS):
// outside point 2 m north of the door wall, inside point 2 m inside.
export const WEAPON_SHOP_DOOR = {
  id: 'weapon-shop',
  label: 'Weapon Shop',
  building: 'weapon-shop',
  position: [268, 0, 10],
  insidePosition: [268, 0, 14],
};

/** Fresh copy of the door-registry entry (mutating it corrupts nothing). */
export function getWeaponShopDoor() {
  return {
    id: WEAPON_SHOP_DOOR.id,
    label: WEAPON_SHOP_DOOR.label,
    building: WEAPON_SHOP_DOOR.building,
    position: [...WEAPON_SHOP_DOOR.position],
    insidePosition: [...WEAPON_SHOP_DOOR.insidePosition],
  };
}

// ---------------------------------------------------------------------------
// Shop catalogue — the 12 weapons, EN + UR, prices from police.js WEAPONS.
// ---------------------------------------------------------------------------
const URDU_NAME = {
  pistol: 'پستول',
  rifle: 'رائفل',
  shotgun: 'شاٹ گن',
  sniper: 'سنائپر',
  smg: 'ایس ایم جی',
  'water-blaster': 'واٹر بلاسٹر',
  'paintball-gun': 'پینٹ بال گن',
  'toy-blaster': 'کھلونا بلاسٹر',
  'stun-gun': 'سٹن گن',
  slingshot: 'غلیل',
  'smoke-bomb': 'دھواں بم',
  'baseball-bat': 'بیس بال بیٹ',
};

const DESCRIPTION = {
  real: 'Real weapon — scares + knocks out (bayhosh) only. Never kills.',
  fun: 'Fun weapon — scares + knocks out (bayhosh) only. Never kills.',
};
const DESCRIPTION_UR = {
  real: 'اصلی ہتھیار — صرف ڈرانے یا بے ہوش کرنے کے لیے۔ کبھی نہیں مارتا۔',
  fun: 'مزاحیہ ہتھیار — صرف ڈرانے یا بے ہوش کرنے کے لیے۔ کبھی نہیں مارتا۔',
};

export const WEAPON_SHOP_ITEMS = WEAPONS.map((w) => ({
  id: w.id,
  name: w.name,
  nameUr: URDU_NAME[w.id] || w.name,
  type: w.type === 'real' ? 'Real' : 'Fun',
  typeUr: w.type === 'real' ? 'اصلی' : 'تفریحی',
  price: w.price,
  scarePower: w.scarePower,
  description: DESCRIPTION[w.type] || DESCRIPTION.fun,
  descriptionUr: DESCRIPTION_UR[w.type] || DESCRIPTION_UR.fun,
}));

// Price list (canonical — police.js WEAPONS). Missions pay 300–5000 coins,
// so the fun weapons are early-game and the real ones are mid/late-game.
//   Slingshot 80, Baseball Bat 100, Toy Blaster 120, Water Blaster 150,
//   Smoke Bomb 200, Paintball Gun 250, Stun Gun 350, Pistol 600,
//   Shotgun 900, SMG 1000, Rifle 1200, Sniper 1500.
export const WEAPON_SHOP_PRICES = Object.fromEntries(
  WEAPON_SHOP_ITEMS.map((w) => [w.id, w.price]),
);

// ---------------------------------------------------------------------------
// Buy logic — pure, mirrors vehicles.js buyCar(id, coins, ownedIds).
// ---------------------------------------------------------------------------
/**
 * Buy a weapon with coins.
 * @param {string} id — weapon id from WEAPONS
 * @param {number} coins — coins the player currently has
 * @param {string[]} [ownedIds=[]] — weapon ids the player already owns
 * @returns {{ok:true, coins:number, weapon:Object} |
 *           {ok:false, error:string, coins:number, price?:number}}
 */
export function buyWeapon(id, coins, ownedIds = []) {
  const entry = WEAPON_SHOP_ITEMS.find((w) => w.id === id);
  if (!entry) return { ok: false, error: 'unknown-weapon', coins };
  if (ownedIds.includes(id)) {
    return { ok: false, error: 'already-owned', coins, price: entry.price };
  }
  if (coins < entry.price) {
    return { ok: false, error: 'not-enough-coins', coins, price: entry.price };
  }
  return { ok: true, coins: coins - entry.price, weapon: { ...entry } };
}

/**
 * User-facing message for a buyWeapon result, EN or UR.
 * @param {Object} res — a buyWeapon() result
 * @param {string} [lang='en'] — 'en' | 'ur'
 * @returns {string}
 */
export function buyWeaponMessage(res, lang = 'en') {
  const ur = lang === 'ur';
  if (res.ok) {
    const name = ur ? res.weapon.nameUr : res.weapon.name;
    return ur ? `خرید لیا: ${name}!` : `Bought: ${name}!`;
  }
  if (res.error === 'already-owned') {
    return ur ? 'آپ کے پاس یہ ہتھیار پہلے سے موجود ہے' : 'You already own this weapon';
  }
  if (res.error === 'not-enough-coins') {
    const short = Math.max(0, (res.price || 0) - res.coins);
    return ur
      ? `سکے کم ہیں — آپ کو ${short} سکے اور چاہییں۔`
      : `Not enough coins — you need ${short} more coins.`;
  }
  return ur ? 'نامعلوم ہتھیار' : 'Unknown weapon';
}

/**
 * UI rows for the shop panel: every weapon with price, owned state and
 * affordability at the given coin balance (same shape the existing
 * renderShop() WEAPONS section uses).
 */
export function weaponShopRows(coins, ownedIds = []) {
  const owned = Array.isArray(ownedIds) ? ownedIds : [];
  return WEAPON_SHOP_ITEMS.map((w) => ({
    ...w,
    owned: owned.includes(w.id),
    affordable: coins >= w.price,
  }));
}

// ---------------------------------------------------------------------------
// Geometry — buildWeaponShop(ctx)
// ctx shape: same as buildInteriors / buildTerrain (world.js):
//   THREE, group, bucketAdd(material, geometry, matrix, opts?),
//   xform(x, y, z, ry=0, sx=1, sy=1, sz=1, rx=0, rz=0), boxGeo,
//   mats: { roofMat, sidewalkMat, warmWindowMat, darkWindowMat, poleMat },
//   addSign(text, color, x, y, z, rotY, w, subText)
// ---------------------------------------------------------------------------
const BOX_TRIS = 12;

export function buildWeaponShop(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const M = ctx.mats;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  const zones = [];
  let pieces = 0;
  let tris = 0;

  // --- Local materials (9 new merged meshes; everything else reuses
  // shared world buckets, so it merges into existing meshes). ---
  const facadeMat = new T.MeshStandardMaterial({ color: 0x2e3d33, roughness: 0.9 }); // gunmetal-green plaster
  const trimMat = new T.MeshStandardMaterial({ color: 0x8a6d2f, roughness: 0.4, metalness: 0.6 }); // brass trim
  const glassMat = new T.MeshStandardMaterial({ color: 0x9fc8e8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.35 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 }); // dark walnut counter/racks
  const woodLightMat = new T.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.75 }); // gun stocks
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.35, metalness: 0.75 }); // gunmetal
  const darkMat = new T.MeshStandardMaterial({ color: 0x22222c, roughness: 0.7 }); // grips / register
  const accentMat = new T.MeshStandardMaterial({ color: 0xd8641e, roughness: 0.5 }); // safety-orange fun weapons
  const redMat = new T.MeshStandardMaterial({ color: 0x7a1e1e, roughness: 0.95 }); // rug
  const localMats = [facadeMat, trimMat, glassMat, woodMat, woodLightMat, steelMat, darkMat, accentMat, redMat];

  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }
  function addBox(mat, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz, rx, rz));
    pieces += 1;
    tris += BOX_TRIS;
  }
  function addCyl(mat, x, y, z, rTop, rBot, h, seg = 12, rx = 0, ry = 0, rz = 0) {
    const geo = new T.CylinderGeometry(rTop, rBot, h, seg);
    bucketAdd(mat, geo, xform(x, y, z, ry, 1, 1, 1, rx, rz));
    pieces += 1;
    tris += 4 * seg; // side 2*seg + top cap seg + bottom cap seg
  }
  function addPlane(mat, x, y, z, w, h, ry = 0, rx = 0) {
    const geo = new T.PlaneGeometry(w, h);
    bucketAdd(mat, geo, xform(x, y, z, ry, 1, 1, 1, rx, 0));
    pieces += 1;
    tris += 2;
  }

  const S = WEAPON_SHOP;
  const x0 = S.x0, x1 = S.x1, cx = S.cx, fz = S.frontZ, bz = S.backZ, h = S.h;
  const g0 = cx - 2, g1 = cx + 2; // 4 m door gap

  // ================= EXTERIOR =================
  // Front wall (z=12) with door gap + lintel; back + side walls; floor;
  // roof + parapet + brass cornice. Colliders mirror the walls, with NO
  // collider across the door gap and none for the lintel above it.
  addBox(facadeMat, (x0 + g0) / 2, h / 2, fz, g0 - x0, h, 0.6);
  addCollider(x0, g0, fz - 0.3, fz + 0.3);
  addBox(facadeMat, (g1 + x1) / 2, h / 2, fz, x1 - g1, h, 0.6);
  addCollider(g1, x1, fz - 0.3, fz + 0.3);
  addBox(facadeMat, cx, (3.5 + h) / 2, fz, 4, h - 3.5, 0.6); // lintel, no collider
  addBox(facadeMat, cx, h / 2, bz, S.w, h, 0.6);
  addCollider(x0, x1, bz - 0.3, bz + 0.3);
  addBox(facadeMat, x0, h / 2, fz + S.d / 2, 0.6, h, S.d);
  addCollider(x0 - 0.3, x0 + 0.3, fz, bz);
  addBox(facadeMat, x1, h / 2, fz + S.d / 2, 0.6, h, S.d);
  addCollider(x1 - 0.3, x1 + 0.3, fz, bz);
  addBox(M.sidewalkMat, cx, 0.05, fz + S.d / 2, S.w, 0.1, S.d); // floor
  addBox(M.roofMat, cx, h + 0.2, fz + S.d / 2, S.w + 0.6, 0.4, S.d + 0.6); // roof
  addBox(M.roofMat, cx, h + 0.9, fz, S.w + 0.6, 1.0, 0.6); // front parapet
  addBox(trimMat, cx, h - 0.15, fz - 0.32, S.w, 0.25, 0.12); // brass cornice
  // Door frame (brass) + jambs.
  addBox(trimMat, g0 - 0.1, 1.75, fz, 0.25, 3.5, 0.7);
  addBox(trimMat, g1 + 0.1, 1.75, fz, 0.25, 3.5, 0.7);
  addBox(trimMat, cx, 3.6, fz, 4.3, 0.25, 0.7);
  // Canopy over the door (dark steel, slight tilt).
  addBox(steelMat, cx, 3.85, fz - 0.8, 6, 0.1, 2, 0, 0.25, 0);
  // Glass double door, leaves swung inward (mall front-door pattern:
  // each leaf doorW/2 wide, centred doorW/4 off centre, rotated ~69°).
  for (const s of [-1, 1]) {
    const lx = cx + s * 1.025;
    addBox(glassMat, lx, 1.15, fz + 0.9, 0.08, 2.3, 1.95, s * 1.2);
    addBox(steelMat, lx - s * 0.35, 1.15, fz + 0.45, 0.06, 0.06, 0.5, s * 1.2); // handle bar
  }
  // Glass shopfront windows flanking the door (face the avenue, rotY PI)
  // with brass frames; a display weapon stands just inside each one.
  for (const wx of [cx - 5, cx + 5]) {
    addPlane(glassMat, wx, 1.9, fz - 0.32, 3, 2.2, Math.PI);
    addBox(trimMat, wx, 3.05, fz - 0.3, 3.2, 0.12, 0.12);
    addBox(trimMat, wx, 0.75, fz - 0.3, 3.2, 0.12, 0.12);
    addBox(trimMat, wx - 1.55, 1.9, fz - 0.3, 0.12, 2.4, 0.12);
    addBox(trimMat, wx + 1.55, 1.9, fz - 0.3, 0.12, 2.4, 0.12);
  }
  // Warm wall sconces beside the door (shared warmWindowMat: world.js
  // already day/night-syncs it — lit gold at night, dark glass by day).
  for (const sx of [cx - 3.5, cx + 3.5]) {
    addBox(M.warmWindowMat, sx, 3.0, fz - 0.35, 0.3, 0.55, 0.12);
    addBox(M.poleMat, sx, 3.35, fz - 0.32, 0.36, 0.1, 0.1);
  }
  // A-frame pavement sign on the sidewalk, west of the door.
  addBox(woodMat, cx - 7, 0.55, fz - 1.7, 0.7, 1.1, 0.06, 0, 0.3, 0);
  addBox(woodMat, cx - 7, 0.55, fz - 1.3, 0.7, 1.1, 0.06, 0, -0.3, 0);
  addBox(woodMat, cx - 7, 1.05, fz - 1.5, 0.7, 0.08, 0.5);
  // Main sign over the door + interior policy sign on the back wall.
  if (addSign) {
    addSign('WEAPON SHOP', '#ff2d95', cx, 5.5, fz - 0.35, Math.PI, 9, 'ہتھیاروں کی دکان');
    addSign('SCARE + KNOCK OUT ONLY', '#ffd27a', cx, 4.2, bz - 0.4, Math.PI, 6, 'صرف ڈرانا یا بے ہوش کرنا');
  }

  // ================= DISPLAY-WEAPON BUILDERS =================
  // All shapes are recognisable stylised weapons (no real brands).
  // Vertical long guns stand on the west rack (base y, barrel up +y).
  function longGunVertical(x, yBase, z, kind) {
    const barrelLen = kind === 'sniper' ? 0.8 : kind === 'shotgun' ? 0.55 : kind === 'smg' ? 0.25 : 0.5;
    const bodyH = kind === 'smg' ? 0.4 : 0.55;
    addBox(woodLightMat, x, yBase + 0.18, z, 0.09, 0.35, 0.06); // stock
    addBox(steelMat, x, yBase + 0.35 + bodyH / 2, z, 0.07, bodyH, 0.05); // receiver
    addCyl(steelMat, x, yBase + 0.35 + bodyH + barrelLen / 2, z, 0.02, 0.02, barrelLen, 12); // barrel
    if (kind === 'shotgun') {
      addCyl(steelMat, x, yBase + 0.35 + bodyH + barrelLen / 2 - 0.05, z + 0.045, 0.025, 0.025, barrelLen - 0.1, 12); // 2nd barrel
      addBox(woodMat, x, yBase + 0.55, z + 0.05, 0.06, 0.22, 0.05); // pump
    }
    if (kind === 'sniper') {
      addCyl(darkMat, x, yBase + 0.35 + bodyH + 0.05, z, 0.03, 0.03, 0.2, 12, Math.PI / 2); // scope
      addBox(darkMat, x, yBase + 0.35 + bodyH - 0.02, z, 0.05, 0.08, 0.05); // scope mount
    }
    addBox(darkMat, x, yBase + 0.28, z - 0.02, 0.05, kind === 'smg' ? 0.26 : 0.16, 0.04); // magazine
    addBox(darkMat, x, yBase + 0.32, z, 0.05, 0.1, 0.06); // grip
  }
  // Horizontal hand weapons on the east rack (point along +z, grip down).
  function handWeapon(x, y, z, kind) {
    if (kind === 'water-blaster') {
      addBox(accentMat, x, y, z, 0.09, 0.12, 0.3); // body
      addCyl(accentMat, x, y + 0.1, z - 0.02, 0.05, 0.05, 0.14, 12); // tank
      addCyl(steelMat, x, y + 0.01, z + 0.26, 0.035, 0.035, 0.22, 12, Math.PI / 2); // nozzle
      addBox(darkMat, x, y - 0.1, z, 0.05, 0.12, 0.06); // grip
    } else if (kind === 'paintball-gun') {
      addBox(steelMat, x, y, z, 0.08, 0.1, 0.3);
      addCyl(darkMat, x, y + 0.11, z - 0.03, 0.09, 0.07, 0.16, 12); // hopper
      addCyl(steelMat, x, y + 0.01, z + 0.27, 0.03, 0.03, 0.2, 12, Math.PI / 2); // barrel
      addBox(darkMat, x, y - 0.1, z, 0.05, 0.12, 0.06);
    } else if (kind === 'toy-blaster') {
      addBox(accentMat, x, y, z, 0.09, 0.11, 0.28);
      addCyl(accentMat, x, y + 0.01, z + 0.26, 0.04, 0.04, 0.2, 12, Math.PI / 2);
      addBox(darkMat, x, y - 0.1, z, 0.05, 0.12, 0.06);
    } else if (kind === 'pistol') {
      addBox(steelMat, x, y, z, 0.07, 0.09, 0.32); // slide
      addCyl(steelMat, x, y, z + 0.24, 0.025, 0.025, 0.14, 12, Math.PI / 2); // muzzle
      addBox(darkMat, x, y - 0.1, z - 0.05, 0.05, 0.13, 0.07); // grip
    } else if (kind === 'stun-gun') {
      addBox(accentMat, x, y, z, 0.08, 0.1, 0.2);
      addBox(steelMat, x - 0.02, y + 0.03, z + 0.14, 0.015, 0.06, 0.015); // prong L
      addBox(steelMat, x + 0.02, y + 0.03, z + 0.14, 0.015, 0.06, 0.015); // prong R
      addBox(darkMat, x, y - 0.1, z, 0.05, 0.11, 0.06);
    }
  }
  function smokeBomb(x, y, z) {
    addCyl(steelMat, x, y, z, 0.05, 0.05, 0.16, 12); // canister
    addCyl(darkMat, x, y + 0.1, z, 0.02, 0.02, 0.05, 8); // fuse cap
  }
  function slingshot(x, y, z) {
    addBox(woodLightMat, x, y - 0.05, z, 0.04, 0.16, 0.04); // handle
    addBox(woodLightMat, x - 0.05, y + 0.06, z, 0.03, 0.12, 0.03); // fork L
    addBox(woodLightMat, x + 0.05, y + 0.06, z, 0.03, 0.12, 0.03); // fork R
  }
  function baseballBat(x, yBase, z, lean = 0.3) {
    // Tapered bat leaning against the back wall (base on floor).
    addCyl(woodLightMat, x, yBase + 0.55, z, 0.035, 0.05, 1.1, 12, 0, 0, lean);
    addBox(darkMat, x - Math.sin(lean) * 0.55, yBase + 0.06, z, 0.05, 0.12, 0.05, 0, 0, lean); // grip
  }

  // ================= INTERIOR =================
  // Rug in the walkway (no collider — walked over).
  addPlane(redMat, cx, 0.07, 17.5, 4, 2.5, 0, -Math.PI / 2);
  // Counter across the room + glass display case on top.
  addBox(woodMat, cx, 0.55, 21, 5, 1.1, 1);
  addCollider(cx - 2.5, cx + 2.5, 20.5, 21.5);
  addBox(woodMat, cx, 1.12, 21, 5.4, 0.08, 1.3); // counter top
  addBox(glassMat, cx, 1.55, 21, 2.5, 0.7, 1.0); // display case
  addBox(woodMat, cx, 1.18, 21, 2.6, 0.06, 1.1); // case base
  // Inside the case: pistol (lying flat), stun gun, smoke bomb.
  addBox(steelMat, cx - 0.7, 1.32, 21, 0.07, 0.06, 0.32, 0.4);
  addBox(darkMat, cx - 0.62, 1.3, 20.92, 0.05, 0.05, 0.1, 0.4);
  handWeapon(cx + 0.55, 1.32, 21, 'stun-gun');
  smokeBomb(cx + 0.95, 1.32, 21);
  // Cash register on the counter's east end.
  addBox(darkMat, cx + 2.3, 1.35, 21, 0.5, 0.35, 0.4);
  addBox(M.darkWindowMat, cx + 2.3, 1.55, 20.85, 0.4, 0.25, 0.05, 0, -0.3, 0);
  // Stool behind the counter (shopkeeper's seat).
  addCyl(steelMat, cx, 0.3, 25.5, 0.05, 0.05, 0.6, 8);
  addCyl(darkMat, cx, 0.65, 25.5, 0.25, 0.25, 0.08, 12);
  addCollider(cx - 0.3, cx + 0.3, 25.2, 25.8);
  // West-wall long-gun rack: rail + 4 vertical long guns.
  addBox(steelMat, x0 + 0.7, 1.6, 20, 0.12, 0.12, 12);
  addBox(woodMat, x0 + 0.6, 0.9, 20, 0.2, 0.12, 12); // lower rail
  const longGuns = ['rifle', 'shotgun', 'sniper', 'smg'];
  longGuns.forEach((kind, i) => {
    longGunVertical(x0 + 1.05, 0, 15.5 + i * 3, kind);
  });
  addCollider(x0 + 0.3, x0 + 1.6, 14, 26);
  // East-wall fun rack: pegboard + 4 hand weapons + slingshot.
  addBox(woodMat, x1 - 0.7, 2.0, 20, 0.1, 3.0, 12);
  handWeapon(x1 - 1.1, 1.3, 16.5, 'water-blaster');
  handWeapon(x1 - 1.1, 2.0, 19.5, 'paintball-gun');
  handWeapon(x1 - 1.1, 2.7, 22.5, 'toy-blaster');
  slingshot(x1 - 1.1, 3.3, 20);
  addCollider(x1 - 1.6, x1 - 0.3, 14, 26);
  // Back-wall shelves with goods boxes (plain colours, no brands) +
  // bat rack (3 bats leaning) + smoke-bomb row.
  addBox(woodMat, cx, 1.2, 27.3, 10, 0.12, 0.8);
  addBox(woodMat, cx, 2.2, 27.3, 10, 0.12, 0.8);
  const goodsMats = [accentMat, steelMat, woodLightMat, darkMat];
  for (let k = 0; k < 6; k++) {
    addBox(goodsMats[k % 4], cx - 4 + k * 1.6, 1.45, 27.3, 0.9, 0.45, 0.6);
  }
  for (let k = 0; k < 4; k++) {
    smokeBomb(cx + 1.2 + k * 0.7, 2.35, 27.3);
  }
  baseballBat(cx - 4.5, 0, 27.1, 0.3);
  baseballBat(cx - 3.5, 0, 27.1, 0.28);
  baseballBat(cx - 2.5, 0, 27.1, 0.32);
  addCollider(cx - 5, cx + 5, 26.9, 27.7);
  // Window displays: a rifle inside the west window, a water blaster
  // inside the east window (seen from the avenue through the glass).
  longGunVertical(cx - 5, 0, 13.2, 'rifle');
  handWeapon(cx + 5, 1.3, 13.4, 'water-blaster');
  // Ceiling light panels (shared warmWindowMat — day/night synced).
  addPlane(M.warmWindowMat, cx - 2, 6.8, 18, 1.6, 1.0, 0, Math.PI / 2);
  addPlane(M.warmWindowMat, cx + 2, 6.8, 23, 1.6, 1.0, 0, Math.PI / 2);

  // ================= ZONES / RETURN =================
  zones.push({
    id: 'weapon-shop',
    x: S.zone.x,
    z: S.zone.z,
    r: S.zone.r,
    label: 'Weapon Shop',
    labelUr: 'ہتھیاروں کی دکان',
    action: 'weapon-shop',
    door: { x: S.door.x, z: S.door.z },
  });

  return {
    colliders,
    zones,
    doors: [getWeaponShopDoor()],
    facadeMats: [], // no new day/night material: ceiling/sconce lights use
    // shared ctx.mats.warmWindowMat, which world.js already syncs.
    shop: WEAPON_SHOP,
    stats: {
      pieces,
      tris,
      meshes: localMats.length, // one merged mesh per local material
      signs: addSign ? 2 : 0,
      colliders: colliders.length,
      zones: zones.length,
      displayWeapons: 4 + 4 + 3 + 3 + 4 + 2, // west rack 4, east rack 4,
      // case 3, bats 3, smoke row 4, window displays 2 = 20
    },
  };
}
