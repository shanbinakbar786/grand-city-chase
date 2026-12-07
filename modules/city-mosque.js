// ============================================================================
// Grand City Chase — JAMIA MASJID GRAND CITY (Worker R14-W14, Round 14)
// ----------------------------------------------------------------------------
// Owner order 3 Dec 2026 ~14:53 PKT (R14 Addition 5): our game is a Muslim
// game, so it MUST have a mosque — beautiful exterior + beautiful interior,
// NPCs go inside to pray, the player can pray too.
//
//   import { buildMosque, MOSQUE, MOSQUE_POI, MOSQUE_DOOR,
//            PRAYER_CYCLE, prayerBowK, isInsideMosqueHall,
//            createPrayerCap, createTasbih } from './city-mosque.js';
//   buildMosque(ctx) -> {
//     colliders, zones, doors, pois, counts, facadeMats,
//     mosque, domeSource(), glbPlaced(), npcs, prayingNPCs, walkingNPCs,
//     update(dt, elapsed), setAnimationEnabled(on), setPlayerPosition(x, z),
//     isInsideHall(x, z) }
//
// SITE (surveyed 3 Dec 2026, headless world build — 1,837 colliders):
//   centre (65, -60), hall 22 x 22 m, door faces SOUTH (+z, toward the
//   EW avenue / city centre). The plot x 50..80, z -74..-36 is collider-
//   free (nearest: EW-frontage shops z -19..-10, a lamp post (60,-104.6),
//   downtown houses x 24..36) and road-free (nearest roads: EW avenue
//   z +/-5, NS avenue x +/-5, northern ring z -100, mall link x 130).
//   Downtown edge, 55 m east of the centre, next to the mall — where the
//   people are. terrainHeight is 0.0 here (flat city ground).
//
// EXTERIOR: the real Mint "Domed Stone Mosque" GLB (mint.gg, CC0, 19,040
//   tris, 1 mesh, 2.9 MB — see CREDITS.md) scaled x9 on the roof as the
//   dome crown: white dome + gold finial + 2 stone minarets with white
//   conical caps. It is a SOLID single mesh (no doorway, no interior),
//   so the enterable prayer hall is built procedurally underneath it:
//   cream walls, arched entrance, pointed-arch frame + gold crescent,
//   arched windows (warm-lit at night), 2 more procedural stone
//   minarets framing the entrance (6 minarets total since R15 W6 —
//   2 more at the back corners), courtyard with ablution fountain,
//   wudu taps, cypress trees, lamps, and the EN+UR sign.
//   If the GLB is not preloaded (browser preload missed / harness
//   without cachedGLBs), a PROCEDURAL dome + 2 roof minarets are built
//   instead and swapped for the GLB the moment it loads in the
//   background — the mosque is never domeless.
//
// ROUND 15 (W6 — grand redesign + roads + azan, owner order 3 Dec 2026
// ~20:33 PKT): the R14 mosque was "no real design, no roads around it".
// Now GRAND: 6 minarets (2 new rear ones), 5 domes (4 new white corner
// domes with gold crescent finials around the Mint crown), a grand
// entrance gate (stone pillars + pointed arch + gold crescent + swaying
// green banners, the name sign hanging on it), a wudu taps row, 4
// cypress trees, flower beds, and inside a swaying brass chandelier,
// a gold dome medallion, 2 rehal (Quran stands) + 2 calligraphy
// plaques. The RING ROADS (MOSQUE_ROADS, 234.5 m) circle the plot and
// join the EW avenue (south spur through the shop gap at x=68) and the
// northern ring road (north spur at x=65). The AZAN sounds at the five
// prayer times from the real Wikimedia Commons recording (CC BY-SA 4.0,
// `assets/mosque/adhan-aqib-azeez.mp3`) — PRAYER_TIMES /
// prayerDueCrossed() is the trigger, AudioSystem.playAzan() the player,
// and the Settings panel has an Azan ON/OFF switch (default ON).
// The Kaaba / Masjid Nabawi are the standard of beauty only — NO
// replica of the Kaaba is built anywhere in the game.
//
// ROUND 15 FOLLOW-UP (W7b — mosque rework, owner order 4 Dec 2026 ~11:59
// PKT): the mosque he saw is "not right" either — make it perfect like a
// real grand mosque. Measured from the Mint GLB's own vertices
// (r15f-w7b-crown-profile/-slices/-centre.mjs): the dome springs
// ~14.5-15 m (r ~3.6 m) and tops at ~20.4 m; the 23.5 m top is the GLB
// MINARET caps, not the dome — so the procedural minarets go to 22 m
// (tip ~22.0 m, above the dome top, under the GLB caps). Rework: light
// marble hall floor (own material, P3); minbar gold dome (P4); minarets
// 13.5 -> 22 m (P5); corner domes r 1.6 -> 2.8 m (P6); crown dressed
// procedurally (2 gold dome rings, bigger finial, 8 arched base niches
// — GLB path only); facade tile band + 6 blind niches + "الله أكبر"
// calligraphy (canvasTexture). All procedural, no new downloads.
//
// INTERIOR (enterable, walk in like the houses): prayer hall with 5
//   carpet rows (red + gold edge), mihrab (arched niche, teal + gold)
//   on the north wall, minbar (stepped pulpit) beside it, 4 hanging
//   brass lamps (swaying, warm emissive at night), arched windows,
//   shoe rack by the door. Walls are thin AABBs with a DOORWAY GAP
//   (x 63..67) — the lintel has geometry but NO collider, same pattern
//   as the hospitals (city-civic.js).
//
// PRAYER: 5 NPCs pray inside (rows facing the mihrab / north), 2 more
//   walk the path avenue -> mosque door and back. Every praying man
//   wears a white prayer cap (topi) and holds a tasbih (prayer beads)
//   in his right hand. The prayer pose is shared with the player:
//   standing with hands folded, then a bow (ruku), then a prostration
//   (sujud) — one 9 s rakat (RAKAT_DURATION), rakatBowK / rakatSujudK
//   the single source of truth (characters.js + mixamo.js + this
//   module all read them; the older 6 s prayerBowK cycle is kept
//   unchanged for its existing callers). The PLAYER prays via
//   index.html (E inside the hall / life-panel Pray button — see the
//   wiring notes in r14-w14-notes.md), rakat by rakat, the full farz
//   count for the current prayer (Fajr 2, Dhuhr 4, Asr 4, Maghrib 3,
//   Isha 4 — PRAYER_RAKATS; prayerForTime picks the prayer from the
//   game clock). ROUND 15 FOLLOW-UP (W15, owner order 5 Dec 2026):
//   an IMAM leads from the front musalla (deep-green robe, white cap),
//   the rows follow him half a second behind; a MIC stands in front
//   of the minbar (the muezzin gives the azan from INSIDE the mosque);
//   horn loudspeakers sit on the 4 procedural ground minarets, where
//   the azan sound comes from (the azan audio itself is still the
//   plain <audio> mp3 — no positional-audio path exists for it).
//
// MATERIALS / BUCKETS — bulk geometry uses bucketAdd (indexed boxes /
//   cylinders / cones / spheres only — ShapeGeometry + ExtrudeGeometry
//   are NON-indexed, so the arch frames + crescents stay separate
//   meshes, never bucketed, or mergeGeometries would drop the bucket).
//   Local materials add one merged mesh each (wall, gold, carpet,
//   teal, stone, wood). litWindowMat + lampGlowMat are returned in
//   facadeMats so world.js drives their night emissive, same as the
//   hospitals. NO new PointLights (the game lights streets with
//   emissive + pools, not per-building lights).
//
// COLLIDERS — wall pieces with a doorway gap (mall clothes-shop
//   pattern); furniture that blocks walking (mihrab plinth, minbar,
//   shoe rack, fountain, minaret bases, sign posts, trees, lamps)
//   gets a small AABB. Carpet rows have NO collider (walkable).
//   Praying NPCs are solid via world.checkNPCCollision (mosque.npcs,
//   same pattern as the beachgoers) — they are NOT in world.npcs, so
//   the walker loop in world.js never touches them.
//
// No real brands/logos. No ads, no sign-in. No copied assets.
// ============================================================================

import { getCachedFurnitureGLB, loadFurnitureGLB } from './city-furniture.js';
import { canvasTexture } from './city-shared.js'; // R15F W7b: tile band + calligraphy textures
import { cloneCharacter, varyNPCAppearance, applySkinnedProceduralPose, tintMaterials } from './skinned.js'; // R15F W2: mosque figures are real humans too

const BOX_TRIS = 12; // BoxGeometry(1,1,1): 12 triangles

// ---------------------------------------------------------------------------
// Data: site + identity (the coordinator-proposed name; the owner can
// rename it later — this name is used in-game, on the sign + map, and
// in the notes).
// ---------------------------------------------------------------------------
export const MOSQUE = {
  id: 'mosque',
  name: 'Jamia Masjid Grand City',
  nameUr: 'جامع مسجد گرینڈ سٹی',
  cx: 65, cz: -60,       // hall centre
  w: 22, d: 22, h: 6,    // hall outer size + wall height
  wallT: 0.4,
  door: { x: 65, z: -49, gapX: [63, 67], gapW: 4, doorH: 3.4 },
  zone: { x: 65, z: -60, r: 7 },
  glb: 'assets/mosque/mint-domed-stone-mosque.glb',
  glbScale: 9,
  // Mint GLB native bounds: 1.6 (x) x 1.91 (y) x 1.59 (z) m; x9 ->
  // 14.4 m wide, 17.2 m tall on the 6.3 m roof (top ~23.5 m).
  roofY: 6.3,
};
export const MOSQUE_POI = {
  id: 'mosque', name: 'Jamia Masjid Grand City',
  nameUr: 'جامع مسجد گرینڈ سٹی', x: 65, z: -60, icon: '🕌',
};
// Door registry — same shape as city-interiors.js / city-civic.js.
// `position` = on the courtyard just outside the door;
// `insidePosition` = 1.5+ m inside, on walkable floor.
export const MOSQUE_DOOR = {
  id: 'mosque', label: 'Jamia Masjid Grand City', building: 'mosque',
  position: [65, 0, -45.5], insidePosition: [65, 0, -53],
};
export const MOSQUE_ZONE = {
  id: 'mosque', x: 65, z: -60, r: 7,
  label: 'Jamia Masjid Grand City', labelUr: 'جامع مسجد گرینڈ سٹی',
  action: 'mosque', door: MOSQUE_DOOR,
};

// ---------------------------------------------------------------------------
// AZAN (ROUND 15, W6) — the call to prayer sounds at the five prayer
// times, from the real recording below (Wikimedia Commons, CC BY-SA 4.0
// — see CREDITS.md; NOT a synth, NOT BombinSound). The game clock is
// timeOfDay in [0, 1): t = hour / 24 (0.00 midnight, 0.25 sunrise,
// 0.50 noon). The full day is ~25 min of play (1500 s), so each prayer
// comes round about every 5 min of play — the azan is heard in a
// normal session without waiting a real day. prayerDueCrossed() is the
// single trigger: index.html calls it every frame with the previous
// and current clock and plays the azan once per crossing (a moderate
// forward jump still crosses; a backward jump — e.g. the day/night lock
// resetting the clock — never fires, and a frozen clock never fires).
// A locked Day/Night clock never crosses a prayer time, so no azan
// sounds while the clock is locked (Auto is the default).
// ---------------------------------------------------------------------------
export const AZAN_AUDIO = 'assets/mosque/adhan-aqib-azeez.mp3';
export const AZAN_DURATION_S = 87; // ffprobe: 86.5 s
export const PRAYER_TIMES = [
  { id: 'fajr', name: 'Fajr', nameUr: 'فجر', hour: 5.0 },
  { id: 'dhuhr', name: 'Dhuhr', nameUr: 'ظہر', hour: 13.0 },
  { id: 'asr', name: 'Asr', nameUr: 'عصر', hour: 16.5 },
  { id: 'maghrib', name: 'Maghrib', nameUr: 'مغرب', hour: 18.5 },
  { id: 'isha', name: 'Isha', nameUr: 'عشاء', hour: 20.0 },
];
export function timeOfDayToHours(t) {
  return ((((t % 1) + 1) % 1) * 24);
}
function prayerT(p) { return p.hour / 24; }
// Next prayer after clock t (wraps past midnight to Fajr).
export function nextPrayerAfter(t) {
  const now = ((t % 1) + 1) % 1;
  for (const p of PRAYER_TIMES) {
    if (prayerT(p) > now) {
      return { prayer: p, t: prayerT(p), hoursUntil: (prayerT(p) - now) * 24 };
    }
  }
  const p = PRAYER_TIMES[0];
  return { prayer: p, t: prayerT(p), hoursUntil: (prayerT(p) + 1 - now) * 24 };
}
// The prayer whose time was crossed going forward from prevT to nextT
// (handles the midnight wrap); null when none was crossed — including
// a frozen clock (prevT === nextT) and a BACKWARD jump (forward distance
// >= half a day, e.g. the day/night lock resetting the clock to noon —
// that is not the prayer time passing, so no azan). When a moderate
// forward jump crosses several, the MOST RECENT one is returned (one
// azan per jump, never a queue).
export function prayerDueCrossed(prevT, nextT) {
  const prev = ((prevT % 1) + 1) % 1;
  const next = ((nextT % 1) + 1) % 1;
  if (prev === next) return null;
  const forward = ((next - prev) % 1 + 1) % 1;
  if (forward >= 0.5) return null; // backward jump, not forward motion
  const crossed = (p) => {
    const pt = prayerT(p);
    if (next > prev) return pt > prev && pt <= next;
    return pt > prev || pt <= next; // wrapped past midnight
  };
  let due = null;
  for (const p of PRAYER_TIMES) if (crossed(p)) due = p;
  return due;
}

// ---------------------------------------------------------------------------
// MOSQUE ROADS (ROUND 15, W6) — a paved ring around the mosque plot,
// surveyed 3 Dec 2026 (headless world build, 2,075 colliders): every
// corridor below is collider-free. The ring joins the existing network
// at both ends: the SOUTH SPUR runs through the 5 m gap between the
// EW-frontage shops (x 65.5..70.5 — the shop at 54.5..65.5, z -19.2..-10.2
// blocks a straight x=65 spur, so the spur sits at x=68) down to the EW
// avenue; the NORTH SPUR joins the northern ring road (z=-100).
//   S road  (65,-30) 45x7   N road  (65,-78) 45x7
//   W road  (46,-54)  7x48   E road  (84,-54)  7x48
//   S spur  (68,-13.25) 5x26.5 (z -26.5..0)   N spur (65,-89) 7x22 (z -100..-78)
// Roads are walkable/drivable surfaces (NO colliders — same as the
// avenues); only the road lamps, gate pillars and courtyard furniture
// collide. Total new paved road: 234.5 m.
// ---------------------------------------------------------------------------
export const MOSQUE_ROADS = [
  { id: 'mosque-s', cx: 65, cz: -30, w: 45, d: 7, vertical: false },
  { id: 'mosque-n', cx: 65, cz: -78, w: 45, d: 7, vertical: false },
  { id: 'mosque-w', cx: 46, cz: -54, w: 7, d: 48, vertical: true },
  { id: 'mosque-e', cx: 84, cz: -54, w: 7, d: 48, vertical: true },
  { id: 'mosque-spur-s', cx: 68, cz: -13.25, w: 5, d: 26.5, vertical: true },
  { id: 'mosque-spur-n', cx: 65, cz: -89, w: 7, d: 22, vertical: true },
];
export const MOSQUE_ROAD_LENGTH_M = 234.5;

// Prayer cycle (seconds) — ONE cycle, shared by the NPCs here, the
// player pose in characters.js, and the skinned overlay in mixamo.js:
//   0.0–2.5  standing, hands folded
//   2.5–4.0  bow (ruku) — smooth down and back up
//   4.0–6.0  standing, hands folded
export const PRAYER_CYCLE = 6;
export function prayerBowK(t) {
  const c = ((t % PRAYER_CYCLE) + PRAYER_CYCLE) % PRAYER_CYCLE;
  if (c < 2.5 || c > 4.0) return 0;
  const u = (c - 2.5) / 1.5; // 0..1 across the bow
  const s = u < 0.27 ? u / 0.27 : u > 0.73 ? (1 - u) / 0.27 : 1;
  return s * s * (3 - 2 * s); // smoothstep
}
// ROUND 15 FOLLOW-UP (W15 — full prayer system, owner order 5 Dec 2026):
// the FARZ RAKATS. One rakat = 9 s on its own cycle — standing (qiyam)
// 0–2.5 s, bow (ruku) 2.5–4 s, standing 4–6 s, prostration (sujud)
// 6–9 s. The bow window reuses prayerBowK's exact shape, and
// PRAYER_CYCLE (6 s) + prayerBowK are UNCHANGED (the W6 harness
// asserts prayerBowK(0)=0, (3.2)>0.9, (5)=0, (6)=0 and the player
// bowing 0.55 rad at t=3.2 s) — the rakat helpers are NEW functions
// alongside, and the player pose (characters.js / mixamo.js) + the
// praying NPCs read THEM, while prayerBowK keeps serving any other
// caller. The imam leads on phase 0; the rows follow half a second
// behind him, so the congregation bows and prostrates together.
export const RAKAT_DURATION = 9;
export const PRAYER_RAKATS = { fajr: 2, dhuhr: 4, asr: 4, maghrib: 3, isha: 4 };
export function rakatBowK(r) {
  const c = (((r % RAKAT_DURATION) + RAKAT_DURATION) % RAKAT_DURATION);
  if (c < 2.5 || c > 4.0) return 0;
  const u = (c - 2.5) / 1.5;
  const s = u < 0.27 ? u / 0.27 : u > 0.73 ? (1 - u) / 0.27 : 1;
  return s * s * (3 - 2 * s);
}
export function rakatSujudK(r) {
  const c = (((r % RAKAT_DURATION) + RAKAT_DURATION) % RAKAT_DURATION);
  if (c < 6.0) return 0;
  if (c < 7.0) { const u = c - 6.0; return u * u * (3 - 2 * u); } // down
  if (c < 8.0) return 1; // forehead down, held
  const u = c - 8.0; return 1 - u * u * (3 - 2 * u); // back up
}
// The prayer whose time most recently passed at clock t (timeOfDay in
// [0, 1)) — i.e. the prayer the player is praying when he starts now.
// Before Fajr the last prayer is Isha (last night's). Used by
// startPrayer in index.html to pick the rakat count.
export function prayerForTime(t) {
  const now = ((((t % 1) + 1) % 1) * 24);
  let cur = PRAYER_TIMES[PRAYER_TIMES.length - 1];
  for (const p of PRAYER_TIMES) if (p.hour <= now) cur = p;
  return cur;
}
// Bow amount for the torso (radians) — same value everywhere.
export const PRAYER_BOW_RAD = 0.55;

// Is a world point inside the prayer hall (not the courtyard)?
export function isInsideMosqueHall(x, z) {
  return x >= 54 && x <= 76 && z >= -71 && z <= -49;
}

// ---------------------------------------------------------------------------
// Prayer cap (topi) + tasbih (prayer beads) — shared builders, used by
// the mosque NPCs here AND by the player prayer in index.html.
//   cap: white hemisphere/disc that sits on the head.
//   tasbih: a small bead loop (torus) + one end bead, for the hand.
// ---------------------------------------------------------------------------
export function createPrayerCap(T) {
  const capMat = new T.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.9 });
  const cap = new T.Mesh(new T.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  cap.scale.set(1, 0.62, 1);
  cap.castShadow = true;
  return cap;
}
export function createTasbih(T) {
  const g = new T.Group();
  const beadMat = new T.MeshStandardMaterial({ color: 0x4a2e12, roughness: 0.5 });
  const loop = new T.Mesh(new T.TorusGeometry(0.055, 0.011, 6, 14), beadMat);
  g.add(loop);
  const end = new T.Mesh(new T.SphereGeometry(0.018, 6, 6), beadMat);
  end.position.set(0, -0.075, 0);
  g.add(end);
  return g;
}

// Fit a prayer cap to a Head bone from the bone's REAL world scale
// (Mixamo bones carry a ~0.01 world scale — a metre-sized mesh parented
// to one renders ~1-2 mm). Shared by the mosque figures
// (fitFigureAccessories, inside buildMosque) and the player prayer in
// index.html (same fit, same topi). Sizes a real topi: radius 0.105 m,
// centre 0.22 m above the Head bone; the scale restores createPrayerCap's
// 0.62 flatten (a setScalar fit killed it, rendering a half-sphere ball).
export function fitPrayerCapToHead(T, cap, headBone, radius = 0.105, centreUp = 0.22) {
  if (!cap || !headBone) return false;
  try {
    headBone.updateWorldMatrix(true, false);
    const hs = new T.Vector3().setFromMatrixScale(headBone.matrixWorld).y;
    if (!(hs > 0)) return false;
    const s = radius / (0.5 * hs);
    cap.scale.set(s, 0.62 * s, s);
    cap.position.set(0, centreUp / hs, 0);
    return true;
  } catch (e) { return false; }
}

// ---------------------------------------------------------------------------
// Shapes (NON-indexed — always separate meshes, never bucketAdd).
// ---------------------------------------------------------------------------
function crescentGeometry(T) {
  const s = new T.Shape();
  s.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
  const hole = new T.Path();
  hole.absarc(0.20, 0.10, 0.42, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new T.ShapeGeometry(s, 24);
}
function pointedArchShape(T, w, h) {
  const s = new T.Shape();
  const hw = w / 2, springY = h * 0.55;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, springY);
  s.quadraticCurveTo(-hw, h * 0.92, 0, h);
  s.quadraticCurveTo(hw, h * 0.92, hw, springY);
  s.lineTo(hw, 0);
  s.closePath();
  return s;
}

export function buildMosque(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const group = ctx.group;
  // ROUND 15 (W7): snapshot the meshes already in the shared world
  // group — the end-of-build pass tags exactly the meshes THIS builder
  // creates (see before the return). The mosque builds into the shared
  // group, so there is no mosque subtree to exclude by root.
  const preExistingMeshes = new Set();
  if (group) group.traverse((o) => { if (o.isMesh) preExistingMeshes.add(o); });
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  let boxes = 0;
  let tris = 0;
  let signs = 0;

  // Local materials (one merged mesh each).
  const wallMat = new T.MeshStandardMaterial({ color: 0xf5efe0, roughness: 0.85, envMapIntensity: 0.3 });
  const trimMat = new T.MeshStandardMaterial({ color: 0x0f6a5f, roughness: 0.7, envMapIntensity: 0.3 }); // teal trim
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7, envMapIntensity: 0.6 });
  const carpetMat = new T.MeshStandardMaterial({ color: 0x8e1f2f, roughness: 1 });
  const stoneMat = new T.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.9 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const whiteMat = new T.MeshStandardMaterial({ color: 0xf8f8f4, roughness: 0.7 });
  const darkGreenMat = new T.MeshStandardMaterial({ color: 0x1e4d2a, roughness: 1 });
  const waterMat = new T.MeshStandardMaterial({ color: 0x2e7fa8, roughness: 0.15, metalness: 0.35, transparent: true, opacity: 0.9 });
  // Night-lit windows + lamp glow — world.js drives emissiveIntensity
  // via facadeMats (same pattern as the hospitals).
  const litWindowMat = new T.MeshStandardMaterial({
    color: 0x2a3548, emissive: 0xffd27a, emissiveIntensity: 0.1,
    roughness: 0.25, metalness: 0.3,
  });
  const lampGlowMat = new T.MeshStandardMaterial({
    color: 0x8a6a2a, emissive: 0xffc46a, emissiveIntensity: 0.4,
    roughness: 0.4,
  });
  const brassMat = new T.MeshStandardMaterial({ color: 0xb08d3e, roughness: 0.35, metalness: 0.75 });
  // ROUND 15 (W6): mosque ring roads — dark asphalt (own material, so the
  // avenue road-texture repeat is never touched) + green gate banners.
  const asphaltMat = new T.MeshStandardMaterial({ color: 0x232329, roughness: 0.95 });
  const bannerMat = new T.MeshStandardMaterial({ color: 0x0f6a3a, roughness: 0.9 });
  const flowerRedMat = new T.MeshStandardMaterial({ color: 0xd23c4e, roughness: 0.8 });
  const flowerYellowMat = new T.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 });
  const leafMat = new T.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1 });
  // ROUND 15 (W7b — P3): the hall floor gets its OWN light marble
  // material (was the SHARED dark-grey sidewalkMat — the interior read
  // dark with near-black floor between the carpet rows). The courtyard
  // slab keeps sidewalkMat; only the hall floor changes.
  const marbleMat = new T.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.35, envMapIntensity: 0.4 });
  // ROUND 15 (W7b — facade tile band): teal + gold geometric star
  // pattern, painted on canvas (procedural, no external file). One
  // canvas holds 4 star motifs; repeat (5.5, 1) puts one motif per
  // metre on the 22 m faces (the 8.3 m south segments read denser).
  const tileTex = canvasTexture(512, 64, (g) => {
    g.fillStyle = '#0f6a5f'; g.fillRect(0, 0, 512, 64);
    g.strokeStyle = '#d8a928'; g.lineWidth = 3;
    g.strokeRect(2, 2, 508, 60);
    for (let i = 0; i < 4; i++) {
      const cxp = 64 + i * 128, cyp = 32;
      g.fillStyle = '#d8a928';
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
        const r = k % 2 === 0 ? 22 : 9;
        const px = cxp + Math.cos(a) * r, py = cyp + Math.sin(a) * r;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
      g.fillStyle = '#0f6a5f';
      g.beginPath(); g.arc(cxp, cyp, 5, 0, Math.PI * 2); g.fill();
    }
  });
  tileTex.wrapS = T.RepeatWrapping; tileTex.wrapT = T.RepeatWrapping;
  tileTex.repeat.set(5.5, 1);
  const tileMat = new T.MeshStandardMaterial({ map: tileTex, roughness: 0.7, envMapIntensity: 0.3 });
  // ROUND 15 (W7b — calligraphy): "الله أكبر" in gold on teal, painted
  // on canvas (same pattern as signTexture, which already renders
  // Urdu/Arabic — the gate sign proves it). One texture, two panels:
  // north facade exterior + above the mihrab inside.
  const calligTex = canvasTexture(512, 192, (g) => {
    g.fillStyle = '#0f6a5f'; g.fillRect(0, 0, 512, 192);
    g.strokeStyle = '#d8a928'; g.lineWidth = 6;
    g.strokeRect(8, 8, 496, 176);
    g.fillStyle = '#d8a928';
    g.font = 'bold 96px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('الله أكبر', 256, 96);
  });
  const calligMat = new T.MeshStandardMaterial({ map: calligTex, roughness: 0.7, envMapIntensity: 0.3, side: T.DoubleSide });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += BOX_TRIS;
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({ minX, maxX, minZ, maxZ });
  }
  function geoTris(geo) {
    return Math.round((geo.index ? geo.index.count : geo.attributes.position.count) / 3);
  }
  // Separate (non-bucket) mesh helper — for cylinders/cones/spheres
  // that must stay individual (animated lamps) or non-indexed shapes.
  // ROUND 15 (W7): every mesh built here is tagged noMerge — the W6
  // mosque is DONE and its harness counts these meshes individually
  // (domes, flowers, taps, lamp glows, windows, rehal...). The deep
  // geometry merge must not fold them into merged-static meshes, or
  // the W6 checks go blind. The addBox path is already bucket-merged
  // by world.js (flushMerges) and is untouched by this tag.
  function part(parent, geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.userData.noMerge = true; // ROUND 15 (W7): W6 mosque stays individual
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    tris += geoTris(geo);
    return m;
  }
  function sign(text, color, x, y, z, rotY, w, subText) {
    if (!addSign) return;
    addSign(text, color, x, y, z, rotY, w, subText || '');
    signs += 1;
    tris += 2;
  }
  // ROUND 15 (W6): dashed white centre line along one road, breaking at
  // junctions (3 m dash / 5 m gap, same as the other side roads).
  // vertical = road runs along Z (NS); from/to are along-axis coords.
  let dashes = 0;
  function dashedCentre(fixed, vertical, from, to, junctions = []) {
    let start = from;
    for (const j of [...junctions, to].sort((a, b) => a - b)) {
      const end = j === to ? to : j - 3.5;
      if (end > start) {
        for (let d = start; d + 1.5 <= end; d += 8) {
          const dEnd = Math.min(d + 3, end);
          if (dEnd - d < 1.5) break;
          const len = dEnd - d, mid = (d + dEnd) / 2;
          if (vertical) addBox(whiteMat, fixed, 0.035, mid, 0.42, 0.01, len);
          else addBox(whiteMat, mid, 0.035, fixed, len, 0.01, 0.42);
          dashes += 1;
        }
      }
      start = j === to ? to : j + 3.5;
    }
  }
  // ROUND 15 (W6): zebra crossing bars across a spur (bars run along the
  // road, spanning the crossing — 5 bars, 0.5 m wide, 3 m long).
  function zebra(cx, cz, vertical) {
    for (let i = -2; i <= 2; i++) {
      if (vertical) addBox(whiteMat, cx + i * 1.0, 0.035, cz, 0.5, 0.01, 3.0);
      else addBox(whiteMat, cx, 0.035, cz + i * 1.0, 3.0, 0.01, 0.5);
    }
  }

  const { cx, cz, w, d, h, wallT } = MOSQUE;
  const hw = w / 2, hd = d / 2;
  const x0 = cx - hw, x1 = cx + hw;   // 54..76
  const z0 = cz - hd, z1 = cz + hd;   // -71..-49
  const [doorX0, doorX1] = MOSQUE.door.gapX; // 63..67
  const doorH = MOSQUE.door.doorH;    // 3.4

  /* ---------- Hall: floor, walls (doorway gap in the south wall), roof ---------- */
  addBox(marbleMat, cx, 0.06, cz, w, 0.12, d); // R15F W7b (P3): own light marble floor
  // South wall (z = -49) with the doorway gap x 63..67.
  addBox(wallMat, (x0 + doorX0) / 2, h / 2, z1, doorX0 - x0, h, wallT);
  addCol(x0, doorX0, z1 - wallT / 2, z1 + wallT / 2);
  addBox(wallMat, (doorX1 + x1) / 2, h / 2, z1, x1 - doorX1, h, wallT);
  addCol(doorX1, x1, z1 - wallT / 2, z1 + wallT / 2);
  // Lintel above the door — geometry but NO collider (a 2D lintel
  // collider would seal the doorway, same rule as the hospitals).
  addBox(wallMat, cx, doorH + (h - doorH) / 2, z1, doorX1 - doorX0, h - doorH, wallT);
  // North wall (z = -71), west + east walls.
  addBox(wallMat, cx, h / 2, z0, w, h, wallT);
  addCol(x0, x1, z0 - wallT / 2, z0 + wallT / 2);
  addBox(wallMat, x0, h / 2, cz, wallT, h, d);
  addCol(x0 - wallT / 2, x0 + wallT / 2, z0, z1);
  addBox(wallMat, x1, h / 2, cz, wallT, h, d);
  addCol(x1 - wallT / 2, x1 + wallT / 2, z0, z1);
  // Roof slab + parapet.
  addBox(wallMat, cx, h + 0.15, cz, w, 0.3, d);
  addBox(wallMat, cx, h + 0.55, z0 + 0.15, w, 0.5, 0.3);
  addBox(wallMat, cx, h + 0.55, z1 - 0.15, w, 0.5, 0.3);
  addBox(wallMat, x0 + 0.15, h + 0.55, cz, 0.3, 0.5, d);
  addBox(wallMat, x1 - 0.15, h + 0.55, cz, 0.3, 0.5, d);
  // Ceiling beams (seen from inside).
  for (const bz of [-66, -60, -54]) addBox(wallMat, cx, h - 0.35, bz, w - 0.8, 0.3, 0.5);

  /* ---------- Arched entrance: pointed-arch frame + open door leaves ---------- */
  // Arch frame (extruded pointed arch, white) above the door, south face.
  const archGeo = new T.ExtrudeGeometry(pointedArchShape(T, 5.4, 2.4), { depth: 0.3, bevelEnabled: false });
  const arch = part(group, archGeo, whiteMat, cx, doorH, z1 + 0.25);
  arch.castShadow = true;
  // Teal band under the arch + gold crescent above it.
  addBox(trimMat, cx, doorH + 0.15, z1 + 0.28, 5.4, 0.3, 0.12);
  const crescent = part(group, crescentGeometry(T), goldMat, cx, 6.9, z1 + 0.3);
  crescent.scale.setScalar(1.5);
  // Door leaves, swung open (static, like the houses).
  addBox(woodMat, doorX0 + 0.25, 1.6, z1 + 0.9, 0.12, 3.2, 1.9, Math.PI / 3);
  addBox(woodMat, doorX1 - 0.25, 1.6, z1 + 0.9, 0.12, 3.2, 1.9, -Math.PI / 3);
  // Entrance steps.
  addBox(stoneMat, cx, 0.08, z1 + 0.9, 5.0, 0.16, 1.0);
  addBox(stoneMat, cx, 0.2, z1 + 0.55, 4.6, 0.16, 0.7);

  /* ---------- Arched windows (warm-lit at night) ---------- */
  const winGlassGeo = new T.BoxGeometry(1.4, 2.0, 0.1);
  const winTopGeo = new T.CircleGeometry(0.7, 16, 0, Math.PI);
  function archedWindow(x, z, ry) {
    // White frame + lit glass + semicircular arch top.
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const frame = new T.Mesh(boxGeo, whiteMat);
    frame.scale.set(1.8, 2.6, 0.14);
    frame.position.set(0, 3.4, 0);
    frame.castShadow = true;
    g.add(frame);
    const glass = new T.Mesh(winGlassGeo, litWindowMat);
    glass.position.set(0, 3.3, 0.03);
    g.add(glass);
    const top = new T.Mesh(winTopGeo, litWindowMat);
    top.position.set(0, 4.3, 0.03);
    g.add(top);
    group.add(g);
    tris += BOX_TRIS + geoTris(winGlassGeo) + geoTris(winTopGeo);
  }
  // East + west walls (face outward), 3 each. Offset 0.3 m so the
  // frame sits PROUD of the 0.4 m wall's outer face (0.05 m would
  // leave it embedded inside the wall, invisible).
  for (const wz of [-66, -60, -54]) {
    archedWindow(x1 + 0.3, wz, Math.PI / 2);
    archedWindow(x0 - 0.3, wz, -Math.PI / 2);
  }
  // North wall (flank the mihrab outside) + south wall (flank the door).
  archedWindow(58, z0 - 0.3, Math.PI);
  archedWindow(72, z0 - 0.3, Math.PI);
  archedWindow(57.5, z1 + 0.3, 0);
  archedWindow(72.5, z1 + 0.3, 0);

  /* ---------- ROUND 15 (W7b) — FACADE: tile band + blind niches + calligraphy ---------- */
  // Teal/gold tile band around the hall just below the parapet (y 5.15-5.75,
  // 0.12 m proud of the wall faces); the south face runs in 2 segments
  // flanking the entrance arch (arch spans x 62.3-67.7, top y 5.8). The
  // window arch tops reach y 5.0, so the band clears them by 0.15 m.
  addBox(tileMat, 53.74, 5.45, cz, 0.12, 0.6, 22); // west face
  addBox(tileMat, 76.26, 5.45, cz, 0.12, 0.6, 22); // east face
  addBox(tileMat, cx, 5.45, -71.26, 22, 0.6, 0.12); // north face
  addBox(tileMat, 58.15, 5.45, -48.74, 8.3, 0.6, 0.12); // south face, west segment
  addBox(tileMat, 71.85, 5.45, -48.74, 8.3, 0.6, 0.12); // south face, east segment
  // Thin gold trim line just above the band (overlaps its top edge).
  addBox(goldMat, 53.74, 5.80, cz, 0.12, 0.14, 22);
  addBox(goldMat, 76.26, 5.80, cz, 0.12, 0.14, 22);
  addBox(goldMat, cx, 5.80, -71.26, 22, 0.14, 0.12);
  addBox(goldMat, 58.15, 5.80, -48.74, 8.3, 0.14, 0.12);
  addBox(goldMat, 71.85, 5.80, -48.74, 8.3, 0.14, 0.12);
  // Arched BLIND niches (teal arch + gold inner arch) between the windows
  // on the east/west/north faces — same facing as archedWindow (E π/2,
  // W -π/2, N π). South face has the door + windows, no niches.
  function facadeNiche(x, z, ry) {
    const g = new T.Group();
    g.position.set(x, 1.6, z);
    g.rotation.y = ry;
    group.add(g);
    part(g, new T.ShapeGeometry(pointedArchShape(T, 1.4, 2.6)), trimMat, 0, 0, 0);
    part(g, new T.ShapeGeometry(pointedArchShape(T, 1.0, 2.0)), goldMat, 0, 0.3, 0.03);
  }
  facadeNiche(76.3, -63, Math.PI / 2); facadeNiche(76.3, -57, Math.PI / 2); // east
  facadeNiche(53.7, -63, -Math.PI / 2); facadeNiche(53.7, -57, -Math.PI / 2); // west
  facadeNiche(61.5, -71.3, Math.PI); facadeNiche(68.5, -71.3, Math.PI); // north
  // Calligraphy panels ("الله أكبر", gold on teal, canvasTexture):
  // north facade exterior (clear of the windows at x 58/72) + above the
  // mihrab inside (mihrab crescent top 5.25 just touches the text bottom).
  const calligNorth = part(group, new T.PlaneGeometry(3.4, 1.2), calligMat, cx, 3.6, -71.35, Math.PI);
  calligNorth.receiveShadow = false;
  const calligMihrab = part(group, new T.PlaneGeometry(3.0, 0.9), calligMat, cx, 5.5, -70.55, 0);
  calligMihrab.receiveShadow = false;

  /* ---------- Dome crown: Mint GLB, else procedural dome ---------- */
  const GLB_FILE = MOSQUE.glb;
  let domeSource = 'procedural';
  let procDomeGroup = null;
  let crownDressed = false; // R15F W7b: dressCrownGLB runs once, with the GLB
  function placeGLBDome(scene) {
    const clone = scene.clone();
    clone.position.set(cx, MOSQUE.roofY, cz);
    clone.scale.setScalar(MOSQUE.glbScale);
    clone.traverse((o) => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    // R14 W14 FIX (harness): the Mint GLB's origin is at its vertical
    // CENTRE (local y -0.963..+0.943), NOT at its base. Placing the
    // clone at roofY put the stone base through the roof slab and
    // hanging inside the hall down to y -2.4, and the dome only
    // reached 14.8 m instead of 23.5 m. Measure the clone (bb.min.y
    // already includes the roofY offset) and lift it so its LOWEST
    // point sits on the roof: new y = roofY - (bb.min.y - roofY).
    clone.updateMatrixWorld(true);
    const bb = new T.Box3().setFromObject(clone);
    if (Number.isFinite(bb.min.y)) clone.position.y = MOSQUE.roofY - (bb.min.y - MOSQUE.roofY);
    group.add(clone);
    domeSource = 'glb';
    dressCrownGLB(); // R15F W7b: dress the Mint crown (GLB path only)
    return clone;
  }
  // ROUND 15 (W7b) — DRESS THE MINT CROWN. Measured from the GLB
  // vertices (r15f-w7b-crown-profile/-slices/-centre.mjs — the crown is
  // ONE fused mesh, so the dressing is placed from its measured
  // envelope, never from a guess):
  //   square stone base 14.4 x 14.2 m at the roof, ~12.7 m wide above
  //     y ~7.8 m, faces at ±6.35 m, top step ~12.3 m;
  //   dome springs ~14.5-15.0 m (r ~3.6 m), round at 15.4-16.3 m
  //     (r ~3.5), narrows to a point at ~20.4 m;
  //   existing finial spike tip ~20.55 m (only ~0.15 m above the dome);
  //   GLB minarets at x 65 ± 6.28 m, caps at 23.45 m.
  // Dressing (GLB path ONLY — over the procedural fallback dome these
  // rings/finial/niches would float in mid-air, so the fallback keeps
  // its own drum + dome + crescent untouched):
  //   2 gold rings kissing the round dome (y 15.5 r 3.65; y 18.3 r 2.1);
  //   bigger finial (pole + sphere + crescent, tip ~21.95 m — under the
  //     22.0 m procedural minarets and the 23.45 m GLB caps);
  //   8 arched niches on the square base faces (2/face, teal arch +
  //     gold inner arch, 0.15 m proud of the measured 6.35 m faces).
  // NO vertical ribs: the 16.7-17.7 m band is topologically ambiguous
  // (something extends to |x| ~4.5 m there — square drum or ribs), so
  // ribs could float or sink; the rings + finial + niches carry it.
  function dressCrownGLB() {
    if (crownDressed) return;
    crownDressed = true;
    // Gold rings around the dome (torus rotated flat).
    const ring1 = part(group, new T.TorusGeometry(3.65, 0.12, 8, 40), goldMat, cx, 15.5, cz, 0, Math.PI / 2);
    ring1.receiveShadow = true;
    const ring2 = part(group, new T.TorusGeometry(2.1, 0.10, 8, 32), goldMat, cx, 18.3, cz, 0, Math.PI / 2);
    ring2.receiveShadow = true;
    // Bigger finial above the dome point (pole base buried in the dome).
    part(group, new T.CylinderGeometry(0.09, 0.09, 1.1, 8), goldMat, cx, 20.55, cz);
    part(group, new T.SphereGeometry(0.16, 10, 8), goldMat, cx, 21.2, cz);
    const fin = part(group, crescentGeometry(T), goldMat, cx, 21.45, cz);
    fin.scale.setScalar(1.0);
    // Arched niches on the square base faces (DoubleSide — the panels
    // must read from every angle, never vanish on a facing mistake).
    const nicheTealMat = new T.MeshStandardMaterial({ color: 0x0f6a5f, roughness: 0.7, side: T.DoubleSide });
    const nicheGoldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7, side: T.DoubleSide });
    function baseNiche(x, z, ry) {
      const g = new T.Group();
      g.position.set(x, 8.6, z);
      g.rotation.y = ry;
      group.add(g);
      part(g, new T.ShapeGeometry(pointedArchShape(T, 1.3, 2.2)), nicheTealMat, 0, 0, 0);
      part(g, new T.ShapeGeometry(pointedArchShape(T, 0.9, 1.7)), nicheGoldMat, 0, 0.25, 0.03);
    }
    baseNiche(61, -53.5, 0); baseNiche(69, -53.5, 0); // south face
    baseNiche(61, -66.5, Math.PI); baseNiche(69, -66.5, Math.PI); // north face
    baseNiche(71.5, -64, Math.PI / 2); baseNiche(71.5, -56, Math.PI / 2); // east face
    baseNiche(58.5, -64, -Math.PI / 2); baseNiche(58.5, -56, -Math.PI / 2); // west face
  }
  // ROUND 15 FOLLOW-UP (W15): the azan SPEAKERS' world positions
  // (horn mouths, one per ground minaret) — exposed on the returned
  // mosque object so the audio wiring can find them. The azan audio
  // itself is NOT positional: AudioSystem.playAzan plays a plain
  // <audio> element (no WebAudio panner path exists for it), so the
  // speakers are visual and the sound stays the existing mp3 with its
  // distance volume (1 within 60 m, 0.55 beyond — index.html azan
  // block). W14 owns the azan trigger and is not touched here.
  const azanSpeakers = [];
  // One procedural minaret (stone shaft + balcony + white cone cap +
  // gold tip). Front pair always; roof pair only in fallback mode.
  function makeMinaret(x, z, baseY, height) {
    const g = new T.Group();
    g.position.set(x, baseY, z);
    const plinth = new T.Mesh(boxGeo, stoneMat);
    plinth.scale.set(1.4, 1.0, 1.4);
    plinth.position.y = 0.5;
    plinth.castShadow = true;
    g.add(plinth);
    const shaftH = height * 0.66;
    const shaft = new T.Mesh(new T.CylinderGeometry(0.42, 0.58, shaftH, 10), stoneMat);
    shaft.position.y = 1.0 + shaftH / 2;
    shaft.castShadow = true;
    g.add(shaft);
    const balcony = new T.Mesh(new T.CylinderGeometry(0.95, 0.85, 0.3, 10), stoneMat);
    balcony.position.y = 1.0 + shaftH + 0.15;
    balcony.castShadow = true;
    g.add(balcony);
    const upperH = height * 0.14;
    const upper = new T.Mesh(new T.CylinderGeometry(0.38, 0.42, upperH, 10), stoneMat);
    upper.position.y = 1.0 + shaftH + 0.3 + upperH / 2;
    upper.castShadow = true;
    g.add(upper);
    const capH = height * 0.13;
    const cap = new T.Mesh(new T.ConeGeometry(0.55, capH, 10), whiteMat);
    cap.position.y = 1.0 + shaftH + 0.3 + upperH + capH / 2;
    cap.castShadow = true;
    g.add(cap);
    const tip = new T.Mesh(new T.SphereGeometry(0.14, 8, 8), goldMat);
    tip.position.y = 1.0 + shaftH + 0.3 + upperH + capH + 0.1;
    g.add(tip);
    // ROUND 15 FOLLOW-UP (W15): HORN LOUDSPEAKER on the minaret — the
    // azan sound comes from these and spreads. One per GROUND minaret
    // only (baseY === 0): the 2 GLB minarets are part of the fused
    // crown mesh (no safe attach point), and the fallback roof
    // minarets (baseY = roofY) carry none. Mounted just below the
    // balcony (y ~14.2, shaft r ~0.45 there) on a short arm, facing
    // OUTWARD from the mosque centre: white horn (mouth out, narrow
    // end to the minaret) + dark back cylinder. No new collider (22 m
    // up — nothing walks there).
    if (baseY === 0) {
      const yaw = Math.atan2(x - cx, z - cz); // outward from the centre
      const sg = new T.Group();
      sg.position.set(0, 14.2, 0);
      sg.rotation.y = yaw;
      const arm = new T.Mesh(boxGeo, stoneMat);
      arm.scale.set(0.08, 0.08, 0.55);
      arm.position.set(0, 0, 0.28);
      arm.castShadow = true;
      sg.add(arm);
      const hornBack = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.25, 8), new T.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.4 }));
      hornBack.rotation.x = Math.PI / 2;
      hornBack.position.set(0, 0, 0.62);
      hornBack.castShadow = true;
      sg.add(hornBack);
      const horn = new T.Mesh(new T.ConeGeometry(0.28, 0.55, 10, 1, true), whiteMat);
      horn.rotation.x = -Math.PI / 2; // mouth (+Z, outward), apex to the minaret
      horn.position.set(0, 0, 0.95);
      horn.castShadow = true;
      sg.add(horn);
      g.add(sg);
      tris += BOX_TRIS + geoTris(hornBack.geometry) + geoTris(horn.geometry);
      azanSpeakers.push({
        x: x + Math.sin(yaw) * 1.22, y: baseY + 14.2, z: z + Math.cos(yaw) * 1.22,
        minaret: { x, z },
      });
    }
    group.add(g);
    tris += BOX_TRIS + geoTris(shaft.geometry) + geoTris(balcony.geometry)
      + geoTris(upper.geometry) + geoTris(cap.geometry) + geoTris(tip.geometry);
    return g;
  }
  // Front minarets (always procedural — they frame the entrance).
  // ROUND 15 (W7b — P5): height 13.5 -> 22.0 m. makeMinaret's tip top
  // is 1.54 + 0.93h, so h=22 -> ~22.0 m: above the measured dome top
  // (20.4 m, see dressCrownGLB) and just under the new finial tip
  // (~21.9 m) and the GLB minaret caps (23.45 m). h=19.5 would have
  // tipped at 19.7 m — BELOW the dome top, failing the "tower above
  // the dome" goal. Same segment counts, so zero extra tris.
  makeMinaret(54.6, -49.6, 0, 22);
  addCol(53.9, 55.3, -50.3, -48.9);
  makeMinaret(75.4, -49.6, 0, 22);
  addCol(74.7, 76.1, -50.3, -48.9);
  // ROUND 15 (W6): 2 REAR minarets at the back corners (53.0,-70.4) +
  // (77.0,-70.4) — 6 minarets total, the grand-mosque silhouette. They
  // stand just OUTSIDE the hall corners so their bases never overlap a
  // wall collider (the R14 front pair astride the south wall is the
  // only intentional collider overlap in the mosque; see the notes).
  makeMinaret(53.0, -70.4, 0, 22);
  addCol(52.3, 53.7, -71.1, -69.7);
  makeMinaret(77.0, -70.4, 0, 22);
  addCol(76.3, 77.7, -71.1, -69.7);
  // ROUND 15 (W6): 4 CORNER DOMES on the roof corners — white drum +
  // hemisphere + gold crescent finial each. 5 domes total with the Mint
  // crown (4 in the procedural fallback too). They sit clear of the
  // GLB footprint (x 57.8..72.2, z -67.2..-52.8) and of the fallback
  // roof minarets (58.7/71.3, -60).
  // ROUND 15 (W7b — P6): corner domes r 1.6 -> 2.8 m (the 1.6 m domes
  // were tiny vs the 14.4 m crown on a 22 m hall). Drum r 2.5/2.6,
  // h 1.2; hemisphere r 2.8 at y 7.5; pole + crescent top ~12.3 m.
  // Centres moved 0.8 m inward so drum + dome sit flush on the 22 m
  // roof slab (at the old centres the 2.8 m dome would overhang the
  // slab edge by 0.8 m). Same segment counts, so zero extra tris.
  function makeCornerDome(dx, dz) {
    const drum = part(group, new T.CylinderGeometry(2.5, 2.6, 1.2, 14), wallMat, dx, MOSQUE.roofY + 0.6, dz);
    drum.receiveShadow = true;
    part(group, new T.SphereGeometry(2.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat, dx, MOSQUE.roofY + 1.2, dz);
    part(group, new T.CylinderGeometry(0.06, 0.06, 1.2, 6), goldMat, dx, MOSQUE.roofY + 1.2 + 2.8 + 0.6, dz);
    const fin = part(group, crescentGeometry(T), goldMat, dx, MOSQUE.roofY + 1.2 + 2.8 + 1.35, dz);
    fin.scale.setScalar(0.9);
  }
  makeCornerDome(56.8, -68.2);
  makeCornerDome(73.2, -68.2);
  makeCornerDome(56.8, -51.8);
  makeCornerDome(73.2, -51.8);
  function buildProceduralDome() {
    const g = new T.Group();
    group.add(g);
    // Drum + white hemisphere dome on the roof centre.
    const drum = new T.Mesh(new T.CylinderGeometry(5.4, 5.6, 1.0, 20), wallMat);
    drum.position.set(cx, MOSQUE.roofY + 0.5, cz);
    drum.castShadow = true;
    g.add(drum);
    const dome = new T.Mesh(new T.SphereGeometry(5.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
    dome.position.set(cx, MOSQUE.roofY + 1.0, cz);
    dome.castShadow = true;
    g.add(dome);
    // Gold crescent finial on a pole above the dome.
    const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 1.4, 6), goldMat);
    pole.position.set(cx, MOSQUE.roofY + 1.0 + 5.2 + 0.7, cz);
    g.add(pole);
    const fin = new T.Mesh(crescentGeometry(T), goldMat);
    fin.position.set(cx, MOSQUE.roofY + 1.0 + 5.2 + 1.6, cz);
    fin.scale.setScalar(1.1);
    g.add(fin);
    // 2 roof minarets (same spacing as the Mint GLB's pair, +/-6.3 m).
    for (const s of [-1, 1]) {
      const mg = makeMinaret(cx + s * 6.3, cz, MOSQUE.roofY, 11);
      group.remove(mg);
      g.add(mg);
    }
    tris += geoTris(drum.geometry) + geoTris(dome.geometry)
      + geoTris(pole.geometry) + geoTris(fin.geometry);
    return g;
  }
  const cached = (ctx.cachedGLBs && ctx.cachedGLBs[GLB_FILE])
    || (typeof getCachedFurnitureGLB === 'function' ? getCachedFurnitureGLB(GLB_FILE) : null);
  if (cached) {
    placeGLBDome(cached);
  } else {
    procDomeGroup = buildProceduralDome();
    // Background swap: if the GLB loads later (browser preload racing
    // the world build), replace the procedural dome with the real one.
    try {
      loadFurnitureGLB(GLB_FILE).then((scene) => {
        if (!scene || domeSource === 'glb') return;
        if (procDomeGroup) { group.remove(procDomeGroup); procDomeGroup = null; }
        placeGLBDome(scene);
      }).catch(() => { /* procedural dome stays — never breaks the build */ });
    } catch (e) { /* procedural dome stays */ }
  }

  /* ---------- Courtyard: slab, ablution fountain, trees, lamps, sign ---------- */
  addBox(ctx.mats.sidewalkMat, cx, 0.06, -42.5, 30, 0.12, 13); // courtyard slab
  // Ablution fountain (octagonal basin + water + centre spout).
  const basin = part(group, new T.CylinderGeometry(2.2, 2.4, 0.9, 8), stoneMat, cx, 0.45, -42);
  basin.receiveShadow = true;
  const fwater = part(group, new T.CircleGeometry(1.95, 20), waterMat, cx, 0.78, -42, 0, -Math.PI / 2);
  fwater.receiveShadow = false;
  part(group, new T.CylinderGeometry(0.22, 0.3, 1.1, 8), stoneMat, cx, 1.0, -42);
  part(group, new T.SphereGeometry(0.3, 10, 8), goldMat, cx, 1.65, -42);
  addCol(cx - 2.2, cx + 2.2, -44.2, -39.8);
  // Cypress trees (cone + trunk) at the courtyard corners — ROUND 15
  // (W6): 4 now (was 2), one at each corner of the courtyard.
  for (const [tx, tz] of [[52, -38.5], [78, -38.5], [52, -47.5], [78, -47.5]]) {
    part(group, new T.CylinderGeometry(0.14, 0.18, 0.9, 6), woodMat, tx, 0.45, tz);
    part(group, new T.ConeGeometry(0.9, 3.2, 8), darkGreenMat, tx, 2.4, tz);
    addCol(tx - 0.4, tx + 0.4, tz - 0.4, tz + 0.4);
  }
  // Courtyard lamps (pole + warm glow head, no PointLight).
  for (const lx of [56, 74]) {
    part(group, new T.CylinderGeometry(0.09, 0.12, 3.0, 6), stoneMat, lx, 1.5, -38);
    part(group, new T.SphereGeometry(0.22, 10, 8), lampGlowMat, lx, 3.15, -38);
    addCol(lx - 0.15, lx + 0.15, -38.15, -37.85);
  }
  // ROUND 15 (W6): GRAND ENTRANCE GATE across the courtyard mouth
  // (z=-36.8) — two stone pillars + a pointed-arch top + gold crescent,
  // the way into the mosque from the new south road. The opening
  // x 62.1..67.9 stays walkable (NO collider across it — the gate is a
  // welcome, not a wall); only the pillars collide. The name sign now
  // hangs on the gate (its R14 wooden posts are gone).
  const banners = [];
  addBox(stoneMat, 61.5, 2.25, -36.8, 1.2, 4.5, 1.2);
  addCol(60.9, 62.1, -37.4, -36.2);
  addBox(stoneMat, 68.5, 2.25, -36.8, 1.2, 4.5, 1.2);
  addCol(67.9, 69.1, -37.4, -36.2);
  addBox(goldMat, 61.5, 4.6, -36.8, 1.4, 0.25, 1.4);
  addBox(goldMat, 68.5, 4.6, -36.8, 1.4, 0.25, 1.4);
  const gateArch = part(group,
    new T.ExtrudeGeometry(pointedArchShape(T, 8.4, 3.0), { depth: 0.3, bevelEnabled: false }),
    whiteMat, cx, 4.5, -36.95);
  gateArch.castShadow = true;
  const gateCrescent = part(group, crescentGeometry(T), goldMat, cx, 8.2, -36.8);
  gateCrescent.scale.setScalar(1.2);
  // Green banners hanging from the gate pillars (they sway gently).
  for (const bx of [62.3, 67.7]) {
    const ban = part(group, new T.BoxGeometry(0.7, 1.8, 0.06), bannerMat, bx, 3.4, -36.5);
    banners.push(ban);
  }
  sign('JAMIA MASJID GRAND CITY', '#ffd27a', 65, 2.9, -36.8, 0, 5, 'جامع مسجد گرینڈ سٹی');
  // (No wall sign above the arch — it would overlap the arch frame +
  // gold crescent. The courtyard sign + the map POI carry the name.)

  // ROUND 15 (W6): WUDU (ablution) taps — a stone bench with a water
  // trough + 6 brass taps along the west side of the courtyard, beside
  // the fountain. (The fountain stays the centrepiece.)
  addBox(stoneMat, 51.3, 0.45, -44.5, 1.2, 0.9, 5.0);
  addBox(waterMat, 51.3, 0.92, -44.5, 0.9, 0.06, 4.6);
  for (let i = 0; i < 6; i++) {
    part(group, new T.CylinderGeometry(0.06, 0.08, 0.3, 6), brassMat, 51.9, 1.05, -46.5 + i * 0.8);
  }
  addCol(50.7, 51.9, -47, -42);
  // ROUND 15 (W6): flower beds flanking the path from the gate to the
  // door — green beds with red + yellow flowers.
  for (const fx of [58, 72]) {
    addBox(leafMat, fx, 0.22, -42, 3.0, 0.45, 1.2);
    for (let i = 0; i < 6; i++) {
      part(group, new T.SphereGeometry(0.14, 8, 6),
        i % 2 === 0 ? flowerRedMat : flowerYellowMat,
        fx - 1.2 + i * 0.48, 0.55, -42 + (i % 2 === 0 ? -0.3 : 0.3));
    }
    addCol(fx - 1.5, fx + 1.5, -42.6, -41.4);
  }

  /* ---------- ROUND 15 (W6): ring roads around the mosque ---------- */
  // Surfaces are flat asphalt boxes (top y 0.03 — just above the avenue
  // planes at 0.02, so no z-fight at the junctions); sidewalks are
  // 0.12-high pavement boxes (same height as the courtyard slab, and
  // trimmed so no two sidewalk tops ever overlap). Markings sit at
  // y 0.035. NO road colliders — roads are driven/walked on, like the
  // avenues; only the road lamps collide.
  const sidewalkMat = ctx.mats.sidewalkMat;
  for (const r of MOSQUE_ROADS) {
    addBox(asphaltMat, r.cx, 0.015, r.cz, r.w, 0.03, r.d);
  }
  // Sidewalks: S road both sides, N road both sides, W/E inner (split
  // around the courtyard slab) + outer, N spur both sides. The S spur
  // fills the 5 m shop gap exactly — no sidewalks there.
  addBox(sidewalkMat, 65, 0.06, -34.75, 22, 0.12, 2.5); // S road, mosque side (trimmed x 54..76)
  addBox(sidewalkMat, 65, 0.06, -25.25, 45, 0.12, 2.5); // S road, south side
  addBox(sidewalkMat, 65, 0.06, -73.25, 22, 0.12, 2.5); // N road, hall side (trimmed x 54..76)
  addBox(sidewalkMat, 65, 0.06, -82.75, 45, 0.12, 2.5); // N road, north side
  addBox(sidewalkMat, 51.75, 0.06, -63.5, 4.5, 0.12, 29); // W road, mosque side (z -78..-49)
  addBox(sidewalkMat, 51.75, 0.06, -33, 4.5, 0.12, 6); // W road, mosque side (z -36..-30)
  addBox(sidewalkMat, 41.25, 0.06, -54, 2.5, 0.12, 48); // W road, west side
  addBox(sidewalkMat, 78.25, 0.06, -63.5, 4.5, 0.12, 29); // E road, mosque side (z -78..-49)
  addBox(sidewalkMat, 78.25, 0.06, -33, 4.5, 0.12, 6); // E road, mosque side (z -36..-30)
  addBox(sidewalkMat, 88.75, 0.06, -54, 2.5, 0.12, 48); // E road, east side
  addBox(sidewalkMat, 60.25, 0.06, -92, 2.5, 0.12, 16); // N spur, west side (z -100..-84)
  addBox(sidewalkMat, 69.75, 0.06, -92, 2.5, 0.12, 16); // N spur, east side (z -100..-84)
  // Dashed centre lines (breaks at the junctions; the spur dashes stop
  // short of the zebra crossings so no two white boxes share a face).
  dashedCentre(-30, false, 45, 85, [68]); // S road (EW), break at the S spur
  dashedCentre(-78, false, 45, 85, [65]); // N road (EW), break at the N spur
  dashedCentre(46, true, -74, -34); // W road (NS)
  dashedCentre(84, true, -74, -34); // E road (NS)
  dashedCentre(68, true, -24, -8); // S spur (NS)
  dashedCentre(65, true, -93, -82); // N spur (NS)
  // Zebra crossings where the spurs meet the avenues.
  zebra(68, -5, true); // S spur -> EW avenue
  zebra(65, -97, true); // N spur -> northern ring road
  // Road lamps on the outer sidewalks (pole + warm glow, no PointLight).
  const roadLamps = [];
  for (const [lx, lz] of [[41.2, -54], [88.8, -54], [52, -25.25], [78, -82.75]]) {
    part(group, new T.CylinderGeometry(0.09, 0.12, 3.2, 6), stoneMat, lx, 1.6, lz);
    part(group, new T.SphereGeometry(0.22, 10, 8), lampGlowMat, lx, 3.35, lz);
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    roadLamps.push({ x: lx, z: lz });
  }

  /* ---------- Interior: carpet rows, mihrab, minbar, lamps, shoe rack ---------- */
  const carpetRows = [-67, -64.8, -62.6, -60.4, -58.2];
  for (const rz of carpetRows) {
    addBox(carpetMat, cx, 0.14, rz, 16, 0.06, 1.7);
    addBox(goldMat, cx, 0.17, rz + 0.8, 16, 0.02, 0.12); // gold front edge
  }
  // Mihrab — arched niche on the north wall (teal frame + dark inner
  // arch + gold crescent), with the imam's rug in front of it.
  const mihrabFrame = part(group,
    new T.ExtrudeGeometry(pointedArchShape(T, 3.2, 4.4), { depth: 0.3, bevelEnabled: false }),
    trimMat, cx, 0.1, -70.75);
  mihrabFrame.castShadow = false;
  const mihrabInner = part(group, new T.ShapeGeometry(pointedArchShape(T, 2.4, 3.6)), new T.MeshStandardMaterial({ color: 0x123f33, roughness: 0.9 }), cx, 0.15, -70.42); // R14 W16 FIX: pointedArchShape returns a Shape, not a geometry — raw Shape as Mesh geometry crashed the world build (Mesh.updateMorphTargets: Object.keys of undefined morphAttributes); ShapeGeometry is the flat panel this needs, same as crescentGeometry above
  mihrabInner.castShadow = false;
  const mihrabCrescent = part(group, crescentGeometry(T), goldMat, cx, 4.9, -70.4);
  mihrabCrescent.scale.setScalar(0.7);
  addBox(carpetMat, cx, 0.14, -68.6, 2.2, 0.06, 1.4); // imam's rug
  addBox(goldMat, cx, 0.17, -67.95, 2.2, 0.02, 0.12);
  addCol(63.3, 66.7, -70.85, -70.25); // mihrab plinth — do not walk into the niche
  // Minbar (stepped pulpit) right of the mihrab.
  // ROUND 15 (W7b — P4): the 4-sided gold cone read as a floating gold
  // pyramid — replaced by a small gold dome/canopy + finial + crescent.
  addBox(woodMat, 70.5, 0.25, -68.6, 1.4, 0.5, 1.2);
  addBox(woodMat, 70.5, 0.65, -68.8, 1.2, 0.4, 1.0);
  addBox(woodMat, 70.5, 1.0, -69.0, 1.0, 0.35, 0.9);
  addBox(goldMat, 70.5, 1.35, -69.0, 1.0, 0.1, 0.9);
  part(group, new T.SphereGeometry(0.7, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), goldMat, 70.5, 1.4, -69.0);
  part(group, new T.SphereGeometry(0.12, 8, 8), goldMat, 70.5, 2.2, -69.0);
  const minbarFin = part(group, crescentGeometry(T), goldMat, 70.5, 2.45, -69.0);
  minbarFin.scale.setScalar(0.35);
  addCol(69.8, 71.2, -69.2, -67.9);
  // ROUND 15 FOLLOW-UP (W15 — full prayer system): the MUEZZIN's MIC.
  // The muezzin gives the azan from INSIDE the mosque (owner order
  // 5 Dec 2026 — NOT from the minaret; the sound only comes from the
  // minaret speakers, see makeMinaret). The mic stands in front of
  // (south of) the minbar at (69.3,-68.3): clear of the minbar
  // collider (69.8-71.2, -69.2..-67.9) and 1.5 m from the row-1 figure
  // at (70,-67), beside the imam. NO collider for it (the 30-collider
  // harness count is binding — the stand is 7 cm wide and the hall is
  // walkable around it). The mic head tilts toward the congregation.
  // (A muezzin figure at the mic is allowed but not required — the mic
  // itself is the ordered object; no figure is added, keeping the
  // figure count + perf tight.)
  const micDarkMat = new T.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.4 });
  part(group, new T.CylinderGeometry(0.16, 0.18, 0.03, 10), micDarkMat, 69.3, 0.015, -68.3);
  part(group, new T.CylinderGeometry(0.035, 0.035, 1.35, 8), micDarkMat, 69.3, 0.69, -68.3);
  const micHead = part(group, new T.SphereGeometry(0.06, 10, 8), micDarkMat, 69.3, 1.42, -68.26);
  micHead.scale.set(1, 1.4, 1);
  micHead.rotation.x = 0.5;
  part(group, new T.TorusGeometry(0.055, 0.012, 6, 12), goldMat, 69.3, 1.38, -68.27, 0, 0.5);
  const MIC_POSITION = { x: 69.3, z: -68.3 };
  // Shoe rack by the door (inside, west side).
  addBox(woodMat, 56, 0.35, -51.5, 1.6, 0.7, 0.8);
  addBox(woodMat, 56, 0.75, -51.5, 1.6, 0.08, 0.8);
  addCol(55.2, 56.8, -51.9, -51.1);

  // Hanging brass lamps (swaying groups — separate meshes, animated).
  const lamps = [];
  for (const [lx, lz, ph] of [[59, -64, 0], [71, -64, 1.7], [59, -57, 3.1], [71, -57, 4.4]]) {
    const g = new T.Group();
    g.position.set(lx, h, lz);
    const rod = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.6, 6), brassMat);
    rod.position.y = -0.8;
    g.add(rod);
    const shade = new T.Mesh(new T.ConeGeometry(0.32, 0.3, 10, 1, true), brassMat);
    shade.position.y = -1.7;
    shade.castShadow = true;
    g.add(shade);
    const glow = new T.Mesh(new T.SphereGeometry(0.2, 10, 8), lampGlowMat);
    glow.position.y = -1.85;
    g.add(glow);
    const fin = new T.Mesh(new T.SphereGeometry(0.06, 6, 6), goldMat);
    fin.position.y = -2.1;
    g.add(fin);
    group.add(g);
    tris += geoTris(rod.geometry) + geoTris(shade.geometry) + geoTris(glow.geometry) + geoTris(fin.geometry);
    lamps.push({ group: g, phase: ph });
  }

  // ROUND 15 (W6): central CHANDELIER — a brass ring with 9 warm glows
  // hanging from the roof centre, swaying gently with the lamps.
  let chandelier = null;
  {
    const g = new T.Group();
    g.position.set(cx, h, -60);
    const chain = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.0, 6), brassMat);
    chain.position.y = -0.5;
    g.add(chain);
    const ring = new T.Mesh(new T.TorusGeometry(1.1, 0.07, 8, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.1;
    ring.castShadow = true;
    g.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const glow = new T.Mesh(new T.SphereGeometry(0.16, 10, 8), lampGlowMat);
      glow.position.set(Math.cos(a) * 1.1, -1.1, Math.sin(a) * 1.1);
      g.add(glow);
    }
    const centreGlow = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), lampGlowMat);
    centreGlow.position.y = -1.35;
    g.add(centreGlow);
    group.add(g);
    tris += geoTris(chain.geometry) + geoTris(ring.geometry) + 9 * geoTris(centreGlow.geometry);
    chandelier = g;
  }
  // ROUND 15 (W6): gold dome medallion on the hall ceiling, under the
  // main dome — the inside of the crown.
  const medallion = part(group, new T.TorusGeometry(2.0, 0.12, 8, 24), goldMat, cx, h - 0.15, -60, 0, Math.PI / 2);
  medallion.castShadow = false;
  // ROUND 15 (W6): 2 rehal (Quran stands) by the mihrab + 2 gold-framed
  // teal calligraphy plaques on the east/west walls (geometric panels —
  // no script text, so no font risk).
  for (const rx of [62, 68]) {
    // Crossed planks (an X from the side) + a green book on top.
    part(group, new T.BoxGeometry(0.9, 0.06, 0.8), woodMat, rx, 0.4, -68.8, 0, 0.6, 0);
    part(group, new T.BoxGeometry(0.9, 0.06, 0.8), woodMat, rx, 0.4, -68.8, 0, -0.6, 0);
    part(group, new T.BoxGeometry(0.7, 0.12, 0.5), new T.MeshStandardMaterial({ color: 0x1e5c3a, roughness: 0.7 }), rx, 0.78, -68.8);
    addCol(rx - 0.4, rx + 0.4, -69.1, -68.5);
  }
  addBox(goldMat, 75.75, 3.5, -60, 0.1, 3.2, 2.2);
  addBox(trimMat, 75.68, 3.5, -60, 0.08, 2.8, 1.8);
  addBox(goldMat, 54.25, 3.5, -60, 0.1, 3.2, 2.2);
  addBox(trimMat, 54.32, 3.5, -60, 0.08, 2.8, 1.8);

  /* ---------- Praying NPCs (skinned humans when possible, cap + tasbih) ----------
  // R15F W2 — the 7 mosque figures are REAL SKINNED HUMANS now (they were
  // procedural BY DESIGN before: makePrayingFigure built capsule figures
  // with no skinned path, which is what crowd-pray.png showed). Men use
  // the male rigs (arslan/danish alternate, same-sex fallback); the
  // prayer bow + folded hands + walk are pose code on the rig
  // (applySkinnedProceduralPose — NO clip player, so the shared 6 s
  // prayer cycle and the walker legT logic below are untouched). The
  // white cap rides the Head bone, the tasbih the right hand. When no
  // NPC GLB has loaded yet the figure builds procedural and upgrades
  // later via upgradeMosqueFigures() (called from tryUpgradeNPCs). */
  const skinMat = new T.MeshStandardMaterial({ color: 0xc98d64, roughness: 0.8 });
  const capWhiteMat = new T.MeshStandardMaterial({ color: 0xf8f6ef, roughness: 0.9 });
  const beadMat = new T.MeshStandardMaterial({ color: 0x4a2e12, roughness: 0.5 });
  const kurtaMats = [
    new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.9 }),
    new T.MeshStandardMaterial({ color: 0xe8eef5, roughness: 0.9 }),
    new T.MeshStandardMaterial({ color: 0xe6f2e8, roughness: 0.9 }),
  ];
  const shalwarMat = new T.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.95 });
  // ROUND 15 FOLLOW-UP (W15): the imam's green kurta (procedural
  // fallback path — the skinned path uses dressImamFigure instead).
  const imamKurtaMat = new T.MeshStandardMaterial({ color: 0x1e5c3a, roughness: 0.9 });
  // R15F W2 — skinned mosque figures (see the section note above).
  // Men alternate arslan/danish; a missing rig falls back to the
  // same-sex rig that did arrive (mirror of city-people.js).
  let mosqueRigCounter = 0;
  function resolveMosqueRig(chars) {
    const c = chars || {};
    const rigName = (mosqueRigCounter++ % 2 === 0) ? 'arslan' : 'danish';
    const gltf = c[rigName + 'Npc'] || c.arslanNpc || c.saraNpc;
    if (!gltf) return null;
    const actual = (gltf === c.saraNpc) ? 'sara' : (gltf === c.danishNpc) ? 'danish' : 'arslan';
    return { gltf, rigName: actual };
  }
  // R15F W7 (P1-real): bone-space accessories must be fitted from the
  // bone's REAL world scale. Mixamo bones carry a ~0.01 world scale
  // (rig authored in cm): a mesh parented to a bone with metre-sized
  // numbers renders ~1-2 mm — the cap (1.7 mm arslan, 3.6 mm danish)
  // and the tasbih (<1 mm) were INVISIBLE in the live game, not
  // merely buried (measured r15f-w7-bone-scale.mjs: Head world scale
  // 0.00528 arslan / 0.01135 danish; hair sits 0.235-0.26 m above the
  // Head bone). fitFigureAccessories runs once per figure, on the
  // first update() (the group is in the scene by then, so matrixWorld
  // is real). The cap stays parented to the Head bone, so it follows
  // the bow. Procedural figures are metre-space already and skip this.
  // R15F W7c: the W7 fit sized the cap to 0.15 m radius with
  // setScalar — TWO defects (measured r15f-w7c-measure.mjs, run-7
  // p1/p3a): (a) setScalar KILLED createPrayerCap's 0.62 flatten, so
  // the cap rendered as a 0.30 m wide x 0.15 m tall HALF-SPHERE — a
  // big white ball, not a topi; (b) 0.15 m radius is ~55% wider than
  // the ~0.095 m head radius, so it overhung the head all round.
  // The fit now restores the flatten and sizes a real topi (radius
  // 0.105 m, centre 0.22 m above the Head bone — the shallow dome then
  // pokes 0.03-0.045 m above the hair: arslan hair top 0.24 m,
  // danish 0.256 m above the Head bone). Arslan's Head rest pitches
  // 16.5 deg forward (danish 0 deg) and the bow adds 45.8 deg, so an
  // arslan cap tilts 62 deg at full bow — that is the head's own pitch
  // (hair + cap rotate together), NOT a misplacement; the size/shape
  // fix is what makes both rigs read the same.
  function fitFigureAccessories(n) {
    if (!n || !n.skinned || n._accFitted) return;
    try {
      n.group.updateMatrixWorld(true);
      const s = new T.Vector3();
      if (n.cap && n.headPivot) fitPrayerCapToHead(T, n.cap, n.headPivot);
      if (n.tasbih) {
        const hand = n.rig ? (n.rig.RightHand || n.rig.RightForeArm) : null;
        if (hand) {
          hand.updateWorldMatrix(true, false);
          const ns = s.setFromMatrixScale(hand.matrixWorld).y;
          if (ns > 0) {
            n.tasbih.scale.setScalar(1 / ns); // torus native r 0.055 -> 0.055 m loop
            n.tasbih.position.set(0, 0, 0);
          }
        }
      }
      n._accFitted = true;
    } catch (e) { /* fit is cosmetic — never break the frame */ }
  }
  // R15F W7 (P2 — mosque dress): the men who pray here wear white /
  // cream shalwar kameez, NOT the street palette varyNPCAppearance
  // rolls (hoodies / tracksuits / coloured shirts — what W2's live
  // c5/c6 showed). Called AFTER varyNPCAppearance so the white wins;
  // skin + hair tints from varyNPCAppearance are kept. arslan:
  // Topmat (kurta) + Bottommat (shalwar) white, dark shoes. danish:
  // Ch08_body1 is ONE material for hoodie + pants + sneakers, so the
  // whole outfit goes white (reads as a white shalwar kameez at
  // prayer distance — the best the existing rigs allow).
  // R15F W7c: the tint ALONE cannot whiten the outfit — material.color
  // MULTIPLIES the texture map, and arslan's Topmat map is a DARK GREY
  // t-shirt (measured from the GLB bytes: mean lum 0.20; Bottommat
  // 0.35), so 0xf5f2ea x map still renders dark grey — the W7 harness
  // P2 check (color == #f5f2ea) passed while the live figures wore dark
  // shirts (W4d run-7 p3a/p3b). The fix drops the clothes maps on the
  // per-instance CLONES (crowd NPCs keep their maps — their variety
  // depends on them), so the cream colour renders truly. Shoes keep
  // their map (dark shoes are right for the look; danish's sneakers go
  // cream with the rest of Ch08_body1, which reads as traditional
  // footwear with white shalwar kameez).
  function dressMosqueFigure(inst) {
    if (!inst || !inst.materials) return;
    try {
      tintMaterials(inst.materials, ['Topmat', 'Bottommat'], 0xf5f2ea);
      tintMaterials(inst.materials, ['Ch08_body1'], 0xf5f2ea);
      tintMaterials(inst.materials, ['Shoesmat'], 0x2a2a2a);
      for (const name of ['Topmat', 'Bottommat', 'Ch08_body1']) {
        const list = inst.materials.get(name);
        if (!list) continue;
        for (const m of list) {
          if (m) { m.map = null; m.needsUpdate = true; }
        }
      }
    } catch (e) { /* dress is cosmetic — never break the figure */ }
  }
  // ROUND 15 FOLLOW-UP (W15 — full prayer system): the IMAM's dress.
  // He wears the same white cap + tasbih as the rows, but his robe is
  // DISTINCT at a glance — deep green (#1e5c3a, the rehal-book green
  // already in the palette) instead of the rows' white/cream. Called
  // AFTER dressMosqueFigure (which already nulled the clothes maps,
  // so this green renders truly, not multiplied over a dark map).
  function dressImamFigure(inst) {
    if (!inst || !inst.materials) return;
    try {
      tintMaterials(inst.materials, ['Topmat', 'Bottommat'], 0x1e5c3a);
      tintMaterials(inst.materials, ['Ch08_body1'], 0x1e5c3a);
    } catch (e) { /* dress is cosmetic — never break the figure */ }
  }
  // Build one figure directly on a skinned rig (cap on the Head bone,
  // tasbih in the right hand). Returns null when no NPC GLB has loaded
  // yet — the caller then builds the procedural figure instead.
  // opts.imam: the imam figure — green robe (dressImamFigure), so he
  // reads as the imam at a glance.
  function makeSkinnedFigure(opts = {}) {
    const resolved = resolveMosqueRig(ctx.characters);
    if (!resolved) return null;
    let inst = null;
    try {
      inst = cloneCharacter(resolved.gltf, resolved.rigName, { npc: true, scaleJitter: 0.97 + Math.random() * 0.06 });
    } catch (e) { inst = null; }
    if (!inst) return null;
    varyNPCAppearance(inst, Math.random);
    dressMosqueFigure(inst);
    if (opts.imam) dressImamFigure(inst);
    if (ctx.makeBlobShadow) inst.group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9));
    const cap = createPrayerCap(T);
    // R15F W7 (P1-real): placeholder until fitFigureAccessories runs
    // on the first update() — metre-sized numbers on a bone render
    // ~1-2 mm (see fitFigureAccessories), so no fixed number here is
    // right for both rigs; the fit measures the bone's real scale.
    if (inst.bones.Head) inst.bones.Head.add(cap);
    const tasbih = createTasbih(T);
    const hand = inst.bones.RightHand || inst.bones.RightForeArm;
    if (hand) { tasbih.position.set(0, 0, 0); hand.add(tasbih); }
    return {
      group: inst.group,
      torsoPivot: inst.bones.Spine, headPivot: inst.bones.Head,
      armL: inst.bones.LeftArm, armR: inst.bones.RightArm,
      legL: inst.bones.LeftUpLeg, legR: inst.bones.RightUpLeg,
      legLShin: inst.bones.LeftLeg, legRShin: inst.bones.RightLeg,
      armLFore: inst.bones.LeftForeArm, armRFore: inst.bones.RightForeArm,
      cap, tasbih, skinned: true, rig: inst.rig, _restPose: inst.restPose,
      rigName: resolved.rigName, _accFitted: false,
    };
  }
  // Dispose a procedural figure group being replaced by its skinned
  // rig. Geometries are per-figure; the skin/kurta/shalwar materials
  // are SHARED across figures and are never disposed. The cap +
  // tasbih are moved to the new rig first, never disposed here; the
  // blob shadow's basic material is per-mesh and goes with the group.
  function disposeProceduralFigureGroup(group) {
    if (!group) return;
    try {
      group.traverse((o) => {
        if (!o.isMesh) return;
        try { if (o.geometry) o.geometry.dispose(); } catch (e) {}
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && m.isMeshBasicMaterial) { try { m.dispose(); } catch (e) {} }
        }
      });
    } catch (e) { /* best-effort — never break the upgrade */ }
  }
  // Swap one figure record (praying or walking) onto its skinned rig,
  // keeping its exact spot + facing. Same shape as
  // upgradeNPCToSkinned in city-people.js, minus the clip attach —
  // mosque figures are pose-driven (update() below), not clip-driven.
  function upgradeFigureToSkinned(rec, characters) {
    if (!rec || rec.skinned) return false;
    const resolved = resolveMosqueRig(characters);
    if (!resolved) return false;
    let inst = null;
    try {
      inst = cloneCharacter(resolved.gltf, resolved.rigName, { npc: true, scaleJitter: 0.97 + Math.random() * 0.06 });
    } catch (e) { inst = null; }
    if (!inst) return false;
    const oldGroup = rec.group;
    const parent = oldGroup ? oldGroup.parent : null;
    try {
      inst.group.position.copy(oldGroup.position);
      // R15F W15 FIX: rotation.copy ALONE — the euler/quaternion pair
      // is kept in sync by three.js, so copying the rotation already
      // sets the quaternion. The old second line (quaternion.copy)
      // re-derived the euler FROM the quaternion, and a 180-degree Y
      // turn comes back as euler (PI, 0, PI) — the figure still faced
      // north, but group.rotation.y read ~0 instead of PI, so every
      // rotation.y check on an upgraded figure went blind (caught by
      // the W15 imam check on the upgrade path).
      inst.group.rotation.copy(oldGroup.rotation);
      if (ctx.makeBlobShadow) inst.group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9));
      varyNPCAppearance(inst, Math.random);
      dressMosqueFigure(inst);
      // ROUND 15 FOLLOW-UP (W15): an upgraded imam keeps his green
      // robe — the procedural imam's green kurta would otherwise come
      // back white from dressMosqueFigure alone.
      if (rec.isImam) dressImamFigure(inst);
      if (rec.cap) {
        if (rec.cap.parent) rec.cap.parent.remove(rec.cap);
        // R15F W7 (P1-real): re-seated on the Head bone; the size is
        // fitted by fitFigureAccessories on the next update() (the
        // procedural cap's 0.3 scale is metre-space and wrong here).
        if (inst.bones.Head) inst.bones.Head.add(rec.cap);
      }
      if (rec.tasbih) {
        if (rec.tasbih.parent) rec.tasbih.parent.remove(rec.tasbih);
        const hand = inst.bones.RightHand || inst.bones.RightForeArm;
        if (hand) { rec.tasbih.position.set(0, 0, 0); hand.add(rec.tasbih); }
      }
      if (parent) { parent.remove(oldGroup); parent.add(inst.group); }
      disposeProceduralFigureGroup(oldGroup);
      rec.group = inst.group;
      rec.torsoPivot = inst.bones.Spine; rec.headPivot = inst.bones.Head;
      rec.armL = inst.bones.LeftArm; rec.armR = inst.bones.RightArm;
      rec.legL = inst.bones.LeftUpLeg; rec.legR = inst.bones.RightUpLeg;
      rec.legLShin = inst.bones.LeftLeg; rec.legRShin = inst.bones.RightLeg;
      rec.armLFore = inst.bones.LeftForeArm; rec.armRFore = inst.bones.RightForeArm;
      rec.rig = inst.rig; rec._restPose = inst.restPose;
      rec.rigName = resolved.rigName; rec.skinned = true;
      rec._accFitted = false; // fitFigureAccessories re-fits on the new rig
      return true;
    } catch (e) { return false; }
  }
  // R15F W2 — upgrade the mosque figures to skinned rigs as the NPC
  // GLBs arrive (same call shape as world.upgradeNPCs; tryUpgradeNPCs
  // calls this next to it in index.html). Returns how many figures
  // were upgraded by this call; a no-op once all 8 are skinned.
  // ROUND 15 FOLLOW-UP (W15): the imam upgrades with them.
  function upgradeMosqueFigures(characters) {
    let upgraded = 0;
    for (const n of prayingNPCs) {
      try { if (upgradeFigureToSkinned(n, characters)) upgraded++; } catch (e) {}
    }
    try { if (upgradeFigureToSkinned(imamNPC, characters)) upgraded++; } catch (e) {}
    for (const n of walkingNPCs) {
      try { if (upgradeFigureToSkinned(n, characters)) upgraded++; } catch (e) {}
    }
    return upgraded;
  }
  // R15F W2 — pose one mosque figure from a spec. Skinned: rest-relative
  // bone pose (direct bone.rotation would destroy the bind pose).
  // Procedural: the same spec keys drive the figure's pivots (shin /
  // forearm keys are ignored — the procedural figure has no such pivots,
  // exactly as the old update code guarded them).
  function poseFigure(n, spec) {
    if (n.skinned) {
      applySkinnedProceduralPose(n.rig, n._restPose, spec);
      return;
    }
    if (spec.spineX !== undefined) n.torsoPivot.rotation.x = spec.spineX;
    if (spec.headX !== undefined) n.headPivot.rotation.x = spec.headX;
    if (spec.legL !== undefined) n.legL.rotation.x = spec.legL;
    if (spec.legR !== undefined) n.legR.rotation.x = spec.legR;
    if (spec.armL !== undefined) n.armL.rotation.x = spec.armL;
    if (spec.armR !== undefined) n.armR.rotation.x = spec.armR;
    if (spec.armLZ !== undefined) n.armL.rotation.z = spec.armLZ;
    if (spec.armRZ !== undefined) n.armR.rotation.z = spec.armRZ;
  }
  function makePrayingFigure(kurtaIdx, isImam = false) {
    const skinned = makeSkinnedFigure(isImam ? { imam: true } : {});
    if (skinned) return skinned;
    const g = new T.Group();
    // ROUND 15 FOLLOW-UP (W15): the procedural imam wears the green
    // kurta, the rows wear the white/cream kurtaMats.
    const kurtaMat = isImam ? imamKurtaMat : kurtaMats[kurtaIdx % kurtaMats.length];
    // Lower body (static): two shalwar legs.
    const legGeo = new T.CapsuleGeometry(0.075, 0.6, 3, 8);
    const legL = new T.Mesh(legGeo, shalwarMat);
    legL.position.set(-0.11, 0.38, 0);
    legL.castShadow = true;
    g.add(legL);
    const legR = new T.Mesh(legGeo, shalwarMat);
    legR.position.set(0.11, 0.38, 0);
    legR.castShadow = true;
    g.add(legR);
    // Torso pivot at the waist (y 0.95) — the bow pitches this.
    const torsoPivot = new T.Group();
    torsoPivot.position.y = 0.95;
    g.add(torsoPivot);
    // Long kurta (shoulders y 1.42 down to knees y 0.72).
    const kurta = new T.Mesh(new T.CylinderGeometry(0.17, 0.26, 0.72, 10), kurtaMat);
    kurta.position.y = 0.13;
    kurta.castShadow = true;
    torsoPivot.add(kurta);
    // Arms: shoulder pivots at (+/-0.24, 1.38) — children of the torso
    // pivot so they follow the bow. Capsule hangs down from the pivot.
    const armGeo = new T.CapsuleGeometry(0.055, 0.46, 3, 8);
    function arm(side) {
      const pivot = new T.Group();
      pivot.position.set(0.24 * side, 0.43, 0);
      const m = new T.Mesh(armGeo, kurtaMat);
      m.position.y = -0.28;
      m.castShadow = true;
      pivot.add(m);
      torsoPivot.add(pivot);
      return pivot;
    }
    const armL = arm(-1);
    const armR = arm(1);
    // Head pivot + head + white prayer cap (topi).
    const headPivot = new T.Group();
    headPivot.position.y = 0.55;
    torsoPivot.add(headPivot);
    const head = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), skinMat);
    head.position.y = 0.05;
    head.castShadow = true;
    headPivot.add(head);
    const cap = createPrayerCap(T);
    cap.scale.set(0.3, 0.3, 0.3);
    cap.position.y = 0.13;
    headPivot.add(cap);
    // Tasbih (prayer beads) in the right hand.
    const tasbih = createTasbih(T);
    tasbih.position.set(0, -0.56, 0.02);
    armR.add(tasbih);
    // Blob shadow grounds the figure.
    if (ctx.makeBlobShadow) {
      const blob = ctx.makeBlobShadow(0.45, 0.45, 0.9);
      blob.position.y = 0.02;
      g.add(blob);
    }
    // REMOVE-FIRST (R34): procedural figure stays HIDDEN until upgradeFigureToSkinned replaces the group with a real rig.
    g.visible = false;
    g.userData._procHidden = true;
    return { group: g, torsoPivot, headPivot, armL, armR, legL, legR, cap, tasbih, skinned: false };
  }
  // Hands folded (qiyam): arms forward + inward so the hands meet.
  function foldHands(fig) {
    fig.armL.rotation.set(-0.55, 0, 0.32);
    fig.armR.rotation.set(-0.55, 0, -0.32);
  }
  const prayingNPCs = [];
  const praySpots = [
    { x: 60, z: -67, kurta: 0 }, { x: 65, z: -67, kurta: 1 }, { x: 70, z: -67, kurta: 0 },
    { x: 62.5, z: -64.8, kurta: 2 }, { x: 67.5, z: -64.8, kurta: 0 },
  ];
  for (let i = 0; i < praySpots.length; i++) {
    const s = praySpots[i];
    const fig = makePrayingFigure(s.kurta);
    fig.group.position.set(s.x, 0, s.z);
    fig.group.rotation.y = Math.PI; // face the mihrab (north, -z)
    // R15F W2: skinned figures get the fold every frame in update()
    // (rest-relative pose); only procedural figures fold once here.
    if (!fig.skinned) foldHands(fig);
    group.add(fig.group);
    prayingNPCs.push({
      ...fig, mode: 'pray', phase: -0.5, x: s.x, z: s.z,
      hasCap: true, hasTasbih: true,
    });
  }
  // ROUND 15 FOLLOW-UP (W15 — full prayer system): the IMAM. He stands
  // at the FRONT on the musalla (the imam's rug at 65,-68.6, in front
  // of the mihrab, the minbar to his right) and LEADS the prayer — his
  // bow/prostration timing leads the rows (phase 0; the rows follow at
  // phase -0.5, so the congregation bows and prostrates together behind
  // him, where they used to stagger i*1.3). SIGN: r = elapsed + phase,
  // so a LARGER phase reaches each prayer position EARLIER — the imam
  // at 0 leads, the rows at -0.5 trail him by half a second. The first
  // version had the sign backwards (rows at +0.5 reached sujud 0.5 s
  // BEFORE the imam). Same skinned rigs, same
  // white cap + tasbih as the rows, but a DISTINCT deep-green robe, so
  // he reads as the imam at a glance. He is NOT in prayingNPCs (the
  // W6 harness counts 5 rows + 2 walkers, and that count stays) — he
  // is his own record, solid via mosque.npcs like the others, and
  // upgradeMosqueFigures upgrades him with them.
  const imamFig = makePrayingFigure(0, true);
  imamFig.group.position.set(65, 0, -68.6);
  imamFig.group.rotation.y = Math.PI; // face the mihrab (north, -z)
  if (!imamFig.skinned) foldHands(imamFig);
  group.add(imamFig.group);
  const imamNPC = {
    ...imamFig, mode: 'pray', phase: 0, isImam: true, x: 65, z: -68.6,
    hasCap: true, hasTasbih: true,
  };
  // Walkers: avenue -> mosque door and back (they walk TOWARD the
  // mosque; they pause at the door, turn, and walk back).
  const walkingNPCs = [];
  const walkDefs = [
    { from: { x: 65, z: -20 }, to: { x: 65, z: -46 }, start: 0 },
    { from: { x: 65, z: -20 }, to: { x: 65, z: -46 }, start: 0.5 },
  ];
  for (let i = 0; i < walkDefs.length; i++) {
    const wd = walkDefs[i];
    const fig = makePrayingFigure(i + 1);
    const t = wd.start;
    fig.group.position.set(
      wd.from.x + (wd.to.x - wd.from.x) * t,
      0,
      wd.from.z + (wd.to.z - wd.from.z) * t);
    fig.group.rotation.y = Math.PI; // walking north, toward the mosque
    // Right hand holds the tasbih; left arm swings while walking.
    // R15F W2: skinned figures get this every frame in update()
    // (rest-relative pose); only procedural figures set it once here.
    if (!fig.skinned) fig.armR.rotation.set(-0.5, 0, -0.15);
    group.add(fig.group);
    walkingNPCs.push({
      ...fig, mode: 'walk-to-mosque', phase: i * 2.1,
      from: wd.from, to: wd.to, legT: t, dir: 1, pauseT: 0,
      hasCap: true, hasTasbih: true,
    });
  }

  /* ---------- Update + player position ---------- */
  let animEnabled = true;
  let playerPos = null;
  function setPlayerPosition(x, z) { playerPos = { x, z }; }
  function setAnimationEnabled(on) { animEnabled = !!on; }
  function update(dt, elapsed = 0) {
    if (!animEnabled) return;
    const step = Math.min(dt || 0, 0.1);
    // Hanging lamps sway gently.
    for (const l of lamps) {
      l.group.rotation.z = 0.03 * Math.sin(elapsed * 0.7 + l.phase);
      l.group.rotation.x = 0.02 * Math.sin(elapsed * 0.55 + l.phase * 1.3);
    }
    // ROUND 15 (W6): the chandelier sways with the lamps, the gate
    // banners ripple in the breeze.
    if (chandelier) {
      chandelier.rotation.z = 0.02 * Math.sin(elapsed * 0.6 + 1.1);
      chandelier.rotation.x = 0.015 * Math.sin(elapsed * 0.5 + 2.4);
    }
    for (let i = 0; i < banners.length; i++) {
      banners[i].rotation.z = 0.05 * Math.sin(elapsed * 1.1 + i * 1.7);
    }
    // ROUND 15 FOLLOW-UP (W15 — full prayer system): the praying NPCs
    // (imam + rows) pray RAKAT BY RAKAT on the shared 9 s cycle —
    // standing, bow (ruku), standing, prostration (sujud) — with the
    // imam LEADING (phase 0) and the rows half a second behind him
    // (phase -0.5), so the congregation moves together. poseFigure maps
    // the fold + bow + sujud onto pivots or bones (R15F W2); the group
    // drops 0.28 m at full sujud so the knees reach the floor (the
    // feet sink under the opaque marble floor, invisible from above).
    // The W6 bow check (torso 0 -> 0.55 -> 0 over 12 s) still holds:
    // the 9 s cycle bows at 2.5-4 s of every rakat and stands otherwise.
    function posePrayingFigure(n, elapsed) {
      fitFigureAccessories(n); // R15F W7 (P1-real): one-time bone-scale fit
      const r = (((elapsed + n.phase) % RAKAT_DURATION) + RAKAT_DURATION) % RAKAT_DURATION;
      const bowK = rakatBowK(r);
      const sujK = rakatSujudK(r);
      poseFigure(n, {
        spineX: PRAYER_BOW_RAD * bowK + 0.95 * sujK,
        headX: 0.25 * bowK + 0.55 * sujK,
        armL: -0.55 - 0.75 * sujK, armR: -0.55 - 0.75 * sujK,
        armLZ: 0.32 * (1 - sujK), armRZ: -0.32 * (1 - sujK),
        armLFore: -0.15 - 0.25 * sujK, armRFore: -0.15 - 0.25 * sujK,
        legL: -1.15 * sujK, legR: -1.15 * sujK,
        legLShin: 1.5 * sujK, legRShin: 1.5 * sujK,
      });
      n.group.position.y = -0.28 * sujK;
    }
    for (const n of prayingNPCs) posePrayingFigure(n, elapsed);
    posePrayingFigure(imamNPC, elapsed); // the imam leads (phase 0)
    // Walkers: avenue <-> door, with a pause at each end + a pause
    // when the player is close (same 1.2 m rule as the street NPCs).
    for (const n of walkingNPCs) {
      fitFigureAccessories(n); // R15F W7 (P1-real): one-time bone-scale fit
      let paused = false;
      if (playerPos) {
        const d = Math.hypot(playerPos.x - n.group.position.x, playerPos.z - n.group.position.z);
        if (d < 1.2) paused = true;
      }
      if (n.pauseT > 0) {
        n.pauseT -= step;
        paused = true;
      }
      if (!paused) {
        const speed = 1.1; // m/s, unhurried walk to prayer
        const dist = Math.hypot(n.to.x - n.from.x, n.to.z - n.from.z);
        n.legT += (n.dir * speed * step) / dist;
        if (n.legT >= 1) {
          n.legT = 1; n.dir = -1; n.pauseT = 4; // at the door — pause, then walk back
          n.group.rotation.y = 0; // face south, back toward the avenue
        } else if (n.legT <= 0) {
          n.legT = 0; n.dir = 1; n.pauseT = 2;
          n.group.rotation.y = Math.PI; // face north, toward the mosque
        }
        const px = n.from.x + (n.to.x - n.from.x) * n.legT;
        const pz = n.from.z + (n.to.z - n.from.z) * n.legT;
        n.group.position.set(px, 0, pz);
        const sw = Math.sin(elapsed * 6 + n.phase) * 0.5;
        // ROUND 15 (W7 — NO ROBOTS): knees + elbows on the mosque
        // walkers too (same gait formulas as world.js / city-people.js).
        // R15F W2: poseFigure maps these onto pivots or bones; the
        // right arm keeps holding the tasbih while walking.
        const kph = elapsed * 6 + n.phase;
        poseFigure(n, {
          legL: sw, legR: -sw,
          legLShin: Math.max(0, -Math.cos(kph)) * 0.45,
          legRShin: Math.max(0, Math.cos(kph)) * 0.45,
          armL: -sw * 0.7, armLFore: -0.3,
          armR: -0.5, armRZ: -0.15, armRFore: -0.3,
        });
        n.group.position.y = Math.abs(Math.sin(elapsed * 6 + n.phase)) * 0.02;
      } else {
        poseFigure(n, {
          legL: 0, legR: 0, legLShin: 0, legRShin: 0,
          armL: 0, armLFore: 0, armR: -0.5, armRZ: -0.15, armRFore: 0,
        });
        n.group.position.y = 0;
      }
    }
  }

  // ROUND 15 (W7): tag every mesh this builder created noMerge — the
  // W6 mosque is DONE and its harness counts these meshes individually
  // (corner domes, gate crescent, wudu taps, flowers, medallion, lamp
  // glows, lit windows, rehal planks...). The deep geometry merge must
  // not fold them into merged-static meshes, or the W6 checks go blind.
  // (The part() helper tags its meshes too; this pass covers the direct
  // `new T.Mesh` sites — windows, chandelier glows, main dome, minaret
  // parts — and any future W6 addition, with no per-site edits.)
  // Bucket-merged boxes are untouched: they become merged meshes only
  // in world.js flushMerges, after this builder returns.
  if (group) group.traverse((o) => {
    if (o.isMesh && !preExistingMeshes.has(o)) o.userData.noMerge = true;
  });

  return {
    colliders,
    zones: [MOSQUE_ZONE],
    doors: [MOSQUE_DOOR],
    pois: [MOSQUE_POI],
    counts: {
      boxes, tris: Math.round(tris), signs, colliders: colliders.length,
      minarets: 6, domes: 5, carpetRows: carpetRows.length,
      lamps: lamps.length, chandelier: chandelier ? 1 : 0,
      prayingNPCs: prayingNPCs.length,
      walkingNPCs: walkingNPCs.length,
      // ROUND 15 (W6): the ring roads + the grand courtyard.
      roads: MOSQUE_ROADS.length, roadLengthM: MOSQUE_ROAD_LENGTH_M,
      roadLamps: roadLamps.length, dashes,
      gate: 1, wuduTaps: 6, flowerBeds: 2, trees: 4, rehal: 2, plaques: 2,
      // ROUND 15 (W7b): rework — taller minarets, bigger corner domes,
      // dressed crown (GLB path only), tile band + niches + calligraphy,
      // light marble hall floor, minbar dome. Colliders stay 30.
      minaretHeight: 22, cornerDomeR: 2.8,
      domeDressed: crownDressed ? 1 : 0, domeRings: crownDressed ? 2 : 0,
      crownNiches: crownDressed ? 8 : 0,
      facadeNiches: 6, tileBand: 1, calligraphy: 2, minbarDome: 1,
      // ROUND 15 FOLLOW-UP (W15 — full prayer system): the imam (1),
      // the muezzin's mic (1), the horn loudspeakers on the 4 ground
      // minarets (4). Colliders STAY 30, rows STAY 5, walkers STAY 2.
      imam: 1, mic: 1, minaretSpeakers: azanSpeakers.length,
    },
    facadeMats: [litWindowMat, lampGlowMat],
    mosque: MOSQUE,
    roads: MOSQUE_ROADS,
    prayerTimes: PRAYER_TIMES,
    azanAudio: AZAN_AUDIO,
    domeSource: () => domeSource,
    glbPlaced: () => domeSource === 'glb',
    domeDressed: () => crownDressed, // R15F W7b: crown dressing (GLB path only)
    npcs: [...prayingNPCs, imamNPC, ...walkingNPCs], // W15: imam is solid too
    prayingNPCs,
    imamNPC, // ROUND 15 FOLLOW-UP (W15): the imam at the front (65,-68.6)
    micPosition: MIC_POSITION, // ROUND 15 FOLLOW-UP (W15): muezzin's mic
    azanSpeakers, // ROUND 15 FOLLOW-UP (W15): horn mouths on the minarets
    walkingNPCs,
    update,
    upgradeMosqueFigures, // R15F W2: procedural figures -> skinned rigs as NPC GLBs arrive
    setAnimationEnabled,
    setPlayerPosition,
    isInsideHall: isInsideMosqueHall,
  };
}

/* ==================================================================
 * R31 — ADDITIONAL MOSQUE VARIANTS (Worker 13, 6 Dec 2026, owner
 * refs 00:46 PKT: Faisal-style + big white dome + green dome)
 * ------------------------------------------------------------------
 * These are ADDITIONAL landmarks. The grand mosque above (Jamia
 * Masjid Grand City, buildMosque) and its whole prayer/azan system
 * are UNTOUCHED — nothing here edits buildMosque, MOSQUE, the prayer
 * times, the azan audio or any of its NPCs. The variants are
 * exterior landmarks with a walk-in empty hall (door gap, no
 * interior zone, no prayer NPCs — prayer stays at Jamia Masjid).
 *
 *   export function buildFaisalMosque(ctx)  -> variant result
 *   export function buildWhiteDomeMosque(ctx)
 *   export function buildGreenDomeMosque(ctx)
 *   buildMosqueVariant(ctx, spec) — shared builder (not exported)
 *   FAISAL_MOSQUE / WHITE_DOME_MOSQUE / GREEN_DOME_MOSQUE — sites
 *   FAISAL_MOSQUE_POI / WHITE_DOME_MOSQUE_POI / GREEN_DOME_MOSQUE_POI
 *
 * SITES (surveyed 6 Dec 2026, flat terrainHeight 0.0 everywhere —
 * harness-checked; see r31-mountains-mosques-notes.md §2):
 *   FAISAL (tent roof, NO dome): (-105,-335), hall 24x18, door
 *     faces SOUTH (+z) to its tree-lined approach road (x=-105,
 *     z -300..-320) from the north ring road. West Margalla massif
 *     rises behind it to the north-west, central ridge to the
 *     north-east — the ref-1/ref-2 view (mosque + hills behind).
 *   WHITE DOME: (45,-320), hall 16x14, big white dome r 4.2,
 *     4 minarets h 17 — east edge of Margalla Town.
 *   GREEN DOME: (-5,-350), hall 14x12, green dome r 3.6,
 *     4 minarets h 15 — south-west of Margalla Town, fields around.
 *   All three clear of the Margalla spiral roads (harness: min
 *   distance from every hall AABB to either road polyline >= 5 m),
 *   of the town houses/streets and of each other.
 *
 * FAISAL ROOF — the real Faisal Mosque has NO dome: a folded white
 * tent shell. Built here as explicit BufferGeometry: two sloped
 * rectangular planes meeting at an E-W ridge + two triangular
 * gable ends (separate mesh, never bucketed — like the arches
 * above). Four tall slender minarets (h 26) at the hall corners.
 *
 * MODELS: none. Everything procedural (boxes, cylinders, cones,
 * spheres, one BufferGeometry tent). No download, no CREDITS line.
 * ================================================================== */

// R32 (owner 6 Dec 01:14 — "make it more beautiful like the real one"):
// the real Faisal Mosque (Vedat Dalokay, 1986): an 8-sided white-marble
// Bedouin-tent shell, NO dome, four 88 m pencil-slim minarets (the
// tallest in South Asia, ~1:28 diameter:height), a 40 m ceiling, a
// raised marble platform, a circular entrance pond leading to a larger
// pond, stairs to the hall, porticoes around the courtyard, and the
// Margalla Hills right behind. Scaled to the game: hall 30x22 (was
// 24x18), minarets h 34 and slim (shaft r 0.55, ~1:31) — the old ones
// were h 26 and fat (r 0.7-0.95, ~1:15). Proportions now track the
// real 88:40 minaret:ceiling ratio (34:14 ~ 2.4x, real 2.2x).
export const FAISAL_MOSQUE = Object.freeze({
  id: 'mosque-faisal', name: 'Faisal Mosque', nameUr: 'فیصل مسجد',
  cx: -105, cz: -335, w: 30, d: 22, wallH: 6, roof: 'tent',
  minaretH: 34, minaretR: 0.55, minarets: 4, domes: 0, courtD: 12, lampDy: -3,
  trees: Object.freeze([[-125, -335], [-85, -335], [-119.5, -351], [-90.5, -351]]),
  door: Object.freeze({ x: -105, z: -324, gapX: [-107, -103], gapW: 4, doorH: 3.4 }),
});
export const WHITE_DOME_MOSQUE = Object.freeze({
  id: 'mosque-white-dome', name: 'White Dome Mosque', nameUr: 'سفید گنبد مسجد',
  cx: 45, cz: -322, w: 16, d: 14, wallH: 5, roof: 'white-dome',
  domeR: 4.2, minaretH: 17, minarets: 4, domes: 1, courtD: 6,
  trees: Object.freeze([[34.5, -320], [55.5, -320]]),
  door: Object.freeze({ x: 45, z: -315, gapX: [43, 47], gapW: 4, doorH: 3.2 }),
});
export const GREEN_DOME_MOSQUE = Object.freeze({
  id: 'mosque-green-dome', name: 'Green Dome Mosque', nameUr: 'سبز گنبد مسجد',
  cx: -5, cz: -350, w: 14, d: 12, wallH: 4.5, roof: 'green-dome',
  domeR: 3.6, minaretH: 15, minarets: 4, domes: 1, courtD: 6,
  trees: Object.freeze([[-14.5, -350], [4.5, -350], [-14.5, -360], [4.5, -360]]),
  door: Object.freeze({ x: -5, z: -344, gapX: [-7, -3], gapW: 4, doorH: 3.2 }),
});
export const FAISAL_MOSQUE_POI = Object.freeze({
  id: 'mosque-faisal', name: 'Faisal Mosque', nameUr: 'فیصل مسجد',
  x: -105, z: -335, icon: '🕌',
});
export const WHITE_DOME_MOSQUE_POI = Object.freeze({
  id: 'mosque-white-dome', name: 'White Dome Mosque', nameUr: 'سفید گنبد مسجد',
  x: 45, z: -322, icon: '🕌',
});
export const GREEN_DOME_MOSQUE_POI = Object.freeze({
  id: 'mosque-green-dome', name: 'Green Dome Mosque', nameUr: 'سبز گنبد مسجد',
  x: -5, z: -350, icon: '🕌',
});
/** Approach / forecourt roads for the variants (flat asphalt rects, no colliders). */
export const FAISAL_MOSQUE_ROADS = Object.freeze([
  Object.freeze({ id: 'faisal-approach', cx: -105, cz: -310, w: 8, d: 20, vertical: true }), // ring road -> forecourt
  Object.freeze({ id: 'faisal-forecourt', cx: -105, cz: -321, w: 30, d: 7, vertical: false }),
]);
export const WHITE_DOME_MOSQUE_ROADS = Object.freeze([
  Object.freeze({ id: 'white-dome-forecourt', cx: 45, cz: -309, w: 20, d: 6, vertical: false }),
]);
export const GREEN_DOME_MOSQUE_ROADS = Object.freeze([
  Object.freeze({ id: 'green-dome-forecourt', cx: -5, cz: -341, w: 18, d: 6, vertical: false }),
]);

function buildMosqueVariant(ctx, spec, poi, roads) {
  const T = ctx.THREE;
  const group = ctx.group;
  const boxGeo = ctx.boxGeo;
  const xform = ctx.xform;
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;
  const colliders = [];
  let boxes = 0, tris = 0, signs = 0;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({
      minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100,
    });
  }
  function add(mat, geo, matrix, opts = {}) {
    tris += triOf(geo);
    if (bucketAdd) { bucketAdd(mat, geo, matrix, opts); return null; }
    const m = new T.Mesh(geo.clone().applyMatrix4(matrix), mat);
    m.castShadow = !!opts.castShadow;
    m.receiveShadow = !!opts.receiveShadow;
    group.add(m);
    return m;
  }
  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    boxes++;
    return add(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz), { castShadow: true, receiveShadow: true });
  }
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo);
    return m;
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    if (!addSign) return;
    addSign(text, color, x, y, z, rotY, w, subText);
    signs++;
  }

  const { cx, cz, w, d, wallH } = spec;
  const wt = 0.4; // wall thickness
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2; // outer faces
  const marbleMat = new T.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.6, envMapIntensity: 0.3 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7, envMapIntensity: 0.6 });
  const tealMat = new T.MeshStandardMaterial({ color: 0x0f6a5f, roughness: 0.7 });
  const greenDomeMat = new T.MeshStandardMaterial({ color: 0x1e7a3a, roughness: 0.5, metalness: 0.1 });
  const whiteDomeMat = new T.MeshStandardMaterial({ color: 0xf8f8f4, roughness: 0.55 });
  const stoneMat = new T.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.9 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const carpetMat = new T.MeshStandardMaterial({ color: 0x8e1f2f, roughness: 1 });
  const litWindowMat = new T.MeshStandardMaterial({
    color: 0x2a3548, emissive: 0xffd27a, emissiveIntensity: 0.1, roughness: 0.25, metalness: 0.3,
  });
  const lampGlowMat = new T.MeshStandardMaterial({
    color: 0x8a6a2a, emissive: 0xffc46a, emissiveIntensity: 0.4, roughness: 0.4,
  });
  const asphaltMat = new T.MeshStandardMaterial({ color: 0x232329, roughness: 0.95 });
  const leafMat = new T.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1 });
  const flowerRedMat = new T.MeshStandardMaterial({ color: 0xd23c4e, roughness: 0.8 });
  const flowerYellowMat = new T.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 });

  /* ---------- Hall floor + walls (door gap on the south face) ---------- */
  addBox(marbleMat, cx, 0.07, cz, w, 0.14, d); // hall floor slab
  addBox(carpetMat, cx, 0.16, cz, w - 1.2, 0.06, d - 1.2); // carpet
  const [g0, g1] = spec.door.gapX;
  // South (front) wall, split around the door gap + lintel above the door.
  addBox(marbleMat, (x0 + g0) / 2, wallH / 2, z1 - wt / 2, g0 - x0, wallH, wt);
  addBox(marbleMat, (g1 + x1) / 2, wallH / 2, z1 - wt / 2, x1 - g1, wallH, wt);
  addBox(marbleMat, cx, (spec.door.doorH + wallH) / 2, z1 - wt / 2, g1 - g0, wallH - spec.door.doorH, wt);
  // (The lintel above the door gets NO collider — the doorway stays open at ground level.)
  addCol(x0, g0, z1 - wt, z1 + wt);
  addCol(g1, x1, z1 - wt, z1 + wt);
  // North + side walls.
  addBox(marbleMat, cx, wallH / 2, z0 + wt / 2, w, wallH, wt);
  addCol(x0, x1, z0 - wt, z0 + wt);
  addBox(marbleMat, x0 + wt / 2, wallH / 2, cz, wt, wallH, d);
  addCol(x0 - wt, x0 + wt, z0, z1);
  addBox(marbleMat, x1 - wt / 2, wallH / 2, cz, wt, wallH, d);
  addCol(x1 - wt, x1 + wt, z0, z1);
  // Arched door frame: two jambs + gold crescent above the door.
  addBox(tealMat, g0 - 0.25, 1.9, z1 + 0.15, 0.5, 3.8, 0.3);
  addBox(tealMat, g1 + 0.25, 1.9, z1 + 0.15, 0.5, 3.8, 0.3);
  const crescent = separate(crescentGeometry(T), goldMat, cx, wallH + 0.9, z1 + 0.2);
  crescent.scale.setScalar(0.8);
  // Warm-lit arched windows on the side walls (3 per side).
  for (const sx of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      addBox(litWindowMat, cx + sx * (w / 2 + 0.05), 2.6, cz + i * (d / 4), 0.12, 1.8, 1.1);
    }
  }
  // Wooden door leaves, open (flat against the jambs, inside the gap sides).
  addBox(woodMat, g0 + 0.3, 1.6, z1 - 0.6, 0.12, 3.2, 1.6, Math.PI / 2.3);
  addBox(woodMat, g1 - 0.3, 1.6, z1 - 0.6, 0.12, 3.2, 1.6, -Math.PI / 2.3);

  /* ---------- Roof: folded tent (Faisal, NO dome) or dome ---------- */
  if (spec.roof === 'tent') {
    // Folded tent shell: ridge along E-W at wallH+8, eaves at wallH+1.
    // Explicit BufferGeometry — two sloped quads + two gable triangles.
    const ridgeY = wallH + 8, eaveY = wallH + 1;
    const ex = w / 2 + 1.2, ez = d / 2 + 1.2; // overhang past the walls
    // X coordinates are centred on the hall (cx +/- ex) — a missing
    // cx once put this roof at x +/-13 instead of over the hall.
    const v = [
      // South slope (ridge -> south eave)
      cx - ex, ridgeY, cz, cx + ex, ridgeY, cz, cx + ex, eaveY, cz + ez,
      cx - ex, ridgeY, cz, cx + ex, eaveY, cz + ez, cx - ex, eaveY, cz + ez,
      // North slope
      cx + ex, ridgeY, cz, cx - ex, ridgeY, cz, cx - ex, eaveY, cz - ez,
      cx + ex, ridgeY, cz, cx - ex, eaveY, cz - ez, cx + ex, eaveY, cz - ez,
      // West gable triangle
      cx - ex, ridgeY, cz, cx - ex, eaveY, cz - ez, cx - ex, eaveY, cz + ez,
      // East gable triangle
      cx + ex, ridgeY, cz, cx + ex, eaveY, cz + ez, cx + ex, eaveY, cz - ez,
    ];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3));
    g.computeVertexNormals();
    // Own material (DoubleSide) — never mutate the shared marbleMat.
    const tentMat = new T.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.6, side: T.DoubleSide, envMapIntensity: 0.3 });
    separate(g, tentMat);
    // Gold finial + crescent on the ridge centre.
    add(goldMat, new T.CylinderGeometry(0.12, 0.12, 1.6, 8),
      xform(cx, ridgeY + 0.8, cz, 0, 1, 1, 1), { castShadow: true });
    add(goldMat, new T.SphereGeometry(0.35, 12, 8),
      xform(cx, ridgeY + 1.8, cz, 0, 1, 1, 1), { castShadow: true });
  } else {
    // Flat roof slab + drum + hemisphere dome + gold finial.
    addBox(marbleMat, cx, wallH + 0.15, cz, w, 0.3, d);
    const domeMat = spec.roof === 'green-dome' ? greenDomeMat : whiteDomeMat;
    add(marbleMat, new T.CylinderGeometry(spec.domeR * 0.92, spec.domeR * 0.92, 1.2, 20),
      xform(cx, wallH + 0.9, cz, 0, 1, 1, 1), { castShadow: true });
    add(domeMat, new T.SphereGeometry(spec.domeR, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      xform(cx, wallH + 1.5, cz, 0, 1, 1, 1), { castShadow: true });
    add(goldMat, new T.CylinderGeometry(0.1, 0.1, 1.4, 8),
      xform(cx, wallH + 1.5 + spec.domeR + 0.6, cz, 0, 1, 1, 1), { castShadow: true });
    add(goldMat, new T.SphereGeometry(0.3, 12, 8),
      xform(cx, wallH + 1.5 + spec.domeR + 1.4, cz, 0, 1, 1, 1), { castShadow: true });
  }

  /* ---------- Four minarets at the hall corners ---------- */
  // Pencil-slim when the spec gives minaretR (Faisal: 0.55, ~1:31 —
  // the real 88 m minarets are ~1:28); otherwise the classic 0.7/0.95.
  const shaftR = spec.minaretR || 0.7;
  const minGeo = new T.CylinderGeometry(shaftR, shaftR * 1.35, spec.minaretH, 10);
  const minCapGeo = new T.ConeGeometry(shaftR * 1.35, 2.2, 10);
  const balconyGeo = new T.CylinderGeometry(shaftR * 1.6, shaftR * 1.6, 0.35, 10);
  for (const [mx, mz] of [
    [x0 - 1.6, z0 - 1.6], [x1 + 1.6, z0 - 1.6],
    [x0 - 1.6, z1 + 1.6], [x1 + 1.6, z1 + 1.6],
  ]) {
    add(marbleMat, minGeo, xform(mx, spec.minaretH / 2, mz, 0, 1, 1, 1), { castShadow: true });
    add(marbleMat, balconyGeo, xform(mx, spec.minaretH * 0.72, mz, 0, 1, 1, 1), { castShadow: true });
    add(goldMat, minCapGeo, xform(mx, spec.minaretH + 1.1, mz, 0, 1, 1, 1), { castShadow: true });
    addCol(mx - 1, mx + 1, mz - 1, mz + 1);
  }

  /* ---------- Courtyard, gate, wudu taps, trees, lamps, flowers ---------- */
  // Courtyard depth is per-site: the white/green domes sit close to the
  // ring road / town main street, so their slabs stop short of them.
  const courtD = spec.courtD || 12;
  const cy = z1 + courtD / 2; // courtyard centre (south of the hall)
  addBox(stoneMat, cx, 0.06, cy, w + 6, 0.12, courtD);
  // Entrance gate: two pillars + lintel + name sign, on the courtyard edge.
  const gz = z1 + 5;
  for (const px of [cx - 4.5, cx + 4.5]) {
    addBox(stoneMat, px, 2, gz, 0.9, 4, 0.9);
    addCol(px - 0.5, px + 0.5, gz - 0.5, gz + 0.5);
  }
  addBox(tealMat, cx, 4.1, gz, 10.8, 0.7, 0.7);
  const gateCrescent = separate(crescentGeometry(T), goldMat, cx, 5.1, gz);
  gateCrescent.scale.setScalar(0.7);
  sign(spec.name.toUpperCase(), '#ffd27a', cx, 3.2, gz - 0.6, 0, 6, spec.nameUr);
  // Wudu taps row along the courtyard west side.
  addBox(stoneMat, x0 - 3.2, 0.45, cy, 1.2, 0.9, 5.0);
  addCol(x0 - 3.8, x0 - 2.6, cy - 2.5, cy + 2.5);
  // Cypress trees flanking the courtyard + lamps.
  const trunkGeo = new T.CylinderGeometry(0.14, 0.2, 1.6, 6);
  const cypressGeo = new T.ConeGeometry(0.9, 4.2, 8);
  let trees = 0, lamps = 0;
  for (const [tx, tz] of spec.trees) {
    add(woodMat, trunkGeo, xform(tx, 0.8, tz, 0, 1, 1, 1), { castShadow: true });
    add(leafMat, cypressGeo, xform(tx, 3.6, tz, 0, 1, 1, 1), { castShadow: true });
    addCol(tx - 0.35, tx + 0.35, tz - 0.35, tz + 0.35);
    trees++;
  }
  const lampDy = spec.lampDy || 0; // Faisal: -3 (clear of the link road)
  for (const [lx, lz] of [[cx - 5, cy + lampDy], [cx + 5, cy + lampDy]]) {
    add(stoneMat, new T.CylinderGeometry(0.09, 0.12, 3.2, 6),
      xform(lx, 1.6, lz, 0, 1, 1, 1), { castShadow: true });
    add(lampGlowMat, new T.SphereGeometry(0.22, 10, 8),
      xform(lx, 3.35, lz, 0, 1, 1, 1));
    addCol(lx - 0.15, lx + 0.15, lz - 0.15, lz + 0.15);
    lamps++;
  }
  // Flower beds flanking the path from the gate to the door.
  for (const fx of [cx - 5, cx + 5]) {
    addBox(leafMat, fx, 0.22, cy - 2, 3.0, 0.45, 1.2);
    for (let i = 0; i < 6; i++) {
      add(i % 2 === 0 ? flowerRedMat : flowerYellowMat,
        new T.SphereGeometry(0.14, 8, 6),
        xform(fx - 1.2 + i * 0.48, 0.55, cy - 2 + (i % 2 === 0 ? -0.3 : 0.3), 0, 1, 1, 1));
    }
    addCol(fx - 1.5, fx + 1.5, cy - 2.6, cy - 1.4);
  }

  /* ---------- Forecourt roads (flat asphalt, NO colliders) ---------- */
  for (const r of roads) {
    addBox(asphaltMat, r.cx, 0.015, r.cz, r.w, 0.03, r.d);
  }

  return {
    colliders,
    pois: [poi],
    counts: {
      boxes, tris: Math.round(tris), signs, colliders: colliders.length,
      minarets: spec.minarets, domes: spec.domes,
      minaretHeight: spec.minaretH, domeR: spec.domeR || 0,
      trees, lamps, gate: 1, wuduTaps: 1,
      roads: roads.length,
    },
    facadeMats: [litWindowMat, lampGlowMat],
    site: spec,
    roads,
  };
}

export function buildFaisalMosque(ctx) {
  const result = buildMosqueVariant(ctx, FAISAL_MOSQUE, FAISAL_MOSQUE_POI, FAISAL_MOSQUE_ROADS);
  // R31 (W10, owner 6 Dec 01:14): Faisal approved — make it more
  // beautiful like the real one. Faisal-ONLY extras (the other two
  // mosques stay as approved): a reflecting pool in the courtyard,
  // gold ridge cap + teal eave trims on the tent shell, a pointed
  // arch over the entrance, and a gold band around the hall top.
  const T = ctx.THREE, boxGeo = ctx.boxGeo, xform = ctx.xform;
  const bucketAdd = typeof ctx.bucketAdd === 'function' ? ctx.bucketAdd : null;
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  let extraTris = 0;
  function add(mat, geo, matrix, opts = {}) {
    extraTris += triOf(geo);
    if (bucketAdd) { bucketAdd(mat, geo, matrix, opts); return; }
    const m = new T.Mesh(geo.clone().applyMatrix4(matrix), mat);
    m.castShadow = !!opts.castShadow; m.receiveShadow = !!opts.receiveShadow;
    ctx.group.add(m);
  }
  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    result.counts.boxes++;
    return add(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz), { castShadow: true, receiveShadow: true });
  }
  const marbleMat = new T.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.6 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.7 });
  const tealMat = new T.MeshStandardMaterial({ color: 0x0f6a5f, roughness: 0.7 });
  const stoneMat = new T.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.9 });
  const waterMat = new T.MeshStandardMaterial({ color: 0x2a7ab8, roughness: 0.15, metalness: 0.1 });
  const { cx, cz, w, d, wallH } = FAISAL_MOSQUE;
  const z1 = cz + d / 2, x0 = cx - w / 2, x1 = cx + w / 2;
  const cy = z1 + 6; // courtyard centre (courtD 12)
  // 1. Reflecting pool, east side of the courtyard (clear of the path,
  //    the gate pillars, the flower beds and the east lamp) + stone rim.
  // With the bigger hall (d 22) the courtyard centre moved to z=-318,
  // so the pool sits 5 m north of it: z -326..-320, clear of the
  // town-link road (z -319..-313) and the forecourt centreline.
  const poolZ = cy - 5;
  addBox(waterMat, cx + 9, 0.18, poolZ, 2.5, 0.3, 6);
  addBox(stoneMat, cx + 9, 0.12, poolZ - 3.2, 3.1, 0.24, 0.4);
  addBox(stoneMat, cx + 9, 0.12, poolZ + 3.2, 3.1, 0.24, 0.4);
  addBox(stoneMat, cx + 7.55, 0.12, poolZ, 0.4, 0.24, 6.4);
  addBox(stoneMat, cx + 10.45, 0.12, poolZ, 0.4, 0.24, 6.4);
  result.colliders.push({
    minX: cx + 7.5, maxX: cx + 10.5, minZ: poolZ - 3, maxZ: poolZ + 3,
  });
  // 2. Gold ridge cap + teal eave trims on the folded tent shell.
  const ridgeY = wallH + 8, eaveY = wallH + 1, ex = w / 2 + 1.2, ez = d / 2 + 1.2;
  addBox(goldMat, cx, ridgeY + 0.12, cz, 2 * ex, 0.18, 0.18);
  addBox(tealMat, cx, eaveY + 0.05, cz + ez, 2 * ex, 0.15, 0.15);
  addBox(tealMat, cx, eaveY + 0.05, cz - ez, 2 * ex, 0.15, 0.15);
  // 3. Pointed arch over the entrance: two sloped gold beams meeting
  //    at (cx, 5.2) above the 3.4 m door, proud of the south wall.
  const beamGeo = new T.BoxGeometry(0.18, 2.6, 0.18);
  for (const s of [-1, 1]) {
    const m = new T.Matrix4().makeRotationZ(-s * 0.89)
      .setPosition(cx - s * 1, 4.4, z1 + 0.28);
    add(goldMat, beamGeo, m, { castShadow: true });
  }
  // 4. Gold band around the hall top, just under the tent eaves.
  addBox(goldMat, cx, wallH - 0.15, z1 + 0.05, w, 0.18, 0.12);
  addBox(goldMat, cx, wallH - 0.15, cz - d / 2 - 0.05, w, 0.18, 0.12);
  addBox(goldMat, x0 - 0.05, wallH - 0.15, cz, 0.12, 0.18, d);
  addBox(goldMat, x1 + 0.05, wallH - 0.15, cz, 0.12, 0.18, d);
  // 5. R32 (owner 6 Dec 01:14): raised marble platform + porticoes +
  //    approach cypress + circular entrance pond — the real mosque's
  //    elevated ground, courtyard porticoes and entrance pond.
  // Platform: a 0.6 m marble plinth around the hall's north/east/west
  // sides (x -123..-87, z -349..-327). Its south edge stops 3 m north
  // of the hall's south wall so the forecourt centreline (x=-105,
  // z -324..-317) stays clear — the harness asserts no collider within
  // 2.5 m of it, and the door stays at ground level.
  addBox(marbleMat, cx, 0.3, -338, 36, 0.6, 22);
  result.colliders.push({ minX: -123, maxX: -87, minZ: -349, maxZ: -327 });
  // Porticoes: two columns + a flat roof on each courtyard side, north
  // of the town-link road (z -319..-313) and clear of the minarets.
  const portColGeo = new T.CylinderGeometry(0.25, 0.25, 3.2, 8);
  for (const px of [cx - 17.5, cx + 17.5]) {
    for (const pz of [-321, -319.5]) {
      add(stoneMat, portColGeo, xform(px, 1.6, pz, 0, 1, 1, 1), { castShadow: true });
      result.colliders.push({ minX: px - 0.3, maxX: px + 0.3, minZ: pz - 0.3, maxZ: pz + 0.3 });
    }
    addBox(stoneMat, px, 3.4, -320.25, 3, 0.35, 4);
  }
  // Approach cypress: two tall pines flanking the approach road in the
  // grass gap between the town-link road (z -319..-313) and the Minar
  // north road (z -310..-303) — the only strip clear of both.
  const cypressGeo2 = new T.ConeGeometry(0.9, 4.2, 8);
  const trunkGeo2 = new T.CylinderGeometry(0.14, 0.2, 1.6, 6);
  const leafMat2 = new T.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1 });
  const woodMat2 = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  for (const [tx, tz] of [[-112, -312.5], [-98, -312.5]]) {
    add(woodMat2, trunkGeo2, xform(tx, 0.8, tz, 0, 1, 1, 1), { castShadow: true });
    add(leafMat2, cypressGeo2, xform(tx, 3.6, tz, 0, 1, 1, 1), { castShadow: true });
    result.colliders.push({ minX: tx - 0.35, maxX: tx + 0.35, minZ: tz - 0.35, maxZ: tz + 0.35 });
    result.counts.trees++;
  }
  // Circular entrance pond (the real mosque's circular pond at the
  // entrance): west of the approach road, north of the Minar north
  // road, south of the town-link road — the one clear pocket.
  add(stoneMat, new T.CylinderGeometry(2.5, 2.5, 0.18, 20),
    xform(-114, 0.09, -314, 0, 1, 1, 1), { castShadow: true });
  add(waterMat, new T.CylinderGeometry(2.2, 2.2, 0.3, 20),
    xform(-114, 0.15, -314, 0, 1, 1, 1));
  result.colliders.push({ minX: -116.2, maxX: -111.8, minZ: -316.2, maxZ: -311.8 });
  result.counts.tris = Math.round(result.counts.tris + extraTris);
  result.counts.colliders = result.colliders.length;
  result.counts.beautified = 2; // R31: pool + trims + arch + band; R32: platform + porticoes + pond + cypress
  result.counts.platform = 1; result.counts.porticoes = 2; result.counts.ponds = 2;
  return result;
}
export function buildWhiteDomeMosque(ctx) {
  return buildMosqueVariant(ctx, WHITE_DOME_MOSQUE, WHITE_DOME_MOSQUE_POI, WHITE_DOME_MOSQUE_ROADS);
}
export function buildGreenDomeMosque(ctx) {
  return buildMosqueVariant(ctx, GREEN_DOME_MOSQUE, GREEN_DOME_MOSQUE_POI, GREEN_DOME_MOSQUE_ROADS);
}
