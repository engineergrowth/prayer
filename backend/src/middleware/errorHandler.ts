import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import pino from 'pino';

const logger = pino();

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string;
}

export class ValidationError extends Error implements AppError {
  statusCode = 400;
  isOperational = true;
  code?: string;

  constructor(message: string, public field?: string, code?: string) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export class NotFoundError extends Error implements AppError {
  statusCode = 404;
  isOperational = true;
  
  constructor(resource: string) {
    super(`${resource} not found`);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends Error implements AppError {
  statusCode = 401;
  isOperational = true;
  
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error implements AppError {
  statusCode = 403;
  isOperational = true;
  
  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class ConflictError extends Error implements AppError {
  statusCode = 409;
  isOperational = true;
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ConflictError';
    this.code = code;
  }
}

export function errorHandler(
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  let statusCode = 500;
  let message = 'Internal server error';
  let field: string | undefined;
  let code: string | undefined;

  // Handle known error types
  if (error instanceof ValidationError) {
    statusCode = error.statusCode;
    message = error.message;
    field = error.field;
    code = error.code;
  } else if (error instanceof NotFoundError) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof UnauthorizedError) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof ForbiddenError) {
    statusCode = error.statusCode;
    message = error.message;
  } else if (error instanceof ConflictError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation error';
    field = error.errors[0]?.path.join('.');
  } else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
  } else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
  }

  // Log error
  if (statusCode >= 500) {
    logger.error({
      error: error.message,
      stack: error.stack,
      url: req.url,
      method: req.method,
      ip: req.ip,
    }, 'Server error');
  } else {
    logger.warn({
      error: error.message,
      url: req.url,
      method: req.method,
      ip: req.ip,
    }, 'Client error');
  }

  // Send error response
  const response: any = {
    error: message,
    timestamp: new Date().toISOString(),
  };

  if (code) {
    response.code = code;
  }

  // Pass through moderation reasonCode if present on error instance
  const anyErr = error as any;
  if (anyErr && typeof anyErr.reasonCode === 'string') {
    response.reasonCode = anyErr.reasonCode;
  }

  if (field) {
    response.field = field;
  }

  if (process.env.NODE_ENV === 'development') {
    response.stack = error.stack;
  }

  res.status(statusCode).json(response);
}
