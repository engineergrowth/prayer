import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';
import { uploadPodcastImage, deletePodcastImage, listPodcastImages } from '../lib/r2';

const router = Router();

// Validation schemas
const createPodcastSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  youtubeUrl: z.string().url('Must be a valid YouTube URL').refine((url) =>
    url.includes('youtube.com') || url.includes('youtu.be'),
    { message: 'Must be a YouTube URL' }
  ),
  creators: z.string().min(1, 'Creators are required'),
  description: z.string().min(1, 'Description is required'),
  imageUrl: z.string().url(),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updatePodcastSchema = createPodcastSchema.partial();

/**
 * @swagger
 * /api/podcasts:
 *   get:
 *     summary: Get all podcasts
 *     tags: [Podcasts]
 *     parameters:
 *       - in: query
 *         name: featured
 *         schema:
 *           type: boolean
 *         description: Filter by featured podcasts
 *     responses:
 *       200:
 *         description: Podcasts retrieved successfully
 */
router.get('/', async (req, res, next) => {
  try {
    const { featured } = req.query;
    const prisma = getPrismaClient();

    const where = featured === 'true' ? { isFeatured: true } : {};

    const podcasts = await prisma.podcast.findMany({
      where,
      orderBy: [
        { isFeatured: 'desc' },
        { createdAt: 'desc' }
      ],
    });

    res.json({ podcasts });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/upload:
 *   post:
 *     summary: Upload podcast image (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Image uploaded successfully
 */
router.post('/upload', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const contentType = req.headers['content-type'] || 'image/jpeg';
    const fileName = (req.headers['x-file-name'] as string) || `image-${Date.now()}.jpg`;

    const buffer = req.body as Buffer;

    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: 'No file data received' });
      return;
    }

    const key = `podcasts/${Date.now()}-${fileName}`;

    // Upload directly to R2 from backend
    const result = await uploadPodcastImage(buffer, fileName, contentType);

    res.json({
      success: true,
      key,
      publicUrl: `https://images.christgrowth.com/${key}`
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/images:
 *   get:
 *     summary: List all podcast images (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 */
router.get('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const images = await listPodcastImages();
    res.json({ images });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/images:
 *   delete:
 *     summary: Delete a podcast image (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { key } = req.body;

    if (!key) {
      res.status(400).json({ error: 'Image key is required' });
      return;
    }

    await deletePodcastImage(key);
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts:
 *   post:
 *     summary: Create a new podcast (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createPodcastSchema.parse(req.body);
    const prisma = getPrismaClient();

    const podcast = await prisma.podcast.create({
      data: validatedData,
    });

    res.status(201).json({ podcast });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid podcast data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/{id}:
 *   get:
 *     summary: Get a podcast by ID
 *     tags: [Podcasts]
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const podcast = await prisma.podcast.findUnique({
      where: { id },
    });

    if (!podcast) {
      throw new NotFoundError('Podcast not found');
    }

    res.json({ podcast });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/{id}:
 *   put:
 *     summary: Update a podcast (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updatePodcastSchema.parse(req.body);
    const prisma = getPrismaClient();

    const podcast = await prisma.podcast.update({
      where: { id },
      data: validatedData,
    });

    res.json({ podcast });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid podcast data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/podcasts/{id}:
 *   delete:
 *     summary: Delete a podcast (admin only)
 *     tags: [Podcasts]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.podcast.delete({
      where: { id },
    });

    res.json({ message: 'Podcast deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as podcastsRoutes };
