/**
 * ============================================================
 *  WebDeadlines.js — กำหนดส่งข้อสอบ / บรรจุซอง (ชีต Deadlines ในไฟล์ Master)
 * ============================================================
 *  งานวัดผลกรอกในชีต: roundId | วันสอบ (คั่นด้วย ,) | ส่งข้อสอบ | บรรจุซอง | หมายเหตุ
 *  - หน้าแรกหลังเข้าสู่ระบบ: รวมใน webPubRounds_() เป็น round.deadlines
 *  - หน้าเข้าสู่ระบบ (ไม่ต้องล็อกอิน): action notice → เฉพาะกลุ่มที่ยังไม่เลยวันบรรจุซอง
 *    ส่งแค่วันที่และชื่อรอบ ไม่มีข้อมูลรายบุคคล
 * ============================================================
 */

const dlDate_ = v => {
  const x = webPlain_(v);
  const m = String(x || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
};

/** { roundId: [{ days, submit, pack, note }] } */
function webDeadlines_() {
  const sh = getMaster_().getSheetByName('Deadlines');
  if (!sh) return {};
  const out = {};
  readTable_(sh).forEach(r => {
    const id = String(r['roundId'] || '').trim();
    const days = String(webPlain_(r['วันสอบ']) || '').split(/[,\s]+/).map(dlDate_).filter(Boolean).sort();
    const submit = dlDate_(r['ส่งข้อสอบ']), pack = dlDate_(r['บรรจุซอง']);
    if (!id || !days.length || !submit || !pack) return;
    (out[id] = out[id] || []).push({ days: days, submit: submit, pack: pack, note: String(r['หมายเหตุ'] || '') });
  });
  Object.keys(out).forEach(k => out[k].sort((a, b) => a.days[0].localeCompare(b.days[0])));
  return out;
}

/** หน้าเข้าสู่ระบบ: กำหนดที่ยังไม่ผ่าน (เทียบวันบรรจุซอง) ของทุกรอบที่ยังไม่ปิด */
function webNotice_() {
  const today = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
  const names = {};
  readTable_(getMaster_().getSheetByName('Rounds')).forEach(r => {
    if (r['สถานะ'] !== STATUS.CLOSED) names[String(r['roundId'])] = String(r['ชื่อรอบ'] || r['roundId']);
  });
  const all = webDeadlines_(), items = [];
  Object.keys(all).forEach(id => {
    if (!names[id]) return;
    all[id].filter(g => g.pack >= today).forEach(g => items.push(Object.assign({ roundId: id, roundName: names[id] }, g)));
  });
  return { today: today, deadlines: items };
}
