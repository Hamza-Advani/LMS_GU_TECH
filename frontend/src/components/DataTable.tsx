import type { ReactNode } from 'react';

export type Column<T> = { key: string; header: string; render: (row: T) => ReactNode; className?: string };

/** Table on tablet/desktop; on phones every row becomes a labelled card (CSS `.stackable`). */
export function DataTable<T>({ rows, columns, rowKey, actions, caption }: { rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; actions?: (r: T) => ReactNode; caption: string }) {
  return (
    <div className="table-wrap stackable">
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{columns.map(c => <th key={c.key} scope="col">{c.header}</th>)}{actions && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={rowKey(r)}>
              {columns.map(c => <td key={c.key} data-label={c.header} className={c.className}>{c.render(r)}</td>)}
              {actions && <td className="actions-cell"><div className="actions">{actions(r)}</div></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
