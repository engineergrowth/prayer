import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../lib/redis';

/**
 * Progressive rate limiter for admin login endpoint
 *
 * Allows 10 attempts per 15 minutes, then progressive bans:
 * - 1st violation: 24 hour ban
 * - 2nd violation: 7 day ban
 * - 3rd+ violation: 30 day ban
 *
 * This prevents attackers from retrying every 15 minutes indefinitely
 */
export const adminLoginLimiter = async (req: Request, res: Response, next: NextFunction) => {
  const redis = getRedisClient();
  const ip = req.ip;
  const banKey = `admin-login-ban:${ip}`;
  const violationKey = `admin-login-violations:${ip}`;
  const attemptKey = `admin-login-attempts:${ip}`;

  try {
    // Check if IP is banned
    const banExpiry = await redis.get(banKey);
    if (banExpiry) {
      const expiryDate = new Date(parseInt(banExpiry));
      const hoursLeft = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60));
      res.status(429).json({
        error: `Your IP has been temporarily banned from admin login due to repeated failed attempts. Try again in ${hoursLeft} hours.`,
        bannedUntil: expiryDate,
      });
      return;
    }

    // Track current attempts
    const attempts = await redis.incr(attemptKey);

    // Set expiry on first attempt (15 minute window)
    if (attempts === 1) {
      await redis.expire(attemptKey, 15 * 60); // 15 minutes
    }

    // If exceeded limit (10 attempts)
    if (attempts > 10) {
      // Increment violation counter
      const violations = await redis.incr(violationKey);

      // Set violation counter to expire in 30 days (resets if they behave)
      await redis.expire(violationKey, 30 * 24 * 60 * 60);

      // Progressive bans
      let banDuration: number;
      let banMessage: string;

      if (violations === 1) {
        // First violation: 24 hour ban
        banDuration = 24 * 60 * 60; // 24 hours in seconds
        banMessage = '24 hours';
      } else if (violations === 2) {
        // Second violation: 7 day ban
        banDuration = 7 * 24 * 60 * 60; // 7 days in seconds
        banMessage = '7 days';
      } else {
        // Third+ violation: 30 day ban
        banDuration = 30 * 24 * 60 * 60; // 30 days in seconds
        banMessage = '30 days';
      }

      const banUntil = Date.now() + (banDuration * 1000);
      await redis.set(banKey, banUntil.toString(), 'EX', banDuration);

      // Reset attempt counter
      await redis.del(attemptKey);

      res.status(429).json({
        error: `Too many failed login attempts. Your IP has been banned for ${banMessage}.`,
        bannedUntil: new Date(banUntil),
      });
      return;
    }

    // Allow request to proceed
    next();
  } catch (error) {
    console.error('Rate limiter error:', error);
    // On error, allow request (fail open for availability)
    next();
  }
};

/**
 * Rate limiter for user signup/sync endpoint
 * Prevents bots from mass-creating accounts
 *
 * Allows 3 account creations per hour per IP
 */
export const signupRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 signups per hour max
  message: 'Too many accounts created from this IP, please try again in an hour',
  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => {
    return `ratelimit:signup:${req.ip}`;
  },

  // Only count account creations (status 201), not existing user logins
  skip: (_req, res) => {
    return res.statusCode !== 201;
  },
});

/**
 * General API rate limiter
 * 100 requests per 15 minutes per IP
 */
export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later',
  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => {
    return `ratelimit:api:${req.ip}`;
  },
});
