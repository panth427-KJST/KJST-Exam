/**
 * ============================================================
 *  Menu.js — เมนู 📋 ระบบจัดสอบ ในไฟล์ KJST-Exam-Master
 * ============================================================
 *  เมนูของไฟล์รอบสอบ (ขั้น ②–⑤) จะเพิ่มในขั้นถัดไป
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu(APP.MENU)
    .addItem('① สร้างรอบสอบใหม่', 'showCreateRoundDialog')
    .addItem('② ดึงรายชื่อนักเรียนเข้ารอบสอบภายใน', 'menuImportStudents')
    .addItem('③ สร้างรายชื่อผู้เข้าสอบรายวิชา', 'menuBuildTakers')
    .addItem('④ กำหนดห้องสอบของรอบ (ดึงจากคลังห้อง)', 'menuLoadExamRooms')
    .addItem('   ตรวจห้องสอบของรอบ (ความจุ/ลำดับ)', 'menuCheckExamRooms')
    .addItem('⑤ จัดที่นั่งสอบ', 'menuBuildSeats')
    .addItem('⑥ ดูผังที่นั่งสอบ (Dashboard)', 'menuSeatViewer')
    .addItem('⑦ จัดกรรมการกำกับห้องสอบ', 'menuAssignProctors')
    .addItem('   ตรวจ/สรุปภาระกรรมการ', 'menuCheckProctors')
    .addSubMenu(ui.createMenu('⑧ เผยแพร่ (แอดมิน)')
      .addItem('เผยแพร่ตารางสอบ', 'menuPublishSchedule')
      .addItem('เผยแพร่ที่นั่งสอบ', 'menuPublishSeats')
      .addItem('เผยแพร่กรรมการกำกับห้องสอบ', 'menuPublishProctors')
      .addSeparator()
      .addItem('ปลดล็อกรอบที่เผยแพร่แล้วเพื่อแก้ไข', 'menuUnlockRound'))
    .addItem('เปิดชีตรายการรอบสอบ', 'openRoundsSheet')
    .addSeparator()
    .addSubMenu(ui.createMenu('แอดมิน')
      .addItem('นำเข้ารายชื่อครูและบุคลากร → ProctorPool', 'menuImportStaff')
      .addItem('ติดตั้ง/ตรวจโครงสร้างระบบ', 'setupSystem')
      .addItem('ซิงก์สิทธิ์การแชร์ไฟล์', 'syncSharing')
      .addItem('อัปเดตโครงสร้างไฟล์รอบสอบ', 'updateRoundFiles'))
    .addItem('🌐 เปิดเว็บแอป', 'openWebApp')
    .addItem('เกี่ยวกับระบบ', 'showAbout')
    .addToUi();
}

/** ไปที่ชีต Rounds */
function openRoundsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Rounds');
  if (sh) ss.setActiveSheet(sh);
}

function showAbout() {
  const u = getCurrentUser_();
  alert_(APP.NAME + '\nเวอร์ชัน ' + APP.VERSION +
    '\n\nผู้ใช้: ' + (u.email || '-') +
    '\nสิทธิ์: ' + (u.active ? u.role : 'ยังไม่มีสิทธิ์ในระบบ'));
}

/** เปิดหน้าเว็บแอปในแท็บใหม่ */
function openWebApp() {
  const url = getConfig('WEB_APP_URL');
  const html = HtmlService.createHtmlOutput('<script>window.open(' + JSON.stringify(url) + ',"_blank");google.script.host.close();</script>' +
    '<p style="font-family:sans-serif">ถ้าแท็บใหม่ไม่เปิด <a href="' + url + '" target="_blank">คลิกที่นี่</a></p>').setWidth(320).setHeight(80);
  SpreadsheetApp.getUi().showModalDialog(html, 'เปิดเว็บแอป KJST Exam');
}
