import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken, requireChurchAdminOrAdmin } from '../middleware/auth';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';

const router = Router();

const createChurchSchema = z.object({
  name: z.string().min(1, 'Church name is required').max(200, 'Name too long'),
  city: z.string().max(100, 'City name too long').optional(),
  state: z.string().max(100, 'State name too long').optional(),
  country: z.string().max(100, 'Country name too long').optional(),
  website: z.string().url('Invalid website URL').optional(),
  denomination: z.string().max(100, 'Denomination too long').optional(),
  imageUrl: z.string().url('Invalid image URL').optional(),
});

const updateChurchSchema = createChurchSchema.partial();

const createSermonSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  description: z.string().max(2000, 'Description too long').optional(),
  imageUrl: z.string().url('Invalid image URL').optional(),
  startsAt: z.string().datetime('Invalid start date'),
  endsAt: z.string().datetime('Invalid end date').optional(),
  mode: z.enum(['IN_PERSON', 'LIVESTREAM', 'HYBRID']).default('IN_PERSON'),
  livestreamUrl: z.string().url('Invalid livestream URL').optional(),
  locationText: z.string().max(500, 'Location text too long').optional(),
  videoUrl: z.string().url('Invalid video URL').optional(),
  audioUrl: z.string().url('Invalid audio URL').optional(),
  canceled: z.boolean().default(false),
});

const updateSermonSchema = createSermonSchema.partial();

const paginationSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 20),
});

/**
 * @swagger
 * /api/churches:
 *   get:
 *     summary: Get all churches
 *     tags: [Churches]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Churches retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 churches:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       name:
 *                         type: string
 *                       city:
 *                         type: string
 *                       state:
 *                         type: string
 *                       country:
 *                         type: string
 *                       website:
 *                         type: string
 *                       denomination:
 *                         type: string
 *                       imageUrl:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 */
router.get('/', async (req, res, next) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    
    const [churches, total] = await Promise.all([
      prisma.church.findMany({
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.church.count(),
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      churches,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid query parameters', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/churches:
 *   post:
 *     summary: Create a new church (Admin only)
 *     tags: [Churches]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               city:
 *                 type: string
 *                 maxLength: 100
 *               state:
 *                 type: string
 *                 maxLength: 100
 *               country:
 *                 type: string
 *                 maxLength: 100
 *               website:
 *                 type: string
 *                 format: uri
 *               denomination:
 *                 type: string
 *                 maxLength: 100
 *               imageUrl:
 *                 type: string
 *                 format: uri
 *     responses:
 *       201:
 *         description: Church created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.post('/', authenticateToken, requireChurchAdminOrAdmin, async (req, res, next) => {
  try {
    const data = createChurchSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    const church = await prisma.church.create({
      data: {
        ...data,
        managedById: req.user!.role === 'ADMIN' ? req.user!.id : undefined,
      },
    });
    
    res.status(201).json({ church });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid input data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/churches/{id}:
 *   get:
 *     summary: Get church by ID
 *     tags: [Churches]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Church ID
 *     responses:
 *       200:
 *         description: Church retrieved successfully
 *       404:
 *         description: Church not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const prisma = getPrismaClient();
    
    const church = await prisma.church.findUnique({
      where: { id },
    });
    
    if (!church) {
      throw new NotFoundError('Church');
    }
    
    res.json({ church });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/churches/{id}/sermons:
 *   get:
 *     summary: Get sermons for a church
 *     tags: [Churches]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Church ID
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Items per page
 *     responses:
 *       200:
 *         description: Sermons retrieved successfully
 *       404:
 *         description: Church not found
 */
router.get('/:id/sermons', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    // Check if church exists
    const church = await prisma.church.findUnique({
      where: { id },
    });
    
    if (!church) {
      throw new NotFoundError('Church');
    }
    
    const skip = (page - 1) * limit;
    
    const [sermons, total] = await Promise.all([
      prisma.sermon.findMany({
        where: { churchId: id },
        orderBy: { startsAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.sermon.count({
        where: { churchId: id },
      }),
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      sermons,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid query parameters', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

export { router as churchRoutes };
