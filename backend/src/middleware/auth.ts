import { Request, Response, NextFunction } from 'express';
import { getFirebaseAuth } from '../lib/firebase';
import { getPrismaClient } from '../lib/database';
import { Role } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: Role;
        displayName: string;
      };
    }
  }
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: Role;
    displayName: string;
  };
}

export async function authenticateToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      res.status(401).json({ error: 'Access token required' });
      return;
    }

    // Verify Firebase ID token
    const decodedToken = await getFirebaseAuth().verifyIdToken(token);

    // Get or create user in database
    const prisma = getPrismaClient();
    let user = await prisma.user.findUnique({
      where: { firebaseUid: decodedToken.uid },
      select: { id: true, email: true, role: true, displayName: true },
    });

    if (!user) {
      // User authenticated with Firebase but not in our database
      res.status(401).json({ error: 'User not found in system' });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('expired')) {
        res.status(401).json({ error: 'Token expired' });
        return;
      }
      if (error.message.includes('invalid')) {
        res.status(401).json({ error: 'Invalid token' });
        return;
      }
    }

    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
}

export function requireRole(roles: Role | Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const allowedRoles = Array.isArray(roles) ? roles : [roles];
    
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ 
        error: 'Insufficient permissions',
        required: allowedRoles,
        current: req.user.role,
      });
      return;
    }

    next();
  };
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireRole(Role.ADMIN)(req, res, next);
}

export function requireChurchAdminOrAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireRole([Role.CHURCH_ADMIN, Role.ADMIN])(req, res, next);
}

// Optional authentication - sets req.user if token is present, but doesn't fail if not
export async function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      // No token provided - continue without user
      next();
      return;
    }

    // Verify Firebase ID token
    const decodedToken = await getFirebaseAuth().verifyIdToken(token);

    // Get user from database
    const prisma = getPrismaClient();
    const user = await prisma.user.findUnique({
      where: { firebaseUid: decodedToken.uid },
      select: { id: true, email: true, role: true, displayName: true },
    });

    if (user) {
      req.user = user;
    }

    next();
  } catch (error) {
    // If token is invalid, just continue without user
    // (Don't fail the request for public endpoints)
    next();
  }
}
