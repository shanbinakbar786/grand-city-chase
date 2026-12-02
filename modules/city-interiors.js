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
 *
 * ROUND 12 (Worker W2 — enterable buildings, fully furnished):
 *   - Visible doors on every enterable building: frame + two leaves
 *     swung inward (mall front-door pattern) on the restaurant, the 4
 *     houses, the market hall and the library. No fake doors on solid
 *     buildings — a door that does nothing is worse than no door.
 *     ROUND 13 (W10): the restaurant + mall front leaves are REAL
 *     hinged swing doors now (addSwingDoor — open on player approach);
 *     the houses / market / library keep the static swung leaves.
 *   - MALL HALL fully furnished (shelves + goods, checkouts, promo
 *     table, food court, lamps, planters, carpet, signs) with a NEW
 *     doorway through the shop-room back wall (130,-25); the geometry
 *     split is in city-buildings.js, the collider split is PATCH SPEC 1
 *     (world.js) in r12-w2-notes.md. New zone 'mall' (130,-35) r 10.
 *   - HOUSES fully furnished in the shared builder (all 4): living
 *     room (sofa + TV + rug + armchair), kitchen (counter + stove +
 *     sink + shelf), bathroom (bath + sink + mirror), dining chairs.
 *     The 6x5 room is zoned, not walled — separate walled rooms would
 *     need a bigger house, and the plots are fixed.
 *   - Door registry: getEnterableDoors() (9 doors) + result.doors.
 *     NPC spots for W1: MALL_NPC_SPOTS (8 shoppers + shopkeeper),
 *     BED_SPOTS (4 beds, head/feet) + SEAT_SPOTS (5 seats per house).
 *   - browseMall() fun-only action for the mall zone (mirrors
 *     readBook); index.html wiring is PATCH SPEC 3 (optional — without
 *     it the mall panel shows the title with no buttons, nothing breaks).
 */

import { SHOP_ITEMS } from './missions.js';
import { placeFurniture, findTVScreenMaterial } from './city-furniture.js'; // ROUND 13 (W32): real furniture GLBs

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
  // ROUND 13 (W40): Kamran 'medic' — food/medicine heal 50% more.
  const heal = item.health ? ((state && state.character === 'kamran') ? Math.round(item.health * 1.5) : item.health) : 0;
  const healthRestored = item.health ? Math.min(heal, 100 - health0) : 0;
  const nextHealth = item.health ? Math.min(100, health0 + heal) : health0;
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

/**
 * Browse the mall hall: fun only — no coins, no health. Mirrors
 * readBook (the mall zone has no purchase action; the clothes shop
 * next door handles buying). Honest toast.
 * @returns {{ok:true, toast, toastUr}}
 */
export function browseMall(/* state */) {
  return {
    ok: true,
    toast: 'Browsing the mall… so many shops!',
    toastUr: 'مال دیکھ رہے ہیں… کتنی دکانیں!',
  };
}

// ---------------------------------------------------------------------------
// ROUND 12 (W2) — door registry + interior NPC spots (for W1)
// ---------------------------------------------------------------------------
// Every enterable door in the game. Static data (positions are exact
// build coordinates), so getEnterableDoors() is testable without
// building the world. `position` = on the street/sidewalk just outside
// the door; `insidePosition` = 1.5 m inside, on walkable floor.
// `interior: true` marks the mall-hall doorway (door INSIDE the mall,
// between the clothes-shop room and the hall) — it is not a street door.
export const ENTERABLE_DOORS = [
  { id: 'mall', label: 'Shopping Mall', building: 'mall', position: [130, 0, -13], insidePosition: [130, 0, -17] },
  { id: 'restaurant', label: 'Seaside Restaurant', building: 'restaurant', position: [30, 0, 153], insidePosition: [30, 0, 157] },
  { id: 'house-arslan', label: "Arslan's House", building: 'house-arslan', position: [-60, 0, -134], insidePosition: [-60, 0, -130.5] },
  { id: 'house-sara', label: "Sara's House", building: 'house-sara', position: [-40, 0, -160.5], insidePosition: [-40, 0, -164.5] },
  { id: 'house-danish', label: "Danish's House", building: 'house-danish', position: [40, 0, -160.5], insidePosition: [40, 0, -164.5] },
  { id: 'house-ayesha', label: "Ayesha's House", building: 'house-ayesha', position: [60, 0, -134], insidePosition: [60, 0, -130.5] },
  { id: 'market', label: 'Big Market', building: 'market', position: [-125, 0, 45], insidePosition: [-125, 0, 48.5] },
  { id: 'library', label: 'Library', building: 'library', position: [-280, 0, -273], insidePosition: [-280, 0, -277] },
  { id: 'mall-hall', label: 'Mall Hall Door', building: 'mall', position: [130, 0, -23.5], insidePosition: [130, 0, -26.5], interior: true },
];

/**
 * Door registry for other workers (W1 walk-home NPCs). Returns a fresh
 * copy each call: [{id, label, position:[x,y,z], insidePosition:[x,y,z],
 * building}] (+ optional `interior: true` for the mall-hall doorway).
 */
export function getEnterableDoors() {
  return ENTERABLE_DOORS.map((d) => ({
    ...d, position: [...d.position], insidePosition: [...d.insidePosition],
  }));
}

// Mall-hall NPC spots (W1 places the shoppers / shopkeeper here).
// All verified walkable: on the hall floor, clear of every collider.
// rotY: 0 = facing +z (south), PI = facing -z (north),
// PI/2 = facing +x (east), -PI/2 = facing -x (west).
export const MALL_NPC_SPOTS = {
  shoppers: [
    { x: 111, z: -35.5, rotY: Math.PI / 2 }, // west aisle, at the shelf
    { x: 117, z: -38, rotY: -Math.PI / 2 }, // west aisle, at the shelf
    { x: 143, z: -35.5, rotY: -Math.PI / 2 }, // east aisle, at the shelf
    { x: 149, z: -39, rotY: Math.PI / 2 }, // east aisle, at the shelf
    { x: 127.5, z: -36, rotY: -Math.PI / 2 }, // centre, at the display table
    { x: 118, z: -30.5, rotY: Math.PI }, // by the checkouts, facing north
    { x: 142, z: -30.5, rotY: Math.PI }, // by the checkouts, facing north
    { x: 136, z: -41.5, rotY: 0 }, // food court, facing the tables
  ],
  // Behind checkout counter x=122.5 (counter z -28.9..-28.1), on the
  // south / exit side, facing north into the hall.
  shopkeeper: { x: 122.5, z: -27.3, rotY: Math.PI },
};

// Bed spot for one house (W1: NPC lies down / sleeps here). The bed is
// 1.8 (x) x 2.1 (z); `head` is at the back wall, `feet` toward the
// room; mattress top y = topY. Same numbers as buildHouse below.
export function houseBedSpot(def) {
  const f = def.doorSide === 'S' ? 1 : -1;
  const bz = def.z - f * 1.55;
  return {
    house: def.id, x: def.x - 1.6, z: bz, topY: 0.55,
    head: [def.x - 1.6, bz - f * 0.85], feet: [def.x - 1.6, bz + f * 0.85],
  };
}
export const BED_SPOTS = HOUSES.map(houseBedSpot);

// Seat spots for one house (W1: NPC sits here). rotY faces the thing
// the sitter looks at (sofa -> TV, armchair -> room, dining chairs ->
// table, stool -> table). Same numbers as buildHouse below.
export function houseSeatSpots(def) {
  const f = def.doorSide === 'S' ? 1 : -1;
  return [
    { house: def.id, kind: 'sofa', x: def.x + 0.35, z: def.z - f * 1.8, rotY: f > 0 ? 0 : Math.PI },
    { house: def.id, kind: 'armchair', x: def.x - 2.5, z: def.z + f * 1.0, rotY: Math.PI / 2 },
    { house: def.id, kind: 'chair', x: def.x - 0.9, z: def.z + f * 0.2, rotY: Math.PI / 2 },
    { house: def.id, kind: 'chair', x: def.x + 1.7, z: def.z + f * 0.2, rotY: -Math.PI / 2 },
    { house: def.id, kind: 'stool', x: def.x + 0.4, z: def.z + f * 1.1, rotY: f > 0 ? Math.PI : 0 },
  ];
}
export const SEAT_SPOTS = HOUSES.flatMap(houseSeatSpots);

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
  const group = ctx.group;
  const M = ctx.mats;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  const zones = [];
  let boxes = 0;
  let tris = 0;

  // ROUND 12 (W14 — ANIMATION EVERYWHERE): ceiling fans + TV flicker.
  // Fans: one spinning mesh each (shared canvas-texture blade disc +
  // shared material), down-rod bucketed (static). TVs: the 4 house
  // screens are separate meshes on ONE shared tvScreenMat whose
  // emissive flickers — the old bucketed darkWindowMat screen could
  // never change. update() below drives both; setAnimationEnabled()
  // stops them (Low tier). 7 fans + 4 screens = 11 new draw calls.
  const fans = []; // { mesh, speed, phase }
  const tvScreens = []; // separate screen meshes (share tvScreenMat)
  const tvFlickerMats = []; // ROUND 13 (W32): GLB TV screen materials join the flicker (decision (d))
  let animEnabled = true;
  const tvScreenMat = new T.MeshStandardMaterial({
    color: 0x0a0f14, emissive: 0x9fc8ff, emissiveIntensity: 0.6,
    roughness: 0.3, metalness: 0.1,
  });
  const fanTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#5a4632';
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(128, 128);
      g.rotate((i * Math.PI * 2) / 3);
      g.fillRect(6, -17, 104, 34); // blade (plain rect — the harness
      g.restore();                 // 2D shim has no roundRect)
    }
    g.fillStyle = '#3a2f26';
    g.beginPath(); g.arc(128, 128, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8a7a66';
    g.beginPath(); g.arc(128, 128, 7, 0, Math.PI * 2); g.fill();
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const fanMat = new T.MeshStandardMaterial({
    map: fanTex, transparent: true, alphaTest: 0.4,
    side: T.DoubleSide, roughness: 0.8,
  });
  const fanGeo = new T.PlaneGeometry(1.7, 1.7);
  function addCeilingFan(x, z, y, ceilingY) {
    // Static down-rod from the ceiling slab to the fan disc.
    const rodH = Math.max(0.1, ceilingY - y);
    addBox(M.poleMat, x, y + rodH / 2, z, 0.06, rodH, 0.06);
    const mesh = new T.Mesh(fanGeo, fanMat);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.userData.isCeilingFan = true;
    group.add(mesh);
    fans.push({ mesh, speed: 4.2 + (fans.length % 3) * 0.5, phase: fans.length * 1.7 });
    // NOTE: the fan disc's 2 tris are NOT added to `tris` — stats.tris
    // counts bucketed geometry only (same convention as stats.meshes,
    // which excludes separate meshes); the W2 harness verifies that.
  }
  function update(dt, elapsed) {
    // ROUND 13 (W10): swing doors run even on Low (animEnabled off) —
    // they are player-triggered, not ambient, and a frozen-closed leaf
    // would read as a boarded door the player walks straight through.
    if (dt && dt > 0) {
      const step = Math.min(dt, 0.1);
      for (const d of swingDoors) {
        let target = 0;
        if (swingPlayer) {
          const dx = swingPlayer.x - d.x, dz = swingPlayer.z - d.z;
          if (dx * dx + dz * dz < SWING_OPEN_DIST * SWING_OPEN_DIST) target = 1;
        }
        d.open += Math.max(-SWING_RATE * step, Math.min(SWING_RATE * step, target - d.open));
        for (const p of d.pivots) p.pivot.rotation.y = p.openAngle * d.open;
      }
    }
    if (!animEnabled) return;
    const t = elapsed || 0;
    for (const f of fans) f.mesh.rotation.y = t * f.speed + f.phase;
    // TV flicker: fast shimmer + a slower "scene change" swell.
    // ROUND 13 (W32): every registered screen material flickers (shared
    // tvScreenMat + any GLB TV screen found by findTVScreenMaterial).
    const flick = 0.55 + 0.22 * Math.sin(t * 9.7) + 0.12 * Math.sin(t * 13.1 + 1.7);
    tvScreenMat.emissiveIntensity = flick;
    for (const m of tvFlickerMats) m.emissiveIntensity = flick;
  }
  function setAnimationEnabled(on) {
    animEnabled = !!on;
    if (!animEnabled) { tvScreenMat.emissiveIntensity = 0.1; for (const m of tvFlickerMats) m.emissiveIntensity = 0.1; } // TV goes dark-dim
  }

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

  /**
   * ROUND 12 (W2) — two door leaves swung inward, same pattern as the
   * mall front door (city-buildings.js): each leaf is doorW/2 wide,
   * centred doorW/4 off the door centre, rotated ~69 deg so it angles
   * into the room. The open gap stays >= 1.4 m for the 0.45 m player
   * radius. Leaves have NO collider (same as the mall front leaves).
   * `doorSide` is the wall the door is on ('N' = -z wall, room on +z
   * side; 'S' = +z wall, room on -z side). `cz` is the wall plane z.
   */
  function addDoorLeaves(cx, cz, doorSide, doorW, doorH, leafMat) {
    const leafW = doorW / 2 - 0.05;
    const leafH = doorH - 0.1;
    const off = doorW / 2 - leafW / 2;
    const inZ = doorSide === 'N' ? 0.9 : -0.9;
    const ryW = doorSide === 'N' ? 1.2 : -1.2;
    addBox(leafMat, cx - off, leafH / 2, cz + inZ, leafW, leafH, 0.08, ryW);
    addBox(leafMat, cx + off, leafH / 2, cz + inZ, leafW, leafH, 0.08, -ryW);
  }

  /** ROUND 12 (W2) — door frame: two jambs + a lintel trim, proud of
   *  the wall face so the doorway reads as a framed door from outside.
   *  `cz` is the wall plane z; the frame sits on the OUTSIDE face. */
  function addDoorFrame(cx, cz, doorSide, doorW, doorH, frameMat) {
    const fz = doorSide === 'N' ? -0.12 : 0.12; // proud of the outer face
    for (const s of [-1, 1]) {
      addBox(frameMat, cx + s * (doorW / 2 + 0.075), doorH / 2, cz + fz, 0.15, doorH, 0.25);
    }
    addBox(frameMat, cx, doorH + 0.075, cz + fz, doorW + 0.3, 0.15, 0.25);
  }

  // ROUND 13 (W10) — SWINGING DOOR LEAVES (P3). Real hinged leaves:
  // each leaf is a separate mesh on a pivot Group at its jamb; closed
  // = leaf across the doorway (rotation 0), open = swung ~109 deg
  // INWARD (into the room, never out into the street — a real door
  // swings on its hinge, it never slides through the frame). The
  // leaves have NO collider (same as the old static leaves), so entry
  // never breaks — and they swing open on player approach (within
  // 5 m), so the player never has to walk through a closed leaf.
  // 2 doors (restaurant + mall front) x 2 leaves = 4 new draw calls.
  // `doorSide` is the wall the door is on ('N' = -z wall, room on +z
  // side; 'S' = +z wall, room on -z side) — same convention as
  // addDoorLeaves. `swingPlayer` is set by setPlayerPosition()
  // (world.js PATCH SPEC: wired into world's setPlayerPosition).
  const swingDoors = []; // { x, z, open (0..1), pivots: [{ pivot, openAngle }] }
  const SWING_OPEN_ANGLE = 1.9; // ~109 deg
  const SWING_OPEN_DIST = 5; // m from the door centre
  const SWING_RATE = 1.5; // open/close ease, fraction of full swing per second
  let swingPlayer = null;
  function setSwingPlayerPosition(x, z) { swingPlayer = { x, z }; }
  // Mall front-door glass, same look as the static shopGlassMat in
  // city-buildings.js (glass texture + low roughness + metalness).
  const mallGlassLeafMat = (() => {
    if (ctx.tex && typeof ctx.tex.glassTexture === 'function') {
      return new T.MeshStandardMaterial({
        map: ctx.tex.glassTexture(), roughness: 0.15, metalness: 0.55, envMapIntensity: 1.0,
      });
    }
    return new T.MeshStandardMaterial({
      color: 0x9fc8e8, roughness: 0.15, metalness: 0.55, transparent: true, opacity: 0.6,
    });
  })();
  function addSwingDoor(cx, cz, doorSide, doorW, doorH, leafMat) {
    const leafW = doorW / 2 - 0.05;
    const leafH = doorH - 0.1;
    const leafGeo = new T.BoxGeometry(leafW, leafH, 0.08);
    const inSign = doorSide === 'N' ? 1 : -1;
    const door = { x: cx, z: cz, open: 0, pivots: [] };
    for (const side of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(cx + side * (doorW / 2), 0, cz);
      const leaf = new T.Mesh(leafGeo, leafMat);
      leaf.position.set(-side * (leafW / 2), leafH / 2, 0);
      leaf.castShadow = true;
      pivot.add(leaf);
      group.add(pivot);
      // Left leaf (side -1) opens at -angle on an 'N' door, +angle on
      // an 'S' door (the room is on the opposite side); right leaf
      // mirrors. Hinge math: a child point (lx,0,0) under rotation.y
      // = t maps to (lx cos t, 0, -lx sin t), so the free end swings
      // toward the room side only with this sign — never through the
      // frame or out into the street.
      const openAngle = side * inSign * SWING_OPEN_ANGLE;
      door.pivots.push({ pivot, openAngle });
    }
    swingDoors.push(door);
    return door;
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
    // ROUND 12 (W2): visible door — frame on the street face + two
    // leaves swung inward (door 3 m wide, wall plane z = cz - d/2).
    // ROUND 13 (W10): the leaves are real hinged swing doors now
    // (addSwingDoor) — they open on player approach, closed otherwise.
    addDoorFrame(cx, cz - d / 2, 'N', 3, 2.4, M.trunkMat);
    addSwingDoor(cx, cz - d / 2, 'N', 3, 2.4, M.darkWindowMat);
    addRoof(cx, cz, w, d, h, 1.8);
    // ROUND 13 (W32 PS-2): real deli counter on the east wall.
    placeFurniture(group, 'assets/furniture/counter-deli.glb', 34.9, 0, 157.5, Math.PI / 2);
    addCollider(34.1, 35.7, 155.5, 159.5); // old counter AABB
    // Cafe gear on the counter (y 1.26).
    placeFurniture(group, 'assets/furniture/cafe-grinder.glb', 34.9, 1.26, 156.5, Math.PI / 2);
    placeFurniture(group, 'assets/furniture/cafe-pour-over.glb', 34.9, 1.26, 157.5, Math.PI / 2);
    placeFurniture(group, 'assets/furniture/cafe-barista-tools.glb', 34.9, 1.26, 158.5, Math.PI / 2);
    // Fridge by the kitchen door + cake case by the counter's north end.
    placeFurniture(group, 'assets/furniture/kitchen-fridge.glb', 25.5, 0, 163.5, Math.PI / 2);
    addCollider(25.15, 25.85, 163.15, 163.85); // 0.7 x 0.71 AABB
    placeFurniture(group, 'assets/furniture/display-cake-case.glb', 34.9, 0, 155.0, 0);
    addCollider(34.4, 35.4, 154.65, 155.35); // 1.0 x 0.7 AABB
    // Kitchen door on the back (south) wall.
    addBox(M.darkWindowMat, 26, 1.1, 164.9, 1.2, 2.2, 0.1);
    // ROUND 13 (W32 PS-2): real menu board on the west wall.
    placeFurniture(group, 'assets/furniture/menu-board.glb', 24.1, 2.0, 160, Math.PI / 2);
    // ROUND 13 (W32 PS-2): real dining tables + swivel stools + food dressing.
    const restFoods = ['food-burger', 'food-pizza', 'food-fries', 'food-hot-dog'];
    [[27.5, 158], [32.5, 158], [27.5, 162], [32.5, 162]].forEach(([tx, tz], ti) => {
      placeFurniture(group, 'assets/furniture/table-dining.glb', tx, 0, tz, 0);
      for (const sx of [-1.1, 1.1]) placeFurniture(group, 'assets/furniture/stool-bar-swivel.glb', tx + sx, 0, tz, 0);
      placeFurniture(group, 'assets/props/' + restFoods[ti] + '.glb', tx, 0.75, tz, 0); // one food per table, rotating
    });
    lightPanel(cx, cz, h - 0.1, 2.5, 1.2);
    // ROUND 12 (W14): ceiling fan between the west tables (clear of
    // the light panel at the room centre).
    addCeilingFan(27.5, 160, 3.05, 3.5);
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
    // ROUND 12 (W2): two door leaves swung inward, in the house's door colour.
    addDoorLeaves(cx, dz, def.doorSide, 2.2, 2.2, doorMat);
    // ROUND 13 (W32 PS-1): real furniture GLBs replace the boxy
    // procedural furniture. Colliders stay (old AABBs, per spec) so the
    // player can never walk through a piece before its GLB arrives.
    // GLBs load in the background (cached, local files) and appear a
    // moment after the world builds. SEAT_SPOTS / BED_SPOTS unchanged.
    // KEEP procedural: ceiling fan, light panel, door leaves/frame, lit
    // windows, signs. The room shell (walls/roof) is architecture.
    const bz = cz - f * 1.55;
    // BED — bed-double.glb, headboard against the back wall (-f side):
    // rotY 0 for f=+1, PI for f=-1 (W32 decision (e)).
    placeFurniture(group, 'assets/furniture/bed-double.glb', cx - 1.6, 0, bz, f > 0 ? 0 : Math.PI);
    addCollider(cx - 2.5, cx - 0.7, bz - 1.05, bz + 1.05);
    // BATH / SHOWER corner — shower-enclosure.glb (a real tub is 1.7 m;
    // the corner is 1.1x1.1 m, so the shower is the fitting that fits).
    const bx = cx + 1.9, bzz = cz - f * 1.7;
    placeFurniture(group, 'assets/furniture/shower-enclosure.glb', bx, 0, bzz, 0);
    addCollider(bx - 0.5, bx + 0.5, bzz - 0.5, bzz + 0.5); // 1.0x1.0 tray AABB
    // WARDROBE (east wall, near the door).
    const wx = cx + 2.45, wz = cz + f * 1.1;
    placeFurniture(group, 'assets/furniture/wardrobe.glb', wx, 0, wz, Math.PI / 2);
    addCollider(wx - 0.35, wx + 0.35, wz - 0.7, wz + 0.7);
    // LIVING ROOM — sofa on the back wall, facing the TV on the door wall.
    placeFurniture(group, 'assets/furniture/sofa.glb', cx + 0.35, 0, cz - f * 1.8, f > 0 ? 0 : Math.PI);
    addCollider(cx - 0.6, cx + 1.3, Math.min(cz - f * 2.25, cz - f * 1.35), Math.max(cz - f * 2.25, cz - f * 1.35));
    // TV — console + flat TV on top (base y 0.61 = console height).
    // Flicker (W32 decision (d)): the GLB screen material, if findable,
    // joins tvFlickerMats; else the TV stays static (acceptable).
    placeFurniture(group, 'assets/furniture/tv-console-modern.glb', cx + 2.0, 0, cz + f * 2.2, f > 0 ? Math.PI : 0);
    placeFurniture(group, 'assets/furniture/tv-flat.glb', cx + 2.0, 0.61, cz + f * 2.2, f > 0 ? Math.PI : 0, 1, (clone) => {
      const m = findTVScreenMaterial(clone);
      if (m) {
        if (m.emissive && m.emissive.getHex() === 0) m.emissive.setHex(0x9fc8ff);
        if (!tvFlickerMats.includes(m)) tvFlickerMats.push(m);
      }
    });
    addCollider(cx + 1.3, cx + 2.7, Math.min(cz + f * 2.025, cz + f * 2.375), Math.max(cz + f * 2.025, cz + f * 2.375));
    // Rug under the centre (coffee) table.
    placeFurniture(group, 'assets/furniture/rug-area.glb', cx + 0.4, 0, cz + f * 0.2, 0);
    // Armchair on the west wall, door side, facing into the room.
    placeFurniture(group, 'assets/furniture/armchair.glb', cx - 2.5, 0, cz + f * 1.0, Math.PI / 2);
    addCollider(cx - 2.9, cx - 2.1, Math.min(cz + f * 0.55, cz + f * 1.45), Math.max(cz + f * 0.55, cz + f * 1.45));
    // KITCHEN — counter on the east wall + countertop pieces + wall cabinet + hood.
    placeFurniture(group, 'assets/furniture/kitchen-unit.glb', cx + 2.55, 0, cz - f * 0.4, -Math.PI / 2);
    addCollider(cx + 2.25, cx + 2.85, Math.min(cz - f * 1.15, cz + f * 0.35), Math.max(cz - f * 1.15, cz + f * 0.35));
    const kx = cx + 2.55, kz = cz - f * 0.4;
    placeFurniture(group, 'assets/furniture/kitchen-espresso.glb', kx, 1.15, kz - f * 0.5, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-kettle.glb', kx, 1.15, kz - f * 0.25, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-toaster.glb', kx, 1.15, kz, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-blender.glb', kx, 1.15, kz + f * 0.25, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-cookware.glb', kx, 1.15, kz + f * 0.5, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-cutting-board.glb', kx, 1.15, kz + f * 0.6, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-wall-cabinet.glb', kx, 1.5, kz, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/kitchen-hood.glb', kx, 1.5, kz - f * 0.6, -Math.PI / 2);
    // BATHROOM — basin + mirror + towel rail + soap set + scale + laundry basket.
    placeFurniture(group, 'assets/furniture/basin-pedestal.glb', cx + 2.68, 0, cz - f * 1.95, -Math.PI / 2);
    addCollider(cx + 2.45, cx + 2.9, Math.min(cz - f * 2.15, cz - f * 1.75), Math.max(cz - f * 2.15, cz - f * 1.75));
    placeFurniture(group, 'assets/furniture/mirror-cabinet.glb', cx + 2.68, 1.6, cz - f * 2.38, f > 0 ? 0 : Math.PI);
    placeFurniture(group, 'assets/furniture/towel-rail.glb', cx + 2.2, 1.0, cz - f * 2.4, f > 0 ? 0 : Math.PI);
    placeFurniture(group, 'assets/furniture/bath-soap-set.glb', cx + 2.68, 0.95, cz - f * 1.95, -Math.PI / 2);
    placeFurniture(group, 'assets/furniture/bath-scale.glb', cx + 1.2, 0, cz - f * 1.2, 0);
    placeFurniture(group, 'assets/furniture/bath-laundry-basket.glb', cx + 2.0, 0, cz - f * 0.6, 0);
    // DINING — coffee table + 2 dining chairs flanking it.
    placeFurniture(group, 'assets/furniture/table-coffee.glb', cx + 0.4, 0, cz + f * 0.2, 0);
    placeFurniture(group, 'assets/furniture/chair-dining.glb', cx - 0.9, 0, cz + f * 0.2, Math.PI / 2);
    addCollider(cx - 1.2, cx - 0.65, Math.min(cz + f * 0.2 - 0.25, cz + f * 0.2 + 0.25), Math.max(cz + f * 0.2 - 0.25, cz + f * 0.2 + 0.25));
    placeFurniture(group, 'assets/furniture/chair-dining.glb', cx + 1.7, 0, cz + f * 0.2, -Math.PI / 2);
    addCollider(cx + 1.45, cx + 2.0, Math.min(cz + f * 0.2 - 0.25, cz + f * 0.2 + 0.25), Math.max(cz + f * 0.2 - 0.25, cz + f * 0.2 + 0.25));
    // Side table + floor lamp (west wall, door side).
    placeFurniture(group, 'assets/furniture/table-side.glb', cx - 2.55, 0, cz + f * 1.9, 0);
    placeFurniture(group, 'assets/furniture/lamp-floor.glb', cx - 2.55, 0, cz + f * 2.0, 0);
    lightPanel(cx, cz, h - 0.1, 1.6, 1.0);
    // ROUND 12 (W14): ceiling fan over the dining side (clear of the
    // light panel at the room centre and of the bed/sofa).
    addCeilingFan(cx - 1.5, cz + f * 0.2, h - 0.45, h);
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
    // ROUND 12 (W2): visible door — frame + two leaves swung inward
    // (door 4 m wide, wall plane z = cz - d/2 = 47).
    addDoorFrame(cx, cz - d / 2, 'N', 4, 3, M.trunkMat);
    addDoorLeaves(cx, cz - d / 2, 'N', 4, 3, M.darkWindowMat);
    // ROUND 13 (W32 PS-3): 4 real market stalls replace the boxy ones.
    // Row 1 (z=49.5, rotY 0) faces the centre aisle; row 2 (z=55.5, rotY PI)
    // faces it from the other side. Cloth + shoes stalls stay procedural
    // (Vinish has NO cloth/shoe stall — honest gap, flagged in the spec).
    // Aisle stays 3.6 m — verified.
    const marketStalls = [
      { file: 'stall-fruit', x: -130.5, z: 49.5, rotY: 0, col: [-131.7, -129.3, 48.3, 50.7] },
      { file: 'stall-spice', x: -125, z: 49.5, rotY: 0, col: [-126.08, -123.92, 48.87, 50.13] },
      { file: 'stall-craft', x: -119.5, z: 49.5, rotY: 0, col: [-120.7, -118.3, 48.3, 50.7] }, // toys stall
      { file: 'stall-bread', x: -119.5, z: 55.5, rotY: Math.PI, col: [-120.7, -118.3, 54.3, 56.7] }, // sweets stall
    ];
    for (const st of marketStalls) {
      placeFurniture(group, 'assets/furniture/' + st.file + '.glb', st.x, 0, st.z, st.rotY);
      addCollider(st.col[0], st.col[1], st.col[2], st.col[3]);
    }
    // Cloth + shoes stalls stay procedural (no real stall exists).
    const stallGoods = [M.roofMat, M.warmWindowMat, M.darkWindowMat, M.curbMat, M.trunkMat, M.warmWindowMat];
    let si = 0;
    for (const [sx, sz] of [[-5.5, 2.5], [0, 2.5]]) {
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
    // ROUND 12 (W14): ceiling fan over the centre aisle (clear of both
    // light panels and of the stall awnings).
    addCeilingFan(cx, cz, 3.55, 4);
    if (addSign) addSign('BIG MARKET', '#ffd27a', -125, 5.0, 44.4, 0, 5, '6 STALLS');
    zones.push({ id: 'market', x: -125, z: 53, r: 7, label: 'Big Market', labelUr: 'بڑا بازار', action: 'market', door });
  }

  // -------------------------------------------------------------------------
  // 4. LIBRARY reading hall (-322,-282). Room 12 x 10, h 3.5, door faces
  //    ROUND 13 (W22 F17 / W13): moved with the library (F15) — the old
  //    room at (-280,-280) stood ACROSS the university link road.
  //    south (+z, toward the city). ROUND 9: furnished like the other
  //    interiors — shelves with BOOK ROWS (not one flat box), reading
  //    tables with chairs + lamps, a librarian counter, a rug.
  //    NOTE (flagged in the report): (-280,-280) is OUTSIDE the map
  //    bounds (+-195) and beyond the +-215 boundary ring — unreachable
  //    until Round 8 expands the map / the university worker adds access.
  // -------------------------------------------------------------------------
  {
    const cx = -322, cz = -282, w = 12, d = 10, h = 3.5; // ROUND 13 (W22 F17): inside the re-sited library hall
    const door = buildRoom(cx, cz, w, d, h, M.houseWallMats[0], 'S');
    // ROUND 12 (W2): visible door — frame + two leaves swung inward
    // (door 3 m wide, wall plane z = cz + d/2 = -275).
    addDoorFrame(cx, cz + d / 2, 'S', 3, 2.4, M.trunkMat);
    addDoorLeaves(cx, cz + d / 2, 'S', 3, 2.4, M.darkWindowMat);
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
    addBox(M.trunkMat, -318.5, 0.55, -278.3, 1.2, 1.1, 1.0); // ROUND 13 (W22 F17): counter moved with the room (was absolute -276.5,-276.3)
    addCollider(-319.1, -317.9, -278.8, -277.8);
    addBox(M.poleMat, -318.5, 1.35, -278.3, 0.06, 0.5, 0.06);
    addBox(M.warmWindowMat, -318.5, 1.65, -278.3, 0.35, 0.25, 0.35);
    addBox(M.roofMat, -318.8, 1.25, -278.5, 0.5, 0.25, 0.4);
    // Reading rug under the tables.
    addBox(M.roofMat, cx, 0.13, cz, 4.0, 0.02, 3.0);
    lightPanel(cx, cz, h - 0.1, 2.5, 1.2);
    // ROUND 12 (W14): ceiling fan over the reading rug's north edge
    // (clear of the light panel and of the reading tables).
    addCeilingFan(-322, -279, 3.05, 3.5); // ROUND 13 (W22 F17): moved with the room
    // Lit windows (night, same material as the houses) on the street face.
    litWindow(cx - 3, 1.8, cz + 5.05, 1.4, 1.2);
    litWindow(cx + 3, 1.8, cz + 5.05, 1.4, 1.2);
    if (addSign) addSign('LIBRARY', '#00e5ff', -322, 4.4, -276.9, 0, 4, 'READING HALL'); // ROUND 13 (W22 F17)
    zones.push({ id: 'library', x: -322, z: -282, r: 5, label: 'Library', labelUr: 'لائبریری', action: 'library', door }); // ROUND 13 (W22 F17)
  }

  // -------------------------------------------------------------------------
  // 5. MALL HALL interior (130,-35) — ROUND 12 (W2). The big hall behind
  //    the clothes-shop room (x 102..158, z -45..-25) was EMPTY walkable
  //    space. Now a full supermarket: 6 shelf rows with goods, 4
  //    checkout counters with tills, display tables, a food court, lamp
  //    posts, planters, a carpet runner, signs. Entry is the NEW back
  //    doorway (130,-25) through the shop-room back wall — the GEOMETRY
  //    split is in city-buildings.js (W2), the COLLIDER split is PATCH
  //    SPEC 1 in r12-w2-notes.md (world.js, coordinator). The central
  //    aisle x 128.5..131.5 stays clear end to end; the cross-aisle
  //    z -29..-33 stays clear across the hall. NPC spots for W1 are
  //    exported as MALL_NPC_SPOTS (verified walkable in the harness).
  // -------------------------------------------------------------------------
  {
    const goodsMats = [M.roofMat, M.warmWindowMat, M.darkWindowMat, M.curbMat];
    // Shelf row: base + 2 shelf boards + goods on both faces (2 levels)
    // + goods on top. One collider per row.
    function shelfRow(x, z0, z1) {
      const len = z1 - z0, zm = (z0 + z1) / 2;
      addBox(M.trunkMat, x, 1.1, zm, 0.7, 2.2, len);
      addCollider(x - 0.35, x + 0.35, z0, z1);
      for (const by of [0.4, 1.2]) addBox(M.trunkMat, x, by, zm, 0.9, 0.06, len); // boards
      let g = 0;
      for (const gy of [0.58, 1.38, 2.35]) {
        for (const gz of [z0 + 2, z1 - 2]) {
          addBox(goodsMats[g % 4], x - 0.4, gy, gz, 0.25, 0.3, 0.9);
          addBox(goodsMats[(g + 2) % 4], x + 0.4, gy, gz, 0.25, 0.3, 0.9);
          g += 1;
        }
      }
    }
    for (const sx of [108, 114, 120, 140, 146, 152]) shelfRow(sx, -42, -33);
    // ROUND 13 (W32 PS-6): real checkout counters + tills + self-checkouts.
    for (const ccx of [117, 122.5, 137.5, 143]) {
      placeFurniture(group, 'assets/furniture/checkout-counter.glb', ccx, 0, -28.5, 0);
      placeFurniture(group, 'assets/furniture/register-cash.glb', ccx, 1.1, -28.5, 0); // on the counter
      addCollider(ccx - 1.75, ccx + 1.75, -28.9, -28.1); // old checkout AABB
    }
    placeFurniture(group, 'assets/furniture/bag-grocery.glb', 117, 1.1, -28.5, 0); // on one counter
    for (const scx of [125, 135]) placeFurniture(group, 'assets/furniture/checkout-self.glb', scx, 0, -28.5, 0);
    // ROUND 13 (W32 PS-6): display tables become a meat case + butcher
    // block + display pallet (central aisle stays clear end to end).
    placeFurniture(group, 'assets/furniture/case-meat-display.glb', 135, 0, -36, 0);
    addCollider(134.2, 135.8, -36.5, -35.5);
    placeFurniture(group, 'assets/furniture/table-butcher-block.glb', 125, 0, -36, 0);
    addCollider(124.2, 125.8, -36.5, -35.5);
    placeFurniture(group, 'assets/furniture/display-pallet.glb', 127.5, 0, -36, 0);
    addCollider(126.7, 128.3, -36.5, -35.5);
    // ROUND 13 (W32 PS-6): real food-court tables + swivel stools.
    for (const [tx, tz] of [[118, -43.2], [124, -43.2], [136, -43.2], [142, -43.2]]) {
      placeFurniture(group, 'assets/furniture/table-dining.glb', tx, 0, tz, 0);
      for (const s of [-1, 1]) placeFurniture(group, 'assets/furniture/stool-bar-swivel.glb', tx + s * 1.15, 0, tz, 0);
      addCollider(tx - 0.8, tx + 0.8, tz - 0.6, tz + 0.6); // old food-court AABB
    }
    // ROUND 13 (W32 PS-6): hanging egg chair as a lounge chair.
    placeFurniture(group, 'assets/props/chair-egg-hanging.glb', 148, 0, -41.5, 0);
    // ROUND 13 (W32 PS-6): north-wall display becomes real grocery
    // shelves + bread rack + freezer + drinks fridge.
    placeFurniture(group, 'assets/furniture/shelf-grocery.glb', 129, 0, -44.2, 0);
    placeFurniture(group, 'assets/furniture/shelf-grocery.glb', 131, 0, -44.2, 0);
    placeFurniture(group, 'assets/furniture/rack-bread.glb', 130, 0, -44.2, 0);
    addCollider(128, 132, -44.55, -43.85); // old display AABB
    placeFurniture(group, 'assets/furniture/freezer-chest.glb', 124, 0, -44.2, 0);
    addCollider(123.05, 124.95, -44.63, -43.77); // 1.9 x 0.86 AABB
    placeFurniture(group, 'assets/furniture/fridge-drinks.glb', 136, 0, -44.2, 0);
    addCollider(135.35, 136.65, -44.62, -43.77); // 1.3 x 0.85 AABB
    // Lamp posts along the central aisle (warm shades glow at night).
    for (const [lx, lz] of [[127, -31], [133, -31], [127, -39], [133, -39]]) {
      addBox(M.poleMat, lx, 1.3, lz, 0.08, 2.6, 0.08);
      addBox(M.warmWindowMat, lx, 2.7, lz, 0.4, 0.25, 0.4);
      addCollider(lx - 0.1, lx + 0.1, lz - 0.1, lz + 0.1);
    }
    // ROUND 13 (W32 PS-6): real planter boxes flanking the hall doorway.
    for (const px of [124, 136]) {
      placeFurniture(group, 'assets/props/planter-box.glb', px, 0, -26.5, 0);
      addCollider(px - 0.8, px + 0.8, -26.9, -26.1); // old planter AABB
    }
    // ROUND 13 (W32 PS-6): aisle signs, entrance gate, phone kiosk,
    // shopping carts + baskets by the door.
    for (const ax of [108, 114, 120, 140, 146, 152]) placeFurniture(group, 'assets/furniture/sign-aisle.glb', ax, 2.5, -33, 0);
    placeFurniture(group, 'assets/furniture/gate-entrance.glb', 130, 0, -25.5, 0);
    placeFurniture(group, 'assets/props/kiosk-phone-accessory.glb', 127.5, 0, -40.5, 0);
    addCollider(126.25, 128.75, -41.01, -39.99); // 2.49 x 1.02 AABB
    for (const cx2 of [128, 130, 132]) placeFurniture(group, 'assets/furniture/cart-shopping.glb', cx2, 0, -27, 0);
    placeFurniture(group, 'assets/furniture/basket-shopping.glb', 128, 0, -27, 0);
    placeFurniture(group, 'assets/furniture/basket-stack.glb', 132, 0, -27, 0);
    // Red carpet runner down the central aisle.
    addBox(M.roofMat, 130, 0.13, -35, 3.0, 0.02, 17);
    // Signs: SUPERMARKET over the hall door (hall side), FOOD COURT
    // on the back wall above the display shelf.
    if (addSign) addSign('SUPERMARKET', '#ffd27a', 130, 4.6, -25.15, Math.PI, 5, 'EVERYTHING INSIDE');
    if (addSign) addSign('FOOD COURT', '#ff2d95', 130, 4.6, -44.6, 0, 4, 'EAT • DRINK • RELAX');
    zones.push({ id: 'mall', x: 130, z: -33, r: 10, label: 'Shopping Mall', labelUr: 'شاپنگ مال', action: 'mall', door: { x: 130, z: -25 } });
    // ROUND 13 (W10): MALL FRONT swing doors (130,-15), 3 m wide,
    // glass leaves hinged at the jambs, swinging INWARD (into the
    // clothes-shop room, -z side — doorSide 'S'). The old STATIC
    // glass leaves at this spot live in city-buildings.js (L1312-1314)
    // and are removed by PATCH SPEC R13-W10-B (coordinator) — until
    // that patch lands, the front shows BOTH leaf sets; apply the two
    // together. The frame/lintel stay in city-buildings.js (untouched).
    addSwingDoor(130, -15, 'S', 3, 3.2, mallGlassLeafMat);
  }

  // -------------------------------------------------------------------------
  // 6. CLOTH SHOP — the mall clothes-shop room ALREADY EXISTS
  //    (city-buildings.js x 124..136, z -25..-15; index.html
  //    MALL_SHOP_ROOM (130,-20) r 6). No geometry here — zone only, so
  //    the coordinator can offer CHANGE CLOTHES inside it too.
  // -------------------------------------------------------------------------
  zones.push({ id: 'clothshop', x: 130, z: -20, r: 6, label: 'Clothes Shop', labelUr: 'کپڑوں کی دکان', action: 'clothshop', door: { x: 130, z: -15 } });

  return {
    zones,
    colliders,
    // ROUND 12 (W14): ceiling fans + TV flicker (world.js update loop
    // calls update(); setAnimationEnabled() is the Low-tier switch).
    update,
    setAnimationEnabled,
    fans, // [{ mesh, speed, phase }] — harness/debug
    tvScreens, // separate screen meshes on the shared tvScreenMat
    // ROUND 13 (W10): swinging door leaves (restaurant + mall front)
    // + player-position setter (world.js PATCH SPEC wires it into
    // world's setPlayerPosition; harness calls it directly).
    swingDoors, // [{ x, z, open (0..1), pivots: [{ pivot, openAngle }] }]
    setPlayerPosition: setSwingPlayerPosition,
    // ROUND 12 (W2): door registry — world.js exposes it as
    // world.enterableDoors (PATCH SPEC 2); the module export
    // getEnterableDoors() is the same data, no build needed.
    doors: getEnterableDoors(),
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
      // meshes (see signs below) and are NOT counted here. ROUND 12
      // (W14): the ceiling fans (7) + TV screens (4) ARE separate
      // meshes too — they must move, so they cannot merge; counted in
      // stats.fans / stats.tvScreens above, not here.
      signs: addSign ? 9 : 0, // ctx.addSign planes: restaurant + 4 houses + market + library + SUPERMARKET + FOOD COURT
      colliders: colliders.length,
      zones: zones.length,
      litWindows: 4 + 4 * 3 + 2, // restaurant 4 + houses 3 each + library 2
      fans: fans.length, // ROUND 12 (W14): ceiling fans (separate meshes)
      tvScreens: tvScreens.length, // ROUND 12 (W14): TV screens (separate meshes)
      swingDoors: swingDoors.length, // ROUND 13 (W10): restaurant + mall front
      swingLeaves: swingDoors.length * 2, // ROUND 13 (W10): 2 hinged leaves per door
    },
  };
}
