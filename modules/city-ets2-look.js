/**
 * Grand City Chase — ETS2 LOOK (Worker W44, Round 13)
 * ====================================================
 * Additive ETS2-style dressing that NO other R13 worker owns:
 *   1. ROUNDABOUT GREENERY — the 2 mini-roundabouts ((-300,-100) 4-arm,
 *      (145,-300) 3-arm) have bare concrete islands today (city-roads.js
 *      addRoundabout: a curbMat cylinder + white ring, no planting).
 *      Each island now gets a grass disc + 1 small tree + 3 shrubs, all
 *      INSIDE the existing island collider (4.4 x 4.4 m) — no new
 *      collider, no lane touched, canopy base above driver eye level
 *      so the view across the roundabout stays open.
 *   2. CONSTRUCTION SCAFFOLDING — no building under construction exists
 *      anywhere in the city. Two sites: the Big Market Hall west wall
 *      (x -141, z 45..61) and the EW-avenue shop (-44, 15.7) east face.
 *      Each site: steel standards + ledgers, 2 timber lift decks,
 *      diagonal brace, green safety-net plane, and a bilingual
 *      UNDER CONSTRUCTION / زیر تعمیر sign (ctx.addSign, same helper
 *      as every other sign in the game). A thin collider keeps the
 *      player from walking through the poles; both sites sit against
 *      walls, clear of every road, lane and door.
 *
 * Static geometry only. Own merged buckets (grass / leaf / trunk /
 * steel / timber / net) — 6 draw calls for the whole module, 0/frame.
 * No update(). No existing file touched — world.js wiring is SPEC
 * W44-1 in r13-w44-notes.md (import + build call + return field +
 * sw.js precache). Nothing removed, nothing moved.
 *
 *   export function buildETS2Look(ctx) -> { colliders, counts, update: null }
 */
export function buildETS2Look(ctx) {
  const THREE = ctx.THREE;
  const { bucketAdd, xform } = ctx; // W13: addCollider dropped (see scaffold note below)

  const colliders = [];
  const counts = {
    roundaboutIslands: 0, islandTrees: 0, islandShrubs: 0,
    scaffoldSites: 0, scaffoldPoles: 0, scaffoldDecks: 0, signs: 0,
  };

  // ---- shared geometry -------------------------------------------------
  const grassDiscGeo = new THREE.CylinderGeometry(2.05, 2.05, 0.06, 24);
  const shrubGeo = new THREE.SphereGeometry(1, 10, 6);
  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.1, 8);
  const puffGeo = new THREE.SphereGeometry(1, 10, 6);
  const poleGeo = new THREE.BoxGeometry(0.09, 1, 0.09);
  const ledgerGeo = new THREE.BoxGeometry(1, 0.07, 0.07);
  const deckGeo = new THREE.BoxGeometry(1, 0.06, 0.85);
  const netGeo = new THREE.PlaneGeometry(1, 1);
  const braceGeo = new THREE.BoxGeometry(0.06, 1, 0.06);

  // ---- shared materials (own buckets = 6 draw calls) -------------------
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4a8c3a, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7d33, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.35, metalness: 0.8 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x9a7b4f, roughness: 0.85 });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0x2fae5f, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
  });
  grassMat.userData.isETS2Look = 'roundabout-grass';
  leafMat.userData.isETS2Look = 'roundabout-tree';
  trunkMat.userData.isETS2Look = 'roundabout-tree';
  steelMat.userData.isETS2Look = 'scaffold';
  timberMat.userData.isETS2Look = 'scaffold';
  netMat.userData.isETS2Look = 'scaffold-net';

  /* ---- 1. ROUNDABOUT GREENERY ---------------------------------------- */
  // Island geometry (city-roads.js): cylinder r 2.2, top y 0.18, white
  // ring r 2.7..3.2 at y 0.04. Grass sits ON the island top (centre
  // y 0.21, top 0.24). Tree: trunk 0.24..2.34, canopy puffs centred
  // y 2.8 / 3.3 / 3.8 (base 2.1 m — above the 1.6 m driver eye, so the
  // driver still sees across the roundabout; the trunk is 0.22 m wide,
  // inside the island collider, never in a lane).
  function addIslandGreenery(cx, cz) {
    bucketAdd(grassMat, grassDiscGeo, xform(cx, 0.21, cz), { receiveShadow: true });
    // Tree (one per island, centred).
    bucketAdd(trunkMat, trunkGeo, xform(cx, 1.29, cz), { castShadow: true });
    bucketAdd(leafMat, puffGeo, xform(cx, 2.8, cz, 0, 1.05, 0.7, 1.05), { castShadow: true });
    bucketAdd(leafMat, puffGeo, xform(cx + 0.35, 3.3, cz + 0.2, 0, 0.75, 0.55, 0.75), { castShadow: true });
    bucketAdd(leafMat, puffGeo, xform(cx - 0.3, 3.25, cz - 0.25, 0, 0.7, 0.5, 0.7), { castShadow: true });
    bucketAdd(leafMat, puffGeo, xform(cx, 3.8, cz, 0, 0.55, 0.45, 0.55), { castShadow: true });
    counts.islandTrees++;
    // Shrubs (3 per island, r 1.3 ring, clear of the trunk).
    for (const a of [Math.PI / 2, (Math.PI * 7) / 6, (Math.PI * 11) / 6]) {
      const sx = cx + Math.cos(a) * 1.3, sz = cz + Math.sin(a) * 1.3;
      bucketAdd(leafMat, shrubGeo, xform(sx, 0.55, sz, 0, 0.5, 0.38, 0.5), { castShadow: true });
      counts.islandShrubs++;
    }
    counts.roundaboutIslands++;
  }
  addIslandGreenery(-300, -100); // west ring x old ring (4-arm)
  addIslandGreenery(145, -300);  // north ring x airport link (3-arm)

  /* ---- 2. CONSTRUCTION SCAFFOLDING ----------------------------------- */
  // addScaffold(wallX, wallZ, alongX, len, side, signRotY, signX, signZ):
  //   a scaffold run `len` m long against a wall whose face passes
  //   through (wallX, wallZ); `side` = +1 if the scaffold stands on the
  //   +x / +z side of the wall, -1 if on the -x / -z side. The scaffold
  //   is 0.9 m deep (wall line -> outer line), 2 lifts (decks at y 2.9
  //   and 5.8, top rail 6.2). Standards every ~2.5 m at the outer line
  //   + at the wall line; ledgers join them at each lift; timber decks
  //   span the 0.9 m depth; one diagonal brace + a green safety-net
  //   plane on the outer face, upper lift; bilingual sign on the face.
  function addScaffold(wallX, wallZ, alongX, len, side, signRotY, signX, signZ) {
    const half = len / 2;
    const nBay = Math.max(2, Math.round(len / 2.5));
    const step = len / nBay;
    const depth = 0.9; // wall face -> outer line
    const at = (t, off) => alongX
      ? [wallX + t, wallZ + side * off]
      : [wallX + side * off, wallZ + t];
    // Standards: outer line + wall line, at each bay end.
    for (let i = 0; i <= nBay; i++) {
      const t = -half + i * step;
      const [ox, oz] = at(t, depth);
      const [wx, wz] = at(t, 0.06);
      bucketAdd(steelMat, poleGeo, xform(ox, 3.1, oz, 0, 1, 6.2, 1), { castShadow: true });
      bucketAdd(steelMat, poleGeo, xform(wx, 3.1, wz, 0, 1, 6.2, 1), { castShadow: true });
      counts.scaffoldPoles += 2;
    }
    // Ledgers (horizontal) at each lift on the outer line + wall line.
    for (const ly of [2.9, 5.8]) {
      for (const off of [depth, 0.06]) {
        const [lx, lz] = at(0, off);
        bucketAdd(steelMat, ledgerGeo,
          xform(lx, ly, lz, alongX ? 0 : Math.PI / 2, len, 1, 1), { castShadow: true });
      }
    }
    // Timber lift decks (full run, 0.85 m deep) at both lifts.
    for (const dy of [2.9, 5.8]) {
      const [dx, dz] = at(0, depth / 2);
      bucketAdd(timberMat, deckGeo,
        xform(dx, dy, dz, alongX ? 0 : Math.PI / 2, len, 1, 1), { castShadow: true, receiveShadow: true });
      counts.scaffoldDecks++;
    }
    // Diagonal brace across the outer face, upper lift: one bay wide
    // (~2.5 m) x one lift tall (2.9 m) = 3.8 m at ~41 deg from vertical.
    // (xform's rx/rz tilt the pole in the face plane: rx for an
    // along-Z run, rz for an along-X run.)
    const [bx, bz] = at(0, depth);
    bucketAdd(steelMat, braceGeo,
      xform(bx, 4.35, bz, 0, 1, 3.8, 1, alongX ? 0 : 0.7, alongX ? 0.7 : 0),
      { castShadow: true });
    // Safety net: upper lift, outer face.
    bucketAdd(netMat, netGeo,
      xform(bx, 4.35, bz, alongX ? 0 : Math.PI / 2, len, 3.0, 1));
    // Bilingual sign on the scaffold face (same helper as all game signs).
    if (ctx.addSign) {
      ctx.addSign('UNDER CONSTRUCTION', '#ff7a00', signX, 2.2, signZ, signRotY, 3.0, 'زیر تعمیر');
      counts.signs++;
    }
    // Thin collider: the scaffold footprint only (against the wall —
    // the wall collider already blocks the building itself). Recorded
    // in this module's own colliders AND registered with ctx.
    const x0 = alongX ? wallX - half - 0.5 : Math.min(wallX, wallX + side * (depth + 0.5));
    const x1 = alongX ? wallX + half + 0.5 : Math.max(wallX, wallX + side * (depth + 0.5));
    const z0 = alongX ? Math.min(wallZ, wallZ + side * (depth + 0.5)) : wallZ - half - 0.5;
    const z1 = alongX ? Math.max(wallZ, wallZ + side * (depth + 0.5)) : wallZ + half + 0.5;
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
    // W13: the ctx.addCollider call is dropped — the real world ctx has no
    // addCollider (only the harness stub does); world.js merges this
    // module's own returned colliders, so the rects still land in
    // world.colliders exactly once (a second copy would trip the
    // no-overlap harness checks).
    counts.scaffoldSites++;
  }

  // Site A — Big Market Hall west wall (hall centre (-125,53), 32 x 16,
  // walls 8 m; west wall face x -141.3, z 45..61). Run along Z, 10 m,
  // scaffold on the WEST side (side -1), sign faces west (-x).
  // Decks to 5.8 m < 8 m wall. Clear ground west of the hall (bazaar
  // rows end at z ~38; the -155 row is at z 31..33 only).
  addScaffold(-141.3, 53, false, 10, -1, -Math.PI / 2, -142.75, 53);
  // Site B — EW-avenue shop (-44, 15.7): deterministic EW frontage
  // (ewIdx 1: w 10, d 11, h 8.6, face '-z' toward the avenue, sign on
  // the avenue face). Scaffold on the EAST face (x -39, z 10.2..21.2),
  // 7 m run, scaffold on the EAST side (side +1), sign faces east (+x).
  // Clear of the downtown second-row tower at (-30, 16) by >= 1.6 m
  // (tower west face >= -36; scaffold east edge -37.6).
  addScaffold(-39, 15.7, false, 7, 1, Math.PI / 2, -37.55, 15.7);

  return { colliders, counts, update: null };
}
