// city-merge.js — R15 W7: DEEP GEOMETRY MERGE.
//
// W2's fault report (r15-notes.md): the hang is structural — ~4,100 draw
// calls, only 9 meshes > 5,000 tris, the rest submitted individually.
// Quality tiers never touch draw calls. This module cuts draw calls by
// merging STATIC geometry per material, WITHOUT removing anything visible
// and WITHOUT undoing W2's fixes F1–F7 (none of them are touched here).
//
// SAFETY — what is never merged:
//   * Anything that moves. `collectMovingMeshes` runs the world's own
//     update() for 24 frames before the merge and records every mesh
//     whose matrixWorld changed (NPCs, vehicles, animals, fans, radar,
//     clock hands, flags, hero trees, lamps, punching bags...). Those
//     meshes are excluded individually, so even a mesh under a moving
//     parent is caught (its matrixWorld changes too).
//   * Known moving roots (belt-and-suspenders for things the probe cannot
//     see move: a dwelling train, a parked ambulance, a closed vault
//     door, a swing door the player has not approached yet). The caller
//     passes them as excludeRoots; see world.js for the list.
//   * Meshes named like a door/vault (excludeNameRe) — same reason.
//   * SkinnedMesh / InstancedMesh / multi-material meshes / meshes with
//     morph targets / non-indexed geometries / meshes with no geometry.
//   * Transparent materials (water, glass, neon streaks — their render
//     order and material animation must stay per-mesh) and any material
//     tagged userData.windSway (nature sway shader is local-space —
//     merging would break it) or userData.noMerge.
//   * Meshes tagged userData.noMerge.
// Buckets key on (material uuid, castShadow, receiveShadow, attribute
// signature) so merged meshes keep exactly the same material and shadow
// behaviour as the originals. World transforms are baked into cloned
// geometries; merged meshes are frustumCulled=false (their bounds span
// the map, so culling would never help anyway).
// Source geometries are disposed ONLY when no other live mesh references
// them (refcount 1) — shared geometries (GLB fleet cache, shared box
// geo) are never freed out from under a live mesh. Materials are never
// disposed (always shared).
// The merge runs synchronously inside buildWorldChunks (no yield), after
// ALL construction (facades + W2 small-caster cut), before the return —
// so the 21-chunk / 21-yield boot assertions hold. It never throws: the
// world.js hook catches errors and ships the world unmerged.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Run updateFn() for `frames` frames and return the Set of meshes whose
// world matrix changed at all (exact float compare — updateMatrixWorld is
// deterministic, so an unchanged local transform recomposes bit-identical).
export function collectMovingMeshes(group, updateFn, frames = 24) {
  group.updateMatrixWorld(true);
  const before = new Map();
  group.traverse((o) => {
    if (o.isMesh || o.isSkinnedMesh) before.set(o, o.matrixWorld.elements.slice());
  });
  for (let i = 0; i < frames; i++) updateFn(0.016);
  group.updateMatrixWorld(true);
  const moving = new Set();
  group.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    const b = before.get(o);
    if (!b) return;
    const a = o.matrixWorld.elements;
    for (let i = 0; i < 16; i++) {
      if (a[i] !== b[i]) { moving.add(o); break; }
    }
  });
  return moving;
}

function attributeSignature(geo) {
  const names = Object.keys(geo.attributes).sort();
  return (geo.index ? 'i' : 'n') + '|' + names.map((n) => `${n}:${geo.attributes[n].itemSize}`).join(',');
}

// Merge static meshes under `group`. Returns a report (never throws for
// bad input — a mergeGeometries failure for one bucket just skips it).
// opts: { excludeMeshes:Set, excludeRoots:[Object3D], excludeNameRe:RegExp,
//         dryRun:boolean (report only, remove nothing) }
export function mergeStaticGeometry(group, opts = {}) {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const excludeMeshes = opts.excludeMeshes || new Set();
  const excludeRoots = opts.excludeRoots || [];
  const excludeNameRe = opts.excludeNameRe || /door|vault/i;
  const dryRun = !!opts.dryRun;

  group.updateMatrixWorld(true);

  // Geometry refcounts across the whole scene (for safe disposal).
  const geoRef = new Map();
  let meshesBefore = 0;
  let drawCallsBefore = 0;
  let shadowDrawCallsBefore = 0;
  group.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    meshesBefore++;
    const mats = o.material;
    const dc = mats ? (Array.isArray(mats) ? mats.length : 1) : 0;
    drawCallsBefore += dc;
    if (o.castShadow) shadowDrawCallsBefore += dc;
    if (o.geometry) geoRef.set(o.geometry, (geoRef.get(o.geometry) || 0) + 1);
  });

  const underExcludedRoot = (o) => {
    let p = o;
    while (p) {
      if (excludeRoots.indexOf(p) !== -1) return true;
      p = p.parent;
    }
    return false;
  };

  const skipped = {
    moving: 0, root: 0, name: 0, skinned: 0, instanced: 0, multi: 0,
    transparent: 0, wind: 0, noMerge: 0, nonIndexed: 0, noGeo: 0, morph: 0,
  };
  const buckets = new Map(); // key -> { mat, castShadow, receiveShadow, meshes:[], geoms:[] }

  group.traverse((o) => {
    if (!o.isMesh) { if (o.isSkinnedMesh) skipped.skinned++; return; }
    if (o.isInstancedMesh) { skipped.instanced++; return; }
    if (!o.geometry) { skipped.noGeo++; return; }
    if (!o.geometry.index) { skipped.nonIndexed++; return; }
    if (o.geometry.morphAttributes && (o.geometry.morphAttributes.position || o.geometry.morphAttributes.normal)) { skipped.morph++; return; }
    if (excludeMeshes.has(o)) { skipped.moving++; return; }
    if (underExcludedRoot(o)) { skipped.root++; return; }
    if (o.name && excludeNameRe.test(o.name)) { skipped.name++; return; }
    if (o.userData && o.userData.noMerge) { skipped.noMerge++; return; }
    const mat = o.material;
    if (!mat || Array.isArray(mat)) { skipped.multi++; return; }
    if (mat.transparent) { skipped.transparent++; return; }
    if (mat.userData && (mat.userData.windSway || mat.userData.noMerge)) { skipped.wind++; return; }
    const key = `${mat.uuid}|${o.castShadow ? 1 : 0}|${o.receiveShadow ? 1 : 0}|${attributeSignature(o.geometry)}`;
    let b = buckets.get(key);
    if (!b) {
      b = { mat, castShadow: !!o.castShadow, receiveShadow: !!o.receiveShadow, meshes: [], geoms: [] };
      buckets.set(key, b);
    }
    const baked = o.geometry.clone();
    baked.applyMatrix4(o.matrixWorld);
    b.meshes.push(o);
    b.geoms.push(baked);
  });

  let mergedMeshes = 0;
  let mergedInto = 0;
  let bucketsUsed = 0;
  let mergeFailures = 0;
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue; // a bucket of 1 saves no draw call
    bucketsUsed++;
    if (dryRun) { mergedInto++; mergedMeshes += b.meshes.length; continue; }
    let merged = null;
    try { merged = mergeGeometries(b.geoms, false); } catch (e) { merged = null; }
    if (!merged) { mergeFailures++; continue; }
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    m.frustumCulled = false;
    m.name = 'merged-static';
    group.add(m);
    mergedInto++;
    for (const src of b.meshes) {
      if (src.parent) src.parent.remove(src);
      if (geoRef.get(src.geometry) === 1) src.geometry.dispose();
    }
    mergedMeshes += b.meshes.length;
  }

  let meshesAfter = 0;
  let drawCallsAfter = 0;
  let shadowDrawCallsAfter = 0;
  group.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    meshesAfter++;
    const mats = o.material;
    const dc = mats ? (Array.isArray(mats) ? mats.length : 1) : 0;
    drawCallsAfter += dc;
    if (o.castShadow) shadowDrawCallsAfter += dc;
  });

  const ms = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) / 10;
  return {
    enabled: !dryRun,
    dryRun,
    ms,
    meshesBefore,
    meshesAfter,
    drawCallsBefore,
    drawCallsAfter,
    shadowDrawCallsBefore,
    shadowDrawCallsAfter,
    drawCallsSaved: drawCallsBefore - drawCallsAfter,
    mergedMeshes,
    mergedInto,
    bucketsUsed,
    bucketCount: buckets.size,
    mergeFailures,
    skipped,
    movingCount: excludeMeshes.size,
    excludeRootCount: excludeRoots.length,
  };
}
