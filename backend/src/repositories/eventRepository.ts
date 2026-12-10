import { MAX_SEATS, type EventCategory, type EventRecord } from '../domain/event';
import type { PrismaClient } from '../generated/prisma/client';
import { guardUnique, nullIfMissing } from './errors';

export interface NewEvent {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  priceCents: number;
  seatsAvailable: number;
}

/** Editable event details. Seats are excluded: they change only through seat operations. */
export type EventChanges = Partial<Omit<NewEvent, 'seatsAvailable'>>;

/** Filters for event searches; every field is optional except the start bound. */
export interface EventSearchCriteria {
  nameContains?: string;
  venueContains?: string;
  category?: EventCategory;
  startsFrom: Date;
  startsTo?: Date;
  minPriceCents?: number;
  maxPriceCents?: number;
}

/** What happened when trying to add seats; the service decides how to report failures. */
export type AddSeatsOutcome =
  | { result: 'SEATS_ADDED'; event: EventRecord }
  | { result: 'EVENT_NOT_FOUND' }
  | { result: 'SEAT_LIMIT_EXCEEDED'; seatsAvailable: number };

export type DeleteEventOutcome =
  | { result: 'DELETED' }
  | { result: 'EVENT_NOT_FOUND' }
  | { result: 'HAS_CONFIRMED_BOOKINGS'; confirmedBookings: number };

/** Persistence boundary for events; services depend on this, not on Prisma. */
export interface EventRepository {
  /** @throws UniqueConstraintError when the code is already in use. */
  create(event: NewEvent): Promise<EventRecord>;
  /**
   * @returns the updated event, or null if no event has this id.
   * @throws UniqueConstraintError when the new code is already in use.
   */
  update(id: string, changes: EventChanges): Promise<EventRecord | null>;
  /** Atomically adds seats, as long as the total stays within MAX_SEATS. */
  addSeats(id: string, seats: number): Promise<AddSeatsOutcome>;
  /** Deletes the event (and its cancelled bookings) unless it has confirmed bookings. */
  delete(id: string): Promise<DeleteEventOutcome>;
  /** Events matching all given criteria, soonest first. Text matches ignore case. */
  search(criteria: EventSearchCriteria): Promise<EventRecord[]>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly db: PrismaClient) {}

  create(event: NewEvent): Promise<EventRecord> {
    return guardUnique(['code'], () => this.db.event.create({ data: event }));
  }

  search(criteria: EventSearchCriteria): Promise<EventRecord[]> {
    // Prisma ignores filters whose value is undefined, so absent criteria simply drop out.
    return this.db.event.findMany({
      where: {
        name: criteria.nameContains
          ? { contains: criteria.nameContains, mode: 'insensitive' }
          : undefined,
        venue: criteria.venueContains
          ? { contains: criteria.venueContains, mode: 'insensitive' }
          : undefined,
        category: criteria.category,
        startsAt: { gte: criteria.startsFrom, lte: criteria.startsTo },
        priceCents: { gte: criteria.minPriceCents, lte: criteria.maxPriceCents },
      },
      orderBy: [{ startsAt: 'asc' }, { name: 'asc' }],
    });
  }

  update(id: string, changes: EventChanges): Promise<EventRecord | null> {
    return nullIfMissing(() =>
      guardUnique(['code'], () => this.db.event.update({ where: { id }, data: changes })),
    );
  }

  /**
   * Locks the event row first (SELECT ... FOR UPDATE). Booking takes the same
   * row lock when it decrements seats, so no booking can slip in between
   * counting confirmed bookings and deleting. Cancelled bookings go with the
   * event via ON DELETE CASCADE.
   */
  delete(id: string): Promise<DeleteEventOutcome> {
    return this.db.$transaction(async (tx): Promise<DeleteEventOutcome> => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "events" WHERE id = ${id} FOR UPDATE`;
      if (locked.length === 0) return { result: 'EVENT_NOT_FOUND' };

      const confirmedBookings = await tx.booking.count({
        where: { eventId: id, status: 'CONFIRMED' },
      });
      if (confirmedBookings > 0) return { result: 'HAS_CONFIRMED_BOOKINGS', confirmedBookings };

      await tx.event.delete({ where: { id } });
      return { result: 'DELETED' };
    });
  }

  /**
   * A relative increment (`seats = seats + n`) rather than read-modify-write,
   * so it composes safely with concurrent bookings that decrement the same row.
   */
  addSeats(id: string, seats: number): Promise<AddSeatsOutcome> {
    return this.db.$transaction(async (tx): Promise<AddSeatsOutcome> => {
      const { count } = await tx.event.updateMany({
        where: { id, seatsAvailable: { lte: MAX_SEATS - seats } },
        data: { seatsAvailable: { increment: seats } },
      });
      const event = await tx.event.findUnique({ where: { id } });

      if (!event) return { result: 'EVENT_NOT_FOUND' };
      if (count === 0)
        return { result: 'SEAT_LIMIT_EXCEEDED', seatsAvailable: event.seatsAvailable };
      return { result: 'SEATS_ADDED', event };
    });
  }
}
