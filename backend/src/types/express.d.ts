import type { Role } from '../domain/user';

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware once the bearer token is verified. */
      user?: { id: string; role: Role };
    }
  }
}

export {};
