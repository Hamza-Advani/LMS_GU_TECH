// Takes screenshots of key screens for each role (fixtures backend + frontend must be running).
//   OUT=../submission/screenshots node visual.mjs [role...]
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.APP || 'http://localhost:5173';
const OUT = (process.env.OUT || './shots') + '/';
const EXE = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
fs.mkdirSync(OUT, { recursive: true });
export const USERS = {
  student: { id: 'GU-SAMPLE-001', pw: 'FixtureStudent#2024' },
  teacher: { id: 'omar.siddiqui@gutech-sample.example.com', pw: 'FixtureTeacher#2024' },
  admin: { id: 'sara.imran@gutech-sample.example.com', pw: 'FixtureAdmin#2024x' },
};
const PAGES = {
  student: ['/', '/courses', '/timetable', '/attendance', '/results', '/assignments', '/calendar', '/notifications', '/profile'],
  teacher: ['/', '/courses', '/teach/attendance?course=__FIRST__', '/teach/marks', '/teach/assignments', '/teach/assignments?tab=submissions', '/teach/materials', '/teach/announcements'],
  admin: ['/', '/admin/students', '/admin/teachers', '/admin/sample-accounts', '/admin/courses', '/admin/enrollments', '/admin/timetable', '/admin/attendance', '/admin/marks', '/admin/assignments', '/admin/announcements', '/admin/calendar', '/admin/activity'],
};
const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const name = p => p.replace(/\?.*/, '').replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home';

// login page
for (const [w, h, tag] of [[1366, 820, 'desktop'], [390, 844, 'mobile']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  await p.goto(BASE + '/login'); await p.getByRole('heading', { name: 'Welcome Back' }).waitFor(); await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}login-${tag}.png`, fullPage: tag === 'mobile' }); await ctx.close();
}
for (const role of Object.keys(PAGES)) {
  if (only.length && !only.includes(role)) continue;
  for (const [w, h, tag] of [[1366, 820, 'desktop'], [390, 844, 'mobile']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    await p.goto(BASE + '/login'); await p.getByLabel('Roll number or staff email', { exact: true }).fill(USERS[role].id); await p.getByLabel('Password', { exact: true }).fill(USERS[role].pw);
    await p.getByRole('button', { name: /Sign In/ }).click(); await p.waitForSelector('main.content h1'); await p.waitForFunction(() => Object.keys(localStorage).some(k => k.includes('auth-token')));
    let first = '';
    for (let path of PAGES[role]) {
      if (path.includes('__FIRST__')) { if (!first) { first = await p.evaluate(async () => { const t = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.includes('auth-token')))).access_token; const r = await fetch('/api/courses', { headers: { authorization: `Bearer ${t}` } }); return (await r.json())[0].id; }); } path = path.replace('__FIRST__', first); }
      await p.goto(BASE + path); await p.waitForSelector('main.content h1', { timeout: 15000 }).catch(() => {}); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(500);
      await p.screenshot({ path: `${OUT}${role}-${name(path)}-${tag}.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close(); console.log('screenshots in', OUT);
