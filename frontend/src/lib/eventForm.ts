import type { EventCategory, EventItem } from './types';

/** Same limits as the API (backend/src/validation/eventSchemas.ts). */
const MAX_PRICE = 1_000_000;
const MAX_SEATS = 1_000_000;
const MAX_TEXT = 120;
const CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;

/** The event form's raw input values. `startsAt` is a local datetime-local value. */
export interface EventFormValues extends Record<string, string> {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: string;
  seatsAvailable: string;
}

export type EventFormErrors = Partial<Record<keyof EventFormValues, string>>;

export const blankEventForm: EventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seatsAvailable: '',
};

/** ISO instant → "yyyy-mm-ddThh:mm" in local time, for a datetime-local input. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function toFormValues(event: EventItem): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInput(event.startsAt),
    price: String(event.price),
    seatsAvailable: String(event.seatsAvailable),
  };
}

const hasAtMostTwoDecimals = (amount: number) =>
  Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;

function priceError(raw: string): string | undefined {
  if (raw.trim() === '') return 'Price is required';
  const price = Number(raw);
  if (!Number.isFinite(price)) return 'Price must be a number';
  if (price < 0) return 'Price cannot be negative';
  if (price > MAX_PRICE) return `Price must be at most ${MAX_PRICE}`;
  if (!hasAtMostTwoDecimals(price)) return 'Price can have at most 2 decimal places';
  return undefined;
}

function seatsError(raw: string): string | undefined {
  if (raw.trim() === '') return 'Seats are required';
  const seats = Number(raw);
  if (!Number.isFinite(seats)) return 'Seats must be a number';
  if (!Number.isInteger(seats)) return 'Seats must be a whole number';
  if (seats < 0) return 'Seats cannot be negative';
  if (seats > MAX_SEATS) return `Seats must be at most ${MAX_SEATS}`;
  return undefined;
}

function textError(label: string, raw: string): string | undefined {
  if (raw.trim() === '') return `${label} is required`;
  if (raw.trim().length > MAX_TEXT) return `${label} must be at most ${MAX_TEXT} characters`;
  return undefined;
}

function startsAtError(raw: string, now: Date): string | undefined {
  if (raw === '') return 'Choose when it starts';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return 'Enter a valid date and time';
  if (date.getTime() <= now.getTime()) return 'Start time must be in the future';
  return undefined;
}

/**
 * Validates the form. In edit mode seats are not part of the form, and the
 * start time only has to be in the future if it was changed.
 */
export function validateEventForm(
  values: EventFormValues,
  options: { mode: 'create' } | { mode: 'edit'; original: EventFormValues },
  now: Date = new Date(),
): EventFormErrors {
  const startsAtChanged =
    options.mode === 'create' || values.startsAt !== options.original.startsAt;
  const errors: EventFormErrors = {
    code: CODE_PATTERN.test(values.code.trim().toUpperCase())
      ? undefined
      : 'Event code must be 3-20 letters, digits or dashes',
    name: textError('Name', values.name),
    venue: textError('Venue', values.venue),
    category: values.category ? undefined : 'Choose a category',
    startsAt: startsAtChanged ? startsAtError(values.startsAt, now) : undefined,
    price: priceError(values.price),
    seatsAvailable: options.mode === 'create' ? seatsError(values.seatsAvailable) : undefined,
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

/** The API body for the fields an admin can set (everything but seats). */
function detailsBody(values: EventFormValues) {
  return {
    code: values.code.trim().toUpperCase(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category as EventCategory,
    startsAt: new Date(values.startsAt).toISOString(),
    price: Number(values.price),
  };
}

export function toCreateBody(values: EventFormValues) {
  return { ...detailsBody(values), seatsAvailable: Number(values.seatsAvailable) };
}

/** Only the fields that differ from the original, for a minimal PUT. */
export function toUpdateBody(values: EventFormValues, original: EventFormValues) {
  const next = detailsBody(values);
  const before = detailsBody(original);
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => before[key as keyof typeof before] !== value),
  ) as Partial<ReturnType<typeof detailsBody>>;
}
