/**
 * Grand City Chase — CITY BUILDINGS (Worker A)
 * =====================================================
 * ROUND 3 (29 Nov 2026, owner: "still CARTOON-like", "design MORE
 * CAREFULLY", shadows must be VISIBLE in day, mall ENTERABLE, HIGHEST
 * graphic-design quality the phone can hold at 30+ FPS):
 *  - MATERIALS (no new geometry, no new materials): windows-only
 *    emissive maps (walls stop glowing at night); per-pixel roughness
 *    + bump variation on every facade; envMapIntensity cut (0.45) so
 *    sunlit faces read bright vs shaded faces; weathered facades
 *    (mottling, sun-bleach, ground grime, rain streaks, brick vs
 *    stucco, varied window glow, attic top floor, panelled doors);
 *    glass less chrome (roughness 0.15, metalness 0.55, varied panes);
 *    plaster house walls, tiled roofs, panelled house doors, louvre
 *    shutters, mottled mall/beach/kiosk walls.
 *  - CAREFUL DESIGN (small geometry, OFFSET): protruding cornices
 *    (0 tris), string courses + stone plinths on street faces,
 *    paid for by removing duplicated roof AC boxes + plant vents.
 *  - ENTERABLE MALL: solid box -> hollow shell with a real 3 m door
 *    opening + open glass leaves, and a clothes-shop room inside
 *    (floor, walls, ceiling, rack + 4 garments, shelf, counter +
 *    till, glowing ceiling light). Colliders UNCHANGED (119) — the
 *    coordinator must split the mall collider at the doorway.
 *  - SHADOWS (city-shared.js): blob shadows much darker/denser so
 *    the player/bike/car cast a clearly visible contact shadow.
 *  - Street shops (4 kiosks) are ENTERABLE (round 5, Worker E):
 *    hollow shells like the mall — real 1.3 m door gap in the face
 *    wall, open glass leaf swung inward, counter + shelf + goods
 *    inside. The colliders are split wall pieces with the doorway
 *    open (unlike the mall, no world.js split is needed — the split
 *    colliders come straight out of buildBuildings()).
 * Every building in the city, hand-made, no copied assets.
 * Static geometry only, merged per material via ctx.bucketAdd.
 *
 *   export function buildBuildings(ctx) -> { colliders, counts,
 *     facadeBases, lightWarmShare }
 *
 * colliders: one AABB { minX, maxX, minZ, maxZ } per building
 * (towers, landmarks, bazaar buildings + stalls, beach cafes, the
 * mall box, village houses, safehouse, 4 street shops, plus the
 * gantry / gateway sign poles and the village well). Rotated
 * footprints (village houses, safehouse) return the AABB of the
 * ROTATED footprint (conservative). The coordinator wires these
 * into world.resolveCollision(); player radius 0.45, car 1.0,
 * bike 0.7.
 *
 * FIXES vs the world.js baseline (CITY-PLAN.md §1, §9, §10):
 *  - DARK TOWER: own lighter facade palette — darkest base
 *    #55555f, 6 of 10 bases light warm (cream/sand/brick), lit
 *    window ratio 0.80 so towers never average to black.
 * ROUND 2 (29 Nov 2026, owner playtest: "still looks CARTOON-LIKE"):
 *  - REAL FACADE TEXTURE (own painter, same 256x512 / 10 textures):
 *    bay pilasters + floor bands, 3 window patterns (standard /
 *    paired / narrow+shutters), framed windows with sills, drawn
 *    curtains + AC units, dark glass #1a2436 (blue-grey, never
 *    black) — dark-window share ~13% (was ~27%).
 *  - GROUND FLOOR MEETS THE STREET on EVERY downtown tower:
 *    glass shopfront + door + step plinth on the street face, plus
 *    a readable sign — signs are now BUCKETED shared-name planes
 *    (one material per shop name, merged) instead of one mesh +
 *    one texture per sign: 42 sign meshes -> 8 addSign + 18
 *    bucketed materials, far less texture memory.
 *  - ROOFLINES: gabled (true triangular prism), setback top box,
 *    rooftop plant room + vents — assigned per tower, never two
 *    neighbours alike; parapet kept on some. Same for bazaar /
 *    beach / kiosks (prism replaces parapet at 0 tri delta).
 *  - BALCONY railings read as rails+balusters (striped texture,
 *    0 extra tris); low towers get a Juliet balcony.
 *  - HOUSES: gabled roofs alternate with pyramids, gutters +
 *    downpipes, chimney pots, taller height spread, washing
 *    lines in 3 gardens. Village gateway moved off the ring
 *    road (z -104 -> -106).
 *  - TREE GAP: tower faces sit at |x| >= 10.2 (centre = 10.2+w/2),
 *    a clear 2 m pavement gap to the street trees at x = +/-8.2.
 *    Same 10.2 rule on the EW avenue faces.
 *  - SPAWN SIGHTLINE (0,-8) -> gantry z=-52 stays clear; no
 *    building on it, no front-row tower on the EW avenue (the
 *    baseline put towers at z=0 ON the EW road).
 *  - BAZAAR: no building on the side street (baseline column at
 *    x=-125 sat on it); stalls in rows on BOTH sides with a clear
 *    walking lane between them.
 *  - VILLAGE: houses aligned to the dirt paths, doors facing the
 *    path, NO house on a path (baseline row gz=-146 sat on the EW
 *    path); real houses — pitched roof with overhang + eave slab,
 *    lit windows front/back/sides with shutters + sills, framed
 *    door + step, porch with posts, chimney + cap, garden bush +
 *    low fences.
 *  - DENSITY (§9): built-up area extended along both avenues —
 *    downtown rows to z +/-80, EW frontage to x +/-76, bazaar to
 *    x -155, mall to x 158, village to z -186, beach cafes at
 *    z=100 — so driving forward there is always city ahead.
 *  - DETAIL (§10): balconies + AC boxes + roof tanks on MORE
 *    towers, ground-floor awnings + readable signs on every
 *    street-facing tower, cafe tables, mall planters, gateway
 *    poles under the overhead district signs (no more floating
 *    signs).
 *
 * Own materials are defined ONLY for things no other worker uses
 * (facades, caps, AC/balcony, awnings, stall goods, house door/
 * chimney/porch/shutter/step/fence, beach, mall, shop kiosk/glass/
 * awning). Shared ctx.mats are used everywhere else. Never one
 * material per object.
 *
 * ROUND 4 (worker B, real photo textures): facades / mall walls /
 * mall floor keep their exact painted output as the first-load
 * fallback and repaint with CC0 photos from Poly Haven (local files
 * under assets/textures/) when each photo arrives — see
 * enhanceCanvasTexture in modules/city-shared.js.
 */

// Photo enhancement (ROUND 4) — the shared loader + repaint helper
// and the per-base facade photo map. Plain `new Image()` loading
// (not THREE.TextureLoader) so the headless harness stub keeps working.
import { enhanceCanvasTexture, facadePhotoForBase, brickFacadeTexture, glassFacadeTexture, concreteFacadeTexture, brickFacadePBR } from './city-shared.js';
import { placeFurniture, getCachedFurnitureGLB } from './city-furniture.js'; // ROUND 13 (W32): real shop GLBs
import { toFloatGeometry } from './city-glb-bake.js'; // ROUND 33 (W02): de-quantize before bucket-merge (see addBuildingGLB)
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'; // ROUND 33 (W02): index non-indexed GLB geometry

export function buildBuildings(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, place, boxGeo } = ctx;
  const group = ctx.group;
  const M = ctx.mats;
  const tex = ctx.tex;

  const counts = {
    downtownFront: 0, downtownSecond: 0, landmarks: 0, ewFrontage: 0,
    bazaarBuildings: 0, stalls: 0, beachCafes: 0, mall: 0,
    villageHouses: 0, safehouse: 0, streetShops: 0, signs: 0,
    colliders: 0, villageVillaPlacements: [],
  };
  const colliders = [];
  function addCollider(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
    counts.colliders = colliders.length;
  }
  // ROUND 12 (W14 — ANIMATION EVERYWHERE): chimney smoke.
  // Village houses have chimneys + a pot on every third house; the
  // smoke is ONE InstancedMesh (3 puffs per pot chimney), 1 draw call.
  // Chimney tops are recorded in addHouse() below; the mesh is built
  // after all houses (just before the return) and animated in update().
  const chimneyTops = []; // {x, y, z} — pot-chimney tops (smoke starts)
  let smokeMesh = null;
  let smokeEnabled = true;
  const PUFFS_PER_CHIMNEY = 3;
  const _smokeDummy = new T.Object3D();
  function update(dt, elapsed) {
    if (!smokeMesh) return;
    smokeMesh.visible = smokeEnabled;
    if (!smokeEnabled) return;
    const t = elapsed || 0;
    let i = 0;
    for (const c of chimneyTops) {
      for (let p = 0; p < PUFFS_PER_CHIMNEY; p++) {
        const ph = (t * 0.25 + p / PUFFS_PER_CHIMNEY + c.x * 0.013 + c.z * 0.017) % 1;
        const grow = 0.25 + ph * 0.9;
        const fade = ph > 0.85 ? Math.max(0.001, (1 - ph) / 0.15) : 1; // dissipate
        _smokeDummy.position.set(
          c.x + Math.sin(t * 0.9 + p * 2.1) * 0.25 * ph,
          c.y + ph * 3.2,
          c.z + Math.cos(t * 0.7 + p * 1.3) * 0.2 * ph);
        const s = grow * fade;
        _smokeDummy.scale.set(s, s, s);
        _smokeDummy.rotation.set(0, 0, 0);
        _smokeDummy.updateMatrix();
        smokeMesh.setMatrixAt(i, _smokeDummy.matrix);
        i++;
      }
    }
    smokeMesh.instanceMatrix.needsUpdate = true;
  }
  function setAnimationEnabled(on) {
    smokeEnabled = !!on;
    if (smokeMesh) smokeMesh.visible = smokeEnabled;
  }

  // AABB of a w x d rectangle centred (cx, cz) rotated by ry.
  function rotAABB(cx, cz, w, d, ry) {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const hx = (c * w + s * d) / 2, hz = (s * w + c * d) / 2;
    addCollider(cx - hx, cx + hx, cz - hz, cz + hz);
  }

  // ---- ROUND 33 (W02 — real Vinish buildings) ----
  // Measured bboxes (7 Dec 2026, from the GLB POSITION accessors):
  // file -> [footprintX, footprintZ, height, centreX, centreZ].
  // All are grounded (minY = 0); several sit off-centre in X/Z, so the
  // centre offset is baked into the geometry before the bucket merge.
  // NOT wired (no honest target): shopping-mall / market-hall / police
  // station / street shops — all ENTERABLE hollow shells; the Vinish
  // GLBs are solid shells, so swapping them would brick the interiors
  // (same reason the mall keeps its procedural shell — W02 §3). The
  // school + clinic have no building in the game at all (W02's premise
  // was wrong — the new districts are airport/university/port/stadium/
  // industrial, with no school/clinic shell to replace).
  const R33_BUILDINGS = {
    'assets/r33/vinish-houses-stone-cottage.glb': [8.8, 6.78, 7.34, 0, 0.29],
    'assets/r33/vinish-houses-modern-house.glb': [12.8, 11.0, 6.97, -0.1, 1.45],
    'assets/r33/vinish-houses-bungalow.glb': [16.39, 12.2, 6.64, 0, 0.9],
    'assets/r33/vinish-houses-family-house.glb': [14.2, 10.99, 10.14, 1.95, 0.95],
    'assets/r33/vinish-houses-townhouses.glb': [15.14, 12.22, 11.94, 0, 1.04],
    'assets/r33/vinish-suburban-ranch-house.glb': [17.8, 15.2, 5.94, 0, 2.65],
    'assets/r33/vinish-suburban-colonial-house.glb': [16.95, 15.35, 10.02, -1.73, 3.33],
    'assets/r33/vinish-houses-mediterranean-villa-dec.glb': [19.23, 10.64, 10.13, 2.98, 0.18],
    'assets/r33/vinish-lowpolycity-apartment-block.glb': [18.6, 12.9, 21.4, 0, 0], // R33 fix: cz was 0.65 (raw-geometry centre); Box3 world centre is 0
    'assets/r33/vinish-citykit-apartment-block-01.glb': [14.72, 13.61, 23.18, 0, 0.45],
    'assets/r33/vinish-citykit-apartment-block-02.glb': [11.22, 12.61, 19.98, 0, 0.45],
    'assets/r33/vinish-lowpolycity-corner-shop.glb': [9.4, 9.75, 6.0, 0, 0], // R33 fix: cz was 0.68 (raw-geometry centre); Box3 world centre is 0
    'assets/r33/vinish-colorful-corner-cafe.glb': [14.5, 14.5, 9.88, 2.25, 2.25],
    'assets/r33/vinish-colorful-pastel-townhouses-dec.glb': [20.94, 15.67, 13.39, 0, 2.27],
    'assets/r33/vinish-colorful-balcony-apartments-dec.glb': [24.0, 17.87, 17.95, 0, 2.57],
    // ROUND 33 (W33 — Sketchfab, downloaded 7 Dec 2026, CC BY 4.0):
    // "Free Building" by 3DHorse — tall modern blue-glass hotel tower.
    // Raw units are ~0.1 m (1100 raw = 110 m at scale 0.1); placed at
    // scale 0.05 -> 18.5 x 55 x 23.2 m, the tallest building in the
    // city. Centre offset is the Box3 world centre (geometry sits far
    // from its own origin). 26,687 tris, 0 textures, 806 KB.
    'assets/r33/sketchfab-hotel-tower.glb': [370.03, 463.54, 1100.4, -4364.54, 2605.78],
    // "Modern House Villa | Game Ready" by bralunit — 2-storey brick
    // villa with black hip roof + garage/carport. Raw units are metres.
    // Textures downscaled PNG -> JPEG q82 (8.7 MB -> 1.45 MB, same
    // 1024 px, all materials OPAQUE). 2,342 tris.
    'assets/r33/sketchfab-modern-villa-1k.glb': [20.1, 15.43, 9.41, 2.5, -7.16],
  };
  // Bucket-merge ONE cached Vinish building into the world (same
  // pattern as city-nature.js addStreetTreeGLB: clone each mesh's
  // geometry, apply the GLB's own node transforms, bucketAdd with the
  // GLB's own material under the placement matrix). GLTFLoader splits
  // a multi-material mesh into one mesh per material, so each
  // traversed mesh carries a single material. Returns the SCALED
  // footprint { w, d, h } or null when the GLB is not cached (yet) —
  // the caller falls back to the procedural shell. Never throws.
  // NOTE on vertex colours: toFloatGeometry returns Float32 Vinish
  // geometry unchanged (colour attribute intact), so the vertex-colour
  // models (low-poly apartment, corner shop) keep their paint.
  function addBuildingGLB(file, x, z, rotY, scale) {
    const spec = R33_BUILDINGS[file];
    const scene = (ctx.cachedGLBs && ctx.cachedGLBs[file]) || getCachedFurnitureGLB(file);
    if (!spec || !scene) return null;
    try {
      scene.updateMatrixWorld(true);
      const m = place(x, z, rotY, scale, 0, 0, 0);
      const cx = spec[3], cz = spec[4];
      const recenter = (cx || cz) ? new T.Matrix4().makeTranslation(-cx, 0, -cz) : null;
      let used = false;
      scene.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        let g = toFloatGeometry(T, o.geometry.clone());
        g.applyMatrix4(o.matrixWorld); // the GLB's own node transforms
        if (recenter) g.applyMatrix4(recenter);
        if (!g.index) g = mergeVertices(g);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) {
          const n = g.attributes.position.count;
          g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
        }
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!mat) return;
        bucketAdd(mat, g, m, { castShadow: true, receiveShadow: true });
        used = true;
      });
      if (!used) return null;
      r33GlbCount++; // ROUND 33 (W02): headless proof the GLB path was taken
      return { w: spec[0] * scale, d: spec[1] * scale, h: spec[2] * scale };
    } catch (e) { return null; }
  }
  // Rotation tables (deterministic per plot, so the same house/tower is
  // the same model every load — no reshuffle between sessions).
  const R33_HOUSE_FILES = [
    'assets/r33/vinish-houses-stone-cottage.glb',
    'assets/r33/vinish-houses-modern-house.glb',
    'assets/r33/vinish-houses-bungalow.glb',
    'assets/r33/vinish-houses-family-house.glb',
    'assets/r33/vinish-houses-townhouses.glb',
    'assets/r33/vinish-suburban-ranch-house.glb',
    'assets/r33/vinish-suburban-colonial-house.glb',
    'assets/r33/vinish-houses-mediterranean-villa-dec.glb',
    'assets/r33/sketchfab-modern-villa-1k.glb', // ROUND 33 (W33 — Sketchfab): modern brick villa, joins the village rotation
  ];
  const R33_TOWER_FILES = [
    'assets/r33/vinish-lowpolycity-apartment-block.glb',
    'assets/r33/vinish-citykit-apartment-block-01.glb',
    'assets/r33/vinish-citykit-apartment-block-02.glb',
  ];
  const R33_SHOP_FILES = [
    'assets/r33/vinish-lowpolycity-corner-shop.glb',
    'assets/r33/vinish-colorful-pastel-townhouses-dec.glb',
    'assets/r33/vinish-colorful-balcony-apartments-dec.glb',
  ];
  let _r33HouseIdx = 0;
  let r33GlbCount = 0; // ROUND 33 (W02): successful GLB placements this build
  // Sign on a GLB building's street face (same bucketSign as the
  // procedural towers — the shop identity stays). face: '-x' | '+x' |
  // '-z' | '+z'; fx/fz = face-centre coords on the SCALED footprint.
  function glbSign(text, color, fx, fz, face, y) {
    const rotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2
      : face === '-z' ? Math.PI : 0;
    bucketSign(text, color, fx, y, fz, rotY, 3.4, '');
  }
  function mySign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    counts.signs++;
  }
  // Bucketed shop sign (round 2): one SHARED material per shop name
  // (signTexture cached by text+colour+sub), merged by bucketAdd —
  // so 30 towers sharing 8 names cost 8 merged meshes + 8 textures,
  // not 30 meshes + 30 textures. Same look as addSign (MeshBasic,
  // transparent, DoubleSide, toneMapped false). Only for REPEATING
  // names; unique gateway / landmark / mall signs stay on addSign.
  // ROUND 9: shop signs are LIGHTBOX style (real shop signage: white
  // plate, dark bold letters, coloured trim) via tex.signTexture's
  // 4th arg, and every one sits on a dark fascia BACKING BOARD
  // (capMat box, 0.04 m behind the sign's back twin, 0.03 m proud of
  // the wall) so the sign reads mounted, not floating. The board is
  // bucketed into the existing capMat mesh — 0 new meshes, 12 tris.
  const signMats = new Map();
  const signPlaneGeos = new Map();
  function bucketSign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    const key = `${text}|${color}|${subText}|lightbox`;
    let m = signMats.get(key);
    if (!m) {
      // ROUND 8 FIX (mirrored signs): DoubleSide read backwards from
      // the back. FrontSide + a back-to-back twin (0.02 m behind,
      // rotated 180 deg) reads correctly from both sides.
      m = new T.MeshBasicMaterial({
        map: tex.signTexture(text, color, subText, 'lightbox'),
        transparent: true, side: T.FrontSide, toneMapped: false,
      });
      signMats.set(key, m);
    }
    let pg = signPlaneGeos.get(w);
    if (!pg) {
      pg = new T.PlaneGeometry(w, (w * 96) / 256);
      signPlaneGeos.set(w, pg);
    }
    bucketAdd(m, pg, xform(x, y, z, rotY));
    bucketAdd(m, pg, xform(x - Math.sin(rotY) * 0.02, y, z - Math.cos(rotY) * 0.02, rotY + Math.PI));
    // Fascia backing board behind the sign (see above).
    const bh = (w * 96) / 256 + 0.35;
    bucketAdd(capMat, boxGeo,
      xform(x - Math.sin(rotY) * 0.08, y, z - Math.cos(rotY) * 0.08, rotY,
        w + 0.35, bh, 0.08));
    counts.signs++;
  }

  /* ---------- Own materials (buildings only) ---------- */
  // Facade palette, lightest -> darkest. Darkest base #55555f (the
  // §9 limit is "no darker than ~#4a4a58" — this is lighter than
  // that); 6 of 10 are light warm (cream / sand / brick) so at
  // least half the towers read light warm in daylight.
  const FACADE_BASES = [
    '#efe3c8', '#e2cda2', '#d6b98a', '#dec39c', '#c08a68', '#b0704f',
    '#8b95a4', '#76828f', '#5f6a76', '#55555f',
  ];
  const LIGHT_WARM = 6; // first 6 bases are light warm
  // Own facade painter (round 2): a real building face, not a flat
  // coloured box. Same 256x512 size and 10 textures as round 1, so
  // texture memory is unchanged. Bays (pilasters) + floor bands
  // break the wall into storeys; 3 window patterns (variant 0
  // standard, 1 paired, 2 narrow with shutters) vary per material;
  // every window has a frame + sill; lit windows are warm with a
  // mullion cross, some curtained, some with a drawn AC unit; dark
  // windows are blue-grey glass #1a2436 with a sky glint — never
  // black. Ground floor has a fascia band + glass shopfront + door,
  // so the street face reads as shops even from a distance.
  // litRatio 0.80 -> dark-window share ~12% (was ~26%).
  // ROUND 3 (de-cartoon + careful design): the wall is weathered, not
  // flat — large tonal mottling, sun-bleach at the top, ground grime
  // at the base, per-storey tint, rain streaks under every sill;
  // brick bases get per-brick tint jitter, stucco bases stay smooth;
  // windows vary (bright warm / muted curtain / pale daylight /
  // cool sky-glass / blinds) and the top floor gets shorter attic
  // windows; the door is panelled with a fanlight; the shopfront
  // shows shelf hints. A windows-only emissive companion
  // (128x256, black except lit windows) is attached as
  // `tex.userData.emissiveMap`, so at night only windows glow.
  function realFacadeTexture(base, litRatio, variant) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    let g = c.getContext('2d');
    const bg = g; // base-wall context — g is retargeted to the details canvas below
    const e = document.createElement('canvas');
    e.width = 128; e.height = 256;
    const eg = e.getContext('2d');
    eg.fillStyle = '#000000'; eg.fillRect(0, 0, 128, 256);
    const isBrick = base === '#c08a68' || base === '#b0704f';
    g.fillStyle = base; g.fillRect(0, 0, 256, 512);
    // Muted base: a touch of grey so no facade is poster-flat.
    g.fillStyle = 'rgba(128,128,128,0.10)'; g.fillRect(0, 0, 256, 512);
    // Large-scale tonal mottling (weathered patches).
    for (let i = 0; i < 26; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 448, 22 + Math.random() * 42, 14 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Vertical gradient: sun-bleached top, dirtier base.
    const vgrad = g.createLinearGradient(0, 0, 0, 512);
    vgrad.addColorStop(0, 'rgba(255,255,255,0.07)');
    vgrad.addColorStop(0.55, 'rgba(0,0,0,0)');
    vgrad.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = vgrad; g.fillRect(0, 0, 256, 512);
    // Faint brick / concrete courses + speckle.
    g.fillStyle = isBrick ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0.07)';
    for (let y = 12; y < 448; y += 18) g.fillRect(0, y, 256, 1);
    if (isBrick) {
      // Per-brick tint jitter: each brick its own slightly different tone.
      for (let y = 12; y < 448; y += 18) {
        for (let x = 0; x < 256; x += 32) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
          g.fillRect(x + (y % 36 ? 16 : 0), y, 30, 16);
        }
      }
    }
    for (let i = 0; i < 420; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.09)';
      g.fillRect(Math.random() * 256, Math.random() * 448, 2, 2);
    }
    // Bay pilasters (vertical strips) + floor bands (storey lines).
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let x = 0; x < 256; x += 43) g.fillRect(x, 0, 5, 448);
    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let x = 43; x < 256; x += 43) g.fillRect(x - 2, 0, 2, 448);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 16; y < 448; y += 33) g.fillRect(0, y + 24, 256, 2);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 16; y < 448; y += 33) g.fillRect(0, y + 26, 256, 1);
    // Per-storey tint jitter.
    for (let y = 16; y < 448; y += 33) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      g.fillRect(0, y, 256, 33);
    }
    // ROUND 4 (photo textures): from here on (parapet, windows, ground
    // floor) everything paints onto a transparent DETAILS canvas, not
    // the wall canvas — so the wall can later be repainted with a photo
    // while the windows / door / shopfront (and the emissive map they
    // align with) stay pixel-identical. Composited onto the wall below.
    const d = document.createElement('canvas');
    d.width = 256; d.height = 512;
    g = d.getContext('2d');
    // Roof parapet (top band, darker) + cap highlight.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, 256, 10);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(0, 10, 256, 2);
    // Windows: 13 rows; columns depend on the variant.
    const rows = 13;
    const LIT = ['#ffd27a', '#ffca66', '#ffe9a8', '#e8b96a', '#d9a75e', '#f5cf7d'];
    for (let r = 0; r < rows; r++) {
      const y = 16 + r * 33;
      const wins = [];
      if (variant === 1) { // paired windows
        for (let p = 0; p < 3; p++) {
          wins.push([10 + p * 82, 13, 22], [27 + p * 82, 13, 22]);
        }
      } else if (variant === 2) { // narrow tall windows
        for (let col = 0; col < 6; col++) wins.push([12 + col * 41, 18, 26]);
      } else { // standard
        for (let col = 0; col < 5; col++) wins.push([10 + col * 48, 30, 22]);
      }
      for (const [x, ww, hh0] of wins) {
        // Top floor: shorter attic windows, like a real top storey.
        const hh = r === rows - 1 ? Math.round(hh0 * 0.75) : hh0;
        // ROUND 10 (W6): ~5% of windows are blank wall — same
        // grid-break as the shared painters.
        if (Math.random() < 0.05) continue;
        const roll = Math.random();
        // Frame + sill (every window, so the wall reads built).
        g.fillStyle = 'rgba(0,0,0,0.50)';
        g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
        g.fillStyle = 'rgba(255,255,255,0.20)';
        g.fillRect(x - 3, y + hh + 3, ww + 6, 3);
        let glow = null;
        if (roll < litRatio) {
          const shade = LIT[Math.floor(Math.random() * LIT.length)];
          g.fillStyle = shade;
          glow = shade;
        } else if (roll < litRatio + 0.03) {
          g.fillStyle = Math.random() < 0.5 ? '#00b8c9' : '#d12a7d'; // muted neon, rare
        } else if (roll < litRatio + 0.10) {
          g.fillStyle = ['#7fa8c8', '#a8c4d8', '#8fb0c8'][Math.floor(Math.random() * 3)];
          g.fillRect(x, y, ww, hh);
          g.fillStyle = 'rgba(255,255,255,0.30)';
          g.fillRect(x, y, ww, 4);
          g.fillStyle = 'rgba(0,0,0,0.10)';
          g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
          continue;
        } else {
          g.fillStyle = '#1a2436'; // dark glass, blue-grey — never black
          g.fillRect(x, y, ww, hh);
          g.fillStyle = 'rgba(180,210,255,0.28)';
          g.fillRect(x, y, ww, 5); // sky glint on the glass
          g.fillStyle = 'rgba(0,0,0,0.10)';
          g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
          continue;
        }
        g.fillRect(x, y, ww, hh);
        // Mullion cross on lit windows.
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + ww / 2 - 1, y, 2, hh);
        g.fillRect(x, y + hh / 2 - 1, ww, 2);
        const dress = Math.random();
        if (dress < 0.25) { // curtain, top half lighter
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(x, y, ww, hh * 0.4);
        } else if (dress < 0.42) { // blinds, horizontal slats
          g.fillStyle = 'rgba(0,0,0,0.25)';
          for (let by = y + 3; by < y + hh - 2; by += 4) g.fillRect(x, by, ww, 1);
        } else if (Math.random() < 0.12) { // AC unit under the window
          g.fillStyle = '#8a8f96';
          g.fillRect(x + 2, y + hh + 6, 9, 6);
        }
        // Shutters (variant 2, and some standard windows).
        if (variant === 2 || Math.random() < 0.18) {
          g.fillStyle = '#33503a';
          g.fillRect(x - 9, y, 6, hh);
          g.fillRect(x + ww + 3, y, 6, hh);
        }
        // Rain/dirt streak under the sill.
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(x + 2, y + hh + 5, 3, 12 + Math.random() * 10);
        if (glow) {
          eg.fillStyle = glow;
          eg.fillRect(x / 2, y / 2, ww / 2, hh / 2);
        }
      }
    }
    // Ground grime band at the very base.
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(0, 496, 256, 16);
    // Ground floor: fascia band + shopfront glass + framed door.
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(0, 448, 256, 18);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, 466, 256, 2);
    for (const sx of [12, 156]) {
      g.fillStyle = '#0e2233';
      g.fillRect(sx, 474, 88, 34);
      g.fillStyle = 'rgba(140,220,255,0.28)';
      g.fillRect(sx, 474, 88, 9);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(sx + 8, 486, 18, 16); // shelf hint
      g.fillRect(sx + 62, 486, 18, 16);
      g.strokeStyle = 'rgba(255,255,255,0.30)';
      g.lineWidth = 2;
      g.strokeRect(sx, 474, 88, 34);
    }
    // Panelled door with fanlight.
    g.fillStyle = '#3a2418';
    g.fillRect(108, 472, 40, 36);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(112, 478, 32, 12);
    g.fillRect(112, 492, 32, 12);
    g.fillStyle = 'rgba(255,220,150,0.35)';
    g.fillRect(112, 474, 32, 3); // fanlight
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.strokeRect(108, 472, 40, 36);
    g.fillStyle = '#ffd27a';
    g.fillRect(142, 496, 4, 4); // handle
    bg.drawImage(d, 0, 0); // composite the details onto the wall
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8; // High tier: sharp facades at glancing angles
    const et = new T.CanvasTexture(e);
    et.colorSpace = T.SRGBColorSpace;
    t.userData.emissiveMap = et;
    // ROUND 9 PBR: brick bases carry the brick_4 normal + roughness
    // companions (same photo, same crop — aligned with the diffuse).
    if (isBrick) {
      const pbr = brickFacadePBR();
      t.userData.normalMap = pbr.normalMap;
      t.userData.roughnessMap = pbr.roughnessMap;
    }
    // ROUND 4: when the photo loads, repaint ONLY the wall canvas with
    // the photo (tinted toward this base) and re-composite the details.
    // The windows-only emissive map from pass 1 stays valid.
    const photo = facadePhotoForBase(base);
    enhanceCanvasTexture(t, c, photo.file, (gg) => gg.drawImage(d, 0, 0), base, photo.tintAlpha);
    return t;
  }
  // ROUND 3 shared variation textures (one small texture each, reused
  // by every material below — no new materials, no new draw calls):
  // - roughTex: per-pixel roughness noise (walls are patchily rough).
  // - mottleTex: near-white mottling, as a map it keeps the material
  //   colour but stops it being a flat fill.
  // - doorTex: panelled house door (panels + fanlight + handle).
  // - louvreTex: shutter slats.
  const roughTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.ellipse(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 22, 6 + Math.random() * 14, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 600; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.20)';
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping;
    return t;
  })();
  const mottleTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(120,100,70,0.10)';
      g.beginPath();
      g.ellipse(Math.random() * 128, Math.random() * 128, 10 + Math.random() * 22, 8 + Math.random() * 16, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const doorTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#4a2c18'; g.fillRect(0, 0, 64, 128);
    g.fillStyle = 'rgba(255,220,150,0.30)'; g.fillRect(6, 6, 52, 10); // fanlight
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(10, 24, 44, 36); g.fillRect(10, 68, 44, 36); // panels
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(12, 26, 40, 4); g.fillRect(12, 70, 40, 4);
    g.fillStyle = '#ffd27a'; g.fillRect(52, 66, 5, 5); // handle
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  const louvreTex = (() => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#2c4a2c'; g.fillRect(0, 0, 32, 64);
    for (let y = 2; y < 64; y += 6) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, 32, 2);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, y + 2, 32, 1);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  })();
  // ROUND 9 (real-world facades): one painter per facade STYLE, same
  // 10 materials / 10 textures as before — no new materials, no new
  // meshes. Cream/sand bases keep the plaster painter (realFacade-
  // Texture); the two brick bases get running-bond brick with stone
  // lintels; the two lightest greys get a glass curtain wall; the two
  // darkest greys get precast concrete with ribbon windows. Every
  // painter returns a windows-only emissive companion, so the night
  // behaviour (dayNightFacadeMats in world.js) is unchanged.
  const facadeMats = FACADE_BASES.map((base, i) => {
    let t;
    // ROUND 11 (W5 — tower variety): the lit-window ratio varies per
    // facade style (0.55..0.91) instead of a flat 0.80 for every tower,
    // so no two neighbouring towers light up the same way at night.
    // Zero cost — the same 10 materials / 10 textures, just painted
    // with different lit ratios.
    const lit = 0.55 + (i % 4) * 0.12;
    if (base === '#c08a68' || base === '#b0704f') t = brickFacadeTexture(base, lit);
    else if (base === '#8b95a4' || base === '#76828f') t = glassFacadeTexture(base, lit);
    else if (base === '#5f6a76' || base === '#55555f') t = concreteFacadeTexture(base, lit);
    else t = realFacadeTexture(base, lit, i % 3);
    return new T.MeshStandardMaterial({
      map: t, emissiveMap: t.userData.emissiveMap || t, emissive: 0xffffff,
      emissiveIntensity: 0.85, roughness: 1.0,
      // ROUND 9 PBR: brick painters carry the brick_4 normal + roughness
      // companions in userData; other painters keep the generic rough map.
      roughnessMap: t.userData.roughnessMap || roughTex,
      normalMap: t.userData.normalMap || null,
      bumpMap: t, bumpScale: 0.02, envMapIntensity: 0.45, metalness: 0,
    });
  });
  let facadeIdx = 0;
  function nextFacade() {
    // Step 3 mod 10 cycles evenly through all 10 bases (gcd 3,10 = 1),
    // so over the whole city 60% of towers are light warm.
    const m = facadeMats[(facadeIdx * 3) % facadeMats.length];
    facadeIdx++;
    return m;
  }

  const capMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.9, roughnessMap: roughTex, envMapIntensity: 0.3 });
  const acMat = new T.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.8, roughnessMap: roughTex });
  const balcMat = new T.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.9, roughnessMap: roughTex });
  const awningPinkMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ff2d95', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });
  const awningGoldMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ffd27a', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });
  const stallCounterMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  const stallGoodsMats = [0xff5b6e, 0x7dff5e, 0xffa94d, 0x00e5ff, 0xc77dff].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const houseDoorMat = new T.MeshStandardMaterial({ color: 0xffffff, map: doorTex, roughness: 0.85, roughnessMap: roughTex });
  const houseChimneyMat = new T.MeshStandardMaterial({ color: 0x7a4a3a, roughness: 0.95, roughnessMap: roughTex });
  const housePorchMat = new T.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.9, roughnessMap: roughTex });
  const houseShutterMat = new T.MeshStandardMaterial({ color: 0xffffff, map: louvreTex, roughness: 0.9, roughnessMap: roughTex });
  const houseStepMat = new T.MeshStandardMaterial({ color: 0x77777f, roughness: 0.95, roughnessMap: roughTex });
  const fenceMat = new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9, roughnessMap: roughTex });
  const beachMat = new T.MeshStandardMaterial({ color: 0xe8ddc8, roughness: 0.9, map: mottleTex, bumpMap: mottleTex, bumpScale: 0.01, roughnessMap: roughTex, envMapIntensity: 0.4 });
  // ROUND 3: the mall box was a flat dark slab — mottled panels, less
  // chrome (metalness 0.4 -> 0.25), softer reflections.
  // ROUND 4 (photo textures): local seeded RNG for the NEW painters
  // below, so they do not shift the global Math.random sequence the
  // harness seeds for the build.
  function seededRnd(seed) {
    let s = seed;
    return () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // ROUND 4: the mall's big walls get a real concrete photo (washed
  // toward white so the slate-blue mallMat colour still rules); the
  // shared mottleTex stays for the beach cafes + kiosks.
  const mallWallTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const rnd = seededRnd(0x5f3a29c1);
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 24; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(120,100,70,0.10)';
      g.beginPath();
      g.ellipse(rnd() * 128, rnd() * 128, 10 + rnd() * 22, 8 + rnd() * 16, rnd() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
      g.fillRect(rnd() * 128, rnd() * 128, 2, 2);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    enhanceCanvasTexture(t, c, 'concrete-wall-512.jpg', null, '#ffffff', 0.5);
    return t;
  })();
  // ROUND 4: the mall floor (and the clothes-shop room floor) get real
  // marble tiles. Painted fallback: large light tiles on a grid.
  const mallFloorTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const rnd = seededRnd(0x2b7a41d9);
    g.fillStyle = '#c9c4b8'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
        g.fillRect(i * 128, j * 128, 128, 128);
      }
    }
    g.fillStyle = 'rgba(0,0,0,0.20)';
    for (let k = 0; k <= 512; k += 128) { g.fillRect(0, k, 512, 2); g.fillRect(k, 0, 2, 512); }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    enhanceCanvasTexture(t, c, 'marble-tiles-512.jpg', null);
    return t;
  })();
  const mallFloorMat = new T.MeshStandardMaterial({ map: mallFloorTex, roughness: 0.35, metalness: 0.05 });
  const mallMat = new T.MeshStandardMaterial({ color: 0x3a4058, roughness: 0.55, metalness: 0.25, map: mallWallTex, bumpMap: mallWallTex, bumpScale: 0.01, roughnessMap: roughTex, envMapIntensity: 0.7 });
  // ROUND 3 glass: less mirror-perfect chrome (roughness 0.08 -> 0.15,
  // metalness 0.85 -> 0.55) so glass reads as glass in daylight, not chrome.
  const mallGlassMat = new T.MeshStandardMaterial({
    map: tex.glassTexture(), roughness: 0.15, metalness: 0.55, envMapIntensity: 1.0,
  });
  // ROUND 11 (W5 — mall glass): the two big curtain-wall panes shared
  // ONE texture with the SAME UVs, so they read as the same pane twice.
  // The right pane reuses the same material/texture but with OFFSET +
  // SCALED UVs (a different crop of the random panes, 1.35x repeat) —
  // the two halves no longer mirror each other, with ZERO new meshes
  // or materials (the R9 buildings check bounds the mesh count).
  // The shared map needs RepeatWrapping for the offset UVs; the left
  // pane's 0..1 UVs are unaffected by it.
  mallGlassMat.map.wrapS = T.RepeatWrapping;
  mallGlassMat.map.wrapT = T.RepeatWrapping;
  const mallGlassRightGeo = new T.PlaneGeometry(23.5, 11);
  {
    const uv = mallGlassRightGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.35 + 0.31, uv.getY(i) * 1.1 + 0.17);
  }
  const mallDoorMat = new T.MeshStandardMaterial({ color: 0x0e2233, roughness: 0.05, metalness: 0.9 });
  const mallCanopyMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.7, roughnessMap: roughTex });
  const mallServiceMat = new T.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.8, roughnessMap: roughTex });
  const shopKioskMat = new T.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.85, map: mottleTex, roughnessMap: roughTex });
  const shopGlassMat = new T.MeshStandardMaterial({
    map: tex.glassTexture(), roughness: 0.15, metalness: 0.55, envMapIntensity: 1.0,
  });
  const shopAwningMat = new T.MeshStandardMaterial({
    map: tex.awningTexture('#ff2d95', '#ffffff'), roughness: 0.8, side: T.DoubleSide,
  });
  // Gutter + downpipe metal (houses, round 2).
  const gutterMat = new T.MeshStandardMaterial({ color: 0x3f4448, roughness: 0.7, metalness: 0.4, roughnessMap: roughTex });
  // Balcony railing: painted vertical bars + top rail, so the
  // railing reads as rails + balusters, not a solid slab (0 tris).
  const railMat = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#2e2e38'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#9aa0a8';
    for (let x = 4; x < 128; x += 12) g.fillRect(x, 10, 5, 54);
    g.fillStyle = '#c8ccd2'; g.fillRect(0, 0, 128, 8);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return new T.MeshStandardMaterial({ map: t, roughness: 0.8 });
  })();
  // True gabled-roof prism: a 3-sided cylinder, pre-rotated so its
  // axis lies along local Z and its triangular cross-section points
  // up (base y=-0.5, apex y=+1, base width 1.732). Scale x by
  // (shortAxis+0.8)/1.732, y by rise/1.5, z by longAxis+0.8, centre
  // y at wallTop + rise/3 -> base sits on the wall top, apex at
  // wallTop + rise. 12 tris — the same as the parapet slab it
  // replaces, so gabled roofs cost 0 extra tris. Ridge along the
  // longer axis: lry = PI/2 when the ridge runs along local X.
  const prismGeo = new T.CylinderGeometry(1, 1, 1, 3, 1);
  prismGeo.rotateX(-Math.PI / 2);

  /* ---------- Shared local geometries ---------- */
  const winGeo = new T.PlaneGeometry(0.9, 0.9);
  const doorGeo = new T.PlaneGeometry(1.1, 2);
  // ROUND 5 (Worker A — tris cut): the window FRAME boxes and SHUTTER
  // boxes are flat wall-mounted details — only their front face is ever
  // seen (backs are inside the wall, edges are 0.04–0.06 m). Planes at
  // the old box-FRONT height read identically from the street and cost
  // 2 tris instead of 12. Materials unchanged, so the frame/shutter
  // look (colour, louvre texture) is pixel-identical from the front.
  const framePlaneGeo = new T.PlaneGeometry(1.14, 1.14);
  const shutterPlaneGeo = new T.PlaneGeometry(0.28, 1.0);
  const bushGeo = new T.IcosahedronGeometry(0.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket (same as baseline).
  const postGeo = new T.CylinderGeometry(0.09, 0.09, 2.2, 5);
  const stallPostGeo = new T.CylinderGeometry(0.05, 0.05, 2.4, 5);
  const tankGeo = new T.CylinderGeometry(0.9, 0.9, 1.6, 8);
  const tableTopGeo = new T.CylinderGeometry(0.7, 0.7, 0.08, 10);
  const tablePostGeo = new T.CylinderGeometry(0.06, 0.06, 0.75, 5);
  const gantryPoleGeo = new T.CylinderGeometry(0.18, 0.18, 7.5, 8);
  const mallColGeo = new T.CylinderGeometry(0.25, 0.25, 5.2, 8);
  const wellCurbGeo = new T.CylinderGeometry(1.1, 1.1, 1.0, 8);
  const wellRoofGeo = new T.ConeGeometry(1.7, 1.0, 4);
  const shopFrontGeo = new T.PlaneGeometry(3, 1.8);
  const shopAwningGeo = new T.PlaneGeometry(2.8, 1.2);
  const potGeo = new T.CylinderGeometry(0.28, 0.28, 0.5, 5);
  // ROUND 13 (W11): one shared 1×1 plane for the distinct tower faces
  // (scaled per face in addBuilding — 2 tris per face, indexed, so it
  // merges into the facade buckets exactly like the old box did).
  const facePlaneGeo = new T.PlaneGeometry(1, 1);

  // Deterministic varied heights: neighbours never share a height.
  const SEQ = [0.92, 0.45, 0.78, 0.32, 1.0, 0.58, 0.85, 0.4, 0.95, 0.5, 0.8, 0.3];
  function variedHeight(i, min, max) {
    return min + SEQ[((i % SEQ.length) + SEQ.length) % SEQ.length] * (max - min);
  }
  // Height band by distance from the centre: tall in the middle,
  // lower further out so the city reads as continuing, not ending.
  function bandHeights(absPos, tall, mid, low) {
    return absPos <= 32 ? tall : absPos <= 64 ? mid : low;
  }
  // Roofline per tower, never two neighbours alike (cycles
  // parapet / setback / gable / plant). Gabled roofs suit low
  // towers only — a tall tower gets a plant room instead; a
  // plant room suits tall towers only — a low one gets a setback.
  function roofFor(i, h) {
    const r = ['parapet', 'setback', 'gable', 'plant'][((i % 4) + 4) % 4];
    if (r === 'gable' && h > 14) return 'plant';
    if (r === 'plant' && h < 14) return 'setback';
    return r;
  }
  // Gable-roof transform for a w x d footprint at wall-top height
  // `top` with `rise`: returns [ry, sx, sy, sz, cy] for prismGeo.
  function gableXform(w, d, top, rise) {
    if (w >= d) return [Math.PI / 2, (d + 0.6) / 1.732, rise / 1.5, w + 0.6, top + rise / 3];
    return [0, (w + 0.6) / 1.732, rise / 1.5, d + 0.6, top + rise / 3];
  }

  const shopSigns = [
    { t: 'MART', c: '#ff2d95' }, { t: 'CAFE', c: '#00e5ff' },
    { t: 'HOTEL', c: '#ffd27a' }, { t: '24 HRS', c: '#00e5ff' },
    { t: 'BAR', c: '#ff2d95' }, { t: 'SHOP', c: '#ffd27a' },
    { t: 'PIZZA', c: '#ff2d95' }, { t: 'CLUB', c: '#00e5ff' },
  ];
  let shopSignIdx = 0;
  function nextShopSign() { return shopSigns[shopSignIdx++ % shopSigns.length]; }

  /* ---------- Generic tower / shop building ----------
     face: '-x' | '+x' | '-z' | '+z' — the street face (sign +
     awning + balconies + AC boxes all go on it). */
  function addBuilding(x, z, w, h, d, mat, opts = {}) {
    const face = opts.face || (x > 0 ? '-x' : '+x');
    // ROUND 13 (W11): DISTINCT FACES — one material per face, not one
    // shared texture on the whole box. A real tower never shows the
    // identical facade on all four sides: the street face keeps the
    // assigned material (its painted shopfront + the 3D shopfront/door
    // sit on it), the other three faces get DIFFERENT materials from
    // the same 10 facadeMats (offsets +3/+5/+7 mod 10 — all distinct,
    // deterministic per building). The 4 faces are 1×1 planes scaled
    // per face (8 tris vs the box's 12); the top stays covered by the
    // parapet cap / gable prism in every roof mode, and the bottom is
    // underground. Zero new materials, zero new draw calls (the same
    // 10 buckets). Beach cafes pass beachMat (not a facadeMat) — all
    // their faces keep it, unchanged.
    const matIdx = facadeMats.indexOf(mat);
    const faceOrder = ['+x', '-x', '+z', '-z'];
    let faceK = 0;
    const matsByFace = faceOrder.map((f) => {
      if (matIdx < 0 || f === face) return mat;
      faceK++;
      return facadeMats[(matIdx + [3, 5, 7][faceK - 1]) % facadeMats.length];
    });
    bucketAdd(matsByFace[0], facePlaneGeo, xform(x + w / 2, h / 2, z, Math.PI / 2, d, h, 1),
      { castShadow: true, receiveShadow: true });
    bucketAdd(matsByFace[1], facePlaneGeo, xform(x - w / 2, h / 2, z, -Math.PI / 2, d, h, 1),
      { castShadow: true, receiveShadow: true });
    bucketAdd(matsByFace[2], facePlaneGeo, xform(x, h / 2, z + d / 2, 0, w, h, 1),
      { castShadow: true, receiveShadow: true });
    bucketAdd(matsByFace[3], facePlaneGeo, xform(x, h / 2, z - d / 2, Math.PI, w, h, 1),
      { castShadow: true, receiveShadow: true });
    // Roofline (round 2): gabled prism / setback top box / rooftop
    // plant room, or the plain parapet cap. A gable costs the same
    // 12 tris as the parapet slab it replaces.
    const roof = opts.roof || 'parapet';
    if (roof === 'gable') {
      const [gry, gsx, gsy, gsz, gcy] = gableXform(w, d, h, 1.8);
      bucketAdd(capMat, prismGeo, xform(x, gcy, z, gry, gsx, gsy, gsz),
        { castShadow: true });
    } else {
      // Parapet cap on EVERY non-gabled building (breaks the rocket silhouette).
      // ROUND 3: the cap protrudes further (a real cornice overhang, not a
      // flush lid) — 0 extra tris, just a wider slab.
      bucketAdd(capMat, boxGeo, xform(x, h + 0.25, z, 0, w + 1.0, 0.5, d + 1.0),
        { castShadow: true });
      if (roof === 'setback') {
        // Smaller top box, set back from the parapet — stepped skyline.
        bucketAdd(capMat, boxGeo, xform(x, h + 1.1, z, 0, w * 0.55, 1.2, d * 0.55),
          { castShadow: true });
      } else if (roof === 'plant') {
        // Rooftop plant room + vent box so tall towers read built.
        bucketAdd(acMat, boxGeo, xform(x - w / 4, h + 1, z, 0, 2.2, 1.4, 1.8),
          { castShadow: true });
      }
    }
    const fx = face === '-x' ? x - w / 2 : face === '+x' ? x + w / 2 : x;
    const fz = face === '-z' ? z - d / 2 : face === '+z' ? z + d / 2 : z;
    const alongX = face === '-x' || face === '+x';
    // ROUND 3 careful design (12 tris each, only on street faces):
    // - string course: a thin band across the face at the top of the
    //   ground floor, the floor division every real building has.
    // - plinth: a stone base band at the foot of the wall.
    if (opts.stringCourse || opts.plinth || opts.cornice) {
      const faceW = alongX ? d : w;
      if (opts.stringCourse) {
        bucketAdd(capMat, boxGeo,
          xform(fx + (face === '-x' ? -0.08 : face === '+x' ? 0.08 : 0), 3.55,
            fz + (face === '-z' ? -0.08 : face === '+z' ? 0.08 : 0), 0,
            alongX ? 0.3 : faceW * 0.9, 0.22, alongX ? faceW * 0.9 : 0.3),
          { castShadow: true });
      }
      if (opts.plinth) {
        bucketAdd(houseStepMat, boxGeo,
          xform(fx + (face === '-x' ? -0.1 : face === '+x' ? 0.1 : 0), 0.35,
            fz + (face === '-z' ? -0.1 : face === '+z' ? 0.1 : 0), 0,
            alongX ? 0.35 : faceW * 0.95, 0.7, alongX ? faceW * 0.95 : 0.35),
          { receiveShadow: true });
      }
      if (opts.cornice) {
        // ROUND 9: protruding cornice band just under the parapet cap,
        // so the street face reads as a finished building top, not a
        // box with a lid. One bucketed capMat box (12 tris, 0 meshes).
        bucketAdd(capMat, boxGeo,
          xform(fx + (face === '-x' ? -0.12 : face === '+x' ? 0.12 : 0), h - 0.4,
            fz + (face === '-z' ? -0.12 : face === '+z' ? 0.12 : 0), 0,
            alongX ? 0.35 : faceW * 0.95, 0.35, alongX ? faceW * 0.95 : 0.35),
          { castShadow: true });
      }
    }
    if (opts.canopy) {
      // ROUND 9: entrance canopy over the door (the door sits 1.6 m
      // along the face from the centre — see the shopfront block).
      // One bucketed mallCanopyMat box (12 tris, 0 meshes).
      const cx = alongX ? fx + (face === '-x' ? -0.55 : 0.55) : fx + 1.6;
      const cz = alongX ? fz + 1.6 : fz + (face === '-z' ? -0.55 : 0.55);
      bucketAdd(mallCanopyMat, boxGeo,
        xform(cx, 2.7, cz, 0,
          alongX ? 1.1 : 2.4, 0.15, alongX ? 2.4 : 1.1),
        { castShadow: true });
    }
    if (opts.awning) {
      // Sloping awning slab over the ground-floor shopfront.
      const awnMat = opts.awningMat || (Math.abs(x + z) % 2 < 1 ? awningPinkMat : awningGoldMat);
      const ax = alongX ? fx + (face === '-x' ? -0.7 : 0.7) : fx;
      const az = alongX ? fz : fz + (face === '-z' ? -0.7 : 0.7);
      bucketAdd(awnMat, boxGeo,
        xform(ax, 3.2, az, 0,
          alongX ? 1.4 : Math.min(w, d) * 0.7, 0.18,
          alongX ? Math.min(w, d) * 0.7 : 1.4,
          alongX ? 0 : (face === '-z' ? 0.22 : -0.22),
          alongX ? (face === '-x' ? 0.22 : -0.22) : 0),
        { castShadow: true });
    }
    if (opts.shopfront) {
      // Ground floor that meets the street (round 2): glass
      // shopfront + door + step plinth on the street face. 'full'
      // adds the plinth; 'light' is glass + door only (second row,
      // bazaar, beach — seen from further away).
      const outX = face === '-x' ? -0.06 : face === '+x' ? 0.06 : 0;
      const outZ = face === '-z' ? -0.06 : face === '+z' ? 0.06 : 0;
      const sRotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2
        : face === '-z' ? Math.PI : 0;
      const gx = alongX ? fx + outX : fx - 1.6;
      const gz = alongX ? fz - 1.6 : fz + outZ;
      const dx = alongX ? fx + outX : fx + 1.6;
      const dz = alongX ? fz + 1.6 : fz + outZ;
      bucketAdd(shopGlassMat, shopFrontGeo, xform(gx, 1.4, gz, sRotY));
      bucketAdd(mallDoorMat, doorGeo, xform(dx, 1.0, dz, sRotY));
      if (opts.shopfront === 'full') {
        bucketAdd(houseStepMat, boxGeo,
          xform(fx + (face === '-x' ? -0.2 : face === '+x' ? 0.2 : 0), 0.12,
            fz + (face === '-z' ? -0.2 : face === '+z' ? 0.2 : 0), 0,
            alongX ? 0.5 : Math.min(w, d) * 0.7, 0.25,
            alongX ? Math.min(w, d) * 0.7 : 0.5),
          { receiveShadow: true });
      }
    }
    if (opts.sign) {
      const sx = face === '-x' ? fx - 0.15 : face === '+x' ? fx + 0.15 : x;
      const sz = face === '-z' ? fz - 0.15 : face === '+z' ? fz + 0.15 : z;
      const rotY = face === '-x' ? -Math.PI / 2 : face === '+x' ? Math.PI / 2
        : face === '-z' ? Math.PI : 0;
      // Bucketed shared-name sign (round 2) — one material per name.
      bucketSign(opts.sign.text, opts.sign.color, sx, opts.sign.y || 4.8, sz,
        rotY, opts.sign.w || 3.4, opts.sign.sub || '');
    }
    if (opts.balconies && h >= 12) {
      // Balcony slab + railing on the street face, every ~9 m up.
      // The railing uses the striped rail texture (rails +
      // balusters), not a solid slab.
      for (let by = 8; by < h - 4; by += 9) {
        const bx = alongX ? fx + (face === '-x' ? -0.5 : 0.5) : fx;
        const bz = alongX ? fz : fz + (face === '-z' ? -0.5 : 0.5);
        bucketAdd(balcMat, boxGeo,
          xform(bx, by, bz, 0, alongX ? 1.0 : 3.6, 0.25, alongX ? 3.6 : 1.0),
          { castShadow: true });
        bucketAdd(railMat, boxGeo,
          xform(bx + (alongX ? (face === '-x' ? -0.95 : 0.95) : 0), by + 0.45,
            bz + (alongX ? 0 : (face === '-z' ? -0.95 : 0.95)), 0,
            alongX ? 0.08 : 3.6, 0.7, alongX ? 3.6 : 0.08));
      }
    }
    if (opts.balconies && h >= 8 && h < 12) {
      // Juliet balcony: one slab + railing just below the top floor,
      // so even low towers get a balcony.
      const by = h - 2.5;
      const bx = alongX ? fx + (face === '-x' ? -0.5 : 0.5) : fx;
      const bz = alongX ? fz : fz + (face === '-z' ? -0.5 : 0.5);
      bucketAdd(balcMat, boxGeo,
        xform(bx, by, bz, 0, alongX ? 1.0 : 3.6, 0.25, alongX ? 3.6 : 1.0),
        { castShadow: true });
      bucketAdd(railMat, boxGeo,
        xform(bx + (alongX ? (face === '-x' ? -0.95 : 0.95) : 0), by + 0.45,
          bz + (alongX ? 0 : (face === '-z' ? -0.95 : 0.95)), 0,
          alongX ? 0.08 : 3.6, 0.7, alongX ? 3.6 : 0.08));
    }
    if (opts.ac) {
      // AC boxes on the street face (1-2).
      const ay = h * 0.45;
      const ax = alongX ? fx + (face === '-x' ? -0.35 : 0.35) : fx - w / 4;
      const az = alongX ? fz - d / 4 : fz + (face === '-z' ? -0.35 : 0.35);
      bucketAdd(acMat, boxGeo, xform(ax, ay, az, 0, 0.9, 0.7, 0.5),
        { castShadow: true });
      // ROUND 9: tall towers get a SECOND AC box higher up, mirrored
      // along the face — real facades carry several units, not one.
      if (h >= 16) {
        const ax2 = alongX ? fx + (face === '-x' ? -0.35 : 0.35) : fx + w / 4;
        const az2 = alongX ? fz + d / 4 : fz + (face === '-z' ? -0.35 : 0.35);
        bucketAdd(acMat, boxGeo, xform(ax2, h * 0.7, az2, 0, 0.9, 0.7, 0.5),
          { castShadow: true });
      }
      // ROUND 3 offset: the two roof AC boxes for h>=14 are REMOVED —
      // they duplicated the rooftop plant room on the same towers.
      // The h>=20 water tank stays (distinct silhouette).
      if (h >= 20) {
        // Rooftop water tank — roof clutter so tall towers read built.
        bucketAdd(acMat, tankGeo, xform(x + w / 4, h + 1.3, z - d / 4),
          { castShadow: true });
      }
    }
    if (opts.collider !== false) addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    return { fx, fz, face };
  }

  /* ================= DOWNTOWN ================= */
  // Front rows along the NS avenue. Faces at |x| >= 10.2 (centre =
  // 10.2 + w/2) — the 2 m pavement gap to the trees at x = +/-8.2.
  // z grid skips 0 (the EW avenue) and the landmark corners, so no
  // tower ever sits on a road. Rows run to z +/-80; beach cafes
  // (z=100) and village houses (z<=-106) carry the view beyond.
  const ROW_Z = [16, 32, 48, 64, 80];
  let towerIdx = 0;
  for (const zAbs of ROW_Z) {
    for (const zs of [-1, 1]) {
      const z = zs * zAbs;
      for (const side of [-1, 1]) {
        // Landmark corners: GRAND (-24,-24) and CITY (24,24).
        if (side === -1 && zAbs <= 32 && zs === -1) continue;
        if (side === 1 && zAbs <= 32 && zs === 1) continue;
        const w = 9 + (towerIdx % 4);
        // West towers at z=64/80 sit next to the frozen safehouse
        // (-12,72): shallow depth (7 m) leaves a clear gap to its
        // walls and roof overhang instead of touching them.
        const d = (side === -1 && zs === 1 && (zAbs === 64 || zAbs === 80))
          ? 7 : 9 + ((towerIdx * 5) % 3);
        const band = bandHeights(zAbs, [9, 20], [7, 16], [5, 13]);
        const h = variedHeight(towerIdx, band[0], band[1]);
        const shop = nextShopSign();
        // ROUND 33 (W02): real Vinish apartment block when cached; the
        // procedural tower below is the fallback. Sign stays (shop
        // identity) on the real face; collider matches the real footprint.
        const _towerFile = R33_TOWER_FILES[towerIdx % R33_TOWER_FILES.length];
        const _towerSpec = R33_BUILDINGS[_towerFile];
        const _towerS = Math.min(w / _towerSpec[0], d / _towerSpec[1]);
        const _towerGLB = addBuildingGLB(_towerFile, side * (10.2 + w / 2), z, 0, _towerS);
        if (_towerGLB) {
          const _face = side > 0 ? '-x' : '+x';
          const _fx = side * (10.2 + w / 2) + (side > 0 ? -_towerGLB.w / 2 - 0.15 : _towerGLB.w / 2 + 0.15);
          glbSign(shop.t, shop.c, _fx, z, _face, Math.min(4.8, _towerGLB.h - 1));
          addCollider(side * (10.2 + w / 2) - _towerGLB.w / 2, side * (10.2 + w / 2) + _towerGLB.w / 2,
            z - _towerGLB.d / 2, z + _towerGLB.d / 2);
        } else {
        addBuilding(side * (10.2 + w / 2), z, w, h, d, nextFacade(), {
          face: side > 0 ? '-x' : '+x',
          awning: true,
          balconies: true,
          ac: true,
          shopfront: 'full',
          roof: roofFor(towerIdx, h),
          stringCourse: true, plinth: true, cornice: true, canopy: true,
          sign: { text: shop.t, color: shop.c, y: 4.8 },
        });
        }
        counts.downtownFront++;
        towerIdx++;
      }
    }
  }
  // Second row of taller towers behind the frontage (x = +/-30,
  // clear of the front row and of the landmarks).
  for (const zAbs of ROW_Z) {
    for (const zs of [-1, 1]) {
      const z = zs * zAbs;
      for (const side of [-1, 1]) {
        if (side === -1 && zAbs <= 32 && zs === -1) continue;
        if (side === 1 && zAbs <= 32 && zs === 1) continue;
        const w = 10 + (towerIdx % 3);
        const d = 9 + ((towerIdx * 7) % 3);
        const band = bandHeights(zAbs, [14, 28], [10, 20], [7, 14]);
        const h = variedHeight(towerIdx, band[0], band[1]);
        // Second-row signs sit high (y 8-12) so they read over the
        // front-row roofs from the avenue.
        const shop2 = nextShopSign();
        // ROUND 33 (W02): real Vinish apartment block when cached (see
        // front row above); sign capped below the real roofline.
        const _towerFile2 = R33_TOWER_FILES[towerIdx % R33_TOWER_FILES.length];
        const _towerSpec2 = R33_BUILDINGS[_towerFile2];
        const _towerS2 = Math.min(w / _towerSpec2[0], d / _towerSpec2[1]);
        const _towerGLB2 = addBuildingGLB(_towerFile2, side * 30, z, 0, _towerS2);
        if (_towerGLB2) {
          const _face2 = side > 0 ? '-x' : '+x';
          const _fx2 = side * 30 + (side > 0 ? -_towerGLB2.w / 2 - 0.15 : _towerGLB2.w / 2 + 0.15);
          glbSign(shop2.t, shop2.c, _fx2, z, _face2, Math.min(Math.min(12, Math.max(8, h * 0.5)), _towerGLB2.h - 1));
          addCollider(side * 30 - _towerGLB2.w / 2, side * 30 + _towerGLB2.w / 2,
            z - _towerGLB2.d / 2, z + _towerGLB2.d / 2);
        } else {
        addBuilding(side * 30, z, w, h, d, nextFacade(), {
          face: side > 0 ? '-x' : '+x', balconies: true, ac: true,
          shopfront: 'light', roof: roofFor(towerIdx, h),
          sign: { text: shop2.t, color: shop2.c, y: Math.min(12, Math.max(8, h * 0.5)) },
        });
        }
        counts.downtownSecond++;
        towerIdx++;
      }
    }
  }
  // Landmark towers (kept from the baseline, same spots/sizes).
  addBuilding(-24, -24, 16, 32, 16, facadeMats[1], {
    face: '+x', balconies: true, ac: true, roof: 'plant', stringCourse: true,
    sign: { text: 'GRAND', color: '#ffd27a', y: 12, w: 5 },
  });
  addBuilding(24, 24, 14, 28, 14, facadeMats[2], {
    face: '-x', balconies: true, ac: true, roof: 'plant', stringCourse: true,
    sign: { text: 'CITY', color: '#00e5ff', y: 10, w: 4 },
  });
  counts.landmarks = 2;

  // ROUND 33 (W33 — Sketchfab hotel): real blue-glass hotel tower.
  // Plot (90,64), east side south of the EW avenue, in the mall
  // district: clear of the petrol station (forecourt x 41..75),
  // the mall box (x 102+) and the mall parking lot (z <= 51), and
  // the hospital at (94,18.2). PLOT HISTORY: (-60,-64) overlapped
  // the fire station (-65,-55); (60,64) sat inside the Grand Fuel
  // forecourt (58,56). This plot was picked by a collider scan of
  // 13 candidates in the full-game probe (7 Dec) — FREE with a 1 m
  // margin. Scale 0.05 -> 18.5 x 55 x 23.2 m. Street face is -x
  // (west, toward the NS avenue); HOTEL sign reads from the avenue.
  // Procedural tower is the fallback when not cached.
  const _hotelFile = 'assets/r33/sketchfab-hotel-tower.glb';
  const _hotelGLB = addBuildingGLB(_hotelFile, 90, 64, 0, 0.05);
  if (_hotelGLB) {
    glbSign('HOTEL', '#ffd27a', 90 - _hotelGLB.w / 2 - 0.15, 64, '-x', Math.min(12, _hotelGLB.h - 1));
    addCollider(90 - _hotelGLB.w / 2, 90 + _hotelGLB.w / 2,
      64 - _hotelGLB.d / 2, 64 + _hotelGLB.d / 2);
  } else {
    addBuilding(90, 64, 14, 28, 14, facadeMats[1], {
      face: '-x', balconies: true, ac: true, roof: 'plant', stringCourse: true,
      sign: { text: 'HOTEL', color: '#ffd27a', y: 12, w: 5 },
    });
  }
  counts.hotel = 1;

  // "GRAND CITY" gantry across the road at z = -52 (as in Test 1).
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(s * 5.6, 3.75, -52),
      { castShadow: true });
    addCollider(s * 5.6 - 0.3, s * 5.6 + 0.3, -52.3, -51.7);
  }
  mySign('GRAND CITY', '#ffd27a', 0, 6.6, -52, 0, 11);

  /* ----- EW avenue frontage (downtown -> bazaar / mall) ----- */
  // Low shops lining the EW avenue, faces at |z| >= 10.2. x starts
  // at +/-44 so they never touch the downtown second row (x +/-30)
  // or the bazaar buildings (x -95) / mall box (x 102).
  const EW_X = [44, 60, 76];
  let ewIdx = 0;
  for (const xAbs of EW_X) {
    for (const xs of [-1, 1]) {
      const x = xs * xAbs;
      for (const zs of [-1, 1]) {
        const w = 9 + (ewIdx % 4);
        const d = 9 + ((ewIdx * 5) % 3);
        const z = zs * (10.2 + d / 2);
        const h = variedHeight(ewIdx, 5, xAbs >= 76 ? 9 : 13);
        const shop = nextShopSign();
        // ROUND 33 (W02): real Vinish low shop when cached (corner
        // shop / pastel townhouses / balcony apartments, rotating).
        const _ewFile = R33_SHOP_FILES[ewIdx % R33_SHOP_FILES.length];
        const _ewSpec = R33_BUILDINGS[_ewFile];
        const _ewS = Math.min(w / _ewSpec[0], d / _ewSpec[1]);
        const _ewGLB = addBuildingGLB(_ewFile, x, z, 0, _ewS);
        if (_ewGLB) {
          const _face = zs > 0 ? '-z' : '+z';
          const _fz = z + (zs > 0 ? -_ewGLB.d / 2 - 0.15 : _ewGLB.d / 2 + 0.15);
          glbSign(shop.t, shop.c, x, _fz, _face, Math.min(4.2, _ewGLB.h - 1));
          addCollider(x - _ewGLB.w / 2, x + _ewGLB.w / 2, z - _ewGLB.d / 2, z + _ewGLB.d / 2);
        } else {
        addBuilding(x, z, w, h, d, nextFacade(), {
          face: zs > 0 ? '-z' : '+z', awning: true, ac: true,
          shopfront: 'full', roof: roofFor(ewIdx, h),
          stringCourse: true, plinth: true, cornice: true, canopy: true,
          sign: { text: shop.t, color: shop.c, y: 4.2 },
        });
        }
        counts.ewFrontage++;
        ewIdx++;
      }
    }
  }

  /* ================= BAZAAR ================= */
  const bazaarSigns = [
    { t: 'BAZAAR', c: '#ffd27a' }, { t: 'SPICES', c: '#ff2d95' },
    { t: 'CLOTH', c: '#00e5ff' }, { t: 'TEA', c: '#ffd27a' },
    { t: 'FRUIT', c: '#ff2d95' }, { t: 'GOLD', c: '#ffd27a' },
  ];
  let bazaarSignIdx = 0;
  // Columns skip x=-125 (the side street) and rows skip |gz|<10
  // (the EW avenue). Faces at |z| >= 10.2 on the avenue side.
  for (const gx of [-155, -140, -110, -95]) {
    for (const gz of [-32, -16, 16, 32]) {
      const w = 10 + (bazaarSignIdx % 3);
      const d = 9 + ((bazaarSignIdx * 5) % 3);
      const h = variedHeight(bazaarSignIdx, 5, 9);
      const s = bazaarSigns[bazaarSignIdx % bazaarSigns.length];
      const bx = gx + ctx.rand(-1, 1);
      const bz = gz + ctx.rand(-1, 1);
      // ROUND 33 (W02): real Vinish low shop when cached (same
      // rotation as the EW frontage).
      const _bzFile = R33_SHOP_FILES[bazaarSignIdx % R33_SHOP_FILES.length];
      const _bzSpec = R33_BUILDINGS[_bzFile];
      const _bzS = Math.min(w / _bzSpec[0], d / _bzSpec[1]);
      const _bzGLB = addBuildingGLB(_bzFile, bx, bz, 0, _bzS);
      if (_bzGLB) {
        const _face = gx > -125 ? '-x' : '+x';
        const _fx = bx + (gx > -125 ? -_bzGLB.w / 2 - 0.15 : _bzGLB.w / 2 + 0.15);
        glbSign(s.t, s.c, _fx, bz, _face, Math.min(3.6, _bzGLB.h - 1));
        addCollider(bx - _bzGLB.w / 2, bx + _bzGLB.w / 2, bz - _bzGLB.d / 2, bz + _bzGLB.d / 2);
      } else {
      addBuilding(bx, bz, w, h, d,
        nextFacade(), {
          face: gx > -125 ? '-x' : '+x', awning: true, ac: true,
          shopfront: 'light', roof: roofFor(bazaarSignIdx, h),
          cornice: true, canopy: true,
          sign: { text: s.t, color: s.c, y: 3.6, w: 3.0 },
        });
      }
      // Setback second storey on every third bazaar building —
      // height variety on a low street, with its own lit window.
      // (Skipped on gabled roofs — the box would poke through the
      // roof slopes. Skipped on GLB shops — no procedural roof to sit on.)
      if (!_bzGLB && bazaarSignIdx % 3 === 0 && roofFor(bazaarSignIdx, h) !== 'gable') {
        bucketAdd(capMat, boxGeo, xform(bx, h + 1.1, bz, 0, w * 0.55, 2.2, d * 0.55),
          { castShadow: true });
        bucketAdd(M.warmWindowMat, winGeo,
          xform(bx, h + 1.1, bz + (d * 0.55) / 2 + 0.02, 0));
      }
      counts.bazaarBuildings++;
      bazaarSignIdx++;
    }
  }
  // Market stalls: rows on BOTH sides of the bazaar side street
  // (x=-125), a clear ~11 m walking lane between them. No stall on
  // the EW avenue (|z|<10) or on the side-street road (|x+125|<4).
  // z rows sit in the gaps between bazaar building rows (-32/-16/
  // +16/+32) and clear of the EW avenue, so no stall touches a wall.
  const stallZ = [-40, -24, -10, 10, 24, 40];
  let stallIdx = 0;
  for (const sx of [-132, -118]) {
    for (const sz of stallZ) {
      const awnMat = stallIdx % 2 ? awningPinkMat : awningGoldMat;
      bucketAdd(stallCounterMat, boxGeo, xform(sx, 0.5, sz, 0, 3, 1, 1.6),
        { castShadow: true });
      // Sloping striped awning.
      bucketAdd(awnMat, boxGeo, xform(sx, 2.4, sz, 0, 3.4, 0.15, 2.0, 0.25, 0),
        { castShadow: true });
      for (let p = 0; p < 4; p++) {
        bucketAdd(M.poleMat, stallPostGeo,
          xform(sx + (p % 2 ? 1.5 : -1.5), 1.2, sz + (p < 2 ? 0.8 : -0.8)));
      }
      // Goods piled visibly on the counter (fruit / cloth / spice).
      for (let k = 0; k < 3; k++) {
        bucketAdd(stallGoodsMats[(stallIdx + k) % stallGoodsMats.length],
          boxGeo, xform(sx + (-0.9 + k * 0.9), 1.25, sz, 0, 0.7, 0.5, 0.6));
      }
      // A sack of goods beside the counter + a hanging basket.
      bucketAdd(stallGoodsMats[(stallIdx + 3) % stallGoodsMats.length],
        boxGeo, xform(sx + 1.9, 0.35, sz + 0.9, 0, 0.7, 0.7, 0.7),
        { castShadow: true });
      addCollider(sx - 1.7, sx + 1.7, sz - 1.0, sz + 1.0);
      counts.stalls++;
      stallIdx++;
    }
  }
  // Overhead BAZAAR gateway sign across the side street, on poles
  // (not floating): poles clear of the road on both sides.
  for (const px of [-130.6, -119.4]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, -9.5), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, -9.8, -9.2);
  }
  mySign('BAZAAR', '#ffd27a', -125, 7.5, -9.5, 0, 8);

  /* ----- ROUND 8 — BIG MARKET HALL SHELL (Worker B1) ----- */
  // The hall does NOT sit at (-125, 0): that footprint covers the EW
  // avenue x bazaar side-street junction and its walls would block
  // the junction and EW traffic (found by Worker B2, interiors).
  // SHELL CENTRE (chosen here, B2's interior moves to match):
  //   centre (-125, 53), 32 m wide (x -141..-109) x 16 m deep
  //   (z 45..61), walls 8 m high, 0.6 m thick.
  //   DOOR: north face (z = 45, facing the bazaar), wide entrance
  //   gap x -129..-121, 3.5 m high (lintel above it), kept OPEN.
  //   Interior clear space: x -140.7..-109.3, z 45.3..60.7.
  // Clear of everything existing: stalls end z 41 (4 m gap), bazaar
  // building rows end z ~38, EW avenue z +/-10, side street x -130..-120
  // runs north of the hall (the hall front is at z 45, the street
  // ends at the avenue — nothing blocks it). SHELL ONLY: walls +
  // roof + floor + signs + canopy. The interior stalls are Worker B2's.
  // Colliders are the wall pieces only — the entrance stays open.
  // Tri budget <= 3,000; counted below.
  const triOfHall = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  let bazaarHallTris = 0;
  function hallAdd(mat, geo, matrix, opts) {
    bazaarHallTris += triOfHall(geo);
    bucketAdd(mat, geo, matrix, opts);
  }
  const hallWallMat = M.houseWallMats[1];
  hallAdd(hallWallMat, boxGeo, xform(-125, 4, 61, 0, 32, 8, 0.6),
    { castShadow: true, receiveShadow: true }); // back wall
  hallAdd(hallWallMat, boxGeo, xform(-141, 4, 53, 0, 0.6, 8, 16),
    { castShadow: true, receiveShadow: true }); // west wall
  hallAdd(hallWallMat, boxGeo, xform(-109, 4, 53, 0, 0.6, 8, 16),
    { castShadow: true, receiveShadow: true }); // east wall
  hallAdd(hallWallMat, boxGeo, xform(-135, 4, 45, 0, 12, 8, 0.6),
    { castShadow: true, receiveShadow: true }); // front-left (x -141..-129)
  hallAdd(hallWallMat, boxGeo, xform(-115, 4, 45, 0, 12, 8, 0.6),
    { castShadow: true, receiveShadow: true }); // front-right (x -121..-109)
  hallAdd(hallWallMat, boxGeo, xform(-125, 5.75, 45, 0, 8, 4.5, 0.6),
    { castShadow: true }); // lintel over the entrance (y 3.5..8)
  hallAdd(capMat, boxGeo, xform(-125, 8.25, 53, 0, 32.6, 0.5, 16.6),
    { castShadow: true }); // roof slab
  hallAdd(M.sidewalkMat, boxGeo, xform(-125, 0.05, 53, 0, 32, 0.1, 16),
    { receiveShadow: true }); // floor slab
  hallAdd(capMat, boxGeo, xform(-125, 3.8, 44.3, 0, 10, 0.35, 3),
    { castShadow: true }); // entrance canopy — R15F W6: was a thin 2 m slab; now a 3 m deep porch roof
  // R15F W6 — entrance reads as a real market doorway, not a dark hole:
  // 2 canopy support posts at the porch front edge + 2 door-frame posts
  // flanking the gap (against the front wall) + a threshold step.
  for (const px of [-129, -121]) {
    hallAdd(capMat, boxGeo, xform(px, 1.9, 43.0, 0, 0.25, 3.8, 0.25), { castShadow: true }); // canopy post
  }
  // Door-frame posts sit ON the wall ends (x -129.3 / -120.7) so they
  // frame the gap without intruding into it (no new collider needed —
  // they sit inside the front-wall colliders' footprints).
  for (const px of [-129.3, -120.7]) {
    hallAdd(houseStepMat, boxGeo, xform(px, 1.75, 44.6, 0, 0.6, 3.5, 0.6), { castShadow: true }); // door-frame post
  }
  hallAdd(houseStepMat, boxGeo, xform(-125, 0.2, 44.5, 0, 8, 0.3, 1.5), { castShadow: true }); // threshold step
  for (const [px, pz] of [[-140.7, 45.3], [-109.3, 45.3], [-140.7, 60.7], [-109.3, 60.7]]) {
    hallAdd(houseStepMat, boxGeo, xform(px, 4, pz, 0, 0.7, 8, 0.7), { castShadow: true });
  }
  // Clerestory windows (warm at night) high on both side walls.
  for (const wz of [50, 56]) {
    hallAdd(M.warmWindowMat, winGeo, xform(-141.35, 6, wz, -Math.PI / 2));
    hallAdd(M.warmWindowMat, winGeo, xform(-108.65, 6, wz, Math.PI / 2));
  }
  mySign('MARKET', '#ffd27a', -125, 9.6, 44.6, Math.PI, 8, 'BIG MARKET HALL');
  mySign('MARKET', '#ffd27a', -125, 9.6, 61.4, 0, 8, 'BIG MARKET HALL');
  bazaarHallTris += 4; // two addSign planes
  addCollider(-141, -129, 44.7, 45.3); // front-left wall
  addCollider(-121, -109, 44.7, 45.3); // front-right wall
  addCollider(-129.2, -128.8, 42.8, 43.2); // R15F W6: canopy post (west)
  addCollider(-121.2, -120.8, 42.8, 43.2); // R15F W6: canopy post (east)
  addCollider(-141, -109, 60.7, 61.3); // back wall
  addCollider(-141.3, -140.7, 45, 61); // west wall
  addCollider(-109.3, -108.7, 45, 61); // east wall (x -109 wall)
  counts.bazaarHallTris = Math.round(bazaarHallTris);
  counts.bazaarHall = { center: [-125, 53], door: { x: -125, z: 45, gapX: [-129, -121] } };

  /* ================= BEACH ================= */
  const beachSigns = [
    { t: 'BEACH', c: '#00e5ff' }, { t: 'SURF', c: '#ff2d95' },
    { t: 'JUICE', c: '#ffd27a' }, { t: 'CAFE', c: '#00e5ff' },
  ];
  for (let i = 0; i < 4; i++) {
    const bx = -45 + i * 30;
    const s = beachSigns[i];
    const w = 12 + (i % 2) * 3;
    const h = 5 + (i % 3);
    // Open front to the boardwalk: glass + door (via 'light'
    // shopfront) + awning + tables + a low terrace wall.
    // ROUND 33 (W02): real Vinish corner cafe / corner shop when
    // cached (alternating); the terrace tables below stay.
    const _beachFile = i % 2 === 0
      ? 'assets/r33/vinish-colorful-corner-cafe.glb'
      : 'assets/r33/vinish-lowpolycity-corner-shop.glb';
    const _beachSpec = R33_BUILDINGS[_beachFile];
    const _beachS = Math.min(w / _beachSpec[0], 10 / _beachSpec[1]);
    const _beachGLB = addBuildingGLB(_beachFile, bx, 100, 0, _beachS);
    if (_beachGLB) {
      glbSign(s.t, s.c, bx, 100 + _beachGLB.d / 2 + 0.15, '+z', Math.min(4.2, _beachGLB.h - 1));
      addCollider(bx - _beachGLB.w / 2, bx + _beachGLB.w / 2, 100 - _beachGLB.d / 2, 100 + _beachGLB.d / 2);
    } else {
    addBuilding(bx, 100, w, h, 10, beachMat, {
      face: '+z', awning: true, awningMat: shopAwningMat,
      shopfront: 'light', roof: i % 2 === 0 ? 'gable' : 'parapet',
      sign: { text: s.t, color: s.c, y: 4.2, w: 3.2 },
    });
    }
    bucketAdd(houseStepMat, boxGeo, xform(bx, 0.25, 105.6, 0, w, 0.5, 0.25),
      { receiveShadow: true });
    // Cafe table + chairs on the boardwalk side.
    bucketAdd(stallCounterMat, tableTopGeo, xform(bx - 2, 0.75, 107.5),
      { castShadow: true });
    bucketAdd(stallCounterMat, tablePostGeo, xform(bx - 2, 0.38, 107.5));
    for (const cs of [-1, 1]) {
      bucketAdd(stallCounterMat, boxGeo,
        xform(bx - 2 + cs * 1.1, 0.22, 107.5, 0, 0.45, 0.45, 0.45));
    }
    counts.beachCafes++;
  }
  // Overhead BEACH gateway sign across the NS avenue, on poles.
  for (const px of [-5.6, 5.6]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, 108), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, 107.7, 108.3);
  }
  mySign('BEACH', '#00e5ff', 0, 8, 108, 0, 8);

  /* ================= SHOPPING MALL ================= */
  // ROUND 3 — ENTERABLE MALL (owner feedback #12): the mall is no
  // longer a solid box. It is a HOLLOW SHELL (front wall with a real
  // 3 m door opening, back + side walls, roof slab, floor slab) with
  // a small clothes-shop room just inside the door (floor, walls,
  // ceiling, clothes rack, shelf of folded clothes, counter + till,
  // glowing ceiling light, SHOP sign). The player walks in through
  // the door — no teleport. Reuses only shared/existing materials
  // (mallMat, houseWallMats, sidewalkMat, poleMat, stallGoodsMats,
  // warmWindowMat); the door leaves are open glass panels swung
  // inward. Shell 8 boxes (96 tris) + door frame/leaves (60) + split
  // glass (6) + room (60) + furnishings (168) = ~390 tris; the solid
  // box + door plane it replaces were 14 tris.
  // COLLIDER NOTE (coordinator): the mall collider below is still the
  // whole footprint (102..158, -45..-15) — colliders are UNCHANGED in
  // this file (119 total). Before the door can be walked through,
  // world.js must split that collider with a doorway gap at
  // x 128.5..131.5, z -15 (the door zone) and add the interior room
  // walls (x 124..136, z -25..-15) as colliders, or the player will
  // stop at the (invisible) old wall. The shop-UI / clothes-buying
  // wiring inside is also the coordinator's job.
  // Shell: front wall in 3 segments around the door (x 128.5..131.5,
  // y 0..3.5), back + side walls, roof + floor slabs.
  bucketAdd(mallMat, boxGeo, xform(115.25, 7, -15, 0, 26.5, 14, 0.6),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(144.75, 7, -15, 0, 26.5, 14, 0.6),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(130, 8.75, -15, 0, 3, 10.5, 0.6),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(130, 7, -45, 0, 56, 14, 0.6),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(102, 7, -30, 0, 0.6, 14, 30),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(158, 7, -30, 0, 0.6, 14, 30),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallMat, boxGeo, xform(130, 14.3, -30, 0, 56, 0.6, 30),
    { castShadow: true, receiveShadow: true });
  bucketAdd(mallFloorMat, boxGeo, xform(130, 0.05, -30, 0, 56, 0.1, 30),
    { receiveShadow: true });
  addCollider(102, 158, -45, -15);
  counts.mall = 1;
  // Glass curtain wall, split around the door opening (left / right /
  // above-door) + gold window strip above it. z=-14.6: 0.1 proud of
  // the shell front face (-14.7), so no z-fighting.
  // ROUND 8 — BIGGER GLASS FRONT: taller curtain wall (9 -> 11 m) and
  // the gold strip moved up to clear it (11.5 -> 13.0).
  bucketAdd(mallGlassMat, new T.PlaneGeometry(23.5, 11), xform(116.75, 6.5, -14.6));
  // ROUND 11 (W5 — mall glass): right pane uses the UV-offset geometry
  // (same material, different crop) so the two halves differ.
  bucketAdd(mallGlassMat, mallGlassRightGeo, xform(143.25, 6.5, -14.6));
  bucketAdd(mallGlassMat, new T.PlaneGeometry(3, 7), xform(130, 7, -14.6));
  // ROUND 11 (W5 — mall glass): vertical mullion strips break each
  // 23.5 m pane into bays — a flat sheet reads as one mirror; bays
  // read as a real curtain wall. 6 thin dark boxes, 72 tris total.
  for (const mx of [110.5, 116.75, 123, 137, 143.25, 149.5]) {
    bucketAdd(mallServiceMat, boxGeo, xform(mx, 6.5, -14.55, 0, 0.18, 11, 0.1),
      { castShadow: true });
  }
  bucketAdd(M.warmWindowMat, new T.PlaneGeometry(50, 2), xform(130, 13.0, -14.6));
  // Main entrance: door frame (jambs + lintel) + two open glass door
  // leaves swung inward, so the doorway reads open, not boarded.
  for (const jx of [128.55, 131.45]) {
    bucketAdd(mallServiceMat, boxGeo, xform(jx, 1.75, -15, 0, 0.25, 3.5, 0.5),
      { castShadow: true });
  }
  bucketAdd(mallServiceMat, boxGeo, xform(130, 3.6, -15, 0, 3.3, 0.25, 0.5),
    { castShadow: true });
  // ROUND 13 (W10): the front-door leaves are swinging doors now — built in city-interiors.js (addSwingDoor, 130,-15). Frame/lintel above stay.
  // --- Interior clothes-shop room: x 124..136, z -25..-15, h 4. ---
  const roomWallMat = M.houseWallMats[0];
  // ROUND 12 (W2) — doorway through the back wall into the mall hall:
  // the wall is split around a 3 m gap (x 128.5..131.5, y 0..3.5) with
  // a lintel above it, matching the collider split (PATCH SPEC 1,
  // world.js) and the hall interior in city-interiors.js. Frame jambs
  // + two glass leaves swung into the hall, same pattern as the front
  // door. The SHOP sign moves onto the west wall segment (it used to
  // sit over the middle of the wall — exactly where the doorway is now).
  bucketAdd(roomWallMat, boxGeo, xform(126.25, 2, -25, 0, 4.5, 4, 0.15),
    { receiveShadow: true });
  bucketAdd(roomWallMat, boxGeo, xform(133.75, 2, -25, 0, 4.5, 4, 0.15),
    { receiveShadow: true });
  bucketAdd(roomWallMat, boxGeo, xform(130, 3.75, -25, 0, 3, 0.5, 0.15),
    { receiveShadow: true });
  for (const jx of [128.55, 131.45]) {
    bucketAdd(mallServiceMat, boxGeo, xform(jx, 1.75, -25, 0, 0.25, 3.5, 0.5),
      { castShadow: true });
  }
  bucketAdd(mallServiceMat, boxGeo, xform(130, 3.6, -25, 0, 3.3, 0.25, 0.5),
    { castShadow: true });
  bucketAdd(shopGlassMat, boxGeo, xform(129.2, 1.6, -25.9, 1.2, 1.4, 3.2, 0.08),
    { castShadow: true });
  bucketAdd(shopGlassMat, boxGeo, xform(130.8, 1.6, -25.9, -1.2, 1.4, 3.2, 0.08),
    { castShadow: true });
  bucketAdd(roomWallMat, boxGeo, xform(124, 2, -20, 0, 0.15, 4, 10),
    { receiveShadow: true });
  bucketAdd(roomWallMat, boxGeo, xform(136, 2, -20, 0, 0.15, 4, 10),
    { receiveShadow: true });
  bucketAdd(roomWallMat, boxGeo, xform(130, 4.05, -20, 0, 12, 0.15, 10),
    { receiveShadow: true });
  bucketAdd(mallFloorMat, boxGeo, xform(130, 0.12, -20, 0, 12, 0.12, 10),
    { receiveShadow: true });
  // SHOP sign on the back wall (reuses the existing 'SHOP' sign
  // material — no new draw call). ROUND 12 (W2): moved onto the west
  // wall segment (x 126.25) — the doorway is now in the middle.
  bucketSign('SHOP', '#ffd27a', 126.25, 3.0, -24.9, 0, 3.0);
  // ROUND 13 (W32 PS-7): real clothes-shop furniture. Entry lane
  // x 128.5..131.5 stays CLEAR end to end. Room shell, ceiling light,
  // signs, door leaves/frame stay procedural.
  placeFurniture(group, 'assets/furniture/rack-clothing.glb', 126.5, 0, -22, 0);
  placeFurniture(group, 'assets/furniture/wall-shoe.glb', 133, 0, -24.7, 0);
  placeFurniture(group, 'assets/furniture/bay-hanging.glb', 125.5, 0, -24.7, 0);
  placeFurniture(group, 'assets/furniture/shelving-cubby.glb', 127.5, 0, -24.7, 0);
  placeFurniture(group, 'assets/furniture/table-folded-clothes.glb', 134, 0, -21.5, 0);
  placeFurniture(group, 'assets/furniture/table-jeans-display.glb', 134, 0, -19.5, 0);
  placeFurniture(group, 'assets/furniture/rack-garment-round.glb', 126, 0, -18.5, 0);
  placeFurniture(group, 'assets/furniture/fitting-room-row.glb', 124.6, 0, -21, Math.PI / 2);
  placeFurniture(group, 'assets/furniture/mirror-fitting.glb', 124.6, 0, -18.5, Math.PI / 2);
  placeFurniture(group, 'assets/furniture/display-scarf.glb', 124.6, 0, -24, Math.PI / 2);
  placeFurniture(group, 'assets/furniture/display-slatwall.glb', 135.5, 0, -22, -Math.PI / 2);
  placeFurniture(group, 'assets/furniture/stand-shoe-display.glb', 133, 0, -23, 0);
  placeFurniture(group, 'assets/furniture/form-dress.glb', 128, 0, -17, 0);
  placeFurniture(group, 'assets/furniture/spinner-card.glb', 132, 0, -17, 0);
  placeFurniture(group, 'assets/furniture/gate-security.glb', 130, 0, -15.5, 0);
  // Cash desk (right of the entry lane) + till + jewellery + sunglasses.
  placeFurniture(group, 'assets/furniture/desk-cash.glb', 134.3, 0, -17, 0);
  placeFurniture(group, 'assets/furniture/register-cash.glb', 134.3, 1.27, -17, 0);
  placeFurniture(group, 'assets/furniture/display-jewellery.glb', 134.3, 1.27, -16.5, 0);
  placeFurniture(group, 'assets/furniture/spinner-sunglasses.glb', 134.3, 1.27, -17.5, 0);
  addCollider(133.5, 135.1, -17.35, -16.65); // cash-desk AABB
  // Glowing ceiling light panel (MeshBasic warm — reads lit with no
  // extra light in the scene).
  bucketAdd(M.warmWindowMat, boxGeo, xform(130, 3.95, -20, 0, 2.5, 0.08, 1.2));
  bucketAdd(mallCanopyMat, boxGeo, xform(130, 5.2, -13.6, 0, 9, 0.4, 3),
    { castShadow: true });
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, mallColGeo, xform(130 + s * 4, 2.6, -12.6),
      { castShadow: true });
  }
  // Huge front sign readable from the EW avenue + back sign over the
  // mall link road, carried on poles (not floating).
  mySign('SHOPPING MALL', '#00e5ff', 130, 15.5, -14.6, 0, 12, 'OPEN 24 HRS');
  // ROUND 12 (W2) — street-level MALL sign above the entrance, on the
  // glass front face (0.1 proud of the glass at -14.6), so the mall is
  // findable from the avenue: the big SHOPPING MALL sign sits at
  // y 15.5, this one is at eye-catching height right over the door.
  mySign('MALL', '#00e5ff', 130, 8.0, -14.5, 0, 7);
  for (const px of [124.5, 135.5]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, 9.5), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, 9.2, 9.8);
  }
  mySign('SHOPPING MALL', '#ffd27a', 130, 7.5, 9.5, Math.PI, 8);
  // Side service door + loading bay slab on the west face.
  bucketAdd(mallServiceMat, new T.PlaneGeometry(3, 3.5),
    xform(101.8, 1.8, -30, -Math.PI / 2));
  bucketAdd(M.curbMat, boxGeo, xform(100, 0.15, -30, 0, 6, 0.3, 8));
  // Round 2: corner pilasters (vertical ribs so the big box reads
  // as a built facade, not a slab), a horizontal band across the
  // front above the glass, and rooftop plant boxes.
  for (const px of [102.4, 157.6]) {
    for (const pz of [-15.4, -44.6]) {
      bucketAdd(mallServiceMat, boxGeo, xform(px, 7, pz, 0, 0.7, 14, 0.7),
        { castShadow: true });
    }
  }
  bucketAdd(mallServiceMat, boxGeo, xform(130, 12.6, -15.1, 0, 56, 0.5, 0.35));
  for (const px of [112, 148]) {
    bucketAdd(mallServiceMat, boxGeo, xform(px, 15, -30, 0, 6, 2, 4),
      { castShadow: true });
  }
  // Planters (concrete box + shrub) along the whole front.
  const shrubGeo = new T.IcosahedronGeometry(0.9, 0); // icosahedron only
  for (const px of [100, 108, 122, 138, 152]) {
    bucketAdd(M.curbMat, boxGeo, xform(px, 0.35, -11.5, 0, 2.2, 0.7, 1.2),
      { castShadow: true });
    bucketAdd(M.treeLeafMat, shrubGeo, xform(px, 1.2, -11.5, 0, 1, 0.75, 1),
      { castShadow: true });
  }

  /* ----- ROUND 8 — MALL UPGRADE: a PROPER shopping mall ----- */
  // Bigger glass front (above) + FOOD COURT sign + 4 more shop fronts
  // with readable signs on the front face (z -14.5, 0.1 proud of the
  // glass at -14.6, so no z-fighting). Each bay: glass + door + frame
  // posts + sloping awning + bucketed sign. No new colliders — the
  // bays sit ON the front wall face, the mall collider split in
  // world.js is unchanged. Tri budget <= 4,000; counted below.
  const triOfUp = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  let mallUpTris = 0;
  function upAdd(mat, geo, matrix, opts) {
    mallUpTris += triOfUp(geo);
    bucketAdd(mat, geo, matrix, opts);
  }
  // FOOD COURT signboard, centred over the door on the front face
  // (proud of the gold strip behind it — reads as a lit signboard).
  mySign('FOOD COURT', '#ff2d95', 130, 12.8, -14.4, 0, 6, 'EAT • DRINK • RELAX');
  mallUpTris += 2;
  const mallBays = [
    { x: 110, text: 'FASHION', color: '#ff2d95' },
    { x: 121, text: 'SPORTS', color: '#00e5ff' },
    { x: 139, text: 'TOYS', color: '#ffd27a' },
    { x: 150, text: 'BOOKS', color: '#21e04c' },
  ];
  for (const bay of mallBays) {
    upAdd(shopGlassMat, new T.PlaneGeometry(4.5, 3.2), xform(bay.x, 2.2, -14.5, 0));
    upAdd(mallDoorMat, doorGeo, xform(bay.x, 1.0, -14.5, 0));
    for (const s of [-1, 1]) {
      upAdd(mallServiceMat, boxGeo, xform(bay.x + s * 2.4, 2.2, -14.5, 0, 0.25, 3.6, 0.25),
        { castShadow: true });
    }
    upAdd(shopAwningMat, shopAwningGeo, xform(bay.x, 4.1, -14.2, 0, 1, 1, 1, -Math.PI / 2 + 0.3, 0));
    bucketSign(bay.text, bay.color, bay.x, 5.0, -14.5, 0, 3.0);
    mallUpTris += 2; // the bucketed sign plane
  }
  counts.mallUpgradeTris = Math.round(mallUpTris);

  /* ================= VILLAGE ================= */
  // Real houses: pitched pyramid roof WITH overhang + eave slab,
  // lit windows front/back/sides with shutters + sills, framed
  // door + step, porch slab + roof + posts, chimney + cap, garden
  // bush + low fences with a gap at the door walkway.
  function addHouse(x, z, rotY, idx) {
    const gry = rotY;
    // ROUND 33 (W02): real Vinish house when cached (preloaded at boot,
    // 3 s gate) — the procedural shell below is the fallback. The GLB
    // footprint sets w/d so the porch/fences/bushes wrap the real house.
    // The safehouse (idx 99) stays procedural — it is the player's home.
    let w, d, h;
    let glb = null;
    if (idx !== 99) {
      const file = R33_HOUSE_FILES[_r33HouseIdx % R33_HOUSE_FILES.length];
      _r33HouseIdx++;
      const spec = R33_BUILDINGS[file];
      const s = Math.min(8.5 / spec[0], 8.5 / spec[1]);
      glb = addBuildingGLB(file, x, z, gry, s);
      if (glb) { w = glb.w; d = glb.d; h = glb.h; }
      // R33 debug: record where the Sketchfab villa lands so the
      // probe can screenshot it (rotation order is preload-dependent).
      if (glb && file.includes('sketchfab-modern-villa')) counts.villageVillaPlacements.push({ x, z, w, d, h });
    }
    if (!glb) {
    const w0 = 6 + (idx % 3);
    const d0 = 6 + ((idx + 1) % 3);
    const h0 = 3.2 + (idx % 5) * 0.35;
    w = w0; d = d0; h = h0;
    const roofH = 1.6 + (idx % 5) * 0.25;
    bucketAdd(ctx.pick(M.houseWallMats), boxGeo,
      place(x, z, gry, 1, 0, h / 2, 0, 0, w, h, d),
      { castShadow: true, receiveShadow: true });
    // Roofline (round 2): gabled prism on every other house,
    // pitched pyramid on the rest — no two neighbours alike.
    // Eave slab under either roof + gutters front/back + downpipe.
    // ROUND 4 (Worker C): gable ridge cap — a dark ridge strip along
    // the apex so the roof reads as tiled, not a bare prism (12 tris).
    if (idx % 2 === 1) {
      const [pry, psx, psy, psz, pcy] = gableXform(w, d, h, roofH);
      bucketAdd(M.roofMat, prismGeo,
        place(x, z, gry, 1, 0, pcy, 0, pry, psx, psy, psz),
        { castShadow: true });
      if (w >= d) {
        bucketAdd(capMat, boxGeo,
          place(x, z, gry, 1, 0, h + roofH - 0.08, 0, 0, w + 0.7, 0.14, 0.22),
          { castShadow: true });
      } else {
        bucketAdd(capMat, boxGeo,
          place(x, z, gry, 1, 0, h + roofH - 0.08, 0, 0, 0.22, 0.14, d + 0.7),
          { castShadow: true });
      }
    } else {
      // Pitched roof (4-sided pyramid) overhanging the walls.
      bucketAdd(M.roofMat, new T.ConeGeometry((w + 0.8) * 0.72, roofH, 4),
        place(x, z, gry, 1, 0, h + roofH / 2, 0, Math.PI / 4, 1, 1, (d + 0.8) / (w + 0.8)),
        { castShadow: true });
    }
    bucketAdd(M.roofMat, boxGeo,
      place(x, z, gry, 1, 0, h + 0.05, 0, 0, w + 0.9, 0.18, d + 0.9),
      { castShadow: true });
    // Gutters along both eaves + a downpipe at the front corner.
    for (const gs of [-1, 1]) {
      bucketAdd(gutterMat, boxGeo,
        place(x, z, gry, 1, 0, h + 0.02, gs * (d / 2 + 0.48), 0, w + 0.9, 0.12, 0.12));
    }
    bucketAdd(gutterMat, boxGeo,
      place(x, z, gry, 1, w / 2 + 0.48, h / 2, d / 2 + 0.48, 0, 0.1, h, 0.1));
    // Lit windows: front (with shutters + sills), back, and one each side.
    // ROUND 4 (Worker C): every front/back window gets a wood FRAME box
    // behind it (plane moved +0.01 proud so it never z-fights) and every
    // side window gets a stone SILL — the window reads as fitted, not
    // pasted on. Porch light above the door (warmWindowMat: dark by day,
    // lit gold at night via world.js) so the door reads at dusk.
    for (const wx of [-1.2, 1.2]) {
      bucketAdd(housePorchMat, framePlaneGeo, place(x, z, gry, 1, wx, 1.8, d / 2 + 0.025));
      bucketAdd(housePorchMat, framePlaneGeo, place(x, z, gry, 1, wx, 1.8, -d / 2 - 0.025, Math.PI));
      bucketAdd(M.warmWindowMat, winGeo, place(x, z, gry, 1, wx, 1.8, d / 2 + 0.03));
      bucketAdd(M.warmWindowMat, winGeo, place(x, z, gry, 1, wx, 1.8, -d / 2 - 0.03, Math.PI));
      for (const s of [-1, 1]) {
        bucketAdd(houseShutterMat, shutterPlaneGeo,
          place(x, z, gry, 1, wx + s * 0.62, 1.8, d / 2 + 0.06));
      }
      bucketAdd(houseStepMat, boxGeo,
        place(x, z, gry, 1, wx, 1.25, d / 2 + 0.05, 0, 1.1, 0.12, 0.1));
    }
    for (const s of [-1, 1]) {
      bucketAdd(M.warmWindowMat, winGeo,
        place(x, z, gry, 1, s * (w / 2 + 0.02), 1.8, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2));
      bucketAdd(houseStepMat, boxGeo,
        place(x, z, gry, 1, s * (w / 2 + 0.05), 1.25, 0, 0, 0.1, 0.12, 1.1));
    }
    bucketAdd(M.warmWindowMat, boxGeo,
      place(x, z, gry, 1, 0, 2.6, d / 2 + 0.1, 0, 0.3, 0.4, 0.12));
    // Real door: framed (posts + lintel) with a step.
    bucketAdd(houseDoorMat, doorGeo, place(x, z, gry, 1, 0, 1, d / 2 + 0.02));
    for (const s of [-1, 1]) {
      bucketAdd(housePorchMat, boxGeo,
        place(x, z, gry, 1, s * 0.65, 1.1, d / 2 + 0.04, 0, 0.15, 2.2, 0.12));
    }
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, gry, 1, 0, 2.15, d / 2 + 0.04, 0, 1.45, 0.18, 0.12));
    bucketAdd(houseStepMat, boxGeo,
      place(x, z, gry, 1, 0, 0.09, d / 2 + 1.45, 0, 1.6, 0.18, 0.5));
    // Chimney + cap, clear of the roof peak.
    bucketAdd(houseChimneyMat, boxGeo,
      place(x, z, gry, 1, w / 4, h + 1.6, -d / 5, 0, 0.7, 1.6, 0.7),
      { castShadow: true });
    bucketAdd(houseChimneyMat, boxGeo,
      place(x, z, gry, 1, w / 4, h + 2.45, -d / 5, 0, 0.9, 0.15, 0.9));
    // Chimney pot on every third house.
    if (idx % 3 === 0) {
      bucketAdd(houseChimneyMat, potGeo,
        place(x, z, gry, 1, w / 4, h + 2.75, -d / 5, 0, 1, 1, 1),
        { castShadow: true });
      // ROUND 12 (W14): record the pot-chimney top for the smoke
      // system. Local (w/4, -d/5) rotated by gry (three.js Y rotation:
      // x' = lx*cos + lz*sin, z' = -lx*sin + lz*cos).
      const cc = Math.cos(gry), ss = Math.sin(gry);
      chimneyTops.push({
        x: x + (w / 4) * cc + (-d / 5) * ss,
        y: h + 2.9,
        z: z - (w / 4) * ss + (-d / 5) * cc,
      });
    }
    } // end if (!glb) — procedural shell; GLB houses skip to the dressing below
    // Porch: slab + roof + posts.
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, gry, 1, 0, 0.09, d / 2 + 0.7, 0, 2.6, 0.18, 1.4),
      { castShadow: true, receiveShadow: true });
    bucketAdd(M.roofMat, boxGeo,
      place(x, z, gry, 1, 0, 2.3, d / 2 + 0.7, 0, 2.8, 0.15, 1.6),
      { castShadow: true });
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, postGeo, place(x, z, gry, 1, s * 1.1, 1.1, d / 2 + 1.2),
        { castShadow: true });
    }
    // Garden bush + low fences (gap at the door walkway).
    bucketAdd(M.treeLeafMat, bushGeo,
      place(x, z, gry, 1, -w / 2 - 0.6, 0.6, d / 2 - 1, 0, 1, 0.8, 1),
      { castShadow: true });
    bucketAdd(M.treeLeafMat, bushGeo,
      place(x, z, gry, 1, w / 2 + 0.5, 0.55, -d / 2 + 1, 0, 0.8, 0.65, 0.8),
      { castShadow: true });
    // Front fence just beyond the porch (d/2+1.6): for the north
    // row (gz=-154) that keeps it clear of the EW path (z -148..-142).
    const fz = d / 2 + 1.6;
    const fw = w / 2 + 0.8;
    for (const s of [-1, 1]) {
      // Front fence segments, either side of the door walkway.
      bucketAdd(fenceMat, boxGeo,
        place(x, z, gry, 1, s * (1.0 + (fw - 1.0) / 2), 0.45, fz, 0, fw - 1.0, 0.9, 0.12));
      // Side fence run, meeting the front fence at the corner.
      bucketAdd(fenceMat, boxGeo,
        place(x, z, gry, 1, s * fw, 0.45, 0, 0, 0.12, 0.9, d + 3.2));
    }
    rotAABB(x, z, w, d, gry);
    return { w, d, h };
  }

  // Houses aligned to the dirt paths, doors facing the path.
  // Rows skip gz=-146 (that row sat ON the EW path z -148..-142)
  // and columns skip |gx|<11 (the NS path x +/-4). No jitter on
  // the path-facing axes — alignment is the point.
  const HOUSE_COLS = [-48, -32, -16, 16, 32, 48];
  const HOUSE_ROWS = [-186, -170, -154, -126, -112];
  // Rows -126/-112 (moved by coordinator, Step D): the -106 row's south
  // wall sat at z=-102, 2 m INSIDE B's ring road (surface z -104..-96).
  // -112 clears the road by 4 m; -126 keeps the 14 m row gap clean
  // (no fence overlap with the -112 row).
  let houseIdx = 0;
  const houseSpots = []; // {x, z, ry, w, d, h} — for washing lines
  for (let ri = 0; ri < HOUSE_ROWS.length; ri++) {
    for (let ci = 0; ci < HOUSE_COLS.length; ci++) {
      if ((ci + ri) % 5 === 0) continue; // gaps = yards / gardens
      // North of the EW path: door faces south (+z, ry=0).
      // South of it: door faces north (ry=PI).
      const ry = HOUSE_ROWS[ri] < -145 ? 0 : Math.PI;
      const hs = addHouse(HOUSE_COLS[ci], HOUSE_ROWS[ri], ry, houseIdx);
      houseSpots.push({ x: HOUSE_COLS[ci], z: HOUSE_ROWS[ri], ry, ...hs });
      counts.villageHouses++;
      houseIdx++;
    }
  }
  // Washing lines in 3 gardens (round 2): two posts + a line +
  // bright cloth, behind the house (opposite the door), inside
  // the garden fences, clear of every path.
  for (const spot of [houseSpots[2], houseSpots[7], houseSpots[12]]) {
    if (!spot) continue;
    const back = spot.ry === 0 ? -1 : 1; // back of the house
    const bz = spot.z + back * (spot.d / 2 + 1.2);
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, postGeo,
        place(spot.x, bz, 0, 1, s * 1.2, 1.1, 0), { castShadow: true });
    }
    bucketAdd(M.poleMat, boxGeo,
      place(spot.x, bz, 0, 1, 0, 2.0, 0, 0, 2.4, 0.05, 0.05));
    for (let k = 0; k < 3; k++) {
      bucketAdd(stallGoodsMats[k % stallGoodsMats.length], boxGeo,
        place(spot.x, bz, 0, 1, -0.7 + k * 0.7, 1.62, 0, 0, 0.5, 0.7, 0.05));
    }
  }
  // Village square: well + bench near (0,-145), OFF both paths
  // (well at (7,-153) — clear of the NS avenue/path edge at x=5 —
  // bench at (-7,-137)).
  bucketAdd(M.curbMat, wellCurbGeo, xform(7, 0.5, -153), { castShadow: true });
  bucketAdd(M.roofMat, wellRoofGeo, xform(7, 3.1, -153, Math.PI / 4), { castShadow: true });
  for (const s of [-1, 1]) {
    bucketAdd(M.poleMat, postGeo, place(7, -153, 0, 1, s * 0.9, 1.4, 0),
      { castShadow: true });
  }
  addCollider(5.9, 8.1, -154.1, -151.9);
  (function addBench(x, z, rotY) {
    bucketAdd(housePorchMat, boxGeo, place(x, z, rotY, 1, 0, 0.45, 0, 0, 1.8, 0.12, 0.5),
      { castShadow: true });
    bucketAdd(housePorchMat, boxGeo,
      place(x, z, rotY, 1, 0, 0.8, -0.22, 0, 1.8, 0.6, 0.1, -0.15, 0));
    for (const s of [-1, 1]) {
      bucketAdd(M.poleMat, boxGeo, place(x, z, rotY, 1, s * 0.75, 0.22, 0, 0, 0.1, 0.45, 0.45));
    }
  })(-7, -137, Math.PI / 2);
  // Overhead VILLAGE gateway sign across the NS avenue, on poles.
  // z=-106: clear of the ring road surface (z -104..-96) — the
  // round-1 poles at z=-104 stood 0.3 m inside it.
  for (const px of [-5.6, 5.6]) {
    bucketAdd(M.poleMat, gantryPoleGeo, xform(px, 3.75, -106), { castShadow: true });
    addCollider(px - 0.3, px + 0.3, -106.3, -105.7);
  }
  mySign('VILLAGE', '#ffd27a', 0, 7.5, -106, 0, 8);

  // SAFEHOUSE — the player's home at (-12, 72), door facing the
  // road (ry = PI/2, door local +z -> world +x toward the avenue),
  // gold sign + porch light so it reads as home.
  const sh = addHouse(-12, 72, Math.PI / 2, 99);
  counts.safehouse = 1;
  mySign('SAFEHOUSE', '#ffd27a', -12 + sh.d / 2 + 0.35, 3.4, 72, Math.PI / 2, 3.4);
  // Porch light: warm glow box above the door (east face).
  bucketAdd(M.warmWindowMat, boxGeo,
    place(-12, 72, Math.PI / 2, 1, 0, 2.6, sh.d / 2 + 0.1, 0, 0.3, 0.4, 0.12));

  /* ================= 4 STREET SHOPS ================= */
  // Kiosks in the gaps between front-row towers, faces 1 m clear of
  // the trees. ROUND 5 (Worker E) — ENTERABLE (see below), and MOVED:
  // the parked cars in city-parked.js sit ON three of the old spots
  // — (10,-88) on MOBILE SHOP, (-10,-70) on PHARMACY, (-10,88) on
  // JUICE BAR — even though their comments claim to be "clear of"
  // those shops (the cars' 4.1 m length was never measured against
  // the 3.5 m kiosks). A parked car is a solid collider AND a visible
  // mesh, so it blocked the door and filled the interior. The cars
  // themselves are not ours to move (city-parked.js), so the shops
  // moved to the nearest tower-gap slots verified free (0.5 m margin)
  // against every collider in the built world: PHARMACY -72 -> -88
  // (west), MOBILE SHOP -88 -> -72 (east) — the two swap z-slots —
  // and JUICE BAR (-10.5,88) -> (10.5,87) (east, same south-end gap,
  // 1 m along, side flipped). BAKERY (10.5,72) did not move: its
  // neighbour car at (10,68) clears it by 0.17 m.
  // ENTERABLE, like the mall clothes shop: the old solid 2.5 x 3.5 m
  // ROUND 5 (Worker E) — ENTERABLE, like the mall clothes shop: the
  // old solid 2.5 x 3.5 m box is a HOLLOW SHELL now (face wall in 3
  // pieces around a real 1.3 m door gap at z +0.2..+1.5, back + side
  // walls, floor slab), with an open glass door leaf swung inward, a
  // counter + till against the back wall, a shelf of goods on the
  // north side wall, and the gabled roof + glass + awning + step +
  // sign kept exactly as before. Interior walkable space is
  // ~2.2 x 3.2 m (player r 0.45 fits with room to reach the counter).
  // Colliders are the wall pieces + the counter — the doorway gap
  // stays OPEN, so no world.js split is needed (unlike the mall).
  // Cost per shop: shell 6 boxes + floor + counter + till + shelf +
  // 3 shelf goods + 2 counter goods + open leaf = 15 boxes = 180
  // tris (the solid box it replaces was 12), 0 new meshes — every
  // piece goes through bucketAdd into existing materials.
  // Each shop sells one item (see STREET_SHOP_ITEMS in missions.js):
  // BAKERY bread 20, PHARMACY medicine 30, MOBILE SHOP phone credit
  // 50, JUICE BAR juice 15. Buy zones for the coordinator (interior
  // centres, r 1.2): BAKERY (10.5, 72), PHARMACY (-10.5, -88),
  // MOBILE SHOP (10.5, -72), JUICE BAR (10.5, 87).
  const shopDefs = [
    { x: 10.5, z: 72, face: '-x', text: 'BAKERY', color: '#ffd27a', sub: 'FRESH BREAD', id: 'bakery', itemId: 'bread' },
    { x: -10.5, z: -88, face: '+x', text: 'PHARMACY', color: '#00e5ff', sub: 'OPEN 24 HRS', id: 'pharmacy', itemId: 'medicine' },
    { x: 10.5, z: -72, face: '-x', text: 'MOBILE SHOP', color: '#ff2d95', sub: 'REPAIR', id: 'mobile-shop', itemId: 'phone-credit' },
    { x: 10.5, z: 87, face: '-x', text: 'JUICE BAR', color: '#21e04c', sub: 'FRESH JUICE', id: 'juice-bar', itemId: 'juice' },
  ];
  const streetShops = [];
  for (const s of shopDefs) {
    const fx = s.face === '-x' ? -1.28 : 1.28; // face-wall x offset (door/glass plane)
    const fry = s.face === '-x' ? -Math.PI / 2 : Math.PI / 2;
    const dir = s.face === '-x' ? -1 : 1; // +1 = face is +x side
    const faceX = s.x + dir * 1.25;        // face-wall centre x
    const backX = s.x - dir * 1.25;        // back-wall centre x
    const WALL = 0.15; // wall thickness (m)
    // --- Hollow shell (shopKioskMat, same material as the old box) ---
    // Face wall, 3 pieces around the door gap (z +0.2..+1.5, 1.3 m):
    // segment A (north of the door), segment B (south sliver), lintel.
    bucketAdd(shopKioskMat, boxGeo, xform(faceX, 1.5, s.z - 0.775, 0, WALL, 3, 1.95),
      { castShadow: true, receiveShadow: true });
    bucketAdd(shopKioskMat, boxGeo, xform(faceX, 1.5, s.z + 1.625, 0, WALL, 3, 0.25),
      { castShadow: true, receiveShadow: true });
    bucketAdd(shopKioskMat, boxGeo, xform(faceX, 2.5, s.z + 0.85, 0, WALL, 1, 1.3),
      { castShadow: true, receiveShadow: true });
    // Back wall (full) + side walls (north / south).
    bucketAdd(shopKioskMat, boxGeo, xform(backX, 1.5, s.z, 0, WALL, 3, 3.5),
      { castShadow: true, receiveShadow: true });
    for (const sz of [s.z - 1.675, s.z + 1.675]) {
      bucketAdd(shopKioskMat, boxGeo, xform(s.x, 1.5, sz, 0, 2.35, 3, WALL),
        { castShadow: true, receiveShadow: true });
    }
    // Floor slab (mall floor material, like the mall shop room).
    bucketAdd(mallFloorMat, boxGeo, xform(s.x, 0.05, s.z, 0, 2.5, 0.1, 3.5),
      { receiveShadow: true });
    // Gabled mini-roof (red tile) + glass shopfront + step (as before).
    bucketAdd(M.roofMat, prismGeo, xform(s.x, 3.27, s.z, 0, 1.79, 0.53, 4.1),
      { castShadow: true });
    bucketAdd(shopGlassMat, shopFrontGeo, xform(s.x + fx, 1.4, s.z - 0.85, fry));
    // Open glass door leaf, swung inward (mall pattern): a thin glass
    // box just inside the door gap's north edge, running back into
    // the shop — the doorway itself stays open, no closed door plane.
    bucketAdd(shopGlassMat, boxGeo,
      xform(faceX - dir * 0.55, 1.0, s.z + 0.3, 0, 1.0, 1.9, 0.08),
      { castShadow: true });
    bucketAdd(houseStepMat, boxGeo,
      xform(s.x + (s.face === '-x' ? -1.45 : 1.45), 0.09, s.z + 0.85, 0, 0.5, 0.18, 1.2),
      { receiveShadow: true });
    bucketAdd(shopAwningMat, shopAwningGeo,
      xform(s.x + (s.face === '-x' ? -1.4 : 1.4), 3.1, s.z, 0, 1, 1, 1, -Math.PI / 2 + 0.3, 0));
    const sx = s.face === '-x' ? s.x - 1.45 : s.x + 1.45;
    bucketSign(s.text, s.color, sx, 3.9, s.z, fry, 3.2, s.sub);
    // --- Interior: counter + till against the back wall (the entry
    // lane through the door stays clear), shelf + goods on the north
    // side wall, goods on the counter. ---
    const counterX = s.x - dir * 0.95;
    bucketAdd(stallCounterMat, boxGeo, xform(counterX, 0.55, s.z, 0, 0.6, 1.1, 1.2),
      { castShadow: true });
    // ROUND 13 (W32 PS-8): real cash register on each counter (replaces
    // the boxy till); food dressing on the bakery + juice counters.
    placeFurniture(group, 'assets/furniture/register-cash.glb', counterX, 1.1, s.z - 0.3, Math.PI / 2);
    if (s.id === 'bakery') placeFurniture(group, 'assets/props/food-bread.glb', counterX, 1.1, s.z + 0.3, 0);
    if (s.id === 'juice') {
      placeFurniture(group, 'assets/props/food-ice-cream.glb', counterX, 1.1, s.z + 0.3, 0);
      placeFurniture(group, 'assets/props/food-fruit-set.glb', counterX, 1.1, s.z + 0.3, 0);
    }
    bucketAdd(housePorchMat, boxGeo, xform(s.x, 1.2, s.z - 1.5, 0, 1.4, 0.08, 0.5));
    for (let k = 0; k < 3; k++) {
      bucketAdd(stallGoodsMats[(k + 2) % stallGoodsMats.length], boxGeo,
        xform(s.x - 0.45 + k * 0.45, 1.38, s.z - 1.5, 0, 0.35, 0.28, 0.4));
    }
    // --- Split colliders: wall pieces + counter; the door gap
    // (z +0.2..+1.5 on the face wall) stays OPEN. ---
    const hw = WALL / 2;
    addCollider(faceX - hw, faceX + hw, s.z - 1.75, s.z + 0.2);   // face wall A
    addCollider(faceX - hw, faceX + hw, s.z + 1.5, s.z + 1.75);   // face wall B
    addCollider(backX - hw, backX + hw, s.z - 1.75, s.z + 1.75);  // back wall
    addCollider(s.x - 1.25, s.x + 1.25, s.z - 1.75, s.z - 1.6);   // north wall
    addCollider(s.x - 1.25, s.x + 1.25, s.z + 1.6, s.z + 1.75);   // south wall
    addCollider(counterX - 0.3, counterX + 0.3, s.z - 0.6, s.z + 0.6); // counter
    streetShops.push({
      id: s.id, name: s.text, itemId: s.itemId,
      x: s.x, z: s.z, face: s.face,
      door: { x: faceX, z: s.z + 0.85 },
      interior: { x: s.x, z: s.z, r: 1.2 },
    });
    counts.streetShops++;
  }

  // --- Chimney smoke mesh (ROUND 12 W14) — one InstancedMesh for all
  // pot chimneys (3 puffs each), 1 draw call. Built here, after every
  // house has recorded its chimney top. update() above animates it.
  {
    const smokeCount = chimneyTops.length * PUFFS_PER_CHIMNEY;
    const smokeGeo = new T.SphereGeometry(0.35, 6, 5);
    const smokeMat = new T.MeshBasicMaterial({
      color: 0xdfe8ee, transparent: true, opacity: 0.30, depthWrite: false,
    });
    smokeMesh = new T.InstancedMesh(smokeGeo, smokeMat, Math.max(1, smokeCount));
    smokeMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    smokeMesh.frustumCulled = false; // instances rise above the base bounds
    smokeMesh.userData.isChimneySmoke = true;
    group.add(smokeMesh);
    counts.r33GlbBuildings = r33GlbCount; // ROUND 33 (W02): real Vinish buildings placed (0 = all procedural fallback)
    counts.chimneys = chimneyTops.length;
    counts.smokePuffs = smokeCount;
    update(0, 0); // place every puff once so frame 0 is never a clump
  }

  return {
    colliders,
    counts,
    // ROUND 12 (W14): chimney smoke animation (world.js update loop
    // calls update(); setAnimationEnabled() is the Low-tier switch).
    update,
    setAnimationEnabled,
    smokeMesh, // InstancedMesh — harness/debug
    chimneyTops, // [{x, y, z}] pot-chimney tops — harness/debug
    facadeBases: FACADE_BASES,
    facadeMats, // Step A integration: world.js drives these with day/night
    lightWarmShare: LIGHT_WARM / FACADE_BASES.length,
    streetShops, // ROUND 5: per-shop id / item / door / interior zone
  };
}
