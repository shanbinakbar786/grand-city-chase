/**
 * Grand City Chase — Round 13 (W35): MISSION TIMERS SIZED PER MISSION
 * + MISSIONS 12–15.
 * ======================================================================
 * OWNER ORDER (2 Dec 2026 ~23:26 PKT, Big R13 List items F + G).
 *
 * This module is a DELIVERY module, not a live module yet. W25 OWNS
 * modules/missions.js right now, so W35 does NOT edit it. The
 * coordinator merges this file into missions.js AFTER W25 lands, using
 * the EXACT patch specs in ~/workspace/gcc-r5-harness/r13-w35-notes.md
 * (insertion anchors + code). Nothing in this file is wired into
 * index.html yet; nothing here deploys or builds an APK.
 *
 * CONTENTS
 * --------
 *  1. MISSION_TIMER_TABLE — the per-mission timer table for ALL 15
 *     missions (the single source the merge uses). Classification rule
 *     (route = sum of consecutive target-to-target legs, measured from
 *     Downtown (0,0) — see the harness for the recomputation):
 *       SMALL: <= 5 phases AND route <= 700 m AND no on-foot climb
 *              -> 300 s (5 min).
 *       BIG:   >= 6 phases OR route > 700 m OR on-foot climb
 *              -> 600 s (10 min) when route <= 700 m and no climb,
 *                 else 900 s (15 min).
 *     Only 3 missions change: M1 600->300, M2 600->300, M3 900->600.
 *     A 5-minute mission NEVER gets a 10-minute timer. The `timer`
 *     label follows the seconds: 300='short', 600='medium', 900='big'
 *     (M4's label 'short' is wrong for 900 s and is fixed to 'big').
 *  2. R13B_MISSIONS — missions 12–15 as full mission objects in the
 *     exact M1–M11 shape (id, name/nameUr, reward, timer/timerSeconds,
 *     location, unlockAfter, unlocks, description/descriptionUr,
 *     objective/objectiveUr, phases, start/update/complete/fail).
 *     The four start/update/complete/fail methods below call
 *     missionStart / missionUpdate / missionComplete / missionFail —
 *     those functions live in missions.js, NOT in this file, so the
 *     methods ONLY resolve after the merge pastes these objects into
 *     the MISSIONS array. Do NOT call them on this standalone module;
 *     the harness tests them on a merged preview built from this file
 *     (see check-r13-w35-missions.mjs). Importing this module is safe:
 *     the calls sit inside function bodies and never run standalone.
 *  3. R13B_LOCATIONS — 4 new LOCATIONS entries the merge adds
 *     (promenade + forest = the owner's Big List item H, locations
 *     10->12... now 14->18 with rail + ferry): the new locations open
 *     with the missions that first use them, and — like M11's
 *     'mountains' — they are NOT in index.html's 10-centre district
 *     map, so live play falls back to the baked phase targets (the
 *     R8 "world wins" design; W24 notes). That is deliberate: it keeps
 *     the beach rescue points, the forest trail, the station stair
 *     bases and the ferry pier roots as the real live targets instead
 *     of a district centre.
 *  4. R13B_3STAR — per-mission 3-star totals for M12–M15 and the NEW
 *     3-star grand total for all 15 missions (67,225).
 *
 * TARGET GROUNDING (all verified in the harness against the real
 * game files — see r13-w35-notes.md §4):
 *  - M12 Beach Rescue: existing beach boardwalk (z ~118) + sand
 *    (z 125–148). W30's dedicated sea-view promenade has NOT landed
 *    yet; these targets sit on the promenade line the boardwalk
 *    already is. W2's moored boats (252,168)/(-252,168) are in the
 *    water — no phase targets a boat (missionUpdate has no boarding
 *    mechanic); the rescue happens on the sand, the boats are the
 *    scene. Umbrellas at (-35,155)/(20,150) are 15+ m from every
 *    target. terrainHeight = 0 at every M12 target.
 *  - M13 Forest Trail: the existing village tree belt (x -56..56,
 *    z -170..-122). W31's dedicated forest has NOT landed yet; this
 *    is the densest tree stand in the game today. Trail targets sit
 *    on the clear z=-162 line between the tree rows (rows -170/-154,
 *    so >= 7 m from any trunk even with jitter) and >= 8 m from any
 *    house centre (house rows -170/-154; the 6.5 m exclusion never
 *    bites at |dz| = 8). When W31 lands the real forest, the
 *    coordinator may re-point these targets.
 *  - M14 Night Delivery: a SEPARATE night mission. It does NOT touch
 *    M7's night gate (index.html) and adds no gate of its own. The
 *    `timeOfDay: 'night'` field is ADVISORY data for W34/coordinator:
 *    when the day/night cycle lands, set night at M14 start and
 *    restore it after — the mission plays correctly without it.
 *  - M15 Grand City Tour (train/metro/ferry): station targets are
 *    the EXACT stair-base positions from city-rail.js stationPositions()
 *    (train West Central (-406.6,38), metro Downtown North (38,-406.6),
 *    metro Airport North (298,-406.6)); ferry targets are the pier
 *    ROOTS on sand (130,162)/(270,162) from city-ships.js PIERS — the
 *    sea AABB blocks walking past z=165 until the W18 walkway patch
 *    lands, so no target sits past z=165. All terrainHeight = 0.
 *
 * REAL-WORLD-LIKE RULE (owner order 2 Dec ~23:31 PKT): this delivery
 * adds NO geometry, NO mesh, NO prop and NO texture — mission data
 * only — so it introduces nothing boxy or placeholder-like. Verdicts
 * on the existing target-site props are in r13-w35-notes.md §7.
 */

import { Vector3 } from './missions.js';

// ---------------------------------------------------------------------------
// 1. PER-MISSION TIMER TABLE — ALL 15 MISSIONS (merge source of truth)
//    routeM = sum of consecutive target legs from Downtown (0,0),
//    recomputed by the harness from the real phase targets.
// ---------------------------------------------------------------------------
export const MISSION_TIMER_TABLE = [
  // id           phases routeM  size    oldTimer  newTimer  change
  { id: 'mission-1',  phases: 5,  routeM: 591,  size: 'small', oldTimerSeconds: 600, newTimerSeconds: 300, timer: 'short',  change: 'CHANGE 600->300' },
  { id: 'mission-2',  phases: 5,  routeM: 629,  size: 'small', oldTimerSeconds: 600, newTimerSeconds: 300, timer: 'short',  change: 'CHANGE 600->300' },
  { id: 'mission-3',  phases: 6,  routeM: 537,  size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 600, timer: 'medium', change: 'CHANGE 900->600' },
  { id: 'mission-4',  phases: 6,  routeM: 947,  size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same (label short->big)' },
  { id: 'mission-5',  phases: 7,  routeM: 973,  size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-6',  phases: 5,  routeM: 1454, size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-7',  phases: 6,  routeM: 2468, size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-8',  phases: 10, routeM: 3220, size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-9',  phases: 6,  routeM: 1359, size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-10', phases: 5,  routeM: 709,  size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same' },
  { id: 'mission-11', phases: 6,  routeM: 502,  size: 'big',   oldTimerSeconds: 900, newTimerSeconds: 900, timer: 'big',    change: 'same (on-foot climb)' },
  { id: 'mission-12', phases: 5,  routeM: 350,  size: 'small', oldTimerSeconds: null, newTimerSeconds: 300, timer: 'short',  change: 'NEW' },
  { id: 'mission-13', phases: 6,  routeM: 344,  size: 'big',   oldTimerSeconds: null, newTimerSeconds: 600, timer: 'medium', change: 'NEW' },
  { id: 'mission-14', phases: 5,  routeM: 974,  size: 'big',   oldTimerSeconds: null, newTimerSeconds: 900, timer: 'big',    change: 'NEW' },
  { id: 'mission-15', phases: 7,  routeM: 2384, size: 'big',   oldTimerSeconds: null, newTimerSeconds: 900, timer: 'big',    change: 'NEW' },
];

// ---------------------------------------------------------------------------
// 3. NEW LOCATIONS (merge adds these to LOCATIONS in missions.js)
// ---------------------------------------------------------------------------
export const R13B_LOCATIONS = [
  { id: 'promenade', name: 'Sea-View Promenade', nameUr: 'سمندر کنارہ سیر گاہ', unlockAfter: 'mission-11' },
  { id: 'forest', name: 'Forest Trail', nameUr: 'جنگل کی پگڈنڈی', unlockAfter: 'mission-12' },
  { id: 'rail', name: 'Rail Stations', nameUr: 'ریل اسٹیشن', unlockAfter: 'mission-14' },
  { id: 'ferry', name: 'Ferry Piers', nameUr: 'فیری گھاٹ', unlockAfter: 'mission-14' },
];

// ---------------------------------------------------------------------------
// 2. MISSIONS 12–15 (merge pastes these into the MISSIONS array)
// ---------------------------------------------------------------------------
export const R13B_MISSIONS = [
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
];

// ---------------------------------------------------------------------------
// 4. 3-STAR TOTALS (reward + 50% star bonus + stage coins; W9/W24
//    convention). NEW GRAND TOTAL for all 15 missions at 3 stars,
//    including unlock bonuses (M2 +100, M9 +200, M11 +250, M12 +150,
//    M13 +200, M14 +200, M15 +300 = +1,400 over the stage+reward sum):
//      old grand 47,875
//      + M12 3,800 + 150 = 3,950
//      + M13 4,300 + 200 = 4,500
//      + M14 4,200 + 200 = 4,400
//      + M15 6,200 + 300 = 6,500
//      = 67,225.
// ---------------------------------------------------------------------------
export const R13B_3STAR = {
  'mission-12': { reward: 1800, starBonus: 900, stageSum: 1100, total3Star: 3800, unlockBonus: 150 },
  'mission-13': { reward: 2000, starBonus: 1000, stageSum: 1300, total3Star: 4300, unlockBonus: 200 },
  'mission-14': { reward: 2200, starBonus: 1100, stageSum: 900, total3Star: 4200, unlockBonus: 200 },
  'mission-15': { reward: 3000, starBonus: 1500, stageSum: 1700, total3Star: 6200, unlockBonus: 300 },
};
export const R13B_GRAND_TOTAL_3STAR = 67225; // 47,875 + 3,950 + 4,500 + 4,400 + 6,500
export const R13B_OLD_GRAND_TOTAL_3STAR = 47875;
