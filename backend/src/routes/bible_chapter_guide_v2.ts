/**
 * Bible Chapter Guide V2 - Database-backed implementation
 *
 * Replaces AI-generated chapter selection with pre-generated database content.
 * Supports 4 tag categories: Topics, Feelings, Challenges, Life Stages
 */

import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { getPrismaClient } from '../lib/database';
import { checkRateLimit, incrementRateLimit, RATE_LIMITS } from '../lib/redis';
import { ConflictError } from '../middleware/errorHandler';

const router = Router();

/**
 * Request schema for tag-based chapter lookup
 */
const tagChapterSchema = z.object({
  tag: z.string().min(1, 'Tag is required').max(40, 'Tag too long'),
  category: z.enum(['topics', 'feelings', 'challenges', 'lifeStages']).optional(),
});

/**
 * Bible Chapter Guide - Get 1 chapter with background for a specific tag
 * Excludes last 90 chapters shown to user to avoid repetition
 * Rate limited to 50 per day (shared with bible-subject key)
 */
router.post('/tag-chapters', authenticateToken, async (req, res, next) => {
  try {
    const { tag, category } = tagChapterSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Rate limit: per day for subject lookup (same key as old implementation)
    const allowed = await checkRateLimit(req.user!.id, 'bible-subject');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can request ${RATE_LIMITS.BIBLE_SUBJECT} chapter lookups per day`);
    }

    // Get user's complete history FOR THIS SPECIFIC TAG to avoid repetition
    // (Not global - same chapter can appear for different tags with different questions)
    // Permanent exclusion per tag-chapter pair = gamification (users can "complete" tags)
    const completedForThisTag = await prisma.chapterGuideHistory.findMany({
      where: {
        userId: req.user!.id,
        subject: tag, // Only exclude chapters they've seen for THIS tag
      },
      select: {
        chapterRef: true,
      },
    });

    const excludedChapters = completedForThisTag.map(r => r.chapterRef);

    // Query database for chapters with this tag
    let chapterTagsQuery: any = {
      tag: tag,
    };

    // If category specified, filter by it
    if (category) {
      chapterTagsQuery.category = category;
    }

    // Get all chapters with this tag (excluding recently shown)
    const chapterTags = await prisma.chapterTag.findMany({
      where: {
        ...chapterTagsQuery,
        chapter: {
          notIn: excludedChapters,
        },
      },
      select: {
        chapter: true,
        category: true,
      },
    });

    if (chapterTags.length === 0) {
      // User has completed all available chapters for this tag!
      // Check if tag exists at all
      const totalChaptersForTag = await prisma.chapterTag.count({
        where: chapterTagsQuery,
      });

      if (totalChaptersForTag === 0) {
        // Tag doesn't exist at all
        res.status(404).json({
          success: false,
          error: `No chapters found with tag "${tag}"`,
        });
        return;
      }

      // Tag completed! Celebration time
      res.status(200).json({
        success: false,
        completed: true,
        message: `You've completed all ${totalChaptersForTag} chapters for "${tag}"! 🎉`,
        chaptersCompleted: totalChaptersForTag,
        tag: tag,
      });
      return;
    }

    // Pick random chapter from available (excluding recent history)
    const randomIndex = Math.floor(Math.random() * chapterTags.length);
    const selected = chapterTags[randomIndex];
    const chapterRef = selected.chapter;

    // Get chapter content and tag-specific questions from database
    const [content, tagQuestions] = await Promise.all([
      prisma.chapterContent.findUnique({
        where: { chapter: chapterRef },
      }),
      prisma.tagChapterQuestion.findFirst({
        where: {
          chapter: chapterRef,
          tag: tag,
        },
      }),
    ]);

    // Save to chapter history
    await prisma.chapterGuideHistory.create({
      data: {
        userId: req.user!.id,
        chapterRef: chapterRef,
        subject: tag, // Store tag as subject for compatibility
        type: category || 'topic', // Store category as type
      },
    });

    await incrementRateLimit(req.user!.id, 'bible-subject');

    // Return chapter with background info (format matches old API for frontend compatibility)
    res.json({
      success: true,
      subject: tag,
      type: category || 'topic',
      category: selected.category, // Include actual category found
      chapter: {
        ref: chapterRef,
      },
      background: {
        literaryGenre: deriveGenreFromBookName(chapterRef),
        chapterSummary: content?.summary || '',
        leadingUpToThis: content?.leadingContext || '',
        keyThemes: [], // Removed per user request (users clicked tag already)
        studyQuestions: tagQuestions?.questions as string[] || [],
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: 'Invalid request', details: error.errors });
      return;
    }
    next(error);
  }
});

/**
 * Get available tags for a specific category
 * Returns unique tags with chapter counts
 */
router.get('/tags/:category', authenticateToken, async (req, res, next) => {
  try {
    const { category } = req.params;

    // Validate category
    if (!['topics', 'feelings', 'challenges', 'lifeStages'].includes(category)) {
      res.status(400).json({
        success: false,
        error: 'Invalid category. Must be: topics, feelings, challenges, or lifeStages',
      });
      return;
    }

    const prisma = getPrismaClient();

    // Get all tags for this category with counts
    const tags = await prisma.chapterTag.groupBy({
      by: ['tag'],
      where: {
        category: category,
      },
      _count: {
        tag: true,
      },
      orderBy: {
        _count: {
          tag: 'desc', // Most popular tags first
        },
      },
    });

    // Transform to simpler format
    const tagList = tags.map(t => ({
      tag: t.tag,
      count: t._count.tag,
    }));

    res.json({
      success: true,
      category: category,
      tags: tagList,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get all available tags grouped by category
 * Useful for frontend to build tag selection UI
 */
router.get('/tags', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    // Get tags grouped by category
    const [topics, feelings, challenges, lifeStages] = await Promise.all([
      prisma.chapterTag.groupBy({
        by: ['tag'],
        where: { category: 'topics' },
        _count: { tag: true },
        orderBy: { _count: { tag: 'desc' } },
      }),
      prisma.chapterTag.groupBy({
        by: ['tag'],
        where: { category: 'feelings' },
        _count: { tag: true },
        orderBy: { _count: { tag: 'desc' } },
      }),
      prisma.chapterTag.groupBy({
        by: ['tag'],
        where: { category: 'challenges' },
        _count: { tag: true },
        orderBy: { _count: { tag: 'desc' } },
      }),
      prisma.chapterTag.groupBy({
        by: ['tag'],
        where: { category: 'lifeStages' },
        _count: { tag: true },
        orderBy: { _count: { tag: 'desc' } },
      }),
    ]);

    res.json({
      success: true,
      tags: {
        topics: topics.map(t => ({ tag: t.tag, count: t._count.tag })),
        feelings: feelings.map(t => ({ tag: t.tag, count: t._count.tag })),
        challenges: challenges.map(t => ({ tag: t.tag, count: t._count.tag })),
        lifeStages: lifeStages.map(t => ({ tag: t.tag, count: t._count.tag })),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Derive literary genre from book name
 * (Same logic as old implementation for consistency)
 */
function deriveGenreFromBookName(chapterRef: string): string {
  const bookMatch = chapterRef.match(/^[^0-9:]+/);
  const bookName = (bookMatch ? bookMatch[0] : chapterRef).trim();

  const bookToGenre: Record<string, string> = {
    // Law/Torah
    'Genesis': 'Law/Torah', 'Exodus': 'Law/Torah', 'Leviticus': 'Law/Torah',
    'Numbers': 'Law/Torah', 'Deuteronomy': 'Law/Torah',
    // Historical Narrative
    'Joshua': 'Historical Narrative', 'Judges': 'Historical Narrative', 'Ruth': 'Historical Narrative',
    '1 Samuel': 'Historical Narrative', '2 Samuel': 'Historical Narrative',
    '1 Kings': 'Historical Narrative', '2 Kings': 'Historical Narrative',
    '1 Chronicles': 'Historical Narrative', '2 Chronicles': 'Historical Narrative',
    'Ezra': 'Historical Narrative', 'Nehemiah': 'Historical Narrative', 'Esther': 'Historical Narrative',
    // Poetry
    'Psalms': 'Poetry', 'Psalm': 'Poetry', 'Song of Songs': 'Poetry', 'Song of Solomon': 'Poetry',
    // Wisdom Literature
    'Proverbs': 'Wisdom Literature', 'Ecclesiastes': 'Wisdom Literature', 'Job': 'Wisdom Literature',
    // Prophecy
    'Isaiah': 'Prophecy', 'Jeremiah': 'Prophecy', 'Lamentations': 'Prophecy', 'Ezekiel': 'Prophecy',
    'Daniel': 'Prophecy', 'Hosea': 'Prophecy', 'Joel': 'Prophecy', 'Amos': 'Prophecy',
    'Obadiah': 'Prophecy', 'Jonah': 'Prophecy', 'Micah': 'Prophecy', 'Nahum': 'Prophecy',
    'Habakkuk': 'Prophecy', 'Zephaniah': 'Prophecy', 'Haggai': 'Prophecy', 'Zechariah': 'Prophecy', 'Malachi': 'Prophecy',
    // Gospel
    'Matthew': 'Gospel', 'Mark': 'Gospel', 'Luke': 'Gospel', 'John': 'Gospel',
    // Epistolary (Letter)
    'Romans': 'Epistolary (Letter)', '1 Corinthians': 'Epistolary (Letter)', '2 Corinthians': 'Epistolary (Letter)',
    'Galatians': 'Epistolary (Letter)', 'Ephesians': 'Epistolary (Letter)', 'Philippians': 'Epistolary (Letter)',
    'Colossians': 'Epistolary (Letter)', '1 Thessalonians': 'Epistolary (Letter)', '2 Thessalonians': 'Epistolary (Letter)',
    '1 Timothy': 'Epistolary (Letter)', '2 Timothy': 'Epistolary (Letter)', 'Titus': 'Epistolary (Letter)',
    'Philemon': 'Epistolary (Letter)', 'Hebrews': 'Epistolary (Letter)', 'James': 'Epistolary (Letter)',
    '1 Peter': 'Epistolary (Letter)', '2 Peter': 'Epistolary (Letter)', '1 John': 'Epistolary (Letter)',
    '2 John': 'Epistolary (Letter)', '3 John': 'Epistolary (Letter)', 'Jude': 'Epistolary (Letter)',
    // Apocalyptic
    'Revelation': 'Apocalyptic'
  };

  return bookToGenre[bookName] || 'Historical Narrative';
}

export { router as bibleChapterGuideV2Routes };
