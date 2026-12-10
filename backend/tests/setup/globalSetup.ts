import { execSync } from 'node:child_process';
import path from 'node:path';
import dotenv from 'dotenv';

/**
 * Runs once before the whole suite: brings the test database schema up to
 * date by applying the same migrations production uses.
 */
export default function globalSetup(): void {
  const env = dotenv.config({
    path: path.resolve(__dirname, '../../.env.test'),
    quiet: true,
  }).parsed;
  execSync('npx prisma migrate deploy', {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, ...env },
    stdio: 'ignore',
  });
}
