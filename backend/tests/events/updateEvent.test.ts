import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createAdmin, createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { daysFromNow, insertEvent } from '../helpers/events';

const app = createApp();
let admin: TestUser;

beforeEach(async () => {
  await resetDatabase();
  admin = await createAdmin();
});
afterAll(disconnectDatabase);

const updateEvent = (id: string, body: object, user: TestUser = admin) =>
  request(app).put(`/api/events/${id}`).set(user.auth).send(body);

describe('PUT /api/events/:id', () => {
  it('updates only the given fields and returns the updated event', async () => {
    const event = await insertEvent({ code: 'ORIG', name: 'Original', venue: 'Old Hall' });
    const newStart = daysFromNow(45).toISOString();

    const response = await updateEvent(event.id, {
      name: 'Renamed',
      startsAt: newStart,
      price: 75.5,
    });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      id: event.id,
      code: 'ORIG',
      name: 'Renamed',
      venue: 'Old Hall',
      startsAt: newStart,
      price: 75.5,
      seatsAvailable: event.seatsAvailable,
    });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.priceCents).toBe(7550);
  });

  it('allows an event to keep its own code', async () => {
    const event = await insertEvent({ code: 'KEEP-ME' });

    const response = await updateEvent(event.id, { code: 'keep-me', name: 'Same code' });

    expect(response.status).toBe(200);
    expect(response.body.event.code).toBe('KEEP-ME');
  });

  it("rejects changing the code to another event's code with 409, leaving the event unchanged", async () => {
    await insertEvent({ code: 'TAKEN' });
    const event = await insertEvent({ code: 'MINE', name: 'Mine' });

    const response = await updateEvent(event.id, { code: 'taken', name: 'Should not apply' });

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'EVENT_CODE_TAKEN',
      message: 'An event with code TAKEN already exists',
    });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored).toMatchObject({ code: 'MINE', name: 'Mine' });
  });

  it.each([
    ['an id that does not exist', '7d8f7f5e-5f4b-4a59-9a3e-1c8f3f0f0b1a'],
    ['a malformed id', 'not-a-uuid'],
  ])('returns 404 EVENT_NOT_FOUND for %s', async (_case, id) => {
    const response = await updateEvent(id, { name: 'Nobody home' });

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'EVENT_NOT_FOUND', message: 'Event not found' });
  });

  describe('validation', () => {
    it('rejects an empty update', async () => {
      const event = await insertEvent();

      const response = await updateEvent(event.id, {});

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual([
        { field: 'body', message: 'Provide at least one field to update' },
      ]);
    });

    it.each([
      ['price is negative', { price: -10 }, 'price'],
      ['startsAt is in the past', { startsAt: '2020-01-01T10:00:00Z' }, 'startsAt'],
      ['name is blank', { name: ' ' }, 'name'],
      ['category is unknown', { category: 'OPERA' }, 'category'],
    ])('rejects the update when %s', async (_case, body, field) => {
      const event = await insertEvent({ name: 'Untouched' });

      const response = await updateEvent(event.id, body);

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([{ field, message: expect.any(String) }]),
      );
      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(stored.name).toBe('Untouched');
    });

    it('refuses to overwrite seatsAvailable, pointing to the add-seats endpoint instead', async () => {
      const event = await insertEvent({ seatsAvailable: 10 });

      const response = await updateEvent(event.id, { seatsAvailable: 500 });

      expect(response.status).toBe(400);
      expect(response.body.error.details).toEqual([
        {
          field: 'seatsAvailable',
          message: 'Seats cannot be set directly; use POST /api/events/:id/add-seats',
        },
      ]);
      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(stored.seatsAvailable).toBe(10);
    });
  });

  it('forbids regular users from updating events', async () => {
    const event = await insertEvent({ name: 'Untouched' });
    const user = await createUser();

    const response = await updateEvent(event.id, { name: 'Hacked' }, user);

    expect(response.status).toBe(403);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.name).toBe('Untouched');
  });

  it('requires authentication', async () => {
    const event = await insertEvent();

    const response = await request(app).put(`/api/events/${event.id}`).send({ name: 'x' });

    expect(response.status).toBe(401);
  });
});
