// UC-02 task 2: POST /api/auth/login. Users are inserted directly (bcrypt cost 4 would be faster, but the
// service compares with whatever hash is stored, so tests use a cheap hash).
import { spawnSync } from 'node:child_process';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { loginEmailLimiter, loginIpLimiter } from '../src/middlewares/rateLimit.middleware.js';
import { verifyAccessToken, verifyRefreshToken } from '../src/utils/session.js';

vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret-for-vitest');
vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret-for-vitest');

const IP = '10.0.0.3';
const EMAIL = 'ali@uog.edu.pk';
const PASSWORD = 'secret123';
const login = (body, ip = IP) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send(body);

let hash;
let university;

async function makeUser(overrides = {}) {
  return prisma.userAccount.create({
    data: {
      fullName: 'Ali Khan',
      email: EMAIL,
      passwordHash: hash,
      universityId: university.id,
      isVerified: true,
      status: 'ACTIVE',
      ...overrides,
    },
  });
}

// Reads one Set-Cookie header as { name, value, attrs } (attrs lower-cased, "name=value" or flag).
const cookieOf = (res, name) => {
  const line = res.headers['set-cookie'].find((c) => c.startsWith(`${name}=`));
  const [pair, ...attrs] = line.split('; ');
  const attr = Object.fromEntries(
    attrs.map((a) => {
      const [k, v] = a.split('=');
      return [k.toLowerCase(), v ?? true];
    }),
  );
  return { value: pair.slice(name.length + 1), attr };
};

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

beforeEach(async () => {
  hash ??= await bcrypt.hash(PASSWORD, 4);
  await resetDb();
  loginIpLimiter.resetKey(ipKeyGenerator(IP));
  loginEmailLimiter.resetKey(EMAIL);
  university = await prisma.university.create({ data: { name: 'University of Gujrat' } });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret-for-vitest');
  vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret-for-vitest');
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('login: success', () => {
  test('sets httpOnly access and refresh cookies and puts no token in the body', async () => {
    const user = await makeUser();
    const res = await login({ email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: user.id,
      fullName: 'Ali Khan',
      email: EMAIL,
      role: 'STUDENT',
      universityId: university.id,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/eyJ/); // no JWT anywhere in the body

    const access = cookieOf(res, 'access');
    expect(access.attr).toMatchObject({
      httponly: true,
      samesite: 'Lax',
      path: '/',
      'max-age': '900',
    });
    const refresh = cookieOf(res, 'refresh');
    expect(refresh.attr).toMatchObject({
      httponly: true,
      samesite: 'Lax',
      path: '/api/auth',
      'max-age': '604800',
    });
    // Not production, so no Secure flag (it would break http://localhost).
    expect(access.attr.secure).toBeUndefined();
    expect(refresh.attr.secure).toBeUndefined();
  });

  test('the Secure flag is set in production', async () => {
    await makeUser();
    vi.stubEnv('NODE_ENV', 'production');
    const res = await login({ email: EMAIL, password: PASSWORD });
    expect(cookieOf(res, 'access').attr.secure).toBe(true);
    expect(cookieOf(res, 'refresh').attr.secure).toBe(true);
  });

  test('token contents come from the database; both tokens are HS256', async () => {
    const user = await makeUser({ tokenVersion: 3 });
    const res = await login({
      email: EMAIL,
      password: PASSWORD,
      universityId: 'attacker',
      role: 'ADMIN',
    });
    expect(res.status).toBe(200);

    const access = cookieOf(res, 'access').value;
    const refresh = cookieOf(res, 'refresh').value;
    expect(verifyAccessToken(access)).toMatchObject({
      sub: user.id,
      role: 'STUDENT',
      universityId: university.id,
    });
    expect(verifyAccessToken(access).tv).toBeUndefined();
    expect(verifyRefreshToken(refresh)).toMatchObject({ sub: user.id, tv: 3 });
    expect(jwt.decode(access, { complete: true }).header.alg).toBe('HS256');
    expect(jwt.decode(refresh, { complete: true }).header.alg).toBe('HS256');
    const { iat, exp } = verifyAccessToken(access);
    expect(exp - iat).toBe(15 * 60);
    expect(verifyRefreshToken(refresh).exp - verifyRefreshToken(refresh).iat).toBe(7 * 24 * 3600);
  });

  test('the two secrets are separate: each token fails with the other secret', async () => {
    await makeUser();
    const res = await login({ email: EMAIL, password: PASSWORD });
    expect(() => verifyRefreshToken(cookieOf(res, 'access').value)).toThrow();
    expect(() => verifyAccessToken(cookieOf(res, 'refresh').value)).toThrow();
  });

  test('email is trimmed and lower-cased', async () => {
    await makeUser();
    const res = await login({ email: '  Ali@UOG.edu.pk ', password: PASSWORD });
    expect(res.status).toBe(200);
  });
});

describe('token verification pins the algorithm', () => {
  test('a token signed with HS512 or "none" is rejected', () => {
    const payload = { sub: 'x', role: 'ADMIN', universityId: null };
    const hs512 = jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { algorithm: 'HS512' });
    const none = jwt.sign(payload, '', { algorithm: 'none' });
    expect(() => verifyAccessToken(hs512)).toThrow();
    expect(() => verifyAccessToken(none)).toThrow();
    const hs256 = jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { algorithm: 'HS256' });
    expect(verifyAccessToken(hs256).sub).toBe('x');
  });
});

describe('login: same answer for unknown email and wrong password', () => {
  test('equal status, code and message; the unknown email still pays one bcrypt compare', async () => {
    await makeUser();
    const wrong = await login({ email: EMAIL, password: 'wrongpass1' });
    const compare = vi.spyOn(bcrypt, 'compare');
    const unknown = await login({ email: 'nobody@uog.edu.pk', password: 'wrongpass1' });

    expect(compare).toHaveBeenCalledTimes(1);
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.message).toBe(wrong.body.message);
    expect(unknown.headers['set-cookie']).toBeUndefined();
  });
});

describe('login: order of checks', () => {
  test.each([
    ['unverified', { isVerified: false, status: 'UNVERIFIED' }, 'ACCOUNT_NOT_VERIFIED'],
    ['suspended', { status: 'SUSPENDED' }, 'ACCOUNT_SUSPENDED'],
  ])('%s account: wrong password -> 401, right password -> 403', async (_n, state, code) => {
    await makeUser(state);
    const wrong = await login({ email: EMAIL, password: 'wrongpass1' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');

    const right = await login({ email: EMAIL, password: PASSWORD });
    expect(right.status).toBe(403);
    expect(right.body.error.code).toBe(code);
    expect(right.headers['set-cookie']).toBeUndefined();
  });

  test('inactive university: wrong password -> 401, right password -> 403', async () => {
    await makeUser();
    await prisma.university.update({ where: { id: university.id }, data: { isActive: false } });
    const wrong = await login({ email: EMAIL, password: 'wrongpass1' });
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    const right = await login({ email: EMAIL, password: PASSWORD });
    expect(right.status).toBe(403);
    expect(right.body.error.code).toBe('UNIVERSITY_INACTIVE');
    expect(right.headers['set-cookie']).toBeUndefined();
  });

  test('unverified is reported before suspended', async () => {
    await makeUser({ isVerified: false, status: 'SUSPENDED' });
    const res = await login({ email: EMAIL, password: PASSWORD });
    expect(res.body.error.code).toBe('ACCOUNT_NOT_VERIFIED');
  });
});

describe('login: admin', () => {
  test('the admin has no university; the token has universityId null and no university check applies', async () => {
    const admin = await makeUser({
      email: 'admin@unispace.example',
      role: 'ADMIN',
      universityId: null,
    });
    loginEmailLimiter.resetKey('admin@unispace.example');
    const res = await login({ email: 'admin@unispace.example', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ role: 'ADMIN', universityId: null });
    expect(verifyAccessToken(cookieOf(res, 'access').value)).toMatchObject({
      sub: admin.id,
      role: 'ADMIN',
      universityId: null,
    });
  });
});

describe('login: validation', () => {
  test('bad email or empty password gives 400 with fields', async () => {
    const res = await login({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'password']);
  });

  test('an old password that breaks the register rules is not a validation error', async () => {
    await makeUser();
    const res = await login({ email: EMAIL, password: 'abc' });
    expect(res.status).toBe(401);
  });
});

describe('login: rate limits', () => {
  test('the 21st request from one IP gives 429', async () => {
    for (let i = 1; i <= 20; i += 1) {
      const res = await login({ email: `user${i}@uog.edu.pk`, password: 'wrongpass1' });
      expect(res.status).toBe(401);
    }
    const res = await login({ email: 'user21@uog.edu.pk', password: 'wrongpass1' });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  test('the 11th request for one email gives 429, even from another IP', async () => {
    for (let i = 1; i <= 10; i += 1) {
      const res = await login({ email: EMAIL, password: 'wrongpass1' }, `10.0.1.${i}`);
      expect(res.status).toBe(401);
    }
    const res = await login({ email: EMAIL, password: 'wrongpass1' }, '10.0.1.99');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    for (let i = 1; i <= 10; i += 1) loginIpLimiter.resetKey(ipKeyGenerator(`10.0.1.${i}`));
    loginIpLimiter.resetKey(ipKeyGenerator('10.0.1.99'));
  });
});

describe('startup check', () => {
  const run = (extra) =>
    spawnSync(process.execPath, ['src/index.js'], {
      cwd: new URL('..', import.meta.url),
      // DOTENV_CONFIG_PATH points at a missing file so a local .env cannot fill the gaps.
      env: {
        PATH: process.env.PATH,
        DOTENV_CONFIG_PATH: 'does-not-exist.env',
        DATABASE_URL: 'postgresql://x',
        OTP_SECRET: 'x',
        ...extra,
      },
      encoding: 'utf8',
      timeout: 15000,
    });

  test.each([
    ['JWT_ACCESS_SECRET', { JWT_REFRESH_SECRET: 'y' }],
    ['JWT_REFRESH_SECRET', { JWT_ACCESS_SECRET: 'y' }],
  ])('refuses to start without %s', (name, env) => {
    const result = run(env);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(name);
  });
});
