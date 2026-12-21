// Starting data for an empty database (UC-01, decision 0002).
//   npm run seed      real data only: welcome_bonus, University of Gujrat and the global skills. Safe for production.
//   npm run seed:dev  the same plus the Test University, the dev admin and sample UoG courses (dev and test only, never production).
// Every row uses upsert with an empty update: a missing row is created, an existing row is left
// alone. So the script is safe to run twice, and it never undoes what an admin changed later
// (for example welcome_bonus or a deactivated university).
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { BCRYPT_COST } from '../src/constants.js';
import { normalizeCourseCode, normalizeName } from '../src/utils/normalize.js';

export const REAL_UNIVERSITIES = [{ name: 'University of Gujrat', domains: ['uog.edu.pk'] }];

// .example is a reserved name that can never be a real domain, so no real mailbox can be reached.
export const TEST_UNIVERSITIES = [{ name: 'Test University', domains: ['test.unispace.example'] }];

export const DEFAULT_SETTINGS = [{ key: 'welcome_bonus', value: '2' }];

// Dev admin (UC-02, Req 4). Only seed:dev creates it; the password comes from SEED_ADMIN_PASSWORD
// and only its bcrypt hash is stored. The production admin is made by a one-off script instead.
export const DEV_ADMIN = { email: 'admin@unispace.example', fullName: 'Dev Admin' };

// Global skills (UC-03): seeded in every environment. created_by_id stays null (= seeded).
export const SEED_SKILLS = [
  'JavaScript',
  'Python',
  'Java',
  'C++',
  'C#',
  'C Programming',
  'SQL',
  'HTML',
  'CSS',
  'React',
  'Node.js',
  'Next.js',
  'PHP',
  'Flutter',
  'Android Development',
  'Data Structures',
  'Algorithms',
  'Database Design',
  'Machine Learning',
  'Data Analysis',
  'Excel',
  'Web Development',
  'UI UX Design',
  'Graphic Design',
  'Video Editing',
  'Photography',
  'Content Writing',
  'Copywriting',
  'Translation',
  'Public Speaking',
  'Mathematics',
  'Calculus',
  'Linear Algebra',
  'Statistics',
  'Physics',
  'Accounting',
  'Digital Marketing',
  'Technical Writing',
  'Presentation Design',
  'Urdu Typing',
];

// UoG sample courses (UC-03): dev and test only, never production.
export const DEV_COURSES = [
  { code: 'CS-101', name: 'Programming Fundamentals' },
  { code: 'CS-201', name: 'Data Structures' },
  { code: 'CS-301', name: 'Database Systems' },
  { code: 'SE-305', name: 'Software Engineering' },
  { code: 'MT-101', name: 'Calculus' },
  { code: 'EN-101', name: 'English Composition' },
];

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

  // Global skills, every environment. Unique on normalized_name, so a re-run adds nothing.
  // One createMany with skipDuplicates = "create if missing, leave existing rows alone" in a single
  // query (40 separate upserts were too slow on Neon).
  await prisma.skill.createMany({
    data: SEED_SKILLS.map((name) => ({ name, normalizedName: normalizeName(name) })),
    skipDuplicates: true,
  });

  // Sample courses of University of Gujrat, dev and test only.
  if (withTestData) {
    const uog = await prisma.university.findUnique({ where: { name: REAL_UNIVERSITIES[0].name } });
    await prisma.course.createMany({
      data: DEV_COURSES.map(({ code, name }) => ({
        universityId: uog.id,
        code,
        name,
        normalizedCode: normalizeCourseCode(code),
      })),
      skipDuplicates: true,
    });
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
