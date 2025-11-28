import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';
import { uploadConcertImage, deleteConcertImage, listConcertImages, getPresignedUploadUrl, getPresignedDownloadUrl } from '../lib/r2';

const router = Router();

// Validation schemas
const createConcertSchema = z.object({
  artist: z.string().min(1, 'Artist is required'),
  tourName: z.string().optional().nullable(),
  city: z.string().min(1, 'City is required'),
  state: z.string().optional().nullable(), // Optional for international
  country: z.string().min(2, 'Country code is required'), // ISO code
  ticketUrl: z.string().url('Valid ticket URL is required'),
  imageUrl: z.string().url('Valid image URL is required').optional().nullable(),
  date: z.string().datetime('Valid date is required'),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updateConcertSchema = createConcertSchema.partial();

/**
 * @swagger
 * /api/concerts:
 *   get:
 *     summary: Get all concerts
 *     tags: [Concerts]
 *     parameters:
 *       - in: query
 *         name: featured
 *         schema:
 *           type: boolean
 *         description: Filter by featured concerts
 *     responses:
 *       200:
 *         description: Concerts retrieved successfully
 */
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

router.get('/', async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const { featured, country, state } = req.query;

    const page = Math.max(parseInt((req.query.page as string) || '1', 10) || 1, 1);
    const pageSizeRaw = parseInt((req.query.pageSize as string) || (req.query.limit as string) || `${DEFAULT_PAGE_SIZE}`, 10) || DEFAULT_PAGE_SIZE;
    const pageSize = Math.min(Math.max(pageSizeRaw, 1), MAX_PAGE_SIZE);
    const skip = (page - 1) * pageSize;

    const normalizedCountry = typeof country === 'string' && country.trim().length > 0 && country.toLowerCase() !== 'all'
      ? country.trim().toUpperCase()
      : undefined;
    const normalizedState = typeof state === 'string' && state.trim().length > 0 && state.toLowerCase() !== 'all'
      ? state.trim().toUpperCase()
      : undefined;

    const where: any = {};
    // Align "today" to midnight Pacific so West Coast users don't see the day flip early
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const pacificMidnightUtc = new Date(Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
    ));
    where.date = { gte: pacificMidnightUtc };
    if (featured === 'true') {
      where.isFeatured = true;
    }
    if (normalizedCountry) {
      where.country = normalizedCountry;
    }
    if (normalizedState) {
      where.state = normalizedState;
    }

    const [concerts, total] = await prisma.$transaction([
      prisma.concert.findMany({
        where,
        orderBy: [
          { isFeatured: 'desc' },
          { date: 'asc' },
          { createdAt: 'desc' }
        ],
        skip,
        take: pageSize,
      }),
      prisma.concert.count({ where }),
    ]);

    const totalPages = pageSize ? Math.ceil(total / pageSize) : 0;

    res.json({
      concerts,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
        hasMore: skip + concerts.length < total,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/filters', async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const selectedCountry = typeof req.query.country === 'string'
      ? req.query.country.trim().toUpperCase()
      : undefined;

    const countries = await prisma.concert.findMany({
      distinct: ['country'],
      select: { country: true },
      orderBy: { country: 'asc' },
    });

    let states: string[] = [];
    if (selectedCountry === 'US') {
      const distinctStates = await prisma.concert.findMany({
        where: {
          country: 'US',
          state: { not: null },
        },
        distinct: ['state'],
        select: { state: true },
        orderBy: { state: 'asc' },
      });
      states = distinctStates
        .map(row => row.state)
        .filter((value): value is string => Boolean(value));
    }

    res.json({
      countries: countries
        .map(row => row.country)
        .filter((value): value is string => Boolean(value)),
      states,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/upload:
 *   post:
 *     summary: Upload concert image (admin only)
 *     tags: [Concerts]
 *     security:
 *       - bearerAuth: []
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

    const result = await uploadConcertImage(buffer, fileName, contentType);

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
 * /api/concerts/download-url:
 *   get:
 *     summary: Get presigned URL for image download
 *     tags: [Concerts]
 */
router.get('/download-url', async (req, res, next) => {
  try {
    const { key } = req.query;

    if (!key) {
      res.status(400).json({ error: 'key is required' });
      return;
    }

    const downloadUrl = await getPresignedDownloadUrl(key as string);

    res.json({ downloadUrl });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/images:
 *   get:
 *     summary: List all concert images (admin only)
 *     tags: [Concerts]
 *     security:
 *       - bearerAuth: []
 */
router.get('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const images = await listConcertImages();
    res.json({ images });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/images:
 *   delete:
 *     summary: Delete a concert image (admin only)
 *     tags: [Concerts]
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

    await deleteConcertImage(key);
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts:
 *   post:
 *     summary: Create a new concert (admin only)
 *     tags: [Concerts]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               artist:
 *                 type: string
 *               tourName:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               country:
 *                 type: string
 *               ticketUrl:
 *                 type: string
 *               date:
 *                 type: string
 *               isFeatured:
 *                 type: boolean
 *               featuredOrder:
 *                 type: number
 *     responses:
 *       201:
 *         description: Concert created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createConcertSchema.parse(req.body);
    const prisma = getPrismaClient();

    const concert = await prisma.concert.create({
      data: {
        ...validatedData,
        date: new Date(validatedData.date),
      },
    });

    res.status(201).json({ concert });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid concert data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/{id}:
 *   get:
 *     summary: Get a concert by ID
 *     tags: [Concerts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Concert retrieved successfully
 *       404:
 *         description: Concert not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const concert = await prisma.concert.findUnique({
      where: { id },
    });

    if (!concert) {
      throw new NotFoundError('Concert not found');
    }

    res.json({ concert });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/{id}:
 *   put:
 *     summary: Update a concert (admin only)
 *     tags: [Concerts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               artist:
 *                 type: string
 *               tourName:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               country:
 *                 type: string
 *               ticketUrl:
 *                 type: string
 *               date:
 *                 type: string
 *               isFeatured:
 *                 type: boolean
 *               featuredOrder:
 *                 type: number
 *     responses:
 *       200:
 *         description: Concert updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Concert not found
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateConcertSchema.parse(req.body);
    const prisma = getPrismaClient();

    const updateData: any = { ...validatedData };
    if (validatedData.date) {
      updateData.date = new Date(validatedData.date);
    }

    const concert = await prisma.concert.update({
      where: { id },
      data: updateData,
    });

    res.json({ concert });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid concert data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/concerts/{id}:
 *   delete:
 *     summary: Delete a concert (admin only)
 *     tags: [Concerts]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Concert deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Concert not found
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.concert.delete({
      where: { id },
    });

    res.json({ message: 'Concert deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as concertsRoutes };
