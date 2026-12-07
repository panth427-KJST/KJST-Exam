/**
 * ============================================================
 *  Setup.js — ติดตั้ง/ตรวจโครงสร้างชีตทุกไฟล์ตาม Schema.js
 * ============================================================
 *  รันซ้ำได้ทุกเมื่อ (idempotent):
 *    - สร้างชีตที่ยังไม่มี และเรียงลำดับแท็บตาม Schema
 *    - ใส่หัวคอลัมน์ถ้าแถว 1 ว่าง (ถ้ามีหัวอยู่แล้วแต่ไม่ตรง จะรายงาน ไม่เขียนทับ)
 *    - ใส่ข้อมูลเริ่มต้น (seed) เฉพาะชีตที่ยังไม่มีข้อมูล
 *    - ตั้งรูปแบบหัว, dropdown, คอลัมน์ข้อความ, สูตร, ความกว้าง, การป้องกัน
 * ============================================================
 */

const PROTECT_TAG = 'KJST-Exam';

/** เมนู: ติดตั้ง/ตรวจโครงสร้างระบบ (แอดมินเท่านั้น) */
function setupSystem() {
  bootstrapGuard_();
  const report = [];
  const admins = adminEmails_();
  systemFiles_().forEach(f => {
    const ss = SpreadsheetApp.openById(getConfig(f.key) || DEFAULT_IDS[f.key]);
    report.push('■ ' + f.label);
    setupSpreadsheet_(ss, f.sheets, admins).forEach(line => report.push('   ' + line));
  });
  if (currentEmail_() === SYSTEM_OWNER) report.push(ensureJobTrigger_());
  logAction_('', 'SETUP_SYSTEM', 'ติดตั้ง/ตรวจโครงสร้าง ' + systemFiles_().length + ' ไฟล์');
  alert_('ติดตั้ง/ตรวจโครงสร้างเสร็จ\n\n' + report.join('\n'));
}

/**
 * ครั้งแรกที่ยังไม่มีชีต Users ให้เจ้าของระบบรันได้
 * หลังจากนั้นต้องเป็น ADMIN
 */
function bootstrapGuard_() {
  const users = getMaster_().getSheetByName('Users');
  if (!users || users.getLastRow() < 2) {
    const email = currentEmail_();
    if (email !== SYSTEM_OWNER) throw new Error('การติดตั้งครั้งแรกต้องทำโดย ' + SYSTEM_OWNER);
    return;
  }
  requireRole_([ROLES.ADMIN]);
}

/** อีเมลแอดมินจากชีต Users (ถ้ายังไม่มีชีต ใช้บัญชีเจ้าของระบบ) */
function adminEmails_() {
  const sh = getMaster_().getSheetByName('Users');
  if (!sh || sh.getLastRow() < 2) return [SYSTEM_OWNER];
  return usersByRole_().ADMIN.map(u => u.email);
}

/**
 * สร้าง/ตรวจโครงสร้างของ spreadsheet หนึ่งไฟล์
 * @return {string[]} รายงานผล
 */
function setupSpreadsheet_(ss, sheetDefs, admins) {
  const lines = [];
  const names = Object.keys(sheetDefs);

  // ชีตเริ่มต้นของไฟล์ใหม่ (Sheet1/ชีต1) ที่ว่างอยู่ → เปลี่ยนชื่อเป็นชีตแรกของ Schema
  const first = ss.getSheets()[0];
  if (!ss.getSheetByName(names[0]) && first.getLastRow() === 0 && names.indexOf(first.getName()) < 0) {
    first.setName(names[0]);
  }

  names.forEach(name => {
    const def = sheetDefs[name];
    let sh = ss.getSheetByName(name);
    if (!sh) { sh = ss.insertSheet(name); lines.push('+ สร้างชีต ' + name); }
    lines.push.apply(lines, setupSheet_(sh, def, admins));
  });

  // เรียงแท็บตาม Schema
  names.forEach((name, i) => {
    const sh = ss.getSheetByName(name);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(i + 1);
  });

  // ลบชีตเริ่มต้นที่ว่างและไม่อยู่ใน Schema
  ss.getSheets().forEach(sh => {
    if (names.indexOf(sh.getName()) < 0 && sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      lines.push('- ลบชีตว่าง ' + sh.getName());
      ss.deleteSheet(sh);
    }
  });
  ss.setActiveSheet(ss.getSheetByName(names[0]));
  return lines.length ? lines : ['✓ โครงสร้างครบ'];
}

/** ตั้งค่าชีตหนึ่งชีตตาม def */
function setupSheet_(sh, def, admins) {
  const lines = [];
  const hdr = def.headers;
  const n = hdr.length;

  // หัวคอลัมน์
  const current = sh.getLastColumn() > 0
    ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), n)).getValues()[0].map(v => String(v).trim())
    : [];
  const empty = current.every(v => v === '');
  if (empty) {
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    sh.getRange(1, 1, 1, n).setValues([hdr]);
  } else {
    const diff = hdr.filter((h, j) => current[j] !== h);
    if (diff.length && sh.getLastRow() <= 1) {
      // ชีตยังไม่มีข้อมูล → เปลี่ยนหัวตาม Schema ได้อย่างปลอดภัย
      sh.getRange(1, 1, 1, Math.max(current.length, n)).clearContent().clearDataValidations();
      if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
      sh.getRange(2, 1, sh.getMaxRows() - 1, sh.getMaxColumns()).clearDataValidations();
      sh.getRange(1, 1, 1, n).setValues([hdr]);
      lines.push('↻ ' + sh.getName() + ': ปรับหัวคอลัมน์ตาม Schema (ชีตยังว่าง)');
    } else if (diff.length) {
      lines.push('⚠ ' + sh.getName() + ': หัวคอลัมน์ไม่ตรง Schema (' + diff.join(', ') + ') — มีข้อมูลอยู่ ไม่ได้เขียนทับ');
    }
  }

  // รูปแบบทั้งชีตและหัว
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setFontFamily(FONT);
  sh.getRange(1, 1, 1, n)
    .setBackground(COLORS.NAVY).setFontColor(COLORS.WHITE).setFontWeight('bold')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 30);

  const maxRows = Math.max(sh.getMaxRows() - 1, 1);

  // คอลัมน์ข้อความ
  (def.text || []).forEach(h => {
    const j = hdr.indexOf(h) + 1;
    if (j > 0) sh.getRange(2, j, maxRows, 1).setNumberFormat('@');
  });

  // dropdown
  Object.keys(def.lists || {}).forEach(h => {
    const j = hdr.indexOf(h) + 1;
    if (j < 1) return;
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(def.lists[h], true).setAllowInvalid(false).build();
    sh.getRange(2, j, maxRows, 1).setDataValidation(rule);
  });

  // ข้อมูลเริ่มต้น
  if (def.seed && sh.getLastRow() < 2) {
    const rows = def.seed();
    if (rows.length) {
      sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
      lines.push('+ ' + sh.getName() + ': ใส่ข้อมูลเริ่มต้น ' + rows.length + ' แถว');
    }
  }

  // ชีต key-value: เพิ่ม key ที่ยังไม่มี (เช่น ค่าใหม่ที่เพิ่มใน Schema ภายหลัง)
  if (def.seed && def.addMissingKeys && sh.getLastRow() >= 2) {
    const have = readTable_(sh).map(r => String(r['key']));
    const missing = def.seed().filter(r => have.indexOf(r[0]) < 0);
    if (missing.length) {
      sh.getRange(sh.getLastRow() + 1, 1, missing.length, missing[0].length).setValues(missing);
      lines.push('+ ' + sh.getName() + ': เพิ่ม key ใหม่ ' + missing.map(r => r[0]).join(', '));
    }
  }

  // สูตร (ใส่เฉพาะเมื่อเซลล์แถว 2 ว่าง)
  Object.keys(def.formulas || {}).forEach(h => {
    const j = hdr.indexOf(h) + 1;
    if (j < 1) return;
    const cell = sh.getRange(2, j);
    if (!cell.getFormula() && cell.getValue() === '') cell.setFormula(def.formulas[h]);
    cell.setBackground(COLORS.SOFT);
  });

  // ความกว้างคอลัมน์
  hdr.forEach((h, j) => {
    const w = (def.widths && def.widths[h]) || 120;
    sh.setColumnWidth(j + 1, w);
  });

  // การป้องกัน (ลบของเดิมที่ระบบสร้าง แล้วสร้างใหม่)
  sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).forEach(p => {
    if (String(p.getDescription()).indexOf(PROTECT_TAG) === 0) p.remove();
  });
  if (def.protect === 'ADMIN') {
    const p = sh.protect().setDescription(PROTECT_TAG + ': แก้ได้เฉพาะแอดมิน');
    p.addEditors(admins);
    const keep = admins.concat([currentEmail_()]);
    p.getEditors().forEach(u => { if (keep.indexOf(u.getEmail().toLowerCase()) < 0) p.removeEditor(u); });
    if (p.canDomainEdit()) p.setDomainEdit(false);
  } else if (def.protect === 'WARN') {
    sh.protect().setDescription(PROTECT_TAG + ': เตือนก่อนแก้').setWarningOnly(true);
  }
  return lines;
}

/** เมนู: อัปเดตโครงสร้างไฟล์รอบสอบที่ยังไม่ปิด ให้ตรงกับแม่แบบล่าสุด (แอดมิน) */
function updateRoundFiles() {
  requireRole_([ROLES.ADMIN]);
  const admins = adminEmails_();
  const report = [];
  readTable_(getMaster_().getSheetByName('Rounds')).forEach(r => {
    if (!r['fileId'] || r['สถานะ'] === STATUS.CLOSED) return;
    const defs = r['ประเภท'] === 'EXT' ? sheetsTemplateExt_() : sheetsTemplateInt_();
    // Settings ของรอบมีค่าจริงอยู่แล้ว ไม่ใส่ seed ซ้ำ แต่เพิ่ม key ใหม่ได้
    defs.Settings.addMissingKeys = true;
    report.push('■ ' + r['roundId']);
    setupSpreadsheet_(SpreadsheetApp.openById(String(r['fileId'])), defs, admins).forEach(l => report.push('   ' + l));
  });
  logAction_('', 'UPDATE_ROUND_FILES', report.length + ' บรรทัด');
  alert_(report.length ? 'อัปเดตโครงสร้างไฟล์รอบสอบแล้ว\n\n' + report.join('\n') : 'ไม่มีรอบที่ต้องอัปเดต');
}
