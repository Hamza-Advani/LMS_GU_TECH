# Sample accounts and sample data

Everything here is **fictional**. Course codes, timetable, rooms, instructors, exam dates, weightages and the grading scale are illustrative, **not official GU Tech information**. No real person's data is used. Sample email addresses use the reserved domain `gutech-sample.example.com` (configurable with `SAMPLE_EMAIL_DOMAIN`; use a domain your Supabase project accepts).

## How sample accounts work
- They are **real accounts** in the configured authentication system (Supabase Auth in production) with linked rows in `profiles` and the correct role. There are no frontend-only shortcuts, and the login page shows no credentials.
- Every account created for demonstration carries `profiles.is_sample = true`. That flag, and nothing else, decides what the Sample accounts screen lists and what "remove" can delete.
- Genuine accounts (`is_sample = false`) cannot be reached by the sample endpoints (they answer 404), and the signed-in administrator can never delete or deactivate themselves.

| Account | Role | Sign in with | Notes |
|---|---|---|---|
| Sara Imran | Administrator | `sara.imran@<domain>` | full management |
| Dr. Omar Siddiqui | Teacher | `omar.siddiqui@<domain>` | teaches CS-101, CS-102 |
| Dr. Farah Nadeem | Teacher | `farah.nadeem@<domain>` | MT-102, PH-101 |
| Prof. Imtiaz Hussain | Teacher | `imtiaz.hussain@<domain>` | HU-101 |
| Hira Malik … Ali Raza (8) | Student | roll number `GU-SAMPLE-001` … `GU-SAMPLE-008` | enrolled in all 5 sample courses |

## Getting passwords (real Supabase)
Passwords are **never committed**. Two ways to create sample accounts:
1. **Seeding script** (needs the service-role key in `backend/.env`, migrations 001 + 002 applied):
   - `cd backend && npm run seed:supabase` creates the 12 accounts with strong random passwords and writes them ONLY to `backend/.sample-credentials.json` (git-ignored).
   - `npm run seed:supabase -- --academic` also creates the sample courses, timetable, attendance, marks, assignments, announcements, exams and calendar. It aborts if a sample course code collides with a genuine course.
   - `npm run seed:supabase -- --rotate-passwords` issues new passwords. Safe to re-run: existing accounts are updated, never duplicated.
2. **Admin panel**: Administration → People → *Sample accounts* → *Add sample account*. The generated password is shown once.

## Removing sample accounts
- One account: *Delete* on its row (confirmation dialog). Its attendance, marks and submissions are removed with it; content it created (courses, announcements…) is handed to the acting administrator first so nothing is orphaned.
- All: *Remove all sample accounts* (you must type `REMOVE SAMPLE ACCOUNTS`). Only `is_sample = true` accounts are selected; your own account is skipped.
- Script: `npm run seed:supabase -- --remove` (add `--academic` to also delete the seeded sample academic rows by their fixed ids).
- *Deactivate* (switch) instead of deleting: the account cannot sign in and existing refresh tokens stop working (auth user is banned).

## Sample academic data (identical in fixtures and `--academic`)
5 courses (Programming Fundamentals CS-101, Introduction to Computing CS-102, Discrete Mathematics MT-102, English HU-101, Applied Physics PH-101; 14 credit hours), 13 weekly timetable slots, 8 weeks of attendance (all four statuses), 120 marks (Quiz 1, Assignment 1, Midterm Exam with weightages; the English midterm is intentionally **unpublished** to demonstrate publishing), 7 assignments and 4 submissions, 4 announcements (one scheduled for the future), 10 sample materials, 7 exams and 5 academic calendar entries. IDs are deterministic, so re-running upserts instead of duplicating.

## Local fixtures (testing only)
`DEV_FIXTURES=true` swaps Supabase for a local JSON-file database with the same sample data and fixed passwords (printed in `backend/src/seed/sampleData.ts`). It is for development and automated tests only: the server refuses to start with it when `NODE_ENV=production`, production modules never import it statically, and the UI shows a "LOCAL DEV FIXTURES" bar whenever it is on. It proves nothing about Supabase.
- `npm run reset:fixtures` wipes the local fixtures file and reseeds; `npm run seed:fixtures` upserts.
