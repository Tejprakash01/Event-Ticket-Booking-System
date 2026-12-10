import { prisma } from '../../src/db/prisma';
import type { Prisma } from '../../src/generated/prisma/client';

const DAY_MS = 24 * 60 * 60 * 1000;
let sequence = 0;

/** A date `days` from now (negative for the past). */
export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

/** A valid request body for POST /api/events, with optional overrides. */
export function eventPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  sequence += 1;
  return {
    code: `EVT-${sequence}`,
    name: 'Neon Nights Live',
    venue: 'Harbour Arena',
    category: 'CONCERT',
    startsAt: daysFromNow(30).toISOString(),
    price: 49.99,
    seatsAvailable: 100,
    ...overrides,
  };
}

/**
 * Inserts an event straight into the database. Unlike the API this allows
 * any state, e.g. events that have already started.
 */
export async function insertEvent(overrides: Partial<Prisma.EventCreateInput> = {}) {
  sequence += 1;
  return prisma.event.create({
    data: {
      code: `DB-${sequence}`,
      name: `Seeded Event ${sequence}`,
      venue: 'Harbour Arena',
      category: 'CONCERT',
      startsAt: daysFromNow(30),
      priceCents: 2500,
      seatsAvailable: 100,
      ...overrides,
    },
  });
}
