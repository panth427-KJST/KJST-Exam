/**
 * ============================================================
 *  Takers.js — สร้างรายชื่อผู้เข้าสอบรายวิชา (ชีต ExamTakers)
 * ============================================================
 *  อ่านชีต Schedule + Examinees (+ ElectiveGroups) ในไฟล์รอบสอบ
 *  แล้วกำหนดผู้สอบของแต่ละวิชาตามคอลัมน์ "ผู้สอบ"
 *    ทั้งระดับ       → ทุกคนในระดับชั้น
 *    ระบุห้อง        → ทุกคนในห้องเรียนที่ระบุ
 *    กลุ่มเลือก      → เฉพาะรายชื่อใน ElectiveGroups ของรหัสวิชานั้น
 *    ห้อง+กลุ่มเลือก → ห้องที่ระบุ + รายชื่อกลุ่มเลือก
 *  นักเรียนที่ Examinees.สอบ = N จะไม่ถูกจัดเข้าวิชาใด
 *
 *  ตรวจและเขียนผลลงชีต Checks:
 *    - วิชากลุ่มเลือกที่ยังไม่มีรายชื่อ
 *    - รายชื่อกลุ่มเลือกที่ไม่พบใน Examinees / อยู่นอกห้องที่กำหนด / ซ้ำกับห้องที่สอบทั้งห้อง
 *    - นักเรียนคนเดียวมีวิชาสอบเวลาทับกัน
 *    - วิชาที่ไม่มีผู้สอบเลย
 * ============================================================
 */

/** เมนู: ③ สร้างรายชื่อผู้เข้าสอบรายวิชา */
function menuBuildTakers() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('สร้างรายชื่อผู้เข้าสอบรายวิชา', r => [STATUS.DRAFT, STATUS.EDITING].indexOf(r['สถานะ']) >= 0);
  if (!roundId) return;
  const res = buildExamTakers_(roundId);
  logAction_(roundId, 'BUILD_TAKERS', res.summary);
  alert_(res.summary + (res.problems ? '\n\nพบรายการที่ต้องตรวจ ' + res.problems + ' รายการ ดูที่ชีต Checks ของไฟล์รอบสอบ' : ''));
}

/**
 * ให้ผู้ใช้เลือกรอบสอบด้วยการพิมพ์รหัส
 * @param {string} title
 * @param {function(Object):boolean} filter
 * @return {string} roundId หรือ '' ถ้ายกเลิก
 */
function pickRound_(title, filter) {
  const ui = SpreadsheetApp.getUi();
  const ids = readTable_(getMaster_().getSheetByName('Rounds')).filter(filter).map(r => String(r['roundId']));
  if (!ids.length) { alert_('ไม่มีรอบสอบที่ใช้คำสั่งนี้ได้'); return ''; }
  if (ids.length === 1) {
    const ok = ui.alert(title, 'ทำกับรอบ ' + ids[0] + ' ?', ui.ButtonSet.OK_CANCEL);
    return ok === ui.Button.OK ? ids[0] : '';
  }
  const res = ui.prompt(title, 'พิมพ์รหัสรอบสอบ\n\n' + ids.join('\n'), ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return '';
  const id = res.getResponseText().trim().toUpperCase();
  if (ids.indexOf(id) < 0) { alert_('ไม่พบรอบ ' + id); return ''; }
  return id;
}

/** แปลง "ม.5/3,ม.5/4" หรือ "ม.5/3-ม.5/6" เป็น array ของห้อง */
function parseRooms_(text) {
  const out = [];
  String(text || '').split(',').map(s => s.trim()).filter(Boolean).forEach(part => {
    const m = part.replace(/\s/g, '').match(/^ม\.(\d)\/(\d+)-(?:ม\.\d\/)?(\d+)$/);
    if (m) { for (let i = +m[2]; i <= +m[3]; i++) out.push('ม.' + m[1] + '/' + i); }
    else out.push(part);
  });
  return out;
}

/** "08:30" → นาทีนับจากเที่ยงคืน */
function toMin_(t) {
  const m = String(t).match(/(\d{1,2})[:.](\d{2})/);
  return m ? (+m[1]) * 60 + (+m[2]) : NaN;
}

/**
 * สร้างชีต ExamTakers ของรอบ
 * @return {{summary:string, problems:number}}
 */
function buildExamTakers_(roundId) {
  const round = readTable_(getMaster_().getSheetByName('Rounds')).find(r => String(r['roundId']) === roundId);
  if (!round) throw new Error('ไม่พบรอบ ' + roundId);
  if (round['ประเภท'] !== 'INT') throw new Error('คำสั่งนี้ใช้กับรอบภายในก่อน (รอบภายนอกจะเพิ่มภายหลัง)');
  const ss = SpreadsheetApp.openById(String(round['fileId']));

  const exams = readTable_(ss.getSheetByName('Schedule')).filter(r => r['ประเภท'] === 'สอบ');
  if (!exams.length) throw new Error('ชีต Schedule ยังไม่มีรายวิชาสอบ');

  const students = readTable_(ss.getSheetByName('Examinees')).filter(r => String(r['สอบ']).toUpperCase() !== 'N');
  const byId = {};
  students.forEach(s => { byId[String(s['รหัสนักเรียน'])] = s; });

  const groups = {}; // รหัสวิชา → [รหัสนักเรียน]
  const gSheet = ss.getSheetByName('ElectiveGroups');
  if (gSheet) readTable_(gSheet).forEach(g => {
    const code = String(g['รหัสวิชา']).trim();
    (groups[code] = groups[code] || []).push(String(g['รหัสนักเรียน']).trim());
  });

  const checks = [];
  const add = (level, item, detail) => checks.push([nowText_(), '③ ผู้เข้าสอบรายวิชา', level, item, detail]);
  const fullName = s => String(s['คำนำหน้า']) + s['ชื่อ'] + ' ' + s['นามสกุล'];

  const rows = [];
  const perStudent = {}; // id → [{examId, date, s, e, code}]
  const perExam = {};

  exams.forEach(x => {
    const examId = String(x['examId']);
    const level = String(x['ระดับชั้น']);
    const code = String(x['รหัสวิชา']);
    const scope = String(x['ผู้สอบ'] || 'ทั้งระดับ');
    const rooms = parseRooms_(x['ห้องเรียน']);
    const gRooms = parseRooms_(x['กลุ่มเลือกจากห้อง']);
    const picked = []; // [student, ที่มา]
    const seen = {};
    const pick = (s, src) => { const id = String(s['รหัสนักเรียน']); if (!seen[id]) { seen[id] = 1; picked.push([s, src]); } };

    if (scope === 'ทั้งระดับ') students.filter(s => s['ระดับชั้น'] === level).forEach(s => pick(s, 'ทั้งระดับ'));
    if (scope === 'ระบุห้อง' || scope === 'ห้อง+กลุ่มเลือก') {
      if (!rooms.length) add(level, code + ' ไม่ได้ระบุห้องเรียน', examId + ' ผู้สอบ = ' + scope + ' แต่คอลัมน์ ห้องเรียน ว่าง');
      students.filter(s => rooms.indexOf(String(s['ห้องเรียน'])) >= 0).forEach(s => pick(s, 'ห้อง'));
    }
    if (scope === 'กลุ่มเลือก' || scope === 'ห้อง+กลุ่มเลือก') {
      const list = groups[code] || [];
      if (!list.length) add(level, code + ' ยังไม่มีรายชื่อกลุ่มเลือก', examId + ' ' + x['ชื่อวิชา'] + ' (จากห้อง ' + (gRooms.join(', ') || '-') + ') กรอกรายชื่อในชีต ElectiveGroups');
      list.forEach(id => {
        const s = byId[id];
        if (!s) { add(level, code + ' รายชื่อกลุ่มเลือกไม่พบในผู้สอบ', id + ' ไม่อยู่ในชีต Examinees หรือถูกตั้ง สอบ = N'); return; }
        if (seen[id]) { add(level, code + ' รายชื่อกลุ่มเลือกซ้ำ', id + ' ' + fullName(s) + ' (' + s['ห้องเรียน'] + ') อยู่ในห้องที่สอบทั้งห้องแล้ว หรือมีชื่อซ้ำในกลุ่ม'); return; }
        if (gRooms.length && gRooms.indexOf(String(s['ห้องเรียน'])) < 0) {
          add(level, code + ' นักเรียนกลุ่มเลือกอยู่นอกห้องที่กำหนด', id + ' ' + fullName(s) + ' อยู่ห้อง ' + s['ห้องเรียน'] + ' (จัดให้สอบตามรายชื่อ)');
        }
        pick(s, 'กลุ่มเลือก');
      });
    }

    if (!picked.length) add(level, code + ' ไม่มีผู้สอบ', examId + ' ' + x['ชื่อวิชา']);
    perExam[examId] = picked.length;

    const d = String(x['วันที่']), st = String(x['เริ่ม']), en = String(x['สิ้นสุด']);
    picked.forEach(([s, src]) => {
      const id = String(s['รหัสนักเรียน']);
      rows.push([examId, code, d, st, en, id, fullName(s), s['ระดับชั้น'], s['ห้องเรียน'], s['เลขที่'], src]);
      (perStudent[id] = perStudent[id] || []).push({ examId: examId, code: code, date: d, s: toMin_(st), e: toMin_(en) });
    });
  });

  // เวลาสอบทับกันของนักเรียนคนเดียว
  let clash = 0;
  Object.keys(perStudent).forEach(id => {
    const list = perStudent[id].sort((a, b) => (a.date + a.s).localeCompare(b.date + b.s) || a.s - b.s);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.date === b.date && a.s < b.e && b.s < a.e) {
        clash++;
        const s = byId[id];
        add(s['ระดับชั้น'], 'เวลาสอบทับกัน', id + ' ' + fullName(s) + ' (' + s['ห้องเรียน'] + '): ' + a.code + ' กับ ' + b.code + ' วันที่ ' + a.date);
      }
    }
  });

  // เขียน ExamTakers
  const sh = ss.getSheetByName('ExamTakers');
  const hdr = ROUND_TAIL_SHEETS.ExamTakers.headers;
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, hdr.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, hdr.length).setValues(rows);

  // เขียน Checks (ลบผลเดิมของขั้นนี้ก่อน)
  const ck = ss.getSheetByName('Checks');
  const keep = readTable_(ck).filter(r => r['ขั้น'] !== '③ ผู้เข้าสอบรายวิชา')
    .map(r => ROUND_TAIL_SHEETS.Checks.headers.map(h => r[h]));
  if (ck.getLastRow() > 1) ck.getRange(2, 1, ck.getLastRow() - 1, 5).clearContent();
  const all = keep.concat(checks);
  if (all.length) ck.getRange(2, 1, all.length, 5).setValues(all);

  const summary = 'สร้างรายชื่อผู้เข้าสอบ ' + exams.length + ' วิชา รวม ' + rows.length + ' รายการ' +
    ' (นักเรียน ' + Object.keys(perStudent).length + ' คน)' +
    (clash ? ' · ⚠ เวลาสอบทับกัน ' + clash + ' กรณี' : '');
  return { summary: summary, problems: checks.length };
}
