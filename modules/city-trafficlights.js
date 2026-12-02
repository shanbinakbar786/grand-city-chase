/**
 * Grand City Chase — TRAFFIC-LIGHT DRIVER (Worker W47, Round 13)
 * ==============================================================
 * Owns ONLY the paint step for the 12 road traffic lights: world.js
 * calls driver.update(tlTimer) once per frame; buildRoads
 * (city-roads.js) still owns the meshes and the shared dot materials.
 *
 * WHY THIS FILE EXISTS — R12 live play check (r13-notes.md §191):
 *   (5) "daytime light showed red+amber+green ALL lit at once for
 *       ~30 min; night light showed green only, never changed."
 * Root causes, both proven headless against the live world
 * (see r13-w47-notes.md §1 + check-r13-w47-lights-clock.mjs):
 *   (a) OFF LAMPS WERE TOO BRIGHT. The old cycle in world.js painted
 *       an unlit dot at 0.25x its colour (setTlDot ... multiplyScalar
 *       0.25). A MeshBasicMaterial dot ignores scene light, so at 25%
 *       all three dots on a head stay visibly coloured — in daylight
 *       the head reads as red+amber+green ALL lit. Only the lit/unlit
 *       CONTRAST was wrong, not the phase: the old cycle already lit
 *       exactly one A lamp at a time. The fix is an unlit level that
 *       reads as a dark lens: OFF = 0.06 (lit:dim contrast ~16:1
 *       instead of 4:1). buildRoads' 0.25 build state is repainted by
 *       the driver's first update(0), before the first rendered frame.
 *   (b) GROUP B WAS NEVER DRIVEN. city-roads.js (R13 W10) returns two
 *       dot-material sets — A (NS-facing) and B (EW-facing) — but the
 *       world.js cycle block only ever wrote the A set. The 6 B lights
 *       sat frozen on their build state (red lit) forever, in day AND
 *       night: literally "never changed". W10's opposite-phase patch
 *       spec (r13-w10-notes.md, spec A) was never applied to world.js.
 *       This driver writes BOTH sets from the one shared tlTimer via
 *       trafficLightPhase() — A green 6 s -> amber 1.5 s -> red 6 s,
 *       B the exact opposite — so W10's phase schedule is honoured,
 *       not replaced. If tlMatsB is missing (old roads), the driver
 *       degrades to A-only and never throws.
 *   (c) CONTRIBUTING, NOT FIXED: the R12 check ran in a cloud browser
 *       at ~1 FPS, where the play loop's dt clamp (0.05) makes the
 *       13.5 s cycle take 270 s of real time — a light watched for a
 *       couple of real minutes looks frozen. That clamp is a global
 *       perf guard and is out of scope; (a)+(b) are the code defects.
 *
 * PEDESTRIAN SYNC (W33): the pedestrian signals read the same
 * trafficLightPhase(timer) from the same tlTimer (city-pedestrian.js
 * pedSignalPhase: walk NS while A green, walk EW while B green).
 * This driver changes NO phase and NO timing, so the sync is
 * preserved — the harness re-proves it every run (Part D).
 *
 *   export function createTrafficLightDriver(tlMats, tlMatsB?)
 *     -> { update(timer), getState() }
 *   export const TRAFFIC_LIGHT_OFF = 0.06
 */
import { trafficLightPhase } from './city-roads.js';

// Unlit lens level. 0.25 (old) reads as "lit" in daylight; 0.06 reads as
// a dark, faintly tinted lens — the real unlit look — in day and night.
// Lit stays 1.0, so the lit:dim contrast is ~16:1.
export const TRAFFIC_LIGHT_OFF = 0.06;
const LIT = 1;
const DOTS = { red: 0xff2020, amber: 0xffa500, green: 0x21e04c };

function paintDot(mat, hex, on) {
  if (!mat || !mat.color) return;
  mat.color.setHex(hex).multiplyScalar(on ? LIT : TRAFFIC_LIGHT_OFF);
}

function paintSet(set, phase) {
  if (!set) return;
  paintDot(set.redMat, DOTS.red, phase === 'red');
  paintDot(set.amberMat, DOTS.amber, phase === 'amber');
  paintDot(set.greenMat, DOTS.green, phase === 'green');
}

export function createTrafficLightDriver(tlMats, tlMatsB) {
  const driver = {
    _phases: null,
    // Paint both phase groups from the shared timer. Returns { a, b }.
    update(timer) {
      const phases = trafficLightPhase(timer);
      paintSet(tlMats, phases.a);
      paintSet(tlMatsB, phases.b);
      driver._phases = phases;
      return phases;
    },
    // Last painted phases ({ a, b }), for the harness / debug.
    getState() {
      return driver._phases ? { ...driver._phases } : trafficLightPhase(0);
    },
  };
  // Paint the build state correctly from frame one: A green / B red at
  // t = 0, with the off lamps at 0.06 instead of buildRoads' 0.25.
  driver.update(0);
  return driver;
}
