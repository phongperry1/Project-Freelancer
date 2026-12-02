-- AlterTable: Add optional student essay image submission URL
ALTER TABLE "SubmissionAnswer" ADD COLUMN IF NOT EXISTS "answerImageUrl" VARCHAR(500);

-- CreateTable: LessonBookmark
CREATE TABLE IF NOT EXISTS "LessonBookmark" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "studentId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonBookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable: CourseCertificate
CREATE TABLE IF NOT EXISTS "CourseCertificate" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "studentId" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "certificateCode" VARCHAR(64) NOT NULL,
    "completedLessons" INTEGER NOT NULL DEFAULT 0,
    "totalLessons" INTEGER NOT NULL DEFAULT 0,
    "averageScore" DOUBLE PRECISION,
    "issuedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LessonBookmark_studentId_lessonId_key" ON "LessonBookmark"("studentId", "lessonId");
CREATE INDEX IF NOT EXISTS "LessonBookmark_studentId_idx" ON "LessonBookmark"("studentId");
CREATE INDEX IF NOT EXISTS "LessonBookmark_lessonId_idx" ON "LessonBookmark"("lessonId");

CREATE UNIQUE INDEX IF NOT EXISTS "CourseCertificate_certificateCode_key" ON "CourseCertificate"("certificateCode");
CREATE UNIQUE INDEX IF NOT EXISTS "CourseCertificate_studentId_courseId_key" ON "CourseCertificate"("studentId", "courseId");
CREATE INDEX IF NOT EXISTS "CourseCertificate_studentId_idx" ON "CourseCertificate"("studentId");
CREATE INDEX IF NOT EXISTS "CourseCertificate_courseId_idx" ON "CourseCertificate"("courseId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "LessonBookmark" ADD CONSTRAINT "LessonBookmark_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LessonBookmark" ADD CONSTRAINT "LessonBookmark_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CourseCertificate" ADD CONSTRAINT "CourseCertificate_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CourseCertificate" ADD CONSTRAINT "CourseCertificate_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
