// ============================================================================
// Grand City Chase — CRICKET MATCH (R15F W18, owner order 5 Dec 2026)
// ----------------------------------------------------------------------------
// The cricket ground (modules/city-cricket.js — GRAND CITY CRICKET
// STADIUM) is alive AND playable, in one module:
//
//   1. AMBIENT NPC MATCH — always running while the player is NOT in a
//      player match: the bowler delivers (real moving ball, one bounce),
//      the batsman hits / dots / gets out, the ball goes to a fielder
//      or the boundary and comes back, the score + overs advance, and
//      the big north scoreboard repaints. The existing placed NPCs
//      (batsman, bowler, keeper, umpire, 8 fielders — city-people.js)
//      are reused; the batsman/bowler get a small torso twist on the
//      delivery / hit so the match reads as played, not posed.
//   2. PLAYABLE MATCH — the player joins at the pitch: bats first (2
//      overs, 12 balls, 3 wickets), then bowls (2 overs). Timing-based:
//      SWING (button / Space / E) as the ball reaches the batsman; BOWL
//      (button / Space / E) once to release at the pace-meter's gold zone.
//      win/tie/loss result, coins reward (WIN 100 / TIE 25 / LOSS 0).
//      A flat cricket bat (own mesh — NOT the round baseball-bat in
//      handheld.js) is attached to the player's hand while batting.
//   3. TICKETS — Normal 50 / VIP 120 coins, bought at the booth outside
//      the east gate. SAME kinds + SAME flow as the cinema (W19):
//      counter -> pay coins -> ticket issued (persisted in saveData,
//      one ticket per visit) -> entry gated -> ticket consumed on EXIT.
//      The gate is a VISIBLE shut gate (2 steel panels + a collider)
//      that opens when a ticket-holder approaches; no ticket + inside
//      the ground = the steward sends the player back outside.
//   4. SPECTATOR MODE — with a ticket, sit in the stands and watch the
//      ambient match: Normal = north stand row 2, VIP = pavilion
//      balcony. 'sit' pose (same clip as the cinema seat); walk away
//      or press E to stand up.
//
// INTEGRATION CONTRACT (coordinator — index.html):
//   import { createCricketMatch } from './modules/city-cricket-match.js';
//   const cricketMatch = createCricketMatch({ THREE, group: scene },
//     gameHooks, { cricket: world.cricket, language: getLanguage() });
//   // hooks (all optional, safe defaults): addCoins(n), showToast(en, ur),
//   //   getPlayerPos() -> { x, z, rotY } | null, getPlayerMode(),
//   //   getCoins() -> number, getTicket() -> 'normal'|'vip'|null,
//   //   setTicket(kind|null), setPlayerPos(x, z, rotY),
//   //   setPlayerAction(action), getHandAnchor() -> Object3D | null,
//   //   findNPC(x, z, r) -> rec { group } | null,
//   //   addWorldCollider(c) / removeWorldCollider(c),
//   //   detachHandheld() / restoreHandheld().
//   // Per frame: const ev = cricketMatch.update(dt); ev is null, or
//   //   { type:'player-match-finished', result, playerRuns, playerWickets,
//   //     oppRuns, oppWickets, reward } | { type:'player-match-abandoned' }
//   //   | { type:'ticket-bought', kind } | { type:'ticket-consumed' }
//   //   | { type:'spectate-started' } | { type:'spectate-ended' }.
//   // E key / ENTER tap: tryCricketAction() (see the module's helpers).
//   // SWING/BOWL button + Space: cricketMatch.actionButton().
//   // HUD: cricketMatch.getState() — see below.
//   // sw.js: add './modules/city-cricket-match.js' to CORE (offline).
//
// BUDGETS: ball (1 mesh, ~96 tris) + scoreboard plane (1 mesh, 2 tris)
//   + gate panels (2 meshes, 24 tris) + bat (2 meshes, ~44 tris, only
//   while batting) = ~5 draw calls while a match is on, 3 when idle.
//   No new textures (the scoreboard is one painted canvas), no new
//   lights, no per-frame allocation in the hot path (reused scratch).
//
// NO COPIED ASSETS: own design, fictional team/venue names only
// ("Grand City Cricket Stadium", "Grand City" vs "Riverside" — no real
// teams, no real brands, no logos). No killing, no blood. No sign-in,
// no ads, no purchases. Free + offline-first.
// ============================================================================

import * as THREE from 'three';
import { canvasTexture } from './city-shared.js';

/* ================= Constants ================= */

export const CRICKET = {
  oversPerInnings: 2,       // 2 overs per side = 12 balls each
  ballsPerOver: 6,
  wicketsPerInnings: 3,     // 3 wickets = all out (short, completable)
  deliveryDuration: 1.2,    // s, bowler's hand to the batsman (with bounce)
  waitBeforeBall: 1.0,      // s, bowler ready before each delivery
  rewards: { win: 100, tie: 25, loss: 0 },
  tickets: { normal: 50, vip: 120 },
  ground: { xMin: 201, xMax: 291, zMin: -285, zMax: -195 },
  gate: { x: 291, z: -240, gapZ: [-244, -236] },
  // Ambient match starts mid-innings (a match already in progress).
  ambientStart: { runs: 87, wickets: 2, balls: 75 }, // 12.3 overs
  ambientMaxBalls: 120,     // 20 overs, then a new match starts (0/0)
  ambientMaxWickets: 10,
};

// Field positions (match the R12 ground: pitch N-S, stumps z -249/-231).
export const CRICKET_SPOTS = {
  bowler: { x: 246, z: -234 },       // release point (hand y 1.5)
  batsman: { x: 246, z: -247.5 },    // batting crease
  bounce: { x: 246, z: -241.5 },     // where the delivery bounces
  contact: { x: 246, z: -247.2 },    // where the bat meets the ball
  keeper: { x: 246, z: -251.5 },
  stumps: { x: 246, z: -249 },
  fielders: [
    { x: 222, z: -240 }, { x: 270, z: -240 }, { x: 246, z: -268 },
    { x: 246, z: -212 }, { x: 228, z: -258 }, { x: 264, z: -258 },
    { x: 228, z: -222 }, { x: 264, z: -222 },
  ],
};

/** "1.2" for 8 balls, "0.0" for 0. */
export function oversString(balls) {
  const b = Math.max(0, Math.floor(balls) || 0);
  return Math.floor(b / 6) + '.' + (b % 6);
}

/**
 * Batting outcome for a swing timed `err` seconds from the ball's
 * arrival (Infinity = no swing). Pure + tested.
 *   perfect (<=0.12): 4 (60%) / 6 (40%)
 *   good (<=0.25): 1 (50%) / 2 (50%)
 *   poor (<=0.40): 0 runs, 25% bowled
 *   miss (>0.40, swung): 0 runs, 40% bowled
 *   no swing: dot ball, never out (but 0 runs — a non-swinger loses).
 */
export function timingOutcome(err, rand) {
  const r = typeof rand === 'function' ? rand : Math.random;
  if (!Number.isFinite(err)) return { runs: 0, wicket: false, label: 'dot' };
  if (err <= 0.12) {
    const six = r() < 0.4;
    return { runs: six ? 6 : 4, wicket: false, label: six ? 'six' : 'four' };
  }
  if (err <= 0.25) {
    const two = r() < 0.5;
    return { runs: two ? 2 : 1, wicket: false, label: two ? 'two' : 'single' };
  }
  if (err <= 0.4) {
    return { runs: 0, wicket: r() < 0.25, label: 'poor' };
  }
  return { runs: 0, wicket: r() < 0.4, label: 'miss' };
}

/**
 * Bowling outcome for a release quality q = |meter - 0.85|.
 *   perfect (<=0.10): 45% wicket, else dot
 *   good (<=0.25): 50% dot, 50% single
 *   poor: 25% single, 40% two, 35% four
 */
export function bowlingOutcome(q, rand) {
  const r = typeof rand === 'function' ? rand : Math.random;
  if (q <= 0.10) {
    const w = r() < 0.45;
    return { runs: 0, wicket: w, label: w ? 'wicket' : 'dot' };
  }
  if (q <= 0.25) {
    const one = r() < 0.5;
    return { runs: one ? 1 : 0, wicket: false, label: one ? 'single' : 'dot' };
  }
  const x = r();
  if (x < 0.25) return { runs: 1, wicket: false, label: 'single' };
  if (x < 0.65) return { runs: 2, wicket: false, label: 'two' };
  return { runs: 4, wicket: false, label: 'four' };
}

/** Ambient ball outcome for a uniform r in [0,1): wicket 5%, 6, 4, 2, 1, dot. */
export function ambientOutcome(r) {
  if (r < 0.05) return { runs: 0, wicket: true, label: 'wicket' };
  if (r < 0.11) return { runs: 6, wicket: false, label: 'six' };
  if (r < 0.23) return { runs: 4, wicket: false, label: 'four' };
  if (r < 0.35) return { runs: 2, wicket: false, label: 'two' };
  if (r < 0.55) return { runs: 1, wicket: false, label: 'single' };
  return { runs: 0, wicket: false, label: 'dot' };
}

export function matchResult(playerRuns, oppRuns) {
  if (playerRuns > oppRuns) return 'win';
  if (playerRuns === oppRuns) return 'tie';
  return 'loss';
}

export function ticketPrice(kind) {
  return CRICKET.tickets[kind] || 0;
}

/* ================= Strings (EN + UR, same pattern as missions.js) ================= */

export const CRICKET_STRINGS = {
  en: {
    needTicket: 'You need a ticket — buy one at the counter (Normal 50 / VIP 120 coins)',
    missionFirst: 'Finish the mission first — then play cricket',
    alreadyTicket: 'You already have a ticket — one ticket per visit',
    notEnough: 'Ticket costs {price} coins — you have {coins}',
    boughtNormal: 'Ticket bought! The gate is open — go in and play or watch',
    boughtVip: 'VIP ticket bought! ★ Pavilion balcony seat — the gate is open',
    gateOpen: 'Gate open — enjoy the match!',
    welcome: 'Welcome to Grand City Cricket Stadium!',
    playPrompt: 'Press E — Play the cricket match',
    watchPrompt: 'Press E — Sit and watch the match',
    ticketPrompt: 'Press E — Tickets (Normal 50 / VIP 120 coins)',
    haveTicket: 'You have a {kind} ticket — the gate is open',
    batFirst: 'You bat first! 2 overs — time your swing as the ball reaches you. ONE swing per ball!',
    bowlSecond: 'Your turn to bowl! Defend {target} runs — watch the pace bar and tap BOWL to release in the gold zone!',
    ballReady: 'Ball {n} of 12 — get ready…',
    swingHint: 'SWING as the ball reaches you!',
    paceHint: 'Tap BOWL to release in the gold zone!',
    bowled: 'BOWLED! Clean bowled — out!',
    out: 'OUT! Wicket falls!',
    four: 'FOUR! Beautiful shot!',
    six: 'SIX! Huge hit — over the rope!',
    dot: 'Dot ball.',
    single: '1 run.',
    two: '2 runs — good running!',
    wicket: 'WICKET! The batsman is out!',
    win: 'YOU WIN! {score} — +{reward} coins!',
    tie: 'TIE! {score} — +{reward} coins.',
    loss: 'You lose — {score}. Better luck next time!',
    abandoned: 'Match abandoned — walk back to the pitch to play again.',
    watching: 'Watching the match — enjoy! (Walk or press E to stand up)',
    standUp: 'Back on your feet.',
    allOut: 'All out!',
    inningsOver: 'Innings over!',
  },
  ur: {
    needTicket: 'آپ کو ٹکٹ چاہیے — کاؤنٹر سے خریدیں (Normal 50 / VIP 120 سکے)',
    missionFirst: 'پہلے مشن ختم کرو — پھر کرکٹ کھیلو',
    alreadyTicket: 'آپ کے پاس پہلے سے ٹکٹ ہے — ایک بار میں ایک ٹکٹ',
    notEnough: 'ٹکٹ {price} سکے کا ہے — آپ کے پاس {coins} سکے ہیں',
    boughtNormal: 'ٹکٹ خرید لیا! گیٹ کھلا ہے — اندر جا کر کھیلیں یا دیکھیں',
    boughtVip: 'VIP ٹکٹ خرید لیا! ★ پویلین بالکونی کی نشست — گیٹ کھلا ہے',
    gateOpen: 'گیٹ کھلا ہے — میچ کا مزہ لیں!',
    welcome: 'گرینڈ سٹی کرکٹ اسٹیڈیم میں خوش آمدید!',
    playPrompt: 'کھیلنے کے لیے E دبائیں — کرکٹ میچ',
    watchPrompt: 'بیٹھ کر میچ دیکھنے کے لیے E دبائیں',
    ticketPrompt: 'ٹکٹ کے لیے E دبائیں (Normal 50 / VIP 120 سکے)',
    haveTicket: 'آپ کے پاس {kind} ٹکٹ ہے — گیٹ کھلا ہے',
    batFirst: 'آپ پہلے بیٹنگ کریں گے! 2 اوور — گیند آتے ہی سوئنگ کریں۔ ہر گیند پر صرف ایک سوئنگ!',
    bowlSecond: 'اب آپ کی باری ہے بولنگ کی! {target} رنز بچائیں — رفتار کی پٹی دیکھیں اور سنہری جگہ پر چھوڑنے کے لیے BOWL دبائیں!',
    ballReady: 'گیند {n} از 12 — تیار رہیں…',
    swingHint: 'گیند آتے ہی SWING کریں!',
    paceHint: 'سنہری جگہ پر چھوڑنے کے لیے BOWL دبائیں!',
    bowled: 'بولڈ! کلین بولڈ — آؤٹ!',
    out: 'آؤٹ! وکٹ گر گئی!',
    four: 'چوکا! شاندار شاٹ!',
    six: 'چھکا! بڑا شاٹ — رسی کے پار!',
    dot: 'ڈاٹ بال۔',
    single: '1 رن۔',
    two: '2 رن — اچھی رننگ!',
    wicket: 'وکٹ! بیٹسمین آؤٹ!',
    win: 'آپ جیت گئے! {score} — +{reward} سکے!',
    tie: 'برابر! {score} — +{reward} سکے۔',
    loss: 'آپ ہار گئے — {score}۔ اگلی بار بہتر قسمت!',
    abandoned: 'میچ چھوڑ دیا — دوبارہ کھیلنے کے لیے پچ پر واپس جائیں۔',
    watching: 'میچ دیکھ رہے ہیں — مزہ لیں! (اٹھنے کے لیے چلیں یا E دبائیں)',
    standUp: 'واپس کھڑے ہو گئے۔',
    allOut: 'آل آؤٹ!',
    inningsOver: 'اننگز ختم!',
  },
};

let currentLanguage = 'en';
export function setCricketLanguage(lang) {
  currentLanguage = (lang === 'ur') ? 'ur' : 'en';
  return currentLanguage;
}
export function tCricket(key, vars) {
  const table = CRICKET_STRINGS[currentLanguage] || CRICKET_STRINGS.en;
  let s = (key in table) ? table[key] : (CRICKET_STRINGS.en[key] || key);
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
function tUr(key, vars) {
  let s = CRICKET_STRINGS.ur[key] || CRICKET_STRINGS.en[key] || key;
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

/* ================= Small helpers ================= */

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function lerp(a, b, t) { return a + (b - a) * t; }

// Parabolic arc from A to B: lerp + a sin hump of `peak` at mid-flight.
function arcPos(out, ax, ay, az, bx, by, bz, t, peak) {
  out.x = lerp(ax, bx, t);
  out.z = lerp(az, bz, t);
  out.y = lerp(ay, by, t) + Math.sin(Math.PI * clamp(t, 0, 1)) * peak;
  return out;
}

// Delivery path with ONE bounce: segment 1 (release -> bounce, 0..0.55,
// peak 1.2) then segment 2 (bounce -> contact, 0.55..1, peak 0.5).
function deliveryPos(out, t) {
  const S = CRICKET_SPOTS;
  if (t < 0.55) {
    return arcPos(out, S.bowler.x, 1.5, S.bowler.z, S.bounce.x, 0.08, S.bounce.z, t / 0.55, 1.2);
  }
  return arcPos(out, S.bounce.x, 0.08, S.bounce.z, S.contact.x, 1.0, S.contact.z, (t - 0.55) / 0.45, 0.5);
}

// A boundary target: random angle, on the rope (r 36 around the centre).
function boundaryTarget(rand) {
  const a = rand() * Math.PI * 2;
  return { x: 246 + Math.sin(a) * 36, y: 0.15, z: -240 + Math.cos(a) * 36 };
}

/* ================= Scoreboard painting ================= */

// Lines the canvas shows, so the headless test can assert them without
// a canvas: [title, score, overs, status].
export function scoreboardLines(st) {
  const title = 'GRAND CITY CRICKET STADIUM';
  if (st.mode === 'batting' || st.mode === 'bowling') {
    const score = 'YOU ' + st.playerRuns + '/' + st.playerWickets
      + '   OPP ' + st.oppRuns + '/' + st.oppWickets;
    const overs = (st.mode === 'batting' ? 'YOU BAT' : 'YOU BOWL')
      + '  •  ' + oversString(st.mode === 'batting' ? st.playerBalls : st.oppBalls)
      + ' OV  •  TARGET ' + st.target;
    const status = st.mode === 'batting' ? 'YOUR INNINGS — 2 OVERS' : 'DEFEND ' + st.target + ' RUNS';
    return [title, score, overs, status];
  }
  const score = 'GRAND CITY ' + st.ambRuns + '/' + st.ambWickets;
  const overs = oversString(st.ambBalls) + ' OVERS  •  LIVE';
  const status = 'RIVERSIDE XI BOWLING  •  MATCH IN PROGRESS';
  return [title, score, overs, status];
}

function paintScoreboard(canvas, lines) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0d2b12';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#ffd27a';
  g.lineWidth = 6;
  g.strokeRect(4, 4, W - 8, H - 8);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffd27a';
  g.font = 'bold 26px Arial';
  g.fillText(lines[0], W / 2, 30);
  g.fillStyle = '#ffffff';
  g.font = 'bold 62px Arial';
  g.fillText(lines[1], W / 2, 108);
  g.fillStyle = '#ffd27a';
  g.font = 'bold 30px Arial';
  g.fillText(lines[2], W / 2, 172);
  g.fillStyle = '#cfe8d2';
  g.font = '24px Arial';
  g.fillText(lines[3], W / 2, 220);
}

/* ================= Builder ================= */

/**
 * Build the cricket match system into the frozen world context.
 * @param {Object} ctx — frozen ctx (needs THREE + group)
 * @param {Object} [hooks] — see the header contract
 * @param {Object} [opts] — { language?: 'en'|'ur', cricket?: world.cricket,
 *   rand?: () => number }
 */
export function createCricketMatch(ctx, hooks = {}, opts = {}) {
  const THREE = ctx.THREE;
  const group = ctx.group;
  const rand = typeof opts.rand === 'function' ? opts.rand
    : (typeof ctx.rand === 'function' ? ctx.rand : Math.random);
  if (opts.language) setCricketLanguage(opts.language);
  const G = opts.cricket || {};
  const SB = G.scoreboard || { x: 246, y: 8, z: -285.8, w: 11.4, h: 5.4, rotY: 0 };
  const BOOTH = (G.ticketBooth && G.ticketBooth.window) || { x: 291.5, z: -247.5 };
  const SEATS = G.seats || {
    normal: { x: 240, y: 1.88, z: -281.3, rotY: 0 },
    vip: { x: 273, y: 6.3, z: -272, rotY: -Math.PI / 2 },
  };
  const CREASE = G.battingCrease || { x: 246, z: -247.5, rotY: 0 };
  const MARK = G.bowlingMark || { x: 246, z: -234, rotY: Math.PI };

  const addCoins = typeof hooks.addCoins === 'function' ? hooks.addCoins : () => {};
  const showToast = typeof hooks.showToast === 'function' ? hooks.showToast : () => {};
  const getPlayerPos = typeof hooks.getPlayerPos === 'function' ? hooks.getPlayerPos : () => null;
  const getPlayerMode = typeof hooks.getPlayerMode === 'function' ? hooks.getPlayerMode : () => 'walk';
  const getCoins = typeof hooks.getCoins === 'function' ? hooks.getCoins : () => 0;
  const getTicket = typeof hooks.getTicket === 'function' ? hooks.getTicket : () => null;
  const setTicket = typeof hooks.setTicket === 'function' ? hooks.setTicket : () => {};
  const setPlayerPos = typeof hooks.setPlayerPos === 'function' ? hooks.setPlayerPos : () => {};
  const setPlayerAction = typeof hooks.setPlayerAction === 'function' ? hooks.setPlayerAction : () => {};
  const getHandAnchor = typeof hooks.getHandAnchor === 'function' ? hooks.getHandAnchor : () => null;
  const findNPC = typeof hooks.findNPC === 'function' ? hooks.findNPC : () => null;
  const addWorldCollider = typeof hooks.addWorldCollider === 'function' ? hooks.addWorldCollider : () => {};
  const removeWorldCollider = typeof hooks.removeWorldCollider === 'function' ? hooks.removeWorldCollider : () => {};
  const detachHandheld = typeof hooks.detachHandheld === 'function' ? hooks.detachHandheld : () => {};
  const restoreHandheld = typeof hooks.restoreHandheld === 'function' ? hooks.restoreHandheld : () => {};
  const openTicketPanel = typeof hooks.openTicketPanel === 'function' ? hooks.openTicketPanel : null;
  // R15F W21 — mission gate: the coordinator passes
  // isMissionActive: () => !!activeMissionId. Defaults to false so
  // headless callers without the hook behave exactly as before.
  const isMissionActive = typeof hooks.isMissionActive === 'function' ? hooks.isMissionActive : () => false;
  function missionBlocked() {
    try { return !!isMissionActive(); } catch (e) { return false; }
  }

  function toast(en, ur) { try { showToast(en, ur); } catch (e) { /* cosmetic */ } }
  function pay(n) { try { addCoins(n); } catch (e) { /* reward failure must not crash the game */ } }
  function hasTicket() { try { return !!getTicket(); } catch (e) { return false; } }

  // --- Visuals ----------------------------------------------------------
  // Ball: red sphere, hidden between balls. One mesh, one draw call.
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xc02020, roughness: 0.45 });
  const ballGeo = new THREE.SphereGeometry(0.075, 8, 6);
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.visible = false;
  group.add(ball);

  // Bat: flat cricket bat (blade + handle), parented to the player's
  // hand anchor while batting only. The blade runs along the hand's
  // +Y (finger direction), like the NPCs' bat props.
  const batMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.7 });
  const batGripMat = new THREE.MeshStandardMaterial({ color: 0x22222c, roughness: 0.7 });
  const batGroup = new THREE.Group();
  const batBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.65, 0.04), batMat);
  batBlade.position.set(0, 0.38, 0);
  batGroup.add(batBlade);
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), batGripMat);
  batHandle.position.set(0, -0.02, 0);
  batGroup.add(batHandle);
  let batAttached = false;
  let batSwingT = -1; // >= 0 while a swing animation is playing

  function attachBat() {
    if (batAttached) return;
    try {
      const anchor = getHandAnchor();
      if (!anchor) return;
      detachHandheld(); // the held weapon leaves the hand for the bat
      anchor.add(batGroup);
      batGroup.position.set(0, 0.07, 0.03);
      batGroup.rotation.set(0, 0, 0);
      batAttached = true;
    } catch (e) { batAttached = false; }
  }
  function detachBat() {
    if (!batAttached) return;
    try { if (batGroup.parent) batGroup.parent.remove(batGroup); } catch (e) {}
    batAttached = false;
    batSwingT = -1;
    batGroup.rotation.set(0, 0, 0);
    try { restoreHandheld(); } catch (e) {}
  }

  // Scoreboard: canvas plane on the north board's south face. The
  // texture repaints only when the lines change (see update()).
  const sbTex = canvasTexture(512, 256, (g) => {
    // Initial paint (the canvas is repainted by paintScoreboard below).
    g.fillStyle = '#0d2b12'; g.fillRect(0, 0, 512, 256);
  });
  const sbMat = new THREE.MeshBasicMaterial({ map: sbTex, toneMapped: false });
  const sbPlane = new THREE.Mesh(new THREE.PlaneGeometry(SB.w, SB.h), sbMat);
  sbPlane.position.set(SB.x, SB.y, SB.z);
  sbPlane.rotation.y = SB.rotY || 0;
  group.add(sbPlane);
  let sbKey = '';

  // Gate panels: the VISIBLE shut gate (2 steel panels across the gap).
  // Shown while the gate is closed; hidden + collider removed while a
  // ticket-holder is near the gate. 2 meshes, 2 draw calls, 24 tris.
  const gatePanelMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const gatePanelGeo = new THREE.BoxGeometry(0.1, 2.2, 3.9);
  const gatePanelA = new THREE.Mesh(gatePanelGeo, gatePanelMat);
  gatePanelA.position.set(291, 1.1, -242);
  const gatePanelB = new THREE.Mesh(gatePanelGeo, gatePanelMat);
  gatePanelB.position.set(291, 1.1, -238);
  group.add(gatePanelA);
  group.add(gatePanelB);
  const gateBarrier = { minX: 290.7, maxX: 291.3, minZ: -244, maxZ: -236 };
  let gateBarrierUp = false;

  function setGateOpen(open) {
    gatePanelA.visible = !open;
    gatePanelB.visible = !open;
    if (open && gateBarrierUp) {
      try { removeWorldCollider(gateBarrier); } catch (e) {}
      gateBarrierUp = false;
    } else if (!open && !gateBarrierUp) {
      try { addWorldCollider(gateBarrier); } catch (e) {}
      gateBarrierUp = true;
    }
  }

  // --- State (SESSION-ONLY except the ticket, which persists in saveData
  // like the cinema ticket) ----------------------------------------------
  let simNow = 0;
  let disposed = false;
  let usherToastAt = -Infinity; // throttled no-ticket-inside toast

  // Ambient match (runs whenever the player is NOT playing).
  const amb = {
    runs: CRICKET.ambientStart.runs,
    wickets: CRICKET.ambientStart.wickets,
    balls: CRICKET.ambientStart.balls,
    phase: 'idle',       // 'idle' | 'delivery' | 'outcome' | 'return'
    phaseT: 0,
    phaseDur: 1.4,
    outcome: null,       // { runs, wicket, label }
    from: { x: 0, y: 0, z: 0 },
    to: { x: 0, y: 0, z: 0 },
    peak: 1,
  };

  // Player match: mode 'idle' | 'batting' | 'bowling' | 'result'.
  // phase: 'wait' | 'delivery' | 'outcome' | 'return' | 'aim' (bowling meter).
  const pm = {
    mode: 'idle',
    phase: 'wait',
    phaseT: 0,
    phaseDur: 1,
    playerRuns: 0, playerWickets: 0, playerBalls: 0,
    oppRuns: 0, oppWickets: 0, oppBalls: 0,
    target: 0,
    swingAt: null,       // simNow of the (first) swing this ball, or null
    outcome: null,
    from: { x: 0, y: 0, z: 0 },
    to: { x: 0, y: 0, z: 0 },
    peak: 1,
    meterT: 0,           // bowling pace meter clock
    meter: 0,            // 0..1, oscillates
    lastResult: null,
  };

  // Spectating: { active, seat: {x,y,z,rotY}, kind }.
  const spec = { active: false, seat: null, kind: null };

  let wasInside = false; // ticket-consumed-on-exit tracking (cinema pattern)

  // NPC handles (cached at creation — the placed NPCs exist by then).
  const npcBatsman = findNPC(CRICKET_SPOTS.batsman.x, CRICKET_SPOTS.batsman.z, 2);
  const npcBowler = findNPC(CRICKET_SPOTS.bowler.x, CRICKET_SPOTS.bowler.z, 2);
  const twists = new Map(); // rec -> { base, t, dur, amp }
  function twistNPC(rec, amp, dur) {
    if (!rec || !rec.group) return;
    if (!twists.has(rec)) twists.set(rec, { base: rec.group.rotation.y || 0, t: 0, dur, amp });
    else { const tw = twists.get(rec); tw.t = 0; tw.dur = dur; tw.amp = amp; }
  }
  function stepTwists(dt) {
    for (const [rec, tw] of twists) {
      if (!rec.group) { twists.delete(rec); continue; }
      tw.t += dt;
      const k = tw.t / tw.dur;
      if (k >= 1) { rec.group.rotation.y = tw.base; twists.delete(rec); continue; }
      rec.group.rotation.y = tw.base + tw.amp * Math.sin(Math.PI * k);
    }
  }
  function setNPCVisible(rec, visible) {
    try { if (rec && rec.group) rec.group.visible = visible; } catch (e) {}
  }

  function isInGround(pos) {
    if (!pos) return false;
    const g = CRICKET.ground;
    return pos.x >= g.xMin && pos.x <= g.xMax && pos.z >= g.zMin && pos.z <= g.zMax;
  }
  function isNearBooth(pos) {
    if (!pos) return false;
    return Math.hypot(pos.x - BOOTH.x, pos.z - BOOTH.z) < 3.5;
  }
  function isNearPitch(pos) {
    if (!pos) return false;
    return Math.hypot(pos.x - 246, pos.z + 240) < 10;
  }

  function refreshScoreboard() {
    const lines = scoreboardLines({
      mode: pm.mode === 'batting' ? 'batting' : pm.mode === 'bowling' ? 'bowling' : 'ambient',
      playerRuns: pm.playerRuns, playerWickets: pm.playerWickets,
      oppRuns: pm.oppRuns, oppWickets: pm.oppWickets,
      playerBalls: pm.playerBalls, oppBalls: pm.oppBalls,
      target: pm.target, ambRuns: amb.runs, ambWickets: amb.wickets, ambBalls: amb.balls,
    });
    const key = lines.join('|');
    if (key === sbKey) return;
    sbKey = key;
    try {
      const canvas = sbTex.userData.canvas;
      if (canvas) { paintScoreboard(canvas, lines); sbTex.needsUpdate = true; }
    } catch (e) { /* scoreboard paint is cosmetic */ }
  }

  /* ================= Ambient match ================= */

  const _bp = { x: 0, y: 0, z: 0 };
  function ambStartDelivery() {
    amb.phase = 'delivery';
    amb.phaseT = 0;
    amb.phaseDur = CRICKET.deliveryDuration;
    amb.outcome = null;
    ball.visible = true;
    twistNPC(npcBowler, -0.4, 0.5); // bowler's wind-up
  }
  function ambResolveDelivery() {
    const oc = ambientOutcome(rand());
    amb.outcome = oc;
    amb.runs += oc.runs;
    if (oc.wicket) amb.wickets += 1;
    amb.balls += 1;
    if (oc.wicket) {
      amb.phase = 'outcome'; amb.phaseT = 0; amb.phaseDur = 0.6;
      amb.from = { ...CRICKET_SPOTS.contact, y: 1.0 };
      amb.to = { ...CRICKET_SPOTS.stumps, y: 0.4 };
      amb.peak = 0.2;
    } else if (oc.runs >= 4) {
      const tgt = boundaryTarget(rand);
      amb.phase = 'outcome'; amb.phaseT = 0; amb.phaseDur = 0.9;
      amb.from = { ...CRICKET_SPOTS.contact, y: 1.0 };
      amb.to = tgt;
      amb.peak = oc.runs === 6 ? 4 : 2.5;
      twistNPC(npcBatsman, 0.5, 0.3); // the batsman's swing
    } else if (oc.runs > 0) {
      const f = CRICKET_SPOTS.fielders[Math.floor(rand() * CRICKET_SPOTS.fielders.length)];
      amb.phase = 'outcome'; amb.phaseT = 0; amb.phaseDur = 0.8;
      amb.from = { ...CRICKET_SPOTS.contact, y: 1.0 };
      amb.to = { x: f.x, y: 0.3, z: f.z };
      amb.peak = 1.6;
      twistNPC(npcBatsman, 0.5, 0.3);
    } else {
      amb.phase = 'outcome'; amb.phaseT = 0; amb.phaseDur = 0.5;
      amb.from = { ...CRICKET_SPOTS.contact, y: 1.0 };
      amb.to = { ...CRICKET_SPOTS.keeper, y: 0.4 };
      amb.peak = 0.3;
    }
    refreshScoreboard();
  }
  function ambNextBall() {
    if (amb.wickets >= CRICKET.ambientMaxWickets || amb.balls >= CRICKET.ambientMaxBalls) {
      amb.runs = 0; amb.wickets = 0; amb.balls = 0; // new match
      refreshScoreboard();
    }
    amb.phase = 'idle';
    amb.phaseT = 0;
    amb.phaseDur = 1.4;
    ball.visible = false;
  }
  function stepAmbient(dt) {
    amb.phaseT += dt;
    if (amb.phase === 'idle') {
      if (amb.phaseT >= amb.phaseDur) ambStartDelivery();
      return;
    }
    if (amb.phase === 'delivery') {
      deliveryPos(_bp, clamp(amb.phaseT / amb.phaseDur, 0, 1));
      ball.position.set(_bp.x, _bp.y, _bp.z);
      if (amb.phaseT >= amb.phaseDur) ambResolveDelivery();
      return;
    }
    if (amb.phase === 'outcome') {
      const k = clamp(amb.phaseT / amb.phaseDur, 0, 1);
      arcPos(_bp, amb.from.x, amb.from.y, amb.from.z, amb.to.x, amb.to.y, amb.to.z, k, amb.peak);
      ball.position.set(_bp.x, _bp.y, _bp.z);
      if (amb.phaseT >= amb.phaseDur) {
        amb.phase = 'return';
        amb.phaseT = 0;
        amb.phaseDur = 0.9;
        amb.from = { x: _bp.x, y: _bp.y, z: _bp.z };
        amb.to = { x: CRICKET_SPOTS.bowler.x, y: 1.5, z: CRICKET_SPOTS.bowler.z };
        amb.peak = 1.5;
      }
      return;
    }
    // return
    const k = clamp(amb.phaseT / amb.phaseDur, 0, 1);
    arcPos(_bp, amb.from.x, amb.from.y, amb.from.z, amb.to.x, amb.to.y, amb.to.z, k, amb.peak);
    ball.position.set(_bp.x, _bp.y, _bp.z);
    if (amb.phaseT >= amb.phaseDur) ambNextBall();
  }

  /* ================= Player match ================= */

  function pmBallTargetPos() {
    // Where the delivery is aimed: the player's current spot, clamped
    // to the pitch strip (so a wandering batsman still gets a fair ball).
    const pos = getPlayerPos();
    const x = pos ? clamp(pos.x, 244, 248) : CRICKET_SPOTS.batsman.x;
    const z = pos ? clamp(pos.z, -250, -230) : CRICKET_SPOTS.batsman.z;
    return { x, z };
  }

  function pmStartBall() {
    pm.phase = 'wait';
    pm.phaseT = 0;
    pm.phaseDur = CRICKET.waitBeforeBall;
    pm.swingAt = null;
    pm.outcome = null;
    ball.visible = false;
  }

  function pmStartDelivery() {
    pm.phase = 'delivery';
    pm.phaseT = 0;
    pm.phaseDur = CRICKET.deliveryDuration;
    ball.visible = true;
    if (pm.mode === 'batting') twistNPC(npcBowler, -0.4, 0.5);
  }

  function pmResolveBatting() {
    const arrival = simNow; // delivery ends now; swing err vs arrival
    const err = pm.swingAt === null ? Infinity : Math.abs(pm.swingAt - arrival);
    const oc = timingOutcome(err, rand);
    pm.outcome = oc;
    pm.playerRuns += oc.runs;
    if (oc.wicket) pm.playerWickets += 1;
    pm.playerBalls += 1;
    const contact = pmBallTargetPos();
    if (oc.wicket) {
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.6;
      pm.from = { x: contact.x, y: 1.0, z: contact.z };
      pm.to = { ...CRICKET_SPOTS.stumps, y: 0.4 };
      pm.peak = 0.2;
      toast(tCricket('bowled'), tUr('bowled'));
    } else if (oc.runs >= 4) {
      const tgt = boundaryTarget(rand);
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.9;
      pm.from = { x: contact.x, y: 1.0, z: contact.z };
      pm.to = tgt;
      pm.peak = oc.runs === 6 ? 4 : 2.5;
      toast(tCricket(oc.runs === 6 ? 'six' : 'four'), tUr(oc.runs === 6 ? 'six' : 'four'));
    } else if (oc.runs > 0) {
      const f = CRICKET_SPOTS.fielders[Math.floor(rand() * CRICKET_SPOTS.fielders.length)];
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.8;
      pm.from = { x: contact.x, y: 1.0, z: contact.z };
      pm.to = { x: f.x, y: 0.3, z: f.z };
      pm.peak = 1.6;
      toast(tCricket(oc.runs === 2 ? 'two' : 'single'), tUr(oc.runs === 2 ? 'two' : 'single'));
    } else {
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.5;
      pm.from = { x: contact.x, y: 1.0, z: contact.z };
      pm.to = { ...CRICKET_SPOTS.keeper, y: 0.4 };
      pm.peak = 0.3;
      if (pm.swingAt !== null) toast(tCricket('dot'), tUr('dot'));
    }
    refreshScoreboard();
  }

  function pmResolveBowling() {
    const q = Math.abs(pm.meter - 0.85);
    const oc = bowlingOutcome(q, rand);
    pm.outcome = oc;
    pm.oppRuns += oc.runs;
    if (oc.wicket) pm.oppWickets += 1;
    pm.oppBalls += 1;
    if (oc.wicket) {
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.6;
      pm.from = { ...CRICKET_SPOTS.contact, y: 0.9 };
      pm.to = { ...CRICKET_SPOTS.stumps, y: 0.4 };
      pm.peak = 0.2;
      toast(tCricket('wicket'), tUr('wicket'));
      twistNPC(npcBatsman, 0.4, 0.3);
    } else if (oc.runs >= 4) {
      const tgt = boundaryTarget(rand);
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.9;
      pm.from = { ...CRICKET_SPOTS.contact, y: 0.9 };
      pm.to = tgt;
      pm.peak = 2.5;
      toast(tCricket('four'), tUr('four'));
      twistNPC(npcBatsman, 0.5, 0.3);
    } else if (oc.runs > 0) {
      const f = CRICKET_SPOTS.fielders[Math.floor(rand() * CRICKET_SPOTS.fielders.length)];
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.8;
      pm.from = { ...CRICKET_SPOTS.contact, y: 0.9 };
      pm.to = { x: f.x, y: 0.3, z: f.z };
      pm.peak = 1.6;
      toast(tCricket(oc.runs === 2 ? 'two' : 'single'), tUr(oc.runs === 2 ? 'two' : 'single'));
      twistNPC(npcBatsman, 0.5, 0.3);
    } else {
      pm.phase = 'outcome'; pm.phaseT = 0; pm.phaseDur = 0.5;
      pm.from = { ...CRICKET_SPOTS.contact, y: 0.9 };
      pm.to = { ...CRICKET_SPOTS.keeper, y: 0.4 };
      pm.peak = 0.3;
      toast(tCricket('dot'), tUr('dot'));
    }
    refreshScoreboard();
  }

  function pmAfterBall() {
    // Ball is back with the bowler: next ball, or the innings / match ends.
    if (pm.mode === 'batting') {
      if (pm.playerWickets >= CRICKET.wicketsPerInnings || pm.playerBalls >= CRICKET.oversPerInnings * CRICKET.ballsPerOver) {
        pm.target = pm.playerRuns + 1;
        pm.mode = 'bowling';
        pm.oppRuns = 0; pm.oppWickets = 0; pm.oppBalls = 0;
        detachBat();
        setNPCVisible(npcBatsman, true);   // the NPC batsman returns
        setNPCVisible(npcBowler, false);   // the player is the bowler now
        try { setPlayerPos(MARK.x, MARK.z, MARK.rotY); } catch (e) {}
        toast(tCricket('bowlSecond', { target: pm.target }), tUr('bowlSecond', { target: pm.target }));
        pm.phase = 'aim'; pm.phaseT = 0; pm.meterT = 0; pm.meter = 0;
        refreshScoreboard();
        return null;
      }
      pmStartBall();
      return null;
    }
    // bowling
    if (pm.oppWickets >= CRICKET.wicketsPerInnings
      || pm.oppBalls >= CRICKET.oversPerInnings * CRICKET.ballsPerOver
      || pm.oppRuns >= pm.target) {
      return finishPlayerMatch();
    }
    pm.phase = 'aim'; pm.phaseT = 0; pm.meterT = 0; pm.meter = 0;
    return null;
  }

  function finishPlayerMatch() {
    const result = matchResult(pm.playerRuns, pm.oppRuns);
    const reward = CRICKET.rewards[result];
    pm.lastResult = {
      result, reward,
      playerRuns: pm.playerRuns, playerWickets: pm.playerWickets,
      oppRuns: pm.oppRuns, oppWickets: pm.oppWickets,
    };
    if (reward > 0) pay(reward);
    detachBat();
    setNPCVisible(npcBatsman, true);
    setNPCVisible(npcBowler, true);
    pm.mode = 'result';
    ball.visible = false;
    refreshScoreboard();
    const score = pm.playerRuns + '/' + pm.playerWickets + ' vs ' + pm.oppRuns + '/' + pm.oppWickets;
    const key = result === 'win' ? 'win' : result === 'tie' ? 'tie' : 'loss';
    toast(tCricket(key, { score, reward }), tUr(key, { score, reward }));
    return { type: 'player-match-finished', ...pm.lastResult };
  }

  function abandonPlayerMatch() {
    detachBat();
    setNPCVisible(npcBatsman, true);
    setNPCVisible(npcBowler, true);
    pm.mode = 'idle';
    ball.visible = false;
    amb.phase = 'idle'; amb.phaseT = 0; amb.phaseDur = 1.0; // ambient resumes
    toast(tCricket('abandoned'), tUr('abandoned'));
    return { type: 'player-match-abandoned' };
  }

  function stepPlayerMatch(dt) {
    pm.phaseT += dt;
    // Bat swing animation (visual only).
    if (batSwingT >= 0) {
      batSwingT -= dt;
      const k = batSwingT <= 0 ? 1 : 1 - batSwingT / 0.28;
      batGroup.rotation.x = -1.3 * Math.sin(Math.PI * clamp(k, 0, 1));
      if (batSwingT <= 0) { batSwingT = -1; batGroup.rotation.x = 0; }
    }
    if (pm.mode === 'batting') {
      if (pm.phase === 'wait') {
        if (pm.phaseT >= pm.phaseDur) pmStartDelivery();
        return;
      }
      if (pm.phase === 'delivery') {
        deliveryPos(_bp, clamp(pm.phaseT / pm.phaseDur, 0, 1));
        ball.position.set(_bp.x, _bp.y, _bp.z);
        if (pm.phaseT >= pm.phaseDur) pmResolveBatting();
        return;
      }
      if (pm.phase === 'outcome' || pm.phase === 'return') {
        const dur = pm.phase === 'outcome' ? pm.phaseDur : 0.7;
        const k = clamp(pm.phaseT / dur, 0, 1);
        arcPos(_bp, pm.from.x, pm.from.y, pm.from.z, pm.to.x, pm.to.y, pm.to.z, k, pm.peak);
        ball.position.set(_bp.x, _bp.y, _bp.z);
        if (pm.phaseT >= dur) {
          if (pm.phase === 'outcome') {
            pm.phase = 'return'; pm.phaseT = 0;
            pm.from = { x: _bp.x, y: _bp.y, z: _bp.z };
            pm.to = { x: CRICKET_SPOTS.bowler.x, y: 1.5, z: CRICKET_SPOTS.bowler.z };
            pm.peak = 1.5;
          } else { const ev = pmAfterBall(); if (ev) return ev; }
        }
        return null;
      }
      return null;
    }
    if (pm.mode === 'bowling') {
      if (pm.phase === 'aim') {
        // Pace meter sweeps 0 -> 1 -> 0 (period 1.4 s); the gold zone
        // is around 0.85. Auto-release after 2.5 s of no press.
        pm.meterT += dt;
        const cyc = (pm.meterT % 1.4) / 1.4;
        pm.meter = cyc < 0.5 ? cyc * 2 : 2 - cyc * 2;
        if (pm.meterT >= 2.5) api.actionButton(); // auto-release
        return;
      }
      if (pm.phase === 'delivery') {
        // Ball from the player's hand to the batsman (bounce included).
        const pos = getPlayerPos();
        const rx = pos ? clamp(pos.x, 244, 248) : CRICKET_SPOTS.bowler.x;
        const rz = pos ? clamp(pos.z, -238, -230) : CRICKET_SPOTS.bowler.z;
        const t = clamp(pm.phaseT / pm.phaseDur, 0, 1);
        if (t < 0.55) arcPos(_bp, rx, 1.5, rz, CRICKET_SPOTS.bounce.x, 0.08, CRICKET_SPOTS.bounce.z, t / 0.55, 1.2);
        else arcPos(_bp, CRICKET_SPOTS.bounce.x, 0.08, CRICKET_SPOTS.bounce.z, CRICKET_SPOTS.contact.x, 0.9, CRICKET_SPOTS.contact.z, (t - 0.55) / 0.45, 0.5);
        ball.position.set(_bp.x, _bp.y, _bp.z);
        if (pm.phaseT >= pm.phaseDur) pmResolveBowling();
        return;
      }
      if (pm.phase === 'outcome' || pm.phase === 'return') {
        const dur = pm.phase === 'outcome' ? pm.phaseDur : 0.7;
        const k = clamp(pm.phaseT / dur, 0, 1);
        arcPos(_bp, pm.from.x, pm.from.y, pm.from.z, pm.to.x, pm.to.y, pm.to.z, k, pm.peak);
        ball.position.set(_bp.x, _bp.y, _bp.z);
        if (pm.phaseT >= dur) {
          if (pm.phase === 'outcome') {
            pm.phase = 'return'; pm.phaseT = 0;
            pm.from = { x: _bp.x, y: _bp.y, z: _bp.z };
            pm.to = { x: CRICKET_SPOTS.bowler.x, y: 1.5, z: CRICKET_SPOTS.bowler.z };
            pm.peak = 1.5;
          } else { const ev = pmAfterBall(); if (ev) return ev; }
        }
        return null;
      }
    }
    return null;
  }

  /* ================= Spectating ================= */

  function startSpectate() {
    const kind = getTicket();
    if (!kind) return { ok: false, reason: 'no-ticket' };
    const seat = kind === 'vip' ? SEATS.vip : SEATS.normal;
    spec.active = true;
    spec.seat = seat;
    spec.kind = kind;
    try { setPlayerPos(seat.x, seat.z, seat.rotY); } catch (e) {}
    try { setPlayerAction('sit'); } catch (e) {}
    toast(tCricket('watching'), tUr('watching'));
    return { ok: true };
  }
  function endSpectate(stepOut) {
    if (!spec.active) return;
    spec.active = false;
    const seat = spec.seat;
    spec.seat = null;
    try { setPlayerAction('idle'); } catch (e) {}
    if (stepOut && seat) {
      // Step toward the pitch so the player lands clear of the stand
      // collider (cinema's aisle-step pattern).
      try {
        const pos = getPlayerPos();
        if (pos) {
          if (spec.kind === 'vip') setPlayerPos(pos.x - 1.5, pos.z, pos.rotY);
          else setPlayerPos(pos.x, pos.z + 3.0, pos.rotY);
        }
      } catch (e) {}
    }
    spec.kind = null;
  }

  /* ================= Public API ================= */

  const api = {
    get tris() {
      // Ball 96 + scoreboard 2 + gate panels 24 (+ bat 44 while batting).
      return 122 + (batAttached ? 44 : 0);
    },
    get meshes() { return 4 + (batAttached ? 2 : 0); },
    get drawCalls() { return api.meshes; },
    cricket: { ...CRICKET },
    spots: CRICKET_SPOTS,

    isInGround,
    isNearBooth,
    isNearPitch,
    hasTicket() { return hasTicket(); },
    getTicket() { try { return getTicket(); } catch (e) { return null; } },

    /**
     * Buy a ticket at the booth. Same flow as the cinema (W19):
     * one ticket per visit, coins deducted, persisted in saveData.
     * @returns {{ ok: boolean, reason?: string, kind?: string }}
     */
    buyTicket(kind) {
      const price = CRICKET.tickets[kind];
      if (!price) return { ok: false, reason: 'bad-kind' };
      // R15F W21 — mission gate: no ticket sale mid-mission (no coins
      // deducted, no ticket issued).
      if (missionBlocked()) {
        toast(tCricket('missionFirst'), tUr('missionFirst'));
        return { ok: false, reason: 'mission-active' };
      }
      if (hasTicket()) {
        toast(tCricket('alreadyTicket'), tUr('alreadyTicket'));
        return { ok: false, reason: 'already' };
      }
      const coins = Math.floor(getCoins() || 0);
      if (coins < price) {
        toast(tCricket('notEnough', { price, coins }), tUr('notEnough', { price, coins }));
        return { ok: false, reason: 'not-enough', price, coins };
      }
      try { addCoins(-price); } catch (e) {}
      try { setTicket(kind); } catch (e) {}
      toast(tCricket(kind === 'vip' ? 'boughtVip' : 'boughtNormal'),
        tUr(kind === 'vip' ? 'boughtVip' : 'boughtNormal'));
      return { ok: true, kind };
    },

    /**
     * Start a player match (bat first). Requires: on foot, inside the
     * ground, a ticket, and no active mission (R15F W21: the module
     * itself refuses mid-mission via the isMissionActive hook).
     */
    startPlayerMatch() {
      if (disposed) return { ok: false, reason: 'disposed' };
      // R15F W21 — mission gate: no match mid-mission (covers the
      // PLAY AGAIN button too, which calls this directly).
      if (missionBlocked()) {
        toast(tCricket('missionFirst'), tUr('missionFirst'));
        return { ok: false, reason: 'mission-active' };
      }
      if (pm.mode === 'batting' || pm.mode === 'bowling') return { ok: false, reason: 'busy' };
      if (!hasTicket()) {
        toast(tCricket('needTicket'), tUr('needTicket'));
        return { ok: false, reason: 'no-ticket' };
      }
      const pos = getPlayerPos();
      if (!pos || !isInGround(pos)) return { ok: false, reason: 'not-in-ground' };
      if (spec.active) endSpectate(false);
      pm.mode = 'batting';
      pm.playerRuns = 0; pm.playerWickets = 0; pm.playerBalls = 0;
      pm.oppRuns = 0; pm.oppWickets = 0; pm.oppBalls = 0;
      pm.target = 0;
      pm.lastResult = null;
      setNPCVisible(npcBatsman, false); // the player IS the batsman now
      setNPCVisible(npcBowler, true);
      try { setPlayerPos(CREASE.x, CREASE.z, CREASE.rotY); } catch (e) {}
      attachBat();
      pmStartBall();
      toast(tCricket('batFirst'), tUr('batFirst'));
      refreshScoreboard();
      return { ok: true };
    },

    /**
     * The SWING / BOWL action (button, Space, or E during a match).
     * Batting: records the (first) swing this ball + plays the swing.
     * Bowling (aim phase): releases the ball at the current meter.
     */
    actionButton() {
      if (pm.mode === 'batting') {
        if (pm.phase !== 'delivery' && pm.phase !== 'wait') return { ok: false, reason: 'not-now' };
        if (pm.swingAt !== null) return { ok: false, reason: 'already-swung' };
        pm.swingAt = simNow;
        batSwingT = 0.28;
        try { setPlayerAction('punch'); } catch (e) {}
        return { ok: true, action: 'swing' };
      }
      if (pm.mode === 'bowling') {
        if (pm.phase !== 'aim') return { ok: false, reason: 'not-now' };
        pm.phase = 'delivery';
        pm.phaseT = 0;
        pm.phaseDur = 0.9;
        ball.visible = true;
        return { ok: true, action: 'release', meter: pm.meter };
      }
      return { ok: false, reason: 'no-match' };
    },

    /** E-key action: returns true when the press was consumed. */
    tryAction() {
      if (disposed || getPlayerMode() !== 'walk') return false;
      const pos = getPlayerPos();
      if (!pos) return false;
      if (spec.active) { endSpectate(true); toast(tCricket('standUp'), tUr('standUp')); return true; }
      if (pm.mode === 'batting' || pm.mode === 'bowling') {
        api.actionButton(); // E swings / releases during the match
        return true;
      }
      // R15F W21 — mission gate: no ticket panel, no match, no
      // spectating while a mission is running. Standing up (above)
      // and an in-progress match (above) are never blocked.
      // W20b live fix: only AT the ground/booth — unscoped it swallowed
      // every E press during a mission (vehicle entry unreachable).
      if (missionBlocked()) {
        if (isNearBooth(pos) || isInGround(pos)) {
          toast(tCricket('missionFirst'), tUr('missionFirst'));
          return true;
        }
        return false;
      }
      if (isNearBooth(pos)) {
        if (openTicketPanel) { try { openTicketPanel(); } catch (e) {} return true; }
        return 'booth'; // no panel hook (headless) — coordinator opens it
      }
      if (!isInGround(pos)) return false;
      if (!hasTicket()) {
        toast(tCricket('needTicket'), tUr('needTicket'));
        return true;
      }
      if (isNearPitch(pos)) {
        api.startPlayerMatch();
        return true;
      }
      const res = startSpectate();
      return !!res.ok;
    },

    isSpectating() { return spec.active; },
    getSpectateY() { return spec.active && spec.seat ? spec.seat.y : 0; },
    getSpectateSeat() { return spec.active ? spec.seat : null; },
    standUp() { if (spec.active) { endSpectate(true); return true; } return false; },
    isPlayerMatchActive() { return pm.mode === 'batting' || pm.mode === 'bowling'; },
    getLastResult() { return pm.lastResult; },

    getState() {
      const paceBar = (() => {
        if (pm.mode !== 'bowling' || pm.phase !== 'aim') return '';
        const n = 12;
        const fill = Math.round(pm.meter * n);
        let bar = '';
        for (let i = 0; i < n; i++) bar += i < fill ? '█' : '░';
        return bar;
      })();
      return {
        active: pm.mode === 'batting' ? 'batting'
          : pm.mode === 'bowling' ? 'bowling'
            : spec.active ? 'spectating' : 'ambient',
        ticket: hasTicket() ? (getTicket() || null) : null,
        mode: pm.mode,
        phase: pm.phase,
        playerRuns: pm.playerRuns, playerWickets: pm.playerWickets,
        playerBalls: pm.playerBalls,
        oppRuns: pm.oppRuns, oppWickets: pm.oppWickets, oppBalls: pm.oppBalls,
        target: pm.target,
        ambRuns: amb.runs, ambWickets: amb.wickets, ambBalls: amb.balls,
        ambPhase: amb.phase,
        paceMeter: pm.meter,
        paceBar,
        swung: pm.swingAt !== null,
        lastResult: pm.lastResult,
      };
    },

    setLanguage(lang) { return setCricketLanguage(lang); },
    getLanguage() { return currentLanguage; },

    update(dt) {
      if (disposed || !dt || dt <= 0) return null;
      if (dt > 0.05) dt = 0.05;
      simNow += dt;
      stepTwists(dt);
      refreshScoreboard();

      const pos = getPlayerPos();
      const mode = getPlayerMode();
      const inside = isInGround(pos);
      const ticket = hasTicket();

      // --- Gate: open when a ticket-holder is near it, else shut.
      // (Cinema pattern: the hall doors open only near + with ticket.)
      const nearGate = pos ? Math.hypot(pos.x - CRICKET.gate.x, pos.z - CRICKET.gate.z) < 6 : false;
      setGateOpen(ticket && nearGate && mode === 'walk');

      // --- Steward: no ticket + inside the ground = sent back outside.
      // (Only the save-inside edge can reach this — the gate blocks
      // everyone else. Never fires while playing / spectating.)
      if (mode === 'walk' && !ticket && inside
        && pm.mode !== 'batting' && pm.mode !== 'bowling' && !spec.active) {
        try { setPlayerPos(293.5, -240, -Math.PI / 2); } catch (e) {}
        if (simNow - usherToastAt > 4) {
          usherToastAt = simNow;
          toast(tCricket('needTicket'), tUr('needTicket'));
        }
      }

      // --- Ticket consumed on EXIT (cinema pattern: one ticket per visit).
      if (mode === 'walk' && !spec.active && ticket && wasInside && !inside) {
        try { setTicket(null); } catch (e) {}
        wasInside = false;
        return { type: 'ticket-consumed' };
      }
      wasInside = inside;

      // --- Spectating: walking away from the seat stands the player up.
      if (spec.active && spec.seat && pos) {
        if (Math.hypot(pos.x - spec.seat.x, pos.z - spec.seat.z) > 0.8) {
          endSpectate(false);
          return { type: 'spectate-ended' };
        }
      }

      // --- Player match: leaving the ground (or a mode change) abandons it.
      if (pm.mode === 'batting' || pm.mode === 'bowling') {
        if (mode !== 'walk' || !inside) return abandonPlayerMatch();
        return stepPlayerMatch(dt);
      }
      if (pm.mode === 'result') {
        // Result overlay is up; the ambient match already runs again.
        stepAmbient(dt);
        return null;
      }

      // --- Ambient match (the stadium is alive).
      stepAmbient(dt);
      return null;
    },

    remove() { return api.dispose(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      detachBat();
      try { group.remove(ball); } catch (e) {}
      try { group.remove(sbPlane); } catch (e) {}
      try { group.remove(gatePanelA); } catch (e) {}
      try { group.remove(gatePanelB); } catch (e) {}
      if (gateBarrierUp) { try { removeWorldCollider(gateBarrier); } catch (e) {} gateBarrierUp = false; }
      setNPCVisible(npcBatsman, true);
      setNPCVisible(npcBowler, true);
      try { ballGeo.dispose(); } catch (e) {}
      try { sbTex.dispose(); } catch (e) {}
      try { gatePanelGeo.dispose(); } catch (e) {}
    },
  };

  // The ambient match starts at once (a match in progress), and the
  // scoreboard paints its first lines now.
  refreshScoreboard();
  return api;
}
