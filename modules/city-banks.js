/**
 * Grand City Chase — BANKS (Round 14, W29)
 * =====================================================================
 * Owner order 3 Dec ~17:27 PKT: the game has no bank yet — add BANKS.
 * Owner name decision 3 Dec ~17:28 PKT + scope change 3 Dec ~17:30 PKT:
 *   - 4 banks, DIFFERENT fictional names (decided by the owner — NO real
 *     bank names anywhere: the real names he mentioned first were only
 *     a style reference and are NEVER used, because using anyone's
 *     brand would block Play Store upload). One name per branch, in the
 *     ONE central table below (BANK_NAMES / BANKS_LAYOUT) so a future
 *     rename is a one-line swap:
 *       (1) Grand City Bank — Mall district
 *       (2) Awam Bank — Bazaar district
 *       (3) Ittehad Bank — Village district
 *       (4) Aman Bank — South Airport district
 *   - M21 + M22 are numbered bank missions in missions.js (the scope
 *     change overrides the old "missions stay at exactly 20" rule —
 *     total is now 22). The free-roam robbery below STAYS as well;
 *     M22 is its mission form (same flow, same caps, same wanted rules).
 *
 * WHAT THIS MODULE BUILDS (all 4 sites probed FREE of world colliders
 * against the live R14 build — 20x16 m rects, 0 hits each; see
 * r14-w29-notes.md §2 for the probe):
 *   4 BANK BRANCHES — one reusable design, varied per branch (different
 *     facade colour + sign + name, same interior layout). Each bank:
 *     exterior sign (EN name + "BANK • بینک"), entrance steps, an ATM
 *     outside, ENTERABLE interior: counter + cashier behind it, manager
 *     room (desk + chair + plant + manager figure), vault/locker room
 *     (vault door + cash stacks + safe boxes — the vault door opens
 *     ONLY during a robbery and closes after), a security guard NPC at
 *     the door, a queuing customer, 3 CCTV cameras (wall cameras + a
 *     blinking red light each).
 *   OWNER EXTENSION 3 Dec ~17:33 PKT: (1) a SECOND ATM INSIDE each
 *     bank, in a slightly separate spot (front-left vestibule corner,
 *     away from the counter); (2) 2–3 CLERKS SITTING at the counter
 *     in each bank (glass-front interior — a glass panel above the
 *     counter, clerks seated behind it, visible and working);
 *     (3) LOAN SYSTEM (see below); (7) a WATCHMAN (chowkidar) INSIDE
 *     each bank IN ADDITION to the door guard — different uniform
 *     (khaki-brown, not navy), different post (patrolling the interior
 *     near the vault). (6) POLICE TEAM is a separate worker (W30) —
 *     not this module, police station untouched.
 *   3 STREET ATMs — downtown (20,20), bazaar (-100,20), mall (160,20):
 *     same withdraw/deposit as a bank counter, smaller amounts.
 *
 * LOAN SYSTEM (owner terms, 3 Dec ~17:33 PKT — simple and fair):
 *   Borrow at the counter / any ATM: 500 / 1000 / 2000 coins (player
 *   picks). REPAYMENT = loan + 10% (500 -> 550, 1000 -> 1100,
 *   2000 -> 2200) — the repayment amount is ALWAYS shown (bank panel
 *   + HUD/bank line: amount owed). Repay IN FULL at the counter or
 *   any ATM, any time. CANNOT take a new loan while one is
 *   outstanding. IF UNPAID after 3 in-game days: a ONE-TIME late fee
 *   of +5% of the loan (25 / 50 / 100), applied ONCE only — no
 *   compounding, no spiral, no game-over, no police involvement (a
 *   loan is civil, not criminal). Persisted in the save
 *   (saveData.bankLoan {amount, repayAmount, borrowedDay,
 *   lateFeeApplied, lateFee} — missions.js defaultSave +
 *   normalizeSave, clamped >= 0; null when no loan is outstanding).
 *
 * BANKING (pure logic — works like a real bank, simple + safe):
 *   deposit(state, amount|'all') / withdraw(state, amount|'all') —
 *   state is { coins, bankBalance }. Amounts 100 / 500 / 1000 or ALL.
 *   No interest, no loans, no fees. bankBalance lives in the save
 *   (saveData.bankBalance, default 0 — missions.js defaultSave +
 *   normalizeSave, clamped >= 0; that is the ONLY missions.js save
 *   change, and missions/rewards/unlocks are otherwise untouched).
 *
 * ROBBERY (free-roam activity — NOT a numbered mission by itself;
 * M22 is the mission form of the same flow):
 *   Trigger at the vault door (E, needs a weapon — the player must
 *   own/carry a weapon; the engine checks currentWeapon). Grab cash
 *   1500 coins (fixed, inside the 500–2000 cap), ONCE per bank per
 *   in-game day (the engine passes the day number; the controller
 *   records lastRobDay per bank). Alarm + wanted jumps by 3 stars via
 *   the EXISTING PoliceSystem (the engine calls police.addStars(3) —
 *   this module builds NO second police system). Escape uses the
 *   existing wanted rules: wanted falls when the player gets far away
 *   / hides, same as always. If BUSTED, the robbery cash is lost
 *   (the engine calls robberyController.onBusted(state)). The vault
 *   door opens only while a robbery is active and closes after
 *   (its collider is a live object the module shrinks while open).
 *
 * FIGURES: built in-module from the SAME visual language as
 * city-livingcity.js makeLivingFigure (city-people.js procedural
 * fallback: tapered-cylinder torso, capsule limbs, sphere head +
 * painted face via ctx.tex.npcFaceTexture when present, blob shadow,
 * same pivot names legL/legR/armL/armR/head, forward = +z).
 * Animated by this module's own update() — NOT a second NPC system.
 *
 * WIRING: world.js import + call + colliders + update + return field
 * (W25 living-city pattern); index.html prompt/E + bank panel + HUD +
 * robbery driver + handleBusted hook; sw.js CORE line (cache gcc-v17).
 *
 *   export function buildBanks(ctx) -> {
 *     colliders, tris, meshes, counts, banks, atms, zones,
 *     update, setVaultOpen, isVaultOpen, vaultDoorCollider }
 *   export const BANKS_LAYOUT / BANK_ZONES / STREET_ATMS / BANK_AMOUNTS
 *   export function getBankPrompt(pos, state)
 *   export function deposit(state, amount) / withdraw(state, amount)
 *   export function createRobberyController()
 *   export const ROBBERY_CASH / ROBBERY_WANTED_STARS / ROBBERY_CAP
 */
import * as THREE from 'three';

/* ================= DECIDED NAMES — ONE CENTRAL TABLE ================= */
/* Owner-decided 3 Dec ~17:28 PKT (fictional, Play-Store-safe). One name
   per branch; swap a name here and every sign / prompt / toast / POI
   follows. NEVER add a real bank name — not in code, not in comments,
   not in toasts. */
export const BANK_NAMES = Object.freeze([
  { id: 'grand-city', name: 'Grand City Bank', nameUr: 'گرینڈ سٹی بینک' },
  { id: 'awam', name: 'Awam Bank', nameUr: 'عوام بینک' },
  { id: 'ittehad', name: 'Ittehad Bank', nameUr: 'اتحاد بینک' },
  { id: 'aman', name: 'Aman Bank', nameUr: 'امان بینک' },
]);

/* Sites — probed FREE (0 world colliders in each 20x16 rect, live R14
   build, 1944 colliders). All four fronts face SOUTH (+z, z1 side):
   the door, the ATM and the guard all sit on the z1 side, toward the
   district centre / road. Mosque (65,-60) is far from every site;
   airports / lake / park work are untouched. */
export const BANKS_LAYOUT = Object.freeze([
  { id: 'grand-city', district: 'mall', districtUr: 'مال', cx: 120, x0: 110, x1: 130, z0: -70, z1: -54, facade: 0x1f3a5f, signColor: '#ffd27a', trim: 0xc9a227 },
  { id: 'awam', district: 'bazaar', districtUr: 'بازار', cx: -140, x0: -150, x1: -130, z0: -70, z1: -54, facade: 0x0f6a5f, signColor: '#ffd27a', trim: 0xd8a928 },
  { id: 'ittehad', district: 'village', districtUr: 'گاؤں', cx: -70, x0: -80, x1: -60, z0: -160, z1: -144, facade: 0x6a1f2f, signColor: '#ffd27a', trim: 0xc9a227 },
  { id: 'aman', district: 'airport2', districtUr: 'ساؤتھ ایئرپورٹ', cx: -80, x0: -90, x1: -70, z0: 340, z1: 356, facade: 0x4a2a6a, signColor: '#ffd27a', trim: 0xd8a928 },
]);

/* Street ATMs (same banking as a counter, smaller amounts — the panel
   offers the same 100/500/1000/All; the "smaller" is the 2.5 m zone
   and the single-machine footprint, not a different rule). */
export const STREET_ATMS = Object.freeze([
  // Spots probed FREE of world colliders (live R14 build): the first
  // choices (20,20) and (-100,20) sit inside existing buildings
  // (17..31 x 17..31 downtown; -100.5..-88.5 x 11.7..21.7 bazaar).
  { id: 'atm-downtown', name: 'ATM — Downtown', nameUr: 'اے ٹی ایم — ڈاؤن ٹاؤن', x: 16, z: 20, rotY: 0 },
  { id: 'atm-bazaar', name: 'ATM — Bazaar', nameUr: 'اے ٹی ایم — بازار', x: -104, z: 20, rotY: 0 },
  { id: 'atm-mall', name: 'ATM — Mall', nameUr: 'اے ٹی ایم — مال', x: 160, z: 20, rotY: 0 },
]);

export const BANK_AMOUNTS = Object.freeze([100, 500, 1000]);
export const ROBBERY_CASH = 1500; // fixed grab, inside the 500–2000 cap
export const ROBBERY_CAP_MIN = 500;
export const ROBBERY_CAP_MAX = 2000;
export const ROBBERY_WANTED_STARS = 3; // engine raises the EXISTING wanted level by this

/* LOAN TERMS (owner, 3 Dec ~17:33 PKT — exact, see module header):
   amounts 500/1000/2000; repayment = loan + 10% (550/1100/2200);
   one-time late fee +5% of the loan (25/50/100) if still unpaid
   after 3 in-game days (day - borrowedDay >= 3), applied once only. */
export const LOAN_AMOUNTS = Object.freeze([500, 1000, 2000]);
export const LOAN_RATE = 0.10;
export const LOAN_TERM_DAYS = 3;
export const LATE_FEE_RATE = 0.05;
export function loanRepayAmount(amount) { return Math.round(amount * (1 + LOAN_RATE)); }
export function loanLateFee(amount) { return Math.round(amount * LATE_FEE_RATE); }

/* Geometry per branch (derived from the layout — one design, 4 sites):
   W=20 (x0..x1), D=16 (z0..z1), H=8. Front wall at z1 with a 3 m door
   gap at cx. Interior back line at z0+6: manager room (x0..x0+6, door
   gap at x0+2..x0+4), counter (cx-4..cx+4), vault room (x1-6..x1,
   vault-door gap at x1-4..x1-2). Cashier behind the counter
   (cx, z0+4.2); manager (x0+3, z0+3); vault target (x1-3, z0+3). */
function bankDerived(b) {
  const counterZ = b.z0 + 6;
  return {
    counterZ,
    counterFrontZ: b.z0 + 8,
    cashier: { x: b.cx, z: b.z0 + 4.2 },
    manager: { x: b.x0 + 3, z: b.z0 + 3 },
    managerDoor: { x: b.x0 + 3, z: counterZ },
    vaultDoor: { x: b.x1 - 3, z: counterZ },
    vault: { x: b.x1 - 3, z: b.z0 + 3 },
    door: { x: b.cx, z: b.z1 },
    atm: { x: b.cx - 6.5, z: b.z1 + 1.3 }, // outside, west of the door
    // OWNER EXTENSION: second ATM INSIDE the bank, front-left vestibule
    // corner — a slightly separate spot, away from the counter.
    atmInside: { x: b.x0 + 2, z: b.z1 - 1.5 },
    guard: { x: b.cx + 4, z: b.z1 + 1.5 },
    // Watchman (chowkidar) patrols the interior east side, near the
    // vault room, between these two points (see update()).
    watchmanA: { x: b.x1 - 3.5, z: b.z0 + 9 },
    watchmanB: { x: b.x1 - 3.5, z: b.z1 - 3 },
    customer: { x: b.cx - 2.5, z: b.z0 + 9.5 },
  };
}

/* Seated clerks: 3 per bank, behind the counter (glass front). */
function bankClerkSpots(b) {
  const d = bankDerived(b);
  return [
    { x: b.cx - 2.5, z: d.cashier.z },
    { x: b.cx, z: d.cashier.z },
    { x: b.cx + 2.5, z: d.cashier.z },
  ];
}

/* Zones — same shape as SHOP_ROW_ZONES / LIVING_CITY_ZONES: a centre +
   radius the prompt reads. Counter zone never reaches the door
   (counter front z0+8, door z1 = z0+16, 8 m away), so the bank prompt
   only shows INSIDE the bank; the ATM zone is outside by the door. */
export const BANK_ZONES = Object.freeze(
  BANKS_LAYOUT.flatMap((b) => {
    const d = bankDerived(b);
    const name = BANK_NAMES.find((n) => n.id === b.id);
    return [
      { id: b.id + '-counter', kind: 'bank', bankId: b.id, name: name.name, nameUr: name.nameUr, x: b.cx, z: d.counterFrontZ, radius: 3.5 },
      { id: b.id + '-atm', kind: 'atm', bankId: b.id, name: name.name, nameUr: name.nameUr, x: d.atm.x, z: d.atm.z, radius: 2.5 },
      { id: b.id + '-atm-inside', kind: 'atm', bankId: b.id, name: name.name, nameUr: name.nameUr, x: d.atmInside.x, z: d.atmInside.z, radius: 2.5 },
      { id: b.id + '-vault', kind: 'vault', bankId: b.id, name: name.name, nameUr: name.nameUr, x: d.vaultDoor.x, z: d.vaultDoor.z, radius: 3 },
    ];
  }).concat(STREET_ATMS.map((a) => (
    { id: a.id, kind: 'atm', bankId: null, name: a.name, nameUr: a.nameUr, x: a.x, z: a.z, radius: 2.5 }
  ))),
);

export function getBankZoneAt(pos) {
  if (!pos || typeof pos.x !== 'number' || typeof pos.z !== 'number') return null;
  // Vault first: it is the smallest, most specific zone (inside the
  // vault-room doorway); counter/ATM zones never overlap it.
  for (const zone of BANK_ZONES) {
    if (zone.kind === 'vault' && Math.hypot(pos.x - zone.x, pos.z - zone.z) <= zone.radius) return zone;
  }
  for (const zone of BANK_ZONES) {
    if (zone.kind !== 'vault' && Math.hypot(pos.x - zone.x, pos.z - zone.z) <= zone.radius) return zone;
  }
  return null;
}

export function getBankPrompt(pos, state) {
  const zone = getBankZoneAt(pos);
  if (!zone) return null;
  const balance = (state && typeof state.bankBalance === 'number') ? Math.max(0, Math.floor(state.bankBalance)) : 0;
  const coins = (state && typeof state.coins === 'number') ? Math.max(0, Math.floor(state.coins)) : 0;
  if (zone.kind === 'vault') {
    return {
      zoneId: zone.id, kind: 'vault', bankId: zone.bankId, bankName: zone.name, bankNameUr: zone.nameUr,
      prompt: `Press E — Rob the vault (${zone.name}) — needs a weapon`,
      promptUr: `E دبائیں — والٹ لوٹیں (${zone.nameUr}) — ہتھیار چاہیے`,
      promptTouch: `TAP — Rob the vault (${zone.name})`,
      promptTouchUr: `ٹیپ کریں — والٹ لوٹیں (${zone.nameUr})`,
    };
  }
  const where = zone.kind === 'atm' ? 'ATM' : zone.name;
  const whereUr = zone.kind === 'atm' ? 'اے ٹی ایم' : zone.nameUr;
  return {
    zoneId: zone.id, kind: zone.kind, bankId: zone.bankId, bankName: zone.name, bankNameUr: zone.nameUr,
    balance, coins,
    prompt: `Press E — ${where} (Bank: ${balance} • Coins: ${coins}) — Deposit / Withdraw`,
    promptUr: `E دبائیں — ${whereUr} (بینک: ${balance} • سکے: ${coins}) — جمع / نکالیں`,
    promptTouch: `TAP — ${where} (Bank: ${balance}) — Deposit / Withdraw`,
    promptTouchUr: `ٹیپ کریں — ${whereUr} (بینک: ${balance}) — جمع / نکالیں`,
  };
}

/* ================= BANKING (pure logic) ============================= */
function _amounts(state, amount) {
  const coins = (state && typeof state.coins === 'number') ? Math.max(0, Math.floor(state.coins)) : 0;
  const balance = (state && typeof state.bankBalance === 'number') ? Math.max(0, Math.floor(state.bankBalance)) : 0;
  const amt = amount === 'all' ? null : (typeof amount === 'number' ? Math.floor(amount) : NaN);
  return { coins, balance, amt };
}

export function deposit(state, amount) {
  const { coins, balance, amt } = _amounts(state, amount);
  const want = amount === 'all' ? coins : amt;
  if (amount !== 'all' && (!Number.isFinite(want) || want <= 0)) {
    return { ok: false, reason: 'bad-amount', amount: 0, coins, bankBalance: balance };
  }
  if (want <= 0) return { ok: false, reason: 'nothing-to-deposit', amount: 0, coins, bankBalance: balance };
  if (coins < want) {
    return { ok: false, reason: 'not-enough-coins', amount: want, coins, bankBalance: balance };
  }
  const nextCoins = coins - want;
  const nextBalance = balance + want;
  if (state) { state.coins = nextCoins; state.bankBalance = nextBalance; }
  return {
    ok: true, reason: 'deposited', amount: want, coins: nextCoins, bankBalance: nextBalance,
    toast: `Deposited ${want} coins — bank balance ${nextBalance}`,
    toastUr: `${want} سکے جمع کر دیے — بینک بیلنس ${nextBalance}`,
  };
}

export function withdraw(state, amount) {
  const { coins, balance, amt } = _amounts(state, amount);
  const want = amount === 'all' ? balance : amt;
  if (amount !== 'all' && (!Number.isFinite(want) || want <= 0)) {
    return { ok: false, reason: 'bad-amount', amount: 0, coins, bankBalance: balance };
  }
  if (want <= 0) return { ok: false, reason: 'nothing-to-withdraw', amount: 0, coins, bankBalance: balance };
  if (balance < want) {
    return { ok: false, reason: 'not-enough-balance', amount: want, coins, bankBalance: balance };
  }
  const nextCoins = coins + want;
  const nextBalance = balance - want;
  if (state) { state.coins = nextCoins; state.bankBalance = nextBalance; }
  return {
    ok: true, reason: 'withdrawn', amount: want, coins: nextCoins, bankBalance: nextBalance,
    toast: `Withdrew ${want} coins — bank balance ${nextBalance}`,
    toastUr: `${want} سکے نکال لیے — بینک بیلنس ${nextBalance}`,
  };
}

/* ================= LOANS (pure logic — owner terms §3) ============== */
/* state.bankLoan is null when nothing is outstanding, else
   { amount, repayAmount, borrowedDay, lateFeeApplied, lateFee }.
   The engine passes the current in-game day number (same day counter
   as the robbery once-per-day rule) and persists state.bankLoan in
   the save. */
export function getLoanOwed(state) {
  const loan = state && state.bankLoan;
  if (!loan || typeof loan.repayAmount !== 'number') return 0;
  return Math.max(0, Math.floor(loan.repayAmount));
}

export function takeLoan(state, amount, day) {
  const loan = state && state.bankLoan;
  if (loan) return { ok: false, reason: 'loan-outstanding', amount: 0, owed: getLoanOwed(state), coins: (state && state.coins) || 0 };
  if (!LOAN_AMOUNTS.includes(amount)) {
    return { ok: false, reason: 'bad-amount', amount: 0, owed: 0, coins: (state && state.coins) || 0 };
  }
  const repayAmount = loanRepayAmount(amount);
  const coins = Math.max(0, Math.floor((state && state.coins) || 0)) + amount;
  if (state) {
    state.coins = coins;
    state.bankLoan = { amount, repayAmount, borrowedDay: Math.floor(day || 0), lateFeeApplied: false, lateFee: 0 };
  }
  return {
    ok: true, reason: 'borrowed', amount, owed: repayAmount, coins,
    toast: `Loan taken: ${amount} coins — repay ${repayAmount} coins (loan + 10%) within ${LOAN_TERM_DAYS} days.`,
    toastUr: `قرض لیا: ${amount} سکے — ${repayAmount} سکے واپس کریں (قرض + 10%)، ${LOAN_TERM_DAYS} دن کے اندر۔`,
  };
}

export function repayLoan(state) {
  const loan = state && state.bankLoan;
  if (!loan) return { ok: false, reason: 'no-loan', amount: 0, owed: 0, coins: (state && state.coins) || 0 };
  const owed = getLoanOwed(state);
  const coins = Math.max(0, Math.floor((state && state.coins) || 0));
  if (coins < owed) {
    return { ok: false, reason: 'not-enough-coins', amount: owed, owed, coins };
  }
  const nextCoins = coins - owed;
  if (state) { state.coins = nextCoins; state.bankLoan = null; }
  return {
    ok: true, reason: 'repaid', amount: owed, owed: 0, coins: nextCoins,
    toast: `Loan repaid in full — ${owed} coins. You owe nothing now.`,
    toastUr: `قرض مکمل واپس کر دیا — ${owed} سکے۔ اب کچھ واجب نہیں۔`,
  };
}

/* ONE-TIME late fee: if the loan is still unpaid after 3 in-game days
   (day - borrowedDay >= 3) and the fee was never applied, add +5% of
   the loan to the amount owed (25 / 50 / 100). Never compounds, never
   re-applies, never involves the police. The engine calls this once
   per in-game day (or on every bank-panel open — it is idempotent). */
export function applyLateFee(state, day) {
  const loan = state && state.bankLoan;
  if (!loan) return { ok: false, reason: 'no-loan', applied: false, fee: 0, owed: 0 };
  if (loan.lateFeeApplied) return { ok: false, reason: 'already-applied', applied: false, fee: 0, owed: getLoanOwed(state) };
  if (Math.floor(day || 0) - Math.floor(loan.borrowedDay || 0) < LOAN_TERM_DAYS) {
    return { ok: false, reason: 'not-due-yet', applied: false, fee: 0, owed: getLoanOwed(state) };
  }
  const fee = loanLateFee(loan.amount);
  loan.repayAmount = Math.max(0, Math.floor(loan.repayAmount || 0)) + fee;
  loan.lateFeeApplied = true;
  loan.lateFee = fee;
  return {
    ok: true, reason: 'late-fee', applied: true, fee, owed: getLoanOwed(state),
    toast: `Loan late fee: +${fee} coins (5%). You now owe ${getLoanOwed(state)} coins. No more fees — repay when you can.`,
    toastUr: `قرض کی تاخیر فیس: +${fee} سکے (5%)۔ اب آپ کو ${getLoanOwed(state)} سکے دینے ہیں۔ مزید فیس نہیں — جب ہو سکے واپس کریں۔`,
  };
}

/* ================= ROBBERY (pure logic) ============================= */
/* The controller owns: which bank is being robbed right now, and which
   bank was already robbed on which in-game day. Money movement happens
   here (coins += ROBBERY_CASH on start, coins -= cash on busted);
   wanted stars are the ENGINE's job (police.addStars(3)) — this module
   never touches PoliceSystem, it only reports ROBBERY_WANTED_STARS. */
export function createRobberyController() {
  let active = null; // { bankId, cash, day } | null
  const lastRobDay = {}; // bankId -> day number
  return {
    get active() { return active; },
    getActive() { return active; },
    getLastRobDay(bankId) { return lastRobDay[bankId]; },
    canRob(bankId, day) {
      if (active) return { ok: false, reason: 'already-active', bankId: active.bankId };
      if (lastRobDay[bankId] === day) return { ok: false, reason: 'already-robbed-today', bankId };
      return { ok: true, bankId };
    },
    startRobbery(bankId, day, hasWeapon, state) {
      if (!hasWeapon) return { ok: false, reason: 'need-weapon', bankId, cash: 0, wantedStars: 0 };
      const can = this.canRob(bankId, day);
      if (!can.ok) return { ...can, cash: 0, wantedStars: 0 };
      const cash = ROBBERY_CASH;
      active = { bankId, cash, day };
      lastRobDay[bankId] = day;
      if (state) state.coins = Math.max(0, Math.floor(state.coins || 0)) + cash;
      return {
        ok: true, reason: 'robbed', bankId, cash,
        wantedStars: ROBBERY_WANTED_STARS,
        coins: state ? state.coins : undefined,
        toast: `Bank robbed! +${cash} coins — the alarm is ringing, lose the police!`,
        toastUr: `بینک لوٹ لیا! +${cash} سکے — الارم بج رہا ہے، پولیس سے بچیں!`,
      };
    },
    /* Wanted fell to 0 while a robbery was active: the player escaped,
       the cash is theirs to keep. */
    endEscaped() {
      if (!active) return { ok: false, reason: 'no-active-robbery', cash: 0 };
      const kept = active.cash;
      const bankId = active.bankId;
      active = null;
      return {
        ok: true, reason: 'escaped', bankId, cash: kept,
        toast: `You escaped the police! Kept ${kept} coins.`,
        toastUr: `پولیس سے بچ گئے! ${kept} سکے آپ کے۔`,
      };
    },
    /* Busted: the robbery cash is lost (coins fall by the stolen
       amount, never below 0). Called by the engine's handleBusted. */
    onBusted(state) {
      if (!active) return { ok: false, reason: 'no-active-robbery', lost: 0 };
      const lost = active.cash;
      const bankId = active.bankId;
      active = null;
      if (state) state.coins = Math.max(0, Math.floor(state.coins || 0) - lost);
      return {
        ok: true, reason: 'busted', bankId, lost,
        coins: state ? state.coins : undefined,
        toast: `Busted! The police took the ${lost} stolen coins.`,
        toastUr: `پکڑے گئے! پولیس نے ${lost} چرائے ہوئے سکے لے لیے۔`,
      };
    },
  };
}

/* ================= FIGURES (living-city visual language) ============= */
const FIG_SKINS = [0xc98d64, 0xd9a077, 0x8a5a3b, 0xe8b48a, 0x6b4226];
const FIG_JACKETS = [0x1a2a4a, 0x2c3e50, 0x4a2c2c, 0x1a3a2c, 0x3a3a4a];
const FIG_TROUSERS = [0x1a1a22, 0x2c3e50, 0x3a2c22, 0x1a2a3a];
const FIG_SHIRTS = [0xecf0f1, 0x3498db, 0xf1c40f, 0xe74c3c, 0x2ecc71];
const _matCache = new Map();
function sharedMat(T, color, rough = 0.85) {
  const key = color + '/' + rough;
  let m = _matCache.get(key);
  if (!m) { m = new T.MeshStandardMaterial({ color, roughness: rough }); _matCache.set(key, m); }
  return m;
}

/* Same figure contract as city-livingcity.js makeLivingFigure (pivot
   names legL/legR/armL/armR/head, forward = +z, head at y 1.51).
   role: 'guard' (navy uniform + cap) | 'cashier' | 'manager' | 'customer'. */
function makeBankFigure(ctx, opts = {}) {
  const T = ctx.THREE || THREE;
  const group = new T.Group();
  const skin = opts.skin ?? FIG_SKINS[0];
  const mat = (c, r = 0.85) => sharedMat(T, c, r);
  const jacket = opts.role === 'guard' ? 0x14264a : (opts.jacket ?? FIG_JACKETS[0]);
  const shirt = opts.role === 'guard' ? 0xecf0f1 : (opts.shirt ?? FIG_SHIRTS[0]);
  const trousers = opts.role === 'guard' ? 0x14264a : (opts.trousers ?? FIG_TROUSERS[0]);
  const tunic = !!opts.tunic;
  const jacketMat = mat(tunic ? shirt : jacket);
  const skinMat = mat(skin);
  const trouserMat = mat(trousers);
  const hairMat = mat(opts.hair ?? 0x1a1a1a, 0.95);
  const torsoLen = tunic ? 0.95 : 0.62;
  const torso = new T.Mesh(new T.CylinderGeometry(0.16, tunic ? 0.26 : 0.20, torsoLen, 10), jacketMat);
  torso.position.y = 1.42 - torsoLen / 2 + 0.06;
  torso.castShadow = true;
  group.add(torso);
  if (!tunic) {
    const panel = new T.Mesh(new T.BoxGeometry(0.16, 0.4, 0.05), mat(shirt));
    panel.position.set(0, 1.18, 0.17);
    group.add(panel);
  }
  if (opts.role === 'guard') { // cap brim + badge
    const badge = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.02), mat(0xc9a227, 0.4));
    badge.position.set(-0.07, 1.25, 0.19);
    group.add(badge);
  }
  const head = new T.Group();
  head.position.y = 1.51;
  const skull = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), skinMat);
  skull.scale.set(0.9, 1, 0.95);
  skull.castShadow = true;
  head.add(skull);
  try {
    const paint = ctx.tex && ctx.tex.npcFaceTexture;
    if (typeof paint === 'function') {
      const tex = paint('male', skin);
      if (tex) {
        const face = new T.Mesh(
          new T.SphereGeometry(0.125, 8, 6, Math.PI / 2 - 0.95, 1.9, Math.PI * 0.18, Math.PI * 0.62),
          new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
        head.add(face);
      }
    }
  } catch (e) { /* plain skin head */ }
  const hairCap = new T.Mesh(new T.SphereGeometry(0.125, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.32), hairMat);
  hairCap.position.y = 0.035;
  head.add(hairCap);
  if (opts.role === 'guard') { // peaked cap
    const cap = new T.Mesh(new T.CylinderGeometry(0.13, 0.135, 0.06, 10), mat(0x14264a, 0.7));
    cap.position.y = 0.10;
    head.add(cap);
    const brim = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 0.08), mat(0x0c0c10, 0.5));
    brim.position.set(0, 0.07, 0.12);
    head.add(brim);
  }
  if (opts.dupatta) {
    const scarf = new T.Mesh(new T.SphereGeometry(0.135, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.45), mat(opts.dupattaColor || 0xff9ecf, 0.9));
    scarf.position.y = 0.02;
    head.add(scarf);
  }
  group.add(head);
  const limbGeo = new T.CapsuleGeometry(0.05, 0.5, 2, 6);
  function limb(x, y, length, material) {
    const pivot = new T.Group();
    pivot.position.set(x, y, 0);
    const m = new T.Mesh(limbGeo, material);
    m.scale.set(1, length / 0.6, 1);
    m.position.y = -length / 2;
    m.castShadow = true;
    pivot.add(m);
    group.add(pivot);
    return pivot;
  }
  const legL = limb(-0.09, 0.78, 0.72, trouserMat);
  const legR = limb(0.09, 0.78, 0.72, trouserMat);
  const armL = limb(-0.24, 1.42, 0.58, jacketMat);
  const armR = limb(0.24, 1.42, 0.58, jacketMat);
  for (const leg of [legL, legR]) {
    const shoe = new T.Mesh(new T.BoxGeometry(0.09, 0.05, 0.18), mat(0x1a1a1a, 0.7));
    shoe.position.set(0, -0.72, 0.04);
    leg.add(shoe);
  }
  // Seated clerks use the same block (legs are set by opts.seated);
  // the extra y-offset is applied at group.position.set below.
  if (opts.seated) {
    legL.rotation.x = -1.45;
    legR.rotation.x = -1.45;
  }
  // Watchman (chowkidar): a wooden stick in the right hand.
  if (opts.role === 'watchman') {
    const stick = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.9, 6), mat(0x6a4a2a, 0.8));
    stick.position.set(0, -0.55, 0.04);
    armR.add(stick);
  }
  try { if (typeof ctx.makeBlobShadow === 'function') group.add(ctx.makeBlobShadow(0.45, 0.45, 0.9)); } catch (e) {}
  group.position.set(opts.x || 0, (opts.y || 0) - (opts.seated ? 0.30 : 0), opts.z || 0);
  group.rotation.y = opts.rotY || 0;
  return { group, legL, legR, armL, armR, head, role: opts.role || 'npc', phase: (opts.x || 0) * 0.7 + (opts.z || 0) * 0.3 };
}

/* ================= BUILD ============================= */
const BOX_TRIS = 12;

export function buildBanks(ctx) {
  const T = ctx.THREE;
  const { bucketAdd, xform } = ctx;
  const group = ctx.group;
  const boxGeo = ctx.boxGeo;
  const addSign = typeof ctx.addSign === 'function' ? ctx.addSign : null;

  const colliders = [];
  let boxes = 0;
  let tris = 0;
  let meshes = 0;
  const banks = [];
  const atms = [];
  const cctvLights = [];
  const figures = []; // {fig, role, bankId, home:{x,z}, kind}

  const wallMat = new Map(); // per-branch facade material
  const trimMat = new Map();
  for (const b of BANKS_LAYOUT) {
    wallMat.set(b.id, new T.MeshStandardMaterial({ color: b.facade, roughness: 0.85, envMapIntensity: 0.3 }));
    trimMat.set(b.id, new T.MeshStandardMaterial({ color: b.trim, roughness: 0.4, metalness: 0.6, envMapIntensity: 0.5 }));
  }
  const floorMat = new T.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.9 });
  const counterMat = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 });
  const counterTopMat = new T.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.3 });
  const glassMat = new T.MeshStandardMaterial({ color: 0x9fd8e8, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.55 });
  const steelMat = new T.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.35, metalness: 0.8 });
  const vaultMat = new T.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.3, metalness: 0.85 });
  const cashMat = new T.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 });
  const deskMat = new T.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.75 });
  const plantMat = new T.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1 });
  const ceilMat = new T.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.9, emissive: 0xfff2cc, emissiveIntensity: 0.25 });
  const atmBodyMat = new T.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.4, metalness: 0.5 });
  const atmScreenMat = new T.MeshStandardMaterial({ color: 0x0a2a4a, roughness: 0.2, emissive: 0x2a7fd8, emissiveIntensity: 0.7 });
  const cctvMat = new T.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 });
  const stepMat = new T.MeshStandardMaterial({ color: 0x9a938a, roughness: 0.9 });

  function addBox(mat, x, y, z, sx, sy, sz, ry = 0) {
    bucketAdd(mat, boxGeo, xform(x, y, z, ry, sx, sy, sz));
    boxes += 1;
    tris += BOX_TRIS;
  }
  function addCol(minX, maxX, minZ, maxZ) {
    const c = { minX, maxX, minZ, maxZ };
    colliders.push(c);
    return c;
  }
  function addMesh(mesh) { group.add(mesh); meshes += 1; return mesh; }

  function buildATM(x, z, rotY, id) {
    // Body 1.2 wide x 1.9 high x 0.7 deep + screen + keypad shelf.
    addBox(atmBodyMat, x, 0.95, z, 1.2, 1.9, 0.7, rotY);
    addBox(atmScreenMat, x, 1.35, z + 0.36, 0.8, 0.5, 0.06, rotY);
    addBox(steelMat, x, 0.85, z + 0.38, 0.9, 0.06, 0.25, rotY);
    const col = addCol(x - 0.6, x + 0.6, z - 0.35, z + 0.35);
    atms.push({ id, x, z, rotY, collider: col });
    return col;
  }

  function buildCCTV(x, y, z, rotY, bankId) {
    const g = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(0.34, 0.16, 0.16), cctvMat);
    body.castShadow = false;
    g.add(body);
    const lens = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.12, 8),
      new T.MeshStandardMaterial({ color: 0x111418, roughness: 0.2 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0, 0.12);
    g.add(lens);
    const lightMat = new T.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2222, emissiveIntensity: 1 });
    const light = new T.Mesh(new T.SphereGeometry(0.035, 8, 6), lightMat);
    light.position.set(0.12, -0.09, 0.06);
    g.add(light);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    addMesh(g);
    cctvLights.push({ light, lightMat, bankId });
    return g;
  }

  for (const b of BANKS_LAYOUT) {
    const name = BANK_NAMES.find((n) => n.id === b.id);
    const d = bankDerived(b);
    const wm = wallMat.get(b.id);
    const tm = trimMat.get(b.id);
    const W = b.x1 - b.x0; // 20
    const D = b.z1 - b.z0; // 16
    const H = 8;
    const cz = (b.z0 + b.z1) / 2;

    // Floor + roof + parapet.
    addBox(floorMat, b.cx, 0.05, cz, W, 0.1, D);
    addBox(ceilMat, b.cx, H - 0.2, cz, W, 0.4, D);
    addBox(tm, b.cx, H + 0.3, b.z1 - 0.2, W, 0.6, 0.4);
    addBox(tm, b.cx, H + 0.3, b.z0 + 0.2, W, 0.6, 0.4);

    // Front wall (z1) — two segments, 3 m door gap at cx.
    addBox(wm, (b.x0 + b.cx - 1.5) / 2, H / 2, b.z1 - 0.3, (b.cx - 1.5) - b.x0, H, 0.6);
    addBox(wm, (b.cx + 1.5 + b.x1) / 2, H / 2, b.z1 - 0.3, b.x1 - (b.cx + 1.5), H, 0.6);
    addCol(b.x0, b.cx - 1.5, b.z1 - 0.6, b.z1);
    addCol(b.cx + 1.5, b.x1, b.z1 - 0.6, b.z1);
    // Glass band above the door + sign.
    addBox(glassMat, b.cx, 5.6, b.z1 - 0.3, 6, 2.2, 0.2);
    if (addSign) addSign(name.name, b.signColor, b.cx, 6.8, b.z1 + 0.35, 0, 11, 'BANK • بینک');
    // Entrance steps.
    addBox(stepMat, b.cx, 0.12, b.z1 + 0.8, 4, 0.24, 1.2);
    addBox(stepMat, b.cx, 0.06, b.z1 + 1.6, 4.6, 0.12, 1.0);

    // Back + side walls. Collider bands are trimmed so wall colliders
    // never overlap each other at the corners (front band z1-0.6..z1,
    // back band z0..z0+0.6, interior front band counterZ±0.2): each
    // side wall is TWO segments, z0+0.6..counterZ-0.2 and
    // counterZ+0.2..z1-0.6.
    addBox(wm, b.cx, H / 2, b.z0 + 0.3, W, H, 0.6);
    addCol(b.x0, b.x1, b.z0, b.z0 + 0.6);
    addBox(wm, b.x0 + 0.3, H / 2, cz, 0.6, H, D);
    addCol(b.x0, b.x0 + 0.6, b.z0 + 0.6, d.counterZ - 0.2);
    addCol(b.x0, b.x0 + 0.6, d.counterZ + 0.2, b.z1 - 0.6);
    addBox(wm, b.x1 - 0.3, H / 2, cz, 0.6, H, D);
    addCol(b.x1 - 0.6, b.x1, b.z0 + 0.6, d.counterZ - 0.2);
    addCol(b.x1 - 0.6, b.x1, d.counterZ + 0.2, b.z1 - 0.6);

    // Interior back line (z0+6): manager front wall (door gap
    // x0+2..x0+4), counter (cx-4..cx+4), vault front wall (door gap
    // x1-4..x1-2, filled by the vault door mesh + live collider).
    addBox(wm, b.x0 + 1, 1.5, d.counterZ, 2, 3, 0.4);
    addBox(wm, b.x0 + 5, 1.5, d.counterZ, 2, 3, 0.4);
    addCol(b.x0, b.x0 + 2, d.counterZ - 0.2, d.counterZ + 0.2);
    addCol(b.x0 + 4, b.x0 + 6, d.counterZ - 0.2, d.counterZ + 0.2);
    addBox(wm, b.x1 - 5, 1.5, d.counterZ, 2, 3, 0.4);
    addBox(wm, b.x1 - 1, 1.5, d.counterZ, 2, 3, 0.4);
    addCol(b.x1 - 6, b.x1 - 4, d.counterZ - 0.2, d.counterZ + 0.2);
    addCol(b.x1 - 2, b.x1, d.counterZ - 0.2, d.counterZ + 0.2);
    // Side partitions: manager room east wall + vault room west wall
    // (run z0+0.6..counterZ-0.2: clear of the back-wall band AND of
    // the interior front-wall band at counterZ, so no collider overlaps
    // another at the corners).
    addBox(wm, b.x0 + 6, 1.5, b.z0 + 3, 0.4, 3, 6);
    addCol(b.x0 + 5.8, b.x0 + 6.2, b.z0 + 0.6, d.counterZ - 0.6);
    addBox(wm, b.x1 - 6, 1.5, b.z0 + 3, 0.4, 3, 6);
    addCol(b.x1 - 6.2, b.x1 - 5.8, b.z0 + 0.6, d.counterZ - 0.6);

    // Counter + top + GLASS FRONT (owner extension: glass-front bank
    // interior — a glass panel above the counter, clerks seated behind it).
    addBox(counterMat, b.cx, 0.55, d.counterZ, 8, 1.1, 0.8);
    addBox(counterTopMat, b.cx, 1.15, d.counterZ, 8.2, 0.08, 1.0);
    addBox(glassMat, b.cx, 1.75, d.counterZ, 8, 1.1, 0.06);
    addCol(b.cx - 4, b.cx + 4, d.counterZ - 0.5, d.counterZ + 0.5);
    // Cash stacks on the counter (visible money) + a small bell.
    addBox(cashMat, b.cx - 2, 1.3, d.counterZ, 0.7, 0.18, 0.4);
    addBox(cashMat, b.cx + 1.5, 1.3, d.counterZ, 0.7, 0.18, 0.4);

    // Manager room: desk + chair + plant + wall sign.
    addBox(deskMat, d.manager.x, 0.4, d.manager.z + 0.8, 2.2, 0.8, 1.0);
    addBox(deskMat, d.manager.x - 1.4, 0.45, d.manager.z - 0.5, 0.5, 0.9, 0.5);
    addBox(plantMat, b.x0 + 1, 0.5, b.z0 + 1, 0.5, 1.0, 0.5);
    addCol(d.manager.x - 1.1, d.manager.x + 1.1, d.manager.z + 0.3, d.manager.z + 1.3);
    if (addSign) addSign('MANAGER', '#ffd27a', d.manager.x, 2.4, d.counterZ - 0.25, Math.PI, 3, 'مینیجر');

    // Vault room: cash stacks + safe boxes on the back wall.
    addBox(cashMat, d.vault.x - 1, 0.35, b.z0 + 1.2, 1.2, 0.7, 0.6);
    addBox(cashMat, d.vault.x + 0.8, 0.35, b.z0 + 1.2, 1.2, 0.7, 0.6);
    addBox(cashMat, d.vault.x, 0.9, b.z0 + 1.2, 1.0, 0.5, 0.5);
    for (let i = 0; i < 3; i++) {
      addBox(steelMat, b.x1 - 4.5 + i * 1.4, 1.6, b.z0 + 0.8, 1.1, 1.0, 0.4);
    }

    // Vault door — hinged group at the gap's west jamb; closed rotY 0
    // (fills the 2 m gap), open rotY -1.9 (swung into the vault room).
    // Its collider is a LIVE object: the module shrinks it to nothing
    // while the door is open, restores it when closed.
    const vaultDoorCol = addCol(d.vaultDoor.x - 1, d.vaultDoor.x + 1, d.counterZ - 0.25, d.counterZ + 0.25);
    const vaultDoorClosed = { minX: vaultDoorCol.minX, maxX: vaultDoorCol.maxX, minZ: vaultDoorCol.minZ, maxZ: vaultDoorCol.maxZ };
    const hinge = new T.Group();
    hinge.position.set(d.vaultDoor.x - 1, 0, d.counterZ);
    const doorMesh = new T.Mesh(new T.BoxGeometry(2, 2.6, 0.15), vaultMat);
    doorMesh.position.set(1, 1.3, 0);
    doorMesh.castShadow = true;
    hinge.add(doorMesh);
    const wheel = new T.Mesh(new T.TorusGeometry(0.22, 0.04, 8, 16), steelMat);
    wheel.position.set(1, 1.3, 0.12);
    hinge.add(wheel);
    addMesh(hinge);

    // ATM outside (west of the door) + SECOND ATM INSIDE (owner
    // extension: front-left vestibule corner, separate from the counter).
    buildATM(d.atm.x, d.atm.z, 0, b.id + '-atm');
    buildATM(d.atmInside.x, d.atmInside.z, 0, b.id + '-atm-inside');
    const guard = makeBankFigure(ctx, { role: 'guard', x: d.guard.x, z: d.guard.z, rotY: 0, skin: FIG_SKINS[1] });
    addMesh(guard.group);
    // OWNER EXTENSION: 3 CLERKS SITTING at the counter (one per spot),
    // visible through the glass front, working. Chairs behind them.
    const clerks = bankClerkSpots(b).map((s, i) => {
      addBox(deskMat, s.x, 0.25, s.z - 0.45, 0.55, 0.5, 0.5);
      const clerk = makeBankFigure(ctx, {
        role: 'clerk', seated: true, x: s.x, z: s.z, rotY: 0,
        skin: FIG_SKINS[i % FIG_SKINS.length],
        jacket: [0x2c3e50, 0x4a2c2c, 0x1a3a2c][i], shirt: [0xecf0f1, 0xf1c40f, 0x3498db][i],
      });
      addMesh(clerk.group);
      return clerk;
    });
    const cashier = clerks[0]; // first clerk = the counter cashier (compat)
    const manager = makeBankFigure(ctx, { role: 'manager', x: d.manager.x, z: d.manager.z, rotY: 0, skin: FIG_SKINS[2], jacket: 0x4a2c2c, shirt: 0xf1c40f });
    addMesh(manager.group);
    const customer = makeBankFigure(ctx, { role: 'customer', x: d.customer.x, z: d.customer.z, rotY: Math.PI, skin: FIG_SKINS[3], tunic: true, shirt: 0xe8b48a, dupatta: false });
    addMesh(customer.group);
    // OWNER EXTENSION: WATCHMAN (chowkidar) INSIDE the bank — khaki-
    // brown uniform + stick, patrolling the interior east side near
    // the vault (distinct from the navy door guard in every way:
    // colour, post, movement, prop).
    const watchman = makeBankFigure(ctx, { role: 'watchman', x: d.watchmanA.x, z: d.watchmanA.z, rotY: 0, skin: FIG_SKINS[4], jacket: 0x6b5a2a, shirt: 0xe8dcc0, trousers: 0x5a4a30 });
    addMesh(watchman.group);
    figures.push(
      { fig: guard, role: 'guard', bankId: b.id, home: { x: d.guard.x, z: d.guard.z }, kind: 'stand' },
      ...clerks.map((c, i) => ({ fig: c, role: 'clerk', bankId: b.id, home: { x: bankClerkSpots(b)[i].x, z: bankClerkSpots(b)[i].z }, kind: 'sit' })),
      { fig: manager, role: 'manager', bankId: b.id, home: { x: d.manager.x, z: d.manager.z }, kind: 'stand' },
      { fig: customer, role: 'customer', bankId: b.id, home: { x: d.customer.x, z: d.customer.z }, kind: 'queue' },
      { fig: watchman, role: 'watchman', bankId: b.id, home: { x: d.watchmanA.x, z: d.watchmanA.z }, kind: 'patrol', patrolA: d.watchmanA, patrolB: d.watchmanB, patrolT: (b.cx % 10) * 0.3 },
    );

    // CCTV: 2 inside the lobby corners + 1 outside above the door.
    buildCCTV(b.x0 + 1.2, 3.4, b.z1 - 0.8, Math.PI * 0.75, b.id);
    buildCCTV(b.x1 - 1.2, 3.4, b.z1 - 0.8, Math.PI * 1.25, b.id);
    buildCCTV(b.cx, 5.6, b.z1 + 0.45, 0, b.id);

    banks.push({
      id: b.id, name: name.name, nameUr: name.nameUr, district: b.district,
      cx: b.cx, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, facade: b.facade,
      derived: d, vaultDoor: hinge, vaultDoorCollider: vaultDoorCol,
      vaultDoorClosed, guard, cashier, clerks, manager, customer, watchman,
    });
  }

  // Street ATMs.
  for (const a of STREET_ATMS) buildATM(a.x, a.z, a.rotY, a.id);

  // Vault state per bank (open fraction 0..1, target 0/1).
  const vaultState = new Map(banks.map((bk) => [bk.id, { open: 0, target: 0 }]));

  function applyVaultCollider(bk, open01) {
    const c = bk.vaultDoorCollider;
    const closed = bk.vaultDoorClosed;
    if (open01 > 0.5) { // open: degenerate collider — walk through the doorway
      c.minX = c.maxX = bk.derived.vaultDoor.x;
      c.minZ = c.maxZ = bk.derived.vaultDoor.z;
    } else {
      c.minX = closed.minX; c.maxX = closed.maxX; c.minZ = closed.minZ; c.maxZ = closed.maxZ;
    }
  }

  function setVaultOpen(bankId, open) {
    const st = vaultState.get(bankId);
    if (!st) return false;
    st.target = open ? 1 : 0;
    return true;
  }
  function isVaultOpen(bankId) {
    const st = vaultState.get(bankId);
    return st ? st.open > 0.5 : false;
  }

  function update(dt, elapsed) {
    const t = elapsed || 0;
    // CCTV red lights blink (~2 Hz, staggered per camera).
    for (let i = 0; i < cctvLights.length; i++) {
      const c = cctvLights[i];
      const on = Math.sin(t * 5 + i * 1.7) > 0;
      c.lightMat.emissiveIntensity = on ? 1.6 : 0.05;
      c.light.visible = on;
    }
    // Vault doors swing toward their target angle.
    for (const bk of banks) {
      const st = vaultState.get(bk.id);
      const prev = st.open;
      st.open += Math.sign(st.target - st.open) * Math.min(Math.abs(st.target - st.open), (dt || 0.016) * 1.2);
      bk.vaultDoor.rotation.y = -1.9 * st.open;
      if ((prev <= 0.5) !== (st.open <= 0.5)) applyVaultCollider(bk, st.open);
    }
    // Figures: idle sway (guards/manager) + the queuing customer
    // shuffles toward the counter and back, slowly. Seated clerks
    // keep their legs folded (kind 'sit': only arm/head sway, no leg
    // swing — they are sitting). The watchman patrols: walks the
    // A<->B line, legs swinging while moving, pauses at each end.
    for (const f of figures) {
      const sway = Math.sin(t * 1.4 + f.fig.phase) * 0.06;
      f.fig.armL.rotation.x = sway;
      f.fig.armR.rotation.x = -sway;
      f.fig.head.rotation.y = Math.sin(t * 0.5 + f.fig.phase) * 0.25;
      if (f.kind === 'queue') {
        const k = (Math.sin(t * 0.25 + f.fig.phase) + 1) / 2; // 0..1
        f.fig.group.position.z = f.home.z - k * 1.2;
        const step = Math.sin(t * 3 + f.fig.phase) * 0.25 * (Math.abs(Math.cos(t * 0.25 + f.fig.phase)) > 0.9 ? 1 : 0.3);
        f.fig.legL.rotation.x = step;
        f.fig.legR.rotation.x = -step;
      } else if (f.kind === 'patrol') {
        // Triangle wave 0..1..0 over ~16 s; legs swing while moving.
        f.patrolT = (f.patrolT || 0) + (dt || 0.016) / 16;
        const cyc = f.patrolT % 1;
        const k = cyc < 0.5 ? cyc * 2 : 2 - cyc * 2;
        const moving = Math.abs(k - (f._lastK ?? k)) > 0.0001;
        const dir = (cyc < 0.5) ? 1 : -1; // +1 south (toward B), -1 north
        f._lastK = k;
        f.fig.group.position.x = f.patrolA.x + (f.patrolB.x - f.patrolA.x) * k;
        f.fig.group.position.z = f.patrolA.z + (f.patrolB.z - f.patrolA.z) * k;
        f.fig.group.rotation.y = dir > 0 ? 0 : Math.PI;
        const swing = moving ? Math.sin(t * 5) * 0.5 : 0;
        f.fig.legL.rotation.x = swing;
        f.fig.legR.rotation.x = -swing;
      }
    }
  }

  // Figure tris: count real geometry (harness reports the true cost).
  let figureTris = 0;
  for (const f of figures) {
    f.fig.group.traverse((o) => {
      if (o.isMesh && o.geometry) {
        const idx = o.geometry.index;
        figureTris += idx ? idx.count / 3 : (o.geometry.attributes.position ? o.geometry.attributes.position.count / 3 : 0);
      }
    });
  }

  return {
    colliders, tris: tris + Math.round(figureTris), meshes: meshes + figures.length * 14,
    counts: {
      banks: banks.length, atms: atms.length, streetAtms: STREET_ATMS.length,
      bankAtms: banks.length * 2, // outside + inside, per bank
      guards: banks.length, watchmen: banks.length,
      cashiers: banks.length, clerks: banks.length * 3, managers: banks.length,
      customers: banks.length, cctv: cctvLights.length, figures: figures.length,
      vaultDoors: banks.length, boxes,
    },
    banks, atms, zones: BANK_ZONES, figures,
    cctvCount: cctvLights.length,
    update, setVaultOpen, isVaultOpen,
  };
}
