// UC-01 task 2: the seed creates the starting data, is safe to run twice, and never undoes admin changes.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import prisma from '../src/db/index.js';
import { seed } from '../prisma/seed.js';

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
