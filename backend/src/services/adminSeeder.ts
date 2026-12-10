import { prisma } from '../db/prisma';
import { PrismaUserRepository, type AdminAccountRepository } from '../repositories/userRepository';
import { registerSchema } from '../validation/authSchemas';
import { BcryptPasswordHasher, type PasswordHasher } from './passwordHasher';

export type AdminEnv = Record<string, string | undefined>;

export interface SeedResult {
  email: string;
  action: 'created' | 'updated';
}

/** Form field → the environment variable that supplies it, for error messages. */
const VARIABLE_FOR: Record<string, string> = {
  name: 'ADMIN_NAME',
  email: 'ADMIN_EMAIL',
  password: 'ADMIN_PASSWORD',
};

/**
 * Makes sure the admin account described by ADMIN_EMAIL / ADMIN_PASSWORD /
 * ADMIN_NAME exists. Runs on every deploy, so it is idempotent, and the
 * environment wins: changing ADMIN_PASSWORD and redeploying rotates it.
 * Uses the same rules as registration, so the admin can always log in.
 */
export class AdminSeeder {
  constructor(
    private readonly accounts: AdminAccountRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async seed(env: AdminEnv): Promise<SeedResult> {
    for (const variable of ['ADMIN_EMAIL', 'ADMIN_PASSWORD']) {
      if (!env[variable]?.trim()) {
        throw new Error(`${variable} is required to create the admin account`);
      }
    }
    const parsed = registerSchema.safeParse({
      name: env.ADMIN_NAME?.trim() || 'Administrator',
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    });
    if (!parsed.success) {
      const problems = parsed.error.issues.map(
        (issue) =>
          `${VARIABLE_FOR[String(issue.path[0])] ?? issue.path.join('.')}: ${issue.message}`,
      );
      throw new Error(`Invalid admin settings: ${problems.join('; ')}`);
    }

    const { name, email, password } = parsed.data;
    const action = await this.accounts.saveAdmin({
      name,
      email,
      passwordHash: await this.hasher.hash(password),
    });
    return { email, action };
  }
}

/** Convenience wiring for the CLI and tests. */
export function seedAdmin(env: AdminEnv, bcryptRounds: number): Promise<SeedResult> {
  return new AdminSeeder(
    new PrismaUserRepository(prisma),
    new BcryptPasswordHasher(bcryptRounds),
  ).seed(env);
}
