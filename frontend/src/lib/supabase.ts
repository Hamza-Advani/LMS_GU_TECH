import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Set when the build has no Supabase settings. The app then shows a clear configuration error instead of guessing a server. */
const missing = [!url && 'VITE_SUPABASE_URL', !key && 'VITE_SUPABASE_ANON_KEY'].filter(Boolean).join(' and ');
export const CONFIG_ERROR = missing ? `This portal is not configured: ${missing} must be set when building the frontend. Put them in frontend/.env.local (local) or the Vercel project's environment variables (production), then restart the dev server or rebuild.` : null;

/** "Remember me": when ticked the session persists across browser restarts (localStorage); otherwise it ends with the tab (sessionStorage). */
const REMEMBER = 'gutech.remember';
export const setRemember = (v: boolean) => { try { localStorage.setItem(REMEMBER, v ? '1' : '0'); } catch { /* storage unavailable */ } };
export const getRemember = () => { try { return localStorage.getItem(REMEMBER) !== '0'; } catch { return true; } };
const storage = {
  getItem: (k: string) => { try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; } },
  setItem: (k: string, v: string) => { try { const keep = getRemember(); (keep ? sessionStorage : localStorage).removeItem(k); (keep ? localStorage : sessionStorage).setItem(k, v); } catch { /* storage unavailable */ } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* storage unavailable */ } },
};
export const supabase = createClient(url || 'http://not-configured.invalid', key || 'not-configured', { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage } });
