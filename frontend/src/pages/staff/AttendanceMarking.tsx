import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, CheckCircle2, Clock, Info, Save, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, DAYS, EmptyState, PageHeader, QueryView, Segmented, TableSkeleton, fmtDate, initials } from '../../components/ui';
import { useToast } from '../../components/Feedback';
import { courseOpts, prof, todayStr, useCourses, useRoster } from './shared';

type Status = 'present' | 'late' | 'absent' | 'excused';
const OPTIONS: { value: Status; label: string; icon: JSX.Element }[] = [
  { value: 'present', label: 'Present', icon: <CheckCircle2 size={15} /> }, { value: 'late', label: 'Late', icon: <Clock size={15} /> },
  { value: 'absent', label: 'Absent', icon: <XCircle size={15} /> }, { value: 'excused', label: 'Excused', icon: <ShieldCheck size={15} /> },
];

export function AttendanceMarking() {
  const [params, setParams] = useSearchParams();
  const courses = useCourses();
  const courseId = params.get('course') ?? '';
  const date = params.get('date') ?? todayStr();
  const set = (k: string, v: string) => setParams(p => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  return (
    <>
      <PageHeader eyebrow="Attendance" title="Mark attendance" sub="Choose a course and date, set each student’s status, then save. You can correct a saved sheet at any time." />
      <Card>
        <div className="form-grid">
          <label className="field">Course
            <select className="input" value={courseId} onChange={e => set('course', e.target.value)} aria-label="Course"><option value="">Select a course…</option>{courseOpts(courses.data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          </label>
          <label className="field">Class date
            <input className="input" type="date" value={date} max={todayStr()} onChange={e => set('date', e.target.value)} aria-label="Class date" />
          </label>
        </div>
      </Card>
      {!courseId ? <EmptyState title="Choose a course" text="Select a course above to load its enrolled students." icon={<CheckCheck size={26} />} /> : <Sheet key={`${courseId}|${date}`} courseId={courseId} date={date} />}
    </>
  );
}

function Sheet({ courseId, date }: { courseId: string; date: string }) {
  const roster = useRoster(courseId);
  const saved = useQuery({ queryKey: ['sheet', courseId, date], queryFn: () => api<{ student_id: string; status: Status }[]>(`/attendance/sheet?course_id=${courseId}&date=${date}`) });
  const slots = useQuery({ queryKey: ['timetable'], queryFn: () => api<{ course_id: string; day_of_week: number }[]>('/timetable') });
  const [edits, setEdits] = useState<Record<string, Status>>({});
  const qc = useQueryClient(), toast = useToast();
  const savedMap = useMemo(() => Object.fromEntries((saved.data ?? []).map(r => [r.student_id, r.status])) as Record<string, Status>, [saved.data]);
  const statusOf = (id: string): Status | undefined => edits[id] ?? savedMap[id];
  const dow = new Date(`${date}T12:00:00`).getDay();
  const scheduled = slots.data?.some(s => s.course_id === courseId && s.day_of_week === dow);
  const save = useMutation({
    mutationFn: (records: { student_id: string; status: Status }[]) => api<{ saved: number }>('/attendance', { method: 'POST', body: JSON.stringify({ course_id: courseId, attended_on: date, records }) }),
    onSuccess: r => { toast.success(`Attendance saved for ${r.saved} students on ${fmtDate(date)}.`); setEdits({}); ['sheet', 'attendance', 'dashboard', 'dashboard-teacher', 'analytics'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Could not save attendance.'),
  });
  return (
    <QueryView q={roster} skeleton={<TableSkeleton />} empty={d => d.length === 0} emptyTitle="No students enrolled" emptyText="Enrol students in this course first.">{rows => {
      const marked = rows.filter(r => statusOf(r.student_id)).length, all = marked === rows.length;
      const isEdit = (saved.data?.length ?? 0) > 0, dirty = Object.keys(edits).length > 0;
      const counts = (['present', 'late', 'absent', 'excused'] as Status[]).map(s => ({ s, n: rows.filter(r => statusOf(r.student_id) === s).length }));
      return (
        <>
          {isEdit && <div className="note"><Info size={15} style={{ verticalAlign: '-2px' }} /> Attendance for <b>{fmtDate(date)}</b> was already saved. You are editing that sheet; saving replaces those entries (no duplicates are created).</div>}
          {scheduled === false && <div className="note"><Info size={15} style={{ verticalAlign: '-2px' }} /> No class is scheduled for this course on {DAYS[dow]}. You can still record a make-up session.</div>}
          <Card title={`${rows.length} enrolled students`} action={<div className="row"><Button size="sm" icon={<CheckCheck size={15} />} onClick={() => setEdits(Object.fromEntries(rows.map(r => [r.student_id, 'present' as Status])))}>Mark all present</Button></div>}>
            <div role="list" aria-label="Students">{rows.map(r => {
              const p = prof(r), st = statusOf(r.student_id);
              return (
                <div className="mark-row" role="listitem" key={r.student_id}>
                  <div className="who"><span className="avatar" aria-hidden>{initials(p?.full_name)}</span><div><b>{p?.full_name}</b><small>{p?.roll_number ?? '—'}</small></div></div>
                  <Segmented tone label={`Attendance status for ${p?.full_name}`} value={(st ?? '') as Status} onChange={v => setEdits(e => ({ ...e, [r.student_id]: v }))} options={OPTIONS} />
                </div>);
            })}</div>
          </Card>
          <div className="sticky-save">
            <div className="row" style={{ gap: 8 }}>{counts.map(c => <Badge key={c.s} className={`pill-${c.s}`}>{c.n} {c.s}</Badge>)}<small>{marked}/{rows.length} marked</small></div>
            <Button variant="primary" icon={<Save size={17} />} loading={save.isPending} disabled={!all || (isEdit && !dirty)}
              title={!all ? 'Set a status for every student first' : undefined}
              onClick={() => save.mutate(rows.map(r => ({ student_id: r.student_id, status: statusOf(r.student_id)! })))}>{isEdit ? 'Update attendance' : 'Save attendance'}</Button>
          </div>
        </>
      );
    }}</QueryView>
  );
}
