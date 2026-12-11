# Frontend rules (Next.js App Router + Tailwind)

## Structure
- `app/` routes: `(auth)/` for register, verify, login and forgot password; `(app)/` for the signed-in shell (sidebar + top bar); `room/` for the dark virtual room.
- `components/ui/` holds shared pieces (Button, Input, Badge, Card, Table, Modal, EmptyState); `components/<feature>/` holds feature pieces.
- `lib/api.js` is the only place that calls the backend.
- JavaScript only. Server Components by default; add `"use client"` only for state, effects or browser APIs.

## Talking to the backend
- Call `/api/...` only. `next.config.js` rewrites `/api/*` to the Express backend, so the browser sees one origin and httpOnly cookies work.
- Never store tokens in localStorage. Auth is the httpOnly cookie pair (15-minute access, 7-day refresh).
- On a 401, try `/api/auth/refresh` once, then redirect to login.
- Request and response shapes come from `api-contract.md`. If something is missing there, stop and say so; don't guess.
- The backend validates and decides. Client-side validation is only for quick feedback.

## Design
- Before building a screen, read its files listed in the spec (from `docs/design/INDEX.md`): the `.html` for exact values, the `.png` for the look.
- Use the theme tokens from `docs/design/design-tokens.css` (`bg-navy`, `text-slate-500`, `border-line`, `rounded-control`…). No raw hex values in components.
- Fonts: Inter (body) and Plus Jakarta Sans (headings) through `next/font/google`.
- Designs are 1440 px desktop. Build mobile-first and collapse the sidebar under `lg`.

## Every data view has four states
Loading, empty, error and success. Use the matching design screen when one exists (e.g. `notifications--empty`, `top-up--failed`).

## Money and actions
- Money actions (book, confirm, top up, accept, refund) are pessimistic: disable the button while waiting, show the server result, never fake success.
- Send a `clientKey` (idempotency key) with booking requests so a double click can't book twice.
- Chat polls every 10 s only while the thread is visible; clear the interval on unmount and when the tab is hidden.
