-- AlterTable: Add anti-cheat metrics on AssessmentSubmission
ALTER TABLE "AssessmentSubmission"
  ADD COLUMN IF NOT EXISTS "tabSwitchCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "fullscreenExitCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "violationLogs" JSONB;

-- CreateTable: AssessmentAttemptDraft
CREATE TABLE IF NOT EXISTS "AssessmentAttemptDraft" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "assessmentId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "questionOrder" JSONB,
    "answers" JSONB,
    "flaggedQuestionIds" JSONB,
    "tabSwitchCount" INTEGER NOT NULL DEFAULT 0,
    "fullscreenExitCount" INTEGER NOT NULL DEFAULT 0,
    "violationLogs" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentAttemptDraft_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AssessmentAttemptDraft_assessmentId_studentId_key" ON "AssessmentAttemptDraft"("assessmentId", "studentId");
CREATE INDEX IF NOT EXISTS "AssessmentAttemptDraft_assessmentId_idx" ON "AssessmentAttemptDraft"("assessmentId");
CREATE INDEX IF NOT EXISTS "AssessmentAttemptDraft_studentId_idx" ON "AssessmentAttemptDraft"("studentId");

DO $$ BEGIN
  ALTER TABLE "AssessmentAttemptDraft" ADD CONSTRAINT "AssessmentAttemptDraft_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AssessmentAttemptDraft" ADD CONSTRAINT "AssessmentAttemptDraft_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
