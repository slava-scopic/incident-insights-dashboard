export interface Event {
  id: string;
  eventId: string;
  timestamp: string;
  userId: string;
  browser: string;
  url: string;
  errorMessage: string;
  stackTrace: string;
}

export interface EventSearchParams {
  userId?: string;
  browser?: string;
  url?: string;
  keyword?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

export interface EventSearchResponse {
  events: Event[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StatsParams {
  startDate?: string;
  endDate?: string;
}

export interface BrowserStat {
  key: string;
  doc_count: number;
}

export interface UrlStat {
  key: string;
  doc_count: number;
}

export interface TimeSeriesBucket {
  key: number;
  key_as_string: string;
  doc_count: number;
}

export interface StatsResponse {
  byBrowser: {
    buckets: BrowserStat[];
  };
  byUrl: {
    buckets: UrlStat[];
  };
  errorsOverTime: {
    buckets: TimeSeriesBucket[];
  };
}

export interface RetentionStats {
  retentionDays: number;
  oldestEvent: string | null;
  totalEvents: number;
  eventsToDelete: number;
}
