import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, KeyRound, LifeBuoy, Mail, MapPin } from 'lucide-react';
import { Brand } from '../components/ui';
import { PublicNav } from './Auth';
import { BRAND } from '../lib/brand';

function PublicLayout({ title, eyebrow, children }: { title: string; eyebrow: string; children: ReactNode }) {
  return (
    <div className="public">
      <header className="public-top"><Link to="/login" aria-label="GU Tech home"><Brand light size={52} /></Link><PublicNav /></header>
      <main className="public-main">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {children}
      </main>
      <footer className="public-foot">© {new Date().getFullYear()} {BRAND.name} · {BRAND.school}. <Link to="/login">Sign in</Link></footer>
    </div>
  );
}
const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer noopener" className="ext">{children} <ExternalLink size={14} /></a>;

export function About() {
  return (
    <PublicLayout title="About the GU Tech portal" eyebrow="About">
      <p className="lead">The GU Tech Student Portal is the private learning-management system of {BRAND.name}, {BRAND.school}, Karachi. Students, teachers and administrators sign in to see timetables, record and review attendance, publish and read results, share assignments and course materials, and follow announcements.</p>
      <div className="public-grid">
        <div className="card pad"><h3>Students</h3><p className="muted">Today's classes, attendance with the classes needed to reach 75%, published results and GPA, assignments and notifications.</p></div>
        <div className="card pad"><h3>Teachers</h3><p className="muted">Mark attendance with one tap, enter and publish marks, set assignments, upload materials and post announcements for your courses.</p></div>
        <div className="card pad"><h3>Administrators</h3><p className="muted">Manage students, teachers, courses, timetables, exams and the academic calendar, with an activity log of important changes.</p></div>
      </div>
      <p>To learn about the university, programmes and faculty, visit the official website: <Ext href={BRAND.about}>About GU Tech</Ext> · <Ext href={BRAND.campusTour}>Campus tour</Ext> · <Ext href={BRAND.website}>gutech.edu.pk</Ext></p>
    </PublicLayout>
  );
}

export function Contact() {
  return (
    <PublicLayout title="Contact" eyebrow="Contact">
      <p className="lead">For admissions, departments and general enquiries, please use the official university website. For portal account problems, contact the portal administrator at your department.</p>
      <div className="public-grid">
        <div className="card pad"><MapPin size={20} /><h3>Campus</h3><p className="muted">{BRAND.name} — {BRAND.school}, Karachi, Pakistan. See the <Ext href={BRAND.campusTour}>campus tour</Ext>.</p></div>
        <div className="card pad"><Mail size={20} /><h3>University enquiries</h3><p className="muted">Official contact details are published at <Ext href={BRAND.website}>www.gutech.edu.pk</Ext>.</p></div>
        <div className="card pad"><KeyRound size={20} /><h3>Portal access</h3><p className="muted">Locked out? Use <Link to="/forgot-password">Forgot password</Link>. Otherwise ask the administrator of your department to check your account.</p></div>
      </div>
    </PublicLayout>
  );
}

export function Help() {
  const faq: [string, string][] = [
    ['How do I sign in?', 'Students sign in with their roll number and password. Teachers and administrators sign in with their email address and password.'],
    ['I forgot my password.', 'Choose "Forgot password?" on the sign-in page, enter your roll number or email and follow the link sent to your registered email address. The message is the same whether or not the account exists.'],
    ['Why can I not see my marks?', 'Students only see results after the teacher has published them. Ask your teacher if a result is still pending.'],
    ['How is attendance calculated?', '(Present + Late) ÷ counted classes. Leave (excused) sessions are not counted. The portal shows how many more classes you need to reach 75%.'],
    ['Who can see my data?', 'Only you, your teachers for their own courses and the administrators. Sessions end when you sign out; untick "Remember me" on shared computers.'],
  ];
  return (
    <PublicLayout title="Help" eyebrow="Help & support">
      <p className="lead"><LifeBuoy size={18} style={{ verticalAlign: '-3px' }} /> Quick answers about signing in and using the portal.</p>
      <div className="faq">{faq.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p className="muted">{a}</p></details>)}</div>
    </PublicLayout>
  );
}
