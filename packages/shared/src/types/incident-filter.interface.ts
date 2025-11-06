import { IncidentCategory } from './incident-category.enum';
import { IncidentSeverity } from './incident-severity.enum';

export interface IncidentFilter {
  startDate?: Date;
  endDate?: Date;
  severity?: IncidentSeverity[];
  category?: IncidentCategory[];
  searchText?: string;
  limit?: number;
  offset?: number;
}
