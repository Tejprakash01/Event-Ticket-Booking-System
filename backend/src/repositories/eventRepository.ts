import type { EventCategory, EventRecord } from '../domain/event';
import type { PrismaClient } from '../generated/prisma/client';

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
  create(event: NewEvent): Promise<EventRecord>;
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly db: PrismaClient) {}

  create(event: NewEvent): Promise<EventRecord> {
    return this.db.event.create({ data: event });
  }
}
