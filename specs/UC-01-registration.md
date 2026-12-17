# UC-01: Registration and Email Verification

Source: `docs/srs/use-cases/UC-01-registration-and-email-verification.md` · Requirements: 1, 2, 3, 38 (and the security rules: bcrypt cost 12, OTP stored as hash, rate limits on register and OTP) · Build: 1 · Branch: `feat/UC-01-registration`

## Requirements
- A new student registers with full name, university email and password. The email must belong to an approved domain of an active university; the university is assigned automatically from the domain.
- The system emails a 6-digit OTP (valid 10 minutes). The student enters it on the verify page and the account becomes verified and ACTIVE.
- On verification the student gets a wallet and the welcome bonus (from `setting.welcome_bonus`, default 2 Campus Credits), once only.
- A student whose code expired or is locked can request a new code.
- Business rules
  - The email is trimmed and lower-cased before the domain check and the uniqueness check (Req 38).
  - The domain must match an active `university_domain` of an active university exactly (no sub-domain guessing).
  - Password: bcrypt cost 12, never stored or logged in plain text.
  - OTP: 6 digits, stored only as a hash, expires after 10 minutes, `attempts` 0 to 5; the 5th wrong attempt locks it.
  - Welcome bonus is granted once (ledger key `welcome:<userId>`) and in the same transaction as the wallet and the verification.
  - Emails are sent after the transaction commits.
  - Registering again with an email whose account is still unverified keeps the existing name and password, retires the old codes and sends a new OTP (same as resend), with a 201 that has `alreadyPending: true`; the verify page then tells the student their password is the one chosen the first time and, if forgotten, to verify and then use Forgot password (`/forgot-password`, built in UC-24). A verified email returns `EMAIL_EXISTS`.
- Out of scope
  - Login, sessions, JWT cookies (UC-02).
  - Password reset (UC-24), profile setup (UC-03).
  - Admin management of universities, domains and the bonus (UC-19). Until then they come from the seed.
  - Admin account creation.

## Design
**Data** (new tables only; Prisma schema for the columns, raw SQL migration for what Prisma cannot express; Table 3.22 and 3.24)
- `university`: id, name (UK), isActive. Global.
- `university_domain`: id, universityId (FK), domain (UK uq_domain, lower-case), isActive.
- `user_account`: id, universityId (FK, NULL only for admin), fullName, email (UK uq_user_email, stored normalized), passwordHash, passwordChangedAt (null for now), role (STUDENT | ADMIN), isVerified, status (UNVERIFIED | ACTIVE | SUSPENDED), createdAt, updatedAt. Raw SQL: `chk_user_scope`. Unique `(id, university_id)` for composite FKs.
- `otp_code`: id, universityId, userId, purpose (VERIFY_EMAIL | RESET_PASSWORD), codeHash, expiresAt, attempts (default 0), usedAt, createdAt. Raw SQL: `chk_otp_attempts` (0..5), `chk_otp_purpose`. Composite FK `(user_id, university_id)` to `user_account`.
- `wallet`: id, universityId, userId (UK uq_wallet_user), campusCredits, realCoin (integers, default 0). Raw SQL: `chk_balance`. Composite FK to `user_account`.
- `wallet_transaction`: id, universityId, walletId, currency (CC | RC), amount (> 0), direction (CREDIT | DEBIT), reason, reference, idempotencyKey (UK uq_ledger_key), createdAt. Raw SQL: `CHECK (amount > 0)`, UPDATE and DELETE revoked and blocked by trigger. Composite FK to `wallet`.
- `setting`: key (PK), value. Global. Seeded with `welcome_bonus = 2`.
- Locks (Table 3.25, register and verify): register inserts user and OTP in one transaction. Verify locks `user_account` first, then the `otp_code` row, re-reads state, then marks the OTP used, activates the user, creates the wallet, adds the bonus with the ledger entry. Idempotency key `welcome:<userId>`.
- Seed (`prisma/seed.js`, uses upsert, safe to run twice): `setting.welcome_bonus = 2`; University of Gujrat with domain `uog.edu.pk` (also on production); Test University with domain `test.unispace.example` (dev and test only, never production).

**API** (full detail goes to `api-contract.md` when each is built)
- `POST /api/auth/register`: create or replace an unverified account, email an OTP.
- `POST /api/auth/verify-otp`: check the OTP, activate the account, create the wallet and bonus.
- `POST /api/auth/resend-otp`: send a new OTP to an unverified account (not in the SRS; see Open decisions).

**Statuses:** `user_account.status` UNVERIFIED → ACTIVE (on verify). `isVerified` false → true. OTP: created → used, or locked at 5 attempts, or expired. SUSPENDED is created by UC-19.

**UI** (design files, read only when building that task)
- Register page: `register`; errors: `register--personal-email-error`, `register--email-already-exists`, `register--university-not-on-unispace`.
- Verify page with 10-minute timer: `verify-email-10-min-timer`; states: `verify--wrong-code`, `verify--code-expired`, `verify--locked-after-5-attempts`.
- After verify: show "verified" and send the student to `/login` (see Decisions).

**Edge cases and error codes** (code, HTTP status)
- Invalid name, email format or weak password: `VALIDATION_ERROR` 400 with `fields`.
- Personal email domain (for example gmail.com): `PERSONAL_EMAIL` 422.
- Domain not in `university_domain`: `DOMAIN_NOT_APPROVED` 422.
- Domain or its university inactive: `UNIVERSITY_INACTIVE` 422.
- Email belongs to a verified account: `EMAIL_EXISTS` 409.
- Two simultaneous registers of the same email: the unique key makes one fail; map it to `EMAIL_EXISTS` or retry as a re-register, never a 500.
- Wrong OTP: `OTP_INVALID` 422, `attempts` +1. The increment must be committed before the error is returned (do not roll it back with the failure).
- 5th wrong attempt: `OTP_LOCKED` 422. A locked code stays locked even if the right digits are then sent.
- Expired OTP: `OTP_EXPIRED` 422.
- Account already verified when verifying: `ALREADY_VERIFIED` 409 (no second bonus).
- Unknown email on verify: `OTP_INVALID` 422 (same as wrong code, reveals nothing).
- Too many requests: `RATE_LIMITED` 429.
- Email could not be sent: `EMAIL_SEND_FAILED` 502. The account stays saved and the student can use resend. The error is logged with `console.error`, never swallowed.
- Resend: always returns 200 "if the account exists we sent a code" (no leak); at most one code per 60 seconds and 5 per hour per email. A new code supersedes older unused ones.

## Decisions
- Validation library: **zod** · express-validator and hand-written rejected · reusable schemas for all use cases, clear per-field errors, one small package.
- Unverified duplicate email: **re-register keeps the first name and password and only sends a new code** (same 201) · overwriting the account (the first version of this spec) and always-409 rejected · overwriting let a stranger who knew the email register it with their own password, so the real owner, verifying with the code in their inbox, would activate an account the stranger could log in to (found in the UC-01 review). Keeping the first password also needs no cleanup job, and a student who forgot their password uses UC-24.
- After verify: **no session in UC-01**; verify-otp activates the account and creates the wallet, and the frontend sends the student to `/login` · issuing JWT cookies now rejected · login and tokens belong to UC-02. **In UC-02, change `verify-otp` to also sign the student in (set the JWT cookies) and redirect to profile setup (step 3 of 3)**, so the final flow matches the design: register → verify → profile setup. Recorded in `PROGRESS.md` under UC-02.
- Welcome bonus and universities: bonus comes from **`setting.welcome_bonus`**; universities and domains come from the **seed** until UC-19 · hard-coded constant rejected · follows the SRS and avoids rework (see `docs/decisions/0002-settings-table-and-seed.md`).
- Test university domain: **`test.unispace.example`** · `.dev` rejected · `.example` is reserved and can never be a real domain, so tests cannot reach a real mailbox. Email is also mocked in tests.
- Packages to add (each approved again at the start of the task that needs it): `zod`, `bcryptjs` (pure JavaScript, no native build on Render), `nodemailer`, `express-rate-limit`.

## Open decisions (defaults used below; change them while reviewing this spec)
1. **Password rule.** 8 to 72 characters (bcrypt reads only 72 bytes), at least one letter and one digit. The SRS does not give a rule.
2. **OTP hash.** HMAC-SHA256 with a server secret `OTP_SECRET` (new name in `.env.example`) using Node's built-in `crypto`. bcrypt rejected: a 6-digit code has only 1,000,000 values, so a slow hash adds little and costs about 250 ms per check; a plain SHA-256 without a secret could be reversed instantly from a leaked table.
3. **Personal email list.** `PERSONAL_EMAIL` is returned for a short list in `src/constants.js` (gmail.com, yahoo.com, outlook.com, hotmail.com, icloud.com); any other unknown domain is `DOMAIN_NOT_APPROVED`. This is how we tell the two designs apart (`register--personal-email-error` and `register--university-not-on-unispace`).
4. **Resend endpoint.** The SRS has "Expired OTP → student requests a new OTP" but no operation contract; `POST /api/auth/resend-otp` is added with the limits above.
5. **Rate limits** (in `src/constants.js`, in-memory, fine for one Render instance): register 10 per 15 minutes per IP; verify-otp 10 per 15 minutes per IP; resend 5 per hour per email. Per-OTP lock at 5 attempts stays the real brute-force guard.
6. **Email failure.** `502 EMAIL_SEND_FAILED` rather than a silent 201 (see edge cases).

## Tasks
- [x] 1. Schema and migration: Prisma models and enums for the 7 tables, raw SQL for Table 3.24 constraints (`chk_user_scope`, `chk_otp_attempts`, `chk_balance`, ledger `amount > 0`, append-only trigger; `chk_otp_purpose` is the Postgres enum and composite FKs are in the Prisma schema); run `npm run migrate:test`. (Ask before applying.) Done: migrations `uc01_tables` and `uc01_constraints`, tests in `backend/tests/schema.test.js`.
- [x] 2. Seed script `prisma/seed.js`: `welcome_bonus`, University of Gujrat with `uog.edu.pk`, Test University with `test.unispace.example` (dev and test only). Run twice to prove it is safe. (Package: none; `npm run seed` script.) Done: `npm run seed` (real data, safe for production) and `npm run seed:dev` (adds Test University); tests in `backend/tests/seed.test.js`.
- [x] 3. `POST /api/auth/register`: zod validator, domain check, bcrypt, unverified re-register (keeps name and password, new OTP; changed after the review), OTP created and hashed, email sent after commit (mail service via nodemailer), rate limit, `api-contract.md` entry. (Packages: zod, bcryptjs, nodemailer, express-rate-limit.) Done: tests in `backend/tests/register.test.js`; extra files `validate.middleware.js` and `rateLimit.middleware.js` approved.
- [x] 4. `POST /api/auth/verify-otp`: lock user then OTP, attempts and lock, wallet and welcome bonus in one transaction, `api-contract.md` entry. Done: tests in `backend/tests/verify-otp.test.js`. No unused code gives `OTP_INVALID` (use resend); only `attempts >= 5` gives `OTP_LOCKED`.
- [x] 5. `POST /api/auth/resend-otp`: cooldown, hourly cap, supersede old codes, `api-contract.md` entry. Done: tests in `backend/tests/resend-otp.test.js`. Added a per-IP limiter (10 per 15 min) before the per-email limiters (1 per 60 s, 5 per hour); 502 `EMAIL_SEND_FAILED` on mail failure; old-code and new-code logic shared with register through `replaceOtp`.
- [x] 6. Frontend register page (`/register`): form, client checks, the four error states from the API codes. Done: client checks copy `auth.validator.js` exactly; on 201 (and on `EMAIL_SEND_FAILED`, with `&sent=0`) it goes to `/verify-email?email=<email>`; the terms box starts unticked. `npm run lint` and `npm run build` pass; no frontend tests yet (see PROGRESS.md).
- [x] 7. Frontend verify page (`/verify-email`): 6-digit input, 10-minute timer, wrong, expired and locked states, resend, then redirect to `/login`. Done: `VerifyForm.js`, `OtpInput.js`, page; the send time is kept in `sessionStorage` (`otpStart:<email>`, written by `RegisterForm`) because the API returns no expiry, so the timer is hidden when it is unknown; wrong-code text is generic ("Wrong code. After 5 wrong tries the code is locked.") because the API returns no attempt count. `npm run lint` and `npm run build` pass; no frontend tests yet.

## Acceptance criteria
- [ ] Given an approved UOG email, when the student registers, then an UNVERIFIED account exists, the university is set from the domain, the password is stored as a bcrypt hash (cost 12) and an OTP email is sent after commit.
- [ ] Given ` Ali@UOG.edu.pk ` and later `ali@uog.edu.pk`, when both register, then they are the same email after trimming and lower-casing (Req 38).
- [ ] Given `x@gmail.com`, when registering, then 422 `PERSONAL_EMAIL` and nothing is saved.
- [ ] Given `x@unknown.edu`, when registering, then 422 `DOMAIN_NOT_APPROVED`.
- [ ] Given an inactive university or domain, when registering, then 422 `UNIVERSITY_INACTIVE`.
- [ ] Given a verified account, when registering with its email, then 409 `EMAIL_EXISTS`.
- [ ] Given an unverified account, when registering again with a different name and password, then they are NOT replaced, a new OTP is sent, no second user row exists, and after verifying the original password is the one stored.
- [ ] Given a correct OTP within 10 minutes, when verifying, then the user is ACTIVE and verified, a wallet with the bonus exists and one `welcome:<userId>` ledger entry exists.
- [ ] Given a wrong OTP, when verifying, then 422 `OTP_INVALID` and `attempts` goes up by one.
- [ ] Given 5 wrong attempts, when the right code is then sent, then 422 `OTP_LOCKED`.
- [ ] Given an OTP older than 10 minutes, when verifying, then 422 `OTP_EXPIRED`.
- [ ] Given a verified account, when verify-otp is sent again, then 409 `ALREADY_VERIFIED` and the balance is unchanged.
- [ ] Given the admin changes `welcome_bonus` to 5 (directly in the DB for now), when a new student verifies, then they get 5 and existing wallets are unchanged.
- [ ] Given the register page, when each error code comes back, then the matching design state is shown.
- [ ] Given a verified student, when verification succeeds in the browser, then they are sent to `/login`.

## Tests required
- Email normalization → `" Ali@UOG.edu.pk "` is stored as `ali@uog.edu.pk`; two spellings collide as one account.
- Domain approval → approved domain assigns the right `universityId`; unknown, personal, inactive domain and inactive university are rejected with the right codes and nothing is saved.
- Duplicate email → verified account gives 409 `EMAIL_EXISTS`; unverified account keeps its name and password, gets a new OTP and is still one row (verify afterwards: the original password is stored); two parallel registers of one email do not give a 500.
- Password hashing → stored `passwordHash` is bcrypt with cost 12 and differs from the password; weak passwords give 400 with `fields.password`.
- OTP storage → only the hash is in the database; the plain code is never stored or returned by the API.
- OTP expiry → fake timers: valid at 9:59, `OTP_EXPIRED` at 10:01.
- OTP lock after 5 attempts → each wrong code adds 1 (and the increment survives the error); the 5th locks; the correct code is then refused; the `attempts BETWEEN 0 AND 5` check holds in the database.
- Verify transaction → user ACTIVE, wallet created, bonus equals `setting.welcome_bonus`, ledger row with `welcome:<userId>`; if any step fails, nothing is saved.
- Welcome bonus once (idempotency) → verify twice (and two requests together) gives one ledger entry and one bonus.
- Ledger rules → UPDATE and DELETE on `wallet_transaction` fail; amount ≤ 0 and a negative balance are refused by the database.
- Resend → 60-second cooldown and hourly cap give 429; the new code works and the old one does not; the response is the same for an unknown email.
- Rate limits → the 11th register request from one IP in the window gives 429 `RATE_LIMITED`.
- University isolation (data) → a user's `universityId` always equals the university of their domain; `otp_code` and `wallet` rows carry the same `universityId` as the user (composite FK).
- Email after commit → the mail function is called only after the transaction succeeds and is not called when registration fails; `EMAIL_SEND_FAILED` leaves the account saved.
- Seed → running the seed twice does not duplicate universities, domains or the setting.
