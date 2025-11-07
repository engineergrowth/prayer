-- Combined migration script for PrayerModerationLog table
-- This script is idempotent - safe to run multiple times

-- Step 1: Create ModerationType enum if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ModerationType') THEN
        CREATE TYPE "ModerationType" AS ENUM ('PRAYER_REQUEST', 'PRAYER_MESSAGE');
    END IF;
END $$;

-- Step 2: Add type column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'PrayerModerationLog' AND column_name = 'type'
    ) THEN
        ALTER TABLE "PrayerModerationLog" ADD COLUMN "type" "ModerationType" NOT NULL DEFAULT 'PRAYER_REQUEST';
    END IF;
END $$;

-- Step 3: Add contextText column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'PrayerModerationLog' AND column_name = 'contextText'
    ) THEN
        ALTER TABLE "PrayerModerationLog" ADD COLUMN "contextText" TEXT;
    END IF;
END $$;

-- Step 4: Add reviewed column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'PrayerModerationLog' AND column_name = 'reviewed'
    ) THEN
        ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewed" BOOLEAN NOT NULL DEFAULT false;
    END IF;
END $$;

-- Step 5: Add reviewedAt column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'PrayerModerationLog' AND column_name = 'reviewedAt'
    ) THEN
        ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewedAt" TIMESTAMP(3);
    END IF;
END $$;

-- Step 6: Add reviewedBy column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'PrayerModerationLog' AND column_name = 'reviewedBy'
    ) THEN
        ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewedBy" TEXT;
    END IF;
END $$;

-- Step 7: Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS "PrayerModerationLog_type_idx" ON "PrayerModerationLog"("type");
CREATE INDEX IF NOT EXISTS "PrayerModerationLog_reviewed_moderationTier_idx" ON "PrayerModerationLog"("reviewed", "moderationTier");

-- Step 8: Ensure moderationWarningCount exists on User table
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'User' AND column_name = 'moderationWarningCount'
    ) THEN
        ALTER TABLE "User" ADD COLUMN "moderationWarningCount" INTEGER NOT NULL DEFAULT 0;
    END IF;
END $$;

