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
 * NOT on vertical walls; roads dust lightly (R31: the dusted-road map
 * swap — see ROAD_SNOW_MAX) and the plow lays dark asphalt back over
 * it with its cleared ribbon.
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

/** R31 winter — light accumulation caps (owner 6 Dec 01:33 PKT).
 *  Roads dust lightly via a DUSTED-ROAD MAP SWAP (see dustedRoadTexture):
 *  the road's own asphalt+markings canvas with a translucent white
 *  overlay, so the dusting is actually VISIBLE — the colour lerp alone
 *  is a no-op on roads, because road materials are already colour-white
 *  and the dark asphalt lives in the map (proven by the R31 visual
 *  check: 25% colour lerp left the avenues pure black asphalt). The
 *  overlay keeps the yellow centre line / white edges / arrow readable
 *  as pale markings, and the plow's dark cleared ribbon reads against
 *  the dusted road. Standing objects with a shared horizontal-top
 *  material dust slightly more (35%). Roofs/ground/sidewalks/pads keep
 *  the original full-white behaviour (max 1). */
export const ROAD_SNOW_MAX = 0.6;
export const OBJECT_SNOW_MAX = 0.35;
/** White overlay alpha for the dusted-road map (0.45 = light dusting:
 *  asphalt #26262f reads light grey, the yellow centre line stays a
 *  pale yellow, the road never reads as a parking lot). */
export const ROAD_SNOW_OVERLAY = 0.45;
/** Map-swap thresholds: roads swap to the dusted map as soon as any
 *  real snow is down (eff >= 0.1, i.e. coverage >= ~0.17), so light
 *  snow (0.35) and the winter cover floor (0.4) already dust the
 *  roads; every other kind keeps the original half-cover swap (0.5),
 *  where the colour is already ~50% white so the swap is invisible. */
export const ROAD_SWAP_THRESHOLD = 0.1;
export const SNOW_MAP_SWAP_THRESHOLD = 0.5;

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

/** Light snowfall (R31 winter, worker 21 — owner 6 Dec 01:33 PKT: "light
 *  snowfall falling from sky like rain"). A gentle continuous snowfall
 *  for winter between the heavy snow phases: flakes fall at 35% amount
 *  (same tier budget, fainter — never more particles than the snow
 *  phase, so no new perf cost), and the world-level cover follows the
 *  same 0.35, i.e. a LIGHT accumulation on roofs/ground/roads while it
 *  falls. Full snow (setSnowing) always wins over light snow. */
export const LIGHT_SNOW_TARGET = 0.35;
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

/**
 * Dusted-road map (R31 visual fix, 6 Dec ~21:40 PKT): the road's OWN
 * asphalt+markings canvas with a translucent white overlay
 * (ROAD_SNOW_OVERLAY). The colour lerp in applySnow cannot dust a
 * road — road materials are already colour-white and the dark asphalt
 * lives in the map — so the dusting has to live in the map itself.
 * The overlay lightens the asphalt to a dusty light grey while the
 * painted markings survive as pale markings (yellow centre line ->
 * pale yellow, white edges/arrow -> white), so the road still reads
 * as a driven road, not a parking lot. Returns null when there is no
 * drawable map image (caller falls back to the generic snow texture).
 * Stub-safe: drawImage/fillRect are no-ops in the harness stub, so
 * headless the clone is just an empty canvas — structure (swap,
 * repeat, restore) is still provable there; pixels are proven by the
 * browser screenshots.
 */
export function dustedRoadTexture(opts = {}, origMap) {
  try {
    const img = origMap && origMap.image;
    if (!img || !img.width || !img.height) return null;
    const doc = getDoc(opts);
    const c = doc.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    if (!g || typeof g.drawImage !== 'function' || typeof g.fillRect !== 'function') return null;
    g.drawImage(img, 0, 0);
    g.fillStyle = `rgba(255,255,255,${ROAD_SNOW_OVERLAY})`;
    g.fillRect(0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  } catch (e) { return null; }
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
  let lightSnow = false; // R31 winter: light snowfall (LIGHT_SNOW_TARGET) while setSnowing is off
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
    /** R31 winter — light snowfall: gentle flakes at LIGHT_SNOW_TARGET
     *  (0.35) while full snow is off, so winter has snow visibly falling
     *  like rain between the heavy snow phases. Full snow (setSnowing)
     *  always wins; turning light snow off lets the amount fall back to
     *  0. The cover follows getSnowAmount(), so light snow = light
     *  accumulation (0.35) on roofs/ground/roads. */
    setLightSnow(on) { lightSnow = !!on; return lightSnow; },
    getLightSnow() { return lightSnow; },
    isLightSnowing() { return lightSnow && snowTarget === 0 && snowAmount > 0.02; },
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
      // R31 winter: effective target is 1 for full snow, else the light
      // snowfall level while light snow is on, else 0. One lerp, same
      // 0.7/s rate as rain — no pop when the mode changes.
      const effTarget = snowTarget > 0 ? 1 : (lightSnow ? LIGHT_SNOW_TARGET : 0);
      snowAmount += THREE.MathUtils.clamp(effTarget - snowAmount, -step * LERP_RATE, step * LERP_RATE);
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
 * DELIBERATELY NOT REGISTERED (until R31 winter):
 *   roads (ctx.mats.roadMats): real ploughed city roads stay dark
 *     asphalt with white edges; whitening them would read as a
 *     parking lot, not a driven road. In snow the existing wet-look
 *     lerp just returns roads to dry (wet = 0 when not raining).
 *   facades / walls / glass / neon: vertical surfaces do not hold
 *     snow in the real world; whitening them would break the
 *     night-city theme.
 *   terrain mountains: already have a white summit cap (snowMat).
 *
 * R31 WINTER (owner 6 Dec 01:33 PKT — "snow lightly accumulates on
 * roofs, standing objects and roads"): roads ARE now registered, as
 * kind 'road' with ROAD_SNOW_MAX = 0.6 and a DUSTED-ROAD MAP SWAP
 * (dustedRoadTexture): the road's own asphalt+markings canvas with a
 * 45% white overlay, swapped in at eff >= ROAD_SWAP_THRESHOLD (0.1),
 * so the dusting is visible at light snow (0.35) and the winter cover
 * floor (0.4) while the yellow centre line / white edges / arrow stay
 * readable as pale markings; the snowplow's cleared ribbon lays dark
 * asphalt back over it, which only reads once the road is dusted.
 * VISUAL FIX (6 Dec ~21:40 PKT): the first R31 version used a 25%
 * colour lerp with no map swap — a no-op, because road materials are
 * already colour-white and the dark asphalt lives in the map, so the
 * avenues stayed pure black in the screenshots. Standing objects with
 * a shared horizontal-top material (avenue curbs, etc.) register as
 * kind 'object' with OBJECT_SNOW_MAX = 0.35. Tower roof caps use the
 * shared dark capMat (city-buildings.js:577, colour 0x2a2a33, no map)
 * — it is NOT in ctx.mats.roofMats, so the coordinator registers it
 * as kind 'roof' via a scene scan (P-WINTER-1: colour 0x2a2a33, no
 * map, roughness 0.9, downtown-sized mesh bbox); without it the
 * downtown tower roofs stay dark in winter (also proven by the R31
 * visual check). GLB props (bins, kiosks, benches) carry their
 * materials INSIDE the GLB scene, so no shared material exists to
 * register — they are NOT whitened by the cover (stated limit, not
 * a bug); their tops read snowy via the plow ribbon + ground cover
 * around them. Facades/walls/glass stay excluded.
 * Night: the same materials, same swap — snow at night reads via the
 * lamp pools + lit windows (unchanged) on a white ground, which is
 * exactly how a real lit snowy street looks. No separate night path.
 */
export function createSnowCover(THREE, opts = {}) {
  const entries = []; // { material, kind, orig: { color, map, roughness, metalness }, snowMap }
  const snowColor = new THREE.Color(SNOW_COLOR);
  const _c = new THREE.Color();
  let coverage = 0;

  function register(material, kind = 'ground', maxCoverage) {
    if (!material || typeof material.color === 'undefined') return false;
    if (entries.some((e) => e.material === material)) return false; // already registered
    // R31 winter: 'road' (light dusting, see ROAD_SNOW_MAX) and
    // 'object' (standing objects with a shared horizontal-top material,
    // see OBJECT_SNOW_MAX) join the original four kinds. An explicit
    // maxCoverage still wins over the kind default.
    const k = ['ground', 'roof', 'sidewalk', 'pad', 'road', 'object'].includes(kind) ? kind : 'ground';
    const kindDefault = k === 'road' ? ROAD_SNOW_MAX : k === 'object' ? OBJECT_SNOW_MAX : 1;
    // ROUND 14 (W1 Murree): optional per-material max whitening —
    // mountain pines are snow-DUSTED (max 0.45), not painted white.
    // Default 1 = the original full-white behaviour, unchanged; for
    // 'road'/'object' the kind default above applies unless the caller
    // passes an explicit maxCoverage.
    const max = THREE.MathUtils.clamp(
      typeof maxCoverage === 'number' && isFinite(maxCoverage) ? maxCoverage : kindDefault, 0, 1);
    // R31 visual fix: roads swap to their OWN dusted canvas (the
    // colour lerp is a no-op on colour-white mapped road materials),
    // at the low road threshold so light snow already dusts them.
    // Every other kind keeps the generic mottled snow texture at the
    // half-cover threshold.
    const swapThreshold = k === 'road' ? ROAD_SWAP_THRESHOLD : SNOW_MAP_SWAP_THRESHOLD;
    let snowMap = k === 'road' ? dustedRoadTexture(opts, material.map) : null;
    if (!snowMap) snowMap = snowTexture(opts);
    if (material.map && material.map.repeat) snowMap.repeat.copy(material.map.repeat);
    if (material.map && material.map.wrapS !== undefined) {
      snowMap.wrapS = material.map.wrapS;
      snowMap.wrapT = material.map.wrapT;
    }
    if (material.map && typeof material.map.anisotropy === 'number') snowMap.anisotropy = material.map.anisotropy;
    entries.push({
      material, kind: k, max, swapThreshold,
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
      // The MAP cannot lerp, so it swaps at the per-kind threshold —
      // half-cover for most kinds (invisible in practice because the
      // colour is already ~50% white by then), the low road threshold
      // for roads (the dusted map IS the dusting — the colour lerp is
      // a no-op on colour-white road materials).
      // needsUpdate only on an actual swap (no per-frame re-upload).
      const wantSnowMap = eff >= (typeof e.swapThreshold === 'number' ? e.swapThreshold : SNOW_MAP_SWAP_THRESHOLD);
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
        swapThreshold: typeof e.swapThreshold === 'number' ? e.swapThreshold : SNOW_MAP_SWAP_THRESHOLD,
        color: '0x' + e.material.color.getHex().toString(16).padStart(6, '0'),
        origColor: '0x' + e.orig.color.toString(16).padStart(6, '0'),
        mapIsOriginal: e.material.map === e.orig.map,
        snowMapIsOriginal: e.snowMap === e.orig.map,
        roughness: e.material.roughness,
        origRoughness: e.orig.roughness,
      }));
    },
  };
}

/* ------------------------------------------------------------------ */
/* City snowplow — R31 winter (owner 6 Dec 01:33 PKT: "a snowplow /    */
/* clearing machine on roads")                                        */
/* ------------------------------------------------------------------ */

/**
 * City plow patrols — ping-pong along the two main avenues, the same
 * proven pattern as the Murree village plows (city-murree.js
 * SNOW_VILLAGE_PLOWS / plowPathState), but on CITY roads and in the
 * lane the player spawns beside: downtown spawn is (0, 0, -8), at the
 * avenue crossing, so both plows are visible within seconds of boot.
 * NS plow works the east lane (x +2.5), EW plow the south lane
 * (z +2.5); they cross at (2.5, 2.5) only when their patrols happen
 * to meet there — a real crossing, not a collision (both are slow,
 * 3.5-4 m/s, like a real working plow). Paths stay on the 10 m
 * avenues (z/x -160..160 — inside the built city, clear of the
 * Minar park, districts and venues).
 */
export const CITY_PLOW_ROUTES = Object.freeze([
  Object.freeze({
    id: 'ns-avenue', lane: 'NS avenue east lane',
    path: Object.freeze([Object.freeze([2.5, -160]), Object.freeze([2.5, 160])]),
    speed: 4,
  }),
  Object.freeze({
    id: 'ew-avenue', lane: 'EW avenue south lane',
    path: Object.freeze([Object.freeze([-160, 2.5]), Object.freeze([160, 2.5])]),
    speed: 3.5,
  }),
]);

/** Cleared-path ribbon budget (one ribbon per plow, one draw call each).
 *  160 segments x 3 m = 480 m of cleared lane — longer than either
 *  320 m patrol, so a full patrol leaves a continuous cleared strip
 *  and the ring buffer only starts overwriting on the second pass.
 *  Segment 3.4 m wide (one lane, blade is 3.2 m); y 0.04 sits above
 *  the road surface (0.02) and the stop-line bars (0.03), so it never
 *  z-fights either. */
export const PLOW_RIBBON = Object.freeze({ segments: 160, segmentLength: 3, width: 3.4, y: 0.04 });
/** Plow wheel radius (m) — the Vinish snowplow's tyres are 1.04 m
 *  diameter, so spin = speed / 0.52 rad/s. The procedural fallback
 *  uses the same radius. */
export const PLOW_WHEEL_RADIUS = 0.52;
/** Amber beacon position on the Vinish snowplow cab roof (game coords,
 *  measured from the source GLB: Lamp_Amber faces above z 2.9). */
export const SNOWPLOW_BEACON_POS = Object.freeze([0, 3.10, 1.25]);

/** Total length of a waypoint path (m). Same rule as city-murree.js
 *  pathLength — duplicated here so this module stays self-contained. */
export function plowPathLength(path) {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return L;
}

/**
 * Plow position on a ping-pong patrol (pure, harness-provable).
 * `distance` = metres travelled along the path from t=0
 * (speed * elapsed + phase). The plow walks to the far end, turns,
 * and walks back; the triangle wave makes the position a pure
 * function of distance — deterministic. Returns { x, z, heading }
 * with heading in radians as a THREE rotation.y for a FORWARD +Z
 * vehicle (0 = +z, PI/2 = +x, PI = -z, -PI/2 = -x): rotation.y =
 * atan2(dx, dz) turns the model's +Z nose onto its travel direction.
 * (Murree's plowPathState uses forward +x; the city plow is a +Z
 * Vinish GLB, so the convention differs — do not mix them.)
 */
export function plowRouteState(path, distance) {
  const L = plowPathLength(path);
  if (L <= 0 || path.length < 2) {
    const p = path[0] || [0, 0];
    return { x: p[0], z: p[1], heading: 0 };
  }
  const period = 2 * L;
  let s = ((distance % period) + period) % period;
  let forward = true;
  if (s > L) { s = period - s; forward = false; }
  let remaining = s;
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1];
    const [x1, z1] = path[i];
    const seg = Math.hypot(x1 - x0, z1 - z0);
    if (remaining <= seg || i === path.length - 1) {
      const t = seg > 0 ? Math.min(remaining / seg, 1) : 0;
      const dx = x1 - x0, dz = z1 - z0;
      let heading = Math.atan2(dx, dz);
      if (!forward) heading += Math.PI;
      return { x: x0 + dx * t, z: z0 + dz * t, heading };
    }
    remaining -= seg;
  }
  const last = path[path.length - 1];
  return { x: last[0], z: last[1], heading: 0 };
}

/**
 * Procedural fallback plow (no GLB): an orange cab + dark salt body +
 * yellow angled blade + 6 spinnable wheels + amber beacon, built from
 * boxes/cylinders in the same proportions as the Vinish snowplow
 * (3.17 wide, 8.04 long, 3.23 tall). It is the plow when the GLB has
 * not loaded (or fails) — a plow is never missing, it just looks
 * simpler. Same node contract as the GLB path: wheels[] spin on
 * rotation.x, plough bobs on rotation.x, beaconMat pulses.
 */
function buildProceduralPlow(THREE) {
  const g = new THREE.Group();
  g.name = 'CitySnowplowFallback';
  const orange = new THREE.MeshStandardMaterial({ color: 0xe86a10, roughness: 0.6, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.85, metalness: 0.05 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.55, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2733, roughness: 0.15, metalness: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
  const hub = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.35, metalness: 0.7 });
  const salt = new THREE.MeshStandardMaterial({ color: 0xe9f0f6, roughness: 0.95 });
  function box(mat, w, h, d, x, y, z, ry = 0, rx = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry; m.rotation.x = rx;
    m.castShadow = true;
    g.add(m);
    return m;
  }
  box(orange, 1.9, 1.9, 2.0, 0, 1.35, 1.6); // cab
  box(glass, 1.7, 0.8, 0.1, 0, 1.75, 2.62); // windshield
  box(dark, 1.9, 0.5, 0.1, 0, 0.75, 2.62); // grille
  box(dark, 2.2, 1.5, 3.4, 0, 1.35, -1.6); // salt body
  box(salt, 1.9, 0.35, 3.0, 0, 2.25, -1.6); // heaped salt
  // Push frame + angled blade (blade pivot group at the blade top edge).
  const plough = new THREE.Group();
  plough.name = 'Plough';
  plough.position.set(0, 1.15, 3.0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 0.12), yellow);
  blade.position.set(0, -0.55, 0.55);
  blade.rotation.x = -0.25;
  blade.castShadow = true;
  plough.add(blade);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.2), dark);
  frame.position.set(0, -0.35, -0.1);
  plough.add(frame);
  g.add(plough);
  // 6 wheels: front axle + 2 rear axles (duals read as one wide wheel
  // each side on the fallback — the GLB has the real duals).
  const wheelGeo = new THREE.CylinderGeometry(PLOW_WHEEL_RADIUS, PLOW_WHEEL_RADIUS, 0.35, 14);
  wheelGeo.rotateZ(Math.PI / 2); // axle along X
  const hubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.37, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz] of [[-0.95, 2.0], [0.95, 2.0], [-0.95, -1.55], [0.95, -1.55], [-0.95, -2.85], [0.95, -2.85]]) {
    const w = new THREE.Group();
    w.position.set(wx, PLOW_WHEEL_RADIUS, wz);
    const tyre = new THREE.Mesh(wheelGeo, rubber);
    tyre.castShadow = true;
    const hubcap = new THREE.Mesh(hubGeo, hub);
    w.add(tyre); w.add(hubcap);
    g.add(w);
    wheels.push(w);
  }
  // Amber beacon on the cab roof.
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a00, emissive: 0xff8c00, emissiveIntensity: 1, roughness: 0.4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), beaconMat);
  beacon.position.set(0, 2.42, 1.6);
  g.add(beacon);
  return { group: g, wheels, plough, beaconMat };
}

/**
 * createCitySnowplow(opts) — a snowplow that drives a city avenue and
 * clears a visible dark-asphalt path behind it.
 *
 *   const plow = createCitySnowplow({ THREE, group, glbScene, route: CITY_PLOW_ROUTES[0] });
 *   // per frame: plow.update(dt, elapsed, snowAmount);
 *
 * opts: THREE (required), group (parent — a new Group when omitted),
 * glbScene (optional — the loaded Vinish snowplow scene; without it
 * the procedural fallback is built), route (default NS avenue),
 * phase (metres — staggers two plows on the same route), speed
 * (default route.speed), beaconPos (default SNOWPLOW_BEACON_POS).
 *
 * Perf: the truck is ONE object (GLB clone or ~15 fallback meshes);
 * the cleared ribbon is ONE preallocated BufferGeometry (160 quads,
 * one draw call, positions rewritten only when a new 3 m segment is
 * stamped, never per frame); wheels/blade/beacon are scalar writes.
 * No allocation per frame, no new lights, no shadow-map changes.
 * The ribbon only shows while snowAmount > 0.05 — no snow, no cleared
 * path to show, and the road dusting underneath reads correctly.
 */
export function createCitySnowplow(opts = {}) {
  const THREE = opts.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-snow: createCitySnowplow needs opts.THREE');
  const parent = opts.group || new THREE.Group();
  const route = opts.route || CITY_PLOW_ROUTES[0];
  const speed = typeof opts.speed === 'number' && isFinite(opts.speed) ? opts.speed : route.speed;
  const phase = typeof opts.phase === 'number' && isFinite(opts.phase) ? opts.phase : 0;
  const beaconPos = opts.beaconPos || SNOWPLOW_BEACON_POS;

  const plowGroup = new THREE.Group();
  plowGroup.name = 'CitySnowplow';
  let wheels = [];
  let plough = null;
  let beaconMat = null;
  let hasGLB = false;

  if (opts.glbScene) {
    try {
      const clone = opts.glbScene.clone(true);
      clone.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      plowGroup.add(clone);
      hasGLB = true; // the GLB truck is in use even if a node name is missing (wheels just won't spin)
      const byName = (n) => { let f = null; clone.traverse((o) => { if (!f && o.name === n) f = o; }); return f; };
      for (let a = 1; a <= 3; a++) {
        for (const s of ['Left', 'Right']) {
          const w = byName(`Wheel_${a}_${s}`);
          if (w) wheels.push(w);
        }
      }
      plough = byName('Plough');
      // Amber beacon: a small emissive sphere on the cab roof (the GLB
      // carries Lamp_Amber faces but no separate beacon node to pulse).
      beaconMat = new THREE.MeshStandardMaterial({ color: 0xff9a00, emissive: 0xff8c00, emissiveIntensity: 1, roughness: 0.4 });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), beaconMat);
      beacon.position.set(beaconPos[0], beaconPos[1], beaconPos[2]);
      plowGroup.add(beacon);
    } catch (e) { hasGLB = false; /* fall through to the procedural plow below */ }
  }
  if (!hasGLB) {
    const fb = buildProceduralPlow(THREE);
    plowGroup.add(fb.group);
    wheels = fb.wheels;
    plough = fb.plough;
    beaconMat = fb.beaconMat;
  }
  parent.add(plowGroup);

  // Cleared-path ribbon: preallocated ring buffer, one draw call.
  const SEG = PLOW_RIBBON.segments;
  const segLen = PLOW_RIBBON.segmentLength;
  const halfW = PLOW_RIBBON.width / 2;
  const halfL = segLen / 2;
  const ribPos = new Float32Array(SEG * 4 * 3);
  const ribNorm = new Float32Array(SEG * 4 * 3);
  for (let i = 0; i < SEG * 4; i++) ribNorm[i * 3 + 1] = 1; // flat, faces up
  const ribIdx = new Uint16Array(SEG * 6);
  for (let s = 0; s < SEG; s++) {
    const v = s * 4, k = s * 6;
    ribIdx[k] = v; ribIdx[k + 1] = v + 1; ribIdx[k + 2] = v + 2;
    ribIdx[k + 3] = v + 1; ribIdx[k + 4] = v + 3; ribIdx[k + 5] = v + 2;
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  ribGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  ribGeo.setAttribute('normal', new THREE.BufferAttribute(ribNorm, 3));
  ribGeo.setIndex(new THREE.BufferAttribute(ribIdx, 1));
  ribGeo.setDrawRange(0, 0);
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x232326, roughness: 0.95, metalness: 0.05, side: THREE.DoubleSide,
  });
  const ribbon = new THREE.Mesh(ribGeo, ribMat);
  ribbon.name = 'PlowClearedPath';
  ribbon.frustumCulled = false;
  ribbon.receiveShadow = true;
  ribbon.visible = false;
  parent.add(ribbon);

  let distance = phase;
  let elapsed = 0;
  let used = 0; // segments stamped (ring-buffer write head = used % SEG)
  let lastStampDist = 0;
  const segCenters = []; // { x, z, heading } per stamp, in stamp order (harness/debug)

  function stamp(cx, cz, heading) {
    const fx = Math.sin(heading), fz = Math.cos(heading);
    const rx = Math.cos(heading), rz = -Math.sin(heading);
    const s = used % SEG;
    const v = s * 4 * 3;
    const y = PLOW_RIBBON.y;
    // v0: back-left, v1: front-left, v2: back-right, v3: front-right.
    ribPos[v] = cx - fx * halfL - rx * halfW; ribPos[v + 1] = y; ribPos[v + 2] = cz - fz * halfL - rz * halfW;
    ribPos[v + 3] = cx + fx * halfL - rx * halfW; ribPos[v + 4] = y; ribPos[v + 5] = cz + fz * halfL - rz * halfW;
    ribPos[v + 6] = cx - fx * halfL + rx * halfW; ribPos[v + 7] = y; ribPos[v + 8] = cz - fz * halfL + rz * halfW;
    ribPos[v + 9] = cx + fx * halfL + rx * halfW; ribPos[v + 10] = y; ribPos[v + 11] = cz + fz * halfL + rz * halfW;
    ribGeo.attributes.position.needsUpdate = true;
    ribGeo.setDrawRange(0, Math.min(used + 1, SEG) * 6);
    segCenters.push({ x: +cx.toFixed(2), z: +cz.toFixed(2), heading: +heading.toFixed(3) });
    if (segCenters.length > SEG) segCenters.shift();
    used++;
  }

  function getPlowPosition() {
    const st = plowRouteState(route.path, distance);
    return { x: +st.x.toFixed(2), z: +st.z.toFixed(2), heading: +st.heading.toFixed(3), distance: +distance.toFixed(1) };
  }

  return {
    group: plowGroup,
    ribbon,
    route,
    hasGLB,
    getPlowPosition,
    getState() {
      const p = getPlowPosition();
      return {
        routeId: route.id, ...p, speed,
        clearedMeters: Math.min(used, SEG) * segLen,
        segmentsUsed: Math.min(used, SEG),
        ribbonVisible: ribbon.visible,
        wheels: wheels.length,
        hasPlough: !!plough,
      };
    },
    /** Last stamped ribbon segments (centres + headings, oldest first). */
    getRibbonSegments() { return segCenters.map((s) => ({ ...s })); },
    getClearedMeters() { return Math.min(used, SEG) * segLen; },
    /** Forget the cleared path (e.g. season change to summer). */
    clearRibbon() {
      used = 0; segCenters.length = 0; lastStampDist = distance;
      ribGeo.setDrawRange(0, 0);
      ribbon.visible = false;
      return 0;
    },
    /**
     * Advance the plow one frame. snowAmount 0..1 — the ribbon only
     * stamps + shows while there is snow to clear (> 0.05). dt is
     * clamped to 0.1 like world.js update().
     */
    update(dt, elapsedIn = 0, snowAmount = 0) {
      const step = Math.min(dt || 0, 0.1);
      elapsed += step;
      distance += speed * step;
      const st = plowRouteState(route.path, distance);
      plowGroup.position.set(st.x, 0, st.z);
      plowGroup.rotation.y = st.heading;
      // Wheels spin (game convention: rotation.x += spin for forward
      // travel — city-traffic.js / city-murree.js); the blade bobs
      // gently as it works; the beacon pulses.
      const spin = (speed * step) / PLOW_WHEEL_RADIUS;
      for (const w of wheels) w.rotation.x += spin;
      if (plough) plough.rotation.x = Math.sin(elapsed * 2.2) * 0.02;
      // Beacon pulse follows the world's clock when the caller passes
      // it (elapsedIn), else this controller's own accumulated time.
      if (beaconMat) beaconMat.emissiveIntensity = 1.1 + 1.1 * Math.sin((elapsedIn > 0 ? elapsedIn : elapsed) * 7);
      // Cleared path: stamp a segment every 3 m of travel, centred
      // 2 m behind the plow (where the blade has already passed).
      const snowing = typeof snowAmount === 'number' && snowAmount > 0.05;
      if (snowing && distance - lastStampDist >= segLen) {
        const fx = Math.sin(st.heading), fz = Math.cos(st.heading);
        stamp(st.x - fx * 2.0, st.z - fz * 2.0, st.heading);
        lastStampDist = distance;
      }
      ribbon.visible = snowing && used > 0;
      return getPlowPosition();
    },
  };
}
