// UC-02 task 3: auth middleware, POST /api/auth/refresh, POST /api/auth/logout, GET /api/auth/me.
// Tokens are made with the real helpers. Time is faked with Date only (timers stay real, so Prisma works).
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { signAccessToken, signRefreshToken } from '../src/utils/session.js';

vi.stubEnv('JWT_ACCESS_SECRET', 'test-access-secret-for-vitest');
vi.stubEnv('JWT_REFRESH_SECRET', 'test-refresh-secret-for-vitest');

let university;

async function makeUser(overrides = {}) {
  return prisma.userAccount.create({
    data: {
      fullName: 'Ali Khan',
      email: 'ali@uog.edu.pk',
      passwordHash: await bcrypt.hash('secret123', 4),
      universityId: university.id,
      isVerified: true,
      status: 'ACTIVE',
      ...overrides,
    },
  });
}

const refreshWith = (token) => {
  const r = request(app).post('/api/auth/refresh');
  return token ? r.set('Cookie', [`refresh=${token}`]) : r;
};
const logoutWith = (token) => {
  const r = request(app).post('/api/auth/logout');
  return token ? r.set('Cookie', [`refresh=${token}`]) : r;
};
const meWith = (token, query = '') => {
  const r = request(app).get(`/api/auth/me${query}`);
  return token ? r.set('Cookie', [`access=${token}`]) : r;
};

// A cleared cookie is sent back with an empty value and a past expiry.
const expectCleared = (res) => {
  const cookies = res.headers['set-cookie'] ?? [];
  const access = cookies.find((c) => c.startsWith('access=;'));
  const refresh = cookies.find((c) => c.startsWith('refresh=;'));
  expect(access).toMatch(/Path=\/;/);
  expect(refresh).toMatch(/Path=\/api\/auth;/);
  expect(access).toMatch(/Expires=Thu, 01 Jan 1970/);
  expect(refresh).toMatch(/Expires=Thu, 01 Jan 1970/);
};

const tokenVersionOf = async (id) =>
  (await prisma.userAccount.findUnique({ where: { id } })).tokenVersion;

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );
  university = await prisma.university.create({ data: { name: 'University of Gujrat' } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('POST /api/auth/refresh', () => {
  test('a valid token sets new cookies that carry the same tv', async () => {
    const user = await makeUser({ tokenVersion: 3 });
    const res = await refreshWith(signRefreshToken(user));
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    const cookies = res.headers['set-cookie'];
    const access = cookies.find((c) => c.startsWith('access='));
    const refresh = cookies.find((c) => c.startsWith('refresh='));
    expect(access).toMatch(/HttpOnly/);
    expect(refresh).toMatch(/Path=\/api\/auth/);
    const refreshPayload = jwt.decode(refresh.split(';')[0].slice('refresh='.length));
    expect(refreshPayload).toMatchObject({ sub: user.id, tv: 3 });
  });

  test('role and universityId in the new access token come from the database', async () => {
    const user = await makeUser();
    const res = await refreshWith(signRefreshToken(user));
    const access = res.headers['set-cookie'].find((c) => c.startsWith('access='));
    const payload = jwt.decode(access.split(';')[0].slice('access='.length));
    expect(payload).toMatchObject({ sub: user.id, role: 'STUDENT', universityId: university.id });
  });

  test('a missing cookie gives 401 and clears both cookies', async () => {
    const res = await refreshWith(null);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expectCleared(res);
  });

  test('a tampered token gives 401 and clears both cookies', async () => {
    const user = await makeUser();
    const res = await refreshWith(`${signRefreshToken(user)}x`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expectCleared(res);
  });

  test('an expired token (7 days + 1 minute later) gives 401 and clears both cookies', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const user = await makeUser();
    const token = signRefreshToken(user);
    vi.setSystemTime(Date.now() + (7 * 24 * 60 + 1) * 60 * 1000);
    const res = await refreshWith(token);
    expect(res.status).toBe(401);
    expectCleared(res);
  });

  test('an access token is rejected by refresh (different secrets)', async () => {
    const user = await makeUser();
    const res = await refreshWith(signAccessToken(user));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('an old tv gives 401 (as after logout, suspension or a password change)', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    await prisma.userAccount.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    const res = await refreshWith(token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expectCleared(res);
  });

  test('a suspended student gets 403 ACCOUNT_SUSPENDED and cleared cookies', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    await prisma.userAccount.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
    const res = await refreshWith(token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expectCleared(res);
  });

  test('an inactive university gets 403 UNIVERSITY_INACTIVE and cleared cookies', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    await prisma.university.update({ where: { id: university.id }, data: { isActive: false } });
    const res = await refreshWith(token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('UNIVERSITY_INACTIVE');
    expectCleared(res);
  });

  test('the admin (no university) can refresh', async () => {
    const admin = await makeUser({
      email: 'admin@unispace.example',
      role: 'ADMIN',
      universityId: null,
    });
    const res = await refreshWith(signRefreshToken(admin));
    expect(res.status).toBe(200);
  });

  test('a deleted user gives 401', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    await prisma.userAccount.delete({ where: { id: user.id } });
    const res = await refreshWith(token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('a database error gives 500 and does NOT clear the cookies of a valid session', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    vi.spyOn(console, 'error').mockImplementation(() => {}); // the error middleware logs it on purpose
    vi.spyOn(prisma.userAccount, 'findUnique').mockRejectedValueOnce(new Error('db down'));
    const res = await refreshWith(token);
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(res.headers['set-cookie'] ?? []).toEqual([]);
    vi.restoreAllMocks();
  });

  test('an unverified user gives 401', async () => {
    const user = await makeUser({ isVerified: false, status: 'UNVERIFIED' });
    const res = await refreshWith(signRefreshToken(user));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('GET /api/auth/me and the auth middleware', () => {
  test('returns the caller own data', async () => {
    const user = await makeUser();
    const res = await meWith(signAccessToken(user));
    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: user.id,
      fullName: 'Ali Khan',
      email: 'ali@uog.edu.pk',
      role: 'STUDENT',
      universityName: 'University of Gujrat',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenVersion/);
  });

  test('without a cookie gives 401 UNAUTHORIZED', async () => {
    const res = await meWith(null);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('a tampered access token gives 401', async () => {
    const user = await makeUser();
    const res = await meWith(`${signAccessToken(user)}x`);
    expect(res.status).toBe(401);
  });

  test('a refresh token is rejected by the middleware (different secrets)', async () => {
    const user = await makeUser();
    const res = await meWith(signRefreshToken(user));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('access token is valid at 14:59 and refused at 15:01', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const user = await makeUser();
    const token = signAccessToken(user);
    const start = Date.now();
    vi.setSystemTime(start + (14 * 60 + 59) * 1000);
    expect((await meWith(token)).status).toBe(200);
    vi.setSystemTime(start + (15 * 60 + 1) * 1000);
    const late = await meWith(token);
    expect(late.status).toBe(401);
    expect(late.body.error.code).toBe('UNAUTHORIZED');
  });

  test('a universityId in the query is ignored: the data is the token owner own', async () => {
    const other = await prisma.university.create({ data: { name: 'Other University' } });
    const user = await makeUser();
    const res = await meWith(signAccessToken(user), `?universityId=${other.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.universityName).toBe('University of Gujrat');
  });

  test('the admin gets universityName null', async () => {
    const admin = await makeUser({
      email: 'admin@unispace.example',
      role: 'ADMIN',
      universityId: null,
    });
    const res = await meWith(signAccessToken(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.user.universityName).toBeNull();
  });

  test('a token whose user no longer exists gives 401', async () => {
    const user = await makeUser();
    const token = signAccessToken(user);
    await prisma.userAccount.delete({ where: { id: user.id } });
    expect((await meWith(token)).status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  test('clears both cookies and raises token_version by exactly 1', async () => {
    const user = await makeUser();
    const res = await logoutWith(signRefreshToken(user));
    expect(res.status).toBe(200);
    expectCleared(res);
    expect(await tokenVersionOf(user.id)).toBe(1);
  });

  test('the refresh token from before logout no longer works', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    await logoutWith(token);
    const res = await refreshWith(token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('calling it twice with the same token is fine and increments only once', async () => {
    const user = await makeUser();
    const token = signRefreshToken(user);
    expect((await logoutWith(token)).status).toBe(200);
    expect((await logoutWith(token)).status).toBe(200);
    expect(await tokenVersionOf(user.id)).toBe(1);
  });

  test('an expired refresh token can still sign out', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const user = await makeUser();
    const token = signRefreshToken(user);
    vi.setSystemTime(Date.now() + 8 * 24 * 60 * 60 * 1000);
    const res = await logoutWith(token);
    expect(res.status).toBe(200);
    expect(await tokenVersionOf(user.id)).toBe(1);
  });

  test('no cookie or a tampered cookie still gives 200 and changes no user', async () => {
    const user = await makeUser();
    const none = await logoutWith(null);
    const bad = await logoutWith(`${signRefreshToken(user)}x`);
    expect(none.status).toBe(200);
    expect(bad.status).toBe(200);
    expectCleared(none);
    expect(await tokenVersionOf(user.id)).toBe(0);
  });

  test('an access token in the refresh cookie changes nothing (different secrets)', async () => {
    const user = await makeUser();
    const res = await logoutWith(signAccessToken(user));
    expect(res.status).toBe(200);
    expect(await tokenVersionOf(user.id)).toBe(0);
  });

  test('if the increment fails, the error is not hidden (500) but the cookies are still cleared', async () => {
    const user = await makeUser();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(prisma.userAccount, 'updateMany').mockRejectedValueOnce(new Error('db down'));
    const res = await logoutWith(signRefreshToken(user));
    expect(res.status).toBe(500);
    expectCleared(res);
    vi.restoreAllMocks();
  });

  test('a stale token (old tv) cannot raise the version again', async () => {
    const user = await makeUser();
    const stale = signRefreshToken(user); // tv 0
    await prisma.userAccount.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    await logoutWith(stale);
    expect(await tokenVersionOf(user.id)).toBe(1);
  });
});
