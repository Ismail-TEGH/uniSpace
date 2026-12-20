-- UC-03 constraints that Prisma cannot express (docs/srs/04-data-model.md, Table 3.24; specs/UC-03-profile-management.md).
-- The tables themselves are in the uc03_tables migration.
-- Delete rules (CASCADE from the profile, RESTRICT on skill and course) are already in the tables migration.

-- Needed by the exclusion constraint below (it mixes = on a uuid with && on a range). UC-09 will use it too.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- chk_semester: a semester is 1 to 12 (empty until the student fills it).
ALTER TABLE "profile"
  ADD CONSTRAINT "chk_semester" CHECK ("semester" IS NULL OR "semester" BETWEEN 1 AND 12);

-- chk_availability: a weekly slot is on one day (1 = Monday ... 7 = Sunday), starts before it ends, never crosses
-- midnight, uses 30-minute steps and lasts at least 30 minutes.
ALTER TABLE "availability"
  ADD CONSTRAINT "chk_availability" CHECK (
    "day_of_week" BETWEEN 1 AND 7
    AND "start_minute" >= 0
    AND "end_minute" <= 1440
    AND "start_minute" < "end_minute"
    AND "start_minute" % 30 = 0
    AND "end_minute" % 30 = 0
    AND "end_minute" - "start_minute" >= 30
  );

-- ex_availability_overlap: two slots of one student never overlap on the same day.
-- int4range is half-open, so 16:00-17:00 and 17:00-18:00 are allowed side by side.
ALTER TABLE "availability"
  ADD CONSTRAINT "ex_availability_overlap" EXCLUDE USING gist (
    "user_id" WITH =,
    "day_of_week" WITH =,
    int4range("start_minute", "end_minute") WITH &&
  );

-- The catalogue keys are stored normalized, so a bug cannot save "C++ " and "c++" as two skills.
-- Skill: trimmed, single spaces, lower-case. Course code: lower-case, no spaces and no hyphens (CS-301 = CS 301).
ALTER TABLE "skill"
  ADD CONSTRAINT "chk_skill_normalized" CHECK (
    "normalized_name" <> ''
    AND "normalized_name" = lower(regexp_replace(btrim("normalized_name"), '\s+', ' ', 'g'))
  );

ALTER TABLE "course"
  ADD CONSTRAINT "chk_course_normalized" CHECK (
    "normalized_code" <> ''
    AND "normalized_code" = lower(regexp_replace("normalized_code", '[\s-]', '', 'g'))
  );
