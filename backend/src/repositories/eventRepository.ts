import type { EventCategory, EventRecord } from '../domain/event';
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

/** Persistence boundary for events; services depend on this, not on Prisma. */
export interface EventRepository {
  /** @throws UniqueConstraintError when the code is already in use. */
  create(event: NewEvent): Promise<EventRecord>;
  /**
   * @returns the updated event, or null if no event has this id.
   * @throws UniqueConstraintError when the new code is already in use.
   */
  update(id: string, changes: EventChanges): Promise<EventRecord | null>;
  /** @returns false if no event has this id. */
  delete(id: string): Promise<boolean>;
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

  async delete(id: string): Promise<boolean> {
    const deleted = await nullIfMissing(() => this.db.event.delete({ where: { id } }));
    return deleted !== null;
  }
}
