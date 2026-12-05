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
  t.userData.canvas = c; // ROUND 4: photo enhancement repaints this canvas
  return t;
}

/* ------------------------------------------------------------------ */
/* STADIUM CROWD (R15F W18 — premium stadium rebuild)                  */
/* ------------------------------------------------------------------ */
// Seated crowd figures for the cricket + football stadiums: ONE torso
// box + ONE head per figure, merged into SHARED buckets so a whole
// stand costs 8 draw calls total (6 shirt colours + 2 skin tones),
// not one per figure. Buckets merge per material: torso boxes (indexed)
// go in the shirt buckets, head icosahedrons (NON-indexed) in the skin
// buckets — never mixed, or mergeGeometries skips the bucket.
//   addCrowdFigure(ctx, x, seatY, z, shirtIdx, skinIdx) — seatY is the
//   TOP of the seat row; the figure sits on it (torso centre +0.25,
//   head centre +0.62). No legs: from the field the row in front hides
//   them, and they would double the tris (32 -> 44 per figure).
//   crowdRand(seed) — deterministic mulberry32, so both stadiums build
//   the same crowd every load (no layout drift between runs).
// Cost: 32 tris / figure (torso box 12 + head icosahedron 20).
const _crowdHeadGeo = new THREE.IcosahedronGeometry(0.13, 0);
let _crowdMats = null;
export function getCrowdMats() {
  if (_crowdMats) return _crowdMats;
  const shirtColors = [0xc02020, 0x2060c0, 0xffd23e, 0x2fae4e, 0xe8e8e8, 0xe07b28];
  const skinColors = [0xc98d64, 0x8a5a34];
  _crowdMats = {
    shirt: shirtColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })),
    skin: skinColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
    hair: new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 }), // R29
  };
  return _crowdMats;
}
export function crowdRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function addCrowdFigure(ctx, x, seatY, z, shirtIdx, skinIdx) {
  // R29 (owner robot verdict): was torso box + bare head ball. Now hair
  // cap, neck and arms too — still merged buckets (one extra hair draw
  // call per stand), reads as a seated person, not a robot pawn.
  const mats = getCrowdMats();
  const shirt = mats.shirt[shirtIdx % mats.shirt.length];
  ctx.bucketAdd(shirt, ctx.boxGeo, ctx.xform(x, seatY + 0.25, z, 0, 0.42, 0.5, 0.26));
  ctx.bucketAdd(shirt, ctx.boxGeo, ctx.xform(x - 0.27, seatY + 0.22, z, 0, 0.11, 0.42, 0.13, 0, 0.18));
  ctx.bucketAdd(shirt, ctx.boxGeo, ctx.xform(x + 0.27, seatY + 0.22, z, 0, 0.11, 0.42, 0.13, 0, -0.18));
  ctx.bucketAdd(mats.skin[skinIdx % mats.skin.length], ctx.boxGeo,
    ctx.xform(x, seatY + 0.53, z, 0, 0.12, 0.12, 0.12));
  ctx.bucketAdd(mats.skin[skinIdx % mats.skin.length], _crowdHeadGeo,
    ctx.xform(x, seatY + 0.66, z, 0, 0.92, 1.08, 0.98));
  ctx.bucketAdd(mats.hair, _crowdHeadGeo,
    ctx.xform(x, seatY + 0.72, z, 0, 0.98, 0.72, 1.02));
}

/* ------------------------------------------------------------------ */
/* REAL PHOTO TEXTURES (ROUND 4, worker B) — CC0 photos from Poly     */
/* Haven (https://polyhaven.com — every asset CC0 1.0, licence:       */
/* https://polyhaven.com/license), downloaded once and stored locally  */
/* under assets/textures/ so the game loads them from its own host.   */
/*                                                                      */
/* How it works: every texture below is STILL painted on a canvas      */
/* first (the exact pre-round-4 painting — same colours, same windows, */
/* same markings), so the game looks identical the moment it loads,    */
/* offline, and in the headless harness. When a photo finishes         */
/* downloading (plain `new Image()` — NOT THREE.TextureLoader, whose   */
/* ImageLoader needs document.createElementNS, which the harness stub  */
/* does not provide), the canvas is repainted with the photo as the    */
/* base and the painted details composited back on top, then           */
/* texture.needsUpdate = true. If a photo 404s or the device is       */
/* offline, the painted version simply stays — never a broken texture. */
/*                                                                      */
/* Facades are the delicate case: the windows-only emissive map is     */
/* painted in the SAME pass as the wall, so the two must stay aligned. */
/* The facade painters therefore paint the wall on one canvas and ALL  */
/* window / door / shopfront / parapet detail on a second, transparent */
/* details canvas; the photo repaint redraws only the wall canvas and  */
/* re-composites the details canvas unchanged — the emissive map from  */
/* pass 1 stays valid, and at night still ONLY the windows glow.       */
/* ------------------------------------------------------------------ */

const PHOTO_DIR = 'assets/textures/';

// ROUND 11 (W1 — Low-tier texture scaling): on Low the 1K PBR photos
// (~6.2 MB, decode + GPU upload after boot) are skipped — the painted
// canvas fallback stays, so the game looks the same at a glance but
// loads lighter on a weak phone. QUALITY ONLY: no texture is removed,
// the painted version is the same one the game shows before the photo
// arrives. The flag must be set before createWorld runs (all photo
// fetches start during the world build); a later tier change does not
// re-fetch photos that were skipped.
let _photosEnabled = true;
export function setPhotoEnhancementEnabled(on) { _photosEnabled = on !== false; }
export function photoEnhancementEnabled() { return _photosEnabled; }

// One cached Image per photo file; onLoad fires once it is decoded.
// Safe headless (the harness Image stub fires load async) and offline
// (onerror simply never calls back — the painted fallback stays).
const _photoCache = new Map();
export function loadPhotoImage(file, onLoad) {
  // ROUND 11 (W1): Low tier — never even fetch the photo.
  if (!_photosEnabled) return { img: null, loaded: false, failed: true, waiters: [] };
  const url = PHOTO_DIR + file;
  let e = _photoCache.get(url);
  if (!e) {
    e = { img: null, loaded: false, failed: false, waiters: [] };
    _photoCache.set(url, e);
    try {
      const img = new Image();
      img.onload = () => {
        e.img = img; e.loaded = true;
        const ws = e.waiters; e.waiters = [];
        for (const w of ws) { try { w(img); } catch (err) { /* ignore */ } }
      };
      img.onerror = () => { e.failed = true; e.waiters = []; }; // keep painted fallback
      img.src = url;
    } catch (err) { e.failed = true; /* no Image available: painted fallback stays */ }
  }
  if (e.loaded && e.img) { try { onLoad(e.img); } catch (err) { /* ignore */ } }
  else if (!e.loaded && !e.failed) e.waiters.push(onLoad);
  return e;
}

// Enhance a canvas texture with a photo: when the photo loads, clear
// the canvas, draw the photo (aspect-preserving centre crop — `zoom`
// > 1 uses a smaller centre region, for dense tile photos — so brick
// courses / planks keep real scale instead of stretching), optionally
// tint it toward `tint` (a CSS colour at `tintAlpha`, keeps each
// facade's own colour family), then run `details(g, img)` to re-paint
// the deterministic details (lane lines, ruts, …) on top, and flag the
// texture for re-upload. Until the photo arrives the painted canvas is
// what the game shows. `details` must be transform-self-contained
// (apply its own save/scale/restore) — the helper draws with an
// identity transform.
// ROUND 10 (W6 — brick scale fix): `tile` (number, or [cols, rows])
// draws the same centre-crop in a tile grid instead of once. A 1k
// brick photo holds ~7 courses; drawn once across a 32 m tower face
// each course is ~9 m tall — the giant blurry checkerboard the live
// play check saw. Tiled 8x8 the courses land at ~9 px on the 512 px
// canvas (~0.5 m), the same scale as the painted fallback courses,
// and the normal/roughness companions tile to match (their repeat is
// set where the singleton is built).
export function enhanceCanvasTexture(tex, canvas, photoFile, details, tint, tintAlpha, zoom, tile) {
  loadPhotoImage(photoFile, (img) => {
    const g = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const iw = img.width || W, ih = img.height || H;
    const z = zoom && zoom > 1 ? zoom : 1;
    const scale = Math.max(W / iw, H / ih) * z;
    const sw = W / scale, sh = H / scale;
    const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
    g.clearRect(0, 0, W, H);
    if (tile) {
      const tx = Array.isArray(tile) ? tile[0] : tile;
      const ty = Array.isArray(tile) ? tile[1] : tile;
      for (let j = 0; j < ty; j++) {
        for (let i = 0; i < tx; i++) {
          g.drawImage(img, sx, sy, sw, sh, (i * W) / tx, (j * H) / ty, W / tx, H / ty);
        }
      }
    } else {
      g.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    }
    if (tint && tintAlpha > 0) {
      g.globalAlpha = tintAlpha;
      g.fillStyle = tint;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    if (details) { try { details(g, img); } catch (err) { /* keep photo base */ } }
    g.restore();
    tex.needsUpdate = true;
  });
}

// Which photo backs each facade base colour. Warm/sunny first (GTA 6
// refs: beige/tan varied facades); the tint keeps each base's own
// colour family so neighbouring towers still vary.
// ROUND 8: 4 new 1k bases appended (Poly Haven CC0, 1024x1024):
//   '#6e3a2e' dark red-brown brick, '#7fb8c8' light-blue painted brick
//   (a light facade — helps the "no black towers" goal), '#8a8a80'
//   warm-grey stone, '#b09a7a' warm tan concrete.
export function facadePhotoForBase(base) {
  switch (base) {
    // ROUND 9: brick bases now use the Poly Haven 1k brick_4 PBR set
    // (diffuse + normal + roughness, wired below) instead of the older
    // 512 px brick-red photo — same tint, real 1k brick.
    case '#7a4a3a': case '#c08a68': return { file: 'brick_4_diffuse_1k.jpg', tintAlpha: 0.18 };
    case '#b0704f': return { file: 'brick_4_diffuse_1k.jpg', tintAlpha: 0.28 };
    case '#6e5646': return { file: 'brick-yellow-512.jpg', tintAlpha: 0.30 };
    case '#8a7a5a': return { file: 'plaster-yellow-512.jpg', tintAlpha: 0.22 };
    case '#efe3c8': return { file: 'plaster-cream-512.jpg', tintAlpha: 0.15 };
    case '#e2cda2': return { file: 'plaster-clay-512.jpg', tintAlpha: 0.18 };
    case '#d6b98a': return { file: 'plaster-yellow-512.jpg', tintAlpha: 0.20 };
    case '#dec39c': return { file: 'plaster-clay-512.jpg', tintAlpha: 0.22 };
    case '#6e3a2e': return { file: 'brick_pavement_1k.jpg', tintAlpha: 0.18 };
    case '#7fb8c8': return { file: 'painted_brick_1k.jpg', tintAlpha: 0.15 };
    case '#8a8a80': return { file: 'stone_wall_1k.jpg', tintAlpha: 0.20 };
    case '#b09a7a': return { file: 'concrete_floor_1k.jpg', tintAlpha: 0.20 };
    default: return { file: 'concrete-wall-512.jpg', tintAlpha: 0.35 }; // all grey/slate bases
  }
}

/* ------------------------------------------------------------------ */
/* ROUND 9 PBR (Poly Haven 1k, CC0) — diffuse + normal (GL) +        */
/* roughness, wired through the SAME loader pattern as the Round-4    */
/* photos: painted canvas fallback first (offline / headless the      */
/* game looks identical), photo repaint on load via                  */
/* enhanceCanvasTexture. Normal / rough companions are LINEAR data —  */
/* they must NOT get sRGB, or their values decode wrong. Companions  */
/* are ONE shared instance per surface (cached): every facade / wall  */
/* using the same photo crop shares the one normal + rough texture,   */
/* so the maps stay aligned with the diffuse and cost ~0 extra GPU    */
/* memory. Sizes match the diffuse canvas they pair with, so the      */
/* centre-crop in enhanceCanvasTexture lands identically.            */
/* ------------------------------------------------------------------ */

// One photo-backed canvas texture: painted fallback first, photo
// repaint when it loads. `srgb` true only for colour (diffuse) maps.
function pbrPhotoTexture(file, w, h, fallbackPaint, srgb) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  fallbackPaint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  enhanceCanvasTexture(t, c, file, null);
  return t;
}

// Brick facade PBR (brick_4 1k set) for a 256x512 facade canvas.
// Fallbacks: flat normal + mid-grey rough — offline the facade is
// simply un-bumped, never broken.
let _brickPBR = null;
export function brickFacadePBR() {
  if (_brickPBR) return _brickPBR;
  const normalMap = pbrPhotoTexture('brick_4_nor_gl_1k.jpg', 256, 512, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
  }, false);
  const roughnessMap = pbrPhotoTexture('brick_4_rough_1k.jpg', 256, 512, (g, w, h) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, false);
  // ROUND 10 (W6): the brick diffuse is tiled 8x8 by the facade
  // painters (see enhanceCanvasTexture `tile`), so the companions
  // tile the same way — same crop, same phase, brick relief at the
  // same ~0.5 m course scale instead of one giant blurry slab.
  normalMap.repeat.set(8, 8);
  roughnessMap.repeat.set(8, 8);
  _brickPBR = { normalMap, roughnessMap };
  return _brickPBR;
}

// Plaster wall PBR (beige_wall_001 1k set) for the 256x256 plaster
// canvas (house walls). The diffuse is wired in plasterTexture()
// below; the companions live on the texture's userData.
let _plasterPBR = null;
export function plasterPBR() {
  if (_plasterPBR) return _plasterPBR;
  const normalMap = pbrPhotoTexture('beige_wall_001_nor_gl_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
  }, false);
  const roughnessMap = pbrPhotoTexture('beige_wall_001_rough_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
  }, false);
  _plasterPBR = { normalMap, roughnessMap };
  return _plasterPBR;
}

// Foliage PBR (forest_leaves_02 1k set) for the shared leaf materials
// (treeLeafMat / palmLeafMat). One set, shared by every canopy /
// frond / bush — no per-tree textures. No rough file exists for the
// leaves, so roughness stays on the material (0.8 / 0.85).
let _leavesPBR = null;
export function leavesPBR() {
  if (_leavesPBR) return _leavesPBR;
  const map = pbrPhotoTexture('forest_leaves_02_diffuse_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = '#2d6b34'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.18)';
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 8, 3 + Math.random() * 5, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, true);
  const normalMap = pbrPhotoTexture('forest_leaves_02_nor_gl_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
  }, false);
  // ROUND 10 (W6): drawn once across a whole canopy the leaf photo
  // is one blurry mottled blotch. Tiled 2x2 the leaves read at half
  // scale — finer foliage on canopies, fronds and shrubs alike.
  map.repeat.set(2, 2);
  normalMap.repeat.set(2, 2);
  _leavesPBR = { map, normalMap };
  return _leavesPBR;
}

// Tree-trunk PBR (bark_brown_01 1k set), 256x256. Shared singleton for
// the trees worker (city-nature.js): trunkMat is NOT wired to it here
// on purpose — interiors reuse trunkMat as furniture wood (tables,
// counters, beds, shelves), so a bark map on trunkMat would texture
// every table with bark. The trees worker should apply this set to a
// trunk-specific material instead; this export is the one shared set.
let _barkPBR = null;
export function barkTrunkTextures() {
  if (_barkPBR) return _barkPBR;
  const map = pbrPhotoTexture('bark_brown_01_diffuse_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = '#6b4a2f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { // vertical bark ridges
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.08)';
      g.fillRect(Math.random() * w, 0, 3 + Math.random() * 5, h);
    }
  }, true);
  const normalMap = pbrPhotoTexture('bark_brown_01_nor_gl_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
  }, false);
  const roughnessMap = pbrPhotoTexture('bark_brown_01_rough_1k.jpg', 256, 256, (g, w, h) => {
    g.fillStyle = '#909090'; g.fillRect(0, 0, w, h);
  }, false);
  // ROUND 10 (W6): drawn once over a 2.4 m trunk the bark photo
  // stretches into a blurry mottled smear. Tiled 2x2 the ridges read
  // at half scale — visible bark, not a brown smudge.
  map.repeat.set(2, 2);
  normalMap.repeat.set(2, 2);
  roughnessMap.repeat.set(2, 2);
  _barkPBR = { map, normalMap, roughnessMap };
  return _barkPBR;
}

// Asphalt normal map (asphalt_01_nor_gl_1k, 512x512, linear) for the
// shared road texture. No roughness companion on purpose: world.js
// drives road roughness every frame (dry 0.9 / night 0.22 / rain
// 0.12) and a roughnessMap would multiply — and break — that wet/dry
// look. Exported so Worker W can wire the same normal into the main
// roads (city-roads.js makeRoadTexture); roadTexture() below already
// uses it.
let _asphaltNormal = null;
export function asphaltNormalMap() {
  if (_asphaltNormal) return _asphaltNormal;
  _asphaltNormal = pbrPhotoTexture('asphalt_01_nor_gl_1k.jpg', 512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h);
  }, false);
  return _asphaltNormal;
}

// Building facade: HD 256x512 — coloured base + brick courses, framed
// windows with sills (some curtained / AC units), ground-floor door +
// shopfront, roof parapet line. Windows stay in the SAME 6x14 grid as
// before so the emissive map still lines up with the lit windows.
// ROUND 3 (de-cartoon): the wall is no longer one flat colour —
// large-scale tonal mottling, a vertical sun/dirt gradient (grime at the
// base, sun-bleached top), per-storey tint jitter, rain/dirt streaks
// under the windows, and windows that vary (bright warm, muted curtain,
// pale daylight, cool sky-glass, blinds) instead of one flat gold.
// The returned texture carries its windows-only emissive companion as
// `tex.userData.emissiveMap` (128x256, black except the lit windows):
// at night ONLY the windows glow, the wall stays dark — the old
// emissiveMap===map made the whole wall glow, which read cartoon-flat.
// Return contract unchanged: still returns the one map texture.
export function facadeTexture(base, litRatio) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  let g = c.getContext('2d');
  const bg = g; // base-wall context — g is retargeted to the details canvas below
  const e = document.createElement('canvas');
  e.width = 128; e.height = 256;
  const eg = e.getContext('2d');
  eg.fillStyle = '#000000'; eg.fillRect(0, 0, 128, 256);
  // Muted base: desaturate the flat colour a touch so no facade is a
  // poster-bright flat. (Overlay of the base's own grey at low alpha.)
  g.fillStyle = base; g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(128,128,128,0.10)'; g.fillRect(0, 0, 256, 512);
  // Large-scale tonal mottling (weathered patches, never a flat wall).
  for (let i = 0; i < 26; i++) {
    const light = Math.random() < 0.5;
    g.fillStyle = light ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 448, 22 + Math.random() * 42, 14 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // Vertical gradient: sun-bleached top, dirtier base (ground grime).
  const vgrad = g.createLinearGradient(0, 0, 0, 512);
  vgrad.addColorStop(0, 'rgba(255,255,255,0.07)');
  vgrad.addColorStop(0.55, 'rgba(0,0,0,0)');
  vgrad.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = vgrad; g.fillRect(0, 0, 256, 512);
  // Brick / concrete texture: faint horizontal courses + noise speckle.
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 12; y < 512; y += 18) g.fillRect(0, y, 256, 1);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.10)';
    g.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  // Per-storey tint jitter: each floor band a slightly different tone,
  // so the wall reads as built floor by floor, not one pour.
  for (let y = 16; y < 448; y += 33) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    g.fillRect(0, y, 256, 33);
  }
  // ROUND 4 (photo textures): from here on (parapet, windows, ground
  // floor) everything paints onto a transparent DETAILS canvas, not the
  // wall canvas — so the wall can later be repainted with a photo while
  // the windows / door / shopfront (and the emissive map they align
  // with) stay pixel-identical. Composited onto the wall at the end.
  const d = document.createElement('canvas');
  d.width = 256; d.height = 512;
  g = d.getContext('2d');
  // Roof parapet (top band, darker).
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, 256, 10);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fillRect(0, 10, 256, 2);
  // Windows: 6 cols x 14 rows, same grid as before (x: 8 + col*19, y: 16 + r*34).
  const cols = 6, rows = 14, ww = 13, hh = 20, gx = 8, gy = 16;
  // Varied window glass: most windows are NOT one flat gold. Bright
  // warm (few, lived-in), muted warm curtain, pale daylight, cool
  // sky-reflecting glass, dark blue-grey glass. Only ~1 in 25 is neon.
  const LIT = ['#ffd27a', '#ffca66', '#ffe9a8', '#e8b96a', '#d9a75e', '#f5cf7d'];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      // ROUND 10 (W6): the grid is not perfect — ~5% of windows are
      // blank wall and a quarter sit ±2 px off-column, so the facade
      // reads as built floor by floor, not stamped from one mould.
      if (Math.random() < 0.05) continue;
      const x = gx + col * (ww + 6) + (Math.random() < 0.25 ? Math.round(Math.random() * 4 - 2) : 0),
        y = gy + r * (hh + 14);
      const roll = Math.random();
      // Frame + sill (drawn for every window so the wall reads built).
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(x - 2, y - 2, ww + 4, hh + 4);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x - 2, y + hh + 2, ww + 4, 3); // sill
      let glow = null; // emissive colour for this window, if it glows
      if (roll < litRatio) {
        // Warm, but varied brightness — a dim curtained window is not
        // the same gold as a brightly lit room.
        const shade = LIT[Math.floor(Math.random() * LIT.length)];
        g.fillStyle = shade;
        glow = shade;
      } else if (roll < litRatio + 0.03) {
        g.fillStyle = Math.random() < 0.5 ? '#00b8c9' : '#d12a7d'; // muted neon, rare
      } else if (roll < litRatio + 0.30) {
        // Daylight glass: sky reflection, pale blue-grey — reads as
        // glass in the sun, not a black hole.
        g.fillStyle = ['#7fa8c8', '#a8c4d8', '#8fb0c8'][Math.floor(Math.random() * 3)];
        g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(255,255,255,0.30)';
        g.fillRect(x, y, ww, 4); // sky glint
        // Rain/dirt streak under the sill.
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
        continue;
      } else {
        g.fillStyle = '#1a2436'; // dark glass, blue-grey — never black
        g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(180,210,255,0.28)';
        g.fillRect(x, y, ww, 5); // sky glint on the glass
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
        continue;
      }
      g.fillRect(x, y, ww, hh);
      // Window cross bars (mullions) on lit windows.
      if (roll < litRatio) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + ww / 2 - 1, y, 2, hh);
        g.fillRect(x, y + hh / 2 - 1, ww, 2);
      }
      // Occasional curtain (top half lighter) / AC unit (small grey box)
      // / blinds (horizontal slats) — windows are furnished differently.
      const dress = Math.random();
      if (roll < litRatio && dress < 0.25) {
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x, y, ww, hh * 0.4);
      } else if (roll < litRatio && dress < 0.42) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        for (let by = y + 3; by < y + hh - 2; by += 4) g.fillRect(x, by, ww, 1);
      } else if (Math.random() < 0.12) {
        g.fillStyle = '#8a8f96';
        g.fillRect(x + 2, y + hh - 2, 9, 6);
      }
      // Rain/dirt streak under the sill.
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
      // Emissive companion (half scale): only this lit window glows.
      if (glow) {
        eg.fillStyle = glow;
        eg.fillRect(x / 2, y / 2, ww / 2, hh / 2);
      }
    }
  }
  // Ground grime band at the very base (splash dirt from the street).
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(0, 496, 256, 16);
  // Ground floor: door (centre) + shopfront glass (left/right).
  const gy2 = 512 - 64;
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(0, gy2 - 4, 256, 4); // floor band
  // Shopfront glass left + right — varied panes with a sky glint,
  // not one flat dark slab.
  for (const sx of [12, 160]) {
    g.fillStyle = '#0e2233';
    g.fillRect(sx, gy2 + 6, 84, 52);
    g.fillStyle = 'rgba(140,220,255,0.25)';
    g.fillRect(sx, gy2 + 6, 84, 10);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(sx + 8, gy2 + 18, 20, 30); // interior shelf hint
    g.fillRect(sx + 56, gy2 + 18, 20, 30);
  }
  // Door centre: panelled (two recessed panels + fanlight above).
  g.fillStyle = '#3a2418';
  g.fillRect(108, gy2 + 6, 40, 52);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(112, gy2 + 12, 32, 16);
  g.fillRect(112, gy2 + 32, 32, 16);
  g.fillStyle = 'rgba(255,220,150,0.35)';
  g.fillRect(112, gy2 + 8, 32, 4); // fanlight
  g.fillStyle = '#ffd27a';
  g.fillRect(142, gy2 + 30, 4, 4); // handle
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 2;
  g.strokeRect(108, gy2 + 6, 40, 52);
  bg.drawImage(d, 0, 0); // composite the details onto the wall
  const t = finishFacadeTexture(c, e);
  // ROUND 9 PBR: brick bases carry the brick_4 normal + roughness
  // companions (same photo, same crop — aligned with the diffuse).
  if (base === '#7a4a3a' || base === '#c08a68' || base === '#b0704f') {
    const pbr = brickFacadePBR();
    t.userData.normalMap = pbr.normalMap;
    t.userData.roughnessMap = pbr.roughnessMap;
  }
  // ROUND 4: when the photo loads, repaint ONLY the wall canvas with
  // the photo (tinted toward this base) and re-composite the details.
  // The windows-only emissive map from pass 1 stays valid.
  // ROUND 10 (W6): brick bases tile the photo 8x8 (see
  // enhanceCanvasTexture `tile`) — one draw is ~9 m per course.
  const photo = facadePhotoForBase(base);
  const tileBrick = (base === '#7a4a3a' || base === '#c08a68' || base === '#b0704f') ? 8 : 0;
  enhanceCanvasTexture(t, c, photo.file, (gg) => gg.drawImage(d, 0, 0), base, photo.tintAlpha, undefined, tileBrick);
  return t;
}

// Helper: wrap two painted canvases as map + windows-only emissive map.
// (Kept separate so both facade painters share it.)
function finishFacadeTexture(mapCanvas, emissiveCanvas) {
  const t = new THREE.CanvasTexture(mapCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; // High tier: sharp facades at glancing angles
  const et = new THREE.CanvasTexture(emissiveCanvas);
  et.colorSpace = THREE.SRGBColorSpace;
  t.userData.emissiveMap = et;
  return t;
}

/* ------------------------------------------------------------------ */
/* ROUND 9 facade painters (Worker B) — real-world reads, same       */
/* contract as facadeTexture: one 256x512 map + a windows-only       */
/* emissive companion on `tex.userData.emissiveMap`, same 512x192    */
/* sign contract. No new texture per building — one painter per      */
/* facade STYLE, shared by every building of that style.             */
/* ------------------------------------------------------------------ */

const R9_LIT = ['#ffd27a', '#ffca66', '#ffe9a8', '#e8b96a', '#d9a75e', '#f5cf7d'];
const R9_DAY = ['#7fa8c8', '#a8c4d8', '#8fb0c8'];

// One window, painted on the details ctx `g` (+ emissive `eg`, half
// scale): dark frame + pale sill, then glass that varies — warm lit
// (varied brightness, mullion cross, curtain / blinds / AC dressing),
// pale daylight sky-glass, or dark blue-grey glass with a sky glint.
// Rain/dirt streak under the sill. Only lit windows land on the
// emissive map, so at night ONLY the windows glow.
function paintFacadeWindow(g, eg, x, y, ww, hh, litRatio, opts = {}) {
  g.fillStyle = 'rgba(0,0,0,0.50)';
  g.fillRect(x - 2, y - 2, ww + 4, hh + 4);
  g.fillStyle = 'rgba(255,255,255,0.20)';
  g.fillRect(x - 2, y + hh + 2, ww + 4, 3); // sill
  const roll = Math.random();
  let glow = null;
  if (roll < litRatio) {
    const shade = R9_LIT[(Math.random() * R9_LIT.length) | 0];
    g.fillStyle = shade;
    glow = shade;
  } else if (roll < litRatio + 0.03) {
    g.fillStyle = Math.random() < 0.5 ? '#00b8c9' : '#d12a7d'; // muted neon, rare
  } else if (roll < litRatio + 0.30) {
    g.fillStyle = R9_DAY[(Math.random() * R9_DAY.length) | 0];
    g.fillRect(x, y, ww, hh);
    g.fillStyle = 'rgba(255,255,255,0.30)';
    g.fillRect(x, y, ww, 4); // sky glint
    g.fillStyle = 'rgba(0,0,0,0.10)';
    g.fillRect(x + 2, y + hh + 5, 3, 10 + Math.random() * 10);
    return;
  } else {
    g.fillStyle = '#1a2436'; // dark glass, blue-grey — never black
    g.fillRect(x, y, ww, hh);
    g.fillStyle = 'rgba(180,210,255,0.28)';
    g.fillRect(x, y, ww, 5); // sky glint on the glass
    g.fillStyle = 'rgba(0,0,0,0.10)';
    g.fillRect(x + 2, y + hh + 5, 3, 10 + Math.random() * 10);
    return;
  }
  g.fillRect(x, y, ww, hh);
  // Mullion cross on lit windows.
  if (opts.mullion !== false) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x + ww / 2 - 1, y, 2, hh);
    g.fillRect(x, y + hh / 2 - 1, ww, 2);
  }
  // Furnished differently: curtain (top half lighter) / blinds /
  // AC unit under the window.
  const dress = Math.random();
  if (dress < 0.22) {
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(x, y, ww, hh * 0.4);
  } else if (dress < 0.38) {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let by = y + 3; by < y + hh - 2; by += 4) g.fillRect(x, by, ww, 1);
  } else if (opts.ac !== false && Math.random() < 0.12) {
    g.fillStyle = '#8a8f96';
    g.fillRect(x + 2, y + hh - 2, 9, 6);
  }
  // Louvre shutters flanking the window (brick / plaster styles).
  if (opts.shutters && Math.random() < 0.5) {
    g.fillStyle = '#33503a';
    g.fillRect(x - 9, y, 6, hh);
    g.fillRect(x + ww + 3, y, 6, hh);
  }
  // Rain/dirt streak under the sill.
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.fillRect(x + 2, y + hh + 5, 3, 10 + Math.random() * 10);
  if (glow) {
    eg.fillStyle = glow;
    eg.fillRect(x / 2, y / 2, ww / 2, hh / 2);
  }
}

// Ground floor shared by the brick / concrete painters: fascia band +
// glass shopfront (left/right, varied panes + shelf hints) + panelled
// door with fanlight — the same street-level layout as facadeTexture,
// so the shopfront texture and the 3D shopfront geometry line up.
function paintShopfrontGround(g) {
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, 448, 256, 18);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(0, 466, 256, 2);
  for (const sx of [12, 156]) {
    g.fillStyle = '#0e2233';
    g.fillRect(sx, 474, 88, 34);
    g.fillStyle = 'rgba(140,220,255,0.28)';
    g.fillRect(sx, 474, 88, 9);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(sx + 8, 486, 18, 16); // shelf hint
    g.fillRect(sx + 62, 486, 18, 16);
    g.strokeStyle = 'rgba(255,255,255,0.30)';
    g.lineWidth = 2;
    g.strokeRect(sx, 474, 88, 34);
  }
  // Panelled door with fanlight.
  g.fillStyle = '#3a2418';
  g.fillRect(108, 472, 40, 36);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(112, 478, 32, 12);
  g.fillRect(112, 492, 32, 12);
  g.fillStyle = 'rgba(255,220,150,0.35)';
  g.fillRect(112, 474, 32, 3); // fanlight
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.strokeRect(108, 472, 40, 36);
  g.fillStyle = '#ffd27a';
  g.fillRect(142, 496, 4, 4); // handle
}

// Weathering shared by the brick / concrete walls: large tonal
// mottling, sun-bleached top, dirtier base, speckle.
function paintWallWeathering(g) {
  for (let i = 0; i < 26; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 448, 22 + Math.random() * 42, 14 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const vgrad = g.createLinearGradient(0, 0, 0, 512);
  vgrad.addColorStop(0, 'rgba(255,255,255,0.07)');
  vgrad.addColorStop(0.55, 'rgba(0,0,0,0)');
  vgrad.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = vgrad; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.09)';
    g.fillRect(Math.random() * 256, Math.random() * 448, 2, 2);
  }
}

// Brick facade: running-bond brick courses (alternate rows offset,
// per-brick tint jitter, dark mortar lines), stone lintels over every
// window, shuttered windows, shopfront ground floor. Photo-enhanced
// with the brick photo for this base, like facadeTexture.
export function brickFacadeTexture(base, litRatio) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const bg = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = 128; e.height = 256;
  const eg = e.getContext('2d');
  eg.fillStyle = '#000000'; eg.fillRect(0, 0, 128, 256);
  bg.fillStyle = base; bg.fillRect(0, 0, 256, 512);
  bg.fillStyle = 'rgba(128,128,128,0.10)'; bg.fillRect(0, 0, 256, 512);
  // Running bond: courses 9 px, bricks 32 px, alternate rows offset 16.
  for (let y = 10, row = 0; y < 448; y += 9, row++) {
    const off = row % 2 ? 16 : 0;
    for (let x = -32; x < 256; x += 32) {
      bg.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      bg.fillRect(x + off, y, 30, 7);
    }
    bg.fillStyle = 'rgba(0,0,0,0.20)';
    bg.fillRect(0, y + 7, 256, 2); // mortar line
  }
  paintWallWeathering(bg);
  // Per-storey tint jitter.
  for (let y = 16; y < 448; y += 33) {
    bg.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    bg.fillRect(0, y, 256, 33);
  }
  const d = document.createElement('canvas');
  d.width = 256; d.height = 512;
  const g = d.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, 256, 10); // parapet
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fillRect(0, 10, 256, 2);
  for (let r = 0; r < 13; r++) {
    const y = 16 + r * 33;
    for (let col = 0; col < 5; col++) {
      // ROUND 10 (W6): same grid-break as facadeTexture — ~5% of
      // windows are blank wall, a quarter sit ±2 px off-column.
      if (Math.random() < 0.05) continue;
      const x = 10 + col * 48 + (Math.random() < 0.25 ? Math.round(Math.random() * 4 - 2) : 0);
      const hh = r === 12 ? 16 : 22; // shorter attic windows
      // Stone lintel above the window.
      g.fillStyle = 'rgba(230,220,200,0.55)';
      g.fillRect(x - 3, y - 7, 36, 4);
      paintFacadeWindow(g, eg, x, y, 30, hh, litRatio, { shutters: true });
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(0, 496, 256, 16); // ground grime band
  paintShopfrontGround(g);
  bg.drawImage(d, 0, 0);
  const t = finishFacadeTexture(c, e);
  // ROUND 9 PBR: brick_4 normal + roughness companions (same photo,
  // same crop — aligned with the brick diffuse).
  const pbr = brickFacadePBR();
  t.userData.normalMap = pbr.normalMap;
  t.userData.roughnessMap = pbr.roughnessMap;
  const photo = facadePhotoForBase(base);
  // ROUND 10 (W6): tile the brick photo 8x8 (see enhanceCanvasTexture
  // `tile`) — drawn once, each course is ~9 m tall on the wall.
  enhanceCanvasTexture(t, c, photo.file, (gg) => gg.drawImage(d, 0, 0), base, photo.tintAlpha, undefined, 8);
  return t;
}

// Glass curtain-wall facade: a real glass tower, not a dark slab.
// 8 x 12 panes with varied reflections (sky-bright, deep glass, dim
// interior, a few warm-lit), pale mullions, floor-slab lines every 3
// rows, a diagonal sun glint, reflected silhouettes at the base, and
// a full-height glass entrance at street level. NO photo enhancement:
// a concrete/brick photo would ruin the glass.
export function glassFacadeTexture(base, litRatio) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const bg = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = 128; e.height = 256;
  const eg = e.getContext('2d');
  eg.fillStyle = '#000000'; eg.fillRect(0, 0, 128, 256);
  // Wall base: the base hue, darkened toward glass by a navy overlay.
  bg.fillStyle = base; bg.fillRect(0, 0, 256, 512);
  const wgrad = bg.createLinearGradient(0, 0, 0, 512);
  wgrad.addColorStop(0, 'rgba(10,20,32,0.55)');
  wgrad.addColorStop(0.5, 'rgba(10,20,32,0.78)');
  wgrad.addColorStop(1, 'rgba(6,12,20,0.88)');
  bg.fillStyle = wgrad; bg.fillRect(0, 0, 256, 512);
  const d = document.createElement('canvas');
  d.width = 256; d.height = 512;
  const g = d.getContext('2d');
  // Panes: 8 cols x 12 rows (28 x 36 px + 4 px mullion gaps).
  for (let r = 0; r < 12; r++) {
    for (let col = 0; col < 8; col++) {
      const x = 6 + col * 31, y = 10 + r * 37, ww = 27, hh = 33;
      const roll = Math.random();
      if (roll < litRatio * 0.35) {
        const shade = R9_LIT[(Math.random() * R9_LIT.length) | 0];
        g.fillStyle = shade;
        g.fillRect(x, y, ww, hh);
        eg.fillStyle = shade;
        eg.fillRect(x / 2, y / 2, ww / 2, hh / 2);
      } else if (roll < 0.55) {
        g.fillStyle = ['#9dbfd8', '#b8d2e8', '#8fb0c8'][(Math.random() * 3) | 0];
        g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x, y, ww, 5); // sky glint
      } else if (roll < 0.82) {
        g.fillStyle = ['#12233a', '#0e1e30', '#16283e'][(Math.random() * 3) | 0];
        g.fillRect(x, y, ww, hh);
        g.fillStyle = 'rgba(180,210,255,0.20)';
        g.fillRect(x, y, ww, 4);
      } else {
        g.fillStyle = '#3a2f22'; // dim interior
        g.fillRect(x, y, ww, hh);
      }
      // Mullion cross on lit panes.
      if (roll < litRatio * 0.35) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + ww / 2 - 1, y, 2, hh);
        g.fillRect(x, y + hh / 2 - 1, ww, 2);
      }
    }
    // Floor-slab line every 3 rows: pale slab edge + shadow under it.
    if (r % 3 === 2) {
      const sy = 10 + (r + 1) * 37 - 2;
      g.fillStyle = 'rgba(220,225,230,0.55)';
      g.fillRect(0, sy, 256, 3);
      g.fillStyle = 'rgba(0,0,0,0.30)';
      g.fillRect(0, sy + 3, 256, 2);
    }
  }
  // Mullion grid over the panes.
  g.fillStyle = 'rgba(200,210,220,0.85)';
  for (let x = 2; x <= 256; x += 31) g.fillRect(x, 0, 2, 448);
  for (let y = 6; y <= 448; y += 37) g.fillRect(0, y, 256, 2);
  // Diagonal sun glint across the glass.
  g.fillStyle = 'rgba(200,230,255,0.14)';
  g.beginPath();
  g.moveTo(150, 0); g.lineTo(210, 0); g.lineTo(90, 448); g.lineTo(30, 448);
  g.closePath(); g.fill();
  // Faint reflected building silhouettes along the base.
  g.fillStyle = 'rgba(0,0,0,0.30)';
  for (let bx = 0; bx < 256; bx += 48) {
    const bh = 16 + Math.random() * 24;
    g.fillRect(bx, 448 - bh, 30, bh);
  }
  // Ground floor: full-height glass entrance, door frames centre.
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(0, 448, 256, 6);
  g.fillStyle = '#0e2233';
  g.fillRect(8, 454, 240, 58);
  g.fillStyle = 'rgba(140,220,255,0.28)';
  g.fillRect(8, 454, 240, 10);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.fillRect(104, 454, 4, 58);
  g.fillRect(148, 454, 4, 58);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  g.strokeRect(104, 462, 48, 50); // door leaves
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(0, 496, 256, 16);
  bg.drawImage(d, 0, 0);
  return finishFacadeTexture(c, e);
}

// Concrete office facade: precast panel joints (vertical + floor
// lines, per-panel tone jitter, weathering streaks) with RIBBON
// windows — a continuous glass band per floor, split into segments
// by mullions, some lit warm, some sky-glass, some dark. Photo-
// enhanced with the concrete photo for this base.
export function concreteFacadeTexture(base, litRatio) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const bg = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = 128; e.height = 256;
  const eg = e.getContext('2d');
  eg.fillStyle = '#000000'; eg.fillRect(0, 0, 128, 256);
  bg.fillStyle = base; bg.fillRect(0, 0, 256, 512);
  bg.fillStyle = 'rgba(128,128,128,0.10)'; bg.fillRect(0, 0, 256, 512);
  // Precast panel joints: vertical every 42 px, horizontal every 36 px.
  for (let x = 0; x <= 256; x += 42) {
    bg.fillStyle = 'rgba(0,0,0,0.22)';
    bg.fillRect(x, 0, 2, 448);
    bg.fillStyle = 'rgba(255,255,255,0.08)';
    bg.fillRect(x + 2, 0, 1, 448);
  }
  for (let y = 0; y <= 448; y += 36) {
    bg.fillStyle = 'rgba(0,0,0,0.18)';
    bg.fillRect(0, y, 256, 2);
  }
  // Per-panel tone jitter + weathering streaks running down.
  for (let y = 0; y < 448; y += 36) {
    for (let x = 0; x < 256; x += 42) {
      bg.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      bg.fillRect(x + 2, y + 2, 40, 34);
    }
  }
  bg.fillStyle = 'rgba(90,80,60,0.08)';
  for (let i = 0; i < 6; i++) bg.fillRect(Math.random() * 256, 0, 3, 80 + Math.random() * 160);
  paintWallWeathering(bg);
  const d = document.createElement('canvas');
  d.width = 256; d.height = 512;
  const g = d.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, 256, 10); // parapet
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fillRect(0, 10, 256, 2);
  // Ribbon windows: one continuous band per floor, mullioned segments.
  for (let r = 0; r < 13; r++) {
    const y = 18 + r * 33, hh = r === 12 ? 14 : 18;
    g.fillStyle = 'rgba(0,0,0,0.50)';
    g.fillRect(6, y - 2, 244, hh + 4); // band frame
    for (let sx = 8; sx < 248; sx += 16) {
      const roll = Math.random();
      let glow = null;
      if (roll < litRatio) {
        const shade = R9_LIT[(Math.random() * R9_LIT.length) | 0];
        g.fillStyle = shade;
        glow = shade;
      } else if (roll < litRatio + 0.25) {
        g.fillStyle = R9_DAY[(Math.random() * R9_DAY.length) | 0];
      } else {
        g.fillStyle = '#1a2436';
      }
      g.fillRect(sx, y, 14, hh);
      if (glow) {
        eg.fillStyle = glow;
        eg.fillRect(sx / 2, y / 2, 7, hh / 2);
      } else if (roll < litRatio + 0.25) {
        g.fillStyle = 'rgba(255,255,255,0.30)';
        g.fillRect(sx, y, 14, 3);
      } else {
        g.fillStyle = 'rgba(180,210,255,0.25)';
        g.fillRect(sx, y, 14, 3);
      }
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(sx + 14, y, 2, hh); // mullion
    }
    // Sill shadow under the band.
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(6, y + hh + 2, 244, 3);
  }
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(0, 496, 256, 16); // ground grime band
  paintShopfrontGround(g);
  bg.drawImage(d, 0, 0);
  const t = finishFacadeTexture(c, e);
  const photo = facadePhotoForBase(base);
  enhanceCanvasTexture(t, c, photo.file, (gg) => gg.drawImage(d, 0, 0), base, photo.tintAlpha);
  return t;
}

// Neon sign text (glowing outline + white core) on a dark backing plate,
// 512x192 — readable in daylight too. Optional sub-text under the word.
// ROUND 9 `style`: 'neon' (default — unchanged, used by world.js addSign
// and the street-name signs) or 'lightbox' — a real shop lightbox: warm
// white plate, dark bold letters, coloured trim bars top/bottom, dark
// sub-text with a coloured rule. Bucketed shop signs use 'lightbox'; the
// texture size (512x192) and the FrontSide + twin mounting are unchanged,
// so the Round-8 sign check still applies.
export function signTexture(text, color, subText = '', style = 'neon') {
  if (style === 'lightbox') {
    return canvasTexture(512, 192, (g) => {
      g.clearRect(0, 0, 512, 192);
      // Warm-white lightbox plate with a dark frame.
      g.fillStyle = '#f7f4ec';
      const r = 14;
      g.beginPath();
      g.moveTo(r, 0); g.lineTo(512 - r, 0); g.quadraticCurveTo(512, 0, 512, r);
      g.lineTo(512, 192 - r); g.quadraticCurveTo(512, 192, 512 - r, 192);
      g.lineTo(r, 192); g.quadraticCurveTo(0, 192, 0, 192 - r);
      g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0);
      g.closePath(); g.fill();
      g.strokeStyle = '#20202a'; g.lineWidth = 5;
      g.stroke();
      // Coloured trim bars top + bottom (the shop's colour).
      g.fillStyle = color;
      g.fillRect(10, 8, 492, 9);
      g.fillRect(10, 175, 492, 9);
      // Main word in dark charcoal (readable on white in any light),
      // auto-shrink so long names still fit.
      let size = 92;
      g.font = `bold ${size}px Arial`;
      while (g.measureText(text).width > 460 && size > 36) {
        size -= 6;
        g.font = `bold ${size}px Arial`;
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#20202a';
      g.fillText(text, 256, subText ? 84 : 100);
      if (subText) {
        // Coloured rule + sub-text in the shop colour, darkened by the
        // plate: drawn over a thin dark underline so light colours
        // (cyan / pink) still read.
        g.fillStyle = color;
        g.fillRect(156, 128, 200, 4);
        g.font = 'bold 30px Arial';
        g.fillStyle = '#20202a';
        g.fillText(subText, 256, 162);
      }
    });
  }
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
// Shared road markings (edge lines, double yellow centre, lane arrow):
// painted in pass 1 AND re-painted over the photo on enhancement —
// the photo is bare asphalt, so without this the road would lose its
// lane lines. Deterministic (no Math.random), safe to run twice.
function paintSharedRoadLines(g) {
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
}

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
    paintSharedRoadLines(g);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  // ROUND 4: real asphalt photo as the base; the lane lines are
  // re-painted on top of it. ROUND 9: Poly Haven asphalt_01 1k PBR
  // diffuse + normal companion (linear). No roughness companion on
  // purpose — world.js drives road roughness every frame (dry / night
  // / rain) and a roughnessMap would multiply and break that wet/dry
  // look. roadMaterial() picks the normal up from userData.
  enhanceCanvasTexture(t, t.userData.canvas, 'asphalt_01_diffuse_1k.jpg', (gg) => paintSharedRoadLines(gg));
  t.userData.normalMap = asphaltNormalMap();
  return t;
}

// Striped awning for bazaar stalls / shops.
// ROUND 10 (W6): 12 stripes (was 8) tiled 2x across — 8 broad stripes
// stretched over a 10 m shop awning read as big pink/white blocks,
// and the squashed stripe on the thin box edges read as checkerboard.
// 24 fine stripes read as awning cloth at any awning width.
export function awningTexture(colorA, colorB) {
  const t = canvasTexture(128, 64, (g) => {
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 === 0 ? colorA : colorB;
      g.fillRect(i * (128 / 12), 0, 128 / 12 + 1, 64);
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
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
// ROUND 3: panes vary (some reflect the sky bright, some show a dim
// interior, one or two warm-lit) with a diagonal sun glint and faint
// reflected building silhouettes at the base — a flat dark slab with a
// grid reads as a cartoon window; varied panes read as real glass.
// ROUND 9: finer grid (12 x 6 panes — a real curtain wall reads small
// panes, not big slabs), floor-slab lines every 2 rows, a second glint,
// stronger pane variation (bright sky panes, deep glass, dim interiors,
// warm-lit panes), and a brighter sky band at the top so the glass
// reflects the sky instead of averaging to black at distance.
export function glassTexture() {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = '#0a1420'; g.fillRect(0, 0, 256, 128);
    // Per-pane tint variation (12 panes x 6 rows, ~21 x 21 px).
    for (let px = 0; px < 12; px++) {
      for (let py = 0; py < 6; py++) {
        const roll = Math.random();
        if (roll < 0.42) g.fillStyle = ['#12233a', '#0e1e30', '#16283e'][Math.floor(Math.random() * 3)];
        else if (roll < 0.68) g.fillStyle = ['#1d3a52', '#24455e', '#2a4a5e', '#35607a'][Math.floor(Math.random() * 4)];
        else if (roll < 0.82) g.fillStyle = ['#7fa8c8', '#a8c4d8', '#8fb0c8'][Math.floor(Math.random() * 3)];
        else if (roll < 0.92) g.fillStyle = '#3a2f22'; // dim interior
        else g.fillStyle = '#4a3a1e'; // warm-lit interior pane
        g.fillRect(px * 21 + 3, py * 21 + 2, 18, 18);
        // Sky glint on the bright panes.
        if (roll >= 0.68 && roll < 0.82) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(px * 21 + 3, py * 21 + 2, 18, 4);
        }
      }
    }
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(140,200,255,0.38)');
    grad.addColorStop(0.5, 'rgba(140,200,255,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 128);
    // Floor-slab lines every 2 rows (the horizontal structure of a
    // real curtain wall) + a shadow under each slab.
    for (let y = 42; y < 128; y += 42) {
      g.fillStyle = 'rgba(220,225,230,0.45)';
      g.fillRect(0, y, 256, 2);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, y + 2, 256, 2);
    }
    // Two diagonal sun glints across the glass.
    g.fillStyle = 'rgba(200,230,255,0.20)';
    g.beginPath();
    g.moveTo(60, 0); g.lineTo(110, 0); g.lineTo(30, 128); g.lineTo(-20, 128);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(200,230,255,0.12)';
    g.beginPath();
    g.moveTo(190, 0); g.lineTo(220, 0); g.lineTo(150, 128); g.lineTo(120, 128);
    g.closePath(); g.fill();
    // Faint reflected building silhouettes along the base.
    g.fillStyle = 'rgba(0,0,0,0.30)';
    for (let bx = 0; bx < 256; bx += 48) {
      const bh = 18 + Math.random() * 26;
      g.fillRect(bx, 128 - bh, 30, bh);
    }
    // Mullion grid (frames) — finer, matching the 12 x 6 panes.
    g.fillStyle = 'rgba(200,210,220,0.85)';
    for (let x = 0; x <= 256; x += 21) g.fillRect(x, 0, 2, 128);
    for (let y = 0; y <= 128; y += 21) g.fillRect(0, y, 256, 2);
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
  // ROUND 4: real concrete-pavement photo — it carries its own slab
  // joints, so nothing is re-painted on top.
  enhanceCanvasTexture(t, t.userData.canvas, 'pavement-512.jpg', null);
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
// ROUND 3 (owner: shadows must be CLEARLY VISIBLE in day): the core is
// much darker and denser than before (0.55 -> 0.78 centre, 0.28 -> 0.50
// mid) with a tighter falloff, so the player / bike / car read as
// standing ON the ground, not floating above a faint smudge. The real
// shadow map (world.js) still does the long sun shadows; this is the
// contact shadow under the object itself.
let _blobTex = null;
export function blobShadowTexture() {
  if (_blobTex) return _blobTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.78)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.50)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0.16)');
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
    grad.addColorStop(0.0, '#04060f'); // zenith — near-black blue (ROUND 8: deeper)
    grad.addColorStop(0.45, '#131a30'); // horizon — dim blue
    grad.addColorStop(0.52, '#232a44'); // faint moon band
    grad.addColorStop(0.58, '#0c0a10'); // ground haze
    grad.addColorStop(1.0, '#050408'); // dark ground
  } else {
    grad.addColorStop(0.0, '#20509e'); // zenith blue (ROUND 8: deeper, richer day sky)
    grad.addColorStop(0.45, '#8ec8f5'); // horizon blue
    grad.addColorStop(0.52, '#ffbe78'); // warm sun band (ROUND 8: warmer, golden-hour)
    grad.addColorStop(0.58, '#5a4a3a'); // ground haze
    grad.addColorStop(1.0, '#14100c'); // dark ground
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 32);
  if (night) {
    // ROUND 8: visible stars in the upper sky (seeded LCG, so the night
    // sky is stable run to run) + a soft moon halo around the moon blob,
    // so night reads as a real sky, not a flat dark gradient.
    let seed = 1234567;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.6).toFixed(2) + ')';
      g.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 15), 1, 1);
    }
    g.fillStyle = 'rgba(200,210,255,0.18)';
    g.beginPath(); g.arc(48, 13, 7, 0, Math.PI * 2); g.fill();
  }
  // Bright sun blob by day (glossy paint gets a hot highlight); moon
  // glow by night (brighter core inside the halo above).
  g.fillStyle = night ? 'rgba(200,210,255,0.55)' : 'rgba(255,244,200,0.95)';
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
/* Shared surface-variation textures (ROUND 3, de-cartoon)             */
/* One small texture each, shared by every material that uses them —   */
/* no new materials, no new draw calls, ~0.2 MB total.                */
/* ------------------------------------------------------------------ */

// Per-pixel roughness variation: mid-grey noise with darker/lighter
// blotches. As a roughnessMap it breaks the one-flat-roughness look
// (real walls are patchily rough). Linear (no sRGB) — it is data, not colour.
let _roughTex = null;
export function roughnessNoiseTexture() {
  if (_roughTex) return _roughTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.ellipse(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 22, 6 + Math.random() * 14, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.20)';
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  _roughTex = new THREE.CanvasTexture(c);
  _roughTex.wrapS = THREE.RepeatWrapping;
  _roughTex.wrapT = THREE.RepeatWrapping;
  return _roughTex;
}

// Plaster / stucco wall: near-white mottled texture. The material colour
// multiplies it, so the 4 house tints stay, but the wall stops being a
// flat colour fill — it reads as plaster with wear and a dirtier base.
let _plasterTex = null;
export function plasterTexture() {
  if (_plasterTex) return _plasterTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f5f2ea'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(120,100,70,0.08)';
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 36, 12 + Math.random() * 24, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Dirtier base + a few damp streaks running down from the top.
  g.fillStyle = 'rgba(90,70,50,0.12)';
  g.fillRect(0, 232, 256, 24);
  g.fillStyle = 'rgba(90,70,50,0.08)';
  for (let i = 0; i < 5; i++) g.fillRect(Math.random() * 256, 0, 3, 60 + Math.random() * 90);
  _plasterTex = new THREE.CanvasTexture(c);
  _plasterTex.colorSpace = THREE.SRGBColorSpace;
  // ROUND 4: real white-stucco photo (near-white, so the 4 house tints
  // still multiply cleanly); the painted mottling is the fallback.
  enhanceCanvasTexture(_plasterTex, c, 'beige_wall_001_diffuse_1k.jpg', null);
  // ROUND 9 PBR: beige_wall_001 normal + roughness companions
  // (same photo — aligned with the plaster diffuse). House wall
  // materials pick them up from userData in createCityMaterials().
  const pbr = plasterPBR();
  _plasterTex.userData.normalMap = pbr.normalMap;
  _plasterTex.userData.roughnessMap = pbr.roughnessMap;
  return _plasterTex;
}

// Roof tiles: rows of overlapping tiles, varied lightness per tile.
// Near-white so the roof material colour (red) stays; the tile shading
// is what breaks the flat red slab.
let _tileTex = null;
export function roofTileTexture() {
  if (_tileTex) return _tileTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e0d8'; g.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 8; col++) {
      const v = 200 + Math.floor(Math.random() * 55);
      g.fillStyle = `rgb(${v},${Math.floor(v * 0.94)},${Math.floor(v * 0.88)})`;
      g.fillRect(col * 16 + (row % 2 ? 8 : 0), row * 16, 15, 15);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(col * 16 + (row % 2 ? 8 : 0), row * 16 + 14, 15, 2);
    }
  }
  _tileTex = new THREE.CanvasTexture(c);
  _tileTex.colorSpace = THREE.SRGBColorSpace;
  _tileTex.wrapS = THREE.RepeatWrapping;
  _tileTex.wrapT = THREE.RepeatWrapping;
  // ROUND 4: real clay roof tiles (washed toward white at 0.55 so the
  // roofMat red still rules the colour; zoom 2 keeps the tile rows at
  // the painted scale instead of shrinking to noise in 128 px).
  enhanceCanvasTexture(_tileTex, c, 'roof-tiles-512.jpg', null, '#ffffff', 0.55, 2);
  return _tileTex;
}

/* ------------------------------------------------------------------ */
/* ROUND 8 photo surface textures (Poly Haven CC0 1k — 10 new files,  */
/* 1024x1024, in assets/textures/): one 256x256 canvas per surface,  */
/* painted with a neutral base + speckle as the offline fallback,     */
/* then repainted with the real photo when it loads — the SAME        */
/* enhanceCanvasTexture pattern as plasterTexture / roofTileTexture   */
/* above, so offline / 404 / headless the painted version simply     */
/* stays and nothing ever breaks. The 1k photo is centre-cropped     */
/* into the 256 canvas, so the GPU texture stays small (256x256)     */
/* while the photo's real grain survives the downsample.             */
/* ------------------------------------------------------------------ */

// Paint a photo-backed 256x256 surface texture. `base` is the painted
// fallback colour (and the tint the photo is pulled toward at
// `tintAlpha`, so the surface keeps its colour family). `zoom` > 1
// uses a smaller centre region of the photo (dense tile photos).
function photoSurfaceTexture(file, base, tintAlpha, zoom) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  enhanceCanvasTexture(t, c, file, null, base, tintAlpha || 0.12, zoom);
  return t;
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
//   curbMat, poolTex, poolMat, poolGeo,
//   groundMats, roofMats, surfaceMats  (ROUND 8 — new photo palettes)
export function createCityMaterials() {
  const roughTex = roughnessNoiseTexture();
  const plasterTex = plasterTexture();
  const tileTex = roofTileTexture();
  // HD DAY VIEW: lighter coloured facades so buildings read as coloured
  // buildings in daylight (GTA-5 day), not black towers — the HD facade
  // texture adds brick, frames, sills and a ground-floor shopfront.
  // ROUND 3: litRatio raised (0.60-0.75, was 0.28-0.45) — the old
  // boundary facades were mostly dark glass and averaged to black at
  // distance; the windows-only emissive map now carries the night glow,
  // so a high litRatio no longer means a glowing wall at noon.
  // Roughness/bump variation + low envMapIntensity (0.45): the sun now
  // makes a bright sunlit face vs a shaded face instead of the env map
  // washing every face to the same flat brightness.
  // ROUND 8: 4 new bases APPENDED at the end (indices 7-10). The first
  // 7 bases, their litRatios and their order are UNCHANGED — builders
  // index into facadeMats, so reordering would change existing towers.
  // New: dark red-brown brick, light-blue painted brick, warm-grey
  // stone, warm tan concrete (photos mapped in facadePhotoForBase).
  const facadeBases = ['#2e3348', '#33344a', '#3a3040', '#46506e', '#6e5646', '#7a4a3a', '#8a7a5a',
    '#6e3a2e', '#7fb8c8', '#8a8a80', '#b09a7a'];
  const facadeLit = [0.72, 0.68, 0.75, 0.62, 0.60, 0.68, 0.65,
    0.68, 0.65, 0.62, 0.66];
  const facadeMats = facadeBases.map((base, i) => {
    // ONE texture instance shared as both map and emissiveMap, so the
    // gold-lit windows in the emissive map line up with the facade.
    // ROUND 9 PBR: brick bases also carry the brick_4 normal +
    // roughness companions from the texture's userData (same photo,
    // same crop — aligned); other bases keep the generic rough map.
    const tex = facadeTexture(base, facadeLit[i]);
    return new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex.userData.emissiveMap || tex,
      emissive: 0xffffff, emissiveIntensity: 0.85,
      roughness: 1.0, roughnessMap: tex.userData.roughnessMap || roughTex,
      normalMap: tex.userData.normalMap || null,
      bumpMap: tex, bumpScale: 0.02, envMapIntensity: 0.45, metalness: 0,
    });
  });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1); // unit box, scaled per building
  const lampPoleGeo = new THREE.CylinderGeometry(0.09, 0.12, 5.2, 6);
  const lampHeadGeo = new THREE.SphereGeometry(0.22, 6, 5);
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.6, metalness: 0.7, envMapIntensity: 0.5 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const lampHeadDim = new THREE.Color(0x3a3a44);
  const lampHeadLit = new THREE.Color(0xffd9a0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22222c, roughness: 0.7, metalness: 0.6, envMapIntensity: 0.5 });
  // ROUND 9: trunkMat stays a FLAT brown on purpose — no bark map
  // (interiors reuse it as furniture wood; the bark PBR set is
  // exported as barkTrunkTextures() for the trees worker). Only the
  // env intensity is tuned down so trunks stop washing out in the sky
  // reflection (HDRI de-milking, see hd-lighting.js).
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9, roughnessMap: roughTex, envMapIntensity: 0.35 });
  // ROUND 9 PBR: shared forest_leaves_02 set (diffuse + normal) on
  // both leaf materials — one texture pair for every canopy, frond
  // and bush. Colour goes white so the photo's own green rules; the
  // painted fallback canvas is leaf-green, so offline the look is
  // the same as the old flat colours.
  const _leaves = leavesPBR();
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: _leaves.map, normalMap: _leaves.normalMap, roughness: 0.8, envMapIntensity: 0.35 });
  const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: _leaves.map, normalMap: _leaves.normalMap, roughness: 0.85, envMapIntensity: 0.35 });
  // ROUND 3: roofs are tiled, not flat red; house walls are plastered.
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x7a2e22, roughness: 0.9, map: tileTex, bumpMap: tileTex,
    bumpScale: 0.02, roughnessMap: roughTex, envMapIntensity: 0.4,
  });
  const houseWallMats = [0xe8dcc0, 0xdcc8a8, 0xcfe0d8, 0xe8c8b0].map(
    (c) => new THREE.MeshStandardMaterial({
      color: c, roughness: 1.0, map: plasterTex, bumpMap: plasterTex,
      bumpScale: 0.01,
      // ROUND 9 PBR: beige_wall_001 normal + roughness companions from
      // the plaster texture's userData; roughness 1.0 so the map rules.
      normalMap: plasterTex.userData.normalMap || null,
      roughnessMap: plasterTex.userData.roughnessMap || roughTex,
      envMapIntensity: 0.4,
    }));

  // ROUND 8 — new photo surfaces (Poly Haven CC0 1k, 1024x1024 files in
  // assets/textures/, re-encoded q75 to fit the 3 MB added budget):
  //   patterned_cobblestone_1k.jpg — Patterned Cobblestone
  //   asphalt_01_1k.jpg — Asphalt 01
  //   wood_planks_1k.jpg — Wood Planks
  //   stone_wall_1k.jpg — Stone Wall
  //   clay_roof_tiles_1k.jpg — Clay Roof Tiles
  //   metal_plate_1k.jpg — Metal Plate
  //   white_marble_1k.jpg — White Marble
  //   concrete_floor_1k.jpg — Concrete Floor
  // (brick_pavement_1k.jpg + painted_brick_1k.jpg back the 2 new brick
  // facades above via facadePhotoForBase.) One texture instance per
  // photo, shared by every material that uses it. groundMats / roofMats
  // / surfaceMats are NEW palettes — nothing existing indexes into
  // them, so district builders can pick them up without changing any
  // current building. roofMats[0] IS the existing roofMat instance.
  const cobbleTex = photoSurfaceTexture('patterned_cobblestone_1k.jpg', '#6a655c', 0.10);
  const asphaltTex = photoSurfaceTexture('asphalt_01_1k.jpg', '#55504a', 0.10);
  const woodTex = photoSurfaceTexture('wood_planks_1k.jpg', '#8a6a48', 0.12);
  const stoneTex = photoSurfaceTexture('stone_wall_1k.jpg', '#8a8578', 0.10);
  const clayRoofTex = photoSurfaceTexture('clay_roof_tiles_1k.jpg', '#a85a34', 0.15);
  const metalTex = photoSurfaceTexture('metal_plate_1k.jpg', '#4a5248', 0.15);
  const marbleTex = photoSurfaceTexture('white_marble_1k.jpg', '#e8e8e8', 0.08);
  const concreteTex = photoSurfaceTexture('concrete_floor_1k.jpg', '#b09a7a', 0.12);
  const groundMats = [
    new THREE.MeshStandardMaterial({ map: cobbleTex, bumpMap: cobbleTex, bumpScale: 0.02, roughness: 0.95, roughnessMap: roughTex, envMapIntensity: 0.4 }), // cobbled street / bazaar square
    new THREE.MeshStandardMaterial({ map: asphaltTex, bumpMap: asphaltTex, bumpScale: 0.01, roughness: 0.9, roughnessMap: roughTex, envMapIntensity: 0.4 }), // fresh asphalt (side streets / lots)
    new THREE.MeshStandardMaterial({ map: woodTex, bumpMap: woodTex, bumpScale: 0.015, roughness: 0.85, roughnessMap: roughTex, envMapIntensity: 0.4 }), // boardwalk / decks
    new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 0.02, roughness: 0.95, roughnessMap: roughTex, envMapIntensity: 0.4 }), // stone flags / village square
  ];
  const roofMats = [
    roofMat, // index 0 — the existing roofMat, same instance
    new THREE.MeshStandardMaterial({ color: 0xa85a34, map: clayRoofTex, bumpMap: clayRoofTex, bumpScale: 0.02, roughness: 0.9, roughnessMap: roughTex, envMapIntensity: 0.4 }), // orange clay tile roof
    new THREE.MeshStandardMaterial({ color: 0x6a7268, map: metalTex, bumpMap: metalTex, bumpScale: 0.01, roughness: 0.55, metalness: 0.35, roughnessMap: roughTex, envMapIntensity: 0.6 }), // diamond-plate metal roof
  ];
  const surfaceMats = {
    marble: new THREE.MeshStandardMaterial({ color: 0xffffff, map: marbleTex, bumpMap: marbleTex, bumpScale: 0.005, roughness: 0.35, metalness: 0.05, envMapIntensity: 0.7 }), // mall floor / counters
    metal: new THREE.MeshStandardMaterial({ color: 0x9aa09a, map: metalTex, bumpMap: metalTex, bumpScale: 0.01, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.7 }), // shutters / doors / trims
    concrete: new THREE.MeshStandardMaterial({ color: 0xcbb894, map: concreteTex, bumpMap: concreteTex, bumpScale: 0.01, roughness: 0.95, roughnessMap: roughTex, envMapIntensity: 0.4 }), // warm concrete walls / floors
    wood: new THREE.MeshStandardMaterial({ color: 0xa8825c, map: woodTex, bumpMap: woodTex, bumpScale: 0.015, roughness: 0.8, roughnessMap: roughTex, envMapIntensity: 0.4 }), // planks (stalls / boardwalk trim)
  };
  const warmWindowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x0a0e1a, roughness: 0.2, metalness: 0.4, envMapIntensity: 0.6 });

  const roadTex = roadTexture();
  const roadMats = []; // wet-road look lerps these
  function roadMaterial() {
    // ROUND 9 PBR: asphalt_01 normal companion from the road texture's
    // userData. Roughness is NOT set from a map — world.js lerps it
    // every frame for the wet/dry look (applyWeather). envMapIntensity
    // 0.5 keeps the night wet streak without the milky sky wash.
    const m = new THREE.MeshStandardMaterial({
      map: roadTex, normalMap: roadTex.userData.normalMap || null,
      roughness: 0.9, metalness: 0.05, envMapIntensity: 0.5,
    });
    roadMats.push(m);
    return m;
  }

  // Sidewalk concrete: light grey slabs + speckle (tiled along sidewalks).
  const sidewalkTex = sidewalkTexture();
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95, envMapIntensity: 0.4 });

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x55555e, roughness: 0.95, envMapIntensity: 0.4 });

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
    groundMats, roofMats, surfaceMats, // ROUND 8 — new photo palettes
  };
}
