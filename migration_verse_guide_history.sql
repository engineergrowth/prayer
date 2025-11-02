-- ========================================================
-- VERSE GUIDE HISTORY - DATABASE MIGRATION
-- Safe to run on production - Only adds new table and indexes
-- Estimated time: 2-5 seconds
-- ========================================================

-- This migration adds the VerseGuideHistory table to track
-- the last 60 verses shown to users in the Verse Guide feature
-- This prevents repetition by excluding recently shown verses

-- ========================================================
-- STEP 1: Create VerseGuideHistory table
-- ========================================================

CREATE TABLE IF NOT EXISTS "VerseGuideHistory" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "verseRef" TEXT NOT NULL,
  "verseText" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "VerseGuideHistory_pkey" PRIMARY KEY ("id")
);

-- ========================================================
-- STEP 2: Add foreign key constraint to User table
-- ========================================================

ALTER TABLE "VerseGuideHistory" 
ADD CONSTRAINT "VerseGuideHistory_userId_fkey" 
FOREIGN KEY ("userId") REFERENCES "User"("id") 
ON DELETE CASCADE 
ON UPDATE CASCADE;

-- ========================================================
-- STEP 3: Add composite index for efficient queries by userId and createdAt
-- ========================================================

CREATE INDEX IF NOT EXISTS "VerseGuideHistory_userId_createdAt_idx" 
ON "VerseGuideHistory"("userId", "createdAt");

-- ========================================================
-- STEP 4: Add composite index for userId and verseRef lookups
-- ========================================================

CREATE INDEX IF NOT EXISTS "VerseGuideHistory_userId_verseRef_idx" 
ON "VerseGuideHistory"("userId", "verseRef");

-- ========================================================
-- STEP 5: Verify table was created successfully
-- ========================================================

SELECT 
  schemaname, 
  tablename, 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'VerseGuideHistory'
ORDER BY ordinal_position;

-- Expected output: 7 columns (id, userId, verseRef, verseText, subject, type, createdAt)

-- ========================================================
-- STEP 6: Verify indexes were created successfully
-- ========================================================

SELECT 
  schemaname, 
  tablename, 
  indexname,
  pg_size_pretty(pg_relation_size(indexname::regclass)) as index_size
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename = 'VerseGuideHistory'
ORDER BY indexname;

-- Expected output: 3 indexes (primary key + 2 composite indexes)

-- ========================================================
-- STEP 7: Verify foreign key constraint was created
-- ========================================================

SELECT
  tc.constraint_name,
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name,
  rc.delete_rule,
  rc.update_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
  ON rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_name = 'VerseGuideHistory';

-- Expected output: 1 foreign key constraint linking to User table

-- ========================================================
-- STEP 8: Analyze table for query optimization
-- ========================================================

ANALYZE "VerseGuideHistory";

-- ========================================================
-- STEP 9: Test query performance (get last 60 verses for a user)
-- ========================================================

-- This query should use the userId_createdAt index
-- Note: Replace 'test-user-id' with an actual userId if you want to test

EXPLAIN ANALYZE 
SELECT "verseRef" 
FROM "VerseGuideHistory" 
WHERE "userId" = 'test-user-id' 
ORDER BY "createdAt" DESC 
LIMIT 60;

-- Expected output should show:
-- "Index Scan using VerseGuideHistory_userId_createdAt_idx"

-- ========================================================
-- SUCCESS! 🎉
-- ========================================================

SELECT 
  'Migration completed successfully! ✅' as status,
  COUNT(*) as total_indexes
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename = 'VerseGuideHistory';

-- Expected: total_indexes = 3 (primary key + 2 composite indexes)

