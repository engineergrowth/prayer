import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken, optionalAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';

const router = Router();

// Validation schemas
const createLiveMusicSchema = z.object({
  artist: z.string().min(1, 'Artist is required'),
  song: z.string().min(1, 'Song title is required'),
  youtubeUrl: z.string().url('Valid YouTube URL is required'),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updateLiveMusicSchema = z.object({
  artist: z.string().min(1, 'Artist is required').optional(),
  song: z.string().min(1, 'Song title is required').optional(),
  youtubeUrl: z.string().url('Valid YouTube URL is required').optional(),
  isFeatured: z.boolean().optional(),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

/**
 * @route GET /api/live-music
 * @desc Get all live music (optionally filter by featured) with like counts and sorting
 * @query featured - Filter by featured live music
 * @query sort - Sort order: 'newest' | 'trending' | 'most_liked' (default: 'newest')
 * @access Public (like status requires auth)
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { featured, sort = 'newest' } = req.query;
    const prisma = getPrismaClient();
    const userId = req.user?.id; // Optional - only present if authenticated

    const where: any = featured === 'true' ? { isFeatured: true } : {};

    // For trending, only get music from last 72 hours
    if (sort === 'trending') {
      const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);
      where.createdAt = { gte: threeDaysAgo };
    }

    const music = await prisma.liveMusic.findMany({
      where,
      include: {
        _count: {
          select: { likes: true },
        },
        ...(userId && {
          likes: {
            where: { userId },
            select: { id: true },
          },
        }),
      },
    });

    // Transform the response to include likeCount and isLikedByUser
    let musicWithLikes = music.map((item) => ({
      ...item,
      likeCount: item._count.likes,
      isLikedByUser: userId ? item.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    }));

    // Sort based on query parameter
    switch (sort) {
      case 'trending':
        // TRENDING (default): Featured first, then by like count in 72hr window
        musicWithLikes.sort((a, b) => {
          // Featured songs always on top for default view
          if (a.isFeatured !== b.isFeatured) {
            return b.isFeatured ? 1 : -1;
          }
          // Within featured, sort by featuredOrder
          if (a.isFeatured && b.isFeatured && a.featuredOrder !== b.featuredOrder) {
            const orderA = a.featuredOrder ?? Infinity;
            const orderB = b.featuredOrder ?? Infinity;
            return orderA - orderB;
          }
          // Then by like count
          if (b.likeCount !== a.likeCount) {
            return b.likeCount - a.likeCount;
          }
          // Then by creation date
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        break;
      case 'most_liked':
        // MOST LOVED: Pure sort by all-time like count (no featured priority)
        musicWithLikes.sort((a, b) => {
          // Sort by like count
          if (b.likeCount !== a.likeCount) {
            return b.likeCount - a.likeCount;
          }
          // Then by creation date
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        break;
      case 'newest':
      default:
        // NEWEST: Pure sort by creation date (no featured priority)
        musicWithLikes.sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
    }

    res.json({
      success: true,
      music: musicWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/live-music/search
 * @desc Search live music by artist or song name using trigram similarity
 * @query q - Search query string
 * @query sort - Sort order: 'newest' | 'trending' | 'most_liked' (default: 'trending')
 * @access Public (like status requires auth)
 */
router.get('/search', optionalAuth, async (req, res, next) => {
  try {
    const { q, sort = 'trending' } = req.query;
    const prisma = getPrismaClient();
    const userId = req.user?.id;

    if (!q || typeof q !== 'string' || q.trim().length === 0) {
      res.status(400).json({ success: false, error: 'Search query required' });
      return;
    }

    const searchQuery = q.trim();

    // Use Prisma's contains (ILIKE) - will leverage GIN trigram indexes
    const music = await prisma.liveMusic.findMany({
      where: {
        OR: [
          { artist: { contains: searchQuery, mode: 'insensitive' } },
          { song: { contains: searchQuery, mode: 'insensitive' } },
        ],
      },
      include: {
        _count: {
          select: { likes: true },
        },
        ...(userId && {
          likes: {
            where: { userId },
            select: { id: true },
          },
        }),
      },
    });

    // Transform and sort (same logic as main endpoint)
    let musicWithLikes = music.map((item) => ({
      ...item,
      likeCount: item._count.likes,
      isLikedByUser: userId ? item.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    }));

    // Apply sorting
    switch (sort) {
      case 'trending':
        musicWithLikes.sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) {
            return b.isFeatured ? 1 : -1;
          }
          if (a.isFeatured && b.isFeatured && a.featuredOrder !== b.featuredOrder) {
            const orderA = a.featuredOrder ?? Infinity;
            const orderB = b.featuredOrder ?? Infinity;
            return orderA - orderB;
          }
          if (b.likeCount !== a.likeCount) {
            return b.likeCount - a.likeCount;
          }
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        break;
      case 'most_liked':
        musicWithLikes.sort((a, b) => {
          if (b.likeCount !== a.likeCount) {
            return b.likeCount - a.likeCount;
          }
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        break;
      case 'newest':
      default:
        musicWithLikes.sort((a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
    }

    res.json({
      success: true,
      music: musicWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/live-music/:id
 * @desc Get a single live music entry by ID
 * @access Public
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const music = await prisma.liveMusic.findUnique({
      where: { id },
    });

    if (!music) {
      res.status(404).json({
        success: false,
        error: 'Live music not found',
      });
      return;
    }

    res.json({
      success: true,
      music,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/live-music
 * @desc Create a new live music entry
 * @access Admin only
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createLiveMusicSchema.parse(req.body);
    const prisma = getPrismaClient();

    const music = await prisma.liveMusic.create({
      data: validatedData,
    });

    res.status(201).json({
      success: true,
      music,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid live music data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route PUT /api/live-music/:id
 * @desc Update a live music entry
 * @access Admin only
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateLiveMusicSchema.parse(req.body);
    const prisma = getPrismaClient();

    const existingMusic = await prisma.liveMusic.findUnique({
      where: { id },
    });

    if (!existingMusic) {
      res.status(404).json({
        success: false,
        error: 'Live music not found',
      });
      return;
    }

    const music = await prisma.liveMusic.update({
      where: { id },
      data: validatedData,
    });

    res.json({
      success: true,
      music,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid live music data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route DELETE /api/live-music/:id
 * @desc Delete a live music entry
 * @access Admin only
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const existingMusic = await prisma.liveMusic.findUnique({
      where: { id },
    });

    if (!existingMusic) {
      res.status(404).json({
        success: false,
        error: 'Live music not found',
      });
      return;
    }

    await prisma.liveMusic.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Live music deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/live-music/:id/like
 * @desc Like a live music entry
 * @access Authenticated users only
 */
router.post('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    // Check if music exists
    const music = await prisma.liveMusic.findUnique({
      where: { id },
    });

    if (!music) {
      res.status(404).json({
        success: false,
        error: 'Live music not found',
      });
      return;
    }

    // Check if already liked
    const existingLike = await prisma.liveMusicLike.findUnique({
      where: {
        userId_musicId: {
          userId,
          musicId: id,
        },
      },
    });

    if (existingLike) {
      res.status(400).json({
        success: false,
        error: 'Already liked this live music',
      });
      return;
    }

    // Create like
    await prisma.liveMusicLike.create({
      data: {
        userId,
        musicId: id,
      },
    });

    // Get updated like count
    const likeCount = await prisma.liveMusicLike.count({
      where: { musicId: id },
    });

    res.json({
      success: true,
      likeCount,
      isLikedByUser: true,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/live-music/:id/like
 * @desc Unlike a live music entry
 * @access Authenticated users only
 */
router.delete('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    // Check if music exists
    const music = await prisma.liveMusic.findUnique({
      where: { id },
    });

    if (!music) {
      res.status(404).json({
        success: false,
        error: 'Live music not found',
      });
      return;
    }

    // Delete like if exists
    await prisma.liveMusicLike.deleteMany({
      where: {
        userId,
        musicId: id,
      },
    });

    // Get updated like count
    const likeCount = await prisma.liveMusicLike.count({
      where: { musicId: id },
    });

    res.json({
      success: true,
      likeCount,
      isLikedByUser: false,
    });
  } catch (error) {
    next(error);
  }
});

export { router as liveMusicRoutes };
