import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { disconnectDatabase, resetDatabase } from '../helpers/database';

const app = createApp();

const credentials = { email: 'ada@example.com', password: 'correct-horse-battery' };

beforeEach(async () => {
  await resetDatabase();
  await request(app)
    .post('/api/auth/register')
    .send({ name: 'Ada Lovelace', ...credentials });
});
afterAll(disconnectDatabase);

describe('POST /api/auth/login', () => {
  it('returns the user and a JWT for correct credentials', async () => {
    const response = await request(app).post('/api/auth/login').send(credentials);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    const payload = jwt.verify(response.body.token, process.env.JWT_SECRET as string);
    expect(payload).toMatchObject({ sub: response.body.user.id, role: 'USER' });
  });

  it('accepts the email in any letter case', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: '  ADA@example.com ' });

    expect(response.status).toBe(200);
  });

  it('rejects a wrong password with 401 INVALID_CREDENTIALS', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'wrong-password' });

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  });

  it('answers an unknown email exactly like a wrong password, so accounts cannot be probed', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ ...credentials, email: 'nobody@example.com' });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('rejects missing credentials with 400 and field details', async () => {
    const response = await request(app).post('/api/auth/login').send({});

    expect(response.status).toBe(400);
    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password']));
  });
});
