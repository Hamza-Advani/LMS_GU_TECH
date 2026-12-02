import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Clock, Download, FileText, GraduationCap, Percent, User, Users } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Badge, Button, Card, DAYS, EmptyState, PageHeader, ProgressBar, ProgressRing, QueryView, fmtDate, hhmm } from '../../components/ui';
import { useCrumbLabel } from '../../components/Shell';
import { useToast } from '../../components/Feedback';
import { ATTENDANCE_THRESHOLD } from '../dashboards/StudentDashboard';

export type Course = {
  id: string; code: string; title: string; description?: string | null; credit_hours: number; semester?: number | null; program?: string | null;
  instructor?: string | null; teacher_id?: string | null; progress?: { assignmentsDone: number; assignmentsTotal: number; assessedWeight: number };
};

export function Courses() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ['courses'], queryFn: () => api<Course[]>('/courses') });
  const student = profile?.role === 'student';
  return (
    <>
      <PageHeader eyebrow={student ? 'Academics' : 'Teaching'} title={student ? 'My courses' : 'My courses'} sub={student ? 'Courses you are enrolled in this semester, with your progress in each.' : 'Courses assigned to you. Open one for attendance and result analytics.'} />
      <QueryView q={q} empty={d => d.length === 0} emptyTitle={student ? 'You are not enrolled in any course yet' : 'No courses assigned'} emptyText="Contact the administrator if this looks wrong.">{d => (
        <div className="grid g3">{d.map(c => (
          <Link key={c.id} to={`/courses/${c.id}`} className="card clickable" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <div className="spread"><span className="chip">{c.code}</span><Badge>{c.credit_hours} credit hr</Badge></div>
            <h3 style={{ fontSize: 19 }}>{c.title}</h3>
            <p className="muted" style={{ fontSize: 14.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{c.description || 'Open this course for schedule, materials and assignments.'}</p>
            {c.instructor && <div className="row" style={{ fontSize: 14, fontWeight: 600 }}><User size={15} /> {c.instructor}</div>}
            {student && c.progress && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div className="spread" style={{ fontSize: 12.5, fontWeight: 700 }}><span>Coursework</span><span>{c.progress.assignmentsDone}/{c.progress.assignmentsTotal} assignments</span></div>
                <ProgressBar label={`${c.code} coursework progress`} value={c.progress.assignmentsTotal ? (c.progress.assignmentsDone / c.progress.assignmentsTotal) * 100 : 0} />
                <div className="spread" style={{ fontSize: 12.5, fontWeight: 700 }}><span>Assessed so far</span><span>{c.progress.assessedWeight}% of course</span></div>
                <ProgressBar label={`${c.code} assessed weight`} value={c.progress.assessedWeight} />
              </div>
            )}
            <span className="row" style={{ fontWeight: 800, color: 'var(--m-700)' }}>Open course <ArrowRight size={16} /></span>
          </Link>))}
        </div>)}
      </QueryView>
    </>
  );
}

type Overview = {
  course: Course;
  slots: { id: string; day_of_week: number; start_time: string; end_time: string; room: string | null }[];
  attendance: { percentage: number | null; attended: number; total: number; recent: { attended_on: string; status: string }[] };
  marks: { id: string; assessment: string; score: number; max_score: number; weightage: number | null }[];
  result: { percentage: number | null; grade: string | null; weighted: boolean; rawObtained: number; rawTotal: number };
};
type Res = { id: string; title: string; description?: string | null; file_name: string; file_size?: number; course_id: string };
type Asg = { id: string; title: string; due_at: string | null; max_marks: number; course_id: string };
type Analytics = { course: { code: string; title: string }; students: { student_id: string; name: string; roll: string; attendance: number | null; sessions: number; resultPercent: number | null }[]; averages: { attendance: number | null; result: number | null }; belowThreshold: number };

export function CourseDetail() {
  const { id = '' } = useParams();
  const { profile } = useAuth();
  const toast = useToast();
  const isStudent = profile?.role === 'student';
  const ov = useQuery({ queryKey: ['course', id], queryFn: () => api<Overview>(`/courses/${id}/overview`) });
  const res = useQuery({ queryKey: ['resources'], queryFn: () => api<Res[]>('/resources') });
  const asg = useQuery({ queryKey: ['assignments'], queryFn: () => api<Asg[]>('/assignments') });
  const an = useQuery({ queryKey: ['analytics', id], queryFn: () => api<Analytics>(`/courses/${id}/analytics`), enabled: !isStudent });
  const [busy, setBusy] = useState<string | null>(null);
  useCrumbLabel(ov.data ? `${ov.data.course.code}` : null);
  async function download(rid: string) {
    setBusy(rid);
    try { const { url } = await api<{ url: string }>(`/resources/${rid}/download`); window.open(url, '_blank', 'noopener'); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Download failed.'); } finally { setBusy(null); }
  }
  return (
    <QueryView q={ov}>{({ course: c, slots, attendance: a, marks, result }) => {
      const mats = (res.data ?? []).filter(r => r.course_id === id), tasks = (asg.data ?? []).filter(x => x.course_id === id);
      return (
        <>
          <PageHeader eyebrow={c.code} title={c.title} sub={`${c.credit_hours} credit hours${c.instructor ? ` · Instructor: ${c.instructor}` : ''}${c.semester ? ` · Semester ${c.semester}` : ''}`} />
          {c.description && <Card><p style={{ lineHeight: 1.6 }}>{c.description}</p></Card>}
          {isStudent && (
            <div className="grid g2">
              <Card title="Your attendance" icon={<Percent size={17} />}>
                <div className="row" style={{ gap: 18 }}>
                  <ProgressRing value={a.percentage} low={a.percentage !== null && a.percentage < ATTENDANCE_THRESHOLD} label="Course attendance" />
                  <div><b>{a.total ? `${a.attended} of ${a.total} classes attended` : 'No attendance recorded yet'}</b><p className="muted" style={{ fontSize: 14, marginTop: 4 }}>Excused sessions are not counted.</p></div>
                </div>
              </Card>
              <Card title="Result so far" icon={<GraduationCap size={17} />}>
                <div className="row" style={{ gap: 18 }}>
                  <ProgressRing value={result.percentage} label="Course result" />
                  <div><b style={{ fontSize: 22 }}>{result.grade ?? '—'}</b><p className="muted" style={{ fontSize: 14, marginTop: 4 }}>{marks.length ? `${marks.length} published assessment${marks.length > 1 ? 's' : ''} · ${result.rawObtained}/${result.rawTotal} marks` : 'No published marks yet'}</p></div>
                </div>
              </Card>
            </div>
          )}
          {!isStudent && an.data && (
            <Card title="Class analytics" icon={<BarChart3 size={17} />} action={<Badge tone="tint">{an.data.students.length} students</Badge>}>
              <div className="grid g3" style={{ marginBottom: 14 }}>
                <div><small>Average attendance</small><p style={{ fontSize: 26, fontWeight: 900 }}>{an.data.averages.attendance ?? '—'}{an.data.averages.attendance != null && '%'}</p></div>
                <div><small>Average result (published)</small><p style={{ fontSize: 26, fontWeight: 900 }}>{an.data.averages.result ?? '—'}{an.data.averages.result != null && '%'}</p></div>
                <div><small>Below {ATTENDANCE_THRESHOLD}% attendance</small><p style={{ fontSize: 26, fontWeight: 900 }}>{an.data.belowThreshold}</p></div>
              </div>
              <div className="table-wrap stackable"><table className="table"><caption className="sr-only">Per-student analytics</caption>
                <thead><tr><th>Roll no.</th><th>Student</th><th>Attendance</th><th>Result</th></tr></thead>
                <tbody>{an.data.students.map(s => <tr key={s.student_id}><td data-label="Roll no.">{s.roll}</td><td data-label="Student">{s.name}</td>
                  <td data-label="Attendance">{s.attendance == null ? '—' : <Badge tone={s.attendance < ATTENDANCE_THRESHOLD ? 'dark' : 'tint'}>{s.attendance}%</Badge>}</td>
                  <td data-label="Result">{s.resultPercent == null ? '—' : `${s.resultPercent}%`}</td></tr>)}</tbody></table></div>
            </Card>
          )}
          <div className="grid g2">
            <Card title="Class schedule" icon={<Clock size={17} />}>
              {slots.length === 0 ? <p className="muted">No scheduled classes.</p> : <ul className="list">{slots.map(s => <li key={s.id}><span className="time">{DAYS[s.day_of_week].slice(0, 3)}</span><span className="grow"><b>{hhmm(s.start_time)} – {hhmm(s.end_time)}</b><small>{s.room ? `Room ${s.room}` : 'Room to be announced'}</small></span></li>)}</ul>}
            </Card>
            <Card title="Course materials" icon={<FileText size={17} />}>
              <QueryView q={res} empty={() => mats.length === 0} emptyTitle="No materials yet" emptyText="Your instructor has not uploaded materials.">{() => (
                <ul className="list">{mats.map(r => <li key={r.id}><span className="grow"><b>{r.title}</b><small>{r.file_name}</small></span><Button size="sm" loading={busy === r.id} icon={<Download size={15} />} onClick={() => download(r.id)}>Download</Button></li>)}</ul>)}
              </QueryView>
            </Card>
          </div>
          {isStudent && marks.length > 0 && (
            <Card title="Published marks" icon={<GraduationCap size={17} />}>
              <div className="table-wrap stackable"><table className="table"><caption className="sr-only">Marks</caption><thead><tr><th>Assessment</th><th>Marks</th><th>Weight</th></tr></thead>
                <tbody>{marks.map(m => <tr key={m.id}><td data-label="Assessment">{m.assessment}</td><td data-label="Marks" className="num">{m.score}/{m.max_score}</td><td data-label="Weight">{m.weightage != null ? `${m.weightage}%` : '—'}</td></tr>)}</tbody></table></div>
            </Card>
          )}
          <Card title="Assignments" icon={<Users size={17} />} action={<Link className="btn btn-sm btn-ghost" to={isStudent ? '/assignments' : '/teach/assignments'}>Open</Link>}>
            {tasks.length === 0 ? <EmptyState title="No assignments" text="Assignments for this course will appear here." /> : <ul className="list">{tasks.map(x => <li key={x.id}><span className="grow"><b>{x.title}</b><small>{x.max_marks} marks</small></span><Badge>Due {fmtDate(x.due_at)}</Badge></li>)}</ul>}
          </Card>
        </>
      );
    }}</QueryView>
  );
}
