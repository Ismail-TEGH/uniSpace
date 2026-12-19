# 0004: Session = two JWT cookies, revoked with a per-user `token_version`

Date: 2026-12-19 · Use case: UC-02 · Status: accepted

## Context
Students and the admin must stay signed in for days, but a logout, a suspension (UC-19) or a password change (UC-24) must end the session. The browser must never see a token in JavaScript (XSS), and Neon must be able to sleep when nobody is using the app.

## Options
| Option | Good | Bad |
|---|---|---|
| A: 15-min access JWT + 7-day refresh JWT in httpOnly cookies, refresh carries `tv` checked against `user_account.token_version` | One integer column; no extra write per refresh; revokes every refresh token of a user with one atomic increment; `jsonwebtoken` is the only new library besides `cookie-parser` | No per-device sessions; a token already used stays valid until `tv` changes or it expires (no reuse detection); a leaked access token works up to 15 minutes |
| B: stored rotating refresh tokens (table, reuse detection) | Per-device logout, detects a stolen token | New table and migration, a write on every refresh, more code to teach and test |
| C: server sessions (session id in a cookie, row per session) | Instant revocation | A database read on every request, so Neon never sleeps and requests slow down |
| D: tokens in `localStorage` | Easy | Any XSS reads them; rejected by the project rules |

## Decision
Option A. Access cookie (`path=/`, 15 min) and refresh cookie (`path=/api/auth`, 7 days), both httpOnly, `SameSite=Lax`, `Secure` in production, signed HS256 with two different secrets.

## Why
- Revocation costs one column and one atomic `increment`; logout, suspension and password change all use it.
- The access token is not checked against the database, so requests stay fast and Neon can sleep; the database is checked at login, refresh and `/me`.
- Two secrets and a pinned algorithm mean an access token can never act as a refresh token, or the other way round.
- `SameSite=Lax` plus JSON `POST` calls through the same-origin `/api` proxy gives CSRF protection without a token.

## Consequences
Easier: revoke all sessions of a user; no session table. Harder: logging out on one device logs out every device; a suspended student keeps API access for at most 15 minutes. Found in the review: refresh clears cookies only on a 401 or 403 (a database error must not log out a valid session), and logout clears cookies before touching the database. The per-email login limiter counts successful logins too, so someone can lock a known email for 15 minutes (accepted; counting only failures is a later option). At scale: move to a stored token table for per-device sessions and reuse detection, keep the limiters in Redis for more than one instance, and shorten the access lifetime for sensitive actions.
