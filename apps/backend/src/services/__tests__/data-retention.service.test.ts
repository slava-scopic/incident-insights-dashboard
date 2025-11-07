import { DataRetentionService } from '../data-retention.service';
import { EventsCacheService } from '../events-cache.service';
import RawEvent from '../../models/incident.model';
import elasticsearchClient from '../../config/elasticsearch.config';

jest.mock('../../models/incident.model');
jest.mock('../../config/elasticsearch.config', () => ({
  __esModule: true,
  default: {
    deleteByQuery: jest.fn(),
  },
}));

describe('DataRetentionService', () => {
  let retentionService: DataRetentionService;
  let mockCacheService: jest.Mocked<EventsCacheService>;
  let mockRawEvent: jest.Mocked<typeof RawEvent>;
  let mockElasticsearchClient: jest.Mocked<typeof elasticsearchClient>;
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    // Suppress console.error during tests
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterAll(() => {
    consoleErrorSpy.mockRestore();
  });

  beforeEach(() => {
    mockCacheService = {
      invalidatePattern: jest.fn().mockResolvedValue(undefined),
    } as any;

    mockRawEvent = RawEvent as jest.Mocked<typeof RawEvent>;
    mockElasticsearchClient = elasticsearchClient as jest.Mocked<typeof elasticsearchClient>;

    // Reset mocks
    jest.clearAllMocks();

    // Setup default mock implementations
    mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({ deleted: 0 });

    process.env.DATA_RETENTION_DAYS = '7';
    process.env.ELASTICSEARCH_INDEX = 'incidents';

    retentionService = new DataRetentionService(mockCacheService);
  });

  afterEach(() => {
    // Stop the retention service to clear any timers
    retentionService.stop();
  });

  describe('getRetentionStats', () => {
    it('should return retention statistics', async () => {
      const oldestDate = new Date('2025-01-01');

      mockRawEvent.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          select: jest.fn().mockResolvedValue({ ingestedAt: oldestDate }),
        }),
      });

      mockRawEvent.countDocuments = jest
        .fn()
        .mockResolvedValueOnce(1000)
        .mockResolvedValueOnce(50);

      const stats = await retentionService.getRetentionStats();

      expect(stats).toEqual({
        retentionDays: 7,
        oldestEvent: oldestDate,
        totalEvents: 1000,
        eventsToDelete: 50,
      });
    });

    it('should handle no events case', async () => {
      mockRawEvent.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          select: jest.fn().mockResolvedValue(null),
        }),
      });

      mockRawEvent.countDocuments = jest.fn().mockResolvedValue(0);

      const stats = await retentionService.getRetentionStats();

      expect(stats.oldestEvent).toBeNull();
      expect(stats.totalEvents).toBe(0);
      expect(stats.eventsToDelete).toBe(0);
    });
  });

  describe('cleanup and cache invalidation', () => {
    it('should invalidate cache after deleting events', async () => {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 7);

      // Mock MongoDB deletion
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 10,
      });

      // Mock Elasticsearch deletion
      mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({
        deleted: 5,
      });

      // Access private method through any type (for testing purposes)
      await (retentionService as any).runCleanup();

      // Verify MongoDB cleanup called
      expect(mockRawEvent.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          ingestedAt: expect.any(Object),
        })
      );

      // Verify Elasticsearch cleanup called
      expect(mockElasticsearchClient.deleteByQuery).toHaveBeenCalledWith({
        index: 'incidents',
        query: {
          range: {
            timestamp: {
              lt: expect.any(String),
            },
          },
        },
      });

      // Verify cache invalidated
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith('search:*');
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledWith('stats:*');
    });

    it('should not invalidate cache if no events deleted', async () => {
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 0,
      });

      mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({
        deleted: 0,
      });

      await (retentionService as any).runCleanup();

      // Verify cache NOT invalidated when no deletions
      expect(mockCacheService.invalidatePattern).not.toHaveBeenCalled();
    });

    it('should invalidate cache if only MongoDB deleted events', async () => {
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 5,
      });

      mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({
        deleted: 0,
      });

      await (retentionService as any).runCleanup();

      expect(mockCacheService.invalidatePattern).toHaveBeenCalledTimes(2);
    });

    it('should invalidate cache if only Elasticsearch deleted events', async () => {
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 0,
      });

      mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({
        deleted: 3,
      });

      await (retentionService as any).runCleanup();

      expect(mockCacheService.invalidatePattern).toHaveBeenCalledTimes(2);
    });

    it('should handle cache invalidation errors gracefully', async () => {
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 10,
      });

      mockElasticsearchClient.deleteByQuery = jest.fn().mockResolvedValue({
        deleted: 5,
      });

      mockCacheService.invalidatePattern = jest
        .fn()
        .mockRejectedValue(new Error('Redis connection failed'));

      // Should not throw even if cache invalidation fails
      await expect((retentionService as any).runCleanup()).resolves.not.toThrow();
    });

    it('should handle Elasticsearch errors gracefully', async () => {
      mockRawEvent.deleteMany = jest.fn().mockResolvedValue({
        deletedCount: 10,
      });

      mockElasticsearchClient.deleteByQuery = jest
        .fn()
        .mockRejectedValue(new Error('ES unavailable'));

      // Should not throw even if ES cleanup fails
      await expect((retentionService as any).runCleanup()).resolves.not.toThrow();

      // Should still invalidate cache for MongoDB deletions
      expect(mockCacheService.invalidatePattern).toHaveBeenCalledTimes(2);
    });
  });

  describe('configuration', () => {
    it('should use custom retention days from environment', () => {
      process.env.DATA_RETENTION_DAYS = '30';

      const service = new DataRetentionService(mockCacheService);

      expect((service as any).retentionDays).toBe(30);
    });

    it('should default to 7 days if not specified', () => {
      delete process.env.DATA_RETENTION_DAYS;

      const service = new DataRetentionService(mockCacheService);

      expect((service as any).retentionDays).toBe(7);
    });

    it('should use custom index name from environment', () => {
      process.env.ELASTICSEARCH_INDEX = 'custom-incidents';

      const service = new DataRetentionService(mockCacheService);

      expect((service as any).indexName).toBe('custom-incidents');
    });
  });
});
