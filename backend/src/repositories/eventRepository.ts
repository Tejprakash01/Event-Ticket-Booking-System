import type { EventCategory, EventRecord } from '../domain/event';
import type { PrismaClient } from '../generated/prisma/client';
import { guardUnique } from './errors';

export interface NewEvent {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  priceCents: number;
  seatsAvailable: number;
}

/** Persistence boundary for events; services depend on this, not on Prisma. */
export interface EventRepository {
  /** @throws UniqueConstraintError when the code is already in use. */
  create(event: NewEvent): Promise<EventRecord>;
  /** Events starting after `now`, soonest first. */
  listUpcoming(now: Date): Promise<EventRecord[]>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly db: PrismaClient) {}

  create(event: NewEvent): Promise<EventRecord> {
    return guardUnique(['code'], () => this.db.event.create({ data: event }));
  }

  listUpcoming(now: Date): Promise<EventRecord[]> {
    return this.db.event.findMany({
      where: { startsAt: { gt: now } },
      orderBy: [{ startsAt: 'asc' }, { name: 'asc' }],
    });
  }
}
