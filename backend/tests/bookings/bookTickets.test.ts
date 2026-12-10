import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { daysFromNow, insertEvent } from '../helpers/events';

const app = createApp();
let user: TestUser;

beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
});
afterAll(disconnectDatabase);

const book = (eventId: string, body: unknown, as: TestUser = user) =>
  request(app)
    .post(`/api/events/${eventId}/book`)
    .set(as.auth)
    .send(body as object);

const seatsLeft = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;

describe('POST /api/events/:id/book', () => {
  it('books tickets and returns the confirmed booking with its total price', async () => {
    const event = await insertEvent({ code: 'BOOK-1', priceCents: 2550, seatsAvailable: 10 });

    const response = await book(event.id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body.booking).toEqual({
      id: expect.any(String),
      tickets: 2,
      unitPrice: 25.5,
      totalPrice: 51,
      status: 'CONFIRMED',
      bookedAt: expect.any(String),
      cancelledAt: null,
      event: expect.objectContaining({ id: event.id, code: 'BOOK-1', seatsAvailable: 8 }),
    });
  });

  it('decreases seats available by exactly the number of tickets', async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    await book(event.id, { tickets: 3 });

    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('stores the booking with user, event, tickets, prices, time and status', async () => {
    const event = await insertEvent({ priceCents: 1000, seatsAvailable: 10 });
    const before = Date.now();

    const response = await book(event.id, { tickets: 4 });

    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: response.body.booking.id },
    });
    expect(stored).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 4,
      unitPriceCents: 1000,
      totalPriceCents: BigInt(4000),
      status: 'CONFIRMED',
      cancelledAt: null,
    });
    expect(stored.bookedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
  });

  it('keeps the price paid even if the event price changes afterwards', async () => {
    const event = await insertEvent({ priceCents: 1000, seatsAvailable: 10 });
    const response = await book(event.id, { tickets: 2 });

    await prisma.event.update({ where: { id: event.id }, data: { priceCents: 9900 } });

    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: response.body.booking.id },
    });
    expect(stored.unitPriceCents).toBe(1000);
    expect(stored.totalPriceCents).toBe(BigInt(2000));
  });

  it('allows booking every remaining seat', async () => {
    const event = await insertEvent({ seatsAvailable: 3 });

    const response = await book(event.id, { tickets: 3 });

    expect(response.status).toBe(201);
    expect(await seatsLeft(event.id)).toBe(0);
  });

  it('requires authentication', async () => {
    const event = await insertEvent();

    const response = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(response.status).toBe(401);
  });

  describe('ticket count rules', () => {
    it.each([
      ['zero tickets', { tickets: 0 }],
      ['a negative number', { tickets: -2 }],
      ['a decimal number', { tickets: 1.5 }],
      ['a numeric string', { tickets: '2' }],
      ['null', { tickets: null }],
      ['a missing tickets field', {}],
      ['an absurdly large number', { tickets: 1e12 }],
    ])('rejects %s with 400 and leaves seats unchanged', async (_case, body) => {
      const event = await insertEvent({ seatsAvailable: 10 });

      const response = await book(event.id, body);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toEqual([
        { field: 'tickets', message: expect.any(String) },
      ]);
      expect(await seatsLeft(event.id)).toBe(10);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('rejects a request with no body', async () => {
      const event = await insertEvent({ seatsAvailable: 10 });

      const response = await request(app).post(`/api/events/${event.id}/book`).set(user.auth);

      expect(response.status).toBe(400);
      expect(await seatsLeft(event.id)).toBe(10);
    });

    it('rejects more tickets than seats available with 409, leaving seats unchanged', async () => {
      const event = await insertEvent({ seatsAvailable: 3 });

      const response = await book(event.id, { tickets: 4 });

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'NOT_ENOUGH_SEATS',
        message: 'Only 3 seats are left for this event',
      });
      expect(await seatsLeft(event.id)).toBe(3);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('uses the singular when exactly one seat is left', async () => {
      const event = await insertEvent({ seatsAvailable: 1 });

      const response = await book(event.id, { tickets: 2 });

      expect(response.body.error.message).toBe('Only 1 seat is left for this event');
    });

    it('says the event is sold out when no seats are left', async () => {
      const event = await insertEvent({ seatsAvailable: 0 });

      const response = await book(event.id, { tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'NOT_ENOUGH_SEATS',
        message: 'This event is sold out',
      });
      expect(await seatsLeft(event.id)).toBe(0);
    });
  });

  describe('event state', () => {
    it('rejects booking an event that has already started, leaving seats unchanged', async () => {
      const event = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 10 });

      const response = await book(event.id, { tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'EVENT_ALREADY_STARTED',
        message: 'This event has already started and can no longer be booked',
      });
      expect(await seatsLeft(event.id)).toBe(10);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('reports a started event as started even when it is also sold out', async () => {
      const event = await insertEvent({ startsAt: daysFromNow(-1), seatsAvailable: 0 });

      const response = await book(event.id, { tickets: 1 });

      expect(response.body.error.code).toBe('EVENT_ALREADY_STARTED');
    });

    it.each([
      ['an event id that does not exist', '7d8f7f5e-5f4b-4a59-9a3e-1c8f3f0f0b1a'],
      ['a malformed event id', 'not-a-uuid'],
    ])('returns 404 EVENT_NOT_FOUND for %s', async (_case, eventId) => {
      const response = await book(eventId, { tickets: 1 });

      expect(response.status).toBe(404);
      expect(response.body.error).toEqual({ code: 'EVENT_NOT_FOUND', message: 'Event not found' });
    });
  });
});
