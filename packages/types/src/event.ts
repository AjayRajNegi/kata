export type EventCategory = "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE";

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string; // ISO string
  ticketPrice: string;
  seatsAvailable: number;
}
