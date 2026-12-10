import request from 'supertest';
import { createApp } from '../../src/app';
import { createUser, type TestUser } from '../helpers/auth';
import { insertBooking } from '../helpers/bookings';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { daysFromNow, insertEvent } from '../helpers/events';

const app = createApp();
let user: TestUser;

beforeEach(async () => {
  await resetDatabase();
  user = await createUser();
});
afterAll(disconnectDatabase);

const myBookings = (as: TestUser = user) => request(app).get('/api/bookings/me').set(as.auth);

describe('GET /api/bookings/me', () => {
  it("returns only the caller's bookings, newest first, including cancelled ones", async () => {
    const someoneElse = await createUser();
    const event = await insertEvent();
    const oldest = await insertBooking({
      userId: user.id,
      eventId: event.id,
      bookedAt: daysFromNow(-3),
    });
    const cancelled = await insertBooking({
      userId: user.id,
      eventId: event.id,
      bookedAt: daysFromNow(-2),
      cancelled: true,
    });
    const newest = await insertBooking({
      userId: user.id,
      eventId: event.id,
      bookedAt: daysFromNow(-1),
    });
    await insertBooking({ userId: someoneElse.id, eventId: event.id });

    const response = await myBookings();

    expect(response.status).toBe(200);
    expect(response.body.bookings.map((booking: { id: string }) => booking.id)).toEqual([
      newest.id,
      cancelled.id,
      oldest.id,
    ]);
  });

  it('describes each booking with its prices, status and event', async () => {
    const event = await insertEvent({ code: 'MINE-1', name: 'My Show' });
    const bookedAt = daysFromNow(-1);
    const booking = await insertBooking({
      userId: user.id,
      eventId: event.id,
      tickets: 3,
      unitPriceCents: 1250,
      bookedAt,
      cancelled: true,
    });

    const response = await myBookings();

    expect(response.body.bookings).toEqual([
      {
        id: booking.id,
        tickets: 3,
        unitPrice: 12.5,
        totalPrice: 37.5,
        status: 'CANCELLED',
        bookedAt: bookedAt.toISOString(),
        cancelledAt: bookedAt.toISOString(),
        event: expect.objectContaining({ id: event.id, code: 'MINE-1', name: 'My Show' }),
      },
    ]);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const response = await myBookings();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ bookings: [] });
  });

  it('requires authentication', async () => {
    const response = await request(app).get('/api/bookings/me');

    expect(response.status).toBe(401);
  });
});
