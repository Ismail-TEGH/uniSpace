// Validation at the boundary for the catalogue (UC-03). Text is trimmed and repeated spaces are
// collapsed first, so the length and character rules judge what will be stored.
import { z } from 'zod';
import { CATALOG_NAME_RULES, COURSE_CODE_RULES, COURSE_NAME_RULES } from '../constants.js';

const cleanText = z
  .string('Enter text')
  .trim()
  .transform((text) => text.replace(/\s+/g, ' '));

// One text field under one rule set ({ min, max, pattern }), with the same three messages everywhere.
const ruled = (label, { min, max, pattern }) =>
  cleanText.pipe(
    z
      .string()
      .min(min, `${label} must be at least ${min} characters`)
      .max(max, `${label} must be at most ${max} characters`)
      .regex(pattern, `${label} has characters that are not allowed`),
  );

export const createSkillSchema = z.object({ name: ruled('Skill name', CATALOG_NAME_RULES) });

export const createCourseSchema = z.object({
  code: ruled('Course code', COURSE_CODE_RULES),
  name: ruled('Course name', COURSE_NAME_RULES),
});

// `q` is optional and only a search text (any characters are safe: Prisma sends it as a parameter).
export const searchSchema = z.object({
  q: cleanText.pipe(z.string().max(50, 'Search text must be at most 50 characters')).optional(),
});
