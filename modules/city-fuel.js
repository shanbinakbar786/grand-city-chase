/**
 * Grand City Chase — FUEL SYSTEM + PETROL PUMPS (Round 13, Worker W5)
 * ======================================================================
 * Owner order: petrol pumps like in Pakistan / India — GENERIC name only
 * ("Grand Fuel" / "City Petrol"). NEVER a real brand (PSO / Shell /
 * Total etc. — Play Store policy). Fuel must be FAST to use (~3 s).
 *
 * TWO PARTS, one module, no imports from world.js / vehicles.js (no
 * import cycles — only three + canvas textures):
 *
 *   1. FUEL STATE (generic — attaches to ANY vehicle object):
 *      attachFuel(vehicle) — fuel gauge 0..100 on the vehicle object.
 *      fuelTick(vehicle, dt) — drain by speed; full tank lasts ~10 min
 *        of driving at 60 km/h cruise, faster at top speed, zero drain
 *        when stopped. Plane / helicopter tanks last 20 min, boats 15.
 *      fuelTopSpeedMs(vehicle) — Infinity with fuel, 5 km/h crawl at 0.
 *      Only the PLAYER vehicle ever gets a hook call (index.html calls
 *      activeCar.update; AI traffic never calls fuelTick) — AI needs no
 *      fuel. No fuel on foot.
 *      GENERIC CONTRACT (no per-type special cases — owner order 2 Dec):
 *      the API reads ONLY these fields off the vehicle object:
 *        vehicle.group.position  (THREE.Vector3 — zone checks)
 *        vehicle.speedKmh        (number, preferred) or vehicle.speed
 *                                  (m/s, fallback) — drain + stop checks
 *        vehicle.model / vehicle.kind / vehicle.fuelTankMinutes
 *                                  (optional — only to pick the tank size:
 *                                  plane/helicopter 20 min, boat 15 min,
 *                                  EVERYTHING else 10 min)
 *      Any object with those fields works — including the W16 Pakistani
 *      roster (AC bus, non-AC bus, wagon, hi-roof, 70/125/super bikes,
 *      pickup, cargo, dumper, tanker): they attach, drain, crawl and
 *      refuel with ZERO code changes (harness §6 proves it per model).
 *      A builder that wants a different tank size sets
 *      vehicle.fuelTankMinutes (or attachFuel(vehicle, {tankMinutes}))
 *      — still generic, never a per-model branch in this module.
 *      Generic hook for ANY vehicle module (car / bike / bus / rickshaw
 *      / plane / helicopter / boat) — 2 lines in its update():
 *        fuelTick(vehicle, dt);
 *        top = Math.min(top, fuelTopSpeedMs(vehicle));
 *
 *   2. PETROL PUMPS (buildFuelPumps(ctx) — wired by world.js):
 *      2 sites, each a real place: forecourt slab + driveway, canopy on
 *      steel pillars, pump islands with dispensers (hoses + nozzles),
 *      price-board totem, kiosk/shop, pylon sign, bollards, tank caps,
 *      floodlights, painted road markings. Colliders returned for
 *      world.resolveCollision; refuel zones are drive-through (no
 *      collider on the forecourt itself).
 *      Refuel: drive into the zone, stop (<1 m/s), press refuel — 3 s,
 *      fuel % shown live, cost proportional to missing fuel (full tank
 *      0->100 = 20 coins; missions pay 300-5000). Cancel reverts fuel,
 *      no charge. Charge happens at completion via onCharge(cost),
 *      wired by index.html to missionSystem.addCoins(-cost).
 *      Zones trigger ONLY for the player vehicle: the system tracks the
 *      active vehicle (setActiveVehicle on enter/exit); startRefuel
 *      refuses any other vehicle with 'not-player'.
 *
 * Sites (verified clear of roads / buildings / decor / parked cars):
 *   P1 Grand Fuel — downtown, centre (58, 56), plot x 42..76, z 40..72.
 *      Entrance: 37 m driveway from the NS avenue at z 53.5..58.5,
 *      threading the gap between the downtown tower rows (z 48 / 64).
 *   P2 City Petrol — south ring / beach highway, centre (60, 276),
 *      plot x 44..76, z 259..293 (+apron to the ring road at z 295).
 *      Entrance directly off the south ring road heading north.
 */

import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const FUEL_MAX = 100;
export const FUEL_REFUEL_SECONDS = 3;      // ~3 s per owner order (fast)
export const FUEL_FULL_TANK_COST = 20;     // coins for a full tank 0 -> 100
export const FUEL_CRUISE_KMH = 60;         // reference cruise speed
export const FUEL_FULL_TANK_MINUTES = 10;  // full tank at cruise
export const FUEL_EMPTY_CRAWL_KMH = 5;     // walking pace at 0 fuel
export const FUEL_LOW_WARN = 20;           // first low-fuel warning
export const FUEL_CRITICAL_WARN = 10;      // second low-fuel warning
export const FUEL_STOP_SPEED_MS = 1;       // must be slower than this to refuel

const EMPTY_CRAWL_MS = FUEL_EMPTY_CRAWL_KMH / 3.6; // 1.39 m/s

/* ------------------------------------------------------------------ */
/* Fuel state — generic, attaches to ANY vehicle object                */
/* ------------------------------------------------------------------ */

function speedKmhOf(vehicle) {
  if (!vehicle) return 0;
  if (typeof vehicle.speedKmh === 'number' && isFinite(vehicle.speedKmh)) {
    return Math.max(0, vehicle.speedKmh);
  }
  if (typeof vehicle.speed === 'number' && isFinite(vehicle.speed)) {
    return Math.abs(vehicle.speed) * 3.6;
  }
  return 0;
}

function tankMinutesFor(vehicle) {
  if (vehicle && typeof vehicle.fuelTankMinutes === 'number'
    && isFinite(vehicle.fuelTankMinutes) && vehicle.fuelTankMinutes > 0) {
    return vehicle.fuelTankMinutes;
  }
  const m = vehicle ? String(vehicle.model || vehicle.kind || '') : '';
  if (m === 'plane' || m === 'helicopter' || m === 'aircraft') return 20;
  if (m === 'boat') return 15;
  return FUEL_FULL_TANK_MINUTES;
}

/** Attach (or return) the fuel state on any vehicle object. Starts full. */
export function attachFuel(vehicle, opts = {}) {
  if (!vehicle || typeof vehicle !== 'object') return null;
  if (vehicle.fuel && typeof vehicle.fuel.level === 'number') return vehicle.fuel;
  let tankMinutes = tankMinutesFor(vehicle);
  if (typeof opts.tankMinutes === 'number' && isFinite(opts.tankMinutes) && opts.tankMinutes > 0) {
    tankMinutes = opts.tankMinutes;
  }
  vehicle.fuel = {
    level: FUEL_MAX,
    tankMinutes,
    warned20: false,
    warned10: false,
  };
  return vehicle.fuel;
}

/** Current fuel 0..100 (0 when the vehicle has no fuel state). */
export function fuelLevel(vehicle) {
  if (!vehicle || !vehicle.fuel || typeof vehicle.fuel.level !== 'number') return 0;
  return THREE.MathUtils.clamp(vehicle.fuel.level, 0, FUEL_MAX);
}

/**
 * Drain the tank by speed. Call once per frame from the vehicle's own
 * update() — AFTER speed is known (reads last frame's speed, 1-frame
 * lag, irrelevant). Auto-attaches at 100 on first call. No drain when
 * stopped. Returns the new level.
 */
export function fuelTick(vehicle, dt) {
  if (!vehicle || !(dt > 0)) return fuelLevel(vehicle);
  const f = attachFuel(vehicle);
  const kmh = speedKmhOf(vehicle);
  if (kmh <= 0.5) return f.level; // parked / crawling to a stop: no burn
  // Linear in speed: exactly 10 min at 60 km/h cruise, ~5 min at
  // 120 km/h, capped at 2.5x so aircraft tanks don't vanish instantly.
  const rate = (FUEL_MAX / (f.tankMinutes * 60)) * Math.min(kmh / FUEL_CRUISE_KMH, 2.5);
  f.level = Math.max(0, f.level - rate * dt);
  return f.level;
}

/**
 * Top-speed cap in m/s for the vehicle's update(): Infinity while fuel
 * remains, 5 km/h crawl at 0 (the player can still crawl to a pump —
 * never a dead stop in the middle of the road). Safe default Infinity
 * when the vehicle has no fuel state (unpatched flows unchanged).
 */
export function fuelTopSpeedMs(vehicle) {
  if (!vehicle || !vehicle.fuel || typeof vehicle.fuel.level !== 'number') return Infinity;
  return vehicle.fuel.level <= 0 ? EMPTY_CRAWL_MS : Infinity;
}

/* ------------------------------------------------------------------ */
/* Pump sites                                                          */
/* ------------------------------------------------------------------ */

// Generic names only — never a real brand (Play Store policy).
export const PUMP_SITES = [
  {
    id: 'grand-fuel',
    name: 'Grand Fuel',
    nameUr: 'گرینڈ فیول',
    color: 0xff7a00,       // orange fascia / brand
    colorCss: '#ff7a00',
    center: { x: 58, z: 56 },
    rotY: 0,               // entrance faces -X (west, the NS avenue)
    drivewayLen: 36,       // 37 m lane from the avenue (x 42 -> 5)
    drivewayW: 4.6,        // 5.5 m gap between tower rows (z 53.5..59) — 0.2 m clear each side
    district: 'downtown',
  },
  {
    id: 'city-petrol',
    name: 'City Petrol',
    nameUr: 'سٹی پٹرول',
    color: 0x009e60,       // green fascia / brand
    colorCss: '#009e60',
    center: { x: 60, z: 276 },
    rotY: Math.PI / 2,     // entrance faces +Z (south, the ring road)
    drivewayLen: 5,        // short apron onto the ring road
    drivewayW: 6,
    district: 'south-ring',
  },
];

// Forecourt size (local frame: entrance at -X, centre at origin).
const COURT_W = 34; // along local X
const COURT_D = 32; // along local Z

/* ------------------------------------------------------------------ */
/* Canvas sign textures (own painter — no shared sign style needed)    */
/* ------------------------------------------------------------------ */

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Name board: brand background, big white name, sub-line underneath.
// W/H set the canvas aspect — callers match it to their plane's aspect
// so the text never stretches.
function nameBoardTexture(name, sub, bgCss, W = 512, H = 160) {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = bgCss; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff';
  g.font = `bold ${Math.round(H * 0.4)}px Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name.toUpperCase(), W / 2, H * 0.39);
  g.font = `bold ${Math.round(H * 0.19)}px Arial, sans-serif`;
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.fillText(sub, W / 2, H * 0.76);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Price totem: dark board, fuel grades + prices (scenery — rupees per
// litre, as on a Pakistani pump board).
function priceBoardTexture() {
  const c = makeCanvas(256, 384);
  const g = c.getContext('2d');
  g.fillStyle = '#101418'; g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#ffd27a';
  g.font = 'bold 34px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('FUEL PRICE', 128, 44);
  g.fillStyle = '#ffffff';
  g.font = 'bold 30px Arial, sans-serif';
  const rows = [
    ['PETROL', '278.50'],
    ['DIESEL', '284.00'],
    ['CNG', '195.00'],
  ];
  rows.forEach(([label, price], i) => {
    const y = 110 + i * 72;
    g.textAlign = 'left'; g.fillText(label, 22, y);
    g.textAlign = 'right'; g.fillStyle = '#ffd27a'; g.fillText(price, 234, y);
    g.fillStyle = '#ffffff';
    g.fillRect(22, y + 16, 212, 2);
  });
  g.font = '20px Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.textAlign = 'center';
  g.fillText('Rs / LITRE', 128, 348);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ------------------------------------------------------------------ */
/* Fuel system (runtime: zones + refuel sessions + warnings)           */
/* ------------------------------------------------------------------ */

export function createFuelSystem(pumps, opts = {}) {
  const system = {
    pumps,
    activeVehicle: null,   // the PLAYER vehicle only (set on enter/exit)
    onCharge: typeof opts.onCharge === 'function' ? opts.onCharge : null,
    onEvent: typeof opts.onEvent === 'function' ? opts.onEvent : null,
    events: [],            // every event, for the harness / HUD log
    refuel: null,          // { vehicle, pump, cost, startLevel, progress } | null

    emit(type, data = {}) {
      const ev = { type, ...data };
      this.events.push(ev);
      if (this.onEvent) { try { this.onEvent(ev); } catch (e) { /* never break the game */ } }
      return ev;
    },

    setActiveVehicle(vehicle) {
      if (this.refuel && vehicle !== this.refuel.vehicle) this.cancelRefuel('vehicle-changed');
      this.activeVehicle = vehicle || null;
    },

    /** The pump whose zone contains (x, z), or null. */
    pumpAt(x, z) {
      for (const p of this.pumps) {
        const zn = p.zone;
        if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return p;
      }
      return null;
    },

    isInPumpZone(vehicle) {
      if (!vehicle || !vehicle.group || !vehicle.group.position) return false;
      return !!this.pumpAt(vehicle.group.position.x, vehicle.group.position.z);
    },

    /** Cost in coins to fill this vehicle from its current level. */
    refuelCost(vehicle) {
      const missing = FUEL_MAX - fuelLevel(vehicle);
      if (missing <= 0.5) return 0;
      return Math.max(1, Math.round(FUEL_FULL_TANK_COST * (missing / FUEL_MAX)));
    },

    startRefuel(vehicle, coins) {
      if (this.refuel) return { ok: false, error: 'already-refuelling' };
      if (!vehicle || vehicle !== this.activeVehicle) return { ok: false, error: 'not-player' };
      const pump = this.pumpAt(vehicle.group.position.x, vehicle.group.position.z);
      if (!pump) return { ok: false, error: 'not-in-zone' };
      if (speedKmhOf(vehicle) > FUEL_STOP_SPEED_MS * 3.6) return { ok: false, error: 'moving' };
      const level = fuelLevel(vehicle);
      if (level >= FUEL_MAX - 0.5) return { ok: false, error: 'full' };
      const cost = this.refuelCost(vehicle);
      if (typeof coins === 'number' && coins < cost) {
        return { ok: false, error: 'not-enough-coins', cost };
      }
      attachFuel(vehicle);
      this.refuel = { vehicle, pump, cost, startLevel: level, progress: 0, elapsed: 0 };
      this.emit('refuel-started', { pump: pump.id, cost, seconds: FUEL_REFUEL_SECONDS });
      return { ok: true, cost, seconds: FUEL_REFUEL_SECONDS, pump: pump.id };
    },

    cancelRefuel(reason = 'cancelled') {
      if (!this.refuel) return false;
      const { vehicle, startLevel } = this.refuel;
      if (vehicle && vehicle.fuel) vehicle.fuel.level = startLevel; // revert, no charge
      this.refuel = null;
      this.emit('refuel-cancelled', { reason });
      return true;
    },

    isRefuelling() { return !!this.refuel; },

    refuelProgress() { return this.refuel ? this.refuel.progress : 0; },

    /** HUD snapshot for the active vehicle (index.html polls this). */
    hudState(vehicle) {
      const level = fuelLevel(vehicle);
      const inZone = this.isInPumpZone(vehicle);
      const refuelling = this.isRefuelling();
      let canRefuel = false, denyReason = '';
      if (refuelling) { canRefuel = false; denyReason = 'refuelling'; }
      else if (!vehicle || vehicle !== this.activeVehicle) { denyReason = 'not-player'; }
      else if (!inZone) { denyReason = 'not-in-zone'; }
      else if (speedKmhOf(vehicle) > FUEL_STOP_SPEED_MS * 3.6) { denyReason = 'moving'; }
      else if (level >= FUEL_MAX - 0.5) { denyReason = 'full'; }
      else { canRefuel = true; }
      return {
        level,
        inZone,
        refuelling,
        progress: this.refuelProgress(),
        cost: inZone ? this.refuelCost(vehicle) : 0,
        canRefuel,
        denyReason,
        pump: inZone ? this.pumpAt(vehicle.group.position.x, vehicle.group.position.z).id : null,
      };
    },

    /**
     * Advance the refuel session + low-fuel warnings. Called every frame
     * from index.html with the active (player) vehicle; world.js calls
     * it with null (pump-animation tick only — session logic skipped).
     */
    update(dt, activeVehicle) {
      if (!(dt > 0)) return;
      const v = activeVehicle || this.activeVehicle;
      // --- refuel session ---
      if (this.refuel) {
        const r = this.refuel;
        const stillThere = v === r.vehicle
          && this.pumpAt(r.vehicle.group.position.x, r.vehicle.group.position.z) === r.pump
          && speedKmhOf(r.vehicle) <= FUEL_STOP_SPEED_MS * 3.6;
        if (!stillThere) {
          this.cancelRefuel('left-zone');
        } else {
          // Elapsed-time clock (not accumulated progress): summing
          // dt/3 thirty times stalls at 0.9999999999999999 and the
          // session would never complete. 1 ms tolerance = sub-frame.
          r.elapsed += dt;
          r.progress = Math.min(1, r.elapsed / FUEL_REFUEL_SECONDS);
          if (r.vehicle.fuel) {
            r.vehicle.fuel.level = r.startLevel + (FUEL_MAX - r.startLevel) * r.progress;
          }
          if (r.elapsed >= FUEL_REFUEL_SECONDS - 0.001) {
            if (r.vehicle.fuel) {
              r.vehicle.fuel.level = FUEL_MAX;
              r.vehicle.fuel.warned20 = false;
              r.vehicle.fuel.warned10 = false;
            }
            const cost = r.cost;
            this.refuel = null;
            if (this.onCharge) { try { this.onCharge(cost); } catch (e) { /* never break the game */ } }
            this.emit('refuel-complete', { pump: r.pump.id, cost, fuel: FUEL_MAX });
          }
        }
      }
      // --- low-fuel warnings (once per fill) ---
      if (v && v.fuel && !this.refuel) {
        const lvl = v.fuel.level;
        if (lvl <= FUEL_CRITICAL_WARN && !v.fuel.warned10) {
          v.fuel.warned10 = true;
          this.emit('low-fuel', { level: lvl, critical: true });
        } else if (lvl <= FUEL_LOW_WARN && !v.fuel.warned20) {
          v.fuel.warned20 = true;
          this.emit('low-fuel', { level: lvl, critical: false });
        }
        if (lvl > FUEL_LOW_WARN + 5) { v.fuel.warned20 = false; v.fuel.warned10 = false; }
      }
    },
  };
  return system;
}

/* ------------------------------------------------------------------ */
/* 3D build — one site in local coords, rotated into the world         */
/* ------------------------------------------------------------------ */

const triOf = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

export function buildFuelPumps(ctx) {
  const T = ctx.THREE;
  const M = ctx.mats;
  const boxGeo = ctx.boxGeo || M.boxGeo;
  const group = ctx.group;

  const counts = {
    pumps: 0, canopyPillars: 0, dispensers: 0, hoses: 0, islands: 0,
    signs: 0, bollards: 0, floodlights: 0, meshes: 0, tris: 0,
  };
  const colliders = [];
  const pumps = [];
  const nightMats = []; // light-panel materials (opacity follows night)

  // Own materials (one per site-colour where the colour differs).
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6, envMapIntensity: 0.5 });
  const asphaltMat = M.groundMats ? M.groundMats[1] : M.roadMats[0];
  const concreteMat = M.surfaceMats ? M.surfaceMats.concrete : M.sidewalkMat;
  const metalMat = M.surfaceMats ? M.surfaceMats.metal : M.poleMat;
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85, envMapIntensity: 0.3 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffc400, roughness: 0.6, envMapIntensity: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.5 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0xffb020 }); // lit pump display
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });   // canopy light panel
  nightMats.push(lightMat);
  const poolMat = new THREE.MeshBasicMaterial({
    map: M.poolTex || null, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  nightMats.push(poolMat);

  const cylGeo = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const pillarGeo = cylGeo(0.28, 0.34, 6.2, 10);
  const bollardGeo = cylGeo(0.16, 0.18, 0.85, 8);
  const capGeo = cylGeo(0.5, 0.5, 0.06, 12);

  // Compose a local matrix (position + rotY + scale) — same convention
  // as world.js xform().
  const _e = new T.Euler();
  const _q = new T.Quaternion();
  function lm(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    return new T.Matrix4().compose(new T.Vector3(x, y, z), _q.clone(), new T.Vector3(sx, sy, sz));
  }

  for (const site of PUMP_SITES) {
    const brandMat = new THREE.MeshStandardMaterial({
      color: site.color, roughness: 0.55, envMapIntensity: 0.5,
    });
    // Site transform: rotate local frame by rotY, then move to centre.
    const siteM = new T.Matrix4().makeRotationY(site.rotY);
    siteM.setPosition(site.center.x, 0, site.center.z);
    // Local -> world point (for colliders / zones).
    const toWorld = (lx, lz) => {
      const v = new T.Vector3(lx, 0, lz).applyMatrix4(siteM);
      return { x: v.x, z: v.z };
    };
    // Bucket a box/cylinder/plane in LOCAL coords (matrix = site * local).
    function B(mat, geo, lx, ly, lz, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
      const m = siteM.clone().multiply(lm(lx, ly, lz, ry, sx, sy, sz, rx, rz));
      ctx.bucketAdd(mat, geo, m, { receiveShadow: true });
      counts.tris += triOf(geo);
    }
    // Separate mesh in the site group (signs with their own textures).
    const siteGroup = new T.Group();
    siteGroup.name = 'FuelPump-' + site.id;
    siteGroup.position.set(site.center.x, 0, site.center.z);
    siteGroup.rotation.y = site.rotY;
    group.add(siteGroup);
    function S(mesh, lx, ly, lz, ry = 0, rx = 0, rz = 0) {
      mesh.position.set(lx, ly, lz);
      mesh.rotation.set(rx, ry, rz);
      siteGroup.add(mesh);
      counts.meshes++;
      if (mesh.geometry) counts.tris += triOf(mesh.geometry);
      else if (mesh.traverse) mesh.traverse((o) => { if (o.geometry) counts.tris += triOf(o.geometry); });
      return mesh;
    }
    function addColLocal(minLX, maxLX, minLZ, maxLZ) {
      // AABB of the rotated local rect (exact for rotY 0 / 90 deg).
      const corners = [
        toWorld(minLX, minLZ), toWorld(maxLX, minLZ),
        toWorld(minLX, maxLZ), toWorld(maxLX, maxLZ),
      ];
      const xs = corners.map((c) => c.x), zs = corners.map((c) => c.z);
      colliders.push({
        minX: Math.round(Math.min(...xs) * 100) / 100,
        maxX: Math.round(Math.max(...xs) * 100) / 100,
        minZ: Math.round(Math.min(...zs) * 100) / 100,
        maxZ: Math.round(Math.max(...zs) * 100) / 100,
      });
    }

    /* ----- Forecourt slab + driveway + kerbs ----- */
    B(asphaltMat, boxGeo, 0, 0.015, 0, 0, COURT_W, 0.06, COURT_D); // forecourt
    const driveX = -(COURT_W / 2 + site.drivewayLen / 2); // driveway centre (local -X)
    B(asphaltMat, boxGeo, driveX, 0.015, 0, 0, site.drivewayLen, 0.06, site.drivewayW);
    // Kerbs around the forecourt (not across the entrance).
    B(concreteMat, boxGeo, 0, 0.09, -COURT_D / 2 - 0.15, 0, COURT_W + 0.6, 0.18, 0.3);
    B(concreteMat, boxGeo, 0, 0.09, COURT_D / 2 + 0.15, 0, COURT_W + 0.6, 0.18, 0.3);
    B(concreteMat, boxGeo, COURT_W / 2 + 0.15, 0.09, 0, 0, 0.3, 0.18, COURT_D + 0.6);

    /* ----- Painted markings (thin planes above the slab) ----- */
    const markWhite = new THREE.MeshBasicMaterial({ color: 0xf5f5f0 });
    const markYellow = new THREE.MeshBasicMaterial({ color: 0xffd21f });
    function mark(mat, lx, lz, w, len, alongX) {
      // Flat plane, normal +y. alongX = strip runs along local X.
      const g = planeGeo.clone();
      g.rotateX(-Math.PI / 2);
      if (alongX) B(mat, g, lx, 0.055, lz, 0, len, 1, w);
      else B(mat, g, lx, 0.055, lz, 0, w, 1, len);
      g.dispose();
    }
    // Driveway edge lines.
    mark(markWhite, driveX, -site.drivewayW / 2 + 0.15, 0.18, site.drivewayLen, true);
    mark(markWhite, driveX, site.drivewayW / 2 - 0.15, 0.18, site.drivewayLen, true);
    // Entry arrow (chevron bar) on the driveway.
    mark(markYellow, -(COURT_W / 2 + 2), 0, 1.6, 0.25, true);
    // Pump-lane divider dashes under the canopy + one stop line.
    for (const dz of [-1.5, 1.5]) mark(markWhite, 4, dz, 0.18, 16, true);
    mark(markWhite, -8, 0, 0.3, 12, false);
    // Forecourt edge line (guides cars in from the driveway).
    mark(markYellow, -COURT_W / 2 + 0.4, 0, 0.18, COURT_D - 2, false);

    /* ----- Canopy: roof slab + brand fascia + pillars + lights ----- */
    const CAN = { x: 4, z: 0, w: 20, d: 12, topY: 6.4 };
    B(whiteMat, boxGeo, CAN.x, 6.15, CAN.z, 0, CAN.w, 0.5, CAN.d); // roof slab
    B(brandMat, boxGeo, CAN.x, 5.82, CAN.z, 0, CAN.w + 0.4, 0.7, CAN.d + 0.4); // fascia band
    B(darkMat, boxGeo, CAN.x, 6.45, CAN.z, 0, CAN.w + 0.1, 0.12, CAN.d + 0.1); // roof edge trim
    for (const [px, pz] of [[-6, -4.5], [-6, 4.5], [14, -4.5], [14, 4.5]]) {
      B(M.poleMat, pillarGeo, px, 3.1, pz); // steel pillar
      B(brandMat, cylGeo(0.32, 0.36, 1.0, 10), px, 0.5, pz); // brand base sleeve
      addColLocal(px - 0.35, px + 0.35, pz - 0.35, pz + 0.35);
      counts.canopyPillars++;
    }
    // Underside light panels (glow at night via setNightLevel).
    for (const lx of [-2, 4, 10]) {
      const g = planeGeo.clone();
      g.rotateX(Math.PI / 2); // face down
      B(lightMat, g, lx, 5.44, 0, 0, 3, 1, 1.5);
      g.dispose();
    }
    // Canopy name signs: a proper rooftop sign board standing ON the
    // canopy roof edge (like a real pump — the brand board sits on top
    // of the canopy, never a billboard slapped across the fascia: a
    // 2.5 m plane on a 0.7 m fascia band would stick out above the roof
    // and dangle below it). Backing box + double-sided name panels.
    const nameTex = nameBoardTexture(site.name, 'PETROL  •  DIESEL  •  CNG', site.colorCss, 1024, 180);
    for (const [sx, sz, ry] of [
      [CAN.x - CAN.w / 2 + 0.1, 0, -Math.PI / 2], // entrance edge (-X)
      [CAN.x, CAN.d / 2 - 0.1, 0],               // south edge (+Z)
    ]) {
      const mat = new THREE.MeshBasicMaterial({ map: nameTex, toneMapped: false });
      const holder = new THREE.Group();
      const back = new THREE.Mesh(boxGeo, darkMat);
      back.scale.set(8.2, 1.5, 0.12);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), mat);
      f.position.z = 0.07;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), mat);
      b.rotation.y = Math.PI;
      b.position.z = -0.07;
      holder.add(back); holder.add(f); holder.add(b);
      S(holder, sx, 7.15, sz, ry);
      counts.signs += 2;
    }

    /* ----- Pump islands + dispensers (hoses + nozzles) ----- */
    const hoseCurvePts = [
      [0.38, 1.28, 0], [0.56, 0.95, 0.06], [0.52, 0.45, 0.12],
      [0.36, 0.62, 0.08], [0.38, 1.02, 0],
    ];
    for (const iz of [-3, 3]) { // two islands, long axis along X
      B(concreteMat, boxGeo, 4, 0.16, iz, 0, 10, 0.32, 1.2); // plinth
      B(markYellow, boxGeo, 4, 0.34, iz, 0, 10.1, 0.04, 1.3); // yellow edge stripe
      addColLocal(-1, 9, iz - 0.6, iz + 0.6);
      counts.islands++;
      for (const dx of [1, 7]) { // two dispensers per island
        for (const face of [-1, 1]) { // dual-sided: serves both lanes
          const dz = iz + face * 0.45; // on the plinth (half-width 0.6)
          // Dispenser body + brand band + screen + keypad, facing the lane.
          B(whiteMat, boxGeo, dx, 0.32 + 0.75, dz, 0, 0.7, 1.5, 0.12);
          B(brandMat, boxGeo, dx, 0.32 + 1.42, dz, 0, 0.72, 0.22, 0.14);
          B(darkMat, boxGeo, dx, 0.32 + 1.05, dz + face * 0.07, 0, 0.44, 0.3, 0.02);
          B(screenMat, boxGeo, dx, 0.32 + 1.05, dz + face * 0.085, 0, 0.36, 0.2, 0.02);
          B(darkMat, boxGeo, dx, 0.32 + 0.72, dz + face * 0.07, 0, 0.3, 0.14, 0.02);
        }
        counts.dispensers++; // one dual-sided unit (counted once, not per face)
        // One hose per side, hanging loop on the unit's +x face + nozzle
        // in its holster.
        for (const face of [-1, 1]) {
          const dz = iz + face * 0.45;
          const pts = hoseCurvePts.map(([hx, hy, hz]) => new T.Vector3(
            dx + hx * 0.9, 0.32 + hy, dz + hz * 0.5));
          const curve = new T.CatmullRomCurve3(pts);
          const tube = new T.TubeGeometry(curve, 12, 0.035, 6, false);
          // Hose must be bucketed in WORLD coords (curve points are local).
          const wm = siteM.clone();
          const g = tube.clone().applyMatrix4(wm);
          ctx.bucketAdd(hoseMat, g, new T.Matrix4(), { receiveShadow: true });
          counts.tris += triOf(tube);
          counts.hoses++;
          // Nozzle: small cylinder + handle, docked at the holster.
          B(darkMat, cylGeo(0.05, 0.06, 0.42, 6), dx + 0.34, 0.32 + 1.02, dz, 0, 1, 1, 1, 0, 0.5);
          B(darkMat, boxGeo, dx + 0.3, 0.32 + 0.85, dz, 0, 0.1, 0.18, 0.12);
        }
      }
      // Bollards guarding the island ends (stand on the slab, y 0.47).
      for (const [bx, bz] of [[-1.4, iz], [9.4, iz]]) {
        B(yellowMat, bollardGeo, bx, 0.47, bz);
        addColLocal(bx - 0.2, bx + 0.2, bz - 0.2, bz + 0.2);
        counts.bollards++;
      }
    }

    /* ----- Price-board totem near the entrance ----- */
    const pb = { x: -14, z: -10 };
    B(M.poleMat, cylGeo(0.12, 0.16, 5.6, 8), pb.x, 2.8, pb.z);
    addColLocal(pb.x - 0.2, pb.x + 0.2, pb.z - 0.2, pb.z + 0.2);
    const priceTex = priceBoardTexture();
    const priceMat = new THREE.MeshBasicMaterial({ map: priceTex, toneMapped: false });
    const board = new THREE.Group();
    const bF = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), priceMat);
    const bB = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), priceMat);
    bB.rotation.y = Math.PI; bB.position.z = -0.05;
    const bFrame = new THREE.Mesh(boxGeo, darkMat);
    bFrame.scale.set(2.5, 3.7, 0.06);
    board.add(bFrame); board.add(bF); board.add(bB);
    S(board, pb.x, 3.8, pb.z, -Math.PI / 2); // top of board (5.6) = pole top
    counts.signs += 2;

    /* ----- Kiosk / shop (north-east corner) ----- */
    const kiosk = { x: 13, z: -12, w: 6, d: 5, h: 3.4 };
    B(M.houseWallMats[0], boxGeo, kiosk.x, kiosk.h / 2, kiosk.z, 0, kiosk.w, kiosk.h, kiosk.d);
    B(M.roofMat, boxGeo, kiosk.x, kiosk.h + 0.15, kiosk.z, 0, kiosk.w + 0.5, 0.3, kiosk.d + 0.5);
    // Lit shop window (warm glow) on the west face + sill + door.
    // (A dark-glass plane would hide the glow behind it — the warm
    // plane IS the window, lit from inside.)
    B(M.warmWindowMat, boxGeo, kiosk.x - kiosk.w / 2 - 0.03, 1.7, kiosk.z - 0.6, 0, 0.05, 1.7, 2.2);
    B(darkMat, boxGeo, kiosk.x - kiosk.w / 2 - 0.04, 0.8, kiosk.z - 0.6, 0, 0.06, 0.1, 2.3);
    B(darkMat, boxGeo, kiosk.x - kiosk.w / 2 - 0.06, 1.05, kiosk.z + 1.2, 0, 0.08, 2.1, 0.9);
    addColLocal(kiosk.x - kiosk.w / 2, kiosk.x + kiosk.w / 2, kiosk.z - kiosk.d / 2, kiosk.z + kiosk.d / 2);
    const martTex = nameBoardTexture('MART', 'SHOP  •  SNACKS  •  DRINKS', '#22222c');
    const martMat = new THREE.MeshBasicMaterial({ map: martTex, toneMapped: false });
    S(new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.06), martMat),
      kiosk.x - kiosk.w / 2 - 0.28, 2.9, kiosk.z, -Math.PI / 2);
    counts.signs++;

    /* ----- Pylon sign at the entrance corner ----- */
    const py = { x: -15.5, z: 10 };
    B(M.poleMat, cylGeo(0.14, 0.2, 7, 8), py.x, 3.5, py.z);
    addColLocal(py.x - 0.25, py.x + 0.25, py.z - 0.25, py.z + 0.25);
    const pyTex = nameBoardTexture(site.name, 'PETROL  •  DIESEL  •  CNG', site.colorCss);
    const pyMat = new THREE.MeshBasicMaterial({ map: pyTex, toneMapped: false });
    const pylon = new THREE.Group();
    const pF = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.38), pyMat);
    const pB = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.38), pyMat);
    pB.rotation.y = Math.PI; pB.position.z = -0.05;
    const pFrame = new THREE.Mesh(boxGeo, darkMat);
    pFrame.scale.set(4.5, 1.48, 0.06);
    pylon.add(pFrame); pylon.add(pF); pylon.add(pB);
    S(pylon, py.x, 6.2, py.z, -Math.PI / 2); // panel top (6.89) just under pole top (7.0)
    counts.signs += 2;

    /* ----- Floodlight poles + light pools ----- */
    for (const [fx, fz] of [[-12, 13], [12, 13]]) {
      B(M.poleMat, cylGeo(0.1, 0.14, 6, 8), fx, 3, fz);
      B(M.lampHeadMat, boxGeo, fx, 6.1, fz, 0, 0.7, 0.18, 0.35);
      const pool = planeGeo.clone();
      pool.rotateX(-Math.PI / 2);
      B(poolMat, pool, fx, 0.06, fz, 0, 9, 1, 9);
      pool.dispose();
      counts.floodlights++;
    }

    /* ----- Underground tank caps ----- */
    for (const [cx, cz] of [[-8, 8], [-5, 8], [-2, 8]]) {
      B(darkMat, capGeo, cx, 0.06, cz);
    }

    /* ----- Zone (drive-through forecourt, pumps + lanes) ----- */
    const zoneLocal = { minX: -COURT_W / 2, maxX: COURT_W / 2, minZ: -COURT_D / 2, maxZ: COURT_D / 2 };
    const zc = [toWorld(zoneLocal.minX, zoneLocal.minZ), toWorld(zoneLocal.maxX, zoneLocal.minZ),
      toWorld(zoneLocal.minX, zoneLocal.maxZ), toWorld(zoneLocal.maxX, zoneLocal.maxZ)];
    const zone = {
      minX: Math.min(...zc.map((c) => c.x)), maxX: Math.max(...zc.map((c) => c.x)),
      minZ: Math.min(...zc.map((c) => c.z)), maxZ: Math.max(...zc.map((c) => c.z)),
    };
    pumps.push({
      id: site.id,
      name: site.name,
      nameUr: site.nameUr,
      color: site.color,
      center: { ...site.center },
      rotY: site.rotY,
      zone,
      district: site.district,
    });
    counts.pumps++;
  }

  const system = createFuelSystem(pumps);

  function setNightLevel(v) {
    // 0 = day, 1 = night: canopy panels + floodlight pools glow at night,
    // dim to a faint wash by day (they are real lights, not sun-lit).
    const n = THREE.MathUtils.clamp(typeof v === 'number' ? v : 1, 0, 1);
    lightMat.opacity = 0.25 + 0.75 * n;
    lightMat.transparent = true;
    poolMat.opacity = 0.55 * n;
  }
  setNightLevel(1); // default: lights on (wired down by day via world.js)

  return {
    pumps,
    colliders,
    counts,
    system,
    update: (dt, activeVehicle) => system.update(dt, activeVehicle),
    setNightLevel,
    hudState: (vehicle) => system.hudState(vehicle),
  };
}
