import { createClient } from 'redis';

type RedisClient = ReturnType<typeof createClient>;

let redisClient: RedisClient | null = null;

const connectRedis = async (): Promise<RedisClient> => {
  if (redisClient) {
    return redisClient;
  }

  try {
    const client = createClient({
      socket: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: Number.parseInt(process.env.REDIS_PORT ?? '6379', 10),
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

const getRedisClient = (): RedisClient | null => {
  return redisClient;
};

export { connectRedis, getRedisClient };
