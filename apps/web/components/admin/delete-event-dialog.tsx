"use client";

import type { Event } from "@repo/types";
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
import { Spinner } from "@/components/ui/spinner";
import { apiFetch, notifyError } from "@/lib/api";

interface DeleteEventDialogProps {
  event: Event | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: (event: Event) => void;
}

/** ADM4: confirms, then calls DELETE /api/events/:id. Mount with `key={event.id}`. */
export function DeleteEventDialog({
  event,
  open,
  onOpenChange,
  onDeleted,
}: DeleteEventDialogProps) {
  const { token } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  if (!event) return null;

  async function handleConfirm() {
    if (!event) return;
    setSubmitting(true);
    try {
      await apiFetch<null>(`/api/events/${event.id}`, {
        method: "DELETE",
        token,
      });
      onDeleted(event);
    } catch (err) {
      // 409 when the event has bookings.
      notifyError(err, "Could not delete the event");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            The event {event.code} will be permanently removed. This cannot be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>
            Keep event
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={submitting}
            onClick={handleConfirm}
          >
            {submitting ? (
              <>
                <Spinner aria-hidden="true" />
                Deleting…
              </>
            ) : (
              "Delete event"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
