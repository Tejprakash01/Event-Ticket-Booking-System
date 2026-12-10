import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { authenticate } from '../../src/middleware/authenticate';
import { errorHandler } from '../../src/middleware/errorHandler';
import { requireRole } from '../../src/middleware/requireRole';
import { TokenService } from '../../src/services/tokenService';

const SECRET = 'middleware-test-secret-that-is-long-enough';
const tokens = new TokenService(SECRET, '1h');

/** A tiny app with one protected and one admin-only route, isolated from the real API. */
function buildApp() {
  const app = express();
  app.get('/me', authenticate(tokens), (req, res) => {
    res.json({ user: req.user });
  });
  app.get('/admin', authenticate(tokens), requireRole('ADMIN'), (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

const app = buildApp();
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('authenticate middleware', () => {
  it('attaches the user from a valid token and lets the request through', async () => {
    const token = tokens.issue({ userId: 'user-1', role: 'USER' });

    const response = await request(app).get('/me').set(bearer(token));

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: 'user-1', role: 'USER' });
  });

  it('rejects a request without an Authorization header', async () => {
    const response = await request(app).get('/me');

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Authentication required',
    });
  });

  it('rejects a non-Bearer authorization scheme', async () => {
    const response = await request(app).get('/me').set('Authorization', 'Basic dXNlcjpwYXNz');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it.each([
    ['is not a JWT at all', 'not-a-jwt'],
    [
      'is signed with another secret',
      jwt.sign({ role: 'USER' }, 'some-other-secret-value-xxxxxxxxxx', { subject: 'u1' }),
    ],
    [
      'is unsigned (alg "none")',
      jwt.sign({ role: 'USER' }, '', { subject: 'u1', algorithm: 'none' }),
    ],
    ['has no subject', jwt.sign({ role: 'USER' }, SECRET)],
    ['carries an unknown role', jwt.sign({ role: 'SUPERUSER' }, SECRET, { subject: 'u1' })],
  ])('rejects a token that %s with 401 INVALID_TOKEN', async (_case, token) => {
    const response = await request(app).get('/me').set(bearer(token));

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'INVALID_TOKEN',
      message: 'Invalid authentication token',
    });
  });

  it('rejects an expired token with 401 TOKEN_EXPIRED so the client knows to log in again', async () => {
    const expired = jwt.sign({ role: 'USER', exp: Math.floor(Date.now() / 1000) - 60 }, SECRET, {
      subject: 'u1',
    });

    const response = await request(app).get('/me').set(bearer(expired));

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'TOKEN_EXPIRED',
      message: 'Your session has expired, please log in again',
    });
  });
});

describe('requireRole middleware', () => {
  it('lets an admin through to an admin-only route', async () => {
    const token = tokens.issue({ userId: 'admin-1', role: 'ADMIN' });

    const response = await request(app).get('/admin').set(bearer(token));

    expect(response.status).toBe(200);
  });

  it('rejects a regular user with 403 FORBIDDEN', async () => {
    const token = tokens.issue({ userId: 'user-1', role: 'USER' });

    const response = await request(app).get('/admin').set(bearer(token));

    expect(response.status).toBe(403);
    expect(response.body.error).toEqual({
      code: 'FORBIDDEN',
      message: 'You do not have permission to do this',
    });
  });

  it('treats a request that was never authenticated as 401, not 403', async () => {
    const unguarded = express();
    unguarded.get('/admin', requireRole('ADMIN'), (_req, res) => {
      res.json({ ok: true });
    });
    unguarded.use(errorHandler);

    const response = await request(unguarded).get('/admin');

    expect(response.status).toBe(401);
  });
});
