import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { generateReflectionResponse, generateDeepDive } from '../lib/ai';
import { authenticateToken } from '../middleware/auth';
import { ValidationError, NotFoundError, ConflictError } from '../middleware/errorHandler';
import { checkRateLimit, incrementRateLimit, getRedisClient } from '../lib/redis';

const router = Router();

const createReflectionSchema = z.object({
  text: z.string().min(1, 'Reflection text is required').max(2000, 'Reflection text too long'),
});

const paginationSchema = z.object({
  page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
  limit: z.string().optional().transform(val => val ? parseInt(val, 10) : 20),
});

/**
 * @swagger
 * /api/reflect/entries:
 *   post:
 *     summary: Create a new reflection entry
 *     tags: [Reflect]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *             properties:
 *               mood:
 *                 type: string
 *                 description: Optional mood indicator
 *               text:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 2000
 *                 description: Reflection content
 *     responses:
 *       201:
 *         description: Reflection created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reflection:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     mood:
 *                       type: string
 *                     text:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                 response:
 *                   type: object
 *                   properties:
 *                     scriptureRef:
 *                       type: string
 *                     scriptureText:
 *                       type: string
 *                     responseText:
 *                       type: string
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/entries', authenticateToken, async (req, res, next) => {
  try {
    const { text } = createReflectionSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Check Redis rate limit: 20 reflections per day per user
    const allowed = await checkRateLimit(req.user!.id, 'reflections');
    if (!allowed) {
      throw new ConflictError('Rate limit exceeded: You can only create 20 reflections per day');
    }

    // Create reflection
    const reflection = await prisma.reflection.create({
      data: {
        userId: req.user!.id,
        mood: null,
        text,
      },
    });

    // Generate AI response
    const aiResponse = await generateReflectionResponse(text, null, req.user!.id);

    // Create response record
    const response = await prisma.reflectionResponse.create({
      data: {
        reflectionId: reflection.id,
        scriptureRef: aiResponse.scriptureRef,
        scriptureText: aiResponse.scriptureText,
        responseText: aiResponse.responseText,
      },
    });

    // Increment rate limit counter after successful creation
    await incrementRateLimit(req.user!.id, 'reflections');

    // Calculate remaining reflections from Redis
    const redis = getRedisClient();
    const count = await redis.get(`ratelimit:${req.user!.id}:reflections`);
    const remainingReflections = 20 - parseInt(count || '0');

    res.status(201).json({
      reflection: {
        id: reflection.id,
        mood: reflection.mood,
        text: reflection.text,
        createdAt: reflection.createdAt,
      },
      response: {
        scriptureRef: response.scriptureRef,
        scriptureText: response.scriptureText,
        responseText: response.responseText,
      },
      remainingReflections,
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
 * /api/reflect/entries:
 *   get:
 *     summary: Get user's reflection entries
 *     tags: [Reflect]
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
 *         description: Reflections retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reflections:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       mood:
 *                         type: string
 *                       text:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       response:
 *                         type: object
 *                         properties:
 *                           scriptureRef:
 *                             type: string
 *                           scriptureText:
 *                             type: string
 *                           responseText:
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
/**
 * @swagger
 * /api/reflect/stats:
 *   get:
 *     summary: Get user's reflection stats (remaining reflections today)
 *     tags: [Reflect]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Stats retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 remainingReflections:
 *                   type: integer
 *                   description: Number of reflections remaining today
 *                 totalToday:
 *                   type: integer
 *                   description: Total reflections created today
 *       401:
 *         description: Unauthorized
 */
router.get('/stats', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    // Calculate today's reflection count
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    const todayReflectionCount = await prisma.reflection.count({
      where: {
        userId: req.user!.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    const remainingReflections = Math.max(0, 20 - todayReflectionCount);

    res.json({
      remainingReflections,
      totalToday: todayReflectionCount,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/entries', authenticateToken, async (req, res, next) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    
    const prisma = getPrismaClient();
    
    const skip = (page - 1) * limit;
    
    // Get reflections with responses
    const [reflections, total] = await Promise.all([
      prisma.reflection.findMany({
        where: { userId: req.user!.id },
        include: {
          response: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.reflection.count({
        where: { userId: req.user!.id },
      }),
    ]);
    
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      reflections: reflections.map(r => ({
        id: r.id,
        mood: r.mood,
        text: r.text,
        createdAt: r.createdAt,
        response: r.response ? {
          scriptureRef: r.response.scriptureRef,
          scriptureText: r.response.scriptureText,
          responseText: r.response.responseText,
          deepDiveText: r.response.deepDiveText,
        } : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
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
 * /api/reflect/entries/{id}/deep-dive:
 *   post:
 *     summary: Generate a deep dive Bible study for a reflection verse
 *     tags: [Reflect]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Reflection ID
 *     responses:
 *       200:
 *         description: Deep dive generated successfully
 *       404:
 *         description: Reflection not found
 *       401:
 *         description: Unauthorized
 */
router.post('/entries/:id/deep-dive', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    // Get reflection with response
    const reflection = await prisma.reflection.findFirst({
      where: {
        id,
        userId: req.user!.id,
      },
      include: {
        response: true,
      },
    });

    if (!reflection || !reflection.response) {
      throw new NotFoundError('Reflection or response');
    }

    // Check if deep dive already exists
    if (reflection.response.deepDiveText) {
      res.json({
        deepDiveText: reflection.response.deepDiveText,
      });
      return;
    }

    // Generate deep dive using AI
    const deepDive = await generateDeepDive(
      reflection.text,
      reflection.response.scriptureRef,
      reflection.response.scriptureText
    );

    // Save to database
    await prisma.reflectionResponse.update({
      where: { id: reflection.response.id },
      data: {
        deepDiveText: deepDive.deepDiveText,
      },
    });

    res.json({
      deepDiveText: deepDive.deepDiveText,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/reflect/entries/{id}:
 *   delete:
 *     summary: Delete a reflection entry
 *     tags: [Reflect]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Reflection ID
 *     responses:
 *       200:
 *         description: Reflection deleted successfully
 *       404:
 *         description: Reflection not found
 *       401:
 *         description: Unauthorized
 */
router.delete('/entries/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const prisma = getPrismaClient();
    
    // Check if reflection exists and belongs to user
    const reflection = await prisma.reflection.findFirst({
      where: {
        id,
        userId: req.user!.id,
      },
    });
    
    if (!reflection) {
      throw new NotFoundError('Reflection');
    }
    
    // Delete reflection (cascade will delete response)
    await prisma.reflection.delete({
      where: { id },
    });
    
    res.json({ message: 'Reflection deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as reflectRoutes };
