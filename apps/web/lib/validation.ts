/**
 * P3: client-side checks that mirror the API's validation and business
 * rules, so obvious mistakes are caught without a round trip. The API
 * remains the authority and re-checks everything.
 */
import type { EventCategory } from "@repo/types";

export type FieldErrors<F extends string> = Partial<Record<F, string>>;

/** Postgres INTEGER maximum (seat counts). */
export const MAX_INT = 2_147_483_647;
/** Matches the API: non-negative, ≤ 2 decimals, fits Decimal(10, 2). */
export const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORIES: readonly string[] = [
  "CONCERT",
  "CONFERENCE",
  "SPORTS",
  "THEATRE",
];

const blank = (value: string) => value.trim() === "";

export function hasErrors(errors: FieldErrors<string>): boolean {
  return Object.values(errors).some(Boolean);
}

export function validateLogin(values: { email: string; password: string }) {
  const errors: FieldErrors<"email" | "password"> = {};
  if (blank(values.email)) errors.email = "Email is required";
  if (blank(values.password)) errors.password = "Password is required";
  return errors;
}

export function validateRegister(values: {
  name: string;
  email: string;
  password: string;
}) {
  const errors: FieldErrors<"name" | "email" | "password"> = {};
  if (blank(values.name)) errors.name = "Name is required";
  if (blank(values.email)) errors.email = "Email is required";
  else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter a valid email address";
  }
  if (blank(values.password)) errors.password = "Password is required";
  return errors;
}

export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: EventCategory | "";
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

export function validateEventForm(values: EventFormValues) {
  const errors: FieldErrors<keyof EventFormValues> = {};
  if (blank(values.code)) errors.code = "Code is required";
  if (blank(values.name)) errors.name = "Name is required";
  if (blank(values.venue)) errors.venue = "Venue is required";
  if (!CATEGORIES.includes(values.category)) {
    errors.category = "Choose a category";
  }
  if (!values.dateTime || Number.isNaN(new Date(values.dateTime).getTime())) {
    errors.dateTime = "Enter a date and time";
  }
  if (blank(values.ticketPrice)) {
    errors.ticketPrice = "Ticket price is required";
  } else if (!PRICE_PATTERN.test(values.ticketPrice.trim())) {
    errors.ticketPrice =
      "Enter a price of 0 or more with at most 2 decimals (max 99,999,999.99)";
  }
  const seats = validateWholeNumber(values.seatsAvailable, 0);
  if (seats) errors.seatsAvailable = seats;
  return errors;
}

/** Error message for a whole number in [min, MAX_INT], or undefined if valid. */
export function validateWholeNumber(
  value: string,
  min: number,
): string | undefined {
  if (blank(value)) return "This field is required";
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) {
    return `Enter a whole number of at least ${min}`;
  }
  if (n > MAX_INT)
    return `Enter a number no larger than ${MAX_INT.toLocaleString()}`;
  return undefined;
}

export interface SearchFormValues {
  dateFrom: string;
  dateTo: string;
  priceMin: string;
  priceMax: string;
}

export function validateSearch(values: SearchFormValues) {
  const errors: FieldErrors<keyof SearchFormValues> = {};
  for (const key of ["priceMin", "priceMax"] as const) {
    const value = values[key].trim();
    if (value && !PRICE_PATTERN.test(value)) {
      errors[key] = "Enter 0 or more, with at most 2 decimals";
    }
  }
  if (
    !errors.priceMin &&
    !errors.priceMax &&
    values.priceMin.trim() &&
    values.priceMax.trim() &&
    Number(values.priceMin) > Number(values.priceMax)
  ) {
    errors.priceMax = "Max price must be at least the min price";
  }
  // Date inputs give YYYY-MM-DD, which compares correctly as text.
  if (values.dateFrom && values.dateTo && values.dateFrom > values.dateTo) {
    errors.dateTo = "End date must be on or after the start date";
  }
  return errors;
}
