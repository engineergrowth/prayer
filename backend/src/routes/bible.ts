import { Router } from 'express';
import { z } from 'zod';
import { getVerseOfDay, getBiblePassage } from '../lib/bible';
import { ValidationError } from '../middleware/errorHandler';

const router = Router();

const passageQuerySchema = z.object({
  ref: z.string().min(1, 'Reference is required'),
});

/**
 * @swagger
 * /api/bible/vod:
 *   get:
 *     summary: Get verse of the day
 *     tags: [Bible]
 *     responses:
 *       200:
 *         description: Verse of the day retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reference:
 *                   type: string
 *                 text:
 *                   type: string
 *       500:
 *         description: Server error
 */
router.get('/vod', async (req, res, next) => {
  try {
    const verse = await getVerseOfDay();
    res.json(verse);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/bible/passage:
 *   get:
 *     summary: Get Bible passage by reference
 *     tags: [Bible]
 *     parameters:
 *       - in: query
 *         name: ref
 *         required: true
 *         schema:
 *           type: string
 *         description: Bible reference (e.g., "John 3:16", "Psalm 23")
 *     responses:
 *       200:
 *         description: Bible passage retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reference:
 *                   type: string
 *                 text:
 *                   type: string
 *       400:
 *         description: Validation error
 *       500:
 *         description: Server error
 */
router.get('/passage', async (req, res, next) => {
  try {
    const { ref } = passageQuerySchema.parse(req.query);
    const passage = await getBiblePassage(ref);
    res.json(passage);
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid query parameters', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

export { router as bibleRoutes };
