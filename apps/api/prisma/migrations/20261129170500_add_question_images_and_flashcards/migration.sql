-- AlterTable: Add imageUrl to Question, QuestionOption, QuestionBankItem, QuestionBankOption
ALTER TABLE "Question"
  ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR(500);

ALTER TABLE "QuestionOption"
  ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR(500);

ALTER TABLE "QuestionBankItem"
  ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR(500);

ALTER TABLE "QuestionBankOption"
  ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR(500);

-- CreateTable: LessonFlashcard
CREATE TABLE IF NOT EXISTS "LessonFlashcard" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lessonId" UUID NOT NULL,
    "frontText" TEXT NOT NULL,
    "backText" TEXT NOT NULL,
    "hint" VARCHAR(255),
    "imageUrl" VARCHAR(500),
    "sortOrder" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonFlashcard_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LessonFlashcard_lessonId_idx" ON "LessonFlashcard"("lessonId");
CREATE INDEX IF NOT EXISTS "LessonFlashcard_lessonId_sortOrder_idx" ON "LessonFlashcard"("lessonId", "sortOrder");

DO $$ BEGIN
  ALTER TABLE "LessonFlashcard" ADD CONSTRAINT "LessonFlashcard_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable: FlashcardProgress
CREATE TABLE IF NOT EXISTS "FlashcardProgress" (
    "studentId" UUID NOT NULL,
    "flashcardId" UUID NOT NULL,
    "isMastered" BOOLEAN NOT NULL DEFAULT false,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "lastReviewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlashcardProgress_pkey" PRIMARY KEY ("studentId", "flashcardId")
);

CREATE INDEX IF NOT EXISTS "FlashcardProgress_flashcardId_idx" ON "FlashcardProgress"("flashcardId");

DO $$ BEGIN
  ALTER TABLE "FlashcardProgress" ADD CONSTRAINT "FlashcardProgress_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "FlashcardProgress" ADD CONSTRAINT "FlashcardProgress_flashcardId_fkey" FOREIGN KEY ("flashcardId") REFERENCES "LessonFlashcard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
