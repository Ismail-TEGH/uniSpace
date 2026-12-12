// Prisma 7 CLI config. Migrations use the DIRECT (non-pooled) Neon URL.
// dotenv never overwrites a variable that is already set, so `npm run migrate:test`
// (which loads .env.test first) points Prisma at the test branch.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Plain process.env (not env()) so `prisma generate` works without a database,
  // for example on a fresh clone or during `npm install` on Render.
  // `prisma migrate` still fails with a clear error if DIRECT_URL is missing.
  datasource: { url: process.env.DIRECT_URL },
});
