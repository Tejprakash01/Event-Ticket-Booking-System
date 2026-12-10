import type { PrismaClient } from '../generated/prisma/client';
import type { Role, UserRecord } from '../domain/user';
import { isPrismaUniqueViolation, UniqueConstraintError } from './errors';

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

  async create(user: NewUser): Promise<UserRecord> {
    try {
      return await this.db.user.create({ data: user });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) throw new UniqueConstraintError(['email']);
      throw error;
    }
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }
}
