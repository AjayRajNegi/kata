import { Router } from "express";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import { bookTickets } from "../services/bookings.js";
import {
  addSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  parseEventInput,
  parseSearchFilters,
  searchEvents,
  updateEvent,
} from "../services/events.js";

export const eventsRouter = Router();

eventsRouter.use(authenticate);

// E1
eventsRouter.get("/", async (_req, res) => {
  res.json({ data: await listUpcomingEvents() });
});

// E5 (registered before the "/:id" routes)
eventsRouter.get("/search", async (req, res) => {
  const filters = parseSearchFilters(req.query as Record<string, unknown>);
  res.json({ data: await searchEvents(filters) });
});

// E2
eventsRouter.post("/", requireAdmin, async (req, res) => {
  const data = await createEvent(parseEventInput(req.body));
  res.status(201).json({ data, message: "Event created" });
});

// E3
eventsRouter.put("/:id", requireAdmin, async (req, res) => {
  const data = await updateEvent(
    req.params["id"] as string,
    parseEventInput(req.body),
  );
  res.json({ data, message: "Event updated" });
});

// E4
eventsRouter.delete("/:id", requireAdmin, async (req, res) => {
  await deleteEvent(req.params["id"] as string);
  res.json({ data: null, message: "Event deleted" });
});

// E6
eventsRouter.post("/:id/add-seats", requireAdmin, async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const data = await addSeats(req.params["id"] as string, body["seats"]);
  res.json({ data, message: "Seats added" });
});

// B1 (any authenticated user)
eventsRouter.post("/:id/book", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const data = await bookTickets(
    req.user!.id,
    req.params["id"] as string,
    body["tickets"],
  );
  res.status(201).json({ data, message: "Booking confirmed" });
});
