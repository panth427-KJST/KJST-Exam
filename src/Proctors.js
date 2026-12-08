/**
 * ============================================================
 *  Proctors.js — ⑦ จัดกรรมการกำกับห้องสอบ (ชีต ProctorAssign / ProctorSummary)
 * ============================================================
 *  โหมด DAY (ค่าเริ่มต้น): กรรมการประจำห้องทั้งวัน ห้องละ PROCTORS_PER_ROOM คน + สำรองวันละ PROCTOR_RESERVES_PER_DAY คน (เว้นว่าง = ไม่จัดสำรอง)
 *  ห้องที่ต้องคุมแต่ละวัน = ห้องสอบที่มีผู้สอบในวันนั้น (จาก RoomPlan ของทุกผังที่ใช้วันนั้น)
 *
 *  กติกา
 *   - คุมสอบได้เฉพาะ ProctorPool.คุมสอบได้ = Y และไม่อยู่ในชีต Unavailable ของวันนั้น · วันละไม่เกิน 1 หน้าที่
 *   - ความเท่ากัน: เรียงตาม (ภาระสะสมข้ามรอบ + ภาระรอบนี้) ÷ น้ำหนักภาระ(%) น้อยได้ก่อน
 *       ภาระ: คุมห้อง 1 วัน = 1 · สำรอง 1 วัน = PROCTOR_RESERVE_LOAD (0.5)
 *       ภาระสะสม = ผลรวมจาก Master!ProctorStats ของรอบอื่น (บันทึกตอนเผยแพร่กรรมการ)
 *   - กรรมการ 1 ต้องเป็นข้าราชการครู
 *   - ครูต่างชาติเป็นกรรมการ 2 เท่านั้น และคู่กับกรรมการ 1 ที่เป็นครูกลุ่มสาระภาษาต่างประเทศ
 *   - หลายวัน: หมุนห้องและไม่ให้คู่ซ้ำเดิมเท่าที่ทำได้
 *   - ครูคุมสอบวิชาของตัวเองได้
 *  งานวัดผลแก้ชีต ProctorAssign ด้วยมือได้ (ใส่ ที่มา = MANUAL) แล้วรัน "ตรวจ/สรุปภาระกรรมการ"
 * ============================================================
 */

const PROCTOR_STEP = '⑦ จัดกรรมการ';
const PR_GOV = 'ข้าราชการครู';
const PR_FL_GROUP = 'ภาษาต่างประเทศ';

/** เมนู ⑦ */
function menuAssignProctors() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  // เผยแพร่แยกส่วนได้: รอบที่เผยแพร่ตารางสอบ/ที่นั่งแล้ว ยังจัดกรรมการได้จนกว่าจะเผยแพร่ส่วนกรรมการ
  const roundId = pickRound_('จัดกรรมการกำกับห้องสอบ', r => [STATUS.DRAFT, STATUS.EDITING].indexOf(r['สถานะ']) >= 0 ||
    (r['สถานะ'] === STATUS.PUBLISHED && !pubMeta_(String(r['roundId']), 'PROCTORS')));
  if (!roundId) return;
  const ss = openRoundFile_(roundId);
  ['ProctorAssign', 'ProctorSummary', 'Unavailable', 'RoomPlan', 'SeatLayouts'].forEach(n => {
    if (!ss.getSheetByName(n)) throw new Error('ไฟล์รอบนี้ยังไม่มีชีต ' + n + ' — ให้แอดมินรัน "อัปเดตโครงสร้างไฟล์รอบสอบ" ก่อน');
  });
  const sh = ss.getSheetByName('ProctorAssign');
  if (sh.getLastRow() > 1) {
    const ui = SpreadsheetApp.getUi();
    const ok = ui.alert('จัดกรรมการใหม่', 'ชีต ProctorAssign มีข้อมูลอยู่แล้ว (รวมที่แก้ด้วยมือ) จัดใหม่จะเขียนทับทั้งหมด\nดำเนินการต่อ?', ui.ButtonSet.OK_CANCEL);
    if (ok !== ui.Button.OK) return;
  }
  const res = assignProctors_(roundId, ss);
  logAction_(roundId, 'ASSIGN_PROCTORS', res.summary);
  ss.setActiveSheet(sh);
  alert_(res.summary + (res.problems ? '\n\n⚠ พบรายการที่ต้องตรวจ ' + res.problems + ' รายการ ดูที่ชีต Checks' : '\n\n✓ ผ่านเงื่อนไขทั้งหมด'));
}

/** เมนู: ตรวจ/สรุปภาระกรรมการ (หลังแก้ ProctorAssign ด้วยมือ) */
function menuCheckProctors() {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const roundId = pickRound_('ตรวจ/สรุปภาระกรรมการ', r => r['สถานะ'] !== STATUS.CLOSED);
  if (!roundId) return;
  const ss = openRoundFile_(roundId);
  const ctx = prContext_(roundId, ss);
  const res = prSummarize_(ss, ctx);
  alert_(res.summary + (res.problems ? '\n\n⚠ พบรายการที่ต้องตรวจ ' + res.problems + ' รายการ ดูที่ชีต Checks' : '\n\n✓ ผ่านเงื่อนไขทั้งหมด'));
}

/* ======================= บริบท ======================= */

/** ข้อมูลที่ใช้ร่วมกัน: วันสอบ/ห้อง, บุคลากร, ไม่ว่าง, ภาระสะสม */
function prContext_(roundId, ss) {
  const settings = getKeyValues_(ss.getSheetByName('Settings'));
  const mode = (settings['PROCTOR_MODE'] || getRule('PROCTOR_MODE') || 'DAY').toUpperCase();
  const perRoom = Number(settings['PROCTORS_PER_ROOM'] || getRule('PROCTORS_PER_ROOM')) || 2;
  // กรรมการสำรองต่อวัน: เว้นว่าง/0/ค่าไม่ถูกต้อง = ไม่จัดสำรอง (มีระบบขอคุมสอบแทนแล้ว)
  const reservesRaw = String(getRule('PROCTOR_RESERVES_PER_DAY') || '').trim();
  const reserves = /^\d+$/.test(reservesRaw) ? Number(reservesRaw) : 0;
  const loadRaw = String(getRule('PROCTOR_RESERVE_LOAD') || '').trim();
  const reserveLoad = loadRaw !== '' && isFinite(Number(loadRaw)) ? Number(loadRaw) : 0.5;   // เว้นว่าง = 0.5

  // วันสอบ → ห้องสอบที่ใช้ (จากผังที่ใช้วันนั้น)
  const layoutDays = {};
  readTable_(ss.getSheetByName('SeatLayouts')).forEach(L => {
    const ds = {};
    (String(L['ใช้กับ']).match(/\d{4}-\d{2}-\d{2}/g) || []).forEach(d => { ds[d] = 1; });
    layoutDays[String(L['ผัง'])] = Object.keys(ds);
  });
  const dayRooms = {};
  readTable_(ss.getSheetByName('RoomPlan')).forEach(r => {
    const no = ('0' + String(r['ห้องสอบที่']).trim()).slice(-2);
    (layoutDays[String(r['ผัง'])] || []).forEach(d => {
      const m = dayRooms[d] = dayRooms[d] || {};
      m[no] = String(r['ชื่อห้อง']);
    });
  });
  if (!Object.keys(dayRooms).length) throw new Error('ยังไม่มีผลการจัดที่นั่ง — รันเมนู ⑤ ก่อน');
  const zone = {};
  readTable_(ss.getSheetByName('ExamRooms')).forEach(r => { zone[('0' + String(r['ห้องสอบที่']).trim()).slice(-2)] = String(r['โซน'] || ''); });

  // เวลาเริ่ม/สิ้นสุดของวัน
  const dayTime = {};
  readTable_(ss.getSheetByName('Schedule')).filter(x => x['ประเภท'] === 'สอบ').forEach(x => {
    const d = String(x['วันที่']); const t = dayTime[d] = dayTime[d] || { s: '99:99', e: '00:00' };
    const s = String(x['เริ่ม']).padStart(5, '0'), e = String(x['สิ้นสุด']).padStart(5, '0');
    if (s < t.s) t.s = s; if (e > t.e) t.e = e;
  });

  // บุคลากร
  const people = {};
  readTable_(getMaster_().getSheetByName('ProctorPool')).forEach(p => {
    const id = String(p['teacherId']);
    const w = Number(p['น้ำหนักภาระ (%)']);
    people[id] = {
      id: id, name: String(p['ชื่อ-สกุล']), group: String(p['กลุ่มสาระ'] || ''), type: String(p['ประเภท'] || ''),
      email: String(p['email'] || ''), ok: String(p['คุมสอบได้']).toUpperCase() === 'Y',
      weight: (w > 0 ? w : 100) / 100,
    };
    const P = people[id];
    P.gov = P.type === PR_GOV;
    P.foreign = P.type.indexOf('ต่างชาติ') >= 0;
    P.fl = P.group === PR_FL_GROUP && !P.foreign;
  });

  // ภาระสะสมจากรอบอื่น
  const prev = {};
  const st = getMaster_().getSheetByName('ProctorStats');
  if (st) readTable_(st).forEach(r => {
    if (String(r['roundId']) === roundId) return;
    prev[String(r['teacherId'])] = (prev[String(r['teacherId'])] || 0) + (Number(r['ภาระ']) || 0);
  });

  // ไม่ว่าง: teacherId → {วันที่: เหตุผล} ('*' = ทุกวัน)
  const unavailable = {};
  readTable_(ss.getSheetByName('Unavailable')).forEach(u => {
    const id = String(u['teacherId']).trim();
    const d = (u['วันที่'] instanceof Date ? Utilities.formatDate(u['วันที่'], 'Asia/Bangkok', 'yyyy-MM-dd') : String(u['วันที่'] || '').trim().slice(0, 10)) || '*';
    (unavailable[id] = unavailable[id] || {})[d] = String(u['เหตุผล'] || 'ไม่ว่าง');
  });

  return {
    roundId: roundId, mode: mode, perRoom: perRoom,
    reserves: reserves, reserveLoad: isNaN(reserveLoad) || !reserveLoad ? 0.5 : reserveLoad,
    days: Object.keys(dayRooms).sort(), dayRooms: dayRooms, dayTime: dayTime, zone: zone,
    people: people, prev: prev, unavailable: unavailable,
  };
}

/* ======================= จัดอัตโนมัติ ======================= */

function assignProctors_(roundId, ss) {
  ss = ss || openRoundFile_(roundId);
  const ctx = prContext_(roundId, ss);
  if (ctx.mode !== 'DAY') throw new Error('โหมด ' + ctx.mode + ' (จัดตามช่วงเวลา) จะเพิ่มภายหลัง — ตอนนี้รองรับ DAY');
  const plan = prPlanDay_(ctx);

  const H = ROUND_TAIL_SHEETS.ProctorAssign.headers;
  const rows = plan.rows.map(o => H.map(h => (h in o ? o[h] : '')));
  seatWriteTable_(ss.getSheetByName('ProctorAssign'), H, rows);
  const res = prSummarize_(ss, ctx, plan.notes);
  return res;
}

/**
 * อัลกอริทึมโหมด DAY (ไม่แตะ Spreadsheet — ทดสอบแยกได้)
 * @return {{rows:Object[], notes:Array<[string,string]>}}
 */
function prPlanDay_(ctx) {
  const P = ctx.people;
  const load = {}, roomsHad = {}, partners = {};
  Object.keys(P).forEach(id => { load[id] = ctx.prev[id] || 0; roomsHad[id] = {}; partners[id] = {}; });
  const ratio = id => load[id] / P[id].weight;
  const tie = (id, d) => prHash_(id + '|' + d);
  const rows = [], notes = [];

  ctx.days.forEach(d => {
    const rooms = Object.keys(ctx.dayRooms[d]).sort();
    const R = rooms.length;
    const free = Object.keys(P).filter(id => P[id].ok && !(ctx.unavailable[id] && (ctx.unavailable[id][d] || ctx.unavailable[id]['*'])));
    const order = list => list.slice().sort((a, b) => (ratio(a) - ratio(b)) || (tie(a, d) - tie(b, d)));
    const used = {};

    // กรรมการ 1: ข้าราชการครู
    const c1 = order(free.filter(id => P[id].gov)).slice(0, R);
    c1.forEach(id => { used[id] = 1; });
    if (c1.length < R) notes.push([d, 'ข้าราชการครูว่างไม่พอเป็นกรรมการ 1: ต้องการ ' + R + ' ว่าง ' + c1.length]);

    // กรรมการ 2: ใครก็ได้ (ครูต่างชาติได้ไม่เกินจำนวนครูภาษาต่างประเทศในกรรมการ 1)
    const c2 = [];
    if (ctx.perRoom >= 2) {
      let foreignQuota = c1.filter(id => P[id].fl).length;
      order(free.filter(id => !used[id])).forEach(id => {
        if (c2.length >= R) return;
        if (P[id].foreign) { if (foreignQuota <= 0) return; foreignQuota--; }
        c2.push(id); used[id] = 1;
      });
      if (c2.length < R) notes.push([d, 'บุคลากรว่างไม่พอเป็นกรรมการ 2: ต้องการ ' + R + ' ได้ ' + c2.length]);
    }

    // สำรอง: ไม่ใช่ครูต่างชาติ ข้าราชการครูก่อน (แทนกรรมการ 1 ได้)
    const restAll = order(free.filter(id => !used[id] && !P[id].foreign));
    const res = restAll.filter(id => P[id].gov).concat(restAll.filter(id => !P[id].gov)).slice(0, ctx.reserves);
    if (res.length < ctx.reserves) notes.push([d, 'กรรมการสำรองไม่พอ: ต้องการ ' + ctx.reserves + ' ได้ ' + res.length]);

    // จับคู่: ครูต่างชาติก่อน → คู่กับครูภาษาต่างประเทศ, ที่เหลือเลี่ยงคู่เดิม
    const pair = {};          // c1 → c2
    const freeC1 = c1.slice();
    const takeC1 = (pred, mate) => {
      const cand = freeC1.filter(pred).sort((a, b) => ((partners[a][mate] ? 1 : 0) - (partners[b][mate] ? 1 : 0)) || (tie(a, d + mate) - tie(b, d + mate)));
      if (!cand.length) return null;
      freeC1.splice(freeC1.indexOf(cand[0]), 1);
      return cand[0];
    };
    c2.filter(id => P[id].foreign).forEach(m => { const a = takeC1(id => P[id].fl, m); if (a) pair[a] = m; });
    c2.filter(id => !P[id].foreign).sort((a, b) => tie(a, d) - tie(b, d)).forEach(m => { const a = takeC1(() => true, m); if (a) pair[a] = m; });

    // วางห้อง: เลี่ยงห้องที่เคยคุม
    const freeRooms = rooms.slice();
    c1.slice().sort((a, b) => tie(a, 'room' + d) - tie(b, 'room' + d)).forEach(a => {
      const m = pair[a];
      const cost = no => (roomsHad[a][no] ? 1 : 0) + (m && roomsHad[m][no] ? 1 : 0);
      freeRooms.sort((x, y) => cost(x) - cost(y) || x.localeCompare(y));
      const no = freeRooms.shift();
      if (!no) return;
      rows.push({ 'วันที่': d, sessionId: 'DAY', 'ห้องสอบที่': no, 'ชื่อห้อง': ctx.dayRooms[d][no], 'หน้าที่': 'คุมห้อง',
        'teacherId 1': a, 'กรรมการ 1': P[a].name, 'teacherId 2': m || '', 'กรรมการ 2': m ? P[m].name : '', 'ที่มา': 'AUTO' });
      roomsHad[a][no] = 1; load[a] += 1;
      if (m) { roomsHad[m][no] = 1; load[m] += 1; partners[a][m] = 1; partners[m][a] = 1; }
    });
    freeRooms.forEach(no => rows.push({ 'วันที่': d, sessionId: 'DAY', 'ห้องสอบที่': no, 'ชื่อห้อง': ctx.dayRooms[d][no],
      'หน้าที่': 'คุมห้อง', 'ที่มา': 'AUTO', 'ปัญหา': 'ยังไม่มีกรรมการ' }));
    rows.sort((x, y) => (x['วันที่'] + x['ห้องสอบที่']).localeCompare(y['วันที่'] + y['ห้องสอบที่']));

    if (res.length) {
      rows.push({ 'วันที่': d, sessionId: 'DAY', 'ห้องสอบที่': '', 'ชื่อห้อง': '', 'หน้าที่': 'สำรอง',
        'teacherId 1': res[0], 'กรรมการ 1': P[res[0]].name,
        'teacherId 2': res[1] || '', 'กรรมการ 2': res[1] ? P[res[1]].name : '', 'ที่มา': 'AUTO' });
      res.forEach(id => { load[id] += ctx.reserveLoad; });
    }
  });
  return { rows: rows, notes: notes };
}

/** แฮชตัวเลขแบบคงที่ (ใช้ตัดเสมอ ให้ผลเหมือนเดิมทุกครั้งที่จัด) */
function prHash_(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

/* ======================= ตรวจ + สรุปภาระ ======================= */

/**
 * อ่าน ProctorAssign (รวมที่แก้ด้วยมือ) → ตรวจกติกา + เขียน ProctorSummary + Checks
 */
function prSummarize_(ss, ctx, notes) {
  const P = ctx.people;
  const assign = readTable_(ss.getSheetByName('ProctorAssign')).filter(r => r['วันที่']);
  const checks = [];
  const add = (lv, item, detail) => checks.push([nowText_(), PROCTOR_STEP, lv, item, detail]);
  (notes || []).forEach(n => add(n[0], n[1], ''));

  const nameOf = id => (P[id] ? P[id].name : id);
  const dayOf = {}; // id → [{d, role, room}]
  const perDay = {}; // d|id → count
  assign.forEach(r => {
    const d = String(r['วันที่']);
    const role = String(r['หน้าที่'] || 'คุมห้อง');
    [['teacherId 1', 1], ['teacherId 2', 2]].forEach(([k, n]) => {
      const id = String(r[k] || '').trim();
      if (!id) return;
      (dayOf[id] = dayOf[id] || []).push({ d: d, role: role, room: String(r['ห้องสอบที่'] || ''), n: n });
      perDay[d + '|' + id] = (perDay[d + '|' + id] || 0) + 1;
      if (!P[id]) { add(d, 'ไม่พบใน ProctorPool', id); return; }
      if (!P[id].ok) add(d, 'คุมสอบได้ = N', id + ' ' + nameOf(id) + ' ' + (r['ห้องสอบที่'] || role));
      const un = ctx.unavailable[id];
      if (un && (un[d] || un['*'])) add(d, 'ไม่ว่างแต่ถูกจัด', id + ' ' + nameOf(id) + ' (' + (un[d] || un['*']) + ')');
      if (role === 'คุมห้อง' && n === 1 && !P[id].gov) add(d, 'กรรมการ 1 ไม่ใช่ข้าราชการครู', 'ห้องสอบที่ ' + r['ห้องสอบที่'] + ' ' + nameOf(id));
      if (P[id].foreign && (role !== 'คุมห้อง' || n === 1)) add(d, 'ครูต่างชาติต้องเป็นกรรมการ 2', nameOf(id));
    });
    if (role === 'คุมห้อง') {
      const a = String(r['teacherId 1'] || ''), b = String(r['teacherId 2'] || '');
      if (!a || (ctx.perRoom >= 2 && !b)) add(d, 'กรรมการไม่ครบ', 'ห้องสอบที่ ' + r['ห้องสอบที่']);
      if (P[b] && P[b].foreign && !(P[a] && P[a].fl)) add(d, 'ครูต่างชาติไม่ได้คู่กับครูภาษาต่างประเทศ', 'ห้องสอบที่ ' + r['ห้องสอบที่'] + ' ' + nameOf(b));
    }
  });
  Object.keys(perDay).forEach(k => {
    if (perDay[k] > 1) { const [d, id] = k.split('|'); add(d, 'มีหน้าที่มากกว่า 1 ในวันเดียว', id + ' ' + nameOf(id)); }
  });
  // ห้องที่ต้องคุมแต่ไม่มีใน ProctorAssign
  ctx.days.forEach(d => Object.keys(ctx.dayRooms[d]).forEach(no => {
    if (!assign.some(r => String(r['วันที่']) === d && ('0' + String(r['ห้องสอบที่'])).slice(-2) === no)) add(d, 'ห้องสอบยังไม่มีกรรมการ', 'ห้องสอบที่ ' + no);
  }));

  // สรุปภาระ
  const H = ROUND_TAIL_SHEETS.ProctorSummary.headers;
  const rows = Object.keys(P).filter(id => P[id].ok || dayOf[id]).map(id => {
    const list = (dayOf[id] || []).sort((x, y) => x.d.localeCompare(y.d));
    const rooms = list.filter(x => x.role === 'คุมห้อง').length;
    const resv = list.filter(x => x.role === 'สำรอง').length;
    const now = rooms + resv * ctx.reserveLoad;
    const prev = ctx.prev[id] || 0;
    const o = { teacherId: id, 'ชื่อ-สกุล': P[id].name, 'กลุ่มสาระ': P[id].group, 'ประเภท': P[id].type,
      'น้ำหนัก (%)': Math.round(P[id].weight * 100), 'ภาระสะสมก่อนรอบ': prev, 'คุมห้อง (วัน)': rooms, 'สำรอง (วัน)': resv,
      'ภาระรอบนี้': now, 'ภาระรวม': prev + now, 'ภาระรวม/น้ำหนัก': Math.round((prev + now) / P[id].weight * 100) / 100,
      'รายละเอียด': list.map(x => x.d.slice(8) + (x.role === 'สำรอง' ? ' สำรอง' : ' ห้อง ' + x.room + (x.n === 1 ? ' (1)' : ' (2)'))).join(' · ') };
    return o;
  }).sort((a, b) => (b['ภาระรวม/น้ำหนัก'] - a['ภาระรวม/น้ำหนัก']) || String(a['กลุ่มสาระ']).localeCompare(String(b['กลุ่มสาระ']), 'th'));
  seatWriteTable_(ss.getSheetByName('ProctorSummary'), H, rows.map(o => H.map(h => (h in o ? o[h] : ''))));

  const ck = ss.getSheetByName('Checks');
  const keep = readTable_(ck).filter(r => r['ขั้น'] !== PROCTOR_STEP).map(r => ROUND_TAIL_SHEETS.Checks.headers.map(h => r[h]));
  seatWriteTable_(ck, ROUND_TAIL_SHEETS.Checks.headers, keep.concat(checks));

  const active = rows.filter(r => r['ภาระรอบนี้'] > 0);
  const loads = active.map(r => r['ภาระรอบนี้']);
  const days = ctx.days.map(d => d.slice(8) + ': ' + Object.keys(ctx.dayRooms[d]).length + ' ห้อง').join(' · ');
  const summary = 'จัดกรรมการรอบ ' + ctx.roundId + ' (' + days + ')\n' +
    'ห้อง-วันทั้งหมด ' + assign.filter(r => r['หน้าที่'] !== 'สำรอง').length + ' · มีหน้าที่ ' + active.length + ' คน จากที่คุมได้ ' +
    Object.keys(P).filter(id => P[id].ok).length + ' คน\n' +
    'ภาระรอบนี้ต่ำสุด ' + (loads.length ? Math.min.apply(null, loads) : 0) + ' · สูงสุด ' + (loads.length ? Math.max.apply(null, loads) : 0) +
    ' (คุมห้อง 1 วัน = 1, สำรอง = ' + ctx.reserveLoad + ')';
  return { summary: summary, problems: checks.length };
}
