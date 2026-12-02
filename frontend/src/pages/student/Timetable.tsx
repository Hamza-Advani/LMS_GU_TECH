import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, User } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Card, DAYS, EmptyState, PageHeader, QueryView, Segmented, Tabs, hhmm } from '../../components/ui';

export type TSlot = { id: string; course_id: string; day_of_week: number; start_time: string; end_time: string; room: string | null; instructor?: string | null; courses?: { code: string; title: string } | { code: string; title: string }[] | null };
export const slotCourse = (s: TSlot) => (Array.isArray(s.courses) ? s.courses[0] : s.courses);

function SlotList({ items }: { items: TSlot[] }) {
  return (
    <ul className="list">{items.map(s => (
      <li key={s.id}><span className="time">{hhmm(s.start_time)}</span>
        <span className="grow"><b>{slotCourse(s)?.title}</b>
          <small><Badge tone="tint">{slotCourse(s)?.code}</Badge> until {hhmm(s.end_time)}</small>
          <small style={{ marginTop: 4 }}>{s.room && <><MapPin size={12} style={{ verticalAlign: '-2px' }} /> Room {s.room}</>}{s.instructor && <> &nbsp;<User size={12} style={{ verticalAlign: '-2px' }} /> {s.instructor}</>}</small></span></li>))}</ul>
  );
}

export function Timetable() {
  const q = useQuery({ queryKey: ['timetable'], queryFn: () => api<TSlot[]>('/timetable') });
  const [view, setView] = useState<'week' | 'day'>('week');
  const [day, setDay] = useState(new Date().getDay());
  const today = new Date().getDay();
  return (
    <>
      <PageHeader eyebrow="Schedule" title="Timetable" sub="Classes, timings, rooms and instructors, in Pakistan Standard Time."
        action={<Segmented label="Timetable view" value={view} onChange={setView} options={[{ value: 'week', label: 'Weekly' }, { value: 'day', label: 'Daily' }]} />} />
      <QueryView q={q} empty={d => d.length === 0} emptyTitle="No timetable published yet" emptyText="Your timetable appears here once classes are scheduled.">{d => view === 'week' ? (
        <div className="week">{DAYS.map((name, i) => {
          const items = d.filter(s => s.day_of_week === i);
          return (
            <section key={name} className={`card day${i === today ? ' today' : ''}`} aria-label={name}>
              <div className="card-head"><h3>{name}</h3>{i === today && <Badge tone="maroon">Today</Badge>}</div>
              {items.length === 0 ? <p className="muted">{i === 0 || i === 6 ? 'Weekend: no classes' : 'No classes'}</p> : <SlotList items={items} />}
            </section>);
        })}</div>
      ) : (
        <>
          <Tabs label="Choose a day" value={String(day)} onChange={v => setDay(Number(v))} options={DAYS.map((n, i) => ({ value: String(i), label: `${n.slice(0, 3)}${i === today ? ' •' : ''}` }))} />
          <Card title={DAYS[day]} icon={<CalendarDays size={17} />} action={day === today ? <Badge tone="maroon">Today</Badge> : undefined}>
            {d.filter(s => s.day_of_week === day).length === 0 ? <EmptyState title="Free day" text="No classes are scheduled for this day." icon={<CalendarDays size={26} />} /> : <SlotList items={d.filter(s => s.day_of_week === day)} />}
          </Card>
        </>)}
      </QueryView>
    </>
  );
}
