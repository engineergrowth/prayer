import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { requireAdmin } from '../middleware/admin';
import { ValidationError, NotFoundError } from '../middleware/errorHandler';
import { getPrismaClient } from '../lib/database';
import { uploadBookImage, deleteBookImage, listBookImages, getPresignedUploadUrl, getPresignedDownloadUrl } from '../lib/r2';

const router = Router();

// Validation schemas
const createBookSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  author: z.string().min(1, 'Author is required'),
  description: z.string().min(1, 'Description is required'),
  imageUrl: z.string().url(),
  amazonLink: z.string().url(),
  category: z.enum(['Foundations', 'Inner Life', 'Faith in Action', 'Deep Dive', 'Timeless Classics'], {
    errorMap: () => ({ message: 'Category must be one of: Foundations, Inner Life, Faith in Action, Deep Dive, Timeless Classics' })
  }).optional().nullable(),
  isFeatured: z.boolean().optional().default(false),
  featuredOrder: z.number().int().positive().nullable().optional(),
});

const updateBookSchema = createBookSchema.partial();

/**
 * @swagger
 * /api/books:
 *   get:
 *     summary: Get all books
 *     tags: [Books]
 *     parameters:
 *       - in: query
 *         name: featured
 *         schema:
 *           type: boolean
 *         description: Filter by featured books
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number (default 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Items per page (default 20)
 *     responses:
 *       200:
 *         description: Books retrieved successfully
 */
router.get('/', async (req, res, next) => {
  try {
    const { featured, page = '1', limit = '20' } = req.query;
    const prisma = getPrismaClient();

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const where = featured === 'true' ? { isFeatured: true } : {};

    const [books, totalCount] = await Promise.all([
      prisma.book.findMany({
        where,
        orderBy: [
          { isFeatured: 'desc' },
          { createdAt: 'desc' }
        ],
        skip,
        take: limitNum,
      }),
      prisma.book.count({ where }),
    ]);

    res.json({
      books,
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalCount,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books/upload:
 *   post:
 *     summary: Upload book image (admin only)
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/octet-stream:
 *           schema:
 *             type: string
 *             format: binary
 *     responses:
 *       200:
 *         description: Image uploaded successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.post('/upload', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const contentType = req.headers['content-type'] || 'image/jpeg';
    const fileName = (req.headers['x-file-name'] as string) || `image-${Date.now()}.jpg`;

    // req.body should be a Buffer thanks to express.json() and express.raw()
    // But we need to handle it as raw data
    const buffer = req.body as Buffer;

    if (!buffer || buffer.length === 0) {
      res.status(400).json({ error: 'No file data received' });
      return;
    }

    // Upload directly to R2 from backend (this generates the key internally)
    const result = await uploadBookImage(buffer, fileName, contentType);

    res.json({
      success: true,
      key: result.key,
      publicUrl: result.url
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books/download-url:
 *   get:
 *     summary: Get presigned URL for image download
 *     tags: [Books]
 *     parameters:
 *       - in: query
 *         name: key
 *         schema:
 *           type: string
 *         required: true
 *         description: Image key/path
 *     responses:
 *       200:
 *         description: Presigned URL generated successfully
 *       400:
 *         description: Key is required
 */
router.get('/download-url', async (req, res, next) => {
  try {
    const { key } = req.query;

    if (!key) {
      res.status(400).json({ error: 'key is required' });
      return;
    }

    const downloadUrl = await getPresignedDownloadUrl(key as string);

    res.json({ downloadUrl });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books/images:
 *   get:
 *     summary: List all book images (admin only)
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Images retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.get('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const images = await listBookImages();
    res.json({ images });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books/images:
 *   delete:
 *     summary: Delete a book image (admin only)
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               key:
 *                 type: string
 *     responses:
 *       200:
 *         description: Image deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.delete('/images', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { key } = req.body;

    if (!key) {
      res.status(400).json({ error: 'Image key is required' });
      return;
    }

    await deleteBookImage(key);
    res.json({ message: 'Image deleted successfully' });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books:
 *   post:
 *     summary: Create a new book (admin only)
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               author:
 *                 type: string
 *               description:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *               amazonLink:
 *                 type: string
 *               isFeatured:
 *                 type: boolean
 *               featuredOrder:
 *                 type: number
 *     responses:
 *       201:
 *         description: Book created successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 */
router.post('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    console.log('Received book data:', req.body);
    const validatedData = createBookSchema.parse(req.body);
    console.log('Validated book data:', validatedData);

    const prisma = getPrismaClient();

    const book = await prisma.book.create({
      data: validatedData,
    });

    res.status(201).json({ book });
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.log('Validation errors:', error.errors);
      next(new ValidationError('Invalid book data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/books/{id}:
 *   get:
 *     summary: Get a book by ID
 *     tags: [Books]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Book retrieved successfully
 *       404:
 *         description: Book not found
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    const book = await prisma.book.findUnique({
      where: { id },
    });

    if (!book) {
      throw new NotFoundError('Book not found');
    }

    res.json({ book });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/books/{id}:
 *   put:
 *     summary: Update a book (admin only)
 *     tags: [Books]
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
 *               title:
 *                 type: string
 *               author:
 *                 type: string
 *               description:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *               amazonLink:
 *                 type: string
 *               isFeatured:
 *                 type: boolean
 *               featuredOrder:
 *                 type: number
 *     responses:
 *       200:
 *         description: Book updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Book not found
 */
router.put('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateBookSchema.parse(req.body);
    const prisma = getPrismaClient();

    const book = await prisma.book.update({
      where: { id },
      data: validatedData,
    });

    res.json({ book });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid book data'));
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/books/{id}:
 *   delete:
 *     summary: Delete a book (admin only)
 *     tags: [Books]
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
 *         description: Book deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Book not found
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const prisma = getPrismaClient();

    await prisma.book.delete({
      where: { id },
    });

    res.json({ message: 'Book deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export { router as booksRoutes };
