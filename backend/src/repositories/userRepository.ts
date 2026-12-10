import type { PrismaClient } from '../generated/prisma/client';
import type { Role, UserRecord } from '../domain/user';

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role?: Role;
}

/** Persistence boundary for users; services depend on this, not on Prisma. */
export interface UserRepository {
  create(user: NewUser): Promise<UserRecord>;
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly db: PrismaClient) {}

  create(user: NewUser): Promise<UserRecord> {
    return this.db.user.create({ data: user });
  }
}
