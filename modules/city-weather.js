/**
 * Grand City Chase — WEATHER SYSTEMS (Round 14, W2)
 * ==================================================
 * Rain (Light/Heavy) + Sunshine + Rainbow + AUTO weather cycle +
 * season-aware weather. Plugs into the SAME weather pattern as the
 * existing rain in modules/world.js and snow in modules/city-snow.js —
 * it does NOT replace either:
 *
 *   rain (world.js):  RAIN_COUNT 1400 streaks, fall 38-60 m/s.
 *                     This module adds per-tier CAPS + Light/Heavy
 *                     intensity (drawRange only — the 1400 buffer is
 *                     allocated once, never reallocated per switch).
 *   snow (city-snow.js): 2 Points layers, SNOW_TIERS 300/700/1100/1500.
 *                     This module adds the SEASON factor (winter draws
 *                     the full tier cap, spring/summer/autumn 70%).
 *   sunshine (this file + world.js): a weather VALUE 'sunshine' —
 *                     strong warm sun (x1.35), clear thin fog (x0.7),
 *                     fewer clouds (x0.4), brighter hemi (x1.1).
 *                     Day-only boost; at night it is a clear sky.
 *   rainbow (this file): 7 concentric arc ribbons in the sky,
 *                     opposite the sun, appears when rain ends, fades
 *                     over ~75 s (60-90 s), day-only.
 *   AUTO cycle (world.js update + pure rules here): sun -> rain ->
 *                     rainbow -> snow -> sun. R28F (owner 5 Dec
 *                     21:15 PKT): rain starts roughly every 15 min
 *                     (start-to-start mean 14.75 min in EVERY season
 *                     — winter's sun phase is shorter to pay for its
 *                     snow phase). Snow phase is WINTER-ONLY in Auto
 *                     (manual Snow still works any season); night
 *                     skips the rainbow phase (no rainbow at night).
 *   seasons (this file + world.js setSeason/getSeason): Winter =
 *                     heavier snow (full tier cap); Summer = brighter
 *                     sun (x1.12) + lusher green ground tint; Spring /
 *                     Autumn = current behaviour. W7 (moon/night
 *                     worker) owns the Season SETTING + day/night
 *                     lengths and exposes getSeason() from
 *                     modules/city-moon.js — that file does NOT exist
 *                     yet (checked 3 Dec ~10:10 PKT), so world.js
 *                     defaults to 'spring' and exposes setSeason(s) /
 *                     getSeason() for the coordinator to wire once W7
 *                     lands. The season NEVER breaks weather modes or
 *                     the AUTO cycle (pure guards below).
 *   murree (city-murree.js, W1 — LANDED 3 Dec ~10:10 PKT): mountain
 *                     snow wired STATICALLY in world.js per
 *                     r14-w1-notes.md §3 (terrain §2 return included);
 *                     driven by the world's snowAmount, cold light in
 *                     applyTimeOfDay. wireMurreeSnowIfPresent() below
 *                     remains as a probe / fallback helper.
 *
 * What this module NEVER touches (world.js owns those):
 *   - the `weather` state variable itself (world.js setWeather owns
 *     it; resolveWeatherSelectionExt() below is the PURE rule).
 *   - fog DENSITY values (W23 owns fogDensityFor; sunshine only
 *     multiplies the existing value by 0.7 — a weather factor, like
 *     the existing fogScale tier multiplier).
 *   - SKY_KEYS values (day rows are the R8-approved look); sunshine
 *     multiplies the keyframe sun intensity, never rewrites keys.
 *   - missions (M10 Rainy Night Rest is untouched — mission weather
 *     still wins during a mission via setWeather + manualWeatherHold).
 *   - city-snow.js internals (only its exported API: SNOW_TIERS,
 *     createSnow / setQualityLevel / nearPoints / farPoints).
 *
 * Real-world rules (owner standing rule, 2 Dec ~23:31 PKT):
 *   rain falls fast in streaks and wets the roads (glossier when
 *   heavy, less when light); sunshine is a bright ETS2-style sun with
 *   sharp shadows, NOT just "clear"; a rainbow arches across the sky
 *   AFTER rain stops, opposite the sun, 7 colours, and fades slowly —
 *   it never appears while it is still raining, and never at night.
 *
 * Performance (SMOOTHNESS IS #1 — owner order): every particle system
 * is built ONCE at world build. Mode switches only move drawRange /
 * opacity / targets — no allocation, no dispose, no new Points per
 * switch. Rain update loops only over the DRAWN count. dt is clamped
 * to 0.1 like world.js update().
 *
 * Model sources (owner order 3 Dec ~10:07 PKT): this worker adds NO
 * external 3D models at all — rain is the existing canvas-painted
 * streak texture, the rainbow is 7 painted-geometry ribbons, sunshine
 * is light only. No downloads, no sign-ins, nothing to credit in
 * CREDITS.md for this worker.
 *
 * @module city-weather
 */
import * as THREE from 'three';
import { SNOW_TIERS, LIGHT_SNOW_TARGET } from './city-snow.js';

/* ------------------------------------------------------------------ */
/* Modes, values, intensities (pure)                                   */
/* ------------------------------------------------------------------ */

/** Settings choices (index.html Weather section). */
export const WEATHER_MODES_EXT = Object.freeze(['auto', 'clear', 'rain', 'snow', 'sunshine']);
/** world.js `weather` values (extends city-snow.js WEATHER_VALUES). */
export const WEATHER_VALUES_EXT = Object.freeze(['clear', 'rain', 'snow', 'sunshine']);
/** Rain intensity choices (index.html, under the Weather section). */
export const RAIN_INTENSITIES = Object.freeze(['light', 'heavy']);
export const DEFAULT_RAIN_INTENSITY = 'heavy'; // preserves today's 1400-drop rain look

/**
 * Rain particle budget per quality level (index.html qualityLevel 0..3).
 * The buffer stays 1400 (world.js RAIN_COUNT) on every tier; these are
 * the DRAWN caps — tier + intensity only move setDrawRange, so switching
 * tier or intensity never reallocates. Low = 0 (existing R11 W1 rule:
 * Low disables rain particles; a manual rain pick still thickens fog).
 * Light draws half the tier cap; Heavy draws the full cap.
 */
export const RAIN_TIERS = Object.freeze([
  Object.freeze({ level: 0, name: 'low', cap: 0 }),
  Object.freeze({ level: 1, name: 'medium', cap: 700 }),
  Object.freeze({ level: 2, name: 'high', cap: 1100 }),
  Object.freeze({ level: 3, name: 'ultra', cap: 1400 }),
]);

/** Rain streak opacity at full rainAmount (world.js: rainMat.opacity = rainAmount * this). */
export const RAIN_OPACITY = Object.freeze({ light: 0.45, heavy: 0.75 });
/** Wet-road factor at full rainAmount (world.js: wet = rainAmount * this). */
export const RAIN_WET = Object.freeze({ light: 0.6, heavy: 1.0 });
/** Rain sound level 0..1 for AudioSystem.setRainLevel (police.js). */
export const RAIN_SOUND_LEVEL = Object.freeze({ light: 0.35, heavy: 1.0 });

export function normalizeRainIntensity(v) {
  return v === 'light' ? 'light' : 'heavy';
}
export function normalizeQualityLevel(level) {
  const l = typeof level === 'number' && isFinite(level) ? level | 0 : 1;
  return Math.max(0, Math.min(3, l));
}

/** Drawn rain count for a tier + intensity (0 on Low, always within the tier cap). */
export function rainDrawCount(tierLevel, intensity) {
  const cap = RAIN_TIERS[normalizeQualityLevel(tierLevel)].cap;
  if (cap <= 0) return 0;
  return normalizeRainIntensity(intensity) === 'light' ? Math.ceil(cap / 2) : cap;
}

/**
 * Weather selection — the rule world.js setWeather() must implement.
 * Extends city-snow.js resolveWeatherSelection with 'sunshine'.
 * Sunshine clears rain + snow targets (it is a dry bright mode).
 * Unknown requests are ignored (current state returned unchanged).
 * Returns { weather, rainTarget, snowTarget }.
 */
export function resolveWeatherSelectionExt(currentWeather, requested) {
  const cur = WEATHER_VALUES_EXT.includes(currentWeather) ? currentWeather : 'clear';
  if (!WEATHER_VALUES_EXT.includes(requested)) {
    return { weather: cur, rainTarget: cur === 'rain' ? 1 : 0, snowTarget: cur === 'snow' ? 1 : 0 };
  }
  return {
    weather: requested,
    rainTarget: requested === 'rain' ? 1 : 0,
    snowTarget: requested === 'snow' ? 1 : 0,
  };
}

/**
 * What each settings choice does (index.html applyWeatherMode).
 * 'auto' resumes the game's AUTO cycle (auto-weather ON, weather
 * cleared to 'clear' — the cycle decides from there). Every other
 * choice turns auto-weather OFF for the session. Sunshine is a manual
 * dry bright mode like Clear, with the sun boost (day-only).
 * Returns { autoWeather, weather, rainIntensity }.
 */
export function weatherModeActionExt(mode, rainIntensity) {
  const m = WEATHER_MODES_EXT.includes(mode) ? mode : 'auto';
  const ri = normalizeRainIntensity(rainIntensity);
  if (m === 'auto') return { autoWeather: true, weather: 'clear', rainIntensity: ri };
  return { autoWeather: false, weather: m, rainIntensity: ri };
}

/* ------------------------------------------------------------------ */
/* Seasons (pure) — W7 owns the setting; this module only READS it    */
/* ------------------------------------------------------------------ */

export const SEASONS = Object.freeze(['winter', 'spring', 'summer', 'autumn']);
export const DEFAULT_SEASON = 'spring'; // Spring/Autumn = current behaviour

/** Unknown / missing season input always falls back to Spring behaviour. */
export function normalizeSeason(s) {
  return SEASONS.includes(s) ? s : DEFAULT_SEASON;
}

/**
 * Snow draw factor per season, applied to the SNOW_TIERS counts.
 * Winter draws the FULL tier cap (heaviest snowfall); Spring / Summer /
 * Autumn draw 70% of the cap (today's snow, slightly lighter). Never 0,
 * never above the cap. Counts stay integers; near/far split keeps the
 * tier's own near:far ratio.
 */
export const SEASON_SNOW_FACTOR = Object.freeze({ winter: 1.0, spring: 0.7, summer: 0.7, autumn: 0.7 });

/** Day-sun multiplier per season (applied on top of the sunshine boost). */
export const SEASON_SUN_FACTOR = Object.freeze({ winter: 0.92, spring: 1.0, summer: 1.12, autumn: 1.0 });

/** Snow drawn counts { near, far, total } for a tier + season. */
export function snowDrawCounts(tierLevel, season) {
  const t = SNOW_TIERS[normalizeQualityLevel(tierLevel)];
  const f = SEASON_SNOW_FACTOR[normalizeSeason(season)];
  const total = Math.max(1, Math.round(t.total * f));
  // Keep the tier's near:far ratio (near = big flakes, far = small).
  const near = Math.max(1, Math.round(total * (t.near / t.total)));
  const far = Math.max(1, total - near);
  return { near, far, total: near + far };
}

/** Day sun multiplier for a season (1.0 outside day — summer nights are not brighter). */
export function seasonSunFactor(season, isDay) {
  if (!isDay) return 1;
  return SEASON_SUN_FACTOR[normalizeSeason(season)];
}

/* ------------------------------------------------------------------ */
/* R31 winter — light snowfall + snow floor (owner 6 Dec 01:33 PKT)    */
/* ------------------------------------------------------------------ */

/**
 * Winter snow floor (R28F W-5, now a pure rule here): in winter the
 * ground/roofs/roads stay at least lightly snow-dusted (0.4) even
 * between snowfall phases — winter reads as winter all season, not
 * only during the ~3 min snow phase. The floor applies to the COVER
 * only (snowCover.applySnow / murree / season tint), never to the
 * falling flakes: `effSnow = Math.max(snowAmount, winterSnowFloor(season))`.
 * Non-winter seasons: 0 (no floor — snow melts away completely).
 */
export const WINTER_SNOW_FLOOR = 0.4;
export function winterSnowFloor(season) {
  return normalizeSeason(season) === 'winter' ? WINTER_SNOW_FLOOR : 0;
}

/**
 * Light snowfall target for a season + AUTO phase (pure, harness-
 * provable). Winter: light snow (0.35) falls through the sun and
 * rainbow phases — snow visibly falling from the sky like rain,
 * lightly accumulating, between the heavy snow phases — and full snow
 * (1) during the snow phase. Any other season: 0 (Auto snow is
 * winter-only; manual Snow still works any season via setWeather).
 * Returns the snow target the world should drive: 0, LIGHT_SNOW_TARGET
 * (0.35) or 1. The coordinator patch (r31-winter-notes.md P-WINTER-2)
 * feeds it to snow.setSnowing / snow.setLightSnow + the world's own
 * snowTarget so flakes AND cover agree.
 */
export function winterLightSnowTarget(season, phase) {
  if (normalizeSeason(season) !== 'winter') return 0;
  if (phase === 'snow') return 1;
  if (phase === 'sun' || phase === 'rainbow') return LIGHT_SNOW_TARGET;
  return 0; // 'rain' phase — rain, not snow
}

/* ------------------------------------------------------------------ */
/* Sunshine (pure factors — applied in world.js applyTimeOfDay)        */
/* ------------------------------------------------------------------ */

export const SUNSHINE_SUN_BOOST = 1.35; // directional sun intensity x1.35 (day only)
export const SUNSHINE_HEMI_BOOST = 1.1; // hemisphere fill x1.1 (day only)
export const SUNSHINE_FOG_FACTOR = 0.7; // clearer air — multiplies the W23 fog density (day only)
export const SUNSHINE_CLOUD_FACTOR = 0.4; // mostly-clear sky (day only)
export const SUNSHINE_WARM_COLOR = 0xfff6d8; // warm noon sun tint
export const SUNSHINE_WARM_LERP = 0.35; // how far the keyframe sun colour warms

/**
 * R31 DUSK DESIGN 3 (owner-selected 6 Dec 01:36 PKT): the dusk fade.
 * Sunshine is a DAY look — a 1.35x sun, thinned fog and a mostly-clear
 * sky. Left at full strength it would wash out the sunset: at the
 * dusk keyframe the sun is 0.60 and the sky is already purple-orange,
 * so a 1.35x boost + 0.7x fog + 0.4x clouds reads as a second noon.
 * duskFade() is 0 in daylight and 1 from mid-dusk on (lamps/darkness
 * 0.25 -> 0.60 — the golden-hour band), so sunshineFactors() fades
 * every boost back to 1.0 across the dusk instead of cutting it at
 * the day/night boundary. Pure; darkness is world.getDarkness()
 * (k.lamps) — the same ramp the sky keys already use.
 */
export const DUSK_FADE_START = 0.25;
export const DUSK_FADE_END = 0.60;
export function duskFade(darkness) {
  const d = THREE.MathUtils.clamp(typeof darkness === 'number' && isFinite(darkness) ? darkness : 0, 0, 1);
  return THREE.MathUtils.smoothstep(d, DUSK_FADE_START, DUSK_FADE_END);
}

/** Sunshine boost factors for a weather value + day flag (1.0 = no boost).
 *  R31: optional 3rd arg `darkness` (world.getDarkness()) fades the
 *  boosts out across dusk via duskFade(); omitted it behaves EXACTLY
 *  as before (all 2-arg call sites are unchanged). */
export function sunshineFactors(weather, isDay, darkness) {
  const on = weather === 'sunshine' && isDay;
  if (!on) return { on: false, sun: 1, hemi: 1, fog: 1, clouds: 1 };
  const fade = typeof darkness === 'number' && isFinite(darkness) ? duskFade(darkness) : 0;
  const lerp = THREE.MathUtils.lerp;
  return {
    on,
    sun: lerp(SUNSHINE_SUN_BOOST, 1, fade),
    hemi: lerp(SUNSHINE_HEMI_BOOST, 1, fade),
    fog: lerp(SUNSHINE_FOG_FACTOR, 1, fade),
    clouds: lerp(SUNSHINE_CLOUD_FACTOR, 1, fade),
  };
}

/* ------------------------------------------------------------------ */
/* AUTO weather cycle (pure rules — world.js update() drives them)     */
/* ------------------------------------------------------------------ */

/** AUTO phases in order. Durations are game seconds [min, max].
 *  R28F rain cadence: one full loop sun+rain+rainbow(+winter snow)
 *  is the rain start-to-start interval, day AND night (the rainbow
 *  phase still runs at night as a clear interval — the bow itself
 *  never shows at night — so night rain cannot shorten the loop).
 *  Non-winter loop: 830-930 s (13.83-15.5 min, mean 880 s).
 *  Winter loop (shorter sun + snow phase): 815-945 s
 *  (13.58-15.75 min, mean 880 s). Both inside 13.5-16.5 min.
 *  The FIRST rain of a session still comes sooner (world.js seeds
 *  autoCycleTimeLeft at 240-420 s) so the player sees rain early;
 *  every rain after that follows the ~15 min cadence. */
export const AUTO_CYCLE_PHASES = Object.freeze(['sun', 'rain', 'rainbow', 'snow']);
export const AUTO_CYCLE_DURATIONS = Object.freeze({
  sun: Object.freeze([615, 675]), // 10.25-11.25 min of clear / sunshine (non-winter)
  rain: Object.freeze([135, 165]), // 2.25-2.75 min of rain
  rainbow: Object.freeze([80, 90]), // R28F D5: >= bow fade (~77 s) so snow never starts under a visible bow
  snow: Object.freeze([165, 195]), // winter-only Auto snow (see nextAutoPhase)
});
/** Winter: shorter sun phase pays for the snow phase, same ~15 min rain cadence. */
export const AUTO_CYCLE_DURATIONS_WINTER_SUN = Object.freeze([435, 495]);

/** Duration range [min, max] seconds for a phase + season. */
export function cyclePhaseDurationRange(phase, season) {
  if (phase === 'sun' && normalizeSeason(season) === 'winter') return [...AUTO_CYCLE_DURATIONS_WINTER_SUN];
  const d = AUTO_CYCLE_DURATIONS[phase];
  return d ? [...d] : [60, 120];
}

/**
 * R28F: rain start-to-start interval { min, mean, max } seconds for a
 * season in Auto — identical day and night (rainbow phase runs as a
 * clear interval at night; only the bow is suppressed). Pure — the
 * harness proves the ~15 min owner cadence.
 */
export function rainIntervalSeconds(season) {
  const s = normalizeSeason(season);
  const phases = s === 'winter' ? ['sun', 'rain', 'rainbow', 'snow'] : ['sun', 'rain', 'rainbow'];
  let min = 0, max = 0;
  for (const ph of phases) { const r = cyclePhaseDurationRange(ph, s); min += r[0]; max += r[1]; }
  return { min, mean: (min + max) / 2, max };
}

/**
 * Next AUTO phase after `current` (pure, harness-provable).
 * Order: sun -> rain -> rainbow -> snow -> sun.
 * R28F: snow phase is WINTER-ONLY in Auto (spring/summer/autumn skip
 * it — snow belongs to winter; manual Snow still works any season).
 * The rainbow phase runs day AND night (at night it is just a clear
 * interval; startRainbow() suppresses the bow) so the rain cadence
 * is the same at night. `isDay` is kept for signature compatibility.
 * DAY_END (0.22 / 0.86-ish day window — the caller passes it).
 * Unknown current phase restarts at 'sun'.
 */
export function nextAutoPhase(current, season, isDay) {
  const s = normalizeSeason(season);
  const order = ['sun', 'rain', 'rainbow', 'snow'];
  let i = order.indexOf(current);
  if (i < 0) return 'sun';
  for (let step = 0; step < order.length; step++) {
    i = (i + 1) % order.length;
    const next = order[i];
    if (next === 'snow' && s !== 'winter') continue; // R28F: Auto snow is winter-only
    return next;
  }
  return 'sun';
}

/** Weather value a cycle phase sets (rainbow phase sets 'clear' — the
 *  rainbow itself is triggered by the rain -> clear transition). */
export function cyclePhaseWeather(phase) {
  if (phase === 'sun') return 'sunshine';
  if (phase === 'rain') return 'rain';
  if (phase === 'snow') return 'snow';
  return 'clear'; // 'rainbow' phase
}

/* ------------------------------------------------------------------ */
/* Rainbow                                                             */
/* ------------------------------------------------------------------ */

/** Classic 7-colour rainbow, outer band (red) first. */
export const RAINBOW_COLORS = Object.freeze([
  0xff0000, // red
  0xff7f00, // orange
  0xffff00, // yellow
  0x00c800, // green
  0x0064ff, // blue
  0x4b0082, // indigo
  0x9400d3, // violet
]);
export const RAINBOW_RADIUS = 280; // m from the player anchor to the arc feet
export const RAINBOW_BAND_WIDTH = 4; // m per colour band (7 bands = 28 m wide)
export const RAINBOW_FADE_SECONDS = 75; // slow fade after rain ends (owner: 60-90 s)
export const RAINBOW_MAX_OPACITY = 0.55; // soft, not a neon bar
export const RAINBOW_SEGMENTS = 64;
/** R28F D4: group scale per quality tier — Low far=300 m clips the
 *  280 m bow's top (~396 m away); 0.68x puts the top at ~269 m. */
export const RAINBOW_TIER_SCALE = Object.freeze([0.68, 1, 1, 1]);

function buildRainbowBandGeometry(THREE, innerR, outerR, segments) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI; // 0..PI — half-circle over the horizon
    const c = Math.cos(a), s = Math.sin(a);
    pos.push(outerR * c, outerR * s, 0);
    pos.push(innerR * c, innerR * s, 0);
  }
  for (let i = 0; i < segments; i++) {
    const b = i * 2;
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * createRainbow(THREE, opts) — 7 concentric arc ribbons, one shared
 * group, built ONCE at world build and reused forever (never rebuilt
 * per rain / per switch). The group follows the player anchor (the
 * rainbow is "at infinity": its centre sits on the player, so the arc
 * feet stay ~280 m out in every direction the player drives).
 *
 *   const rb = createRainbow(THREE, {});
 *   group.add(rb.group);
 *   // per frame (world.js applyWeather): rb.update(dt, { x, z, sunAzimuthDeg, amount });
 *   //   amount 0..1 — world.js lerps it up fast when rain ends, then
 *   //   fades it over RAINBOW_FADE_SECONDS; 0 hides the group.
 *   // sunAzimuthDeg: world.js getSunInfo().sunAzimuthDeg — the arc
 *   //   plane faces the sun, so the bow stands OPPOSITE the sun.
 * Materials are MeshBasicMaterial, fog:false (a 280 m bow must stay
 * vivid through the fog), depthWrite:false, DoubleSide (visible from
 * either side as the player drives under it).
 */
export function createRainbow(THREE, opts = {}) {
  const group = new THREE.Group();
  group.name = 'Rainbow';
  const radius = typeof opts.radius === 'number' && opts.radius > 0 ? opts.radius : RAINBOW_RADIUS;
  const bandW = typeof opts.bandWidth === 'number' && opts.bandWidth > 0 ? opts.bandWidth : RAINBOW_BAND_WIDTH;
  const segments = typeof opts.segments === 'number' && opts.segments > 0 ? opts.segments | 0 : RAINBOW_SEGMENTS;
  const bands = [];
  for (let b = 0; b < RAINBOW_COLORS.length; b++) {
    const outerR = radius - b * bandW;
    const innerR = radius - (b + 1) * bandW;
    const geo = buildRainbowBandGeometry(THREE, innerR, outerR, segments);
    const mat = new THREE.MeshBasicMaterial({
      color: RAINBOW_COLORS[b], transparent: true, opacity: 0,
      side: THREE.DoubleSide, fog: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; // the arc is huge; never let the frustum cull it mid-frame
    group.add(mesh);
    bands.push({ mesh, geo, mat });
  }
  group.visible = false;
  let amount = 0;

  return {
    group,
    bands: bands.map((b) => b.mesh),
    /** R28F D4: shrink the bow inside the Low far plane (world.js
     *  forwards its quality tier — see r28f notes wiring W-3). */
    setQualityLevel(level) {
      const l = Math.max(0, Math.min(3, typeof level === 'number' ? level | 0 : 1));
      group.scale.setScalar(RAINBOW_TIER_SCALE[l]);
      return RAINBOW_TIER_SCALE[l];
    },
    getAmount() { return amount; },
    isVisible() { return group.visible; },
    /** Sun azimuth in degrees (world.js getSunInfo().sunAzimuthDeg).
     *  The arc plane's normal (+Z) points AT the sun, so the bow
     *  stands opposite the sun — the antisolar point. */
    setSunAzimuthDeg(azDeg) {
      const az = (typeof azDeg === 'number' && isFinite(azDeg) ? azDeg : 0) * Math.PI / 180;
      group.rotation.y = az;
      return azDeg;
    },
    /**
     * Per-frame render step. anchor = { x, z } player position.
     * amount 0..1 — world.js owns the fade timing; this only renders.
     */
    update(dt, anchor = {}) {
      const ax = typeof anchor.x === 'number' ? anchor.x : 0;
      const az = typeof anchor.z === 'number' ? anchor.z : 0;
      group.position.set(ax, 0, az);
      if (typeof anchor.sunAzimuthDeg === 'number') this.setSunAzimuthDeg(anchor.sunAzimuthDeg);
      amount = THREE.MathUtils.clamp(typeof anchor.amount === 'number' ? anchor.amount : amount, 0, 1);
      const vis = amount > 0.02;
      group.visible = vis;
      if (vis) {
        for (const b of bands) b.mat.opacity = amount * RAINBOW_MAX_OPACITY;
      } else {
        for (const b of bands) b.mat.opacity = 0;
      }
      return amount;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Season ground tint — Summer greener world, where cheap              */
/* ------------------------------------------------------------------ */

/**
 * createSeasonTint(THREE) — Summer lusher-green tint on the big green
 * ground materials only (far ground + village grass pad — the two
 * materials world.js can already reach via buildRoads; the leaf
 * materials live inside city-nature.js as locals and are NOT touched).
 * Snapshot + restore, same pattern as city-snow.js createSnowCover:
 * applySeason(season, snowAmount) lerps each registered material's
 * colour toward its season target; snowAmount > 0.02 hands the ground
 * back to the snow (white ground beats green tint, never both).
 * Winter dulls the green slightly (cold, muted grass). Spring /
 * Autumn restore the EXACT originals. While snowed it writes nothing
 * (the snow cover owns the ground); while clear it re-asserts the tint
 * every frame, because the snow cover rewrites these same materials
 * every frame too — a write-once tint would be clobbered on the next
 * frame and the ground would stay white in summer.
 * Colours are material colours (the pads/ground use canvas textures
 * whose base tint multiplies the colour — tinting the colour tints
 * the grass, it does not repaint the texture).
 */
export function createSeasonTint(THREE) {
  const entries = []; // { material, origHex, summerHex, winterHex }
  const _c = new THREE.Color();
  const _t = new THREE.Color();
  let lastKey = '';

  // Lusher green: move the original colour 45% toward a vivid leaf green.
  function summerTarget(hex) {
    _c.setHex(hex);
    _t.setHex(0x3f7a2e);
    _c.lerp(_t, 0.45);
    return _c.getHex();
  }
  // Winter (R28F D1): pale frost — move 55% toward icy white-green so
  // winter ground reads frosty/snow-dusted by itself, even before any
  // snowfall phase (full snow cover still whitens further when it snows).
  function winterTarget(hex) {
    _c.setHex(hex);
    _t.setHex(0xdfe8ee);
    _c.lerp(_t, 0.55);
    return _c.getHex();
  }

  function register(material, kind = 'ground') {
    if (!material || typeof material.color === 'undefined') return false;
    if (entries.some((e) => e.material === material)) return false;
    const origHex = material.color.getHex();
    entries.push({
      material, kind,
      origHex,
      summerHex: summerTarget(origHex),
      winterHex: winterTarget(origHex),
    });
    return true;
  }

  function applySeason(season, snowAmount = 0) {
    const s = normalizeSeason(season);
    const snowed = snowAmount > 0.02;
    if (snowed) {
      // Snow owns the ground while it lasts — write NOTHING. (The
      // snow cover rewrites these same materials every frame from its
      // own snapshot; any tint write here would erase the whitening.)
      lastKey = s + '|snow';
      return s;
    }
    // NOT snowed: re-assert the season tint EVERY frame. No early
    // return on key — the snow cover rewrites these same materials
    // every frame (applySnow always lerps from its own snapshot), so a
    // write-once tint would be clobbered on the very next frame and
    // the ground would stay white in summer (found by harness 6e).
    lastKey = s + '|clear';
    for (const e of entries) {
      const target = s === 'summer' ? e.summerHex : s === 'winter' ? e.winterHex : e.origHex;
      e.material.color.setHex(target);
    }
    return s;
  }

  return {
    register,
    applySeason,
    /** Restore every registered material to its exact original colour. */
    restore() { lastKey = ''; return applySeason(DEFAULT_SEASON, 0); },
    registeredCount() { return entries.length; },
    kinds() { return entries.map((e) => e.kind); },
    isFullyRestored() {
      return entries.every((e) => e.material.color.getHex() === e.origHex);
    },
    snapshot() {
      return entries.map((e) => ({
        kind: e.kind,
        color: '0x' + e.material.color.getHex().toString(16).padStart(6, '0'),
        origColor: '0x' + e.origHex.toString(16).padStart(6, '0'),
      }));
    },
  };
}

/* ------------------------------------------------------------------ */
/* Murree snow (W1) — STATIC WIRE (file landed 3 Dec ~10:10 PKT)       */
/* ------------------------------------------------------------------ */

/**
 * wireMurreeSnowIfPresent(ctx) — PROBE / fallback helper. W1's module
 * modules/city-murree.js EXISTS (landed 3 Dec ~10:10 PKT, 27,039 bytes)
 * and world.js now wires it STATICALLY per r14-w1-notes.md §3
 * (import + construction beside the snow block + applyWeather driving
 * + quality forwarding + cold light in applyTimeOfDay). This helper
 * remains for harnesses / future guarded re-wires: it dynamic-imports
 * './city-murree.js', checks for createMurreeSnow, and calls it with
 * the SAME ctx shape as createSnow ({ THREE, group }) plus the
 * terrainHeight the Murree flakes need to land on the slope.
 * It NEVER throws (a missing module is a normal "not yet" result, not
 * an error). The controller contract (verified from the file):
 * setSnowfall(v) / setMountainSnow(v) / update(dt, cameraPos, tier?) /
 * getColdFactor() / getCounts() / setQualityLevel(l).
 * world.js feeds it the world's already-lerped snowAmount every frame
 * and passes the player focus as the camera proxy (chase camera sits
 * ~15 m from the player — inside the proximity tolerance).
 */
export async function wireMurreeSnowIfPresent(ctx = {}) {
  try {
    const mod = await import('./city-murree.js');
    if (mod && typeof mod.createMurreeSnow === 'function') {
      const controller = mod.createMurreeSnow({
        THREE: ctx.THREE, group: ctx.group,
        terrainHeight: ctx.terrainHeight,
        mountainMesh: ctx.mountainMesh || null,
        mountainMats: ctx.mountainMats || null,
        qualityLevel: ctx.qualityLevel,
      });
      return { wired: true, reason: 'createMurreeSnow found in city-murree.js', controller: controller || null };
    }
    return { wired: false, reason: 'city-murree.js loaded but exports no createMurreeSnow', controller: null };
  } catch (e) {
    return { wired: false, reason: 'city-murree.js not present: ' + (e && e.message ? e.message : String(e)), controller: null };
  }
}
