/**
 * Grand City Chase — CITY NATURE (Worker C: Trees & Environment)
 * ================================================================
 * All nature + street furniture, hand-made, no copied assets.
 *
 *   export function buildNature(ctx) { ... }  ->  { waterTex, colliders }
 *
 * Round 2 (29 Nov 2026, owner playtest fixes): buildNature also returns
 * `colliders` — one AABB { minX, maxX, minZ, maxZ } per solid prop
 * (every tree/palm trunk, lamp pole, bench, fruit cart, bus stop,
 * planter, bin, bollard, crate stack, garden bed). The coordinator
 * merges them into world.colliders. ROUND 9 (W): the SEA is solid too
 * (two AABBs split around the bridge corridor) — the old "no colliders
 * for water" is gone. No colliders for clouds, sun/moon,
 * rain, grass tufts, shrubs (soft) or the skyline ring (outside
 * the playable bounds). Background depth (problem 7): a second, more
 * varied skyline layer with stepped tops + a few lit windows, a far
 * cloud bank, sea foam + 2 distant boats, and more district props
 * (planters, bins, bollards, crates, village garden beds).
 *
 * Round 9 (W, 1 Dec 2026, owner: trees look cartoonish — make them
 *   realistic): street trees now grow a 5-puff clustered canopy (sunlit
 *   top puffs in the light greens, shaded lower puffs in the dark
 *   greens, a skirt puff filling the trunk/canopy gap) + a trunk root
 *   flare; village trees get 2 extra dark puffs + the same flare;
 *   palms get 8 longer, droopier fronds (was 6). Same clearance
 *   envelopes (canopy edges stay inside the old maxima), same trunk
 *   colliders, same 5 leaf materials / same buckets — cost ≈ +5.3k
 *   tris for the whole city.
 * Round 10 (W6, 2 Dec 2026, owner: world still reads low-poly/boxy):
 *   LAYERED canopies — the 5 similar spheres become 3 stacked
 *   flattened tiers (skirt / main / sunlit top) + 2 side puffs, so a
 *   tree reads as foliage layers from the street AND from top-down,
 *   not one big balloon. Street-tree main tier uses a detail-1
 *   icosahedron (smoother silhouette, +60 tris/tree); trunk cylinders
 *   6 -> 8 sides so trunks stop reading as hexagonal posts; the two
 *   darkest leaf tints are lifted (the leaf photo is already dark
 *   green); bark/leaves PBR sets tile 2x2 (city-shared.js) so bark
 *   stops smearing and leaves stop mottling. Same envelopes,
 *   colliders, positions, tri delta ≈ +1.2k for the whole city
 *   (trunk cylinders 6 -> 8 sides only — the canopy reshape is 0 tris).
 * Round 9 (T, 1 Dec 2026, tree PBR textures): the Poly Haven sets
 *   that landed after W's procedural pass are wired in — bark_brown_01
 *   (diffuse + normal + roughness) on a tree-only trunk material
 *   (M.trunkMat stays flat brown: interiors reuse it as furniture
 *   wood), and forest_leaves_02 (diffuse + normal) on the four own
 *   leaf materials (M.treeLeafMat / M.palmLeafMat already carry the
 *   same set from createCityMaterials). Shared singletons from
 *   city-shared.js (leavesPBR / barkTrunkTextures), same
 *   painted-fallback-first pattern as every other photo texture — if
 *   a photo 404s or the device is offline, the painted canvas stays;
 *   never black/pink/missing. Positions, sizes, colliders, canopy
 *   shapes and tri counts unchanged; +1 draw call (the new trunk
 *   bucket), 0 new tris.
 * Round 3 (29 Nov 2026, owner: design MORE CAREFULLY, highest quality,
 *   size cap lifted, smoothness #1): a careful-design pass on trees +
 *   street props, texture/material + shape-variation work first, zero
 *   new geometry. Every street/village tree gets its own lean, canopy
 *   squash/stretch, second-canopy size/offset and trunk oval; canopies
 *   now pick from FIVE greens (two new leaf materials: yellow-green +
 *   deep teal-green); palm fronds get their own length + droop;
 *   shrubs/planter/garden shrubs vary individually — so no two trees in
 *   a row are clones. Cost: ZERO new tris (same geometries, new
 *   transforms), +1 net draw call for this file (two new leaf materials,
 *   offset by de-duplicating the cart umbrella, which was identical to
 *   the beach umbrella material) — more than repaid by the roads file's
 *   -2, so the two files together are -1 draw call. No collider, position, return-contract or
 *   lamp-light change; nothing moves onto a road/crossing/path or into
 *   the spawn sightline. Nothing here runs per frame, so no smoothness
 *   risk.
 *
 * Owns: palms, street trees, village trees, shrubs, planters, gardens,
 * skyline ring, beach water (+ umbrellas / loungers), street lamps
 * (76 poles/heads/pools + exactly 4 REAL PointLights), benches, bus
 * stop, fruit carts, signposts.
 *
 * NOT owned here (coordinator / world.js keeps them): clouds, sun/moon
 * sprites, rain particles, puddles — the animated sky/weather loop.
 *
 * Rules followed (CITY-PLAN.md §4, §9, §10):
 * - STATIC geometry only, merged into buckets via ctx.bucketAdd.
 * - One material per bucket; every geometry in a bucket has the same
 *   attributes and the same indexed-ness. Icosahedrons are NOT indexed,
 *   so they ONLY ever share a bucket with other icosahedrons
 *   (treeLeafMat + the two leaf variants below). Everything else used
 *   here (box / cylinder / sphere / plane / cone) is indexed.
 * - Shared ctx.mats wherever possible. Own materials are created ONLY
 *   for things no other worker uses (extra leaf colours, skyline,
 *   bench wood, shelter, cart, umbrella, lounger) — one instance each,
 *   never one per object.
 * - All positions inside ±430, except the skyline ring which sits
 *   deliberately BEYOND the map edge (radius 470–500) as backdrop.
 * - Nothing on a road, crossing, dirt path or the spawn sightline
 *   (spawn (0,-8) looking down the NS avenue to the gantry at z=-52).
 * - Downtown tree canopies stay clear of the building faces at
 *   |x| = 10.2: avenue trees use gs 0.85–1.0, so the canopy edge
 *   reaches at most 8.2 + 1.7 = 9.9 < 10.2. The second, smaller
 *   canopy is always offset TOWARD the road, never toward a building.
 * - Density (§9): trees / lamps / benches run the FULL length of both
 *   avenues to z/x ±180 and fill every district — no empty dead ends.
 * - Depth (§10): foreground (planters, benches, bus stop, carts near
 *   the street), mid-ground (street trees, lamps, signs), background
 *   (two skyline rings, 14 tall + 8 nearer mid towers).
 * - Performance (§10, stretch ≤70k tris / ≤180 visible draw calls):
 *   everything static is bucket-merged (~24 draw calls from this
 *   file), only 4 real PointLights, no per-object materials.
 *
 * @param {object} ctx — frozen coordinator context (see CITY-PLAN.md §4)
 * @returns {{ waterTex: THREE.Texture, colliders: Array<{minX,maxX,minZ,maxZ}> }}
 *   beach water texture (coordinator shimmers it) + one AABB per solid
 *   prop (coordinator merges into world.colliders; same shape as
 *   buildBuildings / buildParkedVehicles colliders).
 */

// ROUND 9 (T) — tree PBR textures: the shared Poly Haven sets from
// city-shared.js (same plain-Image loader pattern as every other photo
// texture in the game). Imported, not re-implemented: leavesPBR() /
// barkTrunkTextures() are singletons with a painted-canvas fallback,
// so offline / headless the game keeps the old look.
import { leavesPBR, barkTrunkTextures } from './city-shared.js';
import { getCachedFurnitureGLB, placeFurniture } from './city-furniture.js'; // ROUND 14 (W5, W29 Phase 2): avenue-tree GLB cache; ROUND 14 (W11): bus-shelter GLB
import { toFloatGeometry } from './city-glb-bake.js'; // ROUND 14 (W5): de-quantize GLB geometry before bucketing (defensive — the dec2500 trees are Float32, but a future tree file may not be)

export function buildNature(ctx) {
  const { THREE, group, rand, pick, bucketAdd, xform, place, boxGeo } = ctx;
  const M = ctx.mats;

  /* ---------- Prop colliders (round 2, owner problem 3) ----------
     One AABB per solid prop, same { minX, maxX, minZ, maxZ } shape as
     the building / parked-car colliders. Rounded to 2 dp like theirs. */
  const colliders = [];
  function addCollider(cx, cz, hx, hz) {
    colliders.push({
      minX: Math.round((cx - hx) * 100) / 100,
      maxX: Math.round((cx + hx) * 100) / 100,
      minZ: Math.round((cz - hz) * 100) / 100,
      maxZ: Math.round((cz + hz) * 100) / 100,
    });
  }
  function addRotatedCollider(x, z, rotY, hx, hz) {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    addCollider(x, z, c * hx + s * hz, s * hx + c * hz);
  }

  /* ---------- Own materials (one instance each, shared) ---------- */
  // Leaf colour variants — ICOSAHEDRONS ONLY (same bucket rule as
  // ctx.mats.treeLeafMat: never mix indexed geometry into these).
  // ROUND 3: two new greens (yellow-green + deep teal-green) join the
  // pick, so canopies read in five greens instead of three — still one
  // bucket per colour. NOTE: M.palmLeafMat must NOT join this pick: its
  // bucket holds the palm fronds, which are indexed CONES — mixing
  // non-indexed icosahedrons into it would make mergeGeometries fail
  // and the whole bucket (fronds + canopies) silently vanish.
  // ROUND 9 (T) — PBR textures for the trees (Poly Haven 1k, CC0).
  // Shared sets from city-shared.js (singletons, painted-canvas
  // fallback first — if a photo 404s / the device is offline, the
  // painted leaf-green / bark-brown canvas stays; never black/pink).
  // Leaves: forest_leaves_02 diffuse + normal on every canopy/shrub
  // material. The green `color` stays as a tint (map texel x color),
  // so the five greens — and Worker W's sunlit-top / shaded-lower
  // puff split — survive; the photo adds the leaf detail.
  // M.treeLeafMat and M.palmLeafMat already carry the same set
  // (city-shared.js, createCityMaterials, white + map), so only the
  // four OWN leaf materials need wiring here.
  const _leaves = leavesPBR();
  // ROUND 10 (W6): the two darkest greens are lifted a touch — the
  // leaf photo is already dark green, and multiplying it by a dark
  // tint made canopies read as near-black blobs from the street.
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x468a42, roughness: 0.85, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.35 });
  const leafMat3 = new THREE.MeshStandardMaterial({ color: 0x4a8a2f, roughness: 0.85, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.35 });
  const leafMat4 = new THREE.MeshStandardMaterial({ color: 0x6a9a3f, roughness: 0.85, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.35 });
  const leafMat5 = new THREE.MeshStandardMaterial({ color: 0x3f8a58, roughness: 0.85, map: _leaves.map, normalMap: _leaves.normalMap, envMapIntensity: 0.35 });
  // Trunks: bark_brown_01 diffuse + normal + roughness on a TREE-ONLY
  // material. M.trunkMat deliberately stays flat brown — interiors
  // reuse it as furniture wood (tables, counters, beds, shelves), so
  // a bark map on it would texture every table with bark. Colour goes
  // white so the photo's own brown rules; the painted fallback canvas
  // is the old trunk brown (#6b4a2f), so offline the look is
  // unchanged. Roughness 1.0 so the roughness map rules (same pattern
  // as the plaster house walls). One new bucket / draw call for this
  // file; zero new tris (textures add no geometry).
  const _bark = barkTrunkTextures();
  const treeTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: _bark.map, normalMap: _bark.normalMap,
    roughnessMap: _bark.roughnessMap, roughness: 1.0, envMapIntensity: 0.35,
  });
  const leafMats = [M.treeLeafMat, leafMat2, leafMat3, leafMat4, leafMat5];
  // ROUND 9 (W) — realistic canopies: sunlit TOP puffs use the two
  // lightest greens, shaded LOWER puffs the three darker ones, so one
  // tree reads as dense foliage with light on top, not a flat cartoon
  // balloon in a single colour.
  const leafMatsLight = [leafMat3, leafMat4];
  const leafMatsDark = [M.treeLeafMat, leafMat2, leafMat5];

  /* ---------- ROUND 13 (W10) — WIND SWAY (P4) ----------
     City trees + palms sway gently in a shared VERTEX-SHADER wind:
     onBeforeCompile injects a height-weighted sine displacement into
     the leaf / trunk materials (0 new draw calls, 0 new geometry —
     the merged buckets keep their single meshes). The displacement
     uses the baked world position (bucket geometry is world-space),
     so each tree sways with its own phase and the trunk base (y~0)
     stays planted while the canopy (y 3-5 m) moves most — a tree
     bending, not sliding. Amplitude: canopy +/-8 cm, trunk +/-2.5 cm,
     palm fronds +/-10 cm; period ~5.7 s. M.treeLeafMat /
     M.palmLeafMat are SHARED (city-shared.js), so the decor /
     cricket / leisure trees and the W8 beach-palm fronds inherit the
     sway for free on the same materials. update(dt, elapsed) advances
     the shared clock; setAnimationEnabled(false) stills the wind
     (Low tier, W14 pattern). Headless verification: the harness calls
     onBeforeCompile with a fake shader and checks the injection, and
     replays the formula in JS to prove the motion is bounded. */
  const windTime = { value: 0 };
  const windAmp = { value: 1 };
  let swayEnabled = true;
  function addWindSway(mat, amp) {
    mat.userData.windSway = amp; // tag: the default onBeforeCompile is
    // a no-op on EVERY material, so userData is how the harness tells
    // a patched material from an unpatched one.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTime;
      shader.uniforms.uWindAmp = windAmp;
      shader.uniforms.uWindLeafAmp = { value: amp };
      shader.vertexShader =
        'uniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindLeafAmp;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          {
            float swayH = smoothstep(0.0, 5.0, position.y);
            float swayPh = position.x * 0.05 + position.z * 0.07;
            float swayAmt = sin(uWindTime * 1.1 + swayPh) * uWindLeafAmp * swayH * uWindAmp;
            transformed.x += swayAmt;
            transformed.z += swayAmt * 0.6;
          }`
        );
    };
    mat.customProgramCacheKey = () => 'gcc-wind-sway';
  }
  addWindSway(M.treeLeafMat, 0.08);
  addWindSway(M.palmLeafMat, 0.10);
  addWindSway(leafMat2, 0.08);
  addWindSway(leafMat3, 0.08);
  addWindSway(leafMat4, 0.08);
  addWindSway(leafMat5, 0.08);
  addWindSway(treeTrunkMat, 0.025);
  function updateNatureWind(dt, elapsed) {
    windTime.value = elapsed || 0;
  }
  function setNatureSwayEnabled(on) {
    swayEnabled = !!on;
    windAmp.value = swayEnabled ? 1 : 0;
  }
  // Skyline — BOXES ONLY (flat dark silhouette, fog does the work).
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x11131f, roughness: 1 });
  const skyMat2 = new THREE.MeshStandardMaterial({ color: 0x181a28, roughness: 1 });
  // Street furniture — BOXES ONLY (indexed, safe in one bucket each).
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9 });
  const shelterMat = new THREE.MeshStandardMaterial({ color: 0x2e2e38, roughness: 0.8 });
  const cartBodyMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  const loungerMat = new THREE.MeshStandardMaterial({ color: 0x2e6f8e, roughness: 0.8 });
  // Umbrellas — striped wedge panels (ROUND 14 W6: the beach umbrellas
  // were single flat cones on poles — W30 flag). The fruit-cart
  // umbrella below stays a cone (small cart canopy, not a beach prop).
  // (ROUND 3: the cart umbrella was an exact duplicate of
  // umbrellaMatA — same colour, same roughness — so the carts now use
  // umbrellaMatA directly; one less bucket / draw call.)
  const umbrellaMatA = new THREE.MeshStandardMaterial({ color: 0xff5b6e, roughness: 0.8 });
  const umbrellaMatB = new THREE.MeshStandardMaterial({ color: 0x00b8d9, roughness: 0.8 });
  const umbrellaWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  // Fruit piles — BOXES ONLY.
  const cartFruitMats = [0xff5b6e, 0x7dff5e, 0xffa94d].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));

  /* ---------- Shared geometries (created once, reused) ---------- */
  // ROUND 10 (W6): trunk cylinders 6 -> 8 sides and the root flare
  // 6 -> 8 — a 6-sided trunk reads as a hexagonal post up close.
  // +8 tris per trunk, +4 per flare: ~+1.2k tris for the whole city.
  const streetTrunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.4, 8);
  // ROUND 9 (W): trunk root flare (indexed cone — safe in the trunk
  // bucket with the cylinders/boxes), so trunks read as rooted, not
  // poles stuck in the pavement.
  const rootFlareGeo = new THREE.ConeGeometry(0.38, 0.5, 8);
  const streetLeafGeo = new THREE.IcosahedronGeometry(1.7, 0); // non-indexed!
  const villageTrunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.2, 8);
  const villageLeafGeo = new THREE.IcosahedronGeometry(1.8, 0); // non-indexed!
  const shrubGeo = new THREE.IcosahedronGeometry(0.9, 0); // non-indexed!
  const bushGeo = new THREE.IcosahedronGeometry(0.7, 0); // non-indexed!
  const palmTrunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 4.5, 8);
  // ROUND 14 (W6): W29 Vinish low-poly palm disposition — the Vinish
  // low-poly palm GLB (540 tris, flat blade fronds) was DROPPED by W29
  // and never shipped, so there is no such file in the game; the palm
  // still in the game is this procedural one (8 straight cones). The
  // 19k-tri Mint palms are already used for the 4 terrain palms and
  // are too heavy x16 here, so the procedural palm is IMPROVED instead:
  // each frond is a tapered, curved blade (bent cylinder, drooping tip)
  // with a coconut cluster under the crown — no more straight cones.
  function makeCurvedFrondGeo() {
    const g = new THREE.CylinderGeometry(0.03, 0.34, 2.6, 4, 6);
    g.translate(0, 1.3, 0); // base at origin, tip at y 2.6
    g.rotateX(Math.PI / 2); // extends +Z now
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getZ(i) / 2.6; // 0 at base, 1 at tip
      pos.setY(i, pos.getY(i) - 1.05 * t * t); // drooping tip
    }
    g.computeVertexNormals();
    return g;
  }
  const palmFrondBaseGeo = makeCurvedFrondGeo();
  // 8 fronds, direction baked in (rotY i*45°) — bucketAdd only translates.
  const palmFrondGeos = [];
  for (let i = 0; i < 8; i++) {
    // Direction must match the base offset in addPalm (cos a, sin a):
    // rotY θ maps +Z to (sin θ, cos θ), so θ = π/2 − a.
    const g = palmFrondBaseGeo.clone();
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2 - (i * Math.PI) / 4));
    palmFrondGeos.push(g);
  }
  const palmCoconutGeo = new THREE.SphereGeometry(0.13, 6, 4);
  const cartWheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.1, 6);
  const cartPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6);
  const cartUmbrellaGeo = new THREE.ConeGeometry(1.3, 0.7, 8);
  const beachPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6);
  // ROUND 14 (W6): W30 flag — beach umbrellas were a single flat cone
  // on a pole. Striped wedge-panel canopy + valance + finial (same
  // pattern as city-terrain.js). Slatted lounger parts below.
  const beachFinialGeo = new THREE.SphereGeometry(0.07, 6, 5);
  const beachCanopyWedges = [], beachValanceWedges = [];
  for (let i = 0; i < 8; i++) {
    beachCanopyWedges.push(new THREE.CylinderGeometry(0.06, 1.4, 0.55, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4));
    beachValanceWedges.push(new THREE.CylinderGeometry(1.4, 1.33, 0.18, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4));
  }
  const loungerRailGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6);
  const loungerLegGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.28, 6);
  const loungerBackRailGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6);
  const loungerPillowGeo = new THREE.SphereGeometry(0.25, 8, 6);
  const signPostGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);

  /* ---------- Street trees (two-part canopies, distinct shapes) ----------
     gs is capped at 1.0 on the avenues (0.85–1.0) so the main canopy
     (r 1.7) never reaches the downtown building faces at |x| = 10.2:
     8.2 + 1.7 = 9.9 max. The small second canopy is offset toward the
     road, never toward a building. */
  // ROUND 14 (W5, W29 Phase 2): real dec2500 trees for the avenue rows.
  // Per-species scale, measured from each file's canopy bbox so the
  // canopy radius stays ≤1.85 m (the W29 fit rule: 8.2 + 1.85 = 10.05 <
  // building face 10.2): beech 9.4 m -> 0.39, lime 11.2 m -> 0.33,
  // maple 10.3 m -> 0.36, planetree 8.7 m -> 0.40, willow 5.4 m -> 0.55
  // (small canopy, scaled up for presence). OAK IS OUT: its canopy is
  // 14.5 m wide — at any scale that keeps it a credible street tree it
  // breaks the fit rule (at 0.26 it is a 2.9 m sapling). Poplar
  // (16,224 tris) and cypress (18,498 tris) have no dec2500 version
  // and are far too heavy for a 58-tree row, so they stay out too.
  // Species cycle round-robin (deterministic, no random): the row reads
  // as mixed woodland, not a monoculture. A tree falls back to the
  // procedural model when its file is not cached (cold start, failed
  // preload, offline) — the collider and the position never change.
  const AVENUE_TREE_FILES = [
    { file: 'assets/trees/vinish-beech-dec2500.glb', scale: 0.39 },
    { file: 'assets/trees/vinish-lime-dec2500.glb', scale: 0.33 },
    { file: 'assets/trees/vinish-maple-dec2500.glb', scale: 0.36 },
    { file: 'assets/trees/vinish-planetree-dec2500.glb', scale: 0.40 },
    { file: 'assets/trees/vinish-willow-dec2500.glb', scale: 0.55 },
  ];
  let _streetTreeIdx = 0;
  const _windSwayedMats = new Set();
  function addStreetTreeGLB(scene, x, z, baseScale, gs, gry, leanRx, leanRz) {
    scene.updateMatrixWorld(true);
    const m = place(x, z, gry, baseScale * gs, 0, 0, 0, 0, 1, 1, 1, leanRx, leanRz);
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = toFloatGeometry(THREE, o.geometry.clone());
      g.applyMatrix4(o.matrixWorld); // the GLB's own node transforms
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const isLeaf = /leaf|leaves|shoot|foliage|canopy/i.test(o.name || '')
        || /leaf/i.test((mat && mat.name) || '');
      // Same wind as the procedural canopies (leaves 0.08, trunk 0.025),
      // applied once per material — the leaf texture (alpha MASK) stays
      // on the GLB's own material, so the canopy keeps its leaf detail.
      if (!_windSwayedMats.has(mat)) {
        addWindSway(mat, isLeaf ? 0.08 : 0.025);
        _windSwayedMats.add(mat);
      }
      bucketAdd(mat, g, m, { castShadow: true });
    });
  }
  function addStreetTree(x, z) {
    const gs = rand(0.85, 1.0);
    const gry = rand(0, Math.PI * 2);
    // ROUND 3 — careful trees, no two alike: each tree gets its own
    // lean (trunk + both canopies lean together about the ground point,
    // so the canopy stays seated on the trunk), its own canopy
    // squash/stretch, its own second-canopy size/offset and its own
    // trunk oval — all inside the old clearance envelope (canopy edge
    // max 8.2 + 1.7 + lean 0.17 = 10.07 < building face 10.2; the trunk
    // base never moves, so the trunk collider stays exact).
    const leanRx = rand(-0.05, 0.05), leanRz = rand(-0.05, 0.05);
    // ROUND 14 (W5, W29 Phase 2): real tree when cached.
    const sp = AVENUE_TREE_FILES[_streetTreeIdx % AVENUE_TREE_FILES.length];
    _streetTreeIdx++;
    const treeScene = (ctx.cachedGLBs && ctx.cachedGLBs[sp.file]) || getCachedFurnitureGLB(sp.file);
    if (treeScene) {
      addStreetTreeGLB(treeScene, x, z, sp.scale, gs, gry, leanRx, leanRz);
      addCollider(x, z, 0.4, 0.4); // trunk — bike stops at the tree
      return;
    }
    const cSx = rand(0.85, 1.0), cSz = rand(0.85, 1.0);
    const c2s = rand(0.5, 0.72);
    const c2d = rand(0.45, 0.7); // second-canopy offset toward the road
    const tSx = rand(0.9, 1.1), tSy = rand(0.95, 1.1), tSz = rand(0.9, 1.1);
    // Second-canopy offset toward the road (inward).
    const ix = Math.abs(x) > Math.abs(z) ? -Math.sign(x) * c2d : 0;
    const iz = Math.abs(z) >= Math.abs(x) ? -Math.sign(z) * c2d : 0;
    bucketAdd(treeTrunkMat, streetTrunkGeo, place(x, z, gry, gs, 0, 1.2 * tSy, 0, 0, tSx, tSy, tSz, leanRx, leanRz),
      { castShadow: true });
    // ROUND 9 (W): root flare at the trunk base.
    bucketAdd(treeTrunkMat, rootFlareGeo, place(x, z, gry, gs, 0, 0.25 * tSy, 0, 0, tSx, tSy, tSz, leanRx, leanRz),
      { castShadow: true });
    // ROUND 4 (Worker C): BRANCHES — 2 thin boxes fanning off the trunk
    // top into the canopy (12 tris each, treeTrunkMat bucket). A trunk with
    // no branches reads as a pole; the branches seat the canopy on it.
    bucketAdd(treeTrunkMat, boxGeo, place(x, z, gry, gs, 0.5, 2.65, 0, 0, 1.15, 0.09, 0.09, leanRx, leanRz + 0.55),
      { castShadow: true });
    bucketAdd(treeTrunkMat, boxGeo, place(x, z, gry, gs, -0.5, 2.85, 0.15, 0, 1.05, 0.09, 0.09, leanRx, leanRz - 0.5),
      { castShadow: true });
    // ROUND 10 (W6) — LAYERED canopy: three stacked FLATTENED tiers
    // (dark skirt / main / sunlit top) + 2 dark side puffs, instead
    // of 5 similar spheres. A real street tree reads as layered
    // foliage, not one big balloon — and the flattened tiers read as
    // a tree from the top-down view too, not a green disc. Envelope
    // unchanged: widest tier r 1.7 (same as the old main puff), top
    // 5.2 m (was 5.77), side puffs inside r 1.4 — the building-face
    // clearance (10.2) and the trunk collider are untouched. Same
    // geometries (detail 0), so the canopy itself costs 0 extra tris —
    // the shape does the work, not more polygons.
    bucketAdd(pick(leafMatsDark), streetLeafGeo,
      place(x, z, gry, gs, -ix * 0.5, 2.9, -iz * 0.5, 0, 0.85, 0.45, 0.85, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMats), streetLeafGeo, place(x, z, gry, gs, 0, 3.7, 0, 0, cSx, 0.55, cSz, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMatsLight), streetLeafGeo,
      place(x, z, gry, gs, ix, 4.35, iz, 0, c2s, c2s * 0.65, c2s, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMatsDark), streetLeafGeo,
      place(x, z, gry, gs, 0.5, 3.5, -0.45, 0, 0.5, 0.45, 0.5, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMatsDark), streetLeafGeo,
      place(x, z, gry, gs, -0.45, 3.6, 0.5, 0, 0.48, 0.42, 0.48, leanRx, leanRz),
      { castShadow: true });
    addCollider(x, z, 0.4, 0.4); // trunk — bike stops at the tree
  }

  // NS avenue, both sides, full length (z -170..170, step 20).
  // Skipped: z = ±70 (street shops at ±75/±80 sit at x ±9.5 — a tree
  // there would clip the kiosk), z = 110 (on the boardwalk),
  // z = -150 (village EW dirt path runs z -148..-142 — a tree there
  // would overhang the path), z = 0 is not on this grid (junction
  // stays clear).
  // ROUND 3 (owner item 7, MAP BIGGER): NS trees run to ±190 now.
  for (let z = -190; z <= 190; z += 20) {
    if (Math.abs(z) === 70 || z === 110 || z === -150) continue;
    // ROUND 9 (W): no trees in the sea — z 170/190 stand in the water
    // (z 165..225). (Palms on the sandbar stay: they are beach scenery
    // on the sand pad, not avenue trees.)
    if (z === 170 || z === 190) continue;
    addStreetTree(-8.2, z);
    addStreetTree(8.2, z);
  }
  // EW avenue, both sides, full length (x -200..200, step 20).
  // Skipped: x = 0 (centre junction) and |x| < 48 — the downtown tower
  // rows (faces out to |x| 10.2, second row to ~41) occupy the strip
  // beside the EW avenue there, so a tree at (±20/±40, ±8.2) would sit
  // inside a tower footprint. First clear x is ±60.
  // Also skipped: x -170..-80 (bazaar stretch) — the bazaar shop rows
  // (gz ±16, faces as close as z ±8) sit right behind the avenue
  // there, so an avenue tree canopy would clip a shop face. The
  // bazaar is greened instead by its corner trees + side-street
  // trees below.
  for (let x = -200; x <= 200; x += 20) {
    if (x === 0 || Math.abs(x) < 48) continue;
    if (x >= -170 && x <= -80) continue;
    addStreetTree(x, -8.2);
    addStreetTree(x, 8.2);
  }
  // Bazaar corners (clear of the shop rows: buildings end at |z| 38 and
  // |x| 163.5 / 86.5; canopies are z-separated from the rows).
  addStreetTree(-165, 42); addStreetTree(-165, -42);
  addStreetTree(-85, 42); addStreetTree(-85, -42);
  // Bazaar side-street trees (clear of the gz ±32 shop rows, whose
  // z extent ends at ±40; canopies 42.3..45.7).
  addStreetTree(-131, 44); addStreetTree(-119, -44);
  // Mall forecourt + parking-lot north edge (clear of the mall box
  // faces at x 102/158 and of the parked-car row at z 28).
  addStreetTree(100, 38); addStreetTree(160, 38);
  addStreetTree(98, -44); addStreetTree(162, -44);
  addStreetTree(118, 40); addStreetTree(142, 40);

  /* ---------- Village trees (yard gaps, never on a path) ----------
     Houses sit on a 16 m grid (gx -48..48, gz -178..-112, offset ±2,
     half-size ≤ 4). Trees sit on the grid MIDPOINTS (x -56..56,
     z -170..-122), so every tree is ≥ 7 m clear of every house.
     Paths stay clear: NS path is |x| < 4 (nearest tree |x| ≥ 21);
     EW path is z -148..-142 (nearest tree z -140 / -152, canopy
     edge ≥ 1.8 m clear). */
  function addVillageTree(x, z) {
    const gs = rand(0.9, 1.2);
    const gry = rand(0, Math.PI * 2);
    // ROUND 3 — same careful-tree treatment as the avenue trees (own
    // lean / canopy squash / trunk oval); lean is capped tighter here
    // so the tallest canopy stays clear of the EW dirt path.
    const leanRx = rand(-0.04, 0.04), leanRz = rand(-0.04, 0.04);
    const cSx = rand(0.85, 1.0), cSz = rand(0.85, 1.0);
    const c2s = rand(0.5, 0.7);
    const tSx = rand(0.9, 1.1), tSy = rand(0.95, 1.1), tSz = rand(0.9, 1.1);
    bucketAdd(treeTrunkMat, villageTrunkGeo, place(x, z, gry, gs, 0, 1.1 * tSy, 0, 0, tSx, tSy, tSz, leanRx, leanRz),
      { castShadow: true });
    // ROUND 9 (W): root flare at the trunk base (as the avenue trees).
    bucketAdd(treeTrunkMat, rootFlareGeo, place(x, z, gry, gs, 0, 0.25 * tSy, 0, 0, tSx, tSy, tSz, leanRx, leanRz),
      { castShadow: true });
    // ROUND 4 (Worker C): branches (as the avenue trees) + a THIRD small
    // canopy puff so village trees read fuller than the avenue trees.
    bucketAdd(treeTrunkMat, boxGeo, place(x, z, gry, gs, 0.5, 2.45, 0, 0, 1.1, 0.09, 0.09, leanRx, leanRz + 0.55),
      { castShadow: true });
    bucketAdd(treeTrunkMat, boxGeo, place(x, z, gry, gs, -0.5, 2.65, 0.15, 0, 1.0, 0.09, 0.09, leanRx, leanRz - 0.5),
      { castShadow: true });
    // ROUND 10 (W6) — LAYERED canopy, same treatment as the avenue
    // trees: dark skirt / main / sunlit top tiers + 2 dark side
    // puffs, all flattened, so village trees read as layered foliage
    // too. Envelope is SMALLER than before (widest tier r 1.8, top
    // 5.0 m vs 5.8), so the EW-path clearance (≥ 1.8 m) is unchanged.
    bucketAdd(pick(leafMatsDark), villageLeafGeo,
      place(x, z, gry, gs, -0.5, 2.85, -0.3, 0, 0.8, 0.42, 0.8, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMats), villageLeafGeo, place(x, z, gry, gs, 0, 3.45, 0, 0, cSx, 0.55, cSz, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMats), villageLeafGeo,
      place(x, z, gry, gs, 0.55, 4.15, 0.3, 0, c2s, c2s * 0.65, c2s, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMatsDark), villageLeafGeo,
      place(x, z, gry, gs, 0.8, 3.6, -0.5, 0, 0.5, 0.45, 0.5, leanRx, leanRz),
      { castShadow: true });
    bucketAdd(pick(leafMatsDark), villageLeafGeo,
      place(x, z, gry, gs, -0.8, 3.5, 0.5, 0, 0.5, 0.42, 0.5, leanRx, leanRz),
      { castShadow: true });
    addCollider(x, z, 0.4, 0.4); // trunk
  }
  for (const vx of [-56, -40, -24, 24, 40, 56]) {
    for (const vz of [-170, -154, -138, -122]) {
      // z jitter kept to ±1 so even the tallest canopy (r 1.8 × gs 1.2)
      // stays ≥ 0.8 m clear of the EW path edge (z -142).
      addVillageTree(vx + rand(-3, 3), vz + rand(-1, 1));
    }
  }
  // A few trees near the beach road (z 60..95, |x| ≥ 20 — off the NS
  // avenue, clear of the shops at (±9.5, ±75/80), the safehouse at
  // (-12, 72) and the beach cafes at z 95..105).
  for (const [bx, bz] of [[-30, 65], [30, 70], [-45, 85], [45, 80], [-20, 92], [20, 88]]) {
    addVillageTree(bx, bz);
  }

  /* ---------- Palms (clustered, varied lean/height — NOT a grid) ---------- */
  function addPalm(x, z) {
    const s = rand(0.85, 1.3); // height variation
    const lean = rand(-0.1, 0.1);
    bucketAdd(treeTrunkMat, palmTrunkGeo, xform(x, 2.25 * s, z, 0, 1, s, 1, 0, lean),
      { castShadow: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      // ROUND 14 (W6): curved drooping fronds (see palmFrondGeos) —
      // a real palm crown is a full ring of long arching fronds, not
      // 8 straight cones. Base sits at the crown, frond arches out.
      const fs = rand(0.95, 1.3);
      bucketAdd(M.palmLeafMat, palmFrondGeos[i],
        xform(x + Math.cos(a) * 0.15 * s, 4.6 * s, z + Math.sin(a) * 0.15 * s,
          0, fs, fs, fs),
        { castShadow: true });
    }
    // Coconut cluster under the crown (3 nuts — reads as a real palm).
    for (const [cx, cz] of [[0.2, 0.12], [-0.18, 0.15], [0.02, -0.2]]) {
      bucketAdd(treeTrunkMat, palmCoconutGeo, xform(x + cx * s, 4.35 * s, z + cz * s),
        { castShadow: true });
    }
    addCollider(x, z, 0.4, 0.4); // palm trunk
  }
  // 14 on the sand in 6 small clusters + 2 by the boardwalk.
  const palmClusters = [
    [-62, 148], [-58, 153], [-65, 155],
    [-27, 166], [-22, 171],
    [14, 136], [18, 141], [12, 143],    [40, 158], [45, 163], [38, 166],
    [66, 130], [71, 135],
    [-8, 180],
  ];
  for (const [px, pz] of palmClusters) addPalm(px, pz);
  addPalm(-12, 118); addPalm(12, 118); // boardwalk pair

  /* ---------- Shrubs, planters, gardens (foreground layer) ---------- */
  function addShrub(x, z, s = 1) {
    // ROUND 3 — shrubs are squashed/stretched individually (own height
    // + footprint); the centre sits at 0.87*sy so the base stays sunk
    // just under the ground, never floating.
    const sx = s * rand(0.85, 1.15), sy = s * rand(0.6, 0.9), sz = s * rand(0.85, 1.15);
    bucketAdd(pick(leafMats), shrubGeo,
      xform(x, 0.87 * sy, z, rand(0, Math.PI * 2), sx, sy, sz),
      { castShadow: true });
  }
  function addPlanter(x, z) {
    // Concrete box (curbMat — boxes only, shared with the curbs) + shrub.
    bucketAdd(M.curbMat, boxGeo, xform(x, 0.35, z, 0, 2.2, 0.7, 1.2),
      { castShadow: true });
    // ROUND 3: the planter shrub varies like the standalone shrubs; its
    // base stays inside the concrete box (0..0.7) at every scale.
    const psy = rand(0.65, 0.9);
    bucketAdd(pick(leafMats), shrubGeo, xform(x, 1.2, z, 0, rand(0.85, 1.1), psy, rand(0.85, 1.1)),
      { castShadow: true });
    addCollider(x, z, 1.1, 0.6); // concrete planter box
  }
  function addBin(x, z) {
    // Street litter bin: dark body + lid, against the building frontage.
    bucketAdd(shelterMat, boxGeo, xform(x, 0.45, z, 0, 0.6, 0.9, 0.6),
      { castShadow: true });
    bucketAdd(M.curbMat, boxGeo, xform(x, 0.94, z, 0, 0.7, 0.08, 0.7));
    addCollider(x, z, 0.35, 0.35);
  }
  function addBollard(x, z) {
    // Short steel bollard (boardwalk edge / mall forecourt).
    bucketAdd(M.poleMat, boxGeo, xform(x, 0.45, z, 0, 0.25, 0.9, 0.25),
      { castShadow: true });
    addCollider(x, z, 0.2, 0.2);
  }
  function addCrateStack(x, z) {
    // Bazaar crates: two side by side + one on top (wood, cart body mat).
    bucketAdd(cartBodyMat, boxGeo, xform(x - 0.55, 0.35, z, 0, 1, 0.7, 1),
      { castShadow: true });
    bucketAdd(cartBodyMat, boxGeo, xform(x + 0.55, 0.35, z, 0, 1, 0.7, 1),
      { castShadow: true });
    bucketAdd(cartBodyMat, boxGeo, xform(x - 0.55, 1.05, z, 0.3, 0.9, 0.65, 0.9),
      { castShadow: true });
    addCollider(x, z, 1.1, 0.55);
  }
  function addGardenBed(x, z) {
    // Village garden bed: low concrete rim + a shrub at each end.
    bucketAdd(M.curbMat, boxGeo, xform(x, 0.2, z, 0, 2.4, 0.4, 1.4),
      { castShadow: true });
    // ROUND 3: bed shrubs vary (own height/footprint); bases stay
    // inside the rim (rim top 0.4) at every scale.
    for (const s of [-0.7, 0.7]) {
      const gsy = rand(0.6, 0.85);
      bucketAdd(pick(leafMats), shrubGeo, xform(x + s, 0.8, z, 0, rand(0.85, 1.1), gsy, rand(0.85, 1.1)),
        { castShadow: true });
    }
    addCollider(x, z, 1.2, 0.7);
  }
  // Mall front planters, whole front (z -11.5, clear of the entrance
  // columns at (126/134, -12.6) and the service bay at z -34..-26).
  for (const px of [112, 123.4, 136.6, 148, 160]) addPlanter(px, -11.5); // no 100: A already plants one at (100,-11.5) — ROUND 13 (W22 F19): 124/136 were 0.1 m into the mall link edges
  // Round 2 — more planters where gaps remained (EW avenue frontages,
  // clear of the avenue trees at (±8.2) and of every building face)
  // + beach boardwalk ends (sand, clear of palms/shrubs).
  addPlanter(60, -11.5); addPlanter(80, -11.5);
  addPlanter(-60, 11.5); addPlanter(-80, 11.5);
  addPlanter(-40, 118); addPlanter(40, 118);
  // Round 2 — street clutter that reads at driving speed: bins against
  // the downtown frontage (midway between avenue trees), bollards on
  // the boardwalk edge + mall forecourt (flanking the entrance, not
  // blocking it), a crate stack at the bazaar west edge, village
  // garden beds in the gaps between house rows (off every dirt path).
  addBin(9, 20); addBin(-9, -20); addBin(-9, 60); addBin(9, -60);
  addBollard(-30, 116); addBollard(30, 116);
  addBollard(-50, 116); addBollard(50, 116);
  addBollard(118, -16); addBollard(142, -16);
  addCrateStack(-168, 32);
  addGardenBed(7, -135); addGardenBed(-7, -175);
  // Downtown corner shrubs, tight against the tower faces but clear:
  // x extent 8.1..9.9 < face 10.2.
  addShrub(9, -45); addShrub(-9, 45); addShrub(9, 45); addShrub(-9, -45);
  // Village path-side garden shrubs (off the paths, clear of houses
  // whose nearest x extent is 10).
  addShrub(6.5, -120); addShrub(-6.5, -130);
  addShrub(6.5, -170); addShrub(-6.5, -160);
  // Bush by the safehouse door: house (-12, 72) faces the road (+x);
  // bush sits just south-east of its footprint (z 76.1..77.5, house
  // ends z 75.5), off the sidewalk.
  addShrub(-10, 76.8, 0.8);
  // Beach shrubs (sand, clear of palms / boardwalk / umbrellas).
  addShrub(-55, 118); addShrub(55, 118);
  addShrub(-58, 140); addShrub(58, 150);
  // Bazaar edge shrubs (clear of the shop rows; (-82, 12) is east of
  // the shops' x extent and off the EW avenue road/sidewalk).
  addShrub(-168, 20); addShrub(-168, -20); addShrub(-82, 12);

  /* ---------- Skyline ring (background layer — beyond the edge) ----------
     14 tall towers (radius 475–500, heights 30–68) + 8 nearer mid
     towers (radius 470–488, heights 15–30) for depth: the city reads
     as continuing, not ending at a void. Flat dark colour, fog works.
     (ROUND 8: the map expanded to ±430, so the old 215–262 ring sat
     INSIDE the playable map with no colliders — the player could
     drive straight through the towers. The ring moved out to
     470–500: outside the ±430 boundary on the axes, inside Worker
     A's far ring at 520–600. DIAGONAL CAVEAT (measured, not assumed):
     the playable area is a SQUARE, so a circular ring still leaves
     its diagonal towers inside it — e.g. a tower at 26°, r 475 sits
     at (427, 207), footprint overlapping the square. So every ring
     tower ALSO gets a solid collider below (rotated AABB + exact
     maxY, which the plane's air collision reads too): no tower is
     drive-through or fly-through anywhere, axes or diagonals.) */
  function addSkyCollider(cx, cz, hx, hz, h) {
    colliders.push({
      minX: Math.round((cx - hx) * 100) / 100,
      maxX: Math.round((cx + hx) * 100) / 100,
      minZ: Math.round((cz - hz) * 100) / 100,
      maxZ: Math.round((cz + hz) * 100) / 100,
      maxY: Math.round(h * 100) / 100,
    });
  }
  // ROUND 15 (W12 — JOINT, skyline ring vs snow village, Option A):
  // the snow village (x 300..370, z -370..-300, city-murree.js
  // SNOW_VILLAGE_BOUNDS) sits on the -45° diagonal at r ~474 — exactly
  // where the tall ring's i=12 tower lands (~1 in 6 loads; coordinator
  // re-run: a 53 m tower at x 326.95..353.18, z -364.24..-338.01 over
  // houses 1/2/8/9 + both roads). A RADIAL push can NOT clear it: the
  // rect spans r 424..523 on the diagonal, so r 510 still lands inside
  // it, and the r that would clear (~580) sits inside Worker A's far
  // ring (520–600). So the guard steps the tower ANGULARLY away from
  // the village bearing until its footprint clears the rect + 10 m
  // margin, keeping r — the tower stays in its ring band. Clearance is
  // monotone stepping clockwise (toward -60°, away from the i=13
  // neighbour at -25.7°): worst case ~6 steps of 0.05 rad, cap 12.
  const VILLAGE_EX = { minX: 290, maxX: 380, minZ: -380, maxZ: -290 };
  function villageClear(cx, cz, he) {
    return cx + he <= VILLAGE_EX.minX || cx - he >= VILLAGE_EX.maxX ||
      cz + he <= VILLAGE_EX.minZ || cz - he >= VILLAGE_EX.maxZ;
  }
  function stepOffVillage(a, r, he) {
    let na = a;
    let cx = Math.cos(na) * r, cz = Math.sin(na) * r;
    let guard = 0;
    while (guard++ < 12 && !villageClear(cx, cz, he)) {
      na -= 0.05;
      cx = Math.cos(na) * r; cz = Math.sin(na) * r;
    }
    return { a: na, cx, cz };
  }
  for (let i = 0; i < 14; i++) {
    let a = (i / 14) * Math.PI * 2 + rand(-0.1, 0.1);
    let r = rand(475, 500);
    const h = i % 5 === 0 ? rand(55, 68) : rand(30, 60);
    const w = rand(18, 30);
    const ry = rand(0, Math.PI);
    let cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const he = (w / 2) * (Math.abs(Math.cos(ry)) + Math.abs(Math.sin(ry)));
    // ROUND 15 (W12 — JOINT): village exclusion — step off the village
    // rect before the stub-road guard below (the stub push is radial, so
    // it cannot re-enter the rect once the angle has stepped away).
    const off = stepOffVillage(a, r, he);
    a = off.a; cx = off.cx; cz = off.cz;
    // ROUND 14 (W11 — W22): a tower near a cardinal axis can land on a
    // stub road (the east stub, x 430..466, z -5..5, caught one tower at
    // 20.8 m²). Push it radially out to r 510 — still in front of the
    // 520–600 far ring — so its footprint clears every stub road.
    const stubHit = (Math.abs(cz) <= he + 5 && cx + he > 430 && cx - he < 466) ||
      (Math.abs(cz) <= he + 5 && cx + he > -466 && cx - he < -430) ||
      (Math.abs(cx) <= he + 5 && cz + he > 430 && cz - he < 466) ||
      (Math.abs(cx) <= he + 5 && cz + he > -466 && cz - he < -430);
    if (stubHit) { r = 510; cx = Math.cos(a) * r; cz = Math.sin(a) * r; }
    bucketAdd(skyMat, boxGeo, xform(cx, h / 2 - 2, cz, ry, w, h, w));
    addSkyCollider(cx, cz, he, he, h - 2); // box top is h-2 (sunk 2 m)
  }
  for (let i = 0; i < 8; i++) {
    let a = (i / 8) * Math.PI * 2 + 0.4 + rand(-0.15, 0.15);
    let r = rand(470, 488);
    const h = rand(15, 30);
    const w = rand(12, 22);
    const ry = rand(0, Math.PI);
    let cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const he = (w / 2) * (Math.abs(Math.cos(ry)) + Math.abs(Math.sin(ry)));
    // ROUND 15 (W12 — JOINT): same village exclusion as the tall ring
    // (this ring's bearings provably clear the rect today, but the guard
    // makes that true for every draw, not just this seed).
    const off2 = stepOffVillage(a, r, he);
    a = off2.a; cx = off2.cx; cz = off2.cz;
    // ROUND 14 (W11 — W22): same stub-road guard as the tall ring above
    // (this ring's 0.4 rad offset keeps it clear today, but the guard
    // makes that true for every draw, not just this seed).
    const stubHit = (Math.abs(cz) <= he + 5 && cx + he > 430 && cx - he < 466) ||
      (Math.abs(cz) <= he + 5 && cx + he > -466 && cx - he < -430) ||
      (Math.abs(cx) <= he + 5 && cz + he > 430 && cz - he < 466) ||
      (Math.abs(cx) <= he + 5 && cz + he > -466 && cz - he < -430);
    if (stubHit) { r = 510; cx = Math.cos(a) * r; cz = Math.sin(a) * r; }
    bucketAdd(skyMat2, boxGeo, xform(cx, h / 2 - 2, cz, ry, w, h, w));
    addSkyCollider(cx, cz, he, he, h - 2);
  }

  /* ----- Skyline variety, round 2 (background depth, problem 7) -----
     8 more towers BEHIND the first ring (radius 480–492, in front of
     Worker A's far ring at 520–600): varied heights 22–72 m, stepped
     tops (a narrower box on each roof — a different silhouette per
     tower), 2 with a thin antenna, and 3 lit windows on the
     city-facing side of each tower (warm emissive planes — they read
     as lit windows at dusk, subtle by day). Village note (ROUND 15
     W12): these fixed angles provably clear the snow-village exclusion
     rect (nearest bearings -61° and -21° miss it by x / z); the W5
     harness hazard check covers them too. */
  const skyWinMat = new THREE.MeshStandardMaterial({
    color: 0x2e2620, emissive: 0xffb45e, emissiveIntensity: 0.85, roughness: 0.6,
  });
  const skyWinGeo = new THREE.PlaneGeometry(1.2, 1.8); // planes only in this bucket
  const SKY2 = [
    // [angleDeg, radius, height, width] — spread all round, no two alike
    [18, 485, 58, 24], [72, 488, 34, 18], [118, 482, 72, 26],
    [162, 492, 44, 20], [208, 484, 63, 22], [252, 490, 28, 16],
    [296, 480, 52, 24], [342, 486, 38, 18],
  ];
  for (let i = 0; i < SKY2.length; i++) {
    const [deg, r, h, w] = SKY2[i];
    const a = (deg + rand(-3, 3)) * Math.PI / 180;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const ryT = rand(0, Math.PI);
    bucketAdd(pick([skyMat, skyMat2]), boxGeo,
      xform(cx, h / 2 - 2, cz, ryT, w, h, w));
    const tw = w * rand(0.45, 0.6), th = rand(5, 11);
    bucketAdd(skyMat2, boxGeo,
      xform(cx, h - 2 + th / 2, cz, rand(0, Math.PI), tw, th, tw));
    let topY = h - 2 + th; // stepped-top roof
    if (i % 4 === 1) { // antenna on 2 of the 8
      bucketAdd(M.poleMat, boxGeo, xform(cx, h - 2 + th + 4, cz, 0, 0.7, 8, 0.7));
      topY = h - 2 + th + 8;
    }
    // Solid like the main ring (see the diagonal caveat above).
    const he = (w / 2) * (Math.abs(Math.cos(ryT)) + Math.abs(Math.sin(ryT)));
    addSkyCollider(cx, cz, he, he, topY);
    // Lit windows on the city-facing (inward) face.
    const dx = -cx / r, dz = -cz / r;
    const ry = Math.atan2(dx, dz);
    for (const f of [0.25, 0.5, 0.72]) {
      bucketAdd(skyWinMat, skyWinGeo,
        xform(cx + dx * (w / 2 + 0.12), f * h - 2, cz + dz * (w / 2 + 0.12), ry));
    }
  }

  /* ----- Far cloud bank, round 2 (richer clouds, problem 7) -----
     5 distant static cloud clusters (3 icosahedron puffs each) at
     radius ~480–490, y 58–72 — a far bank behind the skyline (moved
     out with it in Round 8, from ~240). The animated drifting clouds
     stay the coordinator's (world.js); these are the static backdrop
     layer only. Icosahedrons only in this bucket. */
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f7, roughness: 1 });
  const cloudGeo = new THREE.IcosahedronGeometry(1, 0); // non-indexed!
  const CLOUDS = [
    [35, 482, 62], [115, 490, 72], [195, 480, 58], [285, 488, 68], [335, 484, 64],
  ];
  for (const [deg, r, cy] of CLOUDS) {
    const a = (deg + rand(-4, 4)) * Math.PI / 180;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    bucketAdd(cloudMat, cloudGeo, xform(cx, cy, cz, 0, 9, 3, 5));
    bucketAdd(cloudMat, cloudGeo, xform(cx + 7, cy + 1.5, cz + 2, 0, 6, 2.4, 4));
    bucketAdd(cloudMat, cloudGeo, xform(cx - 7, cy + 1, cz - 2, 0, 6.5, 2.6, 4.2));
  }

  /* ---------- Beach water (returned so the coordinator shimmers it) ---------- */
  const waterTex = ctx.tex.waterTexture();
  // ROUND 15 (W12 — R14 §4-6): keep the central-sea material so the
  // result can expose it (seaWaterMat) for the moon's night-gloss register.
  const seaWaterMat = new THREE.MeshStandardMaterial({
    map: waterTex, color: 0x2f7fb8, transparent: true, opacity: 0.92,
    roughness: 0.15, metalness: 0.35,
  });
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 60),
    seaWaterMat
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.06, 195);
  group.add(water);

  // ROUND 9 (W) — THE SEA IS A REAL OBSTACLE. Until now the water plane
  // carried NO collider (see the header: "No colliders for ... water"),
  // so world.resolveCollision() never saw it and the player on foot,
  // the player's car/bike and the taxiing plane all drove straight
  // across it as if it were road. Two AABBs cover the water strip
  // (z 165..225, x -230..230) SPLIT around the bridge deck corridor
  // (|x| < 6), so the bridge itself stays passable while everything
  // else stops at the water's edge. The corridor matches the bridge
  // deck (city-roads.js) and the walker clamp (world.js).
  colliders.push(
    { minX: -230, maxX: -6, minZ: 165, maxZ: 225, water: true }, // ROUND 15 (W12 — R14 §4-18): flat water, never a 34 m air wall
    { minX: 6, maxX: 230, minZ: 165, maxZ: 225, water: true },
  );

  /* ----- Sea detail, round 2 (problem 7): foam line at the waterline
     (water plane spans z 165..225, so the shoreline is z ~166) + 2
     distant boats on the horizon, on the water at z 212/218. ----- */
  const foamMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.4 });
  bucketAdd(foamMat, boxGeo, xform(0, 0.07, 166, 0, 360, 0.06, 1.6));
  bucketAdd(foamMat, boxGeo, xform(80, 0.07, 167.5, 0, 120, 0.06, 1.0));
  bucketAdd(foamMat, boxGeo, xform(-110, 0.07, 167.5, 0, 90, 0.06, 1.0));
  function addBoat(x, z, rotY) {
    bucketAdd(shelterMat, boxGeo, place(x, z, rotY, 1, 0, 0.6, 0, 0, 6, 1.2, 2),
      { castShadow: false });
    bucketAdd(M.poleMat, boxGeo, place(x, z, rotY, 1, 0, 3.5, 0, 0, 0.15, 5, 0.15));
    bucketAdd(foamMat, boxGeo, place(x, z, rotY, 1, 0, 3.2, 0.6, 0, 2.5, 3.5, 0.1));
  }
  addBoat(-70, 212, 0.4);
  addBoat(75, 218, -0.3);

  /* ---------- Beach umbrellas + sun loungers (on the sand) ---------- */
  // ROUND 14 (W6): W30 flag — rebuilt (striped wedge canopy + valance
  // + finial; slatted lounger with backrest + pillow). Was: cone+pole
  // umbrellas, 2-box loungers. Positions / colliders unchanged.
  function addBeachUmbrella(x, z, mat) {
    bucketAdd(M.poleMat, beachPoleGeo, xform(x, 1.1, z), { castShadow: true });
    for (let i = 0; i < 8; i++) {
      const m = i % 2 === 0 ? mat : umbrellaWhiteMat;
      bucketAdd(m, beachCanopyWedges[i], xform(x, 2.5, z), { castShadow: true });
      bucketAdd(m, beachValanceWedges[i], xform(x, 2.28, z), { castShadow: true });
    }
    bucketAdd(M.poleMat, beachFinialGeo, xform(x, 2.82, z), { castShadow: true });
  }
  function addLounger(x, z, rotY) {
    // Low frame + tilted backrest, facing the sea (+z).
    for (const s of [-1, 1]) {
      bucketAdd(benchWoodMat, loungerRailGeo, place(x, z, rotY, 1, s * 0.32, 0.28, 0, 0, 1, 1, 1, Math.PI / 2, 0),
        { castShadow: true });
      for (const lz of [-0.8, 0.8]) {
        bucketAdd(benchWoodMat, loungerLegGeo, place(x, z, rotY, 1, s * 0.32, 0.14, lz),
          { castShadow: true });
      }
      bucketAdd(benchWoodMat, loungerBackRailGeo, place(x, z, rotY, 1, s * 0.32, 0.55, -1.05, 0, 1, 1, 1, -0.6, 0),
        { castShadow: true });
    }
    for (const sz of [-0.6, 0, 0.6]) {
      bucketAdd(loungerMat, boxGeo, place(x, z, rotY, 1, 0, 0.32, sz, 0, 0.6, 0.04, 0.55),
        { castShadow: true });
    }
    for (const [sy, sz] of [[0.55, -1.05], [0.72, -1.18]]) {
      bucketAdd(loungerMat, boxGeo, place(x, z, rotY, 1, 0, sy, sz, 0, 0.6, 0.04, 0.4, -0.6, 0),
        { castShadow: true });
    }
    bucketAdd(foamMat, loungerPillowGeo, place(x, z, rotY, 1, 0, 0.62, -1.12, 0, 1, 0.35, 0.7, -0.6, 0),
      { castShadow: true });
  }
  addBeachUmbrella(-35, 155, umbrellaMatA);
  addBeachUmbrella(20, 150, umbrellaMatB);
  addBeachUmbrella(55, 140, umbrellaMatA);
  addBeachUmbrella(-45, 175, umbrellaMatB);
  addLounger(-33, 157, 0.2); addLounger(-35, 152, -0.15);
  addLounger(22, 152, 0.1); addLounger(18, 148, -0.2);
  addLounger(57, 142, 0.15); addLounger(53, 138, -0.1);

  /* ---------- Benches (9 — every district has somewhere to sit) ---------- */
  function addBench(x, z, rotY) {
    bucketAdd(benchWoodMat, boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5),
      { castShadow: true });
    bucketAdd(benchWoodMat, boxGeo,
      place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0));
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
      // ROUND 4 (Worker C): armrest bar at each seat end.
      bucketAdd(benchWoodMat, boxGeo, place(x, z, rotY, 1, s * 0.85, 0.78, 0, 0, 0.08, 0.08, 0.5));
    }
    addRotatedCollider(x, z, rotY, 0.95, 0.3); // seat + backrest footprint
  }
  addBench(-9, 30, Math.PI / 2);    // downtown — the sitting-NPC bench
  addBench(9, -30, -Math.PI / 2);   // downtown, other side
  addBench(-9, -60, Math.PI / 2);   // downtown, north end
  addBench(-20, 112, 0);            // beach boardwalk, faces the sea
  addBench(25, 112, 0);             // beach boardwalk, second bench
  addBench(-26, -138, Math.PI / 2); // village path (clear of the house
  //   row at gz -146: bench z -138.9..-137.1, house z ends -140)
  addBench(6.5, -160, Math.PI / 2); // village, by the NS path
  addBench(-133, -8.2, 0);          // bazaar, on the west verge — ROUND 13 (W22 F19): was IN the bazaar street
  addBench(110, -8, Math.PI / 2);   // mall forecourt

  /* ---------- Bus stop (EW avenue near Downtown) ---------- */
  // ROUND 14 (W11): the shelter is the real 3DAssets bus-shelter GLB
  // (assets/ets2/3dassets-34221.glb, glass made see-through by R14 W6)
  // at the same spot — open front facing +z (south, toward the avenue),
  // same as the old procedural shelter. The GLB carries its own seat
  // bar, so the procedural bench is dropped (it would double up). The
  // BUS STOP sign stays. Collider = GLB footprint (half 2.0 x 0.8).
  (function addBusStop() {
    placeFurniture(group, 'assets/ets2/3dassets-34221.glb', 20, 0, -9.5, 0);
    ctx.addSign('BUS STOP', '#00e5ff', 20, 3.1, -9.5, 0, 3.4, '');
    addCollider(20, -9.5, 2.0, 0.8); // whole GLB shelter
  })();

  /* ---------- Fruit carts (Bazaar, 2) ---------- */
  function addFruitCart(x, z, rotY) {
    bucketAdd(cartBodyMat, boxGeo, place(x, z, rotY, 1, 0, 0.7, 0, 0, 1.6, 0.9, 1),
      { castShadow: true });
    for (const [wx, wz] of [[-0.6, 0.45], [0.6, 0.45], [-0.6, -0.45], [0.6, -0.45]]) {
      bucketAdd(M.trunkMat, cartWheelGeo,
        place(x, z, rotY, 1, wx, 0.22, wz, 0, 1, 1, 1, 0, Math.PI / 2));
    }
    bucketAdd(M.poleMat, cartPoleGeo, place(x, z, rotY, 1, 0, 1.9, 0));
    bucketAdd(umbrellaMatA, cartUmbrellaGeo, place(x, z, rotY, 1, 0, 2.9, 0),
      { castShadow: true });
    for (let i = 0; i < 3; i++) {
      bucketAdd(cartFruitMats[i], boxGeo,
        place(x, z, rotY, 1, -0.45 + i * 0.45, 1.28, 0, 0, 0.4, 0.25, 0.4));
    }
    // ROUND 4 (Worker C): lower shelf under the counter + a second fruit
    // pile on top, so the cart reads as loaded, not a bare box.
    bucketAdd(cartBodyMat, boxGeo, place(x, z, rotY, 1, 0, 0.35, 0, 0, 1.4, 0.08, 0.8),
      { castShadow: true });
    bucketAdd(cartFruitMats[1], boxGeo,
      place(x, z, rotY, 1, 0.3, 1.5, 0.2, 0, 0.35, 0.2, 0.35));
    addRotatedCollider(x, z, rotY, 0.85, 0.55); // cart body + wheels
  }
  addFruitCart(-138, 20, 0.3);
  addFruitCart(-112, -20, -0.4);

  /* ---------- Signposts (mid-ground detail, no text to duplicate) ---------- */
  function addSignpost(x, z, rotY) {
    bucketAdd(M.poleMat, signPostGeo, place(x, z, rotY, 1, 0, 1.2, 0),
      { castShadow: true });
    bucketAdd(benchWoodMat, boxGeo, place(x, z, rotY, 1, 0, 2.3, 0, 0, 1.4, 0.5, 0.08));
  }
  addSignpost(-58, 108, 0.3);  // beach boardwalk west end
  addSignpost(6.5, -102, 0);   // village path entrance

  /* ---------- Street-name signs with READABLE faces (ROUND 4, Worker C)
     Bucketed sign planes (one shared material per name — 4 draw calls
     for 4 signs) on posts, clear of trees/roads/paths: MAIN ST + PARK AVE
     on the NS avenue sidewalks (z ±50 is between the 40/60 tree rows),
     OCEAN DR + MARKET ST on the EW avenue sidewalks (x ±70 is between
     the 60/80 tree rows). */
  const streetNameGeo = new THREE.PlaneGeometry(1.6, 0.6);
  function addStreetNameSign(x, z, rotY, text, color) {
    bucketAdd(M.poleMat, signPostGeo, place(x, z, rotY, 1, 0, 1.2, 0),
      { castShadow: true });
    // ROUND 8 FIX (mirrored signs): DoubleSide read backwards from the
    // back. FrontSide + a back-to-back twin (rotated 180 deg, 0.02 m
    // behind along the normal) reads correctly from both sides.
    const mat = new THREE.MeshBasicMaterial({
      map: ctx.tex.signTexture(text, color), transparent: true,
      side: THREE.FrontSide, toneMapped: false,
    });
    bucketAdd(mat, streetNameGeo, place(x, z, rotY, 1, 0, 2.35, 0));
    bucketAdd(mat, streetNameGeo, place(x, z, rotY + Math.PI, 1, 0, 2.35, 0.02));
    addCollider(x, z, 0.25, 0.25); // post
  }
  addStreetNameSign(-8.2, 50, 0, 'MAIN ST', '#ffffff');
  addStreetNameSign(8.2, -50, Math.PI, 'PARK AVE', '#ffffff');
  addStreetNameSign(70, 8.2, Math.PI, 'OCEAN DR', '#00e5ff');
  addStreetNameSign(-70, -8.2, 0, 'MARKET ST', '#ffd27a');

  /* ---------- Street lamps: 84 total, 4 REAL lights ----------
     NS avenue x = ±5.4, z -210..210 step 20 (44 lamps);
     EW avenue z = ±5.4, x -200..200 step 20, x ≠ 0 (40 lamps).
     (ROUND 3: extended with the ±215 edge.)
     The 4 real PointLights sit on the downtown street, alternating
     sides, z -50..50 — every other lamp is pole + head + light-pool
     disc only (84 real lights would kill FPS). */
  const realLights = new Set(['-5.4,-50', '5.4,-10', '-5.4,10', '5.4,50']);
  function addLamp(x, z, axis) {
    // ROUND 4 (Worker C): the pole now carries a horizontal ARM reaching
    // ~1 m toward the road, with the head at the arm's end — the light
    // hangs OVER the road, as on a real street, instead of on the pole.
    const dir = axis === 'ns' ? -Math.sign(x) : -Math.sign(z);
    const ax = axis === 'ns' ? x + dir * 0.5 : x;
    const az = axis === 'ns' ? z : z + dir * 0.5;
    const hx = axis === 'ns' ? x + dir * 0.95 : x;
    const hz = axis === 'ns' ? z : z + dir * 0.95;
    bucketAdd(M.lampPoleMat, M.lampPoleGeo, xform(x, 2.6, z), { castShadow: true });
    bucketAdd(M.lampPoleMat, boxGeo,
      xform(ax, 5.15, az, 0, axis === 'ns' ? 1.0 : 0.1, 0.1, axis === 'ns' ? 0.1 : 1.0),
      { castShadow: true });
    bucketAdd(M.lampHeadMat, M.lampHeadGeo, xform(hx, 5.15, hz));
    bucketAdd(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCollider(x, z, 0.3, 0.3); // lamp pole
    if (realLights.has(`${x},${z}`)) {
      const pl = new THREE.PointLight(0xffd9a0, 22, 30, 2);
      pl.position.set(hx, 5, hz);
      group.add(pl);
      ctx.lampLights.push(pl);
    }
  }
  for (let z = -210; z <= 210; z += 20) {
    // ROUND 9 (W): no lamps in the sea — z 170/190/210 stand in the
    // water (z 165..225). The bridge carries its own lamps instead
    // (city-roads.js), so the crossing stays lit.
    if (z >= 170 && z <= 210) continue;
    addLamp(-5.4, z, 'ns');
    addLamp(5.4, z, 'ns');
  }
  for (let x = -200; x <= 200; x += 20) {
    if (x === 0) continue; // centre junction — NS lamps cover it
    addLamp(x, -5.4, 'ew');
    addLamp(x, 5.4, 'ew');
  }

  // ROUND 2 (coordinator integration fix): expose skyWinMat so world.js
  // can sync the skyline windows with the day/night loop (dim at noon,
  // lit at night), like the other facade materials.
  // ROUND 13 (W10): wind sway — world.js PATCH SPEC calls update() every
  // frame and setAnimationEnabled() from setWorldAnimationEnabled (Low).
  return { waterTex, seaWaterMat, colliders, skyWinMat, update: updateNatureWind,
    setAnimationEnabled: setNatureSwayEnabled,
    wind: { time: windTime, amp: windAmp, enabled: () => swayEnabled } };
}
