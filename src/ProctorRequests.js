/**
 * ============================================================
 *  ProctorRequests.js — คำขอคุมสอบแทน / สลับคุมสอบ (สเปก claude/proctor-request-spec.md)
 * ============================================================
 *  เส้นทาง: สร้างคำขอ → ผู้ถูกจัดรับทราบ (หรือส่งคืน = ต้องจัดใหม่) → รอเห็นชอบ
 *           → หัวหน้างานวัดผล (หรือหัวหน้ากลุ่มบริหารงานวิชาการ/ADMIN) เห็นชอบ = สมบูรณ์
 *  สมบูรณ์: แก้ ProctorAssign ของรอบ (ที่มา = REQUEST) → เผยแพร่ Pub_Proctors ฉบับถัดไปทันที
 *           → ProctorStats ของรอบคำนวณใหม่ (pubWriteProctors_) → อีเมลแจ้งผู้ขอและผู้ถูกจัด
 *  ยกเลิกหลังสมบูรณ์: คืนตารางเดิม → เผยแพร่ฉบับใหม่ → ProctorStats คำนวณใหม่
 *
 *  ข้อมูล: Master!ProctorRequests (หนึ่งแถวต่อคำขอ) · Master!ProctorRequestItems (หนึ่งแถวต่อวัน)
 *  item.method: sub = ให้คุมแทน · swap = สลับวัน (ผู้ขอรับหน้าที่ของอีกฝ่ายในวัน swap_date)
 *  ตารางหน้าที่อ่านจาก ProctorAssign ของรอบ — สร้าง/เห็นชอบได้เฉพาะรอบที่เผยแพร่กรรมการแล้วและไม่ได้ปลดล็อก
 *  PDPA: สาเหตุ (reason) เห็นเฉพาะผู้ขอ งานวัดผล และแอดมิน · ไม่ส่งออกไฟล์ Published
 * ============================================================
 */

const REQ_TYPES = { official: 'ไปราชการ', personal: 'ลากิจ', sick: 'ลาป่วย', mission: 'ติดภารกิจอื่น' };
const REQ_ST = { WAIT_ACK: 'รอรับทราบ', REDO: 'ต้องจัดใหม่', WAIT_APPROVE: 'รอเห็นชอบ', RETURNED: 'ส่งกลับแก้ไข', DONE: 'สมบูรณ์', CANCELLED: 'ยกเลิก' };
const REQ_METHOD_TH = { sub: 'คุมแทน', swap: 'สลับวัน' };

/* ======================= ตัวช่วยทั่วไป ======================= */

function reqSheets_() {
  const m = getMaster_();
  const R = m.getSheetByName('ProctorRequests'), I = m.getSheetByName('ProctorRequestItems');
  if (!R || !I) throw webErr_('SERVER', 'ยังไม่มีชีต ProctorRequests / ProctorRequestItems — ให้แอดมินสั่ง "ติดตั้ง/ตรวจโครงสร้างระบบ" ก่อน');
  return { R: R, I: I };
}

/** เขียนทับแถวเดิมตามหัวคอลัมน์ (เฉพาะคีย์ที่ส่งมา) */
function reqUpdateRow_(sh, rowNum, obj) {
  const H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const cur = sh.getRange(rowNum, 1, 1, H.length).getValues()[0];
  H.forEach((h, i) => { if (h in obj) cur[i] = obj[h]; });
  sh.getRange(rowNum, 1, 1, H.length).setValues([cur]);
}

function reqHist_(req, act, note) {
  let h = [];
  try { h = JSON.parse(String(req.history || '[]')); } catch (e) { h = []; }
  h.push({ at: nowText_(), by: (REQ_ && REQ_.name) || currentEmail_(), act: act, note: note || '' });
  return JSON.stringify(h);
}

/** เลขห้องสอบ 2 หลัก — ชีตอาจแปลง "04" เป็นตัวเลข 4 */
function reqRoom_(v) { const t = String(v == null ? '' : v).trim(); return t === '' ? '' : (/^\d+$/.test(t) ? ('0' + t).slice(-2) : t); }

function reqToday_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function reqAddDays_(iso, n) {
  const p = iso.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2] + n);
  return Utilities.formatDate(d, 'Asia/Bangkok', 'yyyy-MM-dd');
}

/** ผู้ใช้ปัจจุบันเป็นงานวัดผล/แอดมิน */
function reqIsStaff_() { return ['ADMIN', 'MEASURE'].indexOf(webRole_()) >= 0; }

/** ผู้เห็นชอบ: หัวหน้างานวัดผล (Config MEASURE_HEAD_EMAIL) หรือ ADMIN (หัวหน้ากลุ่มบริหารงานวิชาการ) */
function reqIsApprover_() {
  if (webRole_() === 'ADMIN') return true;
  const head = String(getConfig('MEASURE_HEAD_EMAIL') || '').trim().toLowerCase();
  return !!head && currentEmail_() === head;
}
function reqApproverEmails_() {
  const out = {};
  const head = String(getConfig('MEASURE_HEAD_EMAIL') || '').trim().toLowerCase();
  if (head) out[head] = 1; else usersByRole_().ADMIN.forEach(u => { out[u.email] = 1; });
  return Object.keys(out);
}

/* ======================= บริบทของรอบ ======================= */

/**
 * ตารางหน้าที่ปัจจุบัน + ภาระ + คำขอที่ค้าง
 * @param {string=} skipReqId ไม่นับคำขอนี้เป็นการจองวัน (ใช้ตอนตรวจซ้ำก่อนเห็นชอบ)
 */
function reqCtx_(roundId, skipReqId) {
  const round = pubRound_(roundId);
  if (!pubMeta_(roundId, 'PROCTORS')) throw webErr_('INPUT', 'รอบ ' + roundId + ' ยังไม่ได้เผยแพร่ตารางคุมสอบ');
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  const ctx = prContext_(roundId, ss);
  const sh = ss.getSheetByName('ProctorAssign');
  const H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const values = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, H.length).getValues() : [];
  const col = h => H.indexOf(h);

  const duty = {};   // d → id → {role, roomNo, roomName, n, row(index in values)}
  const now = {};    // id → ภาระรอบนี้
  values.forEach((v, i) => {
    const d = webPlain_(v[col('วันที่')]);
    if (!d) return;
    const role = String(v[col('หน้าที่')] || 'คุมห้อง');
    const no = v[col('ห้องสอบที่')] !== '' ? ('0' + String(v[col('ห้องสอบที่')]).trim()).slice(-2) : '';
    [1, 2].forEach(n => {
      const id = String(v[col('teacherId ' + n)] || '').trim();
      if (!id) return;
      (duty[d] = duty[d] || {})[id] = { date: d, role: role, roomNo: no, roomName: String(v[col('ชื่อห้อง')] || ''), n: n, row: i,
        partner: String(v[col('teacherId ' + (3 - n))] || '').trim() };
      now[id] = (now[id] || 0) + (role === 'สำรอง' ? ctx.reserveLoad : 1);
    });
  });

  // คำขอที่ยังค้าง (open/returned) จองวันของผู้ถูกจัด และล็อกหน้าที่ของผู้ขอ
  const busy = {}, locked = {};
  const { R, I } = reqSheets_();
  const live = {};
  readTable_(R).forEach(r => {
    if (String(r['roundId']) !== roundId || String(r['id']) === skipReqId) return;
    if (['open', 'returned'].indexOf(String(r['status'])) >= 0) live[String(r['id'])] = 1;
  });
  readTable_(I).forEach(it => {
    const rid = String(it['request_id']);
    if (!live[rid]) return;
    const d = webPlain_(it['date']), from = String(it['from_id']), to = String(it['to_id'] || '');
    locked[d + '|' + from] = rid;
    if (String(it['method']) === 'swap') {
      const d2 = webPlain_(it['swap_date']);
      if (to) locked[d2 + '|' + to] = rid;
      busy[d2 + '|' + from] = rid;
    }
    if (to && String(it['ack']) !== 'declined') busy[d + '|' + to] = rid;
  });

  const total = id => {
    const P = ctx.people[id];
    return Math.round(((ctx.prev[id] || 0) + (now[id] || 0)) / (P ? P.weight : 1) * 100) / 100;
  };
  return { round: round, ss: ss, ctx: ctx, sheet: sh, H: H, values: values, duty: duty, now: now, busy: busy, locked: locked, total: total };
}

function reqDutyOf_(R, id, d) { return (R.duty[d] || {})[id] || null; }
function reqHasDuty_(R, id, d) { return !!reqDutyOf_(R, id, d); }
function reqUnavail_(R, id, d) { const u = R.ctx.unavailable[id]; return u ? (u[d] || u['*'] || '') : ''; }

/** คนนี้ลงช่อง (role, n, partner) ได้ไหม → '' = ได้ · ข้อความ = เหตุผล */
function reqSlotRule_(R, id, slot) {
  const P = R.ctx.people[id];
  if (!P) return 'ไม่อยู่ใน ProctorPool';
  if (slot.role === 'สำรอง') return P.foreign ? 'ครูต่างชาติเป็นกรรมการสำรองไม่ได้' : '';
  if (slot.n === 1) {
    if (!P.gov) return 'เป็นกรรมการคนที่ 1 ไม่ได้ (ต้องเป็นข้าราชการครู)';
    const mate = R.ctx.people[slot.partner];
    if (mate && mate.foreign && !P.fl) return 'กรรมการคนที่ 2 เป็นครูต่างชาติ ต้องเป็นครูภาษาต่างประเทศ';
  } else {
    const head = R.ctx.people[slot.partner];
    if (P.foreign && !(head && head.fl)) return 'ครูต่างชาติต้องคู่กับครูภาษาต่างประเทศ';
  }
  return '';
}

/** คนนี้ว่างในวัน d ไหม (ไม่มีหน้าที่, ไม่อยู่ใน Unavailable, ไม่ติดคำขออื่น) */
function reqFree_(R, id, d, ignoreDutyOf) {
  if (reqHasDuty_(R, id, d) && ignoreDutyOf !== id) return 'มีหน้าที่ในวันนั้นแล้ว';
  const un = reqUnavail_(R, id, d);
  if (un) return 'แจ้งไม่ว่าง (' + un + ')';
  if (R.busy[d + '|' + id]) return 'ติดคำขอ ' + R.busy[d + '|' + id];
  return '';
}

function reqLoadOf_(R, role) { return role === 'สำรอง' ? R.ctx.reserveLoad : 1; }

/* ======================= รายชื่อผู้รับแทน / สลับ ======================= */

/**
 * @return {{duty, method, list:[{id,name,group,type,total,days,ok,why,gets?}]}}
 */
function reqCandidates_(R, fromId, d, method) {
  const my = reqDutyOf_(R, fromId, d);
  if (!my) throw webErr_('INPUT', 'ไม่พบหน้าที่ของ ' + fromId + ' ในวันที่ ' + d);
  const P = R.ctx.people;
  const days = id => Object.keys(R.duty).filter(x => R.duty[x][id]).length;
  const list = [];
  Object.keys(P).forEach(id => {
    if (id === fromId || !P[id].ok) return;
    if (method === 'sub') {
      if (reqHasDuty_(R, id, d)) return;                       // มีหน้าที่วันนั้น → ไม่แสดง
      const why = reqFree_(R, id, d) || reqSlotRule_(R, id, my);
      list.push({ id: id, name: P[id].name, group: P[id].group, type: P[id].type, total: R.total(id), days: days(id), ok: !why, why: why });
    } else {
      Object.keys(R.duty).forEach(d2 => {
        const theirs = R.duty[d2][id];
        if (!theirs || d2 === d) return;
        const why = reqFree_(R, fromId, d2) || reqFree_(R, id, d) ||
          (R.locked[d2 + '|' + id] ? 'หน้าที่วันนั้นติดคำขอ ' + R.locked[d2 + '|' + id] : '') ||
          reqSlotRule_(R, id, my) || reqSlotRule_(R, fromId, theirs);
        list.push({ id: id, name: P[id].name, group: P[id].group, type: P[id].type, total: R.total(id), days: days(id), ok: !why, why: why,
          swapDate: d2, gets: { role: theirs.role, roomNo: theirs.roomNo, roomName: theirs.roomName, n: theirs.n } });
      });
    }
  });
  list.sort((a, b) => (b.ok - a.ok) || (a.total - b.total) || (a.days - b.days) || String(a.swapDate || '').localeCompare(String(b.swapDate || '')) || a.name.localeCompare(b.name, 'th'));
  return { duty: my, method: method, list: list };
}

/** ตรวจรายการเดียว (ใช้ทั้งตอนสร้าง จัดใหม่ และก่อนเห็นชอบ) → '' = ผ่าน */
function reqCheckItem_(R, it) {
  const d = it.date, my = reqDutyOf_(R, it.from_id, d);
  if (!my) return 'ไม่พบหน้าที่ของผู้ขอในวันที่ ' + d;
  if (!it.to_id) return 'ยังไม่ได้เลือกผู้คุมแทน';
  const P = R.ctx.people[it.to_id];
  if (!P || !P.ok) return it.to_id + ' คุมสอบไม่ได้ (ProctorPool)';
  if (it.method === 'sub') return reqFree_(R, it.to_id, d) || reqSlotRule_(R, it.to_id, my);
  const theirs = reqDutyOf_(R, it.to_id, it.swap_date);
  if (!theirs) return P.name + ' ไม่มีหน้าที่ในวันที่ ' + it.swap_date;
  if (it.swap_date === d) return 'สลับวันเดียวกันไม่ได้';
  return reqFree_(R, it.from_id, it.swap_date) || reqFree_(R, it.to_id, d) || reqSlotRule_(R, it.to_id, my) || reqSlotRule_(R, it.from_id, theirs);
}

/* ======================= action: ข้อมูลประกอบหน้าจอ ======================= */

/** หน้าที่ของครู (ตัวเองหรือที่งานวัดผลเลือก) ในรอบ พร้อมสถานะล็อก */
function reqDutiesWeb_(u, roundId, teacherId) {
  const R = reqCtx_(roundId);
  const id = reqResolveTeacher_(u, R, teacherId);
  const today = reqToday_(), min = reqAddDays_(today, Number(getConfig('REQ_MIN_DAYS') || 1));
  const staff = reqIsStaff_();
  const list = Object.keys(R.duty).sort().filter(d => R.duty[d][id]).map(d => {
    const x = R.duty[d][id];
    const mate = R.ctx.people[x.partner];
    return { date: d, role: x.role, roomNo: x.roomNo, roomName: x.roomName, n: x.n, partner: mate ? mate.name : '',
      locked: R.locked[d + '|' + id] || '', tooLate: !staff && d < min, past: d < today };
  });
  const P = R.ctx.people[id];
  return { teacherId: id, name: P ? P.name : id, group: P ? P.group : '', total: R.total(id), duties: list,
    minDate: min, staff: staff, types: REQ_TYPES };
}

/** ผู้ขอ: ครูทั่วไปขอได้เฉพาะตัวเอง · งานวัดผล/แอดมินเลือกครูคนใดก็ได้ */
function reqResolveTeacher_(u, R, teacherId) {
  const mine = myTeacherIds_(u);
  const inPool = Object.keys(R.ctx.people).find(id => mine[id.toLowerCase()]);
  if (!teacherId || mine[String(teacherId).toLowerCase()]) {
    if (!inPool) throw webErr_('PERM', 'ไม่พบรหัสครูของคุณใน ProctorPool');
    return inPool;
  }
  if (!reqIsStaff_()) throw webErr_('PERM', 'ขอแทนครูท่านอื่นได้เฉพาะงานวัดผล');
  if (!R.ctx.people[teacherId]) throw webErr_('NOTFOUND', 'ไม่พบ ' + teacherId + ' ใน ProctorPool');
  return teacherId;
}

function reqCandidatesWeb_(u, roundId, teacherId, date, method) {
  const R = reqCtx_(roundId);
  const id = reqResolveTeacher_(u, R, teacherId);
  return reqCandidates_(R, id, date, method === 'swap' ? 'swap' : 'sub');
}

/** รายชื่อครูทั้งหมดใน ProctorPool ที่มีหน้าที่ในรอบ (ให้งานวัดผลเลือกผู้ขอ) */
function reqTeachersWeb_(roundId) {
  const R = reqCtx_(roundId);
  const has = {};
  Object.keys(R.duty).forEach(d => Object.keys(R.duty[d]).forEach(id => { has[id] = (has[id] || 0) + 1; }));
  return Object.keys(has).map(id => ({ id: id, name: (R.ctx.people[id] || {}).name || id, group: (R.ctx.people[id] || {}).group || '', days: has[id] }))
    .sort((a, b) => a.name.localeCompare(b.name, 'th'));
}

/* ======================= อ่านคำขอ ======================= */

function reqLoad_(id) {
  const { R, I } = reqSheets_();
  const req = readTable_(R).find(r => String(r['id']) === id);
  if (!req) throw webErr_('NOTFOUND', 'ไม่พบคำขอ ' + id);
  const items = readTable_(I).filter(it => String(it['request_id']) === id);
  return { req: req, items: items, R: R, I: I };
}

/** แปลงคำขอให้หน้าเว็บ (ซ่อนสาเหตุจากผู้ที่ไม่ใช่ผู้ขอ/งานวัดผล) */
function reqView_(req, items, ids) {
  const staff = reqIsStaff_();
  const isOwner = ids[String(req['teacherId']).toLowerCase()] || String(req['arranged_by_email'] || '').toLowerCase() === currentEmail_();
  let hist = [];
  try { hist = JSON.parse(String(req['history'] || '[]')); } catch (e) { hist = []; }
  return {
    id: String(req['id']), roundId: String(req['roundId']), roundName: String(req['roundName'] || ''),
    type: String(req['type']), typeLabel: String(req['type_label']), teacherId: String(req['teacherId']), teacher: String(req['teacher']),
    dept: String(req['dept'] || ''), arrangedBy: String(req['arranged_by'] || ''),
    reason: staff || isOwner ? String(req['reason'] || '') : '',
    status: String(req['status']), statusLabel: String(req['status_label']), ack: String(req['ack_progress'] || ''),
    createdAt: webPlain_(req['created_at']), updatedAt: webPlain_(req['updated_at']),
    approvedBy: String(req['approved_by'] || ''), approvedAt: webPlain_(req['approved_at']), returnNote: String(req['return_note'] || ''),
    pubVersion: req['pub_version'], history: staff || isOwner ? hist : [],
    mine: !!isOwner,
    items: items.map(it => ({
      itemId: String(it['item_id']), method: String(it['method']), methodLabel: REQ_METHOD_TH[it['method']] || '',
      date: webPlain_(it['date']), role: String(it['role']), roomNo: reqRoom_(it['roomNo']), roomName: String(it['roomName'] || ''), n: it['n'],
      fromId: String(it['from_id']), toId: String(it['to_id'] || ''), toName: String(it['to_name'] || ''),
      swapDate: webPlain_(it['swap_date']), swapRole: String(it['swap_role'] || ''), swapRoomNo: reqRoom_(it['swap_roomNo']),
      swapRoomName: String(it['swap_roomName'] || ''), swapN: it['swap_n'],
      ack: String(it['ack'] || 'pending'), ackAt: webPlain_(it['ack_at']), declineNote: String(it['decline_note'] || ''),
      declinedBy: String(it['declined_by'] || ''), declinedAt: webPlain_(it['declined_at']),
      forMe: !!ids[String(it['to_id'] || '').toLowerCase()],
    })).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

function reqListWeb_(u, roundId) {
  const ids = myTeacherIds_(u);
  const staff = reqIsStaff_();
  const { R, I } = reqSheets_();
  const items = readTable_(I);
  const byReq = {};
  items.forEach(it => { (byReq[String(it['request_id'])] = byReq[String(it['request_id'])] || []).push(it); });
  const list = readTable_(R).filter(r => !roundId || String(r['roundId']) === roundId).filter(r => {
    if (staff) return true;
    if (ids[String(r['teacherId']).toLowerCase()]) return true;
    return (byReq[String(r['id'])] || []).some(it => ids[String(it['to_id'] || '').toLowerCase()]);
  }).map(r => reqView_(r, byReq[String(r['id'])] || [], ids)).reverse();
  return { list: list, staff: staff, approver: reqIsApprover_(), myIds: Object.keys(ids) };
}

function reqGetWeb_(u, id) {
  const ids = myTeacherIds_(u);
  const L = reqLoad_(id);
  const v = reqView_(L.req, L.items, ids);
  if (!reqIsStaff_() && !v.mine && !v.items.some(x => x.forMe)) throw webErr_('PERM', 'คำขอนี้ไม่เกี่ยวกับคุณ');
  v.approver = reqIsApprover_(); v.staff = reqIsStaff_();
  return v;
}

/* ======================= สร้าง / จัดใหม่ ======================= */

function reqNextId_(R) {
  const yy = String(Number(Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy')) + 543).slice(-2);
  const pre = 'EX' + yy + '-';
  const max = readTable_(R).map(r => String(r['id'])).filter(x => x.indexOf(pre) === 0).map(x => Number(x.slice(pre.length)) || 0)
    .reduce((a, b) => Math.max(a, b), 0);
  return pre + String(max + 1).padStart(4, '0');
}

/** สร้างข้อมูลรายการจากที่ผู้ใช้เลือก (ตรวจทุกข้อ) */
function reqBuildItem_(R, fromId, sel, minDate, staff) {
  const d = String(sel.date || '');
  const my = reqDutyOf_(R, fromId, d);
  if (!my) throw webErr_('INPUT', 'ไม่พบหน้าที่ในวันที่ ' + d);
  if (R.locked[d + '|' + fromId]) throw webErr_('INPUT', 'หน้าที่วันที่ ' + d + ' มีคำขอ ' + R.locked[d + '|' + fromId] + ' ค้างอยู่');
  const method = sel.method === 'swap' ? 'swap' : 'sub';
  const it = { date: d, method: method, from_id: fromId, to_id: String(sel.toId || ''), swap_date: method === 'swap' ? String(sel.swapDate || '') : '' };
  if (!staff && (d < minDate || (it.swap_date && it.swap_date < minDate))) {
    throw webErr_('INPUT', 'ต้องขอล่วงหน้าอย่างน้อย ' + (getConfig('REQ_MIN_DAYS') || 1) + ' วัน (วันที่ ' + (d < minDate ? d : it.swap_date) + ') — กรุณาติดต่องานวัดผล');
  }
  const why = reqCheckItem_(R, it);
  if (why) throw webErr_('INPUT', 'วันที่ ' + d + ': ' + why);
  const P = R.ctx.people;
  const theirs = method === 'swap' ? reqDutyOf_(R, it.to_id, it.swap_date) : null;
  return {
    method: method, date: d, role: my.role, roomNo: my.roomNo, roomName: my.roomName, n: my.n,
    from_id: fromId, to_id: it.to_id, to_name: P[it.to_id].name,
    swap_date: it.swap_date, swap_role: theirs ? theirs.role : '', swap_roomNo: theirs ? theirs.roomNo : '',
    swap_roomName: theirs ? theirs.roomName : '', swap_n: theirs ? theirs.n : '',
    load_to: method === 'sub' ? reqLoadOf_(R, my.role) : (theirs ? reqLoadOf_(R, my.role) - reqLoadOf_(R, theirs.role) : 0),
    ack: 'pending', ack_at: '', decline_note: '', declined_at: '', declined_by: '',
  };
}

function reqCreateWeb_(u, p) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึกคำขออื่น กรุณาลองใหม่');
  try {
    const roundId = String(p.roundId || '');
    const R = reqCtx_(roundId);
    if (R.round['สถานะ'] !== STATUS.PUBLISHED) throw webErr_('INPUT', 'รอบนี้อยู่ระหว่างแก้ไข (ปลดล็อก) ยังสร้างคำขอไม่ได้');
    const fromId = reqResolveTeacher_(u, R, p.teacherId);
    const type = String(p.type || '');
    if (!REQ_TYPES[type]) throw webErr_('INPUT', 'กรุณาเลือกประเภท (ไปราชการ / ลากิจ / ลาป่วย / ติดภารกิจอื่น)');
    const reason = String(p.reason || '').trim();
    if (reason.length < 3) throw webErr_('INPUT', 'กรุณาระบุสาเหตุความจำเป็น');
    const sel = Array.isArray(p.items) ? p.items : [];
    if (!sel.length) throw webErr_('INPUT', 'กรุณาเลือกวันที่ต้องการให้แทนอย่างน้อย 1 วัน');
    const staff = reqIsStaff_();
    const minDate = reqAddDays_(reqToday_(), Number(getConfig('REQ_MIN_DAYS') || 1));
    const seen = {}, items = [];
    sel.forEach(s => {
      if (seen[s.date]) throw webErr_('INPUT', 'เลือกวันที่ ' + s.date + ' ซ้ำ');
      seen[s.date] = 1;
      const it = reqBuildItem_(R, fromId, s, minDate, staff);
      // จองไว้ในบริบท กันเลือกคนเดียวกันสองรายการ
      R.busy[it.date + '|' + it.to_id] = 'คำขอนี้';
      if (it.method === 'swap') { R.busy[it.swap_date + '|' + fromId] = 'คำขอนี้'; R.locked[it.swap_date + '|' + it.to_id] = 'คำขอนี้'; }
      items.push(it);
    });

    const { R: RS, I: IS } = reqSheets_();
    const id = reqNextId_(RS);
    const P = R.ctx.people[fromId];
    const self = myTeacherIds_(u)[fromId.toLowerCase()];
    const req = {
      id: id, roundId: roundId, roundName: String(R.round['ชื่อรอบ'] || ''), type: type, type_label: REQ_TYPES[type],
      teacherId: fromId, teacher: P.name, dept: P.group, arranged_by: self ? '' : u.name, arranged_by_email: self ? '' : u.email,
      reason: reason, status: 'open', status_label: REQ_ST.WAIT_ACK, items_total: items.length, ack_progress: '0/' + items.length,
      created_at: nowText_(), updated_at: nowText_(), approved_by: '', approved_at: '', return_note: '', pub_version: '',
    };
    req.history = reqHist_({}, self ? 'สร้างคำขอ' : 'งานวัดผลสร้างคำขอแทน ' + P.name, REQ_TYPES[type] + ' ' + items.length + ' วัน');
    appendObject_(RS, req);
    items.forEach((it, k) => appendObject_(IS, Object.assign({ request_id: id, item_id: id + '-' + (k + 1) }, it)));
    logAction_(roundId, 'REQ_CREATE', id + ' ' + P.name + ' ' + items.length + ' รายการ');
    items.forEach(it => reqMailAsk_(req, it, R.ctx.people));
    return { id: id };
  } finally { lock.releaseLock(); }
}

/** เลือกผู้คุมแทนใหม่ให้รายการ (หลังถูกส่งคืน หรือเปลี่ยนใจก่อนรับทราบ) */
function reqRearrangeWeb_(u, p) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึกคำขออื่น กรุณาลองใหม่');
  try {
    const L = reqLoad_(String(p.id || ''));
    reqMustOwnOrStaff_(u, L.req);
    if (['open', 'returned'].indexOf(String(L.req['status'])) < 0) throw webErr_('INPUT', 'คำขอนี้' + L.req['status_label'] + 'แล้ว แก้ไม่ได้');
    const it0 = L.items.find(x => String(x['item_id']) === String(p.itemId));
    if (!it0) throw webErr_('NOTFOUND', 'ไม่พบรายการ');
    if (String(it0['ack']) === 'ack' && !p.force) throw webErr_('INPUT', 'รายการนี้ผู้ถูกจัดรับทราบแล้ว');
    const R = reqCtx_(String(L.req['roundId']), String(L.req['id']));
    // กันชนกับรายการอื่นในคำขอเดียวกัน
    L.items.forEach(x => {
      if (String(x['item_id']) === String(it0['item_id'])) return;
      R.busy[webPlain_(x['date']) + '|' + x['to_id']] = 'รายการอื่นในคำขอนี้';
      if (x['method'] === 'swap') R.busy[webPlain_(x['swap_date']) + '|' + x['from_id']] = 'รายการอื่นในคำขอนี้';
    });
    const minDate = reqAddDays_(reqToday_(), Number(getConfig('REQ_MIN_DAYS') || 1));
    const it = reqBuildItem_(R, String(it0['from_id']), { date: webPlain_(it0['date']), method: p.method, toId: p.toId, swapDate: p.swapDate }, minDate, reqIsStaff_());
    reqUpdateRow_(L.I, it0._row, it);
    const req = reqRefresh_(L.req, L.I, 'เลือกผู้คุมแทนใหม่', webPlain_(it0['date']) + ' → ' + it.to_name);
    reqMailAsk_(req, it, R.ctx.people);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function reqMustOwnOrStaff_(u, req) {
  if (reqIsStaff_()) return;
  if (myTeacherIds_(u)[String(req['teacherId']).toLowerCase()]) return;
  throw webErr_('PERM', 'เฉพาะผู้ขอหรืองานวัดผล');
}

/** คำนวณสถานะ/ความคืบหน้าใหม่จากรายการ แล้วบันทึก */
function reqRefresh_(req, IS, act, note) {
  const id = String(req['id']);
  const items = readTable_(IS).filter(it => String(it['request_id']) === id);
  const acked = items.filter(it => String(it['ack']) === 'ack').length;
  const declined = items.filter(it => String(it['ack']) === 'declined').length;
  const o = { ack_progress: acked + '/' + items.length, items_total: items.length, updated_at: nowText_() };
  if (String(req['status']) === 'open') o.status_label = declined ? REQ_ST.REDO : acked === items.length ? REQ_ST.WAIT_APPROVE : REQ_ST.WAIT_ACK;
  o.history = reqHist_(req, act, note);
  const { R } = reqSheets_();
  reqUpdateRow_(R, req._row, o);
  return Object.assign({}, req, o);
}

/* ======================= รับทราบ / ส่งคืน ======================= */

function reqAckWeb_(u, p, accept) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const L = reqLoad_(String(p.id || ''));
    if (String(L.req['status']) !== 'open') throw webErr_('INPUT', 'คำขอนี้' + L.req['status_label'] + ' — ไม่ต้องรับทราบแล้ว');
    const ids = myTeacherIds_(u);
    const it = L.items.find(x => String(x['item_id']) === String(p.itemId));
    if (!it) throw webErr_('NOTFOUND', 'ไม่พบรายการ');
    if (!ids[String(it['to_id']).toLowerCase()]) throw webErr_('PERM', 'รายการนี้ไม่ได้จัดให้คุณ');
    if (String(it['ack']) !== 'pending') throw webErr_('INPUT', 'รายการนี้ตอบไปแล้ว');
    const d = webPlain_(it['date']);
    if (accept) {
      reqUpdateRow_(L.I, it._row, { ack: 'ack', ack_at: nowText_() });
      const req = reqRefresh_(L.req, L.I, 'รับทราบ', d + ' · ' + u.name);
      if (req.status_label === REQ_ST.WAIT_APPROVE) {
        reqRefresh_(req, L.I, 'ผู้ถูกจัดรับทราบครบ — ส่งหัวหน้างานวัดผล', '');
        reqMailApprover_(req);
      }
    } else {
      const note = String(p.note || '').trim();
      if (note.length < 3) throw webErr_('INPUT', 'กรุณาระบุเหตุผลที่ไม่สะดวก');
      reqUpdateRow_(L.I, it._row, { ack: 'declined', decline_note: note, declined_at: nowText_(), declined_by: u.name });
      const req = reqRefresh_(L.req, L.I, 'ส่งคืน', d + ' · ' + note);
      reqMailDeclined_(req, it, note, u.name);
    }
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ======================= เห็นชอบ / ส่งกลับ / ส่งใหม่ / ยกเลิก ======================= */

function reqApproveWeb_(u, p) {
  if (!reqIsApprover_()) throw webErr_('PERM', 'เห็นชอบได้เฉพาะหัวหน้างานวัดผลหรือหัวหน้ากลุ่มบริหารงานวิชาการ');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const L = reqLoad_(String(p.id || ''));
    if (String(L.req['status']) !== 'open' || String(L.req['status_label']) !== REQ_ST.WAIT_APPROVE) {
      throw webErr_('INPUT', 'คำขอนี้อยู่ในสถานะ ' + L.req['status_label'] + ' — เห็นชอบได้เมื่อผู้ถูกจัดรับทราบครบ');
    }
    const roundId = String(L.req['roundId']);
    const R = reqCtx_(roundId, String(L.req['id']));
    if (R.round['สถานะ'] !== STATUS.PUBLISHED) throw webErr_('INPUT', 'รอบนี้ถูกปลดล็อกเพื่อแก้ไข — เผยแพร่กรรมการให้เรียบร้อยก่อนเห็นชอบ');
    // ตรวจซ้ำทุกข้อ (ตามสถานะล่าสุด)
    L.items.forEach(x => {
      const it = { date: webPlain_(x['date']), method: String(x['method']), from_id: String(x['from_id']), to_id: String(x['to_id']), swap_date: webPlain_(x['swap_date']) };
      const why = reqCheckItem_(R, it);
      if (why) throw webErr_('INPUT', 'ตรวจซ้ำไม่ผ่าน · วันที่ ' + it.date + ': ' + why + ' — กรุณาให้ผู้ขอจัดใหม่');
      R.busy[it.date + '|' + it.to_id] = 'x';
    });
    const version = reqApplyAndPublish_(R, L.items, false, String(L.req['id']));
    const by = u.name + (webRole_() === 'ADMIN' && String(getConfig('MEASURE_HEAD_EMAIL') || '').toLowerCase() !== currentEmail_() ? ' (แทนหัวหน้างานวัดผล)' : '');
    reqUpdateRow_(L.R, L.req._row, { status: 'approved', status_label: REQ_ST.DONE, approved_by: by, approved_at: nowText_(),
      updated_at: nowText_(), pub_version: version, history: reqHist_(L.req, 'เห็นชอบ — สมบูรณ์', 'เผยแพร่ตารางคุมสอบฉบับที่ ' + version) });
    logAction_(roundId, 'REQ_APPROVE', L.req['id'] + ' → Pub_Proctors ฉบับที่ ' + version);
    reqMailDone_(L.req, L.items, R.ctx.people, version);
    return { ok: true, version: version };
  } finally { lock.releaseLock(); }
}

function reqReturnWeb_(u, p) {
  if (!reqIsApprover_()) throw webErr_('PERM', 'ส่งกลับได้เฉพาะหัวหน้างานวัดผลหรือหัวหน้ากลุ่มบริหารงานวิชาการ');
  const L = reqLoad_(String(p.id || ''));
  if (String(L.req['status']) !== 'open') throw webErr_('INPUT', 'คำขอนี้' + L.req['status_label'] + 'แล้ว');
  const note = String(p.note || '').trim();
  if (note.length < 3) throw webErr_('INPUT', 'กรุณาระบุเหตุผลที่ส่งกลับ');
  reqUpdateRow_(L.R, L.req._row, { status: 'returned', status_label: REQ_ST.RETURNED, return_note: note, updated_at: nowText_(),
    history: reqHist_(L.req, 'ส่งกลับแก้ไข', note) });
  reqMailReturned_(L.req, note);
  return { ok: true };
}

/** ผู้ขอแก้แล้วส่งใหม่ (หลังส่งกลับ) */
function reqResubmitWeb_(u, p) {
  const L = reqLoad_(String(p.id || ''));
  reqMustOwnOrStaff_(u, L.req);
  if (String(L.req['status']) !== 'returned') throw webErr_('INPUT', 'ส่งใหม่ได้เฉพาะคำขอที่ถูกส่งกลับ');
  const reason = String(p.reason || '').trim();
  const o = { status: 'open', return_note: '' };
  if (reason) o.reason = reason;
  reqUpdateRow_(L.R, L.req._row, o);
  const req = reqRefresh_(Object.assign({}, L.req, o), L.I, 'แก้ไขแล้วส่งใหม่', '');
  if (req.status_label === REQ_ST.WAIT_APPROVE) reqMailApprover_(req);
  return { ok: true };
}

function reqCancelWeb_(u, p) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const L = reqLoad_(String(p.id || ''));
    const st = String(L.req['status']);
    if (st === 'cancelled') throw webErr_('INPUT', 'คำขอนี้ยกเลิกแล้ว');
    const staff = reqIsStaff_();
    if (!staff) {
      reqMustOwnOrStaff_(u, L.req);
      if (st === 'approved') throw webErr_('PERM', 'คำขอสมบูรณ์แล้ว — ติดต่องานวัดผลเพื่อยกเลิก');
    }
    const note = String(p.note || '').trim();
    let version = '';
    if (st === 'approved') {
      // คืนตารางเดิม → เผยแพร่ฉบับใหม่ → ProctorStats คำนวณใหม่
      const R = reqCtx_(String(L.req['roundId']), String(L.req['id']));
      if (R.round['สถานะ'] !== STATUS.PUBLISHED) throw webErr_('INPUT', 'รอบนี้ถูกปลดล็อกเพื่อแก้ไข — เผยแพร่กรรมการให้เรียบร้อยก่อน');
      version = reqApplyAndPublish_(R, L.items, true, String(L.req['id']));
    }
    reqUpdateRow_(L.R, L.req._row, { status: 'cancelled', status_label: REQ_ST.CANCELLED, updated_at: nowText_(),
      history: reqHist_(L.req, 'ยกเลิก', (note ? note + ' · ' : '') + (version ? 'คืนตารางเดิม เผยแพร่ฉบับที่ ' + version : '')) });
    logAction_(String(L.req['roundId']), 'REQ_CANCEL', L.req['id'] + (version ? ' (คืนตารางเดิม ฉบับที่ ' + version + ')' : ''));
    reqMailCancelled_(L.req, L.items, version);
    return { ok: true, version: version };
  } finally { lock.releaseLock(); }
}

/* ======================= ปรับตารางคุมสอบ + เผยแพร่ ======================= */

/**
 * เขียน ProctorAssign ตามรายการ (revert = คืนค่าเดิม) แล้วเผยแพร่ Pub_Proctors ฉบับถัดไป
 * ถ้าตรวจไม่ผ่าน คืนค่าชีตเดิมแล้ว throw
 * @return {number} ฉบับที่เผยแพร่
 */
function reqApplyAndPublish_(R, items, revert, reqId) {
  const H = R.H, col = h => H.indexOf(h);
  const vals = R.values.map(r => r.slice());
  const before = R.values.map(r => r.slice());
  const P = R.ctx.people;
  const findSlot = (d, slot, who) => {
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i];
      if (webPlain_(v[col('วันที่')]) !== d) continue;
      const role = String(v[col('หน้าที่')] || 'คุมห้อง');
      if (role !== slot.role) continue;
      if (role !== 'สำรอง') {
        const no = ('0' + String(v[col('ห้องสอบที่')]).trim()).slice(-2);
        if (no !== reqRoom_(slot.roomNo)) continue;
      }
      for (const n of [Number(slot.n) || 1, 1, 2]) {
        if (String(v[col('teacherId ' + n)] || '').trim() === who) return { i: i, n: n };
      }
    }
    return null;
  };
  const put = (pos, id) => {
    vals[pos.i][col('teacherId ' + pos.n)] = id;
    vals[pos.i][col('กรรมการ ' + pos.n)] = P[id] ? P[id].name : id;
    if (col('ที่มา') >= 0) vals[pos.i][col('ที่มา')] = 'REQUEST';
    if (col('ปัญหา') >= 0) vals[pos.i][col('ปัญหา')] = (revert ? 'คืนตาม ' : 'ตามคำขอ ') + reqId;
  };
  items.forEach(x => {
    const d = webPlain_(x['date']), from = String(x['from_id']), to = String(x['to_id']);
    const slotA = { role: String(x['role']), roomNo: reqRoom_(x['roomNo']), n: x['n'] };
    if (String(x['method']) === 'sub') {
      const pos = findSlot(d, slotA, revert ? to : from);
      if (!pos) throw webErr_('INPUT', 'ไม่พบหน้าที่วันที่ ' + d + ' ใน ProctorAssign (ตารางอาจถูกแก้ด้วยมือ)');
      if (revert && reqHasDuty_(R, from, d) && R.duty[d][from].row !== pos.i) throw webErr_('INPUT', 'คืนไม่ได้: ' + (P[from] || {}).name + ' มีหน้าที่อื่นในวันที่ ' + d + ' แล้ว');
      put(pos, revert ? from : to);
    } else {
      const d2 = webPlain_(x['swap_date']);
      const slotB = { role: String(x['swap_role']), roomNo: reqRoom_(x['swap_roomNo']), n: x['swap_n'] };
      const pa = findSlot(d, slotA, revert ? to : from), pb = findSlot(d2, slotB, revert ? from : to);
      if (!pa || !pb) throw webErr_('INPUT', 'ไม่พบหน้าที่ที่จะสลับใน ProctorAssign (ตารางอาจถูกแก้ด้วยมือ)');
      put(pa, revert ? from : to);
      put(pb, revert ? to : from);
    }
  });
  if (vals.length) R.sheet.getRange(2, 1, vals.length, H.length).setValues(vals);
  SpreadsheetApp.flush();
  try {
    const prep = pubPrepareProctors_(R.ss, R.round);
    if (prep.errors.length) throw webErr_('INPUT', 'ตารางหลังปรับไม่ผ่านการตรวจ: ' + prep.errors.slice(0, 3).join(' · '));
    const meta = pubMeta_(String(R.round['roundId']), 'PROCTORS');
    const version = (Number(meta && meta['ฉบับที่']) || 0) + 1;
    const res = pubWriteProctors_(R.round, prep, version);
    pubUpsertMeta_(R.round, 'PROCTORS', version, res.count, (revert ? 'ยกเลิกคำขอ ' : 'ปรับตามคำขอ ') + reqId + ' · ' + res.note);
    pubSetRoundStatus_(String(R.round['roundId']), STATUS.PUBLISHED, { version: version, part: 'PROCTORS' });
    return version;
  } catch (e) {
    if (before.length) R.sheet.getRange(2, 1, before.length, H.length).setValues(before);
    try { prSummarize_(R.ss, prContext_(String(R.round['roundId']), R.ss)); } catch (x) { /* ไม่เป็นไร */ }
    throw e;
  }
}

/* ======================= ใบคำขอ (พิมพ์) ======================= */

function reqPrintWeb_(u, id) {
  const v = reqGetWeb_(u, id);
  if (!v.mine && !reqIsStaff_()) throw webErr_('PERM', 'พิมพ์ได้เฉพาะผู้ขอหรืองานวัดผล');
  const L = reqLoad_(id);
  v.reason = String(L.req['reason'] || '');
  const sign = k => { const s = String(getConfig(k) || '').split('|'); return { name: (s[0] || '').trim(), title: (s[1] || '').trim() }; };
  v.signers = { head: sign('SIGN_MEASURE_HEAD'), deputy: sign('SIGN_ACAD_DEPUTY'), director: sign('SIGN_DIRECTOR') };
  v.school = 'โรงเรียนกาญจนาภิเษกวิทยาลัย สุราษฎร์ธานี';
  const round = pubRound_(v.roundId);
  v.roundName = String(round['ชื่อรอบ'] || v.roundName);
  v.term = String(round['ภาคเรียน'] || ''); v.year = String(round['ปีการศึกษา'] || '');
  try {
    const ctx = prContext_(v.roundId, SpreadsheetApp.openById(String(round['fileId'])));
    v.times = {};
    Object.keys(ctx.dayTime).forEach(d => { const t = ctx.dayTime[d]; v.times[webPlain_(d)] = t.s !== '99:99' ? t.s + '–' + t.e : ''; });
  } catch (e) { v.times = {}; }
  return v;
}

/* ======================= อีเมล ======================= */

function reqLink_(id) { return String(getConfig('WEB_APP_URL') || '') + '?req=' + encodeURIComponent(id) + '#requests'; }
function reqThDate_(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso || '');
  const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return Number(m[3]) + ' ' + M[Number(m[2]) - 1] + ' ' + String(Number(m[1]) + 543).slice(-2);
}
function reqSlotText_(role, roomNo, roomName, n) {
  return role === 'สำรอง' ? 'กรรมการสำรอง' : 'ห้องสอบ ' + reqRoom_(roomNo) + ' (' + roomName + ')' + (n ? ' กรรมการคนที่ ' + n : '');
}
function reqItemText_(it) {
  const a = reqThDate_(webPlain_(it.date || it['date'])) + ' ' + reqSlotText_(it.role || it['role'], it.roomNo || it['roomNo'], it.roomName || it['roomName'], it.n || it['n']);
  if (String(it.method || it['method']) !== 'swap') return a;
  return a + ' ⇄ ' + reqThDate_(webPlain_(it.swap_date || it['swap_date'])) + ' ' +
    reqSlotText_(it.swap_role || it['swap_role'], it.swap_roomNo || it['swap_roomNo'], it.swap_roomName || it['swap_roomName'], it.swap_n || it['swap_n']);
}
function reqEmailOf_(id) {
  const r = readTable_(getMaster_().getSheetByName('ProctorPool')).find(x => String(x['teacherId']) === String(id));
  return r ? String(r['email'] || '').trim() : '';
}
function reqTeacherEmail_(req) { return reqEmailOf_(req['teacherId']) || String(req['arranged_by_email'] || ''); }

function reqSend_(to, subject, lines, id, button) {
  to = (Array.isArray(to) ? to : [to]).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  if (!to.length) return;
  const html = '<div style="font-family:Sarabun,Tahoma,sans-serif;font-size:15px;line-height:1.6;color:#16203A">' +
    '<div style="background:#1E3A8A;color:#fff;padding:10px 16px;border-radius:10px 10px 0 0;font-weight:600">KJST Exam · ระบบจัดสอบกลาง</div>' +
    '<div style="border:1px solid #DCE2F0;border-top:0;padding:14px 16px;border-radius:0 0 10px 10px">' +
    lines.map(l => '<p style="margin:0 0 8px">' + l + '</p>').join('') +
    '<p style="margin:14px 0 0"><a href="' + reqLink_(id) + '" style="background:#1E3A8A;color:#fff;text-decoration:none;padding:8px 16px;border-radius:8px;display:inline-block">' + (button || 'เปิดคำขอ') + '</a></p>' +
    '<p style="margin:14px 0 0;color:#5B6683;font-size:12px">อีเมลนี้ส่งอัตโนมัติจาก KJST Exam · คำขอ ' + id + '</p></div></div>';
  try {
    MailApp.sendEmail({ to: to.join(','), subject: '[KJST Exam] ' + subject, htmlBody: html, name: 'KJST Exam' });
  } catch (e) { console.warn('ส่งอีเมลไม่สำเร็จ: ' + e.message); }
}

function reqMailAsk_(req, it, people) {
  const to = reqEmailOf_(it.to_id);
  const who = req.teacher || req['teacher'];
  const head = it.method === 'swap' ? who + ' ขอสลับวันคุมสอบกับคุณ' : who + ' ขอให้คุณคุมสอบแทน';
  reqSend_(to, (it.method === 'swap' ? 'ขอสลับวันคุมสอบ ' : 'ขอให้คุมสอบแทน ') + reqThDate_(it.date) + ' ' + reqSlotText_(it.role, it.roomNo, it.roomName),
    [head + ' · ' + (req.type_label || req['type_label']), '<b>' + (req.roundName || req['roundName']) + '</b>',
      it.method === 'swap' ? 'คุณจะรับ: ' + reqThDate_(it.date) + ' ' + reqSlotText_(it.role, it.roomNo, it.roomName, it.n) +
        '<br>แลกกับหน้าที่ของคุณ: ' + reqThDate_(it.swap_date) + ' ' + reqSlotText_(it.swap_role, it.swap_roomNo, it.swap_roomName, it.swap_n)
        : 'วันที่ ' + reqThDate_(it.date) + ' · ' + reqSlotText_(it.role, it.roomNo, it.roomName, it.n),
      'กรุณาเข้าระบบเพื่อกด <b>รับทราบ</b> หรือ <b>ส่งคืน</b> พร้อมเหตุผล'], req.id || req['id'], 'รับทราบ / ส่งคืน');
}
function reqMailApprover_(req) {
  reqSend_(reqApproverEmails_(), 'คำขอ ' + req['id'] + ' รอเห็นชอบ',
    ['ผู้ถูกจัดรับทราบครบ ' + req.ack_progress + ' รายการ', 'ผู้ขอ: ' + req['teacher'] + ' · ' + req['type_label'], 'สาเหตุ: ' + req['reason']],
    req['id'], 'พิจารณา');
}
function reqMailDeclined_(req, it, note, by) {
  reqSend_([reqTeacherEmail_(req), String(req['arranged_by_email'] || '')], 'คำขอ ' + req['id'] + ' ต้องจัดใหม่',
    [by + ' ไม่สะดวก: ' + reqItemText_(it), 'เหตุผล: ' + note, 'กรุณาเลือกครูท่านใหม่สำหรับรายการนี้'], req['id'], 'จัดใหม่');
}
function reqMailReturned_(req, note) {
  reqSend_([reqTeacherEmail_(req), String(req['arranged_by_email'] || '')], 'คำขอ ' + req['id'] + ' ส่งกลับแก้ไข',
    ['หัวหน้างานวัดผลส่งกลับคำขอของ ' + req['teacher'], 'หมายเหตุ: ' + note], req['id'], 'แก้ไขคำขอ');
}
function reqMailDone_(req, items, people, version) {
  const to = [reqTeacherEmail_(req), String(req['arranged_by_email'] || '')].concat(items.map(x => reqEmailOf_(x['to_id'])));
  reqSend_(to, 'การคุมสอบแทนสมบูรณ์ · คำขอ ' + req['id'],
    ['คำขอของ ' + req['teacher'] + ' ได้รับความเห็นชอบแล้ว ตารางคุมสอบปรับเป็นฉบับที่ ' + version]
      .concat(items.map(x => '• ' + reqItemText_(x) + ' → ' + x['to_name'] + (x['method'] === 'swap' ? ' (สลับ)' : ' (คุมแทน)'))),
    req['id'], 'ดูคำขอ');
}
function reqMailCancelled_(req, items, version) {
  const to = [reqTeacherEmail_(req)].concat(items.filter(x => String(x['ack']) === 'ack' || version).map(x => reqEmailOf_(x['to_id'])));
  reqSend_(to, 'ยกเลิกคำขอ ' + req['id'],
    ['คำขอของ ' + req['teacher'] + ' ถูกยกเลิก' + (version ? ' ตารางคุมสอบกลับเป็นตามเดิม (ฉบับที่ ' + version + ')' : '')]
      .concat(items.map(x => '• ' + reqItemText_(x))), req['id'], 'ดูคำขอ');
}
