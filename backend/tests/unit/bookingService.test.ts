import type { BookingRecord } from '../../src/domain/booking';
import type {
  BookingOutcome,
  BookingRepository,
  BookingRequest,
  CancellationOutcome,
  CancellationRequest,
} from '../../src/repositories/bookingRepository';
import { BookingService } from '../../src/services/bookingService';

const NOW = new Date('2030-06-01T12:00:00Z');

/** Repository stub that records requests and returns canned outcomes. */
class StubBookingRepository implements BookingRepository {
  bookRequests: BookingRequest[] = [];
  cancelRequests: CancellationRequest[] = [];
  constructor(
    private readonly bookOutcome: BookingOutcome = { result: 'EVENT_NOT_FOUND' },
    private readonly cancelOutcome: CancellationOutcome = { result: 'BOOKING_NOT_FOUND' },
  ) {}

  async book(request: BookingRequest) {
    this.bookRequests.push(request);
    return this.bookOutcome;
  }

  async cancel(request: CancellationRequest) {
    this.cancelRequests.push(request);
    return this.cancelOutcome;
  }

  async listForUser(): Promise<BookingRecord[]> {
    return [];
  }
}

const serviceWith = (repository: BookingRepository) => new BookingService(repository, () => NOW);

describe('BookingService', () => {
  it('passes the injected clock time to the repository when booking', async () => {
    const repository = new StubBookingRepository();

    await serviceWith(repository)
      .book('user-1', 'event-1', 2)
      .catch(() => undefined);

    expect(repository.bookRequests).toEqual([
      { userId: 'user-1', eventId: 'event-1', tickets: 2, now: NOW },
    ]);
  });

  it('passes the injected clock time to the repository when cancelling', async () => {
    const repository = new StubBookingRepository();

    await serviceWith(repository)
      .cancel('user-1', 'booking-1')
      .catch(() => undefined);

    expect(repository.cancelRequests).toEqual([
      { bookingId: 'booking-1', userId: 'user-1', now: NOW },
    ]);
  });

  it.each<[BookingOutcome, number, string]>([
    [{ result: 'EVENT_NOT_FOUND' }, 404, 'EVENT_NOT_FOUND'],
    [{ result: 'EVENT_ALREADY_STARTED' }, 409, 'EVENT_ALREADY_STARTED'],
    [{ result: 'NOT_ENOUGH_SEATS', seatsAvailable: 2 }, 409, 'NOT_ENOUGH_SEATS'],
  ])('maps booking outcome %j to %i %s', async (outcome, status, code) => {
    const service = serviceWith(new StubBookingRepository(outcome));

    await expect(service.book('user-1', 'event-1', 5)).rejects.toMatchObject({ status, code });
  });

  it.each<[CancellationOutcome, number, string]>([
    [{ result: 'BOOKING_NOT_FOUND' }, 404, 'BOOKING_NOT_FOUND'],
    [{ result: 'NOT_OWNER' }, 403, 'NOT_BOOKING_OWNER'],
    [{ result: 'ALREADY_CANCELLED' }, 409, 'BOOKING_ALREADY_CANCELLED'],
    [{ result: 'EVENT_ALREADY_STARTED' }, 409, 'EVENT_ALREADY_STARTED'],
  ])('maps cancellation outcome %j to %i %s', async (outcome, status, code) => {
    const service = serviceWith(new StubBookingRepository(undefined, outcome));

    await expect(service.cancel('user-1', 'booking-1')).rejects.toMatchObject({ status, code });
  });
});
