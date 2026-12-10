import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createAdmin, createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { insertBooking } from '../helpers/bookings';
import { insertEvent } from '../helpers/events';

const app = createApp();
let admin: TestUser;

beforeEach(async () => {
  await resetDatabase();
  admin = await createAdmin();
});
afterAll(disconnectDatabase);

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event and responds 204 with no body', async () => {
    const event = await insertEvent();
    const other = await insertEvent();

    const response = await request(app).delete(`/api/events/${event.id}`).set(admin.auth);

    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toBeNull();
    expect(await prisma.event.findUnique({ where: { id: other.id } })).not.toBeNull();
  });

  it.each([
    ['an id that does not exist', '7d8f7f5e-5f4b-4a59-9a3e-1c8f3f0f0b1a'],
    ['a malformed id', 'not-a-uuid'],
  ])('returns 404 EVENT_NOT_FOUND for %s', async (_case, id) => {
    const response = await request(app).delete(`/api/events/${id}`).set(admin.auth);

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({ code: 'EVENT_NOT_FOUND', message: 'Event not found' });
  });

  it('returns 404 when deleting the same event twice', async () => {
    const event = await insertEvent();
    await request(app).delete(`/api/events/${event.id}`).set(admin.auth);

    const response = await request(app).delete(`/api/events/${event.id}`).set(admin.auth);

    expect(response.status).toBe(404);
  });

  it('forbids regular users from deleting events', async () => {
    const event = await insertEvent();
    const user = await createUser();

    const response = await request(app).delete(`/api/events/${event.id}`).set(user.auth);

    expect(response.status).toBe(403);
    expect(await prisma.event.count()).toBe(1);
  });

  it('requires authentication', async () => {
    const event = await insertEvent();

    const response = await request(app).delete(`/api/events/${event.id}`);

    expect(response.status).toBe(401);
  });

  describe('with bookings', () => {
    it('refuses to delete an event that still has confirmed bookings', async () => {
      const event = await insertEvent();
      const user = await createUser();
      await insertBooking({ userId: user.id, eventId: event.id, tickets: 2 });
      await insertBooking({ userId: user.id, eventId: event.id, cancelled: true });

      const response = await request(app).delete(`/api/events/${event.id}`).set(admin.auth);

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'EVENT_HAS_BOOKINGS',
        message: 'This event has 1 confirmed booking; cancel it before deleting the event',
      });
      expect(await prisma.event.count()).toBe(1);
      expect(await prisma.booking.count()).toBe(2);
    });

    it('deletes an event whose bookings were all cancelled, along with those bookings', async () => {
      const event = await insertEvent();
      const user = await createUser();
      await insertBooking({ userId: user.id, eventId: event.id, cancelled: true });

      const response = await request(app).delete(`/api/events/${event.id}`).set(admin.auth);

      expect(response.status).toBe(204);
      expect(await prisma.event.count()).toBe(0);
      expect(await prisma.booking.count()).toBe(0);
    });
  });
});
