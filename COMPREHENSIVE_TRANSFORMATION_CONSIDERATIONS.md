# Comprehensive Verse Guide to Chapter Guide Transformation - All Considerations

## Executive Summary

After reviewing the codebase and your transformation document, I've identified **all** the considerations needed to successfully transform the Verse Guide (verse-level discovery) to Chapter Guide (chapter-level discovery) while keeping Jump Start (verse-level study) completely intact.

---

## 1. Backend API Changes

### 1.1 New AI Function: `generateChapterBackground()`

**Location:** `backend/src/lib/ai.ts`

**Key Considerations:**
- Create new function separate from `generateBibleBackground()` (don't modify existing)
- **Input parameters:**
  - `chapterRef: string` (e.g., "Romans 8", "John 3")
  - `bookFacts: Record<string, any>` (same as verse version)
  - `allowedCrossRefs: string[]` (chapter-to-chapter refs, not verse-to-verse)
- **Output:** Same `BibleBackgroundResponse` structure BUT:
  - `literaryGenre`: Keep programmatic lookup (same code, just use book name)
  - `bookStructure`: More chapter-focused (where chapter fits in book flow)
  - `textualContext`: Broader scope (what's happening in this chapter)
  - `historicalContext`: Same approach as verse version
  - `crossReferences`: 0-4 CHAPTER references (e.g., "Romans 12" not "Romans 12:1")
  - `studyQuestions`: 3-4 questions (fewer than verse version's 4-6)
  - `debatedPoints`: Consider removing entirely OR reduce to 0-2 (chapter debates are rare/broad)

**Prompt Changes:**
- Temperature: Keep at 0.1 (factual accuracy)
- Replace "verse" language with "chapter" language throughout
- DO NOT pass `chapterText` (chapters are too long) - AI works with just chapter reference
- Adjust cross-reference instructions to request chapter-level refs
- Reduce study question count in prompt
- Consider removing debated points section from prompt

**Special Cases to Handle:**
- Psalms: Each psalm IS a chapter (Psalm 23, not Psalms 23)
- Single-chapter books: Obadiah, Philemon, 2 John, 3 John, Jude
- Books without clear chapter divisions (rare, but validate input)

### 1.2 New AI Function: `generateSubjectChapters()`

**Location:** `backend/src/lib/ai.ts`

**Replace:** `generateSubjectVerses()` with chapter version

**Key Considerations:**
- **Input:** Same as verse version (subject, type, userTranslation, excludedChapters)
- **Output:** Return chapter reference (e.g., "Romans 8") instead of verse
- Prompt must request chapter-level recommendation
- Exclude last 60 CHAPTERS (not verses) from excludedChapters array
- Return format: `{ subject, type, chapters: [{ ref: "Romans 8" }] }`
- No need for chapter text in response (too long)

**Prompt Adjustments:**
- "Provide exactly 1 Bible CHAPTER relevant to this topic/mood"
- "Return a chapter reference like 'Romans 8' or 'John 3'"
- "Choose a chapter that best matches the topic and provides full context"
- Temperature: Keep at 0.5 (balanced)

### 1.3 New Endpoint: `/subject-chapters`

**Location:** `backend/src/routes/bible.ts`

**Key Considerations:**
- Create NEW endpoint alongside existing `/subject-verses` (don't replace immediately)
- Validation schema: Same as verse version (subject, type)
- Rate limit: Use same `bible-subject` key (100/day) OR create new `bible-chapter-subject` key
- **Flow:**
  1. Check rate limit
  2. Fetch last 60 chapters from `ChapterGuideHistory` (NEW table)
  3. Call `generateSubjectChapters()` with excluded chapters
  4. Get chapter ref from AI response
  5. Call `generateChapterBackground()` with chapter ref
  6. Check/use NEW cache: `bible:bg:chapter:${translation}:${chapterRef}:BG_CH_V1`
  7. Save to `ChapterGuideHistory` (NEW table)
  8. Increment rate limit
  9. Return: `{ success, subject, type, chapter: { ref }, background }`

**Response Format:**
```json
{
  "success": true,
  "subject": "Peace",
  "type": "topic",
  "chapter": {
    "ref": "Romans 8"
  },
  "background": {
    "literaryGenre": "Epistolary (Letter)",
    "bookStructure": "...",
    "textualContext": "...",
    "historicalContext": "...",
    "crossReferences": ["Romans 5", "Galatians 5"],
    "studyQuestions": ["...", "...", "..."],
    "debatedPoints": []  // possibly empty for chapters
  }
}
```

**Error Handling:**
- Validate chapter reference format (book name + chapter number)
- Handle AI returning invalid chapter refs
- Handle translations that might have different chapter counts
- Fallback if AI fails to generate chapter

### 1.4 Cache Strategy

**Critical Consideration: Separate Caches**

**Existing (Keep Unchanged):**
- Pattern: `bible:bg:${translation}:${verseRef}:BG_V4`
- Used by: Jump Start (Bible tab) + OLD Verse Guide
- TTL: 30 days
- Never modify or invalidate this cache

**New for Chapter Guide:**
- Pattern: `bible:bg:chapter:${translation}:${chapterRef}:BG_CH_V1`
- Used by: Chapter Guide (Nav tab) ONLY
- TTL: 30 days (same as verse cache)
- Start with `BG_CH_V1` for version tracking

**Why Separate:**
- Chapter and verse backgrounds have different scope/content
- Prevents collision between "Romans 8" (chapter) and "Romans 8:1" (verse)
- Allows independent prompt iterations (change chapter prompt without affecting verse)
- Clear distinction between two features

### 1.5 Rate Limiting Considerations

**Current Limits:**
- `bible-explore`: 100/day (Jump Start background)
- `bible-subject`: 100/day (Verse Guide lookup)

**Options for Chapter Guide:**
1. **Share existing** `bible-subject` limit (simplest)
2. **Create new** `bible-chapter-subject` limit (more granular control)

**Recommendation:** Share existing limit initially, can split later if needed

---

## 2. Database Changes

### 2.1 New Table: `ChapterGuideHistory`

**Location:** `backend/prisma/schema.prisma`

**Schema:**
```prisma
model ChapterGuideHistory {
  id            String   @id @default(uuid())
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  chapterRef    String   // e.g., "Romans 8" or "John 3"
  subject       String   // The topic or mood that was searched
  type          String   // 'topic' or 'mood'
  createdAt     DateTime @default(now())

  @@index([userId, createdAt])
  @@index([userId, chapterRef])
}
```

**Key Differences from VerseGuideHistory:**
- Uses `chapterRef` instead of `verseRef` (e.g., "Romans 8" not "Romans 8:1")
- No `verseText` field (chapters are too long to store)
- Same indexes for performance (userId + createdAt, userId + chapterRef)

**Migration Steps:**
1. Add new table to schema
2. Generate migration: `npx prisma migrate dev --name add_chapter_guide_history`
3. Deploy to production: `npx prisma migrate deploy`
4. Update User model to add relation: `chapterGuideHistory ChapterGuideHistory[]`

### 2.2 Handling Existing `VerseGuideHistory` Table

**Critical Decision: Keep or Remove?**

**Recommendation: KEEP IT**
- Already exists in production (has user data)
- Jump Start doesn't use it (never has)
- No conflicts with new ChapterGuideHistory table
- Can be deprecated later if truly unused
- Provides rollback option if Chapter Guide needs to revert

**If Keeping:**
- Leave table as-is in schema
- After Chapter Guide launch, it will stop receiving new records
- Can clean up old data later or mark table as deprecated in comments

**If Removing (not recommended):**
- Risk: Lose historical data
- Need migration to drop table
- Can't rollback easily

### 2.3 User Model Update

**Location:** `backend/prisma/schema.prisma`

**Add Relation:**
```prisma
model User {
  // ... existing fields
  verseGuideHistory VerseGuideHistory[]
  chapterGuideHistory ChapterGuideHistory[]  // NEW
}
```

---

## 3. Frontend Changes

### 3.1 Nav Page Updates

**Location:** `frontend/lib/features/nav/presentation/pages/nav_page.dart`

**Changes Needed:**

1. **Update Title:**
   - Change "Verse Guide" → "Chapter Guide"
   - Line 226: `'Chapter Guide'`

2. **Update Subtitle:**
   - Line 236: `'Find chapters by topic or mood'` (was: "Find verses by topic or mood")

3. **Update API Call:**
   - Line 144: Change `api.getSubjectVerses()` → `api.getSubjectChapters()`
   - Handle new response format: `{ chapter: { ref }, background }`

4. **Update Bottom Sheet:**
   - Replace `VerseGuideBottomSheet` with new `ChapterGuideBottomSheet`
   - Pass chapter ref instead of verse
   - Update subtitle messaging

5. **Handle Response Format:**
```dart
// Old format (verse):
final verse = data['verse'] as Map<String, dynamic>?;
final verseRef = verse['ref'];
final verseText = verse['text'];

// New format (chapter):
final chapter = data['chapter'] as Map<String, dynamic>?;
final chapterRef = chapter['ref'];
// No chapter text (too long)
```

### 3.2 API Client Updates

**Location:** `frontend/lib/core/network/api_client.dart`

**Add New Method:**
```dart
Future<Response> getSubjectChapters({
  required String subject,
  required String type,  // 'topic' or 'mood'
}) async {
  return await post('/bible/subject-chapters', data: {
    'subject': subject,
    'type': type,
  });
}
```

**Keep Existing:** Don't remove `getSubjectVerses()` yet (might be used elsewhere)

### 3.3 New Bottom Sheet: `ChapterGuideBottomSheet`

**Location:** `frontend/lib/features/nav/presentation/widgets/chapter_guide_bottom_sheet.dart`

**Key Differences from VerseGuideBottomSheet:**

1. **Props:**
```dart
class ChapterGuideBottomSheet extends StatelessWidget {
  final String title;              // e.g., "Peace"
  final String? subtitle;          // e.g., "Scripture on Peace"
  final String chapterRef;         // e.g., "Romans 8"
  final Map<String, dynamic> background;  // Background info
  // NO verseText field (too long for chapters)
}
```

2. **Header:**
   - Show chapter reference prominently
   - Icon: `Icons.menu_book` (same as verse version)

3. **Chapter Display:**
   - Don't show full chapter text (too long)
   - Option A: Show chapter reference only
   - Option B: Show first few verses as preview
   - **Recommendation:** Option A (stay true to "no verse isolation")

4. **Navigation Button:**
   - Add "Read Full Chapter" button
   - Navigate to Bible reader at that chapter
   - Use existing chapter view (already implemented)

5. **Background Content:**
   - Same structure as VerseGuideBottomSheet
   - All the same sections (genre, context, questions, etc.)
   - Just adapted for chapter-level content

**Sample Layout:**
```dart
Column(
  children: [
    // Chapter Reference Header
    Text(chapterRef, style: titleLarge),

    // "Read Full Chapter" Button
    ElevatedButton(
      onPressed: () => _navigateToChapter(context, chapterRef),
      child: Text('Read Full Chapter'),
    ),

    // Jump Start Background Sections
    // (same as verse version)
  ],
)
```

### 3.4 Navigation to Bible Reader

**Critical Feature: Deep Link to Chapter**

**Requirement:** When user taps chapter in Chapter Guide, navigate to Bible reader showing that chapter

**Implementation Options:**

**Option A: Parse chapter ref and navigate**
```dart
void _navigateToChapter(BuildContext context, String chapterRef) {
  // Parse "Romans 8" → book: "Romans", chapter: 8
  final parts = chapterRef.split(' ');
  final bookName = parts[0];
  final chapterNum = int.parse(parts[1]);

  // Navigate to Bible reader
  // Need: bookId (from Bible API) + chapterId
  // This requires fetching book data first
}
```

**Option B: Store bookId + chapterId in response**
Backend includes these IDs in response so frontend can navigate directly

**Option C: Use deep link/route**
If GoRouter supports Bible chapter routes (check existing implementation)

**Recommendation:** Review existing Bible navigation in `bible` feature to match pattern

### 3.5 UI Text Updates

**Throughout Nav Feature:**

Replace all "verse" language with "chapter" language:
- "Discover a verse about..." → "Discover a chapter about..."
- "When you're feeling X, reflect on this verse" → "...reflect on this chapter"
- "Scripture on X" → "Chapter on X" or keep "Scripture on X"

**Bottom Sheet Subtitle Examples:**
- Topic: "Chapter on Peace" or "Scripture on Peace"
- Mood: "When you're feeling anxious, read this chapter"

---

## 4. Book Metadata Considerations

### 4.1 Cross-References

**Location:** `backend/src/lib/data/bible_metadata.ts`

**Current Format:**
- Verse-level: `["John 3:16", "Romans 5:8"]`

**Chapter Format Needed:**
- Chapter-level: `["John 3", "Romans 5"]`

**Options:**

**Option A: Create new chapter-level cross-refs**
- Add new field: `approvedChapterCrossRefs: string[]`
- Manually curate chapter-to-chapter references
- More work but more accurate

**Option B: Derive from existing verse refs**
- Strip verse numbers from existing refs: "John 3:16" → "John 3"
- Remove duplicates
- Less accurate but automatic

**Recommendation:** Start with Option B (automatic), refine with Option A over time

### 4.2 Book Facts

**Current Usage:**
`buildBookFactsAndCrossRefs()` function creates facts object for AI

**For Chapters:**
- Same book facts apply (author, audience, purpose, period)
- No changes needed to this structure
- Just update how it's used in chapter prompt

---

## 5. Special Cases & Edge Cases

### 5.1 Single-Chapter Books

**Books with only 1 chapter:**
- Obadiah, Philemon, 2 John, 3 John, Jude

**Consideration:**
- Chapter ref format: "Philemon 1" or just "Philemon"?
- How does Bible API handle these?
- Validate AI doesn't return invalid chapter numbers

**Recommendation:**
- Use "Philemon 1" format (consistent)
- Add validation for max chapter count per book

### 5.2 Psalms

**Special Formatting:**
- 150 Psalms, each is essentially a chapter
- Format: "Psalm 23" (not "Psalms 23")
- Some Psalms are very short (chapter = few verses)

**Consideration:**
- Literary genre: Poetry (already correct)
- Context: Each Psalm is self-contained
- Cross-refs: Psalm-to-Psalm refs

**Recommendation:**
- Treat normally, but validate Psalm number (1-150)
- AI should handle Psalm context well

### 5.3 Translation Differences

**Issue:** Different translations may have different chapter/verse divisions

**Examples:**
- Most Bibles: same chapter divisions
- Rare: Apocrypha has different structures

**Consideration:**
- User preference: UserProfile.bibleTranslation
- Cache key includes translation
- Validate chapter exists in user's translation

**Recommendation:**
- Use Bible API to validate chapter exists
- Fallback to BSB if user's translation lacks chapter

### 5.4 Very Long Chapters

**Examples:**
- Psalm 119 (176 verses - longest chapter)
- Isaiah 36-39 (long chapters)

**Consideration:**
- Chapter-level context might be too broad
- Study questions need to be general enough

**Recommendation:**
- Trust AI to handle scope appropriately
- Prompt emphasizes "broad overview" approach

---

## 6. Caching & Performance

### 6.1 Cache Hit Rate

**Consideration:**
- Verse-level: VERY high hit rate (popular verses cached)
- Chapter-level: Also high (fewer total chapters than verses)

**Math:**
- ~31,000 verses in Bible
- ~1,189 chapters in Bible
- Chapter cache should be even MORE efficient

### 6.2 Cache Storage

**Redis Memory:**
- Each chapter background: ~2-4 KB JSON
- 1,189 chapters × 6 translations × 4 KB = ~29 MB
- Verse cache is larger (~125 MB)
- Total: ~150 MB for both caches (acceptable)

### 6.3 Cache Warming

**Optional Optimization:**
- Pre-generate backgrounds for popular chapters
- E.g., Romans 8, John 3, Psalm 23, etc.
- Run as background job after deployment

**Not Critical:** Cache will warm naturally through usage

---

## 7. Testing Considerations

### 7.1 Backend Tests

**Test Cases:**

1. **`generateChapterBackground()`:**
   - Valid chapter refs (Romans 8, John 3)
   - Edge cases (Psalm 23, Philemon 1)
   - Invalid refs (Romans 100, fake book)
   - Literary genre derivation (matches programmatic lookup)
   - Cross-ref format (chapter-level, not verse)

2. **`generateSubjectChapters()`:**
   - Returns valid chapter ref
   - Excludes last 60 chapters correctly
   - Handles topics vs moods

3. **`/subject-chapters` endpoint:**
   - Rate limiting works
   - Cache hit/miss scenarios
   - Saves to ChapterGuideHistory
   - Increments rate limit on success

4. **Cache separation:**
   - Chapter cache doesn't overlap with verse cache
   - Different TTLs work correctly

### 7.2 Frontend Tests

**Test Cases:**

1. **Nav Page:**
   - API call uses new endpoint
   - Response parsing works
   - Error handling

2. **ChapterGuideBottomSheet:**
   - Renders chapter ref correctly
   - Background sections display
   - Navigation button works

3. **Navigation:**
   - Deep link to chapter works
   - Bible reader opens correct chapter

### 7.3 Integration Tests

**End-to-End:**
1. User clicks topic → receives chapter → sees background
2. User clicks "Read Chapter" → navigates to Bible reader
3. History tracking works (doesn't repeat last 60 chapters)
4. Rate limiting enforced (100 lookups/day)

### 7.4 Cache Verification

**Critical Test:**
- Verify Jump Start (verse) cache remains untouched
- Check cache keys are different
- Verify no cache collisions

---

## 8. Migration & Deployment Strategy

### 8.1 Database Migration

**Order of Operations:**

1. **Development:**
   - Add ChapterGuideHistory table
   - Test locally with Docker PostgreSQL
   - Verify User relation works

2. **Staging/Production:**
   - Generate migration file
   - Review SQL carefully
   - Apply migration: `npx prisma migrate deploy`
   - Verify table created correctly

3. **Rollback Plan:**
   - Keep VerseGuideHistory table as fallback
   - Can revert to old endpoint if needed

### 8.2 Backend Deployment

**Order:**
1. Deploy AI functions first (generateChapterBackground, generateSubjectChapters)
2. Deploy new endpoint (/subject-chapters)
3. Keep old endpoint (/subject-verses) active during transition
4. Test new endpoint thoroughly

**Monitoring:**
- Watch AI API calls (cost tracking)
- Monitor cache hit rate
- Check error rate on new endpoint

### 8.3 Frontend Deployment

**Phased Approach:**

**Option A: Hard cutover**
- Deploy new Nav page with Chapter Guide
- Users immediately see new feature

**Option B: Feature flag**
- Add feature flag: `useChapterGuide`
- Gradual rollout (10% → 50% → 100%)
- Can rollback quickly if issues

**Option C: A/B test**
- Show Chapter Guide to some users
- Keep Verse Guide for others
- Compare engagement metrics

**Recommendation:** Option A (hard cutover) - feature is ready, no need for gradual rollout

### 8.4 Deprecation Timeline

**After Chapter Guide is stable:**

1. **Week 1-2:** Monitor metrics, fix bugs
2. **Week 3-4:** If successful, mark old endpoint as deprecated
3. **Month 2:** Add deprecation notice to `/subject-verses` endpoint
4. **Month 3:** Remove old endpoint + VerseGuideHistory cleanup (optional)

---

## 9. User Experience Considerations

### 9.1 Discovery Flow

**Old Flow (Verse Guide):**
1. User clicks topic/mood
2. Sees 1 verse + background
3. Can read verse immediately in bottom sheet
4. ✗ Out of context (proof-texting concern)

**New Flow (Chapter Guide):**
1. User clicks topic/mood
2. Sees chapter ref + background
3. Taps "Read Full Chapter" → navigates to Bible reader
4. ✓ Reads in full context (aligns with Bible 101 teaching)

### 9.2 User Communication

**Announcement Message:**
> "Chapter Guide is now available! Instead of discovering individual verses, you'll now explore full chapters on topics and moods. This helps you read Scripture in its proper context, just like we teach in Bible 101."

**In-App Notice:**
- First time user opens Nav tab after update
- Brief explanation of new feature
- "Learn More" → Bible 101 teaching on context

### 9.3 Onboarding

**New Users:**
- Chapter Guide is natural (never knew old version)
- Explain in onboarding: "Discover chapters by topic/mood"

**Existing Users:**
- Might notice change (verse → chapter)
- Provide explanation on first use
- Reinforce Bible 101 teaching

---

## 10. Analytics & Metrics

### 10.1 Track These Metrics

**Engagement:**
- Chapter Guide usage (requests per day)
- Conversion rate (click topic → read chapter)
- Time spent on chapter in Bible reader (after navigation)

**Performance:**
- Cache hit rate for chapters
- AI response time for chapter generation
- Error rate on new endpoint

**Comparison (if A/B testing):**
- Verse Guide vs Chapter Guide engagement
- User retention with each version

### 10.2 Success Criteria

**Minimum Viable Success:**
- Chapter Guide usage matches or exceeds old Verse Guide
- Cache hit rate >50% within 2 weeks
- Error rate <1%
- No negative user feedback about missing verses

**Ideal Success:**
- Increased Bible reader engagement (users reading full chapters)
- Positive user feedback about context
- Aligns with Bible 101 teaching (user education)

---

## 11. Documentation Updates

### 11.1 README_AI_ASSISTANT.md

**Update Sections:**

1. **Features & Functionality** (line 462):
   - Change "Verse Guide" → "Chapter Guide"
   - Update description: "Chapter-based verse discovery"
   - Explain chapter-level background

2. **Redis Usage** (line 168):
   - Add chapter cache pattern: `bible:bg:chapter:${translation}:${chapterRef}:BG_CH_V1`
   - Explain separation from verse cache

3. **Database Models** (line 253):
   - Add ChapterGuideHistory table documentation
   - Explain difference from VerseGuideHistory

4. **API Endpoints** (line 636):
   - Add `/subject-chapters` endpoint
   - Document new response format

5. **Caching Strategies** (line 537):
   - Document chapter cache separately
   - Explain cache key differences

### 11.2 Code Comments

**Add Comments in Key Files:**
- `ai.ts`: Document chapter functions thoroughly
- `bible.ts`: Explain cache separation
- `schema.prisma`: Clarify table purposes

---

## 12. Potential Issues & Solutions

### 12.1 AI Hallucination (Invalid Chapters)

**Issue:** AI might return invalid chapter refs (e.g., "Romans 20" - doesn't exist)

**Solution:**
- Validate chapter ref against Bible API
- Check book exists and chapter number is valid
- Fallback: Retry AI call or use default chapter

### 12.2 Chapter Too Broad for Topic

**Issue:** Some topics might be too specific for chapter-level (e.g., "Patience" → returns whole chapter)

**Solution:**
- Trust AI to pick best chapter
- Chapter-level is intentional (context over proof-texting)
- User can still use Jump Start for verse-level study

### 12.3 User Confusion

**Issue:** Users might expect verses, not chapters

**Solution:**
- Clear messaging in UI: "Chapter Guide"
- Explain in onboarding
- Link to Bible 101 teaching on context
- Add tooltip/help text if needed

### 12.4 Cache Miss Rate Initially

**Issue:** New cache means 0% hit rate at launch

**Solution:**
- Expected behavior (cache warms over time)
- Consider cache warming for popular chapters
- Monitor hit rate improvement over first 2 weeks

### 12.5 Performance (AI Latency)

**Issue:** Generating chapter background + chapter recommendation = 2 AI calls

**Solution:**
- Cache heavily (30 days)
- Chapter cache smaller than verse cache (higher hit rate)
- Use fast model (gemini-2.5-flash-lite)
- Response time should be <2s after cache warms

---

## 13. Optional Enhancements (Future)

### 13.1 Chapter Summary

**Enhancement:** Show brief AI-generated chapter summary in bottom sheet

**Pros:**
- Gives user preview before reading full chapter
- Helps with topic relevance

**Cons:**
- Extra AI call (cost + latency)
- Might discourage reading full chapter

**Recommendation:** Not for v1, consider later

### 13.2 Verse Highlights

**Enhancement:** Show 2-3 key verses from the chapter in bottom sheet

**Pros:**
- Preview of chapter content
- Highlights most relevant verses for topic

**Cons:**
- Contradicts "no verse isolation" teaching
- Extra complexity

**Recommendation:** Not for v1, conflicts with goals

### 13.3 Chapter Navigation

**Enhancement:** Add prev/next chapter buttons in Bible reader

**Pros:**
- Easy to read surrounding chapters
- Better reading flow

**Cons:**
- Already exists in Bible reader?
- Not specific to Chapter Guide

**Recommendation:** Check if already exists, low priority

### 13.4 Topic Refinement

**Enhancement:** If chapter too broad, offer sub-topics

**Pros:**
- More targeted recommendations
- Helps with broad topics

**Cons:**
- Complexity
- Defeats purpose (context over specificity)

**Recommendation:** Not for v1, conflicts with goals

---

## 14. Final Checklist

### Backend
- [ ] Add `generateChapterBackground()` to `ai.ts`
- [ ] Add `generateSubjectChapters()` to `ai.ts`
- [ ] Create `/subject-chapters` endpoint in `bible.ts`
- [ ] Implement new cache pattern with `BG_CH_V1` version
- [ ] Add `ChapterGuideHistory` table to schema
- [ ] Update User model with new relation
- [ ] Generate and apply database migration
- [ ] Add validation for chapter refs
- [ ] Test cache separation (verse vs chapter)
- [ ] Handle special cases (Psalms, single-chapter books)
- [ ] Update `buildBookFactsAndCrossRefs()` for chapter refs

### Frontend
- [ ] Create `ChapterGuideBottomSheet` component
- [ ] Update Nav page title and subtitle
- [ ] Add `getSubjectChapters()` to API client
- [ ] Update `_openSubjectVerses()` to handle chapter response
- [ ] Implement navigation to Bible reader
- [ ] Update all UI text (verse → chapter)
- [ ] Handle chapter ref display (no full text)
- [ ] Add "Read Full Chapter" button
- [ ] Test navigation flow
- [ ] Handle errors gracefully

### Documentation
- [ ] Update README_AI_ASSISTANT.md
- [ ] Add code comments to new functions
- [ ] Document cache key patterns
- [ ] Update API endpoint docs

### Testing
- [ ] Unit tests for chapter AI functions
- [ ] Integration tests for new endpoint
- [ ] Frontend component tests
- [ ] End-to-end flow test
- [ ] Cache verification test
- [ ] Edge case tests (Psalms, single-chapter books)
- [ ] Verify Jump Start cache untouched

### Deployment
- [ ] Deploy database migration
- [ ] Deploy backend changes
- [ ] Deploy frontend changes
- [ ] Monitor error rates
- [ ] Monitor cache hit rates
- [ ] Monitor AI API costs
- [ ] Verify no cache collisions

---

## 15. Risk Assessment

### High Risk
- **Cache collision:** Chapter and verse caches overlap
  - **Mitigation:** Use completely different key patterns
  - **Verification:** Test thoroughly before launch

### Medium Risk
- **AI hallucination:** Returns invalid chapter refs
  - **Mitigation:** Validate all chapter refs against Bible API
  - **Fallback:** Retry or use default chapter

- **User confusion:** Users expect verses, get chapters
  - **Mitigation:** Clear messaging, onboarding, Bible 101 link
  - **Monitoring:** Watch for negative feedback

### Low Risk
- **Performance:** Cache miss rate initially high
  - **Expected:** Cache warms naturally over time
  - **Monitoring:** Track hit rate improvement

- **Database migration:** New table creation
  - **Low risk:** Simple table, no data migration
  - **Rollback:** Can keep both tables indefinitely

---

## 16. Questions for User

Before implementation, clarify these decisions:

1. **Debated Points:** Remove entirely for chapters or keep with reduced count (0-2)?
2. **Study Questions:** 3-4 questions or 2-3?
3. **Chapter Text:** Show preview (first few verses) or just chapter ref?
4. **Navigation:** Immediate navigation to Bible reader or "Read Chapter" button?
5. **Rate Limit:** Share existing `bible-subject` limit or create new `bible-chapter-subject`?
6. **Deprecation:** Keep old `/subject-verses` endpoint or remove after deployment?
7. **VerseGuideHistory:** Keep table indefinitely or clean up after X months?
8. **Feature Flag:** Hard cutover or gradual rollout?
9. **User Communication:** In-app announcement or just launch?
10. **Cross-References:** Auto-derive from verse refs or manually curate chapter refs?

---

## Conclusion

This transformation is **well-scoped and achievable**. The main work involves:

1. **Backend:** 2 new AI functions + 1 new endpoint + 1 new table
2. **Frontend:** 1 new bottom sheet + Nav page updates + navigation flow
3. **Caching:** New cache pattern completely separate from existing

**Estimated Effort:**
- Backend: 1-2 days
- Frontend: 1-2 days
- Testing: 1 day
- Deployment: 0.5 day
- **Total: 3.5-5.5 days**

**Key Success Factor:** Keep Jump Start (verse cache) completely untouched. Use separate cache keys, separate AI functions, and separate database tables. This ensures no conflicts and provides easy rollback if needed.

The transformation aligns with your theological goals (context over proof-texting) and your technical architecture (same patterns, just chapter-scoped instead of verse-scoped).
