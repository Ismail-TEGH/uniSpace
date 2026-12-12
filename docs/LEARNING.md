# UniSpace learning log

One entry per finished use case, newest first, written so teammates who weren't there can learn from it. `/finish` adds the entry.

Entry format:

```
## UC-XX: <name> (YYYY-MM-DD) · PR #<n>
**What we built:** screens, endpoints, tables (3–5 lines)
**Frontend concepts:** concept: where it appears in our code
**Backend concepts:** concept: where it appears
**Cloud concepts:** concept: where it appears
**Rejected alternatives:** option: why we didn't use it
**Errors we hit:** error: cause: fix
**Study next:** 2 topics with one line each
**Viva question:** one question + short answer
```

---

## Task 0: Project setup (2026-12-11) · PR #—
**What we built:** `frontend/` (Next.js App Router, JavaScript, Tailwind v4 with the design tokens, Inter + Plus Jakarta Sans, `src/lib/api.js`, the `/api` rewrite, everything under `src/`) and `backend/` (ES modules, chai-backend layout: `index.js` starts the server, `app.js` builds it, `db/index.js` is the one Prisma client, `utils/ApiError.js` and `ApiResponse.js` give one response shape; `GET /api/healthcheck`; Prisma 7 wired to Neon with no models yet; Vitest + Supertest; Prettier). Two `.env.example` files.
**Frontend concepts:** same-origin proxy: `rewrites()` in `next.config.mjs` sends `/api/*` to Express, so the browser sees one origin and httpOnly cookies work without CORS. Design tokens: the `@theme` block in `src/app/globals.css` gives classes like `bg-navy`, so no raw hex in components. Single gateway: `src/lib/api.js` is the only place that calls the backend, and it unwraps `data` from the response envelope once so pages get the data directly.
**Backend concepts:** separation of concerns: `app.js` builds the app, `index.js` loads env and listens, so Supertest can import `app` without opening a port. Consistent response envelope: `ApiResponse` and the error middleware give every reply `{ statusCode, data, message, success }`, with a stable `error.code` that tests and the frontend check instead of message text. Thin controllers: they read `req`, call a service, send an `ApiResponse`. Singleton: `db/index.js` is the only Prisma client. Fail fast: `index.js` stops with a clear message if `DATABASE_URL` is missing. Express 5 forwards async errors by itself, so we need no `asyncHandler`.
**Cloud concepts:** connection pooling: the app uses Neon's pooled URL (`DATABASE_URL`), migrations use the direct URL (`DIRECT_URL`). Environment isolation: Neon `dev` and `test` branches, so tests never touch dev data. Scale-to-zero: `/api/healthcheck` does no database query, so Neon can sleep. Test setup: `tests/setup.js` loads `.env`, then `.env.test` with `override`, so tests hit the Neon test branch.
**Rejected alternatives:** Prisma 6: we would upgrade mid-project. `@prisma/adapter-neon`: built for serverless, our Render server is long-running. CommonJS and Jest: ES modules match the frontend and Vitest runs ESM natively. `asyncHandler`: not needed on Express 5. `nodemon`: `node --watch` is built in. `cors` package: not needed with the same-origin proxy. Next.js Cache Components: changes data fetching, the team should learn the plain App Router first.
**Errors we hit:** `npm install -D prisma` picked a release candidate `8.0.0-rc` while the client was `7.10.1`: the CLI and client must share a major version, so we pinned `prisma@7.10.1`. `prisma generate` failed without `DIRECT_URL` because `env()` throws on a missing variable: we read `process.env.DIRECT_URL` so a fresh clone or Render's `postinstall` can generate the client. `frontend/.gitignore` has `.env*`, which would hide `.env.example`: we added `!.env.example`. A first copy of the theme matched the word `@theme` in a comment, not the real block: always check the first lines of a generated file. Prisma 7's generated client is TypeScript (`client.ts`), so a CommonJS `require` of it can never work: with `"type": "module"` and `importFileExtension = "ts"`, Node 26 imports the `.ts` files directly (type stripping), with no build step. A PowerShell `Set-Content -Encoding utf8` added a byte-order mark to `schema.prisma` and Prisma refused to parse it: write files without a BOM.
**Study next:** Prisma driver adapters (why v7 needs one). How Next.js `rewrites()` differ from route handlers.
**Viva question:** Why do we need both a pooled and a direct database URL? The app opens many short connections, so it goes through Neon's pooler. Migrations need a session-level direct connection, which a pooler can break.
