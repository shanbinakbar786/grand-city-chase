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
// ============================================================================
import * as THREE from 'three';
import { makeBlobShadow } from './world.js';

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
    hairStyle: 'long black hair in a ponytail',
    triangleEstimate: 1728,
    ability: {
      id: 'police-fade',
      name: 'Police Stars Fade Faster',
      description: 'Wanted stars fade away faster after a chase.',
      unlockAfterMission: 3,
    },
  },
};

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

// Painted human face for the head (512x512 canvas, HD).
// Drawn in 128-space and scaled up: bigger eyes with iris + highlight,
// shaped brows, nose shading with highlight, fuller lips, ears hint, hair
// fringe, soft skin shading — so the face reads clearly at gameplay
// distance, where the old tiny 3D eye boxes vanished.
export function faceTexture(def) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  const female = def.name === 'sara';
  const u = S / 128; // all drawing coordinates are in 128-space, scaled up
  g.scale(u, u);
  g.fillStyle = cssHex(def.skin);
  g.fillRect(0, 0, 128, 128);
  // Soft cheek shading at the edges + warm cheek tint.
  let shade = g.createRadialGradient(64, 64, 28, 64, 64, 92);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.20)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 128, 128);
  // Hair fringe along the top (under the 3D hair cap).
  g.fillStyle = cssHex(def.hair);
  g.fillRect(0, 0, 128, female ? 17 : 13);
  // Hair side strands (frame the face).
  g.fillRect(0, 0, 7, 52);
  g.fillRect(121, 0, 7, 52);
  // Blush (Sara only) + subtle blush for Arslan too, much fainter.
  g.fillStyle = female ? 'rgba(255,120,150,0.45)' : 'rgba(255,120,120,0.12)';
  g.beginPath(); g.ellipse(27, 90, 13, 8, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(101, 90, 13, 8, 0, 0, Math.PI * 2); g.fill();
  // Eyes — white, iris (brown), pupil, glint, upper lid line, lashes (Sara).
  for (const s of [-1, 1]) {
    const ex = 64 + s * 24, ey = 52;
    // Upper lid shadow line above the eye.
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.ellipse(ex, ey - 1, 12, 8, 0, Math.PI, 0); g.stroke();
    // White.
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ex, ey, female ? 11.5 : 9.5, female ? 8.5 : 6.5, 0, 0, Math.PI * 2); g.fill();
    // Iris — brown ring + darker rim.
    g.fillStyle = '#5a3a1a';
    g.beginPath(); g.arc(ex, ey, female ? 5.5 : 4.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a12';
    g.beginPath(); g.arc(ex, ey, female ? 4 : 3.2, 0, Math.PI * 2); g.fill();
    // Pupil + glint.
    g.fillStyle = '#000000';
    g.beginPath(); g.arc(ex, ey, 2.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(ex - 1.8, ey - 1.8, 1.4, 0, Math.PI * 2); g.fill();
    // Brows — thicker, shaped.
    g.strokeStyle = cssHex(def.hair);
    g.lineWidth = female ? 3.5 : 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - 11, ey - 14);
    g.quadraticCurveTo(ex, ey - (female ? 21 : 18), ex + 11, ey - 13);
    g.stroke();
    // Lashes (Sara only).
    if (female) {
      g.strokeStyle = '#1a0d08';
      g.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        g.beginPath();
        g.moveTo(ex + i * 6, ey - 7);
        g.lineTo(ex + i * 7.5, ey - 13);
        g.stroke();
      }
    }
  }
  // Eyelid crease — a soft arc above each eye, so the eye reads as set
  // into the face, not painted flat on it.
  for (const s of [-1, 1]) {
    const ex = 64 + s * 24, ey = 52;
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(ex - 10, ey - 9);
    g.quadraticCurveTo(ex, ey - 13, ex + 10, ey - 9);
    g.stroke();
  }
  // Nose — shadow down the centre + bright highlight + nostril hint.
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(64, 60); g.lineTo(61.5, 76); g.lineTo(66, 79); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.30)';
  g.beginPath(); g.ellipse(64, 69, 2.2, 5.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(60, 79, 2, 1.4, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(68, 79, 2, 1.4, 0, 0, Math.PI * 2); g.fill();
  // Mouth — Arslan: firm straight line with a lower-lip shadow;
  // Sara: fuller pink lips with a centre line + highlight.
  if (female) {
    g.fillStyle = '#e85f8a';
    g.beginPath(); g.ellipse(64, 99, 12, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c23a68';
    g.beginPath(); g.ellipse(64, 99, 10, 2.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(64, 96.5, 5, 1.6, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = '#7a2a20';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(53, 99); g.quadraticCurveTo(64, 102, 75, 99); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(64, 104, 8, 2.4, 0, 0, Math.PI * 2); g.fill();
  }
  // Jaw shading + (Arslan) light stubble on the jaw and upper lip, so
  // the man reads as a grown man, not a smooth doll face. Sara gets a
  // softer jaw shadow and no stubble.
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.beginPath(); g.ellipse(64, 112, 20, 8, 0, 0, Math.PI * 2); g.fill();
  if (!female) {
    g.fillStyle = 'rgba(20,12,8,0.16)';
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 14;
      g.fillRect(64 + Math.cos(a) * r * 1.15, 108 + Math.sin(a) * r * 0.55, 1.6, 1.6);
    }
  }
  // Forehead shading under the fringe + cheekbone highlight.
  g.fillStyle = 'rgba(0,0,0,0.07)';
  g.fillRect(0, 14, 128, 5);
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.beginPath(); g.ellipse(30, 78, 7, 3, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(98, 78, 7, 3, 0.4, 0, Math.PI * 2); g.fill();
  // Chin shading.
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.beginPath(); g.ellipse(64, 120, 14, 5, 0, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Painted portrait for the character-select cards (160x200 canvas).
// Same face as in-game, bigger — so boy vs girl is obvious at a glance.
function portraitDataURL(def) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 200;
  const g = c.getContext('2d');
  const female = def.name === 'sara';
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
  // Hair — Arslan short cap; Sara long down both sides + ponytail.
  g.fillStyle = cssHex(def.hair);
  if (female) {
    g.beginPath(); g.ellipse(80, 62, 44, 26, 0, Math.PI, 0); g.fill();
    g.fillRect(34, 55, 12, 95);
    g.fillRect(114, 55, 12, 95);
    g.beginPath(); g.ellipse(128, 110, 10, 34, 0.15, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath(); g.ellipse(80, 58, 43, 24, 0, Math.PI, 0); g.fill();
    g.fillRect(38, 55, 8, 22);
    g.fillRect(114, 55, 8, 22);
  }
  // Eyes.
  for (const s of [-1, 1]) {
    const ex = 80 + s * 17, ey = 80;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ex, ey, 8, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a12';
    g.beginPath(); g.arc(ex, ey, 3.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#000';
    g.beginPath(); g.arc(ex, ey, 1.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = cssHex(def.hair);
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(ex - 9, ey - 11); g.quadraticCurveTo(ex, ey - 15, ex + 9, ey - 10); g.stroke();
  }
  // Nose + mouth.
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(80, 86); g.lineTo(78, 98); g.lineTo(82, 100); g.stroke();
  if (female) {
    g.fillStyle = '#e85f8a';
    g.beginPath(); g.ellipse(80, 114, 9, 4.5, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = '#7a2a20';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(72, 114); g.quadraticCurveTo(80, 116, 88, 114); g.stroke();
  }
  return c.toDataURL('image/png');
}

// A limb segment hung from a pivot at its top, mesh extending downwards.
function limb(parent, material, w, h, d, px, py, seg = 2) {
  const pivot = new THREE.Group();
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
  // Sara stands slightly narrower than Arslan (female build).
  const hipX = def.name === 'sara' ? 0.13 : 0.15;
  const legs = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -hipX : hipX;
    const thigh = limb(group, pants, 0.22, 0.48, 0.24, sx, 0.92, 2);
    const knee = new THREE.Group();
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
  // Sara has a slimmer torso + narrower shoulders (female build);
  // Arslan is broader (male build).
  const chestW = def.name === 'sara' ? 0.54 : 0.62;
  const shoulderX = def.name === 'sara' ? 0.36 : 0.41;
  const torsoPivot = new THREE.Group();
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
  headPivot.position.y = 0.8;
  torsoPivot.add(headPivot);
  // REAL proportions (owner round 2): a real adult head is ~1/7.5 of
  // body height. Head sphere r 0.12 (0.27 m tall with the 1.12 squash),
  // total height ~2.0 m -> ratio ~7.4. The old r 0.15 head (ratio 1:5.8)
  // is what made the player read as a cartoon/robot.
  // The face plate hugs the sphere on a curved front segment, so the
  // face reads from the front and the head reads round from every side.
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(def), roughness: 0.7 });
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

  // --- Hair: Arslan short black cap + side strands; Sara LONG black
  // (down to shoulders) ---
  // A sphere-segment cap hugs the round head (ends above the brow line so
  // the painted brows stay visible); Sara keeps her ponytail + strands.
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.30), hairM);
  hairCap.scale.y = 1.12;
  hairCap.position.set(0, 0.14, 0);
  headPivot.add(hairCap);
  const hairBack = at(box(0.34, def.name === 'sara' ? 0.58 : 0.32, 0.09, hairM, 1), 0, def.name === 'sara' ? 0.0 : 0.12, -0.16);
  headPivot.add(hairBack);
  // Side strands frame the face (both characters) — hair that reads as
  // hair from the front, not just a cap from above.
  for (const s of [-1, 1]) {
    const strand = at(box(0.05, def.name === 'sara' ? 0.3 : 0.18, 0.07, hairM, 1), s * 0.135, def.name === 'sara' ? 0.02 : 0.08, 0.1);
    headPivot.add(strand);
  }
  let ponytail = null;
  if (def.name === 'sara') {
    // Ponytail: 4 stacked segments hanging down the back, swings with motion
    ponytail = new THREE.Group();
    ponytail.position.set(0, 0.3, -0.19);
    headPivot.add(ponytail);
    let parent = ponytail;
    for (let i = 0; i < 4; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.y = i === 0 ? 0 : -0.14;
      parent.add(segPivot);
      const segMesh = box(0.14 - i * 0.02, 0.16, 0.12 - i * 0.015, hairM, 1);
      segMesh.position.y = -0.07;
      segPivot.add(segMesh);
      parent = segPivot;
    }
    const tie = at(box(0.16, 0.05, 0.05, shirtM, 1), 0, 0.01, 0);
    ponytail.add(tie);
  }

  // --- Arms: shoulder pivot -> upper arm -> elbow pivot -> forearm -> hand
  // Real adult arm: shoulder at ~1.58 m, hand reaches ~0.80 m (upper 0.36
  // + forearm 0.34 + hand). Hands are rounded palms with fingers + a
  // thumb — not stubs, not plain balls.
  const arms = {};
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? -shoulderX : shoulderX;
    const upper = limb(torsoPivot, jacket, 0.18, 0.36, 0.2, sx, 0.66, 2);
    const elbow = new THREE.Group();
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
      jacketMat: jacket, pantsMat: pants,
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
  punch: { duration: 0.45, loop: false },
  push: { duration: 0.5, loop: false },
  cover: { duration: 0, loop: true },
  eat: { duration: 1.2, loop: false },
  change: { duration: 1.0, loop: false },
  phone: { duration: 0, loop: true },
  aim: { duration: 0, loop: true },
};

const WALK_SPEED = 5.5; // Test 1 walk speed
const RUN_SPEED = 9.5; // Test 1 sprint speed

export function createPlayer(scene, options = {}) {
  const name = options.name === 'sara' ? 'sara' : 'arslan';
  const def = CHARACTER_DEFS[name];
  const { group, parts } = buildCharacter(def);
  if (name === 'sara') group.scale.setScalar(0.96); // Sara ~1.91 m vs Arslan ~1.99 m
  scene.add(group);

  const state = {
    action: 'idle',
    actionTime: 0,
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
    if (action === 'jump' && state.py === 0) state.vy = 7.5; // Test 1 hop
    parts.phone.visible = action === 'phone';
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
  function setOutfit(color) {
    const c = new THREE.Color(color);
    parts.jacketMat.color.copy(c);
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
      parts.phone.visible = false;
    }
    // Direct action request via the shared input object.
    if (input.action && input.action !== state.action) playAction(input.action);
    // Movement-driven action when no pose is held.
    const poseHeld = ['crouch', 'cover', 'aim', 'phone', 'swim', 'climb'].includes(state.action);
    if (!poseHeld && ACTIONS[state.action] && ACTIONS[state.action].loop) {
      state.action = moving ? (sprint ? 'run' : 'walk') : 'idle';
    }
    if (input.jump) playAction('jump');

    // --- Movement (world-space direction, Test 1 convention) ---
    // Responsive but not twitchy: speed eases toward its target with a
    // ~0.2 s time constant (rate 5/s) when starting / changing pace, and
    // eases back toward 0 faster (rate 6/s) when the stick is released,
    // so stopping is a short glide, not a dead halt and not a slide.
    // Turning eases too (rate 12/s ≈ 90° in ~0.35 s) — no snap turns.
    if (moving && state.action !== 'climb' && state.action !== 'swim') {
      // SMOOTHNESS: ease the actual speed toward the target speed, so
      // starting to run (or slowing to a walk) ramps instead of snapping.
      const targetSpeed = state.action === 'crouch' ? WALK_SPEED * 0.45
        : sprint ? RUN_SPEED : WALK_SPEED;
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
    group.position.y = state.py;
    // HD: the blob contact shadow stays on the ground while jumping.
    if (parts.blob) parts.blob.position.y = 0.02 - state.py;

    // --- Procedural animation ---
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
        const armAmp = state.action === 'run' ? 0.85 : 0.45;
        p.legs.L.hip.rotation.x = s * amp;
        p.legs.R.hip.rotation.x = -s * amp;
        p.legs.L.knee.rotation.x = Math.max(0, -c) * amp * 0.9;
        p.legs.R.knee.rotation.x = Math.max(0, c) * amp * 0.9;
        p.arms.L.shoulder.rotation.x = -s * armAmp;
        p.arms.R.shoulder.rotation.x = s * armAmp;
        p.arms.L.elbow.rotation.x = -0.25;
        p.arms.R.elbow.rotation.x = -0.25;
        p.torsoPivot.rotation.x = state.action === 'run' ? 0.12 : 0.04;
        // HD: torso bob + head look while walking/running.
        p.torsoPivot.position.y = 0.92 + Math.abs(c) * 0.02;
        p.headPivot.rotation.y = Math.sin(state.walkPhase * 0.5) * 0.08;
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
        p.arms.L.shoulder.rotation.x = b * 2;
        p.arms.R.shoulder.rotation.x = -b * 2;
        p.arms.L.elbow.rotation.x = -0.15;
        p.arms.R.elbow.rotation.x = -0.15;
        break;
      }
    }
    return state.action;
  }

  return {
    group,
    name,
    update,
    setPosition,
    getPosition,
    playAction,
    setOutfit,
    ability: getAbility(name),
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
export function createCharacterSelect(container, onSelect) {
  const host = container || document.body;
  const overlay = document.createElement('div');
  overlay.id = 'gcc-character-select';
  // LANDSCAPE FIX (owner, 29 Nov 2026): the old overlay was a centred flex
  // box with NO overflow — on a landscape phone (only ~360 px tall) the
  // Arslan detail text pushed the SELECT button below the screen and the
  // screen could not scroll at all, so the button was unreachable.
  // Now: (1) the overlay scrolls (overflow-y:auto + touch-action:pan-y),
  // (2) the single inner wrapper uses margin:auto, which centres it when
  // it fits AND lets it scroll from the top when it doesn't (plain
  // align-items:center clips the top when content overflows),
  // (3) every size is a vh-based clamp(), so the whole screen — title,
  // both cards and both SELECT buttons — fits inside one landscape screen
  // with no scrolling needed, in English and in Urdu.
  overlay.setAttribute('style', [
    'position:fixed', 'inset:0', 'z-index:200', 'display:none',
    'overflow-y:auto', 'overscroll-behavior:contain',
    'touch-action:pan-y', '-webkit-overflow-scrolling:touch',
    'background:rgba(4,5,12,.96)', 'font-family:Arial,Helvetica,sans-serif',
    'color:#fff', 'text-align:center', 'box-sizing:border-box',
  ].join(';'));

  const cardStyle = [
    'flex:1', 'min-width:200px', 'max-width:300px',
    'padding:clamp(8px,2vh,16px) clamp(10px,2vw,16px)',
    'background:rgba(8,8,16,.85)', 'border:2px solid rgba(255,210,122,.55)',
    'border-radius:16px', 'box-shadow:0 6px 24px rgba(0,0,0,.6)',
  ].join(';');
  const btnStyle = [
    'margin-top:clamp(6px,1.8vh,14px)',
    'padding:clamp(8px,2.2vh,12px) clamp(18px,4vw,26px)',
    'font-size:clamp(13px,3.4vh,16px)', 'font-weight:bold',
    'letter-spacing:1px', 'color:#201400', 'background:#ffd27a', 'border:none',
    'border-radius:12px', 'cursor:pointer', 'touch-action:manipulation',
  ].join(';');

  function cardHTML(def, accent) {
    const ability = def.ability;
    return `
      <div style="${cardStyle};border-top:5px solid ${accent}">
        <img src="${portraitDataURL(def)}" alt="${def.displayName}" style="width:clamp(64px,17vh,110px);height:clamp(80px,21vh,138px);border-radius:12px;border:2px solid ${accent}">
        <div style="font-size:clamp(15px,4.2vh,22px);font-weight:bold;margin-top:clamp(3px,1vh,8px)">${def.displayName}</div>
        <div style="font-size:clamp(11px,2.9vh,13px);color:#9fb3c8;margin-top:clamp(2px,0.8vh,6px);line-height:1.4">${def.tagline}</div>
        <div style="font-size:clamp(11px,2.9vh,13px);color:#ddd;margin-top:clamp(4px,1.2vh,10px);line-height:1.4">🧥 Black leather jacket<br>💇 ${def.hairStyle}</div>
        <div style="margin-top:clamp(4px,1.2vh,12px);font-size:clamp(12px,3.2vh,14px);color:#ffd27a;font-weight:bold">⭐ ${ability.name}</div>
        <div style="font-size:clamp(11px,2.9vh,13px);color:#ccc;line-height:1.35">${ability.description}</div>
        <div style="font-size:clamp(10px,2.6vh,12px);color:#9fb3c8;margin-top:4px">Unlocks after Mission ${ability.unlockAfterMission}</div>
        <button data-char="${def.name}" style="${btnStyle}">SELECT ${def.displayName.toUpperCase()}</button>
      </div>`;
  }

  overlay.innerHTML = `
    <div style="margin:auto;width:100%;max-width:780px;padding:8px 12px;box-sizing:border-box">
      <div style="font-size:clamp(16px,4.5vh,26px);font-weight:bold;letter-spacing:2px;color:#ffd27a;line-height:1.15">GRAND CITY CHASE</div>
      <div style="font-size:clamp(13px,3.6vh,17px);font-weight:bold;margin-top:clamp(2px,0.8vh,6px)">Choose your character</div>
      <div style="font-size:clamp(11px,3vh,13px);color:#9fb3c8;margin-top:2px">اپنا کردار چنیں &nbsp;•&nbsp; You can change outfits later in the shop.</div>
      <div style="display:flex;gap:clamp(8px,2vw,16px);justify-content:center;flex-wrap:wrap;margin-top:clamp(6px,1.6vh,14px)">
        ${cardHTML(CHARACTER_DEFS.arslan, '#00e5ff')}
        ${cardHTML(CHARACTER_DEFS.sara, '#ff2d95')}
      </div>
    </div>`;

  overlay.querySelectorAll('button[data-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = btn.getAttribute('data-char');
      try { localStorage.setItem(STORAGE_KEY, choice); } catch (e) { /* private mode */ }
      hide();
      if (typeof onSelect === 'function') onSelect(choice);
    });
  });
  host.appendChild(overlay);

  function show() { overlay.style.display = 'flex'; }
  function hide() { overlay.style.display = 'none'; }

  return { show, hide };
}
