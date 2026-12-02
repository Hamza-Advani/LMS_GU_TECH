import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCheck, ClipboardList, Pencil } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Card, EmptyState, PageHeader, QueryView, Tabs, fmtDate, hhmm } from '../../components/ui';
import { useToast } from '../../components/Feedback';

export type Notifications = {
  announcements: { id: string; title: string; body: string; created_at: string; read: boolean }[];
  deadlines: { id: string; title: string; due_at: string; courses: { code: string } | { code: string }[] | null }[];
  exams: { id: string; title: string; exam_date: string; start_time: string; room: string | null; courses: { code: string } | { code: string }[] | null }[];
};
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);

export function NotificationsPage() {
  const q = useQuery({ queryKey: ['notifications'], queryFn: () => api<Notifications>('/notifications') });
  const [tab, setTab] = useState<'announcements' | 'deadlines' | 'exams'>('announcements');
  const qc = useQueryClient();
  const toast = useToast();
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const read = useMutation({ mutationFn: (id: string) => api(`/announcements/${id}/read`, { method: 'POST' }), onSuccess: refresh, onError: e => toast.error(e instanceof Error ? e.message : 'Could not update.') });
  const readAll = useMutation({
    mutationFn: async (ids: string[]) => { await Promise.all(ids.map(id => api(`/announcements/${id}/read`, { method: 'POST' }))); },
    onSuccess: () => { toast.success('All announcements marked as read.'); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not update.'),
  });
  return (
    <>
      <PageHeader eyebrow="Updates" title="Notifications" sub="Announcements, assignment deadlines and upcoming exams."
        action={q.data && q.data.announcements.some(a => !a.read) ? <Button icon={<CheckCheck size={16} />} loading={readAll.isPending} onClick={() => readAll.mutate(q.data!.announcements.filter(a => !a.read).map(a => a.id))}>Mark all as read</Button> : undefined} />
      <QueryView q={q}>{d => {
        const unread = d.announcements.filter(a => !a.read).length;
        return (
          <>
            <Tabs label="Notification type" value={tab} onChange={setTab} options={[
              { value: 'announcements', label: `Announcements${unread ? ` (${unread} new)` : ''}` }, { value: 'deadlines', label: `Deadlines (${d.deadlines.length})` }, { value: 'exams', label: `Exams (${d.exams.length})` }]} />
            {tab === 'announcements' && (d.announcements.length === 0 ? <EmptyState title="No announcements" text="New announcements will appear here." icon={<BellRing size={26} />} /> : (
              <Card><ul className="list">{d.announcements.map(a => (
                <li key={a.id} className={a.read ? '' : 'unread'}>
                  <span className="grow"><b>{a.title}{!a.read && <i className="dot" aria-label="Unread" />}</b><small style={{ marginTop: 2, color: 'var(--ink-2)' }}>{a.body}</small><small>{fmtDate(a.created_at)}</small></span>
                  {!a.read && <Button size="sm" loading={read.isPending && read.variables === a.id} onClick={() => read.mutate(a.id)}>Mark read</Button>}
                </li>))}</ul></Card>))}
            {tab === 'deadlines' && (d.deadlines.length === 0 ? <EmptyState title="No upcoming deadlines" text="You have no pending assignments due in the next two weeks." icon={<ClipboardList size={26} />} /> : (
              <Card><ul className="list">{d.deadlines.map(a => <li key={a.id}><span className="grow"><b>{a.title}</b><small>{one(a.courses)?.code}</small></span><Badge tone="tint">Due {fmtDate(a.due_at)}</Badge></li>)}</ul></Card>))}
            {tab === 'exams' && (d.exams.length === 0 ? <EmptyState title="No exams in the next two weeks" icon={<Pencil size={26} />} /> : (
              <Card><ul className="list">{d.exams.map(e => <li key={e.id}><span className="grow"><b>{e.title}</b><small>{one(e.courses)?.code} · {hhmm(e.start_time)}{e.room ? ` · Room ${e.room}` : ''}</small></span><Badge tone="maroon">{fmtDate(e.exam_date)}</Badge></li>)}</ul></Card>))}
          </>
        );
      }}</QueryView>
    </>
  );
}
