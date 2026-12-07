/**
 * ============================================================
 *  Audit.js — บันทึกการกระทำสำคัญลงชีต AuditLog ในไฟล์ Master
 * ============================================================
 *  (การบันทึกการแก้ไขรายเซลล์ในไฟล์รอบสอบด้วย onEdit จะเพิ่มในขั้นถัดไป)
 */

/**
 * @param {string} roundId รหัสรอบ (ว่างได้ถ้าเป็นการกระทำระดับระบบ)
 * @param {string} action เช่น CREATE_ROUND, PUBLISH, UNLOCK, SETUP_SYSTEM
 * @param {string} detail รายละเอียด
 */
function logAction_(roundId, action, detail) {
  try {
    const sh = getMaster_().getSheetByName('AuditLog');
    if (!sh) return;
    appendObject_(sh, {
      'เวลา': nowText_(),
      email: currentEmail_(),
      roundId: roundId || '',
      'ชีต': '',
      'เซลล์': '',
      'ค่าเดิม': '',
      'ค่าใหม่': detail || '',
      'การกระทำ': action,
    });
  } catch (e) {
    console.warn('บันทึก AuditLog ไม่ได้: ' + e.message);
  }
}
