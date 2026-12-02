import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, Pencil } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, EmptyState, PageHeader, QueryView, Segmented, fmtDate, hhmm, cx } from '../../components/ui';

type Cal = {
  today: string;
  events: { id: string; title: string; description?: string | null; event_date: string; end_date: string | null; category: string }[];
  exams: { id: string; title: string; exam_type: string; exam_date: string; start_time: string; end_time: string; room: string | null; courses: { code: string } | { code: string }[] | null }[];
};
type Entry = { key: string; date: string; end?: string | null; kind: 'exam' | 'event'; title: string; sub: string; category: string };
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);

export function CalendarPage() {
  const q = useQuery({ queryKey: ['calendar'], queryFn: () => api<Cal>('/calendar') });
  const [filter, setFilter] = useState<'all' | 'exams' | 'events'>('all');
  return (
    <>
      <PageHeader eyebrow="Campus" title="Academic calendar & exams" sub="Key academic dates and your examination schedule." />
      <QueryView q={q} empty={d => !d.events.length && !d.exams.length} emptyTitle="Nothing scheduled" emptyText="Academic dates and exams will appear here once they are published.">{d => <Body d={d} filter={filter} setFilter={setFilter} />}</QueryView>
    </>
  );
}

function Body({ d, filter, setFilter }: { d: Cal; filter: 'all' | 'exams' | 'events'; setFilter: (f: 'all' | 'exams' | 'events') => void }) {
  const entries = useMemo<Entry[]>(() => [
    ...d.exams.map(e => ({ key: `x${e.id}`, date: e.exam_date, kind: 'exam' as const, title: e.title, category: e.exam_type, sub: `${one(e.courses)?.code ?? ''} · ${hhmm(e.start_time)} – ${hhmm(e.end_time)}${e.room ? ` · Room ${e.room}` : ''}` })),
    ...d.events.map(e => ({ key: `e${e.id}`, date: e.event_date, end: e.end_date, kind: 'event' as const, title: e.title, category: e.category, sub: e.description ?? '' })),
  ].sort((a, b) => a.date.localeCompare(b.date)), [d]);
  const upcomingExams = entries.filter(e => e.kind === 'exam' && e.date >= d.today).slice(0, 4);
  const shown = entries.filter(e => filter === 'all' || (filter === 'exams') === (e.kind === 'exam'));
  const byDate = new Map<string, Entry[]>();
  for (const e of shown) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  return (
    <>
      <Card title="Upcoming examinations" icon={<Pencil size={17} />}>
        {upcomingExams.length === 0 ? <p className="muted">No upcoming exams are scheduled.</p> : (
          <div className="grid g4" style={{ gap: 12 }}>{upcomingExams.map(e => <div key={e.key} className="card panel-tint" style={{ padding: 16 }}><Badge tone="maroon">{fmtDate(e.date)}</Badge><h4 style={{ margin: '10px 0 4px', fontSize: 15 }}>{e.title}</h4><small>{e.sub}</small></div>)}</div>
        )}
      </Card>
      <Segmented label="Calendar filter" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Everything' }, { value: 'exams', label: 'Exams' }, { value: 'events', label: 'Dates & events' }]} />
      <Card>
        {byDate.size === 0 ? <EmptyState title="Nothing in this view" icon={<CalendarDays size={26} />} /> : [...byDate.entries()].map(([date, items]) => {
          const dt = new Date(`${date}T12:00:00`), past = date < d.today;
          return (
            <div key={date} className="cal-day">
              <div className={cx('cal-date', past && 'past')}><b>{dt.getDate()}</b><small>{dt.toLocaleString('en', { month: 'short' })}</small></div>
              <div className="stack" style={{ gap: 10 }}>{items.map(e => (
                <div key={e.key} style={{ opacity: past ? 0.6 : 1 }}>
                  <div className="row"><Badge tone={e.kind === 'exam' ? 'maroon' : 'tint'}>{e.category}</Badge>{date === d.today && <Badge tone="dark">Today</Badge>}{e.end && e.end !== e.date && <small>until {fmtDate(e.end)}</small>}</div>
                  <b style={{ display: 'block', marginTop: 4 }}>{e.title}</b>
                  {e.sub && <small className="row" style={{ gap: 4 }}>{e.kind === 'exam' && <MapPin size={12} />}{e.sub}</small>}
                </div>))}</div>
            </div>);
        })}
      </Card>
    </>
  );
}
