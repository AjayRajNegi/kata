"use client";

import type { Event } from "@repo/types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { EventForm } from "@/components/admin/event-form";
import { useAuth } from "@/components/auth-provider";
import { apiFetch } from "@/lib/api";
import { useUpcomingEvents } from "@/lib/use-upcoming-events";

/** ADM3: the form is pre-populated from the event's current data. */
export default function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const { events, error } = useUpcomingEvents();

  const event = events?.find((e) => e.id === id);

  return (
    <section className="grid gap-4">
      <h1 className="text-2xl font-semibold">Edit event</h1>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : !events ? (
        <p className="text-muted-foreground">Loading event…</p>
      ) : !event ? (
        <p className="text-muted-foreground">
          This event was not found among upcoming events.{" "}
          <Link href="/admin" className="underline underline-offset-4">
            Back to events
          </Link>
        </p>
      ) : (
        <EventForm
          event={event}
          submitLabel="Save changes"
          onSubmit={async (payload) => {
            await apiFetch<Event>(`/api/events/${event.id}`, {
              method: "PUT",
              body: payload,
              token,
            });
            router.push("/admin");
          }}
        />
      )}
    </section>
  );
}
