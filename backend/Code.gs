/**
 * Grover Family Theater - edit backend.
 * Setup: create a Google Sheet -> Extensions > Apps Script -> paste this file ->
 * change PASSCODE below -> Deploy > New deployment > type "Web app"
 * (Execute as: Me, Who has access: Anyone) -> authorize -> copy the Web app URL
 * into config.js as EDIT_URL.
 */
const PASSCODE = 'CHANGE-ME';              // the family passcode
const SHEET_NAME = 'videos';
const COMMENTS_SHEET = 'comments';
const THUMB_FOLDER = 'Grover Family Theater thumbnails';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET_NAME);
  if (!s) { s = ss.insertSheet(SHEET_NAME); s.appendRow(['id', 'title', 'year', 'description', 'thumbnail', 'updated']); }
  return s;
}
function commentsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(COMMENTS_SHEET);
  if (!s) { s = ss.insertSheet(COMMENTS_SHEET); s.appendRow(['video', 'name', 'text', 'time']); }
  return s;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() {
  const v = sheet_().getDataRange().getValues(); v.shift();
  const c = commentsSheet_().getDataRange().getValues(); c.shift();
  return json_({
    videos: v.filter(r => r[0]).map(r => ({ id: r[0], title: r[1], year: r[2], description: r[3], thumbnail: r[4] })),
    comments: c.filter(r => r[0]).map(r => ({ video: r[0], name: r[1], text: r[2], time: r[3] }))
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
      const now = new Date();
      commentsSheet_().appendRow([d.video, name, text, now]);
      return json_({ ok: true, comment: { video: d.video, name, text, time: now } });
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
