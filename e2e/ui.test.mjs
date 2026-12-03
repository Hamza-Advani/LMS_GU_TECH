// Real-browser end-to-end tests (NO mocks). They drive the built frontend against the API running with DEV_FIXTURES=true
// (a local fixtures database, NOT Supabase). Run on a freshly reset database:
//   backend:  npm run reset:fixtures && npm run build && npm run start:fixtures
//   frontend: npm run dev:fixtures
//   e2e:      npm run test:ui
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.APP || 'http://localhost:5173';
const SHOTS = (process.env.SHOTS || './shots') + '/';
const EXE = process.env.BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
fs.mkdirSync(SHOTS, { recursive: true });
const D = 'gutech-sample.example.com';
const U = { student: { id: 'GU-SAMPLE-001', pw: 'FixtureStudent#2024' }, teacher: { id: `omar.siddiqui@${D}`, pw: 'FixtureTeacher#2024' }, admin: { id: `sara.imran@${D}`, pw: 'FixtureAdmin#2024x' } };
const stamp = Date.now().toString(36).toUpperCase();
const results = []; const errors = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? ' — ' + detail : ''}`); };
const T = { timeout: 12000 };
const browser = await chromium.launch({ executablePath: EXE, headless: true });

async function open(w = 1366, h = 820) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(`${page.url()} :: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`${page.url()} :: pageerror ${e}`));
  return { ctx, page };
}
async function login(page, who, creds = U[who]) {
  await page.goto(BASE + '/login');
  await page.getByLabel('Roll number or staff email', { exact: true }).fill(creds.id); await page.getByLabel('Password', { exact: true }).fill(creds.pw);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForSelector('main.content h1', T);
  await page.waitForFunction(() => Object.keys(localStorage).some(k => k.includes('auth-token')), null, T);
}
const go = async (page, path) => { await page.goto(BASE + path); await page.waitForSelector('main.content h1', T); await page.waitForLoadState('networkidle').catch(() => {}); };
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const dlg = p => p.getByRole('dialog');
const toast = (p, re) => p.getByRole('status').filter({ hasText: re }).first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const toastErr = (p, re) => p.getByRole('alert').filter({ hasText: re }).first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
const field = (p, name) => dlg(p).locator(`[data-field="${name}"]`);
const side = (p, name) => p.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: new RegExp(`^${name}( \\d+( unread)?)?$`) });
const logout = async p => { await p.getByRole('button', { name: /Log out/ }).click(); await p.waitForURL('**/login', T); };
const visible = (loc, t = 8000) => loc.waitFor({ timeout: t }).then(() => true).catch(() => false);

// =============================================================== LOGIN PAGE
{
  const { ctx, page } = await open();
  await page.goto(BASE + '/login');
  check('Login: "Welcome Back" heading and GU Tech brand', await visible(page.getByRole('heading', { name: 'Welcome Back' })) && await visible(page.getByRole('img', { name: /GU Tech – Ghazali University/ }).first()));
  const text = await page.locator('body').innerText();
  check('Login: no demo panel, demo-mode wording or fake login shortcuts', !/demo/i.test(text) && !/use demo/i.test(text) && !/sample data only/i.test(text));
  await page.getByRole('button', { name: /sign in/i }).click();
  check('Login: empty submit shows validation', await toastErr(page, /Enter your roll number/));
  await page.getByLabel('Roll number or staff email', { exact: true }).fill('GU-SAMPLE-001'); await page.getByLabel('Password', { exact: true }).fill('wrong-password-1'); await page.getByRole('button', { name: /sign in/i }).click();
  check('Login: invalid credentials show a generic error and stay on /login', await toastErr(page, /Invalid roll number or password/) && page.url().endsWith('/login'));
  await page.getByRole('button', { name: 'Show password' }).click();
  check('Login: password visibility toggle', await page.getByLabel('Password', { exact: true }).getAttribute('type') === 'text');
  await page.getByRole('link', { name: 'Forgot password?' }).click(); await page.waitForURL('**/forgot-password', T);
  await page.getByLabel('Roll number or staff email', { exact: true }).fill('GU-SAMPLE-001'); await page.getByRole('button', { name: 'Send reset link' }).click();
  check('Login: forgot password gives the generic confirmation', await visible(page.getByText(/If that account exists/)));
  await page.goto(BASE + '/attendance'); await page.waitForURL('**/login', T);
  check('Routes: protected pages redirect to /login when signed out', true);
  await ctx.close();
}

// =============================================================== STUDENT
{
  const { ctx, page } = await open();
  await login(page, 'student');
  const h1 = await page.locator('main.content h1').innerText();
  check('Student: personalised dashboard greeting', /Good (morning|afternoon|evening), Hira/.test(h1));
  await page.getByText('Total courses').waitFor(T); await page.getByText(/Today.s timetable/).waitFor(T);
  const dash = (await page.locator('main.content').innerText()).replace(/\n+/g, ' ');
  check('Student: profile summary (roll no., program, department, semester)', ['GU-SAMPLE-001', 'BS Computer Science', 'School of Technology', 'Semester 1'].every(s => dash.includes(s)));
  check('Student: stats from the database (5 courses, 14 credit hours, attendance %, next class)', /Total courses\s*5/.test(dash) && /Credit hours\s*14/.test(dash) && /Attendance\s*\d+(\.\d)?%/.test(dash) && /Next class/i.test(dash));
  check('Student: announcements, upcoming assignments, recent activity, notifications cards', ['Announcements', 'Upcoming assignments', 'Recent activity', 'Notifications'].every(s => dash.includes(s)) && !/Library hours extended/.test(dash));
  const nav = (await page.getByRole('navigation', { name: 'Main' }).innerText()).replace(/\n+/g, '|');
  check('Student: sidebar shows only student sections', ['Dashboard', 'Courses', 'Timetable', 'Attendance', 'Results', 'Assignments', 'Notifications', 'Profile'].every(s => nav.includes(s)) && !/Students|Teachers|Marks & results|Sample accounts|Activity log/.test(nav));
  check('Student: breadcrumb and branded sidebar present', await visible(page.getByRole('navigation', { name: 'Breadcrumb' })) && await visible(page.getByRole('link', { name: 'GU Tech home' })));

  await side(page, 'Courses').click(); await page.waitForURL('**/courses', T); await page.getByText('Programming Fundamentals').first().waitFor(T);
  const names = await page.locator('main.content h3').allInnerTexts();
  check('Student: course list shows the five sample courses with progress bars', ['Programming Fundamentals', 'Discrete Mathematics', 'Introduction to Computing', 'English', 'Applied Physics'].every(n => names.includes(n)) && await page.getByRole('progressbar').count() >= 5);
  await page.getByRole('link', { name: /Programming Fundamentals/ }).click(); await page.waitForURL(/\/courses\/.+/, T); await page.getByText('Class schedule').waitFor(T);
  const cd = await page.locator('main.content').innerText();
  check('Student: course detail has instructor, credits, attendance, result, schedule, materials, assignments', /Dr\. Omar Siddiqui/.test(cd) && /3 credit hours/.test(cd) && /Your attendance/.test(cd) && /Result so far/.test(cd) && /SAMPLE: Course outline/.test(cd) && /Assignment 1: Variables/.test(cd));
  check('Student: breadcrumb shows the course code on the detail page', await visible(page.getByRole('navigation', { name: 'Breadcrumb' }).getByText('CS-101')));
  const dlP = new Promise(res => { ctx.on('page', p => p.on('download', d => res(d))); page.on('download', d => res(d)); setTimeout(() => res(null), 10000); });
  await page.getByRole('button', { name: /Download/ }).first().click(); const dl = await dlP;
  check('Student: material download delivers the file', !!dl && /SAMPLE DOCUMENT/.test(fs.readFileSync(await dl.path(), 'utf8')));

  await side(page, 'Timetable').click(); await page.waitForURL('**/timetable', T); await page.getByRole('heading', { name: 'Monday' }).waitFor(T);
  const week = await page.locator('main.content').innerText();
  check('Student: weekly timetable with rooms, instructors and weekend free state', ['Monday', 'Friday'].every(d => week.includes(d)) && /Room B-101/.test(week) && /Dr\. Omar Siddiqui/.test(week) && /Weekend: no classes/.test(week));
  await page.getByRole('button', { name: 'Daily' }).click(); await page.getByRole('tab', { name: /^Sat/ }).click();
  check('Student: daily timetable free-day state', await visible(page.getByText('No classes are scheduled for this day.')));

  await side(page, 'Attendance').click(); await page.waitForURL('**/attendance', T); await page.getByRole('heading', { name: 'Attendance history' }).waitFor(T);
  check('Student: attendance shows overall ring, per-course bars, breakdown and history', await page.getByRole('img', { name: /Overall attendance/ }).count() === 1 && await page.getByRole('progressbar').count() >= 5 && /excused/i.test(await page.locator('main.content').innerText()));
  await page.getByLabel('Filter by status').selectOption('absent');
  check('Student: attendance history filter', (await page.locator('tbody tr').allInnerTexts()).every(t => /absent/i.test(t)));

  await side(page, 'Results').click(); await page.waitForURL('**/results', T); await page.getByText(/Semester GPA/).waitFor(T);
  const rs = await page.locator('main.content').innerText();
  check('Student: results show GPA, grades, weights; the unpublished English midterm is hidden', /Semester GPA/.test(rs) && /Midterm Exam/.test(rs) && !/HU-101[\s\S]{0,800}Midterm Exam[\s\S]{0,200}English/.test(rs) && (rs.match(/Midterm Exam/g) || []).length === 4);

  await side(page, 'Assignments').click(); await page.waitForURL('**/assignments', T); await page.getByText('Assignment 2: Functions').waitFor(T);
  const card = page.locator('section.card', { hasText: 'Assignment 2: Functions' });
  await card.getByRole('button', { name: 'Submit work' }).click(); await card.getByRole('button', { name: 'Submit', exact: true }).click();
  check('Student: empty submission is rejected', await visible(card.getByRole('alert')));
  await card.locator('textarea').fill('Answer written by the e2e test.'); await card.getByRole('button', { name: 'Submit', exact: true }).click();
  check('Student: submission succeeds with a confirmation toast', await toast(page, /submitted/i));
  await page.getByRole('tab', { name: 'Submitted' }).click();
  check('Student: submitted assignment moves to the Submitted tab', await visible(page.getByRole('heading', { name: 'Assignment 2: Functions' })));

  await side(page, 'Calendar & exams').click(); await page.waitForURL('**/calendar', T); await page.getByText('Upcoming examinations').waitFor(T);
  check('Student: calendar lists upcoming exams and academic dates', /Midterm/.test(await page.locator('main.content').innerText()) && await visible(page.getByText(/SAMPLE: Last date to withdraw/)));

  await side(page, 'Notifications').click(); await page.waitForURL('**/notifications', T); await page.getByRole('tab', { name: /Announcements/ }).waitFor(T);
  const before = await page.getByRole('button', { name: 'Mark read' }).count();
  await page.getByRole('button', { name: 'Mark read' }).first().click();
  check('Student: mark one announcement as read lowers the unread count', await page.waitForFunction(n => [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Mark read').length === n, before - 1, { timeout: 6000 }).then(() => true).catch(() => false));
  await page.getByRole('button', { name: 'Mark all as read' }).click();
  check('Student: mark all as read', await toast(page, /marked as read/i) && await page.waitForFunction(() => ![...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Mark read'), null, { timeout: 6000 }).then(() => true).catch(() => false));
  await page.getByRole('tab', { name: /Deadlines/ }).click(); check('Student: deadlines tab lists upcoming assignments', await visible(page.getByText(/Problem Set 2/)));

  await side(page, 'Profile').click(); await page.waitForURL('**/profile', T); await page.getByText('My profile').first().waitFor(T);
  check('Student: profile locks identity fields and only allows a phone number edit', await page.getByLabel('Phone number').count() === 1 && await page.getByLabel('Full name').count() === 0 && /GU-SAMPLE-001/.test(await page.locator('main.content').innerText()));
  await page.getByLabel('Phone number').fill('+92 300 7654321'); await page.getByRole('button', { name: 'Save changes' }).click();
  check('Student: phone update saves with a toast', await toast(page, /Profile updated/));
  await page.getByRole('button', { name: 'Change password' }).click(); await field(page, 'pw').fill('ShortOne1'); await field(page, 'pw2').fill('ShortOne1'); await dlg(page).getByRole('button', { name: 'Update password' }).click();
  check('Student: change-password dialog validates length', await visible(dlg(page).getByText('Use at least 12 characters.')));
  await field(page, 'pw').fill('LongEnough#12345'); await field(page, 'pw2').fill('Different#12345'); await dlg(page).getByRole('button', { name: 'Update password' }).click();
  check('Student: change-password dialog validates confirmation', await visible(dlg(page).getByText('The passwords do not match.')));
  await page.keyboard.press('Escape'); check('Student: dialog closes with Escape', await dlg(page).count() === 0);

  for (const p of ['/admin/students', '/teach/attendance', '/admin/sample-accounts']) { await page.goto(BASE + p); await page.waitForTimeout(700); if (new URL(page.url()).pathname !== '/') { check(`Student: blocked from ${p}`, false, page.url()); } }
  check('Student: blocked from admin and teacher pages (redirected home)', new URL(page.url()).pathname === '/');
  await logout(page); await page.goto(BASE + '/results'); await page.waitForURL('**/login', T);
  check('Student: logout works and protected routes redirect again', true);
  await ctx.close();
}

// =============================================================== TEACHER
const markDate = '2026-01-07';
{
  const { ctx, page } = await open();
  await login(page, 'teacher', U.teacher);
  check('Teacher: dedicated dashboard greeting', /Dr\. Omar Siddiqui/.test(await page.locator('main.content h1').innerText()));
  await page.getByText('Assigned courses').waitFor(T);
  const td = (await page.locator('main.content').innerText()).replace(/\n+/g, ' ');
  check('Teacher: dashboard shows courses, students, attendance tasks, grading queue, deadlines', /Assigned courses\s*2/.test(td) && /Enrolled students\s*8/.test(td) && /Attendance tasks/.test(td) && /Needs grading/.test(td) && /Upcoming deadlines/.test(td));
  const nav = (await page.getByRole('navigation', { name: 'Main' }).innerText()).replace(/\n+/g, '|');
  check('Teacher: sidebar shows only teacher sections', ['Attendance', 'Marks & results', 'Assignments', 'Materials', 'Announcements', 'My courses'].every(s => nav.includes(s)) && !/Students|Teachers|Sample accounts|Activity log|Enrollments/.test(nav));

  // ---- attendance with direct buttons
  await side(page, 'Attendance').click(); await page.waitForURL('**/teach/attendance', T);
  await page.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' }); await page.getByLabel('Class date').fill(markDate);
  await page.getByRole('group', { name: 'Attendance status for Hira Malik' }).waitFor(T);
  const grp = n => page.getByRole('group', { name: `Attendance status for ${n}` });
  check('Teacher attendance: each student has Present / Late / Absent / Excused buttons (not a dropdown)', (await grp('Hira Malik').getByRole('button').allInnerTexts()).map(s => s.trim()).join(',') === 'Present,Late,Absent,Leave' && await page.locator('main.content select').count() === 1);
  const save = page.getByRole('button', { name: /Save attendance|Update attendance/ });
  check('Teacher attendance: Save is disabled until every student has a status', await save.isDisabled());
  await page.getByRole('button', { name: 'Mark all present' }).click();
  check('Teacher attendance: "Mark all present" selects everyone and enables Save', await grp('Ali Raza').getByRole('button', { name: 'Present' }).getAttribute('aria-pressed') === 'true' && await save.isEnabled());
  await grp('Hira Malik').getByRole('button', { name: 'Absent' }).click(); await grp('Bilal Ahmed').getByRole('button', { name: 'Leave' }).click(); await grp('Zainab Farooq').getByRole('button', { name: 'Late' }).click();
  check('Teacher attendance: selected status has a clear pressed state', await grp('Hira Malik').getByRole('button', { name: 'Absent' }).getAttribute('aria-pressed') === 'true' && await grp('Hira Malik').getByRole('button', { name: 'Present' }).getAttribute('aria-pressed') === 'false');
  await save.click(); check('Teacher attendance: save shows a success toast', await toast(page, /Attendance saved for 8 students/));
  await page.reload(); await grp('Hira Malik').waitFor(T);
  check('Teacher attendance: saved sheet reloads with the same statuses (edit mode, no duplicates)', await grp('Hira Malik').getByRole('button', { name: 'Absent' }).getAttribute('aria-pressed') === 'true' && await grp('Bilal Ahmed').getByRole('button', { name: 'Leave' }).getAttribute('aria-pressed') === 'true' && await visible(page.getByText(/already saved/)));
  await grp('Hira Malik').getByRole('button', { name: 'Present' }).click(); await page.getByRole('button', { name: 'Update attendance' }).click();
  check('Teacher attendance: an authorised correction saves', await toast(page, /Attendance saved/));
  await page.getByLabel('Class date').fill('2999-01-01'); // browsers clamp via max; the server also rejects it
  check('Teacher attendance: other teachers\' courses are not offered', !(await page.getByLabel('Course', { exact: true }).innerText()).includes('MT-102'));

  // ---- marks entry
  await side(page, 'Marks & results').click(); await page.waitForURL('**/teach/marks', T);
  await page.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' });
  await page.getByLabel('Assessment', { exact: true }).selectOption({ label: '＋ New assessment…' });
  await page.locator('[data-field=assessment]').fill(`Quiz ${stamp}`); await page.locator('[data-field=max]').fill('20'); await page.locator('[data-field=weight]').fill('5');
  const mk = n => page.getByLabel(`Marks for ${n}`);
  await mk('Hira Malik').fill('25');
  check('Teacher marks: marks above the maximum are flagged and block saving', await visible(page.getByText('Max 20').first()) && await page.getByRole('button', { name: 'Save marks' }).isDisabled());
  await mk('Hira Malik').fill('18'); await mk('Bilal Ahmed').fill('15.5');
  check('Teacher marks: valid marks enable Save', await page.getByRole('button', { name: 'Save marks' }).isEnabled());
  await page.getByRole('button', { name: 'Save marks' }).click(); check('Teacher marks: saved as a draft with a toast', await toast(page, /not visible to students until published/));
  check('Teacher marks: the new assessment is listed as a draft', await visible(page.getByText('Draft (hidden from students)')));
  await page.getByRole('button', { name: 'Publish to students' }).click(); check('Teacher marks: publish confirms', await toast(page, /Published to 2 students/));
  await ctx.close();
}
{ // the student sees what the teacher published and attendance the teacher saved
  const { ctx, page } = await open(); await login(page, 'student');
  await go(page, '/results'); await page.getByText(/Semester GPA/).waitFor(T);
  check('Cross-role: published quiz is visible to the student', /Quiz [A-Z0-9]+/.test(await page.locator('main.content').innerText()) && await visible(page.getByText('18', { exact: false }).first()));
  await go(page, '/attendance'); await page.getByRole('heading', { name: 'Attendance history' }).waitFor(T);
  check('Cross-role: teacher-saved attendance appears in the student history', await visible(page.locator('tbody tr', { hasText: 'Jan 7, 2026' }).first()));
  await ctx.close();
}
{
  const { ctx, page } = await open(); await login(page, 'teacher', U.teacher);
  await go(page, '/teach/marks'); await page.getByLabel('Course', { exact: true }).selectOption({ label: 'CS-101 · Programming Fundamentals' });
  await page.getByLabel('Assessment', { exact: true }).selectOption({ index: 1 }).catch(() => {});
  const label = await page.getByLabel('Assessment', { exact: true }).locator('option').allInnerTexts(); const opt = label.find(l => /Quiz [A-Z0-9]+/.test(l));
  await page.getByLabel('Assessment', { exact: true }).selectOption({ label: opt });
  await page.getByRole('button', { name: 'Unpublish' }).click(); await dlg(page).getByRole('button', { name: 'Unpublish' }).click();
  check('Teacher marks: unpublish asks for confirmation and hides the marks', await toast(page, /Unpublished/));

  // ---- assignments: create, then review submissions
  await side(page, 'Assignments').click(); await page.waitForURL('**/teach/assignments', T);
  await page.getByRole('button', { name: 'Add assignment' }).click();
  await dlg(page).getByRole('button', { name: 'Add assignment' }).click();
  check('Teacher assignments: the form validates required fields', await visible(dlg(page).getByText('Course is required.')));
  await field(page, 'course_id').selectOption({ label: 'CS-102 · Introduction to Computing' }); await field(page, 'title').fill(`E2E Assignment ${stamp}`); await field(page, 'max_marks').fill('25');
  await field(page, 'due_at').fill(new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 16)); await field(page, 'description').fill('Written by the e2e test.');
  await dlg(page).getByRole('button', { name: 'Add assignment' }).click(); check('Teacher assignments: create succeeds', await toast(page, /Assignment added/));
  await page.getByRole('tab', { name: 'Student submissions' }).click(); await page.getByText('Needs grading').first().waitFor(T);
  const sub = page.locator('section.card', { hasText: 'Assignment 1: Variables' }).first();
  const subCard = page.locator('section.card').filter({ has: page.getByLabel(/^Marks for Bilal Ahmed/) }).first();
  await subCard.getByLabel(/^Marks for Bilal Ahmed/).fill('99'); await subCard.getByRole('button', { name: 'Save grade' }).click();
  check('Teacher submissions: marks above the assignment maximum are rejected', await visible(subCard.getByText(/cannot exceed the maximum/)));
  await subCard.getByLabel(/^Marks for Bilal Ahmed/).fill('14'); await subCard.getByLabel(/^Feedback for Bilal Ahmed/).fill('Good effort.'); await subCard.getByRole('button', { name: 'Save grade' }).click();
  check('Teacher submissions: grading with feedback saves', await toast(page, /Grade saved for Bilal Ahmed/));
  void sub;

  // ---- materials and announcements
  await side(page, 'Materials').click(); await page.waitForURL('**/teach/materials', T);
  await page.getByRole('button', { name: 'Upload material' }).first().click(); await dlg(page).getByRole('button', { name: 'Upload' }).click();
  check('Teacher materials: upload form validates', await visible(dlg(page).getByText('Course is required.')));
  await field(page, 'course_id').selectOption({ label: 'CS-101 · Programming Fundamentals' }); await field(page, 'title').fill(`E2E handout ${stamp}`);
  await field(page, 'file').setInputFiles({ name: 'handout.txt', mimeType: 'text/plain', buffer: Buffer.from('E2E handout contents') }); await dlg(page).getByRole('button', { name: 'Upload' }).click();
  check('Teacher materials: upload succeeds', await toast(page, /Material uploaded/));
  const row = page.getByRole('row', { name: new RegExp(`E2E handout ${stamp}`) });
  await row.getByRole('button', { name: 'Delete material' }).click(); check('Teacher materials: delete asks for confirmation', await visible(dlg(page).getByText(/Delete this material/)));
  await dlg(page).getByRole('button', { name: 'Delete' }).click(); check('Teacher materials: delete succeeds', await toast(page, /Material deleted/));

  await side(page, 'Announcements').click(); await page.waitForURL('**/teach/announcements', T);
  await page.getByRole('button', { name: 'New announcement' }).click(); await field(page, 'title').fill(`E2E notice ${stamp}`); await field(page, 'body').fill('Body from the e2e test.');
  check('Teacher announcements: teachers can only target their own courses (no campus-wide option)', !(await field(page, 'audience').innerText()).includes('Whole campus'));
  await field(page, 'audience').selectOption({ label: 'CS-101 · Programming Fundamentals' }); await dlg(page).getByRole('button', { name: 'New announcement' }).click();
  check('Teacher announcements: publish succeeds', await toast(page, /Announcement added/));
  await ctx.close();
}

// =============================================================== ADMIN
const roll = `E2E-${stamp}`, course = `E2E-${stamp.slice(-4)}`;
let createdLogin = null;
{
  const { ctx, page } = await open();
  await login(page, 'admin');
  await page.getByText('Total students').waitFor(T);
  const ad = (await page.locator('main.content').innerText()).replace(/\n+/g, ' ');
  check('Admin: dashboard totals, attendance overview, pending tasks, enrolment charts', /Total students\s*8/.test(ad) && /Total teachers\s*3/.test(ad) && /Total courses\s*5/.test(ad) && /Attendance overview/.test(ad) && /Pending tasks/.test(ad) && await page.getByRole('img', { name: /Daily attendance percentage/ }).count() === 1 && /Enrolment by course/.test(ad));
  const nav = (await page.getByRole('navigation', { name: 'Main' }).innerText()).replace(/\n+/g, '|');
  check('Admin: sidebar has People / Academics / Campus management sections', ['Students', 'Teachers', 'Sample accounts', 'Courses', 'Enrollments', 'Timetable', 'Attendance', 'Marks & results', 'Assignments', 'Materials', 'Announcements', 'Calendar & exams', 'Activity log'].every(s => nav.includes(s)));

  // ---- students: add / validate / edit / delete
  await side(page, 'Students').click(); await page.waitForURL('**/admin/students', T); await page.getByText('GU-SAMPLE-001').waitFor(T);
  await page.getByRole('button', { name: 'Register student' }).click(); await dlg(page).getByRole('button', { name: 'Register student' }).click();
  check('Admin students: the form validates required fields', await visible(dlg(page).getByText('Roll number is required.')));
  await field(page, 'roll_number').fill(roll); await field(page, 'full_name').fill('E2E Genuine Student'); await field(page, 'email').fill(`e2e.${stamp.toLowerCase()}@${D}`); await field(page, 'password').fill('short');
  await dlg(page).getByRole('button', { name: 'Register student' }).click(); check('Admin students: weak passwords are rejected', await visible(dlg(page).getByText('Use at least 12 characters.')));
  await field(page, 'password').fill('E2eStudent#2024'); await field(page, 'program').fill('BS Software Engineering'); await dlg(page).getByRole('button', { name: 'Register student' }).click();
  check('Admin students: create succeeds', await toast(page, /Student added/));
  await page.getByPlaceholder('Search students…').fill(roll);
  const srow = page.getByRole('row', { name: new RegExp(roll) }); check('Admin students: search finds the new student and they are NOT marked sample', await visible(srow) && !(await srow.innerText()).includes('SAMPLE'));
  await srow.getByRole('button', { name: 'Edit student' }).click(); await field(page, 'semester').fill('3'); await dlg(page).getByRole('button', { name: 'Save changes' }).click(); check('Admin students: edit succeeds', await toast(page, /Student updated/));
  createdLogin = { id: roll, pw: 'E2eStudent#2024' };

  // ---- courses + enrollments
  await side(page, 'Courses').click(); await page.waitForURL('**/admin/courses', T); await page.getByText('CS-101').first().waitFor(T);
  await page.getByRole('button', { name: 'Add course' }).click(); await field(page, 'code').fill('CS-101'); await field(page, 'title').fill('Duplicate'); await field(page, 'credit_hours').fill('3'); await dlg(page).getByRole('button', { name: 'Add course' }).click();
  check('Admin courses: a duplicate course code is rejected with a message', await visible(dlg(page).getByRole('alert').filter({ hasText: /duplicate|already/i })));
  await field(page, 'code').fill(course); await field(page, 'title').fill(`E2E Course ${stamp}`); await field(page, 'credit_hours').fill('2');
  await field(page, 'teacher_id').selectOption({ label: 'Dr. Farah Nadeem' }); await dlg(page).getByRole('button', { name: 'Add course' }).click(); check('Admin courses: create with an instructor succeeds', await toast(page, /Course added/));
  const crow = page.getByRole('row', { name: new RegExp(course) }); check('Admin courses: the instructor is shown in the table', /Dr\. Farah Nadeem/.test(await crow.innerText()));
  await crow.getByRole('button', { name: 'Edit course' }).click(); await field(page, 'credit_hours').fill('4'); await dlg(page).getByRole('button', { name: 'Save changes' }).click(); check('Admin courses: edit succeeds', await toast(page, /Course updated/));

  await side(page, 'Enrollments').click(); await page.waitForURL('**/admin/enrollments', T);
  await page.getByLabel('Course', { exact: true }).selectOption({ label: `${course} · E2E Course ${stamp}` });
  await page.getByLabel('Student to enrol').selectOption({ label: `${roll} · E2E Genuine Student` }); await page.getByRole('button', { name: 'Enrol student' }).click();
  check('Admin enrollments: enrolling a student works', await toast(page, /Student enrolled/) && await visible(page.getByRole('row', { name: new RegExp(roll) })));
  await page.getByRole('row', { name: new RegExp(roll) }).getByRole('button', { name: 'Remove' }).click(); await dlg(page).getByRole('button', { name: 'Remove' }).click();
  check('Admin enrollments: removing a student asks for confirmation and works', await toast(page, /removed from the course/));
  await page.getByLabel('Student to enrol').selectOption({ label: `${roll} · E2E Genuine Student` }); await page.getByRole('button', { name: 'Enrol student' }).click(); await toast(page, /Student enrolled/);

  // ---- timetable
  await side(page, 'Timetable').click(); await page.waitForURL('**/admin/timetable', T); await page.getByRole('button', { name: 'Add class slot' }).click();
  await field(page, 'course_id').selectOption({ label: `${course} · E2E Course ${stamp}` }); await field(page, 'day_of_week').selectOption('6'); await field(page, 'start_time').fill('13:00'); await field(page, 'end_time').fill('12:00'); await field(page, 'room').fill('E2E-ROOM');
  await dlg(page).getByRole('button', { name: 'Add class slot' }).click(); check('Admin timetable: end time before start time is rejected', await visible(dlg(page).getByText('End time must be after the start time.')));
  await field(page, 'end_time').fill('14:00'); await dlg(page).getByRole('button', { name: 'Add class slot' }).click(); check('Admin timetable: valid slot saves', await toast(page, /Class slot added/));

  // ---- calendar and exams
  await side(page, 'Calendar & exams').click(); await page.waitForURL('**/admin/calendar', T);
  await page.getByRole('button', { name: 'Add calendar event' }).click(); await field(page, 'title').fill(`E2E holiday ${stamp}`); await field(page, 'category').selectOption('holiday'); await field(page, 'event_date').fill('2099-05-10'); await field(page, 'end_date').fill('2099-05-01');
  await dlg(page).getByRole('button', { name: 'Add calendar event' }).click(); check('Admin calendar: an end date before the start date is rejected', await visible(dlg(page).getByText(/cannot be before the start date/)));
  await field(page, 'end_date').fill('2099-05-12'); await dlg(page).getByRole('button', { name: 'Add calendar event' }).click(); check('Admin calendar: event saves', await toast(page, /Calendar event added/));
  await page.getByRole('tab', { name: 'Exam schedule' }).click(); await page.getByRole('button', { name: 'Schedule exam' }).click();
  await field(page, 'course_id').selectOption({ label: 'CS-101 · Programming Fundamentals' }); await field(page, 'title').fill(`E2E exam ${stamp}`); await field(page, 'exam_date').fill('2099-05-11'); await field(page, 'start_time').fill('10:00'); await field(page, 'end_time').fill('11:30'); await field(page, 'exam_type').selectOption('quiz'); await field(page, 'room').fill('Hall-9');
  await dlg(page).getByRole('button', { name: 'Schedule exam' }).click(); check('Admin calendar: exam saves', await toast(page, /Exam added/));

  // ---- shared staff tools also work for admin
  await side(page, 'Announcements').click(); await page.waitForURL('**/admin/announcements', T); await page.getByRole('button', { name: 'New announcement' }).click();
  await field(page, 'title').fill(`E2E campus notice ${stamp}`); await field(page, 'body').fill('Campus-wide e2e notice.'); await field(page, 'audience').selectOption({ label: 'Whole campus (all students)' });
  await field(page, 'publish_at').fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 16)); await dlg(page).getByRole('button', { name: 'New announcement' }).click();
  check('Admin announcements: a scheduled campus announcement saves', await toast(page, /Announcement added/) && await visible(page.getByRole('row', { name: new RegExp(`E2E campus notice ${stamp}`) }).getByText('Scheduled')));
  await side(page, 'Marks & results').click(); await page.waitForURL('**/admin/marks', T); check('Admin: marks tool available', await visible(page.getByLabel('Course', { exact: true })));
  await side(page, 'Attendance').click(); await page.waitForURL('**/admin/attendance', T); check('Admin: attendance tool available', await visible(page.getByLabel('Class date')));
  await ctx.close();
}

// ---- everything the admin created is visible/behaves correctly for the new student and the existing one
{
  const { ctx, page } = await open(); await login(page, 'student', U.student);
  await go(page, '/calendar'); await page.getByText('Upcoming examinations').waitFor(T);
  const cal = await page.locator('main.content').innerText();
  check('Cross-role: the admin\'s calendar event and exam reach students', cal.includes(`E2E holiday ${stamp}`) && cal.includes(`E2E exam ${stamp}`));
  await go(page, '/notifications'); check('Cross-role: a scheduled announcement is NOT shown to students before its time', !(await page.locator('main.content').innerText()).includes(`E2E campus notice ${stamp}`));
  await ctx.close();
  const n = await open(); await login(n.page, 'student', createdLogin);
  await n.page.getByText('Total courses').waitFor(T);
  check('Cross-role: the newly registered student can sign in with the roll number and sees the course admin enrolled them in', /Total courses\s*1/.test((await n.page.locator('main.content').innerText()).replace(/\n+/g, ' ')));
  await go(n.page, '/timetable'); await n.page.getByRole('button', { name: 'Daily' }).click(); await n.page.getByRole('tab', { name: /^Sat/ }).click();
  check('Cross-role: the timetable slot the admin added shows for the new student', await visible(n.page.getByText(`E2E Course ${stamp}`).first()));
  await n.ctx.close();
}

// =============================================================== SAMPLE ACCOUNTS (admin)
{
  const { ctx, page } = await open(); await login(page, 'admin');
  await go(page, '/admin/sample-accounts'); await page.getByText('GU-SAMPLE-001').waitFor(T);
  check('Sample accounts: lists flagged accounts with SAMPLE badges, search and filters', await page.getByText('SAMPLE', { exact: true }).count() >= 10 && await page.getByLabel('Filter by role').count() === 1 && await page.getByLabel('Filter by status').count() === 1);
  await page.getByPlaceholder('Search sample accounts…').fill('hira'); check('Sample accounts: search narrows the list', await page.getByRole('row').filter({ hasText: 'Hira Malik' }).count() === 1 && await page.getByRole('row').filter({ hasText: 'Ali Raza' }).count() === 0);
  await page.getByPlaceholder('Search sample accounts…').fill('');
  check('Sample accounts: the genuine student created earlier is not listed', await page.getByText(roll).count() === 0);
  await page.getByRole('button', { name: 'Add sample account' }).click(); await field(page, 'role').selectOption('student'); await field(page, 'full_name').fill('Layla Test'); await dlg(page).getByRole('button', { name: 'Create account' }).click();
  const pw = await dlg(page).getByTestId('cred-password').innerText(); const who = await dlg(page).getByTestId('cred-login').innerText();
  check('Sample accounts: creation shows the generated login and a one-time password', /^GU-SAMPLE-\d{3}$/.test(who) && pw.length >= 14);
  await dlg(page).getByRole('button', { name: /I have saved/ }).click();
  const lctx = await open(); await login(lctx.page, 'student', { id: who, pw });
  check('Sample accounts: the new sample account is a real working login', /Good (morning|afternoon|evening), Layla/.test(await lctx.page.locator('main.content h1').innerText())); await lctx.ctx.close();
  await page.getByPlaceholder('Search sample accounts…').fill('Layla');
  const lrow = page.getByRole('row').filter({ hasText: 'Layla Test' });
  await lrow.getByRole('switch').click({ force: true }); check('Sample accounts: deactivate toggle works', await toast(page, /deactivated/i));
  const blocked = await open(); await blocked.page.goto(BASE + '/login'); await blocked.page.getByLabel('Roll number or staff email', { exact: true }).fill(who); await blocked.page.getByLabel('Password', { exact: true }).fill(pw); await blocked.page.getByRole('button', { name: /sign in/i }).click();
  check('Sample accounts: a deactivated account cannot sign in', await toastErr(blocked.page, /Invalid roll number or password/)); await blocked.ctx.close();
  await lrow.getByRole('switch').click({ force: true }); check('Sample accounts: reactivate works', await toast(page, /activated/i));
  await lrow.getByRole('button', { name: 'Edit Layla Test' }).click(); await field(page, 'program').fill('BS Data Science'); await dlg(page).getByRole('button', { name: 'Save changes' }).click(); check('Sample accounts: edit works', await toast(page, /Sample account updated/));
  await lrow.getByRole('button', { name: 'Delete Layla Test' }).click(); check('Sample accounts: delete asks for confirmation', await visible(dlg(page).getByText(/Delete Layla Test\?/)));
  await dlg(page).getByRole('button', { name: 'Delete account' }).click(); check('Sample accounts: delete works', await toast(page, /Sample account deleted/) && await page.getByText('Layla Test').count() === 0);
  await page.getByPlaceholder('Search sample accounts…').fill('Sara');
  check('Sample accounts: the signed-in administrator cannot delete themselves', await page.getByRole('button', { name: 'Delete Sara Imran' }).isDisabled());
  await page.getByPlaceholder('Search sample accounts…').fill('');
  await page.getByRole('button', { name: 'Remove all sample accounts' }).click();
  const confirmBtn = dlg(page).getByRole('button', { name: 'Remove all sample accounts' });
  check('Sample accounts: "remove all" needs the typed phrase', await confirmBtn.isDisabled());
  await dlg(page).getByLabel('Type REMOVE SAMPLE ACCOUNTS to confirm').fill('REMOVE SAMPLE ACCOUNTS'); check('Sample accounts: typing the phrase enables the destructive button', await confirmBtn.isEnabled());
  await dlg(page).getByRole('button', { name: 'Cancel' }).click(); check('Sample accounts: cancelling leaves every account in place', await page.getByText('GU-SAMPLE-001').count() >= 1);

  await go(page, '/admin/activity'); await page.getByText(/sample account/i).first().waitFor(T);
  const log = await page.locator('main.content').innerText();
  check('Activity log: administrative changes are recorded (accounts, courses, timetable, announcements)', /created sample account/i.test(log) && /deleted sample account/i.test(log) && /created courses/i.test(log) && /scheduled announcement|published announcement/i.test(log));
  await page.getByLabel('Filter by type').selectOption('sample account'); check('Activity log: filter by record type', (await page.locator('tbody tr').count()) >= 3);
  await ctx.close();
}

// =============================================================== RESPONSIVE + DIALOG SWEEP
const SWEEP = { student: ['/', '/courses', '/timetable', '/attendance', '/results', '/assignments', '/calendar', '/notifications', '/profile'], teacher: ['/', '/courses', '/timetable', '/teach/attendance', '/teach/marks', '/teach/assignments', '/teach/materials', '/teach/announcements', '/profile'], admin: ['/', '/admin/students', '/admin/teachers', '/admin/sample-accounts', '/admin/courses', '/admin/enrollments', '/admin/timetable', '/admin/attendance', '/admin/marks', '/admin/assignments', '/admin/announcements', '/admin/calendar', '/admin/activity'] };
for (const [w, h, label] of [[390, 844, 'mobile'], [820, 1100, 'tablet'], [1366, 820, 'desktop']]) {
  for (const role of Object.keys(SWEEP)) {
    const { ctx, page } = await open(w, h); await login(page, role);
    const bad = [];
    for (const p of SWEEP[role]) { await go(page, p); await page.waitForTimeout(250); if (await overflow(page)) bad.push(p); }
    check(`Responsive ${label} (${w}px) ${role}: no horizontal overflow on ${SWEEP[role].length} pages`, bad.length === 0, bad.join(','));
    if (label === 'mobile') {
      await go(page, '/'); await page.getByRole('button', { name: 'Open menu' }).click();
      const open1 = await visible(page.getByRole('button', { name: /Log out/ })); await page.getByRole('button', { name: 'Close menu' }).first().click();
      check(`Responsive mobile ${role}: the navigation drawer opens and closes`, open1);
      if (role === 'admin') { await go(page, '/admin/students'); await page.getByRole('button', { name: 'Register student' }).click(); const box = await dlg(page).boundingBox(); check('Responsive mobile admin: the form dialog fits the screen', !!box && box.x >= 0 && box.x + box.width <= 390 + 1 && !(await overflow(page))); }
    }
    await ctx.close();
  }
}

const relevant = errors.filter(e => !/status of (400|401|403|404|409|413|422)/.test(e));
check('Browser console: no unexpected errors across all flows', relevant.length === 0, relevant.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter(r => !r.ok);
fs.writeFileSync(SHOTS + 'ui-test-results.json', JSON.stringify({ run: new Date().toISOString(), target: BASE, passed: results.length - failed.length, total: results.length, results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed`); process.exit(failed.length ? 1 : 0);
