// UC-02 task 1: user_account.token_version, the number that lets logout, suspension and a password change
// end every refresh token of one user at once. These tests talk to the Neon test branch directly.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import prisma from '../src/db/index.js';

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

let user;

beforeEach(async () => {
  await resetDb();
  const uni = await prisma.university.create({
    data: { name: 'University of Gujrat', domains: { create: { domain: 'uog.edu.pk' } } },
  });
  user = await prisma.userAccount.create({
    data: { universityId: uni.id, fullName: 'Ali', email: 'ali@uog.edu.pk', passwordHash: 'x' },
  });
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

const currentVersion = async () =>
  (await prisma.userAccount.findUnique({ where: { id: user.id } })).tokenVersion;

describe('user_account.token_version', () => {
  test('a new account starts at 0', async () => {
    expect(user.tokenVersion).toBe(0);
  });

  test('the column cannot be NULL', async () => {
    await expect(
      prisma.$executeRaw`UPDATE "user_account" SET "token_version" = NULL WHERE "id" = ${user.id}::uuid`,
    ).rejects.toThrow(/null value|not-null|23502/i);
  });

  test('two concurrent increments end at exactly +2 (atomic, no lost update)', async () => {
    const bump = () =>
      prisma.userAccount.update({
        where: { id: user.id },
        data: { tokenVersion: { increment: 1 } },
      });
    await Promise.all([bump(), bump()]);
    expect(await currentVersion()).toBe(2);
  });
});
