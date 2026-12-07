# KJST Exam — ระบบจัดสอบกลาง

Google Sheets + Apps Script (bound กับไฟล์ KJST-Exam-Master) · จัดการโค้ดด้วย clasp

## ไฟล์และโฟลเดอร์ใน Google Drive (panth427@kjst.ac.th)

| รายการ | ID |
|---|---|
| 📁 KJST Exam (โฟลเดอร์หลัก) | 1hyWVOfdyD5_1UY09Xz8IaS61fiypLRv9 |
| 📁 Rounds | 1fFhdB-c1f7o-Hz1YXMLJeKjVflR3RE_8 |
| 📁 Reports | 1p74ddyW-aRwZWqQ3DOc-jwfilASaXZxr |
| 📁 Templates | 1hLHHdoWLUNqNBPp9dO2-rVfLP36pPxsH |
| 📗 KJST-Exam-Master | 1m_YT-bjNhEpoi2jSphR4lkV1hw9zko09M6b1VdFrPes |
| 📘 TPL-Round-INT | 1cJ8LRaOv-29uBiX59TxCuMbeUbyf3xy3DOoDctCbYU0 |
| 📙 TPL-Round-EXT | 1GMQS1v4Z9o1IcWnrSNe4EBN__89wWHE8TilFR7Exym4 |
| 📗 KJST-Exam-Published | 1UZGcKM92cDATWsSR0zBmi04v5F6KFOXByULE0gP0d98 |
| 📗 KJST-Exam-Schedule-Public | 1-Wfp2YzOpEVfkMTOmCbzGyexqax3EhWNkkdCCXh8zKo |

## โครงสร้างโค้ด (`src/`)

| ไฟล์ | หน้าที่ |
|---|---|
| Config.js | ID ไฟล์, role, สถานะ, สี, อ่านค่า Config/Rules |
| Schema.js | โครงสร้างชีตทุกไฟล์ (หัวคอลัมน์, dropdown, สูตร, การป้องกัน) — แก้โครงสร้างที่นี่ที่เดียว |
| Setup.js | ติดตั้ง/ตรวจโครงสร้างตาม Schema (รันซ้ำได้) |
| Auth.js | ตรวจสิทธิ์จากชีต Users |
| Sharing.js | แชร์ไฟล์ตามชีต Users (เพิ่มสิทธิ์อย่างเดียว) |
| Rounds.js + DialogCreateRound.html | ขั้น ① สร้างรอบสอบใหม่จากแม่แบบ |
| Import.js | ดึงรายชื่อครู/บุคลากร → ProctorPool และนักเรียน → Examinees (อ่านเฉพาะคอลัมน์ที่จำเป็น) |
| Takers.js | ③ สร้างรายชื่อผู้เข้าสอบรายวิชา (ExamTakers) จาก Schedule + Examinees + ElectiveGroups พร้อมตรวจลงชีต Checks |
| Jobs.js | คิวงานที่ต้องทำในนามเจ้าของระบบ (trigger processJobs ทุก 5 นาที) |
| Audit.js | บันทึกการกระทำลง AuditLog |
| Menu.js | เมนู 📋 ระบบจัดสอบ |
| Util.js | อ่าน/เขียนชีตด้วยชื่อหัวคอลัมน์ |

## ติดตั้งครั้งแรก

1. เปิดไฟล์ **KJST-Exam-Master** → ส่วนขยาย → Apps Script (จะสร้างโปรเจกต์ที่ผูกกับไฟล์)
2. ในหน้า Apps Script กด ⚙ การตั้งค่าโปรเจกต์ → คัดลอก **Script ID**
3. เปิด `.clasp.json` แล้ววาง Script ID แทน `ใส่_SCRIPT_ID_ของไฟล์_KJST-Exam-Master`
4. PowerShell:
   ```powershell
   cd "D:\KJST Exam"
   clasp show-authorized-user     # ต้องเป็น panth427@kjst.ac.th
   # ถ้าเป็นบัญชีอื่น: clasp logout แล้ว clasp login
   clasp push                     # ตอบ y เมื่อถามเรื่อง appsscript.json
   ```
5. รีโหลดไฟล์ Master → เมนู **📋 ระบบจัดสอบ → แอดมิน → ติดตั้ง/ตรวจโครงสร้างระบบ** → อนุญาตสิทธิ์
6. ตรวจชีต Config: ฐานข้อมูลนักเรียน (`นักเรียนปัจจุบัน`) และข้อมูลบุคลากร (`Staff_Master`) ใส่ไว้ให้แล้ว
   เมนู **แอดมิน → นำเข้ารายชื่อครูและบุคลากร** เพื่อสร้าง ProctorPool
7. เพิ่มงานวัดผลในชีต Users (role = MEASURE, ใช้งาน = Y) → เมนู **แอดมิน → ซิงก์สิทธิ์การแชร์ไฟล์**
8. ทดสอบ **① สร้างรอบสอบใหม่**

## กติกาการพัฒนา

- แก้โค้ดในโฟลเดอร์นี้ แล้ว `clasp push` (ไม่แก้ในหน้า Apps Script โดยตรง เพื่อไม่ให้โค้ดสองที่ไม่ตรงกัน)
- เปลี่ยนโครงสร้างชีต → แก้ `Schema.js` แล้วรัน "ติดตั้ง/ตรวจโครงสร้างระบบ" อีกครั้ง
- สคริปต์อ้างคอลัมน์ด้วยชื่อหัว ห้ามเปลี่ยนชื่อหัวคอลัมน์ในชีตโดยไม่แก้ Schema.js
- ไฟล์รอบสอบที่สร้างแล้วไม่ได้รับโครงสร้างใหม่อัตโนมัติ (จะเพิ่มคำสั่งอัปเดตรอบในขั้นถัดไป)

## แหล่งข้อมูลและนโยบายการเข้าถึง

- ฐานข้อมูลนักเรียนและข้อมูลบุคลากรเป็นไฟล์ส่วนตัวของ panth427@kjst.ac.th ห้ามแชร์
- งานที่ต้องอ่านไฟล์เหล่านี้ทำในนามเจ้าของระบบเท่านั้น: เจ้าของสั่งเอง → ทำทันที · งานวัดผลสั่ง → เข้าคิวในชีต Jobs แล้ว trigger `processJobs` (ติดตั้งโดย setupSystem เมื่อเจ้าของระบบรัน) ทำให้ภายใน 5 นาที
- นำเข้าเฉพาะคอลัมน์ที่จำเป็น ไม่นำ password_hash, salt, วันเกิด, เลขประจำตัวประชาชน หรือข้อมูลครอบครัวเข้ามา
- บุคลากร: นำเข้าเฉพาะ is_active = TRUE และ staff_type ที่ไม่อยู่ใน `STAFF_EXCLUDE_TYPES` (ค่าเริ่มต้น: ลูกจ้างชาวต่างชาติ) นำเข้าซ้ำได้ ค่า "คุมสอบได้" และ "เหตุยกเว้น" ที่แก้ไว้จะคงอยู่
- นักเรียน: เฉพาะสถานะ กำลังศึกษา และระดับชั้นตาม LEVELS ใน Settings ของรอบ นำเข้าซ้ำได้ ค่า "สอบ" และ "หมายเหตุ" จะคงอยู่

## ตารางสอบและผู้เข้าสอบรายวิชา

ชีต Schedule หนึ่งแถวต่อหนึ่งวิชา (แถวพักใช้ ประเภท = พัก) คอลัมน์ "ผู้สอบ" กำหนดว่าใครสอบ:

| ผู้สอบ | ความหมาย | กรอกเพิ่ม |
|---|---|---|
| ทั้งระดับ | ทุกคนในระดับชั้น | - |
| ระบุห้อง | ทุกคนในห้องที่ระบุ | ห้องเรียน เช่น `ม.4/1,ม.4/2` |
| กลุ่มเลือก | เฉพาะรายชื่อในชีต ElectiveGroups ของรหัสวิชา | กลุ่มเลือกจากห้อง (ใช้ตรวจ) |
| ห้อง+กลุ่มเลือก | ห้องที่ระบุ + รายชื่อกลุ่มเลือก | ทั้งสองคอลัมน์ |

## เว็บแอป (v0.2.0 · 7 ธ.ค. 2569)

หน้าเว็บอยู่บน GitHub Pages (`web/`) เรียก API ของ Apps Script ตัวเดียวกับเมนูในชีต — รูปแบบเดียวกับ E-Attendance และ KJST Shield
เมนูในไฟล์ Master ยังใช้ได้ตามเดิม และมีเมนูใหม่ **🌐 เปิดเว็บแอป**

| ไฟล์ | หน้าที่ |
|---|---|
| `src/WebAuth.js` | เข้าสู่ระบบ 2 ทาง (Google @kjst.ac.th / รหัสครู+รหัสผ่าน) ตรวจกับชีต Users ของ **KJST e-Score System** แบบอ่านอย่างเดียว · PBKDF2 สูตรเดียวกับ e-Score · session ใน CacheService 6 ชม. · ผิด 5 ครั้งล็อก 15 นาที |
| `src/Api.js` | `doPost` JSON API + ตารางสิทธิ์ของแต่ละ action |
| `src/WebActions.js` | งานของแต่ละหน้า (ครู / งานวัดผล / แอดมิน) — เรียกฟังก์ชันเดิมของเมนู |
| `src/WebSeats.js` | หน้า **ที่นั่งสอบ** (ครูทุกคน · v0.2.1): ผังห้องสอบรายห้อง + กรรมการของวันนั้น และเลขที่นั่งตามห้องเรียน — อ่านจาก Pub_Seats ที่เผยแพร่แล้ว ชื่อจาก Examinees ของรอบ |
| `web/index.html` | หน้าเว็บหลัก · `web/config.js` ตั้งค่า API_URL · `web/demo.js` ข้อมูลตัวอย่างสำหรับ `?demo=1` |
| `web/seats.html` | ผังที่นั่งสอบ — สร้างจาก `src/SeatViewerPage.html` ด้วย `python tools/build-seats.py` (แก้หน้าตาที่ไฟล์ต้นฉบับ) |

**สิทธิ์:** ADMIN / MEASURE ตามชีต Users ของไฟล์ Master · ผู้ที่ไม่อยู่ในชีต = ครู (ดูหน้าที่คุมสอบของตัวเอง ตารางสอบ และสถิติ)
ครูเห็นเฉพาะข้อมูลที่ **เผยแพร่แล้ว** · ข้อมูลนักเรียนรายบุคคลเห็นเฉพาะงานวัดผล/แอดมิน

**เปลี่ยนจากเดิมเพื่อรองรับเว็บ:** `currentEmail_()` และ `alert_()` ใช้ผู้ใช้/ส่งข้อความกลับเว็บเมื่อเป็นคำขอเว็บ ·
`submitJob_()` ทำทันทีเมื่อสั่งจากเว็บ (เว็บรันในนามเจ้าของระบบ) · `Publish.js` แยกเป็น `pubPrepare_()` / `pubCommit_()` / `unlockRound_()`

### ติดตั้งเว็บแอป (ครั้งแรก)

1. `clasp show-authorized-user` ต้องเป็น panth427@kjst.ac.th → `clasp push`
2. Apps Script editor → รัน `webSelfTest` (ต้องขึ้น PBKDF2 PASS และจำนวนบัญชี e-Score) → อนุญาตสิทธิ์ใหม่ (ภายนอก/UrlFetch)
3. เมนู **แอดมิน → ติดตั้ง/ตรวจโครงสร้างระบบ** เพื่อเพิ่ม key ใหม่ในชีต Config (ESCORE_USERS_ID, GOOGLE_CLIENT_ID, SCHOOL_DOMAIN, WEB_APP_URL)
4. Deploy › New deployment › Web app · Execute as: **Me** · Who has access: **Anyone** → คัดลอก URL `/exec` ใส่ `API_URL` ใน `web/config.js`
   (แก้โค้ดครั้งต่อไป: Deploy › Manage deployments › แก้ deployment เดิม › Version: New — URL ไม่เปลี่ยน)
5. สร้าง repo `panth427-KJST/KJST-Exam` แล้ว push โฟลเดอร์นี้ → Settings › Pages › Deploy from branch `main` / root
   หน้าเว็บ: `https://panth427-kjst.github.io/KJST-Exam/web/` (origin เดียวกับ Shield จึงใช้ OAuth Client ID เดิมได้ทันที)
6. ดูหน้าจอโดยไม่เชื่อมระบบ: เปิด `web/index.html?demo=1` (รหัสครู ADMIN / MEASURE / อื่น ๆ = ครู)
