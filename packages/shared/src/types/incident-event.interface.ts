import { IncidentCategory } from './incident-category.enum';
import { IncidentSeverity } from './incident-severity.enum';

export interface IncidentEvent {
  id?: string;
  timestamp: Date;
  severity: IncidentSeverity;
  category: IncidentCategory;
  message: string;
  stackTrace?: string;
  url?: string;
  userAgent?: string;
  userId?: string;
  metadata?: Record<string, any>;
}
