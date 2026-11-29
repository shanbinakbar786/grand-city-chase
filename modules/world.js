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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  { t: 0.30, sky: 0x7fb2e5, sun: 0xffd9a0, sunI: 1.30, hemi: 0.70, lamps: 0.15, windows: 0.25 },
  { t: 0.50, sky: 0x7ec3f2, sun: 0xfff2d0, sunI: 1.85, hemi: 0.85, lamps: 0.0, windows: 0.10 },
  { t: 0.70, sky: 0xa8c8e8, sun: 0xffe0a0, sunI: 1.45, hemi: 0.80, lamps: 0.10, windows: 0.20 },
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

// Building facade: HD 256x512 — coloured base + brick courses, framed
// windows with sills (some curtained / AC units), ground-floor door +
// shopfront, roof parapet line. Windows stay in the SAME 6x14 grid as
// before so the emissive map still lines up with the lit windows.
function facadeTexture(base, litRatio) {
  return canvasTexture(256, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 512);
    // Brick / concrete texture: faint horizontal courses + noise speckle.
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 12; y < 512; y += 18) g.fillRect(0, y, 256, 1);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.10)';
      g.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
    }
    // Roof parapet (top band, darker).
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, 256, 10);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(0, 10, 256, 2);
    // Windows: 6 cols x 14 rows, same grid as before (x: 8 + col*19, y: 16 + r*34).
    const cols = 6, rows = 14, ww = 13, hh = 20, gx = 8, gy = 16;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = gx + col * (ww + 6), y = gy + r * (hh + 14);
        const roll = Math.random();
        // Frame + sill (drawn for every window so the wall reads built).
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(x - 2, y - 2, ww + 4, hh + 4);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(x - 2, y + hh + 2, ww + 4, 3); // sill
        if (roll < litRatio) {
          g.fillStyle = ['#ffd27a', '#ffca66', '#ffe9a8'][Math.floor(Math.random() * 3)];
        } else if (roll < litRatio + 0.08) {
          g.fillStyle = Math.random() < 0.5 ? '#00e5ff' : '#ff2d95';
        } else {
          g.fillStyle = '#04050a';
        }
        g.fillRect(x, y, ww, hh);
        // Window cross bars (mullions) on lit windows.
        if (roll < litRatio) {
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.fillRect(x + ww / 2 - 1, y, 2, hh);
          g.fillRect(x, y + hh / 2 - 1, ww, 2);
        }
        // Occasional curtain (top half lighter) / AC unit (small grey box).
        if (roll < litRatio && Math.random() < 0.25) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(x, y, ww, hh * 0.4);
        } else if (Math.random() < 0.12) {
          g.fillStyle = '#8a8f96';
          g.fillRect(x + 2, y + hh - 2, 9, 6);
        }
      }
    }
    // Ground floor: door (centre) + shopfront glass (left/right).
    const gy2 = 512 - 64;
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(0, gy2 - 4, 256, 4); // floor band
    // Shopfront glass left + right.
    g.fillStyle = '#0e2233';
    g.fillRect(12, gy2 + 6, 84, 52);
    g.fillRect(160, gy2 + 6, 84, 52);
    g.fillStyle = 'rgba(140,220,255,0.25)';
    g.fillRect(12, gy2 + 6, 84, 10);
    g.fillRect(160, gy2 + 6, 84, 10);
    // Door centre.
    g.fillStyle = '#3a2418';
    g.fillRect(108, gy2 + 6, 40, 52);
    g.fillStyle = '#ffd27a';
    g.fillRect(142, gy2 + 30, 4, 4); // handle
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    g.strokeRect(108, gy2 + 6, 40, 52);
  });
}

// Neon sign text (glowing outline + white core) on a dark backing plate,
// 512x192 — readable in daylight too. Optional sub-text under the word.
function signTexture(text, color, subText = '') {
  return canvasTexture(512, 192, (g) => {
    g.clearRect(0, 0, 512, 192);
    // Dark backing plate so the sign reads in daylight too.
    g.fillStyle = 'rgba(4,5,12,0.82)';
    const r = 18;
    g.beginPath();
    g.moveTo(r, 0); g.lineTo(512 - r, 0); g.quadraticCurveTo(512, 0, 512, r);
    g.lineTo(512, 192 - r); g.quadraticCurveTo(512, 192, 512 - r, 192);
    g.lineTo(r, 192); g.quadraticCurveTo(0, 192, 0, 192 - r);
    g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
    g.closePath(); g.fill();
    g.strokeStyle = color; g.lineWidth = 3;
    g.stroke();
    // Main word (auto-shrink so long names still fit).
    let size = 104;
    g.font = `bold ${size}px Arial`;
    while (g.measureText(text).width > 470 && size > 40) {
      size -= 6;
      g.font = `bold ${size}px Arial`;
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 34;
    g.strokeStyle = color; g.lineWidth = 6;
    g.strokeText(text, 256, subText ? 82 : 98);
    g.shadowBlur = 12;
    g.fillStyle = '#ffffff';
    g.fillText(text, 256, subText ? 82 : 98);
    // Sub-text (e.g. "OPEN 24 HRS").
    if (subText) {
      g.shadowBlur = 0;
      g.font = 'bold 30px Arial';
      g.fillStyle = color;
      g.fillText(subText, 256, 152);
    }
  });
}

// Road surface: HD 512x512 tile — lighter asphalt (reads sunlit by day),
// noise + worn patches, white edge lines, double yellow centre, a lane
// arrow. Repeated along the road length so one texture serves every road.
// (No baked stop line — stop lines are geometry at the crossings, so they
// don't repeat every tile.)
function roadTexture() {
  const t = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#26262f'; g.fillRect(0, 0, 512, 512);
    // Asphalt noise + worn patches.
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.28)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    for (let i = 0; i < 7; i++) { // darker worn patches
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 14 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Edge lines (white, slightly worn).
    g.fillStyle = '#c8c8c8';
    g.fillRect(14, 0, 7, 512);
    g.fillRect(491, 0, 7, 512);
    // Centre: double yellow line.
    g.fillStyle = '#c9a227';
    g.fillRect(246, 0, 6, 512);
    g.fillRect(260, 0, 6, 512);
    // Lane arrow (points along +v, repeats every tile — reads as a lane).
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    g.moveTo(256, 120); g.lineTo(236, 168); g.lineTo(248, 168);
    g.lineTo(248, 210); g.lineTo(264, 210); g.lineTo(264, 168); g.lineTo(276, 168);
    g.closePath(); g.fill();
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

// Glass curtain wall: dark glass + sky-reflection gradient + mullion grid.
function glassTexture() {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = '#0a1420'; g.fillRect(0, 0, 256, 128);
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(140,200,255,0.35)');
    grad.addColorStop(0.5, 'rgba(140,200,255,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
    // Mullion grid (frames).
    g.fillStyle = 'rgba(200,210,220,0.85)';
    for (let x = 0; x <= 256; x += 32) g.fillRect(x, 0, 3, 128);
    for (let y = 0; y <= 128; y += 32) g.fillRect(0, y, 256, 3);
  });
}

// Sidewalk concrete: light grey slabs + speckle (tiled along sidewalks).
function sidewalkTexture() {
  const t = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#2e2e38'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y <= 256; y += 64) g.fillRect(0, y, 256, 2);
    for (let x = 0; x <= 256; x += 64) g.fillRect(x, 0, 2, 256);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.20)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// NPC face — 128x128, painted on the front of the NPC head.
// Three variants: 'male' | 'female' | 'elder' (moustache / glasses).
// skinHex (number) keeps the face plate the same tone as the head sphere.
function npcFaceTexture(variant = 'male', skinHex) {
  return canvasTexture(128, 128, (g) => {
    const skin = skinHex !== undefined
      ? '#' + skinHex.toString(16).padStart(6, '0')
      : ['#c98d64', '#d9a077', '#8a5a3b'][Math.floor(Math.random() * 3)];
    g.fillStyle = skin;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(0,0,0,0.15)';
    g.beginPath(); g.ellipse(64, 118, 16, 6, 0, 0, Math.PI * 2); g.fill();
    // Hair cap.
    g.fillStyle = variant === 'elder' ? '#dddddd' : '#1a1a1a';
    g.fillRect(0, 0, 128, variant === 'female' ? 20 : 14);
    if (variant === 'female') { g.fillRect(0, 0, 8, 60); g.fillRect(120, 0, 8, 60); }
    // Eyes.
    for (const s of [-1, 1]) {
      const ex = 64 + s * 23, ey = 54;
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(ex, ey, 8, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a1a12';
      g.beginPath(); g.arc(ex, ey, 3.6, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1a1a1a';
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(ex - 9, ey - 12); g.quadraticCurveTo(ex, ey - 16, ex + 9, ey - 11); g.stroke();
    }
    // Glasses (elder).
    if (variant === 'elder') {
      g.strokeStyle = '#222222'; g.lineWidth = 2.5;
      for (const s of [-1, 1]) {
        g.beginPath(); g.arc(64 + s * 23, 54, 11, 0, Math.PI * 2); g.stroke();
      }
      g.beginPath(); g.moveTo(52, 54); g.lineTo(76, 54); g.stroke();
    }
    // Nose + mouth.
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(64, 62); g.lineTo(62, 75); g.stroke();
    if (variant === 'elder') { // moustache
      g.fillStyle = '#dddddd';
      g.beginPath(); g.ellipse(64, 92, 13, 4, 0, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = variant === 'female' ? '#c23a68' : '#7a2a20';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(56, 100); g.quadraticCurveTo(64, 103, 72, 100); g.stroke();
  });
}

/* ------------------------------------------------------------------ */
/* Shared HD helpers (also used by characters.js / vehicles.js)        */
/* ------------------------------------------------------------------ */

// Blob contact shadow (cheap, always-on): a dark radial disc that grounds
// an object even where the real shadow map doesn't reach. One shared texture.
let _blobTex = null;
export function blobShadowTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

export function makeBlobShadow(radiusX = 1, radiusZ = 1, opacity = 1) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
    new THREE.MeshBasicMaterial({
      map: blobShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

// Procedural sky environment (one-time, ~50 ms each): a vertical gradient
// sky baked into a PMREM env map, so every MeshStandard/Physical material
// gets soft realistic reflections. No HDR file, no download — drawn on a
// canvas, converted in memory. GTA research §6: bake a STATIC env map per
// time-of-day (day + night) instead of updating it live — the day env is a
// bright blue sky with a hot sun blob; the night env is a dark blue sky
// with a dim moon, so night materials are not lit by a day sky.
export function makeEnvironment(renderer, scene, night = false) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 32);
  if (night) {
    grad.addColorStop(0.0, '#070912'); // zenith — near-black blue
    grad.addColorStop(0.45, '#141a2e'); // horizon — dim blue
    grad.addColorStop(0.52, '#2a2a3a'); // faint moon band
    grad.addColorStop(0.58, '#0c0a10'); // ground haze
    grad.addColorStop(1.0, '#050408'); // dark ground
  } else {
    grad.addColorStop(0.0, '#3a6ab0'); // zenith blue
    grad.addColorStop(0.45, '#7ec3f2'); // horizon blue
    grad.addColorStop(0.52, '#ffd9a0'); // warm sun band
    grad.addColorStop(0.58, '#5a4a3a'); // ground haze
    grad.addColorStop(1.0, '#14100c'); // dark ground
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 32);
  // Bright sun blob by day (glossy paint gets a hot highlight); dim moon
  // blob by night.
  g.fillStyle = night ? 'rgba(200,210,255,0.5)' : 'rgba(255,244,200,0.95)';
  g.beginPath(); g.arc(48, 13, 3.5, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(tex);
  scene.environment = envRT.texture;
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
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

  /* ---------- Merge buckets (HD/FPS round, owner order 29 Nov 2026) ----------
     Static geometry is merged per shared material so the renderer draws
     ~100 meshes instead of ~1,700 — the main lever that takes FPS from 20
     to 30–60. Rules: only STATIC meshes go in (nothing that moves or
     animates per-frame: no player, cars, NPCs, guards, police, neon signs,
     clouds, rain, water). A bucket is one material; every geometry in it
     must have the same attributes (position/normal/uv) and the same
     indexed-ness (boxes/cylinders/spheres/planes/cones are indexed;
     icosahedrons are NOT — they only ever share a bucket with each other).
     Shared animated materials (lamp heads, pools, facades) still work on
     merged meshes because the animation is on the material, not the mesh.
     bucketAdd clones the geometry and bakes the matrix into it. */
  const mergeBuckets = new Map(); // material -> { geos, castShadow, receiveShadow }
  function bucketAdd(material, geometry, matrix, opts = {}) {
    let b = mergeBuckets.get(material);
    if (!b) {
      b = { geos: [], castShadow: false, receiveShadow: false };
      mergeBuckets.set(material, b);
    }
    const g = geometry.clone();
    g.applyMatrix4(matrix);
    b.geos.push(g);
    if (opts.castShadow) b.castShadow = true;
    if (opts.receiveShadow) b.receiveShadow = true;
  }
  const _v3 = new THREE.Vector3();
  const _q4 = new THREE.Quaternion();
  const _e3 = new THREE.Euler();
  function xform(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e3.set(rx, ry, rz);
    _q4.setFromEuler(_e3);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), _q4.clone(), new THREE.Vector3(sx, sy, sz));
  }
  // Group transform (translate + rotY + uniform scale) composed with a
  // local transform — for parts built inside a rotated/scaled group
  // (houses, benches, carts, parked cars, traffic lights, street trees).
  function place(gx, gz, gry, gs, lx, ly, lz, lry = 0, sx = 1, sy = 1, sz = 1, lrx = 0, lrz = 0) {
    const g = new THREE.Matrix4().compose(
      new THREE.Vector3(gx, 0, gz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, gry, 0)),
      new THREE.Vector3(gs, gs, gs));
    _e3.set(lrx, lry, lrz);
    _q4.setFromEuler(_e3);
    const l = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz), _q4.clone(), new THREE.Vector3(sx, sy, sz));
    return g.multiply(l);
  }
  function flushMerges() {
    for (const [material, b] of mergeBuckets) {
      if (!b.geos.length) continue;
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue; // mixed indexed/non-indexed — skip, don't break
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = b.castShadow;
      mesh.receiveShadow = b.receiveShadow;
      group.add(mesh);
      for (const g of b.geos) g.dispose();
    }
    mergeBuckets.clear();
  }

  /* ---------- Sky, fog, lights (ONE shadow light only) ---------- */
  scene.background = new THREE.Color(0x05060f);
  if (scene.fog && scene.fog.isFogExp2) {
    scene.fog.color.set(0x05060f);
    scene.fog.density = 0.007;
  } else {
    scene.fog = new THREE.FogExp2(0x05060f, 0.007);
  }

  // HD: cooler blue sky fill so the lit side is warm and the shaded side
  // is cool blue — that warm/cool contrast is what the eye uses to read
  // 3D volume. Hemi intensity is lower by day (0.85 at noon) so the
  // sun's far side reads darker against the lit side.
  const hemi = new THREE.HemisphereLight(0x4a6a9a, 0x140a18, 0.25);
  group.add(hemi);

  // HD: faint cool fill light from the opposite side (no shadows) so
  // shadowed faces are never pure black.
  const fillLight = new THREE.DirectionalLight(0x8fb0ff, 0.25);
  fillLight.position.set(-60, 40, -60);
  group.add(fillLight);
  group.add(fillLight.target);

  // THE single shadow-casting light. Sun by day, moon by night — same light,
  // colour / intensity / position lerped by the day/night cycle.
  const sunMoon = new THREE.DirectionalLight(0x8fa8ff, 0.35);
  sunMoon.castShadow = true;
  sunMoon.shadow.mapSize.set(opts.shadowMapSize || 2048, opts.shadowMapSize || 2048);
  // HD: tight ±60 m frustum that FOLLOWS the player (setFocus) — ~17 px
  // per metre instead of ~8.5, and shadows exist everywhere on the map.
  sunMoon.shadow.camera.left = -60; sunMoon.shadow.camera.right = 60;
  sunMoon.shadow.camera.top = 60; sunMoon.shadow.camera.bottom = -60;
  sunMoon.shadow.camera.near = 1; sunMoon.shadow.camera.far = 320;
  sunMoon.shadow.bias = -0.002;
  group.add(sunMoon);
  group.add(sunMoon.target);

  // Shadow focus: the player position the shadow frustum follows.
  // Snapped to whole texels so the shadows don't shimmer while moving.
  let focusX = 0, focusZ = 0;
  function setFocus(x, z) { focusX = x || 0; focusZ = z || 0; }
  function setShadowSize(n) {
    const s = [512, 1024, 2048].includes(n) ? n : 2048;
    if (sunMoon.shadow.mapSize.x !== s) {
      sunMoon.shadow.mapSize.set(s, s);
      if (sunMoon.shadow.map) { sunMoon.shadow.map.dispose(); sunMoon.shadow.map = null; }
    }
  }
  // MOBILE FIRST (item 9): Low quality turns the real shadow map OFF —
  // the biggest single GPU saving on a cheap phone (blob shadows stay).
  function setShadowsEnabled(on) {
    sunMoon.castShadow = !!on;
    if (!on && sunMoon.shadow.map) { sunMoon.shadow.map.dispose(); sunMoon.shadow.map = null; }
  }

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
  // HD DAY VIEW: lighter coloured facades so buildings read as coloured
  // buildings in daylight (GTA-5 day), not black towers — the HD facade
  // texture adds brick, frames, sills and a ground-floor shopfront.
  const facadeMats = ['#2e3348', '#33344a', '#3a3040', '#46506e', '#6e5646', '#7a4a3a', '#8a7a5a'].map((base, i) => {
    // ONE texture instance shared as both map and emissiveMap, so the
    // gold-lit windows in the emissive map line up with the facade.
    const tex = facadeTexture(base, [0.42, 0.38, 0.45, 0.30, 0.28, 0.35, 0.32][i]);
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
      map: roadTex, roughness: 0.9, metalness: 0.05,
    });
    roadMats.push(m);
    return m;
  }

  // HD: procedural environment map (one-time PMREM sky) so standard /
  // physical materials get soft realistic reflections. Only when the
  // caller passes its renderer (the browser does; headless tests skip it).
  // Two baked envs (day + night) — applyTimeOfDay swaps them at dusk/dawn.
  let dayEnv = null, nightEnv = null;
  if (opts.renderer) {
    try {
      dayEnv = makeEnvironment(opts.renderer, scene, false);
      nightEnv = makeEnvironment(opts.renderer, scene, true);
      scene.environment = dayEnv; // start on the day env
    } catch (e) { /* keep going without env */ }
  }

  /* ---------- Ground + district ground pads ---------- */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    // HD: lighter ground so the day view doesn't read as a black void
    // between the roads.
    new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.95 })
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
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.05 });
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

  // Sidewalks along both avenues (HD: concrete slab texture, tiled).
  const sidewalkTex = sidewalkTexture();
  sidewalkTex.repeat.set(1, 28);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });
  const sidewalkGeo = new THREE.PlaneGeometry(3, 400);
  function addSidewalk(cx, cz, w, len, vertical) {
    // Merged: all 4 sidewalks share one geometry + material → 1 mesh.
    bucketAdd(sidewalkMat, sidewalkGeo,
      xform(cx, 0.015, cz, 0, 1, 1, 1, -Math.PI / 2, vertical ? 0 : Math.PI / 2),
      { receiveShadow: true });
  }
  addSidewalk(-6.5, 0, 3, 400, true); addSidewalk(6.5, 0, 3, 400, true);
  addSidewalk(0, -6.5, 3, 400, false); addSidewalk(0, 6.5, 3, 400, false);

  // HD: curbs — a low concrete edge along each sidewalk facing the road.
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x55555e, roughness: 0.95 });
  const curbGeo = new THREE.BoxGeometry(0.3, 0.15, 400);
  function addCurb(cx, cz, w, len, vertical) {
    // Merged: all 4 curbs → 1 mesh.
    bucketAdd(curbMat, curbGeo, xform(cx, 0.075, cz, vertical ? 0 : Math.PI / 2),
      { castShadow: true, receiveShadow: true });
  }
  addCurb(-5.1, 0, 0.3, 400, true); addCurb(5.1, 0, 0.3, 400, true);
  addCurb(0, -5.1, 0.3, 400, false); addCurb(0, 5.1, 0.3, 400, false);

  // Crosswalk stripes at the main junctions.
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xbbbbbb });
  const stripeGeo = new THREE.BoxGeometry(0.65, 0.02, 3.2);
  const stopLineXGeo = new THREE.BoxGeometry(9, 0.02, 0.6);
  const stopLineZGeo = new THREE.BoxGeometry(0.6, 0.02, 9);
  function crosswalk(cx, cz, alongX) {
    // Merged: all stripes + stop lines share stripeMat → 1 mesh total.
    for (let i = -4; i <= 4; i++) {
      bucketAdd(stripeMat, stripeGeo,
        xform(cx + (alongX ? i * 1.1 : 0), 0.03, cz + (alongX ? 0 : i * 1.1),
          alongX ? 0 : Math.PI / 2));
    }
    // HD: stop line (white bar) just before the crossing, on the approach.
    bucketAdd(stripeMat, alongX ? stopLineXGeo : stopLineZGeo,
      xform(cx + (alongX ? 0 : 6.5), 0.03, cz + (alongX ? 6.5 : 0)));
  }
  crosswalk(0, 0, true); crosswalk(0, 0, false);
  crosswalk(0, 100, true); crosswalk(0, -100, true);
  crosswalk(-100, 0, false); crosswalk(100, 0, false);

  /* ---------- Neon signs ---------- */
  const neonSignMats = []; // flickered subtly at night
  function addSign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    const tex = signTexture(text, color, subText);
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
  // HD: roof-cap material shared by every building cap (see addBuilding).
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.9 });
  let signIdx = 0;
  const shopSigns = [
    { t: 'MART', c: '#ff2d95' }, { t: 'CAFE', c: '#00e5ff' },
    { t: 'HOTEL', c: '#ffd27a' }, { t: '24 HRS', c: '#00e5ff' },
    { t: 'BAR', c: '#ff2d95' }, { t: 'SHOP', c: '#ffd27a' },
    { t: 'PIZZA', c: '#ff2d95' }, { t: 'CLUB', c: '#00e5ff' },
  ];

  function addBuilding(x, z, w, h, d, mat, sign) {
    // Merged: the box goes in its facade bucket, the roof cap in capMat.
    // HD (owner: "buildings look like rockets"): EVERY building gets a flat
    // parapet cap slab — it breaks the tall plain slab silhouette and reads
    // as a finished building, not a rocket.
    const m = mat || pick(facadeMats);
    bucketAdd(m, boxGeo, xform(x, h / 2, z, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    bucketAdd(capMat, boxGeo, xform(x, h + 0.25, z, 0, w + 0.6, 0.5, d + 0.6),
      { castShadow: true });
    if (sign) {
      // face: '-x' faces the NS avenue from the east side, '+x' from the west,
      // '-z' / '+z' face the EW avenue.
      const face = sign.face || (x > 0 ? '-x' : '+x');
      const sx = face === '-x' ? x - w / 2 - 0.15 : face === '+x' ? x + w / 2 + 0.15 : x;
      const sz = face === '-z' ? z - d / 2 - 0.15 : face === '+z' ? z + d / 2 + 0.15 : z;
      const rotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2 : face === '-z' ? Math.PI : 0;
      addSign(sign.text, sign.color, sx, sign.y || rand(3.6, 7), sz, rotY, sign.w || 3.4);
    }
  }

  function nextShopSign() {
    return shopSigns[signIdx++ % shopSigns.length];
  }

  /* ----- Downtown (start) — tall gold-lit towers along the Test 1 street ----- */
  for (let z = -56; z <= 56; z += 14) {
    for (const side of [-1, 1]) {
      // HD: heights capped (was 8–25) and varied — no uniform black towers.
      const w = rand(9, 13), h = rand(7, 20), d = rand(10, 13);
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
      addBuilding(side * rand(26, 34), z + rand(-2, 2), rand(10, 14), rand(14, 28), rand(10, 14));
    }
  }
  // Landmark tower at the downtown corner.
  addBuilding(-24, -24, 16, 32, 16, facadeMats[1],
    { text: 'GRAND', color: '#ffd27a', face: '+x', y: 12, w: 5 });
  addBuilding(24, 24, 14, 28, 14, facadeMats[2],
    { text: 'CITY', color: '#00e5ff', face: '-x', y: 10, w: 4 });

  // HD: roof detail on the landmark towers — parapet cap, rooftop AC
  // boxes, and balcony slabs on the street face. (Merged; mats hoisted so
  // every call shares the same buckets.)
  const acMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.8 });
  const balcMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9 });
  function addRoofDetail(x, z, w, h, d, face) {
    bucketAdd(capMat, boxGeo, xform(x, h + 0.25, z, 0, w + 0.6, 0.5, d + 0.6),
      { castShadow: true });
    for (const [ox, oz] of [[-w / 4, -d / 4], [w / 4, d / 4]]) {
      bucketAdd(acMat, boxGeo, xform(x + ox, h + 1, z + oz, 0, 1.6, 1, 1.2),
        { castShadow: true });
    }
    // Balconies on the street face (every ~9 m up).
    const bx = face === '-x' ? x - w / 2 - 0.4 : face === '+x' ? x + w / 2 + 0.4 : x;
    const bz = face === '-z' ? z - d / 2 - 0.4 : face === '+z' ? z + d / 2 + 0.4 : z;
    for (let by = 8; by < h - 4; by += 9) {
      bucketAdd(balcMat, boxGeo,
        xform(bx, by, bz, 0,
          face === '-x' || face === '+x' ? 1.2 : 4, 0.25,
          face === '-x' || face === '+x' ? 4 : 1.2));
    }
  }
  addRoofDetail(-24, -24, 16, 32, 16, '+x');
  addRoofDetail(24, 24, 14, 28, 14, '-x');

  // "GRAND CITY" gantry across the road at z = -52 (as in Test 1).
  (function gantry() {
    const gantryPoleGeo = new THREE.CylinderGeometry(0.18, 0.18, 7.5, 8);
    for (const s of [-1, 1]) {
      bucketAdd(poleMat, gantryPoleGeo, xform(s * 5.6, 3.75, -52),
        { castShadow: true });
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
  const stallCounterMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  const awningPinkMat = new THREE.MeshStandardMaterial({ map: awningPink, roughness: 0.8, side: THREE.DoubleSide });
  const awningGoldMat = new THREE.MeshStandardMaterial({ map: awningGold, roughness: 0.8, side: THREE.DoubleSide });
  const stallGoodsMats = [0xff5b6e, 0x7dff5e, 0xffa94d, 0x00e5ff, 0xc77dff].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const stallAwningGeo = new THREE.PlaneGeometry(3.4, 2);
  const stallPostGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6);
  for (let i = 0; i < 10; i++) {
    // Merged: 10 stalls × 9 meshes → 9 merged meshes (counter, awning ×2,
    // posts, goods ×5 buckets).
    const sx = -148 + (i % 5) * 12;
    const sz = i < 5 ? -13 : 13;
    bucketAdd(stallCounterMat, boxGeo, xform(sx, 0.5, sz, 0, 3, 1, 1.6),
      { castShadow: true });
    bucketAdd(i % 2 ? awningPinkMat : awningGoldMat, stallAwningGeo,
      xform(sx, 2.4, sz, 0, 1, 1, 1, -Math.PI / 2 + 0.25, 0));
    for (let p = 0; p < 4; p++) {
      bucketAdd(poleMat, stallPostGeo,
        xform(sx + (p % 2 ? 1.5 : -1.5), 1.2, sz + (p < 2 ? 0.8 : -0.8)));
    }
    for (let k = 0; k < 3; k++) {
      bucketAdd(pick(stallGoodsMats), boxGeo,
        xform(sx + (-0.9 + k * 0.9), 1.25, sz, 0, 0.7, 0.5, 0.6));
    }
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
  const beachMat = new THREE.MeshStandardMaterial({ color: 0xe8ddc8, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const bx = -45 + i * 30;
    const s = beachSigns[i];
    addBuilding(bx, 100, rand(12, 16), rand(5, 8), 10,
      beachMat,
      { text: s.t, color: s.c, face: '+z', y: 4, w: 3.2 });
  }
  addSign('BEACH', '#00e5ff', 0, 8, 108, 0, 8);
  // Palm trees on the sand.
  const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 4.5, 7);
  const palmFrondGeo = new THREE.ConeGeometry(0.4, 2.6, 4);
  function addPalm(x, z) {
    // Merged: trunk → trunkMat bucket, 6 fronds → palmLeafMat bucket.
    const tilt = rand(-0.08, 0.08);
    bucketAdd(trunkMat, palmTrunkGeo, xform(x, 2.25, z, 0, 1, 1, 1, 0, tilt),
      { castShadow: true });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      bucketAdd(palmLeafMat, palmFrondGeo,
        xform(x + Math.cos(a) * 0.9, 4.7, z + Math.sin(a) * 0.9,
          0, 1, 1, 1, Math.sin(a) * 1.1, -Math.cos(a) * 1.1),
        { castShadow: true });
    }
  }
  for (let i = 0; i < 12; i++) addPalm(rand(-90, 90), rand(122, 185));
  addPalm(-12, 118); addPalm(12, 118);

  /* ----- Shopping Mall (east, unlocks after Mission 3) ----- */
  const mallMat = new THREE.MeshStandardMaterial({ color: 0x232838, roughness: 0.4, metalness: 0.4 });
  bucketAdd(mallMat, boxGeo, xform(130, 7, -30, 0, 56, 14, 30),
    { castShadow: true, receiveShadow: true });
  // HD: glass curtain wall with a mullion grid (reads as a real mall).
  const mallGlassMat = new THREE.MeshStandardMaterial({
    map: glassTexture(), roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5,
  });
  const mallGlass = new THREE.Mesh(new THREE.PlaneGeometry(50, 9), mallGlassMat);
  mallGlass.position.set(130, 6, -14.8);
  group.add(mallGlass);
  // Gold window strip above the glass.
  bucketAdd(warmWindowMat, new THREE.PlaneGeometry(50, 2), xform(130, 11.5, -14.8));
  // HD: main entrance — double glass doors + canopy slab + 2 columns.
  const mallDoorMat = new THREE.MeshStandardMaterial({ color: 0x0e2233, roughness: 0.05, metalness: 0.9 });
  bucketAdd(mallDoorMat, new THREE.PlaneGeometry(5, 4.5), xform(130, 2.4, -14.75));
  const mallCanopyMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.7 });
  bucketAdd(mallCanopyMat, boxGeo, xform(130, 5.2, -13.6, 0, 9, 0.4, 3),
    { castShadow: true });
  const mallColGeo = new THREE.CylinderGeometry(0.25, 0.25, 5.2, 8);
  for (const s of [-1, 1]) {
    bucketAdd(poleMat, mallColGeo, xform(130 + s * 4, 2.6, -12.6),
      { castShadow: true });
  }
  // HD: huge front sign (12 m, with sub-text) + the back sign.
  addSign('SHOPPING MALL', '#00e5ff', 130, 15.5, -14.6, 0, 12, 'OPEN 24 HRS');
  addSign('SHOPPING MALL', '#ffd27a', 130, 7.5, 9.5, Math.PI, 8);
  // HD: side service door + loading bay on the west face.
  const mallServiceMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.8 });
  bucketAdd(mallServiceMat, new THREE.PlaneGeometry(3, 3.5),
    xform(101.8, 1.8, -30, -Math.PI / 2));
  // Loading bay slab + planters share the curb concrete (0x55555e).
  bucketAdd(curbMat, boxGeo, xform(100, 0.15, -30, 0, 6, 0.3, 8));
  // HD: planters (green shrubs in concrete boxes) along the front.
  const shrubGeo = new THREE.IcosahedronGeometry(0.9, 0);
  for (const px of [108, 122, 138, 152]) {
    bucketAdd(curbMat, boxGeo, xform(px, 0.35, -11.5, 0, 2.2, 0.7, 1.2),
      { castShadow: true });
    bucketAdd(treeLeafMat, shrubGeo, xform(px, 1.2, -11.5, 0, 1, 0.75, 1),
      { castShadow: true });
  }
  // Parking-lot markings + parked cars (glossy paint, wheels, sloped hood).
  const parkLineMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
  const parkLineGeo = new THREE.BoxGeometry(0.15, 0.02, 5);
  for (let i = 0; i < 8; i++) {
    bucketAdd(parkLineMat, parkLineGeo, xform(102 + i * 8, 0.03, 28));
  }
  const parkedColors = [0xc40000, 0x1a5cff, 0xffd27a, 0xdddddd, 0x21e04c, 0xff2d95];
  const parkedCarBodyGeo = new THREE.BoxGeometry(1.8, 0.55, 4.0);
  const parkedCarTopGeo = new THREE.BoxGeometry(1.5, 0.45, 1.9);
  const parkedWheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.3, 12);
  const parkedTyreMat = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 });
  const parkedHoodGeo = new THREE.BoxGeometry(1.6, 0.08, 0.9);
  const parkedCarSpecs = []; // { x, z, rotY, color } — bodies/hoods instanced below
  function addParkedCar(x, z, color, rotY = 0) {
    // GTA research §6 (InstancedMesh): the 10 parked cars share ONE body
    // geometry + ONE hood geometry — one InstancedMesh each (2 draw calls
    // instead of 20), with per-instance colour for the paint. Wheels + roof
    // tops merge into 2 buckets (as before).
    parkedCarSpecs.push({ x, z, rotY, color });
    bucketAdd(darkWindowMat, parkedCarTopGeo, place(x, z, rotY, 1, 0, 0.95, -0.2),
      { castShadow: true });
    for (const [wx, wz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
      bucketAdd(parkedTyreMat, parkedWheelGeo,
        place(x, z, rotY, 1, wx, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2),
        { castShadow: true });
    }
  }
  for (let i = 0; i < 6; i++) {
    addParkedCar(106 + i * 8, 28, parkedColors[i], i % 2 ? 0.04 : -0.04);
  }
  // HD: 4 more parked cars — mall link road + village approach.
  addParkedCar(124, -10, 0x8a5a44, 0);
  addParkedCar(136, 10, 0x2f6fd0, 0.1);
  addParkedCar(-10, -100, 0xffc400, 0.2);
  addParkedCar(10, -100, 0x21e04c, -0.15);
  // Build the two InstancedMeshes (white base material × per-instance paint).
  (function buildParkedCars() {
    const n = parkedCarSpecs.length;
    const instBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.28, metalness: 0.85,
      clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
    });
    const bodies = new THREE.InstancedMesh(parkedCarBodyGeo, instBodyMat, n);
    const hoods = new THREE.InstancedMesh(parkedHoodGeo, instBodyMat, n);
    const col = new THREE.Color();
    parkedCarSpecs.forEach((spec, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spec.rotY, 0));
      bodies.setMatrixAt(i, new THREE.Matrix4().compose(
        new THREE.Vector3(spec.x, 0.5, spec.z), q, new THREE.Vector3(1, 1, 1)));
      const hoodLocal = new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0.72, 1.6),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.21, 0, 0)),
        new THREE.Vector3(1, 1, 1));
      hoods.setMatrixAt(i, new THREE.Matrix4().compose(
        new THREE.Vector3(spec.x, 0, spec.z), q, new THREE.Vector3(1, 1, 1)).multiply(hoodLocal));
      col.set(spec.color);
      bodies.setColorAt(i, col);
      hoods.setColorAt(i, col);
    });
    bodies.castShadow = true; hoods.castShadow = true;
    bodies.instanceMatrix.needsUpdate = true;
    hoods.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    if (hoods.instanceColor) hoods.instanceColor.needsUpdate = true;
    group.add(bodies);
    group.add(hoods);
  })();

  /* ----- Village (north, unlocks after Mission 4) ----- */
  // HD: house materials hoisted once — every house shares these buckets.
  const houseDoorMat = new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.9 });
  const houseChimneyMat = new THREE.MeshStandardMaterial({ color: 0x7a4a3a, roughness: 0.95 });
  const housePorchMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 });
  const houseShutterMat = new THREE.MeshStandardMaterial({ color: 0x2c4a2c, roughness: 0.9 });
  const houseStepMat = new THREE.MeshStandardMaterial({ color: 0x77777f, roughness: 0.95 });
  const houseWinGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const houseDoorGeo = new THREE.PlaneGeometry(1.1, 2);
  const houseBushGeo = new THREE.IcosahedronGeometry(0.7, 0);
  const housePostGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.2, 6);
  function addHouse(x, z, rotY = null) {
    // Merged: ~15 meshes per house → 13 shared buckets for the whole village.
    const gry = rotY !== null ? rotY : rand(-0.15, 0.15);
    const w = rand(6, 8), h = rand(3.4, 4.4), d = rand(6, 8);
    bucketAdd(pick(houseWallMats), boxGeo, place(x, z, gry, 1, 0, h / 2, 0, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    // Pitched roof (4-sided pyramid).
    const roofH = rand(1.8, 2.6);
    bucketAdd(roofMat, new THREE.ConeGeometry(w * 0.72, roofH, 4),
      place(x, z, gry, 1, 0, h + 1.0, 0, Math.PI / 4, 1, 1, d / w),
      { castShadow: true });
    // Warm lit windows + door.
    for (const wx of [-1.2, 1.2]) {
      bucketAdd(warmWindowMat, houseWinGeo, place(x, z, gry, 1, wx, 1.8, d / 2 + 0.02));
    }
    bucketAdd(houseDoorMat, houseDoorGeo, place(x, z, gry, 1, 0, 1, d / 2 + 0.02));
    // HD: chimney, porch (slab + roof + posts), shutters, door step, garden.
    bucketAdd(houseChimneyMat, boxGeo, place(x, z, gry, 1, w / 4, h + 1.6, -d / 5, 0, 0.7, 1.6, 0.7),
      { castShadow: true });
    bucketAdd(housePorchMat, boxGeo, place(x, z, gry, 1, 0, 0.09, d / 2 + 0.7, 0, 2.6, 0.18, 1.4),
      { castShadow: true, receiveShadow: true });
    bucketAdd(roofMat, boxGeo, place(x, z, gry, 1, 0, 2.3, d / 2 + 0.7, 0, 2.8, 0.15, 1.6),
      { castShadow: true });
    for (const s of [-1, 1]) {
      bucketAdd(poleMat, housePostGeo, place(x, z, gry, 1, s * 1.1, 1.1, d / 2 + 1.2),
        { castShadow: true });
    }
    // Shutters beside each window.
    for (const wx of [-1.2, 1.2]) {
      for (const s of [-1, 1]) {
        bucketAdd(houseShutterMat, boxGeo,
          place(x, z, gry, 1, wx + s * 0.62, 1.8, d / 2 + 0.03, 0, 0.28, 1.0, 0.06));
      }
    }
    // Door step + a garden bush.
    bucketAdd(houseStepMat, boxGeo, place(x, z, gry, 1, 0, 0.09, d / 2 + 0.4, 0, 1.6, 0.18, 0.8));
    bucketAdd(treeLeafMat, houseBushGeo,
      place(x, z, gry, 1, -w / 2 - 0.6, 0.6, d / 2 - 1, 0, 1, 0.8, 1),
      { castShadow: true });
  }
  for (let gx = -48; gx <= 48; gx += 16) {
    for (let gz = -178; gz <= -112; gz += 16) {
      if (Math.abs(gx) < 11) continue; // keep the NS avenue clear
      if (Math.random() < 0.25) continue; // gaps = yards / gardens
      addHouse(gx + rand(-2, 2), gz + rand(-2, 2));
    }
  }
  // HD: the player's SAFEHOUSE house (index.html ZONES.safehouse, (-9, 72))
  // — a proper house with a pitched roof by the road south of Downtown,
  // door facing the road, so the safehouse zone has a real home, not just
  // a floating sign. (The zone moved here from (-6,-14) — it sat on the
  // spawn sightline and its sign overlapped the GRAND CITY gantry.)
  addHouse(-12, 72, Math.PI / 2);
  // Village trees.
  const villageTrunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.2, 7);
  const villageLeafGeo = new THREE.IcosahedronGeometry(1.8, 0);
  function addTree(x, z) {
    // Merged: trunk → trunkMat bucket, 2 canopies → treeLeafMat bucket.
    bucketAdd(trunkMat, villageTrunkGeo, xform(x, 1.1, z), { castShadow: true });
    bucketAdd(treeLeafMat, villageLeafGeo, xform(x, 3.2, z), { castShadow: true });
    bucketAdd(treeLeafMat, villageLeafGeo, xform(x + 0.55, 4.1, z + 0.3, 0, 0.6, 0.6, 0.6),
      { castShadow: true });
  }
  for (let i = 0; i < 14; i++) addTree(rand(-70, 70), rand(-185, -105));
  for (let i = 0; i < 6; i++) addTree(rand(-60, 60), rand(60, 95)); // a few near the beach road
  addSign('VILLAGE', '#ffd27a', 0, 7.5, -104, 0, 8);
  // Village dirt paths (crossing the grass).
  groundPad(0, -145, 8, 80, 0x6b5232, 0.014);
  groundPad(-24, -145, 44, 6, 0x6b5232, 0.014);
  groundPad(24, -145, 44, 6, 0x6b5232, 0.014);

  /* ---------- HD: far skyline silhouette ring ----------
     Cheap dark towers beyond the map edge — flat colour, no texture,
     fog does the work. The city feels big instead of ending at a void. */
  (function addSkyline() {
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x11131f, roughness: 1 });
    const skyGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand(-0.1, 0.1);
      const r = rand(215, 245);
      const h = rand(30, 60);
      const w = rand(18, 30);
      // Merged: 14 far towers → 1 mesh.
      bucketAdd(skyMat, skyGeo,
        xform(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r, rand(0, Math.PI), w, h, w));
    }
  })();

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
    // Merged: trunk → trunkMat, canopies → one of the 3 leaf buckets.
    // Group scale/rotation are baked into the matrix via place().
    const gs = rand(0.85, 1.25);
    const gry = rand(0, Math.PI * 2);
    bucketAdd(trunkMat, streetTrunkGeo, place(x, z, gry, gs, 0, 1.2, 0),
      { castShadow: true });
    bucketAdd(pick(streetLeafMats), streetLeafGeo, place(x, z, gry, gs, 0, 3.4, 0),
      { castShadow: true });
    bucketAdd(pick(streetLeafMats), streetLeafGeo,
      place(x, z, gry, gs, 0.55, 4.3, 0.3, 0, 0.62, 0.62, 0.62),
      { castShadow: true });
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
     HD: sphere heads with painted faces (male / female / elder), hair
     variants (short / cap / long / bun), open-jacket variants, varied
     trousers, blob contact shadows — people that read as people, not
     blank mannequins. 28 total: 23 walking + 2 chatting pairs + 1 sitting. */
  const npcSkinColors = [0xc98d64, 0xd9a077, 0x8a5a3b];
  const npcSkinMats = npcSkinColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const npcPantsMats = [0x2c3e50, 0x3a2c22, 0x1a2a3a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const npcJacketMats = [0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHairMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const npcHairGreyMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.9 });
  const npcShirtMats = [0xe74c3c, 0x3498db, 0x2ecc71, 0xf1c40f, 0x9b59b6, 0xe67e22, 0x1abc9c, 0xecf0f1, 0xff6b9d, 0x00b8a9]
    .map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const npcHeadGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const npcFaceGeo = new THREE.SphereGeometry(0.147, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62);
  const npcHairCapGeo = new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const npcs = [];
  function makeNPC(shirtMat) {
    const npc = new THREE.Group();
    const variant = pick(['male', 'male', 'female', 'elder']);
    const skinIdx = Math.floor(Math.random() * npcSkinColors.length);
    const skinMat = npcSkinMats[skinIdx];
    const pantsMat = pick(npcPantsMats);
    const torso = new THREE.Mesh(boxGeo, shirtMat);
    torso.scale.set(0.5, 0.62, 0.28); torso.position.y = 1.06; torso.castShadow = true;
    npc.add(torso);
    // Open-jacket variant: two front panels over the shirt.
    if (Math.random() < 0.4) {
      const jm = pick(npcJacketMats);
      for (const s of [-1, 1]) {
        const panel = new THREE.Mesh(boxGeo, jm);
        panel.scale.set(0.14, 0.5, 0.03);
        panel.position.set(s * 0.15, 1.08, 0.15);
        npc.add(panel);
      }
    }
    // HD: sphere head + curved face plate (painted face, same skin tone).
    const head = new THREE.Mesh(npcHeadGeo, skinMat);
    head.scale.y = 1.1; head.position.y = 1.55; head.castShadow = true;
    npc.add(head);
    const faceMat = new THREE.MeshStandardMaterial({
      map: npcFaceTexture(variant, npcSkinColors[skinIdx]), roughness: 0.8,
    });
    const face = new THREE.Mesh(npcFaceGeo, faceMat);
    face.scale.y = 1.1; face.position.y = 1.55;
    npc.add(face);
    // Hair variants: short cap / cap with brim / long / bun.
    const hairStyle = pick(['short', 'short', 'cap', 'long', 'bun']);
    const hairMat = variant === 'elder' ? npcHairGreyMat : npcHairMat;
    const cap = new THREE.Mesh(npcHairCapGeo, hairMat);
    cap.scale.y = 1.1; cap.position.y = 1.55;
    npc.add(cap);
    if (hairStyle === 'cap') {
      const brim = new THREE.Mesh(boxGeo, hairMat);
      brim.scale.set(0.3, 0.04, 0.18); brim.position.set(0, 1.68, 0.14);
      npc.add(brim);
    } else if (hairStyle === 'long') {
      const back = new THREE.Mesh(boxGeo, hairMat);
      back.scale.set(0.3, 0.5, 0.08); back.position.set(0, 1.3, -0.15);
      npc.add(back);
    } else if (hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), hairMat);
      bun.position.set(0, 1.74, -0.1);
      npc.add(bun);
    }
    function limb(w, h, d, mat, px, py) {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const m = new THREE.Mesh(boxGeo, mat);
      m.scale.set(w, h, d); m.position.y = -h / 2; m.castShadow = true;
      pivot.add(m);
      npc.add(pivot);
      return pivot;
    }
    const legL = limb(0.18, 0.75, 0.2, pantsMat, -0.13, 0.75);
    const legR = limb(0.18, 0.75, 0.2, pantsMat, 0.13, 0.75);
    const armL = limb(0.13, 0.58, 0.15, shirtMat, -0.32, 1.32);
    const armR = limb(0.13, 0.58, 0.15, shirtMat, 0.32, 1.32);
    // Blob contact shadow grounds the NPC even off the shadow map.
    npc.add(makeBlobShadow(0.45, 0.45, 0.9));
    return { group: npc, legL, legR, armL, armR, head, phase: rand(0, Math.PI * 2) };
  }
  function addNPC(axis, fixed, from, to) {
    const npc = makeNPC(pick(npcShirtMats));
    npcs.push({
      ...npc,
      mode: 'walk',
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
  // HD: 11 more walkers so the streets feel full (23 walking total).
  addNPC('z', -6.5, -150, 150); addNPC('z', 6.5, -150, 150);
  addNPC('x', -6.5, -150, 150); addNPC('x', 6.5, -150, 150);
  addNPC('z', -140, -28, 28); addNPC('z', -110, -28, 28); // bazaar
  addNPC('x', 118, -50, 50); addNPC('x', 106, -50, 50);   // beach
  addNPC('x', 18, 100, 160);                              // mall
  addNPC('z', 24, -178, -112); addNPC('z', -40, -178, -112); // village
  // HD: chatting pairs — two NPCs standing face-to-face, idle sway.
  function addChatPair(x, z, alongX) {
    for (const s of [-1, 1]) {
      const npc = makeNPC(pick(npcShirtMats));
      const px = alongX ? x + s * 0.7 : x;
      const pz = alongX ? z : z + s * 0.7;
      npc.group.position.set(px, 0, pz);
      npc.group.rotation.y = alongX ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0);
      npcs.push({ ...npc, mode: 'chat' });
      group.add(npc.group);
    }
  }
  addChatPair(-20, 40, true);    // downtown, between the tower rows
  addChatPair(-135, -20, false); // bazaar, by the stalls
  // HD: sitting NPC — placed on the downtown bench in the city-life
  // section below (addSitNPC is defined here, called there).
  function addSitNPC(x, z, rotY) {
    const npc = makeNPC(pick(npcShirtMats));
    npc.group.position.set(x, -0.28, z);
    npc.group.rotation.y = rotY;
    npcs.push({ ...npc, mode: 'sit' });
    group.add(npc.group);
  }

  /* ---------- DAY VIEW: parked bikes as street props ---------- */
  // HD: parked bikes (decorative) — round torus wheels with rim discs +
  // headlight, matching the rebuilt City Bike. Merged into buckets.
  const parkedBikeTyreMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const parkedBikeBodyMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.35, metalness: 0.5 });
  const parkedBikeRimMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 });
  const parkedBikeWheelGeo = new THREE.TorusGeometry(0.34, 0.09, 8, 14);
  const parkedBikeRimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10);
  const parkedBikeBarGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6);
  const parkedBikeLightGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const parkedBikeLightMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  function addParkedBike(x, z, rotY) {
    for (const wz of [-0.85, 0.85]) {
      bucketAdd(parkedBikeTyreMat, parkedBikeWheelGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, Math.PI / 2), { castShadow: true });
      bucketAdd(parkedBikeRimMat, parkedBikeRimGeo,
        place(x, z, rotY, 1, 0, 0.34, wz, 0, 1, 1, 1, 0, Math.PI / 2), { castShadow: true });
    }
    bucketAdd(parkedBikeBodyMat, boxGeo, place(x, z, rotY, 1, 0, 0.62, 0, 0, 0.12, 0.12, 1.5),
      { castShadow: true });
    bucketAdd(parkedBikeTyreMat, boxGeo, place(x, z, rotY, 1, 0, 0.78, -0.45, 0, 0.3, 0.08, 0.55));
    bucketAdd(parkedBikeBodyMat, boxGeo, place(x, z, rotY, 1, 0, 0.78, 0.15, 0, 0.34, 0.22, 0.5));
    bucketAdd(parkedBikeTyreMat, parkedBikeBarGeo,
      place(x, z, rotY, 1, 0, 0.95, 0.8, 0, 1, 1, 1, 0, Math.PI / 2));
    bucketAdd(parkedBikeLightMat, parkedBikeLightGeo, place(x, z, rotY, 1, 0, 0.78, 1.0));
  }
  addParkedBike(-20, 110, 0.4);  // beach boardwalk
  addParkedBike(112, 34, -0.3);  // mall parking lot

  /* ---------- HD: traffic lights + traffic signs ---------- */
  // HD: traffic-light materials hoisted — the 3 dot colours are shared.
  const tlHeadMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const tlPoleGeo = new THREE.CylinderGeometry(0.09, 0.11, 4.6, 8);
  const tlDotGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const tlDotRedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(0.25) });
  const tlDotAmberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa500).multiplyScalar(0.25) });
  const tlDotGreenMat = new THREE.MeshBasicMaterial({ color: 0x21e04c });
  function addTrafficLight(x, z, rotY) {
    // Merged: pole → poleMat, head → tlHeadMat, dots → 3 shared dot mats.
    bucketAdd(poleMat, tlPoleGeo, place(x, z, rotY, 1, 0, 2.3, 0),
      { castShadow: true });
    bucketAdd(tlHeadMat, boxGeo, place(x, z, rotY, 1, 0, 4.4, 0, 0, 0.45, 1.1, 0.45),
      { castShadow: true });
    // Three dots: red / amber / green — green lit (static, player direction).
    const dots = [
      [tlDotRedMat, 4.75], [tlDotAmberMat, 4.4], [tlDotGreenMat, 4.05],
    ];
    for (const [mat, dy] of dots) {
      bucketAdd(mat, tlDotGeo, place(x, z, rotY, 1, 0, dy, 0.24));
    }
  }
  addTrafficLight(6.8, -6.8, Math.PI);   // centre junction corner
  addTrafficLight(-6.8, 106.8, 0);      // beach junction corner

  // HD: road-sign materials hoisted once (red/white shared by stop + speed).
  const signPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6);
  const signRedMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.6 });
  const signWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const signStopOuterGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.06, 8);
  const signStopInnerGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 8);
  const signSpeedRingGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16);
  const signSpeedDiscGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.07, 16);
  const oneWayTex = canvasTexture(128, 64, (g) => {
    g.fillStyle = '#1a5cff'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(96, 10); g.lineTo(96, 24); g.lineTo(118, 24); g.lineTo(118, 40);
    g.lineTo(96, 40); g.lineTo(96, 54); g.lineTo(60, 32);
    g.closePath(); g.fill();
  });
  const oneWayMat = new THREE.MeshBasicMaterial({ map: oneWayTex, side: THREE.DoubleSide });
  const oneWayGeo = new THREE.PlaneGeometry(1.2, 0.6);
  function addRoadSign(x, z, rotY, kind) {
    // Merged: pole → poleMat, faces → shared red/white/one-way buckets.
    bucketAdd(poleMat, signPoleGeo, place(x, z, rotY, 1, 0, 1.3, 0),
      { castShadow: true });
    if (kind === 'stop') {
      // Red octagon + white inner octagon.
      bucketAdd(signRedMat, signStopOuterGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
      bucketAdd(signWhiteMat, signStopInnerGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
    } else if (kind === 'speed') {
      // White disc + red ring behind.
      bucketAdd(signRedMat, signSpeedRingGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
      bucketAdd(signWhiteMat, signSpeedDiscGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
    } else { // 'oneway' — blue plate + white arrow (canvas texture).
      bucketAdd(oneWayMat, oneWayGeo, place(x, z, rotY, 1, 0, 2.9, 0));
    }
  }
  addRoadSign(7.5, -12, Math.PI, 'stop');
  addRoadSign(-7.5, 12, 0, 'stop');
  addRoadSign(7.5, 40, Math.PI, 'speed');
  addRoadSign(-7.5, -40, 0, 'speed');
  addRoadSign(7.5, 80, Math.PI, 'oneway');
  addRoadSign(-7.5, -80, 0, 'oneway');

  /* ---------- HD: more city life — shops, bus stop, benches, vendors ---------- */
  // 4 street-level shops on the Downtown avenue (past the tower rows):
  // glass front + awning + readable HD sign with sub-text.
  const shopDefs = [
    { x: 9.5, z: 75, face: '-x', text: 'BAKERY', color: '#ffd27a', sub: 'FRESH BREAD' },
    { x: -9.5, z: -75, face: '+x', text: 'PHARMACY', color: '#00e5ff', sub: 'OPEN 24 HRS' },
    { x: 9.5, z: -80, face: '-x', text: 'MOBILE SHOP', color: '#ff2d95', sub: 'REPAIR' },
    { x: -9.5, z: 80, face: '+x', text: 'JUICE BAR', color: '#21e04c', sub: 'FRESH JUICE' },
  ];
  const shopAwningTex = awningTexture('#ff2d95', '#ffffff');
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 });
  const shopKioskMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.85 });
  const shopGlassMat = new THREE.MeshStandardMaterial({
    map: glassTexture(), roughness: 0.08, metalness: 0.85,
  });
  const shopAwningMat = new THREE.MeshStandardMaterial({ map: shopAwningTex, roughness: 0.8, side: THREE.DoubleSide });
  const shopFrontGeo = new THREE.PlaneGeometry(3, 1.8);
  const shopAwningGeo = new THREE.PlaneGeometry(2.8, 1.2);
  for (const s of shopDefs) {
    // Merged: kiosk → shopKioskMat, glass front → shopGlassMat,
    // awning → shopAwningMat (3 buckets for all 4 shops).
    const fx = s.face === '-x' ? -1.28 : 1.28;
    const fry = s.face === '-x' ? -Math.PI / 2 : Math.PI / 2;
    bucketAdd(shopKioskMat, boxGeo, xform(s.x, 1.5, s.z, 0, 2.5, 3, 3.5),
      { castShadow: true, receiveShadow: true });
    bucketAdd(shopGlassMat, shopFrontGeo, xform(s.x + fx, 1.4, s.z, fry));
    bucketAdd(shopAwningMat, shopAwningGeo,
      xform(s.x + (s.face === '-x' ? -1.4 : 1.4), 3.1, s.z, 0, 1, 1, 1, -Math.PI / 2 + 0.3, 0));
    const sx = s.face === '-x' ? s.x - 1.45 : s.x + 1.45;
    addSign(s.text, s.color, sx, 3.9, s.z, s.face === '-x' ? -Math.PI / 2 : Math.PI / 2, 3.2, s.sub);
  }
  // Bus stop on the EW avenue near Downtown: shelter + bench + sign.
  (function addBusStop() {
    // Merged: roof/back → hoisted mats, posts → poleMat, seat → bench wood.
    const busRoofMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
    const busBackMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.85 });
    const busPostGeo = new THREE.CylinderGeometry(0.07, 0.07, 2.5, 6);
    bucketAdd(busRoofMat, boxGeo, xform(20, 2.5, -9.5, 0, 3.4, 0.15, 1.4),
      { castShadow: true });
    bucketAdd(busBackMat, boxGeo, xform(20, 1.4, -10.1, 0, 3.4, 1.2, 0.1));
    for (const s of [-1, 1]) {
      bucketAdd(poleMat, busPostGeo, xform(20 + s * 1.5, 1.25, -9));
    }
    bucketAdd(benchWoodMat, boxGeo, xform(20, 0.5, -9.4, 0, 3, 0.12, 0.5));
    addSign('BUS STOP', '#00e5ff', 20, 3.1, -9.5, 0, 3.4, '');
  })();
  // Benches (2 Downtown, 1 Beach, 1 Village) — one has a sitting NPC.
  function addBench(x, z, rotY) {
    // Merged: wood → benchWoodMat bucket, legs → poleMat bucket.
    bucketAdd(benchWoodMat, boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5),
      { castShadow: true });
    bucketAdd(benchWoodMat, boxGeo,
      place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0));
    for (const s of [-1, 1]) {
      bucketAdd(poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
    }
  }
  addBench(-9, 30, Math.PI / 2);   // downtown, faces the road — sitting NPC here
  addBench(9, -30, -Math.PI / 2);  // downtown, other side
  addBench(-20, 112, 0);           // beach boardwalk, faces the sea
  addBench(-26, -140, Math.PI / 2); // village path
  addSitNPC(-9, 30, Math.PI / 2);
  // Street vendors: fruit carts in the Bazaar (box + wheels + umbrella).
  const cartBodyMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  const cartWheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10);
  const cartPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6);
  const cartUmbrellaMat = new THREE.MeshStandardMaterial({ color: 0xff5b6e, roughness: 0.8 });
  const cartUmbrellaGeo = new THREE.ConeGeometry(1.3, 0.7, 8);
  const cartFruitMats = [0xff5b6e, 0x7dff5e, 0xffa94d].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  function addFruitCart(x, z, rotY) {
    // Merged: body → cartBodyMat, wheels → trunkMat, pole → poleMat,
    // umbrella → cartUmbrellaMat, fruit → 3 fruit buckets.
    bucketAdd(cartBodyMat, boxGeo, place(x, z, rotY, 1, 0, 0.7, 0, 0, 1.6, 0.9, 1),
      { castShadow: true });
    for (const [wx, wz] of [[-0.6, 0.45], [0.6, 0.45], [-0.6, -0.45], [0.6, -0.45]]) {
      bucketAdd(trunkMat, cartWheelGeo,
        place(x, z, rotY, 1, wx, 0.22, wz, 0, 1, 1, 1, 0, Math.PI / 2));
    }
    bucketAdd(poleMat, cartPoleGeo, place(x, z, rotY, 1, 0, 1.9, 0));
    bucketAdd(cartUmbrellaMat, cartUmbrellaGeo, place(x, z, rotY, 1, 0, 2.9, 0),
      { castShadow: true });
    for (let i = 0; i < 3; i++) {
      bucketAdd(cartFruitMats[i], boxGeo,
        place(x, z, rotY, 1, -0.45 + i * 0.45, 1.28, 0, 0, 0.4, 0.25, 0.4));
    }
  }
  addFruitCart(-138, 20, 0.3);
  addFruitCart(-112, -20, -0.4);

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
    // Merged: 76 lamps × 3 meshes → 3 buckets (pole / head / pool).
    // The 4 real PointLights stay separate (they light the street).
    bucketAdd(lampPoleMat, lampPoleGeo, xform(x, 2.6, z), { castShadow: true });
    bucketAdd(lampHeadMat, lampHeadGeo, xform(x, 5.3, z));
    bucketAdd(poolMat, poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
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
      // HD: day fog thinner (0.0045) so far buildings stay visible but
      // hazed; night stays 0.007, rain 0.011.
      scene.fog.density = weather === 'rain' ? 0.011 : THREE.MathUtils.lerp(0.0045, 0.007, k.lamps);
    }
    hemi.intensity = k.hemi;

    // GTA research §6: baked env map per time-of-day — swap to the dark
    // night env once the lamps are mostly on (dusk/dawn), so night
    // materials are lit by a night sky, not a bright day sky.
    if (dayEnv && nightEnv) scene.environment = k.lamps > 0.5 ? nightEnv : dayEnv;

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
    // Direction from the sun/moon (same for sprites and the shadow light).
    sunDirVec.set(Math.cos(angle) * 120, 25 + elevation * 110, 60).normalize();
    // HD: the shadow light follows the player (texel-snapped focus), so
    // shadows exist at the map edge too — not just at the centre.
    const texel = 120 / (sunMoon.shadow.mapSize.x || 2048);
    const fx = Math.round(focusX / texel) * texel;
    const fz = Math.round(focusZ / texel) * texel;
    sunMoon.target.position.set(fx, 0, fz);
    sunMoon.position.copy(sunMoon.target.position).addScaledVector(sunDirVec, 150);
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
    // Wet-road look: dry day rough (0.9), shinier at night (0.22) so lamps
    // and neon streak on the asphalt, wettest in rain (0.12).
    const wet = rainAmount;
    const nightF = lastK ? lastK.lamps : 0;
    for (const m of roadMats) {
      m.roughness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.9, 0.22, nightF), 0.12, wet);
      m.metalness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.05, 0.35, nightF), 0.45, wet);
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
    if (scene.fog) scene.fog.density = w === 'rain' ? 0.011 : THREE.MathUtils.lerp(0.0045, 0.007, lastK ? lastK.lamps : 0);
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

    // --- NPC pedestrians: walk / chat / sit, with torso bob + head look ---
    for (const n of npcs) {
      if (n.mode === 'sit') {
        // Sitting on a bench: legs folded, gentle idle sway.
        n.legL.rotation.x = -1.35; n.legR.rotation.x = -1.35;
        n.armL.rotation.x = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        n.armR.rotation.x = -Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        continue;
      }
      if (n.mode === 'chat') {
        // Standing face-to-face, chatting: small arm gestures + head nods.
        const ch = Math.sin(elapsed * 1.5 + n.phase);
        n.armL.rotation.x = -0.3 + ch * 0.25;
        n.armR.rotation.x = -0.3 - ch * 0.25;
        if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.2;
        continue;
      }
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
      // HD: torso bob + head look while walking.
      n.group.position.y = Math.abs(Math.sin(n.phase)) * 0.03;
      if (n.head) n.head.rotation.y = Math.sin(n.phase * 0.5) * 0.12;
    }

    // --- Subtle neon flicker at night (one sign at a time, barely visible) ---
    if (neonSignMats.length) {
      const flicker = 0.92 + 0.08 * Math.sin(elapsed * 7.3);
      neonSignMats[Math.floor(elapsed * 0.5) % neonSignMats.length].opacity = flicker;
    }
  }

  // Merge pass (HD/FPS): flush every static bucket into its merged mesh.
  // This runs once, after ALL static construction, before the first frame.
  flushMerges();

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
    setFocus,       // HD: move the shadow frustum to follow the player
    setShadowSize,  // HD: 512 / 1024 / 2048 by graphics quality
    setShadowsEnabled, // MOBILE FIRST (item 9): Low quality = no real shadows
  };
}
