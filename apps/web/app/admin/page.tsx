"use client";

import type { Event } from "@repo/types";
import Link from "next/link";
import { useState } from "react";
import { AddSeatsDialog } from "@/components/admin/add-seats-dialog";
import { DeleteEventDialog } from "@/components/admin/delete-event-dialog";
import { Button } from "@/components/ui/button";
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

export default function AdminEventsPage() {
  const { events, error, setEvents } = useUpcomingEvents();
  const [selected, setSelected] = useState<{
    event: Event;
    action: Action;
  } | null>(null);
  const [openAction, setOpenAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function open(event: Event, action: Action) {
    setNotice(null);
    setSelected({ event, action });
    setOpenAction(action);
  }

  const close = (isOpen: boolean) => {
    if (!isOpen) setOpenAction(null);
  };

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

      {notice ? (
        <p role="status" className="rounded-lg border p-3 text-sm">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : !events ? (
        <p className="text-muted-foreground">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="text-muted-foreground">No upcoming events.</p>
      ) : (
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
                  <div className="flex justify-end gap-2">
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
                      onClick={() => open(event, "seats")}
                    >
                      Add seats
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => open(event, "delete")}
                    >
                      Delete
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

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
          setNotice(
            `${updated.name} now has ${updated.seatsAvailable} seats available.`,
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
          setNotice(`${deleted.name} was deleted.`);
        }}
      />
    </section>
  );
}
