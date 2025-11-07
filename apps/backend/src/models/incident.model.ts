import mongoose, { Document, Schema } from 'mongoose';

export interface IncidentEntity extends Document {
  origin: Object; // Store the complete original payload
  ingestedAt: Date; // For monitoring
  _id: mongoose.Types.ObjectId;
}

const RawEventSchema: Schema = new Schema({
  origin: { type: Schema.Types.Mixed, required: true },
  ingestedAt: { type: Date, default: Date.now },
});

export default mongoose.model<IncidentEntity>('RawEvent', RawEventSchema);
