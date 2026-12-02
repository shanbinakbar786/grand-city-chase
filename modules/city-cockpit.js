/**
 * Grand City Chase — IN-CAB COCKPIT (Worker W44, Round 13)
 * =========================================================
 * ETS2 point (5): the R13 first-person camera (W8, modules/city-camera.js)
 * puts the eye at the driver seat, but the cab itself is EMPTY — no
 * dashboard, and the exterior side mirrors sit outside the first-person
 * frame. This module builds a CAMERA-ATTACHED cockpit that rides with
 * the first-person camera (it is a child of the camera, so it never
 * needs per-frame positioning):
 *
 *   - dashboard panel across the bottom of the frame, with a live
 *     speedometer (canvas texture: dial + digital km/h + BUS/CAR label,
 *     redrawn only when the integer km/h changes);
 *   - left + right side mirrors at the frame edges. HONEST LIMIT: the
 *     mirrors carry a PAINTED reflection (canvas: sky + road + lane
 *     lines + a following-car silhouette), NOT a live render-target
 *     feed — a second render pass per mirror would cost a full scene
 *     re-render on a phone. They read as mirrors at a glance and frame
 *     the road exactly where ETS2 puts its mirrors;
 *   - fallback steering wheel (torus + spokes), HIDDEN by default: the
 *     real 3D wheel in vehicles.js already shows from the driver seat
 *     once the W44-4 seat fix lands. The fallback shows ONLY when the
 *     driven model has no wheel node (GLB-swapped vehicles — Vinish
 *     GLBs ship no steering node), via setWheelVisible(true). It spins
 *     from the model's own wheel angle (setSteerAngle(radians)), so it
 *     never disagrees with the real wheel.
 *
 * All materials are MeshBasicMaterial, toneMapped false, depthTest true
 * — the cockpit reads in any light (day/night/rain) and never z-fights
 * the world (it sits 0.5-0.65 m in front of the camera, inside the
 * 0.1 m near plane... i.e. well beyond it). It occupies the bottom
 * ~25% of the frame + the two side edges; the road ahead stays clear.
 * No lights, no per-frame allocation, no scene dependency: it takes
 * THREE only, so the harness can build it headless.
 *
 * Wiring is SPEC W44-3 in r13-w44-notes.md (index.html: import +
 * scene.add(camera) + FP-branch show/hide + per-frame setSpeed /
 * setSteerAngle). No existing file is edited by this module.
 *
 *   export function buildCockpit(THREE) -> {
 *     group, setVisible(v), setKind('bus'|'car'),
 *     setSpeed(kmh), setSteerAngle(rad), setWheelVisible(v) }
 */
export function buildCockpit(THREE) {
  const group = new THREE.Group();
  group.name = 'ets2-cockpit';
  group.visible = false;

  const darkMat = new THREE.MeshBasicMaterial({ color: 0x14161a, toneMapped: false });
  const darkMat2 = new THREE.MeshBasicMaterial({ color: 0x23262c, toneMapped: false });
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x0c0d10, toneMapped: false });
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x050506, toneMapped: false });

  /* ---- dashboard panel (bottom of frame) --------------------------- */
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.30, 0.05), darkMat);
  dash.position.set(0, -0.40, -0.62);
  dash.rotation.x = 0.12; // top edge tilts slightly toward the driver
  group.add(dash);
  const dashTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.10), darkMat2);
  dashTop.position.set(0, -0.255, -0.60);
  dashTop.rotation.x = 0.12;
  group.add(dashTop);

  /* ---- speedometer (canvas texture on the dash) --------------------- */
  const speedoCanvas = document.createElement('canvas');
  speedoCanvas.width = 256; speedoCanvas.height = 128;
  const speedoTex = new THREE.CanvasTexture(speedoCanvas);
  speedoTex.colorSpace = THREE.SRGBColorSpace;
  const speedo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.17),
    new THREE.MeshBasicMaterial({ map: speedoTex, transparent: true, toneMapped: false }),
  );
  // NOTE: the dash tilts 0.12 rad, so its front face at the speedo's
  // height is at z -0.587, not -0.595 — the speedo sits at -0.575,
  // 12 mm proud of the face, or it would be swallowed by the box.
  speedo.position.set(0.30, -0.335, -0.575);
  speedo.rotation.x = 0.12;
  group.add(speedo);
  let lastKmh = -1, kind = 'bus';
  function drawSpeedo(kmh) {
    const g = speedoCanvas.getContext('2d');
    const redline = kind === 'bus' ? 80 : 200;
    const maxKmh = kind === 'bus' ? 120 : 240;
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#101216';
    g.fillRect(0, 0, 256, 128);
    // Dial arc.
    g.strokeStyle = '#3a3f47'; g.lineWidth = 8;
    g.beginPath(); g.arc(128, 92, 52, Math.PI, 0); g.stroke();
    g.strokeStyle = '#ff2020'; g.lineWidth = 8;
    const redA = Math.PI + (Math.PI * redline) / maxKmh;
    g.beginPath(); g.arc(128, 92, 52, redA, Math.PI * 2); g.stroke();
    // Needle.
    const a = Math.PI + (Math.PI * Math.min(kmh, maxKmh)) / maxKmh;
    g.strokeStyle = '#ffd27a'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(128, 92);
    g.lineTo(128 + Math.cos(a) * 46, 92 + Math.sin(a) * 46); g.stroke();
    // Digital speed + label.
    g.fillStyle = '#f2f2ee'; g.font = 'bold 44px sans-serif';
    g.textAlign = 'center';
    g.fillText(String(Math.round(kmh)), 128, 78);
    g.fillStyle = '#9fb3c8'; g.font = '16px sans-serif';
    g.fillText('km/h  •  ' + (kind === 'bus' ? 'BUS' : 'CAR'), 128, 112);
    speedoTex.needsUpdate = true;
  }
  drawSpeedo(0);

  /* ---- side mirrors (painted reflection, NOT a live feed) ---------- */
  // The canvas paints what a mirror shows from the driver seat: blue
  // sky on top, grey road below, white lane lines converging, and the
  // silhouette of a car following behind. Static — a live mirror
  // would need a second full scene render per mirror (phone-killer).
  function mirrorTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 96;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 40);
    sky.addColorStop(0, '#7ec3f2'); sky.addColorStop(1, '#a8c8e8');
    g.fillStyle = sky; g.fillRect(0, 0, 128, 40);
    g.fillStyle = '#3a3d42'; g.fillRect(0, 40, 128, 56);
    g.fillStyle = '#e8e8e8';
    g.fillRect(60, 44, 4, 48); // centre line, receding
    g.fillRect(14, 44, 3, 48); g.fillRect(111, 44, 3, 48); // edge lines
    // Following car silhouette (dark, low in the mirror).
    g.fillStyle = '#1a1d22';
    g.fillRect(44, 58, 40, 22);
    g.fillStyle = '#2a4a6a';
    g.fillRect(48, 62, 32, 10); // its windshield
    g.fillStyle = '#ffd21f';
    g.fillRect(46, 78, 6, 4); g.fillRect(76, 78, 6, 4); // its headlights
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const mirrorTex = mirrorTexture();
  function addMirror(side) { // side: -1 left, +1 right
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.13, 0.015), frameMat);
    frame.position.set(side * 0.46, -0.06, -0.60);
    group.add(frame);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.10),
      new THREE.MeshBasicMaterial({ map: mirrorTex, toneMapped: false }),
    );
    glass.position.set(side * 0.46, -0.06, -0.59);
    group.add(glass);
    return glass;
  }
  addMirror(-1);
  addMirror(1);

  /* ---- fallback steering wheel (hidden unless the model has none) -- */
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-0.20, -0.31, -0.55);
  wheelGroup.rotation.x = -0.45; // tilted toward the driver, like the column
  const wheelSpin = new THREE.Group();
  wheelGroup.add(wheelSpin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 18), rimMat);
  wheelSpin.add(rim);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.15, 0.02), rimMat);
    const a = (i / 3) * Math.PI * 2;
    spoke.position.set(Math.sin(a) * 0.07, -Math.cos(a) * 0.07, 0);
    spoke.rotation.z = a;
    wheelSpin.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), rimMat);
  hub.rotation.x = Math.PI / 2;
  wheelSpin.add(hub);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), rimMat);
  column.rotation.x = 1.1;
  column.position.set(0, -0.09, -0.09);
  wheelGroup.add(column);
  wheelGroup.visible = false;
  group.add(wheelGroup);

  return {
    group,
    setVisible(v) { group.visible = !!v; },
    setKind(k) {
      kind = (k === 'car') ? 'car' : 'bus';
      lastKmh = 0; // force a redraw with the new redline
      drawSpeedo(0);
    },
    setSpeed(kmh) {
      const k = Math.max(0, Math.round(kmh || 0));
      if (k === lastKmh) return; // no redraw, no texture upload
      lastKmh = k;
      drawSpeedo(k);
    },
    setSteerAngle(rad) { wheelSpin.rotation.z = rad || 0; },
    setWheelVisible(v) { wheelGroup.visible = !!v; },
    // Harness/debug: what the speedo last showed.
    get speedKmhShown() { return lastKmh; },
    get wheelVisible() { return wheelGroup.visible; },
  };
}
