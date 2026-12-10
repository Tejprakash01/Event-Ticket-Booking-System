import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createAdmin, createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { eventPayload } from '../helpers/events';

const app = createApp();
let admin: TestUser;

beforeEach(async () => {
  await resetDatabase();
  admin = await createAdmin();
});
afterAll(disconnectDatabase);

describe('POST /api/events', () => {
  it('lets an admin create an event and returns it with a generated id', async () => {
    const payload = eventPayload({ code: 'ROCK-2027', price: 49.99, seatsAvailable: 250 });

    const response = await request(app).post('/api/events').set(admin.auth).send(payload);

    expect(response.status).toBe(201);
    expect(response.body.event).toEqual({
      id: expect.any(String),
      code: 'ROCK-2027',
      name: payload.name,
      venue: payload.venue,
      category: 'CONCERT',
      startsAt: payload.startsAt,
      price: 49.99,
      seatsAvailable: 250,
    });
  });

  it('stores the price as exact integer cents', async () => {
    await request(app)
      .post('/api/events')
      .set(admin.auth)
      .send(eventPayload({ code: 'CENTS-1', price: 19.99 }));

    const stored = await prisma.event.findUniqueOrThrow({ where: { code: 'CENTS-1' } });
    expect(stored.priceCents).toBe(1999);
  });

  it('normalises the event code to upper case', async () => {
    const response = await request(app)
      .post('/api/events')
      .set(admin.auth)
      .send(eventPayload({ code: '  jazz-night ' }));

    expect(response.status).toBe(201);
    expect(response.body.event.code).toBe('JAZZ-NIGHT');
  });

  it('forbids regular users from creating events', async () => {
    const user = await createUser();

    const response = await request(app).post('/api/events').set(user.auth).send(eventPayload());

    expect(response.status).toBe(403);
    expect(await prisma.event.count()).toBe(0);
  });

  it('requires authentication', async () => {
    const response = await request(app).post('/api/events').send(eventPayload());

    expect(response.status).toBe(401);
  });

  describe('validation', () => {
    it.each([
      ['code is missing', { code: undefined }, 'code'],
      ['code has characters other than letters, digits and dashes', { code: 'ROCK 2027!' }, 'code'],
      ['code is shorter than 3 characters', { code: 'AB' }, 'code'],
      ['name is blank', { name: '  ' }, 'name'],
      ['name is longer than 120 characters', { name: 'x'.repeat(121) }, 'name'],
      ['venue is missing', { venue: undefined }, 'venue'],
      ['category is unknown', { category: 'OPERA' }, 'category'],
      ['startsAt is missing', { startsAt: undefined }, 'startsAt'],
      ['startsAt is not a date', { startsAt: 'next friday' }, 'startsAt'],
      ['startsAt has no timezone', { startsAt: '2030-01-01T19:00:00' }, 'startsAt'],
      ['startsAt is in the past', { startsAt: '2020-01-01T19:00:00Z' }, 'startsAt'],
      ['price is negative', { price: -1 }, 'price'],
      ['price has more than 2 decimal places', { price: 10.999 }, 'price'],
      ['price is a string', { price: '49.99' }, 'price'],
      ['seatsAvailable is negative', { seatsAvailable: -5 }, 'seatsAvailable'],
      ['seatsAvailable is not a whole number', { seatsAvailable: 10.5 }, 'seatsAvailable'],
    ])('rejects the event when %s', async (_case, override, field) => {
      const response = await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload(override));

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([{ field, message: expect.any(String) }]),
      );
      expect(await prisma.event.count()).toBe(0);
    });

    it('accepts the category in any letter case', async () => {
      const response = await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ category: 'theatre' }));

      expect(response.status).toBe(201);
      expect(response.body.event.category).toBe('THEATRE');
    });

    it('allows free events and events that start with no seats', async () => {
      const response = await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ price: 0, seatsAvailable: 0 }));

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({ price: 0, seatsAvailable: 0 });
    });
  });

  describe('unique event code', () => {
    it('rejects a code that already exists with 409 EVENT_CODE_TAKEN', async () => {
      await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ code: 'ROCK-2027' }));

      const response = await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ code: 'ROCK-2027', name: 'A different event' }));

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'EVENT_CODE_TAKEN',
        message: 'An event with code ROCK-2027 already exists',
      });
      expect(await prisma.event.count()).toBe(1);
    });

    it('treats codes that differ only in letter case as the same code', async () => {
      await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ code: 'ROCK-2027' }));

      const response = await request(app)
        .post('/api/events')
        .set(admin.auth)
        .send(eventPayload({ code: 'rock-2027' }));

      expect(response.status).toBe(409);
    });
  });
});
