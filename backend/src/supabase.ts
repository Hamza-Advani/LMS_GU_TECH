import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, DEV_FIXTURES } from './config.js';

// Production path: real Supabase only. The fixtures module is imported dynamically and only when DEV_FIXTURES=true.
const dev = DEV_FIXTURES ? await import('./dev/index.js') : null;
const opts = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export const adminDb: SupabaseClient = dev ? (dev.devAdminClient() as unknown as SupabaseClient) : createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, opts);
export const authDb: SupabaseClient = dev ? (dev.devAuthClient() as unknown as SupabaseClient) : createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, opts);
