# Chapter Guide Tag Taxonomy

This document defines all tags used for categorizing Bible chapters. Tags must be **short and button-friendly** (1-3 words max).

---

## Category 1: Topics (36 tags)

**Display Name:** "Topics"
**Icon:** 📖
**Description:** Core biblical themes and teachings

### Section: Core Foundations
- Faith
- Grace
- The Gospel
- Love
- Prayer
- Worship

### Section: Growing in Christ
- Obedience
- Holiness
- Humility
- Service
- Wisdom
- Patience

### Section: Facing Challenges
- Peace
- Hope
- Comfort
- Perseverance
- Suffering
- Guidance

### Section: Living Together
- Community
- Family
- Unity
- Encouragement
- Justice
- Mercy

### Section: Understanding God
- God's Character
- God's Promises
- God's Will
- Salvation
- Redemption
- Eternal Life

### Section: Daily Living
- Forgiveness
- Thankfulness
- Contentment
- Courage
- Strength
- Rest

---

## Category 2: Feelings (18 tags)

**Display Name:** "How I'm Feeling"
**Icon:** 💭
**Description:** Emotional states and moods

### Positive Emotions
- Joyful
- Peaceful
- Grateful
- Hopeful
- Encouraged
- Content

### Negative Emotions
- Anxious
- Sad
- Angry
- Frustrated
- Overwhelmed
- Discouraged

### Complex Emotions
- Confused
- Lonely
- Afraid
- Numb
- Restless
- Uncertain

---

## Category 3: Challenges (24 tags)

**Display Name:** "What I'm Facing"
**Icon:** ⛰️
**Description:** Specific life struggles and difficulties

### Addiction & Recovery
- Sobriety
- Addiction
- Recovery
- Temptation
- Relapse
- Cravings

### Mental Health
- Depression
- Anxiety
- Trauma
- Grief
- Loss

### Relationships
- Conflict
- Loneliness
- Divorce
- Betrayal
- Heartbreak

### Life Circumstances
- Financial Stress
- Health Issues
- Job Loss
- Major Decisions

### Spiritual Struggles
- Doubt
- Spiritual Dryness
- Unanswered Prayer

---

## Category 4: Life Seasons (19 tags)

**Display Name:** "My Season"
**Icon:** 🌱
**Description:** Current life stage or transition

### Faith Journey
- New Believer
- Seeking
- Questioning Faith

### Relationships & Family
- Dating
- Engaged
- Newlywed
- Marriage
- Parenting
- Empty Nest

### Life Stages
- Career
- Retirement
- Illness
- Aging

### Major Transitions
- Moving
- Loss of Loved One
- New Job
- Midlife
- Crisis

---

## Summary

- **Total Categories:** 4
- **Total Tags:** 97
- **Button-Friendly:** All tags are 1-3 words max
- **Multi-language Ready:** Tag metadata stored separately from Bible text

---

## Tag Application Guidelines

When AI assigns tags to chapters, it should:

1. **Be selective:** Not every chapter needs every tag (aim for 3-8 tags per chapter)
2. **Consider context:** Tags should reflect the chapter's PRIMARY themes
3. **Multi-category:** Chapters can (and should) have tags from multiple categories
4. **Relevance over quantity:** Better to have 4 highly relevant tags than 10 loosely related ones

### Example: Romans 8

```json
{
  "topics": ["Hope", "God's Promises", "Eternal Life", "Suffering"],
  "feelings": ["Hopeful", "Encouraged", "Peaceful"],
  "challenges": ["Suffering", "Doubt"],
  "lifeStages": []
}
```

### Example: Psalm 23

```json
{
  "topics": ["Peace", "Comfort", "God's Character", "Rest"],
  "feelings": ["Peaceful", "Content", "Grateful"],
  "challenges": ["Anxiety", "Fear"],
  "lifeStages": []
}
```

### Example: Proverbs 23 (Sobriety focus)

```json
{
  "topics": ["Wisdom", "Temptation"],
  "feelings": ["Confused", "Restless"],
  "challenges": ["Addiction", "Sobriety", "Temptation", "Cravings"],
  "lifeStages": ["Recovery"]
}
```

---

## File Format for Generated Data

### chapter_tags.json
```json
{
  "Genesis 1": {
    "topics": ["God's Character", "Worship", "Rest"],
    "feelings": ["Peaceful", "Joyful"],
    "challenges": [],
    "lifeStages": ["New Believer"]
  },
  "Genesis 2": {
    "topics": ["Marriage", "God's Character"],
    "feelings": ["Content"],
    "challenges": [],
    "lifeStages": ["Marriage", "Newlywed"]
  }
}
```

### chapter_questions.json
```json
{
  "Genesis 1": [
    "What does this chapter reveal about God's character and creative power?",
    "How does the pattern of God creating and calling things 'good' speak to your understanding of worth?",
    "Where might God be inviting you to rest, as He modeled on the seventh day?"
  ]
}
```

### chapter_summaries.json
```json
{
  "Genesis 1": {
    "summary": "Genesis 1 describes the orderly creation of the universe over six days, with God speaking everything into existence and declaring it good. Humanity is created in God's image on the sixth day, given responsibility to care for creation. God rests on the seventh day, establishing a pattern of work and rest.",
    "leadingContext": ""
  },
  "Genesis 2": {
    "summary": "Genesis 2 provides a more intimate account of humanity's creation, focusing on God forming Adam from dust and Eve from Adam's rib. God plants the Garden of Eden and gives Adam responsibility to care for it, with one prohibition: don't eat from the tree of knowledge of good and evil. The chapter establishes marriage as God's design.",
    "leadingContext": "After the sweeping account of creation in Genesis 1, where God brings order to chaos and creates humanity in His image, chapter 2 zooms in to give us a closer look at the sixth day."
  }
}
```

**Note:** keyThemes removed - users already clicked a tag to get here, so themes would be redundant/contradictory.

---

## Notes for Implementation

1. **Translation-independent:** All metadata is based on NLT but applies conceptually to all translations
2. **Bible text stored separately:** Actual chapter text fetched dynamically via scripture.api.bible and cached
3. **Scalable:** Pre-generated data serves unlimited users instantly
4. **Flexible:** Easy to add new tags/categories by regenerating with updated taxonomy
