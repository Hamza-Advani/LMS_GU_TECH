/**
 * Creates fictional SAMPLE accounts (and optionally sample academic data) in the REAL Supabase project.
 * NOT RUN OR VERIFIED against czvqvnhrlorgeipykrwg: no credentials were available when this was written.
 *
 *   npm run seed:supabase                      sample accounts only: 1 admin, 3 teachers, 8 students (all flagged is_sample)
 *   npm run seed:supabase -- --academic        also sample courses, timetable, attendance, marks, assignments, announcements, exams, calendar
 *   npm run seed:supabase -- --rotate-passwords  give existing sample accounts new random passwords
 *   npm run seed:supabase -- --remove          delete sample accounts (is_sample = true only) and, with --academic, the seeded rows
 *
 * Needs backend/.env (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) and migrations 001 + 002 applied.
 * Passwords are random and are written ONLY to backend/.sample-credentials.json (git-ignored). Nothing secret is printed or committed.
 * Safe to run repeatedly. Genuine users (is_sample = false) are never modified or deleted.
 */
import 'dotenv/config';
import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { buildSeed, SAMPLE_DOMAIN } from '../src/seed/sampleData.js';
import { generatePassword } from '../src/lib/passwords.js';

const args = new Set(process.argv.slice(2));
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env'); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const CRED_FILE = new URL('../.sample-credentials.json', import.meta.url);
const seed = buildSeed();
const academic = args.has('--academic');
const ACADEMIC = ['courses', 'course_enrollments', 'timetable_slots', 'assignments', 'resources', 'announcements', 'exams', 'academic_events', 'submissions', 'marks', 'attendance'] as const;
const must = (label: string, error: { message: string } | null) => { if (error) { console.error(`FAILED ${label}: ${error.message}`); process.exit(1); } };
const creds: Record<string, { role: string; email: string; roll?: string; password: string; created: string }> = fs.existsSync(CRED_FILE) ? JSON.parse(fs.readFileSync(CRED_FILE, 'utf8')) : {};

// migration check
{ const { error } = await db.from('profiles').select('is_sample,is_active').limit(1); if (error) { console.error(`Migrations 001/002 do not look applied (${error.message}).`); process.exit(1); } }
const listUsers = async () => (await db.auth.admin.listUsers({ perPage: 1000 })).data?.users ?? [];

if (args.has('--remove')) {
  const { data: samples } = await db.from('profiles').select('id,role,email').eq('is_sample', true);
  const ids = new Set((samples ?? []).map(s => s.id));
  if (academic) for (const t of [...ACADEMIC].reverse()) { const rows = (seed.tables as Record<string, { id: string }[]>)[t]; for (let i = 0; i < rows.length; i += 200) must(`delete ${t}`, (await db.from(t).delete().in('id', rows.slice(i, i + 200).map(r => r.id))).error); }
  let removed = 0;
  for (const s of (samples ?? []).sort((a, b) => ['student', 'teacher', 'admin'].indexOf(a.role) - ['student', 'teacher', 'admin'].indexOf(b.role))) {
    const { error } = await db.auth.admin.deleteUser(s.id); if (error) console.warn(`could not delete ${s.email}: ${error.message}`); else { removed++; delete creds[s.email]; }
  }
  fs.writeFileSync(CRED_FILE, JSON.stringify(creds, null, 2)); console.log(`Removed ${removed} sample accounts of ${ids.size}.`); process.exit(0);
}

const existing = new Map((await listUsers()).map(u => [u.email!.toLowerCase(), u.id]));
const userId = new Map<string, string>(); let created = 0;
for (const u of seed.users) {
  let id = existing.get(u.email.toLowerCase());
  if (id) {
    const { data: p } = await db.from('profiles').select('is_sample').eq('id', id).maybeSingle();
    if (p && !p.is_sample) { console.error(`${u.email} already exists as a GENUINE account; refusing to touch it. Change SAMPLE_EMAIL_DOMAIN.`); process.exit(1); }
    if (args.has('--rotate-passwords')) { const pw = generatePassword(); must(`password ${u.email}`, (await db.auth.admin.updateUserById(id, { password: pw })).error); creds[u.email] = { role: u.role, email: u.email, roll: u.roll_number, password: pw, created: new Date().toISOString() }; }
  } else {
    const pw = generatePassword();
    const r = await db.auth.admin.createUser({ email: u.email, password: pw, email_confirm: true, user_metadata: { full_name: u.full_name } });
    must(`create ${u.email}`, r.error); id = r.data.user!.id; created++;
    creds[u.email] = { role: u.role, email: u.email, roll: u.roll_number, password: pw, created: new Date().toISOString() };
  }
  userId.set(u.id, id);
  must(`profile ${u.email}`, (await db.from('profiles').update({ full_name: u.full_name, role: u.role, roll_number: u.roll_number ?? null, program: u.program ?? null, department: u.department ?? null, semester: u.semester ?? null, is_sample: true, is_active: true }).eq('id', id)).error);
}
fs.writeFileSync(CRED_FILE, JSON.stringify(creds, null, 2));
console.log(`Sample accounts ready (${created} created, ${seed.users.length - created} already existed). Logins are in backend/.sample-credentials.json (git-ignored).`);

if (academic) {
  const codes = seed.tables.courses.map(c => c.code), ids = seed.tables.courses.map(c => c.id);
  const { data: clash } = await db.from('courses').select('id,code').in('code', codes);
  const bad = (clash ?? []).filter(c => !ids.includes(c.id));
  if (bad.length) { console.error(`Course codes already used by genuine courses: ${bad.map(b => b.code).join(', ')}. Refusing to seed academic data.`); process.exit(1); }
  const owner = ['teacher_id', 'created_by', 'student_id', 'enrolled_by', 'marked_by', 'entered_by', 'graded_by'];
  const remap = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === 'string' && userId.has(v) && owner.includes(k) ? userId.get(v) : v]));
  for (const t of ACADEMIC) {
    const rows = (seed.tables as Record<string, Record<string, unknown>[]>)[t].map(remap);
    for (let i = 0; i < rows.length; i += 200) must(`upsert ${t}`, (await db.from(t).upsert(rows.slice(i, i + 200), { onConflict: 'id' })).error);
    console.log(`${t}: ${rows.length} rows upserted`);
  }
  for (const [p, text] of Object.entries(seed.files)) must(`upload ${p}`, (await db.storage.from('course-resources').upload(p, Buffer.from(text), { contentType: 'text/plain', upsert: true })).error);
}
console.log(`Sample email domain: ${SAMPLE_DOMAIN}. If Supabase rejects it, set SAMPLE_EMAIL_DOMAIN in backend/.env to a domain your project accepts.`);
