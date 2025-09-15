import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { ValidationError, NotFoundError, ConflictError } from '../middleware/errorHandler';

// Utility function to format display names consistently
function formatDisplayName(displayName: string): string {
  const parts = displayName.trim().split(' ');
  if (parts.length === 1) {
    return parts[0]; // Single name, return as is
  }
  
  const firstName = parts[0];
  const lastName = parts[parts.length - 1];
  const lastNameInitial = lastName.charAt(0).toUpperCase();
  
  return `${firstName} ${lastNameInitial}.`;
}

const router = Router();

const createPrayerRequestSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  details: z.string().max(1000, 'Details too long').optional(),
  unlockedByMatchId: z.string().uuid('Invalid match ID'),
});

const paginationSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 20),
  mine: z.string().optional().transform(val => val === 'true'),
});

/**
 * @swagger
 * /api/prayer/tasks/next:
 *   get:
 *     summary: Get next prayer task (pray for someone)
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Prayer task retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 match:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     request:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         title:
 *                           type: string
 *                         details:
 *                           type: string
 *                         user:
 *                           type: object
 *                           properties:
 *                             displayName:
 *                               type: string
 *       404:
 *         description: No prayer tasks available
 *       401:
 *         description: Unauthorized
 */
router.get('/tasks/next', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    
    // Find an active prayer request that the user hasn't already been assigned to
    const availableRequest = await prisma.prayerRequest.findFirst({
      where: {
        status: 'ACTIVE',
        userId: { not: req.user!.id }, // Not the user's own request
        matches: {
          none: {
            intercessorUserId: req.user!.id, // User hasn't already been assigned
          },
        },
      },
      include: {
        user: {
          select: {
            displayName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'asc', // Oldest first
      },
    });
    
    if (!availableRequest) {
      res.status(404).json({ message: 'No prayer tasks available at this time' });
      return;
    }
    
    // Create a prayer match for this user
    const match = await prisma.prayerMatch.create({
      data: {
        requestId: availableRequest.id,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
      include: {
        request: {
          include: {
            user: {
              select: {
                displayName: true,
              },
            },
          },
        },
      },
    });
    
    res.json({
      match: {
        id: match.id,
        request: {
          id: match.request.id,
          title: match.request.title,
          details: match.request.details,
          user: {
            displayName: formatDisplayName(match.request.user.displayName),
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/prayer/matches/{matchId}/complete:
 *   post:
 *     summary: Mark a prayer match as completed
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: matchId
 *         required: true
 *         schema:
 *           type: string
 *         description: Match ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               message:
 *                 type: string
 *                 maxLength: 500
 *                 description: Optional encouraging message for the person being prayed for
 *     responses:
 *       200:
 *         description: Prayer match completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 unlocked:
 *                   type: boolean
 *                   description: Whether this completion unlocks the ability to post a request
 *       404:
 *         description: Match not found
 *       401:
 *         description: Unauthorized
 */
const completeMatchSchema = z.object({
  message: z.string().max(500, 'Message too long').optional(),
});

router.post('/matches/:matchId/complete', authenticateToken, async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { message } = completeMatchSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    // Find and update the match
    const match = await prisma.prayerMatch.findFirst({
      where: {
        id: matchId,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
    });
    
    if (!match) {
      throw new NotFoundError('Prayer match');
    }
    
    // Update match status with optional message
    await prisma.prayerMatch.update({
      where: { id: matchId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        message: message?.trim() || null,
      },
    });

    // Update the prayer request to be answered (since someone prayed for it)
    await prisma.prayerRequest.update({
      where: { id: match.requestId },
      data: {
        isAnswered: true,
      },
    });
    
    res.json({
      message: 'Prayer completed successfully',
      unlocked: true, // This completion unlocks the ability to post a request
    });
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
 * /api/prayer/requests:
 *   post:
 *     summary: Create a new prayer request
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - unlockedByMatchId
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               details:
 *                 type: string
 *                 maxLength: 1000
 *               unlockedByMatchId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Prayer request created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 request:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     details:
 *                       type: string
 *                     status:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Invalid unlock match, already used, or rate limit exceeded (max 2 requests per day)
 */
router.post('/requests', authenticateToken, async (req, res, next) => {
  try {
    const { title, details, unlockedByMatchId } = createPrayerRequestSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    // Check rate limit: 2 prayer requests per day per user
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayRequestCount = await prisma.prayerRequest.count({
      where: {
        userId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });
    
    if (todayRequestCount >= 2) {
      throw new ConflictError('Rate limit exceeded: You can only submit 2 prayer requests per day');
    }
    
    // Verify the unlock match exists and belongs to the user
    const unlockMatch = await prisma.prayerMatch.findFirst({
      where: {
        id: unlockedByMatchId,
        intercessorUserId: req.user!.id,
        status: 'COMPLETED',
        unlocksRequest: null, // Not already used to unlock another request
      },
    });
    
    if (!unlockMatch) {
      throw new ConflictError('Invalid or already used unlock match');
    }
    
    // Create the prayer request
    const request = await prisma.prayerRequest.create({
      data: {
        userId: req.user!.id,
        title,
        details,
        unlockedByMatchId,
      },
    });
    
    res.status(201).json({
      request: {
        id: request.id,
        title: request.title,
        details: request.details,
        status: request.status,
        createdAt: request.createdAt,
      },
    });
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
 * /api/prayer/requests:
 *   get:
 *     summary: Get prayer requests
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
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
 *       - in: query
 *         name: mine
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Show only user's own requests
 *     responses:
 *       200:
 *         description: Prayer requests retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 requests:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       title:
 *                         type: string
 *                       details:
 *                         type: string
 *                       status:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       user:
 *                         type: object
 *                         properties:
 *                           displayName:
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
 *       401:
 *         description: Unauthorized
 */
router.get('/requests', authenticateToken, async (req, res, next) => {
  try {
    const { page, limit, mine } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    
    const where = mine 
      ? { userId: req.user!.id }
      : { 
          status: 'ACTIVE' as const,
          userId: { not: req.user!.id }, // Exclude user's own requests
        };
    
    const [requests, total] = await Promise.all([
      prisma.prayerRequest.findMany({
        where,
        include: {
          user: {
            select: {
              displayName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.prayerRequest.count({ where }),
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      requests: requests.map(r => ({
        id: r.id,
        title: r.title,
        details: r.details,
        status: r.status,
        isAnswered: r.isAnswered,
        createdAt: r.createdAt,
        user: {
          displayName: formatDisplayName(r.user.displayName),
        },
      })),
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
 * /api/prayer/requests/messages:
 *   get:
 *     summary: Get messages received for user's prayer requests
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Messages retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 messages:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       requestId:
 *                         type: string
 *                       requestTitle:
 *                         type: string
 *                       message:
 *                         type: string
 *                       intercessorName:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *       401:
 *         description: Unauthorized
 */
router.get('/requests/messages', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    
    // Get all completed matches for user's prayer requests that have messages
    const messages = await prisma.prayerMatch.findMany({
      where: {
        request: {
          userId: req.user!.id,
        },
        status: 'COMPLETED',
        message: {
          not: null,
        },
      },
      include: {
        request: {
          select: {
            id: true,
            title: true,
          },
        },
        intercessor: {
          select: {
            displayName: true,
          },
        },
      },
      orderBy: { completedAt: 'desc' },
    });
    
    res.json({
      messages: messages.map(match => ({
        id: match.id,
        requestId: match.request.id,
        requestTitle: match.request.title,
        message: match.message,
        intercessorName: formatDisplayName(match.intercessor.displayName),
        createdAt: match.completedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/prayer/matches/mine:
 *   get:
 *     summary: Get user's prayer matches (tasks they've been assigned)
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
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
 *         description: Prayer matches retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 matches:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       status:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       completedAt:
 *                         type: string
 *                         format: date-time
 *                       request:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           title:
 *                             type: string
 *                           details:
 *                             type: string
 *                           user:
 *                             type: object
 *                             properties:
 *                               displayName:
 *                                 type: string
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
 *       401:
 *         description: Unauthorized
 */
router.get('/matches/mine', authenticateToken, async (req, res, next) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    
    const [matches, total] = await Promise.all([
      prisma.prayerMatch.findMany({
        where: { intercessorUserId: req.user!.id },
        include: {
          request: {
            include: {
              user: {
                select: {
                  displayName: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.prayerMatch.count({
        where: { intercessorUserId: req.user!.id },
      }),
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      matches: matches.map(m => ({
        id: m.id,
        status: m.status,
        createdAt: m.createdAt,
        completedAt: m.completedAt,
        request: {
          id: m.request.id,
          title: m.request.title,
          details: m.request.details,
          user: {
            displayName: formatDisplayName(m.request.user.displayName),
          },
        },
      })),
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

const reportPrayerRequestSchema = z.object({
  requestId: z.string().uuid('Invalid request ID'),
  reason: z.enum([
    'INAPPROPRIATE_CONTENT',
    'SPAM_OR_ADVERTISING', 
    'OFFENSIVE_LANGUAGE',
    'PERSONAL_ATTACKS',
    'MEDICAL_ADVICE_REQUEST',
    'FINANCIAL_SOLICITATION',
    'POLITICAL_CONTENT',
    'OTHER'
  ]),
  description: z.string().max(500, 'Description too long').optional(),
});

/**
 * @swagger
 * /api/prayer/report:
 *   post:
 *     summary: Report a prayer request
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - requestId
 *               - reason
 *             properties:
 *               requestId:
 *                 type: string
 *                 format: uuid
 *               reason:
 *                 type: string
 *                 enum: [INAPPROPRIATE_CONTENT, SPAM_OR_ADVERTISING, OFFENSIVE_LANGUAGE, PERSONAL_ATTACKS, MEDICAL_ADVICE_REQUEST, FINANCIAL_SOLICITATION, POLITICAL_CONTENT, OTHER]
 *               description:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       201:
 *         description: Report submitted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 reportId:
 *                   type: string
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Prayer request not found
 */
router.post('/report', authenticateToken, async (req, res, next) => {
  try {
    const { requestId, reason, description } = reportPrayerRequestSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    // Verify the prayer request exists
    const prayerRequest = await prisma.prayerRequest.findUnique({
      where: { id: requestId },
    });
    
    if (!prayerRequest) {
      throw new NotFoundError('Prayer request not found');
    }
    
    // Check if user has already reported this request
    const existingReport = await prisma.prayerReport.findFirst({
      where: {
        requestId,
        reporterId: req.user!.id,
      },
    });
    
    if (existingReport) {
      throw new ConflictError('You have already reported this prayer request');
    }
    
    // Create the report
    const report = await prisma.prayerReport.create({
      data: {
        requestId,
        reporterId: req.user!.id,
        reason,
        description,
      },
    });
    
    res.status(201).json({
      message: 'Report submitted successfully',
      reportId: report.id,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

export { router as prayerRoutes };
