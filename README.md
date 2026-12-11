# Encore: Event Ticket Booking System

Encore is a full-stack ticket booking app, built test-first for the Incubyte TDD kata. People sign up, browse
and search upcoming events, book tickets and cancel bookings. Admins run the box office: they create, edit and
delete events and add seats.

- **API:** Node.js, Express 5, TypeScript, Prisma 7 and PostgreSQL, with JWT authentication.
- **Web app:** React 19, Vite and Tailwind CSS 4. It is responsive from 360px phones to wide desktops, with
  light and dark themes.
- **Tests:** 296 automated tests (208 API, 88 web). See the [test report](docs/test-report/README.md).

> **Live demo:** [event-ticket-booking-ashen-mu.vercel.app](https://event-ticket-booking-ashen-mu.vercel.app/).
> The API runs on Render's free tier and sleeps when idle, so the first request can take up to a minute.

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Business rules](#business-rules)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Running locally](#running-locally)
- [Tests](#tests)
- [API reference](#api-reference)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [How it was built](#how-it-was-built)
- [My AI Usage](#my-ai-usage)

## Screenshots

Real captures of the app with demo data, taken with [`frontend/scripts/screenshots.mjs`](frontend/scripts/screenshots.mjs).

| | Light | Dark |
| --- | --- | --- |
| Log in | ![Login, light](docs/screenshots/login-light.png) | ![Login, dark](docs/screenshots/login-dark.png) |
| Upcoming events, search and filters | ![Events, light](docs/screenshots/events-light.png) | ![Events, dark](docs/screenshots/events-dark.png) |
| Booking tickets | ![Booking dialog, light](docs/screenshots/booking-light.png) | ![Booking dialog, dark](docs/screenshots/booking-dark.png) |
| My bookings | ![My bookings, light](docs/screenshots/my-bookings-light.png) | ![My bookings, dark](docs/screenshots/my-bookings-dark.png) |
| Admin: manage events | ![Admin, light](docs/screenshots/admin-light.png) | ![Admin, dark](docs/screenshots/admin-dark.png) |
| Admin: new event | ![New event form, light](docs/screenshots/admin-new-event-light.png) | ![New event form, dark](docs/screenshots/admin-new-event-dark.png) |

On a phone (390px wide):

| Events, light | Booking, light | Events, dark | Booking, dark |
| --- | --- | --- | --- |
| ![Events on a phone, light](docs/screenshots/phone-events-light.png) | ![Booking on a phone, light](docs/screenshots/phone-booking-light.png) | ![Events on a phone, dark](docs/screenshots/phone-events-dark.png) | ![Booking on a phone, dark](docs/screenshots/phone-booking-dark.png) |

## Features

**Everyone**

- Register and log in. Sessions use a JWT that lasts one day by default. When it expires, the app returns you
  to the login page with a message.
- Light and dark themes. The app follows the system setting until you choose one, then remembers your choice.

**Signed-in users**

- **Browse upcoming events** as ticket cards showing date, venue, category, price and seats left. Sold-out and
  already-started events are clearly marked and cannot be booked.
- **Search and filter** by name, venue, category, date range and price range, in any combination. On phones,
  the less common filters fold away behind a **Filters** button that shows how many are active.
- **Book tickets** in a dialog with a ticket counter. It shows a live total and is limited to the seats left.
- **My bookings** lists upcoming bookings, then past and cancelled ones. Each shows the price paid per ticket
  and the total. Upcoming bookings can be cancelled, which returns the seats.

**Admins**

- **Manage events** from a table (cards on smaller screens): create, edit and delete events and add seats.
- Server-side validation errors appear next to the field they belong to.

**Across the app**

- Loading, empty and error states on every page. Errors offer a retry. After 5 seconds, loading screens explain
  that the free API host may be waking up.
- Toast notifications are announced to screen readers.
- Keyboard-accessible dialogs, visible focus rings and a skip link.
- Tap targets of at least 40px on phones.

## Business rules

Every rule from the brief is enforced by the API, not just the UI, and each has tests that exercise it over
HTTP against a real database.

| Rule | How it is enforced |
| --- | --- |
| Event codes are unique | A unique index on `code`. Codes are trimmed and upper-cased first, so `rock-26` and `ROCK-26` clash. A clash returns `409 EVENT_CODE_TAKEN`. |
| Tickets are a whole number from 1 up to the seats available | Zod validation returns `400` for zero, negative, fractional or non-numeric values. The seat check is part of the atomic update below, so it cannot be raced. |
| Seats are unchanged when a booking fails | The seat decrement is a single conditional `UPDATE … WHERE seatsAvailable >= tickets AND startsAt > now`, inside a transaction with the booking insert. A failed condition changes nothing. A database `CHECK (seatsAvailable >= 0)` backs this up. |
| No booking for past or started events | The `startsAt > now` condition in the same update returns `409 EVENT_ALREADY_STARTED`. |
| A booking records the user, event, tickets, total, date and status | `bookings` stores `unitPriceCents` (the price at booking time), `totalPriceCents = unitPriceCents × tickets` as a 64-bit integer, `bookedAt` and `status` (`CONFIRMED` or `CANCELLED`). Later price changes do not affect existing bookings. |
| Only the owner can cancel, and only before the event starts | A conditional update on the booking's owner, `CONFIRMED` status and an event start in the future. Otherwise the API answers `403 NOT_BOOKING_OWNER`, `409 BOOKING_ALREADY_CANCELLED` or `409 EVENT_ALREADY_STARTED`. |
| Cancelling returns the seats, exactly once | The status flip and the seat increment share a transaction. A second, even simultaneous, cancel matches no row and returns nothing. |

Further rules the app adds:

- Money is handled as integer cents end to end, with at most two decimal places accepted.
- Admins cannot overwrite seat counts directly, because that would race with bookings. Seats change only through
  bookings, cancellations and **add seats**.
- An event with confirmed bookings cannot be deleted (`409 EVENT_HAS_BOOKINGS`). Deletion locks the event row, so
  it cannot race a booking.
- Login gives the same answer for a wrong password and an unknown email, and takes the same time for both.

## Tech stack

| Layer | Choices |
| --- | --- |
| API | Node.js, Express 5, TypeScript 6, Prisma 7 (with `@prisma/adapter-pg`), PostgreSQL 16, Zod 4, `jsonwebtoken`, `bcryptjs`, Helmet, `express-rate-limit` |
| Web | React 19, React Router, Vite 8, Tailwind CSS 4. Fonts are self-hosted: Bricolage Grotesque, Inter and JetBrains Mono. |
| Testing | Jest 30 with ts-jest and Supertest against real Postgres. Vitest 5 with Testing Library and jsdom. Playwright (`playwright-core` with installed Chrome) for screenshots and the responsive audit. |
| Tooling | npm workspaces, ESLint, Prettier, Docker Compose for local databases |
| Hosting | Render (API and Postgres) and Vercel (web app) |

## Architecture

```
React SPA (Vercel)  ──HTTPS + Bearer JWT──▶  Express API (Render)  ──▶  PostgreSQL
```

The API is layered. Each layer only talks to the one below it:

```
routes → controllers → services → repositories → Prisma / PostgreSQL
           │              │
     validation (Zod)   domain (pure types and rules: money, clock, mapping)
```

- **Routes** wire URLs to controllers and attach `authenticate` / `requireRole('ADMIN')`.
- **Controllers** parse input with Zod schemas and shape HTTP responses. They contain no business logic.
- **Services** hold the use cases: booking, cancelling, creating events and so on. They receive dependencies,
  including a clock, through their constructors, so tests can control time.
- **Repositories** own all SQL. The rules that must hold under concurrency live here as atomic conditional
  updates and row locks. Each method returns a typed outcome such as `BOOKED`, `NOT_ENOUGH_SEATS` or
  `EVENT_ALREADY_STARTED`, which the service translates into an HTTP error.
- **Errors.** Expected failures are `AppError` subclasses. A single error handler turns them, along with
  malformed JSON, oversized bodies and unknown routes, into one format:

  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Request validation failed",
      "details": [{ "field": "tickets", "message": "Tickets must be at least 1" }]
    }
  }
  ```

  Unexpected errors are logged and returned as a generic `500 INTERNAL_ERROR`, so internals never leak.

The web app keeps the same separation. The pages use small hooks (`useAsync`, `useForm`) over a typed API
client. The client attaches the token, converts the error format into an `ApiError`, and signals an expired
session so the app can log out cleanly.

## Running locally

### Prerequisites

- Node.js 20 or newer (developed on Node 24) and npm
- Docker, for the two PostgreSQL containers (development on port 5434, tests on port 5433)
- Optional: Google Chrome, for the screenshot and audit scripts

### 1. Install and start the databases

```bash
git clone <this repo> encore && cd encore
npm install                      # installs both workspaces and generates the Prisma client
docker compose up -d             # dev DB on localhost:5434, test DB on localhost:5433
```

### 2. Configure the API

```bash
cp backend/.env.example backend/.env
```

The defaults already match `docker-compose.yml`. Change `JWT_SECRET` to a long random string, and set the admin
account you want:

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | Postgres connection | the dev container |
| `JWT_SECRET` | Signs tokens. Use at least 32 characters. | placeholder: change it |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `AUTH_RATE_LIMIT_MAX` | Register and login attempts per client per 15 minutes | `20` |
| `CORS_ORIGINS` | Browser origins allowed to call the API. Required in production. | `http://localhost:5173` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | The admin account created by `seed:admin` | example values |

The web app needs no configuration in development. Vite proxies `/api` to `http://localhost:4000`.
`frontend/.env.example` documents `VITE_API_URL` for production builds.

### 3. Create the schema and the admin

```bash
npm run db:migrate --workspace backend    # apply migrations to the dev database
npm run seed:admin --workspace backend    # create (or update) the admin from ADMIN_*
```

New registrations are always regular users. The only way to get an admin is `seed:admin`, which also runs on
every production start.

### 4. Run it

In two terminals:

```bash
npm run dev:api      # API on http://localhost:4000 (restarts on change)
npm run dev:web      # web app on http://localhost:5173
```

Open http://localhost:5173 and log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, or register a new user.

### 5. Optional: demo data

With the API running:

```bash
ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run demo:data
```

This creates six events in the coming weeks (one free, one sold out, one nearly full). It also creates the demo
user `riya@encore.test` / `riya-pass-123` with three bookings, one of them cancelled. It goes through the public
API only, and is safe to run again.

### Other scripts

| Command | What it does |
| --- | --- |
| `npm test` | Runs both test suites |
| `npm run lint` / `npm run typecheck` / `npm run build` | Runs across both workspaces |
| `npm run test:coverage --workspace backend` (or `frontend`) | Tests with a coverage report |
| `npm run screenshots --workspace frontend` | Recaptures `docs/screenshots` (needs demo data and `ADMIN_*` set) |
| `npm run audit:responsive --workspace frontend` | Opens every screen at 360, 390, 768, 1024, 1280 and 1536px and fails on sideways scrolling or tap targets under 40px. Set `AUDIT_THEME=light` for the light theme. |

## Tests

```bash
docker compose up -d db-test      # the API tests need the test database
npm test
```

- **API (208 tests).** Integration tests drive the Express app over HTTP with Supertest, against a real
  PostgreSQL test database. Migrations are applied once per run, and tables are emptied between tests. Unit tests
  cover config parsing and service edge cases with controlled clocks. Concurrency tests fire simultaneous
  requests to prove there is no overselling and no double refunds.
- **Web (88 tests).** Pages are rendered through the real router and providers, with a fake API at the `fetch`
  boundary. Tests act as a user would: by role and label, typing and clicking.

Coverage when the report was captured: **API 99.4% lines and 95.4% branches; web 97.7% lines and 90.0% branches.**
The [test report](docs/test-report/README.md) has the full results, with every test listed in
[backend.txt](docs/test-report/backend.txt) and [frontend.txt](docs/test-report/frontend.txt).

## API reference

All endpoints are under `/api`, and every request and response body is JSON. Except for register, login and health,
each endpoint needs `Authorization: Bearer <token>`. Prices are in rupees with up to two decimal places. Dates are
ISO 8601 with a timezone.

| Method | Path | Who | Body / query | Success |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | anyone | | `200 {status:"ok"}` |
| `POST` | `/api/auth/register` | anyone | `{name, email, password}` (password at least 8 characters) | `201 {token, user}` |
| `POST` | `/api/auth/login` | anyone | `{email, password}` | `200 {token, user}` |
| `GET` | `/api/events` | user | | `200 {events}`: upcoming events, soonest first |
| `GET` | `/api/events/search` | user | `?name=&venue=&category=&from=&to=&minPrice=&maxPrice=` (all optional; name and venue match partially and ignore case) | `200 {events}` |
| `POST` | `/api/events` | admin | `{code, name, venue, category, startsAt, price, seatsAvailable}` | `201 {event}` |
| `PUT` | `/api/events/:id` | admin | any of `{code, name, venue, category, startsAt, price}` | `200 {event}` |
| `DELETE` | `/api/events/:id` | admin | | `204` |
| `POST` | `/api/events/:id/add-seats` | admin | `{seats}` (a whole number of at least 1) | `200 {event}` |
| `POST` | `/api/events/:id/book` | user | `{tickets}` (a whole number of at least 1) | `201 {booking}` |
| `GET` | `/api/bookings/me` | user | | `200 {bookings}`: your bookings, newest first |
| `POST` | `/api/bookings/:id/cancel` | booking owner | | `200 {booking}` with status `CANCELLED` |

`category` is one of `CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE` or `OTHER`. A booking includes `tickets`,
`unitPrice`, `totalPrice`, `status`, `bookedAt`, `cancelledAt` and the `event`.

**Error codes**

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR` (with per-field `details`), `INVALID_JSON` |
| 401 | `UNAUTHORIZED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN` (not an admin), `NOT_BOOKING_OWNER` |
| 404 | `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `EVENT_CODE_TAKEN`, `NOT_ENOUGH_SEATS`, `EVENT_ALREADY_STARTED`, `BOOKING_ALREADY_CANCELLED`, `EVENT_HAS_BOOKINGS`, `SEAT_LIMIT_EXCEEDED` |
| 413 | `PAYLOAD_TOO_LARGE` (request bodies are limited to 10 kB) |
| 429 | `TOO_MANY_REQUESTS` (register and login only, with a `Retry-After` header) |
| 500 | `INTERNAL_ERROR` |

## Deployment

The app runs as two pieces:

| Piece | Host | Config |
| --- | --- | --- |
| API (Express + Prisma) and PostgreSQL | [Render](https://render.com), free tier | [`render.yaml`](render.yaml) (Blueprint) |
| Web app (React + Vite) | [Vercel](https://vercel.com), Hobby tier | [`frontend/vercel.json`](frontend/vercel.json) |

The browser loads the web app from Vercel and calls the API on Render directly.
The API only accepts browser requests from the origins listed in `CORS_ORIGINS`.

### 1. Deploy the API and database on Render

1. Push the repository to GitHub.
2. In the Render dashboard choose **New → Blueprint** and pick the repository. Render reads `render.yaml` and plans
   two resources: the `encore-api` web service and the `encore-db` Postgres database.
3. Fill in the values Render asks for:

   | Variable | Value |
   | --- | --- |
   | `CORS_ORIGINS` | The web app's URL, e.g. `https://encore.vercel.app`. If you have not created the Vercel project yet, use `https://<project-name>.vercel.app` and correct it in step 3 below. |
   | `ADMIN_EMAIL` | Email for the admin account |
   | `ADMIN_PASSWORD` | Admin password (at least 8 characters) |

   `JWT_SECRET` is generated by Render and `DATABASE_URL` comes from the database, so you never handle them.
4. Click **Apply**. Every deploy builds only the backend workspace. Every start then runs
   `npm run start:prod`, which:
   - applies pending migrations (`prisma migrate deploy`)
   - creates or updates the admin account from `ADMIN_*`
   - starts the server.

   If the admin variables are invalid, the deploy fails with a message naming the variable.
5. Open `https://<your-api>.onrender.com/api/health`. It should return `{"status":"ok"}`. Note this URL for the next step.

### 2. Deploy the web app on Vercel

1. In Vercel choose **Add New → Project → Import Git Repository** and pick the same repository. Avoid the
   "clone" flow, which copies the code into a new repo with a single commit.
2. Set **Root Directory** to `frontend`. `vercel.json` supplies the install and build commands, the output folder,
   the fallback that sends every page URL to the app, and the security headers.
3. Point the build at your API. [`frontend/.env.production`](frontend/.env.production) sets `VITE_API_URL` to this
   project's Render URL. For your own deployment, change it there, or set `VITE_API_URL` under **Environment
   Variables**, which takes precedence. Use no trailing slash. It is read at build time, so redeploy after
   changing it.
4. Click **Deploy**.

### 3. Connect the two

1. If the Vercel URL differs from what you entered earlier, go to Render → `encore-api` → **Environment** and set
   `CORS_ORIGINS` to it. Saving restarts the service.
2. Optional: to let Vercel preview deployments use the API too, add a wildcard entry with commas between entries,
   e.g. `https://encore.vercel.app,https://encore-*-<team>.vercel.app`. A `*` matches within a single part of the
   host name, never a whole origin.
3. Sign in at the Vercel URL with `ADMIN_EMAIL` / `ADMIN_PASSWORD`. **Admin** appears in the header.

### Things to know

- **Cold starts.** Render's free web service sleeps after about 15 minutes without traffic. The first request
  afterwards can take up to a minute. Loading screens say the server is waking up after 5 seconds.
- **Database expiry.** Render's free Postgres expires 30 days after creation. Upgrade the plan or recreate it
  before then. Re-applying the Blueprint recreates the database, migrations and admin, but not the data.
- **Rotating the admin password.** Change `ADMIN_PASSWORD` on Render and restart. The environment always wins
  on start.
- **Rotating `JWT_SECRET`.** Rotating the secret signs everyone out. Users simply log in again.
- **Custom API domain.** The web app's Content-Security-Policy only allows API calls to `*.onrender.com`. If you
  put the API on another domain, add that domain to `connect-src` in `frontend/vercel.json`.
- **Rate limiting** of login and register is kept in memory. That is right for the single free instance. Running
  several instances would need a shared store.

### Checking a production build locally

These steps reproduce what Render and Vercel run, using the Docker Postgres from `docker-compose.yml`:

```bash
# API, as Render runs it (use a fresh database to exercise the migrations)
NODE_ENV=production npm ci --include=dev --workspace backend
npm run build --workspace backend
NODE_ENV=production PORT=4100 \
  DATABASE_URL=postgresql://ticketing:ticketing@localhost:5434/<fresh-db> \
  JWT_SECRET=<32+ random characters> CORS_ORIGINS=http://localhost:4173 \
  ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=change-me-please \
  npm run start:prod --workspace backend

# Web app, as Vercel builds it
npm ci --workspace frontend
VITE_API_URL=http://localhost:4100 npm run build --workspace frontend
npm run preview --workspace frontend -- --port 4173
```

`vite preview` does not apply the headers from `vercel.json`. Before this was committed, the build was also served
with those headers (CSP included) and driven end to end in Chrome. The run covered admin login, creating an event,
adding seats, registering, booking, cancelling and session expiry, with no console errors, CSP violations or
failed requests.

## Project structure

```
.
├── backend/                  Express API (npm workspace)
│   ├── prisma/               schema.prisma and SQL migrations (with CHECK constraints)
│   ├── src/
│   │   ├── config/           environment parsing and validation (fails fast)
│   │   ├── routes/           URL → controller wiring, auth guards
│   │   ├── controllers/      HTTP in/out, Zod parsing
│   │   ├── services/         use cases: auth, events, bookings, admin seeding
│   │   ├── repositories/     all database access; atomic updates and row locks
│   │   ├── domain/           types and pure helpers (money, clock, response mapping)
│   │   ├── validation/       Zod schemas
│   │   ├── middleware/       authenticate, requireRole, CORS, rate limit, error handler
│   │   ├── errors/           AppError hierarchy
│   │   ├── scripts/          seedAdmin CLI
│   │   ├── app.ts            builds the Express app (dependency injection)
│   │   └── server.ts         starts it, with graceful shutdown
│   └── tests/                auth/, events/, bookings/, unit/, seed/ + shared helpers
├── frontend/                 React web app (npm workspace)
│   ├── src/
│   │   ├── pages/            Login, Register, Events, MyBookings, Admin, NotFound
│   │   ├── components/       UI kit, ticket cards, dialogs, search panel, layout
│   │   ├── auth/             session storage, AuthContext, route guards
│   │   ├── lib/              API client, hooks (useAsync, useForm), formatting, theme
│   │   └── test/             fake API, fixtures, render helpers
│   ├── scripts/              screenshots and responsive audit (Playwright)
│   └── vercel.json           Vercel build, SPA fallback, security headers
├── scripts/demo-data.mjs     fills a running API with demo data
├── docs/
│   ├── screenshots/          README screenshots, light and dark
│   └── test-report/          test results and coverage
├── prompts/                  exported AI chat history (see "My AI Usage")
├── docker-compose.yml        dev and test PostgreSQL
└── render.yaml               Render Blueprint for the API and database
```

## How it was built

The project was built in phases: setup, auth, events, bookings, a refactor pass, the web app, deployment and
then docs. Each phase was reviewed before the next began.

Backend features followed **red, green, refactor**, and the git history shows it. A `test(...)` commit adds
failing tests for one behaviour. A `feat(...)` commit makes them pass. `refactor(...)` commits tidy up with the
tests still green. There are 41 test commits, including some for regressions found along the way. Each red
step was checked to fail for the right reason before the code was written.

The web app was built the same way where behaviour was involved: forms, booking, cancelling, admin actions,
session expiry and filters. Purely visual work was checked in a real browser instead, using the screenshot and
responsive-audit scripts in `frontend/scripts`.

## My AI Usage

### Tools used

- **Claude Code** (Anthropic's coding agent, running Claude Opus models) inside VS Code. It was used for
  the whole project, from the first commit to these docs.

<!-- TODO: list any other AI tools you used (for example ChatGPT or Copilot), if any. -->

### How I used it

I worked with Claude Code as a pair programmer that did most of the typing. I set the rules and reviewed the
work at the end of each phase.

- **Ground rules first.** Before any code, I gave Claude the brief and a set of constraints:
  - work in phases and stop after each one for my review
  - strict red, green, refactor commits
  - real tests only, never tests written just to pass
  - don't push
  - ask before installing anything globally or deleting anything
  - keep the AI co-author trailer on every commit
- **Planning.** Claude proposed the architecture, data model and phase plan. Examples include integer cents for
  money, conditional atomic updates for seat counts, and a separate test database. I approved the plan before
  setup started.
- **Test-first implementation.** For each behaviour, Claude wrote the failing test, ran it to show it failed for
  the right reason, committed it, and then wrote the implementation. Green and refactor commits were made only
  after the type check, lint and full test suite passed. Every commit carries
  `Co-authored-by: Claude <noreply@anthropic.com>`.
- **Debugging.** Claude diagnosed environment problems as they came up:
  - getting Jest to load the Prisma 7 client
  - a port clash with a local Postgres
  - an intermittently failing jest-dom setup, found by rerunning the suite until it reproduced
  - a Node crash on Windows when scripts exit while sockets are open
- **Hardening.** Beyond the brief, Claude looked for race conditions and security gaps. Each finding became a
  failing test first: concurrent overbooking, double cancellation, deleting an event mid-booking, timing-safe login,
  oversized bodies and rate limiting.
- **UI and responsive work.** Claude designed the "Encore" look and built the pages. It then checked them in a
  real Chrome at six widths (360–1536px) in both themes. It used its own Playwright audit that flags sideways
  scrolling and small tap targets, and fixed what it found.
- **Deployment.** Claude wrote the Render Blueprint and Vercel config. It verified them by building from a clean
  clone and running the production start against a fresh database. It also served the build with the real
  security headers, and ran the whole flow across origins in Chrome.
- **Docs.** Claude drafted this README and the test report, and generated the screenshots from the running app.
  It kept these docs to facts it had checked against the code and test output.

### Reflection

<!-- TODO: your reflection on how AI affected your workflow: what helped, what you had to correct or watch
     closely, what you would do differently. -->

_TODO_

### Chat history

The [`prompts/`](prompts/) folder holds the exported Claude Code sessions, unedited except for redacted
credentials, personal details and local paths.
