#!/usr/bin/env node
/**
 * Fills a running API with demo events, a demo user and a few bookings,
 * using only the public API. Safe to run more than once: existing event
 * codes are skipped and bookings are only made for a user who has none.
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run demo:data [-- apiUrl]
 *
 * The admin must already exist (`npm run seed:admin --workspace backend`).
 */
const API = (process.argv[2] ?? process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const DEMO_USER = {
  name: process.env.DEMO_USER_NAME ?? 'Riya Sharma',
  email: process.env.DEMO_USER_EMAIL ?? 'riya@encore.test',
  password: process.env.DEMO_USER_PASSWORD ?? 'riya-pass-123',
};

/** A local date `days` from now at hh:mm, as ISO 8601. */
function at(days, hour, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

// prettier-ignore
const EVENTS = [
  ['NEON-26', 'Neon Nights Live', 'Harbour Arena, Mumbai', 'CONCERT', at(4, 19, 30), 1499, 240],
  ['STANDUP-26', 'Late Night Stand-up', 'The Comedy Store', 'OTHER', at(6, 21, 15), 0, 40],
  ['JSCONF-26', 'JSConf India', 'Bangalore International Centre', 'CONFERENCE', at(9, 9), 3999, 6],
  ['FINAL-26', 'Cricket League Final', 'Wankhede Stadium', 'SPORTS', at(12, 19), 2500, 0],
  ['HAMLET-26', 'Hamlet, Reimagined', 'Prithvi Theatre', 'THEATRE', at(15, 20), 899.5, 64],
  ['SUNSET-26', 'Sunset Sessions', 'Vagator Beach, Goa', 'CONCERT', at(21, 16), 2999, 1200],
];

async function call(method, path, body, token) {
  const response = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

/** Like `call`, but throws when the request fails. */
async function must(method, path, body, token) {
  const result = await call(method, path, body, token);
  if (result.status >= 400) {
    throw new Error(`${method} ${path} failed: ${JSON.stringify(result.body)}`);
  }
  return result;
}

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (the seeded admin account).');
  }
  const admin = await must('POST', '/api/auth/login', {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  if (admin.body.user.role !== 'ADMIN') throw new Error(`${ADMIN_EMAIL} is not an admin.`);

  for (const [code, name, venue, category, startsAt, price, seatsAvailable] of EVENTS) {
    const created = await call(
      'POST',
      '/api/events',
      { code, name, venue, category, startsAt, price, seatsAvailable },
      admin.body.token,
    );
    console.log(`${code}: ${created.status === 201 ? 'created' : created.body.error.message}`);
  }

  let user = await call('POST', '/api/auth/register', DEMO_USER);
  if (user.status === 409) user = await must('POST', '/api/auth/login', DEMO_USER);
  else if (user.status !== 201) throw new Error(`Could not register ${DEMO_USER.email}.`);
  const token = user.body.token;

  const mine = await must('GET', '/api/bookings/me', undefined, token);
  if (mine.body.bookings.length > 0) {
    console.log(`${DEMO_USER.email} already has bookings; leaving them as they are.`);
  } else {
    const { events } = (await must('GET', '/api/events', undefined, token)).body;
    const book = (code, tickets) => {
      const event = events.find((candidate) => candidate.code === code);
      return must('POST', `/api/events/${event.id}/book`, { tickets }, token);
    };
    await book('NEON-26', 2);
    await book('HAMLET-26', 4);
    const toCancel = await book('SUNSET-26', 1);
    await must('POST', `/api/bookings/${toCancel.body.booking.id}/cancel`, undefined, token);
    console.log(`Booked demo tickets for ${DEMO_USER.email} (one cancelled).`);
  }
  console.log(`Demo user: ${DEMO_USER.email} / ${DEMO_USER.password}`);
}

// Set the exit code rather than calling process.exit(): exiting while fetch
// sockets are still open trips a libuv assertion on Windows.
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
