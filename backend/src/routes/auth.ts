import { Router } from 'express';
import { z } from 'zod';
import { getPrismaClient } from '../lib/database';
import { getFirebaseAuth } from '../lib/firebase';
import { ConflictError, ValidationError } from '../middleware/errorHandler';
import { authenticateToken } from '../middleware/auth';
import { sendWelcomeEmail } from '../lib/email';
import { adminLoginLimiter, signupRateLimiter } from '../middleware/rateLimiter';

const router = Router();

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

/**
 * @swagger
 * /api/auth/sync:
 *   post:
 *     summary: Sync Firebase user to database
 *     description: Creates or updates user in database after Firebase authentication
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               displayName:
 *                 type: string
 *                 description: Optional display name override
 *     responses:
 *       200:
 *         description: User synced successfully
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
 *       401:
 *         description: Unauthorized - invalid Firebase token
 */
router.post('/sync', signupRateLimiter, async (req, res, next) => {
  try {
    // Extract Firebase ID token from Authorization header
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      res.status(401).json({ error: 'Firebase ID token required' });
      return;
    }

    // Verify Firebase ID token
    console.log('Attempting to verify Firebase token...');
    let decodedToken;
    try {
      decodedToken = await getFirebaseAuth().verifyIdToken(token);
      console.log('Firebase token verified successfully');
    } catch (firebaseError) {
      console.error('Firebase token verification failed:', firebaseError);
      res.status(401).json({ error: 'Invalid Firebase ID token' });
      return;
    }

    const prisma = getPrismaClient();

    // Check if user exists in database by firebase UID
    let user = await prisma.user.findUnique({
      where: { firebaseUid: decodedToken.uid },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      const displayName = req.body.displayName || decodedToken.name || decodedToken.email?.split('@')[0] || 'User';
      const email = decodedToken.email;

      if (!email) {
        res.status(400).json({ error: 'Email not found in Firebase token' });
        return;
      }

      // If a user already exists with this email (e.g., created via another auth flow), attach the Firebase UID
      const existingByEmail = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          createdAt: true,
          firebaseUid: true,
        },
      });

      if (existingByEmail) {
        user = await prisma.user.update({
          where: { id: existingByEmail.id },
          data: { firebaseUid: decodedToken.uid },
          select: {
            id: true,
            email: true,
            displayName: true,
            role: true,
            createdAt: true,
          },
        });
      } else {
        // Create user
        user = await prisma.user.create({
          data: {
            email,
            firebaseUid: decodedToken.uid,
            displayName,
            role: 'USER',
          },
          select: {
            id: true,
            email: true,
            displayName: true,
            role: true,
            createdAt: true,
          },
        });

        // Create user profile
        await prisma.userProfile.create({
          data: {
            userId: user.id,
            bibleTranslation: 'NLT',
          },
        });

        // Send welcome email (fire-and-forget, don't block response)
        const firstName = displayName.split(' ')[0] || 'Friend';
        sendWelcomeEmail(email, firstName).catch((error) => {
          console.error('Failed to send welcome email:', error);
          // Don't fail the request if email fails
        });
      }
    }

    // User exists (either found or linked), return their info
    res.status(200).json({
      user: {
        ...user!,
        displayName: formatDisplayName(user!.displayName),
      },
    });
  } catch (error: any) {
    if (error.code === 'auth/id-token-expired') {
      res.status(401).json({ error: 'Firebase token expired' });
      return;
    }
    if (error.code === 'auth/argument-error') {
      res.status(401).json({ error: 'Invalid Firebase token' });
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current user info
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User info retrieved successfully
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
 *       401:
 *         description: Unauthorized
 */
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const prisma = getPrismaClient();

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      user: {
        ...user,
        displayName: formatDisplayName(user.displayName),
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/auth/admin/login:
 *   post:
 *     summary: Admin login - verifies admin role
 *     description: Validates Firebase token and checks if user has admin role
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firebaseToken:
 *                 type: string
 *                 description: Firebase ID token
 *     responses:
 *       200:
 *         description: Admin login successful
 *       403:
 *         description: Access denied - not an admin
 *       401:
 *         description: Invalid Firebase token
 */
router.post('/admin/login', adminLoginLimiter, async (req, res, next) => {
  try {
    const { firebaseToken } = req.body;

    if (!firebaseToken) {
      res.status(401).json({ error: 'Firebase ID token required' });
      return;
    }

    // Verify Firebase ID token
    const decodedToken = await getFirebaseAuth().verifyIdToken(firebaseToken);

    const prisma = getPrismaClient();

    // Get user from database
    const user = await prisma.user.findUnique({
      where: { firebaseUid: decodedToken.uid },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found in database' });
      return;
    }

    // Check if user has admin role
    if (user.role !== 'ADMIN') {
      res.status(403).json({
        error: 'Access denied. Admin privileges required.'
      });
      return;
    }

    // Return user data
    res.json({
      user: {
        ...user,
        displayName: formatDisplayName(user.displayName),
      },
    });
  } catch (error: any) {
    if (error.code === 'auth/id-token-expired') {
      res.status(401).json({ error: 'Firebase token expired' });
      return;
    }
    if (error.code === 'auth/argument-error') {
      res.status(401).json({ error: 'Invalid Firebase token' });
      return;
    }
    next(error);
  }
});

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout user (handled by Firebase on client-side)
 *     tags: [Authentication]
 *     responses:
 *       200:
 *         description: Logout successful
 */
router.post('/logout', (req, res) => {
  // Logout is handled client-side by Firebase Auth
  res.json({ message: 'Logout successful' });
});

export { router as authRoutes };
