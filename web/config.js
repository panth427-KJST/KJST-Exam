/* ===== KJST Exam — ตั้งค่าหน้าเว็บ (ใช้ร่วมกันทุกหน้า) =====
 * API_URL  : URL ของ Web App (Apps Script) ที่ลงท้ายด้วย /exec — ได้จาก Deploy › New deployment
 * CLIENT_ID: OAuth Client ID เดียวกับ E-Attendance / KJST Shield
 *            (Authorized JavaScript origins ต้องมี https://panth427-kjst.github.io)
 * เปิดหน้าเว็บพร้อม ?demo=1 เพื่อดูหน้าจอด้วยข้อมูลตัวอย่างโดยไม่เรียก API
 */
window.KJST_EXAM = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxx301tTsKWwIGvTmEyG-C9wc_Lc5KtEw-NMs8Pxh3RPnNn3_QKAQX2IUYK5aJbAcoiGw/exec',
  CLIENT_ID: '387152732131-gfk59erhm4uivcmi026n6qdnnr48uufd.apps.googleusercontent.com',
  DOMAIN: 'kjst.ac.th',
  SKEY: 'kjst_exam_session',
};
