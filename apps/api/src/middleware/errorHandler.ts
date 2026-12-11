import type { NextFunction, Request, Response } from "express";

/** Throw from routes/services to send a specific status and message. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // Express identifies error middleware by its four parameters.
  // eslint-disable-next-line no-unused-vars
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    res
      .status(err.status)
      .json(
        err.details === undefined
          ? { error: err.message }
          : { error: err.message, details: err.details },
      );
    return;
  }

  // Errors raised by Express/body-parser (e.g. malformed JSON) carry a 4xx status.
  const status = (err as { status?: unknown })?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: (err as Error).message });
    return;
  }

  console.error(err);
  res.status(500).json({ error: "Internal server error" });
}
