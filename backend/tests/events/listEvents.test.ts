import request from 'supertest';
import { createApp } from '../../src/app';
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

describe('GET /api/events', () => {
  it('returns only upcoming events, soonest first', async () => {
    await insertEvent({ code: 'LATER', startsAt: daysFromNow(20) });
    await insertEvent({ code: 'PAST', startsAt: daysFromNow(-1) });
    await insertEvent({ code: 'SOONER', startsAt: daysFromNow(2) });

    const response = await request(app).get('/api/events').set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body.events.map((event: { code: string }) => event.code)).toEqual([
      'SOONER',
      'LATER',
    ]);
  });

  it('returns events in the public response shape', async () => {
    const startsAt = daysFromNow(5);
    const stored = await insertEvent({
      code: 'SHAPE-1',
      name: 'Shape Test',
      venue: 'Hall 1',
      category: 'SPORTS',
      startsAt,
      priceCents: 1250,
      seatsAvailable: 7,
    });

    const response = await request(app).get('/api/events').set(user.auth);

    expect(response.body.events).toEqual([
      {
        id: stored.id,
        code: 'SHAPE-1',
        name: 'Shape Test',
        venue: 'Hall 1',
        category: 'SPORTS',
        startsAt: startsAt.toISOString(),
        price: 12.5,
        seatsAvailable: 7,
      },
    ]);
  });

  it('still lists sold-out upcoming events so the UI can show them as unavailable', async () => {
    await insertEvent({ code: 'SOLD-OUT', seatsAvailable: 0 });

    const response = await request(app).get('/api/events').set(user.auth);

    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].seatsAvailable).toBe(0);
  });

  it('returns an empty list when nothing is coming up', async () => {
    const response = await request(app).get('/api/events').set(user.auth);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ events: [] });
  });

  it('requires authentication', async () => {
    const response = await request(app).get('/api/events');

    expect(response.status).toBe(401);
  });
});
