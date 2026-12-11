"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** P2: error boundary for page crashes below the root layout. */
export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        This page hit an unexpected error. You can try again, or go back to the
        events list.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        {/* A full navigation, so a broken client state is discarded. */}
        <Button
          variant="outline"
          onClick={() => window.location.assign("/events")}
        >
          Go to events
        </Button>
      </div>
    </main>
  );
}
