import { IncidentEvent, IncidentFilter } from '@incident-insights/shared';
import { Incident, IncidentDocument } from '../models/incident.model';
import mongoose from 'mongoose';

export class EventStorageService {
  async store(event: IncidentEvent): Promise<IncidentDocument> {
    const incident = new Incident(event);
    return await incident.save();
  }

  async storeBulk(events: IncidentEvent[]): Promise<IncidentDocument[]> {
    const chunkSize = 1000;
    const results: IncidentDocument[] = [];

    for (let i = 0; i < events.length; i += chunkSize) {
      const chunk = events.slice(i, i + chunkSize);
      const savedDocuments = await Incident.insertMany(chunk);
      results.push(...savedDocuments);
    }

    return results;
  }

  async findById(id: string): Promise<IncidentDocument | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return null;
    }
    return await Incident.findById(id);
  }

  async findByFilter(filter: IncidentFilter): Promise<{
    data: IncidentDocument[];
    total: number;
  }> {
    const query: any = {};

    if (filter.startDate || filter.endDate) {
      query.timestamp = {};
      if (filter.startDate) {
        query.timestamp.$gte = filter.startDate;
      }
      if (filter.endDate) {
        query.timestamp.$lte = filter.endDate;
      }
    }

    if (filter.severity && filter.severity.length > 0) {
      query.severity = { $in: filter.severity };
    }

    if (filter.category && filter.category.length > 0) {
      query.category = { $in: filter.category };
    }

    if (filter.searchText) {
      query.$or = [
        { message: { $regex: filter.searchText, $options: 'i' } },
        { stackTrace: { $regex: filter.searchText, $options: 'i' } },
        { url: { $regex: filter.searchText, $options: 'i' } },
      ];
    }

    const limit = filter.limit || 50;
    const offset = filter.offset || 0;

    const [data, total] = await Promise.all([
      Incident.find(query).sort({ timestamp: -1 }).skip(offset).limit(limit),
      Incident.countDocuments(query),
    ]);

    return { data, total };
  }

  async getStats(filter?: Partial<IncidentFilter>): Promise<{
    bySeverity: Record<string, number>;
    byCategory: Record<string, number>;
    total: number;
  }> {
    const query: any = {};

    if (filter?.startDate || filter?.endDate) {
      query.timestamp = {};
      if (filter.startDate) {
        query.timestamp.$gte = filter.startDate;
      }
      if (filter.endDate) {
        query.timestamp.$lte = filter.endDate;
      }
    }

    const [bySeverityResults, byCategoryResults, total] = await Promise.all([
      Incident.aggregate([
        { $match: query },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: query },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      Incident.countDocuments(query),
    ]);

    const bySeverity = bySeverityResults.reduce(
      (acc, { _id, count }) => {
        acc[_id] = count;
        return acc;
      },
      {} as Record<string, number>,
    );

    const byCategory = byCategoryResults.reduce(
      (acc, { _id, count }) => {
        acc[_id] = count;
        return acc;
      },
      {} as Record<string, number>,
    );

    return { bySeverity, byCategory, total };
  }
}
