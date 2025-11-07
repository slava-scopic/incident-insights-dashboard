import { Client } from '@elastic/elasticsearch';
import elasticsearchClient from '../config/elasticsearch.config';

export class EventIndexingService {
  private readonly client: Client;
  private readonly indexName: string;

  constructor(client: Client = elasticsearchClient) {
    this.client = client;
    this.indexName = process.env.ELASTICSEARCH_INDEX || 'incidents';
  }

  async ensureIndex(): Promise<void> {
    try {
      const indexExists = await this.client.indices.exists({ index: this.indexName });

      if (indexExists) {
        console.log(`Elasticsearch index '${this.indexName}' already exists`);
        return;
      }

      await this.client.indices.create({
        index: this.indexName,
        settings: {
          analysis: {
            normalizer: {
              lowercase_normalizer: {
                type: 'custom',
                filter: ['lowercase'],
              },
            },
          },
        },
        mappings: {
          properties: {
            eventId: { type: 'keyword' },
            timestamp: { type: 'date' },
            userId: {
              type: 'text',
              fields: {
                keyword: {
                  type: 'keyword',
                  ignore_above: 256,
                  normalizer: 'lowercase_normalizer',
                },
              },
            },
            browser: {
              type: 'text',
              fields: {
                keyword: {
                  type: 'keyword',
                  ignore_above: 256,
                  normalizer: 'lowercase_normalizer',
                },
              },
            },
            url: {
              type: 'text',
              fields: {
                keyword: {
                  type: 'keyword',
                  ignore_above: 512,
                },
              },
            },
            errorMessage: { type: 'text' },
            stackTrace: { type: 'text' },
          },
        },
      });
      console.log(`Elasticsearch index '${this.indexName}' created with mappings`);
    } catch (error) {
      console.error('Failed to ensure Elasticsearch index:', error);
      throw error;
    }
  }

  async indexEvent(eventId: string, event: any): Promise<void> {
    await this.client.index({
      index: this.indexName,
      id: eventId,
      document: {
        eventId,
        timestamp: event.timestamp,
        userId: event.userId,
        browser: event.browser,
        url: event.url,
        errorMessage: event.errorMessage,
        stackTrace: event.stackTrace,
      },
    });
  }

  async searchEvents(
    filters: any,
    page: number = 1,
    pageSize: number = 50
  ): Promise<{
    eventIds: string[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const from = (page - 1) * pageSize;

    const result = await this.client.search({
      from,
      size: pageSize,
      index: this.indexName,
      query: this.buildElasticsearchQuery(filters),
      sort: [{ timestamp: { order: 'desc' } }],
    });

    const total =
      typeof result.hits.total === 'number' ? result.hits.total : (result.hits.total?.value ?? 0);

    return {
      total,
      page,
      pageSize,
      eventIds: result.hits.hits.map((hit: any) => hit._id),
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getEventsStats(filters: any): Promise<any> {
    const result = await this.client.search({
      index: this.indexName,
      size: 0,
      query: this.buildElasticsearchQuery(filters),
      aggs: {
        byBrowser: {
          terms: { field: 'browser.keyword' },
        },
        byUrl: {
          terms: { field: 'url.keyword', size: 10 },
        },
        errorsOverTime: {
          date_histogram: {
            field: 'timestamp',
            calendar_interval: 'hour',
          },
        },
      },
    });

    return result.aggregations;
  }

  private buildElasticsearchQuery(filters: any): any {
    const must: any[] = [];

    if (filters.userId) {
      // Lowercase the value to match the normalized keyword field
      must.push({ term: { 'userId.keyword': filters.userId.toLowerCase() } });
    }
    if (filters.browser) {
      // Lowercase the value to match the normalized keyword field
      must.push({ term: { 'browser.keyword': filters.browser.toLowerCase() } });
    }
    if (filters.url) {
      must.push({ wildcard: { 'url.keyword': `*${filters.url}*` } });
    }
    if (filters.keyword) {
      must.push({
        multi_match: {
          query: filters.keyword,
          fields: ['errorMessage', 'stackTrace', 'url'],
          fuzziness: 'AUTO',
        },
      });
    }
    if (filters.startDate || filters.endDate) {
      const rangeFilter: any = { range: { timestamp: {} } };
      if (filters.startDate) rangeFilter.range.timestamp.gte = filters.startDate;
      if (filters.endDate) rangeFilter.range.timestamp.lte = filters.endDate;
      must.push(rangeFilter);
    }

    return must.length > 0 ? { bool: { must } } : { match_all: {} };
  }
}
