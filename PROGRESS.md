# UniSpace progress

## Current
- Use case: UC-03, all 11 tasks done. Next: `/finish UC-03` (tests, review, LEARNING, PROGRESS, PR text). Task 11 (docs check): decision rows, the 7 UC-03 endpoints in `api-contract.md` (matched against routes, validators and `constants.js`) and the UC-19 note were verified; no contract change needed. Task 10: `/settings` page (`app/(app)/settings/page.js`) with `components/settings/AccountCard.js` (from `GET /api/auth/me`), the reused `ChangePasswordForm` and `LogoutCard.js`; the temporary `/settings/password` page is deleted and the dashboard links to `/settings`; no Notifications card yet (UC-15); lint and build pass, browser checks still to be run by a person. Task 9: `components/profile/ProfileReminder.js` (fetches `GET /api/profile/me`, shows the missing `PROFILE` items with a link to `/profile`, hidden when complete) rendered on `/dashboard` for students only; lint passes, browser checks still to be run by a person. Task 8: `/profile` page (`app/(app)/profile/page.js`), `ProfileForm` got `variant="edit"` (summary card, design titles, Cancel and Save Changes, stays on the page after a save and shows "Profile saved"); the shared cards take `title` and `number` (`number={null}` hides the step circle); lint and build pass, browser checks still to be run by a person. Task 7: `/profile/setup` page, `ProfileForm.js` (all state, one `PUT`) and cards in `components/profile/setup/`; verify page now redirects to `/profile/setup`; lint and build pass, browser checks still to be run by a person (see the spec's frontend test line). Task 6: `frontend/src/components/profile/` with `TagPicker.js` (props `kind` "skills"|"courses", `value` as `[{id,name,code?}]`, `onChange`, `max`, `error`), `AvailabilityEditor.js` (`value` as `[{day,start,end}]`, `error`) and `PictureUploader.js` (`name`, `currentUrl`, `onChange(key|null)`); lint passes, not yet seen in a browser. Task 5: `POST /api/profile/picture-upload-url`, `storage.service.js` (the only file that imports the AWS SDK: presigned PUT and GET, `HEAD`, `DELETE`; R2 needs region `auto`), key-prefix and `HEAD` checks and old-object delete in `saveProfile`, signed `pictureUrl` in `GET`, `backend/tests/picture.test.js` (storage mocked; `profile.test.js` now mocks it too). New packages `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`; new `.env` names `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (fill them yourself, and paste the CORS policy into the `unispace-dev` bucket before the browser upload works). Task 4: `GET` and `PUT /api/profile/me` (`profile.routes/controller/service/validator.js`, `backend/tests/profile.test.js`, 46 tests); the PUT replaces the whole profile in one transaction under a row lock; `missingFor(view, feature)` is exported from `profile.service.js` for UC-05 and UC-09; `pictureKey` was only stored there (task 5 added the checks). Task 3: `/api/catalog` skills and courses (search, find-or-create), `backend/tests/catalog.test.js`, `requireStudent` in `auth.middleware.js` (403 for ADMIN; task 4 reuses it, **UC-04 will extend it** into full role and university access control), course code and name rules in `constants.js`. Earlier (task 1: tables and constraints, `backend/tests/profile-schema.test.js`; task 2: UC-03 constants, `src/utils/normalize.js`, 40 global skills in `npm run seed`, UoG sample courses in `seed:dev`, `backend/tests/seed-catalogue.test.js`). Run `npm run seed:dev` on your dev branch to get the skills and courses. Spec: `specs/UC-03-profile-management.md`, branch `feat/UC-03-profile-management`. 289 backend tests pass. UC-24 is finished (see "Done"; its PR still has to be merged) and UC-02's PR too.
- UC-03 follow-ups:
  - **The signed-in app shell (sidebar + top bar, the `(app)` layout) is still missing.** `/dashboard`, `/profile`, `/profile/setup` and `/settings` each have a temporary plain header. Build the shell before UC-05's pages (see the design's `my-profile` for the layout), then drop those headers.
  - Orphan pictures: a picture that is uploaded to R2 but never saved with `PUT /api/profile/me` stays in the bucket. Later add a cleanup (a node-cron job, run only when due) that deletes unsaved objects under `profiles/` older than one day (an object is unsaved when no `profile.picture_key` points to it).
  - The delete of the old picture after a save is not awaited; if it fails it is only logged, which also leaves an orphan for the same cleanup.
  - A presigned PUT cannot check the file's real content (only the declared type and length); the `HEAD` check on save is the second guard. Looking at the file's first bytes would need more code, later if wanted.
- UC-24 follow-ups:
  - Manual browser checks of UC-24 are still to be run by a person before the PR is merged (the acceptance criteria in the spec stay unticked until then): the four forgot-password steps, resend with cooldown, each `OTP_*` error returning to the code step with the password kept, the change-password errors, and an old session signed out after a change on another device.
  - A real account answers forgot-password a few tens of milliseconds slower than an unknown email (accepted, documented in `api-contract.md`).
  - `changePassword` runs one bcrypt compare while the user row is locked (accepted, commented in the code).
  - Decision record: `docs/decisions/0005-password-reset-in-one-call.md`.
- UC-02 follow-ups (from the review, no code change yet):
  - Manual browser checks of UC-02 (login states, unverified buttons, refresh-once, logout) are still to be run by a person before the PR is merged.
  - The per-email login limiter counts successful logins too, so ten bad attempts lock a known email for 15 minutes (accepted in the spec). Option later: count failures only.
  - `getMe` reads the university name by the token's own user id, which is safe. From UC-04 on, every read of a university-owned table must filter by `universityId`.
  - Placeholder links with no page yet: `/forgot-password` (built in UC-24) and Help Center, Contact Help Center, Terms of Service, Privacy Policy (`href="#"` in `AuthShell`, `RegisterForm`, `VerifyForm`, `LoginForm`). Decide with the team.
- UC-01 follow-ups (small, not in a task yet):
  - (Done in UC-24 task 7: shared `Notice` and `Card` in `components/ui`.) Open design question: Verify's card is 500 px, Login and Register 480 px; could be one width.
  - Add the university name to the `POST /api/auth/register` response (and `api-contract.md`), so the register page can show "University detected: University of Gujrat" as in `register--email-already-exists`.
  - Frontend tests (decide after Build 1): no test runner on the frontend yet; adding Vitest and Testing Library needs a new package, so it needs approval.
  - UC-01 acceptance criteria that need a person (register, verify in the browser, resend, lock, redirect) are to be run by hand before the PR is merged.
- Test tip: Neon free tier wakes slowly, so the first requests of a run can exceed Prisma's 5 s transaction timeout or Vitest's 5 s/10 s defaults and fail (not a code bug). Rerun, or use `npx vitest run --testTimeout=60000 --hookTimeout=60000`.
- Notes: Every response uses the `{ statusCode, data, message, success }` envelope. 147 backend tests pass (run in Neon test branch). Email goes through Brevo SMTP configured from `.env` (decision 0003, `npm run smtp:test -- <email>`); `DEV_LOG_OTP=true` with `NODE_ENV=development` (both in your local `backend/.env`) prints the OTP in the dev terminal only. The server now refuses to start without `OTP_SECRET`. A repeat registration of an UNVERIFIED email keeps the first name and password and only sends a new code (found in the UC-01 review).

## Before deploy
- **Trust proxy (Render):** `backend/src/app.js` uses `trust proxy 1`. Behind Vercel's `/api` rewrite and then Render there may be two proxies, so `req.ip` could be Vercel's address and every student would share one rate-limit bucket (10 registers or verifies per 15 minutes for everyone). On staging, log `req.ip` for a request from the browser. If it is not the student's IP, change the trust-proxy value (or read the client IP from `X-Forwarded-For`) and document it. Affects `registerLimiter`, `verifyLimiter`, `resendIpLimiter`.
- Review `npm audit` for dev dependencies (don't run `audit fix --force` blindly).
- Set production variables only in Render (`SMTP_*`, `MAIL_FROM`, `OTP_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` different from dev; never `DEV_LOG_OTP`, never `SEED_ADMIN_PASSWORD`). Update the .docx report Section 1.10 (Brevo SMTP).
- **Production Central Admin:** create it with a one-off script (for example `npm run create-admin`) with the email and password typed at run time, never stored in code or in a seed, and run it once against production. The dev admin from `npm run seed:dev` must never exist in production. (UC-02 spec; the script itself is a later task, not part of UC-02.)
- **Central Admin password recovery:** the Central Admin cannot use forgot-password (UC-24: `otp_code.university_id` is NOT NULL and the admin has no university, so no code can be stored). Recovery goes through the create-admin script: add a `--reset-password` option to it when we build it (password typed at run time, never stored; it must also raise `token_version`).
- Login also uses per-IP rate limits, so the trust-proxy check above affects `loginIpLimiter` too.

## Next
1. Commit, push, review and merge the UC-24 PR (and the UC-02 PR if still open), then `/clear`.
2. `/spec UC-04` (Role and University Access Control): next in the Build 1 order.

## Build plan
Build 1 – Core platform
- [x] UC-01 Registration and Email Verification
- [x] UC-02 Login and Session Management
  - Change `POST /api/auth/verify-otp` (built in UC-01) to also sign the student in (set the JWT cookies), and make the frontend verify page redirect to the placeholder `/dashboard` instead of `/login` (decided in the UC-02 spec; the design's profile setup, step 3 of 3, arrives with UC-03, which then changes the redirect to profile setup). Update its tests and `api-contract.md`.
- [x] UC-24 Password Recovery and Change
  - Forgot password must also work for UNVERIFIED accounts; a successful reset also verifies the email.
  - **A password change or reset must increment `user_account.token_version`** (atomic `increment`, same transaction), so every older refresh token is refused (UC-02 spec; SRS: a password change ends old sessions). Add a test for it.
  - `/forgot-password` is a placeholder link today (verify page "already started registering" message, `AuthShell`, `RegisterForm`); build the page here.
- [ ] UC-04 Role and University Access Control
- [ ] UC-19 University and Student Management (admin; no screens yet)
  - **Suspending a student must increment `user_account.token_version`** (atomic `increment`, same transaction), so their refresh tokens stop working at once (their access token lasts at most 15 minutes more). Add a test for it. Deactivating a university takes effect at the next login or refresh through the university check.
  - Build the admin UI over the existing `setting`, `university` and `university_domain` tables (created in UC-01) and replace seed-only data management. Changing `welcome_bonus` must affect only new registrations.
  - Confirm the full approved-domain list for each university (students and staff); manage it from the admin UI instead of the seed.
  - **Review student-added catalogue entries (from UC-03):** `skill` and `course` rows added by students carry `created_by_id` and `created_at`. The admin UI (here and in UC-17) must let the admin list, merge duplicates and remove them, and manage the seeded lists.
- [ ] UC-03 Profile Management
- [ ] UC-05 Gig Management and Cheating Filter
- [ ] UC-17 Content Moderation (flagged gigs part; review reports come with UC-14)
- [ ] UC-06 Browse, Search and Recommendations
- [ ] UC-07 View Provider Profile

Build 2 – Transactions and trust
- [ ] UC-08 Wallet and Top-Up
  - Move the wallet + welcome bonus part of `activateAccount` (in `auth.service.js`, added in UC-24 task 2) into `wallet.service.js` when the wallet domain is built.
- [ ] UC-09 Request Tutoring Booking
- [ ] UC-10 Request Freelance Booking
- [ ] UC-11 Manage Booking Requests and Fulfilment
- [ ] UC-12 Confirm Completion or Report Problem
- [ ] UC-16 Scheduled Jobs
- [ ] UC-18 Dispute Resolution
- [ ] UC-23 Booking and Barter Chat
- [ ] UC-13 Barter Pact
- [ ] UC-14 Reviews and Ratings
- [ ] UC-15 Notification Management

Build 3 – Dashboard and Smart Virtual Room
- [ ] UC-20 Admin Dashboard and Audit Log
- [ ] UC-21 Smart Virtual Room Session
- [ ] UC-22 Recording and Transcript Search

## Done
| Use case | Date | PR |
|---|---|---|
| UC-01 Registration and Email Verification | 2026-12-15 | #2, #3 |
| UC-02 Login and Session Management | 2026-12-19 | #6, #7 |
| UC-24 Password Recovery and Change | 2026-12-19 | (add the PR number) |


