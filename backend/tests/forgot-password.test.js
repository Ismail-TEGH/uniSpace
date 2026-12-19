// UC-24 task 1: POST /api/auth/forgot-password. The mail service is mocked; the code is read from the mock call.
// The limiters count in memory, so "60 seconds later" is simulated with resetKey (no real waiting).
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { hashOtp } from '../src/services/auth.service.js';
import {
  forgotCooldownLimiter,
  forgotHourlyLimiter,
  forgotIpLimiter,
  registerLimiter,
} from '../src/middlewares/rateLimit.middleware.js';
import { sendOtpEmail, sendResetCodeEmail } from '../src/services/mail.service.js';

vi.mock('../src/services/mail.service.js', () => ({
  sendOtpEmail: vi.fn(),
  sendResetCodeEmail: vi.fn(),
}));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');

const IP = '10.0.0.5';
const EMAIL = 'ali@uog.edu.pk';
const post = (path, body, ip = IP) =>
  request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', ip).send(body);
const forgot = (email = EMAIL, ip = IP) => post('forgot-password', { email }, ip);
const lastCode = () => sendResetCodeEmail.mock.calls.at(-1)[1];
const userRow = (email = EMAIL) => prisma.userAccount.findUnique({ where: { email } });
const resetCodes = (userId, where = {}) =>
  prisma.otpCode.findMany({ where: { userId, purpose: 'RESET_PASSWORD', ...where } });

// Stands in for "60 seconds passed".
const skipCooldown = (email = EMAIL) => forgotCooldownLimiter.resetKey(email);

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

// Registers (unverified account, one VERIFY_EMAIL code). Pass verify=true to mark it verified directly.
async function makeAccount(email = EMAIL, { verified = false, status } = {}) {
  const res = await post('register', { fullName: 'Ali Khan', email, password: 'secret123' });
  expect(res.status).toBe(201);
  if (verified || status) {
    await prisma.userAccount.update({
      where: { email },
      data: { ...(verified && { isVerified: true, status: 'ACTIVE' }), ...(status && { status }) },
    });
  }
}

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendOtpEmail.mockResolvedValue(undefined);
  sendResetCodeEmail.mockResolvedValue(undefined);
  for (const limiter of [registerLimiter, forgotIpLimiter]) {
    limiter.resetKey(ipKeyGenerator(IP));
  }
  for (const email of [EMAIL, 'sara@uog.edu.pk', 'nobody@uog.edu.pk', 'admin@unispace.example']) {
    forgotCooldownLimiter.resetKey(email);
    forgotHourlyLimiter.resetKey(email);
  }
  await prisma.setting.create({ data: { key: 'welcome_bonus', value: '2' } });
  await prisma.university.create({
    data: { name: 'University of Gujrat', domains: { create: { domain: 'uog.edu.pk' } } },
  });
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('forgot-password: the code', () => {
  test('a verified account gets one live reset code, stored as a hash only, valid 10 minutes', async () => {
    await makeAccount(EMAIL, { verified: true });
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-20T10:00:00Z'));
      const res = await forgot();
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeNull();

      const user = await userRow();
      const codes = await resetCodes(user.id, { usedAt: null });
      expect(codes).toHaveLength(1);
      expect(codes[0].attempts).toBe(0);
      expect(codes[0].expiresAt.toISOString()).toBe('2026-12-20T10:10:00.000Z');
      expect(codes[0].universityId).toBe(user.universityId);

      const code = lastCode();
      expect(code).toMatch(/^\d{6}$/);
      expect(codes[0].codeHash).toBe(hashOtp(code)); // the stored value is the HMAC of the code
      expect(codes[0].codeHash).not.toBe(code); // never the code itself
      expect(JSON.stringify(res.body)).not.toContain(code); // never in the response
      expect(sendResetCodeEmail).toHaveBeenCalledWith(EMAIL, code);
    } finally {
      vi.useRealTimers();
    }
  });

  test('a second request retires the older code, so only one is live', async () => {
    await makeAccount(EMAIL, { verified: true });
    await forgot();
    skipCooldown();
    await forgot();

    const user = await userRow();
    expect(await resetCodes(user.id)).toHaveLength(2);
    const live = await resetCodes(user.id, { usedAt: null });
    expect(live).toHaveLength(1);
    expect(live[0].codeHash).toBe(hashOtp(lastCode()));
  });

  test('the verify-email code is not touched (purposes stay separate)', async () => {
    await makeAccount(); // unverified: has one live VERIFY_EMAIL code
    await forgot();
    const user = await userRow();
    const verifyCodes = await prisma.otpCode.findMany({
      where: { userId: user.id, purpose: 'VERIFY_EMAIL', usedAt: null },
    });
    expect(verifyCodes).toHaveLength(1);
    expect(await resetCodes(user.id, { usedAt: null })).toHaveLength(1);
  });

  test('unverified and suspended accounts also get a code', async () => {
    await makeAccount(EMAIL); // unverified
    await makeAccount('sara@uog.edu.pk', { verified: true, status: 'SUSPENDED' });

    expect((await forgot()).status).toBe(200);
    expect((await forgot('sara@uog.edu.pk')).status).toBe(200);
    expect(sendResetCodeEmail).toHaveBeenCalledTimes(2);
    expect(sendResetCodeEmail.mock.calls.map((c) => c[0]).sort()).toEqual([
      EMAIL,
      'sara@uog.edu.pk',
    ]);
  });

  test('the email is trimmed and lower-cased like everywhere else', async () => {
    await makeAccount(EMAIL, { verified: true });
    const res = await post('forgot-password', { email: '  Ali@UOG.edu.pk ' });
    expect(res.status).toBe(200);
    expect(sendResetCodeEmail).toHaveBeenCalledWith(EMAIL, expect.stringMatching(/^\d{6}$/));
  });
});

describe('forgot-password: no leak', () => {
  test('known, unverified, unknown and admin emails get the identical answer; unknown and admin store and send nothing', async () => {
    await makeAccount(EMAIL, { verified: true });
    await makeAccount('sara@uog.edu.pk'); // unverified
    await prisma.userAccount.create({
      data: {
        email: 'admin@unispace.example',
        fullName: 'Admin',
        passwordHash: 'x',
        role: 'ADMIN',
        isVerified: true,
        status: 'ACTIVE',
      },
    });

    const known = await forgot();
    const unverified = await forgot('sara@uog.edu.pk');
    sendResetCodeEmail.mockClear();
    const unknown = await forgot('nobody@uog.edu.pk');
    const admin = await forgot('admin@unispace.example');

    for (const res of [unverified, unknown, admin]) {
      expect(res.status).toBe(known.status);
      expect(res.body).toEqual(known.body);
    }
    expect(sendResetCodeEmail).not.toHaveBeenCalled();
    expect(
      await prisma.userAccount.findUnique({ where: { email: 'nobody@uog.edu.pk' } }),
    ).toBeNull();
    const adminRow = await userRow('admin@unispace.example');
    expect(await prisma.otpCode.count({ where: { userId: adminRow.id } })).toBe(0);
  });
});

describe('forgot-password: limits', () => {
  test('a second request inside 60 seconds gives 429 RATE_LIMITED and sends nothing', async () => {
    await makeAccount(EMAIL, { verified: true });
    expect((await forgot()).status).toBe(200);
    sendResetCodeEmail.mockClear();

    const res = await forgot();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(sendResetCodeEmail).not.toHaveBeenCalled();

    skipCooldown();
    expect((await forgot()).status).toBe(200);
  });

  test('the 6th request in an hour gives 429 even when the cooldown is respected', async () => {
    await makeAccount(EMAIL, { verified: true });
    for (let i = 0; i < 5; i++) {
      skipCooldown();
      expect((await forgot()).status).toBe(200);
    }
    skipCooldown();
    const res = await forgot();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  test('unknown emails are counted too, so the limit reveals nothing', async () => {
    expect((await forgot('nobody@uog.edu.pk')).status).toBe(200);
    expect((await forgot('nobody@uog.edu.pk')).status).toBe(429);
  });

  test('one IP is limited to 10 requests in 15 minutes, even across different emails', async () => {
    for (let i = 1; i <= 10; i++) {
      expect((await forgot(`student${i}@uog.edu.pk`)).status).toBe(200);
    }
    const res = await forgot('student11@uog.edu.pk');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');

    // A different IP is not affected.
    expect((await forgot('student11@uog.edu.pk', '10.0.0.98')).status).toBe(200);
    for (let i = 1; i <= 11; i++) {
      forgotCooldownLimiter.resetKey(`student${i}@uog.edu.pk`);
      forgotHourlyLimiter.resetKey(`student${i}@uog.edu.pk`);
    }
    forgotIpLimiter.resetKey(ipKeyGenerator('10.0.0.98'));
  });
});

describe('forgot-password: validation and email failure', () => {
  test('a bad email gives 400 VALIDATION_ERROR with fields.email', async () => {
    const res = await post('forgot-password', { email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.email).toBeTruthy();
  });

  test('a mail failure still answers 200, is logged, and the code stays saved', async () => {
    await makeAccount(EMAIL, { verified: true });
    sendResetCodeEmail.mockRejectedValueOnce(new Error('smtp down'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await forgot();
    expect(res.status).toBe(200);
    // The send is not awaited, so the log line can land just after the response.
    await vi.waitFor(() => expect(errorLog).toHaveBeenCalled()); // never swallowed
    errorLog.mockRestore();

    const user = await userRow();
    expect(await resetCodes(user.id, { usedAt: null })).toHaveLength(1);
  });

  test('the email is sent only after the transaction commits', async () => {
    await makeAccount(EMAIL, { verified: true });
    let liveWhenSent;
    sendResetCodeEmail.mockImplementationOnce(async () => {
      const user = await userRow();
      liveWhenSent = await resetCodes(user.id, { usedAt: null });
    });
    expect((await forgot()).status).toBe(200);
    await vi.waitFor(() => expect(liveWhenSent).toBeDefined());
    expect(liveWhenSent).toHaveLength(1); // the new code was already committed
  });
});
