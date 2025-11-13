import { Router } from 'express';
import { getPrismaClient } from '../lib/database';

const router = Router();

router.get('/news', async (_req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const news = await prisma.appNews.findMany({
      where: { isPublished: true },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    res.json({ news });
  } catch (error) {
    next(error);
  }
});

router.get('/attributions', async (_req, res, next) => {
  try {
    const prisma = getPrismaClient();
    const attributions = await prisma.appAttribution.findMany({
      where: { isPublished: true },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'asc' },
      ],
    });

    res.json({ attributions });
  } catch (error) {
    next(error);
  }
});

export { router as appRoutes };
