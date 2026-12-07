/**
 * ============================================================
 *  Import.js — ดึงข้อมูลจากฐานข้อมูลกลาง
 * ============================================================
 *  importStaff_()     ข้อมูลบุคลากร (Staff_Master) → ProctorPool ในไฟล์ Master
 *  importStudents_()  ฐานข้อมูลนักเรียน (นักเรียนปัจจุบัน) → Examinees ของรอบภายใน
 *
 *  อ่านเฉพาะคอลัมน์ที่จำเป็น ไม่คัดลอก password_hash, salt, วันเกิด,
 *  เลขประจำตัวประชาชน หรือข้อมูลครอบครัวมาไว้ในระบบจัดสอบ
 * ============================================================
 */

/** เมนู: นำเข้ารายชื่อครูและบุคลากร (แอดมิน) */
function menuImportStaff() {
  requireRole_([ROLES.ADMIN]);
  alert_(submitJob_(JOB.IMPORT_STAFF, ''));
}

/** เมนู: ดึงรายชื่อนักเรียนเข้ารอบสอบภายใน (แอดมิน/งานวัดผล) */
function menuImportStudents() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const ui = SpreadsheetApp.getUi();
  const open = readTable_(getMaster_().getSheetByName('Rounds'))
    .filter(r => r['ประเภท'] === 'INT' && [STATUS.DRAFT, STATUS.EDITING].indexOf(r['สถานะ']) >= 0)
    .map(r => String(r['roundId']));
  if (!open.length) { alert_('ยังไม่มีรอบสอบภายในที่อยู่ในสถานะร่างหรือกำลังแก้ไข'); return; }
  const res = ui.prompt('ดึงรายชื่อนักเรียน', 'พิมพ์รหัสรอบสอบ\n\nรอบที่ดึงได้: ' + open.join(', '), ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const roundId = res.getResponseText().trim().toUpperCase();
  if (open.indexOf(roundId) < 0) { alert_('ไม่พบรอบ ' + roundId + ' ในรายการที่ดึงได้'); return; }
  alert_(submitJob_(JOB.IMPORT_STUDENTS, roundId));
}

/**
 * อ่านชีตต้นทางเป็น object เฉพาะคอลัมน์ที่ต้องการ (ใช้ค่าที่แสดง เพื่อคงเลข 0 นำหน้า)
 * @param {string} fileId
 * @param {string} sheetName
 * @param {string[]} wanted หัวคอลัมน์ที่ต้องการ
 */
function readSource_(fileId, sheetName, wanted) {
  const sh = SpreadsheetApp.openById(fileId).getSheetByName(sheetName);
  if (!sh) throw new Error('ไม่พบชีต "' + sheetName + '" ในไฟล์ต้นทาง');
  const lastRow = sh.getLastRow();
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => String(h).trim());
  const idx = {};
  wanted.forEach(h => {
    const i = headers.indexOf(h);
    if (i < 0) throw new Error('ไฟล์ต้นทางไม่มีคอลัมน์ "' + h + '"');
    idx[h] = i;
  });
  if (lastRow < 2) return [];
  const maxCol = Math.max.apply(null, wanted.map(h => idx[h])) + 1;
  return sh.getRange(2, 1, lastRow - 1, maxCol).getDisplayValues()
    .map(row => { const o = {}; wanted.forEach(h => { o[h] = String(row[idx[h]]).trim(); }); return o; })
    .filter(o => o[wanted[0]] !== '');
}

/** ข้อมูลบุคลากร → ProctorPool (คงค่า คุมสอบได้/เหตุยกเว้น ที่งานวัดผลแก้ไว้) */
function importStaff_() {
  const exclude = getConfig('STAFF_EXCLUDE_TYPES').split(',').map(s => s.trim()).filter(Boolean);
  const src = readSource_(getConfig('STAFF_DB_ID'), getConfig('STAFF_DB_SHEET'),
    ['staff_id', 'email', 'prefix', 'first_name', 'last_name', 'display_name', 'staff_type', 'subject_group', 'is_active']);

  const keep = src.filter(r => String(r.is_active).toUpperCase() === 'TRUE' && exclude.indexOf(r.staff_type) < 0);
  const keepIds = keep.map(r => r.staff_id);

  const sh = getMaster_().getSheetByName('ProctorPool');
  const hdr = SHEET_MASTER.ProctorPool.headers;
  const existing = {};
  readTable_(sh).forEach(r => { existing[String(r['teacherId'])] = r; });

  let added = 0, updated = 0, disabled = 0;
  const out = keep.map(r => {
    const old = existing[r.staff_id];
    const name = r.display_name || (r.prefix + r.first_name + ' ' + r.last_name).trim();
    if (old) updated++; else added++;
    return {
      teacherId: r.staff_id, 'ชื่อ-สกุล': name, 'กลุ่มสาระ': r.subject_group, email: r.email,
      'ประเภท': r.staff_type,
      'คุมสอบได้': old ? (old['คุมสอบได้'] || 'Y') : 'Y',
      'เหตุยกเว้น': old ? (old['เหตุยกเว้น'] || '') : '',
      'น้ำหนักภาระ (%)': old && old['น้ำหนักภาระ (%)'] !== '' && old['น้ำหนักภาระ (%)'] != null ? old['น้ำหนักภาระ (%)'] : 100,
    };
  });

  // คนที่เคยมีแต่ไม่อยู่ในรายการแล้ว: กรรมการภายนอกคงไว้ตามเดิม ที่เหลือปิดการคุมสอบ
  Object.keys(existing).forEach(id => {
    if (keepIds.indexOf(id) >= 0) return;
    const old = existing[id];
    const row = {};
    hdr.forEach(h => { row[h] = old[h] === undefined ? '' : old[h]; });
    if (old['ประเภท'] !== 'กรรมการภายนอก') {
      if (old['คุมสอบได้'] !== 'N') disabled++;
      row['คุมสอบได้'] = 'N';
      row['เหตุยกเว้น'] = 'ไม่อยู่ในรายชื่อบุคลากรที่ใช้งาน (' + nowText_().slice(0, 10) + ')';
    }
    out.push(row);
  });

  out.sort((a, b) => String(a.teacherId).localeCompare(String(b.teacherId)));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, hdr.length).clearContent();
  if (out.length) sh.getRange(2, 1, out.length, hdr.length).setValues(out.map(o => hdr.map(h => o[h])));

  return 'นำเข้าบุคลากร ' + keep.length + ' คน (ใหม่ ' + added + ', ปรับปรุง ' + updated +
    ', ปิดการคุมสอบ ' + disabled + ') · ยกเว้นประเภท: ' + (exclude.join(', ') || '-');
}

/** ฐานข้อมูลนักเรียน → Examinees ของรอบภายใน (คงค่า สอบ/หมายเหตุ ของคนเดิม) */
function importStudents_(roundId) {
  const round = readTable_(getMaster_().getSheetByName('Rounds')).find(r => String(r['roundId']) === roundId);
  if (!round) throw new Error('ไม่พบรอบ ' + roundId);
  if (round['ประเภท'] !== 'INT') throw new Error('ดึงรายชื่อนักเรียนได้เฉพาะรอบภายใน');
  if ([STATUS.DRAFT, STATUS.EDITING].indexOf(round['สถานะ']) < 0) throw new Error('รอบ ' + roundId + ' ไม่ได้อยู่ในสถานะที่แก้ไขได้');

  const ss = SpreadsheetApp.openById(String(round['fileId']));
  const settings = getKeyValues_(ss.getSheetByName('Settings'));
  const levels = String(settings.LEVELS || '').split(',').map(s => s.trim()).filter(Boolean);

  const src = readSource_(getConfig('STUDENT_DB_ID'), getConfig('STUDENT_DB_SHEET'),
    ['เลขประจำตัวนักเรียน', 'สถานะ', 'ระดับชั้น', 'ห้อง', 'ชั้น/ห้อง', 'เลขที่', 'คำนำหน้า', 'ชื่อ', 'นามสกุล'])
    .filter(r => r['สถานะ'] === 'กำลังศึกษา')
    .filter(r => !levels.length || levels.indexOf(r['ระดับชั้น']) >= 0);

  const sh = ss.getSheetByName('Examinees');
  const hdr = sheetsTemplateInt_().Examinees.headers;
  const old = {};
  readTable_(sh).forEach(r => { old[String(r['รหัสนักเรียน'])] = r; });

  const num = v => parseInt(v, 10) || 0;
  src.sort((a, b) =>
    num(a['ระดับชั้น'].replace('ม.', '')) - num(b['ระดับชั้น'].replace('ม.', '')) ||
    num(a['ห้อง']) - num(b['ห้อง']) || num(a['เลขที่']) - num(b['เลขที่']));

  let added = 0;
  const rows = src.map(r => {
    const id = r['เลขประจำตัวนักเรียน'];
    const o = old[id];
    if (!o) added++;
    return [id, r['คำนำหน้า'], r['ชื่อ'], r['นามสกุล'], r['ระดับชั้น'], r['ชั้น/ห้อง'], num(r['เลขที่']),
      o ? (o['สอบ'] || 'Y') : 'Y', o ? (o['หมายเหตุ'] || '') : ''];
  });
  const ids = rows.map(r => r[0]);
  const removed = Object.keys(old).filter(id => ids.indexOf(id) < 0);

  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, hdr.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, hdr.length).setValues(rows);

  const byLevel = {};
  rows.forEach(r => { byLevel[r[4]] = (byLevel[r[4]] || 0) + 1; });
  const seated = ss.getSheetByName('Seats').getLastRow() > 1;
  return 'ดึงนักเรียน ' + rows.length + ' คน (' + Object.keys(byLevel).map(k => k + ' ' + byLevel[k]).join(', ') + ')' +
    ' · ใหม่ ' + added + ' · ไม่อยู่ในฐานแล้ว ' + removed.length +
    (removed.length ? ' (' + removed.slice(0, 10).join(', ') + (removed.length > 10 ? ', …' : '') + ')' : '') +
    (seated ? ' · ⚠ รอบนี้จัดที่นั่งแล้ว ต้องจัดที่นั่งใหม่' : '');
}
