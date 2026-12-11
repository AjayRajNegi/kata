"use client";

import type { Booking, Event } from "@repo/types";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime, formatPrice, totalPrice } from "@/lib/format";
import type { EventAvailability } from "./event-card";

interface BookDialogProps {
  event: Event | null;
  availability: EventAvailability | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBooked: (booking: Booking) => void;
}

/**
 * FE3: ticket count picker that submits POST /api/events/:id/book.
 * Mount with `key={event.id}` so the count resets per event.
 */
export function BookDialog({
  event,
  availability,
  open,
  onOpenChange,
  onBooked,
}: BookDialogProps) {
  const { token } = useAuth();
  const [ticketsInput, setTicketsInput] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!event) return null;

  const maxTickets = event.seatsAvailable;
  const unavailable =
    !availability || availability.soldOut || availability.started;
  const tickets = Number(ticketsInput);
  const validCount =
    Number.isInteger(tickets) && tickets >= 1 && tickets <= maxTickets;

  const setTickets = (value: number) =>
    setTicketsInput(
      String(Math.min(Math.max(value, 1), Math.max(maxTickets, 1))),
    );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event || unavailable || !validCount) return;
    setSubmitting(true);
    setError(null);
    try {
      const booking = await apiFetch<Booking>(`/api/events/${event.id}/book`, {
        method: "POST",
        body: { tickets },
        token,
      });
      onBooked(booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Booking failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Book {event.name}</DialogTitle>
            <DialogDescription>
              {event.venue} · {formatDateTime(event.dateTime)}
            </DialogDescription>
          </DialogHeader>

          {availability?.started ? (
            <p role="alert" className="text-sm text-destructive">
              This event has already started.
            </p>
          ) : availability?.soldOut ? (
            <p role="alert" className="text-sm text-destructive">
              This event is sold out.
            </p>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="ticket-count">Tickets</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="One fewer ticket"
                  disabled={submitting || tickets <= 1}
                  onClick={() => setTickets(tickets - 1)}
                >
                  <MinusIcon />
                </Button>
                <Input
                  id="ticket-count"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxTickets}
                  step={1}
                  className="w-20 text-center"
                  value={ticketsInput}
                  aria-invalid={validCount ? undefined : true}
                  aria-describedby="ticket-count-hint"
                  onChange={(e) => setTicketsInput(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="One more ticket"
                  disabled={submitting || tickets >= maxTickets}
                  onClick={() => setTickets(tickets + 1)}
                >
                  <PlusIcon />
                </Button>
              </div>
              <p
                id="ticket-count-hint"
                className="text-sm text-muted-foreground"
              >
                {validCount
                  ? `${formatPrice(event.ticketPrice)} each · Total ${formatPrice(totalPrice(event.ticketPrice, tickets))}`
                  : `Choose between 1 and ${maxTickets} tickets.`}
              </p>
            </div>
          )}

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={unavailable || !validCount || submitting}
            >
              {submitting ? "Booking…" : "Confirm booking"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
