// ============================================================================
// Grand City Chase — MINI-GAMES (Worker C, round 5)
// ----------------------------------------------------------------------------
// THREE session-only mini-games in one file. No mission, save-format or
// world change: the ONLY thing that ever leaves this module into the
// player's persistent state is the coin reward, paid through the
// hooks.addCoins(n) hook (the same hook the coordinator uses for
// mission rewards). Game state itself (timers, scores, cooldowns)
// lives in closures here and is NEVER written to the save file.
//
//   1. COIN RUSH — collect as many coins as possible in 60 seconds.
//      8 gold coins stay live around the player on the avenues;
//      walking or driving over one collects it and a fresh coin
//      spawns further along the street. Timer + live score are read
//      by the coordinator from getCoinRushState() / getState() and
//      drawn in the HUD. When the 60 s run out the payout is exactly
//      the coins collected, CAPPED at 200 coins (no endless farming),
//      then a 5-minute cooldown before the next run.
//   2. PARKING MASTER — drive a car into the marked bay in the mall
//      parking lot (bay centre 154, 28 — the empty bay east of the
//      row-1 parked cars; see PARKING below) and stop fully inside
//      it. Graded by time + accuracy: fully inside in <=30 s = 150
//      coins (perfect), fully inside slower = 100 (good), only partly
//      inside = 50 (half of the good grade). Fail (no reward) if you
//      hit another car, get out of the car, drive out of the bay after
//      getting fully inside it, or run out of the 90 s limit.
//
//   3. FISHING (Round 14, W12) — Grand Lake jetty. Cast a line, wait
//      for a bite, reel in inside the 4 s bite window. Same reward
//      pattern as basketball: +5 coins per catch, max 3 per day.
//      Too early or too late and the fish gets away (no coins).
//      R15F W8: the caught fish is the REAL Quaternius fish GLB
//      (the same CC0 model the swimming fish use), tail wiggling
//      on its Swim clip as it arcs out of the water — the old
//      procedural orange sphere + cone tail is only the fallback
//      until the GLB arrives (or forever if the load fails).
//
// REUSED CONTROLS: both games use the existing walk/drive controls —
// no new control scheme, no new keys. Coin Rush works on foot AND in
// a car; Parking Master requires being in a car (start is refused
// on foot with a toast).
//
// NO COPIED ASSETS: own gold-coin / painted-bay design, no real-world
// names, logos or badges. No killing, no blood. No sign-in, no ads,
// no purchases. Free + offline-first (pure Three.js + the frozen ctx,
// no browser APIs, no fetch, no localStorage).
//
// LOCATION NOTES (frozen map facts, verified against city-parked.js):
//   - Parking bay (154, 28): mall lot pad is x 75..185, z 5..51.
//     Row-1 cars sit at x 106/114/122/138/146, z 28; row-2 at
//     x 110..150, z 38. The bay at x 152.6..155.4, z 25.5..30.5 is
//     clear of every parked car (nearest: 146,28 ends at x ~147;
//     150,38 starts at z ~36), clear of the mall link-road aisle
//     (x 125..135) and of the lot bike (112, 34). It is NOT the
//     (130, 28) aisle gap — that gap is the link road's entrance and
//     must stay drivable.
//   - Coin Rush coins spawn ONLY on the two avenues (|x| <= 4 on the
//     NS avenue, |z| <= 4 on the EW avenue), 8..25 m from the player
//     along the avenue — never inside a building, never off-road.
//
// INTEGRATION CONTRACT (coordinator — index.html / missions.js):
//   import { createMiniGames } from './modules/city-minigames.js';
//   const mini = createMiniGames(ctx, hooks, opts);
//   // ctx: the frozen world-build ctx (needs THREE + group; addSign
//   //   is used if present for the PARKING sign; BOUNDS defaults ±215)
//   // hooks: {
//   //   addCoins(n),                    // (n:number) => void — pay a reward
//   //   showToast(en, ur),              // (en:string, ur:string) => void
//   //   getPlayerPos(),                 // () => { x, z, rotY? } | null
//   //   getPlayerMode(),                // () => 'walk' | 'drive' | 'fly'
//   //   getPlayerSpeedKmh(),            // OPTIONAL () => number — parking
//   //                                   //   stop detection; without it the
//   //                                   //   module watches position stability
//   //   checkCarCollision(x, z, r),     // OPTIONAL (x,z,r) => truthy if the
//   //                                   //   player car touches another car —
//   //                                   //   wire to world.checkTrafficCollision
//   //   getTrafficCars(),               // OPTIONAL () => [{ x, z }] —
//   //                                   //   fallback traffic list if no
//   //                                   //   checkCarCollision is supplied
//   // }
//   // opts: { language?: 'en'|'ur',
//   //         getTrafficCars?: () => [{x,z}],   // same fallback, opts side
//   //         checkCarCollision?: (x,z,r)=>bool }
//   // Per frame (only while playing): const ev = mini.update(dt);
//   //   ev is null normally, or { type, ... } on a finish/fail (see below).
//   // Menu / phone wiring:
//   //   mini.startCoinRush() / mini.startParking() — see return values.
//   //   mini.getState() — HUD data (timer, score, bay, cooldown).
//   //   mini.stopCoinRush() / mini.stopParking() — quit early, no reward.
//   //   mini.setLanguage('en'|'ur') — keep in sync with missions.js.
//   // sw.js: add './modules/city-minigames.js' to CORE (offline).
//   // The coordinator should ALSO refuse to start a mini-game while a
//   // mission is active (missions stay untouched by this module — it
//   // only refuses to run two mini-games at once, never a mission).
//
// RETURN VALUES
//   startCoinRush() -> { ok:true, game:'coin-rush' }
//     | { ok:false, reason:'busy' }            (other mini-game running)
//     | { ok:false, reason:'cooldown', secondsLeft }
//     | { ok:false, reason:'disposed' }
//   startParking() -> { ok:true, game:'parking' }
//     | { ok:false, reason:'busy' | 'need-car' | 'disposed' }
//   update(dt) -> null, or one of:
//     { type:'coin-rush-finished', collected, payout }
//     { type:'parking-finished', grade:'perfect'|'good'|'partial',
//       reward, seconds }
//     { type:'parking-failed', reason:'hit-car'|'left-car'|'left-bay'
//       |'time-up', seconds }
//   getCoinRushState() -> { status:'idle'|'active'|'cooldown',
//     timeLeft, collected, cooldownLeft, lastResult:{collected,payout}|null }
//   getParkingState() -> { status:'idle'|'active'|'done'|'failed',
//     timeLeft, inside:'none'|'partial'|'full', grade, reward,
//     lastResult:{grade,reward,seconds}|null }
//   getState() -> { active:null|'coin-rush'|'parking', coinRush, parking,
//     basketball:{ court, basketsToday, basketsLeft, reward, dailyMax,
//       lastShotScored },
//     bay:{...PARKING.bay}, coinRushCooldownLeft }
//   shoot() -> { ok, scored, coins, basketsToday, basketsLeft, reason? }
//     Street basketball at the Stadium court (280, 260): +5 coins per
//     basket, max 3 per day. isInBasketballZone(pos) /
//     getBasketballState() for the HUD prompt.
//   cast() -> { ok, reason? } — Grand Lake jetty fishing: cast a line.
//   reelIn() -> { ok, caught, coins, catchesToday, catchesLeft, reason? }
//     Fishing: +5 coins per catch, max 3 per day. isInFishingZone(pos) /
//     getFishingState() for the HUD prompt.
//
// BUDGETS (measured by the harness, check-r8-worker-g.mjs, Round 8):
//   8 coins (40 tris each) + 1 merged bay mesh (3 lines + 2 posts,
//   60 tris) + 1 PARKING sign plane (2 tris) + basketball court
//   (pole + backboard + rim + ball + ring, ~286 tris, 5 meshes)
//   = 668 tris, 14 meshes, 14 draw calls.
//   (Was 382 tris / 10 meshes before basketball.)
//   R15F W8: the caught fish is the real fish GLB (544 tris, 3 meshes)
//   instead of the procedural sphere+cone (~104 tris, 2 meshes):
//   +440 tris / +1 mesh on the module's static count, and only while
//   the fish is arcing (0.8 s per catch) in the live renderer — the
//   group stays hidden the rest of the time, so it costs nothing
//   in the normal frame.
//   No new textures (plain PBR colours only, 0 MB).
// ============================================================================

// R15F W8: the caught fish is a real GLB (same Quaternius fish the
// swimming fish use) — GLTFLoader + SkeletonUtils.clone, the same
// pattern as city-animals.js / city-boat.js.
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

/* ================= Constants ================= */

export const COIN_RUSH = {
  duration: 60,        // seconds per run
  payoutCap: 200,      // payout = min(collected, 200)
  cooldown: 300,       // seconds (5 min) between runs
  activeCoins: 8,      // coins live on the street at once
  collectRadius: 2.2,  // m from the player path (walk or drive over)
  spawnMinDist: 8,     // m from the player, along the avenue
  spawnMaxDist: 25,    // m from the player, along the avenue
  coinY: 0.75,         // coin centre height (spinning, above the road)
};

export const PARKING = {
  // Empty bay in the mall lot, east of the row-1 parked cars.
  bay: { cx: 154, cz: 28, w: 2.8, l: 5.0, xMin: 152.6, xMax: 155.4, zMin: 25.5, zMax: 30.5 },
  timeLimit: 90,       // seconds to park, from start
  perfectTime: 30,     // fully inside within this = perfect grade
  stopStillTime: 1.5,  // seconds fully stopped inside the bay to score
  rewards: { perfect: 150, good: 100, partial: 50 },
  carHalfWidth: 0.9,   // drivable car body 1.8 wide (vehicles.js)
  carHalfLength: 2.0,  // drivable car body 4.0 long
  trafficHitDist: 2.5, // car circle 1.6 m + player car 0.9 m
};

/**
 * STREET BASKETBALL (Round 8) — Stadium concourse court.
 * Hoop + ball trigger zone; SHOOT action: +5 coins per basket, max
 * 3 baskets per day (day key = calendar date; resets at midnight).
 * ROUND 8 VERIFIED (Worker G): Coin Rush + Parking Master still work
 * on the bigger map — the mall is unchanged (city-parked.js row-1
 * cars still end at x 146, z 28; row-2 at z 38; the bay 152.6–155.4 /
 * 25.5–30.5 is still clear), and Coin Rush spawns from ctx.BOUNDS,
 * so it follows any map expansion automatically. The harness test
 * (check-r8-worker-g.mjs) re-runs both games end to end.
 */
export const BASKETBALL = {
  court: { cx: 280, cz: 260, r: 6 }, // Stadium concourse (new district)
  hoop: { x: 280, z: 254.5 },        // pole at the court's north edge
  reward: 5,                        // coins per basket
  dailyMax: 3,                      // baskets per day
  scoreChance: 0.7,                 // 70% of shots score (fun, not a grind)
};

/** Payout for a Coin Rush run: exactly the coins collected, capped. */
export function coinRushPayout(collected) {
  return Math.max(0, Math.min(Math.floor(collected) || 0, COIN_RUSH.payoutCap));
}

/**
 * FISHING (Round 14, W12) — Grand Lake jetty.
 * Cast a line from the jetty, wait for a bite, reel in. Same reward
 * pattern as street basketball (copy, not a new economy): +5 coins per
 * catch, max 3 catches per day (day key = calendar date, resets at
 * midnight). The bite is the skill: reel in inside the 4 s bite
 * window and the catch is yours; too early or too late and the fish
 * gets away (no coins). The zone is the jetty end only — the lake
 * shore is for watching, the jetty is for fishing.
 */
export const FISHING = {
  zone: { x0: -122.5, x1: -117.5, z0: 252, z1: 259 }, // jetty end (deck x -121.5..-118.5, z 251..258)
  bobber: { x: -120, z: 260.5 }, // in the open lake, 2.5 m past the jetty end
  reward: 5,                        // coins per catch (same as a basket)
  dailyMax: 3,                      // catches per day (same as baskets)
  biteMin: 2.5,                     // s until the earliest bite
  biteMax: 6,                       // s until the latest bite
  biteWindow: 4,                    // s to reel in once it bites
  catchArc: 0.8,                    // s the caught fish arcs out of the water
};

/** Grade + reward for a Parking Master stop. */
export function parkingGrade(inside, seconds) {
  if (inside === 'full') {
    return seconds <= PARKING.perfectTime
      ? { grade: 'perfect', reward: PARKING.rewards.perfect }
      : { grade: 'good', reward: PARKING.rewards.good };
  }
  return { grade: 'partial', reward: PARKING.rewards.partial };
}

/* ================= Strings (EN + UR, same pattern as missions.js) ================= */

export const MINIGAME_STRINGS = {
  en: {
    coinRush: 'Coin Rush',
    coinRushDesc: 'Collect as many coins as you can in 60 seconds. Walk or drive over them!',
    parkingMaster: 'Parking Master',
    parkingMasterDesc: 'Drive into the marked bay in the mall parking lot and stop fully inside it.',
    coinRushStart: 'Coin Rush! Collect coins — 60 seconds!',
    coinRushCooldown: 'Coin Rush is resting. Try again soon!',
    coinRushBusy: 'Finish the other mini-game first!',
    parkingNeedCar: 'Get in a car first to play Parking Master!',
    parkingStart: 'Parking Master! Drive into the yellow bay and stop inside it.',
    parkingPerfect: 'Perfect parking!',
    parkingGood: 'Good parking!',
    parkingPartial: 'Parked — partly inside the bay.',
    parkingFailHit: 'You hit another car — Parking Master failed!',
    parkingFailLeft: 'You left the bay — Parking Master failed!',
    parkingFailTime: "Time's up — Parking Master failed!",
    parkingFailCar: 'You got out of the car — Parking Master failed!',
    basketball: 'Street Basketball',
    basketballDesc: 'Shoot hoops at the Stadium court — 5 coins per basket, up to 3 a day!',
    basketballScore: 'Basket! +5 coins!',
    basketballMiss: 'Missed — try again!',
    basketballLimit: 'Daily limit reached — 3 baskets today. Come back tomorrow!',
    basketballZone: 'Street Basketball! Press SHOOT to take a shot.',
    fishing: 'Fishing',
    fishingDesc: 'Fish from the Grand Lake jetty — cast a line, wait for a bite, reel it in! 5 coins per catch, up to 3 a day.',
    fishingCast: 'Line cast — wait for a bite…',
    fishingBite: 'Bite! Press E to reel it in!',
    fishingCatch: 'Caught a fish! +5 coins!',
    fishingAway: 'Too slow — the fish got away…',
    fishingEarly: 'Reeled in too early — wait for the bite!',
    fishingLimit: 'Daily limit reached — 3 fish today. Come back tomorrow!',
    fishingBusy: 'Finish the other mini-game first!',
    coins: 'coins',
  },
  ur: {
    coinRush: 'سکے رش',
    coinRushDesc: '60 سیکنڈ میں جتنے سکے ہو سکیں جمع کریں۔ پیدل یا گاڑی سے ان پر سے گزریں!',
    parkingMaster: 'پارکنگ ماسٹر',
    parkingMasterDesc: 'مال کی پارکنگ میں نشان زدہ جگہ میں گاڑی لے جا کر پوری طرح اندر روکیں۔',
    coinRushStart: 'سکے رش! سکے جمع کریں — 60 سیکنڈ!',
    coinRushCooldown: 'سکے رش آرام کر رہا ہے۔ تھوڑی دیر بعد دوبارہ کوشش کریں!',
    coinRushBusy: 'پہلے دوسرا منی گیم مکمل کریں!',
    parkingNeedCar: 'پارکنگ ماسٹر کھیلنے کے لیے پہلے گاڑی میں بیٹھیں!',
    parkingStart: 'پارکنگ ماسٹر! پیلی جگہ میں گاڑی لے جا کر اندر روکیں۔',
    parkingPerfect: 'بہترین پارکنگ!',
    parkingGood: 'اچھی پارکنگ!',
    parkingPartial: 'پارک ہو گئی — جگہ میں جزوی طور پر۔',
    parkingFailHit: 'آپ نے دوسری گاڑی کو ٹکر مار دی — پارکنگ ماسٹر ناکام!',
    parkingFailLeft: 'آپ جگہ سے باہر نکل گئے — پارکنگ ماسٹر ناکام!',
    parkingFailTime: 'وقت ختم — پارکنگ ماسٹر ناکام!',
    parkingFailCar: 'آپ گاڑی سے باہر نکل گئے — پارکنگ ماسٹر ناکام!',
    basketball: 'اسٹریٹ باسکٹ بال',
    basketballDesc: 'اسٹیڈیم کورٹ پر باسکٹ بال کھیلیں — ہر باسکٹ پر 5 سکے، دن میں 3 تک!',
    basketballScore: 'باسکٹ! +5 سکے!',
    basketballMiss: 'چھوٹ گیا — دوبارہ کوشش کریں!',
    basketballLimit: 'آج کی حد پوری — آج 3 باسکٹ ہو گئیں۔ کل دوبارہ آئیں!',
    basketballZone: 'اسٹریٹ باسکٹ بال! شاٹ لگانے کے لیے SHOOT دبائیں۔',
    fishing: 'ماہی گیری',
    fishingDesc: 'گرینڈ جھیل کے گھاٹ سے مچھلی پکڑیں — ڈور ڈالیں، کاٹے کا انتظار کریں، کھینچیں! ہر مچھلی پر 5 سکے، دن میں 3 تک۔',
    fishingCast: 'ڈور ڈال دی — کاٹے کا انتظار کریں…',
    fishingBite: 'کاٹا! کھینچنے کے لیے E دبائیں!',
    fishingCatch: 'مچھلی پکڑ لی! +5 سکے!',
    fishingAway: 'دیر ہو گئی — مچھلی نکل گئی…',
    fishingEarly: 'جلدی کھینچ لیا — کاٹے کا انتظار کریں!',
    fishingLimit: 'آج کی حد پوری — آج 3 مچھلیاں ہو گئیں۔ کل دوبارہ آئیں!',
    fishingBusy: 'پہلے دوسرا منی گیم مکمل کریں!',
    coins: 'سکے',
  },
};

let currentLanguage = 'en';
export function setMiniGameLanguage(lang) {
  currentLanguage = (lang === 'ur') ? 'ur' : 'en';
  return currentLanguage;
}
export function getMiniGameLanguage() { return currentLanguage; }
export function tMiniGame(key) {
  const table = MINIGAME_STRINGS[currentLanguage] || MINIGAME_STRINGS.en;
  return (key in table) ? table[key] : (MINIGAME_STRINGS.en[key] || key);
}

/* ================= Small helpers ================= */

function triCount(geo) {
  if (!geo) return 0;
  const n = geo.index ? geo.index.count : geo.attributes.position.count;
  return n / 3;
}

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

// Merge indexed BoxGeometries (position/normal/uv) into ONE geometry,
// each placed by its matrix — one mesh / one draw call for the bay.
function mergeBoxes(THREE, items) {
  let vCount = 0, iCount = 0;
  const geos = [];
  for (const it of items) {
    const g = it.geo.clone();
    g.applyMatrix4(it.matrix);
    geos.push(g);
    vCount += g.attributes.position.count;
    iCount += g.index.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  let vOff = 0, iOff = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vOff * 3);
    nor.set(g.attributes.normal.array, vOff * 3);
    uv.set(g.attributes.uv.array, vOff * 2);
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
    vOff += g.attributes.position.count;
    iOff += src.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// Distance from point (px,pz) to segment (ax,az)-(bx,bz) — so a fast
// car cannot jump over a coin between two frames.
function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = 0;
  if (len2 > 1e-9) t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

/* ================= Builder ================= */

/**
 * Build both mini-games into the frozen world context.
 * @param {Object} ctx — frozen ctx (needs THREE + group; addSign used
 *   if present; BOUNDS defaults to ±215)
 * @param {Object} [hooks] — see the header contract
 * @param {Object} [opts] — { language?: 'en'|'ur', getTrafficCars?,
 *   checkCarCollision? }
 * @returns {Object} mini-games controller (see header contract)
 */
export function createMiniGames(ctx, hooks = {}, opts = {}) {
  const THREE = ctx.THREE;
  const group = ctx.group;
  const BOUNDS = ctx.BOUNDS || { minX: -215, maxX: 215, minZ: -215, maxZ: 215 };
  const rand = typeof ctx.rand === 'function'
    ? ctx.rand
    : (a, b) => a + Math.random() * (b - a);
  if (opts.language) setMiniGameLanguage(opts.language);

  const addCoins = typeof hooks.addCoins === 'function' ? hooks.addCoins : () => {};
  const showToast = typeof hooks.showToast === 'function' ? hooks.showToast : () => {};
  const getPlayerPos = typeof hooks.getPlayerPos === 'function' ? hooks.getPlayerPos : () => null;
  const getPlayerMode = typeof hooks.getPlayerMode === 'function' ? hooks.getPlayerMode : () => 'walk';
  const getPlayerSpeedKmh = typeof hooks.getPlayerSpeedKmh === 'function' ? hooks.getPlayerSpeedKmh : null;
  const checkCarCollisionHook = typeof hooks.checkCarCollision === 'function'
    ? hooks.checkCarCollision
    : (typeof opts.checkCarCollision === 'function' ? opts.checkCarCollision : null);
  const getTrafficCars = typeof hooks.getTrafficCars === 'function'
    ? hooks.getTrafficCars
    : (typeof opts.getTrafficCars === 'function' ? opts.getTrafficCars : null);

  function toast(en, ur) { try { showToast(en, ur); } catch (e) { /* toast is cosmetic */ } }
  function pay(n) { try { addCoins(n); } catch (e) { /* reward hook failure must not crash the game */ } }

  // --- Visuals ----------------------------------------------------------
  // Gold coins: one shared geometry (upright disc, spins around Y)
  // + one shared material = 8 meshes, 8 draw calls, 320 tris.
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffc400, roughness: 0.25, metalness: 0.9,
    emissive: 0x442200, emissiveIntensity: 0.6,
  });
  const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.08, 10);
  coinGeo.rotateX(Math.PI / 2); // axis -> z: the disc stands upright
  const coinMeshes = [];
  for (let i = 0; i < COIN_RUSH.activeCoins; i++) {
    const m = new THREE.Mesh(coinGeo, coinMat);
    m.castShadow = false;
    m.visible = false; // only visible while a Coin Rush run is live
    group.add(m);
    coinMeshes.push(m);
  }

  // Parking bay: 3 painted ground lines + 2 sign posts, merged into
  // ONE mesh (60 tris, 1 draw call). The PARKING sign plane (2 tris)
  // rides on the posts via ctx.addSign when available.
  const BAY = PARKING.bay;
  const bayMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, roughness: 0.8 });
  const _m4 = new THREE.Matrix4();
  function boxAt(x, y, z, sx, sy, sz) {
    return {
      geo: new THREE.BoxGeometry(1, 1, 1),
      matrix: _m4.clone().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion(),
        new THREE.Vector3(sx, sy, sz)),
    };
  }
  const bayGeo = mergeBoxes(THREE, [
    boxAt(BAY.xMin, 0.06, BAY.cz, 0.15, 0.02, BAY.l), // west line
    boxAt(BAY.xMax, 0.06, BAY.cz, 0.15, 0.02, BAY.l), // east line
    boxAt(BAY.cx, 0.06, BAY.zMin, BAY.w, 0.02, 0.15), // north (back) line
    boxAt(BAY.cx - 0.8, 1.1, BAY.zMax + 0.7, 0.08, 2.2, 0.08), // sign post L
    boxAt(BAY.cx + 0.8, 1.1, BAY.zMax + 0.7, 0.08, 2.2, 0.08), // sign post R
  ]);
  const bayMesh = new THREE.Mesh(bayGeo, bayMat);
  bayMesh.receiveShadow = true;
  group.add(bayMesh);
  let signMesh = null;
  if (typeof ctx.addSign === 'function') {
    try {
      signMesh = ctx.addSign('PARKING', '#ffd27a', BAY.cx, 2.6, BAY.zMax + 0.7, 0, 4);
    } catch (e) { signMesh = null; }
  }

  // --- Street basketball (Round 8): hoop + ball at the Stadium court.
  // Pole + backboard + rim at the court's north edge, a gold ground
  // ring marking the shoot zone, and a ball waiting at centre court.
  const COURT = BASKETBALL.court;
  const HOOP = BASKETBALL.hoop;
  const basketballMeshes = [];
  {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8a8a92, roughness: 0.5, metalness: 0.5 });
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.4, metalness: 0.6 });
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xe07b28, roughness: 0.7 });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: 0xffd27a, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, toneMapped: false, depthWrite: false,
    });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), poleMat);
    pole.position.set(HOOP.x, 1.8, HOOP.z);
    group.add(pole); basketballMeshes.push(pole);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 0.08), boardMat);
    board.position.set(HOOP.x, 3.45, HOOP.z + 0.25);
    group.add(board); basketballMeshes.push(board);
    const rimGeo = new THREE.TorusGeometry(0.45, 0.05, 6, 12);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(HOOP.x, 3.05, HOOP.z + 0.75);
    group.add(rim); basketballMeshes.push(rim);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), ballMat);
    ball.position.set(COURT.cx, 0.24, COURT.cz);
    group.add(ball); basketballMeshes.push(ball);
    const ringGeo = new THREE.RingGeometry(COURT.r - 0.25, COURT.r, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, ringMatB);
    ring.position.set(COURT.cx, 0.06, COURT.cz);
    group.add(ring); basketballMeshes.push(ring);
  }

  // --- Fishing (Round 14, W12): bobber + line + splash + caught fish
  // at the Grand Lake jetty. All hidden until a cast; the line follows
  // the player (hand) to the bobber every frame while a line is out.
  const FZONE = FISHING.zone;
  const FBOB = FISHING.bobber;
  const fishingMeshes = [];
  let bobber = null, bobberTip = null, fishLine = null, splashRing = null, catchFish = null;
  let procFishTris = 0; // tris of the procedural fallback fish (see below)
  // R15F W8 — real caught fish (Quaternius fish GLB, CC0, 544 tris):
  // 'loading' until the GLB arrives, 'ready' once it has replaced
  // the procedural fish, 'failed' if the load errors (the procedural
  // fish then stays forever — fishing never breaks).
  let catchFishStatus = 'loading';
  let catchFishMixer = null;
  {
    const bobberMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const lineMat = new THREE.LineBasicMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.75 });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    });
    const fishMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.6 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.6 });
    bobber = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bobberMat);
    bobber.position.set(FBOB.x, 0.16, FBOB.z);
    bobber.visible = false;
    group.add(bobber); fishingMeshes.push(bobber);
    bobberTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), tipMat);
    bobberTip.position.set(FBOB.x, 0.28, FBOB.z);
    bobberTip.visible = false;
    group.add(bobberTip); fishingMeshes.push(bobberTip);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    fishLine = new THREE.Line(lineGeo, lineMat);
    fishLine.visible = false;
    fishLine.frustumCulled = false; // positions move every frame
    group.add(fishLine); fishingMeshes.push(fishLine);
    const ringGeo = new THREE.RingGeometry(0.15, 0.42, 14);
    ringGeo.rotateX(-Math.PI / 2);
    splashRing = new THREE.Mesh(ringGeo, ringMat);
    splashRing.position.set(FBOB.x, 0.09, FBOB.z);
    splashRing.visible = false;
    group.add(splashRing); fishingMeshes.push(splashRing);
    catchFish = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fishMat);
    fBody.scale.set(1.5, 0.6, 0.6);
    catchFish.add(fBody);
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), tailMat);
    fTail.rotation.z = Math.PI / 2;
    fTail.position.set(-0.38, 0, 0);
    catchFish.add(fTail);
    procFishTris = triCount(fBody.geometry) + triCount(fTail.geometry);
    catchFish.position.set(FBOB.x, 0.2, FBOB.z);
    catchFish.visible = false;
    group.add(catchFish); fishingMeshes.push(catchFish);
    // R15F W8 — swap the procedural fallback for the REAL fish GLB
    // (assets/animated/poly-pizza-quaternius/fish.glb, Quaternius via
    // Poly Pizza, CC0 — the same model + Swim clip the sea/river/lake
    // fish use, already on disk; source + licence in CREDITS.md).
    // Loaded lazily in the background, like the animals: a slow or
    // failed load only means the fallback shows, never a broken game.
    try {
      glbLoader.load( // R32: shared Draco-capable loader
        'assets/animated/poly-pizza-quaternius/fish.glb',
        (gltf) => {
          try {
            const real = cloneSkinned(gltf.scene); // skinned: shared skeleton would animate as one
            real.scale.setScalar(0.075); // same as the swimming fish -> ~0.6 m body
            // The GLB fish faces +Z; the catch arc pitches around Z,
            // so turn it to face +X (head +X, tail -X, like the
            // procedural fish it replaces).
            const wrap = new THREE.Group();
            wrap.rotation.y = Math.PI / 2;
            wrap.add(real);
            wrap.traverse((o) => { if (o.isMesh) o.castShadow = false; });
            let mixer = null;
            try {
              mixer = new THREE.AnimationMixer(real);
              const clip = (gltf.animations || []).find((c) => c.name === 'Swim' || c.name.endsWith('|Swim'));
              if (clip) mixer.clipAction(clip).play(); // tail wiggles while it arcs
            } catch (e) { mixer = null; }
            catchFish.traverse((o) => {
              if (o.isMesh) { try { o.geometry.dispose(); } catch (e) {} if (o.material) { try { o.material.dispose(); } catch (e) {} } }
            });
            catchFish.clear();
            catchFish.add(wrap);
            catchFishMixer = mixer;
            catchFishStatus = 'ready';
            tris += 544 - procFishTris; // keep the module's static count honest
            meshCount += 1; // 2 procedural meshes -> 3 GLB meshes
          } catch (e) { catchFishStatus = 'failed'; console.warn('[minigames] caught-fish GLB swap failed', e && e.message); }
        },
        undefined,
        () => { catchFishStatus = 'failed'; console.warn('[minigames] caught-fish GLB failed to load — procedural fallback kept'); },
      );
    } catch (e) { catchFishStatus = 'failed'; }
  }

  let tris = 0;
  for (const m of coinMeshes) tris += triCount(m.geometry);
  tris += triCount(bayGeo);
  if (signMesh) tris += triCount(signMesh.geometry);
  for (const m of basketballMeshes) tris += triCount(m.geometry);
  for (const m of fishingMeshes) {
    if (m === fishLine) continue; // a line has no triangles
    if (m === catchFish) { m.traverse((o) => { if (o.isMesh) tris += triCount(o.geometry); }); continue; }
    tris += triCount(m.geometry);
  }
  let meshCount = coinMeshes.length + 1 + (signMesh ? 1 : 0) + basketballMeshes.length + fishingMeshes.length; // let: R15F W8 caught-fish GLB swap adds 1 mesh

  // --- State (SESSION-ONLY — nothing here is ever saved) ---------------
  let simNow = 0;           // sim clock, advanced by update(dt)
  let disposed = false;
  let spinT = 0;

  const coinRush = {
    status: 'idle',         // 'idle' | 'active'
    timeLeft: COIN_RUSH.duration,
    elapsed: 0,
    collected: 0,
    lastEnd: -Infinity,    // simNow of the last finished run (cooldown)
    lastResult: null,       // { collected, payout }
    coins: [],              // [{ x, z, mesh, phase }]
    prevPos: null,          // { x, z } — segment collect check
  };
  const parking = {
    status: 'idle',         // 'idle' | 'active' | 'done' | 'failed'
    elapsed: 0,
    timeLeft: PARKING.timeLimit,
    inside: 'none',         // 'none' | 'partial' | 'full'
    enteredFull: false,
    stableTime: 0,
    lastX: null, lastZ: null,
    grade: null,
    reward: 0,
    lastResult: null,       // { grade, reward, seconds }
    failReason: null,
  };

  // Street basketball state (session-only; the per-day count is keyed
  // by calendar date and resets at midnight).
  const basketball = {
    basketsToday: 0,
    basketDay: '',
    lastShotScored: null, // true / false after a shot, null before any shot
  };

  // Fishing state (Round 14, W12 — session-only; the per-day count is
  // keyed by calendar date, same as basketball). status: 'idle' (no
  // line out) | 'waiting' (line out, bite not yet) | 'biting' (reel
  // in NOW — biteWindow seconds). catchT >= 0 while the caught fish
  // arcs out of the water after a catch (visual only, 0.8 s).
  const fishing = {
    status: 'idle',
    biteAt: 0,
    biteUntil: 0,
    catchesToday: 0,
    catchDay: '',
    catchT: -1,
    splashT: -1,
    lastCatch: null, // { coins, catchesToday } after a catch
  };

  function hideFishingVisuals() {
    bobber.visible = false;
    bobberTip.visible = false;
    fishLine.visible = false;
    splashRing.visible = false;
    fishing.splashT = -1;
  }
  function showSplash(strength) {
    splashRing.position.set(FBOB.x, 0.09, FBOB.z);
    splashRing.visible = true;
    splashRing.material.opacity = 0.85 * (strength || 1);
    splashRing.scale.setScalar(0.6);
    fishing.splashT = 0;
  }

  function coinRushCooldownLeft() {
    if (coinRush.status === 'active') return 0;
    return Math.max(0, COIN_RUSH.cooldown - (simNow - coinRush.lastEnd));
  }

  // Spawn one coin on an avenue, 8..25 m from the player along it.
  function spawnCoinPos(playerPos) {
    const px = playerPos ? (playerPos.x || 0) : 0;
    const pz = playerPos ? (playerPos.z || 0) : 0;
    const dir = rand(0, 1) < 0.5 ? -1 : 1;
    const dist = rand(COIN_RUSH.spawnMinDist, COIN_RUSH.spawnMaxDist);
    if (rand(0, 1) < 0.5) {
      // NS avenue: x near the centreline, z along the avenue.
      return { x: rand(-4, 4), z: clamp(pz + dir * dist, BOUNDS.minZ + 5, BOUNDS.maxZ - 5) };
    }
    // EW avenue: z near the centreline, x along the avenue.
    return { x: clamp(px + dir * dist, BOUNDS.minX + 5, BOUNDS.maxX - 5), z: rand(-4, 4) };
  }

  function placeCoin(slot, playerPos) {
    const p = spawnCoinPos(playerPos);
    slot.x = p.x;
    slot.z = p.z;
    slot.mesh.position.set(p.x, COIN_RUSH.coinY, p.z);
    slot.mesh.visible = true;
  }

  function hideCoins() {
    for (const slot of coinRush.coins) slot.mesh.visible = false;
  }

  function finishCoinRush() {
    const collected = coinRush.collected;
    const payout = coinRushPayout(collected);
    coinRush.status = 'idle';
    coinRush.lastEnd = simNow;
    coinRush.lastResult = { collected, payout };
    hideCoins();
    if (payout > 0) pay(payout);
    toast(
      `Coin Rush over! ${collected} coins collected — +${payout} coins!`,
      `سکے رش ختم! ${collected} سکے جمع کیے — +${payout} سکے!`,
    );
    return { type: 'coin-rush-finished', collected, payout };
  }

  function failParking(reason) {
    parking.status = 'failed';
    parking.failReason = reason;
    const key = {
      'hit-car': 'parkingFailHit',
      'left-bay': 'parkingFailLeft',
      'time-up': 'parkingFailTime',
      'left-car': 'parkingFailCar',
    }[reason] || 'parkingFailTime';
    const en = tMiniGame(key);
    const ur = MINIGAME_STRINGS.ur[key] || en;
    toast(en, ur);
    return { type: 'parking-failed', reason, seconds: parking.elapsed };
  }

  function completeParking() {
    const res = parkingGrade(parking.inside, parking.elapsed);
    parking.status = 'done';
    parking.grade = res.grade;
    parking.reward = res.reward;
    parking.lastResult = { grade: res.grade, reward: res.reward, seconds: parking.elapsed };
    pay(res.reward);
    const key = res.grade === 'perfect' ? 'parkingPerfect'
      : res.grade === 'good' ? 'parkingGood' : 'parkingPartial';
    const en = `${tMiniGame(key)} +${res.reward} coins!`;
    const ur = `${MINIGAME_STRINGS.ur[key] || ''} +${res.reward} ${MINIGAME_STRINGS.ur.coins}!`;
    toast(en, ur);
    return { type: 'parking-finished', grade: res.grade, reward: res.reward, seconds: parking.elapsed };
  }

  // --- Parking geometry: car corners vs the bay rectangle --------------
  function parkingInside(pos) {
    const ry = pos.rotY || 0;
    const fx = Math.sin(ry), fz = Math.cos(ry);   // forward (nose)
    const rx = Math.cos(ry), rz = -Math.sin(ry);  // right
    const hw = PARKING.carHalfWidth, hl = PARKING.carHalfLength;
    let insideCount = 0;
    for (const [s1, s2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const cx = pos.x + rx * hw * s1 + fx * hl * s2;
      const cz = pos.z + rz * hw * s1 + fz * hl * s2;
      if (cx >= BAY.xMin && cx <= BAY.xMax && cz >= BAY.zMin && cz <= BAY.zMax) insideCount++;
    }
    const centreIn = pos.x >= BAY.xMin && pos.x <= BAY.xMax
      && pos.z >= BAY.zMin && pos.z <= BAY.zMax;
    if (insideCount === 4) return 'full';
    if (insideCount > 0 || centreIn) return 'partial';
    return 'none';
  }

  function trafficHit(pos) {
    if (checkCarCollisionHook) {
      try { return !!checkCarCollisionHook(pos.x, pos.z, PARKING.carHalfWidth); } catch (e) { /* fall through */ }
    }
    if (getTrafficCars) {
      try {
        const cars = getTrafficCars() || [];
        for (const c of cars) {
          if (Math.hypot((c.x || 0) - pos.x, (c.z || 0) - pos.z) < PARKING.trafficHitDist) return true;
        }
      } catch (e) { /* traffic list is best-effort */ }
    }
    return false;
  }

  /* ================= Public API ================= */

  const api = {
    get tris() { return Math.round(tris); }, // getters: R15F W8 GLB swap adjusts tris/meshCount after load
    get meshes() { return meshCount; },
    get drawCalls() { return meshCount; }, // 8 coin meshes + 1 bay mesh + 1 sign mesh
    bay: { ...BAY },
    coinRush: { ...COIN_RUSH },
    parking: { ...PARKING },
    basketball: { ...BASKETBALL },
    fishing: { ...FISHING },

    get active() {
      if (coinRush.status === 'active') return 'coin-rush';
      if (parking.status === 'active') return 'parking';
      if (fishing.status !== 'idle' || fishing.catchT >= 0) return 'fishing';
      return null;
    },
    isActive() { return api.active !== null; },

    startCoinRush() {
      if (disposed) return { ok: false, reason: 'disposed' };
      if (api.active) return { ok: false, reason: 'busy' };
      const cd = coinRushCooldownLeft();
      if (cd > 0) return { ok: false, reason: 'cooldown', secondsLeft: Math.ceil(cd) };
      const playerPos = getPlayerPos();
      coinRush.status = 'active';
      coinRush.elapsed = 0;
      coinRush.timeLeft = COIN_RUSH.duration;
      coinRush.collected = 0;
      coinRush.lastResult = null;
      coinRush.coins = coinMeshes.map((mesh, i) => ({ x: 0, z: 0, mesh, phase: i * 0.7 }));
      for (const slot of coinRush.coins) placeCoin(slot, playerPos);
      coinRush.prevPos = playerPos ? { x: playerPos.x || 0, z: playerPos.z || 0 } : null;
      toast(tMiniGame('coinRushStart'), MINIGAME_STRINGS.ur.coinRushStart);
      return { ok: true, game: 'coin-rush' };
    },

    stopCoinRush() {
      if (coinRush.status !== 'active') return { ok: false, reason: 'not-active' };
      coinRush.status = 'idle';
      hideCoins();
      // Quitting early pays nothing and starts NO cooldown — the
      // player simply walked away from the run.
      return { ok: true };
    },

    getCoinRushState() {
      const cd = coinRushCooldownLeft();
      return {
        status: coinRush.status === 'active' ? 'active' : (cd > 0 ? 'cooldown' : 'idle'),
        timeLeft: coinRush.status === 'active' ? Math.max(0, coinRush.timeLeft) : 0,
        collected: coinRush.collected,
        cooldownLeft: Math.ceil(cd),
        lastResult: coinRush.lastResult,
      };
    },

    // Live coin positions (only while a Coin Rush run is active) —
    // for the coordinator's HUD / minimap dots. [] otherwise.
    getCoins() {
      if (coinRush.status !== 'active') return [];
      return coinRush.coins
        .filter((s) => s.mesh.visible)
        .map((s) => ({ x: s.x, z: s.z }));
    },

    startParking() {
      if (disposed) return { ok: false, reason: 'disposed' };
      if (api.active) return { ok: false, reason: 'busy' };
      if (getPlayerMode() !== 'drive') {
        toast(tMiniGame('parkingNeedCar'), MINIGAME_STRINGS.ur.parkingNeedCar);
        return { ok: false, reason: 'need-car' };
      }
      parking.status = 'active';
      parking.elapsed = 0;
      parking.timeLeft = PARKING.timeLimit;
      parking.inside = 'none';
      parking.enteredFull = false;
      parking.stableTime = 0;
      parking.lastX = null;
      parking.lastZ = null;
      parking.grade = null;
      parking.reward = 0;
      parking.lastResult = null;
      parking.failReason = null;
      toast(tMiniGame('parkingStart'), MINIGAME_STRINGS.ur.parkingStart);
      return { ok: true, game: 'parking' };
    },

    stopParking() {
      if (parking.status !== 'active') return { ok: false, reason: 'not-active' };
      parking.status = 'idle';
      parking.inside = 'none';
      return { ok: true };
    },

    getParkingState() {
      return {
        status: parking.status,
        timeLeft: parking.status === 'active' ? Math.max(0, parking.timeLeft) : 0,
        inside: parking.inside,
        grade: parking.grade,
        reward: parking.reward,
        lastResult: parking.lastResult,
        failReason: parking.failReason,
      };
    },

    getState() {
      return {
        active: api.active,
        coinRush: api.getCoinRushState(),
        parking: api.getParkingState(),
        basketball: api.getBasketballState(),
        fishing: api.getFishingState(),
        bay: { ...BAY },
        coinRushCooldownLeft: Math.ceil(coinRushCooldownLeft()),
      };
    },

    // --- Street basketball (Round 8) -----------------------------------
    // The shoot zone is the gold ring at the Stadium court (280, 260).
    isInBasketballZone(pos) {
      if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return false;
      return Math.hypot(pos.x - COURT.cx, pos.z - COURT.cz) <= COURT.r;
    },

    getBasketballState() {
      const today = new Date().toDateString();
      const scored = basketball.basketDay === today ? basketball.basketsToday : 0;
      return {
        court: { ...COURT },
        basketsToday: scored,
        basketsLeft: Math.max(0, BASKETBALL.dailyMax - scored),
        reward: BASKETBALL.reward,
        dailyMax: BASKETBALL.dailyMax,
        lastShotScored: basketball.lastShotScored,
      };
    },

    /**
     * Take a shot at the Stadium court.
     * @returns {{ ok: boolean, scored: boolean, coins: number,
     *   basketsToday: number, basketsLeft: number, reason?: string }}
     *   ok false + reason 'not-in-zone' (not on the court) or
     *   'daily-limit' (3 baskets already scored today) or 'no-player'.
     *   A scored shot pays +5 coins through addCoins (once, at once).
     */
    shoot() {
      const pos = getPlayerPos();
      if (!pos) return { ok: false, reason: 'no-player', scored: false, coins: 0, basketsToday: 0, basketsLeft: BASKETBALL.dailyMax };
      if (!api.isInBasketballZone(pos)) {
        return { ok: false, reason: 'not-in-zone', scored: false, coins: 0, basketsToday: basketball.basketsToday, basketsLeft: Math.max(0, BASKETBALL.dailyMax - basketball.basketsToday) };
      }
      const today = new Date().toDateString();
      if (basketball.basketDay !== today) {
        basketball.basketDay = today;
        basketball.basketsToday = 0;
      }
      if (basketball.basketsToday >= BASKETBALL.dailyMax) {
        toast(tMiniGame('basketballLimit'), MINIGAME_STRINGS.ur.basketballLimit);
        return { ok: false, reason: 'daily-limit', scored: false, coins: 0, basketsToday: basketball.basketsToday, basketsLeft: 0 };
      }
      const scored = rand(0, 1) < BASKETBALL.scoreChance;
      basketball.lastShotScored = scored;
      if (scored) {
        basketball.basketsToday += 1;
        pay(BASKETBALL.reward);
        toast(
          `${tMiniGame('basketballScore')} (${basketball.basketsToday}/${BASKETBALL.dailyMax} today)`,
          `${MINIGAME_STRINGS.ur.basketballScore} (${basketball.basketsToday}/${BASKETBALL.dailyMax})`,
        );
        return { ok: true, scored: true, coins: BASKETBALL.reward, basketsToday: basketball.basketsToday, basketsLeft: BASKETBALL.dailyMax - basketball.basketsToday };
      }
      toast(tMiniGame('basketballMiss'), MINIGAME_STRINGS.ur.basketballMiss);
      return { ok: true, scored: false, coins: 0, basketsToday: basketball.basketsToday, basketsLeft: BASKETBALL.dailyMax - basketball.basketsToday };
    },

    // --- Fishing (Round 14, W12) ----------------------------------------
    // The cast zone is the Grand Lake jetty end (FISHING.zone). E
    // casts, E again reels in: inside the bite window it catches
    // (+5 coins, max 3/day — the basketball pattern); too early it
    // cancels the cast, too late the fish gets away.
    isInFishingZone(pos) {
      if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return false;
      return pos.x >= FZONE.x0 && pos.x <= FZONE.x1 && pos.z >= FZONE.z0 && pos.z <= FZONE.z1;
    },

    getFishingState() {
      const today = new Date().toDateString();
      const caught = fishing.catchDay === today ? fishing.catchesToday : 0;
      return {
        status: fishing.status,
        catchesToday: caught,
        catchesLeft: Math.max(0, FISHING.dailyMax - caught),
        reward: FISHING.reward,
        dailyMax: FISHING.dailyMax,
        zone: { ...FZONE },
        bobber: { ...FBOB },
        lastCatch: fishing.lastCatch,
        caughtFish: catchFishStatus, // R15F W8: 'loading' | 'ready' (real GLB) | 'failed' (procedural fallback)
        caughtFishReal: catchFishStatus === 'ready',
      };
    },

    /**
     * Cast a line from the jetty.
     * @returns {{ ok: boolean, reason?: string }} ok false + reason
     *   'not-in-zone' (not on the jetty end) | 'busy' (another
     *   mini-game running, or a line already out) | 'daily-limit'
     *   (3 catches already today) | 'no-player'.
     */
    cast() {
      const pos = getPlayerPos();
      if (!pos) return { ok: false, reason: 'no-player' };
      if (!api.isInFishingZone(pos)) return { ok: false, reason: 'not-in-zone' };
      if (api.active) return { ok: false, reason: 'busy' };
      const today = new Date().toDateString();
      if (fishing.catchDay !== today) {
        fishing.catchDay = today;
        fishing.catchesToday = 0;
      }
      if (fishing.catchesToday >= FISHING.dailyMax) {
        toast(tMiniGame('fishingLimit'), MINIGAME_STRINGS.ur.fishingLimit);
        return { ok: false, reason: 'daily-limit' };
      }
      fishing.status = 'waiting';
      fishing.biteAt = simNow + FISHING.biteMin + rand(0, FISHING.biteMax - FISHING.biteMin);
      fishing.biteUntil = 0;
      bobber.position.set(FBOB.x, 0.16, FBOB.z);
      bobberTip.position.set(FBOB.x, 0.28, FBOB.z);
      bobber.visible = true;
      bobberTip.visible = true;
      fishLine.visible = true;
      toast(tMiniGame('fishingCast'), MINIGAME_STRINGS.ur.fishingCast);
      return { ok: true };
    },

    /**
     * Reel the line in.
     * @returns {{ ok: boolean, caught: boolean, coins: number,
     *   catchesToday: number, catchesLeft: number, reason?: string }}
     *   'not-fishing' (no line out) | 'too-early' (reeled in before
     *   the bite — cast cancelled, no coins) | 'caught' (+5 coins) |
     *   'got-away' (bite window passed — handled by update, not here).
     */
    reelIn() {
      if (fishing.status === 'idle') {
        return { ok: false, caught: false, coins: 0, catchesToday: fishing.catchesToday, catchesLeft: Math.max(0, FISHING.dailyMax - fishing.catchesToday), reason: 'not-fishing' };
      }
      if (fishing.status === 'waiting') {
        fishing.status = 'idle';
        hideFishingVisuals();
        toast(tMiniGame('fishingEarly'), MINIGAME_STRINGS.ur.fishingEarly);
        return { ok: true, caught: false, coins: 0, catchesToday: fishing.catchesToday, catchesLeft: Math.max(0, FISHING.dailyMax - fishing.catchesToday), reason: 'too-early' };
      }
      // Biting: the catch is yours.
      const today = new Date().toDateString();
      if (fishing.catchDay !== today) {
        fishing.catchDay = today;
        fishing.catchesToday = 0;
      }
      fishing.catchesToday += 1;
      fishing.lastCatch = { coins: FISHING.reward, catchesToday: fishing.catchesToday };
      fishing.status = 'idle';
      fishing.catchT = 0; // the caught fish arcs out of the water (update animates it)
      hideFishingVisuals();
      catchFish.position.set(FBOB.x, 0.2, FBOB.z);
      catchFish.visible = true;
      showSplash(1);
      pay(FISHING.reward);
      toast(
        `${tMiniGame('fishingCatch')} (${fishing.catchesToday}/${FISHING.dailyMax} today)`,
        `${MINIGAME_STRINGS.ur.fishingCatch} (${fishing.catchesToday}/${FISHING.dailyMax})`,
      );
      return { ok: true, caught: true, coins: FISHING.reward, catchesToday: fishing.catchesToday, catchesLeft: Math.max(0, FISHING.dailyMax - fishing.catchesToday), reason: 'caught' };
    },

    setLanguage(lang) { return setMiniGameLanguage(lang); },
    getLanguage() { return getMiniGameLanguage(); },

    update(dt) {
      if (disposed || !dt || dt <= 0) return null;
      if (dt > 0.05) dt = 0.05; // stable steps — never a jump on a hitch
      simNow += dt;
      spinT += dt;

      // Coins always spin while a run is live (cheap: 8 rotations).
      if (coinRush.status === 'active') {
        for (const slot of coinRush.coins) {
          if (!slot.mesh.visible) continue;
          slot.mesh.rotation.y = spinT * 2.5 + slot.phase;
          slot.mesh.position.y = COIN_RUSH.coinY + Math.sin(spinT * 2 + slot.phase) * 0.1;
        }

        coinRush.elapsed += dt;
        coinRush.timeLeft = COIN_RUSH.duration - coinRush.elapsed;
        const pos = getPlayerPos();
        if (pos) {
          const cur = { x: pos.x || 0, z: pos.z || 0 };
          const prev = coinRush.prevPos || cur;
          // Collect: coin within radius of the player's path this frame
          // (segment check, so a fast car cannot jump over a coin).
          for (const slot of coinRush.coins) {
            if (!slot.mesh.visible) continue;
            if (distToSegment(slot.x, slot.z, prev.x, prev.z, cur.x, cur.z) <= COIN_RUSH.collectRadius) {
              coinRush.collected += 1;
              placeCoin(slot, cur); // fresh coin further along the street
            }
          }
          coinRush.prevPos = cur;
        }
        if (coinRush.timeLeft <= 0) return finishCoinRush();
        return null;
      }

      if (parking.status === 'active') {
        parking.elapsed += dt;
        parking.timeLeft = PARKING.timeLimit - parking.elapsed;
        if (parking.timeLeft <= 0) return failParking('time-up');

        const pos = getPlayerPos();
        if (!pos) return null; // no player position yet — wait a frame
        if (getPlayerMode() !== 'drive') return failParking('left-car');
        if (trafficHit(pos)) return failParking('hit-car');

        const inside = parkingInside(pos);
        parking.inside = inside;
        if (inside === 'full') parking.enteredFull = true;
        // Fully inside once, then the centre drives out of the bay
        // (0.5 m grace) without stopping = left the bay, fail.
        if (parking.enteredFull
          && (pos.x < BAY.xMin - 0.5 || pos.x > BAY.xMax + 0.5
            || pos.z < BAY.zMin - 0.5 || pos.z > BAY.zMax + 0.5)) {
          return failParking('left-bay');
        }

        // Stopped? Prefer the speed hook; otherwise watch the position
        // staying still. Only counts while at least partly in the bay.
        let still = false;
        if (getPlayerSpeedKmh) {
          try { still = Math.abs(getPlayerSpeedKmh()) < 1; } catch (e) { still = false; }
        } else if (parking.lastX !== null) {
          still = Math.hypot(pos.x - parking.lastX, pos.z - parking.lastZ) < 0.05;
        }
        parking.lastX = pos.x;
        parking.lastZ = pos.z;
        if (inside !== 'none' && still) parking.stableTime += dt;
        else parking.stableTime = 0;
        if (parking.stableTime >= PARKING.stopStillTime) return completeParking();
        return null;
      }

      // --- Fishing (Round 14, W12): bite timing + bobber/line/fish animation.
      if (fishing.status !== 'idle') {
        const pos = getPlayerPos();
        if (!pos || !api.isInFishingZone(pos)) {
          // Walked off the jetty mid-cast — the line comes in, no catch.
          fishing.status = 'idle';
          hideFishingVisuals();
        } else {
          // Bobber bobs on the lake; the line runs from the player's
          // hand to the bobber (both move every frame).
          const dip = fishing.status === 'biting' ? -0.09 : 0;
          bobber.position.y = 0.16 + Math.sin(spinT * 2.2) * 0.03 + dip;
          bobberTip.position.y = bobber.position.y + 0.12;
          const lp = fishLine.geometry.attributes.position.array;
          lp[0] = pos.x; lp[1] = 1.25; lp[2] = pos.z;
          lp[3] = bobber.position.x; lp[4] = bobber.position.y; lp[5] = bobber.position.z;
          fishLine.geometry.attributes.position.needsUpdate = true;
          if (fishing.status === 'waiting' && simNow >= fishing.biteAt) {
            fishing.status = 'biting';
            fishing.biteUntil = simNow + FISHING.biteWindow;
            showSplash(0.7);
            toast(tMiniGame('fishingBite'), MINIGAME_STRINGS.ur.fishingBite);
          } else if (fishing.status === 'biting' && simNow > fishing.biteUntil) {
            // Too slow — the fish got away.
            fishing.status = 'idle';
            hideFishingVisuals();
            toast(tMiniGame('fishingAway'), MINIGAME_STRINGS.ur.fishingAway);
            return { type: 'fishing-got-away' };
          }
        }
      }
      // Splash ring: expands + fades over 0.7 s (bite dip / catch).
      if (fishing.splashT >= 0) {
        fishing.splashT += dt;
        const k = fishing.splashT / 0.7;
        if (k >= 1) {
          fishing.splashT = -1;
          splashRing.visible = false;
          splashRing.material.opacity = 0;
        } else {
          splashRing.scale.setScalar(0.6 + k * 1.6);
          splashRing.material.opacity = 0.85 * (1 - k);
        }
      }
      // Caught fish: arcs out of the water above the bobber, then gone.
      if (fishing.catchT >= 0) {
        fishing.catchT += dt;
        if (catchFishMixer) { try { catchFishMixer.update(dt); } catch (e) {} } // R15F W8: tail wiggles while it arcs
        const k = Math.min(1, fishing.catchT / FISHING.catchArc);
        if (k >= 1) {
          fishing.catchT = -1;
          catchFish.visible = false;
        } else {
          catchFish.position.y = 0.2 + Math.sin(k * Math.PI) * 1.1;
          catchFish.position.x = FBOB.x + k * 0.6;
          catchFish.rotation.z = -0.4 + k * 0.8;
        }
      }

      return null;
    },

    remove() { return api.dispose(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      coinRush.status = 'idle';
      parking.status = 'idle';
      fishing.status = 'idle';
      for (const m of coinMeshes) group.remove(m);
      group.remove(bayMesh);
      for (const m of basketballMeshes) group.remove(m);
      for (const m of fishingMeshes) group.remove(m);
      if (signMesh) group.remove(signMesh);
      if (catchFishMixer) { try { catchFishMixer.stopAllAction(); } catch (e) {} } // R15F W8
      coinGeo.dispose();
      bayGeo.dispose();
      fishLine.geometry.dispose();
      coinMat.dispose();
      bayMat.dispose();
    },
  };

  return api;
}
