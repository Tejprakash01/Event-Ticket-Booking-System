import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { disconnectDatabase, resetDatabase } from '../helpers/database';

const app = createApp();

const validRegistration = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct-horse-battery',
};

beforeEach(resetDatabase);
afterAll(disconnectDatabase);

describe('POST /api/auth/register', () => {
  it('creates a user and returns the public profile with a JWT', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    expect(response.status).toBe(201);
    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('issues a token that identifies the new user and their role', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    const payload = jwt.verify(response.body.token, process.env.JWT_SECRET as string);
    expect(payload).toMatchObject({ sub: response.body.user.id, role: 'USER' });
  });

  it('never returns the password or its hash', async () => {
    const response = await request(app).post('/api/auth/register').send(validRegistration);

    expect(response.status).toBe(201);
    const body = JSON.stringify(response.body);
    expect(body).not.toContain(validRegistration.password);
    expect(body).not.toContain('passwordHash');
  });

  it('stores a bcrypt hash rather than the plain password', async () => {
    await request(app).post('/api/auth/register').send(validRegistration);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(stored.passwordHash).not.toBe(validRegistration.password);
    await expect(bcrypt.compare(validRegistration.password, stored.passwordHash)).resolves.toBe(
      true,
    );
  });

  it('ignores a client-supplied role so nobody can self-register as admin', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, role: 'ADMIN' });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe('USER');
  });

  describe('when the email is already registered', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send(validRegistration);
    });

    it('rejects the same email with 409 EMAIL_TAKEN', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ ...validRegistration, name: 'Someone Else' });

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'EMAIL_TAKEN',
        message: 'An account with this email already exists',
      });
    });

    it('treats emails as case-insensitive', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({ ...validRegistration, email: 'ADA@Example.COM' });

      expect(response.status).toBe(409);
      expect(await prisma.user.count()).toBe(1);
    });
  });

  it('stores emails in lower case', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validRegistration, email: 'Grace.Hopper@Example.com' });

    expect(response.body.user.email).toBe('grace.hopper@example.com');
  });
});
