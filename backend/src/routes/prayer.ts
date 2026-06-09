import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { ValidationError, NotFoundError, ConflictError } from '../middleware/errorHandler';
import { checkRateLimit, incrementRateLimit, getRedisClient, RATE_LIMITS } from '../lib/redis';
import { moderatePrayerRequest, moderatePrayerMessage } from '../lib/ai';
import { sendPrayerMessageEmail } from '../lib/email';

// Map AI reasoning text to consistent reason codes for user messaging
function mapModerationReason(reasoning: string): string {
  const r = reasoning.toLowerCase();
  if (r.includes('gibberish') || r.includes('illegible') || r.includes('unreadable')) return 'GIBBERISH';
  if (r.includes('politic') || r.includes('trump') || r.includes('biden') || r.includes('president')) return 'POLITICAL_CONTENT';
  if (r.includes('money') || r.includes('cash') || r.includes('venmo') || r.includes('donation') || r.includes('solicit')) return 'FINANCIAL_SOLICITATION';
  if (r.includes('phone') || r.includes('email') || r.includes('address') || r.includes('contact') || r.includes('@')) return 'PERSONAL_INFO';
  if (r.includes('spam') || r.includes('advertis') || r.includes('link')) return 'SPAM_ADVERTISING';
  if (r.includes('hate') || r.includes('violence') || r.includes('threat')) return 'HATE_SPEECH';
  if (r.includes('explicit') || r.includes('sexual')) return 'EXPLICIT_CONTENT';
  if (r.includes('scam') || r.includes('fraud')) return 'SCAM_FRAUD';
  if (r.includes('unkind') || r.includes('mean') || r.includes('rude') || r.includes('judgmental') || r.includes('condescend')) return 'OFFENSIVE_LANGUAGE';
  if (r.includes('advice') || r.includes('medical') || r.includes('legal') || r.includes('financial advice')) return 'INAPPROPRIATE_ADVICE';
  return 'OTHER';
}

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

    // Check if user is banned
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { isBanned: true, bannedReason: true },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (user.isBanned) {
      throw new ConflictError(
        'Your account has been suspended due to a violation of our Terms of Service. If you believe this is an error, please contact support@christgrowth.com'
      );
    }

    // Clean up abandoned prayer matches (older than 30 minutes)
    // This runs outside the transaction for performance
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    const abandonedMatches = await prisma.prayerMatch.findMany({
      where: {
        status: 'PENDING',
        createdAt: {
          lt: thirtyMinutesAgo,
        },
      },
      select: {
        id: true,
        requestId: true,
      },
    });

    // Delete abandoned matches and restore requests to ACTIVE status
    if (abandonedMatches.length > 0) {
      await prisma.$transaction([
        prisma.prayerMatch.deleteMany({
          where: {
            id: {
              in: abandonedMatches.map(m => m.id),
            },
          },
        }),
        prisma.prayerRequest.updateMany({
          where: {
            id: {
              in: abandonedMatches.map(m => m.requestId),
            },
            status: 'IN_PRAYER', // Only update if still IN_PRAYER
          },
          data: {
            status: 'ACTIVE',
          },
        }),
      ]);
    }

    // Get prayer count from Redis
    const redis = getRedisClient();
    const count = await redis.get(`ratelimit:${req.user!.id}:prayers`);
    const todayPrayerCount = parseInt(count || '0');
    const remaining = RATE_LIMITS.PRAYERS - todayPrayerCount;

    if (todayPrayerCount >= RATE_LIMITS.PRAYERS) {
      return res.status(200).json({
        message: 'Daily prayer limit reached',
        limitReached: true,
        prayerLimit: {
          limit: RATE_LIMITS.PRAYERS,
          remaining: 0,
        },
      });
    }

    // Atomically find and assign a prayer request in a single transaction
    // This prevents race conditions at scale
    const match = await prisma.$transaction(async (tx) => {
      // Find an ACTIVE prayer request that the user hasn't been assigned to or skipped
      const availableRequest = await tx.prayerRequest.findFirst({
        where: {
          status: 'ACTIVE', // Only ACTIVE requests (not IN_PRAYER)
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
              profile: {
                select: {
                  firstName: true,
                  city: true,
                  state: true,
                  country: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'asc', // Oldest first
        },
        take: 1,
      });

      if (!availableRequest) {
        return null;
      }

      // Atomically update request to IN_PRAYER and create match
      // If another transaction grabbed this request, this will fail gracefully
      const updateResult = await tx.prayerRequest.updateMany({
        where: {
          id: availableRequest.id,
          status: 'ACTIVE', // Must still be ACTIVE (optimistic lock)
        },
        data: {
          status: 'IN_PRAYER',
        },
      });

      // If update failed (count = 0), another user grabbed this request
      if (updateResult.count === 0) {
        return null;
      }

      // Create the prayer match
      return await tx.prayerMatch.create({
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
                  profile: {
                    select: {
                      firstName: true,
                      city: true,
                      state: true,
                      country: true,
                    },
                  },
                },
              },
            },
          },
        },
      });
    });

    if (!match) {
      res.status(200).json({
        message: 'No prayer tasks available at this time',
        prayerLimit: {
          limit: RATE_LIMITS.PRAYERS,
          remaining,
        },
      });
      return;
    }

    res.json({
      match: {
        id: match.id,
        request: {
          id: match.request.id,
          details: match.request.details,
          status: match.request.status,
          isAnswered: match.request.isAnswered,
          createdAt: match.request.createdAt,
          user: {
            displayName: formatDisplayName(match.request.user.displayName),
            firstName: (match.request.user as any).profile?.firstName || null,
            city: (match.request.user as any).profile?.city || null,
            state: (match.request.user as any).profile?.state || null,
            country: (match.request.user as any).profile?.country || null,
          },
        },
      },
      prayerLimit: {
        limit: RATE_LIMITS.PRAYERS,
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

    // Check Redis rate limit: prayers for others per day
    const allowed = await checkRateLimit(req.user!.id, 'prayers');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can only pray for others ${RATE_LIMITS.PRAYERS} times per day`);
    }

    const prisma = getPrismaClient();

    // Find and update the match
    const match = await prisma.prayerMatch.findFirst({
      where: {
        id: matchId,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
      include: {
        request: {
          select: {
            details: true,
            user: {
              select: {
                email: true,
                displayName: true,
                profile: {
                  select: { firstName: true, lastName: true, notifyOnPrayerMessage: true, city: true, state: true, country: true },
                },
              },
            },
          },
        },
      },
    });

    if (!match) {
      throw new NotFoundError('Prayer match');
    }

    let finalMessage = message?.trim() || null;

    // AI Moderation - if user provided a message, moderate it
    if (finalMessage) {
      console.log('Moderating prayer message:', finalMessage.substring(0, 100));
      const moderation = await moderatePrayerMessage(
        match.request.details || 'Prayer request',
        finalMessage
      );
      console.log('Message moderation result:', moderation);

      // Log moderation attempt for all tiers
      await prisma.prayerModerationLog.create({
        data: {
          userId: req.user!.id,
          type: 'PRAYER_MESSAGE',
          requestText: finalMessage,
          contextText: match.request.details || null,
          moderationTier: moderation.tier,
          aiReasoning: moderation.reasoning,
        },
      });

      // TIER 3: Severe violation - ban user immediately
      if (moderation.tier === 3) {
        await prisma.user.update({
          where: { id: req.user!.id },
          data: {
            isBanned: true,
            bannedAt: new Date(),
            bannedReason: `Automatic ban (inappropriate prayer message): ${moderation.reasoning}`,
          },
        });

        const err: any = new ConflictError(
          'Your account has been suspended due to a severe violation of our Terms of Service. If you believe this is an error, please contact support@christgrowth.com',
          'MODERATION_TIER_3_BANNED'
        );
        err.reasonCode = mapModerationReason(moderation.reasoning);
        throw err;
      }

      // TIER 2: Flagged - reject message, ask user to revise
      if (moderation.tier === 2) {
        // Increment warning count
        await prisma.user.update({
          where: { id: req.user!.id },
          data: {
            moderationWarningCount: {
              increment: 1,
            },
          },
        });

        const err: any = new ValidationError(
          'Please revise your encouragement to be kind and appropriate. Avoid personal info, political content, spam, or unkind language.',
          undefined,
          'MODERATION_TIER_2_FLAGGED'
        );
        err.reasonCode = mapModerationReason(moderation.reasoning);
        throw err;
      }

      // TIER 1: Approved - continue with normal flow
      console.log('Prayer message approved by moderation');
    }

    // Atomically update match, mark request as answered, and return to ACTIVE status
    // This allows others to pray for the same request in the future
    await prisma.$transaction([
      prisma.prayerMatch.update({
        where: { id: matchId },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          message: finalMessage,
        },
      }),
      // Close request after being prayed for (1-to-1 matching)
      prisma.prayerRequest.updateMany({
        where: {
          id: match.requestId,
          status: 'IN_PRAYER', // Only update if still IN_PRAYER
        },
        data: {
          isAnswered: true,
          status: 'CLOSED', // Close after one person prays for it
        },
      }),
    ]);

    // Increment rate limit counter after successful completion
    await incrementRateLimit(req.user!.id, 'prayers');

    // Optional email alert to the request owner if they allow it and we have a message
    const owner = match.request.user;
    const ownerProfile = owner?.profile;
    const canEmail = owner?.email && ownerProfile?.notifyOnPrayerMessage !== false;
    if (finalMessage && canEmail) {
      const name = ownerProfile?.firstName || owner?.displayName || 'there';
      try {
        await sendPrayerMessageEmail(owner!.email!, name, { message: finalMessage });
      } catch (err) {
        console.warn('Failed to send prayer message email:', err);
      }
    }

    const totalPrayed = await prisma.prayerMatch.count({
      where: { intercessorUserId: req.user!.id, status: 'COMPLETED' },
    });

    const milestoneSet = new Set([1, 5, 10, 25]);
    const isMilestone = milestoneSet.has(totalPrayed) || (totalPrayed >= 50 && totalPrayed % 50 === 0);

    const countryNames: Record<string, string> = {
      US: 'USA', CA: 'Canada', GB: 'UK', UK: 'UK', AU: 'Australia',
      NZ: 'New Zealand', IN: 'India', NG: 'Nigeria', ZA: 'South Africa',
      KE: 'Kenya', GH: 'Ghana', BR: 'Brazil', MX: 'Mexico',
      PH: 'Philippines', ID: 'Indonesia', SG: 'Singapore',
      DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain',
      JP: 'Japan', KR: 'South Korea', CN: 'China', ET: 'Ethiopia',
      TZ: 'Tanzania', UG: 'Uganda', RW: 'Rwanda', ZW: 'Zimbabwe',
    };

    const requesterProfile = match.request.user.profile;
    const city: string | null = (requesterProfile as any)?.city ?? null;
    const state: string | null = (requesterProfile as any)?.state ?? null;
    const country: string | null = (requesterProfile as any)?.country ?? null;

    let prayedForLocation: string | null = null;
    if (city && (country === 'US' || country === 'us') && state) {
      prayedForLocation = `${city}, ${state}`;
    } else if (city && country) {
      prayedForLocation = `${city}, ${countryNames[country.toUpperCase()] ?? country}`;
    } else if (city) {
      prayedForLocation = city;
    } else if (country) {
      prayedForLocation = countryNames[country.toUpperCase()] ?? country;
    }

    res.json({
      message: 'Prayer completed successfully',
      unlocked: true,
      totalPrayed,
      isMilestone,
      prayedForName: isMilestone ? (requesterProfile?.firstName ?? null) : null,
      prayedForLocation: isMilestone ? prayedForLocation : null,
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
        error: `Daily skip limit exceeded. You can only skip ${RATE_LIMITS.SKIPS} prayer requests per day.`,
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

    // Atomically: create skip record, delete pending match (if exists), and restore request to ACTIVE
    await prisma.$transaction(async (tx) => {
      // Create skip record
      await tx.prayerSkip.create({
        data: {
          requestId: requestId,
          intercessorUserId: req.user!.id,
        },
      });

      // Delete any PENDING match for this user/request (deleteMany won't fail if already deleted)
      await tx.prayerMatch.deleteMany({
        where: {
          requestId: requestId,
          intercessorUserId: req.user!.id,
          status: 'PENDING',
        },
      });

      // Restore request to ACTIVE if it's currently IN_PRAYER
      await tx.prayerRequest.updateMany({
        where: {
          id: requestId,
          status: 'IN_PRAYER',
        },
        data: {
          status: 'ACTIVE',
        },
      });
    });

    // Increment rate limit counter after successful skip
    await incrementRateLimit(req.user!.id, 'skips');

    // Calculate remaining skips from Redis
    const redis = getRedisClient();
    const count = await redis.get(`ratelimit:${req.user!.id}:skips`);
    const skipsRemaining = RATE_LIMITS.SKIPS - parseInt(count || '0');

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

    // Find the match first to get the requestId
    const match = await prisma.prayerMatch.findFirst({
      where: {
        id: matchId,
        intercessorUserId: req.user!.id,
        status: 'PENDING',
      },
      select: {
        id: true,
        requestId: true,
      },
    });

    if (!match) {
      res.status(404).json({ error: 'Match not found or not pending' });
      return;
    }

    // Atomically delete the match and restore request to ACTIVE status
    // Use deleteMany to avoid errors if match was already deleted
    await prisma.$transaction(async (tx) => {
      // Delete the match (deleteMany won't fail if already deleted)
      await tx.prayerMatch.deleteMany({
        where: { id: matchId },
      });

      // Restore request to ACTIVE if it was IN_PRAYER
      await tx.prayerRequest.updateMany({
        where: {
          id: match.requestId,
          status: 'IN_PRAYER',
        },
        data: { status: 'ACTIVE' },
      });
    });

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
    const redis = getRedisClient();
    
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
    
    // Also read Redis counters to avoid mismatches around timing/state
    const [prayersUsedRedisRaw, requestsUsedRedisRaw, skipsUsedRedisRaw] = await Promise.all([
      redis.get(`ratelimit:${req.user!.id}:prayers`).catch(() => null),
      redis.get(`ratelimit:${req.user!.id}:requests`).catch(() => null),
      redis.get(`ratelimit:${req.user!.id}:skips`).catch(() => null),
    ]);
    const prayersUsedRedis = parseInt(prayersUsedRedisRaw || '0');
    const requestsUsedRedis = parseInt(requestsUsedRedisRaw || '0');
    const skipsUsedRedis = parseInt(skipsUsedRedisRaw || '0');

    // Use the stricter (max) view between DB and Redis so UI never over-promises
    const prayersUsed = Math.max(todayPrayerCount, prayersUsedRedis);
    const requestsUsed = Math.max(todayRequestCount, requestsUsedRedis);
    const skipsUsed = Math.max(todaySkipCount, skipsUsedRedis);
    
    // Compute daily report limit with cooldown support (1/day in cooldown, else 3/day)

    const todayReportCount = await prisma.prayerReport.count({
      where: {
        reporterId: req.user!.id,
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    const cooldownKey = `cooldown:reports:${req.user!.id}`;
    const inCooldown = await redis.get(cooldownKey);
    const reportsLimit = inCooldown ? 1 : 3;
    const reportsRemaining = Math.max(0, reportsLimit - todayReportCount);

    // Also return ban status so clients can hide prayer UI proactively
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { isBanned: true, bannedReason: true },
    });

    res.json({
      prayersRemaining: Math.max(0, RATE_LIMITS.PRAYERS - prayersUsed),
      prayersLimit: RATE_LIMITS.PRAYERS,
      requestsRemaining: Math.max(0, RATE_LIMITS.REQUESTS - requestsUsed),
      requestsLimit: RATE_LIMITS.REQUESTS,
      skipsRemaining: Math.max(0, RATE_LIMITS.SKIPS - skipsUsed),
      skipsLimit: RATE_LIMITS.SKIPS,
      reportsRemaining,
      reportsLimit,
      isBanned: user?.isBanned ?? false,
      bannedReason: user?.bannedReason ?? null,
    });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * Lightweight availability check for the prayer queue (does not reserve a task)
 */
router.get('/queue/available', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    // If user is banned, treat as not available
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { isBanned: true } });
    if (!user) {
      throw new NotFoundError('User not found');
    }
    if (user.isBanned) {
      return res.json({ available: false });
    }

    // Fetch up to a small limit to avoid heavy counts; derive an approximate eligible count (for this user)
    const LIMIT = 25;
    const eligible = await prisma.prayerRequest.findMany({
      where: {
        status: 'ACTIVE',
        userId: { not: req.user!.id },
        matches: {
          none: {
            intercessorUserId: req.user!.id,
          },
        },
        skips: {
          none: {
            intercessorUserId: req.user!.id,
          },
        },
      },
      select: { id: true },
      take: LIMIT,
    });

    return res.json({
      available: eligible.length > 0,
      approxCount: eligible.length,
      more: eligible.length === LIMIT,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/requests', authenticateToken, async (req, res, next) => {
  try {
    const { details } = createPrayerRequestSchema.parse(req.body);

    const prisma = getPrismaClient();

    // Check if user is banned
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { isBanned: true, bannedReason: true },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    if (user.isBanned) {
      throw new ConflictError(
        'Your account has been suspended due to a violation of our Terms of Service. If you believe this is an error, please contact support@christgrowth.com'
      );
    }

    // AI Moderation - first line of defense against inappropriate content
    console.log('Moderating prayer request:', details.substring(0, 100));
    const moderation = await moderatePrayerRequest(details);
    console.log('Moderation result:', moderation);

    // Log moderation attempt for all tiers (admin can review patterns)
    await prisma.prayerModerationLog.create({
      data: {
        userId: req.user!.id,
        requestText: details.trim(),
        moderationTier: moderation.tier,
        aiReasoning: moderation.reasoning,
      },
    });

    // TIER 3: Severe violation - disable account immediately
    if (moderation.tier === 3) {
      // Ban the user from creating prayer requests
      await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          isBanned: true,
          bannedAt: new Date(),
          bannedReason: `Automatic ban: ${moderation.reasoning}`,
        },
      });

      // Create a report for admin review (manual verification of AI decision)
      await prisma.prayerReport.create({
        data: {
          requestId: '', // No request was created, but we need a placeholder
          reporterId: req.user!.id,
          reason: 'OTHER',
          description: `AI Moderation Tier 3: ${moderation.reasoning}`,
          status: 'PENDING',
        },
      }).catch(() => {
        // If creating report fails (e.g., no requestId), just log it
        console.error('Failed to create moderation report for Tier 3 violation');
      });

      const err: any = new ConflictError(
        'Your account has been suspended due to a severe violation of our Terms of Service. If you believe this is an error, please contact support@christgrowth.com',
        'MODERATION_TIER_3_BANNED'
      );
      err.reasonCode = mapModerationReason(moderation.reasoning);
      throw err;
    }

    // TIER 2: Flagged - ask user to revise
    if (moderation.tier === 2) {
      // Increment warning count
      await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          moderationWarningCount: {
            increment: 1,
          },
        },
      });

      const err: any = new ValidationError(
        'Please revise your prayer. Avoid personal info, political names, spam, or unkind language.',
        undefined,
        'MODERATION_TIER_2_FLAGGED'
      );
      err.reasonCode = mapModerationReason(moderation.reasoning);
      throw err;
    }

    // TIER 1: Approved - continue with normal flow
    console.log('Prayer request approved by moderation');

    // Check Redis rate limit: prayer requests per day per user
    const allowed = await checkRateLimit(req.user!.id, 'requests');
    if (!allowed) {
      throw new ConflictError(`Rate limit exceeded: You can only submit ${RATE_LIMITS.REQUESTS} prayer requests per day`);
    }

    // Create the prayer request
    const request = await prisma.prayerRequest.create({
      data: {
        userId: req.user!.id,
        details: details.trim(),
      },
    });

    // Increment rate limit counter after successful creation
    await incrementRateLimit(req.user!.id, 'requests');

    res.status(201).json({
      request: {
        id: request.id,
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
          matches: mine
            ? {
                where: {
                  message: {
                    not: null,
                  },
                },
                select: {
                  id: true,
                  message: true,
                  messageSeen: true,
                  completedAt: true,
                  createdAt: true,
                  intercessor: {
                    select: {
                      displayName: true,
                    },
                  },
                },
                orderBy: {
                  completedAt: 'desc',
                },
              }
            : undefined,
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
        details: r.details,
        status: r.status,
        isAnswered: r.isAnswered,
        createdAt: r.createdAt,
        user: {
          displayName: formatDisplayName(r.user.displayName),
        },
        ...(mine
          ? {
              messages: (r.matches ?? []).map(match => ({
                id: match.id,
                requestId: r.id,
                requestTitle: r.details ?? '',
                message: match.message ?? '',
                intercessorName: formatDisplayName((match as any).intercessor?.displayName),
                createdAt: match.completedAt ?? match.createdAt,
                seen: match.messageSeen,
              })),
            }
          : {}),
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
            details: true,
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
      const request = (match as any).request as { id: string; details: string | null } | undefined;
      const intercessor = (match as any).intercessor as { displayName: string | null } | undefined;

      return {
        id: match.id,
        requestId: request?.id || '',
        requestTitle: request?.details || '',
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
    const redis = getRedisClient();
    
    // Verify the prayer request exists
    const prayerRequest = await prisma.prayerRequest.findUnique({
      where: { id: requestId },
    });

    if (!prayerRequest) {
      throw new NotFoundError('Prayer request not found');
    }

    // Check daily report limit with cooldown support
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

    // If reporter is in cooldown, limit to 1/day; otherwise 3/day
    const cooldownKey = `cooldown:reports:${req.user!.id}`;
    const inCooldown = await redis.get(cooldownKey);
    const dailyLimit = inCooldown ? 1 : 3;

    if (todayReportCount >= dailyLimit) {
      throw new ConflictError(
        `Daily report limit exceeded. You can only report ${dailyLimit} prayer request${dailyLimit === 1 ? '' : 's'} per day.`
      );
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
    
    // Atomically: cancel pending match, create report, and mark request as CLOSED
    const report = await prisma.$transaction(async (tx) => {
      // Cancel any PENDING match for this user with this request (don't count against their prayer limit)
      await tx.prayerMatch.deleteMany({
        where: {
          requestId,
          intercessorUserId: req.user!.id,
          status: 'PENDING',
        },
      });

      // Create the report
      const newReport = await tx.prayerReport.create({
        data: {
          requestId,
          reporterId: req.user!.id,
          reason,
          description,
        },
      });

      // Mark prayer request as CLOSED to remove from queue (admin can review and reactivate if needed)
      await tx.prayerRequest.update({
        where: { id: requestId },
        data: { status: 'CLOSED' },
      });

      return newReport;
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

const reportPrayerMessageSchema = z.object({
  matchId: z.string().uuid('Invalid match ID'),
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
 * /api/prayer/messages/{matchId}/report:
 *   post:
 *     summary: Report an inappropriate prayer message
 *     tags: [Prayer]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: matchId
 *         required: true
 *         schema:
 *           type: string
 *         description: Prayer match ID containing the message
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - reason
 *             properties:
 *               reason:
 *                 type: string
 *                 enum: [INAPPROPRIATE_CONTENT, SPAM_OR_ADVERTISING, OFFENSIVE_LANGUAGE, PERSONAL_ATTACKS, MEDICAL_ADVICE_REQUEST, FINANCIAL_SOLICITATION, POLITICAL_CONTENT, OTHER]
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: Message report submitted successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Prayer match or message not found
 */
router.post('/messages/:matchId/report', authenticateToken, async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { reason, description } = reportPrayerMessageSchema.parse({ matchId, ...req.body });

    const prisma = getPrismaClient();

    // Verify the prayer match exists and has a message
    const prayerMatch = await prisma.prayerMatch.findUnique({
      where: { id: matchId },
      include: {
        request: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!prayerMatch) {
      throw new NotFoundError('Prayer message not found');
    }

    if (!prayerMatch.message) {
      throw new ValidationError('This prayer match does not have a message to report');
    }

    // Only the person who received the message (the request owner) can report it
    if (prayerMatch.request.userId !== req.user!.id) {
      throw new ConflictError('You can only report messages you received');
    }

    // Check daily report limit: 3 reports per day per user (prevent abuse)
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const todayReportCount = await prisma.prayerMessageReport.count({
      where: {
        reporterId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    if (todayReportCount >= 3) {
      throw new ConflictError('Daily report limit exceeded. You can only report 3 messages per day.');
    }

    // Check if user has already reported this message
    const existingReport = await prisma.prayerMessageReport.findFirst({
      where: {
        matchId,
        reporterId: req.user!.id,
      },
    });

    if (existingReport) {
      throw new ConflictError('You have already reported this message');
    }

    // Create the report
    const report = await prisma.prayerMessageReport.create({
      data: {
        matchId,
        reporterId: req.user!.id,
        reason,
        description,
      },
    });

    res.status(201).json({
      message: 'Report submitted successfully. We will review this message.',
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
