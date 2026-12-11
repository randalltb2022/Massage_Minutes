/**
 * Massage Minute — shared diary backend (Google Apps Script, bound to a Google Sheet).
 *
 * Setup (one time):
 *  1. Open the "Massage Minute Data" Google Sheet → Extensions → Apps Script.
 *  2. Paste this whole file over Code.gs. Change PASSPHRASE below. Save.
 *  3. Deploy → New deployment → type "Web app".
 *       Execute as: Me      Who has access: Anyone
 *     Authorize when asked, then copy the Web app URL (ends in /exec).
 *  4. Paste that URL into SYNC_URL in index.html.
 *
 * After editing this file later: Deploy → Manage deployments → edit (pencil) →
 * Version: "New version" → Deploy. The URL stays the same.
 *
 * The passphrase lives only here (in your Drive) and on each phone. Never commit the real one to GitHub.
 */
const PASSPHRASE = 'CHANGE-ME-to-something-long';

const SESSIONS = 'sessions';
const META = 'meta';
// Human-readable columns first, full record JSON last (the app reads only id/updatedAt/deleted/json).
const HEAD = ['id', 'updatedAt', 'deleted', 'date', 'minutes', 'hearts', 'favorites', 'note', 'endedEarly', 'mode', 'json'];
const COL = Object.fromEntries(HEAD.map((h, i) => [h, i]));

function doGet() {
  return out({ ok: true, app: 'massage-minute' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false, error: 'bad_json' }); }
  if (!req || req.key !== PASSPHRASE || PASSPHRASE.indexOf('CHANGE-ME') === 0) return out({ ok: false, error: 'auth' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = sheet_(ss, SESSIONS, HEAD);
    upsert_(sh, Array.isArray(req.upserts) ? req.upserts : []);
    const badges = mergeBadges_(ss, req.badges || {});
    return out({ ok: true, sessions: readAll_(sh), badges: badges, serverTime: new Date().toISOString() });
  } catch (err) {
    return out({ ok: false, error: 'server', detail: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function upsert_(sh, rows) {
  if (!rows.length) return;
  const last = sh.getLastRow();
  const ids = last > 1 ? sh.getRange(2, 1, last - 1, 2).getValues() : [];
  const where = {};
  ids.forEach((r, i) => { where[String(r[0])] = { row: i + 2, updatedAt: String(r[1] || '') }; });
  const appends = [];
  rows.forEach(rec => {
    if (!rec || !rec.id) return;
    const id = String(rec.id).slice(0, 64);
    const upd = String(rec.updatedAt || rec.endedAt || new Date().toISOString());
    const have = where[id];
    if (have && have.updatedAt >= upd) return; // server copy is same or newer
    const line = toRow_(id, upd, rec);
    if (have) { sh.getRange(have.row, 1, 1, HEAD.length).setValues([line]); have.updatedAt = upd; }
    else { appends.push(line); where[id] = { row: -1, updatedAt: upd }; }
  });
  if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, HEAD.length).setValues(appends);
}

function toRow_(id, upd, rec) {
  if (rec.deleted) return [id, upd, true, '', '', '', '', '', '', '', ''];
  const json = JSON.stringify(rec);
  if (json.length > 45000) throw new Error('record too large');
  return [
    id, upd, false,
    rec.startedAt ? new Date(rec.startedAt) : '',
    Math.round((Number(rec.totalSec) || 0) / 60),
    Number(rec.rating) || '',
    safe_((rec.favorites || []).join(', ')),
    safe_(String(rec.note || '').slice(0, 600)),
    !!rec.early,
    String(rec.mode || ''),
    json,
  ];
}

function readAll_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, HEAD.length).getValues().map(r => {
    const id = String(r[COL.id]), upd = String(r[COL.updatedAt]);
    if (r[COL.deleted] === true || String(r[COL.deleted]).toUpperCase() === 'TRUE') return { id: id, deleted: true, updatedAt: upd };
    try { const rec = JSON.parse(r[COL.json]); rec.updatedAt = upd; return rec; } catch (e) { return null; }
  }).filter(Boolean);
}

function mergeBadges_(ss, incoming) {
  const sh = sheet_(ss, META, ['key', 'value']);
  let cur = {};
  const v = sh.getRange(2, 2).getValue();
  if (v) { try { cur = JSON.parse(v); } catch (e) {} }
  let changed = false;
  Object.keys(incoming).forEach(k => {
    const d = String(incoming[k]);
    if (!/^[a-z0-9_]{1,24}$/i.test(k)) return;
    if (!cur[k] || d < cur[k]) { cur[k] = d; changed = true; } // keep the earliest unlock date
  });
  if (changed || !v) sh.getRange(2, 1, 1, 2).setValues([['badges', JSON.stringify(cur)]]);
  return cur;
}

function sheet_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    // Keep ids, timestamps and JSON as plain text so Sheets never reformats them.
    sh.getRange(1, 1, sh.getMaxRows(), 2).setNumberFormat('@');
    sh.getRange(1, head.length, sh.getMaxRows(), 1).setNumberFormat('@');
  }
  return sh;
}

// Stop text that starts with = + - @ from being read as a formula.
function safe_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
