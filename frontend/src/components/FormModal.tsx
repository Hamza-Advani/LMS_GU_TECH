import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from './ui';
import { Modal } from './Feedback';

export type Opt = { value: string; label: string };
export type Field = {
  name: string; label: string; optional?: boolean; hint?: string; placeholder?: string; only?: 'create' | 'edit';
  type?: 'text' | 'number' | 'email' | 'password' | 'date' | 'time' | 'datetime-local' | 'textarea' | 'select' | 'checkbox' | 'file';
  options?: Opt[]; min?: number; max?: number; step?: string; maxLength?: number; pattern?: RegExp; patternMessage?: string; wide?: boolean;
};
export type Values = Record<string, string>;

/** Validated create/edit dialog. Server errors are shown inline; the dialog only closes after the server accepts the change. */
export function FormModal({ title, fields, initial, submitLabel, onSubmit, onClose, validate, intro, labelledBy }: {
  title: string; fields: Field[]; initial?: Values; submitLabel: string; onClose: () => void; intro?: ReactNode; labelledBy?: string;
  onSubmit: (v: Values, files: Record<string, File | undefined>) => Promise<void>; validate?: (v: Values) => string | null;
}) {
  const editing = !!initial;
  const [v, setV] = useState<Values>(initial ?? {});
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const shown = fields.filter(f => !f.only || (f.only === 'create') === !editing);
  const set = (name: string, val: string) => { setV(x => ({ ...x, [name]: val })); if (errors[name]) setErrors(e => { const next = { ...e }; delete next[name]; return next; }); };

  function check(): boolean {
    const e: Record<string, string> = {};
    for (const f of shown) {
      const val = (v[f.name] ?? '').toString().trim();
      if (f.type === 'checkbox') continue;
      if (f.type === 'file') { if (!f.optional && !files[f.name]) e[f.name] = `${f.label} is required.`; continue; }
      if (!val) { if (!f.optional) e[f.name] = `${f.label} is required.`; continue; }
      if (f.type === 'number') { const n = Number(val); if (Number.isNaN(n)) e[f.name] = 'Enter a valid number.'; else if (f.min != null && n < f.min) e[f.name] = `Must be at least ${f.min}.`; else if (f.max != null && n > f.max) e[f.name] = `Must be at most ${f.max}.`; }
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) e[f.name] = 'Enter a valid email address.';
      if (f.maxLength && val.length > f.maxLength) e[f.name] = `Use at most ${f.maxLength} characters.`;
      if (f.pattern && !f.pattern.test(val)) e[f.name] = f.patternMessage ?? 'Invalid format.';
    }
    setErrors(e);
    const cross = Object.keys(e).length ? null : validate?.(v) ?? null;
    setFormError(cross ?? '');
    return !Object.keys(e).length && !cross;
  }
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!check()) return;
    setBusy(true); setFormError('');
    try { await onSubmit(v, files); onClose(); }
    catch (x) { setFormError(x instanceof Error ? x.message : 'Could not save.'); }
    finally { setBusy(false); }
  }
  const formId = `form-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <Modal title={title} onClose={onClose} labelledBy={labelledBy}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form={formId} loading={busy}>{submitLabel}</Button></>}>
      <form id={formId} onSubmit={submit} noValidate aria-label={title}>
        {intro && <p className="muted" style={{ marginBottom: 16 }}>{intro}</p>}
        <div className="form-grid">
          {shown.map(f => {
            const err = errors[f.name]; const id = `${formId}-${f.name}`;
            if (f.type === 'checkbox') return <label key={f.name} className="check-row wide" htmlFor={id}><input id={id} data-field={f.name} type="checkbox" checked={v[f.name] === 'true'} onChange={e => set(f.name, e.target.checked ? 'true' : '')} />{f.label}</label>;
            return (
              <label key={f.name} className={`field${f.wide || f.type === 'textarea' ? ' wide' : ''}`} htmlFor={id}>
                <span>{f.label}{f.optional && <span className="hint"> (optional)</span>}</span>
                {f.type === 'textarea' ? <textarea id={id} data-field={f.name} className="input" rows={3} value={v[f.name] ?? ''} maxLength={f.maxLength} onChange={e => set(f.name, e.target.value)} aria-invalid={!!err} />
                  : f.type === 'select' ? <select id={id} data-field={f.name} className="input" value={v[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} aria-invalid={!!err}><option value="">{f.placeholder ?? 'Select…'}</option>{f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                  : f.type === 'file' ? <input id={id} data-field={f.name} className="input" type="file" onChange={e => setFiles(x => ({ ...x, [f.name]: e.target.files?.[0] }))} aria-invalid={!!err} style={{ paddingTop: 10 }} />
                  : <input id={id} data-field={f.name} className="input" type={f.type ?? 'text'} step={f.step} min={f.min} max={f.max} maxLength={f.maxLength} placeholder={f.placeholder} autoComplete="off" value={v[f.name] ?? ''} onChange={e => set(f.name, e.target.value)} aria-invalid={!!err} />}
                {f.hint && !err && <span className="hint">{f.hint}</span>}
                {err && <span className="hint" role="alert" style={{ color: 'var(--m-700)', fontWeight: 700 }}>{err}</span>}
              </label>
            );
          })}
        </div>
        {formError && <div className="alert" role="alert">{formError}</div>}
      </form>
    </Modal>
  );
}
