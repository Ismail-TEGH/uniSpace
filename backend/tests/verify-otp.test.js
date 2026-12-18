// UC-01 task 4: POST /api/auth/verify-otp. The mail service is mocked; the code is read from the mock call.
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { registerLimiter, verifyLimiter } from '../src/middlewares/rateLimit.middleware.js';
import { sendOtpEmail } from '../src/services/mail.service.js';

vi.mock('../src/services/mail.service.js', () => ({ sendOtpEmail: vi.fn() }));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');
vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret-for-vitest');
vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret-for-vitest');

const IP = '10.0.0.2';
const EMAIL = 'ali@uog.edu.pk';
const post = (path, body) =>
  request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', IP).send(body);
const verify = (code, email = EMAIL) => post('verify-otp', { email, code });

// Registers through the real endpoint and returns the plain code the mocked mail received.
async function registerAndGetCode(email = EMAIL) {
  sendOtpEmail.mockClear();
  const res = await post('register', { fullName: 'Ali Khan', email, password: 'secret123' });
  expect(res.status).toBe(201);
  return sendOtpEmail.mock.calls[0][1];
}
const wrongCode = (code) => (code === '000000' ? '111111' : '000000');
const otpRow = () => prisma.otpCode.findFirst({ orderBy: { createdAt: 'desc' } });
const userRow = (email = EMAIL) => prisma.userAccount.findUnique({ where: { email } });

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendOtpEmail.mockResolvedValue(undefined);
  registerLimiter.resetKey(ipKeyGenerator(IP));
  verifyLimiter.resetKey(ipKeyGenerator(IP));
  await prisma.setting.create({ data: { key: 'welcome_bonus', value: '2' } });
  await prisma.university.create({
    data: { name: 'University of Gujrat', domains: { create: { domain: 'uog.edu.pk' } } },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('verify-otp: success', () => {
  test('correct code activates the user, creates the wallet and one welcome ledger entry', async () => {
    const code = await registerAndGetCode();
    const res = await verify(code);
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      email: EMAIL,
      fullName: 'Ali Khan',
      role: 'STUDENT',
    });

    const user = await userRow();
    expect(user).toMatchObject({ isVerified: true, status: 'ACTIVE' });
    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    expect(wallet).toMatchObject({
      campusCredits: 2,
      realCoin: 0,
      universityId: user.universityId,
    });
    const ledger = await prisma.walletTransaction.findMany();
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      idempotencyKey: `welcome:${user.id}`,
      amount: 2,
      currency: 'CC',
      direction: 'CREDIT',
      universityId: user.universityId,
    });
    expect((await otpRow()).usedAt).not.toBeNull();
  });

  test('email is normalized: " ALI@UOG.edu.pk " finds the account', async () => {
    const code = await registerAndGetCode();
    const res = await verify(code, ' ALI@UOG.edu.pk ');
    expect(res.status).toBe(200);
  });

  test('the bonus comes from setting.welcome_bonus; old wallets are unchanged', async () => {
    const first = await registerAndGetCode();
    await verify(first);
    await prisma.setting.update({ where: { key: 'welcome_bonus' }, data: { value: '5' } });

    const second = await registerAndGetCode('sara@uog.edu.pk');
    expect((await verify(second, 'sara@uog.edu.pk')).status).toBe(200);

    const wallets = await prisma.wallet.findMany({ include: { user: true } });
    const byEmail = Object.fromEntries(wallets.map((w) => [w.user.email, w.campusCredits]));
    expect(byEmail).toEqual({ [EMAIL]: 2, 'sara@uog.edu.pk': 5 });
  });
});

describe('verify-otp: signs the student in', () => {
  const cookieLine = (res, name) =>
    (res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${name}=`));
  const cookieValue = (res, name) => cookieLine(res, name).split(';')[0].split('=')[1];

  test('correct code sets httpOnly access and refresh cookies; the body has the login user shape and no token', async () => {
    const code = await registerAndGetCode();
    const res = await verify(code);
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Email verified. You are signed in.');

    const user = await userRow();
    expect(res.body.data).toEqual({
      user: {
        id: user.id,
        fullName: 'Ali Khan',
        email: EMAIL,
        role: 'STUDENT',
        universityId: user.universityId,
      },
    });
    expect(JSON.stringify(res.body)).not.toContain(cookieValue(res, 'access'));

    const access = cookieLine(res, 'access');
    expect(access).toMatch(/HttpOnly/i);
    expect(access).toMatch(/SameSite=Lax/i);
    expect(access).toMatch(/Path=\/(;|$)/);
    expect(access).toMatch(/Max-Age=900/);
    const refresh = cookieLine(res, 'refresh');
    expect(refresh).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/Path=\/api\/auth/);
    expect(refresh).toMatch(/Max-Age=604800/);

    // The ids and role come from the database row, not from the request.
    const accessPayload = jwt.verify(cookieValue(res, 'access'), process.env.JWT_ACCESS_SECRET);
    expect(accessPayload).toMatchObject({
      sub: user.id,
      role: 'STUDENT',
      universityId: user.universityId,
    });
    const refreshPayload = jwt.verify(cookieValue(res, 'refresh'), process.env.JWT_REFRESH_SECRET);
    expect(refreshPayload).toMatchObject({ sub: user.id, tv: user.tokenVersion });
  });

  test('the new cookies work: /me with the access cookie, refresh with the refresh cookie', async () => {
    const res = await verify(await registerAndGetCode());
    const access = `access=${cookieValue(res, 'access')}`;
    const refresh = `refresh=${cookieValue(res, 'refresh')}`;

    const me = await request(app).get('/api/auth/me').set('Cookie', access);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(EMAIL);

    const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', refresh);
    expect(refreshed.status).toBe(200);
  });

  test('wrong, expired, locked, unknown and already-verified attempts set no cookie', async () => {
    const code = await registerAndGetCode();

    const wrong = await verify(wrongCode(code));
    expect(wrong.status).toBe(422);
    expect(wrong.headers['set-cookie']).toBeUndefined();

    const unknown = await verify(code, 'nobody@uog.edu.pk');
    expect(unknown.status).toBe(422);
    expect(unknown.headers['set-cookie']).toBeUndefined();

    for (let i = 0; i < 4; i += 1) await verify(wrongCode(code)); // reaches 5 wrong codes
    const locked = await verify(code);
    expect(locked.body.error.code).toBe('OTP_LOCKED');
    expect(locked.headers['set-cookie']).toBeUndefined();

    const fresh = await registerAndGetCode('sara@uog.edu.pk');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    const expired = await verify(fresh, 'sara@uog.edu.pk');
    expect(expired.body.error.code).toBe('OTP_EXPIRED');
    expect(expired.headers['set-cookie']).toBeUndefined();
    vi.useRealTimers();

    const again = await registerAndGetCode('omar@uog.edu.pk');
    expect((await verify(again, 'omar@uog.edu.pk')).status).toBe(200);
    const second = await verify(again, 'omar@uog.edu.pk');
    expect(second.body.error.code).toBe('ALREADY_VERIFIED');
    expect(second.headers['set-cookie']).toBeUndefined();
  });
});

describe('verify-otp: wrong, locked and unknown', () => {
  test('wrong code gives OTP_INVALID and the attempt count survives the error', async () => {
    const code = await registerAndGetCode();
    const res = await verify(wrongCode(code));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('OTP_INVALID');
    expect((await otpRow()).attempts).toBe(1);
    expect((await userRow()).isVerified).toBe(false);
  });

  test('each wrong code adds exactly 1 to attempts, and the plain code is never in a response', async () => {
    const code = await registerAndGetCode();
    const bad = wrongCode(code);
    for (let i = 1; i <= 4; i++) {
      const res = await verify(bad);
      expect(res.body.error.code).toBe('OTP_INVALID');
      expect((await otpRow()).attempts).toBe(i);
      expect(JSON.stringify(res.body)).not.toContain(code);
    }
    const ok = await verify(code);
    expect(ok.status).toBe(200);
    expect(JSON.stringify(ok.body)).not.toContain(code);
  });

  test('the 5th wrong code locks; the right code is then refused', async () => {
    const code = await registerAndGetCode();
    const bad = wrongCode(code);
    for (let i = 1; i <= 4; i++) {
      expect((await verify(bad)).body.error.code).toBe('OTP_INVALID');
    }
    const fifth = await verify(bad);
    expect(fifth.status).toBe(422);
    expect(fifth.body.error.code).toBe('OTP_LOCKED');
    expect((await otpRow()).attempts).toBe(5);

    const right = await verify(code);
    expect(right.status).toBe(422);
    expect(right.body.error.code).toBe('OTP_LOCKED');
    expect((await otpRow()).attempts).toBe(5); // locked codes do not count further
    expect((await userRow()).isVerified).toBe(false);
    expect(await prisma.wallet.count()).toBe(0);
  });

  test('the database refuses attempts above 5 (chk_otp_attempts)', async () => {
    await registerAndGetCode();
    const row = await otpRow();
    await expect(
      prisma.$executeRaw`UPDATE otp_code SET attempts = 6 WHERE id = ${row.id}::uuid`,
    ).rejects.toThrow();
  });

  test('unknown email gives the same OTP_INVALID as a wrong code', async () => {
    const res = await verify('123456', 'nobody@uog.edu.pk');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  test('no unused code (already used or superseded) gives OTP_INVALID, not a lock', async () => {
    const old = await registerAndGetCode();
    await prisma.otpCode.updateMany({ data: { usedAt: new Date() } });
    const res = await verify(old);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  test('a code replaced by a new registration no longer works; the new one does', async () => {
    const first = await registerAndGetCode();
    const second = await registerAndGetCode();
    if (first !== second) {
      expect((await verify(first)).body.error.code).toBe('OTP_INVALID');
    }
    expect((await verify(second)).status).toBe(200);
  });
});

describe('verify-otp: expiry', () => {
  test('valid at 9:59, OTP_EXPIRED at 10:01', async () => {
    const code = await registerAndGetCode();
    const row = await otpRow();
    // Only Date is faked, so the database driver and Supertest keep working in real time.
    vi.useFakeTimers({ toFake: ['Date'] });

    // expiresAt is "registration time + 10 minutes", so measure from it.
    const start = row.expiresAt.getTime() - 10 * 60 * 1000;

    vi.setSystemTime(new Date(start + (10 * 60 + 1) * 1000));
    const expired = await verify(code);
    expect(expired.status).toBe(422);
    expect(expired.body.error.code).toBe('OTP_EXPIRED');
    expect((await userRow()).isVerified).toBe(false);

    vi.setSystemTime(new Date(start + (9 * 60 + 59) * 1000));
    const ok = await verify(code);
    expect(ok.status).toBe(200);
  });
});

describe('verify-otp: once only', () => {
  test('verifying again gives ALREADY_VERIFIED and the balance is unchanged', async () => {
    const code = await registerAndGetCode();
    await verify(code);
    const again = await verify(code);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_VERIFIED');
    expect(await prisma.walletTransaction.count()).toBe(1);
    expect((await prisma.wallet.findFirst()).campusCredits).toBe(2);
  });

  test('two requests at the same time give one success and one bonus', async () => {
    const code = await registerAndGetCode();
    const [a, b] = await Promise.all([verify(code), verify(code)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await prisma.walletTransaction.count()).toBe(1);
    expect(await prisma.wallet.count()).toBe(1);
    expect((await prisma.wallet.findFirst()).campusCredits).toBe(2);
  });
});

describe('verify-otp: transaction and boundary', () => {
  test('if the ledger insert fails, nothing is saved (user still UNVERIFIED, no wallet)', async () => {
    const code = await registerAndGetCode();
    const user = await userRow();
    // Plant a ledger row that already owns this user's idempotency key, so the bonus insert collides.
    const other = await prisma.userAccount.create({
      data: {
        universityId: user.universityId,
        fullName: 'Other',
        email: 'other@uog.edu.pk',
        passwordHash: 'x',
      },
    });
    const otherWallet = await prisma.wallet.create({
      data: { universityId: user.universityId, userId: other.id },
    });
    await prisma.walletTransaction.create({
      data: {
        universityId: user.universityId,
        walletId: otherWallet.id,
        currency: 'CC',
        amount: 1,
        direction: 'CREDIT',
        reason: 'TEST',
        idempotencyKey: `welcome:${user.id}`,
      },
    });
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await verify(code);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    spy.mockRestore();

    const after = await userRow();
    expect(after).toMatchObject({ isVerified: false, status: 'UNVERIFIED' });
    expect(await prisma.wallet.findUnique({ where: { userId: user.id } })).toBeNull();
    expect((await otpRow()).usedAt).toBeNull();
  });

  test('a missing welcome_bonus setting fails cleanly with nothing saved', async () => {
    const code = await registerAndGetCode();
    await prisma.setting.deleteMany();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await verify(code);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect((await userRow()).isVerified).toBe(false);
    expect(await prisma.wallet.count()).toBe(0);
  });

  test('a bad body gives 400 VALIDATION_ERROR with fields', async () => {
    const res = await post('verify-otp', { email: 'not-an-email', code: '12ab' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty('email');
    expect(res.body.error.fields).toHaveProperty('code');
  });

  test('the 11th request from one IP gives 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 10; i++) await verify('123456', 'nobody@uog.edu.pk');
    const res = await verify('123456', 'nobody@uog.edu.pk');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
