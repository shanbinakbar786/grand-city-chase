/**
 * Grand City Chase — MOON + NIGHT SKY + SEASONS (Round 14, W7)
 * ==============================================================
 * Night + moon module (owner addition 3 Dec 2026, same priority as
 * weather) + seasons (owner order 3 Dec ~10:06 PKT, numbers delegated
 * to us — decided numbers are in SEASON_TABLE below and in
 * r14-w7-notes.md §1).
 *
 * WHAT IT OWNS (nothing else in the game is touched by this file):
 *   1. MOON — a real round moon: the W34 moon disc (procedural maria
 *      canvas, world.js) stays the disc; this module adds a higher
 *      detail 256 px cratered disc texture (moonDiscTexture) the
 *      coordinator can swap in, and — the actual fix — a SMOOTH
 *      sun/moon CROSSFADE. Today world.js swaps the discs with a hard
 *      `isDay ? 1 : 0` ternary, so the sun/moon POP at t=0.25/0.85.
 *      crossfade(nightLevel) drives both opacities off the same smooth
 *      lamps ramp, so the swap takes the whole ~2.5 min dusk/dawn.
 *      R31 DUSK 3: the DISCS now swap on discCrossfade() (0.70..1.00)
 *      so the low sun stays visible at dusk while the moon rises;
 *      crossfade() (0.15..0.85) stays the LIGHT-intensity blend.
 *   2. MOONLIGHT — pure helpers the world.js patch applies to the
 *      existing single sunMoon light (that light IS the moon at night;
 *      no second shadow light — a second shadow map would double the
 *      shadow cost): moonlightFor(nightLevel, season) gives colour +
 *      intensity as a smooth function of night level, and
 *      MOON_SHADOW_TIERS scales the shadow-map refresh per quality
 *      tier (Low = shadows off at night, Medium = every 2nd frame).
 *   3. STARS — a real 3D star field (THREE.Points on a player-anchored
 *      dome, seeded so the sky is identical every load). The 46 stars
 *      in the hd-lighting night env canvas are reflections only — they
 *      never appear in the sky itself (scene.background is a colour).
 *      Counts are capped per tier; buffer is allocated once at Ultra
 *      size and tiers only move setDrawRange (same pattern as snow).
 *   4. NIGHT BEAUTY — moonlit wet streets + moon reflection on water:
 *      wetSheenFor(nightLevel, wetness) is the ONE roughness/metalness
 *      formula the world.js patch folds into the existing applyWeather
 *      wet lerp (this module never writes road materials itself —
 *      world.js applyWeather already writes them every frame, so a
 *      second writer would fight it); registerWaterMaterial(mat)
 *      snapshots river/sea water mats and lerps them glossier at night
 *      (specular streak from the moonlight); a long additive glint
 *      plane lies on the sea under the moon azimuth.
 *   5. SEASONS — Winter / Spring / Summer / Autumn. seasonCycle()
 *      is the pure table (day/night minutes, cycle seconds, day
 *      bounds); seasonSkyKeys() re-times the world.js SKY_KEYS rows
 *      to the season's day bounds (spring reproduces today's table
 *      EXACTLY — the harness proves it); seasonLight() is the
 *      lighting side (Winter colder/bluer + dimmer, Summer brighter
 *      + warmer). The weather side (heavier snowfall in Winter) is
 *      W2's: getSnowBoost() exposes it (Winter 1.6x, else 1.0).
 *
 * WHAT THIS MODULE NEVER TOUCHES (coordinator / world.js owns those):
 *   - scene.fog, the sunMoon/hemi/fill lights themselves, SKY_KEYS,
 *     the day/night mode lock, phaseFlip, rain/snow targets, missions.
 *   - city-snow.js / city-weather.js internals (read-only: if W2's
 *     wetness hook exists it is passed in as opts.getWetness; if it
 *     does not exist the module uses its own setWetness()/dew value).
 *
 * Integration is PATCH SPECS ONLY (r14-w7-notes.md §5) — this file is
 * never edited into world.js by this worker (W2 owns world.js now).
 * The module is fully usable standalone (viewer + harness) without
 * world.js: with no external sprites passed it builds its own moon
 * disc + halo.
 *
 * Real-world rules: the moon is a disc with maria + craters, not a
 * dot; stars are many small points of varying brightness, not uniform
 * noise; moonlight is cool blue-white and casts real shadows; wet
 * asphalt mirrors lamps + moon; the moon's reflection on water is a
 * long broken streak along the moon's azimuth, not a round spot.
 * No downloaded assets: every texture is a procedural canvas (zero
 * download, zero size cost, no licence to record — see notes §8).
 *
 * @module city-moon
 */
import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Seasons — decided numbers (owner delegated the exact numbers)       */
/* ------------------------------------------------------------------ */

/** Season ids, in calendar order. */
export const SEASONS = Object.freeze(['winter', 'spring', 'summer', 'autumn']);

/**
 * Day / night lengths in minutes. R28F (owner 5 Dec 21:15 PKT): the
 * DAY lasts about 10-15 min in every season before it changes —
 * Winter day 10 (short winter day), Spring/Autumn/Summer day 15
 * (Summer was 20, now capped at the owner's 15). Nights: Winter 15,
 * Spring/Autumn 10, Summer 8. Dusk/dawn are the keyframe lerps in
 * seasonSkyKeys() below: lamps ramp 0.10 -> 1.0 over ~3.3-4.5 min
 * (season-dependent), inside the owner's ~5 min gradual window.
 */
export const SEASON_TABLE = Object.freeze({
  winter: Object.freeze({ dayMinutes: 10, nightMinutes: 15 }),
  spring: Object.freeze({ dayMinutes: 15, nightMinutes: 10 }),
  summer: Object.freeze({ dayMinutes: 15, nightMinutes: 8 }), // R28F: was 20 — owner cap is a 10-15 min day
  autumn: Object.freeze({ dayMinutes: 15, nightMinutes: 10 }),
});

/** The R13 cycle: sunrise sits at t=0.25 in every season (boot 10:30
 *  = t 0.4375 stays a morning in every season); DAY_END moves with
 *  the season's day fraction. */
export const SEASON_DAY_START = 0.25;

export function normalizeSeason(s) {
  return SEASONS.includes(s) ? s : 'spring';
}

/**
 * R28F auto-season rotation (owner 5 Dec 21:15 PKT: summer AND winter
 * must actually OCCUR, not only exist in a settings menu). Pure rule:
 * in Auto mode the season advances one step at each dawn (one full
 * day/night cycle per season), winter -> spring -> summer -> autumn.
 * A manual settings pick locks that season until Auto is re-picked.
 * The advance itself is wired in world.js/index.html (coordinator —
 * exact patch in r28f-weather-moon-notes.md); this module only owns
 * the order so the rule is harness-provable without the game.
 */
export const SEASON_CYCLES_PER_SEASON = 1; // one full day/night cycle per season in Auto
export function nextSeason(s) {
  const i = SEASONS.indexOf(normalizeSeason(s));
  return SEASONS[(i + 1) % SEASONS.length];
}
/** Season after `cycles` dawns in Auto mode (cycles may be 0). */
export function seasonAfterCycles(s, cycles) {
  const n = Math.max(0, Math.floor(typeof cycles === 'number' && isFinite(cycles) ? cycles : 0));
  return SEASONS[(SEASONS.indexOf(normalizeSeason(s)) + n) % SEASONS.length];
}

/** The disc is a full moon every night (cratered maria texture). */
export const MOON_PHASE = 'full';

/**
 * R28F D4 (checker): Low tier camera far = 300 m, but world.js puts
 * the sun/moon discs at 380 m — both clipped away on Low (the weak
 * phone tier). moon.update() runs AFTER world applyTimeOfDay(), so
 * the module pulls the external discs in to DISC_DISTANCE[0]=240 m
 * on Low and scales them by the same factor (angular size unchanged,
 * no world.js edit needed). Medium+ far >= 500 m keeps 380 m.
 */
export const DISC_DISTANCE = Object.freeze([240, 380, 380, 380]);
export const DISC_BASE_DISTANCE = 380;

/**
 * Pure season -> cycle facts. dayEnd = dayStart + dayFraction, so the
 * daylight window is [dayStart, dayEnd] of the cycle.
 *   winter: day 10 min (0.40) / night 15 min — total 25 min / 1500 s
 *   spring: day 15 min (0.60) / night 10 min — total 25 min / 1500 s
 *   summer: day 15 min (0.6522) / night 8 min — total 23 min / 1380 s
 *   autumn: day 15 min (0.60) / night 10 min — total 25 min / 1500 s
 */
export function seasonCycle(season) {
  const s = normalizeSeason(season);
  const { dayMinutes, nightMinutes } = SEASON_TABLE[s];
  const totalMinutes = dayMinutes + nightMinutes;
  const dayFraction = dayMinutes / totalMinutes;
  return Object.freeze({
    season: s,
    dayMinutes,
    nightMinutes,
    totalMinutes,
    totalSeconds: totalMinutes * 60,
    dayFraction,
    dayStart: SEASON_DAY_START,
    dayEnd: SEASON_DAY_START + dayFraction,
  });
}

/**
 * The world.js SKY_KEYS rows, re-timed to a season's day bounds.
 * Row times are FUNCTIONS of (dayStart, dayEnd) chosen so that
 * spring reproduces today's table EXACTLY (the harness proves it
 * row by row against the live world.js source):
 *   night rows at 0.00 / 0.20 (deep night — season-independent)
 *   dawn    dayStart - 0.01   (spring 0.24)
 *   morning dayStart + 0.05   (spring 0.30)
 *   noon    dayStart + (5/12)·dayFrac (spring 0.50)
 *   aftern. dayStart + 0.75·dayFrac   (spring 0.70)
 *   golden  dayEnd - 0.07     (spring 0.78)
 *   dusk    dayEnd - 0.02     (spring 0.83)
 *   night   dayEnd + 0.03     (spring 0.88)
 *   night   1.00
 * Colours / intensities are the current R13 values, untouched.
 * Dusk span (golden -> night row) is 0.10 of the cycle in every
 * season: winter 150 s, spring 150 s, summer 138 s, autumn 150 s —
 * the owner's ~2–3 min sunset, in every season. Dawn is the mirror
 * (night row 0.20 -> morning): also ~2–3 min.
 */
const _KEY_COLOURS = [
  // [sky, sun, sunI, hemi, lamps, windows] — current R13 SKY_KEYS values
  [0x182642, 0x9fb4ff, 0.85, 0.70, 1.0, 1.60], // 0.00 night
  [0x1a2742, 0x9fb4ff, 0.85, 0.70, 1.0, 1.60], // 0.20 night
  [0x2a1a3a, 0xff9a5c, 0.50, 0.40, 0.7, 0.80], // dawn
  [0x7fb2e5, 0xffd9a0, 1.60, 0.70, 0.15, 0.25], // morning
  [0x7ec3f2, 0xfff2d0, 2.30, 0.72, 0.0, 0.10], // noon
  [0xa8c8e8, 0xffe0a0, 1.80, 0.72, 0.10, 0.20], // afternoon
  [0xff9a3c, 0xff7a28, 1.10, 0.48, 0.45, 0.45], // golden hour
  [0x3a1e4a, 0xff5a38, 0.60, 0.40, 0.85, 0.80], // dusk
  [0x182238, 0x9fb4ff, 0.85, 0.70, 1.0, 1.60], // night
  [0x182642, 0x9fb4ff, 0.85, 0.70, 1.0, 1.60], // 1.00 night
];
export function seasonSkyKeys(season) {
  const c = seasonCycle(season);
  const ds = c.dayStart, de = c.dayEnd, df = c.dayFraction;
  const times = [0.00, 0.20, ds - 0.01, ds + 0.05, ds + (5 / 12) * df, ds + 0.75 * df, de - 0.07, de - 0.02, de + 0.03, 1.00];
  return times.map((t, i) => ({
    t: +t.toFixed(4),
    sky: _KEY_COLOURS[i][0], sun: _KEY_COLOURS[i][1],
    sunI: _KEY_COLOURS[i][2], hemi: _KEY_COLOURS[i][3],
    lamps: _KEY_COLOURS[i][4], windows: _KEY_COLOURS[i][5],
  }));
}

/**
 * Season LIGHTING (this worker's part of the season look).
 * Winter: colder/bluer light, dimmer sun (low winter sun) — the
 * world reads cold. Summer: brighter, warmer sun — the world reads
 * hot and green (the green itself is foliage/terrain, not lighting).
 * Spring / Autumn: neutral (today's look, unchanged).
 * snowBoost is for W2 / the weather controller: Winter snowfall is
 * 1.6x heavier; every other season is the normal rate.
 */
export const SEASON_LIGHT = Object.freeze({
  winter: Object.freeze({ sunIntensityScale: 0.85, hemiScale: 0.90, sunTint: 0xcfdcff, skyTint: 0xdfe8f5, snowBoost: 1.6, label: 'cold blue winter light' }),
  spring: Object.freeze({ sunIntensityScale: 1.00, hemiScale: 1.00, sunTint: 0xffffff, skyTint: 0xffffff, snowBoost: 1.0, label: 'neutral spring light' }),
  summer: Object.freeze({ sunIntensityScale: 1.15, hemiScale: 1.05, sunTint: 0xfff0c8, skyTint: 0xffffff, snowBoost: 1.0, label: 'bright warm summer light' }),
  autumn: Object.freeze({ sunIntensityScale: 1.00, hemiScale: 1.00, sunTint: 0xffffff, skyTint: 0xffffff, snowBoost: 1.0, label: 'neutral autumn light' }),
});
export function seasonLight(season) {
  return SEASON_LIGHT[normalizeSeason(season)];
}

/* ------------------------------------------------------------------ */
/* Crossfade + moonlight + wet sheen (pure — harness-provable)         */
/* ------------------------------------------------------------------ */

function smoothstep(a, b, x) {
  const f = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
}

/**
 * Sun/moon disc crossfade from the night level (lamps 0..1 — the
 * same smooth ramp world.js already drives). The swap happens across
 * the lamps band 0.15..0.85, i.e. across the whole dusk/dawn, never
 * at a single t: sun + moon == 1 always, both monotonic, endpoints
 * (1, 0) at full day and (0, 1) at full night. This REPLACES the
 * world.js `isDay ? 1 : 0` ternary (the pop) — see patch spec P-M2.
 * This is the LIGHT-intensity blend (world.js sunMoon.intensity) —
 * it is NOT the disc blend: the W26 light-pop fix depends on this
 * shape, so it stays exactly as it is.
 */
export function crossfade(nightLevel) {
  const n = THREE.MathUtils.clamp(typeof nightLevel === 'number' ? nightLevel : 0, 0, 1);
  const moon = smoothstep(0.15, 0.85, n);
  return { sun: 1 - moon, moon };
}

/**
 * R31 DUSK DESIGN 3 (owner-selected 6 Dec 01:36 PKT — park at dusk
 * with warm lamp posts): the DISC blend — what the eye sees in the
 * sky. The light blend above fades the sun out by lamps 0.85, but
 * Design 3 shows the sun STILL VISIBLE low on the horizon at dusk
 * while the moon is already rising beside it. So the discs swap on
 * a LATER, SHORTER band, 0.70..1.00:
 *   lamps 0.45 (golden hour): sun 1.00, moon 0.00 — sun still full
 *   lamps 0.77 (t=0.82):      sun 0.70, moon 0.30 — moon rising
 *   lamps 0.85 (dusk keyframe): sun 0.50, moon 0.50 — both visible
 *   lamps 1.00 (night):       sun 0.00, moon 1.00 — moon only
 * Endpoints are identical to crossfade() (noon and midnight look
 * unchanged); only the dusk/dawn overlap changes. Dawn is the
 * mirror: the sun is half up while the moon is half down.
 * moon.update() + getMoonInfo() use THIS for disc opacities;
 * world.js keeps crossfade() for the sunMoon light intensity.
 */
export function discCrossfade(nightLevel) {
  const n = THREE.MathUtils.clamp(typeof nightLevel === 'number' ? nightLevel : 0, 0, 1);
  const moon = smoothstep(0.70, 1.00, n);
  return { sun: 1 - moon, moon };
}

/** Night keyframe moon colour (world.js SKY_KEYS night rows). */
export const MOONLIGHT_COLOR = 0x9fb4ff;
/** Night keyframe moon intensity (world.js SKY_KEYS night rows). */
export const MOONLIGHT_INTENSITY = 0.85;

/**
 * Moonlight for the existing sunMoon directional light at night:
 * intensity ramps 0 -> 0.85 (× season scale) across the dusk band
 * and holds at full moonlight through the night; colour is the cool
 * blue-white of the night keyframes. Applied ONLY at night by the
 * patch (day keeps the keyframe sunI); monotonic in nightLevel, so
 * the light can never jump.
 */
export function moonlightFor(nightLevel, season = 'spring') {
  const n = THREE.MathUtils.clamp(typeof nightLevel === 'number' ? nightLevel : 0, 0, 1);
  const scale = seasonLight(season).sunIntensityScale;
  return {
    color: MOONLIGHT_COLOR,
    intensity: MOONLIGHT_INTENSITY * smoothstep(0.10, 0.90, n) * scale,
  };
}

/**
 * Moonlit wet-street sheen — the ONE roughness/metalness formula,
 * identical to the existing world.js applyWeather lerp (dry day
 * 0.9/0.05 -> dry night 0.14/0.45 -> wet 0.08/0.55), exposed so the
 * patch folds it into that lerp instead of this module writing the
 * road materials a second time. wetness: 0 dry .. 1 pouring rain
 * (world.js rainAmount; the module's own dew default is nightLevel
 * x 0.35 when no wetness hook is wired — see setWetness).
 * At night + dry the asphalt is already sheeny (0.14) so lamps and
 * the moon streak on it; rain pushes it to mirror-wet (0.08).
 */
export function wetSheenFor(nightLevel, wetness) {
  const n = THREE.MathUtils.clamp(typeof nightLevel === 'number' ? nightLevel : 0, 0, 1);
  const w = THREE.MathUtils.clamp(typeof wetness === 'number' ? wetness : 0, 0, 1);
  const lerp = THREE.MathUtils.lerp;
  return {
    roughness: lerp(lerp(0.9, 0.14, n), 0.08, w),
    metalness: lerp(lerp(0.05, 0.45, n), 0.55, w),
  };
}

/* ------------------------------------------------------------------ */
/* Quality tiers                                                       */
/* ------------------------------------------------------------------ */

/** Star counts per quality tier (index.html qualityLevel 0..3).
 *  Buffer is allocated once at Ultra size; tiers only move
 *  setDrawRange, so switching tier never reallocates (same pattern
 *  as snow SNOW_TIERS). Even Low keeps 150 stars — the owner ordered
 *  stars, and 150 points is one draw call. */
export const STAR_TIERS = Object.freeze([
  Object.freeze({ level: 0, name: 'low', total: 150 }),
  Object.freeze({ level: 1, name: 'medium', total: 350 }),
  Object.freeze({ level: 2, name: 'high', total: 600 }),
  Object.freeze({ level: 3, name: 'ultra', total: 900 }),
]);
export const STAR_MAX = 900;

/**
 * Moonlight shadow scaling per tier. The sunMoon shadow map is the
 * expensive part of moonlight (a full shadow re-render every frame).
 * Low: shadows OFF at night (blob shadows stay — the world already
 * does this for the sun via setShadowsEnabled). Medium: the shadow
 * map refreshes every 2nd frame (half the cost, no visible judder —
 * the moon barely moves in 2 frames). High/Ultra: every frame.
 * The patch implements the skip via light.shadow.autoUpdate +
 * needsUpdate in world.js update() (P-M4) — this table is the rule.
 */
export const MOON_SHADOW_TIERS = Object.freeze([
  Object.freeze({ level: 0, name: 'low', shadows: false, shadowEvery: 0 }),
  Object.freeze({ level: 1, name: 'medium', shadows: true, shadowEvery: 2 }),
  Object.freeze({ level: 2, name: 'high', shadows: true, shadowEvery: 2 }), // R15 W2 (F3): High refreshes every 2nd frame like Medium — the sun/moon barely move in 2 frames; halves the shadow-pass cost at High
  Object.freeze({ level: 3, name: 'ultra', shadows: true, shadowEvery: 1 }),
]);

/** Pure helper for the frame-skip: true when this frame refreshes
 *  the moonlight shadow map. */
export function shadowUpdateThisFrame(frameCount, qualityTier) {
  const t = MOON_SHADOW_TIERS[Math.max(0, Math.min(3, qualityTier | 0))];
  if (!t.shadows || t.shadowEvery < 1) return false;
  return (frameCount % t.shadowEvery) === 0;
}

/* ------------------------------------------------------------------ */
/* Canvas painters (stub-safe: only the 2D calls the harness DOM stub */
/* provides — fillRect / arc / gradients / save / translate / rotate) */
/* ------------------------------------------------------------------ */

function getDoc(opts) {
  const doc = (opts && opts.document) || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') {
    throw new Error('city-moon: no document available for canvas textures');
  }
  return doc;
}

/**
 * Detailed cratered moon disc, 256x256. The W34 disc (128 px, 5
 * maria blotches) is the live one; this is the upgrade the patch
 * swaps in: a brighter limb-darkened core, 9 maria blotches and 14
 * small craters with a darker floor + a light rim arc, so the disc
 * reads as the real moon up close instead of a white ball. Seeded
 * positions (fixed, not random per load).
 */
export function moonDiscTexture(opts = {}) {
  const doc = getDoc(opts);
  const c = doc.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const cx = 128, cy = 128;
  // Limb-darkened core: bright centre, soft falloff to the edge.
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, 128);
  grad.addColorStop(0, 'rgba(242,245,255,1)');
  grad.addColorStop(0.42, 'rgba(232,237,255,1)');
  grad.addColorStop(0.46, 'rgba(214,224,248,0.98)');
  grad.addColorStop(0.49, 'rgba(196,208,238,0.9)');
  grad.addColorStop(0.62, 'rgba(170,185,225,0.22)');
  grad.addColorStop(1, 'rgba(160,180,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  // Maria — large dark plains (the face of the moon).
  g.fillStyle = 'rgba(148,163,198,0.38)';
  for (const [mx, my, mr] of [
    [96, 104, 18], [152, 140, 22], [140, 88, 12], [104, 160, 14],
    [168, 112, 10], [88, 132, 9], [160, 168, 8], [120, 72, 7], [128, 128, 16],
  ]) {
    g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  }
  // Craters — dark floor + a light rim arc on the sunlit side, so
  // each crater reads as a bowl, not a flat spot.
  for (const [px, py, pr] of [
    [110, 96, 5], [150, 120, 6], [96, 140, 4], [170, 150, 5],
    [130, 170, 4], [84, 110, 3], [146, 84, 4], [116, 150, 3],
    [162, 96, 3], [104, 82, 4], [138, 142, 5], [122, 112, 3],
    [156, 132, 4], [90, 158, 3],
  ]) {
    g.fillStyle = 'rgba(120,134,170,0.45)';
    g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(240,244,255,0.5)';
    g.lineWidth = 1.2;
    g.beginPath(); g.arc(px, py, pr, Math.PI * 0.9, Math.PI * 1.7); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One soft round star dot on a transparent 32x32 canvas. */
export function starTexture(opts = {}) {
  const doc = getDoc(opts);
  const c = doc.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Moon glint on water: a long soft streak, bright in the middle,
 * fading to nothing at both ends and at both long edges — the way a
 * real moon reflection breaks on rippled water. 128x256, used on a
 * 10 m x 140 m additive plane lying on the sea.
 */
export function glintTexture(opts = {}) {
  const doc = getDoc(opts);
  const c = doc.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  // Along the length: transparent -> bright centre -> transparent.
  const along = g.createLinearGradient(0, 0, 0, 256);
  along.addColorStop(0, 'rgba(190,205,255,0)');
  along.addColorStop(0.35, 'rgba(190,205,255,0.55)');
  along.addColorStop(0.5, 'rgba(220,230,255,0.9)');
  along.addColorStop(0.65, 'rgba(190,205,255,0.55)');
  along.addColorStop(1, 'rgba(190,205,255,0)');
  g.fillStyle = along;
  g.fillRect(0, 0, 128, 256);
  // Across the width: fade the long edges out (destination-in mask).
  g.globalCompositeOperation = 'destination-in';
  const across = g.createLinearGradient(0, 0, 128, 0);
  across.addColorStop(0, 'rgba(0,0,0,0)');
  across.addColorStop(0.3, 'rgba(0,0,0,1)');
  across.addColorStop(0.7, 'rgba(0,0,0,1)');
  across.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, 128, 256);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ */
/* Star field                                                          */
/* ------------------------------------------------------------------ */

// Seeded RNG (mulberry32-style LCG) — the sky is identical every
// load, and the harness can reproduce the positions exactly.
function seededRnd(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Star dome radius (m) — well outside the 430 m map. The dome is
 *  scaled per tier so it always fits inside the camera far plane
 *  (Low 300 m, Medium 500 m, High/Ultra 1200 m — cameraFarForLevel):
 *  Low 0.40 (280 m), Medium 0.65 (455 m), High/Ultra 1.0 (700 m).
 *  PointsMaterial sizeAttenuation is false, so the stars stay the
 *  same 2.4 px at every dome scale. */
export const STAR_DOME_RADIUS = 700;
export const STAR_DOME_SCALE = Object.freeze([0.40, 0.65, 1.0, 1.0]);

function buildStarField(THREE, opts) {
  const rnd = seededRnd(20261203); // fixed seed — stable sky
  const pos = new Float32Array(STAR_MAX * 3);
  const col = new Float32Array(STAR_MAX * 3);
  const R = STAR_DOME_RADIUS;
  for (let i = 0; i < STAR_MAX; i++) {
    // Upper dome only, elevation 8°..85° (nothing below the horizon,
    // nothing piled at the zenith). Brighter stars are rarer.
    const az = rnd() * Math.PI * 2;
    const el = (8 + rnd() * 77) * Math.PI / 180;
    const ce = Math.cos(el);
    pos[i * 3] = R * ce * Math.cos(az);
    pos[i * 3 + 1] = R * Math.sin(el);
    pos[i * 3 + 2] = R * ce * Math.sin(az);
    const b = 0.45 + rnd() * 0.55; // per-star brightness 0.45..1.0
    // A few stars are faintly blue / warm (real sky, not uniform white).
    const tint = rnd();
    const r = tint < 0.12 ? b * 0.82 : b;
    const gg = tint < 0.12 ? b * 0.88 : b;
    const bb = tint > 0.88 ? b * 0.85 : b;
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = bb;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 2.4, sizeAttenuation: false, map: starTexture(opts),
    vertexColors: true, transparent: true, opacity: 0,
    depthWrite: false, fog: false,
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  points.frustumCulled = false; // the dome moves with the player
  return { points, geo, mat };
}

/* ------------------------------------------------------------------ */
/* createMoon                                                          */
/* ------------------------------------------------------------------ */

/**
 * createMoon(opts)
 *   opts.THREE        (default globalThis.THREE)
 *   opts.group        THREE.Group the stars + glint are added to
 *                     (default a new Group — the game passes the
 *                     world group via the patch spec)
 *   opts.qualityLevel 0..3 (default 1)
 *   opts.season       'winter' | 'spring' | 'summer' | 'autumn'
 *                     (default 'spring' — today's cycle)
 *   opts.sunDisc / opts.sunSprite / opts.moonDisc / opts.moonSprite
 *                     world.js sprites the crossfade drives (patch
 *                     spec P-M2). If omitted, the module builds its
 *                     OWN moon disc + halo and drives those instead
 *                     (standalone viewer / harness mode).
 *   opts.getFocus     () => ({ x, z }) player anchor for the star
 *                     dome + glint (default () => ({ x: 0, z: 0 }))
 *   opts.getWetness   () => 0..1 — W2's rain/wetness hook, if it
 *                     exists (guarded: if absent, setWetness() /
 *                     the night-dew default is used instead).
 *   opts.document     DOM document for canvas textures (harness).
 *
 * Per frame the game calls moon.update(dt, timeOfDay, qualityTier)
 * and moon.setNightLevel(world.getDarkness()) — setNightLevel is the
 * target, update slews toward it at most 1/45 per second, so even a
 * sudden setNightLevel(1) takes ~45 s of game time to arrive: the
 * moon can never pop in. The normal lamps ramp is slower than that
 * (~150 s), so the slew never lags the real dusk.
 */
export function createMoon(opts = {}) {
  const THREE = opts.THREE || globalThis.THREE;
  if (!THREE) throw new Error('city-moon: createMoon needs opts.THREE');
  const group = opts.group || new THREE.Group();
  const getFocus = typeof opts.getFocus === 'function' ? opts.getFocus : () => ({ x: 0, z: 0 });
  const getWetness = typeof opts.getWetness === 'function' ? opts.getWetness : null;

  let season = normalizeSeason(opts.season);
  let qualityLevel = Math.max(0, Math.min(3, typeof opts.qualityLevel === 'number' ? opts.qualityLevel | 0 : 1));
  let nightTarget = 0; // setNightLevel() target 0..1
  let nightLevel = 0; // slewed 0..1 (the value everything reads)
  let wetness = 0; // setWetness() value (used when no getWetness hook)
  let elapsed = 0;
  let frameCount = 0;
  let lastTimeOfDay = 0; // R28F: for getMoonInfo() position reporting

  // --- Stars (own dome; the game passes the world group) ---
  const stars = buildStarField(THREE, opts);
  group.add(stars.points);
  function applyStarTier(level) {
    const t = STAR_TIERS[Math.max(0, Math.min(3, level | 0))];
    stars.geo.setDrawRange(0, t.total);
    // Shrink the dome on Low/Medium so the stars stay inside the
    // camera far plane (300 m / 500 m — cameraFarForLevel).
    stars.points.scale.setScalar(STAR_DOME_SCALE[Math.max(0, Math.min(3, level | 0))]);
    return t.total;
  }
  applyStarTier(qualityLevel);

  // --- Moon glint on the sea (additive streak plane) ---
  const glintGeo = new THREE.PlaneGeometry(10, 140);
  const glintMat = new THREE.MeshBasicMaterial({
    map: glintTexture(opts), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    side: THREE.DoubleSide,
  });
  const glint = new THREE.Mesh(glintGeo, glintMat);
  glint.rotation.x = -Math.PI / 2;
  glint.position.set(0, 0.09, 195); // sea band (z 135..240), 3 cm above the sea plane
  glint.visible = false;
  group.add(glint);

  // --- Own moon disc + halo (only when the game did NOT pass its
  //     sprites — standalone viewer / harness mode). In the game the
  //     W34 moonDisc/moonSprite are driven instead (patch P-M2). ---
  const extSunDisc = opts.sunDisc || null;
  const extSunSprite = opts.sunSprite || null;
  const extMoonDisc = opts.moonDisc || null;
  const extMoonSprite = opts.moonSprite || null;
  // R28F D4: base sprite scales, so Low can shrink with distance.
  const extDiscs = [extSunDisc, extSunSprite, extMoonDisc, extMoonSprite]
    .filter(Boolean)
    .map((sp) => ({ sp, sx: sp.scale.x, sy: sp.scale.y }));
  let ownMoonDisc = null, ownMoonHalo = null;
  if (!extMoonDisc) {
    ownMoonDisc = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonDiscTexture(opts), transparent: true, opacity: 0,
      depthWrite: false, fog: false, toneMapped: false,
    }));
    ownMoonDisc.scale.set(30, 30, 1); // same 4.5° as the W34 disc @ 380 m
    group.add(ownMoonDisc);
  }
  if (!extMoonSprite) {
    ownMoonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: (() => {
        const doc = getDoc(opts);
        const c = doc.createElement('canvas');
        c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(235,240,255,0.9)');
        grad.addColorStop(0.5, 'rgba(160,180,255,0.35)');
        grad.addColorStop(1, 'rgba(160,180,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      })(),
      transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    ownMoonHalo.scale.set(90, 90, 1);
    group.add(ownMoonHalo);
  }

  // --- Water material registry (river + sea mats, snapshot+restore
  //     exactly like city-snow.js createSnowCover) ---
  const waterEntries = []; // { material, orig: { roughness, metalness } }
  function registerWaterMaterial(material) {
    if (!material || typeof material.roughness !== 'number') return false;
    if (waterEntries.some((e) => e.material === material)) return false;
    waterEntries.push({
      material,
      orig: {
        roughness: material.roughness,
        metalness: typeof material.metalness === 'number' ? material.metalness : 0.35,
      },
    });
    return true;
  }
  function applyWaterNight(level) {
    for (const e of waterEntries) {
      const m = e.material;
      if (level <= 0.001) {
        // Exact restore — no drift from repeated lerps.
        m.roughness = e.orig.roughness;
        if (typeof m.metalness === 'number') m.metalness = e.orig.metalness;
        continue;
      }
      // Glossier at night: the moonlight gets a specular streak on
      // the river/sea (roughness 0.15 -> 0.06, metalness 0.35 -> 0.70).
      m.roughness = THREE.MathUtils.lerp(e.orig.roughness, 0.06, level * 0.9);
      if (typeof m.metalness === 'number') m.metalness = THREE.MathUtils.lerp(e.orig.metalness, 0.70, level * 0.9);
    }
  }

  // Moon azimuth from timeOfDay — the SAME arc math as world.js
  // applyTimeOfDay (DAY_START/DAY_END come from the season): the
  // glint tracks the real moon, so the streak always points at it.
  function moonAzimuth(timeOfDay) {
    const c = seasonCycle(season);
    const isDay = timeOfDay >= c.dayStart && timeOfDay <= c.dayEnd;
    const dayF = isDay
      ? (timeOfDay - c.dayStart) / (c.dayEnd - c.dayStart)
      : (timeOfDay < c.dayStart
        ? (timeOfDay + 1 - c.dayEnd) / (1 - (c.dayEnd - c.dayStart))
        : (timeOfDay - c.dayEnd) / (1 - (c.dayEnd - c.dayStart)));
    const angle = dayF * Math.PI;
    return Math.atan2(Math.cos(angle) * 120, 60); // atan2(x, z) like world.js
  }

  // Focus-anchored disc direction (same compressed arc as W34 P2:
  // 3.5° + 6°·sin(dayF·π)) — used for the standalone moon disc.
  function discDirection(timeOfDay) {
    const c = seasonCycle(season);
    const isDay = timeOfDay >= c.dayStart && timeOfDay <= c.dayEnd;
    const dayF = isDay
      ? (timeOfDay - c.dayStart) / (c.dayEnd - c.dayStart)
      : (timeOfDay < c.dayStart
        ? (timeOfDay + 1 - c.dayEnd) / (1 - (c.dayEnd - c.dayStart))
        : (timeOfDay - c.dayEnd) / (1 - (c.dayEnd - c.dayStart)));
    const discElev = (3.5 + 6 * Math.sin(dayF * Math.PI)) * Math.PI / 180;
    const az = moonAzimuth(timeOfDay);
    return new THREE.Vector3(
      Math.sin(az) * Math.cos(discElev), Math.sin(discElev), Math.cos(az) * Math.cos(discElev));
  }

  return {
    group,
    starsPoints: stars.points,
    glint,
    ownMoonDisc,
    ownMoonHalo,

    /** Night-level target 0..1 (the game passes world.getDarkness()
     *  every frame). The visible level slews toward it in update(). */
    setNightLevel(n) {
      nightTarget = THREE.MathUtils.clamp(typeof n === 'number' && isFinite(n) ? n : 0, 0, 1);
      return nightTarget;
    },
    getNightLevel() { return nightLevel; },
    getNightTarget() { return nightTarget; },
    /** Snap the visible level to a value at once (menu time jumps:
     *  setTimeOfDay to midnight must show the moon NOW, not after a
     *  45 s slew — the running cycle never uses this, only jumps). */
    snapNightLevel(n) {
      nightLevel = nightTarget = THREE.MathUtils.clamp(typeof n === 'number' && isFinite(n) ? n : 0, 0, 1);
      return nightLevel;
    },

    /** Season: 'winter' | 'spring' | 'summer' | 'autumn'. Unknown
     *  values fall back to 'spring' (never throws, never breaks). */
    setSeason(s) { season = normalizeSeason(s); return season; },
    getSeason() { return season; },
    /** Day / night lengths in minutes (W2 + weather read these). */
    getDayLength() { return seasonCycle(season).dayMinutes; },
    getNightLength() { return seasonCycle(season).nightMinutes; },
    getCycle() { return seasonCycle(season); },
    /** Snowfall multiplier for W2 (Winter 1.6x, else 1.0). */
    getSnowBoost() { return seasonLight(season).snowBoost; },
    getSeasonLight() { return seasonLight(season); },

    /** Wetness 0..1 (world.js rainAmount). If a getWetness hook was
     *  passed in opts (W2's hook), it wins; this value is the
     *  fallback. When neither exists the module uses night dew
     *  (nightLevel x 0.35) inside getWetSheen(). */
    setWetness(w) {
      wetness = THREE.MathUtils.clamp(typeof w === 'number' && isFinite(w) ? w : 0, 0, 1);
      return wetness;
    },
    getWetness() { return getWetness ? getWetness() : wetness; },
    /** Current wet-sheen values (the patch folds these into the
     *  world.js applyWeather road lerp — see notes P-M3). */
    getWetSheen() {
      const w = getWetness ? getWetness() : Math.max(wetness, nightLevel * 0.35);
      return wetSheenFor(nightLevel, w);
    },

    /** Quality tier 0 Low .. 3 Ultra — star drawRange only, no realloc. */
    setQualityLevel(level) {
      qualityLevel = Math.max(0, Math.min(3, level | 0));
      return applyStarTier(qualityLevel);
    },
    getQualityLevel() { return qualityLevel; },
    getStarCount() { return STAR_TIERS[qualityLevel].total; },
    getCounts() {
      return {
        stars: { total: STAR_MAX, drawn: STAR_TIERS[qualityLevel].total },
        waterMaterials: waterEntries.length,
      };
    },

    /** Register a water material (river waterMat / sea mat) for the
     *  night gloss lerp. Snapshot + exact restore (snowCover pattern). */
    registerWaterMaterial,
    registeredWaterCount() { return waterEntries.length; },

    /** Moon azimuth (radians) + disc direction for the given
     *  timeOfDay — harness/debug + the CDP probe. */
    getMoonAzimuth(timeOfDay) { return moonAzimuth(timeOfDay); },
    getDiscDirection(timeOfDay) { const d = discDirection(timeOfDay); return [d.x, d.y, d.z]; },

    /** Debug snapshot for the harness + CDP probe. */
    getMoonInfo() {
      const cf = discCrossfade(nightLevel); // R31 DUSK 3: disc blend — sun lingers at dusk
      return {
        season,
        dayMinutes: seasonCycle(season).dayMinutes,
        nightMinutes: seasonCycle(season).nightMinutes,
        nightLevel: +nightLevel.toFixed(4),
        nightTarget: +nightTarget.toFixed(4),
        sunOpacity: +cf.sun.toFixed(4),
        moonOpacity: +(cf.moon * 0.9).toFixed(4),
        starsVisible: stars.points.visible,
        starCount: STAR_TIERS[qualityLevel].total,
        glintOpacity: +glintMat.opacity.toFixed(4),
        glintVisible: glint.visible,
        qualityLevel,
        waterMaterials: waterEntries.length,
        // R28F: phase + disc position (compressed display arc, same
        // math as world.js) so a screenshot probe can aim the camera.
        phase: MOON_PHASE,
        discElevationDeg: +(Math.asin(discDirection(lastTimeOfDay).y) * 180 / Math.PI).toFixed(2),
        discAzimuthDeg: +(moonAzimuth(lastTimeOfDay) * 180 / Math.PI).toFixed(2),
        discDistance: DISC_DISTANCE[qualityLevel], // R28F D4: 240 on Low (far 300), else 380
      };
    },

    /**
     * Advance one frame. dt is clamped to 0.1 like world.js update(),
     * so a tab-switch hitch never teleports the night. timeOfDay is
     * the world clock (0..1); qualityTier overrides the stored tier
     * when given. Cost per frame: a few scalar writes + (Medium+)
     * the glint reposition; the star Points never move (the dome
     * group follows the focus); no allocations.
     */
    update(dt, timeOfDay, qualityTier) {
      if (typeof timeOfDay === 'number' && isFinite(timeOfDay)) lastTimeOfDay = timeOfDay;
      const step = Math.min(dt || 0, 0.1);
      elapsed += step;
      frameCount++;
      if (typeof qualityTier === 'number') {
        const q = Math.max(0, Math.min(3, qualityTier | 0));
        if (q !== qualityLevel) { qualityLevel = q; applyStarTier(q); }
      }
      // Slew toward the target: at most 1/45 per second — a sudden
      // setNightLevel(1) still takes ~45 s of game time, so the moon
      // can never pop in. The real lamps ramp (~150 s) is slower,
      // so this never lags a real dusk/dawn.
      nightLevel += THREE.MathUtils.clamp(nightTarget - nightLevel, -step / 45, step / 45);
      const cf = discCrossfade(nightLevel); // R31 DUSK 3: discs swap 0.70..1.00 (sun lingers at dusk); light blend keeps crossfade()

      // Sun <-> moon crossfade (replaces the world.js isDay ternary).
      if (extSunDisc) extSunDisc.material.opacity = cf.sun;
      if (extSunSprite) extSunSprite.material.opacity = cf.sun;
      if (extMoonDisc) extMoonDisc.material.opacity = cf.moon * 0.9;
      if (extMoonSprite) extMoonSprite.material.opacity = cf.moon * 0.9;
      // R28F D4: Low far=300 m < disc 380 m — pull discs to 240 m
      // (scale shrinks with distance, angular size identical).
      // world.js re-positions at 380 m every frame before this runs,
      // so Medium+ simply restores the base scale. 4 scalar writes.
      {
        const f = DISC_DISTANCE[qualityLevel] / DISC_BASE_DISTANCE;
        const focus = getFocus();
        for (const d of extDiscs) {
          if (f < 1) {
            d.sp.position.set(
              focus.x + (d.sp.position.x - focus.x) * f,
              d.sp.position.y * f,
              focus.z + (d.sp.position.z - focus.z) * f);
          }
          d.sp.scale.set(d.sx * f, d.sy * f, 1);
        }
      }
      if (ownMoonDisc) {
        const dir = discDirection(typeof timeOfDay === 'number' ? timeOfDay : 0);
        const f = getFocus();
        ownMoonDisc.position.set(f.x, 0, f.z).addScaledVector(dir, 380);
        ownMoonDisc.material.opacity = cf.moon * 0.9;
      }
      if (ownMoonHalo) {
        const dir = discDirection(typeof timeOfDay === 'number' ? timeOfDay : 0);
        const f = getFocus();
        ownMoonHalo.position.set(f.x, 0, f.z).addScaledVector(dir, 380);
        ownMoonHalo.material.opacity = cf.moon * 0.9;
      }

      // Stars: fade with the night + a slow ±8% twinkle shimmer
      // (one scalar — no per-star CPU cost).
      const starVis = nightLevel > 0.02;
      stars.points.visible = starVis;
      if (starVis) {
        stars.mat.opacity = nightLevel * 0.95 * (0.92 + 0.08 * Math.sin(elapsed * 0.7));
        const f = getFocus();
        stars.points.position.set(f.x, 0, f.z);
      } else {
        stars.mat.opacity = 0;
      }

      // Moon glint on the sea: opacity follows the night; position +
      // heading track the moon azimuth (Low tier: every 30th frame —
      // the moon barely moves, and Low is the cheap tier).
      const glintVis = nightLevel > 0.05;
      glint.visible = glintVis;
      if (glintVis) {
        glintMat.opacity = nightLevel * 0.38;
        if (qualityLevel > 0 || frameCount % 30 === 0) {
          const az = moonAzimuth(typeof timeOfDay === 'number' ? timeOfDay : 0);
          const f = getFocus();
          glint.position.set(
            THREE.MathUtils.clamp(f.x + Math.sin(az) * 90, -220, 220),
            0.09,
            195);
          glint.rotation.z = az; // long axis points at the moon
        }
      } else {
        glintMat.opacity = 0;
      }

      // Water gloss at night (registered river/sea mats only).
      applyWaterNight(nightLevel);

      return nightLevel;
    },
  };
}
