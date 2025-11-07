import { EventsCacheService } from '../events-cache.service';
import { RedisClientType } from 'redis';

describe('EventsCacheService', () => {
  let cacheService: EventsCacheService;
  let mockRedisClient: jest.Mocked<RedisClientType>;

  beforeEach(() => {
    mockRedisClient = {
      get: jest.fn(),
      setEx: jest.fn(),
      del: jest.fn(),
      keys: jest.fn(),
    } as any;

    cacheService = new EventsCacheService(mockRedisClient);
  });

  describe('get', () => {
    it('should return parsed data when cache hit', async () => {
      const testData = { id: '123', name: 'test' };
      mockRedisClient.get.mockResolvedValue(JSON.stringify(testData));

      const result = await cacheService.get('test-key');

      expect(result).toEqual(testData);
      expect(mockRedisClient.get).toHaveBeenCalledWith('test-key');
    });

    it('should return null when cache miss', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await cacheService.get('test-key');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should store data with default TTL', async () => {
      const testData = { id: '123' };
      mockRedisClient.setEx.mockResolvedValue('OK');

      await cacheService.set('test-key', testData);

      expect(mockRedisClient.setEx).toHaveBeenCalledWith('test-key', 300, JSON.stringify(testData));
    });

    it('should store data with custom TTL', async () => {
      const testData = { id: '123' };
      mockRedisClient.setEx.mockResolvedValue('OK');

      await cacheService.set('test-key', testData, 600);

      expect(mockRedisClient.setEx).toHaveBeenCalledWith('test-key', 600, JSON.stringify(testData));
    });
  });

  describe('getOrSet', () => {
    it('should return cached data if exists', async () => {
      const cachedData = { id: '123' };
      mockRedisClient.get.mockResolvedValue(JSON.stringify(cachedData));

      const fetchFn = jest.fn();
      const result = await cacheService.getOrSet('test-key', fetchFn);

      expect(result).toEqual(cachedData);
      expect(fetchFn).not.toHaveBeenCalled();
    });

    it('should fetch and cache data if not exists', async () => {
      const freshData = { id: '456' };
      mockRedisClient.get.mockResolvedValue(null);
      mockRedisClient.setEx.mockResolvedValue('OK');

      const fetchFn = jest.fn().mockResolvedValue(freshData);
      const result = await cacheService.getOrSet('test-key', fetchFn);

      expect(result).toEqual(freshData);
      expect(fetchFn).toHaveBeenCalled();
      expect(mockRedisClient.setEx).toHaveBeenCalledWith(
        'test-key',
        300,
        JSON.stringify(freshData)
      );
    });
  });
});
