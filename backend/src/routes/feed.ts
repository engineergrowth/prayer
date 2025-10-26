import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';

const router = Router();
const prisma = getPrismaClient();

// Validation schemas
const createFeedItemSchema = z.object({
  type: z.enum(['APP_NEWS', 'CHRISTIAN_NEWS', 'MUSIC_RELEASE', 'BOOK_REVIEW', 'CHURCH_HIGHLIGHT', 'PEOPLE_HIGHLIGHT']),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  youtubeUrl: z.string().url().optional().or(z.literal('')),
  linkUrl: z.string().url().optional().or(z.literal('')),
  linkText: z.string().optional(),
  instagramUrl: z.string().url().optional().or(z.literal('')),
  twitterUrl: z.string().url().optional().or(z.literal('')),
  tiktokUrl: z.string().url().optional().or(z.literal('')),
  facebookUrl: z.string().url().optional().or(z.literal('')),
  websiteUrl: z.string().url().optional().or(z.literal('')),
  iconName: z.string().optional(),
  isFeatured: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  publishedAt: z.string().datetime().optional(),
});

const updateFeedItemSchema = createFeedItemSchema.partial();

// GET /api/feed - Get all feed items (public + pinned app news)
router.get('/', async (req, res, next) => {
  try {
    const feedItems = await prisma.feedItem.findMany({
      orderBy: [
        { isPinned: 'desc' }, // Pinned items first
        { publishedAt: 'desc' }, // Then by date
      ],
      where: {
        publishedAt: {
          lte: new Date(), // Only show published items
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
      take: 4, // Max 4 pinned items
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

    const feedItem = await prisma.feedItem.findUnique({
      where: { id },
    });

    if (!feedItem) {
      return res.status(404).json({ error: 'Feed item not found' });
    }

    res.json(feedItem);
  } catch (error) {
    next(error);
  }
});

// POST /api/feed - Create feed item (admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const data = createFeedItemSchema.parse(req.body);

    // Convert empty strings to null for URLs
    const feedItem = await prisma.feedItem.create({
      data: {
        ...data,
        imageUrl: data.imageUrl || null,
        youtubeUrl: data.youtubeUrl || null,
        linkUrl: data.linkUrl || null,
        instagramUrl: data.instagramUrl || null,
        twitterUrl: data.twitterUrl || null,
        tiktokUrl: data.tiktokUrl || null,
        facebookUrl: data.facebookUrl || null,
        websiteUrl: data.websiteUrl || null,
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : new Date(),
      },
    });

    res.json(feedItem);
  } catch (error) {
    next(error);
  }
});

// PUT /api/feed/:id - Update feed item (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updateFeedItemSchema.parse(req.body);

    const feedItem = await prisma.feedItem.update({
      where: { id },
      data: {
        ...data,
        imageUrl: data.imageUrl === '' ? null : data.imageUrl,
        youtubeUrl: data.youtubeUrl === '' ? null : data.youtubeUrl,
        linkUrl: data.linkUrl === '' ? null : data.linkUrl,
        instagramUrl: data.instagramUrl === '' ? null : data.instagramUrl,
        twitterUrl: data.twitterUrl === '' ? null : data.twitterUrl,
        tiktokUrl: data.tiktokUrl === '' ? null : data.tiktokUrl,
        facebookUrl: data.facebookUrl === '' ? null : data.facebookUrl,
        websiteUrl: data.websiteUrl === '' ? null : data.websiteUrl,
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : undefined,
      },
    });

    res.json(feedItem);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/feed/:id - Delete feed item (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    await prisma.feedItem.delete({
      where: { id },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
