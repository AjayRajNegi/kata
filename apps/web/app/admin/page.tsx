"use client";

import type { Event } from "@repo/types";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AddSeatsDialog } from "@/components/admin/add-seats-dialog";
import { DeleteEventDialog } from "@/components/admin/delete-event-dialog";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CATEGORY_LABELS, formatDateTime, formatPrice } from "@/lib/format";
import { useUpcomingEvents } from "@/lib/use-upcoming-events";

type Action = "delete" | "seats";

function EventActions({
  event,
  onAction,
}: {
  event: Event;
  onAction: (event: Event, action: Action) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        size="sm"
        variant="outline"
        nativeButton={false}
        render={<Link href={`/admin/events/${event.id}/edit`} />}
      >
        Edit
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onAction(event, "seats")}
      >
        Add seats
      </Button>
      <Button
        size="sm"
        variant="destructive"
        onClick={() => onAction(event, "delete")}
      >
        Delete
      </Button>
    </div>
  );
}

function AdminListSkeleton() {
  return (
    <div role="status" aria-label="Loading events" className="grid gap-3">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full" aria-hidden="true" />
      ))}
    </div>
  );
}

export default function AdminEventsPage() {
  const { events, failed, reload, setEvents } = useUpcomingEvents();
  const [selected, setSelected] = useState<{
    event: Event;
    action: Action;
  } | null>(null);
  const [openAction, setOpenAction] = useState<Action | null>(null);

  function open(event: Event, action: Action) {
    setSelected({ event, action });
    setOpenAction(action);
  }

  const close = (isOpen: boolean) => {
    if (!isOpen) setOpenAction(null);
  };

  let content;
  if (failed) {
    content = (
      <LoadError message="Events could not be loaded." onRetry={reload} />
    );
  } else if (!events) {
    content = <AdminListSkeleton />;
  } else if (events.length === 0) {
    content = <p className="text-muted-foreground">No upcoming events.</p>;
  } else {
    content = (
      <>
        {/* P4: stacked cards on small screens… */}
        <ul className="grid gap-3 md:hidden">
          {events.map((event) => (
            <li key={event.id}>
              <Card size="sm">
                <CardContent className="grid gap-3">
                  <div>
                    <div className="font-medium">{event.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {event.venue} · {CATEGORY_LABELS[event.category]}
                    </div>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Code</dt>
                    <dd className="font-mono text-xs leading-5">
                      {event.code}
                    </dd>
                    <dt className="text-muted-foreground">When</dt>
                    <dd>{formatDateTime(event.dateTime)}</dd>
                    <dt className="text-muted-foreground">Price</dt>
                    <dd>{formatPrice(event.ticketPrice)}</dd>
                    <dt className="text-muted-foreground">Seats</dt>
                    <dd>{event.seatsAvailable}</dd>
                  </dl>
                  <EventActions event={event} onAction={open} />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
        {/* …and a table from md up. */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>When</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-right">Seats</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell className="font-mono text-xs">
                    {event.code}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{event.name}</div>
                    <div className="text-muted-foreground">{event.venue}</div>
                  </TableCell>
                  <TableCell>{CATEGORY_LABELS[event.category]}</TableCell>
                  <TableCell>{formatDateTime(event.dateTime)}</TableCell>
                  <TableCell className="text-right">
                    {formatPrice(event.ticketPrice)}
                  </TableCell>
                  <TableCell className="text-right">
                    {event.seatsAvailable}
                  </TableCell>
                  <TableCell>
                    <EventActions event={event} onAction={open} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </>
    );
  }

  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Manage events</h1>
        <Button nativeButton={false} render={<Link href="/admin/events/new" />}>
          Create event
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Showing upcoming events only.
      </p>

      {content}

      <AddSeatsDialog
        key={`seats-${selected?.event.id ?? "none"}`}
        event={selected?.action === "seats" ? selected.event : null}
        open={openAction === "seats"}
        onOpenChange={close}
        onAdded={(updated) => {
          setOpenAction(null);
          setEvents((list) =>
            list.map((e) => (e.id === updated.id ? updated : e)),
          );
          toast.success(
            `${updated.name} now has ${updated.seatsAvailable} seats available`,
          );
        }}
      />
      <DeleteEventDialog
        key={`delete-${selected?.event.id ?? "none"}`}
        event={selected?.action === "delete" ? selected.event : null}
        open={openAction === "delete"}
        onOpenChange={close}
        onDeleted={(deleted) => {
          setOpenAction(null);
          setEvents((list) => list.filter((e) => e.id !== deleted.id));
          toast.success(`${deleted.name} was deleted`);
        }}
      />
    </section>
  );
}
