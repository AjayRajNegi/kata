"use client";

import type { Event } from "@repo/types";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { EventForm } from "@/components/admin/event-form";
import { EventFormSkeleton } from "@/components/admin/event-form-skeleton";
import { useAuth } from "@/components/auth-provider";
import { LoadError } from "@/components/load-error";
import { apiFetch } from "@/lib/api";
import { useUpcomingEvents } from "@/lib/use-upcoming-events";

/** ADM3: the form is pre-populated from the event's current data. */
export default function EditEventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token } = useAuth();
  const { events, failed, reload } = useUpcomingEvents();

  const event = events?.find((e) => e.id === id);

  let content;
  if (failed) {
    content = (
      <LoadError message="The event could not be loaded." onRetry={reload} />
    );
  } else if (!events) {
    content = <EventFormSkeleton />;
  } else if (!event) {
    content = (
      <p className="text-muted-foreground">
        This event was not found among upcoming events.{" "}
        <Link href="/admin" className="underline underline-offset-4">
          Back to events
        </Link>
      </p>
    );
  } else {
    content = (
      <EventForm
        event={event}
        submitLabel="Save changes"
        onSubmit={async (payload) => {
          const updated = await apiFetch<Event>(`/api/events/${event.id}`, {
            method: "PUT",
            body: payload,
            token,
          });
          toast.success(`${updated.name} was updated`);
          router.push("/admin");
        }}
      />
    );
  }

  return (
    <section className="grid gap-4">
      <h1 className="text-2xl font-semibold">Edit event</h1>
      {content}
    </section>
  );
}
