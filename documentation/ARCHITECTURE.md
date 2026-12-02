# Architecture

```
Browser (React SPA)  --supabase-js (sign-in session only)-->  Supabase Auth
        | fetch /api/*  with Bearer JWT
        v
Express API  (backend/src)
  authenticate   verifies the JWT, loads the profile, rejects deactivated accounts
  allowRoles     admin / teacher / student gate on every staff route
  scopedDb(req)  Supabase client carrying the CALLER's JWT, so Row Level Security applies
  adminDb        service role; used only for: roll-number lookup, instructor display names,
                 account creation/deletion/ban, storage upload, the activity log, dashboard aggregates
        v
Supabase Postgres + Storage (RLS)
```

## Production vs. local fixtures
- `src/supabase.ts` and `src/lib/db.ts` create real Supabase clients. They `await import('./dev/…')` **only** when `DEV_FIXTURES=true`; there is no static import of `src/dev` in the production path (checked by `e2e/config-guard.mjs`).
- `config.ts` makes the Supabase variables mandatory unless fixtures are on and refuses `DEV_FIXTURES` with `NODE_ENV=production`. A missing value stops the process with a message naming it; the frontend likewise shows a configuration error. There is no silent fallback.
- `src/dev` is a JSON-file store, an RLS-rule emulator, a GoTrue-style auth shim and a Supabase-query-compatible client. It exists so the 159 automated checks can run without credentials and is the only place fake data lives. `src/seed/sampleData.ts` is shared by it and by `scripts/seed-supabase.ts`.

## Backend modules
| File | Responsibility |
|---|---|
| `routes/gutech.ts` | login/forgot, meta, courses + overview, student dashboard, timetable, attendance, results (published only), bulk marks and publish, notifications, announcements, materials, student management |
| `routes/staff.ts` | profile, teacher and admin dashboards, calendar and exams, teacher submissions, course analytics, teachers, enrolment removal, sample accounts, activity log |
| `routes/index.ts` | base CRUD (courses, assignments, grading, enrolments…); admin-relevant writes are logged |
| `lib/academics.ts` | pure, unit-tested calculations (attendance %, weighted result, grades, next class) |
| `lib/accounts.ts`, `lib/passwords.ts` | safe account deletion (hands over created content), activate/deactivate with auth ban, strong random passwords |
| `lib/activity.ts` | append-only admin activity log |

## Frontend structure
`components/` is the design system (Button, Card, StatCard, Badge, Segmented, Switch, Tabs, Modal, ConfirmProvider, ToastProvider, DataTable that becomes cards on phones, FormModal with validation, ResourcePage for every management list, Charts). `pages/` is split by audience: `student`, `staff` (shared by teachers and admins), `admin`, `dashboards`, `shared`. Routing in `App.tsx` uses role gates; unauthorised URLs redirect home. Server state is TanStack Query; every query view has skeleton, empty, error-with-retry and success states.

## Design tokens
Maroon scale `--m-50 … --m-950`, warm greys, charcoal ink, radii 10/16/22 px, two shadow levels, 44 px minimum control height, `prefers-reduced-motion` respected. The palette is intentionally limited to maroon, white, warm grey and charcoal.
