# Chapter Guide V2 Migration Plan

## Overview
Migrating from AI-generated chapter selection to pre-generated database content for instant responses and better UX.

---

## What Changed

### Old Implementation (AI-based)
- **Endpoint:** POST `/bible/subject-chapters`
- **Flow:**
  1. User sends `{ subject, type: 'topic' | 'mood' }`
  2. AI picks 1 relevant chapter (`generateSubjectChapters`)
  3. AI generates background (`generateChapterBackground`)
  4. Returns chapter + AI-generated content
- **Performance:** 2-3 seconds per request (AI calls)
- **Cost:** ~$0.01 per request
- **Limitations:** Only 2 types (topic/mood), generic matching

### New Implementation (Database-backed)
- **Endpoint:** POST `/bible/tag-chapters`
- **Flow:**
  1. User sends `{ tag, category?: 'topics' | 'feelings' | 'challenges' | 'lifeStages' }`
  2. Query database for chapters with that tag
  3. Pick random chapter (excluding recent 90)
  4. Fetch pre-generated content from database
  5. Return chapter + database content
- **Performance:** <100ms per request (database query)
- **Cost:** $0 (one-time generation cost already paid)
- **Benefits:** 4 tag categories, 97 total tags, tag-specific questions

---

## New API Endpoints

### 1. POST `/bible/tag-chapters` - Get Chapter for Tag
**Request:**
```json
{
  "tag": "Anxiety",
  "category": "feelings" // optional - if omitted, searches all categories
}
```

**Response:**
```json
{
  "success": true,
  "subject": "Anxiety",
  "type": "feelings",
  "category": "feelings",
  "chapter": {
    "ref": "Philippians 4"
  },
  "background": {
    "literaryGenre": "Epistolary (Letter)",
    "chapterSummary": "Paul encourages the Philippians to rejoice in the Lord...",
    "leadingUpToThis": "Throughout this letter, Paul has been...",
    "keyThemes": [], // Removed - user already clicked tag
    "studyQuestions": [
      "How does God's peace guard your anxious heart today?",
      "What worry are you invited to bring to God in prayer?",
      "Where do you need to trust God's presence right now?"
    ]
  }
}
```

**Tag-specific questions:** Questions are tailored to WHY the user clicked "Anxiety" (not generic chapter questions).

---

### 2. GET `/bible/tags` - Get All Available Tags
**Response:**
```json
{
  "success": true,
  "tags": {
    "topics": [
      { "tag": "Hope", "count": 247 },
      { "tag": "Faith", "count": 189 },
      ...
    ],
    "feelings": [
      { "tag": "Anxious", "count": 145 },
      { "tag": "Peaceful", "count": 98 },
      ...
    ],
    "challenges": [
      { "tag": "Anxiety", "count": 132 },
      { "tag": "Sobriety", "count": 7 },
      ...
    ],
    "lifeStages": [
      { "tag": "Parenting", "count": 45 },
      { "tag": "Marriage", "count": 67 },
      ...
    ]
  }
}
```

Use this to build your tag selection UI in the frontend.

---

### 3. GET `/bible/tags/:category` - Get Tags for One Category
**Example:** GET `/bible/tags/feelings`

**Response:**
```json
{
  "success": true,
  "category": "feelings",
  "tags": [
    { "tag": "Anxious", "count": 145 },
    { "tag": "Joyful", "count": 89 },
    { "tag": "Peaceful", "count": 98 }
  ]
}
```

---

## Migration Steps

### ✅ Already Complete
1. Created 4 database tables (ChapterTag, ChapterContent, ChapterQuestion, TagChapterQuestion)
2. Generated Prisma client with new models
3. Created generation scripts (tags, summaries, questions complete)
4. Created new API routes file: `bible_chapter_guide_v2.ts`

### ⏳ Pending (After tag-questions generation completes)
1. **Import data to database:**
   ```bash
   cd scripts
   npm run import:database
   ```

2. **Update backend app.ts to use new routes:**
   ```typescript
   // In src/index.ts or src/app.ts
   import { bibleChapterGuideV2Routes } from './routes/bible_chapter_guide_v2';

   // Replace or add alongside old route:
   app.use('/bible', bibleChapterGuideV2Routes);
   ```

3. **Update frontend to use new endpoint:**
   - Change from POST `/bible/subject-chapters` to POST `/bible/tag-chapters`
   - Update request body from `{ subject, type }` to `{ tag, category }`
   - Add UI for 4 tag categories (Topics, Feelings, Challenges, Life Stages)

4. **Test locally:**
   - Verify tag selection works
   - Verify random chapter selection
   - Verify tag-specific questions appear
   - Check exclusion logic (no repeated chapters)

5. **Deploy to Railway:**
   - Push updated backend
   - Verify database connection works from Railway
   - Frontend should automatically use new API

6. **Remove old implementation (optional cleanup):**
   - Remove `generateSubjectChapters()` from `ai.ts`
   - Remove `generateChapterBackground()` from `ai.ts`
   - Remove POST `/bible/subject-chapters` from `bible.ts`
   - Remove Redis caching for chapter background (no longer needed)

---

## Frontend UI Updates

### Current UI (Assumed)
- Single "Subject" input field
- Type selector: "Topic" or "Mood"

### New UI (Recommended)
- **4 Category Tabs:**
  - Topics (36 tags) - 📖
  - How I'm Feeling (18 tags) - 💭
  - What I'm Facing (24 tags) - ⛰️
  - My Season (19 tags) - 🌱

- **Tag Selection:**
  - Show popular tags first (sorted by count)
  - Optional: Hide tags with <4 chapters (see TAG_DISTRIBUTION_REFERENCE.md)
  - Tap tag → Get chapter

---

## Backwards Compatibility

The old `/bible/subject-chapters` endpoint can stay active during migration:
- Frontend V1 (old app versions) → Uses old AI endpoint
- Frontend V2 (new app versions) → Uses new database endpoint

Once all users upgrade, remove old endpoint.

---

## Performance Comparison

| Metric | Old (AI) | New (Database) |
|--------|----------|----------------|
| Response Time | 2-3 seconds | <100ms |
| Cost per Request | ~$0.01 | $0 |
| Personalization | Generic subject matching | Tag-specific questions |
| Tag Categories | 2 (topic/mood) | 4 (topics/feelings/challenges/lifeStages) |
| Total Tags | ~10-20 (implicit) | 97 (explicit) |
| Scalability | Limited by API rate limits | Unlimited |

---

## Testing Checklist

- [ ] Import completes successfully (all 4 tables populated)
- [ ] GET `/bible/tags` returns all 4 categories with counts
- [ ] GET `/bible/tags/topics` returns topic tags
- [ ] POST `/bible/tag-chapters` with "Anxiety" returns a chapter
- [ ] Tag-specific questions are relevant to the tag
- [ ] Repeated requests exclude recent chapters (90-chapter history)
- [ ] Invalid tag returns 404 error
- [ ] Rate limiting still works (50/day shared with old endpoint)
- [ ] Frontend displays tag categories properly
- [ ] Chapter text loads correctly (from scripture.api.bible)

---

## Rollback Plan

If issues arise:
1. Keep old `/bible/subject-chapters` endpoint active
2. Switch frontend back to old endpoint
3. Database tables remain (no harm)
4. Fix issues, re-test, re-deploy

---

## Next Actions

**Immediate (while tag-questions generates):**
- [x] Create new API routes ✅
- [x] Document migration plan ✅
- [ ] Plan frontend UI for 4 tag categories

**After generation completes (~4-5 hours):**
- [ ] Run `npm run import:database`
- [ ] Update `src/index.ts` to include new routes
- [ ] Test locally
- [ ] Update frontend
- [ ] Deploy to Railway

---

## Questions for User

1. **Frontend UI:** Do you want me to create wireframes/specs for the 4-category tag selection UI?
2. **Migration Strategy:** Gradual rollout (both endpoints active) or immediate cutover?
3. **Tag Filtering:** Should we hide tags with <4 chapters in the UI, or show all 97 tags?
