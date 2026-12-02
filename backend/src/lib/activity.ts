import { adminDb } from '../supabase.js';
import type { AuthedRequest } from '../types.js';

/** Append-only admin activity log. Best effort: a logging failure never fails the user's request. */
export async function logActivity(req: AuthedRequest, action: string, entity: string, entityId?: string | null, details: Record<string, unknown> = {}) {
  try {
    await adminDb.from('activity_log').insert({ actor_id: req.profile?.id ?? null, actor_name: req.profile?.full_name ?? null, action, entity, entity_id: entityId ?? null, details });
  } catch (e) { console.error('activity log failed', e instanceof Error ? e.message : e); }
}
