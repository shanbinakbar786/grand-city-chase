/**
 * Grand City Chase — SHOP GOODS (Round 13, W28)
 * ==================================================
 * Real 3D goods inside the 4 Shop Row shops (city-terrain.js buildTerrain:
 * GRAND BAKERY / WATER / TEA SHOP / GROCERY, x 176..252, z 12..28), so
 * the shops SHOW what they sell when the player walks in — and the
 * player can BUY it there (buying itself lives in missions.js W9:
 * SHOP_ROW_ZONES / getShopRowPrompt / buyShopRowItem; the index.html
 * wiring patch spec is in r13-w28-notes.md, PATCH SPEC B).
 *
 *   export function buildShopGoods(ctx) -> {
 *     colliders, tris, meshes, materials, counts, items, glow }
 *
 * WHAT EACH SHOP GETS (all real 3D props, no flat pictures, generic /
 * unbranded only — Play Store policy):
 *   BAKERY  — east-wall bread rack (3 boards): 4 oval loaves, 7 buns,
 *             3 baguettes; 2 cake stands ON the counter (plate + stem +
 *             cake + frosting + cherry). The old box loaves on the west
 *             shelves stay untouched.
 *   WATER   — east-wall bottle shelf (2 boards): 10 water bottles
 *             (cylinder body + neck + cap, translucent blue/green);
 *             2 big floor jugs by the tank; 2 bottles on the counter.
 *   TEA     — west-wall shelf: 4 cups with saucers + handles, 2 teapots
 *             (sphere body + spout + lid + handle), 3 tea boxes; 1 teapot
 *             + 1 cup on the counter; round table with 2 cups.
 *   GROCERY — west-wall fruit crates (3): oranges, apples, carrots +
 *             greens (spheres + cones, not boxes); east-wall shelf with
 *             6 bottles + 3 jars; 3 cans on the counter.
 *   EVERY shop — one warm additive floor-glow quad (merged, 1 draw
 *   call): the cheap "interior light" trick, same pattern as the
 *   lamp-pool / neon-streak planes in world.js (no new real light —
 *   the 4-light budget is untouched).
 *
 * 3D REALISM BAR (owner standing rule, 2 Dec ~23:31 PKT — EVERYTHING
 * REAL-WORLD-LIKE, no boxy/placeholder-looking thing ships): a loaf
 * is an ellipsoid (scaled sphere, varied yaw so no two look cloned),
 * a baguette a capsule, a bottle a body + neck + cap + LABEL BAND
 * (real bottled water has a label), a jug the same at large scale,
 * a cup a tapered cylinder + torus handle + saucer, a teapot a sphere
 * body + tilted spout + lid + knob + handle, fruit are spheres with
 * STEMS, carrots are cones, cans are cylinders with a SILVER TOP RIM,
 * cakes are cylinders + frosting + cherry on a marble stand. Boxes
 * are used ONLY where the real thing IS a box (tea packets, crates,
 * shelf boards, furniture). Nothing here is a coloured box
 * pretending to be a loaf/bottle/cup.
 *   Downloaded real assets: CONSIDERED, NOT USED for these goods —
 *   the game's locked art direction is premium low-poly (a photoreal
 *   GLB would clash, not match); free photoreal food GLBs are scarce,
 *   large and licence-mixed; and no visual verification is possible
 *   tonight (sibling Chrome busy, goods not yet wired live), so a
 *   downloaded asset could not be verified to the bar. The shaped
 *   procedural props read as the real thing at game camera distance.
 *   The re-check verdicts for the PRE-EXISTING boxy props in the Shop
 *   Row are in r13-w28-notes.md (REALISM RE-CHECK table).
 *
 * PLACEMENT RULES (proven in check-r13-w28-shops.mjs):
 *   - Every new floor collider is checked against ALL 1,315 world
 *     colliders (no overlap with walls, counters, shelves, tanks).
 *   - NO new collider lies inside any buy zone (centre (cx,20) r=4)
 *     or inside any door corridor (door x ±2, z 11..14.5), so the
 *     player can always walk in and stand at the counter.
 *   - Goods sit ON a real surface (shelf board / counter top / crate
 *     top / table top); every item records its support + supportY.
 *   - Shelves/racks hug the side walls; the door -> counter lane
 *     (x cx±2, z 12..20) stays completely clear.
 *
 * BUDGET (measured by check-r13-w28-shops.mjs, not estimated): 199
 * meshes, 8,764 tris total (incl. 8 glow tris), 19 bucket materials =
 * 16 NEW draw calls (wood / metal / marble are the world's shared
 * materials, so that furniture folds into the EXISTING buckets — 0 new
 * draw calls for it). All static, so the world.js merge pass
 * (flushMerges) folds the bucketed parts into the existing merged
 * meshes; only the glow quad stays a separate mesh (its material is
 * additive + vertex-coloured, so it cannot share a bucket). Quality
 * scaling is untouched: these are ordinary MeshStandardMaterials, so
 * applyEnvScale / Low-tier env kill apply to them exactly like every
 * other material, and no animation runs on Low (there is no animation
 * here at all).
 *
 * WIRING (coordinator — see r13-w28-notes.md, PATCH SPEC A):
 *   import { buildShopGoods } from './city-shopgoods.js';   (world.js)
 *   const shopGoodsResult = buildShopGoods(ctx);            (after
 *     buildTerrain(ctx), chunk 13 — BEFORE flushMerges)
 *   allColliders.push(...shopGoodsResult.colliders);
 *   ... expose as `shopGoods: shopGoodsResult` on the return object.
 * Nothing else in world.js changes. No index.html change for the
 * goods themselves (only PATCH SPEC B, the buy wiring).
 */
import * as THREE from 'three';

/* Per-shop layout — exported so the harness can check the exact rects
   without parsing this file. Coordinates are world (x, z) metres. */
export const SHOP_GOODS_LAYOUT = Object.freeze({
  bakery: {
    cx: 185, x0: 176, x1: 194, z0: 12, z1: 28, doorX: 185,
    rack: { minX: 192.6, maxX: 193.4, minZ: 14.7, maxZ: 21.3 },
  },
  water: {
    cx: 206, x0: 198, x1: 214, z0: 12, z1: 28, doorX: 206,
    shelf: { minX: 212.6, maxX: 213.4, minZ: 13.9, maxZ: 21.1 },
    jugs: [
      { minX: 212.6, maxX: 213.2, minZ: 22.1, maxZ: 22.7 },
      { minX: 211.2, maxX: 211.8, minZ: 22.1, maxZ: 22.7 },
    ],
  },
  tea: {
    cx: 225, x0: 218, x1: 232, z0: 12, z1: 28, doorX: 225,
    shelf: { minX: 218.5, maxX: 219.3, minZ: 14.9, maxZ: 22.1 },
    table: { minX: 228.9, maxX: 230.1, minZ: 14.9, maxZ: 16.1 },
  },
  grocery: {
    cx: 244, x0: 236, x1: 252, z0: 12, z1: 28, doorX: 244,
    crates: [
      { minX: 236.6, maxX: 237.8, minZ: 14.0, maxZ: 15.2 },
      { minX: 236.6, maxX: 237.8, minZ: 18.4, maxZ: 19.6 },
      { minX: 236.6, maxX: 237.8, minZ: 23.0, maxZ: 24.2 },
    ],
    shelf: { minX: 250.6, maxX: 251.4, minZ: 14.9, maxZ: 21.1 },
  },
});

export function buildShopGoods(ctx) {
  const T = ctx.THREE || THREE;
  const group = ctx.group;
  const boxGeo = ctx.boxGeo || new T.BoxGeometry(1, 1, 1);
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const bucketMats = new Set();
  const colliders = [];
  const items = []; // { shop, kind, x, y, z, support, supportY }
  const counts = {
    bakery: { loaves: 0, buns: 0, baguettes: 0, cakes: 0, cakeStands: 0 },
    water: { bottles: 0, jugs: 0 },
    tea: { cups: 0, teapots: 0, teaBoxes: 0 },
    grocery: { crates: 0, fruit: 0, carrots: 0, bottles: 0, jars: 0, cans: 0 },
  };
  let tris = 0;
  let meshes = 0;

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  // Same matrix helper as world.js xform(): (x,y,z, rotY, sx,sy,sz, rotX, rotZ).
  function xform(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const e = new T.Euler(rx, ry, rz);
    const q = new T.Quaternion().setFromEuler(e);
    return new T.Matrix4().compose(
      new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz));
  }
  // Static part: into the world's merge bucket when available (0 new
  // draw calls for that material), else a separate mesh in ctx.group
  // (harness / standalone path — same positions, same counts).
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    meshes++;
    if (bucketAdd) {
      bucketMats.add(mat);
      bucketAdd(mat, geo, matrix, opts);
    } else {
      const m = new T.Mesh(geo, mat);
      m.applyMatrix4(matrix);
      if (opts && opts.castShadow) m.castShadow = true;
      if (opts && opts.receiveShadow) m.receiveShadow = true;
      group.add(m);
    }
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function note(shop, kind, x, y, z, support, supportY) {
    items.push({ shop, kind, x, y, z, support, supportY });
  }

  /* ---------- Materials (own set; envMapIntensity 0.5-0.7 so the
     HDRI de-milking from R9 holds — goods read warm, not sky-washed.
     Shared wood/metal/marble come from ctx when the world built them,
     so the furniture folds into the existing buckets (0 new draw
     calls); standalone/harness runs fall back to local copies. ---- */
  const shared = (ctx.mats && ctx.mats.surfaceMats) || {};
  const woodMat = shared.wood || new T.MeshStandardMaterial({ color: 0xa8825c, roughness: 0.8, envMapIntensity: 0.4 });
  const metalMat = shared.metal || new T.MeshStandardMaterial({ color: 0x9aa09a, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.7 });
  const marbleMat = shared.marble || new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05, envMapIntensity: 0.7 });
  const crustMat = new T.MeshStandardMaterial({ color: 0xc98d4a, roughness: 0.85, envMapIntensity: 0.5 }); // loaf crust
  const paleMat = new T.MeshStandardMaterial({ color: 0xe8c98f, roughness: 0.9, envMapIntensity: 0.5 }); // buns
  const cakePinkMat = new T.MeshStandardMaterial({ color: 0xff6fa5, roughness: 0.7, envMapIntensity: 0.5 });
  const cakeCreamMat = new T.MeshStandardMaterial({ color: 0xfff2cc, roughness: 0.7, envMapIntensity: 0.5 });
  const cakeChocMat = new T.MeshStandardMaterial({ color: 0x7a4a21, roughness: 0.7, envMapIntensity: 0.5 });
  const cherryMat = new T.MeshStandardMaterial({ color: 0xc40000, roughness: 0.4, envMapIntensity: 0.6 });
  const bottleBlueMat = new T.MeshStandardMaterial({ color: 0x3a9bff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.65, envMapIntensity: 1.0 });
  const bottleGreenMat = new T.MeshStandardMaterial({ color: 0x2a9a5a, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.65, envMapIntensity: 1.0 });
  const capMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.5, envMapIntensity: 0.6 });
  const ceramicMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.35, envMapIntensity: 0.6 }); // cups / teapots
  const teaBoxGreenMat = new T.MeshStandardMaterial({ color: 0x2a6a3a, roughness: 0.8, envMapIntensity: 0.5 });
  const teaBoxRedMat = new T.MeshStandardMaterial({ color: 0xa82828, roughness: 0.8, envMapIntensity: 0.5 });
  const orangeMat = new T.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.6, envMapIntensity: 0.5 });
  const appleRedMat = new T.MeshStandardMaterial({ color: 0xc40000, roughness: 0.55, envMapIntensity: 0.5 });
  const appleGreenMat = new T.MeshStandardMaterial({ color: 0x3a9a2a, roughness: 0.55, envMapIntensity: 0.5 });
  const carrotMat = new T.MeshStandardMaterial({ color: 0xe86a1a, roughness: 0.7, envMapIntensity: 0.5 });

  /* ---------- Shared geometries (low segment counts — goods are
     small on screen; a bottle at 2 m is ~40 px tall). ------------ */
  const loafGeo = new T.SphereGeometry(1, 10, 6); // scaled (0.30, 0.22, 0.55)
  const bunGeo = new T.SphereGeometry(1, 8, 6); // scaled (0.16, 0.12, 0.16)
  const baguetteGeo = new T.CapsuleGeometry(0.09, 0.7, 4, 8); // axis Y -> rotX 90 = along Z
  const cakeGeo = new T.CylinderGeometry(1, 1, 1, 12); // scaled per cake
  const plateGeo = new T.CylinderGeometry(1, 1, 1, 12); // cake stands / table tops
  const stemGeo = new T.CylinderGeometry(1, 1, 1, 8);
  const bottleBodyGeo = new T.CylinderGeometry(1, 1, 1, 10); // scaled (0.09, 0.55, 0.09)
  const bottleNeckGeo = new T.CylinderGeometry(0.035, 0.05, 0.12, 6);
  const bottleCapGeo = new T.CylinderGeometry(0.04, 0.04, 0.06, 6);
  const jugBodyGeo = new T.CylinderGeometry(0.28, 0.28, 0.7, 12);
  const jugNeckGeo = new T.CylinderGeometry(0.09, 0.14, 0.16, 8);
  const jugCapGeo = new T.CylinderGeometry(0.1, 0.1, 0.07, 8);
  const cupBodyGeo = new T.CylinderGeometry(0.09, 0.07, 0.16, 10);
  const saucerGeo = new T.CylinderGeometry(0.13, 0.13, 0.02, 12);
  const handleGeo = new T.TorusGeometry(0.05, 0.012, 5, 8);
  const teapotBodyGeo = new T.SphereGeometry(1, 10, 8); // scaled (0.22, 0.18, 0.22)
  const spoutGeo = new T.CylinderGeometry(0.02, 0.05, 0.24, 6);
  const lidGeo = new T.CylinderGeometry(0.07, 0.09, 0.04, 8);
  const jarGeo = new T.CylinderGeometry(0.16, 0.16, 0.34, 10);
  const jarLidGeo = new T.CylinderGeometry(0.17, 0.17, 0.05, 10);
  const fruitGeo = new T.SphereGeometry(1, 8, 6); // scaled r 0.09-0.11
  const fruitStemGeo = new T.CylinderGeometry(1, 1, 1, 5); // fruit stems, scaled (0.012, 0.07, 0.012)
  const labelGeo = new T.CylinderGeometry(1, 1, 1, 8); // bottle/jug label bands
  const rimGeo = new T.CylinderGeometry(1, 1, 1, 8); // can top rims
  const knobGeo = new T.SphereGeometry(1, 6, 4); // teapot lid knobs
  const carrotGeo = new T.ConeGeometry(0.05, 0.32, 8);
  const canGeo = new T.CylinderGeometry(0.09, 0.09, 0.22, 10);

  const SH = { castShadow: true };

  /* ---------- Small prop builders (each records its item) ---------- */
  function loaf(shop, x, y, z, support, supportY, rotY = 0) {
    // Oval loaf, long axis along Z (fits the 0.7 m deep board).
    // rotY varies per loaf so no two look cloned.
    add(crustMat, loafGeo, xform(x, y + 0.22, z, rotY, 0.30, 0.22, 0.55), SH);
    note(shop, 'loaf', x, y + 0.22, z, support, supportY);
    counts[shop].loaves++;
  }
  function bun(shop, x, y, z, support, supportY) {
    add(paleMat, bunGeo, xform(x, y + 0.12, z, 0, 0.16, 0.12, 0.16), SH);
    note(shop, 'bun', x, y + 0.12, z, support, supportY);
    counts[shop].buns++;
  }
  function baguette(shop, x, y, z, support, supportY) {
    add(crustMat, baguetteGeo, xform(x, y + 0.09, z, 0, 1, 1, 1, Math.PI / 2, 0), SH);
    note(shop, 'baguette', x, y + 0.09, z, support, supportY);
    counts[shop].baguettes++;
  }
  function cakeOnStand(shop, x, z, cakeMat, support, supportY) {
    // Counter top is supportY (1.1): base + stem + plate + cake +
    // frosting + cherry. Plate r 0.35, cake r 0.30 h 0.28.
    add(marbleMat, plateGeo, xform(x, supportY + 0.02, z, 0, 0.12, 0.04, 0.12), SH); // base
    add(metalMat, stemGeo, xform(x, supportY + 0.16, z, 0, 0.04, 0.24, 0.04), SH); // stem
    add(marbleMat, plateGeo, xform(x, supportY + 0.30, z, 0, 0.35, 0.05, 0.35), SH); // plate
    add(cakeMat, cakeGeo, xform(x, supportY + 0.465, z, 0, 0.30, 0.28, 0.30), SH); // cake
    add(cakeCreamMat, cakeGeo, xform(x, supportY + 0.63, z, 0, 0.31, 0.09, 0.31), SH); // frosting
    add(cherryMat, bunGeo, xform(x, supportY + 0.72, z, 0, 0.05, 0.05, 0.05), SH); // cherry
    note(shop, 'cake', x, supportY + 0.465, z, support, supportY);
    counts[shop].cakes++;
    counts[shop].cakeStands++;
  }
  function bottle(shop, x, y, z, mat, support, supportY) {
    // Body + neck + cap + label band (real bottled water has a label).
    add(mat, bottleBodyGeo, xform(x, y + 0.275, z, 0, 0.09, 0.55, 0.09), SH);
    add(mat, bottleNeckGeo, xform(x, y + 0.60, z, 0, 1, 1, 1), SH);
    add(capMat, bottleCapGeo, xform(x, y + 0.685, z, 0, 1, 1, 1), SH);
    add(capMat, labelGeo, xform(x, y + 0.28, z, 0, 0.095, 0.22, 0.095), SH);
    note(shop, 'bottle', x, y + 0.275, z, support, supportY);
    counts[shop].bottles++;
  }
  function jug(shop, x, z, support, supportY) {
    add(bottleBlueMat, jugBodyGeo, xform(x, supportY + 0.35, z, 0, 1, 1, 1), SH);
    add(bottleBlueMat, jugNeckGeo, xform(x, supportY + 0.78, z, 0, 1, 1, 1), SH);
    add(capMat, jugCapGeo, xform(x, supportY + 0.885, z, 0, 1, 1, 1), SH);
    add(capMat, labelGeo, xform(x, supportY + 0.35, z, 0, 0.29, 0.25, 0.29), SH);
    note(shop, 'jug', x, supportY + 0.35, z, support, supportY);
    counts[shop].jugs++;
  }
  function cup(shop, x, y, z, support, supportY) {
    add(ceramicMat, saucerGeo, xform(x, y + 0.01, z, 0, 1, 1, 1), SH);
    add(ceramicMat, cupBodyGeo, xform(x, y + 0.10, z, 0, 1, 1, 1), SH);
    add(ceramicMat, handleGeo, xform(x + 0.10, y + 0.10, z, 0, 1, 1, 1), SH);
    note(shop, 'cup', x, y + 0.10, z, support, supportY);
    counts[shop].cups++;
  }
  function teapot(shop, x, y, z, support, supportY) {
    add(ceramicMat, teapotBodyGeo, xform(x, y + 0.18, z, 0, 0.22, 0.18, 0.22), SH);
    add(ceramicMat, spoutGeo, xform(x + 0.22, y + 0.20, z, 0, 1, 1, 1, 0, -0.9), SH);
    add(ceramicMat, lidGeo, xform(x, y + 0.37, z, 0, 1, 1, 1), SH);
    add(ceramicMat, knobGeo, xform(x, y + 0.41, z, 0, 0.035, 0.035, 0.035), SH);
    add(ceramicMat, handleGeo, xform(x - 0.21, y + 0.20, z, 0, 1.2, 1.2, 1.2), SH);
    note(shop, 'teapot', x, y + 0.18, z, support, supportY);
    counts[shop].teapots++;
  }
  function teaBox(shop, x, y, z, mat, support, supportY) {
    // A tea packet IS a box — the one place a box is the right shape.
    add(mat, boxGeo, xform(x, y + 0.09, z, 0, 0.30, 0.18, 0.20), SH);
    note(shop, 'teaBox', x, y + 0.09, z, support, supportY);
    counts[shop].teaBoxes++;
  }
  function jar(shop, x, y, z, support, supportY) {
    add(bottleGreenMat, jarGeo, xform(x, y + 0.17, z, 0, 1, 1, 1), SH);
    add(capMat, jarLidGeo, xform(x, y + 0.36, z, 0, 1, 1, 1), SH);
    note(shop, 'jar', x, y + 0.17, z, support, supportY);
    counts[shop].jars++;
  }
  function can(shop, x, y, z, mat, support, supportY) {
    add(mat, canGeo, xform(x, y + 0.11, z, 0, 1, 1, 1), SH);
    add(metalMat, rimGeo, xform(x, y + 0.21, z, 0, 0.092, 0.02, 0.092), SH); // silver top rim
    note(shop, 'can', x, y + 0.11, z, support, supportY);
    counts[shop].cans++;
  }
  function fruitWithStem(shop, mat, x, y, z, support, supportY) {
    add(mat, fruitGeo, xform(x, y, z, 0, 0.10, 0.10, 0.10), SH);
    add(cakeChocMat, fruitStemGeo, xform(x, y + 0.09, z, 0, 0.012, 0.07, 0.012, 0, 0.2), SH);
    note(shop, 'fruit', x, y, z, support, supportY);
    counts[shop].fruit++;
  }
  // Shelf rack: 2 uprights + 3 boards. Boards are thin boxes; their
  // top surfaces are the supports the goods sit on.
  function rack(cx, zCentre, zLen, boardYs) {
    const x = cx;
    for (const dz of [-zLen / 2 + 0.1, zLen / 2 - 0.1]) {
      add(woodMat, boxGeo, xform(x, 1.15, zCentre + dz, 0, 0.08, 2.3, 0.08), SH);
    }
    const tops = [];
    for (const by of boardYs) {
      add(woodMat, boxGeo, xform(x, by, zCentre, 0, 0.7, 0.08, zLen), SH);
      tops.push(Math.round((by + 0.04) * 100) / 100);
    }
    return tops; // board top surfaces, low -> high
  }

  /* ================= BAKERY (cx 185) ================= */
  // East-wall bread rack (x 193.0, z 14.8..21.2) + 2 cake stands on
  // the counter (counter top y 1.1; baskets at x 183 / 187 stay clear).
  {
    const L = SHOP_GOODS_LAYOUT.bakery;
    const tops = rack(193.0, 18.0, 6.4, [0.75, 1.5, 2.25]);
    const loafYaws = [0.15, -0.2, 0.1, -0.12];
    [15.8, 17.2, 18.6, 20.0].forEach((z, i) => loaf('bakery', 193.0, tops[0], z, 'rack-board-1', tops[0], loafYaws[i]));
    for (const z of [15.6, 16.9, 18.2, 19.5, 20.8]) bun('bakery', 193.0, tops[1], z, 'rack-board-2', tops[1]);
    for (const z of [15.8, 17.6, 19.4]) baguette('bakery', 193.0, tops[2], z, 'rack-board-3', tops[2]);
    for (const z of [20.6]) bun('bakery', 193.0, tops[2], z, 'rack-board-3', tops[2]);
    cakeOnStand('bakery', 184.4, 21, cakePinkMat, 'counter', 1.1);
    cakeOnStand('bakery', 185.6, 21, cakeChocMat, 'counter', 1.1);
    addCol(L.rack.minX, L.rack.maxX, L.rack.minZ, L.rack.maxZ);
  }

  /* ================= WATER (cx 206) ================= */
  // East-wall bottle shelf (x 213.0, z 14..21) + 2 floor jugs by the
  // yard tank (z 22.4, clear of the tank collider z >= 23.2) + 2
  // bottles on the counter (top y 1.1).
  {
    const L = SHOP_GOODS_LAYOUT.water;
    const tops = rack(213.0, 17.5, 7.0, [0.8, 1.6]);
    for (const z of [14.8, 16.4, 18.0, 19.6]) bottle('water', 213.0, tops[0], z, bottleBlueMat, 'shelf-board-1', tops[0]);
    for (const z of [15.2, 16.8, 18.4, 20.0]) bottle('water', 213.0, tops[1], z, bottleGreenMat, 'shelf-board-2', tops[1]);
    jug('water', 212.9, 22.4, 'floor', 0);
    jug('water', 211.5, 22.4, 'floor', 0);
    bottle('water', 207.4, 1.1, 21, bottleBlueMat, 'counter', 1.1);
    bottle('water', 207.9, 1.1, 21, bottleBlueMat, 'counter', 1.1);
    addCol(L.shelf.minX, L.shelf.maxX, L.shelf.minZ, L.shelf.maxZ);
    for (const j of L.jugs) addCol(j.minX, j.maxX, j.minZ, j.maxZ);
  }

  /* ================= TEA SHOP (cx 225) ================= */
  // West-wall shelf (x 218.9, z 15..22): cups + teapots + tea boxes.
  // Teapot + cup on the counter (kettle at x 224 stays clear).
  // Round table (229.5, 15.5) with 2 cups.
  {
    const L = SHOP_GOODS_LAYOUT.tea;
    const tops = rack(218.9, 18.5, 7.0, [0.8, 1.6]);
    for (const z of [15.6, 17.0, 18.4, 19.8]) cup('tea', 218.9, tops[0], z, 'shelf-board-1', tops[0]);
    teapot('tea', 218.9, tops[1], 16.2, 'shelf-board-2', tops[1]);
    teaBox('tea', 218.9, tops[1], 17.6, teaBoxGreenMat, 'shelf-board-2', tops[1]);
    teapot('tea', 218.9, tops[1], 19.0, 'shelf-board-2', tops[1]);
    teaBox('tea', 218.9, tops[1], 20.4, teaBoxRedMat, 'shelf-board-2', tops[1]);
    teaBox('tea', 218.9, tops[1], 21.2, teaBoxGreenMat, 'shelf-board-2', tops[1]);
    teapot('tea', 222.6, 1.1, 21, 'counter', 1.1);
    cup('tea', 223.4, 1.1, 21, 'counter', 1.1);
    // Round table: top + leg + base, 2 cups on top (top y 0.75).
    add(woodMat, plateGeo, xform(229.5, 0.75, 15.5, 0, 0.6, 0.06, 0.6), SH);
    add(woodMat, stemGeo, xform(229.5, 0.38, 15.5, 0, 0.06, 0.72, 0.06), SH);
    add(woodMat, plateGeo, xform(229.5, 0.03, 15.5, 0, 0.25, 0.06, 0.25), SH);
    cup('tea', 229.2, 0.78, 15.3, 'table', 0.78);
    cup('tea', 229.8, 0.78, 15.7, 'table', 0.78);
    addCol(L.shelf.minX, L.shelf.maxX, L.shelf.minZ, L.shelf.maxZ);
    addCol(L.table.minX, L.table.maxX, L.table.minZ, L.table.maxZ);
  }

  /* ================= GROCERY (cx 244) ================= */
  // West-wall fruit crates (x 237.2): oranges / apples / carrots.
  // East-wall shelf (x 251.0): bottles + jars. 3 cans on the counter.
  {
    const L = SHOP_GOODS_LAYOUT.grocery;
    const crateDefs = [
      { z: 14.6, fruit: orangeMat, kind: 'fruit' },
      { z: 19.0, fruit: null, kind: 'mixed' }, // red + green apples
      { z: 23.6, fruit: null, kind: 'carrots' }, // carrots + greens
    ];
    for (const c of crateDefs) {
      add(woodMat, boxGeo, xform(237.2, 0.25, c.z, 0, 1.1, 0.5, 1.1), SH);
      addCol(236.6, 237.8, c.z - 0.6, c.z + 0.6);
      counts.grocery.crates++;
    }
    // Crate 1 — oranges (5 spheres with stems on the crate top).
    for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [0, 0], [-0.25, 0.25], [0.25, 0.25]]) {
      fruitWithStem('grocery', orangeMat, 237.2 + dx, 0.59, 14.6 + dz, 'crate-1', 0.5);
    }
    // Crate 2 — apples, red + green mixed.
    const appleSpots = [[-0.25, -0.25, appleRedMat], [0.25, -0.25, appleGreenMat], [0, 0, appleRedMat], [-0.25, 0.25, appleGreenMat], [0.25, 0.25, appleRedMat]];
    for (const [dx, dz, mat] of appleSpots) {
      fruitWithStem('grocery', mat, 237.2 + dx, 0.59, 19.0 + dz, 'crate-2', 0.5);
    }
    // Crate 3 — carrots (cones lying flat) + 2 green veg spheres.
    for (const [dz, ry] of [[-0.25, 0.3], [0.0, -0.4], [0.25, 0.9]]) {
      add(carrotMat, carrotGeo, xform(237.2, 0.56, 23.6 + dz, ry, 1, 1, 1, 0, Math.PI / 2), SH);
      note('grocery', 'carrot', 237.2, 0.56, 23.6 + dz, 'crate-3', 0.5);
      counts.grocery.carrots++;
    }
    for (const [dx, dz] of [[-0.25, 0.0], [0.25, 0.0]]) {
      fruitWithStem('grocery', appleGreenMat, 237.2 + dx, 0.59, 23.6 + dz, 'crate-3', 0.5);
    }
    const tops = rack(251.0, 18.0, 6.0, [0.8, 1.6]);
    for (const z of [15.4, 16.9, 18.4, 19.9]) bottle('grocery', 251.0, tops[0], z, bottleBlueMat, 'shelf-board-1', tops[0]);
    jar('grocery', 251.0, tops[1], 15.8, 'shelf-board-2', tops[1]);
    bottle('grocery', 251.0, tops[1], 16.8, bottleGreenMat, 'shelf-board-2', tops[1]);
    jar('grocery', 251.0, tops[1], 17.8, 'shelf-board-2', tops[1]);
    bottle('grocery', 251.0, tops[1], 18.8, bottleGreenMat, 'shelf-board-2', tops[1]);
    jar('grocery', 251.0, tops[1], 19.8, 'shelf-board-2', tops[1]);
    can('grocery', 242.3, 1.1, 21, appleRedMat, 'counter', 1.1);
    can('grocery', 243.1, 1.1, 21, appleGreenMat, 'counter', 1.1);
    can('grocery', 243.9, 1.1, 21, orangeMat, 'counter', 1.1);
    addCol(L.shelf.minX, L.shelf.maxX, L.shelf.minZ, L.shelf.maxZ);
  }

  /* ---------- Warm floor glow (1 merged mesh, 1 draw call) ----------
     One additive quad per shop floor (12 x 8 m, centred on the buy
     zone), vertex-coloured warm gold, opacity 0.14 — the same cheap
     "light spilling on the floor" trick as the lamp pools / neon
     streaks in world.js. No real light, no per-frame cost. y = 0.12
     sits above the shop floor top (0.10) and below every good. */
  let glowTris = 0;
  let glowMesh = null;
  {
    const positions = [];
    const colors = [];
    const indices = [];
    const gold = [1.0, 0.72, 0.35];
    let v = 0;
    for (const key of ['bakery', 'water', 'tea', 'grocery']) {
      const L = SHOP_GOODS_LAYOUT[key];
      const cx = L.cx, cz = 20;
      const hw = 6, hd = 4;
      positions.push(cx - hw, 0.12, cz - hd, cx + hw, 0.12, cz - hd, cx + hw, 0.12, cz + hd, cx - hw, 0.12, cz + hd);
      for (let i = 0; i < 4; i++) colors.push(gold[0], gold[1], gold[2]);
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(positions), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(colors), 3));
    g.setIndex(indices);
    glowTris = indices.length / 3;
    const glowMat = new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.14,
      blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    glowMesh = new T.Mesh(g, glowMat);
    glowMesh.renderOrder = 1; // above the floor, below goods/counters
    glowMesh.name = 'ShopGoodsGlow';
    group.add(glowMesh);
    meshes++;
  }

  const materials = [...bucketMats].map((m) => ({
    color: m.color ? '#' + m.color.getHexString() : null,
    envMapIntensity: m.envMapIntensity,
    transparent: !!m.transparent,
  }));

  return {
    colliders,
    tris: Math.round(tris + glowTris),
    meshes,
    materials,
    bucketMaterialCount: bucketMats.size,
    counts,
    items,
    glow: { tris: glowTris, meshes: 1 },
  };
}
