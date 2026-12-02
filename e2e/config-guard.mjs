// Verifies that the production path fails closed (no silent fake data) when configuration is missing.
//   cd e2e && npm run test:config   (builds the frontend WITHOUT Supabase settings and the backend if needed)
import { spawn, spawnSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${!ok && d ? ' — ' + d : ''}`); if (!ok) failed++; };
const cleanEnv = extra => { const e = { ...process.env, ...extra }; for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'DEV_FIXTURES']) if (!(k in extra)) delete e[k]; return e; };

// 1. API without Supabase settings must refuse to start
const noCfg = spawnSync('node', ['dist/index.js'], { cwd: path.join(root, 'backend'), env: cleanEnv({ PORT: '4555' }), encoding: 'utf8', timeout: 20000 });
check('API: refuses to start without Supabase settings (no fallback to fake data)', noCfg.status !== 0 && /SUPABASE_URL/.test(noCfg.stderr), `${noCfg.status} ${noCfg.stderr.slice(0, 120)}`);
check('API: names exactly what is missing and promises no fake fallback', /SUPABASE_SERVICE_ROLE_KEY/.test(noCfg.stderr) && /will not fall back to fake data/.test(noCfg.stderr));
// 2. fixtures can never be enabled in production
const prod = spawnSync('node', ['dist/index.js'], { cwd: path.join(root, 'backend'), env: cleanEnv({ PORT: '4556', DEV_FIXTURES: 'true', NODE_ENV: 'production' }), encoding: 'utf8', timeout: 20000 });
check('API: DEV_FIXTURES=true is refused when NODE_ENV=production', prod.status !== 0 && /not allowed when NODE_ENV=production/.test(prod.stderr), prod.stderr.slice(0, 120));
// 3. the shipped production code path does not reference the fixtures module statically
const staticImport = ['supabase.ts', 'lib/db.ts', 'app.ts', 'index.ts'].some(f => /from ['"]\.\.?\/dev\//.test(fs.readFileSync(path.join(root, 'backend/src', f), 'utf8')));
check('API: production modules never statically import the fixtures module (dynamic import behind DEV_FIXTURES only)', !staticImport);
// 4. production frontend build without Supabase settings shows a clear configuration error
spawnSync('npm run build', { cwd: path.join(root, 'frontend'), shell: true, env: cleanEnv({}), stdio: 'ignore' });
const srv = spawn('npx vite preview --port 4173 --strictPort', { cwd: path.join(root, 'frontend'), shell: true, stdio: 'ignore' });
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch('http://localhost:4173/')).ok) break; } catch { /* starting */ } await new Promise(r => setTimeout(r, 500)); }
  const EXE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
  const b = await chromium.launch({ executablePath: EXE, headless: true }); const p = await b.newPage();
  await p.goto('http://localhost:4173/login'); await p.waitForTimeout(1200);
  const text = await p.locator('body').innerText();
  check('Frontend: a production build without Supabase settings shows a clear configuration error', /not configured/i.test(text) && /VITE_SUPABASE_URL/.test(text), text.slice(0, 120));
  check('Frontend: no sign-in form is offered when unconfigured, and no demo/fake shortcuts', !/Sign In/.test(text) && !/demo/i.test(text));
  await b.close();
} finally { spawnSync(`taskkill /pid ${srv.pid} /T /F`, { shell: true, stdio: 'ignore' }); }
console.log(failed ? `\n${failed} check(s) failed` : '\nall configuration-guard checks passed'); process.exit(failed ? 1 : 0);
