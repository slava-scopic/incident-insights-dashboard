import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Event, EventSearchResponse } from '@incident-insights/shared';

@Component({
  selector: 'app-events-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './events-list.component.html',
  styleUrls: ['./events-list.component.css'],
})
export class EventsListComponent {
  @Input() data: EventSearchResponse | null = null;
  @Input() loading = false;
  @Input() error: string | null = null;
  @Output() pageChange = new EventEmitter<number>();

  onPreviousPage(): void {
    if (this.data && this.data.page > 1) {
      this.pageChange.emit(this.data.page - 1);
    }
  }

  onNextPage(): void {
    if (this.data && this.data.page < this.data.totalPages) {
      this.pageChange.emit(this.data.page + 1);
    }
  }

  formatDate(timestamp: string): string {
    return new Date(timestamp).toLocaleString();
  }
}
