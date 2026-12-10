import { toBookingResponse, type BookingResponse } from '../domain/booking';
import { ConflictError, NotFoundError } from '../errors/AppError';
import type { BookingRepository } from '../repositories/bookingRepository';

export class BookingService {
  constructor(private readonly bookings: BookingRepository) {}

  /** Books `tickets` seats for the user; rejects when the event does not have enough left. */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingResponse> {
    const outcome = await this.bookings.book({ userId, eventId, tickets });

    switch (outcome.result) {
      case 'BOOKED':
        return toBookingResponse(outcome.booking);
      case 'EVENT_NOT_FOUND':
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      case 'NOT_ENOUGH_SEATS':
        throw new ConflictError('NOT_ENOUGH_SEATS', notEnoughSeatsMessage(outcome.seatsAvailable));
    }
  }
}

function notEnoughSeatsMessage(seatsAvailable: number): string {
  if (seatsAvailable === 0) return 'This event is sold out';
  return seatsAvailable === 1
    ? 'Only 1 seat is left for this event'
    : `Only ${seatsAvailable} seats are left for this event`;
}
