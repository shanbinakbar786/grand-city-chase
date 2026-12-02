/**
 * Grand City Chase — GYM + BARBER + TATTOO shops (Worker W6, Round 13)
 * ======================================================================
 * Three enterable shops on the NORTH side of the EW avenue, mirroring
 * the Round-12 Shop Row on the south side (modules/city-terrain.js):
 *
 *   GYM          x 164..186, z -28..-12, door (175,-12) — treadmills,
 *                punching bag, weights/bench. WORKOUT activity: ~5 s,
 *                restores HEALTH +20 (see below).
 *   BARBER SHOP  x 200..222, z -28..-12, door (211,-12) — chair, mirror,
 *                tools, rotating striped pole. HAIRCUT activity.
 *   TATTOO SHOP  x 226..250, z -28..-12, door (238,-12) — tattoo chair/
 *                bed, ink tray, lamp, flash designs on the wall.
 *                TATTOO activity.
 *
 * Sites probed FREE against all 1293 existing colliders (the only
 * nearby collider is a lamp post at (190,-14.5), in the gap between
 * the gym and the barber — outside all three buildings). Fronts face
 * SOUTH (+z) toward the avenue; signs rotY 0. 7 m clear of the avenue
 * edge (z=-5) + sidewalk.
 *
 * GYM EFFECT — NO stamina/energy stat exists anywhere in the game
 * (missions.js has only health 0-100 + coins; characters.js computes
 * walk/run speed inside player.update() with no external multiplier
 * hook). So the workout restores HEALTH +20 (clamped at 100), free,
 * 60 s cooldown, ~5 s activity time (the 5 s is UI time on the
 * coordinator side; workout() applies the effect). No fake stamina
 * stat is invented. Pure function, unit-tested in the harness.
 *
 * HAIRCUT — HAIR IS BAKED INTO THE MIXAMO GLB. No new model, no
 * re-rig. What is honestly changeable at runtime (verified in code):
 *   - Male rigs (Arslan/Remy, Danish/Adam): the hair mesh has its OWN
 *     material ('Hairmat'/'Hair' — modules/skinned.js L261-265), cloned
 *     per instance, so tinting it changes ONLY the hair colour.
 *     applyHaircut() finds it by traversing player.group for materials
 *     named 'Hairmat'/'Hair' (player exposes .group, not the materials
 *     Map — characters.js). A real SHAPED haircut (shorter/different
 *     geometry) is IMPOSSIBLE — only the colour changes.
 *   - Female rigs (Sara/Megan, Ayesha): hair shares ONE texture atlas
 *     with skin + dress (skinned.js header + varyNPCAppearance) —
 *     tinting it would tint the skin. Colour styles REFUSE with an
 *     honest message; the CAP option is offered instead.
 *   - Procedural fallback player: hair meshes share an unnamed hairM
 *     material that parts does not expose — colour tint unreachable,
 *     cap only.
 *   - CAP: a cap mesh parented to player.rig.Head (exists on skinned
 *     AND procedural rigs) — works for ALL 4 characters.
 *
 * TATTOO — same GLB constraint: ink cannot go INTO the skin texture.
 * The effect is a decal: a curved cylinder-segment plane carrying a
 * canvas texture of the design, parented to player.rig.RightForeArm
 * (skinned bone AND procedural elbow pivot — same rig key). It reads
 * as a tattoo at play distance; at extreme close-up it is visibly a
 * flat patch on the arm. Size is normalised by player.group.scale so
 * it renders ~0.10 m wide on every character.
 *
 *   export function buildStyle(ctx) -> { colliders, tris, meshes,
 *     facadeMats: [], style, update, setAnimationEnabled }
 *   export const STYLE_SHOPS / GYM_WORKOUT / HAIR_STYLES / TATTOO_DESIGNS
 *   export function workout(state, nowMs?) / applyHaircut(player, state, styleId)
 *   export function applyTattoo(player, state, designId) / removeTattoo(player)
 *   export function getHairStyles() / getTattooDesigns()
 *   export const STYLE_NPC_SPOTS
 *
 * ANIMATION: buildStyle returns update(dt, elapsed) — treadmill belts
 * scroll + rollers spin, heavy bag swings, barber pole rotates, tattoo
 * lamp flickers. setAnimationEnabled(on) stops them (Low tier, W14
 * pattern). Wiring is PATCH SPEC W6-1 (world.js, coordinator applies).
 */
import * as THREE from 'three';

// ------------------------------------------------------------------
// Sites (locked; probed free — see header).
// ------------------------------------------------------------------
export const STYLE_SHOPS = Object.freeze([
  { id: 'gym', name: 'GYM', nameUr: 'جم', cx: 175, x0: 164, x1: 186, frontZ: -12, backZ: -28, h: 7, signColor: '#ffd27a', sub: 'WORKOUT • FITNESS', door: { x: 175, z: -12 }, inside: [175, -16], activity: { id: 'gym-workout', x: 175, z: -20, r: 3.5, label: 'Gym Workout', labelUr: 'جم میں ورزش', action: 'gym-workout' } },
  { id: 'barber', name: 'BARBER SHOP', nameUr: 'حجام کی دکان', cx: 211, x0: 200, x1: 222, frontZ: -12, backZ: -28, h: 6, signColor: '#00e5ff', sub: 'HAIRCUT • STYLE', door: { x: 211, z: -12 }, inside: [211, -16], activity: { id: 'barber', x: 211, z: -22, r: 3, label: 'Barber Shop', labelUr: 'حجام کی دکان', action: 'barber' } },
  { id: 'tattoo', name: 'TATTOO SHOP', nameUr: 'ٹیٹو کی دکان', cx: 238, x0: 226, x1: 250, frontZ: -12, backZ: -28, h: 6, signColor: '#ff2d95', sub: 'TATTOO • DESIGNS', door: { x: 238, z: -12 }, inside: [238, -16], activity: { id: 'tattoo', x: 238, z: -19.5, r: 3, label: 'Tattoo Shop', labelUr: 'ٹیٹو کی دکان', action: 'tattoo' } },
]);

// NPC spots for W1: [x, z, y, rotY, role] — all outside colliders.
export const STYLE_NPC_SPOTS = [
  [175, -24, 0, Math.PI, 'trainer'],
  [212.5, -24.5, 0, -Math.PI / 2, 'barber'], // east of the chair (the old
  // (211,-25.5) sat exactly 0.45 m from the chair collider edge — the
  // resolver's radius made it flip blocked on float error)
  [238, -25.5, 0, 0, 'tattoo-artist'],
  [172, -16, 0, Math.PI / 2, 'gym-member'],
  [180, -16, 0, -Math.PI / 2, 'gym-member'],
  [207, -16, 0, Math.PI / 2, 'barber-customer'],
  [234, -16, 0, -Math.PI / 2, 'tattoo-customer'],
];

// ------------------------------------------------------------------
// Pure logic (no THREE, no DOM) — gym / barber / tattoo services.
// ------------------------------------------------------------------
export const GYM_WORKOUT = Object.freeze({
  healthRestore: 20, cooldownSeconds: 60, durationSeconds: 5,
});

export function workout(state, nowMs = Date.now()) {
  const s = state || {};
  const health0 = typeof s.health === 'number' ? s.health : 100;
  const until = typeof s.workoutCooldownUntil === 'number' ? s.workoutCooldownUntil : 0;
  if (nowMs < until) {
    const secondsLeft = Math.ceil((until - nowMs) / 1000);
    return { ok: false, reason: 'cooldown', secondsLeft, health: health0,
      toast: `Gym — rest ${secondsLeft}s before the next workout`,
      toastUr: `جم — اگلی ورزش سے پہلے ${secondsLeft} سیکنڈ آرام کریں` };
  }
  const healthRestored = Math.min(GYM_WORKOUT.healthRestore, 100 - health0);
  const health = Math.min(100, health0 + GYM_WORKOUT.healthRestore);
  s.health = health;
  s.workoutCooldownUntil = nowMs + GYM_WORKOUT.cooldownSeconds * 1000;
  return { ok: true, reason: 'worked-out', health, healthRestored,
    toast: `Workout done! +${healthRestored} health`,
    toastUr: `ورزش مکمل! صحت +${healthRestored}` };
}

export const HAIR_STYLES = Object.freeze([
  { id: 'black', name: 'Classic Black', nameUr: 'کلاسک کالا', price: 50, color: 0x17110c, cap: false },
  { id: 'brown', name: 'Dark Brown', nameUr: 'گہرا بھورا', price: 50, color: 0x4a2c14, cap: false },
  { id: 'blonde', name: 'Blonde', nameUr: 'سنہرا', price: 50, color: 0xc8a24a, cap: false },
  { id: 'grey', name: 'Silver Grey', nameUr: 'چاندی جیسا سرمئی', price: 50, color: 0x9a9a9a, cap: false },
  { id: 'auburn', name: 'Auburn Red', nameUr: 'سرخی مائل', price: 50, color: 0x7a1f0d, cap: false },
  { id: 'cap', name: 'Navy Cap', nameUr: 'نیلی ٹوپی', price: 80, color: 0x1a2a6b, cap: true },
]);
export function getHairStyles() { return HAIR_STYLES.map((s) => ({ ...s })); }

export const TATTOO_DESIGNS = Object.freeze([
  { id: 'dragon', name: 'Dragon', nameUr: 'ڈریگن', price: 100 },
  { id: 'rose', name: 'Rose', nameUr: 'گلاب', price: 100 },
  { id: 'anchor', name: 'Anchor', nameUr: 'لنگر', price: 100 },
]);
export function getTattooDesigns() { return TATTOO_DESIGNS.map((d) => ({ ...d })); }

function _coinsOf(state) { return (state && typeof state.coins === 'number') ? state.coins : 0; }
function _notEnough(state, price, itemName, itemNameUr) {
  return { ok: false, reason: 'not-enough-coins', price, coins: _coinsOf(state),
    toast: `Not enough coins — ${itemName} costs ${price} coins`,
    toastUr: `سکے کم ہیں — ${itemNameUr} کی قیمت ${price} سکے ہے` };
}
function _findHairMaterials(player) {
  // Skinned: cloned materials keep their names ('Hairmat'/'Hair').
  // Traverse player.group — the player object does not expose the
  // materials Map (characters.js), and traversal is per-instance, so
  // tinting here never touches any NPC.
  const found = [];
  if (!player || !player.group) return found;
  player.group.traverse((o) => {
    if (!o || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && (m.name === 'Hairmat' || m.name === 'Hair') && m.color && !found.includes(m)) found.push(m);
    }
  });
  return found;
}
function _removeCap(player) {
  if (!player || !player.group || !player.group.userData) return false;
  const cap = player.group.userData.styleCap;
  if (!cap) return false;
  if (cap.parent) cap.parent.remove(cap);
  player.group.userData.styleCap = null;
  return true;
}
function _attachCap(player, colorHex) {
  // Cap parented to the head bone/pivot (rig.Head exists on skinned
  // AND procedural players). Sizes divide by group scale so the cap
  // renders the same ~0.29 m wide on every character (Arslan 0.53 ..
  // Danish 1.12). Brim faces +Z (character forward).
  const head = player && player.rig && player.rig.Head;
  if (!head) return null;
  _removeCap(player);
  const s = (player.group && player.group.scale && player.group.scale.x) || 1;
  const g = new THREE.Group();
  g.name = 'styleCap';
  const capMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.145 / s, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  dome.scale.y = 0.75;
  // Dome centre 0.20 m (rendered) above the head pivot: the rim sits
  // just above the brow (procedural eyes ~0.16-0.18, Mixamo ~0.12-0.15
  // above the pivot) and the dome covers the crown (skull top
  // ~0.24-0.27 m above the pivot on both rigs). 0.10/s buried the cap
  // in the hair / over the eyes — fixed before first test.
  dome.position.y = 0.20 / s;
  dome.castShadow = true;
  g.add(dome);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.20 / s, 0.018 / s, 0.13 / s),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }));
  brim.position.set(0, 0.185 / s, 0.16 / s);
  brim.castShadow = true;
  g.add(brim);
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.02 / s, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffd27a, roughness: 0.4, metalness: 0.6 }));
  button.position.y = 0.31 / s;
  g.add(button);
  head.add(g);
  player.group.userData.styleCap = g;
  return g;
}

export function applyHaircut(player, state, styleId) {
  const style = HAIR_STYLES.find((h) => h.id === styleId);
  if (!style) return { ok: false, reason: 'not-found', styleId,
    toast: 'Unknown haircut', toastUr: 'نامعلوم ہیئر کٹ' };
  if (_coinsOf(state) < style.price) return _notEnough(state, style.price, style.name, style.nameUr);
  if (style.cap) {
    const cap = _attachCap(player, style.color);
    if (!cap) return { ok: false, reason: 'no-head-bone', styleId,
      toast: 'Cap did not fit this character', toastUr: 'ٹوپی اس کردار پر نہیں بیٹھی' };
    state.coins = _coinsOf(state) - style.price;
    if (player.group.userData) player.group.userData.styleHair = style.id;
    return { ok: true, reason: 'cap', style: style.id, coins: state.coins,
      toast: `New look: ${style.name}!`,
      toastUr: `نیا انداز: ${style.nameUr}!` };
  }
  const hairMats = _findHairMaterials(player);
  if (hairMats.length === 0) {
    // Honest limit: female rigs share one skin+dress+hair atlas and
    // the procedural fallback has no named hair material — a colour
    // change would tint the skin or is unreachable. No coins taken.
    return { ok: false, reason: player && player.skinned ? 'shared-atlas' : 'no-separate-hair-material', styleId,
      toast: 'Hair colour cannot change on this character — try the Navy Cap instead',
      toastUr: 'اس کردار کے بالوں کا رنگ نہیں بدل سکتا — نیلی ٹوپی آزمائیں' };
  }
  for (const m of hairMats) m.color.setHex(style.color);
  _removeCap(player); // a fresh cut, no cap on top of it
  state.coins = _coinsOf(state) - style.price;
  if (player.group.userData) player.group.userData.styleHair = style.id;
  return { ok: true, reason: 'hair-colour', style: style.id, coins: state.coins,
    toast: `Haircut done: ${style.name}!`,
    toastUr: `ہیئر کٹ مکمل: ${style.nameUr}!` };
}

// Draw one tattoo design into a 2D context (used for the arm decal
// AND the wall flash sheets — same art, two sizes). Transparent
// background; the decal material is transparent.
export function drawTattooDesign(g, designId, S) {
  const u = S / 256; // unit: design drawn on a 256 box
  g.clearRect(0, 0, S, S);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (designId === 'dragon') {
    g.strokeStyle = '#c81e1e'; g.fillStyle = '#c81e1e'; g.lineWidth = 14 * u;
    g.beginPath(); // serpentine body
    g.moveTo(40 * u, 200 * u);
    g.bezierCurveTo(90 * u, 120 * u, 150 * u, 230 * u, 200 * u, 130 * u);
    g.bezierCurveTo(215 * u, 100 * u, 235 * u, 110 * u, 228 * u, 135 * u);
    g.stroke();
    g.beginPath(); // head
    g.moveTo(228 * u, 135 * u); g.lineTo(205 * u, 105 * u); g.lineTo(240 * u, 100 * u);
    g.closePath(); g.fill();
    g.fillStyle = '#ffd27a';
    g.beginPath(); g.arc(222 * u, 118 * u, 5 * u, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff7a00'; g.lineWidth = 6 * u; // flame ticks
    for (const [fx, fy] of [[70, 170], [120, 185], [170, 165]]) {
      g.beginPath(); g.moveTo(fx * u, fy * u); g.lineTo((fx + 12) * u, (fy - 22) * u); g.lineTo((fx + 24) * u, fy * u); g.stroke();
    }
  } else if (designId === 'rose') {
    g.strokeStyle = '#1f7a33'; g.lineWidth = 8 * u; // stem + leaves
    g.beginPath(); g.moveTo(128 * u, 170 * u); g.lineTo(128 * u, 235 * u); g.stroke();
    g.fillStyle = '#1f7a33';
    g.beginPath(); g.ellipse(95 * u, 205 * u, 26 * u, 12 * u, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(161 * u, 215 * u, 26 * u, 12 * u, 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d81b60'; // petals: 3 rings
    g.beginPath(); g.arc(128 * u, 128 * u, 62 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f06292';
    g.beginPath(); g.arc(128 * u, 128 * u, 42 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#d81b60';
    g.beginPath(); g.arc(128 * u, 128 * u, 24 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#880e4f';
    g.beginPath(); g.arc(128 * u, 128 * u, 10 * u, 0, Math.PI * 2); g.fill();
  } else { // anchor
    g.strokeStyle = '#16243d'; g.fillStyle = '#16243d'; g.lineWidth = 12 * u;
    g.beginPath(); g.arc(128 * u, 52 * u, 18 * u, 0, Math.PI * 2); g.stroke(); // ring
    g.beginPath(); g.moveTo(128 * u, 70 * u); g.lineTo(128 * u, 205 * u); g.stroke(); // shank
    g.beginPath(); g.moveTo(78 * u, 110 * u); g.lineTo(178 * u, 110 * u); g.stroke(); // stock
    g.lineWidth = 14 * u;
    g.beginPath(); // arms + flukes
    g.moveTo(48 * u, 150 * u);
    g.quadraticCurveTo(60 * u, 215 * u, 128 * u, 215 * u);
    g.quadraticCurveTo(196 * u, 215 * u, 208 * u, 150 * u);
    g.stroke();
    g.beginPath(); g.moveTo(48 * u, 150 * u); g.lineTo(34 * u, 128 * u); g.lineTo(66 * u, 132 * u); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(208 * u, 150 * u); g.lineTo(222 * u, 128 * u); g.lineTo(190 * u, 132 * u); g.closePath(); g.fill();
  }
}

function _tattooTexture(designId) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  drawTattooDesign(g, designId, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function applyTattoo(player, state, designId) {
  const design = TATTOO_DESIGNS.find((d) => d.id === designId);
  if (!design) return { ok: false, reason: 'not-found', designId,
    toast: 'Unknown tattoo design', toastUr: 'نامعلوم ٹیٹو ڈیزائن' };
  if (_coinsOf(state) < design.price) return _notEnough(state, design.price, design.name, design.nameUr);
  const bone = player && player.rig && player.rig.RightForeArm;
  if (!bone) return { ok: false, reason: 'no-arm-bone', designId,
    toast: 'Tattoo did not fit this character', toastUr: 'ٹیٹو اس کردار پر نہیں بیٹھا' };
  removeTattoo(player); // re-apply replaces the old one
  const s = (player.group && player.group.scale && player.group.scale.x) || 1;
  // Curved patch hugging the forearm: cylinder segment, radius just
  // proud of the arm surface, centred on +Z (outer forearm). The
  // forearm bone's -Y points toward the wrist (characters.js hand
  // anchor sits at -0.38 under RightForeArm), so the patch sits at
  // y -0.18, spanning -0.10..-0.26 along the forearm.
  const geo = new THREE.CylinderGeometry(0.062 / s, 0.062 / s, 0.075 / s, 12, 1, true, -0.65, 1.3);
  const mat = new THREE.MeshStandardMaterial({
    map: _tattooTexture(designId), transparent: true, roughness: 0.6,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const decal = new THREE.Mesh(geo, mat);
  decal.name = 'styleTattoo';
  decal.position.set(0, -0.18, 0);
  bone.add(decal);
  if (player.group.userData) player.group.userData.styleTattoo = decal;
  state.coins = _coinsOf(state) - design.price;
  return { ok: true, reason: 'tattoo', design: design.id, coins: state.coins,
    toast: `Tattoo done: ${design.name}!`,
    toastUr: `ٹیٹو مکمل: ${design.nameUr}!` };
}

export function removeTattoo(player) {
  if (!player || !player.group || !player.group.userData) return false;
  const d = player.group.userData.styleTattoo;
  if (!d) return false;
  if (d.parent) d.parent.remove(d);
  if (d.material && d.material.map) d.material.map.dispose();
  if (d.material) d.material.dispose();
  player.group.userData.styleTattoo = null;
  return true;
}

// ------------------------------------------------------------------
// 3D build.
// ------------------------------------------------------------------
export function buildStyle(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform, boxGeo, group } = ctx;
  const colliders = [];
  let tris = 0;
  let separateMeshes = 0;
  const bucketMats = new Set();
  const animFns = [];
  let animEnabled = true;
  // Equipment counts per shop (harness asserts the interiors are
  // actually furnished — not just four walls + a sign).
  const eq = {
    gym: { treadmills: 0, punchingBags: 0, speedBags: 0, benches: 0, dumbbellPairs: 0, kettlebells: 0, mirrors: 0 },
    barber: { chairs: 0, mirrors: 0, tools: 0, bottles: 0, benches: 0, poles: 0 },
    tattoo: { beds: 0, stools: 0, inkBottles: 0, flashSheets: 0, posters: 0, lamps: 0 },
  };

  function triOf(g) { return (g.index ? g.index.count : g.attributes.position.count) / 3; }
  function add(mat, geo, matrix, opts) {
    tris += triOf(geo); bucketMats.add(mat); bucketAdd(mat, geo, matrix, opts);
  }
  function addCol(minX, maxX, minZ, maxZ) {
    colliders.push({ minX: Math.round(minX * 100) / 100, maxX: Math.round(maxX * 100) / 100,
      minZ: Math.round(minZ * 100) / 100, maxZ: Math.round(maxZ * 100) / 100 });
  }
  function sign(text, color, x, y, z, rotY, w = 3.4, subText = '') {
    ctx.addSign(text, color, x, y, z, rotY, w, subText);
    tris += 2; separateMeshes++;
  }
  function separate(geo, mat, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    tris += triOf(geo); separateMeshes++;
    return m;
  }
  // Separate mesh with full transform (for inclined/rotated equipment).
  function S(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    group.add(m);
    tris += triOf(geo); separateMeshes++;
    return m;
  }
  function B(mat, x, y, z, sx, sy, sz, ry = 0) {
    add(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz), { castShadow: true });
    tris += 0; // counted inside add() via triOf(boxGeo)
  }

  /* ---------- Own materials ---------- */
  const facadeMatsLocal = {
    gym: new T.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.95 }),
    barber: new T.MeshStandardMaterial({ color: 0x2a4a5a, roughness: 0.95 }),
    tattoo: new T.MeshStandardMaterial({ color: 0x4a2a3a, roughness: 0.95 }),
  };
  const concreteMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.95 });
  const roofMat = new T.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8 });
  const darkMat = new T.MeshStandardMaterial({ color: 0x20242e, roughness: 0.7 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.8 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.5 });
  const chromeMat = new T.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.9 });
  const leatherMat = new T.MeshStandardMaterial({ color: 0x14141a, roughness: 0.55 });
  const leatherRedMat = new T.MeshStandardMaterial({ color: 0x8c1f28, roughness: 0.55 });
  const glassMat = new T.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.45 });
  const mirrorMat = new T.MeshStandardMaterial({ color: 0xdfe8f0, roughness: 0.05, metalness: 1.0 });
  const rubberMat = new T.MeshStandardMaterial({ color: 0x23262e, roughness: 1 });
  const beltTex = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#17181c'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#3a3d44';
    for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 128, 4);
    g.fillStyle = '#ffd27a'; g.fillRect(60, 0, 8, 128);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping;
    return t;
  })();
  const beltMat = new T.MeshStandardMaterial({ map: beltTex, roughness: 0.9 });
  const screenMat = new T.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x35c8ff, emissiveIntensity: 0.9, roughness: 0.3 });
  const bulbMat = new T.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffe9a8, emissiveIntensity: 1.2, roughness: 0.3 });
  const poleTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, 64, 256);
    g.lineWidth = 14;
    for (const [col, off] of [['#c81e1e', 0], ['#1a4a8c', 32]]) {
      g.strokeStyle = col;
      for (let y = -64; y < 320; y += 64) {
        g.beginPath(); g.moveTo(-10, y + off); g.lineTo(74, y + off + 48); g.stroke();
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping;
    return t;
  })();
  const poleMat = new T.MeshStandardMaterial({ map: poleTex, roughness: 0.5 });
  const goldMat = new T.MeshStandardMaterial({ color: 0xffd27a, roughness: 0.35, metalness: 0.7 });

  // Flash-sheet texture for the tattoo wall (paper + design + label).
  function flashTexture(designId, label) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#f7f4ec'; g.fillRect(0, 0, 256, 320);
    g.strokeStyle = '#20202a'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 304);
    g.save();
    g.translate(0, 8); g.scale(1, 1);
    drawTattooDesign(g, designId, 256);
    g.restore();
    g.fillStyle = '#20202a'; g.font = 'bold 28px Arial'; g.textAlign = 'center';
    g.fillText(label, 128, 300);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  /* ---------- Generic north-facing shop (front = south wall, z=frontZ) ---------- */
  // Same pattern as city-terrain.js buildShop, mirrored: the door gap is
  // in the SOUTH wall (facing the avenue, +z), sign rotY 0.
  function buildShop(o) {
    const { cx, w, d, h, frontZ, signText, signColor, sub, signW, signY, facadeMat } = o;
    const backZ = frontZ - d;
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const g0 = cx - 2, g1 = cx + 2; // door gap
    add(facadeMat, boxGeo, xform((x0 + g0) / 2, h / 2, frontZ, 0, g0 - x0, h, 0.6), { castShadow: true });
    addCol(x0, g0, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform((g1 + x1) / 2, h / 2, frontZ, 0, x1 - g1, h, 0.6), { castShadow: true });
    addCol(g1, x1, frontZ - 0.3, frontZ + 0.3);
    add(facadeMat, boxGeo, xform(cx, (3.5 + h) / 2, frontZ, 0, 4, h - 3.5, 0.6), { castShadow: true }); // lintel, no collider
    add(facadeMat, boxGeo, xform(cx, h / 2, backZ, 0, w, h, 0.6), { castShadow: true });
    addCol(x0, x1, backZ - 0.3, backZ + 0.3);
    add(facadeMat, boxGeo, xform(x0, h / 2, frontZ - d / 2, 0, 0.6, h, d), { castShadow: true });
    addCol(x0 - 0.3, x0 + 0.3, frontZ - d, frontZ);
    add(facadeMat, boxGeo, xform(x1, h / 2, frontZ - d / 2, 0, 0.6, h, d), { castShadow: true });
    addCol(x1 - 0.3, x1 + 0.3, frontZ - d, frontZ);
    add(concreteMat, boxGeo, xform(cx, 0.05, frontZ - d / 2, 0, w, 0.1, d), { receiveShadow: true }); // floor
    add(roofMat, boxGeo, xform(cx, h + 0.2, frontZ - d / 2, 0, w + 0.6, 0.4, d + 0.6), { castShadow: true });
    add(roofMat, boxGeo, xform(cx, h + 0.9, frontZ, 0, w + 0.6, 1.0, 0.6), { castShadow: true }); // parapet
    for (const jx of [g0 - 0.1, g1 + 0.1]) {
      add(darkMat, boxGeo, xform(jx, 1.75, frontZ, 0, 0.25, 3.5, 0.7), { castShadow: true });
    }
    // Awning over the door (south side, toward the avenue).
    add(new T.MeshStandardMaterial({ color: 0xff5b6e, roughness: 0.8 }), boxGeo,
      xform(cx, 3.7, frontZ + 0.8, 0, 6, 0.1, 2, 0.25, 0), { castShadow: true });
    // Glass shopfront windows flanking the door (face +z, the avenue).
    for (const wx of [cx - 5, cx + 5]) {
      add(glassMat, new T.PlaneGeometry(3, 2.2), xform(wx, 1.9, frontZ + 0.32, 0));
    }
    sign(signText, signColor, cx, signY, frontZ + 0.35, 0, signW, sub);
    o.interior(cx, frontZ, backZ);
  }

  /* ---------- Equipment builders (real proportions, assembled parts) ---------- */
  const beltMeshes = []; // { mesh, speed } — belt planes (texture scroll)
  const rollers = []; // { mesh, speed } — treadmill roller cylinders (spin)
  function buildTreadmill(tx, tz) {
    // Faces -z (runner faces the back-wall mirrors). Console at -z end.
    B(steelMat, tx, 0.12, tz, 0.9, 0.18, 1.9); // base frame
    addCol(tx - 0.45, tx + 0.45, tz - 0.95, tz + 0.95);
    const deck = S(boxGeo, darkMat, tx, 0.32, tz, 0.06, 0, 0); // inclined deck
    deck.scale.set(0.8, 0.08, 1.7);
    const belt = new T.Mesh(new T.PlaneGeometry(0.68, 1.5), beltMat);
    belt.rotation.order = 'YXZ';
    belt.rotation.x = -Math.PI / 2 + 0.06;
    belt.position.set(tx, 0.375, tz);
    group.add(belt);
    tris += 2; separateMeshes++;
    beltMeshes.push({ mesh: belt, speed: 0.9 });
    eq.gym.treadmills++;
    // Rollers: cylinder axis along X via a group (spin = mesh.rotation.y).
    for (const rz of [tz - 0.82, tz + 0.82]) {
      const g = new T.Group();
      g.position.set(tx, 0.30, rz);
      g.rotation.z = Math.PI / 2;
      const r = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.8, 10), chromeMat);
      g.add(r);
      group.add(g);
      tris += 40; separateMeshes++;
      rollers.push({ mesh: r, speed: 6 });
    }
    // Console mast: two posts + console box + screen.
    for (const px of [tx - 0.38, tx + 0.38]) {
      B(steelMat, px, 0.85, tz - 0.88, 0.07, 1.35, 0.07);
    }
    const con = S(boxGeo, darkMat, tx, 1.45, tz - 0.92, -0.45, 0, 0);
    con.scale.set(0.75, 0.38, 0.1);
    const scr = new T.Mesh(new T.PlaneGeometry(0.5, 0.22), screenMat);
    scr.position.set(tx, 1.47, tz - 0.86);
    scr.rotation.x = -0.45;
    group.add(scr);
    tris += 2; separateMeshes++;
    // Handrails along both sides.
    for (const hx of [tx - 0.42, tx + 0.42]) {
      const rail = S(new T.CylinderGeometry(0.03, 0.03, 1.5, 8), chromeMat, hx, 0.98, tz - 0.15, Math.PI / 2 - 0.12, 0, 0);
      void rail;
    }
  }

  const bags = []; // { group, phase } — heavy bag swing
  function buildPunchingBag(bx, bz) {
    // Pivot group at the ceiling mount; the bag hangs below it.
    const pivot = new T.Group();
    pivot.position.set(bx, 6.6, bz);
    group.add(pivot);
    const mount = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 0.15, 8), steelMat);
    mount.position.y = 0;
    pivot.add(mount);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      const chain = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.1, 6), chromeMat);
      chain.position.set(Math.cos(a) * 0.22, -0.6, Math.sin(a) * 0.22);
      chain.rotation.z = Math.cos(a) * 0.18;
      chain.rotation.x = -Math.sin(a) * 0.18;
      pivot.add(chain);
    }
    const bag = new T.Mesh(new T.CylinderGeometry(0.34, 0.30, 1.5, 14), leatherRedMat);
    bag.position.y = -1.95;
    bag.castShadow = true;
    pivot.add(bag);
    const capTop = new T.Mesh(new T.SphereGeometry(0.34, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), leatherRedMat);
    capTop.position.y = -1.2;
    pivot.add(capTop);
    const capBot = new T.Mesh(new T.SphereGeometry(0.30, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), leatherRedMat);
    capBot.position.y = -2.7;
    pivot.add(capBot);
    // Strap bands around the bag.
    for (const by of [-1.45, -2.45]) {
      const band = new T.Mesh(new T.CylinderGeometry(0.345, 0.345, 0.08, 14), darkMat);
      band.position.y = by;
      pivot.add(band);
    }
    tris += 14 * 2 * 2 + 12 * 2 * 2 + 40; separateMeshes += 8;
    bags.push({ group: pivot, phase: bx * 0.7 });
    eq.gym.punchingBags++;
    addCol(bx - 0.4, bx + 0.4, bz - 0.4, bz + 0.4); // bag column blocks walking through it
  }

  function buildDumbbell(x, y, z, ry, scale = 1) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    const handle = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.34, 8), chromeMat);
    handle.rotation.z = Math.PI / 2;
    g.add(handle);
    for (const s of [-1, 1]) {
      for (const [off, r] of [[0.16, 0.09], [0.21, 0.07]]) {
        const disc = new T.Mesh(new T.CylinderGeometry(r, r, 0.04, 10), darkMat);
        disc.rotation.z = Math.PI / 2;
        disc.position.x = s * off;
        g.add(disc);
      }
    }
    g.scale.setScalar(scale);
    group.add(g);
    tris += 12 * 4 + 8; separateMeshes += 5;
    return g;
  }

  function buildBenchPress(bx, bz) {
    // Flat bench + uprights + barbell with plates.
    B(steelMat, bx, 0.22, bz, 0.12, 0.44, 0.5);
    B(steelMat, bx, 0.22, bz + 1.2, 0.12, 0.44, 0.5);
    const pad = S(boxGeo, leatherMat, bx, 0.5, bz + 0.6, 0, 0, 0);
    pad.scale.set(0.55, 0.12, 1.8);
    for (const ux of [bx - 0.55, bx + 0.55]) {
      B(steelMat, ux, 0.75, bz + 0.15, 0.08, 1.1, 0.08);
      B(steelMat, ux, 1.28, bz + 0.15, 0.08, 0.08, 0.3);
    }
    const bar = S(new T.CylinderGeometry(0.028, 0.028, 2.2, 8), chromeMat, bx, 1.32, bz + 0.15, 0, 0, Math.PI / 2);
    void bar;
    for (const s of [-1, 1]) {
      for (const [off, r] of [[0.85, 0.32], [0.95, 0.26]]) {
        const plate = S(new T.CylinderGeometry(r, r, 0.06, 14), darkMat, bx + s * off, 1.32, bz + 0.15, 0, 0, Math.PI / 2);
        void plate;
      }
    }
    addCol(bx - 1.2, bx + 1.2, bz - 0.3, bz + 1.6);
    eq.gym.benches++;
  }

  function buildBarberChair(cx, cz) {
    // Faces -z (customer faces the back-wall mirror). Chrome pedestal,
    // black leather seat/back/headrest, armrests, footrest.
    const base = S(new T.CylinderGeometry(0.32, 0.36, 0.12, 14), chromeMat, cx, 0.06, cz);
    void base;
    S(new T.CylinderGeometry(0.09, 0.09, 0.45, 10), chromeMat, cx, 0.32, cz);
    const seat = S(boxGeo, leatherMat, cx, 0.58, cz, 0, 0, 0);
    seat.scale.set(0.65, 0.15, 0.6);
    const back = S(boxGeo, leatherMat, cx, 1.05, cz + 0.32, -0.18, 0, 0);
    back.scale.set(0.6, 0.75, 0.13);
    const head = S(boxGeo, leatherMat, cx, 1.52, cz + 0.42, -0.18, 0, 0);
    head.scale.set(0.3, 0.16, 0.1);
    for (const s of [-1, 1]) {
      const arm = S(boxGeo, leatherMat, cx + s * 0.37, 0.78, cz, 0, 0, 0);
      arm.scale.set(0.08, 0.06, 0.52);
      B(chromeMat, cx + s * 0.37, 0.66, cz + 0.18, 0.05, 0.18, 0.05);
    }
    const foot = S(boxGeo, chromeMat, cx, 0.28, cz - 0.45, 0.35, 0, 0);
    foot.scale.set(0.42, 0.05, 0.3);
    addCol(cx - 0.4, cx + 0.4, cz - 0.55, cz + 0.45);
    eq.barber.chairs++;
  }

  function buildTattooBed(cx, cz) {
    // Reclining chair/bed: chrome base, black leather seat + inclined
    // back + leg rest. Faces +z (artist works from the front/side).
    const base = S(new T.CylinderGeometry(0.34, 0.38, 0.14, 14), chromeMat, cx, 0.07, cz);
    void base;
    S(new T.CylinderGeometry(0.09, 0.09, 0.4, 10), chromeMat, cx, 0.3, cz);
    const seat = S(boxGeo, leatherMat, cx, 0.55, cz, 0, 0, 0);
    seat.scale.set(0.7, 0.14, 0.65);
    const back = S(boxGeo, leatherMat, cx, 0.95, cz - 0.45, 0.55, 0, 0);
    back.scale.set(0.68, 0.85, 0.13);
    const leg = S(boxGeo, leatherMat, cx, 0.45, cz + 0.55, -0.35, 0, 0);
    leg.scale.set(0.6, 0.1, 0.6);
    const pillow = S(boxGeo, leatherRedMat, cx, 1.28, cz - 0.72, 0.55, 0, 0);
    pillow.scale.set(0.4, 0.12, 0.12);
    addCol(cx - 0.4, cx + 0.4, cz - 0.95, cz + 0.9);
    eq.tattoo.beds++;
  }

  /* ================= GYM (164..186, h 7) ================= */
  buildShop({
    cx: 175, w: 22, d: 16, h: 7, frontZ: -12,
    signText: 'GYM', signColor: '#ffd27a', sub: 'WORKOUT • FITNESS',
    signW: 7, signY: 5.5, facadeMat: facadeMatsLocal.gym,
    interior(cx, frontZ, backZ) {
      // Rubber floor mats in the workout area.
      add(rubberMat, boxGeo, xform(175, 0.11, -20, 0, 16, 0.04, 10), { receiveShadow: true });
      // Back-wall mirrors (trainer + treadmills face them).
      for (const mx of [169, 181]) {
        eq.gym.mirrors++;
        const mir = new T.Mesh(new T.PlaneGeometry(4.5, 2.6), mirrorMat);
        mir.position.set(mx, 1.9, -27.65);
        group.add(mir);
        tris += 2; separateMeshes++;
        B(woodMat, mx, 1.9, -27.72, 4.7, 0.08, 2.8); // mirror frame backing
      }
      // Two treadmills along the west side, facing the mirrors.
      buildTreadmill(168.5, -23);
      buildTreadmill(171.5, -23);
      // Heavy bag, centre-north; speed-bag platform beside it.
      buildPunchingBag(176, -24);
      const plat = S(boxGeo, woodMat, 179.5, 2.6, -26.5, 0, 0, 0);
      plat.scale.set(0.7, 0.08, 0.7);
      B(steelMat, 179.5, 2.3, -26.5, 0.06, 0.6, 0.06);
      const speedBag = S(new T.SphereGeometry(0.16, 10, 8), leatherRedMat, 179.5, 2.35, -26.5);
    eq.gym.speedBags++;
      speedBag.scale.set(1, 1.5, 1);
      // Bench press + barbell, east side.
      buildBenchPress(182.5, -22.5);
      // Dumbbell rack: two-tier A-frame with 3 pairs per tier.
      B(steelMat, 182.5, 0.35, -18.5, 2.6, 0.1, 0.5);
      B(steelMat, 182.5, 0.85, -18.5, 2.6, 0.1, 0.5);
      for (let k = 0; k < 3; k++) {
        buildDumbbell(181.4 + k * 1.1, 0.48, -18.5, 0, 1);
        buildDumbbell(181.4 + k * 1.1, 0.98, -18.5, 0, 0.85);
        eq.gym.dumbbellPairs += 2;
      }
      addCol(181.2, 183.8, -18.8, -18.2);
      // Kettlebells on the floor by the rack.
      for (const [kx, kz] of [[180.2, -16.8], [180.9, -16.8]]) {
        eq.gym.kettlebells++;
        const kb = S(new T.SphereGeometry(0.13, 10, 8), darkMat, kx, 0.13, kz);
        kb.scale.y = 0.85;
        const handle = S(new T.TorusGeometry(0.09, 0.02, 6, 12, Math.PI), steelMat, kx, 0.24, kz, 0, 0, 0);
        void handle;
      }
      // Water cooler by the door.
      S(new T.CylinderGeometry(0.22, 0.26, 0.95, 12), new T.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 }), 167, 0.48, -14.5);
      S(new T.CylinderGeometry(0.19, 0.19, 0.45, 12), new T.MeshStandardMaterial({ color: 0x2f7fb8, roughness: 0.2, transparent: true, opacity: 0.7 }), 167, 1.15, -14.5);
      addCol(166.7, 167.3, -14.8, -14.2);
    },
  });

  /* ================= BARBER SHOP (200..222, h 6) ================= */
  let barberPole = null;
  buildShop({
    cx: 211, w: 22, d: 16, h: 6, frontZ: -12,
    signText: 'BARBER SHOP', signColor: '#00e5ff', sub: 'HAIRCUT • STYLE',
    signW: 9, signY: 5, facadeMat: facadeMatsLocal.barber,
    interior(cx, frontZ, backZ) {
      // Big framed mirror on the back wall + chair facing it.
      const mir = new T.Mesh(new T.PlaneGeometry(2.4, 1.9), mirrorMat);
      mir.position.set(211, 1.8, -27.65);
      group.add(mir);
      tris += 2; separateMeshes++;
      B(goldMat, 211, 2.82, -27.7, 2.6, 0.08, 0.08);
      B(goldMat, 211, 0.78, -27.7, 2.6, 0.08, 0.08);
      B(goldMat, 209.75, 1.8, -27.7, 0.08, 2.1, 0.08);
      B(goldMat, 212.25, 1.8, -27.7, 0.08, 2.1, 0.08);
      eq.barber.mirrors++;
      buildBarberChair(211, -24.5);
      // Counter under the mirror with tools on top.
      B(woodMat, 211, 0.95, -26.9, 2.6, 0.08, 0.55);
      B(darkMat, 211, 0.45, -26.9, 2.4, 0.9, 0.5);
      addCol(209.8, 212.2, -27.2, -26.6);
      // Scissors (two crossed blades), clipper, comb, spray, dryer.
      const sc1 = S(boxGeo, chromeMat, 210.2, 1.02, -26.9, 0, 0.5, 0);
      sc1.scale.set(0.03, 0.01, 0.28);
      const sc2 = S(boxGeo, chromeMat, 210.2, 1.02, -26.9, 0, -0.5, 0);
      sc2.scale.set(0.03, 0.01, 0.28);
      const clip = S(boxGeo, darkMat, 210.9, 1.04, -26.9, 0, 0, 0);
      clip.scale.set(0.09, 0.07, 0.22);
      const comb = S(boxGeo, new T.MeshStandardMaterial({ color: 0x8c1f28, roughness: 0.6 }), 211.5, 1.01, -26.9, 0, 0.3, 0);
      comb.scale.set(0.05, 0.015, 0.26);
      S(new T.CylinderGeometry(0.05, 0.05, 0.18, 8), new T.MeshStandardMaterial({ color: 0x2f7fb8, roughness: 0.4 }), 211.9, 1.09, -26.9);
      S(boxGeo, darkMat, 211.9, 1.2, -26.9, 0, 0, 0).scale.set(0.05, 0.04, 0.08);
      const dryer = S(new T.CylinderGeometry(0.07, 0.09, 0.26, 10), new T.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }), 210.5, 1.06, -27.1, Math.PI / 2, 0, 0);
      void dryer;
      eq.barber.tools += 5; // scissors + clipper + comb + spray + dryer
      // Wall shelf with bottles (east wall) + waiting bench (west wall).
      B(woodMat, 220.5, 1.6, -22, 0.4, 0.07, 3);
      const bottleCols = [0xc81e1e, 0x1f7a33, 0xffd27a, 0x00b8d9, 0x8c2f2f];
      eq.barber.bottles += 5;
      bottleCols.forEach((c, i) => {
        S(new T.CylinderGeometry(0.09, 0.09, 0.32, 8),
          new T.MeshStandardMaterial({ color: c, roughness: 0.4 }), 220.5, 1.8, -23 + i * 0.5);
      });
      B(woodMat, 202, 0.45, -20, 0.5, 0.1, 2.2);
      B(woodMat, 202, 0.95, -20, 0.5, 0.9, 0.1);
      B(steelMat, 202, 0.22, -20.9, 0.08, 0.44, 0.08);
      B(steelMat, 202, 0.22, -19.1, 0.08, 0.44, 0.08);
      addCol(201.7, 202.3, -21.1, -18.9);
      eq.barber.benches++;
      // Side mirror on the west wall.
      eq.barber.mirrors++;
      const mir2 = new T.Mesh(new T.PlaneGeometry(1.6, 1.4), mirrorMat);
      mir2.position.set(200.35, 1.8, -22);
      mir2.rotation.y = Math.PI / 2;
      group.add(mir2);
      tris += 2; separateMeshes++;
    },
  });
  // Rotating striped barber pole outside, beside the door.
  {
    const px = 206.5, pz = -10.9;
    B(steelMat, px, 0.5, pz, 0.08, 1.0, 0.08);
    barberPole = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 1.3, 14), poleMat);
    barberPole.position.set(px, 1.55, pz);
    barberPole.castShadow = true;
    group.add(barberPole);
    tris += 14 * 2 * 2; separateMeshes++;
    const capT = S(new T.SphereGeometry(0.2, 10, 6), goldMat, px, 2.28, pz);
    void capT;
    const capB = S(new T.SphereGeometry(0.2, 10, 6), goldMat, px, 0.88, pz);
    void capB;
    eq.barber.poles++;
    addCol(px - 0.25, px + 0.25, pz - 0.25, pz + 0.25);
  }

  /* ================= TATTOO SHOP (226..250, h 6) ================= */
  let tattooLampMat = null;
  buildShop({
    cx: 238, w: 24, d: 16, h: 6, frontZ: -12,
    signText: 'TATTOO SHOP', signColor: '#ff2d95', sub: 'TATTOO • DESIGNS',
    signW: 9, signY: 5, facadeMat: facadeMatsLocal.tattoo,
    interior(cx, frontZ, backZ) {
      // Reclining tattoo chair/bed, centre; rolling stool beside it.
      buildTattooBed(238, -22);
      S(new T.CylinderGeometry(0.24, 0.24, 0.09, 12), leatherMat, 240.2, 0.55, -21.5);
      S(new T.CylinderGeometry(0.05, 0.05, 0.5, 8), chromeMat, 240.2, 0.28, -21.5);
      S(new T.CylinderGeometry(0.26, 0.3, 0.06, 12), chromeMat, 240.2, 0.03, -21.5);
      eq.tattoo.stools++;
      addCol(239.9, 240.5, -21.8, -21.2);
      // Work tray with ink bottles.
      B(steelMat, 236, 0.7, -20.5, 0.7, 0.06, 0.45);
      B(steelMat, 236, 0.35, -20.5, 0.06, 0.7, 0.06);
      eq.tattoo.inkBottles += 4;
      const inkCols = [0x111111, 0xc81e1e, 0x1a4a8c, 0x1f7a33];
      inkCols.forEach((c, i) => {
        S(new T.CylinderGeometry(0.045, 0.045, 0.14, 8),
          new T.MeshStandardMaterial({ color: c, roughness: 0.4 }), 235.8 + i * 0.14, 0.8, -20.5);
      });
      // Articulated lamp over the chair (emissive bulb, flickers).
      tattooLampMat = bulbMat;
      B(darkMat, 236.5, 0.9, -23.5, 0.3, 1.8, 0.3);
      const arm1 = S(new T.CylinderGeometry(0.025, 0.025, 1.1, 6), chromeMat, 237.2, 1.9, -23.2, 0, 0, 0.7);
      void arm1;
      const arm2 = S(new T.CylinderGeometry(0.025, 0.025, 0.9, 6), chromeMat, 237.9, 2.2, -22.9, 0.5, 0, 0.5);
      void arm2;
      const shade = S(new T.ConeGeometry(0.22, 0.3, 12, 1, true), darkMat, 238.2, 2.35, -22.6, 0.5, 0, 0);
      void shade;
      const bulb = S(new T.SphereGeometry(0.07, 10, 8), bulbMat, 238.2, 2.22, -22.6);
      void bulb;
      eq.tattoo.lamps++;
      // Flash-design sheets on the back wall (framed, canvas art).
      const designs = [['dragon', 'DRAGON'], ['rose', 'ROSE'], ['anchor', 'ANCHOR']];
      designs.forEach(([id, label], i) => {
        const fx = 232 + i * 6;
        const sheet = new T.Mesh(new T.PlaneGeometry(1.7, 2.1),
          new T.MeshStandardMaterial({ map: flashTexture(id, label), roughness: 0.85 }));
        sheet.position.set(fx, 1.9, -27.65);
        group.add(sheet);
        tris += 2; separateMeshes++;
        B(woodMat, fx, 3.0, -27.7, 1.9, 0.08, 0.08);
        B(woodMat, fx, 0.8, -27.7, 1.9, 0.08, 0.08);
        B(woodMat, fx - 0.9, 1.9, -27.7, 0.08, 2.2, 0.08);
        B(woodMat, fx + 0.9, 1.9, -27.7, 0.08, 2.2, 0.08);
        eq.tattoo.flashSheets++;
      });
      // Big poster on the east wall.
      const poster = new T.Mesh(new T.PlaneGeometry(2.0, 2.6),
        new T.MeshStandardMaterial({ map: flashTexture('dragon', 'TATTOO'), roughness: 0.85 }));
      poster.position.set(249.65, 1.9, -20);
      poster.rotation.y = -Math.PI / 2;
      eq.tattoo.posters++;
      group.add(poster);
      tris += 2; separateMeshes++;
      // Waiting bench (west wall).
      B(woodMat, 227.5, 0.45, -20, 0.5, 0.1, 2.2);
      B(woodMat, 227.5, 0.95, -20, 0.5, 0.9, 0.1);
      addCol(227.2, 227.8, -21.1, -18.9);
    },
  });

  /* ---------- Animation ---------- */
  animFns.push((dt, t) => {
    if (!animEnabled) return;
    for (const b of beltMeshes) b.mesh.material.map.offset.y = (t * b.speed * 0.35) % 1;
    for (const r of rollers) r.mesh.rotation.y += dt * r.speed;
    for (const b of bags) {
      b.group.rotation.x = Math.sin(t * 1.1 + b.phase) * 0.10;
      b.group.rotation.z = Math.sin(t * 0.9 + b.phase * 1.3) * 0.08;
    }
    if (barberPole) barberPole.rotation.y = t * 1.4;
    if (tattooLampMat) tattooLampMat.emissiveIntensity = 1.15 + 0.12 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.7);
  });
  function update(dt, elapsed) {
    for (const f of animFns) f(dt, elapsed);
  }
  function setAnimationEnabled(on) {
    animEnabled = !!on;
    if (!animEnabled && tattooLampMat) tattooLampMat.emissiveIntensity = 1.0;
  }

  /* ---------- Return contract ---------- */
  const zones = STYLE_SHOPS.map((s) => ({
    id: s.activity.id, x: s.activity.x, z: s.activity.z, r: s.activity.r,
    label: s.activity.label, labelUr: s.activity.labelUr, action: s.activity.action,
    door: { x: s.door.x, z: s.door.z },
  }));
  const pois = STYLE_SHOPS.map((s) => ({
    id: s.id, name: s.name, nameUr: s.nameUr, x: s.cx, z: -20,
  }));
  const doors = STYLE_SHOPS.map((s) => ({
    id: s.id, label: s.name, building: s.id,
    position: [s.door.x, 0, s.door.z], insidePosition: [s.inside[0], 0, s.inside[1]],
  }));
  const style = {
    equipment: eq,
    shops: STYLE_SHOPS.map((s) => ({
      id: s.id, name: s.name, nameUr: s.nameUr,
      door: { x: s.door.x, z: s.door.z }, interior: s.inside.slice(),
      activity: { ...s.activity },
    })),
    zones, pois, doors, npcSpots: STYLE_NPC_SPOTS,
  };
  return {
    colliders,
    tris: Math.round(tris),
    meshes: { bucketMaterials: bucketMats.size, separate: separateMeshes },
    facadeMats: [], // plain plaster walls, nothing to day/night-sync
    style,
    update,
    setAnimationEnabled,
    // Harness/debug: live animation state (belt scroll, bag swing,
    // pole spin) — proves update() actually moves things.
    debug: {
      beltOffset: () => beltMat.map.offset.y,
      bagAngle: () => (bags.length ? bags[0].group.rotation.x : 0),
      poleAngle: () => (barberPole ? barberPole.rotation.y : 0),
    },
  };
}
