import { z } from 'zod';
import { EVENT_CATEGORIES } from '../domain/event';

export const createEventSchema = z.object({
  code: z.string().trim().toUpperCase(),
  name: z.string().trim(),
  venue: z.string().trim(),
  category: z.enum(EVENT_CATEGORIES),
  startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  price: z.number(),
  seatsAvailable: z.number(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
