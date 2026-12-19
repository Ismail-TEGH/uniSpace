# UC-24: Password Recovery and Change

Source: `docs/srs/use-cases/UC-24-password-recovery-and-change.md` · Requirements: 60, 61, 65 (security e-mails always sent) · Build: 1 · Branch: `feat/UC-24-password-recovery`

## Requirements
- A student who forgot the password enters the university email and gets a 6-digit code by email (valid 10 minutes, stored only as an HMAC hash, locked after 5 wrong attempts). With the code and a new password the student sets the new password, then logs in.
- A logged-in student changes the password by entering the current and the new password.
- Business rules
  - **Same answer rule:** `POST /api/auth/forgot-password` answers the same (200, same message, same timing) whether or not the email exists, whether the account is verified or not, and even if the mail fails to send.
  - A new reset code retires older unused `RESET_PASSWORD` codes of that user. A code works once (state check after the lock).
  - The 5th wrong code locks it; every later try on a locked code fails, even with the right digits. Expired and locked checks do not add attempts. The student asks for a new code.
  - **Every reset or change raises the user's `token_version` with an atomic `increment` and sets `passwordChangedAt`, in the same transaction as the new hash.** Refresh tokens of every device stop working at once; an already-issued access token works until it expires (at most 15 minutes). See Decisions.
  - Reset also works for an UNVERIFIED account, and a successful reset then also verifies it (see Decisions): `isVerified`, status ACTIVE, wallet and welcome bonus, in the same transaction.
  - Password rules are the register rules (8–72 characters, at least one letter and one digit), checked at the boundary. The hash uses bcrypt cost 12 (`BCRYPT_COST`).
  - Security e-mails are always sent, whatever the notification settings (Req 65): the reset code email, and a "your password was changed" email after a successful reset or change. They are sent after the commit.
  - Change: a wrong current password is refused and nothing changes. The new password must differ from the current one.
  - Limits are in `src/constants.js` (see Open decisions).
- Out of scope
  - The full Settings page (UC-03 / UC-15). Here only a minimal `/settings/password` page.
  - Auto sign-in after a reset (the student goes to login).
  - Resetting the Central Admin's password (see Open decisions: `otp_code.university_id` is NOT NULL and the admin has no university).
  - Per-device sessions or "log out other devices" choice (one `token_version` per user, as in UC-02).
  - Real notification preferences (UC-15). Security e-mails ignore them anyway.

## Design
**Data:** no schema change and no migration. The columns already exist: `otp_code` (`purpose` = `RESET_PASSWORD`, `code_hash`, `expires_at`, `attempts` 0..5, `used_at`; `chk_otp_attempts` and `chk_otp_purpose` already in Table 3.24), `user_account.password_hash`, `password_changed_at`, `token_version`.
- Locks (Table 3.25), global order user → then the code row:
  - Forgot: `SELECT … FROM user_account WHERE email = … FOR UPDATE`, retire old unused RESET codes, insert the new one.
  - Reset: lock the user, then the newest unused `RESET_PASSWORD` code `FOR UPDATE`. After the locks re-check attempts, expiry and the hash (state check), then in one transaction: set `used_at`, new `password_hash`, `password_changed_at = now()`, `token_version = token_version + 1`, and (unverified only) activate the account. Wrong code: `attempts + 1` is committed (returned, not thrown, as in `verifyOtp`).
  - Change: lock the user, check the current password, set hash, `password_changed_at` and increment `token_version`.
- Idempotency: the code is used once (state check). A second reset with the same code finds no unused code and gets `OTP_INVALID`. The welcome bonus keeps its key `welcome:<userId>`.
- Shared code: the "mark verified, create wallet, give bonus" block now inside `verifyOtp` moves to one helper in `auth.service.js` used by both `verifyOtp` and `resetPassword` (DRY, one bonus rule). UC-01 tests must still pass.
- Emails after commit through `mail.service.js` (new `sendResetCodeEmail`, `sendPasswordChangedEmail`). The dev helper `DEV_LOG_OTP` also logs the reset code in the dev terminal. No new env names, no new package.
- Constants (new, `src/constants.js`): see Open decisions 1.

**API** (full detail goes to `api-contract.md` when each is built)
- `POST /api/auth/forgot-password`: `{ email }`. Always 200, `data: null`, message "If the account exists, we sent a code." No auth.
- `POST /api/auth/reset-password`: `{ email, code, newPassword }`. 200 `data: null`. Errors `VALIDATION_ERROR` 400, `OTP_INVALID` 422, `OTP_EXPIRED` 422, `OTP_LOCKED` 422, `RATE_LIMITED` 429. No cookie set.
- `POST /api/auth/change-password`: needs the `access` cookie. `{ currentPassword, newPassword }`. 200 `data: null`, and the server re-issues both cookies for this device with the new `tv`. Errors `VALIDATION_ERROR` 400, `UNAUTHORIZED` 401, `CURRENT_PASSWORD_WRONG` 422, `SAME_PASSWORD` 422, `RATE_LIMITED` 429.
  - A wrong current password is **422, not 401**, because the frontend turns every 401 into a refresh and a redirect to `/login`.

**Statuses:** `user_account`: UNVERIFIED → ACTIVE (with `isVerified = true`) only when a reset succeeds for an unverified account. No other status changes. SUSPENDED and inactive-university accounts may reset their password; login still refuses them.

**UI** (design files, read only when building that task)
- `/forgot-password`, one page with four states (all 560 px panels): `forgot-password-1--email`, `forgot-password-2--code`, `forgot-password-3--new-password`, `forgot-password-4--success`.
  - Step 2 (code): six digits, 10-minute timer, "Resend code" (calls forgot-password again; the 60 s cooldown message on `RATE_LIMITED`). Step 2 does not call the server; the code is checked together with the new password in step 3 (decided).
  - Step 3: new password with the register rules and a show/hide toggle, then `POST /reset-password`. If it returns `OTP_INVALID`, `OTP_EXPIRED` or `OTP_LOCKED`, the page goes **back to step 2** with the matching message and **keeps the new password the student typed**, so only the code is fixed. `OTP_LOCKED` and `OTP_EXPIRED` show the Resend button.
  - Step 4: success with a "Log in" button to `/login`.
  - Entry points (placeholders today, replace `href`): "Forgot password?" on `LoginForm`, the "already started registering" note on `VerifyForm`, and any placeholder in `AuthShell` and `RegisterForm`.
- `/settings/password` (minimal page, layout from the password card of `settings`, read only that part): current password, new password, Save. Linked from the placeholder `/dashboard`. The full Settings page arrives with UC-03.

**Edge cases and error codes** (code, HTTP status)
- Bad email, code not 6 digits or weak new password: `VALIDATION_ERROR` 400 with `fields`.
- Forgot for an unknown email, or an admin: 200, nothing sent, same answer and about the same time.
- Forgot twice in 60 seconds, or too many: `RATE_LIMITED` 429 (the rate limiters count unknown emails too, so they do not reveal anything).
- Reset with a wrong code: `OTP_INVALID` 422, `attempts + 1` committed. The 5th wrong code: `OTP_LOCKED`.
- Reset with no unused code, or for an unknown email: `OTP_INVALID` 422 (same answer).
- Reset after 10 minutes: `OTP_EXPIRED` 422. Reset on a locked code, even with the right digits: `OTP_LOCKED` 422.
- Two resets at the same time with the right code: one succeeds, the other gets `OTP_INVALID` (user lock, then used code).
- Reset sends a weak new password: `VALIDATION_ERROR` 400 **before** the code is checked, so a typo in the password never burns an attempt.
- Reset for an unverified account with the right code: password set, account verified, wallet and bonus created once.
- Mail send fails on forgot: logged with `console.error`, student still sees 200 and can ask again after the cooldown. Mail fails after a reset or change: logged, the request stays a success (the password already changed).
- Change with a wrong current password: `CURRENT_PASSWORD_WRONG` 422, hash unchanged, `token_version` unchanged.
- Change to the same password: `SAME_PASSWORD` 422.
- After a reset or change the old refresh cookie gives 401 `UNAUTHORIZED` on `/api/auth/refresh`.

## Decisions
- **Deviation from SRS: a successful reset also verifies an unverified account**, since the code proves email ownership (the code went to that inbox). The SRS says the account must be verified; PROGRESS.md asked for this. Alternatives rejected: reset only (the student would then need a second code to verify) and refuse (a student who forgot the password before verifying would be stuck). Recorded in `docs/srs/05-decisions.md`.
- **Deviation from SRS: old sessions end through `token_version`, not only `passwordChangedAt`.** After a reset or change, refresh tokens end immediately (`token_version`); access tokens end within 15 minutes; no per-request database check (same trade-off as UC-02, keeps Neon asleep when idle). `passwordChangedAt` is still set, because the SRS stores it. Per-request check rejected: one more database read on every call. Recorded in `docs/srs/05-decisions.md`.
- **Reset in one call** (`email + code + newPassword`) · a separate check-code endpoint with a reset token rejected · fewer endpoints, matches the SRS contract; the page handles a wrong code by returning to the code step and keeping the typed password.
- After a reset the student goes to **login, not auto signed in** · auto sign-in rejected · safer after an account-recovery event, and the student confirms they remember the new password. After a change the current device stays signed in (cookies re-issued with the new `tv`); other devices are signed out.
- The mail send on forgot is **not awaited** (it runs after the commit and its failure is logged) · awaiting it and returning 502 on failure rejected · a 502 or a slower answer for a real account would reveal that the account exists.
- Reset code email and the "password changed" email are always sent (Req 65). No library is added; Nodemailer already exists.
- Reuse of `otp_code` with `purpose = RESET_PASSWORD` and the same HMAC helpers (`generateOtp`, `hashOtp`, `sameHash`) as UC-01 · a separate reset-token table rejected · the SRS already defines it.

## Open decisions (defaults used above; change them while reviewing this spec)
1. **Rate limits** (in `src/constants.js`, in-memory, one Render instance, reset when the server restarts):
   - forgot-password: per IP 10 per 15 minutes; per email 1 per 60 seconds and 5 per hour (same numbers as resend).
   - reset-password: per IP 10 per 15 minutes (the 5-attempt code lock is the main protection per code).
   - change-password: 5 per 15 minutes per signed-in user (keyed by user id) and 20 per 15 minutes per IP.
2. **The Central Admin cannot use forgot-password.** `otp_code.university_id` is NOT NULL and the admin has none, so no code can be stored. The answer is the same 200 and nothing is sent. The production admin password is handled by the one-off script in `PROGRESS.md` ("Before deploy"). Alternative: make `otp_code.university_id` nullable (a schema change, not now).
3. **Suspended accounts and inactive universities may still reset** (login refuses them anyway). Alternative: refuse. Default chosen to keep the same-answer rule simple.
4. **`SAME_PASSWORD` check on change** (new password must differ from the current one). On reset it is not checked (the old hash is not compared). Drop it if you prefer fewer rules.
5. **The full `docs/srs/use-cases/UC-24-*.md`** still describes only `passwordChangedAt`; the two decisions above go into `docs/srs/05-decisions.md` now. Update the FYP .docx and the use-case file when you next edit the SRS (its header says edit the FYP doc first).

## Tasks
- [x] 1. `POST /api/auth/forgot-password`: zod validator, new constants and limiters, `sendResetCodeEmail` in `mail.service.js`, service (lock user, retire old reset codes, store the hash, send after commit, not awaited, failures logged), same-answer behaviour for unknown email, admin and unverified-or-verified accounts, route, `api-contract.md` entry, tests.
- [x] 2. Extract the "activate the account, create the wallet, give the welcome bonus" block of `verifyOtp` into one helper in `auth.service.js`. No behaviour change; the UC-01 and UC-02 tests must still pass.
- [x] 3. `POST /api/auth/reset-password`: validator (password rules, 6-digit code), service (lock user then code, state checks, attempts, hash, `passwordChangedAt`, `token_version` increment, unverified-account activation through the helper from task 2), `sendPasswordChangedEmail` after commit, limiter, contract entry, tests.
- [x] 4. `POST /api/auth/change-password`: `requireAuth`, validator, service (lock user, check current, set hash, `passwordChangedAt`, increment), re-issue cookies for this device, limiters, password-changed email, contract entry, tests.
- [x] 5. Frontend `/forgot-password` steps 1 and 2 (email and code, timer, resend, rate-limit and network states) and replace the placeholder `/forgot-password` links (read `forgot-password-1--email` and `-2--code`).
- [x] 6. Frontend steps 3 and 4 (new password, return-to-code on `OTP_*` errors keeping the password, success page to `/login`) (read `forgot-password-3--new-password` and `-4--success`).
- [x] 7. Extract the shared `Notice` (and `Card` if it repeats) into `components/ui` and use it in all four auth forms (`RegisterForm`, `VerifyForm`, `LoginForm`, `ForgotForm`); no behaviour change. Do it after task 6, before `/finish`.
- [x] 8. Frontend `/settings/password` (change password form with its errors) and a link from the placeholder `/dashboard` (read the password card of `settings` only).
- [x] 9. Docs: add the two decision rows to `docs/srs/05-decisions.md` (done with this spec; verified), `api-contract.md` entries verified against the spec. `docs/LEARNING.md` and the final PROGRESS update stay in `/finish`.

## Acceptance criteria
- [ ] Given a verified student, when asking for a reset code, then 200, a `RESET_PASSWORD` code (hash only, 10 minutes, 0 attempts) is stored and emailed, and older unused reset codes are retired.
- [ ] Given an unknown email, an admin email or any account, when asking for a reset code, then the status, body and message are identical, and no code is stored for the unknown or admin email.
- [ ] Given an UNVERIFIED account, when asking for a code and then resetting with the right code, then the password changes and the account becomes ACTIVE and verified with one wallet and one welcome bonus.
- [ ] Given a correct code and a valid new password, when resetting, then the code is used, the new hash works for login, the old password no longer logs in, `passwordChangedAt` is set and `token_version` is exactly one higher.
- [ ] Given a refresh token from before a reset or a change, when refreshing, then 401 `UNAUTHORIZED`.
- [ ] Given a wrong code, when resetting, then 422 `OTP_INVALID`, `attempts` goes up by 1 and the password is unchanged; on the 5th wrong code, 422 `OTP_LOCKED`, and the right code afterwards is also refused.
- [ ] Given a code older than 10 minutes, when resetting, then 422 `OTP_EXPIRED` and no attempt is added.
- [ ] Given a used code, when resetting again, then 422 `OTP_INVALID`.
- [ ] Given a weak new password and a correct code, when resetting, then 400 `VALIDATION_ERROR` and the code's attempts are unchanged.
- [ ] Given a signed-in student with the right current password, when changing, then 200, the hash, `passwordChangedAt` and `token_version` change, the response sets new cookies, and the old refresh token no longer works.
- [ ] Given a wrong current password, when changing, then 422 `CURRENT_PASSWORD_WRONG` and nothing changes.
- [ ] Given no access cookie, when changing the password, then 401 `UNAUTHORIZED`.
- [ ] Given too many requests, when asking for a code, resetting or changing, then 429 `RATE_LIMITED`.
- [ ] Given a reset or change, then the "password changed" email is sent, and the reset code email is sent for every forgot request that has an account.
- [ ] Given the forgot-password page, when each step and each error code occurs, then the matching design state is shown; on `OTP_INVALID` the page returns to the code step with the typed password kept.
- [ ] Given the change-password page, when the current password is wrong, then the error shows and the student stays signed in.

## Tests required
- Same answer on forgot → unknown email, admin email, verified, unverified: equal status, body and message; no `otp_code` row for the unknown and admin emails; the mail function is not called for them.
- Reset code storage → only the HMAC hash is stored (the code is not in the table), expiry is 10 minutes (fake timers), a new request retires older unused reset codes (one live code).
- Forgot mail failure → the answer is still 200 and the failure is logged (spy on `console.error`).
- OTP lock → 5 wrong codes lock it, the right code afterwards gives `OTP_LOCKED`; a wrong code adds exactly 1 attempt; expired and locked checks add none.
- Expiry → at 9:59 the code works, at 10:01 `OTP_EXPIRED` (fake timers).
- Single use → the same code twice gives success once, then `OTP_INVALID`; two parallel resets with the right code give one success and one `OTP_INVALID`.
- Password rules at the boundary → a weak password gives 400 and does not change `attempts`.
- Session end → after reset and after change, `token_version` is exactly +1 (atomic increment), `passwordChangedAt` is set, and the previous refresh cookie gets 401 on `/api/auth/refresh`.
- Login after reset → the new password logs in, the old one gives `INVALID_CREDENTIALS`.
- Unverified reset → the account becomes ACTIVE and verified, exactly one wallet, one `welcome:<userId>` ledger entry, and running verify-otp or reset again never gives a second bonus (idempotency).
- Shared helper → the UC-01 verify tests (one bonus, wrong-code lock) still pass unchanged after task 2.
- Reset is not affected by university or role → the university id comes from the user row, never the request (a body `universityId` is ignored).
- Change → right current password succeeds; wrong current password gives `CURRENT_PASSWORD_WRONG` and changes nothing; same password gives `SAME_PASSWORD`; no cookie gives 401; the response sets cookies carrying the new `tv`.
- Security emails → `sendPasswordChangedEmail` is called after a successful reset and a successful change, and not after a failed one; the mail module is mocked, so no real email is sent.
- Rate limits → the 2nd forgot for one email within 60 seconds, the 6th within an hour, the 11th reset per IP and the 6th change per user give 429 (limiters cleared with `resetKey` in tests).
- Frontend (by hand, no test runner yet): the four steps, resend with a cooldown, each `OTP_*` error returns to the code step with the password kept, the success page, the change-password form errors, and the old session is signed out after a change on another device.
