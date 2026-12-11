import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** P1: placeholder grid shown while a card list loads. */
export function CardGridSkeleton({
  count = 6,
  label,
}: {
  count?: number;
  label: string;
}) {
  return (
    <div role="status" aria-label={label}>
      <ul
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        aria-hidden="true"
      >
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-20" />
                <Skeleton className="mt-2 h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent className="grid gap-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/3" />
              </CardContent>
              <CardFooter>
                <Skeleton className="h-8 w-full" />
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
