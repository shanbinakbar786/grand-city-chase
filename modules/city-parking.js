/**
 * Grand City Chase — PARKING LOTS (Worker W11, Round 13)
 * =======================================================
 * Real asphalt parking lots: ONE asphalt map (a single painted canvas
 * texture, shared by both pads), concrete perimeter curbs and wheel
 * stops, so a lot reads as a finished lot instead of one flat slab.
 *
 *   export function buildParking(ctx) -> {
 *     colliders, tris, meshes, pads, update }
 *
 * Lots dressed (both overlay existing surfaces — nothing here edits
 * city-roads.js, which owns the roads + the old mall pad + bay lines):
 *   mall lot    (130,28) 110x46 — overlays the old 'lot' pad (y 0.012)
 *     at y 0.02, 1 mm below the link road (0.021: the roads.js stagger
 *     convention) and 20 mm below the roads.js bay lines (0.04), which
 *     stay visible on top. Parked-car wheels sink 8 mm — invisible.
 *   stadium lot (266,318) 40x16 — overlays the concrete slab in
 *     city-newdistricts.js (top y 0.10) at y 0.105, 5 mm below its bay
 *     lines (0.11..0.13), which stay visible on top.
 * Curbs run the lot perimeters with a gap where cars enter (mall: the
 * link-road aisle x 124..136 on the north edge; stadium: x 258..274 on
 * the ring side). Wheel stops sit at the nose of every mall bay
 * (rows 1+2+3 — see city-parked.js for the car positions).
 *
 * NO colliders: curbs + wheel stops are 15 cm high and the game treats
 * curbs as visual-only (same as city-roads.js) — a 2D collider would
 * block the player from stepping over a 15 cm kerb. The pads are
 * ground, like every other groundPad.
 *
 * WIRING (coordinator — this module is NOT called yet): import
 * buildParking in modules/world.js, call it after buildRoads /
 * buildNewDistricts, merge parking.colliders (empty today) into
 * world.colliders, expose `parking` in the createWorld return (same
 * pattern as roads/decor). Add modules/city-parking.js to the sw.js
 * precache list at deploy time. Static — update() is a no-op.
 */

export function buildParking(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo } = ctx;
  const M = ctx.mats;

  const colliders = [];
  let tris = 0;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

  /* ---------- One asphalt map (painted canvas, shared by both pads) ----------
     Dark asphalt with tonal blotches, speckle, hairline cracks and oil
     stains — subtle enough that the 4x2 tiling never reads as clones.
     No bay lines baked in: the roads.js / newdistricts bay lines sit on
     top of the pads (y 0.04 / 0.11..0.13) and stay visible. */
  function asphaltTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#232328'; g.fillRect(0, 0, 512, 512);
    // Large soft blotches: slightly lighter/darker asphalt.
    const tones = ['#1a1a20', '#2a2a32', '#20202a', '#26262c'];
    for (let i = 0; i < 18; i++) {
      g.fillStyle = tones[i % tones.length];
      g.globalAlpha = 0.08 + Math.random() * 0.08;
      g.beginPath();
      g.ellipse(Math.random() * 512, Math.random() * 512,
        30 + Math.random() * 70, 20 + Math.random() * 40, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // Speckle (aggregate showing through the tar).
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    // Hairline cracks (dark random walks).
    g.strokeStyle = 'rgba(0,0,0,0.28)';
    g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      let px = Math.random() * 512, py = Math.random() * 512;
      g.beginPath();
      g.moveTo(px, py);
      for (let s = 0; s < 12; s++) {
        px += (Math.random() - 0.5) * 44;
        py += (Math.random() - 0.5) * 44;
        g.lineTo(px, py);
      }
      g.stroke();
    }
    // Oil stains (dark, soft).
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(8,8,10,0.20)';
      g.beginPath();
      g.ellipse(Math.random() * 512, Math.random() * 512,
        10 + Math.random() * 18, 7 + Math.random() * 12, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.wrapS = T.RepeatWrapping;
    t.wrapT = T.RepeatWrapping;
    t.repeat.set(4, 2);
    return t;
  }
  const asphaltMat = new T.MeshStandardMaterial({
    map: asphaltTexture(), roughness: 0.95,
  });

  // One pad = one plane (2 tris) + the shared asphalt material.
  const pads = [];
  function addPad(name, x, z, w, d, y) {
    const geo = new T.PlaneGeometry(w, d);
    const mesh = new T.Mesh(geo, asphaltMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    ctx.group.add(mesh);
    tris += triOf(geo);
    pads.push({ name, x, z, w, d, y });
  }
  addPad('mall', 130, 28, 110, 46, 0.02);
  addPad('stadium', 266, 318, 40, 16, 0.105);

  /* ---------- Perimeter curbs (concrete, shared curbMat bucket) ----------
     0.15 m high, 0.3 m wide — same profile as the road curbs. Gaps where
     cars enter; every run verified clear of parked cars, trees and roads
     (mall north gap = the link-road aisle; stadium north gap faces the
     ring road). */
  let curbRuns = 0;
  function addCurb(cx, cz, w, d) {
    bucketAdd(M.curbMat, boxGeo, xform(cx, 0.075, cz, 0, w, 0.15, d),
      { castShadow: true });
    tris += 12;
    curbRuns++;
  }
  // Mall lot (x 75..185, z 5..51): north edge split around the aisle.
  addCurb(99.5, 5, 49, 0.3);
  addCurb(160.5, 5, 49, 0.3);
  addCurb(130, 51, 110, 0.3);
  addCurb(75, 28, 0.3, 46);
  addCurb(185, 28, 0.3, 46);
  // Stadium lot (x 246..286, z 310..326): north edge split around the
  // ring-side driveway (x 258..274).
  addCurb(252, 310, 12, 0.3);
  addCurb(280, 310, 12, 0.3);
  addCurb(266, 326, 40, 0.3);
  addCurb(246, 318, 0.3, 16);
  addCurb(286, 318, 0.3, 16);

  /* ---------- Wheel stops (mall lot — one per parked car) ----------
     1.8 m concrete blocks at the nose of each bay: row 1 (z 28, nose
     south) stops at z 30.2; row 2 (z 38, nose north) at z 35.8; row 3
     (z 48, nose south) at z 50.2, 0.65 m short of the south curb.
     Positions match city-parked.js exactly (row 2 is staggered +4 m).
     Stadium lot has no parked cars (bikes only) — no stops there. */
  let wheelStops = 0;
  function addWheelStop(x, z) {
    bucketAdd(M.curbMat, boxGeo, xform(x, 0.075, z, 0, 1.8, 0.15, 0.25),
      { castShadow: true });
    tris += 12;
    wheelStops++;
  }
  for (const sx of [106, 114, 122, 138, 146]) addWheelStop(sx, 30.2); // row 1
  for (const sx of [110, 118, 126, 134, 142, 150]) addWheelStop(sx, 35.8); // row 2
  for (const sx of [106, 114, 122, 138, 146]) addWheelStop(sx, 50.2); // row 3

  function update() { /* static — nothing moves */ }

  return {
    colliders,
    tris,
    meshes: { pads: pads.length, curbRuns, wheelStops },
    pads,
    update,
  };
}
