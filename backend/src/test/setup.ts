import { PrismaClient } from '@prisma/client';

// Mock Prisma client for tests
jest.mock('../lib/database', () => ({
  getPrismaClient: jest.fn(() => new PrismaClient()),
  initializeDatabase: jest.fn(),
  disconnectDatabase: jest.fn(),
}));

// Mock Redis client for tests
jest.mock('../lib/redis', () => ({
  getRedisClient: jest.fn(),
  initializeRedis: jest.fn(),
  disconnectRedis: jest.fn(),
}));

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.REDIS_URL = 'redis://localhost:6379';
