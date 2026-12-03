import type { NextFunction, Response } from 'express';
import { authDb, adminDb } from '../supabase.js';
import type { AuthedRequest, Profile, Role } from '../types.js';
import { ROLE_SWITCH_EMAILS } from '../config.js';

export async function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) { res.status(401).json({ message: 'Sign in to continue.' }); return; }
  const { data, error } = await authDb.auth.getUser(token);
  if (error || !data.user) { res.status(401).json({ message: 'Your session is invalid or expired.' }); return; }
  const { data: profile, error: profileError } = await adminDb.from('profiles').select('id,full_name,email,role,department,avatar_url,roll_number,program,semester,phone,is_sample,is_active').eq('id', data.user.id).single();
  if (profileError || !profile) { res.status(403).json({ message: 'Your account profile is not set up. Contact an administrator.' }); return; }
  if (profile.is_active === false) { res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' }); return; }
  req.user = { id: data.user.id, email: data.user.email };
  // Temporary role preview: ONLY a real administrator whose email is listed in ROLE_SWITCH_EMAILS may act as another role.
  // The decision is made here from the verified token and the database role; the header alone grants nothing.
  const real = profile as Profile;
  const canSwitch = real.role === 'admin' && ROLE_SWITCH_EMAILS.has((real.email || '').toLowerCase());
  const want = String(req.headers['x-view-as'] || '');
  const viewAs: Role | null = canSwitch && (want === 'teacher' || want === 'student' || want === 'admin') ? want : null;
  req.profile = { ...real, role: viewAs ?? real.role, real_role: real.role, can_switch: canSwitch };
  next();
}
export function allowRoles(...roles: Role[]) { return (req: AuthedRequest, res: Response, next: NextFunction) => { if (!req.profile || !roles.includes(req.profile.role)) { res.status(403).json({ message: 'You do not have access to this action.' }); return; } next(); }; }
