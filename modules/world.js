/**
 * Grand City Chase — WORLD MODULE (Worker 1: The City)
 * =====================================================
 * Builds the full city of Grand City: 5 districts on ONE connected map.
 * Premium low-poly night city — neon signs (pink / blue) + gold-lit windows,
 * wet-road look, same theme as Test 1 (index.html).
 *
 * PUBLIC API
 * ----------
 *   import { createWorld } from './modules/world.js';
 *
 *   const world = createWorld(scene, opts);
 *   // opts (all optional):
 *   //   startTimeOfDay       number 0..1, default 0.90 (night, matches Test 1)
 *   //   cycleDurationSeconds number, default 1620 (~27 min: day ~17 min, night ~10 min)
 *   //   weather              'clear' | 'rain', default 'clear'
 *   //   autoWeather          boolean, default true (random occasional night rain)
 *   //   shadowMapSize        number, default 2048
 *
 *   world.group            THREE.Group — everything in the city (added to scene)
 *   world.districts        { downtown, bazaar, beach, mall, village }
 *                            each { name, center: THREE.Vector3, radius, unlocked: bool }
 *                            Downtown starts unlocked; the rest unlock with missions
 *                            (set e.g. world.districts.bazaar.unlocked = true, or use
 *                            world.unlockDistrict('bazaar')).
 *   world.update(dt)             advance day/night cycle, rain, water, neon (call every frame)
 *   world.setTimeOfDay(t)        t in [0, 1): 0.00 midnight, 0.25 sunrise, 0.50 noon,
 *                                0.75 sunset, 1.00 midnight. Applies immediately.
 *   world.getTimeOfDay()         current t in [0, 1)
 *   world.setWeather(w)          'clear' | 'rain' (also pauses auto-weather for 2 min)
 *   world.getWeather()           'clear' | 'rain'
 *   world.getDarkness()          0 = full day, 1 = full night (for exposure)
 *   world.unlockDistrict(name)   mark a district unlocked (returns true/false)
 *   world.getSpawnPoint(name)    THREE.Vector3 spawn for a district ('downtown' default)
 *   world.getStreetBounds()      { minX, maxX, minZ, maxZ, roadHalfWidth }
 *
 * RULES FOLLOWED (v1 plan):
 *   - No multiplayer, no stock market, no sign-in, no copied content
 *     (all names / signs are original — no GTA names, logos or characters).
 *   - No killing / blood content in this module (scenery only).
 *   - Landscape 16:9 friendly, 30–60 FPS target: ONE shadow-casting light only,
 *     shared geometries / materials, canvas textures only, no external files.
 *   - Pixel ratio is capped at 2 by the renderer (see index.html); this module
 *     creates no renderer of its own.
 */
import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

// Playable bounds (whole connected map). Roads run to the map edge.
const BOUNDS = { minX: -195, maxX: 195, minZ: -195, maxZ: 195, roadHalfWidth: 5 };

// Daylight occupies t in [0.22, 0.85] of the cycle (~63% ≈ 17 min of 27 min);
// the rest (~37% ≈ 10 min) is night. Sunset / sunrise transitions are the
// slow lerps between the keyframes below — never a hard cut.
const DAY_START = 0.22;
const DAY_END = 0.85;
const DEFAULT_CYCLE_SECONDS = 1620; // 27 min total: day ~17 min, night ~10 min

// Sky / light keyframes. `t` is time of day in [0, 1].
// sky: scene background + fog colour. sun: colour of the single directional
// (sun by day, moon by night) light. hemi: hemisphere light intensity.
// lamps: 0 = lamps off (day), 1 = lamps fully on (night). windows: building
// emissive (gold window) intensity.
const SKY_KEYS = [
  { t: 0.00, sky: 0x0a0c22, sun: 0x9fb4ff, sunI: 0.65, hemi: 0.55, lamps: 1.0, windows: 1.20 },
  { t: 0.20, sky: 0x0c0e26, sun: 0x9fb4ff, sunI: 0.60, hemi: 0.52, lamps: 1.0, windows: 1.20 },
  { t: 0.24, sky: 0x2a1a3a, sun: 0xff9a5c, sunI: 0.50, hemi: 0.40, lamps: 0.7, windows: 0.80 },
  { t: 0.30, sky: 0x7fb2e5, sun: 0xffd9a0, sunI: 1.30, hemi: 0.75, lamps: 0.15, windows: 0.25 },
  { t: 0.50, sky: 0x7ec3f2, sun: 0xfff2d0, sunI: 1.85, hemi: 1.0, lamps: 0.0, windows: 0.10 },
  { t: 0.70, sky: 0xa8c8e8, sun: 0xffe0a0, sunI: 1.45, hemi: 0.85, lamps: 0.10, windows: 0.20 },
  { t: 0.78, sky: 0xff9a3c, sun: 0xff7a30, sunI: 0.90, hemi: 0.50, lamps: 0.45, windows: 0.45 },
  { t: 0.83, sky: 0x3a1e4a, sun: 0xff5c6e, sunI: 0.50, hemi: 0.40, lamps: 0.85, windows: 0.80 },
  { t: 0.88, sky: 0x0d0d24, sun: 0x9fb4ff, sunI: 0.65, hemi: 0.55, lamps: 1.0, windows: 1.20 },
  { t: 1.00, sky: 0x0a0c22, sun: 0x9fb4ff, sunI: 0.65, hemi: 0.55, lamps: 1.0, windows: 1.20 },
];

/* ------------------------------------------------------------------ */
/* Canvas texture helpers (procedural only — NO external files)        */
/* ------------------------------------------------------------------ */

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Building facade: dark base + grid of windows. Gold-lit most, a few
// neon pink / blue, the rest dark. One texture is shared by many buildings.
function facadeTexture(base, litRatio) {
  return canvasTexture(128, 256, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    const cols = 6, rows = 14, ww = 14, hh = 10, gx = 8, gy = 8;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = gx + col * (ww + 5), y = gy + r * (hh + 6);
        const roll = Math.random();
        if (roll < litRatio) {
          g.fillStyle = ['#ffd27a', '#ffca66', '#ffe9a8'][Math.floor(Math.random() * 3)];
        } else if (roll < litRatio + 0.08) {
          g.fillStyle = Math.random() < 0.5 ? '#00e5ff' : '#ff2d95';
        } else {
          g.fillStyle = '#04050a';
        }
        g.fillRect(x, y, ww, hh);
      }
    }
  });
}

// Neon sign text (glowing outline + white core), transparent background.
function signTexture(text, color) {
  return canvasTexture(256, 96, (g) => {
    g.clearRect(0, 0, 256, 96);
    g.font = 'bold 52px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 30;
    g.strokeStyle = color; g.lineWidth = 5;
    g.strokeText(text, 128, 50);
    g.shadowBlur = 10;
    g.fillStyle = '#ffffff';
    g.fillText(text, 128, 50);
  });
}

// Road surface: dark asphalt, dashed gold centre line, pale edge lines.
// Repeated along the road length so one texture serves every road.
function roadTexture() {
  const t = canvasTexture(128, 256, (g) => {
    g.fillStyle = '#12121c'; g.fillRect(0, 0, 128, 256);
    // faint asphalt noise
    for (let i = 0; i < 260; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.25)';
      g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
    }
    // edge lines
    g.fillStyle = '#555566';
    g.fillRect(4, 0, 3, 256); g.fillRect(121, 0, 3, 256);
    // dashed centre line
    g.fillStyle = '#9a7b24';
    g.fillRect(62, 10, 4, 90); g.fillRect(62, 150, 4, 90);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Striped awning for bazaar stalls / shops.
function awningTexture(colorA, colorB) {
  return canvasTexture(128, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? colorA : colorB;
      g.fillRect(i * 16, 0, 16, 64);
    }
  });
}

// Gentle waves for the beach water.
function waterTexture() {
  const t = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#0b3d66'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(140,220,255,0.55)'; g.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const y = 12 + i * 18;
      g.beginPath();
      for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x * 0.12 + i) * 4);
      g.stroke();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 3);
  return t;
}

// Single vertical rain streak, used as the Points sprite.
function rainStreakTexture() {
  return canvasTexture(16, 64, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(180,220,255,0)');
    grad.addColorStop(0.5, 'rgba(180,220,255,0.9)');
    grad.addColorStop(1, 'rgba(180,220,255,0)');
    g.fillStyle = grad;
    g.fillRect(6, 0, 4, 64);
  });
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function lerpKeyframes(t, keys) {
  // Find the bracketing keyframes and lerp every numeric / colour field.
  let a = keys[keys.length - 1], b = keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const span = (b.t - a.t) || 1;
  const f = THREE.MathUtils.clamp((t - a.t) / span, 0, 1);
  const sky = new THREE.Color(a.sky).lerp(new THREE.Color(b.sky), f);
  const sun = new THREE.Color(a.sun).lerp(new THREE.Color(b.sun), f);
  return {
    sky,
    sun,
    sunI: THREE.MathUtils.lerp(a.sunI, b.sunI, f),
    hemi: THREE.MathUtils.lerp(a.hemi, b.hemi, f),
    lamps: THREE.MathUtils.lerp(a.lamps, b.lamps, f),
    windows: THREE.MathUtils.lerp(a.windows, b.windows, f),
  };
}

/* ------------------------------------------------------------------ */
/* createWorld                                                         */
/* ------------------------------------------------------------------ */

export function createWorld(scene, opts = {}) {
  const cycleSeconds = opts.cycleDurationSeconds || DEFAULT_CYCLE_SECONDS;
  const autoWeather = opts.autoWeather !== false;
  let timeOfDay = THREE.MathUtils.clamp(
    opts.startTimeOfDay !== undefined ? opts.startTimeOfDay : 0.90, 0, 1);
  let weather = opts.weather === 'rain' ? 'rain' : 'clear';
  let rainTarget = weather === 'rain' ? 1 : 0; // 0..1 rain strength (lerped)
  let rainAmount = rainTarget;
  let manualWeatherHold = 0; // seconds during which auto-weather stays off
  let autoRainTimer = rand(45, 120); // seconds until the next auto-weather roll
  let autoRainLeft = 0; // seconds of auto rain remaining

  const group = new THREE.Group();
  group.name = 'GrandCity';
  scene.add(group);

  /* ---------- Sky, fog, lights (ONE shadow light only) ---------- */
  scene.background = new THREE.Color(0x05060f);
  if (scene.fog && scene.fog.isFogExp2) {
    scene.fog.color.set(0x05060f);
    scene.fog.density = 0.007;
  } else {
    scene.fog = new THREE.FogExp2(0x05060f, 0.007);
  }

  const hemi = new THREE.HemisphereLight(0x3a4a7a, 0x140a18, 0.25);
  group.add(hemi);

  // THE single shadow-casting light. Sun by day, moon by night — same light,
  // colour / intensity / position lerped by the day/night cycle.
  const sunMoon = new THREE.DirectionalLight(0x8fa8ff, 0.35);
  sunMoon.castShadow = true;
  sunMoon.shadow.mapSize.set(opts.shadowMapSize || 2048, opts.shadowMapSize || 2048);
  sunMoon.shadow.camera.left = -120; sunMoon.shadow.camera.right = 120;
  sunMoon.shadow.camera.top = 120; sunMoon.shadow.camera.bottom = -120;
  sunMoon.shadow.camera.near = 1; sunMoon.shadow.camera.far = 320;
  sunMoon.shadow.bias = -0.002;
  group.add(sunMoon);
  group.add(sunMoon.target);

  // A few small accent lights (NO shadows) for the neon mood, as in Test 1.
  const accentLights = [];
  function accentLight(color, x, y, z, intensity, distance) {
    const p = new THREE.PointLight(color, intensity, distance, 2);
    p.position.set(x, y, z);
    p.userData.base = intensity; // night-time base; scaled by lamp level
    group.add(p);
    accentLights.push(p);
    return p;
  }
  accentLight(0xff2d95, -7, 5, -18, 34, 38);   // downtown pink
  accentLight(0x00e5ff, 7, 5, 22, 34, 38);     // downtown cyan
  accentLight(0xffd27a, -125, 6, 0, 26, 34);   // bazaar warm gold
  accentLight(0x00e5ff, 130, 6, -14, 26, 36);  // mall cyan

  /* ---------- DAY VIEW: sun + moon discs, drifting clouds ---------- */
  // Sprites always face the camera, so the sun / moon read clearly in the
  // sky from any angle. Opacity follows the day/night cycle.
  function glowTexture(inner, outer) {
    return canvasTexture(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, inner);
      grad.addColorStop(0.55, outer);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    });
  }
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,250,210,1)', 'rgba(255,210,90,0.55)'),
    transparent: true, opacity: 1, depthWrite: false, fog: false,
  }));
  sunSprite.scale.set(55, 55, 1);
  group.add(sunSprite);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(235,240,255,1)', 'rgba(160,180,255,0.45)'),
    transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
  moonSprite.scale.set(34, 34, 1);
  group.add(moonSprite);

  // Low-poly clouds: white flattened puffs drifting slowly across the sky.
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.85, fog: false,
  });
  const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
  const clouds = [];
  function addCloud(x, y, z, s) {
    const cloud = new THREE.Group();
    const puffs = [[0, 0, 0, 6], [5, -0.6, 1, 4.2], [-5, -0.5, -0.5, 4.5], [1.5, 1, -1, 3.6]];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(pr, pr * 0.45, pr * 0.8);
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(s);
    cloud.userData.drift = rand(0.8, 1.8); // m/s across the sky
    group.add(cloud);
    clouds.push(cloud);
  }
  for (let i = 0; i < 10; i++) {
    addCloud(rand(-200, 200), rand(55, 95), rand(-200, 200), rand(0.8, 1.6));
  }

  /* ---------- Shared materials / geometries ---------- */
  // DAY VIEW: two lighter facades so buildings read as coloured buildings
  // in daylight (GTA-5 day), not just dark night towers.
  const facadeMats = ['#0b0b16', '#101024', '#14101c', '#46506e', '#6e5646'].map((base, i) => {
    // ONE texture instance shared as both map and emissiveMap, so the
    // gold-lit windows in the emissive map line up with the facade.
    const tex = facadeTexture(base, [0.42, 0.38, 0.45, 0.30, 0.28][i]);
    return new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex,
      emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.85,
    });
  });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1); // unit box, scaled per building
  const lampPoleGeo = new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8);
  const lampHeadGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.6, metalness: 0.7 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const lampHeadDim = new THREE.Color(0x3a3a44);
  const lampHeadLit = new THREE.Color(0xffd9a0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22222c, roughness: 0.7, metalness: 0.6 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x1e7d46, roughness: 0.8 });
  const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6b34, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7a2e22, roughness: 0.9 });
  const houseWallMats = [0xe8dcc0, 0xdcc8a8, 0xcfe0d8, 0xe8c8b0].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const warmWindowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.2, metalness: 0.4 });

  const roadTex = roadTexture();
  const roadMats = []; // wet-road look lerps these
  function roadMaterial() {
    const m = new THREE.MeshStandardMaterial({
      map: roadTex, roughness: 0.35, metalness: 0.15,
    });
    roadMats.push(m);
    return m;
  }

  /* ---------- Ground + district ground pads ---------- */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    new THREE.MeshStandardMaterial({ color: 0x0a0a12, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  function groundPad(x, z, w, d, color, y = 0.01) {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.95 })
    );
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    p.receiveShadow = true;
    group.add(p);
    return p;
  }
  groundPad(0, 145, 200, 90, 0xc2a878, 0.012);    // beach sand (z 100..190)
  groundPad(0, -145, 190, 90, 0x2c3a24, 0.012);   // village grass (z -190..-100)
  groundPad(-125, 0, 90, 80, 0x241d18, 0.012);    // bazaar packed earth
  groundPad(130, 28, 110, 46, 0x181820, 0.012);   // mall parking lot

  /* ---------- Roads (one connected network) ---------- */
  function addRoad(cx, cz, width, length, vertical) {
    const tex = roadTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, Math.max(1, Math.round(length / 14)));
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.15 });
    roadMats.push(mat);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = vertical ? 0 : Math.PI / 2;
    road.position.set(cx, 0.02, cz);
    road.receiveShadow = true;
    group.add(road);
    return road;
  }
  // Main north–south avenue (the Test 1 street, extended the full map).
  addRoad(0, 0, 10, 400, true);
  // Main east–west avenue: Downtown ↔ Bazaar ↔ Mall.
  addRoad(0, 0, 10, 400, false);
  // Beach approach is the NS avenue itself; village approach too.
  // Mall forecourt link + bazaar side street.
  addRoad(130, 0, 10, 60, true);
  addRoad(-125, 0, 8, 60, true);

  // Sidewalks along both avenues.
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x1c1c26, roughness: 0.9 });
  function addSidewalk(cx, cz, w, len, vertical) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(w, len), sidewalkMat);
    sw.rotation.x = -Math.PI / 2;
    sw.rotation.z = vertical ? 0 : Math.PI / 2;
    sw.position.set(cx, 0.015, cz);
    sw.receiveShadow = true;
    group.add(sw);
  }
  addSidewalk(-6.5, 0, 3, 400, true); addSidewalk(6.5, 0, 3, 400, true);
  addSidewalk(0, -6.5, 3, 400, false); addSidewalk(0, 6.5, 3, 400, false);

  // Crosswalk stripes at the main junctions.
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xbbbbbb });
  const stripeGeo = new THREE.BoxGeometry(0.65, 0.02, 3.2);
  function crosswalk(cx, cz, alongX) {
    for (let i = -4; i <= 4; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(cx + (alongX ? i * 1.1 : 0), 0.03, cz + (alongX ? 0 : i * 1.1));
      if (!alongX) s.rotation.y = Math.PI / 2;
      group.add(s);
    }
  }
  crosswalk(0, 0, true); crosswalk(0, 0, false);
  crosswalk(0, 100, true); crosswalk(0, -100, true);
  crosswalk(-100, 0, false); crosswalk(100, 0, false);

  /* ---------- Neon signs ---------- */
  const neonSignMats = []; // flickered subtly at night
  function addSign(text, color, x, y, z, rotY, w = 3.4) {
    const tex = signTexture(text, color);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false,
    });
    neonSignMats.push(mat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 96) / 256), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    group.add(sign);
    return sign;
  }

  /* ---------- Buildings ---------- */
  const buildingMeshes = []; // exposed indirectly via minimap-friendly data if needed
  let signIdx = 0;
  const shopSigns = [
    { t: 'MART', c: '#ff2d95' }, { t: 'CAFE', c: '#00e5ff' },
    { t: 'HOTEL', c: '#ffd27a' }, { t: '24 HRS', c: '#00e5ff' },
    { t: 'BAR', c: '#ff2d95' }, { t: 'SHOP', c: '#ffd27a' },
    { t: 'PIZZA', c: '#ff2d95' }, { t: 'CLUB', c: '#00e5ff' },
  ];

  function addBuilding(x, z, w, h, d, mat, sign) {
    const b = new THREE.Mesh(boxGeo, mat || pick(facadeMats));
    b.scale.set(w, h, d);
    b.position.set(x, h / 2, z);
    b.castShadow = true; b.receiveShadow = true;
    group.add(b);
    buildingMeshes.push(b);
    if (sign) {
      // face: '-x' faces the NS avenue from the east side, '+x' from the west,
      // '-z' / '+z' face the EW avenue.
      const face = sign.face || (x > 0 ? '-x' : '+x');
      const sx = face === '-x' ? x - w / 2 - 0.15 : face === '+x' ? x + w / 2 + 0.15 : x;
      const sz = face === '-z' ? z - d / 2 - 0.15 : face === '+z' ? z + d / 2 + 0.15 : z;
      const rotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2 : face === '-z' ? Math.PI : 0;
      addSign(sign.text, sign.color, sx, sign.y || rand(3.6, 7), sz, rotY, sign.w || 3.4);
    }
    return b;
  }

  function nextShopSign() {
    return shopSigns[signIdx++ % shopSigns.length];
  }

  /* ----- Downtown (start) — tall gold-lit towers along the Test 1 street ----- */
  for (let z = -56; z <= 56; z += 14) {
    for (const side of [-1, 1]) {
      const w = rand(9, 13), h = rand(8, 25), d = rand(10, 13);
      const shop = nextShopSign();
      addBuilding(
        side * (9 + w / 2), z + rand(-1.5, 1.5), w, h, d, null,
        Math.random() < 0.65
          ? { text: shop.t, color: shop.c, face: side > 0 ? '-x' : '+x' }
          : null
      );
    }
  }
  // Second row of taller towers behind the street frontage.
  for (let z = -49; z <= 49; z += 14) {
    for (const side of [-1, 1]) {
      addBuilding(side * rand(26, 34), z + rand(-2, 2), rand(10, 14), rand(18, 34), rand(10, 14));
    }
  }
  // Landmark tower at the downtown corner.
  addBuilding(-24, -24, 16, 38, 16, facadeMats[1],
    { text: 'GRAND', color: '#ffd27a', face: '+x', y: 12, w: 5 });
  addBuilding(24, 24, 14, 30, 14, facadeMats[2],
    { text: 'CITY', color: '#00e5ff', face: '-x', y: 10, w: 4 });

  // "GRAND CITY" gantry across the road at z = -52 (as in Test 1).
  (function gantry() {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 7.5, 8), poleMat);
      p.position.set(s * 5.6, 3.75, -52);
      p.castShadow = true;
      group.add(p);
    }
    addSign('GRAND CITY', '#ffd27a', 0, 6.6, -52, 0, 11);
  })();

  /* ----- Bazaar (west, unlocks after Mission 1) ----- */
  const bazaarSigns = [
    { t: 'BAZAAR', c: '#ffd27a' }, { t: 'SPICES', c: '#ff2d95' },
    { t: 'CLOTH', c: '#00e5ff' }, { t: 'TEA', c: '#ffd27a' },
    { t: 'FRUIT', c: '#ff2d95' }, { t: 'GOLD', c: '#ffd27a' },
  ];
  let bazaarSignIdx = 0;
  for (let gx = -155; gx <= -95; gx += 15) {
    for (let gz = -32; gz <= 32; gz += 16) {
      if (Math.abs(gz) < 10) continue; // keep the EW avenue clear
      if (Math.abs(gx - -125) < 8 && Math.abs(gz) < 10) continue;
      const s = bazaarSigns[bazaarSignIdx++ % bazaarSigns.length];
      addBuilding(gx + rand(-2, 2), gz + rand(-2, 2), rand(10, 13), rand(5, 9), rand(10, 12),
        pick(facadeMats),
        Math.random() < 0.7
          ? { text: s.t, color: s.c, face: gz > 0 ? '-z' : '+z', y: rand(3.2, 4.5), w: 3.0 }
          : null);
    }
  }
  // Market stalls along the bazaar street.
  const awningPink = awningTexture('#ff2d95', '#ffffff');
  const awningGold = awningTexture('#ffd27a', '#ffffff');
  const stallGoods = [0xff5b6e, 0x7dff5e, 0xffa94d, 0x00e5ff, 0xc77dff];
  for (let i = 0; i < 10; i++) {
    const stall = new THREE.Group();
    const sx = -148 + (i % 5) * 12;
    const sz = i < 5 ? -13 : 13;
    const counter = new THREE.Mesh(boxGeo,
      new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 }));
    counter.scale.set(3, 1, 1.6); counter.position.y = 0.5; counter.castShadow = true;
    stall.add(counter);
    const awning = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2),
      new THREE.MeshStandardMaterial({ map: i % 2 ? awningPink : awningGold, roughness: 0.8, side: THREE.DoubleSide }));
    awning.rotation.x = -Math.PI / 2 + 0.25;
    awning.position.y = 2.4;
    stall.add(awning);
    for (let p = 0; p < 4; p++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), poleMat);
      post.position.set(p % 2 ? 1.5 : -1.5, 1.2, p < 2 ? 0.8 : -0.8);
      stall.add(post);
    }
    for (let k = 0; k < 3; k++) {
      const goods = new THREE.Mesh(boxGeo,
        new THREE.MeshStandardMaterial({ color: pick(stallGoods), roughness: 0.7 }));
      goods.scale.set(0.7, 0.5, 0.6);
      goods.position.set(-0.9 + k * 0.9, 1.25, 0);
      stall.add(goods);
    }
    stall.position.set(sx, 0, sz);
    group.add(stall);
  }
  addSign('BAZAAR', '#ffd27a', -125, 7.5, -9.5, 0, 8);

  /* ----- Beach (south, unlocks after Mission 2) ----- */
  const waterTex = waterTexture();
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 60),
    new THREE.MeshStandardMaterial({
      map: waterTex, color: 0x2f7fb8, transparent: true, opacity: 0.92,
      roughness: 0.15, metalness: 0.35,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.06, 195);
  group.add(water);
  // Boardwalk along the sand.
  const boardwalk = new THREE.Mesh(new THREE.PlaneGeometry(120, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 }));
  boardwalk.rotation.x = -Math.PI / 2;
  boardwalk.position.set(0, 0.02, 112);
  boardwalk.receiveShadow = true;
  group.add(boardwalk);
  // Low beach buildings / cafes north of the boardwalk.
  const beachSigns = [
    { t: 'BEACH', c: '#00e5ff' }, { t: 'SURF', c: '#ff2d95' },
    { t: 'JUICE', c: '#ffd27a' }, { t: 'CAFE', c: '#00e5ff' },
  ];
  for (let i = 0; i < 4; i++) {
    const bx = -45 + i * 30;
    const s = beachSigns[i];
    addBuilding(bx, 100, rand(12, 16), rand(5, 8), 10,
      new THREE.MeshStandardMaterial({ color: 0xe8ddc8, roughness: 0.9 }),
      { text: s.t, color: s.c, face: '+z', y: 4, w: 3.2 });
  }
  addSign('BEACH', '#00e5ff', 0, 8, 108, 0, 8);
  // Palm trees on the sand.
  function addPalm(x, z) {
    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 4.5, 7), trunkMat);
    trunk.position.y = 2.25; trunk.rotation.z = rand(-0.08, 0.08);
    trunk.castShadow = true;
    palm.add(trunk);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 4), palmLeafMat);
      const a = (i / 6) * Math.PI * 2;
      frond.position.set(Math.cos(a) * 0.9, 4.7, Math.sin(a) * 0.9);
      frond.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      frond.castShadow = true;
      palm.add(frond);
    }
    palm.position.set(x, 0, z);
    group.add(palm);
  }
  for (let i = 0; i < 12; i++) addPalm(rand(-90, 90), rand(122, 185));
  addPalm(-12, 118); addPalm(12, 118);

  /* ----- Shopping Mall (east, unlocks after Mission 3) ----- */
  const mall = new THREE.Mesh(boxGeo,
    new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.4, metalness: 0.4 }));
  mall.scale.set(56, 14, 30);
  mall.position.set(130, 7, -30);
  mall.castShadow = true; mall.receiveShadow = true;
  group.add(mall);
  // Glass front facing the road.
  const mallGlass = new THREE.Mesh(new THREE.PlaneGeometry(50, 9), darkWindowMat);
  mallGlass.position.set(130, 6, -14.8);
  group.add(mallGlass);
  // Gold window strip above the glass.
  const mallStrip = new THREE.Mesh(new THREE.PlaneGeometry(50, 2), warmWindowMat);
  mallStrip.position.set(130, 11.5, -14.8);
  group.add(mallStrip);
  addSign('MALL', '#00e5ff', 130, 15.5, -14.6, 0, 9);
  addSign('SHOPPING MALL', '#ffd27a', 130, 7.5, 9.5, Math.PI, 8);
  // Parking-lot markings + a few parked cars.
  const parkLineMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
  for (let i = 0; i < 8; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 5), parkLineMat);
    line.position.set(102 + i * 8, 0.03, 28);
    group.add(line);
  }
  const parkedColors = [0xc40000, 0x1a5cff, 0xffd27a, 0xdddddd, 0x21e04c, 0xff2d95];
  const parkedCarBodyGeo = new THREE.BoxGeometry(1.8, 0.55, 4.0);
  const parkedCarTopGeo = new THREE.BoxGeometry(1.5, 0.45, 1.9);
  for (let i = 0; i < 6; i++) {
    const pc = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: parkedColors[i], roughness: 0.3, metalness: 0.5,
    });
    const pb = new THREE.Mesh(parkedCarBodyGeo, bodyMat);
    pb.position.y = 0.5; pb.castShadow = true; pc.add(pb);
    const pt = new THREE.Mesh(parkedCarTopGeo, darkWindowMat);
    pt.position.set(0, 0.95, -0.2); pt.castShadow = true; pc.add(pt);
    pc.position.set(106 + i * 8, 0, 28);
    pc.rotation.y = i % 2 ? 0.04 : -0.04;
    group.add(pc);
  }

  /* ----- Village (north, unlocks after Mission 4) ----- */
  function addHouse(x, z) {
    const house = new THREE.Group();
    const w = rand(6, 8), h = rand(3.4, 4.4), d = rand(6, 8);
    const walls = new THREE.Mesh(boxGeo, pick(houseWallMats));
    walls.scale.set(w, h, d);
    walls.position.y = h / 2;
    walls.castShadow = true; walls.receiveShadow = true;
    house.add(walls);
    // Pitched roof (4-sided pyramid).
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, rand(1.8, 2.6), 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, d / w);
    roof.position.y = h + 1.0;
    roof.castShadow = true;
    house.add(roof);
    // Warm lit windows + door.
    const winGeo = new THREE.PlaneGeometry(0.9, 0.9);
    for (const [wx, wz, ry] of [[-1.2, d / 2 + 0.02, 0], [1.2, d / 2 + 0.02, 0]]) {
      const win = new THREE.Mesh(winGeo, warmWindowMat);
      win.position.set(wx, 1.8, wz); win.rotation.y = ry;
      house.add(win);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2),
      new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.9 }));
    door.position.set(0, 1, d / 2 + 0.02);
    house.add(door);
    house.position.set(x, 0, z);
    house.rotation.y = rand(-0.15, 0.15);
    group.add(house);
  }
  for (let gx = -48; gx <= 48; gx += 16) {
    for (let gz = -178; gz <= -112; gz += 16) {
      if (Math.abs(gx) < 11) continue; // keep the NS avenue clear
      if (Math.random() < 0.25) continue; // gaps = yards / gardens
      addHouse(gx + rand(-2, 2), gz + rand(-2, 2));
    }
  }
  // Village trees.
  function addTree(x, z) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 7), trunkMat);
    trunk.position.y = 1.1; trunk.castShadow = true;
    tree.add(trunk);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 0), treeLeafMat);
    leaves.position.y = 3.2; leaves.castShadow = true;
    tree.add(leaves);
    tree.position.set(x, 0, z);
    group.add(tree);
  }
  for (let i = 0; i < 14; i++) addTree(rand(-70, 70), rand(-185, -105));
  for (let i = 0; i < 6; i++) addTree(rand(-60, 60), rand(60, 95)); // a few near the beach road
  addSign('VILLAGE', '#ffd27a', 0, 7.5, -104, 0, 8);
  // Village dirt paths (crossing the grass).
  groundPad(0, -145, 8, 80, 0x6b5232, 0.014);
  groundPad(-24, -145, 44, 6, 0x6b5232, 0.014);
  groundPad(24, -145, 44, 6, 0x6b5232, 0.014);

  /* ---------- DAY VIEW: street trees along the avenues ----------
     Palms already line the Beach and leafy trees fill the Village; these
     fill Downtown / Bazaar / Mall so the day view reads green like GTA 5.
     Shared geometry + materials keep the extra draw calls cheap. */
  const streetTrunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.4, 7);
  const streetLeafGeo = new THREE.IcosahedronGeometry(1.7, 0);
  const streetLeafMats = [
    treeLeafMat,
    new THREE.MeshStandardMaterial({ color: 0x3a7d3a, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x4a8a2f, roughness: 0.85 }),
  ];
  function addStreetTree(x, z) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(streetTrunkGeo, trunkMat);
    trunk.position.y = 1.2; trunk.castShadow = true;
    tree.add(trunk);
    const leaves = new THREE.Mesh(streetLeafGeo, pick(streetLeafMats));
    leaves.position.y = 3.4; leaves.castShadow = true;
    tree.add(leaves);
    tree.position.set(x, 0, z);
    tree.scale.setScalar(rand(0.85, 1.25));
    tree.rotation.y = rand(0, Math.PI * 2);
    group.add(tree);
  }
  // Along the NS avenue sidewalks (x = ±8.2, just off the sidewalk edge).
  for (let z = -180; z <= 180; z += 40) {
    addStreetTree(-8.2, z);
    if (z + 20 <= 180) addStreetTree(8.2, z + 20);
  }
  // Along the EW avenue sidewalks (z = ±8.2), skipping the centre junction.
  for (let x = -180; x <= 180; x += 40) {
    if (Math.abs(x) < 12) continue;
    addStreetTree(x, -8.2);
    if (x + 20 <= 180) addStreetTree(x + 20, 8.2);
  }
  // Bazaar + mall forecourt.
  addStreetTree(-140, 20); addStreetTree(-110, -20);
  addStreetTree(-155, -20); addStreetTree(-95, 20);
  addStreetTree(100, 38); addStreetTree(160, 38); addStreetTree(100, -44);

  /* ---------- DAY VIEW: NPC pedestrians walking the sidewalks ----------
     Simple low-poly people (a few per district, different shirt colours),
     walking slowly along the sidewalks with a leg/arm swing, so the
     streets feel alive in the day like in the video. */
  const npcSkinMat = new THREE.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.8 });
  const npcPantsMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.9 });
  const npcHairMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const npcShirtMats = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6, 0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9]
    .map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcs = [];
  function makeNPC(shirtMat) {
    const npc = new THREE.Group();
    const torso = new THREE.Mesh(boxGeo, shirtMat);
    torso.scale.set(0.5, 0.62, 0.28); torso.position.y = 1.06; torso.castShadow = true;
    npc.add(torso);
    const head = new THREE.Mesh(boxGeo, npcSkinMat);
    head.scale.set(0.3, 0.32, 0.3); head.position.y = 1.55; head.castShadow = true;
    npc.add(head);
    const hair = new THREE.Mesh(boxGeo, npcHairMat);
    hair.scale.set(0.32, 0.12, 0.32); hair.position.y = 1.72;
    npc.add(hair);
    function limb(w, h, d, mat, px, py) {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d); m.position.y = -h / 2; m.castShadow = true;
      pivot.add(m);
      npc.add(pivot);
      return pivot;
    }
    const legL = limb(0.18, 0.75, 0.2, npcPantsMat, -0.13, 0.75);
    const legR = limb(0.18, 0.75, 0.2, npcPantsMat, 0.13, 0.75);
    const armL = limb(0.13, 0.58, 0.15, shirtMat, -0.32, 1.32);
    const armR = limb(0.13, 0.58, 0.15, shirtMat, 0.32, 1.32);
    return { group: npc, legL, legR, armL, armR, phase: rand(0, Math.PI * 2) };
  }
  function addNPC(axis, fixed, from, to) {
    const npc = makeNPC(pick(npcShirtMats));
    npcs.push({
      ...npc,
      axis, fixed, from, to,
      speed: rand(0.8, 1.5),
      dir: Math.random() < 0.5 ? 1 : -1,
      pos: rand(from, to),
    });
    group.add(npc.group);
  }
  // Sidewalks: NS avenue (x = ±6.5), EW avenue (z = ±6.5), then one each
  // in Bazaar, Beach boardwalk, Mall forecourt, Village path.
  addNPC('z', -6.5, -170, 170); addNPC('z', 6.5, -170, 170);
  addNPC('z', -6.5, -160, 160); addNPC('z', 6.5, -160, 160);
  addNPC('x', -6.5, -170, 170); addNPC('x', 6.5, -170, 170);
  addNPC('x', -6.5, -160, 160); addNPC('x', 6.5, -160, 160);
  addNPC('z', -125, -28, 28);   // bazaar street
  addNPC('x', 112, -50, 50);    // beach boardwalk
  addNPC('x', 10, 100, 160);    // mall forecourt
  addNPC('z', -24, -178, -112); // village path

  /* ---------- DAY VIEW: parked bikes as street props ---------- */
  function addParkedBike(x, z, rotY) {
    const bike = new THREE.Group();
    const wheelGeo = new THREE.TorusGeometry(0.34, 0.09, 8, 14);
    const tyreMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const bikeBodyMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.35, metalness: 0.5 });
    for (const wz of [-0.85, 0.85]) {
      const w = new THREE.Mesh(wheelGeo, tyreMat);
      w.rotation.y = Math.PI / 2; // ring into the YZ plane (rolls along Z)
      w.position.set(0, 0.34, wz); w.castShadow = true;
      bike.add(w);
    }
    const frame = new THREE.Mesh(boxGeo, bikeBodyMat);
    frame.scale.set(0.12, 0.12, 1.5); frame.position.y = 0.62; frame.castShadow = true;
    bike.add(frame);
    const seat = new THREE.Mesh(boxGeo, tyreMat);
    seat.scale.set(0.3, 0.08, 0.55); seat.position.set(0, 0.78, -0.45);
    bike.add(seat);
    const tank = new THREE.Mesh(boxGeo, bikeBodyMat);
    tank.scale.set(0.34, 0.22, 0.5); tank.position.set(0, 0.78, 0.15);
    bike.add(tank);
    const bars = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), tyreMat);
    bars.rotation.z = Math.PI / 2; bars.position.set(0, 0.95, 0.8);
    bike.add(bars);
    bike.position.set(x, 0, z); bike.rotation.y = rotY;
    group.add(bike);
  }
  addParkedBike(-20, 110, 0.4);  // beach boardwalk
  addParkedBike(112, 34, -0.3);  // mall parking lot

  /* ---------- Street lamps (emissive heads + visible light pools + a few real lights) ----------
     Real lamps: ONE PointLight per lamp would be ~78 lights and kill the
     frame rate, so only 4 real lights sit on the main downtown street;
     every lamp ALSO gets a warm additive light-pool disc on the ground,
     so the street reads as lit even where no real light reaches. */
  function poolTexture() {
    return canvasTexture(128, 128, (g) => {
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, 'rgba(255,217,160,0.85)');
      grad.addColorStop(0.45, 'rgba(255,200,120,0.32)');
      grad.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    });
  }
  const poolTex = poolTexture();
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const poolGeo = new THREE.PlaneGeometry(9, 9);
  const lampLights = []; // the few REAL point lights (downtown street only)
  function addLamp(x, z, realLight) {
    const pole = new THREE.Mesh(lampPoleGeo, lampPoleMat);
    pole.position.set(x, 2.6, z);
    pole.castShadow = true;
    group.add(pole);
    const head = new THREE.Mesh(lampHeadGeo, lampHeadMat);
    head.position.set(x, 5.3, z);
    group.add(head);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.04, z);
    group.add(pool);
    if (realLight) {
      const pl = new THREE.PointLight(0xffd9a0, 22, 30, 2);
      pl.position.set(x, 5, z);
      group.add(pl);
      lampLights.push(pl);
    }
  }
  // Downtown main street gets the real lights (alternating sides, every 20).
  for (let z = -190; z <= 190; z += 20) {
    addLamp(-5.4, z, z >= -50 && z <= 50 && z % 40 === -10);
    addLamp(5.4, z, z >= -50 && z <= 50 && z % 40 === 10);
  }
  for (let x = -190; x <= 190; x += 20) {
    if (Math.abs(x) < 8) continue; // NS avenue lamps already cover the crossing
    addLamp(x, -5.4, false); addLamp(x, 5.4, false);
  }

  /* ---------- Rain (simple particle streaks) ---------- */
  const RAIN_COUNT = 1400;
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainSpeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = rand(-180, 180);
    rainPos[i * 3 + 1] = rand(0, 55);
    rainPos[i * 3 + 2] = rand(-180, 180);
    rainSpeed[i] = rand(38, 60);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    size: 0.9, map: rainStreakTexture(), color: 0xb4dcff,
    transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.visible = false;
  rain.frustumCulled = false;
  group.add(rain);

  // Puddles — only visible while it rains (wet-road look).
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0a1420, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.85,
  });
  const puddleGeo = new THREE.CircleGeometry(1, 20);
  const puddles = [];
  const puddleSpots = [
    [2, 30, 3.2, 1.8], [-3, -18, 2.6, 1.5], [1, 60, 3.5, 2], [-2, -45, 2.8, 1.6],
    [30, 2, 3, 1.7], [-40, -3, 2.5, 1.5], [0, 130, 3.4, 1.9], [120, 3, 3, 1.8],
  ];
  for (const [px, pz, rx, rz] of puddleSpots) {
    const p = new THREE.Mesh(puddleGeo, puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.035, pz);
    p.scale.set(rx, rz, 1);
    p.visible = false;
    group.add(p);
    puddles.push(p);
  }

  /* ---------- Districts ---------- */
  const districts = {
    downtown: { name: 'Downtown', center: new THREE.Vector3(0, 0, 0), radius: 70, unlocked: true },
    bazaar: { name: 'Bazaar', center: new THREE.Vector3(-125, 0, 0), radius: 45, unlocked: false },
    beach: { name: 'Beach', center: new THREE.Vector3(0, 0, 145), radius: 50, unlocked: false },
    mall: { name: 'Shopping Mall', center: new THREE.Vector3(130, 0, 0), radius: 45, unlocked: false },
    village: { name: 'Village', center: new THREE.Vector3(0, 0, -145), radius: 50, unlocked: false },
  };

  const spawnOffsets = {
    downtown: new THREE.Vector3(0, 0, -8), // same start as Test 1 (Arslan)
    bazaar: new THREE.Vector3(-125, 0, 0),
    beach: new THREE.Vector3(0, 0, 108),
    mall: new THREE.Vector3(130, 0, 8),
    village: new THREE.Vector3(0, 0, -145),
  };

  /* ---------- Day / night application ---------- */
  const skyColor = new THREE.Color();
  const sunDirVec = new THREE.Vector3(); // reused every frame (no allocation)
  let lastK = null; // last applied keyframe blend (drives getDarkness())
  function applyTimeOfDay() {
    const k = lerpKeyframes(timeOfDay, SKY_KEYS);
    lastK = k;
    skyColor.copy(k.sky);
    if (scene.background && scene.background.isColor) scene.background.copy(skyColor);
    if (scene.fog) {
      scene.fog.color.copy(skyColor);
      scene.fog.density = weather === 'rain' ? 0.011 : 0.007;
    }
    hemi.intensity = k.hemi;

    // Sun / moon arc. Daylight: t 0.22 (east horizon) → 0.50 (overhead) →
    // 0.85 (west horizon). Night: the same arc, dim blue, as the moon.
    const isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const dayF = isDay
      ? (timeOfDay - DAY_START) / (DAY_END - DAY_START)
      : (timeOfDay < DAY_START
        ? (timeOfDay + 1 - DAY_END) / (1 - (DAY_END - DAY_START))
        : (timeOfDay - DAY_END) / (1 - (DAY_END - DAY_START)));
    const angle = dayF * Math.PI; // 0 = east horizon, PI = west horizon
    const elevation = Math.sin(angle);
    sunMoon.position.set(Math.cos(angle) * 120, 25 + elevation * 110, 60);
    sunMoon.target.position.set(0, 0, 0);
    sunMoon.color.copy(k.sun);
    sunMoon.intensity = k.sunI;

    // Lamps + windows follow the darkness; accent neon dims slightly by day.
    lampHeadMat.color.copy(lampHeadDim).lerp(lampHeadLit, k.lamps);
    poolMat.opacity = 0.55 * k.lamps; // light pools fade out by day
    for (const pl of lampLights) pl.intensity = 22 * k.lamps;
    for (const m of facadeMats) m.emissiveIntensity = k.windows;
    for (const p of accentLights) p.intensity = (p.userData.base || 25) * (0.3 + 0.7 * k.lamps);

    // Sun / moon discs ride the same arc as the light (the light IS the sun
    // by day and the moon by night); clouds fade out at night.
    sunDirVec.copy(sunMoon.position).normalize();
    sunSprite.position.copy(sunDirVec).multiplyScalar(380);
    sunSprite.material.opacity = isDay ? 1 : 0;
    moonSprite.position.copy(sunDirVec).multiplyScalar(380);
    moonSprite.material.opacity = isDay ? 0 : 0.9;
    cloudMat.opacity = 0.85 * (1 - k.lamps);
  }

  function applyWeather(dt) {
    // Lerp rain in / out smoothly instead of popping.
    rainAmount += THREE.MathUtils.clamp(rainTarget - rainAmount, -dt * 0.7, dt * 0.7);
    rain.visible = rainAmount > 0.02;
    rainMat.opacity = rainAmount * 0.75;
    for (const p of puddles) p.visible = rainAmount > 0.4;
    // Wet-road look: darker, shinier, more reflective while raining.
    const wet = rainAmount;
    for (const m of roadMats) {
      m.roughness = THREE.MathUtils.lerp(0.35, 0.12, wet);
      m.metalness = THREE.MathUtils.lerp(0.15, 0.45, wet);
    }
  }

  /* ---------- Public functions ---------- */
  function setTimeOfDay(t) {
    timeOfDay = ((t % 1) + 1) % 1;
    applyTimeOfDay();
  }

  function getTimeOfDay() { return timeOfDay; }

  function setWeather(w) {
    if (w !== 'clear' && w !== 'rain') return;
    weather = w;
    rainTarget = w === 'rain' ? 1 : 0;
    manualWeatherHold = 120; // auto-weather leaves a manual choice alone for 2 min
    autoRainLeft = 0;
    if (scene.fog) scene.fog.density = w === 'rain' ? 0.011 : 0.007;
  }

  function getWeather() { return weather; }

  // 0 = full day, 1 = full night (follows the lamp level). Lets the caller
  // brighten the render (tone-mapping exposure) so night stays readable.
  function getDarkness() { return lastK ? lastK.lamps : 1; }

  function unlockDistrict(name) {
    const key = String(name || '').toLowerCase();
    if (districts[key]) { districts[key].unlocked = true; return true; }
    return false;
  }

  function getSpawnPoint(districtName) {
    const key = String(districtName || 'downtown').toLowerCase();
    if (spawnOffsets[key]) return spawnOffsets[key].clone();
    return spawnOffsets.downtown.clone();
  }

  function getStreetBounds() {
    return { ...BOUNDS };
  }

  let elapsed = 0;
  function update(dt) {
    const step = Math.min(dt || 0, 0.1);
    elapsed += step;

    // Advance the cycle: day ~17 min, night ~10 min, total ~25–30 min.
    // Transitions are slow because the sky / light values lerp across the
    // keyframes above — sunset and sunrise take minutes, not seconds.
    timeOfDay = (timeOfDay + step / cycleSeconds) % 1;
    applyTimeOfDay();

    // --- Occasional night rain (random, automatic) ---
    if (manualWeatherHold > 0) {
      manualWeatherHold -= step;
    } else if (autoWeather) {
      const nightFactor = timeOfDay < DAY_START || timeOfDay > DAY_END ? 1 : 0;
      if (weather === 'clear' && nightFactor) {
        autoRainTimer -= step;
        if (autoRainTimer <= 0) {
          // ~1-in-3 nights gets rain, for 60–180 seconds.
          if (Math.random() < 0.35) {
            weather = 'rain'; rainTarget = 1; autoRainLeft = rand(60, 180);
          }
          autoRainTimer = rand(60, 150);
        }
      } else if (weather === 'rain' && autoRainLeft > 0) {
        autoRainLeft -= step;
        if (autoRainLeft <= 0) {
          weather = 'clear'; rainTarget = 0; autoRainTimer = rand(90, 240);
        }
      }
    }
    applyWeather(step);

    // --- Rain particles fall + wrap ---
    if (rain.visible) {
      const pos = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
        pos[i * 3 + 1] -= rainSpeed[i] * step;
        pos[i * 3] += step * 1.5; // slight wind drift
        if (pos[i * 3 + 1] < 0) {
          pos[i * 3 + 1] = rand(45, 55);
          pos[i * 3] = rand(-180, 180);
          pos[i * 3 + 2] = rand(-180, 180);
        }
        if (pos[i * 3] > 180) pos[i * 3] = -180;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // --- Water shimmer (beach) ---
    waterTex.offset.x = (elapsed * 0.008) % 1;
    waterTex.offset.y = (elapsed * 0.005) % 1;

    // --- Clouds drift slowly across the sky ---
    for (const c of clouds) {
      c.position.x += c.userData.drift * step;
      if (c.position.x > 230) c.position.x = -230;
    }

    // --- NPC pedestrians walk the sidewalks (turn at the path ends) ---
    for (const n of npcs) {
      n.pos += n.dir * n.speed * step;
      if (n.pos > n.to) { n.pos = n.to; n.dir = -1; }
      if (n.pos < n.from) { n.pos = n.from; n.dir = 1; }
      if (n.axis === 'z') {
        n.group.position.set(n.fixed, 0, n.pos);
        n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
      } else {
        n.group.position.set(n.pos, 0, n.fixed);
        n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      n.phase += step * n.speed * 4.2;
      const swing = Math.sin(n.phase) * 0.55;
      n.legL.rotation.x = swing; n.legR.rotation.x = -swing;
      n.armL.rotation.x = -swing * 0.8; n.armR.rotation.x = swing * 0.8;
    }

    // --- Subtle neon flicker at night (one sign at a time, barely visible) ---
    if (neonSignMats.length) {
      const flicker = 0.92 + 0.08 * Math.sin(elapsed * 7.3);
      neonSignMats[Math.floor(elapsed * 0.5) % neonSignMats.length].opacity = flicker;
    }
  }

  // Initial state.
  applyTimeOfDay();
  applyWeather(0);

  return {
    group,
    districts,
    update,
    setTimeOfDay,
    getTimeOfDay,
    setWeather,
    getWeather,
    getDarkness,
    unlockDistrict,
    getSpawnPoint,
    getStreetBounds,
  };
}
