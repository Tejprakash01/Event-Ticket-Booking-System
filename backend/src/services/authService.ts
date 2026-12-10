import { toPublicUser, type PublicUser } from '../domain/user';
import type { UserRepository } from '../repositories/userRepository';
import type { PasswordHasher } from './passwordHasher';
import type { TokenService } from './tokenService';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /** Creates a regular USER account. Admins are only ever created by the seed script. */
  async register({ name, email, password }: RegisterInput): Promise<AuthResult> {
    const passwordHash = await this.passwords.hash(password);
    const user = await this.users.create({ name, email, passwordHash });
    return this.authenticated(toPublicUser(user));
  }

  private authenticated(user: PublicUser): AuthResult {
    return { user, token: this.tokens.issue({ userId: user.id, role: user.role }) };
  }
}
