/**
 * ============================================================
 *  Schema.js — โครงสร้างชีตทุกไฟล์ของระบบ (แหล่งความจริงเดียว)
 * ============================================================
 *  แต่ละชีตกำหนด:
 *    headers  : หัวคอลัมน์ (สคริปต์อ้างคอลัมน์ด้วยชื่อหัว ไม่ใช่ตำแหน่ง)
 *    text     : คอลัมน์ที่ต้องเก็บเป็นข้อความ (กันรหัสขึ้นต้นด้วย 0 หาย)
 *    lists    : dropdown { ชื่อคอลัมน์: [ค่า...] }
 *    formulas : สูตรในแถว 2 { ชื่อคอลัมน์: '=...' }
 *    seed     : แถวข้อมูลเริ่มต้น (ใส่เฉพาะตอนชีตยังว่าง)
 *    protect  : 'ADMIN' = แก้ได้เฉพาะแอดมิน · 'WARN' = เตือนก่อนแก้
 *    widths   : ความกว้างคอลัมน์ { ชื่อคอลัมน์: px }
 * ============================================================
 */

const YN = ['Y', 'N'];

/**
 * ขอบเขตผู้สอบของแต่ละวิชาในชีต Schedule
 *   ทั้งระดับ        : นักเรียนทุกคนในระดับชั้น
 *   ระบุห้อง         : ทุกคนในห้องเรียนที่ระบุในคอลัมน์ ห้องเรียน
 *   กลุ่มเลือก       : เฉพาะรายชื่อในชีต ElectiveGroups ของรหัสวิชานั้น
 *   ห้อง+กลุ่มเลือก  : ทุกคนในห้องที่ระบุ + รายชื่อกลุ่มเลือก
 */
const TAKER_SCOPES = ['ทั้งระดับ', 'ระบุห้อง', 'กลุ่มเลือก', 'ห้อง+กลุ่มเลือก'];

const SHEET_MASTER = {
  Config: {
    headers: ['key', 'ค่า', 'คำอธิบาย'],
    text: ['ค่า'],
    protect: 'ADMIN',
    addMissingKeys: true,
    widths: { key: 190, 'ค่า': 380, 'คำอธิบาย': 320 },
    seed: () => [
      ['ROOT_FOLDER_ID', DEFAULT_IDS.ROOT_FOLDER_ID, 'โฟลเดอร์หลัก KJST Exam'],
      ['ROUNDS_FOLDER_ID', DEFAULT_IDS.ROUNDS_FOLDER_ID, 'โฟลเดอร์เก็บไฟล์รอบสอบ'],
      ['REPORTS_FOLDER_ID', DEFAULT_IDS.REPORTS_FOLDER_ID, 'โฟลเดอร์เก็บรายงาน PDF'],
      ['TEMPLATE_INT_ID', DEFAULT_IDS.TEMPLATE_INT_ID, 'แม่แบบรอบสอบภายใน'],
      ['TEMPLATE_EXT_ID', DEFAULT_IDS.TEMPLATE_EXT_ID, 'แม่แบบรอบสอบภายนอก'],
      ['PUBLISHED_ID', DEFAULT_IDS.PUBLISHED_ID, 'ไฟล์เผยแพร่ให้ระบบอื่นอ่าน'],
      ['PUBLIC_SCHEDULE_ID', DEFAULT_IDS.PUBLIC_SCHEDULE_ID, 'ไฟล์ตารางสอบที่แชร์ทั้งโดเมน'],
      ['STUDENT_DB_ID', '18i5uknX6Ss1PLi5JqMRwdooi9Tewi9EbFJaHlMTEv3g', 'ฐานข้อมูลนักเรียนกลาง ปีการศึกษา 2569 (อ่านผ่านสคริปต์ในนามเจ้าของไฟล์เท่านั้น)'],
      ['STUDENT_DB_SHEET', 'นักเรียนปัจจุบัน', 'ชีตมุมมองนักเรียนที่กำลังศึกษา (ไม่มีเลขประจำตัวประชาชน)'],
      ['STAFF_DB_ID', '1dfdj6Mnd_Z7QA6Cf7gS1uK5rBSFO__MWMX4ikwjDhXU', 'ข้อมูลบุคลากรในโรงเรียน'],
      ['STAFF_DB_SHEET', 'Staff_Master', 'ชีตรายชื่อครูและบุคลากร'],
      ['STAFF_EXCLUDE_TYPES', 'ลูกจ้างชาวต่างชาติ', 'staff_type ที่ไม่นำเข้าเป็นกรรมการคุมสอบ (คั่นด้วยจุลภาค)'],
      ['ESCORE_USERS_ID', DEFAULT_IDS.ESCORE_USERS_ID, 'ไฟล์ KJST e-Score System — บัญชีครูสำหรับเข้าเว็บแอป (อ่านอย่างเดียว)'],
      ['ESCORE_USERS_SHEET', DEFAULT_IDS.ESCORE_USERS_SHEET, 'ชีตบัญชีผู้ใช้ใน e-Score'],
      ['GOOGLE_CLIENT_ID', DEFAULT_IDS.GOOGLE_CLIENT_ID, 'OAuth Client ID ของ Google Sign-In (ใช้ร่วมกับ E-Attendance / KJST Shield)'],
      ['SCHOOL_DOMAIN', DEFAULT_IDS.SCHOOL_DOMAIN, 'โดเมนบัญชี Google ที่เข้าเว็บแอปได้'],
      ['WEB_APP_URL', DEFAULT_IDS.WEB_APP_URL, 'หน้าเว็บแอปบน GitHub Pages (ใช้ในเมนู "เปิดเว็บแอป")'],
      ['TEST_ROUNDS', DEFAULT_IDS.TEST_ROUNDS, 'roundId ของรอบทดสอบ (คั่นด้วยจุลภาค) — เว็บแสดงแถบเตือนและลายน้ำ "ข้อมูลทดสอบระบบ" · ลบออกเมื่อเผยแพร่จริง'],
      ['MEASURE_HEAD_EMAIL', DEFAULT_IDS.MEASURE_HEAD_EMAIL, 'อีเมลหัวหน้างานวัดผล — ผู้เห็นชอบคำขอคุมสอบแทน (แอดมินเห็นชอบแทนได้)'],
      ['REQ_MIN_DAYS', DEFAULT_IDS.REQ_MIN_DAYS, 'ครูต้องขอคุมสอบแทนล่วงหน้าอย่างน้อยกี่วัน (งานวัดผลสร้างคำขอได้ทุกเวลา)'],
      ['SIGN_MEASURE_HEAD', DEFAULT_IDS.SIGN_MEASURE_HEAD, 'ผู้ลงนามในใบคำขอ: ชื่อ|ตำแหน่ง'],
      ['SIGN_ACAD_DEPUTY', DEFAULT_IDS.SIGN_ACAD_DEPUTY, 'ผู้ลงนามในใบคำขอ: ชื่อ|ตำแหน่ง'],
      ['SIGN_DIRECTOR', DEFAULT_IDS.SIGN_DIRECTOR, 'ผู้ลงนามในใบคำขอ: ชื่อ|ตำแหน่ง'],
    ],
  },
  Users: {
    headers: ['email', 'ชื่อ-สกุล', 'role', 'รอบที่เข้าถึง', 'ใช้งาน', 'หมายเหตุ'],
    lists: { role: [ROLES.ADMIN, ROLES.MEASURE, ROLES.ROUND_STAFF], 'ใช้งาน': YN },
    protect: 'ADMIN',
    widths: { email: 230, 'ชื่อ-สกุล': 220, 'รอบที่เข้าถึง': 220, 'หมายเหตุ': 260 },
    seed: () => [['panth427@kjst.ac.th', 'นายธนพันธ์ เพ็งสวัสดิ์', ROLES.ADMIN, '', 'Y', 'หัวหน้ากลุ่มบริหารงานวิชาการ']],
  },
  Rules: {
    headers: ['key', 'ค่า', 'คำอธิบาย'],
    text: ['ค่า'],
    protect: 'ADMIN',
    addMissingKeys: true,
    widths: { key: 210, 'ค่า': 150, 'คำอธิบาย': 420 },
    seed: () => [
      ['PROCTOR_MODE', 'DAY', 'DAY = ประจำห้องทั้งวัน · SESSION = ตามช่วงเวลา'],
      ['PROCTORS_PER_ROOM', '2', 'จำนวนกรรมการคุมสอบต่อห้อง'],
      ['MAX_SESSIONS_PER_DAY', '2', 'เพดานช่วงต่อวัน (ใช้เฉพาะโหมด SESSION)'],
      ['LEVELS_PER_ROOM_MIN', '2', 'จำนวนระดับชั้นน้อยสุดต่อห้องสอบ'],
      ['LEVELS_PER_ROOM_MAX', '3', 'จำนวนระดับชั้นมากสุดต่อห้องสอบ'],
      ['SEAT_ORDER', 'CLASS_NUMBER', 'ภายใน: เรียงตามห้องเรียน แล้วเลขที่'],
      ['SEAT_PATH', 'TB', 'ลำดับเลขที่นั่งในห้องสอบ: TB = หน้า→หลังทุกแถว เริ่มแถวซ้ายสุด (สอบภายใน) · U = แบบตัว U (แถวคู่ หลัง→หน้า)'],
      ['PROCTOR_RESERVES_PER_DAY', '', 'จำนวนกรรมการสำรองต่อวัน (โหมด DAY) · เว้นว่าง = ไม่จัดสำรอง (ใช้ระบบขอคุมสอบแทนแทน)'],
      ['PROCTOR_RESERVE_LOAD', '0.5', 'ภาระของกรรมการสำรอง 1 วัน เทียบกับคุมห้อง 1 วัน = 1'],
      ['SEAT_MIN_GROUP', '2', 'ห้องเรียน/กลุ่มที่ถูกแบ่งข้ามห้องสอบ ต้องมีอย่างน้อยกี่คนในแต่ละห้อง'],
      ['SEAT_MIN_LAST_ROOM', '14', 'ถ้าห้องสอบสุดท้ายมีผู้สอบน้อยกว่านี้ ให้ยกแถวจากห้องก่อนหน้ามาเฉลี่ย'],
      ['EXAM_ROOM_DEFAULT_FLOORS', '1,2', 'ชั้นที่ติ๊ก "ใช้" ให้อัตโนมัติเมื่อดึงห้องจากคลังเข้ารอบ (ชั้นอื่นดึงมาแต่ไม่ติ๊ก)'],
      ['EXT_SEATS_PER_ROOM', '30', 'สอบภายนอก: จำนวนที่นั่งต่อห้องสอบ (เท่ากันทุกห้อง)'],
      ['EXT_SEQ_START', '1', 'ลำดับแรกของเลขประจำตัวผู้สอบภายนอก'],
      ['EXT_SEQ_DIGITS', '3', 'จำนวนหลักของลำดับ (รหัสการสอบ 2 หลัก + ลำดับ 3 หลัก)'],
    ],
  },
  Rooms: {
    // คลังห้องเรียนทั้งหมดที่ใช้เป็นห้องสอบได้ (ทุกรอบเลือกจากที่นี่ไปไว้ในชีต ExamRooms ของรอบ)
    // ความจุ = จำนวนโต๊ะในห้อง (ปกติเท่าจำนวนนักเรียนห้องนั้น เกิน 35 ได้)
    // ลำดับ = ลำดับเริ่มต้นเมื่อดึงไปเป็นห้องสอบของรอบ (แต่ละรอบจัดลำดับใหม่ได้)
    // จำนวนแถว/ที่นั่งต่อแถว: กรอกเมื่อต้องการจัดผังตามตำแหน่งจริง
    headers: ['roomId', 'ลำดับ', 'ชื่อห้อง', 'โซน', 'ชั้น', 'ความจุ', 'จำนวนแถว', 'ที่นั่งต่อแถว', 'ใช้งาน', 'หมายเหตุ'],
    text: ['roomId', 'ลำดับ', 'ชื่อห้อง', 'โซน', 'ชั้น'],
    lists: { 'ใช้งาน': YN },
    widths: { 'โซน': 130, 'หมายเหตุ': 240 },
  },
  ProctorPool: {
    // น้ำหนักภาระ (%): 100 = ปกติ · เช่น หัวหน้ากลุ่มสาระ 50 = คุมสอบครึ่งหนึ่งของคนอื่น (ว่าง = 100)
    headers: ['teacherId', 'ชื่อ-สกุล', 'กลุ่มสาระ', 'email', 'ประเภท', 'คุมสอบได้', 'เหตุยกเว้น', 'น้ำหนักภาระ (%)'],
    text: ['teacherId'],
    lists: { 'คุมสอบได้': YN },
    widths: { 'ชื่อ-สกุล': 220, 'กลุ่มสาระ': 200, email: 230, 'ประเภท': 150, 'เหตุยกเว้น': 260, 'น้ำหนักภาระ (%)': 130 },
  },
  ProctorStats: {
    // สถิติภาระกรรมการกำกับห้องสอบรายรอบ — บันทึกตอนเผยแพร่กรรมการ · ใช้คิดภาระสะสมข้ามรอบ
    headers: ['roundId', 'ชื่อรอบ', 'teacherId', 'ชื่อ-สกุล', 'คุมห้อง (วัน)', 'สำรอง (วัน)', 'ภาระ', 'บันทึกเมื่อ'],
    text: ['roundId', 'teacherId'],
    protect: 'WARN',
    widths: { 'ชื่อรอบ': 220, 'ชื่อ-สกุล': 220, 'บันทึกเมื่อ': 150 },
  },
  Rounds: {
    headers: ['roundId', 'ชื่อรอบ', 'ประเภท', 'ปีการศึกษา', 'ภาคเรียน', 'รหัสการสอบ', 'fileId', 'folderId',
      'สถานะ', 'ฉบับที่', 'สร้างเมื่อ', 'สร้างโดย', 'เผยแพร่เมื่อ', 'เผยแพร่โดย'],
    text: ['roundId', 'ปีการศึกษา', 'ภาคเรียน', 'รหัสการสอบ', 'fileId', 'folderId'],
    protect: 'WARN',
    widths: { roundId: 160, 'ชื่อรอบ': 240 },
  },
  Jobs: {
    headers: ['jobId', 'roundId', 'งาน', 'สถานะ', 'ขอโดย', 'ขอเมื่อ', 'เสร็จเมื่อ', 'ผลลัพธ์'],
    text: ['jobId', 'roundId'],
    protect: 'WARN',
    widths: { 'งาน': 160, 'ขอโดย': 210, 'ขอเมื่อ': 150, 'เสร็จเมื่อ': 150, 'ผลลัพธ์': 360 },
  },
  RoomChecks: {
    // ผลตรวจห้องสอบ — หนึ่งแถวต่อ รอบ × ห้องสอบ ตรวจครั้งเดียวก่อนวันสอบ · date = วันที่ตรวจ (WebRooms.js)
    headers: ['roundId', 'date', 'roomNo', 'roomName', 'zone', 'desks', 'desks_note', 'proctor', 'proctor_note', 'clean', 'clean_note',
      'note', 'recorded_by', 'recorded_email', 'recorded_at'],
    text: ['roundId', 'date', 'roomNo'],
    protect: 'WARN',
    widths: { desks_note: 200, proctor_note: 200, clean_note: 200, note: 240 },
  },
  Absences: {
    // บันทึกขาดสอบ — หนึ่งแถวต่อนักเรียนต่อวิชา (WebAbsences.js) · ห้ามส่งออกไฟล์ Published
    headers: ['roundId', 'date', 'examId', 'code', 'subject', 'start', 'end', 'studentId', 'name', 'level', 'cls', 'no',
      'roomNo', 'roomName', 'seat', 'reason', 'note', 'recorded_by', 'recorded_email', 'recorded_at'],
    text: ['roundId', 'date', 'examId', 'code', 'start', 'end', 'studentId', 'cls', 'roomNo', 'seat'],
    protect: 'WARN',
    widths: { name: 200, subject: 200, note: 240 },
  },
  ProctorRequests: {
    // คำขอคุมสอบแทน / สลับคุมสอบ — หนึ่งแถวต่อคำขอ (ProctorRequests.js) · reason ห้ามส่งออกไฟล์ Published
    headers: ['id', 'roundId', 'roundName', 'type', 'type_label', 'teacherId', 'teacher', 'dept', 'arranged_by', 'arranged_by_email',
      'reason', 'status', 'status_label', 'items_total', 'ack_progress', 'created_at', 'updated_at', 'approved_by', 'approved_at',
      'return_note', 'pub_version', 'history'],
    text: ['id', 'roundId', 'teacherId', 'ack_progress'],
    protect: 'WARN',
    widths: { teacher: 200, reason: 300, history: 300 },
  },
  ProctorRequestItems: {
    // หนึ่งแถวต่อวันที่ขอ · method: sub = คุมแทน / swap = สลับวัน · ack: pending / ack / declined
    headers: ['request_id', 'item_id', 'method', 'date', 'role', 'roomNo', 'roomName', 'n', 'from_id', 'to_id', 'to_name',
      'swap_date', 'swap_role', 'swap_roomNo', 'swap_roomName', 'swap_n', 'load_to', 'ack', 'ack_at', 'decline_note', 'declined_at', 'declined_by'],
    text: ['request_id', 'item_id', 'date', 'roomNo', 'from_id', 'to_id', 'swap_date', 'swap_roomNo'],
    protect: 'WARN',
    widths: { to_name: 200, decline_note: 260 },
  },
  Deadlines: {
    // กำหนดส่งข้อสอบ / บรรจุซอง — แสดงที่หน้าแรกเว็บ (หลังเข้าสู่ระบบ) และหน้าเข้าสู่ระบบ (WebDeadlines.js)
    // วันสอบ: วันที่สอบของกลุ่มนี้ คั่นด้วย , เช่น 2026-12-24, 2026-12-25 · ส่งข้อสอบ/บรรจุซอง: วันที่ (yyyy-mm-dd หรือวันที่ในชีต)
    headers: ['roundId', 'วันสอบ', 'ส่งข้อสอบ', 'บรรจุซอง', 'หมายเหตุ'],
    text: ['roundId', 'วันสอบ'],
    seed: () => [
      ['2569-T2-MID', '2026-12-24, 2026-12-25', '2026-12-15', '2026-12-18', ''],
      ['2569-T2-MID', '2026-12-28', '2026-12-18', '2026-12-21', ''],
      ['2569-T2-MID', '2026-12-29', '2026-12-21', '2026-12-22', ''],
      ['2569-T2-MID', '2026-12-30', '2026-12-22', '2026-12-23', ''],
    ],
    widths: { roundId: 140, 'วันสอบ': 220, 'ส่งข้อสอบ': 120, 'บรรจุซอง': 120, 'หมายเหตุ': 300 },
  },
  AuditLog: {
    headers: ['เวลา', 'email', 'roundId', 'ชีต', 'เซลล์', 'ค่าเดิม', 'ค่าใหม่', 'การกระทำ'],
    protect: 'WARN',
    widths: { 'เวลา': 150, email: 210 },
  },
};

/** ชีตที่ใช้ทั้งรอบภายในและภายนอก (ส่วนต้น) */
function roundHeadSheets_(type) {
  const settings = [
    ['MASTER_ID', DEFAULT_IDS.MASTER_ID, 'ไฟล์ Master ของระบบ'],
    ['ROUND_ID', '', 'รหัสรอบ (สคริปต์เติม)'],
    ['ROUND_NAME', '', 'ชื่อรอบ'],
    ['ROUND_TYPE', type, 'INT = ภายใน · EXT = ภายนอก'],
    ['STATUS', STATUS.DRAFT, 'DRAFT · READY · PUBLISHED · EDITING · CLOSED'],
    ['VERSION', '0', 'ฉบับที่เผยแพร่'],
    ['PROCTOR_MODE', '', 'ว่าง = ใช้ค่าจาก Rules ในไฟล์ Master · DAY · SESSION'],
    ['PROCTORS_PER_ROOM', '', 'ว่าง = ใช้ค่าจาก Rules'],
    ['MAX_SESSIONS_PER_DAY', '', 'ว่าง = ใช้ค่าจาก Rules'],
    ['LEVELS', '', 'ระดับ/กลุ่มที่สอบ คั่นด้วยจุลภาค เช่น ม.4,ม.5,ม.6'],
  ];
  if (type === 'EXT') {
    settings.push(['EXAM_CODE', '', 'รหัสการสอบ 2 หลัก (แอดมินกำหนด)']);
    settings.push(['SEATS_PER_ROOM', '', 'ที่นั่งต่อห้องสอบของรอบนี้ (ว่าง = ใช้ EXT_SEATS_PER_ROOM ใน Rules)']);
    settings.push(['FORM_RESPONSE_ID', '', 'ไฟล์คำตอบ Google Form รับสมัคร']);
    settings.push(['FORM_RESPONSE_SHEET', '', 'ชื่อชีตคำตอบในไฟล์นั้น']);
  }
  return {
    Dashboard: { headers: ['รายการ', 'ค่า'], widths: { 'รายการ': 260, 'ค่า': 320 } },
    Settings: {
      headers: ['key', 'ค่า', 'คำอธิบาย'], text: ['ค่า'], protect: 'WARN',
      widths: { key: 200, 'ค่า': 330, 'คำอธิบาย': 380 }, seed: () => settings,
    },
    Sessions: {
      headers: ['วันที่', 'sessionId', 'ช่วง', 'เริ่ม', 'สิ้นสุด'],
      text: ['sessionId', 'เริ่ม', 'สิ้นสุด'],
      lists: { 'ช่วง': ['ทั้งวัน', 'เช้า', 'บ่าย'] },
    },
    Schedule: {
      headers: ['examId', 'ประเภท', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'นาที', 'ระดับชั้น', 'รหัสวิชา', 'ชื่อวิชา',
        'ผู้สอบ', 'ห้องเรียน', 'กลุ่มเลือกจากห้อง', 'จำนวนผู้สอบ', 'หมายเหตุ'],
      text: ['examId', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'รหัสวิชา', 'ห้องเรียน', 'กลุ่มเลือกจากห้อง'],
      lists: { 'ประเภท': ['สอบ', 'พัก'], 'ผู้สอบ': TAKER_SCOPES },
      formulas: { 'จำนวนผู้สอบ': '=ARRAYFORMULA(IF(B2:B="สอบ",COUNTIF(ExamTakers!A2:A,A2:A),))' },
      widths: { 'ชื่อวิชา': 240, 'ผู้สอบ': 120, 'ห้องเรียน': 200, 'กลุ่มเลือกจากห้อง': 200, 'หมายเหตุ': 260 },
    },
  };
}

/** ชีตส่วนท้ายที่ใช้ร่วมกัน */
const ROUND_TAIL_SHEETS = {
  ExamTakers: {
    headers: ['examId', 'รหัสวิชา', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'รหัสผู้สอบ', 'ชื่อ-สกุล', 'ระดับ/กลุ่ม', 'ห้องเรียน', 'เลขที่', 'ที่มา'],
    text: ['examId', 'รหัสวิชา', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'รหัสผู้สอบ', 'ห้องเรียน'],
    protect: 'WARN',
    widths: { 'ชื่อ-สกุล': 220 },
  },
  Checks: {
    headers: ['เวลา', 'ขั้น', 'ระดับ', 'รายการ', 'รายละเอียด'],
    widths: { 'เวลา': 150, 'รายการ': 220, 'รายละเอียด': 520 },
  },
  ExamRooms: {
    // ห้องสอบของรอบนี้ — ดึงจากคลังห้อง (Master!Rooms) ด้วยเมนู ④ แล้วงานวัดผลแก้เองได้
    // ใช้ = Y คือใช้เป็นห้องสอบ · ห้องสอบที่ = ลำดับห้องสอบ (เรียงใหม่ได้ตามต้องการ)
    // ความจุ: สอบภายในใช้ค่านี้ · สอบภายนอกใช้ SEATS_PER_ROOM ของรอบแทน
    headers: ['ห้องสอบที่', 'roomId', 'ชื่อห้อง', 'โซน', 'ชั้น', 'ความจุ', 'จำนวนแถว', 'ที่นั่งต่อแถว', 'ใช้', 'หมายเหตุ'],
    text: ['ห้องสอบที่', 'roomId', 'ชื่อห้อง', 'โซน', 'ชั้น'],
    lists: { 'ใช้': YN },
    widths: { 'โซน': 130, 'หมายเหตุ': 240 },
  },
  SeatLayouts: {
    // ผังที่นั่งของรอบ: BASE = ผังทั้งระดับ (ใช้ทุกวิชาที่ทั้งระดับสอบ) · SLOT = ผังเฉพาะช่วงเวลา (เช่น ช่วงกลุ่มเลือก)
    headers: ['ผัง', 'ประเภท', 'หน่วยจัด', 'ใช้กับ', 'examId', 'ผู้สอบ', 'ห้องที่ใช้', 'หมายเหตุ'],
    text: ['ผัง', 'examId'],
    protect: 'WARN',
    widths: { 'ผัง': 200, 'หน่วยจัด': 240, 'ใช้กับ': 300, examId: 260, 'หมายเหตุ': 300 },
  },
  RoomPlan: {
    headers: ['ผัง', 'ห้องสอบที่', 'roomId', 'ชื่อห้อง', 'หน่วย A', 'หน่วย B', 'หน่วย C', 'จำนวน A', 'จำนวน B', 'จำนวน C',
      'รวม', 'ความจุ', 'เหลือ', 'แถวที่ใช้', 'รายละเอียด'],
    text: ['ผัง', 'ห้องสอบที่', 'roomId', 'ชื่อห้อง'],
    protect: 'WARN',
    widths: { 'ผัง': 200, 'แถวที่ใช้': 140, 'รายละเอียด': 520 },
  },
  Seats: {
    headers: ['ผัง', 'รหัสผู้สอบ', 'ชื่อ-สกุล', 'ระดับชั้น', 'ห้องเรียน', 'เลขที่', 'หน่วยจัด', 'กลุ่ม',
      'ห้องสอบที่', 'ชื่อห้อง', 'แถว', 'ลำดับในแถว', 'ลำดับที่นั่ง', 'เลขที่นั่ง'],
    text: ['ผัง', 'รหัสผู้สอบ', 'ห้องเรียน', 'หน่วยจัด', 'กลุ่ม', 'ห้องสอบที่', 'ชื่อห้อง', 'ลำดับที่นั่ง', 'เลขที่นั่ง'],
    protect: 'WARN',
    widths: { 'ผัง': 200, 'ชื่อ-สกุล': 220, 'เลขที่นั่ง': 130 },
  },
  Unavailable: {
    headers: ['teacherId', 'ชื่อ-สกุล', 'วันที่', 'sessionId', 'เหตุผล'],
    text: ['teacherId', 'วันที่', 'sessionId'],   // วันที่ yyyy-MM-dd · เว้นว่าง = ไม่ว่างทั้งรอบ
    widths: { 'ชื่อ-สกุล': 220, 'เหตุผล': 260 },
  },
  ProctorAssign: {
    // หนึ่งแถวต่อห้องต่อวัน (หน้าที่ = คุมห้อง) + แถวกรรมการสำรองของวัน (หน้าที่ = สำรอง)
    headers: ['วันที่', 'sessionId', 'ห้องสอบที่', 'ชื่อห้อง', 'หน้าที่', 'teacherId 1', 'กรรมการ 1', 'teacherId 2', 'กรรมการ 2', 'ที่มา', 'ปัญหา'],
    text: ['วันที่', 'sessionId', 'ห้องสอบที่', 'ชื่อห้อง', 'teacherId 1', 'teacherId 2'],
    lists: { 'หน้าที่': ['คุมห้อง', 'สำรอง'], 'ที่มา': ['AUTO', 'MANUAL', 'REQUEST'] },
    widths: { 'กรรมการ 1': 210, 'กรรมการ 2': 210, 'ปัญหา': 260 },
  },
  ProctorSummary: {
    headers: ['teacherId', 'ชื่อ-สกุล', 'กลุ่มสาระ', 'ประเภท', 'น้ำหนัก (%)', 'ภาระสะสมก่อนรอบ', 'คุมห้อง (วัน)', 'สำรอง (วัน)',
      'ภาระรอบนี้', 'ภาระรวม', 'ภาระรวม/น้ำหนัก', 'รายละเอียด'],
    text: ['teacherId'],
    protect: 'WARN',
    widths: { 'ชื่อ-สกุล': 220, 'กลุ่มสาระ': 200, 'ประเภท': 150, 'รายละเอียด': 420 },
  },
};

function sheetsTemplateInt_() {
  return Object.assign({}, roundHeadSheets_('INT'), {
    Examinees: {
      headers: ['รหัสนักเรียน', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'ระดับชั้น', 'ห้องเรียน', 'เลขที่', 'สอบ', 'หมายเหตุ'],
      text: ['รหัสนักเรียน', 'ห้องเรียน'],
      lists: { 'สอบ': YN },
    },
    ElectiveGroups: {
      headers: ['รหัสวิชา', 'รหัสนักเรียน', 'ชื่อ-สกุล', 'ห้องเรียน', 'หมายเหตุ'],
      text: ['รหัสวิชา', 'รหัสนักเรียน', 'ห้องเรียน'],
      widths: { 'ชื่อ-สกุล': 220, 'หมายเหตุ': 240 },
    },
  }, ROUND_TAIL_SHEETS);
}

function sheetsTemplateExt_() {
  const mapCols = ['เลขที่ใบสมัคร', 'วันเวลาสมัคร', 'คำนำหน้า', 'ชื่อ', 'นามสกุล', 'ระดับ/กลุ่ม', 'แผนการเรียน',
    'ประเภท', 'โรงเรียนเดิม', 'วันเกิด', 'เลขบัตรประชาชน'];
  return Object.assign({}, roundHeadSheets_('EXT'), {
    Candidates: {
      headers: ['เลขประจำตัวผู้สอบ'].concat(mapCols).concat(['สอบ', 'หมายเหตุ']),
      text: ['เลขประจำตัวผู้สอบ', 'เลขที่ใบสมัคร', 'เลขบัตรประชาชน'],
      lists: { 'สอบ': YN },
      protect: 'WARN',
    },
    ImportMap: {
      headers: ['คอลัมน์ในระบบ', 'หัวคอลัมน์ในฟอร์ม'],
      widths: { 'คอลัมน์ในระบบ': 200, 'หัวคอลัมน์ในฟอร์ม': 360 },
      seed: () => mapCols.map(c => [c, '']),
    },
  }, ROUND_TAIL_SHEETS);
}

const SHEET_PUBLISHED = {
  // ไฟล์ส่วนตัว — ระบบอื่น (เช่น KJST One, ระบบครู) อ่านผ่านสคริปต์ที่รันด้วยบัญชีเจ้าของเท่านั้น
  Pub_Meta: {
    headers: ['roundId', 'ชื่อรอบ', 'ประเภท', 'ส่วน', 'ฉบับที่', 'เผยแพร่เมื่อ', 'เผยแพร่โดย', 'จำนวนรายการ', 'หมายเหตุ'],
    text: ['roundId', 'ส่วน'],
    widths: { 'ชื่อรอบ': 220, 'เผยแพร่โดย': 200, 'หมายเหตุ': 320 },
  },
  Pub_Seats: {
    // หนึ่งแถวต่อนักเรียนต่อวิชา (นักเรียนคนเดียวอาจมีหลายเลขที่นั่ง: ผังทั้งระดับ / ผังเฉพาะช่วง)
    headers: ['roundId', 'ฉบับที่', 'รหัสนักเรียน', 'ระดับชั้น', 'ห้องเรียน', 'เลขที่', 'examId', 'รหัสวิชา', 'ชื่อวิชา',
      'วันที่', 'เริ่ม', 'สิ้นสุด', 'ห้องสอบที่', 'ชื่อห้องสอบ', 'โซน', 'แถว', 'ลำดับในแถว', 'เลขที่นั่ง', 'ผัง'],
    text: ['roundId', 'รหัสนักเรียน', 'ห้องเรียน', 'examId', 'รหัสวิชา', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'ห้องสอบที่', 'ชื่อห้องสอบ', 'เลขที่นั่ง'],
    widths: { 'ชื่อวิชา': 220, 'ผัง': 180 },
  },
  Pub_Changes: {
    // รายการที่เปลี่ยนเมื่อเผยแพร่ฉบับใหม่ — KJST One ใช้แสดงแบนเนอร์แจ้งนักเรียนที่ได้รับผลกระทบ
    headers: ['roundId', 'ฉบับที่', 'เผยแพร่เมื่อ', 'รหัสนักเรียน', 'ห้องเรียน', 'examId', 'รหัสวิชา', 'วันที่', 'เริ่ม', 'ประเภท', 'เดิม', 'ใหม่'],
    text: ['roundId', 'รหัสนักเรียน', 'ห้องเรียน', 'examId', 'รหัสวิชา', 'วันที่', 'เริ่ม'],
    widths: { 'เดิม': 320, 'ใหม่': 320 },
  },
  Pub_Proctors: {
    // หนึ่งแถวต่อกรรมการต่อวัน (หน้าที่ = คุมห้อง / สำรอง)
    headers: ['roundId', 'ฉบับที่', 'teacherId', 'ชื่อ-สกุล', 'email', 'วันที่', 'หน้าที่', 'ห้องสอบที่', 'ชื่อห้อง', 'โซน',
      'กรรมการคนที่', 'เริ่ม', 'สิ้นสุด'],
    text: ['roundId', 'teacherId', 'วันที่', 'ห้องสอบที่', 'ชื่อห้อง', 'เริ่ม', 'สิ้นสุด'],
    widths: { 'ชื่อ-สกุล': 220, email: 220 },
  },
};

const SHEET_PUBLIC = {
  // ไม่มีข้อมูลรายบุคคล
  Pub_Schedule: {
    headers: ['roundId', 'ชื่อรอบ', 'ฉบับที่', 'examId', 'ประเภท', 'วันที่', 'ระดับชั้น', 'เริ่ม', 'สิ้นสุด', 'นาที',
      'รหัสวิชา', 'ชื่อวิชา', 'ผู้สอบ', 'ห้องเรียน', 'หมายเหตุ'],
    text: ['roundId', 'examId', 'วันที่', 'เริ่ม', 'สิ้นสุด', 'รหัสวิชา', 'ห้องเรียน'],
    widths: { 'ชื่อรอบ': 200, 'ชื่อวิชา': 240, 'หมายเหตุ': 240 },
  },
};

/** รายการไฟล์ทั้งหมดที่ setupSystem() จะสร้างโครงสร้างให้ */
function systemFiles_() {
  return [
    { key: 'MASTER_ID', label: 'KJST-Exam-Master', sheets: SHEET_MASTER },
    { key: 'TEMPLATE_INT_ID', label: 'แม่แบบรอบสอบภายใน', sheets: sheetsTemplateInt_() },
    { key: 'TEMPLATE_EXT_ID', label: 'แม่แบบรอบสอบภายนอก', sheets: sheetsTemplateExt_() },
    { key: 'PUBLISHED_ID', label: 'KJST-Exam-Published', sheets: SHEET_PUBLISHED },
    { key: 'PUBLIC_SCHEDULE_ID', label: 'KJST-Exam-Schedule-Public', sheets: SHEET_PUBLIC },
  ];
}
