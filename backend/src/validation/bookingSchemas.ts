import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z.number(),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
