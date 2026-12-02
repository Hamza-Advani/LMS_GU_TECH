import { useAuth } from '../../lib/auth';
import { Badge, fmtDateTime } from '../../components/ui';
import { ResourcePage } from '../../components/ResourcePage';
import { courseOpts, useCourses } from './shared';

type Ann = { id: string; title: string; body: string; course_id: string | null; is_global: boolean; publish_at: string; created_at: string };
const localInput = (iso: string) => new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export function Announcements() {
  const { profile } = useAuth();
  const courses = useCourses();
  const admin = profile!.role === 'admin';
  const opts = [...(admin ? [{ value: '__campus__', label: 'Whole campus (all students)' }] : []), ...courseOpts(courses.data)];
  const label = (id: string | null) => (id ? courses.data?.find(c => c.id === id)?.code ?? 'Course' : 'Campus');
  return (
    <ResourcePage<Ann> eyebrow="Communication" title="Announcements" sub="Publish now or schedule for later. Students see an announcement only once its publish time arrives." noun="announcement" createLabel="New announcement"
      queryKey={['announcements-manage']} listPath="/announcements" createPath="/announcements" updatePath={id => `/announcements/${id}`} deletePath={id => `/announcements/${id}`} invalidate={['notifications', 'dashboard', 'dashboard-teacher']}
      searchText={a => `${a.title} ${a.body}`}
      filters={[{ key: 'status', label: 'All statuses', options: [{ value: 'live', label: 'Published' }, { value: 'scheduled', label: 'Scheduled' }], match: (a, v) => (a.publish_at > new Date().toISOString()) === (v === 'scheduled') }]}
      columns={[{ key: 't', header: 'Title', render: a => <><b>{a.title}</b><small className="block">{a.body.length > 90 ? `${a.body.slice(0, 90)}…` : a.body}</small></> }, { key: 'a', header: 'Audience', render: a => <Badge tone="tint">{label(a.course_id)}</Badge> },
        { key: 's', header: 'Status', render: a => a.publish_at > new Date().toISOString() ? <Badge tone="dark">Scheduled</Badge> : <Badge tone="maroon">Published</Badge> }, { key: 'p', header: 'Publish time', render: a => fmtDateTime(a.publish_at) }]}
      fields={[{ name: 'title', label: 'Title', maxLength: 200 }, { name: 'body', label: 'Message', type: 'textarea', maxLength: 5000 }, { name: 'audience', label: 'Audience', type: 'select', options: opts, placeholder: 'Choose who sees this…' },
        { name: 'publish_at', label: 'Schedule for later', type: 'datetime-local', optional: true, hint: 'Leave empty to publish immediately.' }]}
      toValues={a => ({ title: a.title, body: a.body, audience: a.is_global ? '__campus__' : a.course_id ?? '', publish_at: a.publish_at > new Date().toISOString() ? localInput(a.publish_at) : '' })}
      toBody={(v, editing) => ({ title: v.title.trim(), body: v.body.trim(), is_global: v.audience === '__campus__', course_id: v.audience === '__campus__' ? null : v.audience, ...(v.publish_at ? { publish_at: new Date(v.publish_at).toISOString() } : editing ? { publish_at: new Date().toISOString() } : {}) })}
      deleteMessage={a => `“${a.title}” will be removed for everyone.`} />
  );
}
