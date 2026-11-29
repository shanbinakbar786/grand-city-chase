/**
 * Grand City Chase — CITY SHARED MODULE (city round, coordinator)
 * ===============================================================
 * Shared canvas textures, materials and helpers for the hand-built city.
 * Extracted verbatim from modules/world.js (HD round) so the 5 city
 * workers (buildings / roads / nature / vehicles / humans) all build
 * against ONE set of textures and materials — no duplicates, no drift.
 *
 * RULES:
 *   - Procedural canvas textures only — NO external files, NO copied assets.
 *   - Materials created here are SHARED: builders use ctx.mats, they do NOT
 *     create a new material per object (that costs draw calls).
 *   - world.js re-exports makeBlobShadow / makeEnvironment /
 *     blobShadowTexture, because characters.js + vehicles.js import
 *     makeBlobShadow from './world.js' and the smoke test imports
 *     makeEnvironment from './world.js'. Do not break those imports.
 */
import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Canvas texture helpers (procedural only — NO external files)        */
/* ------------------------------------------------------------------ */

export function canvasTexture(w, h, draw) {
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
export function facadeTexture(base, litRatio) {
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
export function signTexture(text, color, subText = '') {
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
export function roadTexture() {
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
export function awningTexture(colorA, colorB) {
  return canvasTexture(128, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? colorA : colorB;
      g.fillRect(i * 16, 0, 16, 64);
    }
  });
}

// Gentle waves for the beach water.
export function waterTexture() {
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
export function rainStreakTexture() {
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
export function glassTexture() {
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
export function sidewalkTexture() {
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
export function npcFaceTexture(variant = 'male', skinHex) {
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

// Warm radial pool of light for the ground under a lamp (additive).
export function poolTexture() {
  return canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,217,160,0.85)');
    grad.addColorStop(0.45, 'rgba(255,200,120,0.32)');
    grad.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

// Soft radial glow for the sun / moon sprites.
export function glowTexture(inner, outer) {
  return canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.55, outer);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

// One-way road sign: blue plate + white arrow (canvas texture).
export function oneWayTexture() {
  return canvasTexture(128, 64, (g) => {
    g.fillStyle = '#1a5cff'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(96, 10); g.lineTo(96, 24); g.lineTo(118, 24); g.lineTo(118, 40);
    g.lineTo(96, 40); g.lineTo(96, 54); g.lineTo(60, 32);
    g.closePath(); g.fill();
  });
}

/* ------------------------------------------------------------------ */
/* Blob contact shadow (cheap, always-on)                              */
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

/* ------------------------------------------------------------------ */
/* Procedural sky environment (PMREM)                                  */
/* ------------------------------------------------------------------ */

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
/* Shared materials — ONE set for the whole city                       */
/* ------------------------------------------------------------------ */

// The materials every district shares. Created once per createWorld call
// (so the day/night update loop can mutate facade emissive, lamp heads,
// road wetness on THESE instances). Builders must use ctx.mats — never
// create a duplicate of one of these per object.
//
// Returns:
//   facadeMats, boxGeo, lampPoleGeo, lampHeadGeo,
//   lampPoleMat, lampHeadMat, lampHeadDim, lampHeadLit,
//   poleMat, trunkMat, palmLeafMat, treeLeafMat,
//   roofMat, houseWallMats, warmWindowMat, darkWindowMat,
//   roadTex, roadMats, roadMaterial,
//   sidewalkTex, sidewalkMat,
//   curbMat, poolTex, poolMat, poolGeo
export function createCityMaterials() {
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

  // Sidewalk concrete: light grey slabs + speckle (tiled along sidewalks).
  const sidewalkTex = sidewalkTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x55555e, roughness: 0.95 });

  // Lamp light pools (additive discs on the ground under each lamp).
  const poolTex = poolTexture();
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const poolGeo = new THREE.PlaneGeometry(9, 9);

  return {
    facadeMats, boxGeo, lampPoleGeo, lampHeadGeo,
    lampPoleMat, lampHeadMat, lampHeadDim, lampHeadLit,
    poleMat, trunkMat, palmLeafMat, treeLeafMat,
    roofMat, houseWallMats, warmWindowMat, darkWindowMat,
    roadTex, roadMats, roadMaterial,
    sidewalkTex, sidewalkMat,
    curbMat, poolTex, poolMat, poolGeo,
  };
}
