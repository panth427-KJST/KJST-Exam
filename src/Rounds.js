/**
 * ============================================================
 *  Rounds.js — ขั้น ① สร้างรอบสอบใหม่จากแม่แบบ
 * ============================================================
 *  roundId
 *    ภายใน (INT): {ปีการศึกษา}-T{ภาคเรียน}-{MID|FINAL}   เช่น 2569-T2-MID
 *    ภายนอก (EXT): {ปี}-{รหัสย่อ}                         เช่น 2570-ENTRY-M1
 * ============================================================
 */

/** เมนู: เปิดหน้าต่างสร้างรอบสอบ */
function showCreateRoundDialog() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const html = HtmlService.createHtmlOutputFromFile('DialogCreateRound')
    .setWidth(520).setHeight(640);
  SpreadsheetApp.getUi().showModalDialog(html, 'สร้างรอบสอบใหม่');
}

/** ใช้ใน dialog: ค่าเริ่มต้นของฟอร์ม */
function getCreateRoundDefaults() {
  const user = requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const now = new Date();
  const thYear = now.getFullYear() + 543;
  // ปีการศึกษาไทย: พ.ค.–มี.ค. → ม.ค.–เม.ย. ยังเป็นปีการศึกษาก่อนหน้า
  const acadYear = now.getMonth() < 4 ? thYear - 1 : thYear;
  const term = (now.getMonth() >= 4 && now.getMonth() <= 9) ? '1' : '2';
  return { year: String(acadYear), term: term, isAdmin: user.role === ROLES.ADMIN, extYear: String(thYear + 1) };
}

/**
 * สร้างรอบสอบใหม่ (เรียกจาก dialog)
 * @param {Object} f { type, year, term, kind, slug, name, examCode, levels }
 * @return {{roundId:string, url:string, name:string}}
 */
function createRound(f) {
  const user = requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const type = String(f.type || '').toUpperCase();
  if (type !== 'INT' && type !== 'EXT') throw new Error('กรุณาเลือกประเภทรอบสอบ');

  const year = String(f.year || '').trim();
  if (!/^25\d{2}$/.test(year)) throw new Error('ปีต้องเป็นปี พ.ศ. 4 หลัก เช่น 2569');

  let roundId, name, examCode = '';
  if (type === 'INT') {
    const term = String(f.term || '').trim();
    const kind = String(f.kind || '').toUpperCase();
    if (['1', '2'].indexOf(term) < 0) throw new Error('ภาคเรียนต้องเป็น 1 หรือ 2');
    if (['MID', 'FINAL'].indexOf(kind) < 0) throw new Error('กรุณาเลือกกลางภาคหรือปลายภาค');
    roundId = year + '-T' + term + '-' + kind;
    name = String(f.name || '').trim() || ((kind === 'MID' ? 'สอบกลางภาค ' : 'สอบปลายภาค ') + term + '/' + year);
  } else {
    const slug = String(f.slug || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(slug)) throw new Error('รหัสย่อใช้ A–Z, 0–9 และ - ได้ 2–20 ตัว เช่น ENTRY-M1');
    roundId = year + '-' + slug;
    name = String(f.name || '').trim();
    if (!name) throw new Error('กรุณาตั้งชื่อรอบสอบ');
    examCode = String(f.examCode || '').trim();
    if (user.role !== ROLES.ADMIN) throw new Error('รหัสการสอบของรอบภายนอกต้องกำหนดโดยแอดมิน');
    if (!/^\d{2}$/.test(examCode)) throw new Error('รหัสการสอบต้องเป็นตัวเลข 2 หลัก');
  }
  const levels = String(f.levels || '').split(',').map(s => s.trim()).filter(Boolean).join(',');

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('มีผู้ใช้อื่นกำลังสร้างรอบสอบ กรุณาลองใหม่อีกครั้ง');
  try {
    const roundsSheet = getMaster_().getSheetByName('Rounds');
    const rounds = readTable_(roundsSheet);
    if (rounds.some(r => String(r['roundId']) === roundId)) throw new Error('มีรอบ ' + roundId + ' อยู่แล้ว');
    if (examCode) {
      const clash = rounds.find(r => String(r['รหัสการสอบ']) === examCode && r['สถานะ'] !== STATUS.CLOSED);
      if (clash) throw new Error('รหัสการสอบ ' + examCode + ' ใช้อยู่ในรอบ ' + clash['roundId'] + ' ที่ยังไม่ปิด');
    }

    // คัดลอกแม่แบบไปไว้ในโฟลเดอร์ Rounds
    const tplId = getConfig(type === 'INT' ? 'TEMPLATE_INT_ID' : 'TEMPLATE_EXT_ID');
    const roundsFolder = DriveApp.getFolderById(getConfig('ROUNDS_FOLDER_ID'));
    const file = DriveApp.getFileById(tplId).makeCopy(roundId + ' ' + name, roundsFolder);
    const reportFolder = DriveApp.getFolderById(getConfig('REPORTS_FOLDER_ID')).createFolder(roundId);
    // ให้เจ้าของระบบเป็นเจ้าของไฟล์เสมอ แม้งานวัดผลเป็นคนสร้าง
    [file, reportFolder].forEach(item => {
      if (user.email !== SYSTEM_OWNER) {
        try { item.setOwner(SYSTEM_OWNER); } catch (e) { console.warn('โอนเจ้าของไม่ได้: ' + e.message); }
      }
    });

    // ตั้งค่าในไฟล์รอบสอบ
    const ss = SpreadsheetApp.openById(file.getId());
    const kv = {
      MASTER_ID: getMaster_().getId(), ROUND_ID: roundId, ROUND_NAME: name, ROUND_TYPE: type,
      STATUS: STATUS.DRAFT, VERSION: '0', LEVELS: levels,
    };
    if (type === 'EXT') kv.EXAM_CODE = examCode;
    setKeyValues_(ss.getSheetByName('Settings'), kv);
    writeDashboardHeader_(ss, { roundId: roundId, name: name, type: type, user: user.email });

    // ลงทะเบียนในไฟล์ Master
    appendObject_(roundsSheet, {
      roundId: roundId, 'ชื่อรอบ': name, 'ประเภท': type, 'ปีการศึกษา': year,
      'ภาคเรียน': type === 'INT' ? String(f.term) : '', 'รหัสการสอบ': examCode,
      fileId: file.getId(), folderId: reportFolder.getId(), 'สถานะ': STATUS.DRAFT, 'ฉบับที่': 0,
      'สร้างเมื่อ': nowText_(), 'สร้างโดย': user.email,
    });
    linkRoundName_(roundsSheet, roundId, file.getUrl());

    shareRoundFile_(file, roundId);
    logAction_(roundId, 'CREATE_ROUND', name + ' (' + type + ')');
    return { roundId: roundId, url: file.getUrl(), name: name };
  } finally {
    lock.releaseLock();
  }
}

/** ทำชื่อรอบในชีต Rounds ให้เป็นลิงก์ไปยังไฟล์รอบสอบ */
function linkRoundName_(sheet, roundId, url) {
  const row = readTable_(sheet).find(r => String(r['roundId']) === roundId);
  if (!row) return;
  const cell = sheet.getRange(row._row, colOf_(sheet, 'ชื่อรอบ'));
  cell.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(String(cell.getValue())).setLinkUrl(url).build());
}

/** เขียนส่วนหัวของชีต Dashboard (ตัวเลขสรุปและเช็กลิสต์จะเพิ่มในขั้นถัดไป) */
function writeDashboardHeader_(ss, info) {
  const sh = ss.getSheetByName('Dashboard');
  const rows = [
    ['รหัสรอบ', info.roundId],
    ['ชื่อรอบ', info.name],
    ['ประเภท', info.type === 'INT' ? 'ภายใน (กลางภาค/ปลายภาค)' : 'ภายนอก'],
    ['สถานะ', STATUS_TH.DRAFT],
    ['สร้างเมื่อ', nowText_()],
    ['สร้างโดย', info.user],
  ];
  sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 2).clearContent();
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  sh.getRange(2, 1, rows.length, 1).setFontWeight('bold');
}
