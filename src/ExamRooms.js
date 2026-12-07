/**
 * ============================================================
 *  ExamRooms.js — กำหนดห้องสอบของแต่ละรอบ (ชีต ExamRooms ในไฟล์รอบสอบ)
 * ============================================================
 *  Master!Rooms  = คลังห้องเรียนทั้งหมดที่จัดสอบได้
 *  รอบ!ExamRooms = ห้องที่ใช้จริงในรอบนี้ + ลำดับห้องสอบ (งานวัดผลเลือก/เรียงเอง)
 *
 *  ④ ดึงจากคลังห้อง: คัดลอกห้องที่ "ใช้งาน" = Y เรียงตาม "ลำดับ"
 *     ติ๊ก "ใช้" = Y ให้ห้องในชั้นตาม Rules.EXAM_ROOM_DEFAULT_FLOORS (ค่าเริ่ม 1,2)
 *     ห้องที่ "ใช้" = Y จะได้เลขห้องสอบที่ 01, 02, ... ต่อกัน ห้องที่ไม่ใช้เว้นว่าง
 *  ตรวจห้องสอบ: เลขห้องสอบที่ซ้ำ/ว่าง, ความจุว่าง, ความจุรวมเทียบจำนวนผู้สอบสูงสุดในช่วงเดียวกัน
 * ============================================================
 */

/** เมนู ④ */
function menuLoadExamRooms() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('กำหนดห้องสอบของรอบ', r => [STATUS.DRAFT, STATUS.EDITING].indexOf(r['สถานะ']) >= 0);
  if (!roundId) return;
  const ss = openRoundFile_(roundId);
  const sh = ss.getSheetByName('ExamRooms');
  if (!sh) throw new Error('ไฟล์รอบนี้ยังไม่มีชีต ExamRooms — ให้แอดมินรัน "อัปเดตโครงสร้างไฟล์รอบสอบ" ก่อน');

  if (sh.getLastRow() > 1) {
    const ui = SpreadsheetApp.getUi();
    const ok = ui.alert('ชีต ExamRooms มีข้อมูลอยู่แล้ว',
      'ดึงจากคลังห้องใหม่จะเขียนทับรายการเดิมทั้งหมด (ลำดับ/การติ๊กที่แก้ไว้จะหาย)\nดำเนินการต่อ?',
      ui.ButtonSet.OK_CANCEL);
    if (ok !== ui.Button.OK) return;
  }
  const res = loadExamRooms_(roundId, ss);
  logAction_(roundId, 'LOAD_EXAM_ROOMS', res.summary);
  ss.setActiveSheet(sh);
  alert_(res.summary + '\n\nแก้ไขต่อได้ในชีต ExamRooms ของไฟล์รอบสอบ:\n' +
    '• ติ๊ก/เอาติ๊ก "ใช้" เพื่อเลือกห้อง\n• เปลี่ยน "ห้องสอบที่" เพื่อจัดลำดับ\n• แก้ "ความจุ" ได้เฉพาะรอบนี้\n' +
    'แล้วรันเมนู "ตรวจห้องสอบของรอบ"');
}

/** เมนู: ตรวจห้องสอบของรอบ */
function menuCheckExamRooms() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('ตรวจห้องสอบของรอบ', r => r['สถานะ'] !== STATUS.CLOSED);
  if (!roundId) return;
  const res = checkExamRooms_(roundId);
  alert_(res.summary + (res.problems.length ? '\n\nต้องแก้:\n• ' + res.problems.join('\n• ') : '\n\n✓ ไม่พบปัญหา'));
}

/** เปิดไฟล์รอบสอบจาก roundId */
function openRoundFile_(roundId) {
  const round = readTable_(getMaster_().getSheetByName('Rounds')).find(r => String(r['roundId']) === roundId);
  if (!round) throw new Error('ไม่พบรอบ ' + roundId);
  return SpreadsheetApp.openById(String(round['fileId']));
}

/** คัดลอกคลังห้องเข้า ExamRooms ของรอบ */
function loadExamRooms_(roundId, ss) {
  ss = ss || openRoundFile_(roundId);
  const sh = ss.getSheetByName('ExamRooms');
  const floors = (getRule('EXAM_ROOM_DEFAULT_FLOORS') || '1,2').split(',').map(s => s.trim()).filter(Boolean);
  const rooms = readTable_(getMaster_().getSheetByName('Rooms'))
    .filter(r => String(r['ใช้งาน']).toUpperCase() === 'Y')
    .sort((a, b) => (Number(a['ลำดับ']) || 999) - (Number(b['ลำดับ']) || 999));
  if (!rooms.length) throw new Error('คลังห้อง (Master!Rooms) ยังไม่มีห้องที่ใช้งาน = Y');

  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
  let seq = 0, seats = 0, used = 0;
  const rows = rooms.map(r => {
    const use = floors.indexOf(String(r['ชั้น']).trim()) >= 0;
    if (use) { seq++; used++; seats += Number(r['ความจุ']) || 0; }
    const obj = {
      'ห้องสอบที่': use ? ('0' + seq).slice(-2) : '',
      roomId: r['roomId'], 'ชื่อห้อง': r['ชื่อห้อง'], 'โซน': r['โซน'], 'ชั้น': r['ชั้น'],
      'ความจุ': r['ความจุ'], 'จำนวนแถว': r['จำนวนแถว'], 'ที่นั่งต่อแถว': r['ที่นั่งต่อแถว'],
      'ใช้': use ? 'Y' : 'N', 'หมายเหตุ': r['หมายเหตุ'] || '',
    };
    return headers.map(h => (h in obj ? obj[h] : ''));
  });

  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).clearContent();
  sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  return {
    summary: 'ดึงห้องจากคลัง ' + rows.length + ' ห้อง · ติ๊กใช้ ' + used + ' ห้อง (ชั้น ' + floors.join(', ') +
      ') · ความจุรวม ' + seats + ' ที่',
  };
}

/** ห้องสอบที่ใช้จริงของรอบ เรียงตามห้องสอบที่ (ใช้โดยขั้นจัดที่นั่ง) */
function getExamRooms_(ss) {
  return readTable_(ss.getSheetByName('ExamRooms'))
    .filter(r => String(r['ใช้']).toUpperCase() === 'Y')
    .sort((a, b) => (Number(a['ห้องสอบที่']) || 9999) - (Number(b['ห้องสอบที่']) || 9999));
}

/** ตรวจ ExamRooms + เทียบกับจำนวนผู้สอบสูงสุดที่สอบพร้อมกัน */
function checkExamRooms_(roundId) {
  const ss = openRoundFile_(roundId);
  const rooms = getExamRooms_(ss);
  const problems = [];
  if (!rooms.length) problems.push('ยังไม่ได้เลือกห้องสอบ (ติ๊ก "ใช้" = Y)');

  const seen = {};
  rooms.forEach(r => {
    const no = String(r['ห้องสอบที่']).trim();
    if (!no) problems.push(r['ชื่อห้อง'] + ': ยังไม่ระบุห้องสอบที่');
    else if (seen[no]) problems.push('ห้องสอบที่ ' + no + ' ซ้ำ: ' + seen[no] + ' และ ' + r['ชื่อห้อง']);
    else seen[no] = r['ชื่อห้อง'];
    if (!(Number(r['ความจุ']) > 0)) problems.push(r['ชื่อห้อง'] + ': ความจุว่าง');
  });

  const settings = getKeyValues_(ss.getSheetByName('Settings'));
  const ext = settings['ROUND_TYPE'] === 'EXT';
  const perRoom = Number(settings['SEATS_PER_ROOM'] || getRule('EXT_SEATS_PER_ROOM')) || 30;
  const seats = rooms.reduce((s, r) => s + (ext ? perRoom : (Number(r['ความจุ']) || 0)), 0);

  // ผู้สอบพร้อมกันสูงสุด: นับรายคนที่มีสอบในช่วงเวลาที่ทับกัน (จาก ExamTakers)
  let peak = 0, peakAt = '';
  const tk = ss.getSheetByName('ExamTakers');
  if (tk && tk.getLastRow() > 1) {
    const slots = {};
    readTable_(tk).forEach(t => {
      const key = String(t['วันที่']) + ' ' + String(t['เริ่ม']);
      (slots[key] = slots[key] || {})[String(t['รหัสผู้สอบ'])] = 1;
    });
    Object.keys(slots).forEach(k => {
      const n = Object.keys(slots[k]).length;
      if (n > peak) { peak = n; peakAt = k; }
    });
    if (peak > seats) problems.push('ความจุรวม ' + seats + ' ที่ ไม่พอผู้สอบสูงสุด ' + peak + ' คน (' + peakAt + ') ขาด ' + (peak - seats) + ' ที่');
  }

  const summary = 'รอบ ' + roundId + ': ใช้ ' + rooms.length + ' ห้อง · ความจุรวม ' + seats + ' ที่' +
    (ext ? ' (ห้องละ ' + perRoom + ')' : '') +
    (peak ? '\nผู้สอบพร้อมกันสูงสุด ' + peak + ' คน (' + peakAt + ') · เหลือ ' + (seats - peak) + ' ที่' : '\n(ยังไม่มี ExamTakers จึงยังไม่เทียบจำนวนผู้สอบ)');
  return { summary: summary, problems: problems };
}
