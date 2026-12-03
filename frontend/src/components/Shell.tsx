import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, BookOpen, CalendarClock, CalendarDays, ChevronRight, ClipboardCheck, ClipboardList, FileUp, FlaskConical, GraduationCap, LayoutDashboard, Library, LogOut, Megaphone, Menu, Percent, ScrollText, UserCircle, UserCog, Users, UsersRound, X } from 'lucide-react';
import { useAuth, type Role } from '../lib/auth';
import { api, setViewAs } from '../lib/api';
import { useMeta } from '../lib/meta';
import { Brand, initials } from './ui';

type Item = { to: string; label: string; icon: ReactNode; end?: boolean; badge?: boolean };
type Group = { label: string; items: Item[] };
const I = 18;

export const NAV: Record<Role, Group[]> = {
  student: [
    { label: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard size={I} />, end: true }] },
    { label: 'Academics', items: [
      { to: '/courses', label: 'Courses', icon: <BookOpen size={I} /> }, { to: '/timetable', label: 'Timetable', icon: <CalendarClock size={I} /> },
      { to: '/attendance', label: 'Attendance', icon: <Percent size={I} /> }, { to: '/results', label: 'Results', icon: <GraduationCap size={I} /> },
      { to: '/assignments', label: 'Assignments', icon: <ClipboardList size={I} /> }] },
    { label: 'Campus', items: [{ to: '/calendar', label: 'Calendar & exams', icon: <CalendarDays size={I} /> }, { to: '/notifications', label: 'Notifications', icon: <BellRing size={I} />, badge: true }] },
    { label: 'Account', items: [{ to: '/profile', label: 'Profile', icon: <UserCircle size={I} /> }] },
  ],
  teacher: [
    { label: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard size={I} />, end: true }] },
    { label: 'Teaching', items: [
      { to: '/courses', label: 'My courses', icon: <BookOpen size={I} /> }, { to: '/timetable', label: 'Timetable', icon: <CalendarClock size={I} /> },
      { to: '/teach/attendance', label: 'Attendance', icon: <ClipboardCheck size={I} /> }, { to: '/teach/marks', label: 'Marks & results', icon: <GraduationCap size={I} /> },
      { to: '/teach/assignments', label: 'Assignments', icon: <ClipboardList size={I} /> }, { to: '/teach/materials', label: 'Materials', icon: <FileUp size={I} /> },
      { to: '/teach/announcements', label: 'Announcements', icon: <Megaphone size={I} /> }] },
    { label: 'Campus', items: [{ to: '/calendar', label: 'Calendar & exams', icon: <CalendarDays size={I} /> }, { to: '/notifications', label: 'Notifications', icon: <BellRing size={I} />, badge: true }] },
    { label: 'Account', items: [{ to: '/profile', label: 'Profile', icon: <UserCircle size={I} /> }] },
  ],
  admin: [
    { label: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard size={I} />, end: true }] },
    { label: 'People', items: [
      { to: '/admin/students', label: 'Students', icon: <Users size={I} /> }, { to: '/admin/teachers', label: 'Teachers', icon: <UserCog size={I} /> },
      { to: '/admin/sample-accounts', label: 'Sample accounts', icon: <FlaskConical size={I} /> }] },
    { label: 'Academics', items: [
      { to: '/admin/courses', label: 'Courses', icon: <Library size={I} /> }, { to: '/admin/enrollments', label: 'Enrollments', icon: <UsersRound size={I} /> },
      { to: '/admin/timetable', label: 'Timetable', icon: <CalendarClock size={I} /> }, { to: '/admin/attendance', label: 'Attendance', icon: <ClipboardCheck size={I} /> },
      { to: '/admin/marks', label: 'Marks & results', icon: <GraduationCap size={I} /> }, { to: '/admin/assignments', label: 'Assignments', icon: <ClipboardList size={I} /> },
      { to: '/admin/materials', label: 'Materials', icon: <FileUp size={I} /> }] },
    { label: 'Campus', items: [
      { to: '/admin/announcements', label: 'Announcements', icon: <Megaphone size={I} /> }, { to: '/admin/calendar', label: 'Calendar & exams', icon: <CalendarDays size={I} /> },
      { to: '/admin/activity', label: 'Activity log', icon: <ScrollText size={I} /> }] },
    { label: 'Account', items: [{ to: '/profile', label: 'Profile', icon: <UserCircle size={I} /> }] },
  ],
};

/* ---- breadcrumbs: derived from the nav tree; detail pages can append their own label ---- */
const CrumbCtx = createContext<(label: string | null) => void>(() => undefined);
export function useCrumbLabel(label: string | null | undefined) {
  const set = useContext(CrumbCtx);
  useEffect(() => { set(label ?? null); return () => set(null); }, [label, set]);
}
const SECTION: Record<string, string> = { '/admin': 'Administration', '/teach': 'Teaching' };

function Crumbs({ role, detail }: { role: Role; detail: string | null }) {
  const { pathname } = useLocation();
  const flat = NAV[role].flatMap(g => g.items.map(i => ({ ...i, group: g.label })));
  const hit = flat.filter(i => !i.end && (pathname === i.to || pathname.startsWith(`${i.to}/`))).sort((a, b) => b.to.length - a.to.length)[0] ?? flat[0];
  const trail: { label: string; to?: string }[] = [{ label: 'Home', to: '/' }];
  const section = Object.keys(SECTION).find(k => pathname.startsWith(k + '/'));
  if (section) trail.push({ label: SECTION[section] });
  if (hit && hit.to !== '/') trail.push({ label: hit.label, to: detail ? hit.to : undefined });
  else if (pathname !== '/') trail.push({ label: pathname.split('/').filter(Boolean)[0]?.replace(/^\w/, c => c.toUpperCase()) ?? '' });
  if (detail) trail.push({ label: detail });
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>{trail.map((c, i) => <li key={`${c.label}${i}`}>{i > 0 && <ChevronRight size={14} aria-hidden />}{c.to ? <Link to={c.to}>{c.label}</Link> : <span aria-current={i === trail.length - 1 ? 'page' : undefined}>{c.label}</span>}</li>)}</ol>
    </nav>
  );
}

export function Shell() {
  const { profile, signOut } = useAuth();
  const role = profile!.role;
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const { pathname } = useLocation();
  const meta = useMeta().data;
  const notes = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ announcements: { read: boolean }[] }>('/notifications'), retry: 0, enabled: role !== 'admin' });
  const unread = notes.data?.announcements.filter(a => !a.read).length ?? 0;
  const groups = useMemo(() => NAV[role], [role]);
  return (
    <CrumbCtx.Provider value={setDetail}>
      <div className="shell">
        <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Primary">
          <div className="side-top">
            <Link to="/" aria-label="GU Tech home" onClick={() => setOpen(false)}><Brand light size={42} compact /></Link>
            <button className="icon-btn side-close" style={{ color: '#fff' }} onClick={() => setOpen(false)} aria-label="Close menu"><X size={20} /></button>
          </div>
          <nav className="side-nav" aria-label="Main">
            {groups.map(g => (
              <div key={g.label} style={{ display: 'contents' }}>
                <div className="nav-group">{g.label}</div>
                {g.items.map(n => (
                  <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className={({ isActive }) => `nav${isActive ? ' active' : ''}`}>
                    {n.icon}<span>{n.label}</span>{n.badge && unread > 0 && <i className="count" aria-label={`${unread} unread`}>{unread}</i>}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="side-user">
            <Link to="/profile" className="who" style={{ color: '#fff' }} onClick={() => setOpen(false)}><span className="avatar" aria-hidden>{initials(profile!.full_name)}</span><div><b>{profile!.full_name}</b><small>{profile!.role === 'student' ? profile!.roll_number ?? 'student' : profile!.role}</small></div></Link>
            <button className="btn btn-sm" onClick={signOut}><LogOut size={16} /> Log out</button>
          </div>
        </aside>
        {open && <button className="scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}
        <div className="main">
          {profile!.can_switch && <RoleSwitcher />}
          {meta?.devFixtures && <div role="note" style={{ background: 'var(--ink)', color: '#fff', textAlign: 'center', fontSize: 12.5, fontWeight: 700, padding: '6px 10px' }}>LOCAL DEV FIXTURES: this API is not connected to Supabase</div>}
          <header className="topbar">
            <button className="icon-btn menu-only" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
            <Crumbs role={role} detail={detail} />
            {role !== 'admin' && <Link to="/notifications" className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}><BellRing size={20} />{unread > 0 && <i className="top-badge">{unread}</i>}</Link>}
            <Link to="/profile" className="icon-btn" aria-label="Your profile"><span className="avatar" style={{ width: 34, height: 34, fontSize: 13, boxShadow: 'none' }} aria-hidden>{initials(profile!.full_name)}</span></Link>
          </header>
          <main className="content" id="main" key={pathname}><Outlet /></main>
        </div>
      </div>
    </CrumbCtx.Provider>
  );
}

/** Temporary testing aid: lets the allow-listed administrator preview the Teacher and Student panels. The server enforces it. */
function RoleSwitcher() {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const active = profile!.role;
  const pick = (r: Role) => {
    setViewAs(r === 'admin' ? null : r);
    qc.clear();
    nav('/', { replace: true });
    location.reload();
  };
  return (
    <div role="region" aria-label="Role preview" className="role-switch">
      <span>Testing mode · signed in as <b>{profile!.real_role}</b> · active panel: <b data-testid="active-role">{active}</b></span>
      <div className="seg" role="group" aria-label="Switch panel">
        {(['admin', 'teacher', 'student'] as Role[]).map(r => <button key={r} type="button" aria-pressed={active === r} onClick={() => active !== r && pick(r)}>{r[0].toUpperCase() + r.slice(1)}</button>)}
      </div>
    </div>
  );
}
