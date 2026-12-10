import { fromCents } from './money';

export const EVENT_CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE', 'OTHER'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/** An event as stored. */
export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  priceCents: number;
  seatsAvailable: number;
}

/** An event as the API returns it: price as a decimal amount, time as ISO 8601. */
export interface EventResponse {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}

export function toEventResponse(event: EventRecord): EventResponse {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    price: fromCents(event.priceCents),
    seatsAvailable: event.seatsAvailable,
  };
}
