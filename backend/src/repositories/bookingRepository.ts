import type { BookingRecord } from '../domain/booking';
import type { PrismaClient } from '../generated/prisma/client';

export interface BookingRequest {
  userId: string;
  eventId: string;
  tickets: number;
}

/** What happened when trying to book; the service decides how to report failures. */
export type BookingOutcome =
  | { result: 'BOOKED'; booking: BookingRecord }
  | { result: 'EVENT_NOT_FOUND' }
  | { result: 'NOT_ENOUGH_SEATS'; seatsAvailable: number };

/** Persistence boundary for bookings; services depend on this, not on Prisma. */
export interface BookingRepository {
  /** Takes seats from the event and records the booking, if enough seats are left. */
  book(request: BookingRequest): Promise<BookingOutcome>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly db: PrismaClient) {}

  book({ userId, eventId, tickets }: BookingRequest): Promise<BookingOutcome> {
    return this.db.$transaction(async (tx): Promise<BookingOutcome> => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) return { result: 'EVENT_NOT_FOUND' };
      if (event.seatsAvailable < tickets) {
        return { result: 'NOT_ENOUGH_SEATS', seatsAvailable: event.seatsAvailable };
      }

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } },
      });
      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPriceCents: event.priceCents,
          totalPriceCents: BigInt(event.priceCents) * BigInt(tickets),
        },
        include: { event: true },
      });
      return { result: 'BOOKED', booking };
    });
  }
}
