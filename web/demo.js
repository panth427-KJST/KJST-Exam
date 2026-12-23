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
  const ex = (d, lv, st, en, code, name, who, rooms, type) => sched.push({ examId: code + d, 'ประเภท': type || 'สอบ', 'วันที่': d, 'ระดับชั้น': lv, 'เริ่ม': st, 'สิ้นสุด': en, 'นาที': 60, 'รหัสวิชา': code, 'ชื่อวิชา': name, 'ผู้สอบ': who || 'ทั้งระดับ', 'ห้องเรียน': rooms || '', 'หมายเหตุ': '' });
  [plus(0), plus(5), plus(6), plus(9)].forEach((d, k) => {
    [['ม.1', 'ค21102', 'คณิตศาสตร์2'], ['ม.2', 'ค22102', 'คณิตศาสตร์4'], ['ม.3', 'ค23102', 'คณิตศาสตร์6'], ['ม.4', 'อ31102', 'ภาษาอังกฤษ2'], ['ม.5', 'อ32102', 'ภาษาอังกฤษ4'], ['ม.6', 'อ33102', 'ภาษาอังกฤษ6']]
      .forEach(([lv, c, n]) => {
        ex(d, lv, '08:30', '09:30', c.replace(/\d$/, String(k + 2)), n);
        if (lv === 'ม.4') { ex(d, lv, '09:40', '10:40', 'ว30201', 'กลศาสตร์1', 'กลุ่มเลือก'); ex(d, lv, '09:40', '10:40', 'ว31202', 'ฟิสิกส์2', 'ระบุห้อง', 'ม.4/1,ม.4/2'); }
        else if (lv === 'ม.5') ex(d, lv, '09:40', '10:40', 'ว32202', 'ฟิสิกส์4', 'ระบุห้อง', 'ม.5/1,ม.5/2');
        else if (lv === 'ม.6') ex(d, lv, '09:40', '10:40', 'ว30205', 'กลศาสตร์ของไหลฯ', 'ห้อง+กลุ่มเลือก', 'ม.6/1,ม.6/2');
        else ex(d, lv, '09:40', '10:40', 'ว2' + lv.slice(-1) + '102', 'วิทยาศาสตร์' + lv.slice(-1));
        ex(d, lv, '10:40', '11:40', '', 'พักรับประทานอาหารกลางวัน', '', '', 'พัก');
        ex(d, lv, '11:40', '12:40', 'ส' + (lv < 'ม.4' ? '2' : '3') + lv.slice(-1) + '102', 'สังคมศึกษา' + lv.slice(-1));
      });
  });


  /* คำขอตัวอย่าง */
  const DT = ['ครูตัวอย่าง มานี', 'ครูตัวอย่าง ปิติ', 'ครูตัวอย่าง ชูใจ', 'ครูตัวอย่าง วีระ', 'ครูตัวอย่าง สมศรี', 'ครูตัวอย่าง มานะ', 'ครูตัวอย่าง ดวงใจ', 'ครูตัวอย่าง สุดา']
    .map((name, k) => ({ id: 'T' + (110 + k), name, group: ['ภาษาไทย', 'คณิตศาสตร์', 'สังคมศึกษา ศาสนาและวัฒนธรรม', 'ศิลปะ', 'ภาษาต่างประเทศ', 'วิทยาศาสตร์และเทคโนโลยี', 'การงานอาชีพ', 'สุขศึกษาและพลศึกษา'][k], type: k === 3 ? 'พนักงานราชการ' : 'ข้าราชการครู' }));
  const RMCK = { [plus(0) + '|01']: { desks: 'ครบ', proctor: 'ครบ', clean: 'สะอาดเรียบร้อยดี', by: 'ครูตัวอย่าง งานวัดผล', at: plus(0) + ' 07:10', ok: true }, [plus(0) + '|02']: { desks: 'ขาด', desksNote: 'ขาด 2 ตัว', proctor: 'ครบ', clean: 'ไม่สะอาด/ไม่เรียบร้อย', cleanNote: 'มีขยะใต้โต๊ะ', by: 'ครูตัวอย่าง งานวัดผล', at: plus(0) + ' 07:15', ok: false } };
  const UNAV = [{ teacherId: 'T113', date: '', reason: 'ลาคลอด', conflict: [] }, { teacherId: 'T111', date: plus(6), reason: 'ไปราชการ อบรมครูแกนนำ', conflict: [plus(6) + ' ห้อง 07'] }];
  const REQS = [
    { id: 'EX69-0001', roundId: round.roundId, roundName: round.name, type: 'official', typeLabel: 'ไปราชการ', teacherId: 'T114', teacher: 'ครูตัวอย่าง สมศรี', dept: 'ภาษาต่างประเทศ', arrangedBy: '',
      reason: 'นำนักเรียนแข่งขันทักษะภาษาอังกฤษระดับเขต', status: 'open', statusLabel: 'รอรับทราบ', createdAt: plus(-1) + ' 15:02', history: [{ at: plus(-1) + ' 15:02', by: 'ครูตัวอย่าง สมศรี', act: 'สร้างคำขอ', note: '' }],
      items: [{ itemId: 'EX69-0001-1', method: 'sub', date: plus(6), role: 'คุมห้อง', roomNo: '07', roomName: 'ม.1/1', n: 1, fromId: 'T114', toId: 'T100', toName: 'ครูตัวอย่าง ใจดี', ack: 'pending' }] },
    { id: 'EX69-0002', roundId: round.roundId, roundName: round.name, type: 'sick', typeLabel: 'ลาป่วย', teacherId: 'T111', teacher: 'ครูตัวอย่าง ปิติ', dept: 'คณิตศาสตร์', arrangedBy: 'ครูตัวอย่าง งานวัดผล',
      reason: 'ผ่าตัดตามนัดแพทย์', status: 'open', statusLabel: 'รอเห็นชอบ', createdAt: plus(-2) + ' 09:10', history: [],
      items: [{ itemId: 'EX69-0002-1', method: 'swap', date: plus(7), role: 'คุมห้อง', roomNo: '11', roomName: 'ม.5/2', n: 1, fromId: 'T111', toId: 'T112', toName: 'ครูตัวอย่าง ชูใจ', swapDate: plus(9), swapRole: 'สำรอง', swapRoomNo: '', swapRoomName: '', swapN: '', ack: 'ack', ackAt: plus(-1) + ' 08:12' }] },
    { id: 'EX69-0003', roundId: round.roundId, roundName: round.name, type: 'personal', typeLabel: 'ลากิจ', teacherId: 'T110', teacher: 'ครูตัวอย่าง มานี', dept: 'ภาษาไทย', arrangedBy: '',
      reason: 'งานมงคลสมรสบุตร', status: 'approved', statusLabel: 'สมบูรณ์', createdAt: plus(-4) + ' 14:20', approvedBy: 'ครูตัวอย่าง งานวัดผล', approvedAt: plus(-3) + ' 13:40', pubVersion: 2, history: [],
      items: [{ itemId: 'EX69-0003-1', method: 'sub', date: plus(6), role: 'คุมห้อง', roomNo: '04', roomName: 'ม.2/1', n: 2, fromId: 'T110', toId: 'T115', toName: 'ครูตัวอย่าง มานะ', ack: 'ack', ackAt: plus(-4) + ' 16:05' }] },
  ];
  const reqView = q => { const me = users[role]; return Object.assign({ approvedBy: '', approvedAt: '', returnNote: '', pubVersion: '', history: [] }, q,
    { mine: q.teacherId === me.id || role !== 'TEACHER' && !!q.arrangedBy, reason: role !== 'TEACHER' || q.teacherId === me.id ? q.reason : '',
      ack: q.items.filter(i => i.ack === 'ack').length + '/' + q.items.length,
      items: q.items.map(i => Object.assign({ methodLabel: i.method === 'swap' ? 'สลับวัน' : 'คุมแทน', forMe: i.toId === me.id, ackAt: '', declineNote: '', declinedBy: '' }, i)) }); };
  const reqAct = (p, fn, ret) => { const q = REQS.find(x => x.id === p.id); fn(q);
    if (q.status === 'open') q.statusLabel = q.items.some(i => i.ack === 'declined') ? 'ต้องจัดใหม่' : q.items.every(i => i.ack === 'ack') ? 'รอเห็นชอบ' : 'รอรับทราบ';
    return ret || { ok: true }; };

  /* ขาดสอบตัวอย่าง */
  const ABS_EX = [[plus(0), '08:30', '09:30', 'อ31102', 'ภาษาอังกฤษ2', 'E1'], [plus(0), '11:40', '12:40', 'ส31102', 'สังคมศึกษา2', 'S1'], [plus(5), '08:30', '09:30', 'ค31102', 'คณิตศาสตร์2', 'M1']];
  const ABS_ST = [1, 2, 3].map(i => ({ id: '0715' + i, name: ['เด็กชายตัวอย่าง ขยันดี', 'เด็กหญิงตัวอย่าง ใจงาม', 'นายตัวอย่าง มาสาย'][i - 1], cls: 'ม.4/' + i, no: i * 3, level: 'ม.4' }));
  const ABS = [{ studentId: '07153', examId: 'E1', reason: 'ป่วย', note: 'ผู้ปกครองแจ้งทางโทรศัพท์', by: 'ครูตัวอย่าง ใจดี', byEmail: 'demo@kjst.ac.th', at: plus(0) + ' 08:45' }];
  const absEx = (s, i) => ABS_EX.map(([d, st, en, c, n, e]) => { const a = ABS.find(x => x.studentId === s.id && x.examId === e);
    return { examId: e, date: d, start: st, end: en, code: c, subject: n, roomNo: '0' + i, roomName: 'ม.4/' + i, seat: '0' + i + '-ม.4/' + i + '-0' + (i * 3), absent: a ? { reason: a.reason, note: a.note, by: a.by, at: a.at } : null }; });
  const API = {
    notice: () => ({ today: plus(0), deadlines: [
      { days: [plus(15), plus(16)], submit: plus(6), pack: plus(9) }, { days: [plus(19)], submit: plus(9), pack: plus(12) },
      { days: [plus(20)], submit: plus(12), pack: plus(13) }, { days: [plus(21)], submit: plus(13), pack: plus(14) }] }),
    loginGoogle: () => ({ session: 'a'.repeat(48), user: users[role] }),
    loginPassword: p => { role = users[String(p.username).toUpperCase()] ? String(p.username).toUpperCase() : 'TEACHER'; return { session: 'a'.repeat(48), user: users[role] }; },
    init: () => ({ user: users[role], app: { name: 'KJST Exam', version: '0.4.0' }, links: role === 'TEACHER' ? {} : { master: '#', rounds: '#', reports: '#' },
      myClasses: ['ม.4/1'],
      pub: [{ roundId: round.roundId, name: round.name, type: 'INT', test: true, days: [plus(5), plus(6), plus(9)],
        deadlines: [
        { days: [plus(15), plus(16)], submit: plus(6), pack: plus(9) },
        { days: [plus(19)], submit: plus(9), pack: plus(12) },
        { days: [plus(20)], submit: plus(12), pack: plus(13) },
        { days: [plus(21)], submit: plus(13), pack: plus(14) },
      ],
      parts: { SCHEDULE: { version: 1, at: plus(-2) + ' 11:59', count: 36 }, SEATS: { version: 2, at: plus(-1) + ' 12:00', count: 7104 }, PROCTORS: { version: 1, at: plus(-1) + ' 13:19', count: 148 } } }] }),
    myDuties: () => ({ rounds: [
      { roundId: round.roundId, name: round.name, status: 'PUBLISHED', version: 1, publishedAt: plus(-2) + ' 15:40', duties: [
        { date: plus(0), role: 'คุมห้อง', roomNo: '03', roomName: 'ม.4/3', zone: 'อาคาร 2 ชั้น 1', n: 1, start: '08:30', end: '15:30', partners: [{ name: 'ครูตัวอย่าง สมใจ', n: 2 }] },
        { date: plus(6), role: 'สำรอง', roomNo: '', roomName: '', zone: '', n: '', start: '08:30', end: '15:30', partners: [{ name: 'ครูตัวอย่าง มานะ', n: '' }] },
        { date: plus(7), role: 'คุมห้อง', roomNo: '11', roomName: 'ม.5/2', zone: 'อาคาร 3 ชั้น 2', n: 2, start: '08:30', end: '12:00', partners: [{ name: 'ครูตัวอย่าง ปิติ', n: 1 }] }] },
      { roundId: mid.roundId, name: mid.name, status: 'PUBLISHED', version: 1, publishedAt: plus(-45) + ' 16:02', duties: [
        { date: plus(-38), role: 'คุมห้อง', roomNo: '07', roomName: 'ม.2/4', zone: 'อาคาร 1 ชั้น 2', n: 1, start: '08:30', end: '15:30', partners: [{ name: 'ครูตัวอย่าง ชูใจ', n: 2 }] }] },
    ] }),
    myStats: () => ({ total: 5, avgTotal: 4.62, rounds: [
      { roundId: round.roundId, name: round.name, at: plus(-1), avg: 2.31, people: 62, rooms: 2, resv: 1, load: 2.5 },
      { roundId: mid.roundId, name: mid.name, at: plus(-40), avg: 2.31, people: 96, rooms: 2, resv: 1, load: 2.5 }] }),
    schedule: () => ({ rounds: [{ roundId: round.roundId, name: round.name, version: 1 }], roundId: round.roundId, items: sched }),
    seatIndex: () => {
      const rooms = n0 => [1, 2, 3, 4].map(i => ({ no: String(n0 + i).padStart(2, '0'), name: 'ม.4/' + i, zone: 'ชั้น 1 ซ้าย', n: 30, levels: ['ม.4', 'ม.5'] }));
      const days = [plus(0), plus(5), plus(6), plus(9)].map(dd => ({ date: dd, layouts: [
        { key: 'ทั้งระดับ ม.4,ม.5,ม.6', rooms: rooms(0), slots: [{ start: '08:30', end: '09:30', subjects: [{ code: 'อ31102', name: 'ภาษาอังกฤษ2' }] }, { start: '11:40', end: '12:40', subjects: [{ code: 'ส31102', name: 'สังคมศึกษา2' }] }] },
        { key: 'ช่วง ' + dd + ' 09:40', rooms: rooms(0).slice(0, 3).map(r => Object.assign({}, r, { n: 26 })), slots: [{ start: '09:40', end: '10:40', subjects: [{ code: 'ว31202', name: 'ฟิสิกส์2' }] }] }] }));
      return { rounds: [{ roundId: round.roundId, name: round.name, version: 2, at: plus(-1) + ' 12:00' }], roundId: round.roundId, name: round.name, version: 2, at: plus(-1) + ' 12:00',
        mine: { [plus(0)]: '03' }, days,
        classes: ['ม.4/1', 'ม.4/2', 'ม.4/3', 'ม.5/1', 'ม.5/2', 'ม.6/1'].map(c => ({ cls: c, level: c.slice(0, 3) })) };
    },
    seatRoom: p => {
      const S = window.DEMO_SEATS();
      const seats = S.seats.filter(x => x[8] === p.roomNo).map(x => ({ id: x[1], name: x[2], level: x[3], cls: x[4], no: x[5], row: x[9], pos: x[10], seat: x[12], subjects: [x[3] === 'ม.4' ? 'อ31102' : 'อ32102'] }));
      seats.pop(); seats.pop();
      return { roundId: round.roundId, layout: p.layout, date: p.date, subjects: { 'อ31102': 'ภาษาอังกฤษ2', 'อ32102': 'ภาษาอังกฤษ4' }, slots: [{ date: p.date, start: '08:30', end: '09:30' }, { date: p.date, start: '10:00', end: '11:30' }],
        room: { no: p.roomNo, name: 'ม.4/' + Number(p.roomNo), zone: 'อาคาร 2', cols: [6, 6, 6, 6, 6] }, seats, proctors: [{ n: 1, name: 'ครูตัวอย่าง ใจดี' }, { n: 2, name: 'ครูตัวอย่าง สมใจ' }] };
    },
    seatClass: p => {
      const exams = [[plus(0), '08:30', 'อ31102'], [plus(0), '09:40', 'ว31202'], [plus(0), '11:40', 'ส31102'], [plus(5), '08:30', 'ค31102'], [plus(6), '08:30', 'ว31102']]
        .map(([d, st, c]) => ({ key: d + '|' + st + '|' + c, date: d, start: st, end: '', code: c, name: '',
          layout: c === 'ว31202' ? 'ช่วง ' + d + ' ' + st : 'ทั้งระดับ ม.4,ม.5,ม.6', base: c !== 'ว31202' }));
      const students = Array.from({ length: 14 }, (_, i) => { const seats = {};
        exams.forEach((e, k) => { seats[e.key] = { seat: '0' + (1 + (i % 4)) + '-ม.4/' + (1 + (i % 4)) + '-' + String(i + 1 + (e.base ? 0 : k)).padStart(2, '0'), roomNo: '0' + (1 + (i % 4)), roomName: 'ม.4/' + (1 + (i % 4)), zone: 'ชั้น 1 ซ้าย', changed: i === 2 && k === 1 }; });
        return { id: '0' + (7100 + i), no: i + 1, name: 'นักเรียนตัวอย่าง คนที่ ' + (i + 1), seats }; });
      return { roundId: round.roundId, cls: p.cls, version: 2, exams, students,
        changes: [{ id: '07102', no: 3, name: 'นักเรียนตัวอย่าง คนที่ 3', code: 'ว31202', date: plus(0), start: '09:40', type: 'ย้ายที่นั่ง', from: '01-ม.4/1-03', to: '02-ม.4/2-11' }] };
    },
    seatSearch: p => ({ q: p.q, total: 2, students: [1, 2].map(i => ({ id: '0715' + i, name: 'นักเรียนตัวอย่าง ' + p.q + ' ' + i, cls: 'ม.4/' + i, no: i * 3, level: 'ม.4',
      exams: [[plus(0), '08:30', 'อ31102', 'ภาษาอังกฤษ2'], [plus(0), '11:40', 'ส31102', 'สังคมศึกษา2'], [plus(5), '08:30', 'ค31102', 'คณิตศาสตร์2']]
        .map(([d, st, c, n]) => ({ date: d, start: st, end: '', code: c, subject: n, seat: '0' + i + '-ม.4/' + i + '-0' + (i * 3), roomNo: '0' + i, roomName: 'ม.4/' + i, zone: 'ชั้น 1 ซ้าย' })) })) }),
    board: () => ({ roundId: round.roundId, version: 1, days: [plus(0), plus(5), plus(6), plus(9)].map(d => ({ date: d,
      reserves: ['ครูตัวอย่าง สำรองหนึ่ง', 'ครูตัวอย่าง สำรองสอง'],
      rooms: Array.from({ length: 12 }, (_, i) => ({ no: String(i + 1).padStart(2, '0'), name: 'ม.' + (1 + (i % 6)) + '/' + (1 + Math.floor(i / 6)), zone: 'ชั้น ' + (1 + Math.floor(i / 6)) + ' ซ้าย',
        start: '08:30', end: '12:40', p1: 'ครูตัวอย่าง ก' + (i + 1), p2: i === 2 ? 'ครูตัวอย่าง ใจดี' : 'ครูตัวอย่าง ข' + (i + 1) })) })) }),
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

    /* ---------- คำขอคุมสอบแทน (ตัวอย่างในหน่วยความจำ) ---------- */
    reqList: () => { const me = users[role]; const mine = id => id === me.id; const staff = role !== 'TEACHER';
      const list = REQS.filter(q => staff || mine(q.teacherId) || q.items.some(i => mine(i.toId))).map(q => reqView(q)).reverse();
      return { list, staff, approver: role === 'ADMIN' || role === 'MEASURE', myIds: [me.id] }; },
    reqGet: p => { const q = REQS.find(x => x.id === p.id); if (!q) throw new Error('ไม่พบคำขอ ' + p.id); return Object.assign(reqView(q), { staff: role !== 'TEACHER', approver: role !== 'TEACHER' }); },
    reqTeachers: () => DT.map(t => ({ id: t.id, name: t.name, group: t.group, days: 2 })),
    reqDuties: p => { const id = p.teacherId || users[role].id; const t = DT.find(x => x.id === id) || { id, name: users[role].name, group: 'วิทยาศาสตร์และเทคโนโลยี' };
      const ds = [[plus(0), '03', 'ม.4/3', 1], [plus(6), '', '', ''], [plus(7), '11', 'ม.5/2', 2]];
      return { teacherId: id, name: t.name, group: t.group, total: 4.5, minDate: plus(1), staff: role !== 'TEACHER', types: { official: 'ไปราชการ', personal: 'ลากิจ', sick: 'ลาป่วย', mission: 'ติดภารกิจอื่น' },
        duties: ds.map(([date, roomNo, roomName, n]) => ({ date, role: roomNo ? 'คุมห้อง' : 'สำรอง', roomNo, roomName, n, partner: 'ครูตัวอย่าง สมใจ',
          locked: (REQS.find(q => ['open', 'returned'].includes(q.status) && q.teacherId === id && q.items.some(i => i.date === date)) || {}).id || '',
          tooLate: role === 'TEACHER' && date < plus(1), past: date < plus(0) })) }; },
    reqCandidates: p => ({ method: p.method, duty: {}, list: DT.map((t, k) => ({ id: t.id, name: t.name, group: t.group, type: t.type, total: [1, 1.5, 2, 2, 2.5, 3, 3.5, 4][k],
        days: 1 + (k % 3), ok: k !== 3 && k !== 6, why: k === 3 ? (p.method === 'swap' ? 'ผู้ขอมีหน้าที่ในวันนั้นแล้ว' : 'เป็นกรรมการคนที่ 1 ไม่ได้ (ต้องเป็นข้าราชการครู)') : k === 6 ? 'แจ้งไม่ว่าง (ลาพักผ่อน)' : '',
        swapDate: p.method === 'swap' ? plus(9 + (k % 2)) : undefined, gets: p.method === 'swap' ? { role: 'คุมห้อง', roomNo: '0' + (k + 2), roomName: 'ม.3/' + (k + 1), n: 2 } : undefined }))
        .sort((a, b) => (b.ok - a.ok) || (a.total - b.total)) }),
    reqCreate: p => { const id = 'EX69-' + String(REQS.length + 1).padStart(4, '0'); const t = DT.find(x => x.id === p.teacherId) || { id: users[role].id, name: users[role].name, group: 'วิทยาศาสตร์และเทคโนโลยี' };
      const cands = {}; DT.forEach(x => { cands[x.id] = x.name; });
      REQS.push({ id, roundId: round.roundId, roundName: round.name, type: p.type, typeLabel: { official: 'ไปราชการ', personal: 'ลากิจ', sick: 'ลาป่วย', mission: 'ติดภารกิจอื่น' }[p.type],
        teacherId: t.id, teacher: t.name, dept: t.group, arrangedBy: t.id === users[role].id ? '' : users[role].name, reason: p.reason, status: 'open', statusLabel: 'รอรับทราบ', createdAt: plus(0) + ' 10:15',
        history: [{ at: plus(0) + ' 10:15', by: users[role].name, act: 'สร้างคำขอ', note: '' }],
        items: p.items.map((it, k) => ({ itemId: id + '-' + (k + 1), method: it.method, date: it.date, role: 'คุมห้อง', roomNo: '11', roomName: 'ม.5/2', n: 2, fromId: t.id, toId: it.toId, toName: cands[it.toId] || it.toId,
          swapDate: it.swapDate, swapRole: 'คุมห้อง', swapRoomNo: '05', swapRoomName: 'ม.3/4', swapN: 2, ack: 'pending' })) });
      return { id }; },
    reqAck: p => reqAct(p, q => { const i = q.items.find(x => x.itemId === p.itemId); i.ack = 'ack'; i.ackAt = plus(0) + ' 11:02'; }),
    reqDecline: p => reqAct(p, q => { const i = q.items.find(x => x.itemId === p.itemId); i.ack = 'declined'; i.declineNote = p.note; i.declinedBy = users[role].name; }),
    reqRearrange: p => reqAct(p, q => { const i = q.items.find(x => x.itemId === p.itemId); const t = DT.find(x => x.id === p.toId); Object.assign(i, { toId: p.toId, toName: t ? t.name : p.toId, method: p.method, swapDate: p.swapDate, ack: 'pending', declineNote: '' }); }),
    reqApprove: p => reqAct(p, q => { q.status = 'approved'; q.statusLabel = 'สมบูรณ์'; q.approvedBy = users[role].name; q.approvedAt = plus(0) + ' 13:40'; q.pubVersion = 2; }, { version: 2 }),
    reqReturn: p => reqAct(p, q => { q.status = 'returned'; q.statusLabel = 'ส่งกลับแก้ไข'; q.returnNote = p.note; }),
    reqResubmit: p => reqAct(p, q => { q.status = 'open'; q.returnNote = ''; }),
    reqCancel: p => reqAct(p, q => { q.status = 'cancelled'; q.statusLabel = 'ยกเลิก'; }, { version: '' }),
    reqPrint: p => Object.assign(reqView(REQS.find(x => x.id === p.id)), { school: 'โรงเรียนกาญจนาภิเษกวิทยาลัย สุราษฎร์ธานี', term: '2', year: '2569',
      times: { [plus(6)]: '08:30–15:30', [plus(7)]: '08:30–12:00' },
      signers: { head: { name: 'นายคเชนทร์ สายเส็น', title: 'หัวหน้างานวัดผลและประเมินผล' }, deputy: { name: 'นางอรสา พรมโยชน์', title: 'รองผู้อำนวยการกลุ่มบริหารงานวิชาการ' },
        director: { name: 'นายบรรชา ช่อสุวรรณ', title: 'ผู้อำนวยการโรงเรียนกาญจนาภิเษกวิทยาลัย สุราษฎร์ธานี' } } }),
    unavList: p => ({ roundId: p.roundId, roundName: round.name, status: 'PUBLISHED', proctorsPublished: p.roundId === mid.roundId, days: [plus(5), plus(6), plus(9)],
      teachers: DT.concat([{ id: 'T100', name: 'ครูตัวอย่าง ใจดี', group: 'วิทยาศาสตร์และเทคโนโลยี' }]).sort((a, b) => a.name.localeCompare(b.name, 'th')),
      rows: UNAV.map(u => Object.assign({ name: (DT.find(t => t.id === u.teacherId) || { name: 'ครูตัวอย่าง ใจดี' }).name }, u)) }),
    unavAdd: p => { let n = 0; (p.dates.length ? p.dates : ['']).forEach(d => p.teacherIds.forEach(id => { if (!UNAV.some(u => u.teacherId === id && u.date === d)) { UNAV.push({ teacherId: id, date: d, reason: p.reason, conflict: [] }); n++; } })); return { added: n }; },
    unavDelete: p => { const k = p.items[0]; const i = UNAV.findIndex(u => u.teacherId === k.teacherId && u.date === k.date); if (i >= 0) UNAV.splice(i, 1); return { deleted: i >= 0 ? 1 : 0 }; },
    absLookup: p => { const q = String(p.q).replace(/\s+/g, ''); const list = ABS_ST.map((s, k) => Object.assign({}, s, { exams: absEx(s, k + 1) })).filter(s => s.id.includes(q) || s.name.replace(/\s+/g, '').includes(q) || q.length <= 2);
      return { q: p.q, total: list.length, students: list, reasons: ['ป่วย', 'ลากิจ', 'ไปราชการ / กิจกรรมของโรงเรียน', 'ไม่ทราบสาเหตุ', 'อื่น ๆ'] }; },
    absSave: p => { let a = 0; p.examIds.forEach(e => { const o = ABS.find(x => x.studentId === p.studentId && x.examId === e); const v = { studentId: p.studentId, examId: e, reason: p.reason, note: p.note, by: users[role].name, at: plus(0) + ' 09:10' }; if (o) Object.assign(o, v); else { ABS.push(v); a++; } }); return { added: a, updated: p.examIds.length - a }; },
    absDelete: p => { const i = ABS.findIndex(x => x.studentId === p.studentId && x.examId === p.examId); if (i >= 0) ABS.splice(i, 1); return { ok: true }; },
    absReport: p => { const days = [plus(0), plus(5)]; const date = days.includes(p.date) ? p.date : days[0];
      const ex = ABS_EX.filter(x => x[0] === date).map(([d, st, en, c, n, e]) => { const ab = ABS.filter(a => a.examId === e).length; const total = 412;
        return { examId: e, code: c, subject: n, start: st, end: en, total, absent: ab, present: total - ab, levels: ['ม.4'], rooms: [1, 2, 3].map(i => ({ roomNo: '0' + i, roomName: 'ม.4/' + i, total: 30, absent: ABS.filter(a => a.examId === e && a.studentId === '0715' + i).length })) }; });
      const list = ABS.filter(a => ABS_EX.find(x => x[5] === a.examId)[0] === date).map(a => { const x = ABS_EX.find(y => y[5] === a.examId), k = Number(a.studentId.slice(-1)), s = ABS_ST[k - 1];
        return Object.assign({}, a, { name: s.name, cls: s.cls, no: s.no, level: 'ม.4', code: x[3], subject: x[4], start: x[1], end: x[2], roomNo: '0' + k, roomName: s.cls, seat: '0' + k + '-' + s.cls + '-0' + s.no }); });
      const sum = ex.reduce((o, g) => { o.total += g.total; o.absent += g.absent; return o; }, { total: 0, absent: 0 }); sum.present = sum.total - sum.absent; sum.students = 412; sum.absentStudents = new Set(list.map(a => a.studentId)).size;
      return { roundId: round.roundId, date, days, exams: ex, list, sum, staff: role !== 'TEACHER' }; },
    rooms: p => { const days = [plus(0), plus(5), plus(6)]; const zones = ['อาคาร 1 ชั้น 1', 'อาคาร 1 ชั้น 2', 'อาคาร 3'];
      return { roundId: p.roundId, roundName: round.name, days, zones, opts: { desks: ['ครบ', 'ขาด', 'เกิน'], proctor: ['ครบ', 'ขาด', 'เกิน'], clean: ['สะอาดเรียบร้อยดี', 'ไม่สะอาด/ไม่เรียบร้อย'] }, staff: role !== 'TEACHER',
        rooms: Array.from({ length: 10 }, (_, i) => ({ no: String(i + 1).padStart(2, '0'), roomId: 'R' + i, name: 'ม.' + (1 + i % 6) + '/' + (1 + Math.floor(i / 6)), zone: zones[Math.floor(i / 4)], floor: String(1 + Math.floor(i / 4)),
          capacity: 30 + (i % 3) * 5, rows: 6, perRow: 5, note: i === 3 ? 'ห้องปรับอากาศ' : '', maxN: 30,
          days: days.slice(0, i === 9 ? 1 : 3).map((d, k) => ({ date: d, start: '08:30', end: k ? '12:40' : '15:30', n: 28 + (i % 4) * 2, sessions: k ? 3 : 5, levels: ['ม.' + (1 + i % 6)], classes: ['ม.' + (1 + i % 6) + '/1', 'ม.' + (1 + i % 6) + '/2'],
            proctors: ['ครูตัวอย่าง ก' + i, 'ครูตัวอย่าง ข' + i], check: RMCK[d + '|' + String(i + 1).padStart(2, '0')] || null })) })) }; },
    roomCheckSave: p => { const ok = p.desks === 'ครบ' && p.proctor === 'ครบ' && p.clean === 'สะอาดเรียบร้อยดี'; RMCK[p.date + '|' + p.roomNo] = { desks: p.desks, desksNote: p.desksNote, proctor: p.proctor, proctorNote: p.proctorNote, clean: p.clean, cleanNote: p.cleanNote, note: p.note, by: users[role].name, at: plus(0) + ' 07:40', ok }; return { ok: true }; },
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
