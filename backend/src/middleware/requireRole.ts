import type { RequestHandler } from 'express';
import type { Role } from '../domain/user';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';

/** Allows the request only if `authenticate` ran and the caller has `role`. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) throw new UnauthorizedError();
    if (req.user.role !== role) throw new ForbiddenError();
    next();
  };
}
