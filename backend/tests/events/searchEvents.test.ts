import request from 'supertest';
import { createApp } from '../../src/app';
import { createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { daysFromNow, insertEvent } from '../helpers/events';

const app = createApp();
let user: TestUser;

/** Searches and returns just the matching event codes, in response order. */
async function searchCodes(query: Record<string, string>): Promise<string[]> {
  const response = await request(app).get('/api/events/search').query(query).set(user.auth);
  expect(response.status).toBe(200);
  return response.body.events.map((event: { code: string }) => event.code);
}

beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
  await insertEvent({
    code: 'NEON',
    name: 'Neon Nights Live',
    venue: 'Harbour Arena',
    category: 'CONCERT',
    startsAt: daysFromNow(5),
    priceCents: 5000,
  });
  await insertEvent({
    code: 'SUMMIT',
    name: 'Tech Summit 2027',
    venue: 'Convention Centre',
    category: 'CONFERENCE',
    startsAt: daysFromNow(10),
    priceCents: 19900,
  });
  await insertEvent({
    code: 'DERBY',
    name: 'City Derby',
    venue: 'Harbour Stadium',
    category: 'SPORTS',
    startsAt: daysFromNow(15),
    priceCents: 3500,
  });
  await insertEvent({
    code: 'HAMLET',
    name: 'Hamlet',
    venue: 'Royal Theatre',
    category: 'THEATRE',
    startsAt: daysFromNow(20),
    priceCents: 8000,
  });
  await insertEvent({
    code: 'RETRO',
    name: 'Neon Retro Night',
    venue: 'Harbour Arena',
    category: 'CONCERT',
    startsAt: daysFromNow(-3),
    priceCents: 4000,
  });
});
afterAll(disconnectDatabase);

describe('GET /api/events/search', () => {
  it('returns all upcoming events, soonest first, when no filters are given', async () => {
    expect(await searchCodes({})).toEqual(['NEON', 'SUMMIT', 'DERBY', 'HAMLET']);
  });

  it('matches part of the name, ignoring case, and skips past events by default', async () => {
    expect(await searchCodes({ name: 'neon' })).toEqual(['NEON']);
  });

  it('matches part of the venue, ignoring case', async () => {
    expect(await searchCodes({ venue: 'HARBOUR' })).toEqual(['NEON', 'DERBY']);
  });

  it('filters by category, ignoring case', async () => {
    expect(await searchCodes({ category: 'sports' })).toEqual(['DERBY']);
  });

  it('filters by a date range', async () => {
    const from = daysFromNow(8).toISOString();
    const to = daysFromNow(16).toISOString();

    expect(await searchCodes({ from, to })).toEqual(['SUMMIT', 'DERBY']);
  });

  it('includes past events when the date range explicitly starts in the past', async () => {
    const from = daysFromNow(-5).toISOString();
    const to = daysFromNow(6).toISOString();

    expect(await searchCodes({ from, to })).toEqual(['RETRO', 'NEON']);
  });

  it('filters by an inclusive price range', async () => {
    expect(await searchCodes({ minPrice: '50', maxPrice: '80' })).toEqual(['NEON', 'HAMLET']);
  });

  it('combines filters', async () => {
    expect(await searchCodes({ venue: 'harbour', maxPrice: '40' })).toEqual(['DERBY']);
  });

  it('returns an empty list when nothing matches', async () => {
    expect(await searchCodes({ name: 'opera' })).toEqual([]);
  });

  it('requires authentication', async () => {
    const response = await request(app).get('/api/events/search');

    expect(response.status).toBe(401);
  });

  describe('invalid criteria', () => {
    it.each([
      ['category is unknown', { category: 'OPERA' }, 'category'],
      ['from is not a date', { from: 'yesterday' }, 'from'],
      ['minPrice is not a number', { minPrice: 'cheap' }, 'minPrice'],
      ['maxPrice is negative', { maxPrice: '-1' }, 'maxPrice'],
    ])('rejects the search when %s', async (_case, query, field) => {
      const response = await request(app).get('/api/events/search').query(query).set(user.auth);

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([{ field, message: expect.any(String) }]),
      );
    });

    it('rejects a date range that ends before it starts', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ from: daysFromNow(10).toISOString(), to: daysFromNow(5).toISOString() })
        .set(user.auth);

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual([
        { field: 'to', message: '"to" must not be before "from"' },
      ]);
    });

    it('rejects a price range whose minimum exceeds its maximum', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '100', maxPrice: '10' })
        .set(user.auth);

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual([
        { field: 'maxPrice', message: '"maxPrice" must not be less than "minPrice"' },
      ]);
    });
  });
});
