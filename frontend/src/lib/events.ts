import type { EventItem } from './types';

export type Unavailable = 'SOLD_OUT' | 'STARTED';

/** Whether an event can be booked right now; mirrors the API's own rules. */
export function availability(
  event: EventItem,
  now: Date = new Date(),
): { bookable: boolean; reason: Unavailable | null } {
  // Checked first: a started event stays unbookable even if seats free up.
  if (new Date(event.startsAt).getTime() <= now.getTime()) {
    return { bookable: false, reason: 'STARTED' };
  }
  if (event.seatsAvailable <= 0) return { bookable: false, reason: 'SOLD_OUT' };
  return { bookable: true, reason: null };
}

/** Search form values, kept as the raw strings the inputs produce. */
export interface SearchFilters {
  name: string;
  venue: string;
  category: string;
  /** yyyy-mm-dd from a date input, in the user's local time. */
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

export const emptyFilters: SearchFilters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

/** Start (or end) of a local calendar day as an ISO 8601 instant. */
function localDayBoundary(date: string, end: boolean): string {
  const [year, month, day] = date.split('-').map(Number);
  return end
    ? new Date(year, month - 1, day, 23, 59, 59, 999).toISOString()
    : new Date(year, month - 1, day).toISOString();
}

/**
 * Query string for GET /api/events/search, or '' when no filter is set.
 * The API needs date-times with a timezone; a date picked here means the
 * whole of that day where the user is.
 */
export function buildSearchQuery(filters: SearchFilters): string {
  const params = new URLSearchParams();
  const add = (key: string, value: string) => {
    if (value.trim()) params.set(key, value.trim());
  };
  add('name', filters.name);
  add('venue', filters.venue);
  add('category', filters.category);
  if (filters.from) params.set('from', localDayBoundary(filters.from, false));
  if (filters.to) params.set('to', localDayBoundary(filters.to, true));
  add('minPrice', filters.minPrice);
  add('maxPrice', filters.maxPrice);
  return params.toString();
}

/** Client-side checks for ranges the API would reject anyway. */
export function validateFilters(
  filters: SearchFilters,
): Partial<Record<keyof SearchFilters, string>> {
  const errors: Partial<Record<keyof SearchFilters, string>> = {};
  const min = filters.minPrice === '' ? null : Number(filters.minPrice);
  const max = filters.maxPrice === '' ? null : Number(filters.maxPrice);
  if (min !== null && (Number.isNaN(min) || min < 0))
    errors.minPrice = 'Enter a price of 0 or more';
  if (max !== null && (Number.isNaN(max) || max < 0))
    errors.maxPrice = 'Enter a price of 0 or more';
  if (min !== null && max !== null && !errors.minPrice && !errors.maxPrice && max < min) {
    errors.maxPrice = "Max price can't be below the min price";
  }
  if (filters.from && filters.to && filters.to < filters.from) {
    errors.to = "End date can't be before the start date";
  }
  return errors;
}
