-- Adds VerseOfDay table to store the single authoritative verse reference per day
CREATE TABLE IF NOT EXISTS "VerseOfDay" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "date" DATE NOT NULL UNIQUE,
  "verseRef" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION update_verse_of_day_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_verse_of_day_updated_at ON "VerseOfDay";
CREATE TRIGGER set_verse_of_day_updated_at
BEFORE UPDATE ON "VerseOfDay"
FOR EACH ROW
EXECUTE FUNCTION update_verse_of_day_updated_at();
