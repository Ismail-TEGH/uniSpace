# 0005: Password reset in one call, ended sessions through token_version

Date: 2026-12-19 · Use case: UC-24 · Status: accepted

## Context
A student who forgot the password proves they own the inbox with a 6-digit code, then sets a new password. We needed to decide how the code and the new password reach the server, and how old sessions end. Limits: no new package, Neon free tier (no database read on every request), the same-answer rule (the API must not reveal which emails are registered).

## Options
| Option | Good | Bad |
|---|---|---|
| A. One call: `POST /reset-password` with `email + code + newPassword` | One endpoint, no extra token, matches the SRS contract | A wrong code is found only at the last step, so the page must go back to the code step and keep the typed password |
| B. Two calls: check the code, get a short-lived reset token, then set the password | Wrong code is found early | Second endpoint, a token to sign, store and expire, more states to test |
| C. Emailed link with a long token instead of a code | No typing | Different from the UC-01 code flow, and mail scanners can open links |

## Decision
We reset in one call (A), reuse `otp_code` with `purpose = RESET_PASSWORD`, and end old sessions by raising `user_account.token_version` in the same transaction as the new hash.

## Why
- One endpoint and one state check: lock the user, then the newest unused code, re-check attempts, expiry and hash, then write. The 5-attempt lock protects each code.
- The password is validated before the code is checked, so a typo in the password never burns an attempt.
- `token_version` (decision 0004) ends every refresh token at once with no per-request database read. `passwordChangedAt` is still stored because the SRS asks for it.
- A successful reset also verifies an unverified account, because the code proves the email is theirs (see `docs/srs/05-decisions.md`).

## Consequences
Easier: few endpoints, same HMAC helpers as UC-01, one place for the bonus rule (`activateAccount`). Harder: an access token already issued works for up to 15 minutes after a reset or change. A real account answers a few tens of milliseconds slower than an unknown email on forgot-password (accepted, the limiters cap probing). The Central Admin cannot use it (no university for `otp_code`); recovery is the create-admin script. At scale: move the limiters from memory to Redis, and consider a short denylist of revoked access tokens if 15 minutes is too long.
