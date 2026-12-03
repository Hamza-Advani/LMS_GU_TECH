import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, PageHeader, ProgressBar, ProgressRing, QueryView, cx, fmtDate } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { ATTENDANCE_THRESHOLD } from '../dashboards/StudentDashboard';

type Att = {
  overall: { percentage: number | null; attended: number; total: number };
  courses: { id: string; code: string; title: string; total: number; attended: number; percentage: number | null }[];
  history: { id: string; course_id: string; attended_on: string; status: string }[];
};
/** How many consecutive classes must be attended to reach the threshold: (A+n)/(T+n) >= t */
export const classesNeeded = (attended: number, total: number, t = ATTENDANCE_THRESHOLD / 100) => Math.max(0, Math.ceil((t * total - attended) / (1 - t)));
const STATUS_ICON: Record<string, JSX.Element> = { present: <CheckCircle2 size={13} />, late: <Clock size={13} />, absent: <XCircle size={13} />, excused: <ShieldCheck size={13} /> };

export function Attendance() {
  const q = useQuery({ queryKey: ['attendance'], queryFn: () => api<Att>('/attendance') });
  const [course, setCourse] = useState('');
  const [status, setStatus] = useState('');
  return (
    <>
      <PageHeader eyebrow="Academics" title="Attendance" sub={`Attendance below ${ATTENDANCE_THRESHOLD}% may affect exam eligibility. Excused sessions are not counted.`} />
      <QueryView q={q}>{d => {
        const name = (id: string) => d.courses.find(c => c.id === id)?.code ?? '';
        const o = d.overall.percentage, low = o !== null && o < ATTENDANCE_THRESHOLD;
        const count = (s: string) => d.history.filter(h => h.status === s).length;
        const rows = d.history.filter(h => (!course || h.course_id === course) && (!status || h.status === status));
        return (
          <>
            <div className="grid g2-1">
              <Card tint>
                <div className="row" style={{ gap: 22 }}>
                  <ProgressRing value={o} low={low} size={118} label="Overall attendance" />
                  <div className="grow">
                    <h3 style={{ fontSize: 20 }}>{o === null ? 'No attendance recorded yet' : low ? 'Below the eligibility target' : 'You are on track'}</h3>
                    <p className="muted" style={{ marginTop: 6 }}>{d.overall.total ? `${d.overall.attended} of ${d.overall.total} counted classes attended.` : 'Your percentage appears once your classes are marked.'}</p>
                    {low && <p style={{ marginTop: 10, fontWeight: 700 }}><AlertTriangle size={15} style={{ verticalAlign: '-2px' }} /> Attend the next <b>{classesNeeded(d.overall.attended, d.overall.total)}</b> classes in a row to reach {ATTENDANCE_THRESHOLD}%.</p>}
                  </div>
                </div>
              </Card>
              <Card title="Breakdown">
                <div className="grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                  {(['present', 'late', 'absent', 'excused'] as const).map(s => <div key={s} className="row" style={{ justifyContent: 'space-between', padding: '8px 12px', borderRadius: 12, background: 'var(--surface-2)' }}><Badge className={`pill-${s}`}>{STATUS_ICON[s]} {s === 'excused' ? 'leave' : s}</Badge><b style={{ fontSize: 20 }}>{count(s)}</b></div>)}
                </div>
              </Card>
            </div>

            <div className="grid g3">{d.courses.map(c => {
              const lowC = c.percentage !== null && c.percentage < ATTENDANCE_THRESHOLD;
              return (
                <Card key={c.id}>
                  <div className="spread"><span className="chip">{c.code}</span>{c.percentage !== null && <Badge tone={lowC ? 'dark' : 'tint'}>{c.percentage}%</Badge>}</div>
                  <h3 style={{ fontSize: 17, margin: '10px 0' }}>{c.title}</h3>
                  <ProgressBar label={`${c.code} attendance`} value={c.percentage} low={lowC} />
                  <p className="muted" style={{ fontSize: 13.5, marginTop: 10 }}>{c.percentage === null ? 'No records yet' : `${c.attended}/${c.total} classes${lowC ? ` · attend ${classesNeeded(c.attended, c.total)} more in a row to reach ${ATTENDANCE_THRESHOLD}%` : ''}`}</p>
                </Card>);
            })}</div>

            <Card title="Attendance history">
              <div className="toolbar">
                <select className="input" aria-label="Filter by course" value={course} onChange={e => setCourse(e.target.value)}><option value="">All courses</option>{d.courses.map(c => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}</select>
                <select className="input" aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['present', 'late', 'absent', 'excused'].map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select>
              </div>
              {rows.length === 0 ? <EmptyState title="No records" text="No attendance records match these filters." /> : (
                <DataTable caption="Attendance history" rows={rows.slice(0, 120)} rowKey={r => r.id} columns={[
                  { key: 'd', header: 'Date', render: r => fmtDate(r.attended_on) }, { key: 'c', header: 'Course', render: r => name(r.course_id) },
                  { key: 's', header: 'Status', render: r => <Badge className={cx(`pill-${r.status}`)}>{STATUS_ICON[r.status]} {r.status}</Badge> }]} />
              )}
            </Card>
          </>
        );
      }}</QueryView>
    </>
  );
}
