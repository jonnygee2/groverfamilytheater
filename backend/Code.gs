/**
 * Grover Family Home Videos - edit backend.
 * Setup: create a Google Sheet -> Extensions > Apps Script -> paste this file ->
 * change PASSCODE below -> Deploy > New deployment > type "Web app"
 * (Execute as: Me, Who has access: Anyone) -> authorize -> copy the Web app URL
 * into config.js as EDIT_URL.
 */
const PASSCODE = 'CHANGE-ME';              // the family passcode
const SHEET_NAME = 'videos';
const COMMENTS_SHEET = 'comments';
const THUMB_FOLDER = 'Grover Family Theater thumbnails';
const TALK_FOLDER = 'Grover Family Theater talk tracks';
const TALKS_SHEET = 'talks';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET_NAME);
  if (!s) { s = ss.insertSheet(SHEET_NAME); s.appendRow(['id', 'title', 'year', 'description', 'thumbnail', 'updated']); }
  return s;
}
const COMMENT_HEADERS = ['video', 'name', 'text', 'time', 'id', 'token', 'edited'];
function commentsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(COMMENTS_SHEET);
  if (!s) s = ss.insertSheet(COMMENTS_SHEET);
  if (s.getLastRow() === 0) s.appendRow(COMMENT_HEADERS);
  else if (s.getRange(1, 5).getValue() !== 'id') s.getRange(1, 1, 1, 7).setValues([COMMENT_HEADERS]);
  return s;
}
// All comment rows; gives older comments (posted before ids existed) an id.
function commentRows_() {
  const s = commentsSheet_(), n = s.getLastRow() - 1;
  if (n < 1) return { s: s, rows: [] };
  const rng = s.getRange(2, 1, n, 7), rows = rng.getValues();
  let dirty = false;
  rows.forEach(r => { if (r[0] && !r[4]) { r[4] = Utilities.getUuid(); dirty = true; } });
  if (dirty) rng.setValues(rows);
  return { s: s, rows: rows };
}
const TALK_HEADERS = ['video', 'name', 'file', 'mime', 'time', 'id', 'token', 'seconds'];
function talksSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(TALKS_SHEET);
  if (!s) { s = ss.insertSheet(TALKS_SHEET); s.appendRow(TALK_HEADERS); }
  return s;
}
function talkRows_() {
  const s = talksSheet_(), n = s.getLastRow() - 1;
  return { s: s, rows: n < 1 ? [] : s.getRange(2, 1, n, 8).getValues() };
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  if (e && e.parameter && e.parameter.talk) {          // one talk track's audio, as base64
    const r = talkRows_().rows.find(x => x[5] === e.parameter.talk);
    if (!r) return json_({ ok: false, error: 'Talk track not found' });
    const f = DriveApp.getFileById(r[2]);
    return json_({ ok: true, mime: r[3], data: Utilities.base64Encode(f.getBlob().getBytes()) });
  }
  const v = sheet_().getDataRange().getValues(); v.shift();
  const c = commentRows_().rows;
  return json_({
    videos: v.filter(r => r[0]).map(r => ({ id: r[0], title: r[1], year: r[2], description: r[3], thumbnail: r[4] })),
    comments: c.filter(r => r[0]).map(r => ({ id: r[4], video: r[0], name: r[1], text: r[2], time: r[3], edited: !!r[6] })),
    talks: talkRows_().rows.filter(r => r[0]).map(r => ({ id: r[5], video: r[0], name: r[1], time: r[4], seconds: r[7] }))
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.passcode !== PASSCODE) return json_({ ok: false, error: 'Wrong passcode' });
    if (d.action === 'comment') {
      if (!/^[\w-]{20,60}$/.test(d.video || '')) return json_({ ok: false, error: 'Bad video id' });
      const name = String(d.name || '').trim().slice(0, 40), text = String(d.text || '').trim().slice(0, 1500);
      if (!name || !text) return json_({ ok: false, error: 'Please enter your name and a comment' });
      const token = /^[\w-]{16,80}$/.test(d.token || '') ? d.token : '';
      const now = new Date(), id = Utilities.getUuid();
      commentsSheet_().appendRow([d.video, name, text, now, id, token, '']);
      return json_({ ok: true, comment: { id: id, video: d.video, name: name, text: text, time: now, edited: false } });
    }
    if (d.action === 'talk') {
      if (!/^[\w-]{20,60}$/.test(d.video || '')) return json_({ ok: false, error: 'Bad video id' });
      const name = String(d.name || '').trim().slice(0, 40);
      if (!name) return json_({ ok: false, error: 'Please enter your name' });
      const m = /^data:audio\/(webm|mp4|ogg|mpeg|x-m4a|aac)[^;,]*(?:;codecs=[^;,]*)?;base64,([A-Za-z0-9+\/=]+)$/.exec(d.audio || '');
      if (!m || m[2].length > 40000000) return json_({ ok: false, error: 'Recording missing or too long' });
      const mime = 'audio/' + m[1], token = /^[\w-]{16,80}$/.test(d.token || '') ? d.token : '';
      const it = DriveApp.getFoldersByName(TALK_FOLDER);
      const folder = it.hasNext() ? it.next() : DriveApp.createFolder(TALK_FOLDER);
      const id = Utilities.getUuid(), now = new Date(), secs = Math.max(0, Math.min(14400, Math.round(Number(d.seconds) || 0)));
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), mime, d.video + '-' + id + '.' + m[1]));
      talksSheet_().appendRow([d.video, name, f.getId(), mime, now, id, token, secs]);
      return json_({ ok: true, talk: { id: id, video: d.video, name: name, time: now, seconds: secs } });
    }
    if (d.action === 'deleteTalk') {
      const tr = talkRows_(), i = tr.rows.findIndex(r => r[5] === String(d.id || ''));
      if (i < 0) return json_({ ok: false, error: 'That talk track no longer exists' });
      if (!tr.rows[i][6] || tr.rows[i][6] !== String(d.token || '')) return json_({ ok: false, error: 'You can only delete talk tracks you recorded on this device' });
      try { DriveApp.getFileById(tr.rows[i][2]).setTrashed(true); } catch (x) {}
      tr.s.deleteRow(i + 2);
      return json_({ ok: true, deleted: d.id });
    }
    if (d.action === 'editComment' || d.action === 'deleteComment') {
      const cid = String(d.id || ''), token = String(d.token || '');
      const cr = commentRows_(), i = cr.rows.findIndex(r => r[4] === cid);
      if (i < 0) return json_({ ok: false, error: 'That comment no longer exists' });
      if (!cr.rows[i][5] || cr.rows[i][5] !== token) return json_({ ok: false, error: 'You can only change comments you posted from this device' });
      const row = i + 2;
      if (d.action === 'deleteComment') { cr.s.deleteRow(row); return json_({ ok: true, deleted: cid }); }
      const text = String(d.text || '').trim().slice(0, 1500);
      if (!text) return json_({ ok: false, error: 'The comment cannot be empty' });
      cr.s.getRange(row, 3).setValue(text); cr.s.getRange(row, 7).setValue(new Date());
      return json_({ ok: true, comment: { id: cid, video: cr.rows[i][0], name: cr.rows[i][1], text: text, time: cr.rows[i][3], edited: true } });
    }
    if (!/^[\w-]{20,60}$/.test(d.id || '')) return json_({ ok: false, error: 'Bad video id' });
    const title = String(d.title || '').slice(0, 120), year = String(d.year || '').slice(0, 30),
          description = String(d.description || '').slice(0, 2000);

    const s = sheet_(), ids = s.getRange(1, 1, s.getLastRow(), 1).getValues().map(r => r[0]);
    let row = ids.indexOf(d.id) + 1, thumb = row ? s.getRange(row, 5).getValue() : '';

    if (d.image) {                          // data:image/jpeg;base64,....
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(d.image);
      if (!m || m[1].length > 1500000) return json_({ ok: false, error: 'Bad image' });
      const it = DriveApp.getFoldersByName(THUMB_FOLDER);
      const folder = it.hasNext() ? it.next() : DriveApp.createFolder(THUMB_FOLDER);
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', d.id + '.jpg'));
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      thumb = 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1600';
    }
    const vals = [d.id, title, year, description, thumb, new Date()];
    if (row) s.getRange(row, 1, 1, 6).setValues([vals]); else s.appendRow(vals);
    return json_({ ok: true, video: { id: d.id, title, year, description, thumbnail: thumb } });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally { lock.releaseLock(); }
}
