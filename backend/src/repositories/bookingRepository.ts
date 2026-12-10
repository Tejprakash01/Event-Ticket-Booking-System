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

export interface CancellationRequest {
  bookingId: string;
  userId: string;
  /** Bookings for events starting at or before this moment can no longer be cancelled. */
  now: Date;
}

/** What happened when trying to cancel; the service decides how to report failures. */
export type CancellationOutcome =
  | { result: 'CANCELLED'; booking: BookingRecord }
  | { result: 'BOOKING_NOT_FOUND' }
  | { result: 'NOT_OWNER' }
  | { result: 'ALREADY_CANCELLED' }
  | { result: 'EVENT_ALREADY_STARTED' };

/** Persistence boundary for bookings; services depend on this, not on Prisma. */
export interface BookingRepository {
  /** Takes seats from the event and records the booking, if enough seats are left. */
  book(request: BookingRequest): Promise<BookingOutcome>;
  /** Cancels the user's confirmed booking and returns its tickets to the event. */
  cancel(request: CancellationRequest): Promise<CancellationOutcome>;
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

  /**
   * Same pattern as booking: one conditional UPDATE flips CONFIRMED to
   * CANCELLED only if every rule holds (right owner, still confirmed, event
   * not started). Two simultaneous cancels serialise on the booking row and
   * the second matches nothing, so seats are returned exactly once.
   */
  cancel({ bookingId, userId, now }: CancellationRequest): Promise<CancellationOutcome> {
    return this.db.$transaction(async (tx): Promise<CancellationOutcome> => {
      const { count } = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: 'CONFIRMED',
          event: { is: { startsAt: { gt: now } } },
        },
        data: { status: 'CANCELLED', cancelledAt: now },
      });

      if (count === 0) {
        const booking = await tx.booking.findUnique({
          where: { id: bookingId },
          select: { userId: true, status: true },
        });
        // Ownership is checked first so other users learn nothing about the booking's state.
        if (!booking) return { result: 'BOOKING_NOT_FOUND' };
        if (booking.userId !== userId) return { result: 'NOT_OWNER' };
        if (booking.status === 'CANCELLED') return { result: 'ALREADY_CANCELLED' };
        return { result: 'EVENT_ALREADY_STARTED' };
      }

      const { eventId, tickets } = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { eventId: true, tickets: true },
      });
      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: { increment: tickets } },
      });
      const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        include: { event: true },
      });
      return { result: 'CANCELLED', booking };
    });
  }
}
