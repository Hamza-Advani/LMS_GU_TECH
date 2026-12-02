import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import { Button } from './ui';

/* ------------------------------ toasts ------------------------------ */
type Toast = { id: number; kind: 'success' | 'error'; text: string };
type ToastApi = { success: (t: string) => void; error: (t: string) => void };
const ToastCtx = createContext<ToastApi>({ success: () => undefined, error: () => undefined });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++seq.current;
    setItems(l => [...l.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setItems(l => l.filter(t => t.id !== id)), kind === 'error' ? 7000 : 4200);
  }, []);
  const api = useMemo<ToastApi>(() => ({ success: t => push('success', t), error: t => push('error', t) }), [push]);
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        {items.map(t => (
          <div key={t.id} className={`toast ${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
            <span className="ico">{t.kind === 'success' ? <CheckCircle2 size={20} /> : <XCircle size={20} />}</span>
            <span>{t.text}</span>
            <button aria-label="Dismiss" onClick={() => setItems(l => l.filter(x => x.id !== t.id))}><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ------------------------------ modal ------------------------------ */
export function Modal({ title, onClose, children, footer, wide, labelledBy = 'modal-title' }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }); // latest handler without re-running the focus effect below
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); }
      if (e.key === 'Tab' && ref.current) { // keep focus inside the dialog
        const f = ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const auto = ref.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=hidden]), select, textarea');
    (auto ?? ref.current?.querySelector<HTMLElement>('button'))?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, []);
  return (
    <div className="backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <div className="modal-head"><h2 id={labelledBy}>{title}</h2><button className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={20} /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------ confirmation dialog ------------------------------ */
type ConfirmOpts = { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; requireText?: string };
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(() => Promise.resolve(false));
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>(resolve => { setTyped(''); setState({ ...o, resolve }); }), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  const ok = !state?.requireText || typed === state.requireText;
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <Modal title={state.title} onClose={() => close(false)} labelledBy="confirm-title"
          footer={<><Button onClick={() => close(false)} data-autofocus>Cancel</Button><Button variant={state.danger ? 'danger' : 'primary'} disabled={!ok} onClick={() => close(true)}>{state.confirmLabel ?? 'Confirm'}</Button></>}>
          <div style={{ paddingBottom: 8 }}>
            <p style={{ lineHeight: 1.55 }}>{state.message}</p>
            {state.requireText && (
              <label className="field" style={{ marginTop: 14 }}><span>Type <b>{state.requireText}</b> to confirm</span>
                <input className="input" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" aria-label={`Type ${state.requireText} to confirm`} />
              </label>
            )}
          </div>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}
