import type { Event } from "./event.js";

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export interface Booking {
  id: string;
  eventId: string;
  event: Event;
  tickets: number;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
}
