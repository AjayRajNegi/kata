"use client";

import type { Booking } from "@repo/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { BookingCard } from "@/components/bookings/booking-card";
import { CancelBookingDialog } from "@/components/bookings/cancel-booking-dialog";
import { CardGridSkeleton } from "@/components/card-grid-skeleton";
import { LoadError } from "@/components/load-error";
import { apiFetch, notifyError } from "@/lib/api";
import { useNow } from "@/lib/use-now";

interface LoadResult {
  key: number;
  bookings?: Booking[];
  failed?: boolean;
}

export default function MyBookingsPage() {
  const { token } = useAuth();
  const now = useNow();

  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiFetch<Booking[]>("/api/bookings/me", { token }).then(
      (bookings) => {
        if (!cancelled) setResult({ key: reloadCount, bookings });
      },
      (err: unknown) => {
        if (cancelled) return;
        notifyError(err, "Could not load bookings");
        setResult({ key: reloadCount, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, reloadCount]);

  const loading = result?.key !== reloadCount;

  function openCancel(booking: Booking) {
    setSelected(booking);
    setDialogOpen(true);
  }

  function handleCancelled(updated: Booking) {
    setDialogOpen(false);
    setResult((prev) =>
      prev
        ? {
            ...prev,
            bookings: prev.bookings?.map((b) =>
              b.id === updated.id ? updated : b,
            ),
          }
        : prev,
    );
    toast.success(`Booking for ${updated.event.name} cancelled`);
  }

  const bookings = result?.bookings ?? [];

  let content;
  if (!result || (loading && result.failed)) {
    content = <CardGridSkeleton label="Loading bookings" count={3} />;
  } else if (result.failed) {
    content = (
      <LoadError
        message="Your bookings could not be loaded."
        onRetry={() => setReloadCount((n) => n + 1)}
      />
    );
  } else if (bookings.length === 0) {
    content = (
      <p className="text-muted-foreground">
        You have no bookings yet.{" "}
        <Link href="/events" className="underline underline-offset-4">
          Find an event
        </Link>
        .
      </p>
    );
  } else {
    content = (
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {bookings.map((booking) => (
          <li key={booking.id}>
            <BookingCard booking={booking} now={now} onCancel={openCancel} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">My bookings</h1>
        <Link href="/events" className="text-sm underline underline-offset-4">
          Browse events
        </Link>
      </div>

      {content}

      <CancelBookingDialog
        key={selected?.id ?? "none"}
        booking={selected}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCancelled={handleCancelled}
      />
    </main>
  );
}
