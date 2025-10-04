import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from './errorHandler';

/**
 * Middleware to require admin role for protected routes
 * Must be used AFTER authenticateToken middleware
 */
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    throw new ForbiddenError('Authentication required');
  }

  if (req.user.role !== 'ADMIN') {
    throw new ForbiddenError('Admin access required');
  }

  next();
};
