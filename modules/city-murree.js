/**
 * Grand City Chase — MURREE SNOW (Round 14, W1)
 * =================================================
 * Snow-covered Grand Peak + mountain areas ("Murree in winter").
 * Extends the Round 13 (W41) snow weather — it does NOT replace it:
 *
 *   base snow (city-snow.js, already wired in world.js):
 *     city snowfall (2 Points layers, tiers Low 300 .. Ultra 1500),
 *     ground/roof/sidewalk coverage via createSnowCover, weather
 *     'clear' | 'rain' | 'snow', snowAmount lerps 0..1 at 0.7/s.
 *   murree snow (this file):
 *     (1) mountain snow coverage — white caps + snowy slopes on the
 *         displaced Grand Peak mesh, blended BY HEIGHT AND SLOPE
 *         (vertex colours: high + gentle = white, low + steep = bare),
 *         plus snow-dusted mountain pines / summit rocks / boulders /
 *         trail (material lerp with a per-kind max — pines are dusted,
 *         not painted white).
 *     (2) mountain snowfall — a THIRD Points layer fixed on the
 *         massif, denser than the city field (up to 2x the flakes when
 *         the camera is in the mountains), same slow fall + sway +
 *         wind as the base snow, floor = the real terrainHeight so a
 *         flake lands on the slope, never inside the mountain.
 *     (3) cold mountain atmosphere — drifting mist sprites in the
 *         valleys (NOT scene.fog — W23 owns fog; mist is local, only
 *         near the mountains) + a cold bluish light tint, exposed as
 *         a pure factor for world.js applyTimeOfDay to use.
 *     (4) quality scaling — mountain flake counts capped per tier;
 *         the layer hides + skips its update entirely when the camera
 *         is far from the mountains, so the city costs nothing extra.
 *
 * MODELS: none. Everything here is procedural (canvas textures,
 * vertex colours, Points, Sprites, material lerps on the terrain's
 * own meshes/materials). No model was downloaded, no sign-in was
 * attempted, no CREDITS.md line is owed (owner reminder 3 Dec
 * ~10:07 PKT — Mint/Vinish first — applies to new models; this
 * worker adds zero models, so there is nothing to credit).
 *
 * What this module NEVER touches (coordinator / W2 owns those):
 *   - world.js / index.html (no edits by this worker — the wiring is
 *     a patch spec in r14-w1-notes.md).
 *   - scene.fog / fogDensityFor (W23 owns fog).
 *   - the `weather` state / setWeather (world.js owns it; the Murree
 *     system is driven BY the already-lerped snowAmount — see Usage).
 *   - the base snow controller (createSnow) — this module ADDS the
 *     mountain layer alongside it; it never re-creates or re-tiers it.
 *
 * Usage (coordinator wiring — patch spec in r14-w1-notes.md):
 *   import { createMurreeSnow } from './city-murree.js';
 *   const murree = createMurreeSnow({ THREE, group,
 *     mountainMesh: terrainResult.mountain.mesh,        // NEW return field (patch §A)
 *     mountainMats: terrainResult.mountain.mats,        // NEW return field (patch §A)
 *     terrainHeight });
 *   // per frame, in applyWeather / update():
 *   murree.setSnowfall(snowAmount); murree.setMountainSnow(snowAmount);
 *   murree.update(dt, { x: camera.position.x, z: camera.position.z }, qualityLevel);
 *   // cold light, in applyTimeOfDay after k is computed:
 *   const cold = murree.getColdFactor(); // 0..1
 *   sunMoon.color.copy(k.sun).lerp(new THREE.Color(0xdfe8ff), cold * 0.5);
 *   sunMoon.intensity = k.sunI * (1 - 0.12 * cold);
 *
 * @module city-murree
 */
import * as THREE from 'three';
import { createSnowCover, snowflakeTexture, SNOW_COLOR } from './city-snow.js';
import { terrainHeight as terrainHeightFn, MOUNTAIN_PEAKS } from './city-terrain.js';

/** Grand Peak massif — same bounds as the displaced mesh in
 *  city-terrain.js (PlaneGeometry 122x158 centred (367,-213)) and the
 *  MOUNTAIN_PEAKS analytic field. */
export const MURREE_CENTER = Object.freeze({ x: 367, z: -213 });
export const MURREE_BOUNDS = Object.freeze({ minX: 306, maxX: 428, minZ: -292, maxZ: -134 });
export const MURREE_PEAK_HEIGHT = 28;

/**
 * Particle budget per quality level (index.html qualityLevel 0..3).
 * `mountain` = this module's massif layer (buffered once at 1000,
 * drawRange only — never reallocates). `city` = the base W41 snow
 * tiers (unchanged). `total` = the cap the owner asked to see
 * (Low ~300 / Medium ~800 / High ~1500 / Full HD ~2500): the base
 * snow already budgets 300/700/1100/1500, so the mountain layer adds
 * 100/300/600/1000 on top — Ultra lands exactly on 2500, Low/Medium/
 * High run slightly above the guide because the base budget is fixed.
 * The mountain layer is only DRAWN near the mountains (drawn count
 * scales with mountainProximityFactor), and its update is skipped
 * entirely when the camera is far away — the city never pays for it.
 */
export const MURREE_TIERS = Object.freeze([
  Object.freeze({ level: 0, name: 'low', mountain: 100, city: 300, total: 400 }),
  Object.freeze({ level: 1, name: 'medium', mountain: 300, city: 700, total: 1000 }),
  Object.freeze({ level: 2, name: 'high', mountain: 600, city: 1100, total: 1700 }),
  Object.freeze({ level: 3, name: 'ultra', mountain: 1000, city: 1500, total: 2500 }),
]);
export const MURREE_FLAKE_BUFFER = 1000;
/** Flake field: fixed box over the massif (not player-anchored —
 *  the mountains do not move). Height 42 m clears the 28 m summit. */
export const MURREE_FIELD = Object.freeze({ minX: 306, maxX: 428, minZ: -292, maxZ: -134, height: 42 });

/** Mist: 6 large soft sprites drifting in the valleys. Opacity cap
 *  0.22 — light mist, never a white-out (distant buildings must stay
 *  readable, owner's 2 Dec distant-clarity decision). */
export const MURREE_MIST_COUNT = 6;
export const MURREE_MIST_MAX_OPACITY = 0.22;

/** Per-kind max whitening for the mountain materials (createSnowCover
 *  `max` — see the city-snow.js extension). Pines are snow-DUSTED
 *  (needles stay green under the snow); rocks/boulders take more;
 *  the dirt trail is almost fully covered, like a real snowy path. */
export const MURREE_COVER_MAX = Object.freeze({ pine: 0.45, rock: 0.6, boulder: 0.6, trail: 0.85 });

/* ------------------------------------------------------------------ */
/* Pure rules (no THREE, no DOM — harness-provable)                    */
/* ------------------------------------------------------------------ */

/** Finite-number clamp to 0..1. Bad input (NaN, Infinity, string,
 *  undefined) becomes 0 — an API guard, never a throw. */
export function clamp01(v) {
  const n = typeof v === 'number' && isFinite(v) ? v : 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/** Smoothstep that also works reversed (a > b gives a falling ramp —
 *  used for the slope term). */
export function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Deterministic 0..1 hash of a ground position (no Math.random —
 *  the snow line must look identical every load). */
export function hash2(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Snow coverage factor for one terrain vertex — THE Murree snow-line
 * rule. height = terrain metres (0..28), steepness = 1 - normal.y
 * (0 = flat, ~0.22 = the steepest real slope on these cosine peaks,
 * 0.9 = a cliff). Snow sits high and gentle: nothing below ~5 m,
 * full cover above ~15 m on gentle ground; steep faces hold less
 * even at height (snow slides off rock). A ±1.5 m deterministic
 * wobble on the snow line keeps the edge natural, not a ruler line.
 * Returns 0..1, finite for any input.
 */
export function mountainSnowFactor(x, z, height, steepness) {
  const h = typeof height === 'number' && isFinite(height) ? height : 0;
  const s = typeof steepness === 'number' && isFinite(steepness) ? steepness : 0;
  const xx = typeof x === 'number' && isFinite(x) ? x : 0;
  const zz = typeof z === 'number' && isFinite(z) ? z : 0;
  const hEff = h + (hash2(xx, zz) - 0.5) * 3;
  const heightF = smoothstep(5, 15, hEff);
  const slopeF = smoothstep(0.42, 0.18, s);
  return clamp01(heightF * (0.3 + 0.7 * slopeF));
}

/**
 * How "in the mountains" a camera position is: 1 inside the massif
 * or within 60 m of its edge, falling to 0 at 180 m out. Drives the
 * mountain flake density, the mist, and the cold light — all three
 * fade in together as the player climbs toward Grand Peak.
 */
export function mountainProximityFactor(x, z) {
  if (typeof x !== 'number' || !isFinite(x) || typeof z !== 'number' || !isFinite(z)) return 0;
  const dx = Math.max(MURREE_BOUNDS.minX - x, 0, x - MURREE_BOUNDS.maxX);
  const dz = Math.max(MURREE_BOUNDS.minZ - z, 0, z - MURREE_BOUNDS.maxZ);
  return 1 - smoothstep(60, 180, Math.hypot(dx, dz));
}

/**
 * Cold bluish light for world.js applyTimeOfDay: sun colour lerps
 * toward cold blue-white 0xdfe8ff (same target as the W41 snow-light
 * proposal) and loses a little glare; hemi lifts very slightly.
 * factor 0 = no change (today's look, exactly).
 */
export function coldLightParams(factor) {
  const f = clamp01(factor);
  return Object.freeze({
    sunColor: 0xdfe8ff,
    sunLerp: 0.5 * f,
    sunIntensityScale: 1 - 0.12 * f,
    hemiIntensityScale: 1 + 0.08 * f,
  });
}

/* ------------------------------------------------------------------ */
/* Canvas painters (stub-safe — same 2D calls as city-snow.js)         */
/* ------------------------------------------------------------------ */

function getDoc(opts) {
  const doc = (opts && opts.document) || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new Error('city-murree: no document available for canvas textures');
  }
  return doc;
}

/**
 * One soft irregular mist blob on a transparent 128x128 canvas:
 * radial falloff + a few offset lobes so a sprite never reads as a
 * perfect circle. Shared by all mist sprites (one texture).
 */
export function mistTexture(opts = {}) {
  const doc = getDoc(opts);
  const c = doc.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const blob = (cx, cy, r, a) => {
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, `rgba(235,242,250,${a})`);
    gr.addColorStop(0.6, `rgba(235,242,250,${a * 0.45})`);
    gr.addColorStop(1, 'rgba(235,242,250,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  };
  blob(64, 64, 62, 0.55);
  blob(40, 58, 34, 0.4);
  blob(88, 70, 36, 0.4);
  blob(64, 40, 30, 0.35);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Mountain snowfall — the massif flake layer                          */
/* ------------------------------------------------------------------ */

const LERP_RATE = 0.7; // same fade rate as rain/snowAmount in world.js

function makeMountainFlakes(THREE, group, heightFn, opts) {
  const texture = snowflakeTexture(opts);
  const count = MURREE_FLAKE_BUFFER;
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  const swayAmp = new Float32Array(count);
  const F = MURREE_FIELD;
  for (let i = 0; i < count; i++) {
    const x = F.minX + Math.random() * (F.maxX - F.minX);
    const z = F.minZ + Math.random() * (F.maxZ - F.minZ);
    const floor = heightFn(x, z);
    pos[i * 3] = x;
    pos[i * 3 + 1] = floor + Math.random() * F.height;
    pos[i * 3 + 2] = z;
    speed[i] = 2.0 + Math.random() * 1.5; // same slow snow as the base layer
    phase[i] = Math.random() * Math.PI * 2;
    swayAmp[i] = 0.4 + Math.random() * 0.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.85, map: texture, color: 0xffffff,
    transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  points.frustumCulled = false; // the field is fixed on the massif, not the camera
  group.add(points);
  return { points, geo, mat, pos, speed, phase, swayAmp, count, baseOpacity: 0.9 };
}

/* ------------------------------------------------------------------ */
/* Valley mist — drifting sprites, mountains only                      */
/* ------------------------------------------------------------------ */

// Valley anchor points (inside the massif; y is set from
// terrainHeight at build time + a few metres so the mist hangs in
// the valley air, not under the slope).
const MIST_SPOTS = [
  [330, -180, 46, 20], [395, -190, 52, 22], [350, -240, 48, 20],
  [405, -260, 44, 18], [365, -150, 50, 20], [320, -260, 46, 19],
];

function makeMountainMist(THREE, group, heightFn, opts) {
  const texture = mistTexture(opts);
  const sprites = [];
  for (let i = 0; i < MURREE_MIST_COUNT; i++) {
    const [x, z, w, h] = MIST_SPOTS[i % MIST_SPOTS.length];
    const mat = new THREE.SpriteMaterial({
      map: texture, color: 0xeef4fa, transparent: true,
      opacity: 0, depthWrite: false,
    });
    const s = new THREE.Sprite(mat);
    const groundY = heightFn(x, z);
    s.position.set(x, groundY + 4 + (i % 3), z);
    s.scale.set(w, h, 1);
    s.visible = false;
    group.add(s);
    sprites.push({ sprite: s, mat, baseX: x, baseZ: z, baseY: s.position.y, phase: i * 1.7, wobble: 0.8 + (i % 3) * 0.4 });
  }
  return sprites;
}

/* ------------------------------------------------------------------ */
/* Mountain snow coverage — vertex snow + material dusting             */
/* ------------------------------------------------------------------ */

/**
 * createMountainCover(THREE) — the coverage half for the massif.
 *
 * (a) VERTEX SNOW on the displaced mountain mesh (attachMesh): the
 *     mesh keeps its own slope material, but the material goes white
 *     + vertexColors ON and the colour attribute carries the blend:
 *     base slope green (0x5a7a3a, the mesh's original colour — the
 *     rendered look at amount 0 is EXACTLY today's look, white x
 *     green = green) lerped toward SNOW_COLOR by
 *     mountainSnowFactor(x, z, height, steepness) * amount. NOT a
 *     white filter over everything: low valleys stay green, the
 *     snow line sits at ~5-15 m, steep faces stay bare.
 *     Assumption (true for the terrain mesh): the mesh OWNS its
 *     material — slopeMat is local to buildTerrain and used by no
 *     other mesh. attachMesh() is a no-op (returns false) when the
 *     mesh has no position attribute.
 * (b) MATERIAL DUSTING for mountain trees/rocks/trail
 *     (registerMountainMaterials): pine/rock/boulder/trail materials
 *     registered on the W41 createSnowCover with a per-kind max, so
 *     pines get snow-dusted, not painted white.
 */
export function createMountainCover(THREE, opts = {}) {
  const cover = createSnowCover(THREE, opts);
  const snowColor = new THREE.Color(SNOW_COLOR);
  const _c = new THREE.Color();
  let mesh = null;
  let meshBaseHex = 0x5a7a3a;
  let factors = null; // per-vertex snow factor (0..1), computed once
  let lastAmount = -1;
  let attached = false;

  function attachMesh(m) {
    if (!m || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return false;
    if (!m.material || typeof m.material.color === 'undefined') return false;
    mesh = m;
    meshBaseHex = m.material.color.getHex();
    const posAttr = m.geometry.attributes.position;
    const n = posAttr.count;
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    const norAttr = m.geometry.attributes.normal;
    factors = new Float32Array(n);
    const colors = new Float32Array(n * 3);
    _c.setHex(meshBaseHex);
    for (let i = 0; i < n; i++) {
      const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
      const ny = norAttr ? norAttr.getY(i) : 1;
      factors[i] = mountainSnowFactor(x, z, y + 0.3, 1 - ny);
      colors[i * 3] = _c.r; colors[i * 3 + 1] = _c.g; colors[i * 3 + 2] = _c.b;
    }
    m.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Material goes white; the vertex colours now carry the look.
    // At amount 0 the colours ARE the base hex, so white x base =
    // the exact original render. Never touches other meshes: the
    // terrain slope material belongs to this mesh alone.
    m.material.vertexColors = true;
    m.material.color.setHex(0xffffff);
    m.material.needsUpdate = true;
    attached = true;
    lastAmount = -1;
    return true;
  }

  function applyVertexSnow(amount) {
    if (!attached || !mesh) return false;
    if (Math.abs(amount - lastAmount) < 0.0005) return false;
    lastAmount = amount;
    const colorAttr = mesh.geometry.attributes.color;
    const arr = colorAttr.array;
    const n = factors.length;
    for (let i = 0; i < n; i++) {
      const f = factors[i] * amount;
      // lerp(base, snow, f) per channel, computed from the stored
      // base hex (no drift over repeated applies).
      _c.setHex(meshBaseHex).lerp(snowColor, f);
      arr[i * 3] = _c.r; arr[i * 3 + 1] = _c.g; arr[i * 3 + 2] = _c.b;
    }
    colorAttr.needsUpdate = true;
    return true;
  }

  function registerMountainMaterials(mats = {}) {
    let n = 0;
    const map = { pine: 'pine', rock: 'rock', boulder: 'rock', trail: 'pad' };
    for (const key of Object.keys(MURREE_COVER_MAX)) {
      const m = mats[key];
      if (!m) continue;
      if (cover.register(m, map[key] || 'pad', MURREE_COVER_MAX[key])) n++;
    }
    return n;
  }

  return {
    cover, // the underlying W41 registry (snapshot/restore/debug)
    attachMesh,
    isAttached() { return attached; },
    getMeshBaseHex() { return meshBaseHex; },
    /** Per-vertex snow factors (copy) — harness checks the height bands. */
    getFactors() { return factors ? Array.from(factors) : []; },
    registerMountainMaterials,
    apply(amount) {
      const a = clamp01(amount);
      cover.applySnow(a);
      applyVertexSnow(a);
      return a;
    },
    restore() { return this.apply(0); },
    isFullyRestored() {
      if (!cover.isFullyRestored()) return false;
      if (!attached || !mesh) return true;
      const arr = mesh.geometry.attributes.color.array;
      _c.setHex(meshBaseHex);
      for (let i = 0; i < factors.length; i++) {
        if (Math.abs(arr[i * 3] - _c.r) > 1 / 255 ||
            Math.abs(arr[i * 3 + 1] - _c.g) > 1 / 255 ||
            Math.abs(arr[i * 3 + 2] - _c.b) > 1 / 255) return false;
      }
      return true;
    },
  };
}

/* ------------------------------------------------------------------ */
/* createMurreeSnow — the orchestrator                                 */
/* ------------------------------------------------------------------ */

/**
 * createMurreeSnow(ctx) — ctx: {
 *   THREE (required), group (optional — a new Group is created when
 *   omitted and returned as `group`), terrainHeight (optional —
 *   defaults to the analytic terrainHeight from city-terrain.js),
 *   mountainMesh (optional — the displaced Grand Peak mesh; without
 *   it the vertex snow is skipped, flakes + mist still work),
 *   mountainMats (optional — { pine, rock, boulder, trail }),
 *   qualityLevel (default 1 Medium), wind (default { x: 1.2, z: 0.4 },
 *   same as the base snow) }
 * Returns { group, setSnowfall, setMountainSnow, update, ... } —
 * the API the task specifies, plus read-only probes for the harness
 * and the wiring (getColdFactor drives the cold-light patch).
 *
 * setSnowfall(0..1): mountain-flake intensity target (lerps 0.7/s).
 * setMountainSnow(0..1): coverage target — ground/vertex snow +
 *   mist + cold light all follow this (lerps 0.7/s). In the wiring
 *   both are fed the world's already-lerped snowAmount.
 * update(dt, cameraPos, qualityTier): advance one frame. cameraPos =
 *   { x, z } (the CAMERA, not the player — mist/light are about what
 *   is seen). qualityTier 0..3 overrides the stored tier for this
 *   call when given. dt clamped to 0.1 like world.js update().
 */
export function createMurreeSnow(ctx = {}) {
  const THREE = ctx.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-murree: createMurreeSnow needs ctx.THREE');
  const group = ctx.group || new THREE.Group();
  const heightFn = typeof ctx.terrainHeight === 'function' ? ctx.terrainHeight : terrainHeightFn;
  const safeHeight = (x, z) => {
    try {
      const h = heightFn(x, z);
      return typeof h === 'number' && isFinite(h) ? h : 0;
    } catch (e) { return 0; }
  };

  const flakes = makeMountainFlakes(THREE, group, safeHeight, ctx);
  const mist = makeMountainMist(THREE, group, safeHeight, ctx);
  const cover = createMountainCover(THREE, ctx);
  if (ctx.mountainMesh) cover.attachMesh(ctx.mountainMesh);
  if (ctx.mountainMats) cover.registerMountainMaterials(ctx.mountainMats);

  let snowfallTarget = 0;
  let snowfallAmount = 0;
  let mountainTarget = 0;
  let mountainAmount = 0;
  let coldFactor = 0;
  let elapsed = 0;
  let qualityLevel = 1;
  let drawn = 0;
  let windX = ctx.wind && typeof ctx.wind.x === 'number' ? ctx.wind.x : 1.2;
  let windZ = ctx.wind && typeof ctx.wind.z === 'number' ? ctx.wind.z : 0.4;

  function applyQualityLevel(level) {
    const l = typeof level === 'number' && isFinite(level)
      ? Math.max(0, Math.min(3, level | 0)) : qualityLevel;
    qualityLevel = l;
    return MURREE_TIERS[l];
  }
  applyQualityLevel(typeof ctx.qualityLevel === 'number' ? ctx.qualityLevel : 1);

  function updateFlakes(step) {
    const { pos, speed, phase, swayAmp, count } = flakes;
    const F = MURREE_FIELD;
    const n = Math.min(count, drawn);
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= speed[i] * step;
      pos[i * 3] += (windX + Math.sin(elapsed * 0.9 + phase[i]) * swayAmp[i]) * step;
      pos[i * 3 + 2] += (windZ + Math.cos(elapsed * 0.7 + phase[i]) * swayAmp[i] * 0.6) * step;
      const floor = safeHeight(pos[i * 3], pos[i * 3 + 2]) + 0.2;
      if (pos[i * 3 + 1] < floor) {
        // Land on the slope, then recycle to high above it — a flake
        // never sits below the terrain and never pops in at an edge.
        pos[i * 3 + 1] = floor + 26 + Math.random() * 14;
        pos[i * 3] = F.minX + Math.random() * (F.maxX - F.minX);
        pos[i * 3 + 2] = F.minZ + Math.random() * (F.maxZ - F.minZ);
      }
      // Wrap sideways inside the fixed massif box.
      if (pos[i * 3] > F.maxX) pos[i * 3] -= (F.maxX - F.minX);
      else if (pos[i * 3] < F.minX) pos[i * 3] += (F.maxX - F.minX);
      if (pos[i * 3 + 2] > F.maxZ) pos[i * 3 + 2] -= (F.maxZ - F.minZ);
      else if (pos[i * 3 + 2] < F.minZ) pos[i * 3 + 2] += (F.maxZ - F.minZ);
    }
    flakes.geo.attributes.position.needsUpdate = true;
  }

  return {
    group,
    flakes: flakes.points,
    mistSprites: mist.map((m) => m.sprite),
    cover,
    /** Mountain-flake intensity target (0..1). Clamped; bad input -> 0. */
    setSnowfall(v) { snowfallTarget = clamp01(v); return snowfallTarget; },
    getSnowfall() { return snowfallTarget; },
    getSnowfallAmount() { return snowfallAmount; },
    /** Mountain coverage target (0..1): vertex snow + dusting + mist + cold light. */
    setMountainSnow(v) { mountainTarget = clamp01(v); return mountainTarget; },
    getMountainSnow() { return mountainTarget; },
    getMountainSnowAmount() { return mountainAmount; },
    /** Cold bluish light factor (0..1) for the applyTimeOfDay patch. */
    getColdFactor() { return coldFactor; },
    setQualityLevel: applyQualityLevel,
    getQualityLevel() { return qualityLevel; },
    getCounts() {
      const t = MURREE_TIERS[qualityLevel];
      return { buffer: MURREE_FLAKE_BUFFER, drawn, tier: { ...t }, total: t.total };
    },
    setWind(x, z) {
      if (typeof x === 'number' && isFinite(x)) windX = x;
      if (typeof z === 'number' && isFinite(z)) windZ = z;
      return { x: windX, z: windZ };
    },
    getWind() { return { x: windX, z: windZ }; },
    getElapsed() { return elapsed; },
    /** First n mountain flake positions as [x, y, z] (harness/debug). */
    getFlakePositions(n = 10) {
      const out = [];
      const m = Math.max(0, Math.min(n | 0, MURREE_FLAKE_BUFFER));
      for (let i = 0; i < m; i++) out.push([flakes.pos[i * 3], flakes.pos[i * 3 + 1], flakes.pos[i * 3 + 2]]);
      return out;
    },
    /** Mist sprite opacities (harness/debug). */
    getMistOpacities() { return mist.map((m) => m.mat.opacity); },
    /**
     * Advance one frame. cameraPos = { x, z } of the CAMERA (mist and
     * cold light are about what is seen). qualityTier 0..3 overrides
     * the stored tier when given. dt clamped to 0.1; bad dt -> 0.
     */
    update(dt, cameraPos = {}, qualityTier) {
      const step = typeof dt === 'number' && isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
      elapsed += step;
      if (typeof qualityTier === 'number' && isFinite(qualityTier)) applyQualityLevel(qualityTier);
      snowfallAmount += THREE.MathUtils.clamp(snowfallTarget - snowfallAmount, -step * LERP_RATE, step * LERP_RATE);
      mountainAmount += THREE.MathUtils.clamp(mountainTarget - mountainAmount, -step * LERP_RATE, step * LERP_RATE);
      const camX = cameraPos && typeof cameraPos.x === 'number' && isFinite(cameraPos.x) ? cameraPos.x : 0;
      const camZ = cameraPos && typeof cameraPos.z === 'number' && isFinite(cameraPos.z) ? cameraPos.z : 0;
      const proximity = mountainProximityFactor(camX, camZ);
      coldFactor = mountainAmount * proximity;

      // Mountain flakes: only near the mountains, denser the closer
      // the camera gets (drawn = tier max x proximity). Far away the
      // layer hides and its update is skipped — zero city cost.
      const tier = MURREE_TIERS[qualityLevel];
      drawn = Math.round(tier.mountain * proximity);
      const flakesVis = snowfallAmount > 0.02 && proximity > 0.02 && drawn > 0;
      flakes.points.visible = flakesVis;
      flakes.mat.opacity = snowfallAmount * flakes.baseOpacity;
      flakes.geo.setDrawRange(0, flakesVis ? drawn : 0);
      if (flakesVis) updateFlakes(step);

      // Valley mist: fades in with coverage + proximity, drifts slowly.
      const mistTarget = MURREE_MIST_MAX_OPACITY * mountainAmount * proximity;
      for (const m of mist) {
        const want = mistTarget * (0.75 + 0.25 * Math.sin(m.phase));
        m.mat.opacity += THREE.MathUtils.clamp(want - m.mat.opacity, -step * 0.25, step * 0.25);
        m.sprite.visible = m.mat.opacity > 0.005;
        if (m.sprite.visible) {
          m.sprite.position.x = m.baseX + Math.sin(elapsed * 0.05 + m.phase) * 6 * m.wobble;
          m.sprite.position.z = m.baseZ + Math.cos(elapsed * 0.04 + m.phase) * 5 * m.wobble;
        }
      }

      // Coverage: vertex snow + pine/rock/boulder/trail dusting.
      cover.apply(mountainAmount);

      return { snowfall: snowfallAmount, mountain: mountainAmount, cold: coldFactor, drawn, proximity };
    },
  };
}

export { MOUNTAIN_PEAKS };
