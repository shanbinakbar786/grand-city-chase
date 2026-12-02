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
//       model: 'sports' | 'sedan' | 'taxi' | 'coupe' | 'truck' | 'bike'
//              | 'bus' | 'rickshaw'  (8 vehicles from round 8)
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
//       coupe 800 ("Faster Car" in the v1 plan), truck 1200, bike 0 (free),
//       bus 0 (free — public bus at its stop), rickshaw 0 (free — Bazaar).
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
//   ROUND 8: BUS_STOP + RICKSHAW_SPOT — the fixed spawn points
//       ({ x, z, rotY }, both facing west) for the free City Bus and the
//       free City Rickshaw; the coordinator spawns them there in index.html.
//       Spots were verified clear of the real world colliders (see the
//       comment above the constants); the brief's first choices were both
//       occupied (tree trunk / bazaar building face).
//
//   ROUND 5 (Worker E): setPedestrians(npcs) — override the NPC list the
//       driven vehicle steps aside for (default: the live registry from
//       city-people.js). When the driven vehicle comes within 2.6 m of
//       an NPC, the NPC steps 1.6 m sideways (stepAside) — nobody hurt,
//       no damage, player never stuck. No index.html change needed.
//
// Rules honoured: single-player only, no sign-in, no copied content
// (all original models/names), no killing/blood, landscape 16:9,
// keyboard + mobile touch via the shared `input` object.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeBlobShadow } from './world.js';
import { CHARACTER_DEFS, faceTexture } from './characters.js';
import { stepAside, getLiveNPCs } from './city-people.js';
// ROUND 10: the bike rider is the real skinned character — clone it
// from the preloaded GLBs (skinned.js) and play its seated clip
// (mixamo.js). Neither module imports vehicles.js (no cycle:
// city-people.js already imports both).
import { cloneCharacter, tintMaterials } from './skinned.js';
import { SkinnedClipPlayer } from './mixamo.js';

/* ================= ROUND 5 (Worker E) — PEDESTRIAN STEP-ASIDE ============
   The player vehicle NEVER runs a pedestrian over: when the driven
   vehicle comes within STEP_ASIDE_TRIGGER (2.6 m) of an NPC, the NPC
   steps 1.6 m sideways (stepAside() in city-people.js) — nobody is
   hurt, no damage, no knockdown, and the player is never stuck on an
   NPC. The NPC list comes from the live registry in city-people.js
   (buildPeople() registers it); setPedestrians() overrides it per
   module (harness / coordinator use). Only the DRIVEN vehicle calls
   update(), so only it triggers step-asides. On-foot NPC collision
   is unchanged (world.checkNPCCollision, round 3) — this file does
   not touch it. No index.html change is needed: index.html already
   calls activeCar.update(dt, input) every frame. */
export const STEP_ASIDE_TRIGGER = 2.6;
let pedestrianOverride = null;
export function setPedestrians(list) {
  pedestrianOverride = Array.isArray(list) ? list : null;
}
function checkPedestrians(vehicleGroup) {
  const list = pedestrianOverride || getLiveNPCs() || [];
  if (!list.length) return;
  const vx = vehicleGroup.position.x, vz = vehicleGroup.position.z;
  for (const npc of list) {
    if (!npc || !npc.group || !npc.group.position) continue;
    // Already stepping aside (holds for STEP_ASIDE_FRAMES): do not
    // re-trigger, or the NPC would hop sideways every frame.
    if (typeof npc._stepAsideFrames === 'number' && npc._stepAsideFrames > 0) continue;
    const dx = npc.group.position.x - vx;
    const dz = npc.group.position.z - vz;
    const d = Math.hypot(dx, dz);
    if (d >= STEP_ASIDE_TRIGGER) continue;
    // Away from the vehicle; dead-centre (d ~ 0) steps to the
    // vehicle's right, so the direction is still defined.
    const away = d > 1e-6
      ? { x: dx / d, z: dz / d }
      : { x: -Math.cos(vehicleGroup.rotation.y), z: Math.sin(vehicleGroup.rotation.y) };
    stepAside(npc, away);
  }
}

/* ================= Constants (match Test 1 street) ================= */

// Test 1 street bounds: road x in [-5, 5], sidewalks to ±8, street z ±62.
export const STREET_BOUNDS = { minX: -8, maxX: 8, minZ: -61, maxZ: 61 };

// Test 1 "near car" distance for the E-key / ENTER button.
export const ENTER_DISTANCE = 4.2;

/* ================= ROUND 8 — fixed spawn spots (verified clear) ========
   BUS_STOP / RICKSHAW_SPOT are the coordinator's spawn points (index.html
   creates the vehicles; this file only builds them). Both face west
   (rotY -PI/2) — nose to the kerb, like the other south-shoulder parked
   cars on the EW avenue. Verified 1 Dec 2026 against the real world
   colliders (createWorld, 555 colliders — see harness probe-spots.mjs):
   - the brief's bus bay (60, 8) sits ON a street-tree trunk
     (59.6..60.4, 7.8..8.6), and its (70, 8) fallback sits on a lamp
     pole (69.75..70.25, 7.95..8.45) + the parked car (70, 10). The
     nearest clear bay on the same kerb is (50, 8): 1 m clear of the
     parked car (42, 10) and 4.6 m clear of the tree at x = 60.
   - the brief's rickshaw bay (-110, 10) sits against the bazaar
     building face (z = 10.0, x -115.5..-104.5); its (-100, 10)
     fallback is clear. */
export const BUS_STOP = { x: 50, z: 8, rotY: -Math.PI / 2 };
export const RICKSHAW_SPOT = { x: -100, z: 10, rotY: -Math.PI / 2 };

// Garage / spray-shop pricing (coins).
export const REPAIR_COST_PER_DAMAGE = 2; // coins per damage point (max 200)
export const REPAINT_COST = 150;         // flat spray-shop repaint price

/* ================= Round-4 (Worker C) plate + spoke textures ============
   Own plate texts ("GCC 101" …) — never a copied or real plate. Both
   textures are painted on canvas once and cached; the headless harness
   canvas stub no-ops the 2D calls, so this stays safe headless. */
const _plateTexCache = new Map();
function plateTexture(text) {
  let t = _plateTexCache.get(text);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 128, 32);
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 28);
  g.fillStyle = '#111111'; g.font = 'bold 20px Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 17);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _plateTexCache.set(text, t);
  return t;
}

/* ROUND 8 — destination/name signs ("CITY BUS", "RICKSHAW"): dark LED-style
   board, amber text, painted on canvas once and cached (same pattern as
   plateTexture above). Our own texts, never a copied sign. */
const _signTexCache = new Map();
function signTexture(text) {
  let t = _signTexCache.get(text);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#101010'; g.fillRect(0, 0, 256, 64);
  g.strokeStyle = '#ffb400'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
  g.fillStyle = '#ffb400'; g.font = 'bold 36px Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  _signTexCache.set(text, t);
  return t;
}

let _spokeTex = null;
function spokeTexture() {
  if (_spokeTex) return _spokeTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#c8c8d0'; g.lineWidth = 5; g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.beginPath(); g.moveTo(32, 32);
    g.lineTo(32 + Math.cos(a) * 29, 32 + Math.sin(a) * 29); g.stroke();
  }
  g.fillStyle = '#9a9aa2';
  g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();
  _spokeTex = new THREE.CanvasTexture(c);
  _spokeTex.colorSpace = THREE.SRGBColorSpace;
  return _spokeTex;
}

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
  bus: {
    name: 'City Bus', model: 'bus',
    color: 0x1e5fd6, // city blue
    topSpeed: 70, accel: 4.5, handling: 0.3, price: 0, // free — public bus at its stop
  },
  rickshaw: {
    name: 'City Rickshaw', model: 'rickshaw',
    color: 0xf7b500, // yellow
    topSpeed: 50, accel: 8, handling: 0.85, price: 0, // free — parked at the Bazaar
  },
};

/* ================= Manual gears (ROUND 9, Worker W) =================
   INPUT CONTRACT (for the touch-UI worker + any caller of
   vehicle.update):
     input.gear — integer, or ABSENT for the old automatic behaviour
       (full top speed, normal acceleration):
         1..N  = manual gear N (see VEHICLE_GEARS below);
         -1    = REVERSE gear (GAS drives backward, BRAKE drives
                 forward, both capped at reverse speed);
         0, out-of-range, NaN, or a non-number = ABSENT (auto).
     vehicle.gear — the gear in effect on the last update() call
       (0 = auto, -1 = reverse). vehicle.gearCount — how many
       forward gears this model has.
   EFFECT per gear: top speed = model top × tops[g-1]; acceleration
   = model accel × accels[g-1]. Low gears pull away harder but cap
   out low (1st gear bus ≈ 17.5 km/h); top gear = the model's normal
   top speed. Shifting down while faster than the new gear's top
   cuts speed to that top at once (engine braking). Reverse is NOT
   gear-limited (reverseMaxMs unchanged). The bus has 5 gears (the
   gear panel shows 1..5 + R); every other model has 5. Gears never
   change the steering, the brakes, or the collision behaviour. */
export const VEHICLE_GEARS = {
  // ROUND 9 (W): bus 5 gears to match the gear panel (1..5 + R);
  // ratios equal the default table — a city bus shifts like the cars.
  bus: { count: 5, tops: [0.25, 0.45, 0.65, 0.85, 1.0], accels: [1.8, 1.4, 1.2, 1.1, 1.0] },
  default: { count: 5, tops: [0.25, 0.45, 0.65, 0.85, 1.0], accels: [1.8, 1.4, 1.2, 1.1, 1.0] },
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
 * @param {string} id — shop id ('sedan' | 'taxi' | 'sports' | 'coupe' |
 *   'truck' | 'bike' | 'bus' | 'rickshaw')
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

/* ================= Bike rider (ROUND 10) =================
   The old rider was a deliberate BOX mannequin (slab torso, beam arms,
   ball head with a painted face) — the owner saw it live and it reads
   as a robot, not the player. Round 10 replaces it with the REAL
   skinned character: cloneCharacter() of the player's actual GLB
   (Arslan / Sara / Danish / Ayesha — same model, face, hair and
   outfit as the on-foot player), seated on the bike as a child of the
   leanGroup so it leans into turns WITH the bike, playing the Mixamo
   seated clip (drive.glb, 'Driving — hands forward'; sit.glb as the
   alternate pose, switchable via rider.userData.setPose('sit')).
   Hidden while parked; enterVehicle() shows it via showRider() (which
   rebuilds the clone when the selected character changed), and EVERY
   exit path hides it again — module exitVehicle(), the inline exit in
   index.html tryToggleVehicle(), handleBusted() and enterPlay() — so
   no dummy is ever left sitting on a parked bike.
   The clips load with hipsMode 'drop' (like the player's drive clip):
   the game owns the seat height, so a clip Hips rise would lift the
   rider off the bike. The group is dropped so the Hips bone lands
   just above the seat top (0.865 m), computed per character from the
   clone's measured Hips height — no guessed constant per character.
   The clip player is advanced from vehicle.update(), the only place
   that runs every frame while driving (index.html never calls
   animPlayer.update() in drive mode). Until a clip loads (<1 s from
   local disk) a rest-relative seated pose holds the limbs — never a
   direct rotation write, which would destroy the bind pose.
   Outfit: applyOutfit() tints the clone's Top/Bottom/Shoes materials
   (Arslan/Danish — same rule as the player's setOutfit); Sara/Ayesha
   share ONE body atlas (skin + dress + hair), so tinting it would
   tint her skin too — her outfit stays a recorded variable only (the
   same known limitation as the on-foot player). If a character's GLB
   is missing, showRider() returns false and NO rider is shown — the
   box mannequin is gone for good and is never rebuilt as a fallback. */

const RIDER_HIPS_TARGET_Y = 0.90; // butt just above the seat top (0.865 m)
// ROUND 11 (W5 — bike hands): hips stay at the FRONT of the long seat
// (-0.12). Moving them further forward (-0.04, tried first) put the
// hands 0.08 m closer to the grips but pushed the FEET 0.08 m off the
// pegs (check-r10-bike-rider drive feet L 0.47 > 0.45 bound) — the
// hands are won back by the swept bars + shoulder swing instead, so
// the seat stays where R10 proved the feet.
const RIDER_SEAT_Z = -0.12;       // hips at the FRONT of the long seat, torso over the tank
// (measured headless, real GLB + drive clip: seat -0.22 left the hands
// 0.77-0.95 m short of the grips; -0.12 + the ride-fit lean below
// brought them to 0.49-0.74 m over the clip loop in R10. ROUND 11
// (W5) redesigned the bar itself — swept-back grips + the shoulder
// swing in applyRideFit() — and the hands now measure 0.44-0.55 m
// from the grips across all four characters (check-r10-bike-rider):
// still not touching, but over the grips instead of at chest height.)
// ROUND 11 (W5): the bar itself is redesigned too — swept-back grips
// (below) + the shoulder swing in applyRideFit() close the remaining
// gap; measured live, see the R11 sweep probe.

function buildBikeRider(lean, characterGLBs) {
  const rider = new THREE.Group();
  rider.name = 'bikeRider';
  rider.visible = false;
  lean.add(rider);

  let currentName = null;
  let currentInstance = null; // cloneCharacter() result (own skeleton + materials)
  let clipPlayer = null;      // SkinnedClipPlayer for this rider clone
  let poseName = 'drive';     // 'drive' | 'sit'
  let outfitHex = null;       // last applyOutfit colour — re-applied on rebuild

  // Rest-relative seated pose (skinned.js applySkinnedProceduralPose
  // pattern: rest * Rot — never a direct rotation write, which would
  // destroy the bind pose). Only visible in the <1 s before the
  // drive/sit clip loads; the clip owns the pose after that. Angles
  // measured headless on the real Arslan GLB (not guessed): thighs
  // RotX +1.25 + knees -1.35 put the feet 0.34-0.36 m from the pegs
  // (the opposite signs put them 0.61+ m away); arms rest * RotY(-1.5)
  // * RotZ(-1.0) drop the hands to the thighs — the most natural
  // sitting look of the compounds tried (no single- or double-axis
  // arm rotation reaches the grips from the T-pose rest).
  function applyFallbackSeatedPose() {
    if (!currentInstance || !currentInstance.rig || !currentInstance.restPose) return;
    const { rig, restPose } = currentInstance;
    const q = new THREE.Quaternion();
    const q2 = new THREE.Quaternion();
    const xAxis = new THREE.Vector3(1, 0, 0);
    const yAxis = new THREE.Vector3(0, 1, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);
    const setX = (key, angle) => {
      const bone = rig[key];
      const rest = restPose[key];
      if (!bone || !rest) return;
      q.setFromAxisAngle(xAxis, angle);
      bone.quaternion.copy(rest).multiply(q);
    };
    const setArm = (key) => {
      const bone = rig[key];
      const rest = restPose[key];
      if (!bone || !rest) return;
      q.setFromAxisAngle(yAxis, -1.5);
      q2.setFromAxisAngle(zAxis, -1.0);
      bone.quaternion.copy(rest).multiply(q).multiply(q2);
    };
    setX('Spine', 0.28);
    setX('Head', 0.10);
    setX('LeftUpLeg', 1.25);
    setX('RightUpLeg', 1.25);
    setX('LeftLeg', -1.35);
    setX('RightLeg', -1.35);
    setArm('LeftArm');
    setArm('RightArm');
  }

  // Ride-fit overlay — post-mixer, one-frame deltas applied AFTER the
  // clip player writes the pose each frame (same pattern as
  // SkinnedClipPlayer's life overlay: the mixer rewrites the bones on
  // the next update, so this never accumulates). The drive clip is a
  // CAR-driving pose: hands at chest height (y ~1.25) and the right
  // foot forward on an imaginary accelerator, 0.57 m off its peg.
  // Measured headless on the real GLB: Spine RotX +0.35 (a rider's
  // forward lean — head stays at 1.45+ m) brings the hands from
  // 0.77-0.95 m to 0.49-0.74 m from the grips over the clip loop, and
  // RightUpLeg / RightLeg RotX -0.4 each bring the right foot from
  // 0.57 m to 0.30-0.63 m from its peg. Called from vehicle.update()
  // right after the clip player tick. Drive-clip ONLY (guarded on
  // currentClipName): during the <1 s before the clips load, and on
  // the sit pose, the deltas would distort the fallback/sitting pose.
  // ROUND 11 (W5 — bike hands): the shoulders swing forward too
  // (RotX -RIDE_FIT_SHOULDER — NEGATIVE: the shoulder bones point
  // down the arm, so +RotX swings the hands BACKWARD, away from the
  // bars; -0.55 was measured live as the forward direction. The
  // +0.55 first tried moved the hands from 0.57-0.62 m to 0.70-0.73 m
  // from the grips — the wrong way.) The hands reach toward the
  // swept-back grips instead of hovering at chest height. Tuned live
  // by the R11 sweep probe via rider.userData.setRideFitShoulder();
  // -0.55 is the measured value.
  let RIDE_FIT_SHOULDER = -0.55;
  const _rideQ = new THREE.Quaternion();
  const _rideX = new THREE.Vector3(1, 0, 0);
  function applyRideFit() {
    if (!currentInstance || !currentInstance.rig || !clipPlayer) return;
    if (clipPlayer.currentClipName !== 'drive') return;
    const rig = currentInstance.rig;
    if (rig.Spine) {
      _rideQ.setFromAxisAngle(_rideX, 0.35);
      rig.Spine.quaternion.multiply(_rideQ);
    }
    _rideQ.setFromAxisAngle(_rideX, RIDE_FIT_SHOULDER);
    if (rig.LeftArm) rig.LeftArm.quaternion.multiply(_rideQ);
    if (rig.RightArm) rig.RightArm.quaternion.multiply(_rideQ);
    _rideQ.setFromAxisAngle(_rideX, -0.4);
    if (rig.RightUpLeg) rig.RightUpLeg.quaternion.multiply(_rideQ);
    if (rig.RightLeg) rig.RightLeg.quaternion.multiply(_rideQ);
  }

  // Drop the clone so its Hips bone lands just above the seat, and put
  // the hips over the front of the seat (a real rider sits forward,
  // chest over the tank, hands reaching the grips — not at the back of
  // the long seat). Recomputed per character from the measured Hips.
  function seatInstance() {
    if (!currentInstance) return;
    const hipsY = (currentInstance.modelHips && currentInstance.modelHips.worldY) || 0.95;
    currentInstance.group.position.set(0, RIDER_HIPS_TARGET_Y - hipsY, RIDER_SEAT_Z);
    currentInstance.group.rotation.set(0, 0, 0);
  }

  function applyOutfitToInstance(hex) {
    if (!currentInstance) return;
    const c = new THREE.Color(hex).getHex();
    // Male GLBs (Arslan/Danish): Top/Bottom/Shoes tint visibly — same
    // rule as the player's setOutfit (characters.js). Sara/Ayesha share
    // ONE body atlas (skin + dress + hair), so tinting it would tint
    // her skin too — her outfit stays a recorded variable only (the
    // same known limitation as the on-foot player).
    if (currentInstance.name === 'arslan' || currentInstance.name === 'danish') {
      tintMaterials(currentInstance.materials, ['Topmat', 'Bottommat', 'Shoesmat'], c);
    }
  }

  // Play the current pose clip when it is loaded; otherwise hold the
  // fallback seated pose until the load lands (the .then below plays
  // the clip the moment it arrives).
  function playPose() {
    if (!currentInstance) return false;
    if (clipPlayer && clipPlayer.hasClip(poseName)) return clipPlayer.play(poseName);
    applyFallbackSeatedPose();
    return false;
  }

  // (Re)build the rider clone for `name`. No-op when the right clone
  // already exists. Returns false when the character's GLB is missing
  // — then there is simply no rider (never the box mannequin).
  function ensureRider(name) {
    const want = CHARACTER_DEFS[name] ? name : 'arslan';
    if (currentInstance && currentName === want) return true;
    if (currentInstance) {
      try {
        rider.remove(currentInstance.group);
        // Materials are per-instance clones — dispose them. Geometries
        // are shared with the source GLTF: never dispose those.
        currentInstance.group.traverse((o) => {
          if (!o.material) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) { try { m.dispose(); } catch (e) {} }
        });
      } catch (e) {}
      currentInstance = null;
      clipPlayer = null;
      rider.userData._clipPlayer = null;
    }
    currentName = want;
    rider.userData.characterName = want;
    const gltf = characterGLBs && characterGLBs[want];
    if (!gltf) {
      console.warn('[bike-rider] no GLB for ' + want + ' — no rider shown');
      return false;
    }
    let inst = null;
    try {
      // npc: true — no blob contact shadow under the bike (the bike
      // already has its own blob); nothing else about the clone changes.
      inst = cloneCharacter(gltf, want, { npc: true });
    } catch (e) {
      console.warn('[bike-rider] clone failed for ' + want, e);
      return false;
    }
    if (!inst) return false;
    currentInstance = inst;
    rider.add(inst.group);
    seatInstance();
    applyFallbackSeatedPose();
    if (outfitHex !== null && outfitHex !== undefined) applyOutfitToInstance(outfitHex);
    // Own clip player: the drive/sit clips play on THIS rig (the
    // player's clips are converted for the player's own rest pose, and
    // index.html never advances any clip player while driving). Both
    // clips load with hipsMode 'drop' (like the player's drive clip):
    // the game owns the seat height — a clip rise would double-count
    // and lift the rider off the bike.
    try {
      clipPlayer = new SkinnedClipPlayer(inst, {
        modelHips: inst.modelHips || null,
        restPose: inst.restPose || null,
        idleLife: false, // no idle head look-around while riding
      });
      rider.userData._clipPlayer = clipPlayer;
      const cp = clipPlayer;
      for (const [clipName, file] of [['drive', 'drive.glb'], ['sit', 'sit.glb']]) {
        cp.loadClip(file, clipName, { hipsMode: 'drop' })
          .then(() => {
            if (clipPlayer === cp && rider.visible && poseName === clipName) cp.play(clipName);
          })
          .catch((err) => { console.log('[bike-rider] clip FAILED: ' + clipName + ' — ' + (err && err.message)); });
      }
    } catch (e) {
      console.warn('[bike-rider] clip player failed', e);
      clipPlayer = null;
      rider.userData._clipPlayer = null;
    }
    return true;
  }

  // Recolour / rebuild to a character (Arslan/Sara/Danish/Ayesha) —
  // called on every enterVehicle(), so the rider always matches the
  // character the player picked. Same call shape as the old box rider.
  rider.userData.applyCharacter = (name) => {
    ensureRider(name);
    playPose();
    return !!currentInstance;
  };
  // The bought outfit carries onto the rider (gold 0xffd27a): re-tints
  // the clone's clothing materials (male characters — see above) and
  // is remembered, so a later character rebuild re-applies it instead
  // of resetting to the default jacket.
  rider.userData.applyOutfit = (hex) => {
    outfitHex = hex;
    applyOutfitToInstance(hex);
  };
  // Switch the seated pose: 'drive' (hands forward, default) or 'sit'.
  // Plays the clip when loaded, else holds the fallback pose.
  rider.userData.setPose = (name) => {
    if (name !== 'drive' && name !== 'sit') return false;
    poseName = name;
    rider.userData.poseName = name;
    return playPose();
  };
  // Show the real rider for `name` (rebuilding the clone on a
  // character change). Returns false when there is no GLB — the
  // caller must NOT force visible=true then, or an empty group shows.
  rider.userData.showRider = (name) => {
    if (!ensureRider(name)) { rider.visible = false; return false; }
    rider.visible = true;
    playPose();
    return true;
  };
  // Hide the rider — the player got off; NOTHING stays on the bike.
  rider.userData.hideRider = () => { rider.visible = false; };
  // Harness / CDP introspection (read-only snapshot).
  rider.userData.getRiderInfo = () => ({
    character: currentName,
    skinned: !!currentInstance,
    visible: rider.visible,
    pose: poseName,
    clip: clipPlayer ? clipPlayer.currentClipName : null,
    clips: clipPlayer ? [...clipPlayer.clips.keys()] : [],
    outfit: outfitHex,
    shoulder: RIDE_FIT_SHOULDER,
  });
  // ROUND 11 (W5): live tuning hook for the shoulder swing — the CDP
  // probe sweeps this (0 / 0.3 / 0.55 / 0.8 / -0.55) and measures the
  // hand-to-grip distance; the best value is then hard-coded above.
  rider.userData.setRideFitShoulder = (v) => { RIDE_FIT_SHOULDER = v; };
  rider.userData.characterName = 'arslan';
  rider.userData.poseName = poseName;
  rider.userData._clipPlayer = null;
  rider.userData._applyRideFit = applyRideFit;

  // Build the default clone now (GLBs are preloaded before the cars
  // are created), so the first entry has no clone hitch. A missing GLB
  // just leaves the rider empty until a character with a GLB is picked.
  ensureRider('arslan');
  return rider;
}

/* ================= Steering curve (round-2 owner fix, 29 Nov 2026) =====
   Owner problem 4: the bike steered too HEAVY / sensitive — a slight
   press sent it the wrong way. The old update() eased raw steer at rate 7
   with no dead-zone and no curve, and the turn rate grew with speed, so
   full steer at 120 km/h turned at ~124 deg/s (a swerve). The fix:
     (a) dead-zone — |steer| < 0.10 is ignored;
     (b) graded response — sign-preserving square curve, so small inputs
         turn gently and full inputs turn fully;
     (c) speed-sensitive damping — above ~50 km/h the curved input is
         damped (down to x0.30 at the top end);
     (d) slower steer easing at high speed (rate 6 -> ~3);
     (e) low-speed floor — see update(): the old (speed/top) factor made
         full steer at 20 km/h only ~21 deg/s (a 15 m turning circle);
         the factor is floored at 0.25 so parking-lot turns still work;
     (f) a hard cap on turn rate that FALLS with speed (see
         maxTurnRateRad) — the bike can never swerve at speed.
   ROUND 3 (29 Nov 2026, owner: "still too sensitive — a press moves it
   too much"): the round-2 caps were the swerve — full steer at 60 km/h
   still turned ~50 deg/s and at 20 km/h ~60 deg/s, because the caps
   (0.90 @60, 1.10 @20) sat ABOVE the uncapped turn rate. The curve
   itself was already gentle (steer 0.2 turned ~1.5 deg/s). So round 3
   cuts the CAPS (0.50 @60, 0.60 @20, 0.25 @120, 0.15 @170 — turning
   radii ~33 m @60, ~133 m @120, ~315 m @170), starts damping earlier
   (50 km/h, floor x0.30), widens the dead-zone to 0.10 and slows steer
   easing (6 -> 3). Full steer still reaches the cap — authority is
   kept — but the cap itself is now a sane turn, not a swerve. NO sign
   was flipped: steer +1 still turns screen-right from the chase camera
   (see the harness proof); the touch reversal lives in index.html
   (`-smInp.x`), which the coordinator fixes, not here.
   applySteerCurve() is exported for index.html: the coordinator calls it
   ONCE on the joystick/keyboard input and passes the result with
   steerCurved: true, OR passes raw steer and update() curves it here.
   Curving twice would square the square and kill the steering, so
   update() checks the flag. Either path uses this same curve, so
   keyboard and touch behave identically. */

export const STEER_DEAD_ZONE = 0.10;
export const STEER_HIGH_SPEED_KMH = 50;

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
  // (c) speed-sensitive damping above ~50 km/h (round 3: earlier + stronger):
  // x0.95 at 60 km/h, x0.62 at 120 km/h, x0.35 at 170 km/h, floored at x0.30.
  const kmh = Math.abs(speedMs || 0) * 3.6;
  if (kmh > STEER_HIGH_SPEED_KMH) {
    const damp = Math.max(0.30, 1 - 0.65 * ((kmh - STEER_HIGH_SPEED_KMH) / 120));
    curved *= damp;
  }
  return curved;
}

// (f) Max turn rate (rad/s) by speed — falls as speed rises, so a hard
// push at 120+ km/h can never swerve the bike. Linear between anchors.
// ROUND 3: cut hard — the round-2 caps (1.10 @20, 0.90 @60) were ABOVE
// the uncapped turn rate, so they never bound anything and full steer
// turned ~50-60 deg/s at city speed. New caps bind at full steer:
// ~34 deg/s @20 (9 m turning radius), ~29 @60 (33 m), ~14 @120 (133 m),
// ~9 @170 (315 m). Small/mid steer stays below the caps, so the graded
// curve still governs normal driving.
function maxTurnRateRad(speedKmh) {
  const pts = [[0, 0.65], [20, 0.60], [60, 0.50], [120, 0.25], [170, 0.15]];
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

function buildCarMeshes(model, bodyMat, glassMat, darkMat, characterGLBs) {
  const group = new THREE.Group();
  const frontPivots = [];
  const wheels = [];
  let wheelRadius = 0.36;
  // Round-2 detail: silver hub discs + dark side mirrors / door lines.
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  // Round-4 (Worker C): spoked-wheel faces (texture planes on both wheel
  // faces, children of the tyre so they spin with it), chrome exhaust
  // material, and the plate/bumper helpers below.
  const spokePlaneGeo = new THREE.PlaneGeometry(1, 1);
  const spokeMat = new THREE.MeshBasicMaterial({
    map: spokeTexture(), transparent: true, side: THREE.DoubleSide,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
  const plateGeo = new THREE.PlaneGeometry(0.55, 0.14);
  function addPlate(text, rearZ) {
    const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({
      map: plateTexture(text),
    }));
    plate.name = 'license-plate';
    plate.position.set(0, 0.45, rearZ - 0.03);
    plate.rotation.y = Math.PI; // faces backward, readable from behind
    group.add(plate);
    return plate;
  }
  function addBumpers(frontZ, rearZ, y = 0.42, w = 1.75) {
    addBox(w, 0.16, 0.2, darkMat, 0, y, frontZ + 0.03);
    addBox(w, 0.16, 0.2, darkMat, 0, y, rearZ - 0.03);
  }
  // ROUND 10 (W6): chrome-framed dark grille between the headlights —
  // the nose read as a blank painted slab without one. 0.7 m wide so
  // it fits between the headlight boxes (inner edges at ±0.39).
  function addGrille(frontZ, y = 0.52) {
    addBox(0.78, 0.16, 0.04, chromeMat, 0, y, frontZ + 0.01, false);
    addBox(0.7, 0.1, 0.05, darkMat, 0, y, frontZ + 0.02, false);
  }
  function addExhaust(rearZ, x = 0.55, y = 0.32) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(x, y, rearZ - 0.05);
    ex.castShadow = true;
    group.add(ex);
    return ex;
  }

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
    // Round-4 (Worker C): SPOKED wheel faces — a 5-spoke texture plane on
    // each wheel face, also a child of the tyre so the spokes spin with
    // the wheel. 2 tris per face; the hub ring frames them.
    for (const sy of [-1, 1]) {
      const sp = new THREE.Mesh(spokePlaneGeo, spokeMat);
      sp.rotation.x = Math.PI / 2; // plane normal -> along the axle
      sp.position.y = sy * 0.16;
      sp.scale.setScalar(radius * 1.6);
      tyre.add(sp);
    }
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
    // ROUND 10 (W6): the windshield band is SLOPED now (was a flat
    // upright glass slab) + a body-coloured cab roof over it, so the
    // cab reads as a cab, not a glass box on a box.
    addBox(1.7, 0.55, 0.9, glassMat, 0, 1.15, 1.9, true, 0.28); // sloped windshield
    addBox(1.9, 0.08, 1.5, bodyMat, 0, 1.32, 1.7);           // cab roof
    addBox(2.0, 0.55, 3.2, bodyMat, 0, 0.55, -0.9);          // cargo bed floor
    addBox(2.0, 0.5, 0.12, bodyMat, 0, 0.85, -2.45);         // tailgate
    addBox(0.12, 0.5, 3.2, bodyMat, -0.95, 0.85, -0.9);      // bed side L
    addBox(0.12, 0.5, 3.2, bodyMat, 0.95, 0.85, -0.9);       // bed side R
    addWheel(-0.9, 1.7, wheelRadius, true);
    addWheel(0.9, 1.7, wheelRadius, true);
    addWheel(-0.9, -1.6, wheelRadius, false);
    addWheel(0.9, -1.6, wheelRadius, false);
    addLights(2.52, -2.52, 0.6);
    addGrille(2.52, 0.6);
    addMirrorsDoorLines(1.06, 0.95, 1.7, 1.01, 0.6, 1.7, 1.0); // cab mirrors + door line
    addBumpers(2.52, -2.52, 0.5, 2.0);
    addExhaust(-2.52, 0.6, 0.35);
    addPlate('GCC 505', -2.52);
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.5) };
  }

  if (model === 'taxi') {
    // Sedan shape + roof TAXI sign.
    addBox(1.85, 0.6, 4.2, bodyMat, 0, 0.52, 0);
    // ROUND 10 (W6): the cabin is no longer one black glass box — a
    // shorter glasshouse + a body-coloured roof panel over it (same
    // change on the sedan / coupe / sports below).
    addBox(1.5, 0.42, 1.9, glassMat, 0, 1.0, -0.2);
    addBox(1.55, 0.08, 2.0, bodyMat, 0, 1.25, -0.2); // roof
    addBox(0.9, 0.22, 0.4, new THREE.MeshBasicMaterial({ color: 0xffe95e }),
      0, 1.42, -0.2, false); // lit TAXI sign
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    addGrille(2.12);
    addHoodAndShield(0.72, 1.7, 1.08, 0.9);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
    addBumpers(2.12, -2.12);
    addExhaust(-2.12);
    addPlate('GCC 202', -2.12);
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'sedan') {
    addBox(1.85, 0.6, 4.2, bodyMat, 0, 0.52, 0);
    addBox(1.5, 0.42, 1.9, glassMat, 0, 1.0, -0.2);
    addBox(1.55, 0.08, 2.0, bodyMat, 0, 1.25, -0.2); // roof
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    addGrille(2.12);
    addHoodAndShield(0.72, 1.7, 1.08, 0.9);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
    addBumpers(2.12, -2.12);
    addExhaust(-2.12);
    addPlate('GCC 101', -2.12);
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'coupe') {
    // Sleek low coupe: lower body, swept cabin, spoiler.
    addBox(1.9, 0.5, 4.3, bodyMat, 0, 0.48, 0);
    // ROUND 10 (W6): shorter glasshouse + body-coloured roof (as the sedan).
    addBox(1.4, 0.34, 1.6, glassMat, 0, 0.87, -0.35);
    addBox(1.45, 0.07, 1.7, bodyMat, 0, 1.08, -0.35); // roof
    addBox(1.8, 0.07, 0.4, darkMat, 0, 0.88, -2.1, false); // spoiler
    addWheel(-0.85, 1.45, 0.36, true);
    addWheel(0.85, 1.45, 0.36, true);
    addWheel(-0.85, -1.45, 0.36, false);
    addWheel(0.85, -1.45, 0.36, false);
    addLights(2.17, -2.17, 0.5);
    addGrille(2.17, 0.5);
    addHoodAndShield(0.66, 1.75, 0.92, 0.6);
    addMirrorsDoorLines(1.0, 0.9, 0.6, 0.96, 0.5, -0.35, 1.7);
    addArch(-0.85, 1.45, 0.36); addArch(0.85, 1.45, 0.36);
    addArch(-0.85, -1.45, 0.36); addArch(0.85, -1.45, 0.36);
    addBumpers(2.17, -2.17, 0.4);
    addExhaust(-2.17);
    addPlate('GCC 404', -2.17);
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.15) };
  }

  if (model === 'bus') {
    // ROUND 8 — CITY BUS. Our own design: long 10 m city bus, blue/white
    // livery (blue body, white roof), glass window band + windshield,
    // "CITY BUS" destination sign, kerb-side door, 4 wheels (front steer).
    // Slow pull-off (accel 4.5 in VEHICLE_STATS), wide turning radius
    // (handling 0.3 — the lowest of any vehicle, via the shared physics).
    // Same helpers as the cars, so repair/repaint/enter/exit/collision
    // all work unchanged: repaint re-tints bodyMat (roof stays white).
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 });
    addBox(2.5, 1.1, 10, bodyMat, 0, 0.85, 0);                 // blue lower body
    addBox(2.52, 0.9, 8.8, glassMat, 0, 1.95, -0.3);           // window band
    addBox(2.5, 0.18, 10, whiteMat, 0, 2.5, 0);                // white roof
    addBox(2.2, 1.0, 0.08, glassMat, 0, 1.95, 4.96, true, -0.12); // windshield
    addBox(2.2, 0.9, 0.08, glassMat, 0, 1.95, -4.96);          // rear window
    // Destination sign above the windshield (amber on dark, own text).
    const busSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.42),
      new THREE.MeshBasicMaterial({ map: signTexture('CITY BUS') }));
    busSign.position.set(0, 2.42, 5.03);
    group.add(busSign);
    // Kerb-side door (local +x = world south when facing west) + mirrors.
    addBox(0.06, 1.85, 1.5, glassMat, 1.26, 1.3, 3.4, false);
    addMirrorsDoorLines(1.32, 2.15, 4.7, 1.26, 1.0, 0, 7);
    // ROUND 10 (W6): wheels were SUNK — the 2.5 m body is 1.25 half-wide
    // but the wheels sat at ±1.05 with a 0.3 tyre, so the outer face
    // (1.20) never cleared the body side: from the street the bus had
    // NO visible wheels at all. Now ±1.15 (outer face 1.30, arches too).
    addWheel(-1.15, 3.2, 0.45, true);
    addWheel(1.15, 3.2, 0.45, true);
    addWheel(-1.15, -3.2, 0.45, false);
    addWheel(1.15, -3.2, 0.45, false);
    addArch(-1.15, 3.2, 0.45); addArch(1.15, 3.2, 0.45);
    addArch(-1.15, -3.2, 0.45); addArch(1.15, -3.2, 0.45);
    addLights(5.02, -5.02, 0.75);
    addGrille(5.02, 0.75);
    addBumpers(5.02, -5.02, 0.55, 2.4);
    addExhaust(-5.02, 0.8, 0.35);
    addPlate('GCC 606', -5.02);
    return { group, wheels, frontPivots, wheelRadius: 0.45, beam: addHeadlightBeam(5.0) };
  }

  if (model === 'rickshaw') {
    // ROUND 8 — CITY RICKSHAW (Pakistani auto-rickshaw). Our own design:
    // yellow front cowl + tub, black canvas canopy on posts, bench seat,
    // single round headlight, "RICKSHAW" nose sign, 3 wheels (one front
    // steer, two rear). Slow top speed (50 in VEHICLE_STATS) but nimble
    // (handling 0.85). Same helpers as the cars, so enter/exit, repair,
    // repaint and collision all work unchanged.
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    addBox(0.9, 0.5, 0.7, bodyMat, 0, 0.55, 0.75);             // yellow front cowl
    addBox(0.85, 0.45, 0.06, glassMat, 0, 1.05, 0.55, true, -0.15); // windshield
    addBox(1.1, 0.35, 1.5, bodyMat, 0, 0.45, -0.45);           // rear passenger tub
    addBox(1.0, 0.12, 0.45, darkMat, 0, 0.72, -0.75);          // bench seat
    addBox(1.0, 0.5, 0.1, darkMat, 0, 0.95, -1.0);             // bench back
    addBox(0.55, 0.1, 0.4, darkMat, 0, 0.7, 0.15);             // driver seat
    addBox(0.7, 0.05, 0.05, darkMat, 0, 1.0, 0.35);            // handlebar
    addBox(1.15, 0.08, 1.6, darkMat, 0, 1.65, -0.45);          // black canopy roof
    for (const px of [-0.52, 0.52]) {
      for (const pz of [0.3, -1.2]) {
        addBox(0.05, 0.85, 0.05, darkMat, px, 1.2, pz, false); // canopy posts
      }
    }
    addBox(1.1, 0.7, 0.06, darkMat, 0, 1.25, -1.22);           // canopy rear panel
    // Single round headlight (a rickshaw has one, not a pair).
    const rickHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), headMat);
    rickHead.position.set(0, 0.68, 1.12);
    group.add(rickHead);
    addBox(0.18, 0.1, 0.05, tailMat, -0.35, 0.55, -1.23, false); // tail lights
    addBox(0.18, 0.1, 0.05, tailMat, 0.35, 0.55, -1.23, false);
    // "RICKSHAW" nose sign (amber on dark, own text).
    const rickSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.2),
      new THREE.MeshBasicMaterial({ map: signTexture('RICKSHAW') }));
    rickSign.position.set(0, 0.62, 1.12);
    group.add(rickSign);
    addWheel(0, 1.05, 0.3, true);                              // front (steers)
    addWheel(-0.55, -0.95, 0.3, false);                        // rear pair
    addWheel(0.55, -0.95, 0.3, false);
    addPlate('GCC 707', -1.25);
    return { group, wheels, frontPivots, wheelRadius: 0.3, beam: addHeadlightBeam(1.1) };
  }

  if (model === 'bike') {
    // ROUND 3 — CG125-STYLE REBUILD (29 Nov 2026, owner: "the bike is a
    // very light/weak design — rebuild it like a REAL motorcycle").
    // Reference: the Honda CG 125 ("One Two Five", the iconic Pakistani
    // bike) and big Honda bikes — long black seat, red/dark fuel tank,
    // round headlight, chrome fenders, spoked wheels, proper handlebar,
    // exhaust, rider seated properly. OUR OWN model: no Honda logos,
    // badges, trademarks or name anywhere, no copied parts — same
    // hand-made shapes, same proportions as a real 125.
    // MODEL ONLY: VEHICLE_STATS (top 170, accel 22, handling 0.95),
    // update() physics, lean, enter/exit distance and rider are all
    // UNCHANGED. Wheelbase (wheels z ±0.85, r 0.36), wheel spin
    // (wheels[]), front steer pivots and the headlight beam are kept
    // exactly, so nothing that drives the bike can tell it changed.
    // QUALITY BAR (owner, round 3): best materials the phone can hold
    // at 30+ FPS — clearcoat red tank (MeshPhysicalMaterial, as the
    // cars already use), polished chrome (metalness 0.9, roughness
    // 0.15), cast shadows on every part. Mesh budget held by merging
    // same-material small parts (spokes, handlebar assembly, engine
    // fins, shocks, side panels) into single meshes.
    const lean = new THREE.Group();
    group.add(lean);
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: 0x8f0f0f, roughness: 0.30, metalness: 0.55,
      clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
    }); // deep red tank, lacquered like the cars
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9 });
    const engineMat = new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: 0.4, metalness: 0.8 });
    function bikeBox(w, h, d, mat, x, y, z, castShadow = true, name = '') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      if (name) m.name = name;
      lean.add(m);
      return m;
    }
    // Merge several same-material parts into ONE mesh (one draw call):
    // each entry { geo, x, y, z, rx, ry, rz }.
    function mergedMesh(parts, mat, name = '') {
      const geos = parts.map((p) => {
        const g = p.geo;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0)),
          new THREE.Vector3(1, 1, 1));
        g.applyMatrix4(m);
        return g;
      });
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = true;
      if (name) mesh.name = name;
      return mesh;
    }
    function bikeWheel(z, front) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.36, z);
      // Spinner — this is what update() spins (wheels[]). The tyre,
      // spokes and hub are its children, so they all spin together
      // about the axle (world X).
      const spinner = new THREE.Group();
      pivot.add(spinner);
      // TORUS tyre (not a solid cylinder): the ring leaves the wheel
      // centre open, so the spokes + hub show through from the side —
      // a solid tyre would hide them completely. Torus axis is Z, so
      // rotate Y by 90° to put the axle across the bike (world X).
      const tyre = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.09, 6, 12), darkMat,
      );
      tyre.rotation.y = Math.PI / 2;
      tyre.castShadow = true;
      spinner.add(tyre);
      // SPOKED wheel: 3 thin chrome spokes merged into one mesh, in the
      // wheel plane (local YZ), spinning with the wheel — the CG125 read.
      const spokeGeos = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.BoxGeometry(0.03, 0.60, 0.05);
        g.rotateX(i * Math.PI / 3);
        spokeGeos.push(g);
      }
      const spokes = new THREE.Mesh(mergeGeometries(spokeGeos), chromeMat);
      spokes.name = front ? 'spoke-wheel-front' : 'spoke-wheel-rear';
      spokes.castShadow = true;
      spinner.add(spokes);
      // Small chrome hub (the spokes meet here, not a solid disc).
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), chromeMat,
      );
      hub.rotation.z = Math.PI / 2;
      spinner.add(hub);
      lean.add(pivot);
      wheels.push(spinner);
      if (front) frontPivots.push(pivot);
      return pivot;
    }
    bikeWheel(0.85, true);   // front wheel (steers)
    bikeWheel(-0.85, false); // rear wheel
    // CHROME FENDERS — polished arcs over both wheels (CG125 chrome).
    const fenderF = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 3, 8, Math.PI), chromeMat);
    fenderF.name = 'fender-front-chrome';
    fenderF.rotation.y = Math.PI / 2;
    fenderF.position.set(0, 0.36, 0.85);
    fenderF.castShadow = true;
    lean.add(fenderF);
    const fenderR = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 3, 8, Math.PI), chromeMat);
    fenderR.name = 'fender-rear-chrome';
    fenderR.rotation.y = Math.PI / 2;
    fenderR.position.set(0, 0.36, -0.85);
    fenderR.castShadow = true;
    lean.add(fenderR);
    bikeBox(0.14, 0.14, 1.6, bodyMat, 0, 0.62, 0);          // frame
    // RED FUEL TANK — deep red, lacquered, with a chrome filler cap.
    bikeBox(0.46, 0.30, 0.62, tankMat, 0, 0.78, 0.18, true, 'tank');
    const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 6), chromeMat);
    tankCap.position.set(0, 0.94, 0.18);
    tankCap.castShadow = true;
    lean.add(tankCap);
    // LONG BLACK SEAT — the CG125 flat seat, rider + pillion length.
    bikeBox(0.36, 0.09, 1.05, seatMat, 0, 0.82, -0.48, true, 'seat-long');
    // Side panels under the seat (plain black — no badges, no logos).
    lean.add(mergedMesh([
      { geo: new THREE.BoxGeometry(0.05, 0.22, 0.5), x: -0.20, y: 0.68, z: -0.35 },
      { geo: new THREE.BoxGeometry(0.05, 0.22, 0.5), x: 0.20, y: 0.68, z: -0.35 },
    ], bodyMat, 'side-panels'));
    // ENGINE — single-cylinder block with cooling fins, low between
    // the wheels, as on a real 125.
    const engineGeos = [{ geo: new THREE.BoxGeometry(0.30, 0.32, 0.42), x: 0, y: 0.55, z: 0.05 }];
    for (let i = 0; i < 2; i++) {
      engineGeos.push({ geo: new THREE.BoxGeometry(0.32, 0.03, 0.44), x: 0, y: 0.48 + i * 0.10, z: 0.05 });
    }
    lean.add(mergedMesh(engineGeos, engineMat, 'engine'));
    // TWIN FRONT FORKS — two chrome tubes (a 125 has two, not one post).
    for (const s of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), chromeMat);
      fork.name = s < 0 ? 'fork-left' : 'fork-right';
      fork.position.set(s * 0.09, 0.68, 0.82);
      fork.castShadow = true;
      lean.add(fork);
    }
    // REAR SHOCKS — chrome, one each side, slightly raked.
    lean.add(mergedMesh([
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.40, 5), x: -0.14, y: 0.62, z: -0.78, rx: -0.25 },
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.40, 5), x: 0.14, y: 0.62, z: -0.78, rx: -0.25 },
    ], chromeMat, 'rear-shocks'));
    // REAR CARRIER RACK — chrome, behind the long seat (pillion luggage).
    bikeBox(0.30, 0.03, 0.35, chromeMat, 0, 0.90, -0.98, true, 'rear-rack');
    // ROUND HEADLIGHT — chrome bucket + round glass lens, dead centre.
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.12, 8), chromeMat);
    bucket.rotation.x = Math.PI / 2;
    bucket.position.set(0, 0.80, 0.98);
    bucket.castShadow = true;
    lean.add(bucket);
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
    headlight.name = 'headlight-round';
    headlight.position.set(0, 0.80, 1.04);
    lean.add(headlight);
    bikeBox(0.2, 0.1, 0.06, new THREE.MeshBasicMaterial({ color: 0xff2020 }), 0, 0.72, -1.02, false); // tail light
    // Round-4 (Worker C): bike license plate "GCC 125" under the tail light.
    {
      const bp = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ map: plateTexture('GCC 125') }));
      bp.name = 'license-plate';
      bp.position.set(0, 0.58, -1.05);
      bp.rotation.y = Math.PI;
      bp.scale.set(0.6, 0.85, 1); // bike plate is narrower than a car plate
      group.add(bp);
    }
    // HANDLEBAR — one merged dark assembly (bar + grips + stalks) so it
    // costs one draw call, plus one merged chrome mirror pair.
    // ROUND 11 (W5 — bike hands): SWEPT-BACK bar, like a real 125's
    // pullback bars — the grips sit 0.12 m closer to the rider
    // (z 0.82 -> 0.70) so the rider's hands can reach them. Each half
    // is one angled cylinder: rz = ±PI/2 lays it along X, then
    // ry = ±0.37 sweeps the grip end back toward the seat. Bar centre
    // stays at the fork clamp (z 0.82); only the grips move.
    lean.add(mergedMesh([
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6), x: -0.155, y: 0.98, z: 0.76, ry: -0.37, rz: -Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6), x: 0.155, y: 0.98, z: 0.76, ry: 0.37, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6), x: -0.261, y: 0.98, z: 0.719, ry: -0.37, rz: -Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.12, 6), x: 0.261, y: 0.98, z: 0.719, ry: 0.37, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), x: -0.30, y: 1.06, z: 0.72, rz: 0.3 },
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), x: 0.30, y: 1.06, z: 0.72, rz: -0.3 },
    ], darkMat, 'handlebar'));
    lean.add(mergedMesh([
      { geo: new THREE.BoxGeometry(0.09, 0.12, 0.03), x: -0.35, y: 1.17, z: 0.72 },
      { geo: new THREE.BoxGeometry(0.09, 0.12, 0.03), x: 0.35, y: 1.17, z: 0.72 },
    ], chromeMat, 'mirrors'));
    // EXHAUST — chrome pipe + muffler, merged (one draw call).
    lean.add(mergedMesh([
      { geo: new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), x: 0.22, y: 0.35, z: -0.1, rx: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.10, 0.10, 0.35, 8), x: 0.22, y: 0.35, z: -0.62, rx: Math.PI / 2 },
    ], chromeMat, 'exhaust'));
    // ---- Rider: sits ON the bike, leans with it (child of leanGroup). ----
    const rider = buildBikeRider(lean, characterGLBs);
    return { group, wheels, frontPivots, wheelRadius: 0.36, beam: addHeadlightBeam(1.0), leanGroup: lean, rider };
  }

  // 'sports' — the Test 1 red sports car, rebuilt 1:1.
  addBox(1.9, 0.55, 4.4, bodyMat, 0, 0.5, 0);
  addBox(1.7, 0.32, 0.7, bodyMat, 0, 0.42, 2.35); // nose
  // ROUND 10 (W6): shorter glasshouse + body-coloured roof (as the sedan).
  addBox(1.5, 0.38, 1.8, glassMat, 0, 0.95, -0.25); // glass cabin
  addBox(1.55, 0.08, 1.9, bodyMat, 0, 1.18, -0.25); // roof
  addBox(1.8, 0.07, 0.4, darkMat, 0, 0.95, -2.15, false); // spoiler
  addWheel(-0.85, 1.45, 0.36, true);
  addWheel(0.85, 1.45, 0.36, true);
  addWheel(-0.85, -1.45, 0.36, false);
  addWheel(0.85, -1.45, 0.36, false);
  addLights(2.72, -2.22, 0.52);
  addGrille(2.72, 0.52);
  addHoodAndShield(0.68, 1.8, 1.0, 0.85);
  addMirrorsDoorLines(1.0, 0.95, 0.85, 0.96, 0.52, -0.25, 1.7);
  addArch(-0.85, 1.45, 0.36); addArch(0.85, 1.45, 0.36);
  addArch(-0.85, -1.45, 0.36); addArch(0.85, -1.45, 0.36);
  addBumpers(2.72, -2.22, 0.42);
  addExhaust(-2.22);
  addPlate('GCC 303', -2.22);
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
 * @param {Object} [options.characterGLBs] — preloaded character GLTFs
 *   (skinned.js preloadCharacters map); the bike rider clones the
 *   selected character from these — without them the bike has no rider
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
    buildCarMeshes(model, bodyMat, glassMat, darkMat, options.characterGLBs);
  scene.add(group);

  // HD: blob contact shadow under the car/bike (grounds it off the map).
  const blobSize = model === 'bike' ? [0.5, 1.1]
    : model === 'truck' ? [1.2, 2.8]
    : model === 'bus' ? [1.5, 5.2]
    : model === 'rickshaw' ? [0.8, 1.4] : [1.1, 2.3];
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
    gear: 0, // ROUND 9 (W): gear in effect on the last update() (0 = auto)
    get gearCount() { return (VEHICLE_GEARS[model] || VEHICLE_GEARS.default).count; },
    rider: rider || null, // bike only — the seated rider (hidden when parked)

    get speed() { return speed; },
    get speedKmh() { return Math.abs(speed) * 3.6; },

    setPosition(x, z, rotY = 0) {
      group.position.set(x, 0, z);
      group.rotation.y = rotY;
      // ROUND 9 (W): a spawn is always upright — never inherit a tilt.
      group.rotation.x = 0; group.rotation.z = 0;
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
      // ROUND 9 (W): stopping also stands the vehicle upright again.
      group.rotation.x = 0; group.rotation.z = 0;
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
     * @param {Object} [input] — { accel, brake, steer, handbrake, gear }
     *   accel / brake: 0…1 (or true/false). steer: -1 (left) … 1 (right).
     *   handbrake: true while held — rear slides, steering sharpens, speed bleeds.
     *   gear: 1..N manual, -1 reverse (GAS reverses), absent/0/invalid = auto.
     *     See VEHICLE_GEARS for the per-gear top speed / acceleration.
     */
    update(dt, input = {}) {
      if (dt <= 0) return;
      // ROUND 10: the skinned bike rider's clip advances here —
      // update() runs every frame while driving, and index.html never
      // calls any clip player's update() in drive mode, so nobody else
      // would. Guarded on visible: a parked (hidden) rider costs nothing.
      if (rider && rider.visible && rider.userData._clipPlayer) {
        try {
          rider.userData._clipPlayer.update(dt);
          // ROUND 10 ride-fit: lean + right-foot correction, applied
          // after the mixer writes the pose (see applyRideFit).
          if (rider.userData._applyRideFit) rider.userData._applyRideFit();
        } catch (e) {}
      }
      // (accelIn / brakeIn are computed below, after the gear is known —
      // reverse gear swaps the pedals.)
      const steerIn = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
      const handbrake = !!input.handbrake;

      // Damage saps performance: at 100 damage the car tops out at half speed.
      const perf = 1 - vehicle.damage / 200;
      // ROUND 9 (W) — manual gears: input.gear 1..N (see VEHICLE_GEARS
      // at the top of this file); -1 = REVERSE gear (GAS drives
      // backward, BRAKE drives forward, both capped at reverse
      // speed); absent / 0 / out-of-range / non-number = auto (the
      // old behaviour). A selected gear caps the top speed and
      // scales the acceleration; reverse is not gear-limited.
      const gearDef = VEHICLE_GEARS[model] || VEHICLE_GEARS.default;
      let gear = 0, reverseGear = false;
      if (typeof input.gear === 'number' && Number.isFinite(input.gear)) {
        const g = Math.round(input.gear);
        if (g === -1) reverseGear = true;
        else if (g >= 1 && g <= gearDef.count) gear = g;
      }
      vehicle.gear = reverseGear ? -1 : gear;
      // Reverse gear swaps the pedals: GAS becomes the reversing
      // input, BRAKE becomes the (slow) forward input.
      const accelIn = reverseGear
        ? (typeof input.brake === 'number' ? input.brake : (input.brake ? 1 : 0))
        : (typeof input.accel === 'number' ? input.accel : (input.accel ? 1 : 0));
      const brakeIn = reverseGear
        ? (typeof input.accel === 'number' ? input.accel : (input.accel ? 1 : 0))
        : (typeof input.brake === 'number' ? input.brake : (input.brake ? 1 : 0));
      const gearTopMs = gear > 0 ? topSpeedMs * gearDef.tops[gear - 1] : topSpeedMs;
      const gearAccel = gear > 0 ? def.accel * gearDef.accels[gear - 1] : def.accel;
      const top = gearTopMs * perf;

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
      // Slower steer easing at high speed (round 3: rate 6 at standstill
      // -> ~3 at top speed, was 7 -> ~4), so there is no sudden swerve.
      const steerEaseRate = 6 - 3 * Math.min(1, Math.abs(speed) / topSpeedMs);
      steerS += (steerTarget - steerS) * easeK(steerEaseRate);

      // --- Accelerate / brake / reverse (smooth curves) ---
      // Acceleration tapers near top speed: strong pull-off, gentle at the
      // top — like the video, the car gathers speed instead of jumping.
      if (accelS > 0.01) {
        const taper = 1 - 0.65 * Math.max(0, speed / top);
        speed += gearAccel * accelS * Math.max(0.35, taper) * dt;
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
      // ROUND 9 (W): in reverse gear the forward cap is reverse speed
      // too — R is a reverse-only gear, it never drives forward fast.
      speed = THREE.MathUtils.clamp(speed, -reverseMaxMs, reverseGear ? reverseMaxMs : top);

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
        // ROUND 9 (W) — steering sign, VERIFIED with the real vehicle
        // code (harness): steer +1 (D / stick-right) turns the car
        // toward SCREEN-RIGHT from the chase camera (heading south it
        // goes west, rotY decreases); steer -1 mirrors it; reversing
        // swings the rear right, like a real car. Do NOT flip this
        // minus — Round 3 flipped it once already and the owner
        // re-reported it. The owner's wrong-way report traces to the
        // 2D TOP-DOWN view (index.html 2D camera is north-up while
        // steering stays car-relative, so it reads backwards whenever
        // the car heads south/west) and to chase-cam swing lag after
        // entering a vehicle — both live in index.html, not here.
        let turn = -steerS * Math.sign(speed) * speedFactor * turnRate; // rad/s
        // Speed-sensitive cap: above ~60 km/h the max turn rate falls,
        // so the bike/car can never swerve at speed however hard the
        // stick is pushed. SOFT limit (tanh): the turn approaches the
        // cap asymptotically instead of clipping flat — so half steer
        // and full steer still feel different at speed (a hard clamp
        // made steer 0.5 and 1.0 turn identically at 120+ km/h).
        const cap = maxTurnRateRad(Math.abs(speed) * 3.6);
        turn = cap * Math.tanh(turn / cap);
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

      // --- ROUND 5: pedestrians step aside (never run over, never stuck) ---
      checkPedestrians(group);

      // --- Wheels: spin with road speed, front wheels visibly steer (eased) ---
      const spin = (speed * dt) / wheelRadius;
      for (const w of wheels) w.rotation.x += spin;
      const steerAngle = -steerS * 0.38;
      for (const p of frontPivots) p.rotation.y = steerAngle;

      // --- ROUND 9 (W) upright enforcement: a road vehicle can never
      // lie on its side. Nothing in this file ever sets rotation.x/z
      // on the group (yaw only; the bike leans in leanGroup, capped
      // at 0.35 rad below), and every spawn in vehicles.js /
      // city-traffic.js / city-parked.js is yaw-only — the v7 live
      // play check's flipped vehicle has no flip source in code. But
      // if any outside code ever tilts the group, ease it back
      // upright HERE: rotation only, the vehicle never moves (no
      // teleport across the map). A hard flip (> 0.6 rad) rights
      // itself faster than a small tilt.
      if (group.rotation.x !== 0 || group.rotation.z !== 0) {
        const flipped = Math.abs(group.rotation.x) > 0.6 || Math.abs(group.rotation.z) > 0.6;
        const k = 1 - Math.exp(-(flipped ? 6 : 3) * dt);
        group.rotation.x *= (1 - k);
        group.rotation.z *= (1 - k);
        if (Math.abs(group.rotation.x) < 0.001) group.rotation.x = 0;
        if (Math.abs(group.rotation.z) < 0.001) group.rotation.z = 0;
      }

      // --- Two-wheelers lean into turns (bike only; leanGroup is undefined
      // for cars). Leans more the faster the bike goes, eased — no snap. ---
      if (leanGroup) {
        const leanTarget = steerS * Math.min(1, Math.abs(speed) / 15) * 0.35;
        leanGroup.rotation.z += (leanTarget - leanGroup.rotation.z) * (1 - Math.exp(-8 * dt));
        // ROUND 9 (W): hard cap — the lean can never grow past 0.35 rad
        // (~20 deg), so a bike can never lean over onto its side.
        leanGroup.rotation.z = THREE.MathUtils.clamp(leanGroup.rotation.z, -0.35, 0.35);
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
    // ROUND 10: showRider() (re)builds the REAL skinned rider clone
    // for the selected character and plays its seated clip. It returns
    // false when the character's GLB is missing — then the rider stays
    // hidden (never force visible=true on an empty group).
    if (vehicle.rider.userData.showRider) vehicle.rider.userData.showRider(name);
    else {
      if (vehicle.rider.userData.applyCharacter) vehicle.rider.userData.applyCharacter(name);
      vehicle.rider.visible = true;
    }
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
  // ROUND 10: the bike rider gets off with the player (hidden while
  // parked) — hideRider() is the one path; the inline exit in
  // index.html must call it too (it used to skip this helper entirely,
  // which left the rider sitting on the parked bike).
  if (vehicle.rider) {
    if (vehicle.rider.userData.hideRider) vehicle.rider.userData.hideRider();
    else vehicle.rider.visible = false;
  }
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
