import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, DEV_FIXTURES } from '../config.js';
import type { AuthedRequest } from '../types.js';

const dev = DEV_FIXTURES ? await import('../dev/index.js') : null;

/** A client that carries the CALLER's JWT, so Row Level Security applies to every query. */
export function scopedDb(req: AuthedRequest): SupabaseClient {
  const token = req.headers.authorization?.slice(7) || '';
  if (dev) return dev.devScopedClient(token) as unknown as SupabaseClient;
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}
