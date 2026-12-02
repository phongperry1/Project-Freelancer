-- AlterTable: Classify courses into key-gated (activation key required) vs free enrollment
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "requiresKey" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable: Persistent auth security state (OTP challenges, lockouts, rate-limit buckets)
CREATE TABLE IF NOT EXISTS "AuthSecurityState" (
    "key" VARCHAR(180) NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "payload" JSONB NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "AuthSecurityState_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "AuthSecurityState_kind_idx" ON "AuthSecurityState"("kind");
CREATE INDEX IF NOT EXISTS "AuthSecurityState_expiresAt_idx" ON "AuthSecurityState"("expiresAt");
