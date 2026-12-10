import { toEventResponse, type EventRecord, type EventResponse } from './event';
import { fromCents } from './money';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

/** A booking as stored, together with its event. */
export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceCents: number;
  totalPriceCents: bigint;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event: EventRecord;
}

/** A booking as the API returns it. */
export interface BookingResponse {
  id: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: EventResponse;
}

export function toBookingResponse(booking: BookingRecord): BookingResponse {
  return {
    id: booking.id,
    tickets: booking.tickets,
    unitPrice: fromCents(booking.unitPriceCents),
    // Totals are bounded far below Number.MAX_SAFE_INTEGER, so this is exact.
    totalPrice: fromCents(Number(booking.totalPriceCents)),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    event: toEventResponse(booking.event),
  };
}
