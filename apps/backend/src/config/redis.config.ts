import { createClient, RedisClientType } from 'redis';

let redisClient: RedisClientType | null = null;

const connectRedis = async (): Promise<RedisClientType> => {
  if (redisClient) {
    return redisClient;
  }

  try {
    const client = createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
    });

    client.on('error', (error) => {
      console.error('Redis client error:', error);
    });

    client.on('connect', () => {
      console.log('Redis client connected');
    });

    client.on('ready', () => {
      console.log('Redis client ready');
    });

    await client.connect();
    redisClient = client;
    return client;
  } catch (error) {
    console.error('Redis connection failed:', error instanceof Error ? error.message : error);
    throw error;
  }
};

const getRedisClient = (): RedisClientType | null => {
  return redisClient;
};

export { connectRedis, getRedisClient };
