# Status and verification (honest record)

## One-line summary
The redesigned portal and all requested features are built and pass 159 automated checks **against the local fixtures database**. **Nothing has been verified against the real Supabase project, and this version is not deployed.**

## What was verified (and how)
All runs below executed on the developer machine; functional suites used `DEV_FIXTURES=true` (local fixtures database, **not Supabase**).

| Check | Result |
|---|---|
| ESLint, frontend and backend | clean |
| TypeScript strict typecheck, frontend and backend | clean |
| Production builds, frontend and backend | succeed |
| Backend unit tests | 8 / 8 |
| Configuration guard (`npm run test:config`) | 6 / 6: API will not start without Supabase settings; `DEV_FIXTURES` refused when `NODE_ENV=production`; no static import of fixtures in production modules; unconfigured frontend shows a configuration error and no login form |
| API tests (fixtures) | 24 / 24 |
| Browser tests (fixtures, Microsoft Edge) | 121 / 121, including a responsive sweep at 390 / 820 / 1366 px for all three roles and a console-error check |

Run everything with `cd e2e && npm run test:local` (plus `npm run test:config`).

## Issues found and fixed while testing
- The attendance sheet could lose a status chosen before the saved sheet finished loading (now derived state, no effect race).
- The fixtures database did not cascade deletes like Postgres, which hid then exposed an ownership-reassignment problem when removing sample teachers; account deletion now reassigns created content first and the fixtures mirror Postgres cascades.
- `.content` grid let long emails widen the page on phones (horizontal overflow); fixed with `minmax(0,1fr)`.
- Mobile attendance buttons wrapped 3+1; now a 2×2 grid. Confirmation-dialog label layout fixed.
- Several PostgREST ambiguous-embed risks (two foreign keys to `profiles`) fixed with explicit hints.

## NOT verified / blocked
1. **Real Supabase (`czvqvnhrlorgeipykrwg`)**: the Supabase connector was not signed in and no keys were provided. Therefore **not verified**: real sign-in, password reset email, RLS policies, the storage bucket, the 001 and 002 migrations (never applied), `scripts/seed-supabase.ts` (never run), real sample-account creation and deletion, deactivation (auth ban).
2. **Sample email domain**: `gutech-sample.example.com` may be rejected by a Supabase project with email validation; set `SAMPLE_EMAIL_DOMAIN` accordingly.
3. **Deployment**: not done on purpose. The live site `https://gutech-lms-xi.vercel.app` still runs the **previous version on a demo database**, because this version refuses to start without Supabase configuration and replacing it would take the site down. Both Vercel projects were disconnected from GitHub so a push cannot deploy accidentally. The old live site still shows demo-mode wording until the new version can be deployed.
4. The four reference screenshots and the design video were not available; the design follows the written brief. Branding now uses the official logo, emblem and a campus photo from gutech.edu.pk (see ASSETS.md).
5. Production RLS correctness is argued from the policies in `database/` and emulated by the fixtures, which is not proof.

## What is needed to finish
Provide `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` (and the anon key in `frontend/.env`), or sign in to the Supabase connector. Then: review and apply migrations 001 and 002, create the first admin, run `npm run seed:supabase`, run the suites against the real project (the API and browser tests need a `BASE`/`APP` target and a non-fixtures login), deploy, and test the production URL.

## Security notes
- No secret or sample password is committed. Sample credentials are written to `backend/.sample-credentials.json` (git-ignored).
- Credentials found in the original LMS folder (a different Supabase project) must be rotated by their owner; a copy exists in the local backup archive under `D:\Portel_backups`.

## Temporary role preview and password reset (added 2026-12-03)
- `ROLE_SWITCH_EMAILS` (backend env) lists admin accounts allowed to preview the Teacher and Student panels via a switcher bar ("Testing mode · active panel"). The API honours the `X-View-As` header only for a verified admin whose email is on that list; for everyone else it is ignored (tested). Data is still read with the admin's own token, so the teacher/student panels show the correct interface and role gating but only that account's own records. Remove the variable when permanent accounts exist.
- Forgot password: the API now returns an error (not a success message) if the reset email cannot be sent. Verified end to end **on the local fixtures database only** (request, link, new password, old password rejected, login with the new one). Real email delivery depends on Supabase Auth email/SMTP settings and was not tested.
