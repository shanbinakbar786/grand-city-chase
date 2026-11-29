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
 * Rules kept: STATIC geometry only in buckets; one material per bucket;
 * shared ctx.mats materials wherever another worker also uses them
 * (poleMat, curbMat); own materials only for roads-only things (road /
 * sidewalk textures + materials, crosswalk stripes, bay lines, marking
 * strips, sign red/white, light head, one-way plate). All positions
 * inside +/-195. Nothing above ground level stands on a road, a
 * crossing, a dirt path, or the downtown spawn sightline (x ~ 0,
 * z -8..-52).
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

export function buildRoads(ctx) {
  const THREE = ctx.THREE;
  const { group, bucketAdd, xform, place, boxGeo, mats, tex, addSign } = ctx;

  // Own textures (painted once here, cloned per road for its repeat).
  const roadTexBase = makeRoadTexture(THREE);
  const sidewalkTex = makeSidewalkTexture(THREE);
  sidewalkTex.repeat.set(1, 28);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 });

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

  return {
    trafficLights: { redMat: tlDotRedMat, amberMat: tlDotAmberMat, greenMat: tlDotGreenMat },
  };
}
