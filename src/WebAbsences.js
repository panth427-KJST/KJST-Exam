/**
 * ============================================================
 *  WebAbsences.js — บันทึกการขาดสอบ + รายงานผู้เข้าสอบ/ขาดสอบประจำวัน
 * ============================================================
 *  ข้อมูลผู้สอบ/รายวิชา/ห้องสอบ อ่านจาก Pub_Seats (ฉบับที่เผยแพร่) · ชื่อจาก Examinees ของไฟล์รอบ
 *  บันทึกลง Master!Absences (หนึ่งแถวต่อนักเรียนต่อวิชา) — ครูทุกคนบันทึกได้ · ลบได้เฉพาะผู้บันทึกหรืองานวัดผล
 * ============================================================
 */

const ABS_REASONS = ['ป่วย', 'ลากิจ', 'ไปราชการ / กิจกรรมของโรงเรียน', 'ไม่ทราบสาเหตุ', 'อื่น ๆ'];

function absSheet_() {
  const m = getMaster_();
  let sh = m.getSheetByName('Absences');
  if (!sh) {
    sh = m.insertSheet('Absences');
    const H = SHEET_MASTER.Absences.headers;
    sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** ขาดสอบของรอบ: key studentId|examId → แถว */
function absMap_(roundId) {
  const out = {};
  readTable_(absSheet_()).forEach(r => {
    if (String(r['roundId']) !== roundId) return;
    out[String(r['studentId']) + '|' + String(r['examId'])] = r;
  });
  return out;
}

function absView_(r) {
  return { reason: String(r['reason'] || ''), note: String(r['note'] || ''), by: String(r['recorded_by'] || ''),
    byEmail: String(r['recorded_email'] || ''), at: webPlain_(r['recorded_at']) };
}

/** ค้นหานักเรียน (รหัส/ชื่อ/ห้องเรียน) พร้อมวิชาที่สอบทุกวันและสถานะขาดสอบ */
function webAbsLookup_(roundId, q) {
  const d = webSearchSeats_(roundId, q);
  const rows = webPubSeats_(roundId), A = absMap_(roundId);
  const ids = {};
  d.students.forEach(s => { ids[s.id] = s; s.exams = []; });
  const seen = {};
  rows.forEach(r => {
    const s = ids[r.id];
    if (!s) return;
    const k = r.id + '|' + r.exam;
    if (seen[k]) return;
    seen[k] = 1;
    const a = A[k];
    s.exams.push({ examId: r.exam, date: r.date, start: r.start, end: r.end, code: r.code, subject: r.subject,
      roomNo: r.roomNo, roomName: r.roomName, seat: r.seat, absent: a ? absView_(a) : null });
  });
  d.students.forEach(s => s.exams.sort((a, b) => (a.date + a.start + a.code).localeCompare(b.date + b.start + b.code)));
  d.reasons = ABS_REASONS;
  return d;
}

/** บันทึก/แก้ไขขาดสอบ: examIds ของนักเรียนคนเดียว */
function webAbsSave_(u, p) {
  const roundId = String(p.roundId || ''), sid = String(p.studentId || '').trim();
  const exams = [].concat(p.examIds || []).map(String).filter(Boolean);
  const reason = String(p.reason || '').trim(), note = String(p.note || '').trim();
  if (!sid) throw webErr_('INPUT', 'ไม่ได้เลือกนักเรียน');
  if (!exams.length) throw webErr_('INPUT', 'กรุณาเลือกรายวิชาที่ขาดสอบ');
  if (ABS_REASONS.indexOf(reason) < 0) throw webErr_('INPUT', 'กรุณาเลือกสาเหตุ');
  if (reason === 'อื่น ๆ' && note.length < 2) throw webErr_('INPUT', 'กรุณาระบุสาเหตุในช่องหมายเหตุ');
  const seats = {};
  webPubSeats_(roundId).forEach(r => { if (r.id === sid && !seats[r.exam]) seats[r.exam] = r; });
  exams.forEach(e => { if (!seats[e]) throw webErr_('INPUT', 'นักเรียน ' + sid + ' ไม่มีรายชื่อสอบวิชา ' + e); });
  const name = webExamineeNames_(roundId)[sid] || '';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const sh = absSheet_();
    const H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const A = absMap_(roundId);
    const now = nowText_(), add = [];
    let updated = 0;
    exams.forEach(e => {
      const r = seats[e];
      const o = { roundId: roundId, date: r.date, examId: e, code: r.code, subject: r.subject, start: r.start, end: r.end,
        studentId: sid, name: name, level: r.level, cls: r.cls, no: r.no, roomNo: r.roomNo, roomName: r.roomName, seat: r.seat,
        reason: reason, note: note, recorded_by: u.name, recorded_email: u.email, recorded_at: now };
      const old = A[sid + '|' + e];
      if (old) { reqUpdateRow_(sh, old._row, o); updated++; }
      else add.push(H.map(h => (h in o ? o[h] : '')));
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, H.length).setNumberFormat('@').setValues(add);
    logAction_(roundId, 'ABSENT_SAVE', sid + ' ' + name + ' · ' + exams.length + ' วิชา · ' + reason);
    return { added: add.length, updated: updated };
  } finally { lock.releaseLock(); }
}

/** ยกเลิกการบันทึกขาดสอบ (ผู้บันทึกเอง หรืองานวัดผล/แอดมิน) */
function webAbsDelete_(u, p) {
  const roundId = String(p.roundId || ''), sid = String(p.studentId || ''), e = String(p.examId || '');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const r = absMap_(roundId)[sid + '|' + e];
    if (!r) throw webErr_('NOTFOUND', 'ไม่พบรายการขาดสอบนี้');
    const staff = ['ADMIN', 'MEASURE'].indexOf(webRole_()) >= 0;
    if (!staff && String(r['recorded_email'] || '').toLowerCase() !== String(u.email || '').toLowerCase()) {
      throw webErr_('PERM', 'ยกเลิกได้เฉพาะผู้บันทึก (' + r['recorded_by'] + ') หรืองานวัดผล');
    }
    absSheet_().deleteRow(r._row);
    logAction_(roundId, 'ABSENT_DELETE', sid + ' · ' + r['code'] + ' ' + r['subject']);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/**
 * รายงานประจำวัน: ทุกวิชาในวันนั้น × ห้องสอบ → ผู้มีสิทธิ์สอบ / เข้าสอบ / ขาดสอบ + รายชื่อผู้ขาดสอบ
 * date ว่าง = วันที่ใกล้วันนี้ที่สุด
 */
function webAbsReport_(roundId, date) {
  const rows = webPubSeats_(roundId);
  const days = Object.keys(rows.reduce((o, r) => { if (r.date) o[r.date] = 1; return o; }, {})).sort();
  if (!days.length) throw webErr_('NOTFOUND', 'ยังไม่มีวันสอบ');
  const today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  if (days.indexOf(date) < 0) date = days.find(d => d >= today) || days[days.length - 1];
  const A = absMap_(roundId), names = webExamineeNames_(roundId);
  const ex = {}, seen = {}, people = {}, absPeople = {};
  rows.forEach(r => {
    if (r.date !== date) return;
    const k = r.id + '|' + r.exam;
    if (seen[k]) return;
    seen[k] = 1;
    people[r.id] = 1;
    const g = ex[r.exam] = ex[r.exam] || { examId: r.exam, code: r.code, subject: r.subject, start: r.start, end: r.end, total: 0, absent: 0, rooms: {}, levels: {} };
    g.total++;
    g.levels[r.level] = 1;
    const rm = g.rooms[r.roomNo] = g.rooms[r.roomNo] || { roomNo: r.roomNo, roomName: r.roomName, total: 0, absent: 0 };
    rm.total++;
    if (A[k]) { g.absent++; rm.absent++; absPeople[r.id] = 1; }
  });
  const exams = Object.keys(ex).map(k => {
    const g = ex[k];
    g.present = g.total - g.absent;
    g.levels = Object.keys(g.levels).sort();
    g.rooms = Object.keys(g.rooms).sort(webNatCmp_).map(n => Object.assign(g.rooms[n], { present: g.rooms[n].total - g.rooms[n].absent }));
    return g;
  }).sort((a, b) => (a.start + a.code).localeCompare(b.start + b.code));
  const list = Object.keys(A).map(k => A[k]).filter(r => webPlain_(r['date']) === date).map(r => Object.assign({
    studentId: String(r['studentId']), name: String(r['name'] || names[String(r['studentId'])] || ''), level: String(r['level'] || ''),
    cls: String(r['cls'] || ''), no: Number(r['no']) || 0, examId: String(r['examId']), code: String(r['code'] || ''), subject: String(r['subject'] || ''),
    start: webPlain_(r['start']), end: webPlain_(r['end']), roomNo: String(r['roomNo'] || ''), roomName: String(r['roomName'] || ''), seat: String(r['seat'] || ''),
  }, absView_(r))).sort((a, b) => (a.start + a.code).localeCompare(b.start + b.code) || webNatCmp_(a.roomNo, b.roomNo) || webNatCmp_(a.seat, b.seat));
  const sum = exams.reduce((o, g) => { o.total += g.total; o.absent += g.absent; return o; }, { total: 0, absent: 0 });
  sum.present = sum.total - sum.absent;
  sum.students = Object.keys(people).length;
  sum.absentStudents = Object.keys(absPeople).length;
  return { roundId: roundId, date: date, days: days, exams: exams, list: list, sum: sum, staff: ['ADMIN', 'MEASURE'].indexOf(webRole_()) >= 0 };
}
