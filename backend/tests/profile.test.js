// UC-03 task 4: GET and PUT /api/profile/me, the completeness rule, the percentage and missingFor.
// Sessions are made by signing an access token directly, so no login or email is involved.
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/db/index.js';
import { PROFILE_LIMITS } from '../src/constants.js';
import { missingFor } from '../src/services/profile.service.js';
import { signAccessToken } from '../src/utils/session.js';

// R2 is never called in tests. Every picture here "exists" and is a valid 1 MB PNG; picture.test.js covers the rest.
vi.mock('../src/services/storage.service.js', () => ({
  signUpload: vi.fn(),
  signDownload: vi.fn(async () => 'https://r2.test/signed'),
  headObject: vi.fn(async () => ({ contentType: 'image/png', sizeBytes: 1024 * 1024 })),
  deleteObject: vi.fn(async () => {}),
}));
const pictureKeyOf = (user) => `profiles/${user.id}/11111111-1111-4111-8111-111111111111.png`;

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "skill", "course", "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

let uog, other, ali, sara, admin;
let python, java, sql; // global skills
let cs301, cs101, foreignCourse; // two UoG courses and one course of the other university
const cookieFor = (user) => [`access=${signAccessToken(user)}`];
const as = (user) => ({
  get: (path) => request(app).get(path).set('Cookie', cookieFor(user)),
  put: (path, body) => request(app).put(path).set('Cookie', cookieFor(user)).send(body),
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

// The five items that make a profile complete.
const requiredBody = () => ({
  department: 'Computer Science',
  degreeProgram: 'BS Software Engineering',
  semester: 6,
  courseIds: [cs301.id],
  offeredSkillIds: [python.id],
});

beforeEach(async () => {
  await resetDb();
  uog = await prisma.university.create({ data: { name: 'University of Gujrat' } });
  other = await prisma.university.create({ data: { name: 'Other University' } });
  ali = await makeUser('ali@uog.edu.pk', uog.id);
  sara = await makeUser('sara@other.edu.pk', other.id);
  admin = await makeUser('admin@unispace.pk', null, 'ADMIN');
  [python, java, sql] = await Promise.all(
    ['Python', 'Java', 'SQL'].map((name) =>
      prisma.skill.create({ data: { name, normalizedName: name.toLowerCase() } }),
    ),
  );
  cs301 = await prisma.course.create({
    data: {
      universityId: uog.id,
      code: 'CS-301',
      name: 'Database Systems',
      normalizedCode: 'cs301',
    },
  });
  cs101 = await prisma.course.create({
    data: { universityId: uog.id, code: 'CS-101', name: 'Programming', normalizedCode: 'cs101' },
  });
  foreignCourse = await prisma.course.create({
    data: { universityId: other.id, code: 'EE-200', name: 'Circuits', normalizedCode: 'ee200' },
  });
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('access', () => {
  test.each([['get'], ['put']])('%s without a cookie is 401', async (method) => {
    const res = await request(app)[method]('/api/profile/me').send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test.each([['get'], ['put']])('%s as the admin is 403', async (method) => {
    const res = await as(admin)[method]('/api/profile/me', {});
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('GET before any save', () => {
  test('returns the empty shape, not complete, 0 percent and what is missing', async () => {
    const res = await as(ali).get('/api/profile/me');
    expect(res.status).toBe(200);
    expect(res.body.data.isComplete).toBe(false);
    expect(res.body.data.completionPercent).toBe(0);
    expect(res.body.data.profile).toMatchObject({
      department: null,
      semester: null,
      interests: [],
      offeredSkills: [],
      courses: [],
      availability: [],
      pictureKey: null,
      pictureUrl: null,
    });
    expect(res.body.data.missing).toEqual({
      PROFILE: ['department', 'degreeProgram', 'semester', 'courses', 'skillsOffered'],
      TUTORING_GIG: ['courses', 'availability'],
      FREELANCE_GIG: ['skillsOffered'],
      BARTER: ['skillsOffered'],
    });
    expect(await prisma.profile.count()).toBe(0); // reading creates nothing
  });
});

describe('completeness rule', () => {
  test('the five required items make the profile complete', async () => {
    const res = await as(ali).put('/api/profile/me', requiredBody());
    expect(res.status).toBe(200);
    expect(res.body.data.isComplete).toBe(true);
    expect(res.body.data.missing.PROFILE).toEqual([]);
    expect((await prisma.profile.findUnique({ where: { userId: ali.id } })).isComplete).toBe(true);
  });

  test.each([
    ['department', { department: undefined }],
    ['degreeProgram', { degreeProgram: '' }],
    ['semester', { semester: null }],
    ['courses', { courseIds: [] }],
    ['skillsOffered', { offeredSkillIds: [] }],
  ])('without %s it stays incomplete', async (item, change) => {
    const res = await as(ali).put('/api/profile/me', { ...requiredBody(), ...change });
    expect(res.status).toBe(200);
    expect(res.body.data.isComplete).toBe(false);
    expect(res.body.data.missing.PROFILE).toEqual([item]);
  });

  test('optional items alone never make it complete', async () => {
    const res = await as(ali).put('/api/profile/me', {
      bio: 'Hello',
      interests: ['chess'],
      strengths: ['maths'],
      teachingApproach: 'Examples first',
      wantedSkillIds: [java.id],
      availability: [{ day: 1, start: '16:00', end: '18:00' }],
      pictureKey: pictureKeyOf(ali),
    });
    expect(res.body.data.isComplete).toBe(false);
  });

  test('removing the last offered skill and saving makes it false again', async () => {
    await as(ali).put('/api/profile/me', requiredBody());
    const res = await as(ali).put('/api/profile/me', { ...requiredBody(), offeredSkillIds: [] });
    expect(res.body.data.isComplete).toBe(false);
    expect((await prisma.profile.findUnique({ where: { userId: ali.id } })).isComplete).toBe(false);
  });
});

describe('completion percent', () => {
  test('counts the filled items out of 12', async () => {
    // 5 required items filled = 5 of 12 = 42%
    let res = await as(ali).put('/api/profile/me', requiredBody());
    expect(res.body.data.completionPercent).toBe(42);
    // plus bio, interests, availability, wanted skills = 9 of 12 = 75%
    res = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      bio: 'Hi',
      interests: ['chess'],
      availability: [{ day: 2, start: '10:00', end: '11:00' }],
      wantedSkillIds: [java.id],
    });
    expect(res.body.data.completionPercent).toBe(75);
    // all 12 = 100%
    res = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      bio: 'Hi',
      interests: ['chess'],
      strengths: ['maths'],
      teachingApproach: 'Examples',
      availability: [{ day: 2, start: '10:00', end: '11:00' }],
      wantedSkillIds: [java.id],
      pictureKey: pictureKeyOf(ali),
    });
    expect(res.body.data.completionPercent).toBe(100);
  });
});

describe('missingFor', () => {
  const view = (changes = {}) => ({
    department: null,
    degreeProgram: null,
    semester: null,
    bio: null,
    interests: [],
    strengths: [],
    teachingApproach: null,
    pictureKey: null,
    offeredSkills: [],
    wantedSkills: [],
    courses: [],
    availability: [],
    ...changes,
  });

  test('TUTORING_GIG lists courses and availability', () => {
    expect(missingFor(view(), 'TUTORING_GIG')).toEqual(['courses', 'availability']);
    expect(missingFor(view({ courses: [{}] }), 'TUTORING_GIG')).toEqual(['availability']);
    expect(missingFor(view({ availability: [{}] }), 'TUTORING_GIG')).toEqual(['courses']);
  });

  test('FREELANCE_GIG and BARTER list offered skills', () => {
    expect(missingFor(view(), 'FREELANCE_GIG')).toEqual(['skillsOffered']);
    expect(missingFor(view(), 'BARTER')).toEqual(['skillsOffered']);
  });

  test('a full profile and a missing profile', () => {
    const full = view({ courses: [{}], availability: [{}], offeredSkills: [{}] });
    for (const feature of ['TUTORING_GIG', 'FREELANCE_GIG', 'BARTER'])
      expect(missingFor(full, feature)).toEqual([]);
    expect(missingFor(null, 'BARTER')).toEqual(['skillsOffered']);
  });

  test('an unknown feature is a programming error', () => {
    expect(() => missingFor(view(), 'NOPE')).toThrow();
  });
});

describe('saving and replacing', () => {
  const fullBody = () => ({
    ...requiredBody(),
    bio: '  Loves databases ',
    interests: ['chess', 'hiking'],
    strengths: ['SQL'],
    teachingApproach: 'Examples first',
    wantedSkillIds: [java.id],
    courseIds: [cs301.id, cs101.id],
    availability: [
      { day: 3, start: '16:00', end: '17:00' },
      { day: 1, start: '09:30', end: '11:00' },
    ],
  });

  test('stores everything and GET returns it in a stable order', async () => {
    const put = await as(ali).put('/api/profile/me', fullBody());
    expect(put.status).toBe(200);
    const res = await as(ali).get('/api/profile/me');
    expect(res.body.data).toEqual(put.body.data);
    expect(res.body.data.profile).toMatchObject({
      department: 'Computer Science',
      degreeProgram: 'BS Software Engineering',
      semester: 6,
      bio: 'Loves databases', // trimmed
      interests: ['chess', 'hiking'],
      strengths: ['SQL'],
      teachingApproach: 'Examples first',
      offeredSkills: [{ id: python.id, name: 'Python' }],
      wantedSkills: [{ id: java.id, name: 'Java' }],
      courses: [
        { id: cs101.id, code: 'CS-101', name: 'Programming' },
        { id: cs301.id, code: 'CS-301', name: 'Database Systems' },
      ],
      availability: [
        { day: 1, start: '09:30', end: '11:00' },
        { day: 3, start: '16:00', end: '17:00' },
      ],
    });
  });

  test('the same PUT twice leaves the same result and no duplicate rows', async () => {
    const first = await as(ali).put('/api/profile/me', fullBody());
    const second = await as(ali).put('/api/profile/me', fullBody());
    expect(second.body.data).toEqual(first.body.data);
    expect(await prisma.profile.count()).toBe(1);
    expect(await prisma.userSkill.count()).toBe(2);
    expect(await prisma.userCourse.count()).toBe(2);
    expect(await prisma.availability.count()).toBe(2);
  });

  test('removed skills, courses and slots disappear; a missing field is cleared', async () => {
    await as(ali).put('/api/profile/me', fullBody());
    const res = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      availability: [{ day: 5, start: '08:00', end: '08:30' }],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.profile).toMatchObject({
      bio: null,
      interests: [],
      wantedSkills: [],
      availability: [{ day: 5, start: '08:00', end: '08:30' }],
    });
    expect(res.body.data.profile.courses).toHaveLength(1);
    expect(await prisma.userSkill.count()).toBe(1);
    expect(await prisma.availability.count()).toBe(1);
  });

  test("one student's save never touches another student's rows", async () => {
    const saraSkill = await prisma.skill.create({ data: { name: 'Go', normalizedName: 'go' } });
    await as(sara).put('/api/profile/me', {
      department: 'EE',
      offeredSkillIds: [saraSkill.id],
      courseIds: [foreignCourse.id],
    });
    await as(ali).put('/api/profile/me', fullBody());
    const saras = await as(sara).get('/api/profile/me');
    expect(saras.body.data.profile.offeredSkills).toEqual([{ id: saraSkill.id, name: 'Go' }]);
    expect(saras.body.data.profile.courses).toHaveLength(1);
  });

  test('two parallel saves (also the very first ones) both succeed and leave one consistent set', async () => {
    const a = { ...requiredBody(), department: 'Alpha', offeredSkillIds: [python.id, java.id] };
    const b = { ...requiredBody(), department: 'Beta', offeredSkillIds: [sql.id] };
    const [resA, resB] = await Promise.all([
      as(ali).put('/api/profile/me', a),
      as(ali).put('/api/profile/me', b),
    ]);
    expect([resA.status, resB.status]).toEqual([200, 200]);
    expect(await prisma.profile.count()).toBe(1);

    // The winner is whichever saved last, but the rows must all belong to the same body.
    const { profile } = (await as(ali).get('/api/profile/me')).body.data;
    const expectedCount = profile.department === 'Alpha' ? 2 : 1;
    expect(['Alpha', 'Beta']).toContain(profile.department);
    expect(profile.offeredSkills).toHaveLength(expectedCount);
  });
});

describe('isolation', () => {
  test('a course of another university is the same 404 as a missing course, and nothing is saved', async () => {
    const foreign = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      courseIds: [foreignCourse.id],
    });
    const missing = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      courseIds: ['0b9d4c1e-6b1a-4f0e-9c2e-3f6a1d2e4b5c'],
    });
    expect(foreign.status).toBe(404);
    expect(foreign.body.error.code).toBe('NOT_FOUND');
    expect(foreign.body).toEqual(missing.body);
    expect(await prisma.profile.count()).toBe(0);
    expect(await prisma.userCourse.count()).toBe(0);
  });

  test('a missing skill id is 404 and the existing profile is unchanged', async () => {
    await as(ali).put('/api/profile/me', requiredBody());
    const res = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      department: 'Changed',
      offeredSkillIds: ['0b9d4c1e-6b1a-4f0e-9c2e-3f6a1d2e4b5c'],
    });
    expect(res.status).toBe(404);
    const { profile } = (await as(ali).get('/api/profile/me')).body.data;
    expect(profile.department).toBe('Computer Science');
    expect(profile.offeredSkills).toHaveLength(1);
  });

  test('a universityId or userId in the body is ignored', async () => {
    const res = await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      universityId: other.id,
      userId: sara.id,
    });
    expect(res.status).toBe(200);
    const row = await prisma.profile.findUnique({ where: { userId: ali.id } });
    expect(row.universityId).toBe(uog.id);
    expect(await prisma.profile.count({ where: { userId: sara.id } })).toBe(0);
  });

  test("a student never sees another student's profile through GET", async () => {
    await as(ali).put('/api/profile/me', requiredBody());
    const res = await as(sara).get('/api/profile/me');
    expect(res.body.data.profile.department).toBeNull();
  });
});

describe('field validation (400, nothing saved)', () => {
  const bad = async (changes, field) => {
    const res = await as(ali).put('/api/profile/me', { ...requiredBody(), ...changes });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty(field);
    expect(await prisma.profile.count()).toBe(0);
  };

  test.each([[0], [13], [2.5], ['six']])('semester %s is refused', (semester) =>
    bad({ semester }, 'semester'),
  );
  test('too short or too long text is refused', async () => {
    await bad({ department: 'A' }, 'department');
    await bad({ degreeProgram: 'x'.repeat(PROFILE_LIMITS.textMax + 1) }, 'degreeProgram');
    await bad({ bio: 'x'.repeat(PROFILE_LIMITS.bioMax + 1) }, 'bio');
    await bad(
      { teachingApproach: 'x'.repeat(PROFILE_LIMITS.teachingApproachMax + 1) },
      'teachingApproach',
    );
  });
  test('list limits are refused', async () => {
    await bad({ interests: Array(PROFILE_LIMITS.listMaxItems + 1).fill('a') }, 'interests');
    await bad({ strengths: ['x'.repeat(PROFILE_LIMITS.listItemMax + 1)] }, 'strengths');
    await bad({ interests: [''] }, 'interests');
    await bad({ courseIds: ['not-a-uuid'] }, 'courseIds');
    await bad({ offeredSkillIds: [python.id, python.id] }, 'offeredSkillIds');
  });
  test('the same skill offered and wanted is refused', () =>
    bad({ offeredSkillIds: [python.id], wantedSkillIds: [python.id] }, 'wantedSkillIds'));
  test('too many slots are refused', () =>
    bad(
      {
        availability: Array.from({ length: PROFILE_LIMITS.availabilityMaxSlots + 1 }, (_, i) => ({
          day: (i % 7) + 1,
          start: '08:00',
          end: '08:30',
        })),
      },
      'availability',
    ));
});

describe('availability rules (400 and the saved profile stays unchanged)', () => {
  const slotBody = (availability) => ({ ...requiredBody(), availability });

  test.each([
    ['a 45-minute step', [{ day: 1, start: '16:00', end: '16:45' }]],
    ['a start that is not on a 30-minute step', [{ day: 1, start: '16:15', end: '17:00' }]],
    ['an end before the start', [{ day: 1, start: '18:00', end: '16:00' }]],
    ['an empty slot', [{ day: 1, start: '16:00', end: '16:00' }]],
    ['a slot that crosses midnight', [{ day: 1, start: '23:00', end: '01:00' }]],
    ['day 8', [{ day: 8, start: '16:00', end: '17:00' }]],
    ['day 0', [{ day: 0, start: '16:00', end: '17:00' }]],
    ['a bad time text', [{ day: 1, start: '4pm', end: '5pm' }]],
    ['24:00 as a start', [{ day: 1, start: '24:00', end: '24:00' }]],
  ])('%s is refused', async (_name, availability) => {
    await as(ali).put('/api/profile/me', {
      ...requiredBody(),
      availability: [{ day: 2, start: '10:00', end: '11:00' }],
    });
    const res = await as(ali).put('/api/profile/me', slotBody(availability));
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('availability');
    const { profile } = (await as(ali).get('/api/profile/me')).body.data;
    expect(profile.availability).toEqual([{ day: 2, start: '10:00', end: '11:00' }]);
  });

  test('overlapping slots on one day are refused by the service', async () => {
    const res = await as(ali).put(
      '/api/profile/me',
      slotBody([
        { day: 1, start: '16:00', end: '18:00' },
        { day: 1, start: '17:30', end: '19:00' },
      ]),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fields.availability).toMatch(/overlap/i);
    expect(await prisma.availability.count()).toBe(0);
    expect(await prisma.profile.count()).toBe(0);
  });

  test('adjacent slots, the same times on different days, and a slot ending at midnight are accepted', async () => {
    const res = await as(ali).put(
      '/api/profile/me',
      slotBody([
        { day: 1, start: '16:00', end: '17:00' },
        { day: 1, start: '17:00', end: '18:00' },
        { day: 2, start: '16:00', end: '17:00' },
        { day: 7, start: '23:00', end: '24:00' },
      ]),
    );
    expect(res.status).toBe(200);
    expect(res.body.data.profile.availability).toEqual([
      { day: 1, start: '16:00', end: '17:00' },
      { day: 1, start: '17:00', end: '18:00' },
      { day: 2, start: '16:00', end: '17:00' },
      { day: 7, start: '23:00', end: '24:00' },
    ]);
  });
});
