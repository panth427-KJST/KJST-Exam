"""สร้าง web/seats.html จาก src/SeatViewerPage.html (หน้าผังที่นั่งของเมนูในชีต)

ใช้เมื่อแก้หน้าตาผังที่นั่งใน src/SeatViewerPage.html แล้วต้องการให้หน้าเว็บตรงกัน
    cd "D:\\KJST Exam"
    python tools/build-seats.py
เปลี่ยนเฉพาะส่วนโหลดข้อมูล: google.script.run → fetch ไปที่ Web App API (action seatViewer)
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / 'src' / 'SeatViewerPage.html').read_text(encoding='utf-8')

s = src.replace('<base target="_top">\n', '')
s = s.replace('<meta charset="utf-8">',
              '<meta charset="utf-8">\n<title>ผังที่นั่งสอบ — KJST Exam</title>\n'
              '<link rel="icon" href="assets/kjst-logo.png">\n<script src="config.js"></script>', 1)

old_id = "const ROUND_ID = '<?= roundId ?>';"
assert old_id in s, 'ไม่พบบรรทัด ROUND_ID ใน SeatViewerPage.html'
s = s.replace(old_id, """/* หน้านี้สร้างจาก src/SeatViewerPage.html (เปลี่ยนเฉพาะการโหลดข้อมูล) — แก้หน้าตาที่ไฟล์ต้นฉบับแล้วรัน tools/build-seats.py */
const ROUND_ID = new URLSearchParams(location.search).get('round') || '';
const WEB_DEMO = /[?&]demo=1\\b/.test(location.search);""")

a, b = s.index('function load() {'), s.index('function fail(m)')
s = s[:a] + """async function load() {
  if (WEB_DEMO) {
    await new Promise(r => { const x = document.createElement('script'); x.src = 'demo.js'; x.onload = r; document.head.appendChild(x); });
    return init(window.DEMO_SEATS());
  }
  const CFG = window.KJST_EXAM, session = (() => { try { return localStorage.getItem(CFG.SKEY); } catch (e) { return null; } })();
  if (!session) return fail('กรุณาเข้าสู่ระบบที่หน้าหลักของ KJST Exam ก่อน');
  if (!ROUND_ID) return fail('ไม่ได้ระบุรอบสอบ');
  try {
    const res = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action: 'seatViewer', session: session, roundId: ROUND_ID }) });
    const j = await res.json();
    if (!j.ok) return fail(j.error);
    init(j.data);
  } catch (e) { fail('เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่'); }
}
""" + s[b:]

(ROOT / 'web' / 'seats.html').write_text(s, encoding='utf-8')
print('สร้าง web/seats.html แล้ว')
