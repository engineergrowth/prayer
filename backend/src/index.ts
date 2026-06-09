import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import pino from 'pino';
import pinoHttp from 'pino-http';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

import { errorHandler } from './middleware/errorHandler';
import { notFoundHandler } from './middleware/notFoundHandler';
import { authRoutes } from './routes/auth';
import { meRoutes } from './routes/me';
import { reflectRoutes } from './routes/reflect';
import { prayerRoutes } from './routes/prayer';
import { bibleRoutes } from './routes/bible';
import { bibleChapterGuideV2Routes } from './routes/bible_chapter_guide_v2';
import { adminRoutes } from './routes/admin';
import { supportRoutes } from './routes/support';
import { appRoutes } from './routes/app';
import { booksRoutes } from './routes/books';
import { verseNotesRoutes } from './routes/verse-notes';
import { concertsRoutes } from './routes/concerts';
import influencersRoutes from './routes/influencers';
import webhooksRoutes from './routes/webhooks';
import whitelistRoutes from './routes/whitelist';
import { initializeDatabase } from './lib/database';
import { initializeRedis } from './lib/redis';
import { initializeFirebase } from './lib/firebase';

const logger = pino({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
});

const app = express();
const server = createServer(app);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:8080',
    'http://localhost:8082',
    'https://cgdash.netlify.app',
    'https://4jesus.netlify.app'
  ],
  credentials: true,
}));

// Logging
app.use(pinoHttp({ logger }));

// Body parsing
// Raw body for file uploads
app.use('/api/books/upload', express.raw({ type: '*/*', limit: '10mb' }));
app.use('/api/concerts/upload', express.raw({ type: '*/*', limit: '10mb' }));
// JSON for everything else
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Swagger documentation
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Prayer App API',
      version: '1.0.0',
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/reflect', reflectRoutes);
app.use('/api/prayer', prayerRoutes);
app.use('/api/bible', bibleRoutes);
app.use('/api/bible/v2', bibleChapterGuideV2Routes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/verse-notes', verseNotesRoutes);
app.use('/api/concerts', concertsRoutes);
app.use('/api/app', appRoutes);
app.use('/api/influencers', influencersRoutes);
app.use('/api/webhooks', webhooksRoutes);
app.use('/api/whitelist', whitelistRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize services
async function startServer() {
  try {
    await initializeDatabase();
    
    // Try to initialize Redis, but don't crash if it fails
    try {
      await initializeRedis();
    } catch (redisError) {
      logger.warn('Redis initialization failed, continuing without Redis:', redisError);
    }
    
    initializeFirebase(); // Initialize Firebase Admin SDK

    const PORT = parseInt(process.env.PORT!, 10);
    server.listen(PORT, '0.0.0.0', () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`API documentation available at /docs`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

startServer();

export default app;
