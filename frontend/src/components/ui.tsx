import { type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox, Loader2, RefreshCw, Search } from 'lucide-react';
import { GuMark } from './Logo';

export { Logo, Brand, GuMark } from './Logo';

/* ------------------------------ formatting helpers ------------------------------ */
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const hhmm = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
export const fmtDate = (v?: string | null) => v ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(v.length === 10 ? `${v}T12:00:00` : v)) : '—';
export const fmtDateTime = (v?: string | null) => v ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(v)) : '—';
export const initials = (name?: string | null) => (name || '?').replace(/^(Dr|Prof)\.?\s+/i, '').split(' ').filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase();
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ------------------------------ controls ------------------------------ */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; size?: 'md' | 'sm'; loading?: boolean; icon?: ReactNode; block?: boolean };
export function Button({ variant = 'secondary', size = 'md', loading, icon, block, children, className, disabled, type = 'button', ...rest }: BtnProps) {
  return (
    <button type={type} disabled={disabled || loading} className={cx('btn', variant === 'primary' && 'btn-primary', variant === 'danger' && 'btn-danger', variant === 'ghost' && 'btn-ghost', size === 'sm' && 'btn-sm', block && 'btn-block', className)} {...rest}>
      {loading ? <Spinner label="Working" /> : icon}{children}
    </button>
  );
}
export const Spinner = ({ label = 'Loading' }: { label?: string }) => <span className="spinner" role="status" aria-label={label} />;
export const Badge = ({ children, tone = 'default', className }: { children: ReactNode; tone?: 'default' | 'maroon' | 'tint' | 'dark' | 'sample'; className?: string }) =>
  <span className={cx('badge', tone === 'maroon' && 'badge-maroon', tone === 'tint' && 'badge-tint', tone === 'dark' && 'badge-dark', tone === 'sample' && 'badge-sample', className)}>{children}</span>;
export const SampleBadge = () => <Badge tone="sample">SAMPLE</Badge>;

export function SearchInput({ value, onChange, placeholder = 'Search…', ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  return (
    <div className="input-wrap search"><Search size={17} /><input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} {...rest} /></div>
  );
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <label className="switch" title={label}><input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span /></label>;
}
export function Segmented<T extends string>({ value, onChange, options, tone, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; tone?: boolean; label: string }) {
  return (
    <div className={cx('seg', tone && 'tone')} role="group" aria-label={label}>
      {options.map(o => <button key={o.value} type="button" data-status={o.value} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.icon}{o.label}</button>)}
    </div>
  );
}
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string }) {
  return <div className="tabs" role="tablist" aria-label={label}>{options.map(o => <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}</div>;
}

/* ------------------------------ progress ------------------------------ */
export function ProgressBar({ value, low = false, label }: { value: number | null; low?: boolean; label: string }) {
  return <div className={cx('bar', low && 'low')} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? 0}><i style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} /></div>;
}
export function ProgressRing({ value, low = false, size = 92, label }: { value: number | null; low?: boolean; size?: number; label: string }) {
  return <div className={cx('ring', low && 'low')} style={{ ['--p' as string]: value ?? 0, ['--size' as string]: `${size}px` }} role="img" aria-label={`${label}: ${value ?? 'no data'}${value == null ? '' : '%'}`}><b>{value == null ? '—' : `${Math.round(value)}%`}</b></div>;
}

/* ------------------------------ loading / states ------------------------------ */
export const Skeleton = ({ h = 16, w = '100%', r = 8 }: { h?: number; w?: number | string; r?: number }) => <span className="skeleton" style={{ height: h, width: w, borderRadius: r }} aria-hidden />;
export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return <div className="card" aria-busy="true" aria-label="Loading content"><Skeleton h={14} w="40%" />{Array.from({ length: rows }, (_, i) => <div key={i} style={{ marginTop: 14 }}><Skeleton h={12} w={`${92 - i * 12}%`} /></div>)}</div>;
}
export function PageSkeleton() {
  return <div className="stack" aria-busy="true" aria-label="Loading page"><Skeleton h={150} r={22} /><div className="grid g4"><CardSkeleton rows={2} /><CardSkeleton rows={2} /><CardSkeleton rows={2} /><CardSkeleton rows={2} /></div><div className="grid g-side"><CardSkeleton rows={5} /><CardSkeleton rows={4} /></div></div>;
}
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return <div className="card" aria-busy="true" aria-label="Loading table">{Array.from({ length: rows }, (_, i) => <div key={i} className="row" style={{ padding: '10px 0', borderTop: i ? '1px solid var(--line-2)' : 0 }}><Skeleton h={14} w="14%" /><Skeleton h={14} w="30%" /><Skeleton h={14} w="20%" /></div>)}</div>;
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="state error" role="alert"><span className="ico"><AlertTriangle size={26} /></span><h3>Something went wrong</h3><p>{message}</p>{onRetry && <Button onClick={onRetry} icon={<RefreshCw size={15} />}>Try again</Button>}</div>;
}
export function EmptyState({ title, text, children, icon }: { title: string; text?: string; children?: ReactNode; icon?: ReactNode }) {
  return <div className="state"><span className="ico">{icon ?? <Inbox size={26} />}</span><h3>{title}</h3>{text && <p>{text}</p>}{children}</div>;
}
export function SplashScreen({ text = 'Loading your portal' }: { text?: string }) {
  return <div className="splash" role="status" aria-live="polite"><span className="mark"><GuMark size={76} /></span><Loader2 size={22} style={{ animation: 'spin .8s linear infinite', color: 'var(--m-700)' }} /><span>{text}…</span></div>;
}
export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: string; title: string; sub?: string; action?: ReactNode }) {
  return <div className="page-head"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{sub && <p>{sub}</p>}</div>{action && <div className="row">{action}</div>}</div>;
}
export function Card({ title, icon, action, children, className, tint }: { title?: string; icon?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; tint?: boolean }) {
  return (
    <section className={cx('card', tint && 'panel-tint', className)}>
      {title && <div className="card-head"><div className="card-title">{icon && <span className="ico">{icon}</span>}<h3>{title}</h3></div>{action}</div>}
      {children}
    </section>
  );
}
export function StatCard({ icon, label, value, note, to }: { icon: ReactNode; label: string; value: ReactNode; note?: ReactNode; to?: string }) {
  const body = <><span className="ico">{icon}</span><small>{label}</small><strong>{value}</strong>{note && <em>{note}</em>}</>;
  return to ? <Link to={to} className="card stat clickable">{body}</Link> : <div className="card stat">{body}</div>;
}

/** Renders loading / error / empty / content for a react-query result. Errors always offer a retry, so there is never an infinite loader. */
export function QueryView<T>({ q, empty, skeleton, emptyTitle, emptyText, children }: { q: { data?: T; isLoading: boolean; error: unknown; refetch: () => unknown }; empty?: (d: T) => boolean; skeleton?: ReactNode; emptyTitle?: string; emptyText?: string; children: (d: T) => ReactNode }) {
  if (q.isLoading) return <>{skeleton ?? <CardSkeleton rows={4} />}</>;
  if (q.error || q.data === undefined) return <ErrorState message={q.error instanceof Error ? q.error.message : 'Could not load this page.'} onRetry={() => q.refetch()} />;
  if (empty?.(q.data)) return <EmptyState title={emptyTitle ?? 'Nothing here yet'} text={emptyText ?? 'Records will appear here once they are added.'} />;
  return <>{children(q.data)}</>;
}
