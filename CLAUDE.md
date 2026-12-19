# UniSpace

A multi-university marketplace for peer tutoring, freelance work and barter pacts (BSSE FYP, University of Gujrat).
Students register with an approved university email and stay inside their own university. Paid bookings use escrow, and an admin decides disputes.

Built by one team member with Claude Code. The team learns from specs, PRs and `docs/LEARNING.md`.

## Stack (fixed; do not add libraries without asking)
- **Frontend** `frontend/`: Next.js App Router, JavaScript (no TypeScript), Tailwind CSS v4. Deployed on Vercel.
- **Backend** `backend/`: Node.js, Express, Prisma, ES modules (`import`/`export`, `.js` in relative imports). Deployed on Render.
- **Database**: PostgreSQL on Neon (free tier).
- **Services**: Nodemailer (SMTP through Brevo, see `docs/decisions/0003-email-via-brevo.md`), Safepay sandbox, Cloudflare R2 (S3 SDK, presigned URLs), Agora Web SDK, AssemblyAI, node-cron.
- **Tests**: Vitest + Supertest in `backend/`.

## Commands
- Backend: `cd backend && npm run dev`, `npm test`, `npm run migrate:test` (apply migrations to the Neon test branch), `npx prisma migrate dev`, `npx prisma generate`
- Frontend: `cd frontend && npm run dev`, `npm run lint`

## Where things are (read only what the task needs)
- `PROGRESS.md`: what is done, current use case and task, what is next. Read first.
- `specs/UC-XX-*.md`: the spec being built. It's the source of truth for the task.
- `api-contract.md`: every endpoint (request, response, errors). Backend writes it, frontend reads it.
- `docs/srs/README.md`: index of the FYP doc split into files; `docs/srs/use-cases/` has one file per use case.
- `docs/design/INDEX.md`: screens per use case; `docs/design/design-system.md`: colours, type, components.
- `docs/decisions/`: why big choices were made. `docs/LEARNING.md`: team journal.
- Never read `docs/original/` (the .docx), and never read all design screens at once.

## Workflow (spec-driven)
1. `/spec UC-XX`: write the spec from the SRS, then approve and commit it.
2. `/task UC-XX N`: plan, wait for approval, build one task, test it, tick it.
3. `/finish UC-XX`: tests, review, LEARNING, PROGRESS, API contract, PR text.
Build order: Build 1 → Build 2 → Build 3 (see `PROGRESS.md`). One use case per branch: `feat/UC-XX-name`.

## Rules that always apply
- Teach while building: follow `.claude/rules/mentorship.md`.
- One task at a time. Don't build beyond the current spec task.
- Create only the files the current task needs. No extra helper, config or wrapper files without asking.
- Ask before adding a package, changing the Prisma schema, or writing a migration.
- Never hide or swallow an error. Explain it and the fix.
- Secrets live only in `.env` files (never committed, never read). Use `.env.example` for names.
- Neon free tier: no keep-alive or `SELECT 1` pings, and no polling jobs that wake the database when idle.
- When a rule here proves wrong or a mistake repeats, propose a one-line update to this file.
