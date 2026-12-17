# 0003: Email via Brevo SMTP for better delivery to university mail; Gmail SMTP remains a fallback

Date: 2026-12-15 · Use case: UC-01 · Status: accepted

## Context
Registration and resend email a 6-digit code. With Gmail SMTP (a personal address sending to university mail) the code did not reach university inboxes reliably, and students could not verify. We need a provider built for transactional mail, and we want to switch without editing code.

## Options
| Option | Good | Bad |
|---|---|---|
| A: Brevo SMTP, chosen from `.env` | Built for transactional mail, free tier, verified sender and domain authentication (SPF, DKIM) help delivery; same Nodemailer, no new package | A Brevo account and a verified sender to set up |
| B: keep Gmail SMTP | Already works in code | Personal sender, poor delivery to university servers, low daily limits |
| C: provider HTTP API (SDK) | Richer features | New package and a rewrite of `mail.service.js` |

## Decision
`mail.service.js` reads `SMTP_HOST`, `SMTP_PORT` and `SMTP_SECURE` from `.env` (defaults: `smtp.gmail.com`, `465`, `true`), with `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM`. Brevo is the main provider (`smtp-relay.brevo.com`, `587`, `false`). Gmail SMTP stays as a fallback by changing `.env` only (leave the three variables empty): same Nodemailer code. Timeouts stay for every provider: connection 10 s, greeting 10 s, socket 15 s, so a hang becomes `502 EMAIL_SEND_FAILED` instead of a reset.

For local work only, `DEV_LOG_OTP=true` also prints `[dev] OTP for <email>: <code>` in the backend console, and only when `NODE_ENV` is exactly `development` (an unset `NODE_ENV`, common on servers, does not count; changed after the UC-01 review). Both conditions are required, so a missing `NODE_ENV` on a server cannot leak codes by itself. Locally, set `NODE_ENV=development` and `DEV_LOG_OTP=true` in `backend/.env`.

## Why
- Only configuration changes between providers, so switching (or rolling back) is an `.env` or Render variable edit.
- Port 587 with STARTTLS is also reachable on networks that block 465.
- Authenticating our own sending domain is what makes university mail servers trust the message; it is done in Brevo and DNS, not in code.
- The dev log lets us develop when mail is slow or blocked, without weakening production.

## Consequences
Easier: a delivery problem is fixed by changing provider settings. Harder: with Brevo, `SMTP_USER` is a login, not an address, so `MAIL_FROM` must be a sender verified in Brevo. A free-tier daily limit exists; at scale we would move to a paid plan or a dedicated sending domain, and send through a queue with retries.

## Documents to keep in step
- SRS markdown copies updated with this decision: `docs/srs/06-tech-stack.md` (Section 1.10), `docs/srs/00-overview.md`, `docs/srs/05-decisions.md` (A13).
- **The original report (.docx), Section 1.10 (and the same wording in the overview and decision A13), still says "Gmail SMTP" and must be updated by hand to "Brevo SMTP, with Gmail SMTP as a fallback".**
