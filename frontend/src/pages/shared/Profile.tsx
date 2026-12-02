import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { KeyRound, Lock, Mail, Save } from 'lucide-react';
import { api } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { useAuth, type Profile } from '../../lib/auth';
import { Badge, Button, Card, PageHeader, QueryView, SampleBadge, initials } from '../../components/ui';
import { FormModal } from '../../components/FormModal';
import { useToast } from '../../components/Feedback';

const Lockd = ({ children }: { children: string }) => <dt><Lock size={12} /> {children}</dt>;

export function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const toast = useToast();
  const q = useQuery({ queryKey: ['profile'], queryFn: () => api<{ courses: { id: string; code: string; title: string; credit_hours: number }[]; creditHours: number }>('/profile') });
  const staff = profile!.role !== 'student';
  const [name, setName] = useState(profile!.full_name);
  const [dept, setDept] = useState(profile!.department ?? '');
  const [phone, setPhone] = useState(profile!.phone ?? '');
  const [pwOpen, setPwOpen] = useState(false);
  const save = useMutation({
    mutationFn: () => api<Profile>('/users/me', { method: 'PATCH', body: JSON.stringify(staff ? { full_name: name, department: dept || null, phone: phone || null } : { phone: phone || null }) }),
    onSuccess: p => { setProfile({ ...profile!, ...p }); toast.success('Profile updated.'); },
    onError: e => toast.error(e instanceof Error ? e.message : 'Could not save your profile.'),
  });
  return (
    <>
      <PageHeader eyebrow="Account" title="My profile" sub="Identity and academic fields are managed by the administrator and cannot be edited here." />
      <div className="grid g2-1">
        <Card>
          <div className="row" style={{ gap: 18, marginBottom: 20 }}>
            <span className="avatar lg" aria-hidden>{initials(profile!.full_name)}</span>
            <div><h2 style={{ fontSize: 24 }}>{profile!.full_name}</h2><div className="row" style={{ marginTop: 6 }}><Badge tone="maroon" className="">{profile!.role}</Badge>{profile!.is_sample && <SampleBadge />}</div></div>
          </div>
          <dl className="kv">
            <div><Lockd>Email</Lockd><dd>{profile!.email}</dd></div>
            {profile!.role === 'student' && <div><Lockd>Roll number</Lockd><dd>{profile!.roll_number ?? '—'}</dd></div>}
            {profile!.role === 'student' && <div><Lockd>Program</Lockd><dd>{profile!.program ?? '—'}</dd></div>}
            {profile!.role === 'student' && <div><Lockd>Semester</Lockd><dd>{profile!.semester ?? '—'}</dd></div>}
            {!staff && <div><Lockd>Department</Lockd><dd>{profile!.department ?? '—'}</dd></div>}
            <div><Lockd>Role</Lockd><dd style={{ textTransform: 'capitalize' }}>{profile!.role}</dd></div>
          </dl>
        </Card>
        <Card title="Edit details" icon={<Mail size={17} />}>
          <form onSubmit={e => { e.preventDefault(); save.mutate(); }} aria-label="Edit profile" noValidate>
            {staff && <label className="field">Full name<input className="input" value={name} onChange={e => setName(e.target.value)} minLength={2} required /></label>}
            {staff && <label className="field">Department<input className="input" value={dept} onChange={e => setDept(e.target.value)} /></label>}
            <label className="field">Phone number<input className="input" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+92 300 0000000" /></label>
            <div className="row"><Button variant="primary" type="submit" loading={save.isPending} icon={<Save size={16} />}>Save changes</Button><Button onClick={() => setPwOpen(true)} icon={<KeyRound size={16} />}>Change password</Button></div>
          </form>
        </Card>
      </div>
      <Card title={profile!.role === 'student' ? 'Enrolled courses' : 'Courses'}>
        <QueryView q={q} empty={d => d.courses.length === 0} emptyTitle="No courses" emptyText="No courses are linked to your account yet.">{d => (
          <><ul className="list">{d.courses.map(c => <li key={c.id}><span className="grow"><b>{c.code} · {c.title}</b></span><Badge>{c.credit_hours} credit hr</Badge></li>)}</ul><p className="muted" style={{ marginTop: 10 }}>Total credit hours: <b>{d.creditHours}</b></p></>
        )}</QueryView>
      </Card>
      {pwOpen && <FormModal title="Change password" submitLabel="Update password" onClose={() => setPwOpen(false)}
        fields={[{ name: 'pw', label: 'New password', type: 'password', hint: 'At least 12 characters', min: 0, pattern: /^.{12,}$/, patternMessage: 'Use at least 12 characters.' }, { name: 'pw2', label: 'Confirm new password', type: 'password' }]}
        validate={v => v.pw !== v.pw2 ? 'The passwords do not match.' : null}
        onSubmit={async v => { const { error } = await supabase.auth.updateUser({ password: v.pw }); if (error) throw new Error(error.message); toast.success('Password updated.'); }} />}
    </>
  );
}
