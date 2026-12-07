/**
 * ============================================================
 *  SeatViewer.js — ⑥ ดูผังที่นั่งสอบ (Dashboard ในหน้าต่าง Google Sheets)
 * ============================================================
 *  อ่านผลจากชีต SeatLayouts / RoomPlan / Seats / ExamRooms ของไฟล์รอบสอบ
 *  แล้วเปิดหน้า SeatViewerPage.html: เลือกวัน → ผัง → ห้องสอบ, ภาพรวมทุกห้อง, ค้นหาชื่อ/รหัส/ห้องเรียน
 *  ข้อมูลไม่ออกนอก Google — เปิดได้เฉพาะ ADMIN / MEASURE
 * ============================================================
 */

/** เมนู ⑥ */
function menuSeatViewer() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('ดูผังที่นั่งสอบ', r => r['สถานะ'] !== STATUS.CLOSED);
  if (!roundId) return;
  const t = HtmlService.createTemplateFromFile('SeatViewerPage');
  t.roundId = roundId;
  const html = t.evaluate().setWidth(1500).setHeight(920).setTitle('ผังที่นั่งสอบ ' + roundId);
  SpreadsheetApp.getUi().showModelessDialog(html, 'ผังที่นั่งสอบ · ' + roundId);
}

/**
 * ข้อมูลสำหรับหน้า Dashboard (เรียกจาก google.script.run)
 * @return {string} JSON
 */
function getSeatViewerData(roundId) {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const ss = openRoundFile_(roundId);
  const need = ['SeatLayouts', 'RoomPlan', 'Seats', 'ExamRooms'];
  need.forEach(n => { if (!ss.getSheetByName(n)) throw new Error('ไม่พบชีต ' + n + ' ในไฟล์รอบสอบ'); });

  const layouts = readTable_(ss.getSheetByName('SeatLayouts')).map(r => ({
    key: String(r['ผัง']), type: String(r['ประเภท']), units: String(r['หน่วยจัด']),
    usedBy: String(r['ใช้กับ']).split(' · ').filter(Boolean), count: Number(r['ผู้สอบ']) || 0,
    rooms: Number(r['ห้องที่ใช้']) || 0, note: String(r['หมายเหตุ'] || ''),
  }));
  if (!layouts.length) throw new Error('ยังไม่มีผลการจัดที่นั่ง — รันเมนู ⑤ จัดที่นั่งสอบ ก่อน');
  const li = {};
  layouts.forEach((l, i) => { li[l.key] = i; });

  const rooms = getExamRooms_(ss).map(r => {
    const g = seatRoomGeometry_(r);
    return { no: g.no, name: g.name, cap: g.cap, cols: g.cols, zone: String(r['โซน'] || '') };
  });

  const plan = readTable_(ss.getSheetByName('RoomPlan')).map(r => [
    li[String(r['ผัง'])], ('0' + String(r['ห้องสอบที่'])).slice(-2), Number(r['รวม']) || 0, Number(r['ความจุ']) || 0,
    String(r['แถวที่ใช้'] || ''), String(r['รายละเอียด'] || ''),
  ]);

  // [ผัง, รหัส, ชื่อ, ระดับ, ห้องเรียน, เลขที่, หน่วยจัด, กลุ่ม, ห้องสอบที่, แถว, โต๊ะ, ลำดับที่นั่ง, เลขที่นั่ง]
  const seats = readTable_(ss.getSheetByName('Seats')).map(r => [
    li[String(r['ผัง'])], String(r['รหัสผู้สอบ']), String(r['ชื่อ-สกุล']), String(r['ระดับชั้น']), String(r['ห้องเรียน']),
    Number(r['เลขที่']) || 0, String(r['หน่วยจัด']), String(r['กลุ่ม']), ('0' + String(r['ห้องสอบที่'])).slice(-2),
    Number(r['แถว']) || 0, Number(r['ลำดับในแถว']) || 0, Number(r['ลำดับที่นั่ง']) || 0, String(r['เลขที่นั่ง']),
  ]);

  const names = {};
  readTable_(ss.getSheetByName('Schedule')).forEach(x => {
    if (x['ประเภท'] === 'สอบ') names[String(x['รหัสวิชา'])] = String(x['ชื่อวิชา']);
  });

  const st = getKeyValues_(ss.getSheetByName('Settings'));
  return JSON.stringify({
    roundId: roundId, roundName: st['ROUND_NAME'] || roundId, generated: nowText_(),
    layouts: layouts, rooms: rooms, plan: plan, seats: seats, subjects: names,
  });
}
