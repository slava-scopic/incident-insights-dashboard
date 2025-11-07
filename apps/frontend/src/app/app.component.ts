import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { EventSearchParams, EventSearchResponse, StatsResponse, RetentionStats } from '@incident-insights/shared';
import { EventsService } from './services/events.service';
import { FiltersComponent } from './components/filters/filters.component';
import { EventsListComponent } from './components/events-list/events-list.component';
import { StatsWidgetComponent } from './components/stats-widget/stats-widget.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    HttpClientModule,
    FiltersComponent,
    EventsListComponent,
    StatsWidgetComponent,
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent implements OnInit {
  eventsData: EventSearchResponse | null = null;
  statsData: StatsResponse | null = null;
  retentionData: RetentionStats | null = null;
  eventsLoading = false;
  statsLoading = false;
  eventsError: string | null = null;
  statsError: string | null = null;
  currentFilters: EventSearchParams = {};
  currentPage = 1;
  pageSize = 50;
  showRetention = false;

  constructor(private eventsService: EventsService) {}

  ngOnInit(): void {
    this.loadStats();
    this.loadEvents();
  }

  onSearch(filters: EventSearchParams): void {
    this.currentFilters = filters;
    this.currentPage = 1;
    this.loadEvents();
    this.loadStats();
  }

  onPageChange(page: number): void {
    this.currentPage = page;
    this.loadEvents();
  }

  toggleRetention(): void {
    this.showRetention = !this.showRetention;
    if (this.showRetention && !this.retentionData) {
      this.loadRetentionStats();
    }
  }

  private loadEvents(): void {
    this.eventsLoading = true;
    this.eventsError = null;

    const params: EventSearchParams = {
      ...this.currentFilters,
      page: this.currentPage,
      pageSize: this.pageSize,
    };

    this.eventsService.searchEvents(params).subscribe({
      next: (data) => {
        this.eventsData = data;
        this.eventsLoading = false;
      },
      error: (err) => {
        this.eventsError = 'Failed to load events: ' + (err.message || 'Unknown error');
        this.eventsLoading = false;
        console.error('Events error:', err);
      },
    });
  }

  private loadStats(): void {
    this.statsLoading = true;
    this.statsError = null;

    const params = {
      startDate: this.currentFilters.startDate,
      endDate: this.currentFilters.endDate,
    };

    this.eventsService.getStats(params).subscribe({
      next: (data) => {
        this.statsData = data;
        this.statsLoading = false;
      },
      error: (err) => {
        this.statsError = 'Failed to load statistics: ' + (err.message || 'Unknown error');
        this.statsLoading = false;
        console.error('Stats error:', err);
      },
    });
  }

  private loadRetentionStats(): void {
    this.eventsService.getRetentionStats().subscribe({
      next: (data) => {
        this.retentionData = data;
      },
      error: (err) => {
        console.error('Retention stats error:', err);
        this.retentionData = null;
      },
    });
  }
}
