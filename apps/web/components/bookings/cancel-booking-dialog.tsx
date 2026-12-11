"use client";

import type { Booking } from "@repo/types";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";

interface CancelBookingDialogProps {
  booking: Booking | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: (booking: Booking) => void;
}

/**
 * FB2: asks for confirmation, then calls POST /api/bookings/:id/cancel.
 * Mount with `key={booking.id}` so state resets per booking.
 */
export function CancelBookingDialog({
  booking,
  open,
  onOpenChange,
  onCancelled,
}: CancelBookingDialogProps) {
  const { token } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!booking) return null;

  async function handleConfirm() {
    if (!booking) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/cancel`,
        { method: "POST", token },
      );
      onCancelled(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cancellation failed");
    } finally {
      setSubmitting(false);
    }
  }

  const ticketLabel = `${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"}`;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
          <AlertDialogDescription>
            Your {ticketLabel} for {booking.event.name} on{" "}
            {formatDateTime(booking.event.dateTime)} will be cancelled and the
            seats released. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>
            Keep booking
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={submitting}
            onClick={handleConfirm}
          >
            {submitting ? "Cancelling…" : "Cancel booking"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
