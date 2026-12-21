// UC-03 task 3: /api/catalog (search and find-or-create for skills and courses).
// Sessions are made by signing an access token directly, so no login or email is involved.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { CATALOG_CREATE_RATE_LIMIT, CATALOG_SEARCH_LIMIT } from '../src/constants.js';
import { catalogCreateLimiter } from '../src/middlewares/rateLimit.middleware.js';
import { signAccessToken } from '../src/utils/session.js';

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "skill", "course", "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

let uog, other, ali, sara, admin;
const cookieFor = (user) => [`access=${signAccessToken(user)}`];
const as = (user) => ({
  get: (path) => request(app).get(path).set('Cookie', cookieFor(user)),
  post: (path, body) => request(app).post(path).set('Cookie', cookieFor(user)).send(body),
});

const makeUser = (email, universityId, role = 'STUDENT') =>
  prisma.userAccount.create({
    data: {
      email,
      fullName: email,
      passwordHash: 'x',
      universityId,
      role,
      isVerified: true,
      status: 'ACTIVE',
    },
  });

beforeEach(async () => {
  await resetDb();
  uog = await prisma.university.create({ data: { name: 'University of Gujrat' } });
  other = await prisma.university.create({ data: { name: 'Other University' } });
  ali = await makeUser('ali@uog.edu.pk', uog.id);
  sara = await makeUser('sara@other.edu.pk', other.id);
  admin = await makeUser('admin@unispace.pk', null, 'ADMIN');
  for (const user of [ali, sara, admin]) catalogCreateLimiter.resetKey(user.id);
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('access', () => {
  test.each([
    ['get', '/api/catalog/skills'],
    ['get', '/api/catalog/courses'],
    ['post', '/api/catalog/skills'],
    ['post', '/api/catalog/courses'],
  ])('%s %s without a cookie is 401', async (method, path) => {
    const res = await request(app)[method](path).send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test.each([
    ['get', '/api/catalog/skills'],
    ['get', '/api/catalog/courses'],
    ['post', '/api/catalog/skills'],
    ['post', '/api/catalog/courses'],
  ])('%s %s as the admin is 403', async (method, path) => {
    const res = await as(admin)[method](path, { name: 'Python', code: 'CS-101' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('skills: find or create', () => {
  test('creates a skill, stores who made it, and returns 201', async () => {
    const res = await as(ali).post('/api/catalog/skills', { name: 'Python' });
    expect(res.status).toBe(201);
    expect(res.body.data.skill).toMatchObject({ name: 'Python' });
    const row = await prisma.skill.findUnique({ where: { id: res.body.data.skill.id } });
    expect(row.normalizedName).toBe('python');
    expect(row.createdById).toBe(ali.id);
    expect(row.createdAt).toBeInstanceOf(Date);
  });

  test('c++ returns the existing C++ (200) and creates no second row', async () => {
    const first = await as(ali).post('/api/catalog/skills', { name: 'C++' });
    const second = await as(ali).post('/api/catalog/skills', { name: '  c++ ' });
    expect(second.status).toBe(200);
    expect(second.body.data.skill).toEqual(first.body.data.skill);
    expect(second.body.data.skill.name).toBe('C++');
    expect(await prisma.skill.count()).toBe(1);
  });

  test('trims and collapses spaces before storing and comparing', async () => {
    const first = await as(ali).post('/api/catalog/skills', { name: '  Data    Analysis ' });
    expect(first.body.data.skill.name).toBe('Data Analysis');
    const second = await as(ali).post('/api/catalog/skills', { name: 'DATA ANALYSIS' });
    expect(second.body.data.skill.id).toBe(first.body.data.skill.id);
  });

  test('skills are global: a student of another university gets the same row', async () => {
    const first = await as(ali).post('/api/catalog/skills', { name: 'Figma' });
    const second = await as(sara).post('/api/catalog/skills', { name: 'figma' });
    expect(second.status).toBe(200);
    expect(second.body.data.skill.id).toBe(first.body.data.skill.id);
    expect(await prisma.skill.count()).toBe(1);
  });

  test('two parallel adds of one name give one row and no 500', async () => {
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => as(ali).post('/api/catalog/skills', { name: 'Rust' })),
    );
    expect(results.every((res) => [200, 201].includes(res.status))).toBe(true);
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(new Set(results.map((res) => res.body.data.skill.id)).size).toBe(1);
    expect(await prisma.skill.count()).toBe(1);
  });
});

describe('skill name rules', () => {
  test.each(['C++', 'C#', 'Node.js', 'UI-UX Design', 'Ab', 'x'.repeat(50)])(
    '%s is accepted',
    async (name) => {
      const res = await as(ali).post('/api/catalog/skills', { name });
      expect(res.status).toBe(201);
    },
  );

  test.each([
    ['one character', 'a'],
    ['51 characters', 'x'.repeat(51)],
    ['a tag', 'Math<script>'],
    ['a semicolon', 'a;b'],
    ['an emoji', 'Java😀'],
    ['an ampersand (allowed in course names only)', 'R & D'],
    ['spaces only', '    '],
  ])('%s is refused with 400 on name', async (_label, name) => {
    const res = await as(ali).post('/api/catalog/skills', { name });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.name).toBeTruthy();
    expect(await prisma.skill.count()).toBe(0);
  });

  test('a missing or non-text name is 400', async () => {
    expect((await as(ali).post('/api/catalog/skills', {})).status).toBe(400);
    expect((await as(ali).post('/api/catalog/skills', { name: 42 })).status).toBe(400);
  });
});

describe('courses: find or create and isolation', () => {
  test('creates a course in the token university and stores who made it', async () => {
    const res = await as(ali).post('/api/catalog/courses', {
      code: 'CS-301',
      name: 'Database Systems',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.course).toMatchObject({ code: 'CS-301', name: 'Database Systems' });
    const row = await prisma.course.findUnique({ where: { id: res.body.data.course.id } });
    expect(row.universityId).toBe(uog.id);
    expect(row.normalizedCode).toBe('cs301');
    expect(row.createdById).toBe(ali.id);
  });

  test('CS 301 after CS-301 returns the existing course and creates no row', async () => {
    const first = await as(ali).post('/api/catalog/courses', { code: 'CS-301', name: 'Databases' });
    const second = await as(ali).post('/api/catalog/courses', {
      code: ' cs   301 ',
      name: 'Another name',
    });
    expect(second.status).toBe(200);
    expect(second.body.data.course).toEqual(first.body.data.course);
    expect(await prisma.course.count()).toBe(1);
  });

  test('the same code in two universities makes two courses', async () => {
    const a = await as(ali).post('/api/catalog/courses', { code: 'CS-301', name: 'Databases' });
    const b = await as(sara).post('/api/catalog/courses', { code: 'CS-301', name: 'Databases' });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.data.course.id).not.toBe(b.body.data.course.id);
    expect(await prisma.course.count()).toBe(2);
  });

  test('a universityId in the body is ignored', async () => {
    const res = await as(ali).post('/api/catalog/courses', {
      code: 'MT-101',
      name: 'Calculus',
      universityId: other.id,
    });
    expect(res.status).toBe(201);
    const row = await prisma.course.findUnique({ where: { id: res.body.data.course.id } });
    expect(row.universityId).toBe(uog.id);
  });

  test('each student lists only the courses of their own university', async () => {
    await as(ali).post('/api/catalog/courses', { code: 'CS-101', name: 'Programming' });
    await as(sara).post('/api/catalog/courses', { code: 'EE-101', name: 'Circuits' });
    const forAli = await as(ali).get('/api/catalog/courses');
    const forSara = await as(sara).get('/api/catalog/courses');
    expect(forAli.body.data.courses.map((c) => c.code)).toEqual(['CS-101']);
    expect(forSara.body.data.courses.map((c) => c.code)).toEqual(['EE-101']);
  });

  test('a universityId in the query does not widen the search', async () => {
    await as(sara).post('/api/catalog/courses', { code: 'EE-101', name: 'Circuits' });
    const res = await as(ali).get(`/api/catalog/courses?universityId=${other.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.courses).toEqual([]);
  });
});

describe('course code and name rules', () => {
  test.each([
    ['CS-301', 'Database Systems'],
    ['CS 301', 'C++ & C# (Intro), Part 2.0'],
    ['AB', 'Ab'],
    ['A'.repeat(20), 'N'.repeat(100)],
  ])('%s / %s is accepted', async (code, name) => {
    const res = await as(ali).post('/api/catalog/courses', { code, name });
    expect(res.status).toBe(201);
  });

  test.each([
    ['one character', 'C'],
    ['21 characters', 'A'.repeat(21)],
    ['a dot (not allowed in codes)', 'CS.301'],
    ['a plus', 'CS+301'],
    ['a tag', 'CS<3>'],
    ['an emoji', 'CS😀1'],
  ])('code with %s is refused with 400 on code', async (_label, code) => {
    const res = await as(ali).post('/api/catalog/courses', { code, name: 'Database Systems' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.code).toBeTruthy();
    expect(res.body.error.fields.name).toBeUndefined();
    expect(await prisma.course.count()).toBe(0);
  });

  test.each([
    ['one character', 'D'],
    ['101 characters', 'N'.repeat(101)],
    ['a semicolon', 'Databases; drop'],
    ['a tag', 'Math<script>'],
    ['a slash', 'Maths/Physics'],
    ['an emoji', 'Databases😀'],
  ])('name with %s is refused with 400 on name', async (_label, name) => {
    const res = await as(ali).post('/api/catalog/courses', { code: 'CS-301', name });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.name).toBeTruthy();
    expect(res.body.error.fields.code).toBeUndefined();
    expect(await prisma.course.count()).toBe(0);
  });

  test('both fields wrong report both field errors', async () => {
    const res = await as(ali).post('/api/catalog/courses', { code: 'C', name: 'D' });
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['code', 'name']);
  });
});

describe('search', () => {
  beforeEach(async () => {
    for (const name of ['Python', 'JavaScript', 'Java', 'Photoshop']) {
      await as(ali).post('/api/catalog/skills', { name });
    }
    await as(ali).post('/api/catalog/courses', { code: 'CS-301', name: 'Database Systems' });
    await as(ali).post('/api/catalog/courses', { code: 'CS-201', name: 'Data Structures' });
    await as(ali).post('/api/catalog/courses', { code: 'MT-101', name: 'Calculus' });
  });

  test('skills: no q lists them sorted by name', async () => {
    const res = await as(ali).get('/api/catalog/skills');
    expect(res.body.data.skills.map((s) => s.name)).toEqual([
      'Java',
      'JavaScript',
      'Photoshop',
      'Python',
    ]);
  });

  test('skills: q matches part of the name, ignoring case', async () => {
    const res = await as(ali).get('/api/catalog/skills?q=%20JAVA%20');
    expect(res.body.data.skills.map((s) => s.name)).toEqual(['Java', 'JavaScript']);
  });

  test('skills: a percent sign in q is text, not a wildcard', async () => {
    const percent = await as(ali).get('/api/catalog/skills?q=%25');
    expect(percent.body.data.skills).toEqual([]);
    const underscore = await as(ali).get('/api/catalog/skills?q=_ava');
    expect(underscore.body.data.skills).toEqual([]);
    const course = await as(ali).get('/api/catalog/courses?q=%25');
    expect(course.body.data.courses).toEqual([]);
  });

  test('courses: q matches the name or the code, ignoring spaces and hyphens', async () => {
    const byName = await as(ali).get('/api/catalog/courses?q=data');
    expect(byName.body.data.courses.map((c) => c.code)).toEqual(['CS-201', 'CS-301']);
    const byCode = await as(ali).get('/api/catalog/courses?q=cs%20301');
    expect(byCode.body.data.courses.map((c) => c.code)).toEqual(['CS-301']);
    const byCompact = await as(ali).get('/api/catalog/courses?q=cs301');
    expect(byCompact.body.data.courses.map((c) => c.code)).toEqual(['CS-301']);
  });

  test('courses: a q of only hyphens does not match everything by code', async () => {
    const res = await as(ali).get('/api/catalog/courses?q=---');
    expect(res.body.data.courses).toEqual([]);
  });

  test('returns at most 20 results', async () => {
    await prisma.skill.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        name: `Extra ${i}`,
        normalizedName: `extra ${i}`,
      })),
    });
    const res = await as(ali).get('/api/catalog/skills');
    expect(res.body.data.skills).toHaveLength(CATALOG_SEARCH_LIMIT);
  });

  test('a q over 50 characters is 400', async () => {
    const res = await as(ali).get(`/api/catalog/skills?q=${'x'.repeat(51)}`);
    expect(res.status).toBe(400);
    expect(res.body.error.fields.q).toBeTruthy();
  });
});

describe('rate limit', () => {
  test('the 21st create in an hour is 429, and skills and courses share the counter', async () => {
    for (let i = 0; i < CATALOG_CREATE_RATE_LIMIT.max; i += 1) {
      const res = await as(ali).post('/api/catalog/skills', { name: `Skill ${i}` });
      expect(res.status).toBe(201);
    }
    const blocked = await as(ali).post('/api/catalog/skills', { name: 'One more' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    // The counter is shared by skills and courses.
    const course = await as(ali).post('/api/catalog/courses', { code: 'CS-101', name: 'Intro' });
    expect(course.status).toBe(429);
    // Another student has their own counter, and searching is never limited.
    expect((await as(sara).post('/api/catalog/skills', { name: 'One more' })).status).toBe(201);
    expect((await as(ali).get('/api/catalog/skills')).status).toBe(200);
  });

  test('a refused name does not use up the limit', async () => {
    for (let i = 0; i < CATALOG_CREATE_RATE_LIMIT.max + 2; i += 1) {
      expect((await as(ali).post('/api/catalog/skills', { name: '<bad>' })).status).toBe(400);
    }
    expect((await as(ali).post('/api/catalog/skills', { name: 'Good' })).status).toBe(201);
  });
});
