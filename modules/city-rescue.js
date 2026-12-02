/**
 * Grand City Chase — Round 13, Worker W15: AMBULANCE + ACCIDENT-RESCUE SYSTEM
 * ============================================================================
 * NEW module (Round 13). Owns ONLY this file. The coordinator wires it into
 * world.js (import + createRescueSystem(ctx) + return field) and index.html
 * (rescue.update() after world.update(), siren + toast callbacks, ambulance
 * spawn via vehicles.js) — see the patch specs in r13-w15-notes.md.
 *
 * What it does (GTA 5/6 style, simplified but real):
 *   1. AMBULANCE — procedural emergency van (white body, red-cross
 *      markings, roof light bar, glass) built by buildAmbulanceMeshes() in
 *      the exact shape vehicles.js buildCarMeshes() returns, so W1 can
 *      register it as VEHICLE_STATS.ambulance (free, parked at the hospital
 *      bay) and the player drives it with E-enter like any other vehicle.
 *      No ambulance GLB was available from W0 (manifest empty), so this
 *      procedural build IS the ambulance; a later GLB swaps in via the
 *      existing registerVehicleGLB() pattern. No real hospital/brand logos.
 *   2. ACCIDENT TRIGGER — no vehicle-NPC collision system existed anywhere
 *      (traffic cars brake for NPCs by design; player vehicles had none),
 *      so this module checks it: a vehicle (player or traffic) within
 *      2.2 m of an NPC at > 15 km/h injures that NPC.
 *   3. AI RESCUE CHAIN — 1 AI ambulance (capped: 1 rescue at a time)
 *      drives the avenue road-route to the scene with flashing lights +
 *      siren, 2 paramedics walk to the injured NPC, load them onto a
 *      stretcher and into the ambulance, drive to the NEAREST hospital,
 *      NPC recovers (walks out healed).
 *   4. PLAYER AMBULANCE — drive the ambulance to the scene and the
 *      paramedics load into YOUR ambulance; drive to the hospital door
 *      and the NPC recovers.
 *   5. ROBUSTNESS — every phase time-boxed (timeout -> graceful end, NPC
 *      recovers in place or at the hospital, ambulance returns to bay);
 *      injured NPCs self-recover after 30 s if no rescue can start, so a
 *      mission target is NEVER blocked forever; the system never touches
 *      traffic, missions or police (no car is stopped, rerouted or
 *      removed; the AI ambulance YIELDS to traffic ahead); update() is
 *      guarded per step so one bad NPC never breaks the frame.
 *
 * LYING POSE — no fall/lying animation clip exists (clips on disk: walk,
 * walk-casual, run, idle, talk, sit, crouch, drive, jump, phone, punch,
 * push, aim). The injured pose REUSES the sleeper pose from
 * city-people.js exactly: group quaternion RotY(180 deg) * RotX(-90 deg),
 * group y 0.15 on the ground, slow breathing bob. LIMIT (honest): the
 * fall itself is not animated — the NPC transitions to lying.
 * CARRY — no carry clip exists. LIMIT (honest): loading is a stretcher
 * load (paramedics walk the stretcher to the NPC, NPC lies on it, it
 * rolls/slides into the ambulance rear) — no shoulder-carry pose.
 * SIREN — AudioSystem.siren(on) already exists in police.js (two-tone
 * 660/880 Hz). This module NEVER touches it: setSirenCallback(fn) lets
 * the coordinator wire audio.siren. Same for toasts (setEventCallback).
 * LIGHTS — red/blue roof lenses flash alternately ~4 Hz via emissive
 * materials, so they read clearly day AND night.
 *
 * Knock-out only, never kill, no blood. No ads, offline, no sign-in.
 * No copied assets, no real brands. EN + Urdu labels on all new UI.
 */

const LYING_Y = 0.15; // group y while lying on the ground (bed sleeper uses 0.67)
const HIT_RADIUS = 2.2; // m — vehicle centre to NPC centre
const HIT_MIN_SPEED_KMH = 15; // below this a nudge is not an accident
const SCENE_ARRIVE_DIST = 6; // m — player ambulance counts as "at the scene"
const HOSPITAL_ARRIVE_DIST = 12; // m — ambulance counts as "at the hospital"
const PARAMEDIC_SPEED = 1.4; // m/s walk
const AI_CRUISE = 11; // m/s (~40 km/h) on the road route
const AI_SLOW = 4; // m/s near the scene
const SELF_RECOVER_SECONDS = 30; // injured with no rescue -> gets up alone
export const MAX_CONCURRENT_RESCUES = 1;

/** Phase timeouts (seconds). Every step time-boxed — no hangs, ever. */
export const RESCUE_TIMEOUTS = {
  enrouteScene: 60,
  onScene: 25,
  enrouteHospital: 90,
  recovering: 6,
  returning: 60,
  selfRecover: SELF_RECOVER_SECONDS,
};

export const RESCUE_LABELS = {
  accident: {
    en: '🚑 Accident! An ambulance is on its way!',
    ur: '🚑 حادثہ! ایمبولینس آ رہی ہے!',
  },
  playerRespond: {
    en: '🚑 Accident ahead — drive the ambulance to the scene!',
    ur: '🚑 حادثہ آگے ہے — ایمبولینس کو جائے حادثہ پر لے جائیں!',
  },
  loading: {
    en: '🚑 Paramedics are loading the injured person…',
    ur: '🚑 پیرامیڈکس زخمی کو اٹھا رہے ہیں…',
  },
  toHospital: {
    en: '🚑 Taking the patient to the hospital!',
    ur: '🚑 مریض کو ہسپتال لے جایا جا رہا ہے!',
  },
  recovered: {
    en: '🏥 Patient recovered at the hospital — thank you!',
    ur: '🏥 مریض ہسپتال میں ٹھیک ہو گیا — شکریہ!',
  },
  selfRecovered: {
    en: 'The injured person got up and walked away.',
    ur: 'زخمی شخص اٹھ کر چلا گیا۔',
  },
  timeout: {
    en: '🚑 The rescue could not reach the scene — the person recovered on the spot.',
    ur: '🚑 ریسکیو جائے حادثہ تک نہ پہنچ سکی — شخص وہیں ٹھیک ہو گیا۔',
  },
};

// ---------------------------------------------------------------------------
// Hospitals — defaults match W3's city-civic.js HOSPITAL exactly.
// The coordinator passes the live registry (world.civic.hospital) via
// opts.hospitals or setHospitals(); the default keeps the module working
// standalone. Hospital shape:
//   { id, name, nameUr, pos:{x,z}, doorPos:{x,z}, healPoint:{x,z},
//     bayPos:{x,z} } — bayPos = where ambulances park.
// ---------------------------------------------------------------------------
export const HOSPITAL_DEFAULT = {
  id: 'hospital', name: 'Hospital', nameUr: 'ہسپتال',
  pos: { x: 94, z: 18.2 },
  doorPos: { x: 94, z: 10.2 },
  healPoint: { x: 94, z: 13 },
  bayPos: { x: 106, z: 18 },
};
/** Ambulance bay (east side of the hospital, W3's ambulance bay). */
export const AMBULANCE_BAY = { x: 106, z: 18 };
export const AMBULANCE_BAY_AI = { x: 106, z: 23 };

let _hospitals = [HOSPITAL_DEFAULT];
export function getHospitals() {
  return _hospitals.map((h) => ({
    ...h,
    pos: { ...h.pos }, doorPos: { ...h.doorPos },
    healPoint: { ...h.healPoint }, bayPos: { ...h.bayPos },
  }));
}
export function setHospitals(list) {
  if (Array.isArray(list) && list.length) {
    _hospitals = list.map((h) => ({
      id: h.id || 'hospital', name: h.name || 'Hospital',
      nameUr: h.nameUr || 'ہسپتال',
      pos: { x: h.pos?.x ?? h.x ?? 94, z: h.pos?.z ?? h.z ?? 18.2 },
      doorPos: h.doorPos ? { ...h.doorPos } : { x: 94, z: 10.2 },
      healPoint: h.healPoint ? { ...h.healPoint } : { x: 94, z: 13 },
      bayPos: h.bayPos ? { ...h.bayPos } : { x: 106, z: 18 },
    }));
  }
  return getHospitals();
}
/** Nearest hospital to (x, z) — the rescue always drives to this one. */
export function nearestHospital(x, z, hospitals) {
  const list = hospitals || _hospitals;
  let best = list[0], bd = Infinity;
  for (const h of list) {
    const dx = h.pos.x - x, dz = h.pos.z - z;
    const d = dx * dx + dz * dz;
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Pure helpers (no THREE — unit-testable)
// ---------------------------------------------------------------------------
/** True when a vehicle at speed hits an NPC: proximity + speed check. */
export function checkVehicleNpcHit(vehiclePos, speedKmh, npcPos) {
  if (!vehiclePos || !npcPos) return false;
  if (!(speedKmh > HIT_MIN_SPEED_KMH)) return false;
  const dx = vehiclePos.x - npcPos.x, dz = vehiclePos.z - npcPos.z;
  return (dx * dx + dz * dz) < HIT_RADIUS * HIT_RADIUS;
}
/** A bad high-speed crash (also triggers an accident when it hits an NPC). */
export function isBadCrash(speedKmh) {
  return typeof speedKmh === 'number' && speedKmh >= 70;
}
/** True while this NPC is injured and waiting for / in a rescue. */
export function isNpcInjured(npc) {
  return !!npc && npc._rescueState === 'injured';
}
export function getInjuredNpcs(npcs) {
  return (npcs || []).filter((n) => isNpcInjured(n));
}
function _dist2(ax, az, bx, bz) {
  const dx = ax - bx, dz = az - bz;
  return dx * dx + dz * dz;
}

/**
 * Road route between two points on the avenue grid (pure).
 * Avenues: NS centreline x=0 (lanes ±2.5), EW centreline z=0 (lanes ±2.5).
 * Route: from -> nearest avenue point -> (junction if the avenues differ)
 * -> nearest avenue point of the target -> to. Off-avenue ends are driven
 * straight (sidewalk / bay / forecourt — an ambulance may leave the road
 * for the last metres, like a real one).
 */
export function buildRoadRoute(from, to) {
  function nearestAvenuePoint(p) {
    const ns = { x: (p.x >= 0 ? 2.5 : -2.5), z: p.z }; // NS lane
    const ew = { x: p.x, z: (p.z >= 0 ? 2.5 : -2.5) }; // EW lane
    const dNs = Math.abs(p.x - ns.x);
    const dEw = Math.abs(p.z - ew.z);
    return dNs <= dEw ? ns : ew;
  }
  const a = nearestAvenuePoint(from);
  const b = nearestAvenuePoint(to);
  const pts = [{ x: from.x, z: from.z }, { x: a.x, z: a.z }];
  const aIsNS = Math.abs(a.x) === 2.5;
  const bIsNS = Math.abs(b.x) === 2.5;
  if (aIsNS !== bIsNS) {
    // Different avenues: turn at the junction of a's lane and b's lane.
    pts.push(aIsNS ? { x: a.x, z: b.z } : { x: b.x, z: a.z });
  }
  pts.push({ x: b.x, z: b.z }, { x: to.x, z: to.z });
  // Drop consecutive duplicates (< 1 m apart).
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const last = out[out.length - 1];
    if (_dist2(last.x, last.z, pts[i].x, pts[i].z) > 1) out.push(pts[i]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rescue state machine (pure — no THREE, no DOM)
// States: idle -> dispatched -> enroute-scene -> onscene ->
//   enroute-hospital -> at-hospital -> returning -> done
//   Any phase can time out -> failed (the system ends it gracefully).
// The system feeds `signals` each frame: { arrivedScene, loaded,
//   arrivedHospital, recovered, playerTookOver }.
// ---------------------------------------------------------------------------
export class RescueStateMachine {
  constructor(timeouts = {}) {
    this.state = 'idle';
    this.t = 0; // seconds in the current state
    this.npc = null;
    this.scene = null;
    this.hospital = null;
    this.responder = 'ai'; // 'ai' | 'player'
    this.reason = null;
    this.timeouts = { ...RESCUE_TIMEOUTS, ...timeouts };
    this.events = []; // drained by the system each update
  }
  get active() {
    return this.state !== 'idle' && this.state !== 'done' && this.state !== 'failed';
  }
  get busy() { return this.active; }
  start(npc, scenePos, hospital) {
    if (this.active || !npc || !scenePos) return false;
    this.npc = npc;
    this.scene = { x: scenePos.x, z: scenePos.z };
    this.hospital = hospital || nearestHospital(scenePos.x, scenePos.z);
    this.responder = 'ai';
    this.reason = null;
    this.t = 0;
    this.state = 'dispatched';
    this.events.push({ type: 'dispatched', npc });
    return true;
  }
  /** Advance one frame. Returns the events fired this frame. */
  update(dt, signals = {}) {
    this.events = [];
    if (!this.active) return this.events;
    this.t += dt || 0;
    const limitFor = (s) => {
      if (s === 'dispatched' || s === 'enroute-scene') return this.timeouts.enrouteScene;
      if (s === 'onscene') return this.timeouts.onScene;
      if (s === 'enroute-hospital') return this.timeouts.enrouteHospital;
      if (s === 'at-hospital') return this.timeouts.recovering;
      if (s === 'returning') return this.timeouts.returning;
      return 60;
    };
    if (this.t > limitFor(this.state)) {
      this.reason = 'timeout:' + this.state;
      this.state = 'failed';
      this.events.push({ type: 'failed', reason: this.reason, npc: this.npc });
      return this.events;
    }
    switch (this.state) {
      case 'dispatched':
        this.state = 'enroute-scene';
        this.t = 0;
        this.events.push({ type: 'enroute-scene', npc: this.npc });
        break;
      case 'enroute-scene':
        if (signals.playerTookOver) {
          this.responder = 'player';
          this.events.push({ type: 'player-took-over', npc: this.npc });
        }
        if (signals.arrivedScene) {
          this.state = 'onscene';
          this.t = 0;
          this.events.push({ type: 'onscene', npc: this.npc });
        }
        break;
      case 'onscene':
        if (signals.loaded) {
          this.state = 'enroute-hospital';
          this.t = 0;
          this.events.push({ type: 'enroute-hospital', npc: this.npc });
        }
        break;
      case 'enroute-hospital':
        if (signals.arrivedHospital) {
          this.state = 'at-hospital';
          this.t = 0;
          this.events.push({ type: 'at-hospital', npc: this.npc });
        }
        break;
      case 'at-hospital':
        if (signals.recovered) {
          this.state = 'returning';
          this.t = 0;
          this.events.push({ type: 'recovered', npc: this.npc });
        }
        break;
      case 'returning':
        if (signals.returned) {
          this.state = 'done';
          this.events.push({ type: 'done', npc: this.npc });
        }
        break;
      default:
        break;
    }
    return this.events;
  }
  /** End the rescue now (graceful — caller recovers the NPC). */
  finish(reason = 'done') {
    this.reason = reason;
    this.state = reason === 'done' ? 'done' : 'failed';
    this.events.push({ type: this.state, reason, npc: this.npc });
    return this.events;
  }
  reset() {
    this.state = 'idle';
    this.t = 0;
    this.npc = null;
    this.scene = null;
    this.hospital = null;
    this.responder = 'ai';
    this.reason = null;
    this.events = [];
  }
}

// ---------------------------------------------------------------------------
// Ambulance mesh — procedural van, buildCarMeshes-shaped result.
// Local forward is +z (nose south), like the traffic + drivable cars.
// mats: { bodyMat (white for the ambulance), glassMat, darkMat } —
// passed by vehicles.js; missing mats fall back to local ones.
// ---------------------------------------------------------------------------
export function buildAmbulanceMeshes(THREE, mats = {}) {
  const group = new THREE.Group();
  group.name = 'Ambulance';
  const bodyMat = mats.bodyMat || new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.35, metalness: 0.4 });
  const glassMat = mats.glassMat || new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.05, metalness: 0.9 });
  const darkMat = mats.darkMat || new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.5 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.45 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.6 });
  const lightMats = { head: [], tail: [] };
  const redLensMats = [];
  const blueLensMats = [];
  function box(mat, x, y, z, sx, sy, sz, rx = 0, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    m.castShadow = true;
    group.add(m);
    return m;
  }
  // --- Van body: tall rear box + cab, proper van proportions (5.4 m long)
  box(bodyMat, 0, 0.75, 0, 2.0, 0.75, 5.4); // lower body / chassis skirt
  box(bodyMat, 0, 1.55, -0.45, 1.95, 1.35, 4.3); // tall rear box (z -2.6..1.7)
  box(bodyMat, 0, 1.15, 2.15, 1.9, 0.85, 1.1); // cab (z 1.6..2.7)
  box(bodyMat, 0, 0.95, 2.55, 1.85, 0.45, 0.35); // bonnet / nose
  // --- Glass: sloped windshield + cab side windows + rear-box windows
  box(glassMat, 0, 1.45, 1.72, 1.7, 0.62, 0.06, -0.28); // windshield, sloped
  box(glassMat, -0.99, 1.45, 2.15, 0.04, 0.5, 0.7); // cab window L
  box(glassMat, 0.99, 1.45, 2.15, 0.04, 0.5, 0.7); // cab window R
  box(glassMat, -0.99, 1.75, -0.45, 0.04, 0.55, 1.6); // box window L
  box(glassMat, 0.99, 1.75, -0.45, 0.04, 0.55, 1.6); // box window R
  box(glassMat, 0, 1.75, -2.62, 1.2, 0.55, 0.04); // rear window
  // --- Red stripe along both sides (emergency livery, no logos)
  box(stripeMat, -1.0, 1.05, -0.45, 0.03, 0.22, 4.3);
  box(stripeMat, 1.0, 1.05, -0.45, 0.03, 0.22, 4.3);
  box(stripeMat, 0, 1.05, -2.62, 1.95, 0.22, 0.03);
  // --- Red cross markings: both sides + rear + roof (boxes, no texture/logo)
  function redCross(x, y, z, ry, size = 0.7) {
    const v = box(redMat, x, y, z, size * 0.28, size, 0.03, 0, ry);
    const h = box(redMat, x, y, z, size, size * 0.28, 0.03, 0, ry);
    return [v, h];
  }
  redCross(-1.0, 1.75, -0.45, -Math.PI / 2);
  redCross(1.0, 1.75, -0.45, Math.PI / 2);
  redCross(0, 1.75, -2.64, Math.PI, 0.8);
  // Roof cross (flat, reads from above / the 2D map view).
  const roofV = box(redMat, 0, 2.24, -0.45, 0.28, 0.03, 1.0);
  const roofH = box(redMat, 0, 2.24, -0.45, 1.0, 0.03, 0.28);
  void roofV; void roofH;
  // --- Roof light bar: dark base + 4 lenses (red/blue/red/blue)
  box(bumperMat, 0, 2.18, 1.55, 1.6, 0.12, 0.42);
  const lensCols = [0xff2020, 0x2060ff, 0xff2020, 0x2060ff];
  for (let i = 0; i < 4; i++) {
    const isRed = i % 2 === 0;
    const lm = new THREE.MeshStandardMaterial({
      color: isRed ? 0x7a0d0d : 0x0d1a7a,
      emissive: lensCols[i], emissiveIntensity: 0.4, roughness: 0.3,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.36), lm);
    lens.position.set(-0.6 + i * 0.4, 2.28, 1.55);
    group.add(lens);
    (isRed ? redLensMats : blueLensMats).push(lm);
  }
  // --- Headlights (pale) + taillights (red) — wired to lightMats so
  // setHeadlights() in vehicles.js drives them like every other car.
  for (const sx of [-0.7, 0.7]) {
    const hm = new THREE.MeshBasicMaterial({ color: 0x555548 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.06), hm);
    head.position.set(sx, 0.72, 2.74);
    group.add(head);
    lightMats.head.push(hm);
    const tm = new THREE.MeshBasicMaterial({ color: 0x4a0d0d });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.06), tm);
    tail.position.set(sx, 1.35, -2.72);
    group.add(tail);
    lightMats.tail.push(tm);
  }
  // --- Bumpers, grille, mirrors, rear doors seam
  box(bumperMat, 0, 0.42, 2.72, 1.95, 0.22, 0.1);
  box(bumperMat, 0, 0.42, -2.72, 1.95, 0.22, 0.1);
  box(darkMat, 0, 0.72, 2.74, 0.9, 0.12, 0.04); // grille
  box(darkMat, -1.02, 1.5, 2.1, 0.08, 0.18, 0.3); // mirror L
  box(darkMat, 1.02, 1.5, 2.1, 0.08, 0.18, 0.3); // mirror R
  box(darkMat, 0, 1.55, -2.64, 0.04, 1.3, 0.02); // rear door seam
  // --- Wheels: r 0.38 at x ±0.95, z ±1.7, on pivots (spin + steer)
  const wheelPivots = [];
  const frontPivots = [];
  const wheels = [];
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  for (const [wx, wz, front] of [[-0.95, 1.7, true], [0.95, 1.7, true], [-0.95, -1.7, false], [0.95, -1.7, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.38, wz);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12), tyreMat);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    pivot.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    pivot.add(rim);
    group.add(pivot);
    wheelPivots.push(pivot);
    wheels.push(pivot);
    if (front) frontPivots.push(pivot);
  }
  // --- Steering wheel (driver side, -0.55) so the cab reads as driven
  const steerMount = new THREE.Group();
  steerMount.position.set(-0.55, 1.35, 1.95);
  steerMount.rotation.x = -0.45;
  const steerSpin = new THREE.Group();
  steerMount.add(steerSpin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 18), darkMat);
  steerSpin.add(rim);
  group.add(steerMount);
  group.userData.lightMats = lightMats;
  group.userData.wheelPivots = wheelPivots;
  group.userData.emergencyMats = { red: redLensMats, blue: blueLensMats };
  group.userData.steerWheelSpin = steerSpin;
  // ROUND 13 (W13 FIX): a real headlight beam — beam: null crashed
  // createVehicle's setHeadlights(false) (beam.intensity on null) and
  // aborted the whole module, so the game never reached play.
  const beam = new THREE.SpotLight(0xfff2c0, 0, 32, 0.55, 0.4, 1.2);
  beam.position.set(0, 0.9, 2.7);
  beam.target.position.set(0, 0, 14.7);
  group.add(beam);
  group.add(beam.target);
  return {
    group, wheels, frontPivots, wheelRadius: 0.38,
    beam, leanGroup: null, rider: null,
    mainRotor: null, tailRotor: null, beaconMat: null, crankGroup: null,
    glbMissing: [],
    lightMats, emergencyMats: { red: redLensMats, blue: blueLensMats },
    steerWheelSpin: steerSpin,
  };
}

/** Standalone ambulance Group (AI ambulance + bay parking): no vehicle physics. */
export function buildAmbulanceGroup(THREE, opts = {}) {
  const built = buildAmbulanceMeshes(THREE, opts.mats || {});
  const { group, wheels } = built;
  let emergencyOn = false;
  let flashT = 0;
  function setEmergency(on) {
    emergencyOn = !!on;
    if (!emergencyOn) {
      for (const m of built.emergencyMats.red) m.emissiveIntensity = 0.4;
      for (const m of built.emergencyMats.blue) m.emissiveIntensity = 0.4;
    }
  }
  function updateFlash(dt) {
    if (!emergencyOn) return;
    flashT += dt || 0;
    const redOn = Math.floor(flashT * 4) % 2 === 0; // ~4 Hz alternate
    for (const m of built.emergencyMats.red) m.emissiveIntensity = redOn ? 2.2 : 0.15;
    for (const m of built.emergencyMats.blue) m.emissiveIntensity = redOn ? 0.15 : 2.2;
  }
  function spinWheels(dist) {
    const a = dist / 0.38;
    for (const p of wheels) p.rotation.x += a;
  }
  return {
    ...built, setEmergency, updateFlash, spinWheels,
    get emergencyOn() { return emergencyOn; },
  };
}

// ---------------------------------------------------------------------------
// Paramedic — procedural figure in recognisable uniform colours:
// white shirt + red-cross chest badge, navy trousers, white cap.
// Legs/arms are pivots so the walk swing reads.
// ---------------------------------------------------------------------------
export function buildParamedic(THREE) {
  const group = new THREE.Group();
  group.name = 'Paramedic';
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x1a2a55, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.85 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd21f26, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.8 });
  function box(mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  // Legs (pivots at the hip, y 0.85) + shoes.
  function leg(x) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.85, 0);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16), navy);
    l.position.set(0, -0.42, 0);
    l.castShadow = true;
    pivot.add(l);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.3), dark);
    shoe.position.set(0, -0.82, 0.05);
    pivot.add(shoe);
    group.add(pivot);
    return pivot;
  }
  // Arms (pivots at the shoulder, y 1.42).
  function arm(x) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.42, 0);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.62, 0.13), white);
    a.position.set(0, -0.31, 0);
    a.castShadow = true;
    pivot.add(a);
    group.add(pivot);
    return pivot;
  }
  const legL = leg(-0.11), legR = leg(0.11);
  const armL = arm(-0.28), armR = arm(0.28);
  box(white, 0, 1.15, 0, 0.46, 0.6, 0.24); // torso
  box(navy, 0, 0.88, 0, 0.47, 0.08, 0.25); // belt
  // Red-cross chest badge (front of the torso).
  box(red, 0, 1.28, 0.13, 0.05, 0.14, 0.02);
  box(red, 0, 1.28, 0.13, 0.14, 0.05, 0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skin);
  head.position.set(0, 1.62, 0);
  head.castShadow = true;
  group.add(head);
  // White cap + red cross on the cap.
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 10), white);
  cap.position.set(0, 1.74, 0);
  group.add(cap);
  box(red, 0, 1.78, 0.14, 0.03, 0.07, 0.02);
  box(red, 0, 1.78, 0.14, 0.07, 0.03, 0.02);
  return { group, legL, legR, armL, armR, head };
}

// Stretcher: orange mattress + steel rails + legs. Rolls with the patient.
function buildStretcher(THREE) {
  const group = new THREE.Group();
  group.name = 'Stretcher';
  const steel = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xe86a1a, roughness: 0.7 });
  function box(mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    group.add(m);
    return m;
  }
  box(orange, 0, 0.82, 0, 0.6, 0.1, 1.9); // mattress
  box(steel, -0.32, 0.74, 0, 0.05, 0.05, 2.0); // rail L
  box(steel, 0.32, 0.74, 0, 0.05, 0.05, 2.0); // rail R
  for (const [lx, lz] of [[-0.3, 0.8], [0.3, 0.8], [-0.3, -0.8], [0.3, -0.8]]) {
    box(steel, lx, 0.4, lz, 0.05, 0.75, 0.05); // legs
  }
  return group;
}

// ---------------------------------------------------------------------------
// Lying pose — EXACTLY the sleeper pose from city-people.js:
// q = RotY(180 deg) * RotX(-90 deg): head axis (+Y) -> +Z, face (+Z) up.
// The group origin is at the FEET, so the body lies head-first along +Z.
// ---------------------------------------------------------------------------
function lyingQuaternion(THREE) {
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  return qy.multiply(qx);
}
function npcPos(npc) {
  if (!npc) return null;
  const p = (npc.group && npc.group.position) || npc.position || npc.pos || null;
  if (p && typeof p.x === 'number' && typeof p.z === 'number') return p;
  if (typeof npc.x === 'number' && typeof npc.z === 'number') return npc;
  return null;
}

// ---------------------------------------------------------------------------
// createRescueSystem(ctx, opts)
// ctx: { THREE, group, addSign?, makeBlobShadow? }
// opts: { hospitals?, npcs? (array or getter), onEvent?, onSiren? }
// Returns { update, machine, ambulances, paramedics, getState,
//   setSirenCallback, setEventCallback, setHospitals, triggerAccident,
//   getHudPrompt, stats, counts }.
// The coordinator calls update(dt, env) AFTER world.update() every frame,
// env = { npcs, trafficCars, playerVehicle }.
// ---------------------------------------------------------------------------
export function createRescueSystem(ctx, opts = {}) {
  const THREE = ctx.THREE;
  const group = ctx.group;
  if (opts.hospitals) setHospitals(opts.hospitals);

  const machine = new RescueStateMachine(opts.timeouts || {});
  const stats = {
    triggered: 0, completed: 0, failed: 0, skippedCap: 0,
    selfRecovered: 0, playerResponses: 0, teleportedReturn: 0,
  };
  let sirenCallback = typeof opts.onSiren === 'function' ? opts.onSiren : null;
  let eventCallback = typeof opts.onEvent === 'function' ? opts.onEvent : null;
  let sirenOn = false;
  function setSiren(on) {
    if (on === sirenOn) return;
    sirenOn = !!on;
    try { if (sirenCallback) sirenCallback(sirenOn); } catch (e) { /* sound never breaks the game */ }
  }
  function emit(ev) {
    try { if (eventCallback) eventCallback(ev); } catch (e) { /* toast never breaks the game */ }
  }

  // --- Vehicles + crew ----------------------------------------------------
  const aiAmb = buildAmbulanceGroup(THREE, {});
  aiAmb.group.position.set(AMBULANCE_BAY_AI.x, 0, AMBULANCE_BAY_AI.z);
  aiAmb.group.rotation.y = -Math.PI / 2; // nose west, toward the avenue
  group.add(aiAmb.group);
  const playerAmb = buildAmbulanceGroup(THREE, {});
  playerAmb.group.position.set(AMBULANCE_BAY.x, 0, AMBULANCE_BAY.z);
  playerAmb.group.rotation.y = -Math.PI / 2;
  group.add(playerAmb.group);
  if (typeof ctx.addSign === 'function') {
    try { ctx.addSign('AMBULANCE BAY', '#ff4040', 108, 3.1, 14, 0, 2.6); } catch (e) {}
  }

  // Paramedics wait at the hospital door (visible hospital staff).
  const medics = [buildParamedic(THREE), buildParamedic(THREE)];
  const medicHome = [{ x: 92, z: 8.5 }, { x: 96, z: 8.5 }];
  const medicState = medics.map((m, i) => ({
    ...m, x: medicHome[i].x, z: medicHome[i].z, phase: i * 1.7,
    target: null, arrived: true,
  }));
  for (let i = 0; i < medics.length; i++) {
    medicState[i].group.position.set(medicHome[i].x, 0, medicHome[i].z);
    medicState[i].group.rotation.y = Math.PI; // face north, toward the avenue
    group.add(medicState[i].group);
  }
  const stretcher = buildStretcher(THREE);
  stretcher.position.set(AMBULANCE_BAY_AI.x - 2, 0, AMBULANCE_BAY_AI.z + 1);
  stretcher.visible = false;
  group.add(stretcher);

  // --- Ambulance driving state (AI only; the player drives via vehicles.js)
  const aiDrive = {
    x: AMBULANCE_BAY_AI.x, z: AMBULANCE_BAY_AI.z, rotY: -Math.PI / 2,
    route: [], routeIdx: 0, speed: 0, returning: false,
  };
  function aiSetRoute(to) {
    aiDrive.route = buildRoadRoute({ x: aiDrive.x, z: aiDrive.z }, to);
    aiDrive.routeIdx = 0;
  }
  function aiDriveStep(dt, arriveDist, cruise = AI_CRUISE) {
    if (aiDrive.routeIdx >= aiDrive.route.length) return true;
    const wp = aiDrive.route[aiDrive.routeIdx];
    const dx = wp.x - aiDrive.x, dz = wp.z - aiDrive.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.5) { aiDrive.routeIdx++; return aiDrive.routeIdx >= aiDrive.route.length; }
    const targetRot = Math.atan2(dx, dz);
    let dr = targetRot - aiDrive.rotY;
    while (dr > Math.PI) dr -= Math.PI * 2;
    while (dr < -Math.PI) dr += Math.PI * 2;
    aiDrive.rotY += Math.max(-2.2 * dt, Math.min(2.2 * dt, dr));
    const slow = d < 12 ? AI_SLOW : cruise;
    aiDrive.speed = Math.min(slow, aiDrive.speed + 6 * dt);
    const step = aiDrive.speed * dt;
    aiDrive.x += Math.sin(aiDrive.rotY) * step;
    aiDrive.z += Math.cos(aiDrive.rotY) * step;
    aiAmb.group.position.set(aiDrive.x, 0, aiDrive.z);
    aiAmb.group.rotation.y = aiDrive.rotY;
    aiAmb.spinWheels(step);
    const last = aiDrive.route[aiDrive.route.length - 1];
    return Math.hypot(last.x - aiDrive.x, last.z - aiDrive.z) < arriveDist;
  }
  function aiTeleportToBay() {
    aiDrive.x = AMBULANCE_BAY_AI.x;
    aiDrive.z = AMBULANCE_BAY_AI.z;
    aiDrive.rotY = -Math.PI / 2;
    aiDrive.route = [];
    aiDrive.routeIdx = 0;
    aiDrive.speed = 0;
    aiAmb.group.position.set(aiDrive.x, 0, aiDrive.z);
    aiAmb.group.rotation.y = aiDrive.rotY;
    stats.teleportedReturn++;
  }

  // --- Injured NPC handling ----------------------------------------------
  const injured = []; // NPC records currently lying injured (not loaded)
  let loadedNpc = null; // NPC currently inside an ambulance
  let elapsed = 0;

  function applyLyingPose(npc, x, z) {
    if (!npc || !npc.group) return;
    try {
      npc.group.quaternion.copy(lyingQuaternion(THREE));
      npc.group.position.set(x, LYING_Y, z);
    } catch (e) { /* one bad pose never breaks the frame */ }
  }
  function injureNpc(npc, atPos) {
    if (!npc || isNpcInjured(npc)) return false;
    const p = npcPos(npc) || atPos;
    const x = atPos ? atPos.x : p.x;
    const z = atPos ? atPos.z : p.z;
    try {
      npc._rescueSaved = {
        mode: npc.mode, speed: npc.speed, _baseSpeed: npc._baseSpeed,
        pos: npc.pos, dir: npc.dir,
        quat: npc.group ? [npc.group.quaternion.x, npc.group.quaternion.y,
          npc.group.quaternion.z, npc.group.quaternion.w] : null,
        rotY: npc.group ? npc.group.rotation.y : 0,
        y: npc.group ? npc.group.position.y : 0,
      };
    } catch (e) { npc._rescueSaved = { mode: npc.mode || 'walk', speed: 0 }; }
    npc._rescueState = 'injured';
    npc._rescueT = 0;
    npc._rescueScene = { x, z };
    npc.mode = 'injured';
    npc.speed = 0;
    npc._baseSpeed = 0;
    // Stop any walk clip from stepping the body: the clip player only
    // drives walk/idle for mode 'walk', and the rescue re-asserts the
    // lying pose every frame after world.update() (see update()).
    try { if (npc._clipPlayer && typeof npc._clipPlayer.play === 'function' && npc._clipPlayer.hasClip && npc._clipPlayer.hasClip('idle')) npc._clipPlayer.play('idle'); } catch (e) {}
    applyLyingPose(npc, x, z);
    injured.push(npc);
    return true;
  }
  function recoverNpc(npc, atPos) {
    if (!npc) return;
    const saved = npc._rescueSaved || {};
    const idx = injured.indexOf(npc);
    if (idx !== -1) injured.splice(idx, 1);
    if (loadedNpc === npc) loadedNpc = null;
    npc._rescueState = 'recovered';
    npc._rescueRecoveredAt = elapsed;
    try {
      if (npc.group) {
        if (saved.quat) npc.group.quaternion.set(saved.quat[0], saved.quat[1], saved.quat[2], saved.quat[3]);
        else npc.group.quaternion.identity();
        const px = atPos ? atPos.x : (npc._rescueScene ? npc._rescueScene.x : npc.group.position.x);
        const pz = atPos ? atPos.z : (npc._rescueScene ? npc._rescueScene.z : npc.group.position.z);
        npc.group.position.set(px, 0, pz);
        npc.group.visible = true;
      }
      npc.mode = saved.mode || 'walk';
      npc.speed = 0; // resumes walking next frame via its own _baseSpeed
      npc._baseSpeed = typeof saved._baseSpeed === 'number' ? saved._baseSpeed : 1;
      if (typeof saved.pos === 'number') npc.pos = saved.pos;
      if (typeof saved.dir === 'number') npc.dir = saved.dir;
    } catch (e) { /* recovery of the record never throws */ }
    // The NPC walks away healed; the 'recovered' flag lets missions know
    // it is fine again. Clear it after a while so the record stays clean.
    setTimeout(() => { try { if (npc._rescueState === 'recovered') npc._rescueState = null; } catch (e) {} }, 30000);
  }

  // --- Loading choreography state ----------------------------------------
  const load = {
    phase: 'idle', // idle | medics-walk | stretcher-to-npc | to-ambulance | slide-in | done
    t: 0,
    stretcherAt: null, // {x,z} where the stretcher currently is
  };
  function resetLoad() {
    load.phase = 'idle';
    load.t = 0;
    load.stretcherAt = null;
    stretcher.visible = false;
  }
  function moveMedic(ms, tx, tz, dt) {
    const dx = tx - ms.x, dz = tz - ms.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) return true;
    const step = Math.min(d, PARAMEDIC_SPEED * dt);
    ms.x += (dx / d) * step;
    ms.z += (dz / d) * step;
    ms.phase += dt * 6;
    ms.group.position.set(ms.x, 0, ms.z);
    ms.group.rotation.y = Math.atan2(dx, dz);
    const swing = Math.sin(ms.phase) * 0.5;
    ms.legL.rotation.x = swing;
    ms.legR.rotation.x = -swing;
    ms.armL.rotation.x = -swing * 0.7;
    ms.armR.rotation.x = swing * 0.7;
    return false;
  }
  function ambulanceRearPos(ambPos, ambRotY) {
    // 3.2 m behind the ambulance (local -z).
    return {
      x: ambPos.x - Math.sin(ambRotY) * 3.2,
      z: ambPos.z - Math.cos(ambRotY) * 3.2,
    };
  }

  // --- Rescue start --------------------------------------------------------
  // Paramedics RIDE in the AI ambulance (they are hidden while aboard and
  // step out at the scene). Walking from the hospital door would take
  // minutes for a far scene and always hit the on-scene timeout.
  function medicsAboard() {
    for (const ms of medicState) {
      ms.group.visible = false;
      ms.x = aiDrive.x;
      ms.z = aiDrive.z;
    }
  }
  function medicsStepOut() {
    const rear = ambulanceRearPos({ x: aiDrive.x, z: aiDrive.z }, aiDrive.rotY);
    for (let i = 0; i < medicState.length; i++) {
      const ms = medicState[i];
      ms.group.visible = true;
      ms.x = rear.x + (i === 0 ? -0.8 : 0.8);
      ms.z = rear.z;
      ms.group.position.set(ms.x, 0, ms.z);
      ms.legL.rotation.x = 0; ms.legR.rotation.x = 0;
      ms.armL.rotation.x = 0; ms.armR.rotation.x = 0;
    }
  }
  function medicsHome() {
    for (let i = 0; i < medicState.length; i++) {
      const ms = medicState[i];
      ms.group.visible = true;
      ms.x = medicHome[i].x;
      ms.z = medicHome[i].z;
      ms.group.position.set(ms.x, 0, ms.z);
      ms.group.rotation.y = Math.PI;
      ms.legL.rotation.x = 0; ms.legR.rotation.x = 0;
      ms.armL.rotation.x = 0; ms.armR.rotation.x = 0;
    }
  }
  function triggerAccident(npc, atPos, byVehicle) {
    if (!npc || isNpcInjured(npc)) return null;
    stats.triggered++;
    const p = npcPos(npc) || atPos;
    const scene = { x: atPos ? atPos.x : p.x, z: atPos ? atPos.z : p.z };
    injureNpc(npc, scene);
    emit({ type: 'accident', npc, toast: RESCUE_LABELS.accident.en, toastUr: RESCUE_LABELS.accident.ur });
    if (machine.active) {
      stats.skippedCap++;
      return { started: false, reason: 'cap-busy', npc, scene };
    }
    const hospital = nearestHospital(scene.x, scene.z);
    if (machine.start(npc, scene, hospital)) {
      aiSetRoute(scene);
      aiDrive._leg = 'scene';
      aiAmb.setEmergency(true);
      setSiren(true);
      medicsAboard();
      return { started: true, npc, scene, hospital };
    }
    return { started: false, reason: 'machine-busy', npc, scene };
  }

  // --- Per-frame update ----------------------------------------------------
  function update(dt, env = {}) {
    if (!dt || dt <= 0) return;
    if (dt > 0.05) dt = 0.05; // clamp a hitch so nothing jumps
    elapsed += dt;
    const npcs = env.npcs || (typeof opts.npcs === 'function' ? opts.npcs() : (opts.npcs || []));
    const trafficCars = env.trafficCars || [];
    const playerVehicle = env.playerVehicle || null;

    // 1. Accident scan — player vehicle + traffic cars vs live NPCs.
    // Bounded: one accident per frame max; NPCs already injured are skipped.
    try {
      const vehicles = [];
      if (playerVehicle && playerVehicle.pos) {
        vehicles.push({ pos: playerVehicle.pos, speedKmh: playerVehicle.speedKmh || 0, kind: 'player' });
      }
      for (const c of trafficCars) {
        if (!c) continue;
        const sp = typeof c.speed === 'number' ? c.speed * 3.6 : 0;
        vehicles.push({ pos: { x: c.x, z: c.z }, speedKmh: sp, kind: 'traffic' });
      }
      for (const v of vehicles) {
        if (v.speedKmh <= HIT_MIN_SPEED_KMH) continue;
        for (const n of npcs) {
          if (!n || !n.group || isNpcInjured(n)) continue;
          if (n.mode === 'sleep' || n.mode === 'sit' || n.mode === 'shopkeep') continue; // indoors / seated — not on the road
          const p = npcPos(n);
          if (!p) continue;
          if (checkVehicleNpcHit(v.pos, v.speedKmh, p)) {
            triggerAccident(n, { x: p.x, z: p.z }, v.kind);
            break; // one accident per frame
          }
        }
        if (injured.length && machine.active) break;
      }
    } catch (e) { /* accident scan never breaks the frame */ }

    // 2. Re-assert the lying pose for every injured NPC not yet loaded.
    // world.update() runs BEFORE this (coordinator order), and its walk
    // branch would otherwise drag a 'walk'-mode NPC back onto its route.
    try {
      const breathe = Math.sin(elapsed * (Math.PI * 2) / 4) * 0.008; // ~4 s breath, like the sleeper
      for (const n of [...injured]) {
        if (loadedNpc === n) continue;
        const s = n._rescueScene || npcPos(n);
        if (!s || !n.group) continue;
        applyLyingPose(n, s.x, s.z);
        n.group.position.y = LYING_Y + breathe;
      }
    } catch (e) {}

    // 3. Self-recovery: an injured NPC with no rescue for 30 s gets up.
    try {
      for (const n of [...injured]) {
        if (machine.active && machine.npc === n) continue;
        n._rescueT = (n._rescueT || 0) + dt;
        if (n._rescueT >= SELF_RECOVER_SECONDS) {
          recoverNpc(n, null);
          stats.selfRecovered++;
          emit({ type: 'self-recovered', npc: n, toast: RESCUE_LABELS.selfRecovered.en, toastUr: RESCUE_LABELS.selfRecovered.ur });
        }
      }
    } catch (e) {}

    // 4. Player response: driving the ambulance to the scene takes over.
    let signals = { arrivedScene: false, loaded: false, arrivedHospital: false, recovered: false, returned: false, playerTookOver: false };
    try {
      if (machine.active && machine.state === 'enroute-scene' && machine.responder !== 'player'
        && playerVehicle && playerVehicle.model === 'ambulance' && playerVehicle.pos && machine.scene) {
        const d = Math.hypot(playerVehicle.pos.x - machine.scene.x, playerVehicle.pos.z - machine.scene.z);
        if (d < SCENE_ARRIVE_DIST) {
          signals.playerTookOver = true;
          stats.playerResponses++;
          emit({ type: 'player-took-over', npc: machine.npc, toast: RESCUE_LABELS.loading.en, toastUr: RESCUE_LABELS.loading.ur });
        }
      }
    } catch (e) {}

    // 5. Drive the AI ambulance / run the loading choreography by state.
    try {
      const st = machine.state;
      if (st === 'enroute-scene') {
        // The AI ambulance ALWAYS drives to the scene — it carries the
        // paramedics. A player takeover only changes which ambulance
        // TRANSPORTS the patient (see runLoading), never the medics' ride.
        medicsAboard();
        // Yield to traffic ahead (never drive through a traffic car).
        let blocked = false;
        for (const c of trafficCars) {
          if (!c) continue;
          const dx = c.x - aiDrive.x, dz = c.z - aiDrive.z;
          const ahead = dx * Math.sin(aiDrive.rotY) + dz * Math.cos(aiDrive.rotY);
          const lat = Math.abs(dx * Math.cos(aiDrive.rotY) - dz * Math.sin(aiDrive.rotY));
          if (ahead > 0 && ahead < 6 && lat < 2.5) { blocked = true; break; }
        }
        if (!blocked) {
          const arrived = aiDriveStep(dt, 4);
          if (arrived) signals.arrivedScene = true;
        }
        aiAmb.updateFlash(dt);
      } else if (st === 'onscene') {
        aiAmb.updateFlash(dt);
        // The player can still take over the transport mid-loading by
        // driving the ambulance to the scene.
        if (machine.responder === 'ai' && playerVehicle
          && playerVehicle.model === 'ambulance' && playerVehicle.pos && machine.scene) {
          const d = Math.hypot(playerVehicle.pos.x - machine.scene.x, playerVehicle.pos.z - machine.scene.z);
          if (d < SCENE_ARRIVE_DIST) {
            machine.responder = 'player';
            stats.playerResponses++;
            emit({ type: 'player-took-over', npc: machine.npc, toast: RESCUE_LABELS.loading.en, toastUr: RESCUE_LABELS.loading.ur });
          }
        }
        signals.loaded = runLoading(dt, playerVehicle);
      } else if (st === 'enroute-hospital') {
        aiAmb.updateFlash(dt);
        if (machine.responder === 'ai') {
          const hosp = machine.hospital;
          const stop = { x: hosp.doorPos.x, z: hosp.doorPos.z - 4 }; // 4 m north of the door
          if (aiDrive.route.length === 0 || aiDrive._leg !== 'hospital') {
            aiSetRoute(stop);
            aiDrive._leg = 'hospital';
          }
          if (aiDriveStep(dt, 3)) signals.arrivedHospital = true;
        } else if (playerVehicle && playerVehicle.model === 'ambulance' && playerVehicle.pos) {
          const hosp = machine.hospital;
          const d = Math.hypot(playerVehicle.pos.x - hosp.doorPos.x, playerVehicle.pos.z - hosp.doorPos.z);
          if (d < HOSPITAL_ARRIVE_DIST) signals.arrivedHospital = true;
          // The AI ambulance (medics aboard, patient in the player's
          // ambulance) returns to the bay on its own.
          if (aiDrive.route.length) aiDriveStep(dt, 2, 8);
          playerAmb.updateFlash(dt);
        }
      } else if (st === 'at-hospital') {
        aiAmb.updateFlash(dt);
        // 3 s at the door, then the patient walks out healed.
        machine._recoverT = (machine._recoverT || 0) + dt;
        if (machine._recoverT >= 3) {
          const hosp = machine.hospital;
          const npc = machine.npc;
          machine._recoverT = 0;
          if (npc) {
            recoverNpc(npc, { x: hosp.doorPos.x, z: hosp.doorPos.z + 2 });
            stats.completed++;
            emit({ type: 'recovered', npc, toast: RESCUE_LABELS.recovered.en, toastUr: RESCUE_LABELS.recovered.ur });
          }
          signals.recovered = true;
          aiAmb.setEmergency(false);
          setSiren(false);
          // Paramedics ride back aboard the AI ambulance.
          medicsAboard();
        }
      } else if (st === 'returning') {
        medicsAboard();
        if (aiDrive.route.length === 0 || aiDrive._leg !== 'return') {
          aiSetRoute({ x: AMBULANCE_BAY_AI.x, z: AMBULANCE_BAY_AI.z });
          aiDrive._leg = 'return';
        }
        if (aiDriveStep(dt, 2, 8)) signals.returned = true;
      }
    } catch (e) { /* driving / loading never breaks the frame */ }

    // 6. State machine tick + event handling.
    try {
      const events = machine.update(dt, signals);
      for (const ev of events) {
        if (ev.type === 'failed') {
          stats.failed++;
          const npc = ev.npc;
          aiAmb.setEmergency(false);
          setSiren(false);
          resetLoad();
          // Graceful end: a loaded patient is left at the hospital door
          // recovered; anyone still at the scene recovers on the spot.
          if (npc) {
            if (loadedNpc === npc && machine.hospital) {
              recoverNpc(npc, { x: machine.hospital.doorPos.x, z: machine.hospital.doorPos.z + 2 });
              stats.completed++;
            } else {
              recoverNpc(npc, null);
              stats.selfRecovered++;
            }
          }
          emit({ type: 'failed', npc, toast: RESCUE_LABELS.timeout.en, toastUr: RESCUE_LABELS.timeout.ur });
          aiTeleportToBay();
          medicsHome();
          machine.reset();
        } else if (ev.type === 'done') {
          resetLoad();
          medicsHome();
          machine.reset();
        } else if (ev.type === 'onscene') {
          medicsStepOut();
          load.phase = 'medics-walk';
          load.t = 0;
          emit({ type: 'onscene', npc: ev.npc, toast: RESCUE_LABELS.loading.en, toastUr: RESCUE_LABELS.loading.ur });
        } else if (ev.type === 'enroute-hospital') {
          resetLoad();
          aiDrive._leg = null;
          // Patient in the player's ambulance: the AI ambulance (medics
          // aboard) heads back to the bay on its own.
          if (machine.responder === 'player') {
            aiSetRoute({ x: AMBULANCE_BAY_AI.x, z: AMBULANCE_BAY_AI.z });
            aiDrive._leg = 'return-standby';
          }
          emit({ type: 'to-hospital', npc: ev.npc, toast: RESCUE_LABELS.toHospital.en, toastUr: RESCUE_LABELS.toHospital.ur });
        } else if (ev.type === 'player-took-over') {
          // Transport switches to the player's ambulance. The AI
          // ambulance keeps driving to the scene — it carries the
          // paramedics, who load the patient into YOUR ambulance.
          load.phase = 'medics-walk';
          load.t = 0;
        }
      }
    } catch (e) {}
  }

  // Loading choreography — returns true once the patient is inside.
  function runLoading(dt, playerVehicle) {
    const npc = machine.npc;
    if (!npc) return true;
    const usePlayer = machine.responder === 'player' && playerVehicle && playerVehicle.pos;
    const ambPos = usePlayer
      ? { x: playerVehicle.pos.x, z: playerVehicle.pos.z }
      : { x: aiDrive.x, z: aiDrive.z };
    const ambRotY = usePlayer
      ? (playerVehicle.vehicle ? playerVehicle.vehicle.group.rotation.y : aiDrive.rotY)
      : aiDrive.rotY;
    const scene = machine.scene;
    load.t += dt;
    if (load.phase === 'medics-walk' || load.phase === 'idle') {
      load.phase = 'medics-walk';
      let allHere = true;
      for (let i = 0; i < medicState.length; i++) {
        const ms = medicState[i];
        const tx = scene.x + (i === 0 ? -1 : 1);
        const tz = scene.z + 1;
        if (!moveMedic(ms, tx, tz, dt)) allHere = false;
      }
      if (allHere || load.t > 20) {
        load.phase = 'stretcher-to-npc';
        load.t = 0;
        stretcher.visible = true;
        stretcher.position.set(scene.x, 0, scene.z + 2);
        load.stretcherAt = { x: scene.x, z: scene.z + 2 };
      }
      return false;
    }
    if (load.phase === 'stretcher-to-npc') {
      // Roll the stretcher to the patient, then lay them on it.
      const s = load.stretcherAt;
      const dx = scene.x - s.x, dz = scene.z - s.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.2) {
        const step = Math.min(d, 1.2 * dt);
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        stretcher.position.set(s.x, 0, s.z);
        stretcher.rotation.y = Math.atan2(dx, dz);
        return false;
      }
      if (npc.group) {
        npc.group.position.set(s.x, 0.82, s.z); // lying ON the stretcher
        npc.group.quaternion.copy(lyingQuaternion(THREE));
      }
      load.phase = 'to-ambulance';
      load.t = 0;
      return false;
    }
    if (load.phase === 'to-ambulance') {
      const rear = ambulanceRearPos(ambPos, ambRotY);
      const s = load.stretcherAt;
      const dx = rear.x - s.x, dz = rear.z - s.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, 1.2 * dt);
      if (d > 0.3) {
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        stretcher.position.set(s.x, 0, s.z);
        stretcher.rotation.y = Math.atan2(dx, dz);
        if (npc.group) npc.group.position.set(s.x, 0.82, s.z);
        // Paramedics walk alongside the stretcher.
        for (let i = 0; i < medicState.length; i++) {
          moveMedic(medicState[i], s.x + (i === 0 ? -0.9 : 0.9), s.z, dt);
        }
        return false;
      }
      load.phase = 'slide-in';
      load.t = 0;
      return false;
    }
    if (load.phase === 'slide-in') {
      // ~2 s: stretcher + patient slide into the ambulance rear.
      const k = Math.min(1, load.t / 2);
      const rear = ambulanceRearPos(ambPos, ambRotY);
      const sx = rear.x + Math.sin(ambRotY) * (1 - k) * 1.5;
      const sz = rear.z + Math.cos(ambRotY) * (1 - k) * 1.5;
      stretcher.position.set(sx, 0, sz);
      if (npc.group) npc.group.position.set(sx, 0.82, sz);
      if (k >= 1) {
        stretcher.visible = false;
        if (npc.group) npc.group.visible = false; // inside the ambulance now
        loadedNpc = npc;
        const idx = injured.indexOf(npc);
        if (idx !== -1) injured.splice(idx, 1);
        load.phase = 'done';
        return true;
      }
      return false;
    }
    return load.phase === 'done';
  }

  function getHudPrompt() {
    const st = machine.state;
    if (!machine.active) {
      if (injured.length) return RESCUE_LABELS.playerRespond;
      return null;
    }
    if (st === 'enroute-scene' || st === 'dispatched') return RESCUE_LABELS.playerRespond;
    if (st === 'onscene') return RESCUE_LABELS.loading;
    if (st === 'enroute-hospital') return RESCUE_LABELS.toHospital;
    if (st === 'at-hospital') return RESCUE_LABELS.recovered;
    return null;
  }

  function getState() {
    return {
      state: machine.state,
      active: machine.active,
      responder: machine.responder,
      injured: injured.length,
      loaded: !!loadedNpc,
      aiAmbulance: { x: aiDrive.x, z: aiDrive.z, rotY: aiDrive.rotY },
      stats: { ...stats },
      hospitals: getHospitals().map((h) => ({ id: h.id, name: h.name, x: h.pos.x, z: h.pos.z })),
    };
  }

  const counts = {
    ambulances: 2, paramedics: 2, stretchers: 1,
    aiWheels: aiAmb.wheels.length, playerWheels: playerAmb.wheels.length,
    redLenses: aiAmb.emergencyMats.red.length, blueLenses: aiAmb.emergencyMats.blue.length,
  };

  return {
    update,
    machine,
    aiAmbulance: aiAmb,
    playerAmbulance: playerAmb,
    paramedics: medicState,
    stretcher,
    counts,
    stats,
    getState,
    getHudPrompt,
    triggerAccident,
    setSirenCallback(fn) { sirenCallback = typeof fn === 'function' ? fn : null; },
    setEventCallback(fn) { eventCallback = typeof fn === 'function' ? fn : null; },
    setHospitals,
    getHospitals,
    getInjuredNpcs: () => [...injured],
    isEmergencyOn: () => sirenOn,
  };
}
