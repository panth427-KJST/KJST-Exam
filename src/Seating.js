/**
 * ============================================================
 *  Seating.js — ⑤ จัดที่นั่งสอบ (ชีต SeatLayouts / RoomPlan / Seats)
 * ============================================================
 *  ข้อมูลที่ใช้ (ในไฟล์รอบสอบ): Schedule, Examinees, ElectiveGroups, ExamTakers, ExamRooms
 *
 *  1) แบ่งผังที่นั่ง
 *     BASE  — ผังทั้งระดับ ของชุดระดับชั้นที่สอบวันเดียวกัน (เช่น ม.1–3 / ม.4–6)
 *             ทุกช่วงเวลาที่ "ทุกคนในระดับนั้นสอบ" ใช้ผังนี้ร่วมกัน (เลขที่นั่งเดิมตลอดรอบ)
 *     SLOT  — ช่วงเวลาที่มีบางคนไม่สอบ (เช่น ช่วงวิชากลุ่มเลือก) จัดผังใหม่เฉพาะคนที่สอบ
 *             หน่วยจัด = รายวิชา (examId)
 *  2) กติกาจัดที่นั่ง
 *     - ห้องสอบมี "จำนวนแถว" แนวตั้ง แต่ละแถวมี "ที่นั่งต่อแถว" แถวท้ายรับเศษ (ตาม ExamRooms)
 *     - ห้องละ 2 หน่วย: หน่วย A นั่งแถวคี่ หน่วย B นั่งแถวคู่ (สลับแถว) — เลือกหน่วยที่เหลือมากสุด
 *       และพยายามให้ A, B ต่างระดับกัน · หน่วยที่ 3 ใส่ได้เฉพาะแถวที่ว่างทั้งแถวและไม่ติดกัน
 *     - หน่วยเดียวกันไม่นั่งแถวติดกัน
 *     - เรียงจากห้องเรียน/กลุ่มที่ 1 ไปกลุ่มสุดท้าย ตามเลขที่ · นั่งจากหน้าห้องไปหลังห้องทีละแถว
 *     - ห้องเรียน/กลุ่มที่ถูกแบ่งข้ามห้องสอบ ต้องมีอย่างน้อย SEAT_MIN_GROUP คนในแต่ละห้อง
 *       (เหลือเศษ 1 คน → ดึงคนก่อนหน้าไปห้องถัดไปด้วย ที่นั่งนั้นว่าง)
 *     - ห้องสุดท้ายมีน้อยกว่า SEAT_MIN_LAST_ROOM คน → ยกแถวจากห้องก่อนหน้ามาเฉลี่ยให้ใกล้เคียงกัน
 *  3) เลขที่นั่ง = ห้องสอบที่-ชื่อห้อง-ลำดับที่นั่ง เช่น 01-ม.4/1-07
 *     ลำดับที่นั่งนับตามตำแหน่งโต๊ะ ตามกติกา SEAT_PATH ใน Rules
 *       TB (ค่าเริ่มต้น สอบภายใน): ทุกแถวนับจากหน้าห้องไปหลังห้อง เริ่มแถวซ้ายสุด (แถว 1 โต๊ะ 1 = 01)
 *       U : แบบตัว U — แถวคี่หน้า→หลัง แถวคู่หลัง→หน้า
 *     "ลำดับในแถว" (โต๊ะ) นับจากหน้าห้องเสมอ ใช้วาดผัง
 * ============================================================
 */

const SEAT_STEP = '⑤ จัดที่นั่งสอบ';

/** เมนู ⑤ */
function menuBuildSeats() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('จัดที่นั่งสอบ', r => [STATUS.DRAFT, STATUS.EDITING].indexOf(r['สถานะ']) >= 0);
  if (!roundId) return;
  const ss = openRoundFile_(roundId);
  ['ExamRooms', 'SeatLayouts', 'RoomPlan', 'Seats'].forEach(n => {
    if (!ss.getSheetByName(n)) throw new Error('ไฟล์รอบนี้ยังไม่มีชีต ' + n + ' — ให้แอดมินรัน "อัปเดตโครงสร้างไฟล์รอบสอบ" ก่อน');
  });
  const seats = ss.getSheetByName('Seats');
  if (seats.getLastRow() > 1) {
    const ui = SpreadsheetApp.getUi();
    const ok = ui.alert('จัดที่นั่งใหม่', 'ชีต Seats มีผลการจัดเดิมอยู่แล้ว จัดใหม่จะเขียนทับทั้งหมด\nดำเนินการต่อ?', ui.ButtonSet.OK_CANCEL);
    if (ok !== ui.Button.OK) return;
  }
  const res = buildSeats_(roundId, ss);
  logAction_(roundId, 'BUILD_SEATS', res.summary);
  ss.setActiveSheet(ss.getSheetByName('RoomPlan'));
  alert_(res.summary + (res.problems ? '\n\n⚠ พบรายการที่ต้องตรวจ ' + res.problems + ' รายการ ดูที่ชีต Checks' : '\n\n✓ ผ่านเงื่อนไขทั้งหมด'));
}

/**
 * จัดที่นั่งทั้งรอบ แล้วเขียนชีต SeatLayouts / RoomPlan / Seats / Checks
 * @return {{summary:string, problems:number}}
 */
function buildSeats_(roundId, ss) {
  ss = ss || openRoundFile_(roundId);
  const settings = getKeyValues_(ss.getSheetByName('Settings'));
  if (settings['ROUND_TYPE'] === 'EXT') throw new Error('การจัดที่นั่งรอบภายนอกจะเพิ่มภายหลัง');

  const opt = {
    maxUnits: Number(getRule('LEVELS_PER_ROOM_MAX')) || 3,
    minGroup: Number(getRule('SEAT_MIN_GROUP')) || 2,
    minLast: Number(getRule('SEAT_MIN_LAST_ROOM')) || 14,
    path: String(getRule('SEAT_PATH') || 'TB').toUpperCase() === 'U' ? 'U' : 'TB',
  };
  const checks = [];
  const add = (level, item, detail) => checks.push([nowText_(), SEAT_STEP, level, item, detail]);

  // ---------- ห้องสอบ ----------
  const rooms = getExamRooms_(ss).map(r => seatRoomGeometry_(r));
  if (!rooms.length) throw new Error('ยังไม่ได้เลือกห้องสอบในชีต ExamRooms (รันเมนู ④ ก่อน)');

  // ---------- ข้อมูลผู้สอบ ----------
  const exams = readTable_(ss.getSheetByName('Schedule')).filter(r => r['ประเภท'] === 'สอบ');
  const takers = readTable_(ss.getSheetByName('ExamTakers'));
  if (!takers.length) throw new Error('ยังไม่มีรายชื่อผู้เข้าสอบ (รันเมนู ③ ก่อน)');
  const stale = seatStaleTakers_(exams, takers);
  if (stale.length) {
    throw new Error('ExamTakers ไม่ตรงกับตารางสอบปัจจุบัน (' + stale.slice(0, 5).join(', ') +
      (stale.length > 5 ? ' …' : '') + ')\nให้รันเมนู ③ สร้างรายชื่อผู้เข้าสอบรายวิชา ใหม่ก่อน');
  }
  const students = readTable_(ss.getSheetByName('Examinees')).filter(r => String(r['สอบ']).toUpperCase() !== 'N');
  const groupOf = {}; // รหัสวิชา|รหัสนักเรียน → กลุ่ม
  const gSheet = ss.getSheetByName('ElectiveGroups');
  if (gSheet) readTable_(gSheet).forEach(g => {
    groupOf[String(g['รหัสวิชา']).trim() + '|' + String(g['รหัสนักเรียน']).trim()] = String(g['หมายเหตุ'] || '').trim() || 'กลุ่มเลือก';
  });

  // ---------- แบ่งผัง ----------
  const layouts = seatPlanLayouts_(exams, takers, students, groupOf);

  const layoutRows = [], planRows = [], seatRows = [];
  let usedMax = 0;
  layouts.forEach(L => {
    const res = seatAllocateBalanced_(L.units, rooms, opt);
    if (res.left.length) {
      add(L.levels, L.key + ': ห้องสอบไม่พอ', 'ยังจัดไม่ได้ ' + res.left.map(x => x.name + ' ' + x.n + ' คน').join(', ') +
        ' — เพิ่มห้องในชีต ExamRooms แล้วจัดใหม่');
    }
    res.problems.forEach(p => add(L.levels, L.key + ': ' + p.item, p.detail));
    if (res.balanced) {
      add(L.levels, L.key + ': ยกแถวเฉลี่ยห้องสุดท้าย', res.balanced);
    }
    usedMax = Math.max(usedMax, res.plan.length);

    const total = res.plan.reduce((s, r) => s + r.count, 0);
    layoutRows.push([L.key, L.type, L.units.map(u => u.name + ' (' + u.q.length + ')').join(', '), L.usedBy.join(' · '),
      L.examIds.join(', '), total, res.plan.length, L.note || '']);

    res.plan.forEach(r => {
      const units = r.units; // [{name, n}]
      const u = i => units[i] || { name: '', n: '' };
      planRows.push([L.key, r.no, r.roomId, r.name, u(0).name, u(1).name, u(2).name, u(0).n, u(1).n, u(2).n,
        r.count, r.cap, r.cap - r.count, r.colPattern, r.detail]);
      r.seats.forEach(s => {
        const e = s.entry;
        seatRows.push([L.key, e.id, e.fullName, e.level, e.room, e.number, s.unit, e.label,
          r.no, r.name, s.col, s.desk, ('0' + s.pos).slice(-2), r.no + '-' + r.name + '-' + ('0' + s.pos).slice(-2)]);
      });
    });
  });

  // ---------- เขียนผล ----------
  seatWriteTable_(ss.getSheetByName('SeatLayouts'), ROUND_TAIL_SHEETS.SeatLayouts.headers, layoutRows);
  seatWriteTable_(ss.getSheetByName('RoomPlan'), ROUND_TAIL_SHEETS.RoomPlan.headers, planRows);
  seatWriteTable_(ss.getSheetByName('Seats'), ROUND_TAIL_SHEETS.Seats.headers, seatRows);

  const ck = ss.getSheetByName('Checks');
  const keep = readTable_(ck).filter(r => r['ขั้น'] !== SEAT_STEP).map(r => ROUND_TAIL_SHEETS.Checks.headers.map(h => r[h]));
  seatWriteTable_(ck, ROUND_TAIL_SHEETS.Checks.headers, keep.concat(checks));

  const problems = checks.filter(c => String(c[3]).indexOf('ยกแถวเฉลี่ย') < 0).length;
  const summary = 'จัดที่นั่งสอบรอบ ' + roundId + ' แล้ว ' + layouts.length + ' ผัง\n' +
    layoutRows.map(r => '• ' + r[0] + ': ' + r[5] + ' คน ใช้ ' + r[6] + ' ห้อง').join('\n') +
    '\nใช้ห้องสอบสูงสุด ' + usedMax + ' จาก ' + rooms.length + ' ห้อง · ที่นั่งรวม ' + seatRows.length + ' รายการ';
  return { summary: summary, problems: problems };
}

/* ======================= แบ่งผัง ======================= */

/**
 * แบ่งช่วงสอบเป็นผัง BASE / SLOT
 * @return {Array<{key,type,levels,units,usedBy,examIds,note}>}
 */
function seatPlanLayouts_(exams, takers, students, groupOf) {
  const fullName = s => String(s['คำนำหน้า']) + s['ชื่อ'] + ' ' + s['นามสกุล'];
  const levelCount = {};
  students.forEach(s => { levelCount[s['ระดับชั้น']] = (levelCount[s['ระดับชั้น']] || 0) + 1; });

  const examById = {};
  exams.forEach(x => { examById[String(x['examId'])] = x; });

  // ช่วงเวลา (วันที่+เริ่ม) → ผู้สอบ
  const slots = {};
  takers.forEach(t => {
    const key = String(t['วันที่']) + ' ' + String(t['เริ่ม']);
    const sl = slots[key] = slots[key] || { key: key, date: String(t['วันที่']), start: String(t['เริ่ม']), takers: [], exams: {} };
    sl.takers.push(t);
    sl.exams[String(t['examId'])] = 1;
  });

  // ระดับชั้นที่สอบในแต่ละวัน
  const dayLevels = {};
  takers.forEach(t => { (dayLevels[String(t['วันที่'])] = dayLevels[String(t['วันที่'])] || {})[t['ระดับ/กลุ่ม']] = 1; });

  const layouts = {};
  const order = [];
  Object.keys(slots).sort().forEach(k => {
    const sl = slots[k];
    // ช่วงนี้ "ทั้งระดับ" ถ้าทุกระดับที่สอบในช่วงนี้ มีผู้สอบครบทุกคน
    const per = {};
    sl.takers.forEach(t => { (per[t['ระดับ/กลุ่ม']] = per[t['ระดับ/กลุ่ม']] || {})[String(t['รหัสผู้สอบ'])] = 1; });
    const full = Object.keys(per).every(lv => Object.keys(per[lv]).length === levelCount[lv]);
    const examIds = Object.keys(sl.exams).sort();
    const timeText = sl.date + ' ' + sl.start + ' (' + examIds.map(id => examById[id] ? examById[id]['รหัสวิชา'] : id).join(', ') + ')';

    if (full) {
      const lvs = Object.keys(dayLevels[sl.date]).sort();
      const key = 'ทั้งระดับ ' + lvs.join(',');
      if (!layouts[key]) {
        const units = lvs.map(lv => ({
          name: lv, level: lv,
          q: students.filter(s => s['ระดับชั้น'] === lv)
            .map(s => ({ id: String(s['รหัสนักเรียน']), fullName: fullName(s), level: lv, room: String(s['ห้องเรียน']),
              number: s['เลขที่'], label: String(s['ห้องเรียน']), rank: 0 }))
            .sort(seatEntryCmp_),
        }));
        layouts[key] = { key: key, type: 'BASE', levels: lvs.join(','), units: units, usedBy: [], examIds: [] };
        order.push(key);
      }
      layouts[key].usedBy.push(timeText);
      layouts[key].examIds = layouts[key].examIds.concat(examIds);
    } else {
      const key = 'ช่วง ' + sl.date + ' ' + sl.start;
      const units = examIds.map(id => {
        const x = examById[id] || {};
        const code = String(x['รหัสวิชา'] || '');
        return {
          name: code || id, level: String(x['ระดับชั้น'] || ''),
          q: sl.takers.filter(t => String(t['examId']) === id).map(t => {
            const isGroup = t['ที่มา'] === 'กลุ่มเลือก';
            const id2 = String(t['รหัสผู้สอบ']);
            return { id: id2, fullName: t['ชื่อ-สกุล'], level: t['ระดับ/กลุ่ม'], room: String(t['ห้องเรียน']), number: t['เลขที่'],
              label: isGroup ? (groupOf[code + '|' + id2] || 'กลุ่มเลือก') : String(t['ห้องเรียน']), rank: isGroup ? 1 : 0 };
          }).sort(seatEntryCmp_),
        };
      });
      const lvs = Object.keys(per).sort();
      layouts[key] = { key: key, type: 'SLOT', levels: lvs.join(','), units: units, usedBy: [timeText], examIds: examIds,
        note: 'เฉพาะผู้ที่มีสอบในช่วงนี้ — ผู้ที่ไม่มีสอบไม่ต้องเข้าห้องสอบ' };
      order.push(key);
    }
  });
  return order.map(k => layouts[k]);
}

/** เรียง: ห้อง/ทั้งระดับก่อนกลุ่มเลือก → ห้องเรียน/กลุ่ม (เรียงตัวเลขแบบธรรมชาติ) → ห้องเรียน → เลขที่ */
function seatEntryCmp_(a, b) {
  return (a.rank - b.rank) || seatNatCmp_(a.label, b.label) || seatNatCmp_(a.room, b.room) || (Number(a.number) - Number(b.number));
}
function seatNatCmp_(a, b) {
  return String(a).localeCompare(String(b), 'th', { numeric: true });
}

/* ======================= อัลกอริทึมจัดที่นั่ง ======================= */

/** แปลงแถวของ ExamRooms เป็นรูปห้อง { no, roomId, name, cap, cols:[จำนวนโต๊ะต่อแถว] } */
function seatRoomGeometry_(r) {
  const cap = Number(r['ความจุ']) || 0;
  const ncol = Number(r['จำนวนแถว']) || 6;
  const per = Number(r['ที่นั่งต่อแถว']) || Math.ceil(cap / ncol);
  if (ncol * per < cap) throw new Error('ห้อง ' + r['ชื่อห้อง'] + ': จำนวนแถว × ที่นั่งต่อแถว (' + ncol + '×' + per + ') น้อยกว่าความจุ ' + cap);
  const cols = [];
  let left = cap;
  for (let i = 0; i < ncol && left > 0; i++) { const n = Math.min(per, left); cols.push(n); left -= n; }
  return { no: ('0' + String(r['ห้องสอบที่']).trim()).slice(-2), roomId: r['roomId'], name: String(r['ชื่อห้อง']), cap: cap, cols: cols };
}

/**
 * จัดที่นั่ง + ยกแถวเฉลี่ยห้องสุดท้าย
 * @return {{plan:Object[], left:Object[], problems:Object[], balanced:string}}
 */
function seatAllocateBalanced_(units, rooms, opt) {
  let res = seatAllocate_(units, rooms, opt, null);
  res.balanced = '';
  const p = res.plan.length;
  if (res.left.length || p < 2 || res.plan[p - 1].count >= opt.minLast) return res;

  const before = res.plan[p - 1].count;
  const ncol = rooms[p - 2].cols.length;
  let best = null;
  for (let m = 1; m < ncol; m++) {
    const limit = {}; limit[p - 2] = ncol - m;
    const r2 = seatAllocate_(units, rooms, opt, limit);
    if (r2.left.length || r2.plan.length !== p || r2.problems.length) continue;
    const d = Math.abs(r2.plan[p - 1].count - r2.plan[p - 2].count);
    if (!best || d < best.d) best = { d: d, m: m, res: r2 };
  }
  if (!best) {
    res.problems.push({ item: 'ห้องสุดท้ายมีผู้สอบน้อย', detail: 'ห้องสอบที่ ' + res.plan[p - 1].no + ' มี ' + before + ' คน และยกแถวเฉลี่ยไม่ได้' });
    return res;
  }
  res = best.res;
  res.balanced = 'ห้องสุดท้ายเดิมมี ' + before + ' คน → ยก ' + best.m + ' แถวจากห้องสอบที่ ' + res.plan[p - 2].no +
    ' ไปห้องสอบที่ ' + res.plan[p - 1].no + ' ได้ ' + res.plan[p - 2].count + ' / ' + res.plan[p - 1].count + ' คน';
  return res;
}

/**
 * จัดที่นั่งตามลำดับห้อง (greedy)
 * @param {Object[]} units  [{name, level, q:[entry]}]  entry.label = ห้องเรียน/กลุ่ม
 * @param {Object[]} rooms  จาก seatRoomGeometry_
 * @param {{maxUnits,minGroup}} opt
 * @param {Object} limit    { index ห้อง: จำนวนแถวที่ใช้ } (สำหรับยกแถว)
 */
function seatAllocate_(units, rooms, opt, limit) {
  const U = units.map(u => {
    const tot = {};
    u.q.forEach(e => { tot[e.label] = (tot[e.label] || 0) + 1; });
    return { name: u.name, level: u.level, q: u.q.slice(), tot: tot };
  });
  const plan = [], problems = [];

  for (let ri = 0; ri < rooms.length; ri++) {
    const live = U.filter(u => u.q.length);
    if (!live.length) break;
    const room = rooms[ri];
    const cols = (limit && limit[ri] != null) ? room.cols.slice(0, limit[ri]) : room.cols.slice();
    live.sort((a, b) => b.q.length - a.q.length);
    const A = live[0];
    const B = live.slice(1).find(u => u.level !== A.level) || live[1] || null;

    const used = cols.map(() => null); // {unit, list}
    const fill = (unit, idx) => {
      const capU = idx.reduce((s, i) => s + cols[i], 0);
      const k = seatTakeCount_(unit, capU, opt.minGroup);
      const got = unit.q.splice(0, k);
      let p = 0;
      idx.forEach(i => { const n = Math.min(cols[i], got.length - p); if (n > 0) { used[i] = { unit: unit, list: got.slice(p, p + n) }; p += n; } });
    };
    fill(A, cols.map((_, i) => i).filter(i => i % 2 === 0));
    if (B) fill(B, cols.map((_, i) => i).filter(i => i % 2 === 1));

    // หน่วยที่ 3: แถวที่ว่างทั้งแถว ไม่ติดกัน และไม่ติดแถวของตัวเอง
    if (opt.maxUnits >= 3) {
      const rest = U.filter(u => u.q.length && u !== A && u !== B).sort((a, b) => b.q.length - a.q.length);
      if (rest.length) {
        const pick = [];
        used.forEach((x, i) => { if (!x && pick.every(j => Math.abs(i - j) > 1)) pick.push(i); });
        if (pick.length) fill(rest[0], pick);
      }
    }

    // สรุปห้อง
    const seats = [], unitsIn = [], detail = {};
    let pos = 0;
    cols.forEach((n, i) => {
      const x = used[i];
      if (x) {
        // ลำดับที่นั่ง: TB = โต๊ะ 1 → n ทุกแถว · U = แถวคู่นับย้อนจากโต๊ะหลังสุดของแถว
        x.list.forEach((e, j) => seats.push({ entry: e, unit: x.unit.name, col: i + 1, desk: j + 1,
          pos: pos + (opt.path === 'U' && i % 2 === 1 ? n - j : j + 1) }));
        let ui = unitsIn.find(v => v.name === x.unit.name);
        if (!ui) { ui = { name: x.unit.name, n: 0 }; unitsIn.push(ui); }
        ui.n += x.list.length;
      }
      pos += n;
    });
    seats.forEach(s => {
      const d = detail[s.unit] = detail[s.unit] || [];
      const last = d[d.length - 1];
      if (last && last.label === s.entry.label) { last.to = s.entry.number; last.n++; }
      else d.push({ label: s.entry.label, isRoom: s.entry.label === s.entry.room, from: s.entry.number, to: s.entry.number, n: 1 });
    });
    const detailText = unitsIn.map(v => v.name + ': ' + detail[v.name].map(d => d.isRoom
      ? d.label + ' เลขที่ ' + d.from + (d.to !== d.from ? '-' + d.to : '') + ' (' + d.n + ')'
      : d.label + ' (' + d.n + ')').join(', ')).join(' | ');
    const colPattern = cols.map((_, i) => used[i] ? String.fromCharCode(65 + unitsIn.findIndex(v => v.name === used[i].unit.name)) : '·').join(' ');

    // ตรวจกติกาในห้อง
    for (let i = 1; i < cols.length; i++) {
      if (used[i] && used[i - 1] && used[i].unit === used[i - 1].unit) {
        problems.push({ item: 'หน่วยเดียวกันนั่งแถวติดกัน', detail: 'ห้องสอบที่ ' + room.no + ' ' + used[i].unit.name + ' แถว ' + i + '-' + (i + 1) });
      }
    }
    Object.keys(detail).forEach(un => {
      const byLabel = {};
      detail[un].forEach(d => { byLabel[d.label] = (byLabel[d.label] || 0) + d.n; });
      const unit = U.find(u => u.name === un);
      Object.keys(byLabel).forEach(lb => {
        if (byLabel[lb] < opt.minGroup && unit.tot[lb] >= opt.minGroup) {
          problems.push({ item: 'ห้องเรียน/กลุ่มมีน้อยกว่า ' + opt.minGroup + ' คนในห้องสอบ', detail: 'ห้องสอบที่ ' + room.no + ' ' + un + ' ' + lb + ' มี ' + byLabel[lb] + ' คน' });
        }
      });
    });

    plan.push({ no: room.no, roomId: room.roomId, name: room.name, cap: room.cap, count: seats.length,
      units: unitsIn, seats: seats, colPattern: colPattern, detail: detailText });
  }
  const left = U.filter(u => u.q.length).map(u => ({ name: u.name, n: u.q.length }));
  return { plan: plan, left: left, problems: problems };
}

/**
 * จำนวนคนที่ตัดจากหน่วยเข้าห้องนี้ (ไม่เกิน cap) โดยไม่ให้ห้องเรียน/กลุ่มใดเหลือน้อยกว่า minGroup คน
 * ทั้งในห้องนี้และในห้องถัดไป (กลุ่มที่มีทั้งหมดน้อยกว่า minGroup ไม่บังคับ)
 */
function seatTakeCount_(unit, cap, minGroup) {
  const q = unit.q;
  const k0 = Math.min(cap, q.length);
  let k = k0;
  while (k > 0 && k < q.length) {
    const lb = q[k - 1].label;
    if (q[k].label !== lb || unit.tot[lb] < minGroup) break;
    let rem = 0; for (let i = k; i < q.length && q[i].label === lb; i++) rem++;
    let inRoom = 0; for (let i = k - 1; i >= 0 && q[i].label === lb; i--) inRoom++;
    if (rem < minGroup) { k -= (minGroup - rem); continue; }
    if (inRoom < minGroup) { k -= inRoom; continue; }
    break;
  }
  return k > 0 ? k : k0;
}

/* ======================= ช่วยเหลือ ======================= */

/** examId ที่วัน/เวลาใน ExamTakers ไม่ตรงกับ Schedule หรือยังไม่มีผู้สอบ */
function seatStaleTakers_(exams, takers) {
  const t = {};
  takers.forEach(r => { t[String(r['examId'])] = String(r['วันที่']) + ' ' + String(r['เริ่ม']) + '-' + String(r['สิ้นสุด']); });
  const out = [];
  exams.forEach(x => {
    const id = String(x['examId']);
    const want = String(x['วันที่']) + ' ' + String(x['เริ่ม']) + '-' + String(x['สิ้นสุด']);
    if (t[id] && t[id] !== want) out.push(id);
  });
  Object.keys(t).forEach(id => { if (!exams.some(x => String(x['examId']) === id)) out.push(id + ' (ไม่มีในตาราง)'); });
  return out;
}

/** ล้างข้อมูลเดิมแล้วเขียนตารางใหม่ */
function seatWriteTable_(sh, headers, rows) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(headers.length, sh.getLastColumn())).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
}
