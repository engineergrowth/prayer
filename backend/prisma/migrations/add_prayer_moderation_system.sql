-- Add moderation warning count to User table
ALTER TABLE "User" ADD COLUMN "moderationWarningCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable: PrayerModerationLog
CREATE TABLE "PrayerModerationLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestText" TEXT NOT NULL,
    "moderationTier" INTEGER NOT NULL,
    "aiReasoning" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerModerationLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrayerModerationLog_userId_idx" ON "PrayerModerationLog"("userId");

-- CreateIndex
CREATE INDEX "PrayerModerationLog_moderationTier_idx" ON "PrayerModerationLog"("moderationTier");

-- CreateIndex
CREATE INDEX "PrayerModerationLog_createdAt_idx" ON "PrayerModerationLog"("createdAt");

-- CreateIndex
CREATE INDEX "PrayerModerationLog_userId_moderationTier_idx" ON "PrayerModerationLog"("userId", "moderationTier");

-- AddForeignKey
ALTER TABLE "PrayerModerationLog" ADD CONSTRAINT "PrayerModerationLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
