"use client";

import type { Event } from "@repo/types";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, apiFetch } from "@/lib/api";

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
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!event) return null;

  const seats = Number(seatsInput);
  const valid =
    seatsInput.trim() !== "" && Number.isInteger(seats) && seats >= 1;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event || !valid) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await apiFetch<Event>(
        `/api/events/${event.id}/add-seats`,
        {
          method: "POST",
          body: { seats },
          token,
        },
      );
      onAdded(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add seats");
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
            onChange={(e) => setSeatsInput(e.target.value)}
            error={
              seatsInput !== "" && !valid
                ? "Enter a whole number of at least 1"
                : (error ?? undefined)
            }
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
            <Button type="submit" disabled={!valid || submitting}>
              {submitting ? "Adding…" : "Add seats"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
