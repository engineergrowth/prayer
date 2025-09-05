import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken, requireChurchAdminOrAdmin } from '../middleware/auth';
import { ValidationError, NotFoundError, ForbiddenError } from '../middleware/errorHandler';

const router = Router();

const createSermonSchema = z.object({
  churchId: z.string().uuid('Invalid church ID'),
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

const updateSermonSchema = createSermonSchema.partial().omit({ churchId: true });

const paginationSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 20),
});

/**
 * @swagger
 * /api/sermons/upcoming:
 *   get:
 *     summary: Get upcoming sermons
 *     tags: [Sermons]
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
 *         description: Upcoming sermons retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sermons:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       title:
 *                         type: string
 *                       description:
 *                         type: string
 *                       startsAt:
 *                         type: string
 *                         format: date-time
 *                       endsAt:
 *                         type: string
 *                         format: date-time
 *                       mode:
 *                         type: string
 *                         enum: [IN_PERSON, LIVESTREAM, HYBRID]
 *                       livestreamUrl:
 *                         type: string
 *                       locationText:
 *                         type: string
 *                       church:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           name:
 *                             type: string
 *                           city:
 *                             type: string
 *                           state:
 *                             type: string
 *                           imageUrl:
 *                             type: string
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
router.get('/upcoming', async (req, res, next) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    const now = new Date();
    
    const [sermons, total] = await Promise.all([
      prisma.sermon.findMany({
        where: {
          startsAt: { gte: now },
          canceled: false,
        },
        include: {
          church: {
            select: {
              id: true,
              name: true,
              city: true,
              state: true,
              imageUrl: true,
            },
          },
        },
        orderBy: { startsAt: 'asc' },
        skip,
        take: limit,
      }),
      prisma.sermon.count({
        where: {
          startsAt: { gte: now },
          canceled: false,
        },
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

/**
 * @swagger
 * /api/sermons/past:
 *   get:
 *     summary: Get past sermons
 *     tags: [Sermons]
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
 *         description: Past sermons retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sermons:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       title:
 *                         type: string
 *                       description:
 *                         type: string
 *                       startsAt:
 *                         type: string
 *                         format: date-time
 *                       endsAt:
 *                         type: string
 *                         format: date-time
 *                       mode:
 *                         type: string
 *                         enum: [IN_PERSON, LIVESTREAM, HYBRID]
 *                       videoUrl:
 *                         type: string
 *                       audioUrl:
 *                         type: string
 *                       church:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           name:
 *                             type: string
 *                           city:
 *                             type: string
 *                           state:
 *                             type: string
 *                           imageUrl:
 *                             type: string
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
router.get('/past', async (req, res, next) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    const now = new Date();
    
    const [sermons, total] = await Promise.all([
      prisma.sermon.findMany({
        where: {
          startsAt: { lt: now },
          canceled: false,
        },
        include: {
          church: {
            select: {
              id: true,
              name: true,
              city: true,
              state: true,
              imageUrl: true,
            },
          },
        },
        orderBy: { startsAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.sermon.count({
        where: {
          startsAt: { lt: now },
          canceled: false,
        },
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

/**
 * @swagger
 * /api/sermons:
 *   post:
 *     summary: Create a new sermon (Admin or Church Admin only)
 *     tags: [Sermons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - churchId
 *               - title
 *               - startsAt
 *             properties:
 *               churchId:
 *                 type: string
 *                 format: uuid
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               imageUrl:
 *                 type: string
 *                 format: uri
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               endsAt:
 *                 type: string
 *                 format: date-time
 *               mode:
 *                 type: string
 *                 enum: [IN_PERSON, LIVESTREAM, HYBRID]
 *               livestreamUrl:
 *                 type: string
 *                 format: uri
 *               locationText:
 *                 type: string
 *                 maxLength: 500
 *               videoUrl:
 *                 type: string
 *                 format: uri
 *               audioUrl:
 *                 type: string
 *                 format: uri
 *               canceled:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Sermon created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Church not found
 */
router.post('/', authenticateToken, requireChurchAdminOrAdmin, async (req, res, next) => {
  try {
    const data = createSermonSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    // Check if church exists and user has permission
    const church = await prisma.church.findUnique({
      where: { id: data.churchId },
    });
    
    if (!church) {
      throw new NotFoundError('Church');
    }
    
    // Check permissions
    if (req.user!.role !== 'ADMIN' && church.managedById !== req.user!.id) {
      throw new ForbiddenError('You can only create sermons for churches you manage');
    }
    
    const sermon = await prisma.sermon.create({
      data: {
        ...data,
        startsAt: new Date(data.startsAt),
        endsAt: data.endsAt ? new Date(data.endsAt) : undefined,
      },
      include: {
        church: {
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            imageUrl: true,
          },
        },
      },
    });
    
    res.status(201).json({ sermon });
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
 * /api/sermons/{id}:
 *   patch:
 *     summary: Update a sermon (Admin or Church Admin only)
 *     tags: [Sermons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Sermon ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               imageUrl:
 *                 type: string
 *                 format: uri
 *               startsAt:
 *                 type: string
 *                 format: date-time
 *               endsAt:
 *                 type: string
 *                 format: date-time
 *               mode:
 *                 type: string
 *                 enum: [IN_PERSON, LIVESTREAM, HYBRID]
 *               livestreamUrl:
 *                 type: string
 *                 format: uri
 *               locationText:
 *                 type: string
 *                 maxLength: 500
 *               videoUrl:
 *                 type: string
 *                 format: uri
 *               audioUrl:
 *                 type: string
 *                 format: uri
 *               canceled:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Sermon updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Sermon not found
 */
router.patch('/:id', authenticateToken, requireChurchAdminOrAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updateSermonSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    // Check if sermon exists and user has permission
    const sermon = await prisma.sermon.findUnique({
      where: { id },
      include: {
        church: true,
      },
    });
    
    if (!sermon) {
      throw new NotFoundError('Sermon');
    }
    
    // Check permissions
    if (req.user!.role !== 'ADMIN' && sermon.church.managedById !== req.user!.id) {
      throw new ForbiddenError('You can only update sermons for churches you manage');
    }
    
    const updatedSermon = await prisma.sermon.update({
      where: { id },
      data: {
        ...data,
        startsAt: data.startsAt ? new Date(data.startsAt) : undefined,
        endsAt: data.endsAt ? new Date(data.endsAt) : undefined,
      },
      include: {
        church: {
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            imageUrl: true,
          },
        },
      },
    });
    
    res.json({ sermon: updatedSermon });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid input data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

export { router as sermonRoutes };
