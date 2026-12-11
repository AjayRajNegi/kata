"use client";

import type { Event } from "@repo/types";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { apiFetch, notifyError } from "@/lib/api";

export interface UpcomingEventsState {
  /** null while the first load is in flight. */
  events: Event[] | null;
  failed: boolean;
  reload: () => void;
  setEvents: (update: (events: Event[]) => Event[]) => void;
}

/**
 * Loads GET /api/events. The API has no single-event or all-events endpoint,
 * so the admin pages work from this list of upcoming events.
 */
export function useUpcomingEvents(): UpcomingEventsState {
  const { token } = useAuth();
  const [reloadCount, setReloadCount] = useState(0);
  const [state, setState] = useState<{
    key: number;
    events: Event[] | null;
    failed: boolean;
  }>({ key: -1, events: null, failed: false });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiFetch<Event[]>("/api/events", { token }).then(
      (events) => {
        if (!cancelled) setState({ key: reloadCount, events, failed: false });
      },
      (err: unknown) => {
        if (cancelled) return;
        notifyError(err, "Could not load events");
        setState({ key: reloadCount, events: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, reloadCount]);

  const loading = state.key !== reloadCount;

  return {
    events: loading ? null : state.events,
    failed: !loading && state.failed,
    reload: () => setReloadCount((n) => n + 1),
    setEvents: (update) =>
      setState((prev) =>
        prev.events ? { ...prev, events: update(prev.events) } : prev,
      ),
  };
}
