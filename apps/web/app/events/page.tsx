"use client";

import type { Booking, Event } from "@repo/types";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { CardGridSkeleton } from "@/components/card-grid-skeleton";
import { BookDialog } from "@/components/events/book-dialog";
import { EventCard, eventAvailability } from "@/components/events/event-card";
import { EventSearchBar } from "@/components/events/event-search-bar";
import { LoadError } from "@/components/load-error";
import { apiFetch, notifyError } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useNow } from "@/lib/use-now";

interface LoadResult {
  key: string;
  events?: Event[];
  failed?: boolean;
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
        notifyError(err, "Could not load events");
        setResult({ key: requestKey, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, searchQuery, requestKey]);

  const loading = result?.key !== requestKey;
  // Keep showing the previous results while a new request is in flight.
  const events = result?.events ?? [];
  const reload = () => setReloadCount((n) => n + 1);

  function openBooking(event: Event) {
    setSelected(event);
    setDialogOpen(true);
  }

  function handleBooked(booking: Booking) {
    setDialogOpen(false);
    toast.success(
      `Booked ${booking.tickets} ticket${booking.tickets === 1 ? "" : "s"} for ${booking.event.name}`,
      { description: `Total ${formatPrice(booking.totalPrice)}` },
    );
    reload();
  }

  let content;
  if (!result || (loading && result.failed)) {
    content = <CardGridSkeleton label="Loading events" />;
  } else if (result.failed) {
    content = (
      <LoadError message="Events could not be loaded." onRetry={reload} />
    );
  } else if (events.length === 0) {
    content = (
      <p className="text-muted-foreground">
        {searchQuery === null
          ? "No upcoming events."
          : "No events match your search."}
      </p>
    );
  } else {
    content = (
      <ul
        aria-busy={loading}
        className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}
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
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-6 p-4 sm:p-8">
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
        pending={loading && result !== null}
        onSearch={(query) => {
          setSearchQuery(query);
          // Re-run even when the query is unchanged.
          reload();
        }}
        onReset={() => setSearchQuery(null)}
      />

      {content}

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
