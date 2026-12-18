# UniSpace progress

## Current
- Use case: UC-02 Login and Session Management (`specs/UC-02-login-and-session-management.md`, branch `feat/UC-02-login`). Task 1 done (`user_account.token_version` column and migration, applied to dev and test; 3 new tests, 91 backend tests pass). Task 2 done (`POST /api/auth/login`, `src/utils/session.js` with HS256 sign/verify and cookie helpers, login limiters, `jsonwebtoken` added; 109 backend tests pass). Before running the server or trying login by hand, add `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (two different random strings) to your local `backend/.env` and to Render; the server now refuses to start without them. Task 3 done (`requireAuth` middleware, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `cookie-parser` added; 136 backend tests pass). Task 4 done (`verify-otp` sets the session cookies and returns the login user shape; 139 backend tests pass). Task 5 done (`npm run seed:dev` also creates the dev admin `admin@unispace.example`, password from `SEED_ADMIN_PASSWORD` in your local `backend/.env`, only the bcrypt hash is stored; `npm run seed` never creates it; 145 backend tests pass). Task 6 done (frontend `/login` page with the five design states, `LoginForm`, `LoginHero`; `AuthShell` got a `headerLink` prop; `Input` got an `invalid` prop; lint clean; manual check pending; success goes to `/dashboard`, which is a 404 until task 7). Task 7 done (`apiFetch` refreshes once on a 401 `UNAUTHORIZED` and retries once, skipping only login, register, verify-otp, resend-otp, refresh and logout; failed refresh goes to `/login`; placeholder `/dashboard` with `/auth/me` and Logout; verify page now goes to `/dashboard`; lint clean; manual check pending). All 7 UC-02 tasks are done: next is `/finish UC-02`, after the manual checks. UC-01 is finished and merged (PRs #2 to #5; see "Done").
- UC-01 follow-ups (small, not in a task yet):
  - Extract the shared `Notice` component (red, amber and blue alert box) into `src/components/ui/Notice.js`. Today `VerifyForm.js`, `LoginForm.js` and the alert markup in `RegisterForm.js` each define their own copy (DRY). Do it as its own small task, then delete the copies.
  - Add the university name to the `POST /api/auth/register` response (and `api-contract.md`), so the register page can show "University detected: University of Gujrat" as in `register--email-already-exists`.
  - Frontend tests (decide after Build 1): no test runner on the frontend yet; adding Vitest and Testing Library needs a new package, so it needs approval.
  - UC-01 acceptance criteria that need a person (register, verify in the browser, resend, lock, redirect) are to be run by hand before the PR is merged.
- Test tip: Neon free tier wakes slowly, so the first requests of a run can exceed Prisma's 5 s transaction timeout or Vitest's 5 s/10 s defaults and fail (not a code bug). Rerun, or use `npx vitest run --testTimeout=60000 --hookTimeout=60000`.
- Notes: Every response uses the `{ statusCode, data, message, success }` envelope. 91 backend tests pass (run in Neon test branch). Email goes through Brevo SMTP configured from `.env` (decision 0003, `npm run smtp:test -- <email>`); `DEV_LOG_OTP=true` with `NODE_ENV=development` (both in your local `backend/.env`) prints the OTP in the dev terminal only. The server now refuses to start without `OTP_SECRET`. A repeat registration of an UNVERIFIED email keeps the first name and password and only sends a new code (found in the UC-01 review).

## Before deploy
- **Trust proxy (Render):** `backend/src/app.js` uses `trust proxy 1`. Behind Vercel's `/api` rewrite and then Render there may be two proxies, so `req.ip` could be Vercel's address and every student would share one rate-limit bucket (10 registers or verifies per 15 minutes for everyone). On staging, log `req.ip` for a request from the browser. If it is not the student's IP, change the trust-proxy value (or read the client IP from `X-Forwarded-For`) and document it. Affects `registerLimiter`, `verifyLimiter`, `resendIpLimiter`.
- Review `npm audit` for dev dependencies (don't run `audit fix --force` blindly).
- Set production variables only in Render (`SMTP_*`, `MAIL_FROM`, `OTP_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` different from dev; never `DEV_LOG_OTP`, never `SEED_ADMIN_PASSWORD`). Update the .docx report Section 1.10 (Brevo SMTP).
- **Production Central Admin:** create it with a one-off script (for example `npm run create-admin`) with the email and password typed at run time, never stored in code or in a seed, and run it once against production. The dev admin from `npm run seed:dev` must never exist in production. (UC-02 spec; the script itself is a later task, not part of UC-02.)
- Login also uses per-IP rate limits, so the trust-proxy check above affects `loginIpLimiter` too.

## Next
1. Manual checks of UC-02 in the browser, then `/finish UC-02`.
2. UC-02 also needs: real pages behind the placeholder `#` links (Help Center and Contact Help Center, Terms of Service, Privacy Policy) in `AuthShell`, `RegisterForm`, `VerifyForm`, or keep them as placeholders and decide with the team.

## Build plan
Build 1 – Core platform
- [x] UC-01 Registration and Email Verification
- [ ] UC-02 Login and Session Management
  - Change `POST /api/auth/verify-otp` (built in UC-01) to also sign the student in (set the JWT cookies), and make the frontend verify page redirect to the placeholder `/dashboard` instead of `/login` (decided in the UC-02 spec; the design's profile setup, step 3 of 3, arrives with UC-03, which then changes the redirect to profile setup). Update its tests and `api-contract.md`.
- [ ] UC-24 Password Recovery and Change
  - Forgot password must also work for UNVERIFIED accounts; a successful reset also verifies the email.
  - **A password change or reset must increment `user_account.token_version`** (atomic `increment`, same transaction), so every older refresh token is refused (UC-02 spec; SRS: a password change ends old sessions). Add a test for it.
  - `/forgot-password` is a placeholder link today (verify page "already started registering" message, `AuthShell`, `RegisterForm`); build the page here.
- [ ] UC-04 Role and University Access Control
- [ ] UC-19 University and Student Management (admin; no screens yet)
  - **Suspending a student must increment `user_account.token_version`** (atomic `increment`, same transaction), so their refresh tokens stop working at once (their access token lasts at most 15 minutes more). Add a test for it. Deactivating a university takes effect at the next login or refresh through the university check.
  - Build the admin UI over the existing `setting`, `university` and `university_domain` tables (created in UC-01) and replace seed-only data management. Changing `welcome_bonus` must affect only new registrations.
  - Confirm the full approved-domain list for each university (students and staff); manage it from the admin UI instead of the seed.
- [ ] UC-03 Profile Management
- [ ] UC-05 Gig Management and Cheating Filter
- [ ] UC-17 Content Moderation (flagged gigs part; review reports come with UC-14)
- [ ] UC-06 Browse, Search and Recommendations
- [ ] UC-07 View Provider Profile

Build 2 – Transactions and trust
- [ ] UC-08 Wallet and Top-Up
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


