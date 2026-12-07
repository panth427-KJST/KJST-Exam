/**
 * ============================================================
 *  Auth.js — ตรวจสิทธิ์ผู้ใช้จากชีต Users ในไฟล์ Master
 * ============================================================
 *  ชั้นที่ 1 การแชร์ไฟล์ และชั้นที่ 2 การป้องกันชีต จัดการโดย Sharing.js / Setup.js
 *  ไฟล์นี้คือชั้นที่ 3: ทุกคำสั่งในเมนูต้องเรียก requireRole_() ก่อนทำงาน
 * ============================================================
 */

/**
 * คืนข้อมูลผู้ใช้ปัจจุบัน
 * @return {{email:string, name:string, role:string, rounds:string[], active:boolean}}
 */
function getCurrentUser_() {
  const email = currentEmail_();
  const sh = getMaster_().getSheetByName('Users');
  const row = sh ? readTable_(sh).find(r => String(r['email']).trim().toLowerCase() === email) : null;
  if (!row || String(row['ใช้งาน']).trim().toUpperCase() !== 'Y') {
    return { email: email, name: '', role: '', rounds: [], active: false };
  }
  return {
    email: email,
    name: String(row['ชื่อ-สกุล'] || ''),
    role: String(row['role'] || '').trim().toUpperCase(),
    rounds: String(row['รอบที่เข้าถึง'] || '').split(',').map(s => s.trim()).filter(Boolean),
    active: true,
  };
}

/**
 * ตรวจว่าผู้ใช้มี role ที่อนุญาต ถ้าไม่มีจะ throw พร้อมข้อความภาษาไทย
 * @param {string[]} allowed เช่น [ROLES.ADMIN, ROLES.MEASURE]
 * @param {string=} roundId ถ้าระบุ ROUND_STAFF ต้องมีรอบนี้ในรายการ
 * @return {Object} user
 */
function requireRole_(allowed, roundId) {
  const user = getCurrentUser_();
  if (!user.email) throw new Error('ระบบอ่านอีเมลผู้ใช้ไม่ได้ กรุณาใช้บัญชี @kjst.ac.th');
  if (!user.active) throw new Error('บัญชี ' + user.email + ' ยังไม่มีสิทธิ์ใช้ระบบจัดสอบ กรุณาติดต่อแอดมิน');
  if (allowed.indexOf(user.role) < 0) throw new Error('คำสั่งนี้ไม่อยู่ในสิทธิ์ของ ' + user.role);
  if (user.role === ROLES.ROUND_STAFF && roundId && user.rounds.indexOf(roundId) < 0) {
    throw new Error('บัญชีนี้ไม่มีสิทธิ์ในรอบ ' + roundId);
  }
  return user;
}

/** อีเมลของผู้ใช้ที่ใช้งานอยู่ แยกตาม role */
function usersByRole_() {
  const out = { ADMIN: [], MEASURE: [], ROUND_STAFF: [] };
  readTable_(getMaster_().getSheetByName('Users')).forEach(r => {
    if (String(r['ใช้งาน']).trim().toUpperCase() !== 'Y') return;
    const role = String(r['role']).trim().toUpperCase();
    if (out[role]) out[role].push({
      email: String(r['email']).trim().toLowerCase(),
      rounds: String(r['รอบที่เข้าถึง'] || '').split(',').map(s => s.trim()).filter(Boolean),
    });
  });
  return out;
}
