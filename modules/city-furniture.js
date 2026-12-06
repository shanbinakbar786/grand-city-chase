// ============================================================================
// Grand City Chase — FURNITURE GLBs (Round 13, W32)
// ----------------------------------------------------------------------------
// Real Vinish furniture / prop GLBs (assets/furniture/ + assets/props/)
// replace the boxy procedural furniture inside houses, restaurant,
// market hall, mall, park and street shops (W32 PS-1..PS-11).
//
// Lazy-load: NOTHING loads at import and NOTHING loads at boot — each
// GLB loads once (cached) the first time a placeFurniture call asks for
// it, in the background. A failed load leaves the spot empty (the
// collider stays, so the player can never walk through the gap).
// Every delivered GLB is CENTRED (origin = footprint centre) and
// GROUNDED (minY = 0), scale already baked in — positions below are
// CENTRE coordinates. rotY: 0 = model front (+Z) faces +z (south);
// PI = faces -z (north); PI/2 = faces +x (east); -PI/2 = faces -x (west).
// ============================================================================
import { glbLoader } from './glb-loader.js'; // R32: shared Draco-capable GLTFLoader (see modules/glb-loader.js)

const _loader = glbLoader; // R32: shared Draco-capable loader (see modules/glb-loader.js)
const _cache = new Map(); // file -> Promise<scene|null>
const _resolved = new Map(); // file -> scene (only once its load promise resolved)
let _base = ''; // node tests set this to the game folder (browser: '' = page-relative)
export function setFurnitureBase(base) { _base = base || ''; }

// Synchronous getter for a GLB that has ALREADY loaded (via
// loadFurnitureGLB, e.g. preloaded at boot in index.html): returns the
// scene, or null when it has not loaded (yet) or failed. Used by
// modules that must build synchronously — city-roads.js (traffic
// lights) and city-nature.js (avenue trees) bucket-merge the GLB
// geometry at build time when it is cached, and fall back to the
// procedural model when it is not. Never throws, never waits.
export function getCachedFurnitureGLB(file) {
  return _resolved.get(file) || null;
}

// R15 W2 (F8 — GLB texture cap): GLB textures upload to the GPU uncompressed
// (RGBA8: one 2048x2048 image = 16 MB, +33% mipmaps). Asset survey: 1,894
// embedded images / ~3.2 GB RGBA8 across all GLBs, 220 at >= 1 MP — animal
// GLBs carry three 2048^2 JPEGs each for a cat/dog centimetres tall on screen.
// Cap every loaded GLB texture at 1024 px on its longest side (2048^2 -> 4 MB,
// 4x less GPU memory); 1024 and below pass through untouched, so hero
// characters (already <= 1024) are unaffected. Canvas downscale only, guarded
// so a failure never breaks a load; no-op headlessly (no real 2D canvas there
// — and GLB loads fail in Node anyway). Applied once to the CACHED scene, so
// every clone benefits. Returns the number of textures capped.
export const GLB_TEXTURE_MAX = 1024;
export function capGLBTextures(scene, maxSide = GLB_TEXTURE_MAX) {
  if (!scene || typeof document === 'undefined' || !document.createElement) return 0;
  let capped = 0;
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        const tex = m[k];
        if (!tex || !tex.image || seen.has(tex)) continue;
        seen.add(tex);
        const img = tex.image;
        if (typeof img.naturalWidth !== 'number' || typeof img.naturalHeight !== 'number') continue;
        const w = img.naturalWidth, h = img.naturalHeight;
        if (Math.max(w, h) <= maxSide) continue;
        try {
          const s = maxSide / Math.max(w, h);
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * s));
          c.height = Math.max(1, Math.round(h * s));
          const g = c.getContext('2d');
          if (!g || typeof g.drawImage !== 'function') continue;
          g.drawImage(img, 0, 0, c.width, c.height);
          tex.image = c; // three r160: image setter updates the texture source
          tex.needsUpdate = true;
          capped++;
        } catch (e) { /* one texture never breaks a load */ }
      }
    }
  });
  return capped;
}

// Load one furniture GLB (cached). Returns the scene or null on failure.
export function loadFurnitureGLB(file) {
  if (!_cache.has(file)) {
    // R32 (Dec 6 — first-load fix): loadAsync has no timeout — a stalled
    // fetch hung this promise forever. 20 s, then null (procedural
    // fallback), like any other load failure.
    const timed = Promise.race([
      _loader.loadAsync(_base + file),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Furniture GLB load timed out: ' + file)), 20000)),
    ]);
    _cache.set(file, timed.then((g) => {
      if (g && g.scene) { capGLBTextures(g.scene); _resolved.set(file, g.scene); }
      return g ? g.scene : null;
    }).catch((e) => {
      console.warn('[furniture] failed to load', file, e);
      return null;
    }));
  }
  return _cache.get(file);
}

// Place a furniture GLB (async, fire-and-forget): clones the cached
// scene, positions / rotates / scales it, adds it to `group`.
// onPlaced(clone) runs after placement (e.g. to find the TV screen
// material). Returns the placed group, or null if the load failed.
export async function placeFurniture(group, file, x, y, z, rotY, scale = 1, onPlaced) {
  const scene = await loadFurnitureGLB(file);
  if (!scene) return null;
  const clone = scene.clone();
  clone.position.set(x, y, z);
  clone.rotation.y = rotY || 0;
  if (scale !== 1) clone.scale.setScalar(scale);
  clone.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  group.add(clone);
  if (onPlaced) {
    try { onPlaced(clone); } catch (e) { console.warn('[furniture] onPlaced failed', file, e); }
  }
  return clone;
}

// Find the TV screen material inside a loaded tv-flat.glb clone, so the
// R12 TV flicker can be re-applied to it (W32 decision (d)). Returns the
// material, or null if no screen material is findable (then the TV stays
// static — acceptable per the spec).
export function findTVScreenMaterial(clone) {
  let found = null;
  clone.traverse((o) => {
    if (found || !o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && m.name && /screen/i.test(m.name)) { found = m; return; }
    }
  });
  // Fallback: the largest flat emissive-ish mesh (the screen is the only
  // large flat dark panel on a TV). Only used when no 'screen' name exists.
  if (!found) {
    let best = null, bestArea = 0;
    clone.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      if (!bb) return;
      const area = (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y);
      if (area > bestArea) { bestArea = area; best = o; }
    });
    if (best) {
      const mats = Array.isArray(best.material) ? best.material : [best.material];
      found = mats[0] || null;
    }
  }
  return found;
}
