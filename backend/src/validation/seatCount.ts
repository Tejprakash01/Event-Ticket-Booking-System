import { z } from 'zod';
import { MAX_SEATS } from '../domain/event';

/**
 * A positive whole number of seats (tickets to book, seats to add).
 * JSON numbers only: strings like "2" are rejected rather than coerced.
 */
export const positiveSeatCount = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`)
    .max(MAX_SEATS, `${label} must be at most ${MAX_SEATS}`);
