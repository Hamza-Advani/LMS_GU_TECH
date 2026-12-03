import logoWhite from '../assets/brand/logo-white.png';
import logoMaroon from '../assets/brand/logo-maroon.png';
import iconUrl from '../assets/brand/icon.png';
import { BRAND } from '../lib/brand';

/**
 * Single source of truth for GU Tech branding.
 * The artwork in src/assets/brand/ is the official GU Tech logo taken from https://www.gutech.edu.pk/ (unmodified shapes,
 * original 1549×553 proportions). `logo-white.png` is the original white-on-transparent file for maroon backgrounds;
 * `logo-maroon.png` is the same artwork recoloured to a single maroon for white backgrounds; `icon.png` is the official
 * round GU emblem. To change the logo everywhere, replace those files.
 */
const RATIO = 1549 / 553;

/** Full official logo. `onDark` selects the white version for maroon/dark backgrounds. `height` is in px; width follows the original ratio. */
export function Logo({ height = 44, onDark = false, className = '' }: { height?: number; onDark?: boolean; className?: string }) {
  return <img src={onDark ? logoWhite : logoMaroon} alt={`${BRAND.short} – ${BRAND.name} ${BRAND.school}`} height={height} width={Math.round(height * RATIO)} className={`logo-img ${className}`} draggable={false} />;
}

/** Official round GU emblem (favicon artwork). */
export function GuMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return <img src={iconUrl} alt={`${BRAND.short} emblem`} width={size} height={size} className={`logo-icon ${className}`} draggable={false} />;
}

/** The logo as used in headers, sidebars and cards. `light` = placed on a dark/maroon surface. */
export function Brand({ size = 44, light = false }: { size?: number; light?: boolean; compact?: boolean }) {
  return <div className="brand"><Logo height={size} onDark={light} /></div>;
}
