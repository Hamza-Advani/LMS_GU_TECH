import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Badge, SampleBadge } from '../../components/ui';
import { ResourcePage } from '../../components/ResourcePage';
import { toNum } from '../staff/shared';

type Student = { id: string; full_name: string; email: string; roll_number: string | null; program: string | null; department: string | null; semester: number | null; is_sample?: boolean };
type Teacher = { id: string; full_name: string; email: string; department: string | null; phone: string | null; is_active: boolean; is_sample?: boolean };

export function StudentsAdmin() {
  return (
    <ResourcePage<Student> eyebrow="People" title="Students" sub="Register students, update their academic details and remove records. Passwords are set by you and changed by the student." noun="student" createLabel="Register student"
      queryKey={['admin-students']} listPath="/admin/students" createPath="/admin/students" updatePath={id => `/admin/students/${id}`} deletePath={id => `/admin/students/${id}`} invalidate={['courses', 'roster']}
      searchText={s => `${s.roll_number} ${s.full_name} ${s.email} ${s.program ?? ''}`}
      filters={[{ key: 'sem', label: 'All semesters', options: Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` })), match: (s, v) => String(s.semester) === v },
        { key: 'kind', label: 'All records', options: [{ value: 'sample', label: 'Sample accounts' }, { value: 'real', label: 'Genuine students' }], match: (s, v) => !!s.is_sample === (v === 'sample') }]}
      columns={[{ key: 'r', header: 'Roll no.', render: s => <b>{s.roll_number}</b> }, { key: 'n', header: 'Student', render: s => <>{s.full_name} {s.is_sample && <SampleBadge />}<small className="block">{s.email}</small></> },
        { key: 'p', header: 'Program', render: s => s.program ?? '—' }, { key: 's', header: 'Sem.', className: 'num', render: s => s.semester ?? '—' }]}
      fields={[{ name: 'roll_number', label: 'Roll number', only: 'create', pattern: /^[A-Za-z0-9\-/]{3,30}$/, patternMessage: '3–30 letters, digits, - or /', hint: 'Used to sign in, e.g. GU-2024-001' }, { name: 'full_name', label: 'Full name', maxLength: 120 },
        { name: 'email', label: 'Registered email', type: 'email', only: 'create', hint: 'Password-reset emails go here.' }, { name: 'password', label: 'Temporary password', type: 'password', only: 'create', hint: 'At least 12 characters', pattern: /^.{12,}$/, patternMessage: 'Use at least 12 characters.' },
        { name: 'program', label: 'Program', optional: true }, { name: 'department', label: 'Department', optional: true }, { name: 'semester', label: 'Semester', type: 'number', min: 1, max: 12, optional: true }]}
      toValues={s => ({ full_name: s.full_name, program: s.program ?? '', department: s.department ?? '', semester: s.semester?.toString() ?? '' })}
      toBody={(v, editing) => editing ? { full_name: v.full_name.trim(), program: v.program || null, department: v.department || null, semester: v.semester ? Number(v.semester) : null }
        : { roll_number: v.roll_number.trim(), full_name: v.full_name.trim(), email: v.email.trim(), password: v.password, program: v.program || undefined, department: v.department || undefined, semester: toNum(v.semester) }}
      deleteMessage={s => `${s.full_name} (${s.roll_number}) and their attendance, marks and submissions will be permanently removed.`} />
  );
}

export function TeachersAdmin() {
  return (
    <ResourcePage<Teacher> eyebrow="People" title="Teachers" sub="Create teacher accounts and assign them to courses from the Courses section." noun="teacher" createLabel="Add teacher"
      queryKey={['admin-teachers']} listPath="/admin/teachers" createPath="/admin/teachers" updatePath={id => `/admin/teachers/${id}`} deletePath={id => `/admin/teachers/${id}`} invalidate={['courses']}
      searchText={t => `${t.full_name} ${t.email} ${t.department ?? ''}`}
      columns={[{ key: 'n', header: 'Teacher', render: t => <>{t.full_name} {t.is_sample && <SampleBadge />}<small className="block">{t.email}</small></> }, { key: 'd', header: 'Department', render: t => t.department ?? '—' }, { key: 'p', header: 'Phone', render: t => t.phone ?? '—' },
        { key: 's', header: 'Status', render: t => <Badge tone={t.is_active ? 'tint' : 'dark'}>{t.is_active ? 'Active' : 'Deactivated'}</Badge> }]}
      fields={[{ name: 'full_name', label: 'Full name', maxLength: 120 }, { name: 'email', label: 'Email', type: 'email', only: 'create' }, { name: 'password', label: 'Temporary password', type: 'password', only: 'create', hint: 'At least 12 characters', pattern: /^.{12,}$/, patternMessage: 'Use at least 12 characters.' },
        { name: 'department', label: 'Department', optional: true }, { name: 'phone', label: 'Phone', optional: true, pattern: /^[0-9+()\-\s]*$/, patternMessage: 'Digits, spaces, + ( ) - only' }]}
      toValues={t => ({ full_name: t.full_name, department: t.department ?? '', phone: t.phone ?? '' })}
      toBody={(v, editing) => editing ? { full_name: v.full_name.trim(), department: v.department || null, phone: v.phone || null } : { full_name: v.full_name.trim(), email: v.email.trim(), password: v.password, department: v.department || undefined, phone: v.phone || undefined }}
      deleteMessage={t => `${t.full_name}'s account will be removed. Their courses stay but become unassigned.`} />
  );
}

export function useTeacherOptions() {
  const q = useQuery({ queryKey: ['admin-teachers'], queryFn: () => api<Teacher[]>('/admin/teachers') });
  return (q.data ?? []).map(t => ({ value: t.id, label: t.full_name }));
}
