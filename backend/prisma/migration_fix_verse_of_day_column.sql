-- Ensure VerseOfDay table exposes a verseRef column for Prisma
ALTER TABLE "VerseOfDay"
  ADD COLUMN IF NOT EXISTS "verseRef" TEXT;

-- If a legacy "reference" column exists, copy data into verseRef then drop it
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'VerseOfDay'
      AND column_name = 'reference'
  ) THEN
    EXECUTE 'UPDATE "VerseOfDay" SET "verseRef" = COALESCE("verseRef", "reference")';
    EXECUTE 'ALTER TABLE "VerseOfDay" DROP COLUMN "reference"';
  END IF;
END $$;
