/**
 * Grand City Chase — CITY ROADS (Worker B)
 * ==========================================
 * The whole road network + ground, hand-made, no copied assets.
 *
 * Owns ONLY this file. Built against the frozen ctx from CITY-PLAN.md §4
 * (see modules/world.js createWorld — the ctx object built there).
 *
 *   export function buildRoads(ctx) -> { trafficLights: { redMat, amberMat, greenMat } }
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
 * 460x460 (+/-230), just 35 m past the +/-195 clamp, and beyond it there
 * was nothing but the flat scene background colour (white/black void).
 *   1. EXTENDED GROUND: one big 1600x1600 plane at y=-0.05 (muted
 *      grass/urban green-grey) under everything, so ground exists to
 *      +/-800 and fog-fades to the horizon from any edge, any angle.
 *      The 460x460 base + district pads stay as-is on top of it.
 *   2. BOUNDARY RING at +/-195: continuous low building frontage
 *      (facadeMats + parapet caps, inner face exactly at 195, 195..201)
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
 * Rules kept: STATIC geometry only in buckets; one material per bucket;
 * shared ctx.mats materials wherever another worker also uses them
 * (poleMat, curbMat); own materials only for roads-only things (road /
 * sidewalk textures + materials, crosswalk stripes, bay lines, marking
 * strips, sign red/white, light head, one-way plate). All positions
 * inside +/-195. Nothing above ground level stands on a road, a
 * crossing, a dirt path, or the downtown spawn sightline (x ~ 0,
 * z -8..-52).
 *
 * NOTE (round 2): ctx.mats has NO capMat (CITY-PLAN.md §4 lists one,
 * but world.js createCityMaterials never defines it — worker A defines
 * its own capMat locally, 0x2a2a33). This file does the same: its own
 * local boundCapMat, same colour as A's parapets.
 */

// Road texture colours — exported so the harness can verify the painted
// canvas colours (plan §9: "verify via the painted canvas colours").
// Base is mid-grey (#565660), clearly lighter than the shared #26262f.
export const ROAD_BASE_FILL = '#565660';
export const ROAD_EDGE_FILL = '#f4f4f4';
export const ROAD_CENTRE_FILL = '#ffd21f';
export const SIDEWALK_BASE_FILL = '#8a8a92';

/**
 * Own lighter road texture (512x512 tile, same layout as the shared
 * roadTexture but lighter + bigger/brighter markings). One texture is
 * painted; each road clones it and sets its own repeat.
 */
export function makeRoadTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = ROAD_BASE_FILL; g.fillRect(0, 0, 512, 512);
  // Light asphalt noise (faint light speckle + a little dark grain —
  // NO big dark patches, so the tile never averages to black).
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() < 0.6 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
    g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  for (let i = 0; i < 5; i++) { // faint lighter worn patches
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.beginPath();
    g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 50, 14 + Math.random() * 22, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Own lighter sidewalk texture (256x256): light concrete + joints. */
export function makeSidewalkTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = SIDEWALK_BASE_FILL; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y <= 256; y += 64) g.fillRect(0, y, 256, 2);
  for (let x = 0; x <= 256; x += 64) g.fillRect(x, 0, 2, 256);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.15)';
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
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

// Extended-ground colour (round 2): muted grass / urban outskirts
// green-grey — close enough to the dark base that the step at +/-230
// barely reads, green enough to read as fields past the city edge.
export const EXTENDED_GROUND_FILL = '#3d4a38';
export const EXTENDED_GROUND_SIZE = 1600;

export function buildRoads(ctx) {
  const THREE = ctx.THREE;
  const { group, bucketAdd, xform, place, boxGeo, mats, tex, addSign } = ctx;

  // Own textures (painted once here, cloned per road for its repeat).
  const roadTexBase = makeRoadTexture(THREE);
  const sidewalkTex = makeSidewalkTexture(THREE);
  sidewalkTex.repeat.set(1, 28);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });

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
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // ROUND 2 — EXTENDED GROUND (the boundary-bug fix): one big plane far
  // beyond the playable bounds, at y=-0.05 UNDER the 460 base (no
  // z-fight: 5 cm below it), so from any edge, at any camera angle,
  // there is ground under the horizon instead of void. Muted
  // grass/urban colour; the day fog (density ~0.0045) washes it to the
  // horizon long before its edge at +/-800 is ever visible.
  const farGround = new THREE.Mesh(
    new THREE.PlaneGeometry(EXTENDED_GROUND_SIZE, EXTENDED_GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x3d4a38, roughness: 1.0 })
  );
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -0.05;
  farGround.receiveShadow = true;
  group.add(farGround);

  function groundPad(x, z, w, d, color, y = 0.01) {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.95 })
    );
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    p.receiveShadow = true;
    group.add(p);
    return p;
  }
  groundPad(0, 145, 200, 90, 0xc2a878, 0.012);   // beach sand (z 100..190)
  groundPad(0, -145, 190, 90, 0x2c3a24, 0.012);  // village grass (z -190..-100)
  groundPad(-125, 0, 90, 80, 0x241d18, 0.012);   // bazaar packed earth
  groundPad(130, 28, 110, 46, 0x181820, 0.012);  // mall parking lot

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
    const mat = new THREE.MeshStandardMaterial({
      map: t, roughness: 0.9, metalness: 0.05,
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
  addRoad(0, 0, 10, 400, true, 0.02);     // NS avenue (x=0, z -200..200)
  addRoad(0, 0, 10, 400, false, 0.022);   // EW avenue (z=0, x -200..200)
  addRoad(0, -100, 8, 400, false, 0.021); // northern ring road (z=-100, village approach)
  addRoad(130, 0, 10, 60, true, 0.021);   // mall link road (x=130, z -30..30)
  addRoad(-125, 0, 8, 60, true, 0.021);   // bazaar side street (x=-125, z -30..30)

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
  // Strip along the road: box w (across) x 0.015 x len (along); vertical
  // = true runs along Z (NS), false runs along X (EW).
  function hStrip(mat, cx, cz, w, len, vertical) {
    bucketAdd(mat, new THREE.BoxGeometry(w, 0.015, len),
      xform(cx, 0.032, cz, vertical ? 0 : Math.PI / 2));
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
          if (vertical) hStrip(mat, fixed + s * halfOffset, mid, 0.3, len, true);
          else hStrip(mat, mid, fixed + s * halfOffset, 0.3, len, false);
        }
      }
      start = j === to ? to : j + 7;
    }
  }
  // NS avenue (10 m): edges +/-4.63, centre +/-0.20; junctions z=0,+/-100.
  hStrip(markWhiteMat, -4.63, 0, 0.35, 390, true);
  hStrip(markWhiteMat, 4.63, 0, 0.35, 390, true);
  centreStrips(markYellowMat, 0, 0.20, true, -195, 195, [-100, 0, 100]);
  // EW avenue (10 m): edges +/-4.63, centre +/-0.20; junctions x=0,+/-100.
  hStrip(markWhiteMat, 0, -4.63, 0.35, 390, false);
  hStrip(markWhiteMat, 0, 4.63, 0.35, 390, false);
  centreStrips(markYellowMat, 0, 0.20, false, -195, 195, [-100, 0, 100]);
  // Northern ring road (8 m): edges +/-3.70, centre +/-0.16; junction x=0.
  hStrip(markWhiteMat, 0, -103.7, 0.35, 390, false);
  hStrip(markWhiteMat, 0, -96.3, 0.35, 390, false);
  centreStrips(markYellowMat, -100, 0.16, false, -195, 195, [0]);
  // Mall link road (10 m, x=130): edges + centre, no junctions.
  hStrip(markWhiteMat, 125.37, 0, 0.35, 56, true);
  hStrip(markWhiteMat, 134.63, 0, 0.35, 56, true);
  centreStrips(markYellowMat, 130, 0.20, true, -28, 28, []);
  // Bazaar side street (8 m, x=-125): edges + centre, no junctions.
  hStrip(markWhiteMat, -128.7, 0, 0.35, 56, true);
  hStrip(markWhiteMat, -121.3, 0, 0.35, 56, true);
  centreStrips(markYellowMat, -125, 0.16, true, -28, 28, []);

  /* ------------------------------------------------------------------ */
  /* Sidewalks (3 m wide) + curbs — SEGMENTED so they stop at every    */
  /* road mouth and never overlap each other or run across a road       */
  /* (baseline: single 400 m bars straight across the perpendicular     */
  /* avenue). One bucket per material: all sidewalks -> 1 mesh, all    */
  /* curbs -> 1 mesh.                                                   */
  /* ------------------------------------------------------------------ */
  function addSidewalkRun(cx, cz, len, vertical) {
    bucketAdd(sidewalkMat, new THREE.PlaneGeometry(3, len),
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
  addSidewalkRun(-6.5, 0, 400, true); addSidewalkRun(6.5, 0, 400, true);
  for (const sx of [-5.1, 5.1]) {
    for (const [cz, len] of [[-150, 90], [-50, 90], [50, 90], [150, 90]]) {
      addCurbRun(sx, cz, len, true); // skips EW ave (z -5..5) + ring (z -104..-96)
    }
  }
  // EW avenue sidewalks + curbs (z=+/-6.5 / +/-5.1), skipping the NS
  // avenue (x -8..8), mall link (x 125..135), bazaar street (x -129..-121).
  for (const sz of [-6.5, 6.5]) {
    addSidewalkRun(-165, sz, 70, false); addSidewalkRun(-64, sz, 112, false);
    addSidewalkRun(64, sz, 112, false); addSidewalkRun(170, sz, 60, false);
  }
  for (const sz of [-5.1, 5.1]) {
    for (const [cx, len] of [[-162.5, 65], [-62.5, 115], [62.5, 115], [165.5, 59]]) {
      addCurbRun(cx, sz, len, false);
    }
  }
  // Northern ring road sidewalks + curbs (z=-100 +/-6.5 / +/-5.1),
  // skipping the NS avenue (x -8..8).
  for (const sz of [-106.5, -93.5]) {
    addSidewalkRun(-104, sz, 192, false); addSidewalkRun(104, sz, 192, false);
  }
  for (const sz of [-105.1, -94.9]) {
    addCurbRun(-100, sz, 190, false); addCurbRun(100, sz, 190, false);
  }

  /* ------------------------------------------------------------------ */
  /* Crosswalks + stop lines at all 8 junction crossings: (0,0) both    */
  /* directions, (0,100), (0,-100), (-100,0), (100,0), and the two new  */
  /* T-junctions (130,0) mall link + (-125,0) bazaar street. Merged    */
  /* into the one stripeMat bucket (stripes + stop lines).              */
  /* ------------------------------------------------------------------ */
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xbbbbbb });
  const stripeGeo = new THREE.BoxGeometry(0.65, 0.02, 3.2);
  const stopLineXGeo = new THREE.BoxGeometry(9, 0.02, 0.6);
  const stopLineZGeo = new THREE.BoxGeometry(0.6, 0.02, 9);
  function crosswalk(cx, cz, alongX) {
    for (let i = -4; i <= 4; i++) {
      bucketAdd(stripeMat, stripeGeo,
        xform(cx + (alongX ? i * 1.1 : 0), 0.03, cz + (alongX ? 0 : i * 1.1),
          alongX ? 0 : Math.PI / 2));
    }
    // Stop line (white bar) just before the crossing, on the approach.
    bucketAdd(stripeMat, alongX ? stopLineXGeo : stopLineZGeo,
      xform(cx + (alongX ? 0 : 6.5), 0.03, cz + (alongX ? 6.5 : 0)));
  }
  crosswalk(0, 0, true); crosswalk(0, 0, false);
  crosswalk(0, 100, true); crosswalk(0, -100, true);
  crosswalk(-100, 0, false); crosswalk(100, 0, false);
  crosswalk(130, 0, false); crosswalk(-125, 0, false);

  /* ------------------------------------------------------------------ */
  /* TRAFFIC LIGHTS — the big fix.                                       */
  /* 8 lights, one per junction, each on a sidewalk corner so no light  */
  /* stands on a road or crossing. The 3 dot colours are THREE SHARED   */
  /* module materials — one redMat for ALL lights, one amberMat, one    */
  /* greenMat — returned so the coordinator cycles them red -> amber    */
  /* -> green in the update loop. Initial state: green lit for the      */
  /* player direction (as before), red/amber dimmed to 0.25.            */
  /* ------------------------------------------------------------------ */
  const tlHeadMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const tlPoleGeo = new THREE.CylinderGeometry(0.09, 0.11, 4.6, 8);
  const tlDotGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const tlDotRedMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff2020).multiplyScalar(0.25),
  });
  const tlDotAmberMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffa500).multiplyScalar(0.25),
  });
  const tlDotGreenMat = new THREE.MeshBasicMaterial({ color: 0x21e04c });

  function addTrafficLight(x, z, rotY) {
    // Merged: pole -> poleMat, head -> tlHeadMat, dots -> 3 shared dot mats.
    bucketAdd(mats.poleMat, tlPoleGeo, place(x, z, rotY, 1, 0, 2.3, 0),
      { castShadow: true });
    addCollider(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole (round 2)
    bucketAdd(tlHeadMat, boxGeo, place(x, z, rotY, 1, 0, 4.4, 0, 0, 0.45, 1.1, 0.45),
      { castShadow: true });
    // Three dots: red / amber / green — green lit (player direction).
    const dots = [
      [tlDotRedMat, 4.75], [tlDotAmberMat, 4.4], [tlDotGreenMat, 4.05],
    ];
    for (const [mat, dy] of dots) {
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

  /* ------------------------------------------------------------------ */
  /* Road signs: stop / speed / one-way at the 6 baseline positions,    */
  /* all on sidewalks (|x| or |z| = 7.5). Merged: poles -> poleMat,     */
  /* faces -> shared red/white/one-way buckets.                         */
  /* ------------------------------------------------------------------ */
  const signPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6);
  const signRedMat = new THREE.MeshStandardMaterial({ color: 0xc40000, roughness: 0.6 });
  const signWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const signStopOuterGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.06, 8);
  const signStopInnerGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.07, 8);
  const signSpeedRingGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16);
  const signSpeedDiscGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.07, 16);
  const oneWayTex = tex.oneWayTexture();
  const oneWayMat = new THREE.MeshBasicMaterial({ map: oneWayTex, side: THREE.DoubleSide });
  const oneWayGeo = new THREE.PlaneGeometry(1.2, 0.6);
  function addRoadSign(x, z, rotY, kind) {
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

  /* ------------------------------------------------------------------ */
  /* Parking-lot markings (mall lot). Row 1 keeps the baseline 8 bays   */
  /* (x 102..158, z=28); row 2 is new (same x, z=38) so the lot reads  */
  /* full once worker D fills it. Merged into one parkLineMat bucket.  */
  /* ------------------------------------------------------------------ */
  const parkLineMat = new THREE.MeshBasicMaterial({ color: 0xdddddd });
  const parkLineGeo = new THREE.BoxGeometry(0.15, 0.02, 5);
  for (let i = 0; i < 8; i++) {
    // No z=28 line at x=126/134 (i=3,4): those bounded the 130 bay, which
    // is now the link-road aisle gap — a line there would sit in the lane.
    if (i !== 3 && i !== 4) bucketAdd(parkLineMat, parkLineGeo, xform(102 + i * 8, 0.03, 28));
    bucketAdd(parkLineMat, parkLineGeo, xform(102 + i * 8, 0.03, 38));
  }

  /* ------------------------------------------------------------------ */
  /* Village dirt paths (crossing the grass) + beach boardwalk. The      */
  /* boardwalk sits at y=0.03, above the NS avenue (0.02) where they    */
  /* overlap, so it no longer z-fights the road (baseline: both 0.02).  */
  /* ------------------------------------------------------------------ */
  groundPad(0, -145, 8, 80, 0x6b5232, 0.014);   // NS village path
  groundPad(-24, -145, 44, 6, 0x6b5232, 0.014); // EW village path (west)
  groundPad(24, -145, 44, 6, 0x6b5232, 0.014);  // EW village path (east)
  const boardwalk = new THREE.Mesh(new THREE.PlaneGeometry(120, 6),
    new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 }));
  boardwalk.rotation.x = -Math.PI / 2;
  boardwalk.position.set(0, 0.03, 112);
  boardwalk.receiveShadow = true;
  group.add(boardwalk);

  /* ------------------------------------------------------------------ */
  /* ROUND 2 — MAP BOUNDARY (owner bug: map ENDS in white/black void).  */
  /* A continuous edge treatment at +/-195 that reads as the city      */
  /* continuing (frontage -> skyline ring -> hills), with gaps ONLY    */
  /* where the two avenues meet the edge. All blocks are STATIC        */
  /* merged boxes; the only things beyond +/-195 are these boundary    */
  /* visuals + the extended ground (the rule in the task).             */
  /*                                                                    */
  /* Clearances checked against the other workers (29 Nov):            */
  /*  - village houses reach z -190 max (row -186, half-size <= 4) —   */
  /*    5 m clear of the north row's inner face (-195).                */
  /*  - avenue trees stop at |coord| 180, lamps at |coord| 190 — the   */
  /*    road-end furniture at |191.5| is 1.5 m clear of the last lamp. */
  /*  - bazaar buildings end |x| 163.5, mall box faces x 102/158 —    */
  /*    clear of the west/east rows.                                   */
  /*  - skyline mid towers sit at radius 202-214 BEHIND the row, so   */
  /*    the layering reads: frontage (4-9 m) -> mid towers (15-30 m)   */
  /*    -> tall towers (30-68 m) -> hills (radius 300+).               */
  /* ------------------------------------------------------------------ */
  const EDGE = 195;          // playable edge (clamp in index.html)
  const EDGE_C = 198;        // boundary row centreline (blocks 195..201)
  const END_D = 191.5;       // road-end treatment line (barrier/gantry)
  // Own parapet-cap material (ctx.mats has no capMat — same colour as
  // worker A's parapets, 0x2a2a33; one bucket for all caps).
  const boundCapMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9 });

  // Deterministic segment pattern (no rand: stable counts every run).
  const bWidths = [18, 21, 16, 20, 17, 22, 15, 19];
  const bHeights = [5.5, 7.5, 4.5, 8.5, 6.5, 5, 9, 6];
  function addBoundaryRow(side) {
    // side 'N': north row (z=-198, along X, full width).
    // side 'E'/'W': east/west rows (x=+/-198, along Z) — they STOP at
    // z=160: south of that is the sea (water plane z 165..225), so no
    // building row stands in the water; the south edge is the far
    // shore below.
    const to = side === 'N' ? EDGE : 160;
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
      if (side === 'N') {
        bucketAdd(mat, boxGeo, xform(c, h / 2 - 0.1, -EDGE_C, 0, w, h, 6),
          { castShadow: true, receiveShadow: true });
        bucketAdd(boundCapMat, boxGeo, xform(c, top + 0.15, -EDGE_C, 0, w + 0.4, 0.3, 6.4));
        addCollider(c - w / 2, c + w / 2, -201, -EDGE);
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
  const boundSegments = addBoundaryRow('N') + addBoundaryRow('E') + addBoundaryRow('W');

  // Corner towers: the two NORTH corners get a taller anchor block so
  // the corner reads as a building, not a seam. Centred at (+/-202,
  // -202), footprint 195..209 — fully outside the clamp, inner faces
  // exactly on the edge, so the playable corner is not cut off.
  for (const sx of [-1, 1]) {
    const cx = sx * 202;
    bucketAdd(mats.facadeMats[6], boxGeo, xform(cx, 7 - 0.1, -202, 0, 14, 14, 14),
      { castShadow: true, receiveShadow: true });
    bucketAdd(boundCapMat, boxGeo, xform(cx, 14.05, -202, 0, 14.6, 0.4, 14.6));
    addCollider(Math.min(cx - 7, cx + 7), Math.max(cx - 7, cx + 7), -209, -EDGE);
  }

  // SOUTH — far-shore town strip across the bay (z ~242, just past the
  // water's end at 225): low blocks so the view south from the beach
  // ends in a town across the water, not in void. One row only — a
  // second row would run into the south hills' footprints (inner edge
  // ~252). No colliders: unreachable past the clamp + the sea.
  const shoreXs = [-140, -85, -28, 0, 28, 85, 140];
  const shoreWs = [30, 26, 34, 30, 26, 34, 30];
  const shoreHs = [6, 8, 5, 7, 6, 5, 8];
  for (let i = 0; i < shoreXs.length; i++) {
    bucketAdd(mats.facadeMats[(i + 2) % mats.facadeMats.length], boxGeo,
      xform(shoreXs[i], shoreHs[i] / 2 - 0.1, 242, 0, shoreWs[i], shoreHs[i], 8),
      { receiveShadow: true });
  }

  /* ---------- Road stubs past the edge (city continues) ---------- */
  // The three land avenues visibly continue past the boundary: a short
  // road plane (200..236, same own lighter texture, one shared material)
  // + low flanking blocks, so looking down an avenue the player sees
  // street going on into the fog, not a stop. NO south stub: the NS
  // avenue runs into the beach and the sea — the road honestly ends
  // there, at the barrier/gantry below.
  const stubTex = roadTexBase.clone();
  stubTex.needsUpdate = true;
  stubTex.repeat.set(1, 3);
  const stubMat = new THREE.MeshStandardMaterial({ map: stubTex, roughness: 0.9, metalness: 0.05 });
  mats.roadMats.push(stubMat); // rain wet-look, like the other roads
  function addStub(cx, cz, vertical) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 36), stubMat);
    s.rotation.x = -Math.PI / 2;
    s.rotation.z = vertical ? 0 : Math.PI / 2;
    s.position.set(cx, 0.02, cz);
    s.receiveShadow = true;
    group.add(s);
  }
  addStub(0, -218, true);    // north stub (z -200..-236)
  addStub(218, 0, false);    // east stub (x 200..236)
  addStub(-218, 0, false);   // west stub (x -236..-200)
  // Flanking blocks beside the stubs (unreachable — no colliders).
  const flankSpots = [
    [-14, -212, 6], [14, -212, 7], [-14, -230, 5], [14, -230, 6],
    [212, -14, 6], [212, 14, 5], [230, -14, 7], [230, 14, 6],
    [-212, -14, 5], [-212, 14, 6], [-230, -14, 6], [-230, 14, 7],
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
  addRoadEnd(0, END_D, false, 10, true);     // NS avenue, south end (beach)
  addRoadEnd(END_D, 0, true, 10, true);      // EW avenue, east end
  addRoadEnd(-END_D, 0, true, 10, true);     // EW avenue, west end
  addRoadEnd(END_D, -100, true, 8, false);   // ring road, east end
  addRoadEnd(-END_D, -100, true, 8, false);  // ring road, west end

  return {
    trafficLights: { redMat: tlDotRedMat, amberMat: tlDotAmberMat, greenMat: tlDotGreenMat },
    colliders,
    counts: {
      boundarySegments: boundSegments,
      boundaryColliders: colliders.length,
      farGroundSize: EXTENDED_GROUND_SIZE,
    },
  };
}
