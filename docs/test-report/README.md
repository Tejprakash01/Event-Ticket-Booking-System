# Test report

Captured on 11 Dec 2026 from the commit that added this report. Both suites ran locally on Windows 11 and Node 24.
The backend suite ran against the Docker Postgres test database.

| Suite | Runner | Result | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- | --- | --- |
| Backend (API) | Jest 30 + Supertest | **208 passed** in 23 files | 99.22% | 95.42% | 100% | 99.38% |
| Frontend (web app) | Vitest 5 + Testing Library | **88 passed** in 13 files | 95.42% | 90.00% | 97.32% | 97.71% |

The raw output is unedited, apart from removing terminal colour codes and the local folder path. It lists every
test by name, followed by the coverage table:

- [backend.txt](backend.txt)
- [frontend.txt](frontend.txt)

## What the tests cover

**Backend.** Almost every test is an HTTP-level integration test. Supertest sends a request to the Express app,
which runs against a real PostgreSQL database. Tables are wiped between tests. There are no mocked repositories,
so validation, SQL constraints and transactions are exercised as they run in production. A few unit tests cover
logic that is hard to reach over HTTP, such as clock edge cases and config parsing.

| Area | File | Tests |
| --- | --- | --- |
| Auth | `tests/auth/register.test.ts` | 17 |
| | `tests/auth/login.test.ts` | 5 |
| | `tests/auth/authMiddleware.test.ts` | 12 |
| | `tests/auth/rateLimit.test.ts` | 3 |
| Events | `tests/events/createEvent.test.ts` | 25 |
| | `tests/events/listEvents.test.ts` | 5 |
| | `tests/events/searchEvents.test.ts` | 16 |
| | `tests/events/updateEvent.test.ts` | 13 |
| | `tests/events/deleteEvent.test.ts` | 8 |
| | `tests/events/addSeats.test.ts` | 12 |
| Bookings | `tests/bookings/bookTickets.test.ts` | 21 |
| | `tests/bookings/myBookings.test.ts` | 4 |
| | `tests/bookings/cancelBooking.test.ts` | 9 |
| | `tests/bookings/concurrentBookings.test.ts` | 3 |
| Platform | `tests/errorHandling.test.ts` | 6 |
| | `tests/httpHardening.test.ts` | 3 |
| | `tests/cors.test.ts` | 9 |
| | `tests/health.test.ts` | 1 |
| | `tests/seed/seedAdmin.test.ts` | 10 |
| Unit | `tests/unit/*.test.ts` (config, auth, event and booking services) | 26 |

Several tests fire simultaneous requests at the real database:

- Parallel bookings for the last seats never oversell an event (`concurrentBookings.test.ts`).
- A booking that races an event deletion never leaves a confirmed booking on a deleted event
  (`concurrentBookings.test.ts`).
- Two cancellations of the same booking arriving together return the seats only once (`cancelBooking.test.ts`).

**Frontend.** Most tests render whole pages through the router, with a fake API at the `fetch` boundary. They
then act as a user would: find elements by role and label, type, click and read the result. Seven files test
behaviour on pages and dialogs; the rest cover the API client, session storage and small helpers.

| File | Tests |
| --- | --- |
| `src/pages/auth.test.tsx` (login, register, guards) | 13 |
| `src/pages/EventsPage.test.tsx` (list, search, filters, booking) | 9 |
| `src/pages/MyBookingsPage.test.tsx` | 7 |
| `src/pages/AdminPage.test.tsx` | 14 |
| `src/components/BookingDialog.test.tsx` | 9 |
| `src/components/Toast.test.tsx`, `ThemeToggle.test.tsx`, `Loading.test.tsx` | 10 |
| `src/lib/api.test.ts`, `config.test.ts`, `events.test.ts` | 20 |
| `src/auth/session.test.ts` | 5 |
| `src/test/smoke.test.ts` | 1 |

## Reproducing

```bash
docker compose up -d                      # dev and test Postgres
npm run test:coverage --workspace backend
npm run test:coverage --workspace frontend
```

To regenerate `backend.txt` with every test name listed, add `-- --ci --verbose --reporters=default`. Without
those flags Jest prints only the summary when its output is not a terminal.
