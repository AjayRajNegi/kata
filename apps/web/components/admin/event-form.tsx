"use client";

import type { Event, EventCategory } from "@repo/types";
import { useState, type ComponentProps, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ApiError, invalidFields } from "@/lib/api";
import { isoToLocalInput, localInputToIso } from "@/lib/datetime-local";
import { CATEGORY_LABELS } from "@/lib/format";

/** Body for POST /api/events and PUT /api/events/:id. */
export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory | "";
  dateTime: string | null;
  ticketPrice: string;
  seatsAvailable: number | string;
}

interface FormValues {
  code: string;
  name: string;
  venue: string;
  category: EventCategory | "";
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

type Field = keyof FormValues;

const FIELD_LABELS: Record<Field, string> = {
  code: "Code",
  name: "Name",
  venue: "Venue",
  category: "Category",
  dateTime: "Date and time",
  ticketPrice: "Ticket price",
  seatsAvailable: "Seats available",
};

function initialValues(event?: Event): FormValues {
  if (!event) {
    return {
      code: "",
      name: "",
      venue: "",
      category: "",
      dateTime: "",
      ticketPrice: "",
      seatsAvailable: "",
    };
  }
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    dateTime: isoToLocalInput(event.dateTime),
    ticketPrice: event.ticketPrice,
    seatsAvailable: String(event.seatsAvailable),
  };
}

function toPayload(values: FormValues): EventPayload {
  const seats = values.seatsAvailable.trim();
  return {
    code: values.code,
    name: values.name,
    venue: values.venue,
    category: values.category,
    dateTime: localInputToIso(values.dateTime),
    ticketPrice: values.ticketPrice.trim(),
    // Send a number when it parses so the API's integer check applies;
    // otherwise send the raw text so the API reports the field.
    seatsAvailable:
      seats !== "" && !Number.isNaN(Number(seats)) ? Number(seats) : seats,
  };
}

interface EventFormProps {
  /** Pre-populates the form (ADM3). Omit to create (ADM2). */
  event?: Event;
  submitLabel: string;
  onSubmit: (payload: EventPayload) => Promise<void>;
}

/** Shared create/edit form. Shows API validation and duplicate-code errors per field. */
export function EventForm({ event, submitLabel, onSubmit }: EventFormProps) {
  const [values, setValues] = useState<FormValues>(() => initialValues(event));
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<Field, string>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field: Field) => (e: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [field]: e.target.value }));

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Unique event code (business rule 1).
        setFieldErrors({ code: "Another event already uses this code" });
        setError(err.message);
      } else {
        const fields = invalidFields(err) as Field[];
        setFieldErrors(
          Object.fromEntries(
            fields.map((f) => [
              f,
              `Enter a valid ${FIELD_LABELS[f]?.toLowerCase() ?? f}`,
            ]),
          ),
        );
        setError(
          err instanceof ApiError ? err.message : "Could not save the event",
        );
      }
      setSubmitting(false);
    }
  }

  const textField = (
    field: Field,
    props: Omit<ComponentProps<typeof FormField>, "id" | "label"> = {},
  ) => (
    <FormField
      id={`event-${field}`}
      label={FIELD_LABELS[field]}
      required
      value={values[field]}
      onChange={update(field)}
      error={fieldErrors[field]}
      {...props}
    />
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="grid max-w-xl gap-4">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {textField("code", { autoComplete: "off" })}
      {textField("name")}
      {textField("venue")}

      <div className="grid gap-2">
        <Label htmlFor="event-category">{FIELD_LABELS.category}</Label>
        <NativeSelect
          id="event-category"
          className="w-full"
          required
          value={values.category}
          onChange={update("category")}
          aria-invalid={fieldErrors.category ? true : undefined}
          aria-describedby={
            fieldErrors.category ? "event-category-error" : undefined
          }
        >
          <NativeSelectOption value="" disabled>
            Choose a category
          </NativeSelectOption>
          {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {fieldErrors.category ? (
          <p id="event-category-error" className="text-sm text-destructive">
            {fieldErrors.category}
          </p>
        ) : null}
      </div>

      {textField("dateTime", { type: "datetime-local" })}
      {textField("ticketPrice", {
        type: "number",
        min: "0",
        step: "0.01",
        inputMode: "decimal",
      })}
      {textField("seatsAvailable", {
        type: "number",
        min: "0",
        step: "1",
        inputMode: "numeric",
      })}

      <div>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
