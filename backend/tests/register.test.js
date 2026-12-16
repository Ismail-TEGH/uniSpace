// UC-01 task 3: POST /api/auth/register. The mail service is mocked, so no real email is sent.
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { ipKeyGenerator } from 'express-rate-limit';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { hashOtp } from '../src/services/auth.service.js';
import { registerLimiter } from '../src/middlewares/rateLimit.middleware.js';
import { sendOtpEmail } from '../src/services/mail.service.js';
import { OTP_EXPIRY_MINUTES } from '../src/constants.js';

vi.mock('../src/services/mail.service.js', () => ({ sendOtpEmail: vi.fn() }));
vi.stubEnv('OTP_SECRET', 'test-secret-for-vitest');

const IP = '10.0.0.1'; // trust proxy = 1, so X-Forwarded-For sets the client IP the limiter sees
const good = { fullName: 'Ali Khan', email: 'ali@uog.edu.pk', password: 'secret123' };
const register = (body, ip = IP) =>
  request(app).post('/api/auth/register').set('X-Forwarded-For', ip).send(body);
const users = () => prisma.userAccount.findMany();

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

let uog;
beforeEach(async () => {
  await resetDb();
  vi.clearAllMocks();
  sendOtpEmail.mockResolvedValue(undefined);
  registerLimiter.resetKey(ipKeyGenerator(IP));
  uog = await prisma.university.create({
    data: { name: 'University of Gujrat', domains: { create: { domain: 'uog.edu.pk' } } },
  });
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('register: success', () => {
  test('creates an UNVERIFIED account, sets the university from the domain, returns no secrets', async () => {
    const res = await register(good);
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'ali@uog.edu.pk', status: 'UNVERIFIED' });
    expect(res.body.data.alreadyPending).toBe(false); // a brand new account
    expect(JSON.stringify(res.body.data)).not.toMatch(/password|hash|code/i);

    const [user] = await users();
    expect(user.universityId).toBe(uog.id);
    expect(user.isVerified).toBe(false);
    expect(user.role).toBe('STUDENT');
  });

  test('email is trimmed and lower-cased; two spellings are one account', async () => {
    await register({ ...good, email: '  Ali@UOG.edu.pk ' });
    const [user] = await users();
    expect(user.email).toBe('ali@uog.edu.pk');

    await register({ ...good, email: 'ali@uog.edu.pk', fullName: 'Ali Again' });
    expect(await users()).toHaveLength(1);
  });

  test('password is stored as a bcrypt hash with cost 12', async () => {
    await register(good);
    const [user] = await users();
    expect(user.passwordHash).not.toBe(good.password);
    expect(user.passwordHash.startsWith('$2')).toBe(true);
    expect(user.passwordHash).toContain('$12$');
    expect(await bcrypt.compare(good.password, user.passwordHash)).toBe(true);
  });
});

describe('register: OTP', () => {
  test('only the hash is stored, it matches the emailed code, and it expires in 10 minutes', async () => {
    await register(good);
    const code = sendOtpEmail.mock.calls[0][1];
    expect(code).toMatch(/^\d{6}$/);

    const [otp] = await prisma.otpCode.findMany();
    expect(otp.codeHash).toBe(hashOtp(code));
    expect(otp.codeHash).not.toContain(code);
    expect(otp.purpose).toBe('VERIFY_EMAIL');
    expect(otp.attempts).toBe(0);
    const minutes = (otp.expiresAt.getTime() - otp.createdAt.getTime()) / 60000;
    expect(Math.round(minutes)).toBe(OTP_EXPIRY_MINUTES);

    const [user] = await users();
    expect(otp.universityId).toBe(user.universityId); // same university as the user (composite FK)
  });
});

describe('register: domain rules (nothing saved on failure)', () => {
  test('personal email gives 422 PERSONAL_EMAIL', async () => {
    const res = await register({ ...good, email: 'x@gmail.com' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PERSONAL_EMAIL');
    expect(await users()).toHaveLength(0);
    expect(sendOtpEmail).not.toHaveBeenCalled();
  });

  test('unknown domain gives 422 DOMAIN_NOT_APPROVED', async () => {
    const res = await register({ ...good, email: 'x@unknown.edu' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('DOMAIN_NOT_APPROVED');
    expect(await users()).toHaveLength(0);
  });

  test('a sub-domain is not guessed: mail.uog.edu.pk is not approved', async () => {
    const res = await register({ ...good, email: 'x@mail.uog.edu.pk' });
    expect(res.body.error.code).toBe('DOMAIN_NOT_APPROVED');
  });

  test('with two universities, each student gets the university of their own domain', async () => {
    const other = await prisma.university.create({
      data: { name: 'Test University', domains: { create: { domain: 'test.unispace.example' } } },
    });
    expect((await register(good)).status).toBe(201);
    expect((await register({ ...good, email: 'sara@test.unispace.example' })).status).toBe(201);

    const byEmail = Object.fromEntries((await users()).map((u) => [u.email, u.universityId]));
    expect(byEmail).toEqual({ 'ali@uog.edu.pk': uog.id, 'sara@test.unispace.example': other.id });
    for (const otp of await prisma.otpCode.findMany({ include: { user: true } })) {
      expect(otp.universityId).toBe(otp.user.universityId);
    }
  });

  test('inactive domain gives 422 UNIVERSITY_INACTIVE', async () => {
    await prisma.universityDomain.update({
      where: { domain: 'uog.edu.pk' },
      data: { isActive: false },
    });
    const res = await register(good);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('UNIVERSITY_INACTIVE');
    expect(await users()).toHaveLength(0);
  });

  test('inactive university gives 422 UNIVERSITY_INACTIVE', async () => {
    await prisma.university.update({ where: { id: uog.id }, data: { isActive: false } });
    const res = await register(good);
    expect(res.body.error.code).toBe('UNIVERSITY_INACTIVE');
    expect(await users()).toHaveLength(0);
  });
});

describe('register: validation (400 with fields)', () => {
  test.each([
    ['too short', 'a1', 'password'],
    ['no digit', 'onlyletters', 'password'],
    ['no letter', '12345678', 'password'],
    ['over 72 characters', 'a1' + 'x'.repeat(71), 'password'],
  ])('weak password (%s)', async (_label, password, field) => {
    const res = await register({ ...good, password });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields[field]).toBeTruthy();
    expect(await users()).toHaveLength(0);
  });

  test('bad email format and missing name', async () => {
    const res = await register({ email: 'not-an-email', password: good.password });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.email).toBeTruthy();
    expect(res.body.error.fields.fullName).toBeTruthy();
  });

  test('empty body does not crash', async () => {
    const res = await request(app).post('/api/auth/register').set('X-Forwarded-For', IP);
    expect(res.status).toBe(400);
  });
});

describe('register: duplicates', () => {
  test('verified account gives 409 EMAIL_EXISTS and is not changed', async () => {
    await register(good);
    await prisma.userAccount.updateMany({ data: { isVerified: true, status: 'ACTIVE' } });
    const before = (await users())[0];

    const res = await register({ ...good, fullName: 'Someone Else', password: 'other1234' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
    const after = (await users())[0];
    expect(after.fullName).toBe(before.fullName);
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  test('unverified account keeps its name and password: one row, same 201, new OTP, old OTP retired', async () => {
    await register(good);
    const first = (await users())[0];

    const res = await register({ ...good, fullName: 'New Name', password: 'newpass123' });
    expect(res.status).toBe(201);
    expect(res.body.data.alreadyPending).toBe(true); // lets the page explain the password stays
    expect(res.body.data.user).toMatchObject({
      id: first.id,
      email: 'ali@uog.edu.pk',
      status: 'UNVERIFIED',
    });
    const all = await users();
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(first.id);
    expect(all[0].fullName).toBe(good.fullName); // not replaced
    expect(all[0].passwordHash).toBe(first.passwordHash); // not replaced
    expect(all[0].universityId).toBe(uog.id);

    const otps = await prisma.otpCode.findMany({ orderBy: { createdAt: 'asc' } });
    expect(otps).toHaveLength(2);
    expect(otps[0].usedAt).not.toBeNull(); // old code superseded
    expect(otps[1].usedAt).toBeNull();
    expect(otps[1].codeHash).toBe(hashOtp(sendOtpEmail.mock.calls[1][1]));
    expect(sendOtpEmail).toHaveBeenCalledTimes(2); // a new code was emailed
  });

  test('re-register with a different password, then verify: the ORIGINAL password is the one stored', async () => {
    await prisma.setting.create({ data: { key: 'welcome_bonus', value: '2' } });
    await register(good);
    await register({ ...good, fullName: 'Attacker', password: 'attacker123' });

    const code = sendOtpEmail.mock.calls[1][1]; // the newest code, emailed to the real owner
    const verified = await request(app)
      .post('/api/auth/verify-otp')
      .set('X-Forwarded-For', IP)
      .send({ email: good.email, code });
    expect(verified.status).toBe(200);

    const [user] = await users();
    expect(user.status).toBe('ACTIVE');
    expect(user.fullName).toBe(good.fullName);
    expect(await bcrypt.compare(good.password, user.passwordHash)).toBe(true);
    expect(await bcrypt.compare('attacker123', user.passwordHash)).toBe(false);
  });

  test('two parallel registers of one new email never give a 500', async () => {
    const [a, b] = await Promise.all([register(good), register({ ...good, fullName: 'Twin' })]);
    expect([a.status, b.status].every((s) => s === 201)).toBe(true);
    expect(await users()).toHaveLength(1);
    const active = await prisma.otpCode.count({ where: { usedAt: null } });
    expect(active).toBe(1); // exactly one live code, the last one emailed
  });
});

describe('register: email is sent after commit', () => {
  test('the account is already saved when the mail function runs', async () => {
    let seenUsers = -1;
    sendOtpEmail.mockImplementationOnce(async () => {
      seenUsers = (await users()).length;
    });
    await register(good);
    expect(seenUsers).toBe(1);
    expect(sendOtpEmail).toHaveBeenCalledTimes(1);
  });

  test('the mail function is not called when registration fails (validation, domain, verified duplicate)', async () => {
    await register({ ...good, password: 'short' });
    await register({ ...good, email: 'x@unknown.edu' });
    expect(sendOtpEmail).not.toHaveBeenCalled();

    await register(good);
    await prisma.userAccount.updateMany({ data: { isVerified: true, status: 'ACTIVE' } });
    sendOtpEmail.mockClear();
    expect((await register(good)).status).toBe(409);
    expect(sendOtpEmail).not.toHaveBeenCalled();
    expect(await prisma.otpCode.count()).toBe(1);
  });

  test('mail failure gives 502 EMAIL_SEND_FAILED, is logged, and the account stays saved', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    sendOtpEmail.mockRejectedValueOnce(new Error('SMTP down'));

    const res = await register(good);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('EMAIL_SEND_FAILED');
    expect(log).toHaveBeenCalled();
    expect(await users()).toHaveLength(1);
    expect(await prisma.otpCode.count()).toBe(1);
    log.mockRestore();
  });
});

describe('register: rate limit', () => {
  test('the 11th request from one IP gives 429 RATE_LIMITED; another IP is not affected', async () => {
    // Invalid bodies still count toward the limit, and cost no bcrypt time.
    for (let i = 0; i < 10; i++) {
      expect((await register({}, IP)).status).toBe(400);
    }
    const blocked = await register({}, IP);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    expect((await register({}, '10.0.0.2')).status).toBe(400);
    registerLimiter.resetKey(ipKeyGenerator('10.0.0.2'));
  });
});
