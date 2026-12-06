/**
 * Grand City Chase — HD LIGHTING (Worker E, round 4)
 * ==================================================
 * GTA 5/6 graphics techniques, FREE equivalents only, for the Three.js
 * r160 browser game. Reference only: GTA 6 footage stills
 * (gta6-ref-7 warm golden-hour street, gta6-ref-8 sunny intersection).
 * Nothing is copied from them — only the LOOK is taken: warm golden sun
 * + long soft shadows, bright hazy sky, strong contact shadow under
 * vehicles, lit side warm / shaded side cool blue.
 *
 * What this module owns (the coordinator wires it in — this file touches
 * NO existing game file and changes NO renderer/light/fog itself):
 *   1. A baked PMREM environment map from ONE free CC0 HDRI (Poly Haven,
 *      1K), built ONCE at startup, with the existing procedural gradient
 *      sky as the fallback so the game never breaks offline / headless.
 *   2. Recommended exposure / sun / hemi / fill / fog / shadow numbers,
 *      consistent with what world.js + index.html already do.
 *   3. Neon glow at night WITHOUT a bloom pass: a cheap per-frame
 *      emissive/opacity wobble on registered materials only.
 *
 * HARD LIMITS (kept): no real-time ray tracing, no strand hair, no extra
 * shadow-casting lights, no extra render passes, nothing that fights the
 * auto-scaler in index.html (Medium start, step up after 10 s over
 * 58 fps, step down under 50 fps). Headless-safe: no document/window
 * access at import time; every DOM use is inside a function and guarded.
 *
 * Usage (coordinator — see the integration notes at the bottom):
 *   import { buildEnvironment, setEnvironmentForTimeOfDay,
 *            createNeonPulse, RECOMMENDED } from './modules/hd-lighting.js';
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { makeEnvironment } from './city-shared.js';

/* ------------------------------------------------------------------ */
/* 1. HDRI — one free CC0 file, 1K (mobile cap)                        */
/* ------------------------------------------------------------------ */

// Kloppenheim 06 (Pure Sky) — Poly Haven, CC0.
// Warm low sun breaking through scattered cloud, cool blue ambient —
// the closest free match to ref 7's golden-hour street (warm sun band
// on a bright hazy sky, no ground clutter in the frame to tint the
// city the wrong colour). Pure-sky HDRIs are ideal env maps: the whole
// frame is sky, so reflections read as sky, not as a photographed field.
// Page:   https://polyhaven.com/a/kloppenheim_06_puresky
// File:   https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_06_puresky_1k.hdr
// Licence: CC0 (public domain — free for commercial use, no attribution).
// Local copy (downloaded 29 Nov 2026, verified Radiance HDR 1024x512):
//   assets/textures/kloppenheim_06_puresky_1k.hdr — 1,173,154 bytes
//   sha256 206c67e3a1b992282821cf06662bdd69bbb4915c1c4444a66338a40d6a7d4e34
export const HDRI_NAME = 'Kloppenheim 06 (Pure Sky)';
export const HDRI_URL = './assets/textures/kloppenheim_06_puresky_1k.hdr';
export const HDRI_PAGE_URL = 'https://polyhaven.com/a/kloppenheim_06_puresky';
export const HDRI_DOWNLOAD_URL =
  'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_06_puresky_1k.hdr';
export const HDRI_LICENCE = 'CC0';
export const HDRI_FILE_BYTES = 1173154;

// Night has no HDRI: the night env is always the procedural dark sky
// (city-shared.js makeEnvironment, night=true). A night HDRI would cost
// a second 1.1 MB download + a second PMREM bake for a sky the player
// barely sees — the procedural night sky already matches world.js.

/* ------------------------------------------------------------------ */
/* 2. Recommended numbers (report only — this module sets none of     */
/*    these itself; the coordinator applies them in world.js /        */
/*    index.html at the anchors listed at the bottom)                  */
/* ------------------------------------------------------------------ */

// ACESFilmicToneMapping is already on (index.html L483). Exposure is
// driven by darkness in index.html applyExposure() (L508-511) as
// 1.05 + darkness * 0.35 — that formula is KEPT. The table below is what
// it produces at each time of day, so the coordinator can verify it
// instead of re-tuning blind. Night 1.40 keeps the night readable;
// golden hour lands ~1.15-1.20, which is right because the sun itself
// has already dimmed to ~0.9-1.05 by then (no blown-out warm sky).
export const RECOMMENDED_EXPOSURE = Object.freeze({
  noon: 1.05, // darkness 0 — matches the existing 1.05 day exposure
  morning: 1.08, // ~08:00, darkness ~0.10
  afternoon: 1.08, // ~15:00, darkness ~0.10
  goldenHour: 1.15, // sunset, darkness ~0.30-0.45 (formula gives 1.16-1.21)
  night: 1.40, // darkness 1 — current formula, keep
  // One-line helper the coordinator can drop into applyExposure():
  //   renderer.toneMappingExposure = exposureForDarkness(world.getDarkness());
});

export function exposureForDarkness(darkness) {
  const d = THREE.MathUtils.clamp(darkness ?? 0, 0, 1);
  return 1.05 + d * 0.35; // 1.05 day -> 1.40 night
}

// Sun / hemi / fill — keyed to world.js SKY_KEYS (world.js L93-102).
// Noon is UNCHANGED (sun 2.30, hemi 0.72, fill 0.15). Only the golden
// hour is tuned, so shadows read LONG and WARM like ref 7: the sun
// stays a touch brighter as it drops (0.90 -> 1.05 at t=0.78) and goes
// deeper orange-red as it sets, while the hemi drops so the shadowed
// side stays dark against the lit side. The cool fill NEVER goes to 0:
// 0.10 at night is the floor that keeps shaded faces cool blue, never
// pure black (ref 8: shaded facades are blue-grey, not black).
// t: time of day in world.js (0.50 = noon, 0.78 = golden hour).
export const RECOMMENDED_SUN_KEYS = Object.freeze([
  { t: 0.30, sun: 0xffd9a0, sunI: 1.60, hemi: 0.70, fill: 0.15 }, // morning — unchanged
  { t: 0.50, sun: 0xfff2d0, sunI: 2.30, hemi: 0.72, fill: 0.15 }, // noon — UNCHANGED
  { t: 0.70, sun: 0xffe0a0, sunI: 1.80, hemi: 0.72, fill: 0.15 }, // afternoon — unchanged
  { t: 0.78, sun: 0xff7a28, sunI: 1.10, hemi: 0.48, fill: 0.12 }, // golden hour — ROUND 8 warmer (was 0xff8a3c / 1.05)
  { t: 0.83, sun: 0xff5a38, sunI: 0.60, hemi: 0.40, fill: 0.10 }, // dusk — ROUND 8 warmer (was 0xff6a4a / 0.55)
  { t: 0.00, sun: 0x9fb4ff, sunI: 0.65, hemi: 0.55, fill: 0.10 }, // night (moon) — unchanged
]);
export const RECOMMENDED_FILL = Object.freeze({
  color: 0x8fb0ff, // cool blue, opposite the warm sun
  day: 0.15, // current value — keep
  goldenHour: 0.12,
  night: 0.10, // floor: shaded side never black
});
export const RECOMMENDED_HEMI = Object.freeze({
  sky: 0x4a6a9a, // cool blue sky fill (already in world.js L227)
  ground: 0x140a18,
  noon: 0.72, // current value — keep
  goldenHour: 0.48,
  night: 0.55,
});

// Shadows — KEEP the ±60 m frustum that follows the player (world.js
// L242-252, texel-snapped in applyTimeOfDay). Do NOT widen it: ±60 m at
// 2048 px is ~17 px/m; widening would soften every shadow for no gain.
// Only addition: normalBias 0.02, which kills acne on flat facades
// without the peter-panning a bigger bias would cause. Map sizes are
// already quality-gated (index.html applyQualityLevel L2062-2072).
export const RECOMMENDED_SHADOW = Object.freeze({
  frustumHalfExtent: 60, // metres, follows player — UNCHANGED
  bias: -0.002, // current value — keep
  normalBias: 0.02, // NEW, small — facade acne fix
  mapSize: Object.freeze({ low: 512, medium: 1024, high: 2048 }), // unchanged
});
// Blob/contact shadows stay exactly as they are (world.js makeBlobShadow
// under player / NPCs / cars / bikes / trees). They are what grounds a
// vehicle in ref 8 — the real shadow map alone is too soft at distance.

// Fog — FogExp2, already in world.js applyTimeOfDay (L670) as
// rain 0.011, else lerp(day, night, lamps). ROUND 13 (W23 — DISTANT
// VISIBILITY, owner direction 2 Dec ~22:54 PKT "a building must be
// CLEARLY visible even from far away… distant clarity wins"): day
// thinned 0.0038 -> 0.0030 (the R12 proposal, now the DECISION), so the
// sunlit skyline reads from across the city (400+ m). ROUND 14 (W6,
// owner order 3 Dec 2026 — distant clarity wins, 600 m skyline): day
// 0.0030 -> 0.0025. Transmittance T = exp(-(d*density)^2): at 0.0025,
// 300 m = 57%, 400 m = 37%, 500 m = 21%, 600 m = 10.5% (was 24% / 11% /
// 4% at 0.0030 for 400/500/600 m). Golden hour
// 0.0046 -> 0.0042: thinned too, but kept ABOVE the day->night lerp in
// the golden band (darkness 0.25-0.4) so the sunset haze bump in
// fogDensityFor() still fires and the horizon keeps its bright haze.
// (At day 0.0025 the bump still fires: at darkness 0.3 the lerp is
// 0.00355 < goldenHour 0.0042.)
// Transmittance at 400 m: day 0.0038 = 10% -> 0.0030 = 24% -> 0.0025 = 37%.
// Night is UNCHANGED (0.0060 — M7 night gate still pending, untouched).
// Rain is UNCHANGED (0.011). fogDensityFor() below is UNCHANGED in shape
// (weather + darkness -> density); only the table moved.
export const RECOMMENDED_FOG = Object.freeze({
  day: 0.0025, // ROUND 14 (W6) — was 0.0030 (R13/W23), 0.0038 (R9), 0.0042 (R8)
  goldenHour: 0.0042, // ROUND 13 (W23) — was 0.0046 (R9), 0.0050 (R8); still > the day->night lerp at darkness 0.25-0.4, so the golden-hour haze bump still fires
  night: 0.0060, // ROUND 8 — unchanged (M7 night gate pending)
  rain: 0.011, // unchanged
});

// Sky colours (ROUND 8 — richer background, used by the procedural
// env painters below + in city-shared.js makeEnvironment). Day zenith
// is a DEEPER blue than before (#20509e vs #3a6ab0); dusk horizon is
// warmer orange; night has real stars + a moon glow instead of one
// flat dark gradient. The coordinator's world.js sky/fog application
// reads these via fogDensityFor() + buildEnvironment(); nothing here
// sets a light or a fog value itself.
export const RECOMMENDED_SKY = Object.freeze({
  dayZenith: '#20509e', // deeper blue day sky
  dayHorizon: '#8ec8f5',
  daySunBand: '#ffbe78', // warmer golden-hour band
  duskZenith: '#2a2a55',
  duskHorizon: '#ff9a52', // warm orange dusk horizon
  duskSunBand: '#ffb066', // R31 DUSK 3 — low-sun band in the dusk env
  nightZenith: '#04060f',
  nightHorizon: '#131a30',
  moonGlow: 'rgba(200,210,255,0.55)',
  stars: 46, // visible stars at night (upper sky only)
});

export function fogDensityFor(weather, darkness) {
  if (weather === 'rain') return RECOMMENDED_FOG.rain;
  const d = THREE.MathUtils.clamp(darkness ?? 0, 0, 1);
  // Day -> night lerp, with a small haze bump in the golden-hour band
  // (darkness ~0.3-0.5, i.e. lamps part-on at sunset).
  const base = THREE.MathUtils.lerp(RECOMMENDED_FOG.day, RECOMMENDED_FOG.night, d);
  const golden = d > 0.25 && d < 0.6
    ? RECOMMENDED_FOG.goldenHour - THREE.MathUtils.lerp(RECOMMENDED_FOG.day, RECOMMENDED_FOG.night, d)
    : 0;
  return base + Math.max(0, golden);
}

// Env-map blend. Three r160 has NO scene.environmentIntensity (verified
// against node_modules/three r160 — 0 hits), so day<->night is a SWAP,
// exactly as world.js already does at L677 (lamps > 0.5 -> night env).
// Do NOT try to lerp two env textures per frame — that would cost a
// second PMREM sample set / a shader recompile for nothing visible.
// envIntensityForDarkness() is for per-material envMapIntensity only,
// if the coordinator ever wants the night env dimmer on glossy paint:
// day 1.0 -> night 0.5.
export function envIntensityForDarkness(darkness) {
  return THREE.MathUtils.lerp(1.0, 0.5, THREE.MathUtils.clamp(darkness ?? 0, 0, 1));
}

// ROUND 9 — HDRI DE-MILKING. The Kloppenheim sky HDRI is BRIGHT, and
// every MeshStandardMaterial defaults to envMapIntensity 1.0, so the
// sky's diffuse IBL washed the whole city: grey asphalt, pale
// concrete, washed-out leaves and trunks, flat sun/shadow contrast —
// the "milky" look. The fix is per-material, not a tone-mapping
// change (the quality worker owns index.html renderer settings, and
// the exposure formula is untouched): turn the sky reflection DOWN on
// the materials that should NOT mirror the sky, keep it UP on the
// ones that should (glass 1.0, marble/metal 0.7). Less ambient wash
// means the directional sun + shadows read stronger — real sunlight
// feel — without touching any light. Applied in city-shared.js
// createCityMaterials(); the table + helper below are the record, and
// the coordinator can apply the same scale to other workers'
// materials with applyEnvIntensity() if the milky look shows
// anywhere else (e.g. the main roads in city-roads.js).
export const RECOMMENDED_ENV = Object.freeze({
  // Material class -> envMapIntensity. 1.0 = full sky reflection.
  roads: 0.5, // asphalt: dark, not a sky mirror — night wet streak
  // survives because the streak comes from the roughness/metalness
  // lerp + point lights, not from the env map.
  sidewalk: 0.4, // concrete pavements + curbs
  foliage: 0.35, // leaves: green stays green, not sky-washed
  trunks: 0.35, // tree trunks (flat brown, no map)
  poles: 0.5, // lamp poles / street poles
  darkWindows: 0.6, // dark window glass
  facades: 0.45, // building facades (already 0.45 — unchanged)
  roofs: 0.4, // roof tiles (already 0.4 — unchanged)
  grounds: 0.4, // cobble / asphalt / wood / stone ground mats
  glass: 1.0, // curtain-wall glass SHOULD reflect the sky — unchanged
  marbleMetal: 0.7, // mall marble / metal — unchanged
});

// Scale envMapIntensity on a list of materials (multiplies the
// current value, so calling it twice does NOT stack to zero — it
// multiplies the ORIGINAL value only if the caller passes the
// untouched list; for a one-off tuning pass, pass scale < 1).
// Returns the materials it touched, for the coordinator's log.
export function applyEnvIntensity(materials, scale) {
  const touched = [];
  for (const m of materials || []) {
    if (!m || typeof m.envMapIntensity !== 'number') continue;
    m.envMapIntensity = THREE.MathUtils.clamp(m.envMapIntensity * scale, 0, 1);
    touched.push(m);
  }
  return touched;
}

export const RECOMMENDED = Object.freeze({
  exposure: RECOMMENDED_EXPOSURE,
  sunKeys: RECOMMENDED_SUN_KEYS,
  fill: RECOMMENDED_FILL,
  hemi: RECOMMENDED_HEMI,
  shadow: RECOMMENDED_SHADOW,
  fog: RECOMMENDED_FOG,
  sky: RECOMMENDED_SKY, // ROUND 8 — richer background colours
  env: RECOMMENDED_ENV, // ROUND 9 — HDRI de-milking (envMapIntensity per class)
});

/* ------------------------------------------------------------------ */
/* 3. Environment map — HDRI (PMREM) with procedural fallback         */
/* ------------------------------------------------------------------ */

// Headless-safe equirect fallback: a tiny gradient-sky canvas texture.
// Used ONLY when there is no WebGL renderer (headless harness) — in the
// browser the PMREM path below is used instead. Returns a valid
// THREE.Texture with EquirectangularReflectionMapping, which r160
// accepts as scene.environment. No document access at import time;
// document is touched only inside this function, guarded.
//
// R31 DUSK DESIGN 3 (owner-selected 6 Dec 01:36 PKT — park at dusk
// with warm lamp posts): the painter takes a MODE now — 'day' |
// 'dusk' | 'night' (booleans kept for compat: false = day, true =
// night). The dusk canvas is the Design 3 sky: purple zenith,
// warm orange horizon, low orange sun blob. paintSkyCanvas() returns
// the raw canvas so buildEnvironment() can PMREM-bake it in the
// browser; makeEquirectFallbackTexture() wraps it as a texture.
export function paintSkyCanvas(mode = 'day') {
  const m = mode === true ? 'night' : mode === false ? 'day' : mode;
  const night = m === 'night';
  const dusk = m === 'dusk';
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createLinearGradient(0, 0, 0, 32);
  if (night) {
    grad.addColorStop(0.0, RECOMMENDED_SKY.nightZenith);
    grad.addColorStop(0.45, RECOMMENDED_SKY.nightHorizon);
    grad.addColorStop(0.52, '#232a44'); // faint moon band
    grad.addColorStop(0.58, '#0c0a10');
    grad.addColorStop(1.0, '#050408');
  } else if (dusk) {
    grad.addColorStop(0.0, RECOMMENDED_SKY.duskZenith); // purple dusk zenith
    grad.addColorStop(0.45, RECOMMENDED_SKY.duskHorizon); // warm orange horizon
    grad.addColorStop(0.52, RECOMMENDED_SKY.duskSunBand); // low-sun band
    grad.addColorStop(0.58, '#3a2a22'); // warm ground haze
    grad.addColorStop(1.0, '#171008');
  } else {
    grad.addColorStop(0.0, RECOMMENDED_SKY.dayZenith); // deeper blue — ROUND 8
    grad.addColorStop(0.45, RECOMMENDED_SKY.dayHorizon);
    grad.addColorStop(0.52, RECOMMENDED_SKY.daySunBand); // warmer sun band — ref 7
    grad.addColorStop(0.58, '#5a4a3a');
    grad.addColorStop(1.0, '#14100c');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 32);
  if (night) {
    // ROUND 8: visible stars in the upper sky (seeded, so the night
    // sky is stable run to run) + a soft moon halo, so night reads as
    // a real sky, not a flat dark gradient.
    let seed = 1234567;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < RECOMMENDED_SKY.stars; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.6).toFixed(2) + ')';
      g.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 15), 1, 1);
    }
    g.fillStyle = 'rgba(200,210,255,0.18)';
    g.beginPath(); g.arc(48, 13, 7, 0, Math.PI * 2); g.fill();
  }
  if (dusk) {
    // Warm halo around the low sun, so the dusk env glows orange
    // instead of reading as one flat purple gradient.
    g.fillStyle = 'rgba(255,150,60,0.25)';
    g.beginPath(); g.arc(48, 13, 7, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = night ? RECOMMENDED_SKY.moonGlow : dusk ? 'rgba(255,150,60,0.95)' : 'rgba(255,244,200,0.95)';
  g.beginPath(); g.arc(48, 13, 3.5, 0, Math.PI * 2); g.fill();
  return c;
}

function makeEquirectFallbackTexture(night = false) {
  const c = paintSkyCanvas(night);
  if (!c) return null;
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** PMREM-bake one painted sky canvas into an env texture (browser
 *  only — the caller guards renderer). The canvas texture is
 *  disposed after the bake; the PMREMGenerator is disposed too.
 *  One bake at startup (~50 ms), 0 per frame after. */
function pmremFromSkyCanvas(renderer, mode) {
  const c = paintSkyCanvas(mode);
  if (!c) return null;
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Build the day + dusk + night environment maps, ONCE at startup.
 *
 *   const env = buildEnvironment(renderer, scene, {
 *     hdrUrl: './assets/textures/kloppenheim_06_puresky_1k.hdr', // default
 *     darkness: world.getDarkness(),   // 0 = day env active, 1 = night
 *     onReady: ({ day, dusk, night, source }) => { /* 'hdri' | 'procedural' *\/ },
 *     onError: (err) => {},
 *   });
 *   const { day, dusk, night, source } = await env.ready;
 *
 * Behaviour:
 *  - Procedural day+night envs are built FIRST (PMREM via city-shared.js
 *    makeEnvironment when a renderer exists, equirect canvas texture
 *    when headless) and scene.environment is set to the day one at once
 *    — the game is never without an env map, even offline.
 *  - Then, only when a real renderer is present, the HDRI is loaded with
 *    RGBELoader and baked once with PMREMGenerator. On success it
 *    REPLACES the procedural day env (the old texture is disposed) and
 *    onReady fires with source 'hdri'. On failure / timeout the
 *    procedural envs stay and onReady fires with source 'procedural' —
 *    the game never breaks.
 *  - Night env is ALWAYS procedural (see note above) — no second HDRI.
 *  - Headless (renderer null/undefined, e.g. the harness): no HDRI
 *    attempt is made at all; ready resolves immediately with the
 *    procedural fallback. That is the guaranteed fallback path.
 *  - Cost: one PMREM bake per env at startup (~50 ms each in the
 *    browser, 0 per frame after). The HDRI file is 1.1 MB / 1K — the
 *    mobile cap. Nothing here runs per frame.
 *
 * Returns { day, dusk, night, ready, source, dispose }.
 *  - day / dusk / night: the CURRENT env textures (day is swapped for
 *    the HDRI texture if/when it loads — read them after `await
 *    env.ready`). dusk is the R31 Design 3 warm-orange env; the HDRI
 *    never replaces it (the HDRI is a day sky).
 *  - source: 'procedural' until the HDRI lands, then 'hdri'.
 *  - dispose(): frees the PMREM render targets / textures this call made.
 *    Call it only when tearing the scene down, never per frame.
 */
export function buildEnvironment(renderer, scene, opts = {}) {
  const hdrUrl = opts.hdrUrl || HDRI_URL;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const onReady = typeof opts.onReady === 'function' ? opts.onReady : null;
  const onError = typeof opts.onError === 'function' ? opts.onError : null;
  const darkness = THREE.MathUtils.clamp(opts.darkness ?? 0, 0, 1);

  let disposed = false;
  let source = 'procedural';
  const owned = []; // textures / render targets this call created
  const track = (t) => { if (t) owned.push(t); return t; };

  // --- Step 1: procedural envs immediately (never without an env). ---
  // R31 DUSK 3: THREE envs now — day + dusk + night. The dusk env is
  // the Design 3 sky (purple zenith, warm orange horizon, low sun),
  // so reflections stay warm through the whole dusk instead of
  // flipping from bright day sky to dark night sky mid-dusk at the
  // old lamps > 0.5 threshold. One extra PMREM bake at startup
  // (~50 ms), 0 per frame after. Headless: equirect canvas fallback.
  let day = null;
  let dusk = null;
  let night = null;
  if (renderer) {
    try { day = track(makeEnvironment(renderer, scene, false)); } catch (e) { day = null; }
    try { dusk = track(pmremFromSkyCanvas(renderer, 'dusk')); } catch (e) { dusk = null; }
    try { night = track(makeEnvironment(renderer, scene, true)); } catch (e) { night = null; }
  }
  // Headless, or PMREM failed (no GL context): equirect canvas fallback.
  if (!day) day = track(makeEquirectFallbackTexture(false));
  if (!dusk) dusk = track(makeEquirectFallbackTexture('dusk'));
  if (!night) night = track(makeEquirectFallbackTexture(true));
  if (scene) {
    try {
      const side = envSideForDarkness(darkness, !!dusk);
      scene.environment = side === 'day' ? day : side === 'dusk' ? dusk : night;
    } catch (e) { /* keep going */ }
  }

  let resolveReady;
  const ready = new Promise((resolve) => { resolveReady = resolve; });
  const finish = (src) => {
    source = src;
    const result = { day, dusk, night, source };
    if (onReady) { try { onReady(result); } catch (e) { /* callback must never break the game */ } }
    resolveReady(result);
  };

  // --- Step 2: HDRI, browser only, async, with timeout + fallback. ---
  const canLoadHdri = !!renderer && !!hdrUrl && !opts.forceProcedural
    && typeof window !== 'undefined';
  if (!canLoadHdri) {
    // Headless / forced-procedural: fallback path IS the result.
    finish('procedural');
  } else {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled || disposed) return;
      settled = true;
      if (onError) { try { onError(new Error('HDRI load timed out after ' + timeoutMs + ' ms: ' + hdrUrl)); } catch (e) {} }
      finish('procedural');
    }, timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();
    try {
      new RGBELoader().load(hdrUrl,
        (hdrTex) => {
          if (settled || disposed) { if (hdrTex && hdrTex.dispose) hdrTex.dispose(); return; }
          settled = true;
          clearTimeout(timer);
          try {
            hdrTex.mapping = THREE.EquirectangularReflectionMapping;
            const pmrem = new THREE.PMREMGenerator(renderer);
            const envRT = pmrem.fromEquirectangular(hdrTex);
            pmrem.dispose();
            hdrTex.dispose();
            const oldDay = day;
            day = track(envRT.texture);
            if (scene && envSideForDarkness(darkness, !!dusk) === 'day') { try { scene.environment = day; } catch (e) {} }
            if (oldDay && oldDay.dispose) { try { oldDay.dispose(); } catch (e) {} }
            finish('hdri');
          } catch (e) {
            if (onError) { try { onError(e); } catch (err) {} }
            finish('procedural');
          }
        },
        undefined,
        (err) => {
          if (settled || disposed) return;
          settled = true;
          clearTimeout(timer);
          if (onError) { try { onError(err instanceof Error ? err : new Error(String(err))); } catch (e) {} }
          finish('procedural'); // HDRI failed — procedural envs stay live
        });
    } catch (e) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        if (onError) { try { onError(e); } catch (err) {} }
        finish('procedural');
      }
    }
  }

  return {
    get day() { return day; },
    get dusk() { return dusk; },
    get night() { return night; },
    get source() { return source; },
    ready,
    dispose() {
      disposed = true;
      for (const t of owned) { try { if (t && t.dispose) t.dispose(); } catch (e) {} }
      owned.length = 0;
    },
  };
}

/**
 * R31 DUSK DESIGN 3 — which env side a darkness value belongs to.
 * With a dusk env the warm orange reflections cover the whole dusk:
 * day below 0.25 (lamps barely on), dusk 0.25..0.85 (golden hour
 * through the dusk keyframe), night at 0.85 and above (the night
 * keyframe). Without a dusk env the LEGACY binary rule applies
 * (night above 0.5) — a 4-arg setEnvironmentForTimeOfDay() call
 * behaves EXACTLY as before, so existing wiring never changes.
 */
export const DUSK_ENV_BAND = Object.freeze({
  dayBelow: 0.25, // lamps barely on — still day env
  nightAt: 0.85, // dusk keyframe — night env from here
  legacyNightAbove: 0.5, // binary threshold when no dusk env is passed
});
export function envSideForDarkness(darkness, hasDusk = false) {
  const d = THREE.MathUtils.clamp(darkness ?? 0, 0, 1);
  if (hasDusk) return d < DUSK_ENV_BAND.dayBelow ? 'day' : d < DUSK_ENV_BAND.nightAt ? 'dusk' : 'night';
  return d > DUSK_ENV_BAND.legacyNightAbove ? 'night' : 'day';
}

/**
 * Swap the scene env map for the time of day. Same threshold world.js
 * already uses (world.js L677: lamps > 0.5 -> night env) — darkness is
 * world.getDarkness(), i.e. the lamp level, so this stays in lock-step
 * with the sky/fog/lamp cycle instead of inventing a second clock.
 * Pass the dusk env as the 5th argument to get the R31 3-way swap
 * (day -> dusk -> night); omit it and the call is the old binary swap.
 * Returns 'day' | 'dusk' | 'night' | null (null = no envs supplied,
 * scene left alone). No per-frame cost beyond one assignment when
 * the side changes.
 */
export function setEnvironmentForTimeOfDay(scene, envDay, envNight, darkness, envDusk = null) {
  if (!scene) return null;
  const side = envSideForDarkness(darkness, !!envDusk);
  const next = side === 'day' ? envDay : side === 'dusk' ? envDusk : envNight;
  if (!next) return null;
  if (scene.environment !== next) scene.environment = next;
  return side;
}

/* ------------------------------------------------------------------ */
/* 3b. DUSK LAMP GLOW — R31 DUSK DESIGN 3 (warm lamp posts)           */
/* ------------------------------------------------------------------ */

// Design 3's lamps are not just lit heads + ground pools — each
// lantern wears a warm halo. The head sphere (0.22 m, world.js) is
// too small to read as a glow at street distance, and the pool disc
// only lights the ground. The cheap fix is ONE THREE.Points cloud:
// every lamp head gets one soft additive sprite, all in a single
// draw call, opacity driven by the same lamps ramp as everything
// else. No new lights, no new passes, no per-frame allocation —
// update() writes two scalars (opacity + visible).
//
// Lamp posts live in six modules (city-decor, city-nature,
// city-leisure, city-secondpark, city-cricket, city-newdistricts)
// with no central registry, so this controller takes positions in:
// the coordinator collects them (patch spec P-D2 in
// r31-dusk-notes.md) — one array of { x, y, z } head positions
// (heads sit at y ≈ 5.15 m, see the lampHeadGeo placements).
// Until the coordinator wires it, the game is unchanged: the heads
// + pools already exist; this only ADDS the halo.

/** Warm radial halo texture for one lamp head (64x64, procedural). */
export function lampGlowTexture(opts = {}) {
  const doc = (opts && opts.document) || globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return null;
  const c = doc.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,220,150,0.95)'); // hot gold core
  grad.addColorStop(0.30, 'rgba(255,186,96,0.55)'); // warm mid
  grad.addColorStop(0.65, 'rgba(255,160,60,0.18)'); // soft edge
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Pure lamp-glow state for a darkness (lamps) value 0..1.
 * The halo comes on WITH the lamps — 0 in daylight, ramping
 * 0.10 -> 0.85 (the lamps band), full at the dusk keyframe and
 * through the night — and grows ~15% as it gets darker, like a
 * lantern reading bigger against a dark sky. poolOpacity repeats
 * the world.js pool rule (0.85 * lamps) so a caller can check the
 * head + pool stay in step; headLerp is the lampHeadMat colour
 * lerp amount (world.js L702 equivalent).
 */
export function lampGlowFor(darkness) {
  const d = THREE.MathUtils.clamp(darkness ?? 0, 0, 1);
  return {
    haloOpacity: THREE.MathUtils.smoothstep(d, 0.10, 0.85),
    haloScale: 1 + 0.15 * d,
    poolOpacity: 0.85 * d,
    headLerp: d,
  };
}

/** Default halo size in world metres (sizeAttenuation: true). */
export const LAMP_GLOW_SIZE = 2.2;

/**
 * createLampGlow(THREE, opts)
 *   opts.positions  [{ x, y, z }] lamp-head positions (y ≈ 5.15)
 *   opts.size       halo diameter in metres (default 2.2)
 *   opts.texture    prebuilt glow texture (default lampGlowTexture())
 *   opts.document   DOM document for the canvas texture (harness)
 *   opts.group      THREE.Group to add the Points to (default new Group)
 *
 * update(darkness) per frame: one opacity write + visible flag.
 * setPositions(list) rebuilds the geometry (coordinator calls once
 * at build; positions are static). One Points, one material, one
 * draw call whatever the lamp count — the whole city's halos cost
 * the same as one sprite.
 */
export function createLampGlow(THREE, opts = {}) {
  const group = opts.group || new THREE.Group();
  const size = typeof opts.size === 'number' && opts.size > 0 ? opts.size : LAMP_GLOW_SIZE;
  const tex = opts.texture || lampGlowTexture(opts);
  const mat = new THREE.PointsMaterial({
    size, map: tex || null, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false,
    sizeAttenuation: true, fog: true, color: 0xffffff,
  });
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  const points = new THREE.Points(geo, mat);
  points.visible = false;
  points.frustumCulled = false; // heads span the whole map; never cull mid-frame
  group.add(points);
  let count = 0;

  function setPositions(positions) {
    const list = Array.isArray(positions) ? positions : [];
    const arr = new Float32Array(list.length * 3);
    for (let i = 0; i < list.length; i++) {
      const p = list[i] || {};
      arr[i * 3] = typeof p.x === 'number' ? p.x : 0;
      arr[i * 3 + 1] = typeof p.y === 'number' ? p.y : 5.15;
      arr[i * 3 + 2] = typeof p.z === 'number' ? p.z : 0;
    }
    const old = geo;
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    points.geometry = geo;
    if (old && old.dispose) old.dispose();
    count = list.length;
    return count;
  }
  if (Array.isArray(opts.positions) && opts.positions.length) setPositions(opts.positions);

  return {
    group,
    points,
    material: mat,
    setPositions,
    getCount() { return count; },
    /** Per-frame step. Returns { opacity, visible, count }. */
    update(darkness) {
      const s = lampGlowFor(darkness);
      mat.opacity = s.haloOpacity;
      points.visible = count > 0 && s.haloOpacity > 0.02;
      return { opacity: +s.haloOpacity.toFixed(4), visible: points.visible, count };
    },
  };
}

/* ------------------------------------------------------------------ */
/* 4. Neon glow at night — NO bloom pass (too expensive on a phone)    */
/* ------------------------------------------------------------------ */

// Why this shape: world.js ALREADY drives the neon look every frame —
// neon sign opacity 0.25 + 0.75*lamps (world.js L711) plus a one-sign
// flicker in update() (L893-897), facade emissiveIntensity = k.windows
// (L705), lamp-pool opacity 0.55*lamps (L703). Any pulse that SETS an
// absolute value would fight those writes and compound frame on frame.
// So this controller only ever MODULATES the value world.js just set:
// it reads the material's CURRENT emissiveIntensity / opacity each
// frame and multiplies it by (1 + depth * sin(t*speed + phase)).
// world.js resets the base every frame before this runs, so there is
// no drift and no fight — provided the coordinator calls update()
// AFTER world.update() in the animate loop (see integration notes).
// Day gate: darkness < 0.25 returns immediately (no work at all in
// daylight). Depth is small (±8% emissive, ±6% opacity) — a breathing
// glow, not a strobe. No new lights, no new passes, no new materials.
//
// Register ONLY materials the coordinator wants pulsing, e.g.:
//   neon.register(poolMat, { kind: 'opacity', depth: 0.06 });
//   neon.register(facadeMat, { kind: 'emissive', depth: 0.08 });
// Do NOT register the MeshBasicMaterial neon SIGN mats if the flicker
// in world.js update() is kept — the flicker already moves one sign's
// opacity; registering the same mats here would double-modulate them.
// (If the coordinator prefers this pulse INSTEAD of the flicker, it can
// register the sign mats and delete the L893-897 block — one or the
// other, never both on the same material.)
//
// VEGAS NIGHT (owner ref: Gameloft's Gangstar Vegas — Las Vegas by day
// is the same warm golden sun as refs 7/8; by night it is STRONG neon:
// colourful sign light spilling onto streets and facades. That game is
// 2.81 GB / 190M installs / 13 years of studio updates — the scale is
// why it looks that good, and we cannot match it in a phone browser.
// The free equivalent is exactly this: no bloom pass, no new lights —
// make the materials we ALREADY have glow harder at night, in the
// right colours, so the street reads "Vegas" for ~0 ms/frame.
// RECOMMENDED_NEON_PLAN is the per-material recipe (world.js anchors):
export const RECOMMENDED_NEON_PLAN = Object.freeze([
  // 1. NEON SIGNS — the Vegas hero. world.js neonSignMats (L366-372):
  // MeshBasicMaterial, toneMapped:false, opacity driven 0.25 day ->
  // 1.00 night (L711) + one-sign flicker (L893-897). STRONGEST pulse:
  // depth 0.10 opacity, slow 1.2 rad/s, staggered phases so signs
  // breathe out of phase. Do NOT also register them here if the L893
  // flicker stays — pick ONE modulator per material (see below).
  { material: 'neonSignMats (world.js L366)', kind: 'opacity', depth: 0.10, speed: 1.2, strength: 'STRONG — the night hero' },
  // 2. LAMP POOLS — the "sign light spilling onto the street".
  // world.js poolMat (city-shared.js): MeshBasicMaterial, opacity
  // 0.55*lamps (L703). Pulse depth 0.08 opacity, speed 0.9 — slow,
  // so the pools look like they breathe, not flicker. This is the
  // cheapest fake for coloured light on asphalt: the pool disc IS the
  // spill. Keep the 4 real PointLights (accentLights, L273-283) as
  // they are — they already scale 0.3 + 0.7*lamps (L712); do NOT add
  // more real lights for Vegas, the pools + emissive do the job.
  { material: 'poolMat — lamp light pools (world.js L703)', kind: 'opacity', depth: 0.08, speed: 0.9, strength: 'MEDIUM — the street spill' },
  // 3. FACADES — the "neon spilling onto facades". world.js
  // dayNightFacadeMats (L502, L511): MeshStandardMaterial,
  // emissiveIntensity = k.windows (L705: 0.10 day -> 1.20 night).
  // Pulse depth 0.06 emissive, speed 1.6 — SUBTLE only. Facades are
  // the biggest screen area at night; anything stronger reads as the
  // whole building flashing. The gold windows already carry the night.
  { material: 'dayNightFacadeMats (world.js L502/L511)', kind: 'emissive', depth: 0.06, speed: 1.6, strength: 'SUBTLE — windows shimmer only' },
  // 4. LAMP HEADS — world.js lampHeadMat (city-shared.js, MeshBasic):
  // colour lerps dim -> lit gold (L702). Do NOT pulse — the head is a
  // tiny disc and world.js already drives it; pulsing it would read
  // as a faulty bulb, not Vegas.
  { material: 'lampHeadMat (world.js L702)', kind: 'none', depth: 0, speed: 0, strength: 'DO NOT REGISTER — already driven, tiny target' },
  // 5. ACCENT POINT LIGHTS — downtown pink/cyan, bazaar gold, mall
  // cyan (world.js L273-283, base 26-34, scaled L712). Do NOT add
  // more, do NOT pulse their intensity here: 4 real lights is the
  // budget, and their night scale-up already IS the Vegas spill.
  // If night still reads flat after the three pulses above, the next
  // step is warmer accent colours, never a 5th light.
  { material: 'accentLights (world.js L273-283)', kind: 'none', depth: 0, speed: 0, strength: 'DO NOT REGISTER — already scaled at night; no 5th light' },
]);
// Night target (what "Vegas" means in numbers, no bloom): signs at
// full opacity 1.00 with ±10% breathing, pools at 0.55 with ±8%,
// facades at emissive 1.20 with ±6%. Day values are untouched — the
// pulse gates off below darkness 0.25, so the golden-hour day look
// from refs 7/8 is never polluted by night glow.
export const DEFAULT_NEON = Object.freeze({
  depthEmissive: 0.08, // ±8% on emissiveIntensity
  depthOpacity: 0.06, // ±6% on opacity
  speed: 1.6, // rad/s — slow breathing, ~4 s per cycle
});

export function createNeonPulse() {
  const entries = []; // { mat, kind, depth, speed, phase }
  let elapsed = 0;

  function register(mat, opts = {}) {
    if (!mat || typeof mat !== 'object') return false;
    // Auto-detect: Standard/Physical mats pulse emissive; Basic mats
    // (neon signs, lamp pools) pulse opacity. Explicit opts.kind wins.
    let kind = opts.kind;
    if (!kind) {
      kind = (mat.emissive !== undefined && typeof mat.emissiveIntensity === 'number')
        ? 'emissive' : 'opacity';
    }
    if (kind !== 'emissive' && kind !== 'opacity') return false;
    if (kind === 'emissive' && typeof mat.emissiveIntensity !== 'number') return false;
    if (kind === 'opacity' && typeof mat.opacity !== 'number') return false;
    entries.push({
      mat,
      kind,
      depth: opts.depth ?? (kind === 'emissive' ? DEFAULT_NEON.depthEmissive : DEFAULT_NEON.depthOpacity),
      speed: opts.speed ?? DEFAULT_NEON.speed,
      phase: opts.phase ?? entries.length * 1.7, // stagger so signs don't breathe in unison
    });
    return true;
  }

  // Cheap: one sin per registered material per frame, only at night.
  // Must be called AFTER world.update(dt) in the animate loop.
  function update(dt, darkness) {
    const d = THREE.MathUtils.clamp(darkness ?? 0, 0, 1);
    if (d < 0.25 || entries.length === 0) return 0;
    elapsed += Math.min(dt || 0, 0.1);
    const gate = (d - 0.25) / 0.75; // 0 at dusk -> 1 at full night
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const wobble = 1 + e.depth * gate * Math.sin(elapsed * e.speed + e.phase);
      if (e.kind === 'emissive') e.mat.emissiveIntensity *= wobble;
      else e.mat.opacity *= wobble;
    }
    return entries.length;
  }

  return {
    register,
    update,
    clear() { entries.length = 0; elapsed = 0; },
    get count() { return entries.length; },
  };
}

// Default shared instance, for the one-liner the task asked for:
//   import { registerNeonMaterial, updateNeon } from './modules/hd-lighting.js';
//   registerNeonMaterial(poolMat, { kind: 'opacity' });
//   // in animate(), after world.update(dt):
//   updateNeon(dt, world.getDarkness());
export const neonPulse = createNeonPulse();
export function registerNeonMaterial(mat, opts) { return neonPulse.register(mat, opts); }
export function updateNeon(dt, darkness) { return neonPulse.update(dt, darkness); }

/* ------------------------------------------------------------------ */
/* INTEGRATION NOTES FOR THE COORDINATOR (do NOT apply from here)      */
/* ------------------------------------------------------------------ *
 * world.js — createWorld(), env block, currently L351-361:
 *   Replace the makeEnvironment() pair with:
 *     import { buildEnvironment, setEnvironmentForTimeOfDay } from './hd-lighting.js';
 *     const hdEnv = buildEnvironment(opts.renderer, scene, {
 *       darkness: 0, // start = day (createWorld is called with startTimeOfDay 0.4375)
 *       onReady: ({ source }) => { if (source === 'hdri') { dayEnv = hdEnv.day; } },
 *     });
 *     dayEnv = hdEnv.day; duskEnv = hdEnv.dusk; nightEnv = hdEnv.night;
 *     // scene.environment is already set by buildEnvironment().
 *   R31 DUSK 3 (patch P-D1): keep duskEnv and pass it as the 5th arg
 *   of setEnvironmentForTimeOfDay (day -> dusk -> night); until then
 *   the 4-arg call keeps the old binary swap.
 *   Keep the try/catch shape: if buildEnvironment throws, dayEnv/nightEnv
 *   stay null and the game runs exactly as today (procedural envs are
 *   built inside buildEnvironment, so this is belt-and-braces only).
 *   NOTE: hd-lighting.js imports makeEnvironment from city-shared.js —
 *   it does NOT import world.js, so there is no import cycle.
 *
 * world.js — applyTimeOfDay(), env swap, currently L677:
 *   if (dayEnv && nightEnv) scene.environment = k.lamps > 0.5 ? nightEnv : dayEnv;
 *   becomes (same threshold, now via the helper — behaviour identical):
 *     setEnvironmentForTimeOfDay(scene, dayEnv, nightEnv, k.lamps);
 *   R31 DUSK 3 (patch P-D1): with the dusk env built above, pass it:
 *     setEnvironmentForTimeOfDay(scene, dayEnv, nightEnv, k.lamps, duskEnv);
 *   (day < 0.25, dusk 0.25..0.85, night >= 0.85 — see DUSK_ENV_BAND.)
 *   OPTIONAL (golden-hour fog only): in the fog line at L670, replace the
 *   lerp with fogDensityFor(weather, k.lamps). ROUND 8 values are day
 *   0.0042 / golden 0.0050 / night 0.0060 / rain 0.011 — thinner than
 *   the old 0.0045/0.0055/0.007, so the distant skyline reads at
 *   dusk/night instead of a flat grey wall.
 *   OPTIONAL (golden-hour sun only): in SKY_KEYS (L93-102) change ONLY
 *   the t=0.78 row to { sun: 0xff7a28, sunI: 1.10, hemi: 0.48 } and the
 *   t=0.83 row to { sun: 0xff5a38, sunI: 0.60, hemi: 0.40 }. Noon stays
 *   2.30 / 0xfff2d0 / 0.72. Fill stays 0.15 by day (world.js L235);
 *   if the coordinator wants the night floor, set fillLight.intensity
 *   from RECOMMENDED_FILL (0.15 day / 0.12 golden / 0.10 night) in
 *   applyTimeOfDay — today it is a constant 0.15.
 *   OPTIONAL (shadow acne): add sunMoon.shadow.normalBias = 0.02 next to
 *   sunMoon.shadow.bias = -0.002 (world.js L250). Frustum stays ±60 m.
 *
 * world.js — return object, currently L935-959: expose the env handle so
 * index.html can use it if needed:
 *     hdEnv, // { day, night, source, ready, dispose } from buildEnvironment
 *   (Not strictly needed — world.js owns the swap — but useful for the
 *   debug overlay / future env-intensity work.)
 *
 * index.html — renderer setup, L483-484: NO CHANGE. ACESFilmicToneMapping
 * stays on; exposure stays 1.15 at boot (applyExposure() below corrects
 * it on the first frame).
 * index.html — applyExposure(), L508-511: NO CHANGE NEEDED. The current
 *   renderer.toneMappingExposure = 1.05 + world.getDarkness() * 0.35;
 * already produces the RECOMMENDED_EXPOSURE table (1.05 noon, 1.40
 * night). If the coordinator prefers the named helper, the one-line
 * swap is: renderer.toneMappingExposure = exposureForDarkness(world.getDarkness());
 * index.html — animate loop, after world.update(dt) at L2156 (menu) and
 * L2538 (play): add the neon pulse AFTER world.update, so it modulates
 * the values world.js just set (never before — it would be overwritten):
 *     import { registerNeonMaterial, updateNeon } from './modules/hd-lighting.js';
 *     // once, after createWorld: registerNeonMaterial(poolMat, ...) —
 *     // poolMat lives inside world.js, so world.js must expose it (or
 *     // register inside world.js update() instead — coordinator's call).
 *     // VEGAS NIGHT registration (RECOMMENDED_NEON_PLAN — strongest
 *     // first): poolMat {kind:'opacity', depth:0.08, speed:0.9} for the
 *     // street spill; each dayNightFacadeMat {kind:'emissive',
 *     // depth:0.06, speed:1.6} for facade shimmer. Neon SIGN mats:
 *     // register {kind:'opacity', depth:0.10, speed:1.2} ONLY if the
 *     // world.js L893-897 flicker block is deleted — one modulator
 *     // per material, never both. lampHeadMat + accentLights: never.
 *     updateNeon(dt, world.getDarkness()); // or gdt in the play branch
 *   If no material is registered, updateNeon() costs one clamp + one
 *   early return per frame — effectively free.
 * index.html — auto-scaler (applyQualityLevel L2062-2072, stepping
 * L2633-2644): NO CHANGE. This module adds no lights, no passes, no
 * per-frame allocations, so it cannot fight the scaler. The HDRI bake
 * is startup-only; the neon pulse is <0.5 ms/frame headless (harness).
 *
 * sw.js — offline cache (CORE, CACHE 'gcc-v3'): the coordinator must add
 *   './assets/textures/kloppenheim_06_puresky_1k.hdr',
 * to CORE and bump CACHE to 'gcc-v4', or the HDRI will not be available
 * offline and the game will (correctly, by design) fall back to the
 * procedural env on the second load. The fallback means forgetting this
 * is a quality loss, not a break — but add it.
 * ------------------------------------------------------------------ */
