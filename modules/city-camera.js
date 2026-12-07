// city-camera.js — ROUND 13 (W8): photo mode + first-person camera.
// Pure camera math + screenshot helper for Grand City Chase. No game state
// is owned here: index.html wires the rig into animate() / input handlers
// and passes the live objects (camera, player/car/plane focus) each frame.
// First-person on foot uses the orbit angles (camYaw/camPitch) as mouse-look
// — movement is already camYaw-relative, so view and movement agree.
// In a vehicle the view follows the vehicle heading (player is already
// hidden by enterVehicle/enterPlane). The 2D top-down block in animate()
// runs AFTER any first-person override, so 2D still wins when active.
import * as THREE from 'three';

const _v = new THREE.Vector3();
const _fwd = new THREE.Vector3();

export function createCameraRig() {
  const rig = {
    // First-person state. Persisted across 2D/3D switches; only APPLIED
    // while viewMode is '3d' (index.html checks that before calling).
    firstPerson: false,
    // Photo-mode free camera. yaw/pitch/dist are the rig's OWN orbit state
    // — the gameplay camYaw/camPitch are never touched, so exiting photo
    // mode returns the chase camera exactly where it was.
    photo: {
      active: false,
      target: new THREE.Vector3(),
      yaw: 0,
      pitch: 0.35,
      dist: 8,
    },

    toggleFirstPerson() {
      rig.firstPerson = !rig.firstPerson;
      return rig.firstPerson;
    },
    setFirstPerson(v) {
      rig.firstPerson = !!v;
      return rig.firstPerson;
    },
    isFirstPerson() { return rig.firstPerson; },
    isPhotoMode() { return rig.photo.active; },

    // ---- First person ----
    // focus: { pos: THREE.Vector3 (feet/vehicle origin), yaw (rad, heading),
    //   eye (m above pos), fwd (m forward offset), freeLook (bool): on foot
    //   the view follows camYaw/camPitch (mouse-look); in a vehicle it
    //   follows the heading. camYaw/camPitch passed through for free-look. }
    applyFirstPerson(camera, focus) {
      const eye = focus.eye !== undefined ? focus.eye : 1.62;
      const fwdOff = focus.fwd !== undefined ? focus.fwd : 0;
      let yaw = focus.yaw || 0;
      let elev = 0;
      if (focus.freeLook) {
        // Chase-camera convention: camera sits at +sin(camYaw)/+cos(camYaw)
        // behind the player, so the view forward is the NEGATIVE of that.
        yaw = Math.PI + (focus.camYaw || 0);
        // Drag down raises camPitch (chase camera climbs) = look down.
        elev = (0.35 - (focus.camPitch !== undefined ? focus.camPitch : 0.25)) * 1.2;
        elev = THREE.MathUtils.clamp(elev, -0.9, 0.9);
      } else {
        elev = (0.35 - (focus.camPitch !== undefined ? focus.camPitch : 0.25)) * 0.6;
        elev = THREE.MathUtils.clamp(elev, -0.5, 0.5);
      }
      _fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
      camera.position.set(
        focus.pos.x + _fwd.x * fwdOff,
        focus.pos.y + eye,
        focus.pos.z + _fwd.z * fwdOff
      );
      const look = _v.set(
        camera.position.x + _fwd.x * Math.cos(elev) * 10,
        camera.position.y + Math.sin(elev) * 10,
        camera.position.z + _fwd.z * Math.cos(elev) * 10
      );
      camera.lookAt(look);
      return true;
    },

    // ---- Photo mode ----
    // Capture the free camera from the CURRENT chase camera + its target.
    enterPhoto(camera, target) {
      const p = rig.photo;
      p.target.copy(target);
      _v.copy(camera.position).sub(target);
      p.dist = THREE.MathUtils.clamp(_v.length(), 2, 40);
      p.yaw = Math.atan2(_v.x, _v.z);
      p.pitch = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(_v.y / p.dist, -1, 1)), 0.02, 1.45);
      p.active = true;
      return true;
    },
    exitPhoto() {
      rig.photo.active = false;
      return false;
    },
    // Drag orbit: dx/dy in px (same 0.005 scale as the gameplay drag).
    orbitPhoto(dx, dy, sensitivity) {
      const s = sensitivity || 1;
      const p = rig.photo;
      p.yaw -= dx * 0.005 * s;
      p.pitch = THREE.MathUtils.clamp(p.pitch + dy * 0.004 * s, 0.02, 1.45);
    },
    // Zoom: factor < 1 zooms in (wheel up / pinch out), > 1 zooms out.
    zoomPhoto(factor) {
      const p = rig.photo;
      p.dist = THREE.MathUtils.clamp(p.dist * factor, 2, 40);
    },
    // Per-frame: WASD/arrows pan the target (Shift = fast), then place
    // the camera on the orbit sphere around it. keys is the index.html
    // keys{} map (KeyW/KeyA/KeyS/KeyD + arrows).
    // opts.groundHeight (fn) — ROUND 33 (W05): keep the free camera
    // out of mountains. Without it the camera could sit inside
    // Grand Peak / Margalla (target.y is ~1.6 m on flat ground,
    // terrain there is 28-36 m).
    applyPhotoCamera(camera, dt, keys, opts) {
      const p = rig.photo;
      if (!p.active) return false;
      const k = keys || {};
      const speed = (k['ShiftLeft'] || k['ShiftRight']) ? 18 : 8;
      let mx = 0, mz = 0;
      if (k['KeyW'] || k['ArrowUp']) mz += 1;
      if (k['KeyS'] || k['ArrowDown']) mz -= 1;
      if (k['KeyD'] || k['ArrowRight']) mx += 1;
      if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
      if (mx || mz) {
        // Forward = away from the camera, on the ground plane.
        const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
        const fx = -sy, fz = -cy; // horizontal forward
        const rx = -fz, rz = fx; // horizontal right
        const len = Math.hypot(mx, mz);
        p.target.x += ((fx * mz + rx * mx) / len) * speed * dt;
        p.target.z += ((fz * mz + rz * mx) / len) * speed * dt;
      }
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      camera.position.set(
        p.target.x + Math.sin(p.yaw) * cp * p.dist,
        p.target.y + sp * p.dist,
        p.target.z + Math.cos(p.yaw) * cp * p.dist
      );
      // ROUND 33 (W05): ground clamp for the free camera.
      const _gh = opts && typeof opts.groundHeight === 'function' ? opts.groundHeight : null;
      if (_gh) {
        const _minY = _gh(camera.position.x, camera.position.z) + 0.5;
        if (camera.position.y < _minY) camera.position.y = _minY;
        const _minTy = _gh(p.target.x, p.target.z) + 0.4;
        if (p.target.y < _minTy) p.target.y = _minTy;
      }
      camera.lookAt(p.target);
      return true;
    },

    // ---- Screenshot ----
    // Renders synchronously then reads the canvas IN THE SAME TASK, so it
    // works without preserveDrawingBuffer. Downloads via an <a download>
    // anchor (no new deps; works in the APK WebView too). Returns the
    // data URL ('' on failure) so callers/tests can assert on it.
    takeScreenshot(renderer, scene, camera, filename) {
      try {
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        if (!url || url === 'data:,') return '';
        const name = filename || ('grand-city-chase-photo-' + Date.now() + '.png');
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return url;
      } catch (e) {
        return '';
      }
    },
  };
  return rig;
}

// ---- ROUND 33 (W05 — camera collision, conservative) ----
// Pull the chase camera toward its target until it is out of every
// building AABB and above the terrain. Colliders are 2D AABBs with no
// height (city-buildings.js), so every AABB is treated as full-height
// — conservative, and only applied while the chase camera is low
// (y < 8 m: walk/drive heights are 2.3-6.3 m; the fly camera is higher
// and unaffected). Never closer than ~1.2 m to the target (inside a
// house the target itself is inside a collider — the camera just comes
// close instead of clipping through the wall). Pure: no THREE needed,
// so the headless check can exercise it directly.
export function pullCameraIn(camPos, target, colliders, groundHeight) {
  if (!camPos || !target) return false;
  let moved = false;
  const groundAt = (x, z) => (typeof groundHeight === 'function' ? groundHeight(x, z) : 0);
  // 1. Ground: never below terrain + 0.5 m.
  if (typeof groundHeight === 'function') {
    const minY = groundAt(camPos.x, camPos.z) + 0.5;
    if (camPos.y < minY) { camPos.y = minY; moved = true; }
  }
  // 2. Buildings.
  if (Array.isArray(colliders) && colliders.length && camPos.y < 8) {
    const inside = (x, z) => {
      for (const c of colliders) {
        if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) return true;
      }
      return false;
    };
    if (inside(camPos.x, camPos.z)) {
      const dx = camPos.x - target.x, dy = camPos.y - target.y, dz = camPos.z - target.z;
      let best = 0.18; // fallback: ~1.2 m behind the target at 6.8 m back
      for (let i = 16; i >= 1; i--) {
        const t = i / 16;
        if (!inside(target.x + dx * t, target.z + dz * t)) { best = t; break; }
      }
      camPos.x = target.x + dx * best;
      camPos.y = target.y + dy * best;
      camPos.z = target.z + dz * best;
      moved = true;
      if (typeof groundHeight === 'function') {
        const minY = groundAt(camPos.x, camPos.z) + 0.5;
        if (camPos.y < minY) camPos.y = minY;
      }
    }
  }
  return moved;
}

// ---- ROUND 33 (W05 — per-model vehicle camera) ----
// The drive chase camera used one fixed back distance (6.8 m) for every
// vehicle; a bus is 12.14 m long (vehicles.js) and a semi ~14.4 m
// (city-pkvehicles.js), so the camera sat at/inside the rear of long
// vehicles. back = half-length + ~4 m clearance from the vehicle origin
// (centre); fpFwd puts the first-person eye at the driver seat instead
// of the vehicle centre. The plane already had its own camBack/camHeight
// (city-plane.js) and is untouched.
const _VCAM_DEFAULT = { back: 6.8, height: 2.7, fpEye: 1.25, fpFwd: 0.3 };
export const VEHICLE_CAM = {
  // Bikes / scooters (~2 m long).
  bike: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  bicycle: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  bike70: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  bike125: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  superbike: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  bike125Black: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  bike125Red: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  sportBlack: { back: 5.0, height: 2.4, fpEye: 1.45, fpFwd: 0.35 },
  scooterBlue: { back: 5.0, height: 2.4, fpEye: 1.35, fpFwd: 0.3 },
  scooterRed: { back: 5.0, height: 2.4, fpEye: 1.35, fpFwd: 0.3 },
  eBikeRed: { back: 5.0, height: 2.4, fpEye: 1.35, fpFwd: 0.3 },
  eBikeBlack: { back: 5.0, height: 2.4, fpEye: 1.35, fpFwd: 0.3 },
  eBikeEnduroBlue: { back: 5.0, height: 2.4, fpEye: 1.35, fpFwd: 0.3 },
  // Buses (12.14 m / 11.14 m / 8.0 m).
  bus: { back: 10.1, height: 3.2, fpEye: 1.6, fpFwd: 3.9 },
  busAC: { back: 10.1, height: 3.2, fpEye: 1.6, fpFwd: 3.9 },
  busNonAC: { back: 10.1, height: 3.2, fpEye: 1.6, fpFwd: 3.9 },
  busDD: { back: 9.6, height: 3.4, fpEye: 1.9, fpFwd: 3.9 },
  schoolBus: { back: 8.0, height: 3.0, fpEye: 1.6, fpFwd: 2.6 },
  // Semis (~14.4 m) + tractor cab.
  semiContainer: { back: 11.2, height: 3.2, fpEye: 2.2, fpFwd: 5.5 },
  semiTanker: { back: 11.2, height: 3.2, fpEye: 2.2, fpFwd: 5.5 },
  semiCurtain: { back: 11.2, height: 3.2, fpEye: 2.2, fpFwd: 5.5 },
  semiDryVan: { back: 11.2, height: 3.2, fpEye: 2.2, fpFwd: 5.5 },
  tractorCab: { back: 6.8, height: 3.0, fpEye: 2.2, fpFwd: 1.2 },
  // Trucks / work vehicles (~7-9 m).
  craneTruck: { back: 8.5, height: 3.0, fpEye: 2.0, fpFwd: 3.2 },
  firetruck: { back: 7.9, height: 3.0, fpEye: 2.0, fpFwd: 2.8 },
  garbagetruck: { back: 7.9, height: 3.0, fpEye: 2.0, fpFwd: 2.8 },
  truck: { back: 7.5, height: 2.9, fpEye: 1.9, fpFwd: 2.4 },
  cargoTruck: { back: 7.5, height: 2.9, fpEye: 1.9, fpFwd: 2.4 },
  dumper: { back: 7.5, height: 2.9, fpEye: 1.9, fpFwd: 2.4 },
  tanker: { back: 7.5, height: 2.9, fpEye: 1.9, fpFwd: 2.4 },
  pickup: { back: 6.8, height: 2.7, fpEye: 1.5, fpFwd: 1.0 },
  ambulance: { back: 7.0, height: 2.8, fpEye: 1.5, fpFwd: 1.0 },
  // Helicopters (rotor span; FP eye at the cockpit, not car height).
  helicopter: { back: 8.0, height: 3.0, fpEye: 1.8, fpFwd: 1.2 },
  heliWhite: { back: 8.0, height: 3.0, fpEye: 1.8, fpFwd: 1.2 },
  heliRed: { back: 8.0, height: 3.0, fpEye: 1.8, fpFwd: 1.2 },
  heliAirAmb: { back: 8.0, height: 3.0, fpEye: 1.8, fpFwd: 1.2 },
  rickshaw: { back: 5.5, height: 2.5, fpEye: 1.3, fpFwd: 0.5 },
};
export function vehicleCam(model) {
  return { ..._VCAM_DEFAULT, ...(VEHICLE_CAM[model] || {}) };
}

// ---- ROUND 33 (W05 — FOV by aspect) ----
// The vertical FOV was a fixed 62° at every aspect. On a landscape
// phone (~844x390, aspect 2.16) that is ~104° horizontal — strong edge
// stretch and a small player. Cap the horizontal FOV at ~90° on
// ultra-wide screens by narrowing the vertical FOV; 16:9 and squarer
// windows keep exactly 62°.
export function fovForAspect(aspect) {
  if (typeof aspect !== 'number' || !isFinite(aspect) || aspect <= 0) return 62;
  if (aspect <= 1.9) return 62;
  return Math.max(50, THREE.MathUtils.radToDeg(2 * Math.atan(1 / aspect)));
}
