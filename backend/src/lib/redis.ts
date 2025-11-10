import Redis from 'ioredis';

let redis: Redis;

export function getRedisClient(): Redis {
  if (!redis) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    console.log('Connecting to Redis with URL:', redisUrl);
    
    const connectionOptions: any = {
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    };

    // Only add family: 0 for Railway internal URLs
    if (process.env.RAILWAY_PUBLIC_DOMAIN && redisUrl.includes('railway.internal')) {
      connectionOptions.family = 0;
    }
    
    redis = new Redis(redisUrl, connectionOptions);
  }
  return redis;
}

export async function initializeRedis(): Promise<void> {
  const client = getRedisClient();
  
  try {
    await client.ping();
    console.log('Redis connected successfully');
  } catch (error) {
    console.error('Failed to connect to Redis:', error);
    console.error('Redis URL being used:', process.env.REDIS_URL);
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  const client = getRedisClient();
  await client.disconnect();
}

// Rate limiting constants
export const RATE_LIMITS = {
  PRAYERS: 20,          // Pray for others: 20 per day
  REQUESTS: 5,          // Prayer requests: 5 per day
  REFLECTIONS: 10,      // Reflections: 10 per day
  SKIPS: 5,             // Skip prayers: 5 per day
  BIBLE_EXPLORE: 50,    // Bible Explore / Jump Start: 50 per day
  BIBLE_SUBJECT: 50,    // Chapter Guide & subject lookups: 50 per day
};

// Get seconds until midnight (for TTL)
function getSecondsUntilMidnight(): number {
  // Use UTC midnight to align with DB-based day windows used in /limits
  const now = new Date();
  const midnightUTC = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0, 0, 0,
  ));
  return Math.floor((midnightUTC.getTime() - now.getTime()) / 1000);
}

/**
 * Check if user is within rate limit (does NOT increment)
 * @returns true if allowed, false if limit exceeded
 */
export async function checkRateLimit(
  userId: string,
  action: 'prayers' | 'requests' | 'reflections' | 'skips' | 'bible-explore' | 'bible-subject'
): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const key = `ratelimit:${userId}:${action}`;
    const limitKey = action.toUpperCase().replace('-', '_') as keyof typeof RATE_LIMITS;
    const limit = RATE_LIMITS[limitKey];

    // Get current count
    const count = await redis.get(key);
    const currentCount = count ? parseInt(count) : 0;

    // Check if under limit
    return currentCount < limit;
  } catch (error) {
    console.warn('Redis unavailable for rate limiting, allowing request');
    return true; // Allow request if Redis is down
  }
}

/**
 * Increment rate limit counter after successful action
 */
export async function incrementRateLimit(
  userId: string,
  action: 'prayers' | 'requests' | 'reflections' | 'skips' | 'bible-explore' | 'bible-subject'
): Promise<void> {
  try {
    const redis = getRedisClient();
    const key = `ratelimit:${userId}:${action}`;

    const count = await redis.get(key);

    if (!count) {
      // First action of the day, set to 1 with TTL until midnight
      await redis.setex(key, getSecondsUntilMidnight(), '1');
    } else {
      // Increment counter (keeps existing TTL)
      await redis.incr(key);
    }
  } catch (error) {
    console.warn('Redis unavailable for rate limiting increment, skipping');
    // Don't throw error - just skip rate limiting
  }
}

/**
 * Get remaining count for all rate limits
 */
export async function getRateLimitStatus(userId: string): Promise<{
  prayers: { remaining: number; limit: number };
  requests: { remaining: number; limit: number };
  reflections: { remaining: number; limit: number };
  skips: { remaining: number; limit: number };
}> {
  const redis = getRedisClient();

  const [prayersCount, requestsCount, reflectionsCount, skipsCount] = await Promise.all([
    redis.get(`ratelimit:${userId}:prayers`),
    redis.get(`ratelimit:${userId}:requests`),
    redis.get(`ratelimit:${userId}:reflections`),
    redis.get(`ratelimit:${userId}:skips`),
  ]);

  return {
    prayers: {
      remaining: RATE_LIMITS.PRAYERS - parseInt(prayersCount || '0'),
      limit: RATE_LIMITS.PRAYERS,
    },
    requests: {
      remaining: RATE_LIMITS.REQUESTS - parseInt(requestsCount || '0'),
      limit: RATE_LIMITS.REQUESTS,
    },
    reflections: {
      remaining: RATE_LIMITS.REFLECTIONS - parseInt(reflectionsCount || '0'),
      limit: RATE_LIMITS.REFLECTIONS,
    },
    skips: {
      remaining: RATE_LIMITS.SKIPS - parseInt(skipsCount || '0'),
      limit: RATE_LIMITS.SKIPS,
    },
  };
}
