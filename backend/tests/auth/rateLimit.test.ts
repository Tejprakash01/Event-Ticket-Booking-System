import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config/env';
import { createUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';

beforeEach(resetDatabase);
afterAll(disconnectDatabase);

/** A fresh app (so a fresh limiter) that allows 3 auth attempts per window. */
const appWithAuthLimit = () => createApp({ ...loadConfig(), authRateLimitMax: 3 });

const wrongLogin = { email: 'someone@example.com', password: 'wrong-password' };

describe('rate limiting on /api/auth', () => {
  it('answers 429 TOO_MANY_REQUESTS once the attempt limit is used up', async () => {
    const app = appWithAuthLimit();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await request(app).post('/api/auth/login').send(wrongLogin);
      expect(response.status).toBe(401);
    }

    const blocked = await request(app).post('/api/auth/login').send(wrongLogin);

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many attempts, please wait a few minutes and try again',
      },
    });
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('counts registrations and logins together', async () => {
    const app = appWithAuthLimit();
    await request(app).post('/api/auth/login').send(wrongLogin);
    await request(app).post('/api/auth/login').send(wrongLogin);
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'long-enough' });

    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'long-enough' });

    expect(response.status).toBe(429);
  });

  it('does not limit the rest of the API', async () => {
    const app = appWithAuthLimit();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await request(app).post('/api/auth/login').send(wrongLogin);
    }
    const user = await createUser();

    const response = await request(app).get('/api/events').set(user.auth);

    expect(response.status).toBe(200);
  });
});
