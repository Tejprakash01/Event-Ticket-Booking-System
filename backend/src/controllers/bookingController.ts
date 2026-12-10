import type { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { BookingService } from '../services/bookingService';
import { bookTicketsSchema } from '../validation/bookingSchemas';
import { parseInput } from '../validation/parseInput';

/** The authenticated caller; routes using this controller always run `authenticate` first. */
function currentUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError();
  return req.user.id;
}

/** Translates HTTP requests into BookingService calls and results into responses. */
export class BookingController {
  constructor(private readonly bookings: BookingService) {}

  book = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const { tickets } = parseInput(bookTicketsSchema, req.body);
    const booking = await this.bookings.book(currentUserId(req), req.params.id, tickets);
    res.status(201).json({ booking });
  };

  mine = async (req: Request, res: Response): Promise<void> => {
    const bookings = await this.bookings.listForUser(currentUserId(req));
    res.json({ bookings });
  };

  cancel = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const booking = await this.bookings.cancel(currentUserId(req), req.params.id);
    res.json({ booking });
  };
}
