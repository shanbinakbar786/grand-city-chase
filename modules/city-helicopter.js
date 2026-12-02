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

/**
 * Static helipad at HELI_PAD (118,-136): dark asphalt disc + white ring +
 * yellow H. Same builder shape as buildAirstrip (frozen ctx: THREE, group,
 * bucketAdd, xform, mats). The pad itself is walkable (no collider); only
 * the 4 rim posts get colliders (so a driving car notices the pad edge).
 * @returns {{ colliders, tris, meshes, update }}
 */
export function buildHelipad(ctx) {
  const { THREE, group, bucketAdd, xform } = ctx;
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
  // Pad disc (radius 5 m) + white ring (torus, flat) + yellow H bars.
  const padMat = mats.roadMaterial ? mats.roadMaterial() : new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.9 });
  const discGeo = new THREE.CylinderGeometry(5, 5, 0.08, 24);
  add(padMat, discGeo, xform(118, 0.04, -136, 0, 1, 1, 1), { receiveShadow: true });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const ringGeo = new THREE.TorusGeometry(4.4, 0.12, 6, 32);
  ringGeo.rotateX(Math.PI / 2);
  add(ringMat, ringGeo, xform(118, 0.1, -136, 0, 1, 1, 1), { receiveShadow: true });
  const hMat = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.9 });
  add(hMat, ctx.boxGeo, xform(118 - 1.1, 0.1, -136, 0, 0.5, 0.04, 3.4), { receiveShadow: true });
  add(hMat, ctx.boxGeo, xform(118 + 1.1, 0.1, -136, 0, 0.5, 0.04, 3.4), { receiveShadow: true });
  add(hMat, ctx.boxGeo, xform(118, 0.1, -136, 0, 1.7, 0.04, 0.5), { receiveShadow: true });
  // 4 low rim posts (the only colliders — the pad disc itself is flat).
  for (const [px, pz] of [[113, -131], [123, -131], [113, -141], [123, -141]]) {
    add(mats.poleMat, ctx.boxGeo, xform(px, 0.4, pz, 0, 0.15, 0.8, 0.15), { castShadow: true });
    colliders.push({ minX: px - 0.15, maxX: px + 0.15, minZ: pz - 0.15, maxZ: pz + 0.15 });
  }
  return { colliders, tris: Math.round(tris), meshes: 1, update() {} };
}
