// UC-03 task 1: the database itself refuses profile data that breaks the rules
// (specs/UC-03-profile-management.md, migrations uc03_tables and uc03_constraints).
// These tests talk to the Neon test branch directly; no API is involved.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import prisma from '../src/db/index.js';

// CASCADE also empties profile, skill, course and the child tables, which all depend on these two.
const resetDb = () => prisma.$executeRawUnsafe('TRUNCATE "user_account", "university" CASCADE');

const makeUniversity = (name, domain) =>
  prisma.university.create({ data: { name, domains: { create: { domain } } } });

const makeStudent = (universityId, email) =>
  prisma.userAccount.create({
    data: { universityId, fullName: 'Student', email, passwordHash: 'x' },
  });

const makeProfile = (user) =>
  prisma.profile.create({ data: { userId: user.id, universityId: user.universityId } });

const makeSkill = (normalizedName, name = normalizedName) =>
  prisma.skill.create({ data: { name, normalizedName } });

const makeCourse = (universityId, normalizedCode, code = normalizedCode) =>
  prisma.course.create({ data: { universityId, code, name: 'A course', normalizedCode } });

// day 1 = Monday; times are minutes since midnight (960 = 16:00).
const makeSlot = (profile, dayOfWeek, startMinute, endMinute, overrides = {}) =>
  prisma.availability.create({
    data: {
      universityId: profile.universityId,
      userId: profile.userId,
      dayOfWeek,
      startMinute,
      endMinute,
      ...overrides,
    },
  });

let uog;
let other;
let ali;
let sara;
let aliProfile;
let saraProfile;

beforeEach(async () => {
  await resetDb();
  uog = await makeUniversity('University of Gujrat', 'uog.edu.pk');
  other = await makeUniversity('Other University', 'other.example');
  ali = await makeStudent(uog.id, 'ali@uog.edu.pk');
  sara = await makeStudent(other.id, 'sara@other.example');
  aliProfile = await makeProfile(ali);
  saraProfile = await makeProfile(sara);
});

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('profile', () => {
  test('a new profile starts empty and not complete', async () => {
    expect(aliProfile.isComplete).toBe(false);
    expect(aliProfile.interests).toEqual([]);
    expect(aliProfile.strengths).toEqual([]);
    expect(aliProfile.pictureKey).toBeNull();
    expect(aliProfile.ratingCount).toBe(0);
  });

  test('a student has only one profile', async () => {
    await expect(makeProfile(ali)).rejects.toThrow(/unique|profile_pkey/i);
  });

  test('a profile cannot point at a user of another university (composite foreign key)', async () => {
    const third = await makeStudent(uog.id, 'third@uog.edu.pk');
    await expect(
      prisma.profile.create({ data: { userId: third.id, universityId: other.id } }),
    ).rejects.toThrow(/foreign key/i);
  });

  test('semester 1 to 12 and empty are allowed, 0 and 13 are refused (chk_semester)', async () => {
    await expect(
      prisma.profile.update({ where: { userId: ali.id }, data: { semester: 1 } }),
    ).resolves.toBeTruthy();
    await expect(
      prisma.profile.update({ where: { userId: ali.id }, data: { semester: 12 } }),
    ).resolves.toBeTruthy();
    await expect(
      prisma.profile.update({ where: { userId: ali.id }, data: { semester: null } }),
    ).resolves.toBeTruthy();
    await expect(
      prisma.profile.update({ where: { userId: ali.id }, data: { semester: 0 } }),
    ).rejects.toThrow(/chk_semester|check/i);
    await expect(
      prisma.profile.update({ where: { userId: ali.id }, data: { semester: 13 } }),
    ).rejects.toThrow(/chk_semester|check/i);
  });
});

describe('availability', () => {
  test('a valid slot is saved, and the same time on another day or for another student is fine', async () => {
    await expect(makeSlot(aliProfile, 1, 960, 1080)).resolves.toBeTruthy(); // Monday 16:00-18:00
    await expect(makeSlot(aliProfile, 2, 960, 1080)).resolves.toBeTruthy(); // Tuesday, same hours
    const aliUog = await makeStudent(uog.id, 'bilal@uog.edu.pk');
    const bilalProfile = await makeProfile(aliUog);
    await expect(makeSlot(bilalProfile, 1, 960, 1080)).resolves.toBeTruthy(); // another student
  });

  test('two slots that overlap on one day are refused (ex_availability_overlap)', async () => {
    await makeSlot(aliProfile, 1, 960, 1080); // 16:00-18:00
    await expect(makeSlot(aliProfile, 1, 1050, 1110)).rejects.toThrow(
      /ex_availability_overlap|exclusion|conflicting/i,
    ); // 17:30-18:30
    await expect(makeSlot(aliProfile, 1, 990, 1020)).rejects.toThrow(
      /ex_availability_overlap|exclusion|conflicting/i,
    ); // 16:30-17:00 sits inside the first slot
    expect(await prisma.availability.count({ where: { userId: ali.id } })).toBe(1);
  });

  test('slots that touch (16:00-17:00 and 17:00-18:00) are accepted', async () => {
    await makeSlot(aliProfile, 1, 960, 1020);
    await expect(makeSlot(aliProfile, 1, 1020, 1080)).resolves.toBeTruthy();
  });

  test('a time that is not on a 30-minute step is refused (chk_availability)', async () => {
    await expect(makeSlot(aliProfile, 1, 960, 1005)).rejects.toThrow(/chk_availability|check/i); // ends 16:45
    await expect(makeSlot(aliProfile, 1, 975, 1020)).rejects.toThrow(/chk_availability|check/i); // starts 16:15
  });

  test('a slot shorter than 30 minutes or with start not before end is refused', async () => {
    await expect(makeSlot(aliProfile, 1, 960, 960)).rejects.toThrow(/chk_availability|check/i);
    await expect(makeSlot(aliProfile, 1, 1020, 960)).rejects.toThrow(/chk_availability|check/i);
    // A 30-minute slot is the minimum and is allowed.
    await expect(makeSlot(aliProfile, 1, 960, 990)).resolves.toBeTruthy();
  });

  test('a slot cannot cross midnight or leave the day (chk_availability)', async () => {
    await expect(makeSlot(aliProfile, 1, 1380, 1500)).rejects.toThrow(/chk_availability|check/i); // 23:00 to 01:00
    await expect(makeSlot(aliProfile, 1, 1410, 30)).rejects.toThrow(/chk_availability|check/i);
    await expect(makeSlot(aliProfile, 1, -30, 30)).rejects.toThrow(/chk_availability|check/i);
    // The last half hour of the day (23:30-24:00) is allowed.
    await expect(makeSlot(aliProfile, 1, 1410, 1440)).resolves.toBeTruthy();
  });

  test('the day must be 1 to 7 (chk_availability)', async () => {
    await expect(makeSlot(aliProfile, 0, 960, 1020)).rejects.toThrow(/chk_availability|check/i);
    await expect(makeSlot(aliProfile, 8, 960, 1020)).rejects.toThrow(/chk_availability|check/i);
    await expect(makeSlot(aliProfile, 7, 960, 1020)).resolves.toBeTruthy();
  });

  test('a slot cannot point at a profile of another university (composite foreign key)', async () => {
    await expect(makeSlot(aliProfile, 1, 960, 1020, { universityId: other.id })).rejects.toThrow(
      /foreign key/i,
    );
  });

  test('slots are deleted with their profile (ON DELETE CASCADE)', async () => {
    await makeSlot(aliProfile, 1, 960, 1020);
    await makeSlot(aliProfile, 2, 960, 1020);
    await prisma.profile.delete({ where: { userId: ali.id } });
    expect(await prisma.availability.count({ where: { userId: ali.id } })).toBe(0);
  });
});

describe('skill catalogue', () => {
  test('the same normalized name cannot be saved twice (uq_skill_normalized)', async () => {
    await makeSkill('c++');
    await expect(makeSkill('c++', 'C++')).rejects.toThrow(/uq_skill_normalized|unique/i);
  });

  test('keys such as c++, c# and node.js are accepted', async () => {
    await expect(makeSkill('c++')).resolves.toBeTruthy();
    await expect(makeSkill('c#')).resolves.toBeTruthy();
    await expect(makeSkill('node.js')).resolves.toBeTruthy();
  });

  test('a key that is not trimmed, single-spaced and lower-case is refused (chk_skill_normalized)', async () => {
    await expect(makeSkill('Python')).rejects.toThrow(/chk_skill_normalized|check/i);
    await expect(makeSkill('python ')).rejects.toThrow(/chk_skill_normalized|check/i);
    await expect(makeSkill('web  development')).rejects.toThrow(/chk_skill_normalized|check/i);
    await expect(makeSkill('')).rejects.toThrow(/chk_skill_normalized|check/i);
  });

  test('the creator is stored, and a seeded skill has none', async () => {
    const seeded = await makeSkill('python');
    const added = await prisma.skill.create({
      data: { name: 'Rust', normalizedName: 'rust', createdById: ali.id },
    });
    expect(seeded.createdById).toBeNull();
    expect(added.createdById).toBe(ali.id);
    expect(added.createdAt).toBeInstanceOf(Date);
  });
});

describe('course catalogue', () => {
  test('the same code cannot be saved twice in one university (uq_course_code)', async () => {
    await makeCourse(uog.id, 'cs301');
    await expect(makeCourse(uog.id, 'cs301', 'CS 301')).rejects.toThrow(/uq_course_code|unique/i);
  });

  test('the same code is allowed in two universities', async () => {
    await makeCourse(uog.id, 'cs301');
    await expect(makeCourse(other.id, 'cs301')).resolves.toBeTruthy();
  });

  test('a code key with capitals, spaces or hyphens is refused (chk_course_normalized)', async () => {
    await expect(makeCourse(uog.id, 'CS301')).rejects.toThrow(/chk_course_normalized|check/i);
    await expect(makeCourse(uog.id, 'cs-301')).rejects.toThrow(/chk_course_normalized|check/i);
    await expect(makeCourse(uog.id, 'cs 301')).rejects.toThrow(/chk_course_normalized|check/i);
    await expect(makeCourse(uog.id, '')).rejects.toThrow(/chk_course_normalized|check/i);
  });
});

describe('user_skill', () => {
  const link = (profile, skill, kind = 'OFFERED', overrides = {}) =>
    prisma.userSkill.create({
      data: {
        universityId: profile.universityId,
        userId: profile.userId,
        skillId: skill.id,
        kind,
        ...overrides,
      },
    });

  test('the same skill cannot be added twice with the same kind (uq_user_skill)', async () => {
    const python = await makeSkill('python');
    await link(aliProfile, python);
    await expect(link(aliProfile, python)).rejects.toThrow(/uq_user_skill|unique/i);
  });

  test('a link cannot point at a profile of another university (composite foreign key)', async () => {
    const python = await makeSkill('python');
    await expect(link(aliProfile, python, 'OFFERED', { universityId: other.id })).rejects.toThrow(
      /foreign key/i,
    );
  });

  test('links are deleted with their profile (ON DELETE CASCADE) but the skill stays', async () => {
    const python = await makeSkill('python');
    await link(aliProfile, python);
    await link(aliProfile, python, 'WANTED');
    await prisma.profile.delete({ where: { userId: ali.id } });
    expect(await prisma.userSkill.count({ where: { userId: ali.id } })).toBe(0);
    expect(await prisma.skill.count({ where: { id: python.id } })).toBe(1);
  });

  test('a skill that is still used cannot be deleted (ON DELETE RESTRICT)', async () => {
    const python = await makeSkill('python');
    const unused = await makeSkill('rust');
    await link(aliProfile, python);
    await expect(prisma.skill.delete({ where: { id: python.id } })).rejects.toThrow(/foreign key/i);
    expect(await prisma.skill.count({ where: { id: python.id } })).toBe(1);
    // After the links are removed (what the UC-19 merge does first), or if it was never used, it can go.
    await prisma.userSkill.deleteMany({ where: { skillId: python.id } });
    await expect(prisma.skill.delete({ where: { id: python.id } })).resolves.toBeTruthy();
    await expect(prisma.skill.delete({ where: { id: unused.id } })).resolves.toBeTruthy();
  });
});

describe('user_course', () => {
  const link = (profile, course, overrides = {}) =>
    prisma.userCourse.create({
      data: {
        universityId: profile.universityId,
        userId: profile.userId,
        courseId: course.id,
        ...overrides,
      },
    });

  test('the same course cannot be added twice (uq_user_course)', async () => {
    const course = await makeCourse(uog.id, 'cs301');
    await link(aliProfile, course);
    await expect(link(aliProfile, course)).rejects.toThrow(/uq_user_course|unique/i);
  });

  test('a course of another university cannot be linked (composite foreign key)', async () => {
    const foreign = await makeCourse(other.id, 'cs301');
    await expect(link(aliProfile, foreign)).rejects.toThrow(/foreign key/i);
    expect(await prisma.userCourse.count()).toBe(0);
  });

  test('a link cannot point at a profile of another university (composite foreign key)', async () => {
    const course = await makeCourse(uog.id, 'cs301');
    await expect(link(aliProfile, course, { universityId: other.id })).rejects.toThrow(
      /foreign key/i,
    );
  });

  test('links are deleted with their profile (ON DELETE CASCADE) but the course stays', async () => {
    const course = await makeCourse(uog.id, 'cs301');
    await link(aliProfile, course);
    await prisma.profile.delete({ where: { userId: ali.id } });
    expect(await prisma.userCourse.count({ where: { userId: ali.id } })).toBe(0);
    expect(await prisma.course.count({ where: { id: course.id } })).toBe(1);
  });

  test('a course that is still used cannot be deleted (ON DELETE RESTRICT)', async () => {
    const course = await makeCourse(uog.id, 'cs301');
    const unused = await makeCourse(uog.id, 'cs302');
    await link(aliProfile, course);
    await expect(prisma.course.delete({ where: { id: course.id } })).rejects.toThrow(
      /foreign key/i,
    );
    expect(await prisma.course.count({ where: { id: course.id } })).toBe(1);
    await prisma.userCourse.deleteMany({ where: { courseId: course.id } });
    await expect(prisma.course.delete({ where: { id: course.id } })).resolves.toBeTruthy();
    await expect(prisma.course.delete({ where: { id: unused.id } })).resolves.toBeTruthy();
  });

  test('a second profile in another university is untouched by these rows', async () => {
    const course = await makeCourse(uog.id, 'cs301');
    await link(aliProfile, course);
    expect(await prisma.userCourse.count({ where: { userId: sara.id } })).toBe(0);
    expect(saraProfile.universityId).toBe(other.id);
  });
});
