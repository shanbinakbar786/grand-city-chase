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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const _loader = new GLTFLoader();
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

// Load one furniture GLB (cached). Returns the scene or null on failure.
export function loadFurnitureGLB(file) {
  if (!_cache.has(file)) {
    _cache.set(file, _loader.loadAsync(_base + file).then((g) => {
      if (g && g.scene) _resolved.set(file, g.scene);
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
