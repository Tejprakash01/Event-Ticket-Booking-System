import type { EventCategory, EventRecord } from '../domain/event';
import type { PrismaClient } from '../generated/prisma/client';
import { isPrismaUniqueViolation, UniqueConstraintError } from './errors';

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
}

export class PrismaEventRepository implements EventRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(event: NewEvent): Promise<EventRecord> {
    try {
      return await this.db.event.create({ data: event });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) throw new UniqueConstraintError(['code']);
      throw error;
    }
  }
}
