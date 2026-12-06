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
//              | 'bus' | 'rickshaw' | 'helicopter' | 'bicycle'
//              (helicopter + bicycle: ROUND 13 W1 — see the R13 section
//              at the bottom of the stats/handling tables)
//       color: hex number / CSS string (optional — each model has a default)
//       bounds: { minX, maxX, minZ, maxZ } (optional — defaults to the
//               Test 1 street bounds, x ±8, z ±61)
//       vehicleGLB: a preloaded GLTF scene (or null) — when present for
//               'helicopter'/'bicycle' the GLB is used instead of the
//               procedural placeholder (see registerVehicleGLB)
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
//           setHeadlights(on), // beam + lens colours; lightsOn state
//           toggleLights(),   // ROUND 12 (W10): flip headlights, returns new state
//           horn(),           // ROUND 12 (W10): plays the sound wired via
//                             //   setHornSound(() => audio.horn()); true/false
//           setDoors(open),   // ROUND 12 (W10): bus doors — true/false force,
//                             //   null = auto (open when stopped); doorsOpen 0..1
//           bodyGroup,        // ROUND 12 (W10): suspension group (bobs/pitches)
//           steerWheel,       // ROUND 12 (W10): 3D steering wheel spin ref
//           handlingProfile,  // ROUND 12 (W10): per-model handling table entry
//   VEHICLE_HANDLING / handlingProfile(model) — ROUND 12 (W10): per-model
//       steering feel (bike nimble, car stable, bus heavy/slow turning).
//   setHornSound(fn) — wire the page AudioSystem horn into vehicle.horn().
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
import { fuelTick, fuelTopSpeedMs } from './city-fuel.js'; // ROUND 13 (W5): fuel drain + empty-tank crawl
import { SkinnedClipPlayer } from './mixamo.js';
// ROUND 13 (W1): helicopter + bicycle model builders (procedural
// placeholders; the GLB swap in registerVehicleGLB replaces them when
// W0 delivers real GLBs — neither module imports vehicles.js, no cycle).
import { buildHelicopter, HELI_NODE_NAMES } from './city-helicopter.js';
import { buildBicycle, BICYCLE_NODE_NAMES } from './city-bicycle.js';
// ROUND 13 (W16/W27): Pakistani roster + GLB fleet swap.
import { FLEET_GLB_MAP, wireFleetGLBNodes } from './city-glb-fleet.js';
import { PK_VEHICLE_TYPES, PK_GLB_MAP, PK_VEHICLE_STATS, PK_VEHICLE_HANDLING,
  PK_VEHICLE_GEARS, PK_FUEL_TANK_MINUTES, PK_BLOB_SIZE, registerPKVehicles,
  buildPKVehicle, wirePKVehicleGLBNodes,
  SEMI_FUEL_TANK_MINUTES, SEMI_BLOB_SIZE, registerSemiVehicles } from './city-pkvehicles.js'; // R31 semis (worker 12 in-place tables — W02 P0/P1 NOT applied, they duplicate these)
// ROUND 13 (W15/W19/W20): ambulance / fire + garbage trucks / tractor + crane.
import { buildAmbulanceMeshes } from './city-rescue.js';
import { buildFireTruckMeshes, buildGarbageTruckMeshes } from './city-utility.js';
import { buildTractor, buildCraneTruck, attachCraneGLB, TRACTOR_STATS, CRANE_TRUCK_STATS,
  TRACTOR_HANDLING, CRANE_TRUCK_HANDLING } from './city-special.js';
// ROUND 13 (W48): framed bus doors for the GLB bus.
import { attachBusDoors, BUS_DOOR_PRESETS } from './city-npc-props.js';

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

/* ================= ROUND 13 (W1) — helicopter + bicycle spawn spots ===
   Verified CLEAR against the real world colliders (createWorld, 1315
   colliders — probe-r13-w1-spots.mjs, 2 Dec 2026):
   - HELI_PAD (118,-136): south of the runway (south edge -144), 8 m off
     it, 21.8 m from the nearest collider (windsock pole at 140,-138).
     The first choice (120,-160) sat ON a parked-plane AABB and was
     rejected. A helicopter takes off vertically, so it needs no runway.
   - BICYCLE_SPOTS: park plaza edge (176,-258, nearest collider 3.5 m),
     beach east (10,122) + beach west (-12,124), both clear. The park
     first choice (170,-262) sat on a bench collider and was rejected. */
export const HELI_PAD = { x: 118, z: -136, rotY: 0 };
export const BICYCLE_SPOTS = [
  { x: 176, z: -258, rotY: 0.4 },
  { x: 10, z: 122, rotY: -0.5 },
  { x: -12, z: 124, rotY: 0.5 },
];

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
  // ROUND 12 (W3): a real ALLOY rim — bright outer ring + dark inner
  // barrel + 5 spokes + hub + lug nuts (same 2-tri plane, 0 tris added;
  // the rim barrel mesh behind it supplies the metal).
  g.strokeStyle = '#d8d8de'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.stroke(); // rim ring
  g.fillStyle = '#26262e';
  g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();   // barrel
  g.strokeStyle = '#c8c8d0'; g.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.beginPath(); g.moveTo(32, 32);
    g.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke();
  }
  g.fillStyle = '#9a9aa2';
  g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();    // hub
  g.fillStyle = '#3a3a42';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.63;
    g.beginPath(); g.arc(32 + Math.cos(a) * 5, 32 + Math.sin(a) * 5, 1.6, 0, Math.PI * 2); g.fill();
  }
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
    name: 'Grand Tourer', model: 'coupe',
    color: 0x0f8a9d, // teal — matches the R31 teal GLB (was orange 0xff7a00)
    topSpeed: 220, accel: 19, handling: 0.9, price: 800, // "Faster Car" from the plan
  },
  // R31 (owner car refs 6 Dec 00:35 PKT): three new real-GLB cars, free
  // public (PUBLIC_VEHICLES + R14_W9_SPAWN_SPOTS below) — cars-notes §6.
  evWhite: {
    name: 'White Futuristic Sports', model: 'evWhite',
    color: 0xf2f2ee, // pearl white futuristic sports (ref: white i8-like)
    topSpeed: 200, accel: 17, handling: 0.85, price: 0,
  },
  evBlue: {
    name: 'Blue Futuristic Sports', model: 'evBlue',
    color: 0x1a5cff, // bright blue futuristic sports (ref: blue i8-like)
    topSpeed: 200, accel: 17, handling: 0.85, price: 0,
  },
  boxySuv: {
    name: 'Orange Off-Road SUV', model: 'boxySuv',
    color: 0xe86a10, // orange boxy off-road SUV (ref: Bronco-like)
    topSpeed: 150, accel: 11, handling: 0.6, price: 0,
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
  // ROUND 13 (W1): flyable helicopter (free — parked at the airport
  // helipad) + rideable bicycle (free — park + beach). The helicopter's
  // topSpeed is its FORWARD speed; vertical speed is climb-driven
  // (see update()'s helicopter branch: climb ±1 → ±6 m/s, max alt 60 m,
  // same ceiling as the plane).
  helicopter: {
    name: 'City Helicopter', model: 'helicopter',
    color: 0xf2f2ee, // white + orange livery (see city-helicopter.js)
    topSpeed: 90, accel: 6, handling: 0.8, price: 0,
  },
  bicycle: {
    name: 'City Bicycle', model: 'bicycle',
    color: 0x1e6fd9, // city blue frame
    topSpeed: 25, accel: 4, handling: 0.9, price: 0, // free — park + beach
  },
  // ROUND 13 (W15): ambulance — free, parked at the hospital bay.
  ambulance: {
    name: 'Ambulance', model: 'ambulance',
    color: 0xf2f2ee, // white
    topSpeed: 140, accel: 10, handling: 0.5, price: 0,
  },
  // ROUND 13 (W19): fire truck + garbage truck — free, public.
  firetruck: {
    name: 'Fire Truck', model: 'firetruck',
    color: 0xd21f26, // fire red
    topSpeed: 110, accel: 7, handling: 0.4, price: 0,
  },
  garbagetruck: {
    name: 'Garbage Truck', model: 'garbagetruck',
    color: 0x0e7a5f, // city green
    topSpeed: 90, accel: 6, handling: 0.4, price: 0,
  },
  // ROUND 13 (W20): tractor + crane truck — free, at the farm.
  tractor: { ...TRACTOR_STATS },
  craneTruck: { ...CRANE_TRUCK_STATS },
  // ROUND 14 (W9): transport gap — 6 new free public vehicles (owner
  // order 3 Dec ~12:12 PKT). All GLB-backed (FLEET_GLB_MAP); price 0 so
  // they spawn free at R14_W9_SPAWN_SPOTS like the PK roster, and
  // PUBLIC_VEHICLES keeps them out of the car shop.
  suv: {
    name: 'City SUV', model: 'suv',
    color: 0x2f6fd0, // blue SUV (Vinish GLB body colour is baked in)
    topSpeed: 140, accel: 10, handling: 0.55, price: 0,
  },
  hatchback: {
    name: 'City Hatchback', model: 'hatchback',
    color: 0xc40000, // red hatchback
    topSpeed: 150, accel: 11, handling: 0.65, price: 0,
  },
  schoolBus: {
    name: 'School Bus', model: 'schoolBus',
    color: 0xffc400, // yellow school bus (Mint GLB is yellow)
    topSpeed: 75, accel: 4.5, handling: 0.3, price: 0,
  },
  busDD: {
    name: 'Double-Decker Bus', model: 'busDD',
    color: 0x1e5fd6, // city blue double-decker
    topSpeed: 70, accel: 4.2, handling: 0.28, price: 0,
  },
  policeCar: {
    name: 'Police Car', model: 'policeCar',
    color: 0xf2f2ee, // white police car (Vinish GLB livery is baked in)
    topSpeed: 180, accel: 15, handling: 0.8, price: 0,
  },
  heliAirAmb: {
    name: 'Air Ambulance', model: 'heliAirAmb',
    color: 0xf2f2ee, // white + red air ambulance
    topSpeed: 95, accel: 6, handling: 0.8, price: 0,
  },
  heliWhite: { name: 'White Helicopter', model: 'heliWhite', color: 0xf2f2ee, topSpeed: 95, accel: 6, handling: 0.8, price: 0 },
  heliRed: { name: 'Red Rescue Helicopter', model: 'heliRed', color: 0xc40000, topSpeed: 90, accel: 6, handling: 0.8, price: 0 },
};

/* ================= ROUND 14 (W9) — helicopter models ====================
   Two drivable helicopters share ONE flight model (update()'s heli
   branch, the exit gate, the climb input, the heli panel): the base
   'helicopter' (vinish-heli.glb) and 'heliAirAmb' (vinish-heli-airamb.glb).
   Every `model === 'helicopter'` check in this file goes through
   isHeliModel() so the second heli flies exactly like the first. */
export const HELI_MODELS = new Set(['helicopter', 'heliAirAmb', 'heliWhite', 'heliRed']);
export function isHeliModel(model) { return HELI_MODELS.has(model); }

/* ROUND 14 (W9) — fuel tank minutes for the new ground vehicles
   (city-fuel.js reads vehicle.fuelTankMinutes; same class values as
   the PK table: cars/vans 10 min, buses 12 min). */
export const R14_W9_FUEL_TANK_MINUTES = {
  suv: 10, hatchback: 10, policeCar: 10, schoolBus: 12, busDD: 12,
  evWhite: 10, evBlue: 10, boxySuv: 10, // R31 new cars (cars-notes §6)
};

/* ================= ROUND 14 (W9) — new-vehicle spawn spots ==============
   Free public spawns (same pattern as HELI_PAD / PK_SPAWN_SPOTS).
   Spots were checked against the real world colliders + parked cars +
   each other by the R14-W9 harness (check-r14-w9-transport.mjs):
   - suv (120,20): mall lot, between the wagon (100,20) and hi-roof
     (160,20) PK spots, clear of the parked-car rows at z 28/38.
   - hatchback (130,44): mall lot south row, between the parked cars
     at (122,48) and (138,48) and 6 m south of the parked row at z 38
     (first choice (140,44) sat on the parked car at (138,48) — the
     R14-W9 harness caught it, moved 10 m west).
   - schoolBus (190,8): EW avenue south shoulder, nose west, clear of
     the parked cars at (-42,10) / (42,10) and the bus-stop tree (60,8).
     R15F W17: moved from (-20,8) — the old spot sat inside the downtown
     census frustum (10,549 tris in frame); the new spot is ~160 m behind
     that camera, midway between the avenue tree trunks at x 180 and 200,
     40 m east of the busDD (150,8), same road / shoulder / orientation.
   - busDD (150,8): EW avenue south shoulder, nose west, 11.14 m long
     — the clear gap between the avenue tree trunks at x 140 and x 160
     (first choice (-120,8) sat on the 3.4 m blocks at (-132,10) /
     (-118,10); second choice (110,8) clipped a 0.5 m post at
     (107.5,7.5) — both caught by the R14-W9 harness).
   - policeCar (-80,45): police-station forecourt, nose east toward the
     station at (-65,55).
   - heliAirAmb (96,-136): second airport helipad, 22 m west of HELI_PAD
     (118,-136), clear of the windsock pole (140,-138). */
export const R14_W9_SPAWN_SPOTS = [
  { model: 'suv', x: 120, z: 20, rotY: 0 },
  { model: 'hatchback', x: 130, z: 44, rotY: 0 },
  { model: 'schoolBus', x: 190, z: 8, rotY: -Math.PI / 2 },
  { model: 'busDD', x: 150, z: 8, rotY: -Math.PI / 2 },
  { model: 'policeCar', x: -80, z: 45, rotY: Math.PI / 2 },
  { model: 'heliAirAmb', x: 96, z: -136, rotY: 0 },
  // R31 new cars (cars-notes §6): mall lot, clear of parked rows z 28/38/48
  // and of the suv spot (120,20) / hatchback (130,44).
  { model: 'evWhite', x: 140, z: 20, rotY: 0 },
  { model: 'evBlue', x: 150, z: 20, rotY: 0 },
  { model: 'boxySuv', x: 140, z: 44, rotY: 0 },
];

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

/* ================= Per-vehicle handling (ROUND 12, W10) ================
   VEHICLE_STATS.handling alone was too weak a knob: update() used ONE
   global maxTurnRateRad() cap and one steer-ease curve for every model,
   so the bus turned almost like a car at the cap and the bike barely
   felt nimbler. Each model now gets its own feel:
     turnScale     — multiplies the base turn rate (nimble > 1, heavy < 1)
     capScale      — multiplies the speed-sensitive max turn-rate cap
     steerEase     — steer easing rate at standstill (halved at top speed)
     suspension    — body-bob amplitude in metres at speed (see update())
     steerWheelMax — 3D steering-wheel spin in radians at full lock
                     (0 = no wheel mesh: bike handlebar + lean, rickshaw
                     handlebar)
   Bus full lock at 60 km/h ≈ 0.28 rad/s (~60 m radius, heavy/slow);
   bike ≈ 0.58 rad/s; sedan ≈ 0.50 rad/s. */
export const VEHICLE_HANDLING = {
  bike:     { turnScale: 1.30, capScale: 1.15, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  sedan:    { turnScale: 1.00, capScale: 1.00, steerEase: 6.0, suspension: 0.025, steerWheelMax: 0.9 },
  taxi:     { turnScale: 1.05, capScale: 1.00, steerEase: 6.0, suspension: 0.025, steerWheelMax: 0.9 },
  sports:   { turnScale: 1.15, capScale: 1.10, steerEase: 6.5, suspension: 0.020, steerWheelMax: 0.9 },
  coupe:    { turnScale: 1.20, capScale: 1.10, steerEase: 6.5, suspension: 0.020, steerWheelMax: 0.9 },
  truck:    { turnScale: 0.75, capScale: 0.80, steerEase: 4.5, suspension: 0.035, steerWheelMax: 1.1 },
  bus:      { turnScale: 0.55, capScale: 0.55, steerEase: 3.5, suspension: 0.045, steerWheelMax: 1.2 },
  rickshaw: { turnScale: 1.15, capScale: 1.05, steerEase: 6.5, suspension: 0.030, steerWheelMax: 0 },
  // ROUND 13 (W1): the helicopter yaws at hover (no speed needed — a heli
  // turns on the spot), so its steerEase is about response, not road feel;
  // the bicycle is as nimble as the motorbike (same lean, slower top).
  helicopter: { turnScale: 1.00, capScale: 1.00, steerEase: 5.0, suspension: 0.010, steerWheelMax: 0 },
  bicycle:  { turnScale: 1.25, capScale: 1.10, steerEase: 7.0, suspension: 0.015, steerWheelMax: 0 },
  // ROUND 13 (W15/W19/W20)
  ambulance: { turnScale: 0.75, capScale: 0.80, steerEase: 4.5, suspension: 0.035, steerWheelMax: 1.1 },
  firetruck: { turnScale: 0.7, capScale: 0.75, steerEase: 4.0, suspension: 0.04, steerWheelMax: 1.2 },
  garbagetruck: { turnScale: 0.65, capScale: 0.7, steerEase: 4.0, suspension: 0.045, steerWheelMax: 1.2 },
  tractor: { ...TRACTOR_HANDLING },
  craneTruck: { ...CRANE_TRUCK_HANDLING },
  // ROUND 14 (W9): bus-heavy / car-nimble, same feel as their class.
  suv:        { turnScale: 1.00, capScale: 1.00, steerEase: 6.0, suspension: 0.025, steerWheelMax: 0.9 },
  // R31 new cars (cars-notes §6): sports-car feel for the EVs, SUV feel for the boxy 4x4.
  evWhite:    { turnScale: 1.15, capScale: 1.10, steerEase: 6.5, suspension: 0.020, steerWheelMax: 0.9 },
  evBlue:     { turnScale: 1.15, capScale: 1.10, steerEase: 6.5, suspension: 0.020, steerWheelMax: 0.9 },
  boxySuv:    { turnScale: 0.95, capScale: 0.95, steerEase: 5.5, suspension: 0.030, steerWheelMax: 0.9 },
  hatchback:  { turnScale: 1.05, capScale: 1.00, steerEase: 6.0, suspension: 0.025, steerWheelMax: 0.9 },
  schoolBus:  { turnScale: 0.55, capScale: 0.55, steerEase: 3.5, suspension: 0.045, steerWheelMax: 1.2 },
  busDD:      { turnScale: 0.55, capScale: 0.55, steerEase: 3.5, suspension: 0.045, steerWheelMax: 1.2 },
  policeCar:  { turnScale: 1.15, capScale: 1.10, steerEase: 6.5, suspension: 0.020, steerWheelMax: 0.9 },
  heliAirAmb: { turnScale: 1.00, capScale: 1.00, steerEase: 5.0, suspension: 0.010, steerWheelMax: 0 },
  heliWhite: { turnScale: 1.00, capScale: 1.00, steerEase: 5.0, suspension: 0.010, steerWheelMax: 0 },
  heliRed: { turnScale: 1.00, capScale: 1.00, steerEase: 5.0, suspension: 0.010, steerWheelMax: 0 },
};
// ROUND 13 (W16 P1): merge the 11 Pakistani-roster entries into the live tables.
registerPKVehicles(VEHICLE_STATS, VEHICLE_HANDLING, VEHICLE_GEARS);
// R31 (worker 12 in-place SEMI_* tables): merge the 5 semi rigs the same way.
registerSemiVehicles(VEHICLE_STATS, VEHICLE_HANDLING, VEHICLE_GEARS);
export function handlingProfile(model) {
  return VEHICLE_HANDLING[model] || VEHICLE_HANDLING.sedan;
}

/* ================= ROUND 13 (W1) — plane steering in 2D (W11 spec) ====
   ROOT CAUSE (verified in index.html): the DRIVE branch transforms the
   steer input through screenSteerToCarSteer() when viewMode === '2d'
   (index.html ~L5638), but the FLY branch passes the raw joystick steer
   straight into plane.update() (~L5540) — so in the north-up 2D top-down
   view the plane steers car-relative and reads BACKWARDS whenever it
   heads south/west (the plane's right = screen-left when heading south).
   The plane code itself is correct (steer +1 = the plane's right, same
   sign as the cars); only the 2D input mapping was missing.
   FIX: index.html applies screenSteerToPlaneSteer() to the fly steer in
   2D mode (patch spec P4 in r13-w1-notes.md) — the SAME proportional
   screen-relative transform as screenSteerToCarSteer (desired heading
   east/west ±PI/2, gain 1.5, clamped, scaled by input magnitude), so the
   plane turns toward the screen side pressed, straightening as it gets
   there. It covers ground taxiing too (same input path). The transform
   only remaps the input; city-plane.js turn rates are untouched.
   PURE — proven in check-r13-w1-vehicles.mjs (heading south, yaw 0:
   raw steer +1 turns the nose screen-left; transformed steer +1 turns
   it screen-right). */
function _wrapRad(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function screenSteerToPlaneSteer(steerScreen, yaw) {
  if (!steerScreen) return 0;
  const desiredYaw = steerScreen > 0 ? Math.PI / 2 : -Math.PI / 2;
  const err = _wrapRad(desiredYaw - yaw);
  return THREE.MathUtils.clamp(-err * 1.5, -1, 1) * Math.min(1, Math.abs(steerScreen));
}

/* ================= ROUND 13 (W1) — GLB vehicle swap (W0 delivery) ====
   The FINAL helicopter/bicycle models are real GLBs sourced by W0
   (Mint/Vinish/Sketchfab shortlist — owner order 2 Dec ~22:40 PKT).
   The procedural builders in city-helicopter.js / city-bicycle.js are
   PLACEHOLDERS; this registry swaps them for GLBs WITHOUT touching the
   physics, enter/exit, rotor or pedal animation (those drive the refs
   below, whichever model built them).
   USAGE (index.html patch spec P8, once at boot after the GLTFLoader
   preload — same pattern as characterGLBs):
     registerVehicleGLB('helicopter', gltf.scene, {
       scale: 1.0, nodes: { mainRotor: 'MainRotor', tailRotor: 'TailRotor' } });
     registerVehicleGLB('bicycle', gltf.scene, {
       scale: 1.0, nodes: { wheelFront: 'WheelFront', wheelRear: 'WheelRear',
                            crank: 'Crank', seat: 'Seat' } });
   createVehicle() checks the registry FIRST (or options.vehicleGLB for a
   one-off scene) and clones the GLB scene — clone() shares geometry, so
   the one heli / three bicycles cost no extra geometry memory. Node
   wiring: exact manifest names win; fuzzy fallback matches names
   containing 'rotor' / 'wheel' / 'crank' / 'pedal' (main rotor = the
   rotor node with the longest bounding-box span; front wheel = max
   local z). A missing node degrades that ONE animation (recorded on
   vehicle.glbMissing) and never throws. A failed GLB load simply never
   registers, and the placeholder builds instead — a vehicle is never
   missing. Manifest fields W0 must supply per vehicle: file path,
   licence, scale, node names, forward axis ('+z' default — a rotY
   correction from opts.forwardAxis is applied otherwise), real size,
   and the bicycle's wheel axle direction (opts.wheelAxis 'x' default,
   'z' when the GLB models its wheels axle-along-Z). */
const _vehicleGLBs = new Map(); // model -> { scene, scale, nodes, forwardAxis, wheelAxis }
export function registerVehicleGLB(model, scene, opts = {}) {
  if (!model || !scene || !scene.isGroup && !scene.isObject3D) return false;
  _vehicleGLBs.set(model, {
    scene,
    scale: opts.scale !== undefined ? opts.scale : 1,
    nodes: opts.nodes || {},
    forwardAxis: opts.forwardAxis || '+z',
    wheelAxis: opts.wheelAxis || 'x',
  });
  return true;
}
export function getRegisteredVehicleGLB(model) {
  return _vehicleGLBs.get(model) || null;
}
export function clearVehicleGLB(model) {
  if (model) return _vehicleGLBs.delete(model);
  _vehicleGLBs.clear();
  return true;
}
// Find one node by exact name, then by fuzzy substring (case-insensitive).
function _findGLBNode(root, exact, fuzzy) {
  if (!root) return null;
  if (exact) {
    let found = null;
    root.traverse((o) => { if (!found && o.name === exact) found = o; });
    if (found) return found;
  }
  if (fuzzy) {
    const hits = [];
    root.traverse((o) => {
      if (o.name && o.name.toLowerCase().includes(fuzzy)) hits.push(o);
    });
    return hits.length ? hits[0] : null;
  }
  return null;
}
function _nodeSpan(node) {
  try {
    const box = new THREE.Box3().setFromObject(node);
    const size = new THREE.Vector3();
    box.getSize(size);
    return Math.max(size.x, size.y, size.z);
  } catch (e) { return 0; }
}
// Wire the animation nodes of a cloned GLB scene. Returns refs in the
// same shape the procedural builders return, plus glbMissing[] (names of
// animations that could not be wired — recorded, never fatal).
export function wireVehicleGLBNodes(model, root, nodeSpec = {}) {
  const refs = {
    mainRotor: null, tailRotor: null, crankGroup: null,
    wheels: [], frontPivots: [], wheelRadius: 0.35,
    glbMissing: [],
  };
  if (isHeliModel(model)) {
    // Main rotor: exact name, else any 'rotor' node with the LONGEST span
    // (the main rotor dwarfs the tail rotor); tail rotor: exact, else a
    // 'rotor' node whose name also contains 'tail', else the other rotor.
    let rotors = [];
    root.traverse((o) => {
      if (o.name && o.name.toLowerCase().includes('rotor')) rotors.push(o);
    });
    refs.mainRotor = _findGLBNode(root, nodeSpec.mainRotor, null)
      || (rotors.length ? rotors.reduce((a, b) => (_nodeSpan(a) >= _nodeSpan(b) ? a : b)) : null);
    refs.tailRotor = _findGLBNode(root, nodeSpec.tailRotor, null)
      || rotors.find((r) => r !== refs.mainRotor && r.name.toLowerCase().includes('tail'))
      || rotors.find((r) => r !== refs.mainRotor) || null;
    if (!refs.mainRotor) refs.glbMissing.push('mainRotor');
    if (!refs.tailRotor) refs.glbMissing.push('tailRotor');
  }
  if (model === 'bicycle') {
    const wf = _findGLBNode(root, nodeSpec.wheelFront, 'wheel')
      || null;
    // Fuzzy 'wheel' hits the first wheel only — find BOTH wheels by
    // scanning all wheel-named nodes and splitting by local z.
    const wheelNodes = [];
    root.traverse((o) => {
      if (o.name && o.name.toLowerCase().includes('wheel')) wheelNodes.push(o);
    });
    let front = _findGLBNode(root, nodeSpec.wheelFront, null);
    let rear = _findGLBNode(root, nodeSpec.wheelRear, null);
    if ((!front || !rear) && wheelNodes.length >= 2) {
      const sorted = [...wheelNodes].sort((a, b) => b.position.z - a.position.z);
      front = front || sorted[0];
      rear = rear || sorted[sorted.length - 1];
    } else if (wheelNodes.length === 1) {
      front = front || wheelNodes[0];
    }
    if (front) { refs.wheels.push(front); refs.frontPivots.push(front); }
    if (rear) refs.wheels.push(rear);
    if (!front || !rear) refs.glbMissing.push('wheels');
    refs.crankGroup = _findGLBNode(root, nodeSpec.crank, 'crank')
      || _findGLBNode(root, null, 'pedal');
    if (!refs.crankGroup) refs.glbMissing.push('crank');
    // Wheel radius from the front wheel's bounding span (fallback 0.35).
    if (front) {
      try {
        const box = new THREE.Box3().setFromObject(front);
        const size = new THREE.Vector3();
        box.getSize(size);
        refs.wheelRadius = Math.max(0.2, Math.min(0.5, Math.max(size.x, size.y) / 2));
      } catch (e) { /* keep 0.35 */ }
    }
  }
  return refs;
}

/* ================= Horn sound hook (ROUND 12, W10) ====================
   The horn SOUND lives in the page's AudioSystem (police.js, horn():
   two-tone 370+466 Hz; KeyH already calls audio.horn() in index.html).
   This module never creates an AudioContext. The coordinator/W5 wires
   it once: setHornSound(() => audio.horn()). vehicle.horn() then
   plays it and returns true; with nothing wired it returns false
   (harness-safe, no crash). */
let _hornSound = null;
export function setHornSound(fn) {
  _hornSound = typeof fn === 'function' ? fn : null;
}

// ROUND 12 (W10) — headlight lens colours: bright (on) vs dim (off).
// The off colour is a dull grey-yellow / dark red, so OFF reads as
// unlit glass in daylight (the beam alone is invisible by day).
export const HEAD_ON = 0xfff6c8, HEAD_OFF = 0x555548;
export const TAIL_ON = 0xff2020, TAIL_OFF = 0x4a0d0d;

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

  // ROUND 13 (W1) — bicycle pedalling overlay. Post-mixer, same pattern
  // as applyRideFit (the mixer rewrites the bones next frame, so this
  // never accumulates): the thighs counter-rotate with the crank angle
  // (left/right in opposite phase, like real pedalling) and the shins
  // follow at half amplitude. Called from vehicle.update() for the
  // bicycle only, right after the clip player tick. No-op without a rig
  // (never throws); the crank + pedals on the bicycle itself always turn
  // even if the rider has no GLB.
  function applyPedal(angle) {
    if (!currentInstance || !currentInstance.rig) return;
    const rig = currentInstance.rig;
    const s1 = Math.sin(angle), s2 = Math.sin(angle + Math.PI);
    _rideQ.setFromAxisAngle(_rideX, 0.45 * s1);
    if (rig.LeftUpLeg) rig.LeftUpLeg.quaternion.multiply(_rideQ);
    _rideQ.setFromAxisAngle(_rideX, 0.45 * s2);
    if (rig.RightUpLeg) rig.RightUpLeg.quaternion.multiply(_rideQ);
    _rideQ.setFromAxisAngle(_rideX, -0.35 * s1);
    if (rig.LeftLeg) rig.LeftLeg.quaternion.multiply(_rideQ);
    _rideQ.setFromAxisAngle(_rideX, -0.35 * s2);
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
  rider.userData._applyPedal = applyPedal; // ROUND 13 (W1): bicycle pedalling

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
  // ROUND 12 (W10): light materials + wheel pivots + steering wheel,
  // collected here so createVehicle/update can drive them.
  //   lightMats.head / .tail — MeshBasicMaterials of every headlight /
  //     taillight lens (setHeadlights swaps their colour, so the toggle
  //     is visible in daylight too, not just as the beam at night).
  //   wheelPivots — every wheel pivot group (front + rear); createVehicle
  //     keeps these on `group` while the body goes into `bodyGroup`, so
  //     the suspension bob moves the body, not the wheels.
  //   steerWheelSpin — the spinning part of the 3D steering wheel
  //     (null for bike/rickshaw: handlebar + lean instead).
  //   busDoor — sliding door panels of the drivable bus (null otherwise).
  const lightMats = { head: [], tail: [] };
  const wheelPivots = [];
  let steerWheelSpin = null;
  let busDoor = null;
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = wheelPivots;
  // ROUND 12 (W10): 3D steering wheel — torus rim + 3 spokes + hub on
  // a tilted mount at the driver seat; the inner `spin` group is what
  // update() rotates with the steering. x = driver side (-0.55 cars,
  // -0.7 bus), y/z = wheel height / column position per model.
  function addSteeringWheel(x, y, z) {
    const mount = new THREE.Group();
    mount.position.set(x, y, z);
    mount.rotation.x = -0.45; // tilted toward the driver, like a column
    const spin = new THREE.Group();
    mount.add(spin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18), darkMat);
    rim.castShadow = true;
    spin.add(rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), darkMat);
      spoke.position.set(0, -0.1, 0);
      spoke.rotation.z = (i / 3) * Math.PI * 2;
      // rotate each spoke about the wheel centre: offset then rotate
      spoke.position.set(Math.sin((i / 3) * Math.PI * 2) * 0.1, -Math.cos((i / 3) * Math.PI * 2) * 0.1, 0);
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), darkMat);
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    // Column from the dash to the wheel.
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), darkMat);
    column.rotation.x = 1.1;
    column.position.set(0, -0.12, -0.12);
    mount.add(column);
    group.add(mount);
    steerWheelSpin = spin;
    group.userData.steerWheelSpin = spin;
    return spin;
  }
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

  // ROUND 12 (W3 — real look): curved profile prism. A smooth side
  // silhouette (SplineCurve through (length, height) control points,
  // rear -> over the top -> nose) extruded across the body width.
  // ~64 tris (16 samples) vs 12 for a box — the curved silhouette,
  // sloped hood and roofline are what make a car read as a real car
  // instead of a box. No bevel (it would triple the tris); the roof
  // panel, arches and skirts give the edge read instead. Shape X is
  // the length (front +z), shape Y the height; the closing edge of the
  // shape is the straight underside. The prism is added to `group`
  // like any other part mesh.
  function profilePrism(points, width, mat, samples = 16) {
    // Centripetal Catmull-Rom: no overshoot past the control points
    // (the uniform spline bulged ~0.11 m past the nose/tail). The
    // clamp is a second guard — the silhouette never leaves the
    // control-point box, so bumpers/plates/lights stay on the nose.
    const v3 = points.map(([z, y]) => new THREE.Vector3(z, y, 0));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal');
    let minZ = Infinity, maxZ = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [z, y] of points) {
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const pts = curve.getPoints(samples).map((p) => new THREE.Vector2(
      THREE.MathUtils.clamp(p.x, minZ, maxZ),
      THREE.MathUtils.clamp(p.y, minY, maxY)));
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, steps: 1 });
    geo.rotateY(-Math.PI / 2); // shape X (length) -> world +z; extrusion -> world -x
    geo.translate(width / 2, 0, 0);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    group.add(m);
    return m;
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
  // ROUND 12 (W3, fix): a thin STALK joins each mirror to the cabin —
  // without it the mirrors float in mid-air beside the glasshouse.
  function addMirrorsDoorLines(mirrorX, mirrorY, mirrorZ, doorX, doorY, doorZ, doorLen) {
    for (const s of [-1, 1]) {
      addBox(0.1, 0.14, 0.2, darkMat, s * mirrorX, mirrorY, mirrorZ, false);
      addBox(0.22, 0.03, 0.05, darkMat, s * (mirrorX - 0.1), mirrorY, mirrorZ, false);
      addBox(0.03, 0.06, doorLen, darkMat, s * doorX, doorY, doorZ, false);
    }
  }

  // ROUND 12 (W3, fix): body-colour B-PILLAR strips on the glasshouse
  // sides — they split the one big black glass slab into front + rear
  // side windows, like a real car. glassHalfW = glasshouse half-width.
  function addPillars(glassHalfW, y = 0.88, h = 0.42, z = -0.25) {
    for (const s of [-1, 1]) {
      addBox(0.05, h, 0.12, bodyMat, s * (glassHalfW + 0.005), y, z, false);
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

  function addWheel(x, z, radius, front) {
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.3, 18), darkMat,
    );
    tyre.rotation.z = Math.PI / 2; // cylinder axis → across the car (Test 1 style)
    tyre.castShadow = true;
    pivot.add(tyre);
    // ROUND 12 (W3 — real look): a REAL alloy rim, not a black disc.
    // Metallic rim barrel (child of the tyre so it spins with it),
    // 0.02 m proud of the tyre face on each side, + the 5-spoke
    // texture faces (scaled to sit INSIDE the rim barrel) + the hub
    // circle drawn in the texture. The tyre stays black; the face
    // reads silver.
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, 0.32, 8), rimMat,
    );
    tyre.add(rim);
    // Round-4 (Worker C): SPOKED wheel faces — a 5-spoke texture plane on
    // each wheel face, also a child of the tyre so the spokes spin with
    // the wheel. 2 tris per face; the rim barrel frames them.
    for (const sy of [-1, 1]) {
      const sp = new THREE.Mesh(spokePlaneGeo, spokeMat);
      sp.rotation.x = Math.PI / 2; // plane normal -> along the axle
      sp.position.y = sy * 0.17;
      sp.scale.setScalar(radius * 1.15);
      tyre.add(sp);
    }
    group.add(pivot);
    wheels.push(tyre);
    wheelPivots.push(pivot); // ROUND 12 (W10): suspension reparenting
    if (front) frontPivots.push(pivot);
    return pivot;
  }

  function addLights(frontZ, rearZ, y = 0.52) {
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    lightMats.head.push(headMat); // ROUND 12 (W10): lights toggle
    lightMats.tail.push(tailMat);
    for (const s of [-1, 1]) {
      addBox(0.42, 0.14, 0.06, headMat, s * 0.6, y, frontZ, false);
      // ROUND 12 (W3): thin LED daytime strip directly on top of each
      // headlight (y+0.085 touches the headlight's top edge) — the
      // bright line that makes modern headlights read at a glance.
      // (At y+0.10 it floated above the low sports nose as a separate
      // white wedge.)
      addBox(0.42, 0.035, 0.06, headMat, s * 0.6, y + 0.085, frontZ, false);
      addBox(0.42, 0.12, 0.06, tailMat, s * 0.6, y + 0.03, rearZ, false);
    }
  }

  // ROUND 12 (W3): full-width tail light bar (sports/coupe) — one red
  // bar joining the two tail lamps across the tail.
  function addTailBar(rearZ, y = 0.55, w = 1.5) {
    addBox(w, 0.09, 0.05, new THREE.MeshBasicMaterial({ color: 0xff2020 }),
      0, y, rearZ, false);
  }

  // ROUND 12 (W3): side skirts (dark sill under the doors) + chrome
  // door handles — the two small details that stop the flank reading
  // as a flat painted slab. halfW = body half-width, y = sill height.
  function addSkirtsHandles(halfW, y = 0.32, len = 2.6, handleY = 0.72, handleZ = -0.1) {
    for (const s of [-1, 1]) {
      addBox(0.07, 0.12, len, darkMat, s * (halfW + 0.01), y, 0, false);
      addBox(0.04, 0.03, 0.18, chromeMat, s * (halfW + 0.03), handleY, handleZ, false);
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

  // ROUND 13 (W15/W19): ambulance + fire/garbage trucks build from their own modules.
  if (model === 'ambulance') {
    const r = buildAmbulanceMeshes(THREE, { bodyMat, glassMat, darkMat });
    return { ...r, glbMissing: [] };
  }
  if (model === 'firetruck') {
    const r = buildFireTruckMeshes(THREE, { bodyMat, glassMat, darkMat });
    return { ...r, glbMissing: [] };
  }
  if (model === 'garbagetruck') {
    const r = buildGarbageTruckMeshes(THREE, { bodyMat, glassMat, darkMat });
    return { ...r, glbMissing: [] };
  }
  if (model === 'truck') {
    // Long cargo truck: cab up front, open bed behind. Bigger wheels.
    wheelRadius = 0.44;
    // ROUND 12 (W3): the cab is a curved profile prism now — sloped
    // nose, flat roof — with a glass windshield prism set into the
    // slope, instead of a box cab + flat glass slab.
    profilePrism([
      [0.90, 0.30], [0.92, 0.95], [1.10, 1.02], [2.30, 0.98],
      [2.48, 0.55], [2.50, 0.30],
    ], 2.0, bodyMat);
    profilePrism([
      [1.18, 0.96], [1.32, 1.26], [1.98, 1.26], [2.34, 0.70],
    ], 1.7, glassMat, 8);
    addBox(1.9, 0.08, 1.3, bodyMat, 0, 1.28, 1.55);           // cab roof — ROUND 12 (W3, fix): shortened so it no longer overhangs the windshield like a visor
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
    addSteeringWheel(-0.55, 1.05, 1.6); // ROUND 12 (W10): steering wheel
    return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.5) };
  }

  if (model === 'taxi') {
    // Sedan shape + roof TAXI sign.
    // ROUND 12 (W3): curved profile body — sloped hood, beltline,
    // tail — + a curved glasshouse with a body-coloured roof, instead
    // of the box body + box cabin. Same footprint (1.85 x 4.2).
    profilePrism([
      [-2.10, 0.30], [-2.12, 0.52], [-2.05, 0.68], [-1.55, 0.76],
      [-0.90, 0.78], [0.60, 0.78], [1.30, 0.74], [1.85, 0.62],
      [2.08, 0.48], [2.10, 0.30],
    ], 1.85, bodyMat);
    profilePrism([
      [-1.30, 0.74], [-1.15, 1.05], [-0.20, 1.22], [0.55, 1.18], [1.15, 0.76],
    ], 1.5, glassMat, 12);
    addBox(1.55, 0.08, 2.0, bodyMat, 0, 1.25, -0.2); // roof
    addBox(0.9, 0.22, 0.4, new THREE.MeshBasicMaterial({ color: 0xffe95e }),
      0, 1.42, -0.2, false); // lit TAXI sign
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    addGrille(2.12);
    addPillars(0.75, 0.97, 0.46, -0.25);
    addSkirtsHandles(0.925);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
    addBumpers(2.12, -2.12);
    addExhaust(-2.12);
    addPlate('GCC 202', -2.12);
    addSteeringWheel(-0.55, 0.95, 0.75); // ROUND 12 (W10): steering wheel
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'sedan') {
    // ROUND 12 (W3): curved profile body + glasshouse (as the taxi).
    profilePrism([
      [-2.10, 0.30], [-2.12, 0.52], [-2.05, 0.68], [-1.55, 0.76],
      [-0.90, 0.78], [0.60, 0.78], [1.30, 0.74], [1.85, 0.62],
      [2.08, 0.48], [2.10, 0.30],
    ], 1.85, bodyMat);
    profilePrism([
      [-1.30, 0.74], [-1.15, 1.05], [-0.20, 1.22], [0.55, 1.18], [1.15, 0.76],
    ], 1.5, glassMat, 12);
    addBox(1.55, 0.08, 2.0, bodyMat, 0, 1.25, -0.2); // roof
    addWheel(-0.85, 1.4, 0.34, true);
    addWheel(0.85, 1.4, 0.34, true);
    addWheel(-0.85, -1.4, 0.34, false);
    addWheel(0.85, -1.4, 0.34, false);
    addLights(2.12, -2.12);
    addGrille(2.12);
    addPillars(0.75, 0.97, 0.46, -0.25);
    addSkirtsHandles(0.925);
    addMirrorsDoorLines(0.98, 0.98, 0.85, 0.94, 0.55, -0.1, 1.7);
    addArch(-0.85, 1.4, 0.34); addArch(0.85, 1.4, 0.34);
    addArch(-0.85, -1.4, 0.34); addArch(0.85, -1.4, 0.34);
    addBumpers(2.12, -2.12);
    addExhaust(-2.12);
    addPlate('GCC 101', -2.12);
    addSteeringWheel(-0.55, 0.95, 0.75); // ROUND 12 (W10): steering wheel
    return { group, wheels, frontPivots, wheelRadius: 0.34, beam: addHeadlightBeam(2.1) };
  }

  if (model === 'coupe') {
    // Sleek low coupe: lower body, swept cabin, spoiler.
    // ROUND 12 (W3): curved profile body + fastback glasshouse (as the
    // sports, slightly taller roof) + full-width tail light bar.
    profilePrism([
      [-2.15, 0.30], [-2.17, 0.50], [-2.05, 0.62], [-1.75, 0.68], [-1.45, 0.74],
      [-1.15, 0.70], [-0.50, 0.72], [0.80, 0.70], [1.15, 0.72], [1.45, 0.74],
      [1.75, 0.60], [2.05, 0.50], [2.13, 0.34],
    ], 1.9, bodyMat);
    profilePrism([
      [-1.45, 0.68], [-1.05, 1.06], [-0.10, 1.12], [0.50, 1.06], [1.10, 0.70],
    ], 1.45, glassMat, 12);
    addBox(1.5, 0.07, 1.7, bodyMat, 0, 1.14, -0.35); // roof
    // ROUND 12 (W3, fix): spoiler seated on the tail (y 0.70 + struts)
    // instead of floating; fender bulges in the profile replace the
    // arch shells (same fix as the sports car).
    addBox(1.8, 0.07, 0.4, darkMat, 0, 0.70, -2.10, false); // spoiler
    addBox(0.06, 0.10, 0.06, darkMat, -0.6, 0.65, -2.10, false); // strut L
    addBox(0.06, 0.10, 0.06, darkMat, 0.6, 0.65, -2.10, false); // strut R
    addWheel(-0.85, 1.45, 0.36, true);
    addWheel(0.85, 1.45, 0.36, true);
    addWheel(-0.85, -1.45, 0.36, false);
    addWheel(0.85, -1.45, 0.36, false);
    addLights(2.15, -2.15, 0.47);
    addTailBar(-2.15, 0.53);
    addGrille(2.15, 0.47);
    addPillars(0.725, 0.90, 0.42, -0.25);
    addSkirtsHandles(0.95, 0.30, 2.7, 0.68, -0.35);
    addMirrorsDoorLines(1.0, 0.9, 0.6, 0.96, 0.5, -0.35, 1.7);
    addBumpers(2.15, -2.15, 0.4);
    addExhaust(-2.15);
    addPlate('GCC 404', -2.15);
    addSteeringWheel(-0.55, 0.95, 0.75); // ROUND 12 (W10): steering wheel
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
    // ROUND 12 (W3): window PILLARS — thin body-colour strips over the
    // glass band so the side reads as separate windows, not one long
    // black slab. Full row on the left; on the kerb side the row stops
    // short of the door (z 2.65..4.15). Planes (2 tris each), just
    // proud of the glass.
    {
      const pillarGeo = new THREE.PlaneGeometry(0.09, 0.9);
      const pillarL = [-3.9, -2.8, -1.7, -0.6, 0.5, 1.6, 2.7, 3.8];
      const pillarR = [-3.9, -2.8, -1.7, -0.6, 0.5, 1.6];
      for (const z of pillarL) {
        const p = new THREE.Mesh(pillarGeo, bodyMat);
        p.position.set(-1.27, 1.95, z); p.rotation.y = -Math.PI / 2;
        group.add(p);
      }
      for (const z of pillarR) {
        const p = new THREE.Mesh(pillarGeo, bodyMat);
        p.position.set(1.27, 1.95, z); p.rotation.y = Math.PI / 2;
        group.add(p);
      }
      // Split windshield: centre pillar down the front glass.
      const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.0), bodyMat);
      wp.position.set(0, 1.95, 5.01);
      group.add(wp);
    }
    // ROUND 12 (W3): roof air-con pod (every city bus has one) +
    // fog lights + rear engine vents + door frame strips.
    addBox(1.6, 0.22, 3.2, whiteMat, 0, 2.68, -0.5);           // AC pod
    for (const s of [-1, 1]) {
      const fogMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
      lightMats.head.push(fogMat); // ROUND 12 (W10): lights toggle
      addBox(0.2, 0.1, 0.06, fogMat,
        s * 0.8, 0.45, 5.03, false);                            // fog lights
      addBox(0.04, 1.9, 0.08, bodyMat, 1.28, 1.3, s > 0 ? 4.2 : 2.6, false); // door frame
    }
    addBox(1.2, 0.06, 0.04, darkMat, 0, 1.0, -5.03, false);    // engine vents
    addBox(1.2, 0.06, 0.04, darkMat, 0, 1.2, -5.03, false);
    // Destination sign above the windshield (amber on dark, own text).
    const busSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 0.42),
      new THREE.MeshBasicMaterial({ map: signTexture('CITY BUS') }));
    busSign.position.set(0, 2.42, 5.03);
    group.add(busSign);
    // Kerb-side door (local +x = world south when facing west) + mirrors.
    // ROUND 12 (W10): TWO sliding glass panels (not one static box) —
    // update() slides them apart when the bus stops (doors open) and
    // shut when it moves. Closed centres z 3.025 / 3.775 (door spans
    // 2.65..4.15); open they slide ±0.7 m along z into the body sides.
    const doorPanelGeo = new THREE.BoxGeometry(0.06, 1.85, 0.72);
    const doorPanelA = new THREE.Mesh(doorPanelGeo, glassMat);
    doorPanelA.position.set(1.26, 1.3, 3.025);
    const doorPanelB = new THREE.Mesh(doorPanelGeo, glassMat);
    doorPanelB.position.set(1.26, 1.3, 3.775);
    group.add(doorPanelA);
    group.add(doorPanelB);
    busDoor = {
      panelA: doorPanelA, panelB: doorPanelB,
      closedA: 3.025, closedB: 3.775, slide: 0.7,
      open: 0, target: 0, mode: 'auto', // mode: 'auto' | 'open' | 'closed'
    };
    group.userData.busDoor = busDoor;
    addSteeringWheel(-0.7, 1.5, 4.2); // ROUND 12 (W10): bus steering wheel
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
    lightMats.head.push(headMat); // ROUND 12 (W10): lights toggle
    lightMats.tail.push(tailMat);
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
    // ROUND 12 (W3): chrome nose badge strip, mirrors on stalks,
    // rear mudflaps — the small bits a real rickshaw carries.
    addBox(0.3, 0.06, 0.04, chromeMat, 0, 0.5, 1.12, false);
    for (const s of [-1, 1]) {
      addBox(0.04, 0.04, 0.18, darkMat, s * 0.55, 1.28, 0.5, false); // mirror stalk
      addBox(0.1, 0.14, 0.03, darkMat, s * 0.55, 1.32, 0.42, false); // mirror
      addBox(0.3, 0.25, 0.03, darkMat, s * 0.55, 0.35, -1.15, false); // mudflap
    }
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
      // SPOKED wheel: 3 thick chrome spokes merged into one mesh, in
      // the wheel plane (local YZ), spinning with the wheel — the
      // CG125 read. ROUND 12 (W3, fix): spokes widened 0.03 -> 0.06
      // and a chrome rim RING added — the thin spokes alone read as a
      // black disc from more than a metre away; the ring + thick
      // spokes read as a spoked wheel at a glance.
      const spokeGeos = [];
      for (let i = 0; i < 3; i++) {
        const g = new THREE.BoxGeometry(0.06, 0.60, 0.05);
        g.rotateX(i * Math.PI / 3);
        spokeGeos.push(g);
      }
      const ringGeo = new THREE.TorusGeometry(0.24, 0.02, 6, 16);
      ringGeo.rotateY(Math.PI / 2);
      spokeGeos.push(ringGeo);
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
      // ROUND 12 (W3): front disc brake — a chrome disc on the front
      // wheel's right side, spinning with the wheel. (Rear wheel has
      // a drum, not a disc, on a 125.)
      if (front) {
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.03, 6), chromeMat,
        );
        disc.rotation.z = Math.PI / 2;
        disc.position.x = 0.08;
        spinner.add(disc);
      }
      lean.add(pivot);
      wheels.push(spinner);
      wheelPivots.push(pivot); // ROUND 12 (W10): suspension reparenting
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
    // ROUND 12 (W3): a real tank is a rounded ellipsoid, not a box —
    // same centre (0, 0.78, 0.18) and same extents (0.46 x 0.30 x 0.62)
    // as the old box, so the rider's legs still clear it exactly.
    const tank = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), tankMat);
    tank.scale.set(0.23, 0.15, 0.31);
    tank.position.set(0, 0.78, 0.18);
    tank.castShadow = true;
    tank.name = 'tank';
    lean.add(tank);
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
    const bikeHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    lightMats.head.push(bikeHeadMat); // ROUND 12 (W10): lights toggle
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6),
      bikeHeadMat);
    headlight.name = 'headlight-round';
    headlight.position.set(0, 0.80, 1.04);
    lean.add(headlight);
    // ROUND 12 (W3): small fly-screen over the headlight + a body-colour
    // cowl above the bucket — the 125's front reads finished instead of
    // bare. The screen sits ahead of the grips (z 0.92 > 0.82), so the
    // rider's hands never touch it.
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), glassMat);
    screen.position.set(0, 1.06, 0.92);
    screen.rotation.x = -0.45;
    lean.add(screen);
    bikeBox(0.28, 0.08, 0.18, bodyMat, 0, 0.90, 0.96, true, 'headlight-cowl');
    const bikeTailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    lightMats.tail.push(bikeTailMat); // ROUND 12 (W10): lights toggle
    bikeBox(0.2, 0.1, 0.06, bikeTailMat, 0, 0.72, -1.02, false); // tail light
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
    // ROUND 12 (W3): drive chain (right side, engine to rear wheel) +
    // FOOT PEGS — real peg meshes AT the harness peg points
    // (±0.16, 0.34, -0.08), so the rider's feet rest ON the pegs.
    bikeBox(0.03, 0.05, 0.85, darkMat, 0.15, 0.40, -0.30, false, 'chain');
    for (const s of [-1, 1]) {
      bikeBox(0.14, 0.04, 0.07, darkMat, s * 0.16, 0.34, -0.08, false, 'footpeg');
    }
    // ---- Rider: sits ON the bike, leans with it (child of leanGroup). ----
    const rider = buildBikeRider(lean, characterGLBs);
    return { group, wheels, frontPivots, wheelRadius: 0.36, beam: addHeadlightBeam(1.0), leanGroup: lean, rider };
  }

  if (isHeliModel(model)) {
    // ROUND 13 (W1): flyable helicopter — procedural placeholder
    // (city-helicopter.js); the GLB swap in createVehicle replaces this
    // whole branch when W0 registers a real GLB (see buildVehicleFromGLB).
    // ROUND 14 (W9): also the fallback for heliAirAmb when its GLB
    // fails to load — a helicopter is never missing, and it never falls
    // through to the sports-car build below.
    return buildHelicopter({ bodyMat, glassMat, darkMat });
  }

  if (model === 'bicycle') {
    // ROUND 13 (W1): rideable bicycle — procedural placeholder
    // (city-bicycle.js); the GLB swap in createVehicle replaces this
    // whole branch when W0 registers a real GLB. The rider is the real
    // skinned character (buildBikeRider, pose 'sit' set by the builder).
    return buildBicycle({ bodyMat, glassMat, darkMat },
      (lean) => buildBikeRider(lean, characterGLBs));
  }

  // ROUND 13 (W20): tractor + crane truck build from city-special.js.
  if (model === 'tractor') {
    const built = buildTractor({ bodyMat, glassMat, darkMat });
    return { ...built, beam: built.beam };
  }
  if (model === 'craneTruck') {
    const built = buildCraneTruck({ bodyMat, glassMat, darkMat });
    return { ...built, beam: built.beam, crane: built.crane };
  }

  // 'sports' — the Test 1 red sports car, rebuilt 1:1.
  // ROUND 12 (W3): low fastback profile styled after the red car in
  // the owner's logo video #4 — long sloped hood, low roofline,
  // fastback tail, front splitter, full-width tail bar. Ferrari-STYLE
  // shape only: no Ferrari or other brand logo, name or badge anywhere.
  profilePrism([
    [-2.20, 0.28], [-2.22, 0.45], [-2.10, 0.58], [-1.75, 0.66], [-1.45, 0.74],
    [-1.15, 0.66], [-0.60, 0.66], [0.80, 0.64], [1.15, 0.70], [1.45, 0.74],
    [1.75, 0.58], [2.10, 0.48], [2.18, 0.34],
  ], 1.9, bodyMat);
  profilePrism([
    [-1.55, 0.60], [-0.90, 0.98], [-0.10, 1.04], [0.45, 0.98], [1.05, 0.62],
  ], 1.45, glassMat, 12);
  addBox(1.5, 0.07, 1.5, bodyMat, 0, 1.06, -0.2); // roof
  // ROUND 12 (W3, fix): the spoiler now SITS on the tail (y 0.68, on
  // two struts down to the tail top 0.58) instead of floating 0.3 m
  // above it. The fender bulges in the body profile (0.74 over each
  // wheel, wheel top 0.72) replace the arch shells, whose tops poked
  // 0.2 m above the low hood as separate humps.
  addBox(1.8, 0.07, 0.4, darkMat, 0, 0.68, -2.12, false); // spoiler
  addBox(0.06, 0.12, 0.06, darkMat, -0.6, 0.62, -2.12, false); // strut L
  addBox(0.06, 0.12, 0.06, darkMat, 0.6, 0.62, -2.12, false); // strut R
  addBox(1.7, 0.08, 0.25, darkMat, 0, 0.28, 2.18, false); // front splitter
  addWheel(-0.85, 1.45, 0.36, true);
  addWheel(0.85, 1.45, 0.36, true);
  addWheel(-0.85, -1.45, 0.36, false);
  addWheel(0.85, -1.45, 0.36, false);
  addLights(2.20, -2.20, 0.46);
  addTailBar(-2.20, 0.55);
  addGrille(2.20, 0.46);
  addPillars(0.725, 0.82, 0.42, -0.25);
  addSkirtsHandles(0.95, 0.28, 2.7, 0.64, -0.25);
  addMirrorsDoorLines(1.0, 0.95, 0.85, 0.96, 0.52, -0.25, 1.7);
  addBumpers(2.20, -2.20, 0.42);
  addExhaust(-2.20);
  addPlate('GCC 303', -2.20);
  addSteeringWheel(-0.55, 0.95, 0.75); // ROUND 12 (W10): steering wheel
  return { group, wheels, frontPivots, wheelRadius, beam: addHeadlightBeam(2.2) };
}

/* ================= ROUND 14 (W9) — procedural wheels for a wheel-less GLB ==
   Some real GLBs ship as ONE mesh with no wheel nodes (the Mint school
   bus: textured single mesh, 19,632 tris). A vehicle with no wheels
   cannot read as drivable, so this bolts on four REAL wheels — black
   tyre + metal rim, same construction as the PK builders' addWheel —
   at the body's corners, sized from the fleet-map size [w, h, l].
   Returns { wheels, frontPivots, wheelRadius } in the same shape the
   fleet wirer returns, so the caller just swaps it in. The pivots are
   direct children of the group, so createVehicle's bodyGroup move
   leaves them planted (like every other wheel pivot). */
function addProceduralWheelsForGLB(group, size) {
  const wheelR = size[2] > 6 ? 0.45 : 0.35; // bus-size vs car-size
  const x = Math.max(0.3, size[0] / 2 - 0.12);
  const fz = size[2] * 0.36, rz = -size[2] * 0.36;
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  const wheels = [], frontPivots = [];
  for (const [sx, sz, front] of [[-1, fz, true], [1, fz, true], [-1, rz, false], [1, rz, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * x, wheelR, sz);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 18), tyreMat);
    tyre.rotation.z = Math.PI / 2; // axle across the vehicle (update spins rotation.x)
    tyre.castShadow = true;
    pivot.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.58, wheelR * 0.58, 0.30, 8), rimMat);
    tyre.add(rim); // child of the tyre, no own rotation: its axis is the tyre's local Y (= the axle)
    group.add(pivot);
    wheels.push(tyre);
    if (front) frontPivots.push(pivot);
  }
  return { wheels, frontPivots, wheelRadius: wheelR, glbMissing: [] };
}

/* R26 — RICKSHAW overlay wheels. The Mint auto-rickshaw GLB is one
   textured mesh with the wheels baked in (no wheel nodes), and it has
   THREE wheels, so the 4-wheel bolt-on above would be wrong. These 3
   overlay wheels are measured from the processed GLB geometry
   (mint-rickshaw.glb, 1.214 x 1.836 x 2.474 m, front +Z): front wheel
   centre z +1.00, baked width x ±0.10; rear pair z -0.875, outer faces
   x ±0.57; baked radius ~0.26. Each overlay is a touch wider/larger
   than the baked wheel it covers, so the baked wheel never pokes out
   and the visible wheel spins (all 3) and steers (front pivot).
   Crossed spoke bars on the rim faces make the spin visible (a smooth
   rim disc would look static). Same return shape as the fleet wirer. */
function addRickshawWheelsForGLB(group) {
  const wheelR = 0.265;
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.35, metalness: 0.8 });
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.6, metalness: 0.5 });
  const wheels = [], frontPivots = [];
  // [x, z, width, front]
  for (const [wx, wz, width, front] of [[0, 1.0, 0.22, true], [-0.495, -0.875, 0.2, false], [0.495, -0.875, 0.2, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wheelR, wz);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, width, 18), tyreMat);
    tyre.rotation.z = Math.PI / 2; // axle across the vehicle (update spins rotation.x)
    tyre.castShadow = true;
    pivot.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.55, wheelR * 0.55, width + 0.02, 12), rimMat);
    tyre.add(rim); // child of the tyre: its axis is the tyre's local Y (= the axle)
    for (const sy of [-1, 1]) {
      for (const rot of [0, Math.PI / 2]) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelR * 1.0, 0.012, 0.045), spokeMat);
        spoke.position.y = sy * (width / 2 + 0.012);
        spoke.rotation.y = rot;
        tyre.add(spoke);
      }
    }
    group.add(pivot);
    wheels.push(tyre);
    if (front) frontPivots.push(pivot);
  }
  return { wheels, frontPivots, wheelRadius: wheelR, glbMissing: [] };
}

/* ================= ROUND 13 (W1) — GLB vehicle build =================
   Clone a registered/preloaded GLB scene into a drivable vehicle, in the
   same return shape as buildCarMeshes (so createVehicle treats it
   identically). Scale + forward-axis correction come from the registry
   entry (W0 manifest); animation nodes are wired by wireVehicleGLBNodes.
   The bicycle keeps the real skinned rider (attached to the GLB group at
   the seat — GLB bikes ship without a rider); the helicopter has no rider
   (the pilot is the hidden player, as with the plane). */
function buildVehicleFromGLB(model, entry, characterGLBs) {
  const group = entry.scene.clone(true);
  const s = entry.scale;
  if (typeof s === 'number') group.scale.setScalar(s);
  else if (Array.isArray(s) && s.length >= 3) group.scale.set(s[0], s[1], s[2]);
  if (entry.forwardAxis && entry.forwardAxis !== '+z') {
    // Nose must point +z (like every other vehicle): +x -> -90°, -x -> +90°,
    // -z -> 180° about Y.
    const corr = { '+x': -Math.PI / 2, '-x': Math.PI / 2, '-z': Math.PI };
    group.rotation.y = corr[entry.forwardAxis] || 0;
  }
  // R15 W2 (F4 — same small-caster rule as world.js): GLB vehicles arrive
  // after the world build, so the build-time cut can't see them. Tiny parts
  // (< 50 tris: mirrors, handles, trim) don't cast — the body still does.
  group.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    const idx = g && g.index ? g.index.count : (g && g.attributes.position ? g.attributes.position.count : 0);
    o.castShadow = Math.floor(idx / 3) >= 50;
  });
  // ROUND 13 (W27 P-CAR): cars/bikes wire with the fleet wirer (the W1
  // wirer only knows helicopter/bicycle); the car branch below re-wires.
  // R31 P-VEHICLES (bikes-notes): the six new PK bikes/scooters are
  // two-wheelers too — they must wire + ride like bike70/bike125
  // (rider + lean), not cars.
  const isBikeModel = model === 'bike' || model === 'bike70' || model === 'bike125' || model === 'superbike'
    || model === 'bike125Black' || model === 'eBikeRed' || model === 'eBikeBlack'
    || model === 'scooterBlue' || model === 'scooterRed'
    || model === 'bike125Red' || model === 'sportBlack' || model === 'eBikeEnduroBlue'; // R31 APPROVED bikes
  const refs = (isHeliModel(model) || model === 'bicycle')
    ? wireVehicleGLBNodes(model, group, entry.nodes || {})
    : isBikeModel
      ? wireFleetGLBNodes(group, entry.nodes || {})
      : { wheels: [], frontPivots: [], wheelRadius: 0.35, glbMissing: [] };
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = refs.frontPivots || [];
  // Wheel spin axis: procedural wheels spin about local X (axle across
  // the vehicle). A downloaded GLB may model its wheels with the axle
  // along local Z instead — the manifest sets opts.wheelAxis ('x' | 'z')
  // and update() spins the wheels about that axis. Default 'x'.
  const wheelAxis = entry.wheelAxis === 'z' ? 'z' : 'x';
  if (isHeliModel(model)) {
    const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
    beam.position.set(0, 1.0, 1.8);
    beam.target.position.set(0, 0, 13.8);
    group.add(beam);
    group.add(beam.target);
    return {
      group, wheels: [], frontPivots: [], wheelRadius: 0, beam,
      mainRotor: refs.mainRotor, tailRotor: refs.tailRotor, beaconMat: null,
      lightMats, leanGroup: null, rider: null, glbMissing: refs.glbMissing,
      wheelAxis,
    };
  }
  // ROUND 13 (W27 P-CAR): CAR / TRUCK / BUS branch — real GLB cars: no
  // bike rider, no bike lean, headlight beam at the nose. (Helicopter
  // returns earlier; bicycle + PK bikes keep the rider branch below.)
  // R31 P-VEHICLES (bikes-notes): the six new PK bikes/scooters skip
  // the car branch so they fall through to the rider/lean branch below.
  if (model !== 'bicycle' && model !== 'bike70' && model !== 'bike125' && model !== 'superbike' && model !== 'bike'
    && model !== 'bike125Black' && model !== 'eBikeRed' && model !== 'eBikeBlack'
    && model !== 'scooterBlue' && model !== 'scooterRed'
    && model !== 'bike125Red' && model !== 'sportBlack' && model !== 'eBikeEnduroBlue') {
    let carRefs = PK_VEHICLE_TYPES.includes(model)
      ? wirePKVehicleGLBNodes(model, group, entry.nodes || {})
      : wireFleetGLBNodes(group, entry.nodes || {});
    // ROUND 14 (W9): a GLB with no wheel nodes at all (Mint school bus:
    // textured single mesh) gets four procedural wheels bolted on, so
    // it still drives with spinning, steering wheels. The 'wheels'
    // entry is dropped from glbMissing — the wheels now exist.
    if ((!carRefs.wheels || carRefs.wheels.length === 0) && FLEET_GLB_MAP[model] && FLEET_GLB_MAP[model].size) {
      const prevMissing = (carRefs.glbMissing || []).filter((m) => m !== 'wheels');
      // R26: the rickshaw gets its measured 3-wheel overlay, never the
      // 4-wheel car bolt-on; its baked handlebar needs no steering mesh
      // (steerWheelMax is 0), so 'steering' is not a missing animation.
      carRefs = model === 'rickshaw'
        ? addRickshawWheelsForGLB(group)
        : addProceduralWheelsForGLB(group, FLEET_GLB_MAP[model].size);
      carRefs.glbMissing = model === 'rickshaw'
        ? prevMissing.filter((m) => m !== 'steering')
        : prevMissing; // 'wheels' now exists; keep the rest (e.g. steering)
    }
    // W13: keep the wheel pivots out of bodyGroup (createVehicle moves
    // non-pivot children into the suspension group) so wheels stay planted.
    group.userData.wheelPivots = carRefs.frontPivots || [];
    const noseZ = (FLEET_GLB_MAP[model] && FLEET_GLB_MAP[model].size)
      ? FLEET_GLB_MAP[model].size[2] / 2 : 2.2;
    const carBeam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
    carBeam.position.set(0, 0.7, noseZ);
    carBeam.target.position.set(0, 0, noseZ + 12);
    group.add(carBeam);
    group.add(carBeam.target);
    // R26 (W26C): crane truck GLB — attach the articulated crane
    // adapter (slew/luff/telescope/hook API, wheel pivots, steering
    // wheel) so the GLB swap keeps the animated boom. A missing boom
    // node degrades to the generic wiring + crane: null, never throws.
    let crane = null;
    if (model === 'craneTruck') {
      const adapted = attachCraneGLB(group);
      if (adapted) {
        crane = adapted.crane;
        carRefs = { ...carRefs, wheels: adapted.wheels,
          frontPivots: adapted.frontPivots, wheelRadius: adapted.wheelRadius };
      } else if (!carRefs.glbMissing) carRefs.glbMissing = ['crane'];
      else carRefs.glbMissing.push('crane');
    }
    return {
      group, wheels: carRefs.wheels, frontPivots: carRefs.frontPivots,
      wheelRadius: carRefs.wheelRadius, beam: carBeam, crane,
      lightMats, leanGroup: null, rider: null,
      glbMissing: (carRefs.glbMissing || []).concat(refs.glbMissing || []),
      wheelAxis,
    };
  }
  // bicycle — GLB frame + real skinned rider at the seat.
  let rider = null;
  try {
    rider = buildBikeRider(group, characterGLBs);
    if (rider && rider.userData.setPose) rider.userData.setPose('sit');
  } catch (e) { rider = null; }
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.82, 0.56);
  beam.target.position.set(0, 0, 12.56);
  group.add(beam);
  group.add(beam.target);
  return {
    group, wheels: refs.wheels, frontPivots: refs.frontPivots,
    wheelRadius: refs.wheelRadius, beam, crankGroup: refs.crankGroup,
    lightMats, leanGroup: group, rider, glbMissing: refs.glbMissing,
    wheelAxis,
  };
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
  let groundHeightFn = options.groundHeight || null; // ROUND 12 (W8): climbable terrain — null = flat ground (y stays 0)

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

  // ROUND 13 (W1): a registered/preloaded GLB replaces the procedural
  // placeholder for helicopter/bicycle (see registerVehicleGLB). Any
  // other model, or a missing GLB, builds procedurally as before.
  // ROUND 13 (W27 P-CAR + W16 P0): GLB swap covers helicopter/bicycle,
  // the 11 PK models and every glb-ready fleet model (sedan/taxi/sports/
  // coupe/truck/bike/bus). A model with no GLB still builds procedurally.
  const fleetEntry = FLEET_GLB_MAP[model];
  const glbEntry = (isHeliModel(model) || model === 'bicycle' || PK_VEHICLE_TYPES.includes(model) || (fleetEntry && fleetEntry.status === 'glb-ready'))
    ? (options.vehicleGLB
      ? { scene: options.vehicleGLB, scale: options.glbScale || 1, nodes: options.glbNodes || {}, forwardAxis: options.glbForwardAxis || '+z' }
      : getRegisteredVehicleGLB(model))
    : null;
  const built = glbEntry
    ? buildVehicleFromGLB(model, glbEntry, options.characterGLBs)
    : PK_VEHICLE_TYPES.includes(model)
      ? buildPKVehicle(model, { bodyMat, glassMat, darkMat }, (lean) => buildBikeRider(lean, options.characterGLBs))
      : buildCarMeshes(model, bodyMat, glassMat, darkMat, options.characterGLBs);
  // ROUND 13 (W48 P-DOORS-1): a GLB bus has no door nodes — attach framed
  // sliding doors so the auto-door update() keeps working after the swap.
  // The procedural bus already builds its own busDoor; this is GLB-only.
  // ROUND 14 (W9): same for the double-decker + school bus. The
  // double-decker's GLB door nodes sit on the OUTER (+x) side for the
  // traffic ring route (W5) — for the drivable bus they are hidden and
  // procedural kerb doors take their place at the front door (z 3.0);
  // the school bus has no door nodes at all (single mesh).
  if (built && built.group && (model === 'bus' || model === 'busDD' || model === 'schoolBus') && !built.group.userData.busDoor) {
    try {
      if (model === 'busDD') {
        built.group.traverse((o) => { if (o.name === 'door-1' || o.name === 'door-2') o.visible = false; });
        attachBusDoors(built.group, { ...BUS_DOOR_PRESETS.drivable, x: 1.29, doorZ0: 2.625, doorZ1: 3.375 });
      } else if (model === 'schoolBus') {
        attachBusDoors(built.group, { ...BUS_DOOR_PRESETS.drivable, x: 1.21, doorZ0: 2.625, doorZ1: 3.375 });
      } else attachBusDoors(built.group, { ...BUS_DOOR_PRESETS.drivable });
    } catch (e) { /* doors are cosmetic — never break the vehicle */ }
  }
  const { group, wheels, frontPivots, wheelRadius, beam, leanGroup, rider } = built;
  const mainRotor = built.mainRotor || null;   // ROUND 13 (W1): helicopter
  const tailRotor = built.tailRotor || null;   // (null for every other model)
  const beaconMat = built.beaconMat || null;
  const crankGroup = built.crankGroup || null; // ROUND 13 (W1): bicycle
  const glbMissing = built.glbMissing || [];   // GLB animations not wired
  const crane = built.crane || null; // ROUND 13 (W20): crane truck only
  // ROUND 13 (W1): GLB wheel spin axis ('x' procedural default, 'z' when
  // the W0 manifest says the downloaded wheels' axle runs along local Z).
  const wheelAxis = built.wheelAxis || 'x';
  scene.add(group);

  // ROUND 12 (W10) — SUSPENSION: the body rides in its own `bodyGroup`
  // so update() can bob/pitch/roll it over the road while the wheels
  // stay planted. Everything moves into bodyGroup EXCEPT the wheel
  // pivots (they carry the tyres, which must stay at road height).
  // The bike's leanGroup moves too (its wheels bob with the body by
  // the bike's small 0.02 m amp — a bike's suspension, not a bug).
  // The blob shadow is added AFTER this, so it stays on `group`,
  // grounded, and never bobs.
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'bodyGroup';
  const _pivots = new Set(group.userData.wheelPivots || []);
  group.add(bodyGroup);
  for (const child of [...group.children]) {
    if (child !== bodyGroup && !_pivots.has(child)) bodyGroup.add(child);
  }
  const steerWheelSpin = group.userData.steerWheelSpin || null;
  const busDoor = group.userData.busDoor || null;
  const lightMats = group.userData.lightMats || { head: [], tail: [] };

  // HD: blob contact shadow under the car/bike (grounds it off the map).
  // ROUND 13 (W16 P3 / W27 d / W20 g): per-model blob sizes (PK table first).
  // R31: SEMI_BLOB_SIZE next (14 m rigs need the long blob, not the default).
  const blobSize = PK_BLOB_SIZE[model] || SEMI_BLOB_SIZE[model] || (isHeliModel(model) ? [1.8, 4.2]
    : model === 'bicycle' ? [0.5, 1.1]
    : model === 'bike' ? [0.5, 1.1]
    : model === 'truck' ? [1.2, 2.8]
    : model === 'bus' ? [1.5, 6.2] // ROUND 13 (W44-2): 3DAssets bus is 12.14 m long (was 10 m procedural)
    : model === 'busDD' ? [1.5, 5.8] // ROUND 14 (W9): double-decker is 11.14 m long
    : model === 'schoolBus' ? [1.4, 4.2] // ROUND 14 (W9): school bus is 8.0 m long
    : model === 'rickshaw' ? [0.8, 1.4]
    : model === 'tractor' ? [1.2, 2.3]
    : model === 'craneTruck' ? [1.35, 4.45] // R26: Vinish GLB is 8.897 m long
    : model === 'ambulance' ? [1.2, 2.8]
    : model === 'firetruck' ? [1.4, 3.9]
    : model === 'garbagetruck' ? [1.4, 3.9] : [1.1, 2.3]);
  // ROUND 13 (W1): keep the blob mesh — the helicopter's update() keeps
  // it on the GROUND under the aircraft (counter-positioned + shrunk
  // with altitude) instead of letting it rise with the fuselage.
  const blobMesh = makeBlobShadow(blobSize[0], blobSize[1], 0.9);
  group.add(blobMesh);

  // --- Driving state (speed in m/s; forward = +sin/+cos of rotY, as in Test 1) ---
  let speed = 0;          // m/s, negative = reversing
  let slide = 0;          // lateral slide velocity while handbrake drifting (m/s)
  let drifting = false;
  let lightsOn = false;   // ROUND 12 (W10): headlights state (see setHeadlights)
  let tAnim = 0;          // ROUND 12 (W10): suspension clock (seconds)
  // ROUND 13 (W1) — helicopter flight state (ground vehicles never touch
  // these): altitude above the terrain (0 = on the skids, max 60 m like
  // the plane), rotor spool 0..1, vertical speed m/s, and the bicycle's
  // crank angle (radians — the pedals + rider legs turn with road speed).
  let altitude = 0;
  let rotorSpeed = 0;
  let vy = 0;
  let crankAngle = 0;
  const HELI_MAX_ALT = 60;
  const HELI_MAX_CLIMB = 6; // m/s at full climb input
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
    get lightsOn() { return lightsOn; }, // ROUND 12 (W10)
    get bodyGroup() { return bodyGroup; }, // ROUND 12 (W10): suspension group
    get leanGroup() { return leanGroup; }, // R31 P-VEHICLES: two-wheelers lean in this group (null on cars)
    get steerWheel() { return steerWheelSpin; }, // ROUND 12 (W10)
    get handlingProfile() { return handlingProfile(model); }, // ROUND 12 (W10)
    // ROUND 12 (W10): bus doors open 0 (shut) … 1 (open); -1 when the
    // model has no doors (only the bus).
    get doorsOpen() { return busDoor ? busDoor.open : -1; },
    // ROUND 13 (W1): helicopter flight state (0 / null on ground vehicles)
    // + bicycle crank angle. The coordinator gates heli exit on altitude.
    get altitude() { return isHeliModel(model) ? altitude : 0; },
    get rotorSpeed() { return isHeliModel(model) ? rotorSpeed : 0; },
    get airborne() { return isHeliModel(model) ? altitude > 0.05 : false; },
    get crankAngle() { return model === 'bicycle' ? crankAngle : 0; },
    get mainRotor() { return mainRotor; },
    get tailRotor() { return tailRotor; },
    get glbMissing() { return glbMissing; },
    get isGLB() { return !!glbEntry; },
    // ROUND 13 (W20): crane truck API (null on every other model).
    get crane() { return crane; },
    getCraneState() { return crane ? crane.getState() : null; },
    setCranePose(pose) { return crane ? crane.setPose(pose) : null; },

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
      // ROUND 12 (W10): suspension rests too — no leftover pitch/roll/bob.
      bodyGroup.position.y = 0;
      bodyGroup.rotation.x = 0; bodyGroup.rotation.z = 0;
      if (steerWheelSpin) steerWheelSpin.rotation.z = 0;
      // ROUND 13 (W1): a helicopter spawn is on the ground, rotor stopped.
      altitude = 0; rotorSpeed = 0; vy = 0;
      crankAngle = 0;
      if (blobMesh) { blobMesh.position.y = 0; blobMesh.scale.set(1, 1, 1); }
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
      // ROUND 12 (W10): suspension rests too.
      bodyGroup.position.y = 0;
      bodyGroup.rotation.x = 0; bodyGroup.rotation.z = 0;
      if (steerWheelSpin) steerWheelSpin.rotation.z = 0;
      // ROUND 13 (W1): stop() is a ground collision stop — it never
      // drops a flying helicopter out of the sky; altitude is untouched.
    },

    getPosition() {
      return { x: group.position.x, z: group.position.z, rotY: group.rotation.y };
    },

    // ROUND 12 (W10) — headlights: the beam (night) AND the lens
    // colours (day). Off, the lenses go dull grey-yellow / dark red,
    // so the toggle is visible in daylight too — the old beam-only
    // version was invisible by day. enterVehicle() turns them on,
    // exitVehicle() turns them off; the LIGHT button / L key call
    // toggleLights() below.
    setHeadlights(on) {
      lightsOn = !!on;
      if (beam) beam.intensity = lightsOn ? 60 : 0; // same brightness as Test 1 (ROUND 13 W13: guard — a null beam used to abort the whole module at boot)
      for (const m of lightMats.head) m.color.setHex(lightsOn ? HEAD_ON : HEAD_OFF);
      for (const m of lightMats.tail) m.color.setHex(lightsOn ? TAIL_ON : TAIL_OFF);
    },

    // ROUND 12 (W10): flip the headlights; returns the new state (the
    // LIGHT button label / L key use this). Works parked or driving.
    toggleLights() {
      vehicle.setHeadlights(!lightsOn);
      return lightsOn;
    },

    // ROUND 12 (W8): set the terrain-height function after creation
    // (index.html wires world.terrainHeight at spawn time, once the world
    // exists). Null = flat ground again.
    setGroundHeight(fn) {
      groundHeightFn = (typeof fn === 'function') ? fn : null;
      if (!groundHeightFn) group.position.y = 0;
    },

    // ROUND 12 (W10): sound the horn through the page's AudioSystem
    // (wired once via setHornSound(() => audio.horn())). Returns true
    // when a sound played, false when nothing is wired — never throws.
    horn() {
      if (!_hornSound) return false;
      try { _hornSound(); return true; } catch (e) { return false; }
    },

    // ROUND 12 (W10): bus doors. open=true forces them open, false
    // forces them shut, null (default) returns to auto (open when
    // stopped, shut when moving). No-op on models without doors.
    // Returns the mode in effect ('auto' | 'open' | 'closed' | null).
    setDoors(open = null) {
      if (!busDoor) return null;
      busDoor.mode = open === null ? 'auto' : (open ? 'open' : 'closed');
      if (open !== null) busDoor.target = open ? 1 : 0;
      return busDoor.mode;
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
      tAnim += dt; // ROUND 12 (W10): suspension clock
      // ================= ROUND 13 (W1) — HELICOPTER FLIGHT ============
      // Own handling, distinct from the plane: a helicopter lifts
      // VERTICALLY (climb input, no runway speed needed), hovers, and
      // yaws on the spot. Input: { accel 0..1 (forward thrust, also
      // spools the rotor), brake 0..1 (slow/stop), steer -1..1 (yaw),
      // climb -1..1 (vertical: +1 up, -1 down), throttle (alias of accel) }.
      // Keyboard (index.html patch P2): W/S = accel/brake, A/D = steer,
      // Shift = climb up, Ctrl/C = climb down. Touch: joystick + UP/DOWN
      // heli buttons (patch P3). Max alt 60 m (same ceiling as the plane).
      if (isHeliModel(model)) {
        const accelIn = THREE.MathUtils.clamp(
          typeof input.throttle === 'number' ? input.throttle
          : (typeof input.accel === 'number' ? input.accel : (input.accel ? 1 : 0)), 0, 1);
        const brakeIn = THREE.MathUtils.clamp(
          typeof input.brake === 'number' ? input.brake : (input.brake ? 1 : 0), 0, 1);
        const steerIn = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
        const climbIn = THREE.MathUtils.clamp(
          typeof input.climb === 'number' ? input.climb : 0, -1, 1);
        // Rotor spool-up: idle 0.25 on the ground, 1.0 under power.
        const rotorTarget = (accelIn > 0.02 || climbIn !== 0 || altitude > 0.05) ? 1 : 0.25;
        rotorSpeed += (rotorTarget - rotorSpeed) * (1 - Math.exp(-1.2 * dt));
        // Vertical: climb only bites once the rotor is spooled (a real
        // heli cannot lift on a stopped rotor); eased, never snapping.
        const vyTarget = climbIn * HELI_MAX_CLIMB * Math.min(1, rotorSpeed + 0.2);
        vy += (vyTarget - vy) * (1 - Math.exp(-2.5 * dt));
        altitude += vy * dt;
        if (altitude <= 0) { altitude = 0; if (vy < 0) vy = 0; }
        if (altitude >= HELI_MAX_ALT) { altitude = HELI_MAX_ALT; if (vy > 0) vy = 0; }
        // Forward: throttle maps to a target speed (same exact-mapping
        // rule as the R12 throttle audit); brake bleeds speed; drag
        // stops the heli when the throttle is released.
        const fwdTarget = accelIn * topSpeedMs;
        const fwdRate = speed < fwdTarget ? def.accel : 10;
        speed += THREE.MathUtils.clamp(fwdTarget - speed, -fwdRate * dt, fwdRate * dt);
        if (brakeIn > 0.01) speed = Math.max(0, speed - 12 * brakeIn * dt);
        if (accelIn < 0.05 && brakeIn < 0.05) {
          speed -= Math.sign(speed) * 6 * dt;
          if (Math.abs(speed) < 0.15) speed = 0;
        }
        speed = THREE.MathUtils.clamp(speed, 0, topSpeedMs);
        // Yaw: works AT HOVER (no speed needed — this is the core
        // difference from cars and from the plane's ground steering).
        // Same sign as the cars: steer +1 (right) turns the nose right.
        const yawRate = 0.9 * (0.4 + 0.6 * rotorSpeed);
        group.rotation.y -= steerIn * yawRate * dt;
        // Move: forward along the heading; altitude rides the terrain.
        group.position.x += Math.sin(group.rotation.y) * speed * dt;
        group.position.z += Math.cos(group.rotation.y) * speed * dt;
        const groundY = groundHeightFn
          ? groundHeightFn(group.position.x, group.position.z) : 0;
        group.position.y = groundY + altitude;
        // Playable bounds (soft clamp, no damage — same as the plane).
        group.position.x = THREE.MathUtils.clamp(group.position.x, bounds.minX, bounds.maxX);
        group.position.z = THREE.MathUtils.clamp(group.position.z, bounds.minZ, bounds.maxZ);
        // Rotors: main spins about Y, tail about X (~3x faster). The
        // beacon blinks (red, ~3 Hz) — one of the 25 animation systems.
        if (mainRotor) mainRotor.rotation.y += rotorSpeed * 38 * dt;
        if (tailRotor) tailRotor.rotation.x += rotorSpeed * 110 * dt;
        if (beaconMat) {
          beaconMat.color.setHex(Math.sin(tAnim * 6) > 0 ? 0xff2020 : 0x4a0d0d);
        }
        // Body attitude: nose-down with forward speed, roll into yaw.
        {
          const k = 1 - Math.exp(-4 * dt);
          const pitchT = (speed / topSpeedMs) * 0.12;
          const rollT = -steerIn * 0.08 * Math.min(1, rotorSpeed + 0.2);
          bodyGroup.rotation.x += (pitchT - bodyGroup.rotation.x) * k;
          bodyGroup.rotation.z += (rollT - bodyGroup.rotation.z) * k;
          bodyGroup.position.y = 0; // no road-bob in the air
        }
        // Blob shadow stays on the GROUND under the heli (counter-
        // positioned against group.position.y) and shrinks with altitude.
        if (blobMesh) {
          blobMesh.position.y = -group.position.y;
          const bs = 1 / (1 + altitude * 0.03);
          blobMesh.scale.set(bs, 1, bs);
        }
        return;
      }
      // ROUND 12 (W10): this model's own handling feel (bike nimble,
      // car stable, bus heavy/slow) — see VEHICLE_HANDLING.
      const prof = handlingProfile(model);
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
      fuelTick(vehicle, dt); // ROUND 13 (W5): drain by speed (no-op without fuel state)
      const top = Math.min(gearTopMs * perf, fuelTopSpeedMs(vehicle)); // ROUND 13 (W5): empty tank = 5 km/h crawl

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
      // ROUND 12 (W10): per-model — the bus eases slowest (3.5 -> 1.75),
      // the bike quickest (7 -> 3.5).
      const steerEaseRate = prof.steerEase * (1 - 0.5 * Math.min(1, Math.abs(speed) / topSpeedMs));
      steerS += (steerTarget - steerS) * easeK(steerEaseRate);

      // --- Accelerate / brake / reverse (smooth curves) ---
      // ROUND 12 (W10) — THROTTLE AUDIT FIX: speed is EXACTLY what the
      // player gives. The old code added accel * max(0.35, taper) at
      // ANY throttle, so even 4% throttle crept all the way to top
      // speed (the 0.35 floor never let the pull reach zero). Now the
      // throttle maps to a TARGET speed (throttle × top) and the pull
      // falls to zero AT the target: half throttle ≈ half top speed,
      // full throttle = top speed, and easing off lets the drag below
      // bring the car to a stop. Same shape in reverse: the brake
      // pedal reverses only up to brake × reverseMax.
      const topFwd = reverseGear ? reverseMaxMs : top;
      if (accelS > 0.01) {
        const target = accelS * topFwd;
        // Pull floor 0.5 (not 0.15): the exponential approach alone
        // took > 8 s to reach top speed at full throttle. The floor
        // only sets the approach speed — the pull is still exactly 0
        // AT the target, so the target mapping is exact either way.
        const pull = speed >= target ? 0 : Math.max(0.5, 1 - speed / target);
        speed += gearAccel * accelS * pull * dt;
      }
      if (brakeS > 0.01) {
        if (speed > 0.5) {
          // Progressive braking: full force at speed, gentler as the car
          // crawls to a stop (no abrupt halt jerk).
          speed -= 24 * brakeS * Math.min(1, speed / 6 + 0.35) * dt;
        } else {
          // Reversing: pull only up to brake × reverseMax, then stop.
          const revTarget = brakeS * reverseMaxMs;
          const revPull = -speed >= revTarget ? 0
            : Math.max(0.5, 1 - (-speed) / Math.max(revTarget, 0.01));
          speed -= def.accel * 0.6 * brakeS * revPull * dt;
        }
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
      // ROUND 12 (W10): per-model turn rate — the bus (0.55) turns
      // barely half as fast as the bike (1.30) at the same steer.
      const turnRate = 2.6 * (0.7 + def.handling * 0.5) * turnBoost * prof.turnScale;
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
        // ROUND 12 (W10): per-model cap — the bus cap is 0.55×, so a
        // hard push in the bus is a wide turn, never a swerve.
        const cap = maxTurnRateRad(Math.abs(speed) * 3.6) * prof.capScale;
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

      // ROUND 12 (W8): ride the terrain height on the mountain trail
      // (0 on flat ground — unchanged everywhere else).
      if (groundHeightFn) group.position.y = groundHeightFn(group.position.x, group.position.z);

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
      // ROUND 13 (W1): GLB wheels may spin about local Z (wheelAxis from
      // the W0 manifest); procedural wheels always spin about X.
      const spin = (speed * dt) / wheelRadius;
      for (const w of wheels) w.rotation[wheelAxis] += spin;
      const steerAngle = -steerS * 0.38;
      for (const p of frontPivots) p.rotation.y = steerAngle;
      // ROUND 13 (W20): the crane arm animates from the drive input.
      if (crane) crane.update(dt, input);
      // R31 semis: drive the trailer articulation (no-op for every other
      // vehicle — only semis carry group.userData.semiTrailer, attached
      // at wire time by city-glb-fleet.js; without this the trailer
      // stays locked rigid behind the tractor).
      if (group.userData.semiTrailer) {
        try { group.userData.semiTrailer.update(); } catch (e) { /* trailer stays rigid — never break the drive */ }
      }

      // --- ROUND 12 (W10) animation: steering wheel, suspension, doors ---
      // Steering wheel turns with the steering (up to steerWheelMax at
      // full lock); bike/rickshaw have no wheel mesh (handlebar + lean).
      if (steerWheelSpin) steerWheelSpin.rotation.z = -steerS * prof.steerWheelMax;
      // Suspension: the body bobs on the road (two sines = uneven road),
      // pitches nose-up on the gas / nose-down on the brake, and rolls
      // slightly out of turns — all eased, all small (the wheels stay
      // planted: only bodyGroup moves). Amplitude scales with speed so
      // a parked car sits still.
      {
        const spd = Math.abs(speed);
        const bump = Math.sin(tAnim * 11) * 0.5 + Math.sin(tAnim * 23 + 1.7) * 0.5;
        const amp = prof.suspension * Math.min(1, spd / 12);
        bodyGroup.position.y = bump * amp;
        const pitchT = THREE.MathUtils.clamp(-accelS * 0.02 + brakeS * 0.025, -0.03, 0.03);
        const rollT = THREE.MathUtils.clamp(-steerS * 0.02 * Math.min(1, spd / 10), -0.03, 0.03);
        const k = 1 - Math.exp(-6 * dt);
        bodyGroup.rotation.x += (pitchT - bodyGroup.rotation.x) * k;
        bodyGroup.rotation.z += (rollT - bodyGroup.rotation.z) * k;
      }
      // Bus doors: auto-open when stopped, auto-close when moving
      // (setDoors() overrides to 'open'/'closed'; null returns to auto).
      // Eased ~1 s so the panels visibly slide, not snap.
      if (busDoor) {
        if (busDoor.mode === 'auto') busDoor.target = Math.abs(speed) < 0.3 ? 1 : 0;
        busDoor.open += (busDoor.target - busDoor.open) * (1 - Math.exp(-2.5 * dt));
        if (Math.abs(busDoor.target - busDoor.open) < 0.005) busDoor.open = busDoor.target;
        busDoor.panelA.position.z = busDoor.closedA - busDoor.slide * busDoor.open;
        busDoor.panelB.position.z = busDoor.closedB + busDoor.slide * busDoor.open;
      }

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

      // --- ROUND 13 (W1): bicycle pedalling. The crank + pedals turn
      // with road speed (1.5 rad per metre — a relaxed cadence), the
      // chainring turns with them (same group), and the rider's legs
      // pedal in counter-phase via the _applyPedal overlay (post-clip,
      // like _applyRideFit). A parked bicycle costs nothing (speed 0).
      if (model === 'bicycle') {
        crankAngle += speed * dt * 1.5;
        if (crankGroup) crankGroup.rotation.x = crankAngle;
        if (rider && rider.visible && rider.userData._applyPedal) {
          try { rider.userData._applyPedal(crankAngle); } catch (e) {}
        }
      }
    },
  };

  // ROUND 13 (W16 P7): per-model fuel tank minutes (city-fuel.js reads this).
  if (PK_FUEL_TANK_MINUTES[model]) vehicle.fuelTankMinutes = PK_FUEL_TANK_MINUTES[model];
  // ROUND 14 (W9): same for the new ground vehicles (10 min cars, 12 min
  // buses — same as their class in the PK table). Helicopters carry no
  // fuel state, exactly like the base helicopter.
  if (R14_W9_FUEL_TANK_MINUTES[model]) vehicle.fuelTankMinutes = R14_W9_FUEL_TANK_MINUTES[model];
  // R31 semis: 12 min (tractorCab 10) — same class values as the PK table.
  if (SEMI_FUEL_TANK_MINUTES[model]) vehicle.fuelTankMinutes = SEMI_FUEL_TANK_MINUTES[model];
  // ROUND 12 (W10): lights start OFF — lenses dim, beam 0. (The lens
  // materials are built bright; without this the car reads as
  // headlights-on while parked.)
  vehicle.setHeadlights(false);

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
  // ROUND 13 (W1): the BICYCLE shows the same real skinned rider
  // (pose 'sit', pedalling) — same code path as the motorbike.
  // R31 P-VEHICLES (bikes-notes): recolour/show the rider on entry for
  // the six new PK bikes/scooters as well.
  if ((vehicle.model === 'bike' || vehicle.model === 'bicycle' || vehicle.model === 'bike70' || vehicle.model === 'bike125' || vehicle.model === 'superbike'
    || vehicle.model === 'bike125Black' || vehicle.model === 'eBikeRed' || vehicle.model === 'eBikeBlack'
    || vehicle.model === 'scooterBlue' || vehicle.model === 'scooterRed'
    || vehicle.model === 'bike125Red' || vehicle.model === 'sportBlack' || vehicle.model === 'eBikeEnduroBlue') && vehicle.rider) {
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
  // ROUND 13 (W1): no mid-air exits from the helicopter — the player
  // would drop out of the sky. Land first (altitude ~0), like the
  // plane's landing rule in index.html. Returns null = blocked.
  // ROUND 14 (W9): applies to BOTH helicopters (isHeliModel).
  if (isHeliModel(vehicle.model) && vehicle.altitude > 0.5) return null;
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
