import { z } from 'zod';
import { EVENT_CATEGORIES, MAX_SEATS } from '../domain/event';
import { positiveSeatCount } from './seatCount';

/** Upper bound keeps cent values well inside Postgres' 32-bit integer columns. */
const MAX_PRICE = 1_000_000;
const MAX_TEXT_LENGTH = 120;

const requiredText = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(MAX_TEXT_LENGTH, `${label} must be at most ${MAX_TEXT_LENGTH} characters`);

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
const isoDateTime = (label: string) =>
  z.iso
    .datetime({ offset: true, error: `${label} must be an ISO 8601 date-time with timezone` })
    .transform((value) => new Date(value));

const startsAt = isoDateTime('Start time').refine(
  (date) => date.getTime() > Date.now(),
  'Start time must be in the future',
);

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

/** Fields an admin may set when creating or editing an event. */
const eventDetails = {
  code: eventCode,
  name: requiredText('Name'),
  venue: requiredText('Venue'),
  category,
  startsAt,
  price,
};

export const createEventSchema = z.object({ ...eventDetails, seatsAvailable: seats });
export type CreateEventInput = z.infer<typeof createEventSchema>;

/**
 * Partial update of event details. Seat counts are deliberately excluded:
 * overwriting them would race with concurrent bookings, so they only change
 * through bookings, cancellations and the add-seats endpoint.
 */
export const updateEventSchema = z
  .object({
    ...z.object(eventDetails).partial().shape,
    seatsAvailable: z
      .never({ error: 'Seats cannot be set directly; use POST /api/events/:id/add-seats' })
      .optional(),
  })
  .refine(
    (changes) => Object.values(changes).some((value) => value !== undefined),
    'Provide at least one field to update',
  );

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const addSeatsSchema = z.object({ seats: positiveSeatCount('Seats') });

/** Query strings arrive as text; treat `?name=` the same as no filter. */
const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalFilter = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess(blankToUndefined, schema.optional());

const priceFilter = (label: string) =>
  z.coerce.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`);

export const searchEventsSchema = z
  .object({
    name: optionalFilter(z.string().trim().max(MAX_TEXT_LENGTH)),
    venue: optionalFilter(z.string().trim().max(MAX_TEXT_LENGTH)),
    category: optionalFilter(category),
    from: optionalFilter(isoDateTime('"from"')),
    to: optionalFilter(isoDateTime('"to"')),
    minPrice: optionalFilter(priceFilter('"minPrice"')),
    maxPrice: optionalFilter(priceFilter('"maxPrice"')),
  })
  .superRefine((query, ctx) => {
    if (query.from && query.to && query.to < query.from) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: '"to" must not be before "from"' });
    }
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.maxPrice < query.minPrice
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: '"maxPrice" must not be less than "minPrice"',
      });
    }
  });

export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
