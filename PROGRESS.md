# UniSpace progress

## Current
- Use case: UC-01 (spec committed: `specs/UC-01-registration.md`).
- Task: tasks 1 to 5 (backend) are committed; task 6 (frontend `/register`) is built, lint and build pass, not yet committed. 73 backend tests pass. Packages zod, bcryptjs, nodemailer, express-rate-limit are installed. `backend/.env` needs `OTP_SECRET`, `SMTP_USER`, `SMTP_PASS` (Gmail app password) before a real email can be sent by hand. Next is `/task UC-01 7` (frontend verify page `/verify-email`; it reads `?email=` and `?sent=0` from the register page).
- UC-01 follow-ups (small, not in a task yet):
  - Add the university name to the `POST /api/auth/register` response (and `api-contract.md`), so the register page can show "University detected: University of Gujrat" as in `register--email-already-exists`.
  - Frontend tests (decide after Build 1): no test runner on the frontend yet; adding Vitest and Testing Library needs a new package, so it needs approval.
- Test tip: Neon free tier wakes slowly, so the first requests of a run can exceed Prisma's 5 s transaction timeout or Vitest's 5 s/10 s defaults and fail (not a code bug). Rerun, or use `npx vitest run --testTimeout=60000 --hookTimeout=60000`.
- Branch: feat/UC-01-registration
- Notes: Task 0 (setup) is merged (PR #1). Frontend and backend scaffolded; 3 Vitest tests pass; frontend lint clean; `/api/healthcheck` checked end to end through the `/api` rewrite. Every response uses the `{ statusCode, data, message, success }` envelope. FYP doc split into docs/srs; 101 user screens in docs/design/user.

## Next
1. **Neon: done.** `backend/.env` = dev branch, `backend/.env.test` = test branch, checked: different endpoints, both connect, no migrations yet. Production strings go only into Render's environment variables when we deploy. After every new migration, run `npm run migrate:test`.
2. Review and commit `specs/UC-01-registration.md` and `docs/decisions/0002-settings-table-and-seed.md`.
3. `/task UC-01 1`.
Known: `npm audit` reports vulnerabilities in dev dependencies; review before the first deploy, don't run `audit fix --force` blindly.

## Build plan
Build 1 – Core platform
- [ ] UC-01 Registration and Email Verification
- [ ] UC-02 Login and Session Management
  - Change `POST /api/auth/verify-otp` (built in UC-01) to also sign the student in (set the JWT cookies), and make the frontend verify page redirect to profile setup (step 3 of 3) instead of `/login`, so the flow matches the design: register → verify → profile setup. Update its tests and `api-contract.md`.
- [ ] UC-24 Password Recovery and Change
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
