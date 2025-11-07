import RawEvent from '../models/incident.model';

export class EventStorageService {
  async storeRawEvent(origin: any): Promise<string> {
    const event = new RawEvent({ origin });
    const savedEvent = await event.save();
    return savedEvent.id;
  }

  async getRawEvent(eventId: string): Promise<any> {
    const event = await RawEvent.findById(eventId);
    return event?.origin;
  }

  async getRawEvents(eventIds: string[]): Promise<Map<string, any>> {
    const events = await RawEvent.find({ _id: { $in: eventIds } });
    const eventMap = new Map<string, any>();

    for (const event of events) {
      eventMap.set(event.id, event.origin);
    }

    return eventMap;
  }
}
