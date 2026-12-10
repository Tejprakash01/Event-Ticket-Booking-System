import { toBookingResponse, type BookingResponse } from '../domain/booking';
import { NotFoundError } from '../errors/AppError';
import type { BookingRepository } from '../repositories/bookingRepository';

export class BookingService {
  constructor(private readonly bookings: BookingRepository) {}

  async book(userId: string, eventId: string, tickets: number): Promise<BookingResponse> {
    const booking = await this.bookings.book({ userId, eventId, tickets });
    if (!booking) throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    return toBookingResponse(booking);
  }
}
