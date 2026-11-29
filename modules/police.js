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
 *     .clearStars()              // wanted = 0, police stand down
 *     .setCharacter(name)        // 'arslan' | 'sara' (Sara: stars fade faster)
 *     .hideInStore()             // escape way 5 — hide in a store
 *     .hideInSafehouse()         // escape way 6 — hide in safehouse/garage
 *     .leaveHiding()             // step back out of a hiding place
 *     .sprayRepaint()            // escape way 7 — repaint car, clears wanted
 *     .escapeRun()               // escape way 1 — run on foot
 *     .punchAndRun()             // escape way 2 — punch (fists) and run
 *     .pushAndRun()              // escape way 3 — push / shove and run
 *     .driveAway()               // escape way 4 — get in a car and drive away
 *     .reportCrime(n = 1)        // a guard / witness called the police
 *     .policeCars                // active pursuing police cars [{ position, heading, speed }]
 *     .footPolice                // pursuing police on foot [{ position, speed }]
 *     .syncWantedHUD()           // redraw the #wantedPanel stars in index.html
 *
 *   export const ESCAPE_WAYS     // the 7 escape ways from the v1 plan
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
const ESCAPE_SECONDS = 6;        // base seconds of clean escape per star
const SARA_ESCAPE_SECONDS = 4;   // Sara's special power: stars fade faster
const HIDE_SECONDS_PER_STAR = 3; // seconds hidden in a store / safehouse per star
const POLICE_SPAWN_RANGE = 28;   // police cars appear this far from the player
const POLICE_DESPAWN_RANGE = 90; // police give up beyond this distance
const FOOT_CHASE_RANGE = 26;     // foot police only chase inside this range
const CAUGHT_RANGE = 2.2;        // foot police / car "catch" distance

// The 7 escape ways (v1 plan §9) — every one must be possible in the logic.
export const ESCAPE_WAYS = [
  { id: 'run',        name: 'Run on foot',                 hint: 'Sprint away from police on foot.' },
  { id: 'punch-run',  name: 'Punch and run',               hint: 'Punch with fists, then run.' },
  { id: 'push-run',   name: 'Push and run',                hint: 'Push / shove, then run.' },
  { id: 'drive-away', name: 'Get in a car and drive away', hint: 'Enter a car and outrun the chase.' },
  { id: 'hide-store', name: 'Hide in a store',             hint: 'Slip into a shop and stay out of sight.' },
  { id: 'hide-house', name: 'Hide in safehouse / garage',  hint: 'Hide at home until the heat fades.' },
  { id: 'spray-shop', name: 'Spray shop — repaint the car', hint: 'Repaint the car; police lose the trail.' },
];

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
   * @param {string}   [opts.character]       'arslan' (default) | 'sara'
   */
  constructor({ onStarsChanged = null, onBusted = null, character = 'arslan' } = {}) {
    this.wanted = 0;
    this.character = character === 'sara' ? 'sara' : 'arslan';
    this.onStarsChanged = onStarsChanged;
    this.onBusted = onBusted;

    this.hidden = false;          // player is inside a hiding place right now
    this.hiddenTime = 0;          // seconds spent hidden (decays stars)
    this.escapeProgress = 0;      // seconds of clean escape banked toward -1 star
    this._bustedCooldown = 0;
    this._pursuitCooldown = 0;    // seconds before a fresh pursuer may spawn

    // Pursuers. Plain objects with THREE.Vector3 positions so the game
    // can draw them with any low-poly mesh it likes (no mesh owned here).
    this.policeCars = [];         // { position, heading, speed, active }
    this.footPolice = [];         // { position, speed, active }
    // SMOOTHNESS: track the player's velocity so police can aim at where
    // the player is GOING (intercept), not where they were — the chase
    // follows a smooth curve instead of jerking after every turn.
    this._prevPlayerPos = null;
    this._playerVel = new THREE.Vector3();
  }

  setCharacter(name) {
    this.character = name === 'sara' ? 'sara' : 'arslan';
  }

  _escapeSecondsPerStar() {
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
   *     bigJobEscape, character, crouched }
   *   crouched: player is crouched / sneaking — harder to spot, so stars
   *   fade faster (shorter "far away" range, faster escape progress).
   */
  update(dt, playerPos, gameState = {}) {
    if (!playerPos) return;
    if (gameState.character) this.setCharacter(gameState.character);

    // Estimate the player's velocity (for smooth intercept chasing).
    if (this._prevPlayerPos) {
      this._playerVel.set(
        (playerPos.x - this._prevPlayerPos.x) / Math.max(dt, 0.001),
        0,
        (playerPos.z - this._prevPlayerPos.z) / Math.max(dt, 0.001),
      );
      if (this._playerVel.length() > 14) this._playerVel.setLength(14);
    }
    this._prevPlayerPos = playerPos.clone();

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
      const nearest = this._nearestPursuerDistance(playerPos);
      const farAway = nearest === null || nearest > (crouched ? 30 : 55);
      const fastGetaway = inVehicle && speed > 55 && nearest !== null && nearest > 25;
      if (farAway || fastGetaway) {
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

    // The Big Job escape keeps the heat on: stars do not fade while the
    // getaway is still hot (player is being actively chased at close range).
    if (gameState.bigJobEscape && this.wanted < MAX_WANTED) {
      // No extra stars here — addStars() is called by the mission itself —
      // but do not let the chase cool off mid-escape.
      this.escapeProgress = 0;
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

  _placePursuer(pursuer, playerPos) {
    // Appear off-screen behind / beside the player, never on top of them.
    const angle = Math.random() * Math.PI * 2;
    pursuer.position.set(
      playerPos.x + Math.cos(angle) * POLICE_SPAWN_RANGE,
      0,
      playerPos.z + Math.sin(angle) * POLICE_SPAWN_RANGE
    );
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
        this._placePursuer(car, playerPos);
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
        if (this._pursuitCooldown > 0) continue;
        this._placePursuer(cop, playerPos);
      }
      const dist = cop.position.distanceTo(playerPos);

      // Foot police only chase at close range and never chase a car.
      if (isHidden || inVehicle || dist > FOOT_CHASE_RANGE) {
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
  // The pursuer drops out of the chase briefly and must re-spawn.
  _shoveNearestFootPolice() {
    for (const p of this.footPolice) {
      if (!p.active) continue;
      p.active = false; // staggered: drops out of the chase briefly
      p._placed = false;
      break;
    }
  }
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
const KNOCKED_OUT_SECONDS = 12;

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
    this._alerted = false;        // already called the police for this chase
  }

  /** Player stole in front of this guard: chase + call the police. */
  seeSteal() {
    if (this.isDown()) return 'down';
    if (this.state !== 'chase') {
      this.state = 'chase';
      if (!this._alerted) {
        this._alerted = true;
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
    this._noiseBuffer = null;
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
      gain.gain.setTargetAtTime(0.05, this.ctx.currentTime, 0.5);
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
  }
}
