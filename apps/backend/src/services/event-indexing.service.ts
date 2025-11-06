import { Client } from '@elastic/elasticsearch';
import { IncidentEvent, IncidentFilter } from '@incident-insights/shared';
import elasticsearchClient from '../config/elasticsearch.config';

const DEFAULT_PAGE_SIZE = 50;
const BULK_CHUNK_SIZE = 1000;

export class EventIndexingService {
  private readonly client: Client;
  private readonly indexName: string;

  constructor(client: Client = elasticsearchClient) {
    this.client = client;
    this.indexName = process.env.ELASTICSEARCH_INDEX || 'incidents';
  }

  async index(event: IncidentEvent & { id: string }): Promise<void> {
    await this.client.index({
      index: this.indexName,
      id: event.id,
      document: {
        timestamp: event.timestamp,
        severity: event.severity,
        category: event.category,
        message: event.message,
        stackTrace: event.stackTrace,
        url: event.url,
        userAgent: event.userAgent,
        userId: event.userId,
        metadata: event.metadata,
      },
    });
  }

  async indexBulk(events: Array<IncidentEvent & { id: string }>): Promise<void> {
    for (let i = 0; i < events.length; i += BULK_CHUNK_SIZE) {
      const chunk = events.slice(i, i + BULK_CHUNK_SIZE);
      const operations = chunk.flatMap((event) => [
        { index: { _index: this.indexName, _id: event.id } },
        {
          timestamp: event.timestamp,
          severity: event.severity,
          category: event.category,
          message: event.message,
          stackTrace: event.stackTrace,
          url: event.url,
          userAgent: event.userAgent,
          userId: event.userId,
          metadata: event.metadata,
        },
      ]);

      await this.client.bulk({ operations });
    }
  }

  async search(filter: IncidentFilter): Promise<{
    data: Array<IncidentEvent & { id: string }>;
    total: number;
  }> {
    const must: any[] = [];

    if (filter.startDate || filter.endDate) {
      const range: any = {};
      if (filter.startDate) {
        range.gte = filter.startDate.toISOString();
      }
      if (filter.endDate) {
        range.lte = filter.endDate.toISOString();
      }
      must.push({ range: { timestamp: range } });
    }

    if (filter.severity && filter.severity.length > 0) {
      must.push({ terms: { severity: filter.severity } });
    }

    if (filter.category && filter.category.length > 0) {
      must.push({ terms: { category: filter.category } });
    }

    if (filter.searchText) {
      must.push({
        multi_match: {
          query: filter.searchText,
          fields: ['message^2', 'stackTrace', 'url'],
          type: 'best_fields',
          fuzziness: 'AUTO',
        },
      });
    }

    const from = filter.offset || 0;
    const size = filter.limit || DEFAULT_PAGE_SIZE;

    const response = await this.client.search({
      index: this.indexName,
      from,
      size,
      query: must.length > 0 ? { bool: { must } } : { match_all: {} },
      sort: [{ timestamp: { order: 'desc' } }],
    });

    const data = response.hits.hits.map((hit: any) => ({
      id: hit._id,
      ...hit._source,
      timestamp: new Date(hit._source.timestamp),
    }));

    const total = typeof response.hits.total === 'number'
      ? response.hits.total
      : response.hits.total?.value || 0;

    return { data, total };
  }

  async getAggregations(filter?: Partial<IncidentFilter>): Promise<{
    bySeverity: Record<string, number>;
    byCategory: Record<string, number>;
  }> {
    const must: any[] = [];

    if (filter?.startDate || filter?.endDate) {
      const range: any = {};
      if (filter.startDate) {
        range.gte = filter.startDate.toISOString();
      }
      if (filter.endDate) {
        range.lte = filter.endDate.toISOString();
      }
      must.push({ range: { timestamp: range } });
    }

    const response = await this.client.search({
      index: this.indexName,
      size: 0,
      query: must.length > 0 ? { bool: { must } } : { match_all: {} },
      aggs: {
        by_severity: {
          terms: { field: 'severity', size: 10 },
        },
        by_category: {
          terms: { field: 'category', size: 10 },
        },
      },
    });

    const bySeverity = (response.aggregations?.by_severity as any)?.buckets.reduce(
      (acc: Record<string, number>, bucket: any) => {
        acc[bucket.key] = bucket.doc_count;
        return acc;
      },
      {},
    ) || {};

    const byCategory = (response.aggregations?.by_category as any)?.buckets.reduce(
      (acc: Record<string, number>, bucket: any) => {
        acc[bucket.key] = bucket.doc_count;
        return acc;
      },
      {},
    ) || {};

    return { bySeverity, byCategory };
  }
}
