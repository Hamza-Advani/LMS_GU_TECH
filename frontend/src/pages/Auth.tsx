import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BellRing, BookOpenCheck, CalendarClock, Eye, EyeOff, LineChart, LockKeyhole, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Brand, Button } from '../components/ui';
import { ArchPattern } from '../components/Patterns';
import campus from '../assets/brand/campus.jpg';

export const PUBLIC_NAV = [{ to: '/login', label: 'Home' }, { to: '/about', label: 'About' }, { to: '/contact', label: 'Contact' }, { to: '/help', label: 'Help' }];
export function PublicNav() {
  return <nav className="auth-nav" aria-label="Site">{PUBLIC_NAV.map(n => <NavLink key={n.to} to={n.to} end>{n.label}</NavLink>)}</nav>;
}

const FEATURES = [
  { icon: <CalendarClock size={20} />, title: 'Daily Timetable & Reminders', text: 'Know your next class at a glance.' },
  { icon: <LineChart size={20} />, title: 'Track Your Progress', text: 'Attendance and published results.' },
  { icon: <BookOpenCheck size={20} />, title: 'Assignments & Materials', text: 'Deadlines and course resources.' },
  { icon: <BellRing size={20} />, title: 'Instant Notifications', text: 'Announcements the moment they post.' },
];

/** Left (maroon, ~55%) brand panel shared by the login, recovery and public pages. */
export function ArtPanel() {
  return (
    <section className="auth-art" aria-label="GU Tech Student Portal">
      <ArchPattern id="auth" />
      <div className="auth-art-body">
        <Link to="/login" aria-label="GU Tech home" className="auth-logo"><Brand light size={66} /></Link>
        <div className="auth-org"><b>Ghazali University — School of Technology</b><span className="chip-portal">Student Portal</span></div>
        <div className="headline">
          <h2>Everything you need for your studies, <em>in one place.</em></h2>
          <p className="lead">Check your timetable, follow your attendance, access learning materials, track your academic progress and stay connected with your university.</p>
          <ul className="auth-points" aria-label="What you can do">
            {FEATURES.map(f => <li key={f.title}><span className="ico">{f.icon}</span><span><b>{f.title}</b><small>{f.text}</small></span></li>)}
          </ul>
        </div>
      </div>
      <div className="auth-photo" role="img" aria-label="Ghazali University School of Technology campus building" style={{ backgroundImage: `url(${campus})` }} />
    </section>
  );
}

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth">
      <ArtPanel />
      <section className="auth-main">
        <header className="auth-top"><Link to="/login" className="auth-mini" aria-label="GU Tech home"><Brand size={34} /></Link><PublicNav /></header>
        <div className="auth-card">{children}<p className="auth-foot"><ShieldCheck size={15} /> Secure access for GU TECH students and staff.</p></div>
      </section>
    </main>
  );
}

export function Login() {
  const { session, signIn } = useAuth();
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from || '/';
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!id.trim() || !pw) { setErr('Enter your roll number (or staff email) and your password.'); return; }
    setBusy(true); setErr('');
    try { await signIn(id.trim(), pw, remember); nav(from, { replace: true }); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  }
  return (
    <AuthLayout>
      <span className="eyebrow">Student & Staff Portal</span>
      <h1>Welcome Back</h1>
      <p className="sub">Sign in with your roll number or email to continue to your courses, timetable and results.</p>
      <form onSubmit={submit} noValidate aria-label="Sign in">
        <label className="field">Roll number or staff email
          <div className="input-wrap" aria-invalid={!!err}><User size={18} /><input value={id} onChange={e => setId(e.target.value)} autoComplete="username" autoCapitalize="characters" placeholder="e.g. GU-2024-001" aria-label="Roll number or staff email" /></div>
        </label>
        <label className="field">Password
          <div className="input-wrap" aria-invalid={!!err}><LockKeyhole size={18} />
            <input type={show ? 'text' : 'password'} value={pw} onChange={e => setPw(e.target.value)} autoComplete="current-password" placeholder="Enter your password" aria-label="Password" />
            <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </label>
        <div className="auth-row"><label className="check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} /> Remember me</label><Link to="/forgot-password">Forgot password?</Link></div>
        {err && <div className="alert" role="alert">{err}</div>}
        <Button variant="primary" type="submit" block loading={busy} icon={busy ? undefined : undefined}>{busy ? 'Signing in…' : <>SIGN IN <ArrowRight size={18} /></>}</Button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPassword() {
  const [id, setId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!id.trim()) { setErr('Enter your roll number or staff email.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await api<{ message: string }>('/auth/forgot', { method: 'POST', body: JSON.stringify({ identifier: id.trim(), redirectTo: `${location.origin}/reset-password` }) }, { auth: false });
      setMsg(r.message);
    } catch (x) { setErr(x instanceof Error ? x.message : 'Request failed.'); }
    finally { setBusy(false); }
  }
  return (
    <AuthLayout>
      <span className="eyebrow">Account recovery</span>
      <h1>Reset your password</h1>
      <p className="sub">Enter your roll number or staff email. If the account exists, we send a reset link to its registered email address.</p>
      {msg ? <div className="success" role="status">{msg}</div> : (
        <form onSubmit={submit} noValidate aria-label="Request password reset">
          <label className="field">Roll number or staff email<div className="input-wrap"><User size={18} /><input value={id} onChange={e => setId(e.target.value)} autoComplete="username" aria-label="Roll number or staff email" /></div></label>
          {err && <div className="alert" role="alert">{err}</div>}
          <Button variant="primary" type="submit" block loading={busy}>Send reset link</Button>
        </form>
      )}
      <p style={{ textAlign: 'center', marginTop: 18, fontWeight: 700 }}><Link to="/login">← Back to sign in</Link></p>
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY' || s) setReady(true); });
    return () => subscription.unsubscribe();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw.length < 12) { setErr('Use at least 12 characters.'); return; }
    if (pw !== pw2) { setErr('The passwords do not match.'); return; }
    setBusy(true); setErr('');
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr(error.message); else setDone(true);
  }
  return (
    <AuthLayout>
      <span className="eyebrow">Account recovery</span>
      <h1>Choose a new password</h1>
      <p className="sub">Use at least 12 characters. You will stay signed in after saving.</p>
      {done ? <div className="success" role="status">Password updated. <Link to="/">Continue to your portal</Link></div>
        : !ready ? <div className="alert" role="alert">This reset link is invalid or has expired. <Link to="/forgot-password">Request a new one</Link>.</div>
        : <form onSubmit={submit} noValidate aria-label="Set a new password">
            <label className="field">New password<div className="input-wrap"><LockKeyhole size={18} /><input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" aria-label="New password" /></div></label>
            <label className="field">Confirm password<div className="input-wrap"><LockKeyhole size={18} /><input type="password" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" aria-label="Confirm password" /></div></label>
            {err && <div className="alert" role="alert">{err}</div>}
            <Button variant="primary" type="submit" block loading={busy}>Update password</Button>
          </form>}
    </AuthLayout>
  );
}
