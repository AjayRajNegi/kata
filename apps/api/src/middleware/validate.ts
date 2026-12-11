import type { NextFunction, Request, Response } from "express";
import { HttpError } from "./errorHandler.js";

/**
 * Rejects the request with 400 unless every listed body field is a
 * non-empty string.
 */
export function requireStringFields(...fields: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const body: unknown = req.body;
    const source =
      typeof body === "object" && body !== null
        ? (body as Record<string, unknown>)
        : {};

    const invalid = fields.filter((field) => {
      const value = source[field];
      return typeof value !== "string" || value.trim() === "";
    });

    if (invalid.length > 0) {
      next(new HttpError(400, "Validation failed", { fields: invalid }));
      return;
    }
    next();
  };
}
