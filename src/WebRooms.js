/**
 * ============================================================
 *  WebRooms.js — เมนูห้องสอบ (ทุกคนดูได้) + รายงานผลตรวจห้องสอบ (งานวัดผล/แอดมิน)
 * ============================================================
 *  ห้องสอบของรอบ: ไฟล์รอบ!ExamRooms (ใช้ = Y) · การใช้ห้อง: Pub_Seats (จำนวนผู้สอบต่อช่วงเวลา) + Pub_Proctors
 *  ผลตรวจ: Master!RoomChecks หนึ่งแถวต่อ รอบ × ห้องสอบ — ตรวจครั้งเดียวก่อนวันสอบ (บันทึกซ้ำ = แก้ไขแถวเดิม · date = วันที่ตรวจ)
 * ============================================================
 */

const ROOM_CHECK_OPTS = {
  desks:   ['ครบ', 'ขาด', 'เกิน'],
  proctor: ['ครบ', 'ขาด', 'เกิน'],
  clean:   ['สะอาดเรียบร้อยดี', 'ไม่สะอาด/ไม่เรียบร้อย'],
};

function roomCheckSheet_() {
  const m = getMaster_();
  let sh = m.getSheetByName('RoomChecks');
  if (!sh) {
    sh = m.insertSheet('RoomChecks');
    const H = SHEET_MASTER.RoomChecks.headers;
    sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function roomNo_(v) { const t = String(v == null ? '' : v).trim(); return /^\d+$/.test(t) ? ('0' + t).slice(-2) : t; }

/** ผลตรวจของรอบ: key roomNo → แถวล่าสุด */
function roomChecks_(roundId) {
  const out = {};
  readTable_(roomCheckSheet_()).forEach(r => {
    if (String(r['roundId']) !== roundId) return;
    const k = roomNo_(r['roomNo']);
    if (!out[k] || String(webPlain_(r['recorded_at'])) >= String(webPlain_(out[k]['recorded_at']))) out[k] = r;
  });
  return out;
}

function roomCheckView_(r) {
  const v = {
    desks: String(r['desks'] || ''), desksNote: String(r['desks_note'] || ''),
    proctor: String(r['proctor'] || ''), proctorNote: String(r['proctor_note'] || ''),
    clean: String(r['clean'] || ''), cleanNote: String(r['clean_note'] || ''),
    note: String(r['note'] || ''), by: String(r['recorded_by'] || ''), at: webPlain_(r['recorded_at']),
  };
  v.ok = v.desks === 'ครบ' && v.proctor === 'ครบ' && v.clean === ROOM_CHECK_OPTS.clean[0];
  return v;
}

/** ห้องสอบของรอบ แบ่งตามโซน + การใช้แต่ละวัน + ผลตรวจ */
function webRooms_(roundId) {
  const round = pubRound_(roundId);
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  const sh = ss.getSheetByName('ExamRooms');
  if (!sh) throw webErr_('NOTFOUND', 'รอบนี้ยังไม่มีชีต ExamRooms');
  const rooms = {};
  readTable_(sh).filter(r => bool_(r['ใช้']) && String(r['ห้องสอบที่'] || '').trim()).forEach(r => {
    const no = roomNo_(r['ห้องสอบที่']);
    rooms[no] = { no: no, roomId: String(r['roomId'] || ''), name: String(r['ชื่อห้อง'] || ''), zone: String(r['โซน'] || ''),
      floor: String(r['ชั้น'] || ''), capacity: Number(r['ความจุ']) || 0, rows: Number(r['จำนวนแถว']) || 0,
      perRow: Number(r['ที่นั่งต่อแถว']) || 0, note: String(r['หมายเหตุ'] || ''), days: {} };
  });

  // การใช้ห้อง: ผู้สอบต่อช่วงเวลา (สูงสุดของวัน = จำนวนโต๊ะที่ต้องใช้)
  let seats = [];
  try { seats = webPubSeats_(roundId); } catch (e) { seats = []; }
  const slot = {};
  seats.forEach(s => {
    const no = roomNo_(s.roomNo);
    const R = rooms[no] = rooms[no] || { no: no, roomId: '', name: s.roomName, zone: s.zone, floor: '', capacity: 0, rows: 0, perRow: 0, note: '', days: {} };
    const D = R.days[s.date] = R.days[s.date] || { date: s.date, start: s.start, end: s.end, n: 0, slots: {}, levels: {}, classes: {}, proctors: [] };
    if (s.start && (!D.start || s.start < D.start)) D.start = s.start;
    if (s.end && (!D.end || s.end > D.end)) D.end = s.end;
    const k = s.start;
    const ids = D.slots[k] = D.slots[k] || {};
    ids[s.id] = 1;
    D.levels[s.level] = 1;
    D.classes[s.cls] = 1;
  });
  // กรรมการ
  try {
    webProctorBoard_(roundId).days.forEach(d => d.rooms.forEach(x => {
      const R = rooms[roomNo_(x.no)];
      if (!R) return;
      const D = R.days[d.date] = R.days[d.date] || { date: d.date, start: x.start, end: x.end, n: 0, slots: {}, levels: {}, classes: {}, proctors: [] };
      D.proctors = [x.p1, x.p2].filter(Boolean);
    }));
  } catch (e) { /* ยังไม่เผยแพร่กรรมการ */ }

  const checks = roomChecks_(roundId);
  const days = {};
  const list = Object.keys(rooms).sort(webNatCmp_).map(no => {
    const R = rooms[no];
    const dl = Object.keys(R.days).sort().map(d => {
      const D = R.days[d];
      days[d] = 1;
      D.n = Object.keys(D.slots).reduce((m, k) => Math.max(m, Object.keys(D.slots[k]).length), 0);
      D.sessions = Object.keys(D.slots).length;
      D.levels = Object.keys(D.levels).filter(Boolean).sort(webNatCmp_);
      D.classes = Object.keys(D.classes).filter(Boolean).sort(webNatCmp_);
      delete D.slots;
      return D;
    });
    R.days = dl;
    R.check = checks[no] ? roomCheckView_(checks[no]) : null;
    R.maxN = dl.reduce((m, D) => Math.max(m, D.n), 0);
    return R;
  });
  // ลำดับโซนตามห้องแรกที่พบ
  const zones = [];
  list.forEach(R => { if (zones.indexOf(R.zone) < 0) zones.push(R.zone); });
  return { roundId: roundId, roundName: String(round['ชื่อรอบ'] || ''), days: Object.keys(days).sort(), zones: zones, rooms: list,
    opts: ROOM_CHECK_OPTS, staff: ['ADMIN', 'MEASURE'].indexOf(webRole_()) >= 0 };
}

/** บันทึก/แก้ไขผลตรวจห้องสอบ (งานวัดผล/แอดมิน) */
function webRoomCheckSave_(u, p) {
  const roundId = String(p.roundId || ''), no = roomNo_(p.roomNo);
  const date = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');   // วันที่ตรวจ
  if (!no) throw webErr_('INPUT', 'ไม่ได้ระบุห้องสอบ');
  const o = {
    desks: String(p.desks || ''), desks_note: String(p.desksNote || '').trim(),
    proctor: String(p.proctor || ''), proctor_note: String(p.proctorNote || '').trim(),
    clean: String(p.clean || ''), clean_note: String(p.cleanNote || '').trim(), note: String(p.note || '').trim(),
  };
  [['desks', 'โต๊ะ-เก้าอี้นั่งสอบ'], ['proctor', 'โต๊ะ-เก้าอี้ครูคุมสอบ'], ['clean', 'ความสะอาด']].forEach(([k, label]) => {
    if (ROOM_CHECK_OPTS[k].indexOf(o[k]) < 0) throw webErr_('INPUT', 'กรุณาเลือกผลตรวจ: ' + label);
    if (o[k] !== ROOM_CHECK_OPTS[k][0] && !o[k === 'desks' ? 'desks_note' : k === 'proctor' ? 'proctor_note' : 'clean_note']) {
      throw webErr_('INPUT', label + ' "' + o[k] + '" — กรุณาระบุรายละเอียดในหมายเหตุ (เช่น ขาด 2 ตัว)');
    }
  });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    let info = { name: '', zone: '' };
    const ex = SpreadsheetApp.openById(String(pubRound_(roundId)['fileId'])).getSheetByName('ExamRooms');
    if (ex) { const r = readTable_(ex).find(x => roomNo_(x['ห้องสอบที่']) === no); if (r) info = { name: String(r['ชื่อห้อง'] || ''), zone: String(r['โซน'] || '') }; }
    const sh = roomCheckSheet_();
    const row = Object.assign({ roundId: roundId, date: date, roomNo: no, roomName: info.name, zone: info.zone }, o,
      { recorded_by: u.name, recorded_email: u.email, recorded_at: nowText_() });
    const old = roomChecks_(roundId)[no];
    if (old) reqUpdateRow_(sh, old._row, row);
    else {
      const H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
      sh.getRange(sh.getLastRow() + 1, 1, 1, H.length).setNumberFormat('@').setValues([H.map(h => (h in row ? row[h] : ''))]);
    }
    logAction_(roundId, 'ROOM_CHECK', 'ห้อง ' + no + ' · ' + o.desks + '/' + o.proctor + '/' + o.clean);
    return { ok: true, updated: !!old };
  } finally { lock.releaseLock(); }
}
