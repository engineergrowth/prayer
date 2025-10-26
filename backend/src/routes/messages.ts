import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken, optionalAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';

const router = Router();

// Validation schemas
const createMessageSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  youtubeUrl: z.string().url('Must be a valid URL'),
  description: z.string().min(1, 'Description is required'),
  publishedAt: z.string().datetime().optional().nullable(),
});

const updateMessageSchema = z.object({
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
    const prompt = `You are a content moderator for a Christian app. Review this comment on a pastor's message video.

Context - Recent comments from this discussion:
${existingComments.length > 0 ? existingComments.slice(-5).join('\n') : 'No previous comments'}

New comment to moderate:
"${content}"

Respond with ONLY a JSON object in this exact format:
{
  "status": "APPROVED" | "REJECTED" | "FLAGGED",
  "reason": "brief explanation"
}

Guidelines:
- APPROVED: Respectful, on-topic discussion about the message, thoughtful questions, encouragement, constructive engagement
- REJECTED: Political content, off-topic rambling, incomprehensible text, promotional content (but not malicious)
- FLAGGED: Hate speech, blasphemy, harassment, spam (repeated posting), personal information sharing, solicitation for money, explicit content, threats

Be strict but fair. Most genuine faith discussions should be APPROVED.`;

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
 * @route GET /api/messages
 * @desc Get all published messages with like counts and user like status
 * @access Public (like status requires auth)
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const userId = req.user?.id;

    const messages = await prisma.message.findMany({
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

    const messagesWithLikes = messages.map((message) => ({
      ...message,
      likeCount: message._count.likes,
      commentCount: message._count.comments,
      isLikedByUser: userId ? message.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    }));

    res.json({
      success: true,
      messages: messagesWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route GET /api/messages/:id
 * @desc Get single message with comments and like status
 * @access Public (like status requires auth)
 */
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();
    const userId = req.user?.id;

    const message = await prisma.message.findUnique({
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

    if (!message) {
      res.status(404).json({
        success: false,
        error: 'Message not found',
      });
      return;
    }

    const messageWithLikes = {
      ...message,
      likeCount: message._count.likes,
      commentCount: message._count.comments,
      isLikedByUser: userId ? message.likes.length > 0 : false,
      _count: undefined,
      likes: undefined,
    };

    res.json({
      success: true,
      message: messageWithLikes,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/messages
 * @desc Create message
 * @access Admin only
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const validatedData = createMessageSchema.parse(req.body);
    const prisma = getPrismaClient();

    const message = await prisma.message.create({
      data: {
        title: validatedData.title,
        youtubeUrl: validatedData.youtubeUrl,
        description: validatedData.description,
        publishedAt: validatedData.publishedAt ? new Date(validatedData.publishedAt) : new Date(),
      },
    });

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid message data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route PUT /api/messages/:id
 * @desc Update message
 * @access Admin only
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateMessageSchema.parse(req.body);
    const prisma = getPrismaClient();

    const existingMessage = await prisma.message.findUnique({
      where: { id },
    });

    if (!existingMessage) {
      res.status(404).json({
        success: false,
        error: 'Message not found',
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

    const message = await prisma.message.update({
      where: { id },
      data: updateData,
    });

    res.json({
      success: true,
      message,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({
        success: false,
        error: 'Invalid message data',
        details: error.errors,
      });
      return;
    }
    next(error);
  }
});

/**
 * @route DELETE /api/messages/:id
 * @desc Delete message
 * @access Admin only
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const existingMessage = await prisma.message.findUnique({
      where: { id },
    });

    if (!existingMessage) {
      res.status(404).json({
        success: false,
        error: 'Message not found',
      });
      return;
    }

    await prisma.message.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route POST /api/messages/:id/like
 * @desc Like a message
 * @access Authenticated users only
 */
router.post('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    const message = await prisma.message.findUnique({
      where: { id },
    });

    if (!message) {
      res.status(404).json({
        success: false,
        error: 'Message not found',
      });
      return;
    }

    const existingLike = await prisma.messageLike.findUnique({
      where: {
        userId_messageId: {
          userId,
          messageId: id,
        },
      },
    });

    if (existingLike) {
      res.status(400).json({
        success: false,
        error: 'Already liked this message',
      });
      return;
    }

    await prisma.messageLike.create({
      data: {
        userId,
        messageId: id,
      },
    });

    const likeCount = await prisma.messageLike.count({
      where: { messageId: id },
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
 * @route DELETE /api/messages/:id/like
 * @desc Unlike a message
 * @access Authenticated users only
 */
router.delete('/:id/like', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    const prisma = getPrismaClient();

    const message = await prisma.message.findUnique({
      where: { id },
    });

    if (!message) {
      res.status(404).json({
        success: false,
        error: 'Message not found',
      });
      return;
    }

    await prisma.messageLike.deleteMany({
      where: {
        userId,
        messageId: id,
      },
    });

    const likeCount = await prisma.messageLike.count({
      where: { messageId: id },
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
 * @route POST /api/messages/:id/comments
 * @desc Create comment with AI moderation
 * @access Authenticated users only
 */
router.post('/:id/comments', authenticateToken, async (req, res, next) => {
  try {
    const { id: messageId } = req.params;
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
        messageId,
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
          commentBanReason: `Automated moderation flagged for: ${moderation.reason}`,
          commentBannedAt: new Date(),
        },
      });

      await prisma.comment.create({
        data: {
          userId: user.id,
          messageId,
          content: validatedData.content,
          moderationStatus: 'FLAGGED',
          moderationReason: moderation.reason,
        },
      });

      res.status(403).json({
        success: false,
        error: 'Your comment violated our Terms of Service and requires manual review. Your commenting privileges have been suspended.',
      });
      return;
    }

    if (moderation.status === 'REJECTED') {
      res.status(400).json({
        success: false,
        error: "Your comment doesn't meet our community guidelines (political content, off-topic, or unclear)",
      });
      return;
    }

    // APPROVED - create and return comment
    const comment = await prisma.comment.create({
      data: {
        userId: user.id,
        messageId,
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

export { router as messagesRoutes };
