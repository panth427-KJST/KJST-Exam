/**
 * ============================================================
 *  Util.js — ฟังก์ชันช่วยอ่าน/เขียนชีตด้วยชื่อหัวคอลัมน์
 * ============================================================
 */

/**
 * อ่านทั้งชีตเป็น array ของ object { หัวคอลัมน์: ค่า }
 * แถวที่คอลัมน์แรกว่างจะถูกข้าม และแต่ละ object มี _row = เลขแถวในชีต
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @return {Object[]}
 */
function readTable_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(h => String(h).trim());
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row[0] === '' || row[0] === null) continue;
    const obj = { _row: i + 1 };
    headers.forEach((h, j) => { if (h) obj[h] = row[j]; });
    out.push(obj);
  }
  return out;
}

/**
 * คืนตำแหน่งคอลัมน์ (เริ่ม 1) จากชื่อหัว ถ้าไม่พบจะ throw
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {string} header
 * @return {number}
 */
function colOf_(sheet, header) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const idx = headers.indexOf(header);
  if (idx < 0) throw new Error('ไม่พบคอลัมน์ "' + header + '" ในชีต ' + sheet.getName());
  return idx + 1;
}

/**
 * เพิ่มแถวจาก object โดยจับคู่กับหัวคอลัมน์ (คอลัมน์ที่ไม่มีใน object จะว่าง)
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {Object} obj
 */
function appendObject_(sheet, obj) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
  sheet.appendRow(headers.map(h => (h in obj ? obj[h] : '')));
}

/**
 * เขียนค่าในชีตแบบ key-value (เช่น Settings) — ถ้าไม่มี key จะเพิ่มแถวใหม่
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {Object} pairs { key: value }
 */
function setKeyValues_(sheet, pairs) {
  const rows = readTable_(sheet);
  const valueCol = colOf_(sheet, 'ค่า');
  Object.keys(pairs).forEach(k => {
    const hit = rows.find(r => r['key'] === k);
    if (hit) sheet.getRange(hit._row, valueCol).setValue(pairs[k]);
    else appendObject_(sheet, { key: k, 'ค่า': pairs[k] });
  });
}

/** อ่านชีต key-value เป็น object */
function getKeyValues_(sheet) {
  const out = {};
  readTable_(sheet).forEach(r => { out[r['key']] = String(r['ค่า'] || '').trim(); });
  return out;
}

/** เวลาปัจจุบันเป็นข้อความ (เขตเวลาไทย) */
function nowText_() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
}

/** อีเมลของผู้ใช้ที่กำลังใช้งาน */
function currentEmail_() {
  if (typeof REQ_ !== 'undefined' && REQ_) return String(REQ_.email || '').toLowerCase(); // คำขอจากเว็บแอป
  return String(Session.getActiveUser().getEmail() || '').toLowerCase();
}

/** แจ้งเตือนมุมขวาล่าง (ไม่ error ถ้าไม่มี UI เช่นตอนรันจาก trigger) */
function toast_(msg, title) {
  if (typeof REQ_ !== 'undefined' && REQ_) { (REQ_._msgs = REQ_._msgs || []).push(String(msg)); return; }
  try { SpreadsheetApp.getActiveSpreadsheet().toast(msg, title || APP.NAME, 6); } catch (e) { console.log(msg); }
}

/** กล่องข้อความแจ้งผล (ไม่ error ถ้าไม่มี UI) */
function alert_(msg) {
  if (typeof REQ_ !== 'undefined' && REQ_) { (REQ_._msgs = REQ_._msgs || []).push(String(msg)); return; } // เว็บแอป: เก็บไว้ส่งกลับ
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}
