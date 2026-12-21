# Reading plan

Every file we wrote, in the order to read it. Skipped on purpose: `node_modules`, `.next`, `package-lock.json`, `prisma/migrations/`, generated Prisma client, `docs/original/`, and the design screens in `docs/design/` (open one only when you work on that screen).

- **MUST-READ**: the project does not make sense without it.
- **SKIM**: read the top comment and the shape, not every line.
- **SKIP**: only open it when you work on it.

Reading time if you do only the MUST-READ files: about 2 hours. Read in this order; each step uses ideas from the one before.

Status today (UC-03 task 2 is in progress): the profile has tables, a seed and constants, but **no profile routes or pages yet**, so the "Profile" layer below is short.

---

## 0. Orientation (read first, 20 minutes)

| File | What it does | Mark |
| --- | --- | --- |
| `CLAUDE.md` | Stack, commands, workflow and the rules that always apply. | MUST-READ |
| `PROGRESS.md` | What is done, the current task, what is next, and open follow-ups. | MUST-READ |
| `api-contract.md` | Every endpoint: request, response, error codes. The map between frontend and backend. | MUST-READ |
| `backend/CLAUDE.md` | Backend rules: layers, tests, error shape. | MUST-READ |
| `frontend/CLAUDE.md` | Frontend rules: pages only compose, one API file, pessimistic buttons. | MUST-READ |
| `.claude/rules/mentorship.md` | How Claude teaches while building. | SKIM |
| `docs/LEARNING.md` | Team journal: what each use case taught us. | SKIM |
| `docs/srs/README.md` | Index of the FYP document split into files. | SKIM |
| `docs/srs/00-overview.md` … `08-sequence-diagrams.md` | The SRS chapters (requirements, data model, state machines, decisions, stack). Look things up when a spec points here. | SKIP |
| `docs/srs/use-cases/UC-*.md` | One SRS file per use case. Read only the use case you build. | SKIP |
| `README.md`, `frontend/README.md` | Short project and Next.js notes. | SKIP |

## 1. Backend core (the skeleton every request passes through)

| File | What it does | Mark |
| --- | --- | --- |
| `backend/package.json` | Scripts (`dev`, `test`, `migrate:test`, `seed`, `smtp:test`) and the dependency list. | SKIM |
| `backend/.env.example` | Names of every environment variable (no values). | MUST-READ |
| `backend/src/index.js` | Entry point: loads `.env`, refuses to start without critical variables, starts the server. | MUST-READ |
| `backend/src/app.js` | Builds the Express app (cors, cookies, routes, error handlers) without listening, so tests can import it. | MUST-READ |
| `backend/src/db/index.js` | The one Prisma client, using the pooled Neon URL. | MUST-READ |
| `backend/prisma/schema.prisma` | Every table, column and relation. The source of truth for the database. | MUST-READ |
| `backend/prisma.config.js` | Tells Prisma where the schema, migrations and seed are. | SKIP |
| `backend/src/constants.js` | Fixed numbers and lists (OTP expiry, bcrypt cost, rate limits, catalogue limits). | MUST-READ |
| `backend/src/utils/ApiError.js` | The one error type for expected failures (status, code, message). | MUST-READ |
| `backend/src/utils/ApiResponse.js` | The one success shape `{ statusCode, data, message, success }`. | MUST-READ |
| `backend/src/middlewares/error.middleware.js` | Turns every thrown error and every unknown route into the standard error response. | MUST-READ |
| `backend/src/middlewares/validate.middleware.js` | `validate(schema)`: checks `req.body` and replaces it with the cleaned values. | MUST-READ |
| `backend/src/routes/healthcheck.routes.js` | One route: `GET /api/healthcheck`. | SKIP |
| `backend/src/controllers/healthcheck.controller.js` | Answers "ok" without touching the database (so Neon can sleep). | SKIP |

## 2. Backend auth (UC-01 register/verify, UC-02 login/session, UC-24 passwords)

Read top to bottom: the request meets the route first and the service last.

| File | What it does | Mark |
| --- | --- | --- |
| `backend/src/routes/auth.routes.js` | Wires each auth URL to its limiters, validator, auth check and controller. Order of middleware matters. | MUST-READ |
| `backend/src/validators/auth.validator.js` | Zod schemas: trim, lower-case and check input at the boundary. | MUST-READ |
| `backend/src/controllers/auth.controller.js` | Thin: calls the service, sets cookies, sends the `ApiResponse`. | MUST-READ |
| `backend/src/services/auth.service.js` | **The core file.** All rules: register, OTP hash and verify, login, refresh, logout, forgot/reset/change password, transactions and row locks. | MUST-READ |
| `backend/src/utils/session.js` | Signs the access and refresh JWTs and sets or clears the two cookies. | MUST-READ |
| `backend/src/middlewares/auth.middleware.js` | `requireAuth`: checks the access cookie, no database read. | MUST-READ |
| `backend/src/middlewares/rateLimit.middleware.js` | The limiters (per IP, per email, cooldown, hourly), in memory. | SKIM |
| `backend/src/services/mail.service.js` | The only file that knows about SMTP (Brevo): sends the OTP, reset and "password changed" emails. | SKIM |
| `backend/scripts/smtp-test.js` | Manual script: tries the SMTP login and sends one test email. | SKIP |

## 3. Profile (UC-03, in progress)

| File | What it does | Mark |
| --- | --- | --- |
| `specs/UC-03-profile-management.md` | The spec: rules, tasks and decisions for the profile. | MUST-READ |
| `backend/prisma/schema.prisma` (profile, skill, course, availability tables) | The UC-03 tables; their constraints live in the migrations. | MUST-READ |
| `backend/src/utils/normalize.js` | One rule for matching names and course codes (`CS-301` = `cs301`). *Uncommitted.* | MUST-READ |
| `backend/prisma/seed.js` | Starting data: settings, universities, global skills, dev courses, dev admin. Safe to run twice. | SKIM |
| `backend/src/constants.js` (UC-03 block) | Profile limits and catalogue lists. *Uncommitted changes.* | SKIM |

Still to come in UC-03: profile routes, validator, service, controller, and the frontend profile and settings pages.

## 4. Frontend shared (used by every page)

| File | What it does | Mark |
| --- | --- | --- |
| `frontend/next.config.mjs` | The `/api` rewrite to the backend (same-origin proxy, so cookies work). | MUST-READ |
| `frontend/src/lib/api.js` | `apiFetch`: the only place that calls the backend; on a 401 it refreshes once and retries. | MUST-READ |
| `frontend/.env.example` | Names of the frontend variables. | SKIM |
| `frontend/src/app/layout.js` | Root layout: fonts and the page wrapper. | SKIM |
| `frontend/src/app/globals.css` | Tailwind v4 and the design tokens (`@theme`). | SKIM |
| `frontend/src/components/ui/Button.js` | Primary button; `loading` blocks double clicks. | SKIM |
| `frontend/src/components/ui/Input.js` | Labelled field with icon, password eye, hint and error line. | SKIM |
| `frontend/src/components/ui/Card.js` | White panel in three widths. | SKIP |
| `frontend/src/components/ui/Notice.js` | Alert box: error, warning, info, success. | SKIP |
| `frontend/src/components/auth/AuthShell.js` | Header and footer shared by the auth screens. | SKIM |
| `frontend/src/components/auth/OtpInput.js` | Six boxes that act as one code field (controlled component). | SKIM |
| `frontend/eslint.config.mjs`, `jsconfig.json`, `package.json`, `.gitignore` | Lint rules, the `@/` import alias, scripts and dependencies. | SKIP |

## 5. Frontend pages and their components

A page only composes; the logic is in the form component next to it. Read the forms in the order a student meets them.

| File | What it does | Mark |
| --- | --- | --- |
| `frontend/src/components/auth/RegisterForm.js` | Register form; client checks copy the backend validator. | MUST-READ |
| `frontend/src/components/auth/VerifyForm.js` | Enter the emailed code; timer, resend cooldown, error codes. | MUST-READ |
| `frontend/src/components/auth/LoginForm.js` | Login and its states (unverified, wrong password, suspended). | MUST-READ |
| `frontend/src/components/auth/ForgotForm.js` | Owns the 4-step forgot-password state. | SKIM |
| `frontend/src/components/auth/forgot/EmailStep.js` | Step 1: ask for the email. | SKIP |
| `frontend/src/components/auth/forgot/CodeStep.js` | Step 2: the six-digit code (no server call). | SKIP |
| `frontend/src/components/auth/forgot/NewPasswordStep.js` | Step 3: new password with a strength meter. | SKIP |
| `frontend/src/components/auth/forgot/SuccessStep.js` | Step 4: success message. | SKIP |
| `frontend/src/components/settings/ChangePasswordForm.js` | Change-password card (UC-03 will reuse it in Settings). | SKIM |
| `frontend/src/components/auth/RegisterHero.js` | Left column of register: headline and selling points. | SKIP |
| `frontend/src/components/auth/LoginHero.js` | Left column of login. | SKIP |
| `frontend/src/app/(auth)/register/page.js` | Register page: composes shell, hero, form. | SKIP |
| `frontend/src/app/(auth)/verify-email/page.js` | Verify page; wraps the form in `<Suspense>` because it reads the URL query. | SKIM |
| `frontend/src/app/(auth)/login/page.js` | Login page. | SKIP |
| `frontend/src/app/(auth)/forgot-password/page.js` | Forgot-password page. | SKIP |
| `frontend/src/app/(app)/dashboard/page.js` | TEMPORARY page to try login, refresh and logout end to end. | SKIM |
| `frontend/src/app/(app)/settings/page.js` | TEMPORARY-shell Settings page: account card, change-password form, log out. | SKIP |
| `frontend/src/app/page.js` | Placeholder home page. | SKIP |

## 6. Tests (read after the code they test; SKIM unless noted)

Every test file starts with a comment saying which task and endpoint it covers. Tests run against the Neon test branch and mock the mail service.

| File | What it does | Mark |
| --- | --- | --- |
| `backend/vitest.config.js` | Test runner settings. | SKIP |
| `backend/tests/setup.js` | Runs before every test file: loads env and sets safe defaults. | SKIM |
| `backend/tests/register.test.js` | Register rules: email domain, duplicates, rate limit. | SKIM |
| `backend/tests/verify-otp.test.js` | OTP verify: expiry, 5-attempt lock, hashing. | MUST-READ (best example of testing a business rule) |
| `backend/tests/resend-otp.test.js` | Resend cooldown and hourly limit. | SKIM |
| `backend/tests/login.test.js` | Login states and the same-answer rules. | SKIM |
| `backend/tests/session.test.js` | `requireAuth`, refresh, logout, `/me`, with faked time. | SKIM |
| `backend/tests/token-version.test.js` | `token_version` column. | SKIP |
| `backend/tests/forgot-password.test.js` | Forgot-password: same answer for known and unknown email. | SKIM |
| `backend/tests/reset-password.test.js` | Reset in one call, code and password checked together. | SKIM |
| `backend/tests/change-password.test.js` | Change password and ending other sessions. | SKIM |
| `backend/tests/mail.test.js` | Mail service with nodemailer mocked. | SKIP |
| `backend/tests/schema.test.js` | The database refuses data that breaks UC-01 rules. | SKIM |
| `backend/tests/profile-schema.test.js` | The database refuses data that breaks UC-03 rules. | SKIM |
| `backend/tests/seed.test.js` | Seed creates data, is safe to run twice. | SKIP |
| `backend/tests/seed-catalogue.test.js` | Seed catalogue matches the normalize rule. *Uncommitted.* | SKIP |
| `backend/tests/healthcheck.test.js` | Healthcheck answers and makes no database query. | SKIP |

## 7. Workflow tooling (how Claude Code works in this repo)

| File | What it does | Mark |
| --- | --- | --- |
| `.claude/skills/spec/SKILL.md` | `/spec UC-XX`: write the spec from the SRS. | SKIM |
| `.claude/skills/task/SKILL.md` | `/task UC-XX N`: plan, wait, build, test, tick. | SKIM |
| `.claude/skills/finish/SKILL.md` | `/finish UC-XX`: tests, review, docs, PR text. | SKIM |
| `.claude/skills/quiz/SKILL.md` | `/quiz`: questions to check what you learned. | SKIP |
| `.claude/agents/reviewer.md`, `test-writer.md` | Read-only reviewer and test-writer helpers. | SKIP |
| `.claude/hooks/protect-files.js` | Blocks edits to secrets, `docs/original/` and committed migrations. | SKIM |
| `.claude/hooks/format.js` | Runs Prettier after each edit. | SKIP |
| `.claude/hooks/session-start.js` | Prints `PROGRESS.md` "Current" at the start of a session. | SKIP |
| `.claude/settings.json` | Hook and permission settings. | SKIP |
| `backend/.prettierrc`, `.prettierignore` | Formatting rules. | SKIP |
| `docs/decisions/0001` … `0005`, `_template.md` | Why big choices were made (workflow, settings seed, Brevo, JWT + `token_version`, one-call reset). | SKIM (read 0004 if you touch sessions) |
| `specs/UC-01` … `UC-24`, `_template.md` | One spec per use case; the source of truth for a task. Read the one you are working on. | SKIM |

---

## Suggested route for a first pass

1. Section 0, in full.
2. `index.js` → `app.js` → `db/index.js` → `schema.prisma` → the two `utils` → the two middlewares.
3. Follow one request end to end: `auth.routes.js` → `auth.validator.js` → `auth.controller.js` → `auth.service.js` (register, then login), with `session.js`.
4. `next.config.mjs` → `api.js` → `RegisterForm.js` → `VerifyForm.js` → `LoginForm.js`.
5. `verify-otp.test.js`, to see how a business rule is tested.
6. Then UC-03: the spec, the profile tables, `normalize.js`.
