// Runs before every test file. Load order matters:
// 1. .env fills in everything (PORT, email and payment dummy values, ...).
// 2. .env.test then overrides DATABASE_URL and DIRECT_URL, so tests use the Neon test branch.
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import dotenv from 'dotenv';

const root = path.join(import.meta.dirname, '..');
const devFile = path.join(root, '.env');
const testFile = path.join(root, '.env.test');

const read = (file) => (fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {});
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace('-pooler', '');
  } catch {
    return null;
  }
};

// Guard: without it, a missing or empty .env.test would silently run tests on the dev database.
const test = read(testFile);
const missing = ['DATABASE_URL', 'DIRECT_URL'].filter((name) => !test[name]);
if (missing.length > 0) {
  throw new Error(
    `backend/.env.test must define ${missing.join(' and ')} (the Neon test branch). Tests stop here so they never touch the dev database.`,
  );
}
const dev = read(devFile);
if (dev.DIRECT_URL && hostOf(dev.DIRECT_URL) === hostOf(test.DIRECT_URL)) {
  throw new Error(
    'backend/.env.test points at the same database as backend/.env. Use the Neon test branch.',
  );
}

dotenv.config({ path: devFile, quiet: true });
dotenv.config({ path: testFile, override: true, quiet: true });
