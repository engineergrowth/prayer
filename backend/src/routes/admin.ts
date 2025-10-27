import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';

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
          createdAt: true,
          _count: {
            select: {
              reflections: true,
              prayerRequests: true,
              reports: true,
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
    const { status, page = '1', limit = '50' } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const prisma = getPrismaClient();

    const where = status ? { status: status as any } : {};

    const [reports, total] = await Promise.all([
      prisma.prayerReport.findMany({
        where,
        include: {
          request: {
            select: {
              id: true,
              title: true,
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
            title: true,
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
 *                         CHURCH_ADMIN:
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
 *                 churches:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                 sermons:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     upcoming:
 *                       type: integer
 *                     past:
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
      churchStats,
      sermonStats,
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
      
      // Church statistics
      prisma.church.count().then(total => ({ total })),
      
      // Sermon statistics
      Promise.all([
        prisma.sermon.count(),
        prisma.sermon.count({
          where: {
            startsAt: { gte: now },
            canceled: false,
          },
        }),
        prisma.sermon.count({
          where: {
            startsAt: { lt: now },
            canceled: false,
          },
        }),
      ]).then(([total, upcoming, past]) => ({ total, upcoming, past })),
    ]);
    
    res.json({
      users: userStats,
      reflections: reflectionStats,
      prayers: prayerStats,
      churches: churchStats,
      sermons: sermonStats,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/messages - Get all messages (admin only)
router.get('/testimonies', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const testimonies = await prisma.testimony.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            likes: true,
            comments: { where: { moderationStatus: 'APPROVED' } },
          },
        },
      },
    });

    res.json({ testimonies });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/testimonies/:id/comments - Get all comments for a testimony including flagged (admin only)
router.get('/testimonies/:id/comments', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const comments = await prisma.comment.findMany({
      where: { testimonyId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
    });

    res.json({ comments });
  } catch (error) {
    next(error);
  }
});

export { router as adminRoutes };
