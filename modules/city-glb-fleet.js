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
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)
import { loadFurnitureGLB } from './city-furniture.js'; // ROUND 15 (W12 — JOINT D1/D4): the shared GLB cache is the single loader
import { registerVehicleGLB } from './vehicles.js';
import { cloneCharacter, applySkinnedProceduralPose, tintMaterials, varyNPCAppearance } from './skinned.js';
import { clone as cloneSkinnedGLB } from 'three/addons/utils/SkeletonUtils.js'; // ROUND 33 (W02): Vinish guard clone
import { PK_GLB_MAP, wireGLBBusDoor, createSemiTrailerUpdater, SEMI_WHEEL_NAMES } from './city-pkvehicles.js';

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
    file: 'assets/vehicles/vinish-car-gt-red.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 18336, size: [2.07, 1.33, 4.78], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-gt-red-traffic.glb',
    note: 'R31 (owner car refs 6 Dec 00:35 PKT): Vinish "Grand Tourer" (realistic-cars pack, CC BY 4.0, dark-red long-bonnet 2-door, chrome mesh grille, bonnet vents, cream leather cabin, full interior, separate wheels/steering) recoloured bright red 0xc40000 to match the locked starter colour, decimated 108,706 -> 18,336 tris, textures downscaled to 512px. Replaces the 2,510-tri low-poly Vinish "Sports Car 01" (vinish-sports.glb) — the old file stays on disk as the fallback only. Doors are shut lines in the Body (Vinish: doors do not open on any realistic car) — no fake door panels are attached.',
  },
  coupe: {
    file: 'assets/vehicles/vinish-car-gt-teal.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 17973, size: [2.07, 1.33, 4.78], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-gt-teal-traffic.glb',
    note: 'R31 (owner car refs 6 Dec 00:35 PKT): Vinish "V12 Grand Coupe" (sports-cars pack, CC BY 4.0, steel-blue long-bonnet coupe, black roof) recoloured teal 0x0f8a9d, decimated 107,690 -> 17,973 tris. TRUE 2-door coupe at last — replaces the Mint spoiler sedan (mint-sedan-spoiler.glb, 4-door silhouette, known nit). VEHICLE_STATS patch (P-VEHICLES) renames it "Grand Tourer" and repaints the shop colour teal; the old orange 0xff7a00 no longer matches the GLB.',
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
    file: 'assets/vehicles/vinish-bus-city.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 18410, size: [2.74, 2.94, 11.19], minY: 0.0, scale: 0.92, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'], doors: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-bus-city-traffic.glb',
    note: 'R31 (owner: buses robot/not changed, wants latest real 2026 buses): Vinish "City Bus" (vinish.dev/free-3d-models/buses, CC BY 4.0, 12 m low-floor, blue/white swoosh livery unbranded, two double doors, tinted glass, full interior seats, separate wheels/doors/steering, RHD) decimated 135,654 tris + material-consolidated in Blender. Replaces 3DAssets 34194 (956-tri boxy). No box passengers. Real door leaves wired by wireGLBBusDoor.',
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
  // R31 bikes/scooters (owner refs 6 Dec 00:39 PKT) — single source of
  // truth stays PK_GLB_MAP in city-pkvehicles.js.
  bike125Black: PK_GLB_MAP.bike125Black,
  eBikeRed: PK_GLB_MAP.eBikeRed,
  eBikeBlack: PK_GLB_MAP.eBikeBlack,
  scooterBlue: PK_GLB_MAP.scooterBlue,
  scooterRed: PK_GLB_MAP.scooterRed,
  // R31 APPROVED bikes (owner 6 Dec 01:14 PKT — all 3 approved).
  bike125Red: PK_GLB_MAP.bike125Red,
  sportBlack: PK_GLB_MAP.sportBlack,
  eBikeEnduroBlue: PK_GLB_MAP.eBikeEnduroBlue,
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
    file: 'assets/vehicles/vinish-car-ev-suv-blue.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 21454, size: [1.99, 1.57, 4.49], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-ev-suv-blue-traffic.glb',
    note: 'R31 (owner car refs 6 Dec 00:35 PKT): Vinish "Three-Row SUV" (pickups-and-suvs pack, CC BY 4.0, bronze 7-seat SUV, chrome mesh grille, tall tail lamps on a light bar, cream seats, full interior) recoloured bright blue 0x1e7bd8 — the EV9-like boxy electric SUV in the refs, decimated 133,090 -> 21,454 tris. SCALE IS BAKED IN THE FILE (0.85 — the Blender process scaled the Body node, so fleet scale stays 1; do NOT set 0.9 here or the car shrinks twice). Replaces the 2,712-tri low-poly Vinish "SUV 01".',
  },
  // ---- R31 (owner car refs 6 Dec 00:35 PKT) — three NEW drivable types.
  // All Vinish realistic/sports packs, CC BY 4.0, unbranded (Vinish:
  // "original designs, no makes, model names, badges or logos; number
  // plates are made up"). All need P-VEHICLES (VEHICLE_STATS +
  // R14_W9_SPAWN_SPOTS + PUBLIC_VEHICLES) and P-INDEX (_fleetModels)
  // before they are drivable in game; the fleet map alone only lets the
  // harness spawn them via createVehicle + registerFleetGLB.
  evWhite: {
    file: 'assets/vehicles/vinish-car-ev-white.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 18022, size: [2.09, 1.41, 4.60], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-ev-white-traffic.glb',
    note: 'R31: Vinish "Electric Fastback" (realistic-cars pack, CC BY 4.0, teal battery saloon, closed nose, thin light bar, aero wheels, glass roof, full-width tail lamp, pale cabin + big screen) recoloured pearl white 0xf2f2ee — the white futuristic sports car in the refs (BMW i8 shape: closed nose + light bar + glass roof). Decimated 99,804 -> 18,022 tris.',
  },
  evBlue: {
    file: 'assets/vehicles/vinish-car-ev-blue.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 18022, size: [2.09, 1.41, 4.60], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-ev-blue-traffic.glb',
    note: 'R31: same Vinish "Electric Fastback" base as evWhite, recoloured bright blue 0x1a5cff — the blue futuristic sports car in the refs (same model as the white one, different paint, exactly like the two owner images). Same 18,022 tris. Interior shown in the refs (white seats, dash + screen) is in the hero GLB; the traffic variant strips it.',
  },
  boxySuv: {
    file: 'assets/vehicles/vinish-car-boxy-orange.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 24219, size: [2.30, 2.21, 4.85], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-car-boxy-orange-traffic.glb',
    note: 'R31: Vinish "Boxy Off-Roader" (realistic-cars pack, CC BY 4.0, sand 4x4 with white roof, round lamps, winch bumper, snorkel, light bar, roof box, ladder, rock sliders, block-tread tyres, spare wheel on the back, tan leather seats) recoloured orange 0xe86a10 — the orange boxy off-road SUV in the refs. White roof kept (two-tone, like the ref Bronco). Decimated 136,908 -> 24,219 tris; 2.21 m tall WITH the roof rack/box (tallest car in the fleet). Spare_Wheel node is a spare, never spun.',
  },
  hatchback: {
    file: 'assets/vehicles/vinish-hatchback.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 2478, size: [1.78, 1.52, 4.10], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'] },
    status: 'glb-ready',
  },
  schoolBus: {
    file: 'assets/vehicles/vinish-bus-schoolbus.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 14446, size: [2.89, 2.98, 9.04], minY: 0.0, scale: 0.95, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'], doors: ['Door_a', 'Door_b'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'R31: Vinish "School Bus" (CC BY 4.0, long-nose yellow, black rub rails, warning lamps, folding door, bench seats, separate wheels/doors/steering) decimated + consolidated; stop/crossing arms removed (stuck out while driving). Replaces Mint single-mesh school bus (no wheel nodes, overlay wheels). Tinted glass, no box passengers.',
  },
  busDD: {
    file: 'assets/vehicles/vinish-bus-doubledecker.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 19351, size: [2.80, 4.13, 10.57], minY: 0.0, scale: 0.95, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_Front_L', 'Wheel_Front_R', 'Wheel_Rear_L', 'Wheel_Rear_R'], doors: ['Door_1a', 'Door_1b', 'Door_2a', 'Door_2b'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-bus-doubledecker-traffic.glb',
    note: 'R31: Vinish "Double-Decker Bus" (CC BY 4.0, modern green/white, two glazed decks, stairs, seats both decks, separate wheels/doors/steering) decimated + consolidated. Replaces 3DAssets 34196 (1,096-tri boxy). Real door leaves wired by wireGLBBusDoor; tinted glass, no box passengers.',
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
  heliWhite: { file: 'assets/vehicles/vinish-heli-white.glb', source: 'Vinish.dev', licence: 'CC BY 4.0', tris: 9732, size: [8.11, 3.34, 11.21], minY: 0.0, scale: 1, forwardAxis: '+z', nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' }, status: 'glb-ready', note: 'R31 white/blue skid heli (Vinish News Helicopter, decimated).' },
  heliRed: { file: 'assets/vehicles/vinish-heli-red.glb', source: 'Vinish.dev', licence: 'CC BY 4.0', tris: 11397, size: [17.22, 5.60, 20.67], minY: 0.0, scale: 0.58, forwardAxis: '+z', nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' }, status: 'glb-ready', note: 'R31 red rescue heli on wheels (Vinish Sea Rescue, decimated, scale 0.58).' },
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
    tris: 17470, size: [3.092, 5.002, 8.897], minY: -0.008, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], steering: 'Steering_Wheel', craneColumn: 'Crane_Column', boom1: 'Boom_1', boom2: 'Boom_2', boomExtension: 'Boom_Extension', hook: 'Hook' },
    status: 'glb-ready', owner: 'W26C',
    note: 'R31 Crane Design 1 (owner selected 6 Dec 01:36 PKT — yellow mobile truck crane): new file replaces the R26 one — source 146,772 tris decimated to 17,470 tris, 112 prims, 1,343,372 B, 22 images, boom recoloured orange -> yellow (Crane_Yellow, matches the cab). Knuckle-boom loader crane, fully articulated (Crane_Column -> Boom_1 -> Boom_2 -> Boom_Extension -> Hook); attachCraneGLB (city-special.js) preserves the slew/luff/telescope/hook API + added vertical cable, procedural truck stays the fallback. Old R26 file was 9,771 tris / 114 meshes / 1,116,740 B (decimated 21,989 -> 9,771, Body+wheels only). No credit line needed (already in CREDITS.md\'s 43-model Vinish list + R31 Crane Design 1 line).',
  },
  // ---- R31 SEMI TRUCKS (owner refs 6 Dec 00:43 PKT — worker 12) ----
  // Vinish "Semi Trucks" pack (https://vinish.dev/free-3d-models/semi-trucks,
  // CC BY 4.0, generic unbranded designs, made-up plates REMOVED in
  // processing). 4 full rigs + day-cab tractor. Each rig: 10 wheels
  // (6 tractor + 4 trailer, all spin; front pair steers), steering
  // wheel, full cab interior, TrailerPivot empty at the kingpin so the
  // trailer articulates (nodes.trailer carries the game-scale kingpin
  // + kingpin->trailer-axle distance for createSemiTrailerUpdater).
  // Files stay at REAL scale; `scale` is the game scale. Sizes below
  // are file [W, H, L] metres; game length = L * scale.
  semiContainer: {
    file: 'assets/vehicles/vinish-semi-container.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 21996, size: [3.12, 4.00, 16.13], minY: 0.0, scale: 0.85, forwardAxis: '+z',
    nodes: { wheels: SEMI_WHEEL_NAMES, steering: 'Steering_Wheel', trailer: { kingpinZ: -0.31, axleDistance: 9.91 } },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-semi-container-traffic.glb',
    note: 'R31: Vinish "Container Semi" (sky-blue day cab + 40 ft ribbed container, CC BY 4.0) decimated 205,504 -> 21,996 tris, images <=512. Game 2.65x3.40x13.71 m.',
  },
  semiTanker: {
    file: 'assets/vehicles/vinish-semi-tanker.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 22513, size: [2.69, 3.89, 17.32], minY: 0.0, scale: 0.80, forwardAxis: '+z',
    nodes: { wheels: SEMI_WHEEL_NAMES, steering: 'Steering_Wheel', trailer: { kingpinZ: -0.47, axleDistance: 8.99 } },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-semi-tanker-traffic.glb',
    note: 'R31: Vinish "Tanker Semi" (red long-nose day cab + polished 13 m tank trailer, CC BY 4.0) decimated 212,961 -> 22,513 tris, images <=512. Game 2.15x3.11x13.86 m. Replaces nothing — the rigid vinish-tanker.glb stays as the small tanker.',
  },
  semiCurtain: {
    file: 'assets/vehicles/vinish-semi-curtain.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 22241, size: [3.12, 4.02, 17.96], minY: 0.0, scale: 0.80, forwardAxis: '+z',
    nodes: { wheels: SEMI_WHEEL_NAMES, steering: 'Steering_Wheel', trailer: { kingpinZ: -0.65, axleDistance: 10.29 } },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-semi-curtain-traffic.glb',
    note: 'R31: Vinish "Curtainside Semi" (teal cab-over sleeper + blue folded curtains, CC BY 4.0) decimated 214,185 -> 22,241 tris, images <=512. Game 2.50x3.22x14.37 m. The curtain/box trailer type from the owner refs.',
  },
  semiDryVan: {
    file: 'assets/vehicles/vinish-semi-dryvan.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 22749, size: [2.69, 4.11, 21.77], minY: 0.0, scale: 0.70, forwardAxis: '+z',
    nodes: { wheels: SEMI_WHEEL_NAMES, steering: 'Steering_Wheel', trailer: { kingpinZ: -1.43, axleDistance: 9.73 } },
    status: 'glb-ready',
    trafficVariant: 'assets/vehicles/vinish-semi-dryvan-traffic.glb',
    note: 'R31: Vinish "Dry Van Semi" (navy long-nose sleeper + 16 m white dry-van trailer, CC BY 4.0) decimated 217,161 -> 22,749 tris, images <=512. Game 1.88x2.88x15.24 m — the longest rig; scale 0.70 keeps it turnable on city roads. The box-trailer type from the owner refs.',
  },
  tractorCab: {
    file: 'assets/vehicles/vinish-tractor-cab.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 13315, size: [3.12, 3.09, 6.44], minY: 0.0, scale: 0.90, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], steering: 'Steering_Wheel' },
    status: 'glb-ready',
    note: 'R31: Vinish "Day Cab Tractor" (red cab-over 6x4 tractor, fifth wheel, no trailer, CC BY 4.0) decimated 133,101 -> 13,315 tris, images <=512. Game 2.81x2.78x5.80 m. The tractor-cab type from the owner refs.',
  },
  // ---- R31 WINTER (owner 6 Dec 01:33 PKT — snowplow / clearing machine
  // on roads). Vinish "Snowplow Truck" (snow-vehicles pack, CC BY 4.0,
  // orange cab + angled yellow plough on a push frame + dark salt body
  // heaped with grit + spinner at the back, amber roof beacons, 6
  // wheels incl. rear duals). Source is ONE mesh (34,538 tris, 0
  // images, 12 plain materials, real size 3.17 x 8.04 x 3.23 m,
  // front +Z verified by render + Paint_Yellow bbox); processed in
  // Blender (r31-winter/r31-process-snowplow.py): plough split out
  // (all Paint_Yellow faces) as 'Plough', wheels split out as
  // Wheel_1/2/3_Left/Right (tread blocks clustered to their wheel
  // centre), decimated 34,538 -> 21,689 tris, copyright re-stamped
  // into the JSON chunk (Blender drops it). No plates, no brands, no
  // text anywhere (brand scan 0 hits). Driven by createCitySnowplow
  // (city-snow.js) on the two main avenues — NOT a drivable / traffic
  // vehicle, so no role-map entry and no VEHICLE_STATS wiring.
  snowplow: {
    file: 'assets/vehicles/vinish-snowplow.glb', source: 'Vinish.dev', licence: 'CC BY 4.0',
    tris: 21689, size: [3.17, 3.23, 8.04], minY: 0.0, scale: 1, forwardAxis: '+z',
    nodes: { wheels: ['Wheel_1_Left', 'Wheel_1_Right', 'Wheel_2_Left', 'Wheel_2_Right', 'Wheel_3_Left', 'Wheel_3_Right'], plough: 'Plough' },
    status: 'glb-ready',
  },
});

// Traffic + parked + police-pool roles: which fleet GLB each role uses.
// Traffic cars reuse the drivable heroes (clones share geometry); parked
// cars reuse the Mint realistic traffic variants (single mesh, cheap);
// the police pool uses the police GLB (Vinish low-poly, wheels spin).
export const FLEET_ROLE_MAP = Object.freeze({
  // R31: traffic cars bake the -traffic variants (no textures, interior
  // stripped, glass opaque — bakeGLBVehicle rejects textured models).
  // The bake tint (traffic spec paint) recolours the Paint material, so
  // a red GT traffic car can also run as a blue one; the file paint is
  // the default. Drivable heroes are the textured files in FLEET_GLB_MAP.
  trafficCar: {
    sedan: 'sedan', taxi: 'taxi',
    sports: 'assets/vehicles/vinish-car-gt-red-traffic.glb',
    coupe: 'assets/vehicles/vinish-car-gt-teal-traffic.glb',
    evWhite: 'assets/vehicles/vinish-car-ev-white-traffic.glb',
    evBlue: 'assets/vehicles/vinish-car-ev-blue-traffic.glb',
    boxySuv: 'assets/vehicles/vinish-car-boxy-orange-traffic.glb',
    suv: 'assets/vehicles/vinish-car-ev-suv-blue-traffic.glb',
  },
  trafficBus: {
    bus: 'bus',
    // R31 ring-road traffic variants: vertex-colour-only, opaque tinted
    // glass, no interior/passengers — bakeable by city-glb-bake.js
    // (textured models cannot bake). city-traffic.js patch in
    // r31-buses-notes.md points the 6 ring buses at these.
    city: 'assets/vehicles/vinish-bus-city-traffic.glb',
    electric: 'assets/vehicles/vinish-bus-electric-traffic.glb',
    coach: 'assets/vehicles/vinish-bus-coach-traffic.glb',
    doubleDecker: 'assets/vehicles/vinish-bus-doubledecker-traffic.glb',
    minibus: 'assets/vehicles/vinish-bus-minibus-traffic.glb',
    school: 'assets/vehicles/vinish-bus-schoolbus-traffic.glb', // R31: 7th ring bus (owner 6 Dec 01:02 — school bus drives too)
  },
  parkedCar: {
    sedan: 'assets/vehicles/mint-sedan.glb',
    taxi: 'assets/vehicles/mint-taxi.glb',
    sports: 'assets/vehicles/vinish-car-gt-red-traffic.glb',
    coupe: 'assets/vehicles/vinish-car-gt-teal-traffic.glb',
    evWhite: 'assets/vehicles/vinish-car-ev-white-traffic.glb',
    evBlue: 'assets/vehicles/vinish-car-ev-blue-traffic.glb',
    boxySuv: 'assets/vehicles/vinish-car-boxy-orange-traffic.glb',
    suv: 'assets/vehicles/vinish-car-ev-suv-blue-traffic.glb',
    muscle: 'assets/vehicles/mint-muscle.glb',
    police: 'assets/vehicles/mint-police.glb',
  },
  policePool: { police: 'assets/vehicles/vinish-police.glb' },
  policeTraffic: { police: 'assets/vehicles/vinish-police.glb' },
  // R31 semis: traffic uses the texture-free variants (bakeable to ~5
  // draw calls, like the R31 bus traffic variants); parked/drivable use
  // the textured heroes. city-traffic.js patch spec P-TRAFFIC wires the
  // three traffic species; parked semis spawn from SEMI_SPAWN_SPOTS.
  trafficSemi: {
    semiContainer: 'assets/vehicles/vinish-semi-container-traffic.glb',
    semiTanker: 'assets/vehicles/vinish-semi-tanker-traffic.glb',
    semiCurtain: 'assets/vehicles/vinish-semi-curtain-traffic.glb',
    semiDryVan: 'assets/vehicles/vinish-semi-dryvan-traffic.glb',
  },
  parkedSemi: {
    semiContainer: 'assets/vehicles/vinish-semi-container.glb',
    semiTanker: 'assets/vehicles/vinish-semi-tanker.glb',
    semiCurtain: 'assets/vehicles/vinish-semi-curtain.glb',
    semiDryVan: 'assets/vehicles/vinish-semi-dryvan.glb',
    tractorCab: 'assets/vehicles/vinish-tractor-cab.glb',
  },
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
    refs.wheels = sorted;
    // R31 (semis): front pivots are ONLY the wheels on the foremost
    // axle — the old rule (within 25% of the wheelbase span) steered
    // the second axle too on a 14 m semi (Wheel_2 sits 2.8 m behind
    // Wheel_1 but inside 25% of a 13.6 m span). A drive axle must
    // never steer. Axles on one vehicle are metres apart, so a 0.5 m
    // absolute tolerance off the foremost z is exact for every fleet
    // model (cars, buses, trucks, semis: the steer pair always shares
    // one z). Positions here are local (unscaled) file coords.
    refs.frontPivots = sorted.filter((w) => (frontZ - w.position.z) < 0.5);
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
  // R31: createVehicle reads steerWheelSpin/busDoor off group.userData.
  if (refs.steering) root.userData.steerWheelSpin = refs.steering;
  wireGLBBusDoor(root);
  // R31 semis: attach the trailer articulation updater (no-op for every
  // other vehicle — only semis carry a TrailerPivot node + nodes.trailer).
  // The updater is lazy (first update() reads the live transform), so it
  // is safe to create here at wire time; vehicles.js update() drives it
  // with one line (patch spec P-VEHICLES-2 in r31-trucks-notes.md).
  const tSpec = nodeSpec.trailer;
  if (tSpec && tSpec.kingpinZ !== undefined) {
    try {
      const updater = createSemiTrailerUpdater(root, tSpec.kingpinZ, tSpec.axleDistance);
      if (updater) root.userData.semiTrailer = updater;
    } catch (e) { /* trailer stays rigid — never break the vehicle */ }
  }
  return refs;
}

/* ================= Lazy loading =================
   One GLTFLoader, one cache entry per model. Nothing loads at import;
   loadFleetGLB() fetches exactly one file when the game first needs
   that vehicle, then registerFleetGLB() hands the scene to the W1
   registry (createVehicle clones it per spawn — geometry shared).
   A failed load resolves null (never throws) and the caller keeps the
   procedural placeholder — a vehicle is never missing. */
const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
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

// ROUND 33 (W02): REAL uniformed security guard (Vinish, CC BY 4.0 —
// assets/r33/vinish-workers-security-guard.glb, 1.86 m, own Idle/Walk/
// Run clips on the 17-joint rig). Replaces the Danish-clone guards:
// a real uniform + face instead of a recoloured Arslan/Danish. The
// Idle clip plays on a THREE.AnimationMixer — the caller MUST tick
// inst.mixer.update(dt) every frame (index.html does, next to
// updateNPCClips). Returns { group, mixer } or null when the GLB is
// missing (caller falls back to buildSkinnedGuard).
export function buildVinishGuard(vinishGLBs) {
  const gltf = vinishGLBs && vinishGLBs.guard;
  if (!gltf || !gltf.scene || !Array.isArray(gltf.animations)) return null;
  let clone = null;
  try { clone = cloneSkinnedGLB(gltf.scene); } catch (e) { return null; }
  if (!clone) return null;
  const idle = gltf.animations.find((c) => c.name === 'Idle');
  if (!idle) return null;
  let mixer = null;
  try {
    mixer = new THREE.AnimationMixer(clone);
    const action = mixer.clipAction(idle, clone);
    action.play();
  } catch (e) { return null; }
  clone.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: clone, mixer };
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
  // R31 clothing add-on: riders must not all match — same dealt-outfit
  // variety as city-people NPCs (guards/police stay uniform by design).
  try { varyNPCAppearance(inst, Math.random); } catch (e) { /* cosmetic */ }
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
