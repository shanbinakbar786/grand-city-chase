// Round 13 — W7: ACHIEVEMENTS / TROPHIES system.
// Grand City Chase — owner: Shan Akbar.
//
// Pure ESM module, NO three.js, NO DOM dependency: the game wires it in
// via the injected callbacks (see PATCH SPEC in r13-w7-notes.md). All
// checks are EVENT-DRIVEN (mission complete, coin change, drive distance
// accumulated by the caller, flight / swim / boat / refuel / visit /
// weapon events) — nothing here scans per frame.
//
// Persistence: unlocked ids + progress stats live INSIDE the normal save
// (localStorage key 'gcc_save_v1') as two extra fields:
//   save.achievements       -> string[] of unlocked achievement ids
//   save.achievementStats   -> { totalDriveKm, nightDriveKm, hasFlown,
//                                hasSwum, hasBoated, hasRefuelled,
//                                hasVisitedHospital, hasBoughtWeapon }
// missions.js needs a 2-field patch (defaultSave + normalizeSave) — see
// notes. Old saves without those fields load fine (defaults: [] / zeros).
// loadFromSave() / writeToSave() are the only save touchpoints, so the
// patch in missions.js is two small additions that call these helpers.
//
// Language: every achievement carries EN + UR name + description, and the
// unlock toast is EN+UR via the injected toast(en, ur) callback (the game
// passes a wrapper around the existing showToast / r5Toast pattern).
// ---------------------------------------------------------------------------

export const ACHIEVEMENT_SAVE_VERSION = 1;

// --- The 12 achievements (final list, R13 W7) ---------------------------
// Thresholds: coins-1000 = hold 1000 coins at once; drive-10km = 10 km
// total driving (any vehicle); night-drive = 1 km driven at night
// (world.getDarkness() >= 0.5). Flight / swim / boat / refuel / hospital /
// weapon are first-time events. Vehicle types are generic strings so the
// plane/helicopter/boat work landing in parallel (W1/W2) counts without
// this module depending on their code.
export const ACHIEVEMENTS = [
  {
    id: 'first-mission',
    icon: '🏁',
    name: 'First Delivery',
    nameUr: 'پہلی ڈیلیوری',
    desc: 'Complete your first mission.',
    descUr: 'اپنا پہلا مشن مکمل کریں۔',
    kind: 'missions',
    threshold: 1,
  },
  {
    id: 'five-missions',
    icon: '⭐',
    name: 'Halfway Hero',
    nameUr: 'آدھا راستہ مکمل',
    desc: 'Complete 5 missions.',
    descUr: '5 مشن مکمل کریں۔',
    kind: 'missions',
    threshold: 5,
  },
  {
    id: 'all-missions',
    icon: '👑',
    name: 'Grand City Legend',
    nameUr: 'گرینڈ سٹی لیجنڈ',
    desc: 'Complete all 10 missions.',
    descUr: 'تمام 10 مشن مکمل کریں۔',
    kind: 'missions',
    threshold: 10,
  },
  {
    id: 'coins-1000',
    icon: '🪙',
    name: 'Coin Collector',
    nameUr: 'سکے جمع کرنے والا',
    desc: 'Hold 1,000 coins at once.',
    descUr: 'ایک ساتھ 1,000 سکے رکھیں۔',
    kind: 'coins',
    threshold: 1000,
  },
  {
    id: 'drive-10km',
    icon: '🛣️',
    name: 'Road Warrior',
    nameUr: 'سڑک کا بادشاہ',
    desc: 'Drive 10 km in total.',
    descUr: 'کل 10 کلومیٹر گاڑی چلائیں۔',
    kind: 'driveKm',
    threshold: 10,
  },
  {
    id: 'night-drive',
    icon: '🌙',
    name: 'Night Rider',
    nameUr: 'رات کا ڈرائیور',
    desc: 'Drive 1 km at night.',
    descUr: 'رات میں 1 کلومیٹر گاڑی چلائیں۔',
    kind: 'nightKm',
    threshold: 1,
  },
  {
    id: 'first-flight',
    icon: '✈️',
    name: 'Sky High',
    nameUr: 'آسمان کی بلندی',
    desc: 'Fly a plane or helicopter for the first time.',
    descUr: 'پہلی بار ہوائی جہاز یا ہیلی کاپٹر اڑائیں۔',
    kind: 'flag',
    flag: 'hasFlown',
  },
  {
    id: 'first-swim',
    icon: '🏊',
    name: 'Swimmer',
    nameUr: 'تیراک',
    desc: 'Swim in the sea for the first time.',
    descUr: 'پہلی بار سمندر میں تیراکی کریں۔',
    kind: 'flag',
    flag: 'hasSwum',
  },
  {
    id: 'first-boat',
    icon: '⛵',
    name: 'Sailor',
    nameUr: 'ملاح',
    desc: 'Ride a boat for the first time.',
    descUr: 'پہلی بار کشتی پر سوار ہوں۔',
    kind: 'flag',
    flag: 'hasBoated',
  },
  {
    id: 'first-refuel',
    icon: '⛽',
    name: 'Full Tank',
    nameUr: 'ٹینک بھر گیا',
    desc: 'Refuel a vehicle for the first time.',
    descUr: 'پہلی بار گاڑی میں ایندھن بھروائیں۔',
    kind: 'flag',
    flag: 'hasRefuelled',
  },
  {
    id: 'hospital-visit',
    icon: '🏥',
    name: 'Get Well Soon',
    nameUr: 'صحت یاب ہو',
    desc: 'Visit the hospital.',
    descUr: 'ہسپتال جائیں۔',
    kind: 'flag',
    flag: 'hasVisitedHospital',
  },
  {
    id: 'first-weapon',
    icon: '🔫',
    name: 'First Weapon',
    nameUr: 'پہلا ہتھیار',
    desc: 'Buy your first weapon.',
    descUr: 'اپنا پہلا ہتھیار خریدیں۔',
    kind: 'flag',
    flag: 'hasBoughtWeapon',
  },
];

export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);

export function getAchievement(id) {
  return ACHIEVEMENTS.find((a) => a.id === id) || null;
}

// --- Stats: the persisted progress counters ------------------------------
export function defaultAchievementStats() {
  return {
    totalDriveKm: 0,
    nightDriveKm: 0,
    hasFlown: false,
    hasSwum: false,
    hasBoated: false,
    hasRefuelled: false,
    hasVisitedHospital: false,
    hasBoughtWeapon: false,
  };
}

// Tolerant read: old saves (no fields) -> empty unlocked + zero stats.
// Unknown ids are dropped, so a renamed/removed achievement never breaks
// a save. Numbers are clamped to >= 0.
export function normalizeAchievements(raw) {
  const ids = Array.isArray(raw) ? raw.filter((id) => typeof id === 'string' && !!getAchievement(id)) : [];
  return [...new Set(ids)];
}

export function normalizeAchievementStats(raw) {
  const base = defaultAchievementStats();
  if (!raw || typeof raw !== 'object') return base;
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
  return {
    totalDriveKm: num(raw.totalDriveKm),
    nightDriveKm: num(raw.nightDriveKm),
    hasFlown: !!raw.hasFlown,
    hasSwum: !!raw.hasSwum,
    hasBoated: !!raw.hasBoated,
    hasRefuelled: !!raw.hasRefuelled,
    hasVisitedHospital: !!raw.hasVisitedHospital,
    hasBoughtWeapon: !!raw.hasBoughtWeapon,
  };
}

// --- Store ----------------------------------------------------------------
// opts:
//   toast(en, ur)  — called ONCE per fresh unlock (game passes a wrapper
//                    around showToast, e.g. the r5Toast pattern).
//   onSave()       — called after any state change so the game can persist
//                    (missionSystem.save() / saveGame). May be omitted in
//                    tests; the store still keeps its in-memory state and
//                    writeToSave(saveObj) lets the caller persist manually.
export function createAchievements(opts = {}) {
  const toast = typeof opts.toast === 'function' ? opts.toast : null;
  const onSave = typeof opts.onSave === 'function' ? opts.onSave : null;

  const state = {
    unlocked: [],
    stats: defaultAchievementStats(),
  };

  function persist() {
    if (onSave) { try { onSave(); } catch (e) {} }
  }

  // Load from a save object (the gcc_save_v1 object). Safe on old saves.
  function loadFromSave(saveObj) {
    const raw = saveObj && typeof saveObj === 'object' ? saveObj : {};
    state.unlocked = normalizeAchievements(raw.achievements);
    state.stats = normalizeAchievementStats(raw.achievementStats);
    return state;
  }

  // Write into a save object (mutates + returns it) for saveGame().
  function writeToSave(saveObj) {
    const out = saveObj && typeof saveObj === 'object' ? saveObj : {};
    out.achievements = state.unlocked.slice();
    out.achievementStats = { ...state.stats };
    return out;
  }

  function isUnlocked(id) {
    return state.unlocked.includes(id);
  }

  // Idempotent unlock: returns true ONLY on a fresh unlock (toast + save
  // fire once). Re-unlock attempts are silent no-ops — no double toast,
  // no double save, no duplicate id.
  function unlock(id) {
    const def = getAchievement(id);
    if (!def || state.unlocked.includes(id)) return false;
    state.unlocked.push(id);
    if (toast) {
      try {
        toast(
          `🏆 ${def.icon} ${def.name} — ${def.desc}`,
          `🏆 ${def.icon} ${def.nameUr} — ${def.descUr}`,
        );
      } catch (e) {}
    }
    persist();
    return true;
  }

  // Evaluate threshold/flag achievements against a snapshot.
  // ctx: { missionsDone: string[], coins: number }
  // Cheap: pure comparisons, called only on events (mission complete,
  // coin change), never per frame.
  function checkAll(ctx = {}) {
    setContext(ctx);
    const done = Array.isArray(ctx.missionsDone) ? ctx.missionsDone.length : 0;
    const coins = typeof ctx.coins === 'number' ? ctx.coins : 0;
    const fresh = [];
    for (const def of ACHIEVEMENTS) {
      if (state.unlocked.includes(def.id)) continue;
      let hit = false;
      if (def.kind === 'missions') hit = done >= def.threshold;
      else if (def.kind === 'coins') hit = coins >= def.threshold;
      else if (def.kind === 'driveKm') hit = state.stats.totalDriveKm >= def.threshold;
      else if (def.kind === 'nightKm') hit = state.stats.nightDriveKm >= def.threshold;
      else if (def.kind === 'flag') hit = !!state.stats[def.flag];
      if (hit && unlock(def.id)) fresh.push(def.id);
    }
    return fresh;
  }

  // --- Event recorders (each: update stats, then check only what it can
  // unlock — no full scans beyond the cheap checkAll on thresholds) ------
  function recordMissionComplete(missionId, ctx = {}) {
    // missionId is recorded for future per-mission achievements; the
    // count-based ones come from ctx.missionsDone (source of truth).
    void missionId;
    return checkAll(ctx);
  }

  function recordCoins(coins, missionsDone = []) {
    return checkAll({ coins, missionsDone });
  }

  // km: kilometres driven since the last call (caller accumulates from
  // speed*dt or position delta in the existing drive loop — see patch
  // spec). isNight: world.getDarkness() >= 0.5 at drive time.
  // Odometer persistence is throttled: recordDriveKm may be called from
  // the drive loop, so a localStorage write on every call would hammer
  // storage. Unlocks save immediately; the odometer itself saves at most
  // once per 30 s (plus on every other game save, which writes the whole
  // save object including achievementStats via writeToSave).
  let lastOdoPersist = 0;
  const ODO_PERSIST_MS = 30000;
  function recordDriveKm(km, isNight = false) {
    const k = typeof km === 'number' && Number.isFinite(km) ? Math.max(0, km) : 0;
    if (k <= 0) return [];
    state.stats.totalDriveKm += k;
    if (isNight) state.stats.nightDriveKm += k;
    const fresh = [];
    for (const def of ACHIEVEMENTS) {
      if (state.unlocked.includes(def.id)) continue;
      if (def.kind === 'driveKm' && state.stats.totalDriveKm >= def.threshold) {
        if (unlock(def.id)) fresh.push(def.id);
      } else if (def.kind === 'nightKm' && state.stats.nightDriveKm >= def.threshold) {
        if (unlock(def.id)) fresh.push(def.id);
      }
    }
    // unlock() already persisted when fresh.length > 0.
    if (!fresh.length) {
      const now = Date.now();
      if (now - lastOdoPersist >= ODO_PERSIST_MS) { lastOdoPersist = now; persist(); }
    } else {
      lastOdoPersist = Date.now();
    }
    return fresh;
  }

  function recordFlight(vehicleType = 'plane') {
    // Generic: any air vehicle counts ('plane', 'helicopter', future).
    void vehicleType;
    if (state.stats.hasFlown) return [];
    state.stats.hasFlown = true;
    const fresh = unlock('first-flight') ? ['first-flight'] : [];
    if (!fresh.length) persist();
    return fresh;
  }

  function recordSwim() {
    if (state.stats.hasSwum) return [];
    state.stats.hasSwum = true;
    const fresh = unlock('first-swim') ? ['first-swim'] : [];
    if (!fresh.length) persist();
    return fresh;
  }

  function recordBoat(vehicleType = 'boat') {
    void vehicleType;
    if (state.stats.hasBoated) return [];
    state.stats.hasBoated = true;
    const fresh = unlock('first-boat') ? ['first-boat'] : [];
    if (!fresh.length) persist();
    return fresh;
  }

  function recordRefuel() {
    if (state.stats.hasRefuelled) return [];
    state.stats.hasRefuelled = true;
    const fresh = unlock('first-refuel') ? ['first-refuel'] : [];
    if (!fresh.length) persist();
    return fresh;
  }

  // locationId: district/building id, e.g. 'hospital'. Generic so any
  // future location achievement reuses this path.
  function recordVisit(locationId) {
    if (locationId === 'hospital' && !state.stats.hasVisitedHospital) {
      state.stats.hasVisitedHospital = true;
      const fresh = unlock('hospital-visit') ? ['hospital-visit'] : [];
      if (!fresh.length) persist();
      return fresh;
    }
    return [];
  }

  function recordWeaponBought(weaponId = 'water-blaster') {
    void weaponId;
    if (state.stats.hasBoughtWeapon) return [];
    state.stats.hasBoughtWeapon = true;
    const fresh = unlock('first-weapon') ? ['first-weapon'] : [];
    if (!fresh.length) persist();
    return fresh;
  }

  // --- List UI data (settings panel renders this) ------------------------
  // lang: 'en' | 'ur'. Each row: { id, icon, name, desc, unlocked,
  // progress } where progress is a 0..1 fraction for threshold kinds
  // (missions / coins / km) and 1/0 for flags — so locked rows can show a
  // progress bar / "3/10" style hint.
  function getList(lang = 'en') {
    const ur = lang === 'ur';
    return ACHIEVEMENTS.map((def) => {
      let progress = 0;
      if (def.kind === 'missions') progress = Math.min(1, (state._missionsDone || 0) / def.threshold);
      else if (def.kind === 'coins') progress = Math.min(1, (state._coins || 0) / def.threshold);
      else if (def.kind === 'driveKm') progress = Math.min(1, state.stats.totalDriveKm / def.threshold);
      else if (def.kind === 'nightKm') progress = Math.min(1, state.stats.nightDriveKm / def.threshold);
      else if (def.kind === 'flag') progress = state.stats[def.flag] ? 1 : 0;
      return {
        id: def.id,
        icon: def.icon,
        name: ur ? def.nameUr : def.name,
        desc: ur ? def.descUr : def.desc,
        unlocked: state.unlocked.includes(def.id),
        progress,
      };
    });
  }

  function getProgress() {
    return { unlocked: state.unlocked.length, total: ACHIEVEMENTS.length };
  }

  function getUnlocked() {
    return state.unlocked.slice();
  }

  function getStats() {
    return { ...state.stats };
  }

  // Lets the list show live progress (3/10 missions, 650/1000 coins)
  // without re-deriving it: the game calls this on coin/mission events.
  function setContext(ctx = {}) {
    if (Array.isArray(ctx.missionsDone)) state._missionsDone = ctx.missionsDone.length;
    if (typeof ctx.coins === 'number') state._coins = ctx.coins;
  }

  return {
    state,
    loadFromSave,
    writeToSave,
    isUnlocked,
    unlock,
    checkAll,
    setContext,
    recordMissionComplete,
    recordCoins,
    recordDriveKm,
    recordFlight,
    recordSwim,
    recordBoat,
    recordRefuel,
    recordVisit,
    recordWeaponBought,
    getList,
    getProgress,
    getUnlocked,
    getStats,
  };
}

export default createAchievements;
