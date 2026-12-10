import { prisma } from '../../src/db/prisma';

/**
 * Empties every application table so each test starts from a clean slate.
 * Guarded so it can only ever run against a database whose name ends in
 * `_test`: a misconfigured env must never wipe development data.
 */
export async function resetDatabase(): Promise<void> {
  const databaseName = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(`Refusing to reset non-test database "${databaseName}"`);
  }

  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;

  const tableList = tables.map(({ tablename }) => `"public"."${tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`);
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
