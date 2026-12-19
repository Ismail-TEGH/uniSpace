// UC-01 task 2: the seed creates the starting data, is safe to run twice, and never undoes admin changes.
import bcrypt from 'bcryptjs';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { DEV_ADMIN, seed } from '../prisma/seed.js';

vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret-for-vitest');
vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret-for-vitest');

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

const counts = async () => ({
  universities: await prisma.university.count(),
  domains: await prisma.universityDomain.count(),
  settings: await prisma.setting.count(),
});

beforeEach(resetDb);

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('seed', () => {
  test('default seed creates University of Gujrat, uog.edu.pk and welcome_bonus = 2, and no test data', async () => {
    await seed(prisma);

    const uog = await prisma.university.findUnique({
      where: { name: 'University of Gujrat' },
      include: { domains: true },
    });
    expect(uog.isActive).toBe(true);
    expect(uog.domains.map((d) => d.domain)).toEqual(['uog.edu.pk']);
    expect(uog.domains[0].isActive).toBe(true);

    const bonus = await prisma.setting.findUnique({ where: { key: 'welcome_bonus' } });
    expect(bonus.value).toBe('2');

    expect(await prisma.university.findUnique({ where: { name: 'Test University' } })).toBeNull();
    expect(await counts()).toEqual({ universities: 1, domains: 1, settings: 1 });
  });

  test('with test data it also creates Test University and test.unispace.example', async () => {
    await seed(prisma, { withTestData: true });

    const test = await prisma.university.findUnique({
      where: { name: 'Test University' },
      include: { domains: true },
    });
    expect(test.domains.map((d) => d.domain)).toEqual(['test.unispace.example']);
    expect(await counts()).toEqual({ universities: 2, domains: 2, settings: 1 });
  });

  test('running it twice duplicates nothing', async () => {
    await seed(prisma, { withTestData: true });
    const first = await counts();
    await seed(prisma, { withTestData: true });
    expect(await counts()).toEqual(first);
  }, 30_000); // two seeds are about a dozen network round trips to Neon; the default 5 s is too tight

  test('a second run keeps what an admin changed (welcome_bonus and a deactivated university)', async () => {
    await seed(prisma);
    await prisma.setting.update({ where: { key: 'welcome_bonus' }, data: { value: '5' } });
    await prisma.university.update({
      where: { name: 'University of Gujrat' },
      data: { isActive: false },
    });
    await prisma.universityDomain.update({
      where: { domain: 'uog.edu.pk' },
      data: { isActive: false },
    });

    await seed(prisma);

    expect((await prisma.setting.findUnique({ where: { key: 'welcome_bonus' } })).value).toBe('5');
    expect(
      (await prisma.university.findUnique({ where: { name: 'University of Gujrat' } })).isActive,
    ).toBe(false);
    expect(
      (await prisma.universityDomain.findUnique({ where: { domain: 'uog.edu.pk' } })).isActive,
    ).toBe(false);
  });
});

// UC-02 task 5: the dev admin. Bcrypt cost 12 and Neon round trips are slow, so these get a long timeout.
describe('seed: dev admin', () => {
  const PASSWORD = 'Dev-Admin-Pass-123';
  const findAdmin = () => prisma.userAccount.findUnique({ where: { email: DEV_ADMIN.email } });

  test('seed:dev creates one verified, active admin without a university', async () => {
    await seed(prisma, { withTestData: true, adminPassword: PASSWORD });

    const admin = await findAdmin();
    expect(admin.role).toBe('ADMIN');
    expect(admin.universityId).toBeNull();
    expect(admin.isVerified).toBe(true);
    expect(admin.status).toBe('ACTIVE');
    expect(await prisma.userAccount.count()).toBe(1);
  }, 30_000);

  test('only the bcrypt hash is stored, never the plain password', async () => {
    await seed(prisma, { withTestData: true, adminPassword: PASSWORD });

    const admin = await findAdmin();
    expect(JSON.stringify(admin)).not.toContain(PASSWORD);
    expect(admin.passwordHash).toMatch(/^\$2[aby]\$12\$/); // cost 12
    expect(await bcrypt.compare(PASSWORD, admin.passwordHash)).toBe(true);
  }, 30_000);

  test('running it twice keeps one admin and keeps a changed password', async () => {
    await seed(prisma, { withTestData: true, adminPassword: PASSWORD });
    const changedHash = await bcrypt.hash('Changed-Later-456', 4);
    await prisma.userAccount.update({
      where: { email: DEV_ADMIN.email },
      data: { passwordHash: changedHash },
    });

    await seed(prisma, { withTestData: true, adminPassword: PASSWORD });

    expect(await prisma.userAccount.count()).toBe(1);
    expect((await findAdmin()).passwordHash).toBe(changedHash);
  }, 60_000);

  test('the default (production) seed creates no admin, even with a password', async () => {
    await seed(prisma, { adminPassword: PASSWORD });
    expect(await prisma.userAccount.count()).toBe(0);
  }, 30_000);

  test('seed:dev without a password creates no admin', async () => {
    await seed(prisma, { withTestData: true });
    expect(await prisma.userAccount.count()).toBe(0);
  }, 30_000);

  test('the seeded admin can sign in and gets a token with universityId null', async () => {
    await seed(prisma, { withTestData: true, adminPassword: PASSWORD });

    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.50')
      .send({ email: DEV_ADMIN.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('ADMIN');
    const line = res.headers['set-cookie'].find((c) => c.startsWith('access='));
    const token = decodeURIComponent(line.split(';')[0].slice('access='.length));
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    expect(payload.role).toBe('ADMIN');
    expect(payload.universityId).toBeNull();
  }, 30_000);
});
