import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Trash2, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { Button, EmptyState, PageHeader, QueryView, SearchInput, TableSkeleton, fmtDate } from '../../components/ui';
import { DataTable } from '../../components/DataTable';
import { FormModal } from '../../components/FormModal';
import { useConfirm, useToast } from '../../components/Feedback';
import { courseOpts, useCourses } from './shared';

type Material = { id: string; course_id: string; title: string; file_name: string; file_size: number; created_at: string; courses: { code: string } | { code: string }[] | null };
const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
const toBase64 = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] ?? ''); r.onerror = () => rej(new Error('Could not read the file.')); r.readAsDataURL(f); });
const size = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const MAX = 10 * 1048576;

export function Materials() {
  const courses = useCourses();
  const q = useQuery({ queryKey: ['resources-manage'], queryFn: () => api<Material[]>('/resources') });
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [course, setCourse] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient(), toast = useToast(), confirm = useConfirm();
  const refresh = () => { qc.invalidateQueries({ queryKey: ['resources-manage'] }); qc.invalidateQueries({ queryKey: ['resources'] }); };
  const del = useMutation({ mutationFn: (id: string) => api(`/materials/${id}`, { method: 'DELETE' }), onSuccess: () => { toast.success('Material deleted.'); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not delete.') });
  const rows = useMemo(() => (q.data ?? []).filter(m => (!course || m.course_id === course) && (!search || `${m.title} ${m.file_name}`.toLowerCase().includes(search.toLowerCase()))), [q.data, course, search]);
  async function download(id: string) { setBusy(id); try { const { url } = await api<{ url: string }>(`/resources/${id}/download`); window.open(url, '_blank', 'noopener'); } catch (e) { toast.error(e instanceof Error ? e.message : 'Download failed.'); } finally { setBusy(null); } }
  return (
    <>
      <PageHeader eyebrow="Content" title="Course materials" sub="Upload handouts, slides and readings. Enrolled students can download them." action={<Button variant="primary" icon={<Upload size={17} />} onClick={() => setOpen(true)}>Upload material</Button>} />
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search materials…" /><select className="input" aria-label="Filter by course" value={course} onChange={e => setCourse(e.target.value)}><option value="">All courses</option>{courseOpts(courses.data).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
      <QueryView q={q} skeleton={<TableSkeleton />}>{all => all.length === 0 ? <EmptyState title="No materials yet" text="Upload the first handout for your course." icon={<Upload size={26} />}><Button variant="primary" onClick={() => setOpen(true)}>Upload material</Button></EmptyState>
        : rows.length === 0 ? <EmptyState title="No matches" text="Try a different search or course." />
        : <DataTable caption="Course materials" rows={rows} rowKey={r => r.id} columns={[{ key: 'c', header: 'Course', render: r => <span className="chip">{one(r.courses)?.code}</span> }, { key: 't', header: 'Title', render: r => <b>{r.title}</b> }, { key: 'f', header: 'File', render: r => <>{r.file_name} <small>({size(r.file_size)})</small></> }, { key: 'd', header: 'Uploaded', render: r => fmtDate(r.created_at) }]}
            actions={r => <><Button size="sm" icon={<Download size={14} />} loading={busy === r.id} onClick={() => download(r.id)}>Download</Button>
              <Button size="sm" variant="danger" icon={<Trash2 size={14} />} aria-label="Delete material" onClick={async () => { if (await confirm({ title: 'Delete this material?', message: `“${r.title}” will be removed for all students.`, confirmLabel: 'Delete', danger: true })) del.mutate(r.id); }}>Delete</Button></>} />}
      </QueryView>
      {open && <FormModal title="Upload material" submitLabel="Upload" onClose={() => setOpen(false)}
        fields={[{ name: 'course_id', label: 'Course', type: 'select', options: courseOpts(courses.data) }, { name: 'title', label: 'Title', maxLength: 200 }, { name: 'file', label: 'File', type: 'file', hint: 'PDF, Word, PowerPoint, image or text. Maximum 10 MB.' }, { name: 'description', label: 'Description', optional: true, maxLength: 500 }]}
        onSubmit={async (v, files) => {
          const f = files.file!; if (f.size > MAX) throw new Error('File must be 10 MB or smaller.');
          await api('/materials', { method: 'POST', body: JSON.stringify({ course_id: v.course_id, title: v.title.trim(), description: v.description || undefined, file_name: f.name, mime_type: f.type || 'text/plain', content_base64: await toBase64(f) }) });
          toast.success('Material uploaded.'); refresh();
        }} />}
    </>
  );
}
