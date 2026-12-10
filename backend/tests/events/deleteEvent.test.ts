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
});
