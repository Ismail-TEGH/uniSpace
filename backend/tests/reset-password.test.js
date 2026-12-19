// UC-24 task 3: POST /api/auth/reset-password. The mail service is mocked; codes are read from the mock calls.
// Limiters count in memory, so cooldowns are cleared with resetKey (no real waiting).
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import {
  forgotCooldownLimiter,
  forgotHourlyLimiter,
  forgotIpLimiter,
  loginEmailLimiter,
  loginIpLimiter,
  registerLimiter,
  resetIpLimiter,
} from '../src/middlewares/rateLimit.middleware.js';
import {
  sendOtpEmail,
  sendPasswordChangedEmail,
  sendResetCodeEmail,
} from '../src/services/mail.service.js';

vi.mock('../src/services/mail.service.js', () => ({
  sendOtpEmail: vi.fn(),
  sendResetCodeEmail: vi.fn(),
  sendPasswordChangedEmail: vi.fn(),
}));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');

const IP = '10.0.0.7';
const EMAIL = 'ali@uog.edu.pk';
const OLD = 'secret123';
const NEW = 'brandnew456';
const post = (path, body, ip = IP) =>
  request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', ip).send(body);
const lastCode = () => sendResetCodeEmail.mock.calls.at(-1)[1];
const wrongCode = () => (lastCode() === '000000' ? '111111' : '000000');
const userRow = (email = EMAIL) => prisma.userAccount.findUnique({ where: { email } });
const liveCode = async (email = EMAIL) => {
  const user = await userRow(email);
  return prisma.otpCode.findFirst({
    where: { userId: user.id, purpose: 'RESET_PASSWORD', usedAt: null },
  });
};
const reset = (body = {}) =>
  post('reset-password', { email: EMAIL, code: lastCode(), newPassword: NEW, ...body });

// Registers an account, marks it verified unless told otherwise, and asks for a reset code.
async function makeAccount(email = EMAIL, { verified = true } = {}) {
  const res = await post('register', { fullName: 'Ali Khan', email, password: OLD });
  expect(res.status).toBe(201);
  if (verified) {
    await prisma.userAccount.update({
      where: { email },
      data: { isVerified: true, status: 'ACTIVE' },
    });
  }
}
async function askForCode(email = EMAIL) {
  forgotCooldownLimiter.resetKey(email);
  expect((await post('forgot-password', { email })).status).toBe(200);
}

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendOtpEmail.mockResolvedValue(undefined);
  sendResetCodeEmail.mockResolvedValue(undefined);
  sendPasswordChangedEmail.mockResolvedValue(undefined);
  for (const limiter of [registerLimiter, forgotIpLimiter, resetIpLimiter, loginIpLimiter]) {
    limiter.resetKey(ipKeyGenerator(IP));
  }
  for (const email of [EMAIL, 'sara@uog.edu.pk']) {
    forgotCooldownLimiter.resetKey(email);
    forgotHourlyLimiter.resetKey(email);
    loginEmailLimiter.resetKey(email);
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

describe('reset-password: success', () => {
  test('sets the new password, ends old sessions, marks the code used and sends the security email', async () => {
    await makeAccount();
    const login = await post('login', { email: EMAIL, password: OLD });
    expect(login.status).toBe(200);
    const oldCookies = login.headers['set-cookie'].map((c) => c.split(';')[0]);
    const before = await userRow();

    await askForCode();
    const res = await reset();
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(res.headers['set-cookie']).toBeUndefined(); // no auto sign-in

    const after = await userRow();
    expect(after.tokenVersion).toBe(before.tokenVersion + 1); // exactly +1
    expect(after.passwordChangedAt).toBeTruthy();
    expect(after.passwordHash).not.toBe(before.passwordHash);
    expect(await liveCode()).toBeNull(); // the code is used

    // The refresh token from before the reset is dead.
    const refresh = await request(app)
      .post('/api/auth/refresh')
      .set('X-Forwarded-For', IP)
      .set('Cookie', oldCookies);
    expect(refresh.status).toBe(401);
    expect(refresh.body.error.code).toBe('UNAUTHORIZED');

    // New password logs in, old one does not.
    const oldLogin = await post('login', { email: EMAIL, password: OLD });
    expect(oldLogin.status).toBe(401);
    expect(oldLogin.body.error.code).toBe('INVALID_CREDENTIALS');
    expect((await post('login', { email: EMAIL, password: NEW })).status).toBe(200);

    expect(sendPasswordChangedEmail).toHaveBeenCalledTimes(1);
    expect(sendPasswordChangedEmail).toHaveBeenCalledWith(EMAIL);
  });

  test('a body universityId is ignored', async () => {
    await makeAccount();
    await askForCode();
    const before = await userRow();
    const res = await reset({ universityId: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(200);
    expect((await userRow()).universityId).toBe(before.universityId);
  });

  test('a failed security email is logged and the reset still succeeds', async () => {
    await makeAccount();
    await askForCode();
    sendPasswordChangedEmail.mockRejectedValueOnce(new Error('smtp down'));
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await reset()).status).toBe(200);
    await vi.waitFor(() => expect(errorLog).toHaveBeenCalled()); // never swallowed
    errorLog.mockRestore();
  });
});

describe('reset-password: wrong, locked, expired, used', () => {
  test('a wrong code gives OTP_INVALID, adds exactly 1 attempt and changes nothing', async () => {
    await makeAccount();
    await askForCode();
    const before = await userRow();

    const res = await reset({ code: wrongCode() });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('OTP_INVALID');
    expect((await liveCode()).attempts).toBe(1);

    const after = await userRow();
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.tokenVersion).toBe(before.tokenVersion);
    expect(sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('the 5th wrong code locks it, and the right code is refused afterwards without a new attempt', async () => {
    await makeAccount();
    await askForCode();
    for (let i = 1; i <= 4; i++) {
      expect((await reset({ code: wrongCode() })).body.error.code).toBe('OTP_INVALID');
    }
    expect((await reset({ code: wrongCode() })).body.error.code).toBe('OTP_LOCKED');

    const right = await reset(); // the right digits, but locked
    expect(right.status).toBe(422);
    expect(right.body.error.code).toBe('OTP_LOCKED');
    expect((await liveCode()).attempts).toBe(5); // the locked check added nothing
    expect(sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('the code works at 9:59 and gives OTP_EXPIRED at 10:01 with no attempt added', async () => {
    await makeAccount();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-20T10:00:00Z'));
      await askForCode();
      vi.setSystemTime(new Date('2026-12-20T10:10:01Z'));
      const late = await reset();
      expect(late.status).toBe(422);
      expect(late.body.error.code).toBe('OTP_EXPIRED');
      expect((await liveCode()).attempts).toBe(0);

      vi.setSystemTime(new Date('2026-12-20T10:20:00Z'));
      await askForCode();
      vi.setSystemTime(new Date('2026-12-20T10:29:59Z'));
      expect((await reset()).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  test('a used code gives OTP_INVALID the second time', async () => {
    await makeAccount();
    await askForCode();
    const code = lastCode();
    expect((await reset({ code })).status).toBe(200);
    const again = await reset({ code, newPassword: 'another789' });
    expect(again.status).toBe(422);
    expect(again.body.error.code).toBe('OTP_INVALID');
    expect((await post('login', { email: EMAIL, password: NEW })).status).toBe(200); // still the first reset
  });

  test('two parallel resets with the right code: one succeeds, the other gets OTP_INVALID', async () => {
    await makeAccount();
    await askForCode();
    const before = await userRow();
    const code = lastCode();
    const results = await Promise.all([
      reset({ code, newPassword: 'firstpass1' }),
      reset({ code, newPassword: 'secondpass2' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(results.find((r) => r.status === 422).body.error.code).toBe('OTP_INVALID');
    expect((await userRow()).tokenVersion).toBe(before.tokenVersion + 1); // incremented once
    expect(sendPasswordChangedEmail).toHaveBeenCalledTimes(1);
  });

  test('an unknown email, an admin and an account with no code all give OTP_INVALID', async () => {
    await makeAccount();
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
    for (const email of ['nobody@uog.edu.pk', 'admin@unispace.example', EMAIL]) {
      const res = await post('reset-password', { email, code: '123456', newPassword: NEW });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('OTP_INVALID');
    }
  });
});

describe('reset-password: validation', () => {
  test('a weak password gives 400 and does not touch the attempts', async () => {
    await makeAccount();
    await askForCode();
    for (const newPassword of ['short1', 'allletters', '12345678', 'x'.repeat(73) + '1']) {
      const res = await reset({ newPassword });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.fields.newPassword).toBeTruthy();
    }
    expect((await liveCode()).attempts).toBe(0);
    expect((await reset()).status).toBe(200); // the right code still works
  });

  test('a code that is not 6 digits or a bad email gives 400', async () => {
    const badCode = await post('reset-password', { email: EMAIL, code: '12ab', newPassword: NEW });
    expect(badCode.status).toBe(400);
    expect(badCode.body.error.fields.code).toBeTruthy();
    const badEmail = await post('reset-password', {
      email: 'nope',
      code: '123456',
      newPassword: NEW,
    });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.fields.email).toBeTruthy();
  });
});

describe('reset-password: unverified account', () => {
  test('verifies the account, creates one wallet and one welcome bonus, never a second', async () => {
    await makeAccount(EMAIL, { verified: false });
    await askForCode();
    expect((await reset()).status).toBe(200);

    const user = await userRow();
    expect(user.isVerified).toBe(true);
    expect(user.status).toBe('ACTIVE');
    expect(await prisma.wallet.count({ where: { userId: user.id } })).toBe(1);
    const entries = await prisma.walletTransaction.findMany({
      where: { idempotencyKey: `welcome:${user.id}` },
    });
    expect(entries).toHaveLength(1);
    expect(entries[0].amount).toBe(2);

    // A second reset (now a verified account) must not give another bonus.
    await askForCode();
    expect((await reset({ newPassword: 'another789' })).status).toBe(200);
    expect(await prisma.wallet.count({ where: { userId: user.id } })).toBe(1);
    expect(
      await prisma.walletTransaction.count({ where: { idempotencyKey: `welcome:${user.id}` } }),
    ).toBe(1);
  });
});

describe('reset-password: unverified account then verify-otp', () => {
  test('running verify-otp with the old signup code after a reset never gives a second bonus', async () => {
    await makeAccount(EMAIL, { verified: false });
    const signupCode = sendOtpEmail.mock.calls.at(-1)[1];
    await askForCode();
    expect((await reset()).status).toBe(200);

    const user = await userRow();
    const res = await post('verify-otp', { email: EMAIL, code: signupCode });
    expect(res.status).toBeGreaterThanOrEqual(400); // refused (ALREADY_VERIFIED or OTP_INVALID)
    expect(res.status).toBeLessThan(500);
    expect(await prisma.wallet.count({ where: { userId: user.id } })).toBe(1);
    expect(
      await prisma.walletTransaction.count({ where: { idempotencyKey: `welcome:${user.id}` } }),
    ).toBe(1);
  });
});

describe('reset-password: rate limit', () => {
  test('the 11th request from one IP gives 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 10; i++) {
      expect(
        (await post('reset-password', { email: EMAIL, code: '123456', newPassword: NEW })).status,
      ).toBe(422);
    }
    const res = await post('reset-password', { email: EMAIL, code: '123456', newPassword: NEW });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
