import RawEvent from '../models/incident.model';
import elasticsearchClient from '../config/elasticsearch.config';
import { EventsCacheService } from './events-cache.service';

export class DataRetentionService {
  private readonly retentionDays: number;
  private readonly indexName: string;
  private readonly cacheService: EventsCacheService;
  private intervalId: NodeJS.Timeout | null = null;

  constructor(cacheService: EventsCacheService) {
    this.retentionDays = Number.parseInt(process.env.DATA_RETENTION_DAYS ?? '7', 10);
    this.indexName = process.env.ELASTICSEARCH_INDEX ?? 'incidents';
    this.cacheService = cacheService;
  }

  start(): void {
    const checkIntervalMs =
      Number.parseInt(process.env.CLEANUP_INTERVAL_HOURS ?? '24', 10) * 60 * 60 * 1000;

    console.log(`Data retention service started: keeping ${this.retentionDays} days of data`);
    console.log(`Cleanup runs every ${process.env.CLEANUP_INTERVAL_HOURS ?? '24'} hours`);

    this.runCleanup();

    this.intervalId = setInterval(() => {
      this.runCleanup();
    }, checkIntervalMs);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Data retention service stopped');
    }
  }

  private async runCleanup(): Promise<void> {
    try {
      console.log('Running data retention cleanup...');

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

      const [mongoResult, esResult] = await Promise.all([
        this.cleanupMongoDB(cutoffDate),
        this.cleanupElasticsearch(cutoffDate),
      ]);

      if (mongoResult > 0 || esResult > 0) {
        await this.invalidateCache();
        console.log('Cache invalidated after cleanup');
      }

      console.log(
        `Cleanup completed: MongoDB deleted ${mongoResult} documents, Elasticsearch deleted ${esResult} documents`
      );
    } catch (error) {
      console.error(
        'Error during data retention cleanup:',
        error instanceof Error ? error.message : error
      );
    }
  }

  private async cleanupMongoDB(cutoffDate: Date): Promise<number> {
    const result = await RawEvent.deleteMany({
      ingestedAt: { $lt: cutoffDate },
    });

    return result.deletedCount ?? 0;
  }

  private async cleanupElasticsearch(cutoffDate: Date): Promise<number> {
    try {
      const response = await elasticsearchClient.deleteByQuery({
        index: this.indexName,
        query: {
          range: {
            timestamp: {
              lt: cutoffDate.toISOString(),
            },
          },
        },
      });

      return response.deleted ?? 0;
    } catch (error) {
      console.error('Elasticsearch cleanup error:', error instanceof Error ? error.message : error);
      return 0;
    }
  }

  private async invalidateCache(): Promise<void> {
    try {
      await Promise.all([
        this.cacheService.invalidatePattern('search:*'),
        this.cacheService.invalidatePattern('stats:*'),
      ]);
    } catch (error) {
      console.error('Cache invalidation error:', error instanceof Error ? error.message : error);
    }
  }

  async getRetentionStats(): Promise<{
    retentionDays: number;
    oldestEvent: Date | null;
    totalEvents: number;
    eventsToDelete: number;
  }> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

    const [oldestEvent, totalEvents, eventsToDelete] = await Promise.all([
      RawEvent.findOne().sort({ ingestedAt: 1 }).select('ingestedAt'),
      RawEvent.countDocuments(),
      RawEvent.countDocuments({ ingestedAt: { $lt: cutoffDate } }),
    ]);

    return {
      retentionDays: this.retentionDays,
      oldestEvent: oldestEvent?.ingestedAt ?? null,
      totalEvents,
      eventsToDelete,
    };
  }
}
