// ============================================================================
// Grand City Chase — TRAIN + ELEVATED METRO (Round 13, Worker W17)
// ----------------------------------------------------------------------------
// createRailSystem(ctx) — a moving train on its own elevated rail line +
// an ELEVATED metro on a second elevated line, both rideable.
//
// LAYOUT (surveyed against city-roads.js / city-newdistricts.js):
//   TRAIN (NS): x = -410, z -380..+380, deck y 6.4, rail head 6.7, platform 7.0.
//     West-edge corridor: west of Industrial (-360) + University (-340),
//     east of the boundary ring (430). Crosses the EW avenue (z=0), the old
//     ring road (z=-100) and the ±300 ring roads OVERHEAD on the viaduct —
//     it never runs at grade, so it can never block road traffic.
//   METRO (EW): z = -410, x -380..+380, deck y 9.9, rail head 10.2,
//     platform 10.5. North-edge corridor: north of University (-340) +
//     Airport (-250). Crosses the NS avenue (x=0) + ring (x=±300) overhead.
//     The two lines never meet (corner (-410,-410) is outside both runs).
//   METRO IS ELEVATED, not underground: a tunnel needs its own lit world,
//     camera clipping through the ground and a second terrain — too heavy
//     for a phone browser. Elevated reuses the proven viaduct pattern and
//     is visible from the street (GTA-style elevated rail).
// STATIONS: 3 per line (see STATIONS below), 48 m platforms, shelter,
//   benches, lamps, bilingual signs, stairs down to street level.
// TRAINS: 3 cars each (loco + 2 carriages, ~39 m), merged vertex-colour
//   body (curved roof, sloped nose, dark window band + mullions, livery
//   stripe, pantograph / roof AC, bogie frames), 4 spinning axle meshes
//   per car on Medium+ (setWheelDetail(false) shows a baked merged mesh
//   instead — wheels visible, not spinning; nothing is ever removed),
//   2 sliding door panels per car per side, headlight / taillight bars.
// SCHEDULE: shuttle out-and-back (same pattern as the tram in
//   city-traffic.js) — cruise, decelerate into stations, dwell with the
//   doors open, 3 s turnaround at the ends.
// BOARD / RIDE / EXIT: boardPrompt(px,py,pz) when a train is dwelling at
//   a station and the player stands on the platform by a door; board()
//   hides the player and rides them inside the middle car; exitPrompt() /
//   exitRide() put the player back on the platform at a station. Exit is
//   BLOCKED while the train is moving (same rule as the helicopter in
//   vehicles.js — no mid-air / mid-ride exit). stationAccessY(x,z) gives
//   the player-Y for platforms/stairs (index.html patch).
// COLLIDERS returned: viaduct pillars + stair-base totems ONLY. Platform
//   and deck AABBs are deliberately NOT colliders — a 2D AABB would block
//   walking on the ground underneath the elevated line.
// No Sketchfab / W0 GLB: W0's manifest (r13-w0-notes.md) lists no train
//   or metro model, so everything here is procedural. No real brands.
// ctx needs only THREE + group (same frozen-minimum pattern as
//   city-traffic.js); signs are painted on canvas here, no ctx.addSign.
// ============================================================================

export const TRAIN_LINE = {
  id: 'train', axis: 'z', fixed: -410, from: -380, to: 380,
  deckY: 6.4, railY: 6.7, platformY: 7.0, cruise: 14, dwell: 5,
};
export const METRO_LINE = {
  id: 'metro', axis: 'x', fixed: -410, from: -380, to: 380,
  deckY: 9.9, railY: 10.2, platformY: 10.5, cruise: 16, dwell: 4,
};

// Road bands the viaduct crosses overhead — pillars must never land in one.
// (NS avenue |x|<8, EW avenue |z|<8, old ring z=-100, ring roads ±300.)
export const ROAD_BANDS = [
  { axis: 'x', at: 0, half: 9 }, { axis: 'z', at: 0, half: 9 },
  { axis: 'z', at: -100, half: 9 }, { axis: 'z', at: -300, half: 10 },
  { axis: 'z', at: 300, half: 10 }, { axis: 'x', at: -300, half: 10 },
  { axis: 'x', at: 300, half: 10 },
];

export const STATIONS = [
  { id: 'train-university-west', line: 'train', name: 'University West', nameUr: 'یونیورسٹی ویسٹ', at: -280 },
  { id: 'train-west-central', line: 'train', name: 'West Central', nameUr: 'مغربی وسطی', at: 0 },
  { id: 'train-industrial-west', line: 'train', name: 'Industrial West', nameUr: 'انڈسٹریل ویسٹ', at: 280 },
  { id: 'metro-university-north', line: 'metro', name: 'University North', nameUr: 'یونیورسٹی نارتھ', at: -260 },
  { id: 'metro-downtown-north', line: 'metro', name: 'Downtown North', nameUr: 'ڈاؤن ٹاؤن نارتھ', at: 0 },
  { id: 'metro-airport-north', line: 'metro', name: 'Airport North', nameUr: 'ایئرپورٹ نارتھ', at: 260 },
];

const LINE_OF = { train: TRAIN_LINE, metro: METRO_LINE };
const CAR_LEN = 12, CAR_GAP = 1, CAR_W = 2.9, CAR_H = 3.2, CAR_CENTRES = [-13, 0, 13];
const WHEEL_R = 0.45;
const PLATFORM_LEN = 48, PLATFORM_W = 3.4;

// Station centre (x,z) + platform centre (x,z) + stair-base (x,z).
export function stationPositions(st) {
  const line = LINE_OF[st.line];
  if (st.line === 'train') {
    return {
      centre: { x: line.fixed, z: st.at },
      platform: { x: line.fixed + 3.4, z: st.at, y: line.platformY },
      stairBase: { x: line.fixed + 3.4, z: st.at + PLATFORM_LEN / 2 + 14 },
    };
  }
  return {
    centre: { x: st.at, z: line.fixed },
    platform: { x: st.at, z: line.fixed + 3.4, y: line.platformY },
    stairBase: { x: st.at + PLATFORM_LEN / 2 + 14, z: line.fixed + 3.4 },
  };
}

export function getStations() { return STATIONS.map((s) => ({ ...s })); }
export function getPois() {
  return STATIONS.map((s) => {
    const p = stationPositions(s);
    return { id: s.id, line: s.line, name: s.name, nameUr: s.nameUr, x: p.centre.x, z: p.centre.z };
  });
}

/**
 * Build the rail system.
 * @param {Object} ctx — { THREE, group } (only these two are used)
 * @returns rail system object (see bottom of file for the full contract)
 */
export function createRailSystem(ctx) {
  const { THREE, group } = ctx;
  // REMOVE-FIRST (R34): trains + elevated metro removed entirely — no free real train/metro GLB exists. Stub keeps world.js colliders + index.html rail prompts working (no ride, no stations, no pillars).
  return { group, colliders: [], train: null, metro: null,
    isRiding: () => false, boardPrompt: () => null, exitPrompt: () => false,
    exitRide() {}, stationAccessY: () => 0, isOnPlatform: () => false,
    checkRoadClearance: () => ({ ok: true, bad: [] }) };

  // --- merge helper (same pattern as city-traffic.js) ---------------------
  function mergeGeometries(geoms) {
    let vertCount = 0, indexCount = 0;
    for (const g of geoms) { vertCount += g.attributes.position.count; indexCount += g.index.count; }
    const position = new Float32Array(vertCount * 3);
    const normal = new Float32Array(vertCount * 3);
    const uv = new Float32Array(vertCount * 2);
    const color = new Float32Array(vertCount * 3);
    const index = new Uint32Array(indexCount);
    let vOff = 0, iOff = 0;
    for (const g of geoms) {
      const n = g.attributes.position.count;
      position.set(g.attributes.position.array, vOff * 3);
      normal.set(g.attributes.normal.array, vOff * 3);
      uv.set(g.attributes.uv.array, vOff * 2);
      color.set(g.attributes.color.array, vOff * 3);
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) index[iOff + i] = src[i] + vOff;
      vOff += n; iOff += src.length;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
    merged.setIndex(new THREE.BufferAttribute(index, 1));
    return merged;
  }

  const _col = new THREE.Color();
  const _m4 = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  function xform(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), _q, new THREE.Vector3(sx, sy, sz));
  }
  // One coloured part: geometry -> matrix -> solid vertex colour.
  function part(geo, hex, matrix) {
    const g = geo.clone ? geo.clone() : geo;
    g.applyMatrix4(matrix);
    _col.set(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = _col.r; arr[i * 3 + 1] = _col.g; arr[i * 3 + 2] = _col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);

  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });

  // --- bilingual sign (canvas texture, own builder — no ctx.addSign) -------
  function makeSign(text, subText, w = 4.6, bg = '#0b3d66') {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 192;
    const g = canvas.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 192);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 180);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 52px sans-serif';
    g.fillText(text, 256, subText ? 68 : 96, 480);
    if (subText) { g.font = '52px sans-serif'; g.fillText(subText, 256, 138, 480); }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 192) / 512), mat);
    return mesh;
  }

  // --- viaduct (deck + parapets + rails + sleepers + pillars + masts) -----
  // Pillars skip every road band so no pillar ever stands in a road.
  function pillarPositions(line) {
    const out = [];
    for (let s = line.from + 5; s <= line.to - 5; s += 25) {
      const blocked = ROAD_BANDS.some((b) => {
        if (line.axis === 'z') return b.axis === 'z' && Math.abs(s - b.at) < b.half + 1;
        return b.axis === 'x' && Math.abs(s - b.at) < b.half + 1;
      });
      if (!blocked) out.push(s);
    }
    return out;
  }

  function buildViaduct(line, kind) {
    const parts = [];
    const len = line.to - line.from;
    const mid = (line.from + line.to) / 2;
    // Deck slab + edge parapets (local: length along Z, width along X;
    // the whole viaduct group is rotated for the metro line).
    parts.push(part(box(4.2, 0.5, len), 0x8a8d94, xform(0, line.deckY - 0.25, mid)));
    parts.push(part(box(0.25, 0.9, len), 0x6e7178, xform(-2.0, line.deckY + 0.45, mid)));
    parts.push(part(box(0.25, 0.9, len), 0x6e7178, xform(2.0, line.deckY + 0.45, mid)));
    // Rails (steel) + sleepers every 3 m.
    for (const rx of [-0.75, 0.75]) {
      parts.push(part(box(0.12, 0.14, len), 0xb8bcc4, xform(rx, line.railY - 0.07, mid)));
    }
    for (let s = line.from + 1.5; s < line.to; s += 3) {
      parts.push(part(box(2.2, 0.08, 0.5), 0x4a3f35, xform(0, line.deckY + 0.04, s)));
    }
    // Pillars + crossbeam caps.
    const pillars = pillarPositions(line);
    for (const s of pillars) {
      parts.push(part(box(0.9, line.deckY, 0.9), 0x7d8087, xform(0, line.deckY / 2, s)));
      parts.push(part(box(3.6, 0.5, 1.1), 0x7d8087, xform(0, line.deckY - 0.25, s)));
    }
    // Train: catenary masts + wire. Metro: third-rail cover board.
    if (kind === 'train') {
      for (let s = line.from + 12; s < line.to; s += 24) {
        parts.push(part(box(0.18, 5.2, 0.18), 0x3a4048, xform(1.9, line.deckY + 2.6, s)));
        parts.push(part(box(0.18, 0.18, 2.6), 0x3a4048, xform(0.95, line.deckY + 5.1, s)));
      }
      parts.push(part(box(0.06, 0.06, len), 0x222222, xform(0, line.deckY + 5.0, mid)));
    } else {
      parts.push(part(box(0.5, 0.18, len), 0xd8b400, xform(1.35, line.deckY + 0.25, mid)));
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts), steelMat);
    mesh.name = kind + '-viaduct';
    const g = new THREE.Group();
    g.add(mesh);
    // Local length runs along Z; the metro group is rotated so local Z
    // becomes world X, and parked on its fixed line (z=-410). The train
    // group sits on x=-410 with no rotation.
    if (line.axis === 'x') { g.rotation.y = Math.PI / 2; g.position.set(0, 0, line.fixed); }
    else g.position.set(line.fixed, 0, 0);
    group.add(g);
    return { group: g, pillars, mesh };
  }

  // --- one train/metro car (local: length along Z, front +Z, floor y=0) ----
  // Body: merged vertex-colour mesh. Wheels: 4 axle meshes (2 wheels +
  // axle bar each) that spin. Doors: one merged panel pair per side that
  // slides along Z when open. mergedMesh: body + wheels baked, Low only.
  function buildCar(livery, isLoco) {
    const parts = [];
    const body = livery.body, stripe = livery.stripe, roof = livery.roof, glass = 0x14202e;
    // Main shell + curved roof (flattened cylinder, bottom half inside).
    parts.push(part(box(CAR_W, CAR_H, CAR_LEN), body, xform(0, CAR_H / 2 + 0.3, 0)));
    const roofGeo = cyl(CAR_W / 2, CAR_W / 2, CAR_LEN, 14);
    roofGeo.rotateX(Math.PI / 2); // cylinder axis -> Z
    parts.push(part(roofGeo, roof, xform(0, CAR_H + 0.3, 0, 0, 0, 0, 1, 0.45, 1)));
    // Livery stripe along both sides + skirt.
    for (const sx of [-1, 1]) {
      parts.push(part(box(0.06, 0.5, CAR_LEN - 0.4), stripe, xform(sx * (CAR_W / 2 + 0.01), 1.35, 0)));
      parts.push(part(box(0.06, 0.35, CAR_LEN - 0.4), 0x22242a, xform(sx * (CAR_W / 2 + 0.01), 0.45, 0)));
    }
    // Window band + mullions (dark glass strip with vertical dividers).
    for (const sx of [-1, 1]) {
      parts.push(part(box(0.06, 0.85, CAR_LEN - 1.6), glass, xform(sx * (CAR_W / 2 + 0.02), 2.45, 0)));
      for (let k = -2; k <= 2; k++) {
        parts.push(part(box(0.08, 0.9, 0.14), body, xform(sx * (CAR_W / 2 + 0.03), 2.45, k * 2.2)));
      }
    }
    // Sloped nose (loco front only) + windshield; rear cars get a flat end
    // with a small window. Gangway bellows between cars: dark ring.
    if (isLoco) {
      parts.push(part(box(CAR_W - 0.2, 1.5, 0.5), body, xform(0, 2.6, CAR_LEN / 2 + 0.1, -0.5, 0, 0)));
      parts.push(part(box(CAR_W - 0.7, 0.9, 0.08), glass, xform(0, 2.75, CAR_LEN / 2 + 0.32, -0.5, 0, 0)));
      parts.push(part(box(CAR_W, 0.5, 0.4), 0x22242a, xform(0, 0.55, CAR_LEN / 2 + 0.05)));
      // Pantograph (train) / roof AC boxes + vents.
      parts.push(part(box(1.6, 0.5, 2.2), 0x3a4048, xform(0, CAR_H + 0.75, -2.5)));
      parts.push(part(box(0.08, 1.0, 1.6), 0x222222, xform(-0.5, CAR_H + 1.1, 1.5, 0, 0, 0.5)));
      parts.push(part(box(0.08, 1.0, 1.6), 0x222222, xform(0.5, CAR_H + 1.1, 1.5, 0, 0, -0.5)));
      parts.push(part(box(1.1, 0.08, 1.6), 0x222222, xform(0, CAR_H + 1.6, 1.5)));
    } else {
      parts.push(part(box(CAR_W - 0.3, 0.8, 0.08), glass, xform(0, 2.5, CAR_LEN / 2 + 0.01)));
      parts.push(part(box(1.4, 0.45, 1.8), 0x3a4048, xform(0, CAR_H + 0.7, 0)));
    }
    // Rear end window + bogie frames (static, under the floor).
    parts.push(part(box(CAR_W - 0.3, 0.8, 0.08), glass, xform(0, 2.5, -CAR_LEN / 2 - 0.01)));
    for (const bz of [-4.2, 4.2]) {
      parts.push(part(box(2.2, 0.5, 2.6), 0x2c2f36, xform(0, 0.15, bz)));
    }
    const bodyMesh = new THREE.Mesh(mergeGeometries(parts), bodyMat);
    bodyMesh.name = isLoco ? 'loco-body' : 'car-body';

    // Doors: one merged panel pair per side (window inset in each panel),
    // sliding along local Z when open. Door centres at local z = ±3.
    function doorSide(side) {
      const dp = [];
      for (const dz of [-3, 3]) {
        dp.push(part(box(0.08, 2.4, 1.5), body, xform(side * (CAR_W / 2 + 0.04), 1.55, dz)));
        dp.push(part(box(0.1, 0.8, 1.1), glass, xform(side * (CAR_W / 2 + 0.06), 2.3, dz)));
      }
      const m = new THREE.Mesh(mergeGeometries(dp), bodyMat);
      m.name = 'doors-' + (side < 0 ? 'L' : 'R');
      return m;
    }
    const doorL = doorSide(-1), doorR = doorSide(1);

    // Axles: 2 wheels + bar, spinning about local X. Bogies at z=±4.2,
    // axles at ±1.1 around each bogie centre.
    const axles = [];
    for (const bz of [-4.2, 4.2]) {
      for (const az of [-1.1, 1.1]) {
        const wp = [];
        for (const wx of [-0.85, 0.85]) {
          const wg = cyl(WHEEL_R, WHEEL_R, 0.16, 12);
          wg.rotateZ(Math.PI / 2); // cylinder axis -> X
          wp.push(part(wg, 0x18181c, xform(wx, 0, 0)));
          const hg = cyl(WHEEL_R * 0.45, WHEEL_R * 0.45, 0.18, 8);
          hg.rotateZ(Math.PI / 2);
          wp.push(part(hg, 0x8a8d94, xform(wx, 0, 0)));
        }
        wp.push(part(box(1.7, 0.12, 0.12), 0x3a3d44, xform(0, 0, 0)));
        const am = new THREE.Mesh(mergeGeometries(wp), steelMat);
        am.position.set(0, WHEEL_R, bz + az);
        am.name = 'axle';
        axles.push(am);
      }
    }
    // Low-tier baked mesh: body + wheels in one static mesh.
    const bakedParts = parts.slice();
    for (const bz of [-4.2, 4.2]) {
      for (const az of [-1.1, 1.1]) {
        for (const wx of [-0.85, 0.85]) {
          const wg = cyl(WHEEL_R, WHEEL_R, 0.16, 12);
          wg.rotateZ(Math.PI / 2);
          bakedParts.push(part(wg, 0x18181c, xform(wx, WHEEL_R, bz + az)));
        }
      }
    }
    const mergedMesh = new THREE.Mesh(mergeGeometries(bakedParts), bodyMat);
    mergedMesh.name = 'car-merged-low';
    mergedMesh.visible = false;

    const g = new THREE.Group();
    g.add(bodyMesh); g.add(doorL); g.add(doorR);
    for (const a of axles) g.add(a);
    g.add(mergedMesh);
    return { group: g, bodyMesh, doorL, doorR, axles, mergedMesh };
  }

  // --- a whole 3-car train (local: length along Z, front +Z) ---------------
  function buildTrainSet(livery) {
    const g = new THREE.Group();
    const cars = [];
    for (let i = 0; i < 3; i++) {
      const car = buildCar(livery, i === 2); // last car (front, +Z) is the loco
      car.group.position.set(0, 0, CAR_CENTRES[i]);
      g.add(car.group);
      cars.push(car);
    }
    // Headlight bar (front, loco nose) + taillight bar (rear).
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.1), lightMat);
    head.position.set(0, 0.9, CAR_CENTRES[2] + CAR_LEN / 2 + 0.28);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.1), tailMat);
    tail.position.set(0, 0.9, CAR_CENTRES[0] - CAR_LEN / 2 - 0.06);
    g.add(head); g.add(tail);
    return { group: g, cars, head, tail };
  }

  // --- station: platform + shelter + benches + lamps + stairs + signs -----
  function buildStation(st, line) {
    const p = stationPositions(st);
    const g = new THREE.Group();
    const parts = [];
    const platY = line.platformY;
    if (st.line === 'train') {
      // Platform slab (x -408.6..-405.2), yellow safety edge, shelter.
      parts.push(part(box(PLATFORM_W, 0.5, PLATFORM_LEN), 0x9a9da4, xform(p.platform.x, platY - 0.25, st.at)));
      parts.push(part(box(0.5, 0.06, PLATFORM_LEN), 0xffd400, xform(p.platform.x - 1.45, platY + 0.03, st.at)));
      parts.push(part(box(PLATFORM_W, 0.25, PLATFORM_LEN), 0x5a5e66, xform(p.platform.x, platY - 0.6, st.at)));
      // Shelter: roof + 4 columns + pale back panel, centre of platform.
      parts.push(part(box(3.0, 0.18, 18), 0x1a5cff, xform(p.platform.x + 0.3, platY + 3.1, st.at)));
      for (const [dx, dz] of [[-1.2, -8], [1.2, -8], [-1.2, 8], [1.2, 8]]) {
        parts.push(part(box(0.18, 3.0, 0.18), 0x3a4048, xform(p.platform.x + dx, platY + 1.5, st.at + dz)));
      }
      parts.push(part(box(0.1, 2.2, 18), 0x9fc4e8, xform(p.platform.x + 1.55, platY + 1.6, st.at)));
      // Benches (2) + lamp posts (3, pale-yellow heads).
      for (const dz of [-12, 12]) {
        parts.push(part(box(2.2, 0.12, 0.6), 0x6b4a2f, xform(p.platform.x + 0.6, platY + 0.55, st.at + dz)));
        parts.push(part(box(2.2, 0.5, 0.1), 0x6b4a2f, xform(p.platform.x + 0.6, platY + 0.85, st.at + dz + 0.25)));
        parts.push(part(box(0.12, 0.55, 0.5), 0x3a4048, xform(p.platform.x - 0.3, platY + 0.28, st.at + dz)));
        parts.push(part(box(0.12, 0.55, 0.5), 0x3a4048, xform(p.platform.x + 1.5, platY + 0.28, st.at + dz)));
      }
      for (const dz of [-18, 0, 18]) {
        parts.push(part(box(0.14, 3.4, 0.14), 0x3a4048, xform(p.platform.x + 1.3, platY + 1.7, st.at + dz)));
        parts.push(part(box(0.5, 0.25, 0.5), 0xfff2c0, xform(p.platform.x + 1.3, platY + 3.5, st.at + dz)));
      }
      // Stairs: sloped slab + treads + handrails, south end down to street.
      const z0 = st.at + PLATFORM_LEN / 2, z1 = z0 + 14, run = z1 - z0;
      const slopeLen = Math.hypot(run, platY);
      parts.push(part(box(PLATFORM_W, 0.3, slopeLen), 0x8a8d94,
        xform(p.platform.x, platY / 2 - 0.15, (z0 + z1) / 2, Math.atan2(platY, run), 0, 0)));
      for (let k = 0; k < 12; k++) {
        const f = (k + 0.5) / 12, zz = z0 + f * run, yy = platY * (1 - f);
        parts.push(part(box(PLATFORM_W, 0.12, 0.9), 0x6e7178, xform(p.platform.x, yy, zz)));
      }
      for (const dx of [-1.55, 1.55]) {
        parts.push(part(box(0.08, 0.08, slopeLen), 0x3a4048,
          xform(p.platform.x + dx, platY / 2 + 0.9, (z0 + z1) / 2, Math.atan2(platY, run), 0, 0)));
      }
    } else {
      // Metro: same kit, rotated 90° (platform runs along X, stairs east).
      parts.push(part(box(PLATFORM_LEN, 0.5, PLATFORM_W), 0x9a9da4, xform(st.at, platY - 0.25, p.platform.z)));
      parts.push(part(box(PLATFORM_LEN, 0.06, 0.5), 0xffd400, xform(st.at, platY + 0.03, p.platform.z - 1.45)));
      parts.push(part(box(PLATFORM_LEN, 0.25, PLATFORM_W), 0x5a5e66, xform(st.at, platY - 0.6, p.platform.z)));
      parts.push(part(box(18, 0.18, 3.0), 0x1a7a3a, xform(st.at, platY + 3.1, p.platform.z + 0.3)));
      for (const [dx, dz] of [[-8, -1.2], [-8, 1.2], [8, -1.2], [8, 1.2]]) {
        parts.push(part(box(0.18, 3.0, 0.18), 0x3a4048, xform(st.at + dx, platY + 1.5, p.platform.z + dz)));
      }
      parts.push(part(box(18, 2.2, 0.1), 0x9fc4e8, xform(st.at, platY + 1.6, p.platform.z + 1.55)));
      for (const dx of [-12, 12]) {
        parts.push(part(box(0.6, 0.12, 2.2), 0x6b4a2f, xform(st.at + dx, platY + 0.55, p.platform.z + 0.6)));
        parts.push(part(box(0.1, 0.5, 2.2), 0x6b4a2f, xform(st.at + dx + 0.25, platY + 0.85, p.platform.z + 0.6)));
        parts.push(part(box(0.5, 0.55, 0.12), 0x3a4048, xform(st.at + dx, platY + 0.28, p.platform.z - 0.3)));
        parts.push(part(box(0.5, 0.55, 0.12), 0x3a4048, xform(st.at + dx, platY + 0.28, p.platform.z + 1.5)));
      }
      for (const dx of [-18, 0, 18]) {
        parts.push(part(box(0.14, 3.4, 0.14), 0x3a4048, xform(st.at + dx, platY + 1.7, p.platform.z + 1.3)));
        parts.push(part(box(0.5, 0.25, 0.5), 0xfff2c0, xform(st.at + dx, platY + 3.5, p.platform.z + 1.3)));
      }
      const x0 = st.at + PLATFORM_LEN / 2, x1 = x0 + 14, run = x1 - x0;
      const slopeLen = Math.hypot(run, platY);
      parts.push(part(box(slopeLen, 0.3, PLATFORM_W), 0x8a8d94,
        xform((x0 + x1) / 2, platY / 2 - 0.15, p.platform.z, 0, 0, -Math.atan2(platY, run))));
      for (let k = 0; k < 12; k++) {
        const f = (k + 0.5) / 12, xx = x0 + f * run, yy = platY * (1 - f);
        parts.push(part(box(0.9, 0.12, PLATFORM_W), 0x6e7178, xform(xx, yy, p.platform.z)));
      }
      for (const dz of [-1.55, 1.55]) {
        parts.push(part(box(slopeLen, 0.08, 0.08), 0x3a4048,
          xform((x0 + x1) / 2, platY / 2 + 0.9, p.platform.z + dz, 0, 0, -Math.atan2(platY, run))));
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(parts), bodyMat);
    mesh.name = 'station-' + st.id;
    g.add(mesh);
    // Bilingual signs: one on the shelter (facing the platform), one totem
    // at the stair base on the street so players can find the station.
    const sign = makeSign(st.name, st.nameUr, 4.6, st.line === 'train' ? '#0b3d66' : '#0b5c2e');
    if (st.line === 'train') { sign.position.set(p.platform.x + 0.9, platY + 2.2, st.at); sign.rotation.y = -Math.PI / 2; }
    else { sign.position.set(st.at, platY + 2.2, p.platform.z + 0.9); sign.rotation.y = Math.PI; }
    g.add(sign);
    const totem = makeSign(st.name, st.nameUr, 3.2, st.line === 'train' ? '#0b3d66' : '#0b5c2e');
    totem.position.set(p.stairBase.x, 2.6, p.stairBase.z);
    if (st.line === 'train') totem.rotation.y = Math.PI / 2;
    g.add(totem);
    // Totem posts (in the merged mesh style, separate small mesh).
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.6, metalness: 0.4 }));
    post.position.set(p.stairBase.x, 1.3, p.stairBase.z);
    g.add(post);
    group.add(g);
    return { group: g, mesh, sign, totem };
  }

  // --- build everything ----------------------------------------------------
  const viaTrain = buildViaduct(TRAIN_LINE, 'train');
  const viaMetro = buildViaduct(METRO_LINE, 'metro');
  const trainSet = buildTrainSet({ body: 0x0b5c8a, stripe: 0xffd400, roof: 0xe8e8e8 });
  const metroSet = buildTrainSet({ body: 0xc8ccd2, stripe: 0x1a7a3a, roof: 0x3a4048 });
  trainSet.group.position.set(TRAIN_LINE.fixed, TRAIN_LINE.railY, 0);
  metroSet.group.position.set(0, METRO_LINE.railY, METRO_LINE.fixed);
  metroSet.group.rotation.y = Math.PI / 2; // local Z -> world X (dir +1)
  group.add(trainSet.group);
  group.add(metroSet.group);

  const stationObjs = STATIONS.map((st) => buildStation(st, LINE_OF[st.line]));

  // --- line state machines (shuttle out-and-back, tram pattern) ------------
  function makeLine(line, set) {
    // Waypoints: line ends (turn) + stations (dwell). Train starts at the
    // central station so the first thing a player sees is a stopped train.
    const stops = [line.from, ...STATIONS.filter((s) => s.line === line.id).map((s) => s.at), line.to]
      .sort((a, b) => a - b);
    const stationAt = new Map(STATIONS.filter((s) => s.line === line.id).map((s) => [s.at, s]));
    return {
      line, set, stops, stationAt,
      s: 0, dir: 1, speed: 0, state: 'dwell', dwellT: line.dwell,
      targetIdx: 3, // dwelling at centre (index 2); next stop after it is 280
      atStation: stationAt.get(0) || null,
      doorOpen: 1, // starts dwelling at centre with doors open
      wheelAngle: 0,
    };
  }
  const trainLine = makeLine(TRAIN_LINE, trainSet);
  const metroLine = makeLine(METRO_LINE, metroSet);
  // Metro starts at its centre station too (index of 0 in [-380,-260,0,260,380] is 2).
  metroLine.s = 0; metroLine.atStation = metroLine.stationAt.get(0) || null;

  function lineUpdate(L, dt) {
    const line = L.line;
    if (L.state === 'dwell') {
      L.dwellT -= dt;
      L.speed = 0;
      L.doorOpen = Math.min(1, L.doorOpen + dt * 2);
      if (L.dwellT <= 0) {
        L.state = 'run';
        L.doorOpen = 1; // doors close as it leaves
      }
      return;
    }
    if (L.state === 'turn') {
      L.dwellT -= dt;
      L.speed = 0;
      L.doorOpen = Math.max(0, L.doorOpen - dt * 2);
      if (L.dwellT <= 0) {
        L.dir *= -1;
        L.targetIdx = L.dir > 0 ? L.targetIdx + 1 : L.targetIdx - 1;
        L.state = 'run';
      }
      return;
    }
    // run: decelerate into the target stop, stop exactly on it.
    const target = L.stops[L.targetIdx];
    const dist = Math.abs(target - L.s);
    const decel = 2.5;
    const want = Math.min(line.cruise, Math.sqrt(2 * decel * Math.max(0, dist)));
    L.speed = Math.min(want, L.speed + 3.5 * dt);
    if (L.speed < 0.05 && dist < 0.05) L.speed = 0;
    L.s += L.dir * L.speed * dt;
    // Arrived (clamp + snap so the train parks exactly at the platform).
    if ((L.dir > 0 && L.s >= target) || (L.dir < 0 && L.s <= target)) {
      L.s = target;
      L.speed = 0;
      const st = L.stationAt.get(target);
      if (st) {
        L.state = 'dwell'; L.dwellT = line.dwell; L.atStation = st;
        L.targetIdx = L.dir > 0 ? L.targetIdx + 1 : L.targetIdx - 1;
      } else {
        L.state = 'turn'; L.dwellT = 3; L.atStation = null;
      }
      return;
    }
    L.atStation = null;
    L.doorOpen = Math.max(0, L.doorOpen - dt * 2);
  }

  function linePose(L) {
    const line = L.line;
    if (line.axis === 'z') {
      L.set.group.position.set(line.fixed, line.railY, L.s);
      L.set.group.rotation.y = L.dir > 0 ? 0 : Math.PI;
    } else {
      L.set.group.position.set(L.s, line.railY, line.fixed);
      L.set.group.rotation.y = L.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    // Doors slide along local Z (open = +0.85 m toward the car ends).
    const open = L.doorOpen * 0.85;
    for (const car of L.set.cars) {
      car.doorL.position.z = -open;
      car.doorR.position.z = open;
    }
  }

  // --- riding ---------------------------------------------------------------
  let riding = null; // { lineId, player } | null
  let wheelsSplit = true;

  function doorWorldPoints(L) {
    // World positions of the platform-side door centres while dwelling.
    const line = L.line;
    const pts = [];
    if (!L.atStation) return pts;
    for (const cc of CAR_CENTRES) {
      for (const dz of [-3, 3]) {
        // Local door offset: car centre + dz along the direction of travel
        // (front of train is +Z local; group rotation flips it when dir<0).
        const localAlong = cc + dz;
        const worldAlong = L.dir > 0 ? L.s + localAlong : L.s - localAlong;
        if (line.axis === 'z') pts.push({ x: line.fixed + 1.6, z: worldAlong, y: line.platformY });
        else pts.push({ x: worldAlong, z: line.fixed + 1.6, y: line.platformY });
      }
    }
    return pts;
  }

  function riderWorldPos(L, out) {
    // Standing point inside the middle car (car index 1, local origin).
    const line = L.line;
    const lx = 0, lz = CAR_CENTRES[1];
    let x, z;
    if (line.axis === 'z') {
      x = line.fixed + (L.dir > 0 ? lx : -lx);
      z = L.s + (L.dir > 0 ? lz : -lz);
    } else {
      x = L.s + (L.dir > 0 ? lz : -lz);
      z = line.fixed + (L.dir > 0 ? -lx : lx);
    }
    out.x = x; out.y = line.railY + 0.35; out.z = z;
    return out;
  }

  function promptFor(L, px, py, pz) {
    if (L.state !== 'dwell' || !L.atStation) return null;
    const line = L.line;
    if (Math.abs(py - line.platformY) > 2.0) return null;
    const pts = doorWorldPoints(L);
    for (const pt of pts) {
      const d = Math.hypot(px - pt.x, pz - pt.z);
      if (d <= 4.5) {
        return {
          line: line.id, stationId: L.atStation.id,
          labelEn: (line.id === 'train' ? 'Train — ' : 'Metro — ') + L.atStation.name,
          labelUr: (line.id === 'train' ? 'ٹرین — ' : 'میٹرو — ') + L.atStation.nameUr,
          station: L.atStation,
        };
      }
    }
    return null;
  }

  // --- platform / stair heights (index.html player-Y) -----------------------
  function stationAccessY(x, z) {
    for (const st of STATIONS) {
      const line = LINE_OF[st.line];
      const p = stationPositions(st);
      if (st.line === 'train') {
        if (Math.abs(x - p.platform.x) <= PLATFORM_W / 2 + 0.2
          && Math.abs(z - st.at) <= PLATFORM_LEN / 2) return line.platformY;
        const z0 = st.at + PLATFORM_LEN / 2, z1 = z0 + 14;
        if (Math.abs(x - p.platform.x) <= PLATFORM_W / 2 + 0.2 && z >= z0 && z <= z1) {
          return line.platformY * (1 - (z - z0) / 14);
        }
      } else {
        if (Math.abs(z - p.platform.z) <= PLATFORM_W / 2 + 0.2
          && Math.abs(x - st.at) <= PLATFORM_LEN / 2) return line.platformY;
        const x0 = st.at + PLATFORM_LEN / 2, x1 = x0 + 14;
        if (Math.abs(z - p.platform.z) <= PLATFORM_W / 2 + 0.2 && x >= x0 && x <= x1) {
          return line.platformY * (1 - (x - x0) / 14);
        }
      }
    }
    return 0;
  }
  function isOnPlatform(x, z) {
    for (const st of STATIONS) {
      const p = stationPositions(st);
      if (st.line === 'train') {
        if (Math.abs(x - p.platform.x) <= PLATFORM_W / 2 + 0.2
          && z >= st.at - PLATFORM_LEN / 2 && z <= st.at + PLATFORM_LEN / 2 + 14) return true;
      } else if (Math.abs(z - p.platform.z) <= PLATFORM_W / 2 + 0.2
        && x >= st.at - PLATFORM_LEN / 2 && x <= st.at + PLATFORM_LEN / 2 + 14) return true;
    }
    return false;
  }

  // --- colliders: pillars + stair-base totems only --------------------------
  const colliders = [];
  function pillarCollider(line, s) {
    if (line.axis === 'z') return { minX: line.fixed - 0.45, maxX: line.fixed + 0.45, minZ: s - 0.45, maxZ: s + 0.45 };
    return { minX: s - 0.45, maxX: s + 0.45, minZ: line.fixed - 0.45, maxZ: line.fixed + 0.45 };
  }
  for (const s of viaTrain.pillars) colliders.push(pillarCollider(TRAIN_LINE, s));
  for (const s of viaMetro.pillars) colliders.push(pillarCollider(METRO_LINE, s));
  for (const st of STATIONS) {
    const p = stationPositions(st);
    colliders.push({ minX: p.stairBase.x - 0.2, maxX: p.stairBase.x + 0.2, minZ: p.stairBase.z - 0.2, maxZ: p.stairBase.z + 0.2 });
  }

  // --- counts (rail subtrees only — group is shared with other modules) ------
  const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  function countSubtree(root) {
    let t = 0, m = 0;
    root.traverse((o) => { if (o.isMesh) { t += triOf(o.geometry); m++; } });
    return { tris: Math.round(t), meshes: m };
  }
  const railCounts = {
    train: countSubtree(trainSet.group),
    metro: countSubtree(metroSet.group),
    viaductTrain: countSubtree(viaTrain.group),
    viaductMetro: countSubtree(viaMetro.group),
    stations: stationObjs.reduce((a, s) => {
      const c = countSubtree(s.group);
      a.tris += c.tris; a.meshes += c.meshes; return a;
    }, { tris: 0, meshes: 0 }),
  };
  const totalTris = railCounts.train.tris + railCounts.metro.tris
    + railCounts.viaductTrain.tris + railCounts.viaductMetro.tris + railCounts.stations.tris;
  const totalMeshes = railCounts.train.meshes + railCounts.metro.meshes
    + railCounts.viaductTrain.meshes + railCounts.viaductMetro.meshes + railCounts.stations.meshes;

  // --- wheel detail (quality scaling only — nothing is removed) -------------
  function setWheelDetail(on) {
    wheelsSplit = !!on;
    for (const set of [trainSet, metroSet]) {
      for (const car of set.cars) {
        car.bodyMesh.visible = wheelsSplit;
        car.doorL.visible = wheelsSplit;
        car.doorR.visible = wheelsSplit;
        for (const a of car.axles) a.visible = wheelsSplit;
        car.mergedMesh.visible = !wheelsSplit;
      }
    }
  }

  // --- per-frame update -------------------------------------------------------
  function update(dt, env) {
    const step = Math.min(dt || 0, 0.1);
    lineUpdate(trainLine, step);
    lineUpdate(metroLine, step);
    // Wheel spin: angle += distance / radius (per axle, about local X).
    for (const L of [trainLine, metroLine]) {
      const dAngle = (L.speed * step) / WHEEL_R;
      for (const car of L.set.cars) {
        for (const a of car.axles) a.rotation.x += dAngle;
      }
    }
    linePose(trainLine);
    linePose(metroLine);
    // Rider follows the train.
    if (riding && riding.player && riding.player.position) {
      const L = riding.lineId === 'train' ? trainLine : metroLine;
      riderWorldPos(L, riding.player.position);
    }
  }

  function boardPrompt(px, py, pz) {
    return promptFor(trainLine, px, py, pz) || promptFor(metroLine, px, py, pz);
  }
  function board(player) {
    if (riding || !player || !player.position) return null;
    const bd = boardPrompt(player.position.x, player.position.y, player.position.z);
    if (!bd) return null;
    riding = { lineId: bd.line, player, stationId: bd.stationId };
    player.visible = false;
    const L = bd.line === 'train' ? trainLine : metroLine;
    riderWorldPos(L, player.position);
    return bd;
  }
  function exitPrompt() {
    if (!riding) return null;
    const L = riding.lineId === 'train' ? trainLine : metroLine;
    if (L.state !== 'dwell' || !L.atStation) return null;
    return {
      line: L.line.id, stationId: L.atStation.id,
      labelEn: (L.line.id === 'train' ? 'Train — ' : 'Metro — ') + L.atStation.name,
      labelUr: (L.line.id === 'train' ? 'ٹرین — ' : 'میٹرو — ') + L.atStation.nameUr,
      station: L.atStation,
    };
  }
  function exitRide() {
    if (!riding) return null;
    const ex = exitPrompt();
    if (!ex) return null; // blocked while moving — same rule as the helicopter
    const L = riding.lineId === 'train' ? trainLine : metroLine;
    const line = L.line;
    const player = riding.player;
    riding = null;
    // Step out onto the platform beside the nearest door.
    const pts = doorWorldPoints(L);
    let best = pts[0];
    if (player && player.position) {
      let bd = Infinity;
      for (const pt of pts) {
        const d = Math.hypot(player.position.x - pt.x, player.position.z - pt.z);
        if (d < bd) { bd = d; best = pt; }
      }
    }
    if (player && player.position) {
      const p = stationPositions(L.atStation);
      if (line.axis === 'z') player.position.set(p.platform.x, line.platformY, best ? best.z : L.atStation.at);
      else player.position.set(best ? best.x : L.atStation.at, line.platformY, p.platform.z);
      player.visible = true;
    }
    return ex;
  }
  function isRiding() { return riding !== null; }
  function getRiderPosition(out = { x: 0, y: 0, z: 0 }) {
    if (!riding) return null;
    const L = riding.lineId === 'train' ? trainLine : metroLine;
    return riderWorldPos(L, out);
  }
  function getStatus() {
    const st = (L) => ({
      s: Math.round(L.s * 10) / 10, dir: L.dir, speedKmh: Math.round(L.speed * 3.6),
      state: L.state, atStation: L.atStation ? L.atStation.id : null, doorOpen: Math.round(L.doorOpen * 100) / 100,
    });
    return { train: st(trainLine), metro: st(metroLine), riding: riding ? riding.lineId : null };
  }

  // Initial pose: both trains dwelling at their central stations, doors open.
  linePose(trainLine);
  linePose(metroLine);

  return {
    update, boardPrompt, board, exitPrompt, exitRide, isRiding,
    getRiderPosition, getStatus, stationAccessY, isOnPlatform,
    setWheelDetail, setDetail: setWheelDetail,
    getWheelsSplit: () => wheelsSplit,
    train: trainLine, metro: metroLine,
    stations: STATIONS.map((s) => ({ ...s, ...stationPositions(s) })),
    pois: getPois(),
    colliders,
    counts: {
      ...railCounts,
      totalTris, totalMeshes,
      stationsCount: STATIONS.length,
      trainStations: STATIONS.filter((s) => s.line === 'train').length,
      metroStations: STATIONS.filter((s) => s.line === 'metro').length,
      trainPillars: viaTrain.pillars.length,
      metroPillars: viaMetro.pillars.length,
    },
    // Road-clearance proof for the harness: no pillar inside any road band.
    checkRoadClearance() {
      const bad = [];
      const check = (line, pillars) => {
        for (const s of pillars) {
          for (const b of ROAD_BANDS) {
            const onLine = line.axis === 'z' ? b.axis === 'z' : b.axis === 'x';
            if (onLine && Math.abs(s - b.at) < b.half) bad.push({ line: line.id, s, band: b });
          }
        }
      };
      check(TRAIN_LINE, viaTrain.pillars);
      check(METRO_LINE, viaMetro.pillars);
      return { ok: bad.length === 0, bad };
    },
    group,
  };
}
