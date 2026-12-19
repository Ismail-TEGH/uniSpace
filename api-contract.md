# UniSpace API contract

The single source of truth for how frontend and backend talk. The backend adds or updates an entry in the same task that builds the endpoint, and the frontend builds only from what is written here.

## Conventions
- Base path: `/api` (the frontend calls `/api/...`; Next.js rewrites it to the Express backend).
- Auth: httpOnly cookies (`access` 15 min, `refresh` 7 days). `universityId` comes from the token, never from the request.
- JSON in and out. Money is in whole numbers with a currency: `{ "amount": 25, "currency": "RC" }` (`CC` or `RC`).
- Dates are ISO 8601 UTC strings.
- Every response has the same envelope.
  - Success: `{ "statusCode": 200, "data": { ... }, "message": "Readable text", "success": true }`
  - Error: `{ "statusCode": 422, "data": null, "message": "Readable text", "success": false, "error": { "code": "STRING_CODE", "fields": { "email": "..." } } }` (`fields` only on validation errors)
- Always check `error.code` (stable, for example `EMAIL_EXISTS`) in the frontend and in tests, never `message`. The frontend's `src/lib/api.js` unwraps `data` once, so pages receive the data directly.
- In the endpoint entries below, the success body shown is the contents of `data`.
- Status codes: 400 validation, 401 not signed in, 403 wrong role, 404 not found **or another university's record**, 409 state conflict or duplicate, 422 business rule refused, 429 rate limit.

## Endpoint template
Copy this for each endpoint, grouped under its use case. The example shows the format only; the real fields and codes come from the UC-01 spec.

```
### POST /api/auth/register  (UC-01)
Auth: none
Request: { "fullName": "string", "email": "string", "password": "string" }
201 data: { "user": { "id": "...", "email": "...", "status": "UNVERIFIED" } }   (full body: { "statusCode": 201, "data": { "user": {...} }, "message": "Registered", "success": true })
Errors: 400 VALIDATION_ERROR · 409 EMAIL_EXISTS · 422 DOMAIN_NOT_APPROVED · 422 UNIVERSITY_INACTIVE
Side effects: OTP email sent after commit
Screens: register, register--personal-email-error, register--email-already-exists
```

## Endpoints

### POST /api/auth/register  (UC-01)
Auth: none
Request: `{ "fullName": "string 2-100", "email": "string", "password": "string 8-72, at least one letter and one digit" }`
- The server trims and lower-cases `email` (` Ali@UOG.edu.pk ` = `ali@uog.edu.pk`). The university comes from the email domain.
201 data: `{ "user": { "id": "uuid", "email": "ali@uog.edu.pk", "status": "UNVERIFIED" }, "alreadyPending": false }`
- `alreadyPending` is `true` when an UNVERIFIED account for this email already existed (see below), so the verify page can tell the student their password did not change. It is `false` for a brand new account.
- Registering again with an email whose account is still UNVERIFIED does not change its name or password (the first registration keeps them, so a stranger cannot take over someone's email). It only retires the old codes and sends a new one, like resend; the response is a 201 with the same `user.id` and `alreadyPending: true`. (If the email send fails, the 502 does not carry this flag.)
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad name, email format or password; `error.fields` has one message per field (`fullName`, `email`, `password`) |
| 409 | `EMAIL_EXISTS` | the email belongs to a verified account |
| 422 | `PERSONAL_EMAIL` | gmail.com, yahoo.com, outlook.com, hotmail.com, icloud.com |
| 422 | `DOMAIN_NOT_APPROVED` | any other domain that is not in the approved list |
| 422 | `UNIVERSITY_INACTIVE` | the domain or its university is switched off |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP |
| 502 | `EMAIL_SEND_FAILED` | the account is saved but the code email failed; the student can request a new code (`POST /api/auth/resend-otp`) |
Side effects: a 6-digit code (valid 10 minutes) is emailed after the database commit. The code is never in the response.
Screens: `register`, `register--personal-email-error`, `register--email-already-exists`, `register--university-not-on-unispace`

### POST /api/auth/login  (UC-02)
Auth: none
Request: `{ "email": "string", "password": "string, 1-72 characters" }`
- The server trims and lower-cases `email`. The register password rules are not applied here.
200 data: `{ "user": { "id": "uuid", "fullName": "Ali Khan", "email": "ali@uog.edu.pk", "role": "STUDENT", "universityId": "uuid or null (admin)" } }`
- No token in the body. The server sets two cookies: `access` (15 min, path `/`) and `refresh` (7 days, path `/api/auth`). Both are `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Tokens are HS256 JWTs; `universityId` and `role` inside come from the database.
- Check order: input, find the account, check the password, then the account state. A wrong password never reveals the state of the account.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad email format or empty password; `error.fields` has `email` and/or `password` |
| 401 | `INVALID_CREDENTIALS` | wrong password or unknown email (same message for both) |
| 403 | `ACCOUNT_NOT_VERIFIED` | correct password, email not verified (no code is sent; use `POST /api/auth/resend-otp`) |
| 403 | `ACCOUNT_SUSPENDED` | correct password, account suspended |
| 403 | `UNIVERSITY_INACTIVE` | correct password, the student's university is switched off (not checked for the admin) |
| 429 | `RATE_LIMITED` | more than 20 requests in 15 minutes from one IP, or more than 10 for the same email |
Notes: limits are counted in memory and reset when the server restarts. No cookie is set on any error.
Screens: `log-in`, `log-in--wrong-password`, `log-in--unverified-account`, `log-in--suspended-account`, `log-in--university-inactive`

### POST /api/auth/refresh  (UC-02)
Auth: the `refresh` cookie (the browser sends it automatically; it is only sent to `/api/auth/*`)
Request: no body
200 data: `null`. The server sets new `access` and `refresh` cookies (same flags as login). The refresh cookie is re-issued with a fresh 7 days and the user's current `token_version`.
- The user's state is checked again (verified, not suspended, university active), and `role` and `universityId` in the new access token are read from the database again.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | cookie missing, expired, tampered or an access token; the user no longer exists or is unverified; the token's version is older than the user's `token_version` (after logout, suspension or a password change) |
| 403 | `ACCOUNT_SUSPENDED` | the account was suspended after login |
| 403 | `UNIVERSITY_INACTIVE` | the student's university was switched off after login |
| 500 | `INTERNAL_ERROR` | an unexpected server or database error (cookies are NOT cleared: the session may still be valid, and the frontend keeps the student signed in) |
Notes: on every 401 and 403 both cookies are cleared, so the frontend sends the student to `/login`. No rate limit. A refresh token that was already used stays valid until it expires or the version changes (no per-token reuse detection).
Screens: none (called by `src/lib/api.js` after a 401)

### POST /api/auth/logout  (UC-02)
Auth: none needed (reads the `refresh` cookie if there is one)
Request: no body
200 data: `null`. Always 200 for a missing, tampered, expired or outdated cookie. Both cookies are cleared (same name and path as when set), before the version is raised, so even if the database fails (500 `INTERNAL_ERROR`, never hidden) the browser has still lost its cookies.
- If the refresh cookie has a valid signature (an expired one is accepted) and its version is still current, the user's `token_version` goes up by 1, which ends every refresh token of that user on every device. With no cookie, a tampered cookie or an already-outdated version, it only clears cookies and changes nothing.
Notes: an access token already issued keeps working until it expires (at most 15 minutes).
Screens: placeholder `/dashboard` (Logout button)

### GET /api/auth/me  (UC-02)
Auth: the `access` cookie
Request: none
200 data: `{ "user": { "id": "uuid", "fullName": "Ali Khan", "email": "ali@uog.edu.pk", "role": "STUDENT", "universityName": "University of Gujrat or null (admin)" } }`
Errors:
| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | cookie missing, expired or tampered; a refresh token; the user no longer exists |
Notes: the user is the one in the token; nothing in the body or query can pick another user. The frontend calls refresh once on a 401 and retries.
Screens: placeholder `/dashboard`

### POST /api/auth/verify-otp  (UC-01)
Auth: none
Request: `{ "email": "string", "code": "string, exactly 6 digits" }`
- The server trims and lower-cases `email`, same as register.
200 data: `{ "user": { "id": "uuid", "fullName": "Ali Khan", "email": "ali@uog.edu.pk", "role": "STUDENT", "universityId": "uuid" } }` (message: "Email verified. You are signed in.")
- Same user shape as `POST /api/auth/login`. The response also sets the `access` and `refresh` httpOnly cookies (same cookies and rules as login), only after the transaction below committed. The body has no token. Failed attempts (wrong, expired, locked, unknown email, already verified) set no cookie. The account is ACTIVE after this call.
- In one transaction: the code is marked used, the account becomes ACTIVE and verified, a wallet is created with `setting.welcome_bonus` Campus Credits (default 2), and one ledger entry `welcome:<userId>` is written. The bonus is given once.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad email format or a code that is not 6 digits; `error.fields` has `email` and/or `code` |
| 409 | `ALREADY_VERIFIED` | the account is already verified (no second bonus) |
| 422 | `OTP_INVALID` | wrong code (`attempts` +1), unknown email (same answer, reveals nothing), or no unused code (use resend) |
| 422 | `OTP_LOCKED` | the 5th wrong code, or any later try on a locked code, even with the right digits |
| 422 | `OTP_EXPIRED` | the code is older than 10 minutes |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP |
Notes: a wrong code is counted even though the response is an error (the increment is committed first). Expired and locked checks do not add attempts.
Screens: `verify-email-10-min-timer`, `verify--wrong-code`, `verify--code-expired`, `verify--locked-after-5-attempts`

### POST /api/auth/resend-otp  (UC-01)
Auth: none
Request: `{ "email": "string" }`
- The server trims and lower-cases `email`, same as register.
200 data: `null` (message: "If the account exists, we sent a new code.")
- The answer is the same for an unknown email and for an already verified account (nothing is sent), so it never reveals who is registered.
- For an UNVERIFIED account: older unused codes are retired, a new 6-digit code (valid 10 minutes, 0 attempts) is stored as a hash and emailed after the commit. This also replaces an expired or locked code.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad email format; `error.fields.email` |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP (any emails), or a second request for the same email within 60 seconds, or more than 5 for the same email in one hour |
| 502 | `EMAIL_SEND_FAILED` | the new code is saved but the email failed; try again after the cooldown |
Notes: limits are counted in memory, so they reset when the server restarts. The per-email limits count every request for that email, known or not.
Screens: `verify-email-10-min-timer`, `verify--code-expired`, `verify--locked-after-5-attempts` (resend button)

### POST /api/auth/forgot-password  (UC-24)
Auth: none
Request: `{ "email": "string" }`
- The server trims and lower-cases `email`, same as register.
200 data: `null` (message: "If the account exists, we sent a code.")
- The answer is the same for an unknown email, the Central Admin, and any student account (verified, unverified or suspended). It never reveals who is registered.
- For a student account: older unused `RESET_PASSWORD` codes are retired and a new 6-digit code (valid 10 minutes, 0 attempts) is stored as a hash and emailed after the commit. The email is not awaited, so a failed send is only logged on the server and never changes the answer; the student asks again after the cooldown. The code is never in the response. Codes for email verification (`VERIFY_EMAIL`) are not touched.
- The Central Admin has no university, so no code can be stored: nothing is sent (recovery is a script, see `PROGRESS.md`).
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad email format; `error.fields.email` |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP (any emails), or a second request for the same email within 60 seconds, or more than 5 for the same email in one hour |
Notes: limits are counted in memory (their own counters, separate from resend-otp) and reset when the server restarts. The per-email limits count every request for that email, known or not. A real account answers a few tens of milliseconds slower than an unknown email (accepted: the limits cap how many probes anyone can make).
Screens: `forgot-password-1--email`, `forgot-password-2--code` (resend)

### POST /api/auth/reset-password  (UC-24)
Auth: none (no cookie is read or set)
Request: `{ "email": "string", "code": "string", "newPassword": "string" }`
- `email` is trimmed and lower-cased. `code` is exactly 6 digits. `newPassword` follows the register rules (8–72 characters, a letter and a digit). A body `universityId` is ignored.
200 data: `null` (message: "Password changed. Log in with your new password.")
- In one transaction: the code is marked used, the new bcrypt hash is stored, `passwordChangedAt` is set and `token_version` goes up by exactly 1, so every refresh token (all devices) stops working at once; an access token already issued works until it expires (at most 15 minutes).
- An UNVERIFIED account is also verified and made ACTIVE, with its wallet and welcome bonus (once). The student then goes to login; no auto sign-in.
- A "your password was changed" email is sent after the commit (not awaited; a failure is only logged).
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad email, code not 6 digits or weak new password; `error.fields`. Checked **before** the code, so it never adds an attempt |
| 422 | `OTP_INVALID` | wrong code (`attempts + 1` is saved), no unused code, a used code, or an unknown email (same answer) |
| 422 | `OTP_EXPIRED` | code older than 10 minutes (no attempt added) |
| 422 | `OTP_LOCKED` | 5 wrong codes; the right code is refused afterwards too (no attempt added). Ask for a new code |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP |
Notes: the limit is counted in memory and resets when the server restarts. The Central Admin has no code, so gets `OTP_INVALID`.
Screens: `forgot-password-3--new-password`, `forgot-password-4--success`

### POST /api/auth/change-password  (UC-24)
Auth: `access` cookie
Request: `{ "currentPassword": "string", "newPassword": "string" }`
- `currentPassword` is 1–72 characters (shape only). `newPassword` follows the register rules (8–72 characters, a letter and a digit). The user is the one in the access token; no id is sent.
200 data: `null` (message: "Password changed.")
- In one transaction (user row locked): the current password is checked, the new bcrypt hash is stored, `passwordChangedAt` is set and `token_version` goes up by exactly 1. Every other device's refresh token stops working at once; their access tokens work until they expire (at most 15 minutes).
- The response **sets new `access` and `refresh` cookies** (with the new `tv`), so this device stays signed in.
- A "your password was changed" email is sent after the commit (not awaited; a failure is only logged).
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | missing current password or weak new password; `error.fields` |
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 422 | `CURRENT_PASSWORD_WRONG` | the current password is not correct (nothing changes). 422 and not 401, because the frontend turns every 401 into a refresh and a redirect to `/login` |
| 422 | `SAME_PASSWORD` | the new password equals the current one (nothing changes) |
| 429 | `RATE_LIMITED` | more than 20 requests in 15 minutes from one IP, or more than 5 in 15 minutes for the signed-in user |
Notes: limits are counted in memory and reset when the server restarts.
Screens: password card of `settings` (minimal `/settings/password` page)

### GET /api/healthcheck  (Task 0)
Auth: none
200 data: { "status": "ok" }
Errors: none
Side effects: none. Does not query the database, so Neon can sleep when idle.
