// ============================================================================
// Grand City Chase — modules/city-newchars.js (ROUND 13, W40 — NEW PLAYABLE
// CHARACTERS, owner order 2 Dec 2026 ~23:32 PKT)
// ----------------------------------------------------------------------------
// Four NEW playable characters that work NOW, built from the four rigs the
// game already owns — NO new GLB download needed for these four.
//
// HOW THEY ARE DISTINCT (verified against the real GLBs, 2 Dec 2026 —
// material names read from the -opt files, not guessed):
//   Remy (Arslan's rig): Topmat / Bottommat / Shoesmat / Hairmat are all
//     SEPARATE materials, so shorts, shoes and hair tint per piece.
//     The black T-shirt texture barely shows a tint (same documented
//     limit as setOutfit) — so Bilal/Kamran differ in SHORTS + SHOES +
//     HAIR, not in the shirt.
//   Adam (Danish's rig): materials are Ch08_hair (hair + beard +
//     eyelashes, one material — tinting it tints the beard too, which
//     is natural), Ch08_body (skin torso — NEVER tinted) and
//     Ch08_body1 (hoodie + pants + sneakers TOGETHER — one material,
//     so Usman's whole tracksuit incl. shoes goes one colour).
//     NOTE (pre-existing gap, found while probing): characters.js
//     setOutfit() and skinned.js varyNPCAppearance() tint Danish via
//     Topmat/Bottommat/Shoesmat — those names DO NOT EXIST on the Adam
//     GLB, so the tint silently no-ops for Danish (shop outfits and
//     NPC variety do nothing visible on him). This module uses the
//     REAL Adam names. The coordinator patch (W40-2) extends setOutfit
//     to the new male names with the right per-rig names.
//   Megan (Sara's rig) / Jody (Ayesha's rig): ONE body atlas material
//     (Ch22_body / Ch38_body) holds skin + clothes + shoes together,
//     so NO tint is safe — Hina differs by her RED CAP (W6 cap pattern,
//     same geometry, shared userData.styleCap key so the barber shop
//     can replace/remove it) + her ability. Same white T-shirt + blue
//     jeans as Sara underneath — recorded honestly, not hidden.
//   Every new character shares its base rig's FACE (same Remy / Adam /
//     Megan face as the base character). A truly new face needs a new
//     Mixamo GLB — see the shortlist in r13-w40-notes.md (job 2).
//
// ABILITIES — each one maps onto a LIVE hook (verified in code, not
// invented); the one-line wiring for each is in the patch specs in
// r13-w40-notes.md. The pure helpers below are the single source of
// truth for the VALUES (the harness proves them); the patched game code
// applies the same numbers with INLINE branches — the codebase's own
// Ayesha/Sara pattern (getDiscountedPrice, _escapeSecondsPerStar).
// Inline, not imported: missions.js CANNOT import this module — it
// would cycle missions -> newchars -> skinned -> world ->
// city-interiors -> missions (world.js imports city-interiors.js,
// which imports missions.js). characters.js and index.html CAN import
// it (no cycle: world.js imports neither of them).
//   bilal  'lucky'  — mission coin rewards +15% (missions.js
//     missionComplete total; helper applyMissionCoinBonus).
//   kamran 'medic'  — food / medicine heal 50% more (missions.js
//     buyStreetItem + city-interiors.js buyConsumable; helper
//     applyHealing). Street-shop call site must also pass
//     character (index.html:3841 — see patch spec; that also makes
//     Ayesha's documented -20% start applying at street shops).
//   usman  'dealer' — vehicles 15% cheaper (missions.js
//     getVehiclePrice; helper applyVehiclePrice).
//   hina   'ghost'  — police stars fade in 3 s (police.js
//     _escapeSecondsPerStar; helper getPoliceEscapeSeconds — it also
//     covers Sara's 4 s and the 5 s base, so police.js can delegate
//     wholly).
// Unlocks follow the locked sequence (M2/M3/M4/M5): M6/M7/M8/M9.
//
// WHAT THIS MODULE DOES NOT DO (coordinator wiring, see patch specs):
//   - It does NOT edit CHARACTER_DEFS / CHARACTER_IDS / CHARACTER_URDU
//     (characters.js), CHARACTER_GLBS / CHARACTER_SCALE (skinned.js),
//     the save whitelist (missions.js normalizeSave), the select cards
//     or buildPlayer() (index.html). Those are patch specs W40-1..W40-8.
//   - It does NOT touch the 4 LOCKED characters (looks, scales,
//     abilities, names). No locked definition is read or mutated here
//     except getPoliceEscapeSeconds covering Sara's 4 s (read-only).
//   - Fuel: NO fuel ability — fuelTick() is defined in city-fuel.js
//     but is called NOWHERE in the game (verified 2 Dec 2026), so a
//     fuel-saving ability would have no live hook. Not faked.
//   - M7 night gate / fog density: untouched.
// ============================================================================
import * as THREE from 'three';
import { tintMaterials } from './skinned.js';

// ---------------------------------------------------------------------------
// Definitions (same shape as CHARACTER_DEFS in characters.js, plus the
// R13-W40 fields: baseRig, rigGlb, skinnedScale, tints, cap).
//   tints: material-name tints applied by applyNewCharacterLook().
//     Remy rig: { top, bottom, shoes, hair } (Topmat/Bottommat/
//       Shoesmat/Hairmat). `top: null` = the black tee barely shows a
//       tint, so it is left alone on purpose.
//     Adam rig: { outfit, hair } (Ch08_body1 / Ch08_hair).
//     Female rigs: all null — shared body atlas, cap only.
//   skinnedScale: MUST equal the base rig's CHARACTER_SCALE (same GLB,
//     same native height) — Bilal/Kamran 0.53, Usman 1.12, Hina 1.08.
//   scale: procedural-fallback height (buildCharacter), same basis as
//     the locked defs (Arslan 1, Sara 0.96, Danish 1.05, Ayesha 0.93).
// ---------------------------------------------------------------------------
export const NEW_CHARACTER_DEFS = {
  bilal: {
    name: 'bilal',
    displayName: 'Bilal',
    tagline: 'A lucky fixer who always lands on his feet — every job pays a little extra.',
    skin: 0xb98a5e,
    hair: 0x9a9a9a, // silver-grey hair (visible on the Remy rig)
    jacket: 0x1f2a5a, // navy (procedural fallback)
    jacketTrim: 0x141c3d,
    pants: 0x1f2a5a,
    shoes: 0xd8d8d8, // white shoes
    shirt: 0x111116,
    hairStyle: 'silver-grey hair',
    jacketLabel: 'Navy shorts, white shoes',
    scale: 1,
    swingAmp: 1.0,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1668,
    ability: {
      id: 'lucky',
      name: 'Lucky',
      description: 'Earns 15% more coins from every mission.',
      unlockAfterMission: 6,
    },
    baseRig: 'arslan',
    rigGlb: 'assets/characters/arslan-opt.glb',
    skinnedScale: 0.53,
    tints: { top: null, bottom: 0x1f2a5a, shoes: 0xd8d8d8, hair: 0x9a9a9a },
    cap: null,
  },
  kamran: {
    name: 'kamran',
    displayName: 'Kamran',
    tagline: 'A street medic — food and medicine heal half as much again.',
    skin: 0xa06a42,
    hair: 0xc8a24a, // blonde hair (visible on the Remy rig)
    jacket: 0x1d5c2e, // green (procedural fallback)
    jacketTrim: 0x2e8b47,
    pants: 0x1d5c2e,
    shoes: 0x8c2f2f, // red shoes
    shirt: 0xe8e8e8,
    hairStyle: 'blonde hair',
    jacketLabel: 'Green shorts, red shoes',
    scale: 1,
    swingAmp: 1.0,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1668,
    ability: {
      id: 'medic',
      name: 'Medic',
      description: 'Food and medicine heal 50% more.',
      unlockAfterMission: 7,
    },
    baseRig: 'arslan',
    rigGlb: 'assets/characters/arslan-opt.glb',
    skinnedScale: 0.53,
    tints: { top: null, bottom: 0x1d5c2e, shoes: 0x8c2f2f, hair: 0xc8a24a },
    cap: null,
  },
  usman: {
    name: 'usman',
    displayName: 'Usman',
    tagline: 'Knows every dealer in Grand City — no one pays full price for a car on his watch.',
    skin: 0x8a5a34,
    hair: 0x2a1a0e, // dark-brown hair + beard (Adam: one hair material)
    jacket: 0x6b1f2a, // maroon (procedural fallback)
    jacketTrim: 0x8a2a3a,
    pants: 0x1a1a22,
    shoes: 0xd8d8d8,
    shirt: 0xe8e8e8,
    hairStyle: 'short dark-brown hair',
    jacketLabel: 'Maroon tracksuit',
    scale: 1.05, // athletic build, like Danish (procedural fallback)
    swingAmp: 1.15,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1720,
    ability: {
      id: 'dealer',
      name: 'Dealer',
      description: 'Vehicles cost 15% less.',
      unlockAfterMission: 8,
    },
    baseRig: 'danish',
    rigGlb: 'assets/characters/danish-opt.glb',
    skinnedScale: 1.12,
    // Adam rig: ONE outfit material (Ch08_body1 = hoodie + pants +
    // sneakers together), so the whole tracksuit incl. shoes goes
    // maroon; hair is Ch08_hair (hair + beard + eyelashes).
    tints: { outfit: 0x6b1f2a, hair: 0x2a1a0e },
    cap: null,
  },
  hina: {
    name: 'hina',
    displayName: 'Hina',
    tagline: 'Vanishes like smoke — the police lose her trail faster than anyone.',
    skin: 0xd9a077,
    hair: 0x1a0d08, // dark brown hair in a bun (Megan rig)
    jacket: 0xe8e8e8, // white T-shirt (procedural fallback)
    jacketTrim: 0xcccccc,
    pants: 0x2a4a8a, // blue jeans
    shoes: 0xd8d8d8,
    shirt: 0xffffff,
    hairStyle: 'dark brown hair in a bun',
    jacketLabel: 'White T-shirt, blue jeans, red cap',
    scale: 0.96, // female build, like Sara (procedural fallback)
    swingAmp: 0.95,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1728,
    ability: {
      id: 'ghost',
      name: 'Ghost',
      description: 'Police stars fade in just 3 seconds.',
      unlockAfterMission: 9,
    },
    baseRig: 'sara',
    rigGlb: 'assets/characters/sara-opt.glb',
    skinnedScale: 1.08,
    // Megan rig: ONE body atlas (Ch22_body) — no tint is safe. The
    // look is the red cap (W6 pattern) + the Ghost ability.
    tints: { top: null, bottom: null, shoes: null, hair: null },
    cap: { color: 0xc81e1e },
  },
};

// Urdu strings for the select cards (owner reads Urdu; the English name
// stays the in-game name). Same shape as CHARACTER_URDU.
export const NEW_CHARACTER_URDU = Object.freeze({
  bilal: { nameUr: 'بلال', abilityUr: 'خوش قسمت', descriptionUr: 'خوش قسمت فکسر — ہر کام پر تھوڑے زیادہ سکے ملتے ہیں۔' },
  kamran: { nameUr: 'کامران', abilityUr: 'طبیب', descriptionUr: 'گلی کا طبیب — کھانا اور دوا ڈیڑھ گنا زیادہ صحت دیتی ہے۔' },
  usman: { nameUr: 'عثمان', abilityUr: 'ڈیلر', descriptionUr: 'گرینڈ سٹی کے ہر ڈیلر کو جانتا ہے — گاڑی پوری قیمت پر نہیں ملتی۔' },
  hina: { nameUr: 'حنا', abilityUr: 'جلدی غائب', descriptionUr: 'دھوئیں کی طرح غائب — پولیس اس کا پیچھا سب سے جلدی چھوڑ دیتی ہے۔' },
});

export const NEW_CHARACTER_IDS = Object.freeze(['bilal', 'kamran', 'usman', 'hina']);

// Select-card accent colours (locked: arslan cyan, sara pink, danish
// green, ayesha purple — the new four get their own).
export const NEWCHAR_CARD_ACCENTS = Object.freeze({
  bilal: '#ffd27a', kamran: '#ff7a2a', usman: '#e74c3c', hina: '#00b8a9',
});

// Real per-rig material names (read from the -opt GLBs, 2 Dec 2026).
// tintMaterials() no-ops on a missing name, so a wrong name fails
// silently — these are the verified names, not the setOutfit guesses.
export const RIG_MATERIALS = Object.freeze({
  arslan: { top: 'Topmat', bottom: 'Bottommat', shoes: 'Shoesmat', hair: 'Hairmat' },
  danish: { outfit: 'Ch08_body1', hair: 'Ch08_hair' },
  sara: {},
  ayesha: {},
});

export function isNewCharacter(id) {
  return NEW_CHARACTER_IDS.includes(id);
}

export function getNewCharacterDef(id) {
  return NEW_CHARACTER_DEFS[id] || null;
}

export function getBaseRig(id) {
  const def = NEW_CHARACTER_DEFS[id];
  return def ? def.baseRig : null;
}

// Same shape as characters.js getCharacters() — what the select cards
// (and the coordinator's card patch) read.
export function getNewCharacters() {
  return NEW_CHARACTER_IDS.map((id) => {
    const def = NEW_CHARACTER_DEFS[id];
    const ur = NEW_CHARACTER_URDU[id] || {};
    return {
      id,
      name: def.displayName,
      nameUr: ur.nameUr || def.displayName,
      ability: def.ability.name,
      abilityId: def.ability.id,
      abilityUr: ur.abilityUr || def.ability.name,
      description: def.tagline,
      descriptionUr: ur.descriptionUr || def.tagline,
    };
  });
}

export function getNewCharacterAbility(id) {
  const def = NEW_CHARACTER_DEFS[id];
  if (!def) return null;
  return { ...def.ability };
}

// ---------------------------------------------------------------------------
// Ability helpers (pure — no THREE; the single source of truth the
// patched game code delegates to).
// ---------------------------------------------------------------------------
// Bilal — Lucky: mission coin rewards +15%. Applied to the mission
// reward + star bonus total in missions.js missionComplete().
// Computed as total + rounded 15% bonus (not total*1.15 — the
// multiply-first form hits binary float dust: 750*1.15 is 862.4999…,
// which would pay 862 instead of the true 863).
export function getMissionCoinMult(id) {
  return id === 'bilal' ? 1.15 : 1;
}
export function applyMissionCoinBonus(totalCoins, id) {
  if (typeof totalCoins !== 'number' || !isFinite(totalCoins)) return totalCoins;
  if (id !== 'bilal') return totalCoins;
  // Integer-first percent math: 750*0.15 is 112.4999… in binary float
  // (would pay 862); 750*15/100 is exactly 112.5, which rounds to 113,
  // so Bilal gets the true 863 on a 750-coin mission.
  const pct = Math.round((getMissionCoinMult(id) - 1) * 100); // 15
  return totalCoins + Math.round((totalCoins * pct) / 100);
}

// Kamran — Medic: food / medicine heal 50% more. Applied to the base
// heal amount in missions.js buyStreetItem() and city-interiors.js
// buyConsumable() (meal + market). Clamping to 100 still happens at
// the call site, on the boosted amount.
export function getHealingMult(id) {
  return id === 'kamran' ? 1.5 : 1;
}
export function applyHealing(baseHeal, id) {
  if (typeof baseHeal !== 'number' || !isFinite(baseHeal)) return baseHeal;
  return Math.round(baseHeal * getHealingMult(id));
}

// Usman — Dealer: vehicles 15% cheaper. Applied in missions.js
// getVehiclePrice() (free/unlocked vehicles stay 0 — the discount
// only touches a real price).
export function getVehiclePriceMult(id) {
  return id === 'usman' ? 0.85 : 1;
}
export function applyVehiclePrice(price, id) {
  if (typeof price !== 'number' || !isFinite(price) || price <= 0) return price;
  return Math.round(price * getVehiclePriceMult(id));
}

// Hina — Ghost: police stars fade in 3 s. Covers Sara (4 s) and the
// 5 s base too, so police.js _escapeSecondsPerStar() can delegate
// wholly: `return getPoliceEscapeSeconds(this.character);`
export function getPoliceEscapeSeconds(id) {
  if (id === 'hina') return 3;
  if (id === 'sara') return 4;
  return 5;
}

// ---------------------------------------------------------------------------
// Look application — call once per player instance, right after
// cloneCharacter() (buildPlayer + the select-headshot loop — see patch
// specs). Tints the CLONED materials (per instance — NPCs never see
// it) and attaches Hina's cap. Returns what it did, for the harness.
// ---------------------------------------------------------------------------
function _removeCap(instance) {
  if (!instance || !instance.group || !instance.group.userData) return false;
  const cap = instance.group.userData.styleCap;
  if (!cap) return false;
  if (cap.parent) cap.parent.remove(cap);
  instance.group.userData.styleCap = null;
  return true;
}

function _attachCap(instance, colorHex) {
  // W6 barber-cap geometry, verbatim (city-style.js _attachCap):
  // dome + brim + button, parented to rig.Head, sizes divided by the
  // group scale so the cap renders the same ~0.29 m wide on every
  // character. Stored under the SAME userData.styleCap key the barber
  // shop reads, so buying a barber cap replaces Hina's red cap and
  // removing it removes the right mesh.
  const head = instance && instance.rig && instance.rig.Head;
  if (!head) return null;
  _removeCap(instance);
  const s = (instance.group && instance.group.scale && instance.group.scale.x) || 1;
  const g = new THREE.Group();
  g.name = 'styleCap';
  const capMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.145 / s, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  dome.scale.y = 0.75;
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
  instance.group.userData.styleCap = g;
  return g;
}

export function applyNewCharacterLook(instance, id) {
  const def = NEW_CHARACTER_DEFS[id];
  if (!def) return { ok: false, reason: 'not-found', id };
  if (!instance || !instance.materials || !instance.group || !instance.rig) {
    return { ok: false, reason: 'no-instance', id };
  }
  const tinted = [];
  const t = def.tints || {};
  if (def.baseRig === 'arslan') {
    // Remy: per-piece names.
    const names = RIG_MATERIALS.arslan;
    if (t.bottom !== null && t.bottom !== undefined) { tintMaterials(instance.materials, [names.bottom], t.bottom); tinted.push(names.bottom); }
    if (t.shoes !== null && t.shoes !== undefined) { tintMaterials(instance.materials, [names.shoes], t.shoes); tinted.push(names.shoes); }
    if (t.hair !== null && t.hair !== undefined) { tintMaterials(instance.materials, [names.hair], t.hair); tinted.push(names.hair); }
    if (t.top !== null && t.top !== undefined) { tintMaterials(instance.materials, [names.top], t.top); tinted.push(names.top); }
  } else if (def.baseRig === 'danish') {
    // Adam: ONE outfit material (hoodie + pants + sneakers together)
    // + one hair material (hair + beard + eyelashes).
    const names = RIG_MATERIALS.danish;
    if (t.outfit !== null && t.outfit !== undefined) { tintMaterials(instance.materials, [names.outfit], t.outfit); tinted.push(names.outfit); }
    if (t.hair !== null && t.hair !== undefined) { tintMaterials(instance.materials, [names.hair], t.hair); tinted.push(names.hair); }
  }
  // Female rigs: no tint (shared body atlas) — cap only.
  let cap = false;
  if (def.cap && typeof def.cap.color === 'number') {
    cap = !!_attachCap(instance, def.cap.color);
  }
  return { ok: true, id, baseRig: def.baseRig, tinted, cap };
}

// ---------------------------------------------------------------------------
// Definition completeness — the harness asserts every new def passes
// with zero problems. (Same required fields as CHARACTER_DEFS, plus
// the R13-W40 fields the wiring needs.)
// ---------------------------------------------------------------------------
const _REQ = ['name', 'displayName', 'tagline', 'skin', 'hair', 'jacket',
  'pants', 'shoes', 'shirt', 'hairStyle', 'jacketLabel', 'scale',
  'swingAmp', 'runSpeedMult', 'jumpVel', 'baseRig', 'rigGlb',
  'skinnedScale', 'tints'];
export function validateNewCharacterDef(def) {
  const problems = [];
  if (!def || typeof def !== 'object') return ['not-an-object'];
  for (const f of _REQ) {
    if (def[f] === undefined || def[f] === null) problems.push('missing:' + f);
  }
  if (def.ability) {
    for (const f of ['id', 'name', 'description', 'unlockAfterMission']) {
      if (def.ability[f] === undefined || def.ability[f] === null) problems.push('missing:ability.' + f);
    }
    if (typeof def.ability.unlockAfterMission !== 'number') problems.push('ability.unlockAfterMission-not-a-number');
  } else {
    problems.push('missing:ability');
  }
  if (def.baseRig && !['arslan', 'sara', 'danish', 'ayesha'].includes(def.baseRig)) {
    problems.push('bad-baseRig:' + def.baseRig);
  }
  if (def.rigGlb && !def.rigGlb.endsWith('-opt.glb')) problems.push('rigGlb-not-a-player-glb:' + def.rigGlb);
  return problems;
}
