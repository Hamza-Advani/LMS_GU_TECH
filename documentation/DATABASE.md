# Database (Supabase project `czvqvnhrlorgeipykrwg`)

**Status: not applied, not verified.** The live project could not be reached. Everything below is prepared, additive and idempotent, but must be reviewed against the live schema first.

## 1. Inspect before changing anything
Compare the live schema with `database/schema.sql` (the original Northstar-based baseline). Use the SQL editor or `supabase db dump --schema public`. Do not run `schema.sql` if tables already exist.

## 2. Apply in order
1. `database/schema.sql`, only on an empty project (creates profiles, courses, enrolments, assignments, marks, announcements, RLS helpers and storage policies).
2. `database/migrations/001_gutech_academic.sql`: roll number, program, semester, credit hours, `timetable_slots`, `attendance`, weighted marks, profile-column protection trigger.
3. `database/migrations/002_roles_publishing_calendar.sql`:
   - `profiles.is_sample`, `is_active`, `phone`; `current_role()` ignores deactivated users; the protection trigger also locks `is_sample`/`is_active`.
   - attendance status becomes `present | late | absent | excused` (existing `leave` rows are converted).
   - `marks.published` (existing rows stay visible, new rows start unpublished) and a unique index per course/student/assessment; the `marks_read` policy shows students only published rows.
   - `announcements.publish_at` for scheduled publishing (policy hides future items from students).
   - new tables `exams`, `academic_events`, `activity_log` with RLS (activity log is written only by the API's service role).

Each file only uses `if not exists` / `drop … if exists` guards. If a column or constraint already exists with a different definition, reconcile manually.

## 3. Create the first administrator
Create a user in Supabase Auth, then: `update public.profiles set role='admin' where email='<admin email>';`

## 4. Storage
A private bucket `course-resources` must exist (see the policies at the end of `schema.sql`).

## 5. Sample accounts
See [SAMPLE_DATA.md](SAMPLE_DATA.md). Sample accounts need a sample email domain your project accepts (`SAMPLE_EMAIL_DOMAIN`).

## Calculations (documented so results are auditable)
- Attendance % = (present + late) / (present + late + absent). **Excused sessions are not counted at all.** No counted sessions → no percentage (shown as "—"), never 0%.
- Course result: if every published assessment has a weightage, `Σ score/max × weight ÷ Σ weight`; otherwise `Σ score ÷ Σ max`. Grade and GPA use the sample scale in `backend/src/lib/academics.ts` (A ≥ 85 … F < 50) until the official policy is supplied.
- "Today" and "next class" use the institute timezone `INSTITUTE_TZ` (default `Asia/Karachi`).
