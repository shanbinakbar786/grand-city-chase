// ============================================================================
// Grand City Chase — SWIMMING (Worker R14-W12, Round 14)
// ----------------------------------------------------------------------------
//   import { createSwimController, isInWater, SWIM_SPEED, SWIM_Y,
//            SEA_WATER, SEA_WATER_AABBS, LAKE_WATER_AABBS } from './city-swim.js';
//
// The player can swim in the SEA and in GRAND LAKE (not the river —
// the river AABBs stay solid, see below). Pure math + a small state
// machine; no THREE dependency, so the harness can drive it headless.
//
// FROZEN MAP FACTS (verified against city-nature.js / city-terrain.js /
// city-lake.js, 3 Dec 2026):
//   SEA: water plane x -290..290, z 165..225, surface y 0.06
//     (city-nature.js: central plane at (0, 0.06, 195); city-terrain.js:
//     extension water x 230..290 / -290..-230, z 165..225).
//   SEA WATER AABBs (the colliders world.resolveCollision sees):
//     central { -230..-6, 165..225 } + { 6..230, 165..225 } (split
//     around the bridge deck corridor |x| < 6) and the two extension
//     rects { 230..290, 165..225 } + { -290..-230, 165..225 }.
//   LAKE: Grand Lake centre (-120, 268), rect x -155..-85, z 251..285,
//     surface y 0.07 (city-lake.js LAKE / RIVER_WATER_Y).
//   LAKE WATER AABBs: { -155..-121.5, 251..285 } + { -118.5..-85,
//     251..285 } + { -121.5..-118.5, 258..285 } — the 3 m jetty
//     corridor (x -121.5..-118.5, z 251..258) is left OPEN so the
//     player walks onto the jetty; the lake water plane covers the
//     whole rect, jetty included.
//   RIVER: channel x -236..-224 (+ bend), WATER_AABBS in city-river.js.
//     The river is NOT swimmable — its AABBs are never exempted, so a
//     swimmer in the sea is stopped at the river mouth (z 166) exactly
//     like a walker is stopped at the shore.
//
// RULES:
//   - The water-blocking AABBs STAY: a walker can never walk ON water.
//     While swimming, world.setSwimming(true) makes resolveCollision
//     skip ONLY the sea + lake water AABBs (tagged by exact rect match
//     in world.js); every other collider still applies, and the river
//     AABBs never exempt.
//   - ENTER: on foot, within 1.5 m of a water AABB, moving toward
//     the water (input direction within ~72 deg of straight in).
//     The test is against the AABBs, not the water plane rect — the
//     jetty corridor is walkable land inside the lake rect, so a
//     player on the jetty end steps in by walking south off the end.
//     The bridge deck corridor (|x| < 6.5, z 158..232) never enters —
//     walking the bridge stays walking.
//   - SWIM: 2.4 m/s (slower than walk 5.5), swim / tread-water clips
//     (Quaternius UAL, already in MIXAMO_MANIFEST), head above water
//     (group y SWIM_Y = -0.45). The controller clamps the swimmer
//     inside the water rect — they can never swim onto land.
//   - EXIT: within 0.6 m of a land edge of the water rect and moving
//     toward land — back to walking, placed 0.6 m outside the edge.
//     Exiting the lake's north edge inside the jetty corridor
//     (|x + 120| <= 1.5) is reported as how:'jetty'.
//   - Works for all 4 player characters: the swim pose / clips are
//     rig-agnostic (procedural pose in characters.js, UAL clips via
//     the Mixamo clip player in index.html).
//   - Swimming never starts a mission phase and never pays coins; the
//     M16 phase-3 swimmer CAN now be reached by swimming (a real
//     rescue swim — slower than the boat, same 300 s limit).
// ============================================================================
import { LAKE, LAKE_JETTY } from './city-lake.js';

export const SWIM_SPEED = 2.4;  // m/s — a real swimming pace, slower than walk (5.5)
export const SWIM_Y = -0.45;    // player group y while swimming — body in the water, head above it
export const SEA_WATER = { minX: -290, maxX: 290, minZ: 165, maxZ: 225, waterY: 0.06 };
export const LAKE_WATER = { minX: LAKE.x0, maxX: LAKE.x1, minZ: LAKE.z0, maxZ: LAKE.z1, waterY: LAKE.waterY };

// The water-blocking AABBs, exactly as the builders push them into
// world.colliders (city-nature.js:841-842, city-terrain.js:232-233,
// city-lake.js addCol x3). world.js tags colliders matching these rects
// for the swim exemption; the river AABBs are deliberately NOT listed.
export const SEA_WATER_AABBS = [
  { minX: -230, maxX: -6, minZ: 165, maxZ: 225 },   // central sea, west of the bridge
  { minX: 6, maxX: 230, minZ: 165, maxZ: 225 },    // central sea, east of the bridge
  { minX: 230, maxX: 290, minZ: 165, maxZ: 225 },  // extension sea, east
  { minX: -290, maxX: -230, minZ: 165, maxZ: 225 }, // extension sea, west
];
export const LAKE_WATER_AABBS = [
  { minX: LAKE.x0, maxX: -121.5, minZ: LAKE.z0, maxZ: LAKE.z1 }, // west of the jetty
  { minX: -118.5, maxX: LAKE.x1, minZ: LAKE.z0, maxZ: LAKE.z1 }, // east of the jetty
  { minX: -121.5, maxX: -118.5, minZ: 258, maxZ: LAKE.z1 },      // south of the jetty end
];
export const WATER_ZONES = [
  { body: 'sea', ...SEA_WATER },
  { body: 'lake', ...LAKE_WATER },
];

// Bridge deck corridor — walking here stays walking (never swim-enter),
// but a swimmer underneath may still exit north onto the bridge approach.
export const BRIDGE_CORRIDOR = { minX: -6.5, maxX: 6.5, minZ: 158, maxZ: 232 };

// How close to a water AABB the player must be (and moving toward
// it) to step in. 1.5 m: a walker stopped by the seawall curb at the
// beach (z 163.75, water at 165) is 1.25 m away and CAN step in; a
// walker at the promenade railing (z 162.7) is 2.3 m away and CANNOT
// — the railing keeps strollers out, as designed (city-beachlife.js).
export const SWIM_ENTER_DIST = 1.5; // m from a water edge to offer entry
export const SWIM_EXIT_DIST = 0.6;  // m from a land edge to offer exit
const ENTER_DOT = 0.3; // cos(angle): input must point within ~72 deg of straight into the water
const EXIT_DOT = 0.3;  // same for the outward (land) direction on exit

/** Which water body covers (x, z), or null on land. The bridge corridor
 *  counts as sea water (swimming under the bridge is real); entry onto
 *  it is blocked separately by tryEnter. */
export function isInWater(x, z) {
  if (typeof x !== 'number' || typeof z !== 'number') return null;
  if (x >= SEA_WATER.minX && x <= SEA_WATER.maxX && z >= SEA_WATER.minZ && z <= SEA_WATER.maxZ) return 'sea';
  if (x >= LAKE.x0 && x <= LAKE.x1 && z >= LAKE.z0 && z <= LAKE.z1) return 'lake';
  return null;
}
export function waterBodyAt(x, z) { return isInWater(x, z); }

function rectOf(body) {
  return body === 'sea'
    ? SEA_WATER
    : { minX: LAKE.x0, maxX: LAKE.x1, minZ: LAKE.z0, maxZ: LAKE.z1 };
}
// Distance from a point OUTSIDE a rect to the rect (0 when inside).
function distToRect(x, z, r) {
  const dx = Math.max(r.minX - x, 0, x - r.maxX);
  const dz = Math.max(r.minZ - z, 0, z - r.maxZ);
  return Math.hypot(dx, dz);
}
// Unit direction from a point outside a rect toward the rect interior.
function inwardDir(x, z, r) {
  const cx = Math.max(r.minX, Math.min(x, r.maxX));
  const cz = Math.max(r.minZ, Math.min(z, r.maxZ));
  const dx = cx - x, dz = cz - z;
  const d = Math.hypot(dx, dz);
  return d < 1e-6 ? { x: 0, z: 0 } : { x: dx / d, z: dz / d };
}
// Distance from a point INSIDE a rect to its nearest edge.
function distToEdgeInside(x, z, r) {
  return Math.min(x - r.minX, r.maxX - x, z - r.minZ, r.maxZ - z);
}
// Outward (land-side) unit direction from the nearest edge, + which edge.
function outwardDir(x, z, r) {
  const dl = x - r.minX, dr = r.maxX - x, dn = z - r.minZ, ds = r.maxZ - z;
  const m = Math.min(dl, dr, dn, ds);
  if (m === dl) return { x: -1, z: 0, edge: 'west' };
  if (m === dr) return { x: 1, z: 0, edge: 'east' };
  if (m === dn) return { x: 0, z: -1, edge: 'north' };
  return { x: 0, z: 1, edge: 'south' };
}
function inBridgeCorridor(x, z) {
  return x >= BRIDGE_CORRIDOR.minX && x <= BRIDGE_CORRIDOR.maxX
    && z >= BRIDGE_CORRIDOR.minZ && z <= BRIDGE_CORRIDOR.maxZ;
}
// Water AABBs tagged with their body (entry test — see tryEnter).
const WATER_AABBS_BY_BODY = [
  ...SEA_WATER_AABBS.map((rect) => ({ body: 'sea', rect })),
  ...LAKE_WATER_AABBS.map((rect) => ({ body: 'lake', rect })),
];

/**
 * Swim state machine. The caller (index.html) owns the player position
 * and the movement input; this only decides enter / exit / clamp.
 *   tryEnter(pos, move) — on foot at a water edge, moving in: returns
 *     'sea' | 'lake' and switches to swimming, else null.
 *   update(dt, pos, move) — while swimming: returns null normally, or
 *     { type:'swim-exit', body, how:'shore'|'jetty', exitPos } when the
 *     swimmer reaches land; the caller places the player at exitPos.
 *   clampToWater(pos) — safety net: keep a swimmer inside the water
 *     rect (mutates pos in place, returns it).
 *   forceExit() — leave swim mode without an exit position (boarding a
 *     vehicle, teleport, etc.). exitPos is null in that case.
 */
export function createSwimController() {
  let swimming = false;
  let body = null; // 'sea' | 'lake' while swimming

  function tryEnter(pos, move) {
    if (swimming || !pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return null;
    if (inBridgeCorridor(pos.x, pos.z)) return null; // on the bridge deck: keep walking
    if (!move || Math.hypot(move.x || 0, move.z || 0) < 0.1) return null; // need intent: moving
    const ml = Math.hypot(move.x, move.z) || 1;
    // Entry is tested against the WATER AABBs (the real obstacles), not
    // the water plane rect: the jetty corridor is walkable land INSIDE
    // the lake rect, so a player on the jetty end (z 257.5) is 0.45 m
    // from the south AABB and steps in by walking south off the end —
    // a rect test would have said "already in the water" and refused.
    for (const { body: b, rect: r } of WATER_AABBS_BY_BODY) {
      if (distToRect(pos.x, pos.z, r) > SWIM_ENTER_DIST) continue;
      const inw = inwardDir(pos.x, pos.z, r);
      if ((move.x * inw.x + move.z * inw.z) / ml < ENTER_DOT) continue; // not heading into the water
      swimming = true;
      body = b;
      return b;
    }
    return null;
  }

  function update(_dt, pos, move) {
    if (!swimming || !pos) return null;
    const r = rectOf(body);
    if (distToEdgeInside(pos.x, pos.z, r) <= SWIM_EXIT_DIST) {
      const out = outwardDir(pos.x, pos.z, r);
      if (move && Math.hypot(move.x || 0, move.z || 0) >= 0.1) {
        const ml = Math.hypot(move.x, move.z) || 1;
        if ((move.x * out.x + move.z * out.z) / ml >= EXIT_DOT) {
          const exitPos = { x: pos.x + out.x * 0.6, z: pos.z + out.z * 0.6 };
          const how = (body === 'lake' && out.edge === 'north'
            && Math.abs(pos.x - LAKE_JETTY.x) <= 1.5) ? 'jetty' : 'shore';
          const b = body;
          swimming = false;
          body = null;
          return { type: 'swim-exit', body: b, how, exitPos };
        }
      }
    }
    return null;
  }

  function clampToWater(pos) {
    if (!swimming || !pos) return pos;
    const r = rectOf(body);
    const m = 0.3; // stay this far inside the water rect
    pos.x = Math.max(r.minX + m, Math.min(r.maxX - m, pos.x));
    pos.z = Math.max(r.minZ + m, Math.min(r.maxZ - m, pos.z));
    return pos;
  }

  return {
    tryEnter,
    update,
    clampToWater,
    isSwimming: () => swimming,
    getBody: () => body,
    getState: () => ({ swimming, body }),
    forceExit() {
      const was = swimming;
      const b = body;
      swimming = false;
      body = null;
      return was ? { type: 'swim-exit', body: b, how: 'forced', exitPos: null } : null;
    },
  };
}
