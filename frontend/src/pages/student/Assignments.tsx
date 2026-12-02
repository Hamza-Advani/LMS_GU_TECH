import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, MessageSquare, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, EmptyState, PageHeader, QueryView, Tabs, fmtDate, fmtDateTime } from '../../components/ui';
import { useToast } from '../../components/Feedback';

type Asg = { id: string; title: string; description?: string | null; due_at: string | null; max_marks: number; courses: { code: string; title: string } | { code: string; title: string }[] | null };
type Sub = { id: string; assignment_id: string; text_response?: string | null; submitted_at: string; marks_awarded: number | null; feedback?: string | null };
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
const dueLabel = (iso: string | null) => {
  if (!iso) return 'No deadline'; const ms = new Date(iso).getTime() - Date.now(); const d = Math.ceil(ms / 864e5);
  return ms < 0 ? `Closed ${fmtDate(iso)}` : d <= 1 ? `Due ${fmtDateTime(iso)} (today/tomorrow)` : `Due ${fmtDate(iso)} · in ${d} days`;
};

export function Assignments() {
  const asg = useQuery({ queryKey: ['assignments-full'], queryFn: () => api<Asg[]>('/assignments') });
  const subs = useQuery({ queryKey: ['submissions'], queryFn: () => api<Sub[]>('/submissions') });
  const [tab, setTab] = useState<'pending' | 'submitted' | 'all'>('pending');
  const [openId, setOpenId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const qc = useQueryClient();
  const toast = useToast();
  const submit = useMutation({
    mutationFn: (assignment_id: string) => api('/submissions', { method: 'POST', body: JSON.stringify({ assignment_id, text_response: text }) }),
    onSuccess: () => { toast.success('Your work was submitted.'); setOpenId(null); setText(''); setErr(''); ['submissions', 'notifications', 'dashboard'].forEach(k => qc.invalidateQueries({ queryKey: [k] })); },
    onError: e => setErr(e instanceof Error ? e.message : 'Submission failed.'),
  });
  const subOf = useMemo(() => new Map((subs.data ?? []).map(s => [s.assignment_id, s])), [subs.data]);
  return (
    <>
      <PageHeader eyebrow="Coursework" title="Assignments" sub="Deadlines, instructions, your submission status and feedback." />
      <Tabs label="Assignment filter" value={tab} onChange={setTab} options={[{ value: 'pending', label: 'To do' }, { value: 'submitted', label: 'Submitted' }, { value: 'all', label: 'All' }]} />
      <QueryView q={asg} empty={d => d.length === 0} emptyTitle="No assignments yet" emptyText="Assignments from your courses appear here.">{all => {
        const list = all.filter(a => tab === 'all' || (tab === 'submitted') === subOf.has(a.id));
        if (!list.length) return <EmptyState title={tab === 'pending' ? 'Nothing to do' : 'No submissions yet'} text={tab === 'pending' ? 'You are all caught up.' : 'Submitted work will be listed here.'} />;
        return (
          <div className="stack">{list.map(a => {
            const s = subOf.get(a.id), c = one(a.courses), closed = !!a.due_at && new Date(a.due_at) < new Date();
            const state = s ? (s.marks_awarded != null ? 'Graded' : 'Submitted') : closed ? 'Overdue' : 'Pending';
            return (
              <Card key={a.id} className="">
                <div className="spread"><div><span className="chip">{c?.code}</span><h3 style={{ fontSize: 18, marginTop: 8 }}>{a.title}</h3></div><Badge tone={state === 'Graded' ? 'maroon' : state === 'Submitted' ? 'tint' : state === 'Overdue' ? 'dark' : 'default'}>{state}</Badge></div>
                {a.description && <p style={{ margin: '10px 0', lineHeight: 1.55 }}>{a.description}</p>}
                <p className="muted row" style={{ fontSize: 13.5, fontWeight: 600 }}><CalendarClock size={15} /> {dueLabel(a.due_at)} · {a.max_marks} marks{s ? ` · submitted ${fmtDateTime(s.submitted_at)}` : ''}</p>
                {s?.marks_awarded != null && <p style={{ marginTop: 10, fontWeight: 800 }}>Score: {s.marks_awarded} / {a.max_marks}</p>}
                {s?.feedback && <div className="note" style={{ marginTop: 10 }}><MessageSquare size={14} style={{ verticalAlign: '-2px' }} /> <b>Feedback:</b> {s.feedback}</div>}
                {!s && openId !== a.id && <div style={{ marginTop: 14 }}><Button variant="primary" size="sm" onClick={() => { setOpenId(a.id); setErr(''); }} icon={<Send size={15} />}>Submit work</Button></div>}
                {openId === a.id && (
                  <form style={{ marginTop: 14 }} onSubmit={e => { e.preventDefault(); if (!text.trim()) { setErr('Write your response first.'); return; } submit.mutate(a.id); }} aria-label={`Submit ${a.title}`}>
                    <label className="field">Your response<textarea className="input" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="Type your response…" /></label>
                    {err && <div className="alert" role="alert">{err}</div>}
                    <div className="row"><Button variant="primary" type="submit" loading={submit.isPending}>Submit</Button><Button onClick={() => setOpenId(null)}>Cancel</Button></div>
                  </form>)}
              </Card>);
          })}</div>
        );
      }}</QueryView>
    </>
  );
}
