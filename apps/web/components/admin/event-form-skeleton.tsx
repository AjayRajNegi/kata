import { Skeleton } from "@/components/ui/skeleton";

/** P1: placeholder for the event form while its data loads. */
export function EventFormSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading event"
      className="grid w-full max-w-xl gap-4"
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="grid gap-2" aria-hidden="true">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
      <Skeleton className="h-8 w-32" aria-hidden="true" />
    </div>
  );
}
