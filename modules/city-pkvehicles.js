// ============================================================================
// Grand City Chase — PAKISTANI TRANSPORT ROSTER (Round 13, W16)
// ----------------------------------------------------------------------------
// Every transport type used in Pakistan, generic / unbranded only — never a
// real brand or logo. 11 new drivable types + traffic variants:
//   buses:    busAC (AC bus — sealed windows + roof AC unit),
//             busNonAC (non-AC bus — openable windows + roof vents)
//   vans:     wagon (small van), hiRoof (taller roof, visibly different)
//   bikes:    bike70 (70), bike125 (125), superbike (three distinct bikes;
//             the existing 'bike' stays as-is)
//   R31 bikes (owner refs 6 Dec 00:39 PKT): bike125Black
//             (black 125), eBikeRed / eBikeBlack (red + black moped-style
//             electric bikes), scooterBlue / scooterRed (blue + red/silver
//             step-through scooters) — all unbranded, all GLB-first with
//             the procedural builders below as load-failure fallback.
//   R31 APPROVED bikes (owner 6 Dec 01:14 PKT — ALL 3 approved, add all):
//             bike125Red (red 125 — Vinish "Vintage Motorcycle", classic
//             upright commuter, recoloured red), sportBlack (black sport —
//             Vinish "Sport Motorcycle", full-fairing, recoloured black),
//             eBikeEnduroBlue (blue electric — Innerscene "Electric
//             enduro motorcycle", full-size, recoloured blue; wheel pivot
//             groups added in Blender). Red 70 stays REMOVED (owner
//             rejected it 01:09 PKT — read as a bicycle, not a motorcycle).
//   trucks:   pickup, cargoTruck (covered box), dumper (tipper bed),
//             tanker (cylindrical tank)
//
// All models are PROCEDURAL in this delivery. W0's real Vinish GLBs
// landed in assets/vehicles/ WHILE this module was being built — see
// PK_GLB_MAP below for the per-model swap status (9 glb-ready,
// 2 procedural-only). The GLB swap path is built in:
// PK_NODE_NAMES + wirePKVehicleGLBNodes() + patch spec P0 in the notes,
// so a W0 GLB can replace any procedural model later without touching
// physics or registration. The procedural models stay as the fallback
// that always works (and as the delivery for the 2 procedural-only
// types until/unless the coordinator swaps in the ready GLBs).
//
// Build pattern follows modules/vehicles.js buildCarMeshes (R12 rebuild):
// spline profile-prism bodies, REAL alloy rims (rim barrel + 5-spoke
// texture faces — NEVER black discs), glass, LED strips, pillars,
// mirrors on stalks, skirts/handles. Each builder returns the exact shape
// createVehicle() expects: { group, wheels, frontPivots, wheelRadius,
// beam, leanGroup?, rider? } + group.userData { lightMats, wheelPivots,
// steerWheelSpin?, busDoor? } — so suspension, headlights, bus doors,
// bike lean and the blob shadow all work unchanged once the coordinator
// applies patch specs P1–P4 in the notes. Nose toward +z everywhere.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ================= Model ids ================= */
export const PK_VEHICLE_TYPES = [
  'busAC', 'busNonAC', 'wagon', 'hiRoof',
  'bike70', 'bike125', 'superbike',
  'bike125Black', 'eBikeRed', 'eBikeBlack', 'scooterBlue', 'scooterRed',
  'bike125Red', 'sportBlack', 'eBikeEnduroBlue', // R31 approved 6 Dec 01:14 PKT
  'pickup', 'cargoTruck', 'dumper', 'tanker',
];

/* ================= Stats (VEHICLE_STATS shape) =================
   topSpeed km/h, accel m/s², handling 0…1, price coins (0 = free public). */
export const PK_VEHICLE_STATS = {
  busAC: {
    name: 'AC Bus', model: 'busAC',
    color: 0x1e5fd6, // city blue + white roof
    topSpeed: 75, accel: 4.5, handling: 0.3, price: 0,
  },
  busNonAC: {
    name: 'Non-AC Bus', model: 'busNonAC',
    color: 0x0e7a5f, // green + cream (classic Pakistani bus colours)
    topSpeed: 70, accel: 4.2, handling: 0.3, price: 0,
  },
  wagon: {
    name: 'City Wagon', model: 'wagon',
    color: 0xf2f2ee, // white small van
    topSpeed: 110, accel: 8, handling: 0.5, price: 300,
  },
  hiRoof: {
    name: 'Hi-Roof Van', model: 'hiRoof',
    color: 0x2f6fd0, // blue hi-roof
    topSpeed: 105, accel: 7.5, handling: 0.45, price: 350,
  },
  bike70: {
    name: '70 Bike', model: 'bike70',
    color: 0x1a1a1a, // black 70
    topSpeed: 90, accel: 10, handling: 0.9, price: 0,
  },
  bike125: {
    name: '125 Bike', model: 'bike125',
    color: 0x8f0f0f, // deep red 125
    topSpeed: 120, accel: 14, handling: 0.92, price: 0,
  },
  superbike: {
    name: 'Super Bike', model: 'superbike',
    color: 0xc40000, // red super bike
    topSpeed: 200, accel: 20, handling: 0.95, price: 900,
  },
  // R31 bikes/scooters (owner refs 6 Dec 00:39 PKT) — free public rides.
  bike125Black: {
    name: 'Black 125 Bike', model: 'bike125Black',
    color: 0x1a1a1a, // black 125 (row ref)
    topSpeed: 120, accel: 14, handling: 0.92, price: 0,
  },
  eBikeRed: {
    name: 'Red Electric Bike', model: 'eBikeRed',
    color: 0xc40000, // red moped-style e-bike (United Spark ref, unbranded)
    topSpeed: 85, accel: 9, handling: 0.9, price: 0,
  },
  eBikeBlack: {
    name: 'Black Electric Bike', model: 'eBikeBlack',
    color: 0x1a1a1a, // black moped-style e-bike (ref)
    topSpeed: 85, accel: 9, handling: 0.9, price: 0,
  },
  scooterBlue: {
    name: 'Blue Scooter', model: 'scooterBlue',
    color: 0x2563eb, // blue/silver step-through scooter (ref, unbranded)
    topSpeed: 70, accel: 8, handling: 0.88, price: 0,
  },
  scooterRed: {
    name: 'Red Scooter', model: 'scooterRed',
    color: 0xc40000, // red/silver step-through scooter (ref, unbranded)
    topSpeed: 70, accel: 8, handling: 0.88, price: 0,
  },
  // R31 APPROVED bikes (owner 6 Dec 01:14 PKT — all 3 approved, free public).
  bike125Red: {
    name: 'Red 125 Bike', model: 'bike125Red',
    color: 0xc40000, // red 125 — classic upright commuter (Vintage shape)
    topSpeed: 120, accel: 14, handling: 0.92, price: 0,
  },
  sportBlack: {
    name: 'Black Sport Bike', model: 'sportBlack',
    color: 0x1a1a1a, // black full-fairing sport bike, red accents kept
    topSpeed: 150, accel: 16, handling: 0.93, price: 0,
  },
  eBikeEnduroBlue: {
    name: 'Blue Electric Bike', model: 'eBikeEnduroBlue',
    color: 0x2563eb, // blue full-size electric enduro, no exhaust
    topSpeed: 85, accel: 9, handling: 0.9, price: 0,
  },
  pickup: {
    name: 'Pickup Truck', model: 'pickup',
    color: 0x8a5a44, // brown double-cab pickup
    topSpeed: 130, accel: 10, handling: 0.55, price: 500,
  },
  cargoTruck: {
    name: 'Heavy Cargo Truck', model: 'cargoTruck',
    color: 0x2e8b57, // green heavy cargo
    topSpeed: 110, accel: 7, handling: 0.4, price: 1200,
  },
  dumper: {
    name: 'Dumper Truck', model: 'dumper',
    color: 0xff7a00, // orange dumper
    topSpeed: 85, accel: 6, handling: 0.35, price: 1000,
  },
  tanker: {
    name: 'Tanker Truck', model: 'tanker',
    color: 0xf2f2ee, // white/silver tanker
    topSpeed: 90, accel: 6, handling: 0.35, price: 1100,
  },
};

/* ================= Handling (VEHICLE_HANDLING shape) ================= */
export const PK_VEHICLE_HANDLING = {
  busAC:     { turnScale: 0.55, capScale: 0.55, steerEase: 3.5, suspension: 0.045, steerWheelMax: 1.2 },
  busNonAC:  { turnScale: 0.55, capScale: 0.55, steerEase: 3.5, suspension: 0.045, steerWheelMax: 1.2 },
  wagon:     { turnScale: 0.95, capScale: 0.95, steerEase: 5.5, suspension: 0.030, steerWheelMax: 1.0 },
  hiRoof:    { turnScale: 0.90, capScale: 0.90, steerEase: 5.0, suspension: 0.032, steerWheelMax: 1.0 },
  bike70:    { turnScale: 1.25, capScale: 1.10, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  bike125:   { turnScale: 1.28, capScale: 1.12, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  superbike: { turnScale: 1.32, capScale: 1.18, steerEase: 7.5, suspension: 0.018, steerWheelMax: 0 },
  bike125Black: { turnScale: 1.28, capScale: 1.12, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  eBikeRed:     { turnScale: 1.25, capScale: 1.10, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  eBikeBlack:   { turnScale: 1.25, capScale: 1.10, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  scooterBlue:  { turnScale: 1.22, capScale: 1.08, steerEase: 7.0, suspension: 0.022, steerWheelMax: 0 },
  scooterRed:   { turnScale: 1.22, capScale: 1.08, steerEase: 7.0, suspension: 0.022, steerWheelMax: 0 },
  bike125Red: { turnScale: 1.28, capScale: 1.12, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  sportBlack: { turnScale: 1.32, capScale: 1.18, steerEase: 7.5, suspension: 0.018, steerWheelMax: 0 },
  eBikeEnduroBlue: { turnScale: 1.25, capScale: 1.10, steerEase: 7.0, suspension: 0.020, steerWheelMax: 0 },
  pickup:    { turnScale: 0.95, capScale: 0.95, steerEase: 5.5, suspension: 0.030, steerWheelMax: 1.0 },
  cargoTruck: { turnScale: 0.75, capScale: 0.80, steerEase: 4.5, suspension: 0.035, steerWheelMax: 1.1 },
  dumper:    { turnScale: 0.70, capScale: 0.75, steerEase: 4.2, suspension: 0.038, steerWheelMax: 1.1 },
  tanker:    { turnScale: 0.70, capScale: 0.75, steerEase: 4.2, suspension: 0.038, steerWheelMax: 1.1 },
};

/* ================= Gears (VEHICLE_GEARS shape — 5 forward + R) ================= */
export const PK_VEHICLE_GEARS = {};
for (const m of PK_VEHICLE_TYPES) {
  PK_VEHICLE_GEARS[m] = { count: 5, tops: [0.25, 0.45, 0.65, 0.85, 1.0], accels: [1.8, 1.4, 1.2, 1.1, 1.0] };
}

/* ================= Fuel tank minutes (city-fuel.js reads
   vehicle.fuelTankMinutes; patch spec P7 wires it in createVehicle) ====== */
export const PK_FUEL_TANK_MINUTES = {
  bike70: 8, bike125: 8, superbike: 8,
  bike125Black: 8,
  // R31 approved: petrol 125/sport 8 min; electric enduro on battery 12 min.
  bike125Red: 8, sportBlack: 8, eBikeEnduroBlue: 12,
  // R31: e-bikes + scooters run on battery — 12 min on the same gauge
  // (city-fuel.js has no separate battery gauge; the gauge reads as
  // charge for these two types until the checker adds one).
  eBikeRed: 12, eBikeBlack: 12, scooterBlue: 12, scooterRed: 12,
  wagon: 10, hiRoof: 10, pickup: 10,
  busAC: 12, busNonAC: 12, cargoTruck: 12, dumper: 12, tanker: 12,
};

/* ================= Blob shadow sizes (patch spec P3) ================= */
export const PK_BLOB_SIZE = {
  busAC: [1.5, 5.2], busNonAC: [1.5, 5.2],
  wagon: [1.1, 2.4], hiRoof: [1.15, 2.6],
  bike70: [0.5, 1.1], bike125: [0.5, 1.1], superbike: [0.55, 1.2],
  bike125Black: [0.5, 1.1],
  eBikeRed: [0.5, 1.1], eBikeBlack: [0.5, 1.1],
  scooterBlue: [0.5, 1.0], scooterRed: [0.5, 1.0],
  bike125Red: [0.5, 1.1], sportBlack: [0.55, 1.2], eBikeEnduroBlue: [0.5, 1.1],
  pickup: [1.2, 2.6], cargoTruck: [1.3, 3.4], dumper: [1.3, 3.4], tanker: [1.3, 3.4],
};

/* ================= Spawn spots — VERIFIED CLEAR vs real world colliders
   (1315 colliders, probes probe-r13-w16-spots.mjs + spots2.mjs, 2 Dec 2026).
   Bazaar spots were ALL blocked by market stalls, so vans/bikes park in
   the mall lot; trucks park in the Industrial district. =============== */
export const PK_SPAWN_SPOTS = [
  { model: 'busAC', x: 30, z: 8, rotY: -Math.PI / 2 },
  { model: 'busNonAC', x: 86, z: 4, rotY: -Math.PI / 2 }, // ROUND 13 (W13): moved (90,8)->(86,4) — R13 world colliders block the old spot
  { model: 'wagon', x: 100, z: 20, rotY: 0 },
  { model: 'hiRoof', x: 160, z: 20, rotY: 0 },
  { model: 'bike70', x: 100, z: 34, rotY: 0.3 },
  { model: 'bike125', x: 140, z: 34, rotY: -0.3 },
  { model: 'superbike', x: 160, z: 34, rotY: 0.3 },
  // R31 bikes/scooters — same mall-lot rows as the proven bike spots
  // (z 34 bike row, z 44 pickup row), 10 m spacing, no new row needed.
  { model: 'bike125Black', x: 150, z: 34, rotY: -0.3 },
  { model: 'eBikeRed', x: 110, z: 44, rotY: 0.3 },
  { model: 'eBikeBlack', x: 120, z: 44, rotY: -0.3 }, // R31 FIX: was (130,44) — same spot as the hatchback (R14_W9_SPAWN_SPOTS)
  { model: 'scooterBlue', x: 150, z: 44, rotY: 0.3 },
  { model: 'scooterRed', x: 170, z: 44, rotY: -0.3 },
  // R31 APPROVED bikes — free slots in the same mall-lot rows (z 34 bike
  // row, z 44 pickup row), 10 m spacing. Spot-vs-collider check: the
  // final checker re-verified every rect against the live colliders
  // (probe-r31-semi-spots pattern); see r31-bikes-notes. eBikeEnduroBlue
  // moved (140,44)->(160,44) — the old spot was boxySuv's.
  { model: 'bike125Red', x: 120, z: 34, rotY: 0.3 },
  { model: 'sportBlack', x: 130, z: 34, rotY: -0.3 },
  { model: 'eBikeEnduroBlue', x: 160, z: 44, rotY: 0.3 }, // R31 FIX: was (140,44) — same spot as boxySuv (R14_W9_SPAWN_SPOTS)
  { model: 'pickup', x: 100, z: 44, rotY: 0 },
  { model: 'cargoTruck', x: -270, z: 292, rotY: 0 }, // ROUND 13 (W13): moved (290)->(292) — R13 industrial colliders block the old spot
  { model: 'dumper', x: -280, z: 270, rotY: 0 },
  { model: 'tanker', x: -250, z: 280, rotY: 0 },
];

/* ================= EN + UR labels (HUD prompts / map POIs) =============== */
export const PK_LABELS = {
  busAC: { en: 'AC Bus', ur: 'اے سی بس', prompt: 'Press E — Ride AC Bus — اے سی بس چلائیں' },
  busNonAC: { en: 'Non-AC Bus', ur: 'نان اے سی بس', prompt: 'Press E — Ride Non-AC Bus — نان اے سی بس چلائیں' },
  wagon: { en: 'Wagon', ur: 'ویگن', prompt: 'Press E — Drive Wagon — ویگن چلائیں' },
  hiRoof: { en: 'Hi-Roof Van', ur: 'ہائی روف', prompt: 'Press E — Drive Hi-Roof — ہائی روف چلائیں' },
  bike70: { en: '70 Bike', ur: '70 بائیک', prompt: 'Press E — Ride 70 Bike — 70 بائیک چلائیں' },
  bike125: { en: '125 Bike', ur: '125 بائیک', prompt: 'Press E — Ride 125 Bike — 125 بائیک چلائیں' },
  superbike: { en: 'Super Bike', ur: 'سپر بائیک', prompt: 'Press E — Ride Super Bike — سپر بائیک چلائیں' },
  bike125Black: { en: 'Black 125 Bike', ur: 'کالی 125 بائیک', prompt: 'Press E — Ride Black 125 Bike — کالی 125 بائیک چلائیں' },
  eBikeRed: { en: 'Red Electric Bike', ur: 'لال الیکٹرک بائیک', prompt: 'Press E — Ride Red Electric Bike — لال الیکٹرک بائیک چلائیں' },
  eBikeBlack: { en: 'Black Electric Bike', ur: 'کالی الیکٹرک بائیک', prompt: 'Press E — Ride Black Electric Bike — کالی الیکٹرک بائیک چلائیں' },
  scooterBlue: { en: 'Blue Scooter', ur: 'نیلا سکوٹر', prompt: 'Press E — Ride Blue Scooter — نیلا سکوٹر چلائیں' },
  scooterRed: { en: 'Red Scooter', ur: 'لال سکوٹر', prompt: 'Press E — Ride Red Scooter — لال سکوٹر چلائیں' },
  bike125Red: { en: 'Red 125 Bike', ur: 'لال 125 بائیک', prompt: 'Press E — Ride Red 125 Bike — لال 125 بائیک چلائیں' },
  sportBlack: { en: 'Black Sport Bike', ur: 'کالی سپورٹ بائیک', prompt: 'Press E — Ride Black Sport Bike — کالی سپورٹ بائیک چلائیں' },
  eBikeEnduroBlue: { en: 'Blue Electric Bike', ur: 'نیلی الیکٹرک بائیک', prompt: 'Press E — Ride Blue Electric Bike — نیلی الیکٹرک بائیک چلائیں' },
  pickup: { en: 'Pickup Truck', ur: 'پک اپ', prompt: 'Press E — Drive Pickup — پک اپ چلائیں' },
  cargoTruck: { en: 'Cargo Truck', ur: 'کارگو ٹرک', prompt: 'Press E — Drive Cargo Truck — کارگو ٹرک چلائیں' },
  dumper: { en: 'Dumper Truck', ur: 'ڈمپر', prompt: 'Press E — Drive Dumper — ڈمپر چلائیں' },
  tanker: { en: 'Tanker Truck', ur: 'ٹینکر', prompt: 'Press E — Drive Tanker — ٹینکر چلائیں' },
};

/* ================= Traffic variants (city-traffic.js patch spec P6) ======
   kind: 'bus' (ring-road loop) | 'car' (avenue lanes) | 'bike' (avenue bike).
   cruiseKmh is the traffic cruise speed; radius is the collision radius. */
export const PK_TRAFFIC = {
  busAC:     { kind: 'bus', length: 10.9, width: 2.5, wheelRadius: 0.45, colors: [0x1e5fd6, 0x0a4fa8], cruiseKmh: 29, radius: 2.5, ac: true },
  busNonAC:  { kind: 'bus', length: 10.3, width: 2.5, wheelRadius: 0.45, colors: [0x0e7a5f, 0x2e8b57], cruiseKmh: 29, radius: 2.5, ac: false },
  wagon:     { kind: 'car', length: 4.2, width: 1.7, wheelRadius: 0.34, colors: [0xf2f2ee, 0x2f6fd0, 0xc40000], cruiseKmh: 38, radius: 1.6 },
  hiRoof:    { kind: 'car', length: 4.8, width: 1.85, wheelRadius: 0.35, colors: [0x2f6fd0, 0xf2f2ee, 0xff7a00], cruiseKmh: 36, radius: 1.6 },
  bike70:    { kind: 'bike', length: 1.9, width: 0.6, wheelRadius: 0.30, colors: [0x1a1a1a, 0x2f6fd0], cruiseKmh: 40, radius: 1.2 },
  bike125:   { kind: 'bike', length: 2.1, width: 0.65, wheelRadius: 0.36, colors: [0x8f0f0f, 0x1a1a1a], cruiseKmh: 50, radius: 1.2 },
  superbike: { kind: 'bike', length: 2.2, width: 0.7, wheelRadius: 0.34, colors: [0xc40000, 0x111111], cruiseKmh: 65, radius: 1.2 },
  // R31: black 125 (row ref), red + black e-bikes, blue + red scooters.
  bike125Black: { kind: 'bike', length: 2.1, width: 0.65, wheelRadius: 0.36, colors: [0x1a1a1a, 0x8f0f0f], cruiseKmh: 50, radius: 1.2 },
  eBikeRed:     { kind: 'bike', length: 2.0, width: 0.6, wheelRadius: 0.32, colors: [0xc40000, 0x1a1a1a], cruiseKmh: 45, radius: 1.2 },
  eBikeBlack:   { kind: 'bike', length: 2.0, width: 0.6, wheelRadius: 0.32, colors: [0x1a1a1a, 0xc40000], cruiseKmh: 45, radius: 1.2 },
  scooterBlue:  { kind: 'bike', length: 1.9, width: 0.6, wheelRadius: 0.28, colors: [0x2563eb, 0xc8ccd4], cruiseKmh: 40, radius: 1.2 },
  scooterRed:   { kind: 'bike', length: 1.9, width: 0.6, wheelRadius: 0.28, colors: [0xc40000, 0xc8ccd4], cruiseKmh: 40, radius: 1.2 },
  // R31 APPROVED: red 125 (classic commuter), black sport (faired), blue
  // electric enduro (knobby 21/18 in wheels).
  bike125Red: { kind: 'bike', length: 2.15, width: 0.65, wheelRadius: 0.34, colors: [0xc40000, 0xf2ead8], cruiseKmh: 50, radius: 1.2 },
  sportBlack: { kind: 'bike', length: 2.05, width: 0.65, wheelRadius: 0.33, colors: [0x1a1a1a, 0xc40000], cruiseKmh: 55, radius: 1.2 },
  eBikeEnduroBlue: { kind: 'bike', length: 2.22, width: 0.65, wheelRadius: 0.35, colors: [0x2563eb, 0x1a1a1a], cruiseKmh: 45, radius: 1.2 },
  pickup:    { kind: 'car', length: 5.0, width: 1.9, wheelRadius: 0.38, colors: [0x8a5a44, 0x2f6fd0, 0xf2f2ee], cruiseKmh: 40, radius: 1.6 },
  cargoTruck: { kind: 'car', length: 7.6, width: 2.5, wheelRadius: 0.44, colors: [0x2e8b57, 0x1e5fd6], cruiseKmh: 32, radius: 2.0 },
  dumper:    { kind: 'car', length: 7.0, width: 2.5, wheelRadius: 0.44, colors: [0xff7a00, 0xffc400], cruiseKmh: 30, radius: 2.0 },
  tanker:    { kind: 'car', length: 7.4, width: 2.5, wheelRadius: 0.44, colors: [0xf2f2ee, 0xd8d8de], cruiseKmh: 30, radius: 2.0 },
};

/* ================= GLB swap — node names (patch spec P0) ================
   Exact names first, then fuzzy. Wheels split by local z (front = max z);
   6-wheelers: the middle axle is the mid-z wheel pair. */
export const PK_NODE_NAMES = {
  wheel: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR', 'Wheel_ML', 'Wheel_MR',
    'wheelFront', 'wheelRear', 'FrontWheel', 'RearWheel', 'Wheel_Front', 'Wheel_Rear',
    'Front_Wheel', 'Rear_Wheel'], // R31 e-bike wheels are Front_Wheel / Rear_Wheel
  steering: ['Steering_Wheel', 'SteeringWheel', 'steeringWheel', 'Steering'],
  door: ['Door', 'door', 'Door_Front', 'Door_Side'],
  seat: ['Seat', 'seat', 'Saddle', 'saddle'],
};

/* ================= W0 GLB MAP (swap-ready, from W0's optimize log) =====
   W0 delivered real Vinish GLBs while this module was being built
   (assets/vehicles/, optimize log /tmp/optimize-full2.log — 63 JOBs;
   delivery report r13-w0-delivery-report.json still pending at build
   time). Status per model:
   - 'glb-ready': file decimated to ≤25k tris, minY ≈ 0 (sits on the
     ground), separate wheel nodes, forward +z, scale 1 — the coordinator
     can swap it in via patch spec P0 with the nodes listed here. The
     dumper/tanker/cargotruck log lines first looked sunk (minY -0.7..-1.0)
     but a DIRECT Blender inspection of the delivered files (18:15 PKT)
     shows minY ≈ 0 — the log measured the pre-decimation source; the
     delivered files are fine, just oversized (3.1 m wide, 8.1–8.8 m long).
   - 'glb-needs-fix': (none currently — the two that looked like this were
     corrected by direct inspection; the status is kept for future drops).
   - 'procedural': no usable wheeled GLB exists for this type (the only
     candidates are single-mesh, so their wheels could never spin) —
     the procedural model IS the delivery; no swap pending.
   Licence for all Vinish files: CC BY 4.0 — credit line per file:
   `"<Name>" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0`
   (coordinator adds to game credits). Sizes are [width, height, length]
   in metres, three.js coords, as reported by W0's optimize job. */
export const PK_GLB_MAP = {
  busAC: {
    file: 'assets/vehicles/vinish-bus-coach.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 22762, size: [2.35, 3.08, 10.91], minY: 0.0, scale: 0.82, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Drive_L', 'Wheel_Drive_R', 'Wheel_Tag_L', 'Wheel_Tag_R'], doors: ['Door_1'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'R31 (owner: buses robot/not changed, wants latest real buses): Vinish "Touring Coach" (vinish.dev/free-3d-models/buses, CC BY 4.0, 13 m 3-axle coach, raked wrap windscreen, dark tinted glass, luggage bays, full interior, separate wheels/door/steering) decimated + material-consolidated in Blender; scale 0.82 fits the 10 m PK spawn/blob. Tinted glass, NO box passengers. Procedural buildBusAC stays only as load-failure fallback (its box passengers removed R31). Coordinator: add busAC+busNonAC to index.html _fleetModels or they never load.',
  },
  busNonAC: {
    file: 'assets/vehicles/vinish-bus-electric.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 18498, size: [2.60, 2.77, 10.33], minY: 0.0, scale: 0.85, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'], doors: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b', 'Door_3a', 'Door_3b'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'R31: Vinish "Electric Bus" (CC BY 4.0, rounded white/green modern city bus, 3 double doors, full interior, separate wheels/doors/steering) decimated + consolidated; green/white livery keeps the non-AC green identity; "100% electric" labels dropped in processing. Tinted glass, no box passengers. Procedural buildBusNonAC is load-failure fallback only.',
  },
  wagon: {
    file: null, source: null, licence: null,
    tris: null, size: null, minY: null, scale: 1, forwardAxis: '+z',
    nodes: {},
    status: 'procedural',
    note: 'No small-van wheeled GLB exists: mint-minivan.glb is one mesh (no wheels). The tall van GLB goes to hiRoof instead.',
  },
  hiRoof: {
    file: 'assets/vehicles/vinish-van.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2560, size: [2.08, 2.4, 5.482], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    note: 'Tall van (2.4 m high, 5.48 m long) — the hi-roof size, not a small wagon.',
  },
  bike70: {
    file: 'assets/vehicles/vinish-bike-70.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9895, size: [0.758, 1.367, 1.79], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
  },
  bike125: {
    file: 'assets/vehicles/vinish-bike-125.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 7023, size: [0.833, 1.378, 2.045], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
  },
  superbike: {
    file: 'assets/vehicles/vinish-bike-super.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9895, size: [0.81, 1.168, 2.02], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
  },
  // ---- R31 bikes/scooters (owner refs 6 Dec 00:39 PKT, unbranded) ----
  bike125Black: {
    file: 'assets/vehicles/vinish-bike-125-black.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 7023, size: [0.833, 1.315, 2.023], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31: the game\'s own vinish-bike-125.glb (Vinish "Street Motorcycle", CC BY 4.0) recoloured black (Paint_Orange -> 0x141414; red frame kept as the accent), textures downscaled to 512. Black 125 of the owner\'s red+black row ref. No brand/logo anywhere.',
  },
  eBikeRed: {
    file: 'assets/vehicles/vinish-ebike-moped-red.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 12537, size: [0.738, 1.251, 1.961], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Front_Wheel', 'Rear_Wheel'], crank: 'Crank' },
    status: 'glb-ready',
    note: 'R31: Vinish "Moped-Style E-Bike" (https://vinish.dev/free-3d-models/e-bikes-and-electric-scooters, CC BY 4.0 — fat tyres, long bench seat, battery box in frame, big round headlamp, twin rear shocks) decimated 75,467 -> 12,537 tris, recoloured red (Paint_Black -> 0xC40000, Paint_Sand -> black), images downscaled to 512. Red electric 70-style bike of the owner ref (United Spark shape, NO United logo/text anywhere).',
  },
  eBikeBlack: {
    file: 'assets/vehicles/vinish-ebike-moped-black.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 12537, size: [0.738, 1.251, 1.961], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Front_Wheel', 'Rear_Wheel'], crank: 'Crank' },
    status: 'glb-ready',
    note: 'R31: same Vinish "Moped-Style E-Bike" source as eBikeRed, recoloured black (Paint_Black -> 0x141414, Paint_Sand -> black), decimated 75,467 -> 12,537 tris. Black electric bike of the owner ref. No brand/logo anywhere.',
  },
  scooterBlue: {
    file: 'assets/vehicles/vinish-scooter-blue.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 10652, size: [0.761, 1.29, 1.909], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31: Vinish "Scooter" (https://vinish.dev/free-3d-models/motorcycles, CC BY 4.0 — modern-retro step-through, legshield, ribbed floorboard, long seat, chrome rear rack) decimated 57,365 -> 10,652 tris, recoloured blue/silver (Paint_Mint -> 0x2563EB, Paint_Cream -> silver 0xC8CCD4), seat retextured black (Seat_Brown texture removed, plain black), images downscaled to 512. Blue/silver scooter of the owner ref (Saige shape, NO Saige logo/text anywhere).',
  },
  scooterRed: {
    file: 'assets/vehicles/vinish-scooter-red.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 10652, size: [0.761, 1.29, 1.909], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31: same Vinish "Scooter" source as scooterBlue, recoloured red/silver (Paint_Mint -> 0xC40000, Paint_Cream -> silver 0xC8CCD4), seat retextured black, decimated 57,365 -> 10,652 tris. Red/silver scooter of the owner ref. No brand/logo anywhere.',
  },
  // ---- R31 APPROVED bikes (owner 6 Dec 01:14 PKT — all 3 approved) ----
  bike125Red: {
    file: 'assets/vehicles/vinish-vintage-motorcycle-red.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 11107, size: [0.88, 1.25, 2.141], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31 APPROVED (owner 6 Dec 01:14 PKT — "red 125"): Vinish "Vintage Motorcycle" (https://vinish.dev/free-3d-models/motorcycles, CC BY 4.0 — classic upright commuter, round headlamp, visible engine, spoked wheels, brown leather seat/saddlebag) decimated 70,656 -> 11,107 tris, recoloured red (Paint_Black -> 0xC40000; cream tank panel + gold pinstripe + brown seat kept), images downscaled to 512. The 125-style silhouette the owner asked for after rejecting the red 70 moped. No brand/logo anywhere.',
  },
  sportBlack: {
    file: 'assets/vehicles/vinish-sport-motorcycle-black.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 13507, size: [0.808, 1.172, 2.024], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31 APPROVED (owner 6 Dec 01:14 PKT — "black sport"): Vinish "Sport Motorcycle" (https://vinish.dev/free-3d-models/motorcycles, CC BY 4.0 — full-fairing sport bike, gold forks, twin discs) decimated 85,074 -> 13,506 tris, recoloured black (Paint_White -> 0x141414; red accents, gold forks kept), images downscaled to 512. No brand/logo anywhere.',
  },
  eBikeEnduroBlue: {
    file: 'assets/vehicles/innerscene-electric-enduro-blue.glb', source: 'Innerscene', licence: 'CC0 1.0',
    tris: 10428, size: [0.811, 1.335, 2.216], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'R31 APPROVED (owner 6 Dec 01:14 PKT — "blue electric"): Innerscene "Electric enduro motorcycle with headlight" (https://www.innerscene.com/tools/library/3d-parts, CC0 1.0 — full-size electric enduro, covered battery pack, mid motor + chain, 21/18 in knobby tyres, headlight, no exhaust) decimated 49,344 -> 10,428 tris, recoloured blue (texture-driven "Bodywork plastic" unlinked + set to 0x2563EB; graphite plastics kept), images downscaled to 512. Rotated -90 deg about Z + recentred in Blender (source origin sat near the rear wheel, length along X) and Wheel_Front/Wheel_Rear pivot empties added at the axles (front z +0.708, rear z -0.762) so the game can spin the wheels — the source had flat wheel meshes with no pivots. No brand/logo anywhere.',
  },
  pickup: {
    file: 'assets/vehicles/vinish-pickup.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2670, size: [2.04, 1.995, 5.402], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
  },
  cargoTruck: {
    file: 'assets/vehicles/vinish-boxtruck.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2650, size: [2.4, 3.4, 7.055], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    note: 'vinish-cargotruck.glb also exists (16160 tris, 4 wheels, minY 0.002 by direct inspection — the log line minY -1.0 was the pre-decimation source) — boxtruck is the clean cargo candidate (right-sized 2.4 m wide); cargotruck is the alternate.',
  },
  dumper: {
    file: 'assets/vehicles/vinish-dumper.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9886, size: [3.119, 3.203, 8.1], minY: 0.002, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right', 'Wheel_4_Left', 'Wheel_4_Right'], bed: 'Bed', tailgate: 'Tailgate', steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'CORRECTED 18:15 PKT by direct Blender inspection of the delivered file: it sits ON the ground (minY 0.002), NOT sunk — W0\'s optimize log line (minY -0.741, size 3.2/3.95/8.23) was measured on the pre-decimation source or mis-axed; trust the file. OVERSIZED though: 3.12 m wide, 8.1 m long (8 wheels, 4 axles) — use scale ~0.85 or as-is as a big truck. Forward axis +z per W0 survey, not re-verified here. R15F W5: tris corrected 21985 (measured by r15f-w5-verify-fix.mjs — the old 20275 was stale).',
  },
  tanker: {
    file: 'assets/vehicles/vinish-tanker.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9889, size: [3.092, 3.6, 8.771], minY: 0.004, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'CORRECTED 18:15 PKT by direct Blender inspection of the delivered file: it sits ON the ground (minY 0.004), NOT sunk — W0\'s optimize log line (minY -0.693, size 4.6/4.28/8.74) was measured on the pre-decimation source or mis-axed; trust the file. OVERSIZED: 3.09 m wide, 8.77 m long — use scale ~0.85 or as-is as a big truck. Forward axis +z per W0 survey, not re-verified here. R15F W5: tris corrected 21997 (measured by r15f-w5-verify-fix.mjs — the old 17177 was stale).',
  },
};

/** Merge the 11 PK entries into live tables (vehicles.js tables in the
 *  browser; the harness passes the real imported objects). Returns the
 *  number of models registered. Safe to call twice (idempotent overwrite). */
export function registerPKVehicles(statsTable, handlingTable, gearsTable) {
  let n = 0;
  for (const m of PK_VEHICLE_TYPES) {
    if (statsTable) statsTable[m] = PK_VEHICLE_STATS[m];
    if (handlingTable) handlingTable[m] = PK_VEHICLE_HANDLING[m];
    if (gearsTable) gearsTable[m] = PK_VEHICLE_GEARS[m];
    n++;
  }
  return n;
}

/* ================= Canvas textures (same pattern as vehicles.js) ========
   Own texts only ("GCC 101" plates, "AC BUS" signs) — never a copied or
   real plate/sign. The harness canvas stub no-ops the 2D calls. */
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
  g.strokeStyle = '#d8d8de'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#26262e';
  g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c8c8d0'; g.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.beginPath(); g.moveTo(32, 32);
    g.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke();
  }
  g.fillStyle = '#9a9aa2';
  g.beginPath(); g.arc(32, 32, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a3a42';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.63;
    g.beginPath(); g.arc(32 + Math.cos(a) * 5, 32 + Math.sin(a) * 5, 1.6, 0, Math.PI * 2); g.fill();
  }
  _spokeTex = new THREE.CanvasTexture(c);
  _spokeTex.colorSpace = THREE.SRGBColorSpace;
  return _spokeTex;
}

/* ================= Builder factory ======================================
   One helper set per vehicle build, bound to that vehicle's group — the
   same helpers buildCarMeshes uses in vehicles.js (profilePrism, addWheel
   with REAL alloy rims, lights, steering wheel, plates, signs). */
function makeBuilder(group, bodyMat, glassMat, darkMat) {
  const frontPivots = [];
  const wheels = [];
  const lightMats = { head: [], tail: [] };
  const wheelPivots = [];
  let steerWheelSpin = null;
  let busDoor = null;
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = wheelPivots;

  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8d8de, roughness: 0.15, metalness: 0.9 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 });
  const spokePlaneGeo = new THREE.PlaneGeometry(1, 1);
  const spokeMat = new THREE.MeshBasicMaterial({
    map: spokeTexture(), transparent: true, side: THREE.DoubleSide,
  });
  const plateGeo = new THREE.PlaneGeometry(0.55, 0.14);

  function addBox(w, h, d, mat, x, y, z, castShadow = true, rx = 0, name = '') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    m.castShadow = castShadow;
    if (name) m.name = name;
    group.add(m);
    return m;
  }
  // Curved side silhouette (Catmull-Rom, centripetal — no overshoot),
  // extruded across the body width. ~64 tris vs 12 for a box; the curved
  // silhouette is what makes a vehicle read as real instead of a box.
  function profilePrism(points, width, mat, samples = 16, name = '') {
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
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    if (name) m.name = name;
    group.add(m);
    return m;
  }
  // REAL wheel: black tyre + metallic rim barrel + 5-spoke faces on both
  // sides (children of the tyre so they spin with it) — never a disc.
  function addWheel(x, z, radius, front, tyreWidth = 0.3) {
    const pivot = new THREE.Group();
    pivot.position.set(x, radius, z);
    const tyre = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, tyreWidth, 18), darkMat,
    );
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    pivot.add(tyre);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, tyreWidth + 0.02, 8), rimMat,
    );
    tyre.add(rim);
    for (const sy of [-1, 1]) {
      const sp = new THREE.Mesh(spokePlaneGeo, spokeMat);
      sp.rotation.x = Math.PI / 2;
      sp.position.y = sy * (tyreWidth / 2 + 0.01);
      sp.scale.setScalar(radius * 1.15);
      tyre.add(sp);
    }
    group.add(pivot);
    wheels.push(tyre);
    wheelPivots.push(pivot);
    if (front) frontPivots.push(pivot);
    return pivot;
  }
  function addArch(x, z, radius, halfW = 0.34) {
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.08, radius + 0.08, halfW, 10, 1, true, 0, Math.PI),
      bodyMat,
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.set(x, radius, z);
    arch.castShadow = true;
    group.add(arch);
  }
  function addLights(frontZ, rearZ, y = 0.52, halfW = 0.6) {
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    lightMats.head.push(headMat);
    lightMats.tail.push(tailMat);
    for (const s of [-1, 1]) {
      addBox(0.42, 0.14, 0.06, headMat, s * halfW, y, frontZ, false);
      addBox(0.42, 0.035, 0.06, headMat, s * halfW, y + 0.085, frontZ, false);
      addBox(0.42, 0.12, 0.06, tailMat, s * halfW, y + 0.03, rearZ, false);
    }
  }
  function addBumpers(frontZ, rearZ, y = 0.42, w = 1.75) {
    addBox(w, 0.16, 0.2, darkMat, 0, y, frontZ + 0.03);
    addBox(w, 0.16, 0.2, darkMat, 0, y, rearZ - 0.03);
  }
  function addGrille(frontZ, y = 0.52, w = 0.78) {
    addBox(w, 0.16, 0.04, chromeMat, 0, y, frontZ + 0.01, false);
    addBox(w - 0.08, 0.1, 0.05, darkMat, 0, y, frontZ + 0.02, false);
  }
  function addExhaust(rearZ, x = 0.55, y = 0.32) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 6), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(x, y, rearZ - 0.05);
    ex.castShadow = true;
    group.add(ex);
    return ex;
  }
  function addPlate(text, rearZ) {
    const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ map: plateTexture(text) }));
    plate.name = 'license-plate';
    plate.position.set(0, 0.45, rearZ - 0.03);
    plate.rotation.y = Math.PI;
    group.add(plate);
    return plate;
  }
  function addSign(text, y, z, w = 1.7, h = 0.42) {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTexture(text) }));
    sign.position.set(0, y, z);
    group.add(sign);
    return sign;
  }
  function addSteeringWheel(x, y, z) {
    const mount = new THREE.Group();
    mount.position.set(x, y, z);
    mount.rotation.x = -0.45;
    const spin = new THREE.Group();
    mount.add(spin);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18), darkMat);
    rim.castShadow = true;
    spin.add(rim);
    for (let i = 0; i < 3; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), darkMat);
      spoke.position.set(Math.sin((i / 3) * Math.PI * 2) * 0.1, -Math.cos((i / 3) * Math.PI * 2) * 0.1, 0);
      spin.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), darkMat);
    hub.rotation.x = Math.PI / 2;
    spin.add(hub);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), darkMat);
    column.rotation.x = 1.1;
    column.position.set(0, -0.12, -0.12);
    mount.add(column);
    group.add(mount);
    steerWheelSpin = spin;
    group.userData.steerWheelSpin = spin;
    return spin;
  }
  function addMirrorsDoorLines(mirrorX, mirrorY, mirrorZ, doorX, doorY, doorZ, doorLen) {
    for (const s of [-1, 1]) {
      addBox(0.1, 0.14, 0.2, darkMat, s * mirrorX, mirrorY, mirrorZ, false);
      addBox(0.22, 0.03, 0.05, darkMat, s * (mirrorX - 0.1), mirrorY, mirrorZ, false);
      addBox(0.03, 0.06, doorLen, darkMat, s * doorX, doorY, doorZ, false);
    }
  }
  function addHeadlightBeam(frontZ, y = 0.6) {
    const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
    beam.position.set(0, y, frontZ);
    beam.target.position.set(0, 0, frontZ + 12);
    group.add(beam);
    group.add(beam.target);
    return beam;
  }
  // Sliding double door (kerb side +x) — same contract as the city bus:
  // update() slides the panels apart when stopped. Returns the busDoor.
  function addBusDoor(doorZ0, doorZ1, y = 1.3, h = 1.85) {
    const doorPanelGeo = new THREE.BoxGeometry(0.06, h, 0.72);
    const panelA = new THREE.Mesh(doorPanelGeo, glassMat);
    panelA.position.set(1.26, y, doorZ0);
    const panelB = new THREE.Mesh(doorPanelGeo, glassMat);
    panelB.position.set(1.26, y, doorZ1);
    group.add(panelA);
    group.add(panelB);
    busDoor = {
      panelA, panelB,
      closedA: doorZ0, closedB: doorZ1, slide: 0.7,
      open: 0, target: 0, mode: 'auto',
    };
    group.userData.busDoor = busDoor;
    return busDoor;
  }
  // Window pillars: body-colour strips over a glass band, so the side
  // reads as separate windows, not one long black slab.
  function addBusPillars(zList, side, y = 1.95, h = 0.9) {
    const pillarGeo = new THREE.PlaneGeometry(0.09, h);
    for (const z of zList) {
      const p = new THREE.Mesh(pillarGeo, bodyMat);
      p.position.set(side * 1.27, y, z);
      p.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(p);
    }
  }

  return {
    frontPivots, wheels, lightMats, wheelPivots,
    get steerWheelSpin() { return steerWheelSpin; },
    get busDoor() { return busDoor; },
    rimMat, chromeMat, whiteMat,
    addBox, profilePrism, addWheel, addArch, addLights, addBumpers,
    addGrille, addExhaust, addPlate, addSign, addSteeringWheel,
    addMirrorsDoorLines, addHeadlightBeam, addBusDoor, addBusPillars,
  };
}

/* ================= BUS INTERIOR (ROUND 15 W7 — PREMIUM BUS) ==============
   Shared by busAC + busNonAC (both are 10 m on the same chassis).
   12 seats (6 rows x 2 sides) + driver seat, handrails, ceiling
   light, driver + 6 seated passengers — all visible through the
   clear side glass (buildBusBase returns sideGlass for the band /
   panes). Seats + rails are each ONE merged mesh; each person is ONE
   vertex-coloured merged mesh (torso + head + hair + seated legs +
   arms). The lower body box's top (y 1.4) is the floor; the window
   band (y 1.5..2.4) is glass, so the cabin reads from outside. */
const busVcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const _busBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const _busHeadGeo = new THREE.SphereGeometry(0.11, 8, 5);
// parts: [geo, hex, x, y, z, sx, sy, sz] -> one vertex-coloured mesh.
function busColoredMesh(parts) {
  const geos = parts.map(([geo, hex, x, y, z, sx, sy, sz]) => {
    const g = geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion(),
      new THREE.Vector3(sx, sy, sz)));
    const col = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  const mesh = new THREE.Mesh(merged, busVcMat);
  mesh.castShadow = false;
  return mesh;
}
const BUS_SEAT_ROWS = [-3.6, -2.5, -1.4, -0.3, 0.8, 1.9];
const BUS_PASSENGERS = [
  // x, z, shirt, skin, hair (longHair = female, hair down the back)
  { x: -0.72, z: -3.6, shirt: 0x8c2f2f, skin: 0xc98d64, hair: 0x1a1a1a },
  { x: 0.72, z: -2.5, shirt: 0x2c4a6b, skin: 0xd9a077, hair: 0x3a2418 },
  { x: -0.72, z: -1.4, shirt: 0x3a7d44, skin: 0x8a5a3b, hair: 0x1a1a1a, longHair: true },
  { x: 0.72, z: -0.3, shirt: 0xd9c9a8, skin: 0xe8b48a, hair: 0x5a3a22 },
  { x: -0.72, z: 0.8, shirt: 0x6b4fa3, skin: 0xc98d64, hair: 0x1a1a1a },
  { x: 0.72, z: 1.9, shirt: 0x1f1f1f, skin: 0xa06b42, hair: 0xdddddd, longHair: true },
];
function busSeatedPerson(x, z, shirt, skin, hair, longHair) {
  const parts = [
    [_busBoxGeo, shirt, x, 1.78, z, 0.36, 0.5, 0.22], // torso
    [_busBoxGeo, shirt, x - 0.22, 1.75, z, 0.08, 0.4, 0.1], // arm L
    [_busBoxGeo, shirt, x + 0.22, 1.75, z, 0.08, 0.4, 0.1], // arm R
    [_busHeadGeo, skin, x, 2.14, z, 1, 1, 1], // head
    [_busHeadGeo, hair, x, 2.18, z - 0.02, 1.05, 0.75, 1.05], // hair cap
    [_busBoxGeo, 0x2a2a30, x, 1.52, z + 0.18, 0.36, 0.12, 0.42], // seated legs (thighs forward)
  ];
  if (longHair) parts.push([_busBoxGeo, hair, x, 1.95, z - 0.12, 0.2, 0.35, 0.08]); // hair down the back
  const mesh = busColoredMesh(parts);
  mesh.name = 'bus-passenger';
  return mesh;
}
function addBusInterior(group, chromeMat) {
  // Seats: 12 (6 rows x 2 sides) + driver seat — ONE merged mesh.
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2c4a6b, roughness: 0.9 });
  const seatGeos = [];
  const seatBox = (x, y, z, w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    seatGeos.push(g);
  };
  for (const z of BUS_SEAT_ROWS) {
    for (const s of [-1, 1]) {
      seatBox(s * 0.72, 1.45, z, 0.55, 0.1, 0.5); // base
      seatBox(s * 0.72, 1.75, z - 0.24, 0.55, 0.55, 0.08); // backrest
    }
  }
  seatBox(-0.72, 1.45, 3.85, 0.55, 0.1, 0.5); // driver seat base
  seatBox(-0.72, 1.75, 3.61, 0.55, 0.55, 0.08); // driver seat back
  const seats = new THREE.Mesh(mergeGeometries(seatGeos, false), seatMat);
  for (const g of seatGeos) g.dispose();
  seats.name = 'bus-seats';
  seats.castShadow = false;
  group.add(seats);
  // Handrails: 4 upright poles + 1 centre ceiling rail — ONE merged mesh.
  const railGeos = [];
  for (const [x, z] of [[-1.15, -2.0], [1.15, -2.0], [1.15, 2.6], [1.15, 4.2]]) {
    const g = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6);
    g.translate(x, 1.95, z);
    railGeos.push(g);
  }
  const railBar = new THREE.CylinderGeometry(0.025, 0.025, 7.5, 6);
  railBar.rotateX(Math.PI / 2);
  railBar.translate(0, 2.38, -0.6);
  railGeos.push(railBar);
  const rails = new THREE.Mesh(mergeGeometries(railGeos, false), chromeMat);
  for (const g of railGeos) g.dispose();
  rails.name = 'bus-handrails';
  rails.castShadow = false;
  group.add(rails);
  // Ceiling light strip (warm, glows through the glass at night).
  // ROUND 15 (W7 fix): y 2.39 — the first version sat at 2.44, inside
  // the roof slab (2.41..2.59), so the strip was invisible from the
  // cabin. It hangs just below the roof underside now.
  const light = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.03, 7.5),
    new THREE.MeshBasicMaterial({ color: 0xfff2cc }));
  light.position.set(0, 2.39, -0.5);
  light.name = 'bus-ceiling-light';
  group.add(light);
  // R31: NO box driver/passengers (owner: box people = robots). The
  // fallback bus runs with tinted glass + empty seats; the GLB coach /
  // electric bus (PK_GLB_MAP) is the real delivery.
}

/* ================= BUSES ==================================================
   Both are 10 m city buses on the same chassis (wheels r 0.45 at ±3.2,
   sliding kerb-side doors, steering wheel) but read instantly apart:
   - AC: SEALED tinted window band (one dark glass run, pillars only),
     BIG roof AC pod with grille slats + fan circles, 'AC BUS' sign.
   - non-AC: OPENABLE windows — the band is split into sliding panes,
     two of them slid open (dark gaps showing the interior), TWO raised
     roof VENT hatches (no AC pod), 'NON-AC BUS' sign, green/cream paint. */
function buildBusBase(mats, signText, plateText) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const b = makeBuilder(group, bodyMat, glassMat, darkMat);
  const { whiteMat } = b;
  // ROUND 15 (W7 — PREMIUM BUS): clear side glass. Vehicle glass is
  // opaque dark by default (cars) — a bus with opaque sides can never
  // show its cabin, so the two PK buses get their own clear glass
  // (windshield + rear + side band/panes). The driver reads from the
  // front, first-person sees out, and the interior shows through.
  const sideGlass = new THREE.MeshStandardMaterial({
    // R31: tinted glass (was clear 0.32 showing box passengers — owner
    // rejected robot/box people; fallback bus now shows seat silhouettes
    // only, the real GLB bus is the delivery).
    color: 0x14202c, roughness: 0.06, metalness: 0.1,
    transparent: true, opacity: 0.82, envMapIntensity: 1.0,
  });
  b.addBox(2.5, 1.1, 10, bodyMat, 0, 0.85, 0);                 // lower body
  b.addBox(2.5, 0.18, 10, whiteMat, 0, 2.5, 0);                // white roof
  b.addBox(2.2, 1.0, 0.08, sideGlass, 0, 1.95, 4.96, true, -0.12); // windshield
  b.addBox(2.2, 0.9, 0.08, sideGlass, 0, 1.95, -4.96);          // rear window
  // Split windshield: centre pillar down the front glass.
  const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.0), bodyMat);
  wp.position.set(0, 1.95, 5.01);
  group.add(wp);
  b.addSign(signText, 2.42, 5.03);
  // Fog lights + rear engine vents + door frame strips.
  for (const s of [-1, 1]) {
    const fogMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
    b.lightMats.head.push(fogMat);
    b.addBox(0.2, 0.1, 0.06, fogMat, s * 0.8, 0.45, 5.03, false);
    b.addBox(0.04, 1.9, 0.08, bodyMat, 1.28, 1.3, s > 0 ? 4.2 : 2.6, false);
  }
  b.addBox(1.2, 0.06, 0.04, darkMat, 0, 1.0, -5.03, false);
  b.addBox(1.2, 0.06, 0.04, darkMat, 0, 1.2, -5.03, false);
  b.addBusDoor(3.025, 3.775);
  b.addSteeringWheel(-0.7, 1.5, 4.2);
  b.addMirrorsDoorLines(1.32, 2.15, 4.7, 1.26, 1.0, 0, 7);
  b.addWheel(-1.15, 3.2, 0.45, true);
  b.addWheel(1.15, 3.2, 0.45, true);
  b.addWheel(-1.15, -3.2, 0.45, false);
  b.addWheel(1.15, -3.2, 0.45, false);
  b.addArch(-1.15, 3.2, 0.45); b.addArch(1.15, 3.2, 0.45);
  b.addArch(-1.15, -3.2, 0.45); b.addArch(1.15, -3.2, 0.45);
  b.addLights(5.02, -5.02, 0.75);
  b.addGrille(5.02, 0.75);
  b.addBumpers(5.02, -5.02, 0.55, 2.4);
  b.addExhaust(-5.02, 0.8, 0.35);
  b.addPlate(plateText, -5.02);
  // ROUND 15 (W7 — PREMIUM BUS): waist rail closes the 1.4..1.5 slit
  // between the lower body and the window band; slim rails along
  // both top side edges read as the curved roofline of a real bus
  // (the roof slab itself is flat). Then the full interior.
  b.addBox(2.52, 0.12, 9.9, bodyMat, 0, 1.46, 0, false);
  {
    const railGeos = [];
    for (const s of [-1, 1]) {
      const g = new THREE.CylinderGeometry(0.07, 0.07, 9.8, 8);
      g.rotateX(Math.PI / 2);
      g.translate(s * 1.22, 2.56, 0);
      railGeos.push(g);
    }
    const merged = mergeGeometries(railGeos, false);
    for (const g of railGeos) g.dispose();
    const roofRails = new THREE.Mesh(merged, whiteMat);
    roofRails.name = 'roof-rails';
    group.add(roofRails);
  }
  addBusInterior(group, b.chromeMat);
  return { group, b, sideGlass };
}

export function buildBusAC(mats) {
  const { group, b, sideGlass } = buildBusBase(mats, 'AC BUS', 'GCC 801');
  const { bodyMat } = mats;
  // SEALED windows: one continuous CLEAR band + pillar strips (no
  // gaps) — ROUND 15 (W7): clear, not tinted dark, so the interior
  // (seats + passengers, buildBusBase) shows through.
  b.addBox(2.52, 0.9, 8.8, sideGlass, 0, 1.95, -0.3, true, 0, 'sealed-window-band');
  b.addBusPillars([-3.9, -2.8, -1.7, -0.6, 0.5, 1.6, 2.7, 3.8], -1);
  b.addBusPillars([-3.9, -2.8, -1.7, -0.6, 0.5, 1.6], 1);
  // BIG roof AC unit: pod + grille slats + two fan circles + side vents.
  const acPod = b.addBox(1.6, 0.26, 3.4, b.whiteMat, 0, 2.72, -0.5, true, 0, 'ac-pod');
  acPod.name = 'ac-pod';
  for (let i = 0; i < 5; i++) {
    b.addBox(1.5, 0.03, 0.08, mats.darkMat, 0, 2.86, -1.9 + i * 0.7, false);
  }
  for (const fx of [-0.5, 0.5]) {
    const fan = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12), mats.darkMat);
    fan.position.set(fx, 2.87, -0.5);
    fan.name = 'ac-fan';
    group.add(fan);
  }
  // AC stripe down the flank (cool blue line under the windows).
  for (const s of [-1, 1]) {
    b.addBox(0.03, 0.12, 9.4, new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.4 }),
      s * 1.26, 1.42, 0, false);
  }
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.45, beam: b.addHeadlightBeam(5.0) };
}

export function buildBusNonAC(mats) {
  const { group, b, sideGlass } = buildBusBase(mats, 'NON-AC BUS', 'GCC 802');
  const { bodyMat, darkMat } = mats;
  // OPENABLE windows: the band is separate sliding panes; two panes are
  // slid OPEN (offset along z, leaving a real opening onto the
  // interior — ROUND 15 (W7): the old black gap planes are GONE, the
  // opening now shows the actual cabin, seats and passengers) and the
  // rest sit shut — the classic non-AC bus look. Panes are clear
  // glass, so the interior shows through the shut ones too.
  const paneGeo = new THREE.BoxGeometry(0.04, 0.9, 1.0);
  const openIdx = new Set([2, 5]); // panes slid open (per side)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -3.85 + i * 1.1;
      // Kerb side (+x): the sliding door spans z 2.65..4.15 — no window
      // panes or frame strips there, or they would sit ON the door.
      if (s > 0 && z > 2.6 && z < 4.2) continue;
      const pane = new THREE.Mesh(paneGeo, sideGlass);
      pane.position.set(s * 1.26, 1.95, z);
      pane.name = openIdx.has(i) ? 'window-open' : 'window-pane';
      if (openIdx.has(i)) pane.position.z += 0.45; // slid open along the rail
      group.add(pane);
      // Frame strip between panes.
      b.addBox(0.03, 0.9, 0.08, bodyMat, s * 1.27, 1.95, z + 0.55, false);
    }
  }
  // Roof VENTS (no AC pod): two raised mushroom vents + a long roof rail.
  for (const vz of [-2.2, 1.8]) {
    const vent = b.addBox(0.9, 0.22, 1.1, b.whiteMat, 0, 2.68, vz, true, 0, 'roof-vent');
    vent.name = 'roof-vent';
    b.addBox(0.95, 0.06, 1.15, darkMat, 0, 2.8, vz, false);
  }
  b.addBox(0.08, 0.06, 8.6, darkMat, -0.9, 2.62, 0, false); // roof rail
  b.addBox(0.08, 0.06, 8.6, darkMat, 0.9, 2.62, 0, false);
  // Cream waist stripe (green body + cream stripe = the non-AC look).
  for (const s of [-1, 1]) {
    b.addBox(0.03, 0.18, 9.4, b.whiteMat, s * 1.26, 1.05, 0, false);
  }
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.45, beam: b.addHeadlightBeam(5.0) };
}

/* ================= VANS ===================================================
   Wagon: small 4.2 m van, 1.9 m tall, curved spline body, small windows.
   Hi-roof: 4.8 m, 2.3 m tall — the roof sits 0.4 m higher with a second
   row of tall side glass + rear double doors, so the two never confuse. */
function buildVanBase(mats, len, width, height, wheelR, plateText) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const b = makeBuilder(group, bodyMat, glassMat, darkMat);
  const halfL = len / 2, halfW = width / 2;
  // Spline body: sloped nose, flat tall roof, square tail.
  b.profilePrism([
    [-halfL, 0.25], [-halfL, height - 0.35], [-halfL + 0.4, height],
    [halfL - 1.1, height], [halfL - 0.35, height - 0.55],
    [halfL - 0.05, 0.95], [halfL, 0.55], [halfL, 0.25],
  ], width, bodyMat, 16, 'van-body');
  return { group, b, halfL, halfW, height };
}

export function buildWagon(mats) {
  const { group, b, halfL, halfW, height } = buildVanBase(mats, 4.2, 1.7, 1.9, 0.34, 'GCC 803');
  const { bodyMat, glassMat, darkMat } = mats;
  // Windshield + side windows (small, two per side) + rear window.
  b.addBox(1.4, 0.5, 0.06, glassMat, 0, 1.35, halfL - 0.28, true, -0.35, 'windshield');
  for (const s of [-1, 1]) {
    b.addBox(0.04, 0.45, 0.85, glassMat, s * (halfW + 0.01), 1.35, 0.9, false);
    b.addBox(0.04, 0.45, 0.85, glassMat, s * (halfW + 0.01), 1.35, -0.5, false);
    // Sliding-door shut line + handle on the kerb side.
    b.addBox(0.03, 0.9, 0.05, darkMat, s * (halfW + 0.02), 0.95, 0.35, false);
    b.addBox(0.04, 0.03, 0.16, b.chromeMat, s * (halfW + 0.03), 1.05, 0.5, false);
  }
  b.addBox(1.3, 0.45, 0.06, glassMat, 0, 1.35, -halfL + 0.03, false);
  // Bumpers, grille, lights, mirrors, wheels, plate.
  b.addSteeringWheel(-0.55, 1.15, 1.35);
  b.addMirrorsDoorLines(halfW + 0.06, 1.3, 1.55, halfW + 0.01, 0.85, 0, 1.6);
  b.addWheel(-0.8, 1.35, 0.34, true);
  b.addWheel(0.8, 1.35, 0.34, true);
  b.addWheel(-0.8, -1.35, 0.34, false);
  b.addWheel(0.8, -1.35, 0.34, false);
  b.addArch(-0.8, 1.35, 0.34); b.addArch(0.8, 1.35, 0.34);
  b.addArch(-0.8, -1.35, 0.34); b.addArch(0.8, -1.35, 0.34);
  b.addLights(halfL + 0.01, -halfL - 0.01, 0.62, 0.55);
  b.addGrille(halfL + 0.01, 0.62, 0.6);
  b.addBumpers(halfL + 0.01, -halfL - 0.01, 0.42, 1.6);
  b.addPlate('GCC 803', -halfL - 0.01);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.34, beam: b.addHeadlightBeam(halfL) };
}

export function buildHiRoof(mats) {
  const { group, b, halfL, halfW, height } = buildVanBase(mats, 4.8, 1.85, 2.3, 0.35, 'GCC 804');
  const { bodyMat, glassMat, darkMat } = mats;
  // TALL glass: windshield + THREE tall side windows per side + rear glass.
  b.addBox(1.55, 0.65, 0.06, glassMat, 0, 1.6, halfL - 0.28, true, -0.35, 'windshield');
  for (const s of [-1, 1]) {
    for (const z of [1.35, 0.15, -1.05]) {
      b.addBox(0.04, 0.7, 0.95, glassMat, s * (halfW + 0.01), 1.6, z, false);
    }
    // Pillars between the tall windows + sliding-door line + handle.
    for (const z of [0.75, -0.45]) {
      b.addBox(0.05, 0.72, 0.1, bodyMat, s * (halfW + 0.02), 1.6, z, false);
    }
    b.addBox(0.03, 1.1, 0.05, darkMat, s * (halfW + 0.02), 1.05, 0.6, false);
    b.addBox(0.04, 0.03, 0.16, b.chromeMat, s * (halfW + 0.03), 1.2, 0.75, false);
  }
  // Rear DOUBLE doors: centre split line + two handles + rear glass each.
  b.addBox(0.04, 1.0, 0.06, darkMat, 0, 1.35, -halfL + 0.02, false);
  for (const s of [-1, 1]) {
    b.addBox(0.7, 0.55, 0.06, glassMat, s * 0.42, 1.7, -halfL + 0.02, false);
    b.addBox(0.04, 0.03, 0.14, b.chromeMat, s * 0.15, 1.2, -halfL - 0.02, false);
  }
  // Roof rails + a small roof vent (hi-roof vans carry one).
  for (const s of [-1, 1]) {
    b.addBox(0.06, 0.05, 3.6, darkMat, s * 0.6, height + 0.02, -0.2, false);
  }
  const vent = b.addBox(0.7, 0.1, 0.9, b.whiteMat, 0, height + 0.04, -1.2, false, 0, 'roof-vent');
  vent.name = 'roof-vent';
  b.addSteeringWheel(-0.6, 1.35, 1.6);
  b.addMirrorsDoorLines(halfW + 0.06, 1.5, 1.8, halfW + 0.01, 1.0, 0, 2.0);
  b.addWheel(-0.88, 1.55, 0.35, true);
  b.addWheel(0.88, 1.55, 0.35, true);
  b.addWheel(-0.88, -1.55, 0.35, false);
  b.addWheel(0.88, -1.55, 0.35, false);
  b.addArch(-0.88, 1.55, 0.35); b.addArch(0.88, 1.55, 0.35);
  b.addArch(-0.88, -1.55, 0.35); b.addArch(0.88, -1.55, 0.35);
  b.addLights(halfL + 0.01, -halfL - 0.01, 0.68, 0.6);
  b.addGrille(halfL + 0.01, 0.68, 0.65);
  b.addBumpers(halfL + 0.01, -halfL - 0.01, 0.45, 1.75);
  b.addPlate('GCC 804', -halfL - 0.01);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.35, beam: b.addHeadlightBeam(halfL) };
}

/* ================= BIKES ====================================================
   Three distinct motorcycles, all with a leanGroup (update() leans them),
   torus tyres + spoked chrome wheels (never a solid disc), and a rider
   callback (buildBikeRider from vehicles.js, pose 'sit', patch spec P4).
   - 70: small + slim — r 0.30, wheelbase ±0.70, thin tank, round headlight.
   - 125: CG125-style — r 0.36, wheelbase ±0.85, red tank, chrome fenders,
     front disc brake.
   - super: faired sport bike — wide tyres, wheelbase ±0.95, full nose
     fairing + twin headlights, clip-ons, twin exhaust. */
function buildBikeBase(mats, cfg, buildRider) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const lean = new THREE.Group();
  group.add(lean);
  const b = makeBuilder(group, bodyMat, glassMat, darkMat);
  const wheels = [];
  const frontPivots = [];
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  const chromeMat = b.chromeMat;
  const tankMat = new THREE.MeshPhysicalMaterial({
    color: cfg.tankColor, roughness: 0.30, metalness: 0.55,
    clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x6a6a72, roughness: 0.4, metalness: 0.8 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.85 });

  function bikeBox(w, h, d, mat, x, y, z, name = '') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    if (name) m.name = name;
    lean.add(m);
    return m;
  }
  function bikeWheel(z, front) {
    const pivot = new THREE.Group();
    pivot.position.set(0, cfg.wheelR, z);
    const spinner = new THREE.Group();
    pivot.add(spinner);
    const tyre = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.wheelR - 0.09, cfg.tyreTube, 6, 14), tyreMat);
    tyre.rotation.y = Math.PI / 2;
    tyre.castShadow = true;
    spinner.add(tyre);
    const spokeGeos = [];
    const spokes = cfg.spokeCount;
    for (let i = 0; i < spokes; i++) {
      const g = new THREE.BoxGeometry(0.05, (cfg.wheelR - 0.09) * 2, 0.04);
      g.rotateX((i / spokes) * Math.PI);
      spokeGeos.push(g);
    }
    const ringGeo = new THREE.TorusGeometry(cfg.wheelR - 0.12, 0.02, 6, 16);
    ringGeo.rotateY(Math.PI / 2);
    spokeGeos.push(ringGeo);
    const spokesMesh = new THREE.Mesh(mergeGeometries(spokeGeos), chromeMat);
    spokesMesh.name = front ? 'spoke-wheel-front' : 'spoke-wheel-rear';
    spokesMesh.castShadow = true;
    spinner.add(spokesMesh);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), chromeMat);
    hub.rotation.z = Math.PI / 2;
    spinner.add(hub);
    if (front && cfg.discBrake) {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.03, 6), chromeMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.x = 0.08;
      spinner.add(disc);
    }
    lean.add(pivot);
    wheels.push(spinner);
    group.userData.wheelPivots.push(pivot);
    if (front) frontPivots.push(pivot);
    return pivot;
  }
  bikeWheel(cfg.wheelbase, true);
  bikeWheel(-cfg.wheelbase, false);

  // Frame: top tube + down tube + seat stays (tubes, not boxes).
  const _up = new THREE.Vector3(0, 1, 0);
  function tube(a, c, r, mat) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(c[0], c[1], c[2]);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(va).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(_up, dir.normalize());
    m.castShadow = true;
    lean.add(m);
    return m;
  }
  tube([0, 0.45, -0.1], [0, 0.78, 0.35], 0.03, bodyMat);   // down tube
  tube([0, 0.45, -0.1], [0, 0.82, -0.35], 0.028, bodyMat); // seat tube
  tube([0, 0.35, -cfg.wheelbase], [0, 0.45, -0.1], 0.018, bodyMat); // chain stay

  // Fuel tank: scaled sphere (teardrop read), + long flat seat.
  const tank = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), tankMat);
  tank.scale.set(cfg.tankW, cfg.tankH, cfg.tankL);
  tank.position.set(0, cfg.tankY, cfg.tankZ);
  tank.castShadow = true;
  tank.name = 'fuel-tank';
  lean.add(tank);
  bikeBox(cfg.seatW, 0.09, cfg.seatL, seatMat, 0, cfg.seatY, cfg.seatZ, 'seat');
  // Engine block + cooling fins (merged) + exhaust.
  bikeBox(0.24, 0.3, 0.4, engineMat, 0, 0.42, -0.05, 'engine');
  // Cooling fins in DARK metal so they read against the grey block
  // (same-grey fins blended invisibly into the block).
  for (let i = 0; i < 4; i++) {
    bikeBox(0.26, 0.02, 0.36, darkMat, 0, 0.36 + i * 0.06, -0.05);
  }
  for (const s of cfg.exhaustSides) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.9, 8), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(s * 0.16, 0.32, -0.45);
    ex.castShadow = true;
    lean.add(ex);
  }
  // Fenders (chrome arcs) over both wheels.
  for (const z of [cfg.wheelbase, -cfg.wheelbase]) {
    const fender = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.wheelR + 0.08, 0.04, 3, 8, Math.PI), chromeMat);
    fender.name = z > 0 ? 'fender-front-chrome' : 'fender-rear-chrome';
    fender.rotation.y = Math.PI / 2;
    fender.position.set(0, cfg.wheelR, z);
    fender.castShadow = true;
    lean.add(fender);
  }
  // Handlebar: stem + bar + grips (swept back on the 70/125, clip-ons
  // low on the super bike).
  tube([0, cfg.barY - 0.12, cfg.wheelbase - 0.12], [0, cfg.barY, cfg.wheelbase - 0.18], 0.022, chromeMat);
  const barGeos = [];
  for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.016, 0.016, cfg.barW, 6);
    g.rotateZ(Math.PI / 2);
    g.rotateY(s * cfg.barSweep);
    g.translate(s * cfg.barW * 0.47, cfg.barY, cfg.wheelbase - 0.2);
    barGeos.push(g);
  }
  const bar = new THREE.Mesh(mergeGeometries(barGeos), chromeMat);
  bar.castShadow = true;
  lean.add(bar);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 6), darkMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = s * cfg.barSweep;
    grip.position.set(s * (cfg.barW * 0.47 + 0.12), cfg.barY, cfg.wheelbase - 0.2 - s * 0);
    lean.add(grip);
  }
  // Headlight(s) + tail light + beam.
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  lightMats.head.push(headMat);
  lightMats.tail.push(tailMat);
  if (cfg.twinHeadlight) {
    for (const s of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), headMat);
      hl.position.set(s * 0.12, 0.78, cfg.wheelbase + 0.08);
      lean.add(hl);
    }
  } else {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), headMat);
    hl.position.set(0, cfg.headY, cfg.wheelbase + 0.08);
    lean.add(hl);
  }
  bikeBox(0.16, 0.08, 0.04, tailMat, 0, cfg.tailY, -cfg.wheelbase - 0.12);
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, cfg.headY, cfg.wheelbase + 0.08);
  beam.target.position.set(0, 0, cfg.wheelbase + 12);
  group.add(beam);
  group.add(beam.target);

  // Rider (skinned character, pose 'sit') — same as the City Bike.
  let rider = null;
  if (typeof buildRider === 'function') {
    try {
      rider = buildRider(lean);
      if (rider && rider.userData.setPose) rider.userData.setPose('sit');
    } catch (e) { rider = null; }
  }
  return {
    group, wheels, frontPivots, wheelRadius: cfg.wheelR, beam,
    lightMats, leanGroup: lean, rider,
  };
}

export function buildBike70(mats, buildRider) {
  return buildBikeBase(mats, {
    wheelR: 0.30, tyreTube: 0.07, wheelbase: 0.70, spokeCount: 3,
    discBrake: false, tankColor: 0x1a1a1a,
    tankW: 0.11, tankH: 0.11, tankL: 0.26, tankY: 0.72, tankZ: 0.12,
    seatW: 0.2, seatL: 0.55, seatY: 0.74, seatZ: -0.35,
    exhaustSides: [1], barY: 0.92, barW: 0.5, barSweep: 0.35,
    headY: 0.82, tailY: 0.72, twinHeadlight: false,
  }, buildRider);
}

export function buildBike125(mats, buildRider) {
  return buildBikeBase(mats, {
    wheelR: 0.36, tyreTube: 0.09, wheelbase: 0.85, spokeCount: 3,
    discBrake: true, tankColor: 0x8f0f0f,
    tankW: 0.14, tankH: 0.13, tankL: 0.32, tankY: 0.76, tankZ: 0.15,
    seatW: 0.24, seatL: 0.7, seatY: 0.78, seatZ: -0.4,
    exhaustSides: [1], barY: 0.98, barW: 0.58, barSweep: 0.3,
    headY: 0.86, tailY: 0.76, twinHeadlight: false,
  }, buildRider);
}

export function buildSuperBike(mats, buildRider) {
  const built = buildBikeBase(mats, {
    wheelR: 0.34, tyreTube: 0.11, wheelbase: 0.95, spokeCount: 5,
    discBrake: true, tankColor: 0xc40000,
    tankW: 0.16, tankH: 0.12, tankL: 0.34, tankY: 0.78, tankZ: 0.15,
    seatW: 0.22, seatL: 0.5, seatY: 0.82, seatZ: -0.45,
    exhaustSides: [1, -1], barY: 0.86, barW: 0.5, barSweep: 0.1,
    headY: 0.8, tailY: 0.8, twinHeadlight: true,
  }, buildRider);
  // Full nose FAIRING (spline prism over the front) + tail cowl + belly
  // pan — the super bike's defining look. Added to the lean group so it
  // leans with the bike.
  const { group, leanGroup } = built;
  const fairMat = new THREE.MeshPhysicalMaterial({
    color: 0xc40000, roughness: 0.28, metalness: 0.55,
    clearcoat: 1.0, clearcoatRoughness: 0.1, envMapIntensity: 1.2,
  });
  const v3 = [[0.95, 0.3], [1.02, 0.55], [0.95, 0.85], [0.55, 0.95], [0.3, 0.7]]
    .map(([z, y]) => new THREE.Vector3(z, y, 0));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal');
  const pts = curve.getPoints(12).map((p) => new THREE.Vector2(p.x, p.y));
  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false, steps: 1 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.17, 0, 0);
  const fairing = new THREE.Mesh(geo, fairMat);
  fairing.castShadow = true;
  fairing.name = 'fairing-nose';
  leanGroup.add(fairing);
  // Windscreen (dark glass) on the fairing + tail cowl.
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 }));
  screen.position.set(0, 0.95, 0.82);
  screen.rotation.x = -0.5;
  screen.name = 'fairing-screen';
  leanGroup.add(screen);
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), fairMat);
  cowl.scale.set(0.13, 0.08, 0.3);
  cowl.position.set(0, 0.86, -0.72);
  cowl.name = 'tail-cowl';
  leanGroup.add(cowl);
  return built;
}

/* ================= R31 BIKES / SCOOTERS (procedural fallback) ============
   Load-failure fallback for the five R31 GLB bikes — same buildBikeBase
   shape (leanGroup + skinned rider + headlight beam) so the fallback
   drives identically, just box-built. The e-bike gets a battery box
   (no exhaust, no fuel tank read); the scooter gets a legshield +
   floorboard (step-through read, low small tank). */
export function buildBike125Black(mats, buildRider) {
  return buildBikeBase(mats, {
    wheelR: 0.36, tyreTube: 0.09, wheelbase: 0.85, spokeCount: 3,
    discBrake: true, tankColor: 0x1a1a1a,
    tankW: 0.14, tankH: 0.13, tankL: 0.32, tankY: 0.76, tankZ: 0.15,
    seatW: 0.24, seatL: 0.7, seatY: 0.78, seatZ: -0.4,
    exhaustSides: [1], barY: 0.98, barW: 0.58, barSweep: 0.3,
    headY: 0.86, tailY: 0.76, twinHeadlight: false,
  }, buildRider);
}

function buildEBikeBase(mats, buildRider, paintHex) {
  const built = buildBikeBase(mats, {
    wheelR: 0.32, tyreTube: 0.09, wheelbase: 0.80, spokeCount: 3,
    discBrake: true, tankColor: paintHex,
    tankW: 0.13, tankH: 0.10, tankL: 0.30, tankY: 0.70, tankZ: 0.05,
    seatW: 0.26, seatL: 0.75, seatY: 0.76, seatZ: -0.35,
    exhaustSides: [], barY: 0.95, barW: 0.55, barSweep: 0.3,
    headY: 0.84, tailY: 0.74, twinHeadlight: false,
  }, buildRider);
  // Battery box in the frame (the e-bike's defining part — no exhaust).
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.6 }));
  box.position.set(0, 0.52, -0.05);
  box.castShadow = true;
  box.name = 'battery-box';
  built.leanGroup.add(box);
  return built;
}

export function buildEBikeRed(mats, buildRider) {
  return buildEBikeBase(mats, buildRider, 0xc40000);
}
export function buildEBikeBlack(mats, buildRider) {
  return buildEBikeBase(mats, buildRider, 0x1a1a1a);
}

function buildScooterBase(mats, buildRider, paintHex) {
  const built = buildBikeBase(mats, {
    wheelR: 0.28, tyreTube: 0.07, wheelbase: 0.72, spokeCount: 3,
    discBrake: false, tankColor: paintHex,
    tankW: 0.08, tankH: 0.08, tankL: 0.20, tankY: 0.62, tankZ: 0.35,
    seatW: 0.26, seatL: 0.7, seatY: 0.74, seatZ: -0.3,
    exhaustSides: [], barY: 0.95, barW: 0.55, barSweep: 0.25,
    headY: 0.82, tailY: 0.72, twinHeadlight: false,
  }, buildRider);
  // Step-through legshield + flat floorboard (what makes it a scooter).
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex, roughness: 0.30, metalness: 0.55,
    clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
  });
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.06), paintMat);
  shield.position.set(0, 0.62, 0.60);
  shield.rotation.x = -0.15;
  shield.castShadow = true;
  shield.name = 'legshield';
  built.leanGroup.add(shield);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.04, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.8 }));
  board.position.set(0, 0.32, 0.10);
  board.castShadow = true;
  board.name = 'floorboard';
  built.leanGroup.add(board);
  return built;
}

export function buildScooterBlue(mats, buildRider) {
  return buildScooterBase(mats, buildRider, 0x2563eb);
}
export function buildScooterRed(mats, buildRider) {
  return buildScooterBase(mats, buildRider, 0xc40000);
}

/* ================= R31 APPROVED BIKES (procedural fallback) ============
   Load-failure fallback for the three owner-approved R31 bikes (6 Dec
   01:14 PKT) — same buildBikeBase shape (leanGroup + skinned rider +
   headlight beam) so the fallback drives identically, just box-built.
   The sport gets the full-fairing treatment (black); the enduro gets a
   battery box, no exhaust, tall bars and knobby-size wheels. */
export function buildBike125Red(mats, buildRider) {
  return buildBikeBase(mats, {
    wheelR: 0.34, tyreTube: 0.09, wheelbase: 0.85, spokeCount: 3,
    discBrake: true, tankColor: 0xc40000,
    tankW: 0.14, tankH: 0.13, tankL: 0.32, tankY: 0.76, tankZ: 0.15,
    seatW: 0.24, seatL: 0.7, seatY: 0.78, seatZ: -0.4,
    exhaustSides: [1], barY: 0.98, barW: 0.58, barSweep: 0.3,
    headY: 0.86, tailY: 0.76, twinHeadlight: false,
  }, buildRider);
}

export function buildSportBlack(mats, buildRider) {
  const built = buildBikeBase(mats, {
    wheelR: 0.33, tyreTube: 0.11, wheelbase: 0.95, spokeCount: 5,
    discBrake: true, tankColor: 0x1a1a1a,
    tankW: 0.16, tankH: 0.12, tankL: 0.34, tankY: 0.78, tankZ: 0.15,
    seatW: 0.22, seatL: 0.5, seatY: 0.82, seatZ: -0.45,
    exhaustSides: [1, -1], barY: 0.86, barW: 0.5, barSweep: 0.1,
    headY: 0.8, tailY: 0.8, twinHeadlight: true,
  }, buildRider);
  // Full nose FAIRING + tail cowl (same as buildSuperBike, black).
  const { leanGroup } = built;
  const fairMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1a, roughness: 0.28, metalness: 0.55,
    clearcoat: 1.0, clearcoatRoughness: 0.1, envMapIntensity: 1.2,
  });
  const v3 = [[0.95, 0.3], [1.02, 0.55], [0.95, 0.85], [0.55, 0.95], [0.3, 0.7]]
    .map(([z, y]) => new THREE.Vector3(z, y, 0));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal');
  const pts = curve.getPoints(12).map((p) => new THREE.Vector2(p.x, p.y));
  const shape = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: false, steps: 1 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.17, 0, 0);
  const fairing = new THREE.Mesh(geo, fairMat);
  fairing.castShadow = true;
  fairing.name = 'fairing-nose';
  leanGroup.add(fairing);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 }));
  screen.position.set(0, 0.95, 0.82);
  screen.rotation.x = -0.5;
  screen.name = 'fairing-screen';
  leanGroup.add(screen);
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), fairMat);
  cowl.scale.set(0.13, 0.08, 0.3);
  cowl.position.set(0, 0.86, -0.72);
  cowl.name = 'tail-cowl';
  leanGroup.add(cowl);
  return built;
}

export function buildEBikeEnduroBlue(mats, buildRider) {
  const built = buildBikeBase(mats, {
    wheelR: 0.35, tyreTube: 0.10, wheelbase: 0.95, spokeCount: 3,
    discBrake: true, tankColor: 0x2563eb,
    tankW: 0.13, tankH: 0.10, tankL: 0.30, tankY: 0.72, tankZ: 0.05,
    seatW: 0.26, seatL: 0.85, seatY: 0.80, seatZ: -0.35,
    exhaustSides: [], barY: 1.0, barW: 0.62, barSweep: 0.15,
    headY: 0.88, tailY: 0.78, twinHeadlight: false,
  }, buildRider);
  // Battery box in the frame (the e-bike's defining part — no exhaust).
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.6 }));
  box.position.set(0, 0.52, -0.05);
  box.castShadow = true;
  box.name = 'battery-box';
  built.leanGroup.add(box);
  return built;
}

/* ================= TRUCKS ===================================================
   One shared cab (spline prism + windshield + grille + mirrors + steering
   wheel) with four different backs — the back is what tells them apart:
   - pickup: double cab + OPEN bed with walls + bed liner.
   - cargoTruck: long COVERED box (ribs + rear roller door), 6 wheels.
   - dumper: TIPPER bed (open-top box + hydraulic ram + tailgate), 6 wheels.
   - tanker: CYLINDRICAL tank (end caps + walkway + ladder + top hatch),
     6 wheels. */
function buildTruckCab(mats, group, b, cabLen, cabW, wheelR) {
  const { bodyMat, glassMat, darkMat } = mats;
  // Cab spline: sloped nose, flat roof, back wall.
  b.profilePrism([
    [cabLen, 0.3], [cabLen, 1.15], [cabLen - 0.35, 1.75],
    [cabLen - 0.9, 2.15], [0.4, 2.15], [0, 2.1], [0, 0.3],
  ], cabW, bodyMat, 12, 'truck-cab');
  // Windshield (sloped) + side glass + door lines + handles.
  b.addBox(cabW - 0.35, 0.55, 0.06, glassMat, 0, 1.75, cabLen - 0.42, true, -0.35, 'windshield');
  for (const s of [-1, 1]) {
    b.addBox(0.04, 0.5, 0.7, glassMat, s * (cabW / 2 + 0.01), 1.7, cabLen - 1.35, false);
    b.addBox(0.03, 1.1, 0.05, darkMat, s * (cabW / 2 + 0.02), 1.0, cabLen - 1.2, false);
    b.addBox(0.04, 0.03, 0.16, b.chromeMat, s * (cabW / 2 + 0.03), 1.25, cabLen - 1.1, false);
    // Mirror on a stalk (not floating).
    b.addBox(0.05, 0.03, 0.18, darkMat, s * (cabW / 2 + 0.12), 1.85, cabLen - 0.9, false);
    b.addBox(0.08, 0.18, 0.14, darkMat, s * (cabW / 2 + 0.22), 1.85, cabLen - 0.9, false);
  }
  b.addSteeringWheel(-0.7, 1.55, cabLen - 1.1);
  b.addGrille(cabLen + 0.01, 0.75, 0.9);
  b.addLights(cabLen + 0.02, -0.05, 0.8, 0.75);
  b.addBumpers(cabLen + 0.01, -0.05, 0.5, cabW - 0.1);
  b.addExhaust(-0.05, 0.9, 0.4);
}

export function buildPickup(mats) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const b = makeBuilder(group, bodyMat, glassMat, darkMat);
  // Double cab (4 doors worth of glasshouse) + open bed behind.
  buildTruckCab(mats, group, b, 2.6, 1.9, 0.38);
  // Bed: floor + 3 walls (open top) + dark liner + tailgate seam.
  const bedZ0 = -2.4, bedZ1 = -0.1;
  b.addBox(1.8, 0.12, bedZ1 - bedZ0, darkMat, 0, 0.62, (bedZ0 + bedZ1) / 2, true, 0, 'pickup-bed');
  for (const s of [-1, 1]) {
    b.addBox(0.08, 0.55, bedZ1 - bedZ0, bodyMat, s * 0.9, 0.95, (bedZ0 + bedZ1) / 2);
  }
  b.addBox(1.8, 0.55, 0.08, bodyMat, 0, 0.95, bedZ0, true, 0, 'pickup-tailgate');
  b.addBox(1.7, 0.04, bedZ1 - bedZ0 - 0.1, new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.95 }),
    0, 0.7, (bedZ0 + bedZ1) / 2, false);
  // Rear window of the cab + rear lights on the bed corners.
  b.addBox(1.4, 0.4, 0.06, glassMat, 0, 1.7, 0.02, false);
  b.addPlate('GCC 805', bedZ0 - 0.01);
  b.addWheel(-0.88, 1.7, 0.38, true);
  b.addWheel(0.88, 1.7, 0.38, true);
  b.addWheel(-0.88, -1.6, 0.38, false);
  b.addWheel(0.88, -1.6, 0.38, false);
  b.addArch(-0.88, 1.7, 0.38); b.addArch(0.88, 1.7, 0.38);
  b.addArch(-0.88, -1.6, 0.38); b.addArch(0.88, -1.6, 0.38);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.38, beam: b.addHeadlightBeam(2.6) };
}

function buildSixWheeler(mats, cabLen, cabW, backLen) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const b = makeBuilder(group, bodyMat, glassMat, darkMat);
  buildTruckCab(mats, group, b, cabLen, cabW, 0.44);
  // Chassis rails under the back + 6 wheels (front steer + dual rear axle).
  b.addBox(1.8, 0.18, backLen, darkMat, 0, 0.55, -backLen / 2 + 0.1, false);
  b.addWheel(-1.05, cabLen - 0.9, 0.44, true, 0.34);
  b.addWheel(1.05, cabLen - 0.9, 0.44, true, 0.34);
  b.addWheel(-1.05, -1.9, 0.44, false, 0.34);
  b.addWheel(1.05, -1.9, 0.44, false, 0.34);
  b.addWheel(-1.05, -3.3, 0.44, false, 0.34);
  b.addWheel(1.05, -3.3, 0.44, false, 0.34);
  b.addArch(-1.05, cabLen - 0.9, 0.44, 0.4); b.addArch(1.05, cabLen - 0.9, 0.44, 0.4);
  return { group, b, backLen };
}

export function buildCargoTruck(mats) {
  const { group, b, backLen } = buildSixWheeler(mats, 2.6, 2.4, 5.0);
  const { bodyMat, darkMat } = mats;
  // COVERED cargo box: tall hard box with vertical ribs + rear roller door.
  const box = b.addBox(2.4, 2.3, backLen, bodyMat, 0, 1.75, -backLen / 2 + 0.1, true, 0, 'cargo-box');
  box.name = 'cargo-box';
  for (let i = 0; i < 5; i++) {
    b.addBox(2.44, 2.3, 0.08, darkMat, 0, 1.75, -0.6 - i * 1.0, false);
  }
  // Rear roller door: horizontal slats + handle.
  for (let i = 0; i < 6; i++) {
    b.addBox(2.0, 0.28, 0.05, darkMat, 0, 0.85 + i * 0.36, -backLen + 0.05, false);
  }
  b.addBox(0.3, 0.08, 0.06, b.chromeMat, 0, 1.0, -backLen + 0.02, false);
  b.addPlate('GCC 806', -backLen + 0.02);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.44, beam: b.addHeadlightBeam(2.6) };
}

export function buildDumper(mats) {
  const { group, b, backLen } = buildSixWheeler(mats, 2.6, 2.4, 4.6);
  const { bodyMat, darkMat } = mats;
  // TIPPER bed — a REAL open-top box: floor + side/front walls, NO top
  // face, so you can see down into the dark interior from above / 3-4
  // (a solid box would read as a cargo box, not a tipper).
  const bedZ0 = -backLen + 0.1, bedZ1 = 0.1, bedCz = (bedZ0 + bedZ1) / 2;
  const bedFloor = b.addBox(2.3, 0.1, backLen, darkMat, 0, 0.75, bedCz, true, 0, 'tipper-bed');
  bedFloor.name = 'tipper-bed';
  for (const s of [-1, 1]) {
    // Side wall + 3 stiffener ribs + top rail (the tipper read).
    b.addBox(0.08, 1.45, backLen, bodyMat, s * 1.11, 1.5, bedCz);
    for (const z of [-1.2, -2.3, -3.4]) {
      b.addBox(0.06, 1.4, 0.12, darkMat, s * 1.16, 1.5, z, false);
    }
    b.addBox(0.1, 0.08, backLen, darkMat, s * 1.11, 2.24, bedCz, false);
  }
  b.addBox(2.3, 1.45, 0.08, bodyMat, 0, 1.5, bedZ1, true, 0, 'tipper-front-wall');
  // Tailgate: hinged rear panel with latch bars.
  b.addBox(2.3, 1.45, 0.1, bodyMat, 0, 1.5, bedZ0, true, 0, 'tipper-tailgate');
  for (const s of [-1, 1]) {
    b.addBox(0.08, 1.3, 0.06, darkMat, s * 0.8, 1.5, bedZ0 - 0.06, false);
  }
  // Hydraulic RAM: chrome piston + dark cylinder under the bed front.
  const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), b.chromeMat);
  ram.rotation.x = 0.6;
  ram.position.set(0, 1.0, -0.9);
  ram.name = 'tipper-ram';
  group.add(ram);
  const ramBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 8), darkMat);
  ramBase.rotation.x = 0.6;
  ramBase.position.set(0, 0.75, -1.25);
  group.add(ramBase);
  b.addPlate('GCC 807', -backLen + 0.02);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.44, beam: b.addHeadlightBeam(2.6) };
}

export function buildTanker(mats) {
  const { group, b, backLen } = buildSixWheeler(mats, 2.6, 2.4, 4.8);
  const { darkMat } = mats;
  // CYLINDRICAL tank: horizontal cylinder + end caps + top walkway +
  // ladder + top hatch + rear discharge valve.
  const tankMat = new THREE.MeshStandardMaterial({
    color: 0xd8d8de, roughness: 0.25, metalness: 0.85,
  });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, backLen, 20), tankMat);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(0, 1.65, -backLen / 2 + 0.1);
  tank.castShadow = true;
  tank.name = 'tanker-cylinder';
  group.add(tank);
  // End-cap rings + belly straps.
  for (const z of [-0.3, -backLen + 0.5]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.05, 6, 20), darkMat);
    ring.position.set(0, 1.65, z);
    group.add(ring);
  }
  for (const z of [-1.2, -2.4, -3.6]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.04, 6, 20), darkMat);
    strap.position.set(0, 1.65, z);
    group.add(strap);
  }
  // Top walkway (grate) + hatch + rear ladder.
  b.addBox(0.5, 0.04, backLen - 0.6, darkMat, 0, 2.72, -backLen / 2 + 0.1, false);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 10), darkMat);
  hatch.position.set(0, 2.78, -1.0);
  hatch.name = 'tanker-hatch';
  group.add(hatch);
  for (let i = 0; i < 5; i++) {
    b.addBox(0.4, 0.05, 0.05, b.chromeMat, 0, 0.6 + i * 0.4, -backLen - 0.02, false);
  }
  for (const s of [-1, 1]) {
    b.addBox(0.05, 2.0, 0.05, b.chromeMat, s * 0.2, 1.6, -backLen - 0.02, false);
  }
  // Rear discharge valve + hazard stripe.
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), b.chromeMat);
  valve.rotation.x = Math.PI / 2;
  valve.position.set(0, 0.9, -backLen - 0.1);
  valve.name = 'tanker-valve';
  group.add(valve);
  b.addBox(2.0, 0.18, 0.04, new THREE.MeshBasicMaterial({ color: 0xffc400 }),
    0, 1.65, -backLen - 0.06, false);
  b.addPlate('GCC 808', -backLen + 0.02);
  return { group, wheels: b.wheels, frontPivots: b.frontPivots, wheelRadius: 0.44, beam: b.addHeadlightBeam(2.6) };
}

/* ================= Dispatcher (patch spec P2) =============================
   Returns the exact shape createVehicle() expects. mats = { bodyMat,
   glassMat, darkMat } — the same materials createVehicle makes (bodyMat
   carries the model's colour). buildRider is the vehicles.js
   buildBikeRider callback; only the three bike builders call it. */
export function buildPKVehicle(model, mats, buildRider) {
  switch (model) {
    case 'busAC': return buildBusAC(mats);
    case 'busNonAC': return buildBusNonAC(mats);
    case 'wagon': return buildWagon(mats);
    case 'hiRoof': return buildHiRoof(mats);
    case 'bike70': return buildBike70(mats, buildRider);
    case 'bike125': return buildBike125(mats, buildRider);
    case 'superbike': return buildSuperBike(mats, buildRider);
    case 'bike125Black': return buildBike125Black(mats, buildRider);
    case 'eBikeRed': return buildEBikeRed(mats, buildRider);
    case 'eBikeBlack': return buildEBikeBlack(mats, buildRider);
    case 'scooterBlue': return buildScooterBlue(mats, buildRider);
    case 'scooterRed': return buildScooterRed(mats, buildRider);
    case 'bike125Red': return buildBike125Red(mats, buildRider);
    case 'sportBlack': return buildSportBlack(mats, buildRider);
    case 'eBikeEnduroBlue': return buildEBikeEnduroBlue(mats, buildRider);
    case 'pickup': return buildPickup(mats);
    case 'cargoTruck': return buildCargoTruck(mats);
    case 'dumper': return buildDumper(mats);
    case 'tanker': return buildTanker(mats);
    default: return null;
  }
}

/* ================= GLB swap wiring (patch spec P0) ======================
   Wire a cloned W0 GLB scene's animation nodes. Wheels: fuzzy 'wheel'
   name, split by local z — front pair = max z, rear pair = min z, middle
   axle (6-wheelers) = mid z. Steering: fuzzy 'steer'. Returns refs in the
   same shape wireVehicleGLBNodes returns, plus glbMissing[] (recorded,
   never fatal — a missing node degrades that animation only). */

/* R31 — real GLB bus doors. The Vinish 2026 buses carry separate door
   leaves (Door_1a/1b, Door_a/b, single Door_1 coach leaf) on the -x
   kerb side. vehicles.js update() drives group.userData.busDoor by
   sliding panelA/panelB along z, and createVehicle only attaches the
   old procedural sliding panels when userData.busDoor is absent — so
   wiring the REAL leaves here (offset 4 cm outward so they slide over
   the body side like plug doors) gives working doors with no fake
   panels. Returns the busDoor or null. Shared with city-glb-fleet.js. */
export function wireGLBBusDoor(root) {
  if (!root || root.userData.busDoor) return root ? root.userData.busDoor : null;
  const byName = (name) => {
    let found = null;
    root.traverse((o) => { if (!found && o.name === name) found = o; });
    return found;
  };
  let panelA = null, panelB = null, slide = 0.55;
  for (const [a, b] of [['Door_1a', 'Door_1b'], ['Door_a', 'Door_b']]) {
    const da = byName(a), db = byName(b);
    if (da && db) { // panelA = rear leaf (slides -z), panelB = front (+z)
      panelA = da.position.z < db.position.z ? da : db;
      panelB = da.position.z < db.position.z ? db : da;
      break;
    }
  }
  if (!panelA) {
    const single = byName('Door_1') || byName('Sliding_Door');
    if (single) {
      panelA = single; slide = 0.95;
      panelB = { position: { z: 0 } }; // dummy: update() writes both panels
    }
  }
  if (!panelA) return null;
  for (const panel of [panelA, panelB]) {
    if (panel && panel.position && panel.isObject3D) {
      panel.position.x += Math.sign(panel.position.x || -1) * 0.04;
    }
  }
  const busDoor = {
    panelA, panelB,
    closedA: panelA.position.z, closedB: panelB.position.z, slide,
    open: 0, target: 0, mode: 'auto',
  };
  root.userData.busDoor = busDoor;
  return busDoor;
}

export function wirePKVehicleGLBNodes(model, root, nodeSpec = {}) {
  const refs = { wheels: [], frontPivots: [], wheelRadius: 0.35, glbMissing: [] };
  if (!root) { refs.glbMissing.push('root'); return refs; }
  const wheelNodes = [];
  root.traverse((o) => {
    // 'wheel' fuzzy match — but NOT the steering wheel (its name also
    // contains 'wheel'); that is a steering node, not a road wheel.
    if (o.name && o.name.toLowerCase().includes('wheel')
      && !o.name.toLowerCase().includes('steer')) wheelNodes.push(o);
  });
  if (wheelNodes.length >= 2) {
    const sorted = [...wheelNodes].sort((a, b) => b.position.z - a.position.z);
    const front = sorted.slice(0, 2);
    const rear = sorted.slice(-2);
    refs.frontPivots.push(...front);
    refs.wheels.push(...front, ...rear);
    // 6-wheelers: middle axle spins too.
    const mid = sorted.slice(2, -2);
    if (mid.length) refs.wheels.push(...mid);
    try {
      const box = new THREE.Box3().setFromObject(front[0]);
      const size = new THREE.Vector3();
      box.getSize(size);
      refs.wheelRadius = Math.max(0.2, Math.min(0.5, Math.max(size.x, size.y) / 2));
    } catch (e) { /* keep 0.35 */ }
  } else {
    refs.glbMissing.push('wheels');
  }
  let steer = null;
  root.traverse((o) => {
    if (!steer && o.name && o.name.toLowerCase().includes('steer')) steer = o;
  });
  refs.steerWheelSpin = steer || null;
  if (!steer) refs.glbMissing.push('steering');
  // R31: createVehicle reads steerWheelSpin/busDoor off group.userData —
  // wire the real GLB steering wheel + door leaves there.
  if (steer) root.userData.steerWheelSpin = steer;
  wireGLBBusDoor(root);
  return refs;
}

/* ================= R31 SEMI TRUCKS (owner refs 6 Dec 00:43 PKT) ========
   4 semi rigs + 1 tractor cab, Vinish "Semi Trucks" pack (CC BY 4.0,
   generic unbranded designs, made-up plates removed in processing).
   The 4 rigs are full tractor+trailer GLBs; the trailer lives under a
   'TrailerPivot' empty at the kingpin (trailer front - 0.9 m, the
   standard kingpin setback) so it can articulate — see
   createSemiTrailerUpdater() below. Files stay at REAL scale; the
   FLEET_GLB_MAP scale field carries the game scale (same pattern as
   the R31 coach .82). Stats/handling/gears/labels/spawn/traffic live
   here so vehicles.js + index.html + city-traffic.js only need the
   small patch specs in r31-trucks-notes.md (this module is owned by
   the trucks worker; vehicles.js / index.html / city-traffic.js are
   the checker's). */
export const SEMI_VEHICLE_TYPES = [
  'semiContainer', 'semiTanker', 'semiCurtain', 'semiDryVan', 'tractorCab',
];
export const SEMI_WHEEL_NAMES = [
  'Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right',
  'Wheel_3_Left', 'Wheel_3_Right',
  'Trailer_Wheel_1_Left', 'Trailer_Wheel_1_Right',
  'Trailer_Wheel_2_Left', 'Trailer_Wheel_2_Right',
];
export const SEMI_VEHICLE_STATS = {
  semiContainer: { name: 'Container Semi', model: 'semiContainer', color: 0x7fb2e5, topSpeed: 85, accel: 5.5, handling: 0.28, price: 0 },
  semiTanker: { name: 'Tanker Semi', model: 'semiTanker', color: 0xc40000, topSpeed: 85, accel: 5.5, handling: 0.28, price: 0 },
  semiCurtain: { name: 'Curtainside Semi', model: 'semiCurtain', color: 0x2e8b8b, topSpeed: 85, accel: 5.5, handling: 0.28, price: 0 },
  semiDryVan: { name: 'Dry Van Semi', model: 'semiDryVan', color: 0x1e3a5f, topSpeed: 80, accel: 5, handling: 0.25, price: 0 },
  tractorCab: { name: 'Tractor Cab', model: 'tractorCab', color: 0xc40000, topSpeed: 110, accel: 9, handling: 0.5, price: 0 },
};
export const SEMI_VEHICLE_HANDLING = {
  semiContainer: { turnScale: 0.55, capScale: 0.65, steerEase: 3.5, suspension: 0.035, steerWheelMax: 1.1 },
  semiTanker: { turnScale: 0.55, capScale: 0.65, steerEase: 3.5, suspension: 0.035, steerWheelMax: 1.1 },
  semiCurtain: { turnScale: 0.55, capScale: 0.65, steerEase: 3.5, suspension: 0.035, steerWheelMax: 1.1 },
  semiDryVan: { turnScale: 0.5, capScale: 0.6, steerEase: 3.5, suspension: 0.035, steerWheelMax: 1.1 },
  tractorCab: { turnScale: 0.9, capScale: 0.9, steerEase: 5, suspension: 0.03, steerWheelMax: 1.1 },
};
export const SEMI_VEHICLE_GEARS = {};
for (const m of SEMI_VEHICLE_TYPES) {
  SEMI_VEHICLE_GEARS[m] = { count: 5, tops: [0.25, 0.45, 0.65, 0.85, 1.0], accels: [1.8, 1.4, 1.2, 1.1, 1.0] };
}
export const SEMI_FUEL_TANK_MINUTES = {
  semiContainer: 12, semiTanker: 12, semiCurtain: 12, semiDryVan: 12, tractorCab: 10,
};
// Blob shadow [half-width, half-length] at game scale (cargoTruck is
// [1.3, 3.4] at 7.6 m; semis are ~14 m long).
export const SEMI_BLOB_SIZE = {
  semiContainer: [1.4, 6.9], semiTanker: [1.3, 6.9],
  semiCurtain: [1.4, 7.2], semiDryVan: [1.3, 7.6], tractorCab: [1.4, 2.9],
};
export const SEMI_LABELS = {
  semiContainer: { en: 'Container Semi', ur: 'کنٹینر سیمی', prompt: 'Press E — Drive Container Semi — کنٹینر سیمی چلائیں' },
  semiTanker: { en: 'Tanker Semi', ur: 'ٹینکر سیمی', prompt: 'Press E — Drive Tanker Semi — ٹینکر سیمی چلائیں' },
  semiCurtain: { en: 'Curtainside Semi', ur: 'کرٹن سیمی', prompt: 'Press E — Drive Curtainside Semi — کرٹن سیمی چلائیں' },
  semiDryVan: { en: 'Dry Van Semi', ur: 'ڈرائی وین سیمی', prompt: 'Press E — Drive Dry Van Semi — ڈرائی وین سیمی چلائیں' },
  tractorCab: { en: 'Tractor Cab', ur: 'ٹریکٹر کیب', prompt: 'Press E — Drive Tractor Cab — ٹریکٹر کیب چلائیں' },
};
// Spawn spots — Industrial district, beside the PK truck spots
// (cargoTruck (-270,292), dumper (-280,270), tanker (-250,280)).
// PROPOSED: collider clearance NOT yet verified headless — the
// coordinator runs the R13-W16 spots probe pattern on these five
// before calling them final (see r31-trucks-notes.md §5).
export const SEMI_SPAWN_SPOTS = [
  { model: 'semiContainer', x: -230, z: 300, rotY: 0 },
  { model: 'semiTanker', x: -250, z: 312, rotY: 0 },
  { model: 'semiCurtain', x: -210, z: 288, rotY: 0 },
  { model: 'semiDryVan', x: -272, z: 316, rotY: 0 },
  { model: 'tractorCab', x: -238, z: 272, rotY: 0 },
];
// Ring/avenue traffic (city-traffic.js patch spec P-TRAFFIC): long rigs
// stay on the straight avenue lanes (never the tight ring-bus loop).
// radius 2.5 gives the lane-following code a longer gap behind a semi.
export const SEMI_TRAFFIC = {
  semiContainer: { kind: 'car', length: 13.7, width: 2.65, wheelRadius: 0.44, colors: [0x7fb2e5], cruiseKmh: 32, radius: 2.5 },
  semiTanker: { kind: 'car', length: 13.9, width: 2.15, wheelRadius: 0.42, colors: [0xc40000], cruiseKmh: 30, radius: 2.5 },
  semiCurtain: { kind: 'car', length: 14.4, width: 2.5, wheelRadius: 0.42, colors: [0x2e8b8b], cruiseKmh: 32, radius: 2.5 },
  semiDryVan: { kind: 'car', length: 15.2, width: 1.88, wheelRadius: 0.36, colors: [0x1e3a5f], cruiseKmh: 30, radius: 2.5 },
};

/** Merge the 5 semi entries into live tables (same shape as
 *  registerPKVehicles). Safe to call twice (idempotent overwrite). */
export function registerSemiVehicles(statsTable, handlingTable, gearsTable) {
  let n = 0;
  for (const m of SEMI_VEHICLE_TYPES) {
    if (statsTable) statsTable[m] = SEMI_VEHICLE_STATS[m];
    if (handlingTable) handlingTable[m] = SEMI_VEHICLE_HANDLING[m];
    if (gearsTable) gearsTable[m] = SEMI_VEHICLE_GEARS[m];
    n++;
  }
  return n;
}

/* ================= Semi-trailer articulation ============================
   Follower kinematics (pure positions, no physics): the trailer axle
   chases the kingpin at a fixed distance L. State is the trailer-axle
   world position; each update() recomputes the trailer heading from the
   kingpin->axle direction and writes the articulation as the pivot's
   local Y rotation (pivot world position IS the kingpin — rotating the
   pivot never moves its origin). Articulation is clamped to ±0.6 rad
   so a hard reverse can never jackknife the trailer through the cab.
   The updater is created lazily-safe: reset() runs on the first
   update() from the group's live transform, so it can be attached at
   wire time (group not yet positioned) and driven from vehicles.js
   update() with one line (patch spec P-VEHICLES-2 in
   r31-trucks-notes.md) — no import needed there, the updater rides on
   group.userData.semiTrailer. */
export function createSemiTrailerUpdater(group, kingpinZ, axleDistance) {
  if (!group || typeof group.getObjectByName !== 'function') return null;
  const pivot = group.getObjectByName('TrailerPivot');
  if (!pivot) return null;
  const L = Math.max(1, axleDistance || 1);
  const axle = new THREE.Vector3();
  const king = new THREE.Vector3();
  let yaw = 0;
  let ready = false;
  function reset() {
    try { group.updateMatrixWorld(true); } catch (e) { /* best effort */ }
    pivot.getWorldPosition(king);
    yaw = group.rotation.y || 0;
    axle.set(king.x - Math.sin(yaw) * L, 0, king.z - Math.cos(yaw) * L);
    pivot.rotation.y = 0;
    ready = true;
  }
  function update() {
    if (!ready) reset();
    try { group.updateMatrixWorld(true); } catch (e) { /* best effort */ }
    pivot.getWorldPosition(king);
    const dx = king.x - axle.x;
    const dz = king.z - axle.z;
    const d = Math.hypot(dx, dz);
    if (d > 1e-6) {
      const nx = dx / d;
      const nz = dz / d;
      axle.set(king.x - nx * L, 0, king.z - nz * L);
      yaw = Math.atan2(nx, nz);
    }
    let local = yaw - (group.rotation.y || 0);
    while (local > Math.PI) local -= 2 * Math.PI;
    while (local < -Math.PI) local += 2 * Math.PI;
    local = THREE.MathUtils.clamp(local, -0.6, 0.6);
    pivot.rotation.y = local;
    return { yaw, articulation: local };
  }
  return { pivot, kingpinZ, axleDistance: L, update, reset };
}
