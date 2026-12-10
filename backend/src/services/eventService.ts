import { toEventResponse, type EventResponse } from '../domain/event';
import { toCents } from '../domain/money';
import { ConflictError } from '../errors/AppError';
import { UniqueConstraintError } from '../repositories/errors';
import type { EventRepository } from '../repositories/eventRepository';
import type { CreateEventInput } from '../validation/eventSchemas';

/** Source of the current time; injectable so time-based rules are testable. */
export type Clock = () => Date;

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly now: Clock = () => new Date(),
  ) {}

  async listUpcoming(): Promise<EventResponse[]> {
    const events = await this.events.listUpcoming(this.now());
    return events.map(toEventResponse);
  }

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
