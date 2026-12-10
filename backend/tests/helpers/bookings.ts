import { prisma } from '../../src/db/prisma';

interface BookingSeed {
  userId: string;
  eventId: string;
  tickets?: number;
  unitPriceCents?: number;
  bookedAt?: Date;
  cancelled?: boolean;
}

/**
 * Inserts a booking straight into the database (seats are not touched), so
 * tests can arrange histories such as old or already-cancelled bookings.
 */
export function insertBooking({
  userId,
  eventId,
  tickets = 1,
  unitPriceCents = 2500,
  bookedAt = new Date(),
  cancelled = false,
}: BookingSeed) {
  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets,
      unitPriceCents,
      totalPriceCents: BigInt(unitPriceCents) * BigInt(tickets),
      bookedAt,
      status: cancelled ? 'CANCELLED' : 'CONFIRMED',
      cancelledAt: cancelled ? bookedAt : null,
    },
  });
}
