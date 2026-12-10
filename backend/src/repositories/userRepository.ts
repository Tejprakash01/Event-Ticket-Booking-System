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

/** Kept apart from UserRepository: only the admin seed needs it. */
export interface AdminAccountRepository {
  /** Creates the user as an admin, or makes the existing one an admin with these details. */
  saveAdmin(user: Omit<NewUser, 'role'>): Promise<'created' | 'updated'>;
}

export class PrismaUserRepository implements UserRepository, AdminAccountRepository {
  constructor(private readonly db: PrismaClient) {}

  create(user: NewUser): Promise<UserRecord> {
    return guardUnique(['email'], () => this.db.user.create({ data: user }));
  }

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  async saveAdmin(user: Omit<NewUser, 'role'>): Promise<'created' | 'updated'> {
    // An upsert cannot report which branch ran; the seed log wants to say.
    return this.db.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: user.email } });
      if (existing) {
        await tx.user.update({ where: { email: user.email }, data: { ...user, role: 'ADMIN' } });
        return 'updated';
      }
      await tx.user.create({ data: { ...user, role: 'ADMIN' } });
      return 'created';
    });
  }
}
