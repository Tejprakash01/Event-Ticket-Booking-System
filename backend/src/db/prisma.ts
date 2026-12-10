import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * One shared Prisma client per process. Prisma 7 talks to Postgres through a
 * driver adapter (node-postgres here), which also owns the connection pool.
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
