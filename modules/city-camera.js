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
    applyPhotoCamera(camera, dt, keys) {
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
