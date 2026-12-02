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
 *   // opts (all optional):
 *   //   startTimeOfDay       number 0..1, default 0.90 (night, matches Test 1)
 *   //   cycleDurationSeconds number, default 1620 (~27 min: day ~17 min, night ~10 min)
 *   //   weather              'clear' | 'rain', default 'clear'
 *   //   autoWeather          boolean, default true (random occasional night rain)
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
 *   world.setWeather(w)          'clear' | 'rain' (also pauses auto-weather for 2 min)
 *   world.getWeather()           'clear' | 'rain'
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
import { buildParkedVehicles } from './city-parked.js';
import { buildPeople, upgradeNPCToSkinned } from './city-people.js';
import { createTraffic } from './city-traffic.js';
import { buildHills } from './city-hills.js';
// ROUND 3 (owner item 6): flyable plane — airstrip at the NE map edge.
import { buildAirstrip, createPlane } from './city-plane.js';
// ROUND 4 (Worker E — HD lighting): HDRI-backed PMREM env, golden-hour
// tuning values, fog helper, cheap neon pulse (no bloom, no new lights).
import {
  buildEnvironment, setEnvironmentForTimeOfDay, fogDensityFor, neonPulse,
} from './hd-lighting.js';
// ROUND 12 (W4 — facades): post-process dressing on existing buildings.
import { buildFacades } from './city-facades.js';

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

// Daylight occupies t in [0.22, 0.85] of the cycle (~63% ≈ 17 min of 27 min);
// the rest (~37% ≈ 10 min) is night. Sunset / sunrise transitions are the
// slow lerps between the keyframes below — never a hard cut.
const DAY_START = 0.22;
const DAY_END = 0.85;
const DEFAULT_CYCLE_SECONDS = 1620; // 27 min total: day ~17 min, night ~10 min

// Sky / light keyframes. `t` is time of day in [0, 1].
// sky: scene background + fog colour. sun: colour of the single directional
// (sun by day, moon by night) light. hemi: hemisphere light intensity.
// lamps: 0 = lamps off (day), 1 = lamps fully on (night). windows: building
// emissive (gold window) intensity.
const SKY_KEYS = [
  // ROUND 8 (night as good as day): night is a deep NAVY, not pitch
  // black — sky 0x0a0c22 -> 0x182642, moon 0.65 -> 0.85, hemi 0.55 ->
  // 0.70, lit windows 1.20 -> 1.60 — so houses, roads and people stay
  // clearly visible at night. Day rows (0.24-0.83) are UNTOUCHED.
  { t: 0.00, sky: 0x182642, sun: 0x9fb4ff, sunI: 0.85, hemi: 0.70, lamps: 1.0, windows: 1.60 },
  { t: 0.20, sky: 0x1a2742, sun: 0x9fb4ff, sunI: 0.85, hemi: 0.70, lamps: 1.0, windows: 1.60 },
  { t: 0.24, sky: 0x2a1a3a, sun: 0xff9a5c, sunI: 0.50, hemi: 0.40, lamps: 0.7, windows: 0.80 },
  { t: 0.30, sky: 0x7fb2e5, sun: 0xffd9a0, sunI: 1.60, hemi: 0.70, lamps: 0.15, windows: 0.25 },
  { t: 0.50, sky: 0x7ec3f2, sun: 0xfff2d0, sunI: 2.30, hemi: 0.72, lamps: 0.0, windows: 0.10 },
  { t: 0.70, sky: 0xa8c8e8, sun: 0xffe0a0, sunI: 1.80, hemi: 0.72, lamps: 0.10, windows: 0.20 },
  { t: 0.78, sky: 0xff9a3c, sun: 0xff7a28, sunI: 1.10, hemi: 0.48, lamps: 0.45, windows: 0.45 }, // ROUND 8 (H): warmer golden hour (was 0xff8a3c / 1.05 / 0.50); noon UNCHANGED
  { t: 0.83, sky: 0x3a1e4a, sun: 0xff5a38, sunI: 0.60, hemi: 0.40, lamps: 0.85, windows: 0.80 }, // ROUND 8 (H): warmer dusk (was 0xff6a4a / 0.55)
  { t: 0.88, sky: 0x182238, sun: 0x9fb4ff, sunI: 0.85, hemi: 0.70, lamps: 1.0, windows: 1.60 },
  { t: 1.00, sky: 0x182642, sun: 0x9fb4ff, sunI: 0.85, hemi: 0.70, lamps: 1.0, windows: 1.60 },
];

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function rand(a, b) { return a + Math.random() * (b - a); }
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

export function createWorld(scene, opts = {}) {
  const cycleSeconds = opts.cycleDurationSeconds || DEFAULT_CYCLE_SECONDS;
  const autoWeather = opts.autoWeather !== false;
  let timeOfDay = THREE.MathUtils.clamp(
    opts.startTimeOfDay !== undefined ? opts.startTimeOfDay : 0.90, 0, 1);
  let weather = opts.weather === 'rain' ? 'rain' : 'clear';
  let rainTarget = weather === 'rain' ? 1 : 0; // 0..1 rain strength (lerped)
  let rainAmount = rainTarget;
  let manualWeatherHold = 0; // seconds during which auto-weather stays off
  let rainToNight = false; // ROUND 12 (W9): after a rain mission ends, drift to night gradually (GTA 5 style)
  let autoRainTimer = rand(45, 120); // seconds until the next auto-weather roll
  let autoRainLeft = 0; // seconds of auto rain remaining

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
  sunMoon.shadow.camera.left = -60; sunMoon.shadow.camera.right = 60;
  sunMoon.shadow.camera.top = 60; sunMoon.shadow.camera.bottom = -60;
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
    const s = [512, 1024, 2048].includes(n) ? n : 2048;
    if (sunMoon.shadow.mapSize.x !== s) {
      sunMoon.shadow.mapSize.set(s, s);
      if (sunMoon.shadow.map) { sunMoon.shadow.map.dispose(); sunMoon.shadow.map = null; }
    }
  }
  // MOBILE FIRST (item 9): Low quality turns the real shadow map OFF —
  // the biggest single GPU saving on a cheap phone (blob shadows stay).
  function setShadowsEnabled(on) {
    sunMoon.castShadow = !!on;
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
    stadium: new THREE.Vector3(280, 0, 260),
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
      stadium: [280, 260], industrial: [-280, 280],
    },
    ZONES: { safehouse: [-9, 72] }, // index.html zones — never move these
    BUDGETS: { sceneTris: 100000, drawCalls: 250, playerTris: 1800, texturesMB: 16 },
  };

  /* ---------- CITY ROUND, Step B (ROADS) ---------- */
  // Replaces the inline ground / roads / sidewalks / curbs / crosswalks /
  // traffic lights / road signs / dirt paths / boardwalk above (deleted).
  // buildRoads registers its road materials in ctx.mats.roadMats, so the
  // rain wet-look lerp in applyWeather keeps working unchanged.
  // ROUND 2 (B): buildRoads also returns pole/sign/boundary colliders.
  const { trafficLights: tlMats, colliders: roadColliders, counts: roadCounts } = buildRoads(ctx);
  // Traffic-light cycling (old lights were static green — now all 8
  // junctions cycle together: green 6 s -> amber 1.5 s -> red 6 s).
  let tlTimer = 0;
  function setTlDot(mat, hex, on) {
    mat.color.setHex(hex).multiplyScalar(on ? 1 : 0.25);
  }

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
  function resolveCollision(pos, r) {
    // Circle-vs-AABB push-out, least-penetration axis, 3 passes.
    // Mutates pos.x / pos.z in place; returns true on any hit.
    let hit = false;
    let lastPushX = 0, lastPushZ = 0; // unit push-out direction of the last push
    for (let p = 0; p < 3; p++) {
      for (const c of allColliders) {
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
  dayNightFacadeMats = [...dayNightFacadeMats, ...newDistrictsResult.facadeMats];
  // ROUND 8 (Worker B2): enterable interiors — restaurant, 4 own houses,
  // big market hall, library; cloth shop is a zone only (room already exists).
  const interiorsResult = buildInteriors(ctx);
  allColliders.push(...interiorsResult.colliders);
  // ROUND 12 (W7): cricket ground + cinema + park + bazaar extras.
  const cricketResult = buildCricketGround(ctx);
  allColliders.push(...cricketResult.colliders);
  const leisureResult = buildLeisure(ctx);
  allColliders.push(...leisureResult.colliders);
  dayNightFacadeMats = [...dayNightFacadeMats, ...cricketResult.facadeMats, ...leisureResult.facadeMats];
  // NIGHT (Expansion 4): register B2's lit-window material for day/night.
  dayNightFacadeMats = [...dayNightFacadeMats, ...interiorsResult.facadeMats];
  // STEP C (city round): nature — trees, palms, skyline, lamps, benches, bus stop, carts, water.
  const natureResult = buildNature(ctx);
  let waterTex = natureResult.waterTex; // beach shimmer in update() uses this
  // ROUND 2 (coordinator integration): merge C's 216 prop colliders
  // (trees, lamp poles, benches, carts, bus stop, planters, bins,
  // bollards) into world.colliders, and sync the skyline windows with
  // the day/night loop (dim at noon, lit at night).
  allColliders.push(...natureResult.colliders);
  // ROUND 12 (W11): street decoration — ring-road lamps/trees, benches,
  // bins, planters, bus stops, billboards, cones, flags.
  const decorResult = buildDecor(ctx);
  allColliders.push(...decorResult.colliders);
  if (natureResult.skyWinMat) dayNightFacadeMats = [...dayNightFacadeMats, natureResult.skyWinMat];
  // STEP D (city round): parked vehicles — 47 cars + 4 bikes; colliders merged.
  const parkedResult = buildParkedVehicles(ctx);
  allColliders.push(...parkedResult.colliders);
  // STEP E (city round): people — 45 NPCs (28 + 17 density) with separation.
  const peopleResult = buildPeople(ctx);
  const npcs = peopleResult.npcs;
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
  // STEP F (city round): moving traffic — 6 cars on the avenues (ignore lights in v1, stated).
  const trafficResult = createTraffic(ctx);
  // ROUND 2 (tram, research §5.2 #4): merge the tram shelter-post colliders.
  if (trafficResult.colliders) allColliders.push(...trafficResult.colliders);
  // STEP G (city round, GTA 5 mountain-highway reference): horizon hills + roadside dry grass.
  const hillsResult = buildHills(ctx);
  // ROUND 12 (W8): sea/beach extension + mountains + shop row.
  const terrainResult = buildTerrain(ctx);
  allColliders.push(...terrainResult.colliders);

  // ROUND 3 (owner item 6): airstrip + flyable plane (worker E's module).
  // The strip sits in the NE corner (runway x 100..190, z -156..-144);
  // its colliders (hangar, windsock, edge lights) join the world list.
  const planeResult = buildAirstrip(ctx);
  const plane = createPlane(THREE, scene, {
    parkSpot: planeResult.parkSpot,
    runway: planeResult.runway,
    bounds: BOUNDS,
    resolveCollision,
  });
  allColliders.push(...planeResult.colliders);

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
  const rainMat = new THREE.PointsMaterial({
    size: 0.9, map: rainStreakTexture(), color: 0xb4dcff,
    transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  });
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.visible = false;
  rain.frustumCulled = false;
  group.add(rain);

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


  /* ---------- Day / night application ---------- */
  const skyColor = new THREE.Color();
  const sunDirVec = new THREE.Vector3(); // reused every frame (no allocation)
  let lastK = null; // last applied keyframe blend (drives getDarkness())
  function applyTimeOfDay() {
    const k = lerpKeyframes(timeOfDay, SKY_KEYS);
    lastK = k;
    skyColor.copy(k.sky);
    if (scene.background && scene.background.isColor) scene.background.copy(skyColor);
    if (scene.fog) {
      scene.fog.color.copy(skyColor);
      // ROUND 8 (H, retuned table — applied exactly, no extra factor):
      // fogDensityFor gives day 0.0042 / golden-hour 0.0050 / night
      // 0.0060 / rain 0.011 (was 0.0045 / 0.0055 / 0.0070) — thinner,
      // so the distant skyline reads at dusk/night instead of a flat
      // grey wall. (An earlier draft multiplied night fog by 0.75;
      // removed — the retuned table IS the night thinning.)
      scene.fog.density = fogDensityFor(weather, k.lamps) * fogScale; // ROUND 11 (W1): Low tier multiplies the fog (see setFogScale)
    }
    hemi.intensity = k.hemi;
    // ROUND 8 (night as good as day): the cool fill light also lifts
    // at night (0.15 day -> 0.35 night) so shadowed faces are never
    // pure black. Day value is the unchanged 0.15.
    fillLight.intensity = 0.15 + 0.20 * k.lamps;

    // GTA research §6: baked env map per time-of-day — swap to the dark
    // night env once the lamps are mostly on (dusk/dawn), so night
    // materials are lit by a night sky, not a bright day sky.
    // ROUND 4 (E): same threshold, via setEnvironmentForTimeOfDay.
    if (dayEnv && nightEnv) setEnvironmentForTimeOfDay(scene, dayEnv, nightEnv, k.lamps);

    // Sun / moon arc. Daylight: t 0.22 (east horizon) → 0.50 (overhead) →
    // 0.85 (west horizon). Night: the same arc, dim blue, as the moon.
    const isDay = timeOfDay >= DAY_START && timeOfDay <= DAY_END;
    const dayF = isDay
      ? (timeOfDay - DAY_START) / (DAY_END - DAY_START)
      : (timeOfDay < DAY_START
        ? (timeOfDay + 1 - DAY_END) / (1 - (DAY_END - DAY_START))
        : (timeOfDay - DAY_END) / (1 - (DAY_END - DAY_START)));
    const angle = dayF * Math.PI; // 0 = east horizon, PI = west horizon
    const elevation = Math.sin(angle);
    // Direction from the sun/moon (same for sprites and the shadow light).
    sunDirVec.set(Math.cos(angle) * 120, 25 + elevation * 110, 60).normalize();
    // HD: the shadow light follows the player (texel-snapped focus), so
    // shadows exist at the map edge too — not just at the centre.
    const texel = 120 / (sunMoon.shadow.mapSize.x || 2048);
    const fx = Math.round(focusX / texel) * texel;
    const fz = Math.round(focusZ / texel) * texel;
    sunMoon.target.position.set(fx, 0, fz);
    sunMoon.position.copy(sunMoon.target.position).addScaledVector(sunDirVec, 150);
    sunMoon.color.copy(k.sun);
    sunMoon.intensity = k.sunI;

    // Lamps + windows follow the darkness; accent neon dims slightly by day.
    // ROUND 8 (night as good as day): real lamp lights 22 -> 34 and
    // light-pool opacity 0.55 -> 0.85 at full night (both scale with
    // k.lamps, so the day look is unchanged).
    lampHeadMat.color.copy(lampHeadDim).lerp(lampHeadLit, k.lamps);
    poolMat.opacity = 0.85 * k.lamps; // light pools fade out by day
    for (const pl of lampLights) pl.intensity = 34 * k.lamps;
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
    for (const m of streakMats) m.opacity = (streaksEnabled ? 0.38 : 0) * k.lamps * (1 + rainAmount * 0.5);
    for (const sm of streakMeshes) sm.visible = streaksEnabled && k.lamps > 0.03;

    // Sun / moon discs ride the same arc as the light (the light IS the sun
    // by day and the moon by night); clouds fade out at night.
    sunSprite.position.copy(sunDirVec).multiplyScalar(380);
    sunSprite.material.opacity = isDay ? 1 : 0;
    // ROUND 12 (W4): the crisp disc rides with the glow, same arc, and
    // takes the keyframe sun colour — white at noon, orange at golden
    // hour — so the disc always matches the light it casts.
    sunDisc.position.copy(sunDirVec).multiplyScalar(380);
    sunDisc.material.opacity = isDay ? 1 : 0;
    sunDisc.material.color.copy(k.sun);
    moonSprite.position.copy(sunDirVec).multiplyScalar(380);
    moonSprite.material.opacity = isDay ? 0 : 0.9;
    cloudMat.opacity = 0.85 * (1 - k.lamps);
  }

  function applyWeather(dt) {
    // ROUND 11 (W1): Low tier disables rain particles — never let the
    // target rise while the gate is off (a manual rain pick still
    // thickens the fog via fogDensityFor, just with no falling streaks).
    if (!rainEnabled) rainTarget = 0;
    // Lerp rain in / out smoothly instead of popping.
    rainAmount += THREE.MathUtils.clamp(rainTarget - rainAmount, -dt * 0.7, dt * 0.7);
    rain.visible = rainAmount > 0.02;
    rainMat.opacity = rainAmount * 0.75;
    for (const p of puddles) p.visible = rainAmount > 0.4;
    // Wet-road look: dry day rough (0.9), shinier at night (0.18) so lamps
    // and neon streak on the asphalt, wettest in rain (0.12).
    const wet = rainAmount;
    const nightF = lastK ? lastK.lamps : 0;
    for (const m of roadMats) {
      m.roughness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.9, 0.18, nightF), 0.12, wet);
      m.metalness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.05, 0.35, nightF), 0.45, wet);
    }
  }

  /* ---------- Public functions ---------- */
  function setTimeOfDay(t) {
    timeOfDay = ((t % 1) + 1) % 1;
    applyTimeOfDay();
  }

  function getTimeOfDay() { return timeOfDay; }

  function setWeather(w) {
    if (w !== 'clear' && w !== 'rain') return;
    weather = w;
    if (w === 'rain') rainToNight = false; // ROUND 12 (W9): fresh rain cancels a pending rain→night drift
    rainTarget = w === 'rain' ? 1 : 0;
    manualWeatherHold = 120; // auto-weather leaves a manual choice alone for 2 min
    autoRainLeft = 0;
    if (scene.fog) scene.fog.density = w === 'rain' ? 0.011 : THREE.MathUtils.lerp(0.0042, 0.0060, lastK ? lastK.lamps : 0); // ROUND 8 (H): retuned fog table (was 0.0045/0.0070); applyTimeOfDay re-sets it next frame anyway
  }

  function getWeather() { return weather; }

  // ROUND 12 (W9): rain → night, GTA 5 style — gradual, never a snap.
  // Call when a rain mission ends: once the rain has visually faded
  // (rainAmount < 0.05) timeOfDay drifts to the night keyframe (0.88) at
  // dusk pace (~4 min for the dusk span). No-op when already night.
  function startRainToNight() {
    if (timeOfDay >= 0.88 || timeOfDay < DAY_START) return; // already night
    rainToNight = true;
  }

  function isRainToNight() { return rainToNight; }

  // 0 = full day, 1 = full night (follows the lamp level). Lets the caller
  // brighten the render (tone-mapping exposure) so night stays readable.
  function getDarkness() { return lastK ? lastK.lamps : 1; }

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

    // Advance the cycle: day ~17 min, night ~10 min, total ~25–30 min.
    // Transitions are slow because the sky / light values lerp across the
    // keyframes above — sunset and sunrise take minutes, not seconds.
    // ROUND 12 (W9): while a rain→night drift is active and the rain has
    // faded, drift to the night keyframe (0.88) at dusk pace instead of the
    // normal cycle pace — never a snap, never a jump.
    if (rainToNight && rainAmount < 0.05) {
      if (timeOfDay >= 0.88) {
        rainToNight = false; // reached night
      } else {
        timeOfDay = Math.min(0.88, timeOfDay + step * (0.13 / 240));
        if (timeOfDay >= 0.88) rainToNight = false;
      }
      applyTimeOfDay();
    } else {
      timeOfDay = (timeOfDay + step / cycleSeconds) % 1;
      applyTimeOfDay();
    }

    // --- Occasional night rain (random, automatic) ---
    if (manualWeatherHold > 0) {
      manualWeatherHold -= step;
    } else if (autoWeather && !rainToNight) { // ROUND 12 (W9): no fresh auto-rain during a rain→night drift
      const nightFactor = timeOfDay < DAY_START || timeOfDay > DAY_END ? 1 : 0;
      if (weather === 'clear' && nightFactor && rainEnabled) { // ROUND 11 (W1): no auto-rain on Low
        autoRainTimer -= step;
        if (autoRainTimer <= 0) {
          // ~1-in-3 nights gets rain, for 60–180 seconds.
          if (Math.random() < 0.35) {
            weather = 'rain'; rainTarget = 1; autoRainLeft = rand(60, 180);
          }
          autoRainTimer = rand(60, 150);
        }
      } else if (weather === 'rain' && autoRainLeft > 0) {
        autoRainLeft -= step;
        if (autoRainLeft <= 0) {
          weather = 'clear'; rainTarget = 0; autoRainTimer = rand(90, 240);
        }
      }
    }
    applyWeather(step);

    // --- Rain particles fall + wrap ---
    if (rain.visible) {
      const pos = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_COUNT; i++) {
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
      if (n.mode === 'sit') {
        // Sitting on a bench: legs folded, gentle idle sway.
        n.legL.rotation.x = -1.35; n.legR.rotation.x = -1.35;
        n.armL.rotation.x = Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        n.armR.rotation.x = -Math.sin(elapsed * 1.2 + n.phase) * 0.08;
        continue;
      }
      if (n.mode === 'chat') {
        // Standing face-to-face, chatting: small arm gestures + head nods.
        const ch = Math.sin(elapsed * 1.5 + n.phase);
        n.armL.rotation.x = -0.3 + ch * 0.25;
        n.armR.rotation.x = -0.3 - ch * 0.25;
        if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.2;
        continue;
      }
      if ((n.mode === 'sleep' || n.mode === 'browse' || n.mode === 'shopkeep') && !n.speed) {
        // ROUND 12 (W14 P1): placed NPC, not yet skinned — breathing sway
        // so it is never a statue in the seconds before upgradeNPCs() lands.
        const br = Math.sin(elapsed * 1.5 + n.phase) * 0.04;
        n.armL.rotation.x = br; n.armR.rotation.x = -br;
        if (n.head) n.head.rotation.y = Math.sin(elapsed * 0.7 + n.phase) * 0.15;
        continue;
      }
      n.pos += n.dir * n.speed * step;
      if (n.pos > n.to) { n.pos = n.to; n.dir = -1; }
      if (n.pos < n.from) { n.pos = n.from; n.dir = 1; }
      clampWalkerWater(n); // ROUND 9 (W): turn at the water's edge, never walk on the sea
      if (n.axis === 'z') {
        n.group.position.set(n.fixed, 0, n.pos);
        n.group.rotation.y = n.dir > 0 ? 0 : Math.PI;
      } else {
        n.group.position.set(n.pos, 0, n.fixed);
        n.group.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      n.phase += step * n.speed * 4.2;
      const swing = Math.sin(n.phase) * 0.55;
      n.legL.rotation.x = swing; n.legR.rotation.x = -swing;
      n.armL.rotation.x = -swing * 0.8; n.armR.rotation.x = swing * 0.8;
      // HD: torso bob + head look while walking.
      n.group.position.y = Math.abs(Math.sin(n.phase)) * 0.03;
      if (n.head) n.head.rotation.y = Math.sin(n.phase * 0.5) * 0.12;
    }

    // STEP F: moving traffic advances with the world.
    trafficResult.update(step);

    // ROUND 3 (owner item 6): windsock animation on the airstrip.
    if (planeResult && planeResult.update) planeResult.update(step, elapsed);
    // ROUND 8 (Worker B1): new-district animation (tower radar, clock
    // hands, blinking beacons, floodlight pulse — material/rotation only).
    if (newDistrictsResult && newDistrictsResult.update) newDistrictsResult.update(step, elapsed);
    // ROUND 12 (W11): billboard glow pulse + waving flags.
    if (decorResult && decorResult.update) decorResult.update(step, elapsed);
    // ROUND 12 (W14): ceiling fans + TV flicker (interiors), chimney
    // smoke (buildings), cinema screen flicker (leisure).
    if (interiorsResult && interiorsResult.update) interiorsResult.update(step, elapsed);
    if (bResult && bResult.update) bResult.update(step, elapsed);
    if (leisureResult && leisureResult.update) leisureResult.update(step, elapsed);

    // --- Traffic lights cycle (Step B): green 6 s -> amber 1.5 s -> red 6 s ---
    if (tlMats) {
      tlTimer += step;
      const phase = tlTimer % 13.5;
      const lit = phase < 6 ? 'green' : phase < 7.5 ? 'amber' : 'red';
      setTlDot(tlMats.redMat, 0xff2020, lit === 'red');
      setTlDot(tlMats.amberMat, 0xffa500, lit === 'amber');
      setTlDot(tlMats.greenMat, 0x21e04c, lit === 'green');
    }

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

  // ROUND 12 (W14): Low-tier switch for the W14 animations (fans, TV
  // flicker, chimney smoke, cinema screen). Default ON in each module.
  function setWorldAnimationEnabled(on) {
    if (interiorsResult && interiorsResult.setAnimationEnabled) interiorsResult.setAnimationEnabled(on);
    if (bResult && bResult.setAnimationEnabled) bResult.setAnimationEnabled(on);
    if (leisureResult && leisureResult.setAnimationEnabled) leisureResult.setAnimationEnabled(on);
  }

  // Initial state.
  applyTimeOfDay();
  applyWeather(0);

  return {
    group,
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
    // Round 2 (D): moving traffic cars are solid — circle push-out.
    // Returns { hit, car, x, z }; caller sets the position + stops.
    checkTrafficCollision: (pos, r) => trafficResult.checkPlayerCollision(pos.x, pos.z, r),
    setPlayerPosition: (x, z) => { peopleResult.setPlayerPosition(x, z); trafficResult.setPlayerPosition(x, z); }, // Step E+F: NPC separation + traffic braking need the player pos
    setFocus,       // HD: move the shadow frustum to follow the player
    setShadowSize,  // HD: 512 / 1024 / 2048 by graphics quality
    setShadowsEnabled, // MOBILE FIRST (item 9): Low quality = no real shadows
    setNeonStreaksEnabled, // ROUND 11 (W5): neon road streaks — Medium+ only, Low stays lean
    setWorldAnimationEnabled, // ROUND 12 (W14): fans/TV/smoke/screen on/off (Low tier)
    setFogScale, // ROUND 11 (W1): Low tier multiplies fog density (far plane is 300 m there)
    getFogScale,
    setRainEnabled, // ROUND 11 (W1): Low tier disables rain particles (auto-rain never rolls)
    getRainEnabled,
    getNeonStreaks: () => ({ enabled: streaksEnabled, meshes: streakMeshes.length, opacity: streakMats.length ? streakMats[0].opacity : 0 }),
    plane,          // ROUND 3 (owner item 6): flyable plane (city-plane.js)
    checkNPCCollision, // ROUND 3 (§1 #6): player-vs-NPC push-out on foot
    npcs,           // ROUND 3: NPC list (harness/debug; positions live here)
    upgradeNPCs,    // ROUND 11 (W1): background NPC-GLB upgrade (see above)
    hdEnv,          // ROUND 4 (E): HDRI/procedural env set (debug/future use)
    facades: facadesResult, // ROUND 12 (W4): facade dressing counts/heights (harness/debug)
    interiorZones: interiorsResult.zones, // ROUND 8 (B2): enterable interior zones for index.html prompts
    cricket: cricketResult.cricket, // ROUND 12 (W7): cricket ground data — centre, gate, NPC spots
    leisure: leisureResult.leisure, // ROUND 12 (W7): cinema + park + bazaar data — centres, doors, NPC spots
    terrain: terrainResult.terrain, // ROUND 12 (W8): beach + mountains + shops data — centres, doors, trail, NPC spots
    terrainHeight: terrainResult.terrainHeight, // ROUND 12 (W8): analytic ground height (0 outside the mountain massif)
    roads: roadCounts, // ROUND 12 (W11): trafficLights / crosswalks / roundabouts / roadSigns / dashedCentreDashes
    decor: decorResult, // ROUND 12 (W11): decoration counts + update + billboards/flags (harness/debug)
    enterableDoors: interiorsResult.doors, // ROUND 12 (W2): door registry for W1 walk-home NPCs — [{id, label, position:[x,y,z], insidePosition:[x,y,z], building}]
    traffic: trafficResult, // ROUND 8 FIX (debug): tram/cars for the harness — proves the tram no longer dwells on the spawn crossing
  };
}
