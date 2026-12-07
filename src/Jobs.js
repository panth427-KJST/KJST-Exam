/**
 * ============================================================
 *  Jobs.js — คิวงานที่ต้องทำในนามเจ้าของระบบ
 * ============================================================
 *  ฐานข้อมูลนักเรียนกลางและข้อมูลบุคลากรเป็นไฟล์ส่วนตัวของ panth427@kjst.ac.th
 *  (นโยบายข้อ 6: ระบบอื่นอ่านผ่านสคริปต์ที่ทำงานในนามเจ้าของไฟล์เท่านั้น)
 *
 *  - ถ้าเจ้าของระบบสั่งเอง → ทำทันที
 *  - ถ้าสั่งจากเว็บแอป → ทำทันที (เว็บแอปรันในนามเจ้าของระบบ)
 *  - ถ้างานวัดผลสั่งจากเมนูในชีต → บันทึกคำขอในชีต Jobs แล้ว trigger ของเจ้าของระบบ
 *    (processJobs ทุก 5 นาที) จะทำให้ และเขียนผลกลับในชีต Jobs
 * ============================================================
 */

const JOB = {
  IMPORT_STAFF: 'IMPORT_STAFF',       // นำเข้ารายชื่อครูและบุคลากร → ProctorPool
  IMPORT_STUDENTS: 'IMPORT_STUDENTS', // ดึงรายชื่อนักเรียน → Examinees ของรอบ
};

const JOB_TH = {
  IMPORT_STAFF: 'นำเข้ารายชื่อครูและบุคลากร',
  IMPORT_STUDENTS: 'ดึงรายชื่อนักเรียน',
};

/**
 * ส่งงาน: ทำทันทีถ้าเป็นเจ้าของระบบ ไม่เช่นนั้นเข้าคิว
 * @return {string} ข้อความแจ้งผล
 */
function submitJob_(type, roundId) {
  // เว็บแอปทำงานในนามเจ้าของระบบอยู่แล้ว จึงทำได้ทันทีโดยไม่ต้องเข้าคิว
  if (currentEmail_() === SYSTEM_OWNER || isWeb_()) {
    const result = runJob_(type, roundId);
    logAction_(roundId, type, result);
    return result;
  }
  const sh = getMaster_().getSheetByName('Jobs');
  const pending = readTable_(sh).find(r => r['งาน'] === type && String(r['roundId']) === (roundId || '') && r['สถานะ'] === 'PENDING');
  if (pending) return 'มีคำขอ "' + JOB_TH[type] + '" รอดำเนินการอยู่แล้ว (' + pending['jobId'] + ')';
  const jobId = 'J' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyMMddHHmmss');
  appendObject_(sh, {
    jobId: jobId, roundId: roundId || '', 'งาน': type, 'สถานะ': 'PENDING',
    'ขอโดย': currentEmail_(), 'ขอเมื่อ': nowText_(),
  });
  logAction_(roundId, 'REQUEST_' + type, jobId);
  return 'ส่งคำขอ "' + JOB_TH[type] + '" แล้ว (' + jobId + ')\nระบบจะดำเนินการภายใน 5 นาที ดูผลได้ที่ชีต Jobs ในไฟล์ Master';
}

/** ทำงานตามประเภท คืนข้อความผลลัพธ์ */
function runJob_(type, roundId) {
  if (type === JOB.IMPORT_STAFF) return importStaff_();
  if (type === JOB.IMPORT_STUDENTS) return importStudents_(roundId);
  throw new Error('ไม่รู้จักงาน ' + type);
}

/** trigger ทุก 5 นาที (ทำงานในนามเจ้าของระบบ) */
function processJobs() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    const sh = getMaster_().getSheetByName('Jobs');
    const statusCol = colOf_(sh, 'สถานะ');
    const doneCol = colOf_(sh, 'เสร็จเมื่อ');
    const resultCol = colOf_(sh, 'ผลลัพธ์');
    readTable_(sh).filter(r => r['สถานะ'] === 'PENDING').forEach(r => {
      sh.getRange(r._row, statusCol).setValue('RUNNING');
      SpreadsheetApp.flush();
      let status = 'DONE', result;
      try {
        result = runJob_(r['งาน'], String(r['roundId'] || ''));
      } catch (e) {
        status = 'ERROR';
        result = e.message;
      }
      sh.getRange(r._row, statusCol).setValue(status);
      sh.getRange(r._row, doneCol).setValue(nowText_());
      sh.getRange(r._row, resultCol).setValue(result);
      logAction_(String(r['roundId'] || ''), r['งาน'] + '_' + status, r['jobId'] + ' ขอโดย ' + r['ขอโดย']);
    });
  } finally {
    lock.releaseLock();
  }
}

/** ติดตั้ง trigger processJobs (เรียกจาก setupSystem โดยเจ้าของระบบ) */
function ensureJobTrigger_() {
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'processJobs');
  if (exists) return '■ trigger คิวงาน: มีอยู่แล้ว';
  ScriptApp.newTrigger('processJobs').timeBased().everyMinutes(5).create();
  return '■ trigger คิวงาน: ติดตั้งแล้ว (ทุก 5 นาที ในนาม ' + SYSTEM_OWNER + ')';
}
