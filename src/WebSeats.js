/**
 * ============================================================
 *  WebSeats.js — หน้า "ที่นั่งสอบ" ของเว็บแอป (ครูทุกคน · เฉพาะที่เผยแพร่แล้ว)
 * ============================================================
 *  อ่านจาก KJST-Exam-Published!Pub_Seats (ส่วน SEATS ที่เผยแพร่แล้วเท่านั้น)
 *  ชื่อนักเรียนเติมจากชีต Examinees ของไฟล์รอบ · ขนาดห้องจาก ExamRooms ของไฟล์รอบ
 *   seatIndex : วัน → ผัง (ช่วงเวลา/วิชา) → ห้องสอบ และรายชื่อห้องเรียน
 *   seatRoom  : ผังที่นั่งของห้องสอบหนึ่งห้องในผังหนึ่ง + กรรมการของวันนั้น
 *   seatClass : เลขที่นั่งสอบของนักเรียนทั้งห้องเรียน (ทุกผัง) สำหรับครูที่ปรึกษา/ติดบอร์ด
 * ============================================================
 */

/** รอบที่เผยแพร่ที่นั่งแล้ว (ล่าสุดก่อน) */
function webSeatRounds_() {
  const names = webRoundNames_();
  return readTable_(SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Meta'))
    .filter(r => r['ส่วน'] === 'SEATS')
    .map(r => ({ roundId: String(r['roundId']), name: String(r['ชื่อรอบ'] || (names[String(r['roundId'])] || {}).name || r['roundId']),
      version: r['ฉบับที่'], at: webPlain_(r['เผยแพร่เมื่อ']) }))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** แถว Pub_Seats ของรอบ (อ่านครั้งเดียวต่อการรัน) */
function webPubSeats_(roundId) {
  webPubSeats_._c = webPubSeats_._c || {};
  if (webPubSeats_._c[roundId]) return webPubSeats_._c[roundId];
  const rows = readTable_(SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Seats'))
    .filter(r => String(r['roundId']) === roundId)
    .map(r => ({
      id: String(r['รหัสนักเรียน']), level: String(r['ระดับชั้น'] || ''), cls: String(r['ห้องเรียน'] || ''), no: Number(r['เลขที่']) || 0,
      exam: String(r['examId'] || ''), code: String(r['รหัสวิชา'] || ''), subject: String(r['ชื่อวิชา'] || ''), date: webPlain_(r['วันที่']),
      start: webPlain_(r['เริ่ม']), end: webPlain_(r['สิ้นสุด']), roomNo: String(r['ห้องสอบที่'] || ''), roomName: String(r['ชื่อห้องสอบ'] || ''),
      zone: String(r['โซน'] || ''), row: Number(r['แถว']) || 0, pos: Number(r['ลำดับในแถว']) || 0, seat: String(r['เลขที่นั่ง'] || ''),
      layout: String(r['ผัง'] || ''), version: r['ฉบับที่'],
    }));
  if (!rows.length) throw webErr_('NOTFOUND', 'รอบ ' + roundId + ' ยังไม่ได้เผยแพร่ที่นั่งสอบ');
  webPubSeats_._c[roundId] = rows;
  return rows;
}

/** ชื่อนักเรียนจาก Examinees ของไฟล์รอบ */
function webExamineeNames_(roundId) {
  const out = {};
  try {
    const sh = openRoundFile_(roundId).getSheetByName('Examinees');
    if (sh) readTable_(sh).forEach(r => {
      out[String(r['รหัสนักเรียน'])] = (String(r['คำนำหน้า'] || '') + String(r['ชื่อ'] || '') + ' ' + String(r['นามสกุล'] || '')).trim();
    });
  } catch (e) { console.warn('อ่าน Examinees ไม่ได้: ' + e.message); }
  return out;
}

function webNatCmp_(a, b) { return String(a).localeCompare(String(b), 'th', { numeric: true }); }

/** ดัชนี: วัน → ผัง → ห้องสอบ · รายชื่อห้องเรียน */
function webSeatIndex_(roundId) {
  const rounds = webSeatRounds_();
  if (!rounds.length) return { rounds: [], roundId: '' };
  const pick = rounds.find(r => r.roundId === roundId) || rounds[0];
  const rows = webPubSeats_(pick.roundId);

  const L = {};   // ผัง → { slots: {date|start → {...}}, rooms: {no → {..., ids}} }
  const classes = {};
  rows.forEach(r => {
    classes[r.cls] = r.level;
    const g = L[r.layout] = L[r.layout] || { key: r.layout, slots: {}, rooms: {} };
    const sk = r.date + '|' + r.start;
    const s = g.slots[sk] = g.slots[sk] || { date: r.date, start: r.start, end: r.end, subjects: {} };
    s.subjects[r.code] = r.subject;
    const rm = g.rooms[r.roomNo] = g.rooms[r.roomNo] || { no: r.roomNo, name: r.roomName, zone: r.zone, ids: {}, levels: {} };
    rm.ids[r.id] = 1; rm.levels[r.level] = 1;
  });

  const days = {};
  Object.keys(L).forEach(k => {
    const g = L[k];
    const slots = Object.keys(g.slots).map(x => g.slots[x]).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const rooms = Object.keys(g.rooms).sort(webNatCmp_).map(no => {
      const rm = g.rooms[no];
      return { no: rm.no, name: rm.name, zone: rm.zone, n: Object.keys(rm.ids).length, levels: Object.keys(rm.levels).sort(webNatCmp_) };
    });
    const dates = {};
    slots.forEach(s => { dates[s.date] = 1; });
    Object.keys(dates).forEach(d => {
      (days[d] = days[d] || []).push({
        key: k, rooms: rooms,
        slots: slots.filter(s => s.date === d).map(s => ({ start: s.start, end: s.end,
          subjects: Object.keys(s.subjects).sort().map(c => ({ code: c, name: s.subjects[c] })) })),
      });
    });
  });
  // ห้องที่ผู้ใช้คุมในแต่ละวัน (ใช้เลือกห้องให้อัตโนมัติ)
  const mine = {};
  if (REQ_) {
    const ids = myTeacherIds_(REQ_), email = String(REQ_.email || '').toLowerCase();
    readTable_(SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Proctors'))
      .filter(p => String(p['roundId']) === pick.roundId && p['หน้าที่'] !== 'สำรอง' &&
        (ids[String(p['teacherId']).trim().toLowerCase()] || String(p['email']).trim().toLowerCase() === email))
      .forEach(p => { mine[webPlain_(p['วันที่'])] = String(p['ห้องสอบที่'] || ''); });
  }
  return {
    rounds: rounds, roundId: pick.roundId, name: pick.name, version: pick.version, at: pick.at, mine: mine,
    days: Object.keys(days).sort().map(d => ({
      date: d, layouts: days[d].sort((a, b) => String((a.slots[0] || {}).start).localeCompare(String((b.slots[0] || {}).start))),
    })),
    classes: Object.keys(classes).sort(webNatCmp_).map(c => ({ cls: c, level: classes[c] })),
  };
}

/** ผังที่นั่งของห้องสอบหนึ่งห้องในผังหนึ่ง (date ใช้หากรรมการของวันนั้น) */
function webSeatRoom_(roundId, layout, roomNo, date) {
  const rows = webPubSeats_(roundId).filter(r => r.layout === layout && r.roomNo === roomNo);
  if (!rows.length) throw webErr_('NOTFOUND', 'ไม่พบที่นั่งของห้องสอบที่ ' + roomNo + ' ในผัง ' + layout);
  const names = webExamineeNames_(roundId);
  const seen = {}, seats = [], slots = {};
  rows.forEach(r => {
    slots[r.date + '|' + r.start] = { date: r.date, start: r.start, end: r.end };
    if (seen[r.id]) { seen[r.id].codes[r.code] = r.subject; return; }
    const s = seen[r.id] = { id: r.id, name: names[r.id] || '', level: r.level, cls: r.cls, no: r.no, row: r.row, pos: r.pos, seat: r.seat, codes: {} };
    s.codes[r.code] = r.subject;
    seats.push(s);
  });
  seats.forEach(s => { s.subjects = Object.keys(s.codes).sort(); delete s.codes; });

  // ขนาดห้องจาก ExamRooms ของรอบ (ถ้าอ่านได้) ไม่เช่นนั้นใช้ค่าสูงสุดที่พบ
  let cols = null;
  try {
    const er = getExamRooms_(openRoundFile_(roundId)).find(r => ('0' + String(r['ห้องสอบที่']).trim()).slice(-2) === roomNo);
    if (er) cols = seatRoomGeometry_(er).cols;
  } catch (e) { console.warn('อ่านขนาดห้องไม่ได้: ' + e.message); }
  if (!cols) {
    const maxRow = Math.max.apply(null, seats.map(s => s.row));
    cols = [];
    for (let c = 1; c <= maxRow; c++) cols.push(Math.max.apply(null, seats.filter(s => s.row === c).map(s => s.pos).concat([0])));
  }

  const slotList = Object.keys(slots).map(k => slots[k]).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const d = date || (slotList[0] || {}).date;
  const proctors = readTable_(SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Proctors'))
    .filter(p => String(p['roundId']) === roundId && webPlain_(p['วันที่']) === d && String(p['ห้องสอบที่'] || '') === roomNo && p['หน้าที่'] !== 'สำรอง')
    .sort((a, b) => (Number(a['กรรมการคนที่']) || 9) - (Number(b['กรรมการคนที่']) || 9))
    .map(p => ({ n: p['กรรมการคนที่'], name: String(p['ชื่อ-สกุล'] || '') }));

  const subjects = {};
  rows.forEach(r => { subjects[r.code] = r.subject; });
  return {
    roundId: roundId, layout: layout, date: d, slots: slotList, subjects: subjects,
    room: { no: roomNo, name: rows[0].roomName, zone: rows[0].zone, cols: cols },
    seats: seats.sort((a, b) => a.row - b.row || a.pos - b.pos), proctors: proctors,
  };
}

/** เลขที่นั่งสอบของนักเรียนทั้งห้องเรียน — หนึ่งคอลัมน์ต่อวิชาสอบ (ไม่ยุบรวม) + รายการที่เปลี่ยนในฉบับล่าสุด */
function webSeatClass_(roundId, cls) {
  const rows = webPubSeats_(roundId).filter(r => r.cls === cls);
  if (!rows.length) throw webErr_('NOTFOUND', 'ไม่พบที่นั่งสอบของห้อง ' + cls);
  const names = webExamineeNames_(roundId);
  const ex = {}, stu = {};
  rows.forEach(r => {
    const k = r.date + '|' + r.start + '|' + r.code;
    // base = วิชาที่สอบทั้งระดับ (ผัง BASE "ทั้งระดับ …" ใช้เลขที่นั่งเดียวกันทุกวิชา)
    ex[k] = ex[k] || { key: k, date: r.date, start: r.start, end: r.end, code: r.code, name: r.subject,
      layout: r.layout, base: /^ทั้งระดับ/.test(r.layout) };
    const s = stu[r.id] = stu[r.id] || { id: r.id, no: r.no, name: names[r.id] || '', seats: {} };
    s.seats[k] = { seat: r.seat, roomNo: r.roomNo, roomName: r.roomName, zone: r.zone };
  });
  const exams = Object.keys(ex).map(k => ex[k]).sort((a, b) => a.key.localeCompare(b.key));
  const version = rows[0].version;

  // รายการที่เปลี่ยนในฉบับล่าสุด (Pub_Changes)
  const changes = [];
  const chSh = SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Changes');
  if (chSh) readTable_(chSh).filter(c => String(c['roundId']) === roundId && String(c['ห้องเรียน']) === cls &&
      String(c['ฉบับที่']) === String(version)).forEach(c => {
    const id = String(c['รหัสนักเรียน']);
    const k = webPlain_(c['วันที่']) + '|' + webPlain_(c['เริ่ม']) + '|' + String(c['รหัสวิชา']);
    if (stu[id] && stu[id].seats[k]) stu[id].seats[k].changed = true;
    changes.push({ id: id, no: stu[id] ? stu[id].no : '', name: stu[id] ? stu[id].name : '', code: String(c['รหัสวิชา'] || ''),
      date: webPlain_(c['วันที่']), start: webPlain_(c['เริ่ม']), type: String(c['ประเภท'] || ''),
      from: String(c['เดิม'] || ''), to: String(c['ใหม่'] || '') });
  });
  return {
    roundId: roundId, cls: cls, version: version, exams: exams, changes: changes,
    students: Object.keys(stu).map(k => stu[k]).sort((a, b) => a.no - b.no || webNatCmp_(a.id, b.id)),
  };
}

/** ค้นหาที่นั่งนักเรียน (ชื่อ / รหัส / ห้องเรียน) สูงสุด 60 คน */
function webSearchSeats_(roundId, q) {
  q = String(q || '').trim();
  if (q.length < 2) throw webErr_('INPUT', 'พิมพ์อย่างน้อย 2 ตัวอักษร');
  const rows = webPubSeats_(roundId);
  const names = webExamineeNames_(roundId);
  const key = q.toLowerCase().replace(/\s+/g, '');
  const hit = {};
  rows.forEach(r => {
    if (hit[r.id] !== undefined) return;
    const nm = (names[r.id] || '').toLowerCase().replace(/\s+/g, '');
    hit[r.id] = r.id.indexOf(key) >= 0 || r.cls === q || nm.indexOf(key) >= 0;
  });
  const ids = Object.keys(hit).filter(id => hit[id]);
  const pick = ids.slice(0, 60), set = {};
  pick.forEach(id => { set[id] = { id: id, name: names[id] || '', exams: [] }; });
  rows.forEach(r => {
    const s = set[r.id];
    if (!s) return;
    s.cls = r.cls; s.no = r.no; s.level = r.level;
    s.exams.push({ date: r.date, start: r.start, end: r.end, code: r.code, subject: r.subject, seat: r.seat, roomNo: r.roomNo, roomName: r.roomName, zone: r.zone });
  });
  const list = pick.map(id => set[id]).sort((a, b) => webNatCmp_(a.cls, b.cls) || a.no - b.no);
  list.forEach(s => s.exams.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)));
  return { q: q, total: ids.length, students: list };
}

/* ======================= ภาพรวมการสอบ ======================= */

/** รอบที่เผยแพร่แล้ว พร้อมสถานะแต่ละส่วน ช่วงวันสอบ และเป็นรอบทดสอบหรือไม่ */
function webPubRounds_() {
  const pubSS = SpreadsheetApp.openById(getConfig('PUBLISHED_ID'));
  const test = String(getConfig('TEST_ROUNDS') || '').split(',').map(x => x.trim()).filter(Boolean);
  const R = {};
  readTable_(pubSS.getSheetByName('Pub_Meta')).forEach(m => {
    const id = String(m['roundId']);
    const g = R[id] = R[id] || { roundId: id, name: String(m['ชื่อรอบ'] || id), type: String(m['ประเภท'] || ''), parts: {}, test: test.indexOf(id) >= 0 };
    g.parts[String(m['ส่วน'])] = { version: m['ฉบับที่'], at: webPlain_(m['เผยแพร่เมื่อ']), count: m['จำนวนรายการ'] };
  });
  const sch = readTable_(SpreadsheetApp.openById(getConfig('PUBLIC_SCHEDULE_ID')).getSheetByName('Pub_Schedule'));
  sch.forEach(r => {
    const g = R[String(r['roundId'])];
    if (!g) return;
    const d = webPlain_(r['วันที่']);
    g.days = g.days || {};
    g.days[d] = 1;
  });
  let DL = {};
  try { DL = webDeadlines_(); } catch (e) { console.warn('Deadlines', e); }
  return Object.keys(R).map(k => {
    const g = R[k];
    g.days = Object.keys(g.days || {}).sort();
    g.deadlines = DL[k] || [];
    return g;
  }).sort((a, b) => String(b.days[0] || '').localeCompare(String(a.days[0] || '')));
}

/** ห้องที่ปรึกษาของผู้ใช้ (ชีต ครูที่ปรึกษา ในฐานข้อมูลนักเรียน · รหัสครูเป็นตัวเลขไม่มี T) */
function webMyClasses_(u) {
  const ids = myTeacherIds_(u);
  const num = {};
  Object.keys(ids).forEach(id => { const m = id.match(/^t?0*(\d+)$/i); if (m) num[m[1]] = 1; });
  try {
    const sh = SpreadsheetApp.openById(getConfig('STUDENT_DB_ID')).getSheetByName('ครูที่ปรึกษา');
    if (!sh) return [];
    return readTable_(sh).filter(r => [r['รหัสครู 1'], r['รหัสครู 2']].some(x => {
      const m = String(x || '').match(/^t?0*(\d+)$/i); return m && num[m[1]];
    })).map(r => String(r['ชั้น/ห้อง']));
  } catch (e) {
    console.warn('อ่านชีตครูที่ปรึกษาไม่ได้: ' + e.message);
    return [];
  }
}

/** ตารางคุมสอบทั้งโรงเรียนของวันหนึ่ง */
function webProctorBoard_(roundId) {
  const rows = readTable_(SpreadsheetApp.openById(getConfig('PUBLISHED_ID')).getSheetByName('Pub_Proctors'))
    .filter(p => String(p['roundId']) === roundId);
  if (!rows.length) throw webErr_('NOTFOUND', 'รอบ ' + roundId + ' ยังไม่ได้เผยแพร่ตารางคุมสอบ');
  const days = {};
  rows.forEach(p => {
    const d = webPlain_(p['วันที่']);
    const g = days[d] = days[d] || { date: d, rooms: {}, reserves: [] };
    if (p['หน้าที่'] === 'สำรอง') { g.reserves.push(String(p['ชื่อ-สกุล'])); return; }
    const no = String(p['ห้องสอบที่'] || '');
    const r = g.rooms[no] = g.rooms[no] || { no: no, name: String(p['ชื่อห้อง'] || ''), zone: String(p['โซน'] || ''),
      start: webPlain_(p['เริ่ม']), end: webPlain_(p['สิ้นสุด']), p1: '', p2: '' };
    if (Number(p['กรรมการคนที่']) === 2) r.p2 = String(p['ชื่อ-สกุล']); else if (!r.p1) r.p1 = String(p['ชื่อ-สกุล']); else r.p2 = String(p['ชื่อ-สกุล']);
  });
  return {
    roundId: roundId, version: rows[0]['ฉบับที่'],
    days: Object.keys(days).sort().map(d => ({ date: d, reserves: days[d].reserves,
      rooms: Object.keys(days[d].rooms).sort(webNatCmp_).map(k => days[d].rooms[k]) })),
  };
}
