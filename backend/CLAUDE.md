# Backend rules (Express + Prisma + Neon)

## ES modules
`"type": "module"`. Use `import`/`export` only, never `require`. Relative imports include the `.js` extension (`import x from '../services/auth.service.js'`).

## Folder layout (fixed)
```
backend/
  prisma/schema.prisma, prisma/migrations/
  prisma.config.js
  src/index.js           loads dotenv, checks only the critical env vars, starts the server
  src/app.js             express app, middlewares, routes (no env or database loading)
  src/constants.js       CC/RC, 6h/24h/48h/72h limits
  src/db/index.js        the single Prisma client: import prisma from '../db/index.js'
  src/generated/prisma/  generated Prisma client: never edit, git-ignored
  src/routes/ controllers/ services/ validators/ middlewares/ jobs/
  src/utils/             ApiError.js, ApiResponse.js, session.js (JWT and cookie helpers)
  scripts/               one-off dev scripts (smtp-test.js)
  tests/                 setup.js + *.test.js
```
File names: `user.routes.js`, `user.controller.js`, `booking.service.js`, `booking.validator.js`, `auth.middleware.js`. Create a folder or file only when the task needs it.

## Layers (fixed)
`routes/` → `middlewares/` → `validators/` → `controllers/` → `services/` → Prisma (`src/db/index.js`)
- **Routes** only wire a path to middlewares, a validator and one controller.
- **Validators** reject bad input at the boundary with a 400 and field errors. Validation library: zod.
- **Controllers** stay thin: read `req`, call one service, send an `ApiResponse`. No business rules, no Prisma.
- **Services** hold every business rule and every Prisma query. One service per domain (auth, gig, booking, wallet, barter, review, dispute, notification, room).

## Responses and errors
Every response has the same shape (see `api-contract.md`):
- Success: `new ApiResponse(statusCode, data, message)` gives `{ statusCode, data, message, success: true }`.
- Error: throw `new ApiError(statusCode, code, message, fields?)`. The error middleware sends `{ statusCode, data: null, message, success: false, error: { code, fields? } }`.
- `code` is a stable string (`EMAIL_EXISTS`). The frontend and the tests check `error.code`, never the message text. Codes are listed in `api-contract.md`.
- No `asyncHandler`: Express 5 forwards errors from async controllers to the error middleware. `async` controllers and services may just `throw`.
- Unexpected errors are logged with `console.error` and become 500 `INTERNAL_ERROR`. Never swallow an error.

## University isolation (never break)
- `universityId` comes from the access token (`req.user.universityId`), never from the body, query or params.
- Every query on a university-owned table filters by `universityId`, including child tables (decision A6).
- A record of another university returns **404**, the same as a missing record, never 403.
- See `docs/srs/04-data-model.md` §3.9.1.

## Money, bookings and locking
- Every change to money or booking state runs in **one transaction** (`prisma.$transaction`) with `SELECT … FOR UPDATE` locks in this **global order**: user → wallets (lowest id first) → booking → escrow_hold → then other rows (OTP, pact, dispute, cancellation request). Lock only what the operation changes or protects.
- Re-check the status after locking (state check), then change it.
- Every ledger entry has a unique `idempotency_key` (`welcome:<userId>`, `reserve:<clientKey>`, `refund:<bookingId>`, `release:<bookingId>`, `topup:<sessionId>`).
- `wallet_transaction` and `message` are append-only (triggers block UPDATE/DELETE).
- Amounts are integers (whole Campus Credits / Real Coin). Balances never go negative.
- Refunds return to the original wallet and currency.
- Emails and notifications that leave the system are sent **after commit**.
- Real Coin is credited only from a verified Safepay webhook, never from the browser redirect.
- Table 3.25 in `docs/srs/04-data-model.md` lists the locks, idempotency and after-commit steps for every endpoint; follow it exactly.
- Limits (6 h response window, 24/48 h reminders, 72 h escalation) and the currencies live in `src/constants.js`. Import them; don't repeat the numbers.

## Database
- Prisma schema for tables; constraints Prisma can't express (exclusion constraint with `btree_gist`, partial unique indexes, append-only triggers, CHECKs) go in raw SQL migration files. See Table 3.24.
- Ask before any schema change or migration. Never edit an applied migration; add a new one.
- `DATABASE_URL` is Neon's pooled URL (`-pooler`) used by the app. `DIRECT_URL` is the direct URL used by migrations (`prisma.config.js`).
- `src/generated/prisma/` is created by `prisma generate` (also run on `npm install`). Never edit it; it is git-ignored.
- Neon free tier: no `SELECT 1` pings and no polling jobs that wake the database when idle.

## Environment files
- `.env` is the Neon **dev** branch and `.env.test` is the Neon **test** branch. Three branches exist: dev, test and production. Production strings live only in Render's environment variables, never in a local file, so `migrate dev` can never touch production. Production gets its tables from `prisma migrate deploy` on deploy.
- Both files are created by the user. Claude never reads or writes them.
- Claude keeps only `backend/.env.example` up to date: variable names, no values.
- `src/index.js` checks only the critical variables (today `DATABASE_URL`, `OTP_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`). Add a name there only when the app cannot run without it.

## Jobs (node-cron, inside the backend)
expireBookings (6-hour response window), remindStudents (24 h and 48 h), escalateUnconfirmed (72 h), escalateCancellations. Each job locks per row, re-checks status, and is safe to run twice. Jobs query only when there is work due.

## Tests (Vitest + Supertest)
- Required for business rules: escrow reserve/release/refund, booking status transitions, 6-hour expiry, 24/48/72-hour jobs, university isolation (404), idempotency (same key twice = one entry), OTP lock after 5 attempts, contact-detail blocking in chat.
- `import { describe, test, expect, vi } from 'vitest'`. Test the app with `import app from '../src/app.js'` and Supertest, so no port is opened.
- Time: `vi.useFakeTimers()` and `vi.setSystemTime(...)`, or set timestamps in the data. Never wait in real time.
- `tests/setup.js` loads `.env` first, then `.env.test` with `override: true`, so tests use the **Neon test branch**, never the dev data. `.env.test` holds only `DATABASE_URL` and `DIRECT_URL`.
- Email (Nodemailer) and payment (Safepay) use dummy or sandbox values in tests. Tests never send real email or touch real money.
- Run `npm run migrate:test` after a new migration, so the test branch has the same tables.
- Test files share one database, so Vitest runs files one at a time (`fileParallelism: false`).
