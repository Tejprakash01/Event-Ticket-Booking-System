import { Prisma } from '../generated/prisma/client';

/**
 * Raised by repositories when a write violates a unique constraint. It is
 * persistence-neutral, so services can react to it without knowing Prisma.
 */
export class UniqueConstraintError extends Error {
  constructor(readonly fields: string[]) {
    super(`Unique constraint failed on: ${fields.join(', ')}`);
    this.name = 'UniqueConstraintError';
  }
}

/** Prisma's error code for "Unique constraint failed". */
const PRISMA_UNIQUE_VIOLATION = 'P2002';

function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === PRISMA_UNIQUE_VIOLATION
  );
}

/**
 * Runs a write and converts Prisma's unique-violation error into a
 * UniqueConstraintError for the given fields. Other errors pass through.
 */
export async function guardUnique<T>(fields: string[], write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isPrismaUniqueViolation(error)) throw new UniqueConstraintError(fields);
    throw error;
  }
}
