import type { Booking } from './types';

/** A booking can be cancelled while confirmed and before its event starts (API rule). */
export function isCancellable(booking: Booking, now: Date = new Date()): boolean {
  return (
    booking.status === 'CONFIRMED' && new Date(booking.event.startsAt).getTime() > now.getTime()
  );
}

/** Splits bookings into still-to-come and history, keeping the API's order. */
export function groupBookings(bookings: Booking[], now: Date = new Date()) {
  const upcoming = bookings.filter((booking) => isCancellable(booking, now));
  const history = bookings.filter((booking) => !isCancellable(booking, now));
  return { upcoming, history };
}
