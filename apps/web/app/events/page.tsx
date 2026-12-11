"use client";

import type { Booking, Event } from "@repo/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BookDialog } from "@/components/events/book-dialog";
import { EventCard, eventAvailability } from "@/components/events/event-card";
import { EventSearchBar } from "@/components/events/event-search-bar";
import { ApiError, apiFetch } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useNow } from "@/lib/use-now";

interface LoadResult {
  key: string;
  events?: Event[];
  error?: string;
}

export default function EventsPage() {
  const { token, isAdmin } = useAuth();
  const now = useNow();

  // null → plain listing (GET /api/events); string → search query string.
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  const [selected, setSelected] = useState<Event | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const requestKey = `${searchQuery ?? "<list>"}#${reloadCount}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const path =
      searchQuery === null
        ? "/api/events"
        : `/api/events/search${searchQuery ? `?${searchQuery}` : ""}`;

    apiFetch<Event[]>(path, { token }).then(
      (events) => {
        if (!cancelled) setResult({ key: requestKey, events });
      },
      (err: unknown) => {
        if (cancelled) return;
        setResult({
          key: requestKey,
          error:
            err instanceof ApiError ? err.message : "Could not load events",
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, searchQuery, requestKey]);

  const loading = result?.key !== requestKey;
  const events = result?.events ?? [];

  function openBooking(event: Event) {
    setNotice(null);
    setSelected(event);
    setDialogOpen(true);
  }

  function handleBooked(booking: Booking) {
    setDialogOpen(false);
    setNotice(
      `Booked ${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"} for ${booking.event.name} (total ${formatPrice(booking.totalPrice)}).`,
    );
    setReloadCount((n) => n + 1);
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Upcoming events</h1>
        <div className="flex gap-4 text-sm">
          {isAdmin ? (
            <Link href="/admin" className="underline underline-offset-4">
              Admin
            </Link>
          ) : null}
          <Link href="/bookings" className="underline underline-offset-4">
            My bookings
          </Link>
        </div>
      </div>

      <EventSearchBar
        disabled={loading}
        onSearch={(query) => setSearchQuery(query)}
        onReset={() => setSearchQuery(null)}
      />

      {notice ? (
        <p role="status" className="rounded-lg border p-3 text-sm">
          {notice}
        </p>
      ) : null}

      {result?.error && !loading ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : null}

      {loading && !result ? (
        <p className="text-muted-foreground">Loading events…</p>
      ) : !result?.error && events.length === 0 && !loading ? (
        <p className="text-muted-foreground">
          {searchQuery === null
            ? "No upcoming events."
            : "No events match your search."}
        </p>
      ) : (
        <ul
          aria-busy={loading}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {events.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                availability={eventAvailability(event, now)}
                onBook={openBooking}
              />
            </li>
          ))}
        </ul>
      )}

      <BookDialog
        key={selected?.id ?? "none"}
        event={selected}
        availability={selected ? eventAvailability(selected, now) : null}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onBooked={handleBooked}
      />
    </main>
  );
}
