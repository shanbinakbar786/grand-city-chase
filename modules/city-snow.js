/**
 * Grand City Chase — SNOW WEATHER (Round 13, W41)
 * =================================================
 * Standalone snow module. Plugs into the SAME weather pattern as the
 * existing rain in modules/world.js — it does NOT replace it:
 *
 *   rain (world.js):  RAIN_COUNT 1400 streaks, PointsMaterial size 0.9,
 *                     fall 38-60 m/s, wind drift +1.5 m/s, rainAmount
 *                     lerps 0..1 at 0.7/s, fog -> rain 0.011, puddles
 *                     visible when rainAmount > 0.4, roads go wet
 *                     (roughness -> 0.12).
 *   snow (this file):  2 Points layers (near big flakes + far small
 *                     flakes), fall 1.6-3.5 m/s, wind drift + sinusoidal
 *                     sway, snowAmount lerps 0..1 at the SAME 0.7/s,
 *                     ground/roof coverage via createSnowCover (material
 *                     snapshot + restore — never permanent).
 *
 * What this module NEVER touches (coordinator / world.js owns those):
 *   - scene.fog (W23/W38 own fog; a snow-haze nudge is a PROPOSAL in
 *     r13-w41-notes.md only — NOT baked in here).
 *   - sun/moon/hemi lights (world.js applyTimeOfDay owns them; the
 *     cold-light lerp is a patch spec in r13-w41-notes.md).
 *   - the `weather` state variable itself (world.js setWeather owns
 *     it; resolveWeatherSelection() below is the PURE rule the patch
 *     must implement, so the harness can prove rain/snow exclusion
 *     without the game running).
 *   - missions (M10 Rainy Night Rest is untouched — see notes).
 *
 * Real-snow rules (owner standing rule, 2 Dec ~23:31 PKT — everything
 * real-world-like): flakes fall SLOWLY and drift sideways with a sway
 * (real snowflakes flutter, they do not streak straight down like
 * rain); flakes are soft 6-armed crystals, not square white noise;
 * snow sits on horizontal surfaces (ground / roofs / sidewalks) and
 * NOT on vertical walls; ploughed roads stay dark asphalt (roads are
 * deliberately NOT registered for coverage — see createSnowCover).
 *
 * Usage (coordinator wiring — patch specs in r13-w41-notes.md):
 *   import { createSnow, createSnowCover } from './city-snow.js';
 *   const snow = createSnow({ THREE, group });
 *   const cover = createSnowCover(THREE);
 *   cover.register(groundMat, 'ground'); cover.register(roofMat, 'roof');
 *   // per frame: snow.update(dt, { x: playerX, z: playerZ });
 *   //            cover.applySnow(snow.getSnowAmount());
 *
 * @module city-snow
 */
import * as THREE from 'three';

/** Snow colour — matches the existing summit snow in city-terrain.js
 *  (snowMat 0xf2f5f7) pulled very slightly blue-grey so it reads as
 *  snow in the night-city palette instead of paper-white. */
export const SNOW_COLOR = 0xe9f0f6;

/** Particle budget per quality level (index.html qualityLevel 0..3).
 *  Rain is a flat 1400 on every tier that allows it (Low = 0 via
 *  setRainEnabled). Snow is CHEAPER than rain at every tier and is
 *  NEVER zeroed on Low: 300 flakes is one draw call per layer + a
 *  tiny CPU update, and the owner ordered snow — hiding it on the
 *  most common phone tier would hide the feature. The buffer is
 *  allocated once at Ultra size; tiers only move setDrawRange, so
 *  switching tier never reallocates. */
export const SNOW_TIERS = Object.freeze([
  Object.freeze({ level: 0, name: 'low', near: 75, far: 225, total: 300 }),
  Object.freeze({ level: 1, name: 'medium', near: 175, far: 525, total: 700 }),
  Object.freeze({ level: 2, name: 'high', near: 275, far: 825, total: 1100 }),
  Object.freeze({ level: 3, name: 'ultra', near: 400, far: 1100, total: 1500 }),
]);

/** Flake field: a box centred on the player anchor (same idea as the
 *  60x24x60 rain box in modules/world/module.js, bigger because snow
 *  is sparse and slow — a small box would look empty). Flakes wrap
 *  inside the box; nothing ever falls below y=0. */
export const SNOW_FIELD = Object.freeze({ halfXZ: 35, height: 32 });

/** Weather modes for the settings option (index.html patch spec).
 *  'auto' = the game's NORMAL weather behaviour (today: occasional
 *  night rain, 35% roll — UNCHANGED; auto never snows, see notes). */
export const WEATHER_MODES = Object.freeze(['auto', 'clear', 'rain', 'snow']);
export const WEATHER_VALUES = Object.freeze(['clear', 'rain', 'snow']);

/* ------------------------------------------------------------------ */
/* Canvas painters (stub-safe: only the 2D calls the harness DOM stub */
/* provides — fillRect / arc / gradients / save / translate / rotate) */
/* ------------------------------------------------------------------ */

function getDoc(opts) {
  const doc = (opts && opts.document) || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new Error('city-snow: no document available for canvas textures');
  }
  return doc;
}

/**
 * One soft 6-armed snowflake on a transparent 64x64 canvas.
 * Six arms + a glowing centre + a soft round falloff: at Points size
 * 0.5-1.15 m this reads as a real flake at distance, and as a soft
 * white dot up close — never a hard square (the "white noise" failure
 * the owner rule forbids). No per-flake texture: one texture shared
 * by both layers, like rainStreakTexture() in city-shared.js.
 */
export function snowflakeTexture(opts = {}) {
  const doc = getDoc(opts);
  const c = doc.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const cx = 32, cy = 32;
  // Soft round halo first (radial falloff to transparent).
  const halo = g.createRadialGradient(cx, cy, 0, cx, cy, 30);
  halo.addColorStop(0, 'rgba(255,255,255,0.85)');
  halo.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, 64, 64);
  // Six crystal arms, slightly tapered (thick at centre, thin at tip).
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineCap = 'round';
  for (let a = 0; a < 6; a++) {
    g.save();
    g.translate(cx, cy);
    g.rotate((a * Math.PI) / 3);
    g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(26, 0); g.stroke();
    // Side branches near the tip (the classic dendrite fork).
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(17, 0); g.lineTo(23, -5); g.stroke();
    g.beginPath(); g.moveTo(17, 0); g.lineTo(23, 5); g.stroke();
    g.restore();
  }
  // Bright centre.
  g.fillStyle = 'rgba(255,255,255,1)';
  g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Soft mottled white used as the coverage map swap: near-uniform
 * white with faint blue-grey blotches so a snow-covered roof/ground
 * is not a flat dead sheet under the sun. One canvas is shared;
 * each registered material gets its own CanvasTexture instance
 * (cheap — same image) so its repeat can copy the original map's.
 */
const _snowCanvas = { canvas: null };
export function snowTexture(opts = {}) {
  const doc = getDoc(opts);
  if (!_snowCanvas.canvas) {
    const c = doc.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#eef3f8';
    g.fillRect(0, 0, 128, 128);
    // Faint mottling: deterministic pseudo-random blotches (seeded
    // loop, no Math.random — coverage must look identical every load).
    let s = 1234567;
    const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let i = 0; i < 90; i++) {
      const v = 228 + Math.floor(rnd() * 24);
      g.fillStyle = `rgba(${v - 14},${v - 6},${v},${0.10 + rnd() * 0.14})`;
      g.beginPath();
      g.arc(rnd() * 128, rnd() * 128, 3 + rnd() * 14, 0, Math.PI * 2);
      g.fill();
    }
    _snowCanvas.canvas = c;
  }
  const t = new THREE.CanvasTexture(_snowCanvas.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Pure weather-selection rules (no THREE, no DOM — harness-provable)  */
/* ------------------------------------------------------------------ */

/**
 * Rain/snow mutual exclusion — the rule world.js setWeather() must
 * implement (patch spec §2 in r13-w41-notes.md). One `weather`
 * variable, two lerped targets; a new pick zeroes the other target.
 * Returns { weather, rainTarget, snowTarget }.
 * Unknown requests are ignored (current state returned unchanged —
 * same guard as today's setWeather: `if (w !== 'clear' && w !==
 * 'rain') return;`).
 */
export function resolveWeatherSelection(currentWeather, requested) {
  const cur = WEATHER_VALUES.includes(currentWeather) ? currentWeather : 'clear';
  if (!WEATHER_VALUES.includes(requested)) return { weather: cur, rainTarget: cur === 'rain' ? 1 : 0, snowTarget: cur === 'snow' ? 1 : 0 };
  return {
    weather: requested,
    rainTarget: requested === 'rain' ? 1 : 0,
    snowTarget: requested === 'snow' ? 1 : 0,
  };
}

/**
 * What each settings choice does (index.html patch spec §4).
 * 'auto' resumes the game's normal behaviour: auto-weather ON and
 * the current weather cleared back to 'clear' so the normal night
 * rain roll can fire. Every other choice turns auto-weather OFF for
 * the session (same 2-minute manual hold idea as today's
 * manualWeatherHold, extended: a manual weather pick is never
 * overridden by the auto roll while the mode is not 'auto').
 * Returns { autoWeather, weather } — 'auto' maps to weather 'clear'
 * (the roll decides from there, it does not force rain or snow).
 */
export function weatherModeAction(mode) {
  const m = WEATHER_MODES.includes(mode) ? mode : 'auto';
  if (m === 'auto') return { autoWeather: true, weather: 'clear' };
  return { autoWeather: false, weather: m };
}

/* ------------------------------------------------------------------ */
/* Snowfall particles                                                  */
/* ------------------------------------------------------------------ */

const NEAR_COUNT = 400; // buffer sizes = Ultra tier (drawRange slices down)
const FAR_COUNT = 1100;
const LERP_RATE = 0.7; // same fade rate as rainAmount in world.js (0.7/s)

function makeLayer(THREE, count, size, opacity, texture) {
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  const swayAmp = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * SNOW_FIELD.halfXZ * 2;
    pos[i * 3 + 1] = Math.random() * SNOW_FIELD.height;
    pos[i * 3 + 2] = (Math.random() - 0.5) * SNOW_FIELD.halfXZ * 2;
    // Real snow falls 1-4 m/s (rain is 38-60 m/s). Near (big) flakes
    // fall slightly faster than far (small) flakes — depth cue.
    speed[i] = size > 0.8 ? 2.2 + Math.random() * 1.3 : 1.6 + Math.random() * 1.4;
    phase[i] = Math.random() * Math.PI * 2;
    swayAmp[i] = 0.4 + Math.random() * 0.8; // sideways flutter amplitude (m/s)
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage); // R15 W2 (F6): snow positions are rewritten + re-uploaded every frame — DynamicDrawUsage, not static
  const mat = new THREE.PointsMaterial({
    size, map: texture, color: 0xffffff,
    transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  points.frustumCulled = false; // same as rain — the box moves with the player
  return { points, geo, mat, pos, speed, phase, swayAmp, count, baseOpacity: opacity };
}

/**
 * createSnow({ THREE, group, qualityLevel = 1, wind = { x: 1.2, z: 0.4 } })
 * group: the THREE.Group the Points are added to (world.js `group`).
 * Returns the snowfall controller (see r13-w41-notes.md §1 for the
 * full API table). update() MUST be called every frame with the
 * player anchor, exactly like the rain block in world.js update().
 */
export function createSnow(opts = {}) {
  const THREE = opts.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-snow: createSnow needs opts.THREE');
  const group = opts.group || new THREE.Group();
  const texture = snowflakeTexture(opts);
  const near = makeLayer(THREE, NEAR_COUNT, 1.15, 0.9, texture);
  const far = makeLayer(THREE, FAR_COUNT, 0.5, 0.75, texture);
  group.add(near.points);
  group.add(far.points);

  let snowTarget = 0; // 0..1 — set by setSnowing()
  let snowAmount = 0; // lerped 0..1 — drives visibility + opacity + cover
  let elapsed = 0;
  let windX = opts.wind && typeof opts.wind.x === 'number' ? opts.wind.x : 1.2;
  let windZ = opts.wind && typeof opts.wind.z === 'number' ? opts.wind.z : 0.4;
  let qualityLevel = 1;
  let drawn = { near: SNOW_TIERS[1].near, far: SNOW_TIERS[1].far, total: SNOW_TIERS[1].total };

  function applyQualityLevel(level) {
    const l = Math.max(0, Math.min(3, level | 0));
    qualityLevel = l;
    const t = SNOW_TIERS[l];
    near.geo.setDrawRange(0, t.near);
    far.geo.setDrawRange(0, t.far);
    drawn = { near: t.near, far: t.far, total: t.total };
    return drawn;
  }
  applyQualityLevel(typeof opts.qualityLevel === 'number' ? opts.qualityLevel : 1);

  function updateLayer(layer, dt, anchorX, anchorZ, limit) {
    const { pos, speed, phase, swayAmp, count } = layer;
    const hx = SNOW_FIELD.halfXZ, h = SNOW_FIELD.height;
    // ROUND 13 (W43 Q8b): loop only to the tier's DRAWN count — Low paid
    // ~100% of Ultra CPU before (setQualityLevel only narrowed the GPU
    // drawRange). Now Low costs ~20% of Ultra CPU (300/1500 flakes).
    const n = Math.min(count, (typeof limit === 'number' ? limit : count));
    for (let i = 0; i < n; i++) {
      // Fall slowly; flutter sideways (sine sway + steady wind).
      // This is the whole "real snow, not white noise" difference
      // from rain: rain falls 38-60 m/s straight down with a fixed
      // +1.5 m/s drift; snow falls ~2-3 m/s and wanders.
      pos[i * 3 + 1] -= speed[i] * dt;
      pos[i * 3] += (windX + Math.sin(elapsed * 0.9 + phase[i]) * swayAmp[i]) * dt;
      pos[i * 3 + 2] += (windZ + Math.cos(elapsed * 0.7 + phase[i]) * swayAmp[i] * 0.6) * dt;
      if (pos[i * 3 + 1] < 0) {
        // Recycle to the top, re-scattered around the anchor — a flake
        // never sits below the ground and never pops in at the edge.
        pos[i * 3 + 1] = h * (0.88 + Math.random() * 0.12);
        pos[i * 3] = anchorX + (Math.random() - 0.5) * hx * 2;
        pos[i * 3 + 2] = anchorZ + (Math.random() - 0.5) * hx * 2;
      }
      // Wrap sideways around the anchor so the field follows the player.
      if (pos[i * 3] > anchorX + hx) pos[i * 3] -= hx * 2;
      else if (pos[i * 3] < anchorX - hx) pos[i * 3] += hx * 2;
      if (pos[i * 3 + 2] > anchorZ + hx) pos[i * 3 + 2] -= hx * 2;
      else if (pos[i * 3 + 2] < anchorZ - hx) pos[i * 3 + 2] += hx * 2;
    }
    layer.geo.attributes.position.needsUpdate = true;
  }

  return {
    group,
    nearPoints: near.points,
    farPoints: far.points,
    /** Start/stop snowfall (target; the visible amount lerps at 0.7/s). */
    setSnowing(on) { snowTarget = on ? 1 : 0; return snowTarget; },
    getSnowTarget() { return snowTarget; },
    getSnowAmount() { return snowAmount; },
    isSnowing() { return snowAmount > 0.02 || snowTarget > 0; },
    /** Quality tier 0 Low .. 3 Ultra — drawRange only, no realloc. */
    setQualityLevel: applyQualityLevel,
    getQualityLevel() { return qualityLevel; },
    getCounts() { return { near: NEAR_COUNT, far: FAR_COUNT, total: NEAR_COUNT + FAR_COUNT, drawn: { ...drawn } }; },
    setWind(x, z) {
      if (typeof x === 'number' && isFinite(x)) windX = x;
      if (typeof z === 'number' && isFinite(z)) windZ = z;
      return { x: windX, z: windZ };
    },
    getWind() { return { x: windX, z: windZ }; },
    /** First n flake positions as [x, y, z] (harness/debug probes). */
    getFlakePositions(n = 10) {
      const out = [];
      const m = Math.max(0, Math.min(n | 0, NEAR_COUNT));
      for (let i = 0; i < m; i++) out.push([near.pos[i * 3], near.pos[i * 3 + 1], near.pos[i * 3 + 2]]);
      return out;
    },
    getElapsed() { return elapsed; },
    /**
     * Advance snowfall one frame. anchor = { x, z } player position
     * (default 0,0 — the spawn). dt is clamped to 0.1 like
     * world.js update(), so a tab-switch hitch never teleports flakes.
     */
    update(dt, anchor = {}) {
      const step = Math.min(dt || 0, 0.1);
      elapsed += step;
      snowAmount += THREE.MathUtils.clamp(snowTarget - snowAmount, -step * LERP_RATE, step * LERP_RATE);
      const vis = snowAmount > 0.02;
      near.points.visible = vis;
      far.points.visible = vis;
      near.mat.opacity = snowAmount * near.baseOpacity;
      far.mat.opacity = snowAmount * far.baseOpacity;
      if (vis) {
        const ax = typeof anchor.x === 'number' ? anchor.x : 0;
        const az = typeof anchor.z === 'number' ? anchor.z : 0;
        updateLayer(near, step, ax, az, drawn.near);
        updateLayer(far, step, ax, az, drawn.far);
      }
      return snowAmount;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Snow coverage — ground / roofs / sidewalks turn white, reversibly   */
/* ------------------------------------------------------------------ */

/**
 * createSnowCover(THREE) — the "snow on the ground/roofs" half.
 *
 * APPROACH (chosen after reading the builders): MATERIAL SWAP, not a
 * white overlay plane. An overlay would z-fight the roads (roads sit
 * at y 0.02, pads at 0.01-0.012, ground at 0) and would float as a
 * visible sheet over kerbs and doorsteps. A material swap is exact:
 * every registered material snapshots its original { color, map,
 * roughness, metalness } once; applySnow(amount) lerps colour toward
 * SNOW_COLOR and roughness toward 0.95, and swaps map -> snowTexture
 * past half-cover; applySnow(0) restores the EXACT originals
 * (same map object identity — the harness proves it). It works
 * because the city merges geometry PER MATERIAL (world.js buckets):
 * swapping the shared roofMat whitens every roof in one write, and
 * swapping the ground-plane material whitens the whole 860x860 base.
 *
 * WHAT GETS REGISTERED (coordinator patch spec §3 — world.js /
 * buildRoads return values; this module only holds the registry):
 *   ground:  city-roads.js ground plane (860x860, base '#181822') +
 *            far ground (2400x2400, '#3d4a38') + district pads
 *            (village grass, bazaar earth, mall lot — beach SAND pad
 *            too: a snowy beach reads correctly, sand under snow).
 *   roof:    ctx.mats.roofMat + roofMats[1..2] (clay tile, metal) —
 *            every tower/house roof at once. bumpMap is KEPT, so tile
 *            relief still shows through the snow (snow-dusted tiles,
 *            not a flat white slab).
 *   sidewalk: city-roads sidewalkMat + brickSidewalkMat (avenues).
 *   pad:     any other horizontal ground pad material.
 * DELIBERATELY NOT REGISTERED:
 *   roads (ctx.mats.roadMats): real ploughed city roads stay dark
 *     asphalt with white edges; whitening them would read as a
 *     parking lot, not a driven road. In snow the existing wet-look
 *     lerp just returns roads to dry (wet = 0 when not raining).
 *   facades / walls / glass / neon: vertical surfaces do not hold
 *     snow in the real world; whitening them would break the
 *     night-city theme.
 *   terrain mountains: already have a white summit cap (snowMat).
 *
 * Night: the same materials, same swap — snow at night reads via the
 * lamp pools + lit windows (unchanged) on a white ground, which is
 * exactly how a real lit snowy street looks. No separate night path.
 */
export function createSnowCover(THREE, opts = {}) {
  const entries = []; // { material, kind, orig: { color, map, roughness, metalness }, snowMap }
  const snowColor = new THREE.Color(SNOW_COLOR);
  const _c = new THREE.Color();
  let coverage = 0;

  function register(material, kind = 'ground', maxCoverage = 1) {
    if (!material || typeof material.color === 'undefined') return false;
    if (entries.some((e) => e.material === material)) return false; // already registered
    const k = ['ground', 'roof', 'sidewalk', 'pad'].includes(kind) ? kind : 'ground';
    // ROUND 14 (W1 Murree): optional per-material max whitening —
    // mountain pines are snow-DUSTED (max 0.45), not painted white.
    // Default 1 = the original full-white behaviour, unchanged.
    const max = THREE.MathUtils.clamp(typeof maxCoverage === 'number' && isFinite(maxCoverage) ? maxCoverage : 1, 0, 1);
    const snowMap = snowTexture(opts);
    if (material.map && material.map.repeat) snowMap.repeat.copy(material.map.repeat);
    if (material.map && material.map.wrapS !== undefined) {
      snowMap.wrapS = material.map.wrapS;
      snowMap.wrapT = material.map.wrapT;
    }
    entries.push({
      material, kind: k, max,
      orig: {
        color: material.color.getHex(),
        map: material.map || null,
        roughness: typeof material.roughness === 'number' ? material.roughness : 0.95,
        metalness: typeof material.metalness === 'number' ? material.metalness : 0,
      },
      snowMap,
    });
    return true;
  }

  function applySnow(amount) {
    coverage = THREE.MathUtils.clamp(typeof amount === 'number' ? amount : 0, 0, 1);
    for (const e of entries) {
      const m = e.material;
      // Effective coverage honours the per-material max (ROUND 14 W1:
      // a dusted pine at max 0.45 never goes fully white).
      const eff = coverage * (typeof e.max === 'number' ? e.max : 1);
      // Colour lerps continuously 0..1 — the fade, never a pop.
      _c.setHex(e.orig.color).lerp(snowColor, eff);
      m.color.copy(_c);
      m.roughness = THREE.MathUtils.lerp(e.orig.roughness, 0.95, eff);
      if (typeof m.metalness === 'number') m.metalness = THREE.MathUtils.lerp(e.orig.metalness, 0, eff);
      // The MAP cannot lerp, so it swaps at half-cover — invisible in
      // practice because the colour is already ~50% white by then.
      // needsUpdate only on an actual swap (no per-frame re-upload).
      const wantSnowMap = eff >= 0.5;
      const nextMap = wantSnowMap ? e.snowMap : e.orig.map;
      if (m.map !== nextMap) { m.map = nextMap; m.needsUpdate = true; }
    }
    return coverage;
  }

  return {
    register,
    applySnow,
    /** Restore every registered material to its exact original state. */
    restore() { return applySnow(0); },
    getCoverage() { return coverage; },
    registeredCount() { return entries.length; },
    kinds() { return entries.map((e) => e.kind); },
    /** True when every registered material is back to its original
     *  colour AND its original map object (harness: no permanent white). */
    isFullyRestored() {
      return entries.every((e) =>
        e.material.color.getHex() === e.orig.color &&
        e.material.map === e.orig.map &&
        e.material.roughness === e.orig.roughness &&
        (typeof e.material.metalness !== 'number' || e.material.metalness === e.orig.metalness));
    },
    /** Debug: per-entry current vs original (harness reports). */
    snapshot() {
      return entries.map((e) => ({
        kind: e.kind,
        max: typeof e.max === 'number' ? e.max : 1,
        color: '0x' + e.material.color.getHex().toString(16).padStart(6, '0'),
        origColor: '0x' + e.orig.color.toString(16).padStart(6, '0'),
        mapIsOriginal: e.material.map === e.orig.map,
        roughness: e.material.roughness,
        origRoughness: e.orig.roughness,
      }));
    },
  };
}
