/**
 * Grand City Chase — Police, Weapons & Sounds module
 * ==================================================
 * Original work for Grand City Chase (adults 18+). No copied content:
 * no GTA names, logos, characters, maps or music. All NPCs are fictional
 * Grand City residents — no enemy ever targets a real race, culture,
 * government or religion. Weapons SCARE or KNOCK OUT (bayhosh) only —
 * NEVER kill, NO blood, NO gore. Guards can be SCARED or KNOCKED OUT only.
 *
 * PUBLIC API (ES module — `import * as THREE from 'three'` for positions)
 * ------------------------------------------------------------------------
 *   export class PoliceSystem
 *     new PoliceSystem({ onStarsChanged, onBusted, character } = {})
 *     .wanted                    // 0–5, current wanted stars
 *     .update(dt, playerPos, gameState = {})
 *                                // dt seconds; playerPos THREE.Vector3;
 *                                // gameState: { hidden, inVehicle, speed,
 *                                //   inStore, inSafehouse, inSprayShop,
 *                                //   bigJobEscape, character }
 *     .addStars(n)               // raise wanted (crime seen / Big Job escape)
 *     .addWanted(n)              // Round 8 alias for addStars(n)
 *     .getWanted()               // Round 8: current wanted stars
 *     .setPlayerPosition(x, z)   // Round 8: remember player pos for update(dt)
 *     .getPlayerPosition()       // Round 8: last setPlayerPosition() vector
 *     .handleStealEvent(ev)      // Round 8: consume a mission 'steal' event
 *     .onSteal(n = 2)            // Round 8 alias: a steal raises wanted by n
 *     .startPunch(targets, playerPos, opts) // Round 8: boxing combo punch
 *     .boxing                    // Round 8 BoxingController (combo state)
 *     .clearStars()              // wanted = 0, police stand down
 *     .setCharacter(name)        // 'arslan' | 'sara' (Sara: stars fade faster)
 *     .hideInStore()             // escape way 5 — hide in a store
 *     .hideInSafehouse()         // escape way 6 — hide in safehouse/garage
 *     .hideInBuilding(id)        // ROUND 12: hide in ANY enterable building
 *     .leaveHiding()             // step back out of a hiding place
 *     .sprayRepaint()            // escape way 7 — repaint car, clears wanted
 *     .escapeRun()               // escape way 1 — run on foot
 *     .punchAndRun()             // escape way 2 — punch (fists) and run
 *     .pushAndRun()              // escape way 3 — push / shove and run
 *     .driveAway()               // escape way 4 — get in a car and drive away
 *     .getEscapeHint(gameState, playerPos) // ROUND 12: best next escape move
 *     .reportCrime(n = 1)        // a guard / witness called the police
 *     .policeCars                // active pursuing police cars [{ position, heading, speed }]
 *     .footPolice                // pursuing police on foot [{ position, speed }]
 *     .syncWantedHUD()           // redraw the #wantedPanel stars in index.html
 *
 *   export const ESCAPE_WAYS     // the 10 escape ways (7 v1 plan + 3 Round 12)
 *   export const ESCAPE_ROUTES   // ROUND 12: hide spots (W2 enterable doors)
 *   export function getNearestEscapeRoute(playerPos) // closest hide spot + distance
 *
 *   export class BoxingController // Round 8: 3-hit combo (see BOXING)
 *     new BoxingController()
 *     .startPunch(targets, playerPos, opts)
 *                                // → { combo, hit, scared, knockedOut, target }
 *     .update(dt)                // advance combo clock + down timers
 *     .getCombo() / .resetCombo()
 *   export function createBoxing() // factory for BoxingController
 *   export const BOXING           // { comboWindow: 1.2, punchRange: 3.2, ... }
 *   export function getTargetPos(target)   // { x, z } from any NPC shape
 *   export function applyScare(target)     // shared scare path (never kills)
 *   export function applyKnockOut(target)  // shared knock-out path (10 s down)
 *   export function isTargetDown(target)
 *   export function tickDown(target, dt)   // tick a generic down timer
 *
 *   export class Guard
 *     new Guard(post, { onAlert } = {})   // post: THREE.Vector3 (shop / bank post)
 *     .post, .position, .state           // state: 'idle' | 'chase' | 'return'
 *     .status                            // 'normal' | 'scared' | 'knocked-out'
 *     .update(dt, playerPos, gameState = {})
 *     .seeSteal()                // player stole in front of guard: chase + call police
 *     .scare()                   // guard is SCARED (flees / freezes) — never killed
 *     .knockOut()                // guard is KNOCKED OUT (bayhosh) — never killed
 *     .isDown()                  // true while scared or knocked out
 *
 *   export const WEAPONS         // 12 weapons [{ id, name, type, price, scarePower }]
 *   export function useWeapon(id, target)
 *                                // returns 'scared' | 'knocked-out' (NEVER 'killed');
 *                                // returns null for an unknown weapon id
 *
 *   export class AudioSystem
 *     new AudioSystem()
 *     .init()                    // call on first user gesture (creates AudioContext)
 *     .engine(speed)             // car engine hum; speed 0..1, pitch follows speed
 *     .siren(on)                 // police siren two-tone, on / off
 *     .coin()                    // coin pickup blip
 *     .footstep()                // soft footstep tap
 *     .horn()                    // traffic horn (bonus, plan sound #14)
 *     .jingle()                  // mission-complete jingle (few notes)
 *     .setRain(on)               // rain noise on / off
 *     .setMusic(on)              // quiet generated chord-pad loop on / off
 *     .setMuted(m)               // mute / unmute everything
 *     .muted, .ready             // state flags
 *
 * Style notes: matches index.html HUD (dark translucent panels, gold
 * #ffd27a accents, red wanted panel). Low-poly friendly, no assets:
 * all sounds are generated with Web Audio — no external audio files,
 * no copyrighted music. Landscape 16:9, single-player, no sign-in.
 */

import * as THREE from 'three';

/* ======================================================================
   WANTED / POLICE
   ====================================================================== */

export const MAX_WANTED = 5;

// How long the player must stay out of sight / outrun police to lose 1 star.
const ESCAPE_SECONDS = 5;        // base seconds of clean escape per star (Round 8 flee rule: 5 s)
const SARA_ESCAPE_SECONDS = 4;   // Sara's special power: stars fade faster
const FLEE_DISTANCE = 60;        // Round 8 flee rule: > 60 m from every pursuer = unseen
const HIDE_SECONDS_PER_STAR = 3; // seconds hidden in a store / safehouse per star
const POLICE_SPAWN_RANGE = 28;   // police cars appear this far from the player
const FOOT_SPAWN_RANGE = 20;     // foot police appear this far (must be < FOOT_CHASE_RANGE)
const POLICE_DESPAWN_RANGE = 90; // police give up beyond this distance
const FOOT_CHASE_RANGE = 40;     // foot police only chase inside this range
const CAUGHT_RANGE = 2.2;        // foot police / car "catch" distance

// The 10 escape ways (7 from the v1 plan §9 + 3 in Round 12) — every
// one must be possible in the logic.
export const ESCAPE_WAYS = [
  { id: 'run',        name: 'Run on foot',                 hint: 'Sprint away from police on foot.' },
  { id: 'punch-run',  name: 'Punch and run',               hint: 'Punch with fists, then run.' },
  { id: 'push-run',   name: 'Push and run',                hint: 'Push / shove, then run.' },
  { id: 'drive-away', name: 'Get in a car and drive away', hint: 'Enter a car and outrun the chase.' },
  { id: 'hide-store', name: 'Hide in a store',             hint: 'Slip into a shop and stay out of sight.' },
  { id: 'hide-house', name: 'Hide in safehouse / garage',  hint: 'Hide at home until the heat fades.' },
  { id: 'spray-shop', name: 'Spray shop — repaint the car', hint: 'Repaint the car; police lose the trail.' },
  // ROUND 12 (W9): break line of sight, hide in ANY building, outrun.
  { id: 'hide-alley',    name: 'Break line of sight',      hint: 'Duck into an alley or behind a building — police lose sight of you and stars fade.' },
  { id: 'hide-building', name: 'Hide in any building',     hint: 'Slip into any house, the mall, market, library or restaurant and stay out of sight.' },
  { id: 'outrun',        name: 'Outrun at a distance',     hint: 'Stay more than 60 m from every police car and foot cop until the stars fade.' },
];

// ROUND 12 (W9) — ESCAPE ROUTES: every enterable building is a hiding
// place. Positions are the W2 enterable doors (city-interiors.js
// getEnterableDoors, `position` = just outside the door) + the M5
// safehouse. The engine calls hideInBuilding(id) when the player steps
// inside one while wanted; getNearestEscapeRoute() tells the HUD which
// hide spot is closest, so the player always has a visible way out.
export const ESCAPE_ROUTES = [
  { id: 'safehouse',     name: 'Safehouse',          x: -9,    z: 72 },
  { id: 'house-arslan',  name: "Arslan's House",     x: -60,   z: -134 },
  { id: 'house-sara',    name: "Sara's House",       x: -40,   z: -160.5 },
  { id: 'house-danish',  name: "Danish's House",     x: 40,    z: -160.5 },
  { id: 'house-ayesha',  name: "Ayesha's House",     x: 60,    z: -134 },
  { id: 'mall',          name: 'Shopping Mall',      x: 130,   z: -15 },
  { id: 'market',        name: 'Big Market',         x: -125,  z: 47 },
  { id: 'library',       name: 'Library',            x: -280,  z: -275 },
  { id: 'restaurant',    name: 'Seaside Restaurant', x: 30,    z: 155 },
];

/**
 * Closest escape route (hide spot) to the player.
 * @param {Object} playerPos { x, z } or THREE.Vector3
 * @returns {{ route: Object, distance: number } | null}
 */
export function getNearestEscapeRoute(playerPos) {
  if (!playerPos || typeof playerPos.x !== 'number' || typeof playerPos.z !== 'number') return null;
  let best = null;
  let bestD = Infinity;
  for (const route of ESCAPE_ROUTES) {
    const d = Math.hypot(route.x - playerPos.x, route.z - playerPos.z);
    if (d < bestD) { bestD = d; best = route; }
  }
  return best ? { route: best, distance: bestD } : null;
}

function clampWanted(n) {
  return Math.max(0, Math.min(MAX_WANTED, Math.round(n)));
}

// Redraw the WANTED stars panel from index.html (#wantedPanel).
// No-op when the HUD is not on the page (e.g. headless tests).
export function syncWantedHUD(wanted) {
  if (typeof document === 'undefined') return;
  const panel = document.getElementById('wantedPanel');
  if (!panel) return;
  const title = panel.querySelector('.wTitle');
  if (title) title.textContent = 'WANTED ' + clampWanted(wanted);
  const starsEl = panel.querySelector('.stars');
  if (starsEl) {
    const spans = starsEl.querySelectorAll('span');
    spans.forEach((span, i) => {
      span.textContent = '★';
      span.classList.toggle('off', i >= clampWanted(wanted));
    });
  }
  // Panel glows red only while wanted; calm again at 0 stars.
  panel.style.background = wanted > 0
    ? 'rgba(120,10,10,.62)'
    : 'rgba(8,8,16,.62)';
  panel.style.borderColor = wanted > 0
    ? 'rgba(255,90,90,.5)'
    : 'rgba(255,210,122,.45)';
}

export class PoliceSystem {
  /**
   * @param {Object} opts
   * @param {Function} [opts.onStarsChanged]  called with (wanted) whenever stars change
   * @param {Function} [opts.onBusted]        called when police catch the player
   * @param {string}   [opts.character]       'arslan' (default) | 'sara' | 'danish' | 'ayesha'
   */
  constructor({ onStarsChanged = null, onBusted = null, character = 'arslan' } = {}) {
    this.wanted = 0;
    // COORDINATOR (Round 8 integration): store the real character id —
    // the old 'sara' ? 'sara' : 'arslan' collapsed Danish/Ayesha to
    // Arslan. Only Sara gets the faster escape (line ~251 checks
    // === 'sara'); Danish/Ayesha use the default escape time.
    this.character = ['arslan', 'sara', 'danish', 'ayesha', 'bilal', 'kamran', 'usman', 'hina'].includes(character) ? character : 'arslan' // ROUND 13 (W40): 8 characters;
    this.onStarsChanged = onStarsChanged;
    this.onBusted = onBusted;

    this.hidden = false;          // player is inside a hiding place right now
    this.hiddenTime = 0;          // seconds spent hidden (decays stars)
    this.escapeProgress = 0;      // seconds of clean escape banked toward -1 star
    this._bustedCooldown = 0;
    this._pursuitCooldown = 0;    // seconds before a fresh pursuer may spawn
    this._footRespawnCooldown = 0; // seconds before a fresh foot cop may spawn
    this._freshHeat = false;      // true right after wanted rises: close spawns

    // Pursuers. Plain objects with THREE.Vector3 positions so the game
    // can draw them with any low-poly mesh it likes (no mesh owned here).
    this.policeCars = [];         // { position, heading, speed, active }
    this.footPolice = [];         // { position, speed, active }
    // SMOOTHNESS: track the player's velocity so police can aim at where
    // the player is GOING (intercept), not where they were — the chase
    // follows a smooth curve instead of jerking after every turn.
    // Reused vectors — update() never allocates per frame (no .clone()).
    this._prevPlayerPos = new THREE.Vector3();
    this._prevPlayerPosValid = false;
    this._playerVel = new THREE.Vector3();
    // Round 8: last known player position, set via setPlayerPosition()
    // so update(dt) can run without a per-frame position argument.
    this._playerPos = new THREE.Vector3();
    this._playerPosValid = false;
    // Round 8: boxing lives on the police system — the PUNCH button
    // calls police.boxing.startPunch(...) / police.startPunch(...).
    this.boxing = new BoxingController();
  }

  setCharacter(name) {
    // COORDINATOR (Round 8): keep the real id (see constructor note).
    this.character = ['arslan', 'sara', 'danish', 'ayesha', 'bilal', 'kamran', 'usman', 'hina'].includes(name) ? name : 'arslan' // ROUND 13 (W40): 8 characters;
  }

  /** Round 8 alias: raise wanted stars (stealing seen, etc.). Same as addStars(n). */
  addWanted(n = 1) {
    return this.addStars(n);
  }

  /** Round 8: current wanted stars (0–5). */
  getWanted() {
    return this.wanted;
  }

  /**
   * Round 8: remember the player's position (x, z) so update(dt) works
   * without a position argument. The stored vector is reused — the
   * caller must not mutate the returned vector.
   * @returns {THREE.Vector3} the stored player position
   */
  setPlayerPosition(x, z) {
    this._playerPos.set(x || 0, 0, z || 0);
    this._playerPosValid = true;
    return this._playerPos;
  }

  /** Round 8: last position set via setPlayerPosition(), or null. */
  getPlayerPosition() {
    return this._playerPosValid ? this._playerPos : null;
  }

  /**
   * Round 8: consume a 'steal' event from the mission worker
   * (onEvent { type:'steal', stars?: n } — stars default 2, the
   * shop-steal heat). A bare number is treated as the star count.
   * @returns {number} the new wanted level
   */
  handleStealEvent(ev) {
    let n = 2;
    if (typeof ev === 'number') n = ev;
    else if (ev && typeof ev.stars === 'number') n = ev.stars;
    else if (ev && typeof ev.count === 'number') n = ev.count;
    return this.addWanted(n);
  }

  /** Round 8 alias for handleStealEvent: a steal raises wanted by n (default 2). */
  onSteal(n = 2) {
    return this.addWanted(n);
  }

  /** Round 8: boxing combo punch — delegates to this.boxing (see BoxingController). */
  startPunch(targets, playerPos, opts) {
    return this.boxing.startPunch(targets, playerPos, opts);
  }

  _escapeSecondsPerStar() {
    // ROUND 13 (W40): Hina 'ghost' — stars fade in 3 s.
    if (this.character === 'hina') return 3;
    return this.character === 'sara' ? SARA_ESCAPE_SECONDS : ESCAPE_SECONDS;
  }

  _notify() {
    syncWantedHUD(this.wanted);
    if (typeof this.onStarsChanged === 'function') this.onStarsChanged(this.wanted);
  }

  /** Raise wanted stars (stealing seen, hitting a police car, Big Job escape). */
  addStars(n = 1) {
    const before = this.wanted;
    this.wanted = clampWanted(this.wanted + n);
    this.escapeProgress = 0;
    this.hiddenTime = 0;
    this._pursuitCooldown = 0; // fresh crime: police respond at once
    if (this.wanted > before) this._freshHeat = true; // fresh crime: close spawns
    if (this.wanted !== before) this._notify();
    this._matchPursuitToWanted();
    return this.wanted;
  }

  /** A guard or witness called the police. Same as addStars(1) by default. */
  reportCrime(n = 1) {
    return this.addStars(n);
  }

  /** Clear all stars — police stand down, pursuers leave. */
  clearStars() {
    if (this.wanted === 0 && this.policeCars.length === 0 && this.footPolice.length === 0) return 0;
    this.wanted = 0;
    this.escapeProgress = 0;
    this.hiddenTime = 0;
    this._freshHeat = false;
    this.policeCars = [];
    this.footPolice = [];
    this._notify();
    return 0;
  }

  /* ---- Escape ways (v1 plan §9) ---- */

  /** Way 1 — run on foot. Sprinting away banks escape progress faster. */
  escapeRun() {
    this.escapeProgress += 1.5;
    return 'running';
  }

  /** Way 2 — punch with fists, then run. Shoves the nearest foot pursuer back. */
  punchAndRun() {
    this._shoveNearestFootPolice();
    this.escapeProgress += 2;
    return 'punched-and-running';
  }

  /** Way 3 — push / shove, then run. Smaller shove than a punch. */
  pushAndRun() {
    this._shoveNearestFootPolice();
    this.escapeProgress += 1;
    return 'pushed-and-running';
  }

  /** Way 4 — get in a car and drive away. Needs speed; starts the outrun. */
  driveAway() {
    this.escapeProgress += 1;
    return 'driving-away';
  }

  /** Way 5 — hide in a store. Stars fade while hidden and out of sight. */
  hideInStore() {
    this.hidden = true;
    this.hiddenTime = 0;
    return 'hidden-in-store';
  }

  /** Way 6 — hide in the safehouse / garage. Stars fade while hidden. */
  hideInSafehouse() {
    this.hidden = true;
    this.hiddenTime = 0;
    // Ducking into the safehouse cools the heat by one star at once.
    if (this.wanted > 0) {
      this.wanted = clampWanted(this.wanted - 1);
      this._notify();
      this._matchPursuitToWanted();
    }
    return 'hidden-in-safehouse';
  }

  /**
   * ROUND 12 (W9) — hide in ANY enterable building (way 8/9): any of the
   * ESCAPE_ROUTES (4 houses, mall, market, library, restaurant) or the
   * safehouse. Same effect as hideInSafehouse: hidden + one star cools
   * off at once, then stars keep fading while the player stays inside.
   * The engine calls this when the player steps through an enterable
   * door while wanted; unknown ids still hide the player (the door was
   * enterable, the id is just unlisted) but return 'hidden-unknown'.
   * @param {string} [id] escape-route id from ESCAPE_ROUTES
   * @returns {'hidden-in-building' | 'hidden-unknown' | 'hidden-in-safehouse'}
   */
  hideInBuilding(id) {
    const route = typeof id === 'string'
      ? ESCAPE_ROUTES.find((r) => r.id === id) : null;
    if (route && route.id === 'safehouse') return this.hideInSafehouse();
    this.hidden = true;
    this.hiddenTime = 0;
    if (this.wanted > 0) {
      this.wanted = clampWanted(this.wanted - 1);
      this._notify();
      this._matchPursuitToWanted();
    }
    return route ? 'hidden-in-building' : 'hidden-unknown';
  }

  /**
   * ROUND 12 (W9) — best next escape move, for the HUD ("ESCAPE: hide in
   * the Mall — 40 m"). Pure: reads state, changes nothing.
   * @param {Object} [gameState] { hidden, inVehicle, speed, outOfSight, inAlley }
   * @param {Object} [playerPos] { x, z } — needed for the nearest route
   * @returns {{ action: string, route?: Object, distance?: number }}
   *   action: 'none' (not wanted) | 'stay-hidden' | 'keep-driving' |
   *   'drive-fast' | 'hide-nearby' | 'run-and-hide'
   */
  getEscapeHint(gameState = {}, playerPos = null) {
    if (this.wanted <= 0) return { action: 'none' };
    const hidden = Boolean(
      gameState.hidden || gameState.inStore || gameState.inSafehouse || this.hidden);
    if (hidden) return { action: 'stay-hidden' };
    const outOfSight = Boolean(gameState.outOfSight || gameState.inAlley);
    if (outOfSight) return { action: 'stay-hidden' };
    if (gameState.inVehicle && Math.abs(gameState.speed || 0) > 55) {
      return { action: 'keep-driving' };
    }
    const pos = playerPos || (this._playerPosValid ? this._playerPos : null);
    const nearest = pos ? getNearestEscapeRoute(pos) : null;
    if (nearest && nearest.distance <= 60) {
      return { action: 'hide-nearby', route: nearest.route, distance: nearest.distance };
    }
    if (gameState.inVehicle) return { action: 'drive-fast' };
    return { action: 'run-and-hide' };
  }

  /** Step back out of a store / safehouse — no longer hidden. */
  leaveHiding() {
    this.hidden = false;
    this.hiddenTime = 0;
    return 'out-of-hiding';
  }

  /** Way 7 — spray shop: repaint the car. Police lose the trail: wanted cleared. */
  sprayRepaint() {
    this.hidden = false;
    this.clearStars();
    return 'repainted';
  }

  /* ---- Per-frame update ---- */

  /**
   * @param {number} dt seconds since last frame
   * @param {THREE.Vector3} playerPos player position
   * @param {Object} [gameState]
   *   { hidden, inVehicle, speed, inStore, inSafehouse, inSprayShop,
   *     bigJobEscape, character, crouched, outOfSight, inAlley }
   *   crouched: player is crouched / sneaking — harder to spot, so stars
   *   fade faster (shorter "far away" range, faster escape progress).
   *   outOfSight / inAlley (ROUND 12): no pursuer currently has line of
   *   sight on the player (ducked into an alley, behind a building) —
   *   stars fade as if the player were far away, but pursuers keep
   *   searching the area (they do NOT despawn, unlike true hiding).
   */
  update(dt, playerPos, gameState = {}) {
    // Round 8: the position may come from setPlayerPosition() instead.
    if (!playerPos) playerPos = this._playerPosValid ? this._playerPos : null;
    if (!playerPos) return;
    if (gameState.character) this.setCharacter(gameState.character);

    // Estimate the player's velocity (for smooth intercept chasing).
    // Reused vectors only — no per-frame allocation (was playerPos.clone()).
    if (this._prevPlayerPosValid) {
      this._playerVel.set(
        (playerPos.x - this._prevPlayerPos.x) / Math.max(dt, 0.001),
        0,
        (playerPos.z - this._prevPlayerPos.z) / Math.max(dt, 0.001),
      );
      if (this._playerVel.length() > 14) this._playerVel.setLength(14);
    }
    this._prevPlayerPos.set(playerPos.x, 0, playerPos.z);
    this._prevPlayerPosValid = true;

    // Spray shop repaint clears wanted the moment the car is repainted.
    if (gameState.inSprayShop && this.wanted > 0) {
      this.sprayRepaint();
      return;
    }

    const isHidden = Boolean(
      gameState.hidden || gameState.inStore || gameState.inSafehouse || this.hidden
    );
    const inVehicle = Boolean(gameState.inVehicle);
    const speed = Math.abs(gameState.speed || 0); // km/h-ish, game decides units

    this._bustedCooldown = Math.max(0, this._bustedCooldown - dt);
    this._pursuitCooldown = Math.max(0, this._pursuitCooldown - dt);
    this._footRespawnCooldown = Math.max(0, this._footRespawnCooldown - dt);

    if (this.wanted === 0) {
      // No heat: any leftover pursuers drift off, nothing chases.
      this.policeCars = [];
      this.footPolice = [];
      return;
    }

    // --- Stars fall while escaping ---
    // Crouched / sneaking: the player is harder to spot, so the "far
    // away" range is shorter and stars fade faster while crouched.
    const crouched = Boolean(gameState.crouched);
    if (isHidden) {
      // Hidden in a store / safehouse: police lose the trail over time.
      this.hiddenTime += dt;
      if (this.hiddenTime >= HIDE_SECONDS_PER_STAR) {
        this.hiddenTime = 0;
        this.wanted = clampWanted(this.wanted - 1);
        this._notify();
        this._matchPursuitToWanted();
      }
      this.escapeProgress = 0;
    } else {
      // Outrunning: far from every pursuer, or fast in a car and pulling away.
      // (Crouched players count as "far" sooner and bank escape faster.)
      // ROUND 12 (W9): breaking line of sight (alley / behind a building)
      // banks escape progress exactly like being far away — the police
      // cannot see the player, so the trail goes cold. Pursuers keep
      // searching (unlike true hiding, they do NOT despawn here).
      const nearest = this._nearestPursuerDistance(playerPos);
      const farAway = nearest === null || nearest > (crouched ? 30 : FLEE_DISTANCE);
      const fastGetaway = inVehicle && speed > 55 && nearest !== null && nearest > 25;
      const outOfSight = Boolean(gameState.outOfSight || gameState.inAlley);
      if (farAway || fastGetaway || outOfSight) {
        this.escapeProgress += dt * (fastGetaway ? 1.5 : 1) * (crouched ? 1.6 : 1);
        if (this.escapeProgress >= this._escapeSecondsPerStar()) {
          this.escapeProgress = 0;
          this.wanted = clampWanted(this.wanted - 1);
          this._notify();
          this._matchPursuitToWanted();
        }
      } else {
        // Police can see the player: escape progress resets.
        this.escapeProgress = 0;
      }
    }

    // The Big Job escape keeps the heat on while the getaway is still hot
    // — but ROUND 12 (W9) softens the old blanket rule: escape progress
    // is only reset while a pursuer is CLOSE (within 30 m, actively
    // chasing). A clean break during M5 now cools off; a close chase
    // still keeps the heat on. (The old code reset progress every frame
    // for the whole escape, so wanted could never fall mid-mission.)
    if (gameState.bigJobEscape && this.wanted < MAX_WANTED) {
      const nearest = this._nearestPursuerDistance(playerPos);
      if (nearest !== null && nearest <= 30) this.escapeProgress = 0;
    }

    if (this.wanted === 0) return;

    // --- Pursuit ---
    this._updatePoliceCars(dt, playerPos, isHidden);
    this._updateFootPolice(dt, playerPos, isHidden, inVehicle);

    // --- Caught? ---
    if (this._bustedCooldown <= 0) {
      const caught = this.footPolice.some(
        (p) => p.active && p.position.distanceTo(playerPos) < CAUGHT_RANGE
      ) || this.policeCars.some(
        (c) => c.active && !inVehicle && c.position.distanceTo(playerPos) < CAUGHT_RANGE
      );
      if (caught) {
        this._bustedCooldown = 3;
        if (typeof this.onBusted === 'function') this.onBusted(this.wanted);
      }
    }
  }

  /* ---- Pursuit internals ---- */

  // Keep the number of pursuers in step with the wanted level:
  // 1 star = 1 car, 2 stars = 1 car + foot police, 3+ = more cars.
  _matchPursuitToWanted() {
    const wantCars = this.wanted === 0 ? 0 : this.wanted <= 2 ? 1 : this.wanted <= 4 ? 2 : 3;
    while (this.policeCars.length < wantCars) {
      this.policeCars.push({
        position: new THREE.Vector3(),
        heading: 0,
        speed: 0,
        active: false, // placed by _updatePoliceCars on first chase frame
        _placed: false,
      });
    }
    this.policeCars.length = wantCars;

    const wantFoot = this.wanted >= 2 ? Math.min(2, this.wanted - 1) : 0;
    while (this.footPolice.length < wantFoot) {
      this.footPolice.push({ position: new THREE.Vector3(), speed: 0, active: false, _placed: false });
    }
    this.footPolice.length = wantFoot;
  }

  _nearestPursuerDistance(playerPos) {
    let best = null;
    for (const c of this.policeCars) {
      if (!c.active) continue;
      const d = c.position.distanceTo(playerPos);
      if (best === null || d < best) best = d;
    }
    for (const p of this.footPolice) {
      if (!p.active) continue;
      const d = p.position.distanceTo(playerPos);
      if (best === null || d < best) best = d;
    }
    return best;
  }

  _placePursuer(pursuer, playerPos, range = POLICE_SPAWN_RANGE, behind = false) {
    // Appear off-screen behind / beside the player, never on top of them.
    if (behind && this._playerVel.length() > 2) {
      // Spawn BEHIND the player's direction of travel: a replacement
      // cop joins from where the player came from, so a fleeing player
      // is genuinely running AWAY from it — never teleported into
      // their path ahead, where they would drive straight into it.
      const len = this._playerVel.length();
      pursuer.position.set(
        playerPos.x - (this._playerVel.x / len) * range,
        0,
        playerPos.z - (this._playerVel.z / len) * range
      );
    } else {
      const angle = Math.random() * Math.PI * 2;
      pursuer.position.set(
        playerPos.x + Math.cos(angle) * range,
        0,
        playerPos.z + Math.sin(angle) * range
      );
    }
    pursuer.heading = Math.atan2(
      playerPos.x - pursuer.position.x,
      playerPos.z - pursuer.position.z
    );
    pursuer.active = true;
    pursuer._placed = true;
  }

  _updatePoliceCars(dt, playerPos, isHidden) {
    for (const car of this.policeCars) {
      if (!car._placed) {
        if (this._pursuitCooldown > 0) continue; // police lost the trail: no instant respawn
        // ROUND 8 FIX (flee rule): a REPLACEMENT car must not teleport
        // in 28 m from a fleeing player. The old code respawned every
        // despawned car (> 90 m away) at 28 m, so "nearest pursuer"
        // never stayed > 60 m and wanted could NEVER decay by fleeing
        // — the steal→chase loop had no working escape. Fresh heat
        // (a crime was just committed) still spawns close (28 m);
        // a replacement spawns at the edge of sight (85 m) and has to
        // drive in — a player fleeing faster than 16 m/s outruns it,
        // and a player who keeps their distance stays unseen.
        this._placePursuer(car, playerPos,
          this._freshHeat ? POLICE_SPAWN_RANGE : POLICE_DESPAWN_RANGE - 5,
          !this._freshHeat); // replacement: spawn behind the fleeing player
      }
      const dist = car.position.distanceTo(playerPos);

      if (isHidden || dist > POLICE_DESPAWN_RANGE) {
        // Lost the trail: pull over / leave, then come back if heat returns.
        car.active = false;
        car._placed = false;
        car.chaseTime = 0;
        continue;
      }
      car.active = true;

      // A car that chases for 20 seconds without catching the player
      // loses the trail (dodged through streets, out of sight) and gives
      // up — this is what makes escaping on foot (way 1) actually work.
      // A fresh car only returns after the pursuit cooldown below.
      car.chaseTime = (car.chaseTime || 0) + dt;
      if (car.chaseTime > 20) {
        car.active = false;
        car._placed = false;
        car.chaseTime = 0;
        this._pursuitCooldown = 12;
        continue;
      }

      // SMOOTH pursuit: aim at where the player is GOING (intercept point
      // ahead of them), and ease the steering toward it — the car follows
      // a smooth curve instead of snapping its nose at every turn.
      const lead = Math.min(0.8, dist / 20);
      const aimX = playerPos.x + this._playerVel.x * lead;
      const aimZ = playerPos.z + this._playerVel.z * lead;
      const targetHeading = Math.atan2(aimX - car.position.x, aimZ - car.position.z);
      let turn = targetHeading - car.heading;
      turn = ((turn + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      car._turnS = (car._turnS || 0) +
        (THREE.MathUtils.clamp(turn, -1, 1) - (car._turnS || 0)) * (1 - Math.exp(-4 * dt));
      car.heading += car._turnS * 2.2 * dt;

      // Police cars are fast but a touch slower than a good getaway car,
      // so escaping by driving (way 4) stays possible. Speed now eases
      // up/down with an acceleration limit — no instant speed jumps.
      const targetSpeed = dist > 12 ? 16 : 11;
      const policeAccel = 6;
      car.speed += THREE.MathUtils.clamp(
        targetSpeed - car.speed, -policeAccel * 1.5 * dt, policeAccel * dt);
      car.position.x += Math.sin(car.heading) * car.speed * dt;
      car.position.z += Math.cos(car.heading) * car.speed * dt;
      car.position.y = 0;
    }
    // Drop cars that gave up so a fresh spawn starts cleanly next time.
    this.policeCars = this.policeCars.filter((c) => c.active || c._placed);
    this._matchPursuitToWantedKeepPlaced();
    // Fresh heat is spent once every wanted car is placed: later
    // replacements spawn at the edge of sight (85 m), not on top of
    // the player — see the flee-rule fix above.
    if (this.policeCars.every((c) => c._placed)) this._freshHeat = false;
  }

  // After filtering, top the count back up without resurrecting placed cars.
  _matchPursuitToWantedKeepPlaced() {
    const wantCars = this.wanted === 0 ? 0 : this.wanted <= 2 ? 1 : this.wanted <= 4 ? 2 : 3;
    while (this.policeCars.length < wantCars) {
      this.policeCars.push({
        position: new THREE.Vector3(), heading: 0, speed: 0, active: false, _placed: false,
      });
    }
  }

  _updateFootPolice(dt, playerPos, isHidden, inVehicle) {
    for (const cop of this.footPolice) {
      if (!cop._placed) {
        if (this._pursuitCooldown > 0 || this._footRespawnCooldown > 0) continue;
        // ROUND 8 FIX (flee rule): a fresh foot cop only joins a chase
        // the police can still SEE. If every active pursuer is > 60 m
        // away (or gone), the player is unseen — no foot cop teleports
        // in next to them. Without this, a cop respawned 20 m away the
        // moment the old one fell behind, so "nearest pursuer" was
        // never > 60 m and wanted could NEVER decay by fleeing.
        // (Cars run first in update(), so on a fresh steal a car is
        // already active within 28 m and foot cops join normally.)
        const nearest = this._nearestPursuerDistance(playerPos);
        if (nearest !== null && nearest > FLEE_DISTANCE) continue;
        // ROUND 8 FIX: foot police used to spawn at POLICE_SPAWN_RANGE
        // (28 m) while FOOT_CHASE_RANGE was 26 m — a freshly placed cop
        // was instantly "out of range", deactivated, and respawned at
        // 28 m forever, so foot police NEVER moved toward the player.
        // They now spawn at 20 m, inside the 40 m chase range.
        this._placePursuer(cop, playerPos, FOOT_SPAWN_RANGE);
      }
      const dist = cop.position.distanceTo(playerPos);

      // Foot police only chase at close range and never chase a car.
      if (isHidden || inVehicle || dist > FOOT_CHASE_RANGE) {
        // Gave up / lost the trail: no instant respawn (8 s breather —
        // this is what lets a fleeing player actually get away).
        if (dist > FOOT_CHASE_RANGE) this._footRespawnCooldown = 8;
        cop.active = false;
        cop._placed = false;
        continue;
      }
      cop.active = true;

      // Run toward the player — slower than a sprinting player, so
      // running away on foot (way 1) stays possible. Heading and speed
      // both ease in, so foot police turn and speed up smoothly instead
      // of snapping direction every frame.
      const dirX = playerPos.x - cop.position.x;
      const dirZ = playerPos.z - cop.position.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      const targetHeading = Math.atan2(dirX, dirZ);
      let dh = targetHeading - (cop.heading ?? targetHeading);
      dh = ((dh + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      cop.heading = (cop.heading ?? targetHeading) + dh * (1 - Math.exp(-5 * dt));
      cop.speed += (5.2 - cop.speed) * (1 - Math.exp(-3 * dt));
      cop.position.x += Math.sin(cop.heading) * cop.speed * dt;
      cop.position.z += Math.cos(cop.heading) * cop.speed * dt;
      cop.position.y = 0;
    }
    this.footPolice = this.footPolice.filter((p) => p.active || p._placed);
    const wantFoot = this.wanted >= 2 ? Math.min(2, this.wanted - 1) : 0;
    while (this.footPolice.length < wantFoot) {
      this.footPolice.push({ position: new THREE.Vector3(), speed: 0, active: false, _placed: false });
    }
  }

  // A punch / shove knocks the nearest foot pursuer back (scared /
  // staggered — never hurt, never killed) so the player can run.
  // The pursuer drops out of the chase briefly and must re-spawn —
  // the 6 s respawn cooldown is the breather punch-and-run promises.
  _shoveNearestFootPolice() {
    for (const p of this.footPolice) {
      if (!p.active) continue;
      p.active = false; // staggered: drops out of the chase briefly
      p._placed = false;
      this._footRespawnCooldown = 6;
      break;
    }
  }
}

/* ======================================================================
   BOXING — Round 8 (3-hit combo, knock-out ONLY, never kill, no blood)
   ====================================================================== */

// Punch 1, punch 2 (within 1.2 s of punch 1), heavy punch 3 (within
// 1.2 s of punch 2). Hits 1–2 SCARE (target backs off / sits down,
// recovers after SCARED_SECONDS); hit 3 KNOCKS OUT (bayhosh — the
// target sits/falls down for 10 s, then gets up, never dies).
// The existing PUNCH button behaviour is punch 1: same range (3.2 m),
// same scare on the first hit — no regression.
export const BOXING = {
  comboWindow: 1.2,     // seconds between punches to keep the combo alive
  punchRange: 3.2,      // metres — matches index.html nearestTarget(3.2)
  scareSeconds: 6,      // same as SCARED_SECONDS (Guards section below)
  knockOutSeconds: 10,  // same as KNOCKED_OUT_SECONDS (Guards section below)
  heavyCombo: 3,        // combo count of the heavy (knock-out) punch
};

/**
 * Read an NPC-like target's ground position, whatever shape it is:
 * Guard / foot-police record (.position), city NPC (.group.position),
 * plain { x, z } / { pos: { x, z } }. Returns { x, z } or null.
 */
export function getTargetPos(target) {
  if (!target) return null;
  const p = target.position || (target.group && target.group.position) || target.pos || null;
  if (p && typeof p.x === 'number' && typeof p.z === 'number') return { x: p.x, z: p.z };
  if (typeof target.x === 'number' && typeof target.z === 'number') return { x: target.x, z: target.z };
  return null;
}

/**
 * Scare a target — the shared scare path every weapon/punch reuses.
 * Guard/NPC with scare() → that method (its own timer recovers it).
 * Foot-police record (plain { active }) → drops out of the chase
 * briefly (staggered, never hurt). Anything else → generic down
 * state (status 'scared', _downTimer seconds; tickDown() recovers it).
 * NEVER kills. Returns 'scared' (or 'knocked-out' if already down hard).
 */
export function applyScare(target) {
  if (!target) return null;
  if (typeof target.isDown === 'function' && target.isDown()
    && target.status === 'knocked-out') return 'knocked-out';
  if (typeof target.scare === 'function') {
    target.scare();
    return 'scared';
  }
  if (typeof target.active === 'boolean' && typeof target.speed === 'number') {
    target.active = false; // staggered foot policeman: drops out, respawns later
    target._placed = false;
    return 'scared';
  }
  target.status = 'scared';
  target._downKind = 'scared';
  target._downTimer = SCARED_SECONDS;
  return 'scared';
}

/**
 * Knock a target out (bayhosh) — down 10 s, then gets up. NEVER kills,
 * no blood. Same delegation as applyScare: knockOut() method, foot
 * police drop-out, or the generic status + _downTimer state.
 */
export function applyKnockOut(target) {
  if (!target) return null;
  if (typeof target.knockOut === 'function') {
    target.knockOut();
    return 'knocked-out';
  }
  if (typeof target.active === 'boolean' && typeof target.speed === 'number') {
    target.active = false;
    target._placed = false;
    return 'knocked-out';
  }
  target.status = 'knocked-out';
  target._downKind = 'knocked-out';
  target._downTimer = KNOCKED_OUT_SECONDS;
  return 'knocked-out';
}

/** True while the target is scared or knocked out (down, not chasing). */
export function isTargetDown(target) {
  if (!target) return false;
  if (typeof target.isDown === 'function') return target.isDown();
  return target.status === 'scared' || target.status === 'knocked-out'
    || (typeof target._downTimer === 'number' && target._downTimer > 0);
}

/**
 * Tick one generic down timer (targets that got the generic status
 * from applyScare/applyKnockOut). Guard targets tick via Guard.update()
 * in the game loop — this never touches their timer. Returns true the
 * moment the target gets back up (status back to 'normal').
 */
export function tickDown(target, dt) {
  if (!target || typeof target._downTimer !== 'number' || target._downTimer <= 0) return false;
  if (typeof target.scare === 'function' || typeof target.knockOut === 'function') return false;
  target._downTimer -= dt;
  if (target._downTimer <= 0) {
    target._downTimer = 0;
    target.status = 'normal';
    target._downKind = null;
    return true;
  }
  return false;
}

export class BoxingController {
  constructor() {
    this.combo = 0;               // 0 = no combo live, else 1..3
    this._now = 0;                // internal clock, advanced by update(dt)
    this._lastPunchAt = -Infinity;
    this._genericTargets = new Set(); // generic-status targets to tick
  }

  /** Advance the combo clock + generic down timers. Call every frame. */
  update(dt) {
    if (!dt || dt <= 0) return;
    this._now += dt;
    if (this.combo > 0 && this._now - this._lastPunchAt > BOXING.comboWindow) {
      this.combo = 0;
    }
    for (const t of [...this._genericTargets]) {
      if (tickDown(t, dt)) this._genericTargets.delete(t);
    }
  }

  /** Current combo count (0–3). */
  getCombo() {
    return this.combo;
  }

  /** Drop the combo (e.g. player entered a car). */
  resetCombo() {
    this.combo = 0;
  }

  /**
   * Throw one punch in the combo.
   * @param {Array} targets NPC-like targets (Guards, foot police,
   *   city NPC records, plain {x,z} stubs) — nearest in range is hit.
   * @param {Object} playerPos { x, z } or THREE.Vector3 of the player.
   * @param {Object} [opts] { range?: number (default 3.2), now?: number }
   * @returns {{ combo: number, hit: boolean, scared: boolean,
   *   knockedOut: boolean, target: Object|null }}
   *   combo 1–2: hit scares the target; combo 3 (heavy): knocks it
   *   out for 10 s. No target in range → hit false, combo still counts.
   */
  startPunch(targets, playerPos, opts = {}) {
    const now = typeof opts.now === 'number' ? opts.now : this._now;
    if (now - this._lastPunchAt > BOXING.comboWindow) this.combo = 0;
    if (this.combo >= BOXING.heavyCombo) this.combo = 0; // combo 3 done: start a new one
    this.combo += 1;
    this._lastPunchAt = now;

    const range = typeof opts.range === 'number' ? opts.range : BOXING.punchRange;
    const px = playerPos ? playerPos.x || 0 : 0;
    const pz = playerPos ? playerPos.z || 0 : 0;
    let best = null;
    let bestD = range;
    for (const t of targets || []) {
      const p = getTargetPos(t);
      if (!p) continue;
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d <= bestD) { bestD = d; best = t; }
    }
    if (!best) return { combo: this.combo, hit: false, scared: false, knockedOut: false, target: null };

    // A target already knocked out stays down — the punch still counts
    // in the combo, but it is not hurt further (never killed).
    const alreadyKO = best.status === 'knocked-out'
      && (typeof best.isDown !== 'function' || best.isDown());
    if (alreadyKO) {
      return { combo: this.combo, hit: true, scared: false, knockedOut: true, target: best };
    }
    if (this.combo >= BOXING.heavyCombo) {
      applyKnockOut(best);
      if (typeof best.scare !== 'function' && typeof best.knockOut !== 'function') this._genericTargets.add(best);
      return { combo: this.combo, hit: true, scared: false, knockedOut: true, target: best };
    }
    applyScare(best);
    if (typeof best.scare !== 'function' && typeof best.knockOut !== 'function') this._genericTargets.add(best);
    return { combo: this.combo, hit: true, scared: true, knockedOut: false, target: best };
  }
}

/** Factory — same as `new BoxingController()`. */
export function createBoxing() {
  return new BoxingController();
}

/* ======================================================================
   GUARDS (shops & bank)
   ====================================================================== */

// Guard states: 'idle' (at post) | 'chase' (running after the player) |
// 'return' (walking back to post). Separately, status is 'normal' |
// 'scared' | 'knocked-out' — a guard is NEVER killed.
const GUARD_CHASE_SPEED = 5.0;   // slightly slower than a sprinting player
const GUARD_RETURN_SPEED = 2.2;
const GUARD_LOSE_RANGE = 30;     // player this far away = guard gives up
const GUARD_POST_RANGE = 1.0;    // close enough to post to go idle again
const SCARED_SECONDS = 6;
const KNOCKED_OUT_SECONDS = 10; // Round 8 boxing rule: down 10 s, then gets up

export class Guard {
  /**
   * @param {THREE.Vector3} post where the guard stands (shop / bank door)
   * @param {Object} [opts]
   * @param {Function} [opts.onAlert] called when the guard calls the police
   * @param {string}   [opts.name]    fictional name, e.g. 'Guard Bilal'
   */
  constructor(post, { onAlert = null, name = 'Guard' } = {}) {
    this.post = post instanceof THREE.Vector3 ? post.clone() : new THREE.Vector3(0, 0, 0);
    this.position = this.post.clone();
    this.name = name;
    this.onAlert = onAlert;
    this.state = 'idle';          // 'idle' | 'chase' | 'return'
    this.status = 'normal';       // 'normal' | 'scared' | 'knocked-out'
    this._statusTimer = 0;        // seconds left scared / knocked out
    // ROUND 8 (coordinator fix): per-guard alert cooldown (game seconds).
    // Without it, a player standing within 6 m of a guard in the mall
    // re-triggered seeSteal() EVERY FRAME (the guard chases, instantly
    // gives up because the player is inside the store hiding zone, returns
    // to post, and is re-triggered) — wanted inflated +1/frame to 5 stars
    // in under a second. Now a guard calls the police at most once per 8 s.
    this._alertCooldown = 0;
    this._alerted = false;        // already called the police for this chase
  }

  /** Player stole in front of this guard: chase + call the police. */
  seeSteal() {
    if (this.isDown()) return 'down';
    if (this.state !== 'chase') {
      this.state = 'chase';
      // ROUND 8 (coordinator fix): rate-limit the police call — without
      // this, a guard cycling chase->return next to a hidden player in the
      // mall called onAlert() every frame (+1 wanted star per frame).
      if (!this._alerted && (this._alertCooldown || 0) <= 0) {
        this._alerted = true;
        this._alertCooldown = 8;
        if (typeof this.onAlert === 'function') this.onAlert(this);
      }
    }
    return 'chase';
  }

  /** Scare the guard — he freezes / backs off. NEVER killed. */
  scare() {
    this.status = 'scared';
    this.state = 'return';
    this._statusTimer = SCARED_SECONDS;
    return 'scared';
  }

  /** Knock the guard out (bayhosh) — he is down, then wakes and returns. NEVER killed. */
  knockOut() {
    this.status = 'knocked-out';
    this.state = 'return';
    this._statusTimer = KNOCKED_OUT_SECONDS;
    return 'knocked-out';
  }

  /** True while the guard is scared or knocked out (down, not chasing). */
  isDown() {
    return this.status === 'scared' || this.status === 'knocked-out';
  }

  /**
   * @param {number} dt seconds since last frame
   * @param {THREE.Vector3} playerPos player position
   * @param {Object} [gameState] { hidden, inVehicle }
   */
  update(dt, playerPos, gameState = {}) {
    // ROUND 8 (coordinator fix): tick the alert cooldown (see seeSteal).
    this._alertCooldown = Math.max(0, (this._alertCooldown || 0) - dt);
    // Scared / knocked-out guards stay down until the timer ends,
    // then they get up and walk back to their post.
    if (this.isDown()) {
      this._statusTimer -= dt;
      if (this._statusTimer <= 0) {
        this.status = 'normal';
        this._statusTimer = 0;
        this.state = 'return';
      }
      return;
    }

    if (this.state === 'chase') {
      if (!playerPos) { this.state = 'return'; return; }
      const dist = this.position.distanceTo(playerPos);
      const playerHidden = Boolean(gameState.hidden || gameState.inStore || gameState.inSafehouse);
      const playerGone = dist > GUARD_LOSE_RANGE || playerHidden || gameState.inVehicle;
      if (playerGone) {
        // Player ran away or hid: stop chasing, return to post.
        this.state = 'return';
        this._alerted = false;
        return;
      }
      const dirX = playerPos.x - this.position.x;
      const dirZ = playerPos.z - this.position.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      this.position.x += (dirX / len) * GUARD_CHASE_SPEED * dt;
      this.position.z += (dirZ / len) * GUARD_CHASE_SPEED * dt;
      this.position.y = 0;
      return;
    }

    if (this.state === 'return') {
      const dist = this.position.distanceTo(this.post);
      if (dist <= GUARD_POST_RANGE) {
        this.position.copy(this.post);
        this.state = 'idle';
        this._alerted = false;
        return;
      }
      const dirX = this.post.x - this.position.x;
      const dirZ = this.post.z - this.position.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      this.position.x += (dirX / len) * GUARD_RETURN_SPEED * dt;
      this.position.z += (dirZ / len) * GUARD_RETURN_SPEED * dt;
      this.position.y = 0;
      return;
    }

    // idle: stand at post.
    this.position.copy(this.post);
  }
}

/* ======================================================================
   WEAPONS — 12, exactly per the v1 plan (§8, §22)
   Real (5) + fun (7). Scare + knock out ONLY. NO killing, NO blood.
   Start loadout (plan §22): basic car + fists + Water Blaster.
   ====================================================================== */

export const WEAPONS = [
  // Real (5)
  { id: 'pistol',       name: 'Pistol',        type: 'real', price: 600,  scarePower: 80 },
  { id: 'rifle',        name: 'Rifle',         type: 'real', price: 1200, scarePower: 90 },
  { id: 'shotgun',      name: 'Shotgun',       type: 'real', price: 900,  scarePower: 85 },
  { id: 'sniper',       name: 'Sniper',        type: 'real', price: 1500, scarePower: 95 },
  { id: 'smg',          name: 'SMG',           type: 'real', price: 1000, scarePower: 88 },
  // Fun (7)
  { id: 'water-blaster', name: 'Water Blaster', type: 'fun',  price: 150,  scarePower: 45 },
  { id: 'paintball-gun', name: 'Paintball Gun', type: 'fun',  price: 250,  scarePower: 55 },
  { id: 'toy-blaster',   name: 'Toy Blaster',   type: 'fun',  price: 120,  scarePower: 35 },
  { id: 'stun-gun',      name: 'Stun Gun',      type: 'fun',  price: 350,  scarePower: 75 },
  { id: 'slingshot',     name: 'Slingshot',     type: 'fun',  price: 80,   scarePower: 30 },
  { id: 'smoke-bomb',    name: 'Smoke Bomb',    type: 'fun',  price: 200,  scarePower: 60 },
  { id: 'baseball-bat',  name: 'Baseball Bat',  type: 'fun',  price: 100,  scarePower: 70 },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || null;
}

/**
 * Use a weapon on a target (a Guard, a foot policeman, or any NPC object
 * with scare() / knockOut() methods). The result is ALWAYS
 * 'scared' or 'knocked-out' — NEVER 'killed'. No blood, no gore.
 * A knocked-out target is bayhosh (unconscious), never dead.
 * Returns null for an unknown weapon id.
 *
 * @param {string} id weapon id from WEAPONS
 * @param {Object} [target] anything with scare() / knockOut()
 * @returns {'scared' | 'knocked-out' | null}
 */
export function useWeapon(id, target = null) {
  const weapon = getWeapon(id);
  if (!weapon) return null;

  if (target && typeof target.isDown === 'function' && target.isDown()) {
    return 'knocked-out'; // already down — stays down, still not killed
  }

  let result;
  if (weapon.id === 'smoke-bomb') {
    // Smoke Bomb never touches anyone: it makes cover so the player can run.
    result = 'scared';
  } else if (weapon.scarePower >= 70) {
    // Strong scare: target is knocked out (bayhosh).
    result = 'knocked-out';
  } else {
    result = 'scared';
  }

  if (target) {
    if (result === 'knocked-out' && typeof target.knockOut === 'function') {
      target.knockOut();
    } else if (typeof target.scare === 'function') {
      target.scare();
    }
  }
  return result;
}

/* ======================================================================
   AUDIO — Web Audio generated sounds ONLY
   No external audio files, no copyrighted music. Every sound is
   synthesised in code. init() must be called from a user gesture
   (tap / click / key) because browsers block audio before that.
   Background music is a quiet generated chord pad — 5% volume feel.
   ====================================================================== */

const MUSIC_GAIN = 0.05;   // music sits quietly under the game, like the 5% rule
const SFX_GAIN = 0.5;

// Simple original chord loop (Am – F – C – G), quiet pad, no melody
// copied from anywhere. Frequencies are plain note values.
const MUSIC_CHORDS = [
  [220.00, 261.63, 329.63], // A minor
  [174.61, 220.00, 261.63], // F major
  [261.63, 329.63, 392.00], // C major
  [196.00, 246.94, 293.66], // G major
];
const CHORD_SECONDS = 4;

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.muted = false;
    this.ready = false;

    this._engineOsc = null;
    this._engineGain = null;
    this._engineFilter = null;
    this._sirenOsc = null;
    this._sirenGain = null;
    this._sirenTimer = null;
    this._sirenHigh = false;
    this._rainSource = null;
    this._rainGain = null;
    this._musicTimer = null;
    this._musicChord = 0;
    this._musicOn = false;
    this._rainOn = false;
    this._rainLevel = 0.6; // ROUND 14 (W2): rain sound level 0..1 — 0.6 reproduces today's 0.05 gain
    this._noiseBuffer = null;
    // ROUND 15 (W6): azan (call to prayer) — a real recording played
    // through an <audio> element (NOT Web Audio synthesis: a synth
    // azan would be disrespectful and wrong). Default ON; the Settings
    // panel switch + setMuted() both silence it.
    this.azanOn = true;
    this._azanEl = null;
    this._azanPlaying = false;
    this._azanVolScale = 1;
  }

  /** Create the AudioContext. Call from a user gesture (tap / click / key). */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.ready = true;
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = (typeof this._musicVol === 'number' ? this._musicVol : 50) / 100 * 0.1;
    this.musicBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = (typeof this._sfxVol === 'number' ? this._sfxVol : 50) / 100;
    this.sfxBus.connect(this.master);

    // Shared white-noise buffer for rain + footsteps.
    const len = this.ctx.sampleRate * 2;
    this._noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.ready = true;
    return true;
  }

  _ensure() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return Boolean(this.ctx);
  }

  /** Mute / unmute everything. */
  setMuted(m) {
    this.muted = Boolean(m);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
    // ROUND 15 (W6): the azan element bypasses the Web Audio master
    // gain, so mute it directly (it keeps playing silently and sounds
    // again on unmute, mid-azan).
    if (this._azanEl) { try { this._azanEl.muted = this.muted; } catch (e) {} }
    return this.muted;
  }

  /** Music volume 0..100 (Settings slider). Stored before init() too. */
  setMusicVolume(v) {
    this._musicVol = Math.max(0, Math.min(100, Number(v) || 0));
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this._musicVol / 100 * 0.1, this.ctx.currentTime, 0.05);
    }
  }

  /** Sound-effects volume 0..100 (Settings slider). Stored before init() too. */
  setSfxVolume(v) {
    this._sfxVol = Math.max(0, Math.min(100, Number(v) || 0));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this._sfxVol / 100, this.ctx.currentTime, 0.05);
    }
    // ROUND 15 (W6): a playing azan follows the SFX slider live.
    if (this._azanEl) { try { this._azanEl.volume = this._azanVolume(); } catch (e) {} }
  }

  /* ---- Azan (ROUND 15 W6): the real call to prayer at prayer times ----
     The recording is a real human recitation (Wikimedia Commons, CC
     BY-SA 4.0 — see CREDITS.md), played through one reused <audio>
     element at a respectful volume (70% of the SFX slider). It is NEVER
     synthesised: no oscillator may imitate the adhan. playAzan() returns
     false (and plays nothing) when the Azan setting is OFF, when sound
     is muted, when no Audio element exists (headless), or when an azan
     is already playing — one azan at a time, never overlapping. */
  _azanVolume() {
    const sfx = (typeof this._sfxVol === 'number' ? this._sfxVol : 50) / 100;
    return Math.max(0, Math.min(1, sfx * 0.7 * (this._azanVolScale || 1)));
  }

  /** Azan ON/OFF (Settings switch, default ON). OFF stops a playing azan. */
  setAzanEnabled(on) {
    this.azanOn = Boolean(on);
    if (!this.azanOn) this.stopAzan();
    return this.azanOn;
  }

  isAzanPlaying() { return this._azanPlaying; }

  playAzan(url, volumeScale = 1) {
    if (!this.azanOn || this.muted) return false;
    if (typeof Audio === 'undefined') return false; // headless: no audio element
    if (this._azanPlaying) return false;
    if (!url) return false;
    try {
      this._azanVolScale = Math.max(0, Math.min(1, Number(volumeScale) || 1));
      if (!this._azanEl) {
        this._azanEl = new Audio();
        this._azanEl.preload = 'auto';
        this._azanEl.addEventListener('ended', () => { this._azanPlaying = false; });
      }
      this._azanEl.src = url;
      this._azanEl.volume = this._azanVolume();
      this._azanEl.muted = false;
      const p = this._azanEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => { this._azanPlaying = false; });
      this._azanPlaying = true;
      return true;
    } catch (e) { return false; }
  }

  /** Stop a playing azan (setting OFF, or stopAll). Safe when idle. */
  stopAzan() {
    if (this._azanEl) { try { this._azanEl.pause(); } catch (e) {} }
    this._azanPlaying = false;
  }

  /* ---- Car engine: oscillator hum, pitch follows speed (0..1) ---- */
  engine(speed = 0) {
    if (!this._ensure()) return;
    const s = Math.max(0, Math.min(1, speed));
    if (!this._engineOsc) {
      this._engineOsc = this.ctx.createOscillator();
      this._engineOsc.type = 'sawtooth';
      this._engineFilter = this.ctx.createBiquadFilter();
      this._engineFilter.type = 'lowpass';
      this._engineFilter.frequency.value = 420;
      this._engineGain = this.ctx.createGain();
      this._engineGain.gain.value = 0;
      this._engineOsc.connect(this._engineFilter);
      this._engineFilter.connect(this._engineGain);
      this._engineGain.connect(this.sfxBus);
      this._engineOsc.start();
    }
    const t = this.ctx.currentTime;
    // Idle rumble ~55 Hz up to ~200 Hz at full speed.
    this._engineOsc.frequency.setTargetAtTime(55 + s * 145, t, 0.08);
    this._engineFilter.frequency.setTargetAtTime(380 + s * 900, t, 0.1);
    this._engineGain.gain.setTargetAtTime(s > 0.02 ? 0.05 + s * 0.06 : 0.0, t, 0.1);
  }

  /** Stop the engine hum (player left the car / game paused). */
  engineOff() {
    if (this._engineGain && this.ctx) {
      this._engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  /* ---- Police siren: two-tone oscillator (660 Hz / 880 Hz) ---- */
  siren(on) {
    if (!this._ensure()) return;
    if (on) {
      if (this._sirenOsc) return;
      this._sirenOsc = this.ctx.createOscillator();
      this._sirenOsc.type = 'triangle';
      this._sirenOsc.frequency.value = 660;
      this._sirenGain = this.ctx.createGain();
      this._sirenGain.gain.value = 0.0;
      this._sirenOsc.connect(this._sirenGain);
      this._sirenGain.connect(this.sfxBus);
      this._sirenOsc.start();
      this._sirenGain.gain.setTargetAtTime(0.10, this.ctx.currentTime, 0.1);
      this._sirenHigh = false;
      this._sirenTimer = setInterval(() => {
        if (!this._sirenOsc) return;
        this._sirenHigh = !this._sirenHigh;
        this._sirenOsc.frequency.setTargetAtTime(
          this._sirenHigh ? 880 : 660, this.ctx.currentTime, 0.05
        );
      }, 420);
    } else {
      if (this._sirenTimer) { clearInterval(this._sirenTimer); this._sirenTimer = null; }
      if (this._sirenOsc) {
        const osc = this._sirenOsc;
        const gain = this._sirenGain;
        gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        setTimeout(() => { try { osc.stop(); } catch (e) { /* already stopped */ } }, 300);
        this._sirenOsc = null;
        this._sirenGain = null;
      }
    }
  }

  /* ---- One-shot helpers ---- */

  _blip(freq, seconds, type = 'sine', gainValue = 0.25, when = 0) {
    if (!this._ensure()) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  /** Coin pickup: short two-note blip (high, then higher). */
  coin() {
    this._blip(988, 0.09, 'sine', 0.25, 0);
    this._blip(1319, 0.14, 'sine', 0.22, 0.07);
  }

  /** Footstep: soft filtered-noise tap. Call on each step. */
  footstep() {
    if (!this._ensure()) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(t0, Math.random());
    src.stop(t0 + 0.1);
  }

  /** Traffic horn: short two-tone horn. */
  horn() {
    if (!this._ensure()) return;
    const t0 = this.ctx.currentTime;
    for (const freq of [370, 466]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, t0);
      gain.gain.setValueAtTime(0.06, t0 + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    }
  }

  /** Mission complete jingle: a few rising notes (C – E – G – C). */
  jingle() {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => this._blip(freq, 0.22, 'triangle', 0.28, i * 0.13));
  }

  /* ---- Rain: looped filtered noise ---- */
  setRain(on) {
    if (!this._ensure()) return;
    this._rainOn = Boolean(on);
    if (on) {
      if (this._rainSource) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(0.02 + 0.05 * (typeof this._rainLevel === 'number' ? this._rainLevel : 0.6), this.ctx.currentTime, 0.5); // ROUND 14 (W2): level-aware (0.6 = today's 0.05)
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxBus);
      src.start();
      this._rainSource = src;
      this._rainGain = gain;
    } else if (this._rainSource) {
      const src = this._rainSource;
      const gain = this._rainGain;
      gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
      setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 1200);
      this._rainSource = null;
      this._rainGain = null;
    }
  }

  /* ---- Rain level (ROUND 14 W2): Light rain is quieter than Heavy. ----
     Silent-safe like setRain: no AudioContext yet (no user gesture) means
     no gain node exists, so this stores the level and returns. The stored
     level is applied the next time setRain(true) creates the source. */
  setRainLevel(v) {
    const level = Math.max(0, Math.min(1, typeof v === 'number' && isFinite(v) ? v : 1));
    if (this._rainLevel === level) return level; // no-op on repeat calls (index.html calls this every frame while raining)
    this._rainLevel = level;
    if (this._rainGain && this.ctx) {
      try { this._rainGain.gain.setTargetAtTime(0.02 + 0.05 * level, this.ctx.currentTime, 0.5); } catch (e) { /* audio not ready */ }
    }
    return level;
  }

  /* ---- Background music: quiet generated chord-pad loop ---- */
  setMusic(on) {
    if (!this._ensure()) return;
    this._musicOn = Boolean(on);
    if (on) {
      if (this._musicTimer) return;
      const playChord = () => {
        if (!this._musicOn || !this.ctx) return;
        const chord = MUSIC_CHORDS[this._musicChord % MUSIC_CHORDS.length];
        this._musicChord += 1;
        const t0 = this.ctx.currentTime;
        for (const freq of chord) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0, t0);
          gain.gain.linearRampToValueAtTime(0.5, t0 + 1.2);
          gain.gain.setValueAtTime(0.5, t0 + CHORD_SECONDS - 1.2);
          gain.gain.linearRampToValueAtTime(0, t0 + CHORD_SECONDS + 0.4);
          osc.connect(gain);
          gain.connect(this.musicBus);
          osc.start(t0);
          osc.stop(t0 + CHORD_SECONDS + 0.5);
        }
      };
      playChord();
      this._musicTimer = setInterval(playChord, CHORD_SECONDS * 1000);
    } else if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  }

  /** Stop every looping sound (engine, siren, rain, music). */
  stopAll() {
    this.engineOff();
    this.siren(false);
    this.setRain(false);
    this.setMusic(false);
    this.stopAzan(); // ROUND 15 (W6)
  }
}
