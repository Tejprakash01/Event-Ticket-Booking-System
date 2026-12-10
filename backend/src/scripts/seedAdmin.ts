/**
 * `npm run seed:admin` (and part of `npm run start:prod`): creates or
 * updates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME.
 * Exits non-zero on bad settings so a deploy fails loudly instead of
 * starting without an admin.
 */
import 'dotenv/config';
import { loadConfig } from '../config/env';
import { prisma } from '../db/prisma';
import { seedAdmin } from '../services/adminSeeder';

async function main(): Promise<void> {
  const config = loadConfig();
  const { email, action } = await seedAdmin(process.env, config.bcryptRounds);
  console.log(`Admin account ${email} ${action}.`);
}

main()
  .catch((error: unknown) => {
    console.error(`Admin seed failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
