import type { z } from 'zod';
import { ValidationError } from '../errors/AppError';

/**
 * Parses untrusted input against a Zod schema and returns the typed,
 * normalised result. Any problems become a single 400 ValidationError that
 * lists every invalid field, so clients can fix everything in one go.
 */
export function parseInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  throw new ValidationError(
    result.error.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message,
    })),
  );
}
