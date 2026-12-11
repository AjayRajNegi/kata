import type { EventCategory } from "@repo/types";

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const priceFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

/** Formats a decimal string such as "49.90". The design does not fix a currency. */
export function formatPrice(amount: string | number): string {
  return priceFormat.format(Number(amount));
}

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  CONCERT: "Concert",
  CONFERENCE: "Conference",
  SPORTS: "Sports",
  THEATRE: "Theatre",
};

/** Price × tickets computed in whole cents, returned as a 2-decimal string. */
export function totalPrice(ticketPrice: string, tickets: number): string {
  const cents = Math.round(Number(ticketPrice) * 100) * tickets;
  return (cents / 100).toFixed(2);
}
