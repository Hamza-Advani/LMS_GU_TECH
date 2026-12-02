import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Set when the build has no Supabase settings. The app then shows a clear configuration error instead of guessing a server. */
export const CONFIG_ERROR = !url || !key ? 'This portal is not configured: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set when building the frontend.' : null;
export const supabase = createClient(url || 'http://not-configured.invalid', key || 'not-configured', { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
