import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity, BellRing, BookOpen, Building2, CalendarClock, CalendarDays, ClipboardList, GraduationCap, Hash, Layers, Megaphone, Percent, Timer } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Badge, Card, DAYS, EmptyState, PageSkeleton, ProgressRing, QueryView, StatCard, fmtDate, hhmm } from '../../components/ui';
import { Hero } from '../../components/Hero';

type Slot = { id: string; code?: string; title?: string; start: string; end: string; room: string | null; instructor?: string | null };
type Dash = {
  totals: { courses: number; creditHours: number };
  classesToday: Slot[];
  nextClass: (Slot & { day: number; daysAhead: number }) | null;
  attendance: { percentage: number | null; attended: number; total: number };
  announcements: { id: string; title: string; body: string; created_at: string }[];
  upcomingAssignments: { id: string; title: string; due_at: string; code?: string; submitted: boolean }[];
  recentActivity: { type: string; title: string; at: string }[];
};
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
export const ATTENDANCE_THRESHOLD = 75;

export function StudentDashboard() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dash>('/dashboard') });
  const unread = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ announcements: { read: boolean }[] }>('/notifications') });
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const first = (profile?.full_name || '').split(' ')[0];
  const unreadCount = unread.data?.announcements.filter(a => !a.read).length ?? 0;
  return (
    <>
      <Hero eyebrow={today} title={`${greet()}${first ? `, ${first}` : ''}`} text="Here is your academic day at a glance, calculated from your enrolled courses and records."
        chips={[
          <><Hash size={14} /> {profile?.roll_number || 'No roll number'}</>, <><GraduationCap size={14} /> {profile?.program || 'Program not set'}</>,
          <><Building2 size={14} /> {profile?.department || 'Department not set'}</>, <><Layers size={14} /> {profile?.semester ? `Semester ${profile.semester}` : 'Semester not set'}</>]} />
      <QueryView q={q} skeleton={<PageSkeleton />}>{d => {
        const n = d.nextClass, att = d.attendance.percentage, low = att !== null && att < ATTENDANCE_THRESHOLD;
        const when = n ? (n.daysAhead === 0 ? 'Today' : n.daysAhead === 1 ? 'Tomorrow' : DAYS[n.day]) : '';
        return (
          <>
            <div className="grid g4">
              <StatCard to="/timetable" icon={<CalendarClock size={20} />} label="Classes today" value={d.classesToday.length} note={d.classesToday.length ? d.classesToday.map(c => c.code).join(' · ') : 'No classes today'} />
              <StatCard to="/attendance" icon={<Percent size={20} />} label="Attendance" value={att === null ? '—' : `${att}%`} note={att === null ? 'No records yet' : `${d.attendance.attended} of ${d.attendance.total} classes${low ? ` · below ${ATTENDANCE_THRESHOLD}%` : ''}`} />
              <StatCard to="/courses" icon={<BookOpen size={20} />} label="Total courses" value={d.totals.courses} note="Enrolled this semester" />
              <StatCard to="/courses" icon={<GraduationCap size={20} />} label="Credit hours" value={d.totals.creditHours} note="Total credit load" />
            </div>

            <div className="grid g2-1">
              <Link to="/timetable" className="card next-card">
                <span className="eyebrow"><Timer size={14} /> Next class</span>
                {n ? <><h2>{n.title}</h2><p><b>{n.code}</b> · {when}, {hhmm(n.start)} – {hhmm(n.end)}</p><p style={{ marginTop: 4 }}>{n.room ? `Room ${n.room}` : 'Room to be announced'}{n.instructor ? ` · ${n.instructor}` : ''}</p></>
                  : <><h2>No upcoming class</h2><p>Nothing is scheduled in the coming week.</p></>}
              </Link>
              <Card title="Attendance standing" icon={<Percent size={17} />} action={<Link to="/attendance" className="btn btn-sm btn-ghost">Details</Link>}>
                <div className="row" style={{ gap: 18 }}>
                  <ProgressRing value={att} low={low} label="Overall attendance" />
                  <div className="grow"><b>{att === null ? 'No attendance recorded yet' : low ? 'Needs attention' : 'On track'}</b><p className="muted" style={{ marginTop: 4, fontSize: 14 }}>{att === null ? 'Your percentage appears once classes are marked.' : `The eligibility target is ${ATTENDANCE_THRESHOLD}%.`}</p></div>
                </div>
              </Card>
            </div>

            <div className="grid g-side">
              <Card title="Today’s timetable" icon={<CalendarDays size={17} />} action={<Link to="/timetable" className="btn btn-sm btn-ghost">Full week</Link>}>
                {d.classesToday.length === 0 ? <EmptyState title="Free day" text="No classes are scheduled for today." icon={<CalendarDays size={26} />} /> : (
                  <ul className="list">{d.classesToday.map(c => <li key={c.id}><span className="time">{hhmm(c.start)}</span><span className="grow"><b>{c.title}</b><small>{c.code}{c.room ? ` · Room ${c.room}` : ''}{c.instructor ? ` · ${c.instructor}` : ''}</small></span><Badge tone="tint">{hhmm(c.end)}</Badge></li>)}</ul>
                )}
              </Card>
              <Card title="Notifications" icon={<BellRing size={17} />} action={<Link to="/notifications" className="btn btn-sm btn-ghost">Open</Link>}>
                <p style={{ fontSize: 34, fontWeight: 900, lineHeight: 1 }}>{unreadCount}</p>
                <p className="muted" style={{ marginTop: 6 }}>{unreadCount === 1 ? 'unread announcement' : 'unread announcements'}</p>
              </Card>
            </div>

            <div className="grid g3">
              <Card title="Announcements" icon={<Megaphone size={17} />} action={<Link to="/notifications" className="btn btn-sm btn-ghost">All</Link>}>
                {d.announcements.length === 0 ? <p className="muted">No announcements yet.</p> : <ul className="list">{d.announcements.map(a => <li key={a.id}><span className="grow"><b>{a.title}</b><small>{fmtDate(a.created_at)}</small></span></li>)}</ul>}
              </Card>
              <Card title="Upcoming assignments" icon={<ClipboardList size={17} />} action={<Link to="/assignments" className="btn btn-sm btn-ghost">All</Link>}>
                {d.upcomingAssignments.length === 0 ? <p className="muted">Nothing due in the next two weeks.</p> : (
                  <ul className="list">{d.upcomingAssignments.map(a => <li key={a.id}><span className="grow"><b>{a.title}</b><small>{a.code} · due {fmtDate(a.due_at)}</small></span><Badge tone={a.submitted ? 'maroon' : 'tint'}>{a.submitted ? 'Submitted' : 'Pending'}</Badge></li>)}</ul>)}
              </Card>
              <Card title="Recent activity" icon={<Activity size={17} />}>
                {d.recentActivity.length === 0 ? <p className="muted">No recent activity.</p> : <ul className="list">{d.recentActivity.map((a, i) => <li key={i}><span className="grow"><b>{a.title}</b><small>{fmtDate(a.at)}</small></span></li>)}</ul>}
              </Card>
            </div>
          </>
        );
      }}</QueryView>
    </>
  );
}
