import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, GraduationCap, Info, Save } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, EmptyState, PageHeader, QueryView, TableSkeleton, initials } from '../../components/ui';
import { useConfirm, useToast } from '../../components/Feedback';
import { courseOpts, prof, useCourses, useRoster } from './shared';

type Mark = { id: string; student_id: string; assessment: string; score: number; max_score: number; weightage: number | null; published: boolean };
const NEW = '__new__';

export function MarksEntry() {
  const courses = useCourses();
  const [courseId, setCourseId] = useState('');
  return (
    <>
      <PageHeader eyebrow="Assessment" title="Marks & results" sub="Enter marks per assessment, save them as a draft, then publish when students may see them." />
      <Card><label className="field" style={{ margin: 0 }}>Course
        <select className="input" value={courseId} onChange={e => setCourseId(e.target.value)} aria-label="Course"><option value="">Select a course…</option>{courseOpts(courses.data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      </label></Card>
      {courseId ? <Grid key={courseId} courseId={courseId} /> : <EmptyState title="Choose a course" text="Select a course to enter or review marks." icon={<GraduationCap size={26} />} />}
    </>
  );
}

function Grid({ courseId }: { courseId: string }) {
  const roster = useRoster(courseId);
  const marks = useQuery({ queryKey: ['marks-manage', courseId], queryFn: () => api<Mark[]>(`/results/manage?course_id=${courseId}`) });
  const [sel, setSel] = useState<string>('');
  const [name, setName] = useState(''), [max, setMax] = useState(''), [weight, setWeight] = useState('');
  const [scores, setScores] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const qc = useQueryClient(), toast = useToast(), confirm = useConfirm();
  const assessments = useMemo(() => {
    const m = new Map<string, { name: string; max: number; weight: number | null; published: number; total: number }>();
    for (const r of marks.data ?? []) { const a = m.get(r.assessment) ?? { name: r.assessment, max: r.max_score, weight: r.weightage, published: 0, total: 0 }; a.total++; if (r.published) a.published++; m.set(r.assessment, a); }
    return [...m.values()];
  }, [marks.data]);
  const current = assessments.find(a => a.name === sel);
  const isNew = sel === NEW;

  function choose(v: string) {
    setSel(v); setTouched(false);
    if (v === NEW || !v) { setName(''); setMax(''); setWeight(''); setScores({}); return; }
    const a = assessments.find(x => x.name === v)!;
    setName(a.name); setMax(String(a.max)); setWeight(a.weight == null ? '' : String(a.weight));
    setScores(Object.fromEntries((marks.data ?? []).filter(r => r.assessment === v).map(r => [r.student_id, String(r.score)])));
  }
  const maxN = Number(max);
  const err = (id: string) => { const s = scores[id]; if (s === undefined || s === '') return ''; const n = Number(s); return Number.isNaN(n) || n < 0 ? 'Enter a number ≥ 0' : max && n > maxN ? `Max ${maxN}` : ''; };
  const refresh = () => { ['marks-manage', 'results', 'dashboard', 'dashboard-teacher', 'dashboard-admin', 'analytics'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); };

  const save = useMutation({
    mutationFn: (records: { student_id: string; score: number }[]) => api<{ saved: number }>('/results/bulk', { method: 'POST', body: JSON.stringify({ course_id: courseId, assessment: name.trim(), max_score: maxN, weightage: weight ? Number(weight) : null, records }) }),
    onSuccess: r => { toast.success(`Saved marks for ${r.saved} students (not visible to students until published).`); setTouched(false); setSel(name.trim()); refresh(); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Could not save marks.'),
  });
  const publish = useMutation({
    mutationFn: (published: boolean) => api<{ updated: number }>('/results/publish', { method: 'POST', body: JSON.stringify({ course_id: courseId, assessment: current!.name, published }) }),
    onSuccess: (r, published) => { toast.success(published ? `Published to ${r.updated} students.` : 'Unpublished. Students can no longer see these marks.'); refresh(); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Could not change publication.'),
  });

  return (
    <QueryView q={roster} skeleton={<TableSkeleton />} empty={d => d.length === 0} emptyTitle="No students enrolled" emptyText="Enrol students in this course first.">{rows => {
      const filled = rows.filter(r => scores[r.student_id] !== undefined && scores[r.student_id] !== '');
      const invalid = rows.some(r => err(r.student_id)); const ready = !!name.trim() && name.trim().length >= 2 && maxN > 0 && filled.length > 0 && !invalid;
      return (
        <>
          <Card title="Assessment" icon={<GraduationCap size={17} />} action={current && <Badge tone={current.published === current.total ? 'maroon' : current.published ? 'tint' : 'dark'}>{current.published === current.total ? 'Published' : current.published ? 'Partly published' : 'Draft (hidden from students)'}</Badge>}>
            <div className="form-grid">
              <label className="field wide">Choose assessment
                <select className="input" value={sel} onChange={e => choose(e.target.value)} aria-label="Assessment">
                  <option value="">Select an assessment…</option>{assessments.map(a => <option key={a.name} value={a.name}>{a.name} ({a.published === a.total ? 'published' : 'draft'})</option>)}<option value={NEW}>＋ New assessment…</option>
                </select>
              </label>
              {sel && <>
                <label className="field">Assessment name<input className="input" data-field="assessment" value={name} onChange={e => { setName(e.target.value); setTouched(true); }} disabled={!isNew} placeholder="e.g. Midterm Exam" /></label>
                <label className="field">Maximum marks<input className="input" data-field="max" type="number" min={1} step="0.5" value={max} onChange={e => { setMax(e.target.value); setTouched(true); }} /></label>
                <label className="field">Weightage % of the course <span className="hint">(optional)</span><input className="input" data-field="weight" type="number" min={1} max={100} value={weight} onChange={e => { setWeight(e.target.value); setTouched(true); }} /></label>
              </>}
            </div>
          </Card>
          {sel ? (
            <>
              <Card title="Obtained marks">
                <div role="list" aria-label="Student marks">{rows.map(r => {
                  const p = prof(r), e = err(r.student_id);
                  return (
                    <div className="mark-row" role="listitem" key={r.student_id}>
                      <div className="who"><span className="avatar" aria-hidden>{initials(p?.full_name)}</span><div><b>{p?.full_name}</b><small>{p?.roll_number ?? '—'}</small></div></div>
                      <div className="row" style={{ justifyContent: 'flex-end' }}>
                        <input className="input marks-input" type="number" inputMode="decimal" min={0} max={maxN || undefined} step="0.5" aria-label={`Marks for ${p?.full_name}`} aria-invalid={!!e}
                          value={scores[r.student_id] ?? ''} onChange={ev => { setScores(s => ({ ...s, [r.student_id]: ev.target.value })); setTouched(true); }} />
                        <span className="muted" style={{ fontWeight: 700, minWidth: 64 }}>/ {max || '—'}</span>
                        {e && <small role="alert" style={{ color: 'var(--m-700)', fontWeight: 800 }}>{e}</small>}
                      </div>
                    </div>);
                })}</div>
              </Card>
              <div className="sticky-save">
                <small>{filled.length}/{rows.length} entered{!isNew && ' · saving updates the existing entries'}</small>
                <div className="row">
                  {current && <Button icon={current.published === current.total ? <EyeOff size={16} /> : <Eye size={16} />} loading={publish.isPending} disabled={touched}
                    title={touched ? 'Save your changes first' : undefined}
                    onClick={async () => { const to = current.published !== current.total; if (!to && !(await confirm({ title: 'Unpublish these marks?', message: 'Students will no longer see them until you publish again.', confirmLabel: 'Unpublish', danger: true }))) return; publish.mutate(to); }}>
                    {current.published === current.total ? 'Unpublish' : 'Publish to students'}</Button>}
                  <Button variant="primary" icon={<Save size={17} />} loading={save.isPending} disabled={!ready}
                    onClick={() => save.mutate(filled.map(r => ({ student_id: r.student_id, score: Number(scores[r.student_id]) })))}>Save marks</Button>
                </div>
              </div>
              {!ready && touched && <div className="note"><Info size={15} style={{ verticalAlign: '-2px' }} /> Enter an assessment name, a maximum greater than 0, and at least one valid mark ({`each ≤ ${max || 'maximum'}`}).</div>}
            </>
          ) : <EmptyState title="Select or create an assessment" text="Pick an existing assessment to review or edit its marks, or choose “New assessment”." icon={<GraduationCap size={26} />} />}
        </>
      );
    }}</QueryView>
  );
}
