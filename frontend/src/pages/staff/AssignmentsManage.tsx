import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, PageHeader, QueryView, Segmented, Tabs, TableSkeleton, fmtDateTime } from '../../components/ui';
import { useToast } from '../../components/Feedback';
import { ResourcePage } from '../../components/ResourcePage';
import { courseOpts, toNum, useCourses } from './shared';

type Asg = { id: string; course_id: string; title: string; description?: string | null; due_at: string | null; max_marks: number; courses: { code: string } | { code: string }[] | null };
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
const localInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export function AssignmentsManage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'submissions' ? 'submissions' : 'assignments';
  const courses = useCourses();
  const tabs = <Tabs label="Assignments sections" value={tab} onChange={v => setParams(v === 'assignments' ? {} : { tab: v })} options={[{ value: 'assignments', label: 'Assignments' }, { value: 'submissions', label: 'Student submissions' }]} />;
  if (tab === 'submissions') return <><PageHeader eyebrow="Coursework" title="Student submissions" sub="Review each student’s work, give marks (out of the assignment maximum) and written feedback." />{tabs}<Submissions /></>;
  return (
    <ResourcePage<Asg> eyebrow="Coursework" title="Assignments" sub="Create assignments with deadlines and review what students submit." noun="assignment" beforeBody={tabs}
      queryKey={['assignments-full']} listPath="/assignments" createPath="/assignments" updatePath={id => `/assignments/${id}`} deletePath={id => `/assignments/${id}`} invalidate={['assignments', 'dashboard', 'dashboard-teacher', 'notifications']}
      searchText={a => `${a.title} ${one(a.courses)?.code ?? ''}`} filters={[{ key: 'course', label: 'All courses', options: courseOpts(courses.data), match: (a, v) => a.course_id === v }]}
      columns={[{ key: 'c', header: 'Course', render: a => <span className="chip">{one(a.courses)?.code}</span> }, { key: 't', header: 'Title', render: a => <b>{a.title}</b> }, { key: 'd', header: 'Due', render: a => a.due_at ? fmtDateTime(a.due_at) : 'No deadline' }, { key: 'm', header: 'Marks', className: 'num', render: a => a.max_marks }]}
      fields={[{ name: 'course_id', label: 'Course', type: 'select', options: courseOpts(courses.data), only: 'create' }, { name: 'title', label: 'Title', maxLength: 200 }, { name: 'max_marks', label: 'Maximum marks', type: 'number', min: 1, max: 10000 }, { name: 'due_at', label: 'Due date & time', type: 'datetime-local', optional: true }, { name: 'description', label: 'Instructions', type: 'textarea', optional: true }]}
      toValues={a => ({ title: a.title, max_marks: String(a.max_marks), due_at: localInput(a.due_at), description: a.description ?? '' })}
      toBody={(v, editing) => ({ ...(editing ? {} : { course_id: v.course_id }), title: v.title.trim(), max_marks: toNum(v.max_marks), due_at: v.due_at ? new Date(v.due_at).toISOString() : undefined, description: v.description || undefined })}
      rowActions={a => <Button size="sm" onClick={() => setParams({ tab: 'submissions' })} aria-label={`Review submissions for ${a.title}`}>Submissions</Button>}
      deleteMessage={a => `“${a.title}” and all student submissions for it will be removed.`} />
  );
}

type Sub = { id: string; text_response: string | null; submitted_at: string; marks_awarded: number | null; feedback: string | null; assignment: { id: string; title: string; max_marks: number; course_id: string; code?: string } | null; student: { full_name: string; roll_number: string | null } | null };

function Submissions() {
  const courses = useCourses();
  const [course, setCourse] = useState('');
  const [status, setStatus] = useState<'pending' | 'graded' | 'all'>('pending');
  const q = useQuery({ queryKey: ['teacher-submissions', status, course], queryFn: () => api<Sub[]>(`/teacher/submissions?status=${status}${course ? `&course_id=${course}` : ''}`) });
  return (
    <>
      <div className="toolbar">
        <select className="input" aria-label="Filter by course" value={course} onChange={e => setCourse(e.target.value)}><option value="">All courses</option>{courseOpts(courses.data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        <Segmented label="Submission status" value={status} onChange={setStatus} options={[{ value: 'pending', label: 'Needs grading' }, { value: 'graded', label: 'Graded' }, { value: 'all', label: 'All' }]} />
      </div>
      <QueryView q={q} skeleton={<TableSkeleton />} empty={d => d.length === 0} emptyTitle={status === 'pending' ? 'Nothing to grade' : 'No submissions'} emptyText="Student submissions will appear here.">{rows => (
        <div className="stack">{rows.map(s => <SubmissionCard key={s.id} s={s} />)}</div>
      )}</QueryView>
    </>
  );
}

function SubmissionCard({ s }: { s: Sub }) {
  const max = s.assignment?.max_marks ?? 0;
  const [marks, setMarks] = useState(s.marks_awarded == null ? '' : String(s.marks_awarded));
  const [fb, setFb] = useState(s.feedback ?? '');
  const [err, setErr] = useState('');
  const qc = useQueryClient(), toast = useToast();
  const grade = useMutation({
    mutationFn: () => api(`/submissions/${s.id}/grade`, { method: 'PATCH', body: JSON.stringify({ marks_awarded: Number(marks), feedback: fb.trim() || undefined }) }),
    onSuccess: () => { toast.success(`Grade saved for ${s.student?.full_name}.`); setErr(''); ['teacher-submissions', 'dashboard-teacher', 'submissions', 'notifications'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); },
    onError: e => setErr(e instanceof Error ? e.message : 'Could not save the grade.'),
  });
  function submit(e: React.FormEvent) {
    e.preventDefault(); const n = Number(marks);
    if (marks === '' || Number.isNaN(n) || n < 0) { setErr('Enter marks of 0 or more.'); return; }
    if (n > max) { setErr(`Marks cannot exceed the maximum (${max}).`); return; }
    setErr(''); grade.mutate();
  }
  return (
    <Card>
      <div className="spread"><div><span className="chip">{s.assignment?.code}</span><h3 style={{ fontSize: 17, marginTop: 8 }}>{s.assignment?.title}</h3><small>{s.student?.full_name} · {s.student?.roll_number ?? '—'} · submitted {fmtDateTime(s.submitted_at)}</small></div>
        <Badge tone={s.marks_awarded != null ? 'maroon' : 'tint'}>{s.marks_awarded != null ? <><CheckCircle2 size={13} /> Graded {s.marks_awarded}/{max}</> : 'Needs grading'}</Badge></div>
      <div className="note" style={{ margin: '14px 0', whiteSpace: 'pre-wrap' }}>{s.text_response || 'No written response.'}</div>
      <form onSubmit={submit} aria-label={`Grade ${s.student?.full_name}`} noValidate>
        <div className="form-grid">
          <label className="field">Marks (out of {max})<input className="input" type="number" min={0} max={max} step="0.5" value={marks} onChange={e => setMarks(e.target.value)} aria-label={`Marks for ${s.student?.full_name}`} aria-invalid={!!err} /></label>
          <label className="field">Feedback <span className="hint">(optional)</span><input className="input" value={fb} onChange={e => setFb(e.target.value)} maxLength={500} aria-label={`Feedback for ${s.student?.full_name}`} /></label>
        </div>
        {err && <div className="alert" role="alert">{err}</div>}
        <Button variant="primary" type="submit" size="sm" loading={grade.isPending} icon={<Save size={15} />}>{s.marks_awarded != null ? 'Update grade' : 'Save grade'}</Button>
      </form>
    </Card>
  );
}
