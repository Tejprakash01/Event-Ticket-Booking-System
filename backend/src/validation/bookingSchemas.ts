import { z } from 'zod';
import { positiveSeatCount } from './seatCount';

export const bookTicketsSchema = z.object({ tickets: positiveSeatCount('Tickets') });

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
