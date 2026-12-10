import { toEventResponse, type EventResponse } from '../domain/event';
import { toCents } from '../domain/money';
import type { EventRepository } from '../repositories/eventRepository';
import type { CreateEventInput } from '../validation/eventSchemas';

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async create({ price, ...details }: CreateEventInput): Promise<EventResponse> {
    const event = await this.events.create({ ...details, priceCents: toCents(price) });
    return toEventResponse(event);
  }
}
