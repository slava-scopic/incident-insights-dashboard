import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EventSearchParams } from '@incident-insights/shared';

@Component({
  selector: 'app-filters',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './filters.component.html',
  styleUrls: ['./filters.component.css'],
})
export class FiltersComponent {
  @Output() search = new EventEmitter<EventSearchParams>();

  filters: EventSearchParams = {
    userId: '',
    browser: '',
    url: '',
    keyword: '',
    startDate: '',
    endDate: '',
  };

  onSearch(): void {
    const params: EventSearchParams = {};

    if (this.filters.userId?.trim()) params.userId = this.filters.userId.trim();
    if (this.filters.browser?.trim()) params.browser = this.filters.browser.trim();
    if (this.filters.url?.trim()) params.url = this.filters.url.trim();
    if (this.filters.keyword?.trim()) params.keyword = this.filters.keyword.trim();
    if (this.filters.startDate) params.startDate = this.filters.startDate;
    if (this.filters.endDate) params.endDate = this.filters.endDate;

    this.search.emit(params);
  }

  onReset(): void {
    this.filters = {
      userId: '',
      browser: '',
      url: '',
      keyword: '',
      startDate: '',
      endDate: '',
    };
    this.search.emit({});
  }
}
