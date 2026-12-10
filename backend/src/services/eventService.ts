import { toEventResponse, type EventResponse } from '../domain/event';
import { toCents } from '../domain/money';
import { ConflictError } from '../errors/AppError';
import { UniqueConstraintError } from '../repositories/errors';
import type { EventRepository } from '../repositories/eventRepository';
import type { CreateEventInput } from '../validation/eventSchemas';

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async create({ price, ...details }: CreateEventInput): Promise<EventResponse> {
    try {
      const event = await this.events.create({ ...details, priceCents: toCents(price) });
      return toEventResponse(event);
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError(
          'EVENT_CODE_TAKEN',
          `An event with code ${details.code} already exists`,
        );
      }
      throw error;
    }
  }
}
