-- AlterTable: Store optional 1-5 course rating snapshot with each lesson feedback
ALTER TABLE "LessonFeedback" ADD COLUMN IF NOT EXISTS "rating" INTEGER;
