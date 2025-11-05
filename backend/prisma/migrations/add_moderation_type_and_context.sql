-- CreateEnum: ModerationType
CREATE TYPE "ModerationType" AS ENUM ('PRAYER_REQUEST', 'PRAYER_MESSAGE');

-- AlterTable: PrayerModerationLog - Add type and contextText columns
ALTER TABLE "PrayerModerationLog" ADD COLUMN "type" "ModerationType" NOT NULL DEFAULT 'PRAYER_REQUEST';
ALTER TABLE "PrayerModerationLog" ADD COLUMN "contextText" TEXT;

-- CreateIndex
CREATE INDEX "PrayerModerationLog_type_idx" ON "PrayerModerationLog"("type");
