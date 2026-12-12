# Frontend rules (Next.js App Router + Tailwind)

## Structure
```
frontend/
  public/                    static files (stays at the frontend root)
  src/app/                   pages and layouts only
    (auth)/                  register, verify, login, forgot password
    (app)/                   signed-in shell (sidebar + top bar)
    room/                    the dark virtual room
  src/components/ui/         shared pieces: Button, Input, Badge, Card, Table, Modal, EmptyState
  src/components/<feature>/  feature pieces, e.g. components/booking/
  src/hooks/                 custom React hooks (useSomething.js)
  src/lib/api.js             the only place that calls the backend
  src/lib/format.js          formatting helpers (money with currency, dates)
```
- Pages compose components and hold no reusable UI. Reusable UI goes in `components/`.
- Import with the `@/` alias, which means `src/`: `import { apiFetch } from "@/lib/api"`.
- No `features/`, `store/` or `context/` folders. Add one only when a task truly needs it and the user approves.
- Create a folder or file only when the current task needs it (for example `format.js` appears with the first task that formats money or dates). No empty placeholder folders.
- JavaScript only. Server Components by default; add `"use client"` only for state, effects or browser APIs.

## Talking to the backend
- Call `/api/...` only. `next.config.mjs` rewrites `/api/*` to the Express backend, so the browser sees one origin and httpOnly cookies work.
- Never store tokens in localStorage. Auth is the httpOnly cookie pair (15-minute access, 7-day refresh).
- On a 401, try `/api/auth/refresh` once, then redirect to login.
- Request and response shapes come from `api-contract.md`. If something is missing there, stop and say so; don't guess.
- The backend validates and decides. Client-side validation is only for quick feedback.

## Design
- Before building a screen, read its files listed in the spec (from `docs/design/INDEX.md`): the `.html` for exact values, the `.png` for the look.
- Use the theme tokens from `docs/design/design-tokens.css` (`bg-navy`, `text-slate-500`, `border-line`, `rounded-control`…). No raw hex values in components.
- The tokens are already in `src/app/globals.css` (`@theme` block).
- Fonts: Inter (body) and Plus Jakarta Sans (headings) through `next/font/google`, set up in `src/app/layout.js`.
- Designs are 1440 px desktop. Build mobile-first and collapse the sidebar under `lg`.

## Every data view has four states
Loading, empty, error and success. Use the matching design screen when one exists (e.g. `notifications--empty`, `top-up--failed`).

## Money and actions
- Money actions (book, confirm, top up, accept, refund) are pessimistic: disable the button while waiting, show the server result, never fake success.
- Send a `clientKey` (idempotency key) with booking requests so a double click can't book twice.
- Chat polls every 10 s only while the thread is visible; clear the interval on unmount and when the tab is hidden.
