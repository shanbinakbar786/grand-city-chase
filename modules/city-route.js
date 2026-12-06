// Grand City Chase — RED ROUTE LINE (R30, owner 5 Dec 22:38 PKT:
// "map/location confusing; mission/location must show clear RED route
// line to follow, destination + place/mission name visible, distance,
// understandable like modern games").
//
// Pure logic only — no THREE, no DOM — so the harness can unit-test it
// headlessly (gcc-r5-harness/check-r30-map-route.mjs). index.html draws
// the polyline returned here on the minimap, the large map and as a 3D
// ground ribbon.
//
// Road graph: the REAL axis-aligned road network from city-roads.js
// addRoad() calls, plus the South Airport link road built by
// city-airdestinations.js (linkRoad x=-28, z 308..350). If a road is
// added/removed there, mirror it here — check-r30-map-route.mjs asserts
// every segment below still appears in those source files.
//
// Routing rule (documented limit): Dijkstra over road centrelines.
// The first/last legs are straight lines from the player/destination to
// the nearest point on a road. When either end is far from every road
// (> OFFROAD_DIRECT_M — open sea, foreign airstrips at |x|=382, Grand
// Peak, beach), a road route would be a lie, so the route is one direct
// straight line instead (mode:'direct'); the caller still draws it as
// the same thick red line with arrowheads. Very close destinations
// (< CLOSE_DIRECT_M) also go direct — a road detour around the block
// for a target across the street reads as a bug, not guidance.

export const OFFROAD_DIRECT_M = 60;
export const CLOSE_DIRECT_M = 25;

// [x1, z1, x2, z2] centrelines, mirroring city-roads.js addRoad():
export const ROAD_SEGMENTS = [
  [0, -430, 0, 430],       // NS avenue
  [-430, 0, 430, 0],       // EW avenue
  [-430, -100, 430, -100], // northern ring road
  [130, -30, 130, 30],     // mall link
  [-125, -30, -125, 44],   // bazaar side street + hall extension
  [-300, -300, 300, -300], // ring loop N
  [-300, 300, 300, 300],   // ring loop S
  [-300, -300, -300, 300], // ring loop W
  [300, -300, 300, 300],   // ring loop E
  [145, -300, 145, -190],  // airport link
  [-280, -300, -280, -260],// university link
  [266, 248, 266, 300],    // stadium link
  [-300, 280, -280, 280],  // industrial stub
  [-28, 300, -28, 350],    // South Airport link (built z 308..350; extended
                           // to the z=300 ring centreline so the graph connects)
  // R31: 15 local streets (city-roads.js R31_LOCAL_STREETS, 6 m class).
  [84, -300, 84, -78], [84, -78, 300, -78], [270, -100, 270, 0],
  [170, 0, 170, 130], [90, 68, 300, 68], [170, 130, 300, 130],
  [-190, -100, -190, 125], [-190, -80, -40, -80], [-190, 80, -50, 80],
  [-190, 125, -105, 125], [-260, -100, -260, 80], [-300, -80, -260, -80],
  [-300, 80, -260, 80], [-28, 252, -28, 300], [-28, 252, 236, 252],
  // R31: pre-existing mosque local roads (city-mosque.js), also real in 3D.
  [84, -78, 84, -30], [45, -78, 84, -78], [46, -78, 46, -30],
  [45, -30, 84, -30], [68, -30, 68, 0], [65, -100, 65, -78],
  // R31 Margalla (r31-mountains-mosques-notes.md §6): flat approach /
  // town streets / pass entries — each mirrors a real 3D road rect
  // (city-mosque.js FAISAL_MOSQUE_ROADS, city-murree.js
  // MARGALLA_TOWN_ROADS, city-hills.js pass entry connectors). The
  // pass itself is a contour road and cannot be represented, so pass
  // targets beyond the gates still go direct.
  [-105, -300, -105, -320], // Faisal approach (ring N -> forecourt)
  [-15, -336, 55, -336],    // Margalla Town main street
  [20, -355, 20, -315],     // Margalla Town cross street
  [20, -316, 20, -300],     // town connector (link -> north ring road)
  [-105, -316, 21, -316],   // town link (Faisal approach -> town cross)
  [-280, -300, -280, -312], // Margalla Pass west entry
  [282, -300, 282, -312],   // Margalla Pass east entry
];

const EPS = 1e-6;

function segIntersection(a, b) {
  // Axis-aligned segments only (the whole network is). Returns the
  // crossing point or null. Collinear overlaps return null — the
  // endpoint-on-segment pass below still connects those.
  const aV = Math.abs(a[0] - a[2]) < EPS, bV = Math.abs(b[0] - b[2]) < EPS;
  if (aV === bV) return null;
  const v = aV ? a : b, h = aV ? b : a;
  const x = v[0], z = h[1];
  if (x < Math.min(h[0], h[2]) - EPS || x > Math.max(h[0], h[2]) + EPS) return null;
  if (z < Math.min(v[1], v[3]) - EPS || z > Math.max(v[1], v[3]) + EPS) return null;
  return { x, z };
}

function projectOnSegment(px, pz, s) {
  const dx = s[2] - s[0], dz = s[3] - s[1];
  const len2 = dx * dx + dz * dz;
  let t = len2 ? ((px - s[0]) * dx + (pz - s[1]) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = s[0] + dx * t, z = s[1] + dz * t;
  return { x, z, t, dist: Math.hypot(px - x, pz - z) };
}

export function nearestRoadPoint(px, pz) {
  let best = null;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const p = projectOnSegment(px, pz, ROAD_SEGMENTS[i]);
    if (!best || p.dist < best.dist) best = { ...p, seg: i };
  }
  return best;
}

// Build graph nodes: every segment endpoint, every crossing, plus the
// two projection points (start/dest snapped to their nearest roads).
// Edges join consecutive nodes lying on the same segment.
function buildGraph(extraPoints) {
  const nodes = []; // {x,z}
  const key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
  const byKey = new Map();
  const addNode = (x, z) => {
    const k = key(x, z);
    if (byKey.has(k)) return byKey.get(k);
    const id = nodes.length;
    nodes.push({ x, z });
    byKey.set(k, id);
    return id;
  };
  for (const s of ROAD_SEGMENTS) { addNode(s[0], s[1]); addNode(s[2], s[3]); }
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    for (let j = i + 1; j < ROAD_SEGMENTS.length; j++) {
      const p = segIntersection(ROAD_SEGMENTS[i], ROAD_SEGMENTS[j]);
      if (p) addNode(p.x, p.z);
    }
  }
  const extraIds = extraPoints.map((p) => addNode(p.x, p.z));
  const adj = nodes.map(() => []);
  const link = (a, b) => {
    if (a === b) return;
    const w = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    if (w < EPS) return;
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  };
  for (const s of ROAD_SEGMENTS) {
    const on = [];
    for (let id = 0; id < nodes.length; id++) {
      const p = projectOnSegment(nodes[id].x, nodes[id].z, s);
      if (p.dist < 0.05) on.push({ id, t: p.t });
    }
    on.sort((a, b) => a.t - b.t);
    for (let i = 1; i < on.length; i++) link(on[i - 1].id, on[i].id);
  }
  return { nodes, adj, extraIds };
}

function dijkstra(adj, start, goal) {
  const dist = new Array(adj.length).fill(Infinity);
  const prev = new Array(adj.length).fill(-1);
  const done = new Array(adj.length).fill(false);
  dist[start] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < adj.length; i++) {
      if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    }
    if (u < 0 || u === goal) break;
    done[u] = true;
    for (const e of adj[u]) {
      const nd = dist[u] + e.w;
      if (nd < dist[e.to] - EPS) { dist[e.to] = nd; prev[e.to] = u; }
    }
  }
  if (!isFinite(dist[goal])) return null;
  const path = [];
  for (let u = goal; u !== -1; u = prev[u]) path.push(u);
  path.reverse();
  return { path, length: dist[goal] };
}

function simplify(points) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.hypot(p.x - last.x, p.z - last.z) < 0.5) continue;
    out.push(p);
    // Drop the middle point of a collinear run.
    while (out.length >= 3) {
      const a = out[out.length - 3], b = out[out.length - 2], c = out[out.length - 1];
      const cross = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
      const scale = Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - a.x, c.z - a.z);
      if (scale > 0 && Math.abs(cross) / scale < 0.01) out.splice(out.length - 2, 1);
      else break;
    }
  }
  return out;
}

export function polylineLength(points) {
  let L = 0;
  for (let i = 1; i < points.length; i++) {
    L += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  }
  return L;
}

/**
 * Plan the red route from (fromX,fromZ) to (toX,toZ).
 * Returns { points:[{x,z}...] (player first, destination last),
 *           lengthM (whole polyline), roadLengthM (on-road part),
 *           directM (straight-line distance), mode:'road'|'direct' }
 * or null for non-finite input.
 */
export function planRoute(fromX, fromZ, toX, toZ) {
  if (![fromX, fromZ, toX, toZ].every(Number.isFinite)) return null;
  const directM = Math.hypot(toX - fromX, toZ - fromZ);
  const direct = () => ({
    points: [{ x: fromX, z: fromZ }, { x: toX, z: toZ }],
    lengthM: directM, roadLengthM: 0, directM, mode: 'direct',
  });
  if (directM < CLOSE_DIRECT_M) return direct();
  const snapFrom = nearestRoadPoint(fromX, fromZ);
  const snapTo = nearestRoadPoint(toX, toZ);
  if (snapFrom.dist > OFFROAD_DIRECT_M || snapTo.dist > OFFROAD_DIRECT_M) return direct();
  const { nodes, adj, extraIds } = buildGraph([snapFrom, snapTo]);
  const found = dijkstra(adj, extraIds[0], extraIds[1]);
  if (!found) return direct();
  const raw = [{ x: fromX, z: fromZ }];
  for (const id of found.path) raw.push({ x: nodes[id].x, z: nodes[id].z });
  raw.push({ x: toX, z: toZ });
  const points = simplify(raw);
  return {
    points,
    lengthM: polylineLength(points),
    roadLengthM: found.length,
    directM,
    mode: 'road',
  };
}

/**
 * Which destination the red route serves. An active mission target is
 * primary; a player-set waypoint is secondary (drawn dashed when both
 * exist, solid when it is the only destination). Returns
 * { primary:{x,z,name,kind}|null, secondary:{...}|null }.
 */
export function pickRouteDestinations(mission, waypoint) {
  const m = mission && Number.isFinite(mission.x) && Number.isFinite(mission.z)
    ? { x: mission.x, z: mission.z, name: mission.name || 'Mission', kind: 'mission' } : null;
  const w = waypoint && Number.isFinite(waypoint.x) && Number.isFinite(waypoint.z)
    ? { x: waypoint.x, z: waypoint.z, name: waypoint.name || 'Waypoint', kind: 'waypoint' } : null;
  if (m && w && Math.hypot(m.x - w.x, m.z - w.z) < 5) return { primary: m, secondary: null };
  if (m) return { primary: m, secondary: w };
  return { primary: w, secondary: null };
}

// R31: ONE place for how thick/visible the red route is drawn, so the
// minimap, large map and 3D ribbon cannot drift apart. Widths are
// canvas px at backing-store size. The minimap is a 140 px canvas
// shown at ~104 CSS px on a phone (whole 860 m city), so the old
// 3 px line rendered ~2.2 CSS px and a nearby objective's line was
// only a few px long — effectively invisible. 5 px backing (~3.7 CSS
// px) + white casing reads clearly without covering the map.
export const ROUTE_STYLE = {
  color: '#e8112d',
  casingColor: 'rgba(255,255,255,.95)',
  playerArrow: '#ff7a00', // R31 satellite maps: orange player arrow
  // R31 satellite redesign: thicker line + BIG red pin (owner refs).
  minimap: { width: 6, dashedWidth: 4, pinR: 10, arrowEvery: 22 },
  bigMap: { width: 8, dashedWidth: 5, pinR: 16, arrowEvery: 52 },
  ribbon: { halfWidthM: 1.3, opacity: 0.8, y: 0.12 },
};

/**
 * R31: build both drawable route entries in one call — the single
 * trigger path every surface (minimap / large map / 3D ribbon / HUD)
 * should share. `from` is the tracked position {x,z}; `missionDest`
 * is the active OR merely selected objective {x,z,name}|null;
 * `waypoint` the player waypoint {x,z,name}|null. Returns
 * { primary, secondary } where each entry is
 * { x, z, name, kind, route } or null (null = draw nothing / cleared).
 */
export function buildRouteEntries(from, missionDest, waypoint) {
  if (!from || !Number.isFinite(from.x) || !Number.isFinite(from.z)) {
    return { primary: null, secondary: null };
  }
  const dests = pickRouteDestinations(missionDest, waypoint);
  const mk = (d) => {
    if (!d) return null;
    const route = planRoute(from.x, from.z, d.x, d.z);
    return route ? { ...d, route } : null;
  };
  return { primary: mk(dests.primary), secondary: mk(dests.secondary) };
}

export function formatDistance(m) {
  if (!Number.isFinite(m)) return '';
  if (m >= 1000) return (m / 1000).toFixed(1).replace(/\.0$/, '') + ' km';
  return Math.round(m) + ' m';
}
