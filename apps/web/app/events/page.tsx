"use client";

import { useAuth } from "@/components/auth-provider";

// Placeholder until FE1 (events listing) replaces it.
export default function EventsPage() {
  const { user } = useAuth();
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Upcoming events</h1>
      <p className="mt-2 text-muted-foreground">Signed in as {user?.name}.</p>
    </main>
  );
}
