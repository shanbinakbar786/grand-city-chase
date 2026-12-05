/**
 * Grand City Chase — LEISURE LOCATIONS (Worker W7, Round 12)
 * ==========================================================
 * Cinema + park + bazaar extras. All three sites were verified empty
 * in code (and by aerial CDP survey) before building.
 *
 *   CINEMA 'Grand Star Cinema' — x 230..270, z -140..-110 (40x30). Front
 *     faces south (+z) onto the z=-100 ring road (2 m gap to the
 *     sidewalk). ENTERABLE: rich lobby (ticket counter + glass doors,
 *     concession stand with popcorn/soda, framed fictional posters,
 *     rope queue, carpet) + screen hall (big screen playing the film,
 *     4 rows x 6 real seats, centre aisle, curtains, wall panels).
 *     Marquee 'GRAND STAR / CINEMA' sign + poster boards on the front
 *     face. Clear of the runway (ends x 190) + terminal (145,-186) +
 *     plane park spot (182,-150).
 *   R15F W19: premium rebuild — name 'Grand Star Cinema'; ticket gate
 *     at the hall door (Normal 30 / VIP 80 coins, VIP = front-row
 *     gold-trim seats); the screen plays assets/logo-intro.mp4 (the
 *     game's own intro film) as a looping video texture while the
 *     player sits; seated audience watches with the player.
 *   PARK 'City Park' — x 155..195, z -285..-245 (40x40). West edge
 *     6 m from the airport link road (x 141..149); north edge 10 m
 *     from the north ring road; east edge 6 m from the cricket west
 *     wall (x 201). Grass + crossing paths + centre plaza + hedge fence
 *     with west + north entrances + playground (swings, slide, seesaw)
 *     + benches + trees + lamps + flower beds + 'CITY PARK' arch sign.
 *   BAZAAR EXTRAS — the bazaar itself already exists (Rounds 3/8:
 *     12 stalls with awnings + goods, 'BAZAAR' gantry, BIG MARKET HALL
 *     at (-125,53)). Extras here are only 2 fruit carts in the walking
 *     lane + 2 goods sacks by the hall door, to make the street feel
 *     busier. Keeper/shopper spots are EXPORTED for W1.
 *
 *   export function buildLeisure(ctx) -> {
 *     colliders, tris, meshes, facadeMats,
 *     leisure: { cinema, park, bazaar } }
 *   export const CINEMA_NPC_SPOTS / PARK_NPC_SPOTS / BAZAAR_NPC_SPOTS
 *
 * NPC spots are EXPORTED for W1 — this module places NO people
 * (city-people.js is not ours). All spots were checked walkable (not
 * inside any collider) in the harness. No new lights. Static geometry
 * in buckets; signs via ctx.addSign. Offline, no sign-in.
 */

import { brickFacadeTexture } from './city-shared.js';
import { placeFurniture } from './city-furniture.js'; // ROUND 13 (W32): real park / cart GLBs

// Tri counts: box 12, plane 2, cylinder(n seg) 4n, circle(n) n,
// icosahedron(0) 20.
export function buildLeisure(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const M = ctx.mats;

  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();

  function triOf(g) {
    return (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo);
    bucketMats.add(mat);
    bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2; // the addSign plane
    separateMeshes++;
  }

  /* ---------- Own materials ---------- */
  function ownFacade(painter, base, litRatio) {
    const t = painter(base, litRatio);
    return new T.MeshStandardMaterial({
      map: t, emissiveMap: t.userData.emissiveMap || t, emissive: 0xffffff,
      emissiveIntensity: 0.85, roughness: 1.0, envMapIntensity: 0.45, metalness: 0,
      normalMap: t.userData.normalMap || null,
      roughnessMap: t.userData.roughnessMap || null,
    });
  }
  const cinemaFacadeMat = ownFacade(brickFacadeTexture, '#8a5a48', 0.6); // warm brick cinema
  const facadeMats = [cinemaFacadeMat];
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.5 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const roofMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
  const carpetMat = new T.MeshStandardMaterial({ color: 0x5a1a1a, roughness: 0.95 });
  const seatRedMat = new T.MeshStandardMaterial({ color: 0xa01818, roughness: 0.7 });
  const screenMat = new T.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.4, emissive: 0x666666 });
  // R15F W19: screenMat is legacy (R12 flicker screen) — the screen is
  // now the dedicated video-texture mesh below. Kept in the return for
  // harness/debug compat; the flicker update is retired.
  const counterMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.7 });
  // R15F W19 — "Grand Star Cinema" premium rebuild. Richer materials for
  // the lobby + hall: velvet seats, gold trim, curtains, brass, glass.
  const cushionMat = new T.MeshStandardMaterial({ color: 0xc02020, roughness: 0.85 });
  const armMat = new T.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.6 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7 });
  const curtainMat = new T.MeshStandardMaterial({ color: 0x7a1010, roughness: 1 });
  const panelMat = new T.MeshStandardMaterial({ color: 0x4a0f0f, roughness: 0.95 });
  const brassMat = new T.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.8 });
  const glassMat = new T.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35 });
  const ropeMat = new T.MeshStandardMaterial({ color: 0xa01818, roughness: 0.9 });
  const ceilingMat = new T.MeshStandardMaterial({ color: 0x1a1214, roughness: 0.95 });
  const aisleLightMat = new T.MeshStandardMaterial({ color: 0x332211, emissive: 0xffd27a, emissiveIntensity: 1.6, roughness: 0.6 });
  const downlightMat = new T.MeshBasicMaterial({ color: 0xffe6b0 });
  const popcornMat = new T.MeshStandardMaterial({ color: 0xd81f2a, roughness: 0.8 });
  const popcornPuffMat = new T.MeshStandardMaterial({ color: 0xfff6d8, roughness: 1 });
  const sodaMat = new T.MeshStandardMaterial({ color: 0x00a0c8, roughness: 0.6 });
  // R15F W19 — film + door state (assigned in the CINEMA section below;
  // update() only runs after buildLeisure returns, so TDZ is safe).
  let screenMesh = null; // dedicated mesh — the video texture cannot live in a merged bucket
  let filmVideo = null; // lazy <video> (browser only; node harness has no real video)
  let filmTexture = null;
  let filmPlaying = false;
  let filmMuted = true;
  let frontDoorL = null, frontDoorR = null, hallDoorL = null, hallDoorR = null;
  let frontDoorsTarget = 0, hallDoorsTarget = 0; // 0 = closed, 1 = open
  let frontDoorsOpen01 = 0, hallDoorsOpen01 = 0; // lerped 0..1
  let animEnabled = true;
  // R15F W19 — fictional poster art, drawn on canvas from the game's own
  // palette. NO real films, NO real names, NO downloaded images: the four
  // titles are invented for this cinema (two already hung on the front as
  // signs since R12). Node harness canvas is a no-op stub — safe there.
  function posterTexture(title, sub, c1, c2, motif) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 768;
    const g = cv.getContext('2d');
    if (!g) return null;
    const grad = g.createLinearGradient(0, 0, 0, 768);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
    g.save();
    if (motif === 'skyline') {
      g.fillStyle = '#ffd27a';
      g.beginPath(); g.arc(400, 130, 55, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#120a18';
      const heights = [300, 420, 260, 480, 340, 400, 280];
      let bx = 20;
      for (const h of heights) { g.fillRect(bx, 620 - h, 62, h); bx += 68; }
      g.fillStyle = '#ffd27a';
      for (let i = 0; i < 40; i++) g.fillRect(30 + ((i * 53) % 440), 260 + ((i * 97) % 320), 7, 9);
    } else if (motif === 'chase') {
      g.fillStyle = '#1a1a22'; g.fillRect(0, 480, 512, 288);
      g.fillStyle = '#ffd27a';
      for (let i = 0; i < 5; i++) g.fillRect(30 + i * 100, 600, 60, 10);
      g.fillStyle = '#e01818';
      g.beginPath(); g.roundRect ? g.roundRect(96, 420, 320, 90, 24) : g.rect(96, 420, 320, 90); g.fill();
      g.fillStyle = '#7dd7ff'; g.fillRect(150, 385, 200, 50);
      g.fillStyle = '#111111';
      g.beginPath(); g.arc(160, 515, 34, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(352, 515, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i++) g.fillRect(40 + i * 70, 200 + (i % 2) * 26, 46, 6);
    } else if (motif === 'space') {
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 60; i++) { const sx = (i * 89) % 512, sy = (i * 131) % 500; g.fillRect(sx, sy, 4, 4); }
      g.fillStyle = '#ff5e78';
      g.beginPath(); g.arc(256, 330, 120, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffd27a'; g.lineWidth = 12;
      g.beginPath(); g.ellipse(256, 330, 180, 42, -0.35, 0, Math.PI * 2); g.stroke();
    } else { // 'race' — chequered flag band + car silhouette
      for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) {
        g.fillStyle = (r + c) % 2 ? '#111111' : '#ffffff';
        g.fillRect(c * 64, 150 + r * 64, 64, 64);
      }
      g.fillStyle = '#ffd27a';
      g.beginPath(); g.roundRect ? g.roundRect(86, 430, 340, 90, 24) : g.rect(86, 430, 340, 90); g.fill();
      g.fillStyle = '#111111';
      g.beginPath(); g.arc(155, 525, 34, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(357, 525, 34, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // Gold frame line + title + NOW SHOWING strip.
    g.strokeStyle = '#d8a928'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 752);
    g.fillStyle = '#000000'; g.globalAlpha = 0.45; g.fillRect(0, 560, 512, 208); g.globalAlpha = 1;
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 54px Arial';
    const words = String(title).split(' ');
    const lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (t.length > 12 && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    lines.forEach((ln, i) => g.fillText(ln, 256, 606 + i * 58 - (lines.length - 1) * 26));
    g.fillStyle = '#ffd27a'; g.font = 'bold 30px Arial';
    g.fillText('★ NOW SHOWING ★', 256, 716);
    g.fillStyle = '#ffffff'; g.font = '22px Arial';
    g.fillText(sub || 'GRAND STAR CINEMA', 256, 44);
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  // R15F W19 — the old R12 screen flicker is retired: the screen is now
  // the film (video texture). update() now drives the door swing + a
  // gentle aisle-light pulse. setAnimationEnabled is the Low-tier switch.
  function update(dt, elapsed) {
    const k = 1 - Math.exp(-4 * Math.max(0, dt || 0.016));
    if (frontDoorL) {
      frontDoorsOpen01 += (frontDoorsTarget - frontDoorsOpen01) * k;
      const a = frontDoorsOpen01 * 1.85;
      frontDoorL.rotation.y = a; frontDoorR.rotation.y = -a;
    }
    if (hallDoorL) {
      hallDoorsOpen01 += (hallDoorsTarget - hallDoorsOpen01) * k;
      const a = hallDoorsOpen01 * 1.85;
      hallDoorL.rotation.y = a; hallDoorR.rotation.y = -a; // swing north, into the hall
    }
    if (animEnabled) {
      const t = elapsed || 0;
      aisleLightMat.emissiveIntensity = 1.5 + 0.25 * Math.sin(t * 2.1);
    }
  }
  function setAnimationEnabled(on) {
    animEnabled = !!on;
    if (!animEnabled) aisleLightMat.emissiveIntensity = 1.5;
  }
  // R15F W19 — film API (called from index.html). The video element is
  // created lazily so the node harness (no real <video>) never touches it.
  function ensureFilmVideo() {
    if (filmVideo) return filmVideo;
    try {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const v = document.createElement('video');
      if (typeof v.play !== 'function') return null; // node stub — no real video
      v.src = 'assets/logo-intro.mp4'; // the game's OWN intro film, 10 s — no copyright risk
      v.loop = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.preload = 'auto'; v.muted = filmMuted; v.volume = 0.8;
      v.disablePictureInPicture = true; v.controls = false;
      filmVideo = v;
      return v;
    } catch (e) { return null; }
  }
  function playFilm() {
    const v = ensureFilmVideo();
    if (!v || !screenMesh) return { ok: false, reason: v ? 'no-screen' : 'no-video' };
    try {
      if (!filmTexture) {
        filmTexture = new T.VideoTexture(v);
        filmTexture.colorSpace = T.SRGBColorSpace;
        screenMesh.material.map = filmTexture;
        screenMesh.material.color.set(0xffffff);
        screenMesh.material.needsUpdate = true;
      }
      v.muted = filmMuted;
      try { v.currentTime = 0; } catch (e) {}
      const p = v.play();
      if (p && typeof p.catch === 'function') p.catch(() => { filmPlaying = false; });
      filmPlaying = true;
      return { ok: true };
    } catch (e) { return { ok: false, reason: 'play-threw:' + (e && e.message ? e.message : '?') }; }
  }
  function stopFilm() {
    filmPlaying = false;
    try { if (filmVideo) { filmVideo.pause(); filmVideo.currentTime = 0; } } catch (e) {}
    return { ok: true };
  }
  function setFilmMuted(muted) {
    filmMuted = !!muted;
    try { if (filmVideo) filmVideo.muted = filmMuted; } catch (e) {}
  }
  function getFilmState() {
    let t = null, dur = null, ready = null, paused = null;
    try {
      if (filmVideo) {
        t = (typeof filmVideo.currentTime === 'number') ? filmVideo.currentTime : null;
        dur = (typeof filmVideo.duration === 'number') ? filmVideo.duration : null;
        ready = (typeof filmVideo.readyState === 'number') ? filmVideo.readyState : null;
        paused = (typeof filmVideo.paused === 'boolean') ? filmVideo.paused : null;
      }
    } catch (e) {}
    return { playing: filmPlaying, currentTime: t, duration: dur, readyState: ready, paused, muted: filmMuted, hasTexture: !!filmTexture };
  }
  function setFrontDoorsOpen(open) { frontDoorsTarget = open ? 1 : 0; }
  function setHallDoorsOpen(open) { hallDoorsTarget = open ? 1 : 0; }
  function getDoorState() {
    return { front: +frontDoorsOpen01.toFixed(2), hall: +hallDoorsOpen01.toFixed(2), frontOpen: frontDoorsTarget === 1, hallOpen: hallDoorsTarget === 1 };
  }
  const grassMat = new T.MeshStandardMaterial({ color: 0x4a8f3f, roughness: 0.95 });
  const pavingMat = new T.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 0.9 });
  const hedgeMat = new T.MeshStandardMaterial({ color: 0x2a5a2a, roughness: 0.95 });
  const slideMat = new T.MeshStandardMaterial({ color: 0x1a5cff, roughness: 0.5, metalness: 0.2 });
  const swingMat = new T.MeshStandardMaterial({ color: 0xffc400, roughness: 0.6 });
  const flowerMats = [0xff6fa5, 0xffc400, 0x9a6aff].map(
    (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  // R15F W9: the bazaar "goods sacks" were plain red 0.7 m BOXES
  // (goodsMats on boxGeo) — a coloured box pretending to be a sack.
  // Sacks are now squashed spheres + tied necks in burlap tan, merged
  // in the same buckets (same draw calls, +~80 tris/sack).
  const sackMat = new T.MeshStandardMaterial({ color: 0xb59a6b, roughness: 1 });
  const sackGeo = new T.SphereGeometry(0.42, 8, 6);
  const sackTieGeo = new T.ConeGeometry(0.13, 0.26, 6);

  /* ---------- Shared local geometries ---------- */
  const trunkGeo = new T.CylinderGeometry(0.18, 0.26, 2.4, 6);
  const leafGeo = new T.IcosahedronGeometry(1.7, 0); // non-indexed: ONLY
  // icosahedrons ever go in the treeLeafMat bucket.
  const poleGeo = new T.CylinderGeometry(0.09, 0.12, 5.2, 6);

  // ROUND 13 (W29 Phase 1): addTree retired — the park/cricket trees are real GLBs now (see below).
  function addLamp(x, z) {
    add(M.lampPoleMat, poleGeo, xform(x, 2.6, z), { castShadow: true });
    add(M.lampHeadMat, M.lampHeadGeo, xform(x, 5.15, z));
    add(M.poolMat, M.poolGeo, xform(x, 0.04, z, 0, 1, 1, 1, -Math.PI / 2, 0));
    addCol(x - 0.3, x + 0.3, z - 0.3, z + 0.3); // pole
  }
  // Bench: seat + backrest + legs, facing rotY (backrest on local -z).
  function addBench(x, z, rotY) {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    add(M.houseWallMats[0], boxGeo, xform(x, 0.45, z, rotY, 1.8, 0.12, 0.5), { castShadow: true });
    add(M.houseWallMats[0], boxGeo, xform(x - Math.sin(rotY) * -0.22, 0.8, z - Math.cos(rotY) * 0.22, rotY, 1.8, 0.6, 0.1), { castShadow: true });
    for (const o of [-0.75, 0.75]) {
      add(M.poleMat, boxGeo, xform(x + Math.cos(rotY) * o, 0.22, z - Math.sin(rotY) * o, rotY, 0.1, 0.45, 0.45));
    }
    addCol(x - (c * 0.95 + s * 0.3), x + (c * 0.95 + s * 0.3),
      z - (s * 0.95 + c * 0.3), z + (s * 0.95 + c * 0.3));
  }

  /* ================= CINEMA (230..270, -140..-110) ================= */
  // Outer walls h 9, 0.6 thick. Front (z=-110) has the 3 m door gap
  // (x 248.5..251.5) with a lintel above it (y 3.5..9 — NO collider:
  // colliders are 2D, the player walks UNDER the lintel).
  add(cinemaFacadeMat, boxGeo, xform(239.25, 4.5, -110, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(230, 248.5, -110.3, -109.7); // front wall, west of the door
  add(cinemaFacadeMat, boxGeo, xform(260.75, 4.5, -110, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(251.5, 270, -110.3, -109.7); // front wall, east of the door
  add(cinemaFacadeMat, boxGeo, xform(250, 6.25, -110, 0, 3, 5.5, 0.6), { castShadow: true }); // lintel
  add(cinemaFacadeMat, boxGeo, xform(250, 4.5, -140, 0, 40, 9, 0.6), { castShadow: true });
  addCol(230, 270, -140.3, -139.7); // back wall
  add(cinemaFacadeMat, boxGeo, xform(230, 4.5, -125, 0, 0.6, 9, 30), { castShadow: true });
  addCol(229.7, 230.3, -140, -110); // west wall
  add(cinemaFacadeMat, boxGeo, xform(270, 4.5, -125, 0, 0.6, 9, 30), { castShadow: true });
  addCol(269.7, 270.3, -140, -110); // east wall
  // Roof slab + front parapet.
  add(roofMat, boxGeo, xform(250, 9.2, -125, 0, 40.6, 0.4, 30.6), { castShadow: true });
  add(roofMat, boxGeo, xform(250, 9.9, -110, 0, 40.6, 1.0, 0.6), { castShadow: true });
  // Floor (dark red carpet throughout).
  add(carpetMat, boxGeo, xform(250, 0.05, -125, 0, 40, 0.1, 30), { receiveShadow: true });
  // Door frame: jambs + canopy over the entrance.
  for (const jx of [248.4, 251.6]) {
    add(darkMat, boxGeo, xform(jx, 1.75, -110, 0, 0.25, 3.5, 0.7), { castShadow: true });
  }
  add(darkMat, boxGeo, xform(250, 3.6, -108.6, 0, 6, 0.3, 2.5), { castShadow: true }); // canopy
  for (const px of [247.5, 252.5]) {
    add(M.poleMat, boxGeo, xform(px, 1.75, -107.6, 0, 0.2, 3.5, 0.2), { castShadow: true });
    addCol(px - 0.15, px + 0.15, -107.75, -107.45);
  }
  // R15F W19 — proper double glass entrance doors (separate meshes, NOT
  // bucketed: they swing open on hinges). Hinge groups at the jambs;
  // index.html drives setFrontDoorsOpen() by proximity; update() lerps.
  function makeGlassDoor(hx, side) { // side: +1 = panel extends +x, -1 = -x
    const g = new T.Group();
    g.position.set(hx, 0, -110);
    const px = side * 0.75;
    const frame = new T.Mesh(boxGeo, steelMat);
    frame.scale.set(1.48, 3.3, 0.08); frame.position.set(px, 1.65, 0); frame.castShadow = true;
    g.add(frame);
    const glass = new T.Mesh(new T.PlaneGeometry(1.2, 2.75), glassMat);
    glass.position.set(px, 1.65, 0.05);
    g.add(glass);
    const bar = new T.Mesh(boxGeo, goldMat);
    bar.scale.set(1.2, 0.06, 0.06); bar.position.set(px, 1.05, 0.09);
    g.add(bar);
    ctx.group.add(g);
    tris += 12 + 2 + 12; separateMeshes += 3;
    return g;
  }
  frontDoorL = makeGlassDoor(248.5, +1);
  frontDoorR = makeGlassDoor(251.5, -1);
  // Marquee board + 'GRAND STAR / CINEMA' sign over the front (faces the road).
  add(darkMat, boxGeo, xform(250, 10.5, -109.9, 0, 18, 5, 0.4), { castShadow: true });
  sign('GRAND STAR', '#ffd27a', 250, 10.5, -109.65, 0, 14, 'CINEMA');
  // Poster boards on the front face, flanking the door.
  sign('GRAND CITY NIGHTS', '#00e5ff', 238, 3.2, -109.65, 0, 3.6, 'NOW SHOWING');
  sign('THE BIG CHASE', '#ffd27a', 262, 3.2, -109.65, 0, 3.6, 'NOW SHOWING');
  // Warm windows on the side faces (lit gold at night, shared mat).
  for (const wz of [-118, -132]) {
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(229.65, 5, wz, -Math.PI / 2));
    add(M.warmWindowMat, new T.PlaneGeometry(1.4, 1.6), xform(270.35, 5, wz, Math.PI / 2));
  }
  /* ----- Lobby (z -110..-122) ----- */
  // Ticket counter + till (counter faces the door, seller behind it).
  add(counterMat, boxGeo, xform(250, 0.55, -118, 0, 4, 1.1, 1), { castShadow: true });
  addCol(248, 252, -118.5, -117.5);
  add(darkMat, boxGeo, xform(250, 1.25, -118, 0, 0.5, 0.3, 0.4));
  // R15F W19 — glass top + brass trim on the counter (reads as a real ticket desk).
  add(glassMat, boxGeo, xform(250, 1.13, -118, 0, 4.2, 0.06, 1.15));
  add(goldMat, boxGeo, xform(250, 1.08, -117.45, 0, 4.0, 0.08, 0.08));
  // Counter fascia sign, mounted on the counter's front (door side).
  sign('TICKETS', '#ffd27a', 250, 1.6, -117.45, 0, 4);
  // R15F W19 — rope queue to the counter: 4 brass posts + red ropes on
  // the two long sides (open at the door end, open at the counter end —
  // the player walks down the carpet between them to buy).
  const postGeo = new T.CylinderGeometry(0.05, 0.07, 0.95, 6);
  const postTopGeo = new T.SphereGeometry(0.07, 6, 5);
  for (const [px, pz] of [[248, -115.5], [252, -115.5], [248, -113.5], [252, -113.5]]) {
    add(brassMat, postGeo, xform(px, 0.48, pz));
    add(brassMat, postTopGeo, xform(px, 0.98, pz));
    addCol(px - 0.15, px + 0.15, pz - 0.15, pz + 0.15);
  }
  for (const rx of [248, 252]) add(ropeMat, boxGeo, xform(rx, 0.85, -114.5, 0, 0.06, 0.06, 2.0));
  // Concession stand along the west wall (sign on the wall above it).
  add(counterMat, boxGeo, xform(231.2, 0.55, -116, 0, 1.2, 1.1, 6), { castShadow: true });
  addCol(230.6, 231.8, -119, -113);
  sign('SNACKS', '#ff2d95', 230.35, 2.2, -116, Math.PI / 2, 3.4);
  // R15F W19 — popcorn + soda on the concession counter (procedural:
  // the snacks GLB is 16,826 tris for a 0.28 m prop — far too heavy).
  const cupGeo = new T.CylinderGeometry(0.09, 0.07, 0.16, 8);
  const puffGeo = new T.SphereGeometry(0.045, 6, 5);
  const sodaGeo = new T.CylinderGeometry(0.07, 0.06, 0.22, 8);
  for (const [cx, cz] of [[231.2, -114.5], [231.2, -117.5]]) {
    add(popcornMat, cupGeo, xform(cx, 1.18, cz));
    for (const [ox, oz] of [[-0.03, 0], [0.03, 0.02], [0, -0.03]]) add(popcornPuffMat, puffGeo, xform(cx + ox, 1.28, cz + oz));
  }
  add(sodaMat, sodaGeo, xform(231.2, 1.21, -116));
  add(darkMat, boxGeo, xform(231.2, 1.38, -116, 0, 0.02, 0.18, 0.02)); // straw
  // R15F W19 — lobby wainscot + gold trim on both side walls, ceiling
  // with warm downlights, gold carpet borders.
  add(panelMat, boxGeo, xform(230.4, 0.6, -116, 0, 0.1, 1.2, 8));
  add(panelMat, boxGeo, xform(269.6, 0.6, -116, 0, 0.1, 1.2, 8));
  add(goldMat, boxGeo, xform(230.4, 1.25, -116, 0, 0.06, 0.08, 8));
  add(goldMat, boxGeo, xform(269.6, 1.25, -116, 0, 0.06, 0.08, 8));
  add(ceilingMat, boxGeo, xform(250, 8.8, -116, 0, 39, 0.15, 11));
  for (const [dx, dz] of [[240, -114], [260, -114], [240, -118], [260, -118]]) {
    add(downlightMat, new T.CircleGeometry(0.35, 12), xform(dx, 8.7, dz, 0, 1, 1, 1, Math.PI / 2, 0));
  }
  // Framed fictional posters on the divider wall (lobby side) + side walls.
  // Frames are bucketed boxes; the poster art is a separate plane each.
  function addPoster(title, sub, c1, c2, motif, x, y, z, rotY) {
    // Frame: unrotated box (rotation would swap its thickness/width on
    // the side walls); only the poster plane is rotated to face the room.
    const fw = (rotY === 0 || rotY === Math.PI) ? 2.3 : 0.1;
    const fd = (rotY === 0 || rotY === Math.PI) ? 0.1 : 2.3;
    add(darkMat, boxGeo, xform(x, y, z, 0, fw, 3.3, fd));
    const tex = posterTexture(title, sub, c1, c2, motif);
    if (!tex) return;
    const mat = new T.MeshBasicMaterial({ map: tex });
    const plane = new T.Mesh(new T.PlaneGeometry(2.0, 3.0), mat);
    const off = 0.07;
    plane.position.set(x + Math.sin(rotY) * off, y, z + Math.cos(rotY) * off);
    plane.rotation.y = rotY;
    ctx.group.add(plane);
    tris += 2; separateMeshes++;
  }
  addPoster('GRAND CITY NIGHTS', '', '#1a2340', '#0a0a18', 'skyline', 240, 3.0, -121.65, 0);
  addPoster('THE BIG CHASE', '', '#40101a', '#12060a', 'chase', 260, 3.0, -121.65, 0);
  addPoster('SPACE RACE', '', '#101a40', '#05060f', 'space', 269.55, 2.8, -116, -Math.PI / 2);
  addPoster('MIDNIGHT RACE', '', '#0a2a1a', '#04100a', 'race', 230.45, 3.0, -116, Math.PI / 2);
  // 'GRAND STAR CINEMA' on the divider wall above the hall doorway (lobby side).
  sign('GRAND STAR CINEMA', '#ffd27a', 250, 7.2, -121.65, 0, 12, 'NOW SHOWING');
  // Red carpet runner from the door to the hall doorway + gold borders.
  add(seatRedMat, boxGeo, xform(250, 0.12, -116, 0, 3, 0.04, 12), { receiveShadow: true });
  add(goldMat, boxGeo, xform(248.35, 0.135, -116, 0, 0.12, 0.02, 12));
  add(goldMat, boxGeo, xform(251.65, 0.135, -116, 0, 0.12, 0.02, 12));
  /* ----- Divider wall (z=-122) with 3 m doorway ----- */
  add(M.houseWallMats[0], boxGeo, xform(239.25, 4.5, -122, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(230, 248.5, -122.3, -121.7);
  add(M.houseWallMats[0], boxGeo, xform(260.75, 4.5, -122, 0, 18.5, 9, 0.6), { castShadow: true });
  addCol(251.5, 270, -122.3, -121.7);
  add(M.houseWallMats[0], boxGeo, xform(250, 6.25, -122, 0, 3, 5.5, 0.6), { castShadow: true }); // lintel
  // R15F W19 — proper hall doors (deep-red panels + gold handles, swing
  // north into the hall). index.html drives setHallDoorsOpen() — only
  // for ticket-holders; the usher stands just inside at (250,-123.5),
  // clear of the swing (panels end at the hinge lines x 248.5/251.5).
  function makeHallDoor(hx, side) { // side: +1 = panel extends +x, -1 = -x
    const g = new T.Group();
    g.position.set(hx, 0, -122);
    const px = side * 0.75;
    const panel = new T.Mesh(boxGeo, panelMat);
    panel.scale.set(1.48, 3.4, 0.1); panel.position.set(px, 1.7, 0); panel.castShadow = true;
    g.add(panel);
    const handle = new T.Mesh(boxGeo, goldMat);
    handle.scale.set(0.08, 0.5, 0.08); handle.position.set(px + side * 0.55, 1.1, 0.09);
    g.add(handle);
    ctx.group.add(g);
    tris += 24; separateMeshes += 2;
    return g;
  }
  hallDoorL = makeHallDoor(248.5, +1);
  hallDoorR = makeHallDoor(251.5, -1);
  // 'SCREEN 1' over the doorway (lobby side) + green EXIT (hall side).
  sign('SCREEN 1', '#ffd27a', 250, 4.6, -121.65, 0, 3);
  sign('EXIT', '#39ff6a', 250, 4.6, -122.35, Math.PI, 2.5);
  /* ----- Screen hall (z -122..-140) ----- */
  // Big screen on the north wall (faces south, toward the seats).
  add(darkMat, boxGeo, xform(250, 4.2, -139.7, 0, 12.6, 7, 0.2), { castShadow: true });
  // R15F W19 — the screen is a dedicated mesh (a video texture cannot
  // live in a merged bucket). Idle it shows the film's first frame (the
  // logo title card); while the player sits, playFilm() loops the film.
  screenMesh = new T.Mesh(new T.PlaneGeometry(12, 6.5),
    new T.MeshBasicMaterial({ color: 0x111114 }));
  screenMesh.position.set(250, 4.2, -139.55);
  ctx.group.add(screenMesh);
  tris += 2; separateMeshes++;
  // Gold frame around the screen + red velvet curtains + valance.
  add(goldMat, boxGeo, xform(250, 7.55, -139.58, 0, 12.6, 0.18, 0.1));
  add(goldMat, boxGeo, xform(250, 0.85, -139.58, 0, 12.6, 0.18, 0.1));
  add(goldMat, boxGeo, xform(243.85, 4.2, -139.58, 0, 0.18, 6.9, 0.1));
  add(goldMat, boxGeo, xform(256.15, 4.2, -139.58, 0, 0.18, 6.9, 0.1));
  add(curtainMat, boxGeo, xform(241.9, 4.2, -139.6, 0, 1.8, 7, 0.35), { castShadow: true });
  add(curtainMat, boxGeo, xform(258.1, 4.2, -139.6, 0, 1.8, 7, 0.35), { castShadow: true });
  add(curtainMat, boxGeo, xform(250, 7.95, -139.6, 0, 16.4, 1.1, 0.35), { castShadow: true });
  // R15F W19 — hall wall fabric panels, aisle step lights, hall ceiling
  // with warm downlights.
  for (const pz of [-126, -130, -134, -138]) {
    add(panelMat, boxGeo, xform(230.45, 4.0, pz, 0, 0.12, 6, 1.5));
    add(panelMat, boxGeo, xform(269.55, 4.0, pz, 0, 0.12, 6, 1.5));
  }
  for (const rz of [-126.5, -129.5, -132.5, -135.5]) {
    add(aisleLightMat, boxGeo, xform(248.3, 0.08, rz, 0, 0.15, 0.06, 0.8));
    add(aisleLightMat, boxGeo, xform(251.7, 0.08, rz, 0, 0.15, 0.06, 0.8));
  }
  add(ceilingMat, boxGeo, xform(250, 8.8, -131, 0, 39, 0.15, 17.5));
  for (const [dx, dz] of [[242, -126], [258, -126], [242, -134], [258, -134], [250, -130]]) {
    add(downlightMat, new T.CircleGeometry(0.35, 12), xform(dx, 8.7, dz, 0, 1, 1, 1, Math.PI / 2, 0));
  }
  // Dark interior liners (hall only, z -140..-122): the outer walls use
  // the brick facade with painted windows — inside the hall that reads
  // as a lit building facade, so the hall faces get plain dark panels.
  // (The lobby keeps the facade on its side walls; the counter, stand
  // and posters cover most of it there.)
  add(darkMat, new T.PlaneGeometry(40, 9), xform(250, 4.5, -139.65, 0));
  add(darkMat, new T.PlaneGeometry(18, 9), xform(230.35, 4.5, -131, Math.PI / 2));
  add(darkMat, new T.PlaneGeometry(18, 9), xform(269.65, 4.5, -131, -Math.PI / 2));
  // R15F W19 — REAL seats: base + cushion + reclined backrest + two
  // armrests. Same footprint + same 0.45 m seat height as R12, so the
  // seated moviegoers (y -0.04) still sit correctly. VIP = front row
  // (z -135.5) centre seats: gold armrests + gold top strip.
  const seatXs = [241.25, 243.75, 246.25, 253.75, 256.25, 258.75];
  const VIP_SEATS = new Set(['246.25,-135.5', '253.75,-135.5']);
  // Seats taken by the seated audience (city-people.js moviegoers — keep
  // in sync there): row 2 all four, row 3 middle two, row 4 outer two.
  const TAKEN_SEATS = new Set([
    '241.25,-129.5', '243.75,-129.5', '256.25,-129.5', '258.75,-129.5',
    '243.75,-132.5', '256.25,-132.5', '241.25,-135.5', '258.75,-135.5',
  ]);
  const CINEMA_SEATS = [];
  for (const rz of [-126.5, -129.5, -132.5, -135.5]) {
    for (const sx of seatXs) {
      const vip = VIP_SEATS.has(sx + ',' + rz);
      const arm = vip ? goldMat : armMat;
      add(seatRedMat, boxGeo, xform(sx, 0.22, rz, 0, 1.1, 0.45, 1.0), { castShadow: true });
      add(cushionMat, boxGeo, xform(sx, 0.5, rz - 0.02, 0, 1.0, 0.12, 0.85), { castShadow: true });
      // Backrest on the SOUTH side (sitters face north, toward the screen), slight recline.
      add(seatRedMat, boxGeo, xform(sx, 0.72, rz + 0.45, 0, 1.1, 0.85, 0.15, 0.12, 0), { castShadow: true });
      add(arm, boxGeo, xform(sx - 0.55, 0.58, rz, 0, 0.12, 0.28, 0.95), { castShadow: true });
      add(arm, boxGeo, xform(sx + 0.55, 0.58, rz, 0, 0.12, 0.28, 0.95), { castShadow: true });
      if (vip) add(goldMat, boxGeo, xform(sx, 1.16, rz + 0.5, 0, 1.1, 0.06, 0.17));
      CINEMA_SEATS.push({ x: sx, z: rz, row: rz === -126.5 ? 1 : rz === -129.5 ? 2 : rz === -132.5 ? 3 : 4, vip, taken: TAKEN_SEATS.has(sx + ',' + rz) });
    }
    addCol(240.7, 247.3, rz - 0.6, rz + 0.6); // left block
    addCol(252.7, 259.3, rz - 0.6, rz + 0.6); // right block
  }
  // Lamps by the cinema door (on the sidewalk edge, like street lamps).
  addLamp(244, -107); addLamp(256, -107);

  /* ================= PARK (155..195, -285..-245) ================= */
  // Grass slab + crossing paths + centre plaza.
  add(grassMat, boxGeo, xform(175, 0.05, -265, 0, 40, 0.1, 40), { receiveShadow: true });
  add(pavingMat, boxGeo, xform(175, 0.07, -265, 0, 40, 0.04, 3), { receiveShadow: true }); // EW path
  add(pavingMat, boxGeo, xform(175, 0.07, -265, 0, 3, 0.04, 40), { receiveShadow: true }); // NS path
  const plazaGeo = new T.CircleGeometry(4, 32);
  plazaGeo.rotateX(-Math.PI / 2);
  add(pavingMat, plazaGeo, xform(175, 0.11, -265, 0)); // 0.02 above the paths — no z-fight at the crossing
  // Hedge fence h 1.0 with TWO entrance gaps: west (z -267..-263,
  // faces the airport link road) + north (x 173..177, faces the ring road).
  function hedge(cx, cz, w, d) {
    add(hedgeMat, boxGeo, xform(cx, 0.5, cz, 0, w, 1.0, d), { castShadow: true });
  }
  hedge(155, -276, 0.4, 18); addCol(154.8, 155.2, -285, -267); // west, north of gap
  hedge(155, -254, 0.4, 18); addCol(154.8, 155.2, -263, -245); // west, south of gap
  hedge(195, -265, 0.4, 40); addCol(194.8, 195.2, -285, -245); // east
  hedge(164, -285, 18, 0.4); addCol(155, 173, -285.2, -284.8); // north, west of gap
  hedge(186, -285, 18, 0.4); addCol(177, 195, -285.2, -284.8); // north, east of gap
  hedge(175, -245, 40, 0.4); addCol(155, 195, -245.2, -244.8); // south
  // 'CITY PARK' arch sign over the west entrance (faces west, the road).
  for (const pz of [-267.5, -262.5]) {
    add(steelMat, boxGeo, xform(155, 1.5, pz, 0, 0.3, 3, 0.3), { castShadow: true });
    addCol(154.85, 155.15, pz - 0.15, pz + 0.15);
  }
  add(darkMat, boxGeo, xform(155, 3.1, -265, 0, 0.3, 0.6, 5.6), { castShadow: true });
  sign('CITY PARK', '#7dff5e', 154.8, 3.1, -265, -Math.PI / 2, 5);
  // Small 'PARK' sign over the north entrance (faces the ring road).
  for (const px of [172.8, 177.2]) {
    add(steelMat, boxGeo, xform(px, 1.25, -285.2, 0, 0.2, 2.5, 0.2));
    addCol(px - 0.1, px + 0.1, -285.3, -285.1);
  }
  add(darkMat, boxGeo, xform(175, 2.5, -285.2, 0, 5, 1.2, 0.2), { castShadow: true });
  sign('PARK', '#7dff5e', 175, 2.5, -285.35, Math.PI, 4);
  /* ----- Playground (SE corner) ----- */
  // ROUND 13 (W32 PS-9, decision (a)): the real playground.glb at
  // scale 0.7 (14.1 x 11.4 m) replaces the boxy swings/slide/seesaw.
  // Centre (186.5,-254) — shifted 1 m west so the tree at (192,-248)
  // stands clear of the set's SE corner. Bandstand / fountain-plaza:
  // NEITHER (one plaza only, playground wins). Clock-tower: SKIP.
  placeFurniture(ctx.group, 'assets/props/playground.glb', 186.5, 0, -254, 0, 0.7);
  addCol(179.45, 193.55, -259.7, -248.3); // playground AABB 14.1 x 11.4
  /* ----- Benches, trees, lamps, flower beds ----- */
  // ROUND 13 (W32 PS-9): real park benches at the same spots/rotations.
  // (The boxy addBench is retired — bench-park.glb replaces it.)
  for (const [bx, bz, br] of [[168, -262, 0], [182, -262, 0], [168, -268, Math.PI], [182, -268, Math.PI], [190, -256, Math.PI / 2], [190, -274, Math.PI / 2]]) {
    placeFurniture(ctx.group, 'assets/props/bench-park.glb', bx, 0, bz, br);
    const c = Math.abs(Math.cos(br)), sn = Math.abs(Math.sin(br));
    addCol(bx - (c * 0.95 + sn * 0.3), bx + (c * 0.95 + sn * 0.3),
      bz - (sn * 0.95 + c * 0.3), bz + (sn * 0.95 + c * 0.3));
  }
  // ROUND 13 (W32 PS-9): picnic table, stone fountain, canopy swing,
  // park kiosk, birdbath, terracotta pots (all verified clear).
  placeFurniture(ctx.group, 'assets/props/table-picnic.glb', 165, 0, -275, 0);
  placeFurniture(ctx.group, 'assets/props/fountain-stone.glb', 185, 0, -275, 0);
  placeFurniture(ctx.group, 'assets/props/seat-canopy-swing.glb', 165, 0, -255, 0);
  placeFurniture(ctx.group, 'assets/props/kiosk-park.glb', 185, 0, -248, 0);
  placeFurniture(ctx.group, 'assets/props/birdbath.glb', 170, 0, -280, 0);
  placeFurniture(ctx.group, 'assets/props/pots-terracotta.glb', 157, 0, -262.5, 0);
  placeFurniture(ctx.group, 'assets/props/pots-terracotta.glb', 157, 0, -267.5, 0);
  // ROUND 13 (W29 Phase 1): real decimated maple/oak trees replace the
  // plain puffs @0.5-0.6 (5-8 m wide; nearest road is the airport link
  // x=145, >=13 m away — clear). Trunk collider 0.4.
  for (const [tx, tz, tf, ts] of [[158, -282, 'vinish-maple-dec2500', 0.55], [192, -282, 'vinish-oak-dec2500', 0.55], [158, -248, 'vinish-maple-dec2500', 0.5], [192, -248, 'vinish-oak-dec2500', 0.5], [163, -280, 'vinish-maple-dec2500', 0.6], [187, -280, 'vinish-oak-dec2500', 0.6], [163, -250, 'vinish-maple-dec2500', 0.5], [192, -258, 'vinish-oak-dec2500', 0.55]]) {
    placeFurniture(ctx.group, 'assets/trees/' + tf + '.glb', tx, 0, tz, 0, ts);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4); // trunk
  }
  addLamp(171.5, -275); addLamp(178.5, -255);
  // Flower beds along the EW path (low, no colliders).
  const bedGeo = boxGeo;
  for (let i = 0; i < 4; i++) {
    const bx = i < 2 ? 165 : 185;
    const bz = i % 2 === 0 ? -263.2 : -266.8;
    add(flowerMats[i % 3], bedGeo, xform(bx, 0.15, bz, 0, 3, 0.3, 0.8), { castShadow: true });
  }

  /* ================= BAZAAR EXTRAS ================= */
  // The bazaar street already has 12 stalls + hall (Rounds 3/8).
  // Two fruit carts in the walking lane (10.6 m wide — carts narrow it,
  // never block it) + two goods sacks by the hall door.
  // ROUND 13 (W32 PS-4): real fruit thela + food cart replace the boxy
  // carts (box counter + goods + pole + umbrella canopy). The 10.6 m lane
  // stays open — verified.
  placeFurniture(ctx.group, 'assets/props/thela-fruit-barrow.glb', -125, 0, -17, 0);
  addCol(-126.17, -123.83, -17.84, -16.16); // thela footprint
  placeFurniture(ctx.group, 'assets/props/food-cart.glb', -125, 0, 17, Math.PI);
  addCol(-126.2, -123.8, 15.79, 18.21); // food-cart 2.4 x 2.42 AABB
  // Two goods sacks by the hall door — tied burlap sacks (squashed
  // sphere body + cone tie, slight yaw/scale variety so they are not
  // clones), NOT boxes. Collider covers the sack footprint (r ~0.45).
  for (const [sx, sz, syaw, ss] of [[-133, 43, 0.4, 1], [-117, 43, 2.4, 0.92]]) {
    add(sackMat, sackGeo, xform(sx, 0.36 * ss, sz, syaw, ss, ss * 0.85, ss), { castShadow: true });
    add(sackMat, sackTieGeo, xform(sx, (0.72 + 0.13) * ss, sz, syaw, ss, ss, ss), { castShadow: true });
    addCol(sx - 0.45, sx + 0.45, sz - 0.45, sz + 0.45);
  }

  const meshCount = bucketMats.size;
  const leisure = {
    cinema: {
      name: 'Grand Star Cinema', // R15F W19 — the cinema's name (marquee + lobby)
      center: [250, -125], door: { x: 250, z: -110, gapX: [248.5, 251.5] },
      counter: { x: 250, z: -118 }, // R15F W19 — ticket counter (buy Normal/VIP)
      hallDoor: { x: 250, z: -122 }, // R15F W19 — hall doorway (ticket gate)
      screen: { x: 250, z: -139.55 }, npcSpots: CINEMA_NPC_SPOTS,
      seats: CINEMA_SEATS, // R15F W19 — 24 seats {x, z, row, vip, taken}
    },
    park: {
      center: [175, -265],
      entrances: [{ x: 155, z: -265 }, { x: 175, z: -285 }],
      npcSpots: PARK_NPC_SPOTS,
    },
    bazaar: {
      center: [-125, 0], hall: { x: -125, z: 53 },
      npcSpots: BAZAAR_NPC_SPOTS,
    },
  };
  return {
    colliders,
    tris,
    meshes: { bucketMaterials: meshCount, separate: separateMeshes },
    facadeMats, // cinema brick facade (lit windows at night)
    leisure,
    // R15F W19: cinema film + doors (world.js update loop calls
    // update(); setAnimationEnabled() is the Low-tier switch).
    // index.html drives the film/doors through `cinema` below.
    update,
    setAnimationEnabled,
    screenMat, // legacy R12 flicker material — harness/debug compat only
    cinema: {
      playFilm, stopFilm, setFilmMuted, getFilmState,
      setFrontDoorsOpen, setHallDoorsOpen, getDoorState,
      seats: CINEMA_SEATS,
      get screenMesh() { return screenMesh; },
    },
  };
}

/**
 * NPC spots for W1 (city-people.js). [x, z, y, rotY, role].
 * Every spot is outside every collider (verified in the harness).
 */
export const CINEMA_NPC_SPOTS = [
  [250, -119.2, 0, Math.PI, 'ticket-seller'], // behind the counter, faces the door
  [250, -123.5, 0, 0, 'usher'], // in the hall doorway, faces the screen
  [243.75, -129.5, 0.45, 0, 'moviegoer'], // row 2, left block, sits facing the screen
  [256.25, -129.5, 0.45, 0, 'moviegoer'],
  [241.25, -135.5, 0.45, 0, 'moviegoer'], // row 4, left block
  [258.75, -135.5, 0.45, 0, 'moviegoer'], // row 4, right block
  // R15F W19 — live audience: 4 more seated moviegoers (row 2 outer +
  // row 3 middle), so the hall feels full while the film plays. The
  // front-row centre (VIP) seats stay free for the player. TAKEN_SEATS
  // in buildLeisure must match these 8 seats exactly.
  [241.25, -129.5, 0.45, 0, 'moviegoer'], // row 2, left outer
  [258.75, -129.5, 0.45, 0, 'moviegoer'], // row 2, right outer
  [243.75, -132.5, 0.45, 0, 'moviegoer'], // row 3, left middle
  [256.25, -132.5, 0.45, 0, 'moviegoer'], // row 3, right middle
];

export const PARK_NPC_SPOTS = [
  [168, -262, 0.45, 0, 'bench-sitter'], // on the bench, faces the path (south)
  [182, -268, 0.45, Math.PI, 'bench-sitter'], // faces the path (north)
  [190, -256, 0.45, -Math.PI / 2, 'bench-sitter'], // by the playground, faces west
  [175, -275, 0, 0, 'path-walker'],
  [165, -265, 0, Math.PI / 2, 'path-walker'],
  [188, -255.5, 0, 0, 'playground-kid'], // by the swings (clear of the frame)
  [186, -258, 0, Math.PI, 'playground-kid'], // by the slide
];

export const BAZAAR_NPC_SPOTS = [
  // Shopkeepers behind the 12 EXISTING stall counters (stall counter
  // 3 x 1.6 at (sx, sz); keeper stands on the outer side, faces the lane).
  // West row (sx=-132): keeper at x -134, faces east (+x, rotY PI/2).
  // East row (sx=-118): keeper at x -116, faces west (rotY -PI/2).
  [-134, -40, 0, Math.PI / 2, 'shopkeeper'],
  [-134, -24, 0, Math.PI / 2, 'shopkeeper'],
  [-134, -10, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 10, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 24, 0, Math.PI / 2, 'shopkeeper'],
  [-134, 40, 0, Math.PI / 2, 'shopkeeper'],
  [-116, -40, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, -24, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, -10, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 10, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 24, 0, -Math.PI / 2, 'shopkeeper'],
  [-116, 40, 0, -Math.PI / 2, 'shopkeeper'],
  // Shoppers in the walking lane between the stall rows.
  [-125, -32, 0, 0, 'shopper'],
  [-125, -20, 0, Math.PI, 'shopper'],
  [-125, 2, 0, 0, 'shopper'],
  [-125, 20, 0, Math.PI, 'shopper'],
  [-125, 32, 0, 0, 'shopper'],
  // Fruit-cart sellers (carts added by this module at (-125,±17)).
  [-126.5, -17, 0, Math.PI / 2, 'cart-seller'],
  [-123.5, 17, 0, -Math.PI / 2, 'cart-seller'],
];
