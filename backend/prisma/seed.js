// Starting data for an empty database (UC-01, decision 0002).
//   npm run seed      real data only: welcome_bonus and University of Gujrat. Safe for production.
//   npm run seed:dev  the same plus the Test University (dev and test only, never production).
// Every row uses upsert with an empty update: a missing row is created, an existing row is left
// alone. So the script is safe to run twice, and it never undoes what an admin changed later
// (for example welcome_bonus or a deactivated university).
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { BCRYPT_COST } from '../src/constants.js';

export const REAL_UNIVERSITIES = [{ name: 'University of Gujrat', domains: ['uog.edu.pk'] }];

// .example is a reserved name that can never be a real domain, so no real mailbox can be reached.
export const TEST_UNIVERSITIES = [{ name: 'Test University', domains: ['test.unispace.example'] }];

export const DEFAULT_SETTINGS = [{ key: 'welcome_bonus', value: '2' }];

// Dev admin (UC-02, Req 4). Only seed:dev creates it; the password comes from SEED_ADMIN_PASSWORD
// and only its bcrypt hash is stored. The production admin is made by a one-off script instead.
export const DEV_ADMIN = { email: 'admin@unispace.example', fullName: 'Dev Admin' };

export async function seed(prisma, { withTestData = false, adminPassword } = {}) {
  for (const { key, value } of DEFAULT_SETTINGS) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  const universities = withTestData
    ? [...REAL_UNIVERSITIES, ...TEST_UNIVERSITIES]
    : REAL_UNIVERSITIES;

  for (const { name, domains } of universities) {
    const university = await prisma.university.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    for (const domain of domains) {
      await prisma.universityDomain.upsert({
        where: { domain },
        update: {},
        create: { domain, universityId: university.id },
      });
    }
  }

  // Never in production mode, even if a password is passed. Empty update: a re-run keeps a changed password.
  if (withTestData && adminPassword) {
    const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_COST);
    await prisma.userAccount.upsert({
      where: { email: DEV_ADMIN.email },
      update: {},
      create: {
        ...DEV_ADMIN,
        passwordHash,
        role: 'ADMIN',
        isVerified: true,
        status: 'ACTIVE',
      },
    });
  }
}

// Run only when started directly (npm run seed), not when a test imports this file.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: prisma } = await import('../src/db/index.js');
  const withTestData = process.argv.includes('--with-test-data');
  try {
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;
    if (withTestData && !adminPassword) {
      throw new Error(
        'SEED_ADMIN_PASSWORD is not set. Add it to backend/.env to create the dev admin.',
      );
    }
    const host = new URL(process.env.DATABASE_URL).hostname;
    console.log(`Seeding ${host}${withTestData ? ' (with test data)' : ''} ...`);
    await seed(prisma, { withTestData, adminPassword });
    console.log('Seed done.');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
