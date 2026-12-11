import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";

export function createApp(): express.Express {
  const app = express();

  app.use(express.json());

  app.use("/api/auth", authRouter);
  // Event and booking routes are mounted here by later tasks.

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
