import type { Booking as BookingDto } from "@repo/types";
import {
  Prisma,
  type Booking as BookingRecord,
  type Event as EventRecord,
} from "../generated/prisma/client.js";
import { HttpError } from "../middleware/errorHandler.js";
import { prisma } from "../prisma/client.js";
import { toEventDto } from "./events.js";

/** Largest value Booking.totalPrice (Decimal(10, 2)) can hold. */
const MAX_TOTAL_PRICE = new Prisma.Decimal("99999999.99");

export function toBookingDto(
  booking: BookingRecord & { event: EventRecord },
): BookingDto {
  return {
    id: booking.id,
    eventId: booking.eventId,
    event: toEventDto(booking.event),
    tickets: booking.tickets,
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
  };
}

/**
 * B1: books `tickets` seats on an event for a user.
 * Business rules 2–4: integer ≥ 1 and ≤ seatsAvailable, event not started,
 * total price locked at booking time. Seats are untouched on any rejection.
 */
export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: unknown,
): Promise<BookingDto> {
  if (
    typeof tickets !== "number" ||
    !Number.isInteger(tickets) ||
    tickets < 1
  ) {
    throw new HttpError(400, "Validation failed", { fields: ["tickets"] });
  }

  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Event not found");

    if (event.dateTime <= new Date()) {
      throw new HttpError(400, "Event has already started");
    }
    if (tickets > event.seatsAvailable) {
      throw new HttpError(409, "Not enough seats available", {
        seatsAvailable: event.seatsAvailable,
      });
    }

    const totalPrice = event.ticketPrice.mul(tickets);
    if (totalPrice.greaterThan(MAX_TOTAL_PRICE)) {
      throw new HttpError(400, "Total price exceeds the maximum per booking", {
        fields: ["tickets"],
      });
    }

    // Conditional decrement: fails (count 0) if a concurrent booking took
    // the seats after the read above, so seats can never go negative.
    const { count } = await tx.event.updateMany({
      where: { id: eventId, seatsAvailable: { gte: tickets } },
      data: { seatsAvailable: { decrement: tickets } },
    });
    if (count === 0) {
      throw new HttpError(409, "Not enough seats available");
    }

    try {
      const booking = await tx.booking.create({
        data: { userId, eventId, tickets, totalPrice },
        include: { event: true },
      });
      return toBookingDto(booking);
    } catch (err) {
      // A valid token whose user has since been deleted.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2003"
      ) {
        throw new HttpError(401, "User no longer exists");
      }
      throw err;
    }
  });
}

/** B2: the caller's bookings (all statuses), most recent first. */
export async function listUserBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: "desc" },
  });
  return bookings.map(toBookingDto);
}

/**
 * B3: cancels a booking. Business rule 5: owner only, before the event
 * starts, returns the seats, and a second cancel is rejected.
 */
export async function cancelBooking(
  userId: string,
  bookingId: string,
): Promise<BookingDto> {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });
    if (!booking) throw new HttpError(404, "Booking not found");
    if (booking.userId !== userId) {
      throw new HttpError(403, "You can only cancel your own bookings");
    }
    if (booking.status === "CANCELLED") {
      throw new HttpError(409, "Booking is already cancelled");
    }
    if (booking.event.dateTime <= new Date()) {
      throw new HttpError(400, "Event has already started");
    }

    // Conditional update guards against two concurrent cancels both
    // restoring seats.
    const { count } = await tx.booking.updateMany({
      where: { id: bookingId, status: "CONFIRMED" },
      data: { status: "CANCELLED" },
    });
    if (count === 0) {
      throw new HttpError(409, "Booking is already cancelled");
    }

    const event = await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });
    return toBookingDto({ ...booking, status: "CANCELLED", event });
  });
}
