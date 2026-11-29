// ============================================================================
// Grand City Chase — MINI-GAMES (Worker C, round 5)
// ----------------------------------------------------------------------------
// TWO session-only mini-games in one file. No mission, save-format or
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
//     bay:{...PARKING.bay}, coinRushCooldownLeft }
//
// BUDGETS (measured by the harness, /tmp/gcc-r5/check-c-minigames.mjs):
//   8 coins (40 tris each) + 1 merged bay mesh (3 lines + 2 posts,
//   60 tris) + 1 PARKING sign plane (2 tris) = 382 tris, 10 meshes,
//   10 draw calls. Allowance was <=2,000 tris / <=50 meshes.
//   No new textures (plain PBR colours only, 0 MB).
// ============================================================================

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

/** Payout for a Coin Rush run: exactly the coins collected, capped. */
export function coinRushPayout(collected) {
  return Math.max(0, Math.min(Math.floor(collected) || 0, COIN_RUSH.payoutCap));
}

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

  let tris = 0;
  for (const m of coinMeshes) tris += triCount(m.geometry);
  tris += triCount(bayGeo);
  if (signMesh) tris += triCount(signMesh.geometry);
  const meshCount = coinMeshes.length + 1 + (signMesh ? 1 : 0);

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
    tris: Math.round(tris),
    meshes: meshCount,
    drawCalls: meshCount, // 8 coin meshes + 1 bay mesh + 1 sign mesh
    bay: { ...BAY },
    coinRush: { ...COIN_RUSH },
    parking: { ...PARKING },

    get active() {
      if (coinRush.status === 'active') return 'coin-rush';
      if (parking.status === 'active') return 'parking';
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
        bay: { ...BAY },
        coinRushCooldownLeft: Math.ceil(coinRushCooldownLeft()),
      };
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

      return null;
    },

    remove() { return api.dispose(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      coinRush.status = 'idle';
      parking.status = 'idle';
      for (const m of coinMeshes) group.remove(m);
      group.remove(bayMesh);
      if (signMesh) group.remove(signMesh);
      coinGeo.dispose();
      bayGeo.dispose();
      coinMat.dispose();
      bayMat.dispose();
    },
  };

  return api;
}
