// ============================================================================
// Grand City Chase — characters.js (Worker 2 of 5)
// ----------------------------------------------------------------------------
// PUBLIC API
//   import * as THREE from 'three'
//   export const CHARACTER_DEFS = { arslan: {...}, sara: {...} }
//     — displayName, colours, ability { id, name, description,
//       unlockAfterMission }, triangleEstimate
//   export function createPlayer(scene, { name: 'arslan' | 'sara' })
//     → { group, name, update(dt, input), setPosition(x, z), getPosition(),
//         playAction(action), setOutfit(color), ability }
//       input = { moveX, moveZ, run, jump, action }
//       (moveX / moveZ are a world-space direction, as built by the caller
//        from camera yaw — same convention as Test 1 in index.html)
//   export function createCharacterSelect(container, onSelect)
//     → { show(), hide() }   — onSelect('arslan' | 'sara'); choice saved to
//       localStorage key 'gcc_character'
//   export function getAbility(player)
//     → ability object for a player name ('arslan'|'sara') or a player object
//   export function isAbilityUnlocked(player, missionsDone)
//     → true when missionsDone >= the ability's unlockAfterMission
//       (Arslan after Mission 2, Sara after Mission 3 — v1 final list §19)
//   export function countTriangles(group) — helper: real triangle count of a
//     built character group (geometry index / position count).
//
// STYLE: matches Test 1 (index.html) — Three.js r160, BoxGeometry low-poly
// humanoids, MeshStandardMaterial, pivot Groups for limbs, procedural limb
// swings (no external model/animation files). Both characters wear BLACK
// LEATHER jackets (as in the final logo) and keep the same face/outfit
// every time. No killing / blood: punch & push only scare / knock out.
// No multiplayer, no stock market, no sign-in, no copied content.
//
// ROUND 3 (owner 29 Nov 2026: "face STILL not like a real human"):
// the face is rebuilt as TEXTURE (0 new tris — Arslan had 132 and Sara
// 72 tris of headroom): almond lid-cut eyes, tapered brows, curved
// hairline, nose of soft shadow, shaped lips, mottled skin, 3 expression
// textures (neutral/stern/smile) swapped by action, idle head glance,
// ponytail sway, hair-cap shadow, and setOutfit now re-trims the whole
// outfit. 512px kept on purpose (smoothness order: the face is ~28px at
// phone size; 1024 would cost 4x GPU memory for nothing visible).
// ============================================================================
import * as THREE from 'three';
import { makeBlobShadow } from './world.js';
import { tintMaterials } from './skinned.js';
import { NEW_CHARACTER_DEFS, NEW_CHARACTER_URDU, NEW_CHARACTER_IDS } from './city-newchars.js'; // ROUND 13 (W40)
import { rakatBowK, rakatSujudK, RAKAT_DURATION, PRAYER_BOW_RAD } from './city-mosque.js'; // ROUND 14 (W14): shared prayer-cycle timing — ROUND 15 FOLLOW-UP (W15): the 9 s rakat (stand -> bow -> stand -> prostration); the older 6 s prayerBowK is kept by city-mosque.js for its other callers

export const STORAGE_KEY = 'gcc_character';

// ---------------------------------------------------------------------------
// Character definitions
// ---------------------------------------------------------------------------
export const CHARACTER_DEFS = {
  arslan: {
    name: 'arslan',
    displayName: 'Arslan',
    tagline: 'New in Grand City — needs money for his family and a house.',
    skin: 0xc98d64,
    hair: 0x050505,
    jacket: 0x0d0d12, // black leather jacket (final logo)
    jacketTrim: 0x2a2a33,
    pants: 0x1a1a22,
    shoes: 0x111116,
    shirt: 0x8a1a1a,
    hairStyle: 'short black hair',
    jacketLabel: 'Black t-shirt, grey shorts', // ROUND 9 (nit): the Remy GLB wears a black t-shirt + grey shorts, not a leather jacket
    scale: 1, // procedural height ~1.99 m
    swingAmp: 1.0, // procedural arm-swing multiplier (walk/run)
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1668,
    ability: {
      id: 'driving-focus',
      name: 'Driving Focus',
      description: 'Time slows for everything except his car.',
      unlockAfterMission: 2,
    },
  },
  sara: {
    name: 'sara',
    displayName: 'Sara',
    tagline: 'Arslan’s partner — joins him on the jobs around Grand City.',
    skin: 0xd9a077,
    hair: 0x1a0d08,
    jacket: 0x4a1626, // dark wine-red leather jacket (clearly different from Arslan's black)
    jacketTrim: 0x7a2a40,
    pants: 0x23202e,
    shoes: 0x1a1216,
    shirt: 0xd95f8e, // pink top under the jacket
    hairStyle: 'dark brown hair in a bun',
    jacketLabel: 'White T-shirt, blue jeans', // ROUND 11 (Megan): the Megan GLB wears a white T-shirt + blue jeans + sneakers, not a red dress
    scale: 0.96, // Sara ~1.91 m vs Arslan ~1.99 m
    swingAmp: 0.95,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1728,
    ability: {
      id: 'police-fade',
      name: 'Police Stars Fade Faster',
      description: 'Wanted stars fade away faster after a chase.',
      unlockAfterMission: 3,
    },
  },
  // ROUND 8 — DANISH (new boy, SPRINTER). Athletic build: taller
  // (scale 1.05, ~2.09 m), broader shoulders, short spiky dark hair.
  // Ability: run speed +25% and a higher jump (runSpeedMult 1.25,
  // jumpVel 9.0 — applied in update()/playAction below). NOTE (R11 W5
  // sweep): the real Adam GLB wears a light-grey tracksuit with black
  // stripes — the green below is ONLY this procedural pre-load
  // fallback (shown until the GLB arrives), not his outfit.
  // Until his Mixamo GLB is downloaded he plays as this procedural
  // build (same face painter, distinct skin/hair/seed so he never
  // reads as an Arslan clone).
  danish: {
    name: 'danish',
    displayName: 'Danish',
    tagline: 'Fastest feet in Grand City — a sprinter who never walks when he can run.',
    skin: 0xb57a4e,
    hair: 0x0a0a0a,
    jacket: 0x1d5c2e, // green sportswear
    jacketTrim: 0x2e8b47,
    pants: 0x22262e,
    shoes: 0xd8d8d8, // white trainers
    shirt: 0xe8e8e8,
    hairStyle: 'short spiky dark hair',
    jacketLabel: 'Grey tracksuit', // ROUND 9 (nit, v7 live check): the Adam GLB wears a light-grey tracksuit with black stripes, not green sportswear
    scale: 1.05,
    swingAmp: 1.15,
    runSpeedMult: 1.25,
    jumpVel: 9.0,
    triangleEstimate: 1720,
    ability: {
      id: 'sprinter',
      name: 'Sprinter',
      description: 'Runs 25% faster and jumps higher than everyone else.',
      unlockAfterMission: 4,
    },
  },
  // ROUND 8 — AYESHA (new girl, HAGGLER). Long dark hair (loose, no
  // bun — Sara wears a bun), purple jacket, light top.
  // Ability: shop prices -20% and guards spot her slower (the price
  // / guard effects live in the shop + police systems — the
  // coordinator wires them from getCharacterAbility('ayesha'); this
  // file only defines the ability).
  ayesha: {
    name: 'ayesha',
    displayName: 'Ayesha',
    tagline: 'Sharp eyes, sharper bargains — every shopkeeper in Grand City knows her.',
    skin: 0xe0aa7e,
    hair: 0x140b06,
    jacket: 0x5b2a86, // purple jacket
    jacketTrim: 0x7d4bb0,
    pants: 0x2a2438,
    shoes: 0x3a2a4a,
    shirt: 0xf2e6ff,
    hairStyle: 'long dark hair',
    jacketLabel: 'Pink jacket', // ROUND 9 (nit): the Jody GLB wears a pink jacket, not purple
    scale: 0.93, // ~1.85 m
    swingAmp: 0.9,
    runSpeedMult: 1,
    jumpVel: 7.5,
    triangleEstimate: 1750,
    ability: {
      id: 'haggler',
      name: 'Haggler',
      description: 'Shop prices 20% cheaper, and guards spot her slower.',
      unlockAfterMission: 5,
    },
  },
  ...NEW_CHARACTER_DEFS, // ROUND 13 (W40): bilal/kamran/usman/hina
};

// Urdu display strings for the character-select cards (the owner reads
// Urdu — the English name stays the in-game name).
export const CHARACTER_URDU = Object.freeze({
  arslan: { nameUr: 'ارسلان', abilityUr: 'ڈرائیونگ فوکس', descriptionUr: 'گرینڈ سٹی میں نیا — اپنے خاندان کے لیے پیسے اور گھر چاہیے۔' },
  sara: { nameUr: 'سارہ', abilityUr: 'پولیس اسٹار جلدی ختم', descriptionUr: 'ارسلان کی ساتھی — گرینڈ سٹی کے کاموں میں اس کے ساتھ۔' },
  danish: { nameUr: 'دانش', abilityUr: 'تیز دوڑ (سپرنٹر)', descriptionUr: 'گرینڈ سٹی کا تیز ترین دوڑنے والا — چلنے کے بجائے دوڑتا ہے۔' },
  ayesha: { nameUr: 'عائشہ', abilityUr: 'سودے بازی (ہیگلر)', descriptionUr: 'تیز نظر، تیز سودا — گرینڈ سٹی کا ہر دکاندار اسے جانتا ہے۔' },
  ...NEW_CHARACTER_URDU, // ROUND 13 (W40)
});

export const CHARACTER_IDS = Object.freeze(['arslan', 'sara', 'danish', 'ayesha', ...NEW_CHARACTER_IDS]); // ROUND 13 (W40)

// ROUND 8 — the eight playable characters, in select-screen order. // ROUND 13 (W40): 4 more
// Returns [{ id, name, nameUr, ability, abilityId, abilityUr,
// description, descriptionUr }] — `ability` is the ability's display
// name; `abilityId` is the machine id the shop / police systems key
// on ('driving-focus' | 'police-fade' | 'sprinter' | 'haggler').
export function getCharacters() {
  return CHARACTER_IDS.map((id) => {
    const def = CHARACTER_DEFS[id];
    const ur = CHARACTER_URDU[id] || {};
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

// ROUND 8 — the ability of one character id (a copy — callers may
// not mutate the def). Unknown id falls back to Arslan's ability.
export function getCharacterAbility(id) {
  const def = CHARACTER_DEFS[id] || CHARACTER_DEFS.arslan;
  return { ...def.ability };
}

export function getAbility(player) {
  const name = typeof player === 'string' ? player : (player && player.name);
  const def = CHARACTER_DEFS[name] || CHARACTER_DEFS.arslan;
  return { ...def.ability };
}

export function isAbilityUnlocked(player, missionsDone) {
  const ability = getAbility(player);
  return Number(missionsDone || 0) >= ability.unlockAfterMission;
}

export function countTriangles(group) {
  let total = 0;
  group.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const g = obj.geometry;
      total += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    }
  });
  return Math.round(total);
}

// ---------------------------------------------------------------------------
// Small builders (same materials / proportions as Test 1)
// ---------------------------------------------------------------------------
function mat(color, roughness = 0.7) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

// Box with 2 segments per side on the big body parts (48 triangles each)
// and 1 segment on small details (12 triangles) — keeps each character in
// the v1 budget of 1,000–5,000 triangles without any external model.
function box(w, h, d, material, seg = 1) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, seg, seg, seg), material);
  m.castShadow = true;
  return m;
}

function at(mesh, x, y, z) {
  mesh.position.set(x, y, z);
  return mesh;
}

function cssHex(hex) { return '#' + hex.toString(16).padStart(6, '0'); }

// Deterministic RNG (mulberry32) from a string seed — the three face
// expressions share identical skin/stubble, so swapping expression never
// changes the face itself, only the brows/mouth/eyes.
function rngFor(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return function () {
    h |= 0; h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Painted human face for the head (512x512 canvas).
// ROUND 3 (owner: "face still not like a real human"): the round-2 face
// was measured on pixels — its eyes were 42-57% pure white in the eye
// band (doll eyes), brows were thick black sausages, the fringe was a
// straight black band, the nose was a bent brown line and the skin was
// one flat tone. At phone size (the whole face is ~28 px tall in play)
// only the big masses read, so this painter fixes the MASSES: almond
// eyes with the iris cut by the upper lid and almost no visible white,
// tapered hair-stroke brows sitting close to the eye, a curved hairline,
// a nose made of soft shadow + highlight (no drawn line), shaped lips,
// and skin with large-scale tone variation instead of a flat fill.
// faceTexture(def, expression): expression 'neutral' | 'stern' |
// 'smile' — the research "swap 3-4 face textures" lesson: the player
// swaps map between the three pre-painted textures (punch/aim -> stern,
// eat/change -> smile), 0 new meshes, 0 new draw calls. The default is
// 'neutral', so the rider's faceTexture(def) call in vehicles.js is
// unchanged. 512px is kept on purpose: at phone size the face is ~28px,
// so 512 is already 18x oversampled; 1024 would cost 4x the GPU memory
// and a longer first upload (a hitch risk) for nothing visible — the
// smoothness order wins over the size order here.
export function faceTexture(def, expression = 'neutral') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const female = def.name === 'sara' || def.name === 'ayesha' || def.name === 'hina';
  const stern = expression === 'stern';
  const smile = expression === 'smile';
  const u = S / 128; // all drawing coordinates are in 128-space, scaled up
  g.scale(u, u);
  const rng = rngFor(def.name + ':' + def.skin.toString(16));
  const hairCol = cssHex(def.hair);
  // Small helper: soft filled ellipse in 128-space.
  function soft(x, y, rx, ry, fill, rot = 0) {
    g.fillStyle = fill;
    g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill();
  }
  // --- Skin: flat base + LARGE-SCALE tone variation (mottling), so the
  // skin reads as skin, not a plastic doll face. Seeded: identical in
  // every expression variant.
  g.fillStyle = cssHex(def.skin);
  g.fillRect(0, 0, 128, 128);
  const blotchCols = ['rgba(255,170,110,0.03)', 'rgba(140,90,60,0.025)',
    'rgba(120,140,180,0.02)', 'rgba(255,200,150,0.03)'];
  for (let i = 0; i < 22; i++) {
    soft(8 + rng() * 112, 14 + rng() * 108, 4 + rng() * 8, 3 + rng() * 6,
      blotchCols[Math.floor(rng() * blotchCols.length)]);
  }
  // Forehead sheen + temple shade + a very soft edge shade (the old
  // 0.20 vignette darkened the face edges like a mask).
  soft(64, 32, 8, 10, 'rgba(255,255,255,0.03)');
  soft(8, 42, 6, 12, 'rgba(0,0,0,0.06)');
  soft(120, 42, 6, 12, 'rgba(0,0,0,0.06)');
  let shade = g.createRadialGradient(64, 64, 28, 64, 64, 92);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.07)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 128, 128);
  // --- Hairline: a CURVED hairline, not a straight band. Arslan: the
  // hair comes down furthest at the front centre and sits higher at the
  // temples; Sara: a centre-part dip. A few strand strokes hang over
  // the forehead; tapered side wedges frame the face (the old 7-unit
  // rectangles read as a helmet).
  g.fillStyle = hairCol;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 22);
  if (female) {
    g.bezierCurveTo(112, 14, 92, 22, 72, 20);
    g.bezierCurveTo(68, 21, 60, 21, 56, 20);
    g.bezierCurveTo(36, 22, 16, 14, 0, 22);
  } else {
    g.bezierCurveTo(112, 14, 96, 22, 64, 24);
    g.bezierCurveTo(32, 22, 16, 14, 0, 22);
  }
  g.closePath(); g.fill();
  g.strokeStyle = hairCol;
  g.lineCap = 'round';
  // (No strand ticks hanging off the hairline — the first version's
  // short vertical strokes read as stray black marks on the forehead.)
  if (female) { // centre part line (kept inside the hair, not on skin)
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(64, 17); g.lineTo(64, 20.5); g.stroke();
  }
  // Side wedges, tapering to a point (longer for Sara).
  g.fillStyle = hairCol;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(8, 0); g.lineTo(7, female ? 60 : 50);
  g.quadraticCurveTo(3.5, female ? 68 : 58, 0, female ? 60 : 52); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(128, 0); g.lineTo(120, 0); g.lineTo(121, female ? 60 : 50);
  g.quadraticCurveTo(124.5, female ? 68 : 58, 128, female ? 60 : 52); g.closePath(); g.fill();
  // Soft shadow just under the hairline, so hair meets skin.
  const hl = g.createLinearGradient(0, 18, 0, 26);
  hl.addColorStop(0, 'rgba(0,0,0,0.08)');
  hl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hl;
  g.fillRect(0, 18, 128, 8);
  // --- Eyes — the battle (research: "realistic eyes are 90% of it").
  // Almond opening, iris clipped by the lids, sclera a warm off-white
  // (never pure white), lash line on the upper edge, crease above.
  // The old round white ovals (42-57% white in the eye band) are gone.
  for (const s of [-1, 1]) {
    const ex = 64 + s * 24, ey = 52;
    const rx = female ? 12 : 11;
    const lidDrop = stern ? 1.6 : (smile ? 0.8 : 0);
    // Eye-socket shadow under the brow.
    soft(ex, ey - 7, 13, 6.5, 'rgba(90,50,30,0.10)');
    // Almond opening, used as a clip so the iris is cut by the lids.
    g.beginPath();
    g.moveTo(ex - rx, ey);
    g.quadraticCurveTo(ex, ey - 6.5, ex + rx, ey);
    g.quadraticCurveTo(ex, ey + 6.5, ex - rx, ey);
    g.closePath();
    g.save();
    g.clip();
    g.fillStyle = '#ece5d8'; // warm off-white sclera
    g.fillRect(ex - rx, ey - 7, rx * 2, 14);
    // Iris: dark rim, brown iris, pupil, catchlight (looking at you).
    const irisR = female ? 5.8 : 5.4;
    const iy = ey + 1.2 + (stern ? 0.5 : 0);
    g.fillStyle = '#241505';
    g.beginPath(); g.arc(ex, iy, irisR, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3a1a';
    g.beginPath(); g.arc(ex, iy, irisR * 0.82, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#050202';
    g.beginPath(); g.arc(ex, iy, 2.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 1.9, iy - 1.9, 1.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath(); g.arc(ex + 1.6, iy + 2.8, 0.6, 0, Math.PI * 2); g.fill();
    // Upper-lid shadow falling across the top of the iris.
    soft(ex, iy - irisR + 1, irisR, 2.2, 'rgba(0,0,0,0.25)');
    g.restore();
    // Lower lid line (faint) + upper lash line (the line that reads).
    g.strokeStyle = 'rgba(60,30,20,0.30)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(ex - rx + 1, ey + 1);
    g.quadraticCurveTo(ex, ey + 6, ex + rx - 1, ey + 1);
    g.stroke();
    g.strokeStyle = '#17110c';
    g.lineWidth = female ? 3 : 2.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - rx, ey - 0.5 + lidDrop);
    g.quadraticCurveTo(ex, ey - 6.8 + lidDrop, ex + rx, ey - 0.5 + lidDrop);
    g.stroke();
    // Eyelid crease above the eye.
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(ex - 9, ey - 8.5 + lidDrop);
    g.quadraticCurveTo(ex, ey - 12.5 + lidDrop, ex + 9, ey - 8.5 + lidDrop);
    g.stroke();
    // Inner-corner tear dot + (Sara) a thicker outer lash line instead
    // of drawn lash strokes — the first version's three vertical ticks
    // read as matchsticks standing on the eye.
    soft(ex - rx + 0.5, ey + 0.5, 1.2, 0.8, 'rgba(200,120,110,0.5)');
    if (female) {
      g.strokeStyle = '#17110c';
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(ex + 2, ey - 5.5);
      g.quadraticCurveTo(ex + 7, ey - 6.2, ex + rx, ey - 0.5);
      g.stroke();
    }
    if (smile) { // smile crinkle at the outer corner
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(ex + rx + 1, ey - 2);
      g.quadraticCurveTo(ex + rx + 4, ey, ex + rx + 1, ey + 2);
      g.stroke();
    }
    // --- Brow: tapered hair strokes, thick at the inner end, a point
    // at the outer end, sitting close to the eye. Stern slants the
    // inner end down toward the nose; smile lifts the arch a little.
    const innerY = ey - (stern ? 9.5 : (female ? 14 : 13));
    const peakY = ey - (stern ? 14 : (female ? 19 : 17)) + (smile ? -1 : 0);
    const outerY = ey - (female ? 12.5 : 12);
    const bx = [ex - 10, ex - 5, ex, ex + 5, ex + 10.5];
    const by = [innerY, (innerY + peakY) / 2 - 1, peakY, (peakY + outerY) / 2, outerY];
    const bw = female ? [3.4, 2.8, 2.0, 1.2] : [4.2, 3.6, 2.6, 1.6];
    g.strokeStyle = 'rgba(0,0,0,0.08)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(bx[0], by[0] + 2.5);
    g.quadraticCurveTo(ex, peakY + 2.5, bx[4], by[4] + 2.5);
    g.stroke();
    g.strokeStyle = hairCol;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.lineWidth = bw[i];
      g.beginPath();
      g.moveTo(bx[i], by[i]);
      g.lineTo(bx[i + 1], by[i + 1]);
      g.stroke();
    }
  }
  // --- Nose: soft shadow + highlight, NO drawn line. The old bent
  // brown stroke is what made the nose read as a cartoon pipe.
  soft(64, 68, 2, 7, 'rgba(255,255,255,0.12)'); // bridge highlight
  soft(59.5, 70, 2, 8, 'rgba(0,0,0,0.12)');       // side shade
  soft(64, 80, 5, 2.5, 'rgba(0,0,0,0.14)');       // tip shadow
  soft(60.5, 80, 1.8, 1.2, 'rgba(0,0,0,0.30)');   // nostrils
  soft(67.5, 80, 1.8, 1.2, 'rgba(0,0,0,0.30)');
  // --- Cheeks: blush faint and high on the cheekbone (the old big pink
  // discs were clown blush), cheekbone highlight small, shadow under it.
  g.fillStyle = female ? 'rgba(255,120,150,0.16)' : 'rgba(255,120,120,0.05)';
  g.beginPath(); g.ellipse(28, 86, 9, 5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(100, 86, 9, 5, 0, 0, Math.PI * 2); g.fill();
  soft(30, 79, 6, 2.2, 'rgba(255,255,255,0.06)', -0.35);
  soft(98, 79, 6, 2.2, 'rgba(255,255,255,0.06)', 0.35);
  soft(28, 97, 11, 4.5, 'rgba(90,50,30,0.05)', -0.25);
  soft(100, 97, 11, 4.5, 'rgba(90,50,30,0.05)', 0.25);
  // --- Jaw + chin shading.
  soft(64, 112, 18, 5, 'rgba(0,0,0,0.05)');
  // --- Stubble (Arslan): a soft radial wash + fine short strokes, not
  // the old scattered squares (they read as dirt at phone size) and not
  // a flat oval (the first version's wash had a visible edge). Sara gets
  // no stubble, just the soft jaw above.
  if (!female) {
    const st = g.createRadialGradient(64, 110, 4, 64, 110, 22);
    st.addColorStop(0, 'rgba(20,12,8,0.10)');
    st.addColorStop(1, 'rgba(20,12,8,0)');
    g.fillStyle = st;
    g.fillRect(42, 88, 44, 44);
    g.fillStyle = 'rgba(20,12,8,0.08)';
    g.beginPath(); g.ellipse(64, 94.5, 9, 2.2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(20,12,8,0.06)';
    g.lineWidth = 0.7;
    for (let i = 0; i < 80; i++) {
      const a = rng() * Math.PI * 2;
      const r = 5 + rng() * 13;
      const sx = 64 + Math.cos(a) * r * 1.15;
      const sy = 109 + Math.sin(a) * r * 0.55;
      // Keep the strokes off the lips themselves.
      if (((sx - 64) * (sx - 64)) / 81 + ((sy - 101) * (sy - 101)) / 9 < 1) continue;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + 1.0); g.stroke();
    }
  }
  // --- Mouth: shaped lips, never a flat ellipse or a red worm.
  if (female) {
    const lipTop = stern ? '#a82e52' : '#b8355f';
    const lipBot = stern ? '#d14e74' : (smile ? '#ec6a94' : '#e85f8a');
    const lipRx = smile ? 9 : 8.5;
    const lipRy = stern ? 2.6 : 3.6;
    // Upper lip with a Cupid's-bow dip in the middle.
    g.fillStyle = lipTop;
    g.beginPath();
    g.moveTo(64 - lipRx, stern ? 99.5 : 99);
    g.quadraticCurveTo(64 - 7, stern ? 97 : 94.5, 64, stern ? 99 : 97.8);
    g.quadraticCurveTo(64 + 7, stern ? 97 : 94.5, 64 + lipRx, stern ? 99.5 : 99);
    g.quadraticCurveTo(64, stern ? 101 : 101.2, 64 - lipRx, stern ? 99.5 : 99);
    g.closePath(); g.fill();
    // Fuller lower lip + centre highlight.
    soft(64, stern ? 102.5 : 103, lipRx, lipRy, lipBot);
    soft(64, stern ? 102 : 102.2, 4.5, 1.4, 'rgba(255,255,255,0.35)');
    g.strokeStyle = 'rgba(90,20,40,0.55)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(64 - lipRx + 1, stern ? 100.5 : 100.2);
    g.quadraticCurveTo(64, stern ? 101 : 101.4, 64 + lipRx - 1, stern ? 100.5 : 100.2);
    g.stroke();
    if (stern) { // pressed corners point down
      g.strokeStyle = 'rgba(90,20,40,0.6)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(64 - lipRx, 99.5); g.lineTo(64 - lipRx - 1.5, 101); g.stroke();
      g.beginPath(); g.moveTo(64 + lipRx, 99.5); g.lineTo(64 + lipRx + 1.5, 101); g.stroke();
    }
    if (smile) { // cheek creases at the upturned corners
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(64 - lipRx - 3, 95); g.quadraticCurveTo(64 - lipRx - 1, 98, 64 - lipRx + 1, 99); g.stroke();
      g.beginPath(); g.moveTo(64 + lipRx + 3, 95); g.quadraticCurveTo(64 + lipRx + 1, 98, 64 + lipRx - 1, 99); g.stroke();
    }
  } else {
    // Arslan: lips barely darker than skin — a soft centre line, a
    // lower-lip highlight and a shadow under it. No red worm.
    soft(64, 97.5, 8, 2, 'rgba(120,60,45,0.10)');
    const my = stern ? 100 : 99;
    const myMid = stern ? 100.5 : 101.5;
    g.strokeStyle = stern ? 'rgba(80,30,25,0.85)' : 'rgba(96,42,32,0.8)';
    g.lineWidth = stern ? 2.4 : 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(54, my);
    g.quadraticCurveTo(64, myMid, 74, my);
    g.stroke();
    soft(64, 103.5, 6.5, 1.8, smile ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.08)');
    soft(64, 106.5, 6, 1.6, 'rgba(0,0,0,0.08)');
    soft(53.5, my, 1, 1, 'rgba(60,25,20,0.4)');
    soft(74.5, my, 1, 1, 'rgba(60,25,20,0.4)');
    if (stern) {
      g.strokeStyle = 'rgba(80,30,25,0.7)';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(54, my); g.lineTo(52.5, my + 1.5); g.stroke();
      g.beginPath(); g.moveTo(74, my); g.lineTo(75.5, my + 1.5); g.stroke();
    }
    if (smile) {
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(51, 97); g.quadraticCurveTo(53, 99.5, 54.5, 100); g.stroke();
      g.beginPath(); g.moveTo(77, 97); g.quadraticCurveTo(75, 99.5, 73.5, 100); g.stroke();
    }
  }
  // Chin highlight.
  soft(64, 117, 5, 2, 'rgba(255,255,255,0.05)');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Painted portrait for the character-select cards (320x400 canvas,
// shown ~110-138 px — drawn 2x so it stays sharp on the owner's phone).
// ROUND 9 (Worker Q — real-human portraits): the select cards show a 3D
// render of the character's actual GLB face when one is supplied
// (index.html renders it with the three.js renderer after the GLBs
// preload and hands it over with setCharacterPortraits); without a
// supplied render the card falls back to this drawn portrait.
// ROUND 3: same face language as the in-game faceTexture — almond eyes
// with lid-cut irises (no white doll ovals), tapered brows, a nose of
// soft shadow (no hard line), shaped lips, a curved hairline — so the
// boy vs girl read is a real face, not a cartoon. Layout, colours and
// card structure are unchanged.
const portraitOverrides = new Map();
export function setCharacterPortraits(map) {
  if (!map || typeof map !== 'object') return;
  for (const [id, url] of Object.entries(map)) {
    if (typeof url === 'string' && url.startsWith('data:image')) portraitOverrides.set(id, url);
  }
  // KAMRAN PORTRAIT FIX (7 Dec 2026): if the select screen is already open
  // (built before the renders landed), swap the new real faces into the
  // visible cards at once instead of waiting for a reopen.
  try {
    for (const card of document.querySelectorAll('#gcc-character-select [data-char-card]')) {
      const name = card.getAttribute('data-char-card');
      const override = name && portraitOverrides.get(name);
      const img = override && card.querySelector('img');
      if (img && img.src !== override) img.src = override;
    }
  } catch (e) {}
}
function portraitDataURL(def) {
  const override = portraitOverrides.get(def.name);
  if (override) return override;
  const c = document.createElement('canvas');
  c.width = 320; c.height = 400;
  const g = c.getContext('2d');
  g.scale(2, 2); // draw in the old 160x200 space, at 2x sharpness
  const female = def.name === 'sara' || def.name === 'ayesha' || def.name === 'hina';
  const grad = g.createLinearGradient(0, 0, 0, 200);
  grad.addColorStop(0, '#141428');
  grad.addColorStop(1, female ? '#3a1024' : '#0a2038');
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 200);
  g.strokeStyle = female ? '#ff2d95' : '#00e5ff';
  g.lineWidth = 3;
  g.strokeRect(4, 4, 152, 192);
  // Shoulders / jacket.
  g.fillStyle = cssHex(def.jacket);
  g.beginPath();
  g.moveTo(10, 200); g.quadraticCurveTo(20, 150, 55, 148);
  g.lineTo(105, 148); g.quadraticCurveTo(140, 150, 150, 200);
  g.closePath(); g.fill();
  g.fillStyle = cssHex(def.shirt);
  g.beginPath(); g.moveTo(70, 148); g.lineTo(90, 148); g.lineTo(80, 185); g.closePath(); g.fill();
  // Neck + head.
  g.fillStyle = cssHex(def.skin);
  g.fillRect(71, 128, 18, 24);
  g.beginPath(); g.ellipse(80, 82, 42, 50, 0, 0, Math.PI * 2); g.fill();
  // Soft skin tone: forehead sheen + cheek shading (no flat face).
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.beginPath(); g.ellipse(80, 58, 14, 12, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = female ? 'rgba(255,120,150,0.14)' : 'rgba(255,120,120,0.05)';
  g.beginPath(); g.ellipse(58, 100, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(102, 100, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
  // Hair — a curved hairline, not a straight cap edge. Arslan: short
  // cap, hair down furthest at the front centre; Sara: centre part,
  // long tapered side hair + bun.
  g.fillStyle = cssHex(def.hair);
  g.beginPath();
  g.moveTo(38, 80);
  g.bezierCurveTo(36, 42, 56, 30, 80, 30);
  g.bezierCurveTo(104, 30, 124, 42, 122, 80);
  g.lineTo(113, 80);
  g.bezierCurveTo(115, 56, 102, 47, 80, 47);
  g.bezierCurveTo(58, 47, 45, 56, 47, 80);
  g.closePath(); g.fill();
  if (female) {
    g.beginPath(); g.moveTo(38, 58); g.lineTo(48, 58); g.lineTo(46, 148);
    g.quadraticCurveTo(42, 156, 38, 148); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(122, 58); g.lineTo(112, 58); g.lineTo(114, 148);
    g.quadraticCurveTo(118, 156, 122, 148); g.closePath(); g.fill();
    // Sara only: the bun (Megan wears her dark hair in a bun).
    // Ayesha wears her long hair loose (same as her in-game build).
    if (def.name === 'sara' || def.name === 'hina') {
      g.beginPath(); g.arc(122, 42, 13, 0, Math.PI * 2); g.fill();
    }
    if (def.cap && typeof def.cap.color === 'number') {
      // ROUND 13 (W40): Hina's red cap (matches the in-game cap).
      g.fillStyle = cssHex(def.cap.color);
      g.beginPath(); g.ellipse(80, 36, 44, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(36, 42, 88, 6); // brim band across the crown
    }
  }
  // Eyes — almond, lid-cut iris, warm off-white (never a white oval).
  for (const s of [-1, 1]) {
    const ex = 80 + s * 17, ey = 80;
    g.beginPath();
    g.moveTo(ex - 8, ey);
    g.quadraticCurveTo(ex, ey - 5, ex + 8, ey);
    g.quadraticCurveTo(ex, ey + 5, ex - 8, ey);
    g.closePath();
    g.save();
    g.clip();
    g.fillStyle = '#ece5d8';
    g.fillRect(ex - 8, ey - 5, 16, 10);
    g.fillStyle = '#241505';
    g.beginPath(); g.arc(ex, ey + 0.8, 3.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3a1a';
    g.beginPath(); g.arc(ex, ey + 0.8, 3.1, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000';
    g.beginPath(); g.arc(ex, ey + 0.8, 1.9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 1.5, ey - 0.8, 1, 0, Math.PI * 2); g.fill();
    g.restore();
    // Lash line + crease.
    g.strokeStyle = '#17110c';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - 8, ey - 0.5);
    g.quadraticCurveTo(ex, ey - 5, ex + 8, ey - 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.15)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(ex - 7, ey - 7);
    g.quadraticCurveTo(ex, ey - 10, ex + 7, ey - 7);
    g.stroke();
    // Tapered brow, thick inner, pointed outer.
    const bx = [ex - 9, ex - 4, ex, ex + 4, ex + 9];
    const by = [ey - 11, ey - 13.5, ey - 15, ey - 13, ey - 10.5];
    const bw = [3, 2.4, 1.8, 1.2];
    g.strokeStyle = cssHex(def.hair);
    for (let i = 0; i < 4; i++) {
      g.lineWidth = bw[i];
      g.beginPath(); g.moveTo(bx[i], by[i]); g.lineTo(bx[i + 1], by[i + 1]); g.stroke();
    }
  }
  // Nose — soft highlight + tip shadow + nostrils, no hard line.
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath(); g.ellipse(80, 92, 2, 5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.beginPath(); g.ellipse(80, 99, 4, 2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.30)';
  g.beginPath(); g.ellipse(77, 99, 1.2, 0.9, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(83, 99, 1.2, 0.9, 0, 0, Math.PI * 2); g.fill();
  // Mouth.
  if (female) {
    g.fillStyle = '#b8355f';
    g.beginPath();
    g.moveTo(72, 114);
    g.quadraticCurveTo(76, 110, 80, 112.5);
    g.quadraticCurveTo(84, 110, 88, 114);
    g.quadraticCurveTo(80, 116, 72, 114);
    g.closePath(); g.fill();
    g.fillStyle = '#e85f8a';
    g.beginPath(); g.ellipse(80, 116.5, 8, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(80, 115.5, 4, 1.3, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = 'rgba(96,42,32,0.8)';
    g.lineWidth = 2.2;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(72, 114); g.quadraticCurveTo(80, 116, 88, 114); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.beginPath(); g.ellipse(80, 117, 6, 1.6, 0, 0, Math.PI * 2); g.fill();
  }
  return c.toDataURL('image/png');
}

// A limb segment hung from a pivot at its top, mesh extending downwards.
// `name` (optional) is the Mixamo bone name for the pivot — mixamo.js
// retargets clips onto pivots by name (see modules/mixamo.js).
function limb(parent, material, w, h, d, px, py, seg = 2, name = '') {
  const pivot = new THREE.Group();
  if (name) pivot.name = name;
  pivot.position.set(px, py, 0);
  const m = box(w, h, d, material, seg);
  m.position.y = -h / 2;
  pivot.add(m);
  parent.add(pivot);
  return { pivot, mesh: m };
}

// ---------------------------------------------------------------------------
// Build one character. Returns { group, parts } where parts holds every
// pivot the animation code needs.
// ---------------------------------------------------------------------------
function buildCharacter(def) {
  // ROUND 8: female build = Sara + Ayesha (slimmer torso, narrower
  // stance, long hair); athletic build = Danish (broader shoulders /
  // chest — his height comes from def.scale in createPlayer).
  const female = def.name === 'sara' || def.name === 'ayesha' || def.name === 'hina';
  const athletic = def.name === 'danish' || def.name === 'usman'; // ROUND 13 (W40): Usman gets Danish's spiky-hair athletic build
  const skin = mat(def.skin, 0.7);
  const jacket = mat(def.jacket, 0.55); // leather: slightly glossy
  const jacketTrim = mat(def.jacketTrim, 0.6);
  const pants = mat(def.pants, 0.8);
  const hairM = mat(def.hair, 0.6);
  const shirtM = mat(def.shirt, 0.8);
  const shoeM = mat(def.shoes, 0.5);
  const whiteM = mat(0xffffff, 0.6);
  const darkM = mat(0x111111, 0.5);

  const group = new THREE.Group();
  group.name = `player-${def.name}`;

  // --- Legs: thigh pivot at hip (y 0.92 — longer legs for a 1:7.5
  // head:body ratio, a real adult's proportions) -> knee pivot -> shin + shoe
  // Sara / Ayesha stand slightly narrower than Arslan / Danish (female build).
  const hipX = female ? 0.13 : 0.15;
  const legs = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -hipX : hipX;
    const thigh = limb(group, pants, 0.22, 0.48, 0.24, sx, 0.92, 2, side === 'L' ? 'LeftUpLeg' : 'RightUpLeg');
    const knee = new THREE.Group();
    knee.name = side === 'L' ? 'LeftLeg' : 'RightLeg';
    knee.position.y = -0.48;
    thigh.pivot.add(knee);
    const shin = box(0.2, 0.42, 0.22, pants, 2);
    shin.position.y = -0.21;
    knee.add(shin);
    const shoe = box(0.22, 0.1, 0.36, shoeM, 2);
    shoe.position.set(0, -0.4, 0.05);
    knee.add(shoe);
    // Proper shoe: a rounded toe cap jutting past the shin + a heel,
    // so the foot reads as a shoe, not a box on a stick.
    const toe = box(0.23, 0.07, 0.12, shoeM, 1);
    toe.position.set(0, -0.42, 0.2);
    knee.add(toe);
    const heel = box(0.2, 0.08, 0.08, shoeM, 1);
    heel.position.set(0, -0.42, -0.14);
    knee.add(heel);
    const sole = box(0.23, 0.03, 0.37, darkM, 1);
    sole.position.set(0, -0.455, 0.05);
    knee.add(sole);
    // Trouser pocket detail (counts toward the triangle budget)
    const pocket = box(0.1, 0.12, 0.02, jacketTrim, 1);
    pocket.position.set(side === 'L' ? -0.06 : 0.06, -0.08, 0.13);
    thigh.pivot.add(pocket);
    legs[side] = { hip: thigh.pivot, knee };
  }

  // --- Torso pivot (lets the whole upper body lean / crouch) ---
  // Female build: slimmer torso + narrower shoulders; athletic
  // (Danish): broader chest + shoulders; Arslan: standard broad.
  const chestW = female ? 0.54 : (athletic ? 0.68 : 0.62);
  const shoulderX = female ? 0.36 : (athletic ? 0.45 : 0.41);
  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Spine'; // Mixamo bone name — see modules/mixamo.js
  torsoPivot.position.y = 0.92;
  group.add(torsoPivot);

  const torso = at(box(chestW, 0.78, 0.34, jacket, 2), 0, 0.39, 0);
  torsoPivot.add(torso);
  // Jacket details: shirt V, zipper, collar, pockets, shoulder pads, cuffs
  const shirt = at(box(0.2, 0.54, 0.02, shirtM, 1), 0, 0.44, 0.18);
  torsoPivot.add(shirt);
  const zipper = at(box(0.04, 0.68, 0.02, jacketTrim, 1), 0, 0.39, 0.18);
  torsoPivot.add(zipper);
  const collar = at(box(chestW * 0.8, 0.1, 0.36, jacketTrim, 1), 0, 0.8, 0);
  torsoPivot.add(collar);
  for (const s of [-1, 1]) {
    const pocket = at(box(0.16, 0.14, 0.02, jacketTrim, 1), s * chestW * 0.29, 0.24, 0.18);
    torsoPivot.add(pocket);
    const pad = at(box(0.16, 0.08, 0.3, jacketTrim, 1), s * (chestW / 2 + 0.05), 0.74, 0);
    torsoPivot.add(pad);
    const button = at(box(0.05, 0.05, 0.02, whiteM, 1), s * 0.12, 0.58, 0.18);
    torsoPivot.add(button);
    // Cloth folds: a thin vertical crease down each side of the jacket
    // front, so the leather reads as cloth/leather with folds, not a
    // flat slab. (Same trim colour, slightly proud of the front face.)
    const fold = at(box(0.03, 0.5, 0.015, jacketTrim, 1), s * 0.19, 0.4, 0.18);
    torsoPivot.add(fold);
  }
  const backPanel = at(box(0.5, 0.66, 0.02, jacketTrim, 1), 0, 0.39, -0.18);
  torsoPivot.add(backPanel);
  const belt = at(box(chestW, 0.08, 0.36, darkM, 1), 0, 0.02, 0);
  torsoPivot.add(belt);
  const buckle = at(box(0.08, 0.06, 0.02, whiteM, 1), 0, 0.02, 0.19);
  torsoPivot.add(buckle);
  const neck = at(box(0.13, 0.14, 0.13, skin, 1), 0, 0.8, 0);
  torsoPivot.add(neck);

  // --- Head pivot (look / nod) ---
  const headPivot = new THREE.Group();
  headPivot.name = 'Head'; // Mixamo bone name — see modules/mixamo.js
  headPivot.position.y = 0.8;
  torsoPivot.add(headPivot);
  // REAL proportions (owner round 2): a real adult head is ~1/7.5 of
  // body height. Head sphere r 0.12 (0.27 m tall with the 1.12 squash),
  // total height ~2.0 m -> ratio ~7.4. The old r 0.15 head (ratio 1:5.8)
  // is what made the player read as a cartoon/robot.
  // The face plate hugs the sphere on a curved front segment, so the
  // face reads from the front and the head reads round from every side.
  // ROUND 3: three pre-painted expressions (research: face-texture swap).
  // The map swaps with the action in update() — 0 new meshes, 0 new
  // draw calls, ~3 MB of 512px textures for the one built player.
  const faceTextures = {
    neutral: faceTexture(def, 'neutral'),
    stern: faceTexture(def, 'stern'),
    smile: faceTexture(def, 'smile'),
  };
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTextures.neutral, roughness: 0.6 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skin);
  head.scale.y = 1.12;
  head.castShadow = true;
  head.position.set(0, 0.14, 0);
  headPivot.add(head);
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.127, 10, 8, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62),
    faceMat
  );
  facePlate.scale.y = 1.12;
  facePlate.position.set(0, 0.14, 0);
  headPivot.add(facePlate);
  // Ears — small spheres now, not boxes.
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 5), skin);
    ear.position.set(s * 0.12, 0.14, 0);
    headPivot.add(ear);
  }

  // --- Hair: Arslan short black cap + side strands; Sara's bun
  // (down to shoulders) ---
  // A sphere-segment cap hugs the round head (ends above the brow line so
  // the painted brows stay visible); Sara keeps her bun + strands.
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.30), hairM);
  hairCap.scale.y = 1.12;
  hairCap.position.set(0, 0.14, 0);
  hairCap.castShadow = true; // ROUND 3 (shadows): the hairline silhouette casts
  headPivot.add(hairCap);
  // ROUND 3: the back-hair box used to poke 6-16 mm above the skull
  // silhouette (Sara's top was the tallest point of the whole character).
  const hairBack = at(box(0.34, female ? 0.58 : 0.32, 0.09, hairM, 1), 0, female ? -0.02 : 0.10, -0.16);
  headPivot.add(hairBack);
  // ROUND 8 — Danish: short SPIKY hair — three small spikes on the
  // cap so his silhouette never reads as Arslan's smooth short hair.
  if (athletic) {
    for (const [sx, sy] of [[-0.05, 0.26], [0, 0.29], [0.05, 0.26]]) {
      const spike = at(box(0.04, 0.07, 0.04, hairM, 1), sx, sy, 0.01);
      headPivot.add(spike);
    }
  }
  // Side strands frame the face (both characters) — hair that reads as
  // hair from the front, not just a cap from above.
  for (const s of [-1, 1]) {
    const strand = at(box(0.05, female ? 0.3 : 0.18, 0.07, hairM, 1), s * 0.135, female ? 0.02 : 0.08, 0.1);
    headPivot.add(strand);
  }
  let ponytail = null;
  if (def.name === 'sara' || def.name === 'hina') {
    // ROUND 11 (Megan): a bun, not a ponytail — Megan wears her dark
    // hair tied back in a bun. Kept in the `ponytail` variable so the
    // guarded sway code below still runs (a sphere's sway is invisible).
    ponytail = new THREE.Group();
    ponytail.position.set(0, 0.3, -0.19);
    headPivot.add(ponytail);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairM);
    bun.position.set(0, 0.02, -0.02);
    bun.castShadow = true;
    ponytail.add(bun);
  }

  // --- Arms: shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand
  // Real adult arm: shoulder at ~1.58 m, hand reaches ~0.80 m (upper 0.36
  // + forearm 0.34 + hand). Hands are rounded palms with fingers + a
  // thumb — not stubs, not plain balls.
  const arms = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -shoulderX : shoulderX;
    const upper = limb(torsoPivot, jacket, 0.18, 0.36, 0.2, sx, 0.66, 2, side === 'L' ? 'LeftArm' : 'RightArm');
    const elbow = new THREE.Group();
    elbow.name = side === 'L' ? 'LeftForeArm' : 'RightForeArm';
    elbow.position.y = -0.36;
    upper.pivot.add(elbow);
    const fore = box(0.16, 0.34, 0.18, jacket, 2);
    fore.position.y = -0.17;
    elbow.add(fore);
    const cuff = box(0.18, 0.05, 0.2, jacketTrim, 1);
    cuff.position.y = -0.32;
    elbow.add(cuff);
    // HD: round hands (spheres), not boxes — plus fingers and a thumb.
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skin);
    hand.scale.set(1, 1.2, 1.1);
    hand.position.y = -0.4;
    hand.castShadow = true;
    elbow.add(hand);
    const fingers = box(0.075, 0.06, 0.045, skin, 1);
    fingers.position.set(0, -0.48, 0.03);
    elbow.add(fingers);
    const thumbSide = side === 'L' ? -1 : 1;
    const thumb = box(0.03, 0.055, 0.03, skin, 1);
    thumb.position.set(thumbSide * 0.055, -0.44, 0.04);
    elbow.add(thumb);
    arms[side] = { shoulder: upper.pivot, elbow };
  }

  // --- Phone prop (hidden until the use-phone pose) ---
  const phone = at(box(0.09, 0.16, 0.02, darkM, 1), 0.41, 1.45, 0.22);
  phone.visible = false;
  group.add(phone);

  // HD: blob contact shadow under the player (stays on the ground when
  // jumping — its y is countered in update()).
  const blob = makeBlobShadow(0.5, 0.5, 0.9);
  group.add(blob);

  return {
    group,
    parts: {
      torsoPivot, headPivot, legs, arms, ponytail, phone, blob,
      jacketMat: jacket, pantsMat: pants, trimMat: jacketTrim,
      faceMat, faceTextures,
    },
  };
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------
const ACTIONS = {
  idle: { duration: 0, loop: true },
  walk: { duration: 0, loop: true },
  run: { duration: 0, loop: true },
  jump: { duration: 0.55, loop: false },
  climb: { duration: 0, loop: true },
  swim: { duration: 0, loop: true },
  crouch: { duration: 0, loop: true },
  // R15F W19: cinema seat — held looped pose (procedural, like 'pray' /
  // 'crouch'). The skinned twin is the 'sit' Mixamo clip (sit.glb).
  sit: { duration: 0, loop: true },
  // ROUND 14 (W14): prayer — held looped pose (the 6 s stand/bow cycle
  // is driven by state.actionTime in the 'pray' case below; no Mixamo
  // clip exists on disk, so this is a procedural pose, like 'swim').
  pray: { duration: 0, loop: true },
  punch: { duration: 0.45, loop: false },
  push: { duration: 0.5, loop: false },
  cover: { duration: 0, loop: true },
  eat: { duration: 1.2, loop: false },
  change: { duration: 1.0, loop: false },
  phone: { duration: 0, loop: true },
  // ROUND 8 FIX (audit B5): aim was loop:true + poseHeld, so once F/G
  // was pressed the player stayed in the aim pose forever — nothing
  // ever cleared it. Aim is now a 0.8 s one-shot: it shows for the
  // shot, then times out back to walk/idle (the timeout branch fires
  // regardless of poseHeld). Re-pressing F re-aims for the next shot.
  aim: { duration: 0.8, loop: false },
};

const WALK_SPEED = 5.5; // Test 1 walk speed
const RUN_SPEED = 9.5; // Test 1 sprint speed
const SWIM_SPEED = 2.4; // ROUND 14 (W12): swimming pace — slower than walk, a real swim

export function createPlayer(scene, options = {}) {
  // ROUND 8: four playable characters. Unknown name falls back to Arslan.
  const name = CHARACTER_IDS.includes(options.name) ? options.name : 'arslan';
  const def = CHARACTER_DEFS[name];
  // ROUND 7 — real human: options.skinned is a cloneCharacter()
  // instance (Mixamo Remy/Claire GLB). When present it replaces the
  // procedural buildCharacter() mesh entirely — the real face replaces
  // the canvas face plate, and the clip player (index.html) owns the
  // pose. The procedural pose block below is skipped for skinned rigs
  // (direct rotation writes would destroy the bind pose); movement,
  // jump physics and the blob shadow still apply unchanged.
  const skinned = options.skinned || null;
  const groundHeight = options.groundHeight || null; // ROUND 12 (W8): climbable terrain — null = flat ground
  let group;
  let parts;
  if (skinned) {
    group = skinned.group;
    parts = {
      torsoPivot: skinned.rig.Spine, headPivot: skinned.rig.Head,
      legs: { L: { hip: skinned.rig.LeftUpLeg, knee: skinned.rig.LeftLeg },
              R: { hip: skinned.rig.RightUpLeg, knee: skinned.rig.RightLeg } },
      arms: { L: { shoulder: skinned.rig.LeftArm, elbow: skinned.rig.LeftForeArm },
              R: { shoulder: skinned.rig.RightArm, elbow: skinned.rig.RightForeArm } },
      phone: null, faceMat: null, faceTextures: null, ponytail: null,
      blob: skinned.blob, jacketMat: null, trimMat: null,
    };
  } else {
    ({ group, parts } = buildCharacter(def));
    // ROUND 8: per-character procedural height (Sara 0.96, Danish
    // 1.05 taller, Ayesha 0.93 — Arslan 1.0).
    group.scale.setScalar(def.scale || 1);
  }
  scene.add(group);

  // ROUND 8 — HAND ANCHOR (for another worker's handheld.js): a
  // THREE.Object3D parented to the right hand, so a weapon mesh can
  // be attached in the hand. Skinned: the RightHand bone when the
  // skeleton has one (Mixamo does), else the right forearm bone at
  // the wrist. Procedural: the right elbow pivot (forearm), at the
  // hand position. Exposed as player.getHandAnchor() + player.handAnchor.
  const handAnchor = new THREE.Object3D();
  handAnchor.name = 'handAnchor';
  if (skinned) {
    const hasHandBone = !!(skinned.bones && skinned.bones.RightHand);
    const handBone = hasHandBone ? skinned.bones.RightHand : skinned.rig.RightForeArm;
    if (handBone) {
      handBone.add(handAnchor);
      handAnchor.position.set(0, hasHandBone ? 0 : -0.38, 0);
    }
  } else if (parts.arms && parts.arms.R) {
    parts.arms.R.elbow.add(handAnchor);
    handAnchor.position.set(0, -0.42, 0.03);
  }
  function getHandAnchor() { return handAnchor; }

  const state = {
    action: 'idle',
    actionTime: 0,
    expr: 'neutral', // current face expression (neutral/stern/smile)
    walkPhase: 0,
    vy: 0,
    py: 0, // jump height above ground
    yaw: 0,
    moving: false,
    sprinting: false,
    outfitColor: def.jacket,
    speedS: 0, // ON-FOOT FEEL (owner round 2): starts at rest and ramps
               // up — the old start at WALK_SPEED meant the very first
               // step was already full speed (no acceleration at all).
  };

  function resetPose() {
    const p = parts;
    p.torsoPivot.rotation.set(0, 0, 0);
    p.torsoPivot.position.y = 0.92;
    p.headPivot.rotation.set(0, 0, 0);
    for (const s of ['L', 'R']) {
      p.legs[s].hip.rotation.set(0, 0, 0);
      p.legs[s].knee.rotation.set(0, 0, 0);
      p.arms[s].shoulder.rotation.set(0, 0, 0);
      p.arms[s].elbow.rotation.set(0, 0, 0);
    }
    if (p.ponytail) p.ponytail.rotation.set(0, 0, 0);
  }

  function playAction(action) {
    if (!ACTIONS[action]) return false;
    // One-shot actions interrupt; persistent poses replace the current one.
    state.action = action;
    state.actionTime = 0;
    if (action === 'jump' && state.py === 0) state.vy = def.jumpVel || 7.5; // Test 1 hop (Danish jumps higher: 9.0)
    if (parts.phone) parts.phone.visible = action === 'phone';
    return true;
  }

  function setPosition(x, z) {
    group.position.x = x;
    group.position.z = z;
  }

  function getPosition() {
    return { x: group.position.x, y: group.position.y, z: group.position.z };
  }

  // Change clothes: swap the jacket colour (shop "New Outfit", 300 coins).
  // ROUND 3 (clothes buying, owner #12): the outfit must VISIBLY change
  // the character, not just a variable. The jacket material is shared by
  // the torso + both arms (13 meshes), so the whole jacket changes; the
  // trim (collar, zipper, pockets, pads, cuffs) follows as a darker shade
  // of the same colour, so the bought outfit reads as one designed outfit
  // instead of a gold jacket with the old trim. The shirt stays the
  // character's own (Sara keeps her pink top). Verified in the harness:
  // jacket 0x0d0d12 -> 0xffd27a on buy, trim follows.
  function setOutfit(color) {
    // ROUND 7 (skinned): tint the CLONED clothing materials (per
    // instance — one outfit never tints every NPC). Arslan's
    // Top/Bottom/Shoes tint visibly (the black t-shirt texture barely
    // shows it; the grey shorts and shoes do). Sara's dress + skin +
    // leggings + hair share ONE texture atlas, so tinting it would
    // tint her skin too — her outfit stays a recorded variable only
    // (known limitation; splitting the atlas is a future step).
    if (skinned) {
      // ROUND 13 (W40): per-rig outfit tint — Remy names work on Arslan/Bilal/Kamran; Adam has ONE outfit material (Ch08_body1) and NO Topmat/Bottommat/Shoesmat (the old code silently no-opped on Danish). Hina/Sara/Ayesha stay variable-only (shared atlas).
      if (name === 'arslan' || name === 'bilal' || name === 'kamran') {
        tintMaterials(skinned.materials, ['Topmat', 'Bottommat', 'Shoesmat'],
          new THREE.Color(color).getHex());
      } else if (name === 'danish' || name === 'usman') {
        tintMaterials(skinned.materials, ['Ch08_body1'],
          new THREE.Color(color).getHex());
      }
      const c = new THREE.Color(color);
      state.outfitColor = c.getHex();
      return state.outfitColor;
    }
    const c = new THREE.Color(color);
    parts.jacketMat.color.copy(c);
    parts.trimMat.color.copy(c).multiplyScalar(0.42);
    state.outfitColor = c.getHex();
    return state.outfitColor;
  }

  function update(dt, input = {}) {
    dt = Math.min(dt || 0, 0.05);
    // ON-FOOT FEEL (owner round 2): the caller builds moveX/moveZ from
    // camera yaw; a diagonal joystick push can exceed length 1, which
    // used to make diagonal movement faster than straight movement.
    // Normalise so speed is the same in every direction.
    let moveX = input.moveX || 0;
    let moveZ = input.moveZ || 0;
    const moveLen = Math.hypot(moveX, moveZ);
    if (moveLen > 1) { moveX /= moveLen; moveZ /= moveLen; }
    const moving = moveLen > 0.01;
    const sprint = Boolean(input.run);
    state.moving = moving;
    state.sprinting = sprint && moving;

    // One-shot actions time out back to idle / walk.
    state.actionTime += dt;
    const defAction = ACTIONS[state.action];
    if (defAction && !defAction.loop && state.actionTime >= defAction.duration) {
      state.action = moving ? (sprint ? 'run' : 'walk') : 'idle';
      state.actionTime = 0;
      if (parts.phone) parts.phone.visible = false;
    }
    // Direct action request via the shared input object.
    if (input.action && input.action !== state.action) playAction(input.action);
    // Movement-driven action when no pose is held.
    const poseHeld = ['crouch', 'cover', 'aim', 'phone', 'swim', 'climb', 'pray', 'sit'].includes(state.action); // ROUND 14 (W14): 'pray' is held like 'swim' — the movement branch must never override it mid-prayer; R15F W19: 'sit' is held the same way (cinema seat)
    if (!poseHeld && ACTIONS[state.action] && ACTIONS[state.action].loop) {
      state.action = moving ? (sprint ? 'run' : 'walk') : 'idle';
    }
    if (input.jump) playAction('jump');

    // ROUND 3 — face expression (procedural only: a skinned rig has a
    // real face, no canvas face plate to swap).
    const wantExpr = (state.action === 'punch' || state.action === 'push' || state.action === 'aim')
      ? 'stern' : ((state.action === 'eat' || state.action === 'change') ? 'smile' : 'neutral');
    if (parts.faceMat && wantExpr !== state.expr) {
      state.expr = wantExpr;
      parts.faceMat.map = parts.faceTextures[wantExpr];
      parts.faceMat.needsUpdate = true;
    }

    // --- Movement (world-space direction, Test 1 convention) ---
    // Responsive but not twitchy: speed eases toward its target with a
    // ~0.2 s time constant (rate 5/s) when starting / changing pace, and
    // eases back toward 0 faster (rate 6/s) when the stick is released,
    // so stopping is a short glide, not a dead halt and not a slide.
    // Turning eases too (rate 12/s ≈ 90° in ~0.35 s) — no snap turns.
    if (moving && state.action !== 'climb') {
      // SMOOTHNESS: ease the actual speed toward the target speed, so
      // starting to run (or slowing to a walk) ramps instead of snapping.
      // ROUND 14 (W12): swimming moves too — at SWIM_SPEED, no sprint.
      const targetSpeed = state.action === 'swim' ? SWIM_SPEED
        : state.action === 'crouch' ? WALK_SPEED * 0.45
        : sprint ? RUN_SPEED * (def.runSpeedMult || 1) : WALK_SPEED; // Danish Sprinter: run +25%
      state.speedS += (targetSpeed - state.speedS) * (1 - Math.exp(-5 * dt));
      const speed = state.speedS;
      group.position.x += moveX * speed * dt;
      group.position.z += moveZ * speed * dt;
      const targetYaw = Math.atan2(moveX, moveZ);
      let dyaw = targetYaw - state.yaw;
      dyaw = ((dyaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      state.yaw += dyaw * Math.min(1, dt * 12);
      group.rotation.y = state.yaw;
    } else if (!moving) {
      // Stick released: bleed speed off so the next start ramps from
      // rest instead of resuming at the old speed.
      state.speedS += (0 - state.speedS) * (1 - Math.exp(-6 * dt));
      if (state.speedS < 0.01) state.speedS = 0;
    }

    // --- Jump physics (Test 1: small hop, lands back on the ground) ---
    if (state.py > 0 || state.vy !== 0) {
      state.vy -= 22 * dt;
      state.py += state.vy * dt;
      if (state.py <= 0) { state.py = 0; state.vy = 0; }
    }
    group.position.y = state.py + (groundHeight ? groundHeight(group.position.x, group.position.z) : 0); // ROUND 12 (W8): ride the terrain height (0 on flat ground)
    // HD: the blob contact shadow stays on the ground while jumping.
    if (parts.blob) parts.blob.position.y = 0.02 - state.py;

    // --- Procedural animation ---
    // ROUND 7: SKIPPED for skinned rigs — the clip player owns the
    // pose (a direct rotation write would destroy the bind pose, and
    // resetPose() zeroes bone rotations). Movement + jump physics
    // above still apply; the clip player is updated from index.html.
    if (skinned) return state.action;
    const t = state.actionTime;
    const p = parts;
    const speedFactor = state.action === 'run' ? 1.6 : 1;
    if (moving && (state.action === 'walk' || state.action === 'run')) {
      state.walkPhase += dt * 10 * speedFactor;
    }
    const s = Math.sin(state.walkPhase);
    const c = Math.cos(state.walkPhase);
    resetPose();

    switch (state.action) {
      case 'walk':
      case 'run': {
        const amp = state.action === 'run' ? 0.75 : 0.55;
        const swing = def.swingAmp || 1; // ROUND 8: per-character arm swing (Danish 1.15, Ayesha 0.9)
        const armAmp = (state.action === 'run' ? 0.85 : 0.45) * swing;
        p.legs.L.hip.rotation.x = s * amp;
        p.legs.R.hip.rotation.x = -s * amp;
        p.legs.L.knee.rotation.x = Math.max(0, -c) * amp * 0.9;
        p.legs.R.knee.rotation.x = Math.max(0, c) * amp * 0.9;
        p.arms.L.shoulder.rotation.x = -s * armAmp;
        p.arms.R.shoulder.rotation.x = s * armAmp;
        p.arms.L.elbow.rotation.x = -0.25;
        p.arms.R.elbow.rotation.x = -0.25;
        p.torsoPivot.rotation.x = state.action === 'run' ? 0.12 : 0.04;
        // ROUND 8: torso counter-rotates against the legs (real walk
        // mechanics — shoulders turn opposite the hips) and the head
        // bobs a touch with the stride.
        p.torsoPivot.rotation.y = -s * (state.action === 'run' ? 0.10 : 0.06);
        p.headPivot.rotation.x = Math.abs(c) * 0.03;
        // HD: torso bob + head look while walking/running.
        p.torsoPivot.position.y = 0.92 + Math.abs(c) * 0.02;
        p.headPivot.rotation.y = Math.sin(state.walkPhase * 0.5) * 0.08;
        // ROUND 3: cheap hair sway (research: hair caps + sway, NO strand
        // sim) — the ponytail swings side to side as well as fore-aft.
        if (p.ponytail) p.ponytail.rotation.z = Math.sin(state.walkPhase * 0.5) * 0.10;
        if (p.ponytail) p.ponytail.rotation.x = s * 0.25;
        break;
      }
      case 'jump': {
        p.legs.L.hip.rotation.x = -0.5;
        p.legs.R.hip.rotation.x = 0.35;
        p.legs.L.knee.rotation.x = 0.7;
        p.legs.R.knee.rotation.x = 0.5;
        p.arms.L.shoulder.rotation.x = -2.4;
        p.arms.R.shoulder.rotation.x = -2.4;
        break;
      }
      case 'climb': {
        // Ladder / ledge: alternating reach-up arms, bent knees, upright body.
        const ph = t * 6;
        p.arms.L.shoulder.rotation.x = -2.4 + Math.sin(ph) * 0.35;
        p.arms.R.shoulder.rotation.x = -2.4 + Math.sin(ph + Math.PI) * 0.35;
        p.arms.L.elbow.rotation.x = -0.4;
        p.arms.R.elbow.rotation.x = -0.4;
        p.legs.L.hip.rotation.x = -0.7 + Math.sin(ph) * 0.3;
        p.legs.R.hip.rotation.x = -0.7 + Math.sin(ph + Math.PI) * 0.3;
        p.legs.L.knee.rotation.x = 0.9;
        p.legs.R.knee.rotation.x = 0.9;
        p.torsoPivot.rotation.x = 0.08;
        break;
      }
      case 'swim': {
        // Beach water: body near-horizontal, paddle arms, flutter kick.
        p.torsoPivot.rotation.x = -1.15;
        p.torsoPivot.position.y = 0.66;
        const ph = t * 5;
        p.arms.L.shoulder.rotation.x = -1.2 + Math.sin(ph) * 0.7;
        p.arms.R.shoulder.rotation.x = -1.2 + Math.sin(ph + Math.PI) * 0.7;
        p.arms.L.elbow.rotation.x = -0.3;
        p.arms.R.elbow.rotation.x = -0.3;
        p.legs.L.hip.rotation.x = Math.sin(ph) * 0.35;
        p.legs.R.hip.rotation.x = Math.sin(ph + Math.PI) * 0.35;
        p.legs.L.knee.rotation.x = 0.3;
        p.legs.R.knee.rotation.x = 0.3;
        p.headPivot.rotation.x = 0.5; // head up out of the water
        if (p.ponytail) p.ponytail.rotation.x = 0.6;
        break;
      }
      case 'pray': {
        // ROUND 14 (W14): prayer — standing with hands folded (qiyam),
        // then a bow (ruku), on the shared cycle. No Mixamo clip exists
        // for this — procedural, like 'swim' / 'crouch'. The skinned
        // twin of this pose is the 'pray' overlay in mixamo.js (same
        // numbers, same cycle).
        // ROUND 15 FOLLOW-UP (W15): the full farz rakat — one 9 s
        // rakat (RAKAT_DURATION): standing 0-2.5 s, bow 2.5-4 s,
        // standing 4-6 s, prostration (sujud) 6-9 s. The bow window is
        // UNCHANGED (torso 0.55 / head 0.25 rad at t=3.2 s — the W6
        // harness asserts it); the sujud is new: the body kneels and
        // bows low, hands reaching forward to the ground, torso lowered
        // (resetPose restores 0.92 every frame, so no leak).
        const r = (((t % RAKAT_DURATION) + RAKAT_DURATION) % RAKAT_DURATION);
        const bowK = rakatBowK(r);
        const sujK = rakatSujudK(r);
        p.arms.L.shoulder.rotation.x = -0.55 - 0.75 * sujK;
        p.arms.R.shoulder.rotation.x = -0.55 - 0.75 * sujK;
        p.arms.L.shoulder.rotation.z = 0.32 * (1 - sujK);
        p.arms.R.shoulder.rotation.z = -0.32 * (1 - sujK);
        p.arms.L.elbow.rotation.x = -0.15 - 0.25 * sujK;
        p.arms.R.elbow.rotation.x = -0.15 - 0.25 * sujK;
        p.torsoPivot.position.y = 0.92 - 0.30 * sujK;
        p.torsoPivot.rotation.x = PRAYER_BOW_RAD * bowK + 0.95 * sujK;
        p.headPivot.rotation.x = 0.25 * bowK + 0.55 * sujK;
        p.legs.L.hip.rotation.x = -1.15 * sujK;
        p.legs.R.hip.rotation.x = -1.15 * sujK;
        p.legs.L.knee.rotation.x = 1.5 * sujK;
        p.legs.R.knee.rotation.x = 1.5 * sujK;
        break;
      }
      case 'crouch': {
        // Stealth: low, knees bent, arms tucked.
        p.torsoPivot.position.y = 0.66;
        p.torsoPivot.rotation.x = 0.35;
        p.legs.L.hip.rotation.x = -1.1;
        p.legs.R.hip.rotation.x = -1.1;
        p.legs.L.knee.rotation.x = 1.5;
        p.legs.R.knee.rotation.x = 1.5;
        p.arms.L.shoulder.rotation.x = -0.5;
        p.arms.R.shoulder.rotation.x = -0.5;
        p.arms.L.elbow.rotation.x = -0.9;
        p.arms.R.elbow.rotation.x = -0.9;
        if (moving) {
          state.walkPhase += dt * 7;
          const cs = Math.sin(state.walkPhase);
          p.legs.L.hip.rotation.x += cs * 0.25;
          p.legs.R.hip.rotation.x -= cs * 0.25;
        }
        break;
      }
      case 'sit': {
        // R15F W19 — cinema seat: thighs forward, shins down, torso
        // lowered onto the seat, arms resting on the thighs. The skinned
        // twin is the 'sit' Mixamo clip (sit.glb); the dispatch routes
        // player.action 'sit' to animPlayer.play('sit') in index.html.
        p.torsoPivot.position.y = 0.55;
        p.torsoPivot.rotation.x = -0.08;
        p.legs.L.hip.rotation.x = -1.5;
        p.legs.R.hip.rotation.x = -1.5;
        p.legs.L.knee.rotation.x = 1.5;
        p.legs.R.knee.rotation.x = 1.5;
        p.arms.L.shoulder.rotation.x = -0.55;
        p.arms.R.shoulder.rotation.x = -0.55;
        p.arms.L.elbow.rotation.x = -0.7;
        p.arms.R.elbow.rotation.x = -0.7;
        break;
      }
      case 'punch': {
        // One straight punch with the right arm (scare / knock out only).
        const k = Math.sin(Math.min(1, t / ACTIONS.punch.duration) * Math.PI);
        p.arms.R.shoulder.rotation.x = -1.5 * k;
        p.arms.R.elbow.rotation.x = -0.1;
        p.arms.L.shoulder.rotation.x = -0.4;
        p.arms.L.elbow.rotation.x = -1.1;
        p.torsoPivot.rotation.y = -0.25 * k;
        break;
      }
      case 'push': {
        // Two-handed shove, then step back.
        const k = Math.sin(Math.min(1, t / ACTIONS.push.duration) * Math.PI);
        p.arms.L.shoulder.rotation.x = -1.3 * k;
        p.arms.R.shoulder.rotation.x = -1.3 * k;
        p.arms.L.elbow.rotation.x = -0.15;
        p.arms.R.elbow.rotation.x = -0.15;
        p.torsoPivot.rotation.x = 0.18 * k;
        break;
      }
      case 'cover': {
        // Take cover: crouched behind cover, head down, arms braced.
        p.torsoPivot.position.y = 0.61;
        p.torsoPivot.rotation.x = 0.45;
        p.headPivot.rotation.x = 0.35;
        p.legs.L.hip.rotation.x = -1.3;
        p.legs.R.hip.rotation.x = -0.9;
        p.legs.L.knee.rotation.x = 1.7;
        p.legs.R.knee.rotation.x = 1.4;
        p.arms.L.shoulder.rotation.x = -0.9;
        p.arms.R.shoulder.rotation.x = -0.9;
        p.arms.L.elbow.rotation.x = -1.2;
        p.arms.R.elbow.rotation.x = -1.2;
        break;
      }
      case 'eat': {
        // Raise food to the mouth twice, chew (head bob).
        const k = Math.sin(Math.min(1, t / ACTIONS.eat.duration) * Math.PI * 2);
        p.arms.R.shoulder.rotation.x = -1.1 - Math.max(0, k) * 0.4;
        p.arms.R.elbow.rotation.x = -1.5;
        p.arms.L.shoulder.rotation.x = -0.2;
        p.headPivot.rotation.x = 0.12 + Math.max(0, -k) * 0.08;
        break;
      }
      case 'change': {
        // Change clothes: arms out, quick spin of the torso.
        const k = Math.min(1, t / ACTIONS.change.duration);
        p.arms.L.shoulder.rotation.z = 1.2;
        p.arms.R.shoulder.rotation.z = -1.2;
        p.torsoPivot.rotation.y = k * Math.PI * 2;
        break;
      }
      case 'phone': {
        // Hold phone up in the right hand, glance at it.
        p.arms.R.shoulder.rotation.x = -0.9;
        p.arms.R.elbow.rotation.x = -1.6;
        p.headPivot.rotation.x = 0.25;
        p.arms.L.shoulder.rotation.x = -0.15;
        break;
      }
      case 'aim': {
        // Aim pose (weapon held with both hands — scare only, no firing here).
        p.arms.R.shoulder.rotation.x = -1.5;
        p.arms.R.elbow.rotation.x = -0.15;
        p.arms.L.shoulder.rotation.x = -1.4;
        p.arms.L.elbow.rotation.x = -0.7;
        p.torsoPivot.rotation.y = -0.15;
        p.headPivot.rotation.y = 0.1;
        break;
      }
      default: { // idle — gentle breathing + slight arm sway
        const b = Math.sin(t * 2) * 0.02;
        p.torsoPivot.rotation.x = b;
        p.torsoPivot.position.y = 0.92 + Math.sin(t * 2) * 0.008; // ROUND 8: breathing bob
        // ROUND 3: a slow glance around while idle, so the face is alive
        // at rest and the eyes (painted looking at the viewer) meet the
        // camera as the head turns. No new geometry — headPivot only.
        p.headPivot.rotation.y = Math.sin(t * 0.5) * 0.14;
        if (p.ponytail) p.ponytail.rotation.x = Math.sin(t * 1.2) * 0.05;
        p.arms.L.shoulder.rotation.x = b * 2;
        p.arms.R.shoulder.rotation.x = -b * 2;
        p.arms.L.elbow.rotation.x = -0.15;
        p.arms.R.elbow.rotation.x = -0.15;
        break;
      }
    }
    return state.action;
  }

  // Mixamo rig map (modules/mixamo.js): the named pivots above, exposed
  // so a clip player can retarget onto this player. Additive only —
  // every existing field below is unchanged.
  // ROUND 7: a skinned player already carries its rig (bones by Mixamo
  // name, from cloneCharacter); the procedural rig is built from the
  // pivots. Both expose the same keys, so the caller treats them alike.
  const rig = skinned ? skinned.rig : {
    root: group,
    Spine: parts.torsoPivot,
    Head: parts.headPivot,
    LeftUpLeg: parts.legs.L.hip,
    LeftLeg: parts.legs.L.knee,
    RightUpLeg: parts.legs.R.hip,
    RightLeg: parts.legs.R.knee,
    LeftArm: parts.arms.L.shoulder,
    LeftForeArm: parts.arms.L.elbow,
    RightArm: parts.arms.R.shoulder,
    RightForeArm: parts.arms.R.elbow,
  };

  return {
    group,
    name,
    update,
    setPosition,
    getPosition,
    playAction,
    setOutfit,
    rig,
    ability: getAbility(name),
    // ROUND 8 — hand anchor for handheld.js (another worker): a
    // THREE.Object3D parented to the right hand; attach a weapon mesh
    // to it (player.getHandAnchor().add(mesh)).
    getHandAnchor,
    handAnchor,
    // ROUND 7: skinned flag + the measured Hips / rest pose the
    // SkinnedClipPlayer needs (index.html builds it from these).
    skinned: !!skinned,
    modelHips: skinned ? skinned.modelHips : null,
    restPose: skinned ? skinned.restPose : null,
    // Introspection helpers (handy for the checker / HUD).
    get action() { return state.action; },
    get triangleCount() { return countTriangles(group); },
    get outfitColor() { return state.outfitColor; },
  };
}

// ---------------------------------------------------------------------------
// Character select screen (first time only — caller shows it when no saved
// choice exists). DOM overlay in the Test 1 premium style: dark panels,
// gold accents, neon pink / cyan. No images needed — each card shows the
// character's colours, hair, ability and unlock.
// ---------------------------------------------------------------------------
export function createCharacterSelect(container, onSelect, onBack) {
  const host = container || document.body;
  const overlay = document.createElement('div');
  overlay.id = 'gcc-character-select';
  // ROUND 12 (W5 — owner order, 2 Dec 2026): SMALL cards — all FOUR
  // characters visible at once in LANDSCAPE on one screen. Short title
  // only ("Characters"), name below the portrait, NO descriptions, and
  // each ability as ONE small line. The abilities themselves are
  // unchanged (Danish sprinter x1.25 run, Ayesha haggler -20% shop
  // prices) — only the card text shrank. Portraits stay the real GLB
  // headshots (portraitDataURL). Selection is unchanged: the SELECT
  // button (or the close-up's SELECT) picks, then PLAY proceeds.
  // The overlay still scrolls (overflow-y:auto, margin:auto wrapper)
  // as a fallback for very short screens (29 Nov landscape fix).
  // ROUND 12 ability one-liners (the full ability text still lives in
  // CHARACTER_DEFS.ability and the mechanics are untouched).
  const ABILITY_LINE = {
    'driving-focus': '⭐ Driving Focus — time slows while driving',
    'police-fade': '⭐ Police stars fade faster',
    sprinter: '⭐ Sprinter — runs 25% faster',
    haggler: '⭐ Haggler — shops 20% cheaper',
    lucky: '⭐ Lucky — earns 15% more coins', // ROUND 13 (W40)
    medic: '⭐ Medic — food heals 50% more', // ROUND 13 (W40)
    dealer: '⭐ Dealer — vehicles 15% cheaper', // ROUND 13 (W40)
    ghost: '⭐ Ghost — stars fade in 3 seconds', // ROUND 13 (W40)
  };
  // ROUND 12 (W13b — S6b): append the unlock note from the already-defined
  // ability data (unlockAfterMission / isAbilityUnlocked) — only while the
  // ability is still locked; nothing extra once it is unlocked. The
  // finished-mission count comes from the game save (same key as
  // missions.js SAVE_KEY); a missing/unreadable save reads as 0 done,
  // which is correct for the first-time select screen.
  function abilityLineFor(def) {
    const base = ABILITY_LINE[def.ability.id] || ('⭐ ' + def.ability.name);
    let done = 0;
    try {
      const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem('gcc_save_v1') : null;
      const saved = raw ? JSON.parse(raw) : null;
      done = Array.isArray(saved && saved.missionsDone) ? saved.missionsDone.length : 0;
    } catch (e) { /* private mode / no save — treat as 0 done */ }
    // ROUND 15 (W1 — owner playtest 3 Dec: he read "Unlocks after
    // Mission 2" as the CHARACTER being locked and Play looked dead).
    // The character is ready NOW — only the special power unlocks
    // later. The wording says so in English AND Urdu on every card
    // (and in the close-up, which reuses this line); ability name and
    // unlock mission number are kept. NBSP kept (R14 W11).
    if (isAbilityUnlocked(def.name, done)) return base + ' • Ready now — تیار ہے';
    return base + ' • Special power unlocks after Mission ' + def.ability.unlockAfterMission + ' • Character ready now — کردار تیار ہے';
  }
  overlay.setAttribute('style', [
    'position:fixed', 'inset:0', 'z-index:200', 'display:none',
    'overflow-y:auto', 'overscroll-behavior:contain',
    'touch-action:pan-y', '-webkit-overflow-scrolling:touch',
    'background:rgba(4,5,12,.96)', 'font-family:Arial,Helvetica,sans-serif',
    'color:#fff', 'text-align:center', 'box-sizing:border-box',
  ].join(';'));

  const cardStyle = [
    // ROUND 12 (W5, follow-up 2): min-content was ~110 px/card (SELECT
    // button + card padding), so 4 x 110 + gaps = ~462 > the 460 px row
    // at 480 px wide and the 4th card wrapped by ~2 px. Shrink the
    // horizontal paddings (card + SELECT button) AND border-box the card
    // so padding/border count inside the flex size: min-content ~95 px,
    // 4 x 95 + gaps = ~402 < 460, all four fit on one row at 480x270.
    'flex:1 1 0', 'min-width:80px', 'max-width:180px', 'box-sizing:border-box', // ROUND 13 (W40): 8 cards fit one row
    'padding:clamp(5px,1.2vh,10px) clamp(4px,1vw,10px)',
    'background:rgba(8,8,16,.85)', 'border:2px solid rgba(255,210,122,.55)',
    'border-radius:14px', 'box-shadow:0 6px 24px rgba(0,0,0,.6)',
  ].join(';');
  const btnStyle = [
    'margin-top:clamp(4px,1.4vh,8px)',
    'padding:clamp(6px,1.8vh,9px) clamp(8px,2vw,18px)',
    'font-size:clamp(12px,3vh,14px)', 'font-weight:bold',
    'letter-spacing:1px', 'color:#201400', 'background:#ffd27a', 'border:none',
    'border-radius:10px', 'cursor:pointer', 'touch-action:manipulation',
  ].join(';');

  function cardHTML(def, accent) {
    const abilityLine = abilityLineFor(def);
    return `
      <div data-char-card="${def.name}" style="${cardStyle};border-top:4px solid ${accent}">
        <img src="${portraitDataURL(def)}" alt="${def.displayName}" style="width:clamp(56px,20vh,84px);height:clamp(70px,24vh,105px) // ROUND 13 (W40): 8 cards;border-radius:10px;border:2px solid ${accent}">
        <div style="font-size:clamp(13px,3.6vh,17px);font-weight:bold;margin-top:clamp(2px,0.8vh,5px)">${def.displayName}</div>
        <div style="font-size:clamp(10px,2.6vh,12px);color:#ffd27a;margin-top:2px;line-height:1.3">${abilityLine}</div>
        <button data-char="${def.name}" style="${btnStyle}">SELECT</button>
      </div>`;
  }

  overlay.innerHTML = `
    <button data-char-x style="position:absolute;top:10px;right:10px;min-width:44px;min-height:44px;border-radius:50%;border:1px solid rgba(255,210,122,.7);background:rgba(8,8,16,.85);color:#ffd27a;font-size:20px;font-weight:bold;cursor:pointer" aria-label="Close">✕</button>
    <div style="margin:auto;width:100%;max-width:860px;padding:6px 10px;box-sizing:border-box">
      <div style="font-size:clamp(16px,4.5vh,24px);font-weight:bold;letter-spacing:2px;color:#ffd27a;line-height:1.15">Characters &nbsp;•&nbsp; کریکٹر</div>
      <div style="font-size:clamp(11px,3vh,14px);color:#cdd6e4;margin-top:4px">Pick your hero — every character is ready to play NOW. Only the ⭐ special power unlocks later.</div>
      <div style="font-size:clamp(11px,3vh,14px);color:#9fb3c8;margin-top:2px">اپنا ہیرو چنیں — ہر کردار ابھی کھیلنے کے لیے تیار ہے۔ صرف ⭐ خاص طاقت بعد میں ملے گی۔</div>
      <div style="margin-top:clamp(4px,1.4vh,8px)"><button data-char-back style="${btnStyle};background:#2a2a33;color:#fff">← BACK</button></div>
      <div style="display:flex;gap:clamp(6px,1.5vw,12px);justify-content:center;flex-wrap:wrap;margin-top:clamp(5px,1.4vh,10px)">
        ${cardHTML(CHARACTER_DEFS.arslan, '#00e5ff')}
        ${cardHTML(CHARACTER_DEFS.sara, '#ff2d95')}
        ${cardHTML(CHARACTER_DEFS.danish, '#2ecc71')}
        ${cardHTML(CHARACTER_DEFS.ayesha, '#b06bff')}
        ${cardHTML(CHARACTER_DEFS.bilal, '#ffd27a')}
        ${cardHTML(CHARACTER_DEFS.kamran, '#ff7a2a')}
        ${cardHTML(CHARACTER_DEFS.usman, '#e74c3c')}
        ${cardHTML(CHARACTER_DEFS.hina, '#00b8a9')}
      </div>
    </div>`;

  overlay.querySelectorAll('button[data-char]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      pick(btn.getAttribute('data-char'));
    });
  });
  // ROUND 12 (W13b — S6a): BACK calls the optional onBack callback
  // (index.html passes () => showMenu() for the boot flow); with no
  // callback it just closes the select screen.
  overlay.querySelectorAll('button[data-char-back]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (typeof onBack === 'function') onBack();
      else hide();
    });
  });
  overlay.querySelectorAll('button[data-char-x]').forEach((btn) => {
    btn.addEventListener('click', () => { if (typeof onBack === 'function') onBack(); });
  });
  // ROUND 9 (Worker Q — close-up): tapping a card (anywhere except its
  // SELECT button) opens a full close-up of that character's face — the
  // portrait is shown ~3x larger than on the card, so the player sees
  // the face clearly before picking. The preview has its own SELECT +
  // BACK buttons; BACK returns to the four cards.
  const preview = document.createElement('div');
  preview.id = 'gcc-char-closeup';
  preview.setAttribute('style', [
    'position:fixed', 'inset:0', 'z-index:210', 'display:none',
    'overflow-y:auto', 'overscroll-behavior:contain',
    'touch-action:pan-y', '-webkit-overflow-scrolling:touch',
    'background:rgba(4,5,12,.97)', 'font-family:Arial,Helvetica,sans-serif',
    'color:#fff', 'text-align:center', 'box-sizing:border-box',
  ].join(';'));
  overlay.appendChild(preview);
  function openPreview(name) {
    const def = CHARACTER_DEFS[name] || CHARACTER_DEFS.arslan;
    const accent = { arslan: '#00e5ff', sara: '#ff2d95', danish: '#2ecc71', ayesha: '#b06bff', bilal: '#ffd27a', kamran: '#ff7a2a', usman: '#e74c3c', hina: '#00b8a9' }[def.name] || '#ffd27a'; // ROUND 13 (W40)
    // ROUND 12 (W5): same small style as the cards — name + ONE ability
    // line only, no tagline/description.
    const abilityLine = abilityLineFor(def);
    preview.innerHTML = `
      <div style="margin:auto;width:100%;max-width:480px;padding:16px 12px;box-sizing:border-box">
        <img src="${portraitDataURL(def)}" alt="${def.displayName}" style="width:min(78vw,320px);height:auto;border-radius:16px;border:3px solid ${accent}">
        <div style="font-size:26px;font-weight:bold;margin-top:12px">${def.displayName}</div>
        <div style="margin-top:8px;font-size:14px;color:#ffd27a;line-height:1.35">${abilityLine}</div>
        <div style="margin-top:16px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
          <button data-char="${def.name}" style="${btnStyle}">SELECT</button>
          <button data-closeup-back style="${btnStyle};background:#2a2a33;color:#fff">← BACK</button>
          <button data-closeup-x style="position:absolute;top:10px;right:10px;min-width:44px;min-height:44px;border-radius:50%;border:1px solid rgba(255,210,122,.7);background:rgba(8,8,16,.85);color:#ffd27a;font-size:20px;font-weight:bold;cursor:pointer" aria-label="Close">✕</button>
        </div>
      </div>`;
    preview.querySelector('button[data-char]').addEventListener('click', (ev) => {
      ev.stopPropagation();
      pick(def.name);
    });
    preview.querySelector('[data-closeup-back]').addEventListener('click', () => {
      preview.style.display = 'none';
    });
    const _cx = preview.querySelector('[data-closeup-x]');
    if (_cx) _cx.addEventListener('click', () => { preview.style.display = 'none'; });
    preview.style.display = 'flex';
  }
  overlay.querySelectorAll('[data-char-card]').forEach((card) => {
    card.addEventListener('click', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('button')) return;
      openPreview(card.getAttribute('data-char-card'));
    });
  });
  host.appendChild(overlay);

  function pick(choice) {
    try { localStorage.setItem(STORAGE_KEY, choice); } catch (e) { /* private mode */ }
    hide();
    if (typeof onSelect === 'function') onSelect(choice);
  }
  function show() { preview.style.display = 'none'; overlay.style.display = 'flex'; }
  function hide() { preview.style.display = 'none'; overlay.style.display = 'none'; }

  return { show, hide };
}

// ROUND 8 — coordinator entry point: the same select screen, called
// from the start flow (index.html) as
//   const sel = showCharacterSelect(screensEl, (name) => { ... });
//   sel.show();
// onPick receives one of 'arslan' | 'sara' | 'danish' | 'ayesha'.
// The choice is saved to localStorage key 'gcc_character' by the
// card button handler (same as before).
export function showCharacterSelect(container, onPick, onBack) {
  return createCharacterSelect(container, onPick, onBack);
}
