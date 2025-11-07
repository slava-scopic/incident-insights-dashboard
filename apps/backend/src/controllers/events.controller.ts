import { Request, Response } from 'express';
import { EventIndexingService } from '../services/event-indexing.service';
import { EventStorageService } from '../services/event-storage.service';
import { EventsCacheService } from '../services/events-cache.service';

export class EventsController {
  private readonly indexingService: EventIndexingService;
  private readonly storageService: EventStorageService;
  private readonly cacheService: EventsCacheService;

  constructor(
    indexingService: EventIndexingService,
    storageService: EventStorageService,
    cacheService: EventsCacheService
  ) {
    this.indexingService = indexingService;
    this.storageService = storageService;
    this.cacheService = cacheService;
  }

  searchEvents = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        userId,
        browser,
        url,
        keyword,
        startDate,
        endDate,
        page = 1,
        pageSize = 50,
      } = req.query;

      const filters = {
        userId: userId as string,
        browser: browser as string,
        url: url as string,
        keyword: keyword as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
      };

      const cacheKey = `search:${JSON.stringify(filters)}:page:${Number(page)}:size:${Number(pageSize)}`;

      const result = await this.cacheService.getOrSet(
        cacheKey,
        async () => {
          // Get filtered event IDs from Elasticsearch
          const searchResult = await this.indexingService.searchEvents(
            filters,
            Number(page),
            Number(pageSize)
          );

          // Batch fetch all events from MongoDB in a single query
          const eventMap = await this.storageService.getRawEvents(searchResult.eventIds);

          // Map event IDs to full documents, preserving order
          const events = searchResult.eventIds
            .map((id) => {
              const fullEvent = eventMap.get(id);
              if (!fullEvent) {
                console.warn(`Event ${id} not found in MongoDB`);
                return null;
              }
              return {
                id,
                ...fullEvent,
              };
            })
            .filter((e) => e !== null);

          return {
            events,
            total: searchResult.total,
            page: searchResult.page,
            pageSize: searchResult.pageSize,
            totalPages: searchResult.totalPages,
          };
        },
        300
      );

      res.json(result);
    } catch (error) {
      console.error('Error searching events:', error);
      res.status(500).json({
        error: 'Failed to search events',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

  getStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const { startDate, endDate } = req.query;

      const filters = {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
      };

      const cacheKey = `stats:${JSON.stringify(filters)}`;

      const result = await this.cacheService.getOrSet(
        cacheKey,
        async () => this.indexingService.getEventsStats(filters),
        60
      );

      res.json(result);
    } catch (error) {
      console.error('Error getting stats:', error);
      res.status(500).json({
        error: 'Failed to get statistics',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };
}
