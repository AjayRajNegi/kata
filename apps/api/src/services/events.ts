import type { Event as EventDto, EventCategory } from "@repo/types";
import {
  Prisma,
  type Event as EventRecord,
} from "../generated/prisma/client.js";
import { HttpError } from "../middleware/errorHandler.js";
import { prisma } from "../prisma/client.js";

export const EVENT_CATEGORIES: readonly EventCategory[] = [
  "CONCERT",
  "CONFERENCE",
  "SPORTS",
  "THEATRE",
];

/** Non-negative amount with at most 2 decimals that fits Decimal(10, 2). */
const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

/** Largest value a Postgres INTEGER column (seat counts) can hold. */
export const MAX_SEATS = 2_147_483_647;

export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: string;
  seatsAvailable: number;
}

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  dateFrom?: Date;
  dateTo?: Date;
  priceMin?: string;
  priceMax?: string;
}

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

export function toEventDto(event: EventRecord): EventDto {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: event.dateTime.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    seatsAvailable: event.seatsAvailable,
  };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function parsePrice(value: unknown): string | undefined {
  if (typeof value !== "number" && typeof value !== "string") return undefined;
  const text = String(value).trim();
  return PRICE_PATTERN.test(text) ? text : undefined;
}

function parseDate(value: unknown): Date | undefined {
  if (!isNonEmptyString(value)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function isCategory(value: unknown): value is EventCategory {
  return (
    typeof value === "string" &&
    (EVENT_CATEGORIES as readonly string[]).includes(value)
  );
}

/**
 * Validates a create/update body. Every field is required.
 * Throws HttpError(400) listing every invalid field.
 */
export function parseEventInput(body: unknown): EventInput {
  const source =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const invalid: string[] = [];

  const { code, name, venue, category, seatsAvailable } = source;
  if (!isNonEmptyString(code)) invalid.push("code");
  if (!isNonEmptyString(name)) invalid.push("name");
  if (!isNonEmptyString(venue)) invalid.push("venue");
  if (!isCategory(category)) invalid.push("category");
  const dateTime = parseDate(source["dateTime"]);
  if (!dateTime) invalid.push("dateTime");
  const ticketPrice = parsePrice(source["ticketPrice"]);
  if (ticketPrice === undefined) invalid.push("ticketPrice");
  if (
    typeof seatsAvailable !== "number" ||
    !Number.isInteger(seatsAvailable) ||
    seatsAvailable < 0 ||
    seatsAvailable > MAX_SEATS
  ) {
    invalid.push("seatsAvailable");
  }

  if (invalid.length > 0) {
    throw new HttpError(400, "Validation failed", { fields: invalid });
  }

  return {
    code: (code as string).trim(),
    name: (name as string).trim(),
    venue: (venue as string).trim(),
    category: category as EventCategory,
    dateTime: dateTime as Date,
    ticketPrice: ticketPrice as string,
    seatsAvailable: seatsAvailable as number,
  };
}

/**
 * Validates search query params. All are optional; any present must be valid.
 * Throws HttpError(400) listing every invalid param.
 */
export function parseSearchFilters(
  query: Record<string, unknown>,
): EventSearchFilters {
  const filters: EventSearchFilters = {};
  const invalid: string[] = [];

  for (const key of ["name", "venue"] as const) {
    const value = query[key];
    if (value === undefined) continue;
    if (isNonEmptyString(value)) filters[key] = value.trim();
    else invalid.push(key);
  }

  if (query["category"] !== undefined) {
    if (isCategory(query["category"])) filters.category = query["category"];
    else invalid.push("category");
  }

  for (const key of ["dateFrom", "dateTo"] as const) {
    if (query[key] === undefined) continue;
    const date = parseDate(query[key]);
    if (date) filters[key] = date;
    else invalid.push(key);
  }

  for (const key of ["priceMin", "priceMax"] as const) {
    if (query[key] === undefined) continue;
    const price = parsePrice(query[key]);
    if (price !== undefined) filters[key] = price;
    else invalid.push(key);
  }

  if (invalid.length > 0) {
    throw new HttpError(400, "Invalid search parameters", { fields: invalid });
  }
  return filters;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

function isPrismaError(err: unknown, code: string): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === code
  );
}

const duplicateCode = () =>
  new HttpError(409, "An event with this code already exists");
const eventNotFound = () => new HttpError(404, "Event not found");

// ---------------------------------------------------------------------------
// Operations
// ---------------------------------------------------------------------------

/** E1: events that have not started yet, soonest first. */
export async function listUpcomingEvents(): Promise<EventDto[]> {
  const events = await prisma.event.findMany({
    where: { dateTime: { gt: new Date() } },
    orderBy: { dateTime: "asc" },
  });
  return events.map(toEventDto);
}

/** E2 */
export async function createEvent(input: EventInput): Promise<EventDto> {
  const existing = await prisma.event.findUnique({
    where: { code: input.code },
  });
  if (existing) throw duplicateCode();

  try {
    return toEventDto(await prisma.event.create({ data: input }));
  } catch (err) {
    // Another request created the same code between the check and the insert.
    if (isPrismaError(err, "P2002")) throw duplicateCode();
    throw err;
  }
}

/** E3: replaces all fields of an existing event. */
export async function updateEvent(
  id: string,
  input: EventInput,
): Promise<EventDto> {
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw eventNotFound();

  const sameCode = await prisma.event.findUnique({
    where: { code: input.code },
  });
  if (sameCode && sameCode.id !== id) throw duplicateCode();

  try {
    return toEventDto(
      await prisma.event.update({ where: { id }, data: input }),
    );
  } catch (err) {
    if (isPrismaError(err, "P2002")) throw duplicateCode();
    if (isPrismaError(err, "P2025")) throw eventNotFound();
    throw err;
  }
}

/** E4 */
export async function deleteEvent(id: string): Promise<void> {
  try {
    await prisma.event.delete({ where: { id } });
  } catch (err) {
    if (isPrismaError(err, "P2025")) throw eventNotFound();
    // Booking.eventId references Event with ON DELETE RESTRICT.
    if (isPrismaError(err, "P2003")) {
      throw new HttpError(409, "Cannot delete an event that has bookings");
    }
    throw err;
  }
}

/** E5: upcoming events matching every given filter, soonest first. */
export async function searchEvents(
  filters: EventSearchFilters,
): Promise<EventDto[]> {
  const where: Prisma.EventWhereInput = {
    AND: [
      { dateTime: { gt: new Date() } },
      filters.dateFrom ? { dateTime: { gte: filters.dateFrom } } : {},
      filters.dateTo ? { dateTime: { lte: filters.dateTo } } : {},
      filters.name
        ? { name: { contains: filters.name, mode: "insensitive" } }
        : {},
      filters.venue
        ? { venue: { contains: filters.venue, mode: "insensitive" } }
        : {},
      filters.category ? { category: filters.category } : {},
      filters.priceMin !== undefined
        ? { ticketPrice: { gte: filters.priceMin } }
        : {},
      filters.priceMax !== undefined
        ? { ticketPrice: { lte: filters.priceMax } }
        : {},
    ],
  };

  const events = await prisma.event.findMany({
    where,
    orderBy: { dateTime: "asc" },
  });
  return events.map(toEventDto);
}

/** E6 */
export async function addSeats(id: string, seats: unknown): Promise<EventDto> {
  if (
    typeof seats !== "number" ||
    !Number.isInteger(seats) ||
    seats < 1 ||
    seats > MAX_SEATS
  ) {
    throw new HttpError(400, "Validation failed", { fields: ["seats"] });
  }

  // Conditional increment so the total can never overflow the INTEGER column.
  const { count } = await prisma.event.updateMany({
    where: { id, seatsAvailable: { lte: MAX_SEATS - seats } },
    data: { seatsAvailable: { increment: seats } },
  });

  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw eventNotFound();
  if (count === 0) {
    throw new HttpError(400, "Seat count would exceed the maximum", {
      fields: ["seats"],
    });
  }
  return toEventDto(event);
}
