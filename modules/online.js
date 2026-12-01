// ============================================================================
// Grand City Chase — ONLINE FOUNDATION (Round 8, Worker E)
// ----------------------------------------------------------------------------
// What this is: the online lobby + leaderboards. What it is NOT: live
// multiplayer. Live 2-3 player multiplayer is coming in v2 and needs a
// game server — NOTHING here fakes other players, a player count, or a
// live sync. Every number shown comes from a real source (see below).
//
// SOURCES OF TRUTH
//   - Player name: a local nickname in localStorage (NOT an account,
//     NOT a sign-in). Key ONLINE_PLAYER_KEY.
//   - LOCAL leaderboard: best mission times/scores on THIS device only,
//     localStorage key LOCAL_LB_KEY. Clearly labelled "Local".
//   - Connection status: a real fetch of the game's own manifest.json.
//     Online/offline is reported truthfully from that fetch.
//   - SHARED leaderboard: ONE shared jsonBlob holding the top-10 mission
//     completion records { name, mission, time, stars, coins }.
//     STATUS 1 Dec 2026: jsonblob DOES NOT WORK from this VM — POST
//     https://jsonblob.com/api/jsonBlob returns HTTP 403 (Cloudflare
//     "Sorry, you have been blocked", Ray a62f4120cbf8c514, retried with
//     a second POST + a GET — POST is blocked, GET of the API root 404s
//     with no blob id). So SHARED_BLOB_ID is null and the shared board
//     reports itself UNAVAILABLE — it never shows fake entries. When a
//     blob id exists (created from a network where jsonblob works),
//     set SHARED_BLOB_ID below and the same code reads/writes it
//     (GET/PUT, CORS-enabled, no key).
//
//   - https://api.countapi.xyz is UNREACHABLE from this VM — do not use it.
//
// No network call happens at import time. Everything fetches on demand
// from the lobby UI. No ads, no sign-in, offline play unaffected:
// PLAY OFFLINE stays the main way to play; ONLINE is an extra menu item.
// ============================================================================

export const ONLINE_PLAYER_KEY = 'gcc_online_player_v1';
export const LOCAL_LB_KEY = 'gcc_local_leaderboard_v1';

// Shared top-10 blob (jsonblob.com). null = not configured (see header).
export const SHARED_BLOB_ID = null;
const SHARED_URL = SHARED_BLOB_ID
  ? 'https://jsonblob.com/api/jsonBlob/' + SHARED_BLOB_ID
  : null;

// ---------------------------------------------------------------------------
// Player name (local nickname, persisted)
// ---------------------------------------------------------------------------
export function getPlayerName() {
  try {
    const n = localStorage.getItem(ONLINE_PLAYER_KEY);
    return (typeof n === 'string' && n.trim()) ? n.trim().slice(0, 16) : '';
  } catch (e) { return ''; }
}

export function setPlayerName(name) {
  const clean = String(name == null ? '' : name).trim().slice(0, 16);
  try { localStorage.setItem(ONLINE_PLAYER_KEY, clean); } catch (e) {}
  return clean;
}

// ---------------------------------------------------------------------------
// LOCAL leaderboard — best mission results on this device only
// ---------------------------------------------------------------------------
export function getLocalLeaderboard() {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_LB_KEY) || 'null');
    if (Array.isArray(list)) return list.filter((r) => r && typeof r.mission === 'string');
  } catch (e) {}
  return [];
}

/**
 * Record a finished mission. Keeps the BEST time per mission (lower wins;
 * a tie keeps the higher stars), max 10 entries, newest best first by time.
 * @param {Object} rec { mission, missionName?, time (s), stars, coins }
 * @returns {Object[]} the updated leaderboard
 */
export function recordLocalResult(rec) {
  if (!rec || typeof rec.mission !== 'string' || typeof rec.time !== 'number') {
    return getLocalLeaderboard();
  }
  const list = getLocalLeaderboard();
  const entry = {
    name: getPlayerName() || 'Player',
    mission: rec.mission,
    missionName: rec.missionName || rec.mission,
    time: Math.round(rec.time * 10) / 10,
    stars: Math.max(0, Math.min(3, rec.stars | 0)),
    coins: Math.max(0, Math.floor(rec.coins || 0)),
    date: new Date().toISOString().slice(0, 10),
  };
  const i = list.findIndex((r) => r.mission === entry.mission);
  if (i >= 0) {
    const old = list[i];
    if (entry.time < old.time || (entry.time === old.time && entry.stars > old.stars)) {
      list[i] = entry;
    }
  } else {
    list.push(entry);
  }
  list.sort((a, b) => a.time - b.time);
  const kept = list.slice(0, 10);
  try { localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(kept)); } catch (e) {}
  return kept;
}

// ---------------------------------------------------------------------------
// Connectivity — a real fetch of the game's own manifest.json
// ---------------------------------------------------------------------------
export async function checkConnectivity(timeoutMs = 5000) {
  const t0 = performance.now();
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res;
    try {
      res = await fetch('./manifest.json', { cache: 'no-store', signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
    const ms = Math.round(performance.now() - t0);
    if (res && res.ok) return { online: true, status: res.status, ms };
    return { online: false, status: res ? res.status : 0, ms };
  } catch (e) {
    return { online: false, status: 0, ms: Math.round(performance.now() - t0), error: String(e && e.name || e) };
  }
}

// ---------------------------------------------------------------------------
// SHARED leaderboard (jsonblob) — dormant until SHARED_BLOB_ID is set.
// Never returns fake entries: without a blob id it reports unavailable.
// ---------------------------------------------------------------------------
export async function getSharedLeaderboard() {
  if (!SHARED_URL) {
    return { ok: false, reason: 'no-blob', detail: 'No shared blob configured (jsonblob blocked on this network — see modules/online.js header).' };
  }
  try {
    const res = await fetch(SHARED_URL, { cache: 'no-store' });
    if (!res.ok) return { ok: false, reason: 'fetch-failed', detail: 'Shared board fetch failed (HTTP ' + res.status + ').' };
    const data = await res.json();
    const entries = Array.isArray(data) ? data : (Array.isArray(data.entries) ? data.entries : []);
    return { ok: true, entries: entries.slice(0, 10) };
  } catch (e) {
    return { ok: false, reason: 'fetch-failed', detail: 'Shared board unreachable: ' + (e && e.message || e) };
  }
}

export async function submitSharedResult(rec) {
  if (!SHARED_URL) return { ok: false, reason: 'no-blob' };
  if (!rec || typeof rec.mission !== 'string' || typeof rec.time !== 'number') {
    return { ok: false, reason: 'bad-record' };
  }
  const cur = await getSharedLeaderboard();
  if (!cur.ok) return cur;
  const entry = {
    name: getPlayerName() || 'Player',
    mission: rec.mission,
    time: Math.round(rec.time * 10) / 10,
    stars: Math.max(0, Math.min(3, rec.stars | 0)),
    coins: Math.max(0, Math.floor(rec.coins || 0)),
    date: new Date().toISOString().slice(0, 10),
  };
  const list = cur.entries.slice();
  const i = list.findIndex((r) => r.mission === entry.mission && r.name === entry.name);
  if (i >= 0) {
    if (entry.time < list[i].time) list[i] = entry;
  } else {
    list.push(entry);
  }
  list.sort((a, b) => a.time - b.time);
  const kept = list.slice(0, 10);
  try {
    const res = await fetch(SHARED_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(kept),
    });
    if (!res.ok) return { ok: false, reason: 'write-failed', detail: 'HTTP ' + res.status };
    return { ok: true, entries: kept };
  } catch (e) {
    return { ok: false, reason: 'write-failed', detail: String(e && e.message || e) };
  }
}

// ---------------------------------------------------------------------------
// Lobby UI — renders into the #screens container (same .gcc-* menu styles
// as the main menu). opts: { onBack }.
// ---------------------------------------------------------------------------
export function createOnlineLobby(container, opts) {
  const cb = opts || {};
  if (!container || typeof document === 'undefined') return () => {};
  container.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'gcc-screen';
  el.innerHTML =
    '<div class="gcc-logo" style="font-size:28px">🌐 ONLINE</div>' +
    '<div class="gcc-tag">Leaderboards + lobby — live multiplayer comes in v2.</div>' +
    '<div class="gcc-panel" style="margin-top:14px">' +
    '<div class="gcc-h" style="margin-top:0">YOUR NAME (nickname — no account, no sign-in)</div>' +
    '<div class="gcc-row"><input id="onl-name" type="text" maxlength="16" placeholder="Your nickname" ' +
    'value="" style="flex:1;min-width:140px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,210,122,.5);background:rgba(8,8,16,.66);color:#fff;font-size:16px;font-weight:bold" />' +
    '<button class="gcc-btn small gold" id="onl-save-name">SAVE</button></div>' +
    '<div class="gcc-sub" id="onl-name-saved"></div>' +
    '<div class="gcc-h">CONNECTION</div>' +
    '<div class="gcc-sub" id="onl-conn" style="font-size:14px;color:#fff">Checking connection…</div>' +
    '<div class="gcc-h">🏆 LOCAL LEADERBOARD — this device only</div>' +
    '<div id="onl-local"></div>' +
    '<div class="gcc-h">🌍 SHARED LEADERBOARD — top 10, all players</div>' +
    '<div id="onl-shared"><div class="gcc-sub">Loading…</div></div>' +
    '<div class="gcc-sub" style="margin-top:14px;line-height:1.6">Live 2–3 player multiplayer is coming in v2 and needs a game server. ' +
    'This lobby only shows leaderboards — there are no other players in your game right now, and nothing here is faked.</div>' +
    '<button class="gcc-btn" id="onl-back" style="margin-top:16px">BACK</button>' +
    '</div>';
  container.appendChild(el);

  const nameInput = el.querySelector('#onl-name');
  const nameSaved = el.querySelector('#onl-name-saved');
  nameInput.value = getPlayerName();
  const saveName = () => {
    const n = setPlayerName(nameInput.value);
    nameInput.value = n;
    nameSaved.textContent = n ? 'Saved ✓ — you play as "' + n + '"' : 'Name cleared — you play as "Player"';
    renderLocal();
  };
  el.querySelector('#onl-save-name').addEventListener('click', saveName);
  nameInput.addEventListener('change', saveName);
  el.querySelector('#onl-back').addEventListener('click', () => {
    if (typeof cb.onBack === 'function') cb.onBack();
  });

  const fmtTime = (s) => {
    const m = Math.floor(s / 60), ss = Math.floor(s % 60);
    return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  };
  const table = (rows) => {
    if (!rows.length) return '<div class="gcc-sub">No results yet — finish a mission to set a time!</div>';
    return '<table style="width:100%;border-collapse:collapse;font-size:14px;color:#fff;text-align:left">' +
      '<tr style="color:#9fb3c8"><th style="padding:4px 6px">#</th><th style="padding:4px 6px">Mission</th>' +
      '<th style="padding:4px 6px">Time</th><th style="padding:4px 6px">★</th>' +
      '<th style="padding:4px 6px">Coins</th><th style="padding:4px 6px">Name</th></tr>' +
      rows.map((r, i) =>
        '<tr style="border-top:1px solid rgba(255,255,255,.12)"><td style="padding:5px 6px">' + (i + 1) +
        '</td><td style="padding:5px 6px">' + (r.missionName || r.mission) +
        '</td><td style="padding:5px 6px">' + fmtTime(r.time) +
        '</td><td style="padding:5px 6px;color:#ffd27a">' + '★'.repeat(r.stars || 0) +
        '</td><td style="padding:5px 6px;color:#7dff5e">$' + (r.coins || 0) +
        '</td><td style="padding:5px 6px">' + (r.name || 'Player') + '</td></tr>').join('') +
      '</table>';
  };
  const renderLocal = () => {
    el.querySelector('#onl-local').innerHTML = table(getLocalLeaderboard());
  };
  renderLocal();

  // Real connectivity check (game's own manifest.json).
  checkConnectivity().then((c) => {
    const conn = el.querySelector('#onl-conn');
    if (!conn) return;
    conn.textContent = c.online
      ? '● Online — connected (manifest.json OK in ' + c.ms + ' ms)'
      : '○ Offline — no connection right now (you can still play offline)';
    conn.style.color = c.online ? '#7dff5e' : '#ff9a9a';
  });

  // Shared board — honest unavailable state when no blob is configured.
  const sharedEl = el.querySelector('#onl-shared');
  if (!SHARED_URL) {
    sharedEl.innerHTML = '<div class="gcc-sub" style="line-height:1.6">Shared leaderboard is not available yet — ' +
      'the free test store (jsonblob.com) is blocked on this network (Cloudflare 403, tested 1 Dec 2026). ' +
      'No fake players are shown. The code is ready: set SHARED_BLOB_ID in modules/online.js when a blob exists.</div>';
  } else {
    getSharedLeaderboard().then((r) => {
      if (!sharedEl.isConnected) return;
      sharedEl.innerHTML = r.ok ? table(r.entries)
        : '<div class="gcc-sub" style="line-height:1.6">' + (r.detail || 'Shared leaderboard unavailable.') + '</div>';
    });
  }

  return () => { container.innerHTML = ''; };
}
