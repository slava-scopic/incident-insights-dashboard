import { EventIndexingService } from '../event-indexing.service';
import { Client } from '@elastic/elasticsearch';

// Mock elasticsearch config to prevent undici connection issues
jest.mock('../../config/elasticsearch.config', () => ({
  __esModule: true,
  default: {
    indices: { exists: jest.fn(), create: jest.fn() },
    index: jest.fn(),
    search: jest.fn(),
  },
}));

describe('EventIndexingService', () => {
  let indexingService: EventIndexingService;
  let mockElasticsearchClient: jest.Mocked<Client>;

  beforeEach(() => {
    mockElasticsearchClient = {
      indices: {
        exists: jest.fn(),
        create: jest.fn(),
      },
      index: jest.fn(),
      search: jest.fn(),
    } as any;

    indexingService = new EventIndexingService(mockElasticsearchClient);
  });

  describe('buildElasticsearchQuery', () => {
    it('should return match_all query when no filters provided', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({}, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: { match_all: {} },
        })
      );
    });

    it('should build query with userId filter (case-insensitive)', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({ userId: 'User-123' }, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: [{ term: { 'userId.keyword': 'user-123' } }],
            },
          },
        })
      );
    });

    it('should build query with browser filter (case-insensitive)', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({ browser: 'Chrome' }, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: [{ term: { 'browser.keyword': 'chrome' } }],
            },
          },
        })
      );
    });

    it('should build query with URL wildcard filter', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({ url: '/profile' }, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: [{ wildcard: { 'url.keyword': '*/profile*' } }],
            },
          },
        })
      );
    });

    it('should build query with fuzzy keyword search', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({ keyword: 'TypeError' }, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: [
                {
                  multi_match: {
                    query: 'TypeError',
                    fields: ['errorMessage', 'stackTrace', 'url'],
                    fuzziness: 'AUTO',
                  },
                },
              ],
            },
          },
        })
      );
    });

    it('should build query with date range filter', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      await indexingService.searchEvents({ startDate, endDate }, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: [
                {
                  range: {
                    timestamp: {
                      gte: startDate,
                      lte: endDate,
                    },
                  },
                },
              ],
            },
          },
        })
      );
    });

    it('should combine multiple filters with AND logic', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents(
        {
          userId: 'User-123',
          browser: 'Chrome',
          keyword: 'error',
        },
        1,
        50
      );

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          query: {
            bool: {
              must: expect.arrayContaining([
                { term: { 'userId.keyword': 'user-123' } },
                { term: { 'browser.keyword': 'chrome' } },
                {
                  multi_match: {
                    query: 'error',
                    fields: ['errorMessage', 'stackTrace', 'url'],
                    fuzziness: 'AUTO',
                  },
                },
              ]),
            },
          },
        })
      );
    });
  });

  describe('searchEvents', () => {
    it('should return event IDs and pagination info', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 150 },
          hits: [
            { _id: 'event1' },
            { _id: 'event2' },
            { _id: 'event3' },
          ],
        },
      } as any);

      const result = await indexingService.searchEvents({}, 2, 50);

      expect(result).toEqual({
        eventIds: ['event1', 'event2', 'event3'],
        total: 150,
        page: 2,
        pageSize: 50,
        totalPages: 3,
      });
    });

    it('should handle pagination correctly', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 100 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({}, 3, 25);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 50,
          size: 25,
        })
      );
    });

    it('should sort by timestamp descending', async () => {
      mockElasticsearchClient.search.mockResolvedValue({
        hits: {
          total: { value: 0 },
          hits: [],
        },
      } as any);

      await indexingService.searchEvents({}, 1, 50);

      expect(mockElasticsearchClient.search).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: [{ timestamp: { order: 'desc' } }],
        })
      );
    });
  });
});
