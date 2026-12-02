import { ProgressBar } from './ui';

/** Line/area chart for percentages (0-100). `null` points leave a gap (no data that day). */
export function TrendChart({ points, label }: { points: { label: string; value: number | null }[]; label: string }) {
  const W = 560, H = 250, padL = 34, padR = 12, padT = 12, padB = 26;
  const n = points.length, x = (i: number) => padL + (n <= 1 ? 0 : (i * (W - padL - padR)) / (n - 1)), y = (v: number) => padT + (1 - v / 100) * (H - padT - padB);
  const segs: string[][] = []; let cur: string[] = [];
  points.forEach((p, i) => { if (p.value == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(`${x(i).toFixed(1)},${y(p.value).toFixed(1)}`); });
  if (cur.length) segs.push(cur);
  const area = (s: string[]) => `M${s[0].split(',')[0]},${y(0)} L${s.join(' L')} L${s[s.length - 1].split(',')[0]},${y(0)}Z`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a1f2b" stopOpacity=".28" /><stop offset="1" stopColor="#7a1f2b" stopOpacity="0" /></linearGradient></defs>
      {[0, 25, 50, 75, 100].map(g => <g key={g}><line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke="#e9e2e0" strokeDasharray={g ? '3 4' : undefined} /><text x={padL - 8} y={y(g) + 4} textAnchor="end">{g}</text></g>)}
      {segs.map((s, i) => s.length > 1 && <path key={`a${i}`} d={area(s)} fill="url(#trend-fill)" />)}
      {segs.map((s, i) => <polyline key={`l${i}`} points={s.join(' ')} fill="none" stroke="#7a1f2b" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />)}
      {points.map((p, i) => p.value != null && <circle key={i} cx={x(i)} cy={y(p.value)} r="3.6" fill="#fff" stroke="#7a1f2b" strokeWidth="2"><title>{`${p.label}: ${p.value}%`}</title></circle>)}
      {points.map((p, i) => (i % Math.ceil(n / 7) === 0 || i === n - 1) && <text key={`t${i}`} x={x(i)} y={H - 6} textAnchor="middle">{p.label}</text>)}
    </svg>
  );
}

/** Horizontal bars with a label and a count, scaled to the largest value. */
export function HBars({ items, label }: { items: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...items.map(i => i.value));
  return <div role="list" aria-label={label}>{items.map(i => <div className="hbar" role="listitem" key={i.label}><span>{i.label}</span><ProgressBar label={`${i.label}: ${i.value}`} value={(i.value / max) * 100} /><span>{i.value}</span></div>)}</div>;
}
