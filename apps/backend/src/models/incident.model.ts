import mongoose, { Schema, Document } from 'mongoose';
import { IncidentEvent, IncidentSeverity, IncidentCategory } from '@incident-insights/shared';

export interface IncidentDocument extends Omit<IncidentEvent, 'id'>, Document {
  _id: mongoose.Types.ObjectId;
}

const incidentSchema = new Schema<IncidentDocument>(
  {
    timestamp: {
      type: Date,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: Object.values(IncidentSeverity),
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: Object.values(IncidentCategory),
      required: true,
      index: true,
    },
    message: {
      type: String,
      required: true,
    },
    stackTrace: {
      type: String,
    },
    url: {
      type: String,
      index: true,
    },
    userAgent: {
      type: String,
    },
    userId: {
      type: String,
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  },
);

incidentSchema.index({ timestamp: -1 });
incidentSchema.index({ userId: 1, timestamp: -1 });
incidentSchema.index({ category: 1, severity: 1 });

export const Incident = mongoose.model<IncidentDocument>('Incident', incidentSchema);
