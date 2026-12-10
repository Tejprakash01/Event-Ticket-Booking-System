import { PrismaPg } from '@prisma/adapter-pg';
import { loadConfig } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

/**
 * One shared Prisma client per process. Prisma 7 talks to Postgres through a
 * driver adapter (node-postgres here), which also owns the connection pool.
 * The URL comes from the validated config, so a missing DATABASE_URL fails
 * at startup with a clear message rather than on the first query.
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadConfig().databaseUrl }),
});
