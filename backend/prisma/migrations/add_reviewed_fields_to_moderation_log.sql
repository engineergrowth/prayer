-- Add review tracking fields to PrayerModerationLog
ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewed" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewedAt" TIMESTAMP(3);
ALTER TABLE "PrayerModerationLog" ADD COLUMN "reviewedBy" TEXT;

-- CreateIndex for efficient querying of unreviewed Tier 2/3
CREATE INDEX "PrayerModerationLog_reviewed_moderationTier_idx" ON "PrayerModerationLog"("reviewed", "moderationTier");
