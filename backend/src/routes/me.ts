import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { getFirebaseAuth } from '../lib/firebase';
import { authenticateToken } from '../middleware/auth';
import { NotFoundError, ValidationError } from '../middleware/errorHandler';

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

const updateProfileSchema = z.object({
  denominations: z.array(z.string()).optional(),
  bibleTranslation: z.string().optional(),
  bibleFontSize: z.number().min(14).max(28).optional(),
  includeApocrypha: z.boolean().optional(),
  encouragementAiEnabled: z.boolean().optional(),
  encouragementAiNoted: z.boolean().optional(),
  notifyOnPrayerMessage: z.boolean().optional(),
});

const updatePersonalInfoSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  city: z.string().min(1).max(100).optional(),
  state: z.string().min(1).max(50).optional(),
  country: z.string().min(1).max(100).optional(),
  referredByInfluencerId: z.string().uuid().optional().nullable(),
});

/**
 * @swagger
 * /api/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     email:
 *                       type: string
 *                     displayName:
 *                       type: string
 *                     role:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 profile:
 *                   type: object
 *                   properties:
 *                     denominations:
 *                       type: array
 *                       items:
 *                         type: string
 *                     bibleTranslation:
 *                       type: string
 *                     includeApocrypha:
 *                       type: boolean
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        profile: true,
      },
    });
    
    if (!user) {
      throw new NotFoundError('User');
    }
    
    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName, // Return raw displayName so it can be parsed
        role: user.role,
        createdAt: user.createdAt,
      },
      profile: user.profile,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/me/preferences:
 *   patch:
 *     summary: Update user preferences
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               denominations:
 *                 type: array
 *                 items:
 *                   type: string
 *               bibleTranslation:
 *                 type: string
 *               includeApocrypha:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Preferences updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 profile:
 *                   type: object
 *                   properties:
 *                     denominations:
 *                       type: array
 *                       items:
 *                         type: string
 *                     bibleTranslation:
 *                       type: string
 *                     includeApocrypha:
 *                       type: boolean
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.patch('/preferences', authenticateToken, async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    
    const prisma = getPrismaClient();
    
    const profile = await prisma.userProfile.upsert({
      where: { userId: req.user!.id },
      update: data,
      create: {
        userId: req.user!.id,
        ...data,
      },
    });
    
    res.json({ profile });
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
 * /api/me/profile:
 *   patch:
 *     summary: Update user personal information
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               city:
 *                 type: string
 *               state:
 *                 type: string
 *               country:
 *                 type: string
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.patch('/profile', authenticateToken, async (req, res, next) => {
  try {
    const data = updatePersonalInfoSchema.parse(req.body);

    const prisma = getPrismaClient();

    const profile = await prisma.userProfile.upsert({
      where: { userId: req.user!.id },
      update: data,
      create: {
        userId: req.user!.id,
        ...data,
      },
    });

    res.json({
      success: true,
      profile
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
 * /api/me:
 *   delete:
 *     summary: Permanently delete the current user's account and all data
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account deleted
 */
router.delete('/', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const userId = req.user!.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { firebaseUid: true },
    });
    if (!user) {
      throw new NotFoundError('User not found');
    }
    const firebaseUid = user.firebaseUid;

    // Delete dependent rows explicitly rather than relying on DB-level
    // cascades, since the production schema was applied by hand and its FK
    // actions aren't guaranteed to match schema.prisma.
    await prisma.$transaction([
      prisma.prayerMessageReport.deleteMany({
        where: {
          OR: [
            { reporterId: userId },
            { match: { OR: [{ intercessorUserId: userId }, { request: { userId } }] } },
          ],
        },
      }),
      prisma.prayerReport.deleteMany({
        where: { OR: [{ reporterId: userId }, { request: { userId } }] },
      }),
      prisma.prayerSkip.deleteMany({
        where: { OR: [{ intercessorUserId: userId }, { request: { userId } }] },
      }),
      prisma.prayerMatch.deleteMany({
        where: { OR: [{ intercessorUserId: userId }, { request: { userId } }] },
      }),
      prisma.prayerRequest.deleteMany({ where: { userId } }),
      prisma.reflectionResponse.deleteMany({ where: { reflection: { userId } } }),
      prisma.reflection.deleteMany({ where: { userId } }),
      prisma.verseNote.deleteMany({ where: { userId } }),
      prisma.verseGuideHistory.deleteMany({ where: { userId } }),
      prisma.chapterGuideHistory.deleteMany({ where: { userId } }),
      prisma.prayerModerationLog.deleteMany({ where: { userId } }),
      prisma.deviceToken.deleteMany({ where: { userId } }),
      prisma.subscriptionConversion.deleteMany({ where: { userId } }),
      prisma.userProfile.deleteMany({ where: { userId } }),
      prisma.user.delete({ where: { id: userId } }),
    ]);

    // Remove the Firebase account so the login itself no longer exists. If
    // this fails the data is already gone; signing in again would simply
    // create a fresh empty account, so log and still report success.
    try {
      await getFirebaseAuth().deleteUser(firebaseUid);
    } catch (error) {
      console.error(`Failed to delete Firebase user ${firebaseUid}:`, error);
    }

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export { router as meRoutes };
