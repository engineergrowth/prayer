-- High-concurrency indexes for prayer request workflows

CREATE INDEX IF NOT EXISTS "idx_prayer_request_status_created_at"
  ON "PrayerRequest" ("status", "createdAt");

CREATE INDEX IF NOT EXISTS "idx_prayer_request_active_created_at"
  ON "PrayerRequest" ("createdAt")
  WHERE "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "idx_prayer_match_status_created_at"
  ON "PrayerMatch" ("status", "createdAt");

CREATE INDEX IF NOT EXISTS "idx_prayer_match_pending_created_at"
  ON "PrayerMatch" ("createdAt")
  WHERE "status" = 'PENDING';

CREATE INDEX IF NOT EXISTS "idx_prayer_match_request_intercessor"
  ON "PrayerMatch" ("requestId", "intercessorUserId");

CREATE INDEX IF NOT EXISTS "idx_prayer_skip_request_intercessor"
  ON "PrayerSkip" ("requestId", "intercessorUserId");

