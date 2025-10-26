import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';

const router = Router();

// Validation schemas
const createFeedItemSchema = z.object({
  type: z.enum(['APP_NEWS', 'CHRISTIAN_NEWS', 'MUSIC_RELEASE', 'BOOK_REVIEW', 'CHURCH_HIGHLIGHT', 'PEOPLE_HIGHLIGHT']),
  title: z.string().optional().nullable(),
  subtitle: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable().or(z.literal('')),
  youtubeUrl: z.string().url().optional().nullable().or(z.literal('')),
  linkUrl: z.string().url().optional().nullable().or(z.literal('')),
  linkText: z.string().optional().nullable(),
  instagramUrl: z.string().url().optional().nullable().or(z.literal('')),
  twitterUrl: z.string().url().optional().nullable().or(z.literal('')),
  tiktokUrl: z.string().url().optional().nullable().or(z.literal('')),
  facebookUrl: z.string().url().optional().nullable().or(z.literal('')),
  websiteUrl: z.string().url().optional().nullable().or(z.literal('')),
  iconName: z.string().optional().nullable(),
  isFeatured: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  publishedAt: z.string().datetime().optional().nullable(),
});

const updateFeedItemSchema = createFeedItemSchema.partial();

// GET /api/feed - Get all feed items (public + pinned app news)
router.get('/', async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const feedItems = await prisma.feedItem.findMany({
      orderBy: [
        { isPinned: 'desc' },
        { publishedAt: 'desc' },
      ],
      where: {
        publishedAt: {
          lte: new Date(),
        },
      },
    });

    res.json({ feedItems });
  } catch (error) {
    next(error);
  }
});

// GET /api/feed/pinned - Get only pinned app news
router.get('/pinned', async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const pinnedItems = await prisma.feedItem.findMany({
      where: {
        isPinned: true,
        type: 'APP_NEWS',
        publishedAt: {
          lte: new Date(),
        },
      },
      orderBy: {
        publishedAt: 'desc',
      },
      take: 4,
    });

    res.json({ feedItems: pinnedItems });
  } catch (error) {
    next(error);
  }
});

// GET /api/feed/:id - Get single feed item
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const feedItem = await prisma.feedItem.findUnique({
      where: { id },
    });

    if (!feedItem) {
      throw new NotFoundError('Feed item not found');
    }

    res.json(feedItem);
  } catch (error) {
    next(error);
  }
});

// POST /api/feed - Create feed item (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createFeedItemSchema.parse(req.body);
    const prisma = getPrismaClient();

    const feedItem = await prisma.feedItem.create({
      data: {
        ...validatedData,
        title: validatedData.title || null,
        subtitle: validatedData.subtitle || null,
        description: validatedData.description || null,
        imageUrl: validatedData.imageUrl || null,
        youtubeUrl: validatedData.youtubeUrl || null,
        linkUrl: validatedData.linkUrl || null,
        linkText: validatedData.linkText || null,
        instagramUrl: validatedData.instagramUrl || null,
        twitterUrl: validatedData.twitterUrl || null,
        tiktokUrl: validatedData.tiktokUrl || null,
        facebookUrl: validatedData.facebookUrl || null,
        websiteUrl: validatedData.websiteUrl || null,
        iconName: validatedData.iconName || null,
        publishedAt: validatedData.publishedAt ? new Date(validatedData.publishedAt) : new Date(),
      },
    });

    res.status(201).json(feedItem);
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid feed item data'));
      return;
    }
    next(error);
  }
});

// PUT /api/feed/:id - Update feed item (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateFeedItemSchema.parse(req.body);
    const prisma = getPrismaClient();

    const updateData: any = { ...validatedData };
    if (validatedData.title === '') updateData.title = null;
    if (validatedData.subtitle === '') updateData.subtitle = null;
    if (validatedData.description === '') updateData.description = null;
    if (validatedData.imageUrl === '') updateData.imageUrl = null;
    if (validatedData.youtubeUrl === '') updateData.youtubeUrl = null;
    if (validatedData.linkUrl === '') updateData.linkUrl = null;
    if (validatedData.linkText === '') updateData.linkText = null;
    if (validatedData.instagramUrl === '') updateData.instagramUrl = null;
    if (validatedData.twitterUrl === '') updateData.twitterUrl = null;
    if (validatedData.tiktokUrl === '') updateData.tiktokUrl = null;
    if (validatedData.facebookUrl === '') updateData.facebookUrl = null;
    if (validatedData.websiteUrl === '') updateData.websiteUrl = null;
    if (validatedData.iconName === '') updateData.iconName = null;
    if (validatedData.publishedAt) updateData.publishedAt = new Date(validatedData.publishedAt);

    const feedItem = await prisma.feedItem.update({
      where: { id },
      data: updateData,
    });

    res.json(feedItem);
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid feed item data'));
      return;
    }
    next(error);
  }
});

// DELETE /api/feed/:id - Delete feed item (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.feedItem.delete({
      where: { id },
    });

    res.json({ message: 'Feed item deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as feedRoutes };
