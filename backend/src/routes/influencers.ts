import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';

const router = Router();

// Validation schemas
const createInfluencerSchema = z.object({
  name: z.string().min(1).max(100),
});

const updateInfluencerSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

/**
 * @swagger
 * /api/influencers:
 *   get:
 *     summary: Get all active influencers (for dropdown in app)
 *     tags: [Influencers]
 *     responses:
 *       200:
 *         description: List of active influencers
 */
router.get('/', async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const influencers = await prisma.influencer.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
      },
      orderBy: { name: 'asc' },
    });

    res.json({ influencers });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/influencers/admin:
 *   get:
 *     summary: Get all influencers with stats (admin only)
 *     tags: [Influencers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of influencers with referral/conversion stats
 */
router.get('/admin', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const influencers = await prisma.influencer.findMany({
      select: {
        id: true,
        name: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            referrals: true, // Total users who selected this influencer
            conversions: true, // Total conversion records
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get conversion stats for each influencer
    const influencersWithStats = await Promise.all(
      influencers.map(async (influencer) => {
        const conversions = await prisma.subscriptionConversion.findMany({
          where: { influencerId: influencer.id },
          select: {
            subscriptionStatus: true,
            conversionDate: true,
          },
        });

        const activeConversions = conversions.filter(
          (c) => c.conversionDate !== null && c.subscriptionStatus === 'active'
        ).length;

        const trialUsers = conversions.filter((c) => c.subscriptionStatus === 'trial').length;

        return {
          ...influencer,
          stats: {
            totalReferrals: influencer._count.referrals,
            totalConversions: activeConversions,
            activeTrials: trialUsers,
          },
        };
      })
    );

    res.json({ influencers: influencersWithStats });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/influencers/admin/conversions/{influencerId}:
 *   get:
 *     summary: Get detailed conversion data for an influencer (admin only)
 *     tags: [Influencers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: influencerId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Conversion details for influencer
 */
router.get('/admin/conversions/:influencerId', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { influencerId } = req.params;
    const prisma = getPrismaClient();

    const influencer = await prisma.influencer.findUnique({
      where: { id: influencerId },
    });

    if (!influencer) {
      throw new NotFoundError('Influencer not found');
    }

    const conversions = await prisma.subscriptionConversion.findMany({
      where: { influencerId },
      include: {
        influencer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get user details for each conversion
    const conversionsWithUsers = await Promise.all(
      conversions.map(async (conversion) => {
        const user = await prisma.user.findUnique({
          where: { id: conversion.userId },
          select: {
            email: true,
            displayName: true,
            createdAt: true,
          },
        });

        return {
          ...conversion,
          user,
        };
      })
    );

    res.json({
      influencer,
      conversions: conversionsWithUsers,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/influencers/admin:
 *   post:
 *     summary: Create a new influencer (admin only)
 *     tags: [Influencers]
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
 *     responses:
 *       201:
 *         description: Influencer created successfully
 */
router.post('/admin', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const data = createInfluencerSchema.parse(req.body);
    const prisma = getPrismaClient();

    const influencer = await prisma.influencer.create({
      data: {
        name: data.name,
      },
    });

    res.status(201).json({ influencer });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid influencer data', error.errors[0]?.path.join('.')));
    } else {
      next(error);
    }
  }
});

/**
 * @swagger
 * /api/influencers/admin/{id}:
 *   patch:
 *     summary: Update an influencer (admin only)
 *     tags: [Influencers]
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
 *               name:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Influencer updated successfully
 */
router.patch('/admin/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updateInfluencerSchema.parse(req.body);
    const prisma = getPrismaClient();

    const influencer = await prisma.influencer.update({
      where: { id },
      data,
    });

    res.json({ influencer });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid influencer data', error.errors[0]?.path.join('.')));
    } else {
      next(error);
    }
  }
});

/**
 * @swagger
 * /api/influencers/admin/{id}:
 *   delete:
 *     summary: Delete an influencer (admin only)
 *     tags: [Influencers]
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
 *         description: Influencer deleted successfully
 */
router.delete('/admin/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.influencer.delete({
      where: { id },
    });

    res.json({ message: 'Influencer deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
