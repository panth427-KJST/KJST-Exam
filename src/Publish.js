/**
 * ============================================================
 *  Publish.js — ⑧ เผยแพร่ผลการจัดสอบ (แอดมินเท่านั้น · เผยแพร่แยกส่วนได้)
 * ============================================================
 *  ส่วน SCHEDULE → ไฟล์ KJST-Exam-Schedule-Public ชีต Pub_Schedule (ไม่มีข้อมูลรายบุคคล)
 *  ส่วน SEATS    → ไฟล์ KJST-Exam-Published ชีต Pub_Seats
 *                  หนึ่งแถวต่อนักเรียนต่อวิชา: วิชา วันเวลา ห้องสอบ เลขที่นั่ง (ไม่มีชื่อ — ระบบปลายทางมีชื่อจากฐานนักเรียนอยู่แล้ว)
 *                  ฉบับที่ 2 ขึ้นไป: เทียบกับฉบับก่อน แล้วเขียนรายการที่เปลี่ยนลง Pub_Changes
 *                  (KJST One ใช้แสดงแบนเนอร์ "ที่นั่งสอบของคุณมีการเปลี่ยนแปลง")
 *  ส่วน PROCTORS → ไฟล์ KJST-Exam-Published ชีต Pub_Proctors (หนึ่งแถวต่อคนต่อวัน)
 *                  และบันทึกสถิติภาระของรอบลง Master!ProctorStats (ใช้คิดภาระสะสมรอบถัดไป)
 *
 *  ทุกส่วนมีเลขฉบับของตัวเองใน Pub_Meta · เผยแพร่แล้วรอบเป็น PUBLISHED (ขั้น ③–⑤ แก้ไม่ได้)
 *  ต้องการแก้ → "ปลดล็อกรอบเพื่อแก้ไข" (EDITING) → แก้ → เผยแพร่ซ้ำ
 *  ระหว่าง EDITING ระบบปลายทางยังเห็นฉบับที่เผยแพร่ล่าสุดตามเดิม
 * ============================================================
 */

const PUB_PART = { SCHEDULE: 'ตารางสอบ', SEATS: 'ที่นั่งสอบ', PROCTORS: 'กรรมการกำกับห้องสอบ' };

/* ---------------- เมนู ---------------- */
function menuPublishSchedule() { publishPart_('SCHEDULE'); }
function menuPublishSeats() { publishPart_('SEATS'); }
function menuPublishProctors() { publishPart_('PROCTORS'); }

/** เมนู: ปลดล็อกรอบที่เผยแพร่แล้วเพื่อแก้ไข (PUBLISHED → EDITING) */
function menuUnlockRound() {
  requireRole_([ROLES.ADMIN]);
  const roundId = pickRound_('ปลดล็อกรอบเพื่อแก้ไข', r => r['สถานะ'] === STATUS.PUBLISHED);
  if (!roundId) return;
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('ปลดล็อกรอบ ' + roundId,
    'งานวัดผลจะแก้ไขรายชื่อผู้สอบ/ห้องสอบ/ที่นั่งได้อีกครั้ง\n' +
    'ระบบอื่น (เช่น KJST One) ยังเห็นฉบับที่เผยแพร่ล่าสุดจนกว่าจะเผยแพร่ซ้ำ\nดำเนินการต่อ?', ui.ButtonSet.OK_CANCEL);
  if (ok !== ui.Button.OK) return;
  alert_(unlockRound_(roundId));
}

/** ปลดล็อกรอบ (ใช้ทั้งเมนูและเว็บแอป) */
function unlockRound_(roundId) {
  requireRole_([ROLES.ADMIN]);
  const round = pubRound_(roundId);
  if (round['สถานะ'] !== STATUS.PUBLISHED) throw new Error('ปลดล็อกได้เฉพาะรอบที่เผยแพร่แล้ว (รอบ ' + roundId + ' อยู่ในสถานะ ' + (STATUS_TH[round['สถานะ']] || round['สถานะ']) + ')');
  pubSetRoundStatus_(roundId, STATUS.EDITING, {});
  logAction_(roundId, 'UNLOCK', 'PUBLISHED → EDITING');
  return 'ปลดล็อกรอบ ' + roundId + ' แล้ว (สถานะ: ' + STATUS_TH.EDITING + ')';
}

/** สถานะรอบที่เผยแพร่ได้ */
const PUB_OK_STATUS = [STATUS.DRAFT, STATUS.READY, STATUS.PUBLISHED, STATUS.EDITING];

/**
 * เผยแพร่ส่วนหนึ่งของรอบ (เมนูในชีต)
 * @param {'SCHEDULE'|'SEATS'|'PROCTORS'} part
 */
function publishPart_(part) {
  requireRole_([ROLES.ADMIN]);
  const roundId = pickRound_('เผยแพร่' + PUB_PART[part], r => PUB_OK_STATUS.indexOf(r['สถานะ']) >= 0);
  if (!roundId) return;
  const c = pubPrepare_(roundId, part);
  if (c.prep.errors.length) {
    alert_('ยังเผยแพร่' + PUB_PART[part] + 'ไม่ได้:\n\n• ' + c.prep.errors.slice(0, 15).join('\n• ') +
      (c.prep.errors.length > 15 ? '\n… และอีก ' + (c.prep.errors.length - 15) + ' รายการ' : ''));
    return;
  }
  const ui = SpreadsheetApp.getUi();
  const msg = 'รอบ ' + roundId + ' · ' + PUB_PART[part] + ' ฉบับที่ ' + c.version + '\n\n' + c.prep.summary +
    (c.prep.warnings.length ? '\n\n⚠ ข้อควรตรวจ:\n• ' + c.prep.warnings.slice(0, 10).join('\n• ') : '') +
    '\n\nเมื่อเผยแพร่แล้ว ระบบอื่นจะเห็นข้อมูลนี้ทันที ดำเนินการต่อ?';
  if (ui.alert('ยืนยันเผยแพร่' + PUB_PART[part], msg, ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  alert_(pubCommit_(c));
}

/**
 * เตรียมข้อมูลเผยแพร่ (ยังไม่เขียน) — ใช้ทั้งเมนูและเว็บแอป
 * @return {{roundId, part, round, prep:{errors,warnings,summary}, version:number}}
 */
function pubPrepare_(roundId, part) {
  requireRole_([ROLES.ADMIN]);
  if (!PUB_PART[part]) throw new Error('ไม่รู้จักส่วนที่จะเผยแพร่: ' + part);
  const round = pubRound_(roundId);
  if (PUB_OK_STATUS.indexOf(round['สถานะ']) < 0) throw new Error('รอบ ' + roundId + ' อยู่ในสถานะ ' + (STATUS_TH[round['สถานะ']] || round['สถานะ']) + ' เผยแพร่ไม่ได้');
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  const prep = part === 'SEATS' ? pubPrepareSeats_(ss, round) : part === 'PROCTORS' ? pubPrepareProctors_(ss, round) : pubPrepareSchedule_(ss, round);
  const meta = pubMeta_(roundId, part);
  const version = (Number(meta && meta['ฉบับที่']) || 0) + 1;
  return { roundId: roundId, part: part, round: round, prep: prep, version: version };
}

/** เขียนข้อมูลที่เตรียมไว้ลงไฟล์เผยแพร่ คืนข้อความผล */
function pubCommit_(c) {
  if (c.prep.errors.length) throw new Error('ยังเผยแพร่' + PUB_PART[c.part] + 'ไม่ได้: ' + c.prep.errors.slice(0, 5).join(' · '));
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const part = c.part, roundId = c.roundId;
    const res = part === 'SEATS' ? pubWriteSeats_(c.round, c.prep, c.version)
      : part === 'PROCTORS' ? pubWriteProctors_(c.round, c.prep, c.version) : pubWriteSchedule_(c.round, c.prep, c.version);
    pubUpsertMeta_(c.round, part, c.version, res.count, res.note);
    pubSetRoundStatus_(roundId, STATUS.PUBLISHED, { version: c.version, part: part });
    logAction_(roundId, 'PUBLISH_' + part, 'ฉบับที่ ' + c.version + ' · ' + res.count + ' รายการ' + (res.note ? ' · ' + res.note : ''));
    return 'เผยแพร่' + PUB_PART[part] + ' รอบ ' + roundId + ' ฉบับที่ ' + c.version + ' แล้ว\n' +
      res.count + ' รายการ' + (res.note ? '\n' + res.note : '');
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- ส่วนตารางสอบ ---------------- */

function pubPrepareSchedule_(ss, round) {
  const errors = [], warnings = [];
  const rows = readTable_(ss.getSheetByName('Schedule')).filter(r => r['ประเภท'] === 'สอบ' || r['ประเภท'] === 'พัก');
  if (!rows.some(r => r['ประเภท'] === 'สอบ')) errors.push('ชีต Schedule ยังไม่มีรายวิชาสอบ');
  rows.forEach(r => {
    if (!r['วันที่'] || !r['เริ่ม'] || !r['สิ้นสุด']) errors.push(r['examId'] + ': วันที่/เวลาไม่ครบ');
  });
  const exams = rows.filter(r => r['ประเภท'] === 'สอบ').length;
  return { errors: errors, warnings: warnings, rows: rows,
    summary: 'วิชาสอบ ' + exams + ' รายการ · ช่วงพัก ' + (rows.length - exams) + ' รายการ' };
}

function pubWriteSchedule_(round, prep, version) {
  const ss = SpreadsheetApp.openById(getConfig('PUBLIC_SCHEDULE_ID'));
  const sh = ss.getSheetByName('Pub_Schedule');
  const H = SHEET_PUBLIC.Pub_Schedule.headers;
  const roundId = String(round['roundId']);
  const out = prep.rows.map(r => {
    const o = { roundId: roundId, 'ชื่อรอบ': round['ชื่อรอบ'], 'ฉบับที่': version };
    ['examId', 'ประเภท', 'วันที่', 'ระดับชั้น', 'เริ่ม', 'สิ้นสุด', 'นาที', 'รหัสวิชา', 'ชื่อวิชา', 'ผู้สอบ', 'ห้องเรียน', 'หมายเหตุ']
      .forEach(k => { o[k] = r[k] == null ? '' : r[k]; });
    return H.map(h => (h in o ? o[h] : ''));
  });
  pubReplaceRoundRows_(sh, H, roundId, out);
  return { count: out.length, note: '' };
}

/* ---------------- ส่วนที่นั่งสอบ ---------------- */

function pubPrepareSeats_(ss, round) {
  const errors = [], warnings = [];
  ['ExamTakers', 'SeatLayouts', 'Seats', 'ExamRooms'].forEach(n => { if (!ss.getSheetByName(n)) errors.push('ไม่พบชีต ' + n); });
  if (errors.length) return { errors: errors, warnings: warnings };

  const exams = readTable_(ss.getSheetByName('Schedule')).filter(r => r['ประเภท'] === 'สอบ');
  const takers = readTable_(ss.getSheetByName('ExamTakers'));
  if (!takers.length) errors.push('ยังไม่มีรายชื่อผู้เข้าสอบ (เมนู ③)');
  const stale = seatStaleTakers_(exams, takers);
  if (stale.length) errors.push('ExamTakers ไม่ตรงกับตารางสอบ (' + stale.slice(0, 5).join(', ') + ') — รันเมนู ③ แล้ว ⑤ ใหม่');

  // examId → ผัง
  const exam2layout = {};
  readTable_(ss.getSheetByName('SeatLayouts')).forEach(L => {
    String(L['examId'] || '').split(',').map(s => s.trim()).filter(Boolean).forEach(id => { exam2layout[id] = String(L['ผัง']); });
  });
  if (!Object.keys(exam2layout).length) errors.push('ยังไม่ได้จัดที่นั่ง (เมนู ⑤)');

  // ผัง|รหัส → ที่นั่ง
  const seat = {};
  readTable_(ss.getSheetByName('Seats')).forEach(s => { seat[String(s['ผัง']) + '|' + String(s['รหัสผู้สอบ'])] = s; });
  const zone = {};
  readTable_(ss.getSheetByName('ExamRooms')).forEach(r => { zone[('0' + String(r['ห้องสอบที่']).trim()).slice(-2)] = String(r['โซน'] || ''); });
  const examById = {};
  exams.forEach(x => { examById[String(x['examId'])] = x; });

  const rows = [];
  const noLayout = {}, noSeat = [];
  takers.forEach(t => {
    const examId = String(t['examId']);
    const L = exam2layout[examId];
    if (!L) { noLayout[examId] = 1; return; }
    const s = seat[L + '|' + String(t['รหัสผู้สอบ'])];
    if (!s) { noSeat.push(t['รหัสผู้สอบ'] + ' ' + t['ชื่อ-สกุล'] + ' (' + examId + ')'); return; }
    const x = examById[examId] || {};
    const no = ('0' + String(s['ห้องสอบที่']).trim()).slice(-2);
    rows.push({
      'รหัสนักเรียน': String(t['รหัสผู้สอบ']), 'ระดับชั้น': t['ระดับ/กลุ่ม'], 'ห้องเรียน': t['ห้องเรียน'], 'เลขที่': t['เลขที่'],
      examId: examId, 'รหัสวิชา': t['รหัสวิชา'], 'ชื่อวิชา': x['ชื่อวิชา'] || '', 'วันที่': t['วันที่'], 'เริ่ม': t['เริ่ม'], 'สิ้นสุด': t['สิ้นสุด'],
      'ห้องสอบที่': no, 'ชื่อห้องสอบ': s['ชื่อห้อง'], 'โซน': zone[no] || '', 'แถว': s['แถว'], 'ลำดับในแถว': s['ลำดับในแถว'],
      'เลขที่นั่ง': String(s['เลขที่นั่ง']), 'ผัง': L,
    });
  });
  const nl = Object.keys(noLayout);
  if (nl.length) errors.push('วิชาที่ยังไม่มีผังที่นั่ง: ' + nl.join(', ') + ' — รันเมนู ⑤ ใหม่');
  if (noSeat.length) errors.push('ผู้สอบที่ยังไม่มีที่นั่ง ' + noSeat.length + ' รายการ เช่น ' + noSeat.slice(0, 3).join(', ') + ' — รันเมนู ⑤ ใหม่');

  // ข้อควรตรวจจากขั้นจัดที่นั่ง
  const ck = ss.getSheetByName('Checks');
  if (ck) readTable_(ck).filter(r => r['ขั้น'] === SEAT_STEP && String(r['รายการ']).indexOf('ยกแถวเฉลี่ย') < 0)
    .forEach(r => warnings.push(r['รายการ'] + ' ' + r['รายละเอียด']));

  const students = {};
  rows.forEach(r => { students[r['รหัสนักเรียน']] = 1; });
  return { errors: errors, warnings: warnings, rows: rows,
    summary: 'นักเรียน ' + Object.keys(students).length + ' คน · ' + rows.length + ' รายการ (คน × วิชา)' };
}

function pubWriteSeats_(round, prep, version) {
  const ss = SpreadsheetApp.openById(getConfig('PUBLISHED_ID'));
  const sh = ss.getSheetByName('Pub_Seats');
  const H = SHEET_PUBLISHED.Pub_Seats.headers;
  const roundId = String(round['roundId']);
  const now = nowText_();

  // ฉบับก่อนหน้าของรอบนี้ (ไว้เทียบ)
  const prev = {};
  readTable_(sh).filter(r => String(r['roundId']) === roundId)
    .forEach(r => { prev[String(r['รหัสนักเรียน']) + '|' + String(r['examId'])] = r; });
  const hadPrev = Object.keys(prev).length > 0;

  const out = prep.rows.map(r => {
    const o = Object.assign({ roundId: roundId, 'ฉบับที่': version }, r);
    return H.map(h => (h in o ? o[h] : ''));
  });

  // รายการเปลี่ยนแปลง
  const changes = [];
  if (hadPrev) {
    const seen = {};
    const where = r => r['วันที่'] + ' ' + r['เริ่ม'] + ' ห้องสอบที่ ' + r['ห้องสอบที่'] + ' (' + r['ชื่อห้องสอบ'] + ') ที่นั่ง ' + r['เลขที่นั่ง'];
    const add = (r, type, before, after) => changes.push([roundId, version, now, r['รหัสนักเรียน'], r['ห้องเรียน'], r['examId'],
      r['รหัสวิชา'], r['วันที่'], r['เริ่ม'], type, before, after]);
    prep.rows.forEach(r => {
      const k = r['รหัสนักเรียน'] + '|' + r['examId'];
      seen[k] = 1;
      const p = prev[k];
      if (!p) { add(r, 'เพิ่มวิชาสอบ', '', where(r)); return; }
      const timeChanged = String(p['วันที่']) !== String(r['วันที่']) || String(p['เริ่ม']) !== String(r['เริ่ม']);
      const seatChanged = String(p['เลขที่นั่ง']) !== String(r['เลขที่นั่ง']);
      if (timeChanged || seatChanged) add(r, timeChanged ? 'เปลี่ยนเวลาสอบ' : 'ย้ายที่นั่ง', where(p), where(r));
    });
    Object.keys(prev).forEach(k => { if (!seen[k]) { const p = prev[k]; add(p, 'ยกเลิกวิชาสอบ', where(p), ''); } });
  }

  pubReplaceRoundRows_(sh, H, roundId, out);
  if (changes.length) {
    const ch = ss.getSheetByName('Pub_Changes');
    ch.getRange(ch.getLastRow() + 1, 1, changes.length, changes[0].length).setValues(changes);
  }
  const people = {};
  changes.forEach(c => { people[c[3]] = 1; });
  return { count: out.length,
    note: hadPrev ? ('เปลี่ยนจากฉบับก่อน ' + changes.length + ' รายการ · นักเรียนที่ได้รับผลกระทบ ' + Object.keys(people).length + ' คน') : '' };
}

/* ---------------- ส่วนกรรมการกำกับห้องสอบ ---------------- */

function pubPrepareProctors_(ss, round) {
  const errors = [], warnings = [];
  if (!ss.getSheetByName('ProctorAssign')) return { errors: ['ไม่พบชีต ProctorAssign'], warnings: warnings };
  const ctx = prContext_(String(round['roundId']), ss);
  prSummarize_(ss, ctx);   // ตรวจล่าสุด + เขียน ProctorSummary
  readTable_(ss.getSheetByName('Checks')).filter(r => r['ขั้น'] === PROCTOR_STEP)
    .forEach(r => errors.push(r['ระดับ'] + ' ' + r['รายการ'] + ' ' + r['รายละเอียด']));
  const assign = readTable_(ss.getSheetByName('ProctorAssign')).filter(r => r['วันที่']);
  if (!assign.length) errors.push('ยังไม่ได้จัดกรรมการ (เมนู ⑦)');

  const rows = [], stats = {};
  assign.forEach(r => {
    const d = String(r['วันที่']);
    const role = String(r['หน้าที่'] || 'คุมห้อง');
    const t = ctx.dayTime[d] || { s: '', e: '' };
    const no = r['ห้องสอบที่'] ? ('0' + String(r['ห้องสอบที่'])).slice(-2) : '';
    [['teacherId 1', 1], ['teacherId 2', 2]].forEach(([k, n]) => {
      const id = String(r[k] || '').trim();
      if (!id) return;
      const p = ctx.people[id] || { name: id, email: '' };
      rows.push({ teacherId: id, 'ชื่อ-สกุล': p.name, email: p.email, 'วันที่': d, 'หน้าที่': role,
        'ห้องสอบที่': no, 'ชื่อห้อง': r['ชื่อห้อง'] || '', 'โซน': ctx.zone[no] || '', 'กรรมการคนที่': role === 'คุมห้อง' ? n : '',
        'เริ่ม': t.s, 'สิ้นสุด': t.e });
      const s = stats[id] = stats[id] || { name: p.name, rooms: 0, resv: 0 };
      if (role === 'สำรอง') s.resv++; else s.rooms++;
    });
  });
  return { errors: errors, warnings: warnings, rows: rows, stats: stats, reserveLoad: ctx.reserveLoad,
    summary: 'กรรมการ ' + Object.keys(stats).length + ' คน · ' + rows.length + ' หน้าที่ (คน × วัน)' };
}

function pubWriteProctors_(round, prep, version) {
  const roundId = String(round['roundId']);
  const sh = SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Proctors');
  const H = SHEET_PUBLISHED.Pub_Proctors.headers;
  pubReplaceRoundRows_(sh, H, roundId, prep.rows.map(r => {
    const o = Object.assign({ roundId: roundId, 'ฉบับที่': version }, r);
    return H.map(h => (h in o ? o[h] : ''));
  }));
  // สถิติภาระของรอบนี้ → Master!ProctorStats (แทนที่ของรอบเดิม)
  const st = getMaster_().getSheetByName('ProctorStats');
  const SH = SHEET_MASTER.ProctorStats.headers;
  const now = nowText_();
  pubReplaceRoundRows_(st, SH, roundId, Object.keys(prep.stats).map(id => {
    const s = prep.stats[id];
    const o = { roundId: roundId, 'ชื่อรอบ': round['ชื่อรอบ'], teacherId: id, 'ชื่อ-สกุล': s.name,
      'คุมห้อง (วัน)': s.rooms, 'สำรอง (วัน)': s.resv, 'ภาระ': s.rooms + s.resv * prep.reserveLoad, 'บันทึกเมื่อ': now };
    return SH.map(h => (h in o ? o[h] : ''));
  }));
  return { count: prep.rows.length, note: 'บันทึกสถิติภาระ ' + Object.keys(prep.stats).length + ' คน ลง ProctorStats' };
}

/* ---------------- ช่วยเหลือ ---------------- */

function pubRound_(roundId) {
  const r = readTable_(getMaster_().getSheetByName('Rounds')).find(x => String(x['roundId']) === roundId);
  if (!r) throw new Error('ไม่พบรอบ ' + roundId);
  return r;
}

/** ลบแถวเดิมของรอบนี้ แล้วเขียนแถวใหม่ (แถวของรอบอื่นคงเดิม) */
function pubReplaceRoundRows_(sh, headers, roundId, rows) {
  const n = headers.length;
  const last = sh.getLastRow();
  const keep = last > 1 ? sh.getRange(2, 1, last - 1, n).getValues().filter(r => r[0] !== '' && String(r[0]) !== roundId) : [];
  const all = keep.concat(rows);
  if (last > 1) sh.getRange(2, 1, last - 1, n).clearContent();
  if (all.length) {
    if (sh.getMaxRows() < all.length + 1) sh.insertRowsAfter(sh.getMaxRows(), all.length + 1 - sh.getMaxRows());
    sh.getRange(2, 1, all.length, n).setValues(all);
  }
}

function pubMeta_(roundId, part) {
  const sh = SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Meta');
  return readTable_(sh).find(r => String(r['roundId']) === roundId && r['ส่วน'] === part) || null;
}

function pubUpsertMeta_(round, part, version, count, note) {
  const sh = SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Meta');
  const H = SHEET_PUBLISHED.Pub_Meta.headers;
  const o = { roundId: round['roundId'], 'ชื่อรอบ': round['ชื่อรอบ'], 'ประเภท': round['ประเภท'], 'ส่วน': part,
    'ฉบับที่': version, 'เผยแพร่เมื่อ': nowText_(), 'เผยแพร่โดย': currentEmail_(), 'จำนวนรายการ': count, 'หมายเหตุ': note || '' };
  const row = H.map(h => (h in o ? o[h] : ''));
  const hit = readTable_(sh).find(r => String(r['roundId']) === String(round['roundId']) && r['ส่วน'] === part);
  if (hit) sh.getRange(hit._row, 1, 1, H.length).setValues([row]);
  else sh.appendRow(row);
}

/** อัปเดตสถานะรอบใน Master!Rounds + Settings + Dashboard ของไฟล์รอบ */
function pubSetRoundStatus_(roundId, status, info) {
  const sh = getMaster_().getSheetByName('Rounds');
  const r = readTable_(sh).find(x => String(x['roundId']) === roundId);
  if (!r) return;
  sh.getRange(r._row, colOf_(sh, 'สถานะ')).setValue(status);
  if (info.version) {
    sh.getRange(r._row, colOf_(sh, 'ฉบับที่')).setValue(info.part + ' v' + info.version);
    sh.getRange(r._row, colOf_(sh, 'เผยแพร่เมื่อ')).setValue(nowText_());
    sh.getRange(r._row, colOf_(sh, 'เผยแพร่โดย')).setValue(currentEmail_());
  }
  const ss = SpreadsheetApp.openById(String(r['fileId']));
  const kv = { STATUS: status };
  if (info.version) kv.VERSION = info.part + ' v' + info.version;
  setKeyValues_(ss.getSheetByName('Settings'), kv);
  const dash = ss.getSheetByName('Dashboard');
  if (dash) {
    const hit = readTable_(dash).find(x => x['รายการ'] === 'สถานะ');
    if (hit) dash.getRange(hit._row, 2).setValue(STATUS_TH[status]);
  }
}
