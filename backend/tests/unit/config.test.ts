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
      corsOrigins: [],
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

  describe('CORS_ORIGINS', () => {
    it('parses a comma-separated list, trimming spaces and trailing slashes', () => {
      const config = loadConfig({
        ...validEnv,
        CORS_ORIGINS:
          ' https://encore.vercel.app/ , http://localhost:5173,https://encore-*.vercel.app',
      });

      expect(config.corsOrigins).toEqual([
        'https://encore.vercel.app',
        'http://localhost:5173',
        'https://encore-*.vercel.app',
      ]);
    });

    it.each([
      ['a bare host', 'encore.vercel.app'],
      ['a path', 'https://encore.vercel.app/app'],
      ['a catch-all', '*'],
      ['a wildcard outside the host', 'https://encore.vercel.app:*'],
    ])('rejects %s', (_label, value) => {
      expect(() => loadConfig({ ...validEnv, CORS_ORIGINS: value })).toThrow(/CORS_ORIGINS/);
    });

    it('is required in production, where the frontend is on another origin', () => {
      expect(() => loadConfig({ ...validEnv, NODE_ENV: 'production' })).toThrow(
        /CORS_ORIGINS is required in production/,
      );
      expect(
        loadConfig({
          ...validEnv,
          NODE_ENV: 'production',
          CORS_ORIGINS: 'https://encore.vercel.app',
        }).corsOrigins,
      ).toEqual(['https://encore.vercel.app']);
    });
  });
});
