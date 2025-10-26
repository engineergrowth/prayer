import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireAdmin } from '../middleware/auth';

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
      // Default to requiring manual review if AI fails
      return { status: 'FLAGGED', reason: 'Moderation system error - requires manual review' };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // Extract JSON from response (handle markdown code blocks)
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
    // Fail safe - require manual review if anything goes wrong
    return { status: 'FLAGGED', reason: 'Moderation system error - requires manual review' };
  }
}

// GET /api/messages - List all published messages (public)
router.get('/', async (req: Request, res: Response) => {
  try {
    const messages = await prisma.message.findMany({
      where: {
        publishedAt: {
          lte: new Date(), // Only show published messages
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
      },
    });

    res.json({ messages });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

// GET /api/messages/:id - Get single message with comments (public)
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const message = await prisma.message.findUnique({
      where: { id },
      include: {
        likes: true,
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
      },
    });

    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }

    res.json({ message });
  } catch (error) {
    console.error('Error fetching message:', error);
    res.status(500).json({ error: 'Failed to fetch message' });
  }
});

// POST /api/messages - Create message (admin only)
router.post('/', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const data = createMessageSchema.parse(req.body);

    const message = await prisma.message.create({
      data: {
        title: data.title,
        youtubeUrl: data.youtubeUrl,
        description: data.description,
        publishedAt: data.publishedAt ? new Date(data.publishedAt) : new Date(),
      },
    });

    res.status(201).json({ message });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid message data', details: error.errors });
    }
    console.error('Error creating message:', error);
    res.status(500).json({ error: 'Failed to create message' });
  }
});

// PUT /api/messages/:id - Update message (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = updateMessageSchema.parse(req.body);

    const updateData: any = {};
    if (data.title !== undefined) updateData.title = data.title;
    if (data.youtubeUrl !== undefined) updateData.youtubeUrl = data.youtubeUrl;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.publishedAt !== undefined) {
      updateData.publishedAt = data.publishedAt ? new Date(data.publishedAt) : null;
    }

    const message = await prisma.message.update({
      where: { id },
      data: updateData,
    });

    res.json({ message });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid message data', details: error.errors });
    }
    console.error('Error updating message:', error);
    res.status(500).json({ error: 'Failed to update message' });
  }
});

// DELETE /api/messages/:id - Delete message (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.message.delete({
      where: { id },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({ error: 'Failed to delete message' });
  }
});

// POST /api/messages/:id/like - Toggle like on message (authenticated)
router.post('/:id/like', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user!.uid;

    // Check if user already liked this message
    const existingLike = await prisma.messageLike.findUnique({
      where: {
        userId_messageId: {
          userId,
          messageId,
        },
      },
    });

    if (existingLike) {
      // Unlike
      await prisma.messageLike.delete({
        where: { id: existingLike.id },
      });
      res.json({ liked: false });
    } else {
      // Like
      await prisma.messageLike.create({
        data: {
          userId,
          messageId,
        },
      });
      res.json({ liked: true });
    }
  } catch (error) {
    console.error('Error toggling message like:', error);
    res.status(500).json({ error: 'Failed to toggle like' });
  }
});

// POST /api/messages/:id/comments - Create comment with AI moderation (authenticated)
router.post('/:id/comments', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user!.uid;
    const data = createCommentSchema.parse(req.body);

    // Check if user is banned from commenting
    const user = await prisma.user.findUnique({
      where: { firebaseUid: userId },
      select: { id: true, canComment: true, commentBanReason: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.canComment) {
      return res.status(403).json({
        error: 'Your commenting privileges have been suspended. Contact support for more information.',
        reason: user.commentBanReason,
      });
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
    const moderation = await moderateComment(data.content, commentContext);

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
          content: data.content,
          moderationStatus: 'FLAGGED',
          moderationReason: moderation.reason,
        },
      });

      return res.status(403).json({
        error: 'Your comment violated our Terms of Service and requires manual review. Your commenting privileges have been suspended.',
      });
    }

    if (moderation.status === 'REJECTED') {
      // Just reject, no ban
      return res.status(400).json({
        error: "Your comment doesn't meet our community guidelines (political content, off-topic, or unclear)",
      });
    }

    // APPROVED - create and return comment
    const comment = await prisma.comment.create({
      data: {
        userId: user.id,
        messageId,
        content: data.content,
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

    res.status(201).json({ comment });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid comment data', details: error.errors });
    }
    console.error('Error creating comment:', error);
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// GET /api/messages/:id/user-like - Check if current user liked message (authenticated)
router.get('/:id/user-like', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id: messageId } = req.params;
    const userId = req.user!.uid;

    const like = await prisma.messageLike.findUnique({
      where: {
        userId_messageId: {
          userId,
          messageId,
        },
      },
    });

    res.json({ liked: !!like });
  } catch (error) {
    console.error('Error checking user like:', error);
    res.status(500).json({ error: 'Failed to check like status' });
  }
});

export { router as messagesRoutes };
