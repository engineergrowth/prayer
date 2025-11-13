import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';
import { getRedisClient } from '../lib/redis';
import { sendPrayerBanEmail, sendPrayerUnbanEmail, sendReporterWarningEmail } from '../lib/email';

const router = Router();

/**
 * @swagger
 * /api/admin/users:
 *   get:
 *     summary: Get all users (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Users retrieved successfully
 */
router.get('/users', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { page = '1', limit = '50', search = '' } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const prisma = getPrismaClient();

    const where = search
      ? {
          OR: [
            { email: { contains: search as string, mode: 'insensitive' as const } },
            { displayName: { contains: search as string, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          isBanned: true,
          bannedAt: true,
          bannedReason: true,
          moderationWarningCount: true,
          createdAt: true,
          _count: {
            select: {
              reflections: true,
              prayerRequests: true,
              reports: true,
              moderationLogs: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      users,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
});

const banUserSchema = z.object({
  reason: z.string().min(1, 'Ban reason is required'),
});

const warnUserSchema = z.object({
  reason: z.string().optional(),
});

/**
 * @swagger
 * /api/admin/users/{id}/ban:
 *   post:
 *     summary: Ban a user (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/users/:id/ban', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = banUserSchema.parse(req.body);

    const prisma = getPrismaClient();

  const user = await prisma.user.update({
      where: { id },
      data: {
        isBanned: true,
        bannedAt: new Date(),
        bannedReason: reason,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        isBanned: true,
        bannedAt: true,
        bannedReason: true,
      },
  });

    // Fire-and-forget ban email
    sendPrayerBanEmail(user.email, user.displayName, { reason }).catch((e) => {
      console.error('Failed to send ban email:', e);
    });

    res.json({
      message: 'User banned successfully',
      user,
    });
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
 * /api/admin/users/{id}/warn:
 *   post:
 *     summary: Warn a user (increment moderationWarningCount)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/users/:id/warn', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    // Accept optional reportId to auto-resolve the related report
    const body = warnUserSchema.extend({ reportId: z.string().uuid().optional() }).parse(req.body ?? {});

    const prisma = getPrismaClient();

    const user = await prisma.user.update({
      where: { id },
      data: {
        moderationWarningCount: { increment: 1 },
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        moderationWarningCount: true,
      },
    });

    // If a reportId is provided, mark that report RESOLVED with a resolution note
    if (body.reportId) {
      await prisma.prayerReport.update({
        where: { id: body.reportId },
        data: {
          status: 'RESOLVED',
          reviewedAt: new Date(),
          reviewedBy: req.user!.id,
          resolution: 'Reporter warned for inaccurate/false report',
        },
      }).catch(() => {});
    }

    // Include false-report count in email if available
    const falseCount = await prisma.prayerReport.count({ where: { reporterId: id, status: 'DISMISSED' } });

    res.json({
      message: 'User warned successfully',
      user,
    });

    // Fire-and-forget warning email after response
    sendReporterWarningEmail(user.email, user.displayName, { falseCount }).catch((e) => {
      console.error('Failed to send warning email:', e);
    });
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
 * /api/admin/users/{id}/unban:
 *   post:
 *     summary: Unban a user (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/users/:id/unban', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();
    const redis = getRedisClient();

    const user = await prisma.user.update({
      where: { id },
      data: {
        isBanned: false,
        bannedAt: null,
        bannedReason: null,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        isBanned: true,
      },
  });

    // Clear any report cooldown for this user
    try { await redis.del(`cooldown:reports:${id}`); } catch {}

    // Fire-and-forget unban email
    sendPrayerUnbanEmail(user.email, user.displayName).catch((e) => {
      console.error('Failed to send unban email:', e);
    });

    res.json({
      message: 'User unbanned successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/admin/reports:
 *   get:
 *     summary: Get all prayer reports (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.get('/reports', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { status, page = '1', limit = '50', search } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const prisma = getPrismaClient();

    // By default, exclude RESOLVED reports (they're archived/completed)
    // Only show RESOLVED if explicitly requested via status=RESOLVED
    const where: any = status 
      ? { status: status as any } 
      : { NOT: { status: 'RESOLVED' } };
    
    // Search: filter by request details, reporter email/name, or request user email/name
    if (search) {
      where.OR = [
        { request: { details: { contains: search as string, mode: 'insensitive' } } },
        { reporter: { email: { contains: search as string, mode: 'insensitive' } } },
        { reporter: { displayName: { contains: search as string, mode: 'insensitive' } } },
        { request: { user: { email: { contains: search as string, mode: 'insensitive' } } } },
        { request: { user: { displayName: { contains: search as string, mode: 'insensitive' } } } },
      ];
    }

    const [reports, total] = await Promise.all([
      prisma.prayerReport.findMany({
        where,
        include: {
          request: {
            select: {
              id: true,
              details: true,
              status: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  displayName: true,
                },
              },
            },
          },
          reporter: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.prayerReport.count({ where }),
    ]);

    res.json({
      reports,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
});

const resolveReportSchema = z.object({
  status: z.enum(['REVIEWED', 'RESOLVED', 'DISMISSED']),
  resolution: z.string().optional(),
});

/**
 * @swagger
 * /api/admin/reports/{id}/resolve:
 *   post:
 *     summary: Resolve a prayer report (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/reports/:id/resolve', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, resolution } = resolveReportSchema.parse(req.body);

    const prisma = getPrismaClient();

    const report = await prisma.prayerReport.update({
      where: { id },
      data: {
        status,
        resolution,
        reviewedAt: new Date(),
        reviewedBy: req.user!.id,
      },
      include: {
        request: {
          select: {
            id: true,
          },
        },
        reporter: {
          select: {
            id: true,
            email: true,
            displayName: true,
          },
        },
      },
    });

    res.json({
      message: 'Report resolved successfully',
      report,
    });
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
 * /api/admin/stats:
 *   get:
 *     summary: Get system statistics (Admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 users:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     byRole:
 *                       type: object
 *                       properties:
 *                         USER:
 *                           type: integer
 *                         ADMIN:
 *                           type: integer
 *                 reflections:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     today:
 *                       type: integer
 *                 prayers:
 *                   type: object
 *                   properties:
 *                     requests:
 *                       type: integer
 *                     matches:
 *                       type: integer
 *                     completed:
 *                       type: integer
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.get('/stats', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { getPrismaClient } = await import('../lib/database');
    const prisma = getPrismaClient();
    
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const [
      userStats,
      reflectionStats,
      prayerStats,
    ] = await Promise.all([
      // User statistics
      prisma.user.groupBy({
        by: ['role'],
        _count: { role: true },
      }).then(groups => {
        const byRole = groups.reduce((acc, group) => {
          acc[group.role] = group._count.role;
          return acc;
        }, {} as Record<string, number>);

        return {
          total: groups.reduce((sum, group) => sum + group._count.role, 0),
          byRole,
        };
      }),

      // Reflection statistics
      Promise.all([
        prisma.reflection.count(),
        prisma.reflection.count({
          where: {
            createdAt: { gte: today },
          },
        }),
      ]).then(([total, today]) => ({ total, today })),

      // Prayer statistics
      Promise.all([
        prisma.prayerRequest.count(),
        prisma.prayerMatch.count(),
        prisma.prayerMatch.count({
          where: { status: 'COMPLETED' },
        }),
      ]).then(([requests, matches, completed]) => ({ requests, matches, completed })),
    ]);

    res.json({
      users: userStats,
      reflections: reflectionStats,
      prayers: prayerStats,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/messages - Get all messages (admin only)
// Removed testimonies admin endpoints

/**
 * @swagger
 * /api/admin/prayer-requests/{id}/reactivate:
 *   post:
 *     summary: Reactivate a closed prayer request (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/prayer-requests/:id/reactivate', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();
    const redis = getRedisClient();

    // Verify the prayer request exists and is CLOSED
    const prayerRequest = await prisma.prayerRequest.findUnique({
      where: { id },
    });

    if (!prayerRequest) {
      throw new NotFoundError('Prayer request not found');
    }

    if (prayerRequest.status !== 'CLOSED') {
      throw new ValidationError('Only CLOSED prayer requests can be reactivated');
    }

    // Gather reporter IDs for non-dismissed reports on this request
    const reportersToCooldown = await prisma.prayerReport.findMany({
      where: {
        requestId: id,
        NOT: { status: 'DISMISSED' },
      },
      select: { reporterId: true },
    });

    // Reactivate the prayer request and mark related reports as DISMISSED (false reports)
    const [updated] = await prisma.$transaction([
      prisma.prayerRequest.update({
        where: { id },
        data: { status: 'ACTIVE' },
      }),
      prisma.prayerReport.updateMany({
        where: {
          requestId: id,
          NOT: { status: 'DISMISSED' },
        },
        data: {
          status: 'DISMISSED',
          reviewedAt: new Date(),
          reviewedBy: req.user!.id,
          resolution: 'Returned to queue (false report)',
        },
      }),
    ]);

    // Apply a 7-day cooldown to each reporter (strict report limit)
    const cooldownSeconds = 7 * 24 * 60 * 60;
    await Promise.all(
      reportersToCooldown.map(({ reporterId }) =>
        redis.set(`cooldown:reports:${reporterId}`, '1', 'EX', cooldownSeconds)
      )
    );

    res.json({
      message: 'Prayer request reactivated successfully',
      request: updated,
    });
  } catch (error) {
    next(error);
  }
});

const banPrayerRequestSchema = z.object({
  reason: z.string().min(1, 'Ban reason is required'),
});

/**
 * @swagger
 * /api/admin/users/{id}/ban-from-report:
 *   post:
 *     summary: Ban a user completely (from prayer report review) (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 */
router.post('/users/:id/ban-from-report', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    // Accept optional reportId to auto-resolve the related report
    const parsed = banPrayerRequestSchema.extend({ reportId: z.string().uuid().optional() }).parse(req.body);
    const reason = parsed.reason;

    const prisma = getPrismaClient();

    // Use the existing /ban endpoint logic but with custom reason
    const user = await prisma.user.update({
      where: { id },
      data: {
        isBanned: true,
        bannedAt: new Date(),
        bannedReason: reason,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        isBanned: true,
        bannedAt: true,
        bannedReason: true,
      },
    });

    // If a reportId is provided, mark that report RESOLVED with a resolution note
    if (parsed.reportId) {
      await prisma.prayerReport.update({
        where: { id: parsed.reportId },
        data: {
          status: 'RESOLVED',
          reviewedAt: new Date(),
          reviewedBy: req.user!.id,
          resolution: 'Reporter banned for repeated false or inaccurate reports',
        },
      }).catch(() => {});
    }

    // Compute false-report count to include in the email
    const falseCount = await prisma.prayerReport.count({ where: { reporterId: id, status: 'DISMISSED' } });
    const emailReason = reason || `Repeated unconfirmed reports (${falseCount} dismissed)`;

    // Fire-and-forget ban email
    sendPrayerBanEmail(user.email, user.displayName, { reason: emailReason }).catch((e) => {
      console.error('Failed to send ban email:', e);
    });

    res.json({
      message: 'User banned successfully',
      user,
    });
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
 * /api/admin/moderation-logs:
 *   get:
 *     summary: Get all prayer moderation logs (admin only)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *       - in: query
 *         name: tier
 *         schema:
 *           type: integer
 *           enum: [1, 2, 3]
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Moderation logs retrieved successfully
 */
router.get('/moderation-logs', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { page = '1', limit = '50', tier, type, userId, search } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const prisma = getPrismaClient();

    const where: any = {};
    if (tier) {
      where.moderationTier = parseInt(tier as string, 10);
    }
    if (type) {
      where.type = type as string;
    }
    if (userId) {
      where.userId = userId as string;
    }
    // Search: filter by user email, display name, or request text
    if (search) {
      where.OR = [
        { user: { email: { contains: search as string, mode: 'insensitive' } } },
        { user: { displayName: { contains: search as string, mode: 'insensitive' } } },
        { requestText: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.prayerModerationLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              isBanned: true,
              moderationWarningCount: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.prayerModerationLog.count({ where }),
    ]);

    res.json({
      logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get unreviewed moderation logs for Review Station (Tier 3 only - banned users)
router.get('/moderation-logs/unreviewed', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { limit = '20' } = req.query;
    const limitNum = parseInt(limit as string, 10);

    const prisma = getPrismaClient();

    // Get unreviewed Tier 3 logs only (banned users), ordered by creation (oldest first - FIFO queue)
    // Note: Tier 2 (flagged) users are not banned and don't need review - they're just asked to revise
    const [logs, total] = await Promise.all([
      prisma.prayerModerationLog.findMany({
        where: {
          reviewed: false,
          moderationTier: 3, // Only Tier 3 (banned) - Tier 2 users are not banned
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              isBanned: true,
              moderationWarningCount: true,
              bannedAt: true,
              bannedReason: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' }, // FIFO: oldest first
        take: limitNum,
      }),
      prisma.prayerModerationLog.count({
        where: {
          reviewed: false,
          moderationTier: 3, // Only Tier 3 (banned)
        },
      }),
    ]);

    res.json({
      logs,
      total,
    });
  } catch (error) {
    next(error);
  }
});

// Mark moderation log as reviewed and take action (ban/unban)
router.post('/moderation-logs/:logId/review', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { logId } = req.params;
    const { action } = req.body; // 'ban' | 'unban' | 'warn'

    if (!['ban', 'unban', 'warn'].includes(action)) {
      return res.status(400).json({ error: 'Invalid action. Must be ban, unban, or warn' });
    }

    const prisma = getPrismaClient();

    // Get the log first
    const log = await prisma.prayerModerationLog.findUnique({
      where: { id: logId },
      include: { user: true },
    });

    if (!log) {
      return res.status(404).json({ error: 'Moderation log not found' });
    }

    // Perform the action
    switch (action) {
      case 'ban':
        // Confirm/keep the ban
        await prisma.user.update({
          where: { id: log.userId },
          data: {
            isBanned: true,
            bannedAt: log.user.bannedAt || new Date(), // Keep existing ban time or set now
            bannedReason: log.user.bannedReason || `Admin confirmed: ${log.aiReasoning}`,
          },
        });
        // Send ban email (fire-and-forget)
        sendPrayerBanEmail(log.user.email, log.user.displayName, { reason: log.user.bannedReason || 'Moderation decision' }).catch((e) => {
          console.error('Failed to send ban email:', e);
        });
        break;
      case 'unban':
        // Remove the ban
        await prisma.user.update({
          where: { id: log.userId },
          data: {
            isBanned: false,
            bannedAt: null,
            bannedReason: null,
          },
        });
        // Clear any report cooldown for this user
        try { const redis = getRedisClient(); await redis.del(`cooldown:reports:${log.userId}`); } catch {}
        // Send unban email (fire-and-forget)
        sendPrayerUnbanEmail(log.user.email, log.user.displayName).catch((e) => {
          console.error('Failed to send unban email:', e);
        });
        break;
      case 'warn':
        // Unban but keep warning count (logic can be enhanced later)
        await prisma.user.update({
          where: { id: log.userId },
          data: {
            isBanned: false,
            bannedAt: null,
            bannedReason: null,
            // Warning count already incremented when Tier 2 was logged
          },
        });
        // Send warning email (fire-and-forget)
        sendReporterWarningEmail(log.user.email, log.user.displayName).catch((e) => {
          console.error('Failed to send warning email:', e);
        });
        break;
      default:
        // This should never happen due to validation above
        return res.status(400).json({ error: 'Invalid action' });
    }

    // Mark the log as reviewed
    await prisma.prayerModerationLog.update({
      where: { id: logId },
      data: {
        reviewed: true,
        reviewedAt: new Date(),
        reviewedBy: req.user!.id,
      },
    });

    return res.json({
      success: true,
      message: `Successfully ${action}ned user and marked as reviewed`,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * @swagger
 * /api/admin/users/{id}:
 *   get:
 *     summary: Get detailed user info including moderation logs (admin only)
 *     tags: [Admin]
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
 *         description: User details retrieved successfully
 *       404:
 *         description: User not found
 */
router.get('/users/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firebaseUid: true,
        displayName: true,
        role: true,
        isBanned: true,
        bannedAt: true,
        bannedReason: true,
        canComment: true,
        commentBanReason: true,
        commentBannedAt: true,
        moderationWarningCount: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            reflections: true,
            prayerRequests: true,
            reports: true,
            moderationLogs: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    // Get recent moderation logs for this user
    const moderationLogs = await prisma.prayerModerationLog.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // Count of reporter's false reports (dismissed)
    const falseReportCount = await prisma.prayerReport.count({
      where: {
        reporterId: id,
        status: 'DISMISSED',
      },
    });

    res.json({
      user,
      moderationLogs,
      falseReportCount,
    });
  } catch (error) {
    next(error);
  }
});

const appNewsInputSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  body: z.string().min(1, 'Body is required'),
  ctaLabel: z.string().optional(),
  ctaUrl: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  isPublished: z.boolean().optional(),
});

const appAttributionInputSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  details: z.string().min(1, 'Details are required'),
  url: z.string().optional(),
  sortOrder: z.coerce.number().int().optional(),
  isPublished: z.boolean().optional(),
});

const trimOrNull = (value?: string | null): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const validateOptionalUrl = (value: string | null, field: string) => {
  if (!value) {
    return null;
  }
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error();
    }
    return value;
  } catch {
    throw new ValidationError('URL must be a valid http(s) address', field);
  }
};

router.get('/app/news', authenticateToken, requireAdmin, async (_req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const news = await prisma.appNews.findMany({
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });
    res.json({ news });
  } catch (error) {
    next(error);
  }
});

router.post('/app/news', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const body = appNewsInputSchema.parse(req.body ?? {});
    const prisma = getPrismaClient();
    const payload = {
      title: body.title.trim(),
      body: body.body.trim(),
      ctaLabel: trimOrNull(body.ctaLabel),
      ctaUrl: validateOptionalUrl(trimOrNull(body.ctaUrl), 'ctaUrl'),
      sortOrder: body.sortOrder ?? 0,
      isPublished: body.isPublished ?? true,
    };
    const news = await prisma.appNews.create({ data: payload });
    res.status(201).json({ news });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

router.patch('/app/news/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const body = appNewsInputSchema.partial().parse(req.body ?? {});
    const prisma = getPrismaClient();
    const existing = await prisma.appNews.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new NotFoundError('News item not found');
    }

    const payload = {
      title: body.title ? body.title.trim() : undefined,
      body: body.body ? body.body.trim() : undefined,
      ctaLabel: body.ctaLabel !== undefined ? trimOrNull(body.ctaLabel) : undefined,
      ctaUrl: body.ctaUrl !== undefined ? validateOptionalUrl(trimOrNull(body.ctaUrl), 'ctaUrl') : undefined,
      sortOrder: body.sortOrder,
      isPublished: body.isPublished,
    };

    const news = await prisma.appNews.update({
      where: { id: req.params.id },
      data: payload,
    });
    res.json({ news });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

router.delete('/app/news/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    await prisma.appNews.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'News item deleted' });
  } catch (error) {
    next(error);
  }
});

router.get('/app/attributions', authenticateToken, requireAdmin, async (_req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const attributions = await prisma.appAttribution.findMany({
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' },
      ],
    });
    res.json({ attributions });
  } catch (error) {
    next(error);
  }
});

router.post('/app/attributions', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const body = appAttributionInputSchema.parse(req.body ?? {});
    const prisma = getPrismaClient();
    const payload = {
      label: body.label.trim(),
      details: body.details.trim(),
      url: validateOptionalUrl(trimOrNull(body.url), 'url'),
      sortOrder: body.sortOrder ?? 0,
      isPublished: body.isPublished ?? true,
    };
    const attribution = await prisma.appAttribution.create({ data: payload });
    res.status(201).json({ attribution });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

router.patch('/app/attributions/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const body = appAttributionInputSchema.partial().parse(req.body ?? {});
    const prisma = getPrismaClient();
    const existing = await prisma.appAttribution.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw new NotFoundError('Attribution not found');
    }

    const payload = {
      label: body.label ? body.label.trim() : undefined,
      details: body.details ? body.details.trim() : undefined,
      url: body.url !== undefined ? validateOptionalUrl(trimOrNull(body.url), 'url') : undefined,
      sortOrder: body.sortOrder,
      isPublished: body.isPublished,
    };

    const attribution = await prisma.appAttribution.update({
      where: { id: req.params.id },
      data: payload,
    });
    res.json({ attribution });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid request data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

router.delete('/app/attributions/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    await prisma.appAttribution.delete({
      where: { id: req.params.id },
    });
    res.json({ message: 'Attribution deleted' });
  } catch (error) {
    next(error);
  }
});

export { router as adminRoutes };
