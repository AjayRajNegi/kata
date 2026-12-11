import type { Event } from "@repo/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CATEGORY_LABELS, formatDateTime, formatPrice } from "@/lib/format";

export interface EventAvailability {
  soldOut: boolean;
  started: boolean;
}

export function eventAvailability(
  event: Event,
  now: number,
): EventAvailability {
  return {
    soldOut: event.seatsAvailable <= 0,
    started: Date.parse(event.dateTime) <= now,
  };
}

interface EventCardProps {
  event: Event;
  availability: EventAvailability;
  onBook: (event: Event) => void;
}

export function EventCard({ event, availability, onBook }: EventCardProps) {
  const { soldOut, started } = availability;
  const unavailable = soldOut || started;

  return (
    <Card className={unavailable ? "opacity-75" : undefined}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{CATEGORY_LABELS[event.category]}</Badge>
          {started ? <Badge variant="secondary">Started</Badge> : null}
          {soldOut ? <Badge variant="destructive">Sold out</Badge> : null}
        </div>
        <CardTitle className="mt-2">{event.name}</CardTitle>
        <CardDescription>{event.venue}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">When</dt>
          <dd>
            <time dateTime={event.dateTime}>
              {formatDateTime(event.dateTime)}
            </time>
          </dd>
          <dt className="text-muted-foreground">Price</dt>
          <dd>{formatPrice(event.ticketPrice)}</dd>
          <dt className="text-muted-foreground">Seats left</dt>
          <dd>{event.seatsAvailable}</dd>
          <dt className="text-muted-foreground">Code</dt>
          <dd className="font-mono text-xs leading-5">{event.code}</dd>
        </dl>
      </CardContent>
      <CardFooter>
        <Button
          className="w-full"
          disabled={unavailable}
          onClick={() => onBook(event)}
        >
          {started ? "Event started" : soldOut ? "Sold out" : "Book tickets"}
        </Button>
      </CardFooter>
    </Card>
  );
}
