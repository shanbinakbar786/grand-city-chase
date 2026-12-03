// ============================================================================
// Grand City Chase — STREET / BEACH / VILLAGE PROPS (Round 14, W5; W32 PS-10)
// ----------------------------------------------------------------------------
// Real Vinish prop GLBs (assets/props/) placed at sensible real-world
// spots: a bus-stop shelter by the downtown bus stop, a street light on
// the boardwalk, bins/rack/meter/vending/hydrant/bollard/kiosk/sign on
// the downtown + mall sidewalks, loungers + parasol + food cart + dining
// set on the beach/boardwalk, a fenced farm yard in the village, a
// shipping container + crate at the boat dock, and a soccer goal +
// basketball hoop in the park.
//
// Placement rule (same as the furniture module): the COLLIDER is
// registered synchronously at build time, so the player can never walk
// through the gap before the GLB lands. The GLB itself loads in the
// background via placeFurniture (cached, fire-and-forget); a failed load
// leaves the spot empty but solid. Every GLB is CENTRED (origin =
// footprint centre) and GROUNDED (minY = 0) — positions below are
// CENTRE coordinates. rotY: 0 = model front (+Z) faces +z (south);
// PI = faces -z (north); PI/2 = faces +x (east); -PI/2 = faces -x (west).
//
// Footprints are the measured GLB world sizes at scale 1 (see
// r14-w5-notes.md §PS-10); rotated footprints use the AABB of the
// rotated box, so the collider always covers the model. The street
// light and the parasol have a small pole collider only — their arms /
// canopies overhang at 3+ m, above the player. The fence run is four
// 2.52 m segments at 2.5 m spacing (continuous) + the gate at its end.
//
// Dropped on cost (recorded in r14-w5-notes.md): bicycle.glb (25 dc /
// 10,836 tris for one bike), wheelbarrow.glb (10,847 tris),
// barrel-wooden.glb (12,216 tris), drum-oil.glb (7,096 tris),
// parasol-cafe.glb (15 dc), a second dining set (17,534 tris).
// ============================================================================
import { placeFurniture } from './city-furniture.js';

export function buildStreetProps(ctx) {
  const { group } = ctx;
  const colliders = [];
  const placed = []; // { file, x, z, rotY, hx, hz } — harness/debug
  const jobs = [];

  function addCol(cx, cz, hx, hz, rotY = 0) {
    // Rotated footprint AABB: |hx·cos| + |hz·sin|, |hx·sin| + |hz·cos|.
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    const ax = hx * c + hz * s, az = hx * s + hz * c;
    colliders.push({
      minX: Math.round((cx - ax) * 100) / 100, maxX: Math.round((cx + ax) * 100) / 100,
      minZ: Math.round((cz - az) * 100) / 100, maxZ: Math.round((cz + az) * 100) / 100,
    });
  }

  function put(file, x, z, rotY, hx, hz) {
    addCol(x, z, hx, hz, rotY);
    placed.push({ file, x, z, rotY, hx, hz });
    jobs.push(placeFurniture(group, file, x, 0, z, rotY));
  }

  // --- Street: downtown + mall sidewalks (never in a road lane) --------
  // Bus-stop shelter at the North Ring stop (0,-297.5): on the open
  // ground just east of the NS avenue's end, long side along the road,
  // opening facing the road (west). (The downtown BUS_STOP (50,8) has
  // no shelter spot — the EW-avenue shop row [38..50, 10.2..19.2] and
  // its neighbours fill the sidewalk there.)
  put('assets/props/bus-stop.glb', 10.5, -291.5, -Math.PI / 2, 1.88, 0.98);
  // Street light on the boardwalk: pole on the path edge, arm over the
  // path (pole collider only — the 8.4 m arm is above the player).
  put('assets/props/street-light.glb', 20, 148, 0, 0.17, 0.17);
  // Litter bin on the mall forecourt (west of the mall face at x 102).
  // (The NS-avenue sidewalk at (9.2,20) already has a procedural bin.)
  put('assets/props/litter-bin.glb', 100, -30, 0, 0.3, 0.3);
  // Bike rack on the mall forecourt (west of the mall face at x 102).
  put('assets/props/bike-rack.glb', 96, 12, Math.PI / 2, 0.8, 0.35);
  // Parking meter at the west end of the mall parking row (cars at z 28;
  // the lot's west kerb runs x 103.9..104.1, z 10.2..26.2, so the meter
  // stands just east of the kerb, at the head of the row).
  put('assets/props/parking-meter.glb', 105.5, 24, 0, 0.15, 0.15);
  // Vending machine on the mall forecourt, facing the road (west).
  put('assets/props/vending-machine.glb', 104, -12, -Math.PI / 2, 0.45, 0.4);
  // Fire hydrant on the west NS-avenue sidewalk, clear of the street
  // shop at [-11..-9, -44..-40] (trees at z -30/-50 on this side).
  put('assets/props/fire-hydrant.glb', -9.2, -46, 0, 0.22, 0.2);
  // Bollard on the mall forecourt edge.
  put('assets/props/bollard.glb', 96, -20, 0, 0.18, 0.18);
  // Coffee kiosk on the boardwalk, facing the beach (south).
  put('assets/props/kiosk-coffee.glb', 44, 148, 0, 1.05, 1.13);
  // Stop sign at the NS x EW junction corner, angled to the lane.
  put('assets/props/sign-stop.glb', 11, 11, Math.PI / 4, 0.37, 0.1);

  // --- Beach / boardwalk: sand z 150-166, water from z 166 --------------
  // Sun loungers in a pair on the sand, facing the sea (south), clear
  // of the NS road's southern end (the road ends at the beach, z ~150).
  put('assets/props/lounger-sun.glb', 12, 160, 0, 0.38, 0.98);
  put('assets/props/lounger-sun.glb', 18, 160, 0, 0.38, 0.98);
  // Cantilever parasol behind the loungers (pole collider only — the
  // canopy overhangs the loungers at 3 m up).
  put('assets/props/parasol-cantilever.glb', 15, 157, 0, 0.3, 0.3);
  // Food cart on the boardwalk, facing east along the walk.
  put('assets/props/food-cart.glb', 40, 150, Math.PI / 2, 1.2, 1.21);
  // Dining set on the restaurant terrace (W32 suggestion (26,152)).
  put('assets/props/set-patio-dining.glb', 26, 152, 0, 0.8, 1.07);

  // --- Village: fenced farm yard (houses z -106..-186) -------------------
  // Fence run along z -120 (four 2.52 m segments, continuous) + the gate
  // at its east end; coop, trough and churn inside the yard.
  put('assets/props/fence-farm.glb', -20, -120, 0, 1.26, 0.09);
  put('assets/props/fence-farm.glb', -17.5, -120, 0, 1.26, 0.09);
  put('assets/props/fence-farm.glb', -15, -120, 0, 1.26, 0.09);
  put('assets/props/fence-farm.glb', -12.5, -120, 0, 1.26, 0.09);
  put('assets/props/gate-farm.glb', -9.5, -120, 0, 1.71, 0.09);
  put('assets/props/coop-chicken.glb', -16, -128, 0, 0.97, 0.95);
  put('assets/props/trough-farm.glb', -20, -124, 0, 1.45, 0.45);
  put('assets/props/churn-milk.glb', -12, -124, 0, 0.21, 0.18);

  // --- Port: boat dock (244,166) -----------------------------------------
  // One shipping container (the 23k-tri model — single use only) + a crate.
  put('assets/props/container-shipping.glb', 232, 156, Math.PI / 2, 3.08, 1.22);
  put('assets/props/crate-wooden.glb', 228, 160, 0, 0.48, 0.48);

  // --- Sports: park (centre 175,-265; cricket pitch 246,-240) -----------
  // Soccer goal at the west end of the park field — clear of the park's
  // west boundary line (x 154.8..155.2, z -285..-267) and of the trees
  // at (158,-282) and (163,-280); basketball hoop on the park court,
  // just west of the playground (x 179.45..193.55, z -259.7..-248.3)
  // and clear of the plaza (175,-265) and the tree at (192,-248).
  put('assets/props/goal-soccer.glb', 160, -280, Math.PI / 2, 3.78, 1.05);
  put('assets/props/hoop-basketball.glb', 170, -250, 0, 0.9, 1.06);

  const ready = Promise.allSettled(jobs);
  return { colliders, counts: { props: placed.length }, placed, ready };
}
