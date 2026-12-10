import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createAdmin, createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/events';

const app = createApp();
let admin: TestUser;

beforeEach(async () => {
  await resetDatabase();
  admin = await createAdmin();
});
afterAll(disconnectDatabase);

const addSeats = (eventId: string, body: unknown, as: TestUser = admin) =>
  request(app)
    .post(`/api/events/${eventId}/add-seats`)
    .set(as.auth)
    .send(body as object);

const seatsLeft = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats to the event and returns the updated event', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(event.id, { seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ id: event.id, seatsAvailable: 60 });
    expect(await seatsLeft(event.id)).toBe(60);
  });

  it('makes a sold-out event bookable again', async () => {
    const event = await insertEvent({ seatsAvailable: 0 });
    const user = await createUser();
    await addSeats(event.id, { seats: 2 });

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(user.auth)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
  });

  it.each([
    ['zero seats', { seats: 0 }],
    ['a negative number', { seats: -5 }],
    ['a decimal number', { seats: 2.5 }],
    ['a numeric string', { seats: '50' }],
    ['a missing seats field', {}],
  ])('rejects %s with 400 and leaves seats unchanged', async (_case, body) => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const response = await addSeats(event.id, body);

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([{ field: 'seats', message: expect.any(String) }]);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('refuses to push the total above the seat limit', async () => {
    const event = await insertEvent({ seatsAvailable: 999_990 });

    const response = await addSeats(event.id, { seats: 11 });

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'SEAT_LIMIT_EXCEEDED',
      message: 'An event can have at most 1000000 seats available; 10 more can be added',
    });
    expect(await seatsLeft(event.id)).toBe(999_990);
  });

  it('returns 404 EVENT_NOT_FOUND for an unknown event', async () => {
    const response = await addSeats('7d8f7f5e-5f4b-4a59-9a3e-1c8f3f0f0b1a', { seats: 5 });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('forbids regular users from adding seats', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const user = await createUser();

    const response = await addSeats(event.id, { seats: 5 }, user);

    expect(response.status).toBe(403);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('requires authentication', async () => {
    const event = await insertEvent();

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 1 });

    expect(response.status).toBe(401);
  });

  it('keeps the count exact when seats are added while bookings happen', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const users = await Promise.all(Array.from({ length: 5 }, () => createUser()));

    await Promise.all([
      ...users.map((user) =>
        request(app).post(`/api/events/${event.id}/book`).set(user.auth).send({ tickets: 1 }),
      ),
      addSeats(event.id, { seats: 10 }),
      addSeats(event.id, { seats: 10 }),
      addSeats(event.id, { seats: 10 }),
    ]);

    expect(await seatsLeft(event.id)).toBe(10 - 5 + 30);
  });
});
