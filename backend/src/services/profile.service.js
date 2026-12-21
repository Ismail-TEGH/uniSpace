// Business rules for the student's own profile (UC-03). The profile is always the token's own:
// userId and universityId come from the access token, never from the request.
import { randomUUID } from 'node:crypto';
import prisma from '../db/index.js';
import ApiError from '../utils/ApiError.js';
import * as storage from './storage.service.js';
import {
  FEATURE_REQUIREMENTS,
  PICTURE_CONTENT_TYPES,
  PICTURE_RULES,
  PROFILE_ITEMS,
  REQUIRED_PROFILE_ITEMS,
} from '../constants.js';

const pad = (number) => String(number).padStart(2, '0');
// 990 -> "16:30". The end of a slot may be 1440, which is shown as "24:00".
const toTime = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

// The shape of an empty profile (also what GET returns before the first save).
const EMPTY_PROFILE = Object.freeze({
  department: null,
  degreeProgram: null,
  semester: null,
  bio: null,
  interests: [],
  strengths: [],
  teachingApproach: null,
  pictureKey: null,
  ratingAverage: 0,
  ratingCount: 0,
  offeredSkills: [],
  wantedSkills: [],
  courses: [],
  availability: [],
});

// Which of the 12 profile items are filled. Works on the profile view (below) and on a save request
// mapped to the same field names, so the stored flag and the percentage use one definition.
const filledItems = (view) => ({
  picture: Boolean(view.pictureKey),
  department: Boolean(view.department),
  degreeProgram: Boolean(view.degreeProgram),
  semester: view.semester != null,
  courses: view.courses.length > 0,
  skillsOffered: view.offeredSkills.length > 0,
  skillsWanted: view.wantedSkills.length > 0,
  availability: view.availability.length > 0,
  bio: Boolean(view.bio),
  interests: view.interests.length > 0,
  strengths: view.strengths.length > 0,
  teachingApproach: Boolean(view.teachingApproach),
});

export const computeIsComplete = (view) => {
  const filled = filledItems(view);
  return REQUIRED_PROFILE_ITEMS.every((item) => filled[item]);
};

export const computeCompletionPercent = (view) => {
  const filled = filledItems(view);
  const count = PROFILE_ITEMS.filter((item) => filled[item]).length;
  return Math.round((count / PROFILE_ITEMS.length) * 100);
};

// What an action still needs, for example missingFor(view, 'TUTORING_GIG') -> ['courses', 'availability'].
// UC-05 and UC-09 call this and answer 422 PROFILE_INCOMPLETE with the list in error.fields.
// `view` is what loadProfile returns; null (no profile yet) is treated as an empty profile.
export function missingFor(view, feature) {
  const required = FEATURE_REQUIREMENTS[feature];
  if (!required) throw new Error(`Unknown profile feature: ${feature}`);
  const filled = filledItems(view ?? EMPTY_PROFILE);
  return required.filter((item) => !filled[item]);
}

// Reads the caller's own profile into the view shape. Also filtered by universityId (decision A6).
// `db` is the shared client, or a transaction client when the read must see the data this save just wrote.
export async function loadProfile(userId, universityId, db = prisma) {
  const row = await db.profile.findFirst({
    where: { userId, universityId },
    include: {
      userSkills: { select: { kind: true, skill: { select: { id: true, name: true } } } },
      userCourses: { select: { course: { select: { id: true, code: true, name: true } } } },
      availability: { select: { dayOfWeek: true, startMinute: true, endMinute: true } },
    },
  });
  if (!row) return { ...EMPTY_PROFILE, exists: false, isComplete: false };

  const skillsOfKind = (kind) =>
    row.userSkills
      .filter((link) => link.kind === kind)
      .map((link) => link.skill)
      .sort((a, b) => a.name.localeCompare(b.name));
  return {
    exists: true,
    isComplete: row.isComplete,
    department: row.department,
    degreeProgram: row.degreeProgram,
    semester: row.semester,
    bio: row.bio,
    interests: row.interests,
    strengths: row.strengths,
    teachingApproach: row.teachingApproach,
    pictureKey: row.pictureKey,
    ratingAverage: row.ratingAverage,
    ratingCount: row.ratingCount,
    offeredSkills: skillsOfKind('OFFERED'),
    wantedSkills: skillsOfKind('WANTED'),
    courses: row.userCourses
      .map((link) => link.course)
      .sort((a, b) => a.code.localeCompare(b.code)),
    availability: row.availability
      .map((slot) => ({ day: slot.dayOfWeek, start: slot.startMinute, end: slot.endMinute }))
      .sort((a, b) => a.day - b.day || a.start - b.start)
      .map((slot) => ({ day: slot.day, start: toTime(slot.start), end: toTime(slot.end) })),
  };
}

// A short-lived download URL for the picture. If signing fails (already logged by the storage service),
// the profile still loads, just without a picture.
async function pictureUrlFor(pictureKey) {
  if (!pictureKey) return null;
  try {
    return await storage.signDownload({
      key: pictureKey,
      expiresIn: PICTURE_RULES.downloadUrlSeconds,
    });
  } catch {
    // Not swallowed: storage.signDownload already logged it with console.error.
    return null;
  }
}

// What GET and PUT send back: the profile plus the numbers the screens need.
// `view` is what loadProfile returned, so PUT answers with exactly what it saved.
async function buildProfileResponse(view) {
  const { exists, isComplete, ...profile } = view;
  return {
    profile: { ...profile, pictureUrl: await pictureUrlFor(profile.pictureKey) },
    isComplete,
    completionPercent: computeCompletionPercent(profile),
    missing: {
      PROFILE: REQUIRED_PROFILE_ITEMS.filter((item) => !filledItems(profile)[item]),
      TUTORING_GIG: missingFor(profile, 'TUTORING_GIG'),
      FREELANCE_GIG: missingFor(profile, 'FREELANCE_GIG'),
      BARTER: missingFor(profile, 'BARTER'),
    },
  };
}

export async function getProfile(userId, universityId) {
  return buildProfileResponse(await loadProfile(userId, universityId));
}

const overlapError = () =>
  new ApiError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields', {
    availability: 'Two slots on the same day overlap',
  });

// Two slots on the same day may touch (16:00-17:00 then 17:00-18:00) but not overlap.
function assertNoOverlap(slots) {
  const sorted = [...slots].sort((a, b) => a.day - b.day || a.startMinute - b.startMinute);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].day === sorted[i - 1].day && sorted[i].startMinute < sorted[i - 1].endMinute)
      throw overlapError();
  }
}

const pictureError = (message) =>
  new ApiError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields', {
    pictureKey: message,
  });

// POST /api/profile/picture-upload-url: a presigned PUT for a new object under the student's own prefix.
export async function createPictureUpload(userId, { contentType, sizeBytes }) {
  const key = `profiles/${userId}/${randomUUID()}.${PICTURE_RULES.extensions[contentType]}`;
  const uploadUrl = await storage.signUpload({
    key,
    contentType,
    sizeBytes,
    expiresIn: PICTURE_RULES.uploadUrlSeconds,
  });
  return { uploadUrl, key, expiresInSeconds: PICTURE_RULES.uploadUrlSeconds };
}

// A key is accepted only if it is one this student could have been given: profiles/<own id>/<uuid>.<ext>.
// This stops anybody from pointing their profile at somebody else's file.
function assertOwnKey(userId, key) {
  const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const own = new RegExp(`^profiles/${userId}/${uuid}\\.(jpg|png|webp)$`);
  if (!own.test(key)) throw pictureError('Picture does not belong to this account');
}

// The file must really be in R2, 5 MB or less, and a JPG, PNG or WebP (the signed PUT is not the last word).
async function assertPictureStored(key) {
  const head = await storage.headObject(key);
  if (!head) throw pictureError('Picture was not uploaded');
  if (head.sizeBytes > PICTURE_RULES.maxBytes) throw pictureError('Picture must be 5 MB or less');
  if (!PICTURE_CONTENT_TYPES.includes(head.contentType))
    throw pictureError('Picture must be a JPG, PNG or WebP image');
}

// Replaces the whole profile in one transaction. Sending the same body twice leaves the same rows.
export async function saveProfile(userId, universityId, input) {
  assertNoOverlap(input.availability);

  // Before the transaction, so no database lock is held while we wait for R2. An unchanged key was
  // checked when it was first saved, so it is not checked again.
  let headChecked = false;
  if (input.pictureKey) {
    assertOwnKey(userId, input.pictureKey);
    const stored = await prisma.profile.findFirst({
      where: { userId, universityId },
      select: { pictureKey: true },
    });
    if (stored?.pictureKey !== input.pictureKey) {
      await assertPictureStored(input.pictureKey);
      headChecked = true;
    }
  }

  let oldPictureKey = null;
  let saved;
  try {
    saved = await prisma.$transaction(
      async (tx) => {
        // The first save has no row to lock, so create it if it is missing (a no-op if two tabs race),
        // then lock it. A second save of the same student waits here until the first one commits.
        await tx.profile.createMany({ data: [{ userId, universityId }], skipDuplicates: true });
        await tx.$queryRaw`SELECT user_id FROM profile WHERE user_id = ${userId}::uuid AND university_id = ${universityId}::uuid FOR UPDATE`;
        // Read under the lock, so the object we delete later is the one this save really replaced.
        const current = await tx.profile.findFirst({
          where: { userId, universityId },
          select: { pictureKey: true },
        });
        if (!current) throw new ApiError(404, 'NOT_FOUND', 'Profile not found');
        oldPictureKey = current.pictureKey;

        // The "unchanged key" shortcut above was decided before the lock. If another tab changed the key
        // meanwhile (and deleted the old object), this key was never checked: refuse instead of saving it.
        if (input.pictureKey && input.pictureKey !== current.pictureKey && !headChecked)
          throw pictureError('Picture changed in another tab, please upload it again');

        // An id that does not exist, or a course of another university, is the same 404 (isolation).
        // One connection runs one query at a time, so these are plain sequential awaits.
        const skillIds = [...input.offeredSkillIds, ...input.wantedSkillIds];
        const skillCount = skillIds.length
          ? await tx.skill.count({ where: { id: { in: skillIds } } })
          : 0;
        const courseCount = input.courseIds.length
          ? await tx.course.count({ where: { id: { in: input.courseIds }, universityId } })
          : 0;
        if (skillCount !== skillIds.length)
          throw new ApiError(404, 'NOT_FOUND', 'A selected skill was not found');
        if (courseCount !== input.courseIds.length)
          throw new ApiError(404, 'NOT_FOUND', 'A selected course was not found');

        const isComplete = computeIsComplete({
          ...input,
          offeredSkills: input.offeredSkillIds,
          wantedSkills: input.wantedSkillIds,
          courses: input.courseIds,
        });
        await tx.profile.updateMany({
          where: { userId, universityId },
          data: {
            department: input.department,
            degreeProgram: input.degreeProgram,
            semester: input.semester,
            bio: input.bio,
            interests: input.interests,
            strengths: input.strengths,
            teachingApproach: input.teachingApproach,
            pictureKey: input.pictureKey,
            isComplete,
          },
        });

        await tx.userSkill.deleteMany({ where: { userId, universityId } });
        await tx.userCourse.deleteMany({ where: { userId, universityId } });
        await tx.availability.deleteMany({ where: { userId, universityId } });
        await tx.userSkill.createMany({
          data: [
            ...input.offeredSkillIds.map((skillId) => ({
              userId,
              universityId,
              skillId,
              kind: 'OFFERED',
            })),
            ...input.wantedSkillIds.map((skillId) => ({
              userId,
              universityId,
              skillId,
              kind: 'WANTED',
            })),
          ],
        });
        await tx.userCourse.createMany({
          data: input.courseIds.map((courseId) => ({ userId, universityId, courseId })),
        });
        await tx.availability.createMany({
          data: input.availability.map((slot) => ({
            userId,
            universityId,
            dayOfWeek: slot.day,
            startMinute: slot.startMinute,
            endMinute: slot.endMinute,
          })),
        });
        // Read back inside the transaction (still under the lock), so the answer is exactly what was saved
        // even if another tab saves right after the commit.
        return loadProfile(userId, universityId, tx);
      },
      // Neon can be slow to wake, and this transaction makes about ten queries.
      { timeout: 15000, maxWait: 15000 },
    );
  } catch (error) {
    // The database constraint is the last guard. If a conflict still reaches it, answer 400, never 500.
    if (/ex_availability_overlap/.test(`${error.message} ${JSON.stringify(error.meta ?? {})}`))
      throw overlapError();
    throw error;
  }

  // After the commit, and not awaited: a failed delete only leaves an orphan file, it never fails the save.
  if (oldPictureKey && oldPictureKey !== input.pictureKey) {
    storage
      .deleteObject(oldPictureKey)
      .catch((error) => console.error('Could not delete old picture', oldPictureKey, error));
  }

  return buildProfileResponse(saved);
}
