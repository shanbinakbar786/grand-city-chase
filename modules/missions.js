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
 *   SAVE_KEY, MISSIONS (11 missions), SHOP_ITEMS, LOCATIONS (14 districts),
 *   SIDE_TASKS, VEHICLE_PRICES, STRINGS
 *   (STRINGS.en / STRINGS.ur — menu + mission strings, EN/UR)
 *   REST_BEDS — W2 bed spots per character (rest missions)
 *   resolveRestBed(character) -> { x, z } of that character's own bed
 *   SHOP_ROW_ZONES — Round 13 (W9): the 4 Shop Row buy zones
 *     (Grand Bakery / Water / Tea Shop / Grocery) + getShopRowZoneAt /
 *     getShopRowPrompt / buyShopRowItem (buy with coins, restores health)
 * Mission data / helpers:
 *   getUnlockedLocations(missionsDone) -> string[]  (location ids)
 *   getUnlockedAbilities(missionsDone, character) -> string[]
 *   rateStars(missionId, timeTakenSeconds) -> 1 | 2 | 3
 *   getStarBonus(missionId, stars) -> extra coins
 *   isVehicleUnlocked(state, id) / getVehiclePrice(state, id) — garage UI
 *   getDiscountedPrice(price, state) — Ayesha 20% haggler discount
 *   buyItem(itemId, state) -> { ok, reason?, item?, coins, ownedItems }
 * Side tasks (repeatable):
 *   getSideTask(id), new SideTaskSystem(save?, world?)
 *     .start(id, gameState?, options?) / .update(dt, gameState)
 *     .complete() / .fail(reason) / .getAvailableTasks()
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
 *     .getNextMission() — first unlocked-not-done mission (or null)
 *     .getMissionList() — ROUND 13 (W25): all 11 with locked/unlocked/
 *       done/stars + isNext + objective (EN+UR), for the complete screen
 *     .start(id, gameState?) -> runtime | { ok:false, reason }
 *     .update(dt, gameState) -> { status, ... }
 *       — dt is REAL seconds: the engine must pass wall-clock dt, NOT
 *       the Driving-Focus-slowed gdt (ROUND 13 W25 timer fix, index.html)
 *     .complete(), .fail(reason)
 *     Reward guarantees (ROUND 13 W25): the grant lives in _onComplete
 *       and is idempotent per run (result._rewardPaid stamp — a second
 *       _onComplete/update()/complete() on the same run pays nothing);
 *       every coordinator emit is throw-proof, and update() rebuilds a
 *       terminal result if a world adapter throws, so a throwing
 *       handler can never lose the reward. The complete result carries
 *       coinsBefore/coinsAfter (post-grant balance) — the complete
 *       screen must show coinsAfter, never a pre-grant number.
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
import { normalizeAchievements, normalizeAchievementStats, defaultAchievementStats } from './city-achievements.js'; // ROUND 13 (W7)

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

// Resolve a mission target. R31 (red route): the EXACT objective point
// must win — the old order let a district CENTRE override the baked
// phase target for every phase without a markerKey (all side-task
// phases + ~80 mission phases), so the marker / red route ended at a
// generic centre (e.g. taxi pickup and bus boarding both routed to
// Downtown centre 0,0 instead of the passenger / bus stop), and a
// world.markers[mission.id] entry would have pinned EVERY phase to
// one point. Order now: per-phase world marker > baked phase target >
// district centre > per-mission marker (last-resort fallback only).
function finitePos(p) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? p : null;
}
function resolveTarget(mission, phase, world) {
  if (world && phase && phase.markerKey && world.markers) {
    const marked = finitePos(world.markers[phase.markerKey]);
    if (marked) return marked;
  }
  const baked = phase ? finitePos(phase.target) : null;
  if (baked) return baked;
  if (world && phase && phase.location && world.districts && world.districts[phase.location]) {
    const d = world.districts[phase.location];
    // world.js districts carry `center`; other worlds may use
    // `position` / `pos`. Return the actual Vector3 either way —
    // returning the whole district object would make distances NaN
    // and the mission could never complete.
    const centre = finitePos(d.position || d.pos || d.center || d);
    if (centre) return centre;
  }
  if (world && mission && world.markers) {
    const whole = finitePos(world.markers[mission.id]);
    if (whole) return whole;
  }
  return phase ? (phase.target || null) : null;
}

// R31 (red route on SELECT, not only on start): the destination the
// red route should point at the moment a mission is selected — before
// the brief ends and MissionSystem.start() fires showMarker. Pure
// read: starts nothing, shows no marker. Returns
// { x, z, name, nameUr, missionId, phaseIndex } or null. Side tasks
// have no preview: their first point is picked at start, so a preview
// could point at the wrong passenger/stop — they route from start.
export function previewMissionDestination(id, world, character) {
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission || !mission.phases || !mission.phases.length) return null;
  const phase = mission.phases[0];
  const pos = (phase && phase.rest)
    ? resolveRestBed(character || 'arslan')
    : resolveTarget(mission, phase, world || null);
  if (!finitePos(pos)) return null;
  return {
    x: pos.x, z: pos.z,
    name: (phase && phase.label) || mission.name || 'Mission',
    nameUr: (phase && phase.labelUr) || mission.nameUr || '',
    missionId: mission.id, phaseIndex: 0,
  };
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

// ROUND 12 (W9) — mission weather. A mission with `weather: 'rain'`
// rains for the whole mission: set at start, cleared at the end.
// world.setWeather may be absent (the index.html missionWorld adapter
// has no setWeather yet) — then this is a guarded no-op and the
// 'mission-weather-start' / 'mission-weather-end' events below are the
// signal for the coordinator to call world.setWeather directly.
function applyMissionWeather(mission, runtime) {
  if (!mission || !mission.weather || !runtime || !runtime.world) return;
  const world = runtime.world;
  if (typeof world.setWeather === 'function') world.setWeather(mission.weather);
  runtime.weatherSet = mission.weather;
  const emit = (typeof runtime.onEvent === 'function') ? runtime.onEvent : null;
  if (emit) emit({ type: 'mission-weather-start', missionId: mission.id, weather: mission.weather });
}

function restoreMissionWeather(mission, runtime) {
  if (!mission || !runtime || !runtime.weatherSet) return;
  const world = runtime.world;
  if (world && typeof world.setWeather === 'function') world.setWeather('clear');
  const wasRain = runtime.weatherSet === 'rain';
  runtime.weatherSet = null;
  const emit = (typeof runtime.onEvent === 'function') ? runtime.onEvent : null;
  if (emit) {
    emit({
      type: 'mission-weather-end',
      missionId: mission.id,
      weather: 'clear',
      // Rain -> night, GTA 5 style: the world fades into night
      // GRADUALLY after the rain (world.js startRainToNight, see
      // r12-w9-notes.md) — never a snap to night.
      rainToNight: wasRain,
    });
  }
}

// ---------------------------------------------------------------------------
// REST BEDS — ROUND 12 (W9). W2 bed spots (city-interiors.js
// houseBedSpot): each house's bed, mattress top y 0.55. Rest missions
// send the player to their OWN bed, by character.
//   arslan (-60,-130,N) -> bed (-61.6,-128.45)
//   sara   (-40,-165,S) -> bed (-41.6,-166.55)
//   danish ( 40,-165,S) -> bed ( 38.4,-166.55)
//   ayesha ( 60,-130,N) -> bed ( 58.4,-128.45)
// ---------------------------------------------------------------------------
export const REST_BEDS = {
  arslan: { x: -61.6, z: -128.45 },
  sara: { x: -41.6, z: -166.55 },
  danish: { x: 38.4, z: -166.55 },
  ayesha: { x: 58.4, z: -128.45 },
};

export function resolveRestBed(character) {
  const bed = REST_BEDS[character] || REST_BEDS.arslan;
  return new Vector3(bed.x, 0, bed.z);
}

// ---------------------------------------------------------------------------
// STRINGS — English + Urdu (menu / mission / shop / HUD strings)
// ---------------------------------------------------------------------------
export const STRINGS = {
  en: {
    gameTitle: 'GRAND CITY CHASE',
    tagline: 'New in the city. One job at a time. Earn the house.',
    loading: 'LOADING...',
    play: '▶ PLAY',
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
    replay: 'REPLAY',
    locked: 'LOCKED',
    nightOnly: 'Come back at night — Night Shift only starts after dark.',
    nightOnlyShort: 'Night only',
    nightOnlyHint: 'Night Shift starts only at night. Switch Time to Night in Settings, or wait for sunset.',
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
      'E — board a boat, the ferry or the yacht at the beach. On a tour boat or a big ship, E rides as a passenger; E again while sailing takes the helm; E at the mooring steps off.',
      'Follow the YELLOW marker on the map and in the world — that is your mission target.',
      'Finish missions fast for more stars: 3 stars pay a 50% coin bonus, 2 stars pay 25%.',
      'Every mission takes 5–15 minutes — finish before the timer runs out to WIN. Each stage pays coins at once.',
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
    missionWin: 'MISSION COMPLETE — YOU WIN!',
    nextLevel: 'Next level unlocked!',
    nextMission: 'NEXT MISSION',
    missionSelect: 'CHOOSE MISSION',
    freeRoam: 'FREE ROAM',
    yourReward: 'Your reward',
    totalEarned: 'Total earned',
    coinsAfter: 'Coins now',
    restHint: 'Go inside your house and tap Sleep — rest {s} s to recover health',
    aimAssistDesc: 'Helps your aim stay on target.',
    autoAccelDesc: 'The car speeds up without holding ACCEL.',
    steerSensitivityDesc: 'How fast the car turns.',
    cameraDistanceDesc: 'How far behind you the camera sits.',
    rested: 'Rested — health fully restored!',
    timeUpFail: "TIME'S UP — mission failed, try again",
    stageDone: 'Stage complete',
    needBus: 'You need the bus for this!',
    needVehicle: 'You need the right vehicle for this!',
    needPlane: 'You need the plane for this!',
    landPlane: 'Land the plane first!',
    sideTasks: 'SIDE TASKS',
    taskComplete: 'Task complete!',
    taskFailed: 'Task failed — try again!',
    missionFailed: 'Mission failed — try again!',
    bigJobComplete: 'The Big Job is done — the house and garage are yours!',
    needPrev: 'Finish the previous mission first.',
    notEnoughCoins: 'Not enough coins.',
    alreadyOwned: 'You already own this.',
    bought: 'Bought!',
    buyPrompt: 'Press E — Buy {item} ({price} coins)',
    buyPromptTouch: 'TAP — Buy {item} ({price} coins)',
    chooseCharacter: 'Choose your character',
    chooseHero: 'Choose your hero', // ROUND 15 (W14 — D3): menu profile label until a hero is picked
    arslan: 'Arslan',
    sara: 'Sara',
    storyTitle: 'THE STORY',
    storyContinue: 'CONTINUE',
    storyGoMenu: '▶ GO TO MENU',
    storyLines: [
      'You are new in Grand City.',
      'He needs money for his family — and a house of their own.',
      'A friend gives him jobs: deliveries, taxi, the store, a street race.',
      'Then Sara joins as his partner — and the Big Job can earn them the house and the garage.',
    ],
  },
  ur: {
    gameTitle: 'GRAND CITY CHASE',
    tagline: 'شہر میں نیا۔ ایک وقت میں ایک کام۔ گھر کمائیں۔',
    loading: 'لوڈ ہو رہا ہے...',
    play: '▶ کھیلو',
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
    replay: 'دوبارہ کھیلیں',
    locked: 'بند ہے',
    nightOnly: 'رات کو آئیں — رات کی شفٹ صرف اندھیرے کے بعد شروع ہوتی ہے۔',
    nightOnlyShort: 'صرف رات',
    nightOnlyHint: 'رات کی شفٹ صرف رات کو شروع ہوتی ہے۔ سیٹنگز میں وقت رات کریں، یا غروب کا انتظار کریں۔',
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
      'E — ساحل پر کشتی، فیری یا یاٹ پر سوار ہوں۔ ٹور کشتی یا بڑے جہاز پر E مسافر بن کر سوار ہوں؛ چلتے ہوئے E دبائیں تو آپ خود چلائیں گے؛ گھاٹ پر E دبائیں تو باہر نکلیں۔',
      'نقشے اور دنیا میں پیلے نشان کی طرف جائیں — وہی آپ کا مشن ہے۔',
      'مشن جلدی مکمل کریں تو زیادہ ستارے ملیں گے: 3 ستاروں پر 50٪ اضافی سکے، 2 ستاروں پر 25٪۔',
      'ہر مشن 5–15 منٹ کا ہے — وقت ختم ہونے سے پہلے مکمل کریں تو جیت آپ کی۔ ہر مرحلے پر سکے فوراً ملتے ہیں۔',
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
    missionWin: 'مشن مکمل — آپ جیت گئے!',
    nextLevel: 'اگلا لیول کھل گیا!',
    nextMission: 'اگلا مشن',
    missionSelect: 'مشن چنیں',
    freeRoam: 'فری روم',
    yourReward: 'آپ کا انعام',
    totalEarned: 'کل کمائی',
    coinsAfter: 'اب سکے',
    restHint: 'اپنے گھر کے اندر جا کر Sleep دبائیں — {s} سیکنڈ آرام کریں، صحت بحال ہو گی',
    aimAssistDesc: 'آپ کے نشانے کو ہدف پر رکھنے میں مدد کرتا ہے۔',
    autoAccelDesc: 'ACCEL دبائے بغیر گاڑی خود تیز ہوتی ہے۔',
    steerSensitivityDesc: 'گاڑی کتنی تیزی سے مڑتی ہے۔',
    cameraDistanceDesc: 'کیمرہ آپ کے پیچھے کتنی دور ہوتا ہے۔',
    rested: 'آرام ہو گیا — صحت پوری بحال!',
    timeUpFail: 'وقت ختم — مشن ناکام، دوبارہ کوشش کریں',
    stageDone: 'مرحلہ مکمل',
    needBus: 'اس کے لیے بس چاہیے!',
    needVehicle: 'اس کے لیے صحیح گاڑی چاہیے!',
    needPlane: 'اس کے لیے جہاز چاہیے!',
    landPlane: 'پہلے جہاز اتاریں!',
    sideTasks: 'اضافی کام',
    taskComplete: 'کام مکمل!',
    taskFailed: 'کام ناکام — دوبارہ کوشش کریں!',
    missionFailed: 'مشن ناکام — دوبارہ کوشش کریں!',
    bigJobComplete: 'بڑا کام ہو گیا — گھر اور گیراج آپ کے ہیں!',
    needPrev: 'پہلے پچھلا مشن مکمل کریں۔',
    notEnoughCoins: 'سکے کم ہیں۔',
    alreadyOwned: 'یہ آپ کے پاس پہلے سے ہے۔',
    bought: 'خرید لیا!',
    buyPrompt: '{item} خریدنے کے لیے E دبائیں — {price} سکے',
    buyPromptTouch: '{item} خریدنے کے لیے ٹیپ کریں — {price} سکے',
    chooseCharacter: 'اپنا کردار چنیں',
    chooseHero: 'اپنا ہیرو چنیں', // ROUND 15 (W14 — D3): menu profile label until a hero is picked
    arslan: 'ارسلان',
    sara: 'سارہ',
    storyTitle: 'کہانی',
    storyContinue: 'جاری رکھیں',
    storyGoMenu: 'مینیو پر جائیں',
    storyLines: [
      'آپ گرینڈ سٹی میں نئے آئے ہیں۔',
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
// LOCATIONS — unlock with missions (plan §5 + ROUND 8: 10 districts).
// Downtown start; Bazaar after M1; Beach after M2; Mall after M3;
// Village after M4; Airport + Port after M6; University + Stadium +
// Industrial after M7. Map is now ±430 (bigger map, Round 8).
// ---------------------------------------------------------------------------
export const LOCATIONS = [
  { id: 'downtown', name: 'Downtown', nameUr: 'ڈاؤن ٹاؤن', unlockAfter: null },
  { id: 'bazaar', name: 'Bazaar', nameUr: 'بازار', unlockAfter: 'mission-1' },
  { id: 'beach', name: 'Beach', nameUr: 'ساحل', unlockAfter: 'mission-2' },
  { id: 'mall', name: 'Shopping Mall', nameUr: 'شاپنگ مال', unlockAfter: 'mission-3' },
  { id: 'village', name: 'Village', nameUr: 'گاؤں', unlockAfter: 'mission-4' },
  { id: 'airport', name: 'Airport', nameUr: 'ایئرپورٹ', unlockAfter: 'mission-6' },
  // ROUND 14 (W17, scope update): second airport — same unlock as the main one.
  { id: 'airport2', name: 'South Airport', nameUr: 'ساؤتھ ایئرپورٹ', unlockAfter: 'mission-6' },
  { id: 'port', name: 'Port', nameUr: 'بندرگاہ', unlockAfter: 'mission-6' },
  { id: 'university', name: 'University', nameUr: 'یونیورسٹی', unlockAfter: 'mission-7' },
  { id: 'stadium', name: 'Stadium', nameUr: 'اسٹیڈیم', unlockAfter: 'mission-7' },
  { id: 'industrial', name: 'Industrial Area', nameUr: 'صنعتی علاقہ', unlockAfter: 'mission-7' },
  // ROUND 12 (W9): mountains open with the mountain mission; the W7
  // leisure sites open with it too (cinema is a M10 stop).
  { id: 'mountains', name: 'Mountains', nameUr: 'پہاڑ', unlockAfter: 'mission-8' },
  { id: 'cinema', name: 'Grand Cinema', nameUr: 'گرینڈ سینما', unlockAfter: 'mission-9' },
  { id: 'park', name: 'City Park', nameUr: 'سٹی پارک', unlockAfter: 'mission-9' },
  { id: 'cricket', name: 'Cricket Ground', nameUr: 'کرکٹ گراؤنڈ', unlockAfter: 'mission-9' },
  // ROUND 13 (W3): hospitals + police station — unlocked by default.
  { id: 'hospital', name: 'Hospital', nameUr: 'ہسپتال', unlockAfter: null },
  { id: 'hospital-beach', name: 'Beach Hospital', nameUr: 'ساحل ہسپتال', unlockAfter: null },
  { id: 'police', name: 'Police Station', nameUr: 'پولیس سٹیشن', unlockAfter: null },
  // ROUND 13 (W35): promenade + forest + rail + ferry.
  { id: 'promenade', name: 'Sea-View Promenade', nameUr: 'سمندر کنارہ سیر گاہ', unlockAfter: 'mission-11' },
  { id: 'forest', name: 'Forest Trail', nameUr: 'جنگل کی پگڈنڈی', unlockAfter: 'mission-12' },
  { id: 'rail', name: 'Rail Stations', nameUr: 'ریل اسٹیشن', unlockAfter: 'mission-14' },
  { id: 'ferry', name: 'Ferry Piers', nameUr: 'فیری گھاٹ', unlockAfter: 'mission-14' },
  // ROUND 14 (W17): airplane cargo destinations — one per mission.
  // They unlock when their mission is done, but the mission itself
  // flies there first (phases resolve via markerKeys, not unlocks).
  { id: 'usa-newyork', name: 'New York, USA', nameUr: 'نیو یارک، امریکہ', unlockAfter: 'mission-17' },
  { id: 'uk-london', name: 'London, UK', nameUr: 'لندن، برطانیہ', unlockAfter: 'mission-18' },
  { id: 'saudi-riyadh', name: 'Riyadh, Saudi Arabia', nameUr: 'ریاض، سعودی عرب', unlockAfter: 'mission-19' },
  { id: 'canada-toronto', name: 'Toronto, Canada', nameUr: 'ٹورنٹو، کینیڈا', unlockAfter: 'mission-20' },
  // ROUND 15 (W8): Spain / Barcelona — the 5th airplane cargo
  // destination (west-edge centre airfield, not a corner).
  { id: 'spain-barcelona', name: 'Barcelona, Spain', nameUr: 'بارسلونا، سپین', unlockAfter: 'mission-23' },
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
  if (character === 'bilal' && done.has('mission-6')) out.push('lucky');
  if (character === 'kamran' && done.has('mission-7')) out.push('medic');
  if (character === 'usman' && done.has('mission-8')) out.push('dealer');
  if (character === 'hina' && done.has('mission-9')) out.push('ghost');
  return out;
}

// ---------------------------------------------------------------------------
// MISSIONS — 26 missions, unlock one by one (plan §6 + ROUND 8; +2 in
// ROUND 12 W9: mission-9 Mountain Peak Run, mission-10 Rainy Night Rest;
// +1 in ROUND 13 W9: mission-11 Grand Peak Summit, the real-trail climb;
// +1 in ROUND 14 W10: mission-16 Sea Rescue; +4 in ROUND 14 W17:
// mission-17..20 airplane cargo; +2 in ROUND 14 W29: mission-21..22 bank;
// +1 in ROUND 15 W8: mission-23 Spain / Barcelona airplane cargo;
// +3 in R31: mission-24 Margalla Pass drive, mission-25 Three Mosques
// Tour, mission-26 Margalla Town Delivery (Margalla Pass through-road,
// owner order 6 Dec 01:14 — the spiral roads were rejected).
// ROUND 13 (W35): mission timers are sized per mission: small 5 min, big
// 10–15 min (see MISSION_TIMER_TABLE in missions-r13b.js). Finish before
// the timer runs out = WIN;
// time-up = fail. Each mission is a LONG multi-stage chain (4–10
// phases); every phase pays stageCoins at once via the 'stage-complete'
// event (see missionAdvance). Targets use the bigger ±430 map.
// Targets are fallback Vector3 positions; the world module overrides
// them via world.markers / world.districts (see resolveTarget).
// Each mission object carries start() / update() / complete() / fail().
// ROUND 12 (W9) — new phase kind: { rest: true, restSeconds, restHouse }.
// A rest phase completes when the player is at the bed AND resting
// (gameState.resting held, or gameState.rested pulse) for restSeconds;
// it restores health to 100 and emits a 'rested' event (see missionUpdate).
// New mission field: { weather: 'rain' } — rain starts at mission start
// and clears at the end; the 'mission-weather-end' event carries
// rainToNight: true so the world can fade into night gradually.
// Missions ARE the levels: mission N completes -> mission N+1 unlocks
// (isUnlocked chain); complete results name the next mission.
// ---------------------------------------------------------------------------
function missionStart(mission, runtime) {
  runtime.phaseIndex = 0;
  runtime.timeLeft = mission.timerSeconds;
  runtime.timeTaken = 0;
  runtime.status = 'active';
  runtime.hint = null;
  runtime.restTimer = 0; // ROUND 12 (W9): dwell timer for rest phases
  runtime.weatherSet = null;
  // ROUND 8 — character id comes from the coordinator (MissionSystem.start
  // copies gameState.character / save character onto the runtime).
  // 'ayesha' / 'danish' are defined in characters.js (another worker);
  // anything unknown falls back to 'arslan'.
  runtime.character = ['arslan', 'sara', 'ayesha', 'danish', 'bilal', 'kamran', 'usman', 'hina'].includes(runtime.character) // ROUND 13 (W40)
    ? runtime.character : 'arslan';
  // ROUND 8 — Ayesha in Store Run: guards must spot her 4 times, not 3.
  runtime.spottedLimit = (runtime.character === 'ayesha') ? 4 : 3;
  const phase = mission.phases[0];
  // ROUND 12 (W9): a rest phase targets the player's OWN bed, resolved
  // per character (see REST_BEDS) — the static phase target is a fallback.
  runtime.target = (phase && phase.rest)
    ? resolveRestBed(runtime.character)
    : resolveTarget(mission, phase, runtime.world);
  runtime.targetLabel = phase ? phase.label : '';
  // R31: label rides with the marker so the red-route pin can name the
  // destination even before/without the HUD objective line updating.
  showMarker(runtime.world, runtime.target, {
    missionId: mission.id, phase: 0,
    label: phase ? phase.label : '', labelUr: phase ? (phase.labelUr || '') : '',
  });
  emitMissionAnim(runtime, mission, phase, 0);
  // ROUND 12 (W9): rain missions start in the rain.
  applyMissionWeather(mission, runtime);
  return runtime;
}

// ROUND 8 (Expansion 4) — animation hint at phase start. Only clips that
// exist are ever named: 'walk' | 'run' | 'idle' | 'talk' | 'sit' | 'drive'.
// There is NO celebrate/dance clip — never emit one. The coordinator's
// index.html plays the clip (e.g. an NPC at the target plays 'talk').
function emitMissionAnim(runtime, mission, phase, phaseIndex) {
  if (!phase || !phase.anim) return;
  const emit = (runtime && typeof runtime.onEvent === 'function') ? runtime.onEvent : null;
  if (!emit) return;
  emit({
    type: 'mission-anim',
    anim: phase.anim,
    missionId: mission.id,
    phaseIndex,
    phaseId: phase.id,
    target: runtime.target || null,
  });
}

function missionAdvance(mission, runtime, gameState) {
  // ROUND 8 — STAGE REWARDS (GTA 5 way): the phase just finished pays its
  // stageCoins AT ONCE. The coordinator awards them immediately on the
  // 'stage-complete' event. missionComplete must NOT pay them again.
  const completedPhase = mission.phases[runtime.phaseIndex];
  const completedIndex = runtime.phaseIndex;
  runtime.phaseIndex += 1;
  if (completedPhase && completedPhase.stageCoins > 0) {
    const emit = (gameState && typeof gameState.onEvent === 'function')
      ? gameState.onEvent
      : ((runtime && typeof runtime.onEvent === 'function') ? runtime.onEvent : null);
    if (emit) {
      // ROUND 13 (W25 — reward bug): the coordinator's handler runs
      // INSIDE this call, before MissionSystem can grant anything. If
      // it throws, the grant must NOT die with it — the emit is display
      // + stage payment plumbing, never the grant itself.
      try {
        emit({
          type: 'stage-complete',
          missionId: mission.id,
          phaseIndex: completedIndex,
          phaseId: completedPhase.id,
          phaseLabel: completedPhase.label,
          coins: completedPhase.stageCoins,
        });
      } catch (e) { /* emit failed — the stage grant is still recorded below */ }
    }
  }
  if (runtime.phaseIndex >= mission.phases.length) return true; // all phases done
  const phase = mission.phases[runtime.phaseIndex];
  // ROUND 12 (W9): a rest phase targets the player's OWN bed.
  runtime.target = (phase && phase.rest)
    ? resolveRestBed(runtime.character)
    : resolveTarget(mission, phase, runtime.world);
  runtime.targetLabel = phase.label;
  runtime.restTimer = 0;
  showMarker(runtime.world, runtime.target, {
    missionId: mission.id, phase: runtime.phaseIndex,
    label: phase.label, labelUr: phase.labelUr || '',
  });
  if (gameState && typeof gameState.onObjective === 'function') {
    gameState.onObjective(phase.label, phase.labelUr);
  }
  // ROUND 8 (Expansion 4) — animation hint for the new phase.
  if (!runtime.onEvent && gameState && typeof gameState.onEvent === 'function') {
    runtime.onEvent = gameState.onEvent;
  }
  emitMissionAnim(runtime, mission, phase, runtime.phaseIndex);
  return false;
}

function missionUpdate(mission, dt, gameState, runtime) {
  if (!runtime || runtime.status !== 'active') return { status: runtime ? runtime.status : 'idle' };
  runtime.timeTaken += dt;
  runtime.timeLeft -= dt;
  if (runtime.timeLeft <= 0) {
    return missionFail(mission, runtime, 'time-up', gameState);
  }
  const phase = mission.phases[runtime.phaseIndex];
  const playerPos = getPlayerPos(gameState);
  const inCar = !!(gameState && gameState.inCar);
  // ROUND 14 (W17) — airplane cargo legs: while flying, inCar is
  // false and vehicleId is null (the engine only reports cars), so
  // the plane reports inPlane + planeAirborne instead. A phase with
  // requiresVehicle 'plane' must be IN the plane; requiresLanded
  // additionally needs the plane on the ground.
  const inPlane = !!(gameState && (gameState.inPlane || gameState.vehicleId === 'plane'));
  const planeAirborne = !!(gameState && gameState.planeAirborne);
  // ROUND 8 — the engine reports the driven vehicle id when it knows it
  // (e.g. 'bus' on the bus route). When it does not report one, the plain
  // inCar check below applies instead — never fail a phase for a missing id.
  const vehicleId = (gameState && typeof gameState.vehicleId === 'string')
    ? gameState.vehicleId : null;
  runtime.hint = null;

  // --- ROUND 12 (W9) — REST phases (any mission) -----------------------
  // Go INTO a house, lie in your own bed and rest: health is restored
  // to 100 (same as W2 sleep()) and the mission advances / completes.
  // The engine reports resting via gameState.resting (held while the
  // player lies/sleeps, e.g. ~5 s after the life-panel Sleep tap) or a
  // one-frame gameState.rested pulse on the Sleep tap. Resting must be
  // CONTINUOUS for phase.restSeconds (default 3) — walking away resets
  // the dwell timer. The timer keeps running: rest before it runs out.
  if (phase.rest) {
    const resting = !!(gameState && (gameState.resting || gameState.rested));
    const atBed = playerPos && runtime.target &&
      posDistance(playerPos, runtime.target) <= (phase.radius || 3);
    // ROUND 12 (W13b — S11): the hint names the phase's own rest time
    // (3 s normally, 5 s in M10) — render it from the phase, never hardcode.
    const restHint = t('restHint').replace('{s}', String(phase.restSeconds || 3));
    if (atBed && resting) {
      runtime.restTimer = (runtime.restTimer || 0) + dt;
      runtime.hint = restHint;
      if (runtime.restTimer >= (phase.restSeconds || 3)) {
        const healthBefore = (gameState && typeof gameState.health === 'number')
          ? gameState.health : null;
        if (healthBefore !== null) gameState.health = 100;
        const emit = (gameState && typeof gameState.onEvent === 'function')
          ? gameState.onEvent
          : ((runtime && typeof runtime.onEvent === 'function') ? runtime.onEvent : null);
        if (emit) {
          emit({
            type: 'rested',
            missionId: mission.id,
            phaseId: phase.id,
            health: 100,
            healthRestored: healthBefore !== null ? 100 - healthBefore : null,
            message: t('rested'),
            messageUr: STRINGS.ur.rested,
          });
        }
        if (missionAdvance(mission, runtime, gameState)) {
          return missionComplete(mission, runtime, gameState);
        }
      }
    } else {
      runtime.restTimer = 0;
      runtime.hint = restHint;
    }
    const curPhase = mission.phases[runtime.phaseIndex] || phase; // ROUND 13 (W46): label from the CURRENT phase, not the stale binding
    return {
      status: 'active',
      missionId: mission.id,
      phaseIndex: runtime.phaseIndex,
      phaseLabel: curPhase.label,
      phaseLabelUr: curPhase.labelUr,
      timeLeft: runtime.timeLeft,
      timeTaken: runtime.timeTaken,
      target: runtime.target,
      hint: runtime.hint,
      restTimer: runtime.restTimer || 0,
      restSeconds: phase.restSeconds || 3,
      character: runtime.character || 'arslan',
    };
  }

  // --- Mission-specific rules -------------------------------------------
  if (mission.id === 'mission-3') {
    // Store Run: count items the engine reports, count guard spots.
    // Ayesha's limit is 4 spots (set in missionStart); everyone else 3.
    const limit = runtime.spottedLimit || 3;
    const collected = (gameState && typeof gameState.itemsCollected === 'number')
      ? gameState.itemsCollected : (runtime.collected || 0);
    runtime.collected = collected;
    if (gameState && gameState.spotted && !runtime._spottedLatched) {
      runtime._spottedLatched = true;
      runtime.spottedCount = (runtime.spottedCount || 0) + 1;
      runtime.hint = t('spotted');
      if (typeof gameState.onEvent === 'function') {
        gameState.onEvent({ type: 'spotted', count: runtime.spottedCount, limit, missionId: mission.id });
      }
    } else if (gameState && !gameState.spotted) {
      runtime._spottedLatched = false;
    }
    if (runtime.spottedCount >= limit) return missionFail(mission, runtime, 'spotted', gameState);
    if (phase.collectTarget) {
      // Collect phase: advance once the engine reports enough items.
      if (runtime.collected >= phase.collectTarget) {
        if (missionAdvance(mission, runtime, gameState)) {
          return missionComplete(mission, runtime, gameState);
        }
      }
    } else if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
      // Later Store Run phases (dodge / deliver / report): reach the marker.
      if (missionAdvance(mission, runtime, gameState)) {
        return missionComplete(mission, runtime, gameState);
      }
    }
  } else if (mission.id === 'mission-2' || mission.id === 'mission-4' || mission.id === 'mission-5' ||
    mission.id === 'mission-6' || mission.id === 'mission-7' || mission.id === 'mission-8' ||
    mission.id === 'mission-9' || mission.id === 'mission-10' || mission.id === 'mission-11' || mission.id === 'mission-12' || mission.id === 'mission-13' || mission.id === 'mission-14' || mission.id === 'mission-15' || mission.id === 'mission-16' || mission.id === 'mission-17' || mission.id === 'mission-18' || mission.id === 'mission-19' || mission.id === 'mission-20' || mission.id === 'mission-21' || mission.id === 'mission-22' || mission.id === 'mission-23') {
    // Driving legs: the target only counts while in a car (or, when a
    // phase names one, in that exact vehicle). Phases without
    // requiresCar (pickups, plan/meet) also count on foot.
    if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
      // ROUND 14 (W29) — M22 robbery phase: the vault grab only counts
      // once the alarm is actually ringing (gameState.wanted >= 1).
      // The engine raises wanted when the player triggers the robbery
      // at the vault (police.addStars(3)); until then the phase waits
      // with a hint instead of advancing for free.
      if (phase.requiresWanted && !(gameState && gameState.wanted >= 1)) {
        runtime.hint = 'Rob the vault first — the alarm must be ringing!';
      } else if (phase.requiresVehicle === 'plane') {
        // ROUND 14 (W17) — airplane cargo legs (see inPlane above):
        // the fly phase completes mid-air over the strip, the land
        // phase only once the plane has actually touched down.
        if (!inPlane) {
          runtime.hint = t('needPlane');
        } else if (phase.requiresLanded && planeAirborne) {
          runtime.hint = t('landPlane');
        } else if (missionAdvance(mission, runtime, gameState)) {
          return missionComplete(mission, runtime, gameState);
        }
      } else if (phase.requiresVehicle && vehicleId && vehicleId !== phase.requiresVehicle) {
        runtime.hint = phase.requiresVehicle === 'bus' ? t('needBus') : t('needVehicle');
      } else if (!inCar && phase.requiresCar) {
        runtime.hint = t('getInCar');
      } else if (missionAdvance(mission, runtime, gameState)) {
        return missionComplete(mission, runtime, gameState);
      }
    }
    // Taxi Rush: passenger waits at phase 0 (on foot is fine); the
    // drive to the Bazaar (phase 1) requires the car — handled above.
    // Street Race / Big Job / Cargo Run / Night Shift / Grand Tour:
    // all driving phases require the car.
  } else {
    // Mission 1 — First Delivery: reach the marker (on foot or driving).
    if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
      if (missionAdvance(mission, runtime, gameState)) {
        return missionComplete(mission, runtime, gameState);
      }
    }
  }

  const curPhase = mission.phases[runtime.phaseIndex] || phase; // ROUND 13 (W46): label from the CURRENT phase, not the stale binding
  return {
    status: 'active',
    missionId: mission.id,
    phaseIndex: runtime.phaseIndex,
    phaseLabel: curPhase.label,
    phaseLabelUr: curPhase.labelUr,
    timeLeft: runtime.timeLeft,
    timeTaken: runtime.timeTaken,
    target: runtime.target,
    hint: runtime.hint,
    collected: runtime.collected || 0,
    spottedCount: runtime.spottedCount || 0,
    spottedLimit: runtime.spottedLimit || 3,
    character: runtime.character || 'arslan',
  };
}

function missionComplete(mission, runtime, gameState) {
  runtime.status = 'complete';
  // ROUND 13 (W25 — timer bug): the clock stops EXACTLY at the win —
  // never a negative leftover. timeTaken keeps the true finish time.
  runtime.timeLeft = Math.max(0, runtime.timeLeft || 0);
  const stars = rateStars(mission.id, runtime.timeTaken);
  const bonus = getStarBonus(mission.id, stars);
  // ROUND 8 — STAGE COINS ARE ALREADY PAID. Every phase's stageCoins were
  // awarded immediately by the coordinator when the 'stage-complete'
  // event fired on missionAdvance. This total is ONLY mission.reward +
  // star bonus. Do NOT add stageCoins here — that would pay twice.
  // (Unlock bonus coins, e.g. M2's +100, are applied separately by
  // MissionSystem._onComplete from mission.unlocks — also NOT in total.)
  // ROUND 13 (W40): Bilal 'lucky' — +15% mission coins.
  const total = (runtime.character === 'bilal')
    ? mission.reward + bonus + Math.round(((mission.reward + bonus) * 15) / 100)
    : mission.reward + bonus;
  clearMarker(runtime.world);
  // ROUND 12 (W9): rain missions clear their weather at the end.
  restoreMissionWeather(mission, runtime);
  // ROUND 12 (W9): missions ARE the levels — completing this mission
  // UNLOCKS the next one in order. Name it so the UI can say so.
  const myIdx = MISSIONS.findIndex((m) => m.id === mission.id);
  const nextMission = myIdx >= 0 && myIdx + 1 < MISSIONS.length ? MISSIONS[myIdx + 1] : null;
  const result = {
    status: 'complete',
    missionId: mission.id,
    stars,
    reward: mission.reward,
    bonus,
    totalCoins: total,
    timeTaken: runtime.timeTaken,
    timeLeft: runtime.timeLeft,
    // ROUND 13 (W25 — reward bug): filled in by MissionSystem._onComplete
    // AFTER the grant lands, so the complete screen can show the true
    // post-grant balance. Until then they are null — never display them
    // as 0. _onComplete mutates this same object, so callers holding
    // the update() return value see the filled values.
    coinsBefore: null,
    coinsAfter: null,
    unlocks: mission.unlocks || {},
    nextMissionId: nextMission ? nextMission.id : null,
    nextMissionName: nextMission ? nextMission.name : null,
    unlockedNext: !!nextMission,
    message: t('missionWin'),
    messageUr: STRINGS.ur.missionWin,
  };
  if (gameState && typeof gameState.onEvent === 'function') {
    // ROUND 13 (W25 — reward bug): a throwing coordinator handler must
    // never swallow the grant. The emit is wrapped; MissionSystem.update
    // still receives this result and _onComplete still pays it.
    try {
      gameState.onEvent({ type: 'mission-complete', ...result });
    } catch (e) { /* display/handler failed — the grant below still lands */ }
  }
  return result;
}

function missionFail(mission, runtime, reason, gameState) {
  runtime.status = 'failed';
  runtime.failReason = reason || 'failed';
  // ROUND 13 (W25 — timer bug): time-up leaves timeLeft at exactly 0,
  // never negative, and it stays 0 (the runtime is terminal).
  runtime.timeLeft = Math.max(0, runtime.timeLeft || 0);
  clearMarker(runtime.world);
  // ROUND 12 (W9): a failed rain mission still clears its weather.
  restoreMissionWeather(mission, runtime);
  // ROUND 8 (Expansion 4) — the win/lose rule is explicit: finish before
  // the timer runs out = WIN; time-up = fail. The fail message says so.
  const isTimeUp = runtime.failReason === 'time-up';
  const result = {
    status: 'failed',
    missionId: mission.id,
    reason: runtime.failReason,
    timeTaken: runtime.timeTaken,
    message: isTimeUp ? t('timeUpFail') : t('missionFailed'),
    messageUr: isTimeUp ? STRINGS.ur.timeUpFail : STRINGS.ur.missionFailed,
  };
  const emit = (gameState && typeof gameState.onEvent === 'function')
    ? gameState.onEvent
    : ((runtime && typeof runtime.onEvent === 'function') ? runtime.onEvent : null);
  // ROUND 13 (W25 — reward bug): same throw-proofing as missionComplete —
  // a failing handler must never kill the fail result / the update return.
  if (emit) {
    try { emit({ type: 'mission-failed', ...result }); } catch (e) { /* ignore */ }
  }
  return result;
}

export const MISSIONS = [
  {
    id: 'mission-1',
    name: 'First Delivery',
    nameUr: 'پہلی ڈیلیوری',
    reward: 500,
    timer: 'short',
    timerSeconds: 300, // 10 min (ROUND 8: every mission is 10–15 min)
    location: 'downtown',
    unlockAfter: null,
    // ROUND 8 unlocks: { locations, vehicles, outfits, items, bonusCoins }.
    // Applied once, on completion, by MissionSystem._onComplete.
    unlocks: { locations: ['bazaar'], vehicles: ['taxi'] },
    description: 'Arslan\'s friend gives him his first job: meet him in Downtown, deliver a package to the Bazaar, bring a return parcel back through the Mall, then report back. Walk or drive — finish before the timer runs out to WIN.',
    descriptionUr: 'ارسلان کے دوست نے اسے پہلا کام دیا: ڈاؤن ٹاؤن میں ملیں، بازار پارسل پہنچائیں، مال سے واپسی پارسل لائیں، پھر رپورٹ کریں۔ پیدل یا گاڑی سے جائیں — وقت ختم ہونے سے پہلے مکمل کریں تو جیت آپ کی۔',
    objective: 'Meet your friend, deliver to the Bazaar, bring the return parcel via the Mall, report back.',
    objectiveUr: 'دوست سے ملیں، بازار پارسل پہنچائیں، مال سے واپسی پارسل لائیں، رپورٹ کریں۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm1-meet', target: new Vector3(3, 0, -50), radius: 4, stageCoins: 50, anim: 'talk' },
      { id: 'deliver-bazaar', label: 'Deliver the package — Bazaar', labelUr: 'پارسل پہنچائیں — بازار', location: 'bazaar', target: new Vector3(-110, 0, 5), radius: 5, stageCoins: 75 },
      { id: 'pickup-return', label: 'Pick up the return parcel — Bazaar', labelUr: 'واپسی پارسل اٹھائیں — بازار', location: 'bazaar', target: new Vector3(-140, 0, -8), radius: 5, stageCoins: 75 },
      { id: 'deliver-mall', label: 'Deliver the return parcel — Mall', labelUr: 'واپسی پارسل پہنچائیں — مال', location: 'mall', target: new Vector3(120, 0, 8), radius: 5, stageCoins: 100 },
      { id: 'report-back', label: 'Report back to your friend — Downtown', labelUr: 'دوست کو رپورٹ کریں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 30), radius: 4, stageCoins: 100 },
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
    timerSeconds: 300, // 10 min (ROUND 8: every mission is 10–15 min)
    location: 'bazaar',
    unlockAfter: 'mission-1',
    unlocks: { locations: ['beach'], bonusCoins: 100 },
    description: 'Three fares, one shift: pick up a passenger in Downtown, drive them to the Bazaar, then a Beach pickup to the Mall, then a last drop in Downtown. Drop-offs only count while you are in the car.',
    descriptionUr: 'تین سواریاں، ایک شفٹ: ڈاؤن ٹاؤن سے مسافر اٹھا کر بازار لے جائیں، پھر ساحل سے مسافر اٹھا کر مال، پھر آخری مسافر ڈاؤن ٹاؤن۔ مسافر تبھی پہنچے گا جب آپ گاڑی میں ہوں گے۔',
    objective: 'Three taxi fares: Downtown → Bazaar, Beach → Mall, then Downtown.',
    objectiveUr: 'تین ٹیکسی سواریاں: ڈاؤن ٹاؤن ← بازار، ساحل ← مال، پھر ڈاؤن ٹاؤن۔',
    phases: [
      { id: 'pickup', label: 'Pick up the passenger — Downtown', labelUr: 'مسافر کو اٹھائیں — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm2-pickup', target: new Vector3(-3, 0, 30), radius: 4, stageCoins: 50, anim: 'talk' },
      { id: 'dropoff-bazaar', label: 'Drive the passenger to the Bazaar', labelUr: 'مسافر کو بازار لے جائیں', location: 'bazaar', target: new Vector3(-115, 0, 0), radius: 5, requiresCar: true, stageCoins: 75 },
      { id: 'pickup-beach', label: 'Pick up the next passenger — Beach', labelUr: 'اگلا مسافر اٹھائیں — ساحل', location: 'beach', target: new Vector3(0, 0, 130), radius: 5, requiresCar: true, stageCoins: 75, anim: 'talk' },
      { id: 'dropoff-mall', label: 'Drive the passenger to the Mall', labelUr: 'مسافر کو مال لے جائیں', location: 'mall', target: new Vector3(120, 0, -8), radius: 5, requiresCar: true, stageCoins: 100 },
      { id: 'dropoff-downtown', label: 'Drop the last passenger — Downtown', labelUr: 'آخری مسافر کو اتاریں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, 45), radius: 5, requiresCar: true, stageCoins: 100 },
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
    timerSeconds: 600, // 15 min (ROUND 8: every mission is 10–15 min)
    location: 'mall',
    unlockAfter: 'mission-2',
    unlocks: { locations: ['mall'], items: ['water-blaster'] },
    description: 'Collect 3 items from the Mall shops, slip past the guards, deliver the goods to the Bazaar and report back. Guards are watching — if they spot you 3 times the job fails (4 times for Ayesha). Run away or hide; never hurt anyone.',
    descriptionUr: 'مال کی دکانوں سے 3 چیزیں لیں، گارڈ سے بچ کر نکلیں، سامان بازار پہنچائیں اور رپورٹ کریں۔ گارڈ نظر رکھ رہے ہیں — اگر انہوں نے آپ کو 3 بار دیکھ لیا تو کام ناکام ہو جائے گا (عائشہ کے لیے 4 بار)۔ بھاگ جائیں یا چھپ جائیں؛ کسی کو نقصان نہ پہنچائیں۔',
    objective: 'Collect 3 shop items, slip past the guards, deliver to the Bazaar, report back.',
    objectiveUr: 'دکانوں سے 3 چیزیں لیں، گارڈ سے بچیں، سامان بازار پہنچائیں، رپورٹ کریں۔',
    phases: [
      { id: 'collect-1', label: 'Collect item 1 — Mall', labelUr: 'پہلی چیز لیں — مال', location: 'mall', target: new Vector3(115, 0, 10), radius: 6, collectTarget: 1, stageCoins: 50 },
      { id: 'collect-2', label: 'Collect item 2 — Mall', labelUr: 'دوسری چیز لیں — مال', location: 'mall', target: new Vector3(140, 0, -5), radius: 6, collectTarget: 2, stageCoins: 75 },
      { id: 'collect-3', label: 'Collect item 3 — Mall', labelUr: 'تیسری چیز لیں — مال', location: 'mall', target: new Vector3(125, 0, 15), radius: 6, collectTarget: 3, stageCoins: 100 },
      { id: 'dodge-guards', label: 'Slip past the guards — Downtown', labelUr: 'گارڈ سے بچ کر نکلیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, -40), radius: 5, stageCoins: 100, anim: 'run' },
      { id: 'deliver-goods', label: 'Deliver the goods — Bazaar', labelUr: 'سامان پہنچائیں — بازار', location: 'bazaar', target: new Vector3(-110, 0, 0), radius: 5, stageCoins: 100 },
      { id: 'report-back', label: 'Report back — Downtown', labelUr: 'واپس رپورٹ کریں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 30), radius: 4, stageCoins: 75 },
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
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8: every mission is 10–15 min)
    location: 'downtown',
    unlockAfter: 'mission-3',
    unlocks: { vehicles: ['sports'] },
    description: 'Race to the checkpoints around the whole city, in order, in your car: Downtown, Beach, Bazaar, Mall, Village, then back to Downtown to finish. Hit every checkpoint before the timer runs out.',
    descriptionUr: 'گاڑی میں پورے شہر کے چیک پوائنٹس تک ترتیب سے دوڑیں: ڈاؤن ٹاؤن، ساحل، بازار، مال، گاؤں، پھر اختتام کے لیے واپس ڈاؤن ٹاؤن۔ وقت ختم ہونے سے پہلے ہر چیک پوائنٹ پار کریں۔',
    objective: 'Race through all checkpoints in order — in your car.',
    objectiveUr: 'تمام چیک پوائنٹس ترتیب سے پار کریں — گاڑی میں۔',
    phases: [
      { id: 'cp1', label: 'Checkpoint 1 — Downtown', labelUr: 'چیک پوائنٹ 1 — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm4-cp1', target: new Vector3(0, 0, -55), radius: 5, requiresCar: true, stageCoins: 75 },
      { id: 'cp2', label: 'Checkpoint 2 — Beach', labelUr: 'چیک پوائنٹ 2 — ساحل', location: 'beach', target: new Vector3(0, 0, 130), radius: 5, requiresCar: true, stageCoins: 100 },
      { id: 'cp3', label: 'Checkpoint 3 — Bazaar', labelUr: 'چیک پوائنٹ 3 — بازار', location: 'bazaar', target: new Vector3(-110, 0, 0), radius: 5, requiresCar: true, stageCoins: 100 },
      { id: 'cp4', label: 'Checkpoint 4 — Mall', labelUr: 'چیک پوائنٹ 4 — مال', location: 'mall', target: new Vector3(120, 0, 0), radius: 5, requiresCar: true, stageCoins: 100 },
      { id: 'cp5', label: 'Checkpoint 5 — Village', labelUr: 'چیک پوائنٹ 5 — گاؤں', location: 'village', target: new Vector3(0, 0, -130), radius: 5, requiresCar: true, stageCoins: 150 },
      { id: 'cp6', label: 'Finish — Downtown', labelUr: 'اختتام — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm4-cp6', target: new Vector3(0, 0, 0), radius: 5, requiresCar: true, stageCoins: 150 },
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
    timerSeconds: 900, // 15 min (ROUND 8: every mission is 10–15 min)
    location: 'village',
    unlockAfter: 'mission-4',
    unlocks: { locations: ['village'], outfits: ['outfit-blue-jacket'] },
    description: 'The heist-style final job. Plan with your friend, prep the gear at the Mall, recruit help in the Village, do the job — then escape the police through the Bazaar and reach the safehouse. Sara is your partner now. Finish this and the house + garage are yours.',
    descriptionUr: 'آخری بڑا کام۔ دوست کے ساتھ منصوبہ بنائیں، مال سے سامان تیار کریں، گاؤں سے مدد لیں، کام کریں — پھر پولیس سے بچ کر بازار سے ہوتے ہوئے محفوظ گھر پہنچیں۔ سارہ اب آپ کی ساتھی ہے۔ یہ مکمل کریں اور گھر + گیراج آپ کے ہیں۔',
    objective: 'Plan → prep → recruit → job → escape the police to the safehouse.',
    objectiveUr: 'منصوبہ → تیاری → مدد → کام → پولیس سے بچ کر محفوظ گھر پہنچیں۔',
    phases: [
      { id: 'plan', label: 'Plan: meet your friend — Downtown', labelUr: 'منصوبہ: دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm5-plan', target: new Vector3(-3, 0, -30), radius: 4, stageCoins: 100, anim: 'talk' },
      { id: 'prep', label: 'Prep: collect the gear — Mall', labelUr: 'تیاری: سامان لیں — مال', location: 'mall', target: new Vector3(120, 0, 10), radius: 5, stageCoins: 150 },
      { id: 'recruit', label: 'Recruit help — Village', labelUr: 'مدد لیں — گاؤں', location: 'village', target: new Vector3(0, 0, -130), radius: 5, stageCoins: 150, anim: 'talk' },
      { id: 'job', label: 'Job: the bank — Downtown', labelUr: 'کام: بینک — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm5-job', target: new Vector3(4, 0, 40), radius: 5, stageCoins: 200 },
      { id: 'escape-1', label: 'Escape: lose the police — Bazaar', labelUr: 'فرار: پولیس سے بچیں — بازار', location: 'bazaar', target: new Vector3(-110, 0, 0), radius: 5, requiresCar: true, stageCoins: 200, anim: 'run' },
      { id: 'escape-2', label: 'Escape: through the Village', labelUr: 'فرار: گاؤں سے ہوتے ہوئے', location: 'village', target: new Vector3(0, 0, -110), radius: 5, requiresCar: true, stageCoins: 200, anim: 'run' },
      { id: 'safehouse', label: 'Escape: reach the safehouse', labelUr: 'فرار: محفوظ گھر پہنچیں', location: 'village', markerKey: 'm5-safehouse', target: new Vector3(-9, 0, 72), radius: 6, requiresCar: true, stageCoins: 200 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-6',
    name: 'Cargo Run',
    nameUr: 'کارگو رن',
    reward: 1500,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8: every mission is 10–15 min)
    location: 'port',
    unlockAfter: 'mission-5',
    unlocks: { locations: ['airport', 'port'], vehicles: ['truck'] },
    description: 'Haul cargo across the big map: pick up a load at the Port, deliver it to the Airport, pick up a second load there and deliver it to the University, then return Downtown. Any car can haul it — finish the run and the Cargo Truck is yours, free.',
    descriptionUr: 'بڑے نقشے پر کارگو لے جائیں: بندرگاہ سے سامان اٹھا کر ایئرپورٹ پہنچائیں، وہاں سے دوسرا سامان اٹھا کر یونیورسٹی پہنچائیں، پھر ڈاؤن ٹاؤن واپس آئیں۔ کوئی بھی گاڑی چلے گی — کام مکمل کریں اور کارگو ٹرک مفت آپ کا۔',
    objective: 'Port → Airport → University, then return Downtown.',
    objectiveUr: 'بندرگاہ ← ایئرپورٹ ← یونیورسٹی، پھر ڈاؤن ٹاؤن واپس۔',
    phases: [
      { id: 'pickup-port', label: 'Pick up the cargo — Port', labelUr: 'کارگو اٹھائیں — بندرگاہ', location: 'port', markerKey: 'm6-pickup-port', target: new Vector3(350, 0, 0), radius: 6, requiresCar: true, stageCoins: 150, anim: 'talk' },
      { id: 'deliver-airport', label: 'Deliver the cargo — Airport', labelUr: 'کارگو پہنچائیں — ایئرپورٹ', location: 'airport', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'pickup-airport', label: 'Pick up the second load — Airport', labelUr: 'دوسرا سامان اٹھائیں — ایئرپورٹ', location: 'airport', target: new Vector3(155, 0, -195), radius: 6, requiresCar: true, stageCoins: 150, anim: 'talk' },
      { id: 'deliver-university', label: 'Deliver the load — University', labelUr: 'سامان پہنچائیں — یونیورسٹی', location: 'university', target: new Vector3(-270, 0, -270), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'return-downtown', label: 'Return to Downtown', labelUr: 'ڈاؤن ٹاؤن واپس آئیں', location: 'downtown', target: new Vector3(0, 0, 0), radius: 5, requiresCar: true, stageCoins: 200 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-7',
    name: 'Night Shift',
    nameUr: 'رات کی شفٹ',
    reward: 2000,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8: every mission is 10–15 min)
    requiresNight: true, // ROUND 13 (W38 — M7 night gate): only starts at night (see isNightNow)
    location: 'stadium',
    unlockAfter: 'mission-6',
    unlocks: { locations: ['university', 'stadium', 'industrial'], outfits: ['outfit-sportswear'] },
    description: 'Night deliveries across the city: pick up in Downtown after dark, deliver to the Stadium, the Industrial Area and the University, pick up one more load in the Industrial Area and bring it home to Downtown. The city lights are on — drive safe.',
    descriptionUr: 'رات کو شہر بھر میں ڈیلیوری: اندھیرے کے بعد ڈاؤن ٹاؤن سے سامان اٹھائیں، اسٹیڈیم، صنعتی علاقے اور یونیورسٹی پہنچائیں، صنعتی علاقے سے ایک اور سامان اٹھا کر ڈاؤن ٹاؤن لائیں۔ شہر کی روشنیاں جل رہی ہیں — احتیاط سے گاڑی چلائیں۔',
    objective: 'Night deliveries: Stadium → Industrial → University, then home.',
    objectiveUr: 'رات کی ڈیلیوری: اسٹیڈیم ← صنعتی علاقہ ← یونیورسٹی، پھر گھر۔',
    phases: [
      { id: 'pickup-night', label: 'Pick up the night load — Downtown', labelUr: 'رات کا سامان اٹھائیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, -20), radius: 4, stageCoins: 100, anim: 'talk' },
      { id: 'deliver-stadium', label: 'Deliver — Stadium (night)', labelUr: 'پہنچائیں — اسٹیڈیم (رات)', location: 'stadium', target: new Vector3(270, 0, 270), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-industrial', label: 'Deliver — Industrial Area (night)', labelUr: 'پہنچائیں — صنعتی علاقہ (رات)', location: 'industrial', target: new Vector3(-290, 0, 270), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-university', label: 'Deliver — University (night)', labelUr: 'پہنچائیں — یونیورسٹی (رات)', location: 'university', target: new Vector3(-270, 0, -270), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'pickup-industrial', label: 'Pick up the last load — Industrial', labelUr: 'آخری سامان اٹھائیں — صنعتی علاقہ', location: 'industrial', target: new Vector3(-300, 0, 290), radius: 6, requiresCar: true, stageCoins: 200, anim: 'talk' },
      { id: 'dropoff-downtown', label: 'Bring it home — Downtown', labelUr: 'گھر لائیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 40), radius: 5, requiresCar: true, stageCoins: 200 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-8',
    name: 'Grand Tour',
    nameUr: 'گرینڈ ٹور',
    reward: 8000,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8: every mission is 10–15 min)
    location: 'downtown',
    unlockAfter: 'mission-7',
    unlocks: { outfits: ['outfit-traditional', 'outfit-legend'] },
    description: 'The finale: one drive through ALL 10 districts of Grand City, in order — Downtown, Bazaar, Beach, Mall, Village, Airport, Port, University, Stadium, Industrial. Hit every checkpoint before the timer runs out and you are a Grand City Legend.',
    descriptionUr: 'آخری مشن: گرینڈ سٹی کے تمام 10 علاقوں سے ایک سفر، ترتیب سے — ڈاؤن ٹاؤن، بازار، ساحل، مال، گاؤں، ایئرپورٹ، بندرگاہ، یونیورسٹی، اسٹیڈیم، صنعتی علاقہ۔ وقت ختم ہونے سے پہلے ہر چیک پوائنٹ پار کریں اور آپ گرینڈ سٹی لیجنڈ بن جائیں۔',
    objective: 'Drive through ALL 10 districts in order — the Grand Tour.',
    objectiveUr: 'تمام 10 علاقوں سے ترتیب سے گزریں — گرینڈ ٹور۔',
    phases: [
      { id: 'tour-downtown', label: 'Checkpoint 1 — Downtown', labelUr: 'چیک پوائنٹ 1 — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 0), radius: 5, requiresCar: true, stageCoins: 100 },
      { id: 'tour-bazaar', label: 'Checkpoint 2 — Bazaar', labelUr: 'چیک پوائنٹ 2 — بازار', location: 'bazaar', target: new Vector3(-125, 0, 0), radius: 5, requiresCar: true, stageCoins: 150 },
      { id: 'tour-beach', label: 'Checkpoint 3 — Beach', labelUr: 'چیک پوائنٹ 3 — ساحل', location: 'beach', target: new Vector3(0, 0, 145), radius: 5, requiresCar: true, stageCoins: 150 },
      { id: 'tour-mall', label: 'Checkpoint 4 — Mall', labelUr: 'چیک پوائنٹ 4 — مال', location: 'mall', target: new Vector3(130, 0, 0), radius: 5, requiresCar: true, stageCoins: 150 },
      { id: 'tour-village', label: 'Checkpoint 5 — Village', labelUr: 'چیک پوائنٹ 5 — گاؤں', location: 'village', target: new Vector3(0, 0, -145), radius: 5, requiresCar: true, stageCoins: 150 },
      { id: 'tour-airport', label: 'Checkpoint 6 — Airport', labelUr: 'چیک پوائنٹ 6 — ایئرپورٹ', location: 'airport', target: new Vector3(145, 0, -195), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'tour-port', label: 'Checkpoint 7 — Port', labelUr: 'چیک پوائنٹ 7 — بندرگاہ', location: 'port', target: new Vector3(360, 0, 0), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'tour-university', label: 'Checkpoint 8 — University', labelUr: 'چیک پوائنٹ 8 — یونیورسٹی', location: 'university', target: new Vector3(-280, 0, -280), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'tour-stadium', label: 'Checkpoint 9 — Stadium', labelUr: 'چیک پوائنٹ 9 — اسٹیڈیم', location: 'stadium', target: new Vector3(280, 0, 280), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'tour-industrial', label: 'Checkpoint 10 — Industrial Area (FINISH)', labelUr: 'چیک پوائنٹ 10 — صنعتی علاقہ (اختتام)', location: 'industrial', target: new Vector3(-300, 0, 280), radius: 6, requiresCar: true, stageCoins: 200 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-9',
    name: 'Mountain Peak Run',
    nameUr: 'پہاڑ کی چوٹی',
    reward: 2500,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8 rule: every mission is 10–15 min)
    location: 'mountains',
    unlockAfter: 'mission-8',
    unlocks: { locations: ['mountains'], bonusCoins: 200 },
    description: 'The mountains are calling: meet your friend in Downtown, drive to the mountain base camp north of the Village, climb to the north ridge viewpoint below the tallest peak, cross to the west ridge viewpoint, deliver the summit parcel back in the Village — then go home and REST in your own bed to recover. The peaks sit outside the city, so the viewpoints are at their feet, inside the map.',
    descriptionUr: 'پہاڑ بلا رہے ہیں: ڈاؤن ٹاؤن میں دوست سے ملیں، گاؤں کے شمال میں پہاڑی بیس کیمپ تک گاڑی چلائیں، سب سے اونچی چوٹی کے نیچے شمالی نظارہ گاہ تک چڑھیں، مغربی نظارہ گاہ تک جائیں، چوٹی کا پارسل گاؤں میں پہنچائیں — پھر گھر جا کر اپنے بستر پر آرام کریں۔ چوٹیاں شہر سے باہر ہیں، اس لیے نظارہ گاہیں ان کے دامن میں، نقشے کے اندر ہیں۔',
    objective: 'Base camp → north ridge → west ridge → deliver in the Village → rest at home.',
    objectiveUr: 'بیس کیمپ ← شمالی نظارہ گاہ ← مغربی نظارہ گاہ ← گاؤں میں ڈیلیوری ← گھر آرام۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'drive-base', label: 'Drive to the mountain base camp — Village north', labelUr: 'پہاڑی بیس کیمپ تک گاڑی چلائیں — گاؤں کے شمال', location: 'village', markerKey: 'm9-base', target: new Vector3(0, 0, -300), radius: 6, requiresCar: true, stageCoins: 200 }, // ROUND 14 (W6): W24 markerKey spec phase 1 of 3 — live marker now pins the baked base camp (0,-300), not the village centre (0,-145), 155 m off
      { id: 'view-north', label: 'Climb to the north ridge viewpoint', labelUr: 'شمالی نظارہ گاہ تک چڑھیں', location: 'mountains', target: new Vector3(0, 0, -415), radius: 6, stageCoins: 250, anim: 'walk' },
      { id: 'view-west', label: 'Reach the west ridge viewpoint', labelUr: 'مغربی نظارہ گاہ تک پہنچیں', location: 'mountains', target: new Vector3(-400, 0, -150), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'deliver-village', label: 'Deliver the summit parcel — Village', labelUr: 'چوٹی کا پارسل پہنچائیں — گاؤں', location: 'village', target: new Vector3(0, 0, -145), radius: 5, stageCoins: 200 },
      { id: 'rest-home', label: 'Rest in your own bed — Home', labelUr: 'اپنے بستر پر آرام کریں — گھر', location: 'village', target: new Vector3(-61.6, 0, -128.45), radius: 3, rest: true, restSeconds: 3, restHouse: 'own', stageCoins: 150, anim: 'sit' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-10',
    name: 'Rainy Night Rest',
    nameUr: 'بارش کی رات آرام',
    reward: 1200,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8 rule: every mission is 10–15 min)
    location: 'downtown',
    unlockAfter: 'mission-9',
    weather: 'rain', // ROUND 12 (W9): this whole mission happens IN the rain
    unlocks: { locations: ['cinema', 'park', 'cricket'] },
    description: 'A rainy night in Grand City: meet Sara in Downtown in the rain, pick up medicine at the Pharmacy, shelter from the rain at the Grand Cinema, drive home through the rain — then SLEEP in your own bed until morning. Rest restores your health to full. When the rain ends, night falls slowly, like the city after a storm.',
    descriptionUr: 'گرینڈ سٹی میں بارش کی رات: بارش میں ڈاؤن ٹاؤن میں سارہ سے ملیں، فارمیسی سے دوا لیں، گرینڈ سینما میں بارش سے بچیں، بارش میں گاڑی چلا کر گھر آئیں — پھر اپنے بستر پر صبح تک سوئیں۔ آرام سے صحت پوری بحال ہوتی ہے۔ بارش ختم ہونے پر رات آہستہ آہستہ آتی ہے، جیسے طوفان کے بعد شہر۔',
    objective: 'Meet Sara → pharmacy → shelter at the cinema → drive home in the rain → sleep.',
    objectiveUr: 'سارہ سے ملیں ← فارمیسی ← سینما میں پناہ ← بارش میں گھر ← سوئیں۔',
    phases: [
      { id: 'meet-sara', label: 'Meet Sara in the rain — Downtown', labelUr: 'بارش میں سارہ سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(8, 0, 20), radius: 4, stageCoins: 100, anim: 'talk' },
      { id: 'pickup-medicine', label: 'Pick up the medicine — Pharmacy', labelUr: 'دوا لیں — فارمیسی', location: 'downtown', markerKey: 'm10-pharmacy', target: new Vector3(-10.5, 0, -88), radius: 4, stageCoins: 150 }, // ROUND 14 (W6): W24 markerKey spec phase 2 of 3 — live marker now pins the pharmacy (-10.5,-88), not the downtown centre (0,0), 88.6 m off
      { id: 'shelter-cinema', label: 'Shelter from the rain — Grand Cinema', labelUr: 'بارش سے بچیں — گرینڈ سینما', location: 'cinema', target: new Vector3(250, 0, -105), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'drive-home', label: 'Drive home through the rain', labelUr: 'بارش میں گاڑی چلا کر گھر آئیں', location: 'village', markerKey: 'm10-home', target: new Vector3(-60, 0, -134), radius: 5, requiresCar: true, stageCoins: 150 }, // ROUND 14 (W6): W24 markerKey spec phase 3 of 3 — live marker now pins home (-60,-134), not the village centre (0,-145), 61 m off
      { id: 'sleep-home', label: 'Sleep in your own bed — rest until morning', labelUr: 'اپنے بستر پر سوئیں — صبح تک آرام', location: 'village', target: new Vector3(-61.6, 0, -128.45), radius: 3, rest: true, restSeconds: 5, restHouse: 'own', stageCoins: 200, anim: 'sit' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 13 (W9) — MISSION 11: GRAND PEAK SUMMIT. The 2nd mountain
    // mission, on the REAL Grand Peak trail (city-terrain.js, W8): the
    // 54-point spiral trail from the trailhead board (312,-195) to the
    // summit deck (370,-195), 28 m up. Trail survey (terrainHeight):
    // ~0.65 km, mean grade 4.67%, only 1 of 53 steps over 8% (the final
    // ~5 m step onto the summit deck, 11.8%). The spur to SUMMIT 2
    // (340,-262) is 75–82% grade — NOT a mission target; its deck
    // exists, but no phase sends the player up that cliff.
    // Phase targets carry y = terrainHeight(x,z): the player rides the
    // terrain (characters.js groundHeight), and missionUpdate measures
    // 3D distance — a y=0 summit target would sit 28 m below the
    // player and could never complete. Climb phases have NO requiresCar,
    // so the M2–M11 driving-leg branch counts them on foot.
    id: 'mission-11',
    name: 'Grand Peak Summit',
    nameUr: 'گرینڈ پیک چوٹی',
    reward: 2500,
    timer: 'big',
    timerSeconds: 900, // 15 min (ROUND 8 rule: every mission is 10–15 min)
    location: 'mountains',
    unlockAfter: 'mission-10',
    unlocks: { bonusCoins: 250 },
    description: 'The real climb: meet your friend in Downtown, drive to the Grand Peak trailhead, then climb the mountain trail on foot — halfway up, high on the trail, below the summit — and plant the flag on the Grand Peak viewpoint deck, 28 metres up. The trail is long but gentle; take it step by step and the summit is yours.',
    descriptionUr: 'اصل چڑھائی: ڈاؤن ٹاؤن میں دوست سے ملیں، گرینڈ پیک پگڈنڈی تک گاڑی چلائیں، پھر پہاڑی پگڈنڈی پیدل چڑھیں — آدھا راستہ، اونچا، چوٹی کے نیچے — اور 28 میٹر اونچے گرینڈ پیک نظارہ گاہ پر جھنڈا لگائیں۔ پگڈنڈی لمبی ہے مگر آسان؛ قدم بہ قدم چڑھیں اور چوٹی آپ کی۔',
    objective: 'Drive to the trailhead → climb the trail on foot → plant the flag at the summit.',
    objectiveUr: 'پگڈنڈی تک گاڑی چلائیں ← پگڈنڈی پیدل چڑھیں ← چوٹی پر جھنڈا لگائیں۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'drive-trailhead', label: 'Drive to the Grand Peak trailhead', labelUr: 'گرینڈ پیک پگڈنڈی تک گاڑی چلائیں', location: 'mountains', target: new Vector3(312, 0, -195), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'climb-mid', label: 'Climb the trail — halfway up', labelUr: 'پگڈنڈی چڑھیں — آدھا راستہ', location: 'mountains', target: new Vector3(362.4, 7.6, -160), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'climb-high', label: 'Keep climbing — high on the trail', labelUr: 'چڑھتے رہیں — پگڈنڈی پر اونچا', location: 'mountains', target: new Vector3(350.6, 19.4, -188.3), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'climb-near-summit', label: 'Almost there — below the summit', labelUr: 'بس پہنچ گئے — چوٹی کے نیچے', location: 'mountains', target: new Vector3(362.6, 25.1, -203.8), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'plant-flag', label: 'Plant the flag at the summit — Grand Peak (28 m)', labelUr: 'چوٹی پر جھنڈا لگائیں — گرینڈ پیک (28 میٹر)', location: 'mountains', target: new Vector3(370, 28, -195), radius: 5, stageCoins: 300 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
// ROUND 13 (W35 — missions 12-15, merged from missions-r13b.js).
  {
    // ROUND 13 (W35) — MISSION 12: BEACH RESCUE. The sea-view mission:
    // meet your friend in Downtown, drive to the beach boardwalk, then
    // run the sand on foot to two swimmers in trouble and bring them
    // to the lifeguard point. Small mission (5 phases, 350 m route)
    // so it gets the 5-minute timer — never a 10-minute one.
    // No phase targets the water or a boat: rescue points are on the
    // sand (terrainHeight 0), 15+ m clear of both beach umbrellas.
    id: 'mission-12',
    name: 'Beach Rescue',
    nameUr: 'ساحل پر بچاؤ',
    reward: 1800,
    timer: 'short',
    timerSeconds: 300, // 5 min — SMALL mission (5 phases, 350 m)
    location: 'promenade',
    unlockAfter: 'mission-11',
    unlocks: { locations: ['promenade'], bonusCoins: 150 },
    description: 'Trouble at the beach: meet your friend in Downtown, drive to the sea-view promenade, then run across the sand on foot — two swimmers need help. Reach them fast, then bring them to the lifeguard point and report back. The boats are moored nearby, but the rescue is on the sand.',
    descriptionUr: 'ساحل پر مصیبت: ڈاؤن ٹاؤن میں دوست سے ملیں، سمندر کنارہ سیر گاہ تک گاڑی چلائیں، پھر ریت پر پیدل دوڑیں — دو تیراکوں کو مدد چاہیے۔ جلدی ان تک پہنچیں، پھر انہیں لائف گارڈ پوائنٹ تک لائیں اور رپورٹ کریں۔ کشتیاں قریب کھڑی ہیں، مگر بچاؤ ریت پر ہے۔',
    objective: 'Drive to the beach → help both swimmers on the sand → lifeguard point.',
    objectiveUr: 'ساحل تک گاڑی چلائیں ← ریت پر دونوں تیراکوں کی مدد کریں ← لائف گارڈ پوائنٹ۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'drive-beach', label: 'Drive to the beach promenade', labelUr: 'ساحل کی سیر گاہ تک گاڑی چلائیں', location: 'promenade', target: new Vector3(0, 0, 118), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'rescue-swimmer-1', label: 'Help the first swimmer — sand', labelUr: 'پہلے تیراک کی مدد کریں — ریت', location: 'promenade', target: new Vector3(-40, 0, 140), radius: 5, stageCoins: 250, anim: 'run' },
      { id: 'rescue-swimmer-2', label: 'Help the second swimmer — sand', labelUr: 'دوسرے تیراک کی مدد کریں — ریت', location: 'promenade', target: new Vector3(35, 0, 148), radius: 5, stageCoins: 250, anim: 'run' },
      { id: 'lifeguard-point', label: 'Bring them to the lifeguard point — Beach', labelUr: 'انہیں لائف گارڈ پوائنٹ تک لائیں — ساحل', location: 'promenade', target: new Vector3(-10, 0, 125), radius: 5, stageCoins: 250, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 13 (W35) — MISSION 13: FOREST TRAIL. The jungle mission on
    // the ground that exists today: the village tree belt (x -56..56,
    // z -170..-122), the densest tree stand in the game. Drive to the
    // forest edge, then walk the trail on foot between the trees —
    // deep in, further in, out to the clearing north of the belt —
    // and report back on the village path. Trail targets sit on the
    // clear z=-162 line between the tree rows (>= 7 m from any trunk,
    // >= 8 m from any house centre). 6 phases on foot -> BIG, 600 s.
    // W31's dedicated forest has NOT landed yet; when it does, the
    // coordinator may re-point these targets to the real forest.
    id: 'mission-13',
    name: 'Forest Trail',
    nameUr: 'جنگل کی پگڈنڈی',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600, // 10 min — BIG by phase count (6), short route
    location: 'forest',
    unlockAfter: 'mission-12',
    unlocks: { locations: ['forest'], bonusCoins: 200 },
    description: 'A walk in the trees: meet your friend in Downtown, drive to the forest edge behind the Village, then follow the trail on foot between the tall trees — deep in, further in, out to the clearing — and report back on the village path. Walk, do not drive: the trail is for feet only.',
    descriptionUr: 'درختوں میں چہل قدمی: ڈاؤن ٹاؤن میں دوست سے ملیں، گاؤں کے پیچھے جنگل کے کنارے تک گاڑی چلائیں، پھر اونچے درختوں کے درمیان پگڈنڈی پیدل چلیں — اندر، اور اندر، کھلی جگہ تک — اور گاؤں کے راستے پر واپس رپورٹ کریں۔ پیدل چلیں، گاڑی نہیں: پگڈنڈی صرف پیروں کے لیے ہے۔',
    objective: 'Drive to the forest edge → walk the trail on foot → clearing → report back.',
    objectiveUr: 'جنگل کے کنارے تک گاڑی چلائیں ← پگڈنڈی پیدل چلیں ← کھلی جگہ ← واپس رپورٹ کریں۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'drive-forest-edge', label: 'Drive to the forest edge — Village', labelUr: 'جنگل کے کنارے تک گاڑی چلائیں — گاؤں', location: 'forest', target: new Vector3(0, 0, -160), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'trail-deep-1', label: 'Follow the trail — deep in the trees', labelUr: 'پگڈنڈی چلیں — درختوں کے اندر', location: 'forest', target: new Vector3(-40, 0, -162), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'trail-deep-2', label: 'Further in — between the tall trees', labelUr: 'اور اندر — اونچے درختوں کے درمیان', location: 'forest', target: new Vector3(32, 0, -162), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'trail-clearing', label: 'Reach the clearing — north of the trees', labelUr: 'کھلی جگہ تک پہنچیں — درختوں کے شمال', location: 'forest', target: new Vector3(0, 0, -180), radius: 5, stageCoins: 250, anim: 'walk' },
      { id: 'report-village', label: 'Report back — Village path', labelUr: 'واپس رپورٹ کریں — گاؤں کا راستہ', location: 'village', target: new Vector3(0, 0, -145), radius: 5, stageCoins: 200, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 13 (W35) — MISSION 14: NIGHT DELIVERY. A SECOND night
    // mission, separate from M7 Night Shift: different stops (Mall ->
    // Cinema -> Port promenade -> Airport -> Downtown), different
    // route (975 m). It does NOT touch M7's night gate in index.html
    // and adds no gate of its own. timeOfDay: 'night' is ADVISORY
    // data for W34 / the coordinator: when the day/night cycle lands,
    // set night at M14 start and restore it after — the mission plays
    // correctly without it, like any other delivery mission.
    id: 'mission-14',
    name: 'Night Delivery',
    nameUr: 'رات کی ڈیلیوری',
    reward: 2200,
    timer: 'big',
    timerSeconds: 900, // 15 min — BIG (5 phases, 975 m cross-map route)
    location: 'downtown',
    unlockAfter: 'mission-13',
    timeOfDay: 'night',
    unlocks: { bonusCoins: 200 },
    description: 'A second night run — not the Night Shift, a new one: pick up a late parcel at the Mall after dark, deliver it to the Grand Cinema, then to the Port promenade, then to the Airport, and bring the last parcel home to Downtown. The city lights are on — drive safe.',
    descriptionUr: 'رات کی دوسری ڈیلیوری — نائٹ شفٹ نہیں، نئی والی: اندھیرے کے بعد مال سے دیر کا پارسل اٹھائیں، گرینڈ سینما پہنچائیں، پھر بندرگاہ کی سیر گاہ، پھر ایئرپورٹ، اور آخری پارسل ڈاؤن ٹاؤن گھر لائیں۔ شہر کی روشنیاں جل رہی ہیں — احتیاط سے گاڑی چلائیں۔',
    objective: 'Night deliveries: Mall → Cinema → Port → Airport, then home.',
    objectiveUr: 'رات کی ڈیلیوری: مال ← سینما ← بندرگاہ ← ایئرپورٹ، پھر گھر۔',
    phases: [
      { id: 'pickup-mall', label: 'Pick up the late parcel — Mall (night)', labelUr: 'دیر کا پارسل اٹھائیں — مال (رات)', location: 'mall', target: new Vector3(120, 0, 8), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'deliver-cinema', label: 'Deliver — Grand Cinema (night)', labelUr: 'پہنچائیں — گرینڈ سینما (رات)', location: 'cinema', target: new Vector3(250, 0, -105), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-port', label: 'Deliver — Port promenade (night)', labelUr: 'پہنچائیں — بندرگاہ کی سیر گاہ (رات)', location: 'port', target: new Vector3(340, 0, 10), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-airport', label: 'Deliver — Airport (night)', labelUr: 'پہنچائیں — ایئرپورٹ (رات)', location: 'airport', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'return-downtown', label: 'Bring the last parcel home — Downtown', labelUr: 'آخری پارسل گھر لائیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 30), radius: 5, requiresCar: true, stageCoins: 150 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 13 (W35) — MISSION 15: GRAND CITY TOUR — TRAIN, METRO &
    // FERRY. The finale: meet your friend, then cross the whole city
    // by its new transport — the train station stair base at West
    // Central, the metro stair bases at Downtown North and Airport
    // North, the ferry piers at the Beach and the Port — and finish
    // back in Downtown. Station targets are the EXACT stair bases
    // from city-rail.js stationPositions() (ground level, where the
    // player walks in); ferry targets are the pier ROOTS on sand
    // (z=162 — the sea AABB blocks walking past z=165 until the W18
    // walkway patch lands, so no target sits past it). 7 phases,
    // 2,384 m route -> BIG, 900 s. The biggest single 3-star total
    // of the new four (6,200) — a finale should pay like one.
    id: 'mission-15',
    name: 'Grand City Tour — Train, Metro & Ferry',
    nameUr: 'گرینڈ سٹی ٹور — ٹرین، میٹرو اور فیری',
    reward: 3000,
    timer: 'big',
    timerSeconds: 900, // 15 min — BIG (7 phases, 2,384 m)
    location: 'downtown',
    unlockAfter: 'mission-14',
    unlocks: { locations: ['rail', 'ferry'], bonusCoins: 300 },
    description: 'The grand finale — see the whole city by its new transport: meet your friend in Downtown, reach the train station at West Central, the metro stations at Downtown North and Airport North, then the ferry piers at the Beach and the Port, and finish back in Downtown. Train, metro, ferry — one tour, all of Grand City.',
    descriptionUr: 'آخری بڑا ٹور — نئی سواریوں سے پورا شہر دیکھیں: ڈاؤن ٹاؤن میں دوست سے ملیں، مغربی وسطی ٹرین اسٹیشن، ڈاؤن ٹاؤن نارتھ اور ایئرپورٹ نارتھ میٹرو اسٹیشن، پھر ساحل اور بندرگاہ فیری گھاٹ، اور اختتام واپس ڈاؤن ٹاؤن۔ ٹرین، میٹرو، فیری — ایک ٹور، پورا گرینڈ سٹی۔',
    objective: 'Train station → 2 metro stations → 2 ferry piers → finish Downtown.',
    objectiveUr: 'ٹرین اسٹیشن ← 2 میٹرو اسٹیشن ← 2 فیری گھاٹ ← اختتام ڈاؤن ٹاؤن۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'train-west-central', label: 'Reach the train station — West Central', labelUr: 'ٹرین اسٹیشن پہنچیں — مغربی وسطی', location: 'rail', target: new Vector3(-406.6, 0, 38), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'metro-downtown-north', label: 'Reach the metro station — Downtown North', labelUr: 'میٹرو اسٹیشن پہنچیں — ڈاؤن ٹاؤن نارتھ', location: 'rail', target: new Vector3(38, 0, -406.6), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'metro-airport-north', label: 'Reach the metro station — Airport North', labelUr: 'میٹرو اسٹیشن پہنچیں — ایئرپورٹ نارتھ', location: 'rail', target: new Vector3(298, 0, -406.6), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'ferry-beach-pier', label: 'Reach the ferry pier — Beach', labelUr: 'فیری گھاٹ پہنچیں — ساحل', location: 'ferry', target: new Vector3(130, 0, 162), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'ferry-port-pier', label: 'Reach the ferry pier — Port', labelUr: 'فیری گھاٹ پہنچیں — بندرگاہ', location: 'ferry', target: new Vector3(270, 0, 162), radius: 6, requiresCar: true, stageCoins: 250 },
      { id: 'finale-downtown', label: 'Finish the grand tour — Downtown', labelUr: 'گرینڈ ٹور ختم کریں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(0, 0, 0), radius: 6, requiresCar: true, stageCoins: 300 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W10) — MISSION 16: SEA RESCUE. The first BOAT mission:
    // meet your friend, drive to the west beach fishing boat, sail out
    // to a stranded swimmer in the open sea, and bring them back to
    // Beach Pier. The sea phases are POSITION-only (no requiresCar —
    // any boat works; the fishing boat is the intended one, moored at
    // (-180,168), 6 m from the phase-2 target). The swimmer at (0,200)
    // sits in open water — the sea AABBs block walking past z=165, so
    // the player MUST be on a boat (the fixed playerPosVec follows the
    // boat, so the radius check works while sailing). 4 phases, route
    // ~580 m (265 m road + 183 m sail + 132 m sail) -> SMALL, 300 s.
    // markerKeys pin the exact baked targets (M1/M4/M5/M6 audit
    // pattern): without them, phase 1 would fall through to the
    // downtown centre (0,0) and phase 2 to the promenade. Requires
    // 'mission-16' in the missionUpdate driving-legs list below, so
    // phase 2's requiresCar is enforced.
    id: 'mission-16',
    name: 'Sea Rescue',
    nameUr: 'سمندر میں بچاؤ',
    reward: 2000,
    timer: 'short',
    timerSeconds: 300, // 5 min — SMALL mission (4 phases, ~580 m)
    location: 'promenade',
    unlockAfter: 'mission-15',
    unlocks: { locations: ['promenade'], bonusCoins: 200 },
    description: 'Trouble out at sea: meet your friend in Downtown, drive to the west beach fishing boat, then sail out to a stranded swimmer in the open sea — reach them fast, and bring them back to Beach Pier. The rescue is on the water: board the fishing boat and sail.',
    descriptionUr: 'سمندر میں مصیبت: ڈاؤن ٹاؤن میں دوست سے ملیں، مغربی ساحل کی ماہی گیری کشتی تک گاڑی چلائیں، پھر کھلے سمندر میں پھنسے تیراک تک کشتی چلائیں — جلدی ان تک پہنچیں، اور انہیں واپس بیچ گھاٹ تک لائیں۔ بچاؤ پانی پر ہے: ماہی گیری کشتی پر سوار ہوں اور چلائیں۔',
    objective: 'Drive to the fishing boat → sail to the swimmer → bring them to Beach Pier.',
    objectiveUr: 'ماہی گیری کشتی تک گاڑی چلائیں ← تیراک تک کشتی چلائیں ← انہیں بیچ گھاٹ تک لائیں۔',
    phases: [
      { id: 'meet-friend', label: 'Meet your friend — Downtown', labelUr: 'دوست سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm16-meet', target: new Vector3(5, 0, -30), radius: 4, stageCoins: 150, anim: 'talk' },
      { id: 'drive-fishing-boat', label: 'Drive to the fishing boat — West Beach', labelUr: 'ماہی گیری کشتی تک گاڑی چلائیں — مغربی ساحل', location: 'promenade', markerKey: 'm16-boat', target: new Vector3(-180, 0, 162), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'sail-swimmer', label: 'Sail to the stranded swimmer — open sea', labelUr: 'پھنسے تیراک تک کشتی چلائیں — کھلا سمندر', location: 'promenade', markerKey: 'm16-swimmer', target: new Vector3(0, 0, 200), radius: 6, stageCoins: 300, anim: 'run' },
      { id: 'return-pier', label: 'Bring the swimmer back — Beach Pier', labelUr: 'تیراک کو واپس لائیں — بیچ گھاٹ', location: 'promenade', markerKey: 'm16-pier', target: new Vector3(130, 0, 178), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W17) — AIRPLANE CARGO, M17 USA / New York. 6 phases
    // (scope update 3 Dec ~16:23 PKT — TWO airports): the first
    // cargo flight hops Airport 1 → South Airport 2 and LANDS there
    // (a practice landing before the international leg — the fly
    // phase itself carries requiresLanded, so it completes only on
    // touchdown), then flies on to New York. Route ~1600 m (drive
    // 60 m + fly ~590 m + fly ~900 m + land/taxi + deliver) with
    // climbs, so BIG: timer 'medium', 600 s. 3-star threshold is
    // 240 s (drive ~30 s + load ~10 s + fly+land ~50 s + fly ~30 s
    // + land/taxi ~30 s + deliver ~15 s — generous). Reward 2000,
    // 3-star bonus 1000, stage sum 1550 -> 3-star total 4550.
    // The Statue of Liberty (60 m) + Art Deco skyline stand at the
    // strip's west end, 12+ m clear of the approach line; the plane
    // flies AROUND them, never over (ceiling 60 m). markerKeys pin
    // the exact baked targets (M16 audit pattern).
    id: 'mission-17',
    name: 'Cargo Flight: New York',
    nameUr: 'کارگو پرواز: نیو یارک',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600, // 10 min — BIG mission (6 phases, ~1600 m, climbs)
    location: 'usa-newyork',
    unlockAfter: 'mission-16',
    unlocks: { locations: ['usa-newyork'], bonusCoins: 200 },
    description: 'Grand City needs goods in New York! Pick up the cargo at the Airport depot, load it on the big cargo plane, fly to the South Airport and land there, then fly across the world to New York — past the Statue of Liberty and the tall skyscrapers — land gently on the runway and deliver the cargo at the terminal.',
    descriptionUr: 'گرینڈ سٹی کو نیو یارک میں سامان چاہیے! ایئرپورٹ ڈپو سے کارگو اٹھائیں، بڑے کارگو جہاز پر لادیں، ساؤتھ ایئرپورٹ کی طرف پرواز کریں اور وہاں اتریں، پھر دنیا بھر کی پرواز کر کے نیو یارک جائیں — مجسمہ آزادی اور اونچی عمارتوں کے پاس سے — رن وے پر آہستہ سے اتریں اور ٹرمینل پر کارگو پہنچائیں۔',
    objective: 'Pick up cargo → load the plane → fly to South Airport and land → fly to New York → land → deliver.',
    objectiveUr: 'کارگو اٹھائیں ← جہاز پر لادیں ← ساؤتھ ایئرپورٹ پرواز کریں اور اتریں ← نیو یارک پرواز کریں ← اتریں ← پہنچائیں۔',
    phases: [
      { id: 'drive-airport', label: 'Drive to the Airport cargo depot', labelUr: 'ایئرپورٹ کارگو ڈپو تک گاڑی چلائیں', location: 'airport', markerKey: 'm17-depot', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'load-plane', label: 'Load the cargo on the plane', labelUr: 'کارگو جہاز پر لادیں', location: 'airport', markerKey: 'm17-load', target: new Vector3(182, 0, -150), radius: 6, stageCoins: 200, anim: 'talk' },
      { id: 'fly-airport2', label: 'Fly to South Airport and land', labelUr: 'ساؤتھ ایئرپورٹ کی طرف پرواز کریں اور اتریں', location: 'airport2', markerKey: 'm17-airport2', target: new Vector3(-60, 0, 370), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'fly-usa', label: 'Fly to New York — USA', labelUr: 'نیو یارک کی طرف پرواز کریں — امریکہ', location: 'usa-newyork', markerKey: 'm17-fly', target: new Vector3(382, 0, -360), radius: 6, requiresCar: true, requiresVehicle: 'plane', stageCoins: 250 },
      { id: 'land-usa', label: 'Land on the New York runway', labelUr: 'نیو یارک رن وے پر اتریں', location: 'usa-newyork', markerKey: 'm17-land', target: new Vector3(382, 0, -360), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'deliver-usa', label: 'Deliver the cargo — New York terminal', labelUr: 'کارگو پہنچائیں — نیو یارک ٹرمینل', location: 'usa-newyork', markerKey: 'm17-deliver', target: new Vector3(400, 0, -360), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W17) — AIRPLANE CARGO, M18 UK / London. Same shape
    // as M17 (5 phases, ~1070 m, BIG, 600 s, 3-star total 4250).
    // Big Ben (60 m) + Tower Bridge stand at the strip's west end,
    // clear of the approach line; the London Eye wheel stands east.
    id: 'mission-18',
    name: 'Cargo Flight: London',
    nameUr: 'کارگو پرواز: لندن',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'uk-london',
    unlockAfter: 'mission-17',
    unlocks: { locations: ['uk-london'], bonusCoins: 200 },
    description: 'London is waiting for Grand City goods! Pick up the cargo at the Airport depot, load it on the big cargo plane, fly to London — past Big Ben, Tower Bridge and the London Eye — land gently on the runway and deliver the cargo at the terminal.',
    descriptionUr: 'لندن کو گرینڈ سٹی کا سامان چاہیے! ایئرپورٹ ڈپو سے کارگو اٹھائیں، بڑے کارگو جہاز پر لادیں، لندن کی طرف پرواز کریں — بگ بین، ٹاور برج اور لندن آئی کے پاس سے — رن وے پر آہستہ سے اتریں اور ٹرمینل پر کارگو پہنچائیں۔',
    objective: 'Pick up cargo → load the plane → fly to London → land → deliver.',
    objectiveUr: 'کارگو اٹھائیں ← جہاز پر لادیں ← لندن پرواز کریں ← اتریں ← پہنچائیں۔',
    phases: [
      { id: 'drive-airport', label: 'Drive to the Airport cargo depot', labelUr: 'ایئرپورٹ کارگو ڈپو تک گاڑی چلائیں', location: 'airport', markerKey: 'm18-depot', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'load-plane', label: 'Load the cargo on the plane', labelUr: 'کارگو جہاز پر لادیں', location: 'airport', markerKey: 'm18-load', target: new Vector3(182, 0, -150), radius: 6, stageCoins: 200, anim: 'talk' },
      { id: 'fly-uk', label: 'Fly to London — UK', labelUr: 'لندن کی طرف پرواز کریں — برطانیہ', location: 'uk-london', markerKey: 'm18-fly', target: new Vector3(-382, 0, -360), radius: 6, requiresCar: true, requiresVehicle: 'plane', stageCoins: 250 },
      { id: 'land-uk', label: 'Land on the London runway', labelUr: 'لندن رن وے پر اتریں', location: 'uk-london', markerKey: 'm18-land', target: new Vector3(-382, 0, -360), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'deliver-uk', label: 'Deliver the cargo — London terminal', labelUr: 'کارگو پہنچائیں — لندن ٹرمینل', location: 'uk-london', markerKey: 'm18-deliver', target: new Vector3(-400, 0, -360), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W17) — AIRPLANE CARGO, M19 Saudi Arabia / Riyadh.
    // Same shape as M17 (5 phases, ~1070 m, BIG, 600 s, 3-star
    // total 4250). The Kingdom Centre Tower (~100 m, arch + sky-
    // bridge) stands east of the strip, 18 m clear of the approach
    // line — the plane flies around it, never over.
    id: 'mission-19',
    name: 'Cargo Flight: Riyadh',
    nameUr: 'کارگو پرواز: ریاض',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'saudi-riyadh',
    unlockAfter: 'mission-18',
    unlocks: { locations: ['saudi-riyadh'], bonusCoins: 200 },
    description: 'Riyadh needs Grand City goods! Pick up the cargo at the Airport depot, load it on the big cargo plane, fly to Riyadh — past the Kingdom Centre Tower with its great arch — land gently on the runway and deliver the cargo at the terminal.',
    descriptionUr: 'ریاض کو گرینڈ سٹی کا سامان چاہیے! ایئرپورٹ ڈپو سے کارگو اٹھائیں، بڑے کارگو جہاز پر لادیں، ریاض کی طرف پرواز کریں — کنگڈم سینٹر ٹاور کی بڑی محراب کے پاس سے — رن وے پر آہستہ سے اتریں اور ٹرمینل پر کارگو پہنچائیں۔',
    objective: 'Pick up cargo → load the plane → fly to Riyadh → land → deliver.',
    objectiveUr: 'کارگو اٹھائیں ← جہاز پر لادیں ← ریاض پرواز کریں ← اتریں ← پہنچائیں۔',
    phases: [
      { id: 'drive-airport', label: 'Drive to the Airport cargo depot', labelUr: 'ایئرپورٹ کارگو ڈپو تک گاڑی چلائیں', location: 'airport', markerKey: 'm19-depot', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'load-plane', label: 'Load the cargo on the plane', labelUr: 'کارگو جہاز پر لادیں', location: 'airport', markerKey: 'm19-load', target: new Vector3(182, 0, -150), radius: 6, stageCoins: 200, anim: 'talk' },
      { id: 'fly-saudi', label: 'Fly to Riyadh — Saudi Arabia', labelUr: 'ریاض کی طرف پرواز کریں — سعودی عرب', location: 'saudi-riyadh', markerKey: 'm19-fly', target: new Vector3(-382, 0, 370), radius: 6, requiresCar: true, requiresVehicle: 'plane', stageCoins: 250 },
      { id: 'land-saudi', label: 'Land on the Riyadh runway', labelUr: 'ریاض رن وے پر اتریں', location: 'saudi-riyadh', markerKey: 'm19-land', target: new Vector3(-382, 0, 370), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'deliver-saudi', label: 'Deliver the cargo — Riyadh terminal', labelUr: 'کارگو پہنچائیں — ریاض ٹرمینل', location: 'saudi-riyadh', markerKey: 'm19-deliver', target: new Vector3(-400, 0, 370), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W17) — AIRPLANE CARGO, M20 Canada / Toronto. Same
    // shape as M17 (5 phases, ~1070 m, BIG, 600 s, 3-star total
    // 4250). The CN Tower (~120 m, tallest of the four) stands
    // west of the strip, clear of the approach line — fly around
    // it, never over. M20 was the last mission until W29 added M21–M22.
    id: 'mission-20',
    name: 'Cargo Flight: Toronto',
    nameUr: 'کارگو پرواز: ٹورنٹو',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'canada-toronto',
    unlockAfter: 'mission-19',
    unlocks: { locations: ['canada-toronto'], bonusCoins: 200 },
    description: 'Toronto is waiting for Grand City goods! Pick up the cargo at the Airport depot, load it on the big cargo plane, fly to Toronto — past the mighty CN Tower — land gently on the runway and deliver the cargo at the terminal.',
    descriptionUr: 'ٹورنٹو کو گرینڈ سٹی کا سامان چاہیے! ایئرپورٹ ڈپو سے کارگو اٹھائیں، بڑے کارگو جہاز پر لادیں، ٹورنٹو کی طرف پرواز کریں — زبردست سی این ٹاور کے پاس سے — رن وے پر آہستہ سے اتریں اور ٹرمینل پر کارگو پہنچائیں۔',
    objective: 'Pick up cargo → load the plane → fly to Toronto → land → deliver.',
    objectiveUr: 'کارگو اٹھائیں ← جہاز پر لادیں ← ٹورنٹو پرواز کریں ← اتریں ← پہنچائیں۔',
    phases: [
      { id: 'drive-airport', label: 'Drive to the Airport cargo depot', labelUr: 'ایئرپورٹ کارگو ڈپو تک گاڑی چلائیں', location: 'airport', markerKey: 'm20-depot', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'load-plane', label: 'Load the cargo on the plane', labelUr: 'کارگو جہاز پر لادیں', location: 'airport', markerKey: 'm20-load', target: new Vector3(182, 0, -150), radius: 6, stageCoins: 200, anim: 'talk' },
      { id: 'fly-canada', label: 'Fly to Toronto — Canada', labelUr: 'ٹورنٹو کی طرف پرواز کریں — کینیڈا', location: 'canada-toronto', markerKey: 'm20-fly', target: new Vector3(382, 0, 370), radius: 6, requiresCar: true, requiresVehicle: 'plane', stageCoins: 250 },
      { id: 'land-canada', label: 'Land on the Toronto runway', labelUr: 'ٹورنٹو رن وے پر اتریں', location: 'canada-toronto', markerKey: 'm20-land', target: new Vector3(382, 0, 370), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'deliver-canada', label: 'Deliver the cargo — Toronto terminal', labelUr: 'کارگو پہنچائیں — ٹورنٹو ٹرمینل', location: 'canada-toronto', markerKey: 'm20-deliver', target: new Vector3(400, 0, 370), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W29) — BANK, M21 CASH DELIVERY (lawful). Owner scope
    // change 3 Dec ~17:30 PKT: banks are the most important thing, so
    // the bank missions must SHOW the bank properly. This one takes the
    // player INSIDE Grand City Bank (Mall, 110..130, -70..-54): meet
    // the bank agent downtown, drive to the bank, walk in to the
    // counter (cashier behind it), carry the cash case to the vault
    // door, then report to the manager in the manager room — the full
    // interior, with the guard, the cashier, the manager and a queuing
    // customer all visible. 5 phases, ~150 m driving + on-foot bank
    // walk, timer 'medium' 600 s. 3-star threshold 240 s (0.4 x 600).
    // Reward 2000, 3-star bonus 1000, stage sum 1250 -> 3-star total
    // 4250 (same as M18–M20). Unlock chain M20 -> M21 -> M22.
    id: 'mission-21',
    name: 'Cash Delivery: Grand City Bank',
    nameUr: 'نقد رقم کی ترسیل: گرینڈ سٹی بینک',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'mall',
    unlockAfter: 'mission-20',
    unlocks: { locations: ['mall'], bonusCoins: 200 },
    description: 'Grand City Bank needs cash delivered — safely! Meet the bank agent in Downtown, pick up the cash case, drive to Grand City Bank at the Mall, walk inside past the security guard to the counter, carry the case to the vault door, then report to the manager in the manager room. See the whole bank: counter, cashier, vault and manager office.',
    descriptionUr: 'گرینڈ سٹی بینک کو نقد رقم محفوظ طریقے سے پہنچانی ہے! ڈاؤن ٹاؤن میں بینک ایجنٹ سے ملیں، نقد رقم کا کیس اٹھائیں، مال والے گرینڈ سٹی بینک تک گاڑی چلائیں، سیکیورٹی گارڈ کے پاس سے اندر کاؤنٹر تک جائیں، کیس والٹ کے دروازے تک لے جائیں، پھر مینیجر کے کمرے میں مینیجر کو رپورٹ کریں۔ پورا بینک دیکھیں: کاؤنٹر، کیشیئر، والٹ اور مینیجر کا دفتر۔',
    objective: 'Meet the agent → drive to Grand City Bank → counter → vault door → report to the manager.',
    objectiveUr: 'ایجنٹ سے ملیں ← گرینڈ سٹی بینک گاڑی چلائیں ← کاؤنٹر ← والٹ کا دروازہ ← مینیجر کو رپورٹ کریں۔',
    phases: [
      { id: 'meet-agent', label: 'Meet the bank agent — Downtown', labelUr: 'بینک ایجنٹ سے ملیں — ڈاؤن ٹاؤن', location: 'downtown', markerKey: 'm21-agent', target: new Vector3(8, 0, 30), radius: 4, stageCoins: 200, anim: 'talk' },
      { id: 'drive-bank', label: 'Drive to Grand City Bank — Mall', labelUr: 'گرینڈ سٹی بینک تک گاڑی چلائیں — مال', location: 'mall', markerKey: 'm21-bank', target: new Vector3(120, 0, -50), radius: 5, requiresCar: true, stageCoins: 250 },
      { id: 'enter-counter', label: 'Walk inside to the bank counter', labelUr: 'اندر جا کر بینک کاؤنٹر تک پہنچیں', location: 'mall', markerKey: 'm21-counter', target: new Vector3(120, 0, -61), radius: 3, stageCoins: 250, anim: 'talk' },
      { id: 'vault-door', label: 'Carry the cash case to the vault door', labelUr: 'نقد رقم کا کیس والٹ کے دروازے تک لے جائیں', location: 'mall', markerKey: 'm21-vault', target: new Vector3(127, 0, -64), radius: 3, stageCoins: 300, anim: 'talk' },
      { id: 'report-manager', label: 'Report to the manager — manager room', labelUr: 'مینیجر کو رپورٹ کریں — مینیجر کا کمرہ', location: 'mall', markerKey: 'm21-manager', target: new Vector3(113, 0, -67), radius: 3, stageCoins: 250, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 14 (W29) — BANK, M22 BANK ROBBERY (mission form of the
    // free-roam robbery in city-banks.js — same flow, same caps, same
    // wanted rules). Rob Awam Bank (Bazaar, -150..-130, -70..-54):
    // drive there, walk in to the counter, then the vault grab only
    // counts once the alarm is ringing (phase requiresWanted — the
    // engine raises wanted by 3 stars when the player triggers the
    // robbery at the vault, vault door opens, +1500 coins), then
    // escape the police through the Village to the safehouse (the
    // same safehouse as M5, (-9,72)). 5 phases, timer 'medium' 600 s,
    // 3-star threshold 240 s. Reward 2000, 3-star bonus 1000, stage
    // sum 1250 -> 3-star total 4250. Unlock chain M21 -> M22; M22 was
    // the LAST mission until R15 W8 added M23 (Spain / Barcelona).
    id: 'mission-22',
    name: 'Bank Robbery: Awam Bank',
    nameUr: 'بینک ڈکیتی: عوام بینک',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'bazaar',
    unlockAfter: 'mission-21',
    unlocks: { locations: ['bazaar'], bonusCoins: 200 },
    description: 'The big one: rob Awam Bank in the Bazaar! Drive to the bank, walk inside past the guard to the counter, grab the cash from the vault — the alarm will ring and the police will come after you with 3 wanted stars — then escape through the Village and reach the safehouse. If the police catch you, the stolen cash is gone.',
    descriptionUr: 'سب سے بڑا کام: بازار والے عوام بینک کو لوٹیں! بینک تک گاڑی چلائیں، گارڈ کے پاس سے اندر کاؤنٹر تک جائیں، والٹ سے نقد رقم اٹھائیں — الارم بجے گا اور پولیس 3 ستاروں کے ساتھ آپ کے پیچھے آئے گی — پھر گاؤں سے ہوتے ہوئے فرار ہو کر محفوظ گھر پہنچیں۔ اگر پولیس نے پکڑ لیا تو چرائے ہوئے سکے چلے جائیں گے۔',
    objective: 'Drive to Awam Bank → counter → rob the vault → escape the police → reach the safehouse.',
    objectiveUr: 'عوام بینک گاڑی چلائیں ← کاؤنٹر ← والٹ لوٹیں ← پولیس سے بچیں ← محفوظ گھر پہنچیں۔',
    phases: [
      { id: 'drive-bank', label: 'Drive to Awam Bank — Bazaar', labelUr: 'عوام بینک تک گاڑی چلائیں — بازار', location: 'bazaar', markerKey: 'm22-bank', target: new Vector3(-140, 0, -50), radius: 5, requiresCar: true, stageCoins: 200 },
      { id: 'enter-counter', label: 'Walk inside to the bank counter', labelUr: 'اندر جا کر بینک کاؤنٹر تک پہنچیں', location: 'bazaar', markerKey: 'm22-counter', target: new Vector3(-140, 0, -61), radius: 3, stageCoins: 250, anim: 'talk' },
      { id: 'rob-vault', label: 'Rob the vault — grab the cash!', labelUr: 'والٹ لوٹیں — نقد رقم اٹھائیں!', location: 'bazaar', markerKey: 'm22-vault', target: new Vector3(-133, 0, -64), radius: 3, requiresWanted: true, stageCoins: 300, anim: 'run' },
      { id: 'escape-village', label: 'Escape the police — through the Village', labelUr: 'پولیس سے بچیں — گاؤں سے ہوتے ہوئے', location: 'village', markerKey: 'm22-escape', target: new Vector3(0, 0, -110), radius: 5, requiresCar: true, stageCoins: 250, anim: 'run' },
      { id: 'safehouse', label: 'Escape: reach the safehouse', labelUr: 'فرار: محفوظ گھر پہنچیں', location: 'village', markerKey: 'm5-safehouse', target: new Vector3(-9, 0, 72), radius: 6, requiresCar: true, stageCoins: 250 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    // ROUND 15 (W8) — AIRPLANE CARGO, M23 Spain / Barcelona. The 5th
    // airplane cargo mission (owner order 3 Dec ~18:19 PKT, deferred
    // from R14). Same shape as M18–M20 (5 phases, ~1070 m, BIG,
    // 600 s, 3-star total 4250): drive to the depot, load the plane,
    // fly to Barcelona, land, deliver. The airfield is the WEST-EDGE
    // CENTRE (-382,0) — all four corners are taken — N–S strip,
    // approached from the south heading north along x=-382 (0
    // colliders within 20 m of the approach, probe r15-w8-notes.md
    // §2). The Sagrada Familia (~60 m, spire forest + gold cross)
    // stands east of the strip, 37 m off the approach line — the
    // plane flies around it, never over. M23 is the LAST mission:
    // 23 of 23. Unlock chain M22 -> M23.
    id: 'mission-23',
    name: 'Cargo Flight: Barcelona',
    nameUr: 'کارگو پرواز: بارسلونا',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'spain-barcelona',
    unlockAfter: 'mission-22',
    unlocks: { locations: ['spain-barcelona'], bonusCoins: 200 },
    description: 'Barcelona is waiting for Grand City goods! Pick up the cargo at the Airport depot, load it on the big cargo plane, fly to Barcelona — past the soaring spires of the Sagrada Familia — land gently on the runway and deliver the cargo at the terminal. The final flight!',
    descriptionUr: 'بارسلونا کو گرینڈ سٹی کا سامان چاہیے! ایئرپورٹ ڈپو سے کارگو اٹھائیں، بڑے کارگو جہاز پر لادیں، بارسلونا کی طرف پرواز کریں — ساگراڈا فیمیلیا کے اونچے میناروں کے پاس سے — رن وے پر آہستہ سے اتریں اور ٹرمینل پر کارگو پہنچائیں۔ آخری پرواز!',
    objective: 'Pick up cargo → load the plane → fly to Barcelona → land → deliver.',
    objectiveUr: 'کارگو اٹھائیں ← جہاز پر لادیں ← بارسلونا پرواز کریں ← اتریں ← پہنچائیں۔',
    phases: [
      { id: 'drive-airport', label: 'Drive to the Airport cargo depot', labelUr: 'ایئرپورٹ کارگو ڈپو تک گاڑی چلائیں', location: 'airport', markerKey: 'm23-depot', target: new Vector3(145, 0, -185), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'load-plane', label: 'Load the cargo on the plane', labelUr: 'کارگو جہاز پر لادیں', location: 'airport', markerKey: 'm23-load', target: new Vector3(182, 0, -150), radius: 6, stageCoins: 200, anim: 'talk' },
      { id: 'fly-spain', label: 'Fly to Barcelona — Spain', labelUr: 'بارسلونا کی طرف پرواز کریں — سپین', location: 'spain-barcelona', markerKey: 'm23-fly', target: new Vector3(-382, 0, 0), radius: 6, requiresCar: true, requiresVehicle: 'plane', stageCoins: 250 },
      { id: 'land-spain', label: 'Land on the Barcelona runway', labelUr: 'بارسلونا رن وے پر اتریں', location: 'spain-barcelona', markerKey: 'm23-land', target: new Vector3(-382, 0, 0), radius: 6, requiresCar: true, requiresVehicle: 'plane', requiresLanded: true, stageCoins: 300 },
      { id: 'deliver-spain', label: 'Deliver the cargo — Barcelona terminal', labelUr: 'کارگو پہنچائیں — بارسلونا ٹرمینل', location: 'spain-barcelona', markerKey: 'm23-deliver', target: new Vector3(-364, 0, 0), radius: 6, stageCoins: 300, anim: 'talk' },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-24',
    name: 'Margalla Mountain Drive',
    nameUr: 'مارگلہ پہاڑی ڈرائیو',
    reward: 2000,
    timer: 'medium',
    timerSeconds: 600,
    location: 'mountains',
    unlockAfter: 'mission-23',
    unlocks: { locations: ['mountains'], bonusCoins: 300 },
    description: 'Drive the Margalla Pass end to end: enter at the west gate, climb the contour road to the 7 m summit viewpoint, cross the saddle above Margalla Town, and descend the east flank to the east gate.',
    descriptionUr: 'مارگلہ پاس کو ایک سرے سے دوسرے سرے تک چلائیں: مغربی گیٹ سے داخل ہوں، پہاڑی سڑک سے 7 میٹر اونچی چوٹی نظارہ گاہ تک چڑھیں، مارگلہ ٹاؤن کے اوپر گزرگاہ سے گزریں، اور مشرقی ڈھلوان سے مشرقی گیٹ تک اتریں۔',
    objective: 'West gate → summit viewpoint → saddle → east gate.',
    objectiveUr: 'مغربی گیٹ ← چوٹی نظارہ گاہ ← گزرگاہ ← مشرقی گیٹ۔',
    phases: [
      { id: 'drive-pass-west', label: 'Drive to the Margalla Pass west gate', labelUr: 'مارگلہ پاس مغربی گیٹ تک گاڑی چلائیں', location: 'mountains', markerKey: 'margalla-pass-west', target: new Vector3(-280, 0, -312), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'climb-pass-view', label: 'Climb the pass road to the summit viewpoint', labelUr: 'پاس سڑک سے چوٹی نظارہ گاہ تک چڑھیں', location: 'mountains', markerKey: 'margalla-pass-view', target: new Vector3(-146.6, 7, -386.4), radius: 6, requiresCar: true, stageCoins: 300 },
      { id: 'cross-pass-saddle', label: 'Cross the saddle above Margalla Town', labelUr: 'مارگلہ ٹاؤن کے اوپر سے گزریں', location: 'mountains', markerKey: 'margalla-pass-saddle', target: new Vector3(10, 3, -399), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'descend-pass-east', label: 'Descend the east flank to the east gate', labelUr: 'مشرقی ڈھلوان سے مشرقی گیٹ تک اتریں', location: 'mountains', markerKey: 'margalla-pass-east', target: new Vector3(282, 0, -312), radius: 6, requiresCar: true, stageCoins: 300 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-25',
    name: 'Three Mosques Tour',
    nameUr: 'تین مسجدوں کا دورہ',
    reward: 1500,
    timer: 'medium',
    timerSeconds: 600,
    location: 'mountains',
    unlockAfter: 'mission-24',
    unlocks: { locations: ['mountains'], bonusCoins: 250 },
    description: 'Visit all three new mosques: Faisal Mosque at the foot of the Margalla Hills, then the White Dome Mosque and the Green Dome Mosque in Margalla Town.',
    descriptionUr: 'تینوں نئی مسجدوں جائیں: مارگلہ پہاڑیوں کے دامن میں فیصل مسجد، پھر مارگلہ ٹاؤن میں سفید گنبد مسجد اور سبز گنبد مسجد۔',
    objective: 'Faisal Mosque → White Dome Mosque → Green Dome Mosque.',
    objectiveUr: 'فیصل مسجد ← سفید گنبد مسجد ← سبز گنبد مسجد۔',
    phases: [
      { id: 'visit-faisal', label: 'Visit Faisal Mosque', labelUr: 'فیصل مسجد جائیں', location: 'mountains', markerKey: 'mosque-faisal', target: new Vector3(-105, 0, -326), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'visit-white-dome', label: 'Visit the White Dome Mosque', labelUr: 'سفید گنبد مسجد جائیں', location: 'mountains', markerKey: 'mosque-white-dome', target: new Vector3(45, 0, -315), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'visit-green-dome', label: 'Visit the Green Dome Mosque', labelUr: 'سبز گنبد مسجد جائیں', location: 'mountains', markerKey: 'mosque-green-dome', target: new Vector3(-5, 0, -344), radius: 6, requiresCar: true, stageCoins: 200 },
    ],
    start(runtime) { return missionStart(this, runtime); },
    update(dt, gameState, runtime) { return missionUpdate(this, dt, gameState, runtime); },
    complete(runtime, gameState) { return missionComplete(this, runtime, gameState); },
    fail(runtime, reason) { return missionFail(this, runtime, reason); },
  },
  {
    id: 'mission-26',
    name: 'Margalla Town Delivery',
    nameUr: 'مارگلہ ٹاؤن ڈیلیوری',
    reward: 1500,
    timer: 'medium',
    timerSeconds: 600,
    location: 'mountains',
    unlockAfter: 'mission-25',
    unlocks: { locations: ['mountains'], bonusCoins: 200 },
    description: 'Deliver supplies to Margalla Town: the main street, the green fields by the Green Dome Mosque, and back to Faisal Mosque.',
    descriptionUr: 'مارگلہ ٹاؤن سامان پہنچائیں: مین سٹریٹ، سبز گنبد مسجد کے پاس سبز کھیت، اور فیصل مسجد واپس۔',
    objective: 'Main street → green fields → Faisal Mosque.',
    objectiveUr: 'مین سٹریٹ ← سبز کھیت ← فیصل مسجد۔',
    phases: [
      { id: 'deliver-town', label: 'Deliver to Margalla Town main street', labelUr: 'مارگلہ ٹاؤن مین سٹریٹ پر سامان پہنچائیں', location: 'mountains', markerKey: 'margalla-town', target: new Vector3(20, 0, -336), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-fields', label: 'Deliver to the green fields', labelUr: 'سبز کھیتوں تک سامان پہنچائیں', location: 'mountains', markerKey: 'margalla-fields', target: new Vector3(-30, 0, -348), radius: 6, requiresCar: true, stageCoins: 200 },
      { id: 'deliver-faisal', label: 'Finish at Faisal Mosque', labelUr: 'فیصل مسجد پر ختم کریں', location: 'mountains', markerKey: 'mosque-faisal', target: new Vector3(-105, 0, -326), radius: 6, requiresCar: true, stageCoins: 200 },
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
// ROUND 8 — VEHICLE UNLOCKS (garage UI helpers for the coordinator).
// Prices mirror vehicles.js VEHICLE_STATS — keep the two in sync.
// A vehicle is FREE (price 0) when it is unlocked via a mission
// (state.unlockedVehicles) or already owned (state.ownedVehicles), or
// when its base price is 0 (sedan / bike). vehicles.js buyCar is
// another worker's file — this module never touches it; the coordinator
// calls getVehiclePrice() before offering a vehicle in the garage UI.
// ---------------------------------------------------------------------------
export const VEHICLE_PRICES = {
  sedan: 0, taxi: 400, sports: 600, coupe: 800, truck: 1200, bike: 0,
  // Worker F, Round 8: rickshaw is FREE (parked at (-100, 10)).
  rickshaw: 0,
};

export function isVehicleUnlocked(state, id) {
  if (!id || !(id in VEHICLE_PRICES)) return false;
  if (VEHICLE_PRICES[id] === 0) return true; // sedan / bike are free
  const unlocked = Array.isArray(state && state.unlockedVehicles) ? state.unlockedVehicles : [];
  const owned = Array.isArray(state && state.ownedVehicles) ? state.ownedVehicles : [];
  return unlocked.includes(id) || owned.includes(id);
}

export function getVehiclePrice(state, id) {
  if (!id || !(id in VEHICLE_PRICES)) return null;
  if (isVehicleUnlocked(state, id)) return 0;
  const price = VEHICLE_PRICES[id];
  // ROUND 13 (W40): Usman 'dealer' — vehicles 15% cheaper.
  return (state && state.character === 'usman') ? Math.round(price * 0.85) : price;
}

// ROUND 8 — Ayesha's haggler discount: 20% off every purchase while
// state.character === 'ayesha'. Used by buyItem() + buyStreetItem().
export function getDiscountedPrice(price, state) {
  if (state && state.character === 'ayesha') return Math.round(price * 0.8);
  return price;
}

// ---------------------------------------------------------------------------
// ROUND 8 — SIDE TASKS (repeatable, small coins; startable from the
// phone / menu — the coordinator wires the UI and awards coins from
// the 'task-complete' event, exactly like missions). A task is a
// mission-like object with phases built at start (pickup / drop-off
// points are picked at random unless options name them). Stage coins
// on intermediate phases are paid at once via 'stage-complete' (the
// same event missions use); the final reward is paid on completion
// only — see taskComplete, same no-double-pay rule as missions.
//   TAXI FARE  — pick up at a random downtown point, drop at
//                Bazaar / Beach / Mall. 100 coins, 240 s.
//   PARCEL     — pick up at the Mall, deliver to a random district.
//                80 coins, 300 s.
//   BUS ROUTE  — drive the bus (vehicle id 'bus', free at its stop)
//                Downtown → Bazaar → Mall → Stadium. 150 coins, 600 s.
// The 'bus' vehicle itself is provided by vehicles.js (another
// worker); this module only names the id + the stop. When the engine
// does not report a vehicleId, the plain inCar check applies.
// ---------------------------------------------------------------------------
export const BUS_STOP = { x: 50, z: 8 }; // Downtown bus stop — the free bus waits here
// (Worker F, Round 8: the bus is parked at (50, 8); (60, 8) is occupied
// by a tree. Rickshaw is vehicle id 'rickshaw', free, at (-100, 10).)

export const TAXI_PICKUPS = [
  { x: -3, z: 30 }, { x: 8, z: -20 }, { x: -8, z: 55 }, { x: 5, z: -45 },
];

export const TAXI_DROPOFFS = [
  { id: 'bazaar', name: 'Bazaar', nameUr: 'بازار', x: -125, z: 0 },
  { id: 'beach', name: 'Beach', nameUr: 'ساحل', x: 0, z: 145 },
  { id: 'mall', name: 'Shopping Mall', nameUr: 'شاپنگ مال', x: 130, z: 0 },
];

export const PARCEL_DESTINATIONS = [
  { id: 'bazaar', name: 'Bazaar', nameUr: 'بازار', x: -125, z: 0 },
  { id: 'beach', name: 'Beach', nameUr: 'ساحل', x: 0, z: 145 },
  { id: 'village', name: 'Village', nameUr: 'گاؤں', x: 0, z: -145 },
  { id: 'downtown', name: 'Downtown', nameUr: 'ڈاؤن ٹاؤن', x: 0, z: 40 },
  { id: 'airport', name: 'Airport', nameUr: 'ایئرپورٹ', x: 145, z: -195 },
  { id: 'port', name: 'Port', nameUr: 'بندرگاہ', x: 360, z: 0 },
];

export const SIDE_TASKS = [
  {
    id: 'task-taxi',
    name: 'Taxi Fare',
    nameUr: 'ٹیکسی کرایہ',
    reward: 100,
    timerSeconds: 240,
    repeatable: true,
    description: 'Pick up a passenger at a random downtown point and drop them at the Bazaar, Beach or Mall. Quick money, again and again.',
    descriptionUr: 'ڈاؤن ٹاؤن سے مسافر اٹھا کر بازار، ساحل یا مال پہنچائیں۔ جلدی پیسے، بار بار۔',
    objective: 'Pick up the passenger, then drop them off.',
    objectiveUr: 'مسافر کو اٹھائیں، پھر انہیں اتاریں۔',
  },
  {
    id: 'task-parcel',
    name: 'Parcel Delivery',
    nameUr: 'پارسل ڈیلیوری',
    reward: 80,
    timerSeconds: 300,
    repeatable: true,
    description: 'Pick up a parcel at the Mall and deliver it to a random district across the city.',
    descriptionUr: 'مال سے پارسل اٹھا کر شہر کے کسی علاقے میں پہنچائیں۔',
    objective: 'Pick up the parcel at the Mall, then deliver it.',
    objectiveUr: 'مال سے پارسل اٹھائیں، پھر اسے پہنچائیں۔',
  },
  {
    id: 'task-bus',
    name: 'Bus Route',
    nameUr: 'بس روٹ',
    reward: 150,
    timerSeconds: 600,
    repeatable: true,
    description: 'Drive the city bus on its route: board at the Downtown bus stop, then Bazaar, Mall, and Stadium. The bus is free at its stop — the stops only count while you drive the bus.',
    descriptionUr: 'شہر کی بس چلائیں: ڈاؤن ٹاؤن بس اسٹاپ سے سوار ہوں، پھر بازار، مال اور اسٹیڈیم۔ بس اسٹاپ پر مفت ہے — اسٹاپ تبھی گنے جائیں گے جب آپ بس چلا رہے ہوں۔',
    objective: 'Drive the bus: Downtown → Bazaar → Mall → Stadium.',
    objectiveUr: 'بس چلائیں: ڈاؤن ٹاؤن ← بازار ← مال ← اسٹیڈیم۔',
  },
];

export function getSideTask(id) {
  return SIDE_TASKS.find((task) => task.id === id) || null;
}

function pickFrom(list, index) {
  if (typeof index === 'number' && list.length) {
    return list[((index % list.length) + list.length) % list.length];
  }
  return list[Math.floor(Math.random() * list.length)];
}

function buildTaskPhases(task, options) {
  const opts = options || {};
  if (task.id === 'task-taxi') {
    const pickup = pickFrom(TAXI_PICKUPS, opts.pickupIndex);
    const drop = pickFrom(TAXI_DROPOFFS, opts.dropoffIndex);
    return [
      { id: 'pickup', label: 'Pick up the passenger — Downtown', labelUr: 'مسافر کو اٹھائیں — ڈاؤن ٹاؤن', location: 'downtown', target: new Vector3(pickup.x, 0, pickup.z), radius: 4, stageCoins: 25, anim: 'talk' },
      { id: 'dropoff', label: 'Drop off — ' + drop.name, labelUr: 'اتاریں — ' + drop.nameUr, location: drop.id, target: new Vector3(drop.x, 0, drop.z), radius: 5, requiresCar: true, stageCoins: 0 },
    ];
  }
  if (task.id === 'task-parcel') {
    const dest = pickFrom(PARCEL_DESTINATIONS, opts.destinationIndex);
    return [
      { id: 'pickup', label: 'Pick up the parcel — Mall', labelUr: 'پارسل اٹھائیں — مال', location: 'mall', target: new Vector3(130, 0, 8), radius: 5, stageCoins: 20 },
      { id: 'deliver', label: 'Deliver the parcel — ' + dest.name, labelUr: 'پارسل پہنچائیں — ' + dest.nameUr, location: dest.id, target: new Vector3(dest.x, 0, dest.z), radius: 5, requiresCar: true, stageCoins: 0 },
    ];
  }
  if (task.id === 'task-bus') {
    return [
      { id: 'board', label: 'Board the bus — Downtown bus stop', labelUr: 'بس میں سوار ہوں — ڈاؤن ٹاؤن بس اسٹاپ', location: 'downtown', target: new Vector3(BUS_STOP.x, 0, BUS_STOP.z), radius: 4, stageCoins: 0 },
      { id: 'stop-bazaar', label: 'Bus stop 1 — Bazaar', labelUr: 'بس اسٹاپ 1 — بازار', location: 'bazaar', target: new Vector3(-125, 0, 0), radius: 6, requiresCar: true, requiresVehicle: 'bus', stageCoins: 25 },
      { id: 'stop-mall', label: 'Bus stop 2 — Mall', labelUr: 'بس اسٹاپ 2 — مال', location: 'mall', target: new Vector3(130, 0, 0), radius: 6, requiresCar: true, requiresVehicle: 'bus', stageCoins: 25 },
      { id: 'stop-stadium', label: 'Bus stop 3 — Stadium', labelUr: 'بس اسٹاپ 3 — اسٹیڈیم', location: 'stadium', target: new Vector3(280, 0, 280), radius: 6, requiresCar: true, requiresVehicle: 'bus', stageCoins: 25 },
    ];
  }
  return [];
}

function taskComplete(task, runtime, gameState) {
  runtime.status = 'complete';
  // Stage coins were already paid on advance (same rule as missions).
  const total = task.reward;
  clearMarker(runtime.world);
  const result = {
    status: 'complete',
    taskId: task.id,
    reward: task.reward,
    totalCoins: total,
    timeTaken: runtime.timeTaken,
    timeLeft: Math.max(0, runtime.timeLeft || 0),
    message: t('taskComplete'),
    messageUr: STRINGS.ur.taskComplete,
  };
  if (gameState && typeof gameState.onEvent === 'function') {
    // ROUND 13 (W25): throw-proof emit, same as missionComplete.
    try {
      gameState.onEvent({ type: 'task-complete', ...result });
    } catch (e) { /* ignore */ }
  }
  return result;
}

function taskFail(task, runtime, reason, gameState) {
  runtime.status = 'failed';
  runtime.failReason = reason || 'failed';
  runtime.timeLeft = Math.max(0, runtime.timeLeft || 0);
  clearMarker(runtime.world);
  const isTimeUp = runtime.failReason === 'time-up';
  const result = {
    status: 'failed',
    taskId: task.id,
    reason: runtime.failReason,
    timeTaken: runtime.timeTaken,
    message: isTimeUp ? t('timeUpFail') : t('taskFailed'),
    messageUr: isTimeUp ? STRINGS.ur.timeUpFail : STRINGS.ur.taskFailed,
  };
  const emit = (gameState && typeof gameState.onEvent === 'function')
    ? gameState.onEvent
    : ((runtime && typeof runtime.onEvent === 'function') ? runtime.onEvent : null);
  // ROUND 13 (W25): throw-proof emit, same as missionComplete.
  if (emit) {
    try { emit({ type: 'task-failed', ...result }); } catch (e) { /* ignore */ }
  }
  return result;
}

function taskUpdate(task, dt, gameState, runtime) {
  if (!runtime || runtime.status !== 'active') return { status: runtime ? runtime.status : 'idle' };
  runtime.timeTaken += dt;
  runtime.timeLeft -= dt;
  if (runtime.timeLeft <= 0) return taskFail(task, runtime, 'time-up', gameState);
  const phase = task.phases[runtime.phaseIndex];
  const playerPos = getPlayerPos(gameState);
  const inCar = !!(gameState && gameState.inCar);
  const vehicleId = (gameState && typeof gameState.vehicleId === 'string')
    ? gameState.vehicleId : null;
  runtime.hint = null;
  if (playerPos && runtime.target && posDistance(playerPos, runtime.target) <= (phase.radius || 4)) {
    if (phase.requiresVehicle && vehicleId && vehicleId !== phase.requiresVehicle) {
      runtime.hint = phase.requiresVehicle === 'bus' ? t('needBus') : t('needVehicle');
    } else if (!inCar && phase.requiresCar) {
      runtime.hint = t('getInCar');
    } else if (missionAdvance(task, runtime, gameState)) {
      return taskComplete(task, runtime, gameState);
    }
  }
  const curPhase = task.phases[runtime.phaseIndex] || phase; // ROUND 13 (W46): label from the CURRENT phase, not the stale binding
  return {
    status: 'active',
    taskId: task.id,
    phaseIndex: runtime.phaseIndex,
    phaseLabel: curPhase.label,
    phaseLabelUr: curPhase.labelUr,
    timeLeft: runtime.timeLeft,
    timeTaken: runtime.timeTaken,
    target: runtime.target,
    hint: runtime.hint,
  };
}

// Lightweight task runner mirroring MissionSystem (start / update /
// complete / fail). Repeatable by design: tasks never lock and their
// completions are not written to the save — the coordinator awards
// coins from the 'task-complete' event.
export class SideTaskSystem {
  constructor(save, world) {
    this.saveData = normalizeSave(save || loadGame() || {});
    this.world = world || null;
    this.active = null; // runtime of the task in progress (or null)
    this.activeRun = null; // task object + built phases
  }

  setWorld(world) { this.world = world || null; return this; }

  getAvailableTasks() {
    return SIDE_TASKS.map((task) => ({
      id: task.id,
      name: task.name,
      nameUr: task.nameUr,
      reward: task.reward,
      timerSeconds: task.timerSeconds,
      repeatable: true,
    }));
  }

  start(id, gameState, options) {
    const task = getSideTask(id);
    if (!task) return { ok: false, reason: 'not-found', taskId: id };
    if (this.active && this.active.status === 'active') {
      return { ok: false, reason: 'task-in-progress', taskId: id };
    }
    const run = Object.assign({}, task, { phases: buildTaskPhases(task, options || {}) });
    const runtime = {
      taskId: id,
      world: this.world,
      status: 'idle',
      phaseIndex: 0,
      timeLeft: task.timerSeconds,
      timeTaken: 0,
      collected: 0,
      spottedCount: 0,
      target: null,
      targetLabel: '',
      hint: null,
      character: (gameState && gameState.character) ||
        ((options && options.character) || this.saveData.character || 'arslan'),
      onEvent: (gameState && typeof gameState.onEvent === 'function') ? gameState.onEvent : null,
    };
    missionStart(run, runtime);
    this.active = runtime;
    this.activeRun = run;
    if (gameState && typeof gameState.onObjective === 'function') {
      // R31: first-phase label (real pickup/stop destination), not the
      // generic task objective — see MissionSystem.start.
      const first = run.phases && run.phases[0];
      gameState.onObjective(
        (first && first.label) || task.objective,
        (first && first.labelUr) || task.objectiveUr);
    }
    return { ok: true, status: 'active', taskId: id, runtime };
  }

  update(dt, gameState) {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    // ROUND 13 (W25): same throw-proof recovery as MissionSystem.update
    // (see there) — a throwing world adapter must never lose a task
    // completion or kill the game loop.
    let result;
    try {
      result = taskUpdate(this.activeRun, dt, gameState || {}, this.active);
    } catch (e) {
      if (this.active && this.active.status === 'complete') {
        result = taskComplete(this.activeRun, this.active, {});
      } else if (this.active && this.active.status === 'failed') {
        result = taskFail(this.activeRun, this.active, this.active.failReason || 'failed');
      } else if (this.active) {
        return {
          status: 'active', taskId: this.active.taskId,
          phaseIndex: this.active.phaseIndex,
          timeLeft: this.active.timeLeft, timeTaken: this.active.timeTaken,
        };
      } else {
        return { status: 'idle' };
      }
    }
    if (result.status === 'complete' || result.status === 'failed') {
      this.active = null;
      this.activeRun = null;
    }
    return result;
  }

  complete() {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const result = taskComplete(this.activeRun, this.active, {});
    this.active = null;
    this.activeRun = null;
    return result;
  }

  fail(reason) {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const result = taskFail(this.activeRun, this.active, reason || 'failed');
    this.active = null;
    this.activeRun = null;
    return result;
  }
}

// ---------------------------------------------------------------------------
// SHOP + buyItem (plan §18)
// ---------------------------------------------------------------------------
export const SHOP_ITEMS = [
  { id: 'water-blaster', name: 'Water Blaster', nameUr: 'واٹر بلاسٹر', price: 150, description: 'Scare + knock out (bayhosh) only. No killing, no blood.', descriptionUr: 'صرف ڈرانے یا بے ہوش کرنے کے لیے۔ کوئی قتل نہیں، کوئی خون نہیں۔' },
  { id: 'faster-car', name: 'Faster Car', nameUr: 'تیز گاڑی', price: 800, description: 'A faster car with better handling. Bought with coins.', descriptionUr: 'بہتر ہینڈلنگ والی تیز گاڑی۔ سکوں سے خریدیں۔' },
  { id: 'body-armour', name: 'Body Armour', nameUr: 'باڈی آرمر', price: 400, description: 'Takes hits for you — you lose less health.', descriptionUr: 'آپ کی جگہ ضرب سہتا ہے — صحت کم گھٹتی ہے۔' },
  { id: 'new-outfit', name: 'New Outfit', nameUr: 'نیا لباس', price: 300, kind: 'outfit', outfitColor: 0xffd27a, description: 'A fresh outfit for your character.', descriptionUr: 'آپ کے کردار کے لیے نیا لباس۔' },
  // ROUND 5 (Worker E) — 3 MORE OUTFITS in the clothes shop. Ownership
  // follows the round-3 fix EXACTLY: buyItem() adds the id to
  // state.ownedItems ONLY on purchase — cycling weapons/items never
  // touches ownedItems, so cycling can never "own" an outfit for free.
  // kind: 'outfit' + outfitColor tell the coordinator (index.html)
  // which colour to apply with player.setOutfit() on purchase; the
  // coordinator wiring is: in the renderShop buy handler, treat
  // `res.item.kind === 'outfit'` like the existing 'new-outfit' case
  // (outfitOwned = true; player.setOutfit(res.item.outfitColor)).
  { id: 'outfit-blue-jacket', name: 'Blue Jacket', nameUr: 'نیلی جیکٹ', price: 250, kind: 'outfit', outfitColor: 0x2f6fd0, description: 'A smart blue jacket outfit for your character.', descriptionUr: 'آپ کے کردار کے لیے نیلی جیکٹ والا لباس۔' },
  { id: 'outfit-sportswear', name: 'Sportswear', nameUr: 'کھیلوں کا لباس', price: 350, kind: 'outfit', outfitColor: 0x21e04c, description: 'Sportswear outfit for your character — ready to run.', descriptionUr: 'آپ کے کردار کے لیے کھیلوں کا لباس — دوڑنے کے لیے تیار۔' },
  { id: 'outfit-traditional', name: 'Traditional Outfit', nameUr: 'روایتی لباس', price: 400, kind: 'outfit', outfitColor: 0xefe3c8, description: 'A traditional outfit for your character.', descriptionUr: 'آپ کے کردار کے لیے روایتی لباس۔' },
  // ROUND 8 — mission-earned outfits: FREE (price 0) but LOCKED until
  // their mission is done (buyItem enforces unlockAfter). The Legend
  // gold outfit is also granted directly when Mission 8 completes.
  { id: 'outfit-legend', name: 'Grand City Legend', nameUr: 'گرینڈ سٹی لیجنڈ', price: 0, kind: 'outfit', outfitColor: 0xffd700, unlockAfter: 'mission-8', description: 'Gold Legend outfit — earned by finishing the Grand Tour. Free after Mission 8.', descriptionUr: 'سنہری لیجنڈ لباس — گرینڈ ٹور مکمل کرنے پر ملتا ہے۔ مشن 8 کے بعد مفت۔' },
  { id: 'outfit-pilot', name: 'Pilot Jacket', nameUr: 'پائلٹ جیکٹ', price: 0, kind: 'outfit', outfitColor: 0x8a5a2b, unlockAfter: 'mission-6', description: 'Pilot Jacket — earned on the Cargo Run. Free after Mission 6.', descriptionUr: 'پائلٹ جیکٹ — کارگو رن پر ملتی ہے۔ مشن 6 کے بعد مفت۔' },
];

export function buyItem(itemId, state) {
  const item = SHOP_ITEMS.find((s) => s.id === itemId);
  if (!item) return { ok: false, reason: 'not-found', itemId };
  // ROUND 8 — mission-locked shop items (Legend / Pilot outfits): the
  // mission must be done first, otherwise the item cannot be bought.
  if (item.unlockAfter) {
    const done = Array.isArray(state && state.missionsDone) ? state.missionsDone : [];
    if (!done.includes(item.unlockAfter)) {
      return { ok: false, reason: 'locked', item, coins: state ? state.coins || 0 : 0, ownedItems: Array.isArray(state && state.ownedItems) ? state.ownedItems.slice() : [] };
    }
  }
  const owned = Array.isArray(state && state.ownedItems) ? state.ownedItems : [];
  if (owned.includes(itemId)) {
    return { ok: false, reason: 'already-owned', item, coins: state ? state.coins || 0 : 0, ownedItems: owned.slice() };
  }
  // ROUND 8 — Ayesha's haggler discount: 20% off (see getDiscountedPrice).
  const price = getDiscountedPrice(item.price, state);
  const coins = (state && typeof state.coins === 'number') ? state.coins : 0;
  if (coins < price) {
    return { ok: false, reason: 'not-enough-coins', item, priceCharged: price, coins, ownedItems: owned.slice() };
  }
  const nextCoins = coins - price;
  const nextOwned = owned.concat(itemId);
  if (state) {
    state.coins = nextCoins;
    state.ownedItems = nextOwned;
  }
  return { ok: true, reason: 'bought', item, priceCharged: price, coins: nextCoins, ownedItems: nextOwned };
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
  // ROUND 13 (W9) — the 4 new Shop Row shops (city-terrain.js) sell the
  // same way, through buyStreetItem / buyShopRowItem. 'bread' is shared
  // with the old street bakery (same bread, same price, same effect).
  // shopId matches the Shop Row shop id in SHOP_ROW_ZONES below.
  { id: 'water', shopId: 'water', name: 'Fresh Water', nameUr: 'تازہ پانی', price: 15, health: 10, description: 'Fresh water. Restores 10 health.', descriptionUr: 'تازہ پانی۔ صحت 10 بحال کرتا ہے۔' },
  { id: 'tea', shopId: 'tea-shop', name: 'Hot Tea', nameUr: 'گرم چائے', price: 25, health: 15, description: 'Hot tea. Restores 15 health.', descriptionUr: 'گرم چائے۔ صحت 15 بحال کرتی ہے۔' },
  { id: 'groceries', shopId: 'grocery', name: 'Groceries', nameUr: 'کریانہ سامان', price: 40, health: 25, description: 'Daily groceries. Restores 25 health.', descriptionUr: 'روزمرہ کا سامان۔ صحت 25 بحال کرتا ہے۔' },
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
  // ROUND 8 — Ayesha's haggler discount: 20% off (see getDiscountedPrice).
  const price = getDiscountedPrice(item.price, state);
  if (coins0 < price) {
    return { ok: false, reason: 'not-enough-coins', item, priceCharged: price, coins: coins0, health: health0, phoneCredit: credit0 };
  }
  const nextCoins = coins0 - price;
  // ROUND 13 (W40): Kamran 'medic' — food/medicine heal 50% more.
  const heal = item.health ? ((state && state.character === 'kamran') ? Math.round(item.health * 1.5) : item.health) : 0;
  const healthRestored = item.health ? Math.min(heal, 100 - health0) : 0;
  const nextHealth = item.health ? Math.min(100, health0 + heal) : health0;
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
    ok: true, reason: 'bought', item, priceCharged: price, coins: nextCoins,
    health: nextHealth, healthRestored, phoneCredit: nextCredit, toast, toastUr,
  };
}

// ---------------------------------------------------------------------------
// SHOP ROW BUY ZONES (ROUND 13, W9) — the 4 new R12 shops on the EW
// avenue south side (city-terrain.js buildTerrain: Shop Row x 176..252,
// z 12..28). Each shop has ONE buy zone inside it, centred on the shop
// interior by the counter (z=20; counters sit at z=21), radius 4 m:
// the zone covers the counter front but never reaches the door (z=12,
// 8 m away), so the prompt only shows while the player is INSIDE the
// shop. Doors (from city-terrain.js `terrain.shops`): bakery (185,12),
// water (206,12), tea (225,12), grocery (244,12).
//   GRAND BAKERY — Fresh Bread 20 coins — health +15
//   WATER        — Fresh Water 15 coins — health +10
//   TEA SHOP     — Hot Tea 25 coins — health +15
//   GROCERY      — Groceries 40 coins — health +25
// Buying reuses buyStreetItem() exactly (same prices, same health
// restore, same Ayesha 20% discount, same EN+UR toast) — the zone only
// decides WHERE the prompt shows and WHICH item is on offer. The
// engine polls getShopRowPrompt(playerPos, state) each frame (see the
// index.html patch spec in r13-w9-notes.md) and buys with
// buyShopRowItem() on E / ENTER. The old STREET_SHOPS (bakery /
// pharmacy / mobile-shop / juice-bar) are NOT touched.
// ---------------------------------------------------------------------------
export const SHOP_ROW_ZONES = [
  { id: 'grand-bakery', shopId: 'bakery', name: 'Grand Bakery', nameUr: 'گرینڈ بیکری', itemId: 'bread', doorX: 185, doorZ: 12, x: 185, z: 20, radius: 4 },
  { id: 'water', shopId: 'water', name: 'Water', nameUr: 'پانی', itemId: 'water', doorX: 206, doorZ: 12, x: 206, z: 20, radius: 4 },
  { id: 'tea-shop', shopId: 'tea-shop', name: 'Tea Shop', nameUr: 'چائے کی دکان', itemId: 'tea', doorX: 225, doorZ: 12, x: 225, z: 20, radius: 4 },
  { id: 'grocery', shopId: 'grocery', name: 'Grocery', nameUr: 'کریانہ دکان', itemId: 'groceries', doorX: 244, doorZ: 12, x: 244, z: 20, radius: 4 },
];

export const SHOP_ROW_ITEM_IDS = SHOP_ROW_ZONES.map((z) => z.itemId);

/**
 * The Shop Row buy zone the player is standing in, or null.
 * 2D distance (x/z only — the shops are on flat ground, y is always 0).
 * @param {{x:number, z:number}} pos — player position (Vector3 works too)
 */
export function getShopRowZoneAt(pos) {
  if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return null;
  for (const zone of SHOP_ROW_ZONES) {
    if (Math.hypot(pos.x - zone.x, pos.z - zone.z) <= zone.radius) return zone;
  }
  return null;
}

/**
 * The buy prompt for the zone the player stands in, or null outside
 * every zone. Price is the Ayesha-discounted price when `state` carries
 * character 'ayesha' (same discount as every other shop buy).
 * @param {{x:number, z:number}} pos — player position
 * @param {Object} [state] — { character } (optional; undiscounted without it)
 * @returns {{zoneId, shopId, shopName, shopNameUr, item, price, priceCharged,
 *   prompt, promptUr} | null}
 */
export function getShopRowPrompt(pos, state) {
  const zone = getShopRowZoneAt(pos);
  if (!zone) return null;
  const item = STREET_SHOP_ITEMS.find((s) => s.id === zone.itemId);
  if (!item) return null;
  const price = getDiscountedPrice(item.price, state);
  return {
    zoneId: zone.id,
    shopId: zone.shopId,
    shopName: zone.name,
    shopNameUr: zone.nameUr,
    item,
    price: item.price,
    priceCharged: price,
    prompt: t('buyPrompt').replace('{item}', item.name).replace('{price}', String(price)),
    promptUr: STRINGS.ur.buyPrompt.replace('{item}', item.nameUr).replace('{price}', String(price)),
    promptTouch: STRINGS.en.buyPromptTouch.replace('{item}', item.name).replace('{price}', String(price)),
    promptTouchUr: STRINGS.ur.buyPromptTouch.replace('{item}', item.nameUr).replace('{price}', String(price)),
  };
}

/**
 * Buy a Shop Row item. Only the 4 Shop Row item ids are accepted here
 * (bread / water / tea / groceries) — anything else is 'not-found', so
 * a street-shop-only item can never be bought through a Shop Row zone.
 * Delegates to buyStreetItem(); the result carries shopId + zoneId too.
 * @param {string} itemId — 'bread' | 'water' | 'tea' | 'groceries'
 * @param {Object} state — { coins, health, phoneCredit, character? } (mutated on success)
 */
export function buyShopRowItem(itemId, state) {
  const zone = SHOP_ROW_ZONES.find((z) => z.itemId === itemId);
  if (!zone) {
    const coins0 = (state && typeof state.coins === 'number') ? state.coins : 0;
    const health0 = (state && typeof state.health === 'number') ? state.health : 100;
    return { ok: false, reason: 'not-found', itemId, coins: coins0, health: health0 };
  }
  const res = buyStreetItem(itemId, state);
  res.shopId = zone.shopId;
  res.zoneId = zone.id;
  return res;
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
    // ROUND 8: four playable characters (characters.js, another worker).
    character: ['arslan', 'sara', 'ayesha', 'danish', 'bilal', 'kamran', 'usman', 'hina'].includes(character) ? character : 'arslan', // ROUND 13 (W40)
    coins: 0,
    bankBalance: 0, // ROUND 14 (W29): bank savings — deposit/withdraw at any bank counter or ATM, clamped >= 0
    bankLoan: null, // ROUND 14 (W29): outstanding loan {amount, repayAmount, borrowedDay, lateFeeApplied, lateFee} or null
    missionsDone: [],
    stars: {},
    unlockedLocations: ['downtown'],
    ownedItems: [],
    unlockedVehicles: [], // ROUND 8: mission-unlocked vehicles (taxi, sports, truck)
    unlockedOutfits: [], // ROUND 8: mission-unlocked outfits
    playerPosition: { x: 0, y: 0, z: -8 },
    language: currentLanguage,
    settings: { quality: 'auto', muted: false, musicVol: 50, sfxVol: 50, aimAssist: true, autoAccel: false, sensitivity: 1, steerSensitivity: 1, cameraDistance: 1, vibration: true, musicOn: true, sfxOn: true, showFps: true, minimapSize: 'medium' },
    health: 100,
    achievements: [], // ROUND 13 (W7)
    achievementStats: defaultAchievementStats(), // ROUND 13 (W7)
    phoneCredit: 0, // ROUND 5: mobile-shop top-ups (fun only, no gameplay power)
    cricketTicket: null, // R15F W23 fix: Grand City Cricket Stadium ticket — null | 'normal' | 'vip' (was missing: save() dropped it)
    cinemaTicket: null, // R15F W19: Grand Star Cinema ticket — null | 'normal' | 'vip' (one film per ticket; a new ticket each visit)
    savedAt: new Date().toISOString(),
  };
}

function normalizeSave(raw) {
  const base = defaultSave(raw && raw.character);
  if (!raw || typeof raw !== 'object') return base;
  // ROUND 8 — derive unlocks from missions already done, so an OLD save
  // (pre-Round 8, no unlockedVehicles/unlockedOutfits fields) that
  // finished M1 still gets its taxi free, M4 its sports car, etc.
  // Recorded fields win when present; derivation only fills gaps.
  const doneIds = Array.isArray(raw.missionsDone) ? raw.missionsDone : [];
  const derivedVehicles = [];
  const derivedOutfits = [];
  const derivedItems = [];
  for (const id of doneIds) {
    const mm = getMission(id);
    if (!mm || !mm.unlocks) continue;
    if (Array.isArray(mm.unlocks.vehicles)) derivedVehicles.push(...mm.unlocks.vehicles);
    if (Array.isArray(mm.unlocks.outfits)) derivedOutfits.push(...mm.unlocks.outfits);
    if (Array.isArray(mm.unlocks.items)) derivedItems.push(...mm.unlocks.items);
  }
  const merge = (recorded, derived) => [...new Set([...(recorded || []), ...derived])];
  return {
    version: 1,
    character: ['arslan', 'sara', 'ayesha', 'danish', 'bilal', 'kamran', 'usman', 'hina'].includes(raw.character) ? raw.character : 'arslan', // ROUND 13 (W40)
    coins: typeof raw.coins === 'number' ? Math.max(0, Math.floor(raw.coins)) : 0,
    bankBalance: typeof raw.bankBalance === 'number' ? Math.max(0, Math.floor(raw.bankBalance)) : 0, // ROUND 14 (W29): bank savings, clamped >= 0
    bankLoan: (raw.bankLoan && typeof raw.bankLoan === 'object' && typeof raw.bankLoan.amount === 'number' && raw.bankLoan.amount > 0) // ROUND 14 (W29): outstanding loan or null
      ? {
          amount: Math.max(0, Math.floor(raw.bankLoan.amount)),
          repayAmount: Math.max(0, Math.floor(raw.bankLoan.repayAmount || 0)),
          borrowedDay: Math.max(0, Math.floor(raw.bankLoan.borrowedDay || 0)),
          lateFeeApplied: !!raw.bankLoan.lateFeeApplied,
          lateFee: Math.max(0, Math.floor(raw.bankLoan.lateFee || 0)),
        }
      : null,
    missionsDone: Array.isArray(raw.missionsDone)
      ? raw.missionsDone.filter((id) => !!getMission(id)) : [],
    achievements: normalizeAchievements(raw.achievements), // ROUND 13 (W7)
    achievementStats: normalizeAchievementStats(raw.achievementStats), // ROUND 13 (W7)
    stars: (raw.stars && typeof raw.stars === 'object') ? raw.stars : {},
    unlockedLocations: getUnlockedLocations(
      Array.isArray(raw.missionsDone) ? raw.missionsDone : []),
    ownedItems: merge(
      Array.isArray(raw.ownedItems) ? raw.ownedItems.filter((v) => typeof v === 'string') : [],
      [...derivedItems, ...derivedOutfits]),
    // ROUND 8: new fields default to [] — old saves without them load fine.
    unlockedVehicles: merge(
      Array.isArray(raw.unlockedVehicles)
        ? raw.unlockedVehicles.filter((v) => typeof v === 'string') : [],
      derivedVehicles),
    unlockedOutfits: merge(
      Array.isArray(raw.unlockedOutfits)
        ? raw.unlockedOutfits.filter((v) => typeof v === 'string') : [],
      derivedOutfits),
    playerPosition: (raw.playerPosition && typeof raw.playerPosition === 'object')
      ? {
          x: Number(raw.playerPosition.x) || 0,
          y: Number(raw.playerPosition.y) || 0,
          z: Number(raw.playerPosition.z) || -8,
        }
      : { x: 0, y: 0, z: -8 },
    language: raw.language === 'ur' ? 'ur' : 'en',
    settings: (raw.settings && typeof raw.settings === 'object') ? {
      // ROUND 11 (W2 — ONE graphics row): the quality vocabulary is now
      // the tier names auto/low/hd/fhd. A legacy save with 'medium' or
      // 'high' migrates to the matching tier (Medium -> HD, High ->
      // Full HD) — same level, so the game looks the same.
      quality: ['auto', 'low', 'hd', 'fhd'].includes(raw.settings.quality) ? raw.settings.quality
        : raw.settings.quality === 'medium' ? 'hd' : raw.settings.quality === 'high' ? 'fhd' : 'auto',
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
    cricketTicket: (raw.cricketTicket === 'normal' || raw.cricketTicket === 'vip') ? raw.cricketTicket : null, // R15F W23 fix
    cinemaTicket: (raw.cinemaTicket === 'normal' || raw.cinemaTicket === 'vip') ? raw.cinemaTicket : null, // R15F W19: Grand Star Cinema ticket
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
    // ROUND 15 (W11 — save recovery): the main save is corrupt (torn /
    // interrupted write). saveGame() keeps the previous good save in
    // gcc_save_v1_backup on EVERY save — recover from it instead of
    // wiping the player back to zero. Restoring it to the main key
    // means the NEXT saveGame() rotates a GOOD backup (not the corrupt
    // bytes). Both keys corrupt / no backup -> null as before (fresh
    // start, never a crash).
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        const backup = localStorage.getItem(SAVE_KEY + '_backup');
        if (backup) {
          const recovered = normalizeSave(JSON.parse(backup));
          try { localStorage.setItem(SAVE_KEY, backup); } catch (e2) {}
          return recovered;
        }
      }
    } catch (e2) { /* backup unusable too */ }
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
  if (moneyPanel) moneyPanel.textContent = '◉ ' + Math.floor(coins).toLocaleString('en-US') + ' coins';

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
    // ROUND 12 (W13b — S2): distance to the target, after the label,
    // before the timer. Display only — the loop supplies distanceM.
    if (typeof state.distanceM === 'number') {
      text += '  •  ' + state.distanceM + ' m';
    }
    if (typeof state.timeLeft === 'number' && state.timeLeft > 0) {
      text += '  •  ⏱ ' + formatTime(state.timeLeft);
    }
    if (text) {
      missionText.textContent = text;
      // ROUND 8 (Expansion 4 — owner: 10–15 min missions): the timer
      // must read at a glance on a phone, so it is bold + larger while
      // a mission is running.
      missionText.style.fontWeight = '700';
      missionText.style.fontSize = '17px';
    }
  }
  // Dedicated big timer element (the coordinator adds #missionTimer to
  // the HUD): when present it shows ONLY the countdown, large + bold.
  // When absent, the timer above (in #missionText) is the display.
  const missionTimer = $('missionTimer');
  if (missionTimer) {
    if (typeof state.timeLeft === 'number' && state.timeLeft > 0) {
      missionTimer.textContent = '⏱ ' + formatTime(state.timeLeft);
      missionTimer.style.display = '';
      missionTimer.style.fontWeight = '800';
      missionTimer.style.fontSize = '22px';
    } else {
      missionTimer.textContent = '';
      missionTimer.style.display = 'none';
    }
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
    '.gcc-screen{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:safe center;text-align:center;background:radial-gradient(ellipse at 50% 30%,#141a33 0%,#05060f 70%);color:#fff;font-family:Arial,Helvetica,sans-serif;padding:16px;box-sizing:border-box;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain}',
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
    '.gcc-mission.gcc-next{border:2px solid #ffd27a;border-radius:10px;background:rgba(255,210,122,.12);box-shadow:0 0 18px rgba(255,210,122,.35);padding-left:8px;padding-right:8px}',
    '.gcc-next-badge{display:inline-block;color:#201400;background:#ffd27a;border-radius:8px;padding:2px 8px;font-size:12px;font-weight:bold;letter-spacing:1px;margin-right:6px}',
    '.gcc-sub{font-size:13px;color:#9fb3c8;margin-top:4px}',
    '.gcc-h{font-size:15px;font-weight:bold;letter-spacing:2px;color:#ffd27a;margin:14px 0 6px}',
    '.gcc-close{position:absolute;top:14px;right:16px}',
    '.gcc-logo-img{width:min(320px,64vw);height:auto;border-radius:14px;box-shadow:0 0 30px rgba(255,210,122,.35);margin-bottom:14px}',
    // ROUND 11 (W6 — logo video): fullscreen video layer over the static
    // splash + a TAP TO SKIP chip. Both stay display:none until the video
    // actually proves it can play (canplay); a missing file never shows them.
    '.gcc-logo-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;z-index:2;display:none;opacity:0;transition:opacity .45s ease}',
    '.gcc-video-skip{position:absolute;right:16px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:3;font-size:13px;letter-spacing:2px;color:#ffd27a;background:rgba(5,6,15,.55);border:1px solid rgba(255,79,216,.55);border-radius:10px;padding:7px 12px;display:none;box-shadow:0 0 14px rgba(255,79,216,.25);animation:gcc-skip-pulse 2s infinite}',
    '@keyframes gcc-skip-pulse{0%,100%{opacity:1}50%{opacity:.65}}',
    // ROUND 11 (W6 — menu redesign, Truckers-of-Europe-3 layout, OUR art
    // only): top bar (profile/level, language, settings), centre neon
    // stage (OUR logo art: boy + girl + red sports car, rainy neon city),
    // left LOCAL leaderboard (real local records only), bottom-left stats,
    // bottom-right big PLAY. No multiplayer, no real-money badge.
    '.gcc-menu-screen{justify-content:flex-start;padding:0}',
    '.gcc-menu{width:100%;max-width:1080px;margin:0 auto;display:flex;flex-direction:column;gap:12px;padding:12px 12px calc(14px + env(safe-area-inset-bottom,0px));box-sizing:border-box;min-height:100%}',
    '.gcc-topbar{display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(8,8,16,.78);border:1px solid rgba(255,210,122,.35);border-radius:14px;padding:8px 12px}',
    '.gcc-profile{display:flex;align-items:center;gap:10px;text-align:left;min-width:0}',
    '.gcc-avatar{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffd27a,#b97f10);color:#201400;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:bold;border:2px solid rgba(255,255,255,.55);flex:0 0 auto}',
    '.gcc-pname{font-weight:bold;font-size:16px;letter-spacing:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.gcc-psub{font-size:12px;color:#9fb3c8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.gcc-topbtns{display:flex;gap:8px;align-items:center;flex:0 0 auto}',
    '.gcc-topbar .gcc-btn{width:auto;margin:0;padding:9px 12px;font-size:14px}',
    '.gcc-mid{display:flex;flex-direction:column;gap:12px}',
    '.gcc-stage{position:relative;border-radius:18px;overflow:hidden;border:1px solid rgba(255,79,216,.55);box-shadow:0 0 34px rgba(255,80,180,.35),0 0 60px rgba(0,180,255,.22),0 8px 30px rgba(0,0,0,.6)}',
    '.gcc-stage::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,#ff4fd8,#00e5ff,#ffd27a);z-index:2}',
    '.gcc-stage::after{content:"";position:absolute;left:0;right:0;bottom:0;height:3px;background:linear-gradient(90deg,#ffd27a,#00e5ff,#ff4fd8);z-index:2}',
    '.gcc-stage img{display:block;width:100%;height:min(52vh,420px);object-fit:cover;object-position:center 30%}',
    '.gcc-stage-tag{position:absolute;left:0;right:0;bottom:0;padding:26px 14px 12px;background:linear-gradient(transparent,rgba(5,6,15,.92));font-size:clamp(13px,2vw,16px);color:#e8ecf4;text-align:center;z-index:1}',
    '.gcc-lb{background:rgba(8,8,16,.78);border:1px solid rgba(0,229,255,.4);border-radius:14px;padding:14px 16px;text-align:left}',
    '.gcc-lb-title{font-size:15px;font-weight:bold;letter-spacing:2px;color:#7df3ff;margin-bottom:6px}',
    '.gcc-lb-row{display:flex;justify-content:space-between;gap:10px;font-size:14px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08)}',
    '.gcc-lb-row:last-child{border-bottom:0}',
    '.gcc-lb-row .stars{color:#ffd27a;letter-spacing:1px}',
    '.gcc-bottom{display:flex;gap:12px;align-items:stretch;justify-content:space-between;flex-wrap:wrap}',
    '.gcc-stats{display:flex;gap:18px;align-items:center;background:rgba(8,8,16,.78);border:1px solid rgba(255,210,122,.35);border-radius:14px;padding:10px 18px;flex-wrap:wrap}',
    '.gcc-stat{text-align:left}',
    '.gcc-stat b{display:block;font-size:18px;color:#ffd27a}',
    '.gcc-stat span{font-size:11px;letter-spacing:1px;color:#9fb3c8}',
    '.gcc-playrow{display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '.gcc-playrow .gcc-btn{width:auto;margin:0}',
    '.gcc-playrow .gcc-btn.big{padding:16px 34px;font-size:24px}',
    '.gcc-menubtns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}',
    '.gcc-menubtns .gcc-btn{width:auto;margin:0;padding:11px 16px;font-size:15px}',
    '@media (min-width:900px){.gcc-mid{display:grid;grid-template-columns:280px 1fr;align-items:stretch}.gcc-stage img{height:100%;min-height:340px}}',
    // ROUND 15 (W1 — menu must FIT the phone, owner 3 Dec 22:09 PKT): the menu
    // was ~300 px taller than a normal phone screen (52vh stage image +
    // leaderboard + friends + play-mode panels), so the owner had to scroll
    // to see it all. Phone rules shrink the DECORATIVE stage (the one big
    // shrinkable block) and tighten paddings/gaps/fonts — no menu item or
    // button is hidden. Verified by cdp-r15-w1-menufit.mjs at 390x844 +
    // 360x740 (fresh + 5 leaderboard rows, daily button visible).
    '@media (max-width:640px){.gcc-menu{gap:6px;padding:6px 10px calc(56px + env(safe-area-inset-bottom,0px))}.gcc-topbar{padding:5px 10px}.gcc-avatar{width:32px;height:32px;font-size:16px}.gcc-pname{font-size:14px}.gcc-topbar .gcc-topbtn-label{display:none}.gcc-topbar .gcc-btn{padding:9px 8px}.gcc-stage img{height:clamp(60px,7.5vh,96px)}.gcc-lb{padding:8px 12px;max-height:100px;overflow-y:auto}.gcc-lb-title{margin-bottom:3px;font-size:13px}.gcc-lb-row{padding:3px 0;font-size:13px}.gcc-stats{padding:5px 12px;gap:8px}.gcc-stat b{font-size:14px}.gcc-playrow .gcc-btn.big{padding:12px 26px;font-size:20px}.gcc-menubtns{gap:4px}.gcc-menubtns .gcc-btn{padding:6px 6px;font-size:11px}.gcc-h{margin:8px 0 4px}#gccFriendsPanel{max-height:84px;overflow-y:auto}#gccFriendsPanel .gcc-h{margin:3px 0 2px}#gccFriendsPanel input{padding:6px 8px !important}#gccDailyBtn{font-size:14px !important;padding:9px 14px !important;letter-spacing:1px !important;bottom:calc(10px + env(safe-area-inset-bottom,0px)) !important;max-width:calc(100vw - 20px) !important}#gccPlayModePanel .gcc-h{font-size:13px !important;margin:6px 0 3px !important}#gccPlayModePanel .gcc-btn{font-size:13px !important;padding:8px 10px !important}#gccPlayModePanel .gcc-btn span{font-size:11px !important;line-height:1.25 !important}#gccPlayModePanel .gcc-row{gap:6px}@media (max-width:380px){.gcc-menubtns .gcc-btn{font-size:10px;padding:5px 5px}.gcc-pname{font-size:12px;letter-spacing:0}.gcc-stage img{height:clamp(40px,5vh,64px)}.gcc-lb{max-height:84px}#gccPlayModePanel .gcc-h{font-size:12px !important}#gccPlayModePanel .gcc-btn{font-size:12px !important;padding:6px 8px !important}#gccPlayModePanel .gcc-btn span{font-size:10px !important}}}',
    // R15F W12 — LANDSCAPE MENU REDESIGN (owner order 4 Dec ~23:27 PKT):
    // reverses R15 W14 option (c) (portrait menu + gameplay-only lock).
    // The whole flow is landscape now, so the menu must FIT landscape
    // height with NO page scrolling: one build, CSS adapts by
    // orientation/height — landscape phones (844x390), desktop/laptop
    // landscape (1280x720, 1920x1080). Two-column grid: topbar spans
    // both columns; col 1 = stage + leaderboard + friends; col 2 =
    // stats + PLAY/CONTINUE + play-mode panel (inside .gcc-playrow) +
    // menu buttons. The leaderboard and friends list keep their OWN
    // internal scroll (same pattern as portrait W1) so no menu item is
    // ever pushed off-screen. The daily button stays fixed
    // bottom-centre; the menu reserves bottom padding for it (same
    // pattern as portrait). Portrait rules above are UNCHANGED.
    // R15F W12 ROUND 4: desktop (1280x720, 5-rows) still overlapped by 7 px
    // after round 3 — the stage/lb cuts moved nothing there, so the bottom
    // column (stats + playrow) drives grid row 2 at desktop, not the mid
    // column. Spread padding/gap cuts in this general rule (~-28 px):
    // menu gap 10->6, topbar pad 8->6, stats pad 10->6, playrow gap 10->6,
    // bottom gap 12->8. The short-landscape rule below overrides all of
    // these at phone heights (it comes later), so the passing 844/800
    // checks are untouched.
    '@media (orientation:landscape){.gcc-menu-screen .gcc-menu{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:6px;align-items:start;padding-bottom:calc(72px + env(safe-area-inset-bottom,0px))}.gcc-menu-screen .gcc-menu>*{min-width:0}.gcc-menu-screen .gcc-topbar{grid-column:1/-1;grid-row:1;padding:6px 12px}.gcc-menu-screen .gcc-mid{grid-column:1;grid-row:2;display:flex;flex-direction:column;gap:10px}.gcc-menu-screen .gcc-stage img{height:clamp(110px,20vh,220px);min-height:0}.gcc-menu-screen .gcc-lb{max-height:96px;overflow-y:auto}.gcc-menu-screen .gcc-bottom{grid-column:2;grid-row:2;flex-direction:column;align-items:stretch;gap:8px}.gcc-menu-screen .gcc-stats{padding:6px 14px}.gcc-menu-screen .gcc-playrow{gap:6px}.gcc-menu-screen .gcc-menubtns{grid-column:2;grid-row:3}.gcc-menu-screen #gccFriendsPanel{grid-column:1;grid-row:3}.gcc-menu-screen #gccFriendsPanel .gcc-friends-note{display:none}.gcc-menu-screen #gccPlayModePanel{flex:1 1 100%;order:2}.gcc-menu-screen .gcc-playrow [data-act="play"],.gcc-menu-screen .gcc-playrow [data-act="continue"]{order:1;flex:1 1 auto}}',
    // R15F W12 — short landscape (phones 844x390-class): compact
    // everything. Stage becomes a 24 px strip; leaderboard capped at
    // 76 px and friends list at 48 px (own scroll each — the list cap
    // needs !important: the list carries an inline max-height:132px);
    // friends explainer hidden in ALL landscape (general rule above —
    // each row still says "Offline — saved on this phone"); play-mode
    // heading hidden AND the buttons' descriptive span hidden (the
    // labels stay — probe run 1 proved the span wraps each button to
    // 5-6 lines, making the playrow ~250 px tall and pushing row 3
    // below the fold); PLAY + CONTINUE share one row at 16 px; menu
    // buttons shrink to 11 px so all 6 fit in 2 rows at 800 px wide.
    // ROUND 3 (diag geometry, run 2): the daily pill still covered Add
    // Friend because the playrow WRAPS in the no-save state — the
    // play-mode panel is injected right after PLAY, so fresh DOM order
    // is [PLAY][panel][CONTINUE] = 3 flex lines. The order fix lives in
    // the general landscape rule (buttons order:1, panel order:2 —
    // visual order preserved in both states). The remaining cuts here
    // (~-34 px effective at 360 h: topbar/gaps/stats/playrow/buttons/
    // friends-list/Add-Friend-button/daily-pill) clear the pill at
    // 800x360, where the 5-rows state has no wrap to fix.
    // Character select compacts too (probe run 1: 19 px overflow —
    // portrait images + 7-line ability text push SELECT off-screen).
    '@media (orientation:landscape) and (max-height:500px){.gcc-menu-screen .gcc-menu{gap:5px;padding:6px 10px calc(46px + env(safe-area-inset-bottom,0px))}.gcc-menu-screen .gcc-topbar{padding:3px 10px}.gcc-menu-screen .gcc-avatar{width:32px;height:32px;font-size:16px}.gcc-menu-screen .gcc-pname{font-size:14px}.gcc-menu-screen .gcc-mid{gap:4px}.gcc-menu-screen .gcc-stage img{height:24px}.gcc-menu-screen .gcc-stage-tag{padding:4px 8px 3px;font-size:11px}.gcc-menu-screen .gcc-lb{padding:6px 10px;max-height:76px;overflow-y:auto}.gcc-menu-screen .gcc-lb-title{margin-bottom:2px;font-size:12px}.gcc-menu-screen .gcc-lb-row{padding:2px 0;font-size:12px}.gcc-menu-screen .gcc-bottom{gap:6px}.gcc-menu-screen .gcc-stats{padding:2px 10px;gap:8px}.gcc-menu-screen .gcc-stat b{font-size:14px}.gcc-menu-screen .gcc-playrow{gap:4px}.gcc-menu-screen .gcc-playrow .gcc-btn{padding:7px 14px;font-size:16px}.gcc-menu-screen .gcc-menubtns{gap:4px}.gcc-menu-screen .gcc-menubtns .gcc-btn{padding:6px 5px;font-size:11px}.gcc-menu-screen #gccPlayModePanel .gcc-h{display:none}.gcc-menu-screen #gccPlayModePanel .gcc-btn{font-size:12px !important;padding:5px 9px !important;letter-spacing:0 !important}.gcc-menu-screen #gccPlayModePanel .gcc-btn span{display:none}.gcc-menu-screen #gccFriendsPanel .gcc-h{font-size:13px}.gcc-menu-screen #gccFriendsPanel [data-friends-list]{max-height:48px !important}.gcc-menu-screen #gccFriendsPanel [data-friends-status]{min-height:0}.gcc-menu-screen #gccFriendsPanel [data-friends-status]:empty{display:none}.gcc-menu-screen #gccFriendsPanel input{padding:6px 8px !important}.gcc-menu-screen #gccFriendsPanel [data-friends-add]{padding:6px 12px !important;font-size:13px !important}#gccDailyBtn{font-size:12px !important;padding:6px 14px !important;bottom:calc(8px + env(safe-area-inset-bottom,0px)) !important;letter-spacing:1px !important}.gcc-screen .gcc-logo-img{width:min(140px,32vh);margin-bottom:6px}.gcc-screen .gcc-tag{margin-top:6px}.gcc-screen .gcc-bar{margin-top:12px}.gcc-screen .gcc-logo{font-size:clamp(24px,5vw,40px)}#gcc-character-select>div{padding:4px 10px !important}#gcc-character-select>div>div{margin-top:2px !important}#gcc-character-select [data-char-card] img{height:clamp(56px,18vh,72px) !important;width:auto !important}#gcc-character-select [data-char-card]>div:nth-child(3){font-size:10px !important;line-height:1.25 !important}#gcc-character-select button[data-char]{padding:6px 12px !important;font-size:12px !important}}',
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
    '<img class="gcc-logo-img" src="assets/logo.webp" alt="Grand City Chase logo" width="1600" height="1600" onerror="this.style.display=\'none\'" />' +
    '<div class="gcc-logo">GRAND CITY CHASE</div>' +
    '<div class="gcc-tag">New in the city. One job at a time. Earn the house.</div>' +
    '<div class="gcc-tag-ur">شہر میں نیا۔ ایک وقت میں ایک کام۔ گھر کمائیں۔</div>' +
    '<div class="gcc-bar"><div id="gcc-load-fill"></div></div>' +
    '<div class="gcc-loading">LOADING...</div>' +
    // ROUND 12 (W13b — S7): labels the existing tap-to-continue behaviour;
    // the splash already finishes on any click. No % number is faked.
    '<div class="gcc-loading">TAP TO CONTINUE</div>';
  container.appendChild(el);
  // ROUND 4 (owner: GTA 5-style start flow): the splash reads as a
  // SEQUENCE — logo first, then the tagline line, then the loading bar —
  // instead of everything appearing at once. Still 2.5 s, tap to skip.
  const tagEl = el.querySelector('.gcc-tag');
  const tagUrEl = el.querySelector('.gcc-tag-ur');
  const barEl = el.querySelector('.gcc-bar');
  const loadingEl = el.querySelector('.gcc-loading');
  const tapEl = el.querySelectorAll('.gcc-loading')[1];
  for (const n of [tagEl, tagUrEl, barEl, loadingEl, tapEl]) {
    if (n) { n.style.opacity = '0'; n.style.transition = 'opacity .6s'; }
  }
  const stageTimers = [
    setTimeout(() => { if (tagEl) tagEl.style.opacity = '1'; if (tagUrEl) tagUrEl.style.opacity = '1'; }, 700),
    setTimeout(() => { if (barEl) barEl.style.opacity = '1'; if (loadingEl) loadingEl.style.opacity = '1'; if (tapEl) tapEl.style.opacity = '1'; }, 1300),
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
    if (tapSkipTimer) { clearTimeout(tapSkipTimer); tapSkipTimer = null; }
    // R13 W36-5: if the video is showing, fade it out (250 ms) before
    // clearing — no flash-cut to the menu. (videoShown/logoVideoEl are
    // declared below; finish is only ever called after the body runs.)
    if (videoShown && logoVideoEl) {
      logoVideoEl.style.opacity = '0';
      setTimeout(() => { clearContainer(container); if (typeof onDone === 'function') onDone(); }, 250);
      return;
    }
    clearContainer(container);
    if (typeof onDone === 'function') onDone();
  };
  // ROUND 11 (FINISH — logo video must actually play on slow devices):
  // the static 2.5 s splash must NOT kill the video before it can load.
  // The splash now waits for the video DECISION (canplay -> video path;
  // error -> static path; 5 s decision window -> static path) and only
  // then starts the 2.5 s static timer (or the 12 s video cap). On a fast
  // device canplay fires in ~250 ms, so the video shows immediately as
  // before; on a slow device the video still gets its chance instead of
  // being destroyed by the static timer while its load is queued behind
  // long render frames. R14 W15: 5 s decision window (was 15 s — owner
  // bug 3 Dec, live link AND APK v13: video never started on his phone,
  // 15 s + 2.5 s static = 17.5 s staring at the logo read as a stuck
  // game; a video that cannot start in 5 s must not hold the boot).
  // R13 W36-1: every boot-video decision is logged + recorded (no more
  // silent fallback — a CDP/phone-log read can see which path won).
  const logBootVideo = (path, reason, extra) => {
    try {
      const rec = { path, reason, at: Date.now(), readyState: logoVideoEl ? logoVideoEl.readyState : -1, error: extra || null };
      window.__gccBootVideo = rec;
      console.warn('[GCC boot-video] ' + path + ' — ' + reason, rec);
    } catch (e) {}
  };
  let logoVideoEl = null;
  let timer = null;
  const startStaticTimer = () => { if (!done && !timer) timer = setTimeout(finish, 2500); };
  // ROUND 11 (W6 — logo video): if assets/logo-intro.mp4 exists, play it
  // fullscreen FIRST (tap skips, ends → finish). If it is missing, fails
  // to load, or autoplay is blocked, fall back to the static logo splash
  // above — never a black screen. The video file itself is supplied
  // separately (NOT generated here); with no file in the game folder the
  // static splash runs exactly as before. Muted autoplay: browsers block
  // unmuted autoplay before any user gesture, and a tap here means skip,
  // so sound is never trapped behind the skip.
  const skipEl = document.createElement('div');
  skipEl.className = 'gcc-video-skip';
  skipEl.textContent = 'TAP TO SKIP ✦';
  el.appendChild(skipEl);
  const logoVideo = document.createElement('video');
  logoVideo.className = 'gcc-logo-video';
  logoVideo.src = 'assets/logo-intro.mp4';
  logoVideo.playsInline = true;
  logoVideo.setAttribute('playsinline', '');
  logoVideo.preload = 'auto';
  logoVideo.muted = true;
  logoVideo.disablePictureInPicture = true;
  logoVideo.controls = false;
  el.appendChild(logoVideo);
  logoVideoEl = logoVideo;
  let videoAllowed = true; // cleared if the file is slow/missing/blocked — a late canplay must not pop the video over the static splash
  let videoShown = false;
  let tapSkipTimer = null; // R14 W15: grace timer after a deciding-tap retry (see handleDecidingTap)
  let tapRetryUsed = false; // R14 W15: the deciding tap gets at most ONE play retry
  let lastDecidingTapAt = 0; // R14 W15: dedupe pointerdown/touchstart/click of one physical tap
  // R14 W15: 5 s decision window (was 15 s — see comment above).
  const videoFallbackTimer = setTimeout(() => { videoAllowed = false; logBootVideo('static', 'canplay-timeout-5s'); startStaticTimer(); }, 5000);
  const showLogoVideo = () => {
    if (videoShown || done || !videoAllowed) return;
    videoShown = true;
    clearTimeout(videoFallbackTimer);
    if (tapSkipTimer) { clearTimeout(tapSkipTimer); tapSkipTimer = null; } // R14 W15: retry worked — cancel the tap-skip grace
    clearTimeout(timer); // R13 W36-3: a stale static timer must never fire under a playing video
    logoVideo.style.display = 'block';
    logoVideo.style.opacity = '1'; // R13 W36-5: fade-in, no hard pop
    skipEl.style.display = 'block';
    logBootVideo('video-ok', 'canplay fired');
    // The video owns the splash now: the 12 s safety cap replaces the
    // 2.5 s static timer (which never started — see startStaticTimer).
    timer = setTimeout(finish, 12000);
  };
  logoVideo.addEventListener('canplay', showLogoVideo);
  logoVideo.addEventListener('error', () => { videoAllowed = false; clearTimeout(videoFallbackTimer); logBootVideo('static', 'video-error:' + (logoVideo.error ? logoVideo.error.code : '?')); startStaticTimer(); });
  logoVideo.addEventListener('ended', () => { logBootVideo('video-ok', 'ended'); finish(); });
  // R13 W36-2: retry play() up to 3 times (immediate, +500 ms, +1500 ms);
  // only the LAST failure falls back to static. Muted always (autoplay-safe).
  let playAttempts = 0;
  const attemptPlay = () => {
    if (done || videoShown || !videoAllowed) return;
    playAttempts++;
    try {
      const playP = logoVideo.play();
      if (playP && typeof playP.catch === 'function') playP.catch((err) => {
        logBootVideo('play-rejected', 'play-rejected:' + (err && err.name ? err.name : '?') + ':' + (err && err.message ? err.message : ''));
        if (playAttempts < 3 && !done && !videoShown && videoAllowed) {
          setTimeout(attemptPlay, playAttempts === 1 ? 500 : 1500);
        } else { videoAllowed = false; clearTimeout(videoFallbackTimer); startStaticTimer(); }
      });
    } catch (e) {
      logBootVideo('play-rejected', 'play-threw:' + (e && e.message ? e.message : ''));
      if (playAttempts < 3 && !done && !videoShown && videoAllowed) setTimeout(attemptPlay, 500);
      else { videoAllowed = false; clearTimeout(videoFallbackTimer); startStaticTimer(); }
    }
  };
  attemptPlay();
  // R14 W15 (owner bug 3 Dec — video never plays on phone, game feels
  // stuck at logo; confirmed on BOTH live link and APK v13, file present
  // on both, fault in this shared code): while the video is still
  // deciding, a tap used to ONLY retry play() and never skip, so the
  // player could tap forever with nothing happening. Now a tap during
  // the deciding window gets at most ONE play retry, then skips to the
  // menu: the first distinct tap retries play() once and starts a 1 s
  // grace timer — if the video still has not started when it fires, the
  // tap skips (finish). A second distinct tap skips immediately. A tap
  // AFTER the video is showing still skips via the click handler below;
  // the 1 s grace is cancelled by showLogoVideo if the retry actually
  // starts the video. pointerdown/touchstart/click of ONE physical tap
  // all fire, so taps within 400 ms of each other count as one tap.
  const handleDecidingTap = () => {
    if (done || videoShown || !videoAllowed) return;
    const now = Date.now();
    if (now - lastDecidingTapAt < 400) return;
    lastDecidingTapAt = now;
    if (!tapRetryUsed) {
      tapRetryUsed = true;
      attemptPlay();
      tapSkipTimer = setTimeout(() => {
        if (!done && !videoShown) {
          videoAllowed = false;
          clearTimeout(videoFallbackTimer);
          logBootVideo('static', 'tap-skip-after-retry');
          finish();
        }
      }, 1000);
    } else {
      if (tapSkipTimer) { clearTimeout(tapSkipTimer); tapSkipTimer = null; }
      videoAllowed = false;
      clearTimeout(videoFallbackTimer);
      logBootVideo('static', 'tap-skip');
      finish();
    }
  };
  el.addEventListener('pointerdown', handleDecidingTap, { once: true });
  el.addEventListener('touchstart', handleDecidingTap, { once: true });
  el.addEventListener('click', () => {
    if (videoShown) { finish(); return; } // video playing -> tap skips (finish fades, W36-5)
    if (timer) finish(); // static fallback already running -> tap skips it
    else handleDecidingTap(); // still deciding -> one play retry, then skip (R14 W15)
  });
  return () => { clearTimeout(timer); clearInterval(tick); for (const st of stageTimers) clearTimeout(st); clearTimeout(videoFallbackTimer); if (tapSkipTimer) clearTimeout(tapSkipTimer); clearContainer(container); };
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
  btn.textContent = t('storyGoMenu');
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
      // ROUND 11 (W2 — ONE graphics row): tier names auto/low/hd/fhd;
      // legacy 'medium'/'high' migrate to the matching tier (see
      // normalizeSave above).
      quality: ['auto', 'low', 'hd', 'fhd'].includes(st.quality) ? st.quality
        : st.quality === 'medium' ? 'hd' : st.quality === 'high' ? 'fhd' : 'auto',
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
      // ROUND 15 (W1 — owner boot flow 3 Dec): the NEXT mission is AUTO-SELECTED
      // from the save — the first mission not yet completed. Unlock is sequential,
      // so it is always unlocked. Its row is highlighted + badged and scrolled
      // into view; tapping its START / REPLAY starts it at once (onSelectMission).
      // All missions done → no next row (every row offers REPLAY).
      const nextIdx = MISSIONS.findIndex((m) => !doneSet.has(m.id));
      const nextId = nextIdx >= 0 ? MISSIONS[nextIdx].id : null;
      const rows = MISSIONS.map((m, i) => {
        const unlocked = i === 0 || doneSet.has(MISSIONS[i - 1].id);
        const isDone = doneSet.has(m.id);
        const isNext = m.id === nextId;
        const stars = (save && save.stars && save.stars[m.id]) || 0;
        const starStr = isDone ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
        const label = currentLanguage === 'ur' ? m.nameUr : m.name;
        // ROUND 11 (W5 — timer rule): each mission shows its own time
        // limit (10 or 15 min from its timerSeconds).
        const mins = Math.round((m.timerSeconds || 600) / 60);
        // ROUND 12 (W13b — S5c): each row shows its objective under the
        // name, so the player knows the job before starting; a finished
        // mission offers REPLAY instead of COMPLETE.
        const objective = currentLanguage === 'ur' ? m.objectiveUr : m.objective;
        return '<div class="gcc-mission' + (isNext ? ' gcc-next' : '') + '"' + (isNext ? ' data-next-mission="1"' : '') + '><span>' + (isNext ? '<span class="gcc-next-badge">▶ ' + t('nextMission') + '</span>' : '') + (i + 1) + '. ' + label +
          ' <span class="gcc-sub">— ' + m.reward + ' ' + t('coins') + ' • ⏱ ' + mins + ' min</span>' +
          (m.requiresNight ? ' <span class="gcc-sub">• 🌙 ' + t('nightOnlyShort') + '</span>' : '') +
          '<br><span class="gcc-sub">' + t('objective') + ': ' + objective + '</span></span>' +
          (unlocked
            ? '<span>' + (isDone ? '<span class="stars">' + starStr + '</span> ' : '') +
              '<button class="gcc-btn small gold" data-mission="' + m.id + '">' +
              (isDone ? t('replay') : t('start')) + '</button></span>'
            : '<span class="lock">🔒 ' + t('locked') + '</span>') +
          '</div>';
      }).join('');
      el.innerHTML =
        '<div class="gcc-panel"><div class="gcc-logo" style="font-size:28px">' + t('missions') + '</div>' +
        '<div class="gcc-h">' + t('missionBrief') + '</div>' +
        '<div class="gcc-sub">' + t('yourCoins') + ': ◉ $' + coins.toLocaleString('en-US') + '</div>' +
        '<div style="margin-top:10px">' + rows + '</div>' +
        '<button class="gcc-btn gold" data-act="freeroam">🚗 ' + t('freeRoam') + '</button>' +
        '<button class="gcc-btn" data-act="back">' + t('back') + '</button></div>';
    } else if (view === 'settings') {
      const st = readSettings();
      const qOn = (q) => (st.quality === q ? ' on' : '');
      const onOff = (v) => (v ? ' on' : '');
      el.innerHTML =
        '<div class="gcc-panel"><div class="gcc-logo" style="font-size:28px">' + t('settings') + '</div>' +
        // ROUND 12 (W13b — S16): How To Play is re-openable from Settings.
        '<button class="gcc-btn" data-act="howto">' + t('howToPlay') + '</button>' +
        '<div class="gcc-h">' + t('language') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + (currentLanguage === 'en' ? ' on' : '') + '" data-lang="en">English</button>' +
        '<button class="gcc-btn small' + (currentLanguage === 'ur' ? ' on' : '') + '" data-lang="ur">اردو</button>' +
        '</div>' +
        '<div class="gcc-h">' + t('graphics') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + qOn('auto') + '" data-quality="auto">Auto</button>' +
        '<button class="gcc-btn small' + qOn('low') + '" data-quality="low">Low</button>' +
        // ROUND 11 (W2 — ONE graphics row): AUTO + Low + HD + Full HD.
        // One row, top of Settings under Graphics — it replaces the old
        // Medium/High buttons AND the three buried R8 rows (HD on/off,
        // Quality Auto/Low/Medium/High/Ultra, Resolution HD/Full HD).
        // Tiers scale QUALITY ONLY (pixel ratio, shadows, textures,
        // draw distance) — all content stays on every tier, Low included.
        '<button class="gcc-btn small' + qOn('hd') + '" data-quality="hd">HD</button>' +
        '<button class="gcc-btn small' + qOn('fhd') + '" data-quality="fhd">Full HD</button>' +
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
        '<div class="gcc-sub">' + t('aimAssistDesc') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.aimAssist) + '" data-set="aimAssist" data-val="true">' + t('aimAssist') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.aimAssist) + '" data-set="aimAssist" data-val="false">' + t('aimAssist') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-sub">' + t('autoAccelDesc') + '</div>' +
        '<div class="gcc-row">' +
        '<button class="gcc-btn small' + onOff(st.autoAccel) + '" data-set="autoAccel" data-val="true">' + t('autoAccel') + ': ' + t('on') + '</button>' +
        '<button class="gcc-btn small' + onOff(!st.autoAccel) + '" data-set="autoAccel" data-val="false">' + t('autoAccel') + ': ' + t('off') + '</button>' +
        '</div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('sensitivity') + '</span><input type="range" min="0.5" max="2" step="0.1" value="' + st.sensitivity + '" data-slider="sensitivity" class="gcc-slider" aria-label="' + t('sensitivity') + '"></div>' +
        '<div class="gcc-sub">' + t('steerSensitivityDesc') + '</div>' +
        '<div class="gcc-row"><span class="gcc-sub" style="margin:0 8px 0 0">' + t('steerSensitivity') + '</span><input type="range" min="0.5" max="2" step="0.1" value="' + st.steerSensitivity + '" data-slider="steerSensitivity" class="gcc-slider" aria-label="' + t('steerSensitivity') + '"></div>' +
        '<div class="gcc-sub">' + t('cameraDistanceDesc') + '</div>' +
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
      // ROUND 11 (W6 — menu redesign, Truckers-of-Europe-3 LAYOUT, OUR
      // art only): top bar (profile/level, language, settings), centre
      // neon stage (OUR logo art: boy + girl + red sports car, rainy
      // neon city), left LOCAL leaderboard (real local save data only —
      // mission stars, never fake players), bottom-left stats (coins /
      // cars unlocked / missions), bottom-right big PLAY. NO Multiplayer
      // button (v1 is offline), NO real-money shop badge. Every real
      // function is kept: Continue, Play, Missions, Settings, How To
      // Play, Coin Rush, Parking Master, Garage/Shop (in-game, via the
      // SHOP button + garage zone — unchanged), Character (the injected
      // CHANGE CHARACTER button after HOW TO PLAY — unchanged), quality
      // (the ONE Graphics row in Settings — unchanged).
      el.classList.add('gcc-menu-screen');
      // ROUND 12 (W13b — S5a): a save object always exists (showMenu
      // passes toSaveState()), so gate CONTINUE on real progress: a
      // stored save, a finished mission, or earned coins.
      const hasSave = loadGame() !== null || missionsDone.length > 0 || coins > 0;
      // ROUND 15 (W14 — D3): the profile must NOT show a default "Arslan"
      // before the player has ever picked a hero. save.character cannot
      // tell "picked Arslan" from "never picked" (defaultSave fills
      // 'arslan' in), so the picked signal is localStorage 'gcc_character'
      // — written ONLY by the character-select pick handler
      // (modules/characters.js:1690). No key yet → "Choose your hero"
      // (EN + UR, t('chooseHero')); avatar shows '?' until picked.
      let pickedChar = null;
      try {
        const stored = localStorage.getItem('gcc_character');
        if (['arslan', 'sara', 'danish', 'ayesha', 'bilal', 'kamran', 'usman', 'hina'].includes(stored)) pickedChar = stored;
      } catch (e) { /* storage unavailable — treat as not picked */ }
      const charLabel = pickedChar ? pickedChar.charAt(0).toUpperCase() + pickedChar.slice(1) : t('chooseHero');
      const charInitial = pickedChar ? charLabel.charAt(0) : '?';
      const totalStars = Object.values((save && save.stars) || {}).reduce((a, s) => a + (Number(s) || 0), 0);
      const level = 1 + missionsDone.length; // honest level: 1 + missions finished
      const carsUnlocked = ((save && save.unlockedVehicles) || []).length;
      // LOCAL leaderboard: the player's own finished missions, best
      // stars first. Nothing here is invented — with no finished
      // mission the panel says so instead of showing fake players.
      const lbRows = missionsDone.map((id) => {
        const m = getMission(id);
        const st = ((save && save.stars) || {})[id] || 0;
        return { name: m ? (currentLanguage === 'ur' ? m.nameUr : m.name) : id, stars: st, reward: m ? m.reward : 0 };
      }).sort((a, b) => b.stars - a.stars || b.reward - a.reward).slice(0, 5);
      const lbHtml = lbRows.length
        ? lbRows.map((r) => '<div class="gcc-lb-row"><span>' + r.name + '</span><span class="stars">' + '★'.repeat(r.stars) + '☆'.repeat(Math.max(0, 3 - r.stars)) + '</span></div>').join('')
        : '<div class="gcc-lb-row"><span>' + (currentLanguage === 'ur' ? 'ابھی کوئی مشن مکمل نہیں — پہلا ریکارڈ بنانے کے لیے مشن 1 کھیلیں۔' : 'No missions finished yet — play Mission 1 to set your first record.') + '</span></div>';
      // ROUND 4 (owner: RESUME must be prominent): when a save exists,
      // RESUME/CONTINUE is FIRST and GOLD and BIG, showing progress +
      // coins on the button itself; PLAY comes second. Without a save,
      // PLAY is first + gold as before and CONTINUE is disabled below.
      const continueBtn = '<button class="gcc-btn' + (hasSave ? ' gold big' : '') + '" data-act="continue"' + (hasSave ? '' : ' disabled') + '>' + t('continue') + (hasSave ? ' \u2014 ' + missionsDone.length + '/' + MISSIONS.length + ' \u2022 ◉ $' + coins.toLocaleString('en-US') : '') + '</button>';
      el.innerHTML =
        '<div class="gcc-menu">' +
        '<div class="gcc-topbar">' +
        '<div class="gcc-profile"><div class="gcc-avatar">' + charInitial + '</div>' +
        '<div style="min-width:0"><div class="gcc-pname">' + charLabel + '</div>' +
        '<div class="gcc-psub">Lvl. ' + level + ' &nbsp;•&nbsp; ' + missionsDone.length + '/' + MISSIONS.length + ' &nbsp;•&nbsp; ' + totalStars + '★</div></div></div>' +
        '<div class="gcc-topbtns">' +
        '<button class="gcc-btn small' + (currentLanguage === 'en' ? ' on' : '') + '" data-lang-menu="en">EN</button>' +
        '<button class="gcc-btn small' + (currentLanguage === 'ur' ? ' on' : '') + '" data-lang-menu="ur">اردو</button>' +
        '<button class="gcc-btn small" data-act="settings">⚙️ <span class="gcc-topbtn-label">' + t('settings') + '</span></button>' +
        '</div></div>' +
        '<div class="gcc-mid">' +
        '<div class="gcc-lb"><div class="gcc-lb-title">' + (currentLanguage === 'ur' ? 'میرے ریکارڈ' : 'MY RECORDS') + '</div>' + lbHtml + '</div>' +
        '<div class="gcc-stage"><img src="assets/logo.webp" alt="Grand City Chase — boy and girl with a red sports car in a neon rainy night city" width="1600" height="1600" onerror="this.style.display=\'none\'" />' +
        '<div class="gcc-stage-tag">GRAND CITY CHASE &nbsp;•&nbsp; ' + t('tagline') + '</div></div>' +
        '</div>' +
        '<div class="gcc-bottom">' +
        '<div class="gcc-stats">' +
        '<div class="gcc-stat"><b>◉ $' + coins.toLocaleString('en-US') + '</b><span>' + t('yourCoins') + '</span></div>' +
        '<div class="gcc-stat"><b>' + carsUnlocked + '</b><span>' + (currentLanguage === 'ur' ? 'گاڑیاں' : 'CARS UNLOCKED') + '</span></div>' +
        '<div class="gcc-stat"><b>' + missionsDone.length + '/' + MISSIONS.length + '</b><span>' + t('missions') + '</span></div>' +
        '</div>' +
        '<div class="gcc-playrow">' +
        (hasSave ? continueBtn : '') +
        '<button class="gcc-btn big' + (hasSave ? '' : ' gold') + '" data-act="play">' + t('play') + '</button>' +
        (hasSave ? '' : continueBtn) +
        '</div></div>' +
        '<div class="gcc-menubtns">' +
        '<button class="gcc-btn" data-act="missions">' + t('missions') + '</button>' +
        '<button class="gcc-btn" data-act="howto">' + t('howToPlay') + '</button>' +
        '<button class="gcc-btn" data-act="story-r8">📖 ' + (currentLanguage === 'ur' ? 'کہانی' : 'STORY') + '</button>' +
        '<button class="gcc-btn" data-act="changechar-r8">👤 ' + (currentLanguage === 'ur' ? 'کردار بدلیں' : 'CHANGE CHARACTER') + '</button>' +
        '<button class="gcc-btn" data-act="coinrush">🪙 ' + (currentLanguage === 'ur' ? 'سکے رش' : 'Coin Rush') + '</button>' +
        '<button class="gcc-btn" data-act="parking">🅿️ ' + (currentLanguage === 'ur' ? 'پارکنگ ماسٹر' : 'Parking Master') + '</button>' +
        '</div>' +
        '</div>';
    }
    container.appendChild(el);
    // ROUND 15 (W1): the auto-selected NEXT mission scrolls into view when
    // the missions view opens, so the player sees it without hunting.
    if (view === 'missions') {
      const nr = container.querySelector('[data-next-mission]');
      if (nr) { try { nr.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    }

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
        } else if (act === 'freeroam') {
          // ROUND 15 (W1): drive without a mission — PLAY's old free-roam
          // path, now an explicit choice on the mission screen.
          if (typeof cb.onFreeRoam === 'function') cb.onFreeRoam();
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
    // ROUND 11 (W6 — menu redesign): the top-bar language toggle stays
    // on the menu (it re-renders the menu, NOT the settings view — the
    // settings-view [data-lang] handler above always renders settings).
    el.querySelectorAll('[data-lang-menu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLanguage(btn.getAttribute('data-lang-menu'));
        if (typeof cb.onLanguage === 'function') cb.onLanguage(currentLanguage);
        pushSettings({ language: currentLanguage });
        render('menu');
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
// MissionSystem — orchestrates the 11 missions, coins, unlocks + auto-save.
// ---------------------------------------------------------------------------
// ROUND 13 (W38 — M7 night gate): is it night right now?
// Night = lamps mostly on (world.getDarkness() >= 0.5) — the SAME
// threshold as the HUD DAY/NIGHT label (index.html: darkness < 0.5 is
// DAY), so the gate never disagrees with the label. Measured flips on
// the live world: dusk tod ~0.788, dawn tod ~0.263 (twilight counts as
// night). Priority: gameState.isNight (the coordinator passes
// world.getDarkness() >= 0.5 from startMission) wins; then the world's
// own clock; no clock at all -> null (unknown: the caller ALLOWS, so
// headless runs with world=null keep passing — W24 chain).
export function isNightNow(gameState, world) {
  if (gameState && typeof gameState.isNight === 'boolean') return gameState.isNight;
  const w = world || null;
  if (w && typeof w.getDarkness === 'function') {
    const d = w.getDarkness();
    if (typeof d === 'number' && Number.isFinite(d)) return d >= 0.5;
  }
  if (w && typeof w.getTimeOfDay === 'function') {
    const t = w.getTimeOfDay();
    if (typeof t === 'number' && Number.isFinite(t)) {
      const tod = ((t % 1) + 1) % 1;
      return tod < 0.22 || tod > 0.85; // world.js DAY_START / DAY_END
    }
  }
  return null;
}
export class MissionSystem {
  constructor(save, world) {
    this.saveData = normalizeSave(save || loadGame() || {});
    this.world = world || null;
    this.missionsDone = this.saveData.missionsDone.slice();
    this.stars = Object.assign({}, this.saveData.stars);
    this.coins = this.saveData.coins;
    this.unlockedVehicles = (this.saveData.unlockedVehicles || []).slice();
    this.unlockedOutfits = (this.saveData.unlockedOutfits || []).slice();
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
    return MISSIONS.map((m, i) => ({
      id: m.id,
      level: i + 1, // ROUND 12 (W9): missions ARE the levels, 1..11 in order
      name: m.name,
      nameUr: m.nameUr,
      reward: m.reward,
      timer: m.timer,
      timerSeconds: m.timerSeconds,
      location: m.location,
      unlocked: this.isUnlocked(m.id),
      done: this.missionsDone.includes(m.id),
      stars: this.stars[m.id] || 0,
      requiresNight: m.requiresNight === true, // ROUND 13 (W38)
    }));
  }

  // ROUND 13 (W25 — Next Mission, owner finding #1): the mission-select
  // list for the mission-complete screen. Every mission, in order, with
  // its locked / unlocked / done / stars state plus isNext (the one the
  // "NEXT MISSION" button starts) and the objective, EN + UR, so the
  // player can pick any unlocked mission straight from the complete
  // screen instead of going back to the menu / phone.
  getMissionList() {
    const next = this.getNextMission();
    const nextId = next ? next.id : null;
    return MISSIONS.map((m, i) => ({
      id: m.id,
      level: i + 1,
      name: m.name,
      nameUr: m.nameUr,
      reward: m.reward,
      timer: m.timer,
      timerSeconds: m.timerSeconds,
      location: m.location,
      objective: m.objective,
      objectiveUr: m.objectiveUr,
      unlocked: this.isUnlocked(m.id),
      done: this.missionsDone.includes(m.id),
      stars: this.stars[m.id] || 0,
      requiresNight: m.requiresNight === true, // ROUND 13 (W38)
      isNext: m.id === nextId,
    }));
  }

  // ROUND 12 (W9): the next level to play — the first mission that is
  // unlocked but not done yet (null when every mission is done). The
  // menu's CONTINUE button should start this one, so the player keeps
  // playing mission after mission in order.
  getNextMission() {
    for (const m of MISSIONS) {
      if (this.isUnlocked(m.id) && !this.missionsDone.includes(m.id)) return m;
    }
    return null;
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
    // ROUND 13 (W38 — M7 night gate): night-only missions refuse in
    // daytime BEFORE any runtime exists, so no timer starts and no slot
    // is taken. The clock comes from gameState.isNight (coordinator
    // passes world.getDarkness() >= 0.5) or, failing that, from
    // this.world's clock; with no clock at all (headless) the start is
    // allowed so the W24 chain keeps passing.
    if (mission.requiresNight === true) {
      const night = isNightNow(gameState, this.world);
      if (night === false) return { ok: false, reason: 'night-only', missionId: id };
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
      // ROUND 8 — character id for Ayesha rules (haggler discount is in
      // buyItem/buyStreetItem via state.character; the M3 spotted limit
      // is set in missionStart from runtime.character). The coordinator
      // passes gameState.character; fall back to the save character.
      character: (gameState && (gameState.character ||
        (gameState.options && gameState.options.character))) ||
        this.saveData.character || 'arslan',
      // So missionStart / missionFail can emit 'mission-anim' /
      // 'mission-failed' even when they only see the runtime.
      onEvent: (gameState && typeof gameState.onEvent === 'function') ? gameState.onEvent : null,
    };
    mission.start(runtime);
    this.active = runtime;
    if (gameState && typeof gameState.onObjective === 'function') {
      // R31: report the FIRST PHASE label (the actual destination the
      // red route points at), not the generic mission objective —
      // the route pin/HUD name the place from this label.
      const first = mission.phases && mission.phases[0];
      gameState.onObjective(
        (first && first.label) || mission.objective,
        (first && first.labelUr) || mission.objectiveUr);
    }
    return { ok: true, status: 'active', missionId: id, runtime };
  }

  update(dt, gameState) {
    if (!this.active || this.active.status !== 'active') return { status: 'idle' };
    const mission = getMission(this.active.missionId);
    if (!mission) { this.active = null; return { status: 'idle' }; }
    // ROUND 13 (W25 — reward bug): the coordinator's event handler runs
    // inside mission.update() (stage-complete / mission-complete emits).
    // The emits themselves are now throw-proof, but a world adapter
    // (showMarker / setWeather) can still throw mid-update. The grant
    // must survive that: if the runtime already reached a terminal
    // state, rebuild the terminal result from the runtime (re-emit is
    // throw-proof, and _onComplete's stamp below stops any double-pay);
    // if it is still active, report the live state and let the next
    // frame retry — never let one bad frame lose the reward or kill
    // the game loop with an uncaught throw.
    let result;
    try {
      result = mission.update(dt, gameState || {}, this.active);
    } catch (e) {
      if (this.active && this.active.status === 'complete') {
        result = mission.complete(this.active, {});
      } else if (this.active && this.active.status === 'failed') {
        result = mission.fail(this.active, this.active.failReason || 'failed');
      } else if (this.active) {
        return {
          status: 'active', missionId: this.active.missionId,
          phaseIndex: this.active.phaseIndex,
          timeLeft: this.active.timeLeft, timeTaken: this.active.timeTaken,
        };
      } else {
        return { status: 'idle' };
      }
    }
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
    // ROUND 13 (W25 — reward bug, IDEMPOTENCY): completing the SAME run
    // twice must never pay twice. update() + complete() already guard
    // via this.active === null, but _onComplete itself is the grant —
    // stamp the result (and the runtime) on the first grant and refuse
    // a second grant for the same result object. A REPLAY is a fresh
    // runtime + fresh result, so it still pays (the game's replay
    // economy is unchanged); only the same run is protected.
    if (!result || result._rewardPaid) return result;
    result._rewardPaid = true;
    if (this.active) this.active._rewardPaid = true;
    // The grant: reward + star bonus, exactly once. The balance BEFORE
    // the grant is recorded so the complete screen can show the true
    // post-grant balance (coinsAfter) instead of the pre-grant number
    // the 'mission-complete' event carried (the event fires BEFORE this
    // runs — see missionComplete). Stage coins are NOT here: they were
    // paid per-phase by the coordinator on 'stage-complete'.
    const total = (typeof result.totalCoins === 'number' && isFinite(result.totalCoins))
      ? result.totalCoins : 0;
    result.coinsBefore = this.coins;
    if (!this.missionsDone.includes(result.missionId)) {
      this.missionsDone.push(result.missionId);
    }
    this.stars[result.missionId] = Math.max(
      this.stars[result.missionId] || 0, result.stars);
    this.coins += total;
    // ROUND 8 — mission unlocks are recorded in the save HERE, once, on
    // completion (vehicles / outfits / shop items / bonus coins from
    // mission.unlocks). Stage coins are NOT touched here — they were
    // already paid by the coordinator on each 'stage-complete' event.
    const mission = getMission(result.missionId);
    const unlocks = (mission && mission.unlocks) || {};
    if (Array.isArray(unlocks.vehicles)) {
      for (const v of unlocks.vehicles) {
        if (typeof v === 'string' && !this.unlockedVehicles.includes(v)) this.unlockedVehicles.push(v);
      }
    }
    if (Array.isArray(unlocks.outfits)) {
      for (const o of unlocks.outfits) {
        if (typeof o !== 'string') continue;
        if (!this.unlockedOutfits.includes(o)) this.unlockedOutfits.push(o);
        // An unlocked outfit is owned (free) — buyItem then reports it
        // as already-owned instead of charging for it.
        if (!this.saveData.ownedItems.includes(o)) this.saveData.ownedItems.push(o);
      }
    }
    if (Array.isArray(unlocks.items)) {
      for (const it of unlocks.items) {
        if (typeof it === 'string' && !this.saveData.ownedItems.includes(it)) {
          this.saveData.ownedItems.push(it);
        }
      }
    }
    if (typeof unlocks.bonusCoins === 'number' && unlocks.bonusCoins > 0) {
      this.coins += unlocks.bonusCoins;
      result.unlockBonusCoins = unlocks.bonusCoins;
    }
    result.unlockedVehicles = this.unlockedVehicles.slice();
    result.unlockedOutfits = this.unlockedOutfits.slice();
    // ROUND 13 (W25): the balance AFTER the whole grant (reward + bonus
    // + unlock bonus). The complete screen MUST read this, never the
    // pre-grant balance — that is what "reward showed 0" looked like
    // when the display read the wrong moment.
    result.coinsAfter = this.coins;
    this.active = null;
    this.save();
    return result;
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
      unlockedVehicles: this.unlockedVehicles.slice(),
      unlockedOutfits: this.unlockedOutfits.slice(),
      activeMission: this.active ? this.active.missionId : null,
    };
  }

  toSaveState(extra) {
    const pos = (extra && (extra.playerPos || extra.position)) || this.saveData.playerPosition;
    return normalizeSave(Object.assign({}, this.saveData, extra || {}, {
      coins: this.coins,
      missionsDone: this.missionsDone.slice(),
      stars: Object.assign({}, this.stars),
      unlockedVehicles: this.unlockedVehicles.slice(),
      unlockedOutfits: this.unlockedOutfits.slice(),
      playerPosition: pos && typeof pos === 'object'
        ? { x: pos.x || 0, y: pos.y || 0, z: pos.z || 0 }
        : this.saveData.playerPosition,
    }));
  }

  save(extra) {
    this.saveData = saveGame(this.toSaveState(extra));
    return this.saveData;
  }

  // ROUND 8 — stage coins + side-task rewards are paid by the coordinator
  // from events ('stage-complete' / 'task-complete' in handleMissionEvent).
  // This is the ONE coin ledger for those payments: add + auto-save.
  // (Mission reward + star bonus are added by _onComplete, never here.)
  addCoins(n) {
    const amount = Math.floor(n) || 0;
    if (amount <= 0) return this.coins;
    this.coins += amount;
    this.save();
    return this.coins;
  }
}
