// Builds submission/GU_Tech_LMS_Project_Report.pdf from the real screenshots and recorded test results.
//   node make-report.mjs   (needs submission/screenshots/*.png and ui-test-results.json; TREE=<file with the folder tree>)
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const root = new URL('../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const shots = root + 'submission/screenshots/';
const res = JSON.parse(fs.readFileSync(shots + 'ui-test-results.json', 'utf8'));
const tree = fs.readFileSync(process.env.TREE, 'utf8');
const img = (f, cap, w = '100%') => `<figure><img style="width:${w}" src="data:image/png;base64,${fs.readFileSync(shots + f).toString('base64')}"><figcaption>${cap}</figcaption></figure>`;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const li = a => `<ul>${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const date = new Date(res.run).toISOString().slice(0, 10);
const passed = res.passed === res.total;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:A4;margin:18mm 16mm}body{font:11pt/1.5 'Segoe UI',Arial,sans-serif;color:#211a1c}h1{font-size:22pt;color:#7a1f2b;margin:0 0 6pt}h2{font-size:15pt;color:#7a1f2b;border-bottom:2px solid #7a1f2b;padding-bottom:3pt;margin:20pt 0 8pt;break-after:avoid}h3{font-size:12pt;margin:12pt 0 4pt;break-after:avoid}
.cover{height:240mm;display:flex;flex-direction:column;justify-content:center;border-left:10px solid #7a1f2b;padding-left:18mm;break-after:page}.cover h1{font-size:32pt}.cover p{margin:4pt 0;font-size:12pt}
table{border-collapse:collapse;width:100%;font-size:9.5pt;margin:6pt 0}th,td{border:1px solid #d9d0cd;padding:4pt 6pt;text-align:left;vertical-align:top}th{background:#f7e3e5}
figure{margin:8pt 0;break-inside:avoid;text-align:center}figure img{border:1px solid #d9d0cd;border-radius:4pt}figcaption{font-size:9pt;color:#766c6f;margin-top:3pt}
pre{background:#f6f2f0;border:1px solid #e9e2e0;padding:8pt;font-size:8pt;line-height:1.25;white-space:pre;break-inside:avoid}code{background:#f6f2f0;padding:0 3pt;border-radius:3pt}
.note{background:#fff4d6;border:1px solid #f0d58a;padding:7pt 10pt;border-radius:5pt;margin:8pt 0}.ok{color:#1f6b3a;font-weight:700}.no{color:#b42318;font-weight:700}.two{display:flex;gap:10pt;align-items:flex-start}.two figure{flex:1}.three{display:flex;gap:8pt;align-items:flex-start}.three figure{flex:1}
</style></head><body>
<section class="cover"><h1>GU Tech Student LMS Portal</h1><p style="font-size:15pt;color:#7a1f2b">Learning Management System: Project Report</p>
<p>Ghazali University, School of Technology</p><p>Prepared: ${date}</p><p>Prepared by: Hamza Advani</p>
<div class="note" style="margin-top:24pt;max-width:140mm"><b>Verification statement.</b> The application is written for the real Supabase project <code>czvqvnhrlorgeipykrwg</code>, but that project could not be accessed. Every functional test in this report ran against a <b>local fixtures database</b> (a development-only stand-in with sample data). Real Supabase authentication, row-level security and the database migrations are <b>not verified</b>. The portal at gutech-lms-xi.vercel.app still runs the <b>previous</b> version; this version has not been deployed.</div></section>

<h2>1. Project title and overview</h2><p>The GU Tech Student LMS Portal is a private web application for Ghazali University School of Technology. Students sign in with their roll number and see their own courses, timetable, attendance, published results, assignments and notifications. Teachers manage attendance, marks, assignments and materials for their courses. Administrators manage people, courses, enrolments, the timetable, announcements, the academic calendar and exams, fictional sample accounts, and review an activity log. Every dashboard figure is computed from stored records.</p>
<h2>2. Problem statement</h2><p>Academic information is usually scattered across notice boards, spreadsheets and chat groups. Staff re-enter the same attendance and marks in several places and students cannot easily check their own standing, for example their attendance percentage against an eligibility target. A single secure portal with role-based access removes the duplication and gives each person a private, current view.</p>
<h2>3. Objectives</h2>${li(['Sign users in securely (roll number for students, email for staff) with role-based access control.', 'Give students, teachers and administrators dashboards that show real, role-specific information.', 'Provide fast, error-resistant workflows: direct attendance buttons, validated marks entry with draft-then-publish, graded submissions.', 'Let an administrator create fictional sample accounts that are real logins but can be listed and removed without touching genuine records.', 'Keep production strictly separate from test fixtures: no fake data in the production path.', 'Be responsive from phone to desktop with clear loading, empty, error and success states.'])}

<h2>4. System features</h2>${li(['<b>Student:</b> dashboard, courses with progress, weekly and daily timetable, attendance (including how many classes are needed to reach 75%), published results with grades and GPA, assignments with submission and feedback, notifications with read/unread, academic calendar and exam schedule, profile.', '<b>Teacher:</b> dashboard (schedule, attendance tasks, grading queue), attendance marking, marks entry with draft and publish, assignments, submission review and grading, materials, announcements for own courses, per-course analytics.', '<b>Administrator:</b> dashboard with statistics and charts, students, teachers, courses, enrolments, timetable, attendance, marks, assignments, materials, scheduled announcements, calendar and exams, sample accounts, activity log.', '<b>Platform:</b> skeleton loaders, toasts, confirmation dialogs, validation, reduced-motion support, responsive tables that become cards on phones, private (<code>noindex</code>) portal.'])}

<h2>5. Brand identity and login</h2><p>A new GU Tech emblem (university gateway arch with a "G" monogram) and a maroon, white, warm-grey and charcoal palette are used on the login page, sidebar, loading screen, favicon and app icons. It is a newly designed portal mark, <b>not the university's official registered logo</b>; an official logo can replace it by adding one file. The login page has a two-column composition on desktop and a clean single column on mobile. It contains no demo panel and no credential shortcuts.</p>
<div class="two">${img('login-desktop.png', 'Figure 1: Login (desktop)')}${img('login-mobile.png', 'Figure 2: Login (mobile)', '78%')}</div>

<h2>6. Student module</h2>
${img('student-home-desktop.png', 'Figure 3: Student dashboard: profile, classes today, attendance, next class, timetable, announcements, deadlines, activity')}
<div class="two">${img('student-home-mobile.png', 'Figure 4: Student dashboard (mobile)', '88%')}${img('action-mobile-menu.png', 'Figure 5: Mobile navigation drawer', '88%')}</div>
${img('student-courses-desktop.png', 'Figure 6: Courses with coursework and assessment progress')}${img('student-attendance-desktop.png', 'Figure 7: Attendance ring, per-course bars and history with filters')}${img('student-results-desktop.png', 'Figure 8: Published results with grades and GPA (unpublished results are never shown)')}

<h2>7. Teacher module</h2>
${img('teacher-home-desktop.png', 'Figure 9: Teacher dashboard')}
${img('action-attendance-marking.png', 'Figure 10: Attendance marking with direct Present / Late / Absent / Excused buttons and a Save bar')}
${img('action-marks-validation.png', 'Figure 11: Marks entry: maximum marks, per-student validation (25 > 20 is flagged and blocks saving), save as draft then publish')}
<div class="two">${img('teacher-teach-assignments-desktop.png', 'Figure 12: Assignments')}${img('action-mobile-attendance.png', 'Figure 13: Attendance marking on a phone', '85%')}</div>

<h2>8. Administrator module</h2>
${img('admin-home-desktop.png', 'Figure 14: Administrator dashboard: totals, 14-day attendance trend, pending tasks, enrolment charts, activity')}
${img('admin-admin-students-desktop.png', 'Figure 15: Management console: students with search, filters and Edit / Delete actions')}
<div class="two">${img('action-form-validation.png', 'Figure 16: Form validation in a dialog')}${img('admin-admin-students-mobile.png', 'Figure 17: The table becomes cards on a phone', '70%')}</div>
${img('admin-admin-calendar-desktop.png', 'Figure 18: Academic calendar and exam schedule management')}

<h2>9. Sample accounts</h2><p>Sample accounts are fictional but real logins in the configured authentication system, with linked profiles and the correct role. Each carries a database flag (<code>profiles.is_sample</code>) that is the only thing the Sample accounts screen and its removal actions look at. Genuine accounts are unreachable from those endpoints (they answer 404), the administrator cannot delete or deactivate their own account, "remove all" requires typing a confirmation phrase, and ownership of content created by a removed sample teacher or administrator is handed to the acting administrator first. Passwords are random and shown once; the seeding script writes them to a git-ignored file only.</p>
${img('admin-admin-sample-accounts-desktop.png', 'Figure 19: Sample accounts: SAMPLE badges, search, role and status filters, activate switch, edit, delete')}
<div class="two">${img('action-sample-credentials.png', 'Figure 20: One-time credentials dialog')}${img('action-sample-remove-all.png', 'Figure 21: "Remove all" needs the typed phrase')}</div>

<h2>10. Authentication and security</h2>${li(['Students sign in with a roll number; the server resolves it to the registered email, returns one generic error for wrong passwords and unknown roll numbers, and rate-limits attempts. Staff sign in with their email.', 'Roles are enforced twice: in the API (<code>allowRoles</code>) and by Row Level Security that runs with the caller\'s own JWT. Students read only their own attendance and <b>published</b> marks; teachers only their own courses.', 'A database trigger prevents non-admins from changing role, roll number, email, program, semester, sample or active flags. Deactivated accounts are banned in Auth and lose role privileges in RLS.', 'The service-role key exists only on the server. The frontend holds the anon key. No secret or password is committed; <code>.env</code> and sample credentials are git-ignored.', 'Production fails closed: without Supabase settings the API refuses to start and the frontend shows a configuration error. <code>DEV_FIXTURES</code> is refused when <code>NODE_ENV=production</code> and the fixtures code is never statically imported by production modules.'])}

<h2>11. Database design</h2><p>PostgreSQL on Supabase. Baseline <code>schema.sql</code> plus two additive, idempotent migrations (<code>001_gutech_academic</code>, <code>002_roles_publishing_calendar</code>). <b>Neither has been applied to the live project.</b></p>
<table><tr><th>Table</th><th>Purpose / key columns</th></tr>
<tr><td>profiles</td><td>role, roll_number, program, department, semester, phone, <b>is_sample</b>, <b>is_active</b></td></tr>
<tr><td>courses / course_enrollments</td><td>code, credit_hours, teacher_id, semester; unique (course, student)</td></tr>
<tr><td>timetable_slots</td><td>day_of_week, start/end time (end &gt; start), room</td></tr>
<tr><td>attendance</td><td>present / late / absent / <b>excused</b>; unique per course, student, date</td></tr>
<tr><td>marks</td><td>assessment, score, max_score, weightage, <b>published</b>; unique per course, student, assessment</td></tr>
<tr><td>assignments / submissions</td><td>due_at, max_marks; response, marks_awarded, feedback</td></tr>
<tr><td>announcements</td><td>campus or course; <b>publish_at</b> for scheduling; announcement_reads for read state</td></tr>
<tr><td>exams / academic_events</td><td>exam schedule per course; academic calendar entries</td></tr>
<tr><td>activity_log</td><td>actor, action, entity, details; written only by the API</td></tr>
<tr><td>resources</td><td>course materials; files in the private <code>course-resources</code> bucket</td></tr></table>

<h2>12. System architecture and technologies</h2><p>React 18, TypeScript and Vite on the front; Express and TypeScript on the API (zod validation, helmet, rate limiting); Supabase Postgres, Auth and Storage with RLS; Playwright for browser tests. The browser calls the API with the user's JWT; the API queries Supabase with that same JWT so RLS applies, and uses the service role only for a few server tasks. See <code>documentation/ARCHITECTURE.md</code>.</p>

<h2>13. Sample data</h2><p>All sample academic data is fictional and labelled SAMPLE: 5 courses (CS-101 Programming Fundamentals, CS-102 Introduction to Computing, MT-102 Discrete Mathematics, HU-101 English, PH-101 Applied Physics; 14 credit hours), 13 timetable slots, 8 weeks of attendance, 120 marks (one assessment deliberately unpublished), 7 assignments, 4 announcements (one scheduled), 7 exams, 5 calendar entries and 12 accounts (1 administrator, 3 teachers, 8 students). Course codes, rooms, dates, weightages and the grading scale are illustrative, not official.</p>

<h2>14. Testing and results</h2>
<div class="note">All results below were produced by actually running the tests. Functional tests used the <b>local fixtures database</b>, not Supabase.</div>
<table><tr><th>Check</th><th>Result</th><th>What it covers</th></tr>
<tr><td>ESLint (frontend, backend), TypeScript strict, builds</td><td class="ok">clean / pass</td><td>no lint errors, no type errors, frontend and backend build</td></tr>
<tr><td>Unit tests (backend)</td><td class="ok">8 / 8</td><td>attendance %, excused handling, weighted results, grades, next class, password strength, sample-data determinism</td></tr>
<tr><td>Configuration guard</td><td class="ok">6 / 6</td><td>API refuses to start without Supabase settings; fixtures refused in production; production code never statically imports fixtures; unconfigured frontend shows a configuration error and no login form</td></tr>
<tr><td>API tests (fixtures)</td><td class="ok">24 / 24</td><td>authentication, three dashboards, role permissions, profile protection, course / timetable / attendance (four statuses) / marks (draft, publish, unpublish, over-max rejected) / assignment and grading / scheduled announcements / calendar and exams / people, and the full sample-account lifecycle including "remove all" (genuine accounts kept)</td></tr>
<tr><td>Browser tests (fixtures, Edge)</td><td class="${passed ? 'ok' : 'no'}">${res.passed} / ${res.total}</td><td>login, student, teacher and administrator workflows, cross-role verification (what staff publish appears for students), dialogs and validation, and a responsive sweep at 390, 820 and 1366 px with no horizontal overflow, plus console-error check</td></tr>
<tr><td>Real Supabase (auth, RLS, storage, migrations)</td><td class="no">NOT RUN</td><td>no credentials or sign-in were available</td></tr>
<tr><td>Deployed site</td><td class="no">NOT UPDATED</td><td>this version needs Supabase configuration to start; the live site still runs the previous version</td></tr></table>
<h3>Browser checks executed</h3><table><tr><th>#</th><th>Check</th><th>Result</th></tr>${res.results.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'PASS' : 'FAIL'}</td></tr>`).join('')}</table>

<h2>15. Folder structure</h2><pre>${esc(tree)}</pre>
<h2>16. Installation and setup</h2><pre>REAL SUPABASE: copy backend/.env.example and frontend/.env.example to .env and fill in the keys; apply the migrations
(documentation/DATABASE.md); cd backend &amp;&amp; npm install &amp;&amp; npm run dev; cd frontend &amp;&amp; npm install &amp;&amp; npm run dev.
SAMPLE ACCOUNTS (real project): cd backend &amp;&amp; npm run seed:supabase   (passwords go to backend/.sample-credentials.json)
LOCAL TESTING (no Supabase): cd backend &amp;&amp; npm run reset:fixtures &amp;&amp; npm run dev:fixtures; cd frontend &amp;&amp; npm run dev:fixtures
FULL TEST RUN: cd e2e &amp;&amp; npm install &amp;&amp; npm run test:local</pre>
<h2>17. Deployment information</h2><p><b>Status: not deployed.</b> The current live site (<code>https://gutech-lms-xi.vercel.app</code>) is the previous version running on a demo database. It was deliberately left untouched: the new version fails closed without Supabase credentials, so replacing it before the real project is configured would take the site down. Deployment steps are in the README. After Supabase is configured: apply the migrations, run the same suites against it, then deploy the API and frontend and test the production URL.</p>
<h2>18. Remaining work and limitations</h2>${li(['Provide Supabase credentials (or sign in to the Supabase connector) so the migrations can be applied and authentication, RLS and storage verified.', 'Supply the official logo, grading policy, attendance rule and course data to replace the sample values.', 'The four reference screenshots and design video from the brief were not available to the project.', 'Assignment submissions are text only; password-reset email delivery depends on Supabase email settings.'])}
<h2>19. Conclusion</h2><p>The portal delivers the requested redesign and workflows: role-specific dashboards, direct attendance buttons, validated marks with draft and publish, scheduled announcements, calendar and exams, an activity log, and removable sample accounts, with production code separated from test fixtures. The remaining step before it can be called production-ready is verification against the real Supabase project and deployment.</p>
</body></html>`;

if (process.env.DUMP_HTML) fs.writeFileSync(process.env.DUMP_HTML, html);
const b = await chromium.launch({ executablePath: ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p)), headless: true });
const p = await b.newPage(); await p.setContent(html, { waitUntil: 'load' });
await p.pdf({ path: root + 'submission/GU_Tech_LMS_Project_Report.pdf', format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font:8px Arial;color:#766c6f;width:100%;text-align:center">GU Tech Student LMS Portal: Project Report · page <span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' } });
await b.close(); console.log('written', root + 'submission/GU_Tech_LMS_Project_Report.pdf');
