// Grand City Chase — INTERNATIONAL AIR DESTINATIONS (Round 14, W17;
// Round 15, W8 adds Spain / Barcelona as the 5th destination).
// Five compact airfields, one per airplane cargo mission (M17 USA,
// M18 UK, M19 Saudi Arabia, M20 Canada, M23 Spain). Each has a
// landing strip + a small terminal + a recognizable landmark
// cluster, so it reads as the real place from the air.
//
//   USA New York    (382,-365)  Statue of Liberty (real GLB) +
//                               Art Deco skyscrapers (real GLB ×2)
//   UK London       (-382,-365) Big Ben (real GLB) + Tower Bridge
//                               (real GLB) + London Eye + townhouse
//   Saudi Riyadh    (-382,375)  Kingdom Centre Tower (procedural
//                               to W18 spec — no free download exists)
//   Canada Toronto  (382,375)   CN Tower (procedural to W18 spec —
//                               no free download exists)
//   Spain Barcelona (-382,0)    Sagrada Familia (procedural to
//                               W8 spec — no free no-sign-in download
//                               exists; see below) + Gaudi-style
//                               townhouse + palms
//
// WHY THE CORNERS (M17–M20): the world is ±430; the city, sea band
// (z 165..225), Grand Peak massif (370,-195 r55 + (340,-262) r28 +
// (398,-258) r26), rail viaducts (train x=-410, metro z=-410) and the
// other districts leave the four corners as the only large flat free
// areas. SPAIN (R15 W8) breaks the corner pattern because all four
// corners are taken: its airfield sits at the WEST-EDGE CENTRE
// (-382,0), the only other large flat free area — a real-world
// probe (r15-w8-notes.md §2) found 0 colliders in the strip rect,
// 0 in the terminal/landmark rect, and 0 within 20 m of the
// N–S approach line (from the south, heading north). The west ring
// road (x=-300) stands 76 m east of the strip; the train viaduct
// (x=-410, deck 6.4 m) runs 22 m west of the strip's west edge,
// parallel to it, never crossing the approach. The EW avenue (z=0,
// 10 m wide) runs UNDER the strip: its road slab (y 0.022),
// sidewalks (y 0.015) and curbs (top 0.15) have no colliders, and
// the runway slab (top 0.08) covers the road/sidewalks; the two
// 0.3 m curb ridges poke 0.07 m above the runway surface — a
// cosmetic ridge only, no gameplay effect. The terminal + Sagrada
// Familia sit EAST of the strip (terminal x -356, Sagrada x -345),
// on the far side from the train, clear of the ring road.
//
// WHY THE STRIPS RUN NORTH–SOUTH (reworked 3 Dec 2026 — the skyline
// tower conflict): the strips were first built EAST–WEST with the
// approach along z ±390 from the city centre. That approach crosses
// city-nature.js's skyline ring: 14 tall towers at radius 475–500,
// one per ~26°, and the diagonal ones (51°/129°/231°/309°) land
// INSIDE the ±430 square right on the approach line (e.g. the NE
// tower sits at x ~296–311, z ~−371..−391, top 30–66 m, SOLID
// collider by design — "no tower is drive-through or fly-through").
// The harness proved it: a plane on final at 10–15 m gets pinned
// against the tower's west face and never lands (trace: frozen at
// x 278.6, contact=true, hits=1). The tower positions are RANDOM
// per world build (west face measured 264.75 one run, 271.88 the
// next), so no E–W approach latitude is safe — the tower patch
// spans z −321..−440 on the approach. The fix is geometric, not
// luck: every strip now runs NORTH–SOUTH and is approached from
// the city-centre side along its own x (±382 / −60). That line
// clears the worst-case diagonal-tower footprint by ≥12 m on all
// four corners (tower east face max 369/−370 vs approach x ±382),
// and the terminals + landmarks all sit on the FAR side of the
// strip from the approach (east for USA/Canada, west for UK/Saudi),
// so nothing tall stands on the landing path. The plane lands
// heading north (northern strips) or south (southern strips) and
// rolls toward the map edge — the strip centre is 48–65 m inside
// it. The Grand Peak (28 m) sits beside the USA final at x 382
// (terrain ~25 m at z −195); the harness flight controller holds
// a terrain floor (terrainHeight + 3 m) on final so the plane
// clears the mountainside, then descends at ≤3.6 m/s for a smooth
// touchdown. The 100/120 m towers are taller than the plane's
// 60 m ceiling — the plane flies AROUND them, never over them
// (they stand clear of every landing path).
//
// REAL GLBs (W18, Mint CC0, all ≤25k tris, in assets/landmarks/):
// statue-of-liberty, big-ben, tower-bridge, nyc-art-deco-skyscraper.
// They load in the BACKGROUND (preloadLandmarkGLBs, same streaming
// pattern as the boats/ships/beach props — never a boot block) and
// each swaps its procedural stand-in the moment it lands
// (buildAirDestinations returns swapGLB(); world.js exposes it as
// world.swapLandmarkGLB; index.html wires the callback). A slow or
// failed load leaves the stand-in — nothing is ever missing. The
// GLBs are ~1.9 m tall as delivered with the base ~0.95 m below the
// origin, so placement normalizes by bounding box (uniform scale to
// the slot's target height, base lifted to the ground) — a
// wrong-scale file can never come in giant. Display heights follow
// W18's suggestions (statue 60, Big Ben 60, Art Deco 80/55,
// bridge 14 — the bridge's real 73×63 m footprint at 45 m towers
// does not fit the corner, so it flies smaller as a bonus piece).
// Kingdom Centre (~100 m) + CN Tower (~120 m) are procedural to
// W18's specs (§3.1/§3.2 in r14-w18-notes.md): no free no-login
// download exists for either (CGTrader $10 / 3dcadbrowser $49.95+,
// Sketchfab sign-in, Mini Skyline in-browser only). Both stay ≤5k
// tris. Sagrada Familia (~60 m display, real 172.5 m) is procedural
// to the R15 W8 spec (§4 in r15-w8-notes.md): no free no-sign-in
// download exists for it either — Sketchfab / Brian Trepanier
// (CC-BY) needs sign-in (never attempted), MiniWorld3D is CC
// BY-NC-ND (no commercial use, no derivatives), Mini Skyline offers
// no separate download and warns the design may still be
// copyright-protected, Cults3D is €2 paid / personal use only
// (re-checked 3 Dec 2026; Mint full Buildings catalogue has no
// Sagrada Familia, Vinish has no landmark churches). It stays ≤5k
// tris. The Art Deco tower is GENERIC skyline dressing — it is
// NEVER labelled "Empire State Building". The Gaudi-style townhouse
// beside the Sagrada Familia is likewise generic Barcelona dressing
// and is NEVER labelled with a real building's name.
//
// PLANE NOTES (city-plane.js): the cargo plane is the Vinish
// airliner GLB (W18 verified flyable as-is; createPlane uses it
// when cached, procedural light plane otherwise). Destination
// strips are passed to createPlane as extraRunways, so a gentle
// touchdown on one counts as a SMOOTH landing, not a rough one.
// Landmark colliders carry maxY, so the plane's air collision uses
// the real landmark height.
//
// Budgets: 5 strips + 5 terminals + 5 landmark clusters + the
// SECOND AIRPORT (South Airport: runway + terminal + tower + apron
// + link road) + 6 static parked JETS (exactly 3 at EACH airport,
// plus the 1 flyable jet at Airport 1).
// R31 (owner airplane refs 6 Dec): the small propeller light planes
// are GONE. Parked jets are three real Vinish passenger-jet GLBs
// (CC BY 4.0, passenger-jets pack): "Narrow-Body Jet" (twin engines
// under the wing), "Regional Jet" + "Business Jet" (rear engines,
// T-tail, like the owner's private-jet reference) — all recoloured
// white/dark-green, fictional, NO airline name/logo/livery,
// decimated to ~5k tris each and scaled to a common 14.2 m length
// (span 12.4-13.7 m, height 4.2-4.6 m). WHY NOT FULL SIZE: a real
// 37 m narrow-body has a 36 m span; the A1 stand band is 17 m deep
// with 59 m of usable width and the A2 bands are 15 m deep, so
// three full-size jets cannot physically park at either airport
// (they would need a >110 m apron). 14.2 m is the largest jet that
// fits 3+3 with clearances (measured, harness-proven); it is still
// ~1.7x the old light plane's length. Each type merges to ONE
// vertex-coloured geometry shared by its 2 stands = 6 draw calls,
// ~29.4k tris total for all 6 parked jets. They stream in via the
// furniture cache with a merged jet stand-in until they land (same
// swap pattern as landmarks).
// R31 AIRPORT DESIGN 1 (owner selection 6 Dec 00:59 PKT, image ref:
// modern day terminal, glass facade, curved roof, control tower,
// parking, jets at gates). The CITY airport (A1, NE) already has a
// glass terminal + 22 m tower + parking (city-newdistricts.js, NOT
// owned here), so Design 1 lands on SOUTH AIRPORT (A2, this module):
// its terminal is rebuilt as a real walkable hall — glass curtain
// walls both faces, curved shell roof (radius 8 m arc, +1.76 m rise),
// hollow walls with a 3 m door gap on BOTH faces (entry east,
// boarding west), real Vinish airport-terminal GLBs inside
// (CC BY 4.0, passenger path: check-in desks + kiosks, bag X-ray
// scanner + metal detector, boarding e-gate + podium, seating,
// stanchions, info board, baggage carousel), 3 procedural jet
// bridges to the 3 stands, boarding stairs, parking lot + cars
// north of the apron, shuttle bus (Vinish Minibus, merged 1 call),
// airport police car (Vinish Police Car, merged 1 call, black/white
// + red/blue light bar), baggage train + fuel truck (procedural,
// merged). A1 gets the same treatment where this module owns it:
// 3 REAL Vinish passenger-boarding-bridge GLBs (18.19 m — the exact
// terminal-face-to-stand distance), boarding stairs at the flyable
// jet, shuttle + police car in its parking lot. Terminal FLOW
// (entry -> check-in/ticket -> security -> boarding -> plane) is
// data here (AIRPORT_TERMINAL_FLOW) + pure logic in city-plane.js
// (createTerminalFlow); A1's zones are EXTERIOR-ONLY because its
// terminal collider (city-newdistricts.js) is still one solid box —
// see the exact split patch in r31-airport-notes.md. No new boot
// preloads: terminal/bridge GLBs stream via the furniture cache and
// place on load (interior props are unseen from spawn); shuttle/
// police merge from the cache when present and keep a procedural
// stand-in until then (same swap pattern as the parked jets).
// Strips,
// terminals and procedural-only landmarks are bucketed (shared
// materials, ~0 marginal draw calls); the five swappable landmarks
// are built as small merged groups (1 mesh per material, ~25 meshes
// total pre-swap, ~5 after) so the late GLB swap can replace them —
// the same swap pattern the boats/ships/beach props use. No new
// boot preloads: the airliner (0.5 MB, 0 textures) rides the
// existing 3 s furniture gate; the landmarks (14 MB) stream in
// after the menu. Nothing animated per-frame here (the plane's
// fans/wheels/gears and the airstrip windsock already move).

/* ================= Destination data (frozen) ================= */

import { loadFurnitureGLB, getCachedFurnitureGLB } from './city-furniture.js';
import { NPC_OUTFIT_PALETTES, buildNpcOutfitDecks, npcOutfitKey } from './city-people.js'; // R31 mall: crowd outfits reuse the NPC clothing system (palettes + decks); skin/hair tone arrays below are copied from buildPeople with the source noted.

// One entry per mission. strip/terminal/deliver are the mission
// geometry; M17–M20 phases in missions.js point at exactly these
// coordinates (also pinned by MISSION_MARKERS in index.html).
// STRIPS RUN NORTH–SOUTH (see header: the skyline-tower conflict):
// strip.length runs along Z, strip.width along X. Terminals sit on
// the FAR side of the strip from the approach (east for USA/Canada,
// west for UK/Saudi) with the door + sign facing the strip
// (signRotY −π/2 = faces west, +π/2 = faces east). Landmarks all
// sit on the terminal side, ≥18 m off the approach line x = ±382.
export const AIR_DESTINATIONS = [
  {
    id: 'usa-newyork', missionId: 'mission-17',
    country: 'USA', countryUr: 'امریکہ', city: 'New York', cityUr: 'نیو یارک',
    center: [382, -360],
    strip: { cx: 382, cz: -360, length: 85, width: 12, xMin: 376, xMax: 388, zMin: -402.5, zMax: -317.5 },
    terminal: { x: 408, z: -360, w: 10, d: 16, h: 6 },
    deliver: [400, -360],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: 'usa-statue', kind: 'statue-liberty', x: 415, z: -330, h: 60 },
      { slot: 'usa-artdeco-a', kind: 'skyscraper', x: 415, z: -390, w: 15, d: 13, h: 80 },
      { slot: 'usa-artdeco-b', kind: 'skyscraper', x: 408, z: -315, w: 10, d: 9, h: 55 },
    ],
  },
  {
    id: 'uk-london', missionId: 'mission-18',
    country: 'UK', countryUr: 'برطانیہ', city: 'London', cityUr: 'لندن',
    center: [-382, -360],
    strip: { cx: -382, cz: -360, length: 85, width: 12, xMin: -388, xMax: -376, zMin: -402.5, zMax: -317.5 },
    terminal: { x: -408, z: -360, w: 10, d: 16, h: 6 },
    deliver: [-400, -360],
    signRotY: Math.PI / 2, // terminal WEST of the strip: sign faces east
    landmarks: [
      { slot: 'uk-bigben', kind: 'big-ben', x: -415, z: -330, h: 60 },
      { slot: 'uk-bridge', kind: 'tower-bridge', x: -340, z: -305, h: 14 },
      { slot: null, kind: 'london-eye', x: -415, z: -390, r: 11 },
      { slot: null, kind: 'townhouse', x: -350, z: -375, w: 8, d: 6, h: 7 },
    ],
  },
  {
    id: 'saudi-riyadh', missionId: 'mission-19',
    country: 'Saudi Arabia', countryUr: 'سعودی عرب', city: 'Riyadh', cityUr: 'ریاض',
    center: [-382, 370],
    strip: { cx: -382, cz: 370, length: 85, width: 12, xMin: -388, xMax: -376, zMin: 327.5, zMax: 412.5 },
    terminal: { x: -408, z: 370, w: 10, d: 16, h: 6 },
    deliver: [-400, 370],
    signRotY: Math.PI / 2, // terminal WEST of the strip: sign faces east
    landmarks: [
      { slot: null, kind: 'kingdom-tower', x: -415, z: 335, h: 100 },
      { slot: null, kind: 'sand-block', x: -350, z: 345, w: 8, d: 6, h: 6 },
      { slot: null, kind: 'palm', x: -345, z: 385 },
      { slot: null, kind: 'palm', x: -355, z: 405 },
      { slot: null, kind: 'palm', x: -340, z: 325 },
    ],
  },
  {
    id: 'canada-toronto', missionId: 'mission-20',
    country: 'Canada', countryUr: 'کینیڈا', city: 'Toronto', cityUr: 'ٹورنٹو',
    center: [382, 370],
    strip: { cx: 382, cz: 370, length: 85, width: 12, xMin: 376, xMax: 388, zMin: 327.5, zMax: 412.5 },
    terminal: { x: 408, z: 370, w: 10, d: 16, h: 6 },
    deliver: [400, 370],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: null, kind: 'cn-tower', x: 415, z: 335, h: 120 },
      { slot: null, kind: 'glass-tower', x: 410, z: 395, w: 10, d: 10, h: 26 },
      { slot: null, kind: 'glass-tower', x: 405, z: 315, w: 8, d: 8, h: 20 },
    ],
  },
  {
    // ROUND 15 (W8) — SPAIN / Barcelona, mission-23. The 5th airfield
    // is NOT a corner (all four are taken): west-edge centre
    // (-382,0), N–S strip, approached from the south heading north
    // along x=-382 (probe: 0 colliders within 20 m of the approach).
    // Terminal EAST of the strip (train viaduct x=-410 forbids the
    // west side), sign faces west; Sagrada Familia + Gaudi-style
    // townhouse + palms all east, ≥22 m off the approach line.
    // The EW avenue (z=0) runs under the strip — runway slab covers
    // it (see header). The plane lands heading north and rolls
    // toward the map's north edge; the strip centre is 48 m inside
    // the west edge, same margin as the corner strips.
    id: 'spain-barcelona', missionId: 'mission-23',
    country: 'Spain', countryUr: 'سپین', city: 'Barcelona', cityUr: 'بارسلونا',
    center: [-382, 0],
    strip: { cx: -382, cz: 0, length: 85, width: 12, xMin: -388, xMax: -376, zMin: -42.5, zMax: 42.5 },
    terminal: { x: -356, z: 0, w: 10, d: 16, h: 6 },
    deliver: [-364, 0],
    signRotY: -Math.PI / 2, // terminal EAST of the strip: sign faces west
    landmarks: [
      { slot: null, kind: 'sagrada-familia', x: -345, z: -30, h: 60 },
      { slot: null, kind: 'gaudi-house', x: -350, z: 32, w: 8, d: 6, h: 8 },
      { slot: null, kind: 'palm', x: -340, z: 14 },
      { slot: null, kind: 'palm', x: -344, z: -48 },
    ],
  },
];

export function getDestination(id) {
  return AIR_DESTINATIONS.find((d) => d.id === id) || null;
}

export function getDestinationForMission(missionId) {
  return AIR_DESTINATIONS.find((d) => d.missionId === missionId) || null;
}

// Runway rects in AIRSTRIP.runway shape — world.js passes these to
// createPlane as extraRunways so destination touchdowns count smooth.
export const DESTINATION_RUNWAYS = AIR_DESTINATIONS.map((d) => ({ ...d.strip }));

// ---- SECOND AIRPORT (owner order 3 Dec ~16:23 PKT) --------------------
// TWO airports, not one: main international (NE, the existing
// airstrip + terminal at (145,−195)) + this second one, "South
// Airport", so planes fly from one airport to the other AND to the
// international destinations. Site (south-middle, x −60, z 375):
// clear of the forest loop (starts x 40), the lake (−120,268),
// the sea band (z 165..225) and the south ring road (z 300) — a
// link road joins the ring road to the apron. M17 flies Airport 1
// → Airport 2 and lands there before the New York leg. The runway
// runs NORTH–SOUTH like the destination strips (same skyline-tower
// reason: an E–W approach along z 390 crosses the 231° tower);
// the apron + terminal sit EAST of it and the link road meets the
// apron's north edge, so nothing crosses the runway.
export const AIRPORT_2 = {
  id: 'airport2',
  name: 'South Airport',
  strip: { cx: -60, cz: 370, length: 90, width: 12, xMin: -66, xMax: -54, zMin: 325, zMax: 415 },
  terminal: { x: -28, z: 370, w: 30, d: 10, h: 9 },
  // R31 Design 1: control tower rebuilt tall (22 m shaft + glass
  // cab + radar + beacon, like A1's tower) at the apron's west end.
  tower: { x: -100, z: 366, w: 6, d: 6, h: 22 },
  apron: { x: -28, z: 370, w: 50, d: 40 },
  linkRoad: { x: -28, zMin: 308, zMax: 350, width: 8 },
  // R31: exactly 3 parked JETS. Apron x −53..−3, z 350..390;
  // terminal x −43..−13, z 365..375 inside it, so stands sit in the
  // north band (z 350..365) and south band (z 375..390). Jets are
  // 14.2 m long, span ≤13.7 m: nose east/west (rotY ±π/2) puts the
  // span along Z (≤13.7 < 15 m band, z 350.7..364.3 / 375.7..389.3)
  // and length along X. All three clear the runway (x ≤ −54),
  // terminal, and link road (x −32..−24, z ≤ 350).
  parkedPlanes: [
    { x: -45, z: 357.5, rotY: Math.PI / 2, type: 'regional' }, // nose east, north band west
    { x: -18, z: 357.5, rotY: -Math.PI / 2, type: 'narrow' }, // nose west, north band east
    { x: -30, z: 382.5, rotY: Math.PI / 2, type: 'business' }, // nose east, south band
  ],
};
export const AIRPORT_2_RUNWAY = { ...AIRPORT_2.strip };
// Static parked JETS at the MAIN airport too — exactly 3 (plus the
// flyable jet at (182,−150) = 4 jets visible). Apron stand band
// between runway edge (z −156) and terminal walkway (z −173) is
// 17 m deep; stands at z −164.5 with span along Z (widest jet
// z −171.3..−157.7) clear both. Jets are 14.2 m long: x 117.5/133
// on the west apron piece (x 110..141, extents 110.4..124.6 and
// 125.9..140.1), x 163 on the east piece (155.9..170.1), clear of
// the link-road gap (x 141..149), hangar (x 177..187) and tower.
export const AIRPORT_1_PARKED_PLANES = [
  { x: 117.5, z: -164.5, rotY: Math.PI / 2, type: 'narrow' }, // nose east
  { x: 133, z: -164.5, rotY: -Math.PI / 2, type: 'regional' }, // nose west
  { x: 163, z: -164.5, rotY: Math.PI / 2, type: 'business' }, // nose east
];
// R31 parked-jet models: real Vinish passenger jets (CC BY 4.0,
// credited in CREDITS.md), recoloured white/green, decimated +
// scaled copies. Unbranded, no textures. Dims measured from the
// delivered GLBs (length along Z, span along X, nose +Z).
export const PARKED_JET_TYPES = {
  narrow: { file: 'assets/vehicles/vinish-jet-narrow-dec.glb', length: 14.20, span: 13.67, height: 4.46 },
  regional: { file: 'assets/vehicles/vinish-jet-regional-dec.glb', length: 14.21, span: 12.38, height: 4.19 },
  business: { file: 'assets/vehicles/vinish-jet-business-dec.glb', length: 14.21, span: 13.41, height: 4.62 },
};
export const PARKED_PLANE_GLB_FILES = Object.values(PARKED_JET_TYPES).map((t) => t.file);
// Back-compat single-file/dims exports (widest parked jet).
export const PARKED_PLANE_GLB_FILE = PARKED_JET_TYPES.narrow.file;
export const PARKED_PLANE_DIMS = { length: 14.21, span: 13.67, height: 4.62 };

// R28D owner addition: houses near South Airport, a little distance
// away — east strip between apron (x ≤ −3) and forest (x ≥ 20),
// fronts facing west to a footpath off the apron/link road. Real
// GLBs already in sw.js CORE (R27): lowpoly villa/townhouse
// (lowpoly.download royalty-free, no textures). Min distance:
// 57 m from runway east edge (x −54), 8.3 m from apron edge,
// outside the N–S approach corridor (x −78..−42), link road,
// forest and its entrance (x 103..107). Collider half-extents are
// the scaled GLB footprints at rotY π/2.
export const AIRPORT_2_HOUSES = [
  { file: 'assets/ets2/lowpoly-villa.glb', x: 10, z: 346, rotY: Math.PI / 2, scale: 0.7, hx: 4.7, hz: 5.6, h: 5.9 },
  { file: 'assets/ets2/lowpoly-townhouse.glb', x: 10, z: 362, rotY: Math.PI / 2, scale: 0.62, hx: 3.1, hz: 3.6, h: 10.3 },
  { file: 'assets/ets2/lowpoly-villa.glb', x: 10, z: 378, rotY: Math.PI / 2, scale: 0.7, hx: 4.7, hz: 5.6, h: 5.9 },
  { file: 'assets/ets2/lowpoly-townhouse.glb', x: 10, z: 394, rotY: Math.PI / 2, scale: 0.62, hx: 3.1, hz: 3.6, h: 10.3 },
];

// ---- R31 AIRPORT DESIGN 1: terminal GLBs + flow ---------------------
// Real Vinish airport-terminal pack (CC BY 4.0, no login, no logos /
// no text on any screen — blank bars only):
// https://vinish.dev/free-3d-models/airport-terminal
// Delivered sizes are Blender-measured world bboxes (metres, base
// y=0, front +Z); tris are the delivered GLB counts (no decimation
// needed — the heaviest is the 5,472-tri scanner). Files live in
// assets/airport/ with the CC BY credit stamped into each GLB's
// asset.copyright (see CREDITS.md). All 11 are placed by
// buildAirDestinations (interior props + A1 jet bridges); the
// moving walkway (12th model) is NOT used — no room for a
// travelator in a 30 m hall.
//   R31 MALL (owner refs 6 Dec 01:27 PKT — multi-level mall interior):
//   the hall grows a mall layer WITHOUT moving the east/west doors or
//   any flow rect (the R31 lane + flow harness stays green): a real
//   Vinish Mall Escalator (4 m rise, steps stripped in Blender so the
//   game drives its own animated steps) climbs the north wall to a
//   gallery deck (y 4.0) with a gifts shop; a real Vinish Passenger
//   Elevator Car travels in a procedural glass shaft between ground
//   and gallery; food court (south wall) + flower/gift island kiosk
//   + self-service corner; 15 terminal people (12 static + 3 walking,
//   outfits dealt from the NPC clothing decks); forecourt drop-off
//   road + island + flags outside the east door. The two self
//   check-in kiosks move from the north wall (the escalator now runs
//   there) to the south-east self-service corner by the flight board.
//   No Dubai / Duty Free branding anywhere (generic shop names only).
export const AIRPORT_TERMINAL_GLB_FILES = [
  'assets/airport/airport-check-in-desk.glb',
  'assets/airport/self-check-in-kiosk.glb',
  'assets/airport/airport-gate-podium.glb',
  'assets/airport/airport-gate-seating-row.glb',
  'assets/airport/baggage-carousel.glb',
  'assets/airport/bag-x-ray-scanner.glb',
  'assets/airport/walk-through-metal-detector.glb',
  'assets/airport/automatic-boarding-gate.glb',
  'assets/airport/queue-stanchion-set.glb',
  'assets/airport/flight-information-board.glb',
  'assets/airport/passenger-boarding-bridge.glb',
];
// Per-model delivered size (x = width, z = depth, h = height, nose/
// front +Z). The jet bridge runs +X from its rotunda (x -1.44) to
// its cab (x 16.75): 18.19 m long, tunnel underside ~2.5 m — it
// clears the A1 walkway (pedestrians ~1.8 m) and is the EXACT
// terminal-face-to-stand distance at A1 (z -182.5 -> -164.75 vs
// fuselage side -165.5). Blender-measured 6 Dec 2026.
export const AIRPORT_TERMINAL_GLB_DIMS = {
  'assets/airport/airport-check-in-desk.glb': { x: 2.46, z: 0.96, h: 2.35, tris: 1394 },
  'assets/airport/self-check-in-kiosk.glb': { x: 0.64, z: 0.60, h: 1.52, tris: 666 },
  'assets/airport/airport-gate-podium.glb': { x: 2.34, z: 1.38, h: 2.70, tris: 1496 },
  'assets/airport/airport-gate-seating-row.glb': { x: 2.40, z: 0.60, h: 0.91, tris: 3232 },
  'assets/airport/baggage-carousel.glb': { x: 6.80, z: 2.80, h: 2.50, tris: 1652 },
  'assets/airport/bag-x-ray-scanner.glb': { x: 3.80, z: 1.50, h: 1.50, tris: 5472 },
  'assets/airport/walk-through-metal-detector.glb': { x: 1.04, z: 0.68, h: 2.30, tris: 1540 },
  'assets/airport/automatic-boarding-gate.glb': { x: 1.00, z: 1.42, h: 1.51, tris: 1906 },
  'assets/airport/queue-stanchion-set.glb': { x: 2.74, z: 1.54, h: 0.98, tris: 2792 },
  'assets/airport/flight-information-board.glb': { x: 2.50, z: 0.70, h: 3.00, tris: 518 },
  'assets/airport/passenger-boarding-bridge.glb': { x: 18.19, z: 3.22, h: 6.88, tris: 4580 },
};
// A2 terminal interior props. Hall interior x -42.7..-13.3,
// z 365.3..374.7; player path runs east door (z 368..371) ->
// check-in (north wall) -> security (mid-hall) -> gate lounge
// (west) -> west door. rotY 0 = model front faces +z (south, into
// the hall); -PI/2 = faces -x (west). hx/hz = collider half extents
// (player radius 0.45); collider:false = walk-through visual only
// (the e-gate lane is ~0.4 m and the detector arch ~0.7 m — both
// narrower than the player, so they carry NO collider and the
// player walks through the flaps/arch like a real gate).
export const A2_INTERIOR_PROPS = [
  { key: 'desk1', file: 'assets/airport/airport-check-in-desk.glb', x: -38, z: 366.4, rotY: 0, hx: 1.3, hz: 0.6, maxY: 2.4 },
  { key: 'desk2', file: 'assets/airport/airport-check-in-desk.glb', x: -34, z: 366.4, rotY: 0, hx: 1.3, hz: 0.6, maxY: 2.4 },
  { key: 'desk3', file: 'assets/airport/airport-check-in-desk.glb', x: -30, z: 366.4, rotY: 0, hx: 1.3, hz: 0.6, maxY: 2.4 },
  { key: 'kiosk1', file: 'assets/airport/self-check-in-kiosk.glb', x: -18.6, z: 373.6, rotY: 0, hx: 0.4, hz: 0.4, maxY: 1.6 },
  { key: 'kiosk2', file: 'assets/airport/self-check-in-kiosk.glb', x: -15.5, z: 373.6, rotY: 0, hx: 0.4, hz: 0.4, maxY: 1.6 },
  { key: 'board', file: 'assets/airport/flight-information-board.glb', x: -14.2, z: 372.5, rotY: -Math.PI / 2, hx: 0.4, hz: 1.3, maxY: 3.0 },
  { key: 'scanner', file: 'assets/airport/bag-x-ray-scanner.glb', x: -21, z: 373.4, rotY: Math.PI, hx: 2.0, hz: 0.85, maxY: 1.5 },
  { key: 'detector', file: 'assets/airport/walk-through-metal-detector.glb', x: -16.8, z: 373.4, rotY: Math.PI, collider: false },
  { key: 'carousel', file: 'assets/airport/baggage-carousel.glb', x: -33, z: 373.1, rotY: 0, hx: 3.5, hz: 1.5, maxY: 2.5 },
  { key: 'podium', file: 'assets/airport/airport-gate-podium.glb', x: -41.6, z: 372.4, rotY: -Math.PI / 2, hx: 0.8, hz: 1.2, maxY: 2.7 },
  { key: 'gate', file: 'assets/airport/automatic-boarding-gate.glb', x: -41.6, z: 369.5, rotY: Math.PI / 2, collider: false },
  { key: 'seats1', file: 'assets/airport/airport-gate-seating-row.glb', x: -38.8, z: 372.6, rotY: -Math.PI / 2, hx: 0.4, hz: 1.3, maxY: 1.0 },
  { key: 'seats2', file: 'assets/airport/airport-gate-seating-row.glb', x: -38.8, z: 370.4, rotY: -Math.PI / 2, hx: 0.4, hz: 1.3, maxY: 1.0 },
  { key: 'stanchions1', file: 'assets/airport/queue-stanchion-set.glb', x: -36, z: 368.0, rotY: 0, hx: 1.4, hz: 0.8, maxY: 1.0 },
  { key: 'stanchions2', file: 'assets/airport/queue-stanchion-set.glb', x: -31, z: 368.0, rotY: 0, hx: 1.4, hz: 0.8, maxY: 1.0 },
];
// A1 jet bridges (real GLB): rotunda at the terminal south face
// (z -182.5), tunnel due south (+z after rotY -PI/2) to the stand.
// Bridge local +X (rotunda -1.44 .. cab 16.75) maps to world z
// -183.94 .. -165.75; fuselage side is z -165.5 (stand z -164.5,
// radius ~1) — the cab stops 0.25 m short of the fuselage.
export const A1_JET_BRIDGES = [
  // x = the FRONT DOOR near the nose (not the fuselage mid-point:
  // the GLB drive leg sits ~65% along the tunnel, so a mid-point
  // bridge would plant the leg through the wing; at the nose door
  // the leg is 3.5+ m clear of the wing chord). Narrow nose E ->
  // door x ~121, regional nose W -> ~128, business nose E -> ~168.
  { stand: 'narrow', x: 121, z: -182.5, rotY: -Math.PI / 2 },
  { stand: 'regional', x: 128, z: -182.5, rotY: -Math.PI / 2 },
  { stand: 'business', x: 168, z: -182.5, rotY: -Math.PI / 2 },
];
// ---- R31 MALL: escalator + lift GLBs -------------------------------
// Vinish elevators-and-escalators pack (CC BY 4.0, no login):
// https://vinish.dev/free-3d-models/elevators-and-escalators
// Mall Escalator: Blender-measured 11.73 x 5.16 x 1.8 m, 10,154 tris
// as delivered; the delivered file's step faces (Tread +
// Paint_Yellow, 3,737 tris) were stripped in Blender
// (strip-escalator-steps.py) into mall-escalator-nosteps.glb
// (6,417 tris) so the game drives its own animated steps in the
// empty channel — the truss, glass sides, handrails, landings and
// upper floor are untouched. Step band (local coords, base y=0):
// from (-1.2, 0.15) to (8.1, 4.02), slope length ~10.07 m.
// Passenger Elevator Car: 2.14 x 3.84 x 1.54 m, 4,122 tris, doors
// slid open, lit button panel + mirror inside. Both files carry the
// CC BY credit in asset.copyright (see CREDITS.md). The Escalator
// Pair (21,052 tris, 5 m rise — too tall for the 9 m hall) and the
// Panoramic Glass Elevator (2.8 m wide — too wide for the shaft
// spot) were downloaded, measured and NOT used.
export const AIRPORT_MALL_GLB_FILES = [
  'assets/airport/mall-escalator-nosteps.glb',
  'assets/airport/passenger-elevator-car.glb',
];
export const AIRPORT_MALL_GLB_DIMS = {
  'assets/airport/mall-escalator-nosteps.glb': { x: 11.73, z: 1.8, h: 5.16, tris: 6417 },
  'assets/airport/passenger-elevator-car.glb': { x: 2.14, z: 1.54, h: 3.84, tris: 4122 },
};
// Mall Escalator placement (world): holder origin at (-26.3, 0,
// 366.4), rotY 0 — local +X ascends, so the bottom landing sits
// west (x -28.5, by the check-in desks) and the top landing east
// (x -16.77, y 4.0) by the gallery + lift. North band z 365.5..
// 367.3 (0.2 m off the north wall, clear of the check-in rect and
// the z 369.5 player lane). Steps: 16 instanced steps, 0.63 m apart
// on the slope, 0.5 m/s.
export const A2_ESCALATOR = {
  file: 'assets/airport/mall-escalator-nosteps.glb',
  x: -26.3, z: 366.4, rotY: 0,
  slope: { x0: -1.2, y0: 0.15, x1: 8.1, y1: 4.02 },
  steps: 16, stepSpacing: 0.63, stepSpeed: 0.5,
  colliders: [
    { minX: -28.5, maxX: -23.2, minZ: 365.5, maxZ: 367.3, maxY: 1.9 },
    { minX: -23.2, maxX: -18.0, minZ: 365.5, maxZ: 367.3, maxY: 4.2 },
  ],
};
// Glass lift: procedural shaft (x -15.6..-13.0, z 365.2..367.1,
// top 8.1 m — under the roof curve) at the hall's north-east
// corner; the real car travels y 0 (ground, doors to the hall) <->
// y 4.0 (gallery, doors to the platform + deck). 24 s cycle:
// 4 s dwell ground, 8 s rise, 4 s dwell gallery, 8 s descend.
// The lift is a working visual — the player does not ride it (no
// rideable-lift system exists in the game).
export const A2_LIFT = {
  file: 'assets/airport/passenger-elevator-car.glb',
  carX: -14.3, carZ: 366.15, rotY: 0,
  groundY: 0, galleryY: 4.0, cycleS: 24,
  shaft: { minX: -15.6, maxX: -13.0, minZ: 365.2, maxZ: 367.1, maxY: 8.1 },
};
// Gallery deck (y 4.0, top 4.16 — 6 cm above the escalator's own
// upper floor so the two slabs never z-fight): x -18.2..-15.4
// (clear of the escalator's top glass at x -18.32), z 365.3..367.3.
// The deck is a wall-anchored balcony — no support columns (the
// escalator's own columns carry its upper floor). Gift shop on it.
export const A2_GALLERY = {
  deckY: 4.0, deckTopY: 4.16,
  deck: { minX: -18.2, maxX: -15.4, minZ: 365.3, maxZ: 367.3 },
  shop: { name: 'GALLERY GIFTS', nameUr: 'گیلری تحائف', x: -16.9, z: 365.55 },
};
// Food court (south wall pocket x -29.5..-23, between the carousel
// and the scanner) + island kiosk (open floor, clear of the lane).
export const A2_FOOD_COURT = {
  name: 'FOOD COURT', nameUr: 'کھانے کی جگہ',
  counter: { x: -26.25, z: 374.2, w: 4.5, d: 0.6, h: 1.1 },
  tables: [{ x: -27.5, z: 372.8 }, { x: -24.5, z: 372.8 }],
  chairs: [{ x: -27.5, z: 372.1 }, { x: -24.5, z: 372.1 }],
};
export const A2_ISLAND_KIOSK = {
  name: 'FLOWERS & GIFTS', nameUr: 'پھول اور تحائف',
  x: -17, z: 371.3, r: 1.05, h: 2.78,
};
// Forecourt (east of the terminal): drop-off road along the east
// face + connector to the parking lot, island with 3 flag poles,
// benches + planters on the pavement strip by the face.
export const A2_FORECOURT = {
  road: { minX: -12, maxX: -4, minZ: 360, maxZ: 380 },
  connector: { minX: -8, maxX: -4, minZ: 349, maxZ: 361 },
  island: { minX: -9, maxX: -7, minZ: 366, maxZ: 374 },
  flags: [{ x: -8, z: 368 }, { x: -8, z: 370 }, { x: -8, z: 372 }],
  benches: [{ x: -12.2, z: 367.0 }, { x: -12.2, z: 372.0 }],
  planters: [{ x: -12.2, z: 365.2 }, { x: -12.2, z: 374.2 }],
};
// Terminal crowd — 12 static figures + 3 walkers. All spots were
// checked clear of the z 369.5 lane, every flow-rect centre and
// every prop collider (see check-r31-airport-interior.mjs). x/z are
// floor positions; y = 4.16 on the gallery deck, 0 elsewhere.
// rotY: 0 = facing +z (south), PI = north, -PI/2 = west. sex m/f
// deals outfits from the NPC clothing decks (no two alike).
export const A2_TERMINAL_CROWD = [
  { x: -33.5, z: 367.6, y: 0, rotY: Math.PI, sex: 'm', pose: 'stand' }, // queue at check-in
  { x: -28.8, z: 369.0, y: 0, rotY: 0, sex: 'f', pose: 'stand' }, // queue for security
  { x: -17.3, z: 366.7, y: 4.16, rotY: Math.PI, sex: 'f', pose: 'stand' }, // gallery shop
  { x: -16.2, z: 366.7, y: 4.16, rotY: Math.PI, sex: 'm', pose: 'stand' }, // gallery shop
  { x: -18.6, z: 372.6, y: 0, rotY: 0, sex: 'm', pose: 'stand' }, // kiosk 1 shopper
  { x: -15.5, z: 372.6, y: 0, rotY: 0, sex: 'f', pose: 'stand' }, // kiosk 2 shopper
  { x: -27.5, z: 372.1, y: 0, rotY: 0, sex: 'f', pose: 'sit' }, // food court, seated
  { x: -24.5, z: 372.1, y: 0, rotY: 0, sex: 'm', pose: 'sit' }, // food court, seated
  { x: -38.8, z: 370.4, y: 0, rotY: -Math.PI / 2, sex: 'm', pose: 'sit' }, // gate lounge
  { x: -38.8, z: 372.6, y: 0, rotY: -Math.PI / 2, sex: 'f', pose: 'sit' }, // gate lounge
  { x: -40.3, z: 372.4, y: 0, rotY: -Math.PI / 2, sex: 'm', pose: 'stand' }, // gate staff
  { x: -16.2, z: 369.9, y: 0, rotY: 0, sex: 'f', pose: 'stand' }, // island kiosk shopper
];
// Walking crowd (update-driven): W1 inside the hall on the lane's
// north edge; W2/W3 on the forecourt verge east of the drop-off
// road, opposite directions. axis 'x' = walk along x at fixed z;
// axis 'z' = walk along z at fixed x. Speed 0.9 m/s.
export const A2_TERMINAL_WALKERS = [
  { axis: 'x', fixed: 369.2, from: -38, to: -29, sex: 'm' },
  { axis: 'z', fixed: -2.5, from: 364, to: 376, sex: 'f' },
  { axis: 'z', fixed: -3.5, from: 376, to: 364, sex: 'm' },
];
// A2 parking lot (north of the apron, either side of the link road
// x -32..-24): west bay x -52..-34, east bay x -22..-4, z 338..349.
// Cars face south (+z, rotY 0), 4.4 m long. Runway east edge is
// x -54 (2 m clear of the west bay); houses start x 10 (14 m clear
// of the east bay); footpath x -1..3 is clear.
export const A2_PARKING_CARS = [
  { x: -48, z: 342, color: 0xf2f2ee }, { x: -42, z: 342, color: 0x2a5db0 }, { x: -36, z: 346, color: 0xc02020 },
  { x: -18, z: 342, color: 0xb8bcc0 }, { x: -12, z: 342, color: 0x1a1a1a }, { x: -8, z: 346, color: 0x2a7a3a },
];
// A2 service vehicles (east apron strip, clear of both jet bands
// and the helipad at (-8,382) r 4.5): baggage train runs north-
// south at x -8; fuel truck west of the helipad. Shuttle + police
// use real Vinish GLBs (merged to 1 draw call each, stand-in until
// streamed); baggage train + fuel truck are procedural merged.
export const A2_SERVICE = {
  shuttle: { file: 'assets/vehicles/vinish-bus-minibus-traffic.glb', x: -7, z: 354, rotY: Math.PI },
  police: { file: 'assets/vehicles/vinish-police.glb', x: -7, z: 366, rotY: -Math.PI / 2 },
  baggage: { tug: [-8, 369.5], carts: [[-8, 372.5], [-8, 375.5]] },
  fuelTruck: { x: -16, z: 388, rotY: -Math.PI / 2 },
};
// A1 apron vehicles (parking lot x 156..176, z -206..-194): the
// same shuttle + police GLBs as A2 (shared merged geometry).
export const A1_SERVICE = {
  shuttle: { file: 'assets/vehicles/vinish-bus-minibus-traffic.glb', x: 164, z: -200, rotY: 0 },
  police: { file: 'assets/vehicles/vinish-police.glb', x: 172, z: -200, rotY: 0 },
};
// Boarding stairs (procedural, merged): A1 at the flyable jet's
// nose door, A2 at the business stand's south-side door (the other
// A2 stands have jet bridges). dirZ = the direction the steps
// ascend (toward the fuselage).
export const BOARDING_STAIRS = [
  { airport: 'airport1', x: 170, z: -146, dirZ: -1 },
  { airport: 'airport2', x: -24, z: 385.6, dirZ: -1 },
];
// ---- TERMINAL FLOW (data; logic is createTerminalFlow in
// city-plane.js) ----------------------------------------------------
// entry -> check-in (ticket) -> security -> boarding -> plane.
// Rects are walkable floor the player can actually stand on
// (checked against every collider in the harness). A1 is
// EXTERIOR-ONLY: its terminal (city-newdistricts.js) is still one
// solid collider, so the player queues on the walkway/forecourt
// instead of inside; A2 is a real interior (hollow walls + door
// gaps, this module). Plane step: A1 = the flyable jet (12 m
// boarding radius, same as planeEnterDistance) or any parked stand
// (8.5 m); A2 = any parked stand (8.5 m).
export const AIRPORT_TERMINAL_FLOW = {
  airport1: {
    id: 'airport1', name: 'Airport', exteriorOnly: true,
    steps: [
      { id: 'entry', label: 'Enter the terminal', labelUr: 'ٹرمینل میں داخل ہوں', rect: { minX: 141, maxX: 149, minZ: -181, maxZ: -176 } },
      { id: 'checkin', label: 'Check in — show your ticket', labelUr: 'چیک ان — ٹکٹ دکھائیں', rect: { minX: 126, maxX: 134, minZ: -179, maxZ: -173 } },
      { id: 'security', label: 'Go through security', labelUr: 'سیکیورٹی سے گزریں', rect: { minX: 156, maxX: 164, minZ: -179, maxZ: -173 } },
      { id: 'boarding', label: 'Go to boarding', labelUr: 'بورڈنگ کی طرف جائیں', rect: { minX: 141, maxX: 149, minZ: -173, maxZ: -168 } },
    ],
    plane: { x: 182, z: -150, r: 12, stands: AIRPORT_1_PARKED_PLANES.map((p) => ({ x: p.x, z: p.z })), standR: 8.5 },
  },
  airport2: {
    id: 'airport2', name: 'South Airport', exteriorOnly: false,
    steps: [
      { id: 'entry', label: 'Enter the terminal', labelUr: 'ٹرمینل میں داخل ہوں', rect: { minX: -12.5, maxX: -8.5, minZ: 367.5, maxZ: 371.5 } },
      { id: 'checkin', label: 'Check in — show your ticket', labelUr: 'چیک ان — ٹکٹ دکھائیں', rect: { minX: -39, maxX: -28, minZ: 367.2, maxZ: 368.6 } },
      { id: 'security', label: 'Go through security', labelUr: 'سیکیورٹی سے گزریں', rect: { minX: -29, maxX: -24, minZ: 367, maxZ: 371.5 } },
      { id: 'boarding', label: 'Go to boarding', labelUr: 'بورڈنگ کی طرف جائیں', rect: { minX: -43, maxX: -40.2, minZ: 367.5, maxZ: 371.5 } },
    ],
    plane: { stands: AIRPORT_2.parkedPlanes.map((p) => ({ x: p.x, z: p.z })), standR: 8.5 },
  },
};

// ---- Real-GLB swap slots (W18, Mint CC0) -------------------------------
// file = the delivered path in assets/landmarks/. targetHeight =
// the display height the GLB is normalized to; position = the
// landmark's ground point; rotationY faces it at the strip.
// Slots WITHOUT a real landmark GLB (Kingdom, CN Tower, Eye, Sagrada
// Familia, Gaudi-house — no free download exists) keep their
// procedural build forever.
export const LANDMARK_GLB_SLOTS = {
  'usa-statue': { file: 'assets/landmarks/statue-of-liberty.glb', position: [415, 0, -330], targetHeight: 60, rotationY: -Math.PI / 2, fallbackKind: 'statue-liberty' },
  'usa-artdeco-a': { file: 'assets/landmarks/nyc-art-deco-skyscraper.glb', position: [415, 0, -390], targetHeight: 80, rotationY: 0, fallbackKind: 'skyscraper' },
  'usa-artdeco-b': { file: 'assets/landmarks/nyc-art-deco-skyscraper.glb', position: [408, 0, -315], targetHeight: 55, rotationY: 0, fallbackKind: 'skyscraper' },
  'uk-bigben': { file: 'assets/landmarks/big-ben.glb', position: [-415, 0, -330], targetHeight: 60, rotationY: 0, fallbackKind: 'big-ben' },
  'uk-bridge': { file: 'assets/landmarks/tower-bridge.glb', position: [-340, 0, -305], targetHeight: 14, rotationY: 0, fallbackKind: 'tower-bridge' },
};

// Which slots are swappable (procedural fallback built as a separate
// merged group, so swapGLB can replace it). The rest are bucketed.
export const SWAPPABLE_SLOTS = new Set(Object.keys(LANDMARK_GLB_SLOTS));

/* ================= Small helpers ================= */

function triCount(geo) {
  const n = geo.index ? geo.index.count : geo.attributes.position.count;
  return n / 3;
}

function countSceneTris(scene) {
  let tris = 0;
  scene.traverse((o) => {
    if (o.isMesh && o.geometry) tris += triCount(o.geometry);
  });
  return Math.round(tris);
}

/* ================= Background GLB streaming ================= */


// Stream the landmark GLBs in the background (same pattern as
// preloadBoatGLBs / preloadShipGLBs): each file loads once via the
// shared furniture cache, and onLoad(slotId, scene) fires as it
// lands. Fire-and-forget — a failed/slow load leaves the procedural
// stand-in. The coordinator's index.html hook calls
// world.swapLandmarkGLB(slotId, scene) from onLoad.
export function preloadLandmarkGLBs(onLoad) {
  const cb = typeof onLoad === 'function' ? onLoad : null;
  const loads = [];
  for (const slotId of Object.keys(LANDMARK_GLB_SLOTS)) {
    const slot = LANDMARK_GLB_SLOTS[slotId];
    const p = loadFurnitureGLB(slot.file).then((scene) => {
      if (scene && cb) {
        try { cb(slotId, scene); } catch (e) { /* never break boot */ }
      }
      return scene;
    }).catch(() => null);
    loads.push(p);
  }
  return Promise.all(loads);
}

/* ================= Builder ================= */

/**
 * Build the four destination airfields into the frozen world context
 * (same shape as buildAirstrip: buildRoads / buildBuildings / ...).
 * @param {Object} ctx — frozen ctx (CITY-PLAN.md §4)
 * @returns {{ colliders, destinations, runways, tris, drawCalls,
 *            drawCallsMarginal, meshes, swapGLB, swappedSlots }}
 *   colliders: AABBs { minX, maxX, minZ, maxZ, maxY } — terminal +
 *     every landmark (maxY = real height, for the plane's air
 *     collision). Strips have NO collider (the plane must land on
 *     them; the player walks on them). Palms have none (prop-sized).
 *   swapGLB(slotId, scene): replace a swappable slot's procedural
 *     stand-in with the real GLB (cloned + normalized). Returns
 *     true when it swapped, false when the slot is unknown, already
 *     swapped, or the scene is unusable. Safe to call before the
 *     world builds (no-op) or twice (second call no-ops).
 *   tris / drawCalls: standalone counts; drawCallsMarginal is the
 *     in-game cost (shared-bucket materials cost 0).
 */
export function buildAirDestinations(ctx) {
  const { THREE, group, bucketAdd, xform } = ctx;
  const mats = ctx.mats;
  let tris = 0;
  const bucketMats = new Set();
  const marginalMats = new Set();
  let separateMeshes = 0;
  const colliders = [];
  const cachedGLBs = ctx.cachedGLBs || null;
  // Per-slot live groups (swappable slots only): { holder, swapped }
  const slotGroups = {};
  const swapped = new Set();

  function add(material, geo, matrix, opts, isNewMaterial) {
    bucketAdd(material, geo, matrix, opts || {});
    tris += triCount(geo);
    bucketMats.add(material);
    if (isNewMaterial) marginalMats.add(material);
  }

  // --- New materials (one bucket each = one marginal draw call) ---
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x5a9a8a, roughness: 0.6, metalness: 0.4 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.85, metalness: 0.0 });
  const sandDoubleMat = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.85, metalness: 0.0, side: THREE.DoubleSide });
  const glassBlueMat = new THREE.MeshStandardMaterial({ color: 0x7fb2d9, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.0 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9a4a3a, roughness: 0.85, metalness: 0.0 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8, metalness: 0.0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.35, metalness: 0.8 });
  const mosaicGreenMat = new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.4, metalness: 0.3 }); // R15 W8: Sagrada spire tips (Gaudi mosaic green)
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc02020, roughness: 0.5, metalness: 0.2, emissive: 0x600000 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: 0.75, metalness: 0.3 });
  // R31 Design 1: curved terminal roof shell — white, double-sided
  // so the soffit reads from inside the hall as well as outside.
  const roofShellMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });

  const runwayMat = mats.roadMaterial();
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });

  // --- R31 parked jets: real GLBs, merged once per type ---
  // Each Vinish jet has flat-colour materials and no textures, so
  // every part's material colour is baked to vertex colours and all
  // parts merge into ONE geometry per type: 1 draw call per parked
  // jet, ~4.6-5.0k tris each. Until a type's GLB streams in
  // (furniture cache, fire-and-forget — never a boot block) its
  // stands show a merged jet stand-in of the same footprint;
  // swapParkedPlaneGLB(scene, file) replaces that type in place.
  const parkedPlaneMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.45, metalness: 0.25,
  });
  const parkedHolders = []; // { mesh, x, z, rotY, type, swapped }
  const parkedSwappedTypes = new Set();

  // Merge [{geo, matrix, color}] into one vertex-coloured geometry.
  function mergeColouredParts(parts) {
    let vCount = 0, iCount = 0;
    const geos = [];
    for (const p of parts) {
      const g = p.geo.clone();
      if (p.matrix) g.applyMatrix4(p.matrix);
      if (!g.index) {
        const n = g.attributes.position.count;
        const idx = new Uint32Array(n);
        for (let i = 0; i < n; i++) idx[i] = i;
        g.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      geos.push({ g, color: p.color });
      vCount += g.attributes.position.count;
      iCount += g.index.count;
    }
    const pos = new Float32Array(vCount * 3);
    const nor = new Float32Array(vCount * 3);
    const col = new Float32Array(vCount * 3);
    const idx = new Uint32Array(iCount);
    let vOff = 0, iOff = 0;
    for (const { g, color } of geos) {
      pos.set(g.attributes.position.array, vOff * 3);
      nor.set(g.attributes.normal.array, vOff * 3);
      const n = g.attributes.position.count;
      for (let v = 0; v < n; v++) {
        col[(vOff + v) * 3] = color.r;
        col[(vOff + v) * 3 + 1] = color.g;
        col[(vOff + v) * 3 + 2] = color.b;
      }
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
      vOff += n;
      iOff += src.length;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }

  // Stand-in geometry (jet footprint ~14.2 x 13.7 m, nose +z):
  // white fuselage, green tail/cheatline, twin underwing engines,
  // dark window band, gear. Only shown until the real GLB lands.
  function standInGeometry() {
    const white = new THREE.Color(0xf2f2ee);
    const green = new THREE.Color(0x0b6b34);
    const dark = new THREE.Color(0x14141a);
    const part = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => ({
      geo, color,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)),
    });
    return mergeColouredParts([
      part(new THREE.CylinderGeometry(0.85, 0.55, 11.5, 12).rotateX(Math.PI / 2), white, 0, 2.0, -0.6),
      part(new THREE.ConeGeometry(0.85, 2.2, 12).rotateX(Math.PI / 2), white, 0, 2.0, 6.2),
      part(new THREE.BoxGeometry(6.6, 0.16, 2.0), white, -3.4, 1.7, -0.4, 0, 0.28, 0.06),
      part(new THREE.BoxGeometry(6.6, 0.16, 2.0), white, 3.4, 1.7, -0.4, 0, -0.28, -0.06),
      part(new THREE.CylinderGeometry(0.55, 0.5, 1.9, 10).rotateX(Math.PI / 2), white, -2.6, 1.05, 0.7),
      part(new THREE.CylinderGeometry(0.55, 0.5, 1.9, 10).rotateX(Math.PI / 2), white, 2.6, 1.05, 0.7),
      part(new THREE.CylinderGeometry(0.46, 0.46, 0.15, 10).rotateX(Math.PI / 2), dark, -2.6, 1.05, 1.68),
      part(new THREE.CylinderGeometry(0.46, 0.46, 0.15, 10).rotateX(Math.PI / 2), dark, 2.6, 1.05, 1.68),
      part(new THREE.BoxGeometry(4.6, 0.12, 1.2), white, 0, 2.6, -6.2),
      part(new THREE.BoxGeometry(0.14, 2.2, 1.9), green, 0, 3.6, -6.0, -0.3),
      part(new THREE.BoxGeometry(0.06, 0.28, 9.5), dark, -0.84, 2.35, 0.4),
      part(new THREE.BoxGeometry(0.06, 0.28, 9.5), dark, 0.84, 2.35, 0.4),
      part(new THREE.BoxGeometry(0.06, 0.22, 10.5), green, -0.85, 1.95, 0.2),
      part(new THREE.BoxGeometry(0.06, 0.22, 10.5), green, 0.85, 1.95, 0.2),
      part(new THREE.BoxGeometry(0.22, 1.1, 0.22), dark, -1.2, 0.55, -0.4),
      part(new THREE.BoxGeometry(0.22, 1.1, 0.22), dark, 1.2, 0.55, -0.4),
      part(new THREE.BoxGeometry(0.2, 1.2, 0.2), dark, 0, 0.6, 5.2),
    ]);
  }
  let standInGeo = null;

  function buildStaticPlane(x, z, rotY, type) {
    if (!standInGeo) standInGeo = standInGeometry();
    const mesh = new THREE.Mesh(standInGeo, parkedPlaneMat);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(standInGeo);
    parkedHolders.push({ mesh, x, z, rotY, type: type || 'narrow', swapped: false });
  }

  // Merge a whole GLB scene to one vertex-coloured geometry, centred
  // x/z, base on y=0. Returns null for an unusable scene.
  function mergeGLBGeometry(scene) {
    if (!scene) return null;
    try {
      const src = scene.scene ? scene.scene : scene;
      src.updateMatrixWorld(true);
      const parts = [];
      src.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        const color = (mat && mat.color) ? mat.color : new THREE.Color(0xffffff);
        parts.push({ geo: o.geometry, matrix: o.matrixWorld.clone(), color });
      });
      if (!parts.length) return null;
      const geo = mergeColouredParts(parts);
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      geo.computeBoundingBox();
      const size = new THREE.Vector3();
      geo.boundingBox.getSize(size);
      if (!(size.x > 1 && size.z > 1)) return null;
      return geo;
    } catch (e) { return null; }
  }

  // Replace one jet type's stand-ins with its real GLB geometry
  // (merged once, base on the ground, centred on the stand).
  // `file` selects the type; omitted = every unswapped type (old
  // single-model call shape). Safe to call twice or with a bad
  // scene (no-op, returns false).
  function swapParkedPlaneGLB(scene, file) {
    if (!scene) return false;
    try {
      const geo = mergeGLBGeometry(scene);
      if (!geo) return false;
      const targets = parkedHolders.filter((h) => !h.swapped
        && (!file || PARKED_JET_TYPES[h.type].file === file));
      if (!targets.length) return false;
      for (const h of targets) {
        h.mesh.geometry = geo;
        h.swapped = true;
        parkedSwappedTypes.add(h.type);
      }
      tris += triCount(geo) * targets.length;
      return true;
    } catch (e) { return false; }
  }

  // R28D airport houses: same merged-GLB pattern as parked planes.
  const houseHolders = []; // { mesh, file, swapped }
  let houseStandInGeo = null;
  function houseStandInGeometry() {
    if (houseStandInGeo) return houseStandInGeo;
    const wall = new THREE.Color(0xe8dcc8);
    const roof = new THREE.Color(0x9a4a3a);
    const part = (geo, color, x, y, z) => ({
      geo, color,
      matrix: new THREE.Matrix4().makeTranslation(x, y, z),
    });
    houseStandInGeo = mergeColouredParts([
      part(new THREE.BoxGeometry(12, 6, 10), wall, 0, 3, 0),
      part(new THREE.CylinderGeometry(7.5, 7.5, 12.6, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), roof, 0, 7.4, 0),
    ]);
    return houseStandInGeo;
  }
  function swapHouseGLB(file, scene) {
    const targets = houseHolders.filter((h) => h.file === file && !h.swapped);
    if (!targets.length) return false;
    const geo = mergeGLBGeometry(scene);
    if (!geo) return false;
    for (const h of targets) { h.mesh.geometry = geo; h.swapped = true; }
    tris += triCount(geo) * targets.length;
    return true;
  }

  // Parked-jet solid from the real GLB dims of its type (~14.2 m
  // long): rotY ±π/2 → nose along X, span along Z.
  function parkedPlaneCollider(p) {
    const dims = PARKED_JET_TYPES[p.type] || PARKED_PLANE_DIMS;
    const alongX = Math.abs(Math.sin(p.rotY)) > 0.5;
    const hx = alongX ? dims.length / 2 + 0.3 : dims.span / 2 + 0.3;
    const hz = alongX ? dims.span / 2 + 0.3 : dims.length / 2 + 0.3;
    return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, maxY: dims.height };
  }

  // Resolve one cached GLB scene: the harness passes ctx.cachedGLBs;
  // the live game reads the shared furniture cache (same fallback
  // pattern as city-roads / city-parked / city-mosque).
  function cachedScene(file) {
    if (cachedGLBs && cachedGLBs[file]) return cachedGLBs[file];
    try { return getCachedFurnitureGLB(file); } catch (e) { return null; }
  }

  // --- R31 Design 1: terminal GLB placement ------------------------
  // placeTerminalGLB(file, x, z, rotY, scale, centre): clone a
  // cached scene into a holder at (x, 0, z), or stream it in the
  // background and place it the moment it lands (furniture cache —
  // never a boot block). centre=true centres the bbox on (x, z)
  // (interior props, like the furniture convention); centre=false
  // keeps the model's own origin (the jet bridge: its rotunda sits
  // ON the origin and the tunnel runs +X from there). Base is
  // always on y=0. Returns { file, x, z, rotY, scale, placed }.
  const terminalGLBHolders = [];
  function placeTerminalGLB(file, x, z, rotY, scale, centre) {
    const rec = { file, x, z, rotY, scale: scale || 1, placed: false, holder: null };
    terminalGLBHolders.push(rec);
    const place = (scene) => {
      if (!scene || rec.placed) return false;
      try {
        const src = scene.scene ? scene.scene : scene;
        const clone = src.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        box.getSize(size);
        if (!(size.y > 0)) return false;
        const center = new THREE.Vector3();
        box.getCenter(center);
        const holder = new THREE.Group();
        holder.position.set(x, 0, z);
        holder.rotation.y = rotY || 0;
        if (centre === false) {
          clone.position.set(0, -box.min.y * rec.scale, 0);
        } else {
          clone.position.set(-center.x * rec.scale, -box.min.y * rec.scale, -center.z * rec.scale);
        }
        clone.scale.setScalar(rec.scale);
        clone.traverse((o) => {
          if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });
        holder.add(clone);
        group.add(holder);
        rec.placed = true;
        rec.holder = holder;
        separateMeshes += 1;
        tris += countSceneTris(clone);
        return true;
      } catch (e) { return false; }
    };
    const cached = cachedScene(file);
    if (cached) {
      place(cached);
    } else {
      try {
        loadFurnitureGLB(file)
          .then((scene) => { if (scene) place(scene); })
          .catch(() => null);
      } catch (e) { /* unplaced until streamed — hall stays usable */ }
    }
    return rec;
  }

  // --- R31 MALL: escalator + lift GLB placement -------------------
  // Same streaming pattern as placeTerminalGLB, but a SEPARATE
  // holders array — the R31 harness asserts terminalPropsTotal ===
  // 18, and the mall GLBs must not disturb it. centre=false keeps
  // the model's own origin (escalator: bottom landing at local -X;
  // lift car: centred already). onPlaced(rec) fires with the holder
  // once the clone lands (sync when cached) so the caller can hang
  // animated parts (escalator steps, lift travel) off it.
  const mallGLBHolders = []; // { file, x, z, rotY, placed, holder }
  function placeMallGLB(file, x, z, rotY, onPlaced) {
    const rec = { file, x, z, rotY: rotY || 0, placed: false, holder: null };
    mallGLBHolders.push(rec);
    const place = (scene) => {
      if (!scene || rec.placed) return false;
      try {
        const src = scene.scene ? scene.scene : scene;
        const clone = src.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        box.getSize(size);
        if (!(size.y > 0)) return false;
        const holder = new THREE.Group();
        holder.position.set(x, 0, z);
        holder.rotation.y = rec.rotY;
        clone.position.set(0, -box.min.y, 0);
        clone.traverse((o) => {
          if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });
        holder.add(clone);
        group.add(holder);
        rec.placed = true;
        rec.holder = holder;
        separateMeshes += 1;
        tris += countSceneTris(clone);
        if (typeof onPlaced === 'function') { try { onPlaced(rec); } catch (e) { /* animation hook is best-effort */ } }
        return true;
      } catch (e) { return false; }
    };
    const cached = cachedScene(file);
    if (cached) {
      place(cached);
    } else {
      try {
        loadFurnitureGLB(file)
          .then((scene) => { if (scene) place(scene); })
          .catch(() => null);
      } catch (e) { /* unplaced until streamed — hall stays usable */ }
    }
    return rec;
  }

  // --- R31 Design 1: shuttle + police car (merged GLB vehicles) ---
  // Vinish Minibus (traffic variant, 5,381 tris, 0 textures) and
  // Vinish Police Car (2,704 tris, 0 textures) merge to ONE
  // vertex-coloured geometry each (1 draw call per vehicle, shared
  // by both airports). A procedural stand-in of the same footprint
  // shows until the GLB streams (same pattern as the parked jets).
  const vehicleHolders = []; // { mesh, file, kind, swapped }
  const vehicleGeos = {}; // file -> merged geometry (shared)
  function vehicleStandInGeometry(kind) {
    const white = new THREE.Color(0xf2f2ee);
    const black = new THREE.Color(0x1a1a1a);
    const dark = new THREE.Color(0x14141a);
    const blue = new THREE.Color(0x2a5db0);
    const red = new THREE.Color(0xc02020);
    const part = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => ({
      geo, color,
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)),
    });
    const wheelGeo = () => new THREE.CylinderGeometry(0.36, 0.36, 0.25, 10).rotateZ(Math.PI / 2);
    if (kind === 'police') {
      return mergeColouredParts([
        part(new THREE.BoxGeometry(1.84, 0.7, 4.9), white, 0, 0.75, 0),
        part(new THREE.BoxGeometry(1.7, 0.55, 2.2), dark, 0, 1.35, -0.2),
        part(new THREE.BoxGeometry(1.86, 0.5, 1.4), black, 0, 0.72, 1.6),
        part(new THREE.BoxGeometry(1.86, 0.5, 1.2), black, 0, 0.72, -1.7),
        part(new THREE.BoxGeometry(0.7, 0.18, 0.5), red, -0.42, 1.72, -0.2),
        part(new THREE.BoxGeometry(0.7, 0.18, 0.5), blue, 0.42, 1.72, -0.2),
        part(wheelGeo(), dark, -0.85, 0.36, 1.45), part(wheelGeo(), dark, 0.85, 0.36, 1.45),
        part(wheelGeo(), dark, -0.85, 0.36, -1.35), part(wheelGeo(), dark, 0.85, 0.36, -1.35),
      ]);
    }
    // shuttle minibus: white body, blue stripe, dark glass band.
    return mergeColouredParts([
      part(new THREE.BoxGeometry(2.5, 1.7, 6.9), white, 0, 1.25, 0),
      part(new THREE.BoxGeometry(2.52, 0.5, 6.0), blue, 0, 1.05, 0),
      part(new THREE.BoxGeometry(2.3, 0.7, 5.6), dark, 0, 2.15, -0.2),
      part(new THREE.BoxGeometry(2.52, 0.3, 1.2), dark, 0, 0.95, 2.9),
      part(wheelGeo(), dark, -1.15, 0.36, 2.4), part(wheelGeo(), dark, 1.15, 0.36, 2.4),
      part(wheelGeo(), dark, -1.15, 0.36, -2.4), part(wheelGeo(), dark, 1.15, 0.36, -2.4),
    ]);
  }
  function buildVehicle(file, kind, x, z, rotY) {
    const mesh = new THREE.Mesh(vehicleStandInGeometry(kind), parkedPlaneMat);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    vehicleHolders.push({ mesh, file, kind, swapped: false });
  }
  function swapVehicleGLB(scene, file) {
    const targets = vehicleHolders.filter((h) => h.file === file && !h.swapped);
    if (!targets.length || !scene) return false;
    if (!vehicleGeos[file]) {
      const geo = mergeGLBGeometry(scene);
      if (!geo) return false;
      vehicleGeos[file] = geo;
    }
    for (const h of targets) {
      h.mesh.geometry = vehicleGeos[file];
      h.swapped = true;
    }
    tris += triCount(vehicleGeos[file]) * targets.length;
    return true;
  }
  function streamVehicles() {
    for (const file of [...new Set(vehicleHolders.map((h) => h.file))]) {
      const cached = cachedScene(file);
      if (cached) {
        swapVehicleGLB(cached, file);
      } else {
        try {
          loadFurnitureGLB(file)
            .then((scene) => { if (scene) swapVehicleGLB(scene, file); })
            .catch(() => null);
        } catch (e) { /* stand-ins stay — safe fallback */ }
      }
    }
  }

  // --- R31 Design 1: procedural jet bridges / stairs / apron kit --
  // One merged vertex-coloured mesh per kit (1 draw call each).
  // Parts are built in WORLD coords (mesh at the origin); colours
  // are flat, so they merge through mergeColouredParts + parkedPlaneMat.
  function cpart(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    return {
      geo, color: new THREE.Color(color),
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)),
    };
  }
  // A2 jet bridges: tunnel (y 2.6..3.6, clearance for walkers) from
  // the terminal face to a stand's fuselage side, rotunda column at
  // the terminal end, cab at the jet end, drive leg mid-span.
  // bridges: [{ x, zFace, zJet }] — tunnel runs along Z.
  function buildProceduralBridges(bridges) {
    if (!bridges.length) return null;
    const lightGrey = 0xdfe3e6, white = 0xf2f2ee, dark = 0x14141a, blueGrey = 0x7fb2d9;
    const parts = [];
    for (const b of bridges) {
      const zMid = (b.zFace + b.zJet) / 2;
      const len = Math.abs(b.zJet - b.zFace);
      parts.push(cpart(new THREE.BoxGeometry(2.2, 1.0, len), lightGrey, b.x, 3.1, zMid));
      parts.push(cpart(new THREE.BoxGeometry(0.06, 0.5, len - 0.6), dark, b.x - 1.12, 3.2, zMid));
      parts.push(cpart(new THREE.BoxGeometry(0.06, 0.5, len - 0.6), dark, b.x + 1.12, 3.2, zMid));
      parts.push(cpart(new THREE.BoxGeometry(1.6, 2.6, 1.6), white, b.x, 1.3, b.zFace));
      parts.push(cpart(new THREE.BoxGeometry(2.4, 1.2, 1.6), blueGrey, b.x, 3.1, b.zJet));
      // Drive leg near the cab end (beside the fuselage door), NOT
      // mid-span: mid-span is under the wing.
      const legZ = b.zJet + (b.zFace > b.zJet ? 0.8 : -0.8);
      parts.push(cpart(new THREE.BoxGeometry(0.5, 2.6, 0.5), dark, b.x, 1.3, legZ));
      parts.push(cpart(new THREE.BoxGeometry(0.9, 0.5, 0.9), dark, b.x, 0.25, legZ));
      colliders.push({ minX: b.x - 0.8, maxX: b.x + 0.8, minZ: b.zFace - 0.8, maxZ: b.zFace + 0.8, maxY: 2.6 });
      colliders.push({ minX: b.x - 0.3, maxX: b.x + 0.3, minZ: legZ - 0.3, maxZ: legZ + 0.3, maxY: 2.6 });
    }
    const mesh = new THREE.Mesh(mergeColouredParts(parts), parkedPlaneMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    return mesh;
  }
  // Boarding stairs: 4 steps + platform + handrails + legs, rising
  // 0.55 m per step toward the fuselage (dirZ = +1 ascends +z).
  function buildBoardingStairs(list) {
    if (!list.length) return null;
    const grey = 0xd8dce0, yellow = 0xd8a928, dark = 0x14141a;
    const parts = [];
    for (const s of list) {
      const step = 0.45;
      for (let i = 0; i < 4; i++) {
        parts.push(cpart(new THREE.BoxGeometry(1.6, 0.25, 0.5), grey, s.x, 0.55 + i * 0.55, s.z + s.dirZ * i * step));
      }
      const pz = s.z + s.dirZ * 4 * step;
      parts.push(cpart(new THREE.BoxGeometry(1.6, 0.2, 1.0), grey, s.x, 2.3, pz));
      parts.push(cpart(new THREE.BoxGeometry(0.06, 0.06, 2.4), yellow, s.x - 0.8, 3.1, s.z + s.dirZ * 1.1));
      parts.push(cpart(new THREE.BoxGeometry(0.06, 0.06, 2.4), yellow, s.x + 0.8, 3.1, s.z + s.dirZ * 1.1));
      parts.push(cpart(new THREE.BoxGeometry(0.15, 2.3, 0.15), dark, s.x - 0.7, 1.15, pz));
      parts.push(cpart(new THREE.BoxGeometry(0.15, 2.3, 0.15), dark, s.x + 0.7, 1.15, pz));
      parts.push(cpart(new THREE.BoxGeometry(0.5, 0.5, 0.5), dark, s.x - 0.6, 0.25, s.z));
      parts.push(cpart(new THREE.BoxGeometry(0.5, 0.5, 0.5), dark, s.x + 0.6, 0.25, s.z));
      colliders.push({ minX: s.x - 0.9, maxX: s.x + 0.9, minZ: Math.min(s.z, pz) - 0.6, maxZ: Math.max(s.z, pz) + 0.6, maxY: 2.4 });
    }
    const mesh = new THREE.Mesh(mergeColouredParts(parts), parkedPlaneMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    return mesh;
  }
  // Parking cars (A2 lot): one merged mesh, 1 draw call.
  function buildParkingCars(cars) {
    if (!cars.length) return null;
    const dark = new THREE.Color(0x14141a);
    const parts = [];
    const wheelGeo = () => new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10).rotateZ(Math.PI / 2);
    for (const c of cars) {
      const col = new THREE.Color(c.color);
      parts.push(cpart(new THREE.BoxGeometry(1.9, 0.65, 4.4), col, c.x, 0.55, c.z));
      parts.push(cpart(new THREE.BoxGeometry(1.7, 0.55, 2.2), dark, c.x, 1.15, c.z - 0.2));
      for (const [dx, dz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) {
        parts.push(cpart(wheelGeo(), dark, c.x + dx, 0.33, c.z + dz));
      }
      colliders.push({ minX: c.x - 1.1, maxX: c.x + 1.1, minZ: c.z - 2.4, maxZ: c.z + 2.4, maxY: 1.5 });
    }
    const mesh = new THREE.Mesh(mergeColouredParts(parts), parkedPlaneMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    return mesh;
  }
  // Baggage train (tug + 2 carts) and fuel truck: procedural merged.
  function buildServiceVehicles(svc) {
    const white = 0xf2f2ee, dark = 0x14141a, greyBlue = 0x7f9ab0, silver = 0xc8ccd0;
    const parts = [];
    const wheelGeo = () => new THREE.CylinderGeometry(0.3, 0.3, 0.25, 10).rotateZ(Math.PI / 2);
    const [tx, tz] = svc.baggage.tug;
    parts.push(cpart(new THREE.BoxGeometry(1.6, 1.0, 2.2), white, tx, 0.8, tz));
    parts.push(cpart(new THREE.BoxGeometry(1.4, 0.8, 1.2), dark, tx, 1.6, tz - 0.2));
    for (const [dx, dz] of [[-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]]) {
      parts.push(cpart(wheelGeo(), new THREE.Color(dark), tx + dx, 0.3, tz + dz));
    }
    colliders.push({ minX: tx - 0.9, maxX: tx + 0.9, minZ: tz - 1.2, maxZ: tz + 1.2, maxY: 2.0 });
    for (const [cx, cz] of svc.baggage.carts) {
      parts.push(cpart(new THREE.BoxGeometry(1.5, 1.1, 2.0), greyBlue, cx, 0.9, cz));
      parts.push(cpart(new THREE.BoxGeometry(1.5, 0.25, 2.0), silver, cx, 1.55, cz));
      for (const [dx, dz] of [[-0.65, 0.7], [0.65, 0.7], [-0.65, -0.7], [0.65, -0.7]]) {
        parts.push(cpart(wheelGeo(), new THREE.Color(dark), cx + dx, 0.3, cz + dz));
      }
      colliders.push({ minX: cx - 0.85, maxX: cx + 0.85, minZ: cz - 1.1, maxZ: cz + 1.1, maxY: 1.7 });
    }
    // Fuel truck (local nose +Z, rotated by rotY at the mesh level —
    // built in world coords here, so the tank runs along X directly).
    const ft = svc.fuelTruck;
    const bigWheel = () => new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10).rotateX(Math.PI / 2);
    const tankGeo = new THREE.CylinderGeometry(1.0, 1.0, 3.8, 12);
    tankGeo.rotateZ(Math.PI / 2); // axis -> X
    parts.push(cpart(new THREE.BoxGeometry(6.4, 0.5, 2.4), dark, ft.x, 0.7, ft.z));
    parts.push(cpart(tankGeo, silver, ft.x + 0.6, 1.7, ft.z));
    parts.push(cpart(new THREE.BoxGeometry(2.3, 1.6, 1.7), white, ft.x - 2.4, 1.4, ft.z));
    parts.push(cpart(new THREE.BoxGeometry(2.0, 0.7, 0.2), dark, ft.x - 2.4, 1.6, ft.z + 1.15));
    for (const [dx, dz] of [[-2.6, 1.05], [-2.6, -1.05], [0.6, 1.05], [0.6, -1.05], [2.2, 1.05], [2.2, -1.05]]) {
      parts.push(cpart(bigWheel(), new THREE.Color(dark), ft.x + dx, 0.45, ft.z + dz));
    }
    colliders.push({ minX: ft.x - 3.3, maxX: ft.x + 3.3, minZ: ft.z - 1.3, maxZ: ft.z + 1.3, maxY: 2.8 });
    const mesh = new THREE.Mesh(mergeColouredParts(parts), parkedPlaneMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    return mesh;
  }

  // --- GLB placement: normalize by bounding box ---------------------
  // Returns a holder Group with the CLONED scene inside (shared
  // cache is never mutated), scaled uniformly so its height ==
  // the slot's targetHeight, base on the ground at the slot
  // position, or null when the scene is unusable. The Mint files
  // are ~1.9 m tall with the base ~0.95 m below the origin — the
  // bbox math lifts the base to y=0 whatever the file does.
  function makeGLBHolder(slotId, scene) {
    const slot = LANDMARK_GLB_SLOTS[slotId];
    if (!slot || !scene) return null;
    try {
      const src = scene.scene ? scene.scene : scene;
      const clone = src.clone(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (!(size.y > 0)) return null;
      const s = slot.targetHeight / size.y;
      const center = new THREE.Vector3();
      box.getCenter(center);
      const holder = new THREE.Group();
      holder.position.set(slot.position[0], 0, slot.position[2]);
      holder.rotation.y = slot.rotationY || 0;
      clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
      clone.scale.setScalar(s);
      clone.traverse((o) => {
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      holder.add(clone);
      return { holder, tris: countSceneTris(clone) };
    } catch (e) { return null; }
  }

  // A sink collects (material, geo, matrix) parts; the bucket sink
  // merges them into the world buckets at once, the group sink
  // merges them per material into one mesh each (so a swappable
  // landmark is a few meshes that swapGLB can remove wholesale).
  function bucketSink() {
    return {
      add(material, geo, matrix, opts, isNew) { add(material, geo, matrix, opts, isNew); },
      finish() {},
    };
  }
  function groupSink(ox, oz) {
    const byMat = new Map(); // material -> parts[]
    // Parts arrive in WORLD coords (xform); re-base each matrix to
    // landmark-local coords so the holder can sit at (ox, 0, oz)
    // and scale about the landmark's ground point.
    const toLocal = new THREE.Matrix4().makeTranslation(-ox, 0, -oz);
    return {
      add(material, geo, matrix) {
        if (!byMat.has(material)) byMat.set(material, []);
        byMat.get(material).push({ geo, m: toLocal.clone().multiply(matrix) });
      },
      finish(parent) {
        for (const [material, parts] of byMat) {
          const geos = [];
          let vCount = 0, iCount = 0;
          for (const p of parts) {
            const g = p.geo.clone();
            g.applyMatrix4(p.m);
            geos.push(g);
            vCount += g.attributes.position.count;
            iCount += g.index.count;
          }
          const pos = new Float32Array(vCount * 3);
          const nor = new Float32Array(vCount * 3);
          const uv = new Float32Array(vCount * 2);
          const idx = new Uint32Array(iCount);
          let vOff = 0, iOff = 0;
          for (const g of geos) {
            pos.set(g.attributes.position.array, vOff * 3);
            nor.set(g.attributes.normal.array, vOff * 3);
            uv.set(g.attributes.uv.array, vOff * 2);
            const src = g.index.array;
            for (let i = 0; i < src.length; i++) idx[iOff + i] = src[i] + vOff;
            vOff += g.attributes.position.count;
            iOff += src.length;
            g.dispose();
          }
          const merged = new THREE.BufferGeometry();
          merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
          merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          merged.setIndex(new THREE.BufferAttribute(idx, 1));
          const mesh = new THREE.Mesh(merged, material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parent.add(mesh);
          separateMeshes += 1;
          tris += Math.round(iCount / 3);
        }
      },
    };
  }

  // --- Procedural landmark builders (one per kind) ---
  // sink.add(material, geo, matrix, opts?, isNew?) — the bucket sink
  // uses opts/isNew, the group sink ignores them. Heights are the
  // landmark's display height so the collider maxY matches.
  function buildLandmark(lm, sink) {
    const { x, z } = lm;
    const A = (mat, geo, mtx, opts, isNew) => sink.add(mat, geo, mtx, opts, isNew);
    switch (lm.kind) {
      case 'statue-liberty': {
        // Stand-in for the Mint GLB: pedestal + robed figure +
        // crown spikes + torch + tablet. Built at ~20 m natural
        // height; the GROUPED path scales the group to lm.h.
        A(mats.houseWallMats[0], ctx.boxGeo, xform(x, 3, z, 0, 5, 6, 5), { castShadow: true, receiveShadow: true }, false);
        const bodyGeo = new THREE.CylinderGeometry(0.8, 1.4, 7, 10);
        A(copperMat, bodyGeo, xform(x, 6 + 3.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(copperMat, new THREE.SphereGeometry(0.9, 10, 8), xform(x, 6 + 7.6, z, 0, 1, 1, 1), { castShadow: true }, true);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          A(goldMat, new THREE.ConeGeometry(0.14, 0.9, 6),
            xform(x + Math.cos(a) * 0.95, 6 + 8.4, z + Math.sin(a) * 0.95, 0, 1, 1, 1), { castShadow: true }, true);
        }
        A(copperMat, ctx.boxGeo, xform(x + 1.6, 6 + 9.5, z, 0, 0.35, 4.5, 0.35), { castShadow: true }, true);
        A(goldMat, new THREE.ConeGeometry(0.45, 1.4, 8), xform(x + 1.6, 6 + 12.4, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(copperMat, ctx.boxGeo, xform(x - 1.7, 6 + 8.2, z, 0, 0.35, 2.6, 0.35), { castShadow: true }, true);
        A(copperMat, ctx.boxGeo, xform(x - 1.9, 6 + 9.2, z, 0, 0.15, 1.4, 1.0), { castShadow: true }, true);
        break;
      }
      case 'skyscraper': {
        // Stand-in for the Art Deco GLB: stepped tower + setback +
        // roof plant + antenna + lit window strips. Built at lm.h.
        const w = lm.w || 10, d = lm.d || 10, h = lm.h || 24;
        const facade0 = (mats.facadeMats && mats.facadeMats[0]) || mats.houseWallMats[0];
        const facade1 = (mats.facadeMats && mats.facadeMats[1]) || mats.houseWallMats[1];
        A(facade0, ctx.boxGeo, xform(x, h * 0.4, z, 0, w, h * 0.8, d), { castShadow: true, receiveShadow: true }, false);
        A(facade1, ctx.boxGeo, xform(x, h * 0.8 + h * 0.1, z, 0, w * 0.7, h * 0.2, d * 0.7), { castShadow: true }, false);
        A(mats.roofMat, ctx.boxGeo, xform(x, h + 0.4, z, 0, w * 0.5, 0.8, d * 0.5), { castShadow: true }, false);
        A(mats.poleMat, new THREE.CylinderGeometry(0.08, 0.08, 3, 6), xform(x, h + 2.2, z, 0, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 3; i++) {
          A(mats.warmWindowMat, ctx.boxGeo, xform(x, h * (0.25 + i * 0.22), z + d / 2 + 0.06, 0, w * 0.7, 0.5, 0.1), {}, false);
        }
        break;
      }
      case 'big-ben': {
        // Stand-in for the Mint GLB: square clock tower + white
        // clock faces + hands + spire. Built at ~22 m natural
        // height; the GROUPED path scales the group to lm.h.
        const h = 22;
        A(brickMat, ctx.boxGeo, xform(x, h * 0.42, z, 0, 4.5, h * 0.84, 4.5), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, ctx.boxGeo, xform(x, h * 0.84 + 0.9, z, 0, 4.7, 1.8, 4.7), { castShadow: true }, true);
        for (const [dx, dz, ry] of [[0, 2.36, 0], [0, -2.36, Math.PI], [2.36, 0, Math.PI / 2], [-2.36, 0, -Math.PI / 2]]) {
          A(whiteMat, ctx.boxGeo, xform(x + dx, h * 0.72, z + dz, ry, 3.0, 3.0, 0.12), { castShadow: true }, true);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + dx * 1.04, h * 0.72 + 0.5, z + dz * 1.04, ry, 0.12, 0.9, 0.12), {}, false);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + dx * 1.04, h * 0.72, z + dz * 1.04, ry, 0.9, 0.12, 0.12), {}, false);
        }
        A(mats.roofMat, new THREE.ConeGeometry(3.2, 4, 4), xform(x, h * 0.84 + 1.8 + 2, z, Math.PI / 4, 1, 1, 1), { castShadow: true }, false);
        break;
      }
      case 'tower-bridge': {
        // Stand-in for the Mint GLB: two towers + deck + suspension
        // chains. Built at ~14 m natural height (same as the slot).
        const h = 14;
        for (const s of [-1, 1]) {
          const tx = x + s * 7;
          A(brickMat, ctx.boxGeo, xform(tx, h * 0.4, z, 0, 4, h * 0.8, 4), { castShadow: true, receiveShadow: true }, true);
          A(whiteMat, ctx.boxGeo, xform(tx, h * 0.8 + 0.8, z, 0, 4.4, 1.6, 4.4), { castShadow: true }, true);
          A(mats.roofMat, new THREE.ConeGeometry(2.8, 3, 4), xform(tx, h * 0.8 + 1.6 + 1.5, z, Math.PI / 4, 1, 1, 1), { castShadow: true }, false);
        }
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.2, z, 0, 18, 1.2, 5), { castShadow: true }, false);
        A(whiteMat, ctx.boxGeo, xform(x, 2.6, z, 0, 18, 0.5, 5.4), { castShadow: true }, true);
        for (const s of [-1, 1]) {
          const chainGeo = new THREE.CylinderGeometry(0.09, 0.09, 9.5, 6);
          chainGeo.rotateZ(0.5 * s);
          A(darkMat, chainGeo, xform(x + s * 4.5, h * 0.55, z + 2.6, 0, 1, 1, 1), { castShadow: true }, true);
          const chainGeo2 = new THREE.CylinderGeometry(0.09, 0.09, 9.5, 6);
          chainGeo2.rotateZ(0.5 * s);
          A(darkMat, chainGeo2, xform(x + s * 4.5, h * 0.55, z - 2.6, 0, 1, 1, 1), { castShadow: true }, true);
        }
        break;
      }
      case 'london-eye': {
        const r = lm.r || 11;
        const rimGeo = new THREE.TorusGeometry(r, 0.35, 8, 28);
        A(whiteMat, rimGeo, xform(x, r + 1.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.poleMat, new THREE.CylinderGeometry(0.5, 0.5, 1.2, 10), xform(x, r + 1.5, z, Math.PI / 2, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          A(mats.poleMat, ctx.boxGeo, xform(x + Math.cos(a) * (r / 2), r + 1.5 + Math.sin(a) * (r / 2), z, 0, 0.18, r, 0.18), {}, false);
          A(glassBlueMat, ctx.boxGeo, xform(x + Math.cos(a) * r, r + 1.5 + Math.sin(a) * r, z + 0.6, 0, 0.9, 0.9, 0.9), { castShadow: true }, true);
        }
        for (const s of [-1, 1]) {
          A(mats.poleMat, ctx.boxGeo, xform(x + s * 3.2, (r + 1.5) / 2, z, 0, 0.4, r + 1.5, 0.4), { castShadow: true }, false);
        }
        break;
      }
      case 'townhouse': {
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 7;
        A(brickMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        const roofGeo = new THREE.CylinderGeometry(3.6, 3.6, w + 0.6, 3, 1);
        roofGeo.rotateZ(Math.PI / 2);
        roofGeo.rotateX(-Math.PI / 2);
        A(mats.roofMat, roofGeo, xform(x, h + 0.67, z, 0, 1, 0.226, 1), { castShadow: true }, false);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.4, z + d / 2 + 0.05, 0, 1.1, 2.2, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 4, h * 0.62, z + d / 2 + 0.05, 0, 1.4, 1.2, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x + w / 4, h * 0.62, z + d / 2 + 0.05, 0, 1.4, 1.2, 0.1), {}, false);
        break;
      }
      case 'kingdom-tower': {
        // W18 §3.1 spec (no free download exists): real Kingdom
        // Centre, Riyadh — 302.3 m, two wings + podium; the
        // signature is the top: a giant inverted-catenary arch
        // opening through the UPPER third, spanned near the top by
        // a 56 m glass skybridge. Display ~100 m (1:3 scale):
        // solid slab to 65 m, two legs 65..100 m with a 7 m void
        // between them, half-cylinder arch vault over the void,
        // glass skybridge across at ~90 m, podium at the foot.
        // Blue glass curtain wall, pale stone frame + podium.
        const h = lm.h || 100;
        const legW = 6, gapW = 7, depth = 12, totalW = legW * 2 + gapW; // 19
        const slabTop = h * 0.65;
        A(sandMat, ctx.boxGeo, xform(x, slabTop / 2, z, 0, totalW, slabTop, depth), { castShadow: true, receiveShadow: true }, true);
        for (const s of [-1, 1]) {
          A(sandMat, ctx.boxGeo, xform(x + s * (gapW / 2 + legW / 2), slabTop + (h - slabTop) / 2, z, 0, legW, h - slabTop, depth), { castShadow: true }, true);
        }
        // Arch vault: half-cylinder shell over the void, axis along z.
        // thetaStart π/2, length π = the TOP half after rotateX(π/2),
        // so the opening faces down over the void. Double-sided so
        // the arch reads from below as well as from the air.
        const vaultGeo = new THREE.CylinderGeometry(gapW / 2 + 0.4, gapW / 2 + 0.4, depth, 12, 1, true, Math.PI / 2, Math.PI);
        vaultGeo.rotateX(Math.PI / 2);
        A(sandDoubleMat, vaultGeo, xform(x, h - 4, z, 0, 1, 1, 1), { castShadow: true }, true);
        // Skybridge: glass box spanning the void near the top, white frame.
        const bridgeY = slabTop + (h - slabTop) * 0.72;
        A(whiteMat, ctx.boxGeo, xform(x, bridgeY, z, 0, gapW + 2.4, 3.0, 0.6), { castShadow: true }, true);
        A(glassBlueMat, ctx.boxGeo, xform(x, bridgeY, z + 0.4, 0, gapW + 1.2, 2.2, 0.3), {}, true);
        // Blue glass strips on the slab face + podium base.
        A(glassBlueMat, ctx.boxGeo, xform(x, slabTop * 0.5, z + depth / 2 + 0.06, 0, totalW * 0.7, slabTop * 0.8, 0.12), {}, true);
        A(sandMat, ctx.boxGeo, xform(x, 2, z, 0, totalW + 6, 4, depth + 6), { castShadow: true, receiveShadow: true }, true);
        break;
      }
      case 'sand-block': {
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 6;
        A(sandMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        A(mats.roofMat, ctx.boxGeo, xform(x, h + 0.3, z, 0, w + 0.4, 0.6, d + 0.4), { castShadow: true }, false);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, 1.4, z + d / 2 + 0.05, 0, 1.1, 2.4, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 4, h * 0.6, z + d / 2 + 0.05, 0, 1.2, 1.0, 0.1), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x + w / 4, h * 0.6, z + d / 2 + 0.05, 0, 1.2, 1.0, 0.1), {}, false);
        break;
      }
      case 'cn-tower': {
        // W18 §3.2 spec (no free download exists): real CN Tower,
        // Toronto — 553.33 m. Three flared legs + tapering shaft +
        // main pod with dark glass band + SkyPod + needle antenna
        // with red beacon. Display ~120 m (1:4.6 scale).
        const h = lm.h || 120;
        // Legs: tapered cylinders, tilted 12° so the foot splays
        // out to r≈9 and the top meets the shaft at y≈28. The
        // tilt is baked into the geometry (rotateZ), then the
        // geometry is spun to the leg's azimuth — geometry-level
        // rotations compose predictably, unlike Euler guesses.
        for (let i = 0; i < 3; i++) {
          const az = (i / 3) * Math.PI * 2;
          const legGeo = new THREE.CylinderGeometry(1.3, 2.1, 32, 8);
          legGeo.rotateZ(0.21); // top leans toward -x (the centre)
          legGeo.rotateY(az);
          A(whiteMat, legGeo, xform(x + Math.cos(az) * 5.2, 15, z + Math.sin(az) * 5.2, 0, 1, 1, 1), { castShadow: true }, true);
        }
        // Shaft: tapered, y 20..92. Pod: disc y 92..101 + dark
        // glass band. SkyPod y 106..111. Antenna 111..120 + beacon.
        A(whiteMat, new THREE.CylinderGeometry(2.8, 4.5, 72, 12), xform(x, 56, z, 0, 1, 1, 1), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, new THREE.CylinderGeometry(7.5, 6.8, 9, 14), xform(x, 96.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.darkWindowMat, new THREE.CylinderGeometry(7.7, 7.7, 3, 14), xform(x, 97, z, 0, 1, 1, 1), {}, false);
        A(whiteMat, new THREE.CylinderGeometry(3.8, 3.4, 5, 12), xform(x, 108.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(darkMat, new THREE.CylinderGeometry(0.15, 0.5, 9, 8), xform(x, 115.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(redMat, new THREE.SphereGeometry(0.6, 8, 6), xform(x, 120, z, 0, 1, 1, 1), { castShadow: true }, true);
        void h;
        break;
      }
      case 'sagrada-familia': {
        // R15 W8 spec (§4 in r15-w8-notes.md — no free no-sign-in
        // download exists): the real Sagrada Familia, Barcelona —
        // Gaudi's basilica, Latin-cross plan, 18 spires: 12 apostle
        // bell towers (4 per facade), 4 Evangelist towers, the
        // Virgin Mary tower (star) over the apse, and the central
        // Jesus Christ tower, 172.5 m — the world's tallest church.
        // Display ~60 m (1:2.9 scale) so it reads beside the 60 m
        // Statue/Big Ben: the silhouette is the spire forest — a
        // tall central tower with a gold cross, the Mary star, and
        // 12+4 tapering spires with coloured mosaic tips rising
        // from a sandstone nave + transept + rounded apse. Warm
        // sandstone + white + gold + mosaic green/blue/red tips.
        // Built at lm.h directly (like Kingdom/CN), ~1.2k tris.
        const h = lm.h || 60;
        const tipMats = [goldMat, redMat, glassBlueMat, mosaicGreenMat];
        // Plinth + nave (long axis X, Passion facade west toward
        // the strip) + transept + rounded apse (east end).
        A(sandMat, ctx.boxGeo, xform(x, 1, z, 0, 30, 2, 20), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, ctx.boxGeo, xform(x, 8, z, 0, 24, 12, 12), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, ctx.boxGeo, xform(x + 4, 7, z, 0, 10, 10, 20), { castShadow: true, receiveShadow: true }, true);
        A(sandMat, new THREE.CylinderGeometry(5, 5, 10, 12), xform(x + 13, 7, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.roofMat, ctx.boxGeo, xform(x, 14.5, z, 0, 25, 1, 13), { castShadow: true }, false);
        A(mats.roofMat, ctx.boxGeo, xform(x + 4, 12.5, z, 0, 11, 1, 21), { castShadow: true }, false);
        // Rose window on the west (Passion) facade + nave windows.
        const roseGeo = new THREE.CylinderGeometry(2, 2, 0.12, 12);
        roseGeo.rotateZ(Math.PI / 2);
        A(glassBlueMat, roseGeo, xform(x - 12.05, 9, z, 0, 1, 1, 1), {}, true);
        for (const sx of [-8, -3, 3, 8]) {
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + sx, 8, z + 6.05, 0, 1, 4, 0.1), {}, false);
          A(mats.darkWindowMat, ctx.boxGeo, xform(x + sx, 8, z - 6.05, 0, 1, 4, 0.1), {}, false);
        }
        // 12 apostle spires: 4 west (Passion, h 40) + 4 east
        // (Nativity, h 44), tapering cylinders + cone tips +
        // coloured mosaic finials, one colour per spire.
        let tip = 0;
        for (const [ex, eh] of [[-12, 40], [12, 44]]) {
          for (const ez of [-4.5, -1.5, 1.5, 4.5]) {
            A(sandMat, new THREE.CylinderGeometry(0.7, 1.1, eh, 8), xform(x + ex, 2 + eh / 2, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            A(whiteMat, new THREE.ConeGeometry(1.0, 6, 8), xform(x + ex, 2 + eh + 3, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            A(tipMats[tip % 4], new THREE.ConeGeometry(0.5, 2, 6), xform(x + ex, 2 + eh + 7, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
            tip++;
          }
        }
        // 4 Evangelist towers around the crossing (h 40 + tip → 48.5).
        for (const [ex, ez] of [[-2, -6], [-2, 6], [6, -6], [6, 6]]) {
          A(sandMat, new THREE.CylinderGeometry(1.0, 1.5, 40, 10), xform(x + ex, 22, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
          A(whiteMat, new THREE.ConeGeometry(1.4, 5, 10), xform(x + ex, 44.5, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
          A(goldMat, new THREE.ConeGeometry(0.6, 1.5, 6), xform(x + ex, 47.75, z + ez, 0, 1, 1, 1), { castShadow: true }, true);
        }
        // Virgin Mary tower over the apse (h 50 + star → ~54.4).
        A(sandMat, new THREE.CylinderGeometry(1.2, 1.7, 50, 10), xform(x + 13, 27, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(goldMat, new THREE.SphereGeometry(0.9, 8, 6), xform(x + 13, 53.5, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x + 13, 53.5, z, 0, 2.6, 0.25, 0.25), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x + 13, 53.5, z, 0, 0.25, 2.6, 0.25), { castShadow: true }, true);
        // Jesus Christ tower, centre: tapered shaft to 56 + gold
        // 4-armed cross to exactly lm.h (60) — the tallest spire,
        // so the silhouette peaks in the middle like the real one.
        A(whiteMat, new THREE.CylinderGeometry(1.2, 2.0, 54, 12), xform(x, 29, z, 0, 1, 1, 1), { castShadow: true, receiveShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x, 58, z, 0, 0.5, 4, 0.5), { castShadow: true }, true);
        A(goldMat, ctx.boxGeo, xform(x, 58.5, z, 0, 2.4, 0.5, 0.5), { castShadow: true }, true);
        void h;
        break;
      }
      case 'gaudi-house': {
        // Generic Gaudi-STYLE Barcelona townhouse (dressing only —
        // never labelled with a real building's name): warm
        // sandstone walls, mosaic-blue roof band, wavy roof, gold
        // finial, arched door + warm windows facing the strip.
        const w = lm.w || 8, d = lm.d || 6, h = lm.h || 8;
        A(sandMat, ctx.boxGeo, xform(x, h / 2, z, 0, w, h, d), { castShadow: true, receiveShadow: true }, true);
        A(glassBlueMat, ctx.boxGeo, xform(x, h + 0.4, z, 0, w + 0.4, 0.8, d + 0.4), { castShadow: true }, true);
        const roofGeo = new THREE.CylinderGeometry(3.6, 3.6, w + 0.6, 3, 1);
        roofGeo.rotateZ(Math.PI / 2);
        roofGeo.rotateX(-Math.PI / 2);
        A(brickMat, roofGeo, xform(x, h + 1.47, z, 0, 1, 0.226, 1), { castShadow: true }, true);
        A(goldMat, new THREE.SphereGeometry(0.5, 8, 6), xform(x, h + 2.4, z, 0, 1, 1, 1), { castShadow: true }, true);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, 1.4, z, 0, 0.1, 2.4, 1.2), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, h * 0.62, z - d / 4, 0, 0.1, 1.2, 1.2), {}, false);
        A(mats.warmWindowMat, ctx.boxGeo, xform(x - w / 2 - 0.05, h * 0.62, z + d / 4, 0, 0.1, 1.2, 1.2), {}, false);
        break;
      }
      case 'glass-tower': {
        const w = lm.w || 10, d = lm.d || 10, h = lm.h || 24;
        A(glassBlueMat, ctx.boxGeo, xform(x, h * 0.45, z, 0, w, h * 0.9, d), { castShadow: true, receiveShadow: true }, true);
        A(whiteMat, ctx.boxGeo, xform(x, h * 0.9 + 0.5, z, 0, w * 0.7, 1.0, d * 0.7), { castShadow: true }, true);
        A(mats.darkWindowMat, ctx.boxGeo, xform(x, h * 0.15, z + d / 2 + 0.06, 0, w * 0.6, 1.6, 0.1), {}, false);
        break;
      }
      case 'palm': {
        A(mats.trunkMat, new THREE.CylinderGeometry(0.16, 0.24, 3.4, 8), xform(x, 1.7, z, 0, 1, 1, 1), { castShadow: true }, false);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          A(mats.palmLeafMat, ctx.boxGeo, xform(x + Math.cos(a) * 1.1, 3.9, z + Math.sin(a) * 1.1, a, 2.2, 0.08, 0.5), { castShadow: true }, false);
        }
        break;
      }
      default:
        break;
    }
  }

  // Natural (unscaled) height of a procedural stand-in, for the
  // GROUPED path: the group is scaled by lm.h / naturalH so the
  // stand-in matches the slot's display height.
  function naturalHeight(lm) {
    switch (lm.kind) {
      case 'statue-liberty': return 20;
      case 'big-ben': return 22;
      case 'tower-bridge': return 14;
      default: return lm.h || 20; // skyscraper builds at lm.h already
    }
  }

  // Footprint + height of one landmark, for its collider (maxY = the
  // real display height, so the plane's air collision uses it, not
  // a tier default). Palms are prop-sized: no collider.
  function landmarkCollider(lm) {
    switch (lm.kind) {
      case 'statue-liberty': {
        const s = (lm.h || 60) / 20; // built at 20 m, scaled to lm.h
        return { minX: lm.x - 2.5 * s, maxX: lm.x + 2.5 * s, minZ: lm.z - 2.5 * s, maxZ: lm.z + 2.5 * s, maxY: lm.h || 60 };
      }
      case 'skyscraper':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'big-ben': {
        const s = (lm.h || 60) / 22;
        return { minX: lm.x - 2.5 * s, maxX: lm.x + 2.5 * s, minZ: lm.z - 2.5 * s, maxZ: lm.z + 2.5 * s, maxY: lm.h || 60 };
      }
      case 'tower-bridge': {
        const w = 23, d = 20; // 2 towers 18 m apart + deck; GLB at 14 m is 23×20
        return { minX: lm.x - w / 2, maxX: lm.x + w / 2, minZ: lm.z - d / 2, maxZ: lm.z + d / 2, maxY: lm.h || 14 };
      }
      case 'london-eye': {
        const r = lm.r || 11;
        return { minX: lm.x - r, maxX: lm.x + r, minZ: lm.z - 2, maxZ: lm.z + 2, maxY: r * 2 + 1.5 };
      }
      case 'townhouse': case 'sand-block':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'sagrada-familia':
        // Footprint covers the plinth (30×20) + the apse bulge
        // (east to x+18); maxY = the Jesus cross tip (lm.h = 60).
        return { minX: lm.x - 15, maxX: lm.x + 18, minZ: lm.z - 11, maxZ: lm.z + 11, maxY: lm.h || 60 };
      case 'gaudi-house':
        return { minX: lm.x - lm.w / 2, maxX: lm.x + lm.w / 2, minZ: lm.z - lm.d / 2, maxZ: lm.z + lm.d / 2, maxY: lm.h };
      case 'kingdom-tower':
        return { minX: lm.x - 12.5, maxX: lm.x + 12.5, minZ: lm.z - 9, maxZ: lm.z + 9, maxY: lm.h || 100 };
      case 'cn-tower':
        return { minX: lm.x - 10, maxX: lm.x + 10, minZ: lm.z - 10, maxZ: lm.z + 10, maxY: lm.h || 120 };
      default: return null; // palm and friends: no collider
    }
  }

  // --- Build all five destinations ---
  for (const dest of AIR_DESTINATIONS) {
    const S = dest.strip;
    const T = dest.terminal;

    // Runway slab (shared road asphalt, same as the airstrip) + white
    // markings: centreline dashes, threshold keys, edge lines.
    // NORTH–SOUTH strip: length runs along Z, width along X.
    add(runwayMat, ctx.boxGeo, xform(S.cx, 0.04, S.cz, 0, S.width, 0.08, S.length),
      { receiveShadow: true }, true);
    for (let i = 0; i < 8; i++) {
      const zz = S.zMin + 8 + i * 9.5;
      add(paintMat, ctx.boxGeo, xform(S.cx, 0.09, zz, 0, 0.5, 0.02, 4), { receiveShadow: true }, true);
    }
    for (const zz of [S.zMin + 2.5, S.zMax - 2.5]) {
      for (const xx of [S.cx - 3.5, S.cx - 1.2, S.cx + 1.2, S.cx + 3.5]) {
        add(paintMat, ctx.boxGeo, xform(xx, 0.09, zz, 0, 1.5, 0.02, 4), { receiveShadow: true }, true);
      }
    }
    for (const xx of [S.xMin + 0.6, S.xMax - 0.6]) {
      add(paintMat, ctx.boxGeo, xform(xx, 0.09, S.cz, 0, 0.3, 0.02, S.length - 2), { receiveShadow: true }, true);
    }
    // Runway edge lights (warm boxes, same as the airstrip).
    const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    for (let i = 0; i < 5; i++) {
      const zz = S.zMin + 6 + i * ((S.length - 12) / 4);
      for (const xx of [S.xMin + 0.5, S.xMax - 0.5]) {
        add(mats.lampHeadMat, lightGeo, xform(xx, 0.15, zz, 0, 1, 1, 1), {}, false);
      }
    }

    // Terminal: cream walls + roof + dark door facing the strip +
    // city sign (faces the strip so the pilot reads it on approach).
    // Terminals sit EAST (USA/Canada) or WEST (UK/Saudi) of the
    // strip, so the door + sign are on the strip-facing X face:
    // signRotY −π/2 = faces west (door on the west face),
    // +π/2 = faces east (door on the east face).
    const facesWest = dest.signRotY < 0;
    add(mats.houseWallMats[1], ctx.boxGeo,
      xform(T.x, T.h / 2, T.z, 0, T.w, T.h, T.d), { castShadow: true, receiveShadow: true }, false);
    add(mats.roofMat, ctx.boxGeo, xform(T.x, T.h + 0.3, T.z, 0, T.w + 0.6, 0.6, T.d + 0.6), { castShadow: true }, false);
    const doorX = facesWest ? T.x - T.w / 2 - 0.05 : T.x + T.w / 2 + 0.05;
    add(mats.darkWindowMat, ctx.boxGeo, xform(doorX, 1.6, T.z, 0, 0.1, 3.2, 2.4), { castShadow: true }, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX, 3.2, T.z - 4.5, 0, 0.1, 1.4, 2.2), {}, false);
    add(mats.warmWindowMat, ctx.boxGeo, xform(doorX, 3.2, T.z + 4.5, 0, 0.1, 1.4, 2.2), {}, false);
    if (ctx.addSign) ctx.addSign(dest.city.toUpperCase(), '#ffd27a', doorX + (facesWest ? -0.1 : 0.1), T.h + 1.6, T.z, dest.signRotY, 7);
    tris += 2; // the sign plane (addSign's own mesh)
    separateMeshes += 1;
    colliders.push({
      minX: T.x - T.w / 2, maxX: T.x + T.w / 2,
      minZ: T.z - T.d / 2, maxZ: T.z + T.d / 2, maxY: T.h + 0.6,
    });

    // Landmarks: real GLB when cached at build time, else the
    // procedural stand-in. Swappable slots build their stand-in
    // as a separate merged group (so swapGLB can replace it);
    // the rest go straight into the shared buckets.
    for (const lm of dest.landmarks) {
      const slotId = lm.slot || null;
      const swappable = !!(slotId && SWAPPABLE_SLOTS.has(slotId));
      let placedGLB = null;
      if (slotId) {
        const scene = cachedScene(LANDMARK_GLB_SLOTS[slotId].file);
        if (scene) placedGLB = makeGLBHolder(slotId, scene);
      }
      if (placedGLB) {
        group.add(placedGLB.holder);
        separateMeshes += 1;
        tris += placedGLB.tris;
        slotGroups[slotId] = { holder: placedGLB.holder, swapped: true };
        swapped.add(slotId);
      } else if (swappable) {
        const holder = new THREE.Group();
        const sink = groupSink(lm.x, lm.z);
        buildLandmark(lm, sink);
        sink.finish(holder);
        // Scale the stand-in to the slot's display height. Parts
        // are landmark-local now, so the holder scales about the
        // landmark's ground point (lm.x, 0, lm.z).
        const nh = naturalHeight(lm);
        const sc = nh > 0 ? (lm.h || nh) / nh : 1;
        holder.position.set(lm.x, 0, lm.z);
        holder.scale.setScalar(sc);
        group.add(holder);
        slotGroups[slotId] = { holder, swapped: false };
      } else {
        buildLandmark(lm, bucketSink());
      }
      const c = landmarkCollider(lm);
      if (c) colliders.push(c);
    }
  }

  // --- SECOND AIRPORT (South Airport) + parked planes -----------------
  // Owner order 3 Dec ~16:23 PKT: TWO airports — main international
  // (NE, existing) + this one, so planes fly airport-to-airport AND
  // to the international destinations. M17 lands here before New York.
  {
    const A2 = AIRPORT_2;
    const S2 = A2.strip;
    const T2 = A2.terminal;
    // Runway slab + markings + edge lights (same N–S pattern as above).
    add(runwayMat, ctx.boxGeo, xform(S2.cx, 0.04, S2.cz, 0, S2.width, 0.08, S2.length),
      { receiveShadow: true }, true);
    for (let i = 0; i < 8; i++) {
      const zz = S2.zMin + 8 + i * 9.5;
      add(paintMat, ctx.boxGeo, xform(S2.cx, 0.09, zz, 0, 0.5, 0.02, 4), { receiveShadow: true }, true);
    }
    for (const zz of [S2.zMin + 2.5, S2.zMax - 2.5]) {
      for (const xx of [S2.cx - 3.5, S2.cx - 1.2, S2.cx + 1.2, S2.cx + 3.5]) {
        add(paintMat, ctx.boxGeo, xform(xx, 0.09, zz, 0, 1.5, 0.02, 4), { receiveShadow: true }, true);
      }
    }
    for (const xx of [S2.xMin + 0.6, S2.xMax - 0.6]) {
      add(paintMat, ctx.boxGeo, xform(xx, 0.09, S2.cz, 0, 0.3, 0.02, S2.length - 2), { receiveShadow: true }, true);
    }
    const lightGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    for (let i = 0; i < 5; i++) {
      const zz = S2.zMin + 6 + i * ((S2.length - 12) / 4);
      for (const xx of [S2.xMin + 0.5, S2.xMax - 0.5]) {
        add(mats.lampHeadMat, lightGeo, xform(xx, 0.15, zz, 0, 1, 1, 1), {}, false);
      }
    }
    // Apron (asphalt, EAST of the runway) + link road (asphalt)
    // from the south ring road (z 308) to the apron's north edge —
    // the road ends where the apron starts, so no slab overlaps
    // the runway.
    add(runwayMat, ctx.boxGeo, xform(A2.apron.x, 0.03, A2.apron.z, 0, A2.apron.w, 0.06, A2.apron.d), { receiveShadow: true }, true);
    const linkLen = A2.linkRoad.zMax - A2.linkRoad.zMin;
    add(runwayMat, ctx.boxGeo, xform(A2.linkRoad.x, 0.03, (A2.linkRoad.zMin + A2.linkRoad.zMax) / 2, 0, A2.linkRoad.width, 0.06, linkLen), { receiveShadow: true }, true);
    // R31 DESIGN 1 terminal: a real walkable hall, not a solid box.
    // HOLLOW walls (thin boxes) with a 3 m door gap on BOTH faces —
    // entry east (from the link road / forecourt), boarding west
    // (to the apron + jet bridges) — so the player can actually walk
    // the entry -> check-in -> security -> boarding path inside.
    // Glass curtain walls both faces, curved shell roof (radius 8 m
    // arc, chord z ±5, rise 9.0 -> 10.76) + triangular gable infills,
    // entrance + boarding canopies, light interior floor.
    // Wall pieces (colliders match the visuals exactly — no invisible
    // wall across either doorway, same split trick as the mall door
    // in world.js).
    add(mats.houseWallMats[1], ctx.boxGeo, xform(T2.x, T2.h / 2, 365.15, 0, T2.w, T2.h, 0.3), { castShadow: true, receiveShadow: true }, false);
    add(mats.houseWallMats[1], ctx.boxGeo, xform(T2.x, T2.h / 2, 374.85, 0, T2.w, T2.h, 0.3), { castShadow: true, receiveShadow: true }, false);
    add(mats.houseWallMats[1], ctx.boxGeo, xform(-13.15, T2.h / 2, 366.5, 0, 0.3, T2.h, 3), { castShadow: true, receiveShadow: true }, false);
    add(mats.houseWallMats[1], ctx.boxGeo, xform(-13.15, T2.h / 2, 373, 0, 0.3, T2.h, 4), { castShadow: true, receiveShadow: true }, false);
    add(mats.houseWallMats[1], ctx.boxGeo, xform(-42.85, T2.h / 2, 366.5, 0, 0.3, T2.h, 3), { castShadow: true, receiveShadow: true }, false);
    add(mats.houseWallMats[1], ctx.boxGeo, xform(-42.85, T2.h / 2, 373, 0, 0.3, T2.h, 4), { castShadow: true, receiveShadow: true }, false);
    for (const [cx, cz] of [[-42.75, 365.25], [-13.25, 365.25], [-42.75, 374.75], [-13.25, 374.75]]) {
      add(mats.houseWallMats[0], ctx.boxGeo, xform(cx, T2.h / 2, cz, 0, 0.5, T2.h, 0.5), { castShadow: true }, false);
    }
    // Interior floor (light slab so the hall floor reads against the apron).
    add(mats.houseWallMats[0], ctx.boxGeo, xform(T2.x, 0.04, T2.z, 0, 29.4, 0.08, 9.4), { receiveShadow: true }, false);
    // Curved roof shell: radius 8 m arc, chord z ±5 m, rise 1.76 m
    // (base y 9.0, peak 10.76). thetaStart/thetaLength verified in
    // the harness (bbox y 6.24..8.00, z ±5.00 before translation).
    {
      const tl = 2 * Math.asin(5 / 8);
      const ts = (Math.PI - tl) / 2;
      const shellGeo = new THREE.CylinderGeometry(8, 8, 30.6, 16, 1, true, ts, tl);
      shellGeo.rotateZ(Math.PI / 2); // axis -> X (ridge along the terminal)
      add(roofShellMat, shellGeo, xform(T2.x, 2.76, T2.z, 0, 1, 1, 1), { castShadow: true }, true);
      // Triangular gable infills at both ends (base 10 m, peak 1.76 m).
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-5, 0); gableShape.lineTo(5, 0); gableShape.lineTo(0, 1.76); gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.3, bevelEnabled: false });
      gableGeo.rotateY(Math.PI / 2); // extrude axis -> X
      add(mats.houseWallMats[0], gableGeo, xform(-43.0, 9.0, T2.z, 0, 1, 1, 1), { castShadow: true }, false);
      add(mats.houseWallMats[0], gableGeo, xform(-13.3, 9.0, T2.z, 0, 1, 1, 1), { castShadow: true }, false);
    }
    // Glass curtain walls, both faces (panels flank the door gaps;
    // lower y 1..4 + upper y 5..8.5 + transom bar over each door).
    for (const gx of [-43.06, -12.94]) {
      for (const gz of [366.5, 373.0]) {
        add(glassBlueMat, ctx.boxGeo, xform(gx, 2.5, gz, 0, 0.08, 3, 2.2), {}, true);
        add(glassBlueMat, ctx.boxGeo, xform(gx, 6.75, gz, 0, 0.08, 3.5, 2.2), {}, true);
      }
      add(mats.darkWindowMat, ctx.boxGeo, xform(gx, 4.2, 369.5, 0, 0.1, 0.25, 3), {}, false);
    }
    // Open sliding doors (panels parked against the wall pieces —
    // the 3 m gaps stay fully walkable).
    for (const [dx, dz] of [[-13.15, 368.2], [-13.15, 370.8], [-42.85, 368.2], [-42.85, 370.8]]) {
      add(mats.darkWindowMat, ctx.boxGeo, xform(dx, 1.3, dz, 0, 0.08, 2.6, 0.3), { castShadow: true }, false);
    }
    // Entrance canopy (east) + boarding canopy (west) + posts.
    add(mats.houseWallMats[0], ctx.boxGeo, xform(-11.4, 3.6, 369.5, 0, 3, 0.25, 8), { castShadow: true }, false);
    for (const pz of [366.5, 372.5]) {
      add(mats.houseWallMats[0], ctx.boxGeo, xform(-10.1, 1.8, pz, 0, 0.25, 3.6, 0.25), { castShadow: true }, false);
      colliders.push({ minX: -10.25, maxX: -9.95, minZ: pz - 0.15, maxZ: pz + 0.15, maxY: 3.6 });
    }
    add(mats.houseWallMats[0], ctx.boxGeo, xform(-44.1, 3.6, 369.5, 0, 2.2, 0.25, 6), { castShadow: true }, false);
    for (const pz of [367.2, 371.8]) {
      add(mats.houseWallMats[0], ctx.boxGeo, xform(-45.1, 1.8, pz, 0, 0.25, 3.6, 0.25), { castShadow: true }, false);
      colliders.push({ minX: -45.25, maxX: -44.95, minZ: pz - 0.15, maxZ: pz + 0.15, maxY: 3.6 });
    }
    // Apron stand lead-in lines for the 3 stands.
    for (const p of A2.parkedPlanes) {
      add(paintMat, ctx.boxGeo, xform(p.x, 0.075, p.z, 0, 13, 0.02, 0.35), { receiveShadow: true }, true);
    }
    if (ctx.addSign) {
      ctx.addSign('SOUTH AIRPORT', '#ffd27a', -12.9, 8.4, 369.5, Math.PI / 2, 12);
      ctx.addSign('SOUTH AIRPORT', '#ffd27a', -43.2, 8.4, 369.5, -Math.PI / 2, 12);
    }
    tris += 4; // the two sign planes (addSign's own meshes)
    separateMeshes += 2;
    // Hollow-wall colliders (maxY = roof peak, for air collision).
    colliders.push(
      { minX: -43, maxX: -13, minZ: 365, maxZ: 365.3, maxY: 10.8 },
      { minX: -43, maxX: -13, minZ: 374.7, maxZ: 375, maxY: 10.8 },
      { minX: -13.3, maxX: -13, minZ: 365, maxZ: 368, maxY: 10.8 },
      { minX: -13.3, maxX: -13, minZ: 371, maxZ: 375, maxY: 10.8 },
      { minX: -43, maxX: -42.7, minZ: 365, maxZ: 368, maxY: 10.8 },
      { minX: -43, maxX: -42.7, minZ: 371, maxZ: 375, maxY: 10.8 },
    );
    // Terminal interior props (real Vinish GLBs, streamed): the
    // full passenger path — check-in, security, gate lounge.
    for (const p of A2_INTERIOR_PROPS) {
      placeTerminalGLB(p.file, p.x, p.z, p.rotY, 1, true);
      if (p.collider !== false) {
        colliders.push({
          minX: p.x - p.hx, maxX: p.x + p.hx,
          minZ: p.z - p.hz, maxZ: p.z + p.hz, maxY: p.maxY,
        });
      }
    }
    // R31 Design 1 control tower: 22 m shaft + glass cab + cap +
    // radar dish + red beacon (A1's tower, same treatment).
    const TW2 = A2.tower;
    add(mats.houseWallMats[0], ctx.boxGeo, xform(TW2.x, TW2.h / 2, TW2.z, 0, TW2.w, TW2.h, TW2.d), { castShadow: true, receiveShadow: true }, false);
    add(mats.darkWindowMat, new THREE.CylinderGeometry(4, 4, 2.6, 10), xform(TW2.x, TW2.h + 1.3, TW2.z, 0, 1, 1, 1), { castShadow: true }, false);
    add(mats.roofMat, new THREE.CylinderGeometry(4.4, 4.4, 0.4, 10), xform(TW2.x, TW2.h + 2.8, TW2.z, 0, 1, 1, 1), { castShadow: true }, false);
    {
      const dishGeo = new THREE.ConeGeometry(1.0, 0.4, 8);
      dishGeo.rotateX(0.5);
      add(whiteMat, dishGeo, xform(TW2.x, TW2.h + 3.4, TW2.z, 0, 1, 1, 1), { castShadow: true }, true);
    }
    add(redMat, new THREE.SphereGeometry(0.5, 8, 6), xform(TW2.x, TW2.h + 4.1, TW2.z, 0, 1, 1, 1), { castShadow: true }, true);
    for (const wy of [12, 18]) {
      add(mats.warmWindowMat, ctx.boxGeo, xform(TW2.x + TW2.w / 2 + 0.05, wy, TW2.z, Math.PI / 2, 1.2, 1.6, 0.1), {}, false);
    }
    colliders.push({
      minX: TW2.x - TW2.w / 2, maxX: TW2.x + TW2.w / 2,
      minZ: TW2.z - TW2.d / 2, maxZ: TW2.z + TW2.d / 2, maxY: TW2.h + 4.6,
    });
    // Parked JETS on the apron (both airports) — exactly 3 at EACH
    // airport (Airport 1 also has the flyable jet).
    for (const p of A2.parkedPlanes) { buildStaticPlane(p.x, p.z, p.rotY, p.type); colliders.push(parkedPlaneCollider(p)); }
    for (const p of AIRPORT_1_PARKED_PLANES) { buildStaticPlane(p.x, p.z, p.rotY, p.type); colliders.push(parkedPlaneCollider(p)); }
    // Real GLBs: instant when already cached (coordinator preload),
    // otherwise stream each type in the background and swap its
    // stand-ins the moment it lands — never a boot block.
    for (const file of PARKED_PLANE_GLB_FILES) {
      const cachedParked = cachedScene(file);
      if (cachedParked) {
        swapParkedPlaneGLB(cachedParked, file);
      } else {
        try {
          loadFurnitureGLB(file)
            .then((scene) => { if (scene) swapParkedPlaneGLB(scene, file); })
            .catch(() => null);
        } catch (e) { /* stand-ins stay — safe fallback */ }
      }
    }
    // R28D houses near South Airport (east strip, see
    // AIRPORT_2_HOUSES): footpath off the apron + 4 real GLB houses,
    // merged per type (1 draw call each), stand-in until streamed.
    add(paintMat, ctx.boxGeo, xform(1, 0.04, 370, 0, 4, 0.08, 66), { receiveShadow: true }, true); // footpath x −1..3, z 337..403
    for (const hs of AIRPORT_2_HOUSES) {
      const mesh = new THREE.Mesh(houseStandInGeometry(), parkedPlaneMat);
      mesh.position.set(hs.x, 0, hs.z);
      mesh.rotation.y = hs.rotY;
      mesh.scale.setScalar(hs.scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      separateMeshes += 1;
      houseHolders.push({ mesh, file: hs.file, swapped: false });
      colliders.push({
        minX: hs.x - hs.hx, maxX: hs.x + hs.hx,
        minZ: hs.z - hs.hz, maxZ: hs.z + hs.hz, maxY: hs.h,
      });
    }
    for (const file of [...new Set(AIRPORT_2_HOUSES.map((h) => h.file))]) {
      const cachedHouse = cachedScene(file);
      if (cachedHouse) {
        swapHouseGLB(file, cachedHouse);
      } else {
        try {
          loadFurnitureGLB(file)
            .then((scene) => { if (scene) swapHouseGLB(file, scene); })
            .catch(() => null);
        } catch (e) { /* stand-ins stay — safe fallback */ }
      }
    }
    // --- R31 DESIGN 1: A2 parking, service, bridges, stairs --------
    // Parking lot north of the apron (asphalt + bay lines + 6 cars,
    // 1 merged mesh) either side of the link road.
    add(runwayMat, ctx.boxGeo, xform(-43, 0.03, 343.5, 0, 18, 0.06, 11), { receiveShadow: true }, true);
    add(runwayMat, ctx.boxGeo, xform(-13, 0.03, 343.5, 0, 18, 0.06, 11), { receiveShadow: true }, true);
    for (const bx of [-50, -46, -42, -38, -34, -20, -16, -12, -8, -4]) {
      add(paintMat, ctx.boxGeo, xform(bx, 0.075, 343.5, 0, 0.15, 0.02, 10), { receiveShadow: true }, true);
    }
    buildParkingCars(A2_PARKING_CARS);
    // Service vehicles: baggage train + fuel truck (procedural,
    // merged); shuttle + police car (real GLBs, merged, stand-in
    // until streamed).
    buildServiceVehicles(A2_SERVICE);
    buildVehicle(A2_SERVICE.shuttle.file, 'shuttle', A2_SERVICE.shuttle.x, A2_SERVICE.shuttle.z, A2_SERVICE.shuttle.rotY);
    buildVehicle(A2_SERVICE.police.file, 'police', A2_SERVICE.police.x, A2_SERVICE.police.z, A2_SERVICE.police.rotY);
    colliders.push(
      { minX: A2_SERVICE.shuttle.x - 1.3, maxX: A2_SERVICE.shuttle.x + 1.3, minZ: A2_SERVICE.shuttle.z - 3.6, maxZ: A2_SERVICE.shuttle.z + 3.6, maxY: 3.0 },
      { minX: A2_SERVICE.police.x - 2.6, maxX: A2_SERVICE.police.x + 2.6, minZ: A2_SERVICE.police.z - 1.0, maxZ: A2_SERVICE.police.z + 1.0, maxY: 1.9 },
    );
    // Procedural jet bridges from the terminal faces to the 3
    // stands (tunnel y 2.6..3.6 — walkers pass underneath).
    buildProceduralBridges([
      { x: -39, zFace: 365, zJet: 359.5 },
      { x: -24, zFace: 365, zJet: 359.5 },
      { x: -24, zFace: 375, zJet: 380.5 },
    ]);
    // Boarding stairs (A2 business stand's free door; the A1 set
    // is at the flyable jet — added below with the A1 kit).
    buildBoardingStairs(BOARDING_STAIRS.filter((s) => s.airport === 'airport2'));
    // --- R31 DESIGN 1: A1 kit (this module owns the apron side) ---
    // 3 REAL Vinish passenger-boarding-bridge GLBs (18.19 m — the
    // exact terminal-face-to-stand distance), shuttle + police car
    // in the parking lot, boarding stairs at the flyable jet.
    for (const b of A1_JET_BRIDGES) {
      placeTerminalGLB('assets/airport/passenger-boarding-bridge.glb', b.x, b.z, b.rotY, 1, false);
      colliders.push({ minX: b.x - 0.8, maxX: b.x + 0.8, minZ: b.z - 0.8, maxZ: b.z + 0.8, maxY: 6.9 });
    }
    buildVehicle(A1_SERVICE.shuttle.file, 'shuttle', A1_SERVICE.shuttle.x, A1_SERVICE.shuttle.z, A1_SERVICE.shuttle.rotY);
    buildVehicle(A1_SERVICE.police.file, 'police', A1_SERVICE.police.x, A1_SERVICE.police.z, A1_SERVICE.police.rotY);
    colliders.push(
      { minX: A1_SERVICE.shuttle.x - 1.3, maxX: A1_SERVICE.shuttle.x + 1.3, minZ: A1_SERVICE.shuttle.z - 3.6, maxZ: A1_SERVICE.shuttle.z + 3.6, maxY: 3.0 },
      { minX: A1_SERVICE.police.x - 1.0, maxX: A1_SERVICE.police.x + 1.0, minZ: A1_SERVICE.police.z - 2.6, maxZ: A1_SERVICE.police.z + 2.6, maxY: 1.9 },
    );
    buildBoardingStairs(BOARDING_STAIRS.filter((s) => s.airport === 'airport1'));

    streamVehicles();
  }

  // --- R31 MALL: escalator + lift + gallery + shops + food + crowd
  // Everything here is an EXTENSION of the Design 1 terminal: no
  // door, wall, flow rect or existing prop moves except the two
  // kiosks (data above). Static mall geometry merges to ONE mesh
  // (1 draw call); the crowd merges to one more (static) + one per
  // walker; the escalator + lift GLBs stream via placeMallGLB.
  const mallAnim = { steps: null, liftRec: null, walkers: [] };
  let mallTrisNow = 0; // tris added by animated parts after build
  // -- Outfits: dealt from the NPC clothing decks (no two alike)
  //    + skin/hair tones (values from buildPeople in city-people.js).
  const rand01 = typeof ctx.rand === 'function' ? () => ctx.rand(0, 1) : Math.random;
  const outfitDecks = buildNpcOutfitDecks(rand01);
  let dealM = 0, dealF = 0;
  const mallOutfitKeys = [];
  function dealOutfit(sex) {
    const female = sex === 'f';
    const deck = female ? outfitDecks.female : outfitDecks.male;
    const idx = female ? dealF++ : dealM++;
    const card = deck[idx % deck.length];
    mallOutfitKeys.push(npcOutfitKey(card));
    return card;
  }
  const SKIN_TONES = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226, 0xa06b42, 0xf0c39a];
  const HAIR_TONES = [0x1a1a1a, 0x1a1a1a, 0x3a2418, 0x5a3a22, 0xc9a227];
  const pickTone = (arr) => arr[Math.floor(rand01() * arr.length)];
  // -- Crowd figure parts (world coords; figure faces +Z locally,
  //    origin at the feet). Same rounded-shape language as the
  //    procedural NPC fallback in city-people.js (tapered-cylinder
  //    torso, capsule limbs, sphere head + hair cap, shoe boxes).
  const figLegGeo = new THREE.CapsuleGeometry(0.07, 0.62, 2, 6);
  const figShoeGeo = new THREE.BoxGeometry(0.11, 0.07, 0.26);
  const figTorsoGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.62, 10);
  const figKurtaGeo = new THREE.CylinderGeometry(0.17, 0.21, 0.85, 10);
  const figArmGeo = new THREE.CapsuleGeometry(0.055, 0.5, 2, 6);
  const figHeadGeo = new THREE.SphereGeometry(0.14, 6, 3);
  const figFaceGeo = new THREE.SphereGeometry(0.13, 6, 3);
  const figHairGeo = new THREE.SphereGeometry(0.148, 5, 2, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const figBunGeo = new THREE.SphereGeometry(0.07, 6, 4);
  const figJacketGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.42, 10);
  const figDupattaGeo = new THREE.BoxGeometry(0.1, 0.75, 0.03);
  function figPart(parts, geo, color, lx, ly, lz, rx, ry, rz, sx, sy, sz, fx, fy, fz, frotY) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, ly, lz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new THREE.Vector3(sx || 1, sy || 1, sz || 1));
    const world = new THREE.Matrix4().compose(
      new THREE.Vector3(fx, fy, fz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, frotY || 0, 0)),
      new THREE.Vector3(1, 1, 1)).multiply(local);
    parts.push({ geo, color: new THREE.Color(color), matrix: world });
  }
  function crowdFigureParts(card, pose, skin, hair, fx, fy, fz, frotY) {
    const parts = [];
    const P = (geo, color, lx, ly, lz, rx, ry, rz, sx, sy, sz) =>
      figPart(parts, geo, color, lx, ly, lz, rx, ry, rz, sx, sy, sz, fx, fy, fz, frotY);
    const hipY = pose === 'sit' ? 0.48 : 0.83;
    const torsoY = hipY + 0.31, headY = hipY + 0.77, armY = hipY + 0.31;
    const isKurta = card.style === 'shalwar-kameez' || card.style === 'kurta-waistcoat';
    const sleeveSkin = card.sleeve === 'short';
    const dark = 0x1a1a1a;
    if (pose === 'sit') {
      // Thighs forward (+Z), shins down, shoes forward.
      P(figLegGeo, card.bottom, -0.09, 0.48, 0.24, Math.PI / 2 - 0.1, 0, 0);
      P(figLegGeo, card.bottom, 0.09, 0.48, 0.24, Math.PI / 2 - 0.1, 0, 0);
      P(figLegGeo, card.bottom, -0.09, 0.24, 0.46, 0, 0, 0);
      P(figLegGeo, card.bottom, 0.09, 0.24, 0.46, 0, 0, 0);
      P(figShoeGeo, dark, -0.09, 0.035, 0.5, 0, 0, 0);
      P(figShoeGeo, dark, 0.09, 0.035, 0.5, 0, 0, 0);
    } else if (pose === 'walk') {
      // Mid-stride: left leg + left arm forward, right back.
      P(figLegGeo, card.bottom, -0.09, 0.45, 0.1, 0.45, 0, 0);
      P(figLegGeo, card.bottom, 0.09, 0.45, -0.08, -0.35, 0, 0);
      P(figShoeGeo, dark, -0.09, 0.06, 0.22, 0.45, 0, 0);
      P(figShoeGeo, dark, 0.09, 0.06, -0.14, -0.35, 0, 0);
      P(figArmGeo, sleeveSkin ? skin : card.top, -0.235, armY, -0.06, -0.35, 0, 0.07);
      P(figArmGeo, sleeveSkin ? skin : card.top, 0.235, armY, 0.06, 0.45, 0, -0.07);
    } else {
      P(figLegGeo, card.bottom, -0.09, 0.45, 0, 0, 0, 0);
      P(figLegGeo, card.bottom, 0.09, 0.45, 0, 0, 0, 0);
      P(figShoeGeo, dark, -0.09, 0.035, 0.04, 0, 0, 0);
      P(figShoeGeo, dark, 0.09, 0.035, 0.04, 0, 0, 0);
      P(figArmGeo, sleeveSkin ? skin : card.top, -0.235, armY, 0, 0, 0, 0.07);
      P(figArmGeo, sleeveSkin ? skin : card.top, 0.235, armY, 0, 0, 0, -0.07);
    }
    if (isKurta) {
      P(figKurtaGeo, card.top, 0, torsoY - 0.12, 0, 0, 0, 0);
    } else {
      P(figTorsoGeo, card.top, 0, torsoY, 0, 0, 0, 0);
    }
    if (card.style === 'pant-shirt-jacket' || card.style === 'kurta-waistcoat') {
      P(figJacketGeo, card.accent, 0, torsoY + 0.08, 0, 0, 0, 0);
    }
    if (card.sex === 'f' && card.style !== 'pant-shirt') {
      P(figDupattaGeo, card.accent || card.top, 0.04, torsoY + 0.05, 0.17, 0, 0, 0.55);
    }
    P(figHeadGeo, skin, 0, headY, 0, 0, 0, 0);
    P(figFaceGeo, skin, 0, headY - 0.01, 0.08, 0, 0, 0, 1, 1, 0.45);
    P(figHairGeo, hair, 0, headY + 0.02, -0.01, 0, 0, 0);
    if (card.sex === 'f') P(figBunGeo, hair, 0, headY + 0.06, -0.13, 0, 0, 0);
    return parts;
  }
  // -- Static mall geometry: ONE merged vertex-coloured mesh.
  const mallParts = [];
  const mp = (geo, color, x, y, z, rx = 0, ry = 0, rz = 0) => cpart(geo, color, x, y, z, rx, ry, rz);
  const STONE = 0xd8cfc0, TEAL = 0x2a7a6b, PALEGLASS = 0xbfd9e8, STEELD = 0x3a3f45;
  const WOOD = 0x8a6b45, CORAL = 0xd96a5a, GRASS = 0x3a7d44, ASPHALT = 0x333333;
  // Gallery deck (top y 4.16) + fascia + glass balustrade + rails.
  mallParts.push(mp(new THREE.BoxGeometry(2.8, 0.16, 2.0), STONE, -16.8, 4.08, 366.3));
  mallParts.push(mp(new THREE.BoxGeometry(2.8, 0.5, 0.08), TEAL, -16.8, 4.41, 367.32));
  mallParts.push(mp(new THREE.BoxGeometry(2.8, 0.85, 0.06), PALEGLASS, -16.8, 4.58, 367.3));
  mallParts.push(mp(new THREE.BoxGeometry(2.8, 0.07, 0.1), STEELD, -16.8, 5.04, 367.3));
  mallParts.push(mp(new THREE.BoxGeometry(0.06, 0.85, 2.0), PALEGLASS, -18.18, 4.58, 366.3));
  mallParts.push(mp(new THREE.BoxGeometry(0.1, 0.07, 2.0), STEELD, -18.18, 5.04, 366.3));
  // Gallery gift shop: shelf + goods + counter + till + 2 chairs.
  mallParts.push(mp(new THREE.BoxGeometry(1.6, 1.7, 0.35), WOOD, -16.9, 5.01, 365.55));
  for (let i = 0; i < 4; i++) {
    mallParts.push(mp(new THREE.BoxGeometry(0.3, 0.22, 0.2), [0xc02020, 0x2a5db0, 0xd8a928, 0x3a7d44][i], -17.45 + i * 0.38, 4.75, 365.72));
    mallParts.push(mp(new THREE.BoxGeometry(0.3, 0.22, 0.2), [0x2a5db0, 0xd8a928, 0xc02020, 0xe8b4b8][i], -17.45 + i * 0.38, 5.35, 365.72));
  }
  mallParts.push(mp(new THREE.BoxGeometry(1.6, 1.0, 0.5), TEAL, -16.9, 4.66, 366.2));
  mallParts.push(mp(new THREE.BoxGeometry(0.3, 0.18, 0.25), STEELD, -16.4, 5.25, 366.2));
  mallParts.push(mp(new THREE.BoxGeometry(0.45, 0.07, 0.45), WOOD, -15.9, 4.61, 366.6));
  mallParts.push(mp(new THREE.BoxGeometry(0.45, 0.5, 0.06), WOOD, -15.9, 4.9, 366.85));
  // Lift shaft: glass walls (pale solid), steel corner posts, top
  // cap, header over the ground doors, gallery platform + rails +
  // struts, call button. Car doors face south (+z) at both levels.
  mallParts.push(mp(new THREE.BoxGeometry(0.08, 8.0, 1.9), PALEGLASS, -15.56, 4.0, 366.15));
  mallParts.push(mp(new THREE.BoxGeometry(2.6, 8.0, 0.08), PALEGLASS, -14.3, 4.0, 365.24));
  mallParts.push(mp(new THREE.BoxGeometry(2.6, 0.15, 1.9), STEELD, -14.3, 8.08, 366.15));
  for (const [px, pz] of [[-15.56, 365.28], [-15.56, 367.02], [-13.04, 365.28], [-13.04, 367.02]]) {
    mallParts.push(mp(new THREE.BoxGeometry(0.12, 8.0, 0.12), STEELD, px, 4.0, pz));
  }
  mallParts.push(mp(new THREE.BoxGeometry(2.6, 0.5, 0.1), STEELD, -14.3, 7.6, 367.06));
  mallParts.push(mp(new THREE.BoxGeometry(2.2, 0.5, 0.08), TEAL, -14.3, 2.9, 367.08));
  mallParts.push(mp(new THREE.BoxGeometry(2.2, 0.12, 1.0), STONE, -14.3, 4.1, 367.6));
  mallParts.push(mp(new THREE.BoxGeometry(2.2, 0.85, 0.06), PALEGLASS, -14.3, 4.6, 368.08));
  mallParts.push(mp(new THREE.BoxGeometry(2.2, 0.07, 0.1), STEELD, -14.3, 5.06, 368.08));
  mallParts.push(mp(new THREE.BoxGeometry(0.06, 0.85, 1.0), PALEGLASS, -15.38, 4.6, 367.6));
  mallParts.push(mp(new THREE.BoxGeometry(0.06, 0.85, 1.0), PALEGLASS, -13.22, 4.6, 367.6));
  mallParts.push(mp(new THREE.BoxGeometry(0.08, 2.0, 0.08), STEELD, -15.2, 3.0, 367.5, -0.5, 0, 0));
  mallParts.push(mp(new THREE.BoxGeometry(0.08, 2.0, 0.08), STEELD, -13.4, 3.0, 367.5, -0.5, 0, 0));
  mallParts.push(mp(new THREE.BoxGeometry(0.18, 0.3, 0.06), STEELD, -15.3, 1.5, 367.08));
  mallParts.push(mp(new THREE.BoxGeometry(0.08, 0.08, 0.03), 0x3a7d44, -15.3, 1.62, 367.12));
  // Food court: counter + top + menu board + goods, 2 tables +
  // pedestals, 4 chairs, plates + cups.
  mallParts.push(mp(new THREE.BoxGeometry(4.5, 1.1, 0.6), WOOD, -26.25, 0.55, 374.2));
  mallParts.push(mp(new THREE.BoxGeometry(4.6, 0.08, 0.7), 0xf2f2ee, -26.25, 1.14, 374.2));
  mallParts.push(mp(new THREE.BoxGeometry(2.2, 1.1, 0.06), 0x14141a, -26.25, 2.5, 374.6));
  for (let i = 0; i < 3; i++) {
    mallParts.push(mp(new THREE.BoxGeometry(1.8, 0.09, 0.03), [0xffd27a, 0x9db8d2, 0x3a7d44][i], -26.25, 2.75 - i * 0.3, 374.56));
  }
  for (let i = 0; i < 5; i++) {
    mallParts.push(mp(new THREE.BoxGeometry(0.22, 0.3, 0.18), [0xc02020, 0x2a5db0, 0xd8a928, 0xe8b4b8, 0x3a7d44][i], -28.0 + i * 0.85, 1.33, 374.2));
  }
  for (const t of A2_FOOD_COURT.tables) {
    mallParts.push(mp(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12), 0xf2f2ee, t.x, 0.75, t.z));
    mallParts.push(mp(new THREE.CylinderGeometry(0.07, 0.07, 0.72, 8), STEELD, t.x, 0.38, t.z));
    mallParts.push(mp(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), STEELD, t.x, 0.02, t.z));
    mallParts.push(mp(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 10), 0xd8a928, t.x - 0.15, 0.8, t.z));
    mallParts.push(mp(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 8), 0x9db8d2, t.x + 0.2, 0.84, t.z + 0.1));
  }
  for (const c of A2_FOOD_COURT.chairs) {
    mallParts.push(mp(new THREE.BoxGeometry(0.45, 0.07, 0.45), WOOD, c.x, 0.45, c.z));
    mallParts.push(mp(new THREE.BoxGeometry(0.45, 0.5, 0.06), WOOD, c.x, 0.73, c.z - 0.2));
    mallParts.push(mp(new THREE.BoxGeometry(0.08, 0.45, 0.08), STEELD, c.x, 0.22, c.z));
  }
  // Island kiosk: round counter + top, flower buckets + blooms,
  // gift boxes, canopy on 4 posts.
  mallParts.push(mp(new THREE.CylinderGeometry(1.0, 1.0, 1.1, 14), 0xf2f2ee, -17, 0.55, 371.3));
  mallParts.push(mp(new THREE.CylinderGeometry(1.12, 1.12, 0.06, 14), TEAL, -17, 1.13, 371.3));
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    mallParts.push(mp(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), TEAL, -17 + a, 1.3, 371.0));
    mallParts.push(mp(new THREE.SphereGeometry(0.13, 6, 4), [0xe86a92, 0xd8a928, 0xc02020, 0xf2f2ee, 0xe86a92][i], -17 + a, 1.55, 371.0));
  }
  for (let i = 0; i < 3; i++) {
    mallParts.push(mp(new THREE.BoxGeometry(0.25, 0.25, 0.25), [0x2a5db0, 0xc02020, 0xd8a928][i], -17.5 + i * 0.5, 1.29, 371.7));
  }
  for (const [px, pz] of [[-17.95, 370.35], [-16.05, 370.35], [-17.95, 372.25], [-16.05, 372.25]]) {
    mallParts.push(mp(new THREE.BoxGeometry(0.06, 1.6, 0.06), STEELD, px, 1.9, pz));
  }
  mallParts.push(mp(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 14), CORAL, -17, 2.72, 371.3));
  mallParts.push(mp(new THREE.SphereGeometry(0.09, 6, 4), 0xd8a928, -17, 2.82, 371.3));
  // Forecourt: drop-off road + connector + edge lines, pavement,
  // island kerb + grass, 3 flag poles + flags, benches, planters.
  mallParts.push(mp(new THREE.BoxGeometry(8, 0.06, 20), ASPHALT, -8, 0.03, 370));
  mallParts.push(mp(new THREE.BoxGeometry(4, 0.06, 12), ASPHALT, -6, 0.03, 355));
  mallParts.push(mp(new THREE.BoxGeometry(0.15, 0.02, 20), 0xf2f2ee, -11.9, 0.075, 370));
  mallParts.push(mp(new THREE.BoxGeometry(0.15, 0.02, 20), 0xf2f2ee, -4.1, 0.075, 370));
  mallParts.push(mp(new THREE.BoxGeometry(2, 0.08, 20), 0xbbbbbb, -11.9, 0.04, 370));
  mallParts.push(mp(new THREE.BoxGeometry(2, 0.5, 8), 0x999999, -8, 0.25, 370));
  mallParts.push(mp(new THREE.BoxGeometry(1.9, 0.06, 7.9), GRASS, -8, 0.53, 370));
  for (const f of A2_FORECOURT.flags) {
    mallParts.push(mp(new THREE.CylinderGeometry(0.05, 0.05, 6, 8), 0xf2f2ee, f.x, 3.0, f.z));
    mallParts.push(mp(new THREE.BoxGeometry(0.7, 0.45, 0.02), 0x0b6b34, f.x + 0.38, 5.6, f.z));
    mallParts.push(mp(new THREE.BoxGeometry(0.7, 0.12, 0.025), 0xf2f2ee, f.x + 0.38, 5.6, f.z));
  }
  for (const b of A2_FORECOURT.benches) {
    mallParts.push(mp(new THREE.BoxGeometry(0.5, 0.08, 1.8), WOOD, b.x, 0.45, b.z));
    mallParts.push(mp(new THREE.BoxGeometry(0.06, 0.5, 1.8), WOOD, b.x - 0.25, 0.75, b.z));
    mallParts.push(mp(new THREE.BoxGeometry(0.08, 0.45, 0.08), STEELD, b.x, 0.22, b.z - 0.7));
    mallParts.push(mp(new THREE.BoxGeometry(0.08, 0.45, 0.08), STEELD, b.x, 0.22, b.z + 0.7));
  }
  for (const p of A2_FORECOURT.planters) {
    mallParts.push(mp(new THREE.BoxGeometry(0.8, 0.6, 0.8), 0x8a6b45, p.x, 0.3, p.z));
    mallParts.push(mp(new THREE.SphereGeometry(0.5, 8, 6), GRASS, p.x, 0.85, p.z));
  }
  const mallMesh = new THREE.Mesh(mergeColouredParts(mallParts), parkedPlaneMat);
  mallMesh.castShadow = true;
  mallMesh.receiveShadow = true;
  group.add(mallMesh);
  separateMeshes += 1;
  tris += triCount(mallMesh.geometry);
  // -- Shop signs (game's addSign; the lightweight render page
  //    implements it with a canvas so the signs show in shots).
  if (ctx.addSign) {
    ctx.addSign('GALLERY GIFTS', '#ffd27a', -16.8, 4.75, 367.38, 0, 2.6, 'گیلری تحائف');
    ctx.addSign('FOOD COURT', '#ffd27a', -26.25, 3.9, 374.55, Math.PI, 3.4, 'کھانے کی جگہ');
    ctx.addSign('SELF SERVICE', '#9db8d2', -17.2, 3.2, 374.55, Math.PI, 3.0, 'خود خدمت');
    ctx.addSign('LIFT', '#9db8d2', -14.3, 2.9, 367.14, 0, 1.8, 'لفٹ');
    ctx.addSign('FLOWERS & GIFTS', '#ffd27a', -17, 3.3, 370.15, Math.PI, 2.4, 'پھول اور تحائف');
    tris += 20; // 5 sign planes (2 faces each, counted like R31)
    separateMeshes += 5;
  }
  // -- Static crowd: all 12 figures in ONE merged mesh.
  const crowdParts = [];
  for (const s of A2_TERMINAL_CROWD) {
    const card = dealOutfit(s.sex);
    crowdParts.push(...crowdFigureParts(card, s.pose, pickTone(SKIN_TONES), pickTone(HAIR_TONES), s.x, s.y, s.z, s.rotY));
  }
  const crowdMesh = new THREE.Mesh(mergeColouredParts(crowdParts), parkedPlaneMat);
  crowdMesh.castShadow = true;
  crowdMesh.receiveShadow = true;
  group.add(crowdMesh);
  separateMeshes += 1;
  tris += triCount(crowdMesh.geometry);
  // -- Walking crowd: one merged mesh per walker in a Group.
  for (const w of A2_TERMINAL_WALKERS) {
    const card = dealOutfit(w.sex);
    const mesh = new THREE.Mesh(
      mergeColouredParts(crowdFigureParts(card, 'walk', pickTone(SKIN_TONES), pickTone(HAIR_TONES), 0, 0, 0, 0)),
      parkedPlaneMat);
    mesh.castShadow = true;
    const g = new THREE.Group();
    g.add(mesh);
    if (w.axis === 'x') { g.position.set(w.from, 0, w.fixed); g.rotation.y = Math.PI / 2; }
    else { g.position.set(w.fixed, 0, w.from); g.rotation.y = w.to > w.from ? 0 : Math.PI; }
    group.add(g);
    separateMeshes += 1;
    tris += triCount(mesh.geometry);
    mallAnim.walkers.push({ group: g, axis: w.axis, fixed: w.fixed, from: w.from, to: w.to, pos: w.from, dir: w.to > w.from ? 1 : -1, speed: 0.9 });
  }
  // -- Escalator GLB + animated steps (InstancedMesh, 1 call each
  //    for bodies + yellow nosings). Steps stay level and travel
  //    the measured slope line; they wrap at the comb plates.
  const esc = A2_ESCALATOR;
  const slopeLen = Math.hypot(esc.slope.x1 - esc.slope.x0, esc.slope.y1 - esc.slope.y0);
  const slopeCos = (esc.slope.x1 - esc.slope.x0) / slopeLen;
  const slopeSin = (esc.slope.y1 - esc.slope.y0) / slopeLen;
  placeMallGLB(esc.file, esc.x, esc.z, esc.rotY, (rec) => {
    const stepBodyGeo = new THREE.BoxGeometry(0.42, 0.16, 0.98);
    const stepNoseGeo = new THREE.BoxGeometry(0.05, 0.05, 0.98);
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6, metalness: 0.4 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xd8a928, roughness: 0.5, metalness: 0.2 });
    const bodies = new THREE.InstancedMesh(stepBodyGeo, stepMat, esc.steps);
    const noses = new THREE.InstancedMesh(stepNoseGeo, noseMat, esc.steps);
    bodies.castShadow = true;
    rec.holder.add(bodies);
    rec.holder.add(noses);
    mallAnim.steps = { bodies, noses, count: esc.steps, len: slopeLen, cos: slopeCos, sin: slopeSin, speed: esc.stepSpeed, spacing: esc.stepSpacing };
    mallTrisNow += esc.steps * 24;
  });
  // -- Lift car GLB (travels in update()).
  mallAnim.liftRec = placeMallGLB(A2_LIFT.file, A2_LIFT.carX, A2_LIFT.carZ, A2_LIFT.rotY, null);
  // -- Mall colliders (escalator slope + lift shaft + food court +
  //    island kiosk + forecourt island/poles/benches/planters).
  //    The gallery deck + lift platform are overhead (y 4.0) — no
  //    ground collider; the player walks under them.
  for (const c of A2_ESCALATOR.colliders) colliders.push(c);
  colliders.push(A2_LIFT.shaft);
  colliders.push({
    minX: A2_FOOD_COURT.counter.x - A2_FOOD_COURT.counter.w / 2 - 0.05,
    maxX: A2_FOOD_COURT.counter.x + A2_FOOD_COURT.counter.w / 2 + 0.05,
    minZ: A2_FOOD_COURT.counter.z - 0.35, maxZ: A2_FOOD_COURT.counter.z + 0.35, maxY: 1.2,
  });
  for (const t of A2_FOOD_COURT.tables) {
    colliders.push({ minX: t.x - 0.6, maxX: t.x + 0.6, minZ: t.z - 0.6, maxZ: t.z + 0.6, maxY: 0.8 });
  }
  for (const c of A2_FOOD_COURT.chairs) {
    colliders.push({ minX: c.x - 0.28, maxX: c.x + 0.28, minZ: c.z - 0.28, maxZ: c.z + 0.28, maxY: 0.9 });
  }
  colliders.push({
    minX: A2_ISLAND_KIOSK.x - A2_ISLAND_KIOSK.r, maxX: A2_ISLAND_KIOSK.x + A2_ISLAND_KIOSK.r,
    minZ: A2_ISLAND_KIOSK.z - A2_ISLAND_KIOSK.r, maxZ: A2_ISLAND_KIOSK.z + A2_ISLAND_KIOSK.r,
    maxY: A2_ISLAND_KIOSK.h,
  });
  colliders.push({
    minX: A2_FORECOURT.island.minX, maxX: A2_FORECOURT.island.maxX,
    minZ: A2_FORECOURT.island.minZ, maxZ: A2_FORECOURT.island.maxZ, maxY: 0.6,
  });
  for (const f of A2_FORECOURT.flags) {
    colliders.push({ minX: f.x - 0.1, maxX: f.x + 0.1, minZ: f.z - 0.1, maxZ: f.z + 0.1, maxY: 6 });
  }
  for (const b of A2_FORECOURT.benches) {
    colliders.push({ minX: b.x - 0.35, maxX: b.x + 0.35, minZ: b.z - 1.0, maxZ: b.z + 1.0, maxY: 0.9 });
  }
  for (const p of A2_FORECOURT.planters) {
    colliders.push({ minX: p.x - 0.45, maxX: p.x + 0.45, minZ: p.z - 0.45, maxZ: p.z + 0.45, maxY: 1.0 });
  }
  // -- Mall animation (wired by the coordinator: one line in
  //    world.js next to interiorsResult.update — see
  //    r31-airport-interior-notes.md SPEC 1. Without it the
  //    escalator steps, lift car and walkers sit still but the
  //    terminal still reads correctly: steps rest mid-slope, the
  //    car rests at ground with open doors, walkers stand
  //    mid-stride on their lanes).
  let mallElapsed = 0;
  const smooth = (u) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
  function mallUpdate(step, elapsed) {
    const dt = typeof step === 'number' && step > 0 && step <= 1 ? step : 0.016;
    mallElapsed = typeof elapsed === 'number' ? elapsed : mallElapsed + dt;
    const m4 = new THREE.Matrix4();
    if (mallAnim.steps) {
      const st = mallAnim.steps;
      const phase = (mallElapsed * st.speed) % st.len;
      for (let i = 0; i < st.count; i++) {
        const s = (i * st.spacing + phase) % st.len;
        const sx = esc.slope.x0 + s * st.cos;
        const sy = esc.slope.y0 + s * st.sin;
        m4.makeTranslation(sx, sy, 0);
        st.bodies.setMatrixAt(i, m4);
        m4.makeTranslation(sx + 0.19, sy + 0.06, 0);
        st.noses.setMatrixAt(i, m4);
      }
      st.bodies.instanceMatrix.needsUpdate = true;
      st.noses.instanceMatrix.needsUpdate = true;
    }
    if (mallAnim.liftRec && mallAnim.liftRec.holder) {
      const T = mallElapsed % A2_LIFT.cycleS;
      let y = 0;
      if (T >= 4 && T < 12) y = A2_LIFT.galleryY * smooth((T - 4) / 8);
      else if (T >= 12 && T < 16) y = A2_LIFT.galleryY;
      else if (T >= 16) y = A2_LIFT.galleryY * (1 - smooth((T - 16) / 8));
      mallAnim.liftRec.holder.position.y = y;
    }
    for (const w of mallAnim.walkers) {
      w.pos += w.dir * w.speed * dt;
      const lo = Math.min(w.from, w.to), hi = Math.max(w.from, w.to);
      if (w.pos > hi) { w.pos = hi; w.dir = -1; }
      if (w.pos < lo) { w.pos = lo; w.dir = 1; }
      if (w.axis === 'x') {
        w.group.position.x = w.pos;
        w.group.rotation.y = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        w.group.position.z = w.pos;
        w.group.rotation.y = w.dir > 0 ? 0 : Math.PI;
      }
      w.group.position.y = 0.025 * Math.abs(Math.sin(w.pos * 3.0));
    }
  }

  // Replace one swappable slot's stand-in with the real GLB.
  // Safe any time after buildAirDestinations returns; no-ops when
  // the slot is unknown, already swapped, or the scene is bad.
  function swapGLB(slotId, scene) {
    if (!slotId || !SWAPPABLE_SLOTS.has(slotId)) return false;
    if (swapped.has(slotId)) return false;
    const rec = slotGroups[slotId];
    if (!rec || rec.swapped) return false;
    const placed = makeGLBHolder(slotId, scene);
    if (!placed) return false;
    try { group.remove(rec.holder); } catch (e) { /* already gone */ }
    group.add(placed.holder);
    separateMeshes += 1;
    tris += placed.tris;
    slotGroups[slotId] = { holder: placed.holder, swapped: true };
    swapped.add(slotId);
    return true;
  }

  return {
    colliders,
    destinations: AIR_DESTINATIONS,
    airport2: AIRPORT_2,
    airport1ParkedPlanes: AIRPORT_1_PARKED_PLANES,
    // R31: 3+3 parked-jet proof + late GLB swap (harness/coordinator).
    parkedPlaneCount: parkedHolders.length,
    parkedPlanesGLB: () => parkedHolders.every((h) => h.swapped),
    parkedJetTypesSwapped: () => Array.from(parkedSwappedTypes),
    swapParkedPlaneGLB,
    airport2Houses: AIRPORT_2_HOUSES,
    housesGLB: () => houseHolders.length > 0 && houseHolders.every((h) => h.swapped),
    swapHouseGLB,
    // R31 Design 1: terminal flow data + placement proof. The
    // coordinator wires createTerminalFlow(world.airDestinations
    // .terminalFlow.*) in index.html (see r31-airport-notes.md)
    // and adds airportGLBFiles to sw.js CORE (the 2 vehicle GLBs
    // are already in CORE: vinish-police.glb + vinish-bus-minibus-
    // traffic.glb).
    terminalFlow: AIRPORT_TERMINAL_FLOW,
    terminalProps: terminalGLBHolders.map((h) => ({ key: h.file, file: h.file, x: h.x, z: h.z, placed: h.placed })),
    terminalPropsPlaced: () => terminalGLBHolders.filter((h) => h.placed).length,
    terminalPropsTotal: terminalGLBHolders.length,
    airportGLBFiles: [...AIRPORT_TERMINAL_GLB_FILES],
    // R31 MALL: escalator + lift GLBs + animation hook. update(step,
    // elapsed) advances the steps / lift car / walkers; it is a
    // no-op until the GLBs stream in, and safe to call before that.
    mallGLBFiles: [...AIRPORT_MALL_GLB_FILES],
    mallPlaced: () => mallGLBHolders.filter((h) => h.placed).length,
    mallTotal: mallGLBHolders.length,
    mallStepsPlaced: () => !!mallAnim.steps,
    mallStepSample: () => {
      if (!mallAnim.steps) return null;
      const m = new THREE.Matrix4();
      mallAnim.steps.bodies.getMatrixAt(0, m);
      return [m.elements[12], m.elements[13], m.elements[14]];
    },
    mallLiftPlaced: () => !!(mallAnim.liftRec && mallAnim.liftRec.holder),
    mallCrowd: { static: A2_TERMINAL_CROWD.length, walkers: A2_TERMINAL_WALKERS.length },
    mallOutfitKeys: [...mallOutfitKeys],
    mallTrisAnimated: () => mallTrisNow,
    mallWalkers: () => mallAnim.walkers.map((w) => ({ axis: w.axis, pos: w.pos, dir: w.dir, x: w.group.position.x, z: w.group.position.z })),
    mallLiftY: () => (mallAnim.liftRec && mallAnim.liftRec.holder ? mallAnim.liftRec.holder.position.y : null),
    update: mallUpdate,
    vehiclesGLB: () => vehicleHolders.every((h) => h.swapped),
    vehiclesSwapped: () => vehicleHolders.filter((h) => h.swapped).length,
    vehiclesTotal: vehicleHolders.length,
    swapVehicleGLB,
    runways: [...DESTINATION_RUNWAYS, AIRPORT_2_RUNWAY],
    tris: Math.round(tris),
    drawCalls: bucketMats.size + separateMeshes,
    drawCallsMarginal: marginalMats.size + separateMeshes,
    meshes: separateMeshes,
    swapGLB,
    swappedSlots: () => Array.from(swapped),
  };
}
