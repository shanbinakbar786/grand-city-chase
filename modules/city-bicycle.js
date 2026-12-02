// ============================================================================
// Grand City Chase — BICYCLE (Round 13, W1)
// ----------------------------------------------------------------------------
// Procedural PLACEHOLDER model for the rideable City Bicycle. The FINAL model
// will be a real GLB sourced by W0 (see vehicles.js registerVehicleGLB +
// r13-w1-notes.md §GLB SWAP); this builder is the fallback that always works,
// and the pedal/wheel animation in vehicles.js drives EITHER model through
// the same refs ({ wheels, crankGroup }).
//
// Own design — no brands, no copied parts. Proper diamond frame (tube
// between real frame points, not boxes), spoked wheels (torus tyre + rim
// ring + 8 thin spokes per wheel — NEVER a black disc), swept handlebar,
// saddle, crank + pedals, chain, mudguards, front light. Nose toward +z.
// The rider is the real skinned character (buildBikeRider, pose 'sit'),
// attached by the caller via buildRider(lean).
// ============================================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Node names the GLB swap looks for (exact match first, then fuzzy). */
export const BICYCLE_NODE_NAMES = {
  wheelFront: ['WheelFront', 'wheelFront', 'FrontWheel', 'frontWheel', 'Wheel_Front'],
  wheelRear: ['WheelRear', 'wheelRear', 'RearWheel', 'rearWheel', 'Wheel_Rear'],
  crank: ['Crank', 'crank', 'PedalCrank', 'Chainring', 'chainring'],
  seat: ['Seat', 'seat', 'Saddle', 'saddle'],
};

// Frame points (metres, nose +z): a real road-bike diamond frame.
const P = {
  rearAxle: [0, 0.35, -0.55],
  frontAxle: [0, 0.35, 0.55],
  bottomBracket: [0, 0.32, 0.05],
  seatTop: [0, 0.88, -0.28],
  headTop: [0, 0.86, 0.48],
  headBottom: [0, 0.62, 0.55],
};

/**
 * Build the procedural bicycle model.
 * @param {Object} mats — { bodyMat, glassMat, darkMat }
 * @param {Function} buildRider — (leanGroup) => riderGroup (buildBikeRider)
 * @returns {{ group, wheels, frontPivots, wheelRadius, beam, crankGroup,
 *            lightMats, leanGroup, rider }}
 */
export function buildBicycle(mats, buildRider) {
  const { bodyMat, glassMat, darkMat } = mats;
  const group = new THREE.Group();
  const lean = new THREE.Group();
  group.add(lean);
  const wheels = [];
  const frontPivots = [];
  const lightMats = { head: [], tail: [] };
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = [];

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8d8de, roughness: 0.15, metalness: 0.9,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.9 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.85 });

  const _up = new THREE.Vector3(0, 1, 0);
  // Cylinder tube between two points (frame/fork/stays) — the diamond
  // frame is tubes, not boxes, like a real bicycle.
  function tube(a, b, r, mat) {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = vb.clone().sub(va);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(va).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(_up, dir.normalize());
    m.castShadow = true;
    lean.add(m);
    return m;
  }
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    lean.add(m);
    return m;
  }

  // --- Spoked wheels: torus tyre + chrome rim ring + 8 thin spokes
  // merged into one mesh + hub. The centre stays OPEN (spokes + hub
  // show through) — never a solid black disc.
  function bicycleWheel(z, front) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.35, z);
    const spinner = new THREE.Group();
    pivot.add(spinner);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 18), tyreMat);
    tyre.rotation.y = Math.PI / 2; // torus axis -> across the bike (world X)
    tyre.castShadow = true;
    spinner.add(tyre);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.012, 6, 18), chromeMat);
    ring.rotation.y = Math.PI / 2;
    spinner.add(ring);
    const spokeGeos = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BoxGeometry(0.012, 0.48, 0.012);
      g.rotateX((i / 8) * Math.PI);
      spokeGeos.push(g);
    }
    const spokes = new THREE.Mesh(mergeGeometries(spokeGeos), chromeMat);
    spokes.name = front ? 'spoke-wheel-front' : 'spoke-wheel-rear';
    spokes.castShadow = true;
    spinner.add(spokes);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), chromeMat);
    hub.rotation.z = Math.PI / 2;
    spinner.add(hub);
    lean.add(pivot);
    wheels.push(spinner);
    group.userData.wheelPivots.push(pivot);
    if (front) frontPivots.push(pivot);
    return pivot;
  }
  bicycleWheel(0.55, true);
  bicycleWheel(-0.55, false);

  // --- Diamond frame (tubes between the real frame points).
  tube(P.bottomBracket, P.seatTop, 0.03, bodyMat);      // seat tube
  tube(P.bottomBracket, P.headBottom, 0.032, bodyMat);  // down tube
  tube(P.seatTop, P.headTop, 0.028, bodyMat);           // top tube
  tube(P.rearAxle, P.bottomBracket, 0.018, bodyMat);    // chain stay
  tube(P.rearAxle, P.seatTop, 0.016, bodyMat);          // seat stay
  tube(P.headTop, P.headBottom, 0.035, bodyMat);        // head tube
  // Fork: two blades, head tube -> front axle.
  for (const s of [-1, 1]) {
    tube([s * 0.05, 0.62, 0.55], [s * 0.05, 0.35, 0.55], 0.018, chromeMat);
  }
  // Seat post + saddle (a real saddle shape: wide at the back, narrow nose).
  tube([0, 0.88, -0.28], [0, 0.98, -0.28], 0.02, chromeMat);
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), seatMat);
  saddle.scale.set(0.13, 0.035, 0.22);
  saddle.position.set(0, 1.0, -0.28);
  saddle.castShadow = true;
  lean.add(saddle);

  // --- Handlebar: stem + swept bar + grips (grips reach back toward
  // the rider, like the motorbike's swept bars).
  tube([0, 0.86, 0.48], [0, 0.98, 0.42], 0.022, chromeMat); // stem
  const barGeos = [];
  for (const s of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.016, 0.016, 0.3, 6);
    g.rotateZ(Math.PI / 2);
    g.rotateY(s * 0.35); // sweep the grip ends back toward the rider
    g.translate(s * 0.14, 0.99, 0.40);
    barGeos.push(g);
  }
  const bar = new THREE.Mesh(mergeGeometries(barGeos), chromeMat);
  bar.castShadow = true;
  lean.add(bar);
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 6), darkMat);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = s * 0.35;
    grip.position.set(s * 0.26, 0.99, 0.36);
    lean.add(grip);
  }

  // --- Crank + pedals: the crank group spins about the X axle with road
  // speed (vehicles.js update drives it); the rider's legs pedal with it.
  const crankGroup = new THREE.Group();
  crankGroup.name = 'crankGroup';
  crankGroup.position.set(0, 0.32, 0.05);
  lean.add(crankGroup);
  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), chromeMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.06;
  crankGroup.add(chainring);
  for (const s of [1, -1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.02), darkMat);
    arm.position.set(s * 0.07, s > 0 ? -0.085 : 0.085, 0);
    crankGroup.add(arm);
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.07), darkMat);
    pedal.position.set(s * 0.07, s > 0 ? -0.17 : 0.17, 0.02);
    crankGroup.add(pedal);
  }
  // Chain (top run, bottom bracket -> rear axle) + rear sprocket.
  tube([0.06, 0.36, 0.0], [0.06, 0.36, -0.55], 0.008, darkMat);
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), chromeMat);
  sprocket.rotation.z = Math.PI / 2;
  sprocket.position.set(0.06, 0.35, -0.55);
  lean.add(sprocket);

  // --- Mudguards: chrome arcs over both wheels.
  for (const z of [0.55, -0.55]) {
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 4, 10, Math.PI * 0.7), chromeMat);
    guard.rotation.y = Math.PI / 2;
    guard.rotation.x = 0; // arc over the top of the wheel
    guard.position.set(0, 0.35, z);
    guard.castShadow = true;
    lean.add(guard);
  }
  // Front light (small, toggles with the headlights) + rear reflector.
  const bikeHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  lightMats.head.push(bikeHeadMat);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), bikeHeadMat);
  headlight.position.set(0, 0.82, 0.56);
  lean.add(headlight);
  const bikeTailMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  lightMats.tail.push(bikeTailMat);
  box(0.1, 0.06, 0.03, bikeTailMat, 0, 0.72, -0.92);

  // --- Searchlight beam (same SpotLight the cars use; off by default).
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.82, 0.56);
  beam.target.position.set(0, 0, 12.56);
  group.add(beam);
  group.add(beam.target);

  // --- Rider: the real skinned character, seated, pedalling (pose 'sit').
  let rider = null;
  if (typeof buildRider === 'function') {
    try {
      rider = buildRider(lean);
      if (rider && rider.userData.setPose) rider.userData.setPose('sit');
    } catch (e) { rider = null; }
  }

  return {
    group, wheels, frontPivots, wheelRadius: 0.35, beam, crankGroup,
    lightMats, leanGroup: lean, rider,
  };
}
