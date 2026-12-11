"use client";

import type { Event } from "@repo/types";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { ApiError, apiFetch } from "@/lib/api";

export interface UpcomingEventsState {
  events: Event[] | null;
  error: string | null;
  setEvents: (update: (events: Event[]) => Event[]) => void;
}

/**
 * Loads GET /api/events. The API has no single-event or all-events endpoint,
 * so the admin pages work from this list of upcoming events.
 */
export function useUpcomingEvents(): UpcomingEventsState {
  const { token } = useAuth();
  const [events, setEventsState] = useState<Event[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiFetch<Event[]>("/api/events", { token }).then(
      (loaded) => {
        if (!cancelled) setEventsState(loaded);
      },
      (err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : "Could not load events",
          );
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  return {
    events,
    error,
    setEvents: (update) =>
      setEventsState((prev) => (prev ? update(prev) : prev)),
  };
}
