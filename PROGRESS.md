# UniSpace progress

## Current
- Use case: none yet. Task 0 (setup) is built; next is `/spec UC-01`.
- Task: Task 0 done and checked (backend in ES modules, chai-backend layout, Vitest + Supertest; frontend under `src/`); ready to commit.
- Branch: chore/task-0-setup (not pushed yet)
- Notes: frontend and backend scaffolded; 3 Vitest tests pass; frontend lint clean; `/api/healthcheck` checked end to end through the `/api` rewrite. Every response uses the `{ statusCode, data, message, success }` envelope. FYP doc split into docs/srs; 101 user screens in docs/design/user.

## Next
1. **Neon: done.** `backend/.env` = dev branch, `backend/.env.test` = test branch, checked: different endpoints, both connect, no migrations yet. Production strings go only into Render's environment variables when we deploy. After every new migration, run `npm run migrate:test`.
2. Commit, push `chore/task-0-setup`, open a PR into `main`.
3. `/spec UC-01`.
Known: `npm audit` reports vulnerabilities in dev dependencies; review before the first deploy, don't run `audit fix --force` blindly.

## Build plan
Build 1 – Core platform
- [ ] UC-01 Registration and Email Verification
- [ ] UC-02 Login and Session Management
- [ ] UC-24 Password Recovery and Change
- [ ] UC-04 Role and University Access Control
- [ ] UC-19 University and Student Management (admin; no screens yet)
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
