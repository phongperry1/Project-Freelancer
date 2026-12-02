-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "QuestionDifficulty" AS ENUM ('RECOGNITION', 'UNDERSTANDING', 'APPLICATION', 'HIGH_APPLICATION');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LessonUnderstanding" AS ENUM ('EASY', 'NEED_EXPLANATION');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: QuestionBankItem
CREATE TABLE IF NOT EXISTS "QuestionBankItem" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "teacherId" UUID NOT NULL,
    "courseId" UUID,
    "topic" VARCHAR(150) NOT NULL,
    "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'UNDERSTANDING',
    "type" "QuestionType" NOT NULL DEFAULT 'SINGLE_CHOICE',
    "content" TEXT NOT NULL,
    "solutionText" TEXT,
    "solutionFileUrl" VARCHAR(500),
    "isShared" BOOLEAN NOT NULL DEFAULT true,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionBankItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "QuestionBankItem_teacherId_idx" ON "QuestionBankItem"("teacherId");
CREATE INDEX IF NOT EXISTS "QuestionBankItem_courseId_idx" ON "QuestionBankItem"("courseId");
CREATE INDEX IF NOT EXISTS "QuestionBankItem_topic_idx" ON "QuestionBankItem"("topic");
CREATE INDEX IF NOT EXISTS "QuestionBankItem_difficulty_idx" ON "QuestionBankItem"("difficulty");
CREATE INDEX IF NOT EXISTS "QuestionBankItem_isShared_idx" ON "QuestionBankItem"("isShared");

DO $$ BEGIN
  ALTER TABLE "QuestionBankItem" ADD CONSTRAINT "QuestionBankItem_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "QuestionBankItem" ADD CONSTRAINT "QuestionBankItem_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: QuestionBankOption
CREATE TABLE IF NOT EXISTS "QuestionBankOption" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "questionId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "QuestionBankOption_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "QuestionBankOption_questionId_sortOrder_key" ON "QuestionBankOption"("questionId", "sortOrder");
CREATE INDEX IF NOT EXISTS "QuestionBankOption_questionId_idx" ON "QuestionBankOption"("questionId");

DO $$ BEGIN
  ALTER TABLE "QuestionBankOption" ADD CONSTRAINT "QuestionBankOption_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "QuestionBankItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: LessonFeedback
CREATE TABLE IF NOT EXISTS "LessonFeedback" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lessonId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "understanding" "LessonUnderstanding" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LessonFeedback_lessonId_studentId_key" ON "LessonFeedback"("lessonId", "studentId");
CREATE INDEX IF NOT EXISTS "LessonFeedback_lessonId_idx" ON "LessonFeedback"("lessonId");
CREATE INDEX IF NOT EXISTS "LessonFeedback_studentId_idx" ON "LessonFeedback"("studentId");
CREATE INDEX IF NOT EXISTS "LessonFeedback_understanding_idx" ON "LessonFeedback"("understanding");

DO $$ BEGIN
  ALTER TABLE "LessonFeedback" ADD CONSTRAINT "LessonFeedback_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "LessonFeedback" ADD CONSTRAINT "LessonFeedback_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: CourseReview
CREATE TABLE IF NOT EXISTS "CourseReview" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "courseId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CourseReview_courseId_studentId_key" ON "CourseReview"("courseId", "studentId");
CREATE INDEX IF NOT EXISTS "CourseReview_courseId_idx" ON "CourseReview"("courseId");
CREATE INDEX IF NOT EXISTS "CourseReview_studentId_idx" ON "CourseReview"("studentId");

DO $$ BEGIN
  ALTER TABLE "CourseReview" ADD CONSTRAINT "CourseReview_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "CourseReview" ADD CONSTRAINT "CourseReview_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: AdminAuditLog
CREATE TABLE IF NOT EXISTS "AdminAuditLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actorId" UUID,
    "actorName" VARCHAR(150) NOT NULL,
    "actorEmail" VARCHAR(255) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "targetType" VARCHAR(40) NOT NULL,
    "targetId" VARCHAR(100),
    "targetLabel" VARCHAR(255),
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AdminAuditLog_actorId_idx" ON "AdminAuditLog"("actorId");
CREATE INDEX IF NOT EXISTS "AdminAuditLog_action_idx" ON "AdminAuditLog"("action");
CREATE INDEX IF NOT EXISTS "AdminAuditLog_targetType_idx" ON "AdminAuditLog"("targetType");
CREATE INDEX IF NOT EXISTS "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");

DO $$ BEGIN
  ALTER TABLE "AdminAuditLog" ADD CONSTRAINT "AdminAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
