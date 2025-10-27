import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken, optionalAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';

const router = Router();

// Validation schemas
const createTestimonySchema = z.object({
  title: z.string().min(1, 'Title is required'),
  youtubeUrl: z.string().url('Must be a valid URL'),
  description: z.string().min(1, 'Description is required'),
  publishedAt: z.string().datetime().optional().nullable(),
});

const updateTestimonySchema = z.object({
  title: z.string().min(1).optional(),
  youtubeUrl: z.string().url().optional(),
  description: z.string().min(1).optional(),
  publishedAt: z.string().datetime().optional().nullable(),
});

const createCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(2000, 'Comment too long'),
});

// Helper function to moderate comments using AI
async function moderateComment(
  content: string,
  existingComments: string[]
): Promise<{ status: 'APPROVED' | 'REJECTED' | 'FLAGGED'; reason: string }> {
  try {
    const prompt = `You are a content moderator for a Christian testimony video platform. Review this comment.

Context - Recent comments:
${existingComments.length > 0 ? existingComments.slice(-5).join('\n') : 'No previous comments'}

New comment to moderate:
"${content}"

Respond with ONLY a JSON object:
{
  "status": "APPROVED" | "REJECTED" | "FLAGGED",
  "reason": "brief explanation"
}

MODERATION RULES:

✅ APPROVED (default for most comments):
- Short praises: "Amen", "Hallelujah", "Praise God", "God is good", "Glory to God"
- Encouragement: "Thank you for sharing", "This blessed me", "Praying for you"
- Personal testimony responses: "I experienced this too", "God did the same for me"
- Questions about the testimony or faith
- Bible verses or scripture references
- Prayer requests
- Any respectful engagement, even if casual or conversational
- Theological discussions or respectful disagreement

⚠️ REJECTED (soft rejection - no ban, user can try again):
- Partisan political content unrelated to faith (elections, politicians, policy debates)
- Promotional content: "Check out my YouTube/product/service"
- Mildly rude or disrespectful: "This is dumb", "I don't like this" (not hateful, just impolite)

🚫 FLAGGED (instant ban + manual review):
- Anti-Christian content, mocking Jesus, blasphemy
- Trolling or intentionally provocative attacks on faith
- Profanity, cussing, explicit language
- Hate speech targeting any group
- Spam (copy-paste, repeated posting)
- Scams: "Call me on WhatsApp for money", "DM me for business opportunity"
- Soliciting money, personal information, or contact details
- Porn links, malicious URLs, inappropriate content
- Threats or harassment

IMPORTANT: Be VERY lenient with APPROVED. Most comments should be approved. Only REJECT if clearly political, promotional, or mildly rude. Only FLAG if genuinely harmful or scammy.`;

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=' + process.env.GEMINI_API_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 200,
        },
      }),
    });

    if (!response.ok) {
      console.error('Gemini API error:', await response.text());
      return { status: 'FLAGGED', reason: 'Moderation system error - requires manual review' };
    }

    const data = await response.json() as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('Failed to parse moderation response:', text);
      return { status: 'FLAGGED', reason: 'Moderation system error - requires manual review' };
    }

    const result = JSON.parse(jsonMatch[0]);
    return {
      status: result.status,
      reason: result.reason || 'No reason provided',
    };
  } catch (error) {
    console.error('Comment moderation error:', error);
    return { status: 'FLAGGED', reason: 'Moderation system error - requires manual review' };
  }
}

/**
 * @route GET /api/testimonies
 * @desc Get all published testimonies with like counts and user like status
 * @access Public (like status requires auth)
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const userId = req.user?.id;

    const testimonies = await prisma.testimony.findMany({
      where: {
        publishedAt: {
          lte: new Date(),
        },
      },
      orderBy: { publishedAt: 'desc' },
      include: {
        _count: {
          select: {
            likes: true,
            comments: { where: { moderationStatus: 'APPROVED' } },
          },
        },
        ...(userId && {
          likes: {
            where: { userId },
            select: { id: true },
          },
        }),
      },
    });

    const testimoniesWithLikes = testimonies.map((testimony) => ({
      ...testimony,
      likeCount: testimony._count.likes,
      commentCount: testimony._count.comments,
      isLikedByUser: userId ? testimony.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    }));

    res.json({
      success: true,
      testimonies: testimoniesWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/testimonies/:id
 * @desc Get single testimony with comments and like status
 * @access Public (like status requires auth)
 */
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();
    const userId = req.user?.id;

    const testimony = await prisma.testimony.findUnique({
      where: { id },
      include: {
        comments: {
          where: { moderationStatus: 'APPROVED' },
          orderBy: { createdAt: 'asc' },
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
              },
            },
          },
        },
        _count: {
          select: {
            likes: true,
            comments: { where: { moderationStatus: 'APPROVED' } },
          },
        },
        ...(userId && {
          likes: {
            where: { userId },
            select: { id: true },
          },
        }),
      },
    });

    if (!testimony) {
      res.status(404).json({
        success: false,
        error: 'Testimony not found',
      });
      return;
    }

    const testimonyWithLikes = {
      ...testimony,
      likeCount: testimony._count.likes,
      commentCount: testimony._count.comments,
      isLikedByUser: userId ? testimony.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    };

    res.json({
      success: true,
      testimony: testimonyWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/testimonies
 * @desc Create testimony
 * @access Admin only
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createTestimonySchema.parse(req.body);
    const prisma = getPrismaClient();

    const testimony = await prisma.testimony.create({
      data: {
        title: validatedData.title,
        youtubeUrl: validatedData.youtubeUrl,
        description: validatedData.description,
        publishedAt: validatedData.publishedAt ? new Date(validatedData.publishedAt) : new Date(),
      },
    });

    res.status(201).json({
      success: true,
      testimony,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid testimony data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route PUT /api/testimonies/:id
 * @desc Update testimony
 * @access Admin only
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateTestimonySchema.parse(req.body);
    const prisma = getPrismaClient();

    const existingTestimony = await prisma.testimony.findUnique({
      where: { id },
    });

    if (!existingTestimony) {
      res.status(404).json({
        success: false,
        error: 'Testimony not found',
      });
      return;
    }

    const updateData: any = {};
    if (validatedData.title !== undefined) updateData.title = validatedData.title;
    if (validatedData.youtubeUrl !== undefined) updateData.youtubeUrl = validatedData.youtubeUrl;
    if (validatedData.description !== undefined) updateData.description = validatedData.description;
    if (validatedData.publishedAt !== undefined) {
      updateData.publishedAt = validatedData.publishedAt ? new Date(validatedData.publishedAt) : null;
    }

    const testimony = await prisma.testimony.update({
      where: { id },
      data: updateData,
    });

    res.json({
      success: true,
      testimony,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid testimony data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route DELETE /api/testimonies/:id
 * @desc Delete testimony
 * @access Admin only
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const existingTestimony = await prisma.testimony.findUnique({
      where: { id },
    });

    if (!existingTestimony) {
      res.status(404).json({
        success: false,
        error: 'Testimony not found',
      });
      return;
    }

    await prisma.testimony.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Testimony deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/testimonies/:id/like
 * @desc Like a testimony
 * @access Authenticated users only
 */
router.post('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    const testimony = await prisma.testimony.findUnique({
      where: { id },
    });

    if (!testimony) {
      res.status(404).json({
        success: false,
        error: 'Testimony not found',
      });
      return;
    }

    const existingLike = await prisma.testimonyLike.findUnique({
      where: {
        userId_testimonyId: {
          userId,
          testimonyId: id,
        },
      },
    });

    if (existingLike) {
      res.status(400).json({
        success: false,
        error: 'Already liked this testimony',
      });
      return;
    }

    await prisma.testimonyLike.create({
      data: {
        userId,
        testimonyId: id,
      },
    });

    const likeCount = await prisma.testimonyLike.count({
      where: { testimonyId: id },
    });

    res.json({
      success: true,
      likeCount,
      isLikedByUser: true,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route DELETE /api/testimonies/:id/like
 * @desc Unlike a testimony
 * @access Authenticated users only
 */
router.delete('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    const testimony = await prisma.testimony.findUnique({
      where: { id },
    });

    if (!testimony) {
      res.status(404).json({
        success: false,
        error: 'Testimony not found',
      });
      return;
    }

    await prisma.testimonyLike.deleteMany({
      where: {
        userId,
        testimonyId: id,
      },
    });

    const likeCount = await prisma.testimonyLike.count({
      where: { testimonyId: id },
    });

    res.json({
      success: true,
      likeCount,
      isLikedByUser: false,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/testimonies/:id/comments
 * @desc Create comment with AI moderation
 * @access Authenticated users only
 */
router.post('/:id/comments', authenticateToken, async (req, res, next) => {
  try {
    const { id: testimonyId } = req.params;
    const userId = req.user!.id;
    const validatedData = createCommentSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Check if user is banned from commenting
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, canComment: true, commentBanReason: true },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      });
      return;
    }

    if (!user.canComment) {
      res.status(403).json({
        success: false,
        error: 'Your commenting privileges have been suspended. Contact support for more information.',
        reason: user.commentBanReason,
      });
      return;
    }

    // Fetch recent approved comments for context
    const recentComments = await prisma.comment.findMany({
      where: {
        testimonyId,
        moderationStatus: 'APPROVED',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { content: true },
    });

    const commentContext = recentComments.map((c) => c.content);

    // Moderate the comment with AI
    const moderation = await moderateComment(validatedData.content, commentContext);

    // Handle based on moderation result
    if (moderation.status === 'FLAGGED') {
      // Instant ban + save comment for review
      await prisma.user.update({
        where: { id: user.id },
        data: {
          canComment: false,
          commentBanReason: `Flagged: ${moderation.reason}`,
          commentBannedAt: new Date(),
        },
      });

      await prisma.comment.create({
        data: {
          userId: user.id,
          testimonyId,
          content: validatedData.content,
          moderationStatus: 'FLAGGED',
          moderationReason: moderation.reason,
        },
      });

      res.status(403).json({
        success: false,
        error: 'Your comment has been flagged and your commenting privileges have been temporarily suspended. Our team will review this. Contact support if you believe this was a mistake.',
      });
      return;
    }

    if (moderation.status === 'REJECTED') {
      res.status(400).json({
        success: false,
        error: "Your comment was not posted. Please keep comments respectful and avoid political debates or promotional content.",
      });
      return;
    }

    // APPROVED - create and return comment
    const comment = await prisma.comment.create({
      data: {
        userId: user.id,
        testimonyId,
        content: validatedData.content,
        moderationStatus: 'APPROVED',
        moderationReason: moderation.reason,
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      comment,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid comment data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

export { router as testimoniesRoutes };
