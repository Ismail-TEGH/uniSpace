# Backend rules (Express + Prisma + Neon)

## Layers (fixed)
`routes/` → `middleware/` → `validators/` → `services/` → Prisma
- **Routes** are thin: wire middleware, validator and one service call, and send the response. No business logic.
- **Validators** reject bad input at the boundary with a 400 and field errors. Validation library: decided in the UC-01 spec (ask).
- **Services** hold every business rule and every query. One service per domain (auth, gig, booking, wallet, barter, review, dispute, notification, room).
- **Errors**: throw `AppError(status, code, message)`; one error middleware turns it into `{ error: { code, message, fields? } }`. Codes are listed in `api-contract.md`.
- Planned layout: `src/{app.js,server.js,routes,middleware,validators,services,jobs,lib}`, `prisma/`, `tests/`.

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

## Database
- Prisma schema for tables; constraints Prisma can't express (exclusion constraint with `btree_gist`, partial unique indexes, append-only triggers, CHECKs) go in raw SQL migration files. See Table 3.24.
- Ask before any schema change or migration. Never edit an applied migration; add a new one.
- Use Neon's pooled URL (`-pooler`) as `DATABASE_URL` and the direct URL as `DIRECT_URL` for migrations.

## Jobs (node-cron, inside the backend)
expireBookings (6-hour response window), remindStudents (24 h and 48 h), escalateUnconfirmed (72 h), escalateCancellations. Each job locks per row, re-checks status, and is safe to run twice. Jobs query only when there is work due.

## Tests (Jest + Supertest)
Required for business rules: escrow reserve/release/refund, booking status transitions, 6-hour expiry, 24/48/72-hour jobs, university isolation (404), idempotency (same key twice = one entry), OTP lock after 5 attempts, contact-detail blocking in chat. Use a separate test database (a Neon branch), never the dev data.
