// ============================================================================
// Grand City Chase — VEHICLES module (Worker 3 of 5)
// ----------------------------------------------------------------------------
// Public API (ES module, Three.js r160 via import map 'three'):
//
//   import {
//     createVehicle, CAR_SHOP, createGarage,
//     enterVehicle, exitVehicle, repairVehicle, repaintVehicle,
//     applySteerCurve,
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
//                             //   steerCurved: true if `steer` was already passed
//                             //     through applySteerCurve() (index.html does
//                             //     this); otherwise update() curves it itself.
//           applySteerCurve(rawSteer, speedMs, topSpeedMs) — exported
//                             //   steering curve (dead-zone + graded square +
//                             //     high-speed damping); see the Steering section.
//           setPosition(x, z, rotY),
//           getPosition(),    // → { x, z, rotY }
//           stop(),           // dead stop in place (collision hit): speed/slide/inputs → 0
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
import { makeBlobShadow } from './world.js';
import { CHARACTER_DEFS, faceTexture } from './characters.js';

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

/* ================= Bike rider =================
   HD (owner: "the bike design is wrong — the rider must sit on it
   properly, not float"): a seated human figure — same round head, painted
   face, hair and jacket as the player — built as a child of the bike's
   leanGroup, so it leans into turns WITH the bike. Hidden while the bike
   is parked; enterVehicle() shows it and recolours it to the current
   character (Arslan/Sara), so the rider always matches the player. */

function buildBikeRider(lean) {
  const rider = new THREE.Group();
  rider.visible = false;
  lean.add(rider);
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0d0d12, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.8 });
  const pegMat = new THREE.MeshStandardMaterial({ color: 0x55555e, roughness: 0.4, metalness: 0.8 });
  const faceMat = new THREE.MeshStandardMaterial({ map: null, roughness: 0.7 });
  function riderBox(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    rider.add(m);
    return m;
  }
  // Torso — leaning forward over the tank.
  const torso = riderBox(0.44, 0.52, 0.28, jacketMat, 0, 1.15, -0.32);
  torso.rotation.x = 0.3;
  // Neck — the head sat straight on the torso with a visible gap; a
  // short skin neck joins them, as on the player (characters.js).
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 8), skinMat);
  neck.position.set(0, 1.38, -0.22);
  neck.rotation.x = 0.3;
  neck.castShadow = true;
  rider.add(neck);
  // Head — round sphere + painted face plate + hair cap (same as the
  // player). The face plate is a sphere section centred on +z (forward,
  // toward the handlebars) carrying the character's faceTexture — the
  // rider HAS a face; it is set by applyCharacter() below, recoloured
  // on every enterVehicle(). Head tilts slightly forward with the
  // leaning torso, so the rider looks down the road, not at the sky.
  // ROUND 2 (coordinator fix, Worker E's patch): rider head was r 0.13
  // vs the new player head r 0.12 — resize to exactly match the player.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skinMat);
  head.scale.y = 1.15;
  head.position.set(0, 1.5, -0.14);
  head.rotation.x = 0.12;
  head.castShadow = true;
  rider.add(head);
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.127, 10, 8, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62),
    faceMat);
  facePlate.scale.y = 1.15;
  facePlate.position.set(0, 1.5, -0.14);
  facePlate.rotation.x = 0.12;
  rider.add(facePlate);
  rider.userData.facePlate = facePlate; // harness: face mesh must carry a map
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.30), hairMat);
  hairCap.scale.y = 1.15;
  hairCap.position.set(0, 1.5, -0.14);
  hairCap.rotation.x = 0.12;
  rider.add(hairCap);
  // Ears — small skin spheres, as on the player; without them the head
  // reads as a ball from the side.
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), skinMat);
    ear.position.set(s * 0.12, 1.5, -0.14);
    rider.add(ear);
  }
  // Sara's ponytail (hidden for Arslan).
  const ponytail = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), hairMat);
  ponytail.scale.set(0.7, 1.6, 0.7);
  ponytail.position.set(0, 1.38, -0.28);
  ponytail.visible = false;
  rider.add(ponytail);
  rider.userData.ponytail = ponytail;
  // A limb is a box stretched from joint A to joint B (quaternion aim).
  function limbBetween(ax, ay, az, bx, by, bz, w, mat) {
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), mat);
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(bx - ax, by - ay, bz - az).normalize());
    m.castShadow = true;
    rider.add(m);
    return m;
  }
  for (const s of [-1, 1]) {
    // Arms — bent at the elbow (upper arm shoulder → elbow, forearm
    // elbow → grip), not one straight stick: a straight arm to a grip
    // 1.1 m ahead is what made the rider read as a robot.
    limbBetween(s * 0.24, 1.32, -0.28, s * 0.27, 1.18, 0.28, 0.09, jacketMat); // upper arm
    limbBetween(s * 0.27, 1.18, 0.28, s * 0.29, 0.98, 0.82, 0.08, jacketMat); // forearm: elbow → grip
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), skinMat);
    hand.position.set(s * 0.29, 0.98, 0.82); // hand ON the grip
    rider.add(hand);
    limbBetween(s * 0.14, 0.95, -0.35, s * 0.16, 0.62, 0.02, 0.13, pantsMat); // thigh: hip → knee
    limbBetween(s * 0.16, 0.62, 0.02, s * 0.16, 0.38, -0.18, 0.11, pantsMat); // shin: knee → peg
    riderBox(0.12, 0.08, 0.26, shoeMat, s * 0.16, 0.36, -0.08); // shoe on the peg
    // Footpeg — a real peg under each shoe (the shoes previously floated
    // in mid-air beside the exhaust). Sticks out sideways from the frame.
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), pegMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(s * 0.22, 0.34, -0.08);
    peg.castShadow = true;
    rider.add(peg);
  }
  // Recolour to a character (Arslan/Sara) — called on enterVehicle, so the
  // rider always matches the character the player picked.
  rider.userData.applyCharacter = (name) => {
    const def = CHARACTER_DEFS[name] || CHARACTER_DEFS.arslan;
    jacketMat.color.set(def.jacket);
    pantsMat.color.set(def.pants);
    skinMat.color.set(def.skin);
    hairMat.color.set(def.hair);
    shoeMat.color.set(def.shoes);
    const tex = faceTexture(def);
    if (faceMat.map) faceMat.map.dispose();
    faceMat.map = tex;
    faceMat.needsUpdate = true;
    ponytail.visible = def.name === 'sara';
  };
  rider.userData.applyCharacter('arslan');
  return rider;
}

/* ================= Steering curve (round-2 owner fix, 29 Nov 2026) =====
   Owner problem 4: the bike steered too HEAVY / sensitive — a slight
   press sent it the wrong way. The old update() eased raw steer at rate 7
   with no dead-zone and no curve, and the turn rate grew with speed, so
   full steer at 120 km/h turned at ~124 deg/s (a swerve). The fix:
     (a) dead-zone — |steer| < 0.08 is ignored;
     (b) graded response — sign-preserving square curve, so small inputs
         turn gently and full inputs turn fully;
     (c) speed-sensitive damping — above ~60 km/h the curved input is
         damped (down to x0.35 at the top end);
     (d) slower steer easing at high speed (rate 7 -> ~4);
     (e) low-speed floor — see update(): the old (speed/top) factor made
         full steer at 20 km/h only ~21 deg/s (a 15 m turning circle);
         the factor is floored at 0.25 so parking-lot turns still work;
     (f) a hard cap on turn rate that FALLS with speed (see
         maxTurnRateRad) — the bike can never swerve at speed.
   applySteerCurve() is exported for index.html: the coordinator calls it
   ONCE on the joystick/keyboard input and passes the result with
   steerCurved: true, OR passes raw steer and update() curves it here.
   Curving twice would square the square and kill the steering, so
   update() checks the flag. Either path uses this same curve, so
   keyboard and touch behave identically. */

export const STEER_DEAD_ZONE = 0.08;
export const STEER_HIGH_SPEED_KMH = 60;

/**
 * Grade a raw steering input (-1..1) for the current speed.
 * @param {number} rawSteer — raw joystick/keyboard steer, -1 (left)..1 (right)
 * @param {number} speedMs — current speed in m/s (use vehicle.speed)
 * @param {number} topSpeedMs — top speed in m/s (vehicle.stats.topSpeed / 3.6)
 * @returns {number} curved steer in -1..1
 */
export function applySteerCurve(rawSteer, speedMs, topSpeedMs) {
  const s = THREE.MathUtils.clamp(rawSteer || 0, -1, 1);
  if (Math.abs(s) < STEER_DEAD_ZONE) return 0; // (a) dead-zone
  // (b) graded: remap past the dead-zone, then square (sign-preserving).
  const t = (Math.abs(s) - STEER_DEAD_ZONE) / (1 - STEER_DEAD_ZONE);
  let curved = Math.sign(s) * t * t;
  // (c) speed-sensitive damping above ~60 km/h: x0.70 at 120 km/h,
  // x0.45 at 170 km/h, floored at x0.35.
  const kmh = Math.abs(speedMs || 0) * 3.6;
  if (kmh > STEER_HIGH_SPEED_KMH) {
    const damp = Math.max(0.35, 1 - 0.55 * ((kmh - STEER_HIGH_SPEED_KMH) / 110));
    curved *= damp;
  }
  return curved;
}

// (f) Max turn rate (rad/s) by speed — falls as speed rises, so a hard
// push at 120+ km/h can never swerve the bike. Linear between anchors.
function maxTurnRateRad(speedKmh) {
  const pts = [[0, 1.20], [20, 1.10], [60, 0.90], [120, 0.45], [170, 0.35]];
  if (speedKmh <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (speedKmh <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      return y0 + (y1 - y0) * ((speedKmh - x0) / (x1 - x0));
    }
  }
  return pts[pts.length - 1][1];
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
  // Round-2 detail: silver hub discs + dark side mirrors / door lines.
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });

  function addBox(w, h, d, mat, x, y, z, castShadow = true, rx = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    m.castShadow = castShadow;
    group.add(m);
    return m;
  }

  // Side mirrors (both sides, at the cabin front) + a thin door shut-line
  // down each side — the two details that make a car read as a car from
  // the side instead of a plain box. mirrorX/doorX are the side offsets.
  function addMirrorsDoorLines(mirrorX, mirrorY, mirrorZ, doorX, doorY, doorZ, doorLen) {
    for (const s of [-1, 1]) {
      addBox(0.1, 0.14, 0.2, darkMat, s * mirrorX, mirrorY, mirrorZ, false);
      addBox(0.03, 0.06, doorLen, darkMat, s * doorX, doorY, doorZ, false);
    }
  }

  // HD: wheel-arch bulge — an open half-cylinder shell arching over the
  // wheel (top half only, so the tyre stays visible from the side).
  function addArch(x, z, radius) {
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.08, radius + 0.08, 0.34, 10, 1, true, 0, Math.PI),
      bodyMat
    );
    arch.rotation.z = Math.PI / 2; // cylinder axis -> across the car
    arch.position.set(x, radius, z);
    arch.castShadow = true;
    group.add(arch);
  }

  // HD: sloped hood (front, leaning down toward the nose) + sloped
  // windshield (leaning back up to the cabin roof) — the car stops
  // looking like a shoebox.
  function addHoodAndShield(hoodY, hoodZ, shieldY, shieldZ) {
    addBox(1.7, 0.1, 0.9, bodyMat, 0, hoodY, hoodZ, true, -0.21);
    addBox(1.55, 0.08, 1.0, glassMat, 0, shieldY, shieldZ, true, 0.42);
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
    // Hub disc — open-ended silver cylinder, a CHILD of the tyre so it
    // spins with the wheel; 0.32 long so both faces show past the tyre.
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.32, 8, 1, true), rimMat,
    );
    tyre.add(hub);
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
    addMirrorsDoorLines(1.06, 0.95, 1.7, 1.01, 0.6, 1.7, 1.0); // cab mirrors + door line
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
    addHoodAndShield(0.72, 1.7, 1.12, 0.9);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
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
    addHoodAndShield(0.72, 1.7, 1.12, 0.9);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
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
    addHoodAndShield(0.66, 1.75, 1.0, 0.6);
    addMirrorsDoorLines(1.0, 0.9, 0.6, 0.96, 0.5, -0.35, 1.7);
    addArch(-0.85, 1.45, 0.36); addArch(0.85, 1.45, 0.36);
    addArch(-0.85, -1.45, 0.36); addArch(0.85, -1.45, 0.36);
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.15) };
  }

  if (model === 'bike') {
    // Two-wheeler: both wheels in line, built inside a leanGroup so the
    // bike can lean into turns while riding (see update()).
    // HD (owner: "the bike design is wrong") — a proper motorcycle: two
    // round wheels WITH rims, front fender, bigger rounded fuel tank,
    // exhaust pipe + muffler, mirrors, grips, round headlight, long seat,
    // and a RIDER sitting on it properly (not floating), leaning with it.
    const lean = new THREE.Group();
    group.add(lean);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
    function bikeBox(w, h, d, mat, x, y, z, castShadow = true) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      lean.add(m);
      return m;
    }
    function bikeWheel(z, front) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.36, z);
      const tyre = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.16, 16), darkMat,
      );
      tyre.rotation.z = Math.PI / 2; // cylinder axis → across the bike
      tyre.castShadow = true;
      pivot.add(tyre);
      // Rim disc — a CHILD of the tyre, so it spins with the wheel.
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), rimMat,
      );
      rim.castShadow = true;
      tyre.add(rim);
      lean.add(pivot);
      wheels.push(tyre);
      if (front) frontPivots.push(pivot);
      return pivot;
    }
    bikeWheel(0.85, true);   // front wheel (steers)
    bikeWheel(-0.85, false); // rear wheel
    // Front fender — half-torus arc over the front wheel.
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 6, 12, Math.PI), bodyMat);
    fender.rotation.y = Math.PI / 2;
    fender.position.set(0, 0.36, 0.85);
    fender.castShadow = true;
    lean.add(fender);
    bikeBox(0.14, 0.14, 1.6, bodyMat, 0, 0.62, 0);          // frame
    bikeBox(0.46, 0.3, 0.68, bodyMat, 0, 0.78, 0.15);       // fuel tank (bigger)
    // Rounded tank cap — a cylinder lying along the tank top.
    const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 10), bodyMat);
    tankCap.rotation.x = Math.PI / 2;
    tankCap.position.set(0, 0.92, 0.15);
    tankCap.castShadow = true;
    lean.add(tankCap);
    bikeBox(0.34, 0.09, 0.9, darkMat, 0, 0.82, -0.55);      // seat (longer)
    bikeBox(0.12, 0.5, 0.12, darkMat, 0, 0.68, 0.82);       // front fork
    // Rear fender — half-torus arc over the rear wheel (front fender
    // above uses 6x12 segments; the rear uses 4x8 to stay in budget).
    const rearFender = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 4, 8, Math.PI), bodyMat);
    rearFender.rotation.y = Math.PI / 2;
    rearFender.position.set(0, 0.36, -0.85);
    rearFender.castShadow = true;
    lean.add(rearFender);
    // Rear fender — small sloped tail over the rear wheel.
    const tail = bikeBox(0.3, 0.05, 0.4, bodyMat, 0, 0.62, -0.98);
    tail.rotation.x = 0.3;
    // Handlebar + grips + mirrors.
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 6), darkMat);
    bars.rotation.z = Math.PI / 2;
    bars.position.set(0, 0.98, 0.82);
    lean.add(bars);
    for (const s of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6), darkMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(s * 0.3, 0.98, 0.82);
      lean.add(grip);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), darkMat);
      stalk.position.set(s * 0.3, 1.08, 0.82);
      stalk.rotation.z = s * -0.3;
      lean.add(stalk);
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.03), chromeMat);
      mirror.position.set(s * 0.35, 1.17, 0.82);
      lean.add(mirror);
    }
    // Exhaust pipe (right side) + muffler.
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.22, 0.35, -0.1);
    exhaust.castShadow = true;
    lean.add(exhaust);
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 8), chromeMat);
    muffler.rotation.x = Math.PI / 2;
    muffler.position.set(0.22, 0.35, -0.62);
    muffler.castShadow = true;
    lean.add(muffler);
    // Round headlight (bigger) + tail light.
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
    headlight.position.set(0, 0.78, 1.02);
    lean.add(headlight);
    bikeBox(0.2, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0, 0.72, -1.02, false); // tail light
    // ---- Rider: sits ON the bike, leans with it (child of leanGroup). ----
    const rider = buildBikeRider(lean);
    return { group, wheels, frontPivots, wheelRadius: 0.36, beam: addHeadlightBeam(1.0), leanGroup: lean, rider };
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
  addHoodAndShield(0.68, 1.8, 1.05, 0.85);
  addMirrorsDoorLines(1.0, 0.95, 0.85, 0.96, 0.52, -0.25, 1.7);
  addArch(-0.85, 1.45, 0.36); addArch(0.85, 1.45, 0.36);
  addArch(-0.85, -1.45, 0.36); addArch(0.85, -1.45, 0.36);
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

  // HD: glossy car paint — clearcoat lacquer + sky reflections (only
  // ~12 cars max use MeshPhysicalMaterial; buildings/trees never do).
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: options.color !== undefined ? options.color : def.color,
    roughness: 0.28, metalness: 0.85,
    clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c10, roughness: 0.8,
  });

  const { group, wheels, frontPivots, wheelRadius, beam, leanGroup, rider } =
    buildCarMeshes(model, bodyMat, glassMat, darkMat);
  scene.add(group);

  // HD: blob contact shadow under the car/bike (grounds it off the map).
  const blobSize = model === 'bike' ? [0.5, 1.1]
    : model === 'truck' ? [1.2, 2.8] : [1.1, 2.3];
  group.add(makeBlobShadow(blobSize[0], blobSize[1], 0.9));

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
    bounds, // street bounds this vehicle drives in (exitVehicle clamps here)
    damage: 0,
    drifting: false,
    rider: rider || null, // bike only — the seated rider (hidden when parked)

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

    // D2 (collision, §10.1): bring the vehicle to a dead stop IN PLACE —
    // same speed/input resets as setPosition, WITHOUT moving it. Called
    // by index.html when resolveCollision() reports a hit, so the bike/
    // car stops AT the wall instead of pushing through it.
    stop() {
      speed = 0;
      slide = 0;
      accelS = 0; brakeS = 0; steerS = 0;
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
      // Steering curve (round 2, owner problem 4): dead-zone + graded
      // square curve + high-speed damping, applied ONCE. If the caller
      // already curved the input (index.html via applySteerCurve, with
      // steerCurved: true), use it as-is — curving twice would square
      // the square and kill the steering. Otherwise curve the raw input
      // here, so keyboard and touch behave identically either way.
      const steerTarget = input.steerCurved
        ? THREE.MathUtils.clamp(steerIn, -1, 1)
        : applySteerCurve(steerIn, speed, topSpeedMs);
      // Slower steer easing at high speed: rate 7 at standstill -> ~4
      // at top speed, so there is no sudden swerve.
      const steerEaseRate = 7 - 3 * Math.min(1, Math.abs(speed) / topSpeedMs);
      steerS += (steerTarget - steerS) * easeK(steerEaseRate);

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
        // Speed factor: the old (speed/top) term made low-speed turns
        // nearly useless (full steer at 20 km/h was ~21 deg/s — a 15 m
        // turning circle, no parking-lot manoeuvre). Floor it at 0.25
        // so parking turns still work, rising to 1 at top speed.
        const speedFactor = Math.min(1, 0.25 + 0.75 * Math.abs(speed) / topSpeedMs);
        let turn = -steerS * Math.sign(speed) * speedFactor * turnRate; // rad/s
        // Speed-sensitive cap: above ~60 km/h the max turn rate falls,
        // so the bike/car can never swerve at speed however hard the
        // stick is pushed (full steer at 120 km/h: ~26 deg/s, not ~124).
        const cap = maxTurnRateRad(Math.abs(speed) * 3.6);
        turn = THREE.MathUtils.clamp(turn, -cap, cap);
        group.rotation.y += turn * dt;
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
  // HD: the bike rider appears, coloured as the current character
  // (read from storage — the player may have picked Sara after the bike
  // was built, so recolour on every entry, not at build time).
  if (vehicle.model === 'bike' && vehicle.rider) {
    let name = 'arslan';
    try { name = localStorage.getItem('gcc_character') || 'arslan'; } catch (e) {}
    if (vehicle.rider.userData.applyCharacter) vehicle.rider.userData.applyCharacter(name);
    vehicle.rider.visible = true;
  }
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
  // FIX (city round): clamp to THIS vehicle's bounds, not the old Test 1
  // street bounds (±8 / ±61) — the old clamp teleported the player back
  // to Downtown when exiting anywhere else in the city (index.html worked
  // around it by inlining its own exit; the module helper now matches).
  // Vehicles built before this fix have no .bounds — fall back as before.
  const b = (vehicle.bounds && typeof vehicle.bounds.minX === 'number')
    ? vehicle.bounds : STREET_BOUNDS;
  player.position.x = THREE.MathUtils.clamp(
    player.position.x, b.minX, b.maxX);
  player.position.z = THREE.MathUtils.clamp(
    player.position.z, b.minZ, b.maxZ);
  player.visible = true;
  vehicle.setHeadlights(false);
  // HD: the bike rider gets off with the player (hidden while parked).
  if (vehicle.rider) vehicle.rider.visible = false;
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
