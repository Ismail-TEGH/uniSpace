// UC-24 task 4: POST /api/auth/change-password. The mail service is mocked (no real email).
// Limiters count in memory, so they are cleared with resetKey (no real waiting).
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import {
  changeIpLimiter,
  changeUserLimiter,
  loginEmailLimiter,
  loginIpLimiter,
  registerLimiter,
} from '../src/middlewares/rateLimit.middleware.js';
import { sendPasswordChangedEmail } from '../src/services/mail.service.js';

vi.mock('../src/services/mail.service.js', () => ({
  sendOtpEmail: vi.fn(),
  sendResetCodeEmail: vi.fn(),
  sendPasswordChangedEmail: vi.fn(),
}));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');

const IP = '10.0.0.8';
const EMAIL = 'ali@uog.edu.pk';
const OLD = 'secret123';
const NEW = 'brandnew456';
const post = (path, body, cookies = []) =>
  request(app)
    .post(`/api/auth/${path}`)
    .set('X-Forwarded-For', IP)
    .set('Cookie', cookies)
    .send(body);
const cookiesOf = (res) => res.headers['set-cookie'].map((c) => c.split(';')[0]);
const userRow = () => prisma.userAccount.findUnique({ where: { email: EMAIL } });
const change = (cookies, body = {}) =>
  post('change-password', { currentPassword: OLD, newPassword: NEW, ...body }, cookies);

// Registers, marks verified and logs in. Returns the login cookies.
async function signedIn() {
  expect(
    (await post('register', { fullName: 'Ali Khan', email: EMAIL, password: OLD })).status,
  ).toBe(201);
  await prisma.userAccount.update({
    where: { email: EMAIL },
    data: { isVerified: true, status: 'ACTIVE' },
  });
  const login = await post('login', { email: EMAIL, password: OLD });
  expect(login.status).toBe(200);
  return cookiesOf(login);
}

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendPasswordChangedEmail.mockResolvedValue(undefined);
  for (const limiter of [registerLimiter, loginIpLimiter, changeIpLimiter]) {
    limiter.resetKey(ipKeyGenerator(IP));
  }
  loginEmailLimiter.resetKey(EMAIL);
  await prisma.setting.create({ data: { key: 'welcome_bonus', value: '2' } });
  await prisma.university.create({
    data: { name: 'University of Gujrat', domains: { create: { domain: 'uog.edu.pk' } } },
  });
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('change-password: success', () => {
  test('changes the hash, raises token_version by 1, re-issues cookies and sends the security email', async () => {
    const cookies = await signedIn();
    const before = await userRow();

    const res = await change(cookies);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();

    const after = await userRow();
    expect(after.passwordHash).not.toBe(before.passwordHash);
    expect(after.passwordChangedAt).toBeTruthy();
    expect(after.tokenVersion).toBe(before.tokenVersion + 1); // exactly +1

    // New cookies carry the new tv.
    const newCookies = cookiesOf(res);
    const refresh = newCookies.find((c) => c.startsWith('refresh='));
    expect(refresh).toBeTruthy();
    expect(newCookies.some((c) => c.startsWith('access='))).toBe(true);
    expect(jwt.decode(refresh.split('=')[1]).tv).toBe(after.tokenVersion);

    expect(sendPasswordChangedEmail).toHaveBeenCalledTimes(1);
    expect(sendPasswordChangedEmail).toHaveBeenCalledWith(EMAIL);
  });

  test('the new password logs in, the old one does not', async () => {
    const cookies = await signedIn();
    expect((await change(cookies)).status).toBe(200);

    expect((await post('login', { email: EMAIL, password: NEW })).status).toBe(200);
    const old = await post('login', { email: EMAIL, password: OLD });
    expect(old.status).toBe(401);
    expect(old.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('the old refresh cookie gets 401, the new one still works', async () => {
    const cookies = await signedIn();
    const res = await change(cookies);

    const stale = await post('refresh', {}, cookies);
    expect(stale.status).toBe(401);
    expect(stale.body.error.code).toBe('UNAUTHORIZED');

    expect((await post('refresh', {}, cookiesOf(res))).status).toBe(200);
  });

  test('a failed security email is logged and the request stays a success', async () => {
    const cookies = await signedIn();
    sendPasswordChangedEmail.mockRejectedValue(new Error('smtp down'));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect((await change(cookies)).status).toBe(200);
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    spy.mockRestore();
  });
});

describe('change-password: refusals change nothing', () => {
  test('wrong current password: 422 CURRENT_PASSWORD_WRONG, hash and token_version unchanged, no email', async () => {
    const cookies = await signedIn();
    const before = await userRow();

    const res = await change(cookies, { currentPassword: 'wrongpass1' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CURRENT_PASSWORD_WRONG');

    const after = await userRow();
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.tokenVersion).toBe(before.tokenVersion);
    expect(after.passwordChangedAt).toBeNull();
    expect(sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('same password: 422 SAME_PASSWORD, nothing changes', async () => {
    const cookies = await signedIn();
    const before = await userRow();

    const res = await change(cookies, { newPassword: OLD });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SAME_PASSWORD');

    const after = await userRow();
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.tokenVersion).toBe(before.tokenVersion);
    expect(sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('weak new password: 400 VALIDATION_ERROR with fields', async () => {
    const cookies = await signedIn();
    const res = await change(cookies, { newPassword: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.newPassword).toBeTruthy();
  });

  test('no access cookie: 401 UNAUTHORIZED', async () => {
    await signedIn();
    const res = await change([]);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(sendPasswordChangedEmail).not.toHaveBeenCalled();
  });

  test('a body userId is ignored: only the token user changes', async () => {
    const cookies = await signedIn();
    await post('register', { fullName: 'Sara Khan', email: 'sara@uog.edu.pk', password: OLD });
    const sara = await prisma.userAccount.findUnique({ where: { email: 'sara@uog.edu.pk' } });

    const res = await change(cookies, { userId: sara.id });
    expect(res.status).toBe(200);
    const saraAfter = await prisma.userAccount.findUnique({ where: { email: 'sara@uog.edu.pk' } });
    expect(saraAfter.passwordHash).toBe(sara.passwordHash);
    expect(saraAfter.tokenVersion).toBe(sara.tokenVersion);
  });
});

describe('change-password: rate limit', () => {
  test('the 6th change by one user in 15 minutes gets 429 RATE_LIMITED', async () => {
    const cookies = await signedIn();
    const user = await userRow();
    changeUserLimiter.resetKey(user.id);

    // Wrong current password each time: cheap, changes nothing, still counts.
    for (let i = 0; i < 5; i++) {
      const res = await change(cookies, { currentPassword: 'wrongpass1' });
      expect(res.status).toBe(422);
    }
    const blocked = await change(cookies, { currentPassword: 'wrongpass1' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    changeUserLimiter.resetKey(user.id);
  });
});
