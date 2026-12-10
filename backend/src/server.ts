import 'dotenv/config';
import { createApp } from './app';
import { loadConfig } from './config/env';
import { prisma } from './db/prisma';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const config = loadConfig();

const server = createApp(config).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});

/**
 * Hosting platforms send SIGTERM before replacing an instance (e.g. on every
 * deploy). Stop accepting connections, let in-flight requests finish, then
 * close the database pool. Force-exit if that takes too long.
 */
function shutdown(signal: NodeJS.Signals): void {
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
