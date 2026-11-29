// ============================================================================
// Grand City Chase — VEHICLES module (Worker 3 of 5)
// ----------------------------------------------------------------------------
// Public API (ES module, Three.js r160 via import map 'three'):
//
//   import {
//     createVehicle, CAR_SHOP, createGarage,
//     enterVehicle, exitVehicle, repairVehicle, repaintVehicle,
//   } from './modules/vehicles.js';
//
//   createVehicle(scene, { model, color, bounds })
//       model: 'sports' | 'sedan' | 'taxi' | 'coupe' | 'truck'
//       color: hex number / CSS string (optional — each model has a default)
//       bounds: { minX, maxX, minZ, maxZ } (optional — defaults to the
//               Test 1 street bounds, x ±8, z ±61)
//       → vehicle object:
//         {
//           group,            // THREE.Group added to the scene
//           model,            // model id string
//           name,             // display name, e.g. 'Red Sports Car'
//           stats,            // { topSpeed (km/h), accel (m/s²), handling 0-1, price }
//           speedKmh,         // getter — current speed in km/h (always >= 0)
//           speed,            // getter — current speed in m/s (negative = reversing)
//           damage,           // 0 (pristine) … 100 (wrecked); slows the car as it rises
//           drifting,         // true while the handbrake slide is active
//           update(dt, input) // input: { accel, brake, steer, handbrake }
//                             //   accel/brake: 0..1 or boolean; steer: -1 (left)…1 (right)
//                             //   handbrake: boolean — hold to drift (rear slides)
//           setPosition(x, z, rotY),
//           getPosition(),    // → { x, z, rotY }
//           setHeadlights(on),
//           repair(),         // clears damage, returns the repair cost that applied
//           repaint(color),   // changes the body colour, returns the new hex colour
//           applyDamage(amount), // adds damage (0…100), returns new damage
//           remove(),         // removes the car from the scene
//         }
//
//   CAR_SHOP — [ { id, name, model, price, topSpeed, accel, handling } ]
//       Prices (coins): sedan 0 (owned at start), taxi 400, sports 600,
//       coupe 800 ("Faster Car" in the v1 plan), truck 1200.
//
//   buyCar(id, coins, ownedIds = [])
//       Pure data logic, no DOM. → { ok, coins, car } on success;
//       { ok: false, error: 'unknown-car' | 'already-owned' |
//         'not-enough-coins', coins, price? } on failure.
//
//   createGarage() → { repairCost(vehicle), repaintCost(),
//                      repair(vehicle, coins), repaint(vehicle, color, coins) }
//       repairCost: ceil(damage × REPAIR_COST_PER_DAMAGE) coins.
//       repaintCost: flat REPAINT_COST coins (spray shop).
//       repair / repaint: coin-checked versions — they deduct the cost from
//       `coins` and return { ok, cost, coins } (or { ok: false, error, ... }).
//
//   repairVehicle(vehicle, coins) / repaintVehicle(vehicle, color, coins)
//       Top-level aliases for createGarage().repair / .repaint.
//
//   enterVehicle(player, vehicle) — hides the player, turns the headlights
//       on, remembers the driver. Returns the vehicle, or null if the player
//       is too far away (> 4.2 m, the Test 1 "near car" distance).
//   exitVehicle() — puts the remembered player back on the driver side
//       (-2.2 m, as in Test 1), headlights off. Returns the player, or null
//       if nobody is driving.
//   isDriving() / getActiveVehicle() — driving state helpers.
//
// Rules honoured: single-player only, no sign-in, no copied content
// (all original models/names), no killing/blood, landscape 16:9,
// keyboard + mobile touch via the shared `input` object.
// ============================================================================

import * as THREE from 'three';

/* ================= Constants (match Test 1 street) ================= */

// Test 1 street bounds: road x in [-5, 5], sidewalks to ±8, street z ±62.
export const STREET_BOUNDS = { minX: -8, maxX: 8, minZ: -61, maxZ: 61 };

// Test 1 "near car" distance for the E-key / ENTER button.
export const ENTER_DISTANCE = 4.2;

// Garage / spray-shop pricing (coins).
export const REPAIR_COST_PER_DAMAGE = 2; // coins per damage point (max 200)
export const REPAINT_COST = 150;         // flat spray-shop repaint price

/* ================= Model stats =================
   topSpeed in km/h, accel in m/s², handling 0…1 (higher = sharper turn).
   The v1 plan lists "Faster Car 800" — that is the coupe, the fastest car. */

export const VEHICLE_STATS = {
  sedan: {
    name: 'City Sedan', model: 'sedan',
    color: 0x2f6fd0, // blue
    topSpeed: 130, accel: 9, handling: 0.55, price: 0,
  },
  taxi: {
    name: 'City Taxi', model: 'taxi',
    color: 0xffc400, // yellow
    topSpeed: 150, accel: 11, handling: 0.6, price: 400,
  },
  sports: {
    name: 'Red Sports Car', model: 'sports',
    color: 0xc40000, // Test 1 red
    topSpeed: 190, accel: 16, handling: 0.85, price: 600,
  },
  coupe: {
    name: 'Street Coupe', model: 'coupe',
    color: 0xff7a00, // orange — the "Faster Car" (800 coins) from the plan
    topSpeed: 220, accel: 19, handling: 0.9, price: 800,
  },
  truck: {
    name: 'Cargo Truck', model: 'truck',
    color: 0x2e8b57, // green
    topSpeed: 115, accel: 7, handling: 0.4, price: 1200,
  },
  bike: {
    name: 'City Bike', model: 'bike',
    color: 0x1a1a1a, // black
    topSpeed: 170, accel: 22, handling: 0.95, price: 0, // free — parked at the start
  },
};

/* ================= Car shop ================= */

export const CAR_SHOP = Object.values(VEHICLE_STATS).map((s) => ({
  id: s.model,
  name: s.name,
  model: s.model,
  price: s.price,
  topSpeed: s.topSpeed,
  accel: s.accel,
  handling: s.handling,
}));

/**
 * Buy a car with coins. Pure data logic — no DOM, no scene changes.
 * @param {string} id — shop id ('sedan' | 'taxi' | 'sports' | 'coupe' | 'truck')
 * @param {number} coins — coins the player currently has
 * @param {string[]} [ownedIds=[]] — ids the player already owns
 * @returns {{ok:true, coins:number, car:Object} |
 *           {ok:false, error:string, coins:number, price?:number}}
 */
export function buyCar(id, coins, ownedIds = []) {
  const entry = CAR_SHOP.find((c) => c.id === id);
  if (!entry) return { ok: false, error: 'unknown-car', coins };
  if (ownedIds.includes(id)) {
    return { ok: false, error: 'already-owned', coins, price: entry.price };
  }
  if (coins < entry.price) {
    return { ok: false, error: 'not-enough-coins', coins, price: entry.price };
  }
  return { ok: true, coins: coins - entry.price, car: { ...entry } };
}

/* ================= Garage / spray shop ================= */

/**
 * Pure coin helpers for the garage (repair) and spray shop (repaint).
 * @returns {{ repairCost(vehicle):number, repaintCost():number,
 *            repair(vehicle, coins):Object, repaint(vehicle, color, coins):Object }}
 */
export function createGarage() {
  return {
    // Coins to fully repair this vehicle (0 when undamaged).
    repairCost(vehicle) {
      if (!vehicle || typeof vehicle.damage !== 'number') return 0;
      return Math.ceil(Math.max(0, vehicle.damage) * REPAIR_COST_PER_DAMAGE);
    },
    // Flat spray-shop price, whatever the colour.
    repaintCost() {
      return REPAINT_COST;
    },
    // Repair if the player can pay; deducts the cost from `coins`.
    repair(vehicle, coins) {
      const cost = this.repairCost(vehicle);
      if (cost <= 0) return { ok: true, cost: 0, coins };
      if (coins < cost) return { ok: false, error: 'not-enough-coins', cost, coins };
      vehicle.repair();
      return { ok: true, cost, coins: coins - cost };
    },
    // Repaint if the player can pay; deducts the cost from `coins`.
    repaint(vehicle, color, coins) {
      const cost = REPAINT_COST;
      if (coins < cost) return { ok: false, error: 'not-enough-coins', cost, coins };
      const hex = vehicle.repaint(color);
      return { ok: true, cost, coins: coins - cost, color: hex };
    },
  };
}

// Top-level coin-checked helpers (same behaviour as createGarage()).
export function repairVehicle(vehicle, coins) {
  return createGarage().repair(vehicle, coins);
}
export function repaintVehicle(vehicle, color, coins) {
  return createGarage().repaint(vehicle, color, coins);
}

/* ================= Low-poly car builder =================
   Proportions follow the Test 1 red sports car exactly:
   body 1.9 × 0.55 × 4.4, cabin on top, wheels r=0.36 at x ±0.85, z ±1.45.
   Front wheels sit in steer pivots so they visibly turn; every wheel spins. */

function buildCarMeshes(model, bodyMat, glassMat, darkMat) {
  const group = new THREE.Group();
  const frontPivots = [];
  const wheels = [];
  let wheelRadius = 0.36;

  function addBox(w, h, d, mat, x, y, z, castShadow = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    group.add(m);
    return m;
  }

  function addWheel(x, z, radius, front) {
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.3, 14), darkMat,
    );
    tyre.rotation.z = Math.PI / 2; // cylinder axis → across the car (Test 1 style)
    tyre.castShadow = true;
    pivot.add(tyre);
    group.add(pivot);
    wheels.push(tyre);
    if (front) frontPivots.push(pivot);
    return pivot;
  }

  function addLights(frontZ, rearZ, y = 0.52) {
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    for (const s of [-1, 1]) {
      addBox(0.42, 0.14, 0.06, headMat, s * 0.6, y, frontZ, false);
      addBox(0.42, 0.12, 0.06, tailMat, s * 0.6, y + 0.03, rearZ, false);
    }
  }

  function addHeadlightBeam(frontZ) {
    // Off by default (intensity 0); switched on when the player drives.
    const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
    beam.position.set(0, 0.6, frontZ);
    beam.target.position.set(0, 0, frontZ + 12);
    group.add(beam);
    group.add(beam.target);
    return beam;
  }

  if (model === 'truck') {
    // Long cargo truck: cab up front, open bed behind. Bigger wheels.
    wheelRadius = 0.44;
    addBox(2.0, 0.7, 1.6, bodyMat, 0, 0.62, 1.7);            // cab
    addBox(1.7, 0.55, 1.3, glassMat, 0, 1.15, 1.7);          // cab windshield band
    addBox(2.0, 0.55, 3.2, bodyMat, 0, 0.55, -0.9);          // cargo bed floor
    addBox(2.0, 0.5, 0.12, bodyMat, 0, 0.85, -2.45);         // tailgate
    addBox(0.12, 0.5, 3.2, bodyMat, -0.95, 0.85, -0.9);      // bed side L
    addBox(0.12, 0.5, 3.2, bodyMat, 0.95, 0.85, -0.9);       // bed side R
    addWheel(-0.9, 1.7, wheelRadius, true);
    addWheel(0.9, 1.7, wheelRadius, true);
    addWheel(-0.9, -1.6, wheelRadius, false);
    addWheel(0.9, -1.6, wheelRadius, false);
    addLights(2.52, -2.52, 0.6);
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.5) };
  }

  if (model === 'taxi') {
    // Sedan shape + roof TAXI sign.
    addBox(1.85, 0.6, 4.2, bodyMat, 0, 0.52, 0);
    addBox(1.6, 0.55, 2.2, glassMat, 0, 1.05, -0.2);
    addBox(0.9, 0.22, 0.4, new THREE.MeshBasicMaterial({ color: 0xffe95e }),
      0, 1.42, -0.2, false); // lit TAXI sign
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'sedan') {
    addBox(1.85, 0.6, 4.2, bodyMat, 0, 0.52, 0);
    addBox(1.6, 0.55, 2.2, glassMat, 0, 1.05, -0.2);
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'coupe') {
    // Sleek low coupe: lower body, swept cabin, spoiler.
    addBox(1.9, 0.5, 4.3, bodyMat, 0, 0.48, 0);
    addBox(1.5, 0.42, 1.8, glassMat, 0, 0.9, -0.35);
    addBox(1.8, 0.07, 0.4, darkMat, 0, 0.88, -2.1, false); // spoiler
    addWheel(-0.85, 1.45, 0.36, true);
    addWheel(0.85, 1.45, 0.36, true);
    addWheel(-0.85, -1.45, 0.36, false);
    addWheel(0.85, -1.45, 0.36, false);
    addLights(2.17, -2.17, 0.5);
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.15) };
  }

  if (model === 'bike') {
    // Two-wheeler: both wheels in line, built inside a leanGroup so the
    // bike can lean into turns while riding (see update()).
    const lean = new THREE.Group();
    group.add(lean);
    function bikeBox(w, h, d, mat, x, y, z, castShadow = true) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      lean.add(m);
      return m;
    }
    function bikeWheel(z, front) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.34, z);
      const tyre = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.14, 14), darkMat,
      );
      tyre.rotation.z = Math.PI / 2; // cylinder axis → across the bike
      tyre.castShadow = true;
      pivot.add(tyre);
      lean.add(pivot);
      wheels.push(tyre);
      if (front) frontPivots.push(pivot);
      return pivot;
    }
    bikeWheel(0.85, true);   // front wheel (steers)
    bikeWheel(-0.85, false); // rear wheel
    bikeBox(0.14, 0.14, 1.6, bodyMat, 0, 0.62, 0);          // frame
    bikeBox(0.36, 0.24, 0.55, bodyMat, 0, 0.78, 0.15);      // fuel tank
    bikeBox(0.3, 0.1, 0.6, darkMat, 0, 0.8, -0.45);         // seat
    bikeBox(0.1, 0.5, 0.1, darkMat, 0, 0.68, 0.82);         // front fork
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 6), darkMat);
    bars.rotation.z = Math.PI / 2;
    bars.position.set(0, 0.98, 0.82);
    lean.add(bars);
    bikeBox(0.2, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xfff6c8 }), 0, 0.72, 1.02, false); // headlight
    bikeBox(0.2, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0, 0.72, -1.02, false); // tail light
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(1.0), leanGroup: lean };
  }

  // 'sports' — the Test 1 red sports car, rebuilt 1:1.
  addBox(1.9, 0.55, 4.4, bodyMat, 0, 0.5, 0);
  addBox(1.7, 0.32, 0.7, bodyMat, 0, 0.42, 2.35); // nose
  addBox(1.6, 0.5, 2.1, glassMat, 0, 0.98, -0.25); // glass cabin
  addBox(1.8, 0.07, 0.4, darkMat, 0, 0.95, -2.15, false); // spoiler
  addWheel(-0.85, 1.45, 0.36, true);
  addWheel(0.85, 1.45, 0.36, true);
  addWheel(-0.85, -1.45, 0.36, false);
  addWheel(0.85, -1.45, 0.36, false);
  addLights(2.72, -2.22, 0.52);
  return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.6) };
}

/* ================= Vehicle factory ================= */

/**
 * Create a drivable vehicle and add it to the scene.
 * @param {THREE.Scene} scene
 * @param {Object} [options]
 * @param {string} [options.model='sedan']
 * @param {number|string} [options.color] — overrides the model's default colour
 * @param {Object} [options.bounds] — { minX, maxX, minZ, maxZ } street bounds
 * @returns {Object} vehicle (see the API block at the top of this file)
 */
export function createVehicle(scene, options = {}) {
  const def = VEHICLE_STATS[options.model] || VEHICLE_STATS.sedan;
  const model = def.model;
  const bounds = { ...STREET_BOUNDS, ...(options.bounds || {}) };

  const bodyMat = new THREE.MeshStandardMaterial({
    color: options.color !== undefined ? options.color : def.color,
    roughness: 0.25, metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.1, metalness: 0.8,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c10, roughness: 0.8,
  });

  const { group, wheels, frontPivots, wheelRadius, beam, leanGroup } =
    buildCarMeshes(model, bodyMat, glassMat, darkMat);
  scene.add(group);

  // --- Driving state (speed in m/s; forward = +sin/+cos of rotY, as in Test 1) ---
  let speed = 0;          // m/s, negative = reversing
  let slide = 0;          // lateral slide velocity while handbrake drifting (m/s)
  let drifting = false;
  // SMOOTHNESS (video feel: no jerky starts/stops, no snapping steering):
  // inputs are eased toward their targets every frame, so a key/button
  // press ramps the car up instead of kicking it.
  let accelS = 0, brakeS = 0, steerS = 0; // smoothed accel / brake / steer (-1..1)

  const stats = {
    topSpeed: def.topSpeed, accel: def.accel,
    handling: def.handling, price: def.price,
  };
  const topSpeedMs = def.topSpeed / 3.6;
  const reverseMaxMs = Math.min(8, topSpeedMs * 0.3); // reverse caps ~29 km/h

  const vehicle = {
    group,
    model,
    name: def.name,
    stats,
    damage: 0,
    drifting: false,

    get speed() { return speed; },
    get speedKmh() { return Math.abs(speed) * 3.6; },

    setPosition(x, z, rotY = 0) {
      group.position.set(x, 0, z);
      group.rotation.y = rotY;
      speed = 0;
      slide = 0;
      accelS = 0; brakeS = 0; steerS = 0; // smoothed inputs reset too
      drifting = false;
      vehicle.drifting = false;
      if (leanGroup) leanGroup.rotation.z = 0; // bike stands upright again
    },

    getPosition() {
      return { x: group.position.x, z: group.position.z, rotY: group.rotation.y };
    },

    setHeadlights(on) {
      beam.intensity = on ? 60 : 0; // same brightness as Test 1
    },

    applyDamage(amount) {
      vehicle.damage = THREE.MathUtils.clamp(vehicle.damage + amount, 0, 100);
      return vehicle.damage;
    },

    // Clears damage; returns the repair cost that applied (0 if undamaged).
    repair() {
      const cost = Math.ceil(vehicle.damage * REPAIR_COST_PER_DAMAGE);
      vehicle.damage = 0;
      return cost;
    },

    // Changes the body colour; returns the new hex colour.
    repaint(color) {
      bodyMat.color.set(color);
      return `#${bodyMat.color.getHexString()}`;
    },

    remove() {
      scene.remove(group);
    },

    /**
     * Drive the car one frame.
     * @param {number} dt — seconds since last frame (clamp upstream if needed)
     * @param {Object} [input] — { accel, brake, steer, handbrake }
     *   accel / brake: 0…1 (or true/false). steer: -1 (left) … 1 (right).
     *   handbrake: true while held — rear slides, steering sharpens, speed bleeds.
     */
    update(dt, input = {}) {
      if (dt <= 0) return;
      const accelIn = typeof input.accel === 'number' ? input.accel : (input.accel ? 1 : 0);
      const brakeIn = typeof input.brake === 'number' ? input.brake : (input.brake ? 1 : 0);
      const steerIn = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
      const handbrake = !!input.handbrake;

      // Damage saps performance: at 100 damage the car tops out at half speed.
      const perf = 1 - vehicle.damage / 200;
      const top = topSpeedMs * perf;

      // --- Smoothed inputs: ease toward the raw inputs (no snap) ---
      const easeK = (rate) => 1 - Math.exp(-rate * dt);
      accelS += (accelIn - accelS) * easeK(5);
      brakeS += (brakeIn - brakeS) * easeK(6);
      steerS += (steerIn - steerS) * easeK(7);

      // --- Accelerate / brake / reverse (smooth curves) ---
      // Acceleration tapers near top speed: strong pull-off, gentle at the
      // top — like the video, the car gathers speed instead of jumping.
      if (accelS > 0.01) {
        const taper = 1 - 0.65 * Math.max(0, speed / top);
        speed += def.accel * accelS * Math.max(0.35, taper) * dt;
      }
      if (brakeS > 0.01) {
        if (speed > 0.5) {
          // Progressive braking: full force at speed, gentler as the car
          // crawls to a stop (no abrupt halt jerk).
          speed -= 24 * brakeS * Math.min(1, speed / 6 + 0.35) * dt;
        } else speed -= def.accel * 0.6 * brakeS * dt;      // reversing
      }
      if (accelS < 0.05 && brakeS < 0.05) {
        // Rolling drag, as in Test 1.
        speed -= Math.sign(speed) * 6 * dt;
        if (Math.abs(speed) < 0.15) speed = 0;
      }
      if (handbrake && Math.abs(speed) > 0.5) speed -= Math.sign(speed) * 8 * dt;
      speed = THREE.MathUtils.clamp(speed, -reverseMaxMs, top);

      // --- Steering (eased: no snapping; sharper + slide while handbraking) ---
      drifting = handbrake && Math.abs(speed) > 5;
      vehicle.drifting = drifting;
      const turnBoost = drifting ? 1.9 : 1;
      const turnRate = 2.6 * (0.7 + def.handling * 0.5) * turnBoost;
      if (Math.abs(speed) > 0.3) {
        group.rotation.y += -steerS * (speed / topSpeedMs) * dt * turnRate;
      }
      // Handbrake drift: rear slides sideways in a controlled way — the
      // slide is capped by speed so the car never spins out, and it grips
      // back quickly once the handbrake is released.
      if (drifting) slide += steerS * speed * dt * 0.32;
      slide *= Math.exp(-3.0 * dt);
      const slideCap = Math.min(6, Math.abs(speed) * 0.35 + 1);
      slide = THREE.MathUtils.clamp(slide, -slideCap, slideCap);

      // --- Move: forward along the heading + sideways slide ---
      const sin = Math.sin(group.rotation.y);
      const cos = Math.cos(group.rotation.y);
      group.position.x += (sin * speed + cos * slide) * dt;
      group.position.z += (cos * speed - sin * slide) * dt;

      // --- Street bounds: soft bounce, hard hits cause damage ---
      const hitX = group.position.x < bounds.minX || group.position.x > bounds.maxX;
      const hitZ = group.position.z < bounds.minZ || group.position.z > bounds.maxZ;
      if (hitX || hitZ) {
        const impact = Math.abs(speed);
        if (impact > 6) vehicle.applyDamage((impact - 6) * 3); // hard hit dents the car
        group.position.x = THREE.MathUtils.clamp(group.position.x, bounds.minX, bounds.maxX);
        group.position.z = THREE.MathUtils.clamp(group.position.z, bounds.minZ, bounds.maxZ);
        speed *= 0.4; // same soft bounce as Test 1
        slide *= 0.4;
      }

      // --- Wheels: spin with road speed, front wheels visibly steer (eased) ---
      const spin = (speed * dt) / wheelRadius;
      for (const w of wheels) w.rotation.x += spin;
      const steerAngle = -steerS * 0.38;
      for (const p of frontPivots) p.rotation.y = steerAngle;

      // --- Two-wheelers lean into turns (bike only; leanGroup is undefined
      // for cars). Leans more the faster the bike goes, eased — no snap. ---
      if (leanGroup) {
        const leanTarget = steerS * Math.min(1, Math.abs(speed) / 15) * 0.35;
        leanGroup.rotation.z += (leanTarget - leanGroup.rotation.z) * (1 - Math.exp(-8 * dt));
      }
    },
  };

  return vehicle;
}

/* ================= Enter / exit vehicle =================
   Compatible with the Test 1 E-key flow: the player walks up to the car
   (within ENTER_DISTANCE), presses E / taps ENTER, and drives; E / EXIT
   puts them back on the driver side. Only one driver at a time. */

let activeVehicle = null;
let activePlayer = null;

/**
 * Put the player in the driver's seat.
 * @param {Object} player — the on-foot character (a THREE.Group with
 *   .position and .visible, e.g. Arslan)
 * @param {Object} vehicle — a vehicle from createVehicle()
 * @returns {Object|null} the vehicle on success, null if too far away
 */
export function enterVehicle(player, vehicle) {
  if (!player || !vehicle || !vehicle.group) return null;
  if (player.position && vehicle.group.position) {
    if (player.position.distanceTo(vehicle.group.position) > ENTER_DISTANCE) {
      return null;
    }
  }
  activeVehicle = vehicle;
  activePlayer = player;
  player.visible = false;
  vehicle.setHeadlights(true);
  return vehicle;
}

/**
 * Step the driver out on the driver side (-2.2 m, as in Test 1).
 * @returns {Object|null} the player on success, null if nobody is driving
 */
export function exitVehicle() {
  if (!activeVehicle || !activePlayer) return null;
  const vehicle = activeVehicle;
  const player = activePlayer;
  activeVehicle = null;
  activePlayer = null;

  const off = new THREE.Vector3(-2.2, 0, 0)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.group.rotation.y);
  player.position.copy(vehicle.group.position).add(off);
  player.position.x = THREE.MathUtils.clamp(
    player.position.x, STREET_BOUNDS.minX, STREET_BOUNDS.maxX);
  player.position.z = THREE.MathUtils.clamp(
    player.position.z, STREET_BOUNDS.minZ, STREET_BOUNDS.maxZ);
  player.visible = true;
  vehicle.setHeadlights(false);
  return player;
}

/** True while a player is driving a vehicle. */
export function isDriving() {
  return activeVehicle !== null;
}

/** The vehicle currently being driven, or null. */
export function getActiveVehicle() {
  return activeVehicle;
}
