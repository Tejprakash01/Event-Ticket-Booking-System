import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('HTTP hardening', () => {
  it('does not advertise the server framework', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('sends standard security headers', async () => {
    const response = await request(app).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('rejects request bodies over 10 kB with 413 in the standard error format', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'x'.repeat(11 * 1024), email: 'big@example.com', password: 'long-enough' });

    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' },
    });
  });
});
