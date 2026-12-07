/**
 * Grand City Chase — WORLD MODULE (Worker 1: The City)
 * =====================================================
 * Builds the full city of Grand City: 10 districts on ONE connected map.
 * Premium low-poly night city — neon signs (pink / blue) + gold-lit windows,
 * wet-road look, same theme as Test 1 (index.html).
 *
 * PUBLIC API
 * ----------
 *   import { createWorld } from './modules/world.js';
 *
 *   const world = createWorld(scene, opts);
 *   // ROUND 13 (W12): createWorldAsync(scene, opts) builds the same world
 *   // in chunks — opts.onProgress(frac, label) fires per chunk and the
 *   // build yields between chunks so the loading screen can paint.
 *   // opts.yieldFn overrides the default setTimeout(0) yield.
 *   // opts (all optional):
 *   //   startTimeOfDay       number 0..1, default 0.90 (night, matches Test 1)
 *   //   cycleDurationSeconds number, default 1500 (25 min: day 15 min, night 10 min)
 *   //   weather              'clear' | 'rain' | 'snow' | 'sunshine', default 'clear'
 *   //   season               'winter' | 'spring' | 'summer' | 'autumn', default 'spring'
 *   //                        (ROUND 14 W2: W7 owns the Season setting; setSeason(s) wires it in)
 *   //   rainIntensity        'light' | 'heavy', default 'heavy' (ROUND 14 W2)
 *   //   autoWeather          boolean, default true (AUTO weather cycle — ROUND 14 W2:
 *   //                        sun -> rain -> rainbow -> mountain snow; replaces the old
 *   //                        occasional-night-rain roll, which the cycle subsumes)
//   dayNightMode          'auto' | 'day' | 'night' — setDayNightMode(); locked modes freeze the clock
 *   //   autoWeather          boolean, default true (AUTO weather cycle, ROUND 14 W2)
 *   //   shadowMapSize        number, default 2048
 *
 *   world.group            THREE.Group — everything in the city (added to scene)
 *   world.districts        { downtown, bazaar, beach, mall, village,
 *                            airport, university, port, stadium, industrial }
 *                            each { name, center: THREE.Vector3, radius, unlocked: bool }
 *                            Downtown starts unlocked; the rest unlock with missions
 *                            (set e.g. world.districts.bazaar.unlocked = true, or use
 *                            world.unlockDistrict('bazaar')).
 *   world.update(dt)             advance day/night cycle, rain, water, neon (call every frame)
 *   world.setTimeOfDay(t)        t in [0, 1): 0.00 midnight, 0.25 sunrise, 0.50 noon,
 *                                0.75 sunset, 1.00 midnight. Applies immediately.
 *   world.getTimeOfDay()         current t in [0, 1)
 *   world.setWeather(w)          'clear' | 'rain' | 'snow' | 'sunshine' (also pauses auto-weather for 2 min)
 *   world.getWeather()           'clear' | 'rain' | 'snow' | 'sunshine'
 *   world.setRainIntensity(l)    'light' | 'heavy' — rain particle count + opacity (ROUND 14 W2)
 *   world.getRainIntensity()     current rain intensity
 *   world.setRainQualityLevel(l) rain drawn cap follows quality tier 0..3 (ROUND 14 W2)
 *   world.getRainAmount()        lerped 0..1 rain strength (drives opacity + wet roads)
 *   world.getRainDrawnCount()    rain streaks actually drawn (tier cap x intensity)
 *   world.isRaining()            rainAmount > 0.02
 *   world.getRainbowAmount()     lerped 0..1 rainbow strength (fades ~75 s after rain ends)
 *   world.isRainbowVisible()     rainbow on screen now (day only)
 *   world.setSeason(s)           'winter' | 'spring' | 'summer' | 'autumn' (ROUND 14 W2; W7 wires it)
 *   world.getSeason()            current season (default 'spring' until W7 lands)
 *   world.getWeatherState()      debug snapshot: weather, rain, snow, rainbow, sunshine, season, AUTO phase
 *   world.setDayNightMode(m) 'auto' | 'day' | 'night' — locks freeze the clock (ROUND 13 W34)
 *   world.getDayNightMode()  current mode
 *   world.startPhaseFlip()   drift to the other phase's anchor (~150 s) after a mission completes (ROUND 13 W34)
 *   world.isPhaseFlip()      true while a flip is drifting
 *   world.getSunInfo()       sun/disc elevation + azimuth in degrees (harness/debug, ROUND 13 W34)
 *   world.setSnowEnabled / world.setSnowQualityLevel / world.getSnowAmount /
 *   world.isSnowing          snow controls (ROUND 13 W41)
 *   world.murree / world.getMurreeColdFactor / world.getMountainSnowAmount
 *                            Murree mountain snow (ROUND 14 W1, wired §3): driven by
 *                            snowAmount; cold light factor 0..1 (0 in the city)
 *   world.getDarkness()          0 = full day, 1 = full night (for exposure)
 *   world.unlockDistrict(name)   mark a district unlocked (returns true/false)
 *   world.getSpawnPoint(name)    THREE.Vector3 spawn for a district ('downtown' default)
 *   world.getStreetBounds()      { minX, maxX, minZ, maxZ, roadHalfWidth }
 *
 * RULES FOLLOWED (v1 plan):
 *   - No multiplayer, no stock market, no sign-in, no copied content
 *     (all names / signs are original — no GTA names, logos or characters).
 *   - No killing / blood content in this module (scenery only).
 *   - Landscape 16:9 friendly, 30–60 FPS target: ONE shadow-casting light only,
 *     shared geometries / materials, canvas textures only, no external files.
 *   - Pixel ratio is capped at 2 by the renderer (see index.html); this module
 *     creates no renderer of its own.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  facadeTexture, signTexture, roadTexture, awningTexture,
  waterTexture, rainStreakTexture, glassTexture, sidewalkTexture,
  npcFaceTexture, poolTexture, glowTexture, oneWayTexture,
  blobShadowTexture, makeBlobShadow, makeEnvironment, createCityMaterials,
} from './city-shared.js';
import { buildRoads } from './city-roads.js';
import { buildBuildings } from './city-buildings.js';
import { buildNewDistricts } from './city-newdistricts.js';
import { buildInteriors } from './city-interiors.js';
import { buildCricketGround } from './city-cricket.js';
import { buildLeisure } from './city-leisure.js';
import { buildTerrain } from './city-terrain.js'; // ROUND 12 (W8): sea/beach extension + mountains + shop row
import { buildNature } from './city-nature.js';
import { buildDecor } from './city-decor.js'; // ROUND 12 (W11): ring-road lamps/trees, benches, bus stops, billboards, cones, flags
import { buildStreetProps } from './city-streetprops.js'; // ROUND 14 (W5, W32 PS-10): real street/beach/village/port/sports prop GLBs
import { buildParkedVehicles } from './city-parked.js';
import { buildPeople, upgradeNPCToSkinned, upgradeNPCToVinish, updateNpcBlink } from './city-people.js'; // ROUND 15 (W7): blink driver for the procedural NPC fallback
import { createTraffic } from './city-traffic.js';
import { buildHills, buildMargallaHills, combinedTerrainHeight } from './city-hills.js'; // R31: Margalla Hills + pass (owner refs 00:46 + pass rebuild 01:14)
// ROUND 3 (owner item 6): flyable plane — airstrip at the NE map edge.
import { buildAirstrip, createPlane, AIRLINER_GLB_FILE } from './city-plane.js';
import { buildAirDestinations } from './city-airdestinations.js'; // ROUND 14 (W17): airplane cargo destinations (M17–M20)
import { getCachedFurnitureGLB } from './city-furniture.js'; // ROUND 14 (W17): airliner GLB cache read
// ROUND 4 (Worker E — HD lighting): HDRI-backed PMREM env, golden-hour
// tuning values, fog helper, cheap neon pulse (no bloom, no new lights).
import {
  buildEnvironment, setEnvironmentForTimeOfDay, fogDensityFor, neonPulse,
} from './hd-lighting.js';
// ROUND 12 (W4 — facades): post-process dressing on existing buildings.
import { buildFacades } from './city-facades.js';
import { buildCivic } from './city-civic.js'; // ROUND 13 (W3): hospital + police station
import { buildPoliceTeam } from './city-policeteam.js'; // ROUND 14 (W30): police team (1 officer + 6 constables) at the police station
import { buildWeaponShop } from './city-weaponshop.js'; // ROUND 13 (W4)
import { buildFuelPumps } from './city-fuel.js'; // ROUND 13 (W5)
import { buildStyle } from './city-style.js'; // ROUND 13 (W6): gym + barber + tattoo
import { createRescueSystem } from './city-rescue.js'; // ROUND 13 (W15)
import { createRailSystem } from './city-rail.js'; // ROUND 13 (W17)
import { buildShips } from './city-ships.js'; // ROUND 13 (W18)
import { createUtilitySystem } from './city-utility.js'; // ROUND 13 (W19)
import { buildFarm } from './city-special.js'; // ROUND 13 (W20)
import { buildRiver } from './city-river.js'; // ROUND 13 (W21)
import { buildLake } from './city-lake.js'; // ROUND 14 (W10): Grand Lake (-120,268) — 70x34 m, fish, jetty
import { buildMosque, buildFaisalMosque, buildWhiteDomeMosque, buildGreenDomeMosque } from './city-mosque.js'; // ROUND 14 (W14): Jamia Masjid Grand City (65,-60) — mosque + prayer; R31: 3 Margalla mosques
import { buildMinar } from './city-minar.js'; // ROUND 14 (W28): Greater Iqbal Park + Minar-e-Pakistan (-150,-220) — tower + Pakistani flag
import { buildSecondPark } from './city-secondpark.js'; // R28 W28A: Airport Family Park (-150,329) near South Airport
import { collectMovingMeshes, mergeStaticGeometry } from './city-merge.js'; // ROUND 15 (W7): deep geometry merge (draw-call cut)
import { SEA_WATER_AABBS, LAKE_WATER_AABBS, POOL_WATER_AABBS } from './city-swim.js'; // ROUND 14 (W12): swimming — sea + lake water AABBs (river NEVER exempt); R32 (W01): + pool AABB
import { buildBeachLife } from './city-beachlife.js'; // ROUND 13 (W30)
import { buildForest } from './city-forest.js'; // ROUND 13 (W31)
import { buildPedestrian } from './city-pedestrian.js'; // ROUND 13 (W33)
import { buildAnimals } from './city-animals.js'; // ROUND 13 (W39)
import { createSnow, createSnowCover, createCitySnowplow, CITY_PLOW_ROUTES, LIGHT_SNOW_TARGET } from './city-snow.js'; // ROUND 13 (W41); R31 winter: light snow + city plows
import { loadFleetGLB } from './city-glb-fleet.js'; // R31 winter: lazy snowplow GLB (never at boot)

import { createMoon, seasonCycle, seasonSkyKeys, seasonLight, crossfade, moonlightFor, wetSheenFor, MOON_SHADOW_TIERS, shadowUpdateThisFrame, moonDiscTexture as buildMoonDiscTexture, nextSeason } from './city-moon.js'; // ROUND 14 (W7): moon + night sky + seasons (normalizeSeason already imported from city-weather.js — same rule, not re-imported)
import { createMurreeSnow, createSnowVillage, createMargallaTown } from './city-murree.js'; // ROUND 14 (W1): Murree mountain snow — static wire per r14-w1-notes.md §3 (file present since 3 Dec ~10:10 PKT); ROUND 15 (W5): snow village; R31: Margalla Town
import { createRainbow, createSeasonTint,
  resolveWeatherSelectionExt, normalizeRainIntensity,
  normalizeQualityLevel, normalizeSeason, rainDrawCount, snowDrawCounts,
  sunshineFactors, seasonSunFactor, nextAutoPhase, cyclePhaseWeather, winterSnowFloor, winterLightSnowTarget,
  cyclePhaseDurationRange, RAIN_OPACITY, RAIN_WET, RAINBOW_FADE_SECONDS,
  SUNSHINE_WARM_COLOR, SUNSHINE_WARM_LERP,
} from './city-weather.js'; // ROUND 14 (W2): rain Light/Heavy, sunshine, rainbow, AUTO cycle, seasons
import { buildETS2Look } from './city-ets2-look.js'; // ROUND 13 (W44)
import { createTrafficLightDriver } from './city-trafficlights.js'; // ROUND 13 (W47)
import { buildHelipad } from './city-helicopter.js'; // ROUND 13 (W1)
import { buildBoat } from './city-boat.js'; // ROUND 13 (W2)
import { buildParking } from './city-parking.js'; // ROUND 13 (W11)
import { buildShopGoods } from './city-shopgoods.js'; // ROUND 13 (W28)
import { buildLivingCity } from './city-livingcity.js'; // ROUND 14 (W25)
import { buildBanks } from './city-banks.js'; // ROUND 14 (W29): 4 banks + ATMs + banking/robbery/loan (M21–M22)
import { buildInfill } from './city-infill.js'; // R28B: empty-place frontage infill
import { buildRoadFixes } from './city-roadfixes.js'; // ROUND 13 (W22)

// Re-exported so existing importers keep working: characters.js and
// vehicles.js import makeBlobShadow from './world.js'; the smoke test
// imports makeEnvironment from './world.js'.
export { blobShadowTexture, makeBlobShadow, makeEnvironment };

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

// Playable bounds (whole connected map). Roads run to the map edge.
// ROUND 8 (map expansion): playable bounds extended ±215 -> ±430
// (avenues + ring road + boundary ring + lamps/trees extended in
// city-roads.js / city-nature.js; traffic lanes to ±425; minimap/big-map
// rescaled in index.html). Ground plane is 2400x2400, so no void past
// the edge.
const BOUNDS = { minX: -430, maxX: 430, minZ: -430, maxZ: 430, roadHalfWidth: 5 };

// Daylight occupies t in [0.25, 0.85] of the cycle (60% = 15 min of 25 min);
// the rest (40% = 10 min) is night. Sunset / sunrise transitions are the
// slow lerps between the keyframes below — never a hard cut.
let DAY_START = 0.25; // ROUND 14 (W7): moved by setSeason() (Winter 0.65 / Summer 0.9643 dayEnd)
let DAY_END = 0.85;
let DEFAULT_CYCLE_SECONDS = 1500; // 25 min total: day 15 min, night 10 min (Spring/Autumn; Summer 1680)

// Sky / light keyframes — ROUND 14 (W7): season-generated via seasonSkyKeys()
// (spring == the R13 table exactly). `t` is time of day in [0, 1].
// sky: scene background + fog colour. sun: colour of the single directional
// (sun by day, moon by night) light. hemi: hemisphere light intensity.
// lamps: 0 = lamps off (day), 1 = lamps fully on (night). windows: building
// emissive (gold window) intensity.
let SKY_KEYS = seasonSkyKeys('spring'); // ROUND 14 (W7): re-timed per season by setSeason(); spring == today's table exactly (harness §3 proves it)

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function rand(a = 0, b = 1) { return a + Math.random() * (b - a); } // ROUND 14 (W10 — FIX): no-arg rand() returned NaN (undefined + Math.random() * NaN) — every animal's angle/phase/speed/dir was NaN, so no fish or sea creature ever swam. Two-arg calls are unchanged; rand() is now Math.random().
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function lerpKeyframes(t, keys) {
  // Find the bracketing keyframes and lerp every numeric / colour field.
  let a = keys[keys.length - 1], b = keys[0];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const span = (b.t - a.t) || 1;
  const f = THREE.MathUtils.clamp((t - a.t) / span, 0, 1);
  const sky = new THREE.Color(a.sky).lerp(new THREE.Color(b.sky), f);
  const sun = new THREE.Color(a.sun).lerp(new THREE.Color(b.sun), f);
  return {
    sky,
    sun,
    sunI: THREE.MathUtils.lerp(a.sunI, b.sunI, f),
    hemi: THREE.MathUtils.lerp(a.hemi, b.hemi, f),
    lamps: THREE.MathUtils.lerp(a.lamps, b.lamps, f),
    windows: THREE.MathUtils.lerp(a.windows, b.windows, f),
  };
}

/* ------------------------------------------------------------------ */
/* createWorld                                                         */
/* ------------------------------------------------------------------ */

/* ROUND 13 (W12 — boot speed): the world build is split into chunks so
   the loading screen stays alive. The body below is a GENERATOR —
   buildWorldChunks — with `yield { frac, label }` at each chunk
   boundary. Build ORDER and every return field are identical to the old
   synchronous build; only the scheduling changed (nothing removed,
   nothing reordered, no quality change). Two thin wrappers drain it:
   - createWorld (sync): drains immediately, same behaviour as before —
     every existing caller/harness keeps working unchanged.
   - createWorldAsync (async): awaits a yield between chunks (default
     setTimeout(0), so the browser can paint the loading bar; pass
     opts.yieldFn to override, e.g. requestAnimationFrame) and calls
     opts.onProgress(frac, label) after each chunk, then onProgress(1,
     'City built'). index.html maps that onto setBootProgress.
   ROUND 14 (W27 — saturation): the 21 chunk yields alone do NOT keep
   the menu responsive — headless, one chunk runs up to ~2.1 s (Airstrip)
   and 1.7 s (Traffic, People), so on a ~10x slower CPU a single chunk
   is a 10–20 s main-thread block that input and paint queue behind.
   The multi-call chunks below therefore also `yield WORLD_BUILD_SLICE`
   between their sub-builder calls. A slice yield is NOT a progress
   event (the 21 chunk events + final 'City built' stay exactly as
   check-r13-w12-boot.mjs asserts) and does NOT consume opts.yieldFn
   (that harness asserts 21 counted yields); createWorldAsync answers
   it with a plain setTimeout(0), so the event loop — input, timers,
   paint — gets main-thread time between sub-calls. Build ORDER and
   every return field are still identical; only the scheduling changed.
   The single-call giants (buildPeople / buildNature / buildBuildings /
   buildFacades) cannot be sliced from here without changing their sync
   signatures, which other harnesses call directly — they are the
   residual worst slices (see r14-w27-notes.md), bounded by the build
   gate in index.html (no build runs during splash / select at all). */
export const WORLD_BUILD_SLICE = Object.freeze({ slice: true });
export const WORLD_BUILD_CHUNKS = [
  { frac: 0.10, label: 'Sky, lights & materials' },
  { frac: 0.20, label: 'Roads' },
  { frac: 0.30, label: 'Buildings' },
  { frac: 0.35, label: 'New districts' },
  { frac: 0.38, label: 'Interiors' },
  { frac: 0.42, label: 'Cricket & leisure' },
  { frac: 0.58, label: 'Trees, water & skyline' },
  { frac: 0.66, label: 'Street decoration' },
  { frac: 0.70, label: 'Parked vehicles' },
  { frac: 0.78, label: 'People' },
  { frac: 0.795, label: 'Animals' }, // ROUND 13 (W39) — W13: was missing from the constant (generator yields it)
  { frac: 0.81, label: 'Traffic' },
  { frac: 0.84, label: 'Hills' },
  { frac: 0.88, label: 'Beach, mountains & shops' },
  { frac: 0.885, label: 'River & bridges' }, // ROUND 13 (W21)
  { frac: 0.90, label: 'Sea View & beach life' }, // ROUND 13 (W30)
  { frac: 0.92, label: 'Airstrip & gates' },
  { frac: 0.925, label: 'Green Forest' }, // ROUND 13 (W31)
  { frac: 0.93, label: 'Rain, snow & puddles' }, // ROUND 13 (W41): label matches the generator yield
  { frac: 0.94, label: 'Merging geometry' },
  { frac: 0.98, label: 'Facades' },
];

export function* buildWorldChunks(scene, opts = {}) { // R14 W27: exported so the saturation harness can drive the generator directly and time each slice
  let cycleSeconds = opts.cycleDurationSeconds || DEFAULT_CYCLE_SECONDS; // ROUND 14 (W7): setSeason() recomputes it (Summer 1680 s) unless an explicit opts.cycleDurationSeconds override was given
  let autoWeather = opts.autoWeather !== false; // ROUND 13 (W41): setAutoWeather writes this let
  let timeOfDay = THREE.MathUtils.clamp(
    opts.startTimeOfDay !== undefined ? opts.startTimeOfDay : 0.90, 0, 1);
  let weather = ['rain', 'snow', 'sunshine'].includes(opts.weather) ? opts.weather : 'clear';
  let rainTarget = weather === 'rain' ? 1 : 0; // 0..1 rain strength (lerped)
  let rainAmount = rainTarget;
  let manualWeatherHold = 0; // seconds during which auto-weather stays off
  let rainToNight = false; // ROUND 12 (W9): after a rain mission ends, drift to night gradually (GTA 5 style)
  let dayNightMode = 'auto'; // ROUND 13 (W34): 'auto' | 'day' | 'night' — setDayNightMode(); locked modes freeze the clock
  let moonQualityLevel = 1; // ROUND 14 (W7): quality tier for moon shadows/stars (index.html applyQualityLevel forwards it)
  let shadowsEnabled = true; // ROUND 14 (W7): tracked by setShadowsEnabled (combined with MOON_SHADOW_TIERS in update())
  let moonFrameCount = 0; // ROUND 14 (W7): shadow-map frame skip counter
  let phaseFlip = null; // ROUND 13 (W34): { target, rate } while a mission-complete flip is drifting; null otherwise
  let snowTarget = 0; // ROUND 13 (W41): 0..1 snow strength (lerped) — mirrors rainTarget
  let snowAmount = 0; // ROUND 13 (W41): lerped; drives Points opacity + cover.applySnow()
  let autoRainTimer = rand(45, 120); // ROUND 14 (W2): RETIRED — kept so setWeather's zeroing still compiles; the AUTO cycle below owns auto weather now
  let autoRainLeft = 0; // seconds of auto rain remaining (retired with autoRainTimer)
  // ROUND 14 (W2) — rain intensity + quality cap + season + rainbow + AUTO cycle.
  let rainIntensity = normalizeRainIntensity(opts.rainIntensity); // 'light' | 'heavy', default 'heavy'
  let weatherQualityLevel = 1; // quality tier 0..3 for rain/snow caps (set by setRainQualityLevel / setSnowQualityLevel)
  let rainDrawn = 1400; // rain streaks actually drawn (tier cap x intensity; buffer stays 1400)
  let season = normalizeSeason(opts.season); // 'winter' | 'spring' | 'summer' | 'autumn', default 'spring' until W7 lands
  let seasonAuto = opts.seasonAuto !== false; // R28F W-1: Auto seasons rotate at dawn (index Season setting can lock manual)
  let rainbowAmount = 0; // lerped 0..1 — appears fast when rain ends, fades over ~75 s
  let rainbowTarget = 0; // 0..1 — 1 = rising to full, 0 = fading out
  let autoCyclePhase = 'sun'; // AUTO cycle phase: 'sun' | 'rain' | 'rainbow' | 'snow'
  let autoCycleTimeLeft = rand(240, 420); // seconds left in the current AUTO phase
  let nextRainDeadline = null; // R28I F1: elapsed-time deadline for next AUTO rain start (season-change-proof cadence)

  const group = new THREE.Group();
  group.name = 'GrandCity';
  scene.add(group);

  /* ---------- Merge buckets (HD/FPS round, owner order 29 Nov 2026) ----------
     Static geometry is merged per shared material so the renderer draws
     ~100 meshes instead of ~1,700 — the main lever that takes FPS from 20
     to 30–60. Rules: only STATIC meshes go in (nothing that moves or
     animates per-frame: no player, cars, NPCs, guards, police, neon signs,
     clouds, rain, water). A bucket is one material; every geometry in it
     must have the same attributes (position/normal/uv) and the same
     indexed-ness (boxes/cylinders/spheres/planes/cones are indexed;
     icosahedrons are NOT — they only ever share a bucket with each other).
     Shared animated materials (lamp heads, pools, facades) still work on
     merged meshes because the animation is on the material, not the mesh.
     bucketAdd clones the geometry and bakes the matrix into it. */
  const mergeBuckets = new Map(); // material -> { geos, castShadow, receiveShadow }
  function bucketAdd(material, geometry, matrix, opts = {}) {
    let b = mergeBuckets.get(material);
    if (!b) {
      b = { geos: [], castShadow: false, receiveShadow: false };
      mergeBuckets.set(material, b);
    }
    const g = geometry.clone();
    g.applyMatrix4(matrix);
    b.geos.push(g);
    if (opts.castShadow) b.castShadow = true;
    if (opts.receiveShadow) b.receiveShadow = true;
  }
  const _v3 = new THREE.Vector3();
  const _q4 = new THREE.Quaternion();
  const _e3 = new THREE.Euler();
  function xform(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e3.set(rx, ry, rz);
    _q4.setFromEuler(_e3);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), _q4.clone(), new THREE.Vector3(sx, sy, sz));
  }
  // Group transform (translate + rotY + uniform scale) composed with a
  // local transform — for parts built inside a rotated/scaled group
  // (houses, benches, carts, parked cars, traffic lights, street trees).
  function place(gx, gz, gry, gs, lx, ly, lz, lry = 0, sx = 1, sy = 1, sz = 1, lrx = 0, lrz = 0) {
    const g = new THREE.Matrix4().compose(
      new THREE.Vector3(gx, 0, gz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, gry, 0)),
      new THREE.Vector3(gs, gs, gs));
    _e3.set(lrx, lry, lrz);
    _q4.setFromEuler(_e3);
    const l = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz), _q4.clone(), new THREE.Vector3(sx, sy, sz));
    return g.multiply(l);
  }
  function flushMerges() {
    for (const [material, b] of mergeBuckets) {
      if (!b.geos.length) continue;
      const merged = mergeGeometries(b.geos, false);
      if (!merged) continue; // mixed indexed/non-indexed — skip, don't break
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = b.castShadow;
      mesh.receiveShadow = b.receiveShadow;
      group.add(mesh);
      for (const g of b.geos) g.dispose();
    }
    mergeBuckets.clear();
  }

  /* ---------- Sky, fog, lights (ONE shadow light only) ---------- */
  scene.background = new THREE.Color(0x05060f);
  if (scene.fog && scene.fog.isFogExp2) {
    scene.fog.color.set(0x05060f);
    scene.fog.density = 0.0060; // ROUND 8 (H): retuned night value; applyTimeOfDay re-sets it immediately
  } else {
    scene.fog = new THREE.FogExp2(0x05060f, 0.0060);
  }

  // HD: cooler blue sky fill so the lit side is warm and the shaded side
  // is cool blue — that warm/cool contrast is what the eye uses to read
  // 3D volume. Hemi intensity is lower by day (0.85 at noon) so the
  // sun's far side reads darker against the lit side.
  const hemi = new THREE.HemisphereLight(0x4a6a9a, 0x140a18, 0.25);
  group.add(hemi);

  // HD: faint cool fill light from the opposite side (no shadows) so
  // shadowed faces are never pure black. ROUND 3 (owner item 9): fill
  // 0.25 -> 0.15 — a weaker fill makes the sun's shadows read darker
  // and more real in DAY (strong key light vs weak fill = visible
  // character/bike/car/building shadows, not a flat wash).
  const fillLight = new THREE.DirectionalLight(0x8fb0ff, 0.15);
  fillLight.position.set(-60, 40, -60);
  group.add(fillLight);
  group.add(fillLight.target);

  // THE single shadow-casting light. Sun by day, moon by night — same light,
  // colour / intensity / position lerped by the day/night cycle.
  const sunMoon = new THREE.DirectionalLight(0x8fa8ff, 0.35);
  sunMoon.castShadow = true;
  sunMoon.shadow.mapSize.set(opts.shadowMapSize || 2048, opts.shadowMapSize || 2048);
  // HD: tight ±60 m frustum that FOLLOWS the player (setFocus) — ~17 px
  // per metre instead of ~8.5, and shadows exist everywhere on the map.
  // R31 perf: ortho +-60 -> +-45 m (NPC casters now stop at 35 m;
  // tighter frustum = sharper shadows for the same map size).
  sunMoon.shadow.camera.left = -45; sunMoon.shadow.camera.right = 45;
  sunMoon.shadow.camera.top = 45; sunMoon.shadow.camera.bottom = -45;
  sunMoon.shadow.camera.near = 1; sunMoon.shadow.camera.far = 320;
  sunMoon.shadow.bias = -0.002;
  sunMoon.shadow.normalBias = 0.02; // ROUND 4 (E): facade acne fix
  group.add(sunMoon);
  group.add(sunMoon.target);

  // Shadow focus: the player position the shadow frustum follows.
  // Snapped to whole texels so the shadows don't shimmer while moving.
  let focusX = 0, focusZ = 0;
  function setFocus(x, z) { focusX = x || 0; focusZ = z || 0; }
  function setShadowSize(n) {
    const s = [512, 1024, 2048, 4096].includes(n) ? n : 2048; // ROUND 13 (W28 G1 — lands WITH W43 Q2 only)
    if (sunMoon.shadow.mapSize.x !== s) {
      sunMoon.shadow.mapSize.set(s, s);
      if (sunMoon.shadow.map) { sunMoon.shadow.map.dispose(); sunMoon.shadow.map = null; }
    }
  }
  // MOBILE FIRST (item 9): Low quality turns the real shadow map OFF —
  // the biggest single GPU saving on a cheap phone (blob shadows stay).
  function setShadowsEnabled(on) {
    shadowsEnabled = !!on; // ROUND 14 (W7): combined with MOON_SHADOW_TIERS in update()
    sunMoon.castShadow = shadowsEnabled;
    if (!on && sunMoon.shadow.map) { sunMoon.shadow.map.dispose(); sunMoon.shadow.map = null; }
  }

  // A few small accent lights (NO shadows) for the neon mood, as in Test 1.
  const accentLights = [];
  function accentLight(color, x, y, z, intensity, distance) {
    const p = new THREE.PointLight(color, intensity, distance, 2);
    p.position.set(x, y, z);
    p.userData.base = intensity; // night-time base; scaled by lamp level
    group.add(p);
    accentLights.push(p);
    return p;
  }
  accentLight(0xff2d95, -7, 5, -18, 34, 38);   // downtown pink
  accentLight(0x00e5ff, 7, 5, 22, 34, 38);     // downtown cyan
  accentLight(0xffd27a, -125, 6, 0, 26, 34);   // bazaar warm gold
  accentLight(0x00e5ff, 130, 6, -14, 26, 36);  // mall cyan

  /* ---------- DAY VIEW: sun + moon discs, drifting clouds ---------- */
  // Sprites always face the camera, so the sun / moon read clearly in the
  // sky from any angle. Opacity follows the day/night cycle.
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,250,210,1)', 'rgba(255,210,90,0.55)'),
    transparent: true, opacity: 1, depthWrite: false, fog: false,
  }));
  sunSprite.scale.set(55, 55, 1);
  group.add(sunSprite);
  // ROUND 12 (W4 — visible sun): the glow sprite above is haze, not a sun.
  // A crisp bright DISC (solid core + hard edge, faint halo) rides the
  // same arc as the glow and the shadow light, so the player sees a real
  // sun in the daytime sky — and the sunlight comes FROM the disc (all
  // three share the one sunDirVec). Day only; the moon keeps its
  // glow-only look at night.
  const sunDiscTexture = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,252,240,1)');
    grad.addColorStop(0.30, 'rgba(255,246,214,1)');
    grad.addColorStop(0.36, 'rgba(255,236,170,0.9)');
    grad.addColorStop(0.55, 'rgba(255,214,110,0.35)');
    grad.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunDiscTexture,
    transparent: true, opacity: 1, depthWrite: false, fog: false,
    toneMapped: false, // stays bright under ACES — it IS the sun
  }));
  sunDisc.scale.set(26, 26, 1); // ~3.9° across at 380 m — clearly visible
  group.add(sunDisc);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(235,240,255,1)', 'rgba(160,180,255,0.45)'),
    transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
  moonSprite.scale.set(34, 34, 1);
  group.add(moonSprite);
  // ROUND 13 (W34 — real-world rule): the moon was glow-only — a
  // placeholder blob for a night sky. A real moon has a visible DISC
  // with maria, so it gets one like the sun's: procedural canvas disc
  // (same builder pattern as sunDisc, zero download, zero size cost).
  // Scale 30 @ 380 m ≈ 4.5° across. Rides the compressed arc (P2); the
  // old glow sprite stays as its halo.
  // ROUND 14 (W7): detailed cratered moon disc (256 px, 9 maria +
  // 14 rimmed craters) — replaces the W34 128 px disc. Same scale
  // (30 @ 380 m), same sprite, same opacity handling.
  const moonDiscTexture = buildMoonDiscTexture();
  const moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonDiscTexture,
    transparent: true, opacity: 0, depthWrite: false, fog: false,
    toneMapped: false, // stays bright under ACES — it IS the moon
  }));
  moonDisc.scale.set(30, 30, 1);
  group.add(moonDisc);

  // Low-poly clouds: white flattened puffs drifting slowly across the sky.
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.85, fog: false,
  });
  const cloudPuffGeo = new THREE.SphereGeometry(1, 10, 8);
  const clouds = [];
  function addCloud(x, y, z, s) {
    const cloud = new THREE.Group();
    const puffs = [[0, 0, 0, 6], [5, -0.6, 1, 4.2], [-5, -0.5, -0.5, 4.5], [1.5, 1, -1, 3.6]];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(pr, pr * 0.45, pr * 0.8);
      cloud.add(puff);
    }
    cloud.position.set(x, y, z);
    cloud.scale.setScalar(s);
    cloud.userData.drift = rand(0.8, 1.8); // m/s across the sky
    group.add(cloud);
    clouds.push(cloud);
  }
  for (let i = 0; i < 10; i++) {
    addCloud(rand(-450, 450), rand(55, 95), rand(-450, 450), rand(0.8, 1.6));
  }

  /* ---------- Shared materials / geometries (city-shared.js) ---------- */
  // One shared set for the whole city — created here so the day/night
  // update loop mutates THESE instances (facade emissive, lamp heads,
  // road wetness). Builders receive them via ctx.mats.
  const {
    facadeMats, boxGeo, lampPoleGeo, lampHeadGeo,
    lampPoleMat, lampHeadMat, lampHeadDim, lampHeadLit,
    poleMat, trunkMat, palmLeafMat, treeLeafMat,
    roofMat, houseWallMats, warmWindowMat, darkWindowMat,
    roadTex, roadMats, roadMaterial,
    sidewalkTex, sidewalkMat,
    curbMat, poolTex, poolMat, poolGeo,
    groundMats, roofMats, surfaceMats, // ROUND 8 (Worker H): new photo palettes for district builders
  } = createCityMaterials();
  // CITY ROUND Step A: A's towers carry their own facade materials —
  // day/night drives their emissive too (assigned at the Step A call).
  let dayNightFacadeMats = facadeMats;

  // DAY-GLOW FIX: warmWindowMat is an unlit gold material — without this
  // it glowed gold at noon. Day = dark window glass, night = lit gold.
  // (Shared instance, so this also fixes worker A's house windows.)
  const warmWindowDay = new THREE.Color(0x2a3548);
  const warmWindowNight = new THREE.Color(0xffd27a);

  // ROUND 4 (Worker E — HD lighting): HDRI-backed PMREM env (1K CC0 HDRI,
  // procedural fallback if it fails/offline). buildEnvironment sets
  // scene.environment immediately from the procedural envs, then swaps in
  // the HDRI day env when it loads. Only when the caller passes its
  // renderer (the browser does; headless tests skip it).
  // Two baked envs (day + night) — applyTimeOfDay swaps them at dusk/dawn.
  let dayEnv = null, nightEnv = null, hdEnv = null;
  if (opts.renderer) {
    try {
      hdEnv = buildEnvironment(opts.renderer, scene, {
        hdrUrl: './assets/textures/kloppenheim_06_puresky_1k.hdr',
        // ROUND 11 (W1): Low tier skips the 1.17 MB HDRI download + PMREM
        // bake entirely — the procedural envs are the day/night envs.
        forceProcedural: !!opts.forceProcedural,
        onReady: ({ source }) => { if (source === 'hdri' && hdEnv) dayEnv = hdEnv.day; },
      });
      dayEnv = hdEnv.day; nightEnv = hdEnv.night;
    } catch (e) { /* keep going without env */ }
  }


  /* ---------- Neon signs ---------- */
  const neonSignMats = []; // flickered subtly at night
  function addSign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    const tex = signTexture(text, color, subText);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.FrontSide, toneMapped: false,
    });
    neonSignMats.push(mat);
    // ROUND 8 FIX (mirrored signs): a DoubleSide plane reads backwards
    // from its back face ("GARAGE" -> "EGARAG" from the street side).
    // Two FrontSide planes back-to-back, 0.04 m apart, read correctly
    // from BOTH sides; merged into ONE mesh so the mesh count is flat.
    const gA = new THREE.PlaneGeometry(w, (w * 96) / 256);
    gA.translate(0, 0, 0.02);
    const gB = new THREE.PlaneGeometry(w, (w * 96) / 256);
    gB.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI));
    gB.translate(0, 0, -0.02);
    const merged = mergeGeometries([gA, gB], false);
    gA.dispose(); gB.dispose();
    const sign = new THREE.Mesh(merged, mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    group.add(sign);
    return sign;
  }

  /* ---------- Neon reflection streaks (ROUND 11 W5 — logo-video look) --
     The logo video's signature is the wet asphalt: long pink / cyan /
     amber smears under the neon, stretched along the street. Real
     planar reflections are far too heavy for a phone browser, so these
     are faked the cheap way: flat additive gradient planes lying on
     the road (y 0.03 — above the asphalt, below the wheels), one
     merged mesh per colour (3 draw calls, 12 planes, 24 tris total).
     Opacity follows the night level (0 by day, full at night, a bit
     stronger in rain); the quality gate (setNeonStreaksEnabled,
     Medium+ only) keeps Low lean. */
  const STREAK_SPOTS = [
    // [x, z, length, width, colourIndex] — along the Downtown avenue,
    // under the building neon on both sides.
    [-7.5, -110, 12, 1.2, 0], [7.5, -95, 9, 1.0, 1], [-7.5, -70, 14, 1.4, 2],
    [7.5, -45, 10, 1.1, 0], [-7.5, -20, 11, 1.2, 1], [7.5, 5, 13, 1.5, 2],
    [-7.5, 30, 9, 1.0, 0], [7.5, 55, 12, 1.3, 1], [-7.5, 80, 10, 1.1, 2],
    [7.5, 105, 14, 1.4, 0], [-7.5, 125, 9, 1.0, 1], [7.5, -125, 11, 1.2, 2],
  ];
  const streakTex = (() => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 128;
    const g = c.getContext('2d');
    const vg = g.createLinearGradient(0, 0, 0, 128);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.5, 'rgba(255,255,255,1)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = vg; g.fillRect(0, 0, 32, 128);
    g.globalCompositeOperation = 'destination-in';
    const hg = g.createLinearGradient(0, 0, 32, 0);
    hg.addColorStop(0, 'rgba(255,255,255,0)');
    hg.addColorStop(0.5, 'rgba(255,255,255,1)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hg; g.fillRect(0, 0, 32, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const streakMats = [];
  const streakMeshes = [];
  let streaksEnabled = true; // default ON; applyQualityLevel turns it off on Low
  function setNeonStreaksEnabled(on) {
    streaksEnabled = !!on;
    for (const m of streakMeshes) m.visible = streaksEnabled;
  }
  // ROUND 11 (W1 — Low-tier quality scaling): denser fog + no rain
  // particles on Low. Fog is re-set every frame by applyTimeOfDay, so
  // a one-off scene.fog.density write would not stick — the multiplier
  // lives here and applyTimeOfDay applies it. Rain is an ambient
  // particle effect (1 draw call + a 1400-point CPU update while it
  // rains); on Low the auto-rain roll never fires and rainTarget stays
  // 0, so no streaks ever fall. The weather system itself stays (a
  // manual rain pick still thickens the fog to the rain value).
  let fogScale = 1;
  function setFogScale(m) { fogScale = Math.max(0.5, Math.min(2.5, (typeof m === 'number' && isFinite(m)) ? m : 1)); }
  function getFogScale() { return fogScale; }
  let rainEnabled = true;
  function setRainEnabled(on) {
    rainEnabled = !!on;
    if (!rainEnabled) { rainTarget = 0; rainAmount = 0; rain.visible = false; }
    applyRainDraw(); // ROUND 14 (W2): Low re-enables the drawn cap on the way back up
  }
  function getRainEnabled() { return rainEnabled; }
  // ONE merged mesh for all 12 streaks (1 draw call, not 3): each
  // plane's vertices carry its neon colour (vertexColors), so pink /
  // cyan / amber share one white-gradient material. Mesh count matters
  // — the R9 buildings check bounds it (<= 683).
  {
    const geos = [];
    for (const [sx, sz, len, w, cIdx] of STREAK_SPOTS) {
      const g = new THREE.PlaneGeometry(w, len);
      g.rotateX(-Math.PI / 2);
      g.translate(sx, 0.03, sz);
      const col = new THREE.Color([0xff2d95, 0x00b8c9, 0xffb020][cIdx]);
      const n = g.attributes.position.count;
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geos.push(g);
    }
    const mat = new THREE.MeshBasicMaterial({
      map: streakTex, vertexColors: true,
      transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    });
    streakMats.push(mat);
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.renderOrder = 1; // above the road, below cars
    group.add(mesh);
    streakMeshes.push(mesh);
  }

  /* ---------- Districts (moved up: ctx needs them) ---------- */
  const districts = {
    downtown: { name: 'Downtown', center: new THREE.Vector3(0, 0, 0), radius: 70, unlocked: true },
    bazaar: { name: 'Bazaar', center: new THREE.Vector3(-125, 0, 0), radius: 45, unlocked: false },
    beach: { name: 'Beach', center: new THREE.Vector3(0, 0, 145), radius: 50, unlocked: false },
    mall: { name: 'Shopping Mall', center: new THREE.Vector3(130, 0, 0), radius: 45, unlocked: false },
    village: { name: 'Village', center: new THREE.Vector3(0, 0, -145), radius: 50, unlocked: false },
    // ROUND 8 (map expansion): 5 new districts. Centres/radii/spawns
    // are REGISTERED here only — the district CONTENT is built by
    // another worker in a new module; nothing here calls any new builder.
    airport: { name: 'Airport', center: new THREE.Vector3(145, 0, -195), radius: 55, unlocked: false },
    university: { name: 'University', center: new THREE.Vector3(-280, 0, -280), radius: 60, unlocked: false },
    port: { name: 'Port', center: new THREE.Vector3(360, 0, 0), radius: 60, unlocked: false },
    stadium: { name: 'Stadium', center: new THREE.Vector3(280, 0, 280), radius: 55, unlocked: false },
    industrial: { name: 'Industrial', center: new THREE.Vector3(-300, 0, 280), radius: 60, unlocked: false },
  };

  const spawnOffsets = {
    downtown: new THREE.Vector3(0, 0, -8), // same start as Test 1 (Arslan)
    bazaar: new THREE.Vector3(-125, 0, 0),
    beach: new THREE.Vector3(0, 0, 108),
    mall: new THREE.Vector3(130, 0, 8),
    village: new THREE.Vector3(0, 0, -145),
    airport: new THREE.Vector3(145, 0, -170),
    university: new THREE.Vector3(-280, 0, -260),
    port: new THREE.Vector3(340, 0, 0),
    stadium: new THREE.Vector3(266, 0, 246), // ROUND 13 (W11): new concourse centre
    industrial: new THREE.Vector3(-280, 0, 280),
  };

  /* ---------- City builder context (city round, CITY-PLAN.md §4) ----------
     Frozen interface for the 5 city workers. Each builder receives this
     object and adds its area to ctx.group. BOUNDS / DISTRICTS / SPAWN /
     ZONES are frozen facts — builders must not move them. The live
     `districts` object above IS the game's districts (same reference). */
  const ctx = {
    scene,
    group,
    THREE,
    rand,
    pick,
    bucketAdd,
    xform,
    place,
    boxGeo,
    mats: {
      facadeMats, lampPoleGeo, lampHeadGeo,
      lampPoleMat, lampHeadMat, lampHeadDim, lampHeadLit,
      poleMat, trunkMat, palmLeafMat, treeLeafMat,
      roofMat, houseWallMats, warmWindowMat, darkWindowMat,
      roadTex, roadMats, roadMaterial,
      sidewalkTex, sidewalkMat,
      curbMat, poolTex, poolMat, poolGeo,
      groundMats, roofMats, surfaceMats, // ROUND 8 (Worker H): photo palettes for district builders
    },
    tex: {
      facadeTexture, signTexture, roadTexture, awningTexture,
      waterTexture, rainStreakTexture, glassTexture, sidewalkTexture,
      npcFaceTexture, blobShadowTexture, oneWayTexture,
    },
    addSign,
    makeBlobShadow,
    // ROUND 14 (W5): preloaded GLB scenes for modules that build
    // synchronously (city-roads.js traffic lights, city-nature.js
    // avenue trees): { 'assets/...glb': scene }. The browser leaves
    // this unset (those modules read the shared furniture cache,
    // populated by the index.html preload); the Node harness passes
    // file-loaded scenes here because its loader cannot fetch
    // page-relative paths. A module falls back to procedural when its
    // file is absent from both.
    cachedGLBs: opts.cachedGLBs || null,
    // ROUND 7: preloaded real-human character GLBs (index.html ->
    // createWorld opts -> ctx -> buildPeople). Null = procedural NPCs.
    characters: opts.characters || null,
    lampLights: [],
    BOUNDS,
    DISTRICTS: {
      downtown: { center: [0, 0], radius: 70 },
      bazaar: { center: [-125, 0], radius: 45 },
      beach: { center: [0, 145], radius: 50 },
      mall: { center: [130, 0], radius: 45 },
      village: { center: [0, -145], radius: 50 },
      // ROUND 8: 5 new districts (content built by another worker).
      airport: { center: [145, -195], radius: 55 },
      university: { center: [-280, -280], radius: 60 },
      port: { center: [360, 0], radius: 60 },
      stadium: { center: [280, 280], radius: 55 },
      industrial: { center: [-300, 280], radius: 60 },
    },
    SPAWN: {
      downtown: [0, -8], bazaar: [-125, 0], beach: [0, 108],
      mall: [130, 8], village: [0, -145],
      airport: [145, -170], university: [-280, -260], port: [340, 0],
      stadium: [266, 246], industrial: [-280, 280], // ROUND 13 (W11): stadium link/approach point moved with the bowl
    },
    ZONES: { safehouse: [-9, 72] }, // index.html zones — never move these
    BUDGETS: { sceneTris: 100000, drawCalls: 250, playerTris: 1800, texturesMB: 16 },
  };

  yield { frac: 0.10, label: 'Sky, lights & materials' }; // ROUND 13 (W12): chunk 1

  /* ---------- CITY ROUND, Step B (ROADS) ---------- */
  // Replaces the inline ground / roads / sidewalks / curbs / crosswalks /
  // traffic lights / road signs / dirt paths / boardwalk above (deleted).
  // buildRoads registers its road materials in ctx.mats.roadMats, so the
  // rain wet-look lerp in applyWeather keeps working unchanged.
  // ROUND 2 (B): buildRoads also returns pole/sign/boundary colliders.
  const roadBuild = buildRoads(ctx); // ROUND 13 (W41 §3): keep the whole return — snow cover needs its ground/sidewalk mats
  const { trafficLights: tlMats, trafficLightsB: tlMatsB, colliders: roadColliders, counts: roadCounts } = roadBuild;
  yield { frac: 0.20, label: 'Roads' }; // ROUND 13 (W12): chunk 2
  // Traffic-light cycling (old lights were static green — now all 8
  // junctions cycle together: green 6 s -> amber 1.5 s -> red 6 s).
  let tlTimer = 0;
  // ROUND 13 (W47): one driver paints BOTH phase groups from the shared
  // timer (A green 6 s -> amber 1.5 s -> red 6 s, B opposite) with off
  // lamps at 0.06. Replaces setTlDot (retired) + the A-only cycle block.
  const tlDriver = createTrafficLightDriver(tlMats, tlMatsB);

  /* ---------- CITY ROUND, Step A (BUILDINGS) ---------- */
  // Replaces the inline Downtown / Bazaar / Beach cafes / Mall / Village
  // houses / street shops above (deleted). Water + palms + village trees
  // + skyline stay inline — worker C replaces those at Step C.
  const bResult = buildBuildings(ctx);
  // Collision (owner §10.1): A's 119 building AABBs. D's parked-car
  // colliders merge into this same array at Step D; index.html wires
  // world.resolveCollision() after Step D.
  const allColliders = [...bResult.colliders];
  // ROUND 2 (B): merge the road pole/sign/boundary colliders.
  if (roadColliders) allColliders.push(...roadColliders);
  yield { frac: 0.30, label: 'Buildings' }; // ROUND 13 (W12): chunk 3
  // ROUND 9 (W) — slide + unstuck, tracked per caller. The player,
  // the car/bike and the plane each pass their own persistent position
  // object, so a WeakMap keyed on that object keeps one record per
  // caller with NO signature change (index.html still calls
  // resolveCollision(pos, r)).
  // SLIDE: the push-out only removes the penetrating component, so the
  // parallel component survives — a caller driving diagonally into a
  // wall slides along it instead of sticking. A 3rd pass keeps
  // corner pockets (two walls meeting) from re-trapping it.
  // UNSTUCK: if a caller is blocked (a hit) while barely moving for
  // ~90 straight calls (~1.5 s at 60 fps — i.e. no movement DESPITE
  // pushing), nudge it out along the last push-out direction by
  // r + 0.5 m. Rotation/position otherwise untouched, never a
  // teleport. A caller sliding along a wall DOES move, so it never
  // triggers; a caller standing still with no input gets no hit, so
  // it never triggers either.
  const _stuckTrack = new WeakMap();
  // ROUND 14 (W12 — swimming): while the player swims, the sea + lake
  // water AABBs are skipped (the player is IN the water, not walking
  // on it). Every other collider still applies, and the river AABBs
  // are NEVER in this set (no river swimming — a swimmer is stopped
  // at the river mouth exactly like a walker at the shore).
  // setSwimming is a world-level flag because resolveCollision is
  // shared by the player (walk), the car and the plane — but it is
  // only ever ON while the player swims on foot (index.html clears
  // it the moment the mode leaves 'walk'), so no vehicle is affected.
  let swimming = false;
  const swimWaterColliders = new Set();
  function setSwimming(on) { swimming = !!on; }
  function resolveCollision(pos, r) {
    // Circle-vs-AABB push-out, least-penetration axis, 3 passes.
    // Mutates pos.x / pos.z in place; returns true on any hit.
    let hit = false;
    let lastPushX = 0, lastPushZ = 0; // unit push-out direction of the last push
    for (let p = 0; p < 3; p++) {
      for (const c of allColliders) {
        if (swimming && swimWaterColliders.has(c)) continue; // ROUND 14 (W12): in the water
        const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - cx, dz = pos.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          lastPushX = dx / d; lastPushZ = dz / d;
          pos.x = cx + lastPushX * r;
          pos.z = cz + lastPushZ * r;
        } else {
          const pl = pos.x - c.minX, pr = c.maxX - pos.x;
          const pt = pos.z - c.minZ, pb = c.maxZ - pos.z;
          const m = Math.min(pl, pr, pt, pb);
          if (m === pl) { pos.x = c.minX - r; lastPushX = -1; lastPushZ = 0; }
          else if (m === pr) { pos.x = c.maxX + r; lastPushX = 1; lastPushZ = 0; }
          else if (m === pt) { pos.z = c.minZ - r; lastPushX = 0; lastPushZ = -1; }
          else { pos.z = c.maxZ + r; lastPushX = 0; lastPushZ = 1; }
        }
      }
    }
    let rec = _stuckTrack.get(pos);
    if (!rec) { rec = { x: pos.x, z: pos.z, blocked: 0 }; _stuckTrack.set(pos, rec); }
    const moved = Math.hypot(pos.x - rec.x, pos.z - rec.z);
    if (hit && moved < 0.02 && (lastPushX !== 0 || lastPushZ !== 0)) {
      if (++rec.blocked >= 90) {
        pos.x += lastPushX * (r + 0.5);
        pos.z += lastPushZ * (r + 0.5);
        rec.blocked = 0;
      }
    } else {
      rec.blocked = 0; // sliding along a wall, or no hit: not stuck
    }
    rec.x = pos.x; rec.z = pos.z;
    return hit;
  }
  // A's towers use their OWN lighter facade palette (not the shared
  // facadeMats) — their emissive must follow day/night too, or the
  // windows would glow at noon.
  dayNightFacadeMats = [...facadeMats, ...bResult.facadeMats];
  // ROUND 8 (Worker B1): 5 new districts — airport, university, port,
  // stadium, industrial. Content for the districts registered above.
  const newDistrictsResult = buildNewDistricts(ctx);
  allColliders.push(...newDistrictsResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W11): parking pads (colliders empty today).
  const parkingResult = buildParking(ctx);
  if (parkingResult.colliders) allColliders.push(...parkingResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...newDistrictsResult.facadeMats];
  yield { frac: 0.35, label: 'New districts' }; // ROUND 13 (W12): chunk 4
  // ROUND 8 (Worker B2): enterable interiors — restaurant, 4 own houses,
  // big market hall, library; cloth shop is a zone only (room already exists).
  const interiorsResult = buildInteriors(ctx);
  allColliders.push(...interiorsResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W3): 2 hospitals + police station (before traffic — W15
  // rescue reads civicResult.civic.hospital below).
  const civicResult = buildCivic(ctx);
  allColliders.push(...civicResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...civicResult.facadeMats];
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W30): police team (1 officer + 6 constables) at the police
  // station — figures only, no new colliders (team adds none).
  const policeTeamResult = buildPoliceTeam(ctx);
  allColliders.push(...policeTeamResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W4): weapon shop at Shop Row east end (268,20).
  const weaponShopResult = buildWeaponShop(ctx);
  allColliders.push(...weaponShopResult.colliders);
  yield { frac: 0.38, label: 'Interiors' }; // ROUND 13 (W12): chunk 5
  // ROUND 12 (W7): cricket ground + cinema + park + bazaar extras.
  const cricketResult = buildCricketGround(ctx);
  allColliders.push(...cricketResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  const leisureResult = buildLeisure(ctx);
  allColliders.push(...leisureResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W20): farm + tractor yard (north-west, by the village).
  const specialResult = buildFarm(ctx);
  allColliders.push(...specialResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...cricketResult.facadeMats, ...leisureResult.facadeMats];
  // NIGHT (Expansion 4): register B2's lit-window material for day/night.
  dayNightFacadeMats = [...dayNightFacadeMats, ...interiorsResult.facadeMats];
  yield { frac: 0.42, label: 'Cricket & leisure' }; // ROUND 13 (W12): chunk 6
  // STEP C (city round): nature — trees, palms, skyline, lamps, benches, bus stop, carts, water.
  const natureResult = buildNature(ctx);
  let waterTex = natureResult.waterTex; // beach shimmer in update() uses this
  // ROUND 2 (coordinator integration): merge C's 216 prop colliders
  // (trees, lamp poles, benches, carts, bus stop, planters, bins,
  // bollards) into world.colliders, and sync the skyline windows with
  // the day/night loop (dim at noon, lit at night).
  allColliders.push(...natureResult.colliders);
  yield { frac: 0.58, label: 'Trees, water & skyline' }; // ROUND 13 (W12): chunk 7 (biggest step)
  // ROUND 12 (W11): street decoration — ring-road lamps/trees, benches,
  // bins, planters, bus stops, billboards, cones, flags.
  const decorResult = buildDecor(ctx);
  allColliders.push(...decorResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W5, W32 PS-10): real street/beach/village/port/sports
  // prop GLBs — colliders registered synchronously (the GLBs load in
  // the background; a failed load leaves the spot empty but solid).
  const streetPropsResult = buildStreetProps(ctx);
  allColliders.push(...streetPropsResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W44): roundabout greenery + construction scaffolding.
  const ets2Result = buildETS2Look(ctx);
  if (ets2Result.colliders) allColliders.push(...ets2Result.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W22): additive road fixes (bridge centre line + mirrored stop lines).
  const roadFixesResult = buildRoadFixes(ctx, roadCounts.crosswalksList);
  allColliders.push(...roadFixesResult.colliders);
  if (natureResult.skyWinMat) dayNightFacadeMats = [...dayNightFacadeMats, natureResult.skyWinMat];
  yield { frac: 0.66, label: 'Street decoration' }; // ROUND 13 (W12): chunk 8
  // STEP D (city round): parked vehicles — 52 cars + 4 bikes; colliders merged.
  const parkedResult = buildParkedVehicles(ctx);
  allColliders.push(...parkedResult.colliders);
  yield { frac: 0.70, label: 'Parked vehicles' }; // ROUND 13 (W12): chunk 9
  // STEP E (city round): people — 45 NPCs (28 + 17 density) with separation.
  const peopleResult = buildPeople(ctx);
  const npcs = peopleResult.npcs;
  yield { frac: 0.78, label: 'People' }; // ROUND 13 (W12): chunk 10
  // ROUND 11 (W1 — split preload): upgrade procedural NPCs to their
  // skinned rigs as the NPC GLBs arrive in the background. Safe to call
  // any time (before the world exists the caller guards it); returns
  // how many NPCs were upgraded by THIS call. `clips` may be null when
  // the Mixamo clips have not loaded yet — the NPC upgrades anyway and
  // the boot clip attach (which runs after the clips load) covers it.
  function upgradeNPCs(characters, clips) {
    let upgraded = 0;
    for (const n of npcs) {
      try { if (upgradeNPCToSkinned(n, characters, clips, ctx.makeBlobShadow)) upgraded++; } catch (e) { /* one bad NPC never breaks the rest */ }
    }
    return upgraded;
  }
  // ROUND 33 (W02): same as upgradeNPCs, for the Vinish humans — the
  // NPCs marked with a vinishRole at build time (real child, shopkeeper,
  // rotating walkers/browsers) swap to their Vinish GLB + own clips.
  // Safe to call any time; returns how many NPCs were upgraded by THIS call.
  function upgradeNPCsToVinish(vinishGLBs) {
    let upgraded = 0;
    for (const n of npcs) {
      try { if (upgradeNPCToVinish(n, vinishGLBs, ctx.makeBlobShadow)) upgraded++; } catch (e) { /* one bad NPC never breaks the rest */ }
    }
    return upgraded;
  }
  // ROUND 13 (W39): animals — dogs, cats, birds (lazy GLB load in background).
  const animalsResult = buildAnimals(ctx);
  yield { frac: 0.795, label: 'Animals' }; // ROUND 13 (W39): chunk 10.5
  // STEP F (city round): moving traffic — 6 cars on the avenues (ignore lights in v1, stated).
  // ROUND 14 (W5): opts.trafficLoadGLB injects the GLB loader for the
  // traffic bake (the Node harness passes a file-based loader; the
  // browser passes nothing and the shared furniture cache is used).
  const trafficResult = createTraffic(ctx, { loadGLB: opts.trafficLoadGLB });
  // ROUND 2 (tram, research §5.2 #4): merge the tram shelter-post colliders.
  if (trafficResult.colliders) allColliders.push(...trafficResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W15): ambulance + accident rescue (hospitals from W3 civic above).
  const rescueResult = createRescueSystem(ctx, { hospitals: civicResult ? civicResult.civic.hospital : undefined });
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W19): fire + garbage trucks. playerTruckProvided:true —
  // index.html spawns the drivable trucks, so the system skips its duplicate.
  const utilityResult = createUtilitySystem(ctx, { playerTruckProvided: true });
  if (utilityResult.colliders) allColliders.push(...utilityResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W17): train + elevated metro.
  const railResult = createRailSystem(ctx);
  if (railResult.colliders) allColliders.push(...railResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W33): sidewalks, crossings, ped signals (dedupe vs road crosswalks).
  const pedestrianResult = buildPedestrian(ctx, roadCounts ? roadCounts.crosswalksList : undefined);
  if (pedestrianResult.colliders) allColliders.push(...pedestrianResult.colliders);
  yield { frac: 0.81, label: 'Traffic' }; // ROUND 13 (W12): chunk 11
  // STEP G (city round, GTA 5 mountain-highway reference): horizon hills + roadside dry grass.
  const hillsResult = buildHills(ctx);
  yield { frac: 0.84, label: 'Hills' }; // ROUND 13 (W12): chunk 12
  // ROUND 12 (W8): sea/beach extension + mountains + shop row.
  const terrainResult = buildTerrain(ctx);
  allColliders.push(...terrainResult.colliders);
  yield { frac: 0.88, label: 'Beach, mountains & shops' }; // ROUND 13 (W12): chunk 13
  // ROUND 15 (W5): Murree snow village — 12 pitched-roof houses, paved
  // roads + berms, 2 snowplows, pines/lamps/drifts at the foot of Grand
  // Peak (NE corner, x 300..370, z -370..-300 — surveyed clear of the
  // cricket ground, the USA runway strip and the M11 trail). Static
  // geometry merges into the world buckets; plows + smoke animate via
  // villageResult.update in the update loop below.
  const villageResult = createSnowVillage({
    THREE, group, bucketAdd,
    terrainHeight: terrainResult.terrainHeight, addSign,
  });
  allColliders.push(...villageResult.colliders);
  yield WORLD_BUILD_SLICE; // R15 W5: slice between sub-calls, not a progress event
  // ROUND 13 (W21): Grand River + 3 bridges.
  const riverResult = buildRiver(ctx);
  allColliders.push(...riverResult.colliders);
  yield { frac: 0.885, label: 'River & bridges' }; // ROUND 13 (W21)
  // ROUND 14 (W10): Grand Lake (-120,268) — 70x34 m water + fish + jetty.
  const lakeResult = buildLake(ctx);
  allColliders.push(...lakeResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W14): Jamia Masjid Grand City (65,-60) — mosque + prayer
  // hall + praying NPCs (colliders merged, same as the lake above).
  const mosqueResult = buildMosque(ctx);
  allColliders.push(...mosqueResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...mosqueResult.facadeMats];
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W28): Greater Iqbal Park + Minar-e-Pakistan (-150,-220) —
  // tapering tower + waving Pakistani flag + lawns/paths/trees (colliders
  // merged, same as the mosque above).
  const minarResult = buildMinar(ctx);
  allColliders.push(...minarResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...minarResult.facadeMats];
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // R28 W28A: Airport Family Park (-150,329), second park near South
  // Airport, no Minar (colliders merged, same as the Minar park above).
  const secondParkResult = buildSecondPark(ctx);
  allColliders.push(...secondParkResult.colliders);
  yield WORLD_BUILD_SLICE;
  // R31: Margalla Hills + Pass (north strip z -410..-300) — big green
  // mountains, the 724 m continuous through-road (owner order 6 Dec
  // 01:14 — the spiral roads were rejected as undrivable), Margalla
  // Town, and the three mosques (Faisal + white/green dome). Colliders
  // merged, same as the park above. The exposed terrainHeight below
  // is combinedTerrainHeight (Grand Peak + Margalla) so cars/players
  // ride the pass; the snow village + Murree snow above keep the
  // Grand-Peak-only height (they sit on Grand Peak, not Margalla).
  const margallaResult = buildMargallaHills(ctx);
  allColliders.push(...margallaResult.colliders);
  yield WORLD_BUILD_SLICE;
  const margallaTownResult = createMargallaTown(ctx);
  allColliders.push(...margallaTownResult.colliders);
  yield WORLD_BUILD_SLICE;
  const faisalMosqueResult = buildFaisalMosque(ctx);
  allColliders.push(...faisalMosqueResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...faisalMosqueResult.facadeMats];
  yield WORLD_BUILD_SLICE;
  const whiteDomeMosqueResult = buildWhiteDomeMosque(ctx);
  allColliders.push(...whiteDomeMosqueResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...whiteDomeMosqueResult.facadeMats];
  yield WORLD_BUILD_SLICE;
  const greenDomeMosqueResult = buildGreenDomeMosque(ctx);
  allColliders.push(...greenDomeMosqueResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...greenDomeMosqueResult.facadeMats];
  yield WORLD_BUILD_SLICE;
  // ROUND 13 (W30): Sea View promenade + beach life (benches, lamps,
  // signs, snack cart, café set, umbrellas + 8 beachgoers).
  const beachLifeResult = buildBeachLife(ctx);
  allColliders.push(...beachLifeResult.colliders);
  yield { frac: 0.90, label: 'Sea View & beach life' }; // ROUND 13 (W30): chunk 14
  // ROUND 13 (W2): drivable boat + jet ski moored at Grand Beach.
  const boatResult = buildBoat(ctx);
  allColliders.push(...boatResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W18): ferry + piers + drivable yacht at Grand Beach.
  const shipsResult = buildShips(ctx);
  allColliders.push(...shipsResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W5): fuel pumps — Grand Fuel (58,56) + City Petrol (60,276).
  const fuelResult = buildFuelPumps(ctx);
  allColliders.push(...fuelResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W6): gym + barber + tattoo shops (north side, EW avenue).
  const styleResult = buildStyle(ctx);
  allColliders.push(...styleResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 13 (W28): visible goods inside the 4 Shop Row shops.
  const shopGoodsResult = buildShopGoods(ctx);
  allColliders.push(...shopGoodsResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W25): living city — 5 new shops + hotel + showroom + eaters.
  const livingCityResult = buildLivingCity(ctx);
  allColliders.push(...livingCityResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W29): banks — Grand City / Awam / Ittehad / Aman + ATMs.
  const banksResult = buildBanks(ctx);
  allColliders.push(...banksResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // R28B: empty-place frontage infill (15 GLB houses + 8 trees).
  const infillResult = buildInfill(ctx); // R28B
  allColliders.push(...infillResult.colliders);
  yield WORLD_BUILD_SLICE;

  // ROUND 3 (owner item 6): airstrip + flyable plane (worker E's module).
  // The strip sits in the NE corner (runway x 100..190, z -156..-144);
  // its colliders (hangar, windsock, edge lights) join the world list.
  // ROUND 13 (W1): helipad south of the runway (118,-136).
  const helipadResult = buildHelipad(ctx);
  allColliders.push(...helipadResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  // ROUND 14 (W17): airplane cargo destinations — 4 landing strips +
  // landmark clusters at the map corners, built BEFORE the plane so
  // their strips count as runways for smooth landings. The airliner
  // GLB rides the furniture cache (preloaded by index.html); when it
  // has not loaded, createPlane falls back to the light plane.
  const airDestResult = buildAirDestinations(ctx);
  allColliders.push(...airDestResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event
  const planeResult = buildAirstrip(ctx);
  let airlinerScene = null;
  try {
    airlinerScene = (ctx.cachedGLBs && ctx.cachedGLBs[AIRLINER_GLB_FILE])
      || getCachedFurnitureGLB(AIRLINER_GLB_FILE);
  } catch (e) { airlinerScene = null; }
  const plane = createPlane(THREE, scene, {
    parkSpot: planeResult.parkSpot,
    runway: planeResult.runway,
    extraRunways: airDestResult.runways,
    glbScene: airlinerScene,
    bounds: BOUNDS,
    resolveCollision,
  });
  allColliders.push(...planeResult.colliders);
  yield WORLD_BUILD_SLICE; // R14 W27 (saturation): slice between sub-calls, not a progress event

  // ROUND 3 (owner item 12): MALL COLLIDER SPLIT — worker C built a real
  // door in the mall front wall, but the old collider was still the whole
  // footprint (102..158, -45..-15), an invisible wall across the doorway.
  // Replace it with the real wall pieces: front-left + front-right wall,
  // back wall, side walls, and the interior clothes-shop room walls
  // (x 124..136, z -25..-15). The doorway gap (x 128.5..131.5) stays
  // open, and the rest of the mall hall is walkable empty space.
  for (let i = allColliders.length - 1; i >= 0; i--) {
    const c = allColliders[i];
    if (c.minX === 102 && c.maxX === 158 && c.minZ === -45 && c.maxZ === -15) {
      allColliders.splice(i, 1);
      allColliders.push(
        { minX: 102, maxX: 128.5, minZ: -15.3, maxZ: -14.7 }, // front-left wall
        { minX: 131.5, maxX: 158, minZ: -15.3, maxZ: -14.7 }, // front-right wall
        { minX: 102, maxX: 158, minZ: -45.3, maxZ: -44.7 },   // back wall
        { minX: 101.7, maxX: 102.3, minZ: -45, maxZ: -15 },   // west wall
        { minX: 157.7, maxX: 158.3, minZ: -45, maxZ: -15 },   // east wall
        { minX: 124, maxX: 128.5, minZ: -25.15, maxZ: -24.85 }, // shop room back wall, west of hall door
        { minX: 131.5, maxX: 136, minZ: -25.15, maxZ: -24.85 }, // shop room back wall, east of hall door
        { minX: 123.9, maxX: 124.1, minZ: -25, maxZ: -15 },   // shop room west wall
        { minX: 135.9, maxX: 136.1, minZ: -25, maxZ: -15 },   // shop room east wall
      );
      break;
    }
  }

  // ROUND 8 (map expansion): 6 gate houses on the NEW map ends (±430),
  // so the extended avenues end in houses, not bare road.
  // Built here with the frozen ctx (shared wall/roof materials, merged
  // buckets — 0 new draw calls): walls + pyramid roof + chimney + door.
  // Positions sit off the roads, clear of the boundary rows (inner face
  // ±430) and of the avenue sidewalks (|coord| <= 8).
  {
    const gateHouses = [
      { x: -25, z: -420, door: '+x' }, { x: 25, z: -420, door: '-x' }, // north end
      { x: 420, z: -25, door: '+z' }, { x: 420, z: 25, door: '-z' },  // east end
      { x: -420, z: -25, door: '+z' }, { x: -420, z: 25, door: '-z' }, // west end
    ];
    const roofGeo = new THREE.ConeGeometry(5.6, 2.4, 4);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.8 });
    for (const h of gateHouses) {
      const wallMat = ctx.mats.houseWallMats[0];
      bucketAdd(wallMat, boxGeo, xform(h.x, 2.5, h.z, 0, 8, 5, 6),
        { castShadow: true, receiveShadow: true });
      bucketAdd(ctx.mats.roofMat, roofGeo,
        xform(h.x, 6.2, h.z, Math.PI / 4, 1, 1, 1), { castShadow: true });
      bucketAdd(wallMat, boxGeo, xform(h.x + 2.4, 6.4, h.z - 1.5, 0, 0.8, 1.6, 0.8),
        { castShadow: true });
      const dx = h.door === '+x' ? 4.05 : h.door === '-x' ? -4.05 : 0;
      const dz = h.door === '+z' ? 3.05 : h.door === '-z' ? -3.05 : 0;
      const dRy = h.door === '+x' || h.door === '-x' ? Math.PI / 2 : 0;
      bucketAdd(doorMat, boxGeo, xform(h.x + dx, 1.1, h.z + dz, dRy, 1.2, 2.2, 0.15),
        { castShadow: true });
      allColliders.push({
        minX: h.x - 4, maxX: h.x + 4, minZ: h.z - 3, maxZ: h.z + 3,
      });
    }
  }
  // ROUND 13 (W31): Green Forest / jungle — south strip east half
  // (FOREST_RECT x 20..190, z 320..415). Tier from opts (index.html maps
  // its quality setting — 'fhd'->'high', 'hd'->'medium', 'low'->'low').
  const forestResult = buildForest(ctx, opts.forestTier || 'high');
  allColliders.push(...forestResult.colliders);
  yield { frac: 0.92, label: 'Airstrip & gates' }; // ROUND 13 (W12): chunk 15 (airstrip + plane + mall split + gate houses)
  yield { frac: 0.925, label: 'Green Forest' }; // ROUND 13 (W31): chunk 14b — W13: yields swapped so the bar is monotonic (forest build runs first, its report follows the airstrip)



  /* ----- Beach (south, unlocks after Mission 2) ----- */








  /* ---------- HD: more city life — shops, bus stop, benches, vendors ---------- */

  /* ---------- Street lamps (emissive heads + visible light pools + a few real lights) ----------
     Real lamps: ONE PointLight per lamp would be ~78 lights and kill the
     frame rate, so only 4 real lights sit on the main downtown street;
     every lamp ALSO gets a warm additive light-pool disc on the ground,
     so the street reads as lit even where no real light reaches. */
  // poolTex / poolMat / poolGeo come from createCityMaterials() above.
  const lampLights = ctx.lampLights; // the few REAL point lights (downtown street only)
  /* ---------- Rain (simple particle streaks) ---------- */
  const RAIN_COUNT = 1400;
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainSpeed = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = rand(-400, 400);
    rainPos[i * 3 + 1] = rand(0, 55);
    rainPos[i * 3 + 2] = rand(-400, 400);
    rainSpeed[i] = rand(38, 60);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainGeo.attributes.position.setUsage(THREE.DynamicDrawUsage); // R15 W2 (F6): positions are rewritten + re-uploaded every frame while raining — tell the driver, don't pretend it's static
  const rainMat = new THREE.PointsMaterial({
    size: 0.9, map: rainStreakTexture(), color: 0xb4dcff,
    transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.visible = false;
  rain.frustumCulled = false;
  rainGeo.setDrawRange(0, rainDrawn); // ROUND 14 (W2): drawn cap moves with tier/intensity; buffer stays 1400
  group.add(rain);
  // ROUND 13 (W41): snow — 2 Points layers + cover registry, built once.
  const snow = createSnow({ THREE, group });
  const snowCover = createSnowCover(THREE);
  // Registration (after buildRoads/buildBuildings — materials exist now):
  // roofs from the shared mats; ground/sidewalks/pads from the road build.
  for (const m of ctx.mats.roofMats) snowCover.register(m, 'roof');
  if (roadBuild.groundMat) snowCover.register(roadBuild.groundMat, 'ground');
  if (roadBuild.farGroundMat) snowCover.register(roadBuild.farGroundMat, 'ground');
  if (roadBuild.sidewalkMats) for (const m of roadBuild.sidewalkMats) snowCover.register(m, 'sidewalk');
  if (roadBuild.groundPadMats) for (const m of roadBuild.groundPadMats) snowCover.register(m, 'pad');
  // R31 winter P-WINTER-1: roads dust (map swap), curbs dust as objects,
  // downtown tower caps (capMat 0x2a2a33, not in roofMats) register as roofs.
  for (const m of ctx.mats.roadMats) snowCover.register(m, 'road');
  if (ctx.mats.curbMat) snowCover.register(ctx.mats.curbMat, 'object');
  {
    const seen = new Set(); const box = new THREE.Box3();
    scene.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const m = o.material;
      if (m.color.getHex() !== 0x2a2a33 || m.map || seen.has(m)) return;
      let isCap = false;
      if (m.roughness === 0.9) {
        box.setFromObject(o);
        isCap = (box.max.x - box.min.x) < 400 && (box.max.z - box.min.z) < 400;
      }
      if (!isCap && m.roughness !== 0.8) return;
      seen.add(m);
      snowCover.register(m, 'roof');
    });
  }
  // R31 winter P-WINTER-4: city snowplows (lazy GLB; procedural fallback if load fails).
  let cityPlowA = null, cityPlowB = null;
  loadFleetGLB('snowplow').then((scene) => {
    cityPlowA = createCitySnowplow({ THREE, group, glbScene: scene, route: CITY_PLOW_ROUTES[0] });
    cityPlowB = createCitySnowplow({ THREE, group, glbScene: scene, route: CITY_PLOW_ROUTES[1], phase: 160 });
  }).catch(() => { /* procedural fallback plows below */ });
  // ROUND 14 (W2): rainbow — 7 arc ribbons, built ONCE, reused forever (never rebuilt per rain / per switch).
  const rainbow = createRainbow(THREE, {});
  group.add(rainbow.group);
  // ROUND 14 (W2): season ground tint — Summer lusher green on the far
  // ground + the village grass pad only (leaf materials are
  // city-nature.js locals, NOT touched). Sand / earth / lot pads are
  // never registered. groundPadMats order is the city-roads.js literal
  // [sand, grass, earth, lot] — index 1 IS the village grass pad; the
  // length guard below keeps a future roads reorder from registering
  // the wrong pad by accident (it would register nothing instead).
  const seasonTint = createSeasonTint(THREE);
  if (roadBuild.farGroundMat) seasonTint.register(roadBuild.farGroundMat, 'farGround');
  if (roadBuild.groundPadMats && roadBuild.groundPadMats.length > 1) seasonTint.register(roadBuild.groundPadMats[1], 'grassPad');
  // ROUND 14 (W1 Murree): mountain snow — vertex snow on Grand Peak,
  // massif flake layer, valley mist, cold light. Driven by snowAmount
  // in applyWeather. The `? : null` guards mean the game still boots
  // if the terrain §2 return is missing (flakes + mist work; vertex
  // snow + dusting are skipped) — but §2 has landed, so it is full.
  const murree = createMurreeSnow({ THREE, group,
    mountainMesh: terrainResult.mountain ? terrainResult.mountain.mesh : null,
    mountainMats: terrainResult.mountain ? terrainResult.mountain.mats : null,
    terrainHeight: terrainResult.terrainHeight });
  // ROUND 14 (W7): moon + night sky + seasons. The W34 moonDisc /
  // moonSprite are passed in so the module's crossfade drives them
  // (no duplicate disc); the module owns the stars, the sea glint
  // and the water gloss. getFocus is the shadow focus (the player).
  // getWetness hands the module the live rain wetness (W2's hook).
  const moon = createMoon({
    THREE, group, qualityLevel: 1, season,
    sunDisc, sunSprite, moonDisc, moonSprite,
    getFocus: () => ({ x: focusX, z: focusZ }),
    getWetness: () => rainAmount,
  });
  // River water goes glossier at night (moon streak on the water).
  // The sea materials ARE exposed — see below (ROUND 15 W12 J-15).
  if (riverResult && riverResult.river && riverResult.river.waterMat) moon.registerWaterMaterial(riverResult.river.waterMat);
  // ROUND 14 (W10): lake water goes glossier at night too.
  if (lakeResult && lakeResult.waterMat) moon.registerWaterMaterial(lakeResult.waterMat);
  // ROUND 15 (W12 — R14 §4-6): the 3 sea mats go glossier at night too.
  if (natureResult && natureResult.seaWaterMat) moon.registerWaterMaterial(natureResult.seaWaterMat);
  if (terrainResult && terrainResult.seaWaterMats) for (const m of terrainResult.seaWaterMats) moon.registerWaterMaterial(m);
  // ROUND 14 (W2): initial drawn counts — tier 1 (Medium) x default
  // season (spring) x Heavy rain, so the first frame already respects
  // the caps (index.html re-applies the real tier at boot anyway).
  applyRainDraw();
  applySeasonSnowCounts();
  murree.setQualityLevel(weatherQualityLevel);

  // Puddles — only visible while it rains (wet-road look).
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x0a1420, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.85,
  });
  const puddleGeo = new THREE.CircleGeometry(1, 20);
  const puddles = [];
  const puddleSpots = [
    [2, 30, 3.2, 1.8], [-3, -18, 2.6, 1.5], [1, 60, 3.5, 2], [-2, -45, 2.8, 1.6],
    [30, 2, 3, 1.7], [-40, -3, 2.5, 1.5], [0, 130, 3.4, 1.9], [120, 3, 3, 1.8],
  ];
  for (const [px, pz, rx, rz] of puddleSpots) {
    const p = new THREE.Mesh(puddleGeo, puddleMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(px, 0.035, pz);
    p.scale.set(rx, rz, 1);
    p.visible = false;
    group.add(p);
    puddles.push(p);
  }
  yield { frac: 0.93, label: 'Rain, snow & puddles' }; // ROUND 13 (W12): chunk 16


  /* ---------- Day / night application ---------- */
  const skyColor = new THREE.Color();
  const _seasonTint = new THREE.Color(0xffffff); // ROUND 14 (W7): season sun tint, set in setSeason() (Winter cold / Summer warm)
  const sunshineWarmColor = new THREE.Color(SUNSHINE_WARM_COLOR); // ROUND 14 (W2): reused, no per-frame allocation
  const murreeColdColor = new THREE.Color(0xdfe8ff); // ROUND 14 (W1): cold mountain light, reused, no per-frame allocation
  const sunDirVec = new THREE.Vector3(); // reused every frame (no allocation)
const discDirVec = new THREE.Vector3(); // ROUND 13 (W34): compressed display direction (reused, no allocation)
  let lastK = null; // last applied keyframe blend (drives getDarkness())
  function applyTimeOfDay() {
    const k = lerpKeyframes(timeOfDay, SKY_KEYS);
    lastK = k;
    // ROUND 14 (W2): day flag for the sunshine / season factors below.
    // (The existing `isDay` const further down is the same test; this
    // one exists because the fog line runs before that declaration.)
    const _isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const _sunF = sunshineFactors(weather, _isDay); // sunshine boost, day-only
    // ROUND 14 (W1 Murree): cold bluish light in/near the mountains.
    // getColdFactor() is 0 in the city, so the city look is unchanged.
    const _cold = murree.getColdFactor();
    skyColor.copy(k.sky);
    if (scene.background && scene.background.isColor) scene.background.copy(skyColor);
    if (scene.fog) {
      scene.fog.color.copy(skyColor);
      // ROUND 13 (W23 — distant visibility): fogDensityFor gives day
      // 0.0025 / golden-hour 0.0042 / night 0.0060 / rain 0.011 (was
      // day 0.0038 / golden 0.0046 in R9) — thinner, so the distant
      // skyline reads in daylight instead of a flat grey wall. Night
      // UNCHANGED (M7 night gate pending, untouched).
      // ROUND 14 (W2): sunshine thins the fog further (x0.7, day only) —
      // a weather factor like fogScale, NOT a change to the W23 table.
      scene.fog.density = fogDensityFor(weather, k.lamps) * fogScale * _sunF.fog; // ROUND 11 (W1): Low tier multiplies the fog (see setFogScale)
    }
    // ROUND 14 (W7): season light — Winter dimmer/colder, Summer
    // brighter/warmer (seasonLight scales; Spring/Autumn are x1.0,
    // so the current look is unchanged in the default season).
    const sLight = seasonLight(season);
    hemi.intensity = k.hemi * _sunF.hemi * (1 + 0.08 * _cold) * sLight.hemiScale; // ROUND 14 (W1): cold light lifts the hemi slightly
    // ROUND 8 (night as good as day): the cool fill light also lifts
    // at night (0.15 day -> 0.35 night) so shadowed faces are never
    // pure black. Day value is the unchanged 0.15.
    fillLight.intensity = 0.15 + 0.20 * k.lamps;

    // GTA research §6: baked env map per time-of-day — swap to the dark
    // night env once the lamps are mostly on (dusk/dawn), so night
    // materials are lit by a night sky, not a bright day sky.
    // ROUND 4 (E): same threshold, via setEnvironmentForTimeOfDay.
    if (dayEnv && nightEnv) setEnvironmentForTimeOfDay(scene, dayEnv, nightEnv, k.lamps);

    // Sun / moon arc. Daylight: t 0.25 (east horizon) → 0.55 (highest) →
    // 0.85 (west horizon). Night: the same arc, dim blue, as the moon.
    // ROUND 13 (W34): the LIGHT arc is flattened — noon 64.5° -> 39.8°
    // peak (Lahore winter noon; shadows 1.2x at midday), sunrise/sunset
    // 10.6° pop-in -> 2.6° (the sun rises from the horizon now). The
    // visible DISCS use the compressed arc below (P2), not this vector.
    const isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const dayF = isDay
      ? (timeOfDay - DAY_START) / (DAY_END - DAY_START)
      : (timeOfDay < DAY_START
        ? (timeOfDay + 1 - DAY_END) / (1 - (DAY_END - DAY_START))
        : (timeOfDay - DAY_END) / (1 - (DAY_END - DAY_START)));
    const angle = dayF * Math.PI; // 0 = east horizon, PI = west horizon
    const elevation = Math.sin(angle);
    // Direction from the sun/moon — the SHADOW LIGHT follows this vector
    // (true sun). The sprites below follow discDirVec (P2) instead.
    sunDirVec.set(Math.cos(angle) * 120, 6 + elevation * 44, 60).normalize();
    // HD: the shadow light follows the player (texel-snapped focus), so
    // shadows exist at the map edge too — not just at the centre.
    const texel = 90 / (sunMoon.shadow.mapSize.x || 2048); // R31: 2*45 m ortho span
    const fx = Math.round(focusX / texel) * texel;
    const fz = Math.round(focusZ / texel) * texel;
    sunMoon.target.position.set(fx, 0, fz);
    sunMoon.position.copy(sunMoon.target.position).addScaledVector(sunDirVec, 150);
    // ROUND 14 (W2): sunshine — strong warm sun (x1.35, warmed toward
    // 0xfff6d8) + season sun (Summer x1.12, Winter x0.92), day only.
    // Night sunshine is a clear sky: no boost (seasonSunFactor = 1).
    sunMoon.color.copy(k.sun);
    if (_sunF.on) sunMoon.color.lerp(sunshineWarmColor, SUNSHINE_WARM_LERP);
    sunMoon.color.lerp(murreeColdColor, _cold * 0.5); // ROUND 14 (W1): cold mountain light
    // Season tint on the sun colour (Winter colder, Summer warmer;
    // 0.35 lerp so the keyframe colour still dominates).
    sunMoon.color.lerp(_seasonTint, 0.35);
    // ROUND 14 (W7): MOONLIGHT. By day the keyframe sun intensity,
    // with W2's sunshine + season-sun factors and the W1 cold factor
    // kept (the W7 season scale is NOT multiplied in as well — the
    // season would be counted twice: Summer 1.12 x 1.15). At night
    // the moonlight curve: 0 at dusk start, ramping to 0.85 (x season
    // scale) at full night — monotonic in k.lamps, so the light can
    // never jump. Colour is the night keyframe blue in both cases
    // (k.sun IS 0x9fb4ff at night).
    // ROUND 14 (W26 — light-pop fix, applied by W21 after W17 landed):
    // blend the day/night branches across dusk/dawn instead of the
    // isDay ternary jump (Summer dusk 0.78 -> 0.98 in one frame, +25%).
    // crossfade() is smoothstep(0.15, 0.85, k.lamps): full day at lamps
    // 0, full night at lamps 1, so the day and night looks are UNCHANGED
    // and only the flip is gone. Both branch inputs are day-fixed
    // (sunshineFactors(weather, true), seasonSunFactor(season, true))
    // so neither branch itself flips at the boundary — the old code
    // flipped twice over (season factor 1.12 -> 1 AND sunshine 1.35
    // -> 1, on top of the ternary).
    const _dayI = k.sunI * sunshineFactors(weather, true).sun
      * seasonSunFactor(season, true) * (1 - 0.12 * _cold);
    const _nightI = moonlightFor(k.lamps, season).intensity * (1 - 0.12 * _cold);
    const _cf = crossfade(k.lamps);
    sunMoon.intensity = _dayI * _cf.sun + _nightI * _cf.moon;

    // Lamps + windows follow the darkness; accent neon dims slightly by day.
    // ROUND 8 (night as good as day): real lamp lights 22 -> 34 and
    // light-pool opacity 0.55 -> 0.85 at full night (both scale with
    // k.lamps, so the day look is unchanged).
    lampHeadMat.color.copy(lampHeadDim).lerp(lampHeadLit, k.lamps);
    poolMat.opacity = 0.85 * k.lamps; // light pools fade out by day
    for (const pl of lampLights) pl.intensity = 34 * k.lamps;
    if (fuelResult.setNightLevel) fuelResult.setNightLevel(k.lamps); // ROUND 13 (W5): pump floodlights at night
    for (const m of dayNightFacadeMats) m.emissiveIntensity = k.windows;
    // Warm windows: dark glass by day, lit gold by night (see above).
    warmWindowMat.color.copy(warmWindowDay).lerp(warmWindowNight, k.lamps);
    // Neon signs are unlit too: dim them by day (faint wash), full at
    // night — otherwise pink/cyan signs glow in daylight. (The flicker
    // in update() modulates one sign on top of this base.)
    for (const m of neonSignMats) m.opacity = 0.25 + 0.75 * k.lamps;
    for (const p of accentLights) p.intensity = (p.userData.base || 25) * (0.3 + 0.7 * k.lamps);
    // ROUND 11 (W5 — logo-video wet road): neon streaks glow only at
    // night (0 by day), a touch stronger in rain (wettest asphalt).
    for (const m of streakMats) m.opacity = (streaksEnabled ? 0.45 : 0) * k.lamps * (1 + rainAmount * 0.5);
    for (const sm of streakMeshes) sm.visible = streaksEnabled && k.lamps > 0.03;

    // ROUND 13 (W34 — sun visible): the LIGHT keeps the true arc above
    // (noon 39.8° — a real midday sun), but the visible DISCS are drawn on
    // a COMPRESSED arc: same azimuth (east→west), elevation
    // 3.5° + 6°·sin(dayF·π) (noon 9.3°, morning 5.1°, golden hour 5.7°).
    // A 39.8° noon sun can NEVER sit in a chase camera that looks 17° down
    // with a 62° FOV (frame top +13.9°) — the disc would be 26° above the
    // top of the frame — so the disc is a sky billboard on the visible band,
    // exactly as GTA draws its sun low for framing. Azimuth stays true, so
    // shadows always point away from the disc the player sees. The moon gets
    // the same compression at night (midnight disc 9.0°). No camera change.
    const discElev = (3.5 + 6 * Math.sin(dayF * Math.PI)) * Math.PI / 180;
    const discAz = Math.atan2(sunDirVec.x, sunDirVec.z);
    discDirVec.set(Math.sin(discAz) * Math.cos(discElev), Math.sin(discElev), Math.cos(discAz) * Math.cos(discElev));
    // Sun / moon discs ride the COMPRESSED display arc (P2) — the light
    // above keeps the true arc; the discs are what the eye sees.
    // Clouds fade out at night. Discs anchor to the shadow FOCUS (the
    // player, setFocus every frame in play) — not the world origin — so
    // the disc holds the same angular position anywhere on the ±430 m
    // map. A fixed-origin disc would read 25° high from the far corner.
    // ROUND 14 (W7): disc opacities are owned by moon.update() now
    // (crossfade(k.lamps) — the swap takes the whole dusk/dawn, no
    // pop). Positions stay here (focus-anchored, W34 P2).
    // sunSprite / sunDisc / moonDisc / moonSprite opacities are set
    // in moon.update() every frame — do NOT set them here.
    sunSprite.position.set(focusX, 0, focusZ).addScaledVector(discDirVec, 380);
    // ROUND 12 (W4): the crisp disc rides with the glow, same display
    // arc, and takes the keyframe sun colour — white at noon, orange at
    // golden hour — so the disc always matches the light it casts.
    sunDisc.position.set(focusX, 0, focusZ).addScaledVector(discDirVec, 380);
    sunDisc.material.color.copy(k.sun);
    moonDisc.position.set(focusX, 0, focusZ).addScaledVector(discDirVec, 380);
    moonSprite.position.set(focusX, 0, focusZ).addScaledVector(discDirVec, 380);
    cloudMat.opacity = 0.85 * (1 - k.lamps) * _sunF.clouds; // ROUND 14 (W2): sunshine = mostly-clear sky
  }

  function applyWeather(dt) {
    // ROUND 11 (W1): Low tier disables rain particles — never let the
    // target rise while the gate is off (a manual rain pick still
    // thickens the fog via fogDensityFor, just with no falling streaks).
    if (!rainEnabled) rainTarget = 0;
    // Lerp rain in / out smoothly instead of popping.
    rainAmount += THREE.MathUtils.clamp(rainTarget - rainAmount, -dt * 0.7, dt * 0.7);
    rain.visible = rainAmount > 0.02;
    // ROUND 14 (W2): Light rain is thinner + dimmer than Heavy
    // (opacity 0.45 vs 0.75 at full rainAmount); count differs via
    // rainDrawn (drawRange), set by setRainIntensity / setRainQualityLevel.
    rainMat.opacity = rainAmount * RAIN_OPACITY[rainIntensity];
    for (const p of puddles) p.visible = rainAmount > 0.4;
    // ROUND 13 (W41): snow half — mirrors rain. snow.update owns its own
    // internal lerp; the world-level snowAmount below drives the cover.
    snowAmount += THREE.MathUtils.clamp(snowTarget - snowAmount, -dt * 0.7, dt * 0.7);
    snow.update(dt, { x: focusX, z: focusZ }); // anchor = player (setFocus target)
    const effSnow = Math.max(snowAmount, winterSnowFloor(season)); // R31 winter P-WINTER-3: winter cover floor 0.4
    snowCover.applySnow(effSnow);
    // ROUND 14 (W1 Murree): mountain snowfall + coverage + mist + cold
    // light, all driven by the same lerped snowAmount. Anchor = player
    // (focusX/focusZ — the chase camera sits ~15 m from the player, so
    // the 60→180 m proximity fade is unaffected by the difference).
    murree.setSnowfall(effSnow);
    murree.setMountainSnow(effSnow);
    murree.update(dt, { x: focusX, z: focusZ });
    // ROUND 15 (W5): snow village — plows drive, beacons flash, chimney
    // smoke rises. Runs on wall-clock elapsed, like the other updates.
    if (villageResult.update) villageResult.update(dt, elapsed, getDarkness()); // R28F W-4: village lamps dim by day
    if (cityPlowA) cityPlowA.update(dt, elapsed, effSnow); // R31 winter P-WINTER-4: city snowplows
    if (cityPlowB) cityPlowB.update(dt, elapsed, effSnow);
    // ROUND 14 (W2): season ground tint — Summer greens the far ground
    // + grass pad; snow hands the ground back to the white cover
    // (seasonTint skips its write while snowAmount > 0.02). Runs AFTER
    // snowCover so the tint is never overwritten by the cover each frame.
    seasonTint.applySeason(season, effSnow);
    // ROUND 14 (W2): rainbow — rises fast when rain ends, then fades
    // over ~75 s. Day only: at night it fades out fast instead of
    // lingering over a dark sky. The arc faces the sun (antisolar).
    const _isDayW = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    if (rainbowTarget > 0 && rainbowAmount >= 0.99) rainbowTarget = 0; // fully risen — start the slow fade
    if (!_isDayW) rainbowTarget = 0;
    const _fadeRate = rainbowTarget > 0 ? 0.5 : (!_isDayW ? 1 : 1 / RAINBOW_FADE_SECONDS);
    rainbowAmount += THREE.MathUtils.clamp(rainbowTarget - rainbowAmount, -dt * _fadeRate, dt * _fadeRate);
    rainbow.update(dt, { x: focusX, z: focusZ, sunAzimuthDeg: getSunInfo().sunAzimuthDeg, amount: rainbowAmount });
    // Wet-road look (ROUND 14 W7): the same numbers as before, now
    // via the single wetSheenFor() formula — dry day 0.9/0.05, dry
    // night 0.14/0.45 (lamps + moon streak on the asphalt), wet
    // 0.08/0.55. Values are UNCHANGED (harness §7 guards them).
    // ROUND 13 (W28 G2): night 0.14, wet 0.08 / metalness night 0.45, wet 0.55.
    // ROUND 14 (W2): Light rain wets the roads less than Heavy (x0.6 vs x1.0).
    // Snow does not wet the roads (wet = rainAmount only, x intensity).
    const wet = rainAmount * RAIN_WET[rainIntensity];
    const nightF = lastK ? lastK.lamps : 0;
    const sheen = wetSheenFor(nightF, wet);
    for (const m of roadMats) {
      m.roughness = sheen.roughness;
      m.metalness = sheen.metalness;
    }
  }

  // ROUND 14 (W2): rain drawn count — tier cap x intensity, drawRange
  // only (the 1400 buffer is never reallocated). Called by
  // setRainIntensity / setRainQualityLevel / setRainEnabled.
  function applyRainDraw() {
    rainDrawn = rainEnabled ? rainDrawCount(weatherQualityLevel, rainIntensity) : 0;
    rainGeo.setDrawRange(0, rainDrawn);
    return rainDrawn;
  }

  // ROUND 14 (W2): snow drawn counts — tier x season factor (winter =
  // full tier cap, spring/summer/autumn = 70%). drawRange override on
  // the snow Points geometries (city-snow.js setQualityLevel sets the
  // tier baseline first; this narrows it for the season). The snow
  // module's internal CPU loop still iterates the tier count — the
  // override only narrows the GPU draw, so there is no CPU saving here,
  // just fewer visible flakes (same cost as today, never more).
  function applySeasonSnowCounts() {
    if (!snow) return null;
    snow.setQualityLevel(weatherQualityLevel);
    const c = snowDrawCounts(weatherQualityLevel, season);
    if (snow.nearPoints && snow.nearPoints.geometry) snow.nearPoints.geometry.setDrawRange(0, c.near);
    if (snow.farPoints && snow.farPoints.geometry) snow.farPoints.geometry.setDrawRange(0, c.far);
    return c;
  }

  // ROUND 14 (W2): rainbow trigger — called when rain ENDS (rain -> any
  // dry weather). Day only, and only if it was really raining
  // (rainAmount > 0.25) so a 1-second drizzle does not conjure a bow.
  function startRainbow() {
    const isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    if (!isDay || rainAmount <= 0.25) return false;
    rainbowTarget = 1;
    return true;
  }

  // ROUND 14 (W2): the actual weather switch (targets + fog + rainbow
  // trigger). setWeather() wraps this with the manual hold; the AUTO
  // cycle calls this directly so a cycle phase never arms a manual hold.
  function applyWeatherPick(w) {
    const r = resolveWeatherSelectionExt(weather, w); // { weather, rainTarget, snowTarget }
    const wasRain = weather === 'rain';
    weather = r.weather; rainTarget = r.rainTarget; snowTarget = r.snowTarget;
    if (wasRain && weather !== 'rain') startRainbow();
    if (w === 'rain') rainToNight = false; // ROUND 12 (W9): fresh rain cancels a pending rain→night drift
    if (w === 'snow') rainToNight = false; // snow is not a rain mission either
    if (snow) snow.setSnowing(r.snowTarget === 1);
    if (w !== 'snow') snow.setLightSnow(false); // R31 winter P-WINTER-2: manual pick clears light snow; Auto re-arms it
    if (scene.fog) scene.fog.density = w === 'rain' ? 0.011 : fogDensityFor('clear', lastK ? lastK.lamps : 0) * fogScale; // ROUND 13 (W23): applyTimeOfDay re-sets it next frame anyway
    return weather;
  }

  // ROUND 14 (W2): AUTO cycle — one phase step. Called from update()
  // when autoWeather is on and no manual hold / rain→night drift is
  // active. Pure phase rules live in city-weather.js (nextAutoPhase /
  // cyclePhaseWeather / cyclePhaseDurationRange).
  function autoCycleTick(step) {
    autoCycleTimeLeft -= step;
    if (autoCycleTimeLeft > 0) return autoCyclePhase;
    const isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const next = nextAutoPhase(autoCyclePhase, season, isDay);
    autoCyclePhase = next;
    const range = cyclePhaseDurationRange(next, season);
    autoCycleTimeLeft = rand(range[0], range[1]);
    // R28I F1 (r28g checker): a dawn season rotation mid-loop inserts
    // or skips the winter snow phase, which broke the ~15 min rain
    // cadence (10.8-12.5 / 16.6-18.8 min). Deadline-based fix: when
    // rain starts, fix the NEXT rain start 840-920 s out; the sun
    // phase (last before rain) then stretches/shrinks to hit it,
    // whatever phases the season change added or removed.
    if (next === 'rain') nextRainDeadline = elapsed + rand(840, 920);
    else if (next === 'sun' && nextRainDeadline !== null) {
      autoCycleTimeLeft = Math.max(60, Math.min(900, nextRainDeadline - elapsed));
    }
    applyWeatherPick(cyclePhaseWeather(next));
    const _ls = winterLightSnowTarget(season, autoCyclePhase); // R31 winter P-WINTER-2: light snow between heavy snow phases
    snow.setLightSnow(_ls === LIGHT_SNOW_TARGET);
    return autoCyclePhase;
  }

  /* ---------- Public functions ---------- */
  function setTimeOfDay(t) {
    timeOfDay = ((t % 1) + 1) % 1;
    applyTimeOfDay();
    // ROUND 14 (W7): a menu jump is instant — snap the moon to the
    // new time instead of slewing for 45 s.
    if (moon) moon.snapNightLevel(getDarkness());
  }

  function getTimeOfDay() { return timeOfDay; }

  function setWeather(w) {
    // ROUND 14 (W2): weather is 'clear' | 'rain' | 'snow' | 'sunshine';
    // rain and snow stay mutually exclusive (resolveWeatherSelectionExt,
    // pure + harness-proven). A manual pick pauses auto-weather for 2 min.
    if (!['clear', 'rain', 'snow', 'sunshine'].includes(w)) return;
    applyWeatherPick(w);
    manualWeatherHold = 120; // auto-weather leaves a manual choice alone for 2 min
    autoRainLeft = 0;
    return weather;
  }
  function setAutoWeather(on) { autoWeather = !!on; } // ROUND 13 (W41): settings option
  // R28I F3 (r28g checker): entering Auto weather must sync phase/hold
  // instead of leaving stale manual weather + an armed manual hold.
  // Boot (clear) keeps the first-rain seed 240-420 s (W-2); a manual
  // rain/snow pick already falling finishes as that AUTO phase.
  function syncAutoWeather() {
    autoWeather = true;
    manualWeatherHold = 0;
    if (weather === 'rain') {
      autoCyclePhase = 'rain';
      const r = cyclePhaseDurationRange('rain', season);
      autoCycleTimeLeft = rand(r[0], r[1]);
      nextRainDeadline = elapsed + rand(840, 920);
    } else if (weather === 'snow' && season === 'winter') {
      autoCyclePhase = 'snow';
      const r = cyclePhaseDurationRange('snow', season);
      autoCycleTimeLeft = rand(r[0], r[1]);
      nextRainDeadline = null;
    } else {
      autoCyclePhase = 'sun';
      autoCycleTimeLeft = rand(240, 420);
      nextRainDeadline = null;
      applyWeatherPick('sunshine');
    }
    return autoCyclePhase;
  }
  function getAutoWeather() { return autoWeather; } // ROUND 13 (W41)

  function getWeather() { return weather; }

  // ROUND 14 (W2) — rain intensity / quality / season / rainbow API.
  // setRainIntensity: 'light' | 'heavy' — count + opacity + wetness + sound level.
  function setRainIntensity(level) {
    rainIntensity = normalizeRainIntensity(level);
    applyRainDraw();
    return rainIntensity;
  }
  function getRainIntensity() { return rainIntensity; }
  // setRainQualityLevel: the rain drawn cap follows the quality tier
  // (index.html applyDisplaySettings calls this with the tier).
  function setRainQualityLevel(level) {
    weatherQualityLevel = normalizeQualityLevel(level);
    applyRainDraw();
    applySeasonSnowCounts();
    murree.setQualityLevel(weatherQualityLevel); // ROUND 14 (W1): Murree tier follows the same call
    rainbow.setQualityLevel(weatherQualityLevel); // R28F W-3: Low-tier bow scaled inside far plane
    return weatherQualityLevel;
  }
  // setSnowQualityLevel: tier for the snow module + season draw counts.
  // (Replaces the old inline arrow in the return object, which set the
  // tier but never applied the season factor.)
  function setSnowQualityLevel(level) {
    weatherQualityLevel = normalizeQualityLevel(level);
    applySeasonSnowCounts(); // calls snow.setQualityLevel + season drawRange override
    murree.setQualityLevel(weatherQualityLevel); // ROUND 14 (W1): Murree tier follows the same call
    return weatherQualityLevel;
  }
  function getSnowQualityLevel() { return weatherQualityLevel; }
  function getRainAmount() { return rainAmount; }
  function getRainDrawnCount() { return rainDrawn; }
  function isRaining() { return rainAmount > 0.02; }
  function getRainbowAmount() { return rainbowAmount; }
  function isRainbowVisible() { return rainbowAmount > 0.02; }
  // ROUND 14 (W7) — SEASON. Recomputes the cycle from the season
  // table: day bounds, keyframe times, cycle seconds. Spring is the
  // current R13 cycle (day 15 / night 10, 1500 s) — switching to
  // Spring changes nothing. The clock itself is NOT moved (no jump):
  // the new day bounds apply from the current t, so a mid-day season
  // change just re-times the dusk ahead of the player. The Day/Night
  // lock, phaseFlip and rainToNight all read DAY_START/DAY_END, so
  // they follow the season automatically. Returns the season id.
  // (W2's snow-count + ground-tint refreshes are kept inside.)
  function setSeason(s) {
    season = normalizeSeason(s);
    const c = seasonCycle(season);
    DAY_START = c.dayStart; DAY_END = c.dayEnd;
    SKY_KEYS = seasonSkyKeys(season);
    if (!opts.cycleDurationSeconds) cycleSeconds = c.totalSeconds;
    _seasonTint.setHex(seasonLight(season).sunTint);
    if (moon) moon.setSeason(season);
    applySeasonSnowCounts();
    seasonTint.applySeason(season, snowAmount);
    applyTimeOfDay();
    return season;
  }
  function getSeason() { return season; }
  function getSeasonInfo() { return seasonCycle(season); }
  // R28F W-1: Auto season rotation switch (index Season = Auto/manual).
  function setSeasonAuto(on) { seasonAuto = !!on; return seasonAuto; }
  function getSeasonAuto() { return seasonAuto; }
  function setMoonQualityLevel(l) {
    moonQualityLevel = Math.max(0, Math.min(3, l | 0));
    if (moon) moon.setQualityLevel(moonQualityLevel);
    return moonQualityLevel;
  }
  function getMoonQualityLevel() { return moonQualityLevel; }
  // Debug snapshot for the harness / CDP probes (no rendering needed).
  function getWeatherState() {
    return {
      weather, rainAmount: +rainAmount.toFixed(3), rainTarget, rainIntensity, rainDrawn,
      snowAmount: +snowAmount.toFixed(3), snowTarget,
      rainbowAmount: +rainbowAmount.toFixed(3), rainbowVisible: isRainbowVisible(),
      sunshine: weather === 'sunshine',
      season, autoWeather, autoCyclePhase, autoCycleTimeLeft: Math.round(autoCycleTimeLeft),
      murreeWired: true, murreeReason: 'static wire (city-murree.js present, r14-w1-notes.md §3)',
      murreeSnowAmount: +murree.getMountainSnowAmount().toFixed(3), murreeCold: +murree.getColdFactor().toFixed(3),
    };
  }

  // ROUND 12 (W9): rain → night, GTA 5 style — gradual, never a snap.
  // Call when a rain mission ends: once the rain has visually faded
  // (rainAmount < 0.05) timeOfDay drifts to the night anchor (DAY_END + 0.03) at
  // dusk pace (~4 min for the dusk span). No-op when already night.
  function startRainToNight() {
    if (dayNightMode !== 'auto') return; // ROUND 13 (W34): a locked clock never drifts
    if (timeOfDay >= DAY_END + 0.03 || timeOfDay < DAY_START) return; // already night (season-aware anchor)
    rainToNight = true;
  }

  function isRainToNight() { return rainToNight; }

  // ROUND 13 (W34) — DAY/NIGHT MODE (Settings Day / Night / Auto).
  // 'day' / 'night' FREEZE the clock: update() skips the timeOfDay
  // advance entirely (the sun/moon hold still; weather/lamps still apply
  // every frame via applyTimeOfDay). 'auto' resumes the cycle from the
  // current t. The mode is a world-level freeze, not a time jump —
  // index.html does the jump (setTimeOfDay to the anchor) when the
  // player picks Day/Night.
  function setDayNightMode(mode) {
    dayNightMode = (mode === 'day' || mode === 'night') ? mode : 'auto';
    if (dayNightMode !== 'auto') phaseFlip = null; // a lock cancels any flip in progress
  }
  function getDayNightMode() { return dayNightMode; }

  // ROUND 13 (W34) — FLIP AFTER A MISSION COMPLETES. Drifts timeOfDay
  // forward to the OTHER phase's anchor (day→night DAY_END + 0.03, night→day DAY_START + 0.05)
  // over a FIXED ~150 s, so the sky visibly changes but never snaps.
  // No-op while a flip is already running, and no-op in a locked mode
  // (LOCK > FLIP > TIMER). Cancels a rain→night drift. During the flip
  // the normal cycle advance is suspended — no double-advance. After
  // the flip the cycle resumes from the anchor.
  function startPhaseFlip() {
    if (phaseFlip) return false;
    if (dayNightMode !== 'auto') return false;
    const isDayNow = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const target = isDayNow ? (DAY_END + 0.03) : (DAY_START + 0.05); // ROUND 14 (W7): season-aware anchors (was 0.88 / 0.30 — Spring only)
    const span = (target - timeOfDay + 1) % 1;
    if (span < 0.001) return false;
    rainToNight = false;
    phaseFlip = { target, rate: span / 150 };
    return true;
  }
  function isPhaseFlip() { return !!phaseFlip; }

  // 0 = full day, 1 = full night (follows the lamp level). Lets the caller
  // brighten the render (tone-mapping exposure) so night stays readable.
  function getDarkness() { return lastK ? lastK.lamps : 1; }

  // ROUND 13 (W34 — harness/debug): sun + disc geometry. Elevations in
  // degrees; discPosition is PLAYER-relative (the discs are focus-anchored,
  // P2 — direction × 380 m from the player), which is what the frustum test
  // projects.
  function getSunInfo() {
    const el = (v) => Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)) * 180 / Math.PI;
    const az = (v) => Math.atan2(v.x, v.z) * 180 / Math.PI;
    return {
      timeOfDay, isDay: timeOfDay >= DAY_START && timeOfDay <= DAY_END,
      mode: dayNightMode, flipping: !!phaseFlip,
      sunElevationDeg: +el(sunDirVec).toFixed(2), sunAzimuthDeg: +az(sunDirVec).toFixed(2),
      discElevationDeg: +el(discDirVec).toFixed(2), discAzimuthDeg: +az(discDirVec).toFixed(2),
      discPosition: [+((discDirVec.x * 380).toFixed(1)), +((discDirVec.y * 380).toFixed(1)), +((discDirVec.z * 380).toFixed(1))],
    };
  }

  // ROUND 14 (W7): moon debug snapshot (season, night level, disc
  // opacities, star count, glint) — harness/debug, same as getSunInfo.
  function getMoonInfo() { return moon ? moon.getMoonInfo() : null; }

  function unlockDistrict(name) {
    const key = String(name || '').toLowerCase();
    if (districts[key]) { districts[key].unlocked = true; return true; }
    return false;
  }

  function getSpawnPoint(districtName) {
    const key = String(districtName || 'downtown').toLowerCase();
    if (spawnOffsets[key]) return spawnOffsets[key].clone();
    return spawnOffsets.downtown.clone();
  }

  function getStreetBounds() {
    return { ...BOUNDS };
  }

  let elapsed = 0;
  function update(dt) {
    const step = Math.min(dt || 0, 0.1);
    elapsed += step;
    const _prevT = timeOfDay; // R28F W-1: dawn-crossing season advance
    const _wasPhaseFlip = !!phaseFlip; // R28I F2: mission flips do not advance the season

    // Advance the cycle: day ~17 min, night ~10 min, total ~25–30 min.
    // Transitions are slow because the sky / light values lerp across the
    // keyframes above — sunset and sunrise take minutes, not seconds.
    // ROUND 12 (W9): while a rain→night drift is active and the rain has
    // faded, drift to the night anchor (DAY_END + 0.03) at dusk pace instead of the
    // normal cycle pace — never a snap, never a jump.
    if (phaseFlip) {
      // ROUND 13 (W34): mission-complete flip — drift to the anchor over
      // ~150 s (rate set at flip start). Overshoot wraps spanLeft past
      // 0.9, which is how the arrival is detected.
      const spanLeft = (phaseFlip.target - timeOfDay + 1) % 1;
      if (spanLeft < 0.001 || spanLeft > 0.9) {
        timeOfDay = phaseFlip.target;
        phaseFlip = null;
      } else {
        timeOfDay = (timeOfDay + step * phaseFlip.rate) % 1;
      }
      applyTimeOfDay();
    } else if (rainToNight && rainAmount < 0.05) {
      if (timeOfDay >= DAY_END + 0.03) {
        rainToNight = false; // reached night
      } else {
        timeOfDay = Math.min(DAY_END + 0.03, timeOfDay + step * (0.13 / 240));
        if (timeOfDay >= DAY_END + 0.03) rainToNight = false;
      }
      applyTimeOfDay();
    } else {
      // ROUND 13 (W34): a locked Day/Night mode freezes the clock —
      // the cycle advances only in 'auto'.
      if (dayNightMode === 'auto') timeOfDay = (timeOfDay + step / cycleSeconds) % 1;
      applyTimeOfDay();
    }
    // R28F W-1: one full cycle per season — at dawn (DAY_START=0.25 in
    // every season) Auto advances winter->spring->summer->autumn, so
    // summer and winter actually occur. Normal clock advance only:
    // a mission phaseFlip crossing dawn does not rotate the season.
    if (seasonAuto && !_wasPhaseFlip && dayNightMode === 'auto' &&
        _prevT < DAY_START && timeOfDay >= DAY_START) {
      setSeason(nextSeason(season));
    }

    // --- AUTO weather cycle (ROUND 14 W2): sun -> rain -> rainbow ->
    // mountain snow -> sun, with sensible durations. Replaces the old
    // occasional-night-rain roll (35% at night) — the cycle subsumes it:
    // rain still happens at night, and the rainbow phase is skipped at
    // night. A manual pick pauses the cycle for 2 min (manualWeatherHold);
    // a rain→night drift (rainToNight) pauses it too. On Low tier the
    // cycle still runs (fog thickens for rain) but no rain streaks fall
    // (setRainEnabled gate in applyWeather).
    if (manualWeatherHold > 0) {
      manualWeatherHold -= step;
    } else if (autoWeather && !rainToNight) { // ROUND 12 (W9): no fresh auto weather during a rain→night drift
      autoCycleTick(step);
    }
    applyWeather(step);

    // ROUND 14 (W7): moon + stars + glint + water gloss. The night
    // level is the lamps ramp (already smooth); the module slews
    // toward it, so the moon can never pop in.
    moon.setNightLevel(getDarkness());
    moon.update(step, timeOfDay, moonQualityLevel);
    // ROUND 14 (W7): moonlight shadow scaling. Low = no shadow map
    // at all (blob shadows stay); Medium = refresh every 2nd frame
    // (half the cost — the moon barely moves in 2 frames); High/
    // Ultra = every frame. Day shadows use the same skip on Medium
    // (the sun moves just as slowly) — no visible difference.
    moonFrameCount++;
    const shTier = MOON_SHADOW_TIERS[moonQualityLevel];
    sunMoon.castShadow = shadowsEnabled && shTier.shadows;
    if (sunMoon.castShadow) {
      // R31 perf: Medium refreshes every 3rd frame (was 2nd); High 2nd, Ultra every frame (tier table).
      sunMoon.shadow.autoUpdate = moonQualityLevel === 1
        ? (moonFrameCount % 3) === 0
        : shadowUpdateThisFrame(moonFrameCount, moonQualityLevel);
      if (sunMoon.shadow.autoUpdate) sunMoon.shadow.needsUpdate = true;
    }

    // --- Rain particles fall + wrap (ROUND 14 W2: only the DRAWN count
    // loops — Low pays 0, Medium 700, never the full 1400 buffer) ---
    if (rain.visible) {
      const pos = rainGeo.attributes.position.array;
      for (let i = 0; i < rainDrawn; i++) {
        pos[i * 3 + 1] -= rainSpeed[i] * step;
        pos[i * 3] += step * 1.5; // slight wind drift
        if (pos[i * 3 + 1] < 0) {
          pos[i * 3 + 1] = rand(45, 55);
          pos[i * 3] = rand(-400, 400);
          pos[i * 3 + 2] = rand(-400, 400);
        }
        if (pos[i * 3] > 400) pos[i * 3] = -400;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // --- Water shimmer (beach) ---
    waterTex.offset.x = (elapsed * 0.008) % 1;
    waterTex.offset.y = (elapsed * 0.005) % 1;
    // ROUND 12 (W8): waves / palms / flags / smoke / pump / boats.
    if (terrainResult.update) terrainResult.update(step, elapsed);
    // ROUND 14 (W25): living city — shopkeepers / eaters / buyers animation.
    if (livingCityResult.update) livingCityResult.update(step, elapsed);
    // ROUND 14 (W29): banks — CCTV blink + vault doors + guard/clerk/watchman animation.
    if (banksResult.update) banksResult.update(step, elapsed);
    // ROUND 13 (W3): hospital fans/beacons + police flag.
    if (civicResult.update) civicResult.update(step, elapsed);
    // ROUND 14 (W30): police team — desk officer, standing posts, patrols.
    if (policeTeamResult.update) policeTeamResult.update(step, elapsed);
    // ROUND 13 (W21): river flow.
    if (riverResult.update) riverResult.update(step, elapsed);
    // ROUND 14 (W10): lake water scroll + reed sway.
    if (lakeResult.update) lakeResult.update(step, elapsed);
    // ROUND 13 (W30): beachgoers + lamp glow + flag wave.
    if (beachLifeResult.update) beachLifeResult.update(step, elapsed, { darkness: getDarkness() });
    // ROUND 13 (W39): animals.
    if (animalsResult.update) animalsResult.update(step, elapsed, getDarkness());
    // ROUND 13 (W6): gym belt / bag / barber pole.
    if (styleResult.update) styleResult.update(step, elapsed);

    // --- Clouds drift slowly across the sky ---
    for (const c of clouds) {
      c.position.x += c.userData.drift * step;
      if (c.position.x > 450) c.position.x = -450;
    }

    // ROUND 9 (W) — WATER SAFETY NET: walkers never enter the sea
    // (z 165..225) except on the bridge deck corridor (|fixed| <= 5.7,
    // z 158..232). The avenue-sidewalk paths run to z 190
    // (city-people.js — NOT this file), so an off-corridor walker
    // turns around at the water's edge (z 160) and walks back north.
    // A parallel worker caps the path definitions and adds bridge
    // walker paths — this clamp is the safety net, so the two agree:
    // bridge corridor x -6..6, walkable |x| <= 5.7 (inside the
    // railings). Applies to BOTH walker kinds: procedural (advanced
    // below) and skinned (advanced inside poseSkinnedNPC, re-checked
    // here). Returns true when it turned a walker around.
    // SCOPE (ROUND 9 fix): the clamp fires ONLY for walkers who could
    // actually reach the water plane — |fixed| <= 230 (the plane's
    // x extent) and pos still north of the far shore (pos < 225).
    // Without that, far-district walkers (Industrial, x -280,
    // z 260..300 — land, west of the water) were wrongly yanked to
    // z 160.
    function clampWalkerWater(n) {
      if (n.mode !== 'walk' || n.axis !== 'z') return false;
      if (n.pos > 160 && n.pos < 225 && Math.abs(n.fixed) <= 290 && Math.abs(n.fixed) > 5.7) {
        n.pos = 160;
        n.dir = -1;
        return true;
      }
      return false;
    }

    // STEP E: NPC separation (pause/sidestep) BEFORE the walker advance.
    peopleResult.separateNPCs(npcs, step);
    // --- NPC pedestrians: walk / chat / sit, with torso bob + head look ---
    for (const n of npcs) {
      // ROUND 7: skinned NPCs (real human GLBs) are posed by
      // city-people.js — the direct rotation writes below would
      // destroy their bind pose. The clip player owns the limbs;
      // the pose function advances the walk + applies the
      // rest-relative fallback when no clip is playing.
      if (n.skinned) {
        peopleResult.poseSkinnedNPC(n, step, elapsed);
        if (clampWalkerWater(n)) {
          // poseSkinnedNPC already set the position from the (now
          // stale) pos — re-apply it on the water's edge, facing north.
          n.group.position.set(n.fixed, n.group.position.y, n.pos);
          n.group.rotation.y = Math.PI;
        }
        continue;
      }
      // ROUND 15 (W7 — NO ROBOTS): every procedural NPC blinks,
      // whatever it is doing (walk / sit / chat / placed). Skinned
      // NPCs took the `continue` above and have real GLB faces.
      updateNpcBlink(n, step);
      if (n.mode === 'sit') {
        // Sitting on a bench: legs folded, gentle idle sway.
        // ROUND 15 (W7): thighs folded AND shins dropped (knee bent),
        // elbows resting bent — no straight-rod limbs.
        n.legL.rotation.x = -1.35; n.legR.rotation.x = -1.35;
        if (n.legLShin) n.legLShin.rotation.x = 1.25;
        if (n.legRShin) n.legRShin.rotation.x = 1.25;
        n.armL.rotation.x = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        n.armR.rotation.x = -Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        if (n.armLFore) n.armLFore.rotation.x = -0.2;
        if (n.armRFore) n.armRFore.rotation.x = -0.2;
        continue;
      }
      if (n.mode === 'chat') {
        // Standing face-to-face, chatting: small arm gestures + head nods.
        // ROUND 15 (W7): elbows bent while gesturing.
        const ch = Math.sin(elapsed * 1.5 + n.phase);
        n.armL.rotation.x = -0.3 + ch * 0.25;
        n.armR.rotation.x = -0.3 - ch * 0.25;
        if (n.armLFore) n.armLFore.rotation.x = -0.4;
        if (n.armRFore) n.armRFore.rotation.x = -0.4;
        if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.2;
        continue;
      }
      if ((n.mode === 'sleep' || n.mode === 'browse' || n.mode === 'shopkeep' || n.mode === 'injured') && !n.speed) { // ROUND 13 (W15): injured NPCs stay lying
        // ROUND 12 (W14 P1): placed NPC, not yet skinned — breathing sway
        // so it is never a statue in the seconds before upgradeNPCs() lands.
        const br = Math.sin(elapsed * 1.5 + n.phase) * 0.04;
        n.armL.rotation.x = br; n.armR.rotation.x = -br;
        if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.15;
        continue;
      }
      n.pos += n.dir * n.speed * step;
      // ROUND 13 (W13): ped-routing legs can be INVERTED (from > to) —
      // clamp to the leg's min/max ends (see city-people.js poseSkinnedNPC).
      const _lo = Math.min(n.from, n.to), _hi = Math.max(n.from, n.to);
      if (n.pos > _hi) { n.pos = _hi; if (!peopleResult.nextPedLeg(n)) n.dir = -1; }
      if (n.pos < _lo) { n.pos = _lo; if (!peopleResult.nextPedLeg(n)) n.dir = 1; } // ROUND 13 (W33): crossing detour legs
      clampWalkerWater(n); // ROUND 9 (W): turn at the water's edge, never walk on the sea
      if (n.axis === 'z') {
        n.group.position.set(n.fixed, 0, n.pos);
        n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
      } else {
        n.group.position.set(n.pos, 0, n.fixed);
        n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      n.phase += step * n.speed * 4.2 / (n.swingAmp || 1); // ROUND 15 (W7): stride length scales with swingAmp — divide the phase rate by it or the feet slide (same rule as poseSkinnedNPC)
      // ROUND 15 (W7 — NO ROBOTS, finding b): the walk is a full gait
      // now, not a single-axis sine. Knees flex as each leg swings
      // through (peak mid-swing, extended at foot strike), elbows
      // carry a rest bend, the torso counter-twists against the legs
      // and leans slightly forward, the hips sway side to side
      // (weight shift) — and every value is per-NPC (swingAmp /
      // hipSway / torsoTwist / armSwing / elbowBend / kneeBend on the
      // record), so the crowd no longer marches in lockstep.
      const sw = n.swingAmp || 1;
      const swing = Math.sin(n.phase) * 0.55 * sw;
      n.legL.rotation.x = swing; n.legR.rotation.x = -swing;
      if (n.legLShin) n.legLShin.rotation.x = Math.max(0, -Math.cos(n.phase)) * (n.kneeBend || 0.45);
      if (n.legRShin) n.legRShin.rotation.x = Math.max(0, Math.cos(n.phase)) * (n.kneeBend || 0.45);
      const armSw = n.armSwing || 0.8;
      n.armL.rotation.x = -swing * armSw; n.armR.rotation.x = swing * armSw;
      if (n.armLFore) n.armLFore.rotation.x = -(n.elbowBend || 0.3);
      if (n.armRFore) n.armRFore.rotation.x = -(n.elbowBend || 0.3);
      if (n.torso) {
        // Counter-twist: shoulders oppose the legs. swing peaks at
        // ~0.55-0.74 rad, torsoTwist 0.15-0.3, so the twist peaks at
        // ~0.1-0.2 rad (6-12°) — a real walk, not a contortion.
        n.torso.rotation.y = -swing * (n.torsoTwist || 0.22);
        n.torso.rotation.x = 0.05 + Math.abs(Math.cos(n.phase)) * 0.02;
      }
      // HD: torso bob + head look while walking + hip sway (roll).
      n.group.position.y = Math.abs(Math.sin(n.phase)) * 0.03;
      n.group.rotation.z = Math.sin(n.phase) * (n.hipSway || 0.03);
      if (n.head) n.head.rotation.y = Math.sin(n.phase * 0.5) * 0.12;
    }

    // STEP F: moving traffic advances with the world.
    trafficResult.update(step);
    // ROUND 13 (W5): pump animation tick only (refuel session driven by index.html).
    if (fuelResult.update) fuelResult.update(step, null);

    // ROUND 3 (owner item 6): windsock animation on the airstrip.
    if (planeResult && planeResult.update) planeResult.update(step, elapsed);
    if (forestResult && forestResult.update) forestResult.update(step, elapsed); // ROUND 13 (W31)
    // ROUND 8 (Worker B1): new-district animation (tower radar, clock
    // hands, blinking beacons, floodlight pulse — material/rotation only).
    if (newDistrictsResult && newDistrictsResult.update) newDistrictsResult.update(step, elapsed, timeOfDay); // ROUND 13 (W47): game time drives the library clock
    // ROUND 12 (W11): billboard glow pulse + waving flags.
    if (decorResult && decorResult.update) decorResult.update(step, elapsed);
    // ROUND 12 (W14): ceiling fans + TV flicker (interiors), chimney
    // smoke (buildings), cinema screen flicker (leisure).
    if (interiorsResult && interiorsResult.update) interiorsResult.update(step, elapsed);
    if (airDestResult.update) airDestResult.update(step, elapsed); // R31 airport interior mall: escalator steps, lift car, walkers
    if (mosqueResult && mosqueResult.update) mosqueResult.update(step, elapsed); // ROUND 14 (W14): hanging lamps + prayer cycle + mosque walkers
    if (minarResult && minarResult.update) minarResult.update(step, elapsed); // ROUND 14 (W28): Pakistani flag wave
    if (natureResult && natureResult.update) natureResult.update(step, elapsed); // ROUND 13 (W10): tree/palm wind sway clock
    if (bResult && bResult.update) bResult.update(step, elapsed);
    if (leisureResult && leisureResult.update) leisureResult.update(step, elapsed);
    if (secondParkResult && secondParkResult.update) secondParkResult.update(step, elapsed); // R28 W28A: play-piece animation

    // --- Traffic lights cycle (ROUND 13 W47): both phase groups via
    // the driver — A green 6 s -> amber 1.5 s -> red 6 s, B opposite
    // (trafficLightPhase, 13.5 s). Off lamps sit at 0.06 (a real unlit
    // lens), not 0.25 — 0.25 read as "lit" in daylight (R12 all-lit bug).
    if (tlDriver) { tlTimer += step; tlDriver.update(tlTimer); }
    // ROUND 13 (W33): ped signals follow the same tlTimer.
    if (pedestrianResult && pedestrianResult.update) pedestrianResult.update(tlTimer);

    // --- Subtle neon flicker at night (one sign at a time, barely visible) ---
    if (neonSignMats.length) {
      const dayF = lastK ? lastK.lamps : 1; // 0 = day, 1 = night
      const flicker = (0.92 + 0.08 * Math.sin(elapsed * 7.3)) * (0.25 + 0.75 * dayF);
      neonSignMats[Math.floor(elapsed * 0.5) % neonSignMats.length].opacity = flicker;
    }
  }

  // ROUND 3 (§1 mistake #6): NPCs are SOLID on foot. Walkers already
  // pause/sidestep when the player is near (city-people.js), but the
  // player could still walk straight through a paused pedestrian.
  // Circle push-out per NPC (player r + NPC r 0.45) — same pattern as
  // resolveCollision, but the NPC is never moved (it yields by pausing).
  // On foot only: cars vs NPCs stay as they are (traffic braking covers
  // cars; a car hitting a pedestrian needs its own design decision).
  function checkNPCCollision(pos, r) {
    let hit = false;
    // ROUND 13 (W30): beachgoers are solid too (push-out backup — they
    // already pause at 1.2 m from the player in-module).
    for (const n of beachLifeResult.beachgoers) {
      if (!n.group || !n.group.visible) continue;
      const dx = pos.x - n.group.position.x, dz = pos.z - n.group.position.z;
      const minD = r + 0.45;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      hit = true;
      const d = Math.sqrt(d2);
      if (d < 0.001) { pos.x = n.group.position.x + minD; pos.z = n.group.position.z; }
      else { pos.x = n.group.position.x + (dx / d) * minD; pos.z = n.group.position.z + (dz / d) * minD; }
    }
    for (const n of npcs) {
      if (!n.group) continue;
      const dx = pos.x - n.group.position.x, dz = pos.z - n.group.position.z;
      const minD = r + 0.45;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      hit = true;
      const d = Math.sqrt(d2);
      if (d < 0.001) { // exactly on top of the NPC (no push direction) — push east
        pos.x = n.group.position.x + minD; pos.z = n.group.position.z;
      } else {
        pos.x = n.group.position.x + (dx / d) * minD;
        pos.z = n.group.position.z + (dz / d) * minD;
      }
    }
    // ROUND 14 (W14): mosque praying + walking NPCs are solid too
    // (same pattern as the beachgoers above — they are NOT in world.npcs).
    if (mosqueResult && mosqueResult.npcs) {
      for (const n of mosqueResult.npcs) {
        if (!n.group || !n.group.visible) continue;
        const dx = pos.x - n.group.position.x, dz = pos.z - n.group.position.z;
        const minD = r + 0.45;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        hit = true;
        const d = Math.sqrt(d2);
        if (d < 0.001) { pos.x = n.group.position.x + minD; pos.z = n.group.position.z; }
        else { pos.x = n.group.position.x + (dx / d) * minD; pos.z = n.group.position.z + (dz / d) * minD; }
      }
    }
    return hit;
  }

  // Merge pass (HD/FPS): flush every static bucket into its merged mesh.
  // This runs once, after ALL static construction, before the first frame.
  // ROUND 4 (Worker E — Vegas-night neon, no bloom, no new lights):
  // register the lamp pools + facade mats with the neon pulse (it only
  // modulates the values applyTimeOfDay just set). neonSignMats are NOT
  // registered — the existing flicker block in update() already drives
  // them; one modulator per material, never both. updateNeon() is called
  // from index.html AFTER world.update() each frame.
  yield { frac: 0.94, label: 'Merging geometry' }; // ROUND 13 (W12): chunk 17 (flushMerges next)
  try {
    neonPulse.register(poolMat, { kind: 'opacity', depth: 0.08, speed: 0.9 });
    for (const m of dayNightFacadeMats) neonPulse.register(m, { kind: 'emissive', depth: 0.06, speed: 1.6 });
  } catch (e) { /* neon is cosmetic — never break the world */ }

  flushMerges();

  // ROUND 12 (W4 — facades): dress the plain buildings, measured from
  // the merged meshes (see modules/city-facades.js).
  // Reads the building registry (colliders) + the textured facade mats;
  // a failure here never breaks the world (buildFacades catches per
  // building and returns counts instead of throwing).
  let facadesResult = { dressed: 0, error: 'not-run' };
  try {
    facadesResult = buildFacades(ctx, {
      buildings: [...bResult.colliders, ...newDistrictsResult.colliders],
      facadeMats: dayNightFacadeMats,
    });
  } catch (e) { facadesResult = { dressed: 0, error: String((e && e.message) || e) }; }
  yield { frac: 0.98, label: 'Facades' }; // ROUND 13 (W12): chunk 18

  // ROUND 12 (W14): Low-tier switch for the W14 animations (fans, TV
  // flicker, chimney smoke, cinema screen). Default ON in each module.
  function setWorldAnimationEnabled(on) {
    if (interiorsResult && interiorsResult.setAnimationEnabled) interiorsResult.setAnimationEnabled(on);
    if (bResult && bResult.setAnimationEnabled) bResult.setAnimationEnabled(on);
    if (leisureResult && leisureResult.setAnimationEnabled) leisureResult.setAnimationEnabled(on);
    if (natureResult && natureResult.setAnimationEnabled) natureResult.setAnimationEnabled(on); // ROUND 13 (W10): wind sway (Low tier)
    if (civicResult && civicResult.setAnimationEnabled) civicResult.setAnimationEnabled(on); // ROUND 13 (W3)
    if (policeTeamResult && policeTeamResult.setAnimationEnabled) policeTeamResult.setAnimationEnabled(on); // ROUND 14 (W30): police team idle/patrol
    if (styleResult && styleResult.setAnimationEnabled) styleResult.setAnimationEnabled(on); // ROUND 13 (W6)
    if (forestResult && forestResult.setAnimationEnabled) forestResult.setAnimationEnabled(on); // ROUND 13 (W31)
    if (mosqueResult && mosqueResult.setAnimationEnabled) mosqueResult.setAnimationEnabled(on); // ROUND 14 (W14): hanging-lamp sway
    if (minarResult && minarResult.setAnimationEnabled) minarResult.setAnimationEnabled(on); // ROUND 14 (W28): flag wave
    if (secondParkResult && secondParkResult.setAnimationEnabled) secondParkResult.setAnimationEnabled(on); // R28 W28A: Low-tier play animation off
  }

  // ROUND 13 (W10): traffic split-wheel detail gate (Medium+ ON, Low OFF).
  // Default ON in city-traffic.js; index.html calls this on quality apply.
  function setTrafficWheelDetail(on) {
    if (trafficResult && trafficResult.setWheelDetail) trafficResult.setWheelDetail(on);
  }

  // Initial state.
  applyTimeOfDay();
  // ROUND 14 (W7): apply the boot season (opts.season, default
  // 'spring') so the cycle lengths match from the first frame.
  if (opts.season) setSeason(opts.season);
  applyWeather(0);

  // ROUND 14 (W12 — swimming): tag the sea + lake water AABBs (exact
  // rect match, 0.01 tolerance) so resolveCollision can skip them while
  // the player swims. The river AABBs are deliberately NOT tagged.
  // R32 (W01): the second-park pool AABB is tagged too (same exact
  // rect match); a walker is still blocked by it, a swimmer is not.
  for (const c of allColliders) {
    for (const w of [...SEA_WATER_AABBS, ...LAKE_WATER_AABBS, ...POOL_WATER_AABBS]) {
      if (Math.abs(c.minX - w.minX) < 0.01 && Math.abs(c.maxX - w.maxX) < 0.01
        && Math.abs(c.minZ - w.minZ) < 0.01 && Math.abs(c.maxZ - w.maxZ) < 0.01) {
        swimWaterColliders.add(c);
        break;
      }
    }
  }

  // R15 W2 (F4 — small-caster shadow cut): meshes under 50 triangles
  // (bollards, mirrors, sign slivers, NPC limb capsules) each cost a full
  // shadow-map draw call for a shadow nobody can see. Measured baseline:
  // 954 of 2,336 casters (41%) were < 50 tris — only 21.8k of 338k shadow
  // tris (6%) — so dropping them cuts ~39% of the shadow pass for ~nothing
  // visible. Big meshes (buildings, vehicles, characters, trees) still cast.
  // Runs here, after ALL construction (facades included), before the return.
  // GLB arrivals AFTER the build (traffic/fleet/NPC upgrades) apply the same
  // rule at their own swap sites (vehicles.js buildVehicleFromGLB).
  {
    let smallCut = 0;
    group.traverse((o) => {
      if (!o.isMesh || !o.castShadow || !o.geometry) return;
      const g = o.geometry;
      const idx = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      if (Math.floor(idx / 3) < 50) { o.castShadow = false; smallCut++; }
    });
    if (typeof console !== 'undefined') console.log('[perf] R15-W2 small-caster cut: ' + smallCut + ' tiny casters dropped from the shadow pass');
  }

  // R15 W7 — DEEP GEOMETRY MERGE (draw-call cut). See city-merge.js.
  // Runs after ALL construction (facades + W2 small-caster cut), before
  // the return, synchronously — no yield, so the 21-chunk boot
  // assertions hold. A 24-frame dynamic probe first records every mesh
  // whose matrix moves (NPCs, vehicles, animals, fans, radar, clock
  // hands, flags, hero trees, lamps, punching bags...) — those are never
  // merged. Belt-and-suspenders: the known moving roots are excluded
  // too (a dwelling train, a parked ambulance, a closed vault door, a
  // swing door the player has not approached yet — intermittent motion
  // the probe cannot see). Never throws: on error the world ships
  // unmerged and the error is recorded in mergeReport.
  let mergeReport = { enabled: false };
  try {
    const moving = collectMovingMeshes(group, (s) => update(s), 24);
    const excludeRoots = [];
    const rootOf = (r) => r && (r.group || r.mesh || (r.isObject3D ? r : null));
    const addRoot = (r) => { const g = rootOf(r); if (g) excludeRoots.push(g); };
    const addList = (list) => { if (Array.isArray(list)) for (const it of list) addRoot(it); };
    addList(peopleResult && peopleResult.npcs);
    if (animalsResult) for (const k of ['animals', 'walkers', 'hawks', 'flocks', 'flockBirds', 'flyers', 'fishes', 'seaCreatures']) addList(animalsResult[k]);
    if (trafficResult) { addList(trafficResult.cars); addList(trafficResult.buses); addRoot(trafficResult.tram); }
    if (boatResult) for (const k of ['boats', 'jetSkis', 'fishingBoats', 'sailboats', 'tourCraft']) addList(boatResult[k]);
    if (shipsResult) { addRoot(shipsResult.ferry); addRoot(shipsResult.containerShip); addRoot(shipsResult.yacht); addRoot(shipsResult.tanker); addList(shipsResult.ships); }
    addRoot(planeResult);
    if (railResult) for (const L of [railResult.train, railResult.metro]) { if (L && L.set) { addRoot(L.set); addList(L.set.cars); } }
    if (rescueResult) { addRoot(rescueResult.aiAmbulance); addRoot(rescueResult.playerAmbulance); addList(rescueResult.paramedics); addRoot(rescueResult.stretcher); }
    if (utilityResult) { addRoot(utilityResult.aiTruck); addRoot(utilityResult.stationTruck); addList(utilityResult.bins); }
    addList(beachLifeResult && beachLifeResult.npcs);
    if (mosqueResult) { addList(mosqueResult.npcs); addList(mosqueResult.prayingNPCs); addList(mosqueResult.walkingNPCs); }
    addList(policeTeamResult && policeTeamResult.team);
    if (livingCityResult) { addList(livingCityResult.shopkeepers); addList(livingCityResult.eaters); addList(livingCityResult.buyers); }
    if (banksResult) { for (const f of banksResult.figures || []) addRoot(f.fig); for (const b of banksResult.banks || []) addRoot(b.vaultDoor); }
    addList(villageResult && villageResult.plows);
    if (minarResult && minarResult.flag) addRoot(minarResult.flag);
    if (decorResult) for (const f of decorResult.flags || []) addRoot(f);
    if (interiorsResult) { for (const f of interiorsResult.fans || []) addRoot(f); for (const d of interiorsResult.swingDoors || []) for (const p of d.pivots || []) addRoot(p.pivot); }
    mergeReport = mergeStaticGeometry(group, { excludeMeshes: moving, excludeRoots, excludeNameRe: /door|vault/i });
    mergeReport.enabled = true;
    if (typeof console !== 'undefined') console.log('[perf] R15-W7 merge: ' + mergeReport.drawCallsBefore + ' -> ' + mergeReport.drawCallsAfter + ' draw calls, ' + mergeReport.meshesBefore + ' -> ' + mergeReport.meshesAfter + ' meshes, shadow ' + mergeReport.shadowDrawCallsBefore + ' -> ' + mergeReport.shadowDrawCallsAfter + ' (' + mergeReport.ms + ' ms)');
  } catch (e) {
    mergeReport = { enabled: false, error: String((e && e.message) || e) };
    if (typeof console !== 'undefined') console.log('[perf] R15-W7 merge SKIPPED: ' + mergeReport.error);
  }

  return {
    group,
    mergeReport, // R15 W7: merge report (harness/debug)
    districts,
    update,
    setTimeOfDay,
    getTimeOfDay,
    setWeather,
    getWeather,
    startRainToNight, // ROUND 12 (W9): rain → night drift (call on mission-weather-end with rainToNight)
    isRainToNight, // ROUND 12 (W9): harness/debug
    getDarkness,
    unlockDistrict,
    getSpawnPoint,
    getStreetBounds,
    colliders: allColliders, // Step A: building AABBs (+ parked at Step D)
    resolveCollision, // Step A: circle-vs-AABB push-out (pos {x,z}, radius)
    setSwimming, // ROUND 14 (W12): swim exemption — skip sea + lake water AABBs while the player swims
    isSwimming: () => swimming, // ROUND 14 (W12): harness/debug
    swimWaterColliderCount: () => swimWaterColliders.size, // ROUND 14 (W12): 7 (4 sea + 3 lake); R32 (W01): 8 (+ 1 pool); river never tagged
    // Round 2 (D): moving traffic cars are solid — circle push-out.
    // Returns { hit, car, x, z }; caller sets the position + stops.
    checkTrafficCollision: (pos, r) => trafficResult.checkPlayerCollision(pos.x, pos.z, r),
    setPlayerPosition: (x, z) => { peopleResult.setPlayerPosition(x, z); trafficResult.setPlayerPosition(x, z); if (interiorsResult && interiorsResult.setPlayerPosition) interiorsResult.setPlayerPosition(x, z); beachLifeResult.setPlayerPosition(x, z); animalsResult.setPlayerPosition(x, z); if (mosqueResult && mosqueResult.setPlayerPosition) mosqueResult.setPlayerPosition(x, z); }, // Step E+F (+ W10 swing doors, W30 beachgoers, W39 animals, W14 mosque walkers): NPC separation + traffic braking + door/beach/animal player-pos need the player pos
    setFocus,       // HD: move the shadow frustum to follow the player
    setShadowSize,  // HD: 512 / 1024 / 2048 by graphics quality
    setShadowsEnabled, // MOBILE FIRST (item 9): Low quality = no real shadows
    setNeonStreaksEnabled, // ROUND 11 (W5): neon road streaks — Medium+ only, Low stays lean
    setWorldAnimationEnabled, // ROUND 12 (W14): fans/TV/smoke/screen on/off (Low tier)
    setTrafficWheelDetail, // ROUND 13 (W10): split wheels on/off (Low tier)
    setFogScale, // ROUND 11 (W1): Low tier multiplies fog density (far plane is 300 m there)
    getFogScale,
    setRainEnabled, // ROUND 11 (W1): Low tier disables rain particles (auto-rain never rolls)
    getRainEnabled,
    getNeonStreaks: () => ({ enabled: streaksEnabled, meshes: streakMeshes.length, opacity: streakMats.length ? streakMats[0].opacity : 0 }),
    plane,          // ROUND 3 (owner item 6): flyable plane (city-plane.js)
    airDestinations: airDestResult, // ROUND 14 (W17): cargo destinations — strips, landmarks, runways, tris
    swapLandmarkGLB: (slotId, scene) => airDestResult.swapGLB(slotId, scene), // ROUND 14 (W17): background landmark-GLB upgrade
    checkNPCCollision, // ROUND 3 (§1 #6): player-vs-NPC push-out on foot
    npcs,           // ROUND 3: NPC list (harness/debug; positions live here)
    upgradeNPCs,    // ROUND 11 (W1): background NPC-GLB upgrade (see above)
    upgradeNPCsToVinish, // ROUND 33 (W02): background Vinish-human upgrade (see above)
    hdEnv,          // ROUND 4 (E): HDRI/procedural env set (debug/future use)
    facades: facadesResult, // ROUND 12 (W4): facade dressing counts/heights (harness/debug)
    interiorZones: [...interiorsResult.zones, ...civicResult.zones, ...mosqueResult.zones], // ROUND 8 (B2) + ROUND 13 (W3) + ROUND 14 (W14): enterable interior zones for index.html prompts
    cricket: cricketResult.cricket, // ROUND 12 (W7): cricket ground data — centre, gate, NPC spots
    leisure: leisureResult.leisure, // ROUND 12 (W7): cinema + park + bazaar data — centres, doors, NPC spots
    cinema: leisureResult.cinema, // R15F W19: Grand Star Cinema film + doors API (playFilm/stopFilm/doors/seats)
    terrain: terrainResult.terrain, // ROUND 12 (W8): beach + mountains + shops data — centres, doors, trail, NPC spots
    terrainHeight: combinedTerrainHeight, // R31: Grand Peak + Margalla (the pass road is drivable only on the combined height; 0 outside both massifs)
    roads: roadCounts, // ROUND 12 (W11): trafficLights / crosswalks / roundabouts / roadSigns / dashedCentreDashes
    buildingsCounts: bResult.counts, // ROUND 33 (W02): village/downtown/EW/bazaar/beach + r33GlbBuildings (harness/debug)
    decor: decorResult, // ROUND 12 (W11): decoration counts + update + billboards/flags (harness/debug)
    streetProps: streetPropsResult, // ROUND 14 (W5, W32 PS-10): real prop GLBs — counts + placed list + ready (harness/debug)
    enterableDoors: [...interiorsResult.doors, ...civicResult.doors, ...mosqueResult.doors], // ROUND 12 (W2) + ROUND 13 (W3) + ROUND 14 (W14): door registry
    civic: civicResult.civic, // ROUND 13 (W3): hospital + police station data
    policeTeam: policeTeamResult, // ROUND 14 (W30): police team — 1 officer + 6 constables (harness/debug)
    weaponShop: weaponShopResult, // ROUND 13 (W4)
    fuel: fuelResult, // ROUND 13 (W5): pumps + refuel system
    style: styleResult.style, // ROUND 13 (W6): gym/barber/tattoo shops, zones, POIs
    styleZones: styleResult.style.zones, // ROUND 13 (W6): activity zones for index.html prompts
    rescue: rescueResult, // ROUND 13 (W15): rescue system (update + state)
    rail: railResult, // ROUND 13 (W17): train + elevated metro (harness/debug + index.html prompts)
    utility: utilityResult, // ROUND 13 (W19): utility system (update + state)
    special: specialResult, // ROUND 13 (W20): farm (.farm) + tractor/crane data
    river: riverResult.river, // ROUND 13 (W21): river + bridges data — centreline, bridges, water AABBs, NPC spots
    lake: lakeResult, // ROUND 14 (W10): Grand Lake — .lake (rect/jetty), .update (water scroll), colliders (harness/debug)
    mosque: mosqueResult, // ROUND 14 (W14): Jamia Masjid Grand City — .mosque (site/name), .domeSource() ('glb'|'procedural'), .prayingNPCs/.walkingNPCs, .update (lamps + prayer cycle + walkers)
    minar: minarResult, // ROUND 14 (W28): Greater Iqbal Park + Minar-e-Pakistan — .minar/.park (site/name/dimensions), .flag (mesh/geometry/texture), .update (flag wave)
    secondPark: secondParkResult, // R28 W28A: Airport Family Park — .park/.poi/.counts/.npcSpots
    margalla: margallaResult, // R31: Margalla Hills + Pass — .counts/.tris/.roadLengthM/.roads/.viewpoints/.peaks (harness/debug)
    margallaTown: margallaTownResult, // R31: Margalla Town — .counts/.tris/.houses/.roads (harness/debug)
    faisalMosque: faisalMosqueResult, // R31: Faisal Mosque — .site/.counts/.colliders (harness/debug)
    whiteDomeMosque: whiteDomeMosqueResult, // R31: White Dome Mosque (harness/debug)
    greenDomeMosque: greenDomeMosqueResult, // R31: Green Dome Mosque (harness/debug)
    infill: infillResult, // R28B: empty-place infill — .counts/.spots
    beachLife: beachLifeResult, // ROUND 13 (W30): promenade / POIs / beachgoers (harness/debug)
    forest: forestResult, // ROUND 13 (W31): Green Forest — .forest (rect/trails/signs/NPC spots), .loadHeroes(), .addHeroes(), .tris, .counts
    pedestrian: pedestrianResult, // ROUND 13 (W33): sidewalks/crossings/signals
    animals: animalsResult, // ROUND 13 (W39): dogs/cats/birds (harness + CDP probe read this)
    setAnimalDensity: (level) => animalsResult.setDensity(level), // ROUND 13 (W39): quality tiers 0/1/2 (clamped)
    boat: boatResult, // ROUND 13 (W2): drivable boat + jet ski (craft, dock, pois, enter/exit API)
    ships: shipsResult, // ROUND 13 (W18): ferry + piers + yacht (board/ride/drive API)
    helipad: helipadResult, // ROUND 13 (W1)
    parking: parkingResult, // ROUND 13 (W11)
    parkedVehicles: parkedResult, // ROUND 14 (W5, P-PARKED): parked-car counts (baked vs procedural) + colliders (harness/debug)
    shopGoods: shopGoodsResult, // ROUND 13 (W28): goods counts/colliders/items (harness/debug)
    livingCity: livingCityResult, // ROUND 14 (W25): 5 new shops + hotel + showroom + eaters + buyers (harness/debug)
    banks: banksResult, // ROUND 14 (W29): 4 banks + ATMs + vault doors + guards/clerks/watchmen (harness/debug)
    ets2: ets2Result, // ROUND 13 (W44): ETS2-look counts + update (null)
    roadFixes: roadFixesResult, // ROUND 13 (W22): bridge centre line + mirrored stop lines (harness/debug)
    interiors: interiorsResult, // ROUND 13 (W10): swing doors (harness/debug)
    nature: natureResult, // ROUND 13 (W10): wind sway (harness/debug)
    setDayNightMode, // ROUND 13 (W34): 'auto' | 'day' | 'night' (freeze)
    getDayNightMode, // ROUND 13 (W34)
    startPhaseFlip, // ROUND 13 (W34): mission-complete day/night flip
    isPhaseFlip, // ROUND 13 (W34): harness/debug
    getSunInfo, // ROUND 13 (W34): harness/debug — sun + disc geometry
    getSeasonInfo, // ROUND 14 (W7): seasonCycle() facts (day/night minutes, total seconds, day bounds)
    setMoonQualityLevel, // ROUND 14 (W7): forwards to moon.setQualityLevel
    getMoonQualityLevel, // ROUND 14 (W7)
    getMoonInfo, // ROUND 14 (W7): harness/debug — moon.getMoonInfo()
    moon, // ROUND 14 (W7): the moon controller (harness/debug, same pattern as snow/snowCover)
    setAutoWeather, getAutoWeather, // ROUND 13 (W41)
    setSnowQualityLevel, getSnowQualityLevel, // ROUND 13 (W41) + ROUND 14 (W2): tier + season counts
    getSnowAmount: () => snowAmount, isSnowing: () => snow.isSnowing(), // ROUND 13 (W41)
    snow, snowCover, // ROUND 13 (W41): harness/debug (same pattern as traffic/decor)
    // ROUND 14 (W2): rain Light/Heavy, sunshine, rainbow, AUTO cycle, seasons.
    setRainIntensity, getRainIntensity, setRainQualityLevel,
    getRainAmount, getRainDrawnCount, isRaining,
    getRainbowAmount, isRainbowVisible, rainbow, seasonTint, // harness/debug
    setSeason, getSeason, setSeasonAuto, getSeasonAuto, syncAutoWeather, // R28F W-1/W-2 + R28I F3
    getWeatherState, getAutoCyclePhase: () => autoCyclePhase,
    getNextRainDeadline: () => nextRainDeadline, // R28I F1 harness/debug
    murree, // ROUND 14 (W1): harness/debug — getColdFactor(), getCounts(), cover
    getMurreeColdFactor: () => murree.getColdFactor(),
    getMountainSnowAmount: () => murree.getMountainSnowAmount(),
    village: villageResult, // ROUND 15 (W5): harness/debug — counts, colliders, getPlowPositions()
    getSnowVillageCounts: () => villageResult.getCounts(),
    traffic: trafficResult, // ROUND 8 FIX (debug): tram/cars for the harness — proves the tram no longer dwells on the spawn crossing
  };
}

/* ROUND 13 (W12 — boot speed): thin wrappers over the buildWorldChunks
   generator above. createWorld stays SYNCHRONOUS (drains the generator
   immediately) so every existing caller and harness keeps working
   unchanged. createWorldAsync awaits a yield between chunks and reports
   progress, so the loading screen can paint while the city builds. */
export function createWorld(scene, opts = {}) {
  const gen = buildWorldChunks(scene, opts);
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value;
}

export async function createWorldAsync(scene, opts = {}) {
  const yieldFn = typeof opts.yieldFn === 'function'
    ? opts.yieldFn
    : () => new Promise((resolve) => setTimeout(resolve, 0));
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
  const report = (frac, label) => {
    if (!onProgress) return;
    try { onProgress(frac, label); } catch (e) { /* progress must never break the build */ }
  };
  const gen = buildWorldChunks(scene, opts);
  let step = gen.next();
  while (!step.done) {
    if (step.value && typeof step.value.frac === 'number') {
      report(step.value.frac, step.value.label);
      await yieldFn();
    } else {
      // R14 W27 (saturation): a SLICE yield — yield to the event loop so
      // splash/menu input and paint get main-thread time, but do NOT
      // report progress and do NOT consume opts.yieldFn (the 21 chunk
      // events + 21 counted yields that check-r13-w12-boot.mjs asserts
      // must stay exactly 21/22). Plain setTimeout(0) is the same
      // event-loop yield the default yieldFn uses.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    step = gen.next();
  }
  report(1, 'City built');
  return step.value;
}
