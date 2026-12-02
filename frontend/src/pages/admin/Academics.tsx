import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, UserPlus, UsersRound } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, DAYS, EmptyState, PageHeader, QueryView, Tabs, TableSkeleton, fmtDate, hhmm, initials } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { useConfirm, useToast } from '../../components/Feedback';
import { ResourcePage } from '../../components/ResourcePage';
import { courseOpts, prof, useCourses, useRoster } from '../staff/shared';
import { slotCourse, type TSlot } from '../student/Timetable';
import type { Course } from '../student/Courses';
import { useTeacherOptions } from './People';

export function CoursesAdmin() {
  const teachers = useTeacherOptions();
  return (
    <ResourcePage<Course> eyebrow="Academics" title="Courses" sub="Maintain the course catalogue, credit hours and assigned instructors." noun="course" createLabel="Add course"
      queryKey={['courses']} listPath="/courses" createPath="/courses" updatePath={id => `/courses/${id}`} deletePath={id => `/courses/${id}`} invalidate={['dashboard', 'timetable', 'admin-teachers']}
      searchText={c => `${c.code} ${c.title} ${c.instructor ?? ''}`}
      filters={[{ key: 'teacher', label: 'All instructors', options: teachers, match: (c, v) => c.teacher_id === v }]}
      columns={[{ key: 'c', header: 'Code', render: c => <span className="chip">{c.code}</span> }, { key: 't', header: 'Title', render: c => <b>{c.title}</b> }, { key: 'h', header: 'Credit hr', className: 'num', render: c => c.credit_hours },
        { key: 'i', header: 'Instructor', render: c => c.instructor ?? <Badge tone="dark">Unassigned</Badge> }, { key: 's', header: 'Sem.', className: 'num', render: c => c.semester ?? '—' }]}
      fields={[{ name: 'code', label: 'Course code', maxLength: 30, hint: 'e.g. CS-101' }, { name: 'title', label: 'Title', maxLength: 160 }, { name: 'credit_hours', label: 'Credit hours', type: 'number', min: 0.5, max: 12, step: '0.5' },
        { name: 'teacher_id', label: 'Instructor', type: 'select', options: teachers, optional: true, placeholder: 'Unassigned' }, { name: 'semester', label: 'Semester', type: 'number', min: 1, max: 12, optional: true }, { name: 'program', label: 'Program', optional: true },
        { name: 'description', label: 'Description', type: 'textarea', optional: true, maxLength: 5000 }]}
      toValues={c => ({ code: c.code, title: c.title, credit_hours: String(c.credit_hours), teacher_id: c.teacher_id ?? '', semester: c.semester?.toString() ?? '', program: c.program ?? '', description: c.description ?? '' })}
      toBody={v => ({ code: v.code.trim(), title: v.title.trim(), credit_hours: Number(v.credit_hours), teacher_id: v.teacher_id || null, semester: v.semester ? Number(v.semester) : null, program: v.program || null, description: v.description || undefined })}
      deleteMessage={c => `${c.code} and all of its timetable, attendance, marks, assignments and materials will be permanently removed.`} />
  );
}

export function TimetableAdmin() {
  const courses = useCourses();
  return (
    <ResourcePage<TSlot> eyebrow="Academics" title="Timetable" sub="Weekly class slots. Students and teachers see changes immediately." noun="class slot" createLabel="Add class slot"
      queryKey={['timetable']} listPath="/timetable" createPath="/timetable" updatePath={id => `/timetable/${id}`} deletePath={id => `/timetable/${id}`} invalidate={['dashboard', 'dashboard-teacher']}
      searchText={s => `${slotCourse(s)?.code} ${slotCourse(s)?.title} ${s.room ?? ''}`}
      filters={[{ key: 'course', label: 'All courses', options: courseOpts(courses.data), match: (s, v) => s.course_id === v }, { key: 'day', label: 'All days', options: DAYS.map((d, i) => ({ value: String(i), label: d })), match: (s, v) => String(s.day_of_week) === v }]}
      columns={[{ key: 'c', header: 'Course', render: s => <><span className="chip">{slotCourse(s)?.code}</span> <small>{slotCourse(s)?.title}</small></> }, { key: 'd', header: 'Day', render: s => DAYS[s.day_of_week] }, { key: 't', header: 'Time', render: s => `${hhmm(s.start_time)} – ${hhmm(s.end_time)}` }, { key: 'r', header: 'Room', render: s => s.room ?? '—' }]}
      fields={[{ name: 'course_id', label: 'Course', type: 'select', options: courseOpts(courses.data) }, { name: 'day_of_week', label: 'Day', type: 'select', options: DAYS.map((d, i) => ({ value: String(i), label: d })) },
        { name: 'start_time', label: 'Start time', type: 'time' }, { name: 'end_time', label: 'End time', type: 'time' }, { name: 'room', label: 'Room', optional: true, maxLength: 60 }]}
      validate={v => v.end_time <= v.start_time ? 'End time must be after the start time.' : null}
      toValues={s => ({ course_id: s.course_id, day_of_week: String(s.day_of_week), start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5), room: s.room ?? '' })}
      toBody={v => ({ course_id: v.course_id, day_of_week: Number(v.day_of_week), start_time: v.start_time, end_time: v.end_time, room: v.room || null })} />
  );
}

type Event = { id: string; title: string; description: string | null; event_date: string; end_date: string | null; category: string };
type Exam = { id: string; course_id: string; title: string; exam_type: string; exam_date: string; start_time: string; end_time: string; room: string | null; courses: { code: string } | { code: string }[] | null };
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);

export function CalendarAdmin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'exams' ? 'exams' : 'events';
  const courses = useCourses();
  const tabs = <Tabs label="Calendar sections" value={tab} onChange={v => setParams(v === 'events' ? {} : { tab: v })} options={[{ value: 'events', label: 'Academic calendar' }, { value: 'exams', label: 'Exam schedule' }]} />;
  if (tab === 'exams') return (
    <ResourcePage<Exam> eyebrow="Campus" title="Exam schedule" sub="Examinations appear in each enrolled student’s calendar and notifications." noun="exam" createLabel="Schedule exam" beforeBody={tabs}
      queryKey={['calendar-exams']} listPath="/calendar?all=1" selectRows={(d: { exams: Exam[] }) => d.exams} createPath="/admin/exams" updatePath={id => `/admin/exams/${id}`} deletePath={id => `/admin/exams/${id}`} invalidate={['calendar']}
      searchText={e => `${e.title} ${one(e.courses)?.code ?? ''}`}
      columns={[{ key: 'c', header: 'Course', render: e => <span className="chip">{one(e.courses)?.code}</span> }, { key: 't', header: 'Exam', render: e => <><b>{e.title}</b> <Badge tone="tint">{e.exam_type}</Badge></> }, { key: 'd', header: 'Date', render: e => fmtDate(e.exam_date) }, { key: 'h', header: 'Time', render: e => `${hhmm(e.start_time)} – ${hhmm(e.end_time)}` }, { key: 'r', header: 'Room', render: e => e.room ?? '—' }]}
      fields={[{ name: 'course_id', label: 'Course', type: 'select', options: courseOpts(courses.data) }, { name: 'title', label: 'Exam title', maxLength: 200 }, { name: 'exam_type', label: 'Type', type: 'select', options: ['quiz', 'midterm', 'final', 'practical', 'other'].map(x => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })) },
        { name: 'exam_date', label: 'Date', type: 'date' }, { name: 'start_time', label: 'Start time', type: 'time' }, { name: 'end_time', label: 'End time', type: 'time' }, { name: 'room', label: 'Room / hall', optional: true }]}
      validate={v => v.end_time <= v.start_time ? 'End time must be after the start time.' : null}
      toValues={e => ({ course_id: e.course_id, title: e.title, exam_type: e.exam_type, exam_date: e.exam_date, start_time: e.start_time.slice(0, 5), end_time: e.end_time.slice(0, 5), room: e.room ?? '' })}
      toBody={v => ({ course_id: v.course_id, title: v.title.trim(), exam_type: v.exam_type, exam_date: v.exam_date, start_time: v.start_time, end_time: v.end_time, room: v.room || null })} />
  );
  return (
    <ResourcePage<Event> eyebrow="Campus" title="Academic calendar" sub="Holidays, deadlines and key dates shown to all students and staff." noun="calendar event" createLabel="Add calendar event" beforeBody={tabs}
      queryKey={['calendar-events']} listPath="/calendar?all=1" selectRows={(d: { events: Event[] }) => d.events} createPath="/admin/events" updatePath={id => `/admin/events/${id}`} deletePath={id => `/admin/events/${id}`} invalidate={['calendar']}
      searchText={e => e.title}
      columns={[{ key: 't', header: 'Event', render: e => <><b>{e.title}</b>{e.description && <small className="block">{e.description}</small>}</> }, { key: 'c', header: 'Category', render: e => <Badge tone="tint">{e.category}</Badge> }, { key: 'd', header: 'Date', render: e => `${fmtDate(e.event_date)}${e.end_date ? ` – ${fmtDate(e.end_date)}` : ''}` }]}
      fields={[{ name: 'title', label: 'Title', maxLength: 200 }, { name: 'category', label: 'Category', type: 'select', options: ['semester', 'exam', 'holiday', 'deadline', 'event'].map(x => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })) },
        { name: 'event_date', label: 'Start date', type: 'date' }, { name: 'end_date', label: 'End date', type: 'date', optional: true }, { name: 'description', label: 'Description', type: 'textarea', optional: true, maxLength: 2000 }]}
      validate={v => v.end_date && v.end_date < v.event_date ? 'The end date cannot be before the start date.' : null}
      toValues={e => ({ title: e.title, category: e.category, event_date: e.event_date, end_date: e.end_date ?? '', description: e.description ?? '' })}
      toBody={v => ({ title: v.title.trim(), category: v.category, event_date: v.event_date, end_date: v.end_date || null, description: v.description || null })} />
  );
}

/* ------------------------------ enrolments ------------------------------ */
type Student = { id: string; full_name: string; roll_number: string | null };
export function Enrollments() {
  const courses = useCourses();
  const students = useQuery({ queryKey: ['admin-students'], queryFn: () => api<Student[]>('/admin/students') });
  const [courseId, setCourseId] = useState('');
  const [add, setAdd] = useState('');
  const roster = useRoster(courseId);
  const qc = useQueryClient(), toast = useToast(), confirm = useConfirm();
  const refresh = () => { ['roster', 'courses', 'dashboard', 'dashboard-admin'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); };
  const enrolled = useMemo(() => new Set((roster.data ?? []).map(r => r.student_id)), [roster.data]);
  const enroll = useMutation({ mutationFn: () => api('/enrollments', { method: 'POST', body: JSON.stringify({ course_id: courseId, student_id: add }) }), onSuccess: () => { toast.success('Student enrolled.'); setAdd(''); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not enrol the student.') });
  const remove = useMutation({ mutationFn: (student_id: string) => api('/enrollments', { method: 'DELETE', body: JSON.stringify({ course_id: courseId, student_id }) }), onSuccess: () => { toast.success('Student removed from the course.'); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not remove the student.') });
  return (
    <>
      <PageHeader eyebrow="Academics" title="Enrollments" sub="Choose a course to see who is enrolled, add students or remove them." />
      <Card><div className="form-grid"><label className="field" style={{ margin: 0 }}>Course<select className="input" value={courseId} onChange={e => { setCourseId(e.target.value); setAdd(''); }} aria-label="Course"><option value="">Select a course…</option>{courseOpts(courses.data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label></div></Card>
      {!courseId ? <EmptyState title="Choose a course" text="Its enrolled students will be listed here." icon={<UsersRound size={26} />} /> : (
        <>
          <Card title="Add a student" icon={<UserPlus size={17} />}>
            <div className="row"><select className="input grow" style={{ minWidth: 220 }} value={add} onChange={e => setAdd(e.target.value)} aria-label="Student to enrol"><option value="">Select a student…</option>
              {(students.data ?? []).filter(s => !enrolled.has(s.id)).map(s => <option key={s.id} value={s.id}>{s.roll_number} · {s.full_name}</option>)}</select>
              <Button variant="primary" icon={<UserPlus size={16} />} disabled={!add} loading={enroll.isPending} onClick={() => enroll.mutate()}>Enrol student</Button></div>
          </Card>
          <QueryView q={roster} skeleton={<TableSkeleton />} empty={d => d.length === 0} emptyTitle="No students enrolled" emptyText="Use the form above to enrol the first student.">{rows => (
            <DataTable caption="Enrolled students" rows={rows} rowKey={r => r.student_id} columns={[{ key: 'r', header: 'Roll no.', render: r => <b>{prof(r)?.roll_number ?? '—'}</b> }, { key: 'n', header: 'Student', render: r => <span className="row" style={{ flexWrap: 'nowrap' }}><span className="avatar" style={{ width: 32, height: 32, fontSize: 12, boxShadow: 'none' }}>{initials(prof(r)?.full_name)}</span>{prof(r)?.full_name}</span> }]}
              actions={r => <Button size="sm" variant="danger" icon={<Trash2 size={14} />} loading={remove.isPending && remove.variables === r.student_id} onClick={async () => { if (await confirm({ title: 'Remove from course?', message: `${prof(r)?.full_name} will lose access to this course. Existing attendance and marks are kept.`, confirmLabel: 'Remove', danger: true })) remove.mutate(r.student_id); }}>Remove</Button>} />
          )}</QueryView>
        </>)}
    </>
  );
}
