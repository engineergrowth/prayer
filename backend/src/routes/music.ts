import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';

const router = Router();
const prisma = getPrismaClient();

// Validation schemas
const createMusicSchema = z.object({
  artist: z.string().min(1, 'Artist is required'),
  song: z.string().min(1, 'Song title is required'),
  youtubeUrl: z.string().url('Valid YouTube URL is required'),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updateMusicSchema = z.object({
  artist: z.string().min(1, 'Artist is required').optional(),
  song: z.string().min(1, 'Song title is required').optional(),
  youtubeUrl: z.string().url('Valid YouTube URL is required').optional(),
  isFeatured: z.boolean().optional(),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

/**
 * @route GET /api/music
 * @desc Get all music (optionally filter by featured)
 * @access Public
 */
router.get('/', async (req, res, next) => {
  try {
    const { featured } = req.query;

    const where = featured === 'true' ? { isFeatured: true } : {};

    const music = await prisma.music.findMany({
      where,
      orderBy: [
        { isFeatured: 'desc' },
        { featuredOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    res.json({
      success: true,
      music,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/music/:id
 * @desc Get a single music entry by ID
 * @access Public
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const music = await prisma.music.findUnique({
      where: { id },
    });

    if (!music) {
      return res.status(404).json({
        success: false,
        error: 'Music not found',
      });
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
 * @route POST /api/music
 * @desc Create a new music entry
 * @access Admin only
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createMusicSchema.parse(req.body);

    const music = await prisma.music.create({
      data: validatedData,
    });

    res.status(201).json({
      success: true,
      music,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Invalid music data',
        details: error.errors,
      });
    }
    next(error);
  }
});

/**
 * @route PUT /api/music/:id
 * @desc Update a music entry
 * @access Admin only
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateMusicSchema.parse(req.body);

    const existingMusic = await prisma.music.findUnique({
      where: { id },
    });

    if (!existingMusic) {
      return res.status(404).json({
        success: false,
        error: 'Music not found',
      });
    }

    const music = await prisma.music.update({
      where: { id },
      data: validatedData,
    });

    res.json({
      success: true,
      music,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Invalid music data',
        details: error.errors,
      });
    }
    next(error);
  }
});

/**
 * @route DELETE /api/music/:id
 * @desc Delete a music entry
 * @access Admin only
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    const existingMusic = await prisma.music.findUnique({
      where: { id },
    });

    if (!existingMusic) {
      return res.status(404).json({
        success: false,
        error: 'Music not found',
      });
    }

    await prisma.music.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Music deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

export { router as musicRoutes };
