import type { Booking, EventItem, User } from '../lib/types';

/** An unsigned JWT-shaped token; the client only reads its expiry. */
export function fakeToken(expiresInSeconds = 3600): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: 'u1', exp })}.signature`;
}

export const alice: User = {
  id: 'u1',
  name: 'Alice Doe',
  email: 'alice@example.com',
  role: 'USER',
};
export const admin: User = {
  id: 'a1',
  name: 'Ada Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
};

/** Stores a signed-in session the way the app does, before rendering. */
export function signIn(user: User = alice, token = fakeToken()) {
  localStorage.setItem('session', JSON.stringify({ token, user }));
  return token;
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

export function anEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'e1',
    code: 'ROCK-26',
    name: 'Neon Nights Live',
    venue: 'Harbour Arena',
    category: 'CONCERT',
    startsAt: inDays(10),
    price: 49.5,
    seatsAvailable: 120,
    ...overrides,
  };
}

export function aBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b1',
    tickets: 2,
    unitPrice: 49.5,
    totalPrice: 99,
    status: 'CONFIRMED',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: anEvent(),
    ...overrides,
  };
}
