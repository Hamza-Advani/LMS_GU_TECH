import { Router } from 'express';
import { z } from 'zod';
import { authenticate, allowRoles } from '../middleware/auth.js';
import { route } from '../lib/route.js';
import { scopedDb } from '../lib/db.js';
import { adminDb } from '../supabase.js';
import { env } from '../config.js';
import { logActivity } from '../lib/activity.js';
import { deleteAccountSafely, generatePassword, randomSuffix, setAccountActive } from '../lib/accounts.js';
import { nowIn, pct, summarizeAttendance } from '../lib/academics.js';

export const staffRouter = Router();
const TZ = process.env.INSTITUTE_TZ || 'Asia/Karachi';
const idSchema = z.string().uuid();
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v);
const fail = (res: any, error: { message: string; code?: string }, status = 400) => res.status(error.code === 'PGRST116' ? 404 : error.code === '23505' ? 409 : status).json({ message: error.message });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); // YYYY-MM-DD in the institute timezone
const daysAgo = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(Date.now() - n * 864e5));
const rollSchema = z.string().trim().regex(/^[A-Za-z0-9\-/]{3,30}$/);
const phoneSchema = z.string().trim().max(30).regex(/^[0-9+()\-\s]*$/, 'Phone may contain digits, spaces, + ( ) -').nullable().optional();

// ======================= profile =======================
const profileFields = ['id', 'full_name', 'email', 'role', 'department', 'roll_number', 'program', 'semester', 'phone', 'is_sample', 'avatar_url'].join(',');
staffRouter.get('/profile', authenticate, route(async (req, res) => {
  const me = req.profile!; const db = scopedDb(req);
  const { data: courses } = await db.from('courses').select('id,code,title,credit_hours').order('code');
  res.json({ profile: me, courses: courses || [], creditHours: (courses || []).reduce((n: number, c: any) => n + Number(c.credit_hours || 0), 0) });
}));
/** Students may change only their phone; teachers/admins may also change name and department. Identity fields are protected here and by a DB trigger. */
staffRouter.patch('/users/me', authenticate, route(async (req, res) => {
  const me = req.profile!;
  const shape = me.role === 'student' ? { phone: phoneSchema } : { full_name: z.string().trim().min(2).max(120).optional(), department: z.string().trim().max(120).nullable().optional(), phone: phoneSchema };
  const s = z.object(shape).strict().safeParse(req.body);
  if (!s.success) return res.status(400).json({ message: me.role === 'student' ? 'Students can only update their phone number.' : (s.error.issues[0]?.message || 'Check the profile fields.') });
  const { data, error } = await scopedDb(req).from('profiles').update(s.data).eq('id', me.id).select(profileFields).single();
  if (error) return fail(res, error);
  res.json(data);
}));

// ======================= teacher dashboard =======================
staffRouter.get('/dashboard/teacher', authenticate, allowRoles('teacher', 'admin'), route(async (req, res) => {
  const db = scopedDb(req), me = req.profile!;
  const { data: all, error } = await db.from('courses').select('id,code,title,credit_hours,teacher_id').order('code');
  if (error) return fail(res, error);
  const courses = (all || []).filter((c: any) => me.role === 'admin' ? true : c.teacher_id === me.id);
  const ids = courses.map((c: any) => c.id);
  if (!ids.length) return res.json({ courses: [], totalStudents: 0, todaySchedule: [], attendanceTasks: [], pendingGrading: { count: 0, items: [] }, recentSubmissions: [], upcomingDeadlines: [], unpublishedResults: 0, announcements: [] });
  const week = daysAgo(7);
  const [enr, slots, att, subs, asg, mk, an] = await Promise.all([
    db.from('course_enrollments').select('course_id,student_id').in('course_id', ids),
    db.from('timetable_slots').select('id,course_id,day_of_week,start_time,end_time,room').in('course_id', ids),
    db.from('attendance').select('course_id,attended_on').in('course_id', ids).gte('attended_on', week),
    db.from('submissions').select('id,assignment_id,student_id,submitted_at,marks_awarded,assignments(id,title,max_marks,course_id,courses(code)),profiles!student_id(full_name,roll_number)').order('submitted_at', { ascending: false }).limit(300),
    db.from('assignments').select('id,title,due_at,course_id,courses(code)').in('course_id', ids).gte('due_at', new Date().toISOString()).lte('due_at', new Date(Date.now() + 14 * 864e5).toISOString()).order('due_at'),
    db.from('marks').select('id,course_id').in('course_id', ids).eq('published', false),
    db.from('announcements').select('id,title,created_at').order('created_at', { ascending: false }).limit(3),
  ]);
  const code = new Map(courses.map((c: any) => [c.id, c])) as Map<string, any>;
  const now = nowIn(TZ);
  const todaySlots = (slots.data || []).filter((s: any) => s.day_of_week === now.day).sort((a: any, b: any) => a.start_time.localeCompare(b.start_time));
  // sessions in the last 7 days (incl. today, already started) that have no attendance saved yet
  const marked = new Set((att.data || []).map((a: any) => `${a.course_id}|${a.attended_on}`));
  const tasks: any[] = [];
  for (let back = 0; back <= 7; back++) {
    const d = daysAgo(back); const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    for (const s of (slots.data || []).filter((x: any) => x.day_of_week === dow)) {
      const started = back > 0 || Number(s.start_time.slice(0, 2)) * 60 + Number(s.start_time.slice(3, 5)) <= now.minutes;
      if (started && !marked.has(`${s.course_id}|${d}`)) tasks.push({ course_id: s.course_id, code: code.get(s.course_id)?.code, title: code.get(s.course_id)?.title, date: d, start: s.start_time, room: s.room });
    }
  }
  const mySubs = (subs.data || []).filter((s: any) => ids.includes(one(s.assignments)?.course_id));
  const pending = mySubs.filter((s: any) => s.marks_awarded == null);
  const shape = (s: any) => ({ id: s.id, student: one(s.profiles)?.full_name, roll: one(s.profiles)?.roll_number, assignment: one(s.assignments)?.title, code: one(one(s.assignments)?.courses)?.code, submitted_at: s.submitted_at, graded: s.marks_awarded != null });
  res.json({
    courses: courses.map((c: any) => ({ id: c.id, code: c.code, title: c.title, credit_hours: c.credit_hours, students: new Set((enr.data || []).filter((e: any) => e.course_id === c.id).map((e: any) => e.student_id)).size })),
    totalStudents: new Set((enr.data || []).map((e: any) => e.student_id)).size,
    todaySchedule: todaySlots.map((s: any) => ({ id: s.id, code: code.get(s.course_id)?.code, title: code.get(s.course_id)?.title, start: s.start_time, end: s.end_time, room: s.room })),
    attendanceTasks: tasks.slice(0, 12),
    pendingGrading: { count: pending.length, items: pending.slice(0, 6).map(shape) },
    recentSubmissions: mySubs.slice(0, 6).map(shape),
    upcomingDeadlines: (asg.data || []).map((a: any) => ({ id: a.id, title: a.title, due_at: a.due_at, code: one(a.courses)?.code })),
    unpublishedResults: (mk.data || []).length,
    announcements: an.data || [],
  });
}));

// ======================= admin dashboard =======================
staffRouter.get('/dashboard/admin', authenticate, allowRoles('admin'), route(async (_req, res) => {
  const since = daysAgo(13);
  const [profiles, courses, enr, slots, att, marks, anns, log] = await Promise.all([
    adminDb.from('profiles').select('id,role,semester,is_sample,is_active'),
    adminDb.from('courses').select('id,code,title,teacher_id,semester'),
    adminDb.from('course_enrollments').select('course_id,student_id'),
    adminDb.from('timetable_slots').select('course_id'),
    adminDb.from('attendance').select('attended_on,status').gte('attended_on', since),
    adminDb.from('marks').select('id,published'),
    adminDb.from('announcements').select('id,title,created_at,publish_at,is_global').order('created_at', { ascending: false }).limit(6),
    adminDb.from('activity_log').select('id,actor_name,action,entity,details,created_at').order('created_at', { ascending: false }).limit(8),
  ]);
  const p = profiles.data || [], c = courses.data || [];
  const students = p.filter((x: any) => x.role === 'student'), teachers = p.filter((x: any) => x.role === 'teacher');
  const enrolledStudents = new Set((enr.data || []).map((e: any) => e.student_id));
  const withSlots = new Set((slots.data || []).map((s: any) => s.course_id));
  const trend: Record<string, { counted: number; attended: number }> = {};
  for (let i = 13; i >= 0; i--) trend[daysAgo(i)] = { counted: 0, attended: 0 };
  for (const a of att.data || []) { if (a.status === 'excused' || !trend[a.attended_on]) continue; trend[a.attended_on].counted++; if (a.status === 'present' || a.status === 'late') trend[a.attended_on].attended++; }
  const overall = summarizeAttendance((att.data || []).map((a: any) => ({ course_id: 'x', status: a.status })));
  const nowIso = new Date().toISOString();
  res.json({
    totals: { students: students.length, teachers: teachers.length, courses: c.length, activeSemesters: new Set(c.map((x: any) => x.semester).filter((s: any) => s != null)).size, sampleAccounts: p.filter((x: any) => x.is_sample).length },
    attendance: { percentage: overall.percentage, counted: overall.total, days: Object.entries(trend).map(([date, v]) => ({ date, percentage: pct(v.attended, v.counted), counted: v.counted })) },
    enrolmentByCourse: c.map((x: any) => ({ code: x.code, title: x.title, students: (enr.data || []).filter((e: any) => e.course_id === x.id).length })).sort((a: any, b: any) => a.code.localeCompare(b.code)),
    studentsBySemester: Object.entries(students.reduce((m: Record<string, number>, s: any) => { const k = s.semester ? `Sem ${s.semester}` : 'Unassigned'; m[k] = (m[k] || 0) + 1; return m; }, {})).map(([label, count]) => ({ label, count })),
    pendingTasks: [
      { key: 'unpublished-results', label: 'Result entries awaiting publication', count: (marks.data || []).filter((m: any) => m.published === false).length, to: '/admin/marks' },
      { key: 'no-teacher', label: 'Courses without an assigned teacher', count: c.filter((x: any) => !x.teacher_id).length, to: '/admin/courses' },
      { key: 'no-timetable', label: 'Courses without a timetable slot', count: c.filter((x: any) => !withSlots.has(x.id)).length, to: '/admin/timetable' },
      { key: 'unenrolled', label: 'Students not enrolled in any course', count: students.filter((s: any) => !enrolledStudents.has(s.id)).length, to: '/admin/enrollments' },
      { key: 'scheduled-announcements', label: 'Announcements scheduled for later', count: (anns.data || []).filter((a: any) => a.publish_at > nowIso).length, to: '/admin/announcements' },
    ],
    recentAnnouncements: (anns.data || []).slice(0, 4),
    recentActivity: log.data || [],
  });
}));

// ======================= calendar and exams =======================
staffRouter.get('/calendar', authenticate, route(async (req, res) => {
  const db = scopedDb(req); const from = req.query.all === '1' ? '0001-01-01' : daysAgo(30);
  const [ev, ex] = await Promise.all([
    db.from('academic_events').select('id,title,description,event_date,end_date,category').gte('event_date', from).order('event_date'),
    db.from('exams').select('id,course_id,title,exam_type,exam_date,start_time,end_time,room,courses(code,title)').gte('exam_date', from).order('exam_date'),
  ]);
  const err = ev.error || ex.error; if (err) return fail(res, err);
  res.json({ events: ev.data || [], exams: ex.data || [], today: today() });
}));
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeStr = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const eventSchema = z.object({ title: z.string().trim().min(2).max(200), description: z.string().max(2000).nullable().optional(), event_date: dateStr, end_date: dateStr.nullable().optional(), category: z.enum(['exam', 'holiday', 'deadline', 'event', 'semester']).default('event') })
  .refine(x => !x.end_date || x.end_date >= x.event_date, { message: 'End date cannot be before the start date.' });
const examSchema = z.object({ course_id: idSchema, title: z.string().trim().min(2).max(200), exam_type: z.enum(['quiz', 'midterm', 'final', 'practical', 'other']).default('midterm'), exam_date: dateStr, start_time: timeStr, end_time: timeStr, room: z.string().max(60).nullable().optional() })
  .refine(x => x.end_time > x.start_time, { message: 'End time must be after start time.' });
for (const [path, table, schema, entity] of [['events', 'academic_events', eventSchema, 'calendar event'], ['exams', 'exams', examSchema, 'exam']] as const) {
  staffRouter.post(`/admin/${path}`, authenticate, allowRoles('admin'), route(async (req, res) => {
    const s: any = (schema as z.ZodTypeAny).safeParse(req.body); if (!s.success) return res.status(400).json({ message: s.error.issues[0]?.message || 'Check the form fields.' });
    const { data, error } = await scopedDb(req).from(table).insert({ ...s.data, created_by: req.profile!.id }).select().single();
    if (error) return fail(res, error); await logActivity(req, 'created', entity, data.id, { title: s.data.title }); res.status(201).json(data);
  }));
  staffRouter.patch(`/admin/${path}/:id`, authenticate, allowRoles('admin'), route(async (req, res) => {
    const s: any = (schema as z.ZodTypeAny).safeParse(req.body); if (!s.success) return res.status(400).json({ message: s.error.issues[0]?.message || 'Check the form fields.' });
    const { data, error } = await scopedDb(req).from(table).update(s.data).eq('id', req.params.id).select().single();
    if (error) return fail(res, error); await logActivity(req, 'updated', entity, req.params.id, { title: s.data.title }); res.json(data);
  }));
  staffRouter.delete(`/admin/${path}/:id`, authenticate, allowRoles('admin'), route(async (req, res) => {
    const { error } = await scopedDb(req).from(table).delete().eq('id', req.params.id);
    if (error) return fail(res, error); await logActivity(req, 'deleted', entity, req.params.id); res.status(204).end();
  }));
}

// ======================= teacher: submissions =======================
staffRouter.get('/teacher/submissions', authenticate, allowRoles('teacher', 'admin'), route(async (req, res) => {
  const q = z.object({ status: z.enum(['pending', 'graded', 'all']).default('pending'), course_id: idSchema.optional() }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ message: 'Invalid filter.' });
  const { data, error } = await scopedDb(req).from('submissions').select('id,text_response,file_path,submitted_at,marks_awarded,feedback,graded_at,assignments(id,title,max_marks,course_id,courses(code,title)),profiles!student_id(full_name,roll_number)').order('submitted_at', { ascending: false }).limit(300);
  if (error) return fail(res, error);
  let rows = (data || []) as any[];
  if (q.data.status === 'pending') rows = rows.filter(r => r.marks_awarded == null); else if (q.data.status === 'graded') rows = rows.filter(r => r.marks_awarded != null);
  if (q.data.course_id) rows = rows.filter(r => one(r.assignments)?.course_id === q.data.course_id);
  res.json(rows.map(r => { const a = one(r.assignments); return { id: r.id, text_response: r.text_response, submitted_at: r.submitted_at, marks_awarded: r.marks_awarded, feedback: r.feedback, assignment: a ? { id: a.id, title: a.title, max_marks: a.max_marks, course_id: a.course_id, code: one(a.courses)?.code } : null, student: one(r.profiles) }; }));
}));

// ======================= course analytics (teacher/admin) =======================
staffRouter.get('/courses/:id/analytics', authenticate, allowRoles('teacher', 'admin'), route(async (req, res) => {
  const db = scopedDb(req); const id = req.params.id;
  const { data: course } = await db.from('courses').select('id,code,title').eq('id', id).maybeSingle();
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  const [roster, att, mk] = await Promise.all([
    db.from('course_enrollments').select('student_id,profiles!student_id(full_name,roll_number)').eq('course_id', id),
    db.from('attendance').select('student_id,status').eq('course_id', id),
    db.from('marks').select('student_id,score,max_score,weightage,published').eq('course_id', id),
  ]);
  const students = ((roster.data || []) as any[]).map(r => {
    const a = summarizeAttendance((att.data || []).filter((x: any) => x.student_id === r.student_id).map((x: any) => ({ course_id: id, status: x.status })));
    const m = (mk.data || []).filter((x: any) => x.student_id === r.student_id && x.published);
    return { student_id: r.student_id, name: one(r.profiles)?.full_name, roll: one(r.profiles)?.roll_number, attendance: a.percentage, sessions: a.total, resultPercent: pct(m.reduce((n: number, x: any) => n + Number(x.score), 0), m.reduce((n: number, x: any) => n + Number(x.max_score), 0)) };
  }).sort((a, b) => String(a.roll).localeCompare(String(b.roll)));
  const avg = (v: (number | null)[]) => { const n = v.filter((x): x is number => x != null); return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length * 10) / 10 : null; };
  res.json({ course, students, averages: { attendance: avg(students.map(s => s.attendance)), result: avg(students.map(s => s.resultPercent)) }, belowThreshold: students.filter(s => s.attendance != null && s.attendance < 75).length });
}));

// ======================= enrolment removal =======================
staffRouter.delete('/enrollments', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object({ course_id: idSchema, student_id: idSchema }).safeParse(req.body); if (!s.success) return res.status(400).json({ message: 'Choose a course and student.' });
  const { error } = await scopedDb(req).from('course_enrollments').delete().eq('course_id', s.data.course_id).eq('student_id', s.data.student_id);
  if (error) return fail(res, error); await logActivity(req, 'removed enrolment', 'enrolment', s.data.course_id, { student_id: s.data.student_id }); res.status(204).end();
}));

// ======================= teachers (admin) =======================
const teacherFields = { full_name: z.string().trim().min(2).max(120), department: z.string().trim().max(120).nullable().optional(), phone: phoneSchema };
const TEACHER_COLS = 'id,full_name,email,department,phone,is_active,is_sample';
staffRouter.get('/admin/teachers', authenticate, allowRoles('admin'), route(async (_req, res) => {
  const { data, error } = await adminDb.from('profiles').select(TEACHER_COLS).eq('role', 'teacher').order('full_name');
  if (error) return fail(res, error); res.json(data);
}));
staffRouter.post('/admin/teachers', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object({ ...teacherFields, email: z.string().email(), password: z.string().min(12).max(200) }).safeParse(req.body);
  if (!s.success) return res.status(400).json({ message: 'Provide name, email and a temporary password of at least 12 characters.' });
  const created = await adminDb.auth.admin.createUser({ email: s.data.email, password: s.data.password, email_confirm: true, user_metadata: { full_name: s.data.full_name } });
  if (created.error || !created.data.user) return res.status(409).json({ message: created.error?.message || 'Could not create the account.' });
  const { data, error } = await adminDb.from('profiles').update({ full_name: s.data.full_name, role: 'teacher', department: s.data.department ?? null, phone: s.data.phone ?? null }).eq('id', created.data.user.id).select(TEACHER_COLS).single();
  if (error) { await adminDb.auth.admin.deleteUser(created.data.user.id); return fail(res, error); }
  await logActivity(req, 'created', 'teacher', data.id, { name: data.full_name }); res.status(201).json(data);
}));
staffRouter.patch('/admin/teachers/:id', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object(teacherFields).partial().safeParse(req.body); if (!s.success) return res.status(400).json({ message: s.error.issues[0]?.message || 'Check the teacher details.' });
  const { data, error } = await scopedDb(req).from('profiles').update(s.data).eq('id', req.params.id).eq('role', 'teacher').select(TEACHER_COLS).single();
  if (error) return fail(res, error); await logActivity(req, 'updated', 'teacher', req.params.id); res.json(data);
}));
staffRouter.delete('/admin/teachers/:id', authenticate, allowRoles('admin'), route(async (req, res) => {
  const { data: p } = await adminDb.from('profiles').select('id,role,full_name').eq('id', req.params.id).maybeSingle();
  if (!p || p.role !== 'teacher') return res.status(404).json({ message: 'Teacher not found.' });
  const r = await deleteAccountSafely(p.id, req.profile!.id); if (r.error) return res.status(400).json({ message: r.error });
  await logActivity(req, 'deleted', 'teacher', p.id, { name: p.full_name }); res.status(204).end();
}));

// ======================= sample accounts (admin) =======================
const SAMPLE_COLS = 'id,full_name,email,role,roll_number,program,department,semester,phone,is_active,is_sample,created_at';
staffRouter.get('/admin/sample-accounts', authenticate, allowRoles('admin'), route(async (req, res) => {
  const q = z.object({ role: z.enum(['student', 'teacher', 'admin']).optional(), status: z.enum(['active', 'inactive']).optional(), q: z.string().max(80).optional() }).safeParse(req.query);
  if (!q.success) return res.status(400).json({ message: 'Invalid filter.' });
  const { data, error } = await adminDb.from('profiles').select(SAMPLE_COLS).eq('is_sample', true).order('role').order('full_name');
  if (error) return fail(res, error);
  const term = q.data.q?.toLowerCase();
  res.json((data || []).filter((p: any) => (!q.data.role || p.role === q.data.role) && (!q.data.status || (q.data.status === 'active') === (p.is_active !== false))
    && (!term || [p.full_name, p.email, p.roll_number].some((v: string | null) => v?.toLowerCase().includes(term)))));
}));
staffRouter.post('/admin/sample-accounts', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object({ role: z.enum(['student', 'teacher', 'admin']), full_name: z.string().trim().min(2).max(120), email: z.string().email().optional(), roll_number: rollSchema.optional(),
    program: z.string().max(120).optional(), department: z.string().max(120).optional(), semester: z.number().int().min(1).max(12).optional() }).safeParse(req.body);
  if (!s.success) return res.status(400).json({ message: 'Provide a role and a full name.' });
  const d = s.data;
  const email = (d.email ?? `${d.full_name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}.${randomSuffix()}@${env.SAMPLE_EMAIL_DOMAIN}`).toLowerCase();
  let roll = d.roll_number;
  if (d.role === 'student') {
    if (!roll) { const { data: existing } = await adminDb.from('profiles').select('roll_number').like('roll_number', 'GU-SAMPLE-%'); const max = Math.max(0, ...(existing || []).map((r: any) => Number(String(r.roll_number).split('-').pop()) || 0)); roll = `GU-SAMPLE-${String(max + 1).padStart(3, '0')}`; }
    const { data: dup } = await adminDb.from('profiles').select('id').ilike('roll_number', roll).maybeSingle(); if (dup) return res.status(409).json({ message: 'That roll number is already registered.' });
  }
  const password = generatePassword();
  const created = await adminDb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: d.full_name } });
  if (created.error || !created.data.user) return res.status(409).json({ message: created.error?.message || 'Could not create the account.' });
  const { data, error } = await adminDb.from('profiles').update({ full_name: d.full_name, role: d.role, roll_number: d.role === 'student' ? roll : null, program: d.program ?? null, department: d.department ?? 'School of Technology', semester: d.semester ?? null, is_sample: true, is_active: true }).eq('id', created.data.user.id).select(SAMPLE_COLS).single();
  if (error) { await adminDb.auth.admin.deleteUser(created.data.user.id); return fail(res, error); }
  await logActivity(req, 'created', 'sample account', data.id, { role: d.role, name: d.full_name });
  res.status(201).json({ account: data, initialPassword: password, note: 'This password is shown once. Store it securely.' });
}));
const sampleOnly = async (id: string) => { const { data } = await adminDb.from('profiles').select('id,role,full_name,is_sample').eq('id', id).maybeSingle(); return data?.is_sample ? data : null; };
staffRouter.patch('/admin/sample-accounts/:id', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object({ full_name: z.string().trim().min(2).max(120).optional(), department: z.string().max(120).nullable().optional(), program: z.string().max(120).nullable().optional(), semester: z.number().int().min(1).max(12).nullable().optional(), phone: phoneSchema }).safeParse(req.body);
  if (!s.success) return res.status(400).json({ message: 'Check the account details.' });
  if (!(await sampleOnly(req.params.id))) return res.status(404).json({ message: 'Sample account not found.' });
  const { data, error } = await adminDb.from('profiles').update(s.data).eq('id', req.params.id).eq('is_sample', true).select(SAMPLE_COLS).single();
  if (error) return fail(res, error); await logActivity(req, 'updated', 'sample account', req.params.id); res.json(data);
}));
staffRouter.post('/admin/sample-accounts/:id/active', authenticate, allowRoles('admin'), route(async (req, res) => {
  const s = z.object({ active: z.boolean() }).safeParse(req.body); if (!s.success) return res.status(400).json({ message: 'Provide active true or false.' });
  const p = await sampleOnly(req.params.id); if (!p) return res.status(404).json({ message: 'Sample account not found.' });
  if (p.id === req.profile!.id) return res.status(409).json({ message: 'You cannot deactivate the account you are signed in with.' });
  const r = await setAccountActive(p.id, s.data.active); if (r.error) return res.status(400).json({ message: r.error });
  await logActivity(req, s.data.active ? 'activated' : 'deactivated', 'sample account', p.id, { name: p.full_name }); res.json({ id: p.id, is_active: s.data.active });
}));
staffRouter.delete('/admin/sample-accounts/:id', authenticate, allowRoles('admin'), route(async (req, res) => {
  const p = await sampleOnly(req.params.id); if (!p) return res.status(404).json({ message: 'Sample account not found.' });
  if (p.id === req.profile!.id) return res.status(409).json({ message: 'You cannot delete the account you are signed in with.' });
  const r = await deleteAccountSafely(p.id, req.profile!.id); if (r.error) return res.status(400).json({ message: r.error });
  await logActivity(req, 'deleted', 'sample account', p.id, { name: p.full_name, role: p.role }); res.status(204).end();
}));
/** Removes ONLY accounts flagged is_sample. Genuine users (is_sample = false) are never selected; the caller is never deleted. */
staffRouter.delete('/admin/sample-accounts', authenticate, allowRoles('admin'), route(async (req, res) => {
  if (z.object({ confirm: z.literal('REMOVE SAMPLE ACCOUNTS') }).safeParse(req.body).success !== true) return res.status(400).json({ message: 'Type REMOVE SAMPLE ACCOUNTS to confirm.' });
  const { data, error } = await adminDb.from('profiles').select('id,role,full_name,is_sample').eq('is_sample', true);
  if (error) return fail(res, error);
  let removed = 0; const skipped: string[] = [];
  // students first, then teachers, then sample admins (ownership is handed to the acting admin)
  for (const role of ['student', 'teacher', 'admin']) for (const p of (data || []).filter((x: any) => x.role === role)) {
    if (!p.is_sample || p.id === req.profile!.id) { if (p.id === req.profile!.id) skipped.push('your own account'); continue; }
    const r = await deleteAccountSafely(p.id, req.profile!.id);
    if (r.error) skipped.push(`${p.full_name}: ${r.error}`); else removed++;
  }
  await logActivity(req, 'removed all', 'sample accounts', null, { removed, skipped: skipped.length });
  res.json({ removed, skipped });
}));

// ======================= activity log =======================
staffRouter.get('/admin/activity', authenticate, allowRoles('admin'), route(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const { data, error } = await adminDb.from('activity_log').select('id,actor_name,action,entity,entity_id,details,created_at').order('created_at', { ascending: false }).limit(limit);
  if (error) return fail(res, error); res.json(data);
}));
