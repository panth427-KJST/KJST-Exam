/**
 * ============================================================
 *  WebReports.js — ข้อมูลสำหรับหน้า "พิมพ์เอกสาร" (web/print.html)
 * ============================================================
 *  เอกสาร 5 รายการ (สเปก: เอกสาร exam-reports-spec ในโปรเจกต์ KJST Exam)
 *    1 ผังห้องสอบ · 2 บัญชีรายชื่อและที่นั่งสอบ · 3 ใบปะหน้าซองข้อสอบ · 4 ใบลงชื่อเข้าสอบ
 *      → งานวัดผล/แอดมิน · อ่านจากไฟล์รอบสอบโดยตรง (พิมพ์ได้ก่อนเผยแพร่)
 *    6 ใบรับ-ส่งข้อสอบ (1 แผ่น/วัน/คาบ/โซน) → งานวัดผล/แอดมิน · ชื่อกรรมการจาก action board (Pub_Proctors)
 *    5 ใบสรุปจำนวนผู้เข้าสอบรายวิชา
 *      → งานวัดผล/แอดมิน: จากไฟล์รอบ · ครูผู้สอน: จาก Pub_Seats ที่เผยแพร่แล้ว (ไม่มีชื่อ/รหัสนักเรียน)
 *  หน้าเว็บประกอบเอกสารเอง ส่งออกเป็น PDF ด้วยคำสั่งพิมพ์ของเบราว์เซอร์
 *
 *  รูปแบบข้อมูลที่ส่งให้หน้าเว็บ (เหมือนกันทั้งสองแหล่ง)
 *    exams  : [{ id, code, name, date, start, end, min, level }]
 *    rooms  : [{ no, name, zone, cap, cols:[โต๊ะต่อแถว] }]
 *    assign : [[examId, ระดับชั้น, ห้องเรียน, เลขที่, ห้องสอบที่, ลำดับที่นั่ง, รหัสนักเรียน*, ผัง*]]   (* เฉพาะงานวัดผล)
 *    เฉพาะงานวัดผล:
 *    layouts : [{ key, type, examIds:[] }]
 *    seats   : [[ผัง, รหัสนักเรียน, ห้องสอบที่, แถว, ลำดับในแถว, ลำดับที่นั่ง, เลขที่นั่ง, หน่วยจัด, กลุ่ม]]
 *    students: { รหัส: [คำนำหน้า, ชื่อ, นามสกุล, ระดับชั้น, ห้องเรียน, เลขที่] }
 * ============================================================
 */

const PRINT_REPORTS_STAFF = [1, 2, 3, 4, 5, 6, 7, 8];
const PRINT_REPORTS_TEACHER = [5];

const webRoomNo_ = v => ('0' + String(v == null ? '' : v).trim()).slice(-2);

/** รอบที่พิมพ์ได้: งานวัดผล = ทุกรอบที่ยังไม่ปิด · ครู = รอบที่เผยแพร่ที่นั่งแล้ว */
function webPrintIndex_() {
  const staff = WEB_STAFF.indexOf(webRole_()) >= 0;
  let rounds;
  if (staff) {
    rounds = readTable_(getMaster_().getSheetByName('Rounds'))
      .filter(r => r['สถานะ'] !== STATUS.CLOSED)
      .map(r => ({ roundId: String(r['roundId']), name: String(r['ชื่อรอบ'] || r['roundId']), type: String(r['ประเภท'] || ''),
        status: String(r['สถานะ'] || ''), statusTh: STATUS_TH[r['สถานะ']] || String(r['สถานะ'] || '') }))
      .reverse();
  } else {
    rounds = webSeatRounds_().map(r => ({ roundId: r.roundId, name: r.name, status: 'PUBLISHED', statusTh: 'เผยแพร่แล้ว', version: r.version }));
  }
  return { staff: staff, reports: staff ? PRINT_REPORTS_STAFF : PRINT_REPORTS_TEACHER, rounds: rounds };
}

/** ข้อมูลเต็มจากไฟล์รอบ (งานวัดผล/แอดมิน) */
function webPrintData_(roundId) {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const round = readTable_(getMaster_().getSheetByName('Rounds')).find(r => String(r['roundId']) === roundId);
  if (!round) throw webErr_('NOTFOUND', 'ไม่พบรอบ ' + roundId);
  const ss = openRoundFile_(roundId);
  ['Schedule', 'ExamTakers', 'SeatLayouts', 'Seats', 'ExamRooms', 'Examinees'].forEach(n => {
    if (!ss.getSheetByName(n)) throw webErr_('NOTFOUND', 'ไฟล์รอบนี้ไม่มีชีต ' + n);
  });
  const settings = getKeyValues_(ss.getSheetByName('Settings'));
  if (settings['ROUND_TYPE'] === 'EXT') throw webErr_('INPUT', 'เอกสารของรอบสอบภายนอกจะเพิ่มภายหลัง');

  const prep = pubPrepareSeats_(ss, round);
  if (!prep.rows || !prep.rows.length) {
    throw webErr_('INPUT', 'ยังพิมพ์เอกสารไม่ได้: ' + ((prep.errors || [])[0] || 'ยังไม่ได้จัดที่นั่ง (ขั้น ⑤)'));
  }

  const seats = readTable_(ss.getSheetByName('Seats')).map(s => [
    String(s['ผัง']), String(s['รหัสผู้สอบ']), webRoomNo_(s['ห้องสอบที่']), Number(s['แถว']) || 0, Number(s['ลำดับในแถว']) || 0,
    Number(s['ลำดับที่นั่ง']) || 0, String(s['เลขที่นั่ง'] || ''), String(s['หน่วยจัด'] || ''), String(s['กลุ่ม'] || ''),
  ]);
  const seatPos = {}, seatGrp = {};
  seats.forEach(s => { seatPos[s[0] + '|' + s[1]] = s[5]; seatGrp[s[0] + '|' + s[1]] = s[8]; });

  const students = {};
  readTable_(ss.getSheetByName('Examinees')).forEach(r => {
    students[String(r['รหัสนักเรียน'])] = [String(r['คำนำหน้า'] || ''), String(r['ชื่อ'] || ''), String(r['นามสกุล'] || ''),
      String(r['ระดับชั้น'] || ''), String(r['ห้องเรียน'] || ''), Number(r['เลขที่']) || 0];
  });

  const layouts = readTable_(ss.getSheetByName('SeatLayouts')).map(L => ({
    key: String(L['ผัง']), type: String(L['ประเภท'] || ''),
    examIds: String(L['examId'] || '').split(',').map(x => x.trim()).filter(Boolean),
  }));

  const assign = prep.rows.map(r => [String(r.examId), String(r['ระดับชั้น'] || ''), String(r['ห้องเรียน'] || ''), Number(r['เลขที่']) || 0,
    webRoomNo_(r['ห้องสอบที่']), seatPos[r['ผัง'] + '|' + r['รหัสนักเรียน']] || 0, String(r['รหัสนักเรียน']), String(r['ผัง']),
    seatGrp[r['ผัง'] + '|' + r['รหัสนักเรียน']] || '']);
  // ขาดสอบที่บันทึกแล้ว (Master!Absences): [รหัสนักเรียน, examId, สาเหตุ, หมายเหตุ]
  const absA = absMap_(roundId);
  const absences = Object.keys(absA).map(k => [String(absA[k]['studentId']), String(absA[k]['examId']), String(absA[k]['reason'] || ''), String(absA[k]['note'] || '')]);

  const sched = readTable_(ss.getSheetByName('Schedule'));
  const breaks = sched.filter(r => r['ประเภท'] === 'พัก').map(r => ({
    date: webPlain_(r['วันที่']), start: webPlain_(r['เริ่ม']), end: webPlain_(r['สิ้นสุด']), name: String(r['ชื่อวิชา'] || 'พัก'),
  }));
  return webPrintPack_(round, settings, webPrintExams_(sched.filter(r => r['ประเภท'] === 'สอบ')),
    webPrintRooms_(getExamRooms_(ss)), assign, { layouts: layouts, seats: seats, students: students, breaks: breaks, absences: absences, warnings: prep.errors || [] });
}

/** ใบสรุปจำนวนผู้เข้าสอบรายวิชา — ครูทุกคน จากข้อมูลที่เผยแพร่แล้ว (ไม่มีข้อมูลรายบุคคล) */
function webPrintSummary_(roundId) {
  if (WEB_STAFF.indexOf(webRole_()) >= 0) return webPrintData_(roundId);
  const rows = webPubSeats_(roundId);
  const exams = {}, rooms = {};
  rows.forEach(r => {
    const id = r.code + '|' + r.date + '|' + r.start;
    exams[id] = exams[id] || { id: id, code: r.code, name: r.subject, date: r.date, start: r.start, end: r.end, min: '', level: r.level };
    rooms[r.roomNo] = rooms[r.roomNo] || { no: r.roomNo, name: r.roomName, zone: r.zone, cap: 0, cols: [] };
  });
  // examId ไม่ได้อยู่ใน webPubSeats_ → ใช้ รหัสวิชา|วันที่|เริ่ม เป็นรหัสวิชาสอบ
  // กลุ่มเรียน (วิชาเลือก) จาก Seats ของไฟล์รอบ — เฉพาะชื่อกลุ่ม ไม่ส่งข้อมูลรายบุคคล
  const grp = {};
  try {
    const sh = openRoundFile_(roundId).getSheetByName('Seats');
    if (sh) readTable_(sh).forEach(s => { grp[String(s['ผัง']) + '|' + String(s['รหัสผู้สอบ'])] = String(s['กลุ่ม'] || ''); });
  } catch (e) { console.warn('อ่านกลุ่มเรียนไม่ได้: ' + e.message); }
  const assign = rows.map(r => [r.code + '|' + r.date + '|' + r.start, r.level, r.cls, r.no, r.roomNo, 0, '', r.layout, grp[r.layout + '|' + r.id] || '']);
  const names = webRoundNames_();
  const round = { roundId: roundId, 'ชื่อรอบ': (names[roundId] || {}).name || roundId, 'สถานะ': 'PUBLISHED' };
  return webPrintPack_(round, {}, Object.keys(exams).map(k => exams[k]),
    Object.keys(rooms).sort(webNatCmp_).map(k => rooms[k]), assign, null);
}

function webPrintExams_(rows) {
  return rows.map(x => ({
    id: String(x['examId']), code: String(x['รหัสวิชา'] || ''), name: String(x['ชื่อวิชา'] || ''),
    date: webPlain_(x['วันที่']), start: webPlain_(x['เริ่ม']), end: webPlain_(x['สิ้นสุด']),
    min: Number(x['นาที']) || '', level: String(x['ระดับชั้น'] || ''),
  }));
}

function webPrintRooms_(rows) {
  return rows.map(r => {
    const g = seatRoomGeometry_(r);
    return { no: g.no, name: g.name, zone: String(r['โซน'] || ''), floor: String(r['ชั้น'] || ''), cap: g.cap, cols: g.cols };
  });
}

function webPrintPack_(round, settings, exams, rooms, assign, extra) {
  const out = {
    round: { roundId: String(round['roundId']), name: String(round['ชื่อรอบ'] || round['roundId']),
      status: String(round['สถานะ'] || ''), statusTh: STATUS_TH[round['สถานะ']] || '' },
    generated: nowText_(), seatPath: getRule('SEAT_PATH') || 'TB',
    exams: exams, rooms: rooms, assign: assign,
  };
  if (extra) Object.assign(out, extra);
  return out;
}
