import { PrismaClient, Prisma } from '@prisma/client';

let prisma: PrismaClient;

function resolveDatabaseUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    return undefined;
  }

  const poolSize = process.env.DATABASE_POOL_SIZE;
  const poolTimeout = process.env.DATABASE_POOL_TIMEOUT;

  if (!poolSize && !poolTimeout) {
    return rawUrl;
  }

  try {
    const url = new URL(rawUrl);

    if (poolSize) {
      url.searchParams.set('connection_limit', poolSize);
    }

    if (poolTimeout) {
      url.searchParams.set('pool_timeout', poolTimeout);
    }

    return url.toString();
  } catch (error) {
    console.warn('Failed to parse DATABASE_URL for pool configuration; falling back to raw value.', error);
    return rawUrl;
  }
}

export function getPrismaClient(): PrismaClient {
  if (!prisma) {
    const prismaOptions: Prisma.PrismaClientOptions = {
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
    };

    const databaseUrl = resolveDatabaseUrl();

    if (databaseUrl) {
      prismaOptions.datasources = {
        db: {
          url: databaseUrl,
        },
      };
    }

    prisma = new PrismaClient(prismaOptions);
  }
  return prisma;
}

export async function initializeDatabase(): Promise<void> {
  const client = getPrismaClient();
  
  try {
    await client.$connect();
    console.log('Database connected successfully');
  } catch (error) {
    console.error('Failed to connect to database:', error);
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  const client = getPrismaClient();
  await client.$disconnect();
}
