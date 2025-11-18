-- Chapter Guide Tables Migration
-- Run this in pgAdmin to create the new tables

-- ChapterTag: Maps chapters to their tags across all categories
CREATE TABLE "ChapterTag" (
    "id" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChapterTag_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChapterTag_tag_idx" ON "ChapterTag"("tag");
CREATE INDEX "ChapterTag_chapter_idx" ON "ChapterTag"("chapter");
CREATE INDEX "ChapterTag_category_idx" ON "ChapterTag"("category");

-- ChapterContent: Chapter summaries and context
CREATE TABLE "ChapterContent" (
    "id" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "leadingContext" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChapterContent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChapterContent_chapter_key" ON "ChapterContent"("chapter");
CREATE INDEX "ChapterContent_chapter_idx" ON "ChapterContent"("chapter");

-- ChapterQuestion: Generic reflection questions for each chapter
CREATE TABLE "ChapterQuestion" (
    "id" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChapterQuestion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChapterQuestion_chapter_key" ON "ChapterQuestion"("chapter");
CREATE INDEX "ChapterQuestion_chapter_idx" ON "ChapterQuestion"("chapter");

-- TagChapterQuestion: Tag-specific reflection questions
CREATE TABLE "TagChapterQuestion" (
    "id" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TagChapterQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TagChapterQuestion_tag_chapter_idx" ON "TagChapterQuestion"("tag", "chapter");
CREATE INDEX "TagChapterQuestion_chapter_idx" ON "TagChapterQuestion"("chapter");
CREATE INDEX "TagChapterQuestion_tag_idx" ON "TagChapterQuestion"("tag");

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Chapter Guide tables created successfully!';
END $$;
