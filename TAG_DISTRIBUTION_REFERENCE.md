# Chapter Tag Distribution Analysis

**Generated:** November 17, 2025
**Total Chapters:** 1,189
**Total Tags:** 97 tags across 4 categories

## Purpose
Reference document for frontend UX decisions about which tags to display/hide based on chapter availability.

---

## Bottom 20 Least-Used Tags

| Tag | Category | Count | Notes |
|-----|----------|-------|-------|
| Cravings | Challenges | 1 | Consider hiding - only 1 chapter |
| Job Loss | Challenges | 1 | Consider hiding - only 1 chapter |
| Midlife | Life Stages | 1 | Consider hiding - only 1 chapter |
| Numb | Feelings | 2 | Very specific emotional state |
| Relapse | Challenges | 2 | Recovery-specific but rare |
| Retirement | Life Stages | 2 | Rare life stage in Bible context |
| Loneliness | Challenges | 3 | Border case - might want 4+ minimum |
| Heartbreak | Challenges | 4 | |
| Restless | Feelings | 4 | |
| Engaged | Life Stages | 5 | Modern relationship stage |
| Illness | Life Stages | 5 | |
| New Job | Life Stages | 5 | Modern life transition |
| Dating | Life Stages | 6 | Modern relationship stage |
| Newlywed | Life Stages | 6 | Specific marriage stage |
| Anxiety | Challenges | 7 | Surprisingly low for common issue |
| Content | Feelings | 7 | Positive feeling |
| Seeking | Life Stages | 7 | Faith journey stage |
| Sobriety | Challenges | 7 | Important for recovery audience |
| Questioning Faith | Life Stages | 8 | Important for seekers |

---

## Frontend UX Considerations

### Option 1: Hide tags with 1-2 chapters
**Pros:** Prevents user disappointment of clicking tag and seeing only 1-2 chapters
**Cons:** Loses hyper-specific matches (e.g., someone searching "Cravings")
**Tags affected:** 6 tags (Cravings, Job Loss, Midlife, Numb, Relapse, Retirement)

### Option 2: Hide tags with 1-3 chapters
**Pros:** Ensures minimum variety (4+ chapters per tag)
**Cons:** Removes a few more potentially useful tags
**Tags affected:** 7 tags (adds Loneliness to above list)

### Option 3: Show all tags, but indicate count
**Example:** "Cravings (1 chapter)" vs "Hope (247 chapters)"
**Pros:** User knows what to expect, can still access rare matches
**Cons:** Cluttered UI, low-count tags might look disappointing

### Option 4: Keep all tags as-is
**Pros:** Complete coverage, hyper-specific matches available
**Cons:** Risk of user disappointment on low-count tags
**Current approach:** Generate all data, decide later

---

## Recommended Minimum Threshold

**For public-facing UI:** 4-7 chapters minimum per tag
- Provides meaningful variety
- Prevents "only 1 chapter" disappointment
- Still retains ~85-90% of tags

**For power users/search:** Show all tags (including 1-3 count)
- Advanced users might want hyper-specific matches
- Could be a settings toggle or separate search mode

---

## Tag Categories Overview

- **Topics:** 36 tags (Core biblical themes)
- **Feelings:** 18 tags (Emotional states)
- **Challenges:** 24 tags (Life struggles)
- **Life Stages:** 19 tags (Current season/transition)

---

## Notes for Implementation

1. **Database query:** Easy to filter by tag count threshold
2. **A/B testing:** Could test 4 vs 7 minimum to optimize engagement
3. **User feedback:** Monitor which low-count tags users actually search for
4. **Dynamic hiding:** Could hide/show based on user behavior over time

---

## Data Location

- **Full tag data:** `scripts/output/chapter_tags.json`
- **Tag taxonomy:** `scripts/tag_taxonomy.md`
- **Generation script:** `scripts/generate_tags.ts`
