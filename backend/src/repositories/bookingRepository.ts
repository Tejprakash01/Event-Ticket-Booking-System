import type { BookingRecord } from '../domain/booking';
import type { PrismaClient } from '../generated/prisma/client';

export interface BookingRequest {
  userId: string;
  eventId: string;
  tickets: number;
  /** Events starting at or before this moment can no longer be booked. */
  now: Date;
}

/** What happened when trying to book; the service decides how to report failures. */
export type BookingOutcome =
  | { result: 'BOOKED'; booking: BookingRecord }
  | { result: 'EVENT_NOT_FOUND' }
  | { result: 'EVENT_ALREADY_STARTED' }
  | { result: 'NOT_ENOUGH_SEATS'; seatsAvailable: number };

/** Persistence boundary for bookings; services depend on this, not on Prisma. */
export interface BookingRepository {
  /** Takes seats from the event and records the booking, if enough seats are left. */
  book(request: BookingRequest): Promise<BookingOutcome>;
  /** All of a user's bookings with their events, newest first. */
  listForUser(userId: string): Promise<BookingRecord[]>;
}

export class PrismaBookingRepository implements BookingRepository {
  constructor(private readonly db: PrismaClient) {}

  /**
   * Seats are taken with a single conditional UPDATE
   * (`... SET seats = seats - n WHERE id = ? AND starts_at > now AND seats >= n`). Postgres
   * re-checks the WHERE clause after waiting for the row lock, so concurrent
   * bookings are serialised on the event row and can never oversell. Reading
   * first and writing afterwards would let simultaneous requests all pass the
   * check. Only when nothing was updated do we look up why.
   */
  book({ userId, eventId, tickets, now }: BookingRequest): Promise<BookingOutcome> {
    return this.db.$transaction(async (tx): Promise<BookingOutcome> => {
      const { count } = await tx.event.updateMany({
        where: { id: eventId, startsAt: { gt: now }, seatsAvailable: { gte: tickets } },
        data: { seatsAvailable: { decrement: tickets } },
      });

      if (count === 0) {
        const event = await tx.event.findUnique({
          where: { id: eventId },
          select: { seatsAvailable: true, startsAt: true },
        });
        if (!event) return { result: 'EVENT_NOT_FOUND' };
        if (event.startsAt <= now) return { result: 'EVENT_ALREADY_STARTED' };
        return { result: 'NOT_ENOUGH_SEATS', seatsAvailable: event.seatsAvailable };
      }

      // We hold the row lock now, so this price is the one in force for this booking.
      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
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

  listForUser(userId: string): Promise<BookingRecord[]> {
    return this.db.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: [{ bookedAt: 'desc' }, { id: 'asc' }],
    });
  }
}
