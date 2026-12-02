/**
 * LOCAL DEVELOPMENT / TEST FIXTURES ONLY.
 * An in-process stand-in for Supabase (JSON-file store + RLS emulation + GoTrue-style auth endpoints).
 * It is loaded ONLY when DEV_FIXTURES=true (and NODE_ENV is not "production"); production never imports it.
 * It proves nothing about the real Supabase project.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Router, json } from 'express';
import { Store } from './store.js';
import { createFakeClient } from './fakeSupabase.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const devDir = process.env.DEV_DATA_DIR ? path.resolve(process.env.DEV_DATA_DIR) : path.join(root, '.dev-data');
let store: Store | null = null;
export const getStore = () => (store ??= new Store(devDir));
const publicBase = () => process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 4000}`;

export const devAdminClient = () => createFakeClient(getStore(), null, publicBase()) as any;
export const devAuthClient = devAdminClient;
export function devScopedClient(token: string) {
  const s = getStore(), u = s.userFromToken(token);
  const prof = u && s.data.tables.profiles.find(p => p.id === u.id);
  return createFakeClient(s, prof ? { id: prof.id, role: prof.is_active === false ? 'inactive' : prof.role } : { id: '00000000-0000-4000-8000-000000000000', role: 'anon' }, publicBase()) as any;
}

/** GoTrue-compatible endpoints so the browser's supabase-js can talk to the fixtures backend (mounted at /auth/v1). */
export function devAuthRouter() {
  const r = Router(); const s = getStore();
  r.use(json());
  const bearer = (h?: string) => h?.match(/^Bearer\s+(.+)$/i)?.[1] ?? '';
  const userJson = (u: { id: string; email: string }) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: {}, user_metadata: {} });
  r.get('/user', (req, res) => { const u = s.userFromToken(bearer(req.headers.authorization)); if (u) res.json(userJson(u)); else res.status(401).json({ msg: 'invalid JWT' }); });
  r.put('/user', (req, res) => {
    const u = s.userFromToken(bearer(req.headers.authorization)); if (!u) return res.status(401).json({ msg: 'invalid JWT' });
    const pw = req.body?.password; if (typeof pw !== 'string' || pw.length < 12) return res.status(422).json({ msg: 'Password should be at least 12 characters.' });
    s.setPassword(u.id, pw); res.json(userJson(u));
  });
  r.post('/logout', (_req, res) => { res.status(204).end(); });
  r.post('/token', (req, res) => {
    if (req.query.grant_type !== 'refresh_token') return res.status(400).json({ error: 'unsupported_grant_type' });
    const sess = s.refreshSession(String(req.body?.refresh_token ?? '')); if (sess) res.json(sess); else res.status(400).json({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
  });
  r.get('/settings', (_req, res) => res.json({ external: {}, disable_signup: true, mailer_autoconfirm: true }));
  return r;
}

export function devMiscRouter() {
  const r = Router(); const s = getStore();
  r.get('/dev/files', (req, res) => {
    const p = s.verifyJwt(String(req.query.token ?? '')); const file = typeof p?.file === 'string' ? p.file.split('/').slice(1).join('/') : '';
    const full = path.join(s.filesDir, file);
    if (!file || !full.startsWith(s.filesDir) || !fs.existsSync(full)) return res.status(404).json({ message: 'File not found or link expired.' });
    res.download(full, typeof p?.dl === 'string' ? p.dl : path.basename(full));
  });
  return r;
}
