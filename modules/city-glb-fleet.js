// ============================================================================
// Grand City Chase — modules/city-glb-fleet.js (R13 W27 — REAL GLB FLEET)
// ----------------------------------------------------------------------------
// Owner playtest (APK v11, 2 Dec ~23:20 PKT): "MANY people are STILL robots
// and cars look robotic too". Root causes found by W27 (see
// ~/workspace/gcc-r5-harness/r13-w27-notes.md):
//   HUMANS — the 110 city-people NPCs ARE skinned Mixamo humans in the live
//     CDP census (110/110), but THREE humanoids are still literal box-men:
//     the 3 shop/bank guards (index.html makeGuardMesh — box head, NO face),
//     the 2 foot-police pool meshes (index.html makeFootPoliceMesh — box
//     head, NO ARMS), and the traffic-bike rider (city-traffic.js
//     bikeBodyParts — merged box limbs + helmet ball, frozen lean, no face).
//     This module replaces all three with the REAL skinned characters.
//   CARS — EVERY car in APK v11 is procedural: drivable cars are
//     profilePrism spline bodies (vehicles.js), traffic cars are merged
//     boxes with no drivers (city-traffic.js), parked cars are merged
//     boxes (city-parked.js), police pools are white/black boxes
//     (index.html). NO vehicle GLB shipped in v11 at all (assets/
//     vehicles/ did not exist at build time). W0 has since delivered 63
//     real GLBs; this module maps EVERY drivable + traffic + parked +
//     police vehicle type to one, with the proven registerVehicleGLB
//     swap path (W1) — placeholders stay as the fallback, a failed GLB
//     load never leaves a missing vehicle.
//
// LICENCES: Mint = CC0 1.0 (no credit). Vinish = CC BY 4.0 — the credit
//   lines for every Vinish file used here are in fleetCreditLines();
//   the coordinator adds them to the game credits (W0 manifest).
//   Generic / unbranded only — no real brand anywhere.
// LAZY LOAD: importing this module loads NOTHING. loadFleetGLB() fetches
//   one GLB on demand (per vehicle, when it is first needed); the whole
//   fleet is ~64 MB and must NEVER load at boot.
// FORWARD AXIS: Vinish front is +Z — VERIFIED by W27 from the delivered
//   GLB node data (front wheel nodes sit at +Z, rear at -Z, on every
//   wheeled Vinish model). Mint forward is +Z — VERIFIED by W27 from
//   Blender renders of both ends (headlights/grille on the +Z end,
//   red taillights on the -Z end; see r13-w27-evidence/mint-*.png).
//   Any model whose render proves otherwise gets forwardAxis '-z' here
//   (buildVehicleFromGLB applies a rotY PI correction for '-z').
// ============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadFurnitureGLB } from './city-furniture.js'; // ROUND 15 (W12 — JOINT D1/D4): the shared GLB cache is the single loader
import { registerVehicleGLB } from './vehicles.js';
import { cloneCharacter, applySkinnedProceduralPose, tintMaterials } from './skinned.js';
import { PK_GLB_MAP } from './city-pkvehicles.js';

/* ================= Fleet map =================
   One entry per drivable model (VEHICLE_STATS + PK roster) + the
   traffic / parked / police-pool roles that reuse the same GLBs.
   status: 'glb-ready' | 'procedural' (no suitable downloaded GLB).
   scale: Mint models are NORMALISED (~1.9 m longest side) — scale =
   target length / bbox depth, from the W0 manifest. Vinish models are
   real metres — scale 1 (dumper/tanker 0.85: the files are 3.1 m wide,
   oversized for the 1.9 m lanes; W16's recommendation, kept here). */
export const FLEET_GLB_MAP = Object.freeze({
  // ---- Core drivable (VEHICLE_STATS) — Vinish low-poly = drivable hero
  // (separate wheels that spin); Mint realistic = traffic/visual variant.
  sedan: {
    file: 'assets/vehicles/vinish-sedan.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2564, size: [1.84, 1.49, 4.812], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/mint-sedan.glb',
    note: 'Drivable hero = Vinish (wheels spin). Mint realistic sedan is the traffic/parked variant (single mesh, no spinnable wheels).',
  },
  taxi: {
    file: 'assets/vehicles/vinish-taxi.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2768, size: [1.84, 1.66, 4.812], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/mint-taxi.glb',
  },
  sports: {
    file: 'assets/vehicles/vinish-sports.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2510, size: [1.92, 1.245, 4.49], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/mint-sports.glb',
  },
  coupe: {
    file: 'assets/vehicles/mint-sedan-spoiler.glb', source: 'Mint', licence: 'CC0 1.0',
    tris: 2088, size: [2.294, 1.941, 4.5], minY: 0.0, scale: 1.7647, forwardAxis: '+z',
    nodes: { wheels: ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right'] },
    status: 'glb-ready',
    note: 'No true 2-door coupe GLB exists on Mint/Vinish. The orange Kenney spoiler sedan is the closest read: orange matches the coupe\'s locked colour (0xff7a00), spoiler reads "fast", and unlike the Mint realistic cars its wheels ARE separate nodes so they spin. Known nit: 4-door sedan silhouette, not a true coupe.',
  },
  truck: {
    file: 'assets/vehicles/vinish-boxtruck.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2650, size: [2.4, 3.4, 7.055], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    note: 'Core "truck" IS the cargo truck (same type as PK cargoTruck) — same GLB.',
  },
  bike: {
    file: 'assets/vehicles/vinish-bike-125.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9896, size: [0.833, 1.38, 2.048], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front', 'Wheel_Rear'] },
    status: 'glb-ready',
    note: 'Drivable "bike" is CG125-style — the 125 GLB. Rider = the existing skinned buildBikeRider (vehicles.js), attached by buildVehicleFromGLB for bike models.',
  },
  bus: {
    file: 'assets/ets2/3dassets-34194.glb', source: '3DAssets', licence: 'CC0',
    tris: 956, size: [2.58, 2.89, 12.14], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['wheel-front-l', 'wheel-front-r', 'wheel-rear-l', 'wheel-rear-r'], doors: ['door-1', 'door-2'] },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/mint-bus.glb',
    note: 'ROUND 13 (W44-2): 3DAssets City Bus is the default drivable bus — 956 tris + door/roll anims (beats Vinish 3,093, no anims). ROUND 15 (W7): the Vinish bus GLB is RETIRED for PK busAC too — the premium procedural rebuild (interior + passengers) is the bus now. Unbranded blue/yellow livery (MAN badge forbidden).',
  },
  rickshaw: {
    file: 'assets/vehicles/mint-rickshaw.glb', source: 'Mint', licence: 'CC0 1.0',
    tris: 10101, size: [1.214, 1.836, 2.474], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: {}, status: 'glb-ready',
    note: 'R26 (owner order 5 Dec 19:21 PKT): Mint "Auto Rickshaw" (https://mint.gg/free-3d-models/auto-rickshaw, CC0 1.0, created 2 Dec 2026 — it did NOT exist at the W0 survey, which is why the old note said none was found). Realistic green/yellow auto-rickshaw, black soft canopy, brown passenger bench, no brand/text/plate. Delivered 19,428 tris / 1,904,580 B single textured mesh, normalised 0.934x1.411x1.902 m; processed in Blender (single-pass decimate 0.52 -> 10,101 tris, scale x1.30, ground y=0, front +Z verified from geometry + renders: single front wheel z +1.00, rear pair z -0.875). No wheel nodes (Mint originals are single meshes) — vehicles.js addRickshawWheelsForGLB bolts on 3 spinning/steering overlay wheels measured to cover the baked ones. Vinish "Tuk-Tuk" (Bangkok Canal Market, CC BY 4.0) exists as fallback but is a low-poly single node; Mint chosen for the real-world look. No credit line required (CC0); CREDITS.md Mint line already covers Mint models.',
  },
  // ---- W1 models (already wired via registerVehicleGLB; listed here so
  // the fleet census covers EVERY drivable model exactly once).
  helicopter: {
    file: 'assets/vehicles/vinish-heli.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 11752, size: [10.2, 3.38, 11.63], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' },
    status: 'glb-ready', owner: 'W1',
  },
  bicycle: {
    file: 'assets/props/bicycle.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 10836, size: [0.65, 1.38, 1.92], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheelFront: 'Wheel_F', wheelRear: 'Wheel_R', crank: 'Crank' },
    status: 'glb-ready', owner: 'W5',
    note: 'R15F W5: live-boot screenshots v-bicycle.png (3 m retake) + v-bicycle3.png showed the procedural bike as a minimal thin-frame bike — replaced with the real Vinish pedal bicycle (props/bicycle.glb, CC BY 4.0 — needs a CREDITS.md line, it was not in the 43-model list). Wheel groups Wheel_F (front, z +0.52) / Wheel_R (rear, z −0.56); Crank + Pedal_L/R; front +Z. NOTE: the rear wheel meshes are misnamed Wheel_F_1/2/3 inside the Wheel_R group (Vinish quirk) — the wirer uses the groups, not the meshes.',
  },
  // ---- Pakistani roster (W16 — re-exported here by reference, not copied:
  // the single source of truth stays PK_GLB_MAP in city-pkvehicles.js).
  busAC: PK_GLB_MAP.busAC,
  busNonAC: PK_GLB_MAP.busNonAC,
  wagon: PK_GLB_MAP.wagon,
  hiRoof: PK_GLB_MAP.hiRoof,
  bike70: PK_GLB_MAP.bike70,
  bike125: PK_GLB_MAP.bike125,
  superbike: PK_GLB_MAP.superbike,
  pickup: PK_GLB_MAP.pickup,
  cargoTruck: PK_GLB_MAP.cargoTruck,
  dumper: { ...PK_GLB_MAP.dumper, scale: 0.85 },
  tanker: { ...PK_GLB_MAP.tanker, scale: 0.85 },
  // ---- R14 W9 — transport gap (owner order 3 Dec ~12:12 PKT: 33 → 43).
  // Six new drivable models. All verified on disk, all ≤25k tris
  // (see r14-w9-notes.md for the measured counts). School bus: the Mint
  // realistic bus is used, NOT the Vinish cartoon one — the Vinish file
  // (vinish-bus-school.glb, 8,876 tris) is one cartoon node with no
  // wheels and a cartoon style, against the standing real-world-like
  // rule; the Mint file is a realistic textured single mesh, also with
  // no wheel nodes, so vehicles.js adds procedural wheels for it
  // (nodes: {} below is deliberate — see addProceduralWheelsForGLB).
  suv: {
    file: 'assets/vehicles/vinish-suv.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2712, size: [1.95, 1.88, 4.89], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
  },
  hatchback: {
    file: 'assets/vehicles/vinish-hatchback.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2478, size: [1.78, 1.52, 4.10], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
  },
  schoolBus: {
    file: 'assets/vehicles/mint-schoolbus.glb', source: 'Mint', licence: 'CC0 1.0',
    tris: 10011, size: [2.412, 3.017, 8.0], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: {},
    status: 'glb-ready',
    note: 'Realistic Mint bus (textured single mesh, no wheel nodes) — procedural wheels added by vehicles.js. Vinish vinish-bus-school.glb rejected: 1 cartoon node, no wheels, cartoon style.',
  },
  busDD: {
    file: 'assets/ets2/3dassets-34196.glb', source: '3DAssets', licence: 'CC0',
    tris: 1096, size: [2.58, 4.42, 11.14], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['wheel-front-l', 'wheel-front-r', 'wheel-rear-l', 'wheel-rear-r'], doors: ['door-1', 'door-2'] },
    status: 'glb-ready',
    note: 'W44 traffic variety (ring bus) extended to drivable by R14 W9: GLB door nodes hidden, procedural kerb doors attached (same W5 solution as traffic).',
  },
  policeCar: {
    file: 'assets/vehicles/vinish-police.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2704, size: [1.84, 1.57, 4.98], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
    note: 'Vinish police car (was police pool / police traffic, NPC only). Mint mint-police.glb stays parked-only — not used for the drivable one.',
  },
  heliAirAmb: {
    file: 'assets/vehicles/vinish-heli-airamb.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 14413, size: [2.28, 2.90, 9.31], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' },
    status: 'glb-ready',
    note: 'Second drivable helicopter (air ambulance); the drivable helicopter keeps vinish-heli.glb. Same +z forward, same rotor node names.',
  },
  // ---- R13 service/special vehicles (W15/W19/W20 — no Mint/Vinish GLB
  // exists for any of them; procedural models are the real models).
  ambulance: {
    file: 'assets/vehicles/vinish-ambulance.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9889, size: [2.77, 3.14, 6.49], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right'], doors: ['Door_Left', 'Door_Right'], steering: 'Steering_Wheel' },
    status: 'glb-ready', owner: 'W5',
    note: 'R15F W5: live-boot screenshot v-ambulance.png (road-side retake) showed the procedural van as toy-like (flat white box, decal red cross, simple wheels) — replaced with the real Vinish ambulance. Wheel/door/steering node names verified from the GLB (r15f-w5-node-tree.mjs). The drivable ambulance never had flash wiring (that lives on the AI ambulance in city-rescue.js), so the swap loses nothing.',
  },
  firetruck: {
    file: 'assets/vehicles/vinish-firetruck.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 7009, size: [3.1, 3.18, 9.63], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right'], steering: 'Steering_Wheel' },
    status: 'glb-ready', owner: 'W5',
    note: 'R15F W5: live-boot screenshot v-firetruck.png showed the procedural truck as toy-like (red box, flat panels, simple wheels) — replaced with the real Vinish fire truck. Wheel/steering node names verified from the GLB (r15f-w5-node-tree.mjs). The drivable truck never had flash/ladder wiring (that lives on the AI truck in city-utility.js), so the swap loses nothing.',
  },
  garbagetruck: {
    file: 'assets/vehicles/vinish-garbage.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9887, size: [3.09, 3.37, 9.15], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], steering: 'Steering_Wheel' },
    status: 'glb-ready', owner: 'W5',
    note: 'R15F W5: live-boot screenshot v-garbagetruck.png showed the procedural truck as toy-like (white box cab + plain green box compactor) — replaced with the real Vinish garbage truck. Tailgate node exists in the GLB but the drivable truck never had lift wiring (that lives on the AI truck in city-utility.js), so the swap loses nothing.',
  },
  tractor: {
    file: 'assets/vehicles/vinish-tractor.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9937, size: [2.24, 3.0, 4.46], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready', owner: 'W5',
    note: 'R15F W5: replaced with the real Vinish tractor. No live BEFORE screenshot landed (the CDP probe environment kept freezing — 3 runs died in the world build); the swap is on the pattern: all 6 procedural box-built vehicles seen live (firetruck, garbagetruck, ambulance, rickshaw, bicycle, hiRoof) read as toy-like, and the procedural tractor is the same box-built construction (city-special.js). Wheel/steering node names verified from the GLB (r15f-w5-node-tree.mjs) — wheel groups nested under the single "Tractor" top node, getObjectByName finds them recursively. No animation loss (the procedural tractor has no special animation; the crane followed in R26 via attachCraneGLB). No credit line needed (already in CREDITS.md\'s 43-model Vinish list).',
  },
  craneTruck: {
    file: 'assets/vehicles/vinish-crane.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 9771, size: [3.119, 5.014, 8.932], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], steering: 'Steering_Wheel', craneColumn: 'Crane_Column', boom1: 'Boom_1', boom2: 'Boom_2', boomExtension: 'Boom_Extension', hook: 'Hook' },
    status: 'glb-ready', owner: 'W26C',
    note: 'R26 (owner order 5 Dec 19:21 PKT): the Vinish Crane Truck GLB was on disk all along (MANIFEST W20) — the old note here was wrong. Knuckle-boom loader crane, fully articulated (Crane_Column -> Boom_1 -> Boom_2 -> Boom_Extension -> Hook); attachCraneGLB (city-special.js) preserves the slew/luff/telescope/hook API + added vertical cable, procedural truck stays the fallback. Decimated 21,989 -> 9,771 tris (Body+wheels only; boom/hook/steering exact), 114 meshes. No credit line needed (already in CREDITS.md\'s 43-model Vinish list). Coordinator: add craneTruck to index.html _fleetPreload + sw.js CORE.',
  },
});

// Traffic + parked + police-pool roles: which fleet GLB each role uses.
// Traffic cars reuse the drivable heroes (clones share geometry); parked
// cars reuse the Mint realistic traffic variants (single mesh, cheap);
// the police pool uses the police GLB (Vinish low-poly, wheels spin).
export const FLEET_ROLE_MAP = Object.freeze({
  trafficCar: { sedan: 'sedan', taxi: 'taxi', sports: 'sports', suv: 'vinish-suv.glb' },
  trafficBus: { bus: 'bus' },
  parkedCar: {
    sedan: 'assets/vehicles/mint-sedan.glb',
    taxi: 'assets/vehicles/mint-taxi.glb',
    sports: 'assets/vehicles/mint-sports.glb',
    suv: 'assets/vehicles/mint-suv.glb',
    muscle: 'assets/vehicles/mint-muscle.glb',
    police: 'assets/vehicles/mint-police.glb',
  },
  policePool: { police: 'assets/vehicles/vinish-police.glb' },
  policeTraffic: { police: 'assets/vehicles/vinish-police.glb' },
});

// Vinish CC BY 4.0 credit lines for every Vinish file in the fleet map
// (W0 manifest wording). The coordinator adds these to the game credits.
// Mint files are CC0 — no credit needed, listed here as such.
export function fleetCreditLines() {
  const seen = new Set();
  const lines = [];
  for (const entry of Object.values(FLEET_GLB_MAP)) {
    if (!entry || !entry.file || entry.licence !== 'CC BY 4.0') continue;
    if (seen.has(entry.file)) continue;
    seen.add(entry.file);
    const name = entry.file.split('/').pop().replace('.glb', '');
    lines.push(`"${name}" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0`);
  }
  for (const file of Object.values(FLEET_ROLE_MAP.policePool)) {
    if (!seen.has(file)) {
      seen.add(file);
      lines.push(`"Police Car 01" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0`);
    }
  }
  return lines;
}

/* ================= Generic car node wiring =================
   wireVehicleGLBNodes (vehicles.js, W1) only handles 'helicopter' and
   'bicycle' — for a CAR model it returns empty wheels, so GLB car wheels
   would never spin. This wires any wheeled GLB generically:
   - wheels: exact node names from the map win; else every node whose
     name contains 'wheel' EXCEPT steering ('Steering_Wheel' contains
     'wheel' — the W16 trap, excluded here too), split front/rear by
     local z (front = max z; 6/8-wheelers: middle axles = mid z, all
     spin; front pair steers via frontPivots).
   - steering: node whose name contains 'steer' (never a road wheel).
   - doors: nodes whose name contains 'door' (bus/truck doors; the
     sliding-door animation reuses group.userData.busDoor when present).
   - wheelRadius: from the front wheel's bounding span (fallback 0.35).
   Returns the same refs shape buildVehicleFromGLB expects, plus
   glbMissing[] (recorded, never fatal). */
export function wireFleetGLBNodes(root, nodeSpec = {}) {
  const refs = {
    wheels: [], frontPivots: [], wheelRadius: 0.35,
    steering: null, doors: [], glbMissing: [],
  };
  if (!root) { refs.glbMissing.push('root'); return refs; }
  try { root.updateMatrixWorld(true); } catch (e) { /* best effort */ }
  const byName = (name) => {
    let found = null;
    if (!name) return null;
    root.traverse((o) => { if (!found && o.name === name) found = o; });
    return found;
  };
  // Exact wheel names from the map.
  const exactWheels = [];
  for (const n of (nodeSpec.wheels || [])) {
    const w = byName(n);
    if (w) exactWheels.push(w);
  }
  let wheelNodes = exactWheels;
  if (wheelNodes.length === 0) {
    root.traverse((o) => {
      if (!o.name) return;
      const low = o.name.toLowerCase();
      if (low.includes('wheel') && !low.includes('steer')) wheelNodes.push(o);
    });
  }
  if (wheelNodes.length === 0) { refs.glbMissing.push('wheels'); }
  else {
    // Front = max local z (forward is +z, verified per model above).
    const sorted = [...wheelNodes].sort((a, b) => (b.position.z - a.position.z));
    const frontZ = sorted[0].position.z;
    const rearZ = sorted[sorted.length - 1].position.z;
    const span = Math.max(0.001, frontZ - rearZ);
    refs.wheels = sorted;
    refs.frontPivots = sorted.filter((w) => (frontZ - w.position.z) < span * 0.25);
    if (refs.frontPivots.length === 0) refs.frontPivots = [sorted[0]];
    try {
      const box = new THREE.Box3().setFromObject(sorted[0]);
      const size = new THREE.Vector3();
      box.getSize(size);
      refs.wheelRadius = Math.max(0.2, Math.min(0.5, Math.max(size.x, size.y) / 2));
    } catch (e) { /* keep 0.35 */ }
  }
  root.traverse((o) => {
    if (!o.name) return;
    const low = o.name.toLowerCase();
    if (!refs.steering && low.includes('steer')) refs.steering = o;
    else if (low.includes('door')) refs.doors.push(o);
  });
  if (!refs.steering) refs.glbMissing.push('steering');
  return refs;
}

/* ================= Lazy loading =================
   One GLTFLoader, one cache entry per model. Nothing loads at import;
   loadFleetGLB() fetches exactly one file when the game first needs
   that vehicle, then registerFleetGLB() hands the scene to the W1
   registry (createVehicle clones it per spawn — geometry shared).
   A failed load resolves null (never throws) and the caller keeps the
   procedural placeholder — a vehicle is never missing. */
const _loader = new GLTFLoader();
const _fleetCache = new Map(); // model -> gltf scene (or null on failure)
const _fleetLoading = new Map(); // model -> in-flight promise

export function loadedFleetModels() {
  return [..._fleetCache.keys()];
}
export function isFleetModelLoaded(model) {
  return _fleetCache.has(model);
}
export function getFleetEntry(model) {
  return FLEET_GLB_MAP[model] || null;
}

export async function loadFleetGLB(model, base = '') {
  const entry = FLEET_GLB_MAP[model];
  if (!entry || entry.status !== 'glb-ready' || !entry.file) return null;
  if (_fleetCache.has(model)) return _fleetCache.get(model);
  if (_fleetLoading.has(model)) return _fleetLoading.get(model);
  const job = (async () => {
    try {
      // ROUND 15 (W12 — JOINT D1/D4): this file used to load through its
      // OWN GLTFLoader while index.html preloaded the SAME files through
      // the shared furniture cache (sedan/taxi/sports/suv + traffic's
      // boxtruck/34196) — every shared file was fetched AND parsed TWICE,
      // two scenes in memory (8 files, 1,311,372 bytes on disk, doubled).
      // Now the shared cache is the single loader: loadFurnitureGLB
      // dedupes by file path (one promise per path), so the fleet scene
      // IS the cached scene — one parse, shared clones. A non-empty base
      // (node harnesses, e.g. check-r14-w16-faststart passes BASE) keeps
      // the old own-loader path, so harness behaviour is unchanged.
      let scene;
      if (!base) {
        scene = await loadFurnitureGLB(entry.file);
      } else {
        const gltf = await _loader.loadAsync(base + entry.file);
        scene = gltf ? gltf.scene : null;
      }
      _fleetCache.set(model, scene || null);
      return _fleetCache.get(model);
    } catch (e) {
      console.warn('[fleet] FAILED to load', entry.file, e && e.message);
      _fleetCache.set(model, null);
      return null;
    } finally {
      _fleetLoading.delete(model);
    }
  })();
  _fleetLoading.set(model, job);
  return job;
}

// Register one loaded fleet model with the W1 vehicle registry, using
// this map's scale / nodes / forward axis. Returns false when the model
// has no GLB (procedural stays) or the scene failed to load.
export function registerFleetGLB(model, scene) {
  const entry = FLEET_GLB_MAP[model];
  if (!entry || entry.status !== 'glb-ready') return false;
  const gltfScene = scene || _fleetCache.get(model);
  if (!gltfScene) return false;
  return registerVehicleGLB(model, gltfScene, {
    scale: entry.scale,
    nodes: entry.nodes || {},
    forwardAxis: entry.forwardAxis || '+z',
  });
}

// Load + register one model (the single call the coordinator's preload
// uses per vehicle, on demand). Returns true when the GLB is registered.
export async function loadAndRegisterFleetGLB(model, base = '') {
  const scene = await loadFleetGLB(model, base);
  if (!scene) return false;
  return registerFleetGLB(model, scene);
}

/* ================= REAL HUMANS — the three box-men =================
   Guards, foot police and the traffic-bike rider are the only humanoids
   left that are NOT skinned Mixamo humans. Each builder below clones
   the REAL character GLB (same 4 locked rigs as the NPCs) — a real face,
   hair, hands and clothes — and never builds a box man. They live here
   (not in index.html / city-traffic.js, which other workers own) so the
   coordinator wires them with the patch specs in r13-w27-notes.md.
   characterGLBs: the preloaded map from skinned.js (arslan/sara/danish/
   ayesha). rigName: 'danish' (default — the guard/police look) or any
   of the four. A missing GLB returns null (no box fallback — a missing
   human stays missing rather than shipping a robot; the caller keeps
   the post empty until the GLB lands and retries). */

// Navy uniform tint (male rigs: Topmat/Bottommat tint visibly).
const GUARD_TOP = 0x1a2a55;
const GUARD_BOTTOM = 0x111116;

// R30: resolve a human GLB with fallbacks — exact rig, its NPC variant,
// then any other loaded rig. Guards/riders used to stay missing forever
// when only the NPC variant (or a different rig) had arrived.
function _humanGLB(characterGLBs, rigName) {
  if (!characterGLBs) return null;
  for (const k of [rigName, rigName + 'Npc', 'arslan', 'arslanNpc',
                   'danish', 'danishNpc', 'sara', 'saraNpc', 'ayesha', 'ayeshaNpc']) {
    if (characterGLBs[k]) return { gltf: characterGLBs[k], rig: k.replace(/Npc$/, '') };
  }
  return null;
}

function _cloneUniformed(characterGLBs, rigName, opts = {}) {
  const found = _humanGLB(characterGLBs, rigName);
  if (!found) return null;
  const inst = cloneCharacter(found.gltf, found.rig, { npc: true, scaleJitter: opts.scaleJitter || 1 });
  if (!inst) return null;
  if (inst.materials) {
    tintMaterials(inst.materials, ['Topmat'], opts.top || GUARD_TOP);
    tintMaterials(inst.materials, ['Bottommat'], opts.bottom || GUARD_BOTTOM);
    tintMaterials(inst.materials, ['Shoesmat'], 0x111116);
  }
  return inst;
}

// A uniform cap (dark disc + short brim) parented to the Head bone —
// the guard's uniform, not a face. Kept deliberately simple: a real
// cap model does not exist in the game.
function _addCap(inst) {
  try {
    const head = inst.bones && inst.bones.Head;
    if (!head) return;
    const capMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.8 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.07, 12), capMat);
    cap.position.set(0, 0.13, 0.01);
    head.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.09), capMat);
    brim.position.set(0, 0.1, 0.14);
    head.add(brim);
  } catch (e) { /* cap is cosmetic — never break the guard */ }
}

// Guard (mall / bazaar / bank posts): standing, idle. Returns
// { group, rig, restPose, ...clone } or null when the GLB is missing.
export function buildSkinnedGuard(characterGLBs, rigName = 'danish', opts = {}) {
  const inst = _cloneUniformed(characterGLBs, rigName, opts);
  if (!inst) return null;
  if (opts.cap !== false) _addCap(inst);
  inst.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return inst;
}

// Foot police (chase pool): same real human, navy, no cap (keeps the
// two roles visibly distinct from the capped guards).
export function buildSkinnedFootPolice(characterGLBs, rigName = 'danish', opts = {}) {
  return _cloneUniformed(characterGLBs, rigName, { ...opts, cap: false });
}

// Traffic-bike rider: a REAL skinned rider seated on the traffic bike,
// leaning forward to the bars — replaces the merged box rider in
// city-traffic.js bikeBodyParts(). The rider is a SEPARATE group (never
// merged into the traffic mesh) so it can be synced to the bike each
// frame by syncTrafficBikeRider(). Pose: the measured seated pose from
// vehicles.js buildBikeRider (thighs +1.25, knees -1.35, spine 0.28,
// head 0.10, arms RotY(-1.5) * RotZ(-1.0) to the grips) applied
// rest-relative — never a direct rotation write. No clip player: the
// traffic bike is one of many, and a per-rider mixer is cost the
// traffic system does not need; the seated pose + bike lean read as a
// real rider at traffic distance. Returns { group, rig, restPose } or
// null when the GLB is missing.
export function buildTrafficBikeRider(characterGLBs, rigName = 'arslan') {
  const found = _humanGLB(characterGLBs, rigName); // R30 fallback chain
  if (!found) return null;
  const inst = cloneCharacter(found.gltf, found.rig, { npc: true, scaleJitter: 1 });
  if (!inst || !inst.rig || !inst.restPose) return null;
  const { rig, restPose } = inst;
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const xA = new THREE.Vector3(1, 0, 0);
  const yA = new THREE.Vector3(0, 1, 0);
  const zA = new THREE.Vector3(0, 0, 1);
  const setX = (key, angle) => {
    const bone = rig[key]; const rest = restPose[key];
    if (!bone || !rest) return;
    q.setFromAxisAngle(xA, angle);
    bone.quaternion.copy(rest).multiply(q);
  };
  const setArm = (key) => {
    const bone = rig[key]; const rest = restPose[key];
    if (!bone || !rest) return;
    q.setFromAxisAngle(yA, -1.5);
    q2.setFromAxisAngle(zA, -1.0);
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
  // Seat the rider on the bike: the traffic bike's seat top is ~0.82 m
  // (city-traffic.js bikeBodyParts: seat box at y 0.82, bars at z +0.78).
  // The group origin is the feet; drop it so the hips sit on the seat.
  inst.group.position.set(0, 0.05, -0.15);
  inst.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return inst;
}

// Keep a traffic-bike rider glued to its bike: same position + rotation
// (the bike group already leans/turns with the road). Call every frame
// from the traffic update for the bike entry. The rider group is a
// child of the SCENE (not of the bike group) so the bike's merged-mesh
// visibility toggling (Low/Medium split) never hides or shows it.
export function syncTrafficBikeRider(rider, bikeGroup) {
  if (!rider || !rider.group || !bikeGroup) return false;
  rider.group.position.copy(bikeGroup.position);
  rider.group.position.y += 0.05;
  rider.group.quaternion.copy(bikeGroup.quaternion);
  return true;
}

// --- NPC upgrade watchdog (patch-spec helper, no DOM) ---
// The boot already retries the NPC upgrade at per-GLB arrival,
// worldBuilt, +5 s and clips-loaded. A slow phone can still miss all
// four (GLB lands after the 5 s retry AND the clip load fails). This
// interval re-runs tryUpgradeNPCs until every NPC is skinned (or 90 s
// pass) — a no-op once all are skinned, so it costs nothing after the
// upgrade lands. The coordinator wires it in index.html (patch spec
// P-NPC in r13-w27-notes.md); the function itself is here so the
// harness can prove the stop condition without a browser.
export function npcUpgradeWatchdog(tryUpgrade, getCounts, opts = {}) {
  const intervalMs = opts.intervalMs || 5000;
  // ROUND 15 (W7 — NO ROBOTS, finding e): the old 90 s cap is what
  // let a robot STICK — a GLB that landed after 90 s (slow phone,
  // flaky network) never retried, and its NPCs stayed procedural
  // forever. 10 minutes covers any real load (the GLBs are ~10 MB
  // total); the timer is still a no-op once every NPC is skinned,
  // and tryUpgradeNPCs is also re-run on entering play. The jointed
  // procedural fallback is human-looking in the meantime, so a late
  // upgrade is a polish step, not a rescue.
  const maxMs = opts.maxMs || 600000;
  let elapsed = 0;
  const timer = setInterval(() => {
    elapsed += intervalMs;
    try { tryUpgrade(); } catch (e) { /* never break the game */ }
    let done = false;
    try {
      const c = getCounts();
      done = !!c && c.total > 0 && c.procedural === 0;
    } catch (e) { /* keep retrying */ }
    if (done || elapsed >= maxMs) clearInterval(timer);
  }, intervalMs);
  return timer;
}
