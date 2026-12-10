import { loadConfig } from '../../src/config/env';

const validEnv = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a-secret-that-is-at-least-32-characters-long',
};

describe('loadConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    const config = loadConfig(validEnv);

    expect(config).toEqual({
      nodeEnv: 'test',
      port: 4000,
      databaseUrl: validEnv.DATABASE_URL,
      jwtSecret: validEnv.JWT_SECRET,
      jwtExpiresIn: '1d',
      bcryptRounds: 10,
      authRateLimitMax: 20,
    });
  });

  it('reads optional values when provided', () => {
    const config = loadConfig({
      ...validEnv,
      PORT: '8080',
      JWT_EXPIRES_IN: '2h',
      BCRYPT_ROUNDS: '4',
      AUTH_RATE_LIMIT_MAX: '100',
    });

    expect(config.port).toBe(8080);
    expect(config.jwtExpiresIn).toBe('2h');
    expect(config.bcryptRounds).toBe(4);
    expect(config.authRateLimitMax).toBe(100);
  });

  it('fails fast when a required variable is missing', () => {
    const { JWT_SECRET: _omitted, ...withoutSecret } = validEnv;

    expect(() => loadConfig(withoutSecret)).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT secret too short to be safe', () => {
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });
});
