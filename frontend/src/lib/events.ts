import type { EventItem } from './types';

export interface SearchFilters {
  name: string;
  venue: string;
  category: string;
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

export function availability(
  _event: EventItem,
  _now: Date,
): { bookable: boolean; reason: 'SOLD_OUT' | 'STARTED' | null } {
  throw new Error('not implemented');
}

export function buildSearchQuery(_filters: SearchFilters): string {
  return 'not-implemented';
}
