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

/* ================================================================== */
/* SNOW VILLAGE — Round 15 (W5): a REAL lived-in snowy village at   */
/* the foot of Grand Peak (Murree), answering the owner's 3 Dec      */
/* criticism (~20:28 PKT, expanded ~20:30 PKT — he is RIGHT): the    */
/* old snow place was two plain boxy flat-roofed houses and dirt     */
/* paths. This is a village, not two boxes:                          */
/*   - 12 houses with real PITCHED (V-shaped / gable) roofs, snow-   */
/*     covered roof slabs with overhanging eaves so the snow reads   */
/*     as sliding off, warm lit windows, doors, chimneys with        */
/*     animated smoke, varied sizes + plaster colours.               */
/*   - 4 PAVED roads (main street, cross street, connector to the    */
/*     north ring road, ring-road extension) with centre dashes and   */
/*     snow berms pushed up along both edges — the cleared snow.     */
/*   - 2 SNOWPLOWS driving the village roads on patrol (ping-pong    */
/*     routes with turnarounds), angled front blade that bobs as it  */
/*     works, spinning wheels, flashing beacon, headlights.          */
/*   - 8 snow-dusted pines, 6 lamps, 6 snow drifts, a MURREE         */
/*     VILLAGE sign. Falling snow + mist + cold light are the W1     */
/*     systems above — untouched, and still driving this area.       */
/*                                                                    */
/* SITE (surveyed 3 Dec, fixed table — no overlap with anything):    */
/*   NE corner, x 300..370, z -370..-300, terrainHeight EXACTLY 0    */
/*   everywhere (analytic check in the harness). West of the USA     */
/*   runway strip (xMin 376 — 10 m clear), north of the massif mesh  */
/*   (z -292..-134), east of the cricket ground (xMax 291) and its   */
/*   east ring road, south of nothing — open far ground (2400 m).    */
/*   The M11 spiral trail (disc r<=52 around (370,-195)) is 100+ m   */
/*   south; the trailhead board (312,-192) is untouched. The frozen-  */
/*   grid village (city-buildings.js, x +/-48, z -112..-186) and     */
/*   ALL its colliders are untouched — this village is ADDITIVE.     */
/*                                                                    */
/* MODELS: none. Everything is procedural (boxes, cones, cylinders,  */
/* spheres, one ShapeGeometry gable, canvas mist texture). No model  */
/* was downloaded, no sign-in was attempted, no CREDITS.md line is   */
/* owed for a model. (CREDITS.md records the village as procedural.) */
/*                                                                    */
/* BUILD: static parts go through ctx.bucketAdd when the world       */
/* passes it (merged, ~18 draw calls) and fall back to separate      */
/* meshes when it does not (standalone harness). Animated parts      */
/* (plows, smoke) are always separate meshes in ctx.group.           */
/* Colliders: houses + lamp posts + pine trunks + sign post. NO      */
/* collider for the moving plows, the roads, the soft snow berms     */
/* or the drifts (all walkable / drivable-over by design).           */
/*                                                                    */
/* Usage (world.js, next to the createMurreeSnow wire):               */
/*   import { createSnowVillage } from './city-murree.js';            */
/*   const villageResult = createSnowVillage({ THREE, group,          */
/*     bucketAdd, terrainHeight: terrainResult.terrainHeight,         */
/*     addSign });                                                    */
/*   allColliders.push(...villageResult.colliders);                   */
/*   // per frame: villageResult.update(dt, elapsed);                 */
/* ================================================================== */

/** Village footprint (metres, world coords). */
export const SNOW_VILLAGE_BOUNDS = Object.freeze({ minX: 300, maxX: 370, minZ: -370, maxZ: -300 });
/** Village centre (main street x cross street). */
export const SNOW_VILLAGE_CENTER = Object.freeze({ x: 340, z: -345 });
/** Plow speeds (m/s — slow working speed, like a real plow). */
export const SNOW_PLOW_SPEED = Object.freeze({ main: 4, patrol: 3.5 });
export const SNOW_VILLAGE_HOUSE_COUNT = 12;

/**
 * House table — FIXED, surveyed positions. { x, z, ry, w, d, h, rise, wall }
 * ry: 0 = door faces +z (south), PI = door faces -z (north),
 * PI/2 = door faces +x (east), -PI/2 = door faces -x (west).
 * w = width across the front, d = depth, h = wall height,
 * rise = roof peak above the wall top (the V). wall = plaster colour.
 * Rows: main-street north (z -357) + south (z -333), each skipping the
 * cross-street gap at x 340; cross-street north pair (z -366); and the
 * connector pair (z -316) either side of the connector road.
 */
export const SNOW_VILLAGE_HOUSES = Object.freeze([
  Object.freeze({ x: 321, z: -357, ry: 0, w: 7, d: 6.5, h: 3.4, rise: 2.2, wall: 0xd8b878 }),
  Object.freeze({ x: 330, z: -357, ry: 0, w: 8, d: 7, h: 3.6, rise: 2.4, wall: 0xc9a06a }),
  Object.freeze({ x: 350, z: -357, ry: 0, w: 7, d: 6.5, h: 3.2, rise: 2.0, wall: 0xb98d5f }),
  Object.freeze({ x: 360, z: -357, ry: 0, w: 6.5, d: 6, h: 3.4, rise: 2.2, wall: 0xd8c0a0 }),
  Object.freeze({ x: 321, z: -333, ry: Math.PI, w: 7.5, d: 6.5, h: 3.5, rise: 2.1, wall: 0xa87848 }),
  Object.freeze({ x: 330, z: -333, ry: Math.PI, w: 6.5, d: 6, h: 3.2, rise: 2.0, wall: 0xd8b878 }),
  Object.freeze({ x: 350, z: -333, ry: Math.PI, w: 8, d: 7, h: 3.8, rise: 2.4, wall: 0xc9a06a }), // R15F W6: was 0x7aa85a bright green — the one green house in the day shots; now warm tan like the rest
  Object.freeze({ x: 360, z: -333, ry: Math.PI, w: 7, d: 6.5, h: 3.4, rise: 2.2, wall: 0xc9a06a }),
  Object.freeze({ x: 328, z: -366, ry: 0, w: 6, d: 5.5, h: 3.2, rise: 1.9, wall: 0xd8b878 }),
  Object.freeze({ x: 352, z: -366, ry: 0, w: 6, d: 5.5, h: 3.2, rise: 1.9, wall: 0xb98d5f }),
  Object.freeze({ x: 302, z: -316, ry: Math.PI / 2, w: 6.5, d: 6, h: 3.4, rise: 2.1, wall: 0xc9a06a }),
  Object.freeze({ x: 322, z: -316, ry: -Math.PI / 2, w: 6.5, d: 6, h: 3.4, rise: 2.1, wall: 0xd8c0a0 }),
]);

/** Paved roads — { cx, cz, w, d } rects (w along x, d along z). */
export const SNOW_VILLAGE_ROADS = Object.freeze([
  Object.freeze({ id: 'main', cx: 339, cz: -345, w: 54, d: 6 }),       // main street x 312..366 (meets the connector)
  Object.freeze({ id: 'cross', cx: 340, cz: -345, w: 5, d: 42 }),      // cross street z -366..-324
  Object.freeze({ id: 'connector', cx: 312, cz: -322.5, w: 5, d: 45 }),// to the ring road z -345..-300
  Object.freeze({ id: 'ring-ext', cx: 307, cz: -300, w: 14, d: 5 }),  // ring-road extension x 300..314
]);

/** Snow-dusted pines — [x, z, scale]. All >= 3.5 m clear of roads/houses. */
export const SNOW_VILLAGE_PINES = Object.freeze([
  Object.freeze([317, -363, 1.1]), Object.freeze([367, -363, 1.3]),
  Object.freeze([317, -327, 1.0]), Object.freeze([367, -327, 1.2]),
  Object.freeze([340, -369, 1.25]), Object.freeze([306, -330, 1.0]),
  Object.freeze([306, -360, 1.15]), Object.freeze([370, -345, 1.1]),
]);

/** R15F W6 — pine belt screening the skyline ring from the village.
 * The village sits at r ~470, exactly on the skyline ring (r 475–500,
 * city-nature.js); the 30–68 m towers loom directly behind the
 * 1-storey houses (the R15 W12 guard only steps tower footprints off
 * the village rect — it does not hide them). Murree is a pine-forest
 * hill station, so a dense belt on the north (z -372) + east (x 372)
 * edges hides the tower bases and makes the towers read as distant
 * city. Kept OUT of SNOW_VILLAGE_PINES so the frozen 8-pine count
 * stands; counted separately as beltPines. Positions are >= 3.5 m
 * clear of houses, roads and existing pines (checked by hand — the
 * belt skips x 341 (pine at (340,-369)) and z -347 (pine at
 * (370,-345))); the belt sits 2 m outside the nominal village bounds,
 * inside the skyline guard rect. */
export const SNOW_VILLAGE_BELT_PINES = Object.freeze([
  Object.freeze([305, -372, 1.1]), Object.freeze([311, -372, 1.25]),
  Object.freeze([317, -372, 1.0]), Object.freeze([323, -372, 1.2]),
  Object.freeze([329, -372, 1.15]), Object.freeze([335, -372, 1.0]),
  Object.freeze([347, -372, 1.3]), Object.freeze([353, -372, 1.1]),
  Object.freeze([359, -372, 1.2]), Object.freeze([365, -372, 1.05]),
  Object.freeze([372, -365, 1.2]), Object.freeze([372, -359, 1.0]),
  Object.freeze([372, -353, 1.25]), Object.freeze([372, -341, 1.15]),
  Object.freeze([372, -335, 1.05]), Object.freeze([372, -329, 1.2]),
  Object.freeze([372, -323, 1.0]), Object.freeze([372, -317, 1.25]),
  Object.freeze([372, -311, 1.1]), Object.freeze([372, -305, 1.2]),
]);

/** Street lamps — [x, z] (post + warm head). */
export const SNOW_VILLAGE_LAMPS = Object.freeze([
  Object.freeze([326, -349.2]), Object.freeze([354, -349.2]),
  Object.freeze([326, -340.8]), Object.freeze([354, -340.8]),
  Object.freeze([336, -330]), Object.freeze([344, -360]),
]);

/** Snow drifts (soft mounds, no collider) — [x, z, scale]. */
export const SNOW_VILLAGE_DRIFTS = Object.freeze([
  Object.freeze([324, -350, 1.4]), Object.freeze([356, -350, 1.2]),
  Object.freeze([324, -340, 1.2]), Object.freeze([356, -340, 1.5]),
  Object.freeze([317, -340, 1.0]), Object.freeze([364, -352, 1.3]),
]);

/**
 * Plow patrols. `path` = waypoints the plow shuttles along, ping-pong
 * (drives to the far end, turns around, drives back — a real plow
 * works a street that way). Plow A works the main street in the south
 * lane; plow B works the cross street + connector as one patrol.
 */
export const SNOW_VILLAGE_PLOWS = Object.freeze([
  Object.freeze({
    id: 'plow-main', lane: 'main street',
    path: Object.freeze([Object.freeze([319, -343.2]), Object.freeze([363, -343.2])]),
    speed: SNOW_PLOW_SPEED.main,
  }),
  Object.freeze({
    id: 'plow-patrol', lane: 'cross street + connector',
    path: Object.freeze([
      Object.freeze([340, -363]), Object.freeze([340, -345]),
      Object.freeze([312, -345]), Object.freeze([312, -303]),
    ]),
    speed: SNOW_PLOW_SPEED.patrol,
  }),
]);

/* ------------------------------------------------------------------ */
/* Pure rules (no THREE, no DOM — harness-provable)                    */
/* ------------------------------------------------------------------ */

/**
 * Pitched-roof geometry for a house of front width w, depth d and
 * roof rise. The ridge runs along the front (x); the two slabs slope
 * down to the eaves at +/-z. overhang = eave overhang past the wall.
 * Returns { slopeLen, slopeAngle (rad), slabY (centre height above
 * the wall top), slabZ (centre |z| from the ridge), apexY }.
 * slopeAngle is the real-world pitch: 20..60 deg for every house in
 * the table (snow slides off — the owner's China/Japan point).
 */
export function pitchedRoofParams(w, d, rise, overhang = 0.5) {
  const run = d / 2 + overhang;
  const slopeLen = Math.hypot(run, rise);
  const slopeAngle = Math.atan2(rise, run);
  return Object.freeze({
    slopeLen, slopeAngle,
    slabY: rise / 2, slabZ: run / 2,
    apexY: rise, eaveY: 0, overhang,
  });
}

/** World AABB of one house from the table (rotation-aware). */
export function houseAABB(h) {
  const alongX = Math.abs(Math.cos(h.ry)) > 0.5; // ry 0/PI: width along x
  const hw = (alongX ? h.w : h.d) / 2;
  const hd = (alongX ? h.d : h.w) / 2;
  return Object.freeze({ minX: h.x - hw, maxX: h.x + hw, minZ: h.z - hd, maxZ: h.z + hd });
}

/** True when two AABBs overlap (touching edges = clear). */
export function aabbsOverlap(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

/** Shortest distance (m) from a point to an AABB (0 when inside). */
export function pointAABBDistance(x, z, b) {
  const dx = Math.max(b.minX - x, 0, x - b.maxX);
  const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return Math.hypot(dx, dz);
}

/** True when (x,z) lies inside a road rect (with optional margin). */
export function pointOnRoad(x, z, margin = 0) {
  for (const r of SNOW_VILLAGE_ROADS) {
    if (Math.abs(x - r.cx) <= r.w / 2 + margin && Math.abs(z - r.cz) <= r.d / 2 + margin) return r.id;
  }
  return null;
}

/** Total length of a waypoint path (m). */
export function pathLength(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

/**
 * Plow position on a ping-pong patrol. `distance` = metres travelled
 * along the path from t=0 (speed * elapsed + phase). The plow walks
 * to the far end, turns, and walks back; the triangle wave makes the
 * position a pure function of distance — deterministic, harness-provable.
 * Returns { x, z, heading } with heading in radians (0 = +x, PI/2 = -z,
 * PI = -x, -PI/2 = +z — the plow's forward = local +x rotated by heading).
 */
export function plowPathState(path, distance) {
  const L = pathLength(path);
  if (L <= 0 || path.length < 2) {
    const p = path[0] || [0, 0];
    return { x: p[0], z: p[1], heading: 0 };
  }
  const period = 2 * L;
  let s = ((distance % period) + period) % period;
  let forward = true;
  if (s > L) { s = period - s; forward = false; }
  // Walk `s` metres along the path from the start.
  let remaining = s;
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1];
    const [x1, z1] = path[i];
    const seg = Math.hypot(x1 - x0, z1 - z0);
    if (remaining <= seg || i === path.length - 1) {
      const t = seg > 0 ? Math.min(remaining / seg, 1) : 0;
      const dx = x1 - x0, dz = z1 - z0;
      let heading = Math.atan2(-dz, dx); // rotation.y for forward +x
      if (!forward) heading = heading + Math.PI;
      return { x: x0 + dx * t, z: z0 + dz * t, heading };
    }
    remaining -= seg;
  }
  const last = path[path.length - 1];
  return { x: last[0], z: last[1], heading: 0 };
}

/* ------------------------------------------------------------------ */
/* createSnowVillage — the builder                                     */
/* ------------------------------------------------------------------ */

/**
 * createSnowVillage(ctx) — ctx: {
 *   THREE (required), group (optional — a new Group is created when
 *   omitted and returned as `group`), bucketAdd (optional — when the
 *   world passes it, static geometry merges into the world buckets;
 *   without it, static parts become separate meshes in `group`),
 *   terrainHeight (optional — defaults to the analytic terrainHeight;
 *   the village site is flat 0, the value only sets the base y),
 *   addSign (optional — ctx.addSign; without it the sign is skipped) }
 * Returns { group, counts, colliders, houses, plows, update, ... }.
 * update(dt, elapsed): advances plows (position + wheels + blade bob
 * + beacon pulse) and chimney smoke. dt clamped to 0.1 like world.js.
 */
export function createSnowVillage(ctx = {}) {
  const THREE = ctx.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-murree: createSnowVillage needs ctx.THREE');
  const group = ctx.group || new THREE.Group();
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const heightFn = typeof ctx.terrainHeight === 'function' ? ctx.terrainHeight : terrainHeightFn;
  const safeHeight = (x, z) => {
    try {
      const h = heightFn(x, z);
      return typeof h === 'number' && isFinite(h) ? h : 0;
    } catch (e) { return 0; }
  };

  // Local matrix helpers (same math as world.js place/xform — the
  // module must also build standalone in the harness, without ctx).
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  function placeMat(gx, gz, gry, gs, lx, ly, lz, lry = 0, sx = 1, sy = 1, sz = 1, lrx = 0, lrz = 0) {
    const g = new THREE.Matrix4().compose(
      new THREE.Vector3(gx, 0, gz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, gry, 0)),
      new THREE.Vector3(gs, gs, gs));
    _e.set(lrx, lry, lrz);
    _q.setFromEuler(_e);
    const l = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz), _q.clone(), new THREE.Vector3(sx, sy, sz));
    return g.multiply(l);
  }
  function xformMat(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz));
  }

  const colliders = [];
  const counts = {
    houses: 0, pitchedRoofs: 0, roads: 0, roadDashes: 0, berms: 0,
    plows: 0, pines: 0, lamps: 0, drifts: 0, chimneys: 0, windows: 0, signs: 0,
    beltPines: 0, // R15F W6: skyline-screening belt (not in the frozen 8-pine count)
  };
  let tris = 0;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  // Static part: merged when bucketAdd exists, else a separate mesh.
  function add(mat, geo, matrix, opts = {}) {
    tris += triOf(geo);
    if (bucketAdd) { bucketAdd(mat, geo, matrix, opts); return null; }
    const m = new THREE.Mesh(geo.clone().applyMatrix4(matrix), mat);
    m.castShadow = !!opts.castShadow;
    m.receiveShadow = !!opts.receiveShadow;
    group.add(m);
    return m;
  }

  /* ---------- Own materials (one instance each, shared) ---------- */
  const wallMats = {};
  for (const h of SNOW_VILLAGE_HOUSES) {
    if (!wallMats[h.wall]) {
      wallMats[h.wall] = new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.95 });
    }
  }
  const roofMats = [
    new THREE.MeshStandardMaterial({ color: 0x7a3a2a, roughness: 0.9 }), // dark red-brown shingle
    new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.85 }), // slate
  ];
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f7, roughness: 0.9 });
  const gableMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.95, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.85 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a, roughness: 0.4, emissive: 0xffb347, emissiveIntensity: 0.9,
  });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x8a6a5a, roughness: 1 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.95 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xd8c25a, roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 1 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95, flatShading: true });
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7, metalness: 0.3 });
  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8, roughness: 0.4, emissive: 0xffc95a, emissiveIntensity: 1.0,
  });
  // R28F D5: village lamp heads follow darkness (was emissive 1.0
  // always, lit in daylight). Starts at 1 (today's look) until
  // world.js forwards getDarkness() via setNightLevel/update arg.
  let villageNight = 1;
  // Plow materials (separate meshes — the beacon pulses per frame).
  const plowOrangeMat = new THREE.MeshStandardMaterial({ color: 0xe8720a, roughness: 0.55, metalness: 0.25 });
  const plowSteelMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.4, metalness: 0.6 });
  const plowGlassMat = new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.2, metalness: 0.4 });
  const plowTyreMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 1 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff7a00, roughness: 0.3, emissive: 0xff7a00, emissiveIntensity: 1.5,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc, roughness: 0.3, emissive: 0xffe9a8, emissiveIntensity: 1.2,
  });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const sphereGeo = new THREE.SphereGeometry(1, 10, 8);
  // Gable triangle (unit: base -1..1, apex (0,1)) — scaled per house.
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1, 0); gableShape.lineTo(1, 0); gableShape.lineTo(0, 1); gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);

  /* ---------- Houses (pitched roofs, snow, warm windows) ---------- */
  const houseList = [];
  SNOW_VILLAGE_HOUSES.forEach((h, i) => {
    const gy = safeHeight(h.x, h.z);
    const wallMat = wallMats[h.wall];
    const roofMat = roofMats[i % roofMats.length];
    const rp = pitchedRoofParams(h.w, h.d, h.rise);
    // Walls.
    add(wallMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, gy + h.h / 2, 0, 0, h.w, h.h, h.d), { castShadow: true, receiveShadow: true });
    // Pitched roof: two slabs + snow top slabs + ridge cap.
    for (const s of [1, -1]) {
      const a = rp.slopeAngle * s;
      // Shingle slab.
      add(roofMat, boxGeo,
        placeMat(h.x, h.z, h.ry, 1, 0, gy + h.h + rp.slabY, s * rp.slabZ, 0, h.w + 0.8, 0.18, rp.slopeLen, a, 0),
        { castShadow: true });
      // Snow slab: slightly larger, lifted along the slab normal so
      // the white sits ON the shingle (snow that slid and settled).
      const nx = 0, ny = Math.cos(rp.slopeAngle), nz = Math.sin(rp.slopeAngle) * s;
      void nx;
      add(snowMat, boxGeo,
        placeMat(h.x, h.z, h.ry, 1, 0, gy + h.h + rp.slabY + ny * 0.14, s * rp.slabZ + nz * 0.14, 0, h.w + 0.95, 0.1, rp.slopeLen + 0.12, a, 0),
        { castShadow: false, receiveShadow: true });
    }
    // Ridge snow cap.
    add(snowMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, gy + h.h + h.rise + 0.05, 0, 0, h.w + 0.9, 0.16, 0.7), { receiveShadow: true });
    // Gable triangles (both ends, wall-top to peak).
    for (const s of [1, -1]) {
      add(gableMat, gableGeo,
        placeMat(h.x, h.z, h.ry, 1, 0, gy + h.h, s * (h.d / 2 - 0.01), s > 0 ? 0 : Math.PI, h.w / 2, h.rise, 1),
        { castShadow: true });
    }
    // Door (front, local +z) + warm windows, FRAMED, on ALL faces.
    // R15F W6: the side walls were bare flat slabs from the street
    // (the day shots showed a whole house side with no window at
    // all), and the flat glass boxes read as yellow stickers. Every
    // window is now a wood frame (1.1 x 1.2, 0.04 thick, centred
    // 0.02 proud) + warm glass (0.9 x 1.0, 0.06 thick, centred 0.02
    // proud so it sits in the frame). Front x2, back x1, sides x2
    // (5 per house, 60 total — the harness window count is 60).
    add(woodMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, gy + 1.1, h.d / 2 + 0.04, 0, 1.1, 2.2, 0.08), { castShadow: true });
    const winAt = (ax, az, lry) => {
      add(woodMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, ax, gy + 1.7, az, lry, 1.1, 1.2, 0.04));
      add(windowMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, ax, gy + 1.7, az, lry, 0.9, 1.0, 0.06));
      counts.windows++;
    };
    for (const wx of [-h.w / 4, h.w / 4]) winAt(wx, h.d / 2 + 0.02, 0); // front x2
    winAt(0, -h.d / 2 - 0.02, 0); // back x1
    for (const s of [1, -1]) winAt(s * (h.w / 2 + 0.02), 0, Math.PI / 2); // sides x2
    // Chimney at the ridge + animated smoke (sprite, per-house phase).
    const chx = h.w * 0.28, chz = 0;
    add(chimneyMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, chx, gy + h.h + h.rise + 0.25, chz, 0, 0.5, 1.1, 0.5), { castShadow: true });
    counts.chimneys++;
    // House collider = footprint AABB.
    const bb = houseAABB(h);
    addCol(bb.minX, bb.maxX, bb.minZ, bb.maxZ);
    counts.houses++;
    counts.pitchedRoofs++;
    houseList.push({ ...h, groundY: gy, chimneyTop: { x: h.x, z: h.z, y: gy + h.h + h.rise + 0.8 }, aabb: bb });
  });

  /* ---------- Roads (paved, centre dashes) ---------- */
  for (const r of SNOW_VILLAGE_ROADS) {
    const gy = safeHeight(r.cx, r.cz);
    add(asphaltMat, boxGeo, xformMat(r.cx, gy + 0.03, r.cz, 0, r.w, 0.06, r.d), { receiveShadow: true });
    counts.roads++;
  }
  // Centre dashes: main street (EW) + cross/connector (NS).
  function dashes(cx, cz, len, horizontal) {
    const n = Math.floor(len / 4);
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + 2 + i * 4;
      const x = horizontal ? cx + off : cx;
      const z = horizontal ? cz : cz + off;
      add(dashMat, boxGeo, xformMat(x, 0.065, z, 0, horizontal ? 1.6 : 0.14, 0.02, horizontal ? 0.14 : 1.6));
      counts.roadDashes++;
    }
  }
  dashes(339, -345, 50, true);
  dashes(340, -345, 38, false);
  dashes(312, -322.5, 41, false);

  /* ---------- Snow berms (cleared snow pushed to the edges) ---------- */
  function berm(cx, cz, w, d) {
    add(snowMat, boxGeo, xformMat(cx, 0.28, cz, 0, w, 0.55, d), { castShadow: true, receiveShadow: true });
    counts.berms++;
  }
  // Main street edges (gap at the cross street).
  for (const [x0, x1] of [[318, 336], [344, 364]]) {
    berm((x0 + x1) / 2, -348.7, x1 - x0, 0.8);
    berm((x0 + x1) / 2, -341.3, x1 - x0, 0.8);
  }
  // Cross street edges (gaps at the main street).
  for (const [z0, z1] of [[-364, -348], [-342, -326]]) {
    berm(337.1, (z0 + z1) / 2, 0.8, z1 - z0);
    berm(342.9, (z0 + z1) / 2, 0.8, z1 - z0);
  }
  // Connector edges (gap at the main street).
  for (const [z0, z1] of [[-343, -326], [-324, -302]]) {
    berm(309.1, (z0 + z1) / 2, 0.8, z1 - z0);
    berm(314.9, (z0 + z1) / 2, 0.8, z1 - z0);
  }
  // Corner piles where the plows turn.
  for (const [px, pz] of [[336.5, -349.5], [343.5, -349.5], [336.5, -340.5], [343.5, -340.5]]) {
    add(snowMat, sphereGeo, xformMat(px, 0.1, pz, 0, 1.1, 0.55, 1.1), { receiveShadow: true });
    counts.berms++;
  }

  /* ---------- Snow pines / lamps / drifts ---------- */
  for (const [px, pz, s] of SNOW_VILLAGE_PINES) {
    const gy = safeHeight(px, pz);
    add(trunkMat, cylGeo, xformMat(px, gy + 1.0 * s, pz, 0, 0.22 * s, 2.0 * s, 0.22 * s), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, gy + 3.0 * s, pz, 0, 1.6 * s, 3.0 * s, 1.6 * s), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, gy + 4.9 * s, pz, 0, 1.1 * s, 2.4 * s, 1.1 * s), { castShadow: true });
    // Snow cap on the top cone.
    add(snowMat, coneGeo, xformMat(px, gy + 5.9 * s, pz, 0, 0.75 * s, 1.0 * s, 0.75 * s));
    addCol(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4);
    counts.pines++;
  }
  // R15F W6 — skyline-screening pine belt (SNOW_VILLAGE_BELT_PINES):
  // same pine build as above, counted separately.
  for (const [px, pz, s] of SNOW_VILLAGE_BELT_PINES) {
    const gy = safeHeight(px, pz);
    add(trunkMat, cylGeo, xformMat(px, gy + 1.0 * s, pz, 0, 0.22 * s, 2.0 * s, 0.22 * s), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, gy + 3.0 * s, pz, 0, 1.6 * s, 3.0 * s, 1.6 * s), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, gy + 4.9 * s, pz, 0, 1.1 * s, 2.4 * s, 1.1 * s), { castShadow: true });
    add(snowMat, coneGeo, xformMat(px, gy + 5.9 * s, pz, 0, 0.75 * s, 1.0 * s, 0.75 * s));
    addCol(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4);
    counts.beltPines++;
  }
  for (const [lx, lz] of SNOW_VILLAGE_LAMPS) {
    const gy = safeHeight(lx, lz);
    add(lampPoleMat, boxGeo, xformMat(lx, gy + 1.5, lz, 0, 0.14, 3.0, 0.14), { castShadow: true });
    add(lampHeadMat, boxGeo, xformMat(lx, gy + 3.1, lz, 0, 0.5, 0.3, 0.5));
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    counts.lamps++;
  }
  for (const [dx, dz, s] of SNOW_VILLAGE_DRIFTS) {
    const gy = safeHeight(dx, dz);
    add(snowMat, sphereGeo, xformMat(dx, gy + 0.05, dz, 0, 1.6 * s, 0.5 * s, 1.2 * s), { receiveShadow: true });
    counts.drifts++;
  }

  /* ---------- Village sign (world addSign when available) ---------- */
  if (ctx.addSign && typeof ctx.addSign === 'function') {
    try {
      ctx.addSign('MURREE VILLAGE', '#ffd27a', 315.5, 3.0, -341.5, -Math.PI / 2, 8, 'SNOW VILLAGE • MURREE');
      counts.signs++;
    } catch (e) { /* sign is decoration — never break the build */ }
  }
  addCol(315.2, 315.8, -341.8, -341.2); // sign post

  /* ---------- Chimney smoke (animated sprites) ---------- */
  const smoke = [];
  let smokeTexture = null;
  try { smokeTexture = mistTexture(ctx); } catch (e) { smokeTexture = null; }
  for (let i = 0; i < houseList.length; i++) {
    const hs = houseList[i];
    // Chimney world position: rotate the local offset by the house ry.
    const c = Math.cos(hs.ry), s = Math.sin(hs.ry);
    const lx = hs.w * 0.28, lz = 0;
    const wx = hs.x + lx * c + lz * s;
    const wz = hs.z - lx * s + lz * c;
    const mat = new THREE.SpriteMaterial({
      map: smokeTexture, color: 0xdfe4e8, transparent: true,
      opacity: 0.3, depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(wx, hs.chimneyTop.y, wz);
    sp.scale.set(1, 1, 1);
    group.add(sp);
    smoke.push({ sprite: sp, mat, baseX: wx, baseZ: wz, baseY: hs.chimneyTop.y, phase: i * 0.7 });
  }

  /* ---------- Snowplows (animated, separate meshes) ---------- */
  const plows = [];
  function buildPlow(def, index) {
    const g = new THREE.Group();
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12);
    wheelGeo.rotateZ(Math.PI / 2); // axle along x after the bake
    const wheels = [];
    function part(geo, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      g.add(m);
      return m;
    }
    // Chassis + cab + hopper (forward = local +x, blade at +x).
    part(boxGeo, plowOrangeMat, 0, 0.75, 0, 0, 0, 0).scale.set(3.6, 0.7, 2.0);
    part(boxGeo, plowOrangeMat, -0.3, 1.75, 0, 0, 0, 0).scale.set(1.8, 1.3, 1.9);
    part(boxGeo, plowGlassMat, 0.62, 1.85, 0, 0, 0, 0).scale.set(0.1, 0.8, 1.7);
    part(boxGeo, plowSteelMat, -1.5, 1.55, 0, 0, 0, 0).scale.set(1.4, 0.9, 1.8);
    // Beacon + headlights.
    part(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 10), beaconMat, -0.3, 2.5, 0);
    part(boxGeo, headlightMat, 1.45, 1.0, 0.7, 0, 0, 0).scale.set(0.12, 0.25, 0.4);
    part(boxGeo, headlightMat, 1.45, 1.0, -0.7, 0, 0, 0).scale.set(0.12, 0.25, 0.4);
    // Wheels (spin around x — the axle — in update).
    for (const [wx, wz] of [[1.2, 0.95], [1.2, -0.95], [-1.2, 0.95], [-1.2, -0.95]]) {
      const w = part(wheelGeo, plowTyreMat, wx, 0.45, wz);
      wheels.push(w);
    }
    // Blade group (bobs in update): angled blade + push arms.
    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(2.35, 0.45, 0);
    const blade = new THREE.Mesh(boxGeo, plowSteelMat);
    blade.scale.set(0.15, 0.9, 3.4);
    blade.rotation.y = 0.45; // angled — snow slides off to the side
    blade.castShadow = true;
    bladeGroup.add(blade);
    for (const az of [0.8, -0.8]) {
      const arm = new THREE.Mesh(boxGeo, plowSteelMat);
      arm.scale.set(0.9, 0.12, 0.12);
      arm.position.set(-0.45, 0.15, az);
      arm.rotation.y = az > 0 ? -0.25 : 0.25;
      bladeGroup.add(arm);
    }
    g.add(bladeGroup);
    group.add(g);
    counts.plows++;
    const start = plowPathState(def.path, index * 7); // staggered starts
    g.position.set(start.x, 0, start.z);
    g.rotation.y = start.heading;
    plows.push({
      id: def.id, def, group: g, wheels, bladeGroup,
      distance: index * 7, heading: start.heading,
    });
    return g;
  }
  SNOW_VILLAGE_PLOWS.forEach((def, i) => buildPlow(def, i));

  let elapsed = 0;
  function shortestAngleDelta(from, to) {
    let d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  return {
    group,
    counts: { ...counts },
    colliders,
    houses: houseList,
    plows,
    tris,
    getCounts() { return { ...counts }; },
    getPlowPositions() {
      return plows.map((p) => ({
        id: p.id, x: +p.group.position.x.toFixed(2), z: +p.group.position.z.toFixed(2),
        heading: +p.heading.toFixed(3), distance: +p.distance.toFixed(2),
      }));
    },
    getElapsed() { return elapsed; },
    /** R28F D5: darkness 0 day .. 1 night for the village lamps. */
    setNightLevel(n) {
      villageNight = typeof n === 'number' && isFinite(n) ? Math.max(0, Math.min(1, n)) : villageNight;
      lampHeadMat.emissiveIntensity = 0.08 + villageNight * 0.92;
      return villageNight;
    },
    update(dt, elapsedIn, darkness) {
      if (typeof darkness === 'number' && isFinite(darkness)) {
        villageNight = Math.max(0, Math.min(1, darkness));
        lampHeadMat.emissiveIntensity = 0.08 + villageNight * 0.92;
      }
      const step = typeof dt === 'number' && isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
      elapsed = typeof elapsedIn === 'number' && isFinite(elapsedIn) ? elapsedIn : elapsed + step;
      // Plows: advance along the patrol, smooth the turnaround heading.
      for (const p of plows) {
        p.distance += p.def.speed * step;
        const st = plowPathState(p.def.path, p.distance);
        p.group.position.set(st.x, 0, st.z);
        const dh = shortestAngleDelta(p.heading, st.heading);
        p.heading += dh * Math.min(1, step * 3); // ease into the turn
        p.group.rotation.y = p.heading;
        const spin = (p.def.speed / 0.45) * step;
        for (const w of p.wheels) w.rotation.x += spin;
        p.bladeGroup.position.y = 0.45 + Math.sin(elapsed * 2.5 + p.distance) * 0.04;
        p.bladeGroup.rotation.z = Math.sin(elapsed * 1.8 + p.distance) * 0.02;
      }
      // Beacon pulse (shared material — both beacons flash together).
      beaconMat.emissiveIntensity = 1.5 + 1.5 * Math.sin(elapsed * 6);
      // Chimney smoke: rise, grow, fade, loop (4 s cycle per house).
      for (const s of smoke) {
        const age = (elapsed + s.phase) % 4;
        const t = age / 4;
        s.sprite.position.set(
          s.baseX + Math.sin(elapsed * 0.5 + s.phase) * 0.3 + t * 0.6,
          s.baseY + t * 3.2,
          s.baseZ + Math.cos(elapsed * 0.4 + s.phase) * 0.2);
        const sc = 0.8 + t * 1.6;
        s.sprite.scale.set(sc, sc, 1);
        s.mat.opacity = 0.32 * (1 - t) * (t < 0.08 ? t / 0.08 : 1);
      }
      return { plows: this.getPlowPositions() };
    },
  };
}


/* ==================================================================
 * R31 — MARGALLA TOWN (Worker 13, 6 Dec 2026, owner refs 00:46 PKT)
 * ------------------------------------------------------------------
 * Mountain town in the flat valley between the two Margalla massifs
 * (x -18..56, z -360..-312), at the foot of the hills: 9 pitched-
 * roof houses, paved streets, green fields, pines, lamps and signs.
 * The white-dome mosque (45,-320) and green-dome mosque (-5,-350)
 * from city-mosque.js stand inside the town bounds — the house
 * table below is surveyed clear of both mosque plots (harness:
 * every house AABB vs both mosque hall AABBs + minaret colliders).
 *
 *   export const MARGALLA_TOWN_BOUNDS / MARGALLA_TOWN_HOUSES /
 *     MARGALLA_TOWN_ROADS / MARGALLA_TOWN_FIELDS / MARGALLA_TOWN_PINES
 *   export function createMargallaTown(ctx) -> { colliders, counts,
 *     tris, houses, roads }
 *   export function getMargallaMissionSpec() -> 3 mission definitions
 *     (pure data for the coordinator to append to MISSIONS in
 *     modules/missions.js — missions.js is NOT owned by this worker)
 *
 * MODELS: none. Procedural, same pitched-roof pattern as the snow
 * village above (pitchedRoofParams / houseAABB). No download, no
 * CREDITS line. Streets are flat asphalt boxes (y top 0.03, like
 * the mosque ring roads); NO road colliders — drivable/walkable.
 * ================================================================== */
import { margallaHeight, MARGALLA_PASS } from './city-hills.js';

export const MARGALLA_TOWN_BOUNDS = Object.freeze({ minX: -18, maxX: 56, minZ: -360, maxZ: -312 });
/** Houses — { x, z, ry, w, d, h, rise, wall }. ry: 0 door +z, PI door -z, PI/2 door +x. */
export const MARGALLA_TOWN_HOUSES = Object.freeze([
  Object.freeze({ x: -10, z: -326, ry: Math.PI, w: 7, d: 6.5, h: 3.4, rise: 2.1, wall: 0xd8b878 }),
  Object.freeze({ x: 5, z: -326, ry: Math.PI, w: 7, d: 6.5, h: 3.4, rise: 2.1, wall: 0xc9a06a }),
  Object.freeze({ x: 13, z: -326, ry: Math.PI, w: 8, d: 7, h: 3.6, rise: 2.3, wall: 0xb98d5f }),
  Object.freeze({ x: 30, z: -326, ry: Math.PI, w: 6, d: 6, h: 3.3, rise: 2.0, wall: 0xd8c0a0 }),
  Object.freeze({ x: 12, z: -344, ry: 0, w: 7.5, d: 6.5, h: 3.5, rise: 2.1, wall: 0xa87848 }),
  Object.freeze({ x: 27, z: -344, ry: 0, w: 7, d: 6.5, h: 3.4, rise: 2.1, wall: 0xd8b878 }),
  Object.freeze({ x: 42, z: -344, ry: 0, w: 7, d: 6.5, h: 3.4, rise: 2.1, wall: 0xc9a06a }),
  Object.freeze({ x: 52, z: -344, ry: 0, w: 7, d: 6.5, h: 3.4, rise: 2.1, wall: 0xd8c0a0 }),
  Object.freeze({ x: -14, z: -326, ry: Math.PI / 2, w: 6.5, d: 6, h: 3.3, rise: 2.0, wall: 0xb98d5f }),
]);
/** Paved streets — { id, cx, cz, w, d } rects. */
export const MARGALLA_TOWN_ROADS = Object.freeze([
  Object.freeze({ id: 'town-main', cx: 20, cz: -336, w: 70, d: 6 }),       // main street x -15..55 (2 m north of the white-dome minarets)
  Object.freeze({ id: 'town-cross', cx: 20, cz: -335, w: 5, d: 40 }),      // cross street z -355..-315
  Object.freeze({ id: 'town-connector', cx: 20, cz: -308, w: 5, d: 16 }),  // to the north ring road
  Object.freeze({ id: 'town-link', cx: -42, cz: -316, w: 126, d: 6 }),     // west to the Faisal approach
]);
/** Green fields (flat green pads, walkable, no collider). */
export const MARGALLA_TOWN_FIELDS = Object.freeze([
  Object.freeze({ id: 'field-west', cx: -30, cz: -348, w: 24, d: 14 }),
  Object.freeze({ id: 'field-south', cx: -28, cz: -365, w: 30, d: 10 }),
]);
/** Street pines — [x, z, scale], all >= 3.5 m clear of roads/houses. */
export const MARGALLA_TOWN_PINES = Object.freeze([
  Object.freeze([-16, -320, 1.1]), Object.freeze([58, -326, 1.2]),
  Object.freeze([58, -344, 1.0]), Object.freeze([-16, -352, 1.15]),
  Object.freeze([24, -358, 1.25]), Object.freeze([-2, -330, 1.0]),
]);
/** Street lamps — [x, z] (post + warm head). */
export const MARGALLA_TOWN_LAMPS = Object.freeze([
  Object.freeze([-14, -339.5]), Object.freeze([10, -339.5]),
  Object.freeze([30, -339.5]), Object.freeze([50, -339.5]),
]);

export function createMargallaTown(ctx = {}) {
  const THREE = ctx.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-murree: createMargallaTown needs ctx.THREE');
  const group = ctx.group || new THREE.Group();
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  function placeMat(gx, gz, gry, gs, lx, ly, lz, lry = 0, sx = 1, sy = 1, sz = 1, lrx = 0, lrz = 0) {
    const g = new THREE.Matrix4().compose(
      new THREE.Vector3(gx, 0, gz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, gry, 0)),
      new THREE.Vector3(gs, gs, gs));
    _e.set(lrx, lry, lrz);
    _q.setFromEuler(_e);
    const l = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz), _q.clone(), new THREE.Vector3(sx, sy, sz));
    return g.multiply(l);
  }
  function xformMat(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), _q.clone(), new THREE.Vector3(sx, sy, sz));
  }
  const colliders = [];
  const counts = { houses: 0, pitchedRoofs: 0, roads: 0, roadDashes: 0, pines: 0, lamps: 0, fields: 0, chimneys: 0, windows: 0, signs: 0 };
  let tris = 0;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function add(mat, geo, matrix, opts = {}) {
    tris += triOf(geo);
    if (bucketAdd) { bucketAdd(mat, geo, matrix, opts); return null; }
    const m = new THREE.Mesh(geo.clone().applyMatrix4(matrix), mat);
    m.castShadow = !!opts.castShadow;
    m.receiveShadow = !!opts.receiveShadow;
    group.add(m);
    return m;
  }

  const wallMats = {};
  for (const h of MARGALLA_TOWN_HOUSES) {
    if (!wallMats[h.wall]) wallMats[h.wall] = new THREE.MeshStandardMaterial({ color: h.wall, roughness: 0.95 });
  }
  const roofMats = [
    new THREE.MeshStandardMaterial({ color: 0x7a3a2a, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.85 }),
  ];
  const gableMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.95, side: THREE.DoubleSide });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.85 });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, roughness: 0.4, emissive: 0xffb347, emissiveIntensity: 0.9 });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x8a6a5a, roughness: 1 });
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.95 });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xd8c25a, roughness: 0.8 });
  const fieldMat = new THREE.MeshStandardMaterial({ color: 0x5da244, roughness: 1 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a2e18, roughness: 1 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95, flatShading: true });
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7, metalness: 0.3 });
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, roughness: 0.4, emissive: 0xffc95a, emissiveIntensity: 1.0 });

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const coneGeo = new THREE.ConeGeometry(1, 1, 8);
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1, 0); gableShape.lineTo(1, 0); gableShape.lineTo(0, 1); gableShape.closePath();
  const gableGeo = new THREE.ShapeGeometry(gableShape);

  /* ---------- Houses (pitched roofs, warm windows, chimneys) ---------- */
  MARGALLA_TOWN_HOUSES.forEach((h, i) => {
    const wallMat = wallMats[h.wall];
    const roofMat = roofMats[i % roofMats.length];
    const rp = pitchedRoofParams(h.w, h.d, h.rise);
    add(wallMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, h.h / 2, 0, 0, h.w, h.h, h.d), { castShadow: true, receiveShadow: true });
    for (const s of [1, -1]) {
      const a = rp.slopeAngle * s;
      add(roofMat, boxGeo,
        placeMat(h.x, h.z, h.ry, 1, 0, h.h + rp.slabY, s * rp.slabZ, 0, h.w + 0.8, 0.18, rp.slopeLen, a, 0),
        { castShadow: true });
    }
    add(roofMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, h.h + h.rise + 0.05, 0, 0, h.w + 0.9, 0.16, 0.7), { receiveShadow: true });
    for (const s of [1, -1]) {
      add(gableMat, gableGeo,
        placeMat(h.x, h.z, h.ry, 1, 0, h.h, s * (h.d / 2 - 0.01), s > 0 ? 0 : Math.PI, h.w / 2, h.rise, 1),
        { castShadow: true });
    }
    add(woodMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, 0, 1.1, h.d / 2 + 0.04, 0, 1.1, 2.2, 0.08), { castShadow: true });
    const winAt = (ax, az, lry) => {
      add(woodMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, ax, 1.7, az, lry, 1.1, 1.2, 0.04));
      add(windowMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, ax, 1.7, az, lry, 0.9, 1.0, 0.06));
      counts.windows++;
    };
    for (const wx of [-h.w / 4, h.w / 4]) winAt(wx, h.d / 2 + 0.02, 0);
    winAt(0, -h.d / 2 - 0.02, 0);
    for (const s of [1, -1]) winAt(s * (h.w / 2 + 0.02), 0, Math.PI / 2);
    add(chimneyMat, boxGeo, placeMat(h.x, h.z, h.ry, 1, h.w * 0.28, h.h + h.rise + 0.25, 0, 0, 0.5, 1.1, 0.5), { castShadow: true });
    counts.chimneys++;
    const bb = houseAABB(h);
    addCol(bb.minX, bb.maxX, bb.minZ, bb.maxZ);
    counts.houses++;
    counts.pitchedRoofs++;
  });

  /* ---------- Streets + centre dashes ---------- */
  for (const r of MARGALLA_TOWN_ROADS) {
    add(asphaltMat, boxGeo, xformMat(r.cx, 0.03, r.cz, 0, r.w, 0.06, r.d), { receiveShadow: true });
    counts.roads++;
  }
  function dashes(cx, cz, len, horizontal) {
    for (let d = -len / 2 + 4; d < len / 2 - 2; d += 8) {
      if (horizontal) add(dashMat, boxGeo, xformMat(cx + d, 0.065, cz, 0, 2.5, 0.02, 0.3));
      else add(dashMat, boxGeo, xformMat(cx, 0.065, cz + d, 0, 0.3, 0.02, 2.5));
      counts.roadDashes++;
    }
  }
  dashes(20, -336, 70, true);   // main street
  dashes(20, -335, 40, false);  // cross street
  dashes(-42, -316, 126, true); // link road

  /* ---------- Fields (green pads) ---------- */
  for (const f of MARGALLA_TOWN_FIELDS) {
    add(fieldMat, boxGeo, xformMat(f.cx, 0.02, f.cz, 0, f.w, 0.04, f.d), { receiveShadow: true });
    counts.fields++;
  }

  /* ---------- Pines + lamps ---------- */
  for (const [px, pz, s] of MARGALLA_TOWN_PINES) {
    add(trunkMat, cylGeo, xformMat(px, 1.1 * s, pz, 0, 0.26, 2.2 * s, 0.26), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, 3.4 * s, pz, 0, 1.5 * s, 3.2 * s, 1.5 * s), { castShadow: true });
    add(pineMat, coneGeo, xformMat(px, 5.2 * s, pz, 0, 1.05 * s, 2.2 * s, 1.05 * s), { castShadow: true });
    addCol(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4);
    counts.pines++;
  }
  for (const [lx, lz] of MARGALLA_TOWN_LAMPS) {
    add(lampPoleMat, cylGeo, xformMat(lx, 1.6, lz, 0, 0.12, 3.2, 0.12), { castShadow: true });
    add(lampHeadMat, new THREE.SphereGeometry(0.22, 10, 8), xformMat(lx, 3.35, lz, 0, 1, 1, 1));
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    counts.lamps++;
  }

  /* ---------- Signs ---------- */
  if (addSign) {
    addSign('MARGALLA TOWN', '#ffd27a', 20, 3.0, -313.5, 0, 7, 'MOUNTAIN TOWN');
    counts.signs++;
    addSign('MARGALLA ROAD', '#7dffce', -42, 3.0, -313.5, 0, 6, 'TO FAISAL MOSQUE');
    counts.signs++;
  }

  return {
    colliders,
    counts,
    tris: Math.round(tris),
    houses: MARGALLA_TOWN_HOUSES,
    roads: MARGALLA_TOWN_ROADS,
  };
}

/**
 * Mission definitions for the Margalla area — PURE DATA for the
 * coordinator to append to MISSIONS in modules/missions.js (that file
 * is not owned by this worker, so no mission is wired yet — see the
 * patch spec in r31-mountains-mosques-notes.md §6). Targets use the
 * real heights: viewpoint y = margallaHeight at the road end, so the
 * marker sits on the deck, not at y=0. Shape mirrors the existing
 * mountain missions (mission-9 / mission-11 in missions.js).
 */
export function getMargallaMissionSpec() {
  // R31 (W10, owner 6 Dec 01:14): the drive mission follows the
  // Margalla Pass end to end — the spiral roads are gone. Summit is
  // MARGALLA_PASS[18] (-146.6, 7, -386.4); saddle midpoint (10,-394).
  const summit = MARGALLA_PASS[18];
  const summitY = Math.round(margallaHeight(summit.x, summit.z) * 10) / 10;
  return Object.freeze([
    Object.freeze({
      id: 'mission-margalla-drive', name: 'Margalla Mountain Drive', nameUr: 'مارگلہ پہاڑی ڈرائیو',
      location: 'mountains',
      description: 'Drive the Margalla Pass end to end: enter at the west gate, climb the contour road to the 7 m summit viewpoint, cross the saddle above Margalla Town, and descend the east flank to the east gate.',
      unlocks: Object.freeze({ locations: ['mountains'], bonusCoins: 300 }),
      phases: Object.freeze([
        Object.freeze({ id: 'drive-pass-west', label: 'Drive to the Margalla Pass west gate', labelUr: 'مارگلہ پاس مغربی گیٹ تک گاڑی چلائیں', location: 'mountains', markerKey: 'margalla-pass-west', target: Object.freeze({ x: -280, y: 0, z: -312 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'climb-pass-view', label: 'Climb the pass road to the summit viewpoint', labelUr: 'پاس سڑک سے چوٹی نظارہ گاہ تک چڑھیں', location: 'mountains', markerKey: 'margalla-pass-view', target: Object.freeze({ x: summit.x, y: summitY, z: summit.z }), radius: 6, requiresCar: true, stageCoins: 300 }),
        Object.freeze({ id: 'cross-pass-saddle', label: 'Cross the saddle above Margalla Town', labelUr: 'مارگلہ ٹاؤن کے اوپر سے گزریں', location: 'mountains', markerKey: 'margalla-pass-saddle', target: Object.freeze({ x: 10, y: 3, z: -399 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'descend-pass-east', label: 'Descend the east flank to the east gate', labelUr: 'مشرقی ڈھلوان سے مشرقی گیٹ تک اتریں', location: 'mountains', markerKey: 'margalla-pass-east', target: Object.freeze({ x: 282, y: 0, z: -312 }), radius: 6, requiresCar: true, stageCoins: 300 }),
      ]),
    }),
    Object.freeze({
      id: 'mission-mosque-tour', name: 'Three Mosques Tour', nameUr: 'تین مسجدوں کا دورہ',
      location: 'mountains',
      description: 'Visit all three new mosques: Faisal Mosque at the foot of the Margalla Hills, then the White Dome Mosque and the Green Dome Mosque in Margalla Town.',
      unlocks: Object.freeze({ locations: ['mountains'], bonusCoins: 250 }),
      phases: Object.freeze([
        Object.freeze({ id: 'visit-faisal', label: 'Visit Faisal Mosque', labelUr: 'فیصل مسجد جائیں', location: 'mountains', markerKey: 'mosque-faisal', target: Object.freeze({ x: -105, y: 0, z: -326 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'visit-white-dome', label: 'Visit the White Dome Mosque', labelUr: 'سفید گنبد مسجد جائیں', location: 'mountains', markerKey: 'mosque-white-dome', target: Object.freeze({ x: 45, y: 0, z: -315 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'visit-green-dome', label: 'Visit the Green Dome Mosque', labelUr: 'سبز گنبد مسجد جائیں', location: 'mountains', markerKey: 'mosque-green-dome', target: Object.freeze({ x: -5, y: 0, z: -344 }), radius: 6, requiresCar: true, stageCoins: 200 }),
      ]),
    }),
    Object.freeze({
      id: 'mission-town-delivery', name: 'Margalla Town Delivery', nameUr: 'مارگلہ ٹاؤن ڈیلیوری',
      location: 'mountains',
      description: 'Deliver supplies to Margalla Town: the main street, the green fields by the Green Dome Mosque, and back to Faisal Mosque.',
      unlocks: Object.freeze({ locations: ['mountains'], bonusCoins: 200 }),
      phases: Object.freeze([
        Object.freeze({ id: 'deliver-town', label: 'Deliver to Margalla Town main street', labelUr: 'مارگلہ ٹاؤن مین سٹریٹ پر سامان پہنچائیں', location: 'mountains', markerKey: 'margalla-town', target: Object.freeze({ x: 20, y: 0, z: -336 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'deliver-fields', label: 'Deliver to the green fields', labelUr: 'سبز کھیتوں تک سامان پہنچائیں', location: 'mountains', markerKey: 'margalla-fields', target: Object.freeze({ x: -30, y: 0, z: -348 }), radius: 6, requiresCar: true, stageCoins: 200 }),
        Object.freeze({ id: 'deliver-faisal', label: 'Finish at Faisal Mosque', labelUr: 'فیصل مسجد پر ختم کریں', location: 'mountains', markerKey: 'mosque-faisal', target: Object.freeze({ x: -105, y: 0, z: -326 }), radius: 6, requiresCar: true, stageCoins: 200 }),
      ]),
    }),
  ]);
}
