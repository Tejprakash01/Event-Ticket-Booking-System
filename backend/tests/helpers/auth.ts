import { loadConfig } from '../../src/config/env';
import { prisma } from '../../src/db/prisma';
import type { Role } from '../../src/domain/user';
import { TokenService } from '../../src/services/tokenService';

const config = loadConfig();
const tokens = new TokenService(config.jwtSecret, config.jwtExpiresIn);
let sequence = 0;

export interface TestUser {
  id: string;
  email: string;
  role: Role;
  token: string;
  /** Ready-made header for `request(app).get(...).set(user.auth)`. */
  auth: { Authorization: string };
}

/**
 * Inserts a user directly (skipping bcrypt) and signs a real token for them,
 * so tests of protected endpoints stay fast and independent of /auth.
 */
export async function createUser(role: Role = 'USER'): Promise<TestUser> {
  sequence += 1;
  const user = await prisma.user.create({
    data: {
      name: `${role === 'ADMIN' ? 'Admin' : 'User'} ${sequence}`,
      email: `${role.toLowerCase()}${sequence}@example.com`,
      passwordHash: 'not-used-in-these-tests',
      role,
    },
  });
  const token = tokens.issue({ userId: user.id, role: user.role });
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    token,
    auth: { Authorization: `Bearer ${token}` },
  };
}

export const createAdmin = (): Promise<TestUser> => createUser('ADMIN');
