import { Router } from 'express';
import { authenticateToken, requireAdmin } from '../middleware/auth';

const router = Router();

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

export { router as adminRoutes };
