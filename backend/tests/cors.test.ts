import request from 'supertest';
import { createApp } from '../src/app';
import { loadConfig } from '../src/config/env';

const FRONTEND = 'https://encore.vercel.app';
const app = createApp({
  ...loadConfig(),
  corsOrigins: [FRONTEND, 'https://encore-*-team.vercel.app'],
});

describe('CORS (frontend on a different origin)', () => {
  it('answers the preflight for an allowed origin with the methods and headers the app uses', async () => {
    const response = await request(app)
      .options('/api/events/abc')
      .set('Origin', FRONTEND)
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(FRONTEND);
    expect(response.headers['access-control-allow-methods']).toEqual(
      expect.stringContaining('PUT'),
    );
    expect(response.headers['access-control-allow-methods']).toEqual(
      expect.stringContaining('DELETE'),
    );
    expect(response.headers['access-control-allow-headers']?.toLowerCase()).toEqual(
      expect.stringContaining('authorization'),
    );
    // Tokens travel in a header, never cookies, so credentials stay off.
    expect(response.headers['access-control-allow-credentials']).toBeUndefined();
  });

  it('lets the browser read normal and error responses from an allowed origin', async () => {
    const ok = await request(app).get('/api/health').set('Origin', FRONTEND);
    const unauthorized = await request(app).get('/api/bookings/me').set('Origin', FRONTEND);

    expect(ok.headers['access-control-allow-origin']).toBe(FRONTEND);
    expect(ok.headers.vary).toMatch(/origin/i);
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers['access-control-allow-origin']).toBe(FRONTEND);
  });

  it('accepts preview deployments matching a wildcard entry', async () => {
    const preview = 'https://encore-git-feature-x-team.vercel.app';
    const response = await request(app).get('/api/health').set('Origin', preview);

    expect(response.headers['access-control-allow-origin']).toBe(preview);
  });

  it.each([
    'https://evil.example.com',
    'http://encore.vercel.app',
    'https://encore.vercel.app.evil.com',
    'https://encore-x-team.vercel.app.evil.com',
    'https://encore-a.b-team.vercel.app',
  ])('gives no CORS grant to %s', async (origin) => {
    const response = await request(app).get('/api/health').set('Origin', origin);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('still serves clients that send no Origin (curl, health checks)', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
  });
});
