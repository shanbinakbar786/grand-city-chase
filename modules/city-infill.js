/**
 * Grand City Chase — CITY INFILL (W28B, R28 overnight empty-places)
 * ================================================================
 * Fills verified-empty street-frontage plots citywide with real,
 * licence-recorded GLB houses (same CORE assets R27 used around
 * Greater Iqbal Park — no new download, no new sw.js CORE entry,
 * no CREDITS change needed: lowpoly.download townhouse/apartment/
 * villa, royalty-free for commercial in-game use, already credited;
 * Vinish decimated trees, CC BY 4.0, already credited).
 *
 *   export function buildInfill(ctx) -> { colliders, counts, tris,
 *     bucketTris, glbTris, spots } (tris = bucket + GLB, R28I fix)
 *
 * Siting (headless collider-density audit 5 Dec 2026, see
 * gcc-r5-harness/r28b-empty-places-notes.md): 15 houses in 5
 * frontage clusters, each on a plot with 0 existing colliders,
 * clear of roads/ring roads, river, sea/beach, both airports +
 * destination runways and their approach lines, spawns, mission
 * targets, Minar park + R27 surroundings, City Park, cricket
 * ground, cinema, farm, forest, lake and the (not yet sited)
 * second-park parcel — south-half parcels are deliberately left
 * alone for W28A. Houses are spaced 24-28 m apart with open gaps
 * between plots, so no walking/driving route is walled off.
 *
 * Perf: GLBs load in the background via placeFurniture (cached,
 * already in sw.js CORE — no boot block); colliders register
 * synchronously. Boundary walls/gates/hedges/plot pads are
 * bucketAdd boxes (merged, ~0 extra draw calls). No new lights,
 * no per-frame work, no update() needed. Model tri counts:
 * villa 4,716 / townhouse 7,016 / apartment-dec8000 8,282 /
 * dec2500 tree 2,499 — all under the ~10k decimation bar.
 *
 * Door convention (village/R27): ry=0 door faces south (+z),
 * ry=PI north, ry=PI/2 east, ry=-PI/2 west. Collider halves match
 * the R27 surrounding-house precedent for the same files/scales.
 */

import { placeFurniture } from './city-furniture.js';

// [file, x, z, rotY, scale, halfW, halfD, cluster]
export const INFILL_SPOTS = [
  // A: north of north ring road, east band (faces south to ring road).
  //    Empty rect x 10..250, z -400..-310; metro viaduct z=-410 clear.
  ['assets/ets2/lowpoly-villa.glb', 44, -322, 0, 0.8, 6, 5, 'A-north-ring-east'],
  ['assets/ets2/lowpoly-townhouse.glb', 68, -322, 0, 0.62, 6, 5, 'A-north-ring-east'],
  ['assets/ets2/lowpoly-villa.glb', 92, -322, 0, 0.8, 6, 5, 'A-north-ring-east'],
  // B: north-central, south of north ring road (faces north to it).
  //    Empty rect x 10..80, z -280..-190 (village ends z=-186).
  ['assets/ets2/lowpoly-townhouse.glb', 24, -282, Math.PI, 0.62, 6, 5, 'B-north-central'],
  ['assets/ets2/lowpoly-apartment-dec8000.glb', 48, -282, Math.PI, 0.58, 6, 5, 'B-north-central'],
  ['assets/ets2/lowpoly-villa.glb', 72, -282, Math.PI, 0.8, 6, 5, 'B-north-central'],
  // C: east-inner, between cinema (z -140..-110) and shop row
  //    (x 176..252, z 12..28); faces south to EW avenue.
  //    Empty rect x 170..290, z -90..-30; mountains x>=312 clear.
  ['assets/ets2/lowpoly-villa.glb', 200, -52, 0, 0.8, 6, 5, 'C-east-inner'],
  ['assets/ets2/lowpoly-townhouse.glb', 228, -52, 0, 0.62, 6, 5, 'C-east-inner'],
  ['assets/ets2/lowpoly-apartment-dec8000.glb', 256, -52, 0, 0.58, 6, 5, 'C-east-inner'],
  // D: west of west ring road (faces east to it). Empty rect
  //    x -400..-310, z 70..220; rail viaduct x=-410, W runway
  //    strip x -388..-376 z -42..42 + south approach all clear.
  ['assets/ets2/lowpoly-villa.glb', -322, 112, Math.PI / 2, 0.8, 6, 5, 'D-west-frontage'],
  ['assets/ets2/lowpoly-townhouse.glb', -322, 140, Math.PI / 2, 0.62, 6, 5, 'D-west-frontage'],
  ['assets/ets2/lowpoly-villa.glb', -322, 168, Math.PI / 2, 0.8, 6, 5, 'D-west-frontage'],
  // E: east of east ring road, south of port (faces west to it).
  //    Empty rect x 330..430, z 70..300 (frontage strip used only);
  //    stadium x<=330 z>=200 and SE runway approach x=382 clear.
  ['assets/ets2/lowpoly-townhouse.glb', 322, 104, -Math.PI / 2, 0.62, 6, 5, 'E-east-frontage'],
  ['assets/ets2/lowpoly-villa.glb', 322, 132, -Math.PI / 2, 0.8, 6, 5, 'E-east-frontage'],
  ['assets/ets2/lowpoly-apartment-dec8000.glb', 322, 160, -Math.PI / 2, 0.58, 6, 5, 'E-east-frontage'],
];

const TREE_FILES = [
  'assets/trees/vinish-maple-dec2500.glb', // in sw.js CORE (R27)
  'assets/trees/vinish-oak-dec2500.glb',   // in sw.js CORE (R27)
];

export function buildInfill(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const group = ctx.group;
  const colliders = [];
  let boxes = 0;
  let tris = 0; // bucket-box tris only; GLB tris tracked separately
  let glbTris = 0;
  const GLB_TRIS = { 'lowpoly-villa.glb': 4716, 'lowpoly-townhouse.glb': 7016,
    'lowpoly-apartment-dec8000.glb': 8282 };

  const wallMat = new T.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.9 });
  const gateMat = new T.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.4 });
  const hedgeMat = new T.MeshStandardMaterial({ color: 0x2f7a33, roughness: 1 });
  const padMat = new T.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 1 });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += 12;
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }

  let buildings = 0;
  let trees = 0;
  INFILL_SPOTS.forEach(([file, bx, bz, ry, scale, halfW, halfD], i) => {
    // Real GLB house, background-loaded from the shared cache.
    placeFurniture(group, file, bx, 0, bz, ry, scale);
    glbTris += GLB_TRIS[file.split('/').pop()] || 0;
    const rotated = Math.abs(Math.sin(ry)) > 0.5;
    const hw = rotated ? halfD : halfW;
    const hd = rotated ? halfW : halfD;
    addCol(bx - hw, bx + hw, bz - hd, bz + hd);
    buildings += 1;

    // Paved plot pad (visual only, no collider — walkable).
    addBox(padMat, bx, 0.03, bz, hw * 2 + 5, 0.06, hd * 2 + 5, 0);

    // Boundary wall + gate + pillars on the street-facing frontage
    // (R27 Building Design 1 pattern). Wall colliders leave the
    // 3.4 m gate gap open so the plot stays enterable on foot.
    const fx = Math.sin(ry), fz = Math.cos(ry); // facing dir (to street)
    const front = (rotated ? hw : hd) + 1.6;
    const wx = bx + fx * front, wz = bz + fz * front;
    const wallLen = (rotated ? hd : hw) * 2 + 2;
    const segLen = (wallLen - 3.4) / 2;
    for (const sgn of [-1, 1]) {
      const off = sgn * (3.4 / 2 + segLen / 2);
      const sx = rotated ? wx : wx + off;
      const sz = rotated ? wz + off : wz;
      addBox(wallMat, sx, 0.85, sz, rotated ? 0.35 : segLen, 1.7, rotated ? segLen : 0.35);
      addCol(
        sx - (rotated ? 0.18 : segLen / 2), sx + (rotated ? 0.18 : segLen / 2),
        sz - (rotated ? segLen / 2 : 0.18), sz + (rotated ? segLen / 2 : 0.18),
      );
      const px = rotated ? wx : wx + sgn * 2.0;
      const pz = rotated ? wz + sgn * 2.0 : wz;
      addBox(wallMat, px, 1.05, pz, 0.55, 2.1, 0.55);
    }
    // Gate leaf, closed look but no collider (player slips through
    // the gap like R27 bungalow gates).
    addBox(gateMat, wx, 0.95, wz, rotated ? 0.42 : 3.4, 1.9, rotated ? 3.4 : 0.42);

    // Side hedges (visual only).
    for (const sgn of [-1, 1]) {
      const hx = rotated ? bx : bx + sgn * (hw + 1.2);
      const hz = rotated ? bz + sgn * (hd + 1.2) : bz;
      addBox(hedgeMat, hx, 0.55, hz,
        rotated ? hw * 2 : 0.7, 1.1, rotated ? 0.7 : hd * 2);
    }

    // Real GLB tree beside every other house (perf budget).
    if (i % 2 === 0) {
      const tx = bx + (rotated ? 0 : hw + 2.6);
      const tz = bz + (rotated ? hd + 2.6 : 0);
      placeFurniture(group, TREE_FILES[(i / 2) % TREE_FILES.length], tx, 0, tz, bx * 0.01 + bz * 0.007, 0.5);
      glbTris += 2499; // dec2500 tree
      addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
      trees += 1;
    }
  });

  return {
    colliders,
    counts: { buildings, trees, boxes, colliders: colliders.length },
    tris: tris + glbTris, bucketTris: tris, glbTris,
    spots: INFILL_SPOTS.map(([file, x, z, ry, , , , cluster]) => ({ file, x, z, ry, cluster })),
  };
}
