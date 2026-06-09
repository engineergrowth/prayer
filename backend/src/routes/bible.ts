import { Router } from 'express';
import { z } from 'zod';
import { getBibleBooks, getBookChapters, getChapterContent, getAvailableVersions, getVerseText } from '../lib/bible';
import { authenticateToken } from '../middleware/auth';
import { getPrismaClient } from '../lib/database';
import { generateBibleExplore, generateSubjectVerses } from '../lib/ai';
import { checkRateLimit, getRedisClient, incrementRateLimit, RATE_LIMITS } from '../lib/redis';
import { ConflictError } from '../middleware/errorHandler';
import { getOrCreateVerseOfDay } from '../lib/verseOfDay';
import { getBibleErrorResponse, isBibleAPIError } from '../lib/bible-error-handler';

const router = Router();

/**
 * Get available Bible versions
 */
router.get('/versions', async (req, res, next) => {
  try {
    const versions = await getAvailableVersions();
    res.json(versions);
  } catch (error) {
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Get user's Bible version preference
 */
async function getUserBibleVersion(userId?: string): Promise<string> {
  if (!userId) return 'NLT';

  const prisma = getPrismaClient();
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { bibleTranslation: true },
  });

  return profile?.bibleTranslation || 'NLT';
}

/**
 * Get all Bible books
 */
router.get('/books', authenticateToken, async (req, res, next) => {
  try {
    console.log('Bible books route hit, user:', req.user?.id);
    const version = await getUserBibleVersion(req.user?.id);
    console.log('User Bible version:', version);
    const books = await getBibleBooks(version);
    console.log('Books fetched successfully:', books.length);
    res.json(books);
  } catch (error) {
    console.error('Error in Bible books route:', error);
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Get chapters for a specific book
 */
router.get('/books/:bookId/chapters', authenticateToken, async (req, res, next) => {
  try {
    const { bookId } = req.params;
    const version = await getUserBibleVersion(req.user?.id);
    const chapters = await getBookChapters(bookId, version);
    res.json(chapters);
  } catch (error) {
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Get chapter content
 */
router.get('/chapters/:chapterId', authenticateToken, async (req, res, next) => {
  try {
    const { chapterId } = req.params;
    const version = await getUserBibleVersion(req.user?.id);
    const content = await getChapterContent(chapterId, version);
    res.json(content);
  } catch (error) {
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Get the shared Verse of the Day, rendered in the user's preferred translation
 */
router.get('/verse-of-day', authenticateToken, async (req, res, next) => {
  try {
    const verseOfDay = await getOrCreateVerseOfDay(new Date());
    const translation = await getUserBibleVersion(req.user?.id);
    const verseText = await getVerseText(verseOfDay.verseRef, translation);

    res.json({
      verseRef: verseOfDay.verseRef,
      translation,
      verseText,
    });
  } catch (error) {
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Bible Explore - Deep study with translations, word insights, and theological reflection
 * Rate limited to RATE_LIMITS.BIBLE_EXPLORE per day
 */
const exploreSchema = z.object({
  verseRef: z.string().min(1, 'Verse reference is required'),
  verseText: z.string().min(1, 'Verse text is required'),
});

/**
 * Get Bible Explore limits
 */
router.get('/explore/limits', authenticateToken, async (req, res, next) => {
  try {
    const redis = getRedisClient();
    const key = `ratelimit:${req.user!.id}:bible-explore`;
    const count = await redis.get(key);
    const used = count ? parseInt(count) : 0;
    const remaining = RATE_LIMITS.BIBLE_EXPLORE - used;

    res.json({
      remaining,
      limit: RATE_LIMITS.BIBLE_EXPLORE,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get alternate translations based on user's current translation
 */
function getAlternateTranslations(currentTranslation: string): string[] {
  const allTranslations = ['BSB', 'NASB1995', 'KJV', 'WEB', 'ASV', 'NLT'];
  return allTranslations.filter(t => t !== currentTranslation);
}

router.post('/explore', authenticateToken, async (req, res, next) => {
  try {
    const { verseRef, verseText } = exploreSchema.parse(req.body);

    // Rate limit: explores per day
    const allowed = await checkRateLimit(req.user!.id, 'bible-explore');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can explore ${RATE_LIMITS.BIBLE_EXPLORE} verses per day`);
    }

    // Get user's Bible version
    const userTranslation = await getUserBibleVersion(req.user!.id);

    // Get alternate translations (the ones they're NOT using)
    const alternateTranslations = getAlternateTranslations(userTranslation);

    // Generate AI response
    const response = await generateBibleExplore(verseRef, verseText, userTranslation, alternateTranslations);

    // Increment rate limit
    await incrementRateLimit(req.user!.id, 'bible-explore');

    res.json({
      success: true,
      ...response,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid request',
        details: error.errors,
      });
      return;
    }
    if (isBibleAPIError(error)) {
      return res.status(503).json(getBibleErrorResponse());
    }
    return next(error);
  }
});

/**
 * Subject Chapters - Get 1 chapter for a topic/tag with pre-generated context and questions
 * Uses database tags instead of AI generation
 * Excludes last 90 chapters shown to user to avoid repetition
 * Rate limited to 50 per day (shared with other Bible lookups)
 */
const subjectChaptersSchema = z.object({
  subject: z.string().min(1).max(40).optional(),
  type: z.enum(['topic', 'mood', 'challenge', 'lifeStage', 'goingThrough']).optional().default('topic'),
});

router.post('/subject-chapters', authenticateToken, async (req, res, next) => {
  try {
    const { subject, type } = subjectChaptersSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Rate limit: per day for subject lookup
    const allowed = await checkRateLimit(req.user!.id, 'bible-subject');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can request ${RATE_LIMITS.BIBLE_SUBJECT} subject lookups per day`);
    }

    // Get user's recent chapter guide history to avoid repetition (last 90 chapters)
    const recentChapters = await prisma.chapterGuideHistory.findMany({
      where: {
        userId: req.user!.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 90,
      select: {
        chapterRef: true,
      },
    });

    const excludedChapterRefs = recentChapters.map(r => r.chapterRef);

    // Map type to category for database query
    const categoryMap: { [key: string]: string } = {
      'topic': 'topics',
      'mood': 'feelings',
      'challenge': 'challenges',
      'lifeStage': 'lifeStages',
      'goingThrough': 'goingThrough',
    };

    const category = categoryMap[type || 'topic'];

    // Find all chapters with this tag, excluding recently shown chapters
    const chapterTags = await prisma.chapterTag.findMany({
      where: {
        tag: subject,
        category: category,
        chapter: {
          notIn: excludedChapterRefs,
        },
      },
      select: {
        chapter: true,
      },
    });

    if (chapterTags.length === 0) {
      // No chapters found for this tag (or all have been shown recently)
      return res.json({
        success: false,
        error: 'No chapters available for this topic at the moment. Please try again later or choose a different topic.',
      });
    }

    // Randomly select one chapter
    const randomIndex = Math.floor(Math.random() * chapterTags.length);
    const selectedChapterRef = chapterTags[randomIndex].chapter;

    // Fetch chapter content (summary + leading context)
    const chapterContent = await prisma.chapterContent.findUnique({
      where: {
        chapter: selectedChapterRef,
      },
    });

    // Fetch tag-specific questions
    const tagQuestions = await prisma.tagChapterQuestion.findFirst({
      where: {
        chapter: selectedChapterRef,
        tag: subject,
      },
    });

    if (!chapterContent) {
      throw new Error(`Chapter content not found for ${selectedChapterRef}`);
    }

    // Save to history
    await prisma.chapterGuideHistory.create({
      data: {
        userId: req.user!.id,
        chapterRef: selectedChapterRef,
        subject: subject ?? "General",
        type: type || 'topic',
      },
    });

    await incrementRateLimit(req.user!.id, 'bible-subject');

    // Return chapter with all context
    return res.json({
      success: true,
      chapter: {
        ref: selectedChapterRef,
      },
      background: {
        chapterSummary: chapterContent.summary,
        leadingUpToThis: chapterContent.leadingContext,
        studyQuestions: tagQuestions?.questions || [],
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: 'Invalid request', details: error.errors });
      return;
    }
    return next(error);
  }
});


/**
 * Chapter Guide History - get recent selections for Compass
 */
router.get('/chapter-guide/history', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const history = await prisma.chapterGuideHistory.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        subject: true,
        type: true,
        chapterRef: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      history,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Subject Verses - Get 1 verse for a topic or mood (no frontend UI currently)
 * Excludes last 60 verses shown to user to avoid repetition
 * Rate limited to 50 per day (shared with Chapter Guide)
 */
const subjectSchema = z.object({
  subject: z.string().min(1).max(40).optional(),
  type: z.enum(['topic', 'mood']).optional().default('topic'),
});

router.post('/subject-verses', authenticateToken, async (req, res, next) => {
  try {
    const { subject, type } = subjectSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Rate limit: per day for subject lookup
    const allowed = await checkRateLimit(req.user!.id, 'bible-subject');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can request ${RATE_LIMITS.BIBLE_SUBJECT} subject verse lookups per day`);
    }

    // Get user's recent verse guide history to avoid repetition (last 90 verses)
    const recentVerses = await prisma.verseGuideHistory.findMany({
      where: {
        userId: req.user!.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 90,
      select: {
        verseRef: true,
      },
    });

    const excludedVerses = recentVerses.map(r => r.verseRef);

    const userTranslation = await getUserBibleVersion(req.user!.id);
    
    // Generate 1 verse (instead of 3)
    const fallbackSubject = subject ?? "General";
    const result = await generateSubjectVerses(fallbackSubject, type, userTranslation, excludedVerses);

    // Should have exactly 1 verse
    if (!result.verses || result.verses.length === 0) {
      throw new Error('No verse generated');
    }

    const verse = result.verses[0];

    // Save to history
    await prisma.verseGuideHistory.create({
      data: {
        userId: req.user!.id,
        verseRef: verse.ref,
        verseText: verse.text,
        subject: fallbackSubject,
        type: type || 'topic',
      },
    });

    await incrementRateLimit(req.user!.id, 'bible-subject');

    // Return 1 verse (no background - verse Jump Start removed)
    res.json({
      success: true,
      subject: result.subject,
      type: result.type,
      verse: {
        ref: verse.ref,
        text: verse.text,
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
 * Chapter Guide Details - return background for a specific subject/chapter combo
 * Used for Compass history to reopen the original chapter
 */
const chapterGuideDetailsSchema = z.object({
  subject: z.string().min(1).max(40).optional(),
  type: z.enum(['topic', 'mood', 'challenge', 'lifeStage', 'goingThrough']).optional().default('topic'),
  chapterRef: z.string().min(1, 'Chapter reference is required').max(50, 'Chapter reference too long'),
});

router.get('/chapter-guide/details', authenticateToken, async (req, res, next) => {
  try {
    const parsed = chapterGuideDetailsSchema.parse({
      subject: req.query.subject,
      type: req.query.type,
      chapterRef: req.query.chapterRef,
    });

    const prisma = getPrismaClient();
    const chapterContent = await prisma.chapterContent.findUnique({
      where: { chapter: parsed.chapterRef },
    });

    if (!chapterContent) {
      res.status(404).json({ success: false, error: 'Chapter content not found' });
      return;
    }

    let studyQuestions: string[] = [];
    if (parsed.subject) {
      const tagQuestions = await prisma.tagChapterQuestion.findFirst({
        where: {
          chapter: parsed.chapterRef,
          tag: parsed.subject,
        },
      });
      if (tagQuestions?.questions) {
        studyQuestions = tagQuestions.questions as string[];
      }
    }

    res.json({
      success: true,
      chapter: { ref: parsed.chapterRef },
      background: {
        chapterSummary: chapterContent.summary,
        leadingUpToThis: chapterContent.leadingContext,
        studyQuestions,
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

export { router as bibleRoutes };
