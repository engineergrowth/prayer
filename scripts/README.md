# Bible Chapter Generation Scripts

These scripts generate comprehensive metadata for all 1,189 Bible chapters using Gemini AI.

## Overview

**Purpose:** Pre-generate all chapter data to eliminate AI calls at runtime for instant, consistent user experience.

**Input:** `NLT_bible.json` (Bible text)
**Output:** 3 JSON files in `scripts/output/`

## Scripts

### 1. `generate_tags.ts` - Chapter Tags
- **Model:** Gemini 2.5-flash
- **Output:** `chapter_tags.json`
- **Content:** Tags from 4 categories (Topics, Feelings, Challenges, Life Stages)
- **Runtime:** ~20 minutes (1,189 chapters × 1 second delay)
- **Status:** ✅ Complete

### 2. `generate_summaries.ts` - Summaries & Context
- **Model:** Gemini 2.5-flash
- **Output:** `chapter_summaries.json`
- **Content:** Chapter summary, leading context (with FULL previous chapter history)
- **Context:** Uses ALL previous chapters (Gemini's 1M context window)
- **Runtime:** ~20 minutes
- **Status:** ✅ Complete

### 3. `generate_questions.ts` - Generic Reflection Questions
- **Model:** Gemini 2.5-flash
- **Output:** `chapter_questions.json`
- **Content:** 3 generic reflection questions per chapter (translation-agnostic)
- **Runtime:** ~20 minutes
- **Status:** ⚠️ Partial (stopped after 18 chapters - not needed for tag-based flow)

### 4. `generate_tag_questions.ts` - Tag-Specific Reflection Questions
- **Model:** Gemini 2.5-flash
- **Output:** `tag_chapter_questions.json`
- **Content:** 3 tag-specific questions per tag-chapter pair
- **Total Pairs:** 16,684 (based on actual tag assignments)
- **Runtime:** ~4-5 hours
- **Status:** 🔄 Currently running

### 5. `import_to_database.ts` - Database Import
- **Purpose:** Import all generated JSON into PostgreSQL
- **Tables:** ChapterTag, ChapterContent, ChapterQuestion, TagChapterQuestion
- **Runtime:** ~30-60 seconds
- **Status:** ⏳ Ready to run after tag-questions complete

## Installation

```bash
cd scripts
npm install
```

## Prerequisites

1. **NLT_bible.json** must exist in project root
2. **VERTEX_AI_API_KEY** must be set in `backend/.env`

## Usage

### Run Individual Scripts

```bash
# Generate tags only
npm run generate:tags

# Generate questions only
npm run generate:questions

# Generate summaries only
npm run generate:summaries
```

### Run All Scripts (Sequential)

```bash
npm run generate:all
```

**Total runtime:** ~60 minutes for all 1,189 chapters × 3 scripts

## Resumability

All scripts support **automatic resume**:
- Output files are saved after each chapter
- If script crashes or is interrupted, just re-run it
- Already-processed chapters are skipped automatically
- Progress is preserved

## Rate Limiting

- **Delay:** 1 second between API calls (60 calls/minute)
- **Error delay:** 3 seconds after errors
- **Conservative approach:** Respects Gemini API rate limits

## Output Files

### `chapter_tags.json`
```json
{
  "Genesis 1": {
    "topics": ["God's Character", "Worship", "Rest"],
    "feelings": ["Peaceful", "Joyful"],
    "challenges": [],
    "lifeStages": ["New Believer"]
  },
  "Romans 8": {
    "topics": ["Hope", "God's Promises", "Eternal Life"],
    "feelings": ["Hopeful", "Encouraged"],
    "challenges": ["Suffering", "Doubt"],
    "lifeStages": []
  }
}
```

### `chapter_questions.json`
```json
{
  "Genesis 1": [
    "What does this chapter reveal about God's character and creative power?",
    "How does the pattern of God creating and calling things 'good' speak to your understanding of worth?",
    "Where might God be inviting you to rest, as He modeled on the seventh day?"
  ]
}
```

### `chapter_summaries.json`
```json
{
  "Genesis 1": {
    "summary": "Genesis 1 describes the orderly creation of the universe over six days, with God speaking everything into existence and declaring it good. Humanity is created in God's image on the sixth day, given responsibility to care for creation. God rests on the seventh day, establishing a pattern of work and rest.",
    "leadingContext": ""
  },
  "Genesis 2": {
    "summary": "Genesis 2 provides a more intimate account of humanity's creation, focusing on God forming Adam from dust and Eve from Adam's rib. God plants the Garden of Eden and gives Adam responsibility to care for it, with one prohibition: don't eat from the tree of knowledge of good and evil. The chapter establishes marriage as God's design.",
    "leadingContext": "After the sweeping account of creation in Genesis 1, where God brings order to chaos and creates humanity in His image, chapter 2 zooms in to give us a closer look at the sixth day."
  },
  "Genesis 50": {
    "summary": "Genesis 50 concludes the book with Joseph's death and burial in Egypt. Before dying, Joseph reassures his brothers of God's sovereign plan, forgiving them and affirming that God meant their betrayal for good. He makes the Israelites promise to carry his bones back to Canaan when God leads them home.",
    "leadingContext": "Throughout Genesis 1-49, we've seen God's faithfulness from creation through the patriarchs Abraham, Isaac, and Jacob. Joseph was sold into slavery by his brothers but rose to become Egypt's second-in-command, saving his family from famine and bringing them to Egypt where they multiplied into a great nation."
  }
}
```

## Monitoring Progress

Scripts output progress in real-time:
```
[1/1189] Processing: Genesis 1
  ✅ Tags: 3 topics, 2 feelings, 0 challenges, 1 life stages

[2/1189] Processing: Genesis 2
  ✅ Tags: 2 topics, 1 feelings, 0 challenges, 2 life stages
```

## Error Handling

- **Automatic retry:** Built-in retry logic for transient errors
- **Graceful continuation:** Errors logged but don't stop the script
- **Error count:** Final summary shows total errors
- **Manual review:** Review error logs and re-run to fill gaps

## Cost Estimation

**Total API Calls:** 3,567 (1,189 chapters × 3 scripts)

**Approximate Cost:**
- Gemini 2.5-flash: $0.075 per 1M input tokens
- Gemini 2.0-flash-exp: Free during preview (as of Dec 2024)
- Estimated total: < $5 for complete generation

**One-time cost for infinite scalability!**

## Database Import

After all generation scripts complete:

### 1. Create Database Tables

Already done via pgAdmin! Tables created:
- `ChapterTag` - Tag assignments for each chapter
- `ChapterContent` - Summaries and leading context
- `ChapterQuestion` - Generic reflection questions (optional)
- `TagChapterQuestion` - Tag-specific reflection questions

### 2. Import Generated Data

```bash
cd scripts
npm run import:database
```

This imports all JSON files into PostgreSQL:
- `chapter_tags.json` → 16,684 tag assignments
- `chapter_summaries.json` → 1,189 summaries with context
- `chapter_questions.json` → 18 generic questions (partial)
- `tag_chapter_questions.json` → 16,684 tag-specific questions

**Runtime:** ~30-60 seconds for full import

### 3. Verify Import

```bash
cd backend
npx prisma studio
```

Opens Prisma Studio GUI to browse imported data.

## Next Steps

After database import:

1. **Update backend API endpoint** - Switch from AI calls to database queries
2. **Update frontend UI** - Support 4 tag categories (Topics, Feelings, Challenges, Life Stages)
3. **Remove old AI implementation** - Clean up generateSubjectChapters, generateChapterBackground
4. **Test tag-based flow** - User clicks tag → gets chapter with tag-specific questions
5. **Deploy** - Push to Railway with new chapter guide system

## Tag Taxonomy Reference

See `tag_taxonomy.md` for complete list of:
- 36 Topics
- 18 Feelings
- 24 Challenges
- 19 Life Stages

**Total: 97 tags across 4 categories**

## Troubleshooting

### "VERTEX_AI_API_KEY not found"
- Ensure `backend/.env` has `VERTEX_AI_API_KEY=your_key_here`
- Scripts load from `../backend/.env` by default

### "Chapter not found"
- Verify `NLT_bible.json` exists in project root
- Check JSON structure matches expected format

### Rate limit errors
- Scripts already have 1-second delays
- If still hitting limits, increase delay in script files

### Out of memory
- Process 1 book at a time by modifying script
- Increase Node.js memory: `node --max-old-space-size=4096`

## Technical Notes

### Why NLT-based metadata?
- Conceptual content (themes, emotions, topics) is translation-independent
- Romans 8 is about hope whether you read NLT, KJV, or NASB
- **Bible text itself** is still fetched dynamically per user's translation preference

### Why separate files?
- **Flexibility:** Can regenerate one type without affecting others
- **Maintainability:** Easy to update tags without regenerating summaries
- **Debugging:** Can verify each output independently

### Why this architecture?
- **Speed:** Database lookup (<100ms) vs AI call (2-3 seconds)
- **Cost:** One-time generation vs millions of API calls
- **Consistency:** Same chapter always returns same content
- **Scalability:** 1 million users = same pre-generated data

---

**Ready to generate!** Run `npm run generate:all` and come back in ~1 hour.
