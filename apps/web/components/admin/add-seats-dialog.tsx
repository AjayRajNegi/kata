"use client";

import type { Event } from "@repo/types";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { FormField } from "@/components/form-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch, invalidFields, notifyError } from "@/lib/api";
import { MAX_INT, validateWholeNumber } from "@/lib/validation";

interface AddSeatsDialogProps {
  event: Event | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (event: Event) => void;
}

/** ADM5: seat count input that calls POST /api/events/:id/add-seats. Mount with `key={event.id}`. */
export function AddSeatsDialog({
  event,
  open,
  onOpenChange,
  onAdded,
}: AddSeatsDialogProps) {
  const { token } = useAuth();
  const [seatsInput, setSeatsInput] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  if (!event) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event) return;
    const clientError =
      validateWholeNumber(seatsInput, 1) ??
      (Number(seatsInput) > MAX_INT - event.seatsAvailable
        ? "That would exceed the maximum number of seats"
        : undefined);
    setError(clientError);
    if (clientError) return;

    setSubmitting(true);
    try {
      const updated = await apiFetch<Event>(
        `/api/events/${event.id}/add-seats`,
        { method: "POST", body: { seats: Number(seatsInput) }, token },
      );
      onAdded(updated);
    } catch (err) {
      if (invalidFields(err).includes("seats")) {
        setError("Enter a whole number of at least 1");
      }
      notifyError(err, "Could not add seats");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add seats to {event.name}</DialogTitle>
            <DialogDescription>
              Currently {event.seatsAvailable} seat
              {event.seatsAvailable === 1 ? "" : "s"} available.
            </DialogDescription>
          </DialogHeader>
          <FormField
            id="add-seats"
            label="Seats to add"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            required
            value={seatsInput}
            onChange={(e) => {
              setSeatsInput(e.target.value);
              setError(undefined);
            }}
            error={error}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <SubmitButton pending={submitting} pendingLabel="Adding…">
              Add seats
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
