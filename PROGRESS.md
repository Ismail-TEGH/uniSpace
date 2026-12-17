# UniSpace progress

## Current
- Use case: none. UC-01 is finished and merged (PRs #2 and #3; see "Done").
- UC-01 follow-ups (small, not in a task yet):
  - Add the university name to the `POST /api/auth/register` response (and `api-contract.md`), so the register page can show "University detected: University of Gujrat" as in `register--email-already-exists`.
  - Frontend tests (decide after Build 1): no test runner on the frontend yet; adding Vitest and Testing Library needs a new package, so it needs approval.
  - UC-01 acceptance criteria that need a person (register, verify in the browser, resend, lock, redirect) are to be run by hand before the PR is merged.
- Test tip: Neon free tier wakes slowly, so the first requests of a run can exceed Prisma's 5 s transaction timeout or Vitest's 5 s/10 s defaults and fail (not a code bug). Rerun, or use `npx vitest run --testTimeout=60000 --hookTimeout=60000`.
- Notes: Every response uses the `{ statusCode, data, message, success }` envelope. 86 backend tests pass (run in Neon test branch). Email goes through Brevo SMTP configured from `.env` (decision 0003, `npm run smtp:test -- <email>`); `DEV_LOG_OTP=true` with `NODE_ENV=development` (both in your local `backend/.env`) prints the OTP in the dev terminal only. The server now refuses to start without `OTP_SECRET`. A repeat registration of an UNVERIFIED email keeps the first name and password and only sends a new code (found in the UC-01 review).

## Before deploy
- **Trust proxy (Render):** `backend/src/app.js` uses `trust proxy 1`. Behind Vercel's `/api` rewrite and then Render there may be two proxies, so `req.ip` could be Vercel's address and every student would share one rate-limit bucket (10 registers or verifies per 15 minutes for everyone). On staging, log `req.ip` for a request from the browser. If it is not the student's IP, change the trust-proxy value (or read the client IP from `X-Forwarded-For`) and document it. Affects `registerLimiter`, `verifyLimiter`, `resendIpLimiter`.
- Review `npm audit` for dev dependencies (don't run `audit fix --force` blindly).
- Set production variables only in Render (`SMTP_*`, `MAIL_FROM`, `OTP_SECRET` different from dev; never `DEV_LOG_OTP`). Update the .docx report Section 1.10 (Brevo SMTP).

## Next
1. `/spec UC-02`, then build UC-02 (Login and Session Management), including the `verify-otp` change in the build plan below.
2. UC-02 also needs: real pages behind the placeholder `#` links (Help Center and Contact Help Center, Terms of Service, Privacy Policy) in `AuthShell`, `RegisterForm`, `VerifyForm`, or keep them as placeholders and decide with the team.
## Build plan
Build 1 – Core platform
- [x] UC-01 Registration and Email Verification
- [ ] UC-02 Login and Session Management
  - Change `POST /api/auth/verify-otp` (built in UC-01) to also sign the student in (set the JWT cookies), and make the frontend verify page redirect to profile setup (step 3 of 3) instead of `/login`, so the flow matches the design: register → verify → profile setup. Update its tests and `api-contract.md`.
- [ ] UC-24 Password Recovery and Change
  - Forgot password must also work for UNVERIFIED accounts; a successful reset also verifies the email.
  - `/forgot-password` is a placeholder link today (verify page "already started registering" message, `AuthShell`, `RegisterForm`); build the page here.
- [ ] UC-04 Role and University Access Control
- [ ] UC-19 University and Student Management (admin; no screens yet)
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


