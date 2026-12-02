import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, CalendarClock, Eye, EyeOff, GraduationCap, LockKeyhole, ShieldCheck, User, UserCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Brand } from '../components/ui';
import { Button } from '../components/ui';
import { ArchPattern } from '../components/Patterns';

function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-art" aria-label="GU Tech Student Portal">
        <ArchPattern id="auth" />
        <Brand light size={52} />
        <div className="headline">
          <span className="eyebrow" style={{ color: 'var(--m-200)' }}><GraduationCap size={15} /> Student Portal</span>
          <h2>Everything you need for your studies, <em>in one place.</em></h2>
          <p className="lead">Check your timetable, follow your attendance, see published results and stay on top of every deadline at Ghazali University School of Technology.</p>
          <ul className="auth-points" aria-label="What you can do">
            <li><span className="ico"><CalendarClock size={18} /></span>Daily timetable and next-class reminders</li>
            <li><span className="ico"><UserCheck size={18} /></span>Course-wise attendance you can trust</li>
            <li><span className="ico"><BookOpenCheck size={18} /></span>Assignments, materials and published results</li>
          </ul>
        </div>
        <small style={{ color: 'rgb(255 255 255 / 60%)', marginTop: 24, display: 'block' }}>© {new Date().getFullYear()} Ghazali University · School of Technology</small>
      </section>
      <section className="auth-main"><div className="auth-card">{children}<p className="auth-foot"><ShieldCheck size={15} /> Secure access for GU Tech students and staff</p></div></section>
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
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!id.trim() || !pw) { setErr('Enter your roll number (or staff email) and your password.'); return; }
    setBusy(true); setErr('');
    try { await signIn(id.trim(), pw); nav(from, { replace: true }); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  }
  return (
    <AuthLayout>
      <span className="eyebrow">Student & staff portal</span>
      <h1>Welcome Back</h1>
      <p className="sub">Sign in with your roll number to continue to your courses, timetable and results. Teachers and administrators sign in with their email address.</p>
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
        <div style={{ textAlign: 'right', margin: '-4px 0 18px', fontSize: 14, fontWeight: 700 }}><Link to="/forgot-password">Forgot password?</Link></div>
        {err && <div className="alert" role="alert">{err}</div>}
        <Button variant="primary" type="submit" block loading={busy} icon={busy ? undefined : undefined}>{busy ? 'Signing in…' : <>Sign In <ArrowRight size={18} /></>}</Button>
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
