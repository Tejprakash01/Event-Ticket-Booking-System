import type { PrismaClient } from '../generated/prisma/client';
import type { Role, UserRecord } from '../domain/user';
import { guardUnique } from './errors';

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role?: Role;
}

/** Persistence boundary for users; services depend on this, not on Prisma. */
export interface UserRepository {
  /** @throws UniqueConstraintError when the email is already registered. */
  create(user: NewUser): Promise<UserRecord>;
  /** Looks up a user by their (already normalised) email. */
  findByEmail(email: string): Promise<UserRecord | null>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly db: PrismaClient) {}

  create(user: NewUser): Promise<UserRecord> {
    return guardUnique(['email'], () => this.db.user.create({ data: user }));
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }
}
