import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { TokenService } from '../services/tokenService';

const BEARER_PREFIX = 'Bearer ';

/**
 * Requires a valid `Authorization: Bearer <jwt>` header and exposes the
 * caller as `req.user`. The role comes from the token itself, so a role
 * change takes effect on the user's next login.
 */
export function authenticate(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new UnauthorizedError();
    }

    const { userId, role } = tokens.verify(header.slice(BEARER_PREFIX.length).trim());
    req.user = { id: userId, role };
    next();
  };
}
