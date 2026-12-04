# GU Tech Student LMS Portal

Private student, teacher and administrator portal for Ghazali University School of Technology: roll-number sign-in, role-specific dashboards, courses, timetable, attendance, published results, assignments and submissions, notifications, academic calendar and exam schedule, a management console, removable fictional sample accounts, and an admin activity log.

**Live:** https://gutech-lms-xi.vercel.app (note: until the Supabase-backed build is deployed, this address still serves the previous version of the portal)

> **Verification status (read this first).** The application is built to run on the real Supabase project (`czvqvnhrlorgeipykrwg`). **That project could not be accessed** (no credentials or sign-in were available), so real-Supabase authentication, row-level security and the database migrations are **written but not verified**. All automated tests ran against the **local fixtures database** (`DEV_FIXTURES=true`), a development-only stand-in. See [documentation/STATUS.md](documentation/STATUS.md).

## What is in the box
| Area | Highlights |
|---|---|
| **Student** | Dashboard (profile, classes today, next class, attendance %, courses, credit hours, announcements, deadlines, activity), courses with progress, weekly/daily timetable, attendance with "classes needed to reach 75%", published results with grades and GPA, assignments with submission and feedback, notifications (read/unread), calendar and exams, profile |
| **Teacher** | Dashboard (today's schedule, attendance tasks, grading queue, deadlines), attendance marking with **Present / Late / Absent / Excused buttons**, marks entry with validation and **draft → publish**, assignments, submission review and grading, materials, announcements (own courses), per-course analytics |
| **Administrator** | Dashboard with real statistics and charts, students, teachers, courses, enrolments, timetable, attendance, marks, assignments, materials, scheduled announcements, academic calendar and exam schedule, sample-account manager, activity log |
| **Platform** | Role-based access control, Row Level Security policies, server-side validation, strong password rules, rate-limited login that never reveals whether a roll number exists, request timeouts, skeleton loaders, toasts and confirmation dialogs, responsive layout (mobile to desktop), `noindex` private portal |

## Repository layout
```
frontend/        React 18 + TypeScript + Vite (src/pages by role, src/components design system)
backend/         Express + TypeScript API (src/routes, src/lib, src/seed = sample data, src/dev = local fixtures ONLY)
database/        schema.sql (baseline) + migrations/001_gutech_academic.sql + 002_roles_publishing_calendar.sql
e2e/             API tests, browser tests, configuration-guard test, report and screenshot tooling
documentation/   STATUS, DATABASE, SAMPLE_DATA, ARCHITECTURE, ASSETS, PORTFOLIO_UPDATE
submission/      GU_Tech_LMS_Project_Report.pdf and its screenshots
```

## Setup with the real Supabase project
Requires Node 20+.
1. **Environment.** Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`; fill in the URL, anon key and (backend only) service-role key. Never commit `.env`. If a required value is missing the API refuses to start and the frontend shows a configuration error; **nothing falls back to fake data**.
2. **Database.** Inspect the live schema, then apply the migrations in order: see [documentation/DATABASE.md](documentation/DATABASE.md). They are additive and idempotent.
3. **First administrator.** Create a user in Supabase Auth, then `update public.profiles set role='admin' where email='…';`.
4. **Optional sample accounts** (fictional, flagged `is_sample`): `cd backend && npm run seed:supabase` (see [documentation/SAMPLE_DATA.md](documentation/SAMPLE_DATA.md)). Passwords are random and written to a git-ignored file.
5. **Run.** `cd backend && npm install && npm run dev` (port 4000), `cd frontend && npm install && npm run dev` (port 5173).

## Local testing (no Supabase needed)
`DEV_FIXTURES=true` runs the API on a local file-backed fixtures database with the same sample data. It exists for development and the automated tests only and is refused when `NODE_ENV=production`.
```
cd backend  && npm install && npm run reset:fixtures && npm run dev:fixtures     # API on :4000
cd frontend && npm install && npm run dev:fixtures                               # UI on :5173 (shows a "LOCAL DEV FIXTURES" bar)
```
Fixture logins are listed in `backend/src/seed/sampleData.ts` (they are not shown in the UI).

## Quality checks (all runnable)
```
cd backend  && npm run lint && npm run typecheck && npm test           # ESLint, tsc strict, 8 unit tests
cd frontend && npm run lint && npm run typecheck && npm run build
cd e2e && npm install && npm run test:config                          # production path fails closed without config
cd e2e && npm run test:local                                          # resets fixtures, then 24 API tests + 121 browser checks
```
`test:local` needs Microsoft Edge or Chrome. Tests that ran against fixtures say so in their output and in the report.

## Security model
- Browser holds only the Supabase anon key. The service-role key lives only in the API, which uses it for roll-number lookup, account creation/deletion, storage upload and the activity log.
- Data is read and written with the **caller's JWT** (`scopedDb`), so RLS applies. Students see only their own attendance and **published** marks; teachers only their own courses; admin-only writes for courses, enrolments, timetable, exams and calendar.
- A database trigger stops non-admins changing role, roll number, email, program, semester, `is_sample` or `is_active`. Deactivated accounts lose role privileges in RLS and are banned in Auth.
- Sample accounts: flagged, never selectable together with genuine accounts, typed confirmation for bulk removal.
- Login errors are generic and rate limited; passwords require 12+ characters; uploads are type- and size-limited; the portal sends `noindex`, `X-Frame-Options` and `nosniff`.

## Deployment
- API: `backend/vercel.json` + `api/index.js` run the compiled Express app as one serverless function. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FRONTEND_ORIGIN`, `TRUST_PROXY=1`, `INSTITUTE_TZ` as project environment variables. Do **not** set `DEV_FIXTURES`.
- Frontend: set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL=/api`; in `frontend/vercel.json` replace `REPLACE-WITH-YOUR-API-PROJECT` with the API origin.
- Deploy only after the checks above pass and the real database has been verified. **The current live site still runs the previous version** (see STATUS), because the new version needs Supabase credentials to start.

## Known limitations
- Real Supabase auth, RLS and storage were not exercised (no access). The migrations have never been applied to `czvqvnhrlorgeipykrwg`.
- Assignment submissions are text responses; file submissions are not implemented. Course materials upload through the API (10 MB).
- Password-reset email delivery depends on Supabase Auth email settings.
- The grading scale, the 75% attendance target and all sample academic data are placeholders, not GU Tech policy.
- Branding uses the official GU Tech logo, emblem and a campus photograph retrieved from gutech.edu.pk (see [documentation/ASSETS.md](documentation/ASSETS.md)); confirm that their reuse is permitted.
- The reference screenshots and the original design video were not available to this project.
