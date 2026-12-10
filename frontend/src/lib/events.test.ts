import { anEvent } from '../test/fixtures';
import { availability, buildSearchQuery, emptyFilters } from './events';

describe('availability', () => {
  const now = new Date('2026-06-01T12:00:00Z');

  it('is bookable with seats left before the start', () => {
    const event = anEvent({ startsAt: '2026-06-02T12:00:00Z', seatsAvailable: 3 });
    expect(availability(event, now)).toEqual({ bookable: true, reason: null });
  });

  it('is sold out with no seats left', () => {
    const event = anEvent({ startsAt: '2026-06-02T12:00:00Z', seatsAvailable: 0 });
    expect(availability(event, now)).toEqual({ bookable: false, reason: 'SOLD_OUT' });
  });

  it('cannot be booked once it has started, even with seats left', () => {
    expect(availability(anEvent({ startsAt: '2026-06-01T11:59:59Z' }), now)).toEqual({
      bookable: false,
      reason: 'STARTED',
    });
    // The start instant itself counts as started, matching the API.
    expect(availability(anEvent({ startsAt: '2026-06-01T12:00:00Z' }), now).reason).toBe('STARTED');
  });
});

describe('buildSearchQuery', () => {
  it('is empty when no filter is set, so the plain upcoming list is used', () => {
    expect(buildSearchQuery(emptyFilters)).toBe('');
    expect(buildSearchQuery({ ...emptyFilters, name: '   ' })).toBe('');
  });

  it('passes trimmed text, category and prices through', () => {
    const query = new URLSearchParams(
      buildSearchQuery({
        ...emptyFilters,
        name: ' rock ',
        venue: 'Arena',
        category: 'CONCERT',
        minPrice: '10',
        maxPrice: '99.5',
      }),
    );
    expect(Object.fromEntries(query)).toEqual({
      name: 'rock',
      venue: 'Arena',
      category: 'CONCERT',
      minPrice: '10',
      maxPrice: '99.5',
    });
  });

  it('turns the date range into whole local days with a timezone', () => {
    const query = new URLSearchParams(
      buildSearchQuery({ ...emptyFilters, from: '2026-07-01', to: '2026-07-03' }),
    );
    expect(query.get('from')).toBe(new Date(2026, 6, 1, 0, 0, 0, 0).toISOString());
    expect(query.get('to')).toBe(new Date(2026, 6, 3, 23, 59, 59, 999).toISOString());
  });
});
