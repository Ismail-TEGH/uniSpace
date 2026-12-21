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
Screens: password card of `settings` (the `/settings` page)

### GET /api/catalog/skills  (UC-03)
Auth: `access` cookie, student only
Query: `q` (optional, up to 50 characters)
200 data: `{ "skills": [ { "id": "...", "name": "C++" } ] }`
- Skills are global (the same list for every university). At most 20 results, sorted by name. With `q`, the skills whose normalised name contains the text (case, extra spaces ignored). Without `q`, the first 20. `%` and `_` in `q` are plain characters.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `q` longer than 50 characters; `error.fields` |
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 403 | `FORBIDDEN` | the account is the Central Admin |
Screens: the skills picker of `profile-setup-step-3-of-3` and `my-profile`

### GET /api/catalog/courses  (UC-03)
Auth: `access` cookie, student only
Query: `q` (optional, up to 50 characters)
200 data: `{ "courses": [ { "id": "...", "code": "CS-301", "name": "Database Systems" } ] }`
- Only courses of the student's own university (from the token; a `universityId` in the query is ignored). At most 20 results, sorted by code. With `q`, the courses whose name contains the text, or whose code matches it ignoring case, spaces and hyphens (`cs301` finds `CS-301`).
Errors: same as `GET /api/catalog/skills`
Screens: the courses picker of `profile-setup-step-3-of-3` and `my-profile`

### POST /api/catalog/skills  (UC-03)
Auth: `access` cookie, student only
Request: `{ "name": "string" }`
- Trimmed and repeated spaces collapsed first. Then 2 to 50 characters; letters, digits, spaces and `. + # -` only (so `C++`, `C#`, `Node.js` work).
201 data: `{ "skill": { "id": "...", "name": "Data Analysis" } }` (a new skill; `created_by_id` is the caller)
200 data: `{ "skill": { ... } }` (the name already exists, compared ignoring case and extra spaces; the **existing** entry comes back with its stored spelling and nothing is created)
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | name missing, too short or long, or has a character that is not allowed; `error.fields.name` |
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 403 | `FORBIDDEN` | the account is the Central Admin |
| 429 | `RATE_LIMITED` | more than 20 creates in one hour for the signed-in student (skills and courses together; a request refused with 400 is not counted) |
Notes: safe to repeat and safe when two students add the same name at once (the unique index decides; both get the same entry). The limit is counted in memory and resets when the server restarts.
Screens: "add new" in the skills picker

### POST /api/catalog/courses  (UC-03)
Auth: `access` cookie, student only
Request: `{ "code": "string", "name": "string" }`
- Both are trimmed and repeated spaces collapsed first. `code`: 2 to 20 characters; letters, digits, spaces and `-` only. `name`: 2 to 100 characters; letters, digits, spaces and `. + # - & ( ) ,` only.
- The course is made in the student's own university (from the token; a `universityId` in the body is ignored).
201 data: `{ "course": { "id": "...", "code": "CS-301", "name": "Database Systems" } }`
200 data: `{ "course": { ... } }` (a course with the same code already exists in this university, ignoring case, spaces and hyphens: `CS-301` = `CS 301` = `cs301`; the **existing** course comes back unchanged, even if the name sent differs)
Errors: same as `POST /api/catalog/skills`; `error.fields` names `code`, `name` or both
Notes: the same code in another university is a different course.
Screens: "add new" in the courses picker

### GET /api/profile/me  (UC-03)
Auth: `access` cookie, student only
200 data:
```json
{
  "profile": {
    "department": "Computer Science", "degreeProgram": "BS Software Engineering", "semester": 6,
    "bio": null, "interests": ["chess"], "strengths": [], "teachingApproach": null,
    "pictureKey": null, "pictureUrl": null, "ratingAverage": 0, "ratingCount": 0,
    "offeredSkills": [ { "id": "...", "name": "Python" } ],
    "wantedSkills": [],
    "courses": [ { "id": "...", "code": "CS-301", "name": "Database Systems" } ],
    "availability": [ { "day": 1, "start": "16:00", "end": "18:00" } ]
  },
  "isComplete": true,
  "completionPercent": 50,
  "missing": { "PROFILE": [], "TUTORING_GIG": ["availability"], "FREELANCE_GIG": [], "BARTER": [] }
}
```
- The profile is always the caller's own (from the token). A student who never saved gets the same shape with empty values, `isComplete: false` and `completionPercent: 0`; reading creates nothing.
- `completionPercent` is computed on every read: filled items out of 12 (picture, department, degree program, semester, courses, offered skills, wanted skills, availability, bio, interests, strengths, teaching approach), rounded.
- `isComplete` is the stored flag: department, degree program, semester, at least one course and one offered skill.
- `missing`: item names still empty. `PROFILE` lists the five required items; the other keys list what each action needs (`TUTORING_GIG`: `courses`, `availability`; `FREELANCE_GIG` and `BARTER`: `skillsOffered`).
- `availability`: `day` 1 (Monday) to 7, `start` and `end` as `HH:MM` in Pakistan time (`Asia/Karachi`); `24:00` is only an end. Sorted by day, then start. Skills sorted by name, courses by code.
- `pictureKey` is the stored object key. `pictureUrl` is a presigned download URL valid for 5 minutes, or `null` when there is no picture or signing failed (the failure is logged and the rest of the profile still loads). Ask again for a fresh URL after it expires.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 403 | `FORBIDDEN` | the account is the Central Admin |
Screens: `my-profile`, the dashboard reminder card, `profile-setup-step-3-of-3` (to load saved values)

### PUT /api/profile/me  (UC-03)
Auth: `access` cookie, student only
Request (every field is optional; the save **replaces the whole profile**, so a field that is missing or blank is cleared):
```json
{
  "department": "Computer Science", "degreeProgram": "BS Software Engineering", "semester": 6,
  "bio": "string", "teachingApproach": "string",
  "interests": ["chess"], "strengths": ["SQL"],
  "offeredSkillIds": ["uuid"], "wantedSkillIds": ["uuid"], "courseIds": ["uuid"],
  "availability": [ { "day": 1, "start": "16:00", "end": "18:00" } ],
  "pictureKey": "profiles/<userId>/<uuid>.jpg"
}
```
- `department`, `degreeProgram`: 2 to 100 characters after trimming (blank clears). `semester`: whole number 1 to 12 (or `null`). `bio`, `teachingApproach`: up to 500 characters. `interests`, `strengths`: up to 10 items of 1 to 30 characters. `offeredSkillIds`, `wantedSkillIds`, `courseIds`: up to 15 UUIDs each, no repeats; a skill cannot be in both skill lists. `availability`: up to 28 slots; `start` before `end` on the same day, both on 30-minute steps; slots on one day may touch but not overlap.
- `pictureKey` (or `null` to remove the picture) must be a key from `POST /api/profile/picture-upload-url` for **this** account: `profiles/<your userId>/<uuid>.jpg|png|webp`, otherwise 400 on `pictureKey`. When the key differs from the saved one, the server first asks R2 about the object (`HEAD`): it must exist, be 5 MB or less and be a JPG, PNG or WebP, otherwise 400 on `pictureKey` and nothing is saved. A key equal to the saved one is not checked again; if another tab replaced the picture between that check and the save, the key is refused with the same 400 (`pictureKey`, "please upload it again") instead of being saved unchecked. If R2 cannot be reached, 502 `STORAGE_UNAVAILABLE` and nothing is saved.
- When a save replaces or removes the picture, the old R2 object is deleted after the save, in the background. If that delete fails it is only logged; the response is still 200.
- A `userId` or `universityId` in the body is ignored.
200 data: the same as `GET /api/profile/me` (the saved profile, `isComplete`, `completionPercent`, `missing`)
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | a field breaks a rule above, two slots overlap, or a skill is both offered and wanted; `error.fields` names each field (`availability` for any slot problem). Nothing is saved |
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 403 | `FORBIDDEN` | the account is the Central Admin |
| 404 | `NOT_FOUND` | a skill id does not exist, or a course id does not exist or belongs to another university (the same answer for both). Nothing is saved |
| 502 | `STORAGE_UNAVAILABLE` | a new `pictureKey` was sent and R2 could not be reached for the check. Nothing is saved |
Notes: safe to repeat (the same body twice gives the same result). The first save creates the profile. Two saves from two tabs run one after the other (the profile row is locked). `isComplete` is recomputed in the same transaction on every save.
Screens: `profile-setup-step-3-of-3` ("Save & Continue"), `my-profile` (edit)

### POST /api/profile/picture-upload-url  (UC-03)
Auth: `access` cookie, student only
Request: `{ "contentType": "image/jpeg", "sizeBytes": 1048576 }`
- `contentType`: `image/jpeg`, `image/png` or `image/webp`. `sizeBytes`: whole number, 1 to 5 242 880 (5 MB).
200 data:
```json
{ "uploadUrl": "https://<account>.r2.cloudflarestorage.com/<bucket>/profiles/<userId>/<uuid>.jpg?X-Amz-...", "key": "profiles/<userId>/<uuid>.jpg", "expiresInSeconds": 300 }
```
- The browser then sends `PUT <uploadUrl>` with the file as the body and **exactly** the same `Content-Type` header (no cookies; this goes to R2, not to our API). The type and the length are signed, so R2 refuses anything else (403). The URL works for 5 minutes.
- Then send `key` as `pictureKey` in `PUT /api/profile/me`. Nothing is stored in our database until that save.
- The key is always under the caller's own `profiles/<userId>/` prefix.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | wrong `contentType`, `sizeBytes` over 5 MB, zero or not a whole number; `error.fields` names `contentType` or `sizeBytes` |
| 401 | `UNAUTHORIZED` | no or invalid `access` cookie |
| 403 | `FORBIDDEN` | the account is the Central Admin |
| 502 | `STORAGE_UNAVAILABLE` | the URL could not be signed (logged with `console.error`) |
Notes: the bucket needs a CORS rule that allows `PUT` with the `Content-Type` header from the frontend origin. A picture that is uploaded but never saved stays in R2 (see the orphan follow-up in `PROGRESS.md`).
Screens: `profile-setup-step-3-of-3` (picture uploader), `my-profile`

### GET /api/healthcheck  (Task 0)
Auth: none
200 data: { "status": "ok" }
Errors: none
Side effects: none. Does not query the database, so Neon can sleep when idle.
