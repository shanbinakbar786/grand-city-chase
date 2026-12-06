// ============================================================================
// Grand City Chase — AIRSTRIP + FLYABLE PLANE (Worker E, round 3)
// ----------------------------------------------------------------------------
// ONE flyable plane + a small airstrip at the map edge. Our own design —
// no real-aircraft logos, trademarks or copied assets. Simple arcade
// flight: throttle to take off, steer to bank/turn, climb/descend, land
// back on the strip. No flight sim.
//
// LOCATION (chosen from the frozen map facts, CITY-PLAN.md §4-§5):
//   NE corner, runway EAST-WEST at z = -150, x 100..190 — the only
//   flat, empty stretch that breaks nothing AND gives the plane room
//   to fly:
//   - village houses end at x <= 52 (cols +/-48, half-size <= 4) and
//     the EW village dirt path ends at x = 46 — the strip clears both
//     by 48+ m; village trees / grass tufts end at x <= 90;
//   - street trees + lamps run along the avenues only (x/z = +/-5.4..8.2);
//   - ring road surface is z -104..-96: the taxiway meets it at
//     (150, -104) and the strip itself is 40 m north of it;
//   - mall box (x 102..158, z -15..15) + mall lot (x 75..185, z 5..51)
//     are 130+ m south; beach sand (x +/-100, z 100..190) is far south;
//   - boundary frontage inner faces sit exactly at +/-195: the strip
//     clears the east face by 5 m (runway ends 190) and the north face
//     by 39 m (runway north edge -156);
//   - no district covers it (village centre (0,-145) is 150 m away;
//     downtown (0,0) is ~208 m; mall (130,0) is ~150 m); spawn
//     sightline (x = 0) untouched; tram (x = 0, z -90..90) and traffic
//     lanes are far away.
//   Runway axis E-W, centre (145, -150), 90 m long (x 100..190),
//   12 m wide (z -156..-144). The plane parks at the EAST end
//   (182, -150) facing WEST (rotY = -PI/2) — take-off runs west, so
//   after liftoff (~x 126) there are 320+ m of open airspace west
//   over the village and downtown. (A north take-off was tried first
//   on paper and REJECTED: from the NE corner the plane would hit
//   the +/-195 clamp 35 m after liftoff on every single take-off.)
//   Landing is into either direction; the long final comes from the
//   WEST, heading east (approach over the village at 20 m, touchdown
//   ~x 120, rollout east to ~160). A taxiway (150, -124) joins the
//   strip to the ring road so the player can walk — or drive a car —
//   from the road to the plane. Hangar north of the strip (182, -168),
//   windsock south (140, -138), AIRSTRIP sign at the taxiway's south
//   end, facing the ring road.
//
// QUALITY BAR (owner, 29 Nov 2026): graphic design is THE top priority,
// balanced against SMOOTHNESS (#1 — no stutter, no hang). So: High-tier
// materials the phone can actually hold — glossy clearcoat paint like
// the cars (MeshPhysicalMaterial, envMapIntensity 1.2), real cast
// shadows on every plane mesh (the sun light does the work, owner
// item 9), nav lights + landing light, gold cheatline, spinner +
// prop, pitot, wheel fairings — but NO per-frame allocation (all temp
// vectors pre-allocated), no new geometry/materials in update(), no
// canvas textures (shared road texture + plain PBR colours: zero new
// texture memory, offline-safe). Detail that would cost smoothness
// was left out (no interior, no animated flaps/gear, no per-part
// damage model). Size cap is lifted (APK may reach ~800 MB) but the
// scene tris budget (<100k) still stands — this file stays far inside
// it (see BUDGETS below).
//
// APK-READY: this file uses NO browser-only APIs (no document, window,
// navigator, localStorage, fetch). Pure Three.js math + the frozen ctx.
// The coordinator must add it to sw.js CORE so it works offline.
//
// BUDGETS (measured by the harness, /tmp/gcc-r3/check-plane.mjs):
//   plane + strip together: ~1,270 tris (cap ~2,000), 10 draw calls
//   marginal in-game (cap 10) — 6 plane meshes + runway/taxiway slab
//   bucket + markings bucket + AIRSTRIP sign + windsock sock. Hangar
//   walls/roof/door, sign posts, windsock pole and runway edge lights
//   merge into buckets whose materials already exist (0 marginal
//   draw calls). Scene total stays <100k: round-2 final was 92,074,
//   so +~1,270 leaves ~6,650 headroom.
//
// ROUND 5 (Worker D) — air collision + crash model + sounds. All in
// this file; the coordinator wires THREE lines in index.html only
// (no world.js edit needed):
//   plane.setBuildingColliders(world.colliders);   // same live array
//   plane.setEventHandler((ev) => showToast(ev.textEn + ' — ' + ev.textUr, 2600));
//   plane.enableSounds(() => audio.ctx, () => audio.muted);
// And two display lines (damage is in plane.getState().damage):
//   prompt while flying: 'Flying — land on the runway to exit (ALT '
//     + Math.round(pst.altitude) + ' m — DMG ' + pst.damage + '%)'
//   hard-landing toast: 'Hard landing! The plane stopped — no damage
//     in v1' is OUTDATED (round 5 adds damage) — replace with
//     'Hard landing! Damage ' + pst.damage + '% — land gently next time'
//     (or show the 'damage'/'reset' events from onPlaneEvent instead).
// Thresholds: PLANE_AIR (radius 2.0 m, tops 34/12/15 m, hard hit
// >= 35 m/s = +25 dmg, warning cooldown 1.5 s) and PLANE_DAMAGE
// (rough landing +10, hard landing +20..+40 by sink, 100 = wrecked
// -> reset to park (182,-150), damage 0). Sounds: createPlaneSounds()
// (engine 55..200 Hz, prop 90..250 Hz, wind 0..0.12 by airspeed) —
// no AudioContext, no sound, never throws. 0 new tris / 0 new meshes.
//
// INTEGRATION CONTRACT (coordinator — see the bottom of this file):
//   world.js:   const planeResult = buildAirstrip(ctx);
//               const plane = createPlane(THREE, scene, {
//                 parkSpot: planeResult.parkSpot, runway: planeResult.runway,
//                 bounds: BOUNDS, resolveCollision });
//               allColliders.push(...planeResult.colliders);
//               planeResult.update(dt, elapsed) in world.update()
//   index.html: plane.update(dt, { throttle, steer, climb, brake })
//               per frame while flying (same input shape as the cars,
//               plus climb); enterPlane(player.group, plane) /
//               exitPlane() mirror enterVehicle/exitVehicle; while the
//               player is on foot the plane is simply not updated and
//               sits parked on the strip (call plane.resetToPark() to
//               put it back after a rough landing far from the strip).
//   sw.js:      add './modules/city-plane.js' to CORE (18 entries).
//
// This file imports NOTHING except the fuel helpers (THREE comes from
// ctx / the caller), so it runs in the node harness with real
// three@0.160.0 and in the game.
// ============================================================================
import { fuelTick, fuelTopSpeedMs } from './city-fuel.js'; // ROUND 13 (W5): fuel drain

/* ================= Constants ================= */

// Runway + park spot + hangar + windsock (frozen once integrated).
export const AIRSTRIP = {
  runway: {
    cx: 145, cz: -150, length: 90, width: 12,
    xMin: 100, xMax: 190, zMin: -156, zMax: -144,
  },
  // East end, facing west (-x). Take-off west, land east or west.
  parkSpot: { x: 182, z: -150, rotY: -Math.PI / 2 },
  // Taxiway from the ring road (z -104) north to the runway (z -144).
  taxiway: { x: 150, cz: -124, length: 40, width: 8 },
  hangar: { x: 182, z: -168, w: 10, d: 8, h: 4.5 },
  windsock: { x: 140, z: -138, h: 4.2 },
  sign: { x: 150, z: -106 }, // AIRSTRIP sign at the taxiway's south end
};

// Same "near vehicle" distance as the cars (vehicles.js ENTER_DISTANCE).
export const PLANE_ENTER_DISTANCE = 4.2;
// R28D: the flyable plane is the 30.7 m airliner GLB — a 4.2 m gate
// on its CENTRE forces the pilot to walk through the fuselage/wing
// to board. Boarding radius for the airliner visual is 12 m (covers
// standing beside the cockpit/door); the light-plane fallback keeps
// 4.2 m. index.html's nearestPlane() must use planeEnterDistance()
// too (coordinator wiring — see r28d-airports-notes.md).
export function planeEnterDistance(plane) {
  return plane && plane.visual === 'glb-airliner' ? 12 : PLANE_ENTER_DISTANCE;
}

// R31 (owner airplane refs 6 Dec): the flyable plane is the Vinish
// "Narrow-Body Jet" (passenger-jets pack, CC BY 4.0) — large modern
// white twin-engine passenger jet, recoloured white/dark-green
// (fictional, NO airline name/logo/livery), decimated 29,440 ->
// 14,922 tris and scaled x0.82 to 30.64 m long x 29.48 m span x
// 9.60 m tall (same footprint class as the old 30.68 m airliner, so
// park spot / flight / camera are unchanged). It REPLACES the old
// "Airliner" model inside the SAME file path, so index.html's boot
// preload and sw.js CORE keep working with no wiring change
// (coordinator: bump the SW cache version so phones fetch the new
// bytes). Nose +Z, Fan_1/Fan_2 spin about local Z, Wheel_* about
// local X, Gear_* fold aft (rotation.x +90°). Passenger jet now —
// the old procedural blue cargo-door panel is gone.
export const AIRLINER_GLB_FILE = 'assets/vehicles/vinish-airliner.glb';

// Flight tuning (arcade — feels like flying, not a sim).
export const PLANE_TUNING = {
  maxSpeed: 55,       // m/s (~198 km/h) at full throttle
  accel: 7,           // m/s^2 toward the throttle target speed
  decel: 10,          // m/s^2 when throttling back (drag)
  brakeDecel: 14,     // m/s^2 with the brake held (ground only)
  liftoffSpeed: 25,   // m/s — lifts off if the pilot is pulling up
  autoLiftoffSpeed: 28, // m/s — lifts off on its own at full throttle
  stallSpeed: 15,     // m/s — below this the plane sinks gently
  maxAlt: 60,         // m ceiling (soft clamp)
  turnRate: 0.5,      // rad/s max turn in the air
  bankMax: 0.6,       // rad (~35 deg) max bank
  pitchMax: 0.28,     // rad (~16 deg) max pitch up/down
  groundTurnRate: 0.6, // rad/s nose-wheel steering on the ground
  maxSinkSmooth: 4,   // m/s sink at touchdown for a smooth landing
  maxSinkRough: 8,    // m/s sink above this = hard landing (stops dead)
  maxSink: 12,        // m/s — vertical-speed clamp (round 5: was 8, so a
  // hard landing could never happen — sink could never exceed 8; 12
  // makes a full dive actually dangerous. Stall sink is unchanged:
  // at speed 0 the sink is still (15-0)*0.25 = 3.75 m/s.)
};

/* ================= Round 5 (Worker D) — air collision + crash + sounds ===
   (a) AIR BUILDING-COLLISION. The world collider list is 2D AABBs
   { minX, maxX, minZ, maxZ } with NO height (buildings.js / world.js
   never store one), so each collider is treated as a vertical prism
   from y=0 up to a CONSERVATIVE default top (see PLANE_AIR below).
   Every real building is SHORTER than its tier default — downtown
   towers ≤ ~33 m (32 m landmark + cap), village houses ≤ ~7.2 m,
   bazaar ≤ ~11.5 m, beach cafes ≤ ~9 m, mall walls/roof ≤ 14.6 m,
   gate houses ≤ ~7.4 m, hangar ≤ ~5.5 m — so the plane can NEVER
   pass through a real building. The price: low flight over a LOW
   building is blocked up to its tier height (e.g. no 8 m pass over
   a village house) until a later round stores a real maxY per
   collider — if a collider DOES carry maxY (or height), that exact
   value is used instead of the tier default. Only building-sized
   footprints count (props — poles, stalls, benches, parked cars —
   are ignored in the air). The plane is pushed OUT of the prism
   (slide along the face, speed kept) and never ends up inside.
   (b) ENGINE/PROP/WIND SOUNDS. createPlaneSounds() — Web Audio
   GENERATED only, no files. The plane never touches window /
   document / AudioContext directly: the coordinator injects the
   game's context (see enableSounds / opts.getAudioContext). With
   no context the helper does NOTHING and never throws.
   (c) CRASH MODEL. Damage 0–100 (getState().damage). Gentle
   landing +0. Rough landing +10. Hard landing +20..+40 by sink.
   Gentle building graze +0; hard building hit (≥35 m/s) +25.
   At 100 the plane resets to the park spot (182,−150), damage 0.
   NO explosion, NO gore, NO blood — same as the rest of the game.
   All events go through ONE hook, opts.onPlaneEvent (or
   plane.setEventHandler(fn)): { type, textEn, textUr, damage, ... }
   types: 'building' | 'damage' | 'reset'. Coordinator wiring is
   documented at the bottom of this file (no world.js edit needed —
   plane.setBuildingColliders(world.colliders) from index.html). */

export const PLANE_AIR = {
  radius: 2.0,          // m — collision circle around the plane centre
  // (fuselage + margin; wingtips may visually graze a face at the
  // extreme edge — accepted, arcade. 4.5 m would block the avenues.)
  topMargin: 0.5,       // m — must clear a roof by this much to fly over
  defaultTopTower: 34,  // m — both footprint dims >= 8 m (downtown towers)
  defaultTopMid: 12,    // m — both dims >= 5 m (houses, bazaar, shops)
  defaultTopWall: 15,   // m — one dim >= 8 m, other < 5 m (mall walls)
  minDimBuilding: 5,    // m — both dims >= this = a building, not a prop
  warningCooldownS: 1.5, // s — min gap between building warnings
  hardHitSpeed: 35,     // m/s at contact start = a HARD building hit
  hardHitDamage: 25,    // damage from one hard building hit
  hardHitSpeedKeep: 0.6, // speed kept after a hard hit (scrubs speed)
  grazeSpeedKeep: 0.9,  // speed kept after a gentle graze
};

export const PLANE_DAMAGE = {
  max: 100,             // damage 100 = wrecked -> reset to park, repaired
  roughLanding: 10,     // damage from a rough landing (sink 4..8 m/s)
  hardLandingBase: 20,  // damage from a hard landing (sink > 8 m/s)
  hardLandingPerMs: 5,  // +damage per m/s of sink above 8
  hardLandingMax: 40,   // cap for one hard landing (sink 12 -> +40)
};

/* ================= Small helpers ================= */

function triCount(geo) {
  const n = geo.index ? geo.index.count : geo.attributes.position.count;
  return n / 3;
}

// Merge same-material parts into ONE geometry (one draw call per
// material). All primitives here are indexed with position/normal/uv.
// parts: [{ geo, pos:[x,y,z], rot:[rx,ry,rz], scl:[sx,sy,sz], color? }]
// If every part has a color, a 'color' attribute is added (vertex
// colours — used for the red/green/white nav lights in one mesh).
function mergeParts(THREE, parts) {
  let vCount = 0, iCount = 0;
  const hasColor = parts.length > 0 && parts.every((p) => p.color);
  const geos = [];
  for (const p of parts) {
    const g = p.geo.clone();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(p.rot[0], p.rot[1], p.rot[2])),
      new THREE.Vector3(p.scl[0], p.scl[1], p.scl[2]));
    g.applyMatrix4(m);
    geos.push(g);
    vCount += g.attributes.position.count;
    iCount += g.index.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const col = hasColor ? new Float32Array(vCount * 3) : null;
  const idx = new Uint32Array(iCount);
  let vOff = 0, iOff = 0;
  for (let pi = 0; pi < geos.length; pi++) {
    const g = geos[pi];
    pos.set(g.attributes.position.array, vOff * 3);
    nor.set(g.attributes.normal.array, vOff * 3);
    uv.set(g.attributes.uv.array, vOff * 2);
    if (col) {
      const c = parts[pi].color;
      for (let v = 0; v < g.attributes.position.count; v++) {
        col[(vOff + v) * 3] = c.r;
        col[(vOff + v) * 3 + 1] = c.g;
        col[(vOff + v) * 3 + 2] = c.b;
      }
    }
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
    vOff += g.attributes.position.count;
    iOff += src.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/* ================= Airstrip (static) ================= */

/**
 * Build the airstrip into the frozen world context (same shape as the
 * other city builders: buildRoads / buildBuildings / ...).
 * @param {Object} ctx — frozen ctx (CITY-PLAN.md §4)
 * @returns {{ colliders, runway, parkSpot, hangar, windsock, sockGroup,
 *            update(dt, t), tris, drawCalls, drawCallsMarginal, meshes }}
 *   colliders: [{ minX, maxX, minZ, maxZ }] — hangar + windsock pole.
 *   update(dt, t): animate the windsock (call from world.update()).
 *   tris: total triangles added by the strip. drawCalls: standalone
 *   count (distinct bucket materials + separate meshes). Marginal is
 *   the in-game cost — materials whose bucket already exists cost 0.
 */
export function buildAirstrip(ctx) {
  const { THREE, group, bucketAdd, xform } = ctx;
  const mats = ctx.mats;
  let tris = 0;
  const bucketMats = new Set(); // distinct materials sent to bucketAdd
  const marginalMats = new Set(); // materials NEW to the scene (cost a draw call)
  let separateMeshes = 0;
  const colliders = [];

  function add(material, geo, matrix, opts, isNewMaterial) {
    bucketAdd(material, geo, matrix, opts || {});
    tris += triCount(geo);
    bucketMats.add(material);
    if (isNewMaterial) marginalMats.add(material);
  }

  const R = AIRSTRIP.runway;
  const TW = AIRSTRIP.taxiway;
  const H = AIRSTRIP.hangar;
  const W = AIRSTRIP.windsock;
  const S = AIRSTRIP.sign;

  // --- Runway + taxiway slabs: shared road asphalt (wet-look
  // registered, same as the avenues — reads as a real runway, not a
  // grey box). Both slabs share ONE material = one bucket.
  const runwayMat = mats.roadMaterial();
  add(runwayMat, ctx.boxGeo, xform(R.cx, 0.04, R.cz, 0, R.length, 0.08, R.width),
    { receiveShadow: true }, true);
  add(runwayMat, ctx.boxGeo, xform(TW.x, 0.04, TW.cz, 0, TW.width, 0.08, TW.length),
    { receiveShadow: true }, true);

  // --- Markings: white paint, one bucket (centreline dashes, threshold
  // piano keys at both ends, edge lines, taxiway dashes). Thin boxes
  // just above the slab (top 0.10 vs slab top 0.08) so they never z-fight.
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const markY = 0.09, markH = 0.02;
  for (let i = 0; i < 9; i++) {
    const x = 108 + i * 9;
    add(paintMat, ctx.boxGeo, xform(x, markY, R.cz, 0, 4, markH, 0.5),
      { receiveShadow: true }, true);
  }
  for (const x of [102.5, 187.5]) {
    for (const z of [-153.5, -151, -149, -146.5]) {
      add(paintMat, ctx.boxGeo, xform(x, markY, z, 0, 4, markH, 1.5),
        { receiveShadow: true }, true);
    }
  }
  for (const z of [-155.4, -144.6]) {
    add(paintMat, ctx.boxGeo, xform(R.cx, markY, z, 0, 88, markH, 0.3),
      { receiveShadow: true }, true);
  }
  for (const z of [-112, -122, -132, -142]) {
    add(paintMat, ctx.boxGeo, xform(TW.x, markY, z, 0, 0.5, markH, 4),
      { receiveShadow: true }, true);
  }

  // --- Hangar: cream walls + red gable roof (ridge along x) + dark
  // south door facing the runway, all in shared buckets (0 marginal
  // draw calls).
  add(mats.houseWallMats[0], ctx.boxGeo,
    xform(H.x, H.h / 2, H.z, 0, H.w, H.h, H.d), { castShadow: true, receiveShadow: true }, false);
  const roofGeo = new THREE.CylinderGeometry(5.9, 5.9, H.w + 0.6, 3, 1);
  roofGeo.rotateZ(Math.PI / 2);  // prism axis -> along x (ridge along x)
  roofGeo.rotateX(-Math.PI / 2); // apex up
  add(mats.roofMat, roofGeo, xform(H.x, H.h + 0.67, H.z, 0, 1, 0.226, 1),
    { castShadow: true }, false);
  add(mats.darkWindowMat, ctx.boxGeo,
    xform(H.x, 1.75, H.z + H.d / 2 + 0.05, 0, 6, 3.5, 0.1),
    { castShadow: true }, false);
  colliders.push({
    minX: H.x - H.w / 2, maxX: H.x + H.w / 2,
    minZ: H.z - H.d / 2, maxZ: H.z + H.d / 2,
  });

  // --- Windsock pole (shared pole bucket) + sock (own orange mesh —
  // it has to swing, so it cannot merge into a static bucket).
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, W.h, 8);
  add(mats.poleMat, poleGeo, xform(W.x, W.h / 2, W.z, 0, 1, 1, 1),
    { castShadow: true }, false);
  colliders.push({
    minX: W.x - 0.3, maxX: W.x + 0.3, minZ: W.z - 0.3, maxZ: W.z + 0.3,
  });
  const sockGroup = new THREE.Group();
  sockGroup.position.set(W.x, W.h, W.z);
  const sockMat = new THREE.MeshStandardMaterial({
    color: 0xff6a1a, roughness: 0.7, side: THREE.DoubleSide,
  });
  const sockGeo = new THREE.ConeGeometry(0.35, 1.6, 8);
  sockGeo.rotateZ(-Math.PI / 2 - 0.1); // streams horizontally, slight droop
  const sock = new THREE.Mesh(sockGeo, sockMat);
  sock.position.set(0.85, -0.08, 0);
  sock.castShadow = true;
  sockGroup.add(sock);
  group.add(sockGroup);
  separateMeshes += 1;
  tris += triCount(sockGeo);

  // --- Runway edge lights: tiny warm boxes in the shared lamp bucket
  // (0 marginal draw calls) — they read as lights at night.
  const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  for (const x of [105, 125, 145, 165, 185]) {
    for (const z of [-155.5, -144.5]) {
      add(mats.lampHeadMat, lightGeo, xform(x, 0.15, z, 0, 1, 1, 1), {}, false);
    }
  }

  // --- AIRSTRIP sign at the taxiway's south end, facing the ring road
  // (rotY 0 = faces +z, south), on two posts. A driving player sees
  // it from the road — it advertises the strip.
  for (const x of [S.x - 1.5, S.x + 1.5]) {
    add(mats.poleMat, ctx.boxGeo, xform(x, 1.6, S.z, 0, 0.15, 3.2, 0.15),
      { castShadow: true }, false);
  }
  if (ctx.addSign) ctx.addSign('AIRSTRIP', '#ffd27a', S.x, 3.4, S.z, 0, 5);
  tris += 2; // the sign plane (addSign's own mesh)
  separateMeshes += 1;

  // Windsock wander: slow, smooth, never snapping (smoothness is #1).
  function update(dt, t) {
    if (sockGroup) sockGroup.rotation.y = 0.6 + Math.sin((t || 0) * 0.4) * 0.5;
  }

  return {
    colliders,
    runway: { ...R },
    taxiway: { ...TW },
    parkSpot: { ...AIRSTRIP.parkSpot },
    hangar: { ...H },
    windsock: { ...W },
    sign: { ...S },
    sockGroup,
    update,
    tris: Math.round(tris),
    drawCalls: bucketMats.size + separateMeshes,
    drawCallsMarginal: marginalMats.size + separateMeshes,
    meshes: separateMeshes,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/* ================= Round 5 — air-collider prep (module level) ============= */

// Top height of one 2D world collider, treated as a vertical prism.
// A real maxY/height wins when present (a later round can store real
// heights in buildBuildings/world colliders and this picks them up
// with no code change); otherwise the conservative tier default.
function airTopFor(c) {
  // ROUND 15 (W12 — R14 §4-18): water is flat. A sea/lake AABB tagged
  // water:true has top 0, never the 34 m tower tier. Before this, every
  // big flat water rect read as a 34 m invisible wall for low flight.
  if (c.water) return 0;
  if (typeof c.maxY === 'number' && c.maxY > 0) return c.maxY;
  if (typeof c.height === 'number' && c.height > 0) return c.height;
  const w = c.maxX - c.minX, d = c.maxZ - c.minZ;
  const mn = Math.min(w, d), mx = Math.max(w, d);
  if (mn >= 8) return PLANE_AIR.defaultTopTower;
  if (mn >= PLANE_AIR.minDimBuilding) return PLANE_AIR.defaultTopMid;
  if (mx >= 8) return PLANE_AIR.defaultTopWall;
  return 0; // prop-sized (pole, stall, bench, parked car) — ignored in the air
}

// Filter a world collider list down to the air colliders: building-sized
// footprints only, each with its prism top. Returns a NEW array (the
// source list is never copied or rebuilt — this just references it).
// With the current world list (864 colliders, Round 8) this keeps 369:
// 30 with maxY (skyline) + 339 by footprint tier (tower/mid/wall),
// the rest props skipped. (Round 7: 555 colliders -> 175.)
function buildAirColliders(list) {
  const out = [];
  if (!list) return out;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c || typeof c.minX !== 'number') continue;
    const top = airTopFor(c);
    if (top <= 0) continue;
    out.push({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, top });
  }
  return out;
}

/* ================= Round 5 — plane sounds (generated Web Audio only) ===== */

/**
 * Self-contained generated-sound helper for the plane (same style as
 * police.js AudioSystem — oscillator pitch follows throttle, filtered
 * noise follows airspeed — but written here, not duplicated from it).
 * NO external audio files, NO copyrighted audio. NO browser globals:
 * the AudioContext comes ONLY from opts.getAudioContext() (the
 * coordinator injects the game's context, e.g. () => audio.ctx).
 * With no context — headless test, muted browser, audio never
 * initialised — every method is a silent no-op and NEVER throws.
 *
 * Node graph (built lazily on first update with a context):
 *   engine: sawtooth osc (55 + throttle*145 Hz, cf. police.js car
 *           engine 55..200 Hz) -> lowpass (380 + throttle*900 Hz)
 *           -> gain (0.04 + throttle*0.05 while flying) -> master
 *   prop:   square osc (90 + throttle*160 Hz) -> gain
 *           (0.012 + throttle*0.018) -> master  (prop buzz)
 *   wind:   looped 2 s white-noise buffer -> bandpass
 *           (400 + airspeedFrac*900 Hz) -> gain (0..0.12 by airspeed)
 *           -> master  (only while airborne)
 *   master: gain 0.9 (0 when muted via opts.isMuted / setMuted) -> destination
 *
 * @param {Object} [opts]
 * @param {Function} [opts.getAudioContext] — () => AudioContext | null
 * @param {Function|boolean} [opts.isMuted] — () => bool, or a bool
 * @param {boolean} [opts.muted] — initial mute flag (when no isMuted fn)
 * @returns {{ update(dt, s), setMuted(m), setEnabled(on), stop(),
 *            dispose(), ready, nodes }}
 *   update(dt, { throttle 0..1, speed m/s, airborne bool })
 *   nodes: { engineOsc, propOsc, windSrc, master } (nulls until ready)
 */
export function createPlaneSounds(opts = {}) {
  const getCtx = typeof opts.getAudioContext === 'function'
    ? opts.getAudioContext : () => null;
  const isMutedFn = typeof opts.isMuted === 'function'
    ? opts.isMuted
    : () => !!opts.muted;
  let ac = null;
  let master = null;
  let engineOsc = null, engineGain = null, engineFilter = null;
  let propOsc = null, propGain = null;
  let windSrc = null, windGain = null, windFilter = null;
  let ready = false;
  let enabled = true;
  let mutedFlag = !!opts.muted;

  function zeroGains() {
    try {
      const t = ac ? ac.currentTime : 0;
      if (engineGain) engineGain.gain.setTargetAtTime(0, t, 0.05);
      if (propGain) propGain.gain.setTargetAtTime(0, t, 0.05);
      if (windGain) windGain.gain.setTargetAtTime(0, t, 0.05);
    } catch (e) { /* never throw */ }
  }

  // Build the graph once a context exists. False = no context (yet).
  function init() {
    if (ready) return true;
    try {
      ac = getCtx() || null;
      if (!ac) return false;
      if (ac.state === 'suspended' && typeof ac.resume === 'function') {
        try { const r = ac.resume(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch (e) { /* ignore */ }
      }
      master = ac.createGain();
      master.gain.value = 0.9;
      master.connect(ac.destination);

      engineOsc = ac.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineFilter = ac.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ac.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();

      propOsc = ac.createOscillator();
      propOsc.type = 'square';
      propOsc.frequency.value = 90;
      propGain = ac.createGain();
      propGain.gain.value = 0;
      propOsc.connect(propGain);
      propGain.connect(master);
      propOsc.start();

      const len = Math.floor(ac.sampleRate * 2);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ac.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      windFilter = ac.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 400;
      windFilter.Q.value = 0.8;
      windGain = ac.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      ready = true;
    } catch (e) {
      // Audio unavailable or stub-incomplete: stay silent, never throw.
      ready = false;
      ac = null;
    }
    return ready;
  }

  return {
    get ready() { return ready; },
    get nodes() {
      return { engineOsc, propOsc, windSrc, master };
    },

    update(_dt, s = {}) {
      if (!enabled) { if (ready) zeroGains(); return; }
      if (!init()) return; // no AudioContext: do nothing, never throw
      try {
        const t = ac.currentTime;
        const thr = Math.max(0, Math.min(1, typeof s.throttle === 'number' ? s.throttle : 0));
        const air = Math.max(0, Math.min(1, (typeof s.speed === 'number' ? s.speed : 0) / 55));
        const on = !!(s.airborne || thr > 0.02);
        const muted = mutedFlag || !!isMutedFn();
        master.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.05);
        engineOsc.frequency.setTargetAtTime(55 + thr * 145, t, 0.08);
        engineFilter.frequency.setTargetAtTime(380 + thr * 900, t, 0.1);
        engineGain.gain.setTargetAtTime(on ? 0.04 + thr * 0.05 : 0, t, 0.1);
        propOsc.frequency.setTargetAtTime(90 + thr * 160, t, 0.08);
        propGain.gain.setTargetAtTime(on ? 0.012 + thr * 0.018 : 0, t, 0.1);
        windFilter.frequency.setTargetAtTime(400 + air * 900, t, 0.1);
        windGain.gain.setTargetAtTime(s.airborne ? air * 0.12 : 0, t, 0.15);
      } catch (e) { /* a dead context must never break flight */ }
    },

    setMuted(m) {
      mutedFlag = !!m;
      if (ready) {
        try { master.gain.setTargetAtTime(mutedFlag ? 0 : 0.9, ac.currentTime, 0.05); } catch (e) { /* ignore */ }
      }
      return mutedFlag;
    },

    setEnabled(on) {
      enabled = !!on;
      if (!enabled) zeroGains();
      return enabled;
    },

    stop() { this.setEnabled(false); },

    dispose() {
      try {
        zeroGains();
        if (engineOsc) { try { engineOsc.stop(); } catch (e) { /* already stopped */ } }
        if (propOsc) { try { propOsc.stop(); } catch (e) { /* already stopped */ } }
        if (windSrc) { try { windSrc.stop(); } catch (e) { /* already stopped */ } }
      } catch (e) { /* ignore */ }
      ready = false;
      ac = null; master = null;
      engineOsc = null; engineGain = null; engineFilter = null;
      propOsc = null; propGain = null;
      windSrc = null; windGain = null; windFilter = null;
    },
  };
}

/* ================= Flyable plane (dynamic) ================= */

/**
 * Create the ONE flyable plane. Our own low-poly single-prop design:
 * white clearcoat fuselage + gold cheatline, dark-glass canopy,
 * 3-wheel fixed gear, spinning prop, red/green/white nav lights.
 * @param {Object} THREE — the three module (index.html already imports it)
 * @param {THREE.Scene} scene
 * @param {Object} [opts]
 * @param {Object} [opts.parkSpot] — { x, z, rotY } (default AIRSTRIP.parkSpot)
 * @param {Object} [opts.runway] — AIRSTRIP.runway (for landing checks)
 * @param {Object} [opts.bounds] — { minX, maxX, minZ, maxZ } (default +/-195)
 * @param {Function} [opts.resolveCollision] — world.resolveCollision(pos, r)
 *   (ground only: the plane stops at walls while taxiing, like the cars)
 * @param {Array} [opts.buildingColliders] — world.colliders (the SAME
 *   array world.js already builds — reused, never copied). Air
 *   collision prisms are filtered from it (round 5). May also be set
 *   later with plane.setBuildingColliders(world.colliders).
 * @param {Function} [opts.onPlaneEvent] — (ev) => {} for round-5 events
 *   { type: 'building'|'damage'|'reset', textEn, textUr, damage, ... }.
 *   May also be set later with plane.setEventHandler(fn).
 * @param {Object} [opts.sounds] — a createPlaneSounds() instance, or
 *   use plane.enableSounds(getAudioContext, isMuted) after creation.
 * @param {Function} [opts.getAudioContext] — () => AudioContext | null
 *   (shorthand for enableSounds; the game's context, e.g. audio.ctx)
 * @param {Function|boolean} [opts.isAudioMuted] — () => bool, or a bool
 * @param {Object} [opts.glbScene] — preloaded airliner GLB scene
 *   (ROUND 14 W17 cargo plane; null = procedural light plane).
 *   The plane exposes camBack/camHeight for the fly chase camera
 *   (24/5 for the airliner, 10/3.2 for the light plane) and
 *   getState().visual ('glb-airliner' | 'procedural').
 * @returns {Object} plane — { group, update(dt, input), setPosition,
 *   getPosition, getState, resetToPark, stop, remove, tris, drawCalls,
 *   airborne, speed, damage, ... } (see the header contract)
 */
export function createPlane(THREE, scene, opts = {}) {
  const T = PLANE_TUNING;
  const parkSpot = opts.parkSpot || AIRSTRIP.parkSpot;
  const runway = opts.runway || AIRSTRIP.runway;
  // ROUND 14 (W17): destination strips count as runways too — a
  // gentle touchdown on one is a SMOOTH landing, not a rough one.
  // Same rect shape as AIRSTRIP.runway ({ xMin, xMax, cz, width }).
  const extraRunways = Array.isArray(opts.extraRunways) ? opts.extraRunways : [];
  const allRunways = [runway, ...extraRunways];
  function onAnyRunway(x, z) {
    for (const r of allRunways) {
      if (!r || typeof r.xMin !== 'number') continue;
      // ROUND 14 (W17): two runway shapes. The home runway is E–W
      // { xMin, xMax, cz, width }; destination + Airport 2 strips
      // are N–S axis-aligned rects { xMin, xMax, zMin, zMax } (the
      // strip object carries both). Same +5/+2 margin either way —
      // a gentle touchdown on a destination strip is SMOOTH.
      if (typeof r.zMin === 'number' && typeof r.zMax === 'number') {
        if (x >= r.xMin - 5 && x <= r.xMax + 5 && z >= r.zMin - 2 && z <= r.zMax + 2) return true;
      } else if (typeof r.cz === 'number' && typeof r.width === 'number') {
        if (x >= r.xMin - 5 && x <= r.xMax + 5
          && Math.abs(z - r.cz) <= r.width / 2 + 2) return true;
      }
    }
    return false;
  }
  const bounds = opts.bounds || { minX: -195, maxX: 195, minZ: -195, maxZ: 195 };
  planeBounds = bounds; // ROUND 14 (W17): exitPlane clamps to this
  // ROUND 14 (W17): preloaded airliner GLB scene (or null) — the
  // cargo-plane visual. world.js reads it from the furniture cache.
  const glbScene = opts.glbScene || null;
  const resolveCollision = opts.resolveCollision || null;
  // Round 5: the SAME world collider array (live reference — world.js
  // keeps pushing into it after the plane is created: mall split, gate
  // houses. The filtered air list is rebuilt whenever its length
  // changes, so late colliders are picked up automatically).
  let buildingColliderSource = opts.buildingColliders || opts.airColliders || opts.colliders || null;
  let onPlaneEvent = typeof opts.onPlaneEvent === 'function' ? opts.onPlaneEvent : null;
  let sounds = opts.sounds || null;
  if (!sounds && (typeof opts.getAudioContext === 'function' || opts.isAudioMuted !== undefined)) {
    sounds = createPlaneSounds({
      getAudioContext: opts.getAudioContext,
      isMuted: opts.isAudioMuted,
    });
  }

  // --- High-tier materials (same treatment as the drivable cars:
  // clearcoat paint + env reflections + dark glass). One material per
  // merged mesh = 6 draw calls for the whole plane.
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f2ea, roughness: 0.32, metalness: 0.15,
    clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 1.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x14141a, roughness: 0.75, metalness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd8a928, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.2,
  });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // heading, then pitch, then bank
  scene.add(group);

  // ROUND 14 (W17) — cargo-plane visual. When the airliner GLB was
  // preloaded, it IS the plane (same flight model, same park spot,
  // same group transform — only the visual changes). The procedural
  // light-plane block below is skipped then and stays as the fallback
  // when the GLB has not loaded. The GLB already carries nav-lamp
  // materials (Lamp_Red/Green/White), so no lights are added here.
  const useGLB = !!glbScene;
  let glbParts = null; // { fans, gears, wheels } — animated in update()
  let glbTris = 0;
  let glbDrawCalls = 0;
  let propGroup = null; // procedural prop (null when the GLB is used)
  let gearRetract = 0; // 0 = gear down, 1 = gear up (eased in update)
  if (useGLB) {
    const glb = glbScene.clone();
    glb.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        glbTris += triCount(o.geometry);
        glbDrawCalls += 1;
      }
    });
    group.add(glb);
    const byName = (n) => glb.getObjectByName(n);
    glbParts = {
      // R31 Narrow-Body Jet fans are Fan_1/Fan_2 (old Airliner: Fan_L/R).
      fans: [byName('Fan_1'), byName('Fan_2'), byName('Fan_L'), byName('Fan_R')].filter(Boolean),
      gears: [byName('Gear_L'), byName('Gear_Nose'), byName('Gear_R')].filter(Boolean),
      wheels: [byName('Wheel_L'), byName('Wheel_Nose'), byName('Wheel_R')].filter(Boolean),
    };
    // R31: no cargo-door panel — this is a passenger jet (cabin
    // windows + door lines are in the GLB itself).
  }

  let tris = 0;
  function addMesh(geo, mat) {
    tris += triCount(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; // real shadows (owner item 9) — sun light only
    group.add(m);
    return m;
  }

  if (!useGLB) {
  // Airframe (nose toward +z, like the cars): tapered fuselage, nose
  // cone, dihedral wing halves, tailplane, fin.
  const fusGeo = new THREE.CylinderGeometry(0.42, 0.28, 5.6, 12);
  fusGeo.rotateX(Math.PI / 2); // axis -> z; wide end (nose) toward +z
  const noseGeo = new THREE.ConeGeometry(0.42, 1.0, 12);
  noseGeo.rotateX(Math.PI / 2); // apex toward +z
  const airframeGeo = mergeParts(THREE, [
    { geo: fusGeo, pos: [0, 1.05, 0.1], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: noseGeo, pos: [0, 1.05, 3.4], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [-2.25, 0.98, 0.6], rot: [0, 0, 0.07], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(4.5, 0.12, 1.5), pos: [2.25, 0.98, 0.6], rot: [0, 0, -0.07], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [-0.8, 1.15, -2.6], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(1.6, 0.08, 0.9), pos: [0.8, 1.15, -2.6], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.1, 1.1, 1.2), pos: [0, 1.7, -2.6], rot: [-0.25, 0, 0], scl: [1, 1, 1] },
    // ROUND 12 (W3 — real look): winglets (small upturned fins at the
    // wingtips), a tapered tail cone, and wing-root fairings hiding
    // the wing/fuselage joint. Same paint material = 0 new draw calls.
    { geo: new THREE.BoxGeometry(0.06, 0.55, 0.7), pos: [-4.45, 1.25, 0.6], rot: [0, 0, 0.12], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.06, 0.55, 0.7), pos: [4.45, 1.25, 0.6], rot: [0, 0, -0.12], scl: [1, 1, 1] },
    { geo: new THREE.ConeGeometry(0.28, 0.5, 8).rotateX(-Math.PI / 2), pos: [0, 1.05, -2.95], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.35, 0.08, 1.5), pos: [-0.55, 1.06, 0.6], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.35, 0.08, 1.5), pos: [0.55, 1.06, 0.6], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(airframeGeo, paintMat);

  // Glass: bubble canopy + sloped windshield.
  const canopyGeo = new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  // ROUND 12 (W3): passenger windows + cockpit side windows — dark
  // glass planes on the fuselage flanks (the fuselage radius tapers
  // 0.42 -> 0.28 from nose to tail, so each window's x sits just
  // proud of the local radius). Same glass material = 0 new draw calls.
  const winGeo = new THREE.PlaneGeometry(0.26, 0.18);
  const winParts = [];
  const winZ = [1.8, 0.9, 0.0, -0.9, -1.8];
  for (const z of winZ) {
    const r = 0.42 - (2.9 - z) * 0.025;
    for (const s of [-1, 1]) {
      winParts.push({ geo: winGeo, pos: [s * (r + 0.01), 1.18, z], rot: [0, s * Math.PI / 2, 0], scl: [1, 1, 1] });
    }
  }
  const cockpitGeo = new THREE.PlaneGeometry(0.35, 0.28);
  for (const s of [-1, 1]) {
    winParts.push({ geo: cockpitGeo, pos: [s * 0.40, 1.20, 1.60], rot: [0, s * Math.PI / 2, 0], scl: [1, 1, 1] });
  }
  const glassGeo = mergeParts(THREE, [
    { geo: canopyGeo, pos: [0, 1.35, 0.9], rot: [0, 0, 0], scl: [1, 0.75, 1.9] },
    { geo: new THREE.BoxGeometry(0.9, 0.5, 0.08), pos: [0, 1.35, 1.95], rot: [-0.5, 0, 0], scl: [1, 1, 1] },
    ...winParts,
  ]);
  addMesh(glassGeo, glassMat);

  // Dark parts: 3 wheels + struts, spinner, exhaust, pitot tube.
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2); // axle across x
  const tailWheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8);
  tailWheelGeo.rotateZ(Math.PI / 2);
  const spinnerGeo = new THREE.ConeGeometry(0.18, 0.5, 8);
  spinnerGeo.rotateX(Math.PI / 2);
  const exhaustGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.6, 6);
  exhaustGeo.rotateX(Math.PI / 2);
  const pitotGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
  pitotGeo.rotateX(Math.PI / 2);
  const darkGeo = mergeParts(THREE, [
    { geo: wheelGeo, pos: [-0.55, 0.32, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: wheelGeo, pos: [0.55, 0.32, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: tailWheelGeo, pos: [0, 0.22, -2.5], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.7, 0.08), pos: [-0.55, 0.65, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.7, 0.08), pos: [0.55, 0.65, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.08, 0.5, 0.08), pos: [0, 0.55, -2.5], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: spinnerGeo, pos: [0, 1.05, 3.95], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: exhaustGeo, pos: [0.45, 0.85, 2.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: pitotGeo, pos: [-2.5, 0.85, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    // ROUND 12 (W3 — real look): wheel fairings (spats) over the main
    // gear struts + an engine intake scoop under the nose. Same dark
    // material = 0 new draw calls.
    { geo: new THREE.BoxGeometry(0.18, 0.62, 0.42), pos: [-0.55, 0.62, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.18, 0.62, 0.42), pos: [0.55, 0.62, 1.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.3, 0.14, 0.4), pos: [0, 0.70, 2.55], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(darkGeo, darkMat);

  // Propeller: spins around the nose (local z). Blades 1.9 m tip to
  // tip — the bottom tip stays 0.1 m above the ground while parked.
  propGroup = new THREE.Group();
  propGroup.position.set(0, 1.05, 4.15);
  group.add(propGroup);
  const propGeo = mergeParts(THREE, [
    { geo: new THREE.BoxGeometry(0.16, 1.9, 0.05), pos: [0, 0, 0], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8).rotateX(Math.PI / 2), pos: [0, 0, 0], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  tris += triCount(propGeo);
  const propMesh = new THREE.Mesh(propGeo, darkMat);
  propMesh.castShadow = true;
  propGroup.add(propMesh);

  // Nav lights (vertex colours, one mesh): red left, green right,
  // white tail + white landing light under the left wing.
  const red = new THREE.Color(0xff2020);
  const green = new THREE.Color(0x20ff40);
  const white = new THREE.Color(0xffffff);
  const lightsGeo = mergeParts(THREE, [
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [-4.5, 0.98, 0.6], rot: [0, 0, 0], scl: [1, 1, 1], color: red },
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [4.5, 0.98, 0.6], rot: [0, 0, 0], scl: [1, 1, 1], color: green },
    { geo: new THREE.SphereGeometry(0.09, 6, 4), pos: [0, 1.3, -2.95], rot: [0, 0, 0], scl: [1, 1, 1], color: white },
    { geo: new THREE.BoxGeometry(0.2, 0.06, 0.3), pos: [-1.5, 0.9, 1.35], rot: [0, 0, 0], scl: [1, 1, 1], color: white },
  ]);
  addMesh(lightsGeo, lightMat);

  // Gold cheatline along both fuselage sides + tail band.
  const goldGeo = mergeParts(THREE, [
    { geo: new THREE.BoxGeometry(0.06, 0.1, 4.6), pos: [-0.52, 1.0, 0.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.06, 0.1, 4.6), pos: [0.52, 1.0, 0.2], rot: [0, 0, 0], scl: [1, 1, 1] },
    { geo: new THREE.BoxGeometry(0.72, 0.1, 0.14), pos: [0, 1.05, -2.7], rot: [0, 0, 0], scl: [1, 1, 1] },
  ]);
  addMesh(goldGeo, goldMat);
  } // end procedural light plane (skipped when the airliner GLB is used)

  // --- Flight state (pre-allocated temps: update() allocates nothing —
  // smoothness is #1, no per-frame garbage, no freezes).
  const pos = { x: parkSpot.x, y: 0, z: parkSpot.z };
  let heading = parkSpot.rotY;
  let speed = 0;       // m/s forward
  let vy = 0;          // m/s vertical
  let pitch = 0;       // rad, >0 = nose up
  let bank = 0;        // rad, >0 = banked right
  let throttle = 0;    // 0..1, eased (engine spool-up)
  let propSpeed = 0;   // rad/s, eased
  let airborne = false;
  let roughLanding = false;
  let hardLanding = false;
  let smoothLanding = false;
  let hitBounds = false;

  // --- Round 5 state: damage, air contact, events, sounds. ---
  let damage = 0;            // 0..100; 100 = wrecked -> reset to park, repaired
  let buildingHits = 0;      // hard + gentle building contacts (episodes)
  let resets = 0;            // times the plane was wrecked and reset
  let inBuildingContact = false; // inside an air-collider episode now
  let buildingContact = false;   // in contact THIS frame (getState)
  let lastWarningAt = -1e9;  // seconds (timeNow) of the last warning event
  let timeNow = 0;           // seconds of flight time (warning cooldown clock)
  let resetThisFrame = false; // a wreck reset happened inside this update()
  let airColliders = buildAirColliders(buildingColliderSource);
  let airSourceLen = buildingColliderSource ? buildingColliderSource.length : -1;

  function refreshAirColliders() {
    const len = buildingColliderSource ? buildingColliderSource.length : -1;
    if (len !== airSourceLen) {
      airColliders = buildAirColliders(buildingColliderSource);
      airSourceLen = len;
    }
  }

  // One round-5 event to the coordinator (toast hook). Never throws
  // into flight: a coordinator handler that throws is swallowed.
  function fireEvent(ev) {
    if (!onPlaneEvent) return;
    try { onPlaneEvent(ev); } catch (e) { /* never break flight */ }
  }

  // Add damage (0 = no-op). At 100 the plane is wrecked: back to the
  // park spot, repaired to 0, coordinator toasted via 'reset'.
  function addDamage(amount, kind, textEn, textUr) {
    if (!amount || amount <= 0 || damage >= PLANE_DAMAGE.max) return;
    damage = Math.min(PLANE_DAMAGE.max, damage + amount);
    fireEvent({
      type: 'damage', kind, amount, damage,
      textEn: textEn || 'Plane damaged',
      textUr: textUr || 'جہاز کو نقصان پہنچا',
    });
    if (damage >= PLANE_DAMAGE.max) {
      resets++;
      plane.resetToPark(); // repairs damage to 0 (see resetToPark)
      resetThisFrame = true;
      fireEvent({
        type: 'reset', damage: 0, resets,
        textEn: 'Plane wrecked — repaired and back at the airstrip',
        textUr: 'جہاز تباہ ہو گیا — مرمت ہو کر واپس ایئرسٹرپ پر آ گیا',
      });
    }
  }

  function applyTransform() {
    group.position.set(pos.x, pos.y, pos.z);
    group.rotation.y = heading;
    group.rotation.x = -pitch; // +pitch (nose up) = negative rotation.x
    group.rotation.z = -bank;  // +bank (right) = right wing down
  }
  applyTransform();

  const plane = {
    group,
    model: 'plane',
    name: 'Grand City Plane',
    // ROUND 14 (W17): the airliner is 30.7 m long — the fly camera
    // must sit further back and higher or it ends up inside the tail.
    tris: useGLB ? Math.round(glbTris) : Math.round(tris),
    drawCalls: useGLB ? glbDrawCalls : 6, // airframe, glass, dark, prop, lights, gold
    camBack: useGLB ? 24 : 10,
    camHeight: useGLB ? 5 : 3.2,
    visual: useGLB ? 'glb-airliner' : 'procedural',

    get airborne() { return airborne; },
    get speed() { return speed; },
    get speedKmh() { return Math.abs(speed) * 3.6; },
    get altitude() { return pos.y; },
    get throttle() { return throttle; },
    get bank() { return bank; },
    get pitch() { return pitch; },
    get roughLanding() { return roughLanding; },
    get hardLanding() { return hardLanding; },
    get smoothLanding() { return smoothLanding; },
    get hitBounds() { return hitBounds; },
    get damage() { return damage; },
    get buildingHits() { return buildingHits; },
    get resets() { return resets; },
    get buildingContact() { return buildingContact; },
    get airColliderCount() { return airColliders.length; },
    get airColliders() { return airColliders; },
    get soundReady() { return !!(sounds && sounds.ready); },
    get sounds() { return sounds; },

    // Round 5 wiring (coordinator may call these after creation
    // instead of passing opts — no world.js edit needed):
    //   plane.setBuildingColliders(world.colliders);
    //   plane.setEventHandler((ev) => showToast(ev.textEn + ' — ' + ev.textUr, 2600));
    //   plane.enableSounds(() => audio.ctx, () => audio.muted);
    setBuildingColliders(list) {
      buildingColliderSource = list || null;
      airColliders = buildAirColliders(buildingColliderSource);
      airSourceLen = buildingColliderSource ? buildingColliderSource.length : -1;
      return airColliders.length;
    },

    setEventHandler(fn) {
      onPlaneEvent = typeof fn === 'function' ? fn : null;
    },

    setSounds(instance) {
      sounds = instance || null;
    },

    enableSounds(getAudioContext, isMuted) {
      sounds = createPlaneSounds({ getAudioContext, isMuted });
      return sounds;
    },

    setSoundsEnabled(on) {
      if (sounds) sounds.setEnabled(on);
    },

    stopSounds() {
      if (sounds) sounds.stop();
    },

    setPosition(x, z, rotY = parkSpot.rotY) {
      pos.x = THREE.MathUtils.clamp(x, bounds.minX, bounds.maxX);
      pos.y = 0;
      pos.z = THREE.MathUtils.clamp(z, bounds.minZ, bounds.maxZ);
      heading = rotY;
      speed = 0; vy = 0; pitch = 0; bank = 0; throttle = 0; propSpeed = 0;
      airborne = false;
      roughLanding = false; hardLanding = false; smoothLanding = false;
      // NOTE: setPosition does NOT repair damage — only resetToPark
      // (the airstrip) does. Repositioning a damaged plane keeps it
      // damaged; that is what the harness relies on between hits.
      inBuildingContact = false; buildingContact = false;
      applyTransform();
    },

    // Park the plane back on the strip (used when the player gets out
    // far from the strip, or after a rough landing off the runway).
    // The strip is the repair point: parking here repairs damage to 0.
    resetToPark() {
      damage = 0;
      plane.setPosition(parkSpot.x, parkSpot.z, parkSpot.rotY);
    },

    // Dead stop in place (collision hit while taxiing) — mirrors
    // vehicles.js stop().
    stop() {
      speed = 0; vy = 0; throttle = 0;
      pitch = 0; bank = 0;
    },

    getPosition() {
      return { x: pos.x, y: pos.y, z: pos.z, rotY: heading };
    },

    getState() {
      return {
        x: pos.x, y: pos.y, z: pos.z, heading,
        speedKmh: plane.speedKmh, altitude: pos.y,
        airborne, throttle, bank, pitch,
        roughLanding, hardLanding, smoothLanding, hitBounds,
        damage, buildingContact, buildingHits, resets,
        airColliders: airColliders.length,
        soundReady: !!(sounds && sounds.ready),
        visual: useGLB ? 'glb-airliner' : 'procedural',
        gearRetract,
      };
    },

    remove() {
      try { if (sounds) sounds.dispose(); } catch (e) { /* ignore */ }
      scene.remove(group);
    },

    /**
     * Fly the plane one frame. Input (same shape as the cars, plus
     * climb): { throttle 0..1, steer -1 (left)..1 (right),
     * climb -1 (descend)..1 (climb), brake bool }.
     * STEER SIGN (verified in the harness — this is the round-3
     * steering bug, so it is tested, not assumed): steer +1 (right)
     * DECREASES rotY, which turns the nose toward the pilot's right
     * from any heading. Bank follows the steer (right = right wing
     * down). Climb +1 pitches the nose up and gains altitude;
     * climb -1 pitches down and loses altitude; climb 0 levels off.
     * The coordinator should clamp dt <= 0.05, as with the cars.
     */
    update(dt, input = {}) {
      if (dt <= 0) return;
      if (dt > 0.05) dt = 0.05; // stable steps — never a jump on a hitch
      timeNow += dt;
      resetThisFrame = false;
      const thrIn = THREE.MathUtils.clamp(
        typeof input.throttle === 'number' ? input.throttle : (input.throttle ? 1 : 0), 0, 1);
      const steer = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
      const climb = THREE.MathUtils.clamp(input.climb || 0, -1, 1);
      const brake = !!input.brake;

      // Engine spool-up: throttle eases (a real engine spools, and a
      // stepped throttle would jerk the take-off roll).
      const thrRate = thrIn > throttle ? 0.9 : 1.2;
      throttle += THREE.MathUtils.clamp(thrIn - throttle, -thrRate * dt, thrRate * dt);

      // Speed chases the throttle target; drag bleeds it when backing off.
      let targetSpeed = throttle * T.maxSpeed;
      if (brake && !airborne) targetSpeed = 0;
      const rate = speed < targetSpeed ? T.accel : (brake && !airborne ? T.brakeDecel : T.decel);
      speed += THREE.MathUtils.clamp(targetSpeed - speed, -rate * dt, rate * dt);
      if (speed < 0.01 && targetSpeed === 0) speed = 0;
      fuelTick(plane, dt); // ROUND 13 (W5): drain by airspeed (20-min tank)
      speed = Math.min(speed, fuelTopSpeedMs(plane)); // ROUND 13 (W5): empty tank = glide down at 5 km/h, taxi to a pump

      const ease = (cur, tgt, k) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));

      if (!airborne) {
        // --- On the ground: nose-wheel steering, take-off roll. ---
        // The steer floor (0.4) keeps the plane turnable at taxi speed:
        // a real plane turns tightly on its nose wheel, and a pilot
        // stuck against the boundary must be able to turn away.
        if (speed > 0.3) {
          heading -= steer * T.groundTurnRate * (0.4 + 0.6 * Math.min(1, speed / 8)) * dt;
        }
        pitch = ease(pitch, (speed > 20 && climb > 0) ? 0.12 : 0, 3);
        bank = ease(bank, 0, 4);
        pos.x += Math.sin(heading) * speed * dt;
        pos.z += Math.cos(heading) * speed * dt;
        pos.y = 0;
        // Liftoff: pulling up at 25 m/s, or on its own at 28 m/s.
        if ((speed >= T.liftoffSpeed && climb > 0.2) || speed >= T.autoLiftoffSpeed) {
          airborne = true;
          vy = 2.5;
          roughLanding = false; hardLanding = false; smoothLanding = false;
        }
        // Taxiing into a wall stops the plane (same as the cars).
        if (resolveCollision) {
          const hit = resolveCollision(pos, 1.2);
          if (hit && speed > 3) speed = 0;
        }
        // Playable bounds on the ground too (same +/-215 — the air
        // branch had this, the ground branch did not, and a taxiing
        // plane could drive straight past the edge into the void).
        hitBounds = false;
        if (pos.x < bounds.minX) { pos.x = bounds.minX; speed *= 0.9; hitBounds = true; }
        if (pos.x > bounds.maxX) { pos.x = bounds.maxX; speed *= 0.9; hitBounds = true; }
        if (pos.z < bounds.minZ) { pos.z = bounds.minZ; speed *= 0.9; hitBounds = true; }
        if (pos.z > bounds.maxZ) { pos.z = bounds.maxZ; speed *= 0.9; hitBounds = true; }
      } else {
        // --- In the air: bank to turn, pitch to climb/descend. ---
        bank = ease(bank, steer * T.bankMax, 3);
        heading -= steer * T.turnRate * THREE.MathUtils.clamp(speed / 25, 0.35, 1) * dt;
        pitch = ease(pitch, climb * T.pitchMax, 2.5);
        vy = Math.sin(pitch) * speed;
        // Gentle sink below stall speed — the plane descends, it never
        // spins or drops out of the sky (arcade, not a sim).
        if (speed < T.stallSpeed) vy -= (T.stallSpeed - speed) * 0.25;
        vy = THREE.MathUtils.clamp(vy, -T.maxSink, 9);
        pos.y += vy * dt;
        if (pos.y > T.maxAlt) { pos.y = T.maxAlt; if (vy > 0) vy = 0; }
        pos.x += Math.sin(heading) * speed * dt;
        pos.z += Math.cos(heading) * speed * dt;
        // Soft boundary (arcade soft wall): within 12 m of the edge
        // the nose eases back toward the city centre, so the plane
        // arcs away instead of grinding along the wall at 1 m/s and
        // never being able to turn (the old behaviour — the pilot
        // could only turn at the stall-speed turn rate). Pilot steer
        // still adds on top; the hard clamp below is only a backstop.
        const edgeDist = Math.min(pos.x - bounds.minX, bounds.maxX - pos.x,
          pos.z - bounds.minZ, bounds.maxZ - pos.z);
        if (edgeDist < 12) {
          const w = (12 - edgeDist) / 12;
          const toCentre = Math.atan2(-pos.x, -pos.z);
          heading += THREE.MathUtils.clamp(wrapAngle(toCentre - heading), -1, 1) * 0.3 * w * dt;
        }
        // Playable bounds (same +/-215 as everything else): soft stop,
        // never a crash, never the void.
        hitBounds = false;
        if (pos.x < bounds.minX) { pos.x = bounds.minX; speed *= 0.9; hitBounds = true; }
        if (pos.x > bounds.maxX) { pos.x = bounds.maxX; speed *= 0.9; hitBounds = true; }
        if (pos.z < bounds.minZ) { pos.z = bounds.minZ; speed *= 0.9; hitBounds = true; }
        if (pos.z > bounds.maxZ) { pos.z = bounds.maxZ; speed *= 0.9; hitBounds = true; }
        // --- Round 5: AIR BUILDING-COLLISION. ---
        // Each building collider is a vertical prism (top = its real
        // maxY when known, else the conservative tier default). The
        // plane is a circle (r = PLANE_AIR.radius) in the horizontal
        // plane; below a roof it is pushed OUT to the nearest face
        // (2 passes, same least-penetration pattern as
        // world.resolveCollision) — it slides along the face, speed
        // kept, and NEVER ends up inside the prism. Above the roof
        // (+ topMargin) there is no collision at all: the plane flies
        // over. A gentle graze costs no damage; a hard hit at contact
        // start (speed >= 35 m/s) costs +25 damage and scrubs speed.
        // Damage is charged ONCE per contact episode, not per frame,
        // and the warning toast fires at most once per 1.5 s while
        // sliding along a face (no toast spam).
        refreshAirColliders();
        buildingContact = false;
        {
          const r = PLANE_AIR.radius;
          let airHit = false;
          for (let p = 0; p < 2; p++) {
            for (let i = 0; i < airColliders.length; i++) {
              const c = airColliders[i];
              if (pos.y >= c.top + PLANE_AIR.topMargin) continue;
              const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
              const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
              const dx = pos.x - cx, dz = pos.z - cz;
              const d2 = dx * dx + dz * dz;
              if (d2 >= r * r) continue;
              airHit = true;
              if (d2 > 1e-9) {
                const d = Math.sqrt(d2);
                pos.x = cx + (dx / d) * r;
                pos.z = cz + (dz / d) * r;
              } else {
                // Centre inside the footprint (teleport / liftoff
                // inside a tower): least-penetration exit, never stuck.
                const pl = pos.x - c.minX, pr = c.maxX - pos.x;
                const pt = pos.z - c.minZ, pb = c.maxZ - pos.z;
                const m = Math.min(pl, pr, pt, pb);
                if (m === pl) pos.x = c.minX - r;
                else if (m === pr) pos.x = c.maxX + r;
                else if (m === pt) pos.z = c.minZ - r;
                else pos.z = c.maxZ + r;
              }
            }
          }
          buildingContact = airHit;
          if (airHit) {
            if (!inBuildingContact) {
              // New contact episode: judge this one impact only.
              inBuildingContact = true;
              buildingHits++;
              const hard = speed >= PLANE_AIR.hardHitSpeed;
              if (hard) {
                speed *= PLANE_AIR.hardHitSpeedKeep;
                addDamage(PLANE_AIR.hardHitDamage, 'building',
                  'Hard hit — building! Plane damaged',
                  'زور سے ٹکر — عمارت! جہاز کو نقصان پہنچا');
              } else {
                speed *= PLANE_AIR.grazeSpeedKeep;
              }
              fireEvent({
                type: 'building', hard, speed, damage,
                textEn: hard
                  ? 'Hard hit — building! Plane damaged'
                  : 'Watch out — building!',
                textUr: hard
                  ? 'زور سے ٹکر — عمارت! جہاز کو نقصان پہنچا'
                  : 'احتیاط — عمارت!',
              });
              lastWarningAt = timeNow;
            } else if (timeNow - lastWarningAt >= PLANE_AIR.warningCooldownS) {
              // Still sliding along the face: remind, at most 1.5 s apart.
              fireEvent({
                type: 'building', hard: false, speed, damage,
                textEn: 'Watch out — building!',
                textUr: 'احتیاط — عمارت!',
              });
              lastWarningAt = timeNow;
            }
          } else {
            inBuildingContact = false;
          }
        }
        // --- Touchdown. (Skipped if a wreck reset already parked the
        // plane this frame — the reset already put it on the ground.) ---
        if (!resetThisFrame && pos.y <= 0) {
          pos.y = 0;
          const sink = -vy;
          // Runway is E-W: x along its length, z across its width.
          // ROUND 14 (W17): the home runway OR any destination strip.
          const onRunway = onAnyRunway(pos.x, pos.z);
          vy = 0;
          pitch = 0;
          bank = 0;
          if (sink <= T.maxSinkSmooth && onRunway) {
            airborne = false;
            smoothLanding = true;
            roughLanding = false; hardLanding = false;
            // Gentle landing: NO damage.
          } else if (sink <= T.maxSinkRough) {
            airborne = false;
            speed *= 0.3; // rough landing: abrupt stop, plane stays put
            roughLanding = true;
            smoothLanding = false; hardLanding = false;
            addDamage(PLANE_DAMAGE.roughLanding, 'landing',
              'Rough landing — plane rattled',
              'کھردری لینڈنگ — جہاز ہل گیا');
          } else {
            airborne = false;
            speed = 0; // hard landing: stops dead (round 5: +damage, see above)
            hardLanding = true;
            smoothLanding = false; roughLanding = false;
            const dmg = Math.min(PLANE_DAMAGE.hardLandingMax,
              PLANE_DAMAGE.hardLandingBase + (sink - T.maxSinkRough) * PLANE_DAMAGE.hardLandingPerMs);
            addDamage(dmg, 'landing',
              'Hard landing! Plane damaged',
              'سخت لینڈنگ! جہاز کو نقصان پہنچا');
          }
        }
      }

      // Propeller spins with the (eased) throttle — still at idle on
      // the ground, a blur at full throttle. Airliner: the two fans
      // spin about local Z instead; wheels roll on the ground only
      // (about local X, radius 0.45 m); the gear folds aft after
      // liftoff and drops again on touchdown.
      propSpeed += (throttle * 45 - propSpeed) * (1 - Math.exp(-2 * dt));
      if (useGLB && glbParts) {
        const spin = propSpeed * dt;
        for (const f of glbParts.fans) f.rotation.z += spin;
        if (!airborne) {
          const roll = (speed / 0.45) * dt;
          for (const w of glbParts.wheels) w.rotation.x += roll;
        }
        gearRetract += ((airborne ? 1 : 0) - gearRetract) * Math.min(1, dt * 1.5);
        for (const g of glbParts.gears) g.rotation.x = gearRetract * Math.PI / 2;
      } else if (propGroup) {
        propGroup.rotation.z += propSpeed * dt;
      }

      // Round 5 sounds: engine pitch follows throttle, prop buzz,
      // wind follows airspeed. Silent no-op with no AudioContext.
      if (sounds) sounds.update(dt, { throttle, speed, airborne });

      applyTransform();
    },
  };

  return plane;
}

/* ================= Enter / exit (mirrors vehicles.js) ================= */

let activePlane = null;
let activePlayer = null;
// ROUND 14 (W17): the bounds of the last plane created (world.js
// passes the real ±430 BOUNDS). exitPlane() clamps the pilot to
// these — the old hardcoded ±195 teleported a pilot who landed at
// a corner destination (e.g. New York, x 382) back to the boundary.
let planeBounds = { minX: -430, maxX: 430, minZ: -430, maxZ: 430 };

/**
 * Put the player in the pilot's seat (within PLANE_ENTER_DISTANCE,
 * same 4.2 m as the cars). Hides the player. Returns the plane, or
 * null if too far away.
 */
export function enterPlane(player, plane) {
  if (!player || !plane || !plane.group) return null;
  if (player.position && plane.group.position) {
    if (player.position.distanceTo(plane.group.position) > planeEnterDistance(plane)) {
      return null;
    }
  }
  activePlane = plane;
  activePlayer = player;
  player.visible = false;
  return plane;
}

/**
 * Step the pilot out on the left side (-2.2 m, as with the cars),
 * clamped to the full city bounds. Returns the player, or null if
 * nobody is flying.
 */
export function exitPlane() {
  if (!activePlane || !activePlayer) return null;
  const plane = activePlane;
  const player = activePlayer;
  activePlane = null;
  activePlayer = null;
  // Silence the engine/prop/wind when the pilot steps out.
  try { if (plane.stopSounds) plane.stopSounds(); } catch (e) { /* ignore */ }
  // Step out on the left side (-2.2 m, as with the cars). Plain trig —
  // this file imports nothing, so no THREE here: offset (-2.2, 0, 0)
  // rotated by the plane's heading is (-2.2 cos h, 0, +2.2 sin h).
  // Clamped to the plane's bounds (ROUND 14 W17: was hardcoded
  // ±195, which teleported a pilot out at a corner destination
  // back to the edge).
  const st = plane.getPosition();
  // R28D: step out clear of the fuselage — 2.2 m is INSIDE the
  // airliner (half-width ~2.4 m at the wing root); use 4.8 m there.
  const out = plane.visual === 'glb-airliner' ? 4.8 : 2.2;
  player.position.x = st.x - out * Math.cos(st.rotY);
  player.position.y = 0;
  player.position.z = st.z + out * Math.sin(st.rotY);
  player.position.x = Math.max(planeBounds.minX, Math.min(planeBounds.maxX, player.position.x));
  player.position.z = Math.max(planeBounds.minZ, Math.min(planeBounds.maxZ, player.position.z));
  player.visible = true;
  return player;
}

/** True while a player is flying the plane. */
export function isFlying() {
  return activePlane !== null;
}

/** The plane currently being flown, or null. */
export function getActivePlane() {
  return activePlane;
}

/* ================= Round 5 — coordinator wiring (index.html only) ======
   No world.js edit is needed. In index.html, right after
   `const plane = world.plane;`, add:
     plane.setBuildingColliders(world.colliders);
     plane.setEventHandler((ev) => showToast(ev.textEn + ' — ' + ev.textUr, 2600));
     plane.enableSounds(() => audio.ctx, () => audio.muted);
   - setBuildingColliders reuses world.colliders (the SAME live array
     world.js builds — 535 entries; the plane filters it to 175 air
     prisms: 67 tower + 94 mid + 14 wall, 360 props skipped). Late
     colliders (mall split, gate houses) are picked up automatically
     because the array is live. If this line is missing, the plane
     simply has no air collision (safe fallback, no crash).
   - onPlaneEvent events (all carry textEn + textUr, EN+UR):
       { type:'building', hard, speed, damage } — contact episode
         start, plus at most one repeat per 1.5 s while sliding.
         Gentle: 'Watch out — building!' / 'احتیاط — عمارت!'
         Hard (≥35 m/s): 'Hard hit — building! Plane damaged' /
         'زور سے ٹکر — عمارت! جہاز کو نقصان پہنچا' (+25 damage)
       { type:'damage', kind:'building'|'landing', amount, damage }
         — damage actually increased (rough landing +10, hard
         landing +20..+40 by sink).
       { type:'reset', damage:0, resets } — damage hit 100: plane
         reset to the park spot (182,−150), repaired to 0.
   - Damage display: plane.getState().damage (0–100). Suggested
     prompt while flying (index.html, ~'Flying — land on the runway'):
       'Flying — land on the runway to exit (ALT ' + Math.round(pst.altitude)
       + ' m — DMG ' + pst.damage + '%)'
     And the old hard-landing toast ('...no damage in v1') is outdated
     — round 5 adds damage; replace it with a damage-aware line.
   - Sounds: enableSounds injects the game's AudioContext (audio.ctx
     from police.js AudioSystem) and mute flag (audio.muted), so the
     plane hum respects the game's sound settings and creates NO
     second context. Before audio.init() runs, ctx is null and the
     plane is silent (never throws). exitPlane() silences the sounds.
   - Thresholds (exact): PLANE_AIR.radius 2.0 m; tops — tower 34 m,
     mid 12 m, wall 15 m (real maxY wins when a collider carries it);
     topMargin 0.5 m; hardHitSpeed 35 m/s (+25 dmg, speed ×0.6);
     graze speed ×0.9, +0 dmg; warningCooldownS 1.5 s;
     PLANE_DAMAGE — rough landing (sink 4..8 m/s) +10, hard landing
     (sink >8) +20 + (sink−8)×5 capped at +40, max 100 → reset.
     Vertical-speed clamp widened 8 → 12 m/s (PLANE_TUNING.maxSink)
     so a hard landing is reachable at all; stall sink unchanged.
   - Budgets: 0 new tris, 0 new meshes, 0 new textures. Harness:
     /tmp/gcc-r5/check-d-plane.mjs (real three@0.160.0, no mocks for
     physics; stubbed AudioContext only for the sound graph check).
   ======================================================================= */

/* ================= R31 — AIRPORT TERMINAL FLOW (Design 1) =============
   Owner order 6 Dec 00:59 PKT: the full airport experience — the
   player enters the terminal, checks in (ticket), goes through
   security, boards, and walks to the plane. Pure logic, no THREE,
   no DOM, no audio: the zones live in city-airdestinations.js
   (AIRPORT_TERMINAL_FLOW) and the coordinator wires ONE update call
   per frame in index.html (see the wiring block below) — no world.js
   edit, no change to the flight model above. Steps must be visited
   IN ORDER: standing in the security zone without a ticket does
   nothing (the prompt keeps pointing at check-in); the plane step
   completes at the flyable jet (A1, 12 m — same radius as
   planeEnterDistance) or at any parked stand (8.5 m). After the
   plane step the flow is done and the player can board the flyable
   jet with the normal plane-enter key. A2's zones are a real
   interior (hollow walls + door gaps); A1's are exterior
   (walkway/forecourt) until the terminal collider is split — see
   r31-airport-notes.md for the exact city-newdistricts.js patch.

   Coordinator wiring (index.html only, after `const plane =
   world.plane;` — world.js already returns airDestResult as
   `world.airDestinations`, no world.js edit needed):
     import { createTerminalFlow } from './modules/city-plane.js';
     const flowA1 = createTerminalFlow(world.airDestinations.terminalFlow.airport1);
     const flowA2 = createTerminalFlow(world.airDestinations.terminalFlow.airport2);
     // per frame, on foot, near an airport (cheap rect pre-check):
     for (const flow of [flowA1, flowA2]) {
       const ev = flow.update(player.group.position.x, player.group.position.z);
       if (ev && ev.advanced) showToast(ev.textEn + ' — ' + ev.textUr, 2600);
       else if (ev && ev.prompt) setTerminalPrompt(ev.prompt); // next step
     }
   (setTerminalPrompt is a suggested one-line HUD prompt; if the
   coordinator prefers toasts only, the `prompt` field can be
   ignored — the advance toasts already name the next step.)
   ======================================================================= */

// Step completion lines (EN + UR), shown when the player ENTERS a step zone.
export const TERMINAL_FLOW_STEP_TEXT = {
  entry: { textEn: 'Welcome to the airport — go to Check-in', textUr: 'ایئرپورٹ میں خوش آمدید — چیک ان کی طرف جائیں' },
  checkin: { textEn: 'Ticket shown — now go through Security', textUr: 'ٹکٹ دکھا دیا — اب سیکیورٹی سے گزریں' },
  security: { textEn: 'Security clear — go to Boarding', textUr: 'سیکیورٹی کلیئر — اب بورڈنگ کی طرف جائیں' },
  boarding: { textEn: 'Boarding pass accepted — walk to your plane', textUr: 'بورڈنگ پاس منظور — اپنے جہاز کی طرف چلیں' },
  plane: { textEn: 'You are at the plane — ready to fly!', textUr: 'آپ جہاز کے پاس ہیں — اڑنے کے لیے تیار!' },
};

export function pointInTerminalZone(rect, x, z) {
  if (!rect || typeof x !== 'number' || typeof z !== 'number') return false;
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

// True when (x, z) is at the flow's plane: the main target
// ({x, z, r}) and/or any stand ({x, z}, standR).
export function terminalPlaneNear(flow, x, z) {
  if (!flow || !flow.plane) return false;
  const p = flow.plane;
  if (typeof p.x === 'number' && typeof p.z === 'number') {
    const dx = x - p.x, dz = z - p.z;
    if (dx * dx + dz * dz <= (p.r || 6.5) * (p.r || 6.5)) return true;
  }
  const sr = p.standR || 8.5;
  for (const s of (p.stands || [])) {
    const dx = x - s.x, dz = z - s.z;
    if (dx * dx + dz * dz <= sr * sr) return true;
  }
  return false;
}

/**
 * Terminal passenger-flow state machine (one per airport).
 * @param {Object} flowDef — one AIRPORT_TERMINAL_FLOW entry
 *   { id, name, exteriorOnly, steps: [{id,label,labelUr,rect}...],
 *     plane: {x?, z?, r?, stands?, standR?} }
 * @returns {{ id, name, exteriorOnly, stepIndex, stepId, ticket,
 *   done, update(x, z), reset(), state(), nextStep() }}
 *   update(x, z): advances when the player stands in the CURRENT
 *     step's zone (or at the plane for the last step). Returns
 *     { advanced, step, done, prompt, textEn, textUr, event } or
 *     null when nothing changed. `prompt` always names the next
 *     step ({ label, labelUr }); `event` is set only on advance
 *     ({ type:'terminal-flow', step, done, ticket, textEn, textUr }).
 *   reset(): back to entry, ticket cleared (e.g. the player flew away).
 */
export function createTerminalFlow(flowDef) {
  const def = flowDef || { id: 'unknown', name: '', steps: [], plane: null };
  const steps = Array.isArray(def.steps) ? def.steps : [];
  // Step ids are the 4 zones + the plane step (always last).
  const ids = [...steps.map((s) => s.id), 'plane'];
  let stepIndex = 0;
  let ticket = false;
  let done = false;

  function stepText(id) {
    return TERMINAL_FLOW_STEP_TEXT[id] || { textEn: '', textUr: '' };
  }
  function currentPrompt() {
    if (done) return null;
    const id = ids[stepIndex];
    if (id === 'plane') return { id: 'plane', label: 'Walk to your plane', labelUr: 'اپنے جہاز تک چلیں' };
    const s = steps[stepIndex];
    return s ? { id: s.id, label: s.label, labelUr: s.labelUr } : null;
  }
  function state() {
    return {
      id: def.id, name: def.name, exteriorOnly: !!def.exteriorOnly,
      stepIndex, stepId: done ? 'done' : ids[stepIndex], ticket, done,
      next: currentPrompt(),
    };
  }

  return {
    id: def.id,
    name: def.name,
    exteriorOnly: !!def.exteriorOnly,
    get stepIndex() { return stepIndex; },
    get stepId() { return done ? 'done' : ids[stepIndex]; },
    get ticket() { return ticket; },
    get done() { return done; },

    update(x, z) {
      if (done) return null;
      const id = ids[stepIndex];
      let inside = false;
      if (id === 'plane') {
        inside = terminalPlaneNear(def, x, z);
      } else {
        const s = steps[stepIndex];
        inside = s ? pointInTerminalZone(s.rect, x, z) : false;
      }
      if (!inside) return { advanced: false, step: id, done: false, prompt: currentPrompt(), textEn: '', textUr: '', event: null };
      if (id === 'checkin') ticket = true;
      const t = stepText(id);
      stepIndex += 1;
      if (stepIndex >= ids.length) done = true;
      const event = {
        type: 'terminal-flow', airport: def.id, step: id,
        done, ticket, textEn: t.textEn, textUr: t.textUr,
      };
      return {
        advanced: true, step: id, done,
        prompt: currentPrompt(), textEn: t.textEn, textUr: t.textUr, event,
      };
    },

    reset() {
      stepIndex = 0;
      ticket = false;
      done = false;
      return state();
    },

    state,
    nextStep: currentPrompt,
  };
}
