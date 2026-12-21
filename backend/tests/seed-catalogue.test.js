// UC-03 task 2: constants, normalisation rule and the catalogue seed.
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import prisma from '../src/db/index.js';
import {
  CATALOG_NAME_RULES,
  COURSE_CODE_RULES,
  COURSE_NAME_RULES,
  FEATURE_REQUIREMENTS,
  PROFILE_ITEMS,
  REQUIRED_PROFILE_ITEMS,
} from '../src/constants.js';
import { normalizeCourseCode, normalizeName } from '../src/utils/normalize.js';
import { DEV_COURSES, SEED_SKILLS, seed } from '../prisma/seed.js';

const resetDb = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE "skill", "course", "wallet_transaction", "wallet", "otp_code", "user_account", "university_domain", "university", "setting" CASCADE',
  );

beforeEach(resetDb);

afterAll(async () => {
  await resetDb();
  await prisma.$disconnect();
});

describe('normalize helper', () => {
  test('names: trim, collapse spaces, ignore case', () => {
    expect(normalizeName('  Node.JS ')).toBe('node.js');
    expect(normalizeName('Data   Structures')).toBe('data structures');
    expect(normalizeName('c++')).toBe(normalizeName('C++'));
  });

  test('course codes ignore case, spaces and hyphens', () => {
    expect(normalizeCourseCode('CS-301')).toBe(normalizeCourseCode('CS 301'));
    expect(normalizeCourseCode('cs301')).toBe('cs301');
  });
});

describe('name rule pattern', () => {
  test.each(['C++', 'C#', 'Node.js', 'CS-301'])('%s is allowed', (name) => {
    expect(CATALOG_NAME_RULES.pattern.test(name)).toBe(true);
  });

  test.each(['Math<script>', 'a;b', 'Java😀'])('%s is refused', (name) => {
    expect(CATALOG_NAME_RULES.pattern.test(name)).toBe(false);
  });
});

describe('profile constants', () => {
  test('12 unique items, required ones inside, feature needs inside', () => {
    expect(PROFILE_ITEMS).toHaveLength(12);
    expect(new Set(PROFILE_ITEMS).size).toBe(12);
    for (const item of REQUIRED_PROFILE_ITEMS) expect(PROFILE_ITEMS).toContain(item);
    expect(REQUIRED_PROFILE_ITEMS).toHaveLength(5);
    for (const needs of Object.values(FEATURE_REQUIREMENTS)) {
      for (const item of needs) expect(PROFILE_ITEMS).toContain(item);
    }
  });

  test('seed lists are valid under the catalogue rules and have no duplicates', () => {
    expect(SEED_SKILLS.length).toBeGreaterThanOrEqual(40);
    const names = SEED_SKILLS.map(normalizeName);
    expect(new Set(names).size).toBe(names.length);
    const fits = (text, rules) =>
      text.length >= rules.min && text.length <= rules.max && rules.pattern.test(text);
    for (const name of SEED_SKILLS) expect(fits(name, CATALOG_NAME_RULES)).toBe(true);
    for (const { code, name } of DEV_COURSES) {
      expect(fits(code, COURSE_CODE_RULES)).toBe(true);
      expect(fits(name, COURSE_NAME_RULES)).toBe(true);
    }
  });
});

describe('catalogue seed', () => {
  test('default seed creates global skills with normalised names and no courses', async () => {
    await seed(prisma);

    const skills = await prisma.skill.findMany();
    expect(skills).toHaveLength(SEED_SKILLS.length);
    for (const skill of skills) {
      expect(skill.normalizedName).toBe(normalizeName(skill.name));
      expect(skill.createdById).toBeNull();
    }
    expect(await prisma.course.count()).toBe(0);
  });

  test('dev seed also creates the University of Gujrat courses, normalised', async () => {
    await seed(prisma, { withTestData: true });

    const uog = await prisma.university.findUnique({ where: { name: 'University of Gujrat' } });
    const courses = await prisma.course.findMany();
    expect(courses).toHaveLength(DEV_COURSES.length);
    for (const course of courses) {
      expect(course.universityId).toBe(uog.id);
      expect(course.normalizedCode).toBe(normalizeCourseCode(course.code));
      expect(course.createdById).toBeNull();
    }
  });

  test('running it twice creates no duplicates and keeps an admin edit', async () => {
    await seed(prisma, { withTestData: true });
    await prisma.skill.update({ where: { normalizedName: 'python' }, data: { name: 'Python 3' } });
    await seed(prisma, { withTestData: true });

    expect(await prisma.skill.count()).toBe(SEED_SKILLS.length);
    expect(await prisma.course.count()).toBe(DEV_COURSES.length);
    const python = await prisma.skill.findUnique({ where: { normalizedName: 'python' } });
    expect(python.name).toBe('Python 3');
  });
});
