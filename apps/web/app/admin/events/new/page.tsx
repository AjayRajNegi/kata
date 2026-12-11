"use client";

import type { Event } from "@repo/types";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EventForm } from "@/components/admin/event-form";
import { useAuth } from "@/components/auth-provider";
import { apiFetch } from "@/lib/api";

/** ADM2 */
export default function CreateEventPage() {
  const router = useRouter();
  const { token } = useAuth();

  return (
    <section className="grid gap-4">
      <h1 className="text-2xl font-semibold">Create event</h1>
      <EventForm
        submitLabel="Create event"
        onSubmit={async (payload) => {
          const created = await apiFetch<Event>("/api/events", {
            method: "POST",
            body: payload,
            token,
          });
          toast.success(`${created.name} was created`);
          router.push("/admin");
        }}
      />
    </section>
  );
}
