import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { ValidationError, NotFoundError, ConflictError } from '../middleware/errorHandler';
import { checkRateLimit, incrementRateLimit, getRedisClient } from '../lib/redis';

// Utility function to format display names consistently
function formatDisplayName(displayName: string | undefined): string {
  if (!displayName) {
    return 'Anonymous';
  }
  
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
  title: z.string().trim().max(200, 'Title too long').optional(),
  details: z.string().trim().min(1, 'Prayer details are required').max(1000, 'Details too long'),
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

    // Clean up abandoned prayer matches (older than 30 minutes)
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    await prisma.prayerMatch.deleteMany({
      where: {
        status: 'PENDING',
        createdAt: {
          lt: thirtyMinutesAgo,
        },
      },
    });

    // Get prayer count from Redis
    const redis = getRedisClient();
    const count = await redis.get(`ratelimit:${req.user!.id}:prayers`);
    const todayPrayerCount = parseInt(count || '0');
    const remaining = 3 - todayPrayerCount;

    if (todayPrayerCount >= 3) {
      return res.status(200).json({
        message: 'No prayer tasks available at this time',
        prayerLimit: {
          limit: 3,
          remaining: 0,
        },
      });
    }

    // Find an active prayer request that the user hasn't already been assigned to or skipped
    // Use a more efficient query with proper indexing
    const availableRequest = await prisma.prayerRequest.findFirst({
      where: {
        status: 'ACTIVE',
        userId: { not: req.user!.id }, // Not the user's own request
        matches: {
          none: {
            intercessorUserId: req.user!.id, // User hasn't already been assigned
          },
        },
        skips: {
          none: {
            intercessorUserId: req.user!.id, // User hasn't already skipped this request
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
      // Add limit for better performance
      take: 1,
    });

    if (!availableRequest) {
      res.status(200).json({
        message: 'No prayer tasks available at this time',
        prayerLimit: {
          limit: 3,
          remaining,
        },
      });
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
          status: match.request.status,
          isAnswered: match.request.isAnswered,
          createdAt: match.request.createdAt,
          user: {
            displayName: formatDisplayName(match.request.user.displayName),
          },
        },
      },
      prayerLimit: {
        limit: 3,
        remaining, // Count only completed prayers
      },
    });
    return;
  } catch (error) {
    next(error);
    return;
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

    // Check Redis rate limit: 3 prayers for others per day
    const allowed = await checkRateLimit(req.user!.id, 'prayers');
    if (!allowed) {
      throw new ConflictError('Rate limit exceeded: You can only pray for others 3 times per day');
    }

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

    // Increment rate limit counter after successful completion
    await incrementRateLimit(req.user!.id, 'prayers');

    res.json({
      message: 'Prayer completed successfully',
      unlocked: true, // This completion unlocks the ability to post a request
    });
    return;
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

/**
 * @swagger
 * /api/prayer/skip:
 *   post:
 *     summary: Skip a prayer request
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
 *             properties:
 *               requestId:
 *                 type: string
 *                 description: ID of the prayer request to skip
 *     responses:
 *       200:
 *         description: Prayer request skipped successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 skipsRemaining:
 *                   type: integer
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Prayer request not found
 *       429:
 *         description: Daily skip limit exceeded (max 5 skips per day)
 */
router.post('/skip', authenticateToken, async (req, res, next) => {
  try {
    const { requestId } = req.body;

    if (!requestId || typeof requestId !== 'string') {
      res.status(400).json({ error: 'Request ID is required' });
      return;
    }

    const prisma = getPrismaClient();

    // Check if the request exists
    const request = await prisma.prayerRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      res.status(404).json({ error: 'Prayer request not found' });
      return;
    }

    // Check Redis rate limit: 5 skips per day per user
    const allowed = await checkRateLimit(req.user!.id, 'skips');
    if (!allowed) {
      res.status(429).json({
        error: 'Daily skip limit exceeded. You can only skip 5 prayer requests per day.',
        skipsRemaining: 0
      });
      return;
    }

    // Check if user has already skipped this request
    const existingSkip = await prisma.prayerSkip.findFirst({
      where: {
        requestId: requestId,
        intercessorUserId: req.user!.id,
      },
    });

    if (existingSkip) {
      res.status(400).json({ error: 'You have already skipped this prayer request' });
      return;
    }

    // Create the skip record
    await prisma.prayerSkip.create({
      data: {
        requestId: requestId,
        intercessorUserId: req.user!.id,
      },
    });

    // Increment rate limit counter after successful skip
    await incrementRateLimit(req.user!.id, 'skips');

    // Calculate remaining skips from Redis
    const redis = getRedisClient();
    const count = await redis.get(`ratelimit:${req.user!.id}:skips`);
    const skipsRemaining = 5 - parseInt(count || '0');

    res.json({
      message: 'Prayer request skipped successfully',
      skipsRemaining: skipsRemaining,
    });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/prayer/matches/{matchId}/cancel:
 *   post:
 *     summary: Cancel a pending prayer match
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: matchId
 *         required: true
 *         schema:
 *           type: string
 *         description: Match ID to cancel
 *     responses:
 *       200:
 *         description: Prayer match cancelled successfully
 *       404:
 *         description: Match not found or not pending
 *       401:
 *         description: Unauthorized
 */
router.post('/matches/:matchId/cancel', authenticateToken, async (req, res, next) => {
  try {
    const { matchId } = req.params;

    const prisma = getPrismaClient();

    // Find and delete the pending match
    const deletedMatch = await prisma.prayerMatch.deleteMany({
      where: {
        id: matchId,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
    });

    if (deletedMatch.count === 0) {
      res.status(404).json({ error: 'Match not found or not pending' });
      return;
    }

    res.json({ message: 'Prayer match cancelled successfully' });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/prayer/limits:
 *   get:
 *     summary: Get user's daily limits and remaining counts
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User limits retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 prayersRemaining:
 *                   type: integer
 *                 requestsRemaining:
 *                   type: integer
 *                 skipsRemaining:
 *                   type: integer
 *       401:
 *         description: Unauthorized
 */
router.get('/limits', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    
    // Check daily prayer limit
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    
    const todayPrayerCount = await prisma.prayerMatch.count({
      where: {
        intercessorUserId: req.user!.id,
        status: 'COMPLETED',
        completedAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });
    
    const todayRequestCount = await prisma.prayerRequest.count({
      where: {
        userId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });
    
    const todaySkipCount = await prisma.prayerSkip.count({
      where: {
        intercessorUserId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });
    
    res.json({
      prayersRemaining: Math.max(0, 3 - todayPrayerCount),
      requestsRemaining: Math.max(0, 3 - todayRequestCount),
      skipsRemaining: Math.max(0, 5 - todaySkipCount),
    });
    return;
  } catch (error) {
    next(error);
  }
});

router.post('/requests', authenticateToken, async (req, res, next) => {
  try {
    const { title, details } = createPrayerRequestSchema.parse(req.body);

    // Check Redis rate limit: 3 prayer requests per day per user
    const allowed = await checkRateLimit(req.user!.id, 'requests');
    if (!allowed) {
      throw new ConflictError('Rate limit exceeded: You can only submit 3 prayer requests per day');
    }

    const prisma = getPrismaClient();

    // Create the prayer request
    const request = await prisma.prayerRequest.create({
      data: {
        userId: req.user!.id,
        title: title && title.trim().length > 0 ? title.trim() : null,
        details: details.trim(),
      },
    });

    // Increment rate limit counter after successful creation
    await incrementRateLimit(req.user!.id, 'requests');

    res.status(201).json({
      request: {
        id: request.id,
        title: request.title,
        details: request.details,
        status: request.status,
        isAnswered: request.isAnswered,
        createdAt: request.createdAt,
        user: { displayName: formatDisplayName(req.user!.displayName) },
      },
    });
    return;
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
    return;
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
        // @ts-ignore Prisma client typings may lag the schema locally until regenerate
        messageSeen: false,
      },
      select: {
        id: true,
        message: true,
        // @ts-ignore Prisma client typings may lag the schema locally until regenerate
        messageSeen: true,
        completedAt: true,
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
    
    const formattedMessages = messages.map(match => {
      const request = (match as any).request as { id: string; title: string | null } | undefined;
      const intercessor = (match as any).intercessor as { displayName: string | null } | undefined;

      return {
        id: match.id,
        requestId: request?.id || '',
        requestTitle: request?.title || '',
        message: match.message,
        intercessorName: formatDisplayName(intercessor?.displayName || undefined),
        createdAt: match.completedAt,
      };
    });

    res.json({
      messages: formattedMessages,
    });
    return;
  } catch (error) {
    next(error);
  }
});

router.post('/messages/:matchId/seen', authenticateToken, async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const prisma = getPrismaClient();

    const match = await prisma.prayerMatch.findFirst({
      where: {
        id: matchId,
        request: {
          userId: req.user!.id,
        },
      },
      select: {
        id: true,
        message: true,
        // @ts-ignore Prisma client typings may lag the schema locally until regenerate
        messageSeen: true,
      },
    }) as { id: string; message: string | null; messageSeen: boolean } | null;

    if (!match || !match.message) {
      throw new NotFoundError('Prayer message');
    }

    if (match.messageSeen) {
      res.json({ status: 'already_seen' });
      return;
    }

    await prisma.prayerMatch.update({
      where: { id: matchId },
      data: {
        // @ts-ignore Prisma client typings may lag the schema locally until regenerate
        messageSeen: true,
        messageSeenAt: new Date(),
      },
    });

    res.json({ status: 'ok' });
    return;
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
    return;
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

    // Check daily report limit: 3 reports per day per user (prevent abuse)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const todayReportCount = await prisma.prayerReport.count({
      where: {
        reporterId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    if (todayReportCount >= 3) {
      throw new ConflictError('Daily report limit exceeded. You can only report 3 prayer requests per day.');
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
    
    // Cancel any PENDING match for this user with this request (don't count against their prayer limit)
    await prisma.prayerMatch.deleteMany({
      where: {
        requestId,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
    });

    // Create the report and remove prayer from queue
    const report = await prisma.prayerReport.create({
      data: {
        requestId,
        reporterId: req.user!.id,
        reason,
        description,
      },
    });

    // Mark prayer request as CLOSED to remove from queue (admin can review and reactivate if needed)
    await prisma.prayerRequest.update({
      where: { id: requestId },
      data: { status: 'CLOSED' },
    });

    res.status(201).json({
      message: 'Report submitted successfully. This prayer request has been removed from the queue for review.',
      reportId: report.id,
    });
    return;
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/prayer/requests/{id}:
 *   delete:
 *     summary: Delete a prayer request
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Prayer request ID
 *     responses:
 *       200:
 *         description: Prayer request deleted successfully
 *       404:
 *         description: Prayer request not found
 *       409:
 *         description: Cannot delete closed prayer request
 *       401:
 *         description: Unauthorized
 */
router.delete('/requests/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;

    const prisma = getPrismaClient();

    // Check if prayer request exists and belongs to user
    const request = await prisma.prayerRequest.findFirst({
      where: {
        id,
        userId: req.user!.id,
      },
    });

    if (!request) {
      throw new NotFoundError('Prayer request');
    }

    // Only allow deleting ACTIVE or IN_PRAYER requests, not CLOSED
    if (request.status === 'CLOSED') {
      throw new ConflictError('Cannot delete a closed prayer request');
    }

    // Delete prayer request (cascade will delete matches and reports)
    await prisma.prayerRequest.delete({
      where: { id },
    });

    res.json({ message: 'Prayer request deleted successfully' });
    return;
  } catch (error) {
    next(error);
  }
});

export { router as prayerRoutes };
