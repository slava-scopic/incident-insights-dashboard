import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  EventSearchParams,
  EventSearchResponse,
  StatsParams,
  StatsResponse,
  RetentionStats,
} from '@incident-insights/shared';

@Injectable({
  providedIn: 'root',
})
export class EventsService {
  private readonly apiUrl = '/api/events';
  private readonly adminUrl = '/api/admin';

  constructor(private http: HttpClient) {}

  searchEvents(params: EventSearchParams) {
    let httpParams = new HttpParams();

    if (params.userId) httpParams = httpParams.set('userId', params.userId);
    if (params.browser) httpParams = httpParams.set('browser', params.browser);
    if (params.url) httpParams = httpParams.set('url', params.url);
    if (params.keyword) httpParams = httpParams.set('keyword', params.keyword);
    if (params.startDate) httpParams = httpParams.set('startDate', params.startDate);
    if (params.endDate) httpParams = httpParams.set('endDate', params.endDate);
    if (params.page) httpParams = httpParams.set('page', params.page.toString());
    if (params.pageSize) httpParams = httpParams.set('pageSize', params.pageSize.toString());

    return this.http.get<EventSearchResponse>(`${this.apiUrl}/search`, { params: httpParams });
  }

  getStats(params: StatsParams) {
    let httpParams = new HttpParams();

    if (params.startDate) httpParams = httpParams.set('startDate', params.startDate);
    if (params.endDate) httpParams = httpParams.set('endDate', params.endDate);

    return this.http.get<StatsResponse>(`${this.apiUrl}/stats`, { params: httpParams });
  }

  getRetentionStats() {
    return this.http.get<RetentionStats>(`${this.adminUrl}/retention-stats`);
  }
}
