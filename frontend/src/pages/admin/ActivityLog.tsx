import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, EmptyState, PageHeader, QueryView, SearchInput, TableSkeleton, fmtDateTime } from '../../components/ui';
import { DataTable } from '../../components/DataTable';

type Entry = { id: string; actor_name: string | null; action: string; entity: string; entity_id: string | null; details: Record<string, unknown>; created_at: string };

export function ActivityLog() {
  const q = useQuery({ queryKey: ['activity'], queryFn: () => api<Entry[]>('/admin/activity?limit=200') });
  const [search, setSearch] = useState(''), [entity, setEntity] = useState('');
  const entities = useMemo(() => [...new Set((q.data ?? []).map(e => e.entity))].sort(), [q.data]);
  const rows = useMemo(() => (q.data ?? []).filter(e => (!entity || e.entity === entity) && (!search || `${e.actor_name} ${e.action} ${e.entity} ${JSON.stringify(e.details)}`.toLowerCase().includes(search.toLowerCase()))), [q.data, search, entity]);
  return (
    <>
      <PageHeader eyebrow="Campus" title="Activity log" sub="Important administrative changes: who did what and when. Entries cannot be edited or deleted from the portal." action={<Button icon={<RefreshCw size={16} />} loading={q.isFetching} onClick={() => q.refetch()}>Refresh</Button>} />
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search the log…" /><select className="input" aria-label="Filter by type" value={entity} onChange={e => setEntity(e.target.value)}><option value="">All record types</option>{entities.map(e => <option key={e} value={e}>{e}</option>)}</select></div>
      <QueryView q={q} skeleton={<TableSkeleton />} empty={d => d.length === 0} emptyTitle="No activity yet" emptyText="Administrative changes will be recorded here.">{() => rows.length === 0 ? <EmptyState title="No matches" /> : (
        <DataTable caption="Activity log" rows={rows} rowKey={r => r.id} columns={[
          { key: 'w', header: 'When', render: r => fmtDateTime(r.created_at) }, { key: 'a', header: 'Who', render: r => r.actor_name ?? 'System' },
          { key: 'x', header: 'Action', render: r => <><b style={{ textTransform: 'capitalize' }}>{r.action}</b> <Badge tone="tint">{r.entity}</Badge></> },
          { key: 'd', header: 'Details', render: r => <small>{Object.entries(r.details ?? {}).map(([k, v]) => `${k}: ${String(v)}`).join(' · ') || '—'}</small> }]} />
      )}</QueryView>
    </>
  );
}
