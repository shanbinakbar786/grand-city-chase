// R13 W48 — NPC PROPS + FROZEN NPC + BUS DOORS (owner Shan Akbar).
// Fixes the R12 live play check (r13-notes.md item 8/9, 3 Dec 00:16 PKT):
//   (8) NO NPC seen holding phone/food/bag; one NPC stood frozen by a
//       red convertible with an outstretched empty arm.
//   (9) Bus doors never seen opening.
// Root causes (proven by source audit + harness check-r13-w48-npc-props.mjs
// + direct probes /tmp/probe-w48-a.mjs, /tmp/probe-w48-b.mjs):
//   PROPS — THE UNIT BUG (main cause): the Mixamo character GLBs are
//   exported in CENTIMETRES — the Armature node carries scale 0.01 —
//   and the character group adds CHARACTER_SCALE (arslan 0.53, sara
//   1.08, danish 1.12, ayesha 1.09). A prop parented to the RightHand
//   bone therefore renders at 0.0053x (arslan) its local size: the
//   "0.09 x 0.16 m phone" is 0.5 x 0.9 MILLIMETRES in world space —
//   physically invisible at ANY distance, close-up included. The R12
//   CDP close-ups verified the raised-arm POSE, not the phone mesh.
//   The same bug eats food/drink/bat (all attachProp kinds). Props
//   are true-size ONLY while an NPC is still procedural (arm pivot,
//   group scale ~1) — and VANISH to sub-mm the moment the NPC
//   upgrades to skinned. On top of that: only 14 of 110 NPCs ever get
//   a prop (6 phone / 3 eat / 3 drink caps in city-people.js addNPC,
//   + 1 eat sitter + 1 batsman), NO bag kind exists at all, the phone
//   is near-black (0x141414), and updateNPCActivity HIDES food/drink
//   while the NPC walks. So the live check seeing nothing is exactly
//   what the code produces.
//   FROZEN — a phone walker paused by separation (player within 1.2 m
//   pauses it; a following player, or a same-speed leader ahead, can
//   hold it indefinitely) crossfades to the idle clip, and the
//   phoneHeld overlay keeps the right arm raised + head bowed on top
//   of it. The idle clip's STEADY-STATE motion is tiny (arm range
//   ~0.04 rad, hand moves ~1 cm after the first-second settle —
//   measured, probe-w48-a), so at play distance the NPC reads as a
//   frozen statue with an outstretched empty arm — and the phone in
//   that hand is sub-mm, so the arm reads as EMPTY. No watchdog
//   exists anywhere for NPC stasis.
//   BUS DOORS — the traffic-bus door TRIGGER works (5 s dwell, panels
//   slide +-0.7 m, city-traffic.js L1004-1070; harness: max doorOpen
//   1.00, first full open 165 s into the loop), but the stops are on
//   the ring road (+-297.5 m: a ~5 min loop, 5 s dwell per stop) and
//   the panels are DARK GLASS (0x11151c, lightness 0.01) sliding along
//   a glass-sided bus, so open vs closed is visually almost identical
//   at any distance. The drivable bus auto-doors work TODAY
//   (procedural bus, vehicles.js auto mode) — BUT W27's GLB fleet swap
//   (P-CAR, not yet applied) DELETES them: vinish-bus.glb has NO door
//   nodes (Body + 4 wheels only) and the GLB car branch never creates
//   a busDoor. Same hole for the PK busAC GLB swap.
// This module (NEW — no existing file edited):
//   * buildPropMesh(kind) — real-looking props: phone with a bright
//     screen + silver case (reads at distance), wrapped snack, takeaway
//     cup with lid + straw, shopping bag with handles + printed panel,
//     cricket bat. All built in REAL metres.
//   * attachPropToHand(npc, kind, side) — the unit fix: the prop is
//     scale-compensated by the MEASURED world scale of the hand it
//     hangs from (1 / 0.0053 ~= 189x on arslan), and its grip offset
//     is given in metres and divided by the same scale — so a phone
//     is a phone on EVERY rig, skinned or procedural.
//   * upgradeExistingProps(npcs) — replaces every original sub-mm
//     prop (phone/food/drink/bat) in place with a true-size build.
//   * assignNPCProps(npcs) — raises the visible fraction (phone 18,
//     food 6, drink 6, bag 22, plus chat drinks; a walker may carry a
//     phone AND a bag), idempotent, skinned-only (procedural NPCs are
//     picked up after their upgrade by the throttled re-run inside
//     updateNPCProps).
//   * updateNPCProps(npcs, dt) — per-frame: carried props stay VISIBLE
//     (undoes updateNPCActivity hiding food/drink while walking),
//     shopping bags sway with the walk, throttled re-assignment.
//   * npcFreezeWatchdog(npcs, dt) — no NPC may read as frozen: any
//     walker with <2 cm movement over 8 s AND <0.05 rad arm motion
//     over the trailing 2 s gets nudged (turns away from the blocker
//     + steps aside + walks on). Chat/sit/browse/shopkeep NPCs whose
//     animation is literally zero (<0.005 rad — no clip at all) get
//     their clip re-played, or are reported as stillStatic.
//     Sleepers + invisible (inside-home) NPCs are exempt.
//   * attachBusDoors(group, opts) — framed sliding door panels (dark
//     frame + glass upper + LIGHT lower panel + handle strip) over a
//     dark doorway recess + step light, so OPEN reads as a black gap
//     with a light frame at 30 m+. Returns the exact busDoor contract
//     {panelA, panelB, closedA, closedB, slide, open, target, mode}
//     that vehicles.js update() and the city-traffic.js bus loop
//     already drive — zero changes to their door code.
// The coordinator wires it in (patch specs in r13-w48-notes.md):
//   index.html boot (after attachNPCClips) + frame loop (after
//   updateNPCClips, both call sites) + vehicles.js GLB car branch
//   (bus/busAC) + city-traffic.js buildBusMesh + city-pkvehicles.js
//   addBusDoor. No deploy, no APK, no sign-in (W48 owns this file only).
import * as THREE from 'three';

// Visible-prop targets (of ~110 NPCs). Phone 18 + food 6 + drink 6 +
// bag 22 = 52 walkers with a right-hand prop, 22 with a left-hand bag
// (bags overlap phones/foods — a shopper can hold a phone AND a bag),
// plus up to 4 chat drinks. ~50% of NPCs carry something visible.
export const PROP_TARGETS = Object.freeze({
  phone: 18, food: 6, drink: 6, bag: 22, chatDrink: 4,
});
export const FREEZE_MAX_STATIC_SEC = 8; // a bounded wait (eat/drink/shop
// pause <= 6 s) never trips this; a separation pause can be indefinite.
export const FREEZE_MOVE_EPS = 0.02;   // <2 cm in the window = not moving
export const FREEZE_POSE_EPS = 0.10;   // <0.10 rad arm range (trailing
// 2 s) = not animating (idle steady-state is ~0.06 rad — reads frozen;
// talk is 0.61+ rad, walk 0.86+ rad, so the bar is far below real motion)
export const FREEZE_POSE_EPS_STILL = 0.005; // non-walkers: literally zero
// motion = no clip at all (idle-playing sitters are ~0.01-0.03 rad)

// ---- shared prop materials / geometries (one set, no per-NPC cost) ----
let _mats = null;
function propMaterials() {
  if (_mats) return _mats;
  _mats = {
    // Phone: silver case (reads as a light rectangle in the hand from
    // behind) + emissive screen (glows toward the face, catches the
    // eye from the front/side). A real phone's screen IS its visible
    // part — the old 0x141414 slab had nothing to catch the eye.
    phoneCase: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.7, roughness: 0.35 }),
    phoneScreen: new THREE.MeshStandardMaterial({ color: 0x0e2a3a, emissive: 0x86c9ff, emissiveIntensity: 1.1, roughness: 0.25 }),
    // Snack: warm bun + white paper wrapper band + green filling sliver.
    snackBun: new THREE.MeshStandardMaterial({ color: 0xc98d4a, roughness: 0.8 }),
    snackWrap: new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.9 }),
    snackFill: new THREE.MeshStandardMaterial({ color: 0x4a7a3a, roughness: 0.9 }),
    // Takeaway cup: white cup + brown lid + red straw.
    cup: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }),
    cupLid: new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.6 }),
    straw: new THREE.MeshStandardMaterial({ color: 0xd23b3b, roughness: 0.5 }),
    // Shopping bag: kraft paper + dark handles + white printed panel.
    bagKraft: new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.9 }),
    bagRed: new THREE.MeshStandardMaterial({ color: 0xc23b3b, roughness: 0.9 }),
    bagBlue: new THREE.MeshStandardMaterial({ color: 0x2e7fc2, roughness: 0.9 }),
    bagHandle: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }),
    bagPrint: new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.9 }),
    // Cricket bat: wood blade + dark handle.
    batWood: new THREE.MeshStandardMaterial({ color: 0x8a6b45, roughness: 0.7 }),
    batHandle: new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 }),
  };
  return _mats;
}
const BAG_COLORS = ['bagKraft', 'bagRed', 'bagBlue'];
const _unitBox = new THREE.BoxGeometry(1, 1, 1);
function _box(mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(_unitBox, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}

// Build one prop. Sizes are REAL metres (a phone is 0.08 x 0.155 m);
// the caller scale-compensates for the hand's world scale (see
// attachPropToHand). The returned group is parented to the hand bone;
// its origin is the grip point. userData.propKind = kind.
export function buildPropMesh(kind, seed = 0) {
  const M = propMaterials();
  const g = new THREE.Group();
  g.userData.propKind = kind;
  if (kind === 'phone') {
    // Silver case + bright screen on the +z face (toward the face
    // when the phoneHeld overlay raises the hand). Reads from both
    // sides: light case from behind, glowing screen from the front.
    g.add(_box(M.phoneCase, 0.08, 0.155, 0.012));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.14), M.phoneScreen);
    screen.position.set(0, 0, 0.007);
    g.add(screen);
  } else if (kind === 'food') {
    // Wrapped snack: bun + white wrapper band + green filling sliver.
    g.add(_box(M.snackBun, 0.15, 0.07, 0.11));
    g.add(_box(M.snackFill, 0.152, 0.014, 0.112, 0, -0.005, 0));
    g.add(_box(M.snackWrap, 0.155, 0.032, 0.115, 0, -0.02, 0));
  } else if (kind === 'drink') {
    // Takeaway cup with lid + straw, axis along local +Y (the hand's
    // finger direction, so it stands upright in a raised hand).
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.12, 12), M.cup);
    g.add(cup);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.018, 12), M.cupLid);
    lid.position.y = 0.068;
    g.add(lid);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), M.straw);
    straw.position.set(0.012, 0.1, 0);
    straw.rotation.z = -0.22;
    g.add(straw);
  } else if (kind === 'bag') {
    // Shopping bag: coloured paper body + two handle loops + a white
    // printed front panel. Origin at the handle tops; the body hangs
    // below (-Y), so it swings from the hand like a real bag.
    const col = M[BAG_COLORS[Math.abs(seed) % BAG_COLORS.length]];
    g.add(_box(col, 0.24, 0.30, 0.13, 0, -0.17, 0));
    g.add(_box(M.bagPrint, 0.20, 0.16, 0.006, 0, -0.16, 0.068));
    for (const s of [-1, 1]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 12, Math.PI), M.bagHandle);
      handle.position.set(s * 0.06, -0.02, 0);
      g.add(handle);
    }
  } else if (kind === 'bat') {
    // Cricket bat: wood blade + dark handle, grip at the origin.
    g.add(_box(M.batWood, 0.11, 0.55, 0.04, 0, -0.2, 0));
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), M.batHandle);
    handle.position.y = 0.14;
    g.add(handle);
  } else {
    return null;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

// Find the hand bone of an NPC record. Skinned: the real Mixamo hand
// bone by name (exists in all 4 NPC GLBs — verified from the GLB
// JSON). Procedural fallback: the arm pivot (its -Y end is the hand).
// Returns { obj, isBone }.
function findHand(npc, side) {
  const right = side !== 'left';
  if (npc && npc.skinned && npc.group) {
    const bone = npc.group.getObjectByName(right ? 'RightHand' : 'LeftHand')
      || npc.group.getObjectByName(right ? 'RightForeArm' : 'LeftForeArm');
    if (bone) return { obj: bone, isBone: true };
  }
  const pivot = right ? npc.armR : npc.armL;
  if (pivot) return { obj: pivot, isBone: false };
  return null;
}

// THE UNIT FIX: the world scale of the object a prop hangs from.
// A skinned hand bone's world scale is ~0.0053 (armature 0.01 cm
// scale x group 0.53) — a prop built in metres must be scaled by
// 1/0.0053 (~189x) to render at real size. A procedural arm pivot's
// world scale is ~1, so the same code is a no-op there. Measured
// from the live matrixWorld, never assumed — different rigs have
// different group scales (sara 1.08 -> 0.0108).
const _wsV = new THREE.Vector3();
function handWorldScale(npc, handObj) {
  try {
    if (npc && npc.group) npc.group.updateMatrixWorld(true);
    if (!handObj) return 1;
    _wsV.setFromMatrixColumn(handObj.matrixWorld, 0);
    const s = _wsV.length();
    return s > 1e-6 ? s : 1;
  } catch (e) { return 1; }
}

// Grip offsets in REAL METRES (divided by the hand world scale to get
// bone-local units). Skinned hand bone: +Y runs toward the fingers,
// so the phone sits 7 cm along the hand, in the palm. Procedural
// pivot: the origin is the shoulder and -Y runs down the arm, so the
// hand end is -0.58 m.
function gripOffsetMetres(kind, side, isBone) {
  if (!isBone) return [0, -0.58, 0.04];
  if (kind === 'bag') return [0, 0.03, 0.01];
  return [0, 0.07, 0.03];
}

// Place a built prop group onto a hand object at true size: scale =
// 1 / hand world scale, position = grip offset (metres) / hand world
// scale. Works for skinned bones and procedural pivots alike.
function placeProp(npc, hand, mesh, kind, side) {
  const ws = handWorldScale(npc, hand.obj);
  mesh.scale.setScalar(1 / ws);
  const off = gripOffsetMetres(kind, side, hand.isBone);
  mesh.position.set(off[0] / ws, off[1] / ws, off[2] / ws);
  hand.obj.add(mesh);
  return ws;
}

// Attach a prop to an NPC's hand. Right-hand kinds (phone/food/drink/
// bat) use npc._prop / npc._propKind — the SAME fields city-people.js
// uses, so the existing upgrade path moves them and updateNPCActivity
// sees them. Bags go on the LEFT hand as npc._bagProp (never clobbers
// a right-hand prop — a shopper can hold a phone AND a bag).
// Returns the prop group, or null when no hand was found.
export function attachPropToHand(npc, kind, side = 'right', seed = 0) {
  if (!npc || !kind) return null;
  const hand = findHand(npc, side);
  if (!hand) return null;
  const mesh = buildPropMesh(kind, seed + (side === 'left' ? 1 : 0));
  if (!mesh) return null;
  mesh.userData.w48 = true;
  placeProp(npc, hand, mesh, kind, side);
  if (side === 'left') {
    npc._bagProp = mesh;
    npc._bagKind = kind;
  } else {
    npc._prop = mesh;
    npc._propKind = kind;
  }
  return mesh;
}

// Replace EVERY original sub-mm prop (phone/food/drink/bat from
// attachProp in city-people.js) with a true-size build, in place
// (same parent + grip). The old mesh shares the module-level boxGeo
// — never dispose it, just unparent it. Returns the count replaced.
// The parent tells us the side + bone/pivot: RightHand/RightForeArm
// (skinned right), LeftHand/LeftForeArm (skinned left),
// RightArm/LeftArm pivots (procedural — props are never parented to
// a skinned RightArm bone, so that name means a procedural pivot).
function parentSide(parent) {
  if (!parent || !parent.name) return { side: 'right', isBone: true };
  const nm = parent.name;
  if (nm === 'LeftHand' || nm === 'LeftForeArm') return { side: 'left', isBone: true };
  if (nm === 'RightHand' || nm === 'RightForeArm') return { side: 'right', isBone: true };
  return { side: nm === 'LeftArm' ? 'left' : 'right', isBone: false };
}
export function upgradeExistingProps(npcs) {
  let upgraded = 0;
  for (const n of npcs || []) {
    if (!n || !n._prop || !n._prop.parent || !n._propKind) continue;
    const parent = n._prop.parent;
    const kind = n._propKind;
    const { side, isBone } = parentSide(parent);
    if (n._prop.userData && n._prop.userData.w48) {
      // Already a W48 build — but the upgrade path may have MOVED it
      // to a new hand (different world scale) without rescaling it:
      // re-place it at the current hand so it stays true-size.
      placeProp(n, { obj: parent, isBone }, n._prop, kind, side);
      continue;
    }
    const mesh = buildPropMesh(kind, 0);
    if (!mesh) continue;
    parent.remove(n._prop);
    mesh.userData.w48 = true;
    placeProp(n, { obj: parent, isBone }, mesh, kind, side);
    n._prop = mesh;
    upgraded++;
  }
  return upgraded;
}

// Assign visible props across the crowd. Skinned walkers only (a prop
// parented to a procedural arm pivot would be LOST by the upgrade —
// upgradeNPCToSkinned moves only npc._prop, and only to the right
// hand; the throttled re-run inside updateNPCProps picks procedural
// NPCs up after they upgrade). Idempotent: NPCs already processed
// (npc._propsAssigned) are skipped, so re-runs are cheap and safe.
// Deterministic order (build order, no Math.random) so the census is
// stable run to run. A walker may carry BOTH a right-hand prop AND a
// left-hand bag (two passes). Returns a census object.
export function assignNPCProps(npcs, opts = {}) {
  const targets = { ...PROP_TARGETS, ...(opts.targets || {}) };
  const census = {
    total: (npcs || []).length, skinned: 0, withRightProp: 0, withBag: 0, withAny: 0,
    byKind: { phone: 0, food: 0, drink: 0, bag: 0, bat: 0 },
    upgradedProps: 0, assignedNow: 0,
  };
  const list = npcs || [];
  census.upgradedProps = upgradeExistingProps(list);
  // Count what already exists (original props + earlier runs).
  for (const n of list) {
    if (n.skinned) census.skinned++;
    if (n._propKind && census.byKind[n._propKind] !== undefined) census.byKind[n._propKind]++;
    if (n._prop) census.withRightProp++;
    if (n._bagProp) { census.withBag++; census.byKind.bag++; }
    if (n._prop || n._bagProp) census.withAny++;
  }
  const need = (k) => Math.max(0, targets[k] - census.byKind[k]);
  const walkers = list.filter((n) => n && n.mode === 'walk' && n.skinned && !n.child && !n._propsAssigned);
  // Pass 1 — right-hand props (phone/food/drink), round-robin.
  const kinds = ['phone', 'food', 'phone', 'drink', 'phone'];
  let ki = 0;
  for (let wi = 0; wi < walkers.length; wi++) {
    const n = walkers[wi];
    if (n._prop) continue;
    let placed = false;
    for (let tries = 0; tries < kinds.length; tries++) {
      const kind = kinds[(ki + tries) % kinds.length];
      if (need(kind) <= 0) continue;
      if (attachPropToHand(n, kind, 'right', wi)) {
        census.byKind[kind]++; census.withRightProp++; census.withAny++; census.assignedNow++; placed = true;
      }
      if (placed) { ki = (ki + tries + 1) % kinds.length; break; }
    }
  }
  // Pass 2 — shopping bags (left hand), shop walkers first, then
  // walkers WITHOUT a right-hand prop first (so each bag makes a NEW
  // NPC visibly carry something), then the rest by index. A walker
  // that already holds a phone may ALSO carry a bag — that is how
  // the bag target is reachable at all (only ~35 adult walkers are
  // prop-free, but 47 adult walkers exist).
  const bagOrder = [...walkers].sort((a, b) =>
    (((b.activity === 'shop') ? 1 : 0) - ((a.activity === 'shop') ? 1 : 0))
    || ((a._prop ? 1 : 0) - (b._prop ? 1 : 0)));
  for (let bi = 0; bi < bagOrder.length && need('bag') > 0; bi++) {
    const n = bagOrder[bi];
    if (n._bagProp) continue;
    if (attachPropToHand(n, 'bag', 'left', bi)) {
      census.byKind.bag++; census.withBag++; census.assignedNow++;
      if (!n._prop) census.withAny++;
    }
  }
  for (const n of walkers) n._propsAssigned = true;
  // Chat pairs: a drink in hand while talking reads instantly.
  let chatDrinks = 0;
  for (let ci = 0; ci < list.length && chatDrinks < targets.chatDrink; ci++) {
    const n = list[ci];
    if (!n || n.mode !== 'chat' || !n.skinned || n.child || n._propsAssigned || n._prop) continue;
    if (attachPropToHand(n, 'drink', 'right', ci)) {
      census.byKind.drink++; census.withRightProp++; census.withAny++; census.assignedNow++; chatDrinks++;
    }
    n._propsAssigned = true;
  }
  // Mark every remaining skinned NPC processed so re-runs stay cheap.
  for (const n of list) if (n && n.skinned) n._propsAssigned = true;
  return census;
}

// Per-frame prop upkeep. Call AFTER updateNPCClips (same place, both
// call sites in index.html) so it wins over updateNPCActivity's
// hiding: a carried snack/cup/phone is visible while walking, not
// only while eating — hiding a carried item is the bug. Bags sway
// with the walk phase (still when the NPC stands still, as a real
// bag would). Every 5 s it re-runs assignNPCProps to catch NPCs that
// upgraded to skinned since boot.
let _assignT = 0;
export function updateNPCProps(npcs, dt) {
  let reshow = 0, sway = 0;
  for (const n of npcs || []) {
    if (!n) continue;
    if (n._prop && !n._prop.visible) { n._prop.visible = true; reshow++; }
    if (n._bagProp) {
      if (!n._bagProp.visible) { n._bagProp.visible = true; reshow++; }
      const ph = n.phase || 0;
      n._bagProp.rotation.z = Math.sin(ph) * 0.07;
      n._bagProp.rotation.x = Math.abs(Math.sin(ph)) * 0.03;
      sway++;
    }
  }
  _assignT += dt || 0;
  let newlyAssigned = 0;
  if (_assignT >= 5) {
    _assignT = 0;
    newlyAssigned = assignNPCProps(npcs).assignedNow;
  }
  return { reshow, sway, newlyAssigned };
}

// ---- FROZEN-NPC WATCHDOG -------------------------------------------
// Sample every 0.25 s: group position + the RightArm bone's world
// quaternion, kept as a trailing 2 s ring of samples. A walker that
// has not MOVED (<2 cm) for a full 8 s window AND whose arm has not
// moved (<0.05 rad over the trailing 2 s — the idle clip's
// steady-state is ~0.04 rad, so a paused walker reads as frozen)
// gets nudged: turn away from the blocker, step aside, walk on.
// Chat/sit/browse/shopkeep NPCs stand still by design — only a
// literally-zero animation (<0.005 rad: no clip at all) is a freeze
// for them, and the fix is a clip re-play (or a stillStatic report
// when there is no clip player to re-play — the real fix for that is
// clip attach, W27 P-NPC + the index.html re-attach).
// Exempt: sleepers (lying still is correct), invisible NPCs (a home
// walker inside its house), NPCs with no group.
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
function armQuat(n) {
  try {
    const bone = n.skinned && n.group
      ? (n.group.getObjectByName('RightArm') || n.group.getObjectByName('RightForeArm'))
      : n.armR;
    if (!bone) return null;
    bone.getWorldQuaternion(_q1);
    return _q1.clone();
  } catch (e) { return null; }
}
function angleBetweenQuats(a, b) {
  _q2.copy(a).invert().multiply(b);
  return 2 * Math.acos(Math.min(1, Math.abs(_q2.w)));
}
function trailingRange(samples) {
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    for (let j = i + 1; j < samples.length; j++) {
      max = Math.max(max, angleBetweenQuats(samples[i].q, samples[j].q));
    }
  }
  return max;
}

export function npcFreezeWatchdog(npcs, dt, opts = {}) {
  const maxStatic = opts.maxStaticSec || FREEZE_MAX_STATIC_SEC;
  const moveEps = opts.moveEps || FREEZE_MOVE_EPS;
  const poseEps = opts.poseEps || FREEZE_POSE_EPS;
  const stillEps = opts.stillEps || FREEZE_POSE_EPS_STILL;
  const playerPos = opts.playerPos || null;
  const stats = { checked: 0, frozen: 0, nudged: [], replayed: [], stillStatic: [] };
  for (const n of npcs || []) {
    if (!n || !n.group) continue;
    if (n.mode === 'sleep' || n.group.visible === false) {
      // Hidden (a home walker inside its house) or asleep: the hidden
      // time is NOT stasis — a walker reappears at the same door point
      // it vanished from, so drop its freeze window and start fresh on
      // reappearance instead of counting the house time against it.
      // (Proven by probe: a home walker 'static 17.9 s' was inside its
      // house for insideDur 17.7 s; the exit branch moves it fine.)
      if (n._freeze) { n._freeze.posT = 0; n._freeze.samples.length = 0; }
      continue;
    }
    if (n.mode !== 'walk' && n.mode !== 'chat' && n.mode !== 'sit' && n.mode !== 'browse' && n.mode !== 'shopkeep') continue;
    const fz = n._freeze || (n._freeze = {
      t: 0, sampleT: 0, posT: 0, startX: 0, startZ: 0, samples: [], nudges: 0,
    });
    fz.t += dt || 0;
    fz.posT += dt || 0; // sim time since the position window started
    fz.sampleT += dt || 0;
    if (fz.sampleT < 0.25) continue;
    fz.sampleT = 0;
    stats.checked++;
    const px = n.group.position.x, pz = n.group.position.z;
    const q = armQuat(n);
    if (fz.samples.length === 0) {
      fz.startX = px; fz.startZ = pz; fz.posT = 0;
    }
    if (q) {
      fz.samples.push({ t: fz.t, q });
      while (fz.samples.length > 1 && fz.t - fz.samples[0].t > 2) fz.samples.shift();
    }
    const moved = Math.hypot(px - fz.startX, pz - fz.startZ);
    if (moved >= moveEps) {
      // Moved — restart the position window from here.
      fz.startX = px; fz.startZ = pz; fz.posT = 0;
      continue;
    }
    if (fz.posT < maxStatic) continue;
    // Position-static for a full window — check the animation.
    const range = trailingRange(fz.samples);
    const eps = n.mode === 'walk' ? poseEps : stillEps;
    if (range >= eps) {
      // Animating (idle sway / talk gestures) — alive, restart.
      fz.startX = px; fz.startZ = pz; fz.posT = 0;
      continue;
    }
    // FROZEN: no movement + no animation change for a full window.
    stats.frozen++;
    if (n.mode === 'walk') {
      // Turn away from the blocker + step aside + walk on — what a
      // real person does when someone stands in their way. The
      // forward/backward choice keeps the NPC moving AWAY from the
      // player when the player is the blocker; the lateral step uses
      // the existing 'player' sidestep mechanism (separateNPCs holds
      // it while the player is near, releases it when clear).
      const dx = playerPos ? playerPos.x - px : 0;
      const dz = playerPos ? playerPos.z - pz : 0;
      const pDist = Math.hypot(dx, dz);
      let away = 0;
      if (playerPos && pDist < 2.5) {
        const dirX = n.axis === 'z' ? 0 : n.dir;
        const dirZ = n.axis === 'z' ? n.dir : 0;
        const ahead = (dx * dirX + dz * dirZ) / Math.max(pDist, 0.001);
        if (ahead > 0) n.dir *= -1; // player is in front: turn around
        away = (n.axis === 'z' ? (dx >= 0 ? 1 : -1) : (dz >= 0 ? 1 : -1));
      } else {
        away = (fz.nudges % 2 === 0) ? 1 : -1;
      }
      n.pos += n.dir * 1.5;
      // ROUND 13 (W13): inverted ped leg (from > to) — clamp to min/max ends.
      const _lo = Math.min(n.from, n.to), _hi = Math.max(n.from, n.to);
      if (n.pos > _hi) { n.pos = _hi; n.dir = -1; }
      if (n.pos < _lo) { n.pos = _lo; n.dir = 1; }
      n._shift = away * 0.5;
      n._shiftPeer = 'player';
      n.fixed = n._baseFixed + n._shift;
      n._pauseT = 0;
      if (n.axis === 'z') n.group.position.set(n.fixed, n.group.position.y, n.pos);
      else n.group.position.set(n.pos, n.group.position.y, n.fixed);
      n.group.rotation.y = n.axis === 'z' ? (n.dir > 0 ? 0 : Math.PI) : (n.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      fz.nudges++;
      stats.nudged.push({ mode: n.mode, activity: n.activity || null, nudges: fz.nudges });
    } else {
      // Chat / sit / browse / shopkeep: never move them — re-play
      // their clip instead.
      let ok = false;
      try {
        if (n._clipPlayer && typeof n._clipPlayer.play === 'function') {
          const cur = n._clipPlayer.currentClipName
            || (n.mode === 'chat' ? 'talk' : (n.mode === 'sit' ? 'sit' : 'idle'));
          ok = !!n._clipPlayer.play(cur);
        }
      } catch (e) { ok = false; }
      if (ok) stats.replayed.push({ mode: n.mode });
      else stats.stillStatic.push({ mode: n.mode, activity: n.activity || null });
    }
    fz.startX = n.group.position.x; fz.startZ = n.group.position.z; fz.posT = 0;
  }
  return stats;
}

// ---- BUS DOORS ------------------------------------------------------
// Framed sliding door panels over a dark doorway recess, so OPEN
// reads at 30 m+ as a black gap with a light frame — the old bare dark
// glass panels (0x11151c) sliding along a glass-sided bus read as
// nothing at any distance. Returns the EXACT busDoor contract that
// vehicles.js update() and the city-traffic.js bus loop already drive:
//   { panelA, panelB, doorA, doorB, closedA, closedB, slide, open,
//     target, mode }
// The caller sets group.userData.busDoor = the return value
// (vehicles.js createVehicle reads it; city-traffic.js buildBusMesh
// returns doorA/doorB for its loop). No changes to the door-driving
// code are needed. Panels slide along local z (closed centres
// doorZ0/doorZ1, open they slide +-slide); side '+x' = drivable bus
// kerb (panels at x +1.26), '-x' = traffic bus kerb (x -1.28).
// Recess: a near-black box just INSIDE the body side, hidden behind
// the closed panels, revealed as a dark opening when they slide.
let _doorMats = null;
function doorMaterials() {
  if (_doorMats) return _doorMats;
  _doorMats = {
    frame: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.5, metalness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.15, metalness: 0.5 }),
    lower: new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.4, metalness: 0.3 }),
    handle: new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.8 }),
    recess: new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.95 }),
    stepLight: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc06a, emissiveIntensity: 1.6 }),
  };
  return _doorMats;
}
export const BUS_DOOR_PRESETS = Object.freeze({
  drivable: { side: '+x', x: 1.26, doorZ0: 3.025, doorZ1: 3.775, y: 1.3, h: 1.85, slide: 0.7 },
  traffic: { side: '-x', x: -1.28, doorZ0: 3.025, doorZ1: 3.775, y: 1.3, h: 1.85, slide: 0.7 },
  pk: { side: '+x', x: 1.26, doorZ0: 3.025, doorZ1: 3.775, y: 1.3, h: 1.85, slide: 0.7 },
});

export function attachBusDoors(group, opts = {}) {
  if (!group) return null;
  const p = { ...BUS_DOOR_PRESETS.drivable, ...opts };
  const M = doorMaterials();
  const sideSign = p.side === '-x' ? -1 : 1;
  const midZ = (p.doorZ0 + p.doorZ1) / 2;
  // Dark doorway recess (inside the body side — hidden while closed).
  const recess = new THREE.Mesh(_unitBox, M.recess);
  recess.scale.set(0.08, p.h - 0.1, (p.doorZ1 - p.doorZ0) + 0.72 + 0.3);
  recess.position.set(p.x - sideSign * 0.08, p.y, midZ);
  group.add(recess);
  // Warm step light inside the recess (visible when the doors open).
  const step = new THREE.Mesh(_unitBox, M.stepLight);
  step.scale.set(0.04, 0.03, 0.9);
  step.position.set(p.x - sideSign * 0.05, p.y - p.h / 2 + 0.12, midZ);
  group.add(step);
  function makePanel(closedZ) {
    const panel = new THREE.Group();
    // Dark frame (slightly larger, behind everything).
    panel.add(_box(M.frame, 0.07, p.h, 0.76));
    // Glass upper half.
    panel.add(_box(M.glass, 0.05, p.h * 0.52, 0.68, 0, p.h * 0.22, 0));
    // LIGHT solid lower half — the part that makes the slide visible.
    panel.add(_box(M.lower, 0.055, p.h * 0.42, 0.68, 0, -p.h * 0.27, 0));
    // Bright handle strip on the meeting edge.
    panel.add(_box(M.handle, 0.02, p.h * 0.5, 0.04, sideSign * 0.02, 0, 0));
    panel.position.set(p.x, p.y, closedZ);
    group.add(panel);
    return panel;
  }
  const panelA = makePanel(p.doorZ0);
  const panelB = makePanel(p.doorZ1);
  const busDoor = {
    panelA, panelB, doorA: panelA, doorB: panelB,
    closedA: p.doorZ0, closedB: p.doorZ1, slide: p.slide,
    open: 0, target: 0, mode: 'auto',
  };
  group.userData.busDoor = busDoor;
  return busDoor;
}

// Projected pixel height of a real-world size at a distance — the
// visibility bar for props at play distance (fovDeg vertical,
// screenH in px). A 0.16 m phone at 8 m on a 60 deg FOV, 1080p
// screen is ~12 px; the old sub-mm phone was ~0 px.
export function propProjectedPixels(sizeM, distM, fovDeg = 60, screenH = 1080) {
  const h = 2 * distM * Math.tan((fovDeg * Math.PI) / 360);
  return (sizeM / h) * screenH;
}
