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
});
