// ============================================================================
// Grand City Chase — modules/city-glb-bake.js (R14 W5 — BAKE GLB VEHICLES)
// ----------------------------------------------------------------------------
// WHY THIS FILE EXISTS — the R13 W27 fleet swap (P-TRAFFIC / P-PARKED) was
// never applied, and the measured reason is draw calls, not triangles:
// a Vinish car GLB loads as 18–21 separate meshes (GLTFLoader splits one
// mesh per material group), so 14 traffic cars as raw clones would cost
// ~280 draw calls — more than the whole scene budget — and a Mint car is
// 1 draw call but ~19k tris (14 cars = ~266k tris). The procedural cars
// are cheap BECAUSE they are merged: 1 body mesh + 4 wheel pivots = 5
// draw calls per car, ~200 tris. This module bakes a GLB down to that
// same shape: ONE merged vertex-coloured body geometry + ONE merged
// geometry per wheel on its own pivot — the real GLB's shape and paint,
// at the procedural car's draw-call cost. Wheels keep spinning (the
// pivots rotate exactly like the procedural ones); paint can be retinted
// per car (the 'Paint' material parts take the traffic spec's colour).
//
// What it does NOT do: textured models cannot bake (vertex colours carry
// no texture) — bakeGLBVehicle returns null for any model with a texture
// map, and the caller keeps the procedural placeholder. A failed bake
// NEVER throws and NEVER leaves a missing vehicle: null = procedural.
// Tris are NOT reduced (a Vinish car stays ~2.6k tris, a dumper ~22k) —
// the bake only fixes draw calls, so the caller still judges the tri
// budget per vehicle (see the R14 W5 harness §2 for the measured table).
//
// Usage (city-traffic.js / city-parked.js):
//   const baked = bakeGLBVehicle(THREE, scene, { tintHex: 0xc40000 });
//   // -> { bodyGeo, bodyTris, wheels: [{ geo, x, y, z, radius }], tris,
//   //      wheelCount, missing[] } | null
//   const group = buildBakedVehicleGroup(THREE, baked, bakedMaterial);
//   // -> Group with body mesh + one pivot Group per wheel; clone it per
//   //    vehicle (clones share the baked geometries).
// ============================================================================
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One shared baked material per caller (vertex colours carry the paint;
// same roughness/metalness as the procedural traffic material, so a baked
// car and a procedural car read as the same paint family).
export function makeBakedMaterial(THREE) {
  return new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.35, metalness: 0.6,
  });
}

// Rebuild a geometry with plain Float32 attributes (position / normal /
// uv), de-quantizing normalized-integer accessors and de-interleaving in
// one pass. REQUIRED before any applyMatrix4: three's applyMatrix4
// writes raw floats back into the attribute array, so on a quantized
// Int16 position (3DAssets exports: box truck, 34196/34198 buses,
// 34229 traffic light — all Int16Array/normalized/interleaved) the
// values wrap in the 16-bit slots and the geometry comes out mangled
// (a traffic light baked at y 0..3.35 landed at y -0.84..0.88). Vinish
// GLBs are already Float32 and pass through untouched (the input is
// returned unchanged when it is already plain float — the caller must
// have cloned first, as paintPart does). The index and groups are
// preserved, so multi-material parts keep their split.
export function toFloatGeometry(THREE, geo) {
  const pos = geo.attributes.position;
  if (!pos) return geo;
  if (pos.array instanceof Float32Array && !pos.isInterleavedBufferAttribute) return geo;
  const count = pos.count;
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    position[i * 3] = pos.getX(i);
    position[i * 3 + 1] = pos.getY(i);
    position[i * 3 + 2] = pos.getZ(i);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const norm = geo.attributes.normal;
  if (norm) {
    const normal = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      normal[i * 3] = norm.getX(i);
      normal[i * 3 + 1] = norm.getY(i);
      normal[i * 3 + 2] = norm.getZ(i);
    }
    out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  }
  const uv = geo.attributes.uv;
  if (uv) {
    const uvArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uvArr[i * 2] = uv.getX(i);
      uvArr[i * 2 + 1] = uv.getY(i);
    }
    out.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }
  if (geo.index) out.setIndex(geo.index.clone());
  if (geo.groups) for (const gr of geo.groups) out.addGroup(gr.start, gr.count, gr.materialIndex);
  return out;
}

function _isWheelName(name) {
  if (!name) return false;
  const low = String(name).toLowerCase();
  return low.includes('wheel') && !low.includes('steer');
}
function _hasAncestorNamed(obj, names, root) {
  let o = obj;
  while (o && o !== root) {
    if (o.name && names.includes(o.name)) return true;
    o = o.parent;
  }
  return false;
}
// Merge indexed part geometries (position/normal/uv/color + index) into
// one geometry. Parts are normalised first: missing uv gets a zero uv,
// non-indexed parts are indexed via mergeVertices.
function _mergeParts(THREE, parts) {
  if (!parts.length) return null;
  let vertCount = 0, indexCount = 0;
  for (const g of parts) {
    vertCount += g.attributes.position.count;
    indexCount += g.index.count;
  }
  const position = new Float32Array(vertCount * 3);
  const normal = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const color = new Float32Array(vertCount * 3);
  const index = new Uint32Array(indexCount);
  let vOff = 0, iOff = 0;
  for (const g of parts) {
    const n = g.attributes.position.count;
    position.set(g.attributes.position.array, vOff * 3);
    normal.set(g.attributes.normal.array, vOff * 3);
    uv.set(g.attributes.uv.array, vOff * 2);
    color.set(g.attributes.color.array, vOff * 3);
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) index[iOff + i] = src[i] + vOff;
    vOff += n;
    iOff += src.length;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
  merged.setIndex(new THREE.BufferAttribute(index, 1));
  return merged;
}
function _trisOf(geo) {
  if (!geo) return 0;
  const idx = geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0);
  return Math.floor(idx / 3);
}

// Bake one loaded GLB vehicle scene into merged body + wheel geometries.
// opts: { wheelNames?: string[] (exact pivot node names; fuzzy 'wheel'
//   fallback), excludeNames?: string[] (node names whose whole subtree is
//   skipped — e.g. bus doors, replaced by attachBusDoors), tintHex?:
//   number (retints 'Paint' material parts to this colour; other parts
//   keep the GLB's own colours), tintPaint?: boolean (default true when
//   tintHex is given) }.
// Returns null (never throws) when the model cannot bake: textured
// materials, no meshes, or no body geometry. `missing[]` records the
// non-fatal gaps (e.g. no wheels found — a body-only bake still returns).
export function bakeGLBVehicle(THREE, scene, opts = {}) {
  const missing = [];
  try {
    if (!scene || !scene.isObject3D) return null;
    scene.updateMatrixWorld(true);
    const rootInverse = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const _m = new THREE.Matrix4();
    const _col = new THREE.Color();
    const tint = (opts.tintHex !== undefined && opts.tintHex !== null)
      ? new THREE.Color(opts.tintHex) : null;

    // Collect meshes: (mesh, worldMatrix relative to the scene root).
    const meshes = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (opts.excludeNames && opts.excludeNames.length
        && _hasAncestorNamed(o, opts.excludeNames, scene)) return;
      _m.copy(o.matrixWorld).premultiply(rootInverse);
      meshes.push({ mesh: o, matrix: _m.clone() });
    });
    if (!meshes.length) { missing.push('meshes'); return null; }

    // Textured materials cannot bake to vertex colours.
    for (const { mesh } of meshes) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && mat.map) { missing.push('textured:' + (mat.name || mesh.name || '?')); return null; }
      }
    }

    // Wheel pivots: exact names first, else fuzzy 'wheel' (never 'steer').
    const pivots = [];
    const byName = (name) => {
      let found = null;
      scene.traverse((o) => { if (!found && o.name === name) found = o; });
      return found;
    };
    for (const n of (opts.wheelNames || [])) {
      const p = byName(n);
      if (p) pivots.push(p);
      else missing.push('wheel-node:' + n);
    }
    if (!pivots.length) {
      scene.traverse((o) => {
        if (o !== scene && _isWheelName(o.name) && o.children.some((c) => c.isMesh || c.children.some((d) => d.isMesh))) pivots.push(o);
      });
    }
    // A wheel pivot must actually contain mesh geometry (the 3DAssets
    // buses/cars have pivot nodes with mesh children; a bare 'wheel'
    // name with no geometry is not a pivot).
    const wheelPivots = pivots.filter((p) => {
      let has = false;
      p.traverse((o) => { if (o.isMesh) has = true; });
      return has;
    });
    if (!wheelPivots.length) missing.push('wheels');

    // Paint one part geometry: bake the matrix, index it if needed, add
    // a uv when absent, paint vertex colours from the material colour
    // ('Paint' parts take the tint instead — the paint was flat anyway).
    const paintPart = (mesh, matrix) => {
      // De-quantize first (see toFloatGeometry): a quantized Int16
      // geometry would be mangled by applyMatrix4 below.
      let g = toFloatGeometry(THREE, mesh.geometry.clone());
      g.applyMatrix4(matrix);
      if (!g.index) g = mergeVertices(g);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const n = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const isPaint = mat && mat.name && /paint/i.test(mat.name);
      if (tint && isPaint && opts.tintPaint !== false) _col.copy(tint);
      else if (mat && mat.color) _col.copy(mat.color);
      else _col.set(0x888888);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    };

    // Split meshes into body parts and per-pivot wheel parts.
    const bodyParts = [];
    const wheelParts = new Map(); // pivot -> [geometries]
    for (const p of wheelPivots) wheelParts.set(p, []);
    const pivotInverse = new Map();
    for (const p of wheelPivots) {
      _m.copy(p.matrixWorld).premultiply(rootInverse);
      pivotInverse.set(p, new THREE.Matrix4().copy(_m).invert());
    }
    for (const { mesh, matrix } of meshes) {
      // Which pivot (if any) owns this mesh? The nearest wheel-pivot
      // ancestor wins; a mesh under two pivots is impossible in a car.
      let owner = null;
      let o = mesh;
      while (o && o !== scene) {
        if (wheelParts.has(o)) { owner = o; break; }
        o = o.parent;
      }
      if (owner) {
        const local = new THREE.Matrix4().copy(matrix).premultiply(pivotInverse.get(owner));
        wheelParts.get(owner).push(paintPart(mesh, local));
      } else {
        bodyParts.push(paintPart(mesh, matrix));
      }
    }
    if (!bodyParts.length) { missing.push('body'); return null; }
    const bodyGeo = _mergeParts(THREE, bodyParts);
    if (!bodyGeo) { missing.push('body-merge'); return null; }

    const wheels = [];
    for (const p of wheelPivots) {
      const parts = wheelParts.get(p) || [];
      if (!parts.length) { missing.push('wheel-empty:' + (p.name || '?')); continue; }
      const geo = _mergeParts(THREE, parts);
      if (!geo) { missing.push('wheel-merge:' + (p.name || '?')); continue; }
      // Pivot position relative to the scene root (= car local space).
      const pos = new THREE.Vector3();
      _m.copy(p.matrixWorld).premultiply(rootInverse);
      pos.setFromMatrixPosition(_m);
      wheels.push({ geo, x: pos.x, y: pos.y, z: pos.z, radius: Math.max(0.2, pos.y), name: p.name || '' });
    }
    for (const g of bodyParts) g.dispose();
    for (const parts of wheelParts.values()) for (const g of parts) g.dispose();
    return {
      bodyGeo, bodyTris: _trisOf(bodyGeo),
      wheels, wheelCount: wheels.length,
      tris: _trisOf(bodyGeo) + wheels.reduce((s, w) => s + _trisOf(w.geo), 0),
      missing,
    };
  } catch (e) {
    return null;
  }
}

// Build the live group for one baked vehicle: body mesh + one pivot Group
// per wheel. Clone the returned group per vehicle (geometries shared).
// `material` is the caller's shared baked material (makeBakedMaterial).
export function buildBakedVehicleGroup(THREE, baked, material) {
  if (!baked || !baked.bodyGeo) return null;
  const group = new THREE.Group();
  const body = new THREE.Mesh(baked.bodyGeo, material);
  body.castShadow = true;
  group.add(body);
  const pivots = [];
  for (const w of baked.wheels) {
    const pivot = new THREE.Group();
    pivot.position.set(w.x, w.y, w.z);
    const mesh = new THREE.Mesh(w.geo, material);
    mesh.castShadow = true;
    pivot.add(mesh);
    group.add(pivot);
    pivots.push(pivot);
  }
  return { group, bodyMesh: body, wheelPivots: pivots, wheelRadius: baked.wheels.length ? baked.wheels[0].radius : 0.35 };
}

// ROUND 14 (W5, P-PARKED): a parked car never spins its wheels, so the
// whole baked vehicle collapses into ONE mesh (1 draw call): the body
// geometry + each wheel geometry translated to its pivot position,
// merged. All parts carry position/normal/uv/color + index, so the
// merge is exact. Returns the mesh, or null on any failure.
export function buildParkedBakedMesh(THREE, baked, material) {
  if (!baked || !baked.bodyGeo) return null;
  try {
    const geos = [baked.bodyGeo];
    for (const w of baked.wheels) {
      const g = w.geo.clone();
      g.applyMatrix4(new THREE.Matrix4().makeTranslation(w.x, w.y, w.z));
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) return null;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  } catch (e) {
    return null;
  }
}
