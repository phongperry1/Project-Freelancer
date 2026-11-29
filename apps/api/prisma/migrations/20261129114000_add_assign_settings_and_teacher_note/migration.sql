-- AlterTable
ALTER TABLE "CourseEnrollment" ADD COLUMN "teacherNote" TEXT;

-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN "assignSettings" JSONB;
