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
      code: String(r['รหัสวิชา'] || ''), subject: String(r['ชื่อวิชา'] || ''), date: webPlain_(r['วันที่']),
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
  return {
    rounds: rounds, roundId: pick.roundId, name: pick.name, version: pick.version, at: pick.at,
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

  return {
    roundId: roundId, layout: layout, date: d, slots: slotList,
    room: { no: roomNo, name: rows[0].roomName, zone: rows[0].zone, cols: cols },
    seats: seats.sort((a, b) => a.row - b.row || a.pos - b.pos), proctors: proctors,
  };
}

/** เลขที่นั่งสอบของนักเรียนทั้งห้องเรียน */
function webSeatClass_(roundId, cls) {
  const rows = webPubSeats_(roundId).filter(r => r.cls === cls);
  if (!rows.length) throw webErr_('NOTFOUND', 'ไม่พบที่นั่งสอบของห้อง ' + cls);
  const names = webExamineeNames_(roundId);
  const lay = {}, stu = {};
  rows.forEach(r => {
    const g = lay[r.layout] = lay[r.layout] || { key: r.layout, slots: {} };
    const sk = r.date + '|' + r.start;
    (g.slots[sk] = g.slots[sk] || { date: r.date, start: r.start, end: r.end, subjects: {} }).subjects[r.code] = r.subject;
    const s = stu[r.id] = stu[r.id] || { id: r.id, no: r.no, name: names[r.id] || '', seats: {} };
    s.seats[r.layout] = { seat: r.seat, roomNo: r.roomNo, roomName: r.roomName, zone: r.zone };
  });
  const layouts = Object.keys(lay).map(k => {
    const slots = Object.keys(lay[k].slots).map(x => lay[k].slots[x]).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    return { key: k, slots: slots.map(s => ({ date: s.date, start: s.start, end: s.end, subjects: Object.keys(s.subjects).sort().map(c => ({ code: c, name: s.subjects[c] })) })) };
  }).sort((a, b) => ((a.slots[0] || {}).date + (a.slots[0] || {}).start).localeCompare((b.slots[0] || {}).date + (b.slots[0] || {}).start));
  return {
    roundId: roundId, cls: cls, layouts: layouts,
    students: Object.keys(stu).map(k => stu[k]).sort((a, b) => a.no - b.no || webNatCmp_(a.id, b.id)),
  };
}
