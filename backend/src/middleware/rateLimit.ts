import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/**
 * Limits credential endpoints per client IP to slow down password guessing
 * and sign-up spam. Counts live in memory, which is enough for a single
 * instance; several instances would need a shared store such as Redis.
 */
export function authRateLimiter(maxAttempts: number): RequestHandler {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES_MS,
    limit: maxAttempts,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(
        new AppError(
          429,
          'TOO_MANY_REQUESTS',
          'Too many attempts, please wait a few minutes and try again',
        ),
      );
    },
  });
}
