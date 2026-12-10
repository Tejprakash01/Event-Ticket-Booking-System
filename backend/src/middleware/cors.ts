import cors from 'cors';
import type { RequestHandler } from 'express';

/**
 * Builds a matcher for configured origins. Entries are exact origins; a "*"
 * matches within a single host label only (letters, digits, dashes), so
 * "https://encore-*.vercel.app" admits preview deployments but never
 * "https://encore-x.vercel.app.evil.com" or a different scheme.
 */
export function originMatcher(origins: string[]): (origin: string) => boolean {
  const patterns = origins.map((origin) => {
    const escaped = origin.toLowerCase().replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped.replace(/\*/g, '[a-z0-9-]+')}$`);
  });
  return (origin) => patterns.some((pattern) => pattern.test(origin.toLowerCase()));
}

/**
 * CORS for the separately hosted frontend. Tokens are sent in the
 * Authorization header (no cookies), so credentials are not enabled.
 * Requests without an Origin header (curl, health checks) are unaffected.
 */
export function corsFor(origins: string[]): RequestHandler {
  const isAllowed = originMatcher(origins);
  return cors({
    origin: (origin, callback) => callback(null, origin ? isAllowed(origin) : false),
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    // Lets the frontend read how long to wait after a 429.
    exposedHeaders: ['Retry-After', 'RateLimit', 'RateLimit-Policy'],
    maxAge: 600,
  });
}
