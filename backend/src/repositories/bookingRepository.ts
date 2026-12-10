import type { BookingRecord } from '../domain/booking';
import type { PrismaClient } from '../generated/prisma/client';

export interface BookingRequest {
  userId: string;
  eventId: string;
  tickets: number;
}

/** Persistence boundary for bookings; services depend on this, not on Prisma. */
export interface BookingRepository {
  /** Takes seats from the event and records the booking. Null if the event does not exist. */
  book(request: BookingRequest): Promise<BookingRecord | null>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly db: PrismaClient) {}

  book({ userId, eventId, tickets }: BookingRequest): Promise<BookingRecord | null> {
    return this.db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) return null;

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { decrement: tickets } },
      });
      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          unitPriceCents: event.priceCents,
          totalPriceCents: BigInt(event.priceCents) * BigInt(tickets),
        },
        include: { event: true },
      });
    });
  }
}
