// ============================================================================
// Grand City Chase — GRAND LAKE (Worker R14-W10, Round 14)
// ----------------------------------------------------------------------------
//   import { buildLake } from './city-lake.js';
//   buildLake(ctx) -> {
//     colliders, tris, meshes, lake, pois, update(dt, elapsed) }
//
// SITE (surveyed 3 Dec 2026, probe-r14-w10-lakesite.mjs — 1,826 colliders):
//   centre (-120, 268), water 70 m (x) x 34 m (z): x -155..-85, z 251..285.
//   ZERO existing colliders, terrainHeight 0.0 everywhere on a 10 m grid.
//   The far-shore town blocks end at z 246 (5 m north of the lake) and
//   the south ring road runs z 295..305 (10 m south) — the lake sits in
//   the empty south strip, reachable on foot from the bridge landing
//   via the far-shore strip (z 238..246). Nothing else lives here: no
//   district, road, river, building or prop touches the rect.
//
// WATER: the same look as the river/sea — ctx.tex.waterTexture(),
// 0x2e7fa8, opacity 0.92, y 0.07 (RIVER_WATER_Y), scrolling slowly.
// The lake is BLOCKED to walking (same pattern as the sea/river AABBs),
// except a 3 m jetty corridor on the north bank so the player can walk
// out onto the wooden fishing jetty and watch the fish. The fish
// themselves live in city-animals.js (FISH group 'lake', 4 fish).
//
// ANIMATION: scrolling water texture + swaying reeds (no new lights,
// no new textures). The jetty is visual-only like the beach piers
// (deck y 0.3, no collider — the player walks through at y 0).
// ============================================================================

import * as THREE from 'three';

export const LAKE = {
  cx: -120, cz: 268,
  x0: -155, x1: -85, z0: 251, z1: 285,
  waterY: 0.07,
  name: 'Grand Lake', nameUr: 'گرینڈ جھیل',
};
// Jetty corridor (walkable): x -121.5..-118.5, z 251..258.
export const LAKE_JETTY = { x: -120, z0: 250, z1: 258, deckY: 0.3 };

export function buildLake(ctx) {
  const T = ctx.THREE;
  const { group } = ctx;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function addCol(minX, maxX, minZ, maxZ, extra) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
      ...(extra || {}),
    });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2;
    separateMeshes++;
  }
  function part(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    tris += triOf(geo);
    separateMeshes++;
    return m;
  }
  const unitBox = new T.BoxGeometry(1, 1, 1);
  function box(parent, mat, sx, sy, sz, x, y, z, ry = 0, rx = 0, rz = 0) {
    const g = unitBox.clone();
    g.scale(sx, sy, sz);
    return part(parent, g, mat, x, y, z, ry, rx, rz);
  }

  /* ---------- Own materials (same water as the river) ---------- */
  const waterTex = ctx.tex.waterTexture();
  waterTex.wrapS = waterTex.wrapT = T.RepeatWrapping;
  const waterMat = new T.MeshStandardMaterial({
    map: waterTex, color: 0x2e7fa8, transparent: true, opacity: 0.92,
    roughness: 0.15, metalness: 0.35, side: T.DoubleSide,
  });
  const bedMat = new T.MeshStandardMaterial({ color: 0x1a2e22, roughness: 1 });
  const sandMat = new T.MeshStandardMaterial({ color: 0xcbb98a, roughness: 1 });
  const reedMat = new T.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.95, side: T.DoubleSide });
  const rockMat = new T.MeshStandardMaterial({ color: 0x7a7a74, roughness: 1, flatShading: true });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const woodLightMat = new T.MeshStandardMaterial({ color: 0x9a7a52, roughness: 0.8 });

  const W = LAKE.x1 - LAKE.x0; // 70
  const D = LAKE.z1 - LAKE.z0; // 34

  /* ---------- Sand bank ring + bed + water surface ---------- */
  const bankGeo = new T.PlaneGeometry(W + 6, D + 6);
  bankGeo.rotateX(-Math.PI / 2);
  const bank = new T.Mesh(bankGeo, sandMat);
  bank.position.set(LAKE.cx, 0.03, LAKE.cz);
  bank.receiveShadow = true;
  group.add(bank);
  tris += triOf(bankGeo); separateMeshes++;

  const bedGeo = new T.PlaneGeometry(W, D);
  bedGeo.rotateX(-Math.PI / 2);
  const bed = new T.Mesh(bedGeo, bedMat);
  bed.position.set(LAKE.cx, 0.015, LAKE.cz);
  group.add(bed);
  tris += triOf(bedGeo); separateMeshes++;

  const waterGeo = new T.PlaneGeometry(W, D, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new T.Mesh(waterGeo, waterMat);
  water.position.set(LAKE.cx, LAKE.waterY, LAKE.cz);
  water.receiveShadow = true;
  group.add(water);
  tris += triOf(waterGeo); separateMeshes++;

  /* ---------- Water blocking (jetty corridor left open) ---------- */
  addCol(LAKE.x0, -121.5, LAKE.z0, LAKE.z1, { water: true }); // west of the jetty — ROUND 15 (W12 — R14 §4-18): flat water, never a 34 m air wall
  addCol(-118.5, LAKE.x1, LAKE.z0, LAKE.z1, { water: true }); // east of the jetty
  addCol(-121.5, -118.5, 258, LAKE.z1, { water: true });      // south of the jetty end

  /* ---------- Reeds (4 clusters on the banks, swaying) ---------- */
  const reeds = [];
  const reedGeo = new T.ConeGeometry(0.09, 1.6, 5);
  for (const [rx, rz] of [[-150, 256], [-148, 280], [-92, 258], [-90, 280], [-135, 283], [-105, 254]]) {
    for (let i = 0; i < 4; i++) {
      const x = rx + (i % 2) * 0.9 - 0.45 + (i > 1 ? 0.4 : 0);
      const z = rz + Math.floor(i / 2) * 0.8;
      const r = part(group, reedGeo, reedMat, x, 0.8, z, 0, 0, (i % 3 - 1) * 0.08);
      r.castShadow = false;
      reeds.push({ mesh: r, phase: i * 1.3 + rx });
    }
  }

  /* ---------- Boulders on the banks (collide) ---------- */
  const boulderGeo = new T.IcosahedronGeometry(1, 0);
  for (const [bx, bz, s] of [[-152, 268, 1.1], [-88, 272, 0.9], [-140, 252.5, 0.8], [-100, 283.5, 1.0], [-130, 284, 0.7], [-95, 254, 0.8]]) {
    const b = part(group, boulderGeo, rockMat, bx, 0.3 * s, bz);
    b.scale.set(s, s * 0.7, s);
    addCol(bx - s, bx + s, bz - s, bz + s);
  }

  /* ---------- Fishing jetty (north bank -> z 258) + sign ---------- */
  for (let i = 0; i < 4; i++) {
    const g = unitBox.clone();
    g.scale(2.6, 0.12, 1.6);
    const p = part(group, g, woodLightMat, LAKE_JETTY.x, LAKE_JETTY.deckY, 251.5 + i * 1.7);
    p.receiveShadow = true;
  }
  for (const [px, pz] of [[-121.2, 252], [-118.8, 252], [-121.2, 257.5], [-118.8, 257.5]]) {
    part(group, new T.CylinderGeometry(0.09, 0.11, 0.9, 6), woodMat, px, 0.45, pz);
  }
  // Sign posts (collide) + sign facing the approach from the north.
  for (const px of [-122.6, -117.4]) {
    const g = unitBox.clone();
    g.scale(0.16, 2.6, 0.16);
    part(group, g, woodMat, px, 1.3, 249.5);
    addCol(px - 0.15, px + 0.15, 249.35, 249.65);
  }
  sign('GRAND LAKE', '#00e5ff', -120, 2.9, 249.5, Math.PI, 6, 'مچھلی کا تالاب • FISHING');

  const pois = [
    { name: 'Grand Lake', nameUr: 'گرینڈ جھیل', x: LAKE.cx, z: LAKE.cz, icon: '🎣' },
    { name: 'Lake Jetty', nameUr: 'جھیل کا گھاٹ', x: LAKE_JETTY.x, z: 254, icon: '🎣' },
  ];

  return {
    colliders,
    tris: Math.round(tris),
    meshes: { separate: separateMeshes },
    lake: { ...LAKE, jetty: { ...LAKE_JETTY } },
    waterMat, // ROUND 14 (W10): moon registers it like the river water
    pois,
    update(dt, elapsed = 0) {
      // Same scroll rates as the river/sea — the water never sits still.
      waterTex.offset.x = (elapsed * 0.008) % 1;
      waterTex.offset.y = (elapsed * 0.005) % 1;
      for (const r of reeds) {
        r.mesh.rotation.z = 0.06 * Math.sin(elapsed * 0.8 + r.phase);
      }
    },
  };
}
