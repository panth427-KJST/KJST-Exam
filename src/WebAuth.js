/**
 * ============================================================
 *  WebAuth.js — การเข้าสู่ระบบของเว็บแอป (หน้าเว็บบน GitHub Pages → Api.js)
 * ============================================================
 *  เข้าได้ 2 ทาง และทั้งสองทางยืนยันตัวตนกับชีต Users ของ KJST e-Score (อ่านอย่างเดียว)
 *   ก. บัญชี Google @kjst.ac.th   ตรวจ ID token กับ Google แล้วหาอีเมลใน e-Score Users
 *   ข. teacher_id หรืออีเมล + รหัสผ่าน  ตรวจ PBKDF2 กับ password_hash/salt ของ e-Score
 *
 *  สิทธิ์ในระบบจัดสอบมาจากชีต Users ของไฟล์ Master (ADMIN / MEASURE / ROUND_STAFF)
 *  ผู้ที่ไม่มีในชีตนั้น = TEACHER (ดูหน้าที่คุมสอบของตัวเอง สถิติ และตารางสอบที่เผยแพร่แล้ว)
 *
 *  ระบบจัดสอบไม่คัดลอกและไม่แก้ password_hash / salt · ลืมหรือเปลี่ยนรหัส → ทำที่ e-Score
 *  session เก็บใน CacheService (อายุ 6 ชม. ต่ออายุเมื่อใช้งาน) · กรอกผิด 5 ครั้ง ล็อก 15 นาที
 * ============================================================
 */

const WEB = {
  SESSION_SEC: 21600,   // 6 ชั่วโมง (เพดานของ CacheService)
  FAIL_LIMIT: 5,
  FAIL_LOCK_SEC: 900,
  ROLE_TEACHER: 'TEACHER',
};

/** ผู้ใช้ของคำขอเว็บที่กำลังทำงาน (Api.js ตั้งค่าก่อนเรียก action และล้างเมื่อจบ) */
var REQ_ = null;

/** true เมื่อโค้ดกำลังทำงานจากคำขอของเว็บแอป (สคริปต์รันในนามเจ้าของระบบ) */
function isWeb_() { return !!REQ_; }

/** error ที่มีรหัส ให้หน้าเว็บแยกกรณีได้ (AUTH / PERM / INPUT / LOCKED / NOTFOUND) */
function webErr_(code, msg) { const e = new Error(msg); e.code = code; return e; }

/* ===== PBKDF2-HMAC-SHA256 — สูตรเดียวกับ Auth.js ของ KJST e-Score (ห้ามแก้สูตร) =====
 * iterations 500, dkLen 32 bytes, salt (hex 32 ตัว) ใช้เป็นข้อความ UTF-8 ตรง ๆ ไม่ได้ decode hex
 * ทดสอบ: pbkdf2_('password','salt',4096,32) = c5e478d5…aa98134a (RFC 7914) → รัน webSelfTest */
const PBKDF2_ITERATIONS = 500;
const PBKDF2_DKLEN = 32;

function hmacSha256Bytes_(keyBytes, msgBytes) {
  const sig = Utilities.computeHmacSha256Signature(msgBytes, keyBytes);
  const out = [];
  for (let i = 0; i < sig.length; i++) out.push((sig[i] + 256) % 256);
  return out;
}
function strToBytes_(s) {
  return Utilities.newBlob(String(s)).getBytes().map(b => (b + 256) % 256);
}
function pbkdf2_(password, salt, iterations, dkLen) {
  const pw = strToBytes_(password), saltBytes = strToBytes_(salt), hLen = 32;
  const numBlocks = Math.ceil(dkLen / hLen);
  let out = [];
  for (let block = 1; block <= numBlocks; block++) {
    const blockIdx = [(block >>> 24) & 0xff, (block >>> 16) & 0xff, (block >>> 8) & 0xff, block & 0xff];
    let u = hmacSha256Bytes_(pw, saltBytes.concat(blockIdx));
    const t = u.slice();
    for (let i = 1; i < iterations; i++) {
      u = hmacSha256Bytes_(pw, u);
      for (let j = 0; j < hLen; j++) t[j] ^= u[j];
    }
    out = out.concat(t);
  }
  return out.slice(0, dkLen).map(b => (b < 16 ? '0' : '') + b.toString(16)).join('');
}
function verifyPassword_(salt, password, storedHash) {
  const computed = pbkdf2_(String(password), String(salt), PBKDF2_ITERATIONS, PBKDF2_DKLEN);
  const stored = String(storedHash).trim().toLowerCase();
  if (computed.length !== stored.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i++) diff |= (computed.charCodeAt(i) ^ stored.charCodeAt(i));
  return diff === 0;
}

/** รันใน editor เพื่อตรวจว่าสูตร hash ถูกต้องบน Apps Script */
function webSelfTest() {
  const got = pbkdf2_('password', 'salt', 4096, 32);
  const ok = got === 'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a';
  console.log('PBKDF2 self-test: ' + (ok ? 'PASS' : 'FAIL ' + got));
  const n = escoreUsers_().length;
  console.log('อ่าน e-Score Users ได้ ' + n + ' บัญชี');
  return ok;
}

/* ===== ตัวช่วย ===== */
function cache_() { return CacheService.getScriptCache(); }
function bool_(v) { return v === true || /^(true|y|yes|1|ใช่)$/i.test(String(v).trim()); }
function randomHex_(n) {
  let s = '';
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, '');
  return s.slice(0, n);
}
function sha256Hex_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

/* ===== บัญชีจาก e-Score (อ่านอย่างเดียว · ใช้ภายในการรันครั้งเดียว) ===== */
function escoreUsers_() {
  if (escoreUsers_._rows) return escoreUsers_._rows;
  const ss = SpreadsheetApp.openById(getConfig('ESCORE_USERS_ID'));
  const sh = ss.getSheetByName(getConfig('ESCORE_USERS_SHEET') || 'Users');
  if (!sh) throw webErr_('SERVER', 'ไม่พบชีต Users ในไฟล์ e-Score');
  escoreUsers_._rows = readTable_(sh);
  return escoreUsers_._rows;
}
function escoreName_(u) {
  const dn = String(u.display_name || '').trim();
  return dn || (String(u.prefix || '') + String(u.first_name || '') + ' ' + String(u.last_name || '')).trim();
}

/** แถวผู้ใช้ในชีต Users ของระบบจัดสอบ (เฉพาะที่ใช้งาน = Y) */
function examUserByEmail_(email) {
  if (!email) return null;
  const row = readTable_(getMaster_().getSheetByName('Users'))
    .find(r => String(r['email']).trim().toLowerCase() === email && String(r['ใช้งาน']).trim().toUpperCase() === 'Y');
  if (!row) return null;
  return {
    name: String(row['ชื่อ-สกุล'] || ''),
    role: String(row['role'] || '').trim().toUpperCase(),
    rounds: String(row['รอบที่เข้าถึง'] || '').split(',').map(s => s.trim()).filter(Boolean),
  };
}

/** สร้างข้อมูลผู้ใช้ใน session จากบัญชี e-Score (หรือจากชีต Users ของระบบจัดสอบ ถ้าไม่มีใน e-Score) */
function webUser_(es, email, via) {
  email = String(email || (es && es.email) || '').trim().toLowerCase();
  const ex = examUserByEmail_(email);
  return {
    id: es ? String(es.teacher_id || '').trim() : '',
    email: email,
    name: es ? escoreName_(es) : (ex ? ex.name : email),
    role: ex ? ex.role : WEB.ROLE_TEACHER,
    rounds: ex ? ex.rounds : [],
    via: via,
  };
}

/** teacherId ใน ProctorPool ที่ใช้อีเมลนี้ */
function poolIdsByEmail_(email) {
  if (!email) return [];
  const sh = getMaster_().getSheetByName('ProctorPool');
  if (!sh) return [];
  return readTable_(sh).filter(r => String(r['email']).trim().toLowerCase() === email).map(r => String(r['teacherId']).trim());
}

/** รหัสครูทั้งหมดของผู้ใช้ (รหัสที่ล็อกอิน + รหัสใน ProctorPool ที่ใช้อีเมลเดียวกัน) */
function myTeacherIds_(u) {
  const ids = {};
  if (u.id) ids[String(u.id).trim().toLowerCase()] = 1;
  poolIdsByEmail_(String(u.email || '').toLowerCase()).forEach(id => { ids[id.toLowerCase()] = 1; });
  return ids;
}

/* ===== กันการเดารหัส ===== */
function failKey_(id) { return 'FAIL_' + sha256Hex_(String(id).toLowerCase()).slice(0, 24); }
function checkLocked_(id) {
  if (Number(cache_().get(failKey_(id)) || 0) >= WEB.FAIL_LIMIT) {
    throw webErr_('LOCKED', 'กรอกผิดเกิน ' + WEB.FAIL_LIMIT + ' ครั้ง กรุณารอ 15 นาทีแล้วลองใหม่ หรือเข้าด้วยบัญชี Google');
  }
}
function addFail_(id) {
  const k = failKey_(id), n = Number(cache_().get(k) || 0) + 1;
  cache_().put(k, String(n), WEB.FAIL_LOCK_SEC);
  return WEB.FAIL_LIMIT - n;
}

/* ===== session ===== */
function newWebSession_(user) {
  const token = randomHex_(48);
  user.issued = nowText_();
  cache_().put('S_' + token, JSON.stringify(user), WEB.SESSION_SEC);
  return token;
}
function getWebSession_(token) {
  if (!token || !/^[0-9a-f]{48}$/.test(String(token))) return null;
  const v = cache_().get('S_' + token);
  if (!v) return null;
  cache_().put('S_' + token, v, WEB.SESSION_SEC); // ต่ออายุเมื่อใช้งาน
  return JSON.parse(v);
}
function dropWebSession_(token) { if (token) cache_().remove('S_' + token); }

/** ข้อมูลผู้ใช้ที่ส่งให้หน้าเว็บ (สิทธิ์อ่านใหม่จากชีต Users ทุกครั้ง) */
function publicWebUser_(u) {
  const ex = examUserByEmail_(u.email);
  const role = ex ? ex.role : WEB.ROLE_TEACHER;
  return { id: u.id, email: u.email, name: u.name, role: role, roleName: WEB_ROLE_TH[role] || role, via: u.via };
}
const WEB_ROLE_TH = { ADMIN: 'แอดมิน', MEASURE: 'งานวัดผล', ROUND_STAFF: 'เจ้าหน้าที่รอบสอบ', TEACHER: 'ครู/บุคลากร' };

function loginResult_(user) {
  const token = newWebSession_(user);
  REQ_ = user;
  logAction_('', 'WEB_LOGIN', user.via + ' · ' + (user.id || '-'));
  return { session: token, user: publicWebUser_(user) };
}

/* ===== ก. Google ===== */
function loginGoogle_(p) {
  const tok = String(p.idToken || '');
  if (!tok) throw webErr_('INPUT', 'ไม่พบข้อมูลการเข้าสู่ระบบจาก Google');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw webErr_('AUTH', 'ตรวจสอบบัญชี Google ไม่ผ่าน กรุณาลองใหม่');
  const t = JSON.parse(res.getContentText());
  const domain = getConfig('SCHOOL_DOMAIN') || 'kjst.ac.th';
  if (t.aud !== getConfig('GOOGLE_CLIENT_ID')) throw webErr_('AUTH', 'Client ID ไม่ตรงกับที่ตั้งค่าไว้');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw webErr_('AUTH', 'ผู้ออก token ไม่ถูกต้อง');
  if (String(t.email_verified) !== 'true') throw webErr_('AUTH', 'อีเมลยังไม่ได้ยืนยันกับ Google');
  if (Number(t.exp) * 1000 < Date.now()) throw webErr_('AUTH', 'การเข้าสู่ระบบหมดอายุ กรุณาลองใหม่');
  const email = String(t.email || '').toLowerCase();
  if (t.hd !== domain || !email.endsWith('@' + domain)) throw webErr_('AUTH', 'ใช้ได้เฉพาะบัญชี @' + domain);

  // อีเมลเดียวอาจมีหลายบัญชีใน e-Score (เช่น บัญชีผู้ดูแล T999 + บัญชีครู T304)
  // → เลือกบัญชีที่ใช้งานอยู่และมีรหัสอยู่ใน ProctorPool ก่อน
  const all = escoreUsers_().filter(r => String(r.email).trim().toLowerCase() === email);
  const pool = poolIdsByEmail_(email);
  const es = all.find(r => bool_(r.is_active) && pool.indexOf(String(r.teacher_id).trim()) >= 0) ||
    all.find(r => bool_(r.is_active)) || all[0];
  if (es && !bool_(es.is_active)) throw webErr_('PERM', 'บัญชีนี้ถูกปิดการใช้งานในระบบ e-Score');
  if (!es && !examUserByEmail_(email)) {
    throw webErr_('PERM', 'ไม่พบบัญชี ' + email + ' ในระบบ e-Score กรุณาติดต่อแอดมิน');
  }
  return loginResult_(webUser_(es, email, 'google'));
}

/* ===== ข. teacher_id/อีเมล + รหัสผ่าน (ตรวจกับ e-Score) ===== */
function loginPassword_(p) {
  const username = String(p.username || '').trim(), password = String(p.password || '');
  if (!username || !password) throw webErr_('INPUT', 'กรุณากรอกรหัสครูและรหัสผ่าน');
  checkLocked_(username);
  const key = username.toLowerCase();
  const es = escoreUsers_().find(r =>
    String(r.teacher_id).trim().toLowerCase() === key || String(r.email).trim().toLowerCase() === key);
  const bad = () => {
    const left = addFail_(username);
    throw webErr_('AUTH', 'รหัสครูหรือรหัสผ่านไม่ถูกต้อง' + (left > 0 && left <= 2 ? ' (เหลืออีก ' + left + ' ครั้ง)' : ''));
  };
  if (!es) bad();
  const hash = String(es.password_hash || '').trim(), salt = String(es.salt || '').trim();
  if (!hash || !salt) {
    throw webErr_('PERM', 'บัญชีนี้ยังไม่ได้ตั้งรหัสผ่าน กรุณาเข้าระบบ e-Score เพื่อตั้งรหัสก่อน หรือเข้าด้วยบัญชี Google');
  }
  if (!verifyPassword_(salt, password, hash)) bad();
  cache_().remove(failKey_(username));
  if (!bool_(es.is_active)) throw webErr_('PERM', 'บัญชีนี้ถูกปิดการใช้งานในระบบ e-Score');
  if (bool_(es.must_change_password)) {
    throw webErr_('PERM', 'กรุณาเปลี่ยนรหัสผ่านที่ระบบ e-Score ก่อน หรือเข้าด้วยบัญชี Google');
  }
  return loginResult_(webUser_(es, es.email, 'password'));
}
