/**
 * Grand City Chase — Missions + Systems module (WORKER 4)
 * =======================================================
 * Single-player, adults 18+, English default + Urdu switch.
 * NO multiplayer, NO stock market, NO sign-in, NO copied content
 * (no GTA names / logos / characters / music), NO killing / NO blood.
 * Landscape 16:9. Story: Arslan, new in Grand City, needs money for
 * his family and a house. A friend gives him jobs; Sara joins as his
 * partner; the Big Job earns them a house + garage.
 *
 * This module does NOT build the world. It receives a `world` object
 * (districts / markers supplied by the world module) and only asks it
 * to show / move / clear the yellow mission marker.
 *
 * PUBLIC API
 * ----------
 * Constants:
 *   SAVE_KEY, MISSIONS, SHOP_ITEMS, LOCATIONS, STRINGS
 *   (STRINGS.en / STRINGS.ur — menu + mission strings, EN/UR)
 * Mission data / helpers:
 *   getUnlockedLocations(missionsDone) -> string[]  (location ids)
 *   getUnlockedAbilities(missionsDone, character) -> string[]
 *   rateStars(missionId, timeTakenSeconds) -> 1 | 2 | 3
 *   getStarBonus(missionId, stars) -> extra coins
 *   buyItem(itemId, state) -> { ok, reason?, item?, coins, ownedItems }
 * Save:
 *   saveGame(state) -> saved object | null
 *   loadGame() -> saved object | null
 *   resetSave() -> boolean
 *   defaultSave(character?) -> fresh save object
 * HUD:
 *   updateHUD(state) -> boolean (writes #healthText/#healthFill,
 *     #moneyPanel, #wantedPanel, #missionText, #speedNum, minimap hook;
 *     uses the element ids from Test 1 index.html; safe if absent)
 * Language:
 *   setLanguage('en' | 'ur'), getLanguage() -> 'en' | 'ur'
 *   t(key) -> string in the current language
 * Screens (DOM overlays; each takes a container element):
 *   createSplash(container, onDone) -> destroy()
 *   createMainMenu(container, callbacks) -> destroy()
 *     callbacks: { onPlay, onContinue, onMissions, onSettings,
 *       onHowToPlay, onSelectMission, onLanguage, save }
 *   createHowToPlay(container, onClose) -> destroy()
 * Class:
 *   new MissionSystem(save?, world?)
 *     .setWorld(world)
 *     .isUnlocked(id), .getAvailableMissions()
 *     .start(id, gameState?) -> runtime | { ok:false, reason }
 *     .update(dt, gameState) -> { status, ... }
 *     .complete(), .fail(reason)
 *     .getUnlockedLocations(), .rateStars(id, timeTaken)
 *     .getProgress(), .toSaveState(), .save()
 *
 * gameState shape expected by update(dt, gameState):
 *   {
 *     playerPos | position | player.position : { x, y, z } (THREE.Vector3
 *       or any {x,y,z} — duck-typed, so the engine may pass a real
 *       THREE.Vector3 and this module never needs to import three),
 *     inCar: boolean, speedKmh?: number,
 *     coins?: number, health?: number, wanted?: number,
 *     spotted?: boolean (pulse: engine sets true when a guard spots
 *       the player in Store Run; the system latches it once),
 *     itemsCollected?: number (Store Run: how many shop items picked
 *       up so far; engine increments it),
 *     onObjective?: (text) => void, onEvent?: (event) => void
 *   }
 * world shape (optional, supplied by the world module):
 *   {
 *     districts?: { [locationId]: { position: {x,y,z}, ... } },
 *     markers?: { [missionId]: {x,y,z} },
 *     showMarker?: (pos, opts) => void,   // yellow mission marker
 *     moveMarker?: (pos) => void,
 *     clearMarker?: () => void
 *   }
 *   If the world supplies no position for a target, the fallback
 *   Vector3 coordinates in MISSIONS are used (Downtown street from
 *   Test 1: road x in [-5,5], z in [-62,62]; other districts are
 *   nominal until the world module defines their real positions).
 */

// ---------------------------------------------------------------------------
// Vector3 — minimal THREE.Vector3-compatible position class.
// The engine passes real THREE.Vector3 objects; this module only ever
// reads .x/.y/.z and calls .distanceTo() when present, so its own
// targets work identically with or without three loaded. No import
// of 'three' is needed here.
// ---------------------------------------------------------------------------
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  distanceTo(v) {
    const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  toJSON() { return { x: this.x, y: this.y, z: this.z }; }
}

export const SAVE_KEY = 'gcc_save_v1';

// ---------------------------------------------------------------------------
// Helpers (internal)
// ---------------------------------------------------------------------------
function posDistance(a, b) {
  if (!a || !b) return Infinity;
  if (typeof a.distanceTo === 'function') { try { return a.distanceTo(b); } catch (e) { /* fall through */ } }
  const dx = (a.x || 0) - (b.x || 0);
  const dy = (a.y || 0) - (b.y || 0);
  const dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function getPlayerPos(gameState) {
  if (!gameState) return null;
  return gameState.playerPos || gameState.position ||
    (gameState.player && gameState.player.position) || null;
}

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// Resolve a mission target: world-supplied position wins, fallback is
// the coordinate baked into the mission definition.
function resolveTarget(mission, phase, world) {
  if (world) {
    if (world.markers && world.markers[mission.id]) return world.markers[mission.id];
    if (phase && phase.markerKey && world.markers && world.markers[phase.markerKey]) {
      return world.markers[phase.markerKey];
    }
    if (phase && phase.location && world.districts && world.districts[phase.location]) {
      const d = world.districts[phase.location];
      // world.js districts carry `center`; other worlds may use
      // `position` / `pos`. Return the actual Vector3 either way —
      // returning the whole district object would make distances NaN
      // and the mission could never complete.
      return d.position || d.pos || d.center || d;
    }
  }
  return phase ? phase.target : null;
}

function showMarker(world, pos, opts) {
  if (!world) return;
  if (typeof world.showMarker === 'function') world.showMarker(pos, opts || {});
  else if (typeof world.setMissionMarker === 'function') world.setMissionMarker(pos, opts || {});
  else if (typeof world.moveMarker === 'function') world.moveMarker(pos);
}

function clearMarker(world) {
  if (!world) return;
  if (typeof world.clearMarker === 'function') world.clearMarker();
  else if (typeof world.hideMarker === 'function') world.hideMarker();
}

// ---------------------------------------------------------------------------
// STRINGS — English + Urdu (menu / mission / shop / HUD strings)
// ---------------------------------------------------------------------------
export const STRINGS = {
  en: {
    gameTitle: 'GRAND CITY CHASE',
    tagline: 'New in the city. One job at a time. Earn the house.',
    loading: 'LOADING...',
    play: '▶ PLAY OFFLINE',
    onlineSoon: 'ONLINE — Coming soon',
    continue: 'CONTINUE',
    missions: 'MISSIONS',
    settings: 'SETTINGS',
    howToPlay: 'HOW TO PLAY',
    language: 'Language',
    languageName: 'English',
    graphics: 'Graphics',
    sound: 'Sound',
    on: 'On',
    off: 'Off',
    music: 'Music',
    effects: 'Effects',
    controls: 'Controls',
    aimAssist: 'Aim assist',
    autoAccel: 'Auto-accelerate',
    sensitivity: 'Look sensitivity',
    steerSensitivity: 'Steering sensitivity',
    cameraDistance: 'Camera distance',
    vibration: 'Vibration',
    showFps: 'Show FPS',
    minimapSize: 'Minimap size',
    sizeSmall: 'Small',
    sizeMedium: 'Medium',
    sizeLarge: 'Large',
    resetProgress: 'Reset progress',
    resetConfirm: 'Delete ALL progress and start over? This cannot be undone.',
    saved: 'Saved \u2713',
    back: 'BACK',
    start: 'START MISSION',
    locked: 'LOCKED',
    complete: 'COMPLETE',
    reward: 'Reward',
    stars: 'Stars',
    coins: 'coins',
    yourCoins: 'Your coins',
    shop: 'SHOP',
    missionBrief: 'Mission Brief',
    timeLeft: 'Time left',
    objective: 'Objective',
    failed: 'Mission failed',
    timeUp: "Time's up!",
    spotted: 'Spotted by a guard!',
    getInCar: 'Get in a car first!',
    howToTitle: 'HOW TO PLAY',
    howToBody: [
      'You are Arslan, new in Grand City. Take jobs, earn coins, and save enough for a house for your family.',
      'Walk with WASD / arrow keys or the touch joystick. Drag the mouse (or the right side of the screen) to look around.',
      'SHIFT — run. SPACE — jump. E — enter / exit a car or bike. Drive with W/S (accelerate / brake) and A/D (steer).',
      'Follow the YELLOW marker on the map and in the world — that is your mission target.',
      'Finish missions fast for more stars: 3 stars pay a 50% coin bonus, 2 stars pay 25%.',
      'Guards watch the shops. If they spot you, run away or hide — do not fight to hurt anyone.',
      'Weapons only scare or knock out (bayhosh). No killing, no blood — ever.',
      'Adults only (18+). Your progress auto-saves on this device. No sign-in, ever.',
    ],
    controlsTitle: 'Controls',
    controls: [
      'WASD / Arrows — walk & drive',
      'Mouse drag / right-side touch — look',
      'SHIFT — run',
      'SPACE — jump',
      'E — enter / exit car or bike',
    ],
    missionComplete: 'Mission complete!',
    missionFailed: 'Mission failed — try again!',
    bigJobComplete: 'The Big Job is done — the house and garage are yours!',
    needPrev: 'Finish the previous mission first.',
    notEnoughCoins: 'Not enough coins.',
    alreadyOwned: 'You already own this.',
    bought: 'Bought!',
    chooseCharacter: 'Choose your character',
    arslan: 'Arslan',
    sara: 'Sara',
    storyTitle: 'THE STORY',
    storyContinue: 'CONTINUE',
    storyLines: [
      'Arslan is new in Grand City.',
      'He needs money for his family — and a house of their own.',
      'A friend gives him jobs: deliveries, taxi, the store, a street race.',
      'Then Sara joins as his partner — and the Big Job can earn them the house and the garage.',
    ],
  },
  ur: {
    gameTitle: 'GRAND CITY CHASE',
    tagline: 'شہر میں نیا۔ ایک وقت میں ایک کام۔ گھر کمائیں۔',
    loading: 'لوڈ ہو رہا ہے...',
    play: '▶ آف لائن کھیلو',
    onlineSoon: 'آن لائن — جلد آ رہا ہے',
    continue: 'جاری رکھیں',
    missions: 'مشن',
    settings: 'سیٹنگز',
    howToPlay: 'کھیلنے کا طریقہ',
    language: 'زبان',
    languageName: 'اردو',
    graphics: 'گرافکس',
    sound: 'آواز',
    on: 'آن',
    off: 'بند',
    music: 'موسیقی',
    effects: 'اثرات',
    controls: 'کنٹرول',
    aimAssist: 'نشانہ مدد',
    autoAccel: 'خودکار رفتار',
    sensitivity: 'دیکھنے کی حساسیت',
    steerSensitivity: 'اسٹیئرنگ حساسیت',
    cameraDistance: 'کیمرہ فاصلہ',
    vibration: 'وائبریشن',
    showFps: 'FPS دکھائیں',
    minimapSize: 'نقشے کا سائز',
    sizeSmall: 'چھوٹا',
    sizeMedium: 'درمیانہ',
    sizeLarge: 'بڑا',
    resetProgress: 'پیشرفت ختم کریں',
    resetConfirm: 'کیا آپ ساری پیشرفت مٹا کر دوبارہ شروع کرنا چاہتے ہیں؟ یہ واپس نہیں ہو سکے گا۔',
    saved: 'محفوظ \u2713',
    back: 'واپس',
    start: 'مشن شروع کریں',
    locked: 'بند ہے',
    complete: 'مکمل',
    reward: 'انعام',
    stars: 'ستارے',
    coins: 'سکے',
    yourCoins: 'آپ کے سکے',
    shop: 'دکان',
    missionBrief: 'مشن کی تفصیل',
    timeLeft: 'باقی وقت',
    objective: 'مقصد',
    failed: 'مشن ناکام',
    timeUp: 'وقت ختم!',
    spotted: 'گارڈ نے دیکھ لیا!',
    getInCar: 'پہلے گاڑی میں بیٹھیں!',
    howToTitle: 'کھیلنے کا طریقہ',
    howToBody: [
      'آپ ارسلان ہیں، گرینڈ سٹی میں نئے آئے ہیں۔ کام کریں، سکے کمائیں، اور اپنے خاندان کے لیے گھر بچائیں۔',
      'WASD / تیر والے بٹن یا ٹچ جوائسٹک سے چلیں۔ دیکھنے کے لیے ماؤس گھسیٹیں (یا اسکرین کا دایاں حصہ)۔',
      'SHIFT — دوڑیں۔ SPACE — چھلانگ۔ E — گاڑی میں بیٹھیں / باہر نکلیں۔ W/S سے گاڑی چلائیں، A/D سے موڑیں۔',
      'نقشے اور دنیا میں پیلے نشان کی طرف جائیں — وہی آپ کا مشن ہے۔',
      'مشن جلدی مکمل کریں تو زیادہ ستارے ملیں گے: 3 ستاروں پر 50٪ اضافی سکے، 2 ستاروں پر 25٪۔',
      'گارڈ دکانوں پر نظر رکھتے ہیں۔ اگر وہ آپ کو دیکھ لیں تو بھاگ جائیں یا چھپ جائیں — کسی کو نقصان نہ پہنچائیں۔',
      'ہتھیار صرف ڈرانے یا بے ہوش کرنے کے لیے ہیں۔ کوئی قتل نہیں، کوئی خون نہیں — کبھی نہیں۔',
      'صرف بڑوں کے لیے (18+)۔ آپ کی ترقی اسی ڈیوائس پر خود بخود محفوظ ہوتی ہے۔ کوئی سائن ان نہیں۔',
    ],
    controlsTitle: 'کنٹرولز',
    controls: [
      'WASD / تیر — چلنا اور گاڑی چلانا',
      'ماؤس گھسیٹیں / دایاں حصہ — دیکھنا',
      'SHIFT — دوڑنا',
      'SPACE — چھلانگ',
      'E — گاڑی میں بیٹھنا / باہر نکلنا',
    ],
    missionComplete: 'مشن مکمل!',
    missionFailed: 'مشن ناکام — دوبارہ کوشش کریں!',
    bigJobComplete: 'بڑا کام ہو گیا — گھر اور گیراج آپ کے ہیں!',
    needPrev: 'پہلے پچھلا مشن مکمل کریں۔',
    notEnoughCoins: 'سکے کم ہیں۔',
    alreadyOwned: 'یہ آپ کے پاس پہلے سے ہے۔',
    bought: 'خرید لیا!',
    chooseCharacter: 'اپنا کردار چنیں',
    arslan: 'ارسلان',
    sara: 'سارہ',
    storyTitle: 'کہانی',
    storyContinue: 'جاری رکھیں',
    storyLines: [
      'ارسلان گرینڈ سٹی میں نیا آیا ہے۔',
      'اسے اپنے خاندان کے لیے پیسے چاہییں — اور اپنا گھر۔',
      'ایک دوست اسے کام دیتا ہے: ڈیلیوری، ٹیکسی، دکان، اسٹریٹ ریس۔',
      'پھر سارہ اس کی ساتھی بن جاتی ہے — اور بڑا کام انہیں گھر اور گیراج دلا سکتا ہے۔',
    ],
  },
};

let currentLanguage = 'en';
export function setLanguage(lang) {
  currentLanguage = (lang === 'ur') ? 'ur' : 'en';
  return currentLanguage;
}
export function getLanguage() { return currentLanguage; }
export function t(key) {
  const table = STRINGS[currentLanguage] || STRINGS.en;
  return (key in table) ? table[key] : (STRINGS.en[key] || key);
}

// ---------------------------------------------------------------------------
// LOCATIONS — unlock with missions (plan §5)
// Downtown start; Bazaar after M1; Beach after M2; Mall after M3;
// Village after M4.
// ---------------------------------------------------------------------------
export const LOCATIONS = [
  { id: 'downtown', name: 'Downtown', nameUr: 'ڈاؤن ٹاؤن', unlockAfter: null },
  { id: 'bazaar', name: 'Bazaar', nameUr: 'بازار', unlockAfter: 'mission-1' },
  { id: 'beach', name: 'Beach', nameUr: 'ساحل', unlockAfter: 'mission-2' },
  { id: 'mall', name: 'Shopping Mall', nameUr: 'شاپنگ مال', unlockAfter: 'mission-3' },
  { id: 'village', name: 'Village', nameUr: 'گاؤں', unlockAfter: 'mission-4' },
];

export function getUnlockedLocations(missionsDone) {
  const done = new Set(Array.isArray(missionsDone) ? missionsDone : []);
  return LOCATIONS
    .filter((loc) => !loc.unlockAfter || done.has(loc.unlockAfter))
    .map((loc) => loc.id);
}

// Special abilities (plan §19): Arslan driving focus after M2,
// Sara police stars fade faster after M3.
export function getUnlockedAbilities(missionsDone, character) {
  const done = new Set(Array.isArray(missionsDone) ? missionsDone : []);
  const out = [];
  if (character === 'arslan' && done.has('mission-2')) out.push('driving-focus');
  if (character === 'sara' && done.has('mission-3')) out.push('stars-fade-fast');
  return out;
}

// ---------------------------------------------------------------------------
// MISSIONS — the 5 missions, unlock one by one (plan §6).
// timer: 'short' = 3–5 min, 'medium' = 10 min, 'big' = 20–30 min.
// Targets are fallback Vector3 positions; the world module overrides
// them via world.markers / world.districts (see resolveTarget).
// Each mission object carries start() / update() / complete() / fail().
// ---------------------------------------------------------------------------
function missionStart(mission, runtime) {
  runtime.phaseIndex = 0;
  runtime.timeLeft = mission.timerSeconds;
  runtime.timeTaken = 0;
  runtime.status = 'active';
  runtime.hint = null;
  const phase = mission.phases[0];
  runtime.target = resolveTarget(mission, phase, runtime.world);
  runtime.targetLabel = phase ? phase.label : '';
  showMarker(runtime.world, runtime.target, { missionId: mission.id, phase: 0 });
  return runtime;
}

function missionAdvance(mission, runtime, gameState) {
  runtime.phaseIndex += 1;
  if (runtime.phaseIndex >= mission.phases.length) return true; // all phases done
  const phase = mission.phases[runtime.phaseIndex];
  runtime.target = resolveTarget(mission, phase, runtime.world);
  runtime.targetLabel = phase.label;
  showMarker(runtime.world, runtime.target, { missionId: mission.id, phase: runtime.phaseIndex });
  if (gameState && typeof gameState.onObjective === 'function') {
    gameState.onObjective(phase.label);
  }
  return false;
}

function missionUpdate(mission, dt, gameState, runtime) {
  if (!runtime || runtime.status !== 'active') return { status: runtime ? runtime.status : 'idle' };
  runtime.timeTaken += dt;
  runtime.timeLeft -= dt;
  if (runtime.timeLeft <= 0) {
    return missionFail(mission, runtime, 'time-up');
  }
  const phase = mission.phases[runtime.phaseIndex];
  const playerPos = getPlayerPos(gameState);
  const inCar = !!(gameState && gameState.inCar);
  runtime.hint = null;

  // --- Mission-specific rules -------------------------------------------
  if (mission.id === 'mission-3') {
    // Store Run: count items the engine reports, count guard spots.
    const collected = (gameState && typeof gameState.itemsCollected === 'number')
      ? gameState.itemsCollected : (runtime.collected || 0);
    runtime.collected = collected;
    if (gameState && gameState.spotted && !runtime._spottedLatched) {
      runtime._spottedLatched = true;
      runtime.spottedCount = (runtime.spottedCount || 0) + 1;
      runtime.hint = t('spotted');
      if (typeof gameState.onEvent === 'function') {
        gameState.onEvent({ type: 'spotted', count: runtime.spottedCount, missionId: mission.id });
      }
    } else if (gameState && !gameState.spotted) {
      runtime._spottedLatched = false;
    }
    if (runtime.spottedCount >= 3) return missionFail(mission, runtime, 'spotted');
    if (runtime.collected >= 3) return missionComplete(mission, runtime, gameState);
    // Still allow walking to the shop marker as the visible target.
  } else if (mission.id === 'mission-2' || mission.id === 'mission-4' || mission.id === 'mission-5') {
    // Driving legs: the target only counts while in a car.
    if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
      if (!inCar && phase.requiresCar) {
        runtime.hint = t('getInCar');
      } else if (missionAdvance(mission, runtime, gameState)) {
        return missionComplete(mission, runtime, gameState);
      }
    }
    // Taxi Rush: passenger waits at phase 0 (on foot is fine); the
    // drive to the Bazaar (phase 1) requires the car — handled above.
    // Street Race / Big Job escape: all phases require the car.
  } else {
    // Mission 1 — First Delivery: reach the marker (on foot or driving).
    if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
      if (missionAdvance(mission, runtime, gameState)) {
        return missionComplete(mission, runtime, gameState);
      }
    }
  }

  return {
    status: 'active',
    missionId: mission.id,
    phaseIndex: runtime.phaseIndex,
    phaseLabel: phase.label,
    timeLeft: runtime.timeLeft,
    timeTaken: runtime.timeTaken,
    target: runtime.target,
    hint: runtime.hint,
    collected: runtime.collected || 0,
    spottedCount: runtime.spottedCount || 0,
  };
}

function missionComplete(mission, runtime, gameState) {
  runtime.status = 'complete';
  const stars = rateStars(mission.id, runtime.timeTaken);
  const bonus = getStarBonus(mission.id, stars);
  const total = mission.reward + bonus;
  clearMarker(runtime.world);
  const result = {
    status: 'complete',
    missionId: mission.id,
    stars,
    reward: mission.reward,
    bonus,
    totalCoins: total,
    timeTaken: runtime.timeTaken,
  };
  if (gameState && typeof gameState.onEvent === 'function') {
    gameState.onEvent({ type: 'mission-complete', ...result });
  }
  return result;
}

function missionFail(mission, runtime, reason) {
  runtime.status = 'failed';
  runtime.failReason = reason || 'failed';
  clearMarker(runtime.world);
  return { status: 'failed', missionId: mission.id, reason: runtime.failReason, timeTaken: runtime.timeTaken };
}

export const MISSIONS = [
  {
    id: 'mission-1',
    name: 'First Delivery',
    nameUr: 'پہلی ڈیلیوری',
    reward: 500,
    timer: 'short',
    timerSeconds: 300, // 5 min
    location: 'downtown',
    unlockAfter: null,
    description: 'Arslan\'s friend gives him his first job: deliver a package to a marked point in Downtown. Walk or drive there — fast delivery earns more stars.',
    descriptionUr: 'ارسلان کے دوست نے اسے پہلا کام دیا: ڈاؤن ٹاؤن میں نشان زدہ جگہ پر پارسل پہنچائیں۔ پیدل یا گاڑی سے جائیں — جلدی پہنچنے پر زیادہ ستارے ملیں گے۔',
    objective: 'Deliver the package to the marked point in Downtown.',
    objectiveUr: 'ڈاؤن ٹاؤن میں نشان زدہ جگہ پر پارسل پہنچائیں۔',
    phases: [
      { id: 'deliver', label: 'Deliver the package — Downtown', location: 'downtown', markerKey: 'm1-deliver', target: new Vector3(3, 0, -50), radius: 4 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-2',
    name: 'Taxi Rush',
    nameUr: 'ٹیکسی رش',
    reward: 300,
    timer: 'short',
    timerSeconds: 240, // 4 min
    location: 'bazaar',
    unlockAfter: 'mission-1',
    description: 'Pick up a passenger waiting in Downtown, then drive them to the Bazaar before the timer runs out. The drop-off only counts while you are in the car.',
    descriptionUr: 'ڈاؤن ٹاؤن میں انتظار کرتے مسافر کو اٹھائیں، پھر وقت ختم ہونے سے پہلے انہیں بازار پہنچائیں۔ مسافر تبھی پہنچے گا جب آپ گاڑی میں ہوں گے۔',
    objective: 'Pick up the passenger, then drive them to the Bazaar.',
    objectiveUr: 'مسافر کو اٹھائیں، پھر انہیں بازار لے جائیں۔',
    phases: [
      { id: 'pickup', label: 'Pick up the passenger — Downtown', location: 'downtown', markerKey: 'm2-pickup', target: new Vector3(-3, 0, 30), radius: 4 },
      { id: 'dropoff', label: 'Drive the passenger to the Bazaar', location: 'bazaar', target: new Vector3(45, 0, 10), radius: 5, requiresCar: true },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-3',
    name: 'Store Run',
    nameUr: 'اسٹور رن',
    reward: 400,
    timer: 'medium',
    timerSeconds: 600, // 10 min
    location: 'mall',
    unlockAfter: 'mission-2',
    description: 'Collect 3 items from the shops. Guards are watching — if they spot you 3 times the job fails. Run away or hide; never hurt anyone.',
    descriptionUr: 'دکانوں سے 3 چیزیں لیں۔ گارڈ نظر رکھ رہے ہیں — اگر انہوں نے آپ کو 3 بار دیکھ لیا تو کام ناکام ہو جائے گا۔ بھاگ جائیں یا چھپ جائیں؛ کسی کو نقصان نہ پہنچائیں۔',
    objective: 'Collect 3 shop items. Avoid being spotted by guards (3 spots = fail).',
    objectiveUr: 'دکانوں سے 3 چیزیں لیں۔ گارڈ سے بچیں (3 بار دیکھے جانا = ناکامی)۔',
    phases: [
      { id: 'collect', label: 'Collect 3 items from the shops', location: 'mall', target: new Vector3(-45, 0, -10), radius: 6 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-4',
    name: 'Street Race',
    nameUr: 'اسٹریٹ ریس',
    reward: 800,
    timer: 'short',
    timerSeconds: 300, // 5 min
    location: 'downtown',
    unlockAfter: 'mission-3',
    description: 'Race to the checkpoints around the city, in order, in your car. Hit every checkpoint before the timer runs out.',
    descriptionUr: 'گاڑی میں شہر کے چیک پوائنٹس تک ترتیب سے دوڑیں۔ وقت ختم ہونے سے پہلے ہر چیک پوائنٹ پار کریں۔',
    objective: 'Race through all checkpoints in order — in your car.',
    objectiveUr: 'تمام چیک پوائنٹس ترتیب سے پار کریں — گاڑی میں۔',
    phases: [
      { id: 'cp1', label: 'Checkpoint 1 — Downtown', location: 'downtown', markerKey: 'm4-cp1', target: new Vector3(0, 0, -55), radius: 5, requiresCar: true },
      { id: 'cp2', label: 'Checkpoint 2 — North End', location: 'downtown', markerKey: 'm4-cp2', target: new Vector3(0, 0, 55), radius: 5, requiresCar: true },
      { id: 'cp3', label: 'Checkpoint 3 — Bazaar Road', location: 'bazaar', target: new Vector3(45, 0, -20), radius: 5, requiresCar: true },
      { id: 'cp4', label: 'Checkpoint 4 — Finish, Downtown', location: 'downtown', markerKey: 'm4-cp4', target: new Vector3(0, 0, 0), radius: 5, requiresCar: true },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-5',
    name: 'The Big Job',
    nameUr: 'بڑا کام',
    reward: 5000,
    timer: 'big',
    timerSeconds: 1500, // 25 min
    location: 'village',
    unlockAfter: 'mission-4',
    description: 'The heist-style final job. Plan with your friend, prep the gear, do the job — then escape the police and reach the safehouse in the Village. Sara is your partner now. Finish this and the house + garage are yours.',
    descriptionUr: 'آخری بڑا کام۔ دوست کے ساتھ منصوبہ بنائیں، سامان تیار کریں، کام کریں — پھر پولیس سے بچ کر گاؤں کے محفوظ گھر پہنچیں۔ سارہ اب آپ کی ساتھی ہے۔ یہ مکمل کریں اور گھر + گیراج آپ کے ہیں۔',
    objective: 'Plan → prep → job → escape the police to the Village safehouse.',
    objectiveUr: 'منصوبہ → تیاری → کام → پولیس سے بچ کر گاؤں کے محفوظ گھر پہنچیں۔',
    phases: [
      { id: 'plan', label: 'Plan: meet your friend — Downtown', location: 'downtown', markerKey: 'm5-plan', target: new Vector3(-3, 0, -30), radius: 4 },
      { id: 'prep', label: 'Prep: collect the gear — Mall', location: 'mall', target: new Vector3(-45, 0, 10), radius: 5 },
      { id: 'job', label: 'Job: the bank — Downtown', location: 'downtown', markerKey: 'm5-job', target: new Vector3(4, 0, 40), radius: 5 },
      { id: 'escape', label: 'Escape: reach the safehouse — Village', location: 'village', target: new Vector3(-60, 0, 45), radius: 6, requiresCar: true },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
];

export function getMission(id) {
  return MISSIONS.find((m) => m.id === id) || null;
}

// ---------------------------------------------------------------------------
// Stars — 1–3 per mission by completion time (plan §18).
// Faster = more stars = more coins: 3 stars +50%, 2 stars +25%, 1 star +0.
// ---------------------------------------------------------------------------
export function rateStars(missionId, timeTaken) {
  const mission = typeof missionId === 'string' ? getMission(missionId) : missionId;
  if (!mission || !mission.timerSeconds) return 1;
  const frac = timeTaken / mission.timerSeconds;
  if (frac <= 0.4) return 3;
  if (frac <= 0.7) return 2;
  return 1;
}

export function getStarBonus(missionId, stars) {
  const mission = typeof missionId === 'string' ? getMission(missionId) : missionId;
  if (!mission) return 0;
  if (stars >= 3) return Math.round(mission.reward * 0.5);
  if (stars === 2) return Math.round(mission.reward * 0.25);
  return 0;
}

// ---------------------------------------------------------------------------
// SHOP + buyItem (plan §18)
// ---------------------------------------------------------------------------
export const SHOP_ITEMS = [
  { id: 'water-blaster', name: 'Water Blaster', nameUr: 'واٹر بلاسٹر', price: 150, description: 'Scare + knock out (bayhosh) only. No killing, no blood.', descriptionUr: 'صرف ڈرانے یا بے ہوش کرنے کے لیے۔ کوئی قتل نہیں، کوئی خون نہیں۔' },
  { id: 'faster-car', name: 'Faster Car', nameUr: 'تیز گاڑی', price: 800, description: 'A faster car with better handling. Bought with coins.', descriptionUr: 'بہتر ہینڈلنگ والی تیز گاڑی۔ سکوں سے خریدیں۔' },
  { id: 'body-armour', name: 'Body Armour', nameUr: 'باڈی آرمر', price: 400, description: 'Takes hits for you — you lose less health.', descriptionUr: 'آپ کی جگہ ضرب سہتا ہے — صحت کم گھٹتی ہے۔' },
  { id: 'new-outfit', name: 'New Outfit', nameUr: 'نیا لباس', price: 300, kind: 'outfit', outfitColor: 0xffd27a, description: 'A fresh outfit for Arslan / Sara.', descriptionUr: 'ارسلان / سارہ کے لیے نیا لباس۔' },
  // ROUND 5 (Worker E) — 3 MORE OUTFITS in the clothes shop. Ownership
  // follows the round-3 fix EXACTLY: buyItem() adds the id to
  // state.ownedItems ONLY on purchase — cycling weapons/items never
  // touches ownedItems, so cycling can never "own" an outfit for free.
  // kind: 'outfit' + outfitColor tell the coordinator (index.html)
  // which colour to apply with player.setOutfit() on purchase; the
  // coordinator wiring is: in the renderShop buy handler, treat
  // `res.item.kind === 'outfit'` like the existing 'new-outfit' case
  // (outfitOwned = true; player.setOutfit(res.item.outfitColor)).
  { id: 'outfit-blue-jacket', name: 'Blue Jacket', nameUr: 'نیلی جیکٹ', price: 250, kind: 'outfit', outfitColor: 0x2f6fd0, description: 'A smart blue jacket outfit for Arslan / Sara.', descriptionUr: 'ارسلان / سارہ کے لیے نیلی جیکٹ والا لباس۔' },
  { id: 'outfit-sportswear', name: 'Sportswear', nameUr: 'کھیلوں کا لباس', price: 350, kind: 'outfit', outfitColor: 0x21e04c, description: 'Sportswear outfit for Arslan / Sara — ready to run.', descriptionUr: 'ارسلان / سارہ کے لیے کھیلوں کا لباس — دوڑنے کے لیے تیار۔' },
  { id: 'outfit-traditional', name: 'Traditional Outfit', nameUr: 'روایتی لباس', price: 400, kind: 'outfit', outfitColor: 0xefe3c8, description: 'A traditional outfit for Arslan / Sara.', descriptionUr: 'ارسلان / سارہ کے لیے روایتی لباس۔' },
];

export function buyItem(itemId, state) {
  const item = SHOP_ITEMS.find((s) => s.id === itemId);
  if (!item) return { ok: false, reason: 'not-found', itemId };
  const owned = Array.isArray(state && state.ownedItems) ? state.ownedItems : [];
  if (owned.includes(itemId)) {
    return { ok: false, reason: 'already-owned', item, coins: state ? state.coins || 0 : 0, ownedItems: owned.slice() };
  }
  const coins = (state && typeof state.coins === 'number') ? state.coins : 0;
  if (coins < item.price) {
    return { ok: false, reason: 'not-enough-coins', item, coins, ownedItems: owned.slice() };
  }
  const nextCoins = coins - item.price;
  const nextOwned = owned.concat(itemId);
  if (state) {
    state.coins = nextCoins;
    state.ownedItems = nextOwned;
  }
  return { ok: true, reason: 'bought', item, coins: nextCoins, ownedItems: nextOwned };
}

// ---------------------------------------------------------------------------
// STREET SHOPS (round 5, Worker E) — the 4 enterable street shops.
// Each shop sells ONE consumable item (buy it inside the shop; the
// coordinator opens the street-shop UI when the player is in the
// shop's interior zone — see streetShops in city-buildings.js).
// What each item DOES (exact, no hidden effects):
//   bread 20 coins — eat it: health +15 (clamped at 100).
//   medicine 30 coins — take it: health +25 (clamped at 100).
//   juice 15 coins — drink it: health +10 (clamped at 100).
//   phone credit 50 coins — fun item only: phoneCredit +50 (shown on
//     the phone; no health, no gameplay power). Repeatable — it is a
//     consumable, so it is NOT added to ownedItems and can be bought
//     again. The other three are consumables too (eaten/drunk at once).
// ---------------------------------------------------------------------------
export const STREET_SHOPS = [
  { id: 'bakery', name: 'Bakery', nameUr: 'بیکری', itemId: 'bread', x: 10.5, z: 72 },
  { id: 'pharmacy', name: 'Pharmacy', nameUr: 'فارمیسی', itemId: 'medicine', x: -10.5, z: -88 },
  { id: 'mobile-shop', name: 'Mobile Shop', nameUr: 'موبائل شاپ', itemId: 'phone-credit', x: 10.5, z: -72 },
  { id: 'juice-bar', name: 'Juice Bar', nameUr: 'جوس بار', itemId: 'juice', x: 10.5, z: 87 },
];

export const STREET_SHOP_ITEMS = [
  { id: 'bread', shopId: 'bakery', name: 'Fresh Bread', nameUr: 'تازہ روٹی', price: 20, health: 15, description: 'Fresh bread. Restores 15 health.', descriptionUr: 'تازہ روٹی۔ صحت 15 بحال کرتی ہے۔' },
  { id: 'medicine', shopId: 'pharmacy', name: 'Medicine', nameUr: 'دوا', price: 30, health: 25, description: 'Medicine. Restores 25 health.', descriptionUr: 'دوا۔ صحت 25 بحال کرتی ہے۔' },
  { id: 'phone-credit', shopId: 'mobile-shop', name: 'Phone Credit', nameUr: 'فون کریڈٹ', price: 50, credit: 50, description: 'Top up 50 phone credit. Just for fun — your phone shows +50 credit.', descriptionUr: 'فون کریڈٹ 50 بڑھائیں۔ صرف مزے کے لیے — فون پر +50 کریڈٹ نظر آئے گا۔' },
  { id: 'juice', shopId: 'juice-bar', name: 'Fresh Juice', nameUr: 'تازہ جوس', price: 15, health: 10, description: 'Fresh juice. Restores 10 health.', descriptionUr: 'تازہ جوس۔ صحت 10 بحال کرتی ہے۔' },
];

/**
 * Buy a street-shop consumable. Pure data logic, like buyItem().
 * @param {string} itemId — 'bread' | 'medicine' | 'phone-credit' | 'juice'
 * @param {Object} state — { coins, health, phoneCredit } (mutated on success)
 * @returns {{ok:true, item, coins, health, healthRestored, phoneCredit, toast, toastUr} |
 *           {ok:false, reason, item?, coins, health, phoneCredit}}
 */
export function buyStreetItem(itemId, state) {
  const item = STREET_SHOP_ITEMS.find((s) => s.id === itemId);
  const coins0 = (state && typeof state.coins === 'number') ? state.coins : 0;
  const health0 = (state && typeof state.health === 'number') ? state.health : 100;
  const credit0 = (state && typeof state.phoneCredit === 'number') ? state.phoneCredit : 0;
  if (!item) {
    return { ok: false, reason: 'not-found', itemId, coins: coins0, health: health0, phoneCredit: credit0 };
  }
  if (coins0 < item.price) {
    return { ok: false, reason: 'not-enough-coins', item, coins: coins0, health: health0, phoneCredit: credit0 };
  }
  const nextCoins = coins0 - item.price;
  const healthRestored = item.health ? Math.min(item.health, 100 - health0) : 0;
  const nextHealth = item.health ? Math.min(100, health0 + item.health) : health0;
  const nextCredit = item.credit ? credit0 + item.credit : credit0;
  if (state) {
    state.coins = nextCoins;
    state.health = nextHealth;
    if (item.credit) state.phoneCredit = nextCredit;
  }
  const toast = item.health
    ? `Bought: ${item.name}! +${healthRestored} health`
    : `Bought: ${item.name}! +${item.credit} phone credit`;
  const toastUr = item.health
    ? `خرید لیا: ${item.nameUr}! صحت +${healthRestored}`
    : `خرید لیا: ${item.nameUr}! فون کریڈٹ +${item.credit}`;
  return {
    ok: true, reason: 'bought', item, coins: nextCoins,
    health: nextHealth, healthRestored, phoneCredit: nextCredit, toast, toastUr,
  };
}

// ---------------------------------------------------------------------------
// SAVE / LOAD — localStorage key 'gcc_save_v1' (plan §25: auto-save ON,
// no sign-in ever). Safe when localStorage is unavailable (Node / tests):
// falls back to an in-memory copy and returns null on load.
// ---------------------------------------------------------------------------
let memorySave = null;

export function defaultSave(character) {
  return {
    version: 1,
    character: character === 'sara' ? 'sara' : 'arslan',
    coins: 0,
    missionsDone: [],
    stars: {},
    unlockedLocations: ['downtown'],
    ownedItems: [],
    playerPosition: { x: 0, y: 0, z: -8 },
    language: currentLanguage,
    settings: { quality: 'auto', muted: false, musicVol: 50, sfxVol: 50, aimAssist: true, autoAccel: false, sensitivity: 1, steerSensitivity: 1, cameraDistance: 1, vibration: true, musicOn: true, sfxOn: true, showFps: true, minimapSize: 'medium' },
    health: 100,
    phoneCredit: 0, // ROUND 5: mobile-shop top-ups (fun only, no gameplay power)
    savedAt: new Date().toISOString(),
  };
}

function normalizeSave(raw) {
  const base = defaultSave(raw && raw.character);
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    character: raw.character === 'sara' ? 'sara' : 'arslan',
    coins: typeof raw.coins === 'number' ? Math.max(0, Math.floor(raw.coins)) : 0,
    missionsDone: Array.isArray(raw.missionsDone)
      ? raw.missionsDone.filter((id) => !!getMission(id)) : [],
    stars: (raw.stars && typeof raw.stars === 'object') ? raw.stars : {},
    unlockedLocations: getUnlockedLocations(
      Array.isArray(raw.missionsDone) ? raw.missionsDone : []),
    ownedItems: Array.isArray(raw.ownedItems) ? raw.ownedItems.slice() : [],
    playerPosition: (raw.playerPosition && typeof raw.playerPosition === 'object')
      ? {
          x: Number(raw.playerPosition.x) || 0,
          y: Number(raw.playerPosition.y) || 0,
          z: Number(raw.playerPosition.z) || -8,
        }
      : { x: 0, y: 0, z: -8 },
    language: raw.language === 'ur' ? 'ur' : 'en',
    settings: (raw.settings && typeof raw.settings === 'object') ? {
      quality: ['auto', 'low', 'medium', 'high'].includes(raw.settings.quality) ? raw.settings.quality : 'auto',
      muted: !!raw.settings.muted,
      musicVol: typeof raw.settings.musicVol === 'number' ? Math.max(0, Math.min(100, raw.settings.musicVol)) : 50,
      sfxVol: typeof raw.settings.sfxVol === 'number' ? Math.max(0, Math.min(100, raw.settings.sfxVol)) : 50,
      aimAssist: raw.settings.aimAssist !== false,
      autoAccel: !!raw.settings.autoAccel,
      sensitivity: typeof raw.settings.sensitivity === 'number' ? Math.max(0.5, Math.min(2, raw.settings.sensitivity)) : 1,
      steerSensitivity: typeof raw.settings.steerSensitivity === 'number' ? Math.max(0.5, Math.min(2, raw.settings.steerSensitivity)) : 1,
      cameraDistance: typeof raw.settings.cameraDistance === 'number' ? Math.max(0.7, Math.min(1.4, raw.settings.cameraDistance)) : 1,
      vibration: raw.settings.vibration !== false,
      musicOn: raw.settings.musicOn !== false,
      sfxOn: raw.settings.sfxOn !== false,
      showFps: raw.settings.showFps !== false,
      minimapSize: ['small', 'medium', 'large'].includes(raw.settings.minimapSize) ? raw.settings.minimapSize : 'medium',
    } : { quality: 'auto', muted: false, musicVol: 50, sfxVol: 50, aimAssist: true, autoAccel: false, sensitivity: 1 },
    health: typeof raw.health === 'number' ? clamp(raw.health, 0, 100) : 100,
    phoneCredit: typeof raw.phoneCredit === 'number' ? Math.max(0, Math.floor(raw.phoneCredit)) : 0,
    savedAt: raw.savedAt || new Date().toISOString(),
  };
}

export function saveGame(state) {
  const save = normalizeSave(state || {});
  save.savedAt = new Date().toISOString();
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      // MOBILE FIRST (item 8): keep a backup of the previous save, so a
      // bad write never wipes the player's progress.
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) { try { localStorage.setItem(SAVE_KEY + '_backup', prev); } catch (e) {} }
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } else {
      memorySave = save;
    }
  } catch (e) {
    memorySave = save; // storage full / blocked — keep the in-memory copy
  }
  return save;
}

export function loadGame() {
  let raw = null;
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      raw = localStorage.getItem(SAVE_KEY);
    }
  } catch (e) { raw = null; }
  if (!raw && memorySave) return normalizeSave(memorySave);
  if (!raw) return null;
  try {
    return normalizeSave(JSON.parse(raw));
  } catch (e) {
    return null; // corrupt save — do not crash the game
  }
}

export function resetSave() {
  try {
    if (typeof localStorage !== 'undefined' && localStorage) localStorage.removeItem(SAVE_KEY);
  } catch (e) { /* ignore */ }
  memorySave = null;
  return true;
}

// ---------------------------------------------------------------------------
// HUD — writes into the Test 1 index.html element ids where they exist.
// Safe to call when an element is missing (returns false only when
// there is no document at all). Minimap: this module does NOT redraw
// the canvas (the engine owns it); it hands the engine the mission
// target via state.onMinimap / canvas dataset for the yellow marker.
// ---------------------------------------------------------------------------
export function updateHUD(state) {
  if (typeof document === 'undefined' || !state) return false;
  const $ = (id) => document.getElementById(id);

  const health = typeof state.health === 'number' ? state.health : 100;
  const maxHealth = typeof state.maxHealth === 'number' ? state.maxHealth : 100;
  const healthText = $('healthText') || $('hp');
  if (healthText) healthText.textContent = Math.round(health) + '/' + Math.round(maxHealth);
  const healthFill = $('healthFill');
  if (healthFill) healthFill.style.width = clamp((health / maxHealth) * 100, 0, 100) + '%';

  const coins = typeof state.coins === 'number' ? state.coins
    : (typeof state.money === 'number' ? state.money : 0);
  const moneyPanel = $('moneyPanel') || $('money');
  if (moneyPanel) moneyPanel.textContent = '$' + Math.floor(coins).toLocaleString('en-US');

  const wanted = typeof state.wanted === 'number' ? clamp(Math.round(state.wanted), 0, 5) : 0;
  const wantedPanel = $('wantedPanel') || $('wanted');
  if (wantedPanel) {
    const title = wantedPanel.querySelector('.wTitle');
    if (title) title.textContent = 'WANTED ' + wanted;
    const starsEl = wantedPanel.querySelector('.stars');
    if (starsEl) {
      let html = '';
      for (let i = 0; i < 5; i++) {
        html += i < wanted ? '<span>★</span>' : '<span class="off">★</span>';
      }
      starsEl.innerHTML = html;
    } else {
      wantedPanel.textContent = 'WANTED ' + wanted;
    }
  }

  const missionText = $('missionText') || $('mission');
  if (missionText) {
    let text = state.missionText || state.objective || '';
    if (typeof state.timeLeft === 'number' && state.timeLeft > 0) {
      text += '  •  ' + formatTime(state.timeLeft);
    }
    if (text) missionText.textContent = text;
  }

  const speedNum = $('speedNum');
  if (speedNum && typeof state.speedKmh === 'number') {
    speedNum.textContent = String(Math.round(Math.abs(state.speedKmh)));
  }

  // Minimap hook: hand the yellow mission target to the engine's
  // minimap drawer; never draw over the engine canvas ourselves.
  const target = state.missionTarget || null;
  if (typeof state.onMinimap === 'function') state.onMinimap(target, state);
  const minimap = $('minimap');
  if (minimap && target) {
    minimap.dataset.targetX = String(target.x || 0);
    minimap.dataset.targetZ = String(target.z || 0);
  }
  return true;
}

// ---------------------------------------------------------------------------
// SCREENS — DOM overlays in the Test 1 HUD style: dark translucent
// panels, gold (#ffd27a) accents. Each takes a container element and
// returns a destroy() that clears it.
// ---------------------------------------------------------------------------
const GCC_STYLE_ID = 'gcc-screens-style';
function ensureScreenStyle() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(GCC_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = GCC_STYLE_ID;
  style.textContent = [
    '.gcc-screen{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;background:radial-gradient(ellipse at 50% 30%,#141a33 0%,#05060f 70%);color:#fff;font-family:Arial,Helvetica,sans-serif;padding:16px;box-sizing:border-box;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain}',
    '.gcc-logo{font-size:clamp(30px,6vw,58px);font-weight:bold;letter-spacing:4px;color:#ffd27a;text-shadow:0 0 22px rgba(255,210,122,.55),0 2px 8px rgba(0,0,0,.9)}',
    '.gcc-tag{margin-top:10px;font-size:clamp(13px,2vw,17px);color:#cdd6e4}',
    '.gcc-tag-ur{margin-top:6px;font-size:clamp(14px,2vw,18px);color:#9fb3c8}',
    '.gcc-bar{width:min(320px,70vw);height:10px;margin-top:26px;background:rgba(255,255,255,.15);border-radius:5px;overflow:hidden}',
    '.gcc-bar>div{height:100%;width:0%;background:linear-gradient(90deg,#ffd27a,#ff9d00);border-radius:5px;transition:width .2s}',
    '.gcc-loading{margin-top:12px;font-size:14px;letter-spacing:3px;color:#ffd27a}',
    '.gcc-panel{background:rgba(8,8,16,.72);border:1px solid rgba(255,210,122,.45);border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.6);padding:22px 26px;max-width:min(560px,92vw);width:100%;box-sizing:border-box}',
    '.gcc-btn{display:block;width:100%;margin:8px 0;padding:13px 18px;border-radius:14px;border:1px solid rgba(255,210,122,.5);background:rgba(8,8,16,.66);color:#fff;font-size:18px;font-weight:bold;letter-spacing:2px;cursor:pointer;font-family:Arial,Helvetica,sans-serif;box-shadow:0 0 0 2px rgba(8,8,16,.9),0 0 0 3px rgba(255,210,122,.35),0 4px 16px rgba(0,0,0,.5)}', // ROUND 4 (owner: UI frames) — framed gold border on every menu button
    '.gcc-btn:hover,.gcc-btn:active{background:rgba(255,210,122,.35)}',
    '.gcc-btn:disabled{opacity:.4;cursor:default}',
    '.gcc-btn.gold{background:rgba(255,210,122,.9);color:#201400;box-shadow:0 0 0 2px #201400,0 0 0 4px rgba(255,210,122,.8),0 0 24px rgba(255,210,122,.45)}',
    '.gcc-btn.big{padding:18px;font-size:22px}', // ROUND 4: RESUME is the biggest button
    '.gcc-btn.small{width:auto;display:inline-block;padding:9px 16px;font-size:15px;margin:6px 4px 0}',
    '.gcc-btn.small.on{background:rgba(255,210,122,.9);color:#201400}',
    '.gcc-row{margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center}',
    '.gcc-slider{flex:1;min-width:140px;accent-color:#ffd27a;cursor:pointer}',
    '.gcc-list{text-align:left;margin:10px 0;font-size:15px;line-height:1.7;color:#e8ecf4}',
    '.gcc-list li{margin-bottom:6px}',
    '.gcc-mission{display:flex;justify-content:space-between;gap:10px;padding:9px 4px;border-bottom:1px solid rgba(255,255,255,.12);font-size:15px}',
    '.gcc-mission .lock{color:#9fb3c8}',
    '.gcc-mission .stars{color:#ffd27a;letter-spacing:2px}',
    '.gcc-sub{font-size:13px;color:#9fb3c8;margin-top:4px}',
    '.gcc-h{font-size:15px;font-weight:bold;letter-spacing:2px;color:#ffd27a;margin:14px 0 6px}',
    '.gcc-close{position:absolute;top:14px;right:16px}',
    '.gcc-logo-img{width:min(320px,64vw);height:auto;border-radius:14px;box-shadow:0 0 30px rgba(255,210,122,.35);margin-bottom:14px}',
    '.gcc-story{font-size:clamp(15px,2.4vw,19px);line-height:1.9;color:#e8ecf4;text-align:left;margin:16px 0 6px}',
    '.gcc-story p{margin-bottom:10px}',
    '.gcc-story-ur{direction:rtl;font-size:clamp(15px,2.4vw,19px);line-height:2;color:#cdd6e4;text-align:right}',
  ].join('\n');
  document.head.appendChild(style);
}

function clearContainer(container) {
  if (container) container.innerHTML = '';
}

export function createSplash(container, onDone) {
  if (!container || typeof document === 'undefined') {
    if (typeof onDone === 'function') onDone();
    return () => {};
  }
  ensureScreenStyle();
  clearContainer(container);
  const el = document.createElement('div');
  el.className = 'gcc-screen';
  el.innerHTML =
    '<img class="gcc-logo-img" src="assets/logo.webp" alt="Grand City Chase logo" />' +
    '<div class="gcc-logo">GRAND CITY CHASE</div>' +
    '<div class="gcc-tag">New in the city. One job at a time. Earn the house.</div>' +
    '<div class="gcc-tag-ur">شہر میں نیا۔ ایک وقت میں ایک کام۔ گھر کمائیں۔</div>' +
    '<div class="gcc-bar"><div id="gcc-load-fill"></div></div>' +
    '<div class="gcc-loading">LOADING...</div>';
  container.appendChild(el);
  // ROUND 4 (owner: GTA 5-style start flow): the splash reads as a
  // SEQUENCE — logo first, then the tagline line, then the loading bar —
  // instead of everything appearing at once. Still 2.5 s, tap to skip.
  const tagEl = el.querySelector('.gcc-tag');
  const tagUrEl = el.querySelector('.gcc-tag-ur');
  const barEl = el.querySelector('.gcc-bar');
  const loadingEl = el.querySelector('.gcc-loading');
  for (const n of [tagEl, tagUrEl, barEl, loadingEl]) {
    if (n) { n.style.opacity = '0'; n.style.transition = 'opacity .6s'; }
  }
  const stageTimers = [
    setTimeout(() => { if (tagEl) tagEl.style.opacity = '1'; if (tagUrEl) tagUrEl.style.opacity = '1'; }, 700),
    setTimeout(() => { if (barEl) barEl.style.opacity = '1'; if (loadingEl) loadingEl.style.opacity = '1'; }, 1300),
  ];
  const fill = el.querySelector('#gcc-load-fill');
  let progress = 0;
  const tick = setInterval(() => {
    progress = Math.min(100, progress + 10);
    if (fill) fill.style.width = progress + '%';
  }, 220);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearInterval(tick);
    for (const st of stageTimers) clearTimeout(st);
    clearContainer(container);
    if (typeof onDone === 'function') onDone();
  };
  const timer = setTimeout(finish, 2500); // 2–3 sec splash (plan §16)
  el.addEventListener('click', finish);
  return () => { clearTimeout(timer); clearInterval(tick); for (const st of stageTimers) clearTimeout(st); clearContainer(container); };
}

// ---------------------------------------------------------------------------
// Story intro screen (first run only — shown after character select,
// before the main menu). ~4 short lines, English + Urdu, CONTINUE button.
// ---------------------------------------------------------------------------
export function createStoryIntro(container, onDone) {
  if (!container || typeof document === 'undefined') {
    if (typeof onDone === 'function') onDone();
    return () => {};
  }
  ensureScreenStyle();
  clearContainer(container);
  const linesEn = (STRINGS.en.storyLines || []).slice();
  const linesUr = (STRINGS.ur.storyLines || []).slice();
  const el = document.createElement('div');
  el.className = 'gcc-screen';
  const panel = document.createElement('div');
  panel.className = 'gcc-panel';
  const title = document.createElement('div');
  title.className = 'gcc-logo';
  title.style.fontSize = 'clamp(24px,5vw,38px)';
  title.textContent = t('storyTitle');
  panel.appendChild(title);
  const story = document.createElement('div');
  story.className = 'gcc-story';
  story.innerHTML = linesEn.map((l) => '<p>' + l + '</p>').join('');
  panel.appendChild(story);
  const storyUr = document.createElement('div');
  storyUr.className = 'gcc-story-ur';
  storyUr.innerHTML = linesUr.map((l) => '<p>' + l + '</p>').join('');
  panel.appendChild(storyUr);
  const btn = document.createElement('button');
  btn.className = 'gcc-btn gold';
  btn.textContent = t('storyContinue');
  btn.addEventListener('click', () => {
    if (typeof onDone === 'function') onDone();
  });
  panel.appendChild(btn);
  el.appendChild(panel);
  container.appendChild(el);
  return () => { clearContainer(container); };
}

export function createMainMenu(container, callbacks) {
  if (!container || typeof document === 'undefined') return () => {};
  ensureScreenStyle();
  const cb = callbacks || {};
  const save = cb.save || loadGame();
  const missionsDone = (save && save.missionsDone) || [];
  const doneSet = new Set(missionsDone);
  const coins = (save && typeof save.coins === 'number') ? save.coins : 0;

  // MOBILE FIRST (item 14): one settings object, remembered in the save.
  function readSettings() {
    const st = ((loadGame() || {}).settings) || {};
    return {
      quality: ['auto', 'low', 'medium', 'high'].includes(st.quality) ? st.quality : 'auto',
      language: currentLanguage,
      muted: !!st.muted,
      musicVol: typeof st.musicVol === 'number' ? st.musicVol : 50,
      sfxVol: typeof st.sfxVol === 'number' ? st.sfxVol : 50,
      aimAssist: st.aimAssist !== false,
      autoAccel: !!st.autoAccel,
      sensitivity: typeof st.sensitivity === 'number' ? st.sensitivity : 1,
      steerSensitivity: typeof st.steerSensitivity === 'number' ? st.steerSensitivity : 1,
      cameraDistance: typeof st.cameraDistance === 'number' ? st.cameraDistance : 1,
      vibration: st.vibration !== false,
      musicOn: st.musicOn !== false,
      sfxOn: st.sfxOn !== false,
      showFps: st.showFps !== false,
      minimapSize: ['small', 'medium', 'large'].includes(st.minimapSize) ? st.minimapSize : 'medium',
    };
  }
  function pushSettings(patch) {
    const next = { ...readSettings(), ...patch };
    try {
      const cur = loadGame() || defaultSave();
      cur.settings = next;
      saveGame(cur);
    } catch (e) {}
    if (typeof cb.onSettings === 'function') cb.onSettings(next);
    return next;
  }

  function render(view) {
    clearContainer(container);
    const el = document.createElement('div');
    el.className = 'gcc-screen';
    if (view === 'missions') {
      const rows = MISSIONS.map((m, i) => {
        const unlocked = i === 0 || doneSet.has(MISSIONS[i - 1].id);
        const isDone = doneSet.has(m.id);
        const stars = (save && save.stars && save.stars[m.id]) || 0;
        const starStr = isDone ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
        const label = currentLanguage === 'ur' ? m.nameUr : m.name;
        return '<div class="gcc-mission"><span>' + (i + 1) + '. ' + label +
          ' <span class="gcc-sub">— ' + m.reward + ' ' + t('coins') + '</span></span>' +
          (unlocked
            ? '<span>' + (isDone ? '<span class="stars">' + starStr + '</span> ' : '') +
              '<button class="gcc-btn small gold" data-mission="' + m.id + '">' +
              (isDone ? t('complete') : t('start')) + '</button></span>'
            : '<span class="lock">🔒 ' + t('locked') + '</span>') +
          '</div>';
      }).join('');
      el.innerHTML =
        '<div class="gcc-panel"><div class="gcc-logo" style="font-size:28px">' + t('missions') + '</div>' +
        '<div class="gcc-sub">' + t('yourCoins') + ': ◉ $' + coins.toLocaleString('en-US') + '</div>' +
        '<div style="margin-top:10px">' + rows + '</div>' +
        '<button class="gcc-btn" data-act="back">' + t('back') + '</button></div>';
    } else if (view === 'settings') {
      const st = readSettings();
      const qOn = (q) => (st.quality === q ? ' on' : '');
      const onOff = (v) => (v ? ' on' : '');
      el.innerHTML =
        '<div class="gcc-panel"><div class="gcc-logo" style="font-size:28px">' + t('settings') + '</div>' +
        '<div class="gcc-h">' + t('language') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + (currentLanguage === 'en' ? ' on' : '') + '" data-lang="en">English</button>' +
        '<button class="gcc-btn small' + (currentLanguage === 'ur' ? ' on' : '') + '" data-lang="ur">اردو</button>' +
        '</div>' +
        '<div class="gcc-h">' + t('graphics') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + qOn('auto') + '" data-quality="auto">Auto</button>' +
        '<button class="gcc-btn small' + qOn('low') + '" data-quality="low">Low</button>' +
        '<button class="gcc-btn small' + qOn('medium') + '" data-quality="medium">Medium</button>' +
        '<button class="gcc-btn small' + qOn('high') + '" data-quality="high">High</button>' +
        '</div>' +
        '<div class="gcc-h">' + t('sound') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(!st.muted) + '" data-set="muted" data-val="false">' + t('sound') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(st.muted) + '" data-set="muted" data-val="true">' + t('sound') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('music') + '</span><input type="range" min="0" max="100" value="' + st.musicVol + '" data-slider="musicVol" class="gcc-slider" aria-label="' + t('music') + '"></div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('effects') + '</span><input type="range" min="0" max="100" value="' + st.sfxVol + '" data-slider="sfxVol" class="gcc-slider" aria-label="' + t('effects') + '"></div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.musicOn) + '" data-set="musicOn" data-val="true">' + t('music') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.musicOn) + '" data-set="musicOn" data-val="false">' + t('music') + ': ' + t('off') + '</button>' +
        '<button class="gcc-btn small' + onOff(st.sfxOn) + '" data-set="sfxOn" data-val="true">' + t('effects') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.sfxOn) + '" data-set="sfxOn" data-val="false">' + t('effects') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-h">' + t('controls') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.aimAssist) + '" data-set="aimAssist" data-val="true">' + t('aimAssist') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.aimAssist) + '" data-set="aimAssist" data-val="false">' + t('aimAssist') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.autoAccel) + '" data-set="autoAccel" data-val="true">' + t('autoAccel') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.autoAccel) + '" data-set="autoAccel" data-val="false">' + t('autoAccel') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('sensitivity') + '</span><input type="range" min="0.5" max="2" step="0.1" value="' + st.sensitivity + '" data-slider="sensitivity" class="gcc-slider" aria-label="' + t('sensitivity') + '"></div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('steerSensitivity') + '</span><input type="range" min="0.5" max="2" step="0.1" value="' + st.steerSensitivity + '" data-slider="steerSensitivity" class="gcc-slider" aria-label="' + t('steerSensitivity') + '"></div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('cameraDistance') + '</span><input type="range" min="0.7" max="1.4" step="0.1" value="' + st.cameraDistance + '" data-slider="cameraDistance" class="gcc-slider" aria-label="' + t('cameraDistance') + '"></div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.vibration) + '" data-set="vibration" data-val="true">' + t('vibration') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.vibration) + '" data-set="vibration" data-val="false">' + t('vibration') + ': ' + t('off') + '</button>' +
        '<button class="gcc-btn small' + onOff(st.showFps) + '" data-set="showFps" data-val="true">' + t('showFps') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.showFps) + '" data-set="showFps" data-val="false">' + t('showFps') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-h">' + t('minimapSize') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + (st.minimapSize === 'small' ? ' on' : '') + '" data-setval="minimapSize" data-val="small">' + t('sizeSmall') + '</button>' +
        '<button class="gcc-btn small' + (st.minimapSize === 'medium' ? ' on' : '') + '" data-setval="minimapSize" data-val="medium">' + t('sizeMedium') + '</button>' +
        '<button class="gcc-btn small' + (st.minimapSize === 'large' ? ' on' : '') + '" data-setval="minimapSize" data-val="large">' + t('sizeLarge') + '</button>' +
        '</div>' +
        '<button class="gcc-btn" data-act="reset" style="margin-top:16px;border-color:rgba(255,90,90,.6);color:#ff9a9a">' + t('resetProgress') + '</button>' +
        '<button class="gcc-btn" data-act="back" style="margin-top:18px">' + t('back') + '</button></div>';
    } else {
      const hasSave = !!save;
      // ROUND 4 (owner: RESUME must be prominent): when a save exists,
      // RESUME/CONTINUE is FIRST and GOLD and BIG, showing progress +
      // coins on the button itself; PLAY comes second. Without a save,
      // PLAY is first + gold as before and CONTINUE is disabled below.
      const continueBtn = '<button class="gcc-btn' + (hasSave ? ' gold big' : '') + '" data-act="continue"' + (hasSave ? '' : ' disabled') + '>' + t('continue') + (hasSave ? ' \u2014 ' + missionsDone.length + '/5 \u2022 ◉ $' + coins.toLocaleString('en-US') : '') + '</button>';
      el.innerHTML =
        '<div class="gcc-logo">GRAND CITY CHASE</div>' +
        '<div class="gcc-tag">' + t('tagline') + '</div>' +
        '<div class="gcc-panel" style="margin-top:22px">' +
        (hasSave ? continueBtn : '') +
        '<button class="gcc-btn' + (hasSave ? '' : ' gold') + '" data-act="play">' + t('play') + '</button>' +
        '<button class="gcc-btn" disabled style="opacity:.45">' + t('onlineSoon') + '</button>' +
        (hasSave ? '' : continueBtn) +
        '<button class="gcc-btn" data-act="missions">' + t('missions') + '</button>' +
        '<button class="gcc-btn" data-act="settings">' + t('settings') + '</button>' +
        '<button class="gcc-btn" data-act="howto">' + t('howToPlay') + '</button>' +
        '<button class="gcc-btn" data-act="coinrush">🪙 ' + (currentLanguage === 'ur' ? 'سکے رش' : 'Coin Rush') + '</button>' +
        '<button class="gcc-btn" data-act="parking">🅿️ ' + (currentLanguage === 'ur' ? 'پارکنگ ماسٹر' : 'Parking Master') + '</button>' +
        (hasSave ? '<div class="gcc-sub">' + t('yourCoins') + ': ◉ $' + coins.toLocaleString('en-US') +
          ' &nbsp;•&nbsp; ' + missionsDone.length + '/5 ' + t('missions') + '</div>' : '') +
        '</div>';
    }
    container.appendChild(el);

    el.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-act');
        if (act === 'play' && typeof cb.onPlay === 'function') cb.onPlay();
        else if (act === 'continue' && typeof cb.onContinue === 'function') cb.onContinue();
        else if (act === 'missions') {
          if (typeof cb.onMissions === 'function') cb.onMissions();
          render('missions');
        } else if (act === 'settings') {
          if (typeof cb.onSettings === 'function') cb.onSettings();
          render('settings');
        } else if (act === 'howto') {
          if (typeof cb.onHowToPlay === 'function') cb.onHowToPlay();
          else createHowToPlay(container, () => render('menu'));
        } else if (act === 'coinrush') {
          if (typeof cb.onCoinRush === 'function') cb.onCoinRush();
        } else if (act === 'parking') {
          if (typeof cb.onParking === 'function') cb.onParking();
        } else if (act === 'reset') {
          if (typeof window !== 'undefined' && window.confirm && window.confirm(t('resetConfirm'))) {
            try {
              if (typeof localStorage !== 'undefined' && localStorage) {
                localStorage.removeItem(SAVE_KEY);
                localStorage.removeItem(SAVE_KEY + '_backup');
              }
            } catch (e) {}
            if (typeof window !== 'undefined' && window.location) window.location.reload();
          }
        } else if (act === 'back') render('menu');
      });
    });
    el.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLanguage(btn.getAttribute('data-lang'));
        if (typeof cb.onLanguage === 'function') cb.onLanguage(currentLanguage);
        pushSettings({ language: currentLanguage });
        render('settings');
      });
    });
    el.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pushSettings({ quality: btn.getAttribute('data-quality') });
        el.querySelectorAll('[data-quality]').forEach((b) => b.classList.remove('on'));
        btn.classList.add('on');
      });
    });
    el.querySelectorAll('[data-set]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-set');
        const val = btn.getAttribute('data-val') === 'true';
        pushSettings({ [key]: val });
        render('settings');
      });
    });
    el.querySelectorAll('[data-setval]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-setval');
        pushSettings({ [key]: btn.getAttribute('data-val') });
        render('settings');
      });
    });
    el.querySelectorAll('[data-slider]').forEach((sl) => {
      // 'change' (on release) so dragging a slider does not spam saves.
      sl.addEventListener('change', () => {
        const key = sl.getAttribute('data-slider');
        pushSettings({ [key]: parseFloat(sl.value) });
      });
    });
    el.querySelectorAll('[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof cb.onSelectMission === 'function') cb.onSelectMission(btn.getAttribute('data-mission'));
      });
    });
  }

  render('menu');
  return () => clearContainer(container);
}

export function createHowToPlay(container, onClose) {
  if (!container || typeof document === 'undefined') return () => {};
  ensureScreenStyle();
  clearContainer(container);
  const el = document.createElement('div');
  el.className = 'gcc-screen';
  const body = STRINGS[currentLanguage].howToBody
    .map((line) => '<li>' + line + '</li>').join('');
  const controls = STRINGS[currentLanguage].controls
    .map((line) => '<li>' + line + '</li>').join('');
  el.innerHTML =
    '<div class="gcc-panel"><div class="gcc-logo" style="font-size:28px">' + t('howToTitle') + '</div>' +
    '<ul class="gcc-list">' + body + '</ul>' +
    '<div class="gcc-h">' + t('controlsTitle') + '</div>' +
    '<ul class="gcc-list">' + controls + '</ul>' +
    '<button class="gcc-btn gold" data-act="back">' + t('back') + '</button></div>';
  container.appendChild(el);
  el.querySelector('[data-act="back"]').addEventListener('click', () => {
    clearContainer(container);
    if (typeof onClose === 'function') onClose();
  });
  return () => clearContainer(container);
}

// ---------------------------------------------------------------------------
// MissionSystem — orchestrates the 5 missions, coins, unlocks + auto-save.
// ---------------------------------------------------------------------------
export class MissionSystem {
  constructor(save, world) {
    this.saveData = normalizeSave(save || loadGame() || {});
    this.world = world || null;
    this.missionsDone = this.saveData.missionsDone.slice();
    this.stars = Object.assign({}, this.saveData.stars);
    this.coins = this.saveData.coins;
    this.active = null; // runtime of the mission in progress (or null)
  }

  setWorld(world) { this.world = world || null; return this; }

  isUnlocked(id) {
    const idx = MISSIONS.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    if (idx === 0) return true;
    return this.missionsDone.includes(MISSIONS[idx - 1].id);
  }

  getAvailableMissions() {
    return MISSIONS.map((m) => ({
      id: m.id,
      name: m.name,
      nameUr: m.nameUr,
      reward: m.reward,
      timer: m.timer,
      timerSeconds: m.timerSeconds,
      location: m.location,
      unlocked: this.isUnlocked(m.id),
      done: this.missionsDone.includes(m.id),
      stars: this.stars[m.id] || 0,
    }));
  }

  getUnlockedLocations() {
    return getUnlockedLocations(this.missionsDone);
  }

  rateStars(id, timeTaken) {
    return rateStars(id, timeTaken);
  }

  start(id, gameState) {
    const mission = getMission(id);
    if (!mission) return { ok: false, reason: 'not-found', missionId: id };
    if (!this.isUnlocked(id)) return { ok: false, reason: 'locked', missionId: id };
    if (this.active && this.active.status === 'active') {
      return { ok: false, reason: 'mission-in-progress', missionId: id };
    }
    const runtime = {
      missionId: id,
      world: this.world,
      status: 'idle',
      phaseIndex: 0,
      timeLeft: mission.timerSeconds,
      timeTaken: 0,
      collected: 0,
      spottedCount: 0,
      _spottedLatched: false,
      target: null,
      targetLabel: '',
      hint: null,
    };
    mission.start(runtime);
    this.active = runtime;
    if (gameState && typeof gameState.onObjective === 'function') {
      gameState.onObjective(mission.objective);
    }
    return { ok: true, status: 'active', missionId: id, runtime };
  }

  update(dt, gameState) {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const mission = getMission(this.active.missionId);
    if (!mission) { this.active = null; return { status: 'idle' }; }
    const result = mission.update(dt, gameState || {}, this.active);
    if (result.status === 'complete') this._onComplete(result);
    else if (result.status === 'failed') this._onFail(result);
    return result;
  }

  complete() {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const mission = getMission(this.active.missionId);
    const result = mission.complete(this.active, {});
    this._onComplete(result);
    return result;
  }

  fail(reason) {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const mission = getMission(this.active.missionId);
    const result = mission.fail(this.active, reason || 'failed');
    this._onFail(result);
    return result;
  }

  _onComplete(result) {
    if (!this.missionsDone.includes(result.missionId)) {
      this.missionsDone.push(result.missionId);
    }
    this.stars[result.missionId] = Math.max(
      this.stars[result.missionId] || 0, result.stars);
    this.coins += result.totalCoins;
    this.active = null;
    this.save();
  }

  _onFail(/* result */) {
    this.active = null;
  }

  getProgress() {
    return {
      missionsDone: this.missionsDone.slice(),
      stars: Object.assign({}, this.stars),
      coins: this.coins,
      unlockedLocations: this.getUnlockedLocations(),
      activeMission: this.active ? this.active.missionId : null,
    };
  }

  toSaveState(extra) {
    const pos = (extra && (extra.playerPos || extra.position)) || this.saveData.playerPosition;
    return normalizeSave(Object.assign({}, this.saveData, extra || {}, {
      coins: this.coins,
      missionsDone: this.missionsDone.slice(),
      stars: Object.assign({}, this.stars),
      playerPosition: pos && typeof pos === 'object'
        ? { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0 }
        : this.saveData.playerPosition,
    }));
  }

  save(extra) {
    this.saveData = saveGame(this.toSaveState(extra));
    return this.saveData;
  }
}
