/**
 * Grand City Chase — CITY ROADS (Worker B)
 * ==========================================
 * The whole road network + ground, hand-made, no copied assets.
 *
 * ROUND 4 (worker B, real photo textures): the road / sidewalk / pad
 * painters below keep their exact painted output as the first-load
 * fallback and repaint with CC0 photos from Poly Haven (local files
 * under assets/textures/) when each photo arrives — see
 * enhanceCanvasTexture in modules/city-shared.js. Painted lane lines
 * are re-drawn over the bare-asphalt photo; ground bands (ruts, worn
 * paths) are re-drawn over the dirt photo; sidewalks / sand / grass /
 * boardwalk use the photo alone (it carries its own joints / planks).
 * Photo enhancement uses the shared loader + repaint helper from
 * modules/city-shared.js (plain `new Image()` loading, not
 * THREE.TextureLoader, so the headless harness stub keeps working).
 *
 * Owns ONLY this file. Built against the frozen ctx from CITY-PLAN.md §4
 * (see modules/world.js createWorld — the ctx object built there).
 *
 *   export function buildRoads(ctx) -> { trafficLights: { redMat, amberMat, greenMat },
 *     trafficLightsB: { redMat, amberMat, greenMat } }
 *   export function trafficLightPhase(timer) -> { a, b } — opposite-phase
 *     lit states ('green'|'amber'|'red') for groups A (NS) and B (EW).
 *
 * What lives here (plan §2 + §5 + §9 + §10):
 *   - Ground base (460x460) + district pads (beach sand, village grass,
 *     bazaar packed earth, mall parking lot)
 *   - One connected road network: NS avenue, EW avenue, northern ring
 *     road (z=-100, village approach), mall link road, bazaar side
 *     street (shared pattern, own lighter texture — see below)
 *   - Sidewalks + curbs along both avenues AND the ring road
 *   - Crosswalks + stop lines at all 8 junction crossings
 *   - TRAFFIC LIGHTS at all 8 junctions, cycling-ready: ONE shared
 *     red/amber/green dot material for ALL lights (returned so the
 *     coordinator's update loop can cycle them red -> amber -> green).
 *     Initial state: green lit, red/amber dimmed to 0.25.
 *   - Road signs (stop / speed / one-way) at the 6 baseline positions,
 *     plus street-name signs at the avenue corners
 *   - Parking-lot bay markings (2 rows) in the mall lot
 *   - Village dirt paths + beach boardwalk
 *
 * Fixes vs the world.js baseline this replaces:
 *   1. Traffic lights: 2 static-green lights -> 8 lights (one per
 *      junction) sharing 3 cycling dot materials.
 *   2. DARK ROAD (owner phone playtest 29 Nov 2026, screenshots 1-2:
 *      the whole road ahead reads BLACK, no markings visible). The
 *      shared road texture's asphalt base is #26262f and lives in
 *      city-shared.js (coordinator's file — NOT touched). So this file
 *      paints its OWN road texture (makeRoadTexture): mid-grey base
 *      #565660, thicker brighter white edge lines, brighter thicker
 *      double yellow centre, larger near-solid lane arrows. AND the key
 *      markings are also GEOMETRY — thin white/yellow strips slightly
 *      above the road surface (y=0.032) — so they read at driving
 *      distance even if a texture ever renders dark. Sidewalks get the
 *      same treatment (own light-concrete texture, base #8a8a92, instead
 *      of the shared #2e2e38 slabs) so pavements don't read black either.
 *      Own road materials are still registered in ctx.mats.roadMats so
 *      the rain wet-look lerp (world.js update loop, roughness /
 *      metalness only — never colour) keeps working.
 *   3. Curbs no longer run as single 400 m bars straight ACROSS the
 *      perpendicular avenue (baseline: a 15 cm bar across each road at
 *      the centre junction). Curbs and sidewalks are now SEGMENTED so
 *      they stop at every road mouth and never overlap each other.
 *   4. Roads no longer z-fight: each road sits at its own tiny height
 *      (NS 0.02, EW 0.022, links/ring 0.021); the boardwalk sits at
 *      0.03, above the NS avenue where they overlap.
 *   5. Parking lot gets a second row of bays (the lot read half-empty).
 *   6. Density (§9): new northern ring road (z=-100, full width) so the
 *      village has a real EW approach street and the map does not end
 *      at the avenues; new crosswalks + traffic lights at the mall-link
 *      and bazaar-street T-junctions (130,0) and (-125,0).
 *
 * Performance (§10, stretch targets: <=180 draw calls visible at spawn,
 * scene <=70k tris; hard budgets unchanged: <=250 draws, <100k tris):
 * this module adds ~34 draw calls and ~5k tris total (see the harness
 * report) — merged buckets, 14 bucket materials, no per-object material.
 *
 * ROUND 2 (29 Nov 2026, owner playtest fix — MAP BOUNDARY BUG, top
 * priority): driving forward, the map ENDED — the ground plane was only
 * 460x460 (+/-230), just 15 m past the +/-215 clamp, and beyond it there
 * was nothing but the flat scene background colour (white/black void).
 *   1. EXTENDED GROUND: one big 1600x1600 plane at y=-0.05 (muted
 *      grass/urban green-grey) under everything, so ground exists to
 *      +/-800 and fog-fades to the horizon from any edge, any angle.
 *      The 460x460 base + district pads stay as-is on top of it.
 *   2. BOUNDARY RING at +/-430: continuous low building frontage
 *      (facadeMats + parapet caps, inner face exactly at 430, 430..436)
 *      along the north, east and west sides, so the edge reads as the
 *      city continuing (frontage -> skyline ring -> hills). Gaps ONLY
 *      where the two avenues meet the edge; every avenue end gets a
 *      road-end treatment (striped barrier + gantry + chevron boards)
 *      and the road visibly continues past it (stub + flanking blocks),
 *      so a road never just stops in white/black. The ring road ends
 *      get a barrier + chevrons too (no gap — local street, dead end).
 *      SOUTH side is the sea (water plane z 165..225, worker C's): no
 *      building row in the water — the south treatment is the sea
 *      itself + a low far-shore town strip across the bay (z ~242) +
 *      the avenue-end barrier/gantry. East/west rows stop at z=160,
 *      where the water starts.
 *   3. COLLIDERS: buildRoads now returns { trafficLights, colliders }
 *      — one AABB { minX, maxX, minZ, maxZ } per traffic-light pole,
 *      road-sign pole, boundary block, corner tower, gantry post,
 *      barrier and chevron post. (The coordinator merges these into
 *      world.colliders, as with A/D; the trafficLights shape is
 *      unchanged.) Far-shore / stub flank blocks are >10 m past the
 *      clamp and unreachable, so they carry no colliders.
 *   Tri delta for round 2: ~2,200 (budget +3,000) — the ground
 *   extension is 1 big plane (2 tris), the rest is merged boxes.
 *
 * ROUND 3 (29 Nov 2026, owner: design MORE CAREFULLY, highest quality,
 *   size cap lifted, smoothness #1): a careful-design pass, texture /
 *   material work first, minimal geometry second. Roads: real worn
 *   asphalt (wheel-track bands, repair patches, cracks, oil stains in
 *   the road texture, now 1024x1024), per-slab sidewalk tones + cracks
 *   (512x512), mottled canvas textures on every ground pad / dirt path /
 *   boardwalk (planks) / base + far ground instead of flat colours, and
 *   wider/brighter geometry markings (edge 0.45, centre 0.42, crosswalk
 *   stripes 0.85, stop lines 0.8) that read at phone size. Cost: ZERO
 *   new tris (same boxes, new sizes), ZERO new draw calls — the old
 *   0xbbbbbb stripe bucket and 0xdddddd bay-line bucket are merged into
 *   the white marking bucket (-2 draw calls). No collider, position,
 *   return-contract or traffic-light change. Textures are painted once
 *   at load (no per-frame work, no smoothness risk); higher resolution
 *   costs a few MB of texture memory only, which the lifted size cap
 *   allows.
 *
 * Rules kept: STATIC geometry only in buckets; one material per bucket;
 * shared ctx.mats materials wherever another worker also uses them
 * (poleMat, curbMat); own materials only for roads-only things (road /
 * sidewalk textures + materials, crosswalk stripes, bay lines, marking
 * strips, sign red/white, light head, one-way plate). All positions
 * inside +/-430. Nothing above ground level stands on a road, a
 * crossing, a dirt path, or the downtown spawn sightline (x ~ 0,
 * z -8..-52).
 *
 * ROUND 8 (map expansion, 1 Dec 2026): bounds +/-215 -> +/-430.
 * Avenues extended to +/-430 (roads, sidewalks, curbs, markings;
 * lamps/trees patterns in city-nature.js); a square RING ROAD loop at
 * +/-300 with link roads to the 5 new districts (Airport, University,
 * Stadium, Port, Industrial); boundary ring moved out to +/-430
 * (inner face exactly at 430, blocks 430..436) with a SOUTH row added
 * so the ring is continuous; old +/-215 ring REMOVED; extended ground
 * 1600 -> 2400 and the dark urban base 460 -> 860 so no green step
 * shows inside the playable city; old z=-100 ring road extended to
 * +/-430 as well (it would otherwise dead-end mid-city); far-shore
 * strip + stub flanks re-placed at the new edge (flanks now past the
 * clamp, so they need no colliders; the far-shore blocks ARE inside
 * the bounds now, so they got colliders).
 *
 * ROUND 12 (W11, 2 Dec 2026 — roads like real roads): dashed centre
 * lines (3 m dash / 5 m gap) on every road except the two avenues (they
 * keep continuous double yellow); bazaar street extended z 30..44 to the
 * Big Market Hall door; crosswalks + stop lines at the 4 ring×avenue
 * junctions (both directions) + 3 link T-junctions; +4 traffic lights at
 * those junctions (12 total, same shared cycling dot mats); 2
 * mini-roundabouts ((-300,-100) 4-arm, (145,-300) 3-arm) with island,
 * ring marking, yield lines + yield signs; speed signs on the ring
 * roads, stop signs at the link T-junctions, new street names
 * (SOUTH/WEST/EAST RING RD, CRICKET GROUND, CITY PARK). Returned counts
 * extended (trafficLights / crosswalks / roundabouts / roadSigns /
 * dashedCentreDashes) for the harness.
 *
 * NOTE (round 2): ctx.mats has NO capMat (CITY-PLAN.md §4 lists one,
 * but world.js createCityMaterials never defines it — worker A defines
 * its own capMat locally, 0x2a2a33). This file does the same: its own
 * local boundCapMat, same colour as A's parapets.
 */

// Photo enhancement (ROUND 4) — the shared loader + repaint helper.
// ROUND 9 (R): asphaltNormalMap() — the shared Poly Haven asphalt_01
// normal companion (city-shared.js) for the main roads below.
import { enhanceCanvasTexture, asphaltNormalMap } from './city-shared.js';
import { getCachedFurnitureGLB } from './city-furniture.js'; // ROUND 14 (W5, W44-6): traffic-light GLB cache
import { toFloatGeometry } from './city-glb-bake.js'; // ROUND 14 (W5): de-quantize 3DAssets Int16 GLB geometry before bucketing
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'; // ROUND 14 (W5): index non-indexed GLB geometry for bucketing

// Road texture colours — exported so the harness can verify the painted
// canvas colours (plan §9: "verify via the painted canvas colours").
// Base is mid-grey (#565660), clearly lighter than the shared #26262f.
export const ROAD_BASE_FILL = '#565660';
export const ROAD_EDGE_FILL = '#f4f4f4';
export const ROAD_CENTRE_FILL = '#ffd21f';
export const SIDEWALK_BASE_FILL = '#8a8a92';

// R31 (owner 6 Dec 00:13 PKT: "roads too few, too big, not real — more
// real city roads/streets"): 15 narrower LOCAL streets (6 m carriageway
// + 1.8 m footpaths each side, vs 8-10 m avenues/ring) forming real
// city blocks between the avenues, ring roads and districts. Every
// corridor below was audited against the full built world's 2321
// colliders (gcc-r5-harness/check-r31-roads.mjs): 0 building/venue
// overlaps, clear of Minar park, City Park, cricket, stadium, cinema,
// lake, river, sea/beach sand, runways + approach bands. Exported as
// [x1, z1, x2, z2] centrelines so the red-route graph
// (modules/city-route.js) can mirror them exactly.
export const R31_LOCAL_STREETS = [
  [84, -300, 84, -78],    // north ring -> northern ring -> mosque east road
  [84, -78, 300, -78],    // mosque north road extended east to east ring
  [270, -100, 270, 0],    // NE inner vertical (northern ring -> EW avenue)
  [170, 0, 170, 130],     // SE vertical (EW avenue -> beach-side street)
  [90, 68, 300, 68],      // SE horizontal (cul-de-sac west -> east ring)
  [170, 130, 300, 130],   // beach-side street -> east ring
  [-190, -100, -190, 125],// west inner vertical (northern ring -> SW street)
  [-190, -80, -40, -80],  // NW horizontal (cul-de-sac east, downtown edge)
  [-190, 80, -50, 80],    // SW horizontal (cul-de-sac east)
  [-190, 125, -105, 125],  // SW beach-side street (cul-de-sac east)
  [-260, -100, -260, 80], // west-of-river vertical
  [-300, -80, -260, -80], // west ring -> west-of-river street (north)
  [-300, 80, -260, 80],   // west ring -> west-of-river street (south)
  [-28, 252, -28, 300],   // South Airport link extended north to south ring
  [-28, 252, 236, 252],   // south street (airport link -> stadium west side)
];

/**
 * Own lighter road texture (ROUND 3: 1024x1024 — the size cap is lifted,
 * and the road is the surface the player stares at most, so it gets the
 * sharpest canvas; all drawing stays in 512-space under a 2x scale, so
 * every marking coordinate is unchanged). One texture is painted; each
 * road clones it and sets its own repeat.
 */
export function makeRoadTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.scale(2, 2); // draw in 512-space; the canvas stores it at 1024
  g.fillStyle = ROAD_BASE_FILL; g.fillRect(0, 0, 512, 512);
  // Light asphalt noise (faint light speckle + a little dark grain —
  // NO big dark patches, so the tile never averages to black).
  // ROUND 9 (W): finer speckle (was 3200 × 3 px) — a crisper grain so
  // the procedural fallback reads as asphalt, not flat grey, if the
  // photo ever fails to load.
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = Math.random() < 0.6 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  for (let i = 0; i < 5; i++) { // faint lighter worn patches
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.beginPath();
    g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 14 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // ROUND 3 — careful road surface: wheel-track wear (tyres polish and
  // darken two bands per lane), repair patches, hairline cracks, oil
  // stains. Canvas x maps across the 10 m road (centre 256); lane
  // centres sit at +/-2.5 m (+/-128 px), tyres at lane centre +/-0.8 m
  // (+/-41 px). Drawn BEFORE the lines below, so the painted markings
  // stay on top of the wear, as on a real repainted road.
  for (const tx of [87, 169, 343, 425]) { // tyre bands
    g.fillStyle = 'rgba(0,0,0,0.07)';
    g.fillRect(tx - 13, 0, 26, 512);
    g.fillStyle = 'rgba(0,0,0,0.05)';
    g.fillRect(tx - 6, 0, 12, 512);
  }
  // Repair patches: one darker + one lighter asphalt patch, tar seam.
  g.fillStyle = '#4e4e58'; g.fillRect(60, 300, 150, 90);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
  g.strokeRect(60, 300, 150, 90);
  g.fillStyle = '#5e5e68'; g.fillRect(330, 80, 120, 70);
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
  g.strokeRect(330, 80, 120, 70);
  // Hairline cracks: jagged dark polylines, one per lane.
  function crack(x0, y0, steps, dx, dy) {
    g.strokeStyle = 'rgba(0,0,0,0.30)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0, y0);
    let x = x0, y = y0;
    for (let i = 0; i < steps; i++) {
      x += dx + (Math.random() * 16 - 8);
      y += dy;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  crack(120, 40, 6, 4, 24);
  crack(400, 300, 6, -5, 26);
  // Oil stains: small dark ellipses near the lane centres.
  for (const [ox, oy, orx, ory] of [[384, 200, 18, 10], [128, 420, 14, 8]]) {
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.beginPath();
    g.ellipse(ox, oy, orx, ory, 0, 0, Math.PI * 2);
    g.fill();
  }
  // Edge lines: thick bright white (was 7 px #c8c8c8).
  paintRoadMarkings(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  // ROUND 9 (R): Poly Haven asphalt_01 PBR set (assets/textures/,
  // 1k, landed 1 Dec): the DIFFUSE (asphalt_01_diffuse_1k.jpg) as the
  // base; the painted lane markings are re-drawn on top (the photo is
  // bare asphalt). The painter draws in 512-space under a 2x scale,
  // so the details callback re-applies it. The NORMAL companion
  // (asphalt_01_nor_gl_1k.jpg) is wired per road in addRoad() — one
  // clone of the shared asphaltNormalMap() singleton, same repeat as
  // the diffuse clone, so the bump stays aligned with the tiling.
  // No roughness companion on purpose: world.js applyWeather lerps
  // road roughness every frame (dry 0.9 / night 0.22 / rain 0.12) and
  // a roughnessMap would multiply and break the wet/dry look.
  enhanceCanvasTexture(t, c, 'asphalt_01_diffuse_1k.jpg', (gg) => {
    gg.save(); gg.scale(2, 2); paintRoadMarkings(gg); gg.restore();
  });
  return t;
}

// Road markings (edge lines, double yellow centre, lane arrow) in
// 512-space: painted in pass 1 AND re-painted over the photo on
// enhancement — the photo is bare asphalt, so without this the road
// would lose its lane lines. Deterministic (no Math.random), safe to
// run twice.
function paintRoadMarkings(g) {
  // Edge lines: thick bright white (was 7 px #c8c8c8).
  g.fillStyle = ROAD_EDGE_FILL;
  g.fillRect(10, 0, 10, 512);
  g.fillRect(492, 0, 10, 512);
  // Centre: double yellow, brighter + thicker (was 6 px #c9a227).
  g.fillStyle = ROAD_CENTRE_FILL;
  g.fillRect(242, 0, 8, 512);
  g.fillRect(262, 0, 8, 512);
  // Lane arrow: larger, near-solid white (was 0.75 alpha, smaller).
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.moveTo(256, 100); g.lineTo(230, 160); g.lineTo(246, 160);
  g.lineTo(246, 212); g.lineTo(266, 212); g.lineTo(266, 160); g.lineTo(282, 160);
  g.closePath(); g.fill();
}

// ROUND 9 (R): PBR normal companion for a road-texture clone — one
// clone of the shared asphaltNormalMap() singleton (city-shared.js),
// same repeat as the diffuse clone so the bump tiles with the
// asphalt. Clones share the three.js Source with the singleton, so
// the one photo repaint (asphalt_01_nor_gl_1k.jpg) updates every
// road; the clone's own needsUpdate only uploads the flat-normal
// fallback at build time. No roughnessMap anywhere on roads:
// world.js applyWeather lerps road roughness every frame (dry 0.9 /
// night 0.22 / rain 0.12) and a roughnessMap would multiply and
// break the wet/dry look.
function roadNormalFor(diffuseTex) {
  const nm = asphaltNormalMap().clone();
  nm.needsUpdate = true;
  nm.repeat.copy(diffuseTex.repeat);
  nm.anisotropy = 4; // match the diffuse sampling at glancing angles
  return nm;
}

/** RED-BRICK sidewalk texture (ROUND 4, Worker C): the reference game's
 * strongest street cue is red-brick sidewalks against grey asphalt.
 * Painted brick courses (offset rows, dark mortar, varied red faces) as
 * the first-load fallback, repainted with the EXISTING photo
 * assets/textures/brick-red-512.jpg (Worker B, do not re-download),
 * tinted slightly darker red so it reads brick, not pink. Side streets
 * keep the concrete pavement texture. */
export function makeBrickSidewalkTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#5e241d'; g.fillRect(0, 0, 512, 512); // mortar
  const reds = ['#a83c30', '#96402f', '#b04a38', '#8f3a2c', '#a84434'];
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const off = row % 2 ? 32 : 0;
    for (let col = -1; col < 9; col++) {
      g.fillStyle = reds[(row * 3 + col + 9) % reds.length];
      g.fillRect(col * 64 + off + 2, y + 2, 60, 28);
    }
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 28);
  t.userData.canvas = c;
  enhanceCanvasTexture(t, c, 'brick-red-512.jpg', null, '#7a1f18', 0.30);
  return t;
}

/** Own lighter sidewalk texture (ROUND 3: 512x512, drawn in 256-space under a 2x scale): light concrete + joints. */
export function makeSidewalkTexture(THREE) {  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = SIDEWALK_BASE_FILL; g.fillRect(0, 0, 256, 256);
  // ROUND 3 — careful pavement: every slab its own slight tone, so the
  // pavement reads as laid slabs, not one flat sheet.
  for (let cy = 0; cy < 4; cy++) {
    for (let cx = 0; cx < 4; cx++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
      g.fillRect(cx * 64, cy * 64, 64, 64);
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y <= 256; y += 64) g.fillRect(0, y, 256, 2);
  for (let x = 0; x <= 256; x += 64) g.fillRect(x, 0, 2, 256);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.15)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // ROUND 3 — hairline cracks across slabs + a few stains.
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(30, 20); g.lineTo(44, 70); g.lineTo(38, 120); g.lineTo(52, 180); g.stroke();
  g.beginPath(); g.moveTo(200, 150); g.lineTo(190, 200); g.lineTo(205, 250); g.stroke();
  for (const [sx, sy, sr] of [[90, 200, 12], [180, 60, 9]]) {
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.beginPath(); g.ellipse(sx, sy, sr, sr * 0.6, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  // ROUND 4: real concrete-pavement photo — it carries its own slab
  // joints, so nothing is re-painted on top.
  enhanceCanvasTexture(t, c, 'pavement-512.jpg', null);
  return t;
}

/**
 * ROUND 3 — mottled ground texture for the district pads / dirt paths /
 * boardwalk / base + far ground (one shared painter, per-kind detail).
 * kind: 'sand' | 'grass' | 'earth' | 'lot' | 'dirt' | 'boardwalk' |
 * 'base' | 'far'. `horizontal` turns along-path bands sideways (EW dirt
 * paths, whose canvas x runs along the path). The base colour is baked
 * into the canvas, so a material using it keeps the default white
 * colour — setting colour AND map would darken it twice. 256x256.
 */
export function makePadTexture(THREE, base, kind, horizontal = false, size = 256) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  if (size !== 256) g.scale(size / 256, size / 256); // draw in 256-space
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  // Large soft blotches: slightly lighter/darker patches of the same
  // ground, so it reads as real earth / grass / sand, not a flat sheet.
  const tones = {
    sand: ['#b59a6a', '#cdb287', '#a8895c'],
    grass: ['#243320', '#35492c', '#3d5230'],
    earth: ['#1d1610', '#2e241a', '#33291d'],
    lot: ['#20202a', '#14141c', '#232330'],
    dirt: ['#5d4527', '#7a5e3a', '#54401f'],
    boardwalk: ['#7a5e3a', '#9a7a52', '#86684a'],
    base: ['#14141e', '#1c1c26', '#101018'],
    far: ['#46543f', '#35402f', '#4a5240'],
  }[kind] || [];
  for (let i = 0; i < 14; i++) {
    g.fillStyle = tones[i % tones.length];
    g.globalAlpha = 0.10 + Math.random() * 0.08;
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 256,
      24 + Math.random() * 46, 14 + Math.random() * 26, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 400; i++) { // speckle
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.10)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Along-path bands: vertical in canvas by default (NS paths / the
  // bazaar street run along the canvas vertical), horizontal for EW paths.
  function vBand(gg, x, w, style) { // vertical band (along the path)
    if (horizontal) { gg.fillStyle = style; gg.fillRect(0, x, 256, w); }
    else { gg.fillStyle = style; gg.fillRect(x, 0, w, 256); }
  }
  // Ground bands (worn path / ruts) in 256-space: painted in pass 1
  // AND re-painted over the dirt photo on enhancement — the photo is
  // bare dirt, so without this the paths would lose their ruts.
  // Deterministic (no Math.random), safe to run twice.
  function paintPadBands(gg) {
    if (kind === 'earth') {
      // Worn path down the middle of the bazaar pad, ruts either side.
      vBand(gg, 108, 40, 'rgba(255,255,255,0.05)');
      vBand(gg, 104, 8, 'rgba(0,0,0,0.12)');
      vBand(gg, 144, 8, 'rgba(0,0,0,0.12)');
    }
    if (kind === 'dirt') {
      // Twin ruts along the dirt path + a lighter worn centre.
      vBand(gg, 84, 10, 'rgba(0,0,0,0.12)');
      vBand(gg, 162, 10, 'rgba(0,0,0,0.12)');
      vBand(gg, 118, 20, 'rgba(255,255,255,0.05)');
    }
  }
  paintPadBands(g);
  if (kind === 'boardwalk') {
    // Planks run along the boardwalk (canvas horizontal): 8 rows, each
    // its own tone, dark seams between rows, staggered end joints.
    for (let r = 0; r < 8; r++) {
      const y = r * 32;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
      g.fillRect(0, y, 256, 32);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, 256, 2);
      const jx = (r * 97) % 256; // staggered joint
      g.fillRect(jx, y, 2, 32);
      g.fillRect((jx + 128) % 256, y, 2, 32);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  // ROUND 4: real ground photo per kind ('base' keeps its painted
  // mottling — it is the dark under-city base, mostly covered).
  // Boardwalk / sand / grass / lot use the photo alone (it carries its
  // own planks / grain); earth + dirt get their bands re-painted.
  const padPhoto = {
    sand: 'sand-512.jpg', grass: 'grass-512.jpg', earth: 'dirt-512.jpg',
    dirt: 'dirt-512.jpg', lot: 'asphalt_01_1k.jpg', boardwalk: 'planks-512.jpg', // ROUND 9 (W): lot uses the Poly Haven asphalt too
    far: 'grass-512.jpg',
  }[kind];
  if (padPhoto) {
    const needsBands = kind === 'earth' || kind === 'dirt';
    enhanceCanvasTexture(t, c, padPhoto, needsBands ? (gg) => {
      gg.save();
      if (size !== 256) gg.scale(size / 256, size / 256);
      paintPadBands(gg);
      gg.restore();
    } : null);
  }
  return t;
}

/** Road-end barrier texture (256x32): red/white diagonal stripes. */
export function makeBarrierTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#d21f26';
  for (let x = -32; x < 256; x += 64) {
    g.beginPath();
    g.moveTo(x, 32); g.lineTo(x + 32, 0); g.lineTo(x + 64, 0); g.lineTo(x + 32, 32);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Road-end chevron texture (128x64): red chevrons on white. */
export function makeChevronTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#d21f26';
  for (const x0 of [8, 68]) {
    g.beginPath();
    g.moveTo(x0, 8); g.lineTo(x0 + 26, 32); g.lineTo(x0, 56);
    g.lineTo(x0 + 14, 56); g.lineTo(x0 + 40, 32); g.lineTo(x0 + 14, 8);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Yield-sign texture (128x128): red-bordered white inverted triangle
 * (point down) on a transparent background. ROUND 12 (W11). */
export function makeYieldTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.beginPath();
  g.moveTo(8, 10); g.lineTo(120, 10); g.lineTo(64, 118);
  g.closePath();
  g.fillStyle = '#d21f26'; g.fill();
  g.beginPath();
  g.moveTo(20, 22); g.lineTo(108, 22); g.lineTo(64, 104);
  g.closePath();
  g.fillStyle = '#f4f4f4'; g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Extended-ground colour (round 2): muted grass / urban outskirts
// green-grey — close enough to the dark base that the step at +/-230
// barely reads, green enough to read as fields past the city edge.
export const EXTENDED_GROUND_FILL = '#3d4a38';
export const EXTENDED_GROUND_SIZE = 2400; // ROUND 8: 1600 -> 2400 (bounds ±430)

// ROUND 13 (W10) — OPPOSITE-PHASE TRAFFIC LIGHTS (pure, testable).
// The cycle timings are the R12 W11 ones, UNCHANGED: 13.5 s total,
// group A green 6 s -> amber 1.5 s -> red 6 s. Group B is the exact
// opposite: red while A is green/amber, green for the first 4.5 s of
// A's red, amber for the last 1.5 s (its own warning before A turns
// green again). Invariants: never both green, never both amber, and
// whenever one group is green the other is red — N/S green while E/W
// red, and vice versa. world.js calls this every frame with its
// shared tlTimer and sets both dot-material sets.
export function trafficLightPhase(timer) {
  const CYCLE = 13.5;
  const phase = ((timer % CYCLE) + CYCLE) % CYCLE;
  const a = phase < 6 ? 'green' : phase < 7.5 ? 'amber' : 'red';
  const b = phase < 7.5 ? 'red' : phase < 12 ? 'green' : 'amber';
  return { a, b };
}

export function buildRoads(ctx) {
  const THREE = ctx.THREE;
  const { group, bucketAdd, xform, place, boxGeo, mats, tex, addSign } = ctx;

  // Own textures (painted once here, cloned per road for its repeat).
  const roadTexBase = makeRoadTexture(THREE);
  const sidewalkTex = makeSidewalkTexture(THREE);
  sidewalkTex.repeat.set(1, 28);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });
  // ROUND 4 (Worker C): red-brick sidewalks on the two MAIN avenues only
  // (NS + EW); the ring road + side streets keep the concrete pavement.
  const brickSidewalkMat = new THREE.MeshStandardMaterial({
    map: makeBrickSidewalkTexture(THREE), roughness: 0.95,
  });
  brickSidewalkMat.userData.isBrickSidewalk = true; // harness check

  // Round-2 colliders (returned so the coordinator can merge them into
  // world.colliders — same shape as worker A/D: { minX, maxX, minZ, maxZ }).
  const colliders = [];
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }

  /* ------------------------------------------------------------------ */
  /* Ground base + district ground pads (individual meshes, as before:  */
  /* each pad has its own colour/texture so they cannot share a bucket) */
  /* ------------------------------------------------------------------ */
  // ROUND 3: the dark base is no longer a flat sheet — a very subtle
  // mottled texture, so the ground under the city reads as real land.
  // ROUND 8: the dark base grows with the city — 460 -> 860 (repeat
  // 24 -> 44 keeps the same texel density), so no green step shows
  // inside the playable area; the muted far ground only shows past
  // the ±430 edge.
  const baseGroundTex = makePadTexture(THREE, '#181822', 'base');
  baseGroundTex.repeat.set(44, 44);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(860, 860),
    new THREE.MeshStandardMaterial({ map: baseGroundTex, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // ROUND 2 — EXTENDED GROUND (the boundary-bug fix): one big plane far
  // beyond the playable bounds, at y=-0.05 UNDER the 460 base (no
  // z-fight: 5 cm below it), so from any edge, at any camera angle,
  // there is ground under the horizon instead of void. Muted
  // grass/urban colour; the day fog (density ~0.0042) washes it to the
  // horizon long before its edge at +/-800 is ever visible.
  // ROUND 3: mottled field tones (same muted family) so the outskirts
  // read as real fields, not a flat green sheet.
  const farGroundTex = makePadTexture(THREE, '#3d4a38', 'far');
  farGroundTex.repeat.set(28, 28);
  const farGround = new THREE.Mesh(
    new THREE.PlaneGeometry(EXTENDED_GROUND_SIZE, EXTENDED_GROUND_SIZE),
    new THREE.MeshStandardMaterial({ map: farGroundTex, roughness: 1.0 })
  );
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -0.05;
  farGround.receiveShadow = true;
  group.add(farGround);

  // texKind: optional makePadTexture kind ('sand'/'grass'/...); the base
  // colour is baked into the texture, so a textured pad uses the default
  // white material colour. repX/repZ tile the texture across the pad;
  // horizontal turns along-path bands sideways (EW dirt paths).
  function groundPad(x, z, w, d, color, y = 0.01, texKind = null, repX = 1, repZ = 1, horizontal = false) {
    let mat;
    if (texKind) {
      const t = makePadTexture(THREE, '#' + color.toString(16).padStart(6, '0'), texKind, horizontal);
      t.repeat.set(repX, repZ);
      mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
    } else {
      mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
    }
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      mat
    );
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    p.receiveShadow = true;
    group.add(p);
    return p;
  }
  const groundPadMats = [ // ROUND 13 (W41 §3): snow cover registers these
    groundPad(0, 155, 200, 110, 0xc2a878, 0.012, 'sand', 6, 3).material,   // beach sand (z 100..210)
    groundPad(0, -155, 190, 110, 0x2c3a24, 0.012, 'grass', 6, 3).material,  // village grass (z -210..-100)
    groundPad(-125, 0, 90, 80, 0x241d18, 0.012, 'earth', 3, 3).material,   // bazaar packed earth
    groundPad(130, 28, 110, 46, 0x181820, 0.012, 'lot', 4, 2).material,  // mall parking lot
  ];

  /* ------------------------------------------------------------------ */
  /* Roads (one connected network). Each road gets its own material     */
  /* (registered in ctx.mats.roadMats so the rain wet-look keeps        */
  /* working) with a clone of the OWN lighter road texture carrying     */
  /* that road's repeat. Heights are staggered by 1-2 mm so overlapping */
  /* roads never z-fight (baseline: all at 0.02).                       */
  /* ------------------------------------------------------------------ */
  function addRoad(cx, cz, width, length, vertical, y = 0.02) {
    const t = roadTexBase.clone();
    t.needsUpdate = true;
    t.repeat.set(1, Math.max(1, Math.round(length / 14)));
    const nm = roadNormalFor(t);
    const mat = new THREE.MeshStandardMaterial({
      map: t, normalMap: nm, roughness: 0.9, metalness: 0.05,
    });
    mats.roadMats.push(mat); // wet-road lerp in the update loop
    const road = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = vertical ? 0 : Math.PI / 2;
    road.position.set(cx, y, cz);
    road.receiveShadow = true;
    group.add(road);
    return road;
  }
  addRoad(0, 0, 10, 860, true, 0.02);     // NS avenue (x=0, z -430..430)
  addRoad(0, 0, 10, 860, false, 0.022);   // EW avenue (z=0, x -430..430)
  addRoad(0, -100, 8, 860, false, 0.021); // northern ring road (z=-100, village approach)
  addRoad(130, 0, 10, 60, true, 0.023);   // mall link road (x=130, z -30..30)
  addRoad(-125, 0, 8, 60, true, 0.023);   // bazaar side street (x=-125, z -30..30)
  // ROUND 12 (W11): bazaar street extension to the Big Market Hall door
  // (hall front z=45, entrance gap x -129..-121) — the street used to
  // stop 15 m short of the hall. Ends at z=44, at the hall front wall.
  addRoad(-125, 37, 8, 14, true, 0.023);   // bazaar street extension (z 30..44)

  /* ---------- ROUND 8 — new ring road (square loop at +/-300) ---------- */
  // 10 m wide, connecting the avenues; the link roads below hang off it.
  addRoad(0, -300, 10, 600, false, 0.021); // north ring (z=-300, x -300..300)
  addRoad(0, 300, 10, 600, false, 0.021);  // south ring (z=300)
  addRoad(-300, 0, 10, 600, true, 0.023);  // west ring (x=-300, z -300..300)
  addRoad(300, 0, 10, 600, true, 0.023);   // east ring (x=300)

  /* ---------- ROUND 8 — link roads to the 5 new districts ---------- */
  // Axis-aligned, 8 m wide. Port (360,0) sits ON the EW avenue and
  // Industrial (-300,280) sits ON the west ring road — no link needed
  // for those two (Industrial gets a 20 m stub into the district).
  addRoad(145, -245, 8, 110, true, 0.023);  // Airport link (x=145, z -300..-190 — R13 W22: ends at the terminal south face; was running through the terminal)
  addRoad(-280, -280, 8, 40, true, 0.023);  // University link (x=-280, z -300..-260)
  addRoad(266, 274, 8, 52, true, 0.023);    // Stadium link (x=266, z 248..300 — R13 W22: bowl moved to (266,266); ends at the concourse slab edge z=248; y 0.023 per W22-3)
  addRoad(-290, 280, 8, 20, false, 0.021);  // Industrial stub (x -300..-280, z=280)

  /* ------------------------------------------------------------------ */
  /* GEOMETRY MARKINGS (§9): thin white/yellow strips slightly above    */
  /* the road (y=0.032, just under the crosswalk-stripe tops at 0.04)   */
  /* so they read at driving distance even if a texture renders dark.   */
  /* Edge strips sit exactly over the texture edge lines; centre strips */
  /* sit over the texture double-yellow. Centre lines BREAK at every   */
  /* junction (real roads do); edge lines run continuous. Merged into  */
  /* 2 buckets (white / yellow) — 2 draw calls for the whole network.  */
  /* ------------------------------------------------------------------ */
  const markWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const markYellowMat = new THREE.MeshBasicMaterial({ color: 0xffd21f });
  // ROUND 5 (Worker A — tris cut): marking strips are flat paint on the
  // road — only the top face is ever visible (the 0.015 m sides and the
  // underside face the road / are 1.5 cm tall). A pre-rotated flat
  // plane at the old box-TOP height reads pixel-identical from every
  // street-level angle and costs 2 tris instead of 12.
  const markPlaneGeo = new THREE.PlaneGeometry(1, 1);
  markPlaneGeo.rotateX(-Math.PI / 2); // flat on the XZ plane, normal +y
  // Strip along the road: plane w (across) x len (along); vertical
  // = true runs along Z (NS), false runs along X (EW).
  function hStrip(mat, cx, cz, w, len, vertical) {
    bucketAdd(mat, markPlaneGeo,
      xform(cx, 0.0395, cz, vertical ? 0 : Math.PI / 2, w, 1, len));
  }
  // Centre-line segments for a road along one axis, breaking at junctions.
  // junctions: positions along the axis where the line must break.
  function centreStrips(mat, fixed, halfOffset, vertical, from, to, junctions) {
    let start = from;
    for (const j of [...junctions, to].sort((a, b) => a - b)) {
      const end = j === to ? to : j - 7;
      if (end > start) {
        const len = end - start, mid = (start + end) / 2;
        for (const s of [-1, 1]) {
          if (vertical) hStrip(mat, fixed + s * halfOffset, mid, 0.42, len, true);
          else hStrip(mat, mid, fixed + s * halfOffset, 0.42, len, false);
        }
      }
      start = j === to ? to : j + 7;
    }
  }
  // ROUND 12 (W11) — DASHED centre lines: real roads dash their centre
  // line (3 m dash / 5 m gap). Same junction breaks as centreStrips.
  // Avenues keep their continuous double yellow (correct for a main
  // avenue); every other road goes dashed. Counts dashes for the report.
  let dashedDashes = 0;
  function dashedCentreStrips(mat, fixed, halfOffset, vertical, from, to, junctions) {
    let start = from;
    for (const j of [...junctions, to].sort((a, b) => a - b)) {
      const end = j === to ? to : j - 7;
      if (end > start) {
        for (let d = start; d + 1.5 <= end; d += 8) {
          const dEnd = Math.min(d + 3, end);
          if (dEnd - d < 1.5) break;
          const len = dEnd - d, mid = (d + dEnd) / 2;
          for (const s of [-1, 1]) {
            if (vertical) hStrip(mat, fixed + s * halfOffset, mid, 0.42, len, true);
            else hStrip(mat, mid, fixed + s * halfOffset, 0.42, len, false);
          }
          dashedDashes++;
        }
      }
      start = j === to ? to : j + 7;
    }
  }
  // NS avenue (10 m): edges +/-4.63, centre +/-0.20; junctions z=0,+/-100.
  // ROUND 3: strips are wider (edge 0.45, centre 0.42) so the markings
  // read at phone size and driving distance — same boxes, same tri count.
  // ROUND 8: avenue runs to +/-430 now.
  hStrip(markWhiteMat, -4.63, 0, 0.45, 860, true);
  hStrip(markWhiteMat, 4.63, 0, 0.45, 860, true);
  centreStrips(markYellowMat, 0, 0.20, true, -430, 430, [-300, -100, 0, 100, 300]);
  // EW avenue (10 m): edges +/-4.63, centre +/-0.20; junctions x=0,+/-100.
  hStrip(markWhiteMat, 0, -4.63, 0.45, 860, false);
  hStrip(markWhiteMat, 0, 4.63, 0.45, 860, false);
  centreStrips(markYellowMat, 0, 0.20, false, -430, 430, [-300, -100, 0, 100, 300]);
  // Northern ring road (8 m): edges +/-3.70, centre +/-0.16; junction x=0.
  hStrip(markWhiteMat, 0, -103.7, 0.45, 860, false);
  hStrip(markWhiteMat, 0, -96.3, 0.45, 860, false);
  // ROUND 12 (W11): dashed centre (breaks at the west/east ring crossings
  // too — the mini-roundabout sits at (-300,-100)).
  dashedCentreStrips(markYellowMat, -100, 0.16, false, -430, 430, [-300, 0, 300]);
  // Mall link road (10 m, x=130): edges + centre, no junctions.
  hStrip(markWhiteMat, 125.37, 0, 0.45, 56, true);
  hStrip(markWhiteMat, 134.63, 0, 0.45, 56, true);
  dashedCentreStrips(markYellowMat, 130, 0.20, true, -28, 28, [0]);
  // Bazaar side street (8 m, x=-125): edges + centre, no junctions.
  hStrip(markWhiteMat, -128.7, 0, 0.45, 56, true);
  hStrip(markWhiteMat, -121.3, 0, 0.45, 56, true);
  dashedCentreStrips(markYellowMat, -125, 0.16, true, -28, 44, [0]);
  // ROUND 12 (W11): hall-door extension edges (z 30..44).
  hStrip(markWhiteMat, -128.7, 37, 0.45, 14, true);
  hStrip(markWhiteMat, -121.3, 37, 0.45, 14, true);

  /* ---------- ROUND 8 — markings for the new ring road + links ---------- */
  // Ring roads (10 m): edges +/-4.63, centre +/-0.20; centre line
  // breaks at the avenue crossings + link T-junctions.
  // North ring (z=-300): junctions x=0 (NS ave), 145 (Airport link), -280 (University link).
  hStrip(markWhiteMat, 0, -304.63, 0.45, 600, false);
  hStrip(markWhiteMat, 0, -295.37, 0.45, 600, false);
  dashedCentreStrips(markYellowMat, -300, 0.20, false, -300, 300, [-280, 0, 145]);
  // South ring (z=300): junction x=0, 280 (Stadium link).
  hStrip(markWhiteMat, 0, 295.37, 0.45, 600, false);
  hStrip(markWhiteMat, 0, 304.63, 0.45, 600, false);
  dashedCentreStrips(markYellowMat, 300, 0.20, false, -300, 300, [0, 266]);
  // West ring (x=-300): junctions z=0 (EW ave), -100 (old ring road).
  hStrip(markWhiteMat, -304.63, 0, 0.45, 600, true);
  hStrip(markWhiteMat, -295.37, 0, 0.45, 600, true);
  dashedCentreStrips(markYellowMat, -300, 0.20, true, -300, 300, [-100, 0]);
  // East ring (x=300): junction z=0.
  hStrip(markWhiteMat, 295.37, 0, 0.45, 600, true);
  hStrip(markWhiteMat, 304.63, 0, 0.45, 600, true);
  dashedCentreStrips(markYellowMat, 300, 0.20, true, -300, 300, [-100, 0]);
  // Link roads (8 m): edges +/-3.70, centre +/-0.16, no junctions.
  // Airport link (x=145, z -300..-170).
  hStrip(markWhiteMat, 141.3, -245, 0.45, 110, true);
  hStrip(markWhiteMat, 148.7, -245, 0.45, 110, true);
  // ROUND 12 (W11): centre line starts at z=-293 — the mini-roundabout
  // island (r 2.2) + ring marking sit at the link's south end.
  dashedCentreStrips(markYellowMat, 145, 0.16, true, -293, -190, []);
  // University link (x=-280, z -300..-260).
  hStrip(markWhiteMat, -283.7, -280, 0.45, 40, true);
  hStrip(markWhiteMat, -276.3, -280, 0.45, 40, true);
  dashedCentreStrips(markYellowMat, -280, 0.16, true, -293, -260, []);
  // Stadium link (x=266, z 248..300).
  hStrip(markWhiteMat, 262.3, 274, 0.45, 52, true);
  hStrip(markWhiteMat, 269.7, 274, 0.45, 52, true);
  dashedCentreStrips(markYellowMat, 266, 0.16, true, 248, 293, []);
  // Industrial stub (z=280, x -300..-280).
  hStrip(markWhiteMat, -290, 276.3, 0.45, 20, false);
  hStrip(markWhiteMat, -290, 283.7, 0.45, 20, false);
  dashedCentreStrips(markYellowMat, 280, 0.16, false, -293, -280, []);

  /* ------------------------------------------------------------------ */
  /* Sidewalks (3 m wide) + curbs — SEGMENTED so they stop at every    */
  /* road mouth and never overlap each other or run across a road       */
  /* (baseline: single 400 m bars straight across the perpendicular     */
  /* avenue). One bucket per material: all sidewalks -> 1 mesh, all    */
  /* curbs -> 1 mesh.                                                   */
  /* ------------------------------------------------------------------ */
  function addSidewalkRun(cx, cz, len, vertical, mat = sidewalkMat) {
    bucketAdd(mat, new THREE.PlaneGeometry(3, len),
      xform(cx, 0.015, cz, 0, 1, 1, 1, -Math.PI / 2, vertical ? 0 : Math.PI / 2),
      { receiveShadow: true });
  }
  function addCurbRun(cx, cz, len, vertical) {
    bucketAdd(mats.curbMat, new THREE.BoxGeometry(0.3, 0.15, len),
      xform(cx, 0.075, cz, vertical ? 0 : Math.PI / 2),
      { castShadow: true, receiveShadow: true });
  }
  // NS avenue sidewalks + curbs (x=+/-6.5 / +/-5.1, full length; the EW
  // avenue and ring road surfaces cover the crossing patches).
  // ROUND 4: the two main avenues get the red-brick sidewalk material.
  // ROUND 8: sidewalks run the full +/-430; curbs are segmented to skip
  // the EW avenue (z -5..5), the old ring road (z -108..-92) and the
  // new ring road (z -308..-292 / 292..308).
  // ROUND 9 (W): the NS sidewalks STOP at the water (z 158) and resume
  // past the bridge landing (z 232) — they no longer run under the sea.
  // The bridge deck itself is the pedestrian crossing (z 158..232).
  addSidewalkRun(-6.5, -136, 588, true, brickSidewalkMat); addSidewalkRun(6.5, -136, 588, true, brickSidewalkMat);
  addSidewalkRun(-6.5, 331, 198, true, brickSidewalkMat); addSidewalkRun(6.5, 331, 198, true, brickSidewalkMat);
  for (const sx of [-5.1, 5.1]) {
    // ROUND 9 (W): the 108..288 curb run is split at the water too —
    // 108..158 + 232..288 — so no curb runs under the sea.
    for (const [cz, len] of [[-369, 122], [-198, 180], [-50, 90], [50, 90], [133, 50], [260, 56], [369, 122]]) {
      addCurbRun(sx, cz, len, true); // skips EW ave + both ring roads + the sea
    }
  }
  // EW avenue sidewalks + curbs (z=+/-6.5 / +/-5.1), skipping the NS
  // avenue (x -8..8), mall link (x 125..135), bazaar street (x -129..-121)
  // and the new ring roads (x -308..-292 / 292..308).
  for (const sz of [-6.5, 6.5]) {
    addSidewalkRun(-369, sz, 122, false, brickSidewalkMat); addSidewalkRun(-210.5, sz, 163, false, brickSidewalkMat);
    addSidewalkRun(-64.5, sz, 113, false, brickSidewalkMat); addSidewalkRun(66.5, sz, 117, false, brickSidewalkMat);
    addSidewalkRun(213.5, sz, 157, false, brickSidewalkMat); addSidewalkRun(369, sz, 122, false, brickSidewalkMat);
  }
  for (const sz of [-5.1, 5.1]) {
    for (const [cx, len] of [[-369, 122], [-210.5, 163], [-64.5, 113], [66.5, 117], [213.5, 157], [369, 122]]) {
      addCurbRun(cx, sz, len, false);
    }
  }
  // Northern ring road sidewalks + curbs (z=-100 +/-6.5 / +/-5.1),
  // skipping the NS avenue (x -8..8). ROUND 8: extended to +/-430.
  for (const sz of [-106.5, -93.5]) {
    addSidewalkRun(-369, sz, 122, false); addSidewalkRun(-150, sz, 284, false);
    addSidewalkRun(150, sz, 284, false); addSidewalkRun(369, sz, 122, false);
  }
  for (const sz of [-105.1, -94.9]) {
    addCurbRun(-369, sz, 122, false); addCurbRun(-150, sz, 284, false);
    addCurbRun(150, sz, 284, false); addCurbRun(369, sz, 122, false);
  }

  /* ---------- ROUND 8 — ring-road (±300) sidewalks + curbs ---------- */
  // Segmented runs: sidewalks at +/-6.5, curbs at +/-5.1 from the
  // centreline; segments break at the avenue crossings + link
  // T-junctions + the old ring road crossing (west ring only).
  function addRoadEdge(fixed, vertical, segs) {
    for (const s of [-6.5, 6.5]) {
      for (const [c, len] of segs) {
        if (vertical) addSidewalkRun(fixed + s, c, len, true);
        else addSidewalkRun(c, fixed + s, len, false);
      }
    }
    for (const s of [-5.1, 5.1]) {
      for (const [c, len] of segs) {
        if (vertical) addCurbRun(fixed + s, c, len, true);
        else addCurbRun(c, fixed + s, len, false);
      }
    }
  }
  // North ring (z=-300): breaks at NS ave (x -8..8), Airport link (141..149), University link (-284..-276).
  addRoadEdge(-300, false, [[-288, 8], [-142, 268], [74.5, 133], [220.5, 143]]);
  // South ring (z=300): breaks at NS ave (x -8..8), Stadium link (276..284).
  addRoadEdge(300, false, [[-150, 284], [135, 254], [281, 22]]);
  // West ring (x=-300): breaks at EW ave (z -8..8), old ring road (z -104..-96).
  addRoadEdge(-300, true, [[-198, 188], [-52, 88], [142, 268], [288, 8]]);
  // East ring (x=300): break at EW ave (z -8..8).
  addRoadEdge(300, true, [[-198, 188], [-52, 88], [150, 284]]);

  /* ------------------------------------------------------------------ */
  /* Crosswalks + stop lines at all 8 junction crossings: (0,0) both    */
  /* directions, (0,100), (0,-100), (-100,0), (100,0), and the two new  */
  /* T-junctions (130,0) mall link + (-125,0) bazaar street. ROUND 3:   */
  /* stripes + stop lines share the pure-white marking bucket (they     */
  /* were a separate 0xbbbbbb bucket — one less draw call, and the      */
  /* crossings now read brighter); stripes are wider (0.85) and stop    */
  /* lines deeper (0.8), same boxes, same tri count.                    */
  /* ------------------------------------------------------------------ */
  // ROUND 5 (Worker A — tris cut): crosswalk stripes + stop lines are
  // flat paint too — planes at the old box-TOP height (0.04), 2 tris
  // each instead of 12. Pre-rotated flat so xform's ry still orients
  // them exactly as the boxes were oriented.
  const stripePlaneGeo = new THREE.PlaneGeometry(0.85, 3.2);
  stripePlaneGeo.rotateX(-Math.PI / 2);
  const stopLineXPlaneGeo = new THREE.PlaneGeometry(9, 0.8);
  stopLineXPlaneGeo.rotateX(-Math.PI / 2);
  const stopLineZPlaneGeo = new THREE.PlaneGeometry(0.8, 9);
  stopLineZPlaneGeo.rotateX(-Math.PI / 2);
  // ROUND 12 (W11): crosswalkCount for the harness report.
  let crosswalkCount = 0;
  const crosswalksList = []; // R13 W22: crossings for the mirrored stop lines
  function crosswalk(cx, cz, alongX) {
    crosswalkCount++;
    crosswalksList.push([cx, cz, alongX]);
    for (let i = -4; i <= 4; i++) {
      bucketAdd(markWhiteMat, stripePlaneGeo,
        xform(cx + (alongX ? i * 1.1 : 0), 0.04, cz + (alongX ? 0 : i * 1.1),
          alongX ? 0 : Math.PI / 2));
    }
    // Stop line (white bar) just before the crossing, on the approach.
    bucketAdd(markWhiteMat, alongX ? stopLineXPlaneGeo : stopLineZPlaneGeo,
      xform(cx + (alongX ? 0 : 6.5), 0.04, cz + (alongX ? 6.5 : 0)));
  }
  crosswalk(0, 0, true); crosswalk(0, 0, false);
  crosswalk(0, 100, true); crosswalk(0, -100, true);
  crosswalk(-100, 0, false); crosswalk(100, 0, false);
  crosswalk(130, 0, false); crosswalk(-125, 0, false);
  // ROUND 12 (W11): ring-road junctions — both directions at the four
  // ring×avenue crossings; through-road crossing only at the link
  // T-junctions (same pattern as the mall/bazaar T-junctions above).
  // NO crosswalk at the two mini-roundabouts (yield lines instead).
  crosswalk(0, -300, true); crosswalk(0, -300, false);
  crosswalk(0, 300, true); crosswalk(0, 300, false);
  crosswalk(-300, 0, true); crosswalk(-300, 0, false);
  crosswalk(300, 0, true); crosswalk(300, 0, false);
  crosswalk(-280, -300, false); crosswalk(266, 300, false); crosswalk(-300, 280, true);
  crosswalk(300, -100, true); crosswalk(300, -100, false); // R13 W22: east ring x old ring was the only untreated 4-way

  /* ------------------------------------------------------------------ */
  /* TRAFFIC LIGHTS — the big fix.                                       */
  /* 12 lights, one per junction, each on a sidewalk corner so no light  */
  /* stands on a road or crossing. The 3 dot colours are THREE SHARED   */
  /* module materials PER PHASE GROUP — one redMat/amberMat/greenMat     */
  /* for group A (the 6 lights facing NS traffic, rotY 0/PI) and a       */
  /* SECOND set for group B (the 6 facing EW traffic, rotY +/-PI/2) —   */
  /* ROUND 13 (W10): the two groups cycle in OPPOSITE phases (N/S      */
  /* green while E/W red, and vice versa), via trafficLightPhase()       */
  /* below. The groups are returned so the coordinator cycles them in   */
  /* the update loop. Initial state: group A green lit, group B red     */
  /* lit (t = 0 of the cycle), the others dimmed to 0.25.               */
  /* ------------------------------------------------------------------ */
  const tlHeadMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const tlPoleGeo = new THREE.CylinderGeometry(0.09, 0.11, 4.6, 6);
  const tlDotGeo = new THREE.SphereGeometry(0.13, 6, 4);
  function tlDotMats(lit) {
    // lit: which dot starts lit ('green' for group A, 'red' for group B).
    return {
      red: new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff2020).multiplyScalar(lit === 'red' ? 1 : 0.25),
      }),
      amber: new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffa500).multiplyScalar(lit === 'amber' ? 1 : 0.25),
      }),
      green: new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x21e04c).multiplyScalar(lit === 'green' ? 1 : 0.25),
      }),
    };
  }
  const tlDotsA = tlDotMats('green');
  const tlDotsB = tlDotMats('red');
  const tlDotRedMat = tlDotsA.red;
  const tlDotAmberMat = tlDotsA.amber;
  const tlDotGreenMat = tlDotsA.green;
  const tlDotRedMatB = tlDotsB.red;
  const tlDotAmberMatB = tlDotsB.amber;
  const tlDotGreenMatB = tlDotsB.green;

  // ROUND 12 (W11): trafficLightCount for the harness report.
  let trafficLightCount = 0;
  let trafficLightCountA = 0;
  let trafficLightCountB = 0;
  // ROUND 14 (W5, W44-6): the real 3DAssets traffic-light GLB
  // (assets/ets2/3dassets-34229.glb, CC0, 156 tris, 3.35 m tall).
  // The GLB's geometries are NON-indexed with NO uv attribute, and the
  // buckets they join hold indexed + uv'd geometry — mergeGeometries
  // would fail and silently drop the whole bucket. So every GLB part
  // is normalised first (mergeVertices to index it, dummy zero uv when
  // absent, normals when absent) — the same rule as the traffic bake
  // in modules/city-glb-bake.js. Parts are classified by their baked
  // centre height: the charcoal pole+head spans 0..3.35 m (centre
  // ~1.67), the lamps sit at y 2.35 (green) / 2.69 (amber) / 3.03 (red).
  // The GLB's own lamp colours are discarded — each lamp is bucketed
  // with the group's shared dot material, so trafficLightPhase() keeps
  // painting both groups exactly as before. The light is shorter than
  // the procedural 4.6 m pole (head 4.4 m) — 3.35 m is a real light's
  // height, and the 0.6x0.6 pole collider is unchanged.
  const TL_GLB_FILE = 'assets/ets2/3dassets-34229.glb';
  function normaliseBucketGeo(geo) {
    // De-quantize FIRST (3DAssets GLBs store positions as normalized
    // Int16 — applyMatrix4 would mangle them; see toFloatGeometry),
    // then index + uv + normals for the bucket merge.
    let g = toFloatGeometry(THREE, geo);
    if (!g.index) g = mergeVertices(g);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    return g;
  }
  function addTrafficLightGLB(x, z, rotY, dots) {
    const scene = (ctx.cachedGLBs && ctx.cachedGLBs[TL_GLB_FILE]) || getCachedFurnitureGLB(TL_GLB_FILE);
    if (!scene) return false;
    scene.updateMatrixWorld(true);
    const m = place(x, z, rotY, 1, 0, 0, 0);
    let used = false;
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      // De-quantize BEFORE applying the node transform (a quantized
      // Int16 geometry would be mangled by applyMatrix4; see
      // toFloatGeometry). The clone keeps the cached scene untouched.
      const g = toFloatGeometry(THREE, o.geometry.clone());
      g.applyMatrix4(o.matrixWorld); // the GLB's own node transforms
      const ng = normaliseBucketGeo(g);
      if (!ng.boundingBox) ng.computeBoundingBox();
      const cy = (ng.boundingBox.min.y + ng.boundingBox.max.y) / 2;
      let mat = tlHeadMat; // charcoal pole+head
      if (cy > 2.2) mat = cy > 2.86 ? dots.red : cy > 2.5 ? dots.amber : dots.green;
      bucketAdd(mat, ng, m, { castShadow: true });
      used = true;
    });
    return used;
  }
  function addTrafficLight(x, z, rotY) {
    trafficLightCount++;
    // ROUND 13 (W10): phase group from the facing — rotY 0/PI faces
    // NS traffic (group A), rotY +/-PI/2 faces EW traffic (group B).
    const groupB = Math.abs(Math.sin(rotY)) > 0.5;
    if (groupB) trafficLightCountB++;
    else trafficLightCountA++;
    const dots = groupB ? tlDotsB : tlDotsA;
    addCollider(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole (round 2)
    // ROUND 14 (W5, W44-6): real GLB when cached, procedural below
    // when it is not (cold start, failed preload, offline).
    if (addTrafficLightGLB(x, z, rotY, dots)) return;
    // Merged: pole -> poleMat, head -> tlHeadMat, dots -> 3 shared dot mats.
    bucketAdd(mats.poleMat, tlPoleGeo, place(x, z, rotY, 1, 0, 2.3, 0),
      { castShadow: true });
    bucketAdd(tlHeadMat, boxGeo, place(x, z, rotY, 1, 0, 4.4, 0, 0, 0.45, 1.1, 0.45),
      { castShadow: true });
    // Three dots: red / amber / green — green lit (player direction).
    const dotList = [
      [dots.red, 4.75], [dots.amber, 4.4], [dots.green, 4.05],
    ];
    for (const [mat, dy] of dotList) {
      bucketAdd(mat, tlDotGeo, place(x, z, rotY, 1, 0, dy, 0.24));
    }
  }
  addTrafficLight(6.8, -6.8, Math.PI);    // centre junction, SE corner (as before)
  addTrafficLight(-6.8, 6.8, 0);         // centre junction, NW corner (2nd direction)
  addTrafficLight(-6.8, 106.8, 0);       // beach junction corner (as before)
  addTrafficLight(6.8, -106.8, Math.PI); // village junction corner
  addTrafficLight(-106.8, 6.8, Math.PI / 2);  // bazaar junction corner
  addTrafficLight(106.8, -6.8, -Math.PI / 2); // mall junction corner
  addTrafficLight(141.8, -6.8, -Math.PI / 2); // mall-link T-junction corner
  addTrafficLight(-131.8, 6.8, Math.PI / 2);  // bazaar-street T-junction corner
  // ROUND 12 (W11): +4 lights at the ring×avenue crossings (12 total).
  // Same shared dot mats, so they cycle with the other 8 automatically.
  // Corners mirror the existing pattern (one per junction, off the
  // sidewalk corner, clear of the crossings above).
  addTrafficLight(6.8, -306.8, Math.PI);        // north ring × NS avenue
  addTrafficLight(-6.8, 306.8, 0);             // south ring × NS avenue
  addTrafficLight(-306.8, 6.8, Math.PI / 2);   // west ring × EW avenue
  addTrafficLight(306.8, -6.8, -Math.PI / 2);  // east ring × EW avenue

  /* ---------- ROUND 33 (W06) — real 3D road tiles on the two avenues -- */
  // 3DAssets.dev "Road module with centre line" (CC0, 4,660 B, 60 tris,
  // 2 meshes: asphalt + cream lines, no textures, no images). The tile
  // is 5 m wide x 6 m long with the road running along Z; at a uniform
  // 2x it is EXACTLY the 10 m avenue width — the only candidate that
  // covers a 10 m avenue without a non-uniform stretch:
  //   - Kenney City Kit (Roads): 8 m tiles, ~5 m carriageway — 2 m short
  //     of the avenue, and the top render shows no visible lane markings.
  //   - Vinish city-kit 16 m tiles: carriageway only 7.4 m (2.6 m short),
  //     tile 16 m wide vs the ~13.6 m avenue corridor, 1,362 tris/tile.
  //   - 3DAssets bus-lane tile: 6 m wide with bus-lane paint — wrong
  //     for the avenues. The centre-line module's single 0.6 m centre
  //     dash matches the avenues' existing solid centre treatment (the
  //     flat roads use a solid double yellow, 0.55 m total width).
  // The tile is KHR_mesh_quantization (Int16 positions, like the
  // traffic-light GLB) so it goes through toFloatGeometry BEFORE any
  // matrix is applied, then normaliseBucketGeo, exactly like
  // addTrafficLightGLB. The GLB's own materials are used as-is
  // (asphalt baseColorFactor 0.17 linear, cream 0.91) and registered in
  // mats.roadMats so the rain wet-look lerp covers them.
  // Placement: the flat road planes STAY underneath the whole 860 m
  // (they are the fallback when the tile is not cached, and they carry
  // the junction markings). Tiles sit on top with the asphalt top at
  // y 0.05 — above the flat marking strips (0.0395) and the crosswalk
  // stripes (0.04), so the flat markings hide under the tiles where
  // tiled and show in the gaps. Tiles are SKIPPED at every junction
  // (crosswalk stripes ±1.6 m + stop line at +6.5 m) and over the sea /
  // bridge span, so no crosswalk is ever covered; the boardwalk
  // crossing (z 109..115) falls inside the z=100 junction gap.
  // Grid: tile boundaries at -425 + 12k (71 tiles, -425..427); tile i
  // spans [-425+12i, -413+12i]. NS 57 + EW 61 = 118 tiles, 7,080 tris,
  // 2 draw calls (one bucket per material). Ring roads, mall link and
  // bazaar street stay flat: their dashed centre lines do not match
  // the tile's solid centre line, and the ring loop has corners the
  // straight module cannot make.
  const ROAD_TILE_FILE = 'assets/r33/3dassets-road-module-centre-line.glb';
  let roadTileCount = 0;
  function addRoadTiles() {
    const scene = (ctx.cachedGLBs && ctx.cachedGLBs[ROAD_TILE_FILE]) || getCachedFurnitureGLB(ROAD_TILE_FILE);
    if (!scene) return 0;
    scene.updateMatrixWorld(true);
    const parts = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = toFloatGeometry(THREE, o.geometry.clone());
      g.applyMatrix4(o.matrixWorld); // the GLB's own node transforms
      const ng = normaliseBucketGeo(g);
      parts.push({ geo: ng, mat: o.material });
      if (o.material) mats.roadMats.push(o.material);
    });
    if (!parts.length) return 0;
    const NS_SKIP = [[-1.6, 6.9], [98.4, 106.9], [-101.6, -93.1], [298.4, 306.9], [-301.6, -293.1], [158, 232]];
    const EW_SKIP = [[-1.6, 6.9], [98.4, 106.9], [-101.6, -93.1], [128.4, 136.9], [-126.6, -118.1], [298.4, 306.9], [-301.6, -293.1]];
    const overlaps = (a, b, skips) => skips.some(([s0, s1]) => a < s1 && b > s0);
    for (let i = 0; i < 71; i++) {
      const a = -425 + 12 * i, b = a + 12, c = a + 6;
      if (!overlaps(a, b, NS_SKIP)) {
        for (const p of parts) bucketAdd(p.mat, p.geo, xform(0, -0.19, c, 0, 2, 2, 2), { receiveShadow: true });
        roadTileCount++;
      }
      if (!overlaps(a, b, EW_SKIP)) {
        for (const p of parts) bucketAdd(p.mat, p.geo, xform(c, -0.19, 0, Math.PI / 2, 2, 2, 2), { receiveShadow: true });
        roadTileCount++;
      }
    }
    return roadTileCount;
  }
  addRoadTiles();
  /* ------------------------------------------------------------------ */
  /* Road signs: stop / speed / one-way at the 6 baseline positions,    */
  /* all on sidewalks (|x| or |z| = 7.5). Merged: poles -> poleMat,     */
  /* faces -> shared red/white/one-way buckets.                         */
  /* ------------------------------------------------------------------ */
  const signPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.6, 5);
  const signRedMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.6 });
  const signWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const signStopOuterGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.06, 8);
  const signStopInnerGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 8);
  const signSpeedRingGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16);
  const signSpeedDiscGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.07, 16);
  const oneWayTex = tex.oneWayTexture();
  const oneWayMat = new THREE.MeshBasicMaterial({ map: oneWayTex, side: THREE.DoubleSide });
  const oneWayGeo = new THREE.PlaneGeometry(1.2, 0.6);
  // ROUND 12 (W11): yield-sign face (triangle texture, transparent).
  const yieldTex = makeYieldTexture(THREE);
  const yieldMat = new THREE.MeshBasicMaterial({ map: yieldTex, transparent: true, side: THREE.DoubleSide });
  const yieldGeo = new THREE.PlaneGeometry(0.9, 0.9);
  let roadSignCount = 0;
  function addRoadSign(x, z, rotY, kind) {
    roadSignCount++;
    bucketAdd(mats.poleMat, signPoleGeo, place(x, z, rotY, 1, 0, 1.3, 0),
      { castShadow: true });
    addCollider(x - 0.25, x + 0.25, z - 0.25, z + 0.25); // pole (round 2)
    if (kind === 'stop') {
      // Red octagon + white inner octagon.
      bucketAdd(signRedMat, signStopOuterGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
      bucketAdd(signWhiteMat, signStopInnerGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
    } else if (kind === 'speed') {
      // White disc + red ring behind.
      bucketAdd(signRedMat, signSpeedRingGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
      bucketAdd(signWhiteMat, signSpeedDiscGeo,
        place(x, z, rotY, 1, 0, 2.9, 0, 0, 1, 1, 1, Math.PI / 2, 0));
    } else if (kind === 'yield') {
      // Red-bordered white triangle (face at 2.6 m; pole is 2.6 tall).
      bucketAdd(yieldMat, yieldGeo, place(x, z, rotY, 1, 0, 2.6, 0));
    } else { // 'oneway' — blue plate + white arrow (canvas texture).
      bucketAdd(oneWayMat, oneWayGeo, place(x, z, rotY, 1, 0, 2.9, 0));
    }
  }
  addRoadSign(7.5, -12, Math.PI, 'stop');
  addRoadSign(-7.5, 12, 0, 'stop');
  addRoadSign(7.5, 40, Math.PI, 'speed');
  addRoadSign(-7.5, -40, 0, 'speed');
  addRoadSign(7.5, 80, Math.PI, 'oneway');
  addRoadSign(-7.5, -80, 0, 'oneway');
  // ROUND 12 (W11): speed signs on the ring roads + stop signs at the
  // link T-junctions (all on sidewalks / verges, clear of the roads).
  addRoadSign(120, -293.5, 0, 'speed');       // north ring
  addRoadSign(-120, 306.5, Math.PI, 'speed'); // south ring
  addRoadSign(-306.5, -120, Math.PI / 2, 'speed'); // west ring
  addRoadSign(306.5, 120, -Math.PI / 2, 'speed');  // east ring
  addRoadSign(152, -294, 0, 'stop');          // airport link approach
  addRoadSign(-273, -294, 0, 'stop');         // university link approach
  addRoadSign(273, 294, Math.PI, 'stop');     // stadium link approach
  addRoadSign(292, -107.5, Math.PI / 2, 'stop');  // old-ring eastbound approach to (300,-100)
  addRoadSign(308, -92.5, -Math.PI / 2, 'stop'); // old-ring westbound approach to (300,-100)
  addRoadSign(-294, 273.5, Math.PI / 2, 'stop'); // industrial stub approach

  /* ------------------------------------------------------------------ */
  /* R31 — LOCAL STREETS (owner: roads too few / too big / not real).   */
  /* 15 narrower streets (6 m carriageway, 1.8 m footpaths, curbs,      */
  /* edge lines, zebras, lamps) forming real blocks between the         */
  /* avenues / ring roads / districts — see R31_LOCAL_STREETS above     */
  /* for the audited corridors. Perf: every carriageway + cul-de-sac    */
  /* circle shares ONE material bucket (UV-scaled per street instead    */
  /* of a texture clone per road) = 1 added draw call; footpaths /      */
  /* curbs / markings / lamps reuse the existing shared buckets.        */
  /* No carriageway colliders (paint, like every other road); only      */
  /* lamp / sign / traffic-light poles carry small colliders, all on    */
  /* footpaths. Traffic itself still runs the avenue/ring lanes —       */
  /* these streets are drivable/walkable and route-graph ready.         */
  /* ------------------------------------------------------------------ */
  let localStreetLengthM = 0, localStreetLamps = 0, localZebras = 0;
  {
    const localTex = roadTexBase.clone();
    localTex.needsUpdate = true;
    const localRoadMat = new THREE.MeshStandardMaterial({
      map: localTex, normalMap: roadNormalFor(localTex),
      roughness: 0.9, metalness: 0.05,
    });
    mats.roadMats.push(localRoadMat); // wet-road lerp, like addRoad()
    // breaks: [axisPos, gapHalf] junction mouths where footpaths/curbs
    // stop (cross-road half width + a step). lampSkip: [from, to] axis
    // band with no lamps (airport approach corridor on the x=84 street).
    const streets = [
      { s: R31_LOCAL_STREETS[0], breaks: [[-300, 6], [-100, 6], [-78, 5]], lampSkip: [-172, -128] },
      { s: R31_LOCAL_STREETS[1], breaks: [[84, 5], [270, 5], [300, 6]] },
      { s: R31_LOCAL_STREETS[2], breaks: [[-100, 6], [-78, 5], [0, 6]] },
      { s: R31_LOCAL_STREETS[3], breaks: [[0, 6], [68, 5], [130, 5]] },
      { s: R31_LOCAL_STREETS[4], breaks: [[170, 5], [300, 6]] },
      { s: R31_LOCAL_STREETS[5], breaks: [[170, 5], [300, 6]] },
      { s: R31_LOCAL_STREETS[6], breaks: [[-100, 6], [-80, 5], [0, 6], [80, 5], [125, 5]] },
      { s: R31_LOCAL_STREETS[7], breaks: [[-190, 5]] },
      { s: R31_LOCAL_STREETS[8], breaks: [[-190, 5]] },
      { s: R31_LOCAL_STREETS[9], breaks: [[-190, 5]] },
      { s: R31_LOCAL_STREETS[10], breaks: [[-100, 6], [-80, 5], [0, 6], [80, 5]] },
      { s: R31_LOCAL_STREETS[11], breaks: [[-300, 6], [-260, 5]] },
      { s: R31_LOCAL_STREETS[12], breaks: [[-300, 6], [-260, 5]] },
      { s: R31_LOCAL_STREETS[13], breaks: [[252, 5], [300, 6]] },
      { s: R31_LOCAL_STREETS[14], breaks: [[-28, 5], [0, 6]] },
    ];
    streets.forEach(({ s, breaks, lampSkip }, idx) => {
      const [x1, z1, x2, z2] = s;
      const vertical = x1 === x2;
      const len = Math.abs(x2 - x1) + Math.abs(z2 - z1);
      localStreetLengthM += len;
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      const a0 = vertical ? Math.min(z1, z2) : Math.min(x1, x2);
      const a1 = vertical ? Math.max(z1, z2) : Math.max(x1, x2);
      // Carriageway: y staggered per street so junction overlaps of
      // two local streets never z-fight (all above the 0.02-0.023
      // avenues, below the 0.0395 markings).
      const geo = new THREE.PlaneGeometry(6, len);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * Math.max(1, Math.round(len / 14)));
      bucketAdd(localRoadMat, geo,
        xform(cx, 0.024 + idx * 0.0004, cz, 0, 1, 1, 1, -Math.PI / 2, vertical ? 0 : Math.PI / 2),
        { receiveShadow: true });
      // Edge lines (the texture already paints the double-yellow centre).
      for (const side of [-1, 1]) {
        if (vertical) hStrip(markWhiteMat, cx + side * 2.7, cz, 0.35, len, true);
        else hStrip(markWhiteMat, cx, cz + side * 2.7, 0.35, len, false);
      }
      // Footpaths (1.8 m) + curbs, segmented at every junction mouth.
      const cuts = [[a0, a0]];
      for (const [pos, gap] of breaks) cuts.push([pos - gap, pos + gap]);
      cuts.push([a1, a1]);
      cuts.sort((p, q) => p[0] - q[0]);
      const intervals = [];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const from = Math.max(a0, cuts[i][1]), to = Math.min(a1, cuts[i + 1][0]);
        if (to - from > 2) intervals.push([from, to]);
      }
      for (const [from, to] of intervals) {
        const mid = (from + to) / 2, runLen = to - from;
        for (const side of [-1, 1]) {
          const fx = vertical ? cx + side * 3.9 : mid;
          const fz = vertical ? mid : cz + side * 3.9;
          bucketAdd(sidewalkMat, new THREE.PlaneGeometry(1.8, runLen),
            xform(fx, 0.015, fz, 0, 1, 1, 1, -Math.PI / 2, vertical ? 0 : Math.PI / 2),
            { receiveShadow: true });
          if (vertical) addCurbRun(cx + side * 3.15, mid, runLen, true);
          else addCurbRun(mid, cz + side * 3.15, runLen, false);
        }
      }
      // Street lamps every ~40 m, alternating footpaths, clear of
      // junction mouths (and of the airport approach band where set).
      let lampSide = idx % 2 ? 1 : -1;
      for (let a = a0 + 20; a < a1 - 8; a += 40) {
        lampSide = -lampSide;
        if (breaks.some(([pos]) => Math.abs(a - pos) < 9)) continue;
        if (lampSkip && a > lampSkip[0] && a < lampSkip[1]) continue;
        const lx = vertical ? cx + lampSide * 4.4 : a;
        const lz = vertical ? a : cz + lampSide * 4.4;
        bucketAdd(mats.lampPoleMat, boxGeo, xform(lx, 2.1, lz, 0, 0.15, 4.2, 0.15),
          { castShadow: true });
        bucketAdd(mats.lampHeadMat, boxGeo, xform(lx, 4.28, lz, 0, 0.5, 0.15, 0.3));
        addCollider(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
        localStreetLamps++;
      }
    });
    // Cul-de-sac turning circles at the 5 dead ends (same bucket).
    for (const [tx, tz] of [[-40, -80], [-50, 80], [-105, 125], [90, 68], [236, 252]]) {
      bucketAdd(localRoadMat, new THREE.CircleGeometry(5, 20),
        xform(tx, 0.031, tz, 0, 1, 1, 1, -Math.PI / 2), { receiveShadow: true });
    }
    // Zebras across the 6 m streets at internal junctions (5 stripes;
    // avenue/ring crossings use the full crosswalk() below).
    const zebraGeo = new THREE.PlaneGeometry(0.7, 2.6);
    zebraGeo.rotateX(-Math.PI / 2);
    function localZebra(cx, cz, alongX) {
      localZebras++;
      for (let i = -2; i <= 2; i++) {
        bucketAdd(markWhiteMat, zebraGeo,
          xform(cx + (alongX ? i * 1.1 : 0), 0.04, cz + (alongX ? 0 : i * 1.1),
            alongX ? 0 : Math.PI / 2));
      }
    }
    localZebra(84, -72, true);    // mosque east road, south of z=-78 junction
    localZebra(264, -78, false);  // east of x=270 junction approach
    localZebra(170, 62, true); localZebra(170, 124, true);
    localZebra(-190, -74, true); localZebra(-190, 74, true); localZebra(-190, 119, true);
    localZebra(-260, -74, true); localZebra(-260, 74, true);
    localZebra(-28, 246, true);   // south street junction, north approach
    // Full crosswalks where local streets meet avenues / ring roads
    // (roadfixes mirrors their stop lines automatically via the list).
    crosswalk(84, -300, false); crosswalk(84, -100, false);
    crosswalk(270, -100, false); crosswalk(270, 0, false);
    crosswalk(170, 0, false);
    crosswalk(-190, -100, false); crosswalk(-190, 0, false);
    crosswalk(-260, -100, false); crosswalk(-260, 0, false);
    crosswalk(300, -78, true); crosswalk(300, 68, true); crosswalk(300, 130, true);
    crosswalk(-300, -80, true); crosswalk(-300, 80, true);
    crosswalk(-28, 300, false); crosswalk(0, 252, false);
    // Traffic lights at the 4 busiest new avenue junctions (shared
    // phase-group materials, cycle with the existing 12).
    addTrafficLight(276.8, -6.8, -Math.PI / 2); // x=270 x EW avenue
    addTrafficLight(176.8, -6.8, -Math.PI / 2); // x=170 x EW avenue
    addTrafficLight(-183.2, 6.8, 0);            // x=-190 x EW avenue
    addTrafficLight(90.8, -106.8, Math.PI);     // x=84 x northern ring
    // Speed signs on the new footpaths.
    addRoadSign(88.5, -200, Math.PI, 'speed');
    addRoadSign(-185.5, -40, 0, 'speed');
    addRoadSign(174.5, 95, Math.PI, 'speed');
    addRoadSign(120, 63.5, Math.PI / 2, 'speed');
  }

  /* ------------------------------------------------------------------ */
  /* Street-name signs at the avenue corners (via ctx.addSign, same as  */
  /* the district signs). Corners face the junction diagonally; all sit */
  /* clear of the roads, crossings and the spawn sightline.             */
  /* ------------------------------------------------------------------ */
  addSign('DOWNTOWN AVE', '#ffffff', 8.2, 3.4, -8.2, -Math.PI / 4, 4);
  addSign('BAZAAR ST', '#ffffff', -108.2, 3.4, -8.2, Math.PI / 4, 4);
  addSign('BEACH RD', '#ffffff', 8.2, 3.4, 91.8, -Math.PI / 4, 4);
  addSign('MALL AVE', '#ffffff', 108.2, 3.4, -8.2, -Math.PI / 4, 4);
  addSign('VILLAGE LN', '#ffffff', -8.2, 3.4, -91.8, Math.PI / 4, 4);
  addSign('NORTH RING RD', '#ffffff', -8.2, 3.4, -108.2, Math.PI / 4, 4);
  // ROUND 12 (W11): ring-road + location street names (corners / verges,
  // clear of roads, crossings and the spawn sightline).
  addSign('SOUTH RING RD', '#ffffff', -8.2, 3.4, 291.8, Math.PI / 4, 4);
  addSign('WEST RING RD', '#ffffff', -308.2, 3.4, -8.2, Math.PI / 4, 4);
  addSign('EAST RING RD', '#ffffff', 308.2, 3.4, -8.2, -Math.PI / 4, 4);
  addSign('CRICKET GROUND', '#ffd27a', 293.5, 3.4, -232, Math.PI / 2, 4);
  addSign('CITY PARK', '#21e04c', 175, 3.4, -291, Math.PI, 4);
  // R31 local-street names (footpath corners, clear of the carriageways).
  addSign('AIRPORT RD', '#ffffff', 90.2, 3.4, -93.8, -Math.PI / 4, 4);
  addSign('EAST ST', '#ffffff', 276.2, 3.4, -8.2, -Math.PI / 4, 4);
  addSign('RIVER RD', '#ffffff', -253.8, 3.4, 8.2, Math.PI / 4, 4);
  addSign('STADIUM RD', '#ffffff', -21.8, 3.4, 258.2, Math.PI / 4, 4);

  /* ------------------------------------------------------------------ */
  /* ROUND 12 (W11) — MINI-ROUNDABOUTS at (-300,-100) and (145,-300).  */
  /* A low island (r 2.2) + white ring marking + a yield line across    */
  /* each approach lane (5.5 m out) + a yield sign on the driver's     */
  /* right (7 m out, 5.3 m to the side, on the sidewalk / verge). The  */
  /* centre lines already break ±7 m around both junctions, so no     */
  /* marking runs under an island; no crosswalk here (yield instead).  */
  /* ------------------------------------------------------------------ */
  const roundaboutIslandGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.18, 24);
  const roundaboutRingGeo = new THREE.RingGeometry(2.7, 3.2, 24);
  roundaboutRingGeo.rotateX(-Math.PI / 2);
  const yieldLineGeo = new THREE.PlaneGeometry(3, 0.8);
  yieldLineGeo.rotateX(-Math.PI / 2);
  let roundaboutCount = 0;
  function addRoundabout(cx, cz, arms) {
    roundaboutCount++;
    bucketAdd(mats.curbMat, roundaboutIslandGeo, xform(cx, 0.09, cz), { receiveShadow: true });
    bucketAdd(markWhiteMat, roundaboutRingGeo, xform(cx, 0.04, cz));
    addCollider(cx - 2.2, cx + 2.2, cz - 2.2, cz + 2.2); // island
    for (const [ox, oz] of arms) {
      // Yield line across the approach lane, 5.5 m out.
      bucketAdd(markWhiteMat, yieldLineGeo,
        xform(cx + ox * 5.5, 0.04, cz + oz * 5.5, Math.atan2(ox, oz)));
      // Yield sign on the driver's right (travel = -outward, so
      // right = (oz, -ox)), 7 m out and 5.3 m to the side, facing the
      // approaching driver (normal = outward).
      const rx = oz, rz = -ox;
      addRoadSign(cx + ox * 7 + rx * 5.3, cz + oz * 7 + rz * 5.3,
        Math.atan2(ox, oz), 'yield');
    }
  }
  addRoundabout(-300, -100, [[0, -1], [0, 1], [1, 0], [-1, 0]]); // west ring × old ring (4-arm)
  addRoundabout(145, -300, [[1, 0], [-1, 0], [0, 1]]);           // north ring × airport link (3-arm)

  /* ------------------------------------------------------------------ */
  /* Parking-lot markings (mall lot). Row 1 keeps the baseline 8 bays   */
  /* (x 102..158, z=28); row 2 is new (same x, z=38) so the lot reads  */
  /* full once worker D fills it. ROUND 3: bay lines share the white   */
  /* marking bucket (their own 0xdddddd bucket is gone — one less draw  */
  /* call, and the bays read brighter).                                */
  /* ------------------------------------------------------------------ */
  // ROUND 5 (Worker A — tris cut): bay lines are flat paint — a plane
  // at the old box-TOP height (0.04), 2 tris instead of 12.
  const parkLineGeo = new THREE.PlaneGeometry(0.15, 5);
  parkLineGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    // No z=28 line at x=126/134 (i=3,4): those bounded the 130 bay, which
    // is now the link-road aisle gap — a line there would sit in the lane.
    if (i !== 3 && i !== 4) bucketAdd(markWhiteMat, parkLineGeo, xform(102 + i * 8, 0.04, 28));
    if (i !== 3 && i !== 4) bucketAdd(markWhiteMat, parkLineGeo, xform(102 + i * 8, 0.04, 38));
  }

  /* ------------------------------------------------------------------ */
  /* Village dirt paths (crossing the grass) + beach boardwalk. The      */
  /* boardwalk sits at y=0.03, above the NS avenue (0.02) where they    */
  /* overlap, so it no longer z-fights the road (baseline: both 0.02).  */
  /* ------------------------------------------------------------------ */
  groundPad(0, -145, 8, 80, 0x6b5232, 0.014, 'dirt', 1, 6);   // NS village path
  groundPad(-24, -145, 44, 6, 0x6b5232, 0.014, 'dirt', 4, 1, true); // EW village path (west)
  groundPad(24, -145, 44, 6, 0x6b5232, 0.014, 'dirt', 4, 1, true);  // EW village path (east)
  // ROUND 3: the boardwalk is real planks now (canvas plank texture at
  // 512, the close-up surface), not a flat brown sheet.
  const boardwalkTex = makePadTexture(THREE, '#8a6b45', 'boardwalk', false, 512);
  boardwalkTex.repeat.set(8, 1);
  const boardwalk = new THREE.Mesh(new THREE.PlaneGeometry(120, 6),
    new THREE.MeshStandardMaterial({ map: boardwalkTex, roughness: 0.9 }));
  boardwalk.rotation.x = -Math.PI / 2;
  boardwalk.position.set(0, 0.03, 112);
  boardwalk.receiveShadow = true;
  group.add(boardwalk);

  /* ------------------------------------------------------------------ */
  /* ROUND 2 — MAP BOUNDARY (owner bug: map ENDS in white/black void).  */
  /* A continuous edge treatment at +/-430 that reads as the city      */
  /* continuing (frontage -> skyline ring -> hills), with gaps ONLY    */
  /* where the two avenues meet the edge. All blocks are STATIC        */
  /* merged boxes; the only things beyond +/-430 are these boundary    */
  /* visuals + the extended ground (the rule in the task).             */
  /*                                                                    */
  /* Clearances checked against the other workers (29 Nov):            */
  /*  - village houses reach z -190 max (row -186, half-size <= 4) —   */
  /*    240 m clear of the north row's inner face (-430).              */
  /*  - avenue trees stop at |coord| 200, lamps at |coord| 210 — the   */
  /*    road-end furniture at |426.5| sits past the last lamp. */
  /*  - bazaar buildings end |x| 163.5, mall box faces x 102/158 —    */
  /*    clear of the west/east rows.                                   */
  /*  - skyline mid towers sit at radius 202-214 BEHIND the row, so   */
  /*    the layering reads: frontage (4-9 m) -> mid towers (15-30 m)   */
  /*    -> tall towers (30-68 m) -> hills (radius 300+).               */
  /* ------------------------------------------------------------------ */
  // ROUND 8 (map expansion): the boundary moved out with the playable
  // edge, +/-215 -> +/-430. Same treatment, same pattern — the
  // constants below are the only thing that moved (plus corner towers,
  // stubs and flanks, all +215 m out), AND the east/west rows now run
  // the FULL length (the old z=160 stop was the sea — the water plane
  // is only x -230..230, so at x=+/-433 the rows stand on land past
  // the far shore), AND a SOUTH row closes the ring at z=+433 (the
  // far-shore town at z~242 sits in front of it, as a nearer layer).
  // The old +/-215 ring is GONE — nothing of it remains.
  const EDGE = 430;          // playable edge (clamp in index.html)
  const EDGE_C = 433;        // boundary row centreline (blocks 430..436)
  const END_D = 426.5;       // road-end treatment line (barrier/gantry)
  // Own parapet-cap material (ctx.mats has no capMat — same colour as
  // worker A's parapets, 0x2a2a33; one bucket for all caps).
  const boundCapMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9 });

  // Deterministic segment pattern (no rand: stable counts every run).
  const bWidths = [18, 21, 16, 20, 17, 22, 15, 19];
  const bHeights = [5.5, 7.5, 4.5, 8.5, 6.5, 5, 9, 6];
  function addBoundaryRow(side) {
    // side 'N'/'S': rows along X at z=-/+433, full width, with a gap
    // ONLY where the NS avenue meets the edge (|along| < 8).
    // side 'E'/'W': rows along Z at x=+/-433, FULL length (-430..430):
    // the sea (water plane x -230..230, z 165..225) never reaches them,
    // so no row stands in the water; south of the far shore they stand
    // on land, closing the ring.
    const to = EDGE;
    let pos = -EDGE, i = 0;
    while (pos < to) {
      let w = bWidths[i % bWidths.length];
      // Clip at / skip the avenue gap (|along| < 8: road + sidewalks).
      if (pos < -8 && pos + w > -8) w = -8 - pos;
      if (pos >= -8 && pos < 8) { pos = 8; continue; }
      if (pos + w > to) w = to - pos;
      if (w < 2) { pos += w; i++; continue; } // sliver — skip, keep walking
      const c = pos + w / 2, h = bHeights[i % bHeights.length];
      const mat = mats.facadeMats[i % mats.facadeMats.length];
      const top = h - 0.1; // blocks sink 0.1 so no base ever floats
      if (side === 'N' || side === 'S') {
        const zc = side === 'N' ? -EDGE_C : EDGE_C;
        bucketAdd(mat, boxGeo, xform(c, h / 2 - 0.1, zc, 0, w, h, 6),
          { castShadow: true, receiveShadow: true });
        bucketAdd(boundCapMat, boxGeo, xform(c, top + 0.15, zc, 0, w + 0.4, 0.3, 6.4));
        if (side === 'N') addCollider(c - w / 2, c + w / 2, -436, -EDGE);
        else addCollider(c - w / 2, c + w / 2, EDGE, 436);
      } else {
        const x = side === 'E' ? EDGE_C : -EDGE_C;
        bucketAdd(mat, boxGeo, xform(x, h / 2 - 0.1, c, 0, 6, h, w),
          { castShadow: true, receiveShadow: true });
        bucketAdd(boundCapMat, boxGeo, xform(x, top + 0.15, c, 0, 6.4, 0.3, w + 0.4));
        addCollider(x - 3, x + 3, c - w / 2, c + w / 2);
      }
      pos += w; i++;
    }
    return i; // segments placed (counted for the harness report)
  }
  const boundSegments = addBoundaryRow('N') + addBoundaryRow('S') + addBoundaryRow('E') + addBoundaryRow('W');

  // Corner towers: all FOUR corners get a taller anchor block so each
  // corner reads as a building, not a seam. Centred at (+/-437,
  // +/-437), footprint 430..444 — fully outside the clamp, inner faces
  // exactly on the edge, so the playable corner is not cut off.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * 437, cz = sz * 437;
      bucketAdd(mats.facadeMats[6], boxGeo, xform(cx, 7 - 0.1, cz, 0, 14, 14, 14),
        { castShadow: true, receiveShadow: true });
      bucketAdd(boundCapMat, boxGeo, xform(cx, 14.05, cz, 0, 14.6, 0.4, 14.6));
      addCollider(Math.min(cx - 7, cx + 7), Math.max(cx - 7, cx + 7),
        Math.min(cz - 7, cz + 7), Math.max(cz - 7, cz + 7));
    }
  }

  // SOUTH — far-shore town strip across the bay (z ~242, just past the
  // water's end at 225): low blocks so the view south from the beach
  // ends in a town across the water, not in void. One row only — a
  // second row would run into the south hills' footprints (inner edge
  // ~252). ROUND 8: the strip is INSIDE the new +/-430 bounds now, so
  // its blocks get colliders (the player can walk/drive up to them).
  // ROUND 9 (W): the centre block used to sit at x=0, 30 m wide —
  // square ON the NS avenue, so the bridge landing (z 232..246) ran
  // straight into a building face. It is now TWO 12 m blocks flanking
  // the avenue (x -20..-8 and 8..20, same height 7): the strip keeps
  // its mass across the bay, with a 16 m gap where the bridge lands.
  const shoreXs = [-140, -85, -28, -14, 14, 28, 85, 140];
  const shoreWs = [30, 26, 34, 12, 12, 26, 34, 30];
  const shoreHs = [6, 8, 5, 7, 7, 6, 5, 8];
  for (let i = 0; i < shoreXs.length; i++) {
    bucketAdd(mats.facadeMats[(i + 2) % mats.facadeMats.length], boxGeo,
      xform(shoreXs[i], shoreHs[i] / 2 - 0.1, 242, 0, shoreWs[i], shoreHs[i], 8),
      { receiveShadow: true });
    addCollider(shoreXs[i] - shoreWs[i] / 2, shoreXs[i] + shoreWs[i] / 2, 238, 246);
  }

  /* ---------- Road stubs past the edge (city continues) ---------- */
  // The three land avenues visibly continue past the boundary: a short
  // road plane (430..466, same own lighter texture, one shared material)
  // + low flanking blocks, so looking down an avenue the player sees
  // street going on into the fog, not a stop. NO south stub: the NS
  // avenue runs into the beach and the sea — the road honestly ends
  // there, at the barrier/gantry below.
  const stubTex = roadTexBase.clone();
  stubTex.needsUpdate = true;
  stubTex.repeat.set(1, 3);
  const stubMat = new THREE.MeshStandardMaterial({
    map: stubTex, normalMap: roadNormalFor(stubTex), roughness: 0.9, metalness: 0.05,
  });
  mats.roadMats.push(stubMat); // rain wet-look, like the other roads
  function addStub(cx, cz, vertical) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 36), stubMat);
    s.rotation.x = -Math.PI / 2;
    s.rotation.z = vertical ? 0 : Math.PI / 2;
    s.position.set(cx, 0.02, cz);
    s.receiveShadow = true;
    group.add(s);
  }
  addStub(0, -448, true);    // north stub (z -430..-466)
  addStub(448, 0, false);    // east stub (x 430..466)
  addStub(-448, 0, false);   // west stub (x -466..-430)
  // Flanking blocks beside the stubs (past the +/-430 clamp — no colliders).
  const flankSpots = [
    [-14, -442, 6], [14, -442, 7], [-14, -460, 5], [14, -460, 6],
    [442, -14, 6], [442, 14, 5], [460, -14, 7], [460, 14, 6],
    [-442, -14, 5], [-442, 14, 6], [-460, -14, 6], [-460, 14, 7],
  ];
  flankSpots.forEach(([fx, fz, fh], i) => {
    bucketAdd(mats.facadeMats[i % mats.facadeMats.length], boxGeo,
      xform(fx, fh / 2 - 0.1, fz, 0, 12, fh, 8), { receiveShadow: true });
  });

  /* ---------- Road-end treatments (barrier + gantry + chevrons) ---------- */
  // Every road that meets the edge gets a proper end, so a road never
  // just stops in white/black. The barrier blocks CARS (its AABB spans
  // the road); on foot the player can still walk around its ends onto
  // the sidewalk and up to the clamp — and see the stub + the city
  // going on. Gantry posts + chevron posts get colliders too.
  const barrierTex = makeBarrierTexture(THREE);
  barrierTex.repeat.set(2, 1);
  const barrierMat = new THREE.MeshBasicMaterial({ map: barrierTex });
  const chevronMat = new THREE.MeshBasicMaterial({
    map: makeChevronTexture(THREE), side: THREE.DoubleSide,
  });
  const barrierBarGeo = new THREE.BoxGeometry(1, 0.45, 0.12); // scaled per end
  const barrierPostGeo = new THREE.BoxGeometry(0.25, 1.05, 0.25);
  const gantryPostGeo = new THREE.BoxGeometry(0.4, 5.5, 0.4);
  const gantryBeamGeo = new THREE.BoxGeometry(14.4, 0.6, 0.5);
  const chevronGeo = new THREE.PlaneGeometry(1.4, 0.7);
  const chevronPostGeo = new THREE.BoxGeometry(0.12, 1.3, 0.12);
  function addRoadEnd(cx, cz, alongX, barLen, gantry) {
    // alongX: the road runs along X (EW avenue / ring road ends).
    // Barrier bar across the road at y ~1.05 + posts at its ends.
    const ry = alongX ? Math.PI / 2 : 0;
    bucketAdd(barrierMat, barrierBarGeo, xform(cx, 1.05, cz, ry, barLen, 1, 1));
    const half = barLen / 2 - 0.1;
    for (const s of [-1, 1]) {
      const px = alongX ? cx : cx + s * half;
      const pz = alongX ? cz + s * half : cz;
      bucketAdd(mats.poleMat, barrierPostGeo, xform(px, 0.525, pz));
    }
    if (alongX) addCollider(cx - 0.15, cx + 0.15, cz - barLen / 2, cz + barLen / 2);
    else addCollider(cx - barLen / 2, cx + barLen / 2, cz - 0.15, cz + 0.15);
    // Gantry over the road (avenue ends only): posts on the sidewalk
    // line + beam across at 5.5 m. The road visibly continues under it.
    if (gantry) {
      for (const s of [-1, 1]) {
        const px = alongX ? cx : cx + s * 6.8;
        const pz = alongX ? cz + s * 6.8 : cz;
        bucketAdd(mats.poleMat, gantryPostGeo, xform(px, 2.75, pz),
          { castShadow: true });
        addCollider(px - 0.3, px + 0.3, pz - 0.3, pz + 0.3);
      }
      bucketAdd(mats.poleMat, gantryBeamGeo,
        xform(cx, 5.5, cz, ry, 1, 1, 1), { castShadow: true });
    }
    // Chevron boards flanking the road (roadside, facing the driver).
    for (const s of [-1, 1]) {
      const px = alongX ? cx : cx + s * 5.9;
      const pz = alongX ? cz + s * 5.9 : cz;
      bucketAdd(mats.poleMat, chevronPostGeo, xform(px, 0.65, pz));
      bucketAdd(chevronMat, chevronGeo, xform(px, 1.55, pz, ry));
      addCollider(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2);
    }
  }
  addRoadEnd(0, -END_D, false, 10, true);    // NS avenue, north end
  // ROUND 9 (W): NO south road-end at (0, 426.5) any more — the NS
  // avenue no longer "honestly ends" at the far map edge. It ends at
  // the sea bridge's pier landing (z ~243, barrier below), and the
  // road past the landing is far-shore land, not a through road.
  addRoadEnd(END_D, 0, true, 10, true);      // EW avenue, east end
  addRoadEnd(-END_D, 0, true, 10, true);     // EW avenue, west end
  addRoadEnd(END_D, -100, true, 8, false);   // ring road, east end
  addRoadEnd(-END_D, -100, true, 8, false);  // ring road, west end

  /* ---------- ROUND 9 (W) — SEA BRIDGE: NS avenue over the water ----------
     Until now the avenue ran straight into the sea: the road plane
     continued under the water, the sidewalks ran under it too, and
     there was no bridge — cars and walkers crossed the water as if it
     were road. Now the road crosses on a proper bridge:
       deck x -6..6, z 158..232 (the whole water strip z 165..225),
       top y 0.12 — just above the water plane (0.06), so the player's
       car/bike (which ride at y 0) sits on it with only a 12 cm wheel
       sink, and the deck reads as a low causeway bridge;
       steel edge girders + railings both sides (with colliders, so
       nothing falls off the deck into the water);
       outboard piers standing in the water flanking the deck
       (3 pairs, z 175/195/215) + lamps on the deck;
       a paved landing pad past the far shore (z 232..246) with a
       pier-end barrier across the road + side rails — the road ends
       there, like a pier; NO new district south of the sea.
     The water colliders (city-nature.js) are split around the deck
     corridor (|x| < 6), and the sidewalk/curb splits above stop the
     pavements running under the sea. A low seawall curb runs along
     the water's edge on the beach (x -100..-6 and 6..100, z 164.5),
     visual + collider, so the shoreline reads as a promenade edge.
     All static, bucket-merged: deck + girder are 2 new materials
     (2 new meshes); everything else reuses shared buckets. */
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x7d7d88, roughness: 0.95 });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x2e4a66, roughness: 0.6, metalness: 0.4 });
  // Deck slab (12 x 0.12 x 74, top y 0.12) + approach ramps.
  bucketAdd(deckMat, boxGeo, xform(0, 0.06, 195, 0, 12, 0.12, 74), { receiveShadow: true });
  bucketAdd(deckMat, boxGeo, xform(0, 0.05, 155.5, 0, 12, 0.1, 5), { receiveShadow: true }); // north ramp
  bucketAdd(deckMat, boxGeo, xform(0, 0.05, 234.5, 0, 12, 0.1, 5), { receiveShadow: true }); // south ramp
  // Edge girders (painted steel, 0.9 deep — the band that reads as the
  // bridge edge from the side, above and just below the waterline).
  for (const s of [-1, 1]) {
    bucketAdd(girderMat, boxGeo, xform(s * 5.85, -0.25, 195, 0, 0.5, 0.9, 74), { castShadow: true });
  }
  // Deck edge lines (white, on the deck top — the road markings stop
  // at the water, so the deck carries its own).
  for (const s of [-1, 1]) {
    bucketAdd(markWhiteMat, markPlaneGeo, xform(s * 5.2, 0.125, 195, 0, 0.45, 1, 72));
  }
  // Railings: posts every ~4.6 m + top + mid rails, both sides.
  // Collider strips keep cars/walkers on the deck (inner face 5.6).
  for (const s of [-1, 1]) {
    for (let z = 160; z <= 230; z += 4.66) {
      bucketAdd(mats.poleMat, boxGeo, xform(s * 5.85, 0.7, z, 0, 0.12, 1.0, 0.12), { castShadow: true });
    }
    bucketAdd(mats.poleMat, boxGeo, xform(s * 5.85, 1.22, 195, 0, 0.12, 0.12, 74), { castShadow: true });
    bucketAdd(mats.poleMat, boxGeo, xform(s * 5.85, 0.72, 195, 0, 0.08, 0.08, 74));
  }
  addCollider(5.6, 6.1, 158, 232);   // east railing
  addCollider(-6.1, -5.6, 158, 232); // west railing
  // Outboard piers standing in the water, flanking the deck: a column
  // rising from below the water to above the deck, with a cap slab.
  // They sit inside the water-collider band (|x| > 6), so they need no
  // colliders of their own — nothing can reach them.
  for (const pz of [175, 195, 215]) {
    for (const s of [-1, 1]) {
      bucketAdd(mats.curbMat, boxGeo, xform(s * 6.6, -0.5, pz, 0, 1.0, 2.0, 1.0), { receiveShadow: true });
      bucketAdd(mats.curbMat, boxGeo, xform(s * 6.6, 0.6, pz, 0, 1.4, 0.25, 1.4), { castShadow: true });
    }
  }
  // Bridge lamps (4, alternating sides): pole + lit head, as on the
  // avenues (the avenue lamps stop at the water — see city-nature.js).
  for (const [lx, lz] of [[-5.5, 170], [5.5, 192], [-5.5, 214], [5.5, 230]]) {
    bucketAdd(mats.lampPoleMat, boxGeo, xform(lx, 2.22, lz, 0, 0.15, 4.2, 0.15), { castShadow: true });
    bucketAdd(mats.lampHeadMat, boxGeo, xform(lx, 4.35, lz, 0, 0.5, 0.15, 0.3));
    addCollider(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
  }
  // Landing pad: paved area past the far shore (z 232..246, x -8..8) —
  // it runs between the two flanking far-shore blocks (x -20..-8 and
  // 8..20), so the pad edge meets their faces, never under them.
  groundPad(0, 239, 16, 14, 0x181820, 0.03, 'lot', 1, 1);
  // Pier-end barrier across the road (barLen 16: posts at x +/-7.9,
  // collider x -8..8) + chevrons — the road ends here.
  addRoadEnd(0, 244.5, false, 16, false);
  // Side rails along the pad edges, so nothing drives off the pad
  // sideways around the pier barrier.
  for (const s of [-1, 1]) {
    bucketAdd(barrierMat, barrierBarGeo, xform(s * 7.7, 1.05, 238.5, Math.PI / 2, 13, 1, 1));
    for (const pz of [232.5, 244.5]) {
      bucketAdd(mats.poleMat, barrierPostGeo, xform(s * 7.7, 0.525, pz));
    }
    addCollider(s > 0 ? 7.55 : -7.85, s > 0 ? 7.85 : -7.55, 232, 245);
  }
  // Seawall curb along the water's edge on the beach (visual + collider).
  for (const s of [-1, 1]) {
    bucketAdd(mats.curbMat, boxGeo, xform(s * 53, 0.25, 164.5, 0, 94, 0.5, 0.6), { castShadow: true });
    addCollider(s > 0 ? 6 : -100, s > 0 ? 100 : -6, 164.2, 164.8);
  }
  // Sign at the bridge approach (east sidewalk, clear of the trees at
  // z 130/150 and of the deck).
  addSign('SEA BRIDGE', '#00e5ff', 8.2, 3.4, 140, -Math.PI / 4, 4);

  return {
    trafficLights: { redMat: tlDotRedMat, amberMat: tlDotAmberMat, greenMat: tlDotGreenMat },
    // ROUND 13 (W41 §3): snow cover registration handles.
    groundMat: ground.material, farGroundMat: farGround.material,
    sidewalkMats: [sidewalkMat, brickSidewalkMat], groundPadMats,
    // ROUND 13 (W10): 2nd dot-material set for the opposite-phase
    // group B (EW-facing lights) — world.js cycles both sets.
    trafficLightsB: { redMat: tlDotRedMatB, amberMat: tlDotAmberMatB, greenMat: tlDotGreenMatB },
    colliders,
    counts: {
      boundarySegments: boundSegments,
      boundaryColliders: colliders.length,
      farGroundSize: EXTENDED_GROUND_SIZE,
      // ROUND 12 (W11): road-network counts for the harness report.
      trafficLights: trafficLightCount,
      trafficLightsA: trafficLightCountA, // ROUND 13 (W10): NS-facing (rotY 0/PI)
      trafficLightsB: trafficLightCountB, // ROUND 13 (W10): EW-facing (rotY +/-PI/2)
      crosswalks: crosswalkCount,
      crosswalksList, // R13 W22: [[cx, cz, alongX]] — buildRoadFixes mirrors these
      roundabouts: roundaboutCount,
      roadSigns: roadSignCount,
      dashedCentreDashes: dashedDashes,
      roadTiles: roadTileCount, // ROUND 33 (W06): real 3D road tiles on the two avenues (118 with cache, 0 without)
      // R31 local streets (see R31_LOCAL_STREETS).
      localStreets: R31_LOCAL_STREETS.length,
      localStreetLengthM,
      localStreetLamps,
      localZebras,
    },
  };
}
