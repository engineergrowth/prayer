import Redis from 'ioredis';

let redis: Redis;

export function getRedisClient(): Redis {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    });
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
    throw error;
  }
}

export async function disconnectRedis(): Promise<void> {
  const client = getRedisClient();
  await client.disconnect();
}
