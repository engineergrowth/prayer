import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { authenticateToken } from '../middleware/auth';
import { ValidationError } from '../middleware/errorHandler';

const router = Router();

const createVerseNoteSchema = z.object({
  verseRef: z.string().min(1), // e.g., "Genesis 1:1"
  verseText: z.string().min(1),
  note: z.string().min(1),
});

const updateVerseNoteSchema = z.object({
  note: z.string().min(1),
});

/**
 * @swagger
 * /api/verse-notes:
 *   get:
 *     summary: Get all verse notes for current user
 *     tags: [VerseNotes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: chapterId
 *         schema:
 *           type: string
 *         description: Filter notes by chapter (e.g., "Gen.1")
 *     responses:
 *       200:
 *         description: Verse notes retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const { chapterId } = req.query;

    const where: any = {
      userId: req.user!.id,
    };

    // If chapterId is provided, filter by chapter (e.g., "GEN.3")
    if (chapterId && typeof chapterId === 'string') {
      // Extract book and chapter from chapterId like "GEN.3"
      const [book, chapter] = chapterId.split('.');
      // Match verses that contain the chapter reference
      // We use 'contains' because verseRef could be "Genesis 3:1" or similar
      where.verseRef = {
        contains: ` ${chapter}:`,
      };
    }

    const notes = await prisma.verseNote.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ notes });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/verse-notes:
 *   post:
 *     summary: Create or update a verse note
 *     tags: [VerseNotes]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - verseRef
 *               - verseText
 *               - note
 *             properties:
 *               verseRef:
 *                 type: string
 *                 example: "Genesis 1:1"
 *               verseText:
 *                 type: string
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Verse note created/updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.post('/', authenticateToken, async (req, res, next) => {
  try {
    const data = createVerseNoteSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Check if note already exists for this verse
    const existingNote = await prisma.verseNote.findFirst({
      where: {
        userId: req.user!.id,
        verseRef: data.verseRef,
      },
    });

    let note;
    if (existingNote) {
      // Update existing note
      note = await prisma.verseNote.update({
        where: { id: existingNote.id },
        data: {
          note: data.note,
          verseText: data.verseText, // Update verse text in case translation changed
        },
      });
    } else {
      // Create new note
      note = await prisma.verseNote.create({
        data: {
          userId: req.user!.id,
          verseRef: data.verseRef,
          verseText: data.verseText,
          note: data.note,
        },
      });
    }

    res.json({ note });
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
 * /api/verse-notes/{id}:
 *   patch:
 *     summary: Update a verse note
 *     tags: [VerseNotes]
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
 *             required:
 *               - note
 *             properties:
 *               note:
 *                 type: string
 *     responses:
 *       200:
 *         description: Verse note updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Note not found
 */
router.patch('/:id', authenticateToken, async (req, res, next) => {
  try {
    const data = updateVerseNoteSchema.parse(req.body);
    const prisma = getPrismaClient();

    // Verify note belongs to user
    const note = await prisma.verseNote.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    const updatedNote = await prisma.verseNote.update({
      where: { id: req.params.id },
      data: { note: data.note },
    });

    res.json({ note: updatedNote });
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
 * /api/verse-notes/{id}:
 *   delete:
 *     summary: Delete a verse note
 *     tags: [VerseNotes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Verse note deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Note not found
 */
router.delete('/:id', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    // Verify note belongs to user
    const note = await prisma.verseNote.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    await prisma.verseNote.delete({
      where: { id: req.params.id },
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { router as verseNotesRoutes };
