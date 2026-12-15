// UC-01 task 5: POST /api/auth/resend-otp. The mail service is mocked; the code is read from the mock call.
// The limiters count in memory, so "60 seconds later" is simulated with resetKey (no real waiting).
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import {
  registerLimiter,
  resendCooldownLimiter,
  resendHourlyLimiter,
  resendIpLimiter,
  verifyLimiter,
} from '../src/middlewares/rateLimit.middleware.js';
import { sendOtpEmail } from '../src/services/mail.service.js';

vi.mock('../src/services/mail.service.js', () => ({ sendOtpEmail: vi.fn() }));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');

const IP = '10.0.0.3';
const EMAIL = 'ali@uog.edu.pk';
const post = (path, body, ip = IP) =>
  request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', ip).send(body);
const resend = (email = EMAIL, ip = IP) => post('resend-otp', { email }, ip);
const verify = (code, email = EMAIL) => post('verify-otp', { email, code });
const lastCode = () => sendOtpEmail.mock.calls.at(-1)[1];
const wrongCode = (code) => (code === '000000' ? '111111' : '000000');
const userRow = (email = EMAIL) => prisma.userAccount.findUnique({ where: { email } });

// Stands in for "60 seconds passed".
const skipCooldown = (email = EMAIL) => resendCooldownLimiter.resetKey(email);

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

async function registerAccount(email = EMAIL) {
  const res = await post('register', { fullName: 'Ali Khan', email, password: 'secret123' });
  expect(res.status).toBe(201);
}

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendOtpEmail.mockResolvedValue(undefined);
  for (const limiter of [registerLimiter, verifyLimiter, resendIpLimiter]) {
    limiter.resetKey(ipKeyGenerator(IP));
  }
  for (const email of [EMAIL, 'sara@uog.edu.pk']) {
    resendCooldownLimiter.resetKey(email);
    resendHourlyLimiter.resetKey(email);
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

describe('resend-otp: new code', () => {
  test('the new code verifies, the old one no longer works, and only one live code exists', async () => {
    await registerAccount();
    const oldCode = lastCode();

    const res = await resend();
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const newCode = lastCode();

    const user = await userRow();
    const live = await prisma.otpCode.findMany({ where: { userId: user.id, usedAt: null } });
    expect(live).toHaveLength(1);
    expect(live[0].codeHash).not.toBe(newCode); // only the hash is stored
    expect(JSON.stringify(res.body)).not.toContain(newCode); // never in the response

    // The old code now counts as "wrong" against the live one (if the two happen to be equal, skip the check).
    if (oldCode !== newCode) {
      expect((await verify(oldCode)).body.error.code).toBe('OTP_INVALID');
    }
    expect((await verify(newCode)).status).toBe(200);
  });

  test('an expired code can be replaced', async () => {
    await registerAccount();
    await prisma.otpCode.updateMany({ data: { expiresAt: new Date(Date.now() - 60_000) } });
    skipCooldown();

    expect((await resend()).status).toBe(200);
    expect((await verify(lastCode())).status).toBe(200);
  });

  test('a locked code can be replaced and the new code starts at 0 attempts', async () => {
    await registerAccount();
    const bad = wrongCode(lastCode());
    for (let i = 0; i < 5; i++) await verify(bad);
    expect((await verify(lastCode())).body.error.code).toBe('OTP_LOCKED');

    skipCooldown();
    expect((await resend()).status).toBe(200);
    const user = await userRow();
    const live = await prisma.otpCode.findFirstOrThrow({
      where: { userId: user.id, usedAt: null },
    });
    expect(live.attempts).toBe(0);
    expect((await verify(lastCode())).status).toBe(200);
  });

  test('the email is trimmed and lower-cased like everywhere else', async () => {
    await registerAccount();
    sendOtpEmail.mockClear();
    const res = await post('resend-otp', { email: '  Ali@UOG.edu.pk ' });
    expect(res.status).toBe(200);
    expect(sendOtpEmail).toHaveBeenCalledWith(EMAIL, expect.stringMatching(/^\d{6}$/));
  });
});

describe('resend-otp: no leak', () => {
  test('unknown and verified emails get the same 200 and no email is sent', async () => {
    await registerAccount();
    const known = await resend();

    await registerAccount('sara@uog.edu.pk');
    await verify(lastCode(), 'sara@uog.edu.pk');
    sendOtpEmail.mockClear();

    const unknown = await resend('nobody@uog.edu.pk');
    skipCooldown('sara@uog.edu.pk');
    const verified = await resend('sara@uog.edu.pk');

    for (const res of [unknown, verified]) {
      expect(res.status).toBe(200);
      expect(res.body).toEqual(known.body);
    }
    expect(sendOtpEmail).not.toHaveBeenCalled();
    expect(
      await prisma.userAccount.findUnique({ where: { email: 'nobody@uog.edu.pk' } }),
    ).toBeNull();
  });
});

describe('resend-otp: limits', () => {
  test('a second request inside 60 seconds gives 429 RATE_LIMITED and sends nothing', async () => {
    await registerAccount();
    expect((await resend()).status).toBe(200);
    sendOtpEmail.mockClear();

    const res = await resend();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(sendOtpEmail).not.toHaveBeenCalled();

    skipCooldown();
    expect((await resend()).status).toBe(200);
  });

  test('the 6th request in an hour gives 429 even when the cooldown is respected', async () => {
    await registerAccount();
    for (let i = 0; i < 5; i++) {
      skipCooldown();
      expect((await resend()).status).toBe(200);
    }
    skipCooldown();
    const res = await resend();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  test('the limits are per email: another email is not blocked', async () => {
    await registerAccount();
    await registerAccount('sara@uog.edu.pk');
    expect((await resend()).status).toBe(200);
    expect((await resend()).status).toBe(429);
    expect((await resend('sara@uog.edu.pk')).status).toBe(200);
  });

  test('one IP is limited to 10 resend requests in 15 minutes, even across different emails', async () => {
    for (let i = 1; i <= 10; i++) {
      expect((await resend(`student${i}@uog.edu.pk`)).status).toBe(200);
    }
    const res = await resend('student11@uog.edu.pk');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');

    // A different IP is not affected.
    expect((await resend('student11@uog.edu.pk', '10.0.0.99')).status).toBe(200);
    for (let i = 1; i <= 11; i++) {
      resendCooldownLimiter.resetKey(`student${i}@uog.edu.pk`);
      resendHourlyLimiter.resetKey(`student${i}@uog.edu.pk`);
    }
    resendIpLimiter.resetKey(ipKeyGenerator('10.0.0.99'));
  });
});

describe('resend-otp: validation and email failure', () => {
  test('a bad email gives 400 VALIDATION_ERROR with fields.email', async () => {
    const res = await post('resend-otp', { email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.email).toBeTruthy();
  });

  test('a mail failure gives 502 EMAIL_SEND_FAILED and the new code stays saved', async () => {
    await registerAccount();
    skipCooldown();
    sendOtpEmail.mockRejectedValueOnce(new Error('smtp down'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await resend();
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('EMAIL_SEND_FAILED');
    expect(errorLog).toHaveBeenCalled(); // never swallowed
    errorLog.mockRestore();

    const user = await userRow();
    expect(await prisma.otpCode.count({ where: { userId: user.id, usedAt: null } })).toBe(1);
    expect(await prisma.otpCode.count({ where: { userId: user.id } })).toBe(2);
  });

  test('the email is sent only after the transaction commits', async () => {
    await registerAccount();
    skipCooldown();
    let liveWhenSent;
    sendOtpEmail.mockImplementationOnce(async () => {
      const user = await userRow();
      liveWhenSent = await prisma.otpCode.count({ where: { userId: user.id, usedAt: null } });
    });
    expect((await resend()).status).toBe(200);
    expect(liveWhenSent).toBe(1); // the new code was already committed and the old one retired
  });
});
