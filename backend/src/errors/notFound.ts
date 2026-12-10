import { NotFoundError } from './AppError';

/** 404s shared by several services, so codes and wording stay identical everywhere. */
export const eventNotFound = (): NotFoundError =>
  new NotFoundError('Event not found', 'EVENT_NOT_FOUND');

export const bookingNotFound = (): NotFoundError =>
  new NotFoundError('Booking not found', 'BOOKING_NOT_FOUND');
