// Business rules for the skill and course catalogue (UC-03). Skills are global; courses belong to
// one university, and universityId always comes from the caller's token, never from the request.
import prisma from '../db/index.js';
import { CATALOG_SEARCH_LIMIT } from '../constants.js';
import { normalizeCourseCode, normalizeName } from '../utils/normalize.js';

const skillView = { id: true, name: true };
const courseView = { id: true, code: true, name: true };

// Prisma's `contains` becomes SQL LIKE and does not escape for us, so `%` would match everything
// and `_` any one character. Put a backslash (LIKE's default escape) in front of the three special ones.
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

export async function searchSkills({ q }) {
  const needle = q ? escapeLike(normalizeName(q)) : '';
  return prisma.skill.findMany({
    where: needle ? { normalizedName: { contains: needle } } : {},
    select: skillView,
    orderBy: { name: 'asc' },
    take: CATALOG_SEARCH_LIMIT,
  });
}

// Matches the code ignoring case, spaces and hyphens (`cs301` finds `CS-301`) or the name.
export async function searchCourses(universityId, { q }) {
  const code = q ? escapeLike(normalizeCourseCode(q)) : '';
  const conditions = q
    ? [
        { name: { contains: escapeLike(q), mode: 'insensitive' } },
        ...(code ? [{ normalizedCode: { contains: code } }] : []),
      ]
    : [];
  return prisma.course.findMany({
    where: { universityId, ...(conditions.length && { OR: conditions }) },
    select: courseView,
    orderBy: { code: 'asc' },
    take: CATALOG_SEARCH_LIMIT,
  });
}

// Find first, then create. Two students adding the same name at once: the unique index lets one
// insert win, the other gets P2002 and reads the winner's row, so nobody sees a 500 and there is one row.
async function findOrCreate(find, create) {
  const existing = await find();
  if (existing) return { item: existing, created: false };
  try {
    return { item: await create(), created: true };
  } catch (error) {
    if (error.code !== 'P2002') throw error;
    return { item: await find(), created: false };
  }
}

export function createSkill(userId, { name }) {
  const normalizedName = normalizeName(name);
  return findOrCreate(
    () => prisma.skill.findUnique({ where: { normalizedName }, select: skillView }),
    () =>
      prisma.skill.create({
        data: { name, normalizedName, createdById: userId },
        select: skillView,
      }),
  );
}

export function createCourse(userId, universityId, { code, name }) {
  const normalizedCode = normalizeCourseCode(code);
  return findOrCreate(
    () =>
      prisma.course.findUnique({
        where: { universityId_normalizedCode: { universityId, normalizedCode } },
        select: courseView,
      }),
    () =>
      prisma.course.create({
        data: { universityId, code, name, normalizedCode, createdById: userId },
        select: courseView,
      }),
  );
}
