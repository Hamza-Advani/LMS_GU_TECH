import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, FlaskConical, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Badge, Button, EmptyState, PageHeader, QueryView, SampleBadge, SearchInput, Switch, TableSkeleton, initials } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { FormModal, type Field } from '../../components/FormModal';
import { Modal, useConfirm, useToast } from '../../components/Feedback';

type Account = { id: string; full_name: string; email: string; role: 'student' | 'teacher' | 'admin'; roll_number: string | null; program: string | null; department: string | null; semester: number | null; phone: string | null; is_active: boolean; is_sample: boolean; created_at: string };
type Created = { account: Account; initialPassword: string };

const CREATE_FIELDS: Field[] = [
  { name: 'role', label: 'Role', type: 'select', options: [{ value: 'student', label: 'Student' }, { value: 'teacher', label: 'Teacher' }, { value: 'admin', label: 'Administrator' }] },
  { name: 'full_name', label: 'Full name (fictional)', maxLength: 120 },
  { name: 'email', label: 'Email', type: 'email', optional: true, hint: 'Leave empty to generate one on the sample domain.' },
  { name: 'roll_number', label: 'Roll number (students)', optional: true, pattern: /^[A-Za-z0-9\-/]{3,30}$/, patternMessage: '3–30 letters, digits, - or /', hint: 'Leave empty to generate GU-SAMPLE-###.' },
  { name: 'program', label: 'Program', optional: true }, { name: 'department', label: 'Department', optional: true }, { name: 'semester', label: 'Semester', type: 'number', min: 1, max: 12, optional: true },
];
const EDIT_FIELDS: Field[] = [{ name: 'full_name', label: 'Full name', maxLength: 120 }, { name: 'program', label: 'Program', optional: true }, { name: 'department', label: 'Department', optional: true }, { name: 'semester', label: 'Semester', type: 'number', min: 1, max: 12, optional: true }, { name: 'phone', label: 'Phone', optional: true }];

export function SampleAccounts() {
  const { profile } = useAuth();
  const q = useQuery({ queryKey: ['sample-accounts'], queryFn: () => api<Account[]>('/admin/sample-accounts') });
  const [search, setSearch] = useState(''), [role, setRole] = useState(''), [status, setStatus] = useState('');
  const [form, setForm] = useState<{ row: Account | null } | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const qc = useQueryClient(), toast = useToast(), confirm = useConfirm();
  const refresh = () => ['sample-accounts', 'dashboard-admin', 'admin-students', 'admin-teachers'].forEach(k => qc.invalidateQueries({ queryKey: [k] }));
  const toggle = useMutation({ mutationFn: (v: { id: string; active: boolean }) => api(`/admin/sample-accounts/${v.id}/active`, { method: 'POST', body: JSON.stringify({ active: v.active }) }), onSuccess: (_d, v) => { toast.success(v.active ? 'Account activated.' : 'Account deactivated. It can no longer sign in.'); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not change the status.') });
  const del = useMutation({ mutationFn: (id: string) => api(`/admin/sample-accounts/${id}`, { method: 'DELETE' }), onSuccess: () => { toast.success('Sample account deleted.'); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not delete.') });
  const clear = useMutation({ mutationFn: () => api<{ removed: number; skipped: string[] }>('/admin/sample-accounts', { method: 'DELETE', body: JSON.stringify({ confirm: 'REMOVE SAMPLE ACCOUNTS' }) }), onSuccess: r => { toast.success(`Removed ${r.removed} sample accounts.${r.skipped.length ? ` Skipped: ${r.skipped.join('; ')}` : ''}`); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not remove sample accounts.') });
  const rows = useMemo(() => (q.data ?? []).filter(a => (!search || `${a.full_name} ${a.email} ${a.roll_number ?? ''}`.toLowerCase().includes(search.toLowerCase())) && (!role || a.role === role) && (!status || (status === 'active') === a.is_active)), [q.data, search, role, status]);

  return (
    <>
      <PageHeader eyebrow="People" title="Sample accounts" sub="Fictional demonstration accounts. They are real logins flagged as sample, so they can be listed and removed without touching genuine records."
        action={<><Button variant="primary" icon={<Plus size={18} />} onClick={() => setForm({ row: null })}>Add sample account</Button>
          <Button variant="danger" icon={<Trash2 size={16} />} loading={clear.isPending} disabled={!q.data?.length} onClick={async () => { if (await confirm({ title: 'Remove all sample accounts?', message: 'Every account flagged as SAMPLE, with its attendance, marks and submissions, will be permanently deleted. Genuine students, teachers and administrators are never affected, and your own account is skipped.', confirmLabel: 'Remove all sample accounts', danger: true, requireText: 'REMOVE SAMPLE ACCOUNTS' })) clear.mutate(); }}>Remove all sample accounts</Button></>} />
      <div className="note"><ShieldAlert size={15} style={{ verticalAlign: '-2px' }} /> Only accounts marked <SampleBadge /> appear here and can be deleted from this page. Genuine accounts are managed under Students and Teachers.</div>
      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search sample accounts…" />
        <select className="input" aria-label="Filter by role" value={role} onChange={e => setRole(e.target.value)}><option value="">All roles</option><option value="student">Students</option><option value="teacher">Teachers</option><option value="admin">Administrators</option></select>
        <select className="input" aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Deactivated</option></select>
      </div>
      <QueryView q={q} skeleton={<TableSkeleton />}>{all => all.length === 0
        ? <EmptyState title="No sample accounts" text="Create fictional accounts for a demonstration, or run the seeding script (see the README)." icon={<FlaskConical size={26} />}><Button variant="primary" onClick={() => setForm({ row: null })}>Add sample account</Button></EmptyState>
        : rows.length === 0 ? <EmptyState title="No matches" text="Try a different search or filter." />
        : <DataTable caption="Sample accounts" rows={rows} rowKey={r => r.id}
            columns={[{ key: 'n', header: 'Account', render: a => <span className="row" style={{ flexWrap: 'nowrap' }}><span className="avatar" style={{ width: 36, height: 36, fontSize: 13, boxShadow: 'none' }}>{initials(a.full_name)}</span><span>{a.full_name} <SampleBadge /><small className="block">{a.role === 'student' ? a.roll_number : a.email}</small></span></span> },
              { key: 'r', header: 'Role', render: a => <Badge tone={a.role === 'admin' ? 'dark' : a.role === 'teacher' ? 'maroon' : 'tint'}>{a.role}</Badge> },
              { key: 'e', header: 'Email', render: a => a.email },
              { key: 's', header: 'Active', render: a => <Switch label={`${a.is_active ? 'Deactivate' : 'Activate'} ${a.full_name}`} checked={a.is_active} disabled={a.id === profile!.id || toggle.isPending} onChange={v => toggle.mutate({ id: a.id, active: v })} /> }]}
            actions={a => <>
              <Button size="sm" icon={<Pencil size={14} />} aria-label={`Edit ${a.full_name}`} onClick={() => setForm({ row: a })}>Edit</Button>
              <Button size="sm" variant="danger" icon={<Trash2 size={14} />} aria-label={`Delete ${a.full_name}`} disabled={a.id === profile!.id} onClick={async () => { if (await confirm({ title: `Delete ${a.full_name}?`, message: 'This sample account and its attendance, marks and submissions will be permanently removed.', confirmLabel: 'Delete account', danger: true })) del.mutate(a.id); }}>Delete</Button></>} />}
      </QueryView>
      {form && (
        <FormModal title={form.row ? 'Edit sample account' : 'Add sample account'} submitLabel={form.row ? 'Save changes' : 'Create account'} fields={form.row ? EDIT_FIELDS : CREATE_FIELDS}
          intro={form.row ? undefined : 'A strong random password is generated for the account and shown once after creation.'}
          initial={form.row ? { full_name: form.row.full_name, program: form.row.program ?? '', department: form.row.department ?? '', semester: form.row.semester?.toString() ?? '', phone: form.row.phone ?? '' } : undefined}
          onClose={() => setForm(null)}
          onSubmit={async v => {
            if (form.row) { await api(`/admin/sample-accounts/${form.row.id}`, { method: 'PATCH', body: JSON.stringify({ full_name: v.full_name.trim(), program: v.program || null, department: v.department || null, semester: v.semester ? Number(v.semester) : null, phone: v.phone || null }) }); toast.success('Sample account updated.'); }
            else { const r = await api<Created>('/admin/sample-accounts', { method: 'POST', body: JSON.stringify({ role: v.role, full_name: v.full_name.trim(), email: v.email || undefined, roll_number: v.role === 'student' ? v.roll_number || undefined : undefined, program: v.program || undefined, department: v.department || undefined, semester: v.semester ? Number(v.semester) : undefined }) }); setCreated(r); }
            refresh();
          }} />
      )}
      {created && <CredentialsDialog c={created} onClose={() => setCreated(null)} />}
    </>
  );
}

function CredentialsDialog({ c, onClose }: { c: Created; onClose: () => void }) {
  const toast = useToast();
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast.success('Copied.'); } catch { toast.error('Copy failed. Select the text and copy it manually.'); } };
  const login = c.account.role === 'student' ? c.account.roll_number ?? c.account.email : c.account.email;
  return (
    <Modal title="Sample account created" onClose={onClose} footer={<Button variant="primary" onClick={onClose}>I have saved these details</Button>} labelledBy="cred-title">
      <p className="muted" style={{ marginBottom: 12 }}>This password is shown <b>only once</b>. Store it securely; it cannot be retrieved later (you can reset it from the sign-in page).</p>
      <div className="stack" style={{ gap: 10, paddingBottom: 8 }}>
        <div><small>Sign in with</small><div className="copybox"><span className="grow" data-testid="cred-login">{login}</span><Button size="sm" icon={<Copy size={14} />} onClick={() => copy(login)}>Copy</Button></div></div>
        <div><small>Initial password</small><div className="copybox"><span className="grow" data-testid="cred-password">{c.initialPassword}</span><Button size="sm" icon={<Copy size={14} />} onClick={() => copy(c.initialPassword)}>Copy</Button></div></div>
      </div>
    </Modal>
  );
}
