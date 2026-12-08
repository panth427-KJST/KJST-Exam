/**
 * ============================================================
 *  WebActions.js — งานของแต่ละหน้าในเว็บแอป (เรียกจาก Api.js)
 * ============================================================
 *  ครูทุกคน : หน้าที่กรรมการกำกับห้องสอบของฉัน · สถิติการคุมสอบ · ตารางสอบ · ที่นั่งสอบ (WebSeats.js) — เฉพาะที่เผยแพร่แล้ว
 *  งานวัดผล : รอบสอบ → ขั้นตอน ②–⑦ (เรียกฟังก์ชันเดิมของเมนู) · ดูชีตในรอบ · ผังที่นั่ง
 *  แอดมิน   : เผยแพร่ / ปลดล็อก · งานดูแลระบบ (นำเข้าครู, ซิงก์สิทธิ์, ติดตั้งโครงสร้าง)
 *  ข้อมูลรายบุคคลที่ส่งออกไปหน้าเว็บ: ครูเห็นเฉพาะของตัวเอง · ข้อมูลนักเรียนเห็นเฉพาะงานวัดผล/แอดมิน
 * ============================================================
 */

/* ======================= ทุกคน ======================= */

function webInit_(u) {
  const user = publicWebUser_(u);
  const staff = WEB_STAFF.indexOf(user.role) >= 0;
  return {
    user: user,
    app: { name: APP.NAME, version: APP.VERSION },
    pub: webPubRounds_(),
    myClasses: webMyClasses_(u),
    reqApprover: (function () { try { return reqIsApprover_(); } catch (e) { return false; } })(),
    links: staff ? {
      master: 'https://docs.google.com/spreadsheets/d/' + getConfig('MASTER_ID') + '/edit',
      rounds: 'https://drive.google.com/drive/folders/' + getConfig('ROUNDS_FOLDER_ID'),
      reports: 'https://drive.google.com/drive/folders/' + getConfig('REPORTS_FOLDER_ID'),
    } : {},
  };
}

/** ชื่อรอบจากชีต Rounds */
function webRoundNames_() {
  const m = {};
  readTable_(getMaster_().getSheetByName('Rounds')).forEach(r => {
    m[String(r['roundId'])] = { name: String(r['ชื่อรอบ'] || ''), status: String(r['สถานะ'] || '') };
  });
  return m;
}

/** หน้าที่กรรมการกำกับห้องสอบของฉัน (เฉพาะส่วนที่เผยแพร่แล้ว) */
function webMyDuties_(u) {
  const pubSS = SpreadsheetApp.openById(getConfig('PUBLISHED_ID'));
  const all = readTable_(pubSS.getSheetByName('Pub_Proctors'));
  const ids = myTeacherIds_(u), email = String(u.email || '').toLowerCase();
  const mine = all.filter(r => ids[String(r['teacherId']).trim().toLowerCase()] ||
    (email && String(r['email']).trim().toLowerCase() === email));
  const names = webRoundNames_();
  const meta = {};
  readTable_(pubSS.getSheetByName('Pub_Meta')).filter(r => r['ส่วน'] === 'PROCTORS')
    .forEach(r => { meta[String(r['roundId'])] = r; });

  const byRound = {};
  mine.forEach(r => {
    const rid = String(r['roundId']);
    const d = webPlain_(r['วันที่']);
    const no = String(r['ห้องสอบที่'] || '');
    const partner = r['หน้าที่'] === 'สำรอง' ? all.filter(x => String(x['roundId']) === rid && webPlain_(x['วันที่']) === d &&
        x['หน้าที่'] === 'สำรอง' && x['teacherId'] !== r['teacherId']).map(x => ({ name: String(x['ชื่อ-สกุล']), n: '' }))
      : all.filter(x => String(x['roundId']) === rid && webPlain_(x['วันที่']) === d && String(x['ห้องสอบที่'] || '') === no &&
        x['หน้าที่'] !== 'สำรอง' && x['teacherId'] !== r['teacherId']).map(x => ({ name: String(x['ชื่อ-สกุล']), n: x['กรรมการคนที่'] }));
    const g = byRound[rid] = byRound[rid] || {
      roundId: rid, name: (names[rid] || {}).name || rid, status: (names[rid] || {}).status || '',
      version: meta[rid] ? meta[rid]['ฉบับที่'] : '', publishedAt: meta[rid] ? webPlain_(meta[rid]['เผยแพร่เมื่อ']) : '', duties: [],
    };
    g.duties.push({
      date: d, role: String(r['หน้าที่'] || 'คุมห้อง'), roomNo: no, roomName: String(r['ชื่อห้อง'] || ''),
      zone: String(r['โซน'] || ''), n: r['กรรมการคนที่'], start: webPlain_(r['เริ่ม']), end: webPlain_(r['สิ้นสุด']), partners: partner,
    });
  });
  const rounds = Object.keys(byRound).map(k => byRound[k]);
  rounds.forEach(g => g.duties.sort((a, b) => String(a.date).localeCompare(String(b.date))));
  rounds.sort((a, b) => String((b.duties[0] || {}).date).localeCompare(String((a.duties[0] || {}).date)));
  return { rounds: rounds };
}

/** สถิติการปฏิบัติหน้าที่กรรมการของฉัน เทียบค่าเฉลี่ยของรอบ */
function webMyStats_(u) {
  const rows = readTable_(getMaster_().getSheetByName('ProctorStats'));
  const ids = myTeacherIds_(u);
  const byRound = {};
  rows.forEach(r => {
    const rid = String(r['roundId']);
    const g = byRound[rid] = byRound[rid] || { roundId: rid, name: String(r['ชื่อรอบ'] || rid), sum: 0, n: 0, at: webPlain_(r['บันทึกเมื่อ']) };
    g.sum += Number(r['ภาระ']) || 0; g.n++;
    if (ids[String(r['teacherId']).trim().toLowerCase()]) {
      g.mine = { rooms: Number(r['คุมห้อง (วัน)']) || 0, resv: Number(r['สำรอง (วัน)']) || 0, load: Number(r['ภาระ']) || 0 };
    }
  });
  const list = Object.keys(byRound).map(k => {
    const g = byRound[k];
    return { roundId: g.roundId, name: g.name, at: g.at, avg: g.n ? Math.round(g.sum / g.n * 100) / 100 : 0, people: g.n,
      rooms: g.mine ? g.mine.rooms : 0, resv: g.mine ? g.mine.resv : 0, load: g.mine ? g.mine.load : 0 };
  }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const total = list.reduce((s, x) => s + x.load, 0);
  const avgTotal = list.reduce((s, x) => s + x.avg, 0);
  return { rounds: list, total: Math.round(total * 100) / 100, avgTotal: Math.round(avgTotal * 100) / 100 };
}

/** ตารางสอบที่เผยแพร่แล้ว (ไม่มีข้อมูลรายบุคคล) */
function webSchedule_(roundId) {
  const rows = readTable_(SpreadsheetApp.openById(getConfig('PUBLIC_SCHEDULE_ID')).getSheetByName('Pub_Schedule'));
  const rounds = [], seen = {};
  rows.forEach(r => {
    const rid = String(r['roundId']);
    if (!seen[rid]) { seen[rid] = 1; rounds.push({ roundId: rid, name: String(r['ชื่อรอบ'] || rid), version: r['ฉบับที่'] }); }
  });
  rounds.sort((a, b) => b.roundId.localeCompare(a.roundId));
  const pick = roundId && seen[roundId] ? roundId : (rounds[0] || {}).roundId;
  const H = ['examId', 'ประเภท', 'วันที่', 'ระดับชั้น', 'เริ่ม', 'สิ้นสุด', 'นาที', 'รหัสวิชา', 'ชื่อวิชา', 'ผู้สอบ', 'ห้องเรียน', 'หมายเหตุ'];
  const items = rows.filter(r => String(r['roundId']) === pick).map(r => {
    const o = {}; H.forEach(h => { o[h] = webPlain_(r[h]); }); return o;
  });
  return { rounds: rounds, roundId: pick || '', items: items };
}

/* ======================= งานวัดผล + แอดมิน ======================= */

/** รายการรอบสอบ */
function webRounds_() {
  return readTable_(getMaster_().getSheetByName('Rounds')).map(r => ({
    roundId: String(r['roundId']), name: String(r['ชื่อรอบ'] || ''), type: String(r['ประเภท'] || ''),
    year: String(r['ปีการศึกษา'] || ''), term: String(r['ภาคเรียน'] || ''), examCode: String(r['รหัสการสอบ'] || ''),
    status: String(r['สถานะ'] || ''), statusTh: STATUS_TH[r['สถานะ']] || String(r['สถานะ'] || ''),
    version: String(r['ฉบับที่'] || ''), createdAt: webPlain_(r['สร้างเมื่อ']), createdBy: String(r['สร้างโดย'] || ''),
    publishedAt: webPlain_(r['เผยแพร่เมื่อ']),
    url: r['fileId'] ? 'https://docs.google.com/spreadsheets/d/' + r['fileId'] + '/edit' : '',
  })).reverse();
}

/** จำนวนแถวข้อมูลของชีต (null = ไม่มีชีต) */
function webCount_(ss, name, filter) {
  const sh = ss.getSheetByName(name);
  if (!sh) return null;
  if (!filter) return Math.max(0, sh.getLastRow() - 1);
  return readTable_(sh).filter(filter).length;
}

/** ภาพรวมของรอบ: สถานะ ความคืบหน้าแต่ละขั้น รายการตรวจ และฉบับที่เผยแพร่ */
function webRoundDetail_(roundId) {
  const round = pubRound_(roundId);
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  const settings = ss.getSheetByName('Settings') ? getKeyValues_(ss.getSheetByName('Settings')) : {};
  const used = r => bool_(r['ใช้']);
  const counts = {
    schedule: webCount_(ss, 'Schedule', r => r['ประเภท'] === 'สอบ'),
    examinees: webCount_(ss, 'Examinees'),
    takers: webCount_(ss, 'ExamTakers'),
    rooms: webCount_(ss, 'ExamRooms', used),
    layouts: webCount_(ss, 'SeatLayouts'),
    seats: webCount_(ss, 'Seats'),
    unavailable: webCount_(ss, 'Unavailable'),
    proctorRows: webCount_(ss, 'ProctorAssign', r => r['วันที่'] !== ''),
  };
  const checks = ss.getSheetByName('Checks') ? readTable_(ss.getSheetByName('Checks')).slice(-200).map(r => ({
    at: webPlain_(r['เวลา']), step: String(r['ขั้น'] || ''), level: String(r['ระดับ'] || ''),
    item: String(r['รายการ'] || ''), detail: String(r['รายละเอียด'] || ''),
  })) : [];
  const pub = {};
  ['SCHEDULE', 'SEATS', 'PROCTORS'].forEach(part => {
    const m = pubMeta_(roundId, part);
    pub[part] = m ? { version: m['ฉบับที่'], at: webPlain_(m['เผยแพร่เมื่อ']), by: String(m['เผยแพร่โดย'] || ''), count: m['จำนวนรายการ'] } : null;
  });
  const jobs = readTable_(getMaster_().getSheetByName('Jobs')).filter(r => String(r['roundId']) === roundId).slice(-5).map(r => ({
    id: String(r['jobId']), job: String(r['งาน']), status: String(r['สถานะ']), by: String(r['ขอโดย']),
    at: webPlain_(r['ขอเมื่อ']), result: String(r['ผลลัพธ์'] || ''),
  }));
  return {
    round: webRounds_().find(r => r.roundId === roundId),
    settings: { levels: settings['LEVELS'] || '', version: settings['VERSION'] || '' },
    counts: counts, checks: checks, published: pub, jobs: jobs,
    sheets: WEB_ROUND_SHEETS.filter(n => ss.getSheetByName(n)),
    steps: webStepStates_(round),
  };
}

/** ชีตในไฟล์รอบที่เปิดดูจากเว็บได้ */
const WEB_ROUND_SHEETS = ['Schedule', 'Examinees', 'ElectiveGroups', 'ExamTakers', 'ExamRooms', 'SeatLayouts', 'RoomPlan',
  'Seats', 'Unavailable', 'ProctorAssign', 'ProctorSummary', 'Checks'];

/** อ่านชีตหนึ่งของไฟล์รอบเป็นตาราง (หัว + แถว) */
function webRoundSheet_(roundId, name) {
  if (WEB_ROUND_SHEETS.indexOf(name) < 0) throw webErr_('INPUT', 'เปิดชีต ' + name + ' จากเว็บไม่ได้');
  const ss = openRoundFile_(roundId);
  const sh = ss.getSheetByName(name);
  if (!sh) throw webErr_('NOTFOUND', 'ไฟล์รอบนี้ไม่มีชีต ' + name);
  return webSheetTable_(sh, 3000);
}

/** ชีตในไฟล์ Master */
function webMasterSheet_(name) {
  const sh = getMaster_().getSheetByName(name);
  if (!sh) throw webErr_('NOTFOUND', 'ไม่พบชีต ' + name);
  return webSheetTable_(sh, 2000);
}

function webSheetTable_(sh, limit) {
  const values = sh.getDataRange().getValues();
  const headers = (values[0] || []).map(h => String(h).trim());
  const rows = values.slice(1).filter(r => r[0] !== '' && r[0] !== null);
  return {
    sheet: sh.getName(), headers: headers, total: rows.length,
    rows: webPlain_(rows.slice(0, limit)),
    url: sh.getParent().getUrl() + '#gid=' + sh.getSheetId(),
  };
}

function webAudit_(n) {
  const rows = readTable_(getMaster_().getSheetByName('AuditLog'));
  return rows.slice(-n).reverse().map(r => ({
    at: webPlain_(r['เวลา']), email: String(r['email'] || ''), roundId: String(r['roundId'] || ''),
    action: String(r['การกระทำ'] || ''), detail: String(r['ค่าใหม่'] || ''),
  }));
}

/* ======================= ขั้นตอนของรอบ ======================= */

const S_OPEN = [STATUS.DRAFT, STATUS.EDITING];

/**
 * ขั้นตอนที่สั่งจากเว็บได้ (ตรงกับเมนู ②–⑦ ในชีต)
 * status: สถานะรอบที่ทำได้ · confirm: คืนข้อความเมื่อจะเขียนทับข้อมูลเดิม · run: คืน {summary, problems, list?}
 */
const WEB_STEPS = {
  importStudents: {
    no: '②', label: 'ดึงรายชื่อนักเรียนเข้ารอบ', intOnly: true, status: S_OPEN,
    run: id => ({ summary: submitJob_(JOB.IMPORT_STUDENTS, id), problems: 0 }),
  },
  buildTakers: {
    no: '③', label: 'สร้างรายชื่อผู้เข้าสอบรายวิชา', intOnly: true, status: S_OPEN,
    run: id => { const r = buildExamTakers_(id); logAction_(id, 'BUILD_TAKERS', r.summary); return r; },
  },
  loadRooms: {
    no: '④', label: 'กำหนดห้องสอบของรอบ (ดึงจากคลังห้อง)', status: S_OPEN, sheets: ['ExamRooms'],
    confirm: ss => ss.getSheetByName('ExamRooms').getLastRow() > 1 &&
      'ชีต ExamRooms มีข้อมูลอยู่แล้ว ดึงจากคลังห้องใหม่จะเขียนทับรายการเดิมทั้งหมด (ลำดับ/การติ๊กที่แก้ไว้จะหาย)',
    run: (id, ss) => { const r = loadExamRooms_(id, ss); logAction_(id, 'LOAD_EXAM_ROOMS', r.summary); return r; },
  },
  checkRooms: {
    no: '④', label: 'ตรวจห้องสอบของรอบ (ความจุ/ลำดับ)', status: 'NOT_CLOSED',
    run: id => { const r = checkExamRooms_(id); return { summary: r.summary, problems: r.problems.length, list: r.problems }; },
  },
  buildSeats: {
    no: '⑤', label: 'จัดที่นั่งสอบ', status: S_OPEN, sheets: ['ExamRooms', 'SeatLayouts', 'RoomPlan', 'Seats'],
    confirm: ss => ss.getSheetByName('Seats').getLastRow() > 1 && 'ชีต Seats มีผลการจัดเดิมอยู่แล้ว จัดใหม่จะเขียนทับทั้งหมด',
    run: (id, ss) => { const r = buildSeats_(id, ss); logAction_(id, 'BUILD_SEATS', r.summary); return r; },
  },
  assignProctors: {
    no: '⑦', label: 'จัดกรรมการกำกับห้องสอบ', status: 'PROCTOR_OPEN',
    sheets: ['ProctorAssign', 'ProctorSummary', 'Unavailable', 'RoomPlan', 'SeatLayouts'],
    confirm: ss => ss.getSheetByName('ProctorAssign').getLastRow() > 1 &&
      'ชีต ProctorAssign มีข้อมูลอยู่แล้ว (รวมที่แก้ด้วยมือ) จัดใหม่จะเขียนทับทั้งหมด',
    run: (id, ss) => { const r = assignProctors_(id, ss); logAction_(id, 'ASSIGN_PROCTORS', r.summary); return r; },
  },
  checkProctors: {
    no: '⑦', label: 'ตรวจ/สรุปภาระกรรมการ', status: 'NOT_CLOSED', sheets: ['ProctorAssign', 'ProctorSummary'],
    run: (id, ss) => prSummarize_(ss, prContext_(id, ss)),
  },
};

/** ขั้นนี้ทำกับรอบนี้ได้ไหม → '' = ได้ · ข้อความ = เหตุผลที่ไม่ได้ */
function webStepBlock_(step, round) {
  const st = String(round['สถานะ']);
  if (step.intOnly && round['ประเภท'] !== 'INT') return 'ใช้กับรอบภายในเท่านั้น (รอบภายนอกจะเพิ่มภายหลัง)';
  if (step.status === 'NOT_CLOSED') return st === STATUS.CLOSED ? 'รอบปิดแล้ว' : '';
  if (step.status === 'PROCTOR_OPEN') {
    if (S_OPEN.indexOf(st) >= 0) return '';
    if (st === STATUS.PUBLISHED && !pubMeta_(String(round['roundId']), 'PROCTORS')) return '';
    return 'รอบอยู่ในสถานะ ' + (STATUS_TH[st] || st) + ' (เผยแพร่กรรมการแล้ว ต้องปลดล็อกก่อน)';
  }
  return step.status.indexOf(st) >= 0 ? '' : 'รอบอยู่ในสถานะ ' + (STATUS_TH[st] || st) + ' (แก้ได้เมื่อเป็นร่างหรือกำลังแก้ไข)';
}

function webStepStates_(round) {
  return Object.keys(WEB_STEPS).map(k => ({
    key: k, no: WEB_STEPS[k].no, label: WEB_STEPS[k].label, block: webStepBlock_(WEB_STEPS[k], round),
  }));
}

/** สั่งขั้นตอนของรอบ · ถ้าจะเขียนทับและยังไม่ยืนยัน → คืน needConfirm */
function webRunStep_(roundId, key, confirmed) {
  requireRole_([ROLES.ADMIN, ROLES.MEASURE]);
  const step = WEB_STEPS[key];
  if (!step) throw webErr_('INPUT', 'ไม่รู้จักขั้นตอน ' + key);
  const round = pubRound_(roundId);
  const block = webStepBlock_(step, round);
  if (block) throw webErr_('INPUT', step.label + ': ' + block);
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  (step.sheets || []).forEach(n => {
    if (!ss.getSheetByName(n)) throw webErr_('INPUT', 'ไฟล์รอบนี้ยังไม่มีชีต ' + n + ' — ให้แอดมินสั่ง "อัปเดตโครงสร้างไฟล์รอบสอบ" ก่อน');
  });
  if (step.confirm && !confirmed) {
    const msg = step.confirm(ss);
    if (msg) return { needConfirm: true, message: msg + '\nดำเนินการต่อ?' };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'มีผู้ใช้อื่นกำลังสั่งงานของระบบอยู่ กรุณาลองใหม่ในอีกสักครู่');
  try {
    const r = step.run(roundId, ss) || {};
    return { done: true, step: key, label: step.no + ' ' + step.label, summary: String(r.summary || ''),
      problems: Number(r.problems) || 0, list: r.list || [], messages: (REQ_ && REQ_._msgs) || [] };
  } finally {
    lock.releaseLock();
  }
}

/* ======================= แอดมิน ======================= */

function webPublishPreview_(roundId, part) {
  const c = pubPrepare_(roundId, part);
  const last = pubMeta_(roundId, part);
  return {
    roundId: roundId, part: part, partTh: PUB_PART[part], version: c.version,
    summary: c.prep.summary || '', errors: c.prep.errors, warnings: c.prep.warnings,
    last: last ? { version: last['ฉบับที่'], at: webPlain_(last['เผยแพร่เมื่อ']), by: String(last['เผยแพร่โดย'] || '') } : null,
  };
}

/** งานดูแลระบบที่เดิมอยู่ในเมนูแอดมิน — ข้อความที่เดิมแสดงด้วย alert จะถูกส่งกลับมาแสดงบนเว็บ */
const WEB_ADMIN_TASKS = {
  importStaff: () => submitJob_(JOB.IMPORT_STAFF, ''),
  syncSharing: () => { syncSharing(); },
  setupSystem: () => { setupSystem(); },
  updateRoundFiles: () => { updateRoundFiles(); },
};

function webAdminTask_(task) {
  requireRole_([ROLES.ADMIN]);
  const fn = WEB_ADMIN_TASKS[task];
  if (!fn) throw webErr_('INPUT', 'ไม่รู้จักงาน ' + task);
  const out = fn();
  const msgs = ((REQ_ && REQ_._msgs) || []).slice();
  if (out) msgs.unshift(String(out));
  return { message: msgs.join('\n\n') || 'เสร็จแล้ว' };
}

/* ======================= วันไม่ว่างของกรรมการ (ชีต Unavailable ของรอบ) ======================= */
/** ชีต Unavailable ของรอบ (สร้างหัวคอลัมน์ให้ถ้ายังไม่มี) */
function webUnavSheet_(roundId) {
  const round = pubRound_(roundId);
  if (!round['fileId']) throw webErr_('INPUT', 'รอบ ' + roundId + ' ยังไม่มีไฟล์รอบสอบ');
  const ss = SpreadsheetApp.openById(String(round['fileId']));
  let sh = ss.getSheetByName('Unavailable');
  if (!sh) {
    sh = ss.insertSheet('Unavailable');
    sh.getRange(1, 1, 1, ROUND_TAIL_SHEETS.Unavailable.headers.length).setValues([ROUND_TAIL_SHEETS.Unavailable.headers]);
  }
  return { round: round, ss: ss, sh: sh };
}

/** รายการวันไม่ว่าง + วันสอบ + รายชื่อครู + หน้าที่ที่ชนกับวันไม่ว่าง */
function webUnavList_(roundId) {
  const U = webUnavSheet_(roundId);
  const days = {};
  const sch = U.ss.getSheetByName('Schedule');
  if (sch) readTable_(sch).forEach(r => { if (r['ประเภท'] === 'สอบ' && r['วันที่']) days[webPlain_(r['วันที่']).slice(0, 10)] = 1; });
  // หน้าที่ที่จัดแล้ว: id → {date: 'ห้อง 03' | 'สำรอง'}
  const duty = {};
  const pa = U.ss.getSheetByName('ProctorAssign');
  if (pa) readTable_(pa).forEach(r => {
    const d = webPlain_(r['วันที่']).slice(0, 10);
    if (!d) return;
    const what = String(r['หน้าที่']) === 'สำรอง' ? 'สำรอง' : 'ห้อง ' + String(r['ห้องสอบที่'] || '');
    [1, 2].forEach(n => { const id = String(r['teacherId ' + n] || '').trim(); if (id) (duty[id] = duty[id] || {})[d] = what; });
  });
  const teachers = readTable_(getMaster_().getSheetByName('ProctorPool'))
    .filter(r => r['teacherId'] && bool_(r['คุมสอบได้']))
    .map(r => ({ id: String(r['teacherId']).trim(), name: String(r['ชื่อ-สกุล'] || ''), group: String(r['กลุ่มสาระ'] || '') }))
    .sort((a, b) => a.name.localeCompare(b.name, 'th'));
  const rows = readTable_(U.sh).filter(r => String(r['teacherId'] || '').trim()).map(r => {
    const id = String(r['teacherId']).trim(), d = webPlain_(r['วันที่']).slice(0, 10);
    const hit = duty[id] ? (d ? (duty[id][d] ? [d + ' ' + duty[id][d]] : []) : Object.keys(duty[id]).sort().map(x => x + ' ' + duty[id][x])) : [];
    return { teacherId: id, name: String(r['ชื่อ-สกุล'] || ''), date: d, reason: String(r['เหตุผล'] || ''), conflict: hit };
  }).sort((a, b) => (a.date || '0').localeCompare(b.date || '0') || a.name.localeCompare(b.name, 'th'));
  return { roundId: roundId, roundName: String(U.round['ชื่อรอบ'] || ''), status: String(U.round['สถานะ'] || ''),
    proctorsPublished: !!pubMeta_(roundId, 'PROCTORS'), days: Object.keys(days).sort(), teachers: teachers, rows: rows };
}

/** เพิ่มวันไม่ว่าง: dates ว่าง = ไม่ว่างทุกวันของรอบ */
function webUnavAdd_(p) {
  const roundId = String(p.roundId || ''), ids = [].concat(p.teacherIds || p.teacherId || []).map(String).filter(Boolean);
  const dates = [].concat(p.dates || []).map(String).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
  const reason = String(p.reason || '').trim();
  if (!ids.length) throw webErr_('INPUT', 'กรุณาเลือกครู');
  if (!reason) throw webErr_('INPUT', 'กรุณาระบุเหตุผล');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const U = webUnavSheet_(roundId);
    const names = {};
    readTable_(getMaster_().getSheetByName('ProctorPool')).forEach(r => { names[String(r['teacherId']).trim()] = String(r['ชื่อ-สกุล'] || ''); });
    const have = {};
    readTable_(U.sh).forEach(r => { have[String(r['teacherId']).trim() + '|' + webPlain_(r['วันที่']).slice(0, 10)] = 1; });
    const H = U.sh.getRange(1, 1, 1, U.sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const out = [];
    ids.forEach(id => {
      if (!names[id]) throw webErr_('NOTFOUND', 'ไม่พบ ' + id + ' ใน ProctorPool');
      (dates.length ? dates : ['']).forEach(d => {
        if (have[id + '|' + d] || have[id + '|']) return;   // ซ้ำ หรือไม่ว่างทั้งรอบอยู่แล้ว
        have[id + '|' + d] = 1;
        out.push(H.map(h => ({ teacherId: id, 'ชื่อ-สกุล': names[id], 'วันที่': d, sessionId: d ? 'DAY' : '', 'เหตุผล': reason })[h] || ''));
      });
    });
    if (out.length) {
      const r0 = U.sh.getLastRow() + 1;
      U.sh.getRange(r0, 1, out.length, H.length).setNumberFormat('@').setValues(out);
    }
    logAction_(roundId, 'UNAV_ADD', ids.join(',') + ' · ' + (dates.length ? dates.join(',') : 'ทุกวัน') + ' · ' + reason + ' (' + out.length + ' แถว)');
    return { added: out.length };
  } finally { lock.releaseLock(); }
}

/** ลบวันไม่ว่าง: items = [{teacherId, date}] (date ว่าง = แถวไม่ว่างทั้งรอบ) */
function webUnavDelete_(p) {
  const roundId = String(p.roundId || ''), items = [].concat(p.items || []);
  if (!items.length) throw webErr_('INPUT', 'ไม่ได้เลือกรายการ');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw webErr_('LOCKED', 'ระบบกำลังบันทึก กรุณาลองใหม่');
  try {
    const U = webUnavSheet_(roundId);
    const del = {};
    items.forEach(x => { del[String(x.teacherId).trim() + '|' + String(x.date || '')] = 1; });
    const rows = readTable_(U.sh).filter(r => del[String(r['teacherId']).trim() + '|' + webPlain_(r['วันที่']).slice(0, 10)]).map(r => r._row);
    rows.sort((a, b) => b - a).forEach(n => U.sh.deleteRow(n));
    logAction_(roundId, 'UNAV_DELETE', items.map(x => x.teacherId + '@' + (x.date || 'ทุกวัน')).join(', '));
    return { deleted: rows.length };
  } finally { lock.releaseLock(); }
}
