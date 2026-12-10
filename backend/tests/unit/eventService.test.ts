import type { EventRecord } from '../../src/domain/event';
import type {
  AddSeatsOutcome,
  DeleteEventOutcome,
  EventRepository,
  EventSearchCriteria,
} from '../../src/repositories/eventRepository';
import { EventService } from '../../src/services/eventService';

const NOW = new Date('2030-06-01T12:00:00Z');

/** Repository stub that records search criteria and returns canned outcomes. */
class StubEventRepository implements EventRepository {
  searches: EventSearchCriteria[] = [];
  constructor(
    private readonly addSeatsOutcome: AddSeatsOutcome = { result: 'EVENT_NOT_FOUND' },
    private readonly deleteOutcome: DeleteEventOutcome = { result: 'EVENT_NOT_FOUND' },
  ) {}

  async search(criteria: EventSearchCriteria): Promise<EventRecord[]> {
    this.searches.push(criteria);
    return [];
  }

  async addSeats() {
    return this.addSeatsOutcome;
  }

  async delete() {
    return this.deleteOutcome;
  }

  create(): Promise<EventRecord> {
    throw new Error('not used');
  }

  async update() {
    return null;
  }
}

describe('EventService', () => {
  it('lists upcoming events from the injected clock time', async () => {
    const repository = new StubEventRepository();

    await new EventService(repository, () => NOW).listUpcoming();

    expect(repository.searches).toEqual([{ startsFrom: NOW }]);
  });

  it('converts search prices to cents and keeps an explicit start date', async () => {
    const repository = new StubEventRepository();
    const from = new Date('2020-01-01T00:00:00Z');

    await new EventService(repository, () => NOW).search({ from, minPrice: 10.5, maxPrice: 20 });

    expect(repository.searches[0]).toMatchObject({
      startsFrom: from,
      minPriceCents: 1050,
      maxPriceCents: 2000,
    });
  });

  it('reports how many more seats can be added when the limit would be exceeded', async () => {
    const service = new EventService(
      new StubEventRepository({ result: 'SEAT_LIMIT_EXCEEDED', seatsAvailable: 999_000 }),
    );

    await expect(service.addSeats('event-1', 5_000)).rejects.toMatchObject({
      status: 409,
      code: 'SEAT_LIMIT_EXCEEDED',
      message: 'An event can have at most 1000000 seats available; 1000 more can be added',
    });
  });

  it('pluralises the confirmed-bookings message when deletion is refused', async () => {
    const service = new EventService(
      new StubEventRepository(undefined, {
        result: 'HAS_CONFIRMED_BOOKINGS',
        confirmedBookings: 3,
      }),
    );

    await expect(service.delete('event-1')).rejects.toMatchObject({
      status: 409,
      code: 'EVENT_HAS_BOOKINGS',
      message: 'This event has 3 confirmed bookings; cancel them before deleting the event',
    });
  });

  it('returns 404 when updating an event that does not exist', async () => {
    const service = new EventService(new StubEventRepository());

    await expect(service.update('missing', { name: 'x' })).rejects.toMatchObject({
      status: 404,
      code: 'EVENT_NOT_FOUND',
    });
  });
});
