import type { ReactNode } from 'react';
import { ArchPattern } from './Patterns';

export function Hero({ eyebrow, title, text, chips, children }: { eyebrow: string; title: string; text?: string; chips?: ReactNode[]; children?: ReactNode }) {
  return (
    <section className="hero">
      <ArchPattern id="hero" />
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {chips && chips.length > 0 && <div className="meta">{chips.map((c, i) => <span key={i}>{c}</span>)}</div>}
      {children}
    </section>
  );
}
