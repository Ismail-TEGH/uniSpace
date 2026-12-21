# UniSpace Handbook

A guide to the project for the team, in simple words. It is built from the real code, the specs, `api-contract.md`, `docs/decisions/`, `docs/srs/05-decisions.md` and `docs/LEARNING.md`.

- **Last updated:** 2026-12-21, UC-03 finished (UC-01, UC-02, UC-24 and UC-03 are built).
- **Keep it true:** `/finish` updates this file for each use case. If the code and this file disagree, the code wins and this file has a bug.
- **Reading order for files:** see [READING-PLAN.md](READING-PLAN.md). **Where we are:** [PROGRESS.md](../PROGRESS.md).

## Contents
1. [The big picture](#1-the-big-picture)
2. [Folder map](#2-folder-map)
3. [Request flows](#3-request-flows)
4. [Database](#4-database)
5. [Security](#5-security)
6. [Decisions](#6-decisions)
7. [Environments](#7-environments)

---

## 1. The big picture

**What UniSpace is.** A marketplace for students of one university, built for a BSSE final year project at the University of Gujrat. Students can:

- **Tutor** each other (online sessions in a virtual room, recorded and transcribed).
- **Freelance** (a student delivers work for another student).
- **Barter** (a "pact": two sessions, no money).

Paid bookings use **escrow**: the money is held until the student confirms, and an **admin** decides disputes. Students register with an approved university email and **only ever see their own university's data**.

**Currencies.** Campus Credits (CC) are free credits (a welcome bonus of 2). Real Coin (RC) is bought through Safepay (sandbox). Both are whole numbers.

**What is built today (Build 1).**

| Use case | What it gives the student | Status |
| --- | --- | --- |
| UC-01 | Register, verify the email with a 6-digit code, welcome bonus | Done |
| UC-02 | Log in, stay signed in (refresh), log out | Done |
| UC-24 | Forgot password, reset, change password | Done |
| UC-03 | Profile, skills, courses, weekly availability, picture | Done (browser checks still by hand) |
| UC-04 onward | Roles, gigs, wallet, bookings, barter, reviews, admin, room | Not started (see `docs/srs/use-cases/`) |

### How the pieces connect

```mermaid
flowchart LR
  B["Browser<br/>(student)"] -->|"fetch /api/..."| N["Next.js on Vercel<br/>pages + /api rewrite"]
  N -->|"rewrite: same origin"| E["Express on Render<br/>routes, validators, services"]
  E -->|"Prisma + pg adapter<br/>pooled URL"| D[("Neon PostgreSQL")]
  E -->|"SMTP, after commit"| M["Brevo<br/>emails the codes"]
  B -->|"presigned PUT<br/>straight to the bucket"| R[("Cloudflare R2<br/>pictures, files")]
  E -->|"signs the URL, HEAD and DELETE<br/>(no file passes through Express)"| R
```

Reading the diagram:

1. The browser only ever calls **its own domain** (`/api/...`). Next.js forwards the call to Express ([`frontend/next.config.mjs`](../frontend/next.config.mjs)). One origin means the httpOnly cookies work with no CORS set-up.
2. Express runs each request through **routes → middlewares → validator → controller → service → Prisma**. Only the service has business rules.
3. Prisma talks to Neon through the **pooled** URL ([`backend/src/db/index.js`](../backend/src/db/index.js)).
4. Emails (Brevo) are sent **after** the database commit, from [`mail.service.js`](../backend/src/services/mail.service.js).
5. R2 (UC-03 pictures; later UC-05, UC-23): the browser uploads a file **directly** to R2 with a **presigned URL** that Express signs. The file never passes through our free Render server.
6. Not built yet: Safepay (UC-08), Agora (UC-21), AssemblyAI (UC-22), node-cron jobs (UC-16).

### The layers (the one rule to remember)

`route → middleware → validator → controller → service → Prisma`

| Layer | Job | Never does |
| --- | --- | --- |
| Route | Connect a path to its middlewares and one controller | Logic |
| Middleware | Rate limit, check the cookie, validate | Business rules |
| Validator (zod) | Reject bad input with 400 and `fields` | Database work |
| Controller | Read `req`, call one service, send an `ApiResponse` | Rules, Prisma |
| Service | Every business rule and every Prisma query | Know about HTTP cookies |

This is **separation of concerns**: when a rule changes, you know the one file to open.

---

## 2. Folder map

```
unispace/
  CLAUDE.md, PROGRESS.md, api-contract.md   rules, status, every endpoint
  specs/            one spec per use case (the source of truth for a task)
  docs/             SRS split into files, decisions, LEARNING, this handbook
  backend/          Express + Prisma (Render)
  frontend/         Next.js (Vercel)
  .claude/          skills (/spec /task /finish /quiz), hooks, agents, rules
```

### Top level and docs

| Path | What it is |
| --- | --- |
| [`CLAUDE.md`](../CLAUDE.md) | Stack, commands, rules that always apply. Read first. |
| [`PROGRESS.md`](../PROGRESS.md) | Done, current task, next, open follow-ups. |
| [`api-contract.md`](../api-contract.md) | Every endpoint: request, response, error codes. Backend writes it, frontend reads it. |
| [`specs/`](../specs) | `UC-XX-*.md`: requirements, design, decisions, tasks, acceptance criteria and tests. |
| [`docs/srs/`](srs/README.md) | The FYP document split into files. `use-cases/` has one file per use case. [`05-decisions.md`](srs/05-decisions.md) lists the resolved decisions (A1 to A13 and more). |
| [`docs/decisions/`](decisions) | One file per big choice (0001 to 0005). |
| [`docs/design/`](design/INDEX.md) | Screens per use case and the [design system](design/design-system.md). Open one screen only when you build it. |
| [`docs/LEARNING.md`](LEARNING.md) | Team journal, one entry per finished use case. |
| [`docs/READING-PLAN.md`](READING-PLAN.md) | Which file to read, in which order. |

### Backend (`backend/`)

| Path | What it does |
| --- | --- |
| [`src/index.js`](../backend/src/index.js) | Entry: loads `.env`, refuses to start without `DATABASE_URL`, `OTP_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`. |
| [`src/app.js`](../backend/src/app.js) | Builds the Express app (json, cookies, routes, error handlers). Does not listen, so tests import it. |
| [`src/constants.js`](../backend/src/constants.js) | Every fixed number: OTP minutes, bcrypt cost, rate limits, profile limits. Import, never repeat. |
| [`src/db/index.js`](../backend/src/db/index.js) | The one Prisma client. |
| [`src/routes/`](../backend/src/routes) | `auth.routes.js`, `profile.routes.js`, `catalog.routes.js` wire each URL; `healthcheck.routes.js`. |
| [`src/validators/auth.validator.js`](../backend/src/validators/auth.validator.js) | zod schemas; trim and lower-case the email. |
| [`src/controllers/`](../backend/src/controllers) | Thin: call the service, set cookies, answer. |
| [`src/services/auth.service.js`](../backend/src/services/auth.service.js) | All auth rules, transactions and locks. |
| [`src/services/profile.service.js`](../backend/src/services/profile.service.js) | Profile load and save, completeness, `missingFor`, picture key checks. |
| [`src/services/storage.service.js`](../backend/src/services/storage.service.js) | The only file that imports the AWS SDK (R2): presigned PUT and GET, `HEAD`, `DELETE`. |
| [`src/services/mail.service.js`](../backend/src/services/mail.service.js) | The only file that knows the mail provider. |
| [`src/middlewares/`](../backend/src/middlewares) | `auth` (requireAuth), `validate`, `rateLimit`, `error`. |
| [`src/utils/`](../backend/src/utils) | `ApiError`, `ApiResponse`, `session.js` (JWT and cookie helpers), `normalize.js` (catalogue matching). |
| [`prisma/schema.prisma`](../backend/prisma/schema.prisma) | Tables. CHECKs, triggers and the exclusion constraint live in raw SQL migrations. |
| [`prisma/seed.js`](../backend/prisma/seed.js) | Starting data (see section 4). |
| [`tests/`](../backend/tests) | Vitest + Supertest, run on the Neon **test** branch. `setup.js` loads env. |
| [`scripts/smtp-test.js`](../backend/scripts/smtp-test.js) | Try the email login by hand. |
| `src/generated/prisma/` | Made by `prisma generate`. Never edit, not in git. |

### Frontend (`frontend/`)

| Path | What it does |
| --- | --- |
| [`next.config.mjs`](../frontend/next.config.mjs) | The `/api` rewrite to `BACKEND_URL`. |
| [`src/lib/api.js`](../frontend/src/lib/api.js) | The **only** place that calls the backend. Unwraps `data`, throws `ApiError`, refreshes once on 401. |
| `src/app/(auth)/` | register, verify-email, login, forgot-password pages. |
| `src/app/(app)/` | Signed-in pages: temporary `/dashboard`, `/settings`, `/profile`, `/profile/setup`. |
| `src/components/auth/` | The forms (own the state) and heroes. `forgot/` holds the four steps. |
| `src/components/ui/` | Shared: `Button`, `Input`, `Card`, `Notice`. |
| `src/components/settings/` | `AccountCard`, `ChangePasswordForm`, `LogoutCard`. |
| `src/app/globals.css`, `layout.js` | Design tokens (`@theme`) and fonts. |

A **page only composes components**. The form component next to it holds state and calls `apiFetch`.

### `.claude/` (how we work)

| Path | What it does |
| --- | --- |
| `skills/spec`, `task`, `finish`, `quiz` | `/spec UC-XX` writes the spec, `/task UC-XX N` builds one task, `/finish UC-XX` closes the use case, `/quiz` asks viva questions. |
| `agents/reviewer.md`, `test-writer.md` | Read-only reviewer; test writer. |
| `hooks/` | Block edits to secrets, `docs/original/` and committed migrations; format files; print progress at session start. |

---

## 3. Request flows

All responses use one envelope: `{ statusCode, data, message, success }`. Errors add `error: { code, fields? }`. Code checks `error.code`, never the message ([`api-contract.md`](../api-contract.md)).

**Shared path of every API call.** Browser `fetch("/api/...")` → Next.js rewrite → Express (`express.json`, `cookie-parser`) → router → … → `errorHandler` ([`error.middleware.js`](../backend/src/middlewares/error.middleware.js)), which turns any thrown `ApiError` into the standard error. Unknown errors become 500 `INTERNAL_ERROR` and are logged.

**How the OTP code works (used by 3 flows).** [`generateOtp`](../backend/src/services/auth.service.js) makes 6 digits with `crypto.randomInt`. [`hashOtp`](../backend/src/services/auth.service.js) stores an **HMAC-SHA256 with `OTP_SECRET`**, never the code. A code lives 10 minutes and locks after 5 wrong tries.

### 3.1 Register (UC-01)

Files: [`RegisterForm.js`](../frontend/src/components/auth/RegisterForm.js) → `POST /api/auth/register` → [`auth.routes.js`](../backend/src/routes/auth.routes.js) → [`auth.validator.js`](../backend/src/validators/auth.validator.js) → [`auth.controller.js`](../backend/src/controllers/auth.controller.js) → `register()` in [`auth.service.js`](../backend/src/services/auth.service.js).

1. The form checks the same rules as the server (quick feedback only) and calls `apiFetch`.
2. `registerLimiter` allows 10 requests per 15 minutes per IP.
3. `validate(registerSchema)` trims and lower-cases the email, checks name (2 to 100) and password (8 to 72, a letter, a digit). A bad body is a 400 with `fields`, before any bcrypt or database work.
4. The service finds the university from the email domain: personal domains give 422 `PERSONAL_EMAIL`, unknown give `DOMAIN_NOT_APPROVED`, switched off give `UNIVERSITY_INACTIVE`.
5. bcrypt (cost 12) hashes the password **before** the transaction, so no lock is held during the slow work.
6. One transaction: lock the user row `FOR UPDATE` → create the `UNVERIFIED` account (or reuse an unverified one) → retire old codes → store the new code hash.
7. After the commit, the code is emailed. If the send fails: 502 `EMAIL_SEND_FAILED`, the account stays, the student uses resend.
8. Repeat registration of an **unverified** email changes neither name nor password (a stranger could otherwise take over someone's email). It only sends a new code.
9. The frontend goes to `/verify-email?email=...`.

### 3.2 Verify (UC-01)

Files: [`VerifyForm.js`](../frontend/src/components/auth/VerifyForm.js), [`OtpInput.js`](../frontend/src/components/auth/OtpInput.js) → `POST /api/auth/verify-otp` → `verifyOtp()`.

1. IP limiter, then validate (6 digits).
2. One transaction. Lock order is fixed: **user, then the newest unused code row**, both `FOR UPDATE`. Two parallel verifies of one account queue up.
3. After the locks, re-check on fresh data: already verified (409), no live code (`OTP_INVALID`), `attempts >= 5` (`OTP_LOCKED`), older than 10 minutes (`OTP_EXPIRED`).
4. A wrong code adds 1 to `attempts` and **returns** the failure (not throws) so the transaction still commits and the count is kept. The error is thrown after the commit.
5. A right code: mark it used, then `activateAccount()` makes the account `ACTIVE` and verified, creates the wallet, and gives the welcome bonus (`setting.welcome_bonus`) with ledger key `welcome:<userId>`, all in the same transaction.
6. The controller sets the auth cookies **after** the commit. Today the page then goes to `/dashboard`; UC-03 will change it to `/profile/setup`.
7. Resend (`POST /api/auth/resend-otp`): same answer for unknown and verified emails; limits: 10 per IP per 15 minutes, 1 per 60 seconds per email, 5 per hour per email.

### 3.3 Login (UC-02)

Files: [`LoginForm.js`](../frontend/src/components/auth/LoginForm.js) → `POST /api/auth/login` → `login()` → [`session.js`](../backend/src/utils/session.js).

1. Limiters: 20 per IP, then (after validate) 10 per email, per 15 minutes.
2. The service finds the user, then runs `bcrypt.compare`. An **unknown email is compared against a dummy hash** so it takes as long as a wrong password.
3. Unknown email and wrong password give the same 401 `INVALID_CREDENTIALS`.
4. Only after the password is right are the states checked: not verified, suspended, university inactive (each a 403 with its own code).
5. `setAuthCookies` sets two cookies. The body holds the user but **no token**.
6. The login page switches on `error.code` to show the right design state.

### 3.4 Refresh (UC-02)

Files: [`api.js`](../frontend/src/lib/api.js) → `POST /api/auth/refresh` → `refresh()`.

1. Any call that answers 401 `UNAUTHORIZED` (and is not login, register, verify, resend, refresh or logout) makes `apiFetch` call refresh **once**, then repeat the original call **once**. Parallel failures share one refresh.
2. The refresh cookie is only sent to `/api/auth/*` (its path).
3. The service checks the signature, then loads the user and compares the token's `tv` with `user_account.token_version`. A mismatch is 401.
4. State is checked again (verified, not suspended, university active). **Role and universityId in the new token come from the database**, so a change since login takes effect here.
5. On 401 or 403 both cookies are cleared and the browser goes to `/login`. On a 5xx or network error the student stays signed in (the session may still be fine).

### 3.5 Logout (UC-02)

`POST /api/auth/logout` → `logout()`.

1. The controller clears both cookies **first**, so even if the database fails the browser has lost them.
2. If the refresh cookie is validly signed and its `tv` is current, `token_version` is raised by 1 (`updateMany ... increment`). That ends **every** refresh token on every device.
3. A bad or missing cookie still answers 200. An access token already issued works until it expires (at most 15 minutes).

### 3.6 Forgot and reset password (UC-24)

Files: [`ForgotForm.js`](../frontend/src/components/auth/ForgotForm.js) and the four step files in `components/auth/forgot/`.

**Step 1, ask for a code:** `POST /api/auth/forgot-password`.

1. Limits: 10 per IP, 1 per 60 s per email, 5 per hour per email (own counters, apart from resend).
2. Same 200 for an unknown email, the admin, and every student state. Nothing in the answer says who exists.
3. For a student: lock the user, retire old `RESET_PASSWORD` codes, store a new hash. The email is sent after the commit and **not awaited** (a slow or failed send must not make a real account look different). A failure is only logged.

**Step 2, code:** the page never calls the server. The code is checked together with the password in step 3.

**Step 3, new password:** `POST /api/auth/reset-password` with `email + code + newPassword` (decision 0005).

1. Validation runs first, so a weak password never burns an attempt.
2. bcrypt runs **before** the transaction, and also for an unknown email (equal timing).
3. One transaction: lock user → lock newest unused reset code → re-check locked, expired, hash → mark the code used → store the new hash, set `passwordChangedAt`, **raise `token_version` by 1** → if the account was unverified, `activateAccount()` too (the code proves the inbox is theirs).
4. After commit: a "password changed" email (not awaited). No cookie: the student goes to login.
5. Every `OTP_*` error sends the page back to the code step with the typed password kept.

### 3.7 Change password (UC-24)

[`ChangePasswordForm.js`](../frontend/src/components/settings/ChangePasswordForm.js) → `POST /api/auth/change-password`.

1. Limits: 20 per IP, then `requireAuth`, then validate, then 5 per 15 minutes per user id.
2. The user id comes from the access token, never the body.
3. bcrypt for the new hash first. Then one transaction: lock the user row → compare the current password (about 250 ms inside the lock, accepted and bounded by the limiter) → refuse `SAME_PASSWORD` → store the hash and raise `token_version`.
4. Wrong current password is **422** `CURRENT_PASSWORD_WRONG`, not 401, because the frontend turns every 401 into a refresh and a redirect to login.
5. The controller **re-issues this device's cookies** with the new `tv`, so this device stays signed in while all others are signed out (within 15 minutes for access tokens).

### 3.8 Profile save (UC-03)

Spec: [`specs/UC-03-profile-management.md`](../specs/UC-03-profile-management.md). Code: [`profile.service.js`](../backend/src/services/profile.service.js).

1. `/profile/setup` or `/profile` shows one form and one Save button. `GET /api/profile/me` returns the profile (an empty shape if none), `isComplete`, `completionPercent` and what is `missing`.
2. `PUT /api/profile/me` replaces the **whole** profile: fields, offered and wanted skill ids, course ids, availability slots. Repeating the same request gives the same result (idempotent by design).
3. The service locks only the student's own profile row (`FOR UPDATE`, filtered by `universityId` too), validates, replaces the sets in one transaction and recomputes `is_complete` there. The profile row is created on the first save. The answer is read inside the same transaction, so it is exactly what was saved.
4. A course id from another university is **404**, the same answer as a missing id. A body `universityId` is ignored.
5. Complete means: department, degree program, semester, at least one course, at least one offered skill. The percent counts 12 items ([`constants.js`](../backend/src/constants.js)). `missingFor(profile, feature)` tells gigs and bookings exactly what is missing.
6. The catalogue (`GET` and `POST /api/catalog/skills` and `/courses`) uses [`normalize.js`](../backend/src/utils/normalize.js), so `C++` equals `c++` and `CS-301` equals `CS 301`. Adding an existing name returns the existing entry.

### 3.9 Picture upload (UC-03, decision [0006](decisions/0006-profile-picture-presigned-put-with-head-check.md))

1. The browser asks `POST /api/profile/picture-upload-url` with `{ contentType, sizeBytes }`. Express checks JPG, PNG or WebP and 5 MB or less.
2. Express signs a **presigned PUT** for `profiles/<userId>/<uuid>.<ext>` (valid 5 minutes, length signed) and returns `{ uploadUrl, key }`. No file touches Express.
3. The browser `PUT`s the file straight to R2. Then it saves the profile with `pictureKey`.
4. On save, a key must match `profiles/<own id>/<uuid>.<ext>`. A changed key gets a `HEAD` request (exists, small enough, allowed type) before the transaction, so no lock is held during the network call. Under the lock the saved key is compared again: if another tab changed it meanwhile, the save is refused (400) instead of storing an unchecked key.
5. After the commit, the old object is deleted, not awaited; a failure is logged and leaves an orphan (cleanup job is a follow-up in `PROGRESS.md`).
6. Showing a picture uses a short-lived presigned download URL (`pictureUrl`, 5 minutes).
7. Packages `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`; the bucket needs a CORS policy for the browser PUT; R2 uses region `auto`.

---

## 4. Database

PostgreSQL on Neon, through Prisma ([`schema.prisma`](../backend/prisma/schema.prisma)). Rules Prisma cannot say (CHECKs, triggers, the exclusion constraint) are in raw SQL migrations. Never edit an applied migration; add a new one.

### Three isolation ideas

1. **Composite foreign keys (decision A6).** A child table stores its own `university_id` and points at `(parent id, university_id)`. The **database** refuses a row that links to another university's row, even if the code had a bug.
2. **Every query on a university-owned table filters by `universityId`**, taken from the token, never from the request. Another university's record answers **404**, the same as a missing record, never 403.
3. **Global tables** have no `university_id`: `university`, `university_domain`, `skill`, `setting`.

### Tables

| Table | Why it exists | Key rules |
| --- | --- | --- |
| `university` | The list of universities. | `name` unique; `is_active` switch. Global. |
| `university_domain` | Which email domains belong to which university. | `domain` unique, lower-case; own `is_active`. |
| `user_account` | Every student and the admin. | `email` unique (lower-case); `role`; `status` (UNVERIFIED, ACTIVE, SUSPENDED); `token_version`; `password_changed_at`. `chk_user_scope`: `university_id` is null **only** for the admin. Unique `(id, university_id)` is the target of child keys. |
| `otp_code` | Email-verify and reset codes. | Stores only the **HMAC hash**; `purpose` (VERIFY_EMAIL or RESET_PASSWORD); `attempts` 0 to 5 (`chk_otp_attempts`); `used_at`; `expires_at`. Child of `user_account` with the composite key. |
| `wallet` | One wallet per student (CC and RC). | One per user (`uq_wallet_user`); `chk_balance`: never negative; whole numbers. |
| `wallet_transaction` | The money ledger. | **Append-only**: a trigger blocks UPDATE and DELETE. `idempotency_key` unique (`welcome:<userId>`), so the same event can never be written twice. `amount > 0`; the direction says add or take. |
| `setting` | Values the admin can change (`welcome_bonus`). | Global key and value. Read at verification time. |
| `profile` | The student's profile (UC-03). | PK is `user_id`; composite key to `user_account`; `chk_semester` 1 to 12; `is_complete` stored and recomputed on each save; `picture_key` is the R2 key (not in the SRS dictionary, decision recorded); `rating_*` filled later by UC-14. Created on first save. |
| `skill` | Global skill catalogue. | `normalized_name` unique (so `C++` = `c++`); `created_by_id` null = seeded. |
| `course` | Courses of one university. | Unique `(university_id, normalized_code)` (so `CS-301` = `CS 301`, and the same code in two universities is fine); unique `(id, university_id)`. |
| `user_skill` | A student's offered or wanted skills. | Unique `(user, skill, kind)`; own `university_id`; deleted with the profile; a skill still in use cannot be deleted. |
| `user_course` | Courses a student can teach. | Unique `(user, course)`; the course key includes `university_id`, so another university's course is **impossible**. |
| `availability` | Weekly slots in `Asia/Karachi`. | Day 1 to 7, start and end in minutes, 30-minute steps, at least 30 minutes, same day; an **exclusion constraint** (`btree_gist`) forbids overlap per student. It is only a template; real bookings (UC-09) use exact timestamps. |

### Locks and transactions (the rules we follow)

- Any change to money or state runs in **one transaction** with `SELECT ... FOR UPDATE`.
- **Global lock order:** user → wallets (lowest id first) → booking → escrow hold → other rows (OTP, pact, dispute). The same order everywhere prevents deadlocks.
- **State check after the lock**, on fresh data, then write.
- **Idempotency keys** on every ledger row. **Emails after commit.**
- bcrypt and other slow work run **before** the transaction. The one exception is the current-password compare in `changePassword`, which needs the locked row's hash (accepted, bounded by a limiter).
- Failures that must keep a write (a wrong-code attempt) are **returned** inside the transaction and thrown after it commits.
- Prisma's transaction timeout is 5 seconds. A cold Neon can exceed it, so the first test of a run may fail (rerun; see `PROGRESS.md` test tip).

### Seed ([`prisma/seed.js`](../backend/prisma/seed.js))

| Command | What it adds |
| --- | --- |
| `npm run seed` | **Production-safe** real data: `welcome_bonus`, University of Gujrat and its domains, the 40 global skills. Safe to run twice (upserts), never undoes admin changes. |
| `npm run seed:dev` | The above plus the test university (`test.unispace.example`), sample UoG courses and the dev admin (`SEED_ADMIN_PASSWORD`). Dev and test only. |

---

## 5. Security

### Cookies and JWT ([`session.js`](../backend/src/utils/session.js), decision 0004)

| Item | Value |
| --- | --- |
| Access cookie | `access`, path `/`, 15 minutes, JWT holding `sub`, `role`, `universityId` |
| Refresh cookie | `refresh`, path `/api/auth` (only sent to auth routes), 7 days, JWT holding `sub` and `tv` |
| Flags | `HttpOnly` (JavaScript cannot read it), `SameSite=Lax`, `Secure` in production |
| Signing | HS256 with **two different secrets**; the algorithm is pinned on verify, so a token signed another way (or `none`) is refused |
| Storage | **Never** `localStorage`. The body of a response never holds a token. |

- `requireAuth` only checks the access token's signature and expiry. It reads **no database**, so requests are fast and Neon can sleep.
- The database is read at login, refresh and `/me`. That is where role, university and account state are re-checked.
- `universityId` always comes from the token, which came from the database. Never from the request.
- **CSRF:** `SameSite=Lax` plus JSON POSTs through the same-origin proxy. No CSRF token needed.

### `token_version` (the revoke switch)

`user_account.token_version` is an integer. Each refresh token carries the value (`tv`). Raising it by one, atomically, ends **every** refresh token of that user on every device. It is raised by: logout, password reset, password change (and suspension later, UC-19). Cost: one column and no extra read per request.

What it does **not** do: an access token already issued works until it expires (at most 15 minutes), and logging out on one device logs out all devices. Both are accepted trade-offs.

### Rate limits ([`rateLimit.middleware.js`](../backend/src/middlewares/rateLimit.middleware.js), numbers in `constants.js`)

| Endpoint | Limits |
| --- | --- |
| register, verify-otp | 10 per 15 min per IP |
| login | 20 per IP and 10 per email, per 15 min |
| resend-otp, forgot-password | 10 per IP per 15 min; 1 per 60 s per email; 5 per hour per email |
| reset-password | 10 per IP per 15 min (the 5-attempt code lock protects each code) |
| change-password | 20 per IP, 5 per user, per 15 min |
| catalogue create (`POST /api/catalog/...`) | 20 per hour per student |

- A blocked request gets the normal error shape: 429 `RATE_LIMITED`.
- The counters are **in memory**: fine for one Render instance, and they reset on restart. At scale they move to Redis.
- Order in the route matters: per-IP first, then `validate` (it cleans the email), then the per-email limiter.
- `trust proxy` is set to 1, otherwise every request behind Render looks like one IP.

### OTP hashing

- 6 digits from `crypto.randomInt` (not `Math.random`).
- Stored as **HMAC-SHA256 with `OTP_SECRET`**. A leaked table cannot be reversed by trying all 1,000,000 codes without the secret. The server refuses to start without the secret.
- Compared with `timingSafeEqual`.
- Valid 10 minutes; the 5th wrong try locks it (`OTP_LOCKED`); a new code retires older unused ones.
- Passwords use **bcrypt cost 12**.

### Same-answer rules (never reveal who is registered)

| Where | Rule |
| --- | --- |
| login | Unknown email and wrong password: same 401, and the same time (dummy hash compare). State errors (unverified, suspended) appear only **after** the password is right. |
| resend-otp, forgot-password | Same 200 for unknown, verified, admin or any state. |
| verify-otp, reset-password | Unknown email answers `OTP_INVALID`, like a wrong code. |
| forgot-password email | Not awaited, so a real account is not noticeably slower (a few tens of ms remains, accepted). |
| Another university's record | 404, same as a missing one. |
| Per-email limits | Count every request for that email, known or not. |

### Other rules

- Secrets only in `.env` files; they are never committed or read by Claude.
- Input is validated at the boundary (zod); the client's own checks are only for quick feedback.
- Never hide an error: unexpected errors are logged with `console.error` and become 500.
- Neon free tier: no keep-alive pings and no polling jobs that wake the database.

---

## 6. Decisions

"Chose / Rejected / Why" for each. Sources are linked. The full numbered list of SRS decisions is in [`docs/srs/05-decisions.md`](srs/05-decisions.md).

### Written decision records (`docs/decisions/`)

| # | Chose | Rejected | Why |
| --- | --- | --- | --- |
| [0001](decisions/0001-claude-code-spec-driven-workflow.md) | One Claude Code session, one use case at a time from a written spec (`/spec`, `/task`, `/finish`) | Two agents (frontend, backend) as the FYP doc planned; free prompting with no specs | Plans are approved before code; specs, PRs and LEARNING let teammates follow; small sessions save quota. |
| [0002](decisions/0002-settings-table-and-seed.md) | `setting` table (`welcome_bonus = 2`) and an idempotent seed for universities and domains | Bonus in `constants.js`; seed only | Matches the data model; the bonus can change without a deploy; UC-19 only adds a UI. |
| [0003](decisions/0003-email-via-brevo.md) | Brevo SMTP chosen from `.env` (Gmail kept as fallback by config); dev-only `DEV_LOG_OTP` | Staying on Gmail; a provider HTTP SDK | Gmail did not reach university inboxes. Same Nodemailer, no new package, switch by `.env` only. |
| [0004](decisions/0004-session-tokens-jwt-with-token-version.md) | 15-minute access and 7-day refresh JWT in httpOnly cookies; revoke with `token_version` | Stored rotating refresh tokens; server sessions; `localStorage` | One column and no read per request, so Neon can sleep. Cost: no per-device logout. |
| [0005](decisions/0005-password-reset-in-one-call.md) | One `POST /reset-password` with email, code and new password; reuse `otp_code` | Two calls with a reset token; an emailed link | Fewer endpoints and states; same helpers as UC-01. Cost: a wrong code is found at the last step. |
| [0006](decisions/0006-profile-picture-presigned-put-with-head-check.md) | Presigned PUT straight to R2, key checked by `HEAD` on save, old object deleted after commit | Upload through Express; presigned POST with a size policy | No file through the free Render instance, no third package. Cost: orphan files need a cleanup job later. |

### SRS decisions that shape the code ([`05-decisions.md`](srs/05-decisions.md))

| Decision | Chose | Why |
| --- | --- | --- |
| A1 | A CONFIRMED booking is cancelled by a request the provider accepts (full refund); declined or unanswered goes to the admin | Both sides are protected; the admin decides disputes. |
| A2 | PENDING, CONFIRMED and IN_PROGRESS bookings block the time slot | No double booking. |
| A3, A4 | Barter dispute: admin decides each unconfirmed session; session 1 must be confirmed before session 2 | No money in barter; order is clear. |
| A5 | Two nullable columns `reminder_24h_sent_at` and `reminder_48h_sent_at`, set by a conditional update | A job can run twice and send one reminder. |
| **A6** | Child tables carry `university_id` with a composite foreign key | The database itself refuses cross-university rows. |
| A7 | Freelance has a delivery deadline, no scheduled time | No overlap check needed. |
| A8 | Top-up is 10 to 500 Real Coin | Fixed limits. |
| A9, A10 | Equal recommendation weights in config; transcripts by webhook first, polling as fallback | Tunable without code; a missed webhook is recovered. |
| A11, A12 | Recordings deleted after 30 days, files after 90; a FAILED recording is final | Privacy and storage cost. |
| A13 | Notification emails drafted and approved by the team | Wording is a team call. |

### Settled points that touch built code

| Point | What was settled |
| --- | --- |
| Reset verifies an unverified account (UC-24) | The code proves the inbox is theirs, so the account is verified, with wallet and welcome bonus once. |
| Old sessions after reset or change | Refresh tokens end at once (`token_version`); access tokens within 15 minutes; no per-request check. |
| Profile picture key (UC-03) | New nullable `picture_key`; JPG, PNG or WebP up to 5 MB, by presigned URL. |
| Skill and course catalogue (UC-03) | Seeded starter list plus student-added entries, normalised before de-duplication, with creator stored for later admin review. |
| Weekly availability (UC-03) | Day plus minutes since midnight, 30-minute steps, no overlap, `Asia/Karachi`; only a template. |
| Profile completeness (UC-03) | Complete = department, degree program, semester, one course, one offered skill; the rest only raise the percent. |

### UC-03 spec decisions ([`specs/UC-03-profile-management.md`](../specs/UC-03-profile-management.md))

| Chose | Rejected | Why |
| --- | --- | --- |
| Seeded catalogue plus student-added entries | Seeded-only (admin has no UI until UC-19); free text only | Good matching in search without an admin screen. |
| One `PUT /api/profile/me` replaces the whole profile | One endpoint per field group | One Save button; naturally repeat-safe. |
| Presigned PUT with a signed length | Upload through Express; presigned POST with a size policy | A 5 MB file never passes the free Render instance; the POST option needs a third package. |
| Create the profile row on the first save | Create it in `activateAccount` | UC-01 and UC-24 stay unchanged. |
| Free-text department and degree program | A fixed list per university | A list needs an admin screen (UC-19). Cost: weaker filtering in UC-06. |

### Smaller choices worth knowing

| Choice | Why | Source |
| --- | --- | --- |
| Express 5, no `asyncHandler` | Express 5 forwards errors from async code | `backend/CLAUDE.md` |
| Prisma 7 with the pg adapter and the pooled Neon URL | Required by Prisma 7; pooled URL suits serverless Postgres | `db/index.js` |
| zod for validation | One library for backend and form checks | `backend/CLAUDE.md` |
| Same-origin `/api` rewrite | Cookies work, no CORS, CSRF risk is smaller | `next.config.mjs`, decision 0004 |
| 422 for wrong current password, not 401 | The frontend turns every 401 into a refresh and a redirect | [`api-contract.md`](../api-contract.md) |
| Shared `Notice` and `Card` in `components/ui` | DRY after four forms used copies | [`LEARNING.md`](LEARNING.md), UC-24 |
| No frontend test runner yet | A new package needs approval; decide after Build 1 | `PROGRESS.md` |

### Accepted limits (known and written down)

- Rate limiters are in memory (one instance only).
- A refresh token already used stays valid until it expires or the version changes (no reuse detection).
- A suspended student keeps API access for at most 15 minutes.
- The per-email login limiter also counts successful logins, so ten bad attempts lock a known email for 15 minutes.
- Uploaded pictures that are never saved, and old pictures whose delete failed, stay in R2 until a cleanup job exists.
- A presigned PUT proves only the declared type and length; the file's real content is not inspected.
- The signed-in app shell (sidebar and top bar) is not built yet; `/dashboard`, `/profile`, `/profile/setup` and `/settings` have a temporary header.
- At 1 million students: Redis limiters, a stored token table for per-device sessions, a queue for email, cached settings.

---

## 7. Environments

Three Neon **branches** keep data apart: **dev**, **test**, **production**.

| | Dev | Test | Production |
| --- | --- | --- | --- |
| Used for | Daily work, `migrate dev`, manual checks | `npm test` | The real app |
| Database | Neon `dev` branch | Neon `test` branch | Neon `production` branch |
| Backend | Your machine, `npm run dev` | Supertest imports `app.js` (no port) | Render |
| Frontend | Your machine, `npm run dev` | Not tested yet (by hand) | Vercel |
| Env source | `backend/.env`, `frontend/.env` | `.env`, then `.env.test` on top (`override`) | Render and Vercel dashboards only |
| Tables come from | `npx prisma migrate dev` | `npm run migrate:test` | `prisma migrate deploy` on deploy |
| Seed | `npm run seed:dev` | Created by tests | `npm run seed` (real data only) |
| Email | Brevo, or the OTP printed in the terminal | Mocked (no real mail) | Brevo |

**Why this is safe.** Production connection strings live **only** on Render, never in a local file, so `migrate dev` can never touch production. `.env.test` holds only `DATABASE_URL` and `DIRECT_URL`, so tests never see dev data. Tests never send real email or touch real money.

### Backend variable names ([`backend/.env.example`](../backend/.env.example))

| Name | What it is |
| --- | --- |
| `PORT` | Server port. |
| `DATABASE_URL` | Neon **pooled** URL (host has `-pooler`). Used by the app at runtime. |
| `DIRECT_URL` | Neon **direct** URL. Used only by migrations. |
| `OTP_SECRET` | HMAC key for code hashes. Changing it invalidates unused codes. |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different secrets for the cookies. Changing one logs everybody out. |
| `SEED_ADMIN_PASSWORD` | Password of the dev admin. **Dev only**; never set on Render. |
| `SMTP_USER`, `SMTP_PASS` | Mail login and key (Brevo: SMTP login and SMTP key, not the account password). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Provider settings. Empty means Gmail. Brevo: `smtp-relay.brevo.com`, `587`, `false`. |
| `MAIL_FROM` | Sender address; with Brevo it must be a verified sender. |
| `DEV_LOG_OTP`, `NODE_ENV` | Dev only: print the code in the terminal when `NODE_ENV=development` **and** `DEV_LOG_OTP=true`. Never on Render. |
| `R2_ENDPOINT`, `R2_BUCKET` | Cloudflare R2 account endpoint and bucket name (`unispace-dev` for dev). Not checked at start-up: only picture endpoints fail without them (502). |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | R2 API token. Secret; set on Render, never committed. |

`src/index.js` refuses to start without `DATABASE_URL`, `OTP_SECRET`, `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

Later names: Safepay, Agora, AssemblyAI keys.

### Frontend variable names ([`frontend/.env.example`](../frontend/.env.example))

| Name | What it is |
| --- | --- |
| `BACKEND_URL` | Where the `/api` rewrite sends requests. Local default `http://localhost:4000`; on Vercel, the Render URL. |

### What lives where

| Place | What lives there |
| --- | --- |
| **Vercel** | The Next.js app and `BACKEND_URL`. |
| **Render** | The Express app, all backend secrets, the production `DATABASE_URL`. Runs `prisma migrate deploy`. |
| **Neon** | PostgreSQL with the three branches. Free tier sleeps when idle, so we never ping it. |
| **Brevo** | Sends the email codes; sender and domain are verified there and in DNS. |
| **Cloudflare R2** | Profile pictures (UC-03); later gig and session files. Files are retained by the rules in A11. |
| **GitHub** | Code and PRs; one branch per use case: `feat/UC-XX-name`. |
| **Your machine** | `.env` and `.env.test` (never committed). |

### Commands

| Where | Command | What it does |
| --- | --- | --- |
| backend | `npm run dev` | Start with auto-restart. |
| backend | `npm test` | Run all tests on the Neon test branch. |
| backend | `npm run migrate:test` | Apply migrations to the test branch (after each new migration). |
| backend | `npx prisma migrate dev` | Create or apply a migration on dev (ask first). |
| backend | `npx prisma generate` | Rebuild the Prisma client. |
| backend | `npm run seed` or `seed:dev` | Starting data. |
| backend | `npm run smtp:test -- you@uog.edu.pk` | Send one real test email. |
| frontend | `npm run dev`, `npm run lint` | Run and lint. |

**Test tip.** Neon wakes slowly, so the first requests of a run can time out (not a code bug). Rerun, or: `npx vitest run --testTimeout=60000 --hookTimeout=60000`.
