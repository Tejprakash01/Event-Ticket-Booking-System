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

export function isPrismaUniqueViolation(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === PRISMA_UNIQUE_VIOLATION
  );
}
