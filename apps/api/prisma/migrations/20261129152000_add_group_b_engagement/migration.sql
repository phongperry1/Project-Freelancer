-- AlterTable: Add customizable weekly lesson study goal on User
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "weeklyGoalLessons" INTEGER NOT NULL DEFAULT 5;

-- CreateTable: AssessmentReminderLog to avoid duplicate 24h / 2h deadline reminders
CREATE TABLE IF NOT EXISTS "AssessmentReminderLog" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assessmentId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "reminderType" VARCHAR(20) NOT NULL,
    "sentAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AssessmentReminderLog_assessmentId_studentId_reminderType_key" ON "AssessmentReminderLog"("assessmentId", "studentId", "reminderType");
CREATE INDEX IF NOT EXISTS "AssessmentReminderLog_assessmentId_idx" ON "AssessmentReminderLog"("assessmentId");
CREATE INDEX IF NOT EXISTS "AssessmentReminderLog_studentId_idx" ON "AssessmentReminderLog"("studentId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "AssessmentReminderLog" ADD CONSTRAINT "AssessmentReminderLog_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AssessmentReminderLog" ADD CONSTRAINT "AssessmentReminderLog_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
