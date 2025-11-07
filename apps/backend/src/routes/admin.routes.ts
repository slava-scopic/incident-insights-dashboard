import { Router, Request, Response } from 'express';
import { DataRetentionService } from '../services/data-retention.service';
import { EventsCacheService } from '../services/events-cache.service';
import { asyncHandler } from '../middleware/error-handler.middleware';

const router = Router();

// Lazy initialization - services are created on first request
let retentionService: DataRetentionService | null = null;

const getRetentionService = () => {
  if (!retentionService) {
    const cacheService = new EventsCacheService();
    retentionService = new DataRetentionService(cacheService);
  }
  return retentionService;
};

router.get(
  '/retention-stats',
  asyncHandler(async (_req: Request, res: Response) => {
    const stats = await getRetentionService().getRetentionStats();
    res.json(stats);
  })
);

export default router;
