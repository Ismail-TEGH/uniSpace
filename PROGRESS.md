# UniSpace progress

## Current
- Use case: UC-24 (branch `feat/UC-24-password-recovery`, spec `specs/UC-24-password-recovery-and-change.md`). Tasks 1 to 7 done (task 7: shared `components/ui/Notice.js` and `Card.js` (sizes sm 480 / md 500 / lg 560) now used by the four auth forms, copies deleted; task 6: `/forgot-password` steps 3 and 4, with the four steps split into `components/auth/forgot/`; task 5: `/forgot-password` steps 1 and 2 in `ForgotForm.js`; spec now has task 7 = extract the shared `Notice`/`Card`, task 8 = `/settings/password`, task 9 = docs; `POST /api/auth/forgot-password`; private `activateAccount(tx, user)` helper extracted from `verifyOtp`; `POST /api/auth/reset-password`; `POST /api/auth/change-password`; 185 backend tests pass). Backend of UC-24 is complete. Next: task 8 (`/settings/password`). (UC-02 is finished, see "Done"; its PR still has to be merged.)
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
1. Commit, push, review and merge the UC-02 PR, then `/clear`.
2. `/spec UC-24` (Password Recovery and Change): next in the Build 1 order. It must raise `token_version` on a reset or change.

## Build plan
Build 1 – Core platform
- [x] UC-01 Registration and Email Verification
- [x] UC-02 Login and Session Management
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


