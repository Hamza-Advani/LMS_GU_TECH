import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, FlaskConical, GraduationCap, ListChecks, Megaphone, Percent, ScrollText, UserCog, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Badge, Card, PageSkeleton, QueryView, StatCard, fmtDate, fmtDateTime } from '../../components/ui';
import { Hero } from '../../components/Hero';
import { HBars, TrendChart } from '../../components/Charts';

type AD = {
  totals: { students: number; teachers: number; courses: number; activeSemesters: number; sampleAccounts: number };
  attendance: { percentage: number | null; counted: number; days: { date: string; percentage: number | null; counted: number }[] };
  enrolmentByCourse: { code: string; title: string; students: number }[]; studentsBySemester: { label: string; count: number }[];
  pendingTasks: { key: string; label: string; count: number; to: string }[];
  recentAnnouncements: { id: string; title: string; created_at: string; publish_at: string }[];
  recentActivity: { id: string; actor_name: string | null; action: string; entity: string; created_at: string }[];
};
export const TASK_ROUTE: Record<string, string> = { 'unpublished-results': '/admin/marks', 'no-teacher': '/admin/courses', 'no-timetable': '/admin/timetable', unenrolled: '/admin/enrollments', 'scheduled-announcements': '/admin/announcements' };

export function AdminDashboard() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ['dashboard-admin'], queryFn: () => api<AD>('/dashboard/admin') });
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return (
    <>
      <Hero eyebrow={today} title={`Welcome, ${profile?.full_name ?? ''}`} text="Institution-wide snapshot built from live academic records." chips={['Administrator', profile?.email ?? '']} />
      <QueryView q={q} skeleton={<PageSkeleton />}>{d => (
        <>
          <div className="grid g4">
            <StatCard to="/admin/students" icon={<Users size={20} />} label="Total students" value={d.totals.students} note="Registered learners" />
            <StatCard to="/admin/teachers" icon={<UserCog size={20} />} label="Total teachers" value={d.totals.teachers} note="Teaching staff" />
            <StatCard to="/admin/courses" icon={<BookOpen size={20} />} label="Total courses" value={d.totals.courses} note="In the catalogue" />
            <StatCard to="/admin/courses" icon={<GraduationCap size={20} />} label="Active semesters" value={d.totals.activeSemesters} note="With running courses" />
          </div>

          <div className="grid g-side">
            <Card title="Attendance overview" icon={<Percent size={17} />} action={<Badge tone="tint">Last 14 days · {d.attendance.percentage === null ? 'no data' : `${d.attendance.percentage}%`}</Badge>}>
              {d.attendance.counted === 0 ? <p className="muted">No attendance has been recorded in the last 14 days.</p>
                : <TrendChart label="Daily attendance percentage, last 14 days" points={d.attendance.days.map(x => ({ label: fmtDate(x.date).replace(/, \d{4}/, ''), value: x.percentage }))} />}
            </Card>
            <Card title="Pending tasks" icon={<ListChecks size={17} />}>
              <div className="stack" style={{ gap: 10 }}>
                {d.pendingTasks.map(t => <Link key={t.key} to={TASK_ROUTE[t.key] ?? t.to} className={`task${t.count === 0 ? ' zero' : ''}`}><span className="n">{t.count}</span><span className="grow"><b style={{ fontWeight: 700 }}>{t.label}</b></span></Link>)}
              </div>
            </Card>
          </div>

          <div className="grid g2">
            <Card title="Enrolment by course" icon={<BookOpen size={17} />}>
              {d.enrolmentByCourse.length === 0 ? <p className="muted">No courses yet.</p> : <HBars label="Enrolled students per course" items={d.enrolmentByCourse.map(c => ({ label: c.code, value: c.students }))} />}
            </Card>
            <Card title="Students by semester" icon={<Users size={17} />}>
              {d.studentsBySemester.length === 0 ? <p className="muted">No students yet.</p> : <HBars label="Students per semester" items={d.studentsBySemester.map(s => ({ label: s.label, value: s.count }))} />}
            </Card>
          </div>

          <div className="grid g2">
            <Card title="Recent academic activity" icon={<ScrollText size={17} />} action={<Link to="/admin/activity" className="btn btn-sm btn-ghost">Full log</Link>}>
              {d.recentActivity.length === 0 ? <p className="muted">Administrative changes will be listed here.</p> : (
                <ul className="list">{d.recentActivity.map(a => <li key={a.id}><span className="grow"><b style={{ textTransform: 'capitalize' }}>{a.action} {a.entity}</b><small>{a.actor_name ?? 'System'} · {fmtDateTime(a.created_at)}</small></span></li>)}</ul>
              )}
            </Card>
            <Card title="Recent announcements" icon={<Megaphone size={17} />} action={<Link to="/admin/announcements" className="btn btn-sm btn-ghost">Manage</Link>}>
              {d.recentAnnouncements.length === 0 ? <p className="muted">No announcements yet.</p> : (
                <ul className="list">{d.recentAnnouncements.map(a => <li key={a.id}><span className="grow"><b>{a.title}</b><small>{fmtDate(a.created_at)}</small></span>{a.publish_at > new Date().toISOString() && <Badge tone="dark">Scheduled</Badge>}</li>)}</ul>
              )}
            </Card>
          </div>
          {d.totals.sampleAccounts > 0 && (
            <div className="note"><FlaskConical size={16} style={{ verticalAlign: '-3px' }} /> {d.totals.sampleAccounts} sample accounts exist. <Link to="/admin/sample-accounts"><b>Manage sample accounts</b></Link></div>
          )}
        </>
      )}</QueryView>
    </>
  );
}
