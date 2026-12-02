import { useId, useState } from 'react';
import { BRAND, LOGO_URL } from '../lib/brand';

/**
 * GU Tech emblem: a university gateway arch containing a "G" monogram with a rising "U" cradle.
 * This is a newly designed identity mark for the portal, NOT the institution's official registered logo.
 * Drop an official logo at src/assets/brand/logo.png to replace it everywhere.
 */
export function GuMark({ size = 40, mono = false, className = '' }: { size?: number; mono?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  const face = mono ? '#ffffff' : `url(#g${id})`;
  const ink = mono ? '#7a1f2b' : '#ffffff';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={`${BRAND.short} emblem`} className={className} focusable="false">
      {!mono && <defs><linearGradient id={`g${id}`} x1="10" y1="4" x2="54" y2="62" gradientUnits="userSpaceOnUse"><stop stopColor="#a8323f" /><stop offset=".55" stopColor="#7a1f2b" /><stop offset="1" stopColor="#4f1019" /></linearGradient></defs>}
      {/* gateway arch */}
      <path d="M6 58V28C6 14 17 5 32 5s26 9 26 23v30z" fill={face} />
      <path d="M11 58V28.5C11 17.5 19.5 10 32 10s21 7.500 21 18.500V58" fill="none" stroke={ink} strokeOpacity={mono ? .35 : .38} strokeWidth="1.6" />
      {/* G monogram */}
      <path d="M40.800 24.200A12.500 12.500 0 1 0 41 40.200V32H31.500" fill="none" stroke={ink} strokeWidth="5.200" strokeLinecap="round" strokeLinejoin="round" />
      {/* U cradle / base line */}
      <path d="M17 51.500h30" stroke={ink} strokeOpacity=".9" strokeWidth="2.600" strokeLinecap="round" />
    </svg>
  );
}

/** The mark (or the official logo when one has been supplied). */
export function Logo({ size = 40 }: { size?: number }) {
  const [failed, setFailed] = useState(!LOGO_URL);
  if (failed) return <GuMark size={size} />;
  return <img src={LOGO_URL ?? undefined} alt={`${BRAND.short} logo`} width={size} height={size} onError={() => setFailed(true)} className="logo-img" />;
}

/** Emblem plus wordmark. `light` is for dark (maroon) backgrounds. */
export function Brand({ size = 44, light = false, compact = false }: { size?: number; light?: boolean; compact?: boolean }) {
  return (
    <div className="brand" style={{ color: light ? '#fff' : 'var(--m-800)' }}>
      {light ? <span style={{ display: 'inline-flex', filter: 'drop-shadow(0 4px 10px rgb(0 0 0 / 30%))' }}><LogoOnDark size={size} /></span> : <Logo size={size} />}
      <span className="brand-text">
        <b>GU TECH</b>
        {!compact && <small>{BRAND.name} · {BRAND.school}</small>}
      </span>
    </div>
  );
}

/** On maroon backgrounds the emblem is inverted (white arch, maroon monogram) so it stays readable. */
function LogoOnDark({ size }: { size: number }) {
  if (LOGO_URL) return <Logo size={size} />;
  return <GuMark size={size} mono />;
}
