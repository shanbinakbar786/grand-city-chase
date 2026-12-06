// ============================================================================
// Grand City Chase — HELICOPTER (Round 13, W1)
// ----------------------------------------------------------------------------
// Procedural PLACEHOLDER model for the flyable City Helicopter. The FINAL
// model will be a real GLB sourced by W0 (see vehicles.js registerVehicleGLB
// + r13-w1-notes.md §GLB SWAP); this builder is the fallback that always
// works, and the physics/rotor animation in vehicles.js drives EITHER model
// through the same refs ({ mainRotor, tailRotor, beaconMat }).
//
// Own design — no real-aircraft logos, trademarks or copied assets. Nose
// toward +z (like the cars and the plane). White + orange rescue-style
// livery, clearcoat PBR, glass canopy, skids, tail boom + tail rotor,
// nav lights + blinking beacon + searchlight beam.
//
// Also exports buildHelipad(ctx) — the static helipad disc at HELI_PAD
// (world.js wiring via coordinator patch spec) — and the node-name lists
// the GLB swap uses to find rotor/wheel nodes in a downloaded GLB.
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Node names the GLB swap looks for (exact match first, then fuzzy). */
export const HELI_NODE_NAMES = {
  mainRotor: ['MainRotor', 'mainRotor', 'RotorMain', 'rotor_main', 'Main_Rotor', 'Rotor'],
  tailRotor: ['TailRotor', 'tailRotor', 'RotorTail', 'rotor_tail', 'Tail_Rotor'],
  seat: ['Seat', 'seat', 'PilotSeat', 'pilotSeat'],
};

/**
 * Build the procedural helicopter model.
 * @param {Object} mats — { bodyMat, glassMat, darkMat } (MeshPhysical/Standard)
 * @returns {{ group, wheels, frontPivots, wheelRadius, beam, mainRotor,
 *            tailRotor, beaconMat, lightMats, leanGroup, rider }}
 *   wheels/frontPivots are empty (a helicopter has no wheels); beam is the
 *   nose searchlight (SpotLight, off until setHeadlights(true)).
 */
export function buildHelicopter(mats) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = [];

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xe8641c, roughness: 0.4, metalness: 0.3,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8d8de, roughness: 0.15, metalness: 0.9,
  });

  function addBox(w, h, d, mat, x, y, z, castShadow = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    group.add(m);
    return m;
  }

  // --- Fuselage: rounded ellipsoid cabin (reads as a real heli body, not
  // a box) + tapered tail boom. Same centre/extents a GLB swap must match
  // roughly: cabin ~1.9 wide x 1.7 tall x 3.2 long, nose at z +1.9.
  const cabin = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), bodyMat);
  cabin.scale.set(0.95, 0.85, 1.6);
  cabin.position.set(0, 1.35, 0.3);
  cabin.castShadow = true;
  group.add(cabin);
  // Belly fairing (flattens the underside so the skids meet the body).
  addBox(1.5, 0.25, 2.6, bodyMat, 0, 0.62, 0.3);
  // Tail boom: tapered cylinder, nose-to-tail along -z.
  const boomGeo = new THREE.CylinderGeometry(0.14, 0.30, 2.6, 10);
  boomGeo.rotateX(Math.PI / 2); // axis -> z (wide end toward the cabin)
  const boom = new THREE.Mesh(boomGeo, bodyMat);
  boom.position.set(0, 1.5, -2.4);
  boom.castShadow = true;
  group.add(boom);
  // Orange cheatline stripes along both flanks + tail band.
  for (const s of [-1, 1]) addBox(0.03, 0.18, 2.9, orangeMat, s * 0.96, 1.2, 0.25, false);
  addBox(0.62, 0.16, 0.06, orangeMat, 0, 1.5, -3.55, false);

  // --- Glass canopy: bubble nose + side windows (dark glass, like the cars).
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glassMat);
  canopy.scale.set(0.82, 0.68, 0.95);
  canopy.position.set(0, 1.45, 1.25);
  canopy.castShadow = true;
  group.add(canopy);
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.42), glassMat);
    win.position.set(s * 0.94, 1.5, 0.35);
    win.rotation.y = s * Math.PI / 2;
    group.add(win);
    const win2 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.38), glassMat);
    win2.position.set(s * 0.92, 1.5, -0.45);
    win2.rotation.y = s * Math.PI / 2;
    group.add(win2);
    // Door shut-lines (thin dark strips framing the cabin doors).
    addBox(0.02, 0.9, 0.05, darkMat, s * 0.97, 1.25, 0.85, false);
    addBox(0.02, 0.9, 0.05, darkMat, s * 0.97, 1.25, -0.85, false);
  }

  // --- Engine deck + exhausts (on top of the cabin, under the rotor mast).
  addBox(1.1, 0.35, 1.4, darkMat, 0, 2.05, -0.2);
  for (const s of [-1, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 8), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(s * 0.4, 2.0, -1.0);
    ex.castShadow = true;
    group.add(ex);
  }

  // --- Main rotor: mast + hub + 4 blades (two crossed bars = 4 blades).
  // Rotor diameter ~7 m (blade tip to tip), the single most recognisable
  // helicopter part — it MUST spin (vehicles.js update drives it).
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 8), darkMat);
  mast.position.set(0, 2.35, -0.1);
  mast.castShadow = true;
  group.add(mast);
  const mainRotor = new THREE.Group();
  mainRotor.name = 'mainRotor';
  mainRotor.position.set(0, 2.62, -0.1);
  group.add(mainRotor);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 8), darkMat);
  hub.castShadow = true;
  mainRotor.add(hub);
  const bladeGeo = new THREE.BoxGeometry(7.0, 0.05, 0.34);
  const blade1 = new THREE.Mesh(bladeGeo, darkMat);
  blade1.castShadow = true;
  mainRotor.add(blade1);
  const blade2 = new THREE.Mesh(bladeGeo, darkMat);
  blade2.rotation.y = Math.PI / 2;
  blade2.castShadow = true;
  mainRotor.add(blade2);
  // Blade tip stripes (orange, so the spinning disc reads at a glance).
  for (const [x, z, ry] of [[3.2, 0, 0], [-3.2, 0, 0], [0, 3.2, 0], [0, -3.2, 0]]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.36), orangeMat);
    tip.position.set(x, 0, z);
    mainRotor.add(tip);
  }

  // --- Tail: vertical fin + horizontal stabiliser + tail rotor (spins
  // about the X axis, on the fin's left side).
  addBox(0.08, 0.95, 0.75, bodyMat, 0, 1.75, -3.45);
  addBox(0.06, 0.5, 0.5, orangeMat, 0, 2.0, -3.45, false);
  addBox(1.5, 0.06, 0.45, bodyMat, 0, 1.55, -3.15);
  const tailRotor = new THREE.Group();
  tailRotor.name = 'tailRotor';
  tailRotor.position.set(0.14, 1.8, -3.5);
  group.add(tailRotor);
  const tailBladeGeo = new THREE.BoxGeometry(0.05, 1.5, 0.14);
  const tb1 = new THREE.Mesh(tailBladeGeo, darkMat);
  tb1.castShadow = true;
  tailRotor.add(tb1);
  const tb2 = new THREE.Mesh(tailBladeGeo, darkMat);
  tb2.rotation.x = Math.PI / 2;
  tb2.castShadow = true;
  tailRotor.add(tb2);
  const tailHub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 8), darkMat);
  tailHub.rotation.z = Math.PI / 2;
  tailRotor.add(tailHub);

  // --- Skids: two tubes + 4 struts (a heli sits on skids, not wheels).
  for (const s of [-1, 1]) {
    const skidGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.6, 8);
    skidGeo.rotateX(Math.PI / 2);
    const skid = new THREE.Mesh(skidGeo, chromeMat);
    skid.position.set(s * 0.78, 0.22, 0.2);
    skid.castShadow = true;
    group.add(skid);
    for (const z of [1.1, -0.7]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), darkMat);
      strut.position.set(s * 0.78, 0.5, z);
      strut.rotation.z = s * 0.25;
      strut.castShadow = true;
      group.add(strut);
    }
  }

  // --- Lights: red (left) / green (right) nav + white tail + landing
  // light (head) + red beacon (blinks in update). Nav lights are NOT in
  // lightMats — they stay on always, like a real aircraft; only the
  // landing light toggles with the headlights.
  const navRed = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  const navGreen = new THREE.MeshBasicMaterial({ color: 0x20ff40 });
  const navWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const landingMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  lightMats.head.push(landingMat);
  for (const [mat, x, y, z] of [
    [navRed, -0.98, 1.35, 0.6], [navGreen, 0.98, 1.35, 0.6],
    [navWhite, 0, 1.6, -3.7],
  ]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat);
    m.position.set(x, y, z);
    group.add(m);
  }
  const landing = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), landingMat);
  landing.position.set(0, 0.95, 1.85);
  group.add(landing);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), beaconMat);
  beacon.position.set(0, 2.28, -0.1);
  group.add(beacon);

  // --- Searchlight beam (same SpotLight the cars use; off by default).
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 1.0, 1.8);
  beam.target.position.set(0, 0, 13.8);
  group.add(beam);
  group.add(beam.target);

  return {
    group, wheels: [], frontPivots: [], wheelRadius: 0, beam,
    mainRotor, tailRotor, beaconMat, lightMats,
    leanGroup: null, rider: null,
  };
}

/* ======================================================================
   R31 (owner 6 Dec 00:21 PKT) — RED + WHITE helicopters, airport pads,
   rooftop pads. The two NEW flyable models are real GLBs from
   vinish.dev (CC BY 4.0, no login, generic unbranded designs — NO
   LAPD / registration / coast-guard markings anywhere):
     heliWhite = Vinish "News Helicopter" — white + blue light heli,
       glass cockpit, skids, tail rotor (owner's white/blue Bell-style
       reference), decimated 12,949 -> 9,732 tris (body only; both
       rotor nodes exact), 16 prims/draws, scale 1 (9.3 m long).
     heliRed = Vinish "Sea Rescue Helicopter" — red + white rescue
       heli on wheels (sponsons + tyres, winch; owner's red rescue
       reference), decimated 20,385 -> 11,397 tris, 17 prims/draws,
       flown at scale 0.58 (19.3 m -> 11.2 m long, rotor ~10.4 m).
   The EXISTING helicopters stay exactly as they are: 'helicopter'
   (vinish-heli.glb, pad 118,-136) + 'heliAirAmb' (96,-136).
   Spawning the two new models needs the coordinator patch in
   r31-helicopters-notes.md (vehicles.js HELI_MODELS/stats/spawns +
   index.html fleet/public/prompt lists + sw.js CORE) — this module
   owns the pads, the landing-height helper and the model spec. */
export const HELI_R31_MODELS = Object.freeze({
  heliWhite: Object.freeze({
    model: 'heliWhite', name: 'White Helicopter',
    file: 'assets/vehicles/vinish-heli-white.glb', scale: 1,
    nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' },
    spawn: { x: 74, z: -136, rotY: 0 }, tris: 9732, draws: 16,
    source: 'Vinish "News Helicopter" (vinish.dev/free-3d-models/helicopters), CC BY 4.0, decimated',
  }),
  heliRed: Object.freeze({
    model: 'heliRed', name: 'Red Rescue Helicopter',
    file: 'assets/vehicles/vinish-heli-red.glb', scale: 0.58,
    nodes: { mainRotor: 'Main_Rotor', tailRotor: 'Tail_Rotor' },
    spawn: { x: 48, z: -136, rotY: 0 }, tris: 11397, draws: 17,
    source: 'Vinish "Sea Rescue Helicopter" (vinish.dev/free-3d-models/helicopters), CC BY 4.0, decimated',
  }),
});

/* Every landing pad. y = pad surface height (the heli's skids/wheels
   rest there); r = pad disc radius. Airport row z=-136 sits south of
   the A1 runway (z -156..-144) beside the parked-plane apron
   (stands z=-165): 48 red (nearest collider 6.5 m, harness-proven;
   52 was rejected — a pole collider sits inside that disc), 74 white, 96 air ambulance, 118 existing.
   South Airport pad (-8,382) is on the A2 apron beside its parked
   planes. Rooftop pads sit ON the real flat roofs (heights read from
   city-buildings.js / city-civic.js, offset clear of plant rooms,
   water tanks and beacons):
     GRAND tower (-24,-24) 16x16 h32, parapet cap top 32.5,
       plant room (-28,-24), tank (-20,-28) -> pad (-21,-21) r4.5
     CITY tower (24,24) 14x14 h28, cap top 28.5,
       plant room (20.5,24), tank (27.5,20.5) -> pad (26.5,26.5) r4
     Mall roof slab top 14.6 (x102..158, z-45..-15) -> (145,-30) r5.5
     Hospital upper roof slab top 9.125 at (94,18.2),
       plant (90,20), tank (99,14), beacon (88,13) -> (94,15.5) r3.6 */
export const HELI_PADS = Object.freeze([
  { id: 'airport-red', kind: 'airport', x: 48, z: -136, y: 0.08, r: 5 },
  { id: 'airport-white', kind: 'airport', x: 74, z: -136, y: 0.08, r: 5 },
  { id: 'airport-airamb', kind: 'airport', x: 96, z: -136, y: 0.08, r: 5 },
  { id: 'airport-existing', kind: 'airport', x: 118, z: -136, y: 0.08, r: 5 },
  { id: 'airport-south', kind: 'airport', x: -8, z: 382, y: 0.08, r: 4.5 },
  { id: 'roof-grand', kind: 'rooftop', x: -21, z: -21, y: 32.62, r: 4.5 },
  { id: 'roof-city', kind: 'rooftop', x: 26.5, z: 26.5, y: 28.62, r: 4 },
  { id: 'roof-mall', kind: 'rooftop', x: 145, z: -30, y: 14.72, r: 5.5 },
  { id: 'roof-hospital', kind: 'rooftop', x: 94, z: 15.5, y: 9.25, r: 3.6 },
]);

/** Pad surface height at (x,z), or -Infinity when not over a pad. */
export function heliPadHeight(x, z) {
  let best = -Infinity;
  for (const pad of HELI_PADS) {
    const dx = x - pad.x, dz = z - pad.z;
    if (dx * dx + dz * dz <= pad.r * pad.r && pad.y > best) best = pad.y;
  }
  return best;
}

/**
 * Ground height for a helicopter: terrain, raised to the pad surface
 * over any pad — this is what makes the ROOFTOP pads landable (the
 * flight model floors altitude at groundHeight(x,z); terrain alone
 * would sink the heli through the building to the street).
 * Coordinator wiring (index.html spawn): groundHeight for heli
 * models = (x,z) => heliGroundHeight(x, z, world.terrainHeight).
 * Approach rooftop pads from above pad height, then descend.
 */
export function heliGroundHeight(x, z, terrainFn) {
  const t = typeof terrainFn === 'function' ? terrainFn(x, z) : 0;
  const pad = heliPadHeight(x, z);
  return pad > t ? pad : t;
}

/**
 * Static helipads (R31: all HELI_PADS — 5 airport + 4 rooftop; the
 * original single pad at 118,-136 is unchanged in place and look).
 * Dark asphalt disc + white ring + yellow H per pad, all bucketed
 * into the SAME three materials, so the extra pads cost tris only
 * (~0.5k each), no extra draw calls. Pads are walkable/landable
 * (no colliders); only the original pad's 4 rim posts keep theirs.
 * @returns {{ colliders, tris, meshes, update, pads, counts }}
 */
export function buildHelipad(ctx) {
  const { THREE, bucketAdd, xform } = ctx;
  const mats = ctx.mats;
  let tris = 0;
  const colliders = [];
  function triCount(geo) {
    const n = geo.index ? geo.index.count : geo.attributes.position.count;
    return n / 3;
  }
  function add(material, geo, matrix, opts) {
    bucketAdd(material, geo, matrix, opts || {});
    tris += triCount(geo);
  }
  const padMat = mats.roadMaterial ? mats.roadMaterial() : new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.9 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const hMat = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.9 });
  for (const pad of HELI_PADS) {
    const k = pad.r / 5; // H bars scale with the pad
    const discGeo = new THREE.CylinderGeometry(pad.r, pad.r, 0.12, 20);
    add(padMat, discGeo, xform(pad.x, pad.y - 0.06, pad.z, 0, 1, 1, 1), { receiveShadow: true });
    const ringGeo = new THREE.TorusGeometry(pad.r - 0.6, 0.12, 5, 24);
    ringGeo.rotateX(Math.PI / 2);
    add(ringMat, ringGeo, xform(pad.x, pad.y + 0.02, pad.z, 0, 1, 1, 1), { receiveShadow: true });
    add(hMat, ctx.boxGeo, xform(pad.x - 1.1 * k, pad.y + 0.02, pad.z, 0, 0.5 * k, 0.04, 3.4 * k), { receiveShadow: true });
    add(hMat, ctx.boxGeo, xform(pad.x + 1.1 * k, pad.y + 0.02, pad.z, 0, 0.5 * k, 0.04, 3.4 * k), { receiveShadow: true });
    add(hMat, ctx.boxGeo, xform(pad.x, pad.y + 0.02, pad.z, 0, 1.7 * k, 0.04, 0.5 * k), { receiveShadow: true });
  }
  // 4 low rim posts on the original pad (the only colliders).
  for (const [px, pz] of [[113, -131], [123, -131], [113, -141], [123, -141]]) {
    add(mats.poleMat, ctx.boxGeo, xform(px, 0.4, pz, 0, 0.15, 0.8, 0.15), { castShadow: true });
    colliders.push({ minX: px - 0.15, maxX: px + 0.15, minZ: pz - 0.15, maxZ: pz + 0.15 });
  }
  const counts = {
    pads: HELI_PADS.length,
    airport: HELI_PADS.filter((p) => p.kind === 'airport').length,
    rooftop: HELI_PADS.filter((p) => p.kind === 'rooftop').length,
  };
  return { colliders, tris: Math.round(tris), meshes: 1, update() {}, pads: HELI_PADS, counts };
}
