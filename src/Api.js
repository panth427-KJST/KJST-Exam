/**
 * ============================================================
 *  Api.js — JSON API ของเว็บแอป (หน้าเว็บอยู่บน GitHub Pages)
 * ============================================================
 *  Deploy: Web app · Execute as: Me (panth427@kjst.ac.th) · Who has access: Anyone
 *  คำขอ  : POST (Content-Type: text/plain) body = {"action":"...","session":"...", ...}
 *  คำตอบ : {"ok":true,"data":...} | {"ok":false,"error":"...","code":"AUTH|PERM|INPUT|LOCKED|NOTFOUND|SERVER"}
 *
 *  ทุก action ที่ต้องล็อกอิน: ตั้ง REQ_ = ผู้ใช้ใน session ก่อนทำงาน
 *  → currentEmail_(), requireRole_(), logAction_() ในโค้ดเดิมใช้ผู้ใช้ของเว็บโดยอัตโนมัติ
 *  สิทธิ์ ADMIN / MEASURE ตรวจซ้ำในฟังก์ชันเดิมด้วย requireRole_() ทุกครั้ง
 * ============================================================
 */

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json_({ ok: true, data: { app: APP.NAME, version: APP.VERSION } });
}

function doPost(e) {
  let p;
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ ok: false, error: 'คำขอไม่ถูกต้อง', code: 'INPUT' }); }
  return json_(webHandle_(p));
}

/** ใช้ได้ทั้งจาก doPost และจากการทดสอบใน editor */
function webHandle_(p) {
  try {
    const pub = WEB_PUBLIC_ACTIONS[p.action];
    if (pub) return { ok: true, data: webPlain_(pub(p)) };

    const u = getWebSession_(p.session);
    if (!u) return { ok: false, error: 'กรุณาเข้าสู่ระบบใหม่ (หมดเวลาการใช้งาน)', code: 'AUTH' };
    REQ_ = u;
    REQ_._msgs = [];

    const a = WEB_ACTIONS[p.action];
    if (!a) return { ok: false, error: 'ไม่รู้จักคำสั่ง ' + p.action, code: 'NOTFOUND' };
    if (a.roles) {
      const role = webRole_();
      if (a.roles.indexOf(role) < 0) return { ok: false, error: 'คำสั่งนี้ไม่อยู่ในสิทธิ์ของ ' + (WEB_ROLE_TH[role] || role), code: 'PERM' };
    }
    const data = a.fn(u, p || {});
    return { ok: true, data: webPlain_(data) };
  } catch (err) {
    console.error(p && p.action, err && err.stack);
    return { ok: false, error: String((err && err.message) || err), code: (err && err.code) || 'SERVER' };
  } finally {
    REQ_ = null;
  }
}

/** role ปัจจุบันของผู้ใช้เว็บ (อ่านจากชีต Users ทุกครั้ง) */
function webRole_() {
  const ex = examUserByEmail_(currentEmail_());
  return ex ? ex.role : WEB.ROLE_TEACHER;
}

/** แปลงค่าให้ส่งเป็น JSON ได้ (Date → yyyy-MM-dd หรือ HH:mm) */
function webPlain_(v) {
  if (v instanceof Date) {
    if (v.getFullYear() < 1900) return Utilities.formatDate(v, 'Asia/Bangkok', 'HH:mm');
    const hasTime = v.getHours() || v.getMinutes();
    return Utilities.formatDate(v, 'Asia/Bangkok', hasTime ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd');
  }
  if (Array.isArray(v)) return v.map(webPlain_);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach(k => { if (k !== '_row') o[k] = webPlain_(v[k]); });
    return o;
  }
  return v;
}

// ใช้ข้อความตรง ๆ (ไฟล์นี้โหลดก่อน Config.js ตามลำดับตัวอักษร จึงอ้าง ROLES ตอนโหลดไม่ได้)
const WEB_STAFF = ['ADMIN', 'MEASURE'];
const WEB_ADMIN = ['ADMIN'];

/* ===== ไม่ต้องล็อกอิน ===== */
const WEB_PUBLIC_ACTIONS = {
  ping: () => ({ app: APP.NAME, version: APP.VERSION, clientId: getConfig('GOOGLE_CLIENT_ID'), domain: getConfig('SCHOOL_DOMAIN') || 'kjst.ac.th' }),
  loginGoogle: p => loginGoogle_(p),
  loginPassword: p => loginPassword_(p),
  notice: () => webNotice_(),
};

/* ===== ต้องล็อกอิน ===== */
const WEB_ACTIONS = {
  // ทุกคน
  init:        { fn: u => webInit_(u) },
  logout:      { fn: (u, p) => { dropWebSession_(p.session); return true; } },
  myDuties:    { fn: u => webMyDuties_(u) },
  myStats:     { fn: u => webMyStats_(u) },
  schedule:    { fn: (u, p) => webSchedule_(p.roundId) },
  seatIndex:   { fn: (u, p) => webSeatIndex_(String(p.roundId || '')) },
  seatRoom:    { fn: (u, p) => webSeatRoom_(String(p.roundId || ''), String(p.layout || ''), String(p.roomNo || ''), String(p.date || '')) },
  seatClass:   { fn: (u, p) => webSeatClass_(String(p.roundId || ''), String(p.cls || '')) },
  seatSearch:  { fn: (u, p) => webSearchSeats_(String(p.roundId || ''), String(p.q || '')) },
  // บันทึกขาดสอบ (WebAbsences.js) — บันทึก/ลบเฉพาะงานวัดผล/แอดมิน · รายงานครูทุกคน
  absLookup:   { roles: WEB_STAFF, fn: (u, p) => webAbsLookup_(String(p.roundId || ''), String(p.q || '')) },
  absSave:     { roles: WEB_STAFF, fn: (u, p) => webAbsSave_(u, p) },
  absDelete:   { roles: WEB_STAFF, fn: (u, p) => webAbsDelete_(u, p) },
  absReport:   { fn: (u, p) => webAbsReport_(String(p.roundId || ''), String(p.date || '')) },
  board:       { fn: (u, p) => webProctorBoard_(String(p.roundId || '')) },
  rooms:       { fn: (u, p) => webRooms_(String(p.roundId || '')) },
  roomCheckSave: { roles: WEB_STAFF, fn: (u, p) => webRoomCheckSave_(u, p) },
  printIndex:  { fn: () => webPrintIndex_() },
  printSummary:{ fn: (u, p) => webPrintSummary_(String(p.roundId || '')) },

  // คำขอคุมสอบแทน / สลับคุมสอบ (ProctorRequests.js) — สิทธิ์รายละเอียดตรวจในแต่ละฟังก์ชัน
  reqList:       { fn: (u, p) => reqListWeb_(u, String(p.roundId || '')) },
  reqGet:        { fn: (u, p) => reqGetWeb_(u, String(p.id || '')) },
  reqDuties:     { fn: (u, p) => reqDutiesWeb_(u, String(p.roundId || ''), String(p.teacherId || '')) },
  reqCandidates: { fn: (u, p) => reqCandidatesWeb_(u, String(p.roundId || ''), String(p.teacherId || ''), String(p.date || ''), String(p.method || '')) },
  reqCreate:     { fn: (u, p) => reqCreateWeb_(u, p) },
  reqAck:        { fn: (u, p) => reqAckWeb_(u, p, true) },
  reqDecline:    { fn: (u, p) => reqAckWeb_(u, p, false) },
  reqRearrange:  { fn: (u, p) => reqRearrangeWeb_(u, p) },
  reqApprove:    { fn: (u, p) => reqApproveWeb_(u, p) },
  reqReturn:     { fn: (u, p) => reqReturnWeb_(u, p) },
  reqResubmit:   { fn: (u, p) => reqResubmitWeb_(u, p) },
  reqCancel:     { fn: (u, p) => reqCancelWeb_(u, p) },
  reqPrint:      { fn: (u, p) => reqPrintWeb_(u, String(p.id || '')) },

  // งานวัดผล + แอดมิน
  rounds:        { roles: WEB_STAFF, fn: () => webRounds_() },
  round:         { roles: WEB_STAFF, fn: (u, p) => webRoundDetail_(String(p.roundId || '')) },
  roundSheet:    { roles: WEB_STAFF, fn: (u, p) => webRoundSheet_(String(p.roundId || ''), String(p.sheet || '')) },
  createDefaults:{ roles: WEB_STAFF, fn: () => getCreateRoundDefaults() },
  createRound:   { roles: WEB_STAFF, fn: (u, p) => createRound(p.form || {}) },
  runStep:       { roles: WEB_STAFF, fn: (u, p) => webRunStep_(String(p.roundId || ''), String(p.step || ''), !!p.confirm) },
  seatViewer:    { roles: WEB_STAFF, fn: (u, p) => JSON.parse(getSeatViewerData(String(p.roundId || ''))) },
  proctorPool:   { roles: WEB_STAFF, fn: () => webMasterSheet_('ProctorPool') },
  proctorStats:  { roles: WEB_STAFF, fn: () => webMasterSheet_('ProctorStats') },
  unavList:      { roles: WEB_STAFF, fn: (u, p) => webUnavList_(String(p.roundId || '')) },
  unavAdd:       { roles: WEB_STAFF, fn: (u, p) => webUnavAdd_(p) },
  unavDelete:    { roles: WEB_STAFF, fn: (u, p) => webUnavDelete_(p) },
  printData:     { roles: WEB_STAFF, fn: (u, p) => webPrintData_(String(p.roundId || '')) },
  reqTeachers:   { roles: WEB_STAFF, fn: (u, p) => reqTeachersWeb_(String(p.roundId || '')) },

  // แอดมิน
  publishPreview:{ roles: WEB_ADMIN, fn: (u, p) => webPublishPreview_(String(p.roundId || ''), String(p.part || '')) },
  publish:       { roles: WEB_ADMIN, fn: (u, p) => ({ message: pubCommit_(pubPrepare_(String(p.roundId || ''), String(p.part || ''))) }) },
  unlock:        { roles: WEB_ADMIN, fn: (u, p) => ({ message: unlockRound_(String(p.roundId || '')) }) },
  adminTask:     { roles: WEB_ADMIN, fn: (u, p) => webAdminTask_(String(p.task || '')) },
  users:         { roles: WEB_ADMIN, fn: () => webMasterSheet_('Users') },
  audit:         { roles: WEB_ADMIN, fn: () => webAudit_(200) },
};
