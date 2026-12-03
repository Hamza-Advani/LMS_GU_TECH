// API end-to-end tests against a backend started with DEV_FIXTURES=true (local fixtures database, NOT Supabase).
// Start from a clean database:  cd backend && npm run reset:fixtures && npm run build && npm run start:fixtures
// Then:  cd e2e && npm test        (BASE defaults to http://localhost:4000)
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://localhost:4000';
const D = 'gutech-sample.example.com';
const STUDENT = { identifier: 'GU-SAMPLE-001', password: 'FixtureStudent#2024' };
const STUDENT2 = { identifier: 'GU-SAMPLE-002', password: 'FixtureStudent#2024' };
const ADMIN = { identifier: `sara.imran@${D}`, password: 'FixtureAdmin#2024x' };
const TEACHER = { identifier: `omar.siddiqui@${D}`, password: 'FixtureTeacher#2024' }; // teaches CS-101, CS-102
const TEACHER2 = { identifier: `farah.nadeem@${D}`, password: 'FixtureTeacher#2024' }; // teaches MT-102, PH-101
const tok = {};
const call = async (method, path, { token, body } = {}) => {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && !['GET', 'HEAD'].includes(method) ? JSON.stringify(body) : undefined });
  const text = await r.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
};
const login = async c => (await call('POST', '/api/auth/login', { body: c })).json.access_token;
const stamp = Date.now().toString(36).toUpperCase();
const byCode = (list, code) => list.find(c => c.code === code);
const future = days => new Date(Date.now() + days * 864e5).toISOString();

before(async () => {
  assert.equal((await call('GET', '/health')).status, 200);
  const meta = (await call('GET', '/api/meta')).json;
  assert.equal(meta.devFixtures, true, 'start the backend with DEV_FIXTURES=true');
  assert.equal(meta.demoAccounts, undefined, 'no demo-account shortcuts are exposed by the API');
  for (const [k, c] of Object.entries({ s: STUDENT, s2: STUDENT2, a: ADMIN, t: TEACHER, t2: TEACHER2 })) { tok[k] = await login(c); assert.ok(tok[k], `${k} must log in`); }
});

// ------------------------------------------------------------ authentication
const viewAs = (token, role) => ({ token, headers: { 'x-view-as': role } });
const callAs = async (method, path, token, role) => { const r = await fetch(BASE + path, { method, headers: { authorization: 'Bearer ' + token, ...(role ? { 'x-view-as': role } : {}) } }); return { status: r.status, json: await r.json().catch(() => null) }; };
test('role preview: allow-listed admin can act as teacher and student; everyone else cannot', async () => {
  const me = (await callAs('GET', '/api/users/me', tok.a)).json; assert.equal(me.can_switch, true); assert.equal(me.role, 'admin');
  const asT = (await callAs('GET', '/api/users/me', tok.a, 'teacher')).json; assert.equal(asT.role, 'teacher'); assert.equal(asT.real_role, 'admin');
  assert.equal((await callAs('GET', '/api/dashboard/teacher', tok.a, 'teacher')).status, 200, 'teacher dashboard while previewing teacher');
  assert.equal((await callAs('GET', '/api/dashboard/admin', tok.a, 'teacher')).status, 403, 'admin-only endpoint blocked while previewing teacher');
  assert.equal((await callAs('GET', '/api/dashboard', tok.a, 'student')).status, 200, 'student dashboard while previewing student');
  assert.equal((await callAs('GET', '/api/dashboard/admin', tok.a, 'student')).status, 403);
  assert.equal((await callAs('GET', '/api/dashboard/admin', tok.a)).status, 200, 'without the header the admin is an admin again');
  // a teacher or student sending the header gains nothing
  assert.equal((await callAs('GET', '/api/dashboard/admin', tok.t, 'admin')).status, 403);
  assert.equal((await callAs('GET', '/api/admin/students', tok.s, 'admin')).status, 403);
  assert.equal((await callAs('GET', '/api/users/me', tok.t, 'admin')).json.role, 'teacher');
  assert.equal((await callAs('GET', '/api/users/me', tok.s, 'teacher')).json.can_switch, false);
});
test('forgot password: always the same neutral answer for unknown accounts; never claims a bad request worked', async () => {
  const known = await call('POST', '/api/auth/forgot', { body: { identifier: ADMIN.identifier } });
  const unknown = await call('POST', '/api/auth/forgot', { body: { identifier: 'nobody.at.all@example.com' } });
  assert.equal(known.status, 200); assert.equal(unknown.status, 200); assert.equal(known.json.message, unknown.json.message);
  assert.equal((await call('POST', '/api/auth/forgot', { body: {} })).status === 200, true, 'invalid input gets the same neutral reply (no enumeration)');
});

test('login: invalid credentials give one generic error (no account enumeration)', async () => {
  const wrong = await call('POST', '/api/auth/login', { body: { identifier: STUDENT.identifier, password: 'nope-nope-nope' } });
  const unknown = await call('POST', '/api/auth/login', { body: { identifier: 'NOPE-0000-999', password: 'nope-nope-nope' } });
  assert.equal(wrong.status, 401); assert.equal(unknown.status, 401); assert.equal(wrong.json.message, unknown.json.message);
  assert.equal((await call('POST', '/api/auth/login', { body: { identifier: 'x' } })).status, 400);
});
test('forgot password responds identically for known and unknown accounts', async () => {
  const a = await call('POST', '/api/auth/forgot', { body: { identifier: STUDENT.identifier } });
  const b = await call('POST', '/api/auth/forgot', { body: { identifier: 'NOPE-0000-999' } });
  assert.equal(a.status, 200); assert.deepEqual(a.json, b.json);
});
test('protected: no token / bad token rejected', async () => {
  assert.equal((await call('GET', '/api/dashboard')).status, 401);
  assert.equal((await call('GET', '/api/dashboard', { token: 'garbage.token.value' })).status, 401);
});

// ------------------------------------------------------------ dashboards (fresh database assumed)
test('student dashboard: real data, 5 courses / 14 credit hours, next class, activity', async () => {
  const me = (await call('GET', '/api/users/me', { token: tok.s })).json;
  assert.equal(me.roll_number, 'GU-SAMPLE-001'); assert.equal(me.role, 'student'); assert.equal(me.is_sample, true);
  const d = (await call('GET', '/api/dashboard', { token: tok.s })).json;
  assert.equal(d.totals.courses, 5); assert.equal(d.totals.creditHours, 14);
  assert.ok(d.attendance.total > 50 && d.attendance.percentage > 0 && d.attendance.percentage <= 100);
  assert.ok(d.nextClass?.title); assert.ok(d.announcements.length >= 1 && d.recentActivity.length >= 1);
  assert.ok(!d.announcements.some(a => /scheduled/i.test(a.title)), 'scheduled announcements stay hidden until their publish time');
});
test('teacher dashboard: own courses, students, attendance tasks, grading queue', async () => {
  const d = (await call('GET', '/api/dashboard/teacher', { token: tok.t })).json;
  assert.deepEqual(d.courses.map(c => c.code).sort(), ['CS-101', 'CS-102']); assert.equal(d.totalStudents, 8);
  assert.ok(d.pendingGrading.count >= 1 && d.pendingGrading.items[0].student);
  assert.ok(Array.isArray(d.attendanceTasks) && Array.isArray(d.todaySchedule) && Array.isArray(d.upcomingDeadlines));
  assert.equal((await call('GET', '/api/dashboard/teacher', { token: tok.s })).status, 403);
});
test('admin dashboard: real totals, 14-day attendance, pending tasks; students/teachers blocked', async () => {
  const d = (await call('GET', '/api/dashboard/admin', { token: tok.a })).json;
  assert.deepEqual([d.totals.students, d.totals.teachers, d.totals.courses], [8, 3, 5]);
  assert.equal(d.attendance.days.length, 14); assert.ok(d.pendingTasks.some(t => t.key === 'unpublished-results' && t.count === 8));
  assert.equal(d.enrolmentByCourse.length, 5);
  for (const t of [tok.s, tok.t]) assert.equal((await call('GET', '/api/dashboard/admin', { token: t })).status, 403);
});

// ------------------------------------------------------------ student modules
test('courses: instructor, credit hours, progress; overview has attendance/marks/result', async () => {
  const cs = (await call('GET', '/api/courses', { token: tok.s })).json;
  assert.deepEqual(cs.map(c => c.code).sort(), ['CS-101', 'CS-102', 'HU-101', 'MT-102', 'PH-101']);
  assert.ok(cs.every(c => c.instructor && c.credit_hours > 0 && c.teacher_id === undefined && c.progress));
  const ov = (await call('GET', `/api/courses/${byCode(cs, 'CS-101').id}/overview`, { token: tok.s })).json;
  assert.ok(ov.slots.length >= 3 && ov.marks.length === 3 && ov.attendance.total > 0 && ov.result.grade);
});
test('timetable matches dashboard classes today (Asia/Karachi)', async () => {
  const tt = (await call('GET', '/api/timetable', { token: tok.s })).json;
  const dow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Karachi' })).getDay();
  const d = (await call('GET', '/api/dashboard', { token: tok.s })).json;
  assert.equal(d.classesToday.length, tt.filter(s => s.day_of_week === dow).length);
  assert.ok(tt.every(s => s.instructor));
});
test('results: only PUBLISHED marks are visible; weighted, graded, GPA', async () => {
  const r = (await call('GET', '/api/results', { token: tok.s })).json;
  assert.equal(r.courses.length, 5); assert.ok(r.gpa > 0 && r.gpa <= 4);
  const hu = r.courses.find(c => c.course.code === 'HU-101'); assert.equal(hu.items.length, 2, 'unpublished HU-101 midterm is hidden');
  assert.ok(!hu.items.some(i => i.assessment === 'Midterm Exam'));
  const raw = (await call('GET', '/api/marks', { token: tok.s })).json; // legacy list endpoint is RLS-filtered too
  assert.ok(!raw.some(m => m.assessment === 'Midterm Exam' && m.courses?.title === 'English'));
});
test('students are isolated: only own attendance and results', async () => {
  const mine = (await call('GET', '/api/attendance', { token: tok.s })).json, theirs = (await call('GET', '/api/attendance', { token: tok.s2 })).json;
  assert.notDeepEqual(mine.history.map(h => h.id), theirs.history.map(h => h.id));
  assert.equal((await call('GET', '/api/results', { token: tok.s2 })).json.courses.length, 5);
});

// ------------------------------------------------------------ permissions
test('permissions: student cannot use any staff/admin operation', async () => {
  const course = (await call('GET', '/api/courses', { token: tok.s })).json[0];
  const st2 = (await call('GET', '/api/admin/students', { token: tok.a })).json[1];
  for (const [m, p, b] of [
    ['GET', '/api/admin/students'], ['POST', '/api/admin/students', {}], ['GET', '/api/admin/teachers'], ['POST', '/api/admin/teachers', {}], ['GET', '/api/admin/sample-accounts'], ['DELETE', '/api/admin/sample-accounts', { confirm: 'REMOVE SAMPLE ACCOUNTS' }],
    ['GET', '/api/admin/activity'], ['POST', '/api/courses', { code: 'X-1', title: 'Nope' }], ['DELETE', `/api/courses/${course.id}`], ['POST', '/api/admin/events', {}], ['POST', '/api/admin/exams', {}],
    ['POST', '/api/timetable', { course_id: course.id, day_of_week: 1, start_time: '10:00', end_time: '11:00' }],
    ['POST', '/api/attendance', { course_id: course.id, attended_on: '2026-01-01', records: [{ student_id: st2.id, status: 'present' }] }],
    ['POST', '/api/results', { student_id: st2.id, course_id: course.id, assessment: 'Hack', score: 1, max_score: 1 }], ['POST', '/api/results/bulk', {}], ['POST', '/api/results/publish', {}],
    ['POST', '/api/assignments', { course_id: course.id, title: 'Nope', max_marks: 5 }], ['POST', '/api/announcements', { title: 'Nope', body: 'Nope', is_global: true }], ['GET', '/api/teacher/submissions'], ['GET', `/api/courses/${course.id}/analytics`], ['DELETE', '/api/enrollments', {}],
  ]) assert.equal((await call(m, p, { token: tok.s, body: b })).status, 403, `${m} ${p}`);
});
test('permissions: profile edits are limited; no role/identity escalation', async () => {
  const bad = await call('PATCH', '/api/users/me', { token: tok.s, body: { full_name: 'Hacker', role: 'admin', roll_number: 'X-1' } }); assert.equal(bad.status, 400);
  assert.equal((await call('PATCH', '/api/users/me', { token: tok.s, body: { role: 'admin' } })).status, 400);
  const ok = await call('PATCH', '/api/users/me', { token: tok.s, body: { phone: '+92 300 1234567' } }); assert.equal(ok.status, 200); assert.equal(ok.json.phone, '+92 300 1234567');
  assert.equal((await call('PATCH', '/api/users/me', { token: tok.s, body: { phone: 'call me!' } })).status, 400);
  const me = (await call('GET', '/api/users/me', { token: tok.s })).json; assert.equal(me.role, 'student'); assert.equal(me.roll_number, 'GU-SAMPLE-001'); assert.equal(me.full_name, 'Hira Malik');
  const t = await call('PATCH', '/api/users/me', { token: tok.t, body: { department: 'School of Technology', phone: '021 1234567' } }); assert.equal(t.status, 200);
});
test('permissions: teacher limited to own courses and cannot reach admin features', async () => {
  assert.deepEqual((await call('GET', '/api/courses', { token: tok.t })).json.map(c => c.code).sort(), ['CS-101', 'CS-102']);
  const other = byCode((await call('GET', '/api/courses', { token: tok.a })).json, 'MT-102');
  const st = (await call('GET', '/api/admin/students', { token: tok.a })).json[0];
  assert.ok([400, 403].includes((await call('POST', '/api/results', { token: tok.t, body: { student_id: st.id, course_id: other.id, assessment: 'Not mine', score: 1, max_score: 2 } })).status));
  assert.ok([400, 403].includes((await call('POST', '/api/results/bulk', { token: tok.t, body: { course_id: other.id, assessment: 'Not mine', max_score: 5, records: [{ student_id: st.id, score: 1 }] } })).status));
  assert.equal((await call('GET', `/api/courses/${other.id}/analytics`, { token: tok.t })).status, 404);
  for (const [m, p] of [['GET', '/api/admin/students'], ['GET', '/api/admin/sample-accounts'], ['GET', '/api/dashboard/admin'], ['GET', '/api/admin/activity'], ['POST', '/api/courses']]) assert.equal((await call(m, p, { token: tok.t, body: {} })).status, 403, `${m} ${p}`);
});

// ------------------------------------------------------------ workflows
test('WORKFLOW course: admin creates -> enrolls -> student sees (+material) -> edit -> delete (activity logged)', async () => {
  const code = `T-${stamp}`;
  const created = await call('POST', '/api/courses', { token: tok.a, body: { code, title: 'E2E Test Course', credit_hours: 2, description: 'SAMPLE e2e', semester: 1 } });
  assert.equal(created.status, 201, JSON.stringify(created.json)); const id = created.json.id;
  assert.equal((await call('POST', '/api/courses', { token: tok.a, body: { code, title: 'Dup', credit_hours: 2 } })).status, 400);
  const me = (await call('GET', '/api/users/me', { token: tok.s })).json;
  assert.ok(!(await call('GET', '/api/courses', { token: tok.s })).json.some(c => c.id === id));
  assert.equal((await call('POST', '/api/enrollments', { token: tok.a, body: { course_id: id, student_id: me.id } })).status, 201);
  assert.equal((await call('GET', '/api/courses', { token: tok.s })).json.find(c => c.id === id).credit_hours, 2);
  assert.equal((await call('GET', '/api/dashboard', { token: tok.s })).json.totals.creditHours, 16);
  const mat = await call('POST', '/api/materials', { token: tok.a, body: { course_id: id, title: 'SAMPLE: e2e notes', file_name: 'e2e.txt', mime_type: 'text/plain', content_base64: Buffer.from('hello e2e').toString('base64') } });
  assert.equal(mat.status, 201, JSON.stringify(mat.json));
  const dl = await call('GET', `/api/resources/${mat.json.id}/download`, { token: tok.s }); assert.equal(dl.status, 200); assert.equal(await (await fetch(dl.json.url)).text(), 'hello e2e');
  assert.equal((await call('POST', '/api/materials', { token: tok.a, body: { course_id: id, title: 'bad', file_name: 'x.exe', mime_type: 'application/x-msdownload', content_base64: 'AA==' } })).status, 400);
  assert.equal((await call('PATCH', `/api/courses/${id}`, { token: tok.a, body: { title: 'E2E Test Course (edited)', credit_hours: 3 } })).status, 200);
  assert.equal((await call('GET', `/api/courses/${id}/overview`, { token: tok.s })).json.course.title, 'E2E Test Course (edited)');
  assert.equal((await call('DELETE', `/api/enrollments`, { token: tok.a, body: { course_id: id, student_id: me.id } })).status, 204);
  assert.ok(!(await call('GET', '/api/courses', { token: tok.s })).json.some(c => c.id === id), 'removed enrolment hides the course');
  assert.equal((await call('DELETE', `/api/courses/${id}`, { token: tok.a })).status, 204);
  const log = (await call('GET', '/api/admin/activity', { token: tok.a })).json;
  assert.ok(log.some(e => e.entity === 'courses' && e.action === 'created') && log.some(e => e.entity === 'courses' && e.action === 'deleted'), 'admin actions are written to the activity log');
});
test('WORKFLOW timetable: add -> visible -> validation/duplicate -> edit -> delete', async () => {
  const course = byCode((await call('GET', '/api/courses', { token: tok.a })).json, 'CS-102');
  assert.equal((await call('POST', '/api/timetable', { token: tok.a, body: { course_id: course.id, day_of_week: 6, start_time: '12:00', end_time: '11:00' } })).status, 400);
  const add = await call('POST', '/api/timetable', { token: tok.a, body: { course_id: course.id, day_of_week: 6, start_time: '08:00', end_time: '09:00', room: 'E2E-1' } });
  assert.equal(add.status, 201, JSON.stringify(add.json));
  assert.ok((await call('GET', '/api/timetable', { token: tok.s })).json.some(s => s.id === add.json.id && s.room === 'E2E-1'));
  assert.equal((await call('POST', '/api/timetable', { token: tok.a, body: { course_id: course.id, day_of_week: 6, start_time: '08:00', end_time: '09:30' } })).status, 409);
  assert.equal((await call('PATCH', `/api/timetable/${add.json.id}`, { token: tok.a, body: { course_id: course.id, day_of_week: 6, start_time: '08:00', end_time: '09:30', room: 'E2E-2' } })).status, 200);
  assert.equal((await call('DELETE', `/api/timetable/${add.json.id}`, { token: tok.a })).status, 204);
});
test('WORKFLOW attendance: all four statuses; excused is not counted; edit without duplicates; future date rejected', async () => {
  const before = (await call('GET', '/api/attendance', { token: tok.s })).json;
  const course = byCode((await call('GET', '/api/courses', { token: tok.t })).json, 'CS-101'); // saved by the course's own teacher
  const date = '2026-01-05';
  const roster = (await call('GET', `/api/courses/${course.id}/roster`, { token: tok.t })).json; const me = (await call('GET', '/api/users/me', { token: tok.s })).json;
  const sheet = st => roster.map(r => ({ student_id: r.student_id, status: r.student_id === me.id ? st : 'present' }));
  assert.equal((await call('POST', '/api/attendance', { token: tok.t, body: { course_id: course.id, attended_on: date, records: sheet('excused') } })).status, 201);
  let a = (await call('GET', '/api/attendance', { token: tok.s })).json;
  assert.equal(a.overall.total, before.overall.total, 'an excused session is not counted at all'); assert.equal(a.overall.percentage, before.overall.percentage);
  assert.equal(a.history.find(h => h.attended_on === date).status, 'excused');
  await call('POST', '/api/attendance', { token: tok.t, body: { course_id: course.id, attended_on: date, records: sheet('absent') } });
  a = (await call('GET', '/api/attendance', { token: tok.s })).json; assert.equal(a.overall.total, before.overall.total + 1); assert.equal(a.overall.attended, before.overall.attended); assert.ok(a.overall.percentage < before.overall.percentage);
  await call('POST', '/api/attendance', { token: tok.t, body: { course_id: course.id, attended_on: date, records: sheet('late') } });
  a = (await call('GET', '/api/attendance', { token: tok.s })).json; assert.equal(a.overall.total, before.overall.total + 1); assert.equal(a.overall.attended, before.overall.attended + 1);
  assert.equal(a.history.filter(h => h.attended_on === date && h.course_id === course.id).length, 1, 'no duplicate rows');
  assert.equal((await call('GET', `/api/attendance/sheet?course_id=${course.id}&date=${date}`, { token: tok.t })).json.length, roster.length);
  assert.equal((await call('POST', '/api/attendance', { token: tok.t, body: { course_id: course.id, attended_on: '2999-01-01', records: sheet('present') } })).status, 400);
  assert.equal((await call('POST', '/api/attendance', { token: tok.t, body: { course_id: course.id, attended_on: date, records: [{ student_id: me.id, status: 'leave' }] } })).status, 400, 'legacy status is rejected');
  const other = byCode((await call('GET', '/api/courses', { token: tok.a })).json, 'MT-102');
  assert.ok([400, 403].includes((await call('POST', '/api/attendance', { token: tok.t, body: { course_id: other.id, attended_on: date, records: sheet('present').slice(0, 1) } })).status), 'a teacher cannot mark another teacher\'s course');
});
test('WORKFLOW marks: draft is hidden -> publish -> student sees + grade -> over-max rejected -> unpublish hides', async () => {
  const course = byCode((await call('GET', '/api/courses', { token: tok.t })).json, 'CS-101');
  const roster = (await call('GET', `/api/courses/${course.id}/roster`, { token: tok.t })).json; const me = (await call('GET', '/api/users/me', { token: tok.s })).json;
  const view = async () => (await call('GET', '/api/results', { token: tok.s })).json.courses.find(c => c.course.code === 'CS-101');
  const base = await view();
  const recs = score => roster.map(r => ({ student_id: r.student_id, score: r.student_id === me.id ? score : 5 }));
  assert.equal((await call('POST', '/api/results/bulk', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', max_score: 50, weightage: 40, records: recs(51) } })).status, 400, 'obtained > maximum');
  assert.equal((await call('POST', '/api/results/bulk', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', max_score: 50, weightage: 40, records: recs(-1) } })).status, 400);
  const save = await call('POST', '/api/results/bulk', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', max_score: 50, weightage: 40, records: recs(20) } });
  assert.equal(save.status, 201, JSON.stringify(save.json)); assert.equal(save.json.saved, 8);
  assert.equal((await view()).items.length, base.items.length, 'saved marks start as an unpublished draft');
  const manage = (await call('GET', `/api/results/manage?course_id=${course.id}`, { token: tok.t })).json.filter(m => m.assessment === 'Final Exam'); assert.ok(manage.length === 8 && manage.every(m => m.published === false));
  assert.equal((await call('POST', '/api/results/publish', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', published: true } })).json.updated, 8);
  const after = await view(); assert.equal(after.items.length, base.items.length + 1); assert.ok(after.result.percentage < base.result.percentage);
  await call('POST', '/api/results/bulk', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', max_score: 50, weightage: 40, records: recs(50) } }); // re-save keeps the row and its published state
  assert.equal((await view()).items.length, base.items.length + 1); assert.ok((await view()).result.percentage > after.result.percentage);
  assert.equal((await call('POST', '/api/results/publish', { token: tok.t, body: { course_id: course.id, assessment: 'Final Exam', published: false } })).status, 200);
  assert.equal((await view()).items.length, base.items.length, 'unpublished again: hidden from the student');
  for (const m of (await call('GET', `/api/results/manage?course_id=${course.id}`, { token: tok.t })).json.filter(m => m.assessment === 'Final Exam')) assert.equal((await call('DELETE', `/api/results/${m.id}`, { token: tok.t })).status, 204);
});
test('WORKFLOW assignment + submission review: create -> student submits -> teacher grades (max enforced) -> student sees feedback', async () => {
  const course = byCode((await call('GET', '/api/courses', { token: tok.t })).json, 'CS-102');
  assert.equal((await call('POST', '/api/assignments', { token: tok.t, body: { course_id: course.id, title: 'E2E Lab', max_marks: 0 } })).status, 400);
  const add = await call('POST', '/api/assignments', { token: tok.t, body: { course_id: course.id, title: 'E2E Lab', description: 'SAMPLE', max_marks: 10, due_at: future(2) } }); assert.equal(add.status, 201, JSON.stringify(add.json));
  assert.ok((await call('GET', '/api/assignments', { token: tok.s })).json.some(a => a.id === add.json.id));
  assert.ok((await call('GET', '/api/dashboard', { token: tok.s })).json.upcomingAssignments.some(a => a.id === add.json.id && a.submitted === false));
  assert.equal((await call('POST', '/api/submissions', { token: tok.s, body: { assignment_id: add.json.id } })).status, 400);
  assert.equal((await call('POST', '/api/submissions', { token: tok.s, body: { assignment_id: add.json.id, text_response: 'my answer' } })).status, 201);
  assert.equal((await call('POST', '/api/submissions', { token: tok.s, body: { assignment_id: add.json.id, text_response: 'revised answer' } })).status, 201);
  const pending = (await call('GET', '/api/teacher/submissions?status=pending', { token: tok.t })).json.find(s => s.assignment?.id === add.json.id);
  assert.ok(pending && pending.text_response === 'revised answer' && pending.student.roll_number === 'GU-SAMPLE-001' && pending.assignment.max_marks === 10);
  assert.equal((await call('PATCH', `/api/submissions/${pending.id}/grade`, { token: tok.t, body: { marks_awarded: 11 } })).status, 400, 'above the assignment maximum');
  assert.equal((await call('PATCH', `/api/submissions/${pending.id}/grade`, { token: tok.t, body: { marks_awarded: 9, feedback: 'SAMPLE good' } })).status, 200);
  const mine = (await call('GET', '/api/submissions', { token: tok.s })).json.find(s => s.id === pending.id); assert.equal(mine.marks_awarded, 9); assert.equal(mine.feedback, 'SAMPLE good');
  assert.equal((await call('PATCH', `/api/submissions/${pending.id}/grade`, { token: tok.s, body: { marks_awarded: 10 } })).status, 403);
  assert.ok([403, 404].includes((await call('PATCH', `/api/submissions/${pending.id}/grade`, { token: tok.t2, body: { marks_awarded: 1 } })).status), 'another teacher cannot grade it');
  assert.ok(!(await call('GET', '/api/teacher/submissions?status=pending', { token: tok.t })).json.some(s => s.id === pending.id));
  assert.equal((await call('DELETE', `/api/assignments/${add.json.id}`, { token: tok.t })).status, 204);
});
test('WORKFLOW announcements: scheduled stays hidden from students until published; read/unread; edit; delete', async () => {
  assert.equal((await call('POST', '/api/announcements', { token: tok.a, body: { title: 'x', body: 'y' } })).status, 400);
  const sched = await call('POST', '/api/announcements', { token: tok.a, body: { title: `E2E scheduled ${stamp}`, body: 'SAMPLE later', is_global: true, publish_at: future(2) } }); assert.equal(sched.status, 201);
  assert.ok(!(await call('GET', '/api/notifications', { token: tok.s })).json.announcements.some(a => a.id === sched.json.id), 'hidden from students');
  assert.ok((await call('GET', '/api/announcements', { token: tok.a })).json.some(a => a.id === sched.json.id), 'visible to admin');
  assert.equal((await call('PATCH', `/api/announcements/${sched.json.id}`, { token: tok.a, body: { title: `E2E live ${stamp}`, body: 'SAMPLE now', is_global: true, publish_at: new Date().toISOString() } })).status, 200);
  let n = (await call('GET', '/api/notifications', { token: tok.s })).json; assert.equal(n.announcements.find(a => a.id === sched.json.id).read, false);
  assert.equal((await call('POST', `/api/announcements/${sched.json.id}/read`, { token: tok.s })).status, 204);
  n = (await call('GET', '/api/notifications', { token: tok.s })).json; assert.equal(n.announcements.find(a => a.id === sched.json.id).read, true);
  const course = byCode((await call('GET', '/api/courses', { token: tok.t })).json, 'CS-101');
  assert.equal((await call('POST', '/api/announcements', { token: tok.t, body: { title: 'Teacher note', body: 'SAMPLE', course_id: course.id } })).status, 201);
  assert.ok([400, 403].includes((await call('POST', '/api/announcements', { token: tok.t, body: { title: 'Campus', body: 'SAMPLE', is_global: true } })).status), 'teachers cannot post campus-wide');
  assert.equal((await call('DELETE', `/api/announcements/${sched.json.id}`, { token: tok.a })).status, 204);
});
test('WORKFLOW calendar & exams: admin schedules -> students see; validation; delete', async () => {
  assert.equal((await call('POST', '/api/admin/events', { token: tok.a, body: { title: 'Bad', event_date: '2026-12-10', end_date: '2026-12-01', category: 'event' } })).status, 400);
  const ev = await call('POST', '/api/admin/events', { token: tok.a, body: { title: `E2E event ${stamp}`, event_date: '2099-03-01', category: 'holiday' } }); assert.equal(ev.status, 201, JSON.stringify(ev.json));
  const course = byCode((await call('GET', '/api/courses', { token: tok.a })).json, 'CS-101');
  assert.equal((await call('POST', '/api/admin/exams', { token: tok.a, body: { course_id: course.id, title: 'Bad exam', exam_date: '2099-03-02', start_time: '12:00', end_time: '10:00' } })).status, 400);
  const ex = await call('POST', '/api/admin/exams', { token: tok.a, body: { course_id: course.id, title: `E2E exam ${stamp}`, exam_type: 'quiz', exam_date: '2099-03-02', start_time: '10:00', end_time: '11:00', room: 'Hall-9' } }); assert.equal(ex.status, 201, JSON.stringify(ex.json));
  const cal = (await call('GET', '/api/calendar', { token: tok.s })).json; assert.ok(cal.events.some(e => e.id === ev.json.id) && cal.exams.some(e => e.id === ex.json.id && e.room === 'Hall-9'));
  assert.equal((await call('POST', '/api/admin/events', { token: tok.t, body: { title: 'x', event_date: '2099-01-01' } })).status, 403);
  assert.equal((await call('DELETE', `/api/admin/events/${ev.json.id}`, { token: tok.a })).status, 204); assert.equal((await call('DELETE', `/api/admin/exams/${ex.json.id}`, { token: tok.a })).status, 204);
});
test('analytics: teacher sees per-student attendance and result for own course', async () => {
  const course = byCode((await call('GET', '/api/courses', { token: tok.t })).json, 'CS-101');
  const a = (await call('GET', `/api/courses/${course.id}/analytics`, { token: tok.t })).json;
  assert.equal(a.students.length, 8); assert.ok(a.averages.attendance > 0 && a.averages.result > 0); assert.ok(a.students.every(s => s.name && s.roll));
});
test('WORKFLOW people: admin creates a GENUINE student and teacher; roll-number login; edit; delete', async () => {
  const roll = `E2E-${stamp}`; const body = { roll_number: roll, full_name: 'E2E Student', email: `e2e.${stamp.toLowerCase()}@${D}`, password: 'E2eStudent#2024', program: 'BS CS', semester: 1 };
  assert.equal((await call('POST', '/api/admin/students', { token: tok.a, body: { ...body, password: 'short' } })).status, 400);
  const add = await call('POST', '/api/admin/students', { token: tok.a, body }); assert.equal(add.status, 201, JSON.stringify(add.json));
  assert.equal((await call('POST', '/api/admin/students', { token: tok.a, body })).status, 409);
  const t = await login({ identifier: roll, password: body.password }); assert.ok(t);
  assert.equal((await call('GET', '/api/dashboard', { token: t })).json.totals.courses, 0);
  assert.equal((await call('PATCH', `/api/admin/students/${add.json.id}`, { token: tok.a, body: { semester: 2 } })).json.semester, 2);
  assert.equal((await call('DELETE', `/api/admin/students/${add.json.id}`, { token: tok.a })).status, 204);
  assert.equal((await call('POST', '/api/auth/login', { body: { identifier: roll, password: body.password } })).status, 401);
  const th = await call('POST', '/api/admin/teachers', { token: tok.a, body: { full_name: 'E2E Teacher', email: `t.${stamp.toLowerCase()}@${D}`, password: 'E2eTeacher#2024', department: 'School of Technology' } }); assert.equal(th.status, 201, JSON.stringify(th.json));
  const tt = await login({ identifier: th.json.email, password: 'E2eTeacher#2024' }); assert.equal((await call('GET', '/api/dashboard/teacher', { token: tt })).json.courses.length, 0);
  assert.equal((await call('PATCH', `/api/admin/teachers/${th.json.id}`, { token: tok.a, body: { phone: '0300 1112222' } })).status, 200);
  assert.equal((await call('DELETE', `/api/admin/teachers/${th.json.id}`, { token: tok.a })).status, 204);
});

// ------------------------------------------------------------ sample accounts
test('SAMPLE ACCOUNTS: create (real login) -> list/search/filter -> edit -> deactivate blocks sign-in -> activate -> delete; genuine accounts untouchable', async () => {
  assert.equal((await call('POST', '/api/admin/sample-accounts', { token: tok.a, body: { role: 'student' } })).status, 400);
  const c = await call('POST', '/api/admin/sample-accounts', { token: tok.a, body: { role: 'student', full_name: 'Zara Test', program: 'BS CS', semester: 2 } });
  assert.equal(c.status, 201, JSON.stringify(c.json));
  const { account, initialPassword } = c.json; assert.equal(account.is_sample, true); assert.match(account.roll_number, /^GU-SAMPLE-\d{3}$/); assert.ok(initialPassword.length >= 14);
  const t = await login({ identifier: account.roll_number, password: initialPassword }); assert.ok(t, 'the sample account is a real, working login');
  assert.equal((await call('GET', '/api/users/me', { token: t })).json.role, 'student');
  const list = (await call('GET', '/api/admin/sample-accounts?role=student&q=zara', { token: tok.a })).json; assert.deepEqual(list.map(x => x.id), [account.id]);
  assert.equal((await call('PATCH', `/api/admin/sample-accounts/${account.id}`, { token: tok.a, body: { full_name: 'Zara Tested', semester: 3 } })).json.semester, 3);
  assert.equal((await call('POST', `/api/admin/sample-accounts/${account.id}/active`, { token: tok.a, body: { active: false } })).status, 200);
  assert.equal((await call('POST', '/api/auth/login', { body: { identifier: account.roll_number, password: initialPassword } })).status, 401, 'deactivated accounts cannot sign in');
  assert.ok([401, 403].includes((await call('GET', '/api/dashboard', { token: t })).status), 'existing sessions stop working');
  assert.equal((await call('GET', '/api/admin/sample-accounts?status=inactive', { token: tok.a })).json.length, 1);
  assert.equal((await call('POST', `/api/admin/sample-accounts/${account.id}/active`, { token: tok.a, body: { active: true } })).status, 200);
  assert.ok(await login({ identifier: account.roll_number, password: initialPassword }));
  // a GENUINE account (is_sample = false) is not reachable through the sample endpoints
  const genuine = await call('POST', '/api/admin/students', { token: tok.a, body: { roll_number: `REAL-${stamp}`, full_name: 'Genuine Student', email: `real.${stamp.toLowerCase()}@${D}`, password: 'RealStudent#2024' } });
  assert.equal(genuine.status, 201); assert.equal(genuine.json.is_sample ?? false, false);
  assert.equal((await call('DELETE', `/api/admin/sample-accounts/${genuine.json.id}`, { token: tok.a })).status, 404);
  assert.equal((await call('POST', `/api/admin/sample-accounts/${genuine.json.id}/active`, { token: tok.a, body: { active: false } })).status, 404);
  assert.ok(!(await call('GET', '/api/admin/sample-accounts', { token: tok.a })).json.some(x => x.id === genuine.json.id));
  // the administrator cannot delete or deactivate their own account
  const me = (await call('GET', '/api/users/me', { token: tok.a })).json;
  assert.equal((await call('DELETE', `/api/admin/sample-accounts/${me.id}`, { token: tok.a })).status, 409); assert.equal((await call('POST', `/api/admin/sample-accounts/${me.id}/active`, { token: tok.a, body: { active: false } })).status, 409);
  assert.equal((await call('DELETE', `/api/admin/sample-accounts/${account.id}`, { token: tok.a })).status, 204);
  assert.equal((await call('POST', '/api/auth/login', { body: { identifier: account.roll_number, password: initialPassword } })).status, 401);
  assert.equal((await call('DELETE', `/api/admin/students/${genuine.json.id}`, { token: tok.a })).status, 204);
});
test('SAMPLE ACCOUNTS: "remove all" needs the typed confirmation, skips the caller, deletes only sample accounts (runs last)', async () => {
  assert.equal((await call('DELETE', '/api/admin/sample-accounts', { token: tok.a, body: {} })).status, 400);
  assert.equal((await call('DELETE', '/api/admin/sample-accounts', { token: tok.a, body: { confirm: 'yes' } })).status, 400);
  const genuine = await call('POST', '/api/admin/students', { token: tok.a, body: { roll_number: `KEEP-${stamp}`, full_name: 'Keep Me', email: `keep.${stamp.toLowerCase()}@${D}`, password: 'KeepMe#2024xx' } }); assert.equal(genuine.status, 201);
  const gen = await call('POST', '/api/admin/teachers', { token: tok.a, body: { full_name: 'Keep Teacher', email: `keept.${stamp.toLowerCase()}@${D}`, password: 'KeepTeacher#2024' } }); assert.equal(gen.status, 201);
  const r = await call('DELETE', '/api/admin/sample-accounts', { token: tok.a, body: { confirm: 'REMOVE SAMPLE ACCOUNTS' } }); assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.ok(r.json.removed >= 10, `removed ${r.json.removed}, skipped: ${JSON.stringify(r.json.skipped)}`);
  const left = (await call('GET', '/api/admin/sample-accounts', { token: tok.a })).json; assert.deepEqual(left.map(x => x.email), [ADMIN.identifier], 'only the acting administrator remains among sample accounts');
  assert.ok((await call('GET', '/api/admin/students', { token: tok.a })).json.some(s => s.id === genuine.json.id), 'genuine student kept');
  assert.ok((await call('GET', '/api/admin/teachers', { token: tok.a })).json.some(s => s.id === gen.json.id), 'genuine teacher kept');
  assert.equal((await call('POST', '/api/auth/login', { body: STUDENT })).status, 401, 'removed sample students can no longer sign in');
  assert.ok((await call('GET', '/api/courses', { token: tok.a })).json.length >= 5, 'courses and other academic records are untouched');
});
