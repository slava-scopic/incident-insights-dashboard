import { createClient } from 'redis';
import { getRedisClient } from '../config/redis.config';

type RedisClient = ReturnType<typeof createClient>;

export class EventsCacheService {
  private readonly redisClient: RedisClient;

  constructor(redisClient?: RedisClient) {
    const client = redisClient ?? getRedisClient();
    if (!client) {
      throw new Error('Redis client not initialized');
    }
    this.redisClient = client;
  }

  async get<T>(key: string): Promise<T | null> {
    const cached = await this.redisClient.get(key);
    return cached ? JSON.parse(cached) : null;
  }

  async set(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    await this.redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
  }

  async invalidate(key: string): Promise<void> {
    await this.redisClient.del(key);
  }

  async invalidatePattern(pattern: string): Promise<void> {
    const keys = await this.redisClient.keys(pattern);
    if (keys.length > 0) {
      await this.redisClient.del(keys);
    }
  }

  async getOrSet<T>(key: string, fetchFn: () => Promise<T>, ttlSeconds: number = 300): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const freshData = await fetchFn();
    await this.set(key, freshData, ttlSeconds);
    return freshData;
  }
}
