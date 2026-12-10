import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '../domain/user';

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
      algorithm: 'HS256',
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    });
  }
}
