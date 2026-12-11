import type { Booking } from "@repo/types";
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

/** FB2: mirrors the API rule — confirmed and the event has not started. */
export function isCancellable(booking: Booking, now: number): boolean {
  return (
    booking.status === "CONFIRMED" && Date.parse(booking.event.dateTime) > now
  );
}

interface BookingCardProps {
  booking: Booking;
  now: number;
  onCancel: (booking: Booking) => void;
}

export function BookingCard({ booking, now, onCancel }: BookingCardProps) {
  const { event } = booking;
  const cancelled = booking.status === "CANCELLED";
  const started = Date.parse(event.dateTime) <= now;

  return (
    <Card className={cancelled ? "opacity-75" : undefined}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={cancelled ? "secondary" : "default"}>
            {cancelled ? "Cancelled" : "Confirmed"}
          </Badge>
          <Badge variant="outline">{CATEGORY_LABELS[event.category]}</Badge>
          {started && !cancelled ? (
            <Badge variant="outline">Started</Badge>
          ) : null}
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
          <dt className="text-muted-foreground">Tickets</dt>
          <dd>{booking.tickets}</dd>
          <dt className="text-muted-foreground">Total</dt>
          <dd>{formatPrice(booking.totalPrice)}</dd>
          <dt className="text-muted-foreground">Booked</dt>
          <dd>
            <time dateTime={booking.bookedAt}>
              {formatDateTime(booking.bookedAt)}
            </time>
          </dd>
          <dt className="text-muted-foreground">Event code</dt>
          <dd className="font-mono text-xs leading-5">{event.code}</dd>
        </dl>
      </CardContent>
      {isCancellable(booking, now) ? (
        <CardFooter>
          <Button
            variant="destructive"
            className="w-full"
            onClick={() => onCancel(booking)}
          >
            Cancel booking
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
