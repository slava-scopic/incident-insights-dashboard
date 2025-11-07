import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { EventStorageService } from './event-storage.service';
import { EventIndexingService } from './event-indexing.service';
import { EventsCacheService } from './events-cache.service';

export class KafkaConsumerService {
  private readonly kafka: Kafka;
  private readonly consumer: Consumer;
  private readonly storageService: EventStorageService;
  private readonly indexingService: EventIndexingService;
  private readonly cacheService: EventsCacheService;

  constructor(
    storageService: EventStorageService,
    indexingService: EventIndexingService,
    cacheService: EventsCacheService
  ) {
    this.storageService = storageService;
    this.indexingService = indexingService;
    this.cacheService = cacheService;

    const brokers = (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(',');

    this.kafka = new Kafka({
      clientId: 'incidents-insights-backend',
      brokers,
    });

    this.consumer = this.kafka.consumer({
      groupId: process.env.KAFKA_GROUP_ID ?? 'incident-insights-consumer',
    });
  }

  async start(): Promise<void> {
    try {
      await this.consumer.connect();
      console.log('Kafka consumer connected');

      const topic = process.env.KAFKA_TOPIC ?? 'frontend-incidents';
      await this.consumer.subscribe({ topic, fromBeginning: true });
      console.log(`Subscribed to topic: ${topic}`);

      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleMessage(payload);
        },
      });
    } catch (error) {
      console.error('Kafka consumer error:', error instanceof Error ? error.message : error);
      throw error;
    }
  }

  private async handleMessage({ topic, partition, message }: EachMessagePayload): Promise<void> {
    try {
      const value = message.value?.toString();
      if (!value) {
        console.warn('Received empty message');
        return;
      }

      const event = JSON.parse(value);
      console.log(`Processing event from topic ${topic}, partition ${partition}`);

      const eventId = await this.storageService.storeRawEvent(event);

      await this.indexingService.indexEvent(eventId, event);

      await this.cacheService.invalidatePattern('search:*');
      await this.cacheService.invalidatePattern('stats:*');

      console.log(`Successfully processed event ${eventId}`);
    } catch (error) {
      console.error('Error processing message:', error instanceof Error ? error.message : error);
    }
  }

  async stop(): Promise<void> {
    try {
      await this.consumer.disconnect();
      console.log('Kafka consumer disconnected');
    } catch (error) {
      console.error(
        'Error disconnecting Kafka consumer:',
        error instanceof Error ? error.message : error
      );
    }
  }
}
