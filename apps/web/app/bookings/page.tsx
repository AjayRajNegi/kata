"use client";

import type { Booking } from "@repo/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BookingCard } from "@/components/bookings/booking-card";
import { CancelBookingDialog } from "@/components/bookings/cancel-booking-dialog";
import { ApiError, apiFetch } from "@/lib/api";
import { useNow } from "@/lib/use-now";

interface LoadResult {
  bookings?: Booking[];
  error?: string;
}

export default function MyBookingsPage() {
  const { token } = useAuth();
  const now = useNow();

  const [result, setResult] = useState<LoadResult | null>(null);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiFetch<Booking[]>("/api/bookings/me", { token }).then(
      (bookings) => {
        if (!cancelled) setResult({ bookings });
      },
      (err: unknown) => {
        if (cancelled) return;
        setResult({
          error:
            err instanceof ApiError ? err.message : "Could not load bookings",
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  function openCancel(booking: Booking) {
    setNotice(null);
    setSelected(booking);
    setDialogOpen(true);
  }

  function handleCancelled(updated: Booking) {
    setDialogOpen(false);
    setResult((prev) => ({
      ...prev,
      bookings: prev?.bookings?.map((b) => (b.id === updated.id ? updated : b)),
    }));
    setNotice(`Booking for ${updated.event.name} cancelled.`);
  }

  const bookings = result?.bookings ?? [];

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">My bookings</h1>
        <Link href="/events" className="text-sm underline underline-offset-4">
          Browse events
        </Link>
      </div>

      {notice ? (
        <p role="status" className="rounded-lg border p-3 text-sm">
          {notice}
        </p>
      ) : null}

      {!result ? (
        <p className="text-muted-foreground">Loading bookings…</p>
      ) : result.error ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : bookings.length === 0 ? (
        <p className="text-muted-foreground">
          You have no bookings yet.{" "}
          <Link href="/events" className="underline underline-offset-4">
            Find an event
          </Link>
          .
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingCard booking={booking} now={now} onCancel={openCancel} />
            </li>
          ))}
        </ul>
      )}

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
