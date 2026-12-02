// Screenshots of interactive states for the report (fixtures API + frontend must be running on a fresh database).
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.APP || 'http://localhost:5173';
const OUT = (process.env.OUT || '../submission/screenshots') + '/';
const EXE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const D = 'gutech-sample.example.com';
const U = { student: ['GU-SAMPLE-001', 'FixtureStudent#2024'], teacher: [`omar.siddiqui@${D}`, 'FixtureTeacher#2024'], admin: [`sara.imran@${D}`, 'FixtureAdmin#2024x'] };
const b = await chromium.launch({ executablePath: EXE, headless: true });
async function as(role, w = 1366, h = 820) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  await p.goto(BASE + '/login'); await p.getByLabel('Roll number or staff email', { exact: true }).fill(U[role][0]); await p.getByLabel('Password', { exact: true }).fill(U[role][1]);
  await p.getByRole('button', { name: /Sign In/ }).click(); await p.waitForSelector('main.content h1'); await p.waitForFunction(() => Object.keys(localStorage).some(k => k.includes('auth-token')));
  return { ctx, p };
}
const go = async (p, path) => { await p.goto(BASE + path); await p.waitForSelector('main.content h1'); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(400); };
const shot = (p, name, full = false) => p.screenshot({ path: `${OUT}${name}.png`, fullPage: full });

{ // teacher attendance with chosen statuses, and marks validation
  const { ctx, p } = await as('teacher', 1366, 1500);
  await go(p, '/teach/attendance'); await p.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' }); await p.getByLabel('Class date').fill('2026-01-07');
  const g = n => p.getByRole('group', { name: `Attendance status for ${n}` }); await g('Hira Malik').waitFor();
  await p.getByRole('button', { name: 'Mark all present' }).click(); await g('Hira Malik').getByRole('button', { name: 'Absent' }).click(); await g('Bilal Ahmed').getByRole('button', { name: 'Excused' }).click(); await g('Zainab Farooq').getByRole('button', { name: 'Late' }).click();
  await p.evaluate(() => window.scrollTo(0, 0)); await shot(p, 'action-attendance-marking');
  await go(p, '/teach/marks'); await p.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' }); await p.getByLabel('Assessment', { exact: true }).selectOption({ label: '＋ New assessment…' });
  await p.locator('[data-field=assessment]').fill('Quiz 2'); await p.locator('[data-field=max]').fill('20'); await p.locator('[data-field=weight]').fill('5');
  await p.getByLabel('Marks for Hira Malik').fill('25'); await p.getByLabel('Marks for Bilal Ahmed').fill('15.5'); await p.getByLabel('Marks for Zainab Farooq').fill('18'); await shot(p, 'action-marks-validation');
  await ctx.close();
}
{ // admin dialogs
  const { ctx, p } = await as('admin', 1366, 900);
  await go(p, '/admin/sample-accounts'); await p.getByText('GU-SAMPLE-001').waitFor();
  await p.getByRole('button', { name: 'Add sample account' }).click(); await p.locator('[data-field=role]').selectOption('teacher'); await p.locator('[data-field=full_name]').fill('Dr. Nida Anwar'); await p.locator('[data-field=department]').fill('School of Technology'); await shot(p, 'action-sample-add');
  await p.getByRole('dialog').getByRole('button', { name: 'Create account' }).click(); await p.getByTestId('cred-password').waitFor(); await shot(p, 'action-sample-credentials');
  await p.getByRole('button', { name: /I have saved/ }).click();
  await p.getByRole('button', { name: 'Remove all sample accounts' }).click(); await p.getByLabel('Type REMOVE SAMPLE ACCOUNTS to confirm').fill('REMOVE SAMPLE'); await shot(p, 'action-sample-remove-all');
  await p.getByRole('button', { name: 'Cancel' }).click();
  await go(p, '/admin/students'); await p.getByText('GU-SAMPLE-001').waitFor(); await p.getByRole('button', { name: 'Register student' }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Register student' }).click(); await shot(p, 'action-form-validation');
  await ctx.close();
}
{ // mobile navigation drawer + attendance buttons on a phone
  const { ctx, p } = await as('student', 390, 844); await p.getByRole('button', { name: 'Open menu' }).click(); await p.waitForTimeout(400); await shot(p, 'action-mobile-menu'); await ctx.close();
  const t = await as('teacher', 390, 844); await go(t.p, '/teach/attendance'); await t.p.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' }); await t.p.getByRole('button', { name: 'Mark all present' }).click(); await t.p.evaluate(() => window.scrollTo(0, 0)); await shot(t.p, 'action-mobile-attendance'); await t.ctx.close();
}
await b.close(); console.log('action screenshots written to', OUT);
