import { ConflictError, UnauthorizedError } from '../errors/AppError';
import { toPublicUser, type PublicUser } from '../domain/user';
import { UniqueConstraintError } from '../repositories/errors';
import type { UserRepository } from '../repositories/userRepository';
import type { PasswordHasher } from './passwordHasher';
import type { TokenService } from './tokenService';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export class AuthService {
  /**
   * Hash compared against when an email is unknown, so failed logins cost the
   * same bcrypt work whether or not the account exists. Created lazily, once.
   */
  private decoyHash?: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /** Creates a regular USER account. Admins are only ever created by the seed script. */
  async register({ name, email, password }: RegisterInput): Promise<AuthResult> {
    const passwordHash = await this.passwords.hash(password);
    try {
      const user = await this.users.create({ name, email: normaliseEmail(email), passwordHash });
      return this.authenticated(toPublicUser(user));
    } catch (error) {
      // Rely on the database's unique index rather than a "check then insert",
      // which would let two simultaneous sign-ups with one email both succeed.
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw error;
    }
  }

  /**
   * Verifies credentials. Unknown emails and wrong passwords fail with the
   * same error so the endpoint cannot be used to discover registered emails.
   */
  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(normaliseEmail(email));
    const hashToCheck = user?.passwordHash ?? (await this.getDecoyHash());
    const passwordMatches = await this.passwords.matches(password, hashToCheck);

    if (!user || !passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }
    return this.authenticated(toPublicUser(user));
  }

  private getDecoyHash(): Promise<string> {
    this.decoyHash ??= this.passwords.hash('decoy-password-for-unknown-accounts');
    return this.decoyHash;
  }

  private authenticated(user: PublicUser): AuthResult {
    return { user, token: this.tokens.issue({ userId: user.id, role: user.role }) };
  }
}

/** Emails are compared case-insensitively, so they are stored in one canonical form. */
function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}
