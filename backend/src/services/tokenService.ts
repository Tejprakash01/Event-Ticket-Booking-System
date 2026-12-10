import jwt, { TokenExpiredError, type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError';
import type { Role } from '../domain/user';

const ROLES: readonly Role[] = ['USER', 'ADMIN'];
const ALGORITHM = 'HS256';

/** The identity carried inside an access token. */
export interface TokenSubject {
  userId: string;
  role: Role;
}

export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string,
  ) {}

  /** Signs a short-lived HS256 token: `sub` is the user id, `role` a custom claim. */
  issue({ userId, role }: TokenSubject): string {
    return jwt.sign({ role }, this.secret, {
      subject: userId,
      algorithm: ALGORITHM,
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    });
  }

  /**
   * Verifies signature, algorithm and expiry, then checks the claims have the
   * shape we issue. Pinning the algorithm rejects unsigned ("none") tokens.
   * @throws UnauthorizedError TOKEN_EXPIRED or INVALID_TOKEN
   */
  verify(token: string): TokenSubject {
    let payload: string | jwt.JwtPayload;
    try {
      payload = jwt.verify(token, this.secret, { algorithms: [ALGORITHM] });
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        throw new UnauthorizedError(
          'Your session has expired, please log in again',
          'TOKEN_EXPIRED',
        );
      }
      throw invalidToken();
    }

    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !isRole(payload.role)) {
      throw invalidToken();
    }
    return { userId: payload.sub, role: payload.role };
  }
}

function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role);
}

function invalidToken(): UnauthorizedError {
  return new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN');
}
