import { EventStorageService } from '../event-storage.service';
import RawEvent from '../../models/incident.model';

jest.mock('../../models/incident.model', () => {
  return jest.fn().mockImplementation((data) => ({
    ...data,
    save: jest.fn().mockResolvedValue({ id: 'event123' }),
  }));
});

describe('EventStorageService', () => {
  let storageService: EventStorageService;

  beforeEach(() => {
    storageService = new EventStorageService();
    jest.clearAllMocks();
  });

  describe('storeRawEvent', () => {
    it('should store event and return ID', async () => {
      const testEvent = {
        timestamp: '2025-01-15T10:00:00Z',
        userId: 'user-123',
        browser: 'Chrome',
      };

      const eventId = await storageService.storeRawEvent(testEvent);

      expect(eventId).toBe('event123');
      expect(RawEvent).toHaveBeenCalledWith({ origin: testEvent });
    });
  });

  describe('getRawEvent', () => {
    it('should retrieve event origin by ID', async () => {
      const mockOrigin = {
        timestamp: '2025-01-15T10:00:00Z',
        userId: 'user-123',
      };

      (RawEvent as any).findById = jest.fn().mockResolvedValue({
        origin: mockOrigin,
      });

      const result = await storageService.getRawEvent('event123');

      expect(result).toEqual(mockOrigin);
      expect(RawEvent.findById).toHaveBeenCalledWith('event123');
    });

    it('should return undefined if event not found', async () => {
      (RawEvent as any).findById = jest.fn().mockResolvedValue(null);

      const result = await storageService.getRawEvent('nonexistent');

      expect(result).toBeUndefined();
    });
  });

  describe('getRawEvents (batch loading)', () => {
    it('should batch load multiple events in single query', async () => {
      const mockEvents = [
        { id: 'event1', origin: { userId: 'user-1', browser: 'Chrome' } },
        { id: 'event2', origin: { userId: 'user-2', browser: 'Firefox' } },
        { id: 'event3', origin: { userId: 'user-3', browser: 'Safari' } },
      ];

      (RawEvent as any).find = jest.fn().mockResolvedValue(mockEvents);

      const eventIds = ['event1', 'event2', 'event3'];
      const result = await storageService.getRawEvents(eventIds);

      // Verify single query with $in operator
      expect(RawEvent.find).toHaveBeenCalledTimes(1);
      expect(RawEvent.find).toHaveBeenCalledWith({
        _id: { $in: eventIds },
      });

      // Verify result is a Map
      expect(result).toBeInstanceOf(Map);
      expect(result.size).toBe(3);

      // Verify map contents
      expect(result.get('event1')).toEqual({ userId: 'user-1', browser: 'Chrome' });
      expect(result.get('event2')).toEqual({ userId: 'user-2', browser: 'Firefox' });
      expect(result.get('event3')).toEqual({ userId: 'user-3', browser: 'Safari' });
    });

    it('should handle empty event IDs array', async () => {
      (RawEvent as any).find = jest.fn().mockResolvedValue([]);

      const result = await storageService.getRawEvents([]);

      expect(result).toBeInstanceOf(Map);
      expect(result.size).toBe(0);
      expect(RawEvent.find).toHaveBeenCalledWith({ _id: { $in: [] } });
    });

    it('should handle partial results when some events missing', async () => {
      const mockEvents = [
        { id: 'event1', origin: { userId: 'user-1' } },
        { id: 'event3', origin: { userId: 'user-3' } },
      ];

      (RawEvent as any).find = jest.fn().mockResolvedValue(mockEvents);

      const eventIds = ['event1', 'event2', 'event3'];
      const result = await storageService.getRawEvents(eventIds);

      expect(result.size).toBe(2);
      expect(result.has('event1')).toBe(true);
      expect(result.has('event2')).toBe(false);
      expect(result.has('event3')).toBe(true);
    });

    it('should efficiently handle large batches', async () => {
      const mockEvents = Array.from({ length: 100 }, (_, i) => ({
        id: `event${i}`,
        origin: { userId: `user-${i}` },
      }));

      (RawEvent as any).find = jest.fn().mockResolvedValue(mockEvents);

      const eventIds = mockEvents.map((e) => e.id);
      const result = await storageService.getRawEvents(eventIds);

      // Still single query for 100 events
      expect(RawEvent.find).toHaveBeenCalledTimes(1);
      expect(result.size).toBe(100);

      // Verify all events are in the map
      eventIds.forEach((id) => {
        expect(result.has(id)).toBe(true);
      });
    });
  });
});
