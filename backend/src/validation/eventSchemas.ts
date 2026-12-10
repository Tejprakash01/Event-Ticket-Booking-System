import { z } from 'zod';
import { EVENT_CATEGORIES } from '../domain/event';

/** Upper bounds keep values well inside Postgres' 32-bit integer columns. */
const MAX_PRICE = 1_000_000;
const MAX_SEATS = 1_000_000;

const requiredText = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

const eventCode = z
  .string({ error: 'Event code is required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,20}$/, 'Event code must be 3-20 letters, digits or dashes');

const category = z
  .string({ error: 'Category is required' })
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(EVENT_CATEGORIES, { error: `Category must be one of ${EVENT_CATEGORIES.join(', ')}` }),
  );

// An explicit timezone is required: "19:00" alone is ambiguous for an event.
const startsAt = z.iso
  .datetime({ offset: true, error: 'Start time must be an ISO 8601 date-time with timezone' })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() > Date.now(), 'Start time must be in the future');

/** True when the amount has at most two decimal places (tolerating float noise). */
const hasAtMostTwoDecimals = (amount: number) =>
  Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;

const price = z
  .number({ error: 'Price must be a number' })
  .min(0, 'Price cannot be negative')
  .max(MAX_PRICE, `Price must be at most ${MAX_PRICE}`)
  .refine(hasAtMostTwoDecimals, 'Price can have at most 2 decimal places');

const seats = z
  .number({ error: 'Seats must be a number' })
  .int('Seats must be a whole number')
  .min(0, 'Seats cannot be negative')
  .max(MAX_SEATS, `Seats must be at most ${MAX_SEATS}`);

export const createEventSchema = z.object({
  code: eventCode,
  name: requiredText('Name', 120),
  venue: requiredText('Venue', 120),
  category,
  startsAt,
  price,
  seatsAvailable: seats,
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
