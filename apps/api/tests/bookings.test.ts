import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma, resetDatabase } from "./helpers/db.js";
import { createUserWithToken } from "./helpers/users.js";

const app = createApp();

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

let user: { id: string; token: string };
let otherUser: { id: string; token: string };

let codeCounter = 0;
async function insertEvent(
  overrides: Partial<{
    dateTime: Date;
    ticketPrice: string;
    seatsAvailable: number;
  }> = {},
) {
  codeCounter += 1;
  return prisma.event.create({
    data: {
      code: `EVT-${codeCounter}`,
      name: `Event ${codeCounter}`,
      venue: "City Arena",
      category: "CONCERT",
      dateTime: daysFromNow(10),
      ticketPrice: "25.50",
      seatsAvailable: 10,
      ...overrides,
    },
  });
}

/** Inserts a booking directly (e.g. on a past event the API won't book). */
async function insertBooking(
  userId: string,
  eventId: string,
  overrides: Partial<{
    tickets: number;
    status: "CONFIRMED" | "CANCELLED";
  }> = {},
) {
  return prisma.booking.create({
    data: { userId, eventId, tickets: 2, totalPrice: "51.00", ...overrides },
  });
}

const seatsOf = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } }))
    .seatsAvailable;

function book(token: string, eventId: string, body: Record<string, unknown>) {
  return request(app)
    .post(`/api/events/${eventId}/book`)
    .set(auth(token))
    .send(body);
}

function cancel(token: string, bookingId: string) {
  return request(app)
    .post(`/api/bookings/${bookingId}/cancel`)
    .set(auth(token));
}

beforeEach(async () => {
  await resetDatabase();
  user = await createUserWithToken("USER");
  otherUser = await createUserWithToken("USER");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authorization", () => {
  it.each([
    ["post", "/api/events/some-id/book"],
    ["get", "/api/bookings/me"],
    ["post", "/api/bookings/some-id/cancel"],
  ] as const)("requires a token for %s %s", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });
});

describe("B1 — POST /api/events/:id/book", () => {
  it("creates a confirmed booking and decrements seats", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const res = await book(user.token, event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: expect.any(String),
      eventId: event.id,
      tickets: 3,
      status: "CONFIRMED",
      bookedAt: expect.any(String),
    });
    expect(res.body.data.event).toMatchObject({
      id: event.id,
      seatsAvailable: 7,
    });
    expect(await seatsOf(event.id)).toBe(7);

    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: res.body.data.id },
    });
    expect(stored.userId).toBe(user.id);
  });

  it("locks the total price at booking time", async () => {
    const event = await insertEvent({ ticketPrice: "25.50" });

    const res = await book(user.token, event.id, { tickets: 3 });
    expect(res.body.data.totalPrice).toBe("76.50");

    await prisma.event.update({
      where: { id: event.id },
      data: { ticketPrice: "99.99" },
    });

    const mine = await request(app)
      .get("/api/bookings/me")
      .set(auth(user.token));
    expect(mine.body.data[0].totalPrice).toBe("76.50");
    expect(mine.body.data[0].event.ticketPrice).toBe("99.99");
  });

  it("allows booking every remaining seat", async () => {
    const event = await insertEvent({ seatsAvailable: 4 });

    const res = await book(user.token, event.id, { tickets: 4 });

    expect(res.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it("blocks overbooking with 409 without changing seats", async () => {
    const event = await insertEvent({ seatsAvailable: 2 });

    const res = await book(user.token, event.id, { tickets: 3 });

    expect(res.status).toBe(409);
    expect(await seatsOf(event.id)).toBe(2);
    expect(await prisma.booking.count()).toBe(0);
  });

  it("blocks booking a sold-out event", async () => {
    const event = await insertEvent({ seatsAvailable: 0 });

    const res = await book(user.token, event.id, { tickets: 1 });

    expect(res.status).toBe(409);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it("never oversells under concurrent bookings", async () => {
    const event = await insertEvent({ seatsAvailable: 5 });

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        book(user.token, event.id, { tickets: 2 }),
      ),
    );

    const succeeded = results.filter((r) => r.status === 201).length;
    expect(succeeded).toBe(2);
    expect(await seatsOf(event.id)).toBe(1);
    expect(await prisma.booking.count()).toBe(2);
  });

  it("blocks booking a past event with 400 without changing seats", async () => {
    const event = await insertEvent({
      dateTime: daysFromNow(-1),
      seatsAvailable: 10,
    });

    const res = await book(user.token, event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await prisma.booking.count()).toBe(0);
  });

  it.each([0, -1, 1.5, "2", null, undefined])(
    "rejects tickets = %p with 400 without changing seats",
    async (tickets) => {
      const event = await insertEvent({ seatsAvailable: 10 });

      const res = await book(
        user.token,
        event.id,
        tickets === undefined ? {} : { tickets },
      );

      expect(res.status).toBe(400);
      expect(res.body.details).toEqual({ fields: ["tickets"] });
      expect(await seatsOf(event.id)).toBe(10);
    },
  );

  it("blocks an event starting right now", async () => {
    const event = await insertEvent({
      dateTime: new Date(),
      seatsAvailable: 5,
    });

    const res = await book(user.token, event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it("rejects a booking whose total exceeds the maximum, without changing seats", async () => {
    const event = await insertEvent({
      ticketPrice: "99999999.99",
      seatsAvailable: 5,
    });

    const res = await book(user.token, event.id, { tickets: 2 });

    expect(res.status).toBe(400);
    expect(await seatsOf(event.id)).toBe(5);
    expect(await prisma.booking.count()).toBe(0);
  });

  it("lets admins book like any other user", async () => {
    const admin = await createUserWithToken("ADMIN");
    const event = await insertEvent();

    const res = await book(admin.token, event.id, { tickets: 1 });

    expect(res.status).toBe(201);
  });

  it("rejects a valid token whose user was deleted, without changing seats", async () => {
    const ghost = await createUserWithToken("USER");
    await prisma.user.delete({ where: { id: ghost.id } });
    const event = await insertEvent({ seatsAvailable: 5 });

    const res = await book(ghost.token, event.id, { tickets: 1 });

    expect(res.status).toBe(401);
    expect(await seatsOf(event.id)).toBe(5);
  });

  it("makes cancelled seats bookable again", async () => {
    const event = await insertEvent({ seatsAvailable: 2 });
    const first = await book(user.token, event.id, { tickets: 2 });
    expect((await book(otherUser.token, event.id, { tickets: 1 })).status).toBe(
      409,
    );

    await cancel(user.token, first.body.data.id);
    const retry = await book(otherUser.token, event.id, { tickets: 2 });

    expect(retry.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it("returns 404 for an unknown event", async () => {
    const res = await book(user.token, "does-not-exist", { tickets: 1 });
    expect(res.status).toBe(404);
  });
});

describe("B2 — GET /api/bookings/me", () => {
  it("returns only the caller's bookings, newest first, with event details", async () => {
    const eventA = await insertEvent();
    const eventB = await insertEvent();
    const first = await book(user.token, eventA.id, { tickets: 1 });
    const second = await book(user.token, eventB.id, { tickets: 2 });
    await book(otherUser.token, eventA.id, { tickets: 1 });

    const res = await request(app)
      .get("/api/bookings/me")
      .set(auth(user.token));

    expect(res.status).toBe(200);
    expect(res.body.data.map((b: { id: string }) => b.id)).toEqual([
      second.body.data.id,
      first.body.data.id,
    ]);
    expect(res.body.data[0].event).toMatchObject({
      id: eventB.id,
      code: eventB.code,
      name: eventB.name,
    });
  });

  it("includes cancelled bookings", async () => {
    const event = await insertEvent();
    await insertBooking(user.id, event.id, { status: "CANCELLED" });

    const res = await request(app)
      .get("/api/bookings/me")
      .set(auth(user.token));

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe("CANCELLED");
  });

  it("returns an empty list for a user with no bookings", async () => {
    const event = await insertEvent();
    await book(otherUser.token, event.id, { tickets: 1 });

    const res = await request(app)
      .get("/api/bookings/me")
      .set(auth(user.token));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe("B3 — POST /api/bookings/:id/cancel", () => {
  it("cancels the booking and restores seats", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.token, event.id, { tickets: 4 });
    expect(await seatsOf(event.id)).toBe(6);

    const res = await cancel(user.token, booked.body.data.id);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: booked.body.data.id,
      status: "CANCELLED",
    });
    expect(res.body.data.event.seatsAvailable).toBe(10);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("only lets the owner cancel (403 for another user)", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.token, event.id, { tickets: 2 });

    const res = await cancel(otherUser.token, booked.body.data.id);

    expect(res.status).toBe(403);
    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: booked.body.data.id },
    });
    expect(stored.status).toBe("CONFIRMED");
    expect(await seatsOf(event.id)).toBe(8);
  });

  it("does not let an admin cancel someone else's booking", async () => {
    const admin = await createUserWithToken("ADMIN");
    const event = await insertEvent();
    const booked = await book(user.token, event.id, { tickets: 1 });

    const res = await cancel(admin.token, booked.body.data.id);

    expect(res.status).toBe(403);
  });

  it("blocks cancelling after the event has started (400, seats unchanged)", async () => {
    const event = await insertEvent({
      dateTime: daysFromNow(-1),
      seatsAvailable: 8,
    });
    const booking = await insertBooking(user.id, event.id, { tickets: 2 });

    const res = await cancel(user.token, booking.id);

    expect(res.status).toBe(400);
    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(stored.status).toBe("CONFIRMED");
    expect(await seatsOf(event.id)).toBe(8);
  });

  it("blocks a double cancel with 409 and restores seats only once", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.token, event.id, { tickets: 3 });

    await cancel(user.token, booked.body.data.id);
    const res = await cancel(user.token, booked.body.data.id);

    expect(res.status).toBe(409);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("restores seats only once under concurrent cancels", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });
    const booked = await book(user.token, event.id, { tickets: 3 });

    const results = await Promise.all([
      cancel(user.token, booked.body.data.id),
      cancel(user.token, booked.body.data.id),
      cancel(user.token, booked.body.data.id),
    ]);

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it("does not let the owner of a cancelled booking re-cancel after the event", async () => {
    const event = await insertEvent({ dateTime: daysFromNow(-1) });
    const booking = await insertBooking(user.id, event.id, {
      status: "CANCELLED",
    });

    const res = await cancel(user.token, booking.id);

    expect(res.status).toBe(409);
  });

  it("returns 404 for an unknown booking", async () => {
    const res = await cancel(user.token, "does-not-exist");
    expect(res.status).toBe(404);
  });
});
