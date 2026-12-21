-- CreateEnum
CREATE TYPE "SkillKind" AS ENUM ('OFFERED', 'WANTED');

-- CreateTable
CREATE TABLE "profile" (
    "user_id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "department" TEXT,
    "degree_program" TEXT,
    "semester" INTEGER,
    "bio" TEXT,
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "teaching_approach" TEXT,
    "picture_key" TEXT,
    "rating_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "is_complete" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "skill" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_code" TEXT NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_skill" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "kind" "SkillKind" NOT NULL,

    CONSTRAINT "user_skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_course" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,

    CONSTRAINT "user_course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability" (
    "id" UUID NOT NULL,
    "university_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,

    CONSTRAINT "availability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profile_user_id_university_id_key" ON "profile"("user_id", "university_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_skill_normalized" ON "skill"("normalized_name");

-- CreateIndex
CREATE UNIQUE INDEX "uq_course_code" ON "course"("university_id", "normalized_code");

-- CreateIndex
CREATE UNIQUE INDEX "course_id_university_id_key" ON "course"("id", "university_id");

-- CreateIndex
CREATE INDEX "user_skill_skill_id_idx" ON "user_skill"("skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_skill" ON "user_skill"("user_id", "skill_id", "kind");

-- CreateIndex
CREATE INDEX "user_course_course_id_idx" ON "user_course"("course_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_user_course" ON "user_course"("user_id", "course_id");

-- CreateIndex
CREATE INDEX "availability_user_id_idx" ON "availability"("user_id");

-- AddForeignKey
ALTER TABLE "profile" ADD CONSTRAINT "profile_user_id_university_id_fkey" FOREIGN KEY ("user_id", "university_id") REFERENCES "user_account"("id", "university_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill" ADD CONSTRAINT "skill_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course" ADD CONSTRAINT "course_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "university"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course" ADD CONSTRAINT "course_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skill" ADD CONSTRAINT "user_skill_user_id_university_id_fkey" FOREIGN KEY ("user_id", "university_id") REFERENCES "profile"("user_id", "university_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skill" ADD CONSTRAINT "user_skill_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_course" ADD CONSTRAINT "user_course_user_id_university_id_fkey" FOREIGN KEY ("user_id", "university_id") REFERENCES "profile"("user_id", "university_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_course" ADD CONSTRAINT "user_course_course_id_university_id_fkey" FOREIGN KEY ("course_id", "university_id") REFERENCES "course"("id", "university_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_user_id_university_id_fkey" FOREIGN KEY ("user_id", "university_id") REFERENCES "profile"("user_id", "university_id") ON DELETE CASCADE ON UPDATE CASCADE;
