import { Router } from 'express';
import { getBibleBooks, getBookChapters, getChapterContent, getAvailableVersions } from '../lib/bible';
import { authenticateToken } from '../middleware/auth';
import { getPrismaClient } from '../lib/database';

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
  if (!userId) return 'BSB';

  const prisma = getPrismaClient();
  const profile = await prisma.userProfile.findUnique({
    where: { userId },
    select: { bibleTranslation: true },
  });

  return profile?.bibleTranslation || 'BSB';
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

export { router as bibleRoutes };
