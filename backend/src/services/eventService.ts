import { systemClock, type Clock } from '../domain/clock';
import { MAX_SEATS, toEventResponse, type EventResponse } from '../domain/event';
import { toCents } from '../domain/money';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { UniqueConstraintError } from '../repositories/errors';
import type { EventChanges, EventRepository } from '../repositories/eventRepository';
import type {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validation/eventSchemas';

export class EventService {
  constructor(
    private readonly events: EventRepository,
    private readonly now: Clock = systemClock,
  ) {}

  /** Upcoming events are simply a search with no filters. */
  listUpcoming(): Promise<EventResponse[]> {
    return this.search({});
  }

  /** Without an explicit `from`, searches only cover events that have not started. */
  async search(query: SearchEventsQuery): Promise<EventResponse[]> {
    const events = await this.events.search({
      nameContains: query.name,
      venueContains: query.venue,
      category: query.category,
      startsFrom: query.from ?? this.now(),
      startsTo: query.to,
      minPriceCents: query.minPrice === undefined ? undefined : toCents(query.minPrice),
      maxPriceCents: query.maxPrice === undefined ? undefined : toCents(query.maxPrice),
    });
    return events.map(toEventResponse);
  }

  async create({ price, ...details }: CreateEventInput): Promise<EventResponse> {
    const event = await this.rejectingDuplicateCode(details.code, () =>
      this.events.create({ ...details, priceCents: toCents(price) }),
    );
    return toEventResponse(event);
  }

  async update(
    id: string,
    // seatsAvailable is typed `never` by the schema; it is only destructured away here.
    { price, seatsAvailable: _seats, ...details }: UpdateEventInput,
  ): Promise<EventResponse> {
    const changes: EventChanges = {
      ...details,
      ...(price !== undefined && { priceCents: toCents(price) }),
    };
    const event = await this.rejectingDuplicateCode(details.code, () =>
      this.events.update(id, changes),
    );
    if (!event) throw eventNotFound();
    return toEventResponse(event);
  }

  async addSeats(id: string, seats: number): Promise<EventResponse> {
    const outcome = await this.events.addSeats(id, seats);

    switch (outcome.result) {
      case 'SEATS_ADDED':
        return toEventResponse(outcome.event);
      case 'EVENT_NOT_FOUND':
        throw eventNotFound();
      case 'SEAT_LIMIT_EXCEEDED':
        throw new ConflictError(
          'SEAT_LIMIT_EXCEEDED',
          `An event can have at most ${MAX_SEATS} seats available; ` +
            `${MAX_SEATS - outcome.seatsAvailable} more can be added`,
        );
    }
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.events.delete(id);
    if (!deleted) throw eventNotFound();
  }

  /** Runs a write that may set an event code, turning a clash into a clear 409. */
  private async rejectingDuplicateCode<T>(
    code: string | undefined,
    write: () => Promise<T>,
  ): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('EVENT_CODE_TAKEN', `An event with code ${code} already exists`);
      }
      throw error;
    }
  }
}

function eventNotFound(): NotFoundError {
  return new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
}
