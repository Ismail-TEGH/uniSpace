// UC-01 task 1: the database itself refuses data that breaks the rules (docs/srs/04-data-model.md, Table 3.24).
// These tests talk to the Neon test branch directly; no API is involved.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import prisma from '../src/db/index.js';

// TRUNCATE is used for cleanup because the append-only ledger cannot be emptied with DELETE.
const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

const makeUniversity = (name, domain) =>
  prisma.university.create({
    data: { name, domains: { create: { domain } } },
  });

const makeStudent = (universityId, email = 'ali@uog.edu.pk') =>
  prisma.userAccount.create({
    data: { universityId, fullName: 'Ali', email, passwordHash: 'x' },
  });

let uog;
let other;

beforeEach(async () => {
  await resetDb();
  uog = await makeUniversity('University of Gujrat', 'uog.edu.pk');
  other = await makeUniversity('Other University', 'other.example');
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('uniqueness', () => {
  test('two accounts cannot share an email (uq_user_email)', async () => {
    await makeStudent(uog.id, 'ali@uog.edu.pk');
    await expect(makeStudent(uog.id, 'ali@uog.edu.pk')).rejects.toThrow(/uq_user_email|unique/i);
  });

  test('one domain belongs to one university (uq_domain)', async () => {
    await expect(
      prisma.universityDomain.create({ data: { universityId: other.id, domain: 'uog.edu.pk' } }),
    ).rejects.toThrow(/uq_domain|unique/i);
  });

  test('email and domain must be stored trimmed and lower-case', async () => {
    await expect(makeStudent(uog.id, 'Ali@UOG.edu.pk')).rejects.toThrow(
      /chk_email_normalized|check/i,
    );
    await expect(
      prisma.universityDomain.create({ data: { universityId: uog.id, domain: 'UOG2.edu.pk' } }),
    ).rejects.toThrow(/chk_domain_normalized|check/i);
  });
});

describe('chk_user_scope', () => {
  test('a student without a university is refused', async () => {
    await expect(
      prisma.userAccount.create({
        data: { fullName: 'No Uni', email: 'a@x.example', passwordHash: 'x', role: 'STUDENT' },
      }),
    ).rejects.toThrow(/chk_user_scope|check/i);
  });

  test('an admin with a university is refused, an admin without one is allowed', async () => {
    await expect(
      prisma.userAccount.create({
        data: {
          universityId: uog.id,
          fullName: 'Admin',
          email: 'admin1@x.example',
          passwordHash: 'x',
          role: 'ADMIN',
        },
      }),
    ).rejects.toThrow(/chk_user_scope|check/i);

    const admin = await prisma.userAccount.create({
      data: { fullName: 'Admin', email: 'admin2@x.example', passwordHash: 'x', role: 'ADMIN' },
    });
    expect(admin.universityId).toBeNull();
  });

  test('a university that has students cannot be deleted', async () => {
    await makeStudent(uog.id);
    await expect(prisma.university.delete({ where: { id: uog.id } })).rejects.toThrow();
  });
});

describe('otp_code', () => {
  const makeOtp = (user, attempts) =>
    prisma.otpCode.create({
      data: {
        universityId: user.universityId,
        userId: user.id,
        purpose: 'VERIFY_EMAIL',
        codeHash: 'hash',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts,
      },
    });

  test('attempts from 0 to 5 are allowed, 6 and -1 are refused (chk_otp_attempts)', async () => {
    const user = await makeStudent(uog.id);
    await expect(makeOtp(user, 0)).resolves.toBeTruthy();
    await expect(makeOtp(user, 5)).resolves.toBeTruthy();
    await expect(makeOtp(user, 6)).rejects.toThrow(/chk_otp_attempts|check/i);
    await expect(makeOtp(user, -1)).rejects.toThrow(/chk_otp_attempts|check/i);
  });

  test('an unknown purpose is refused (enum)', async () => {
    const user = await makeStudent(uog.id);
    await expect(
      prisma.$executeRaw`INSERT INTO "otp_code" ("id","university_id","user_id","purpose","code_hash","expires_at")
        VALUES (gen_random_uuid(), ${user.universityId}::uuid, ${user.id}::uuid, 'SOMETHING_ELSE', 'h', now())`,
    ).rejects.toThrow(/purpose|enum|invalid input/i);
  });

  test('an OTP cannot point at a user of another university (composite foreign key)', async () => {
    const user = await makeStudent(uog.id);
    await expect(
      prisma.otpCode.create({
        data: {
          universityId: other.id, // wrong university for this user
          userId: user.id,
          purpose: 'VERIFY_EMAIL',
          codeHash: 'hash',
          expiresAt: new Date(),
        },
      }),
    ).rejects.toThrow(/foreign key/i);
  });
});

describe('wallet and ledger', () => {
  const makeWallet = (user) =>
    prisma.wallet.create({ data: { universityId: user.universityId, userId: user.id } });

  const credit = (wallet, overrides = {}) =>
    prisma.walletTransaction.create({
      data: {
        universityId: wallet.universityId,
        walletId: wallet.id,
        currency: 'CC',
        amount: 2,
        direction: 'CREDIT',
        reason: 'WELCOME_BONUS',
        idempotencyKey: 'welcome:1',
        ...overrides,
      },
    });

  test('one wallet per user (uq_wallet_user)', async () => {
    const user = await makeStudent(uog.id);
    await makeWallet(user);
    await expect(makeWallet(user)).rejects.toThrow(/uq_wallet_user|unique/i);
  });

  test('a wallet cannot point at a user of another university (composite foreign key)', async () => {
    const user = await makeStudent(uog.id);
    await expect(
      prisma.wallet.create({ data: { universityId: other.id, userId: user.id } }),
    ).rejects.toThrow(/foreign key/i);
  });

  test('a negative balance is refused (chk_balance)', async () => {
    const user = await makeStudent(uog.id);
    const wallet = await makeWallet(user);
    expect(wallet.campusCredits).toBe(0);
    await expect(
      prisma.wallet.update({ where: { id: wallet.id }, data: { campusCredits: -1 } }),
    ).rejects.toThrow(/chk_balance|check/i);
    await expect(
      prisma.wallet.update({ where: { id: wallet.id }, data: { realCoin: -1 } }),
    ).rejects.toThrow(/chk_balance|check/i);
  });

  test('a ledger amount of 0 or less is refused', async () => {
    const wallet = await makeWallet(await makeStudent(uog.id));
    await expect(credit(wallet, { amount: 0 })).rejects.toThrow(/chk_ledger_amount|check/i);
    await expect(credit(wallet, { amount: -5 })).rejects.toThrow(/chk_ledger_amount|check/i);
  });

  test('the same idempotency key cannot be booked twice (uq_ledger_key)', async () => {
    const wallet = await makeWallet(await makeStudent(uog.id));
    await credit(wallet);
    await expect(credit(wallet)).rejects.toThrow(/uq_ledger_key|unique/i);
    expect(await prisma.walletTransaction.count()).toBe(1);
  });

  test('a ledger entry cannot point at a wallet of another university (composite foreign key)', async () => {
    const wallet = await makeWallet(await makeStudent(uog.id));
    await expect(credit(wallet, { universityId: other.id })).rejects.toThrow(/foreign key/i);
  });

  test('the ledger is append-only: UPDATE and DELETE are blocked', async () => {
    const wallet = await makeWallet(await makeStudent(uog.id));
    const entry = await credit(wallet);

    await expect(
      prisma.walletTransaction.update({ where: { id: entry.id }, data: { amount: 99 } }),
    ).rejects.toThrow(/append-only/i);
    await expect(prisma.walletTransaction.delete({ where: { id: entry.id } })).rejects.toThrow(
      /append-only/i,
    );

    const still = await prisma.walletTransaction.findUnique({ where: { id: entry.id } });
    expect(still.amount).toBe(2);
  });
});

describe('setting', () => {
  test('a setting is stored by key', async () => {
    await prisma.setting.create({ data: { key: 'welcome_bonus', value: '2' } });
    const row = await prisma.setting.findUnique({ where: { key: 'welcome_bonus' } });
    expect(row.value).toBe('2');
  });
});
