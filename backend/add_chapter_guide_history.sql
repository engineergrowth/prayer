-- Add ChapterGuideHistory table for Chapter Guide feature
-- Run this in pgadmin if Prisma migrations are not working

-- Create the ChapterGuideHistory table
CREATE TABLE IF NOT EXISTS "ChapterGuideHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chapterRef" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChapterGuideHistory_pkey" PRIMARY KEY ("id")
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS "ChapterGuideHistory_userId_createdAt_idx" ON "ChapterGuideHistory"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "ChapterGuideHistory_userId_chapterRef_idx" ON "ChapterGuideHistory"("userId", "chapterRef");

-- Add foreign key constraint to User table
ALTER TABLE "ChapterGuideHistory"
ADD CONSTRAINT "ChapterGuideHistory_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

-- Verify the table was created
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_name = 'ChapterGuideHistory'
ORDER BY ordinal_position;
