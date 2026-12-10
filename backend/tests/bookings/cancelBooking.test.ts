import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createAdmin, createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { daysFromNow, insertEvent } from '../helpers/events';

const app = createApp();
let owner: TestUser;

beforeEach(async () => {
  await resetDatabase();
  owner = await createUser();
});
afterAll(disconnectDatabase);

/** Creates an event with 10 seats and books 3 of them for the owner through the API. */
async function bookThreeOfTen() {
  const event = await insertEvent({ seatsAvailable: 10 });
  const response = await request(app)
    .post(`/api/events/${event.id}/book`)
    .set(owner.auth)
    .send({ tickets: 3 });
  return { event, bookingId: response.body.booking.id as string };
}

const cancel = (bookingId: string, as: TestUser = owner) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(as.auth);

const seatsLeft = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;

const statusOf = async (bookingId: string) =>
  (await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status;

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels the booking and returns its tickets to the event', async () => {
    const { event, bookingId } = await bookThreeOfTen();
    expect(await seatsLeft(event.id)).toBe(7);

    const response = await cancel(bookingId);

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
      cancelledAt: expect.any(String),
      event: expect.objectContaining({ id: event.id, seatsAvailable: 10 }),
    });
    expect(await seatsLeft(event.id)).toBe(10);
    expect(await statusOf(bookingId)).toBe('CANCELLED');
  });

  it('refuses to cancel the same booking twice and returns the seats only once', async () => {
    const { event, bookingId } = await bookThreeOfTen();
    await cancel(bookingId);

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'BOOKING_ALREADY_CANCELLED',
      message: 'This booking has already been cancelled',
    });
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('returns the seats only once when two cancellations arrive at the same time', async () => {
    const { event, bookingId } = await bookThreeOfTen();

    const statuses = (await Promise.all([cancel(bookingId), cancel(bookingId)]))
      .map((response) => response.status)
      .sort();

    expect(statuses).toEqual([200, 409]);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it.each([
    ['another user', createUser],
    ['an admin', createAdmin],
  ])('only lets the person who booked cancel: %s gets 403', async (_case, makeCaller) => {
    const { event, bookingId } = await bookThreeOfTen();
    const caller = await makeCaller();

    const response = await cancel(bookingId, caller);

    expect(response.status).toBe(403);
    expect(response.body.error).toEqual({
      code: 'NOT_BOOKING_OWNER',
      message: 'Only the person who made this booking can cancel it',
    });
    expect(await statusOf(bookingId)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it('refuses to cancel once the event has started', async () => {
    const { event, bookingId } = await bookThreeOfTen();
    await prisma.event.update({ where: { id: event.id }, data: { startsAt: daysFromNow(-1) } });

    const response = await cancel(bookingId);

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'EVENT_ALREADY_STARTED',
      message: 'Bookings cannot be cancelled once the event has started',
    });
    expect(await statusOf(bookingId)).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(7);
  });

  it.each([
    ['a booking id that does not exist', '7d8f7f5e-5f4b-4a59-9a3e-1c8f3f0f0b1a'],
    ['a malformed booking id', 'not-a-uuid'],
  ])('returns 404 BOOKING_NOT_FOUND for %s', async (_case, bookingId) => {
    const response = await cancel(bookingId);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({
      code: 'BOOKING_NOT_FOUND',
      message: 'Booking not found',
    });
  });

  it('requires authentication', async () => {
    const { bookingId } = await bookThreeOfTen();

    const response = await request(app).post(`/api/bookings/${bookingId}/cancel`);

    expect(response.status).toBe(401);
  });
});
