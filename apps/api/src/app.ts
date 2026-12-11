import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());

  // Routes (auth, events, bookings) are mounted here by later tasks.

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
