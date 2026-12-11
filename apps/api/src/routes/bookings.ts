import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { cancelBooking, listUserBookings } from "../services/bookings.js";

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

// B2
bookingsRouter.get("/me", async (req, res) => {
  res.json({ data: await listUserBookings(req.user!.id) });
});

// B3
bookingsRouter.post("/:id/cancel", async (req, res) => {
  const data = await cancelBooking(req.user!.id, req.params["id"] as string);
  res.json({ data, message: "Booking cancelled" });
});
