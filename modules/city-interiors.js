/**
 * Grand City Chase — Round 8, Worker B2: ENTERABLE INTERIORS + LIFE ACTIONS
 * ============================================================================
 * NEW module (Round 8). Owns ONLY this file. The coordinator wires it into
 * world.js (import + buildInteriors(ctx) call + collider merge) and wires
 * the zone prompts into index.html (see the integration snippets in the
 * worker report — this file only builds geometry and exports pure logic).
 *
 * What it builds (all static, merged buckets, no new draw calls except
 * ONE new material — see the night-lighting note below):
 *   1. RESTAURANT "Seaside Restaurant" (30,160), Beach boardwalk side.
 *      4 tables + stools, counter, kitchen door, menu board. EAT action.
 *   2. OWN HOUSES x4 in the Village — one per character, ONE parametrized
 *      builder instantiated 4 times (same layout, different wall/door
 *      colour + sign): ARSLAN (-60,-130), SARA (-40,-165),
 *      DANISH (40,-165), AYESHA (60,-130). Each: exterior + ONE interior
 *      room with BED (sleep), BATH corner (bathe), WARDROBE (change
 *      clothes). Plots verified clear of the village house grid
 *      (cols -48..48, rows -186..-112), the NS/EW dirt paths and the
 *      well (7,-153) — see the report for the per-plot clearances.
 *   3. BIG MARKET hall interior (-125,53), Bazaar: 6 stalls
 *      (fruit, cloth, spices, toys, shoes, sweets).
 *   4. LIBRARY reading hall (-280,-280): shelves with book rows +
 *      reading tables with chairs + lamps, librarian counter, rug.
 *      READ action (fun only — no coins, no health).
 *   5. CLOTH SHOP: NO new geometry — the mall clothes-shop room already
 *      exists (city-buildings.js: x 124..136, z -25..-15; zone
 *      MALL_SHOP_ROOM (130,-20) r 6 in index.html). Only a zone entry
 *      here so the coordinator can offer CHANGE CLOTHES there too.
 *
 * NIGHT (Round 8 Expansion 4): the 4 houses + the restaurant (and the
 * library, same material, free) carry LIT WINDOWS made from ONE local
 * material, `litWindowMat` — MeshStandardMaterial, dark glass by day,
 * warm emissive gold at night. It is returned as `facadeMats:
 * [litWindowMat]` so the coordinator can register it in world's
 * dayNightFacadeMats list (same pattern as buildBuildings:
 * `dayNightFacadeMats = [...dayNightFacadeMats, ...result.facadeMats]`),
 * where update() sets `m.emissiveIntensity = k.windows` every frame
 * (~0.10 at noon, ~1.20 at night). Interior ceiling light panels use
 * the SHARED ctx.mats.warmWindowMat, which world.js already syncs
 * (dark glass by day, lit gold by night) — no new material needed.
 *
 * MATERIALS / BUCKETS — every box uses a material that is ALREADY in
 * the world's merge buckets (houseWallMats, sidewalkMat, roofMat,
 * trunkMat, curbMat, poleMat, darkWindowMat, warmWindowMat), so the
 * geometry adds ZERO new merged meshes. The ONLY new merged mesh is
 * the litWindowMat bucket (1). House signs / restaurant / market /
 * library signs use ctx.addSign (7 tiny sign planes, 2 tris each —
 * same as every other sign in the city). Door colours are distinct
 * per house using shared solid materials (brown / red tile / grey /
 * dark blue) — never the leaf materials: treeLeafMat's bucket holds
 * NON-indexed icosahedrons, and mixing indexed boxes into it would
 * make mergeGeometries fail and the whole bucket vanish.
 *
 * COLLIDERS — wall colliders follow the mall clothes-shop pattern
 * (world.js Round 3 split): thin AABBs per wall piece with a DOORWAY
 * GAP (no collider across the door, no collider for the lintel above
 * it — the lintel is above head height but the AABB is 2D, so giving
 * it a collider would seal the door). Furniture that should block
 * walking (bed, wardrobe, counter, stalls, shelves) gets a small AABB.
 *
 * PURE LOGIC — buyMeal / buyMarketItem mirror buyStreetItem()
 * (missions.js) exactly: same return shape, same clamping, same
 * toast/toastUr pattern. Ayesha's 20% haggler discount applies to
 * meals AND market items (state.character === 'ayesha' ->
 * price = round(price * 0.8)). All actions work for EVERY character
 * (Arslan, Sara, Danish, Ayesha — the new characters are added by
 * another Round 8 worker; these functions only read state.character
 * for the Ayesha discount and never assume a character exists).
 * sleep() restores health to 100 and returns the result; the CALLER
 * does the actual save (saveGame) — this module never touches storage.
 * changeOutfit() cycles state.currentOutfitId through the outfits the
 * player OWNS (state.ownedItems filtered to SHOP_ITEMS kind 'outfit');
 * the caller applies the colour with player.setOutfit(outfitColor).
 * readBook() is fun only — no coins, no health, honest toast.
 *
 * Knock-out only, never kill, no blood. No ads, offline, no sign-in.
 * No copied assets.
 */

import { SHOP_ITEMS } from './missions.js';

// ---------------------------------------------------------------------------
// Data: menus / items / houses
// ---------------------------------------------------------------------------
export const RESTAURANT_MENU = [
  { id: 'burger', name: 'Burger', nameUr: 'برگر', price: 40, health: 20, description: 'A tasty burger. Restores 20 health.', descriptionUr: 'مزیدار برگر۔ صحت 20 بحال کرتا ہے۔' },
  { id: 'biryani', name: 'Biryani', nameUr: 'بریانی', price: 60, health: 30, description: 'A full plate of biryani. Restores 30 health.', descriptionUr: 'بریانی کی پلیٹ۔ صحت 30 بحال کرتی ہے۔' },
  { id: 'juice', name: 'Fresh Juice', nameUr: 'تازہ جوس', price: 15, health: 10, description: 'Fresh juice. Restores 10 health.', descriptionUr: 'تازہ جوس۔ صحت 10 بحال کرتا ہے۔' },
];

export const MARKET_ITEMS = [
  { id: 'fruit', name: 'Fresh Fruit', nameUr: 'تازہ پھل', price: 10, health: 5, stall: 'fruit', description: 'Fresh fruit. Restores 5 health.', descriptionUr: 'تازہ پھل۔ صحت 5 بحال کرتا ہے۔' },
  { id: 'spices', name: 'Spice Pack', nameUr: 'مصالحہ پیک', price: 15, health: 0, stall: 'spices', description: 'A pack of spices. Just for fun — no health.', descriptionUr: 'مصالحوں کا پیک۔ صرف مزے کے لیے — صحت نہیں۔' },
  { id: 'cloth', name: 'Cloth', nameUr: 'کپڑا', price: 25, health: 0, stall: 'cloth', description: 'A piece of cloth. Just for fun — no health.', descriptionUr: 'کپڑے کا ٹکڑا۔ صرف مزے کے لیے — صحت نہیں۔' },
];

// The 6 market stalls (goods shown on each stall counter).
export const MARKET_STALLS = [
  { id: 'fruit', name: 'Fruit', nameUr: 'پھل' },
  { id: 'cloth', name: 'Cloth', nameUr: 'کپڑا' },
  { id: 'spices', name: 'Spices', nameUr: 'مصالحے' },
  { id: 'toys', name: 'Toys', nameUr: 'کھلونے' },
  { id: 'shoes', name: 'Shoes', nameUr: 'جوتے' },
  { id: 'sweets', name: 'Sweets', nameUr: 'مٹھائی' },
];

// One house per character. doorSide: which wall the door is on —
// 'N' (-z, toward the village centre / EW path) for the -130 row,
// 'S' (+z, toward the EW path at z -148..-142) for the -165 row.
// PLOT NOTE: the briefed plots (-60,-120) / (60,-120) were MOVED 10 m
// to z = -130 — the village trees sit on grid midpoints (x ±56,
// z -122) with x jitter ±3, so a trunk could spawn INSIDE a house at
// z = -120; at z = -130 the house sits mid-way between the -122 and
// -138 tree rows (≥4.5 m clear of both) and 5 m clear of the -126
// house row. The -165 plots were already clear and are unchanged.
// wallIdx picks a distinct houseWallMat; doorMat is a distinct shared
// solid material (see the bucket note in the header — never a leaf mat).
export const HOUSES = [
  { id: 'arslan', name: "Arslan's House", nameUr: 'ارسلان کا گھر', x: -60, z: -130, doorSide: 'N', wallIdx: 0, doorMat: 'trunkMat', signColor: '#ffd27a' },
  { id: 'sara', name: "Sara's House", nameUr: 'سارہ کا گھر', x: -40, z: -165, doorSide: 'S', wallIdx: 1, doorMat: 'roofMat', signColor: '#ff2d95' },
  { id: 'danish', name: "Danish's House", nameUr: 'دانش کا گھر', x: 40, z: -165, doorSide: 'S', wallIdx: 2, doorMat: 'curbMat', signColor: '#00e5ff' },
  { id: 'ayesha', name: "Ayesha's House", nameUr: 'عائشہ کا گھر', x: 60, z: -130, doorSide: 'N', wallIdx: 3, doorMat: 'darkWindowMat', signColor: '#7dff5e' },
];

// ---------------------------------------------------------------------------
// Pure logic (no THREE, no DOM — unit-testable like buyStreetItem)
// ---------------------------------------------------------------------------
function priceFor(state, price) {
  // Ayesha's 20% haggler discount (Round 8: applies at the restaurant
  // and the market hall, same as the street shops).
  if (state && state.character === 'ayesha') return Math.round(price * 0.8);
  return price;
}

function buyConsumable(list, itemId, state) {
  const item = list.find((s) => s.id === itemId);
  const coins0 = (state && typeof state.coins === 'number') ? state.coins : 0;
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  if (!item) {
    return { ok: false, reason: 'not-found', itemId, coins: coins0, health: health0 };
  }
  const price = priceFor(state, item.price);
  if (coins0 < price) {
    return { ok: false, reason: 'not-enough-coins', item, price, coins: coins0, health: health0 };
  }
  const nextCoins = coins0 - price;
  const healthRestored = item.health ? Math.min(item.health, 100 - health0) : 0;
  const nextHealth = item.health ? Math.min(100, health0 + item.health) : health0;
  if (state) { state.coins = nextCoins; state.health = nextHealth; }
  const discount = price < item.price;
  const toast = item.health
    ? `Bought: ${item.name}! +${healthRestored} health${discount ? ' (Ayesha discount −20%)' : ''}`
    : `Bought: ${item.name}!${discount ? ' (Ayesha discount −20%)' : ''}`;
  const toastUr = item.health
    ? `خرید لیا: ${item.nameUr}! صحت +${healthRestored}${discount ? ' (عائشہ رعایت −20٪)' : ''}`
    : `خرید لیا: ${item.nameUr}!${discount ? ' (عائشہ رعایت −20٪)' : ''}`;
  return {
    ok: true, reason: 'bought', item, price, discounted: discount,
    coins: nextCoins, health: nextHealth, healthRestored, toast, toastUr,
  };
}

/**
 * Buy a restaurant meal. Mirrors buyStreetItem's return shape.
 * @param {Object} state — { coins, health, character } (mutated on success)
 */
export function buyMeal(state, mealId) {
  return buyConsumable(RESTAURANT_MENU, mealId, state);
}

/**
 * Buy a market-hall item. Mirrors buyStreetItem's return shape.
 * @param {Object} state — { coins, health, character } (mutated on success)
 */
export function buyMarketItem(state, itemId) {
  return buyConsumable(MARKET_ITEMS, itemId, state);
}

/**
 * Bathe / shower at home: +10 health, no coins.
 * @returns {{ok:true, health, healthRestored, toast, toastUr}}
 */
export function bathe(state) {
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  const healthRestored = Math.min(10, 100 - health0);
  const nextHealth = Math.min(100, health0 + 10);
  if (state) state.health = nextHealth;
  return {
    ok: true, health: nextHealth, healthRestored,
    toast: 'Fresh and clean! +10 health',
    toastUr: 'تازہ اور صاف! صحت +10',
  };
}

/**
 * Sleep in your own bed: health to 100. The CALLER saves the game
 * (saveGame) after this returns — this module never touches storage.
 * @returns {{ok:true, health, healthRestored, toast, toastUr}}
 */
export function sleep(state) {
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  const healthRestored = 100 - health0;
  if (state) state.health = 100;
  return {
    ok: true, health: 100, healthRestored,
    toast: 'Slept well — health fully restored!',
    toastUr: 'اچھی نیند — صحت پوری بحال!',
  };
}

/**
 * Read in the library: fun only — no coins, no health. Honest toast.
 * @returns {{ok:true, toast, toastUr}}
 */
export function readBook(/* state */) {
  return {
    ok: true,
    toast: 'Reading… knowledge +1!',
    toastUr: 'پڑھ رہے ہیں… علم +1!',
  };
}

/** Outfits the player owns (SHOP_ITEMS kind 'outfit' ids in ownedItems). */
export function ownedOutfits(state) {
  const owned = Array.isArray(state && state.ownedItems) ? state.ownedItems : [];
  return SHOP_ITEMS.filter((s) => s.kind === 'outfit' && owned.includes(s.id));
}

/**
 * Change clothes (wardrobe at home, or the mall cloth shop): cycles to
 * the next OWNED outfit. Returns the outfit id + colour; the caller
 * applies it with player.setOutfit(outfitColor) and persists
 * state.currentOutfitId (same pattern as the shop buy handler).
 * @returns {{ok:true, outfitId, outfitColor, toast, toastUr} |
 *           {ok:false, reason:'no-outfit-owned', outfitId, toast, toastUr}}
 */
export function changeOutfit(state) {
  const owned = ownedOutfits(state);
  const currentId = (state && typeof state.currentOutfitId === 'string')
    ? state.currentOutfitId : null;
  if (owned.length === 0) {
    return {
      ok: false, reason: 'no-outfit-owned', outfitId: currentId,
      toast: 'No outfit owned yet — buy one at the clothes shop!',
      toastUr: 'ابھی کوئی لباس نہیں — کپڑوں کی دکان سے خریدیں!',
    };
  }
  let idx = owned.findIndex((o) => o.id === currentId);
  idx = (idx + 1) % owned.length; // next owned (wraps); unknown current -> first
  const next = owned[idx];
  if (state) state.currentOutfitId = next.id;
  return {
    ok: true, outfitId: next.id, outfitColor: next.outfitColor,
    toast: `Changed into: ${next.name}!`,
    toastUr: `لباس بدل لیا: ${next.nameUr}!`,
  };
}

// ---------------------------------------------------------------------------
// Geometry — buildInteriors(ctx)
// ---------------------------------------------------------------------------
const BOX_TRIS = 12; // BoxGeometry(1,1,1): 12 triangles

export function buildInteriors(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const M = ctx.mats;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  const zones = [];
  let boxes = 0;
  let tris = 0;

  // NIGHT (Expansion 4): ONE local material for every lit window on the
  // houses + restaurant (+ library, same bucket, free). Dark glass by
  // day, warm emissive gold at night — world.js drives
  // `m.emissiveIntensity = k.windows` for everything in dayNightFacadeMats,
  // and the coordinator registers this via the returned `facadeMats`.
  const litWindowMat = new T.MeshStandardMaterial({
    color: 0x2a3548, emissive: 0xffd27a, emissiveIntensity: 0.1,
    roughness: 0.25, metalness: 0.3,
  });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += BOX_TRIS;
  }
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }
  function coneTris(geo) {
    return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
  }

  /**
   * One axis-aligned room: floor, ceiling, 4 walls (thickness 0.15)
   * with a doorway gap (doorW wide, doorH high) on one side.
   * The lintel above the door gets geometry but NO collider (the
   * collider is 2D — a lintel collider would seal the doorway).
   * Returns the door-centre point {x, z} for the walkability check.
   */
  function buildRoom(cx, cz, w, d, h, wallMat, doorSide, doorW = 3, doorH = 2.4) {
    const t = 0.15; // wall thickness
    const hw = w / 2, hd = d / 2;
    addBox(M.sidewalkMat, cx, 0.06, cz, w, 0.12, d); // floor
    addBox(wallMat, cx, h + 0.05, cz, w, 0.1, d); // ceiling slab
    const seg = (w - doorW) / 2; // door-wall segment length
    // Door wall (two segments + lintel), other three walls solid.
    // Wall order: N (-z), S (+z), W (-x), E (+x).
    function wallN(x0, x1) { // segment along x at z = cz - hd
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
      door = { x: cx - hw, z: cz };
    } else { // 'E'
      wallE(cz - hd, cz - doorW / 2);
      wallE(cz + doorW / 2, cz + hd);
      addBox(wallMat, cx + hw, doorH + (h - doorH) / 2, cz, t, h - doorH, doorW);
      wallW(cz - hd, cz + hd); wallN(cx - hw, cx + hw); wallS(cx - hw, cx + hw);
      door = { x: cx + hw, z: cz };
    }
    return door;
  }

  /** Pitched pyramid roof (4-sided cone, like the village houses) + eave slab. */
  function addRoof(cx, cz, w, d, h, roofH = 1.8) {
    const r = Math.max(w, d) * 0.72;
    const coneGeo = new T.ConeGeometry(r, roofH, 4);
    bucketAdd(M.roofMat, coneGeo, xform(cx, h + roofH / 2, cz, Math.PI / 4, 1, 1, d / w));
    tris += coneTris(coneGeo);
    boxes += 1; // count the cone as one placed piece
    addBox(M.roofMat, cx, h + 0.05, cz, w + 0.8, 0.15, d + 0.8); // eave slab
  }

  /** Lit window on an exterior wall (night material). No collider.
   *  `side=true` = window on an east/west wall (thin in x, wide in z);
   *  otherwise thin in z, wide in x. No rotation — the box axes are
   *  chosen directly, so nothing pokes through the wall. */
  function litWindow(x, y, z, w, h, side = false) {
    // Thin box proud of the wall face so it never z-fights.
    if (side) addBox(litWindowMat, x, y, z, 0.1, h, w);
    else addBox(litWindowMat, x, y, z, w, h, 0.1);
  }

  /** Warm ceiling light panel (shared warmWindowMat — world.js syncs it). */
  function lightPanel(x, z, y, w = 2, d = 1.2) {
    addBox(M.warmWindowMat, x, y, z, w, 0.08, d);
  }

  // -------------------------------------------------------------------------
  // 1. RESTAURANT — "Seaside Restaurant", Beach (30,160), door faces
  //    north (-z, toward the boardwalk / cafes). Room 12 x 10, h 3.5.
  //    Nearest palm trunk (38,166) is ~2.2 m clear of the SE corner.
  // -------------------------------------------------------------------------
  {
    const cx = 30, cz = 160, w = 12, d = 10, h = 3.5;
    const wallMat = M.houseWallMats[1];
    const door = buildRoom(cx, cz, w, d, h, wallMat, 'N');
    addRoof(cx, cz, w, d, h, 1.8);
    // Counter along the east wall (blocks walking — collider).
    addBox(M.trunkMat, 34.9, 0.6, 157.5, 1.6, 1.2, 4);
    addCollider(34.1, 35.7, 155.5, 159.5);
    // Kitchen door on the back (south) wall.
    addBox(M.darkWindowMat, 26, 1.1, 164.9, 1.2, 2.2, 0.1);
    // Menu board on the west wall (thin in x, no rotation).
    addBox(M.warmWindowMat, 24.1, 2.0, 160, 0.1, 1.2, 2.4);
    // 4 tables (top + leg) + 8 stools.
    for (const [tx, tz] of [[27.5, 158], [32.5, 158], [27.5, 162], [32.5, 162]]) {
      addBox(M.trunkMat, tx, 0.75, tz, 1.6, 0.08, 1.6); // top
      addBox(M.trunkMat, tx, 0.38, tz, 0.15, 0.75, 0.15); // leg
      for (const [sx, sz] of [[-1.1, 0], [1.1, 0]]) {
        addBox(M.trunkMat, tx + sx, 0.22, tz, 0.45, 0.45, 0.45); // stool
      }
    }
    lightPanel(cx, cz, h - 0.1, 2.5, 1.2);
    // LIT WINDOWS (night) — 2 on the street (north) face, 1 each side.
    litWindow(26.5, 1.8, 154.9, 1.4, 1.2);
    litWindow(33.5, 1.8, 154.9, 1.4, 1.2);
    litWindow(36.05, 1.8, 160, 1.4, 1.2, true);
    litWindow(23.95, 1.8, 160, 1.4, 1.2, true);
    if (addSign) addSign('SEASIDE RESTAURANT', '#ffd27a', 30, 4.6, 154.85, Math.PI, 6, 'EAT HERE');
    zones.push({ id: 'restaurant', x: 30, z: 160, r: 5, label: 'Seaside Restaurant', labelUr: 'سمندر کنارے ریسٹورنٹ', action: 'restaurant', door });
  }

  // -------------------------------------------------------------------------
  // 2. OWN HOUSES x4 — ONE parametrized builder, instantiated 4 times.
  //    Exterior 6 x 5, h 3.0; interior room with bed (sleep), bath corner
  //    (bathe), wardrobe (change clothes), table + stool, light panel.
  //    f = +1 when the door is on the +z wall ('S'), -1 when on -z ('N');
  //    interior layout flips with f so the bed is always at the back.
  // -------------------------------------------------------------------------
  function buildHouse(def) {
    const cx = def.x, cz = def.z, w = 6, d = 5, h = 3.0;
    const f = def.doorSide === 'S' ? 1 : -1;
    const wallMat = M.houseWallMats[def.wallIdx];
    const doorMat = M[def.doorMat];
    const door = buildRoom(cx, cz, w, d, h, wallMat, def.doorSide, 2.2, 2.2);
    addRoof(cx, cz, w, d, h, 1.6);
    // Door frame in the house's distinct door colour (open doorway —
    // no leaf, so the gap stays walkable; the colour reads from outside).
    const dz = cz + (f * d) / 2;
    const jambX = 1.15;
    for (const s of [-1, 1]) {
      addBox(doorMat, cx + s * jambX, 1.1, dz, 0.15, 2.2, 0.2);
    }
    addBox(doorMat, cx, 2.25, dz, 2.45, 0.15, 0.2); // lintel trim
    // BED (back wall, west side) — frame + mattress + pillow. Collider.
    const bz = cz - f * 1.55;
    addBox(M.trunkMat, cx - 1.6, 0.18, bz, 1.8, 0.35, 2.1);
    addBox(M.houseWallMats[(def.wallIdx + 1) % 4], cx - 1.6, 0.45, bz, 1.7, 0.2, 2.0);
    addBox(M.houseWallMats[(def.wallIdx + 2) % 4], cx - 1.6, 0.58, bz - f * 0.8, 1.5, 0.15, 0.4);
    addCollider(cx - 2.5, cx - 0.7, bz - 1.05, bz + 1.05);
    // BATH / SHOWER corner (back wall, east side): tray + pole + head.
    const bx = cx + 1.9, bzz = cz - f * 1.7;
    addBox(M.curbMat, bx, 0.08, bzz, 1.1, 0.15, 1.1);
    addBox(M.poleMat, bx + 0.45, 1.1, bzz - f * 0.45, 0.08, 2.2, 0.08);
    addBox(M.darkWindowMat, bx + 0.45, 2.2, bzz - f * 0.25, 0.3, 0.08, 0.3);
    // WARDROBE (east wall, near the door).
    const wx = cx + 2.45, wz = cz + f * 1.1;
    addBox(M.trunkMat, wx, 1.1, wz, 0.7, 2.2, 1.4);
    addCollider(wx - 0.35, wx + 0.35, wz - 0.7, wz + 0.7);
    // Small table + stool near the centre.
    addBox(M.trunkMat, cx + 0.4, 0.75, cz + f * 0.2, 1.2, 0.08, 1.2);
    addBox(M.trunkMat, cx + 0.4, 0.38, cz + f * 0.2, 0.15, 0.75, 0.15);
    addBox(M.trunkMat, cx + 0.4, 0.22, cz + f * 1.1, 0.45, 0.45, 0.45);
    lightPanel(cx, cz, h - 0.1, 1.6, 1.0);
    // LIT WINDOWS (night) — 1 beside the door, 1 on the back wall,
    // 1 on the west wall. All use litWindowMat (registered for day/night).
    litWindow(cx - 1.9, 1.8, dz + (f > 0 ? 0.05 : -0.05), 1.2, 1.0);
    litWindow(cx + 1.5, 1.8, cz - f * (d / 2) - (f > 0 ? 0.05 : -0.05), 1.2, 1.0);
    litWindow(cx - w / 2 - 0.05, 1.8, cz, 1.2, 1.0, true);
    // Sign above the door, facing outward (rotY 0 faces +z, PI faces -z).
    const signZ = dz + (f > 0 ? 0.1 : -0.1);
    const signRy = f > 0 ? 0 : Math.PI;
    if (addSign) addSign(def.name.toUpperCase(), def.signColor, cx, 3.6, signZ, signRy, 3.4);
    zones.push({
      id: `house-${def.id}`, x: cx, z: cz, r: 3.5,
      label: def.name, labelUr: def.nameUr, action: `house-${def.id}`, door,
    });
  }
  for (const def of HOUSES) buildHouse(def);

  // -------------------------------------------------------------------------
  // 3. BIG MARKET hall interior (-125,53), Bazaar. Room 16 x 12, h 4,
  //    door faces north (-z, through the shell door at z=45 toward the
  //    bazaar). COORDINATOR MOVE (Round 8 integration): the briefed centre
  //    (-125,0) sat on the EW avenue x side-street junction; the SHELL
  //    (city-buildings.js) is at (-125,53), 32 x 16, door north face z=45,
  //    gap x -129..-121. This interior sits inside it (room z 47..59),
  //    door gap x -127..-123 lines up with the shell door gap.
  // -------------------------------------------------------------------------
  {
    const cx = -125, cz = 53, w = 16, d = 12, h = 4;
    const door = buildRoom(cx, cz, w, d, h, M.houseWallMats[2], 'N', 4, 3);
    // 6 stalls in two rows of three; centre aisle (x -123..-127 at the
    // door, then the gap between the middle stalls) stays walkable.
    const stallGoods = [M.roofMat, M.warmWindowMat, M.darkWindowMat, M.curbMat, M.trunkMat, M.warmWindowMat];
    let si = 0;
    for (const [sx, sz] of [[-5.5, -3.5], [0, -3.5], [5.5, -3.5], [-5.5, 2.5], [0, 2.5], [5.5, 2.5]]) {
      const x = cx + sx, z = cz + sz;
      addBox(M.trunkMat, x, 0.5, z, 2.4, 1.0, 1.2); // counter
      addBox(stallGoods[si % stallGoods.length], x - 0.6, 1.2, z, 0.6, 0.4, 0.6); // goods 1
      addBox(stallGoods[(si + 2) % stallGoods.length], x + 0.6, 1.2, z, 0.6, 0.4, 0.6); // goods 2
      addBox(M.darkWindowMat, x, 2.3, z, 2.8, 0.1, 1.6); // awning slab
      addCollider(x - 1.2, x + 1.2, z - 0.6, z + 0.6);
      si += 1;
    }
    lightPanel(cx - 4, cz, h - 0.1, 2.5, 1.2);
    lightPanel(cx + 4, cz, h - 0.1, 2.5, 1.2);
    if (addSign) addSign('BIG MARKET', '#ffd27a', -125, 5.0, 44.4, 0, 5, '6 STALLS');
    zones.push({ id: 'market', x: -125, z: 53, r: 7, label: 'Big Market', labelUr: 'بڑا بازار', action: 'market', door });
  }

  // -------------------------------------------------------------------------
  // 4. LIBRARY reading hall (-280,-280). Room 12 x 10, h 3.5, door faces
  //    south (+z, toward the city). ROUND 9: furnished like the other
  //    interiors — shelves with BOOK ROWS (not one flat box), reading
  //    tables with chairs + lamps, a librarian counter, a rug.
  //    NOTE (flagged in the report): (-280,-280) is OUTSIDE the map
  //    bounds (+-195) and beyond the +-215 boundary ring — unreachable
  //    until Round 8 expands the map / the university worker adds access.
  // -------------------------------------------------------------------------
  {
    const cx = -280, cz = -280, w = 12, d = 10, h = 3.5;
    const door = buildRoom(cx, cz, w, d, h, M.houseWallMats[0], 'S');
    addRoof(cx, cz, w, d, h, 1.8);
    // 4 shelf units (tall box + 3 BOOK ROWS each) along the west/east
    // walls. Each row is two book boxes in different colours with a
    // small gap — reads as book spines, not a flat slab. Colours
    // rotate so no two neighbouring rows match.
    const bookMats = [M.roofMat, M.warmWindowMat, M.darkWindowMat, M.curbMat];
    let shelfIdx = 0;
    for (const [sx, sz] of [[-5.2, -2.5], [-5.2, 2.5], [5.2, -2.5], [5.2, 2.5]]) {
      const x = cx + sx, z = cz + sz;
      addBox(M.trunkMat, x, 1.1, z, 0.7, 2.2, 2.4);
      for (let r = 0; r < 3; r++) {
        const y = 0.6 + r * 0.6;
        addBox(bookMats[(shelfIdx + r) % 4], x, y, z - 0.55, 0.8, 0.3, 0.95);
        addBox(bookMats[(shelfIdx + r + 2) % 4], x, y, z + 0.55, 0.8, 0.3, 0.9);
      }
      addCollider(x - 0.35, x + 0.35, z - 1.2, z + 1.2);
      shelfIdx += 1;
    }
    // 3 reading tables: top + leg + 2 stools (sides) + 2 CHAIRS with
    // backs (ends) + a table LAMP (warm glass shade — glows at night).
    for (const [tx, tz] of [[-2, 0], [2, 0], [0, -3]]) {
      const x = cx + tx, z = cz + tz;
      addBox(M.trunkMat, x, 0.75, z, 2.0, 0.08, 1.2);
      addBox(M.trunkMat, x, 0.38, z, 0.15, 0.75, 0.15);
      for (const s of [-1, 1]) addBox(M.trunkMat, x + s * 1.4, 0.22, z, 0.45, 0.45, 0.45);
      for (const s of [-1, 1]) { // chairs at the table ends
        const cz2 = z + s * 1.1;
        addBox(M.trunkMat, x, 0.45, cz2, 0.45, 0.08, 0.45); // seat
        addBox(M.trunkMat, x, 0.75, cz2 + s * 0.25, 0.45, 0.6, 0.08); // back
      }
      addBox(M.poleMat, x, 1.05, z, 0.06, 0.5, 0.06); // lamp pole
      addBox(M.warmWindowMat, x, 1.35, z, 0.35, 0.25, 0.35); // lamp shade
    }
    // Librarian counter (south-east corner, clear of the door lane
    // x -281.5..-278.5 and of the east shelf) + lamp + book stack.
    addBox(M.trunkMat, -276.5, 0.55, -276.3, 1.2, 1.1, 1.0);
    addCollider(-277.1, -275.9, -276.8, -275.8);
    addBox(M.poleMat, -276.5, 1.35, -276.3, 0.06, 0.5, 0.06);
    addBox(M.warmWindowMat, -276.5, 1.65, -276.3, 0.35, 0.25, 0.35);
    addBox(M.roofMat, -276.8, 1.25, -276.5, 0.5, 0.25, 0.4);
    // Reading rug under the tables.
    addBox(M.roofMat, cx, 0.13, cz, 4.0, 0.02, 3.0);
    lightPanel(cx, cz, h - 0.1, 2.5, 1.2);
    // Lit windows (night, same material as the houses) on the street face.
    litWindow(cx - 3, 1.8, cz + 5.05, 1.4, 1.2);
    litWindow(cx + 3, 1.8, cz + 5.05, 1.4, 1.2);
    if (addSign) addSign('LIBRARY', '#00e5ff', -280, 4.4, -274.9, 0, 4, 'READING HALL');
    zones.push({ id: 'library', x: -280, z: -280, r: 5, label: 'Library', labelUr: 'لائبریری', action: 'library', door });
  }

  // -------------------------------------------------------------------------
  // 5. CLOTH SHOP — the mall clothes-shop room ALREADY EXISTS
  //    (city-buildings.js x 124..136, z -25..-15; index.html
  //    MALL_SHOP_ROOM (130,-20) r 6). No geometry here — zone only, so
  //    the coordinator can offer CHANGE CLOTHES inside it too.
  // -------------------------------------------------------------------------
  zones.push({ id: 'clothshop', x: 130, z: -20, r: 6, label: 'Clothes Shop', labelUr: 'کپڑوں کی دکان', action: 'clothshop', door: { x: 130, z: -15 } });

  return {
    zones,
    colliders,
    // NIGHT (Expansion 4): register in world.js dayNightFacadeMats —
    // `dayNightFacadeMats = [...dayNightFacadeMats, ...result.facadeMats]`
    // — so update() drives emissiveIntensity = k.windows on it.
    facadeMats: [litWindowMat],
    stats: {
      boxes, // placed pieces (boxes + roof cones)
      tris, // exact triangle count from the geometries used
      meshes: 1, // ONE new merged mesh: the litWindowMat bucket. All other
      // geometry reuses materials already in the world's buckets, so it
      // merges into existing meshes (0 new). Sign planes are separate
      // meshes (see signs below) and are NOT counted here.
      signs: addSign ? 7 : 0, // ctx.addSign planes: restaurant + 4 houses + market + library
      colliders: colliders.length,
      zones: zones.length,
      litWindows: 4 + 4 * 3 + 2, // restaurant 4 + houses 3 each + library 2
    },
  };
}
