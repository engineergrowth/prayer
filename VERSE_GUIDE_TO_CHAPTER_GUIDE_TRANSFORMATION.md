# Verse Guide to Chapter Guide Transformation

## Current Situation

### What Exists Now

**Two Features Using the Same Cache:**

1. **Jump Start** (Bible Tab)
   - User is reading a chapter → clicks a verse → gets verse-level background
   - Endpoint: `POST /api/bible/background`
   - Cache key: `bible:bg:${translation}:${verseRef}:BG_V4`
   - Function: `generateBibleBackground(verseRef, verseText, ...)`
   - Rate limit: `bible-explore` (100/day)

2. **Verse Guide** (Nav Tab - "Guide")
   - User discovers content by topic/mood → gets 1 verse with background
   - Endpoint: `POST /api/bible/subject-verses`
   - Cache key: `bible:bg:${translation}:${verseRef}:BG_V4` (shares same cache as Jump Start!)
   - Function: Calls `generateSubjectVerses()` then `generateBibleBackground()`
   - Rate limit: `bible-subject` (100/day)

**The Problem:**
- Verse Guide contradicts Bible 101 teaching: "Never read a Bible verse" (out of context)
- Verse-based discovery encourages proof-texting
- We teach context is king, but then offer verse finder

### Current Cache Structure

Both features currently share:
- Same cache key format: `bible:bg:${translation}:${verseRef}:BG_V4`
- Same background function: `generateBibleBackground()`
- Same prompt version: `BG_V4`
- Same data structure: `BibleBackgroundResponse`

**Cache includes:**
- `literaryGenre` (programmatic, from book name)
- `bookStructure`
- `textualContext`
- `historicalContext`
- `debatedPoints` (0-3 items)
- `crossReferences` (0-4 verse refs)
- `studyQuestions` (4-6 questions)

### Database

**VerseGuideHistory table:**
- **ONLY used by Verse Guide** (Nav tab) to track last 60 verses shown (avoid repetition)
- **NOT used by Jump Start** - Jump Start doesn't track history, it just generates background on-demand for any verse
- Fields: `userId`, `verseRef`, `verseText`, `subject`, `type`, `createdAt`

**Important:** Jump Start (Bible tab) does NOT use VerseGuideHistory. When a user clicks a verse they're reading, it just generates/caches background immediately - no history tracking needed.

## What We Want to Accomplish

### Goal: Transform Verse Guide → Chapter Guide

**Theological Rationale:**
- Align with Bible 101 teaching: "Never read a Bible verse" (read in context)
- Chapters provide proper literary context
- Better user experience: full context, not isolated verses

**Architectural Goals:**
1. Keep Jump Start verse-based (user is already reading → granular help is appropriate)
2. Transform Verse Guide to chapter-based (discovery → full context)
3. Separate caches (don't mix verse and chapter cache)
4. Simplify chapter background (fewer categories needed at chapter level)

## Technical Requirements

### 1. New Backend Function

Create `generateChapterBackground()`:
- Input: `chapterRef` (e.g., "Romans 8", "John 3") instead of `verseRef`
- Output: Same `BibleBackgroundResponse` structure BUT:
  - Simplified categories (chapters are broader scope)
  - Fewer study questions (3-4 instead of 4-6)
  - Fewer/removed debated points (chapter-level can be too broad)
  - Broader cross references (chapter-to-chapter instead of verse-to-verse)

### 2. New Cache Pattern

**Keep existing for Jump Start:**
```
bible:bg:${translation}:${verseRef}:BG_V4
```

**New for Chapter Guide:**
```
bible:bg:chapter:${translation}:${chapterRef}:BG_CH_V1
```

**Rationale:**
- Completely separate cache keys (no overlap)
- Jump Start cache remains untouched
- Chapter Guide gets fresh cache with new prompt version

### 3. Update AI Function

**New function signature:**
```typescript
generateChapterBackground(
  chapterRef: string,  // e.g., "Romans 8"
  bookFacts: Record<string, any>,
  allowedCrossRefs: string[]
): Promise<BibleBackgroundResponse>
```

**Prompt adjustments:**
- Change from "verse" language to "chapter" language
- Simplify categories:
  - Book Structure: Still relevant (where chapter fits in book)
  - Textual Context: Broader (chapter context, not verse)
  - Historical Context: Still relevant
  - Cross References: Chapter-to-chapter (not verse-to-verse)
  - Study Questions: 3-4 chapter-level questions (broader scope)
  - Debated Points: Remove or reduce significantly (chapter debates are rare/broad)

### 4. Update Endpoint

**Change:**
- `POST /api/bible/subject-verses` → `POST /api/bible/subject-chapters`
- `generateSubjectVerses()` → `generateSubjectChapters()`

**New behavior:**
- Returns chapter reference (e.g., "Romans 8") instead of verse
- Excludes last 60 chapters (not verses) from history
- Uses new `generateChapterBackground()` function
- Uses new cache key pattern

### 5. Database Changes

**Create NEW table for Chapter Guide:**
- New: `ChapterGuideHistory` table
- Purpose: Track last 60 chapters shown in Chapter Guide (to avoid repetition)
- Fields: `userId`, `chapterRef`, `subject`, `type`, `createdAt`
- No `chapterText` field needed (not storing chapter content, just tracking refs)

**Keep existing `VerseGuideHistory` table:**
- **Keep it for now** (may be used in future or for other features)
- After transformation, it won't be actively used by any feature
- Can be deprecated/removed later if needed

**Why keep both?**
- Verse Guide history tracking = completely separate feature from Jump Start
- Jump Start doesn't need history (just on-demand background generation)
- Chapter Guide needs its own history table (different granularity)
- No conflict - they track different things for different purposes

### 6. Frontend Changes

**Update Nav Page:**
- Rename "Verse Guide" → "Chapter Guide"
- Display chapter reference instead of single verse
- When user taps, navigate to chapter view (existing Bible reader)
- Update UI text: "Discover a chapter about..." instead of "Discover a verse about..."

**Update Bottom Sheet:**
- Change from `VerseGuideBottomSheet` → `ChapterGuideBottomSheet`
- Show chapter reference + chapter summary/context
- Show chapter-level background (same structure, simplified content)

## Implementation Notes

### Cache Invalidation Strategy

**Existing verse cache:**
- Keep `BG_V4` for Jump Start
- Never invalidate or modify existing verse cache

**New chapter cache:**
- Use `BG_CH_V1` (new version identifier)
- Start fresh with new prompt
- 30-day expiration (same as verse cache)

### Prompt Differences

**Current verse prompt says:**
- "Provide neutral, factual background to help readers begin study of a **Bible verse**"
- "Verse: ${verseRef}"
- "Text: "${verseText}""

**New chapter prompt should say:**
- "Provide neutral, factual background to help readers begin study of a **Bible chapter**"
- "Chapter: ${chapterRef}" (e.g., "Romans 8")
- No verse text needed (we're talking about the whole chapter)

### Simplified Categories Rationale

**For chapters, we can simplify:**
- **Book Structure**: Keep (still relevant - where chapter fits)
- **Textual Context**: Keep but broaden (entire chapter context)
- **Historical Context**: Keep (same relevance)
- **Cross References**: Adjust to chapter-level (not verse-level)
- **Study Questions**: Reduce to 3-4 (chapters are broader, need fewer questions)
- **Debated Points**: Consider removing (chapter-level debates are rare/too broad)

## Questions to Consider

1. **Should we remove debated points entirely for chapters?**
   - Chapters are broader → debates are less specific
   - Could be confusing or overwhelming at chapter level

2. **How to handle chapters without clear verse boundaries?**
   - Some books don't have numbered chapters
   - Psalms have 150 "chapters" (each psalm is essentially a chapter)
   - Need fallback strategy

3. **Should we show a preview verse or just chapter info?**
   - Option A: Show chapter + one representative verse
   - Option B: Show only chapter info, navigate to full chapter
   - Recommendation: Option B (stay true to "no verse isolation")

4. **Migration strategy for existing users?**
   - Existing `VerseGuideHistory` data becomes irrelevant
   - Can we start fresh? Or migrate verse refs to chapter refs?

## Success Criteria

✅ Jump Start remains verse-based and unchanged
✅ Chapter Guide uses separate cache (no overlap)
✅ Chapter Guide aligns with Bible 101 teaching
✅ UI clearly shows chapters, not verses
✅ Navigation goes to full chapter view
✅ Background info is simplified but still valuable
✅ No breaking changes to existing verse cache

## Files That Need Changes

### Backend
- `backend/src/lib/ai.ts` - Add `generateChapterBackground()`
- `backend/src/lib/ai.ts` - Update `generateSubjectVerses()` → `generateSubjectChapters()`
- `backend/src/routes/bible.ts` - Update `/subject-verses` → `/subject-chapters`
- `backend/src/routes/bible.ts` - Use new cache key pattern
- `backend/prisma/schema.prisma` - Optionally update `VerseGuideHistory` → `ChapterGuideHistory`

### Frontend
- `frontend/lib/features/nav/presentation/pages/nav_page.dart` - Update UI text and API calls
- `frontend/lib/features/nav/presentation/widgets/verse_guide_bottom_sheet.dart` - Update to chapter-based
- `frontend/lib/core/network/api_client.dart` - Add `getSubjectChapter()` method
- `frontend/lib/core/models/` - Update models if needed

### Documentation
- `README_AI_ASSISTANT.md` - Update feature descriptions
- Already updated: `frontend/assets/bible101.json` - References "Chapter Guide"

## Additional Context

### Current Prompt (for reference)

The existing `generateBibleBackground()` prompt structure:
- Mentions "Bible verse" throughout
- Takes `verseRef` and `verseText` as input
- Provides verse-level context
- Includes detailed categories optimized for verse study

### Book Genre Mapping (already exists)

Programmatic genre mapping (not AI-generated):
- Law/Torah: Genesis → Deuteronomy
- Historical Narrative: Joshua → Esther
- Poetry: Psalms, Song of Songs
- Wisdom: Proverbs, Ecclesiastes, Job
- Prophecy: Isaiah → Malachi
- Gospel: Matthew → John
- Epistolary: Romans → Jude
- Apocalyptic: Daniel (sections), Revelation

This should remain the same for chapters (genre is book-level, not verse-level).

## Next Steps for Implementation

1. Create `generateChapterBackground()` function with chapter-focused prompt
2. Create `generateSubjectChapters()` to return chapters instead of verses
3. Update `/subject-verses` endpoint to `/subject-chapters`
4. Implement separate cache key pattern
5. Update frontend to display chapters
6. Update database schema (or reuse existing with chapter refs)
7. Test that Jump Start cache remains untouched
8. Verify chapter navigation works correctly

