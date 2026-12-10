import { systemClock, type Clock } from '../domain/clock';
import { toBookingResponse, type BookingResponse } from '../domain/booking';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/AppError';
import type { BookingRepository } from '../repositories/bookingRepository';

export class BookingService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly now: Clock = systemClock,
  ) {}

  async listForUser(userId: string): Promise<BookingResponse[]> {
    const bookings = await this.bookings.listForUser(userId);
    return bookings.map(toBookingResponse);
  }

  /** Books `tickets` seats for the user, if the event has not started and has enough left. */
  async book(userId: string, eventId: string, tickets: number): Promise<BookingResponse> {
    const outcome = await this.bookings.book({ userId, eventId, tickets, now: this.now() });

    switch (outcome.result) {
      case 'BOOKED':
        return toBookingResponse(outcome.booking);
      case 'EVENT_NOT_FOUND':
        throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
      case 'EVENT_ALREADY_STARTED':
        throw new ConflictError(
          'EVENT_ALREADY_STARTED',
          'This event has already started and can no longer be booked',
        );
      case 'NOT_ENOUGH_SEATS':
        throw new ConflictError('NOT_ENOUGH_SEATS', notEnoughSeatsMessage(outcome.seatsAvailable));
    }
  }

  /** Cancels a booking: only its owner may, only once, and only before the event starts. */
  async cancel(userId: string, bookingId: string): Promise<BookingResponse> {
    const outcome = await this.bookings.cancel({ bookingId, userId, now: this.now() });

    switch (outcome.result) {
      case 'CANCELLED':
        return toBookingResponse(outcome.booking);
      case 'BOOKING_NOT_FOUND':
        throw new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
      case 'NOT_OWNER':
        throw new ForbiddenError(
          'Only the person who made this booking can cancel it',
          'NOT_BOOKING_OWNER',
        );
      case 'ALREADY_CANCELLED':
        throw new ConflictError(
          'BOOKING_ALREADY_CANCELLED',
          'This booking has already been cancelled',
        );
      case 'EVENT_ALREADY_STARTED':
        throw new ConflictError(
          'EVENT_ALREADY_STARTED',
          'Bookings cannot be cancelled once the event has started',
        );
    }
  }
}

function notEnoughSeatsMessage(seatsAvailable: number): string {
  if (seatsAvailable === 0) return 'This event is sold out';
  return seatsAvailable === 1
    ? 'Only 1 seat is left for this event'
    : `Only ${seatsAvailable} seats are left for this event`;
}
