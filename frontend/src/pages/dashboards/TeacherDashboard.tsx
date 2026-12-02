import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, CalendarClock, ClipboardCheck, ClipboardList, FileCheck2, Inbox, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Badge, Card, EmptyState, PageSkeleton, QueryView, StatCard, fmtDate, fmtDateTime, hhmm } from '../../components/ui';
import { Hero } from '../../components/Hero';

type Sub = { id: string; student?: string; roll?: string; assignment?: string; code?: string; submitted_at: string; graded: boolean };
type TD = {
  courses: { id: string; code: string; title: string; credit_hours: number; students: number }[]; totalStudents: number;
  todaySchedule: { id: string; code?: string; title?: string; start: string; end: string; room: string | null }[];
  attendanceTasks: { course_id: string; code?: string; title?: string; date: string; start: string; room: string | null }[];
  pendingGrading: { count: number; items: Sub[] }; recentSubmissions: Sub[];
  upcomingDeadlines: { id: string; title: string; due_at: string; code?: string }[]; unpublishedResults: number;
  announcements: { id: string; title: string; created_at: string }[];
};
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

export function TeacherDashboard() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ['dashboard-teacher'], queryFn: () => api<TD>('/dashboard/teacher') });
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return (
    <>
      <Hero eyebrow={today} title={`${greet()}, ${profile?.full_name ?? ''}`} text="Your teaching overview: what is scheduled today and what needs your attention."
        chips={[profile?.department || 'School of Technology', profile?.email ?? '']} />
      <QueryView q={q} skeleton={<PageSkeleton />}>{d => (
        <>
          <div className="grid g4">
            <StatCard to="/courses" icon={<BookOpen size={20} />} label="Assigned courses" value={d.courses.length} note={d.courses.map(c => c.code).join(' · ') || 'None assigned'} />
            <StatCard to="/courses" icon={<Users size={20} />} label="Enrolled students" value={d.totalStudents} note="Across your courses" />
            <StatCard to="/teach/attendance" icon={<ClipboardCheck size={20} />} label="Attendance to mark" value={d.attendanceTasks.length} note={d.attendanceTasks.length ? 'Sessions without attendance' : 'All caught up'} />
            <StatCard to="/teach/assignments?tab=submissions" icon={<FileCheck2 size={20} />} label="Pending grading" value={d.pendingGrading.count} note={d.unpublishedResults ? `${d.unpublishedResults} result entries unpublished` : 'Submissions awaiting a grade'} />
          </div>

          <div className="grid g-side">
            <Card title="Today’s teaching schedule" icon={<CalendarClock size={17} />} action={<Link to="/timetable" className="btn btn-sm btn-ghost">Timetable</Link>}>
              {d.todaySchedule.length === 0 ? <EmptyState title="No classes today" text="You have no scheduled sessions today." icon={<CalendarClock size={26} />} /> : (
                <ul className="list">{d.todaySchedule.map(s => <li key={s.id}><span className="time">{hhmm(s.start)}</span><span className="grow"><b>{s.title}</b><small>{s.code}{s.room ? ` · Room ${s.room}` : ''} · until {hhmm(s.end)}</small></span></li>)}</ul>
              )}
            </Card>
            <Card title="Attendance tasks" icon={<ClipboardCheck size={17} />}>
              {d.attendanceTasks.length === 0 ? <p className="muted">Every recent session has attendance saved.</p> : (
                <ul className="list">{d.attendanceTasks.slice(0, 5).map((t, i) => <li key={i}><span className="grow"><b>{t.code}</b><small>{fmtDate(t.date)} · {hhmm(t.start)}</small></span><Link className="btn btn-sm btn-primary" to={`/teach/attendance?course=${t.course_id}&date=${t.date}`}>Mark</Link></li>)}</ul>
              )}
            </Card>
          </div>

          <div className="grid g2">
            <Card title="Needs grading" icon={<FileCheck2 size={17} />} action={<Link to="/teach/assignments?tab=submissions" className="btn btn-sm btn-ghost">Review all</Link>}>
              {d.pendingGrading.items.length === 0 ? <EmptyState title="Nothing to grade" text="New submissions will appear here." icon={<Inbox size={26} />} /> : (
                <ul className="list">{d.pendingGrading.items.map(s => <li key={s.id}><span className="grow"><b>{s.student}</b><small>{s.code} · {s.assignment} · {fmtDateTime(s.submitted_at)}</small></span><Badge tone="tint">To grade</Badge></li>)}</ul>
              )}
            </Card>
            <Card title="Upcoming deadlines" icon={<ClipboardList size={17} />}>
              {d.upcomingDeadlines.length === 0 ? <p className="muted">No assignment deadlines in the next two weeks.</p> : (
                <ul className="list">{d.upcomingDeadlines.map(a => <li key={a.id}><span className="grow"><b>{a.title}</b><small>{a.code}</small></span><Badge>{fmtDate(a.due_at)}</Badge></li>)}</ul>
              )}
            </Card>
          </div>

          <div className="grid g2">
            <Card title="Your courses" icon={<BookOpen size={17} />}>
              {d.courses.length === 0 ? <p className="muted">No courses are assigned to you yet.</p> : (
                <ul className="list">{d.courses.map(c => <li key={c.id}><span className="grow"><b>{c.code} · {c.title}</b><small>{c.students} students · {c.credit_hours} credit hours</small></span><Link className="btn btn-sm" to={`/courses/${c.id}`}>Open</Link></li>)}</ul>
              )}
            </Card>
            <Card title="Recent submissions" icon={<Inbox size={17} />}>
              {d.recentSubmissions.length === 0 ? <p className="muted">No submissions yet.</p> : (
                <ul className="list">{d.recentSubmissions.map(s => <li key={s.id}><span className="grow"><b>{s.student}</b><small>{s.assignment} · {fmtDateTime(s.submitted_at)}</small></span><Badge tone={s.graded ? 'maroon' : 'default'}>{s.graded ? 'Graded' : 'New'}</Badge></li>)}</ul>
              )}
            </Card>
          </div>
        </>
      )}</QueryView>
    </>
  );
}
