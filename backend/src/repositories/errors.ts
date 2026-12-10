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

/** Prisma error codes this layer translates. */
const PRISMA_UNIQUE_VIOLATION = 'P2002';
const PRISMA_RECORD_NOT_FOUND = 'P2025';

function hasPrismaCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/**
 * Runs a write and converts Prisma's unique-violation error into a
 * UniqueConstraintError for the given fields. Other errors pass through.
 */
export async function guardUnique<T>(fields: string[], write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (hasPrismaCode(error, PRISMA_UNIQUE_VIOLATION)) throw new UniqueConstraintError(fields);
    throw error;
  }
}

/** Runs a write against a single record and returns null if the record does not exist. */
export async function nullIfMissing<T>(write: () => Promise<T>): Promise<T | null> {
  try {
    return await write();
  } catch (error) {
    if (hasPrismaCode(error, PRISMA_RECORD_NOT_FOUND)) return null;
    throw error;
  }
}
