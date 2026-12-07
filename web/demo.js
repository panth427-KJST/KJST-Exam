/* ===== ข้อมูลตัวอย่างสำหรับ ?demo=1 (ไม่มีข้อมูลจริงของนักเรียนหรือครู) =====
 * เปลี่ยนบทบาทในโหมดตัวอย่าง: รหัสครู ADMIN / MEASURE / อื่น ๆ = ครู (รหัสผ่านอะไรก็ได้)
 */
(function () {
  const D = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const now = new Date(); const ty = now.getFullYear(), tm = now.getMonth() + 1, td = now.getDate();
  const plus = n => { const x = new Date(ty, tm - 1, td + n); return D(x.getFullYear(), x.getMonth() + 1, x.getDate()); };
  let role = 'ADMIN';
  const users = {
    ADMIN: { id: 'T001', email: 'admin@kjst.ac.th', name: 'ครูตัวอย่าง แอดมิน', role: 'ADMIN', roleName: 'แอดมิน' },
    MEASURE: { id: 'T002', email: 'measure@kjst.ac.th', name: 'ครูตัวอย่าง งานวัดผล', role: 'MEASURE', roleName: 'งานวัดผล' },
    TEACHER: { id: 'T100', email: 'teacher@kjst.ac.th', name: 'ครูตัวอย่าง ใจดี', role: 'TEACHER', roleName: 'ครู/บุคลากร' },
  };
  const round = { roundId: '2569-T2-FINAL', name: 'สอบปลายภาค 2/2569', type: 'INT', year: '2569', term: '2', examCode: '',
    status: 'DRAFT', statusTh: 'ร่าง', version: 'SCHEDULE v1', createdAt: plus(-20) + ' 09:12', createdBy: 'measure@kjst.ac.th', publishedAt: '', url: '#' };
  const mid = { roundId: '2569-T2-MID', name: 'สอบกลางภาค 2/2569', type: 'INT', year: '2569', term: '2', examCode: '',
    status: 'PUBLISHED', statusTh: 'เผยแพร่แล้ว', version: 'PROCTORS v1', createdAt: plus(-60) + ' 10:00', createdBy: 'measure@kjst.ac.th', publishedAt: plus(-40), url: '#' };
  const ext = { roundId: '2570-ENTRY-M1', name: 'สอบคัดเลือกเข้าศึกษาต่อ ม.1 ปีการศึกษา 2570', type: 'EXT', year: '2570', term: '', examCode: '70',
    status: 'DRAFT', statusTh: 'ร่าง', version: '0', createdAt: plus(-3) + ' 14:30', createdBy: 'admin@kjst.ac.th', publishedAt: '', url: '#' };
  const table = (headers, rows) => ({ sheet: 'ตัวอย่าง', headers, rows, total: rows.length, url: '#' });
  const sched = [];
  [['ม.4', ['ค32102', 'คณิตศาสตร์ 4'], ['ว32102', 'ฟิสิกส์ 2']], ['ม.5', ['ค32202', 'คณิตศาสตร์เพิ่มเติม 4'], ['ว33202', 'ฟิสิกส์ 4']],
    ['ม.6', ['ท33102', 'ภาษาไทย 6'], ['ส33102', 'สังคมศึกษา 6']]].forEach(([lv, a, b]) => {
    sched.push({ examId: lv + '-1', 'ประเภท': 'สอบ', 'วันที่': plus(5), 'ระดับชั้น': lv, 'เริ่ม': '08:30', 'สิ้นสุด': '09:30', 'นาที': 60, 'รหัสวิชา': a[0], 'ชื่อวิชา': a[1], 'ผู้สอบ': 'ทั้งระดับ', 'ห้องเรียน': '', 'หมายเหตุ': '' });
    sched.push({ examId: lv + '-2', 'ประเภท': 'สอบ', 'วันที่': plus(5), 'ระดับชั้น': lv, 'เริ่ม': '10:00', 'สิ้นสุด': '11:30', 'นาที': 90, 'รหัสวิชา': b[0], 'ชื่อวิชา': b[1], 'ผู้สอบ': lv === 'ม.5' ? 'ระบุห้อง' : 'ทั้งระดับ', 'ห้องเรียน': lv === 'ม.5' ? 'ม.5/1-ม.5/3' : '', 'หมายเหตุ': '' });
  });

  const API = {
    loginGoogle: () => ({ session: 'a'.repeat(48), user: users[role] }),
    loginPassword: p => { role = users[String(p.username).toUpperCase()] ? String(p.username).toUpperCase() : 'TEACHER'; return { session: 'a'.repeat(48), user: users[role] }; },
    init: () => ({ user: users[role], app: { name: 'KJST Exam', version: '0.2.0' }, links: role === 'TEACHER' ? {} : { master: '#', rounds: '#', reports: '#' } }),
    myDuties: () => ({ rounds: [
      { roundId: round.roundId, name: round.name, status: 'PUBLISHED', version: 1, publishedAt: plus(-2) + ' 15:40', duties: [
        { date: plus(5), role: 'คุมห้อง', roomNo: '03', roomName: 'ม.4/3', zone: 'อาคาร 2 ชั้น 1', n: 1, start: '08:30', end: '15:30', partners: ['ครูตัวอย่าง สมใจ'] },
        { date: plus(6), role: 'สำรอง', roomNo: '', roomName: '', zone: '', n: '', start: '08:30', end: '15:30', partners: ['ครูตัวอย่าง มานะ'] },
        { date: plus(7), role: 'คุมห้อง', roomNo: '11', roomName: 'ม.5/2', zone: 'อาคาร 3 ชั้น 2', n: 2, start: '08:30', end: '12:00', partners: ['ครูตัวอย่าง ปิติ'] }] },
      { roundId: mid.roundId, name: mid.name, status: 'PUBLISHED', version: 1, publishedAt: plus(-45) + ' 16:02', duties: [
        { date: plus(-38), role: 'คุมห้อง', roomNo: '07', roomName: 'ม.2/4', zone: 'อาคาร 1 ชั้น 2', n: 1, start: '08:30', end: '15:30', partners: ['ครูตัวอย่าง ชูใจ'] }] },
    ] }),
    myStats: () => ({ total: 2.5, avgTotal: 2.31, rounds: [
      { roundId: mid.roundId, name: mid.name, at: plus(-40), avg: 2.31, people: 96, rooms: 2, resv: 1, load: 2.5 }] }),
    schedule: () => ({ rounds: [{ roundId: round.roundId, name: round.name, version: 1 }], roundId: round.roundId, items: sched }),
    seatIndex: () => {
      const day = plus(5);
      return { rounds: [{ roundId: round.roundId, name: round.name, version: 1, at: plus(-2) + ' 15:35' }], roundId: round.roundId, name: round.name, version: 1, at: plus(-2) + ' 15:35',
        days: [day, plus(6)].map(dd => ({ date: dd, layouts: [{ key: 'ทั้งระดับ ม.4,ม.5', slots: [{ start: '08:30', end: '09:30', subjects: [{ code: 'ค32102', name: 'คณิตศาสตร์ 4' }, { code: 'ค32202', name: 'คณิตศาสตร์เพิ่มเติม 4' }] }, { start: '10:00', end: '11:30', subjects: [{ code: 'ว32102', name: 'ฟิสิกส์ 2' }] }],
          rooms: [1, 2, 3, 4].map(i => ({ no: '0' + i, name: 'ม.4/' + i, zone: 'อาคาร 2', n: 30, levels: ['ม.4', 'ม.5'] })) }] })),
        classes: ['ม.4/1', 'ม.4/2', 'ม.5/1', 'ม.5/2'].map(c => ({ cls: c, level: c.slice(0, 3) })) };
    },
    seatRoom: p => {
      const S = window.DEMO_SEATS();
      const seats = S.seats.filter(x => x[8] === p.roomNo).map(x => ({ id: x[1], name: x[2], level: x[3], cls: x[4], no: x[5], row: x[9], pos: x[10], seat: x[12], subjects: ['ค32102'] }));
      seats.pop(); seats.pop();
      return { roundId: round.roundId, layout: p.layout, date: p.date, slots: [{ date: p.date, start: '08:30', end: '09:30' }, { date: p.date, start: '10:00', end: '11:30' }],
        room: { no: p.roomNo, name: 'ม.4/' + Number(p.roomNo), zone: 'อาคาร 2', cols: [6, 6, 6, 6, 6] }, seats, proctors: [{ n: 1, name: 'ครูตัวอย่าง ใจดี' }, { n: 2, name: 'ครูตัวอย่าง สมใจ' }] };
    },
    seatClass: p => ({ roundId: round.roundId, cls: p.cls, layouts: [{ key: 'A', slots: [{ date: plus(5), start: '08:30', end: '09:30', subjects: [{ code: 'ค32102' }] }] }, { key: 'B', slots: [{ date: plus(6), start: '08:30', end: '09:30', subjects: [{ code: 'ว32102' }] }] }],
      students: Array.from({ length: 12 }, (_, i) => ({ id: '0' + (7100 + i), no: i + 1, name: 'นักเรียนตัวอย่าง คนที่ ' + (i + 1),
        seats: { A: { seat: '0' + (1 + (i % 4)) + '-ม.4/' + (1 + (i % 4)) + '-' + String(i + 1).padStart(2, '0'), zone: 'อาคาร 2' }, B: { seat: '1' + (i % 4) + '-ม.5/' + (1 + (i % 3)) + '-' + String(i + 3).padStart(2, '0'), zone: 'อาคาร 3' } } })) }),
    rounds: () => [ext, round, mid],
    round: p => {
      const r = [ext, round, mid].find(x => x.roundId === p.roundId) || round;
      const pubd = r.status === 'PUBLISHED';
      return {
        round: r, settings: { levels: r.type === 'INT' ? 'ม.1,ม.2,ม.3,ม.4,ม.5,ม.6' : '', version: r.version },
        counts: r.type === 'INT' ? { schedule: 36, examinees: 1184, takers: 7104, rooms: 34, layouts: 3, seats: 3552, unavailable: 4, proctorRows: 74 }
          : { schedule: 4, examinees: null, takers: 0, rooms: 0, layouts: 0, seats: 0, unavailable: 0, proctorRows: 0 },
        checks: r.type === 'INT' ? [
          { at: plus(-1) + ' 10:22', step: '⑤ จัดที่นั่งสอบ', level: 'เตือน', item: 'ห้องสอบสุดท้ายมีผู้สอบน้อย', detail: 'ผัง ม.1+ม.4: ห้องสอบที่ 17 มี 15 คน (เกณฑ์ 14)' },
          { at: plus(-1) + ' 10:40', step: '⑦ จัดกรรมการ', level: 'ตรวจ', item: 'กรรมการคู่ซ้ำ', detail: 'T045 + T061 คู่กันใน 2 วัน (ห้อง 05, 12)' }] : [],
        published: { SCHEDULE: pubd || r === round ? { version: 1, at: plus(-2) + ' 15:30', by: 'admin@kjst.ac.th', count: 36 } : null,
          SEATS: pubd ? { version: 1, at: plus(-40), by: 'admin@kjst.ac.th', count: 7104 } : null,
          PROCTORS: pubd ? { version: 1, at: plus(-40), by: 'admin@kjst.ac.th', count: 148 } : null },
        jobs: r === round ? [{ id: 'J2612051030', job: 'IMPORT_STUDENTS', status: 'DONE', by: 'measure@kjst.ac.th', at: plus(-2) + ' 10:30', result: 'นำเข้า 1,184 คน' }] : [],
        sheets: ['Schedule', 'Examinees', 'ExamTakers', 'ExamRooms', 'SeatLayouts', 'RoomPlan', 'Seats', 'Unavailable', 'ProctorAssign', 'ProctorSummary', 'Checks'],
        steps: [['importStudents', '②', 'ดึงรายชื่อนักเรียนเข้ารอบ'], ['buildTakers', '③', 'สร้างรายชื่อผู้เข้าสอบรายวิชา'], ['loadRooms', '④', 'กำหนดห้องสอบของรอบ (ดึงจากคลังห้อง)'],
          ['checkRooms', '④', 'ตรวจห้องสอบของรอบ (ความจุ/ลำดับ)'], ['buildSeats', '⑤', 'จัดที่นั่งสอบ'], ['assignProctors', '⑦', 'จัดกรรมการกำกับห้องสอบ'], ['checkProctors', '⑦', 'ตรวจ/สรุปภาระกรรมการ']]
          .map(([key, no, label]) => ({ key, no, label, block: r.type === 'EXT' && ['importStudents', 'buildTakers', 'buildSeats'].includes(key) ? 'ใช้กับรอบภายในเท่านั้น (รอบภายนอกจะเพิ่มภายหลัง)'
            : pubd && !key.startsWith('check') ? 'รอบอยู่ในสถานะ เผยแพร่แล้ว (แก้ได้เมื่อเป็นร่างหรือกำลังแก้ไข)' : '' })),
      };
    },
    roundSheet: p => p.sheet === 'ExamRooms'
      ? table(['ห้องสอบที่', 'roomId', 'ชื่อห้อง', 'โซน', 'ชั้น', 'ความจุ', 'จำนวนแถว', 'ที่นั่งต่อแถว', 'ใช้', 'หมายเหตุ'],
        Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), 'R' + (101 + i), 'ม.' + (1 + (i % 6)) + '/' + (1 + Math.floor(i / 6)), 'อาคาร ' + (1 + (i % 3)), String(1 + (i % 2)), 35, 6, 6, true, '']))
      : table(['ข้อมูลตัวอย่าง', 'คอลัมน์ 2'], [['ชีต ' + p.sheet, 'ข้อมูลจริงจะแสดงเมื่อเชื่อมต่อระบบ']]),
    createDefaults: () => ({ year: '2569', term: '2', isAdmin: role === 'ADMIN', extYear: '2570' }),
    createRound: p => ({ roundId: (p.form.year || '2569') + '-T' + p.form.term + '-' + p.form.kind, url: '#', name: 'รอบตัวอย่าง' }),
    runStep: p => p.step === 'buildSeats' && !p.confirm ? { needConfirm: true, message: 'ชีต Seats มีผลการจัดเดิมอยู่แล้ว จัดใหม่จะเขียนทับทั้งหมด\nดำเนินการต่อ?' }
      : { done: true, label: 'ขั้นตอนตัวอย่าง', summary: 'จัดที่นั่งสอบรอบ 2569-T2-FINAL แล้ว 3 ผัง\n• ม.1+ม.4: 412 คน ใช้ 12 ห้อง\n• ม.2+ม.5: 380 คน ใช้ 11 ห้อง\n• ม.3+ม.6: 392 คน ใช้ 11 ห้อง', problems: 1, list: [], messages: [] },
    publishPreview: p => ({ roundId: p.roundId, part: p.part, partTh: { SCHEDULE: 'ตารางสอบ', SEATS: 'ที่นั่งสอบ', PROCTORS: 'กรรมการกำกับห้องสอบ' }[p.part], version: 2,
      summary: 'กรรมการ 92 คน · 148 หน้าที่ (คน × วัน)', errors: [], warnings: ['T045 + T061 คู่กันใน 2 วัน'], last: { version: 1, at: plus(-2) + ' 15:30', by: 'admin@kjst.ac.th' } }),
    publish: p => ({ message: 'เผยแพร่ รอบ ' + p.roundId + ' ฉบับที่ 2 แล้ว (ตัวอย่าง)' }),
    unlock: p => ({ message: 'ปลดล็อกรอบ ' + p.roundId + ' แล้ว (ตัวอย่าง)' }),
    adminTask: p => ({ message: 'งาน ' + p.task + ' เสร็จแล้ว (ตัวอย่าง)' }),
    proctorPool: () => table(['teacherId', 'ชื่อ-สกุล', 'กลุ่มสาระ', 'email', 'ประเภท', 'คุมสอบได้', 'เหตุยกเว้น', 'น้ำหนักภาระ (%)'],
      Array.from({ length: 8 }, (_, i) => ['T' + String(100 + i), 'ครูตัวอย่าง คนที่ ' + (i + 1), ['คณิตศาสตร์', 'วิทยาศาสตร์และเทคโนโลยี', 'ภาษาไทย', 'ภาษาต่างประเทศ'][i % 4], 't' + i + '@kjst.ac.th',
        i % 3 ? 'ข้าราชการครู' : 'พนักงานราชการ', i === 5 ? 'N' : 'Y', i === 5 ? 'ลาคลอด' : '', i === 2 ? 50 : ''])),
    proctorStats: () => table(['roundId', 'ชื่อรอบ', 'teacherId', 'ชื่อ-สกุล', 'คุมห้อง (วัน)', 'สำรอง (วัน)', 'ภาระ', 'บันทึกเมื่อ'],
      Array.from({ length: 6 }, (_, i) => [mid.roundId, mid.name, 'T' + (100 + i), 'ครูตัวอย่าง คนที่ ' + (i + 1), 2 + (i % 2), i % 2, 2 + (i % 2) + (i % 2) * 0.5, plus(-40)])),
    users: () => table(['email', 'ชื่อ-สกุล', 'role', 'รอบที่เข้าถึง', 'ใช้งาน', 'หมายเหตุ'], [['admin@kjst.ac.th', 'ครูตัวอย่าง แอดมิน', 'ADMIN', '', 'Y', ''], ['measure@kjst.ac.th', 'ครูตัวอย่าง งานวัดผล', 'MEASURE', '', 'Y', '']]),
    audit: () => [{ at: plus(-1) + ' 10:40', email: 'measure@kjst.ac.th', roundId: round.roundId, action: 'ASSIGN_PROCTORS', detail: 'จัดกรรมการรอบ…' },
      { at: plus(-1) + ' 08:02', email: 'teacher@kjst.ac.th', roundId: '', action: 'WEB_LOGIN', detail: 'google · T100' }],
  };
  window.DEMO_API = async (action, body) => {
    await new Promise(r => setTimeout(r, 250));
    const f = API[action];
    if (!f) throw new Error('โหมดตัวอย่างไม่มีคำสั่ง ' + action);
    return JSON.parse(JSON.stringify(f(body || {})));
  };

  /* ผังที่นั่งตัวอย่าง: 4 ห้อง ม.4 สลับแถว ม.5 */
  window.DEMO_SEATS = () => {
    const day = plus(5);
    const rooms = [1, 2, 3, 4].map(i => ({ no: '0' + i, name: 'ม.4/' + i, cap: 30, cols: [6, 6, 6, 6, 6], zone: 'อาคาร 2' }));
    const seats = [], plan = [];
    let k4 = 0, k5 = 0;
    rooms.forEach(r => {
      let seq = 0;
      for (let c = 1; c <= 5; c++) for (let t = 1; t <= 6; t++) {
        seq++;
        const lv = c % 2 ? 'ม.4' : 'ม.5', n = lv === 'ม.4' ? ++k4 : ++k5;
        const cls = lv + '/' + (1 + Math.floor((n - 1) / 30)), no = ((n - 1) % 30) + 1;
        seats.push([0, (lv === 'ม.4' ? '1' : '2') + String(n).padStart(4, '0'), 'นักเรียนตัวอย่าง ' + lv + ' ' + n, lv, cls, no, lv, '', r.no, c, t, seq, r.no + '-' + r.name + '-' + String(seq).padStart(2, '0')]);
      }
      plan.push([0, r.no, 30, 30, '1-5', 'ม.4 15 · ม.5 15']);
    });
    return { roundId: round.roundId, roundName: round.name + ' (ตัวอย่าง)', generated: plus(0) + ' 09:00',
      layouts: [{ key: 'BASE ม.4+ม.5', type: 'BASE', units: 'ม.4 · ม.5', usedBy: [day + ' 08:30 (ค32102, ค32202)', day + ' 10:00 (ว32102, ว33202)'], count: seats.length, rooms: 4, note: '' }],
      rooms: rooms, plan: plan, seats: seats, subjects: { 'ค32102': 'คณิตศาสตร์ 4', 'ค32202': 'คณิตศาสตร์เพิ่มเติม 4' } };
  };
})();
