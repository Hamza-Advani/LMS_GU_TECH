import { useQuery } from '@tanstack/react-query';
import { Award } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, PageHeader, ProgressBar, QueryView, fmtDate } from '../../components/ui';

type R = {
  gpa: number | null; gradingNote: string;
  courses: { course: { id: string; code: string; title: string; credit_hours: number }; items: { id: string; assessment: string; score: number; max_score: number; weightage: number | null; feedback?: string | null; created_at: string }[];
    result: { rawObtained: number; rawTotal: number; weighted: boolean; weightedObtained: number | null; weightedTotal: number | null; percentage: number | null; grade: string | null } }[];
};

export function Results() {
  const q = useQuery({ queryKey: ['results'], queryFn: () => api<R>('/results') });
  return (
    <>
      <PageHeader eyebrow="Academics" title="Marks & results" sub="Only results your instructors have published are shown here." />
      <QueryView q={q} empty={d => d.courses.length === 0} emptyTitle="No results published yet" emptyText="Results appear here once your instructors publish them.">{d => (
        <>
          <Card tint>
            <div className="row" style={{ gap: 18 }}>
              <span className="ico" style={{ display: 'grid', placeItems: 'center', width: 64, height: 64, borderRadius: 20, background: 'var(--m-700)', color: '#fff' }}><Award size={30} /></span>
              <div className="grow"><small>Semester GPA (credit-weighted)</small><p style={{ fontSize: 40, fontWeight: 900, lineHeight: 1.1, letterSpacing: '-.03em' }}>{d.gpa ?? '—'}<small style={{ fontSize: 15, marginLeft: 6 }}>/ 4.00</small></p><small>{d.gradingNote}</small></div>
            </div>
          </Card>
          <div className="stack">{d.courses.map(c => (
            <Card key={c.course.id}>
              <div className="spread" style={{ marginBottom: 12 }}>
                <div><span className="chip">{c.course.code}</span><h3 style={{ fontSize: 19, marginTop: 8 }}>{c.course.title}</h3><small>{c.result.rawObtained}/{c.result.rawTotal} marks{c.result.weighted ? ` · weighted ${c.result.weightedObtained}/${c.result.weightedTotal}` : ''} · {c.course.credit_hours} credit hours</small></div>
                <div style={{ textAlign: 'right' }}><Badge tone="maroon" className="">{c.result.grade ?? '—'}</Badge><p style={{ fontSize: 26, fontWeight: 900 }}>{c.result.percentage === null ? '—' : `${c.result.percentage}%`}</p></div>
              </div>
              <ProgressBar label={`${c.course.code} result`} value={c.result.percentage} />
              <div className="table-wrap stackable" style={{ marginTop: 16 }}><table className="table"><caption className="sr-only">{c.course.title} assessments</caption>
                <thead><tr><th>Assessment</th><th>Obtained</th><th>Weight</th><th>Date</th></tr></thead>
                <tbody>{c.items.map(r => <tr key={r.id}><td data-label="Assessment">{r.assessment}{r.feedback && <small className="block">{r.feedback}</small>}</td><td data-label="Obtained" className="num"><b>{r.score}</b>/{r.max_score}</td><td data-label="Weight">{r.weightage != null ? `${r.weightage}%` : '—'}</td><td data-label="Date">{fmtDate(r.created_at)}</td></tr>)}</tbody></table></div>
            </Card>))}
          </div>
        </>)}
      </QueryView>
    </>
  );
}
