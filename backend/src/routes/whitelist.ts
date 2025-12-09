import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';

const router = Router();

// Validation schemas
const addToWhitelistSchema = z.object({
  email: z.string().email('Valid email is required'),
  reason: z.string().min(1).max(200).optional(),
});

const updateWhitelistSchema = z.object({
  reason: z.string().min(1).max(200).optional(),
});

/**
 * Check if a user is whitelisted (public endpoint for app)
 * @route GET /api/whitelist/check
 */
router.get('/check', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const userEmail = (req as any).user.email;

    const whitelisted = await prisma.subscriptionWhitelist.findUnique({
      where: { email: userEmail },
    });

    res.json({ isWhitelisted: !!whitelisted });
  } catch (error) {
    next(error);
  }
});

/**
 * Get all whitelisted users (admin only)
 * @route GET /api/whitelist/admin
 */
router.get('/admin', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const whitelisted = await prisma.subscriptionWhitelist.findMany({
      orderBy: { createdAt: 'desc' },
    });

    res.json({ whitelisted });
  } catch (error) {
    next(error);
  }
});

/**
 * Add user to whitelist (admin only)
 * @route POST /api/whitelist/admin
 */
router.post('/admin', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const data = addToWhitelistSchema.parse(req.body);
    const prisma = getPrismaClient();
    const adminEmail = (req as any).user.email;

    const whitelisted = await prisma.subscriptionWhitelist.create({
      data: {
        email: data.email.toLowerCase().trim(),
        reason: data.reason,
        createdBy: adminEmail,
      },
    });

    res.status(201).json({ whitelisted });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid data', error.errors[0]?.path.join('.')));
    } else {
      next(error);
    }
  }
});

/**
 * Update whitelist entry (admin only)
 * @route PATCH /api/whitelist/admin/:id
 */
router.patch('/admin/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updateWhitelistSchema.parse(req.body);
    const prisma = getPrismaClient();

    const whitelisted = await prisma.subscriptionWhitelist.update({
      where: { id },
      data,
    });

    res.json({ whitelisted });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid data', error.errors[0]?.path.join('.')));
    } else {
      next(error);
    }
  }
});

/**
 * Remove user from whitelist (admin only)
 * @route DELETE /api/whitelist/admin/:id
 */
router.delete('/admin/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.subscriptionWhitelist.delete({
      where: { id },
    });

    res.json({ message: 'User removed from whitelist' });
  } catch (error) {
    next(error);
  }
});

export default router;
