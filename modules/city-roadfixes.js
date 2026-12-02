/**
 * Grand City Chase — ROAD FIXES (Worker W22, Round 13)
 * =====================================================
 * Additive road repairs that do NOT touch city-roads.js (W10 owns it).
 * Only overlays are added here — nothing existing is moved, removed or
 * re-textured. Geometry fixes that need edits inside city-roads.js live
 * as PATCH SPECS in ~/workspace/gcc-r5-harness/r13-w22-notes.md (W22-1..W22-8).
 *
 *   export function buildRoadFixes(ctx, crosswalkList) -> { colliders: [], counts, update: null }
 * `crosswalkList` is [{cx, cz, alongX}] — the crossings in city-roads.js,
 * passed by world.js from buildRoads' returned counts (SPEC W22-0b). When
 * it is omitted, the list below (the crossings as built TODAY) is used, so
 * the module still builds standalone in a stub ctx. The parameter is what
 * keeps the mirrors correct when a patch spec moves a crossing (W22-1
 * moves the stadium crosswalk 280 -> 266): the mirrors follow the list,
 * they are never stale.
 *
 * What lives here:
 *  1. SEA-BRIDGE DECK CENTRE LINE — the NS avenue's continuous double
 *     yellow is buried under the water / deck for z 158..232, and the
 *     deck itself carries edge lines only. Two yellow strips (x +/-0.20)
 *     on the deck top (y 0.125, the same height as the deck's own edge
 *     lines) continue the avenue's centre line across the bridge.
 *  2. MIRRORED STOP LINES — every crosswalk in city-roads.js has a stop
 *     line on ONE approach only; real roads mark both approaches. One
 *     mirrored line per crossing (19), on the opposite approach, same
 *     size / height / material colour as the originals.
 *
 * Static geometry only, merged into 2 buckets (white / yellow) — 2 draw
 * calls for the whole module. No colliders (paint on the road, like the
 * markings in city-roads.js). No update() — nothing animates.
 * All fix meshes carry userData.isRoadFix so the harness can find them
 * in the live world.
 */

export function buildRoadFixes(ctx, crosswalkList) {
  const THREE = ctx.THREE;
  const { bucketAdd, xform } = ctx;

  const colliders = [];
  const counts = { bridgeCentreStrips: 0, mirroredStopLines: 0 };

  const fixWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fixYellowMat = new THREE.MeshBasicMaterial({ color: 0xffd21f });
  // Flat planes, pre-rotated like the marking planes in city-roads.js.
  const stripGeo = new THREE.PlaneGeometry(1, 1);
  stripGeo.rotateX(-Math.PI / 2);
  const stopLineXGeo = new THREE.PlaneGeometry(9, 0.8);
  stopLineXGeo.rotateX(-Math.PI / 2);
  const stopLineZGeo = new THREE.PlaneGeometry(0.8, 9);
  stopLineZGeo.rotateX(-Math.PI / 2);

  // Tag every fix mesh so the harness can find it in the live world.
  // bucketAdd merges by material, so the tag rides on the material's
  // userData (one material per bucket) instead of per-mesh.
  fixWhiteMat.userData.isRoadFix = 'stop-lines';
  fixYellowMat.userData.isRoadFix = 'bridge-centre';

  /* ---- 1. Sea-bridge deck centre line (double yellow, z 158..232) ---- */
  // Deck top is y 0.12; the deck's own edge lines sit at 0.125.
  for (const s of [-1, 1]) {
    bucketAdd(fixYellowMat, stripGeo, xform(s * 0.2, 0.125, 195, 0, 0.42, 1, 74));
    counts.bridgeCentreStrips++;
  }

  /* ---- 2. Mirrored stop lines (one per crosswalk, opposite approach) ---- */
  // Mirrors city-roads.js crosswalk(): the original stop line sits at
  // (cx + (alongX ? 0 : 6.5), cz + (alongX ? 6.5 : 0)); the mirror sits
  // at the opposite offset. Same geometry per direction.
  // The list comes from the caller (world.js passes buildRoads' returned
  // crosswalksList); the fallback below is the crossings as built TODAY.
  const crosswalks = crosswalkList || [
    [0, 0, true], [0, 0, false],
    [0, 100, true], [0, -100, true],
    [-100, 0, false], [100, 0, false],
    [130, 0, false], [-125, 0, false],
    [0, -300, true], [0, -300, false],
    [0, 300, true], [0, 300, false],
    [-300, 0, true], [-300, 0, false],
    [300, 0, true], [300, 0, false],
    [-280, -300, false], [266, 300, false], [-300, 280, true],
    [300, -100, true], [300, -100, false],
  ];
  for (const [cx, cz, alongX] of crosswalks) {
    const mx = cx - (alongX ? 0 : 6.5);
    const mz = cz - (alongX ? 6.5 : 0);
    bucketAdd(fixWhiteMat, alongX ? stopLineXGeo : stopLineZGeo,
      xform(mx, 0.04, mz));
    counts.mirroredStopLines++;
  }

  return { colliders, counts, update: null };
}
