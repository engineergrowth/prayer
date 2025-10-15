import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';
import { uploadPersonImage, deletePersonImage, listPersonImages } from '../lib/r2';

const router = Router();

// Validation schemas
const createPersonSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().min(1, 'Description is required'),
  imageUrl: z.string().url(),
  websiteUrl: z.string().url().optional().nullable(),
  facebookUrl: z.string().url().optional().nullable(),
  instagramUrl: z.string().url().optional().nullable(),
  youtubeUrl: z.string().url().optional().nullable(),
  twitterUrl: z.string().url().optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updatePersonSchema = createPersonSchema.partial();

/**
 * @swagger
 * /api/persons:
 *   get:
 *     summary: Get all persons
 *     tags: [Persons]
 *     parameters:
 *       - in: query
 *         name: featured
 *         schema:
 *           type: boolean
 *         description: Filter by featured persons
 *     responses:
 *       200:
 *         description: Persons retrieved successfully
 */
router.get('/', async (req, res, next) => {
  try {
    const { featured } = req.query;
    const prisma = getPrismaClient();

    const where = featured === 'true' ? { isFeatured: true } : {};

    const persons = await prisma.person.findMany({
      where,
      orderBy: [
        { isFeatured: 'desc' },
        { createdAt: 'desc' }
      ],
    });

    res.json({ persons });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/upload:
 *   post:
 *     summary: Upload person image (admin only)
 *     tags: [Persons]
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

    // Upload directly to R2 from backend (this generates the key internally)
    const result = await uploadPersonImage(buffer, fileName, contentType);

    res.json({
      success: true,
      key: result.key,
      publicUrl: result.url
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/images:
 *   get:
 *     summary: List all person images (admin only)
 *     tags: [Persons]
 *     security:
 *       - bearerAuth: []
 */
router.get('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const images = await listPersonImages();
    res.json({ images });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/images:
 *   delete:
 *     summary: Delete a person image (admin only)
 *     tags: [Persons]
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

    await deletePersonImage(key);
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/persons:
 *   post:
 *     summary: Create a new person (admin only)
 *     tags: [Persons]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createPersonSchema.parse(req.body);
    const prisma = getPrismaClient();

    const person = await prisma.person.create({
      data: validatedData,
    });

    res.status(201).json({ person });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid person data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/{id}:
 *   get:
 *     summary: Get a person by ID
 *     tags: [Persons]
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const person = await prisma.person.findUnique({
      where: { id },
    });

    if (!person) {
      throw new NotFoundError('Person not found');
    }

    res.json({ person });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/{id}:
 *   put:
 *     summary: Update a person (admin only)
 *     tags: [Persons]
 *     security:
 *       - bearerAuth: []
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updatePersonSchema.parse(req.body);
    const prisma = getPrismaClient();

    const person = await prisma.person.update({
      where: { id },
      data: validatedData,
    });

    res.json({ person });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid person data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/persons/{id}:
 *   delete:
 *     summary: Delete a person (admin only)
 *     tags: [Persons]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.person.delete({
      where: { id },
    });

    res.json({ message: 'Person deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as personsRoutes };
