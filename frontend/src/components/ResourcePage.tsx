import { useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Button, EmptyState, PageHeader, QueryView, SearchInput, TableSkeleton } from './ui';
import { DataTable, type Column } from './DataTable';
import { FormModal, type Field, type Values } from './FormModal';
import { useConfirm, useToast } from './Feedback';

export type Filter<T> = { key: string; label: string; options: { value: string; label: string }[]; match: (row: T, value: string) => boolean };

/** Complete list + create/edit/delete page used by every management section. All changes go through the API; nothing is stored client-side. */
export function ResourcePage<T extends { id: string }>({ eyebrow, title, sub, noun, queryKey, listPath, columns, fields, toValues, toBody, createPath, updatePath, deletePath, invalidate = [], searchText, filters = [], rowActions, headerExtra, canCreate = true, createLabel, deleteMessage, intro, validate, emptyText, beforeBody, selectRows }: {
  eyebrow: string; title: string; sub: string; noun: string; queryKey: unknown[]; listPath: string; columns: Column<T>[]; fields: Field[];
  toValues: (r: T) => Values; toBody: (v: Values, editing: boolean) => unknown; createPath?: string; updatePath?: (id: string) => string; deletePath?: (id: string) => string;
  invalidate?: string[]; searchText?: (r: T) => string; filters?: Filter<T>[]; rowActions?: (r: T) => ReactNode; headerExtra?: ReactNode; canCreate?: boolean; createLabel?: string;
  deleteMessage?: (r: T) => string; selectRows?: (data: never) => T[]; intro?: ReactNode; validate?: (v: Values) => string | null; emptyText?: string; beforeBody?: ReactNode;
}) {
  const qc = useQueryClient(), toast = useToast(), confirm = useConfirm();
  const q = useQuery({ queryKey, queryFn: async () => { const d = await api<unknown>(listPath); return (selectRows ? selectRows(d as never) : d) as T[]; } });
  const [search, setSearch] = useState('');
  const [fv, setFv] = useState<Record<string, string>>({});
  const [form, setForm] = useState<{ row: T | null } | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey }); invalidate.forEach(k => qc.invalidateQueries({ queryKey: [k] })); qc.invalidateQueries({ queryKey: ['dashboard-admin'] }); };
  const del = useMutation({ mutationFn: (id: string) => api(deletePath!(id), { method: 'DELETE' }), onSuccess: () => { toast.success(`${noun[0].toUpperCase() + noun.slice(1)} deleted.`); refresh(); }, onError: e => toast.error(e instanceof Error ? e.message : 'Could not delete.') });
  const rows = useMemo(() => (q.data ?? []).filter(r => (!search || (searchText?.(r) ?? '').toLowerCase().includes(search.toLowerCase())) && filters.every(f => !fv[f.key] || f.match(r, fv[f.key]))), [q.data, search, fv, filters, searchText]);
  const plural = `${noun}s`;

  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} sub={sub} action={<>{headerExtra}{canCreate && createPath && <Button variant="primary" icon={<Plus size={18} />} onClick={() => setForm({ row: null })}>{createLabel ?? `Add ${noun}`}</Button>}</>} />
      {beforeBody}
      <div className="toolbar">
        {searchText && <SearchInput value={search} onChange={setSearch} placeholder={`Search ${plural}…`} />}
        {filters.map(f => <select key={f.key} className="input" aria-label={f.label} value={fv[f.key] ?? ''} onChange={e => setFv(x => ({ ...x, [f.key]: e.target.value }))}><option value="">{f.label}</option>{f.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>)}
      </div>
      <QueryView q={q} skeleton={<TableSkeleton />}>{all => all.length === 0
        ? <EmptyState title={`No ${plural} yet`} text={emptyText ?? `Add the first ${noun} to get started.`}>{canCreate && createPath && <Button variant="primary" icon={<Plus size={16} />} onClick={() => setForm({ row: null })}>{createLabel ?? `Add ${noun}`}</Button>}</EmptyState>
        : rows.length === 0 ? <EmptyState title="No matches" text="Try a different search or filter." />
        : <DataTable caption={title} rows={rows} rowKey={r => r.id} columns={columns} actions={r => (
            <>
              {rowActions?.(r)}
              {updatePath && <Button size="sm" icon={<Pencil size={14} />} aria-label={`Edit ${noun}`} onClick={() => setForm({ row: r })}>Edit</Button>}
              {deletePath && <Button size="sm" variant="danger" icon={<Trash2 size={14} />} aria-label={`Delete ${noun}`} onClick={async () => { if (await confirm({ title: `Delete this ${noun}?`, message: deleteMessage?.(r) ?? 'This cannot be undone.', confirmLabel: 'Delete', danger: true })) del.mutate(r.id); }}>Delete</Button>}
            </>)} />}
      </QueryView>
      {form && (
        <FormModal key={form.row?.id ?? 'new'} title={form.row ? `Edit ${noun}` : `Add ${noun}`} submitLabel={form.row ? 'Save changes' : (createLabel ?? `Add ${noun}`)} fields={fields} intro={intro} validate={validate}
          initial={form.row ? toValues(form.row) : undefined} onClose={() => setForm(null)}
          onSubmit={async v => {
            if (form.row) await api(updatePath!(form.row.id), { method: 'PATCH', body: JSON.stringify(toBody(v, true)) });
            else await api(createPath!, { method: 'POST', body: JSON.stringify(toBody(v, false)) });
            toast.success(form.row ? `${noun[0].toUpperCase() + noun.slice(1)} updated.` : `${noun[0].toUpperCase() + noun.slice(1)} added.`); refresh();
          }} />
      )}
    </>
  );
}
