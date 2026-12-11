import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { bookingsRouter } from "./routes/bookings.js";
import { eventsRouter } from "./routes/events.js";

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());

  app.use("/api/auth", authRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/bookings", bookingsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
