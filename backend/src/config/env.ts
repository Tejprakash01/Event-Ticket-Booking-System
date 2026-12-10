import { z } from 'zod';

/**
 * One allowed browser origin: scheme + host (+ port), no path. "*" may stand
 * for part of the host (e.g. Vercel preview URLs) but never the whole origin.
 */
const ORIGIN_PATTERN = /^https?:\/\/[a-z0-9*.-]*[a-z0-9.-][a-z0-9*.-]*(:\d+)?$/i;

const corsOrigins = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  )
  .refine((origins) => origins.every((origin) => ORIGIN_PATTERN.test(origin)), {
    message: 'CORS_ORIGINS must be a comma-separated list of origins like https://app.example.com',
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    // HS256 secrets shorter than 32 characters are brute-forceable.
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN: z.string().default('1d'),
    // Lower in tests for speed; 10+ in real environments.
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),
    // Register + login attempts allowed per client per 15 minutes.
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    // Browser origins allowed to call the API (the frontend is hosted separately).
    CORS_ORIGINS: corsOrigins,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.CORS_ORIGINS.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message:
          'CORS_ORIGINS is required in production (the frontend origin, e.g. https://encore.vercel.app)',
      });
    }
  });

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptRounds: number;
  authRateLimitMax: number;
  corsOrigins: string[];
}

/**
 * Validates environment variables once at startup so a misconfigured
 * deployment crashes immediately with a clear message, instead of failing
 * later on the first request that needs the missing value.
 */
export function loadConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${problems}`);
  }

  const values = result.data;
  return {
    nodeEnv: values.NODE_ENV,
    port: values.PORT,
    databaseUrl: values.DATABASE_URL,
    jwtSecret: values.JWT_SECRET,
    jwtExpiresIn: values.JWT_EXPIRES_IN,
    bcryptRounds: values.BCRYPT_ROUNDS,
    authRateLimitMax: values.AUTH_RATE_LIMIT_MAX,
    corsOrigins: values.CORS_ORIGINS,
  };
}
