"use client";

import type { Event, EventCategory } from "@repo/types";
import { useState, type ComponentProps, type FormEvent } from "react";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ApiError, invalidFields, notifyError } from "@/lib/api";
import { isoToLocalInput, localInputToIso } from "@/lib/datetime-local";
import { CATEGORY_LABELS } from "@/lib/format";
import {
  hasErrors,
  validateEventForm,
  type EventFormValues,
  type FieldErrors,
} from "@/lib/validation";

/** Body for POST /api/events and PUT /api/events/:id. */
export interface EventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: number;
}

type Field = keyof EventFormValues;

const FIELD_LABELS: Record<Field, string> = {
  code: "Code",
  name: "Name",
  venue: "Venue",
  category: "Category",
  dateTime: "Date and time",
  ticketPrice: "Ticket price",
  seatsAvailable: "Seats available",
};

function initialValues(event?: Event): EventFormValues {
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

/** Only called after validateEventForm passed. */
function toPayload(values: EventFormValues): EventPayload {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category as EventCategory,
    dateTime: localInputToIso(values.dateTime) as string,
    ticketPrice: values.ticketPrice.trim(),
    seatsAvailable: Number(values.seatsAvailable),
  };
}

interface EventFormProps {
  /** Pre-populates the form (ADM3). Omit to create (ADM2). */
  event?: Event;
  submitLabel: string;
  onSubmit: (payload: EventPayload) => Promise<void>;
}

/**
 * Shared create/edit form. Validates against the API's rules before
 * submitting (P3), then maps API errors back onto fields; a duplicate code
 * (business rule 1) is reported on the code field.
 */
export function EventForm({ event, submitLabel, onSubmit }: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(() =>
    initialValues(event),
  );
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field: Field) => (e: { target: { value: string } }) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const clientErrors = validateEventForm(values);
    setErrors(clientErrors);
    if (hasErrors(clientErrors)) return;

    setSubmitting(true);
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ code: "Another event already uses this code" });
      } else {
        setErrors(
          Object.fromEntries(
            (invalidFields(err) as Field[]).map((f) => [
              f,
              `Enter a valid ${FIELD_LABELS[f]?.toLowerCase() ?? f}`,
            ]),
          ),
        );
      }
      notifyError(err, "Could not save the event");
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
      error={errors[field]}
      {...props}
    />
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid w-full max-w-xl gap-4"
    >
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
          aria-invalid={errors.category ? true : undefined}
          aria-describedby={
            errors.category ? "event-category-error" : undefined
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
        {errors.category ? (
          <p id="event-category-error" className="text-sm text-destructive">
            {errors.category}
          </p>
        ) : null}
      </div>

      {textField("dateTime", { type: "datetime-local" })}
      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>

      <div>
        <SubmitButton
          className="w-full sm:w-auto"
          pending={submitting}
          pendingLabel="Saving…"
        >
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
