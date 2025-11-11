import { Router } from 'express';
import { z } from 'zod';
import { getBibleBooks, getBookChapters, getChapterContent, getAvailableVersions } from '../lib/bible';
import { authenticateToken } from '../middleware/auth';
import { getPrismaClient } from '../lib/database';
import { generateBibleExplore, generateSubjectVerses, generateBibleBackground, generateSubjectChapters, generateChapterBackground } from '../lib/ai';
import { getBookMetadata } from '../lib/data/bible_metadata';
import { checkRateLimit, incrementRateLimit, getRedisClient, RATE_LIMITS } from '../lib/redis';
import { ConflictError } from '../middleware/errorHandler';

const router = Router();

/**
 * Get available Bible versions
 */
router.get('/versions', async (req, res, next) => {
  try {
    const versions = await getAvailableVersions();
    res.json(versions);
  } catch (error) {
    next(error);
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
    next(error);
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
    next(error);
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
    next(error);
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
    next(error);
  }
});

export { router as bibleRoutes };

/**
 * Bible Nav - Get 1 verse with background for a topic or mood
 * Excludes last 60 verses shown to user to avoid repetition
 * Rate limited to 50 per day (separate key)
 */
const subjectSchema = z.object({
  subject: z.string().min(1, 'Subject is required').max(40, 'Subject too long'),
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

    // Get user's recent verse guide history to avoid repetition (last 60 verses)
    const recentVerses = await prisma.verseGuideHistory.findMany({
      where: {
        userId: req.user!.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 60,
      select: {
        verseRef: true,
      },
    });

    const excludedVerses = recentVerses.map(r => r.verseRef);

    const userTranslation = await getUserBibleVersion(req.user!.id);
    
    // Generate 1 verse (instead of 3)
    const result = await generateSubjectVerses(subject, type, userTranslation, excludedVerses);

    // Should have exactly 1 verse
    if (!result.verses || result.verses.length === 0) {
      throw new Error('No verse generated');
    }

    const verse = result.verses[0];

    // Get background info for the verse (uses same cache as Jump Start)
    
    // Cache by verse + translation + prompt version (same as Jump Start)
    const redis = getRedisClient();
    const promptVersion = 'BG_V5';
    const cacheKey = `bible:bg:${userTranslation}:${verse.ref}:${promptVersion}`;
    const cached = await redis.get(cacheKey);
    
    let background;
    if (cached) {
      // Use cached background
      background = JSON.parse(cached);
    } else {
      // Generate and cache background
      const bookMatch = verse.ref.match(/^[^0-9:]+/);
      const bookName = (bookMatch ? bookMatch[0] : verse.ref).trim();
      const { facts: bookFacts, crossRefs: allowedCrossRefs } = buildBookFactsAndCrossRefs(bookName);

      background = await generateBibleBackground(verse.ref, verse.text, bookFacts, allowedCrossRefs);
      
      // Cache for 30 days (same as Jump Start)
      await redis.setex(cacheKey, 60 * 60 * 24 * 30, JSON.stringify(background));
    }

    // Save to history
    await prisma.verseGuideHistory.create({
      data: {
        userId: req.user!.id,
        verseRef: verse.ref,
        verseText: verse.text,
        subject: subject,
        type: type || 'topic',
      },
    });

    await incrementRateLimit(req.user!.id, 'bible-subject');

    // Return 1 verse with background info
    res.json({
      success: true,
      subject: result.subject,
      type: result.type,
      verse: {
        ref: verse.ref,
        text: verse.text,
      },
      background: background,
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
 * Bible Chapter Guide - Get 1 chapter with background for a topic or mood
 * Excludes last 60 chapters shown to user to avoid repetition
 * Rate limited to 50 per day (shared with bible-subject key)
 */
router.post('/subject-chapters', authenticateToken, async (req, res, next) => {
  try {
    const { subject, type } = subjectSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Rate limit: per day for subject lookup (shared with verse guide)
    const allowed = await checkRateLimit(req.user!.id, 'bible-subject');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can request ${RATE_LIMITS.BIBLE_SUBJECT} subject lookups per day`);
    }

    // Get user's recent chapter guide history to avoid repetition (last 60 chapters)
    const recentChapters = await prisma.chapterGuideHistory.findMany({
      where: {
        userId: req.user!.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 60,
      select: {
        chapterRef: true,
      },
    });

    const excludedChapters = recentChapters.map(r => r.chapterRef);

    const userTranslation = await getUserBibleVersion(req.user!.id);

    // Generate 1 chapter (instead of verse)
    const result = await generateSubjectChapters(subject, type, userTranslation, excludedChapters);

    // Should have exactly 1 chapter
    if (!result.chapters || result.chapters.length === 0) {
      throw new Error('No chapter generated');
    }

    const chapter = result.chapters[0];

    // Get background info for the chapter (uses separate cache from verse cache)

    // Cache by chapter + translation + prompt version (different from verse cache)
    const redis = getRedisClient();
    const promptVersion = 'BG_CH_V4'; // V4 - factual/descriptive, no casual language or interpretation
    const cacheKey = `bible:bg:chapter:${userTranslation}:${chapter.ref}:${promptVersion}`;
    const cached = await redis.get(cacheKey);

    let background;
    if (cached) {
      // Use cached background
      background = JSON.parse(cached);
    } else {
      // Generate and cache background
      const bookMatch = chapter.ref.match(/^[^0-9:]+/);
      const bookName = (bookMatch ? bookMatch[0] : chapter.ref).trim();
      const { facts: bookFacts, crossRefs: allowedCrossRefs } = buildBookFactsAndCrossRefs(bookName);

      background = await generateChapterBackground(chapter.ref, bookFacts, allowedCrossRefs);

      // Cache for 30 days (same as verse cache)
      await redis.setex(cacheKey, 60 * 60 * 24 * 30, JSON.stringify(background));
    }

    // Save to chapter history
    await prisma.chapterGuideHistory.create({
      data: {
        userId: req.user!.id,
        chapterRef: chapter.ref,
        subject: subject,
        type: type || 'topic',
      },
    });

    await incrementRateLimit(req.user!.id, 'bible-subject');

    // Return 1 chapter with background info
    res.json({
      success: true,
      subject: result.subject,
      type: result.type,
      chapter: {
        ref: chapter.ref,
      },
      background: background,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: 'Invalid request', details: error.errors });
      return;
    }
    next(error);
  }
});

// Bible Background - deterministic, neutral context (shares explore rate limit)
const backgroundSchema = z.object({
  verseRef: z.string().min(1, 'Verse reference is required'),
  verseText: z.string().min(1, 'Verse text is required'),
});

function buildBookFactsAndCrossRefs(bookName: string) {
  const meta = getBookMetadata(bookName);
  if (!meta) {
    return {
      facts: {
        book: bookName,
        author: 'not specified',
        audience: 'not specified',
        purpose: 'not specified',
        periodLabel: 'not specified',
        placement: 'not specified',
      },
      crossRefs: [] as string[],
    };
  }

  return {
    facts: {
      book: bookName,
      author: meta.author ?? 'not specified',
      audience: meta.audience ?? 'not specified',
      purpose: meta.purpose ?? 'not specified',
      periodLabel: meta.periodLabel ?? 'not specified',
      placement: meta.placementNote ?? 'not specified',
    },
    crossRefs: meta.approvedCrossRefs ?? [],
  };
}

router.post('/background', authenticateToken, async (req, res, next) => {
  try {
    const { verseRef, verseText } = backgroundSchema.parse(req.body);

    // Share rate limit with explore (UI currently shows explore limits)
    const allowed = await checkRateLimit(req.user!.id, 'bible-explore');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can explore ${RATE_LIMITS.BIBLE_EXPLORE} verses per day`);
    }

    const userTranslation = await getUserBibleVersion(req.user!.id);

    // Cache by verse + translation + prompt version
    const redis = getRedisClient();
    const promptVersion = 'BG_V5';
    const cacheKey = `bible:bg:${userTranslation}:${verseRef}:${promptVersion}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      res.json({ success: true, ...(JSON.parse(cached)) });
      return;
    }

    // Extract book name heuristically (before first digit or colon)
    const bookMatch = verseRef.match(/^[^0-9:]+/);
    const bookName = (bookMatch ? bookMatch[0] : verseRef).trim();
    const { facts: bookFacts, crossRefs: allowedCrossRefs } = buildBookFactsAndCrossRefs(bookName);

    const result = await generateBibleBackground(verseRef, verseText, bookFacts, allowedCrossRefs);

    await incrementRateLimit(req.user!.id, 'bible-explore');

    // Cache for 30 days
    await redis.setex(cacheKey, 60 * 60 * 24 * 30, JSON.stringify(result));

    res.json({ success: true, ...result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ success: false, error: 'Invalid request', details: error.errors });
      return;
    }
    next(error);
  }
});
