import { z } from 'zod';
import { MAX_SEATS } from '../domain/event';

/** Seats requested: a whole number of at least 1. Strings like "2" are not coerced. */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({ error: 'Tickets must be a number' })
    .int('Tickets must be a whole number')
    .min(1, 'Book at least 1 ticket')
    .max(MAX_SEATS, `Tickets must be at most ${MAX_SEATS}`),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
