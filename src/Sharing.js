/**
 * ============================================================
 *  Sharing.js — ชั้นที่ 1: แชร์ไฟล์ตามชีต Users
 * ============================================================
 *  ADMIN, MEASURE : Editor ไฟล์ Master, โฟลเดอร์ Rounds, Reports
 *                   Viewer ไฟล์ Published และ Schedule-Public
 *  ROUND_STAFF    : Viewer ไฟล์ Master (สคริปต์ต้องอ่านสิทธิ์ได้)
 *                   Editor เฉพาะไฟล์รอบที่ระบุใน "รอบที่เข้าถึง"
 *  ระบบ "เพิ่ม" สิทธิ์เท่านั้น การถอนสิทธิ์ให้แอดมินทำใน Drive เอง
 *  เพื่อป้องกันการถอดสิทธิ์ผิดคน
 * ============================================================
 */

/** เมนู: ซิงก์สิทธิ์การแชร์ไฟล์ทั้งระบบ (แอดมินเท่านั้น) */
function syncSharing() {
  requireRole_([ROLES.ADMIN]);
  const u = usersByRole_();
  const staff = u.ADMIN.concat(u.MEASURE).map(x => x.email);
  const added = [];

  const addEditors = (item, label, emails) => emails.forEach(e => {
    if (!hasAccess_(item, e, true)) { item.addEditor(e); added.push(label + ' ✎ ' + e); }
  });
  const addViewers = (item, label, emails) => emails.forEach(e => {
    if (!hasAccess_(item, e, false)) { item.addViewer(e); added.push(label + ' 👁 ' + e); }
  });

  addEditors(DriveApp.getFileById(getMaster_().getId()), 'Master', staff);
  addEditors(DriveApp.getFolderById(getConfig('ROUNDS_FOLDER_ID')), 'โฟลเดอร์ Rounds', staff);
  addEditors(DriveApp.getFolderById(getConfig('REPORTS_FOLDER_ID')), 'โฟลเดอร์ Reports', staff);
  addViewers(DriveApp.getFileById(getConfig('PUBLISHED_ID')), 'Published', staff);
  addViewers(DriveApp.getFileById(getConfig('PUBLIC_SCHEDULE_ID')), 'Schedule-Public', staff);
  addViewers(DriveApp.getFileById(getMaster_().getId()), 'Master', u.ROUND_STAFF.map(x => x.email));

  readTable_(getMaster_().getSheetByName('Rounds')).forEach(r => {
    if (!r['fileId']) return;
    shareRoundFile_(DriveApp.getFileById(String(r['fileId'])), String(r['roundId']), added);
  });

  logAction_('', 'SYNC_SHARING', 'เพิ่มสิทธิ์ ' + added.length + ' รายการ');
  alert_(added.length ? 'เพิ่มสิทธิ์แล้ว\n\n' + added.join('\n') : 'สิทธิ์การแชร์ตรงกับชีต Users แล้ว');
}

/**
 * แชร์ไฟล์รอบสอบให้ ROUND_STAFF ที่ได้รับรอบนี้
 * (ADMIN/MEASURE ได้สิทธิ์จากโฟลเดอร์ Rounds อยู่แล้ว)
 */
function shareRoundFile_(file, roundId, added) {
  usersByRole_().ROUND_STAFF
    .filter(x => x.rounds.indexOf(roundId) >= 0)
    .forEach(x => {
      if (!hasAccess_(file, x.email, true)) {
        file.addEditor(x.email);
        if (added) added.push(roundId + ' ✎ ' + x.email);
      }
    });
}

/** ตรวจว่าอีเมลนี้มีสิทธิ์ในไฟล์/โฟลเดอร์แล้วหรือยัง */
function hasAccess_(item, email, needEdit) {
  const owner = item.getOwner();
  if (owner && owner.getEmail().toLowerCase() === email) return true;
  const editors = item.getEditors().map(x => x.getEmail().toLowerCase());
  if (editors.indexOf(email) >= 0) return true;
  if (needEdit) return false;
  return item.getViewers().map(x => x.getEmail().toLowerCase()).indexOf(email) >= 0;
}
