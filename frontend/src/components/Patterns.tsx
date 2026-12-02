/** Abstract university-gateway motif (concentric arches + dot grid). Original artwork, no stock imagery. */
export function ArchPattern({ id = 'p' }: { id?: string }) {
  return (
    <svg className="pattern" viewBox="0 0 600 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={`${id}-dots`} width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#fff" fillOpacity=".16" /></pattern>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".18" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="600" height="700" fill={`url(#${id}-dots)`} />
      {[0, 1, 2, 3, 4].map(i => {
        const w = 130 + i * 62, top = 420 - i * 58;
        return <path key={i} d={`M${470 - w} 760 V${top + w} C${470 - w} ${top - w * 0.1} ${470 - w * 0.55} ${top - w * 0.45} 470 ${top - w * 0.45} S${470 + w} ${top - w * 0.1} ${470 + w} ${top + w} V760`} fill="none" stroke="#fff" strokeOpacity={0.22 - i * 0.03} strokeWidth="2" />;
      })}
      <path d="M340 760 V560 C340 500 400 470 470 470 S600 500 600 560 V760Z" fill={`url(#${id}-fade)`} />
      <circle cx="90" cy="120" r="70" fill="none" stroke="#fff" strokeOpacity=".12" strokeWidth="2" />
      <circle cx="90" cy="120" r="38" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="2" />
    </svg>
  );
}
