// One command for the full local test run against the LOCAL FIXTURES database (not Supabase):
//   cd e2e && npm run test:local        (needs: npm install in backend/, frontend/, e2e/ and Microsoft Edge or Chrome)
// Resets fixtures -> starts API + frontend -> API tests -> resets -> browser tests -> stops everything.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, cwd, env = {}) => spawnSync(cmd, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, ...env } });
const kids = [];
const start = (cmd, cwd, env = {}) => { const c = spawn(cmd, { cwd, shell: true, stdio: 'ignore', env: { ...process.env, ...env } }); kids.push(c); return c; };
const stop = c => { try { spawnSync(`taskkill /pid ${c.pid} /T /F`, { shell: true, stdio: 'ignore' }); } catch { /* already gone */ } };
const waitFor = async (url, ms = 40000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if ((await fetch(url)).ok) return; } catch { /* not up yet */ } await new Promise(r => setTimeout(r, 500)); } throw new Error(`timeout waiting for ${url}`); };

let api; let exit = 0;
const startApi = async () => { sh('npm run reset:fixtures', path.join(root, 'backend')); api = start('node dist/index.js', path.join(root, 'backend'), { DEV_FIXTURES: 'true', ROLE_SWITCH_EMAILS: 'sara.imran@gutech-sample.example.com' }); await waitFor('http://localhost:4000/health'); };
try {
  sh('npm run build', path.join(root, 'backend'));
  const fe = start('npx vite --mode fixtures --port 5173 --strictPort', path.join(root, 'frontend')); void fe;
  await startApi(); await waitFor('http://localhost:5173/');
  console.log('\n===== API tests ====='); if (sh('node --test api.test.mjs', __dirnameE2E()).status) exit = 1;
  stop(api); await startApi();
  console.log('\n===== Browser tests ====='); if (sh('node ui.test.mjs', __dirnameE2E(), { SHOTS: process.env.SHOTS || path.join(root, 'submission', 'screenshots') }).status) exit = 1;
} catch (e) { console.error(e); exit = 1; } finally { kids.forEach(stop); }
process.exit(exit);
function __dirnameE2E() { return path.join(root, 'e2e'); }
