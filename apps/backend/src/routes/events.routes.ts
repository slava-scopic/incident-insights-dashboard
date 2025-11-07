import { Router, Request, Response } from 'express';
import { EventIndexingService } from '../services/event-indexing.service';
import { EventStorageService } from '../services/event-storage.service';
import { EventsCacheService } from '../services/events-cache.service';
import { EventsController } from '../controllers/events.controller';
import { validateSearchQuery, validateStatsQuery } from '../middleware/validation.middleware';
import { asyncHandler } from '../middleware/error-handler.middleware';

const router = Router();

// Lazy initialization - services are created on first request
let eventsController: EventsController | null = null;

const getController = () => {
  if (!eventsController) {
    const storageService = new EventStorageService();
    const indexingService = new EventIndexingService();
    const cacheService = new EventsCacheService();
    eventsController = new EventsController(indexingService, storageService, cacheService);
  }
  return eventsController;
};

router.get('/search', validateSearchQuery, asyncHandler((req: Request, res: Response) => getController().searchEvents(req, res)));

router.get('/stats', validateStatsQuery, asyncHandler((req: Request, res: Response) => getController().getStats(req, res)));

export default router;
