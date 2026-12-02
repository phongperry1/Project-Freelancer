-- DropIndex: Allow multiple feedback posts per student on a lesson
DROP INDEX IF EXISTS "LessonFeedback_lessonId_studentId_key";

-- CreateIndex: Preserve composite lookup performance
CREATE INDEX IF NOT EXISTS "LessonFeedback_lessonId_studentId_idx" ON "LessonFeedback"("lessonId", "studentId");
