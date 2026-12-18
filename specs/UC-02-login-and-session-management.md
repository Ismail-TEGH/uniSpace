# UC-02: Login and Session Management

Source: `docs/srs/use-cases/UC-02-login-and-session-management.md` · Requirements: 4, 5, 39 (and the security rules: bcrypt cost 12, JWT in httpOnly sameSite cookies, rate limits on login) · Build: 1 · Branch: `feat/UC-02-login`

## Requirements
- A verified, non-suspended student or the Central Admin logs in with email and password.
- On success the server sets two httpOnly cookies: a 15-minute access token and a 7-day refresh token. The browser never sees the tokens in JavaScript or in a JSON body.
- When the access token has expired, the frontend calls refresh once and retries the failed request once. If refresh fails, the student is sent to `/login`.
- Logout clears both cookies and revokes the user's refresh tokens (it increments `token_version`).
- Verifying the email (UC-01, `POST /api/auth/verify-otp`) now also signs the student in, so the flow is register → verify → signed-in page.
- Business rules
  - Order of checks: validate the input, find the account, check the password, and only then the account state. A wrong password never reveals whether the account is unverified, suspended or in an inactive university.
  - Wrong password and unknown email give the same answer (`INVALID_CREDENTIALS`), and an unknown email still pays the cost of one bcrypt compare, so timing does not reveal who is registered.
  - After a correct password: unverified → `ACCOUNT_NOT_VERIFIED`; status SUSPENDED → `ACCOUNT_SUSPENDED`; a student whose university is inactive → `UNIVERSITY_INACTIVE`. The admin has no university, so the university check does not apply to the admin (Req 39).
  - The refresh token carries the user's `token_version`. Refresh fails if it does not equal the current `user_account.token_version`. Logout, suspension (UC-19) and a password change (UC-24) increment it, which ends every older refresh token of that user at once.
  - Refresh runs the same state checks again (Req 39).
  - `universityId` and `role` in the token come from the database at login or refresh, never from the request (university isolation rule in `backend/CLAUDE.md`).
- Out of scope
  - Role and per-university route guards beyond reading the token (UC-04).
  - Password reset and change (UC-24) and suspension (UC-19): they must increment `token_version` (noted in `PROGRESS.md`), but their screens are not built here.
  - Profile setup (UC-03), the real dashboard (UC-20 and others).
  - Creating the production admin (a one-off script, see "Before deploy" in `PROGRESS.md`) and admin screens (UC-19).
  - Detecting reuse of one stolen refresh token (needs a stored token table; see Decisions).

## Design
**Data** (one new column and one migration; reads `user_account`, `university`)
- New column `user_account.token_version` (integer, NOT NULL, default 0), Prisma `tokenVersion Int @default(0) @map("token_version")`. Existing rows get 0. Incremented with an atomic `increment` update, never read-then-write. Ask before applying the migration, then run `npm run migrate:test`.
- Reads `user_account`: `email`, `passwordHash`, `isVerified`, `status`, `role`, `universityId`, `tokenVersion`, and `university.isActive`.
- Token contents: access `{ sub: userId, role, universityId (null for the admin) }`; refresh `{ sub: userId, tv: tokenVersion }`; both with `iat` and `exp`. The access token lasts 15 minutes and the refresh token 7 days, each signed with its own secret. The access token does not carry `tv` and is not checked against it (see Decisions).
- New env names (names only in `backend/.env.example`; values only in `.env` and Render): `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (two different long random strings). Both go into the startup `critical` list in `backend/src/index.js`, because without them no one can log in.
- Cookies: names `access` and `refresh`; `httpOnly`; `sameSite=lax`; `secure` only when `NODE_ENV=production`; access `path=/` with max age 15 minutes; refresh `path=/api/auth` (sent only to the auth routes) with max age 7 days. Clearing uses the same name and path. Cookies are read through `cookie-parser` (`req.cookies`).
- Locks: none for login, refresh and logout. They only read, or do one atomic increment on one row; no money or booking state changes (Table 3.25 has no row for them).
- Seed: `npm run seed:dev` also creates one dev admin (`admin@unispace.example`, role ADMIN, no university, verified, ACTIVE). The password is read from the env name `SEED_ADMIN_PASSWORD` when you run the seed and is never written in code. Never created by `npm run seed` (production).

**API** (full detail goes to `api-contract.md` when each is built)
- `POST /api/auth/login`: email + password, sets both cookies, returns the user.
- `POST /api/auth/refresh`: reads the refresh cookie, checks `tv` and the user's state, sets new cookies (re-issued with the current `tv`).
- `POST /api/auth/logout`: clears both cookies and increments `token_version` of the user named in the refresh cookie (signature checked, an expired token is accepted so an old session can still sign out). With no valid cookie it only clears. Always 200.
- `GET /api/auth/me`: needs the access cookie; returns the signed-in user (name, email, role, university name) so the frontend can show who is signed in. Not in the SRS operation list; added so the placeholder dashboard and the refresh logic have something to call (see Open decisions).
- `POST /api/auth/verify-otp` (UC-01): after the commit it also sets both cookies (same helper as login).

**Statuses:** none are changed. `user_account.status` (UNVERIFIED, ACTIVE, SUSPENDED) and `isVerified` are only read.

**UI** (design files, read only when building that task)
- Login page `/login`: `log-in`; states `log-in--wrong-password`, `log-in--unverified-account`, `log-in--suspended-account`, `log-in--university-inactive`.
- Unverified-account state (checked against `log-in--unverified-account.html` and `.png`): the amber notice, the email field kept, and two buttons.
  - **Verify Email Now** (primary): calls `POST /api/auth/resend-otp` with the email, then opens `/verify-email?email=<email>`. On `RATE_LIMITED` (a code was just sent, cooldown 60 s) it still opens the verify page, because the earlier code is still valid; on `EMAIL_SEND_FAILED` it opens the page with `&sent=0`; on a network error it stays and shows an error. The send time is saved in `sessionStorage` the same way the register page does, so the verify page timer works.
  - **Resend Code** (secondary): calls the same endpoint and stays on the login page with a "We sent a new code" notice (and the cooldown message when rate limited).
  - Note: the design's "Verify Email Now" only links to the verify page; here it also resends, as decided in the spec review.
- Placeholder `/dashboard`: name, university, role and a Logout button. A temporary page so login can be tried end to end; later use cases replace it.
- After login or verification the student goes to `/dashboard`. (The design flow continues to profile setup, step 3 of 3; that arrives with UC-03.)

**Edge cases and error codes** (code, HTTP status)
- Bad email format or empty password: `VALIDATION_ERROR` 400 with `fields`.
- Wrong password or unknown email: `INVALID_CREDENTIALS` 401 (same message for both).
- Correct password, account not verified: `ACCOUNT_NOT_VERIFIED` 403 (no code is sent automatically; the buttons above send one).
- Correct password, status SUSPENDED: `ACCOUNT_SUSPENDED` 403.
- Correct password, student's university inactive: `UNIVERSITY_INACTIVE` 403 (same code as UC-01).
- Too many login attempts: `RATE_LIMITED` 429.
- Refresh with a missing, expired or tampered token, a `tv` that no longer matches, or a user that no longer exists: `UNAUTHORIZED` 401, and both cookies are cleared.
- Refresh for a suspended student or an inactive university: `ACCOUNT_SUSPENDED` or `UNIVERSITY_INACTIVE` 403, cookies cleared.
- `GET /api/auth/me` without a valid access token: `UNAUTHORIZED` 401.
- Access token still valid after logout, suspension or a password change: it works until it expires (at most 15 minutes), then refresh refuses. Accepted trade-off, see Decisions.
- Logout on one device ends the session on every device (one `token_version` per user). Accepted.

## Decisions
- Refresh token: **signed JWT with a per-user `token_version`** · a stored rotating-token table with reuse detection rejected for now · one integer column and no extra database write per refresh (only a read of the user, which refresh needs anyway). Logout, suspension (UC-19) and password change (UC-24) increment the version, so they revoke every refresh token of that user. This replaces the earlier "accepted deviation" from Req 5 about not being able to revoke at all.
- Rotation (Req 5): **"rotate" means re-issue**: every refresh sets a new refresh cookie and a new access cookie (sliding 7 days) carrying the current `tv`. Remaining limit: a refresh token that was already used stays valid until `tv` changes or it expires, because nothing is stored per token (no per-token reuse detection). Revisit with a stored table if the team wants it.
- `token_version` is per user, not per device: logging out on one device logs out all of them. Per-device sessions would need the stored table above.
- Token library: **`jsonwebtoken`** · `jose` rejected · most common, simple sign and verify. **`cookie-parser`** · hand-parsing the `Cookie` header rejected · standard middleware, fewer mistakes. Both packages are approved by the user; they are installed in the task that first needs them (`jsonwebtoken` in task 2, `cookie-parser` in task 3).
- Access token is not checked against the database on every request (keeps requests fast and Neon asleep when idle); the database is checked at login, refresh and `/me`. A suspension, password change or logout therefore takes effect within 15 minutes for an already-issued access token, and immediately for refresh.
- Landing page: **placeholder `/dashboard`** · redirect to a profile-setup stub rejected · lets us test login end to end without building UC-03.
- Admin: **login supported now, dev admin seeded only by `seed:dev`** · students-only rejected (Req 4 includes the admin). The production admin is created later by a one-off script with the password typed at run time (see `PROGRESS.md`, "Before deploy"). The password is never in code or in a seed.
- CSRF: cookies are `SameSite=Lax` and every state-changing call is a JSON `POST` through the same-origin `/api` proxy, so no separate CSRF token for now. Revisit if a cross-site feature appears.
- Same-answer rule: unknown email and wrong password are indistinguishable (message and, with a dummy bcrypt compare, timing).
- Unverified login: **no automatic code**, the student chooses "Verify Email Now" or "Resend Code" · auto-sending a code on every login attempt rejected · avoids spamming an inbox and burning the resend limits.

## Open decisions (defaults used above; change them while reviewing this spec)
1. **Login rate limits** (in `src/constants.js`, in-memory, one Render instance): per IP 20 per 15 minutes, per email 10 per 15 minutes. Refresh and logout have no limiter (they only read and cost little).
2. **`GET /api/auth/me`** is added beyond the SRS operation list. Alternative: decode the token in the browser, which is not possible because the cookie is httpOnly.
3. **Cookie `secure` flag** follows `NODE_ENV=production` (Render). Locally over `http://localhost` the cookie is not secure so it works.
4. **Auth middleware file** `src/middlewares/auth.middleware.js` only verifies the access token and sets `req.user = { id, role, universityId }`. Role checks and university scoping stay in UC-04.

## Tasks
- [x] 1. Schema and migration: add `user_account.token_version` (Prisma `Int @default(0)`), one migration, `npm run migrate:test`, a schema test (default 0, not null, atomic increment). (Ask before changing the schema and before applying the migration.)
- [x] 2. `POST /api/auth/login`: add `jsonwebtoken` (approved), `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `.env.example` and the startup check, one helper file for signing and setting cookies, zod validator, login service with the check order, per-IP and per-email limiters, `api-contract.md` entry, tests.
- [x] 3. Auth middleware, `POST /api/auth/refresh`, `POST /api/auth/logout` and `GET /api/auth/me`: add `cookie-parser` (approved) in `app.js`, access token check, `tv` and state re-check on refresh, `token_version` increment on logout, cookie clearing, contract entries, tests.
- [x] 4. `POST /api/auth/verify-otp` also signs the student in (sets the cookies after the commit); update its tests and its contract entry. (Body is now the login user shape; message "Email verified. You are signed in.")
- [x] 5. Dev admin in `npm run seed:dev` (password from `SEED_ADMIN_PASSWORD`, not in `npm run seed`) and its test.
- [ ] 6. Frontend login page `/login`: form, client checks, the four error states with the two-button unverified state, and the rate-limit and network states (read the five `log-in*` design files then).
- [ ] 7. Frontend session handling: refresh-once logic in `src/lib/api.js`, placeholder `/dashboard` with Logout, and the verify page redirect to `/dashboard`.

## Acceptance criteria
- [ ] Given a verified, active student with the right password, when logging in, then 200, `access` and `refresh` cookies are set (httpOnly, 15 minutes and 7 days), and the response body contains no token.
- [ ] Given a wrong password or an unknown email, when logging in, then 401 `INVALID_CREDENTIALS` with the same message for both.
- [ ] Given a correct password and an unverified account, when logging in, then 403 `ACCOUNT_NOT_VERIFIED` and no cookie is set.
- [ ] Given a correct password and a suspended account, when logging in, then 403 `ACCOUNT_SUSPENDED`.
- [ ] Given a correct password and a student of an inactive university, when logging in, then 403 `UNIVERSITY_INACTIVE`.
- [ ] Given a wrong password on a suspended account, when logging in, then 401 `INVALID_CREDENTIALS` (the state is not revealed).
- [ ] Given the 21st login request from one IP in the window, when logging in, then 429 `RATE_LIMITED`.
- [ ] Given the Central Admin (no university) with the right password, when logging in, then 200 and the token has `universityId` null.
- [ ] Given a valid refresh cookie whose `tv` matches, when refreshing, then new `access` and `refresh` cookies are set and the user is still valid.
- [ ] Given an expired, tampered or missing refresh cookie, when refreshing, then 401 `UNAUTHORIZED` and both cookies are cleared.
- [ ] Given a refresh token with an old `tv` (after logout, suspension or a password change increments it), when refreshing, then 401 `UNAUTHORIZED`.
- [ ] Given a student suspended after login, when refreshing, then 403 `ACCOUNT_SUSPENDED` and cookies are cleared.
- [ ] Given a signed-in student, when calling `GET /api/auth/me`, then the student's own data is returned, and without a valid access cookie 401 `UNAUTHORIZED`.
- [ ] Given a signed-in student, when logging out, then both cookies are cleared, `token_version` is one higher, the old refresh token no longer works, and `/api/auth/me` returns 401 once the access cookie is gone.
- [ ] Given a correct OTP, when verifying the email, then the student is ACTIVE (as in UC-01) and the cookies are set.
- [ ] Given the login page, when each error code comes back, then the matching design state is shown.
- [ ] Given an unverified account on the login page, when pressing "Verify Email Now", then a new code is requested through resend-otp and the browser opens `/verify-email?email=<email>`; "Resend Code" requests a code and stays on the login page.
- [ ] Given a signed-in student whose access token expired, when a page calls the API, then refresh runs once, the request is retried once, and if refresh fails the student lands on `/login`.

## Tests required
- Schema → `token_version` defaults to 0, cannot be null, and two concurrent increments end at +2 (atomic).
- Login success → cookies httpOnly with the right max ages and paths, no token in the body, access payload `sub`, `role` and `universityId` from the database, refresh payload `sub` and `tv`.
- Same answer for unknown email and wrong password → equal status, code and message; the unknown-email path calls bcrypt compare once (spy).
- Check order → a wrong password on an unverified, suspended or inactive-university account gives `INVALID_CREDENTIALS`; a correct password gives the matching 403 code.
- Admin login → role ADMIN, `universityId` null, no university check.
- Login rate limit → the 21st request per IP gives 429; the 11th per email gives 429 (limiters reset with `resetKey` in tests).
- Refresh → a valid token returns new cookies carrying the same `tv`; expired (fake timers), tampered and missing give 401 and clear cookies; a mismatching `tv` gives 401; suspended and inactive-university give 403 and clear cookies; a deleted or unverified user gives 401.
- Token separation → an access token is rejected by refresh and a refresh token is rejected by the auth middleware (different secrets).
- Revocation → logout increments `token_version` by exactly 1; the refresh token from before logout is then rejected; an incremented version (as UC-19 and UC-24 will do) also rejects it.
- Access token expiry → fake timers: valid at 14:59, 401 at 15:01 on `GET /api/auth/me`.
- `GET /api/auth/me` → returns only the caller's own data; university isolation: the `universityId` comes from the token, and a body or query `universityId` is ignored.
- Logout → both cookies are cleared with the same name and path; with no cookie or a tampered cookie it still answers 200 and changes no user; calling it twice is fine.
- `verify-otp` signs in → the cookies are set only on success; wrong, expired and locked codes set none; the one-bonus idempotency tests from UC-01 still pass.
- Startup check → the server refuses to start without `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET`.
- Seed → `seed:dev` creates one admin without a university and without a plain password in the database; running it twice duplicates nothing; `seed` (production) never creates an admin.
- Frontend (by hand, no test runner yet): each of the five login states; "Verify Email Now" and "Resend Code" behaviour including a rate-limited resend; refresh-once and redirect to `/login`.
