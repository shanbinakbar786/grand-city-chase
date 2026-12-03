/**
 * Grand City Chase — LIVING CITY: BUSINESSES + EATING (Round 14, W25)
 * =====================================================================
 * Owner order 3 Dec ~16:20 PKT: in the real world people have different
 * businesses and jobs, and the game must show that — people visibly
 * WORKING at different jobs, walking around, buying things, eating and
 * drinking like the real world, and still completing missions.
 *
 * WHAT THIS MODULE BUILDS (all sites probed FREE of world colliders
 * against the live R14 build — see r14-w25-notes.md §2 for the probe):
 *   5 NEW SHOPS — "Shop Row South", a second row BEHIND the R12 Shop Row
 *     (x 176..256, z 30..46, doors on z=46 facing the south lane z 46..62):
 *     FURNITURE (184) / TOOLS (200) / WOOD SHOP (216) / CLOTH SHOP (232)
 *     / CHIPS SHOP (248). Same build pattern as city-terrain.js buildShop
 *     (front wall + 4 m door gap, back/side walls, floor, roof, parapet,
 *     awning, glass shopfront windows, EN+UR sign) + a counter, VISIBLE
 *     GOODS on display and a WORKING SHOPKEEPER behind the counter.
 *   CAR SHOWROOM — east of the ring road, north side of the EW avenue
 *     (x 306..332, z -28..-12, glass front on z=-12): 3 cars on display
 *     platforms + a showroom NPC. Display cars are procedural by default
 *     (same low-poly style as the parked cars) and upgrade to the real
 *     Vinish GLBs (sedan / sports / taxi — already preloaded by the
 *     game's fleet preload) via upgradeShowroomDisplays(). DISPLAY ONLY:
 *     nothing here is drivable, nothing is added to PUBLIC_VEHICLES or
 *     to the 43-vehicle count.
 *   HOTEL — "Shop Row South" east end (x 260..294, z 30..46, h 12):
 *     sign + lobby front (reception counter, receptionist, armchairs,
 *     plant). Lobby only — no rooms to enter, nothing for sale.
 *   RESTAURANT EATERS — the R12 Seaside Restaurant (30,160) already has
 *     4 dining tables with food on them; this module seats 4 NPCs there,
 *     eating (seated pose, plates/cups, food prop raised to the mouth on
 *     a loop). No new restaurant building.
 *   BUYER NPCs — 3 shoppers with a buy-then-eat loop: walk the south
 *     lane -> into a shop -> pause at the counter (buy pose) -> walk to
 *     a lane table -> sit and eat -> repeat. Visible buying + eating.
 *
 * BUYING (pure logic, same pattern as missions.js SHOP_ROW_ZONES):
 *   LIVING_CITY_ZONES / getLivingCityZoneAt / getLivingCityPrompt /
 *   buyLivingCityItem — one item per new shop, small prices on the
 *   existing pattern (chair 25, tool set 30, wood planks 20, cloth 25,
 *   chips 15). Ayesha 20% discount + Kamran heal 1.5x come from
 *   missions.js getDiscountedPrice / buyStreetItem rules (imported, not
 *   re-implemented). Non-food items are fun-only (health 0), exactly
 *   like the market-hall cloth. Chips is food (health +10).
 *   The restaurant keeps its existing buyMeal() (city-interiors.js).
 *
 * EATING + ENERGY (owner approval 3 Dec ~16:23 PKT — suggestion (3):
 * eating gives energy/health, not just show):
 *   One Energy meter, 0–100, starts at 100. Eating/drinking refills it
 *   (ENERGY_REFILL table below — tea/juice +15, chips +10, bread +20,
 *   burger +25, biryani +30, water +10, groceries +20; medicine /
 *   phone credit / furniture / tools / wood / cloth refill 0 — they are
 *   not food). Sprinting drains 2/s; at 0 the player cannot sprint
 *   (walks only). That is the WHOLE system: no hunger bar, no death,
 *   no fainting, no passive regen — only eating refills energy.
 *   The eat itself is a short action: createEatController() times it
 *   (EAT_DURATION_MS 2500, covers the 1.33 s Quaternius 'Consume' clip
 *   in assets/animated/quaternius-ual/eat.glb) and exposes an armRaise
 *   0..1 curve + the consumed toast. Energy is added when the eat
 *   FINISHES, health exactly as the existing buy flow already gave it.
 *
 * NPC FIGURES: city-people.js makeNPC() is closure-private (not
 * exported), so these figures are built in-module from the SAME visual
 * language as its procedural fallback (ROUND 14 W6 rounded shapes:
 * tapered-cylinder torso, capsule limbs, sphere head + painted face via
 * ctx.tex.npcFaceTexture when present, blob shadow, same pivot names /
 * positions: legL/legR/armL/armR/head) — same silhouette, same palette
 * sets, distinct outfit per figure (incl. 2 shalwar-kameez figures, per
 * the W23 clothing-variety direction; W23 may restyle them in place).
 * They are animated by this module's own update() — NOT a second NPC
 * system, just the same figure contract with a fixed-post animation.
 *
 * WIRING (coordinator — this module is NOT wired yet; W17 owns
 * index.html/missions.js right now): PATCH SPEC in r14-w25-notes.md
 * §7 (world.js import + call + colliders + update + return field;
 * index.html prompt/E/HUD/sprint/save wiring; sw.js CORE line is
 * applied by W25 — see sw.js).
 *   import { buildLivingCity } from './city-livingcity.js'; (world.js)
 *
 * BUDGET: procedural only at build time (GLB hero furniture + showroom
 * GLBs load in the background like interiors/fleet, never at boot);
 * no new boot preloads, no new missions, no new systems beyond the
 * eat action + the Energy meter.
 *
 *   export function buildLivingCity(ctx) -> {
 *     colliders, tris, meshes, counts, shops, zones, items,
 *     shopkeepers, eaters, buyers, showroom, hotel, restaurant,
 *     update, upgradeShowroomDisplays, signs }
 */
import * as THREE from 'three';
import { getDiscountedPrice, STRINGS } from './missions.js';
import { buyMeal, RESTAURANT_MENU } from './city-interiors.js';
import { placeFurniture } from './city-furniture.js';

/* ================= Sites (probed free — r14-w25-notes.md §2) ========== */
export const LIVING_CITY_LAYOUT = Object.freeze({
  shops: [
    { id: 'furniture', name: 'Furniture', nameUr: 'فرنیچر', cx: 184, x0: 176, x1: 192, z0: 30, z1: 46, frontZ: 46, h: 7, signColor: '#ffd27a', sub: 'BEDS • CHAIRS • TABLES', facade: 0xd8b878, itemId: 'chair' },
    { id: 'tools', name: 'Tools', nameUr: 'اوزار', cx: 200, x0: 192, x1: 208, z0: 30, z1: 46, frontZ: 46, h: 6, signColor: '#c8d0d8', sub: 'WORKSHOP TOOLS', facade: 0x9aa0a8, itemId: 'tool-set' },
    { id: 'wood', name: 'Wood Shop', nameUr: 'لکڑی کی دکان', cx: 216, x0: 208, x1: 224, z0: 30, z1: 46, frontZ: 46, h: 6, signColor: '#e8c98f', sub: 'PLANKS • TIMBER', facade: 0xa8825c, itemId: 'wood-planks' },
    { id: 'cloth', name: 'Cloth Shop', nameUr: 'کپڑے کی دکان', cx: 232, x0: 224, x1: 240, z0: 30, z1: 46, frontZ: 46, h: 6, signColor: '#ff9ecf', sub: 'FABRIC • STITCHING', facade: 0xc86a9a, itemId: 'cloth-piece' },
    { id: 'chips', name: 'Chips Shop', nameUr: 'چپس کی دکان', cx: 248, x0: 240, x1: 256, z0: 30, z1: 46, frontZ: 46, h: 6, signColor: '#ff7a00', sub: 'SNACKS • DRINKS', facade: 0xe86a1a, itemId: 'chips' },
  ],
  hotel: { id: 'hotel', name: 'Hotel', nameUr: 'ہوٹل', cx: 277, x0: 260, x1: 294, z0: 30, z1: 46, frontZ: 46, h: 12, signColor: '#ffd27a', sub: 'ROOMS • STAY' },
  showroom: { id: 'showroom', name: 'Car Showroom', nameUr: 'کار شوروم', cx: 318, x0: 306, x1: 332, z0: -28, z1: -12, frontZ: -12, h: 7, signColor: '#00e5ff', sub: 'NEW CARS • SEE INSIDE' },
  restaurant: { cx: 30, cz: 160, tables: [[27.5, 158], [32.5, 158], [27.5, 162], [32.5, 162]] },
  laneTables: [[200, 52], [232, 52]],
});

/* One item per new shop — small prices on the existing pattern
   (bread 20, water 15, tea 25, groceries 40, burger 40, biryani 60).
   Non-food items are fun-only (health 0), exactly like the market
   cloth (25, health 0). Chips is food: health +10, energy +10. */
export const LIVING_CITY_ITEMS = Object.freeze([
  { id: 'chair', shopId: 'furniture', name: 'Wooden Chair', nameUr: 'لکڑی کی کرسی', price: 25, health: 0, description: 'A sturdy wooden chair. Just for fun — no health.', descriptionUr: 'مضبوط لکڑی کی کرسی۔ صرف مزے کے لیے — صحت نہیں۔' },
  { id: 'tool-set', shopId: 'tools', name: 'Tool Set', nameUr: 'اوزاروں کا سیٹ', price: 30, health: 0, description: 'A set of workshop tools. Just for fun — no health.', descriptionUr: 'ورکشاپ کے اوزاروں کا سیٹ۔ صرف مزے کے لیے — صحت نہیں۔' },
  { id: 'wood-planks', shopId: 'wood', name: 'Wood Planks', nameUr: 'لکڑی کے تختے', price: 20, health: 0, description: 'A bundle of wood planks. Just for fun — no health.', descriptionUr: 'لکڑی کے تختوں کا بنڈل۔ صرف مزے کے لیے — صحت نہیں۔' },
  { id: 'cloth-piece', shopId: 'cloth', name: 'Cloth', nameUr: 'کپڑا', price: 25, health: 0, description: 'A piece of cloth. Just for fun — no health.', descriptionUr: 'کپڑے کا ٹکڑا۔ صرف مزے کے لیے — صحت نہیں۔' },
  { id: 'chips', shopId: 'chips', name: 'Chips', nameUr: 'چپس', price: 15, health: 10, description: 'A packet of chips. Restores 10 health.', descriptionUr: 'چپس کا پیکٹ۔ صحت 10 بحال کرتا ہے۔' },
]);

/* Buy zones — same shape as SHOP_ROW_ZONES: centre on the counter
   front (counter z=37, zone centre z=38, r=4); the zone never reaches
   the door (z=46, 8 m away), so the prompt only shows INSIDE the shop. */
export const LIVING_CITY_ZONES = Object.freeze(
  LIVING_CITY_LAYOUT.shops.map((s) => ({
    id: s.id, shopId: s.id, name: s.name, nameUr: s.nameUr, itemId: s.itemId,
    doorX: s.cx, doorZ: s.frontZ, x: s.cx, z: 38, radius: 4,
  })),
);
export const LIVING_CITY_ITEM_IDS = LIVING_CITY_ZONES.map((z) => z.itemId);

export function getLivingCityZoneAt(pos) {
  if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return null;
  for (const zone of LIVING_CITY_ZONES) {
    if (Math.hypot(pos.x - zone.x, pos.z - zone.z) <= zone.radius) return zone;
  }
  return null;
}

export function getLivingCityPrompt(pos, state) {
  const zone = getLivingCityZoneAt(pos);
  if (!zone) return null;
  const item = LIVING_CITY_ITEMS.find((s) => s.id === zone.itemId);
  if (!item) return null;
  const price = getDiscountedPrice(item.price, state);
  return {
    zoneId: zone.id, shopId: zone.shopId, shopName: zone.name, shopNameUr: zone.nameUr,
    item, price: item.price, priceCharged: price,
    prompt: STRINGS.en.buyPrompt.replace('{item}', item.name).replace('{price}', String(price)),
    promptUr: STRINGS.ur.buyPrompt.replace('{item}', item.nameUr).replace('{price}', String(price)),
    promptTouch: STRINGS.en.buyPromptTouch.replace('{item}', item.name).replace('{price}', String(price)),
    promptTouchUr: STRINGS.ur.buyPromptTouch.replace('{item}', item.nameUr).replace('{price}', String(price)),
  };
}

/**
 * Buy a Living City shop item. Mirrors buyStreetItem()'s return shape
 * (same Ayesha discount, same Kamran heal 1.5x, same EN+UR toast).
 * Energy is NOT added here — it is added when the food is EATEN
 * (eatController + energyController below), so buying chips without
 * eating them gives health (existing buy-flow behaviour) but no energy.
 */
export function buyLivingCityItem(itemId, state) {
  const zone = LIVING_CITY_ZONES.find((z) => z.itemId === itemId);
  const coins0 = (state && typeof state.coins === 'number') ? state.coins : 0;
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  if (!zone) return { ok: false, reason: 'not-found', itemId, coins: coins0, health: health0 };
  const item = LIVING_CITY_ITEMS.find((s) => s.id === itemId);
  if (!item) return { ok: false, reason: 'not-found', itemId, coins: coins0, health: health0 };
  const price = getDiscountedPrice(item.price, state);
  if (coins0 < price) {
    return { ok: false, reason: 'not-enough-coins', item, priceCharged: price, coins: coins0, health: health0 };
  }
  const nextCoins = coins0 - price;
  const heal = item.health ? ((state && state.character === 'kamran') ? Math.round(item.health * 1.5) : item.health) : 0;
  const healthRestored = item.health ? Math.min(heal, 100 - health0) : 0;
  const nextHealth = item.health ? Math.min(100, health0 + heal) : health0;
  if (state) { state.coins = nextCoins; state.health = nextHealth; }
  const toast = item.health
    ? `Bought: ${item.name}! +${healthRestored} health`
    : `Bought: ${item.name}!`;
  const toastUr = item.health
    ? `خرید لیا: ${item.nameUr}! صحت +${healthRestored}`
    : `خرید لیا: ${item.nameUr}!`;
  return {
    ok: true, reason: 'bought', item, priceCharged: price, coins: nextCoins,
    health: nextHealth, healthRestored, shopId: zone.shopId, zoneId: zone.id,
    toast, toastUr,
  };
}

/** Buy a restaurant meal — re-export of the existing buyMeal() so the
 *  index.html eat wiring has ONE import for every food buy. */
export function buyRestaurantMeal(state, mealId) {
  const res = buyMeal(state, mealId);
  return res;
}
export { RESTAURANT_MENU };

/* ================= ENERGY (owner approval 3 Dec ~16:23 PKT) ========== */
/* One meter, 0–100, starts at 100. Eating/drinking refills it;
   sprinting drains 2/s; at 0 the player cannot sprint (walks only).
   No hunger, no death, no fainting, no passive regen. */
export const ENERGY_MAX = 100;
export const ENERGY_START = 100;
export const SPRINT_DRAIN_PER_SEC = 2;
/* Energy refilled when the item is EATEN (not when bought). Covers every
   food/drink item in the game; anything not listed refills 0. */
export const ENERGY_REFILL = Object.freeze({
  bread: 20, water: 10, tea: 15, juice: 15, groceries: 20,
  burger: 25, biryani: 30, chips: 10,
  medicine: 0, 'phone-credit': 0,
  chair: 0, 'tool-set': 0, 'wood-planks': 0, 'cloth-piece': 0,
});
export function energyRefillFor(itemId) {
  return ENERGY_REFILL[itemId] || 0;
}
export function isEatable(itemId) {
  return (ENERGY_REFILL[itemId] || 0) > 0;
}

export function createEnergyController(initialEnergy = ENERGY_START) {
  let energy = Math.max(0, Math.min(ENERGY_MAX,
    (typeof initialEnergy === 'number' ? initialEnergy : ENERGY_START)));
  return {
    getEnergy: () => energy,
    canSprint: () => energy > 0,
    /** Drain while sprinting (only when actually moving + sprinting).
     *  Returns the new energy. Never below 0. */
    drainSprint(dt, sprinting) {
      if (sprinting && dt > 0) energy = Math.max(0, energy - SPRINT_DRAIN_PER_SEC * dt);
      return energy;
    },
    /** Eat a food/drink item: refill, capped at 100. Non-food refills 0
     *  and reports reason 'not-food' (the caller still shows the buy
     *  toast — nothing is consumed). Returns {refill, energy, ...}. */
    eat(itemId) {
      const refill = energyRefillFor(itemId);
      if (refill <= 0) return { ok: false, reason: 'not-food', itemId, refill: 0, energy };
      const before = energy;
      energy = Math.min(ENERGY_MAX, energy + refill);
      return {
        ok: true, reason: 'eaten', itemId, refill, gained: energy - before, energy,
        toast: `Ate it! Energy +${energy - before}`,
        toastUr: `کھا لیا! توانائی +${energy - before}`,
      };
    },
    setEnergy(v) { energy = Math.max(0, Math.min(ENERGY_MAX, v || 0)); return energy; },
  };
}

/* ================= EAT ACTION (short, timed) ========================= */
/* EAT_DURATION_MS 2500 covers the 1.33 s Quaternius 'Consume' clip
   (assets/animated/quaternius-ual/eat.glb) + settle. armRaise is a
   0..1 curve the engine applies to the player's right-arm pivot while
   eating (0 = arm down, 1 = food at the mouth). */
export const EAT_DURATION_MS = 2500;
export function createEatController() {
  let state = 'idle'; // 'idle' | 'eating'
  let item = null;
  let t = 0;
  return {
    getState: () => state,
    getItem: () => item,
    isEating: () => state === 'eating',
    /** Start eating a food/drink item id. Refuses non-food and a second
     *  eat while one is running. Returns {ok, reason?, item?, ...}. */
    startEat(itemId) {
      if (state === 'eating') return { ok: false, reason: 'already-eating', itemId, item };
      if (!isEatable(itemId)) return { ok: false, reason: 'not-food', itemId };
      state = 'eating'; item = itemId; t = 0;
      return { ok: true, reason: 'eating', item: itemId, durationMs: EAT_DURATION_MS };
    },
    /** Step the eat. Returns {eating, progress, armRaise, done, item}.
     *  `done` is true exactly once, on the step that finishes the eat. */
    update(dt) {
      if (state !== 'eating') return { eating: false, progress: 0, armRaise: 0, done: false, item: null };
      t += (dt || 0) * 1000;
      const progress = Math.min(1, t / EAT_DURATION_MS);
      // Arm rises in the first third, holds at the mouth, lowers at the end.
      const armRaise = progress < 0.33 ? progress / 0.33
        : progress < 0.75 ? 1 : 1 - (progress - 0.75) / 0.25;
      if (progress >= 1) {
        const doneItem = item;
        state = 'idle'; item = null; t = 0;
        return { eating: false, progress: 1, armRaise: 0, done: true, item: doneItem };
      }
      return { eating: true, progress, armRaise, done: false, item };
    },
    cancel() {
      const was = item; state = 'idle'; item = null; t = 0;
      return { ok: true, cancelled: was };
    },
  };
}

/** Small food/drink prop for the player's hand while eating (the engine
 *  attaches it to the right hand for the eat, then removes it).
 *  kind: 'chips' | 'burger' | 'cup' (tea/juice) | 'bread' | 'bottle'. */
export function createEatProp(THREE, kind) {
  const g = new THREE.Group();
  const mat = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  if (kind === 'chips') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), mat(0xff7a00, 0.5));
    g.add(pack);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.055), mat(0xffd27a, 0.5));
    band.position.y = 0.03; g.add(band);
  } else if (kind === 'burger') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), mat(0xc98d4a));
    bun.scale.set(1, 0.55, 1); bun.position.y = 0.05; g.add(bun);
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 10), mat(0x5a3a1a));
    g.add(patty);
    const bun2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), mat(0xe8c98f));
    bun2.scale.set(1, 0.4, 1); bun2.position.y = -0.05; g.add(bun2);
  } else if (kind === 'cup') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 10), mat(0xf5f2ea, 0.35));
    g.add(cup);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 10), mat(0x8a5a2a, 0.3));
    tea.position.y = 0.05; g.add(tea);
  } else if (kind === 'bottle') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0x3a9bff, roughness: 0.15, transparent: true, opacity: 0.7 }));
    g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), mat(0xf5f2ea));
    cap.position.y = 0.09; g.add(cap);
  } else { // 'bread' default
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), mat(0xc98d4a));
    loaf.scale.set(1, 0.7, 1.6); g.add(loaf);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

/* ================= NPC FIGURES (same contract as city-people.js) ====== */
/* Pivot names/positions match city-people.js procedural fallback:
   legL/legR at hips (y 0.78, x ±0.09), armL/armR at shoulders
   (y 1.42, x ±0.24), head at y 1.51. Forward = +z (rotY 0 faces +z /
   south, PI faces -z / north). Face: painted texture when the ctx
   provides npcFaceTexture, else plain skin (guarded — never throws). */
const FIG_SKINS = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226];
const FIG_JACKETS = [0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a, 0x5a3a1a, 0x24382e];
const FIG_TROUSERS = [0x2c3e50, 0x3a2c22, 0x1a2a3a, 0x4a4a55, 0x2a1f1a];
const FIG_SHIRTS = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6, 0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9];
const FIG_HAIR = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227];

/* Shared materials, keyed by colour+roughness — 14 figures must NOT
   mint 100+ duplicate materials (city-people.js uses one vertex-colour
   material for the same reason). */
const _matCache = new Map();
function sharedMat(T, color, rough = 0.85) {
  const key = color + '/' + rough;
  let m = _matCache.get(key);
  if (!m) {
    m = new T.MeshStandardMaterial({ color, roughness: rough });
    _matCache.set(key, m);
  }
  return m;
}

function makeLivingFigure(ctx, opts = {}) {
  const T = ctx.THREE || THREE;
  const group = new T.Group();
  const skin = opts.skin ?? FIG_SKINS[0];
  const jacket = opts.jacket ?? FIG_JACKETS[0];
  const shirt = opts.shirt ?? FIG_SHIRTS[0];
  const trousers = opts.trousers ?? FIG_TROUSERS[0];
  const hair = opts.hair ?? FIG_HAIR[0];
  const tunic = !!opts.tunic; // shalwar kameez: long tunic, no jacket split
  const mat = (c, r = 0.85) => sharedMat(T, c, r);
  const skinMat = mat(skin), jacketMat = mat(tunic ? shirt : jacket),
    shirtMat = mat(shirt), trouserMat = mat(trousers), hairMat = mat(hair, 0.95);
  const torsoLen = tunic ? 0.95 : 0.62;
  const torsoGeo = new T.CylinderGeometry(0.16, tunic ? 0.26 : 0.20, torsoLen, 10);
  const torso = new T.Mesh(torsoGeo, jacketMat);
  torso.position.y = 1.42 - torsoLen / 2 + 0.06;
  torso.castShadow = true;
  group.add(torso);
  if (!tunic) { // shirt panel on the chest (jacket open at the front)
    const panel = new T.Mesh(new T.BoxGeometry(0.16, 0.4, 0.05), shirtMat);
    panel.position.set(0, 1.18, 0.17);
    group.add(panel);
  }
  // Head pivot at y 1.51 (same as city-people.js).
  const head = new T.Group();
  head.position.y = 1.51;
  const skull = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), skinMat);
  skull.scale.set(0.9, 1, 0.95);
  skull.castShadow = true;
  head.add(skull);
  // Painted face on the +z side when the ctx offers the painter.
  try {
    const paint = ctx.tex && ctx.tex.npcFaceTexture;
    if (typeof paint === 'function') {
      const tex = paint(opts.variant || 'male', skin);
      if (tex) {
        const face = new T.Mesh(
          new T.SphereGeometry(0.125, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62),
          new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
        head.add(face);
      }
    }
  } catch (e) { /* plain skin head — never break the build */ }
  const hairCap = new T.Mesh(new T.SphereGeometry(0.125, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.32), hairMat);
  hairCap.position.y = 0.035;
  head.add(hairCap);
  if (opts.dupatta) { // modest head scarf: coloured cap + shoulder drape
    const scarf = new T.Mesh(new T.SphereGeometry(0.135, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.45),
      mat(opts.dupattaColor || 0xff9ecf, 0.9));
    scarf.position.y = 0.02;
    head.add(scarf);
    const drape = new T.Mesh(new T.BoxGeometry(0.1, 0.5, 0.03), mat(opts.dupattaColor || 0xff9ecf, 0.9));
    drape.position.set(-0.14, 1.15, 0.1);
    group.add(drape);
  }
  group.add(head);
  // Limb pivots — capsule meshes hang DOWN from the pivot (mesh y -len/2).
  const limbGeo = new T.CapsuleGeometry(0.05, 0.5, 2, 6);
  function limb(x, y, length, material) {
    const pivot = new T.Group();
    pivot.position.set(x, y, 0);
    const m = new T.Mesh(limbGeo, material);
    m.scale.set(1, length / 0.6, 1);
    m.position.y = -length / 2;
    m.castShadow = true;
    pivot.add(m);
    group.add(pivot);
    return pivot;
  }
  const legL = limb(-0.09, 0.78, 0.72, trouserMat);
  const legR = limb(0.09, 0.78, 0.72, trouserMat);
  const armL = limb(-0.24, 1.42, 0.58, jacketMat);
  const armR = limb(0.24, 1.42, 0.58, jacketMat);
  // Shoes: small dark boxes at the feet (children of the leg pivots).
  for (const leg of [legL, legR]) {
    const shoe = new T.Mesh(new T.BoxGeometry(0.09, 0.05, 0.18), mat(0x1a1a1a, 0.7));
    shoe.position.set(0, -0.72, 0.04);
    leg.add(shoe);
  }
  // Blob shadow (same helper the world uses for NPCs).
  try {
    if (typeof ctx.makeBlobShadow === 'function') group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9));
  } catch (e) { /* no shadow — cosmetic */ }
  group.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
  group.rotation.y = opts.rotY || 0;
  const scale = opts.scale || 1;
  group.scale.setScalar(scale);
  return {
    group, legL, legR, armL, armR, head,
    variant: opts.variant || 'male', role: opts.role || 'npc',
    phase: Math.random() * Math.PI * 2, _prop: null,
  };
}

/** Small food/drink prop in a figure's right hand (shown while eating). */
function attachHandProp(fig, kind) {
  const T = THREE;
  const mat = (c, r = 0.8) => sharedMat(T, c, r);
  let mesh;
  if (kind === 'cup') {
    mesh = new T.Mesh(new T.CylinderGeometry(0.045, 0.035, 0.1, 8), mat(0xf5f2ea, 0.4));
  } else {
    mesh = new T.Mesh(new T.BoxGeometry(0.14, 0.09, 0.1), mat(0xc98d4a));
  }
  mesh.position.set(0, -0.58, 0.04);
  mesh.castShadow = false;
  fig.armR.add(mesh);
  fig._prop = mesh;
  return mesh;
}

/* ================= BUILDER ============================================ */
export function buildLivingCity(ctx) {
  const T = ctx.THREE || THREE;
  const group = ctx.group;
  const boxGeo = ctx.boxGeo || new T.BoxGeometry(1, 1, 1);
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const bucketMats = new Set();
  const colliders = [];
  const signs = [];
  const items = [];
  const counts = {
    shops: 0, goods: 0, glbSpots: 0, shopkeepers: 0, eaters: 0, buyers: 0,
    showroomDisplays: 0, hotel: 0, restaurantTables: 0, laneTables: 0,
  };
  const shopkeepers = [];
  const eaters = [];
  const buyers = [];
  const showroomDisplays = [];
  let tris = 0;
  let meshes = 0;
  let separateMeshes = 0;

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function xform(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const e = new T.Euler(rx, ry, rz);
    const q = new T.Quaternion().setFromEuler(e);
    return new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz));
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    meshes++;
    if (bucketAdd) {
      bucketMats.add(mat);
      bucketAdd(mat, geo, matrix, opts);
    } else {
      const m = new T.Mesh(geo, mat);
      m.applyMatrix4(matrix);
      if (opts && opts.castShadow) m.castShadow = true;
      if (opts && opts.receiveShadow) m.receiveShadow = true;
      group.add(m);
      separateMeshes++;
    }
  }
  function addCol(minX, maxX, minZ, maxZ) {
    // Adjacent shops share a side wall (x1 of one = x0 of the next), so
    // the same AABB is offered twice — register it once (a duplicate
    // AABB is harmless but doubles the push-out work for no reason).
    const c = {
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    };
    if (!colliders.some((o) => o.minX === c.minX && o.maxX === c.maxX && o.minZ === c.minZ && o.maxZ === c.maxZ)) {
      colliders.push(c);
    }
  }
  function sign(text, color, x, y, z, rotY, w, sub) {
    signs.push({ text, color, x, y, z, rotY, w, sub: sub || '' });
    if (typeof ctx.addSign === 'function') {
      try { ctx.addSign(text, color, x, y, z, rotY, w, sub || ''); } catch (e) { /* sign recorded anyway */ }
    }
  }
  // Async GLB hero piece (same pattern as city-interiors.js: the spot
  // is solid + counted whether or not the GLB lands; a failed load
  // leaves it empty, never a crash). Skipped when the harness sets
  // ctx.enableGLBFurniture === false.
  function glbSpot(file, x, y, z, rotY, col) {
    counts.glbSpots++;
    if (col) addCol(col[0], col[1], col[2], col[3]);
    if (ctx.enableGLBFurniture === false) return;
    try {
      placeFurniture(group, file, x, y, z, rotY || 0);
    } catch (e) { /* background load — never break the build */ }
  }

  /* ---------- Shared materials / geometries ---------- */
  const woodMat = new T.MeshStandardMaterial({ color: 0xa8825c, roughness: 0.8, envMapIntensity: 0.4 });
  const metalMat = new T.MeshStandardMaterial({ color: 0x9aa09a, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.7 });
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.95 });
  const roofMat = new T.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.9 });
  const ceilingMat = new T.MeshStandardMaterial({ color: 0xe6d9bd, roughness: 0.95, emissive: 0x8a6f3f, emissiveIntensity: 0.3 });
  const glassMat = new T.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.45, envMapIntensity: 1.0 });
  const darkGlassMat = new T.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.3, envMapIntensity: 0.6 });
  const awningRedMat = new T.MeshStandardMaterial({ color: 0xc03028, roughness: 0.85 });
  const awningBlueMat = new T.MeshStandardMaterial({ color: 0x2c6fd8, roughness: 0.85 });
  const plateMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.35 });
  const crustMat = new T.MeshStandardMaterial({ color: 0xc98d4a, roughness: 0.85 });
  const SH = { castShadow: true };

  const plateGeo = new T.CylinderGeometry(1, 1, 1, 12);
  const stemGeo = new T.CylinderGeometry(1, 1, 1, 8);
  const cupGeo = new T.CylinderGeometry(0.09, 0.07, 0.16, 10);
  const saucerGeo = new T.CylinderGeometry(0.13, 0.13, 0.02, 12);
  const bottleGeo = new T.CylinderGeometry(1, 1, 1, 10);
  const sphereGeo = new T.SphereGeometry(1, 10, 8);
  const rollGeo = new T.CylinderGeometry(1, 1, 1, 12);
  const plankGeo = boxGeo;

  /* Generic fronted shop — mirror of city-terrain.js buildShop, but the
     front faces SOUTH (+z, rotY 0) onto the south lane, or NORTH (-z,
     rotY PI) for the showroom. `frontZ` is the front-wall z; the door
     gap is 4 m wide centred on cx; `interior(cx, frontZ, backZ)` builds
     the inside. Walls are plain plaster in one colour per shop. */
  function buildShop(o) {
    const { cx, w, d, h, frontZ, south, signText, signColor, sub, signW, signY, facadeMat } = o;
    const backZ = south ? frontZ - d : frontZ + d;
    const zMin = Math.min(frontZ, backZ), zMax = Math.max(frontZ, backZ);
    const midZ = (frontZ + backZ) / 2;
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const g0 = cx - 2, g1 = cx + 2;
    const rotY = south ? 0 : Math.PI;
    const signZ = south ? frontZ + 0.35 : frontZ - 0.35;
    // Front wall left + right of the door gap + lintel above the door.
    add(facadeMat, boxGeo, xform((x0 + g0) / 2, h / 2, frontZ, 0, g0 - x0, h, 0.6), SH);
    addCol(x0, g0, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform((g1 + x1) / 2, h / 2, frontZ, 0, x1 - g1, h, 0.6), SH);
    addCol(g1, x1, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform(cx, (3.5 + h) / 2, frontZ, 0, 4, h - 3.5, 0.6), SH);
    add(facadeMat, boxGeo, xform(cx, h / 2, backZ, 0, w, h, 0.6), SH);
    addCol(x0, x1, backZ - 0.3, backZ + 0.3);
    // Side walls: collider runs BETWEEN the back/front wall inner faces
    // (zMin+0.3 .. frontZ-0.3) so it never overlaps the front/back wall
    // colliders at the corners (the wall meshes still render full-length).
    add(facadeMat, boxGeo, xform(x0, h / 2, midZ, 0, 0.6, h, d), SH);
    addCol(x0 - 0.3, x0 + 0.3, zMin + 0.3, frontZ - 0.3);
    add(facadeMat, boxGeo, xform(x1, h / 2, midZ, 0, 0.6, h, d), SH);
    addCol(x1 - 0.3, x1 + 0.3, zMin + 0.3, frontZ - 0.3);
    add(concreteMat, boxGeo, xform(cx, 0.05, midZ, 0, w, 0.1, d), { receiveShadow: true });
    add(roofMat, boxGeo, xform(cx, h + 0.2, midZ, 0, w + 0.6, 0.4, d + 0.6), SH);
    add(ceilingMat, boxGeo, xform(cx, h - 0.08, midZ, 0, w, 0.1, d));
    add(roofMat, boxGeo, xform(cx, h + 0.9, frontZ, 0, w + 0.6, 1.0, 0.6), SH);
    for (const jx of [g0 - 0.1, g1 + 0.1]) {
      add(darkGlassMat, boxGeo, xform(jx, 1.75, frontZ, 0, 0.25, 3.5, 0.7), SH);
    }
    // Awning over the door (tilted toward the street).
    const awnZ = south ? frontZ + 0.8 : frontZ - 0.8;
    add(south ? awningRedMat : awningBlueMat, boxGeo,
      xform(cx, 3.7, awnZ, 0, 6, 0.1, 2, south ? -0.25 : 0.25, 0), SH);
    // Glass shopfront windows flanking the door.
    for (const wx of [cx - 5, cx + 5]) {
      const wz = south ? frontZ + 0.32 : frontZ - 0.32;
      add(glassMat, new T.PlaneGeometry(3, 2.2), xform(wx, 1.9, wz, rotY));
    }
    sign(signText, signColor, cx, signY, signZ, rotY, signW, sub);
    o.interior(cx, frontZ, backZ);
  }
  function addCounter(cx, z) {
    add(woodMat, boxGeo, xform(cx, 0.55, z, 0, 5, 1.1, 1), SH);
    addCol(cx - 2.5, cx + 2.5, z - 0.5, z + 0.5);
    add(darkGlassMat, boxGeo, xform(cx, 1.25, z, 0, 0.5, 0.3, 0.4));
  }
  function addShelf(cx, z, w, y) { // wall shelf board (goods sit on top)
    add(woodMat, boxGeo, xform(cx, y, z, 0, 0.7, 0.08, w), SH);
    return Math.round((y + 0.04) * 100) / 100;
  }
  function addShopkeeper(def, outfit) {
    const fig = makeLivingFigure(ctx, {
      ...outfit, x: def.cx, z: def.keeperZ, rotY: def.keeperRotY, role: 'shopkeeper',
    });
    group.add(fig.group);
    fig.shopId = def.id;
    fig.shopName = def.name;
    shopkeepers.push(fig);
    counts.shopkeepers++;
    return fig;
  }
  function note(shop, kind, x, y, z) {
    items.push({ shop, kind, x, y, z });
    counts.goods++;
  }

  /* ================= 5 NEW SHOPS (Shop Row South, z 30..46) ========== */
  // Counter z=37, buy zone (cx,38) r=4, keeper behind the counter at
  // z=35.6 facing south (+z). Door lane (cx±2, z 38..46) stays clear.
  const shopDefs = LIVING_CITY_LAYOUT.shops.map((s) => ({
    ...s, keeperZ: 35.6, keeperRotY: 0, counterZ: 37,
  }));

  // ----- FURNITURE (cx 184) -----
  buildShop({
    cx: 184, w: 16, d: 16, h: 7, frontZ: 46, south: true,
    signText: 'FURNITURE', signColor: '#ffd27a', sub: 'BEDS • CHAIRS • TABLES',
    signW: 9, signY: 5.5, facadeMat: new T.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.95 }),
    interior(cx, frontZ, backZ) {
      addCounter(cx, 37);
      // GLB hero pieces (bed / armchair / desk / bookshelf) — spots are
      // solid + counted whether or not the GLB lands (interiors pattern).
      glbSpot('assets/furniture/bed-double.glb', 178.3, 0, 33.5, Math.PI / 2, [177.2, 179.4, 32.4, 34.6]);
      glbSpot('assets/furniture/armchair.glb', 178.3, 0, 41.5, 0, [177.5, 179.1, 40.9, 42.1]);
      glbSpot('assets/furniture/desk-writing.glb', 190.5, 0, 33.5, Math.PI, [189.8, 191.2, 32.5, 34.5]);
      glbSpot('assets/furniture/bookshelf.glb', 191, 0, 40, Math.PI / 2, [190.6, 191.4, 38.5, 41.5]);
      // Procedural dining table + 2 chairs (clear of the door lane x 182..186).
      add(woodMat, boxGeo, xform(187.5, 0.4, 42.5, 0, 2.2, 0.1, 1.4), SH);
      add(woodMat, boxGeo, xform(187.5, 0.2, 42.5, 0, 0.15, 0.4, 0.15), SH);
      addCol(186.5, 188.5, 41.7, 43.3);
      for (const [chx, chz] of [[186.2, 42.5], [188.8, 42.5]]) {
        add(woodMat, boxGeo, xform(chx, 0.25, chz, 0, 0.5, 0.5, 0.5), SH);
        note('furniture', 'chair', chx, 0.5, chz);
      }
      note('furniture', 'table', 187.5, 0.45, 42.5);
      // Rug in the middle of the floor (thin coloured box, no collider).
      add(new T.MeshStandardMaterial({ color: 0x7a2a2a, roughness: 1 }),
        boxGeo, xform(185, 0.12, 40, 0, 3, 0.04, 2.4), { receiveShadow: true });
    },
  });
  addShopkeeper(shopDefs[0], { variant: 'male', jacket: 0x1a3a2c, shirt: 0x2ecc71, trousers: 0x2c3e50, skin: 0xc98d64, hair: 0x1a1a1a });

  // ----- TOOLS (cx 200) -----
  buildShop({
    cx: 200, w: 16, d: 16, h: 6, frontZ: 46, south: true,
    signText: 'TOOLS', signColor: '#c8d0d8', sub: 'WORKSHOP TOOLS',
    signW: 7, signY: 5, facadeMat: new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.95 }),
    interior(cx, frontZ, backZ) {
      addCounter(cx, 37);
      glbSpot('assets/furniture/garage-workbench.glb', 206.5, 0, 34, Math.PI / 2, [205.5, 207.5, 32.8, 35.2]);
      glbSpot('assets/furniture/garage-tool-chest.glb', 193.5, 0, 34, 0, [192.9, 194.1, 33.4, 34.6]);
      // Wall tool rack (west wall) — hammer, wrench, saw, screwdriver, drill.
      const rackY = addShelf(193.8, 38, 5, 1.5);
      const toolMats = [0x8a6b45, 0x9aa09a, 0xc03028, 0x2c6fd8, 0x1a1a1a];
      for (let i = 0; i < 5; i++) {
        const tz = 36.4 + i * 0.9;
        add(new T.MeshStandardMaterial({ color: toolMats[i], roughness: 0.6 }),
          boxGeo, xform(193.8, rackY + 0.25, tz, 0, 0.15, 0.5, 0.12), SH);
        note('tools', 'tool', 193.8, rackY + 0.25, tz);
      }
      addCol(193.4, 194.2, 35.9, 40.6);
      // Paint cans on the counter + sawhorse (clear of the door lane).
      for (const [px, pc] of [[198.5, 0xc03028], [199.3, 0x2c6fd8]]) {
        add(new T.MeshStandardMaterial({ color: pc, roughness: 0.5 }),
          bottleGeo, xform(px, 1.25, 37, 0, 0.12, 0.25, 0.12), SH);
        note('tools', 'paint-can', px, 1.25, 37);
      }
      add(woodMat, boxGeo, xform(205, 0.45, 41.5, 0, 1.6, 0.1, 0.5), SH);
      add(woodMat, boxGeo, xform(204.4, 0.22, 41.5, 0, 0.12, 0.45, 0.4), SH);
      add(woodMat, boxGeo, xform(205.6, 0.22, 41.5, 0, 0.12, 0.45, 0.4), SH);
      addCol(204.3, 205.7, 41.2, 41.8);
      note('tools', 'sawhorse', 205, 0.5, 41.5);
    },
  });
  addShopkeeper(shopDefs[1], { variant: 'male', jacket: 0x4a4a55, shirt: 0xe67e22, trousers: 0x3a2c22, skin: 0x8a5a3b, hair: 0x3a2418 });

  // ----- WOOD SHOP (cx 216) -----
  buildShop({
    cx: 216, w: 16, d: 16, h: 6, frontZ: 46, south: true,
    signText: 'WOOD SHOP', signColor: '#e8c98f', sub: 'PLANKS • TIMBER',
    signW: 8, signY: 5, facadeMat: new T.MeshStandardMaterial({ color: 0xa8825c, roughness: 0.95 }),
    interior(cx, frontZ, backZ) {
      addCounter(cx, 37);
      glbSpot('assets/furniture/display-pallet.glb', 210, 0, 44, 0, [209.3, 210.7, 43.3, 44.7]);
      // 3 plank stacks on the west wall (5 planks each, staggered).
      for (const pz of [33, 37, 41]) {
        for (let k = 0; k < 5; k++) {
          add(woodMat, boxGeo, xform(209.5, 0.15 + k * 0.14, pz, (k % 2 ? 0.05 : -0.05), 1.1, 0.12, 2.6), SH);
          note('wood', 'plank', 209.5, 0.15 + k * 0.14, pz);
        }
        addCol(208.9, 210.1, pz - 1.3, pz + 1.3);
      }
      // Logs on the east wall (4 cylinders lying down).
      for (let i = 0; i < 4; i++) {
        add(new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9 }),
          rollGeo, xform(222.5, 0.25 + (i < 2 ? 0 : 0.5), 34 + (i % 2) * 1.2, 0, 0.22, 2.2, 0.22, Math.PI / 2, 0), SH);
        note('wood', 'log', 222.5, 0.25 + (i < 2 ? 0 : 0.5), 34 + (i % 2) * 1.2);
      }
      addCol(222.2, 222.8, 33.5, 36.7);
      // Sawhorse (clear of the door lane x 214..218).
      add(woodMat, boxGeo, xform(221, 0.45, 41.5, 0, 1.6, 0.1, 0.5), SH);
      addCol(220.3, 221.7, 41.2, 41.8);
      note('wood', 'sawhorse', 221, 0.5, 41.5);
    },
  });
  // Shalwar kameez keeper (white tunic) — W23 clothing-variety direction.
  addShopkeeper(shopDefs[2], { variant: 'male', tunic: true, shirt: 0xecf0f1, trousers: 0xecf0f1, skin: 0xd9a077, hair: 0x1a1a1a });

  // ----- CLOTH SHOP (cx 232) -----
  buildShop({
    cx: 232, w: 16, d: 16, h: 6, frontZ: 46, south: true,
    signText: 'CLOTH SHOP', signColor: '#ff9ecf', sub: 'FABRIC • STITCHING',
    signW: 8, signY: 5, facadeMat: new T.MeshStandardMaterial({ color: 0xc86a9a, roughness: 0.95 }),
    interior(cx, frontZ, backZ) {
      addCounter(cx, 37);
      glbSpot('assets/furniture/rack-clothing.glb', 238.5, 0, 42, Math.PI / 2, [238.1, 238.9, 40.8, 43.2]);
      glbSpot('assets/furniture/display-scarf.glb', 238.5, 0, 44.5, 0, [238.1, 238.9, 44.1, 44.9]);
      // 6 cloth rolls standing on the west wall (bright colours).
      const rollCols = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6, 0x00b8a9];
      for (let i = 0; i < 6; i++) {
        const rz = 33 + i * 1.5;
        add(new T.MeshStandardMaterial({ color: rollCols[i], roughness: 0.9 }),
          rollGeo, xform(225.5, 0.65, rz, 0, 0.22, 1.3, 0.22), SH);
        note('cloth', 'cloth-roll', 225.5, 0.65, rz);
      }
      addCol(225.2, 225.8, 32.5, 42);
      // Folded cloth stacks on the east wall (4 stacks of 3).
      for (let i = 0; i < 4; i++) {
        const sz = 34 + i * 1.6;
        for (let k = 0; k < 3; k++) {
          add(new T.MeshStandardMaterial({ color: rollCols[(i + k) % 6], roughness: 0.9 }),
            boxGeo, xform(238.5, 0.15 + k * 0.16, sz, 0, 0.8, 0.14, 0.9), SH);
          note('cloth', 'folded-cloth', 238.5, 0.15 + k * 0.16, sz);
        }
      }
      addCol(238.0, 239.0, 33.5, 40.5);
      // 2 hanging bolts by the counter.
      for (const [bx, bc] of [[229.5, 0xff6b9d], [230.3, 0x1abc9c]]) {
        add(new T.MeshStandardMaterial({ color: bc, roughness: 0.9 }),
          rollGeo, xform(bx, 1.5, 36.2, 0, 0.14, 1.1, 0.14), SH);
        note('cloth', 'hanging-bolt', bx, 1.5, 36.2);
      }
    },
  });
  // Shalwar kameez keeper (pink tunic + dupatta) — W23 direction.
  addShopkeeper(shopDefs[3], { variant: 'female', tunic: true, shirt: 0xff6b9d, trousers: 0xff6b9d, skin: 0xe8b48a, hair: 0x1a1a1a, dupatta: true, dupattaColor: 0xff9ecf });

  // ----- CHIPS SHOP (cx 248) -----
  buildShop({
    cx: 248, w: 16, d: 16, h: 6, frontZ: 46, south: true,
    signText: 'CHIPS SHOP', signColor: '#ff7a00', sub: 'SNACKS • DRINKS',
    signW: 8, signY: 5, facadeMat: new T.MeshStandardMaterial({ color: 0xe86a1a, roughness: 0.95 }),
    interior(cx, frontZ, backZ) {
      addCounter(cx, 37);
      glbSpot('assets/furniture/fridge-drinks.glb', 241.5, 0, 33, 0, [241.1, 241.9, 32.6, 33.4]);
      // 8 chip packets on the counter (bright, upright).
      const packCols = [0xff7a00, 0xe74c3c, 0x2ecc71, 0x3498db, 0xf1c40f, 0x9b59b6, 0xff6b9d, 0x00b8a9];
      for (let i = 0; i < 8; i++) {
        const px = 246 + (i % 4) * 0.7;
        const pz = 36.7 + Math.floor(i / 4) * 0.5;
        add(new T.MeshStandardMaterial({ color: packCols[i], roughness: 0.5 }),
          boxGeo, xform(px, 1.25, pz, 0, 0.28, 0.3, 0.06), SH);
        note('chips', 'chip-packet', px, 1.25, pz);
      }
      // Shelf on the east wall: 10 packets + 4 jars.
      const top1 = addShelf(254, 36, 7, 0.8);
      const top2 = addShelf(254, 36, 7, 1.6);
      for (let i = 0; i < 5; i++) {
        const sz = 33.6 + i * 1.2;
        add(new T.MeshStandardMaterial({ color: packCols[i], roughness: 0.5 }),
          boxGeo, xform(254, top1 + 0.15, sz, 0, 0.06, 0.3, 0.28), SH);
        note('chips', 'chip-packet', 254, top1 + 0.15, sz);
        add(new T.MeshStandardMaterial({ color: packCols[i + 3], roughness: 0.5 }),
          boxGeo, xform(254, top2 + 0.15, sz, 0, 0.06, 0.3, 0.28), SH);
        note('chips', 'chip-packet', 254, top2 + 0.15, sz);
      }
      for (let i = 0; i < 4; i++) {
        const jz = 40 + i * 0.8;
        add(glassMat, bottleGeo, xform(254, top2 + 0.17, jz, 0, 0.12, 0.34, 0.12), SH);
        note('chips', 'jar', 254, top2 + 0.17, jz);
      }
      addCol(253.6, 254.4, 32.9, 40.5);
    },
  });
  addShopkeeper(shopDefs[4], { variant: 'male', jacket: 0x5a3a1a, shirt: 0xff7a00, trousers: 0x1a2a3a, skin: 0x6b4226, hair: 0x5a3a22 });
  counts.shops = 5;

  /* ================= HOTEL (x 260..294, z 30..46, h 12) =============== */
  {
    const H = LIVING_CITY_LAYOUT.hotel;
    const facadeMat = new T.MeshStandardMaterial({ color: 0xd8c8a8, roughness: 0.95 });
    buildShop({
      cx: H.cx, w: 34, d: 16, h: H.h, frontZ: 46, south: true,
      signText: 'HOTEL', signColor: '#ffd27a', sub: 'ROOMS • STAY',
      signW: 9, signY: 6, facadeMat,
      interior(cx, frontZ, backZ) {
        // Reception counter + receptionist (lobby only — no rooms).
        add(woodMat, boxGeo, xform(cx, 0.55, 37, 0, 6, 1.1, 1.2), SH);
        addCol(cx - 3, cx + 3, 36.4, 37.6);
        // 2 armchairs facing the counter + a plant + a rug.
        for (const ax of [268, 286]) {
          add(woodMat, boxGeo, xform(ax, 0.3, 41.5, 0, 0.9, 0.6, 0.9), SH);
          add(woodMat, boxGeo, xform(ax, 0.7, 41.9, 0, 0.9, 0.8, 0.15), SH);
          addCol(ax - 0.45, ax + 0.45, 41.0, 42.0);
          note('hotel', 'armchair', ax, 0.6, 41.5);
        }
        add(new T.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.9 }),
          sphereGeo, xform(290, 1.1, 33, 0, 0.5, 0.6, 0.5), SH);
        add(new T.MeshStandardMaterial({ color: 0xa82828, roughness: 0.9 }),
          rollGeo, xform(290, 0.3, 33, 0, 0.35, 0.6, 0.35), SH);
        addCol(289.6, 290.4, 32.6, 33.4);
        note('hotel', 'plant', 290, 1.1, 33);
        add(new T.MeshStandardMaterial({ color: 0x2c3e50, roughness: 1 }),
          boxGeo, xform(277, 0.12, 41, 0, 5, 0.04, 3), { receiveShadow: true });
        // Lobby key board on the back wall (small coloured boxes = keys).
        for (let i = 0; i < 6; i++) {
          add(new T.MeshStandardMaterial({ color: [0xffd27a, 0x00e5ff, 0xff2d95][i % 3], roughness: 0.5 }),
            boxGeo, xform(270 + i * 1.2, 2.2, 30.4, 0, 0.4, 0.5, 0.08), SH);
          note('hotel', 'key', 270 + i * 1.2, 2.2, 30.4);
        }
      },
    });
    // Upper-floor windows on the front face (dark glass; the lobby glow
    // below is the warm light — no day/night facade sync needed).
    for (const wy of [5.2, 8.2, 11.2]) {
      for (let i = 0; i < 6; i++) {
        add(darkGlassMat, new T.PlaneGeometry(1.6, 1.4), xform(265 + i * 4.4, wy, 46.32, 0));
      }
    }
    const rec = makeLivingFigure(ctx, {
      variant: 'female', jacket: 0x5a1a1a, shirt: 0xecf0f1, trousers: 0x2c3e50,
      skin: 0xc98d64, hair: 0x1a1a1a, x: H.cx, z: 35.6, rotY: 0, role: 'receptionist',
    });
    group.add(rec.group);
    rec.shopId = 'hotel'; rec.shopName = 'Hotel';
    shopkeepers.push(rec);
    counts.shopkeepers++;
    counts.hotel = 1;
  }

  /* ================= CAR SHOWROOM (x 306..338, z -28..-12) ============ */
  const showroom = { displays: showroomDisplays, npc: null, glbSwapped: 0 };
  {
    const S = LIVING_CITY_LAYOUT.showroom;
    const facadeMat = new T.MeshStandardMaterial({ color: 0x8a9ab0, roughness: 0.9 });
    buildShop({
      cx: S.cx, w: 26, d: 16, h: S.h, frontZ: -12, south: true,
      signText: 'CAR SHOWROOM', signColor: '#00e5ff', sub: 'NEW CARS • SEE INSIDE',
      signW: 12, signY: 5.5, facadeMat,
      interior(cx, frontZ, backZ) {
        // Wide glass front: a full glass band above the door, on the
        // street (+z / avenue) side of the front wall.
        add(glassMat, new T.PlaneGeometry(24, 2.6), xform(cx, 4.6, -11.68, 0));
        // 3 display platforms + 3 procedural display cars (face +z,
        // toward the glass/door). DISPLAY ONLY — never drivable.
        const cars = [
          { model: 'sedan', x: 310, color: 0x2c6fd8, name: 'City Sedan' },
          { model: 'sports', x: 318, color: 0xc40000, name: 'Sports Car' },
          { model: 'taxi', x: 326, color: 0xffc400, name: 'City Taxi' },
        ];
        for (const c of cars) {
          add(metalMat, boxGeo, xform(c.x, 0.08, -20, 0, 3.0, 0.16, 5.0), { receiveShadow: true });
          addCol(c.x - 1.5, c.x + 1.5, -22.5, -17.5);
          const carGroup = new T.Group();
          carGroup.position.set(c.x, 0.16, -20);
          const bodyMat = new T.MeshStandardMaterial({ color: c.color, roughness: 0.35, metalness: 0.4, envMapIntensity: 0.8 });
          const body = new T.Mesh(boxGeo, bodyMat);
          body.scale.set(1.8, 0.55, 4.2); body.position.y = 0.45; body.castShadow = true;
          carGroup.add(body);
          const cabin = new T.Mesh(boxGeo, darkGlassMat);
          cabin.scale.set(1.6, 0.5, 2.2); cabin.position.set(0, 0.95, -0.2); cabin.castShadow = true;
          carGroup.add(cabin);
          const wheelGeo = new T.CylinderGeometry(0.33, 0.33, 0.25, 12);
          const wheelMat = new T.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
          for (const [wx, wz] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) {
            const w = new T.Mesh(wheelGeo, wheelMat);
            w.rotation.z = Math.PI / 2;
            w.position.set(wx, 0.33, wz);
            carGroup.add(w);
          }
          const lightMat = new T.MeshBasicMaterial({ color: 0xfff2cc });
          for (const lx of [-0.6, 0.6]) {
            const hl = new T.Mesh(boxGeo, lightMat);
            hl.scale.set(0.3, 0.12, 0.06);
            hl.position.set(lx, 0.5, 2.12);
            carGroup.add(hl);
          }
          group.add(carGroup);
          tris += 12 + 12 + 4 * 24 + 2 * 12; // body + cabin + wheels + lights (box=12)
          meshes += 8;
          showroomDisplays.push({ model: c.model, name: c.name, x: c.x, z: -20, group: carGroup, glb: false });
          counts.showroomDisplays++;
          note('showroom', 'display-car-' + c.model, c.x, 0.6, -20);
        }
        // Price board by the door (generic — no brand, no prices of real cars).
        add(woodMat, boxGeo, xform(309, 1.0, -13.5, 0, 1.2, 2.0, 0.1), SH);
        addCol(308.4, 309.6, -13.6, -13.4);
        note('showroom', 'price-board', 309, 1.0, -13.5);
      },
    });
    const npc = makeLivingFigure(ctx, {
      variant: 'male', jacket: 0x1a2a55, shirt: 0xecf0f1, trousers: 0x111116,
      skin: 0xd9a077, hair: 0x3a2418, x: 314, z: -14.5, rotY: 0, role: 'showroom-npc',
    });
    group.add(npc.group);
    npc.shopId = 'showroom'; npc.shopName = 'Car Showroom';
    shopkeepers.push(npc);
    counts.shopkeepers++;
    showroom.npc = npc;
  }

  /* ================= RESTAURANT EATERS (Seaside Restaurant) =========== */
  // The R12 restaurant already has 4 dining tables with food GLBs on
  // them; seat one NPC per table, eating. Seated pose: group lowered
  // 0.3 m (hips at stool height ~0.48 m), leg pivots rotated forward.
  // Stool seats are the interiors stools at tx±1.1.
  function poseSeated(fig) {
    fig.group.position.y = (fig._standY || 0) - 0.3;
    fig.legL.rotation.x = -1.35;
    fig.legR.rotation.x = -1.35;
    fig._seated = true;
  }
  function poseStanding(fig) {
    fig.group.position.y = fig._standY || 0;
    fig.legL.rotation.x = 0;
    fig.legR.rotation.x = 0;
    fig._seated = false;
  }
  {
    const R = LIVING_CITY_LAYOUT.restaurant;
    const eaterOutfits = [
      { variant: 'male', jacket: 0x2c3e50, shirt: 0xe74c3c, trousers: 0x2c3e50, skin: 0xc98d64, hair: 0x1a1a1a },
      { variant: 'female', jacket: 0x3a3a4a, shirt: 0x9b59b6, trousers: 0x1a2a3a, skin: 0xd9a077, hair: 0x3a2418 },
      { variant: 'elder', jacket: 0x5a3a1a, shirt: 0xecf0f1, trousers: 0x3a2c22, skin: 0x8a5a3b, hair: 0xc9a227 },
      { variant: 'male', tunic: true, shirt: 0x1abc9c, trousers: 0x1abc9c, skin: 0xe8b48a, hair: 0x1a1a1a },
    ];
    R.tables.forEach(([tx, tz], i) => {
      const side = i % 2 === 0 ? -1 : 1; // alternate west/east stool
      const ex = tx + side * 1.1;
      const fig = makeLivingFigure(ctx, {
        ...eaterOutfits[i], x: ex, z: tz, rotY: side === -1 ? Math.PI / 2 : -Math.PI / 2,
        role: 'eater',
      });
      fig._standY = 0;
      group.add(fig.group);
      poseSeated(fig);
      attachHandProp(fig, 'food');
      if (fig._prop) fig._prop.visible = true;
      fig.table = [tx, tz];
      eaters.push(fig);
      counts.eaters++;
      // Plate + cup on the table in front of this eater.
      const px = tx + side * 0.75;
      add(plateMat, plateGeo, xform(px, 0.77, tz, 0, 0.16, 0.02, 0.16), SH);
      add(plateMat, cupGeo, xform(px, 0.85, tz + 0.28, 0, 1, 1, 1), SH);
      note('restaurant', 'plate', px, 0.77, tz);
      note('restaurant', 'cup', px, 0.85, tz + 0.28);
    });
    counts.restaurantTables = R.tables.length;
  }

  /* ================= SOUTH-LANE TABLES (buyers eat here) ============== */
  for (const [tx, tz] of LIVING_CITY_LAYOUT.laneTables) {
    add(woodMat, boxGeo, xform(tx, 0.4, tz, 0, 1.4, 0.08, 0.9), SH);
    add(woodMat, stemGeo, xform(tx, 0.2, tz, 0, 0.06, 0.4, 0.06), SH);
    add(woodMat, plateGeo, xform(tx, 0.03, tz, 0, 0.35, 0.06, 0.35), SH);
    addCol(tx - 0.7, tx + 0.7, tz - 0.45, tz + 0.45);
    for (const bz of [tz - 1.2, tz + 1.2]) {
      add(woodMat, boxGeo, xform(tx, 0.25, bz, 0, 1.2, 0.5, 0.4), SH);
      addCol(tx - 0.6, tx + 0.6, bz - 0.2, bz + 0.2);
    }
    note('lane', 'table', tx, 0.44, tz);
    counts.laneTables++;
  }

  /* ================= BUYER NPCs (buy-then-eat loop) =================== */
  // Walk the lane -> into the shop -> pause at the counter (buy pose)
  // -> back out -> sit at a lane table and eat -> repeat. Waypoints are
  // all on walkable ground (door lane + south lane, both collider-free).
  const buyerDefs = [
    { shop: shopDefs[4], table: [232, 52], lane: [240, 56], outfit: { variant: 'female', jacket: 0x4a2c2c, shirt: 0xff6b9d, trousers: 0x4a4a55, skin: 0xe8b48a, hair: 0x1a1a1a } },
    { shop: shopDefs[3], table: [200, 52], lane: [220, 56], outfit: { variant: 'male', jacket: 0x1a3a2c, shirt: 0x3498db, trousers: 0x2a1f1a, skin: 0xc98d64, hair: 0x5a3a22 } },
    { shop: shopDefs[0], table: [200, 52], lane: [196, 56], outfit: { variant: 'male', tunic: true, shirt: 0xf1c40f, trousers: 0xf1c40f, skin: 0x6b4226, hair: 0x1a1a1a } },
  ];
  for (const bd of buyerDefs) {
    const fig = makeLivingFigure(ctx, {
      ...bd.outfit, x: bd.lane[0], z: bd.lane[1], rotY: Math.PI, role: 'buyer',
    });
    fig._standY = 0;
    group.add(fig.group);
    attachHandProp(fig, 'food');
    if (fig._prop) fig._prop.visible = false;
    fig._buyer = {
      shop: bd.shop, table: bd.table, lane: bd.lane,
      state: 'toDoor', target: [bd.shop.cx, 44], timer: 0, walkPhase: Math.random() * 6,
      speed: 1.3, seated: false,
    };
    fig.shopId = bd.shop.id;
    buyers.push(fig);
    counts.buyers++;
  }

  /* ================= WARM FLOOR GLOW (shops + hotel + showroom) ======= */
  // One additive quad per room floor (same cheap trick as shopgoods) —
  // 1 mesh, 1 draw call. y = 0.12, above the floor top (0.10).
  {
    const positions = [];
    const colors = [];
    const indices = [];
    const gold = [1.0, 0.72, 0.35];
    let v = 0;
    const quads = [];
    for (const s of LIVING_CITY_LAYOUT.shops) quads.push([s.cx, 38, 6, 4]);
    quads.push([277, 38, 12, 4]); // hotel lobby
    quads.push([318, -20, 10, 6]); // showroom floor
    for (const [cx, cz, hw, hd] of quads) {
      positions.push(cx - hw, 0.12, cz - hd, cx + hw, 0.12, cz - hd, cx + hw, 0.12, cz + hd, cx - hw, 0.12, cz + hd);
      for (let i = 0; i < 4; i++) colors.push(gold[0], gold[1], gold[2]);
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(colors), 3));
    g.setIndex(indices);
    const glowMat = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.14,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const glowMesh = new T.Mesh(g, glowMat);
    glowMesh.renderOrder = 1;
    glowMesh.name = 'LivingCityGlow';
    group.add(glowMesh);
    meshes++;
    tris += indices.length / 3;
  }

  /* ================= UPDATE (called from world.update) ================ */
  let elapsed = 0;
  function update(dt, elapsedIn) {
    const step = (typeof dt === 'number' && dt > 0) ? Math.min(dt, 0.1) : 0.016;
    elapsed = (typeof elapsedIn === 'number') ? elapsedIn : elapsed + step;
    // Shopkeepers + receptionist + showroom NPC: idle sway + slow look.
    for (const k of shopkeepers) {
      k.armR.rotation.x = -0.15 - 0.1 * Math.sin(elapsed * 0.8 + k.phase);
      k.head.rotation.y = 0.3 * Math.sin(elapsed * 0.35 + k.phase);
    }
    // Restaurant eaters: right arm rises to the mouth on a loop
    // (arm forward = negative rotX — see header note), head nods.
    for (const e of eaters) {
      const pulse = Math.max(0, Math.sin(elapsed * 1.6 + e.phase));
      e.armR.rotation.x = -0.4 - 1.3 * pulse * pulse;
      e.head.rotation.x = 0.18 * pulse * pulse;
    }
    // Buyers: walk -> buy pause -> walk -> sit + eat -> repeat.
    for (const b of buyers) {
      const s = b._buyer;
      if (s.state === 'buy') {
        s.timer -= step;
        b.armR.rotation.x = -1.2; // holding the purchase up / paying
        if (s.timer <= 0) {
          b.armR.rotation.x = 0;
          s.state = 'toTable';
          s.target = [s.table[0], s.table[1] + 1.2];
        }
        continue;
      }
      if (s.state === 'eat') {
        s.timer -= step;
        const pulse = Math.max(0, Math.sin(elapsed * 1.6 + b.phase));
        b.armR.rotation.x = -0.4 - 1.3 * pulse * pulse;
        if (b._prop) b._prop.visible = true;
        if (s.timer <= 0) {
          if (b._prop) b._prop.visible = false;
          poseStanding(b);
          s.state = 'toLane';
          s.target = [...s.lane];
        }
        continue;
      }
      // Walking states: toDoor / toCounter / toTable / toLane.
      const dx = s.target[0] - b.group.position.x;
      const dz = s.target[1] - b.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        if (s.state === 'toDoor') { s.state = 'toCounter'; s.target = [s.shop.cx, 39.5]; }
        else if (s.state === 'toCounter') { s.state = 'buy'; s.timer = 3; }
        else if (s.state === 'toTable') {
          // Sit on the south bench (table z + 1.2), facing the table.
          b.group.position.set(s.table[0], 0, s.table[1] + 1.2);
          b.group.rotation.y = Math.PI;
          poseSeated(b);
          s.state = 'eat'; s.timer = 6;
        } else if (s.state === 'toLane') { s.state = 'toDoor'; s.target = [s.shop.cx, 44]; }
        continue;
      }
      const vx = dx / dist, vz = dz / dist;
      b.group.position.x += vx * s.speed * step;
      b.group.position.z += vz * s.speed * step;
      b.group.rotation.y = Math.atan2(vx, vz);
      s.walkPhase += step * 6;
      const swing = Math.sin(s.walkPhase) * 0.5;
      b.legL.rotation.x = swing;
      b.legR.rotation.x = -swing;
      b.armL.rotation.x = -swing * 0.7;
      b.armR.rotation.x = swing * 0.7;
    }
  }

  /* ================= SHOWROOM GLB UPGRADE (display only) ============= */
  // Swap each procedural display car for its real Vinish GLB (sedan /
  // sports / taxi — the same files the fleet preload already fetches).
  // The GLB is a DISPLAY clone only: it is never registered as a
  // drivable vehicle and never touches PUBLIC_VEHICLES / the 43 count.
  // `provider(model)` may be injected (the harness passes file-loaded
  // scenes); the default provider uses the fleet loader.
  async function upgradeShowroomDisplays(provider) {
    const getScene = provider || (async (model) => {
      try {
        const fleet = await import('./city-glb-fleet.js');
        return await fleet.loadFleetGLB(model);
      } catch (e) { return null; }
    });
    let swapped = 0;
    for (const d of showroomDisplays) {
      if (d.glb) continue;
      let scene = null;
      try { scene = await getScene(d.model); } catch (e) { scene = null; }
      if (!scene || typeof scene.clone !== 'function') continue;
      const clone = scene.clone();
      clone.position.copy(d.group.position);
      clone.rotation.y = 0;
      clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      const parent = d.group.parent;
      if (parent) { parent.remove(d.group); parent.add(clone); }
      d.group = clone;
      d.glb = true;
      swapped++;
    }
    showroom.glbSwapped = swapped;
    return { swapped, total: showroomDisplays.length };
  }

  return {
    colliders,
    tris: Math.round(tris),
    meshes,
    separateMeshes,
    bucketMaterialCount: bucketMats.size,
    counts,
    shops: shopDefs,
    zones: [...LIVING_CITY_ZONES],
    items: [...LIVING_CITY_ITEMS],
    shopkeepers,
    eaters,
    buyers,
    showroom,
    hotel: { ...LIVING_CITY_LAYOUT.hotel, receptionist: shopkeepers.find((k) => k.shopId === 'hotel') || null },
    restaurant: { ...LIVING_CITY_LAYOUT.restaurant, eaters },
    signs,
    update,
    upgradeShowroomDisplays,
  };
}
