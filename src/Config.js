/**
 * ============================================================
 *  Config.js — ค่าคงที่และ ID ของไฟล์/โฟลเดอร์ในระบบ KJST Exam
 * ============================================================
 *  ค่าในนี้เป็นค่าเริ่มต้น ระบบอ่านค่าจริงจากชีต Config ในไฟล์ Master ก่อน
 *  ถ้าในชีตไม่มีค่า จึงใช้ค่าในนี้
 * ============================================================
 */

const APP = {
  NAME: 'KJST Exam — ระบบจัดสอบกลาง',
  MENU: '📋 ระบบจัดสอบ',
  VERSION: '0.6.0',
};

/** ID เริ่มต้น (สร้างเมื่อ 4 ธ.ค. 2569 ในไดรฟ์ panth427@kjst.ac.th) */
const DEFAULT_IDS = {
  ROOT_FOLDER_ID: '1hyWVOfdyD5_1UY09Xz8IaS61fiypLRv9',
  ROUNDS_FOLDER_ID: '1fFhdB-c1f7o-Hz1YXMLJeKjVflR3RE_8',
  REPORTS_FOLDER_ID: '1p74ddyW-aRwZWqQ3DOc-jwfilASaXZxr',
  TEMPLATES_FOLDER_ID: '1hLHHdoWLUNqNBPp9dO2-rVfLP36pPxsH',
  MASTER_ID: '1m_YT-bjNhEpoi2jSphR4lkV1hw9zko09M6b1VdFrPes',
  TEMPLATE_INT_ID: '1cJ8LRaOv-29uBiX59TxCuMbeUbyf3xy3DOoDctCbYU0',
  TEMPLATE_EXT_ID: '1GMQS1v4Z9o1IcWnrSNe4EBN__89wWHE8TilFR7Exym4',
  PUBLISHED_ID: '1UZGcKM92cDATWsSR0zBmi04v5F6KFOXByULE0gP0d98',
  PUBLIC_SCHEDULE_ID: '1-Wfp2YzOpEVfkMTOmCbzGyexqax3EhWNkkdCCXh8zKo',
  // เว็บแอป (7 ธ.ค. 2569)
  ESCORE_USERS_ID: '1pS2DDkSvYiWBhFaWewTcGkcnjCPVpiRRe6LFmWvGgfI',
  ESCORE_USERS_SHEET: 'Users',
  GOOGLE_CLIENT_ID: '387152732131-gfk59erhm4uivcmi026n6qdnnr48uufd.apps.googleusercontent.com',
  SCHOOL_DOMAIN: 'kjst.ac.th',
  WEB_APP_URL: 'https://panth427-kjst.github.io/KJST-Exam/web/',
  TEST_ROUNDS: '',   // โหมดจริง (11 ธ.ค. 2569) — ใส่ roundId เพื่อกลับเป็นรอบทดสอบ
  // คำขอคุมสอบแทน (8 ธ.ค. 2569)
  MEASURE_HEAD_EMAIL: 's.kashane@kjst.ac.th',
  REQ_MIN_DAYS: '1',
  SIGN_MEASURE_HEAD: 'นายคเชนทร์ สายเส็น|หัวหน้างานวัดผลและประเมินผล',
  SIGN_ACAD_DEPUTY: 'นางอรสา พรมโยชน์|รองผู้อำนวยการกลุ่มบริหารงานวิชาการ',
  SIGN_DIRECTOR: 'นายบรรชา ช่อสุวรรณ|ผู้อำนวยการโรงเรียนกาญจนาภิเษกวิทยาลัย สุราษฎร์ธานี',
};

/** บัญชีเจ้าของไฟล์ทั้งหมดของระบบ */
const SYSTEM_OWNER = 'panth427@kjst.ac.th';

/** role ที่มีในระบบ */
const ROLES = {
  ADMIN: 'ADMIN',             // แอดมิน
  MEASURE: 'MEASURE',         // งานวัดผล
  ROUND_STAFF: 'ROUND_STAFF', // เจ้าหน้าที่เฉพาะรอบ (เช่น รับสมัคร)
};

/** สถานะของรอบสอบ */
const STATUS = {
  DRAFT: 'DRAFT',         // ร่าง
  READY: 'READY',         // พร้อมเผยแพร่
  PUBLISHED: 'PUBLISHED', // เผยแพร่แล้ว
  EDITING: 'EDITING',     // ปลดล็อกเพื่อแก้ไข
  CLOSED: 'CLOSED',       // ปิดรอบ อ่านอย่างเดียว
};

/** ชื่อสถานะภาษาไทยสำหรับแสดงผล */
const STATUS_TH = {
  DRAFT: 'ร่าง',
  READY: 'พร้อมเผยแพร่',
  PUBLISHED: 'เผยแพร่แล้ว',
  EDITING: 'กำลังแก้ไข',
  CLOSED: 'ปิดรอบ',
};

/** สีของระบบ KJST */
const COLORS = {
  NAVY: '#1E3A8A',
  BLUE: '#2563EB',
  GOLD: '#F59E0B',
  RED: '#DC2626',
  GREEN: '#059669',
  WHITE: '#FFFFFF',
  SOFT: '#EEF3FF',
};

const FONT = 'Sarabun';

/**
 * อ่านค่าจากชีต Config ของไฟล์ Master (มี cache ภายในการรันครั้งเดียว)
 * @param {string} key
 * @return {string}
 */
function getConfig(key) {
  if (!getConfig._cache || !(key in getConfig._cache)) {
    getConfig._cache = {};
    try {
      const sh = getMaster_().getSheetByName('Config');
      if (sh) {
        readTable_(sh).forEach(r => { getConfig._cache[r['key']] = String(r['ค่า'] || '').trim(); });
      }
    } catch (e) {
      console.warn('อ่าน Config ไม่ได้: ' + e.message);
    }
  }
  const v = getConfig._cache[key];
  return v ? v : (DEFAULT_IDS[key] || '');
}

/**
 * อ่านค่ากฎจากชีต Rules ของไฟล์ Master
 * @param {string} key
 * @return {string}
 */
function getRule(key) {
  if (!getRule._cache || !(key in getRule._cache)) {
    getRule._cache = {};
    const sh = getMaster_().getSheetByName('Rules');
    if (sh) readTable_(sh).forEach(r => { getRule._cache[r['key']] = String(r['ค่า'] || '').trim(); });
  }
  return getRule._cache[key] || '';
}

/** เปิดไฟล์ Master (ใช้ไฟล์ที่ผูกสคริปต์ถ้าเปิดจากไฟล์ Master อยู่) */
function getMaster_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active && active.getId() === DEFAULT_IDS.MASTER_ID) return active;
  return SpreadsheetApp.openById(DEFAULT_IDS.MASTER_ID);
}
