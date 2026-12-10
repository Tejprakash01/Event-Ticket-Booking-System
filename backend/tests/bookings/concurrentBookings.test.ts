import request from 'supertest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/db/prisma';
import { createUser, type TestUser } from '../helpers/auth';
import { disconnectDatabase, resetDatabase } from '../helpers/database';
import { insertEvent } from '../helpers/events';

const app = createApp();

beforeEach(resetDatabase);
afterAll(disconnectDatabase);

async function createUsers(count: number): Promise<TestUser[]> {
  const users: TestUser[] = [];
  for (let i = 0; i < count; i += 1) users.push(await createUser());
  return users;
}

/** Fires every booking at once and returns the HTTP status codes, sorted. */
async function bookSimultaneously(eventId: string, users: TestUser[], tickets: number) {
  const responses = await Promise.all(
    users.map((user) =>
      request(app).post(`/api/events/${eventId}/book`).set(user.auth).send({ tickets }),
    ),
  );
  return responses.map((response) => response.status).sort();
}

describe('booking the last seats at the same time', () => {
  it('lets exactly as many bookings through as there are seats, and rejects the rest cleanly', async () => {
    const event = await insertEvent({ seatsAvailable: 5 });
    const users = await createUsers(20);

    const statuses = await bookSimultaneously(event.id, users, 1);

    expect(statuses.filter((status) => status === 201)).toHaveLength(5);
    expect(statuses.filter((status) => status === 409)).toHaveLength(15);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(5);
  });

  it('never oversells when two people each ask for more than half of the remaining seats', async () => {
    const event = await insertEvent({ seatsAvailable: 4 });
    const users = await createUsers(2);

    const statuses = await bookSimultaneously(event.id, users, 3);

    expect(statuses).toEqual([201, 409]);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(1);
  });
});

describe('deleting an event while someone books it', () => {
  it('never deletes a confirmed booking: either the delete or the booking loses', async () => {
    const [admin, user] = [await createUser('ADMIN'), await createUser()];

    // Repeat to give the two requests many chances to interleave.
    for (let round = 0; round < 10; round += 1) {
      const event = await insertEvent({ seatsAvailable: 5 });

      const [bookResponse, deleteResponse] = await Promise.all([
        request(app).post(`/api/events/${event.id}/book`).set(user.auth).send({ tickets: 1 }),
        request(app).delete(`/api/events/${event.id}`).set(admin.auth),
      ]);

      if (deleteResponse.status === 204) {
        expect(bookResponse.status).toBe(404);
      } else {
        expect(deleteResponse.status).toBe(409);
        expect(bookResponse.status).toBe(201);
        expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
      }
    }
  });
});
