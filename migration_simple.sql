-- ========================================================
-- PRAYER SYSTEM UPGRADE - DATABASE MIGRATION (SIMPLE VERSION)
-- Safe to run on production - Only adds indexes (no data changes)
-- Estimated time: 2-5 seconds for 100K records
-- ========================================================

-- This version uses regular CREATE INDEX (not CONCURRENTLY)
-- Works in pgAdmin without issues
-- Tables will be briefly locked during index creation (2-3 seconds each)

-- ========================================================
-- STEP 1: Add composite index on PrayerRequest
-- ========================================================

CREATE INDEX IF NOT EXISTS "PrayerRequest_status_createdAt_idx" 
ON "PrayerRequest"("status", "createdAt");

-- ========================================================
-- STEP 2: Add composite index on PrayerMatch (cleanup)
-- ========================================================

CREATE INDEX IF NOT EXISTS "PrayerMatch_status_createdAt_idx" 
ON "PrayerMatch"("status", "createdAt");

-- ========================================================
-- STEP 3: Add composite index on PrayerMatch (user lookups)
-- ========================================================

CREATE INDEX IF NOT EXISTS "PrayerMatch_intercessorUserId_status_idx" 
ON "PrayerMatch"("intercessorUserId", "status");

-- ========================================================
-- STEP 4: Verify all indexes created successfully
-- ========================================================

SELECT 
  schemaname, 
  tablename, 
  indexname,
  pg_size_pretty(pg_relation_size(indexname::regclass)) as index_size
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('PrayerRequest', 'PrayerMatch')
AND indexname LIKE '%_status_%'
ORDER BY tablename, indexname;

-- Expected output: 3 new indexes shown

-- ========================================================
-- STEP 5: OPTIONAL - Clean up any stuck IN_PRAYER requests
-- ========================================================

SELECT COUNT(*) as stuck_requests 
FROM "PrayerRequest" 
WHERE status = 'IN_PRAYER'
AND id NOT IN (
  SELECT "requestId" 
  FROM "PrayerMatch" 
  WHERE status = 'PENDING'
);

-- If count > 0, uncomment this to fix:
/*
UPDATE "PrayerRequest" 
SET status = 'ACTIVE' 
WHERE status = 'IN_PRAYER' 
AND id NOT IN (
  SELECT "requestId" 
  FROM "PrayerMatch" 
  WHERE status = 'PENDING'
);
*/

-- ========================================================
-- STEP 6: Analyze tables
-- ========================================================

ANALYZE "PrayerRequest";
ANALYZE "PrayerMatch";

-- ========================================================
-- STEP 7: Test query performance
-- ========================================================

EXPLAIN ANALYZE 
SELECT * FROM "PrayerRequest" 
WHERE status = 'ACTIVE' 
ORDER BY "createdAt" ASC 
LIMIT 1;

-- Expected output should show:
-- "Index Scan using PrayerRequest_status_createdAt_idx"

-- ========================================================
-- SUCCESS! 🎉
-- ========================================================

SELECT 
  'Migration completed successfully! ✅' as status,
  COUNT(*) as total_indexes
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('PrayerRequest', 'PrayerMatch')
AND indexname LIKE '%_status_%';

-- Expected: total_indexes = 3

