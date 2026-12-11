import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma, resetDatabase } from "./helpers/db.js";
import { createUserWithToken } from "./helpers/users.js";

const app = createApp();

const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString();

let adminToken: string;
let userToken: string;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

function eventBody(overrides: Record<string, unknown> = {}) {
  return {
    code: "EVT-001",
    name: "Summer Rock Night",
    venue: "City Arena",
    category: "CONCERT",
    dateTime: daysFromNow(10),
    ticketPrice: "49.99",
    seatsAvailable: 100,
    ...overrides,
  };
}

/** Inserts an event straight into the database (bypasses the API). */
async function insertEvent(overrides: Record<string, unknown> = {}) {
  const body = eventBody(overrides);
  return prisma.event.create({
    data: {
      ...body,
      dateTime: new Date(body.dateTime as string),
    } as Parameters<typeof prisma.event.create>[0]["data"],
  });
}

beforeEach(async () => {
  await resetDatabase();
  adminToken = (await createUserWithToken("ADMIN")).token;
  userToken = (await createUserWithToken("USER")).token;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authorization", () => {
  it("requires a token to list events", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(401);
  });

  it("requires a token to search events", async () => {
    const res = await request(app).get("/api/events/search");
    expect(res.status).toBe(401);
  });

  it.each([
    ["post", "/api/events"],
    ["put", "/api/events/some-id"],
    ["delete", "/api/events/some-id"],
    ["post", "/api/events/some-id/add-seats"],
  ] as const)("rejects non-admins on %s %s with 403", async (method, path) => {
    const res = await request(app)[method](path).set(auth(userToken)).send({});
    expect(res.status).toBe(403);
  });
});

describe("E1 — GET /api/events", () => {
  it("returns only future events, sorted by date ascending", async () => {
    await insertEvent({ code: "LATER", dateTime: daysFromNow(20) });
    await insertEvent({ code: "PAST", dateTime: daysFromNow(-1) });
    await insertEvent({ code: "SOON", dateTime: daysFromNow(2) });

    const res = await request(app).get("/api/events").set(auth(userToken));

    expect(res.status).toBe(200);
    expect(res.body.data.map((e: { code: string }) => e.code)).toEqual([
      "SOON",
      "LATER",
    ]);
  });

  it("returns events in the shared Event shape", async () => {
    const created = await insertEvent();

    const res = await request(app).get("/api/events").set(auth(userToken));

    expect(res.body.data).toEqual([
      {
        id: created.id,
        code: "EVT-001",
        name: "Summer Rock Night",
        venue: "City Arena",
        category: "CONCERT",
        dateTime: created.dateTime.toISOString(),
        ticketPrice: "49.99",
        seatsAvailable: 100,
      },
    ]);
  });

  it("returns an empty list when there are no upcoming events", async () => {
    const res = await request(app).get("/api/events").set(auth(userToken));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe("E2 — POST /api/events", () => {
  it("creates an event", async () => {
    const res = await request(app)
      .post("/api/events")
      .set(auth(adminToken))
      .send(eventBody());

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: expect.any(String),
      code: "EVT-001",
      ticketPrice: "49.99",
      seatsAvailable: 100,
    });
    expect(await prisma.event.count()).toBe(1);
  });

  it("accepts a numeric ticket price", async () => {
    const res = await request(app)
      .post("/api/events")
      .set(auth(adminToken))
      .send(eventBody({ ticketPrice: 20 }));

    expect(res.status).toBe(201);
    expect(res.body.data.ticketPrice).toBe("20.00");
  });

  it("rejects a duplicate code with 409", async () => {
    await insertEvent({ code: "DUP" });

    const res = await request(app)
      .post("/api/events")
      .set(auth(adminToken))
      .send(eventBody({ code: "DUP", name: "Another" }));

    expect(res.status).toBe(409);
    expect(await prisma.event.count()).toBe(1);
  });

  it.each([
    "code",
    "name",
    "venue",
    "category",
    "dateTime",
    "ticketPrice",
    "seatsAvailable",
  ])("rejects a missing %s with 400", async (field) => {
    const body: Record<string, unknown> = eventBody();
    delete body[field];

    const res = await request(app)
      .post("/api/events")
      .set(auth(adminToken))
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ fields: [field] });
    expect(await prisma.event.count()).toBe(0);
  });

  it.each([
    ["code", "   "],
    ["category", "OPERA"],
    ["dateTime", "not-a-date"],
    ["ticketPrice", -5],
    ["ticketPrice", "12.345"],
    ["ticketPrice", "abc"],
    ["seatsAvailable", -1],
    ["seatsAvailable", 2.5],
    ["seatsAvailable", "10"],
    ["seatsAvailable", 2_147_483_648],
    ["ticketPrice", "123456789"],
    ["name", 42],
  ])("rejects an invalid %s (%p) with 400", async (field, value) => {
    const res = await request(app)
      .post("/api/events")
      .set(auth(adminToken))
      .send(eventBody({ [field]: value }));

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ fields: [field] });
  });
});

describe("E3 — PUT /api/events/:id", () => {
  it("updates every field of an event", async () => {
    const event = await insertEvent();
    const update = eventBody({
      code: "EVT-002",
      name: "Renamed",
      venue: "New Hall",
      category: "THEATRE",
      ticketPrice: "10.50",
      seatsAvailable: 5,
    });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send(update);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: event.id,
      code: "EVT-002",
      name: "Renamed",
      venue: "New Hall",
      category: "THEATRE",
      ticketPrice: "10.50",
      seatsAvailable: 5,
    });
  });

  it("allows an event to keep its own code", async () => {
    const event = await insertEvent({ code: "SAME" });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send(eventBody({ code: "SAME", name: "Renamed" }));

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("Renamed");
  });

  it("rejects a code that belongs to another event with 409", async () => {
    await insertEvent({ code: "TAKEN" });
    const event = await insertEvent({ code: "MINE" });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send(eventBody({ code: "TAKEN" }));

    expect(res.status).toBe(409);
    const unchanged = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchanged.code).toBe("MINE");
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(app)
      .put("/api/events/does-not-exist")
      .set(auth(adminToken))
      .send(eventBody());

    expect(res.status).toBe(404);
  });

  it("validates the body with 400", async () => {
    const event = await insertEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send(eventBody({ seatsAvailable: -3 }));

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ fields: ["seatsAvailable"] });
  });
});

describe("E3 — updates and existing bookings", () => {
  it("does not change the locked price of existing bookings", async () => {
    const event = await insertEvent({ ticketPrice: "10.00" });
    const { id: userId } = await createUserWithToken("USER");
    const booking = await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 2, totalPrice: "20.00" },
    });

    await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send(eventBody({ code: event.code, ticketPrice: "99.00" }));

    const stored = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
    });
    expect(stored.totalPrice.toFixed(2)).toBe("20.00");
  });
});

describe("E4 — DELETE /api/events/:id", () => {
  it("deletes an event", async () => {
    const event = await insertEvent();

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set(auth(adminToken));

    expect(res.status).toBe(200);
    expect(await prisma.event.count()).toBe(0);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(app)
      .delete("/api/events/does-not-exist")
      .set(auth(adminToken));

    expect(res.status).toBe(404);
  });

  it("rejects deleting an event that has bookings with 409", async () => {
    const event = await insertEvent();
    const { id: userId } = await createUserWithToken("USER");
    await prisma.booking.create({
      data: { userId, eventId: event.id, tickets: 1, totalPrice: "49.99" },
    });

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set(auth(adminToken));

    expect(res.status).toBe(409);
    expect(await prisma.event.count()).toBe(1);
  });
});

describe("E5 — GET /api/events/search", () => {
  beforeEach(async () => {
    await insertEvent({
      code: "ROCK",
      name: "Summer Rock Night",
      venue: "City Arena",
      category: "CONCERT",
      dateTime: daysFromNow(5),
      ticketPrice: "50.00",
    });
    await insertEvent({
      code: "TECH",
      name: "Tech Summit",
      venue: "Expo Center",
      category: "CONFERENCE",
      dateTime: daysFromNow(15),
      ticketPrice: "200.00",
    });
    await insertEvent({
      code: "FOOT",
      name: "Cup Final",
      venue: "City Stadium",
      category: "SPORTS",
      dateTime: daysFromNow(30),
      ticketPrice: "80.00",
    });
    await insertEvent({
      code: "OLD",
      name: "Old Rock Night",
      venue: "City Arena",
      category: "CONCERT",
      dateTime: daysFromNow(-2),
      ticketPrice: "40.00",
    });
  });

  async function search(query: Record<string, string>) {
    const res = await request(app)
      .get("/api/events/search")
      .query(query)
      .set(auth(userToken));
    return {
      status: res.status,
      body: res.body,
      codes: (res.body.data ?? []).map((e: { code: string }) => e.code),
    };
  }

  it("returns all upcoming events, sorted by date, with no filters", async () => {
    const { status, codes } = await search({});
    expect(status).toBe(200);
    expect(codes).toEqual(["ROCK", "TECH", "FOOT"]);
  });

  it("filters by name (partial, case-insensitive)", async () => {
    expect((await search({ name: "rock" })).codes).toEqual(["ROCK"]);
  });

  it("filters by venue (partial, case-insensitive)", async () => {
    expect((await search({ venue: "city" })).codes).toEqual(["ROCK", "FOOT"]);
  });

  it("filters by category", async () => {
    expect((await search({ category: "CONFERENCE" })).codes).toEqual(["TECH"]);
  });

  it("filters by dateFrom", async () => {
    expect((await search({ dateFrom: daysFromNow(10) })).codes).toEqual([
      "TECH",
      "FOOT",
    ]);
  });

  it("filters by dateTo", async () => {
    expect((await search({ dateTo: daysFromNow(10) })).codes).toEqual(["ROCK"]);
  });

  it("filters by priceMin (inclusive)", async () => {
    expect((await search({ priceMin: "80" })).codes).toEqual(["TECH", "FOOT"]);
  });

  it("filters by priceMax (inclusive)", async () => {
    expect((await search({ priceMax: "80.00" })).codes).toEqual([
      "ROCK",
      "FOOT",
    ]);
  });

  it("combines filters", async () => {
    const { codes } = await search({
      venue: "city",
      category: "SPORTS",
      dateFrom: daysFromNow(1),
      dateTo: daysFromNow(60),
      priceMin: "60",
      priceMax: "100",
    });
    expect(codes).toEqual(["FOOT"]);
  });

  it("rejects a repeated parameter with 400", async () => {
    const res = await request(app)
      .get("/api/events/search?name=rock&name=tech")
      .set(auth(userToken));

    expect(res.status).toBe(400);
    expect(res.body.details).toEqual({ fields: ["name"] });
  });

  it("returns nothing when priceMin is above priceMax", async () => {
    expect((await search({ priceMin: "100", priceMax: "10" })).codes).toEqual(
      [],
    );
  });

  it("never returns past events", async () => {
    expect((await search({ name: "Old" })).codes).toEqual([]);
  });

  it.each([
    ["category", "OPERA"],
    ["dateFrom", "not-a-date"],
    ["dateTo", "nope"],
    ["priceMin", "-1"],
    ["priceMax", "abc"],
  ])("rejects an invalid %s with 400", async (param, value) => {
    const { status, body } = await search({ [param]: value });
    expect(status).toBe(400);
    expect(body.details).toEqual({ fields: [param] });
  });
});

describe("E6 — POST /api/events/:id/add-seats", () => {
  it("adds seats to an event", async () => {
    const event = await insertEvent({ seatsAvailable: 10 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 5 });

    expect(res.status).toBe(200);
    expect(res.body.data.seatsAvailable).toBe(15);
  });

  it.each([0, -3, 1.5, "5", undefined])(
    "rejects seats = %p with 400 without changing seats",
    async (seats) => {
      const event = await insertEvent({ seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(auth(adminToken))
        .send(seats === undefined ? {} : { seats });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(unchanged.seatsAvailable).toBe(10);
    },
  );

  it("rejects a count that would overflow the seat total, without changing seats", async () => {
    const event = await insertEvent({ seatsAvailable: 2_147_483_000 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 1_000 });

    expect(res.status).toBe(400);
    const unchanged = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(unchanged.seatsAvailable).toBe(2_147_483_000);
  });

  it("allows adding seats to a sold-out event", async () => {
    const event = await insertEvent({ seatsAvailable: 0 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 3 });

    expect(res.status).toBe(200);
    expect(res.body.data.seatsAvailable).toBe(3);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(app)
      .post("/api/events/does-not-exist/add-seats")
      .set(auth(adminToken))
      .send({ seats: 5 });

    expect(res.status).toBe(404);
  });
});
