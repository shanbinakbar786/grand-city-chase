/**
 * Grand City Chase — PEDESTRIAN SYSTEM (Worker W33, Round 13)
 * ============================================================
 * Sidewalks + zebra crossings + pedestrian signals + crossing-only
 * routing + traffic yield for pedestrians. NEW module (additive):
 * it does NOT edit city-roads.js or city-traffic.js — those files are
 * wired by PATCH SPECS in ~/workspace/gcc-r5-harness/r13-w33-notes.md.
 *
 *   export function buildPedestrian(ctx, existingCrosswalks?)
 *     -> { colliders, counts, update(timer), setPedSignalState,
 *          mats, crossings, sidewalks, signals }
 *   export const ROADS, EXISTING_CROSSINGS, NEW_CROSSINGS, CROSSINGS,
 *     SIDEWALK_RUNS, KERB_RUNS, SIGNAL_HEADS
 *   export function pedSignalPhase(timer)  // pure, W10 phase mapping
 *   export function planRoute(from, to)    // waypoints via crossings
 *   export function nextPedLeg(n)          // leg follower hook
 *   export function applyPedestrianRouting(npcs)
 *   export function auditWalkerPaths(npcs)
 *   export function createPedestrianYield()
 *     -> { forVehicle(vehicle, pedestrians, timer, opts) }
 *
 * WHAT IT BUILDS (geometry, all bucket-merged, static):
 *  1. SIDEWALK INFILL (14 runs, 3 m wide, real concrete texture via
 *     ctx.mats.sidewalkMat + kerbs via ctx.mats.curbMat — the same
 *     materials city-roads.js uses, so the infill reads identical to
 *     the existing pavements, never a flat grey placeholder plane).
 *     The survey (see notes §1) found sidewalks missing on 5 roads:
 *     mall link, bazaar street, airport link, university link and the
 *     industrial stub. The stadium link gets NO sidewalk: W22 F1 —
 *     the stadium bowl buries the link north of z~288, so pedestrians
 *     reach the stadium on the south-ring sidewalks instead.
 *  2. ZEBRA CROSSINGS (25 NEW, striped geometry + a stop line on
 *     BOTH approaches — city-roads.js marks one approach only, W22's
 *     roadfixes mirror adds the other for the old 19; the new 25 carry
 *     both from the start). Total crossings after wiring: 44.
 *     Dedupe: any new crossing already present in the
 *     `existingCrosswalks` list passed by world.js ([cx, cz, alongX],
 *     the buildRoads list — the same pattern as W22's buildRoadFixes)
 *     is SKIPPED, so a W22-5 landing (crosswalks at (300,-100)) can
 *     never double-build and z-fight.
 *  3. PEDESTRIAN SIGNALS (32 heads at the 16 signalised crossings,
 *     12 traffic-light junctions). Each head is a real signal, not a
 *     coloured dot: dark housing + visor on its own pole, with TWO
 *     lenses — red STANDING man on top, green WALKING man below —
 *     each lens a painted pictogram + bilingual text (WALK / چلیں,
 *     DON'T WALK / رکیں) on one canvas texture, lit/dimmed by
 *     material colour exactly like the traffic-light dots.
 *
 * PHASE MAPPING (exact, from W10's trafficLightPhase in city-roads.js,
 * 13.5 s cycle — group A = NS traffic, group B = EW traffic):
 *   A green 0–6 s, amber 6–7.5 s, red 7.5–13.5 s;
 *   B red 0–7.5 s, green 7.5–12 s, amber 12–13.5 s.
 * Pedestrians get WALK exactly when the traffic PARALLEL to them is
 * green — i.e. when the traffic they are crossing is red:
 *   walk NS (crossing an EW road)  -> WALK while A is green (0–6 s)
 *   walk EW (crossing an NS road)  -> WALK while B is green (7.5–12 s)
 * At all other times the red standing man is lit (DON'T WALK). The
 * amber second of the parallel group is the pedestrian clearance:
 * WALK ends when the parallel light turns amber, so nobody is still
 * on the crossing when the cross traffic gets green.
 * Unsignalised zebras (link T-junctions, roundabouts, corners,
 * district gates) carry NO signal — the zebra rule applies instead:
 * traffic yields to anyone on the crossing, always.
 *
 * ROUTING (job 3): walkers cross roads ONLY at zebra crossings.
 * planRoute() routes any from->to walk via the nearest crossing on
 * each road the straight line would cross off-crossing. The built-in
 * walker paths were audited against the 44 crossings: the bazaar
 * street is a SHARED market street (stalls on both pavements, no
 * through lane — walking IN it is not jaywalking); the university
 * centreline walkers move onto the new sidewalks; 6 walkers get a
 * detour route via the nearest zebra (3 boardwalk walkers to the
 * (0,100)/(0,112) crossings, 3 bazaar-district walkers to the
 * (-125,0) zebra — the boardwalk's z=112 line and the bazaar
 * street itself need no detour). The enforcement is (a) the zebras,
 * (b) the centreline walkers moved onto sidewalks by
 * applyPedestrianRouting(), and (c) the leg follower (nextPedLeg)
 * for any walker that ever does need a detour, proven in the
 * harness.
 *
 * TRAFFIC YIELD (job 4): createPedestrianYield() is the stateful
 * helper city-traffic.js calls (patch spec): a car/bus/tram slows to
 * a stop at the crossing stop line when a pedestrian is ON the
 * crossing, or WAITING at its kerb with WALK (signalised) / always
 * (unsignalised zebra). It resumes when the crossing clears.
 * STUCK TIMEOUT (robustness — a stuck pedestrian must never freeze
 * traffic forever): a crossing occupied continuously for > 20 s by
 * a pedestrian who has moved < 0.5 m in that window is treated as
 * stuck — waiting-only holds release to a 2 m/s crawl (the pedestrian
 * is at the kerb, not in any lane), and on-crossing holds release to
 * a 1 m/s crawl, which the EXISTING npc braking in city-traffic.js
 * still caps at a 3.5 m stop short of the pedestrian in the lane —
 * so a car can close to the safety gap but never drives through the
 * pedestrian. The timer runs while a pedestrian is NEAR the crossing
 * (on it, or waiting at its kerb — phase-independent, so a
 * signalised kerb wait is not reset by every DON'T WALK window) and
 * resets the moment nobody is near or the pedestrian moves.
 *
 * REAL-WORLD RULE (owner order 2 Dec ~23:31 PKT): nothing boxy /
 * placeholder ships. Verdicts for this module are in the notes §8:
 * sidewalks reuse the real photo-enhanced concrete, zebras are real
 * painted stripes (flat because paint IS flat), signal heads are real
 * signal housings with pictogram lenses — not placeholder boxes.
 * Flagged boxy/placeholder items in this area (not rebuilt here):
 * the sea/river bridge decks have no raised pedestrian sidewalk,
 * only a deck shoulder (bridge rebuild is W21/R9 scope).
 *
 * No update cost when nothing is near: update() only repaints 4
 * shared lamp materials. No colliders except the 32 signal poles.
 * Never touches the M7 night gate or fog. No feature removed.
 */

import { trafficLightPhase } from './city-roads.js';

// ------------------------------------------------------------------
// 1. ROAD NETWORK (surveyed from city-roads.js, 2 Dec 2026 — see
//    notes §1; W22 is auditing roads in parallel, so this list is the
//    roads as built TODAY, not as W22 proposes them).
//    axis: the direction the road RUNS ('z' = NS road, 'x' = EW road).
//    fixed: centre coordinate on the other axis. width: road width.
// ------------------------------------------------------------------
export const ROADS = [
  { id: 'ns-ave', name: 'NS avenue', axis: 'z', fixed: 0, width: 10, from: -430, to: 430 },
  { id: 'ew-ave', name: 'EW avenue', axis: 'x', fixed: 0, width: 10, from: -430, to: 430 },
  { id: 'old-ring', name: 'Old ring road (z=-100)', axis: 'x', fixed: -100, width: 8, from: -430, to: 430 },
  { id: 'mall-link', name: 'Mall link road', axis: 'z', fixed: 130, width: 10, from: -15, to: 30 },
  // NOTE: the road PLANE in city-roads.js runs z -30..30, but z -30..-15
  // is INSIDE the mall hall (the link's live portion ends at the mall
  // door, z=-15; north of it is the mall's interior entrance passage,
  // and the mall shopper walks it as a door-egress path, not a road).
  { id: 'bazaar-st', name: 'Bazaar street', axis: 'z', fixed: -125, width: 8, from: -30, to: 44, shared: true },
  // NOTE: SHARED pedestrian-priority market street — stalls occupy
  // both pavements (verified: stall colliders every ~14 m on both
  // sides), there is no through-traffic lane, and W22 notes the carts
  // are passable in the street. Pedestrians walk IN the street here;
  // walking along it is not jaywalking. They still cross the EW
  // avenue only at the (-125,0) zebra (junction square).
  { id: 'north-ring', name: 'North ring road (z=-300)', axis: 'x', fixed: -300, width: 10, from: -300, to: 300 },
  { id: 'south-ring', name: 'South ring road (z=300)', axis: 'x', fixed: 300, width: 10, from: -300, to: 300 },
  { id: 'west-ring', name: 'West ring road (x=-300)', axis: 'z', fixed: -300, width: 10, from: -300, to: 300 },
  { id: 'east-ring', name: 'East ring road (x=300)', axis: 'z', fixed: 300, width: 10, from: -300, to: 300 },
  { id: 'airport-link', name: 'Airport link', axis: 'z', fixed: 145, width: 8, from: -300, to: -170 },
  { id: 'university-link', name: 'University link', axis: 'z', fixed: -280, width: 8, from: -300, to: -260 },
  { id: 'stadium-link', name: 'Stadium link', axis: 'z', fixed: 280, width: 8, from: 260, to: 300 },
  { id: 'industrial-stub', name: 'Industrial stub', axis: 'x', fixed: 280, width: 8, from: -300, to: -280 },
];

export function roadRect(r) {
  const h = r.width / 2;
  return r.axis === 'z'
    ? { minX: r.fixed - h, maxX: r.fixed + h, minZ: r.from, maxZ: r.to }
    : { minX: r.from, maxX: r.to, minZ: r.fixed - h, maxZ: r.fixed + h };
}
export function roadAt(x, z) {
  for (const r of ROADS) {
    const rc = roadRect(r);
    if (x >= rc.minX && x <= rc.maxX && z >= rc.minZ && z <= rc.maxZ) return r;
  }
  return null;
}
export function roadsAt(x, z) {
  const out = [];
  for (const r of ROADS) {
    const rc = roadRect(r);
    if (x >= rc.minX && x <= rc.maxX && z >= rc.minZ && z <= rc.maxZ) out.push(r);
  }
  return out;
}

// ------------------------------------------------------------------
// 2. CROSSINGS. `across`: the road direction being crossed
//    ('NS' = an NS road, pedestrians walk EW; 'EW' = an EW road,
//    pedestrians walk NS). `signal`: the traffic group the crossing
//    follows ('A' walk-NS / 'B' walk-EW) or null = unsignalised zebra.
// ------------------------------------------------------------------
export const EXISTING_CROSSINGS = [
  { id: 'C01', x: 0, z: 0, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C02', x: 0, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C03', x: 0, z: 100, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C04', x: 0, z: -100, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C05', x: -100, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C06', x: 100, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C07', x: 130, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C08', x: -125, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C09', x: 0, z: -300, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C10', x: 0, z: -300, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C11', x: 0, z: 300, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C12', x: 0, z: 300, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C13', x: -300, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C14', x: -300, z: 0, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C15', x: 300, z: 0, across: 'EW', walk: 'NS', signal: 'A' },
  { id: 'C16', x: 300, z: 0, across: 'NS', walk: 'EW', signal: 'B' },
  { id: 'C17', x: -280, z: -300, across: 'NS', walk: 'EW', signal: null },
  { id: 'C18', x: 280, z: 300, across: 'NS', walk: 'EW', signal: null },
  { id: 'C19', x: -300, z: 280, across: 'EW', walk: 'NS', signal: null },
];

// NEW zebras built by this module (see notes §2 for why each exists).
export const NEW_CROSSINGS = [
  // (300,-100): the untreated 4-way junction (W22 F9 — no crosswalk,
  // no light, no sign on the east side; the west side has a
  // roundabout). Both directions; stop-sign treatment, no signal.
  { id: 'N01', x: 300, z: -100, across: 'EW', walk: 'NS', signal: null },
  { id: 'N02', x: 300, z: -100, across: 'NS', walk: 'EW', signal: null },
  // Ring-road corners (±300,±300): the square loop turns 90° here and
  // pedestrians need to cross both arms. Both directions each.
  { id: 'N03', x: -300, z: -300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N04', x: -300, z: -300, across: 'NS', walk: 'EW', signal: null },
  { id: 'N05', x: 300, z: -300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N06', x: 300, z: -300, across: 'NS', walk: 'EW', signal: null },
  { id: 'N07', x: -300, z: 300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N08', x: -300, z: 300, across: 'NS', walk: 'EW', signal: null },
  { id: 'N09', x: 300, z: 300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N10', x: 300, z: 300, across: 'NS', walk: 'EW', signal: null },
  // Mini-roundabouts: zebras set back 12 m from the centre on every
  // arm (yield lines sit at 5.5 m, yield signs at 7 m — the zebra
  // clears both, and cars are already slowing for the roundabout).
  { id: 'N11', x: -300, z: -112, across: 'NS', walk: 'EW', signal: null },
  { id: 'N12', x: -300, z: -88, across: 'NS', walk: 'EW', signal: null },
  { id: 'N13', x: -312, z: -100, across: 'EW', walk: 'NS', signal: null },
  { id: 'N14', x: -288, z: -100, across: 'EW', walk: 'NS', signal: null },
  { id: 'N15', x: 133, z: -300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N16', x: 157, z: -300, across: 'EW', walk: 'NS', signal: null },
  { id: 'N17', x: 145, z: -288, across: 'NS', walk: 'EW', signal: null },
  // District gates / link ends (each is also a point a built walker
  // path meets a road — see notes §3):
  // N18 airport link at z=-175: the terminal walkway (z=-175 slab)
  // crosses the link here, and the airport walkers cross the link
  // here. SEQUENCED with W22 F5a: until the apron slab is split
  // around the link, the zebra sits under the apron (top y 0.10);
  // after the split it reads on the road. If W22-2 shortens the
  // link to -190, this stays the terminal-forecourt crossing.
  { id: 'N18', x: 145, z: -175, across: 'NS', walk: 'EW', signal: null },
  // N19 university link end / quad gate.
  { id: 'N19', x: -280, z: -260, across: 'NS', walk: 'EW', signal: null },
  // N20 EW avenue at the port entrance (340,0) — the port walkers
  // cross the avenue here. (W22 F5d splits the quay slab around it.)
  { id: 'N20', x: 340, z: 0, across: 'EW', walk: 'NS', signal: null },
  // N21 south ring at the industrial yard gate (-280,300) — the
  // industrial walkers cross the ring here at the end of their line.
  { id: 'N21', x: -280, z: 300, across: 'EW', walk: 'NS', signal: null },
  // N22 mall link north end / lot gate (130,30).
  { id: 'N22', x: 130, z: 30, across: 'NS', walk: 'EW', signal: null },
  // N23 bazaar street at the Big Market Hall door (-125,44).
  { id: 'N23', x: -125, z: 44, across: 'NS', walk: 'EW', signal: null },
  // N24 east ring at the stadium's north-east gate (300,260): the
  // stadium walkers end their line here, on the ring. (Their crossing
  // of the stadium link at (280,260) is inside the bowl, on the
  // field — the link is buried under the field slab there, W22 F1.)
  { id: 'N24', x: 300, z: 260, across: 'NS', walk: 'EW', signal: null },
  // N25 NS avenue at the beach boardwalk (0,112): the boardwalk is
  // the beach's pedestrian route and it meets the avenue here — the
  // natural desire line (the signalised beach junction is 12 m south
  // at z=100; the boardwalk crossing serves the beach frontage).
  { id: 'N25', x: 0, z: 112, across: 'NS', walk: 'EW', signal: null },
];
export const CROSSINGS = [...EXISTING_CROSSINGS, ...NEW_CROSSINGS];

// Junction squares: at every crossing whose centre sits on TWO
// roads (a 4-way, a T, a ring corner), the 16×16 m square around
// the centre is pedestrian junction space, not "road" — the two
// zebras meet there, the sidewalks meet there, and a walker
// stepping from a sidewalk onto a zebra mouth crosses that square.
// Without this, the audit would flag every avenue walker as a
// jaywalker for crossing the perpendicular avenue at the junction
// (the game's road planes cover the corner squares; real junctions
// pave them). The square contains both zebra zones, so nothing can
// hide in it: a walker inside it is at a crossing.
export const JUNCTION_SQUARES = (() => {
  const squares = [];
  for (const c of CROSSINGS) {
    if (roadsAt(c.x, c.z).length >= 2) {
      squares.push({ id: c.id, minX: c.x - 8, maxX: c.x + 8, minZ: c.z - 8, maxZ: c.z + 8 });
    }
  }
  return squares;
})();
export function inJunctionSquare(x, z) {
  for (const s of JUNCTION_SQUARES) {
    if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) return s;
  }
  return null;
}

// The road a crossing crosses (for its half-width / zone).
export function crossingRoad(c) {
  if (c.across === 'NS') return ROADS.find((r) => r.axis === 'z' && Math.abs(r.fixed - c.x) < 0.01) || null;
  return ROADS.find((r) => r.axis === 'x' && Math.abs(r.fixed - c.z) < 0.01) || null;
}
// Crossing zone: the road's full width, ±2.2 m along the road
// (the stripe band is 3.2 m + a step of margin either side).
export function crossingZone(c) {
  const road = crossingRoad(c);
  const half = road ? road.width / 2 : 5;
  return c.walk === 'EW'
    ? { minX: c.x - half, maxX: c.x + half, minZ: c.z - 2.2, maxZ: c.z + 2.2 }
    : { minX: c.x - 2.2, maxX: c.x + 2.2, minZ: c.z - half, maxZ: c.z + half };
}
export function crossingAt(x, z) {
  for (const c of CROSSINGS) {
    const zn = crossingZone(c);
    if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return c;
  }
  return null;
}
export function nearestCrossing(x, z, walk, roadId = null) {
  let best = null; let bd = Infinity;
  for (const c of CROSSINGS) {
    if (walk && c.walk !== walk) continue;
    if (roadId) {
      const r = crossingRoad(c);
      if (!r || r.id !== roadId) continue;
    }
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

// ------------------------------------------------------------------
// 3. SIDEWALK INFILL — 3 m wide runs on the 5 roads that have none.
//    Centre offsets match city-roads.js exactly: sidewalk centre
//    ±6.5 m from the road centreline (inner edge 5.0 m), kerb ±5.1 m.
//    Stadium link: NO sidewalk (W22 F1 — bowl buries the link).
// ------------------------------------------------------------------
export const SIDEWALK_RUNS = [
  // Mall link (x=130): the link's live portion ends at the mall door
  // (z=-15); north of it is mall interior, not a road. Runs z -15..-8
  // and 8..30, breaking at the EW avenue (z -5..5).
  { cx: 123.5, cz: -11.5, len: 7, vertical: true },
  { cx: 123.5, cz: 19, len: 22, vertical: true },
  { cx: 136.5, cz: -11.5, len: 7, vertical: true },
  { cx: 136.5, cz: 19, len: 22, vertical: true },
  // Bazaar street (x=-125): break at the EW avenue; run to the hall
  // door (z=44) on the north side.
  { cx: -131.5, cz: -19, len: 22, vertical: true },
  { cx: -131.5, cz: 26, len: 36, vertical: true },
  { cx: -118.5, cz: -19, len: 22, vertical: true },
  { cx: -118.5, cz: 26, len: 36, vertical: true },
  // Airport link (x=145): north ring (z=-300) to the terminal (-190,
  // W22-2). One continuous run each side.
  { cx: 138.5, cz: -241, len: 102, vertical: true },
  { cx: 151.5, cz: -241, len: 102, vertical: true },
  // University link (x=-280): north ring to the quad gate (-260).
  { cx: -286.5, cz: -276, len: 32, vertical: true },
  { cx: -273.5, cz: -276, len: 32, vertical: true },
  // Industrial stub (z=280): west ring (x=-300) to the yard gate.
  { cx: -286, cz: 273.5, len: 12, vertical: false },
  { cx: -286, cz: 286.5, len: 12, vertical: false },
];
// Kerbs alongside the infill, breaking at the new zebras (a kerb
// across a zebra is a trip bar — the gaps ARE the dropped kerbs).
export const KERB_RUNS = [
  { cx: 124.9, cz: -11.5, len: 7, vertical: true },
  { cx: 124.9, cz: 19, len: 22, vertical: true },
  { cx: 135.1, cz: -11.5, len: 7, vertical: true },
  { cx: 135.1, cz: 19, len: 22, vertical: true },
  { cx: -130.1, cz: -19, len: 22, vertical: true },
  { cx: -130.1, cz: 26, len: 36, vertical: true },
  { cx: -119.9, cz: -19, len: 22, vertical: true },
  { cx: -119.9, cz: 26, len: 36, vertical: true },
  // Airport link kerbs stop 4 m short of the N18 zebra (z=-175):
  // run -284..-179 (the ring junction already breaks them at -300).
  { cx: 139.9, cz: -231.5, len: 105, vertical: true },
  { cx: 150.1, cz: -231.5, len: 105, vertical: true },
  { cx: -285.1, cz: -276, len: 32, vertical: true },
  { cx: -274.9, cz: -276, len: 32, vertical: true },
  { cx: -286, cz: 274.9, len: 12, vertical: false },
  { cx: -286, cz: 285.1, len: 12, vertical: false },
];

// ------------------------------------------------------------------
// 4. PEDESTRIAN SIGNALS — 2 heads per signalised crossing (32).
//    Heads sit on the sidewalk/verge corners diagonally across from
//    each other, 7.6 m out, facing the pedestrians waiting on the
//    opposite side (the corner a walker stands on to cross).
// ------------------------------------------------------------------
export const SIGNAL_HEADS = (() => {
  const heads = [];
  for (const c of CROSSINGS) {
    if (!c.signal) continue;
    if (c.walk === 'EW') {
      heads.push({ x: c.x + 7.6, z: c.z - 7.6, rotY: -Math.PI / 2, walk: 'EW', crossingId: c.id });
      heads.push({ x: c.x - 7.6, z: c.z + 7.6, rotY: Math.PI / 2, walk: 'EW', crossingId: c.id });
    } else {
      heads.push({ x: c.x + 7.6, z: c.z + 7.6, rotY: Math.PI, walk: 'NS', crossingId: c.id });
      heads.push({ x: c.x - 7.6, z: c.z - 7.6, rotY: 0, walk: 'NS', crossingId: c.id });
    }
  }
  return heads;
})();

// ------------------------------------------------------------------
// 5. SIGNAL PHASES (pure — the exact W10 mapping, see header).
// ------------------------------------------------------------------
export function pedSignalPhase(timer) {
  const { a, b } = trafficLightPhase(timer);
  const walkNS = a === 'green'; // across an EW road, parallel to A
  const walkEW = b === 'green'; // across an NS road, parallel to B
  return {
    a, b, walkNS, walkEW,
    ns: walkNS ? 'WALK' : 'DONT_WALK',
    ew: walkEW ? 'WALK' : 'DONT_WALK',
  };
}

// ------------------------------------------------------------------
// 6. LAMP TEXTURES — one canvas per lens: pictogram + bilingual text.
//    White on transparent; the material colour tints it green/red and
//    dims it when the other lens is lit. (In the headless harness the
//    canvas is a no-op stub — the texture object is still created.)
// ------------------------------------------------------------------
function makePedLampTexture(THREE, kind) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 256);
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff';
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Head.
  g.beginPath(); g.arc(64, 46, 14, 0, Math.PI * 2); g.fill();
  g.lineWidth = 9;
  if (kind === 'walk') {
    // Walking man: striding legs, swinging arms.
    g.beginPath(); g.moveTo(64, 62); g.lineTo(64, 122); g.stroke(); // torso
    g.beginPath(); g.moveTo(64, 122); g.lineTo(38, 182); g.stroke(); // leg back
    g.beginPath(); g.moveTo(64, 122); g.lineTo(94, 172); g.stroke(); // leg fwd
    g.beginPath(); g.moveTo(64, 76); g.lineTo(36, 104); g.stroke(); // arm back
    g.beginPath(); g.moveTo(64, 76); g.lineTo(94, 98); g.stroke(); // arm fwd
  } else {
    // Standing man: straight body, arms at his sides, feet together.
    g.beginPath(); g.moveTo(64, 62); g.lineTo(64, 132); g.stroke(); // torso
    g.beginPath(); g.moveTo(64, 76); g.lineTo(48, 124); g.stroke(); // arm L
    g.beginPath(); g.moveTo(64, 76); g.lineTo(80, 124); g.stroke(); // arm R
    g.beginPath(); g.moveTo(64, 132); g.lineTo(56, 190); g.stroke(); // leg L
    g.beginPath(); g.moveTo(64, 132); g.lineTo(72, 190); g.stroke(); // leg R
  }
  // Bilingual text under the figure.
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kind === 'walk') {
    g.font = 'bold 30px Arial';
    g.fillText('WALK', 64, 214);
    g.font = 'bold 28px Arial';
    g.fillText('چلیں', 64, 242);
  } else {
    let size = 24;
    g.font = `bold ${size}px Arial`;
    while (g.measureText("DON'T WALK").width > 120 && size > 15) {
      size -= 2; g.font = `bold ${size}px Arial`;
    }
    g.fillText("DON'T WALK", 64, 212);
    g.font = 'bold 28px Arial';
    g.fillText('رکیں', 64, 242);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------
// 7. ROUTING — plan a walk via the nearest zebra on every road the
//    straight line would cross off-crossing. Pure geometry, no scene.
// ------------------------------------------------------------------
function segmentViolation(from, to) {
  // Sample the segment every 0.25 m; the first sample that sits on a
  // road outside every crossing zone is the violation to fix.
  // SHARED streets (bazaar-st) are walked, not crossed — a sample on
  // one is never a violation. Junction squares count as legal
  // crossing space (they ARE the junction's pedestrian area — the
  // zebra is the marked centre of it), the same rule the audit uses,
  // so a route the planner returns is a route the audit passes.
  const dx = to.x - from.x, dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / 0.25));
  for (let i = 0; i <= steps; i++) {
    const x = from.x + (dx * i) / steps;
    const z = from.z + (dz * i) / steps;
    const road = roadAt(x, z);
    if (road && road.shared) continue;
    if (road && !crossingAt(x, z) && !inJunctionSquare(x, z)) return { x, z, road };
  }
  return null;
}

const samePt = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;
// The two one-turn corners between two points.
const lCorners = (a, b) => [{ x: a.x, z: b.z }, { x: b.x, z: a.z }];

export function planRoute(from, to) {
  // L-PATHS FIRST: a walk with one turn is the natural pedestrian
  // route, and it keeps every leg axis-aligned. A straight diagonal
  // segment would re-cross roads off-crossing, so it is never used.
  for (const corner of lCorners(from, to)) {
    if (samePt(corner, from) || samePt(corner, to)) {
      if (!segmentViolation(from, to)) {
        return { points: [{ x: from.x, z: from.z }, { x: to.x, z: to.z }], crossings: [] };
      }
      continue;
    }
    if (!segmentViolation(from, corner) && !segmentViolation(corner, to)) {
      return { points: [{ x: from.x, z: from.z }, corner, { x: to.x, z: to.z }], crossings: [] };
    }
  }
  // Detour loop: at each step, first try an L-path from the current
  // point to the destination — a walker who has already crossed at
  // a zebra should walk along the sidewalk and turn, not cut a
  // diagonal across the next road's mouth. Only when no L-path is
  // clean do we detour via the nearest crossing on the violated road.
  const points = [{ x: from.x, z: from.z }];
  let cur = { x: from.x, z: from.z };
  const usedRoads = new Set();
  for (let iter = 0; iter < 6; iter++) {
    for (const corner of lCorners(cur, to)) {
      if (samePt(corner, cur) || samePt(corner, to)) {
        if (!segmentViolation(cur, to)) {
          if (Math.abs(cur.x - to.x) < 1e-9 || Math.abs(cur.z - to.z) < 1e-9) {
            points.push({ x: to.x, z: to.z });
            return { points, crossings: [] };
          }
          // Straight diagonal is clean but no L-corner is: no
          // axis-aligned route exists from here (documented limit).
          return { points: null, reason: 'diagonal final leg, no clean L-corner' };
        }
        continue;
      }
      if (!segmentViolation(cur, corner) && !segmentViolation(corner, to)) {
        points.push(corner, { x: to.x, z: to.z });
        return { points, crossings: [] };
      }
    }
    const v = segmentViolation(cur, to);
    if (!v) { points.push({ x: to.x, z: to.z }); return { points, crossings: [] }; }
    if (usedRoads.has(v.road.id)) {
      return { points: null, reason: `no crossing route across ${v.road.id} (loop)` };
    }
    usedRoads.add(v.road.id);
    const walk = v.road.axis === 'z' ? 'EW' : 'NS';
    const c = nearestCrossing(v.x, v.z, walk, v.road.id);
    if (!c) return { points: null, reason: `no ${walk} crossing on ${v.road.id}` };
    // Approach / far-side points: on the sidewalks either side of the
    // road (6.5 m out — the sidewalk centreline on every road).
    let approach; let far;
    if (walk === 'EW') {
      const side = cur.x < c.x ? -1 : 1;
      approach = { x: c.x + side * 6.5, z: c.z };
      far = { x: c.x - side * 6.5, z: c.z };
    } else {
      const side = cur.z < c.z ? -1 : 1;
      approach = { x: c.x, z: c.z + side * 6.5 };
      far = { x: c.x, z: c.z - side * 6.5 };
    }
    // L-corner: walk along the near sidewalk to the crossing's line
    // first (keeps every leg axis-aligned, like the walker advance).
    if (walk === 'EW' && Math.abs(cur.z - c.z) > 0.01) points.push({ x: cur.x, z: c.z });
    if (walk === 'NS' && Math.abs(cur.x - c.x) > 0.01) points.push({ x: c.x, z: cur.z });
    points.push(approach, { x: c.x, z: c.z }, far);
    cur = far;
  }
  return { points: null, reason: 'route did not converge in 6 legs' };
}

// Convert a planned point list into axis-aligned legs the walker
// advance can consume one at a time (see nextPedLeg). The FIRST leg
// is loaded onto the record immediately — a detour is the walker's
// path from here on, not something it starts after finishing its
// old straight leg (which is the leg that jaywalks).
export function attachRoute(n, to) {
  if (!n || typeof n.pos !== 'number') return null;
  const from = n.axis === 'z' ? { x: n.fixed, z: n.pos } : { x: n.pos, z: n.fixed };
  const plan = planRoute(from, to);
  if (!plan.points) return plan;
  const legs = [];
  for (let i = 0; i + 1 < plan.points.length; i++) {
    const a = plan.points[i], b = plan.points[i + 1];
    if (Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9) continue;
    if (Math.abs(a.x - b.x) < 1e-9) {
      legs.push({ axis: 'z', fixed: a.x, from: a.z, to: b.z, dir: b.z > a.z ? 1 : -1 });
    } else if (Math.abs(a.z - b.z) < 1e-9) {
      legs.push({ axis: 'x', fixed: a.z, from: a.x, to: b.x, dir: b.x > a.x ? 1 : -1 });
    } else {
      return { points: null, reason: `diagonal leg ${JSON.stringify(a)} -> ${JSON.stringify(b)}` };
    }
  }
  if (!legs.length) return { points: plan.points, legs: [] };
  n._pedLegs = legs;
  // Load leg 0 now (same shape as nextPedLeg); the advance then
  // takes legs[1..] at each leg end.
  const leg0 = legs[0];
  n.axis = leg0.axis;
  n.fixed = leg0.fixed;
  n.pathFixed = leg0.fixed;
  n._baseFixed = leg0.fixed;
  n.from = leg0.from; n.to = leg0.to;
  n.pos = leg0.from; n.dir = leg0.dir;
  n._pedLegIdx = 1;
  if (n.group && n.group.position) {
    if (leg0.axis === 'z') n.group.position.set(leg0.fixed, 0, leg0.from);
    else n.group.position.set(leg0.from, 0, leg0.fixed);
  }
  return { points: plan.points, legs };
}

// Leg follower hook — called from the walker advance (city-people.js
// poseSkinnedNPC + world.js procedural branch) when a walker reaches
// the end of its current leg. Loads the next leg onto the record and
// returns true; returns false when the route is finished (the caller
// then reverses direction, as before).
export function nextPedLeg(n) {
  if (!n || !n._pedLegs || n._pedLegIdx == null) return false;
  if (n._pedLegIdx >= n._pedLegs.length) { n._pedLegs = null; n._pedLegIdx = 0; return false; }
  const leg = n._pedLegs[n._pedLegIdx++];
  n.axis = leg.axis;
  n.fixed = leg.fixed;
  n.pathFixed = leg.fixed;
  n._baseFixed = leg.fixed;
  n.from = leg.from; n.to = leg.to;
  n.pos = leg.from; n.dir = leg.dir;
  if (n._pedLegIdx >= n._pedLegs.length) { n._pedLegs = null; n._pedLegIdx = 0; }
  return true;
}

// ------------------------------------------------------------------
// 8. BUILD-TIME ROUTING + AUDIT for the built NPC list.
//    Centreline walkers are moved onto the new sidewalks; the mall
//    shopper (door egress) and the bridge walkers (deck shoulder)
//    are recorded exceptions, not violations — see notes §3.
// ------------------------------------------------------------------
const MALL_EGRESS = { axis: 'z', fixed: 130, from: -24, to: -10 };
const BRIDGE_DECK = { minX: -6, maxX: 6, minZ: 158, maxZ: 232 };

function isMallEgress(n) {
  const pf = n.pathFixed != null ? n.pathFixed : n.fixed;
  return n.axis === 'z' && Math.abs(pf - MALL_EGRESS.fixed) < 0.01
    && Math.abs(n.from - MALL_EGRESS.from) < 0.01 && Math.abs(n.to - MALL_EGRESS.to) < 0.01;
}
function isBridgeWalker(n) {
  const pf = n.pathFixed != null ? n.pathFixed : n.fixed;
  return n.axis === 'z' && Math.abs(pf) === 4.5 && n.from >= 162 && n.to <= 228;
}

// Buried-road exceptions (the road rect exists, but no live traffic
// runs there — the surface is a field / yard, not a driving lane):
//  - stadium walkers cross the stadium link at (280,260) INSIDE the
//    bowl, where the link is buried under the field slab (W22 F1);
//  - industrial walkers walk the stub's east gate line (x=-280),
//    along the yard entrance, never across the stub.
function buriedException(n, road, x, z) {
  const pf = n.pathFixed != null ? n.pathFixed : n.fixed;
  // NOTE: use pathFixed, not `fixed` — walkers carry a lane offset
  // (±0.6 m) in `fixed`, so `fixed === 260` never matched.
  if (n.axis === 'x' && Math.abs(pf - 260) < 0.01 && road.id === 'stadium-link' && z < 288) {
    return 'stadium-field-buried-link';
  }
  if (n.axis === 'z' && Math.abs(pf - (-280)) < 0.01 && n.from >= 260
    && road.id === 'industrial-stub') {
    return 'stub-east-gate-line';
  }
  return null;
}

export function auditWalkerPaths(npcs) {
  const violations = [];
  const exceptions = [];
  const checked = [];
  for (const n of npcs || []) {
    if (n.mode !== 'walk' || !n.speed || n.speed <= 0) continue;
    if (isMallEgress(n)) { exceptions.push({ npc: n, kind: 'mall-egress-door-path' }); continue; }
    if (isBridgeWalker(n)) { exceptions.push({ npc: n, kind: 'bridge-deck-shoulder' }); continue; }
    checked.push(n);
    // Sample the walker's CURRENT legs when it has a detour route,
    // else its straight path — every 0.5 m.
    const segs = [];
    if (n._pedLegs && n._pedLegs.length) {
      for (const leg of n._pedLegs) segs.push(leg);
    } else {
      const pf = n.pathFixed != null ? n.pathFixed : n.fixed;
      segs.push({ axis: n.axis, fixed: pf, from: n.from, to: n.to });
    }
    let flagged = false;
    for (const seg of segs) {
      if (flagged) break;
      const len = Math.abs(seg.to - seg.from);
      const steps = Math.max(1, Math.ceil(len / 0.5));
      for (let i = 0; i <= steps; i++) {
        const along = seg.from + ((seg.to - seg.from) * i) / steps;
        const x = seg.axis === 'z' ? seg.fixed : along;
        const z = seg.axis === 'z' ? along : seg.fixed;
        const road = roadAt(x, z);
        // Shared market street: walked, not crossed — never a violation.
        if (!road || road.shared || crossingAt(x, z) || inJunctionSquare(x, z)) continue;
        const exc = buriedException(n, road, x, z);
        if (exc) {
          if (!exceptions.some((e) => e.npc === n && e.kind === exc)) {
            exceptions.push({ npc: n, kind: exc });
          }
          continue;
        }
        violations.push({ npc: n, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, road: road.id });
        flagged = true;
        break;
      }
    }
  }
  return { checked: checked.length, violations, exceptions };
}

export function applyPedestrianRouting(npcs) {
  const moved = [];
  const seen = new Map(); // path key -> count, so duplicates split sides
  for (const n of npcs || []) {
    if (n.mode !== 'walk' || !n.speed || n.speed <= 0) continue;
    if (isMallEgress(n) || isBridgeWalker(n)) continue;
    const pf = n.pathFixed != null ? n.pathFixed : n.fixed;
    let target = null;
    // Bazaar street centreline walkers are NOT moved: bazaar-st is a
    // SHARED market street (stalls occupy both pavements, no through
    // lane) — walking in it is not jaywalking, and the sidewalks
    // there are partly blocked by the stalls themselves.
    if (n.axis === 'z' && Math.abs(pf - (-280)) < 0.01 && n.from >= -300 && n.to <= -260) {
      // University link centreline -> the new university sidewalks.
      // (The link's central walk slab, W22 F5b, is a raised median —
      // walkers belong on the side pavements, not in the road.)
      const k = 'university';
      const c = (seen.get(k) || 0) + 1; seen.set(k, c);
      target = c % 2 === 1 ? -286.5 : -273.5;
    }
    if (target == null) continue;
    const fromFixed = pf;
    n.pathFixed = target;
    n._baseFixed = target;
    n.fixed = target;
    if (n.group && n.group.position) n.group.position.x = target;
    moved.push({ npc: n, fromFixed, toFixed: target });
  }
  // Any walker the audit still flags gets a detour route via the
  // nearest crossings (legs the advance consumes one at a time).
  // The route is planned from the walker's PATH START, and its spawn
  // (pos) is reset to the path start: buildPeople's separation
  // nudge can leave a spawn ON a road (one bazaar walker spawns at
  // z=-3.7, just inside the EW avenue), and a detour planned from a
  // mid-road spawn would start with a leg along the road itself.
  // This runs at build time, before any walker has moved, so the
  // reset is only a spawn position — the walker then walks the whole
  // legal route from its start. The destination uses the walker's
  // lane line (n.fixed), not the path centre.
  let audit = auditWalkerPaths(npcs);
  const routed = [];
  const routedNpcs = new Set();
  for (const v of audit.violations) {
    if (routedNpcs.has(v.npc)) continue;
    routedNpcs.add(v.npc);
    const n = v.npc;
    n.pos = n.from;
    if (n.group && n.group.position) {
      if (n.axis === 'z') n.group.position.set(n.fixed, 0, n.from);
      else n.group.position.set(n.from, 0, n.fixed);
    }
    const to = n.axis === 'z' ? { x: n.fixed, z: n.to } : { x: n.to, z: n.fixed };
    const r = attachRoute(n, to);
    routed.push({ npc: n, ok: !!r.points, reason: r.reason || null });
  }
  audit = auditWalkerPaths(npcs);
  return { moved, routed, audit };
}

// ------------------------------------------------------------------
// 9. TRAFFIC YIELD — stateful helper for city-traffic.js (patch
//    spec). forVehicle(vehicle, pedestrians, timer, opts) returns the
//    desired speed (cruise when clear). vehicle: {x,z,dx,dz,
//    cruiseSpeed}; opts.nose: nose-to-centre distance (car 2 m,
//    bus 5 m, tram 3.5 m). pedestrians: NPC records with
//    group.position (the same list city-traffic.js already brakes for).
// ------------------------------------------------------------------
const YIELD_RANGE = 45;      // look-ahead (m) for a crossing
const YIELD_SLOW_DIST = 8;   // proportional slowdown distance (m)
const STUCK_AFTER_S = 20;    // stuck timeout (s)
const STUCK_MOVE_M = 0.5;    // ... with less than this much movement
const CRAWL_WAITING = 2.0;   // crawl speed once a waiting hold is stuck
const CRAWL_ON_CROSSING = 1.0; // crawl when the ped is on the crossing
// (the existing npc braking in city-traffic.js still caps this at a
// 3.5 m stop short of a pedestrian in the lane — the crawl can close
// to the safety gap, never drive through the pedestrian.)

function pedPos(p) {
  return p && p.group && p.group.position
    ? { x: p.group.position.x, z: p.group.position.z } : null;
}
function isOnCrossing(p, c) {
  const pos = pedPos(p);
  if (!pos) return false;
  const zn = crossingZone(c);
  return pos.x >= zn.minX && pos.x <= zn.maxX && pos.z >= zn.minZ && pos.z <= zn.maxZ;
}
function isNearCrossing(p, c) {
  // On the crossing, or in the kerb waiting strips either side —
  // PHASE-INDEPENDENT. Used only for stuck tracking: a pedestrian
  // who stands at a signalised kerb through DON'T WALK is still the
  // same stuck pedestrian, and the 20 s timer must keep running
  // through the red window (the yield decision itself still uses
  // crossingOccupancy, which is phase-aware).
  const pos = pedPos(p);
  if (!pos) return false;
  if (isOnCrossing(p, c)) return true;
  const inBand = c.walk === 'EW'
    ? Math.abs(pos.z - c.z) <= 2.2
    : Math.abs(pos.x - c.x) <= 2.2;
  if (!inBand) return false;
  return c.walk === 'EW'
    ? (pos.x >= c.x - 8 && pos.x <= c.x - 5) || (pos.x >= c.x + 5 && pos.x <= c.x + 8)
    : (pos.z >= c.z - 8 && pos.z <= c.z - 5) || (pos.z >= c.z + 5 && pos.z <= c.z + 8);
}
function nearPedAt(crossing, pedestrians) {
  for (const p of pedestrians || []) if (isNearCrossing(p, crossing)) return p;
  return null;
}
function isWaiting(p, c, phases) {
  const pos = pedPos(p);
  if (!pos) return false;
  if (isOnCrossing(p, c)) return false;
  // Kerb strips either side of the crossing, inside the stripe band.
  const inBand = c.walk === 'EW'
    ? Math.abs(pos.z - c.z) <= 2.2
    : Math.abs(pos.x - c.x) <= 2.2;
  if (!inBand) return false;
  const near = c.walk === 'EW'
    ? (pos.x >= c.x - 8 && pos.x <= c.x - 5) || (pos.x >= c.x + 5 && pos.x <= c.x + 8)
    : (pos.z >= c.z - 8 && pos.z <= c.z - 5) || (pos.z >= c.z + 5 && pos.z <= c.z + 8);
  if (!near) return false;
  // Signalised: a waiting pedestrian only earns a yield on WALK.
  // Unsignalised zebra: anyone waiting at the kerb earns a yield.
  if (!c.signal) return true;
  return c.walk === 'EW' ? phases.walkEW : phases.walkNS;
}

export function crossingOccupancy(crossing, pedestrians, timer) {
  const phases = pedSignalPhase(timer);
  let on = null; let waiting = null;
  for (const p of pedestrians || []) {
    if (isOnCrossing(p, crossing)) { on = p; break; }
    if (!waiting && isWaiting(p, crossing, phases)) waiting = p;
  }
  return { occupied: !!(on || waiting), onCrossing: !!on, waiting: !!waiting, ped: on || waiting || null };
}

export function createPedestrianYield() {
  const perCrossing = new Map(); // id -> {since, cx, cz, stuck}
  function forVehicle(vehicle, pedestrians, timer, opts = {}) {
    const nose = opts.nose != null ? opts.nose : 2;
    const cruise = vehicle.cruiseSpeed || 0;
    let desired = cruise;
    let hit = null;
    const phases = pedSignalPhase(timer);
    for (const c of CROSSINGS) {
      const relX = c.x - vehicle.x, relZ = c.z - vehicle.z;
      const ahead = relX * vehicle.dx + relZ * vehicle.dz;
      if (ahead <= 0 || ahead > YIELD_RANGE) continue;
      const lateral = Math.abs(relX * -vehicle.dz + relZ * vehicle.dx);
      const road = crossingRoad(c);
      const half = road ? road.width / 2 : 5;
      if (lateral > half + 1.5) continue; // not this vehicle's road
      const occ = crossingOccupancy(c, pedestrians, timer);
      // Stuck tracking is PROXIMITY-based, not occupancy-based: it
      // runs whenever a pedestrian is near the crossing (on it, or
      // waiting at its kerb), regardless of the signal phase — a
      // waiting pedestrian at a signalised crossing is still near
      // during DON'T WALK, and the 20 s timer must not reset every
      // red window. The state is deleted only when nobody is near.
      const nearPed = nearPedAt(c, pedestrians);
      const st = perCrossing.get(c.id);
      if (!nearPed) {
        if (st) perCrossing.delete(c.id);
      } else {
        let s = st;
        if (!s) {
          const pos = pedPos(nearPed) || { x: c.x, z: c.z };
          s = { since: timer, cx: pos.x, cz: pos.z, stuck: false };
          perCrossing.set(c.id, s);
        } else if (!s.stuck && timer - s.since > STUCK_AFTER_S) {
          const pos = pedPos(nearPed) || { x: c.x, z: c.z };
          if (Math.hypot(pos.x - s.cx, pos.z - s.cz) < STUCK_MOVE_M) s.stuck = true;
          else { s.since = timer; s.cx = pos.x; s.cz = pos.z; } // moved: re-arm
        }
      }
      if (!occ.occupied) continue;
      // Stuck tracking: first-seen time + centroid at first sight.
      const s = perCrossing.get(c.id);
      const stopDist = ahead - (6.5 + nose); // stop line 6.5 m out + nose
      let want;
      if (s.stuck) {
        // Stuck pedestrian: crawl, never a full freeze. The crawl
        // CAPS the proportional slowdown: the car still eases in
        // from far away, but never exceeds crawl speed near the
        // crossing — and the existing npc braking still stops it
        // 3.5 m short of a pedestrian in its lane.
        const crawl = occ.onCrossing ? CRAWL_ON_CROSSING : CRAWL_WAITING;
        want = stopDist <= 0 ? 0
          : Math.min(cruise * Math.max(0, Math.min(1, stopDist / YIELD_SLOW_DIST)), crawl);
      } else {
        want = stopDist <= 0 ? 0 : cruise * Math.max(0, Math.min(1, stopDist / YIELD_SLOW_DIST));
      }
      if (want < desired) { desired = want; hit = { crossing: c, occ, stuck: s.stuck }; }
    }
    forVehicle.last = hit;
    return desired;
  }
  return { forVehicle };
}

// ------------------------------------------------------------------
// 10. BUILD — sidewalks + kerbs + zebras + signals, bucket-merged.
// ------------------------------------------------------------------
export function buildPedestrian(ctx, existingCrosswalks) {
  const THREE = ctx.THREE;
  const { bucketAdd, xform, mats } = ctx;
  const colliders = [];
  const counts = {
    sidewalkRuns: 0, kerbRuns: 0, newCrossings: 0, skippedCrossings: 0,
    signalHeads: 0, signalPoles: 0, pedSignalMats: 0,
  };

  // Dedupe set from the caller's crosswalk list ([cx, cz, alongX]).
  const existing = new Set();
  for (const e of existingCrosswalks || []) {
    const cx = Array.isArray(e) ? e[0] : e.x;
    const cz = Array.isArray(e) ? e[1] : e.z;
    const alongX = Array.isArray(e) ? e[2] : e.alongX;
    existing.add(`${Math.round(cx * 2) / 2},${Math.round(cz * 2) / 2},${alongX ? 'x' : 'z'}`);
  }
  function alreadyBuilt(c) {
    const alongX = c.walk === 'EW';
    return existing.has(`${Math.round(c.x * 2) / 2},${Math.round(c.z * 2) / 2},${alongX ? 'x' : 'z'}`);
  }

  // --- Sidewalk infill (real concrete, same material as the rest) ---
  for (const r of SIDEWALK_RUNS) {
    const geo = new THREE.PlaneGeometry(3, r.len);
    geo.rotateX(-Math.PI / 2);
    // (PlaneGeometry is rebuilt per run — lengths differ, so no sharing;
    // the bucket merge still makes it one mesh per material.)
    bucketAdd(mats.sidewalkMat, geo,
      xform(r.cx, 0.015, r.cz, r.vertical ? 0 : Math.PI / 2),
      { receiveShadow: true });
    counts.sidewalkRuns++;
  }

  // --- Kerbs ---
  for (const r of KERB_RUNS) {
    bucketAdd(mats.curbMat, new THREE.BoxGeometry(0.3, 0.15, r.len),
      xform(r.cx, 0.075, r.cz, r.vertical ? 0 : Math.PI / 2),
      { castShadow: true, receiveShadow: true });
    counts.kerbRuns++;
  }

  // --- Zebra crossings (stripes + stop lines on BOTH approaches) ---
  const pedWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  pedWhiteMat.userData.isPedestrian = 'zebra';
  const stripeGeo = new THREE.PlaneGeometry(0.85, 3.2);
  stripeGeo.rotateX(-Math.PI / 2);
  const stopXGeo = new THREE.PlaneGeometry(9, 0.8);
  stopXGeo.rotateX(-Math.PI / 2);
  const stopZGeo = new THREE.PlaneGeometry(0.8, 9);
  stopZGeo.rotateX(-Math.PI / 2);
  const builtCrossings = [];
  for (const c of NEW_CROSSINGS) {
    if (alreadyBuilt(c)) { counts.skippedCrossings++; continue; }
    const alongX = c.walk === 'EW';
    for (let i = -4; i <= 4; i++) {
      bucketAdd(pedWhiteMat, stripeGeo,
        xform(c.x + (alongX ? i * 1.1 : 0), 0.04, c.z + (alongX ? 0 : i * 1.1),
          alongX ? 0 : Math.PI / 2));
    }
    // Stop lines on both approaches (real roads mark both).
    bucketAdd(pedWhiteMat, alongX ? stopXGeo : stopZGeo,
      xform(c.x + (alongX ? 0 : 6.5), 0.04, c.z + (alongX ? 6.5 : 0)));
    bucketAdd(pedWhiteMat, alongX ? stopXGeo : stopZGeo,
      xform(c.x - (alongX ? 0 : 6.5), 0.04, c.z - (alongX ? 6.5 : 0)));
    counts.newCrossings++;
    builtCrossings.push(c);
  }

  // --- Pedestrian signals (pictogram lenses, 4 shared materials) ---
  const lampTexWalk = makePedLampTexture(THREE, 'walk');
  const lampTexStop = makePedLampTexture(THREE, 'dontwalk');
  function lampMat(tex, hex) {
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: hex });
    m.userData.isPedestrian = 'signal-lamp';
    return m;
  }
  const matsOut = {
    greenNS: lampMat(lampTexWalk, 0x21e04c),
    redNS: lampMat(lampTexStop, 0xff2020),
    greenEW: lampMat(lampTexWalk, 0x21e04c),
    redEW: lampMat(lampTexStop, 0xff2020),
  };
  counts.pedSignalMats = 4;
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  headMat.userData.isPedestrian = 'signal-head';
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.6, 6);
  const headGeo = new THREE.BoxGeometry(0.56, 1.9, 0.22);
  const visorGeo = new THREE.BoxGeometry(0.56, 0.06, 0.34);
  const lampGeo = new THREE.PlaneGeometry(0.42, 0.84);
  function setLamp(mat, hex, on) {
    mat.color.setHex(hex).multiplyScalar(on ? 1 : 0.06); // ROUND 13 (W47): unlit lens 0.06, not 0.25 (same all-lit misread as the road lights)
  }
  function applyPhases(ph) {
    setLamp(matsOut.greenNS, 0x21e04c, ph.walkNS);
    setLamp(matsOut.redNS, 0xff2020, !ph.walkNS);
    setLamp(matsOut.greenEW, 0x21e04c, ph.walkEW);
    setLamp(matsOut.redEW, 0xff2020, !ph.walkEW);
  }
  for (const h of SIGNAL_HEADS) {
    const dx = Math.sin(h.rotY) * 0.12, dz = Math.cos(h.rotY) * 0.12;
    bucketAdd(mats.poleMat, poleGeo, xform(h.x, 1.3, h.z), { castShadow: true });
    bucketAdd(headMat, headGeo, xform(h.x, 2.5, h.z, h.rotY));
    bucketAdd(headMat, visorGeo, xform(h.x, 3.48, h.z, h.rotY));
    const gMat = h.walk === 'NS' ? matsOut.greenNS : matsOut.greenEW;
    const rMat = h.walk === 'NS' ? matsOut.redNS : matsOut.redEW;
    bucketAdd(rMat, lampGeo, xform(h.x + dx, 2.95, h.z + dz, h.rotY));
    bucketAdd(gMat, lampGeo, xform(h.x + dx, 2.05, h.z + dz, h.rotY));
    colliders.push({
      minX: Math.round((h.x - 0.25) * 100) / 100, maxX: Math.round((h.x + 0.25) * 100) / 100,
      minZ: Math.round((h.z - 0.25) * 100) / 100, maxZ: Math.round((h.z + 0.25) * 100) / 100,
    });
    counts.signalHeads++;
    counts.signalPoles++;
  }
  // Initial state: t=0 -> A green (walk NS), B red (don't walk EW).
  applyPhases(pedSignalPhase(0));

  return {
    colliders,
    counts,
    crossings: CROSSINGS,
    builtCrossings,
    sidewalks: SIDEWALK_RUNS,
    kerbs: KERB_RUNS,
    signals: SIGNAL_HEADS,
    mats: matsOut,
    update(timer) { applyPhases(pedSignalPhase(timer)); },
    setPedSignalState(ph) { applyPhases(ph); },
  };
}
