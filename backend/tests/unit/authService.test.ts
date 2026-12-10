import type { UserRecord } from '../../src/domain/user';
import type { NewUser, UserRepository } from '../../src/repositories/userRepository';
import { AuthService } from '../../src/services/authService';
import type { PasswordHasher } from '../../src/services/passwordHasher';
import { TokenService } from '../../src/services/tokenService';

/** In-memory stand-in for the repository: unit tests exercise rules, not SQL. */
class FakeUserRepository implements UserRepository {
  private readonly users: UserRecord[] = [];

  async create(user: NewUser): Promise<UserRecord> {
    const record: UserRecord = { id: `user-${this.users.length + 1}`, role: 'USER', ...user };
    this.users.push(record);
    return record;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }
}

/** Records every comparison so tests can see whether hashing work was done. */
class SpyPasswordHasher implements PasswordHasher {
  readonly comparisons: string[] = [];

  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  async matches(plain: string, hash: string): Promise<boolean> {
    this.comparisons.push(hash);
    return hash === `hashed:${plain}`;
  }
}

describe('AuthService.login', () => {
  let hasher: SpyPasswordHasher;
  let service: AuthService;

  beforeEach(() => {
    hasher = new SpyPasswordHasher();
    service = new AuthService(
      new FakeUserRepository(),
      hasher,
      new TokenService('unit-test-secret-that-is-long-enough!!', '1h'),
    );
  });

  it('still performs a password comparison when the email is unknown, so response time does not reveal whether an account exists', async () => {
    await expect(
      service.login({ email: 'nobody@example.com', password: 'whatever-password' }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });

    expect(hasher.comparisons).toHaveLength(1);
  });

  it('compares against the stored hash for a known email', async () => {
    await service.register({ name: 'Ada', email: 'ada@example.com', password: 'pass-word-1' });

    await service.login({ email: 'ada@example.com', password: 'pass-word-1' });

    expect(hasher.comparisons).toEqual(['hashed:pass-word-1']);
  });
});
