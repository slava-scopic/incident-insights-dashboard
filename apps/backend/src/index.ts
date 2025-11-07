import dotenv from 'dotenv';
import app from './app';
import connectMongoDB from './config/mongodb.config';
import { connectRedis } from './config/redis.config';
import { KafkaConsumerService } from './services/kafka-consumer.service';
import { EventStorageService } from './services/event-storage.service';
import { EventIndexingService } from './services/event-indexing.service';
import { EventsCacheService } from './services/events-cache.service';
import { DataRetentionService } from './services/data-retention.service';
import path from 'node:path';

dotenv.config({
  path: path.resolve(__dirname, '../../../.env')
});

const PORT = process.env.PORT ?? 3000;

let kafkaConsumer: KafkaConsumerService;
let dataRetentionService: DataRetentionService;

const startServer = async (): Promise<void> => {
  try {
    await connectMongoDB();
    await connectRedis();

    const storageService = new EventStorageService();
    const indexingService = new EventIndexingService();
    const cacheService = new EventsCacheService();

    // Ensure Elasticsearch index exists with proper mappings
    await indexingService.ensureIndex();

    kafkaConsumer = new KafkaConsumerService(storageService, indexingService, cacheService);

    await kafkaConsumer.start();

    dataRetentionService = new DataRetentionService(cacheService);
    dataRetentionService.start();

    app.listen(PORT, () => {
      console.log(`Backend server running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
};

const gracefulShutdown = async (): Promise<void> => {
  console.log('Shutting down gracefully...');
  if (kafkaConsumer) {
    await kafkaConsumer.stop();
  }
  if (dataRetentionService) {
    dataRetentionService.stop();
  }
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

startServer();
