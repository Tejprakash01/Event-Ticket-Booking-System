import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config/env';
import { prisma } from '../../src/db/prisma';
import { seedAdmin } from '../../src/services/adminSeeder';
import { disconnectDatabase, resetDatabase } from '../helpers/database';

const app = createApp();
const rounds = loadConfig().bcryptRounds;
const env = {
  ADMIN_EMAIL: 'boss@encore.test',
  ADMIN_PASSWORD: 'admin-pass-123',
  ADMIN_NAME: 'Box Office',
};

const login = (email: string, password: string) =>
  request(app).post('/api/auth/login').send({ email, password });

describe('seeding the admin account from the environment', () => {
  beforeEach(resetDatabase);
  afterAll(disconnectDatabase);

  it('creates an admin who can log in and use admin endpoints', async () => {
    const result = await seedAdmin(env, rounds);

    expect(result).toEqual({ email: 'boss@encore.test', action: 'created' });
    const response = await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ name: 'Box Office', role: 'ADMIN' });
  });

  it('is safe to run on every start: one account, still an admin', async () => {
    await seedAdmin(env, rounds);
    const second = await seedAdmin(env, rounds);

    expect(second.action).toBe('updated');
    expect(await prisma.user.count()).toBe(1);
    expect((await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)).body.user.role).toBe('ADMIN');
  });

  it('treats the environment as the source of truth for name and password', async () => {
    await seedAdmin(env, rounds);

    await seedAdmin({ ...env, ADMIN_PASSWORD: 'rotated-pass-456', ADMIN_NAME: 'Ops' }, rounds);

    expect((await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)).status).toBe(401);
    const rotated = await login(env.ADMIN_EMAIL, 'rotated-pass-456');
    expect(rotated.status).toBe(200);
    expect(rotated.body.user.name).toBe('Ops');
  });

  it('promotes an existing user with that email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Already Here', email: env.ADMIN_EMAIL, password: 'user-pass-123' });

    const result = await seedAdmin(env, rounds);

    expect(result.action).toBe('updated');
    expect((await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)).body.user.role).toBe('ADMIN');
  });

  it('normalises the email like registration does', async () => {
    await seedAdmin({ ...env, ADMIN_EMAIL: '  Boss@Encore.TEST ' }, rounds);

    expect((await login('boss@encore.test', env.ADMIN_PASSWORD)).status).toBe(200);
  });

  it('defaults the name when ADMIN_NAME is not set', async () => {
    const { ADMIN_NAME: _omitted, ...withoutName } = env;
    await seedAdmin(withoutName, rounds);

    expect((await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD)).body.user.name).toBe('Administrator');
  });

  it.each([
    [{ ADMIN_PASSWORD: env.ADMIN_PASSWORD }, /ADMIN_EMAIL/],
    [{ ADMIN_EMAIL: env.ADMIN_EMAIL }, /ADMIN_PASSWORD/],
    [{ ...env, ADMIN_EMAIL: 'not-an-email' }, /ADMIN_EMAIL: Enter a valid email address/],
    [{ ...env, ADMIN_PASSWORD: 'short' }, /ADMIN_PASSWORD: Password must be at least 8 characters/],
  ])(
    'refuses bad settings with the variable name and creates nothing (%#)',
    async (input, message) => {
      await expect(seedAdmin(input, rounds)).rejects.toThrow(message);
      expect(await prisma.user.count()).toBe(0);
    },
  );
});
