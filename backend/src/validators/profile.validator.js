// Validation at the boundary for PUT /api/profile/me (UC-03). It judges the shape of every field and
// returns cleaned values (trimmed, blank text becomes null, times become minutes since midnight).
// Rules that need the database (do the ids exist?) or the whole slot list (overlap) live in the service.
import { z } from 'zod';
import {
  AVAILABILITY_RULES,
  PICTURE_CONTENT_TYPES,
  PICTURE_RULES,
  PROFILE_LIMITS,
} from '../constants.js';

// POST /api/profile/picture-upload-url: what the browser says it is about to upload.
export const pictureUploadSchema = z.object({
  contentType: z.enum(PICTURE_CONTENT_TYPES, 'Picture must be a JPG, PNG or WebP image'),
  sizeBytes: z
    .int('Size must be a whole number of bytes')
    .min(1, 'The file is empty')
    .max(PICTURE_RULES.maxBytes, 'Picture must be 5 MB or less'),
});

// Optional text: blank or missing means "cleared" (null). Otherwise it must fit min..max.
const optionalText = (label, { min = 0, max }) =>
  z
    .string(`${label} must be text`)
    .trim()
    .pipe(
      z
        .string()
        .max(max, `${label} must be at most ${max} characters`)
        .refine((text) => text === '' || text.length >= min, {
          message: `${label} must be at least ${min} characters`,
        }),
    )
    .transform((text) => (text === '' ? null : text))
    .nullish()
    .transform((text) => text ?? null);

// A list of short texts (interests, strengths): each trimmed and non-empty, limited in count and length.
const textList = (label) =>
  z
    .array(
      z
        .string(`${label} must be text`)
        .trim()
        .min(1, `${label} cannot have an empty item`)
        .max(
          PROFILE_LIMITS.listItemMax,
          `Each item must be at most ${PROFILE_LIMITS.listItemMax} characters`,
        ),
      `${label} must be a list`,
    )
    .max(PROFILE_LIMITS.listMaxItems, `At most ${PROFILE_LIMITS.listMaxItems} items`)
    .default([]);

const idList = (label, max) =>
  z
    .array(z.uuid(`${label} has an invalid id`), `${label} must be a list`)
    .max(max, `At most ${max} items`)
    .refine((ids) => new Set(ids).size === ids.length, { message: `${label} has a repeated id` })
    .default([]);

// "16:30" -> 990. "24:00" is allowed only as an end time (the slot may end at midnight).
const TIME = /^(?:([01]\d|2[0-3]):([0-5]\d)|24:00)$/;
const toMinute = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const slot = z
  .object({
    day: z
      .int('Day must be a whole number')
      .min(1, 'Day must be 1 (Monday) to 7')
      .max(7, 'Day must be 1 (Monday) to 7'),
    start: z.string().regex(TIME, 'Start must look like 16:00'),
    end: z.string().regex(TIME, 'End must look like 18:00'),
  })
  .transform(({ day, start, end }) => ({
    day,
    startMinute: toMinute(start),
    endMinute: toMinute(end),
  }))
  .refine(
    ({ startMinute, endMinute }) =>
      startMinute % AVAILABILITY_RULES.stepMinutes === 0 &&
      endMinute % AVAILABILITY_RULES.stepMinutes === 0,
    { message: `Times must be in ${AVAILABILITY_RULES.stepMinutes}-minute steps` },
  )
  // Start before end also rules out a slot that crosses midnight and one shorter than a step.
  .refine(({ startMinute, endMinute }) => startMinute < endMinute, {
    message: 'Start must be before end on the same day',
  });

export const saveProfileSchema = z
  .object({
    department: optionalText('Department', {
      min: PROFILE_LIMITS.textMin,
      max: PROFILE_LIMITS.textMax,
    }),
    degreeProgram: optionalText('Degree program', {
      min: PROFILE_LIMITS.textMin,
      max: PROFILE_LIMITS.textMax,
    }),
    semester: z
      .int('Semester must be a whole number')
      .min(
        PROFILE_LIMITS.semesterMin,
        `Semester must be ${PROFILE_LIMITS.semesterMin} to ${PROFILE_LIMITS.semesterMax}`,
      )
      .max(
        PROFILE_LIMITS.semesterMax,
        `Semester must be ${PROFILE_LIMITS.semesterMin} to ${PROFILE_LIMITS.semesterMax}`,
      )
      .nullish()
      .transform((value) => value ?? null),
    bio: optionalText('Bio', { max: PROFILE_LIMITS.bioMax }),
    teachingApproach: optionalText('Teaching approach', {
      max: PROFILE_LIMITS.teachingApproachMax,
    }),
    interests: textList('Interests'),
    strengths: textList('Strengths'),
    offeredSkillIds: idList('Offered skills', PROFILE_LIMITS.skillsMax),
    wantedSkillIds: idList('Wanted skills', PROFILE_LIMITS.skillsMax),
    courseIds: idList('Courses', PROFILE_LIMITS.coursesMax),
    availability: z
      .array(slot, 'Availability must be a list')
      .max(
        PROFILE_LIMITS.availabilityMaxSlots,
        `At most ${PROFILE_LIMITS.availabilityMaxSlots} slots`,
      )
      .default([]),
    // The prefix check (needs the user id) and the HEAD check against R2 live in the service.
    pictureKey: z
      .string('Picture key must be text')
      .trim()
      .min(1)
      .max(200, 'Picture key is too long')
      .nullish()
      .transform((key) => key ?? null),
  })
  .superRefine((body, ctx) => {
    const offered = new Set(body.offeredSkillIds);
    if (body.wantedSkillIds.some((id) => offered.has(id))) {
      ctx.addIssue({
        code: 'custom',
        path: ['wantedSkillIds'],
        message: 'A skill cannot be both offered and wanted',
      });
    }
  });
