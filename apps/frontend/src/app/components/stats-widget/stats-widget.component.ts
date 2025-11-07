import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StatsResponse } from '@incident-insights/shared';

@Component({
  selector: 'app-stats-widget',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stats-widget.component.html',
  styleUrls: ['./stats-widget.component.css'],
})
export class StatsWidgetComponent {
  @Input() stats: StatsResponse | null = null;
  @Input() loading = false;
  @Input() error: string | null = null;

  getTopBrowsers(limit: number = 5) {
    if (!this.stats?.byBrowser?.buckets) return [];
    return this.stats.byBrowser.buckets
      .sort((a, b) => b.doc_count - a.doc_count)
      .slice(0, limit);
  }

  getTopUrls(limit: number = 5) {
    if (!this.stats?.byUrl?.buckets) return [];
    return this.stats.byUrl.buckets
      .sort((a, b) => b.doc_count - a.doc_count)
      .slice(0, limit);
  }

  getTotalErrors(): number {
    if (!this.stats?.byBrowser?.buckets) return 0;
    return this.stats.byBrowser.buckets.reduce((sum, b) => sum + b.doc_count, 0);
  }
}
