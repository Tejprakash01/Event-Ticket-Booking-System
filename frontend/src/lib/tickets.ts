/**
 * Checks a ticket quantity typed by the user, with the same rules as the
 * API: a whole number from 1 up to the seats left.
 * Returns the count, or an error message.
 */
export function parseTicketCount(
  raw: string,
  seatsAvailable: number,
): { tickets: number; error?: undefined } | { tickets?: undefined; error: string } {
  const value = raw.trim();
  if (value === '') return { error: 'Choose at least 1 ticket' };
  const count = Number(value);
  if (!Number.isFinite(count)) return { error: 'Enter a number of tickets' };
  if (!Number.isInteger(count)) return { error: 'Tickets must be a whole number' };
  if (count < 1) return { error: 'Choose at least 1 ticket' };
  if (count > seatsAvailable) {
    return {
      error:
        seatsAvailable === 1
          ? 'Only 1 seat is left for this event'
          : `Only ${seatsAvailable} seats are left for this event`,
    };
  }
  return { tickets: count };
}

/** price × tickets without floating-point drift (prices have at most 2 decimals). */
export function ticketTotal(price: number, tickets: number): number {
  return (Math.round(price * 100) * tickets) / 100;
}
