import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/events';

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
});
